import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Item, Shelf } from '@/lib/types/shelf';

const { mockLoadPublicShelf, mockNotFound } = vi.hoisted(() => ({
  mockLoadPublicShelf: vi.fn(),
  mockNotFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

vi.mock('@/lib/shelf/loadPublicShelf', () => ({
  loadPublicShelf: mockLoadPublicShelf,
}));

vi.mock('next/navigation', () => ({
  notFound: mockNotFound,
}));

vi.mock('./StudioShelf', () => ({
  StudioShelf: (props: { shelfName: string; sharePath: string; items: Item[]; initialStyle: string }) => (
    <div
      data-testid="studio-shelf"
      data-share-path={props.sharePath}
      data-style={props.initialStyle}
      data-user-ids={props.items.map((i) => String(i.user_id)).join(',')}
    >
      {props.shelfName} ({props.items.length})
    </div>
  ),
}));

import StudioShelfPage, { generateMetadata } from './page';

function createMockShelf(overrides: Partial<Shelf> = {}): Shelf {
  return {
    id: 'shelf-1',
    user_id: 'user-1',
    name: 'My BookTok Shelf',
    description: null,
    share_token: 'Xk9mP2vL',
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
    external_url: null,
    notes: null,
    rating: 5,
    order_index: 0,
    created_at: new Date('2026-12-17T00:00:00Z'),
    updated_at: new Date('2026-12-17T00:00:00Z'),
    ...overrides,
  } as Item;
}

function props(shareToken = 'my-booktok-shelf-Xk9mP2vL', style?: string) {
  return {
    params: Promise.resolve({ shareToken }),
    searchParams: Promise.resolve(style ? { style } : {}),
  };
}

async function renderComponent(shareToken?: string, style?: string) {
  return render(await StudioShelfPage(props(shareToken, style)));
}

describe('StudioShelfPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders the studio for a public shelf', async () => {
      mockLoadPublicShelf.mockResolvedValue({ shelf: createMockShelf(), items: [createMockItem()] });

      await renderComponent();

      const studio = screen.getByTestId('studio-shelf');
      expect(studio).toHaveTextContent('My BookTok Shelf (1)');
      expect(studio).toHaveAttribute('data-share-path', '/s/my-booktok-shelf-Xk9mP2vL');
      expect(mockLoadPublicShelf).toHaveBeenCalledWith('my-booktok-shelf-Xk9mP2vL');
    });

    it('redacts owner ids before items reach the client', async () => {
      mockLoadPublicShelf.mockResolvedValue({ shelf: createMockShelf(), items: [createMockItem()] });

      await renderComponent();

      expect(screen.getByTestId('studio-shelf')).toHaveAttribute('data-user-ids', 'null');
    });

    it('opens with the bookcase style from ?style=', async () => {
      mockLoadPublicShelf.mockResolvedValue({ shelf: createMockShelf(), items: [] });

      await renderComponent(undefined, 'twilight');

      expect(screen.getByTestId('studio-shelf')).toHaveAttribute('data-style', 'twilight');
    });
  });

  describe('Edge Cases', () => {
    it('answers 404 when the shelf is missing or private', async () => {
      mockLoadPublicShelf.mockResolvedValue(null);

      await expect(renderComponent()).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockNotFound).toHaveBeenCalled();
    });

    it('falls back to the default style for an unknown ?style=', async () => {
      mockLoadPublicShelf.mockResolvedValue({ shelf: createMockShelf(), items: [] });

      await renderComponent(undefined, 'neon-pink');

      expect(screen.getByTestId('studio-shelf')).toHaveAttribute('data-style', 'oak');
    });
  });

  describe('Metadata', () => {
    it('is noindex with the /s/ page as canonical', async () => {
      mockLoadPublicShelf.mockResolvedValue({ shelf: createMockShelf(), items: [] });

      const metadata = await generateMetadata(props());

      expect(metadata.robots).toEqual({ index: false, follow: true });
      expect(metadata.alternates?.canonical).toBe('/s/my-booktok-shelf-Xk9mP2vL');
    });
  });
});
