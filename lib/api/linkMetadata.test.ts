import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./mockMode', () => ({ isMockMode: vi.fn(() => false) }));
vi.mock('./googleBooks', () => ({ getBookVolume: vi.fn() }));
vi.mock('./pageMetadata', () => ({ fetchPageMetadata: vi.fn() }));
vi.mock('./microlink', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./microlink')>()),
  fetchMicrolinkMetadata: vi.fn(),
}));
vi.mock('./linkMetadataCache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./linkMetadataCache')>()),
  getCachedLinkMetadata: vi.fn(),
  setCachedLinkMetadata: vi.fn(),
}));

import { fetchLinkMetadata, refineLinkMetadata } from './linkMetadata';
import { getBookVolume } from './googleBooks';
import { isMockMode } from './mockMode';
import { fetchPageMetadata } from './pageMetadata';
import { fetchMicrolinkMetadata, MicrolinkQuotaExceededError } from './microlink';
import {
  CACHE_TTL_SECONDS,
  getCachedLinkMetadata,
  setCachedLinkMetadata,
} from './linkMetadataCache';
import { SafeFetchError } from '@/lib/utils/safeFetch';
import type { LinkMetadata } from './linkMetadataTypes';

const URL_ = 'https://www.cbc.ca/news/story';

function createMockMetadata(overrides: Partial<LinkMetadata> = {}): LinkMetadata {
  return {
    title: 'A CBC story',
    image: 'https://i.cbc.ca/story.jpg',
    publisher: 'CBC',
    description: 'What happened',
    url: URL_,
    ...overrides,
  };
}

describe('fetchLinkMetadata', () => {
  beforeEach(() => {
    vi.mocked(isMockMode).mockReturnValue(false);
    vi.mocked(getCachedLinkMetadata).mockReset().mockResolvedValue(null);
    vi.mocked(setCachedLinkMetadata).mockReset().mockResolvedValue(undefined);
    vi.mocked(fetchPageMetadata).mockReset();
    vi.mocked(fetchMicrolinkMetadata).mockReset();
  });

  describe('Order', () => {
    it('uses the page’s own tags and never calls Microlink when they have an image', async () => {
      vi.mocked(fetchPageMetadata).mockResolvedValue(createMockMetadata());

      expect(await fetchLinkMetadata(URL_)).toEqual(createMockMetadata());
      expect(fetchMicrolinkMetadata).not.toHaveBeenCalled();
      expect(setCachedLinkMetadata).toHaveBeenCalledWith(
        URL_,
        createMockMetadata(),
        CACHE_TTL_SECONDS.withImage
      );
    });

    it('returns a cached result with no fetch at all', async () => {
      vi.mocked(getCachedLinkMetadata).mockResolvedValue(createMockMetadata({ title: 'Cached' }));

      expect((await fetchLinkMetadata(URL_)).title).toBe('Cached');
      expect(fetchPageMetadata).not.toHaveBeenCalled();
      expect(fetchMicrolinkMetadata).not.toHaveBeenCalled();
    });

    it('asks Microlink for the image only, keeping the page’s own title and site name', async () => {
      vi.mocked(fetchPageMetadata).mockResolvedValue(
        createMockMetadata({ image: null, description: null })
      );
      vi.mocked(fetchMicrolinkMetadata).mockResolvedValue(
        createMockMetadata({ title: 'Guess', publisher: 'Cbc', image: 'https://ml.example/i.png' })
      );

      expect(await fetchLinkMetadata(URL_)).toEqual(
        createMockMetadata({ image: 'https://ml.example/i.png' })
      );
    });

    it('uses Microlink alone when the page can’t be read', async () => {
      vi.mocked(fetchPageMetadata).mockRejectedValue(new SafeFetchError('not_html', 'PDF'));
      vi.mocked(fetchMicrolinkMetadata).mockResolvedValue(createMockMetadata({ publisher: 'SEC' }));

      expect((await fetchLinkMetadata(URL_)).publisher).toBe('SEC');
    });
  });

  describe('When Microlink fails', () => {
    it('still returns the page’s own metadata when Microlink is out of quota, cached briefly', async () => {
      const own = createMockMetadata({ image: null });
      vi.mocked(fetchPageMetadata).mockResolvedValue(own);
      vi.mocked(fetchMicrolinkMetadata).mockRejectedValue(new MicrolinkQuotaExceededError());

      expect(await fetchLinkMetadata(URL_)).toEqual(own);
      expect(setCachedLinkMetadata).toHaveBeenCalledWith(URL_, own, CACHE_TTL_SECONDS.incomplete);
    });

    it('raises the quota error only when nothing at all could be read', async () => {
      vi.mocked(fetchPageMetadata).mockRejectedValue(new SafeFetchError('timeout', 'slow'));
      vi.mocked(fetchMicrolinkMetadata).mockRejectedValue(new MicrolinkQuotaExceededError());

      await expect(fetchLinkMetadata(URL_)).rejects.toBeInstanceOf(MicrolinkQuotaExceededError);
      expect(setCachedLinkMetadata).not.toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    it('rejects bad URLs before any lookup', async () => {
      await expect(fetchLinkMetadata('not a url')).rejects.toThrow('Invalid URL format');
      await expect(fetchLinkMetadata('javascript:alert(1)')).rejects.toThrow();
      expect(getCachedLinkMetadata).not.toHaveBeenCalled();
      expect(fetchPageMetadata).not.toHaveBeenCalled();
    });

    it('makes no request in mock mode', async () => {
      vi.mocked(isMockMode).mockReturnValue(true);

      expect((await fetchLinkMetadata(URL_)).publisher).toBe('cbc.ca');
      expect(getCachedLinkMetadata).not.toHaveBeenCalled();
      expect(fetchPageMetadata).not.toHaveBeenCalled();
    });

    it('caches a no-image result for a day when Microlink found nothing either', async () => {
      vi.mocked(fetchPageMetadata).mockResolvedValue(createMockMetadata({ image: null }));
      vi.mocked(fetchMicrolinkMetadata).mockResolvedValue(createMockMetadata({ image: null }));

      await fetchLinkMetadata(URL_);
      expect(setCachedLinkMetadata).toHaveBeenCalledWith(
        URL_,
        expect.objectContaining({ image: null }),
        CACHE_TTL_SECONDS.withoutImage
      );
    });
  });
});

describe('refineLinkMetadata (#374)', () => {
  const base: LinkMetadata = { title: 't', image: null, publisher: 'p', description: null, url: 'u' };

  beforeEach(() => {
    vi.mocked(getBookVolume).mockReset();
  });

  it('takes title and author from the Google Books volume', async () => {
    vi.mocked(getBookVolume).mockResolvedValueOnce({
      id: 'wrOQLV6xB-wC',
      title: "Harry Potter and the Sorcerer's Stone",
      creator: 'J.K. Rowling',
      imageUrl: 'https://books.google.com/cover.jpg',
      externalUrl: 'https://books.google.com/books?id=wrOQLV6xB-wC',
      type: 'book',
    });

    const refined = await refineLinkMetadata('https://books.google.com/books?id=wrOQLV6xB-wC', {
      ...base,
      title: "Harry Potter and the Sorcerer's Stone",
      publisher: 'Google Books',
    });

    expect(refined.publisher).toBe('J.K. Rowling');
    expect(refined.image).toBe('https://books.google.com/cover.jpg');
  });

  it('keeps the page metadata when the volume cannot be read', async () => {
    vi.mocked(getBookVolume).mockResolvedValueOnce(null);
    const page = { ...base, publisher: 'Google Books' };

    expect(await refineLinkMetadata('https://books.google.com/books?id=wrOQLV6xB-wC', page)).toEqual(page);
  });

  it('splits a Spotify album title into title and artist', async () => {
    const refined = await refineLinkMetadata('https://open.spotify.com/album/1weenld61qoidwYuZ1GESA', {
      ...base,
      title: 'Listen to Kind Of Blue - Album by Miles Davis | Spotify',
      publisher: 'Spotify',
    });

    expect(refined.title).toBe('Kind Of Blue');
    expect(refined.publisher).toBe('Miles Davis');
  });

  it('leaves other sites alone', async () => {
    const page = { ...base, title: 'Kind Of Blue - Album by Miles Davis' };
    expect(await refineLinkMetadata('https://example.com/a', page)).toEqual(page);
    expect(getBookVolume).not.toHaveBeenCalled();
  });
});

