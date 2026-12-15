import type { ItemType } from '@/lib/types/shelf';
import type { PipPalette } from './pip-palettes';

export type PipState =
  | 'idle'
  | 'happy'
  | 'searching'
  | 'magic'
  | 'listening'
  | 'watching'
  | 'celebrate'
  | 'peek'
  | 'sleepy'
  | 'oops';

export interface ShelfMediaSummary {
  books: number;
  articles: number;
  podcasts: number;
  music: number;
  videos: number;
  links: number;
  isMcpAnnotated?: boolean;
  customAccentHex?: string;
}

export interface PipChameleonProfile {
  palette: PipPalette;
  ambientState: PipState;
  customColor?: string;
  vibeLabel: string;
}

/**
 * Summarize a shelf's item array into media counts for resolvePipChameleon().
 * Maps Virtual Bookshelf's ItemType ('book' | 'podcast' | 'podcast_episode' |
 * 'music' | 'video' | 'link') cleanly into the resolver buckets.
 */
export function summarizeShelfItems(
  items: ReadonlyArray<{ type: ItemType }>,
  options?: { isMcpAnnotated?: boolean; customAccentHex?: string }
): ShelfMediaSummary {
  const summary: ShelfMediaSummary = {
    books: 0,
    articles: 0,
    podcasts: 0,
    music: 0,
    videos: 0,
    links: 0,
    isMcpAnnotated: options?.isMcpAnnotated,
    customAccentHex: options?.customAccentHex,
  };

  for (const item of items) {
    switch (item.type) {
      case 'book':
        summary.books += 1;
        break;
      case 'podcast':
      case 'podcast_episode':
        summary.podcasts += 1;
        break;
      case 'music':
        summary.music += 1;
        break;
      case 'video':
        summary.videos += 1;
        break;
      case 'link':
        summary.links += 1;
        break;
    }
  }

  return summary;
}

/**
 * Pure deterministic resolver (zero AI latency) mapping any shelf's media mix
 * and optional custom accent color to Pip's palette and ambient state/prop.
 */
export function resolvePipChameleon(shelf: ShelfMediaSummary): PipChameleonProfile {
  const reading = shelf.books + shelf.articles;
  const audio = shelf.podcasts + shelf.music;
  const video = shelf.videos;
  const total = reading + audio + video + shelf.links;

  if (total === 0) {
    return { palette: 'hunter', ambientState: 'sleepy', vibeLabel: 'Empty Shelf' };
  }
  if (shelf.isMcpAnnotated && Math.max(reading, audio, video) / total < 0.6) {
    return {
      palette: 'sage',
      ambientState: 'magic',
      customColor: shelf.customAccentHex,
      vibeLabel: 'AI Curated',
    };
  }
  if (audio >= reading && audio >= video && audio > 0) {
    return {
      palette: 'oxblood',
      ambientState: 'listening',
      customColor: shelf.customAccentHex,
      vibeLabel: 'Listening Room',
    };
  }
  if (video > reading && video > audio) {
    return {
      palette: 'midnight',
      ambientState: 'watching',
      customColor: shelf.customAccentHex,
      vibeLabel: 'Screening Room',
    };
  }
  if (reading > 0 && reading / total >= 0.45) {
    return {
      palette: 'hunter',
      ambientState: 'searching',
      customColor: shelf.customAccentHex,
      vibeLabel: 'Reading Room',
    };
  }
  return {
    palette: 'brass',
    ambientState: 'idle',
    customColor: shelf.customAccentHex,
    vibeLabel: 'Curated Mix',
  };
}
