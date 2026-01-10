"use client";

import { useEffect, useState } from "react";

export default function ProfilePage() {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/me");
      const data = await res.json();
      setUser(data.user);
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="card text-center">
        <div className="flex items-center justify-center gap-2 text-gray-600 dark:text-gray-400">
          <svg
            className="h-5 w-5 animate-spin"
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
          Loading profile...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="card text-center">
        <p className="text-gray-600 dark:text-gray-400">
          You&apos;re not signed in. Sign in to see your reputation and feedback stats.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-light tracking-tight text-gray-900 dark:text-gray-100">
          Profile
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Your reputation is based on how often your feedback matches the community consensus.
        </p>
      </div>

      <div className="card">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            {user.name || "User"}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">{user.email}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg bg-gray-50 p-4 text-center dark:bg-gray-800/50">
            <div className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Reputation Score
            </div>
            <div className="mt-2 text-3xl font-light text-primary">
              {user.reputationScore}
            </div>
            <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Points earned
            </div>
          </div>
          <div className="rounded-lg bg-gray-50 p-4 text-center dark:bg-gray-800/50">
            <div className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Total Feedbacks
            </div>
            <div className="mt-2 text-3xl font-light text-gray-900 dark:text-gray-100">
              {user.feedbackCount}
            </div>
            <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Scans reviewed
            </div>
          </div>
          <div className="rounded-lg bg-gray-50 p-4 text-center dark:bg-gray-800/50">
            <div className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Correct Feedbacks
            </div>
            <div className="mt-2 text-3xl font-light text-gray-900 dark:text-gray-100">
              {user.correctFeedbackCount}
            </div>
            <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {user.feedbackCount > 0
                ? `${Math.round((user.correctFeedbackCount / user.feedbackCount) * 100)}% accuracy`
                : "No data"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
