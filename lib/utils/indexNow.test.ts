import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Item } from '@/lib/types/shelf';

vi.mock('@/lib/db/queries', () => ({
  getItemsByShelfId: vi.fn(),
}));

import { getItemsByShelfId } from '@/lib/db/queries';
import {
  DEFAULT_INDEXNOW_KEY,
  INDEXNOW_ENDPOINT,
  buildIndexNowPayload,
  extractSitemapUrls,
  notifyIndexNowForShelfInBackground,
  submitToIndexNow,
} from './indexNow';

function createMockItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    shelf_id: 'shelf-1',
    user_id: 'user-1',
    type: 'book',
    title: 'Sample Book',
    creator: 'Author',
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

describe('indexNow', () => {
  beforeEach(() => {
    vi.mocked(getItemsByShelfId).mockReset();
  });

  describe('Verification file', () => {
    it('ships public/<DEFAULT_INDEXNOW_KEY>.txt matching DEFAULT_INDEXNOW_KEY', () => {
      const filePath = path.join(process.cwd(), 'public', `${DEFAULT_INDEXNOW_KEY}.txt`);
      expect(fs.existsSync(filePath)).toBe(true);
      expect(fs.readFileSync(filePath, 'utf8').trim()).toBe(DEFAULT_INDEXNOW_KEY);
    });
  });

  describe('buildIndexNowPayload', () => {
    it('normalizes relative paths, deduplicates, and filters off-host URLs', () => {
      const payload = buildIndexNowPayload(
        [
          '/guides/how-to-make-a-reading-wrap-up',
          'https://virtualbookshelf.app/guides/how-to-make-a-reading-wrap-up',
          'https://virtualbookshelf.app/goodreads-alternative',
          'https://other-site.example/page',
          '',
        ],
        { baseUrl: 'https://virtualbookshelf.app', key: 'testkey123' }
      );

      expect(payload).toEqual({
        host: 'virtualbookshelf.app',
        key: 'testkey123',
        keyLocation: 'https://virtualbookshelf.app/testkey123.txt',
        urlList: [
          'https://virtualbookshelf.app/guides/how-to-make-a-reading-wrap-up',
          'https://virtualbookshelf.app/goodreads-alternative',
        ],
      });
    });

    it('returns null when no valid on-host URLs remain', () => {
      expect(buildIndexNowPayload(['https://example.com/nope'], { baseUrl: 'https://virtualbookshelf.app' })).toBeNull();
    });
  });

  describe('extractSitemapUrls', () => {
    it('parses all <loc> entries from sitemap XML', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
        <urlset>
          <url><loc>https://virtualbookshelf.app</loc></url>
          <url><loc>https://virtualbookshelf.app/guides/how-to-make-a-reading-wrap-up</loc></url>
        </urlset>`;

      expect(extractSitemapUrls(xml)).toEqual([
        'https://virtualbookshelf.app',
        'https://virtualbookshelf.app/guides/how-to-make-a-reading-wrap-up',
      ]);
    });
  });

  describe('submitToIndexNow', () => {
    it('no-ops outside production unless force is set', async () => {
      const fetchMock = vi.fn();
      const result = await submitToIndexNow(['/guides/how-to-make-a-reading-wrap-up'], {
        baseUrl: 'https://virtualbookshelf.app',
        fetchImpl: fetchMock as unknown as typeof fetch,
      });

      expect(result).toEqual({ submitted: false, count: 0, reason: 'non_production' });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('POSTs the IndexNow payload and reports success when forced', async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
      const result = await submitToIndexNow(['/guides/how-to-make-a-reading-wrap-up'], {
        baseUrl: 'https://virtualbookshelf.app',
        key: 'testkey123',
        force: true,
        fetchImpl: fetchMock as unknown as typeof fetch,
      });

      expect(result).toEqual({ submitted: true, status: 200, count: 1 });
      expect(fetchMock).toHaveBeenCalledWith(
        INDEXNOW_ENDPOINT,
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        })
      );
    });

    it('never throws on network failure', async () => {
      const fetchMock = vi.fn().mockRejectedValue(new Error('offline'));
      const result = await submitToIndexNow(['/'], {
        baseUrl: 'https://virtualbookshelf.app',
        force: true,
        fetchImpl: fetchMock as unknown as typeof fetch,
      });

      expect(result).toEqual({ submitted: false, count: 1, reason: 'network_error' });
    });
  });

  describe('notifyIndexNowForShelfInBackground', () => {
    it('skips shelves that do not meet the #388 indexability bar', async () => {
      vi.mocked(getItemsByShelfId).mockResolvedValue([
        createMockItem({ id: '1', notes: 'Only one note' }),
        createMockItem({ id: '2', notes: null }),
        createMockItem({ id: '3', notes: null }),
      ]);
      const fetchMock = vi.fn();

      const result = await notifyIndexNowForShelfInBackground(
        { id: 'shelf-1', name: 'Thin Shelf', share_token: 'AbCd1234', is_public: true },
        { baseUrl: 'https://virtualbookshelf.app', force: true, fetchImpl: fetchMock as unknown as typeof fetch }
      );

      expect(result).toEqual({ submitted: false, count: 0, reason: 'below_quality_bar' });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('submits canonical shelf URL when the shelf is public and meets the quality bar', async () => {
      vi.mocked(getItemsByShelfId).mockResolvedValue([
        createMockItem({ id: '1', notes: 'Note one' }),
        createMockItem({ id: '2', notes: 'Note two' }),
        createMockItem({ id: '3', notes: null }),
      ]);
      const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));

      const result = await notifyIndexNowForShelfInBackground(
        { id: 'shelf-1', name: '2026 Reading Wrap-Up', share_token: 'XMeWE7tB', is_public: true },
        { baseUrl: 'https://virtualbookshelf.app', force: true, fetchImpl: fetchMock as unknown as typeof fetch }
      );

      expect(result).toEqual({ submitted: true, status: 202, count: 1 });
      const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
      expect(body.urlList).toEqual(['https://virtualbookshelf.app/s/2026-reading-wrap-up-XMeWE7tB']);
    });
  });
});
