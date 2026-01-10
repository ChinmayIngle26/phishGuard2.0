import type { PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";

/**
 * Helper to run DB operations safely. Returns undefined on error and logs the error.
 * Use this when DB failure should not break request handling.
 */
export async function tryDb<T>(
  fn: (prisma: PrismaClient) => Promise<T>,
  onError?: (err: unknown) => T | undefined,
): Promise<T | undefined> {
  try {
    return await fn(prisma as unknown as PrismaClient);
  } catch (err) {
    console.error("Database operation failed (safe):", err);
    return onError ? onError(err) : undefined;
  }
}

export async function isDbAvailable(): Promise<boolean> {
  try {
    // simple ping
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma as any).$queryRaw`SELECT 1`;
    return true;
  } catch (err) {
    return false;
  }
}
