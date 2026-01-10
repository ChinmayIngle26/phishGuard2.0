import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const threats = await prisma.threat.findMany({
    orderBy: { lastSeenAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ threats });
}

