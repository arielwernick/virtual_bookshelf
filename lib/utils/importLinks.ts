/**
 * URL and title helpers for pasted links whose page metadata needs help:
 * Spotify pages and Google Books volumes.
 */

/** Spotify show id from an open.spotify.com/show/<id> link, or null */
export function getSpotifyShowId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'open.spotify.com') return null;
    const match = parsed.pathname.match(/^\/(?:intl-[a-z-]+\/)?show\/([A-Za-z0-9]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/** Google Books volume id from a books.google.* link, or null */
export function getGoogleBooksVolumeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!/^books\.google\.[a-z.]+$/.test(parsed.hostname)) return null;
    const id = parsed.searchParams.get('id');
    return id && /^[A-Za-z0-9_-]+$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/**
 * Google Books pages give Microlink no image, but every volume has a cover at
 * a predictable address built from its id.
 */
export function getGoogleBooksCoverUrl(url: string): string | null {
  const id = getGoogleBooksVolumeId(url);
  return id ? `https://books.google.com/books/content?id=${id}&printsec=frontcover&img=1&zoom=1` : null;
}

/**
 * Spotify page titles carry the artist inside the title:
 *   "Listen to Kind Of Blue - Album by Miles Davis | Spotify"
 *   "So What - song and lyrics by Miles Davis | Spotify"
 * Returns the bare title and the artist, or null for any other shape.
 */
export function parseSpotifyPageTitle(pageTitle: string): { title: string; creator: string } | null {
  const match = pageTitle
    .trim()
    .match(/^(?:Listen to )?(.+?) - (?:Album|Single|EP|Compilation|song(?: and lyrics)?|playlist) by (.+?)(?: \| Spotify)?$/i);
  if (!match) return null;
  const [, title, creator] = match;
  return title.trim() && creator.trim() ? { title: title.trim(), creator: creator.trim() } : null;
}

/** True for open.spotify.com links. */
export function isSpotifyUrl(url: string): boolean {
  try {
    return new URL(url).hostname === 'open.spotify.com';
  } catch {
    return false;
  }
}
