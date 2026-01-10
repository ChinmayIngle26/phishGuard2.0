export type Verdict = "safe" | "suspicious" | "phishing";

export type AnalysisResult = {
  riskScore: number;
  verdict: Verdict;
  reasons: string[];
  flags: string[];
  suggestedAction?: string;
};

