import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Force this route to be dynamically rendered so it doesn't run DB queries at build time
export const dynamic = 'force-dynamic';

export async function GET() {
  const threats = await prisma.threat.findMany({
    orderBy: { lastSeenAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ threats });
}

