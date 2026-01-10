import { NextResponse } from "next/server";
import { analyzeUrl } from "@/lib/ai/phishingAnalyzer";
import type { AnalysisResult } from "@/lib/ai/types";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

function isValidUrl(raw: string): boolean {
  try {
    // eslint-disable-next-line no-new
    new URL(raw);
    return true;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const { url, clientId } = await req.json();

  if (!url || typeof url !== "string" || !isValidUrl(url)) {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  const key = `public-scan-url:${ip}:${clientId ?? "anon"}`;
  const { ok, resetAt } = rateLimit(key, { limit: 20, windowMs: 60_000 });
  if (!ok) {
    return NextResponse.json(
      { error: "Too many requests", resetAt },
      { status: 429 },
    );
  }

  let result: AnalysisResult;
  try {
    result = await analyzeUrl(url, `requested_by_extension:${clientId ?? "unknown"}`);
  } catch (error) {
    console.error("AI analysis failed", error);
    return NextResponse.json(
      { error: "AI analysis failed" },
      { status: 500 },
    );
  }

  // Try to persist the scan, but proceed even if DB is down
  try {
    await import("@/lib/dbSafe").then(({ tryDb }) =>
      tryDb(() =>
        prisma.scan.create({
          data: {
            type: "URL",
            url,
            aiVerdict: result.verdict,
            riskScore: result.riskScore,
            explanation: result.reasons.join(" "),
            flags: JSON.stringify(result.flags ?? []),
          },
        }),
      ),
    );
  } catch (err) {
    // ignore persistence error in public endpoint
    console.warn("Failed to persist public scan (DB unavailable)", err);
  }

  return NextResponse.json({
    verdict: result.verdict,
    riskScore: result.riskScore,
    reasons: result.reasons,
    flags: result.flags,
    suggestedAction: result.suggestedAction,
  });
}

