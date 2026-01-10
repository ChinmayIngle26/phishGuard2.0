import { describe, it, expect, beforeEach, vi } from "vitest";
import callHuggingFace from "../huggingfaceClient";

beforeEach(() => {
  vi.resetAllMocks();
  process.env.HF_TOKEN = "test-token";
  process.env.HF_MODEL = "test-model";
  delete process.env.HF_PHISHING_THRESHOLD;
  delete process.env.HF_SUSPICIOUS_THRESHOLD;
});

describe("callHuggingFace mapping and thresholds", () => {
  it("returns phishing when label indicates and score >= phishing threshold", async () => {
    global.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ normalized: [{ label: "Phishing", score: 0.9 }] }),
      headers: new Map(),
    })) as any;

    const res = await callHuggingFace("some text");
    expect(res.verdict).toBe("phishing");
    expect(res.riskScore).toBe(90);
  });

  it("handles multi-candidate arrays and returns phishing when top score is phishing", async () => {
    global.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        normalized: [
          { label: "phishing", score: 0.999977707862854 },
          { label: "benign", score: 0.000022350423023453914 },
        ],
      }),
      headers: new Map(),
    })) as any;

    const res = await callHuggingFace("some text");
    expect(res.verdict).toBe("phishing");
    expect(res.riskScore).toBeGreaterThan(90);
  });

  it("returns safe with 0 riskScore when label is benign even at score 1", async () => {
    global.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ normalized: [{ label: "benign", score: 1.0 }] }),
      headers: new Map(),
    })) as any;

    const res = await callHuggingFace("some text");
    expect(res.verdict).toBe("safe");
    expect(res.riskScore).toBe(0);
  });

  it("returns suspicious when label indicates phishing but below phishing threshold", async () => {
    global.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ normalized: [{ label: "Phishing", score: 0.6 }] }),
      headers: new Map(),
    })) as any;

    const res = await callHuggingFace("some text");
    expect(res.verdict).toBe("suspicious");
    expect(res.riskScore).toBe(60);
  });

  it("returns suspicious when label is unknown but score >= suspicious threshold", async () => {
    // set thresholds lower for test
    process.env.HF_SUSPICIOUS_THRESHOLD = "0.45";

    global.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ label: "unknown", score: 0.5 }),
      headers: new Map(),
    })) as any;

    const res = await callHuggingFace("some text");
    expect(res.verdict).toBe("suspicious");
    expect(res.riskScore).toBe(50);
  });

  it("returns safe for low score", async () => {
    global.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ label: "safe", score: 0.2 }),
      headers: new Map(),
    })) as any;

    const res = await callHuggingFace("some text");
    expect(res.verdict).toBe("safe");
    expect(res.riskScore).toBe(20);
  });
});
