import { getItemsByShelfId } from '@/lib/db/queries';
import { isIndexableShelfItems } from '@/lib/shelf/indexability';
import { createLogger } from '@/lib/utils/logger';
import { buildSharePath } from '@/lib/utils/slug';

const logger = createLogger('IndexNow');

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_PRODUCTION_ORIGIN = 'https://virtualbookshelf.app';

/**
 * Public IndexNow ownership verification key.
 * Hosted verbatim at /<INDEXNOW_KEY>.txt (public/<INDEXNOW_KEY>.txt) per the
 * IndexNow specification — this is a public verification token, not a secret.
 */
export const DEFAULT_INDEXNOW_KEY = '4f8c2e9b71a64d30b5e18f2c6a9d3e74';

/** IndexNow allows up to 10,000 URLs per batch submission. */
const MAX_URLS_PER_BATCH = 10_000;
const REQUEST_TIMEOUT_MS = 5_000;

export interface IndexNowPayload {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
}

export interface SubmitIndexNowOptions {
  baseUrl?: string;
  key?: string;
  /** Allow submission outside production (used by the manual CLI script and tests). */
  force?: boolean;
  fetchImpl?: typeof fetch;
}

export interface SubmitIndexNowResult {
  submitted: boolean;
  status?: number;
  count: number;
  reason?: string;
}

export function getIndexNowKey(): string {
  return process.env.INDEXNOW_KEY?.trim() || DEFAULT_INDEXNOW_KEY;
}

export function isProductionIndexNowTarget(baseUrl: string): boolean {
  if (process.env.NODE_ENV !== 'production') return false;
  try {
    return new URL(baseUrl).origin === INDEXNOW_PRODUCTION_ORIGIN;
  } catch {
    return false;
  }
}

/**
 * Normalize relative paths or absolute URLs into a deduplicated IndexNow JSON
 * payload containing only URLs that belong to the target host.
 */
export function buildIndexNowPayload(
  urls: string[],
  options: { baseUrl?: string; key?: string } = {}
): IndexNowPayload | null {
  const baseUrl = (options.baseUrl ?? process.env.NEXT_PUBLIC_BASE_URL ?? INDEXNOW_PRODUCTION_ORIGIN).replace(/\/+$/, '');
  const key = options.key ?? getIndexNowKey();

  let parsedBase: URL;
  try {
    parsedBase = new URL(baseUrl);
  } catch {
    return null;
  }

  const normalized = new Set<string>();
  for (const raw of urls) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      const resolved = trimmed.startsWith('/')
        ? new URL(trimmed, parsedBase.origin)
        : new URL(trimmed);
      if (resolved.host !== parsedBase.host) continue;
      normalized.add(resolved.toString());
    } catch {
      // Skip malformed URL entries
    }
  }

  const urlList = Array.from(normalized).slice(0, MAX_URLS_PER_BATCH);
  if (urlList.length === 0) return null;

  return {
    host: parsedBase.host,
    key,
    keyLocation: `${parsedBase.origin}/${key}.txt`,
    urlList,
  };
}

/** Extract all <loc> URLs from a sitemap.xml body. */
export function extractSitemapUrls(xml: string): string[] {
  const urls: string[] = [];
  const locRegex = /<loc>([^<]+)<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = locRegex.exec(xml)) !== null) {
    const url = match[1].trim();
    if (url) urls.push(url);
  }
  return urls;
}

/**
 * Notify IndexNow (Bing / ChatGPT Search / Yandex / Seznam) about new or updated URLs.
 *
 * Safe to call from API routes: no-ops outside production unless `force: true`,
 * uses a short timeout, and never throws.
 */
export async function submitToIndexNow(
  urls: string[],
  options: SubmitIndexNowOptions = {}
): Promise<SubmitIndexNowResult> {
  const baseUrl = options.baseUrl ?? process.env.NEXT_PUBLIC_BASE_URL ?? INDEXNOW_PRODUCTION_ORIGIN;

  if (!options.force && !isProductionIndexNowTarget(baseUrl)) {
    return { submitted: false, count: 0, reason: 'non_production' };
  }

  const payload = buildIndexNowPayload(urls, { baseUrl, key: options.key });
  if (!payload) {
    return { submitted: false, count: 0, reason: 'no_valid_urls' };
  }

  const fetchFn = options.fetchImpl ?? fetch;

  try {
    const response = await fetchFn(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      logger.warn('IndexNow submission returned non-OK status', {
        status: response.status,
        count: payload.urlList.length,
      });
      return { submitted: false, status: response.status, count: payload.urlList.length };
    }

    logger.info('Submitted URLs to IndexNow', {
      status: response.status,
      count: payload.urlList.length,
    });
    return { submitted: true, status: response.status, count: payload.urlList.length };
  } catch (error) {
    logger.warn('IndexNow submission failed', {
      error: error instanceof Error ? error.message : String(error),
      count: payload.urlList.length,
    });
    return { submitted: false, count: payload.urlList.length, reason: 'network_error' };
  }
}

/**
 * Fire-and-forget IndexNow notification when a public shelf is published or updated.
 * Only notifies when the shelf passes the shared #388 indexability bar (3+ items,
 * 2+ curator notes) and only in production. Never throws.
 */
export async function notifyIndexNowForShelfInBackground(
  shelf: { id: string; name: string; share_token: string | null; is_public: boolean },
  options: SubmitIndexNowOptions = {}
): Promise<SubmitIndexNowResult> {
  const baseUrl = options.baseUrl ?? process.env.NEXT_PUBLIC_BASE_URL ?? INDEXNOW_PRODUCTION_ORIGIN;

  if (!options.force && !isProductionIndexNowTarget(baseUrl)) {
    return { submitted: false, count: 0, reason: 'non_production' };
  }
  if (!shelf.is_public || !shelf.share_token) {
    return { submitted: false, count: 0, reason: 'not_public' };
  }

  try {
    const items = await getItemsByShelfId(shelf.id);
    if (!isIndexableShelfItems(items)) {
      return { submitted: false, count: 0, reason: 'below_quality_bar' };
    }

    const canonicalPath = buildSharePath(shelf.name, shelf.share_token);
    return await submitToIndexNow([canonicalPath], { ...options, baseUrl });
  } catch (error) {
    logger.warn('Failed checking shelf indexability for IndexNow', {
      shelfId: shelf.id,
      error: error instanceof Error ? error.message : String(error),
    });
    return { submitted: false, count: 0, reason: 'error' };
  }
}
