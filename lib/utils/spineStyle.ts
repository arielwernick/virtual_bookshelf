/**
 * Pure geometry, color palette, and layout utilities for the Interactive 3D
 * Spine Bookshelf (?view=spines).
 *
 * Every visual attribute (spine width, height, binding finish, foil bands,
 * palette color, annotation tab colors) is derived deterministically from the
 * item's identity so a shelf renders identically across reloads, SSR, and
 * embeds with zero layout shift.
 */

import { BookcaseStyle, Item, ItemType, ShelfViewMode } from '@/lib/types/shelf';
import { stableHash } from '@/lib/utils/imageUtils';

// ============================================================================
// URL PARSING
// ============================================================================

export const BOOKCASE_STYLE_IDS: readonly BookcaseStyle[] = [
  'oak',
  'dark-academia',
  'twilight',
  'studio',
] as const;

export function parseShelfViewMode(value: string | null | undefined): ShelfViewMode {
  return value?.trim().toLowerCase() === 'spines' ? 'spines' : 'covers';
}

export function parseBookcaseStyle(value: string | null | undefined): BookcaseStyle {
  const normalized = value?.trim().toLowerCase();
  if (
    normalized === 'oak' ||
    normalized === 'dark-academia' ||
    normalized === 'twilight' ||
    normalized === 'studio'
  ) {
    return normalized;
  }
  return 'oak';
}

/**
 * Append view/style query params to a share or embed URL only when non-default,
 * keeping standard URLs clean.
 */
export function appendShelfViewParams(
  baseUrl: string,
  view: ShelfViewMode,
  style: BookcaseStyle = 'oak',
): string {
  if (view !== 'spines') return baseUrl;
  const separator = baseUrl.includes('?') ? '&' : '?';
  const stylePart = style !== 'oak' ? `&style=${encodeURIComponent(style)}` : '';
  return `${baseUrl}${separator}view=spines${stylePart}`;
}

// ============================================================================
// BOOKCASE AESTHETIC THEMES (BOOKTOK-ALIGNED)
// ============================================================================

export interface SpineColorSwatch {
  /** Base spine fill color */
  bg: string;
  /** Secondary deeper shade for cylindrical spine shading */
  bgDeep: string;
  /** Primary title ink color */
  text: string;
  /** Subtle foil band / emblem color */
  accent: string;
  /** Spine typography feel */
  font: 'serif' | 'sans';
}

export interface BookcaseThemeConfig {
  id: BookcaseStyle;
  label: string;
  tagline: string;
  /** Small preview dot shown in the style switcher */
  swatchHex: string;
  /** Outer bookcase cabinet frame background */
  frameBg: string;
  frameBorder: string;
  /** Recessed back-wall behind the books */
  backWallBg: string;
  /** Top warm/ambient spotlight wash inside each shelf bay */
  topGlow: string;
  /** Wooden or studio shelf ledge gradient */
  ledgeBg: string;
  ledgeTopEdge: string;
  ledgeShadow: string;
  /** Caption/plaque tones inside the cabinet */
  plaqueBg: string;
  plaqueText: string;
  plaqueMuted: string;
  /** Curated bookbinding palette for this aesthetic */
  palette: readonly SpineColorSwatch[];
}

export const BOOKCASE_THEMES: Record<BookcaseStyle, BookcaseThemeConfig> = {
  oak: {
    id: 'oak',
    label: 'Warm Oak',
    tagline: 'Cozy Bookshelf Wealth',
    swatchHex: '#a46c3e',
    frameBg: 'linear-gradient(180deg, #6e472b 0%, #583720 100%)',
    frameBorder: '#472c18',
    backWallBg: 'linear-gradient(180deg, #e8dccb 0%, #f4ece0 38%, #dfd0bc 100%)',
    topGlow: 'radial-gradient(ellipse at 50% 0%, rgba(255, 224, 166, 0.45) 0%, transparent 70%)',
    ledgeBg: 'linear-gradient(180deg, #b87e4c 0%, #8f5c34 45%, #694121 100%)',
    ledgeTopEdge: 'rgba(255, 229, 184, 0.42)',
    ledgeShadow: '0 10px 22px rgba(45, 24, 10, 0.45), 0 3px 6px rgba(45, 24, 10, 0.35)',
    plaqueBg: 'rgba(254, 250, 244, 0.92)',
    plaqueText: '#2c1a0e',
    plaqueMuted: '#78553a',
    palette: [
      { bg: '#203647', bgDeep: '#13222e', text: '#f6ebd4', accent: '#d8b06a', font: 'serif' },
      { bg: '#6e242a', bgDeep: '#4a1419', text: '#faeed7', accent: '#e0b872', font: 'serif' },
      { bg: '#274736', bgDeep: '#182f23', text: '#f3ebd8', accent: '#cfa866', font: 'serif' },
      { bg: '#b4692c', bgDeep: '#84491b', text: '#fff7e8', accent: '#f5d79b', font: 'sans' },
      { bg: '#ebe0cc', bgDeep: '#d2c3a8', text: '#2b2119', accent: '#8b4d2b', font: 'serif' },
      { bg: '#4f3856', bgDeep: '#342339', text: '#f6e8f9', accent: '#dfbe84', font: 'serif' },
      { bg: '#3c5a63', bgDeep: '#263b42', text: '#eef6f7', accent: '#c9d7d4', font: 'sans' },
      { bg: '#8c3f2e', bgDeep: '#61281c', text: '#fcefe4', accent: '#e6c185', font: 'serif' },
      { bg: '#2c2c30', bgDeep: '#18181b', text: '#f2ece1', accent: '#d4a656', font: 'sans' },
      { bg: '#5a6b48', bgDeep: '#3d4a30', text: '#f7f5e8', accent: '#d9c58e', font: 'serif' },
    ],
  },
  'dark-academia': {
    id: 'dark-academia',
    label: 'Dark Academia',
    tagline: 'Candlelit library mahogany',
    swatchHex: '#3c2418',
    frameBg: 'linear-gradient(180deg, #2b1a12 0%, #1c100b 100%)',
    frameBorder: '#120a07',
    backWallBg: 'linear-gradient(180deg, #1b1815 0%, #241e19 45%, #14110e 100%)',
    topGlow: 'radial-gradient(ellipse at 50% 0%, rgba(236, 179, 88, 0.28) 0%, transparent 72%)',
    ledgeBg: 'linear-gradient(180deg, #523220 0%, #382014 48%, #22120a 100%)',
    ledgeTopEdge: 'rgba(229, 179, 102, 0.25)',
    ledgeShadow: '0 12px 28px rgba(0, 0, 0, 0.7), 0 4px 10px rgba(0, 0, 0, 0.5)',
    plaqueBg: 'rgba(26, 20, 16, 0.92)',
    plaqueText: '#f3e7d1',
    plaqueMuted: '#cbb696',
    palette: [
      { bg: '#4a181e', bgDeep: '#2c0c10', text: '#f2dfba', accent: '#d5a858', font: 'serif' },
      { bg: '#1b3126', bgDeep: '#0f1f17', text: '#eee2c7', accent: '#cca052', font: 'serif' },
      { bg: '#1c2436', bgDeep: '#0f1522', text: '#ece3cf', accent: '#c9a35f', font: 'serif' },
      { bg: '#4b3322', bgDeep: '#2e1e13', text: '#f4e4c4', accent: '#d9b166', font: 'serif' },
      { bg: '#2f2724', bgDeep: '#1a1513', text: '#ece0cb', accent: '#c79b4b', font: 'serif' },
      { bg: '#372038', bgDeep: '#211122', text: '#f1e1cf', accent: '#d7af6a', font: 'serif' },
      { bg: '#694726', bgDeep: '#452d15', text: '#fbf0d9', accent: '#e7c580', font: 'serif' },
      { bg: '#d7c8ab', bgDeep: '#b8a685', text: '#24180f', accent: '#6e3f1d', font: 'serif' },
      { bg: '#203338', bgDeep: '#111e21', text: '#ebe4d3', accent: '#c7a461', font: 'serif' },
    ],
  },
  twilight: {
    id: 'twilight',
    label: 'Twilight',
    tagline: 'Romantasy velvet & gold foil',
    swatchHex: '#4f3574',
    frameBg: 'linear-gradient(180deg, #1f1733 0%, #120d21 100%)',
    frameBorder: '#0b0816',
    backWallBg: 'linear-gradient(180deg, #161129 0%, #22193d 50%, #130e24 100%)',
    topGlow: 'radial-gradient(ellipse at 50% 0%, rgba(196, 155, 255, 0.28) 0%, rgba(240, 198, 116, 0.1) 45%, transparent 75%)',
    ledgeBg: 'linear-gradient(180deg, #3c2d5c 0%, #281d40 48%, #181129 100%)',
    ledgeTopEdge: 'rgba(244, 211, 138, 0.35)',
    ledgeShadow: '0 12px 28px rgba(7, 4, 18, 0.72), 0 4px 10px rgba(7, 4, 18, 0.55)',
    plaqueBg: 'rgba(23, 17, 42, 0.92)',
    plaqueText: '#f5ecff',
    plaqueMuted: '#d0c2ea',
    palette: [
      { bg: '#2c1e4a', bgDeep: '#19102d', text: '#f6e7c6', accent: '#e8c474', font: 'serif' },
      { bg: '#5a1e3e', bgDeep: '#381026', text: '#fcecd9', accent: '#ecc77f', font: 'serif' },
      { bg: '#182b49', bgDeep: '#0d192e', text: '#eef0ff', accent: '#d8bc78', font: 'serif' },
      { bg: '#1b3f44', bgDeep: '#0f272b', text: '#eaf8f5', accent: '#dfc27c', font: 'serif' },
      { bg: '#3e295e', bgDeep: '#25173b', text: '#f5eaff', accent: '#f0cf84', font: 'serif' },
      { bg: '#732c45', bgDeep: '#4a192b', text: '#ffeff2', accent: '#f1cc8b', font: 'serif' },
      { bg: '#212233', bgDeep: '#11121d', text: '#f2e6ce', accent: '#e3be6b', font: 'serif' },
      { bg: '#dfd3e8', bgDeep: '#bfaecd', text: '#221433', accent: '#754d96', font: 'serif' },
    ],
  },
  studio: {
    id: 'studio',
    label: 'Studio',
    tagline: 'Bright architectural gallery',
    swatchHex: '#d6ccc2',
    frameBg: 'linear-gradient(180deg, #e7e2da 0%, #d8d1c7 100%)',
    frameBorder: '#c8bfb3',
    backWallBg: 'linear-gradient(180deg, #faf8f5 0%, #ffffff 55%, #f3efe9 100%)',
    topGlow: 'radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.9) 0%, transparent 65%)',
    ledgeBg: 'linear-gradient(180deg, #e3d6c5 0%, #cbb89f 55%, #b29c82 100%)',
    ledgeTopEdge: 'rgba(255, 255, 255, 0.7)',
    ledgeShadow: '0 8px 18px rgba(68, 56, 42, 0.18), 0 2px 5px rgba(68, 56, 42, 0.14)',
    plaqueBg: 'rgba(255, 255, 255, 0.94)',
    plaqueText: '#1c1917',
    plaqueMuted: '#78716c',
    palette: [
      { bg: '#1f2937', bgDeep: '#111827', text: '#f9fafb', accent: '#e5e7eb', font: 'sans' },
      { bg: '#c8553d', bgDeep: '#9d3e2b', text: '#fff8f5', accent: '#fbd6c8', font: 'sans' },
      { bg: '#2c5e63', bgDeep: '#1c4044', text: '#f0fafa', accent: '#b7dce0', font: 'sans' },
      { bg: '#e3b23c', bgDeep: '#bd8f24', text: '#241b06', accent: '#543e0c', font: 'sans' },
      { bg: '#2f4573', bgDeep: '#1d2d4f', text: '#f2f6ff', accent: '#c0d1f5', font: 'serif' },
      { bg: '#ece6dc', bgDeep: '#d5cdc0', text: '#1f1b16', accent: '#8c6d4f', font: 'serif' },
      { bg: '#5a7357', bgDeep: '#3d513b', text: '#f4faf3', accent: '#cde0cb', font: 'sans' },
      { bg: '#9b5c73', bgDeep: '#734053', text: '#fff5f8', accent: '#ebd0d9', font: 'serif' },
    ],
  },
};

// ============================================================================
// PER-ITEM SPINE METRICS
// ============================================================================

export interface SpineMetrics {
  /** Spine thickness in px */
  width: number;
  /** Spine height in px */
  height: number;
  /** Depth of the 3D book/sleeve front cover in px */
  coverWidth: number;
  /** Color swatch for the spine */
  swatch: SpineColorSwatch;
  /** Whether to draw decorative top/bottom foil bands */
  hasBands: boolean;
  /** Whether to draw a subtle double-line band */
  doubleBand: boolean;
  /** Whether to draw raised antique leather binding ribs */
  hasRibs: boolean;
  /** Tiny BookTok sticky annotation tab colors peeking from top (if item has notes) */
  annotationTabs: string[];
  /** Kind label for subtle media silhouette styling */
  silhouette: 'book' | 'vinyl' | 'audio' | 'video' | 'zine';
}

const ANNOTATION_TAB_COLORS = [
  '#f59e0b', // warm amber
  '#fb7185', // rose pink
  '#38bdf8', // sky blue
  '#34d399', // sage emerald
  '#c084fc', // lilac
] as const;

function silhouetteForType(type: ItemType): SpineMetrics['silhouette'] {
  switch (type) {
    case 'book':
      return 'book';
    case 'music':
      return 'vinyl';
    case 'podcast':
    case 'podcast_episode':
      return 'audio';
    case 'video':
      return 'video';
    default:
      return 'zine';
  }
}

/**
 * Compute deterministic 3D spine dimensions, palette, and BookTok annotation
 * details for an item.
 */
export function computeSpineMetrics(
  item: Pick<Item, 'id' | 'type' | 'title' | 'creator' | 'notes' | 'rating'>,
  style: BookcaseStyle,
): SpineMetrics {
  const theme = BOOKCASE_THEMES[style];
  const seed = `${item.id}|${item.title}|${item.creator}`;
  const hColor = stableHash(seed, theme.palette.length);
  const hWidth = stableHash(`${seed}|w`, 100);
  const hHeight = stableHash(`${seed}|h`, 100);
  const hDecor = stableHash(`${seed}|d`, 100);

  const silhouette = silhouetteForType(item.type);

  let width: number;
  let height: number;
  let coverWidth: number;

  switch (silhouette) {
    case 'book': {
      // Slightly wider for longer titles so vertical text stays legible
      const titleBoost = item.title.length > 28 ? 6 : item.title.length > 16 ? 3 : 0;
      width = 38 + Math.round((hWidth / 100) * 14) + titleBoost; // 38..58px
      height = 192 + Math.round((hHeight / 100) * 48); // 192..240px
      // True ~2:3 hardcover front-cover width when pulled out and turned toward the viewer
      coverWidth = Math.round(height * 0.68); // 131..163px
      break;
    }
    case 'vinyl': {
      width = 24 + Math.round((hWidth / 100) * 6); // 24..30px slim LP jacket
      height = 220 + Math.round((hHeight / 100) * 12); // tall 12" vinyl sleeve
      coverWidth = Math.round(height * 0.92); // near-square LP sleeve
      break;
    }
    case 'audio': {
      width = 30 + Math.round((hWidth / 100) * 8); // 30..38px
      height = 176 + Math.round((hHeight / 100) * 18); // 176..194px
      coverWidth = Math.round(height * 0.92); // square podcast artwork
      break;
    }
    case 'video': {
      width = 32 + Math.round((hWidth / 100) * 8); // 32..40px Criterion/VHS case
      height = 198 + Math.round((hHeight / 100) * 16); // 198..214px
      coverWidth = Math.round(height * 0.72);
      break;
    }
    case 'zine': {
      width = 28 + Math.round((hWidth / 100) * 8); // 28..36px
      height = 180 + Math.round((hHeight / 100) * 26); // 180..206px
      coverWidth = Math.round(height * 0.7);
      break;
    }
  }

  // BookTok annotation sticky tabs when curator left a note
  const annotationTabs: string[] = [];
  if (item.notes?.trim()) {
    const tabCount = item.notes.trim().length > 100 ? 3 : 2;
    for (let i = 0; i < tabCount; i++) {
      const idx = stableHash(`${seed}|tab|${i}`, ANNOTATION_TAB_COLORS.length);
      annotationTabs.push(ANNOTATION_TAB_COLORS[idx]);
    }
  }

  return {
    width,
    height,
    coverWidth,
    swatch: theme.palette[hColor],
    hasBands: silhouette === 'book' ? hDecor % 4 !== 0 : false,
    doubleBand: hDecor % 3 === 0,
    hasRibs:
      silhouette === 'book' &&
      (style === 'dark-academia' || (style === 'oak' && hDecor % 3 === 0)),
    annotationTabs,
    silhouette,
  };
}

// ============================================================================
// VARIABLE-WIDTH SPINE ROW PACKING
// ============================================================================

export interface SpineRow {
  items: Item[];
  /** Whether there is enough horizontal slack to give the last book a natural lean */
  canLeanLast: boolean;
}

export const SPINE_GAP_PX = 3;
const LEAN_SLACK_PX = 42;
const MOBILE_SCALE = 0.84;

/**
 * Compute the exact horizontal pixel offset (`<= 0`) to shift a spine inward
 * when it pulls out and turns open full-width, guaranteeing the opened cover
 * never clips past either wall of the bookcase on narrow mobile screens.
 */
export function computeSpinePullOffset(
  spineLeftPx: number,
  openCoverWidthPx: number,
  rowInnerWidthPx: number,
): number {
  const rightOverflow = spineLeftPx + openCoverWidthPx - rowInnerWidthPx;
  if (rightOverflow <= 0) return 0;
  // Never shift further left than the left wall of the row
  return -Math.min(spineLeftPx, Math.ceil(rightOverflow));
}

/**
 * Pack variable-width spines into bookshelf rows that fit `containerWidth`
 * without ever wrapping onto a second line under one wooden ledge.
 */
export function packSpineRows(
  items: Item[],
  containerWidth: number,
  style: BookcaseStyle,
  isMobile: boolean,
): SpineRow[] {
  if (items.length === 0) return [];

  // Account for cabinet border/padding + row left/right padding accurately so
  // rows never spill past the bookcase frame on 320px-390px phones.
  const horizontalPadding = isMobile ? 56 : 88;
  const available = Math.max(180, containerWidth - horizontalPadding);
  const scale = isMobile ? MOBILE_SCALE : 1;

  const rows: SpineRow[] = [];
  let currentRow: Item[] = [];
  let usedWidth = 0;

  for (const item of items) {
    const itemWidth = Math.round(computeSpineMetrics(item, style).width * scale);
    const needed = currentRow.length === 0 ? itemWidth : itemWidth + SPINE_GAP_PX;

    if (currentRow.length > 0 && usedWidth + needed > available) {
      rows.push({
        items: currentRow,
        canLeanLast:
          currentRow.length >= 3 && available - usedWidth >= LEAN_SLACK_PX,
      });
      currentRow = [item];
      usedWidth = itemWidth;
    } else {
      currentRow.push(item);
      usedWidth += needed;
    }
  }

  if (currentRow.length > 0) {
    rows.push({
      items: currentRow,
      canLeanLast:
        currentRow.length >= 3 && available - usedWidth >= LEAN_SLACK_PX,
    });
  }

  return rows;
}
