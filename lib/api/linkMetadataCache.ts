/**
 * Cache of link preview metadata, by URL, in Upstash Redis (the same store
 * the rate limiter uses). Every call is best effort: with Upstash not
 * configured, or failing, lookups miss and writes do nothing.
 */

import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';
import { createLogger } from '@/lib/utils/logger';
import type { LinkMetadata } from './linkMetadataTypes';

const logger = createLogger('LinkMetadataCache');

const KEY_PREFIX = 'linkmeta:v1:';

/** How long a result is kept, by how good it was. */
export const CACHE_TTL_SECONDS = {
  /** Found an image: pages rarely change their preview image. */
  withImage: 7 * 24 * 60 * 60,
  /** Looked everywhere, no image. Try again tomorrow. */
  withoutImage: 24 * 60 * 60,
  /** No image, and Microlink was skipped or failed: retry soon. */
  incomplete: 60 * 60,
} as const;

let _redis: Redis | null | undefined;

function getRedis(): Redis | null {
  if (_redis === undefined) {
    _redis =
      process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
        ? Redis.fromEnv()
        : null;
  }
  return _redis;
}

/** For tests: forget the client so env changes are picked up. */
export function resetLinkMetadataCacheClient(): void {
  _redis = undefined;
}

/**
 * The cache key for a URL: lowercase host, no fragment, no trailing slash on
 * the path, hashed so keys stay short.
 */
export function cacheKey(rawUrl: string): string {
  const url = new URL(rawUrl);
  url.hash = '';
  url.hostname = url.hostname.toLowerCase();
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
  const digest = createHash('sha256').update(url.toString()).digest('hex').slice(0, 40);
  return KEY_PREFIX + digest;
}

export async function getCachedLinkMetadata(url: string): Promise<LinkMetadata | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    return (await redis.get<LinkMetadata>(cacheKey(url))) ?? null;
  } catch (error) {
    logger.warn('Link metadata cache read failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function setCachedLinkMetadata(
  url: string,
  metadata: LinkMetadata,
  ttlSeconds: number
): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(cacheKey(url), metadata, { ex: ttlSeconds });
  } catch (error) {
    logger.warn('Link metadata cache write failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
