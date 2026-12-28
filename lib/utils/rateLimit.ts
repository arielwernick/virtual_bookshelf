import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';
import { createLogger } from '@/lib/utils/logger';
import { MemoryRateLimiter, type RateLimiter } from '@/lib/utils/memoryRateLimit';

const logger = createLogger('RateLimit');

/**
 * Rate limiting for sign-in, routes that call paid APIs, and view counting.
 *
 * Upstash Redis holds the counts, shared by every server instance. Production
 * never runs without a limit: if Upstash isn't configured there, each instance
 * counts in its own memory instead. That is weaker (a visitor spread across
 * instances gets more requests), so it is a safety net, not a replacement.
 */

// Lazy initialization to avoid build-time errors when env vars aren't set
let _redis: Redis | null = null;

function getRedis(): Redis {
  if (!_redis) {
    // Check if Upstash credentials are configured
    if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
      throw new Error(
        'Upstash Redis not configured. Rate limiting is disabled. ' +
        'Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in your environment.'
      );
    }
    _redis = Redis.fromEnv();
  }
  return _redis;
}

/** A limiter allowing `max` requests per minute per identifier. */
function createLimiter(max: number, prefix: string, analytics: boolean): RateLimiter {
  if (!isUpstashConfigured()) {
    logger.error('Upstash is not configured; counting requests in memory, per instance', { prefix });
    return new MemoryRateLimiter(max, 60_000);
  }
  return new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(max, '1 m'),
    analytics,
    prefix,
  });
}

// Lazy-initialized rate limiters
let _loginRateLimiter: RateLimiter | null = null;
let _signupRateLimiter: RateLimiter | null = null;
let _oauthRateLimiter: RateLimiter | null = null;
let _externalApiRateLimiter: RateLimiter | null = null;
let _viewRateLimiter: RateLimiter | null = null;

/**
 * Rate limiter for login endpoint: 5 requests per minute
 * Prevents brute force password attacks
 */
export function getLoginRateLimiter(): RateLimiter {
  if (!_loginRateLimiter) {
    _loginRateLimiter = createLimiter(5, 'ratelimit:login', true);
  }
  return _loginRateLimiter;
}

/**
 * Rate limiter for signup endpoint: 3 requests per minute
 * Prevents spam account creation
 */
export function getSignupRateLimiter(): RateLimiter {
  if (!_signupRateLimiter) {
    _signupRateLimiter = createLimiter(3, 'ratelimit:signup', true);
  }
  return _signupRateLimiter;
}

/**
 * Rate limiter for OAuth endpoint: 10 requests per minute
 * More lenient since OAuth has its own rate limits
 */
export function getOAuthRateLimiter(): RateLimiter {
  if (!_oauthRateLimiter) {
    _oauthRateLimiter = createLimiter(10, 'ratelimit:oauth', true);
  }
  return _oauthRateLimiter;
}

/**
 * Rate limiter for routes that fan out to paid/quota'd external APIs
 * (Spotify, Google Books, YouTube, Yahoo Finance, Microlink): 30 requests
 * per minute per IP. Protects upstream quotas from anonymous abuse.
 */
export function getExternalApiRateLimiter(): RateLimiter {
  if (!_externalApiRateLimiter) {
    _externalApiRateLimiter = createLimiter(30, 'ratelimit:external_api', true);
  }
  return _externalApiRateLimiter;
}

/**
 * Rate limiter for public shelf view counting: 60 requests per minute per IP.
 * Analytics are off so viewer IPs aren't kept in Redis beyond the window.
 */
export function getViewRateLimiter(): RateLimiter {
  if (!_viewRateLimiter) {
    _viewRateLimiter = createLimiter(60, 'ratelimit:views', false);
  }
  return _viewRateLimiter;
}

/**
 * Extract client IP from request headers.
 * Handles proxied requests (Vercel, Cloudflare, etc.)
 */
export function getClientIP(request: Request): string {
  // Check common proxy headers in order of reliability
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    // x-forwarded-for can contain multiple IPs, the first is the client
    return forwardedFor.split(',')[0].trim();
  }
  
  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }
  
  // Fallback for local development
  return '127.0.0.1';
}

/**
 * Result of a rate limit check
 */
export type RateLimitResult =
  | { success: true; response?: undefined }
  | { success: false; response: NextResponse };

/**
 * Check rate limit and return appropriate response if exceeded.
 * Returns success: true if within limit, or a 429 response if exceeded.
 */
export async function checkRateLimit(
  limiter: RateLimiter,
  identifier: string
): Promise<RateLimitResult> {
  const { success, limit, remaining, reset } = await limiter.limit(identifier);
  
  if (!success) {
    const retryAfter = Math.ceil((reset - Date.now()) / 1000);
    
    return {
      success: false,
      response: NextResponse.json(
        { 
          success: false, 
          error: 'Too many requests. Please try again later.',
          retryAfter 
        },
        { 
          status: 429,
          headers: {
            'Retry-After': retryAfter.toString(),
            'X-RateLimit-Limit': limit.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': reset.toString(),
          }
        }
      ),
    };
  }
  
  return { success: true };
}

function isUpstashConfigured(): boolean {
  return !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

/**
 * Whether requests are limited. Always true in production (see the top of this
 * file). Previews and local development are limited only when Upstash is set,
 * so automated tests there aren't blocked.
 */
export function isRateLimitingEnabled(): boolean {
  return isUpstashConfigured() || process.env.VERCEL_ENV === 'production';
}

// Reset cache for testing
export function _resetRateLimitCache(): void {
  _redis = null;
  _loginRateLimiter = null;
  _signupRateLimiter = null;
  _oauthRateLimiter = null;
  _externalApiRateLimiter = null;
  _viewRateLimiter = null;
}
