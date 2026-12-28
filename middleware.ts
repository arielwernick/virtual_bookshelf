import { NextRequest, NextResponse } from 'next/server';
import {
  getExternalApiRateLimiter,
  checkRateLimit,
  isRateLimitingEnabled,
  getClientIP,
} from '@/lib/utils/rateLimit';
import { shareRedirectPath } from '@/lib/shelf/shareRedirect';
import { createLogger } from '@/lib/utils/logger';

const logger = createLogger('Middleware');

// Routes that fan out to paid/quota'd external APIs and need IP rate limiting.
// Order matters: prefix matches are checked top-down.
const EXTERNAL_API_PREFIXES = [
  '/api/search/',
  '/api/import/',
  '/api/items/from-url',
  // Open client registration writes a database row per call (issue #296)
  '/api/oauth/register',
];

function needsExternalApiRateLimit(pathname: string): boolean {
  return EXTERNAL_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

const SHARED_SHELF_PATH = /^\/s\/([^/]+)$/;

/**
 * Redirect a bare-token or old-slug shelf URL and keep its query string
 * (issue #463). URLs without one go straight to the cached page, which
 * redirects them itself.
 */
async function redirectSharedShelf(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const param = SHARED_SHELF_PATH.exec(pathname)?.[1];
  if (!param || !search) return NextResponse.next();

  try {
    const path = await shareRedirectPath(param, search);
    if (path) return NextResponse.redirect(new URL(path, request.url), 308);
  } catch (error) {
    // The page still redirects, only without the query string
    logger.errorWithException('Shelf redirect lookup failed; serving the page', error);
  }
  return NextResponse.next();
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/s/')) {
    return redirectSharedShelf(request);
  }

  if (!needsExternalApiRateLimit(pathname)) {
    return NextResponse.next();
  }

  // Gracefully no-op when Upstash isn't configured (e.g. local dev without env).
  if (!isRateLimitingEnabled()) {
    return NextResponse.next();
  }

  try {
    const ip = getClientIP(request);
    const result = await checkRateLimit(getExternalApiRateLimiter(), `ip:${ip}`);
    if (!result.success && result.response) {
      return result.response;
    }
  } catch (error) {
    // If the limiter itself fails (Redis hiccup), fail open rather than 500-ing the user.
    logger.errorWithException('Rate limit check failed; allowing request', error);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/search/:path*',
    '/api/import/:path*',
    '/api/items/from-url',
    '/api/oauth/register',
    '/s/:shareToken',
  ],
};
