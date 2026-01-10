import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/currentUser";
import { recordFeedback } from "@/lib/reputation";
import type { FeedbackLabel } from "@prisma/client";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { scanId, label, comment } = await req.json();
  if (!scanId || !label) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const allowed: FeedbackLabel[] = [
    "CORRECT",
    "FALSE_POSITIVE",
    "FALSE_NEGATIVE",
  ];
  if (!allowed.includes(label)) {
    return NextResponse.json({ error: "Invalid label" }, { status: 400 });
  }

  const feedback = await recordFeedback({
    userId: user.id,
    scanId,
    label,
    comment,
  });

  return NextResponse.json({ id: feedback.id });
}

