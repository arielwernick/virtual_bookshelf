import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/queries', () => ({
  getPublicShelves: vi.fn(),
  getPublicVideoItems: vi.fn(),
}));

import { getPublicShelves, getPublicVideoItems } from '@/lib/db/queries';
import sitemap from './sitemap';

const indexableShelf = {
  share_token: 'Xk9mP2vL',
  name: 'Favorite Books',
  updated_at: new Date('2026-11-01T00:00:00Z'),
  item_count: 3,
  noted_item_count: 2,
};

describe('sitemap', () => {
  beforeEach(() => {
    vi.mocked(getPublicShelves).mockResolvedValue([indexableShelf]);
    vi.mocked(getPublicVideoItems).mockResolvedValue([]);
  });

  it('lists the homepage as the bare origin, the form Next.js prints in its canonical (#427)', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toContain('https://virtualbookshelf.app');
  });

  it('lists public shelves that meet the quality bar at their canonical URL (#388)', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith('/s/favorite-books-Xk9mP2vL'))).toBe(true);
  });

  it('leaves out empty, short, and unannotated shelves from the sitemap (#388)', async () => {
    vi.mocked(getPublicShelves).mockResolvedValue([
      { share_token: 'empty001', name: 'Empty Shelf', updated_at: new Date('2026-11-01T00:00:00Z'), item_count: 0, noted_item_count: 0 },
      { share_token: 'short002', name: 'Two Items', updated_at: new Date('2026-11-01T00:00:00Z'), item_count: 2, noted_item_count: 2 },
      { share_token: 'bare0003', name: 'No Notes', updated_at: new Date('2026-11-01T00:00:00Z'), item_count: 6, noted_item_count: 1 },
      indexableShelf,
    ]);

    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls.some((url) => url.includes('empty001'))).toBe(false);
    expect(urls.some((url) => url.includes('short002'))).toBe(false);
    expect(urls.some((url) => url.includes('bare0003'))).toBe(false);
    expect(urls.some((url) => url.endsWith('/s/favorite-books-Xk9mP2vL'))).toBe(true);
  });

  it('lists only /v/ video pages that have a curator note (#388)', async () => {
    vi.mocked(getPublicVideoItems).mockResolvedValue([
      { external_url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', updated_at: new Date('2026-11-01T00:00:00Z'), notes: null },
      { external_url: 'https://www.youtube.com/watch?v=bbbbbbbbbbb', updated_at: new Date('2026-11-01T00:00:00Z'), notes: '   ' },
      { external_url: 'https://www.youtube.com/watch?v=ccccccccccc', updated_at: new Date('2026-11-02T00:00:00Z'), notes: 'Best talk on Postgres indexing.' },
    ]);

    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls.some((url) => url.endsWith('/v/aaaaaaaaaaa'))).toBe(false);
    expect(urls.some((url) => url.endsWith('/v/bbbbbbbbbbb'))).toBe(false);
    expect(urls.some((url) => url.endsWith('/v/ccccccccccc'))).toBe(true);
  });

  it('lists the paste-a-list page, which works without an account', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith('/import'))).toBe(true);
  });

  it('lists the books-and-podcasts, BookTok 3D bookshelf, and app comparison pages', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith('/books-and-podcasts'))).toBe(true);
    expect(urls.some((url) => url.endsWith('/booktok-bookshelf'))).toBe(true);
    expect(urls.some((url) => url.endsWith('/best-virtual-bookshelf-apps'))).toBe(true);
  });

  it('leaves out sign-in pages, which are not search destinations', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => /\/(login|signup)$/.test(url))).toBe(false);
  });

  it('lists the Privacy and Terms pages', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith('/privacy'))).toBe(true);
    expect(urls.some((url) => url.endsWith('/terms'))).toBe(true);
  });

  it('lists the MCP connector page', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith('/mcp'))).toBe(true);
  });

  it('lists the guides index and each guide', async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith('/guides'))).toBe(true);
    expect(urls.some((url) => url.endsWith('/guides/how-to-add-a-reading-list-to-your-resume'))).toBe(true);
  });

  it('does not stamp the homepage with the current time', async () => {
    const [home] = await sitemap();
    expect(home.lastModified).toBeUndefined();
  });
});
