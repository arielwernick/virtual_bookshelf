import { describe, it, expect, beforeEach } from 'vitest';
import {
  cacheKey,
  getCachedLinkMetadata,
  resetLinkMetadataCacheClient,
  setCachedLinkMetadata,
} from './linkMetadataCache';

describe('cacheKey', () => {
  it('treats spellings of the same page alike', () => {
    const key = cacheKey('https://www.pbs.org/wgbh/americanexperience/films/');
    expect(cacheKey('https://WWW.PBS.ORG/wgbh/americanexperience/films')).toBe(key);
    expect(cacheKey('https://www.pbs.org/wgbh/americanexperience/films/#top')).toBe(key);
  });

  it('keeps different pages and query strings apart', () => {
    expect(cacheKey('https://example.com/a')).not.toBe(cacheKey('https://example.com/b'));
    expect(cacheKey('https://example.com/a?id=1')).not.toBe(cacheKey('https://example.com/a?id=2'));
  });

  it('is short and prefixed', () => {
    expect(cacheKey(`https://example.com/${'x'.repeat(2000)}`)).toMatch(/^linkmeta:v1:[0-9a-f]{40}$/);
  });
});

describe('without Upstash configured', () => {
  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    resetLinkMetadataCacheClient();
  });

  it('misses and ignores writes, without throwing', async () => {
    await expect(
      setCachedLinkMetadata(
        'https://example.com/',
        { title: 't', image: null, publisher: 'p', description: null, url: 'https://example.com/' },
        60
      )
    ).resolves.toBeUndefined();
    expect(await getCachedLinkMetadata('https://example.com/')).toBeNull();
  });
});
