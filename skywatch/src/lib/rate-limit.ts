type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): { allowed: boolean; remaining: number; retryAfter: number } {
  const now = Date.now();
  const current = buckets.get(key);
  const resetAt = current && current.resetAt > now ? current.resetAt : now + windowSeconds * 1000;
  const count = current && current.resetAt > now ? current.count + 1 : 1;

  buckets.set(key, { count, resetAt });

  if (count > limit) {
    return { allowed: false, remaining: 0, retryAfter: Math.ceil((resetAt - now) / 1000) };
  }

  return { allowed: true, remaining: Math.max(0, limit - count), retryAfter: 0 };
}

export function clientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "unknown"
  );
}
