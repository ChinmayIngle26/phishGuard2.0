"use client";

import { useState } from "react";

type Props = {
  scanId: string;
};

export default function FeedbackButtons({ scanId }: Props) {
  const [submitting, setSubmitting] = useState<"CORRECT" | "FALSE_POSITIVE" | "FALSE_NEGATIVE" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function send(label: "CORRECT" | "FALSE_POSITIVE" | "FALSE_NEGATIVE") {
    setSubmitting(label);
    setMessage(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scanId, label }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send feedback");
      setMessage("Thanks for your feedback!");
    } catch (e: any) {
      setMessage(e.message);
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="mt-6 border-t border-gray-200 pt-4 dark:border-gray-800">
      <p className="mb-3 text-sm font-medium text-gray-700 dark:text-gray-300">
        Was this analysis accurate?
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          disabled={!!submitting}
          onClick={() => send("CORRECT")}
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          {submitting === "CORRECT" ? "..." : "Looks correct"}
        </button>
        <button
          disabled={!!submitting}
          onClick={() => send("FALSE_POSITIVE")}
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          {submitting === "FALSE_POSITIVE" ? "..." : "False positive"}
        </button>
        <button
          disabled={!!submitting}
          onClick={() => send("FALSE_NEGATIVE")}
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          {submitting === "FALSE_NEGATIVE" ? "..." : "Missed phishing"}
        </button>
      </div>
      {message && (
        <p className={`mt-3 text-xs ${message.includes("Thanks") ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
