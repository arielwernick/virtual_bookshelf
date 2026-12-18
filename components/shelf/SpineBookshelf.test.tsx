import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SpineBookshelf, SpineBookshelfProps } from './SpineBookshelf';
import { Item } from '@/lib/types/shelf';

function createMockItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    shelf_id: 'shelf-1',
    user_id: 'user-1',
    type: 'book',
    title: 'Piranesi',
    creator: 'Susanna Clarke',
    image_url: 'https://example.com/piranesi.jpg',
    external_url: 'https://openlibrary.org/works/OL20832864W',
    notes: 'Dreamlike and unforgettable.',
    rating: 5,
    order_index: 0,
    created_at: new Date('2026-12-01T00:00:00Z'),
    updated_at: new Date('2026-12-01T00:00:00Z'),
    ...overrides,
  };
}

function renderComponent(props: Partial<SpineBookshelfProps> = {}) {
  const defaultProps: SpineBookshelfProps = {
    items: [
      createMockItem({ id: '1', title: 'Piranesi', creator: 'Susanna Clarke', rating: 5, notes: 'Loved it.' }),
      createMockItem({ id: '2', title: 'Babel', creator: 'R. F. Kuang', rating: 4, notes: null }),
      createMockItem({ id: '3', type: 'music', title: 'folklore', creator: 'Taylor Swift', rating: 5, notes: null }),
    ],
  };
  return render(<SpineBookshelf {...defaultProps} {...props} />);
}

describe('SpineBookshelf', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Rendering', () => {
    it('renders empty state when shelf has no items', () => {
      renderComponent({ items: [] });
      expect(screen.getByText(/No items on this bookshelf yet/i)).toBeInTheDocument();
    });

    it('renders all items as interactive 3D spines with BookTok details', () => {
      renderComponent();
      expect(screen.getAllByTestId('spine-item')).toHaveLength(3);
      // Only item 1 has notes -> sticky annotation tabs
      expect(screen.getAllByTestId('annotation-tabs')).toHaveLength(1);
      // Items 1 and 3 are rated 5 -> gold foil stars
      expect(screen.getAllByTestId('five-star-foil')).toHaveLength(2);
    });

    it('renders volume count in the footer plaque', () => {
      renderComponent();
      expect(screen.getByText('3 volumes')).toBeInTheDocument();
    });
  });

  describe('Interactions', () => {
    it('switches between the four BookTok bookcase aesthetics', async () => {
      const onStyleChange = vi.fn();
      renderComponent({ onStyleChange });

      const root = screen.getByTestId('spine-bookshelf');
      expect(root).toHaveAttribute('data-bookcase-style', 'oak');

      await userEvent.click(screen.getByRole('button', { name: 'Dark Academia' }));
      expect(root).toHaveAttribute('data-bookcase-style', 'dark-academia');
      expect(onStyleChange).toHaveBeenCalledWith('dark-academia');

      await userEvent.click(screen.getByRole('button', { name: 'Twilight' }));
      expect(root).toHaveAttribute('data-bookcase-style', 'twilight');
    });

    it('shows hovered item details in the shelf plaque and invokes onItemClick', async () => {
      const onItemClick = vi.fn();
      renderComponent({ onItemClick });

      const firstSpine = screen.getAllByTestId('spine-item')[0];
      await userEvent.hover(firstSpine);
      expect(screen.getByTestId('shelf-plaque')).toHaveTextContent('Susanna Clarke');

      await userEvent.click(firstSpine);
      expect(onItemClick).toHaveBeenCalledTimes(1);
      expect(onItemClick.mock.calls[0][0].title).toBe('Piranesi');
    });

    it('keeps an opened spine on the shelf when the modal hands focus back (#450)', async () => {
      const onItemClick = vi.fn();
      renderComponent({ onItemClick });
      const [first, second] = screen.getAllByTestId('spine-item');

      // Keyboard focus alone still pulls the book out.
      act(() => first.focus());
      expect(first).toHaveAttribute('data-focus-quiet', 'false');

      // Opening the details marks the spine quiet, so focus returned on close
      // shows an outline instead of the pull-out.
      await userEvent.click(first);
      expect(onItemClick).toHaveBeenCalledTimes(1);
      expect(first).toHaveAttribute('data-focus-quiet', 'true');
      act(() => first.focus());
      expect(first).toHaveAttribute('data-focus-quiet', 'true');

      // Moving focus on clears it, so the next keyboard visit pulls out again.
      act(() => second.focus());
      expect(first).toHaveAttribute('data-focus-quiet', 'false');
      expect(second).toHaveAttribute('data-focus-quiet', 'false');
    });

    it('pulls the book out on first tap and opens details on second tap for touch devices', async () => {
      const originalMatchMedia = window.matchMedia;
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query === '(hover: none)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      try {
        const onItemClick = vi.fn();
        renderComponent({ onItemClick });

        const firstSpine = screen.getAllByTestId('spine-item')[0];
        await userEvent.click(firstSpine);
        expect(firstSpine).toHaveAttribute('data-active', 'true');
        expect(onItemClick).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: /Open details/i })).toBeInTheDocument();

        // Second tap on the pulled-out spine opens details
        await userEvent.click(firstSpine);
        expect(onItemClick).toHaveBeenCalledTimes(1);
        expect(onItemClick.mock.calls[0][0].title).toBe('Piranesi');
      } finally {
        window.matchMedia = originalMatchMedia;
      }
    });

    it('hides editor-only Shelf Tour controls by default for public shelves', () => {
      renderComponent();
      expect(screen.queryByRole('button', { name: /Shelf Tour/i })).not.toBeInTheDocument();
      expect(screen.queryByTestId('shelf-tour-card')).not.toBeInTheDocument();
    });

    it('runs BookTok Shelf Tour when enableShelfTour is enabled, auto-advances, supports manual stepping and inspect', () => {
      vi.useFakeTimers();
      const onItemClick = vi.fn();
      renderComponent({ onItemClick, enableShelfTour: true });

      fireEvent.click(screen.getByRole('button', { name: /Shelf Tour/i }));
      expect(screen.getByTestId('shelf-tour-card')).toBeInTheDocument();
      expect(screen.getByText(/Shelf Tour · 1 \/ 3/)).toBeInTheDocument();

      // Auto-advance to item 2
      act(() => {
        vi.advanceTimersByTime(3200);
      });
      expect(screen.getByText(/Shelf Tour · 2 \/ 3/)).toBeInTheDocument();

      // Step back to item 1 manually
      fireEvent.click(screen.getByRole('button', { name: /Previous item in tour/i }));
      expect(screen.getByText(/Shelf Tour · 1 \/ 3/)).toBeInTheDocument();

      // Open details modal via Inspect button
      fireEvent.click(screen.getByRole('button', { name: 'Inspect' }));
      expect(onItemClick).toHaveBeenCalledTimes(1);
      expect(onItemClick.mock.calls[0][0].title).toBe('Piranesi');

      // Stop tour
      fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
      expect(screen.queryByTestId('shelf-tour-card')).not.toBeInTheDocument();
    });

    it('filters to annotated and five-star spines interactively', async () => {
      renderComponent();

      expect(screen.getAllByTestId('spine-item')).toHaveLength(3);

      // Filter to annotated only (1 item)
      await userEvent.click(screen.getByRole('button', { name: /1 annotated/i }));
      expect(screen.getAllByTestId('spine-item')).toHaveLength(1);

      // Filter to five-star only (2 items)
      await userEvent.click(screen.getByRole('button', { name: /2 five-star/i }));
      expect(screen.getAllByTestId('spine-item')).toHaveLength(2);

      // Toggle off back to all (3 items)
      await userEvent.click(screen.getByRole('button', { name: /2 five-star/i }));
      expect(screen.getAllByTestId('spine-item')).toHaveLength(3);
    });

    it('toggles Portrait view and supports keyboard tour navigation when enableShelfTour is enabled', async () => {
      renderComponent({ shelfName: 'My 2026 Reads', enableShelfTour: true });

      await userEvent.click(screen.getByRole('button', { name: /Shelf Tour/i }));
      await userEvent.click(screen.getByRole('button', { name: 'Portrait' }));

      expect(screen.getByTestId('spine-bookshelf')).toHaveAttribute('data-portrait-mode', 'true');
      expect(screen.getByText('My 2026 Reads')).toBeInTheDocument();
      expect(screen.getByText('virtualbookshelf.app')).toBeInTheDocument();

      // ArrowRight steps to item 2
      fireEvent.keyDown(window, { key: 'ArrowRight' });
      expect(screen.getByText(/Shelf Tour · 2 \/ 3/)).toBeInTheDocument();

      // Escape stops the tour and exits Portrait view
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByTestId('shelf-tour-card')).not.toBeInTheDocument();
      expect(screen.getByTestId('spine-bookshelf')).toHaveAttribute('data-portrait-mode', 'false');
    });
  });

  describe('Edge Cases', () => {
    it('hides controls cleanly when showControls is false', () => {
      renderComponent({ showControls: false });
      expect(screen.queryByRole('button', { name: /Shelf Tour/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Dark Academia' })).not.toBeInTheDocument();
    });
  });
});
