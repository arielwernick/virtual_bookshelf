import type { ItemType } from '@/lib/types/shelf';

/**
 * Short labels for the type badge on item cards and in the item window.
 * Never show the raw `ItemType` value: `podcast_episode` is a database name.
 */
export const ITEM_TYPE_BADGE_LABELS: Record<ItemType, string> = {
  book: 'book',
  podcast: 'podcast',
  podcast_episode: 'episode',
  music: 'music',
  video: 'video',
  link: 'link',
};

/** Placeholder for the search box in the Add Item form, per searchable type. */
export function searchPlaceholder(type: ItemType): string {
  switch (type) {
    case 'book':
      return 'Search for books...';
    case 'podcast':
      return 'Search for podcasts...';
    case 'music':
      return 'Search for albums, artists or tracks...';
    default:
      return 'Search...';
  }
}

