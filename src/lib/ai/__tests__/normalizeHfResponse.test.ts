import { describe, it, expect } from "vitest";
import { normalizeHfResponse } from "../huggingfaceClient";

describe("normalizeHfResponse", () => {
  it("selects highest scored item from an array", () => {
    const input = [
      { label: "phishing", score: 0.999977707862854 },
      { label: "benign", score: 0.000022350423023453914 },
    ];

    const res = normalizeHfResponse(input as any);
    expect(res).toBeTruthy();
    expect(res.label).toBe("phishing");
    expect(res.score).toBeGreaterThan(0.99);
  });

  it('unwraps { normalized: [...] } shapes', () => {
    const input = { normalized: [{ label: 'phishing', score: 0.9 }] };
    const res = normalizeHfResponse(input as any);
    expect(res.label).toBe('phishing');
  });

  it('handles the exact array+wrapper shape seen in logs', () => {
    const input = { normalized: [
      { label: 'phishing', score: 0.999977707862854 },
      { label: 'benign', score: 0.000022350423023453914 }
    ], label: 'unknown', score: 0 };
    const res = normalizeHfResponse(input as any);
    expect(res.label).toBe('phishing');
    expect(res.score).toBeGreaterThan(0.99);
  });
});
