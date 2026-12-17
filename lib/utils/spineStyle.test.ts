import { describe, it, expect } from 'vitest';
import {
  appendShelfViewParams,
  computeSpineMetrics,
  computeSpinePullOffset,
  packSpineRows,
  parseBookcaseStyle,
  parseShelfViewMode,
} from './spineStyle';
import { Item } from '@/lib/types/shelf';

function createMockItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    shelf_id: 'shelf-1',
    user_id: 'user-1',
    type: 'book',
    title: 'The Secret History',
    creator: 'Donna Tartt',
    image_url: null,
    external_url: null,
    notes: null,
    rating: null,
    order_index: 0,
    created_at: new Date('2026-12-01T00:00:00Z'),
    updated_at: new Date('2026-12-01T00:00:00Z'),
    ...overrides,
  };
}

describe('spineStyle utilities', () => {
  describe('parseShelfViewMode & parseBookcaseStyle', () => {
    it('defaults unknown view values to covers and recognizes spines', () => {
      expect(parseShelfViewMode(null)).toBe('covers');
      expect(parseShelfViewMode('grid')).toBe('covers');
      expect(parseShelfViewMode('spines')).toBe('spines');
      expect(parseShelfViewMode(' SPINES ')).toBe('spines');
    });

    it('defaults unknown style values to oak and accepts valid BookTok aesthetics', () => {
      expect(parseBookcaseStyle(undefined)).toBe('oak');
      expect(parseBookcaseStyle('neon')).toBe('oak');
      expect(parseBookcaseStyle('dark-academia')).toBe('dark-academia');
      expect(parseBookcaseStyle('twilight')).toBe('twilight');
      expect(parseBookcaseStyle('studio')).toBe('studio');
    });

    it('appends clean query parameters only when non-default', () => {
      expect(appendShelfViewParams('https://virtualbookshelf.app/s/abc', 'covers', 'dark-academia')).toBe(
        'https://virtualbookshelf.app/s/abc',
      );
      expect(appendShelfViewParams('https://virtualbookshelf.app/s/abc', 'spines', 'oak')).toBe(
        'https://virtualbookshelf.app/s/abc?view=spines',
      );
      expect(appendShelfViewParams('https://virtualbookshelf.app/s/abc', 'spines', 'twilight')).toBe(
        'https://virtualbookshelf.app/s/abc?view=spines&style=twilight',
      );
      expect(appendShelfViewParams('https://virtualbookshelf.app/embed/abc?bg=transparent', 'spines', 'dark-academia')).toBe(
        'https://virtualbookshelf.app/embed/abc?bg=transparent&view=spines&style=dark-academia',
      );
    });
  });

  describe('computeSpineMetrics', () => {
    it('is deterministic for the same item and aesthetic', () => {
      const item = createMockItem();
      expect(computeSpineMetrics(item, 'oak')).toEqual(computeSpineMetrics(item, 'oak'));
    });

    it('maps each media type to its authentic silhouette', () => {
      expect(computeSpineMetrics(createMockItem({ type: 'book' }), 'oak').silhouette).toBe('book');
      expect(computeSpineMetrics(createMockItem({ type: 'music' }), 'oak').silhouette).toBe('vinyl');
      expect(computeSpineMetrics(createMockItem({ type: 'podcast' }), 'oak').silhouette).toBe('audio');
      expect(computeSpineMetrics(createMockItem({ type: 'podcast_episode' }), 'oak').silhouette).toBe('audio');
      expect(computeSpineMetrics(createMockItem({ type: 'video' }), 'oak').silhouette).toBe('video');
      expect(computeSpineMetrics(createMockItem({ type: 'link' }), 'oak').silhouette).toBe('zine');
    });

    it('adds BookTok sticky annotation tabs when notes exist', () => {
      const noNote = computeSpineMetrics(createMockItem({ notes: null }), 'oak');
      const shortNote = computeSpineMetrics(createMockItem({ notes: 'Loved it!' }), 'oak');
      const longNote = computeSpineMetrics(
        createMockItem({ notes: 'A'.repeat(120) }),
        'oak',
      );

      expect(noNote.annotationTabs).toHaveLength(0);
      expect(shortNote.annotationTabs).toHaveLength(2);
      expect(longNote.annotationTabs).toHaveLength(3);
    });
  });

  describe('packSpineRows', () => {
    it('returns empty rows for empty items', () => {
      expect(packSpineRows([], 900, 'oak', false)).toEqual([]);
    });

    it('packs variable-width spines into multiple rows without exceeding container width', () => {
      const items = Array.from({ length: 16 }, (_, i) =>
        createMockItem({ id: `book-${i}`, title: `Book Title ${i}` }),
      );
      const rows = packSpineRows(items, 420, 'oak', false);

      expect(rows.length).toBeGreaterThan(1);
      expect(rows.reduce((sum, r) => sum + r.items.length, 0)).toBe(16);
    });

    it('enables natural leaning on a row with enough books and horizontal slack', () => {
      const items = Array.from({ length: 4 }, (_, i) =>
        createMockItem({ id: `book-${i}`, title: `Book ${i}` }),
      );
      const rows = packSpineRows(items, 900, 'oak', false);

      expect(rows).toHaveLength(1);
      expect(rows[0].canLeanLast).toBe(true);
    });
  });

  describe('computeSpinePullOffset', () => {
    it('returns 0 when the opened cover fits inside the row', () => {
      expect(computeSpinePullOffset(0, 140, 320)).toBe(0);
      expect(computeSpinePullOffset(120, 140, 320)).toBe(0);
    });

    it('shifts right-edge spines inward so covers never clip on mobile', () => {
      expect(computeSpinePullOffset(260, 160, 320)).toBe(-100);
      // Never shifts past the left wall
      expect(computeSpinePullOffset(50, 300, 200)).toBe(-50);
    });
  });
});
