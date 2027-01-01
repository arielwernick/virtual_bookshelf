/** What callers need from a limiter; Upstash's Ratelimit satisfies it. */
export interface RateLimiter {
  limit(identifier: string): Promise<{
    success: boolean;
    limit: number;
    remaining: number;
    /** When requests are allowed again, in epoch milliseconds. */
    reset: number;
  }>;
}

/** Identifiers tracked at once, so many addresses can't grow memory forever. */
export const MAX_TRACKED_IDENTIFIERS = 10_000;

/**
 * A sliding-window limiter that counts in this process's memory. Used in
 * production only when Upstash isn't configured (see rateLimit.ts).
 */
export class MemoryRateLimiter implements RateLimiter {
  /** Times of allowed requests per identifier, least recently used first. */
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number
  ) {}

  async limit(identifier: string) {
    const now = Date.now();
    const recent = (this.hits.get(identifier) ?? []).filter((time) => now - time < this.windowMs);
    const success = recent.length < this.max;
    if (success) recent.push(now);

    // Re-insert so the map stays ordered by last use, then drop the oldest.
    this.hits.delete(identifier);
    this.hits.set(identifier, recent);
    if (this.hits.size > MAX_TRACKED_IDENTIFIERS) {
      const oldest = this.hits.keys().next().value;
      if (oldest !== undefined) this.hits.delete(oldest);
    }

    return {
      success,
      limit: this.max,
      remaining: this.max - recent.length,
      reset: recent[0] + this.windowMs,
    };
  }
}
