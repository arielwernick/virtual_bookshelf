import { isMockMode } from './mockMode';
import { MOCK_ALBUMS, MOCK_EPISODES, MOCK_PODCASTS, MOCK_TRACKS, wantsNoResults } from './mockFixtures';
// Spotify API integration for music and podcast search

import { createLogger } from '@/lib/utils/logger';

const logger = createLogger('SpotifyAPI');

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

interface SpotifySearchResult {
  id: string;
  name: string;
  artists?: { name: string }[];
  album?: { images: { url: string }[] };
  images?: { url: string }[];
  publisher?: string;
  external_urls: { spotify: string };
  type: string;
}

interface SpotifyEpisode {
  id: string;
  name: string;
  description: string;
  duration_ms: number;
  release_date: string;
  release_date_precision: string;
  images: { url: string; height: number | null; width: number | null }[];
  external_urls: { spotify: string };
  type: 'episode';
  uri: string;
  is_externally_hosted: boolean;
  is_playable: boolean;
  show?: {
    name: string;
    id: string;
  };
}

export interface SpotifyItem {
  id: string;
  title: string;
  creator: string;
  imageUrl: string;
  externalUrl: string;
  type: 'music' | 'podcast';
}

export interface Episode {
  id: string;
  title: string;
  description: string;
  duration_ms: number;
  release_date: string;
  imageUrl: string;
  externalUrl: string;
  showName: string;
}

export interface EpisodesResponse {
  episodes: Episode[];
  total: number;
  showName: string;
}

let cachedToken: string | null = null;
let tokenExpiry: number = 0;

/**
 * Helper for Basic Auth that works in both Node and Edge runtimes
 */
function basicAuth(clientId: string, clientSecret: string): string {
  const credentials = `${clientId}:${clientSecret}`;
  // Use btoa if available (Edge), otherwise Buffer (Node)
  if (typeof btoa === 'function') {
    return btoa(credentials);
  }
  return Buffer.from(credentials).toString('base64');
}

/**
 * Get Spotify access token using client credentials flow
 */
async function getAccessToken(): Promise<string> {
  // Return cached token if still valid
  if (cachedToken && Date.now() < tokenExpiry) {
    return cachedToken;
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('Spotify credentials not configured');
  }

  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': 'Basic ' + basicAuth(clientId, clientSecret),
    },
    body: 'grant_type=client_credentials',
  });

  if (!response.ok) {
    const errorData = await response.json();
    logger.error('Spotify token error', { 
      error: errorData.error,
      description: errorData.error_description,
      status: response.status 
    });
    throw new Error(`Failed to get Spotify access token: ${errorData.error_description || errorData.error || response.statusText}`);
  }

  const data: SpotifyTokenResponse = await response.json();
  
  // Cache token with 1-minute buffer before expiry
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;

  return data.access_token;
}

/**
 * Search for albums on Spotify
 */
export async function searchAlbums(query: string): Promise<SpotifyItem[]> {
  if (isMockMode()) return wantsNoResults(query) ? [] : MOCK_ALBUMS;

  const token = await getAccessToken();

  const response = await fetch(
    `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=album&limit=10`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error('Failed to search Spotify albums');
  }

  const data = await response.json();
  const albums = data.albums?.items || [];

  return albums.map((album: SpotifySearchResult) => ({
    id: album.id,
    title: album.name,
    creator: album.artists?.map(a => a.name).join(', ') || 'Unknown Artist',
    imageUrl: album.images?.[0]?.url || '',
    externalUrl: album.external_urls.spotify,
    type: 'music' as const,
  }));
}

/**
 * Search for single songs (tracks) on Spotify. Results are `music` items whose
 * link is the track, with the album's artwork as the cover.
 */
export async function searchTracks(query: string): Promise<SpotifyItem[]> {
  if (isMockMode()) return wantsNoResults(query) ? [] : MOCK_TRACKS;

  const token = await getAccessToken();

  const response = await fetch(
    `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=10`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error('Failed to search Spotify tracks');
  }

  const data = await response.json();
  const tracks = data.tracks?.items || [];

  return tracks.map((track: SpotifySearchResult) => ({
    id: track.id,
    title: track.name,
    creator: track.artists?.map(a => a.name).join(', ') || 'Unknown Artist',
    imageUrl: track.album?.images?.[0]?.url || '',
    externalUrl: track.external_urls.spotify,
    type: 'music' as const,
  }));
}

/**
 * Search for podcasts (shows) on Spotify
 */
export async function searchPodcasts(query: string): Promise<SpotifyItem[]> {
  if (isMockMode()) return wantsNoResults(query) ? [] : MOCK_PODCASTS;

  const token = await getAccessToken();

  const response = await fetch(
    `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=show&limit=10`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error('Failed to search Spotify podcasts');
  }

  const data = await response.json();
  const shows = data.shows?.items || [];

  return shows.map((show: SpotifySearchResult) => ({
    id: show.id,
    title: show.name,
    creator: show.publisher || 'Unknown Publisher',
    imageUrl: show.images?.[0]?.url || '',
    externalUrl: show.external_urls.spotify,
    type: 'podcast' as const,
  }));
}

/** A podcast episode from search, shaped for adding as a `podcast_episode` item. */
export interface EpisodeSearchResult {
  id: string;
  title: string;
  /** The show's name */
  creator: string;
  imageUrl: string;
  externalUrl: string;
  type: 'podcast_episode';
}

/**
 * Search for individual podcast episodes across all shows. Spotify's search
 * leaves out which show an episode belongs to, so one more request looks that
 * up; if it fails, results come back without a show name.
 */
export async function searchEpisodes(query: string): Promise<EpisodeSearchResult[]> {
  if (isMockMode()) {
    return wantsNoResults(query)
      ? []
      : MOCK_EPISODES.map((episode) => ({
          id: episode.id,
          title: episode.title,
          creator: episode.showName,
          imageUrl: episode.imageUrl,
          externalUrl: episode.externalUrl,
          type: 'podcast_episode' as const,
        }));
  }

  const token = await getAccessToken();
  const headers = { 'Authorization': `Bearer ${token}` };

  // Episode search needs a market with client-credentials tokens
  const response = await fetch(
    `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=episode&market=US&limit=10`,
    { headers }
  );

  if (!response.ok) {
    throw new Error('Failed to search Spotify episodes');
  }

  const data = await response.json();
  const episodes: SpotifyEpisode[] = (data.episodes?.items || []).filter(Boolean);
  if (episodes.length === 0) return [];

  const showNames = new Map<string, string>();
  try {
    const ids = episodes.map((episode) => episode.id).join(',');
    const full = await fetch(`https://api.spotify.com/v1/episodes?ids=${ids}&market=US`, { headers });
    if (full.ok) {
      const fullData = await full.json();
      for (const episode of (fullData.episodes || []) as (SpotifyEpisode | null)[]) {
        if (episode?.show?.name) showNames.set(episode.id, episode.show.name);
      }
    } else {
      logger.error('Failed to look up episode shows', { status: full.status });
    }
  } catch (error) {
    logger.errorWithException('Failed to look up episode shows', error);
  }

  return episodes.map((episode) => ({
    id: episode.id,
    title: episode.name,
    creator: showNames.get(episode.id) || '',
    imageUrl: episode.images?.[0]?.url || '',
    externalUrl: episode.external_urls.spotify,
    type: 'podcast_episode' as const,
  }));
}

/**
 * Look up one podcast show by id. Used for pasted show links, whose page
 * metadata describes the latest episode rather than the show itself.
 */
export async function getShow(showId: string): Promise<SpotifyItem | null> {
  if (isMockMode()) return MOCK_PODCASTS.find((show) => show.id === showId) ?? null;

  const token = await getAccessToken();

  const response = await fetch(
    `https://api.spotify.com/v1/shows/${encodeURIComponent(showId)}?market=US`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error('Failed to fetch Spotify show');
  }

  const show: SpotifySearchResult = await response.json();
  return {
    id: show.id,
    title: show.name,
    creator: show.publisher || 'Unknown Publisher',
    imageUrl: show.images?.[0]?.url || '',
    externalUrl: show.external_urls.spotify,
    type: 'podcast' as const,
  };
}

/**
 * Spotify ids are letters and digits only. Show ids arrive from the query
 * string, so anything else (a slash, "..", "?") could point the request, which
 * carries our token, at a different Spotify endpoint.
 */
function assertSpotifyId(id: string): void {
  if (!/^[A-Za-z0-9]{1,64}$/.test(id)) {
    throw new Error('Show not found: invalid Spotify show id');
  }
}

/**
 * Get episodes for a specific podcast show
 */
export async function getShowEpisodes(
  showId: string,
  options: { offset?: number; limit?: number } = {}
): Promise<EpisodesResponse> {
  assertSpotifyId(showId);
  const { offset = 0, limit = 20 } = options;
  if (isMockMode()) {
    return {
      episodes: MOCK_EPISODES.slice(offset, offset + limit),
      total: MOCK_EPISODES.length,
      showName: MOCK_EPISODES[0].showName,
    };
  }
  const token = await getAccessToken();

  // First get the show info to get the show name
  const showResponse = await fetch(
    `https://api.spotify.com/v1/shows/${showId}`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  if (!showResponse.ok) {
    logger.error('Failed to fetch show info', { 
      showId, 
      status: showResponse.status,
      statusText: showResponse.statusText 
    });
    throw new Error(`Failed to fetch show information: ${showResponse.statusText}`);
  }

  const showData = await showResponse.json();
  const showName = showData.name || 'Unknown Show';

  // Then get the episodes
  const episodesResponse = await fetch(
    `https://api.spotify.com/v1/shows/${showId}/episodes?offset=${offset}&limit=${limit}`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  if (!episodesResponse.ok) {
    logger.error('Failed to fetch episodes', { 
      showId, 
      offset, 
      limit, 
      status: episodesResponse.status,
      statusText: episodesResponse.statusText 
    });
    throw new Error(`Failed to fetch episodes: ${episodesResponse.statusText}`);
  }

  const data = await episodesResponse.json();
  const episodes = data.items || [];
  const total = data.total || 0;

  const formattedEpisodes: Episode[] = episodes.map((episode: SpotifyEpisode) => ({
    id: episode.id,
    title: episode.name,
    description: episode.description,
    duration_ms: episode.duration_ms,
    release_date: episode.release_date,
    imageUrl: episode.images?.[0]?.url || '',
    externalUrl: episode.external_urls.spotify,
    showName,
  }));

  return {
    episodes: formattedEpisodes,
    total,
    showName,
  };
}

/**
 * Search episodes within a specific show by query
 */
export async function searchEpisodesInShow(
  showId: string,
  query: string,
  offset: number = 0,
  limit: number = 20
): Promise<{ episodes: Episode[]; total: number }> {
  assertSpotifyId(showId);
  if (isMockMode()) {
    const episodes = wantsNoResults(query) ? [] : MOCK_EPISODES;
    return { episodes: episodes.slice(offset, offset + limit), total: episodes.length };
  }

  const token = await getAccessToken();

  // First get the show info to get the show name
  const showResponse = await fetch(
    `https://api.spotify.com/v1/shows/${showId}`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  if (!showResponse.ok) {
    if (showResponse.status === 404) {
      throw new Error('Show not found');
    }
    logger.error('Failed to fetch show info', { 
      showId, 
      status: showResponse.status,
      statusText: showResponse.statusText 
    });
    throw new Error(`Failed to fetch show information: ${showResponse.statusText}`);
  }

  const showData = await showResponse.json();
  const showName = showData.name || 'Unknown Show';

  // Search through as many episodes as possible, but limit to prevent timeouts
  // Most shows have < 5000 episodes, this should cover comprehensive search
  const maxEpisodes = 5000;
  
  const response = await fetch(
    `https://api.spotify.com/v1/shows/${showId}/episodes?market=US&limit=50&offset=0`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Show not found');
    }
    throw new Error(`Failed to fetch episodes: ${response.status}`);
  }

  const data = await response.json();
  let allEpisodes: SpotifyEpisode[] = data.items || [];
  let nextUrl = data.next;

  // Fetch more episodes if available (up to reasonable limit for search)
  while (nextUrl && allEpisodes.length < maxEpisodes) {
    const nextResponse = await fetch(nextUrl, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
    
    if (nextResponse.ok) {
      const nextData = await nextResponse.json();
      allEpisodes = [...allEpisodes, ...(nextData.items || [])];
      nextUrl = nextData.next;
    } else {
      break;
    }
  }

  // Filter episodes by query as we fetch them for better performance
  const queryLower = query.toLowerCase();
  const filteredEpisodes: SpotifyEpisode[] = [];
  
  for (const episode of allEpisodes) {
    if (episode.name.toLowerCase().includes(queryLower) ||
        episode.description.toLowerCase().includes(queryLower)) {
      filteredEpisodes.push(episode);
    }
  }

  // Apply pagination to filtered results
  const paginatedEpisodes = filteredEpisodes.slice(offset, offset + limit);

  const formattedEpisodes: Episode[] = paginatedEpisodes.map((episode: SpotifyEpisode) => ({
    id: episode.id,
    title: episode.name,
    description: episode.description,
    duration_ms: episode.duration_ms,
    release_date: episode.release_date,
    imageUrl: episode.images?.[0]?.url || '',
    externalUrl: episode.external_urls.spotify,
    showName,
  }));

  return {
    episodes: formattedEpisodes,
    total: filteredEpisodes.length,
  };
}

/**
 * Search for both albums and podcasts
 */
export async function searchMusic(query: string, type: 'music' | 'podcast' = 'music'): Promise<SpotifyItem[]> {
  if (type === 'podcast') {
    return searchPodcasts(query);
  }
  return searchAlbums(query);
}
