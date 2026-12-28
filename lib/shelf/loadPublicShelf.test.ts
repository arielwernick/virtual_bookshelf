import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/queries', () => ({
  getShelfByShareToken: vi.fn(),
  getItemsByShelfId: vi.fn(),
}));

import { getShelfByShareToken, getItemsByShelfId } from '@/lib/db/queries';
import { loadPublicShelf, twinHeaders } from './loadPublicShelf';
import { GET as getMarkdown } from '@/app/s/[shareToken]/shelf.md/route';
import { GET as getJson } from '@/app/s/[shareToken]/shelf.json/route';
import { GET as getFeed } from '@/app/s/[shareToken]/feed.json/route';
import { GET as getShare } from '@/app/api/shelf/share/[shareToken]/route';
import { NextRequest } from 'next/server';
import { Shelf } from '@/lib/types/shelf';

function createMockShelf(overrides: Partial<Shelf> = {}): Shelf {
  return {
    id: 'shelf-internal-id',
    user_id: 'owner-internal-id',
    name: 'Favorite Books',
    description: null,
    share_token: 'Xk9mP2vL',
    is_public: true,
    created_at: new Date('2026-09-01T00:00:00Z'),
    updated_at: new Date('2026-11-01T00:00:00Z'),
    ...overrides,
  };
}

const params = (shareToken: string) => ({ params: Promise.resolve({ shareToken }) });
const request = new Request('https://virtualbookshelf.app/s/x');

describe('loadPublicShelf', () => {
  beforeEach(() => {
    vi.mocked(getShelfByShareToken).mockReset();
    vi.mocked(getItemsByShelfId).mockReset().mockResolvedValue([]);
  });

  it('looks the shelf up by the token after the slug', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf());

    const loaded = await loadPublicShelf('favorite-books-Xk9mP2vL');

    expect(getShelfByShareToken).toHaveBeenCalledWith('Xk9mP2vL');
    expect(loaded?.shelf.name).toBe('Favorite Books');
  });

  it('returns null for a private shelf without loading its items', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf({ is_public: false }));

    expect(await loadPublicShelf('Xk9mP2vL')).toBeNull();
    expect(getItemsByShelfId).not.toHaveBeenCalled();
  });

  it('returns null for an unknown shelf', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(null);
    expect(await loadPublicShelf('nope')).toBeNull();
  });
});

describe('GET /api/shelf/share/[shareToken] (#463)', () => {
  const get = (shareToken: string) =>
    getShare(new NextRequest('https://virtualbookshelf.app/api/shelf/share/x'), params(shareToken));

  beforeEach(() => {
    vi.mocked(getItemsByShelfId).mockReset().mockResolvedValue([]);
    vi.mocked(getShelfByShareToken)
      .mockReset()
      .mockImplementation(async (token) => (token === 'Xk9mP2vL' ? createMockShelf() : null));
  });

  it.each(['Xk9mP2vL', 'favorite-books-Xk9mP2vL'])('returns the shelf for %s', async (param) => {
    const res = await get(param);
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ name: 'Favorite Books', share_token: 'Xk9mP2vL' });
    expect(JSON.stringify(data)).not.toContain('internal-id');
  });

  it('finds a legacy token that contains a hyphen', async () => {
    vi.mocked(getShelfByShareToken).mockImplementation(async (token) =>
      token === 'legacy-token' ? createMockShelf({ share_token: 'legacy-token' }) : null
    );
    expect((await get('legacy-token')).status).toBe(200);
  });

  it('answers 404 for a private shelf', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf({ is_public: false }));
    expect((await get('favorite-books-Xk9mP2vL')).status).toBe(404);
  });
});

describe('machine-readable shelf routes', () => {
  beforeEach(() => {
    vi.mocked(getShelfByShareToken).mockReset();
    vi.mocked(getItemsByShelfId).mockReset().mockResolvedValue([]);
  });

  it.each([
    ['shelf.md', getMarkdown, 'text/markdown'],
    ['shelf.json', getJson, 'application/json'],
    ['feed.json', getFeed, 'application/feed+json'],
  ] as const)('%s answers 200 for a public shelf, canonical to the HTML page', async (_name, GET, type) => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf());

    const res = await GET(request, params('favorite-books-Xk9mP2vL'));

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain(type);
    expect(res.headers.get('link')).toContain('/s/favorite-books-Xk9mP2vL>; rel="canonical"');
    expect(res.headers.get('x-robots-tag')).toBe('noindex');
    expect(await res.text()).not.toContain('owner-internal-id');
  });

  it.each([
    ['shelf.md', getMarkdown],
    ['shelf.json', getJson],
    ['feed.json', getFeed],
  ] as const)('%s answers 404 for a private shelf', async (_name, GET) => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf({ is_public: false }));

    const res = await GET(request, params('Xk9mP2vL'));

    expect(res.status).toBe(404);
  });
});

describe('twinHeaders', () => {
  it('caches briefly, so an unpublished shelf stops being served within minutes', () => {
    const headers = twinHeaders(createMockShelf(), 'text/markdown') as Record<string, string>;
    const maxAge = Number(/s-maxage=(\d+)/.exec(headers['Cache-Control'])?.[1]);
    const stale = Number(/stale-while-revalidate=(\d+)/.exec(headers['Cache-Control'])?.[1]);

    expect(maxAge).toBeLessThanOrEqual(60);
    expect(stale).toBeLessThanOrEqual(300);
  });
});
