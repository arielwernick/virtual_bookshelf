import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./mockMode', () => ({ isMockMode: vi.fn(() => false) }));

import { getBookVolume } from './googleBooks';

function mockVolume(body: unknown, ok = true) {
  vi.mocked(global.fetch).mockResolvedValueOnce({ ok, json: async () => body } as Response);
}

describe('getBookVolume', () => {
  beforeEach(() => {
    global.fetch = vi.fn();
  });

  it('returns the title and joined authors of a volume', async () => {
    mockVolume({
      id: 'wrOQLV6xB-wC',
      volumeInfo: {
        title: "Harry Potter and the Sorcerer's Stone",
        authors: ['J.K. Rowling'],
        imageLinks: { thumbnail: 'http://books.google.com/c.jpg' },
      },
    });

    const book = await getBookVolume('wrOQLV6xB-wC');

    expect(book).toMatchObject({ title: "Harry Potter and the Sorcerer's Stone", creator: 'J.K. Rowling', imageUrl: 'https://books.google.com/c.jpg' });
    expect(vi.mocked(global.fetch).mock.calls[0][0]).toContain('/books/v1/volumes/wrOQLV6xB-wC');
  });

  it('returns null for a bad id without calling the API', async () => {
    expect(await getBookVolume('../etc')).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('returns null when the API fails', async () => {
    mockVolume({}, false);
    expect(await getBookVolume('wrOQLV6xB-wC')).toBeNull();
    vi.mocked(global.fetch).mockRejectedValueOnce(new Error('offline'));
    expect(await getBookVolume('wrOQLV6xB-wC')).toBeNull();
  });
});
