import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/db/queries', () => ({
  getShelfByShareToken: vi.fn(),
  getItemsByShelfId: vi.fn(),
}));

import { getShelfByShareToken } from '@/lib/db/queries';
import { middleware } from './middleware';
import { Shelf } from '@/lib/types/shelf';

function createMockShelf(overrides: Partial<Shelf> = {}): Shelf {
  return {
    id: 'shelf-1',
    user_id: 'user-1',
    name: 'Favorite Books',
    description: null,
    share_token: 'Xk9mP2vL',
    is_public: true,
    created_at: new Date('2026-09-01T00:00:00Z'),
    updated_at: new Date('2026-11-01T00:00:00Z'),
    ...overrides,
  };
}

const visit = (path: string) => middleware(new NextRequest(`https://virtualbookshelf.app${path}`));

describe('middleware: shared shelf redirects (#463)', () => {
  beforeEach(() => {
    vi.mocked(getShelfByShareToken).mockReset().mockResolvedValue(createMockShelf());
  });

  it.each(['/s/Xk9mP2vL', '/s/old-name-Xk9mP2vL'])('keeps the query string when redirecting %s', async (path) => {
    const res = await visit(`${path}?utm_source=x&view=spines`);
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe(
      'https://virtualbookshelf.app/s/favorite-books-Xk9mP2vL?utm_source=x&view=spines'
    );
  });

  it('passes a canonical URL through', async () => {
    const res = await visit('/s/favorite-books-Xk9mP2vL?utm_source=x');
    expect(res.headers.get('location')).toBeNull();
  });

  it('does no lookup without a query string', async () => {
    const res = await visit('/s/Xk9mP2vL');
    expect(res.headers.get('location')).toBeNull();
    expect(getShelfByShareToken).not.toHaveBeenCalled();
  });

  it('never redirects to a private shelf name', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf({ is_public: false }));
    const res = await visit('/s/Xk9mP2vL?utm_source=x');
    expect(res.headers.get('location')).toBeNull();
  });

  it('serves the page when the lookup fails', async () => {
    vi.mocked(getShelfByShareToken).mockRejectedValue(new Error('db down'));
    const res = await visit('/s/Xk9mP2vL?utm_source=x');
    expect(res.status).toBe(200);
  });
});
