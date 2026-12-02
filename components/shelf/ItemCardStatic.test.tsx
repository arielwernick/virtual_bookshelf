import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { ItemCardStatic } from './ItemCardStatic';
import { Item } from '@/lib/types/shelf';

// Helper to create mock item data
function createMockItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    shelf_id: 'shelf-1',
    user_id: 'user-1',
    type: 'book',
    title: 'The Great Gatsby',
    creator: 'F. Scott Fitzgerald',
    image_url: 'https://example.com/image.jpg',
    external_url: 'https://example.com',
    notes: 'A classic American novel',
    rating: 4,
    order_index: 0,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

describe('ItemCardStatic', () => {
  describe('Rendering', () => {
    it('is a keyboard-reachable button named for the item (#371)', () => {
      render(<ItemCardStatic item={createMockItem({ title: 'Dune', creator: 'Frank Herbert' })} />);

      const button = screen.getByRole('button', { name: 'View details for Dune by Frank Herbert' });
      expect(button).toHaveAttribute('type', 'button');
      expect(button.closest('[data-item-id]')).toHaveAttribute('data-item-id', 'item-1');
    });

    it('puts the item button in the server HTML', () => {
      const html = renderToString(<ItemCardStatic item={createMockItem({ title: 'Dune', creator: '' })} />);
      expect(html).toContain('aria-label="View details for Dune"');
    });

    it('renders item title', () => {
      render(<ItemCardStatic item={createMockItem({ title: 'Test Book Title' })} />);
      expect(screen.getByText('Test Book Title')).toBeInTheDocument();
    });

    it('renders item creator', () => {
      render(<ItemCardStatic item={createMockItem({ creator: 'Test Author' })} />);
      expect(screen.getByText('Test Author')).toBeInTheDocument();
    });

    it('renders item type badge', () => {
      render(<ItemCardStatic item={createMockItem({ type: 'podcast' })} />);
      expect(screen.getByText('podcast')).toBeInTheDocument();
    });

    it('renders notes when present', () => {
      render(<ItemCardStatic item={createMockItem({ notes: 'My review note' })} />);
      expect(screen.getByText(/My review note/)).toBeInTheDocument();
    });

    it('does not render notes section when notes are empty', () => {
      render(<ItemCardStatic item={createMockItem({ notes: null })} />);
      expect(screen.queryByText(/"/)).not.toBeInTheDocument();
    });

    it('renders rating stars when rating is present', () => {
      render(<ItemCardStatic item={createMockItem({ rating: 4 })} />);
      expect(screen.getByRole('img', { name: /4 out of 5 stars/i })).toBeInTheDocument();
    });

    it('does not render rating when null', () => {
      render(<ItemCardStatic item={createMockItem({ rating: null })} />);
      expect(screen.queryByRole('img', { name: /stars/i })).not.toBeInTheDocument();
    });
  });

  describe('Notes', () => {
    it('marks the cover and keeps the full note in the HTML', () => {
      const note = 'A long note that the card only shows the start of, but crawlers can read in full.';
      render(<ItemCardStatic item={createMockItem({ notes: note })} />);

      expect(screen.getByTestId('note-marker')).toBeInTheDocument();
      expect(screen.getByTestId('note-preview')).toHaveTextContent(note);
    });

    it('has no marker or teaser without a note', () => {
      render(<ItemCardStatic item={createMockItem({ notes: null })} />);

      expect(screen.queryByTestId('note-marker')).not.toBeInTheDocument();
      expect(screen.queryByTestId('note-preview')).not.toBeInTheDocument();
    });
  });

  describe('Data Attributes', () => {
    it('includes data-item-id attribute', () => {
      render(<ItemCardStatic item={createMockItem({ id: 'test-item-123' })} />);
      const article = screen.getByRole('article');
      expect(article).toHaveAttribute('data-item-id', 'test-item-123');
    });

    it('includes data-item-type attribute', () => {
      render(<ItemCardStatic item={createMockItem({ type: 'music' })} />);
      const article = screen.getByRole('article');
      expect(article).toHaveAttribute('data-item-type', 'music');
    });
  });

  describe('Accessibility', () => {
    it('uses article element as semantic container', () => {
      render(<ItemCardStatic item={createMockItem()} />);
      expect(screen.getByRole('article')).toBeInTheDocument();
    });

    it('renders image with alt text', () => {
      render(<ItemCardStatic item={createMockItem({ title: 'Book Title' })} />);
      expect(screen.getByAltText('Book Title')).toBeInTheDocument();
    });
  });

  describe('Image Handling', () => {
    it('renders image when image_url is provided', () => {
      render(<ItemCardStatic item={createMockItem({ image_url: 'https://example.com/cover.jpg' })} />);
      const img = screen.getByRole('img', { name: /gatsby/i });
      expect(img).toHaveAttribute('src', 'https://example.com/cover.jpg');
    });

    it('renders a placeholder cover when there is no image_url', () => {
      render(<ItemCardStatic item={createMockItem({ image_url: null, rating: null })} />);
      // Should not have an actual img element
      expect(screen.queryByRole('img', { name: /gatsby/i })).not.toBeInTheDocument();
      expect(screen.getByTestId('cover-placeholder')).toHaveTextContent('The Great Gatsby');
    });

    it('renders the placeholder cover in server HTML', () => {
      const html = renderToString(<ItemCardStatic item={createMockItem({ image_url: null })} />);

      expect(html).toContain('data-testid="cover-placeholder"');
    });

    it('swaps in the placeholder cover when the image fails to load', () => {
      render(<ItemCardStatic item={createMockItem({ rating: null, notes: null })} />);

      fireEvent.error(screen.getByRole('img', { name: /gatsby/i }));

      expect(screen.queryByRole('img', { name: /gatsby/i })).not.toBeInTheDocument();
      expect(screen.getByTestId('cover-placeholder')).toBeInTheDocument();
    });

    it('catches an image that failed before hydration', () => {
      const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
      const naturalWidth = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);

      render(<ItemCardStatic item={createMockItem({ rating: null, notes: null })} />);

      expect(screen.queryByRole('img', { name: /gatsby/i })).not.toBeInTheDocument();
      expect(screen.getByTestId('cover-placeholder')).toBeInTheDocument();

      complete.mockRestore();
      naturalWidth.mockRestore();
    });

    it('keeps the image when it has already loaded', () => {
      const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
      const naturalWidth = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(300);

      render(<ItemCardStatic item={createMockItem()} />);

      expect(screen.getByRole('img', { name: /gatsby/i })).toBeInTheDocument();

      complete.mockRestore();
      naturalWidth.mockRestore();
    });

    it('includes the image in server-rendered HTML', () => {
      const html = renderToString(<ItemCardStatic item={createMockItem()} />);

      expect(html).toContain('src="https://example.com/image.jpg"');
    });
  });

  describe('Type-specific Styling', () => {
    it('applies correct badge color for book type', () => {
      render(<ItemCardStatic item={createMockItem({ type: 'book' })} />);
      const badge = screen.getByText('book');
      expect(badge).toHaveClass('bg-blue-100');
    });

    it('applies correct badge color for podcast type', () => {
      render(<ItemCardStatic item={createMockItem({ type: 'podcast' })} />);
      const badge = screen.getByText('podcast');
      expect(badge).toHaveClass('bg-purple-100');
    });

    it('applies correct badge color for music type', () => {
      render(<ItemCardStatic item={createMockItem({ type: 'music' })} />);
      const badge = screen.getByText('music');
      expect(badge).toHaveClass('bg-green-100');
    });
  });

  describe('Image loading', () => {
    it('loads lazily by default, so off-screen covers wait', () => {
      render(<ItemCardStatic item={createMockItem()} />);
      const img = screen.getByAltText('The Great Gatsby');

      expect(img).toHaveAttribute('loading', 'lazy');
      expect(img).toHaveAttribute('decoding', 'async');
    });

    it('loads at once and first when the card is marked as priority', () => {
      render(<ItemCardStatic item={createMockItem()} priority />);
      const img = screen.getByAltText('The Great Gatsby');

      expect(img).toHaveAttribute('loading', 'eager');
      expect(img.getAttribute('fetchpriority')).toBe('high');
    });

    it('does not leak the priority prop onto the card element', () => {
      const { container } = render(<ItemCardStatic item={createMockItem()} priority />);
      expect(container.querySelector('article')).not.toHaveAttribute('priority');
    });
  });

  describe('Spotify play badge', () => {
    it('shows the play badge on Spotify items', () => {
      render(<ItemCardStatic item={createMockItem({ type: 'podcast', external_url: 'https://open.spotify.com/show/4uLU6hMCjMI75M1A2tKUQC' })} />);
      expect(screen.getByTestId('spotify-play-badge')).toBeInTheDocument();
    });

    it('does not show the play badge on non-Spotify items', () => {
      render(<ItemCardStatic item={createMockItem()} />);
      expect(screen.queryByTestId('spotify-play-badge')).not.toBeInTheDocument();
    });
  });
});
