"use client";

import { useState } from "react";
import FeedbackButtons from "@/components/FeedbackButtons";

export default function EmailScanPage() {
  const [from, setFrom] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleScan() {
    if (!body.trim()) {
      setError("Please enter email content");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/scan/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: body, from, subject }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Scan failed");
      }
      setResult(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-light tracking-tight text-gray-900 dark:text-gray-100">
          Email Scanner
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Paste suspicious email content and we&apos;ll flag phishing tactics, urgency, and credential harvesting attempts.
        </p>
      </div>

      <div className="card">
        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              From
            </label>
            <input
              type="email"
              className="input-modern"
              placeholder="sender@example.com"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Subject
            </label>
            <input
              type="text"
              className="input-modern"
              placeholder="Email subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Email Body
            </label>
            <textarea
              className="input-modern min-h-[200px] resize-y"
              placeholder="Paste the email body here..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>
          <button
            disabled={loading || !body.trim()}
            onClick={handleScan}
            className="btn-primary w-full sm:w-auto"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg
                  className="h-4 w-4 animate-spin"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Scanning...
              </span>
            ) : (
              "Scan Email"
            )}
          </button>
        </div>
        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-400">
            {error}
          </div>
        )}
      </div>

      {result && (
        <div className="card mt-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Scan Results
            </h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                result.verdict === "phishing"
                  ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                  : result.verdict === "suspicious"
                  ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
                  : "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
              }`}
            >
              {result.verdict.toUpperCase()}
            </span>
          </div>
          <div className="mb-4">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-light text-gray-900 dark:text-gray-100">
                {result.riskScore}
              </span>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                / 100 risk score
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
              <div
                className={`h-full transition-all ${
                  result.riskScore >= 70
                    ? "bg-red-500"
                    : result.riskScore >= 40
                    ? "bg-yellow-500"
                    : "bg-green-500"
                }`}
                style={{ width: `${result.riskScore}%` }}
              />
            </div>
          </div>
          {result.reasons && result.reasons.length > 0 && (
            <div className="mb-4">
              <h3 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                Analysis:
              </h3>
              <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                {result.reasons.map((r: string, idx: number) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 text-primary">•</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result.suggestedAction && (
            <div className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
              <strong>Recommendation:</strong> {result.suggestedAction}
            </div>
          )}
          {result.scanId && <FeedbackButtons scanId={result.scanId} />}
        </div>
      )}
    </div>
  );
}
