import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Item, Shelf } from '@/lib/types/shelf';

const mockNotFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});
const mockPermanentRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock('next/navigation', () => ({
  notFound: () => mockNotFound(),
  permanentRedirect: (url: string) => mockPermanentRedirect(url),
}));

vi.mock('@/lib/db/queries', () => ({
  getShelfByShareToken: vi.fn(),
  getItemsByShelfId: vi.fn(),
}));

vi.mock('./SharedShelfInteractive', () => ({
  SharedShelfInteractive: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/shelf/ShelfGridStatic', () => ({
  ShelfGridStatic: () => <div data-testid="shelf-grid" />,
}));

vi.mock('@/components/ViewBeacon', () => ({
  ViewBeacon: () => null,
}));

import { getShelfByShareToken, getItemsByShelfId } from '@/lib/db/queries';
import SharedShelfPage from './page';

function createMockShelf(overrides: Partial<Shelf> = {}): Shelf {
  return {
    id: 'shelf-1',
    user_id: 'user-1',
    name: 'Summer Reading List 2026',
    description: 'Books for the summer.',
    share_token: 'sHmumUYi',
    is_public: true,
    created_at: new Date('2026-07-01T00:00:00Z'),
    updated_at: new Date('2026-07-08T00:00:00Z'),
    ...overrides,
  };
}

function createMockItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    shelf_id: 'shelf-1',
    user_id: 'user-1',
    type: 'book',
    title: 'Project Hail Mary',
    creator: 'Andy Weir',
    image_url: null,
    external_url: null,
    notes: 'Page-turner.',
    rating: 5,
    order_index: 0,
    created_at: new Date('2026-07-01T00:00:00Z'),
    updated_at: new Date('2026-07-01T00:00:00Z'),
    ...overrides,
  };
}

describe('SharedShelfPage canonical slug redirects (#428)', () => {
  beforeEach(() => {
    vi.mocked(getShelfByShareToken).mockReset();
    vi.mocked(getItemsByShelfId).mockReset();
    mockNotFound.mockClear();
    mockPermanentRedirect.mockClear();
  });

  it('permanently redirects bare-token URLs to the canonical slugged path', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf());
    vi.mocked(getItemsByShelfId).mockResolvedValue([createMockItem()]);

    await expect(
      SharedShelfPage({ params: Promise.resolve({ shareToken: 'sHmumUYi' }) })
    ).rejects.toThrow('NEXT_REDIRECT:/s/summer-reading-list-2026-sHmumUYi');

    expect(mockPermanentRedirect).toHaveBeenCalledWith('/s/summer-reading-list-2026-sHmumUYi');
  });

  it('permanently redirects stale-slug URLs to the canonical slugged path', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf());
    vi.mocked(getItemsByShelfId).mockResolvedValue([createMockItem()]);

    await expect(
      SharedShelfPage({ params: Promise.resolve({ shareToken: 'old-title-sHmumUYi' }) })
    ).rejects.toThrow('NEXT_REDIRECT:/s/summer-reading-list-2026-sHmumUYi');

    expect(mockPermanentRedirect).toHaveBeenCalledWith('/s/summer-reading-list-2026-sHmumUYi');
  });

  it('renders without redirecting when the URL already uses the canonical slug', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf());
    vi.mocked(getItemsByShelfId).mockResolvedValue([createMockItem()]);

    const page = await SharedShelfPage({
      params: Promise.resolve({ shareToken: 'summer-reading-list-2026-sHmumUYi' }),
    });
    render(page);

    expect(mockPermanentRedirect).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: 'Summer Reading List 2026' })).toBeInTheDocument();
  });

  it('links to the guides from the footer (#389)', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf());
    vi.mocked(getItemsByShelfId).mockResolvedValue([createMockItem()]);

    render(
      await SharedShelfPage({
        params: Promise.resolve({ shareToken: 'summer-reading-list-2026-sHmumUYi' }),
      })
    );

    expect(screen.getByRole('link', { name: 'Guides' })).toHaveAttribute('href', '/guides');
    expect(screen.getByText(/powered by/i)).toBeInTheDocument();
  });

  it('does not redirect-loop when a shelf name produces an empty slug (emoji or non-Latin)', async () => {
    const emptySlugShelf = createMockShelf({
      name: '연습용',
      share_token: '7KrEsxdY',
    });
    vi.mocked(getShelfByShareToken).mockResolvedValue(emptySlugShelf);
    vi.mocked(getItemsByShelfId).mockResolvedValue([createMockItem()]);

    const page = await SharedShelfPage({
      params: Promise.resolve({ shareToken: '7KrEsxdY' }),
    });
    render(page);

    expect(mockPermanentRedirect).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: '연습용' })).toBeInTheDocument();
  });

  it('redirects a stale slug on an empty-slug shelf back to its bare token', async () => {
    const emptySlugShelf = createMockShelf({
      name: '📚📚📚',
      share_token: '7KrEsxdY',
    });
    vi.mocked(getShelfByShareToken).mockResolvedValue(emptySlugShelf);
    vi.mocked(getItemsByShelfId).mockResolvedValue([createMockItem()]);

    await expect(
      SharedShelfPage({ params: Promise.resolve({ shareToken: 'old-name-7KrEsxdY' }) })
    ).rejects.toThrow('NEXT_REDIRECT:/s/7KrEsxdY');

    expect(mockPermanentRedirect).toHaveBeenCalledWith('/s/7KrEsxdY');
  });

  it('does not redirect legacy hyphenated share tokens', async () => {
    const legacyShelf = createMockShelf({
      name: 'Legacy Shelf',
      share_token: 'legacy-token-123',
    });
    vi.mocked(getShelfByShareToken).mockImplementation(async (token) =>
      token === 'legacy-token-123' ? legacyShelf : null
    );
    vi.mocked(getItemsByShelfId).mockResolvedValue([createMockItem()]);

    const page = await SharedShelfPage({
      params: Promise.resolve({ shareToken: 'legacy-token-123' }),
    });
    render(page);

    expect(mockPermanentRedirect).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: 'Legacy Shelf' })).toBeInTheDocument();
  });

  it('returns 404 without redirecting for missing or private shelves', async () => {
    vi.mocked(getShelfByShareToken).mockResolvedValue(createMockShelf({ is_public: false }));

    await expect(
      SharedShelfPage({ params: Promise.resolve({ shareToken: 'sHmumUYi' }) })
    ).rejects.toThrow('NEXT_NOT_FOUND');

    expect(mockPermanentRedirect).not.toHaveBeenCalled();
  });
});
