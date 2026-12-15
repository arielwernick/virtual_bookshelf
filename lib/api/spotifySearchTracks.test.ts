import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { searchTracks } from './spotify';
import { deriveItemIdentity } from '@/lib/utils/itemIdentity';

const TRACK = '0ofHAoxe9vBkTCp2UQIavz';

function json(body: unknown, ok = true) {
  return Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) } as Response);
}

describe('searchTracks', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('EXTERNAL_APIS', '');
    vi.stubEnv('SPOTIFY_CLIENT_ID', 'id');
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'secret');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  function route(body: unknown, ok = true) {
    fetchMock.mockImplementation((url: string) => {
      const { host, pathname, searchParams } = new URL(url);
      if (host === 'accounts.spotify.com') return json({ access_token: 't', token_type: 'Bearer', expires_in: 3600 });
      if (host === 'api.spotify.com' && pathname === '/v1/search' && searchParams.get('type') === 'track') {
        return json(body, ok);
      }
      throw new Error(`unexpected ${url}`);
    });
  }

  it('returns single songs as music items linking to the track, with album art', async () => {
    route({
      tracks: {
        items: [
          {
            id: TRACK,
            name: 'Dreams - 2004 Remaster',
            artists: [{ name: 'Fleetwood Mac' }],
            album: { images: [{ url: 'https://i.scdn.co/image/rumours' }] },
            external_urls: { spotify: `https://open.spotify.com/track/${TRACK}` },
            type: 'track',
          },
        ],
      },
    });

    const [song] = await searchTracks('Fleetwood Mac Dreams');

    expect(song).toEqual({
      id: TRACK,
      title: 'Dreams - 2004 Remaster',
      creator: 'Fleetwood Mac',
      imageUrl: 'https://i.scdn.co/image/rumours',
      externalUrl: `https://open.spotify.com/track/${TRACK}`,
      type: 'music',
    });
    expect(deriveItemIdentity('music', song.externalUrl)).toMatchObject({ source: 'spotify' });
  });

  it('returns nothing when Spotify finds nothing', async () => {
    route({ tracks: { items: [] } });
    expect(await searchTracks('nothing at all')).toEqual([]);
  });

  it('throws when Spotify search fails', async () => {
    route({}, false);
    await expect(searchTracks('x')).rejects.toThrow('Failed to search Spotify tracks');
  });
});
