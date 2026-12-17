import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchMicrolinkMetadata, usableImageUrl } from './microlink';

function mockMicrolinkImage(image: Record<string, unknown> | undefined) {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(
      JSON.stringify({ status: 'success', data: { title: 'Letters', image } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  );
}

describe('microlink', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('usableImageUrl', () => {
    it('keeps an image big enough for a cover', () => {
      expect(usableImageUrl({ url: 'https://x.com/a.png', width: 1200, height: 630 })).toBe(
        'https://x.com/a.png'
      );
    });

    it('drops an image too narrow or too short for a cover', () => {
      expect(usableImageUrl({ url: 'https://x.com/a.gif', width: 14, height: 14 })).toBeNull();
      expect(usableImageUrl({ url: 'https://x.com/a.png', width: 800, height: 40 })).toBeNull();
    });

    it('keeps an image whose size Microlink did not report', () => {
      expect(usableImageUrl({ url: 'https://x.com/a.png' })).toBe('https://x.com/a.png');
    });

    it('returns null for no image', () => {
      expect(usableImageUrl(undefined)).toBeNull();
    });
  });

  describe('fetchMicrolinkMetadata', () => {
    it('drops a 14x14 bullet GIF picked from a page with no preview image', async () => {
      mockMicrolinkImage({
        url: 'https://www.berkshirehathaway.com/letters/bullet.gif',
        width: 14,
        height: 14,
      });
      const data = await fetchMicrolinkMetadata('https://www.berkshirehathaway.com/letters/letters.html');
      expect(data.image).toBeNull();
      expect(data.title).toBe('Letters');
    });

    it('keeps a proper preview image', async () => {
      mockMicrolinkImage({ url: 'https://example.com/og.png', width: 1200, height: 630 });
      const data = await fetchMicrolinkMetadata('https://example.com/post');
      expect(data.image).toBe('https://example.com/og.png');
    });
  });
});
