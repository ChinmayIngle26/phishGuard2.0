import { openai } from "./openaiClient";
import { gemini } from "./geminiClient";
import { listAvailableGeminiModels } from "./listGeminiModels";
import { callHuggingFace } from "./huggingfaceClient";
import { evaluateUrlHeuristics } from "./urlHeuristics";
import type { AnalysisResult } from "./types";

function parseJson<T>(raw: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    // Try to extract JSON block if wrapped in markdown or text
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]) as T;
    }
    throw new Error("Failed to parse JSON from model output");
  }
}

const SYSTEM_PROMPT = `
You are PhishGuard, an AI that detects phishing URLs and emails.
Return ONLY strict JSON with keys:
- riskScore (0-100)
- verdict ("safe"|"suspicious"|"phishing")
- reasons (string[])
- flags (string[])
- suggestedAction (string)

Look for brand impersonation, mismatched domains, urgency, threats,
requests for credentials or payments, and suspicious attachments or links.
`;

// Determine which AI provider to use
function getProvider() {
  // Prefer OpenAI when an API key is available to ensure OpenAI is used by default.
  // Fall back to Gemini if OpenAI is not configured but Gemini is.
  const explicit = process.env.AI_PROVIDER?.toLowerCase();

  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.GEMINI_API_KEY) return "gemini";

  // If neither key is present, respect explicit AI_PROVIDER when set, else default to openai
  if (explicit === "gemini") return "gemini";
  return "openai";
}

async function callOpenAI(prompt: string): Promise<string> {
  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_object" },
  });

  return completion.choices[0]?.message?.content || "{}";
}

async function callGemini(prompt: string): Promise<string> {
  // Try multiple model names as fallbacks
  // Model names may vary by region and API version
  const modelNames = [
    process.env.GEMINI_MODEL, // User-specified model
    "gemini-1.5-flash-001",   // Latest flash model with version
    "gemini-1.5-pro-001",     // Latest pro model with version
    "gemini-1.5-flash",      // Without version suffix
    "gemini-1.5-pro",         // Without version suffix
    "gemini-pro",             // Legacy model name
  ].filter(Boolean) as string[];

  const fullPrompt = `${SYSTEM_PROMPT}\n\n${prompt}\n\nReturn ONLY valid JSON, no markdown formatting.`;

  let lastError: Error | null = null;

  // Try each model name until one works
  for (const modelName of modelNames) {
    try {
      const model = gemini.getGenerativeModel({
        model: modelName,
      });

      const result = await model.generateContent(fullPrompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      // If it's not a 404/model not found error, throw immediately
      const errorMsg = lastError.message;
      if (!errorMsg.includes("404") && !errorMsg.includes("not found")) {
        throw lastError;
      }
      // Otherwise, try the next model
      console.warn(`Model ${modelName} not available, trying next...`);
    }
  }

  // If all models failed, throw the last error with helpful message
  // Gather diagnostics to help debugging which models are available
  try {
    const { available, unavailable } = await listAvailableGeminiModels();
    throw new Error(
      `All Gemini models failed. Tried: ${modelNames.join(", ")}. ` +
        `Available models: ${available.join(", ") || "none"}. ` +
        `Unavailable: ${unavailable.join(", ") || "unknown"}. ` +
        `Please check your GEMINI_API_KEY and set GEMINI_MODEL to a valid model name. Last error: ${lastError?.message}`
    );
  } catch (diagErr) {
    // If diagnostics failed, still throw the original helpful message
    console.warn("Gemini diagnostics failed:", diagErr);
    throw new Error(
      `All Gemini models failed. Tried: ${modelNames.join(", ")}. ` +
        `Please check your GEMINI_API_KEY and set GEMINI_MODEL to a valid model name. Last error: ${lastError?.message}`
    );
  }
}

  export async function analyzeUrl(
    url: string,
    context?: string,
  ): Promise<AnalysisResult> {
    const userPrompt = `
  Analyze this URL for phishing risk.

  URL: ${url}
  Context: ${context ?? ""}

  Return the JSON object only.
    `.trim();

    const provider = getProvider();
    const fallback = provider === "gemini" ? "openai" : "gemini";
    let text: string | undefined;

    try {
      if (provider === "gemini") {
        text = await callGemini(userPrompt);
      } else {
        text = await callOpenAI(userPrompt);
      }
    } catch (primaryErr) {
      const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      console.warn(`${provider} failed: ${primaryMsg}`);

      const fallbackConfigured =
        (fallback === "openai" && Boolean(process.env.OPENAI_API_KEY)) ||
        (fallback === "gemini" && Boolean(process.env.GEMINI_API_KEY));

      if (!fallbackConfigured) {
        // Try Hugging Face if configured as a tertiary fallback
        if (process.env.HF_TOKEN) {
          try {
            console.warn("Attempting Hugging Face fallback since no other provider is configured...");
            return await callHuggingFace(`${url}\n${context ?? ""}`);
          } catch (hfErr) {
            console.error("Hugging Face fallback failed:", hfErr);
          }
        }

        console.error(`No fallback provider configured (failed: ${provider}). Returning safe default.`);
        return {
          riskScore: 50,
          verdict: "suspicious",
          reasons: ["AI provider not available; manual review recommended"],
          flags: [],
          suggestedAction: "Configure OPENAI_API_KEY or GEMINI_API_KEY",
        } as AnalysisResult;
      }

      try {
        console.warn(`Attempting fallback to ${fallback} after ${provider} failure...`);
        if (fallback === "openai") {
          text = await callOpenAI(userPrompt);
        } else {
          text = await callGemini(userPrompt);
        }
      } catch (fallbackErr) {
        const fallbackMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        console.error(`${fallback} fallback also failed: ${fallbackMsg}`);
        // Attempt Hugging Face as a tertiary fallback
        if (process.env.HF_TOKEN) {
          try {
            console.warn("Attempting Hugging Face tertiary fallback...");
            return await callHuggingFace(`${url}\n${context ?? ""}`);
          } catch (hfErr) {
            console.error("Hugging Face tertiary fallback failed:", hfErr);
          }
        }

        return {
          riskScore: 50,
          verdict: "suspicious",
          reasons: ["AI analysis temporarily unavailable; manual review recommended"],
          flags: [],
          suggestedAction: "Retry later or configure a valid AI provider",
        } as AnalysisResult;
      }
    }

    if (!text) {
      return {
        riskScore: 50,
        verdict: "suspicious",
        reasons: ["AI analysis produced no response; manual review recommended"],
        flags: [],
        suggestedAction: "Retry later or configure a valid AI provider",
      } as AnalysisResult;
    }

    // Parse the AI response, then run URL heuristics to catch false negatives
    const result = parseJson<AnalysisResult>(text);

    try {
      const heur = evaluateUrlHeuristics(url);
      if (result.verdict === "safe" && heur.suspicious) {
        // Downgrade to suspicious if heuristics indicate risk
        const newScore = Math.max(result.riskScore, heur.score);
        result.verdict = "suspicious";
        result.riskScore = newScore;
        result.reasons = [...result.reasons, ...heur.reasons];
        result.flags = [...result.flags, ...heur.flags, "heuristic-fallback"];
        result.suggestedAction = result.suggestedAction ?? "Monitor";
        console.warn(`Heuristic override: URL ${url} flagged as suspicious by heuristics`, heur);
      }
    } catch (err) {
      console.debug("URL heuristics failed:", err);
    }

    return result;
}

  export async function analyzeEmail(
    content: string,
    metadata?: { from?: string; subject?: string },
  ): Promise<AnalysisResult> {
    const userPrompt = `
  Analyze this email for phishing risk.

  From: ${metadata?.from ?? "unknown"}
  Subject: ${metadata?.subject ?? "unknown"}

  Body:
  ${content}

  Return the JSON object only.
    `.trim();

    const provider = getProvider();
    const fallback = provider === "gemini" ? "openai" : "gemini";
    let text: string | undefined;

    try {
      if (provider === "gemini") {
        text = await callGemini(userPrompt);
      } else {
        text = await callOpenAI(userPrompt);
      }
    } catch (primaryErr) {
      const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      console.warn(`${provider} failed: ${primaryMsg}`);

      const fallbackConfigured =
        (fallback === "openai" && Boolean(process.env.OPENAI_API_KEY)) ||
        (fallback === "gemini" && Boolean(process.env.GEMINI_API_KEY));

      if (!fallbackConfigured) {
        // Try Hugging Face if configured as a tertiary fallback
        if (process.env.HF_TOKEN) {
          try {
            console.warn("Attempting Hugging Face fallback since no other provider is configured...");
            return await callHuggingFace(`${content}\n${metadata?.from ?? ""} ${metadata?.subject ?? ""}`);
          } catch (hfErr) {
            console.error("Hugging Face fallback failed:", hfErr);
          }
        }

        console.error(`No fallback provider configured (failed: ${provider}). Returning safe default.`);
        return {
          riskScore: 50,
          verdict: "suspicious",
          reasons: ["AI provider not available; manual review recommended"],
          flags: [],
          suggestedAction: "Configure OPENAI_API_KEY or GEMINI_API_KEY",
        } as AnalysisResult;
      }

      try {
        console.warn(`Attempting fallback to ${fallback} after ${provider} failure...`);
        if (fallback === "openai") {
          text = await callOpenAI(userPrompt);
        } else {
          text = await callGemini(userPrompt);
        }
      } catch (fallbackErr) {
        const fallbackMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        console.error(`${fallback} fallback also failed: ${fallbackMsg}`);

        // Attempt Hugging Face as a tertiary fallback
        if (process.env.HF_TOKEN) {
          try {
            console.warn("Attempting Hugging Face tertiary fallback...");
            return await callHuggingFace(`${content}\n${metadata?.from ?? ""} ${metadata?.subject ?? ""}`);
          } catch (hfErr) {
            console.error("Hugging Face tertiary fallback failed:", hfErr);
          }
        }

        return {
          riskScore: 50,
          verdict: "suspicious",
          reasons: ["AI analysis temporarily unavailable; manual review recommended"],
          flags: [],
          suggestedAction: "Retry later or configure a valid AI provider",
        } as AnalysisResult;
      }
    }

    if (!text) {
      return {
        riskScore: 50,
        verdict: "suspicious",
        reasons: ["AI analysis produced no response; manual review recommended"],
        flags: [],
        suggestedAction: "Retry later or configure a valid AI provider",
      } as AnalysisResult;
    }

    return parseJson<AnalysisResult>(text);
  }
