"use client";

import Link from "next/link";

export function SignInButton() {
  return (
    <Link
      href="/auth/signin"
      className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-primary/90 hover:shadow-md"
    >
      Sign in
    </Link>
  );
}
