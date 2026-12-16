const MAX_TRACKED_KEYS = 2000;
const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Resolve client IP from proxy headers or SvelteKit's optional getClientAddress(). */
export function resolveClientIp(request: Request, getClientAddress?: () => string): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;
  try {
    return getClientAddress?.() || 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Sliding-window in-memory rate limiter for defense-in-depth on public/auth endpoints. */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  const cutoff = now - windowMs;
  const recent = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  if (buckets.size >= MAX_TRACKED_KEYS && !buckets.has(key)) {
    const firstKey = buckets.keys().next().value;
    if (firstKey !== undefined) buckets.delete(firstKey);
  }
  buckets.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
  };
}

/** Clear all tracked rate-limit buckets (for unit tests). */
export function resetRateLimits(): void {
  buckets.clear();
}
