/**
 * The one way to get preview metadata (title, image, publisher) for a pasted
 * link. Used by adding a link, the paste-a-list preview and the MCP connector.
 *
 * Order:
 * 1. Mock mode: a fixed result, no network.
 * 2. Cache, by URL.
 * 3. The page's own preview tags, fetched through the public-address-only
 *    fetcher. Free, no daily cap.
 * 4. Microlink, only when step 3 found no image. Its free tier is 50 requests
 *    a day, so it's kept for pages we can't read ourselves.
 *
 * A Microlink quota error reaches the caller only when step 3 also found
 * nothing, so the UI's "Or add manually" path still appears then.
 */

import { createLogger } from '@/lib/utils/logger';
import { SafeFetchError } from '@/lib/utils/safeFetch';
import { isMockMode } from './mockMode';
import { mockLinkMetadata } from './mockFixtures';
import { fetchMicrolinkMetadata, MicrolinkQuotaExceededError } from './microlink';
import { fetchPageMetadata } from './pageMetadata';
import {
  CACHE_TTL_SECONDS,
  getCachedLinkMetadata,
  setCachedLinkMetadata,
} from './linkMetadataCache';
import type { LinkMetadata } from './linkMetadataTypes';

export type { LinkMetadata } from './linkMetadataTypes';
export { MicrolinkQuotaExceededError, isYouTubeUrl } from './microlink';

const logger = createLogger('LinkMetadata');

/** Most of the time budget goes to our own fetch; Microlink gets the rest. */
const OWN_FETCH_SHARE = 0.5;
const OWN_FETCH_MAX_MS = 5000;
const MICROLINK_MIN_MS = 2000;

function validate(rawUrl: string): void {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('URL must use http or https protocol');
  }
}

/**
 * Preview metadata for a URL. Throws `MicrolinkQuotaExceededError` only when
 * nothing at all could be read and Microlink is out of quota; throws a plain
 * Error for a bad URL or when every source failed.
 *
 * @param timeoutMs - Budget for the whole lookup (default 10 s)
 */
export async function fetchLinkMetadata(
  url: string,
  timeoutMs: number = 10000
): Promise<LinkMetadata> {
  validate(url);
  if (isMockMode()) return mockLinkMetadata(url);

  const cached = await getCachedLinkMetadata(url);
  if (cached) return cached;

  const started = Date.now();
  let own: LinkMetadata | null = null;
  try {
    own = await fetchPageMetadata(url, {
      timeoutMs: Math.min(OWN_FETCH_MAX_MS, Math.round(timeoutMs * OWN_FETCH_SHARE)),
    });
  } catch (error) {
    // Expected for blocked addresses, PDFs, bot walls; Microlink may still help.
    logger.info('Own page fetch found nothing', {
      url,
      reason: error instanceof SafeFetchError ? error.code : 'error',
    });
  }

  if (own?.image) {
    await setCachedLinkMetadata(url, own, CACHE_TTL_SECONDS.withImage);
    return own;
  }

  const remaining = Math.max(MICROLINK_MIN_MS, timeoutMs - (Date.now() - started));
  try {
    const fromMicrolink = await fetchMicrolinkMetadata(url, remaining);
    // Our own read of the page knows its real title and site name better than
    // Microlink's guesses; Microlink only adds what we lacked.
    const merged: LinkMetadata = own
      ? {
          ...own,
          image: fromMicrolink.image,
          description: own.description ?? fromMicrolink.description,
        }
      : fromMicrolink;
    await setCachedLinkMetadata(
      url,
      merged,
      merged.image ? CACHE_TTL_SECONDS.withImage : CACHE_TTL_SECONDS.withoutImage
    );
    return merged;
  } catch (error) {
    if (own) {
      logger.info('Microlink unavailable; using the page’s own metadata', {
        url,
        quota: error instanceof MicrolinkQuotaExceededError,
      });
      await setCachedLinkMetadata(url, own, CACHE_TTL_SECONDS.incomplete);
      return own;
    }
    throw error;
  }
}
