import { describe, it, expect, beforeEach, vi } from "vitest";
import { updateReputationForScan } from "@/lib/reputation";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => {
  const feedbacks: any[] = [];
  const users: Record<string, any> = {
    u1: {
      id: "u1",
      reputationScore: 0,
      feedbackCount: 0,
      correctFeedbackCount: 0,
    },
    u2: {
      id: "u2",
      reputationScore: 0,
      feedbackCount: 0,
      correctFeedbackCount: 0,
    },
  };

  return {
    prisma: {
      feedback: {
        findMany: vi.fn(async ({ where }: any) =>
          feedbacks.filter((f) => f.scanId === where.scanId),
        ),
      },
      user: {
        update: vi.fn(async ({ where, data }: any) => {
          const user = users[where.id];
          user.reputationScore += data.reputationScore.increment;
          user.feedbackCount += data.feedbackCount.increment;
          if (data.correctFeedbackCount.increment) {
            user.correctFeedbackCount += data.correctFeedbackCount.increment;
          }
          return user;
        }),
      },
    },
  };
});

describe("updateReputationForScan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does nothing when fewer than 3 feedbacks exist", async () => {
    const feedbackSpy = vi.spyOn(prisma.feedback, "findMany").mockResolvedValue(
      [
        { scanId: "s1", userId: "u1", label: "CORRECT" },
        { scanId: "s1", userId: "u2", label: "FALSE_POSITIVE" },
      ] as any,
    );

    const userUpdateSpy = vi.spyOn(prisma.user, "update");
    await updateReputationForScan("s1");
    expect(feedbackSpy).toHaveBeenCalled();
    expect(userUpdateSpy).not.toHaveBeenCalled();
  });
});

