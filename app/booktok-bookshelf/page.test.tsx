import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Item, Shelf } from '@/lib/types/shelf';

const { mockGetShelfByShareToken, mockGetItemsByShelfId } = vi.hoisted(() => ({
  mockGetShelfByShareToken: vi.fn(),
  mockGetItemsByShelfId: vi.fn(),
}));

vi.mock('@/lib/db/queries', () => ({
  getShelfByShareToken: mockGetShelfByShareToken,
  getItemsByShelfId: mockGetItemsByShelfId,
}));

import BooktokBookshelfPage from './page';

function createMockShelf(overrides: Partial<Shelf> = {}): Shelf {
  return {
    id: 'shelf-1',
    user_id: 'user-1',
    name: 'My 2026 BookTok Shelf',
    description: null,
    share_token: 'enZBpCbm',
    is_public: true,
    created_at: new Date('2026-12-17T00:00:00Z'),
    updated_at: new Date('2026-12-17T00:00:00Z'),
    ...overrides,
  } as Shelf;
}

function createMockItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    shelf_id: 'shelf-1',
    user_id: 'user-1',
    type: 'book',
    title: 'The Secret History',
    creator: 'Donna Tartt',
    image_url: null,
    external_url: 'https://play.google.com/store/books/details?id=VO2w8m-ZAeMC',
    notes: 'The blueprint for dark academia.',
    rating: 5,
    order_index: 0,
    created_at: new Date('2026-12-17T00:00:00Z'),
    updated_at: new Date('2026-12-17T00:00:00Z'),
    ...overrides,
  } as Item;
}

async function renderComponent() {
  return render(await BooktokBookshelfPage());
}

describe('BooktokBookshelfPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  describe('Rendering', () => {
    it('renders the 3D demo from the real public showcase shelf', async () => {
      mockGetShelfByShareToken.mockResolvedValue(createMockShelf());
      mockGetItemsByShelfId.mockResolvedValue([
        createMockItem(),
        createMockItem({ id: 'item-2', title: 'Babel', creator: 'R. F. Kuang', notes: null }),
      ]);

      await renderComponent();

      expect(mockGetShelfByShareToken).toHaveBeenCalledWith('enZBpCbm');
      expect(mockGetItemsByShelfId).toHaveBeenCalledWith('shelf-1');
      expect(screen.getByRole('heading', { name: 'Interactive 3D Spine Bookshelf Demo' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /The Secret History by Donna Tartt/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Babel by R\. F\. Kuang/ })).toBeInTheDocument();
    });

    it('links to the showcase shelf in 3D Spines view', async () => {
      mockGetShelfByShareToken.mockResolvedValue(createMockShelf());
      mockGetItemsByShelfId.mockResolvedValue([createMockItem()]);

      await renderComponent();

      expect(screen.getByRole('link', { name: 'Open this shelf' })).toHaveAttribute(
        'href',
        '/s/my-2026-booktok-shelf-enZBpCbm?view=spines&style=dark-academia',
      );
    });
  });

  describe('Edge Cases', () => {
    it('hides the demo when the showcase shelf is private', async () => {
      mockGetShelfByShareToken.mockResolvedValue(createMockShelf({ is_public: false }));

      await renderComponent();

      expect(mockGetItemsByShelfId).not.toHaveBeenCalled();
      expect(screen.queryByRole('heading', { name: 'Interactive 3D Spine Bookshelf Demo' })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Build your 3D shelf — free' })).toBeInTheDocument();
    });

    it('hides the demo when the showcase shelf is missing or empty', async () => {
      mockGetShelfByShareToken.mockResolvedValueOnce(null);
      const { unmount } = await renderComponent();
      expect(screen.queryByRole('heading', { name: 'Interactive 3D Spine Bookshelf Demo' })).not.toBeInTheDocument();
      unmount();

      mockGetShelfByShareToken.mockResolvedValueOnce(createMockShelf());
      mockGetItemsByShelfId.mockResolvedValueOnce([]);
      await renderComponent();
      expect(screen.queryByRole('heading', { name: 'Interactive 3D Spine Bookshelf Demo' })).not.toBeInTheDocument();
    });

    it('still renders the page when the database is unavailable', async () => {
      mockGetShelfByShareToken.mockRejectedValue(new Error('connection refused'));

      await renderComponent();

      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Interactive 3D Spine Bookshelf Demo' })).not.toBeInTheDocument();
    });
  });
});
