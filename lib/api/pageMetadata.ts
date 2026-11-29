/**
 * Read a page's own link-preview tags (Open Graph, Twitter cards, <title>)
 * without a metadata service. Most news, blog and government pages publish
 * these, and reading them costs nothing and has no daily cap.
 */

import { safeFetchHtml, type SafeFetchOptions } from '@/lib/utils/safeFetch';
import type { LinkMetadata } from './linkMetadataTypes';

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

function clean(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const text = decodeEntities(value).replace(/\s+/g, ' ').trim();
  return text || undefined;
}

/** Attributes of one tag, keys lowercased. */
function attributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern = /([^\s=/>"']+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(tag))) {
    attrs[match[1].toLowerCase()] = match[3] ?? match[4] ?? match[5] ?? '';
  }
  return attrs;
}

/** An absolute http(s) URL, or undefined. Upgrades http images to https. */
function absoluteUrl(value: string | undefined, base: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(decodeEntities(value.trim()), base);
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Pull preview metadata out of a page's HTML. `pageUrl` is where the page
 * was served from, for relative URLs and the publisher fallback.
 */
export function parsePageMetadata(html: string, pageUrl: string): LinkMetadata {
  // Only the head matters; ignore everything after it.
  const headEnd = html.search(/<\/head\s*>/i);
  const head = headEnd === -1 ? html : html.slice(0, headEnd);

  const meta = new Map<string, string>();
  for (const tag of head.match(/<meta\b[^>]*>/gi) ?? []) {
    const attrs = attributes(tag);
    const key = (attrs.property ?? attrs.name ?? attrs.itemprop ?? '').toLowerCase();
    const content = attrs.content;
    // The first tag of a name wins, as in most preview renderers.
    if (key && content && !meta.has(key)) meta.set(key, content);
  }

  const titleTag = head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const finalUrl = absoluteUrl(meta.get('og:url'), pageUrl) ?? pageUrl;
  const domain = new URL(pageUrl).hostname.replace(/^www\./, '');

  const image =
    absoluteUrl(meta.get('og:image:secure_url'), pageUrl) ??
    absoluteUrl(meta.get('og:image'), pageUrl) ??
    absoluteUrl(meta.get('og:image:url'), pageUrl) ??
    absoluteUrl(meta.get('twitter:image'), pageUrl) ??
    absoluteUrl(meta.get('twitter:image:src'), pageUrl) ??
    null;

  return {
    title: clean(meta.get('og:title')) ?? clean(meta.get('twitter:title')) ?? clean(titleTag) ?? domain,
    image,
    publisher: clean(meta.get('og:site_name')) ?? clean(meta.get('application-name')) ?? domain,
    description:
      clean(meta.get('og:description')) ??
      clean(meta.get('twitter:description')) ??
      clean(meta.get('description')) ??
      null,
    url: finalUrl,
  };
}

/**
 * Fetch a page (through the public-address-only fetcher) and read its
 * preview tags. Throws SafeFetchError when the page can't be fetched.
 */
export async function fetchPageMetadata(
  url: string,
  options: SafeFetchOptions = {}
): Promise<LinkMetadata> {
  const page = await safeFetchHtml(url, options);
  return parsePageMetadata(page.body, page.url);
}
