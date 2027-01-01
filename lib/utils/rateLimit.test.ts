// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import { MAX_TRACKED_IDENTIFIERS, MemoryRateLimiter } from './memoryRateLimit';
import { _resetRateLimitCache, checkRateLimit, getLoginRateLimiter, isRateLimitingEnabled } from './rateLimit';

const search = (ip: string) =>
  middleware(
    new NextRequest('https://virtualbookshelf.app/api/search/books?q=x', {
      headers: { 'x-forwarded-for': ip },
    })
  );

describe('rate limiting without Upstash', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    _resetRateLimitCache();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    _resetRateLimitCache();
  });

  it('still limits production, per address, and lets requests back in after a minute', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    for (let i = 0; i < 30; i++) expect((await search('1.1.1.1')).status).toBe(200);

    const blocked = await search('1.1.1.1');
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('60');
    expect((await search('2.2.2.2')).status).toBe(200);

    vi.advanceTimersByTime(60_000);
    expect((await search('1.1.1.1')).status).toBe(200);
  });

  it('limits sign-in attempts to 5 a minute in production', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    for (let i = 0; i < 5; i++) {
      expect((await checkRateLimit(getLoginRateLimiter(), 'ip')).success).toBe(true);
    }
    expect((await checkRateLimit(getLoginRateLimiter(), 'ip')).success).toBe(false);
  });

  it.each(['preview', 'development', ''])('stays off when VERCEL_ENV is "%s"', (env) => {
    vi.stubEnv('VERCEL_ENV', env);
    expect(isRateLimitingEnabled()).toBe(false);
  });

  it('forgets the least recently seen address once the cap is reached', async () => {
    const limiter = new MemoryRateLimiter(1, 60_000);
    await limiter.limit('first');
    expect((await limiter.limit('first')).success).toBe(false);
    for (let i = 0; i < MAX_TRACKED_IDENTIFIERS; i++) await limiter.limit(`ip-${i}`);
    expect((await limiter.limit('first')).success).toBe(true);
  });
});
