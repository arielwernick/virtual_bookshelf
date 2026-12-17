import { isMockMode } from './mockMode';
import { MOCK_BOOKS, wantsNoResults } from './mockFixtures';
// Google Books API integration for book search

interface GoogleBooksVolumeInfo {
  title: string;
  authors?: string[];
  imageLinks?: {
    thumbnail?: string;
    smallThumbnail?: string;
  };
  infoLink?: string;
}

interface GoogleBooksItem {
  id: string;
  volumeInfo: GoogleBooksVolumeInfo;
}

export interface BookItem {
  id: string;
  title: string;
  creator: string;
  imageUrl: string;
  externalUrl: string;
  type: 'book';
}

export async function searchBooks(query: string): Promise<BookItem[]> {
  if (isMockMode()) return wantsNoResults(query) ? [] : MOCK_BOOKS;

  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', query);
  url.searchParams.set('maxResults', '10');
  if (apiKey) url.searchParams.set('key', apiKey);

  const response = await fetch(url.toString(), {
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Failed to search Google Books');
  }

  const data = await response.json();
  const items: GoogleBooksItem[] = data.items || [];

  return items.map((item) => ({
    id: item.id,
    title: item.volumeInfo.title,
    creator: item.volumeInfo.authors?.join(', ') || 'Unknown Author',
    imageUrl: item.volumeInfo.imageLinks?.thumbnail?.replace('http://', 'https://') ||
              item.volumeInfo.imageLinks?.smallThumbnail?.replace('http://', 'https://') ||
              '',
    externalUrl: item.volumeInfo.infoLink || `https://books.google.com/books?id=${item.id}`,
    type: 'book' as const,
  }));
}

/**
 * One Google Books volume by id, as a book item: the real title and authors
 * for a pasted books.google.com link, whose page only names "Google Books".
 * Null when the volume can't be read.
 */
export async function getBookVolume(volumeId: string): Promise<BookItem | null> {
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(volumeId)) return null;
  if (isMockMode()) return MOCK_BOOKS.find((book) => book.id === volumeId) ?? null;

  const url = new URL(`https://www.googleapis.com/books/v1/volumes/${volumeId}`);
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (apiKey) url.searchParams.set('key', apiKey);

  try {
    const response = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
    if (!response.ok) return null;
    const item = (await response.json()) as GoogleBooksItem;
    if (!item?.volumeInfo?.title) return null;
    return {
      id: item.id,
      title: item.volumeInfo.title,
      creator: item.volumeInfo.authors?.join(', ') || '',
      imageUrl:
        item.volumeInfo.imageLinks?.thumbnail?.replace('http://', 'https://') ||
        item.volumeInfo.imageLinks?.smallThumbnail?.replace('http://', 'https://') ||
        '',
      externalUrl: item.volumeInfo.infoLink || `https://books.google.com/books?id=${item.id}`,
      type: 'book',
    };
  } catch {
    return null;
  }
}
