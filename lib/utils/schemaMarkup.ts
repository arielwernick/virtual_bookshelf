/**
 * Schema.org JSON-LD markup generator for AI-readable shelf metadata
 *
 * A public shelf is a CollectionPage whose main entity is an ordered ItemList.
 * Every `@type` emitted here exists on schema.org: parsers silently drop types
 * they don't know, so an invented type hides the item (issue #283).
 */

import { Item, ItemType, Shelf } from '@/lib/types/shelf';
import { canonicalUrlForIdentity } from '@/lib/utils/itemIdentity';

type SchemaObject = Record<string, unknown>;

// Note: video items use 'CreativeWork', not 'VideoObject'. A shelf is a
// collection (ItemList) of many items, not a video "watch page" where a single
// video is the main, playable content. Declaring VideoObject here caused Google
// Search Console to report "Video isn't on a watch page" for every shelf that
// contained a video — the videos could never be indexed as video results, and
// the warning persisted. CreativeWork describes the item honestly without
// claiming video-indexing eligibility.
function getSchemaType(item: Item): string {
  switch (item.type) {
    case 'book':
      return 'Book';
    case 'podcast':
      return 'PodcastSeries';
    case 'podcast_episode':
      return 'PodcastEpisode';
    case 'music':
      // The item type doesn't say album or track; the Spotify URL does.
      return item.external_url?.includes('/album/') ? 'MusicAlbum' : 'MusicRecording';
    case 'video':
      return 'CreativeWork';
    case 'link':
    default:
      return 'WebPage';
  }
}

/**
 * The `creator` column holds different things per item type. Map each to the
 * property and entity type that is true for it, rather than calling
 * everything a Person.
 */
function creatorProperties(item: Item): SchemaObject {
  if (!item.creator) return {};

  switch (item.type as ItemType) {
    case 'book':
      return { author: { '@type': 'Person', name: item.creator } };
    case 'music':
      // schema.org: a MusicGroup "can also be a solo musician".
      return { byArtist: { '@type': 'MusicGroup', name: item.creator } };
    case 'podcast_episode':
      // For episodes the creator column is the show name.
      return { partOfSeries: { '@type': 'PodcastSeries', name: item.creator } };
    case 'podcast':
    case 'video':
    case 'link':
    default:
      // Publishers, channels and site names: an Organization is the closer fit.
      return { creator: { '@type': 'Organization', name: item.creator } };
  }
}

/**
 * Build a ListItem entry for a shelf item.
 *
 * Note: we deliberately do NOT emit `@type: "Review"` for curator notes or
 * ratings (issue #459). Google's Review snippet validator requires a named
 * `Review.author` (a real Person or Organization), and review snippets apply
 * to single-item pages rather than multi-item collections (`CollectionPage` /
 * `ItemList`). Shelf owners are never named on public surfaces, so an
 * unauthored Review triggered critical "Missing field 'author'" errors in
 * Search Console. Putting the curator's note on `ListItem.description` keeps
 * it structured as commentary on the shelf entry — not a description of the
 * work itself — while ratings and notes stay visible in SSR HTML and
 * `shelf.json` / `shelf.md`.
 */
function generateItemSchema(item: Item, index: number): SchemaObject {
  const schema: SchemaObject = {
    '@type': getSchemaType(item),
    name: item.title,
  };

  if (item.external_url) schema.url = item.external_url;
  if (item.image_url) schema.image = item.image_url;

  // A stable, canonical address for the work, when the item has an identifier
  // we recognise (issue #288). Lets a parser tell that two shelves hold the
  // same book even when their links differ.
  const sameAs = canonicalUrlForIdentity(item.source, item.source_id);
  if (sameAs && sameAs !== item.external_url) schema.sameAs = sameAs;

  Object.assign(schema, creatorProperties(item));

  const listItem: SchemaObject = {
    '@type': 'ListItem',
    position: index + 1,
    item: schema,
  };

  if (item.notes) listItem.description = item.notes;

  return listItem;
}

function sortItemsByOrder(items: Item[]): Item[] {
  return [...items].sort((a, b) => a.order_index - b.order_index);
}

export interface ShelfSchemaOptions {
  /** Absolute canonical URL of the shelf page; becomes `url` and `@id`. */
  url?: string;
}

// The owner is deliberately left out: usernames for Google sign-ups are derived
// from the email address, so publishing one can reveal part of that address.
export function generateShelfSchema(
  shelf: Shelf,
  items: Item[],
  options: ShelfSchemaOptions = {}
): SchemaObject {
  const itemSchemas = sortItemsByOrder(items).map((item, index) =>
    generateItemSchema(item, index)
  );

  const page: SchemaObject = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: shelf.name,
  };

  if (options.url) {
    page['@id'] = options.url;
    page.url = options.url;
  }
  if (shelf.description) page.description = shelf.description;
  if (shelf.created_at) page.datePublished = shelf.created_at.toISOString();
  if (shelf.updated_at) page.dateModified = shelf.updated_at.toISOString();

  page.mainEntity = {
    '@type': 'ItemList',
    name: shelf.name,
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    numberOfItems: itemSchemas.length,
    itemListElement: itemSchemas,
  };

  return page;
}

/**
 * Serialize JSON-LD for inlining in a <script> element.
 *
 * JSON.stringify alone is not enough there: shelf names, titles and notes are
 * user text, and a literal "</script>" inside one would end the element early.
 * Escaping these characters keeps the JSON identical once parsed.
 */
export function serializeJsonLd(schema: SchemaObject): string {
  return JSON.stringify(schema)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function generateShelfSchemaJson(
  shelf: Shelf,
  items: Item[],
  options: ShelfSchemaOptions = {}
): string {
  return serializeJsonLd(generateShelfSchema(shelf, items, options));
}

/**
 * Full VideoObject markup for a dedicated /v/[videoId] watch page.
 *
 * Unlike the collection page (which uses CreativeWork — see getSchemaType),
 * the watch page IS a real watch page: a single video that is the main,
 * embedded, playable content. That makes VideoObject appropriate and eligible
 * for Google video results. Required fields (name, thumbnailUrl, uploadDate)
 * are always emitted; embedUrl/contentUrl/description are added when available.
 */
export function generateVideoObjectSchema(
  item: Item,
  opts: { embedUrl: string; contentUrl: string; thumbnailUrl: string }
): SchemaObject {
  const schema: SchemaObject = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: item.title,
    thumbnailUrl: opts.thumbnailUrl,
    embedUrl: opts.embedUrl,
    contentUrl: opts.contentUrl,
    // Best available date: when the video was added to the shelf. Not the
    // original YouTube upload date (not stored), but a valid required value.
    uploadDate: item.created_at.toISOString(),
  };

  if (item.notes) schema.description = item.notes;
  if (item.creator) schema.creator = { '@type': 'Organization', name: item.creator };

  return schema;
}

export function generateVideoObjectSchemaJson(
  item: Item,
  opts: { embedUrl: string; contentUrl: string; thumbnailUrl: string }
): string {
  return serializeJsonLd(generateVideoObjectSchema(item, opts));
}
