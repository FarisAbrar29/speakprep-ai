const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface ApiRateLimitConfig {
  bucket: string;
  limit: number;
  windowMs: number;
}

function cleanupExpired(now: number, maxWindowMs: number): void {
  for (const [key, timestamps] of buckets.entries()) {
    const active = timestamps.filter((ts) => now - ts < maxWindowMs);
    if (active.length === 0) {
      buckets.delete(key);
    } else if (active.length !== timestamps.length) {
      buckets.set(key, active);
    }
  }
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  if (buckets.size > 500) {
    cleanupExpired(now, windowMs);
  }

  const timestamps = buckets.get(key) ?? [];
  const active = timestamps.filter((ts) => now - ts < windowMs);

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowMs - (now - oldest)) / 1000)
    );
    buckets.set(key, active);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  active.push(now);
  buckets.set(key, active);
  return {
    allowed: true,
    remaining: Math.max(0, limit - active.length),
    retryAfterSeconds: 0,
  };
}

export function getApiRateLimitConfig(pathname: string): ApiRateLimitConfig {
  if (
    pathname === '/api/evaluate' ||
    pathname === '/api/writing/evaluate' ||
    pathname === '/api/shadowing'
  ) {
    return { bucket: 'heavy', limit: 20, windowMs: 60_000 };
  }
  if (pathname === '/api/tts') {
    return { bucket: 'tts', limit: 60, windowMs: 60_000 };
  }
  return { bucket: 'api', limit: 40, windowMs: 60_000 };
}
