import { describe, it, expect } from 'vitest';
import {
  MIN_INDEXABLE_SHELF_ITEMS,
  MIN_INDEXABLE_SHELF_NOTES,
  hasCuratorNote,
  isIndexableShelf,
  isIndexableShelfItems,
  isIndexableVideo,
} from './indexability';

describe('indexability (#388)', () => {
  describe('hasCuratorNote / isIndexableVideo', () => {
    it('rejects null, undefined, empty, and whitespace-only notes', () => {
      expect(hasCuratorNote(null)).toBe(false);
      expect(hasCuratorNote(undefined)).toBe(false);
      expect(hasCuratorNote('')).toBe(false);
      expect(hasCuratorNote('   \n\t  ')).toBe(false);
      expect(isIndexableVideo(null)).toBe(false);
      expect(isIndexableVideo('   ')).toBe(false);
    });

    it('accepts non-empty curator notes', () => {
      expect(hasCuratorNote('Best explanation of Raft I have seen.')).toBe(true);
      expect(isIndexableVideo('Best explanation of Raft I have seen.')).toBe(true);
    });
  });

  describe('isIndexableShelf', () => {
    it('requires both the minimum item count and minimum noted items', () => {
      expect(isIndexableShelf({ itemCount: 0, notedItemCount: 0 })).toBe(false);
      expect(
        isIndexableShelf({
          itemCount: MIN_INDEXABLE_SHELF_ITEMS - 1,
          notedItemCount: MIN_INDEXABLE_SHELF_NOTES,
        })
      ).toBe(false);
      expect(
        isIndexableShelf({
          itemCount: MIN_INDEXABLE_SHELF_ITEMS,
          notedItemCount: MIN_INDEXABLE_SHELF_NOTES - 1,
        })
      ).toBe(false);
      expect(isIndexableShelf({ itemCount: 6, notedItemCount: 0 })).toBe(false);
      expect(
        isIndexableShelf({
          itemCount: MIN_INDEXABLE_SHELF_ITEMS,
          notedItemCount: MIN_INDEXABLE_SHELF_NOTES,
        })
      ).toBe(true);
      expect(isIndexableShelf({ itemCount: 8, notedItemCount: 5 })).toBe(true);
    });
  });

  describe('isIndexableShelfItems', () => {
    it('counts only items with non-whitespace notes', () => {
      expect(
        isIndexableShelfItems([
          { notes: 'Note one' },
          { notes: '   ' },
          { notes: null },
        ])
      ).toBe(false);

      expect(
        isIndexableShelfItems([
          { notes: 'Note one' },
          { notes: 'Note two' },
          { notes: null },
        ])
      ).toBe(true);
    });
  });
});
