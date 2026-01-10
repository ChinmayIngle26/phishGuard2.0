import type { AnalysisResult } from "./types";

async function hfRequest(model: string, token: string, inputs: unknown) {
  // Use router endpoint by default (recommended) and fall back to legacy if necessary
  const routerUrl = `https://router.huggingface.co/hf-inference/models/${model}`;
  const legacyUrl = `https://api-inference.huggingface.co/models/${model}`;

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const maxAttempts = 3;
  const baseTimeout = 15_000; // base per-attempt timeout; will increase with attempts

  const doRequest = async (url: string, timeoutMs: number) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ inputs }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      return res;
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  };

  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const timeoutMs = baseTimeout * attempt; // simple linear backoff for timeout
    try {
      // Try router first
      let res = await doRequest(routerUrl, timeoutMs);

      if (res.status === 410) {
        // Router indicates legacy endpoint should be used
        console.warn("Hugging Face router returned 410; trying legacy endpoint as fallback");
        res = await doRequest(legacyUrl, timeoutMs);
      }

      if (res.ok) return res.json();

      // Handle retryable status codes
      if (res.status === 429) {
        // Respect Retry-After if provided
        const ra = res.headers.get("retry-after");
        const wait = ra ? parseInt(ra, 10) * 1000 : Math.min(1000 * 2 ** attempt, 10_000);
        console.warn(`HF 429 received; retrying after ${wait}ms (attempt ${attempt}/${maxAttempts})`);
        lastErr = new Error(`Hugging Face 429 Too Many Requests`);
        await sleep(wait + Math.floor(Math.random() * 250));
        continue;
      }

      if (res.status >= 500) {
        const text = await res.text();
        console.warn(`HF ${res.status} received; retrying (attempt ${attempt}/${maxAttempts}): ${text}`);
        lastErr = new Error(`Hugging Face server error ${res.status}: ${text}`);
        await sleep(Math.min(1000 * 2 ** attempt, 10_000));
        continue;
      }

      // Non-retryable client error (except handled 410 above)
      const text = await res.text();
      throw new Error(`Hugging Face inference error ${res.status}: ${text}`);
    } catch (err: any) {
      lastErr = err;
      // Treat AbortError and network errors as transient and retryable
      const isAbort = err && (err.name === "AbortError" || err.name === "DOMException");
      const isNetworkError = err && (err instanceof TypeError || err?.code === "ECONNRESET");

      if ((isAbort || isNetworkError) && attempt < maxAttempts) {
        const backoff = Math.min(500 * 2 ** attempt + Math.floor(Math.random() * 200), 5000);
        console.warn(`HF request aborted/network error; retrying after ${backoff}ms (attempt ${attempt}/${maxAttempts}): ${err?.message ?? err}`);
        await sleep(backoff);
        continue;
      }

      // No more retries or non-transient error
      throw err;
    }
  }

  throw new Error(`Hugging Face inference failed after ${maxAttempts} attempts: ${String(lastErr)}`);
}

export function normalizeHfResponse(json: any) {
  // Collect candidate items from the response by traversing arrays/objects
  const candidates: any[] = [];

  function collect(node: any) {
    if (!node) return;
    if (Array.isArray(node)) {
      for (const v of node) collect(v);
      return;
    }
    if (typeof node !== "object") return;

    // Prefer exploring nested containers first (so wrapper objects don't override nested labels)
    if (Array.isArray(node.normalized)) {
      collect(node.normalized);
      return;
    }
    if (Array.isArray(node.outputs)) {
      collect(node.outputs);
      return;
    }

    // If this node looks like a label/score object, add it
    if (node.label || node.label_ || node.score || node.prob || node.probability) {
      candidates.push(node);
      return;
    }

    // Otherwise traverse object fields to find arrays/objects
    for (const val of Object.values(node)) {
      if (Array.isArray(val) || typeof val === "object") collect(val as any);
    }
  }

  collect(json);

  if (candidates.length) {
    let best = candidates[0];
    let bestScore = Number(best?.score ?? best?.prob ?? best?.probability ?? 0) || 0;
    for (const c of candidates) {
      const s = Number(c?.score ?? c?.prob ?? c?.probability ?? 0) || 0;
      if (s > bestScore) {
        best = c;
        bestScore = s;
      }
    }
    return best;
  }

  // As a final fallback, if top-level looks like a label object
  if (json?.label || json?.label_) return json;
  return null;
}

export async function callHuggingFace(text: string): Promise<AnalysisResult> {
  const token = process.env.HF_TOKEN;
  if (!token) throw new Error("HF_TOKEN not configured");
  const model = process.env.HF_MODEL ?? "ealvaradob/bert-finetuned-phishing";

  const json = await hfRequest(model, token, text);
  const normalized = normalizeHfResponse(json);
  if (!normalized) throw new Error("Unexpected HF response format");

  const label: string = (normalized.label ?? normalized?.label_ ?? "unknown").toString();
  const scoreRaw = normalized.score ?? normalized?.probability ?? normalized?.prob ?? 0;
  const score = typeof scoreRaw === "number" ? scoreRaw : parseFloat(String(scoreRaw)) || 0;

  // Configurable thresholds to reduce false positives
  const phishingThreshold = Math.max(0, Math.min(1, parseFloat(process.env.HF_PHISHING_THRESHOLD ?? "0.75")));
  const suspiciousThreshold = Math.max(0, Math.min(1, parseFloat(process.env.HF_SUSPICIOUS_THRESHOLD ?? "0.45")));

  const labelLower = label.toLowerCase();
  const phishingLabels = ["phish", "phishing", "malicious", "scam"];
  const suspiciousLabels = ["susp", "suspicious", "unknown", "maybe"];
  const safeLabels = ["benign", "safe", "clean", "ok"];

  // Conservative mapping: handle safe labels explicitly, otherwise require label+confidence
  let verdict: "phishing" | "suspicious" | "safe" = "safe";

  if (safeLabels.some((l) => labelLower.includes(l))) {
    verdict = "safe";
  } else if (phishingLabels.some((l) => labelLower.includes(l)) && score >= phishingThreshold) {
    verdict = "phishing";
  } else if (phishingLabels.some((l) => labelLower.includes(l)) && score >= suspiciousThreshold) {
    // label suggests phishing but confidence is lower — mark as suspicious
    verdict = "suspicious";
  } else if (suspiciousLabels.some((l) => labelLower.includes(l)) && score >= suspiciousThreshold) {
    verdict = "suspicious";
  } else if (score >= phishingThreshold && labelLower.includes("malicious")) {
    verdict = "phishing";
  }

  // Map verdict to a sensible riskScore: safe -> 0, suspicious/phishing -> scaled by score
  let riskScore = 0;
  if (verdict === "phishing" || verdict === "suspicious") {
    riskScore = Math.round(Math.max(0, Math.min(100, score * 100)));
  } else {
    riskScore = 0;
  }

  const reasons = [`HF model: ${label} (score=${score.toFixed(3)})`];
  const suggestedAction = verdict === "phishing" ? "Block and investigate" : "Monitor";

  // Helpful debug logging to help diagnose false positives/negatives
  console.debug("HF normalized response:", { normalized, model, label, score, verdict, phishingThreshold, suspiciousThreshold });

  return {
    riskScore,
    verdict,
    reasons,
    flags: [],
    suggestedAction,
  } as AnalysisResult;
}

export default callHuggingFace;
