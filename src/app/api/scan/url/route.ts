import { NextResponse } from "next/server";
import { analyzeUrl } from "@/lib/ai/phishingAnalyzer";
import type { AnalysisResult } from "@/lib/ai/types";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/currentUser";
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
  const { url } = await req.json();

  if (!url || typeof url !== "string" || !isValidUrl(url)) {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  const key = `scan-url:${ip}`;
  const { ok, resetAt } = rateLimit(key, { limit: 30, windowMs: 60_000 });
  if (!ok) {
    return NextResponse.json(
      { error: "Too many requests", resetAt },
      { status: 429 },
    );
  }

  const user = await getCurrentUser();

  let result: AnalysisResult;
  try {
    result = await analyzeUrl(url);
  } catch (error) {
    console.error("AI analysis failed", error);
    return NextResponse.json(
      { error: "AI analysis failed" },
      { status: 500 },
    );
  }

  const flagsJson = JSON.stringify(result.flags ?? []);

  // Try to persist the scan; if DB is down, proceed without failing the request
  let scan;
  try {
    const { tryDb } = await import("@/lib/dbSafe");
    scan = await tryDb(() =>
      prisma.scan.create({
        data: {
          userId: user?.id,
          type: "URL",
          url,
          aiVerdict: result.verdict,
          riskScore: result.riskScore,
          explanation: result.reasons.join(" "),
          flags: flagsJson,
        },
      }),
    );
  } catch (err) {
    console.warn("Failed to persist scan (DB unavailable)", err);
  }

  // Wrap DB upsert/update in try/catch; don't let DB errors break the response
  let threat;
  try {
    const { tryDb } = await import("@/lib/dbSafe");
    threat = await tryDb(() =>
      prisma.threat.upsert({
        where: { url },
        update: {
          aggregatedRiskScore: result.riskScore,
          reportsCount: { increment: 1 },
          confirmedPhishCount:
            result.verdict === "phishing" ? { increment: 1 } : undefined,
          lastSeenAt: new Date(),
        },
        create: {
          url,
          aggregatedRiskScore: result.riskScore,
          reportsCount: 1,
          confirmedPhishCount: result.verdict === "phishing" ? 1 : 0,
          lastSeenAt: new Date(),
        },
      }),
    );

    if (scan && threat) {
      await tryDb(() =>
        prisma.scan.update({ where: { id: scan.id }, data: { threatId: threat.id } }),
      );
    }
  } catch (dbErr) {
    // Log but don't fail the request
    console.warn("Prisma DB operation failed but continuing:", dbErr);
  }

  return NextResponse.json({
    scanId: scan.id,
    verdict: result.verdict,
    riskScore: result.riskScore,
    reasons: result.reasons,
    flags: result.flags,
    suggestedAction: result.suggestedAction,
    threat: {
      url: threat.url,
      aggregatedRiskScore: threat.aggregatedRiskScore,
      reportsCount: threat.reportsCount,
      confirmedPhishCount: threat.confirmedPhishCount,
      lastSeenAt: threat.lastSeenAt,
    },
  });
}

// Development-only GET handler for quick route reachability checks
export async function GET() {
  console.log("/api/scan/url GET called (dev check)");
  return NextResponse.json({ ok: true, route: "/api/scan/url" });
}

