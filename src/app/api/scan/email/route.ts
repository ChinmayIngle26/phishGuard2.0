import { NextResponse } from "next/server";
import { analyzeEmail } from "@/lib/ai/phishingAnalyzer";
import type { AnalysisResult } from "@/lib/ai/types";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/currentUser";
import { rateLimit } from "@/lib/rateLimit";

export async function POST(req: Request) {
  const { content, from, subject } = await req.json();

  if (!content || typeof content !== "string") {
    return NextResponse.json(
      { error: "Missing email content" },
      { status: 400 },
    );
  }

  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  const key = `scan-email:${ip}`;
  const { ok, resetAt } = rateLimit(key, { limit: 20, windowMs: 60_000 });
  if (!ok) {
    return NextResponse.json(
      { error: "Too many requests", resetAt },
      { status: 429 },
    );
  }

  const user = await getCurrentUser();

  let result: AnalysisResult;
  try {
    result = await analyzeEmail(content, { from, subject });
  } catch (error) {
    console.error("AI analysis failed", error);
    return NextResponse.json(
      { error: "AI analysis failed" },
      { status: 500 },
    );
  }

  const scan = await prisma.scan.create({
    data: {
      userId: user?.id,
      type: "EMAIL",
      content,
      aiVerdict: result.verdict,
      riskScore: result.riskScore,
      explanation: result.reasons.join(" "),
      flags: JSON.stringify(result.flags ?? []),
    },
  });

  return NextResponse.json({
    scanId: scan.id,
    verdict: result.verdict,
    riskScore: result.riskScore,
    reasons: result.reasons,
    flags: result.flags,
    suggestedAction: result.suggestedAction,
  });
}

