const globalStore = globalThis as unknown as {
  __phishguardRateLimit?: Map<string, { count: number; resetAt: number }>;
};

const store =
  globalStore.__phishguardRateLimit ??
  new Map<string, { count: number; resetAt: number }>();

if (!globalStore.__phishguardRateLimit) {
  globalStore.__phishguardRateLimit = store;
}

type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: number;
};

export function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
): RateLimitResult {
  const now = Date.now();
  const existing = store.get(key);

  if (!existing || existing.resetAt < now) {
    const resetAt = now + windowMs;
    store.set(key, { count: 1, resetAt });
    return { ok: true, remaining: limit - 1, resetAt };
  }

  if (existing.count >= limit) {
    return { ok: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  store.set(key, existing);

  return {
    ok: true,
    remaining: limit - existing.count,
    resetAt: existing.resetAt,
  };
}

