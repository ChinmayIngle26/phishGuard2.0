import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/currentUser";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/signin");
  }

  let scans = [];
  try {
    scans = await prisma.scan.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
  } catch (err) {
    console.warn("DB unavailable when loading dashboard scans, showing empty list", err);
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-light tracking-tight text-gray-900 dark:text-gray-100">
          Dashboard
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Your recent URL and email scans.
        </p>
      </div>

      {scans.length === 0 ? (
        <div className="card text-center">
          <p className="text-gray-600 dark:text-gray-400">
            No scans yet. Try scanning a URL or email to get started.
          </p>
          <div className="mt-4 flex gap-3 justify-center">
            <Link href="/scan/url" className="btn-primary">
              Scan URL
            </Link>
            <Link href="/scan/email" className="btn-secondary">
              Scan Email
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {scans.map((scan) => (
            <Link
              key={scan.id}
              href={`/scan/${scan.type.toLowerCase()}`}
              className="card group block transition-all hover:shadow-lg"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                      {scan.type}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        scan.aiVerdict === "phishing"
                          ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                          : scan.aiVerdict === "suspicious"
                          ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
                          : "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                      }`}
                    >
                      {scan.aiVerdict}
                    </span>
                  </div>
                  <p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">
                    {scan.url || scan.content?.slice(0, 100)}
                  </p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {new Date(scan.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <div className="text-2xl font-light text-gray-900 dark:text-gray-100">
                    {scan.riskScore}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    /100
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
