import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Item } from '@/lib/types/shelf';

vi.mock('@/lib/db/queries', () => ({
  getPublicVideoByVideoId: vi.fn(),
}));

import { getPublicVideoByVideoId } from '@/lib/db/queries';
import { generateMetadata } from './page';

function createMockVideoItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    shelf_id: 'shelf-1',
    user_id: 'user-1',
    type: 'video',
    title: 'Database Internals Talk',
    creator: 'Conference Channel',
    image_url: null,
    external_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    notes: null,
    rating: null,
    order_index: 0,
    created_at: new Date('2026-10-01T00:00:00Z'),
    updated_at: new Date('2026-10-01T00:00:00Z'),
    ...overrides,
  };
}

describe('Video watch page generateMetadata (#388)', () => {
  beforeEach(() => {
    vi.mocked(getPublicVideoByVideoId).mockReset();
  });

  it('sets noindex, follow when the video item has no curator note', async () => {
    vi.mocked(getPublicVideoByVideoId).mockResolvedValue({
      item: createMockVideoItem({ notes: null }),
      shelfName: 'Tech Talks',
      shelfShareToken: 'Xk9mP2vL',
    });

    const meta = await generateMetadata({
      params: Promise.resolve({ videoId: 'dQw4w9WgXcQ' }),
    });

    expect(meta.robots).toEqual({ index: false, follow: true });
  });

  it('sets noindex, follow when the video note is whitespace-only', async () => {
    vi.mocked(getPublicVideoByVideoId).mockResolvedValue({
      item: createMockVideoItem({ notes: '   \n  ' }),
      shelfName: 'Tech Talks',
      shelfShareToken: 'Xk9mP2vL',
    });

    const meta = await generateMetadata({
      params: Promise.resolve({ videoId: 'dQw4w9WgXcQ' }),
    });

    expect(meta.robots).toEqual({ index: false, follow: true });
  });

  it('leaves robots unset (indexable) when the video has a curator note', async () => {
    vi.mocked(getPublicVideoByVideoId).mockResolvedValue({
      item: createMockVideoItem({ notes: 'Clear walkthrough of LSM trees vs B-trees.' }),
      shelfName: 'Tech Talks',
      shelfShareToken: 'Xk9mP2vL',
    });

    const meta = await generateMetadata({
      params: Promise.resolve({ videoId: 'dQw4w9WgXcQ' }),
    });

    expect(meta.robots).toBeUndefined();
  });
});
