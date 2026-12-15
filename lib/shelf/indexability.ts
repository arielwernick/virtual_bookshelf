/** Minimum total items a public shelf needs to be indexed by search & AI crawlers (#388). */
export const MIN_INDEXABLE_SHELF_ITEMS = 3;

/** Minimum items with non-empty curator notes a public shelf needs to be indexed (#388). */
export const MIN_INDEXABLE_SHELF_NOTES = 2;

/** True when a curator note contains non-whitespace text. */
export function hasCuratorNote(notes: string | null | undefined): boolean {
  return typeof notes === 'string' && notes.trim().length > 0;
}

export interface ShelfIndexabilityStats {
  itemCount: number;
  notedItemCount: number;
}

/**
 * A public shelf is worth indexing in sitemap.xml, /llms.txt, and search engines
 * only when it has enough items AND genuine curator commentary — keeping empty,
 * test, and bare title-only shelves out of the index while keeping them shareable (#388).
 */
export function isIndexableShelf(stats: ShelfIndexabilityStats): boolean {
  return (
    stats.itemCount >= MIN_INDEXABLE_SHELF_ITEMS &&
    stats.notedItemCount >= MIN_INDEXABLE_SHELF_NOTES
  );
}

/** Convenience helper when the shelf's full items list is already loaded. */
export function isIndexableShelfItems(items: { notes?: string | null }[]): boolean {
  let notedItemCount = 0;
  for (const item of items) {
    if (hasCuratorNote(item.notes)) {
      notedItemCount += 1;
    }
  }
  return isIndexableShelf({ itemCount: items.length, notedItemCount });
}

/**
 * A /v/[videoId] watch page is worth indexing only when it carries a curator's
 * own note; without one it is just a thin wrapper around YouTube (#388).
 */
export function isIndexableVideo(notes: string | null | undefined): boolean {
  return hasCuratorNote(notes);
}
