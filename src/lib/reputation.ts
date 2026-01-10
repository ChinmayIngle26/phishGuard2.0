import { prisma } from "./prisma";
import type { FeedbackLabel } from "@prisma/client";

export async function recordFeedback(input: {
  userId: string;
  scanId: string;
  label: FeedbackLabel;
  comment?: string;
}) {
  try {
    const feedback = await prisma.feedback.create({
      data: input,
    });
    // attempt to update reputation, but don't fail if DB is flaky
    try {
      await updateReputationForScan(input.scanId);
    } catch (err) {
      console.warn("Failed to update reputation after feedback", err);
    }
    return feedback;
  } catch (err) {
    console.warn("Failed to record feedback (DB unavailable)", err);
    return null;
  }
}

export async function updateReputationForScan(scanId: string) {
  try {
    const feedbacks = await prisma.feedback.findMany({
      where: { scanId },
    });

    if (feedbacks.length < 3) return;

    const counts: Record<FeedbackLabel, number> = {
      CORRECT: 0,
      FALSE_POSITIVE: 0,
      FALSE_NEGATIVE: 0,
    };

    for (const f of feedbacks) {
      counts[f.label]++;
    }

    let consensus: FeedbackLabel = "CORRECT";
    let max = 0;
    (Object.keys(counts) as FeedbackLabel[]).forEach((label) => {
      if (counts[label] > max) {
        max = counts[label];
        consensus = label;
      }
    });

    for (const f of feedbacks) {
      const delta = f.label === consensus ? 5 : -2;
      try {
        await prisma.user.update({
          where: { id: f.userId },
          data: {
            reputationScore: { increment: delta },
            feedbackCount: { increment: 1 },
            correctFeedbackCount: {
              increment: f.label === consensus ? 1 : 0,
            },
          },
        });
      } catch (err) {
        console.warn("Failed to update user reputation for user", f.userId, err);
      }
    }
  } catch (err) {
    console.warn("Failed to fetch feedbacks for reputation update (DB unavailable)", err);
  }
}

