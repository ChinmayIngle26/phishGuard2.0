"use client";

import { useState } from "react";
import Link from "next/link";
import FeedbackButtons from "@/components/FeedbackButtons";

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleScan() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/scan/url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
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
      <div className="text-center">
        <h1 className="text-5xl font-light tracking-tight text-gray-900 dark:text-gray-100 sm:text-6xl">
          PhishGuard
        </h1>
        <p className="mt-4 text-xl text-gray-600 dark:text-gray-400">
          AI-powered phishing detection for URLs and emails
        </p>
      </div>

      <div className="mt-12">
        <div className="card">
          <div className="flex gap-3">
            <input
              type="text"
              className="input-modern flex-1"
              placeholder="Enter URL to scan (e.g., https://example.com)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !loading && handleScan()}
            />
            <button
              disabled={loading || !url.trim()}
              onClick={handleScan}
              className="btn-primary whitespace-nowrap"
            >
              {loading ? (
                <span className="flex items-center gap-2">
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
                "Scan URL"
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
              <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
                <strong>Recommendation:</strong> {result.suggestedAction}
              </div>
            )}
            {result.scanId && <FeedbackButtons scanId={result.scanId} />}
          </div>
        )}

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link
            href="/scan/url"
            className="card group hover:shadow-lg"
          >
            <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-gray-100">
              URL Scanner
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Analyze URLs for phishing, brand impersonation, and suspicious patterns
            </p>
          </Link>
          <Link
            href="/scan/email"
            className="card group hover:shadow-lg"
          >
            <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-gray-100">
              Email Scanner
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Scan email content for phishing tactics and social engineering
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
