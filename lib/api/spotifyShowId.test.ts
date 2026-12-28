import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getShowEpisodes, searchEpisodesInShow } from './spotify';

const SHOW_ID = '7Fj0XEuUQLUqoMZQdsLXqp';

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200 });
}

describe('Spotify show ids from the query string', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('SPOTIFY_CLIENT_ID', 'id');
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'secret');
    fetchMock.mockReset().mockImplementation(async (url: string) =>
      url.includes('/api/token')
        ? json({ access_token: 'token', expires_in: 3600 })
        : json({ name: 'Show', items: [], total: 0 })
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each(['../artists/abc', '..', 'abc?market=US', 'abc/episodes', 'abc#', ''])(
    'refuses %j without calling Spotify',
    async (showId) => {
      await expect(getShowEpisodes(showId)).rejects.toThrow('Show not found');
      await expect(searchEpisodesInShow(showId, 'query')).rejects.toThrow('Show not found');
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it('accepts a real show id', async () => {
    await expect(getShowEpisodes(SHOW_ID)).resolves.toMatchObject({ showName: 'Show' });
    await expect(searchEpisodesInShow(SHOW_ID, 'query')).resolves.toMatchObject({ total: 0 });
  });
});
