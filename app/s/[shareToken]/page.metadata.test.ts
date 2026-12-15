import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Item, Shelf } from '@/lib/types/shelf';

vi.mock('@/lib/db/queries', () => ({
  getShelfByShareToken: vi.fn(),
  getItemsByShelfId: vi.fn(),
}));

import { getShelfByShareToken, getItemsByShelfId } from '@/lib/db/queries';
import { generateMetadata } from './page';

function createMockShelf(overrides: Partial<Shelf> = {}): Shelf {
  return {
    id: 'shelf-1',
    user_id: 'user-1',
    name: 'Systems Reading List',
    description: 'Books on distributed systems.',
    share_token: 'Xk9mP2vL',
    is_public: true,
    created_at: new Date('2026-10-01T00:00:00Z'),
    updated_at: new Date('2026-11-01T00:00:00Z'),
    ...overrides,
  };
}

function createMockItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    shelf_id: 'shelf-1',
    user_id: 'user-1',
    type: 'book',
    title: 'Designing Data-Intensive Applications',
    creator: 'Martin Kleppmann',
    image_url: null,
    external_url: null,
    notes: null,
    rating: null,
    order_index: 0,
    created_at: new Date('2026-10-01T00:00:00Z'),
    updated_at: new Date('2026-10-01T00:00:00Z'),
    ...overrides,
  };
}

describe('Shared shelf generateMetadata (#388)', () => {
  beforeEach(() => {
    vi.mocked(getShelfByShareToken).mockReset();
    vi.mocked(getItemsByShelfId).mockReset();
  });

  it('sets noindex, follow on an empty or under-minimum public shelf', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf());
    vi.mocked(getItemsByShelfId).mockResolvedValue([
      createMockItem({ id: '1', notes: 'Great read', order_index: 0 }),
      createMockItem({ id: '2', notes: 'Must read', order_index: 1 }),
    ]);

    const meta = await generateMetadata({
      params: Promise.resolve({ shareToken: 'systems-reading-list-Xk9mP2vL' }),
    });

    expect(meta.robots).toEqual({ index: false, follow: true });
  });

  it('sets noindex, follow when a shelf has 3+ items but fewer than 2 curator notes', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf());
    vi.mocked(getItemsByShelfId).mockResolvedValue([
      createMockItem({ id: '1', notes: 'Only one note', order_index: 0 }),
      createMockItem({ id: '2', notes: '   ', order_index: 1 }),
      createMockItem({ id: '3', notes: null, order_index: 2 }),
    ]);

    const meta = await generateMetadata({
      params: Promise.resolve({ shareToken: 'systems-reading-list-Xk9mP2vL' }),
    });

    expect(meta.robots).toEqual({ index: false, follow: true });
  });

  it('leaves robots unset (indexable) when a public shelf meets the quality bar', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf());
    vi.mocked(getItemsByShelfId).mockResolvedValue([
      createMockItem({ id: '1', notes: 'Clear mental models for storage engines.', order_index: 0 }),
      createMockItem({ id: '2', notes: 'Still the best book on database internals.', order_index: 1 }),
      createMockItem({ id: '3', notes: null, order_index: 2 }),
    ]);

    const meta = await generateMetadata({
      params: Promise.resolve({ shareToken: 'systems-reading-list-Xk9mP2vL' }),
    });

    expect(meta.robots).toBeUndefined();
  });
});
