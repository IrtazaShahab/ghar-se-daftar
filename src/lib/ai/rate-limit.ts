/**
 * Sliding-window rate limiter kept in memory. On Vercel each warm function
 * instance has its own copy, so the limits apply per instance: enough to stop
 * a single client hammering the assistant, not a hard global quota. For a
 * global limit, add Vercel Firewall rate limiting (or a shared store such as
 * Upstash Redis) in front of /api/chat.
 */
export function createRateLimiter({ limit, windowMs, maxKeys = 5000 }: { limit: number; windowMs: number; maxKeys?: number }) {
  const hits = new Map<string, number[]>();

  function recent(key: string, now: number) {
    const list = hits.get(key);
    if (!list) return [];
    const fresh = list.filter((time) => time > now - windowMs);
    if (fresh.length === 0) hits.delete(key);
    else if (fresh.length !== list.length) hits.set(key, fresh);
    return fresh;
  }

  return {
    /** Seconds until `key` may make another request; 0 when it may now. Does not count a request. */
    retryAfter(key: string, now = Date.now()) {
      const list = recent(key, now);
      if (list.length < limit) return 0;
      return Math.max(1, Math.ceil((list[0] + windowMs - now) / 1000));
    },
    /** Counts one request for `key`. */
    record(key: string, now = Date.now()) {
      const list = recent(key, now);
      hits.delete(key); // re-insert so the Map stays ordered by last use
      hits.set(key, [...list, now]);
      // Bound memory: forget the least recently used clients first.
      while (hits.size > maxKeys) hits.delete(hits.keys().next().value as string);
    }
  };
}

export type RateLimiter = ReturnType<typeof createRateLimiter>;

/** Checks every limiter first and counts the request in all of them only if none refuses it. */
export function consumeRateLimits(checks: Array<[RateLimiter, string]>, now = Date.now()) {
  const retryAfterSeconds = Math.max(0, ...checks.map(([limiter, key]) => limiter.retryAfter(key, now)));
  if (retryAfterSeconds > 0) return { ok: false as const, retryAfterSeconds };
  for (const [limiter, key] of checks) limiter.record(key, now);
  return { ok: true as const };
}
