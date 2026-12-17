import { describe, it, expect } from 'vitest';
import {
  getGoogleBooksCoverUrl,
  getGoogleBooksVolumeId,
  getSpotifyShowId,
  isSpotifyUrl,
  parseSpotifyPageTitle,
} from './importLinks';

describe('getSpotifyShowId', () => {
  it('reads the id from a show link', () => {
    expect(getSpotifyShowId('https://open.spotify.com/show/7Fj0XEuUQLUqoMZQdsLXqp?si=abc')).toBe(
      '7Fj0XEuUQLUqoMZQdsLXqp'
    );
  });

  it('reads the id from a localized show link', () => {
    expect(getSpotifyShowId('https://open.spotify.com/intl-de/show/7Fj0XEuUQLUqoMZQdsLXqp')).toBe(
      '7Fj0XEuUQLUqoMZQdsLXqp'
    );
  });

  it('ignores albums, episodes and other sites', () => {
    expect(getSpotifyShowId('https://open.spotify.com/album/1weenld61qoidwYuZ1GESA')).toBeNull();
    expect(getSpotifyShowId('https://open.spotify.com/episode/1hcUG3VEBIRKxOFyJn36xr')).toBeNull();
    expect(getSpotifyShowId('https://example.com/show/abc')).toBeNull();
    expect(getSpotifyShowId('not a url')).toBeNull();
  });
});

describe('getGoogleBooksCoverUrl', () => {
  it('builds the cover address from the volume id', () => {
    expect(getGoogleBooksCoverUrl('https://books.google.com/books?id=wrOQLV6xB-wC')).toBe(
      'https://books.google.com/books/content?id=wrOQLV6xB-wC&printsec=frontcover&img=1&zoom=1'
    );
  });

  it('handles regional Google Books domains', () => {
    expect(getGoogleBooksCoverUrl('https://books.google.co.uk/books?id=wrOQLV6xB-wC&hl=en')).toContain(
      'id=wrOQLV6xB-wC'
    );
  });

  it('ignores links without a volume id or from other sites', () => {
    expect(getGoogleBooksCoverUrl('https://books.google.com/books')).toBeNull();
    expect(getGoogleBooksCoverUrl('https://example.com/books?id=wrOQLV6xB-wC')).toBeNull();
    expect(getGoogleBooksCoverUrl('https://books.google.com/books?id=bad"id')).toBeNull();
  });
});

describe('getGoogleBooksVolumeId', () => {
  it('reads the id from a Google Books link', () => {
    expect(getGoogleBooksVolumeId('https://books.google.com/books?id=wrOQLV6xB-wC&hl=en')).toBe('wrOQLV6xB-wC');
  });

  it('returns null for other links and bad ids', () => {
    expect(getGoogleBooksVolumeId('https://example.com/books?id=abc123')).toBeNull();
    expect(getGoogleBooksVolumeId('https://books.google.com/books?id=a%20b')).toBeNull();
  });
});

describe('parseSpotifyPageTitle (#374)', () => {
  it('splits an album page title into title and artist', () => {
    expect(parseSpotifyPageTitle('Listen to Kind Of Blue - Album by Miles Davis | Spotify')).toEqual({
      title: 'Kind Of Blue',
      creator: 'Miles Davis',
    });
  });

  it('handles songs, singles and titles without the Spotify suffix', () => {
    expect(parseSpotifyPageTitle('So What - song and lyrics by Miles Davis | Spotify')).toEqual({
      title: 'So What',
      creator: 'Miles Davis',
    });
    expect(parseSpotifyPageTitle('Espresso - Single by Sabrina Carpenter')).toEqual({
      title: 'Espresso',
      creator: 'Sabrina Carpenter',
    });
  });

  it('keeps dashes that belong to the title', () => {
    expect(parseSpotifyPageTitle('Run - Remastered - Album by Some Band | Spotify')).toEqual({
      title: 'Run - Remastered',
      creator: 'Some Band',
    });
  });

  it('returns null for titles it does not recognise', () => {
    expect(parseSpotifyPageTitle('Acquired | Podcast on Spotify')).toBeNull();
    expect(parseSpotifyPageTitle('Kind Of Blue')).toBeNull();
  });
});

describe('isSpotifyUrl', () => {
  it('matches open.spotify.com only', () => {
    expect(isSpotifyUrl('https://open.spotify.com/album/x')).toBe(true);
    expect(isSpotifyUrl('https://spotify.com.example.com/album/x')).toBe(false);
    expect(isSpotifyUrl('not a url')).toBe(false);
  });
});

