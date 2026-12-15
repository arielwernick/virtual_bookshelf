import { describe, it, expect } from 'vitest';
import { resolvePipChameleon, summarizeShelfItems } from './resolvePipChameleon';
import { PIP_PALETTES, resolvePipPaletteTokens } from './pip-palettes';

describe('resolvePipChameleon', () => {
  it('returns sleepy hunter profile for an empty shelf', () => {
    const profile = resolvePipChameleon({
      books: 0,
      articles: 0,
      podcasts: 0,
      music: 0,
      videos: 0,
      links: 0,
    });

    expect(profile).toEqual({
      palette: 'hunter',
      ambientState: 'sleepy',
      vibeLabel: 'Empty Shelf',
    });
  });

  it('resolves Reading Room for book/article-heavy shelves', () => {
    const profile = resolvePipChameleon({
      books: 4,
      articles: 1,
      podcasts: 0,
      music: 0,
      videos: 1,
      links: 1,
    });

    expect(profile).toEqual({
      palette: 'hunter',
      ambientState: 'searching',
      customColor: undefined,
      vibeLabel: 'Reading Room',
    });
  });

  it('resolves Listening Room for podcast/music-dominant shelves', () => {
    const profile = resolvePipChameleon({
      books: 1,
      articles: 0,
      podcasts: 2,
      music: 2,
      videos: 1,
      links: 0,
      customAccentHex: '#336699',
    });

    expect(profile).toEqual({
      palette: 'oxblood',
      ambientState: 'listening',
      customColor: '#336699',
      vibeLabel: 'Listening Room',
    });
  });

  it('resolves Screening Room for video-dominant shelves', () => {
    const profile = resolvePipChameleon({
      books: 1,
      articles: 0,
      podcasts: 1,
      music: 0,
      videos: 4,
      links: 0,
    });

    expect(profile).toEqual({
      palette: 'midnight',
      ambientState: 'watching',
      customColor: undefined,
      vibeLabel: 'Screening Room',
    });
  });

  it('resolves AI Curated for balanced MCP-annotated shelves', () => {
    const profile = resolvePipChameleon({
      books: 1,
      articles: 0,
      podcasts: 1,
      music: 0,
      videos: 1,
      links: 1,
      isMcpAnnotated: true,
    });

    expect(profile).toEqual({
      palette: 'sage',
      ambientState: 'magic',
      customColor: undefined,
      vibeLabel: 'AI Curated',
    });
  });

  it('resolves Curated Mix for link-heavy or evenly mixed shelves', () => {
    const profile = resolvePipChameleon({
      books: 1,
      articles: 0,
      podcasts: 0,
      music: 0,
      videos: 0,
      links: 3,
    });

    expect(profile).toEqual({
      palette: 'brass',
      ambientState: 'idle',
      customColor: undefined,
      vibeLabel: 'Curated Mix',
    });
  });
});

describe('summarizeShelfItems', () => {
  it('counts Virtual Bookshelf item types including podcast_episode as podcasts', () => {
    const summary = summarizeShelfItems(
      [
        { type: 'book' },
        { type: 'book' },
        { type: 'podcast' },
        { type: 'podcast_episode' },
        { type: 'music' },
        { type: 'video' },
        { type: 'link' },
      ],
      { customAccentHex: '#1F5C48', isMcpAnnotated: true }
    );

    expect(summary).toEqual({
      books: 2,
      articles: 0,
      podcasts: 2,
      music: 1,
      videos: 1,
      links: 1,
      customAccentHex: '#1F5C48',
      isMcpAnnotated: true,
    });
  });
});

describe('resolvePipPaletteTokens', () => {
  it('returns all 6 Barnes & Noble library palettes accurately', () => {
    expect(Object.keys(PIP_PALETTES)).toEqual([
      'hunter',
      'sage',
      'oxblood',
      'brass',
      'midnight',
      'walnut',
    ]);
    expect(resolvePipPaletteTokens('hunter').body).toBe('#1F5C48');
    expect(resolvePipPaletteTokens('oxblood').body).toBe('#843232');
    expect(resolvePipPaletteTokens('midnight').body).toBe('#283E52');
  });

  it('derives dark and highlight shades from a valid custom hex color', () => {
    const custom = resolvePipPaletteTokens('hunter', '#336699');
    expect(custom.body).toBe('#336699');
    expect(custom.dark).not.toBe('#336699');
    expect(custom.highlight).not.toBe('#336699');
    expect(custom.brass).toBe(PIP_PALETTES.hunter.brass);
  });

  it('supports 3-digit hex and falls back gracefully on invalid hex', () => {
    expect(resolvePipPaletteTokens('sage', '#abc').body).toBe('#AABBCC');
    expect(resolvePipPaletteTokens('sage', 'not-a-hex').body).toBe(PIP_PALETTES.sage.body);
  });
});
