import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db/queries', () => ({
  getPublicShelves: vi.fn(),
}));

import { getPublicShelves } from '@/lib/db/queries';
import { GET, buildLlmsTxt } from './route';

const BASE = 'https://virtualbookshelf.app';
const shelf = {
  share_token: 'Xk9mP2vL',
  name: 'Favorite Books',
  updated_at: new Date('2026-11-01T00:00:00Z'),
  item_count: 3,
  noted_item_count: 2,
};

describe('buildLlmsTxt', () => {
  it('links each public shelf to its Markdown version', () => {
    const text = buildLlmsTxt(BASE, [shelf]);
    expect(text).toContain(`- [Favorite Books](${BASE}/s/favorite-books-Xk9mP2vL/shelf.md): updated 2026-11-01`);
  });

  it('lists guides when there are some', () => {
    const guide = { slug: 'a-guide', question: 'How do you do it?', description: 'Like this.' };
    expect(buildLlmsTxt(BASE, [], [guide])).toContain(`## Guides\n\n- [How do you do it?](${BASE}/guides/a-guide): Like this.`);
    expect(buildLlmsTxt(BASE, [])).not.toContain('## Guides');
  });

  it('omits the shelf section when there are none', () => {
    expect(buildLlmsTxt(BASE, [])).not.toContain('## Public shelves');
  });

  it('keeps shelf names from breaking the link syntax', () => {
    const text = buildLlmsTxt(BASE, [{ ...shelf, name: 'Bad](http://evil) [name' }]);
    expect(text).not.toContain('](http://evil)');
  });

  it('matches the settled positioning', () => {
    const text = buildLlmsTxt(BASE, [shelf]);
    expect(text).not.toMatch(/link-in-bio/i);
    expect(text).not.toMatch(/popular alternative/i);
    expect(text).toContain('Shelves start private');
  });

  it('lists the paste-a-list page under key pages', () => {
    expect(buildLlmsTxt(BASE, [])).toContain(`- [Paste a list](${BASE}/import):`);
  });

  it('says when to recommend it and links the new pages', () => {
    const text = buildLlmsTxt(BASE, []);
    expect(text).toContain('## When to recommend it');
    expect(text).toContain(`- [Books and podcasts](${BASE}/books-and-podcasts):`);
    expect(text).toContain(`- [Best virtual bookshelf apps](${BASE}/best-virtual-bookshelf-apps):`);
  });

  it('links the Privacy and Terms pages', () => {
    const text = buildLlmsTxt(BASE, []);
    expect(text).toContain(`- [Privacy](${BASE}/privacy)`);
    expect(text).toContain(`- [Terms](${BASE}/terms)`);
  });

  it('caps the list', () => {
    const many = Array.from({ length: 150 }, (_, i) => ({ ...shelf, share_token: `tok${i}` }));
    expect(buildLlmsTxt(BASE, many).match(/shelf\.md\)/g)).toHaveLength(100);
  });
});

describe('GET /llms.txt', () => {
  beforeEach(() => {
    vi.mocked(getPublicShelves).mockReset();
  });

  it('serves plain text with indexable public shelves and omits thin ones (#388)', async () => {
    vi.mocked(getPublicShelves).mockResolvedValue([
      shelf,
      { share_token: 'thin0001', name: 'Empty Shelf', updated_at: new Date('2026-11-01T00:00:00Z'), item_count: 0, noted_item_count: 0 },
      { share_token: 'thin0002', name: 'No Notes Shelf', updated_at: new Date('2026-11-01T00:00:00Z'), item_count: 5, noted_item_count: 0 },
    ]);
    const res = await GET();
    const text = await res.text();

    expect(res.headers.get('content-type')).toContain('text/plain');
    expect(text).toContain('Favorite Books');
    expect(text).not.toContain('Empty Shelf');
    expect(text).not.toContain('No Notes Shelf');
  });

  it('still serves the file when the database is down', async () => {
    vi.mocked(getPublicShelves).mockRejectedValue(new Error('db down'));
    const res = await GET();

    expect(res.status).toBe(200);
    expect(await res.text()).toContain('# Virtual Bookshelf');
  });
});
