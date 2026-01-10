import { describe, it, expect } from "vitest";
import { evaluateUrlHeuristics } from "../urlHeuristics";

describe("URL heuristics", () => {
  it("flags suspicious pages.dev auto-subdomain as suspicious", () => {
    const url = "https://d2295db6.connwa.pages.dev/";
    const res = evaluateUrlHeuristics(url);
    expect(res.suspicious).toBe(true);
    expect(res.score).toBeGreaterThanOrEqual(30);
    expect(res.reasons.some(r => r.includes("auto-generated") || r.includes("auto-generated") || r.includes('Hostname subdomain looks auto-generated'))).toBe(true);
  });

  it("does not crash on invalid URL", () => {
    const res = evaluateUrlHeuristics("not a url");
    expect(res.suspicious).toBe(false);
    expect(res.score).toBe(0);
  });
});
