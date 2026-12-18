import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMockItem } from '@/test/utils/mocks';
import {
  ShelfFilterTabs,
  effectiveShelfFilter,
  filterShelfItems,
  visibleShelfFilters,
} from './ShelfFilterTabs';

const book = createMockItem({ id: 'b1', type: 'book' });
const episode = createMockItem({ id: 'e1', type: 'podcast_episode', title: 'Episode' });
const video = createMockItem({ id: 'v1', type: 'video', title: 'Talk' });

function renderComponent(props: Partial<React.ComponentProps<typeof ShelfFilterTabs>> = {}) {
  const merged = { items: [book, episode, video], selected: 'all' as const, onSelect: vi.fn(), ...props };
  render(<ShelfFilterTabs {...merged} />);
  return merged;
}

describe('ShelfFilterTabs', () => {
  describe('Rendering', () => {
    it('shows only the kinds the shelf has, never a "(0)" tab', () => {
      renderComponent();

      expect(screen.getByRole('button', { name: 'All (3)' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Books (1)' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Podcasts (1)' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Videos (1)' })).toBeInTheDocument();
      expect(screen.queryByText(/\(0\)/)).not.toBeInTheDocument();
    });

    it('keeps the tabs in one sideways-scrolling row on narrow screens (#449)', () => {
      renderComponent();
      const group = screen.getByRole('group', { name: 'Filter by type' });
      expect(group).toHaveClass('flex-nowrap', 'overflow-x-auto');
      expect(group).not.toHaveClass('flex-wrap');
      for (const tab of screen.getAllByRole('button')) {
        expect(tab).toHaveClass('shrink-0', 'whitespace-nowrap');
      }
    });

    it('renders nothing for a shelf of one kind', () => {
      const { container } = render(
        <ShelfFilterTabs items={[book, createMockItem({ id: 'b2' })]} selected="all" onSelect={vi.fn()} />
      );
      expect(container).toBeEmptyDOMElement();
    });
  });

  describe('Interactions', () => {
    it('reports the chosen filter', async () => {
      const { onSelect } = renderComponent();
      await userEvent.click(screen.getByRole('button', { name: 'Videos (1)' }));
      expect(onSelect).toHaveBeenCalledWith('video');
    });
  });

  describe('Edge Cases', () => {
    it('counts episodes as podcasts', () => {
      expect(filterShelfItems([book, episode], 'podcast')).toEqual([episode]);
      expect(visibleShelfFilters([episode, createMockItem({ id: 'p1', type: 'podcast' })])).toEqual([]);
    });

    it('falls back to "all" when the chosen kind is gone', () => {
      expect(effectiveShelfFilter([book, video], 'podcast')).toBe('all');
      expect(effectiveShelfFilter([book, video], 'video')).toBe('video');
    });

    it('uses high-contrast light text on dark embed theme (#399)', () => {
      renderComponent({ theme: 'dark', selected: 'all' });

      const allTab = screen.getByRole('button', { name: 'All (3)' });
      const booksTab = screen.getByRole('button', { name: 'Books (1)' });

      expect(allTab.className).toContain('text-gray-100');
      expect(allTab.className).not.toContain('text-gray-900');
      expect(booksTab.className).toContain('text-gray-400');
    });
  });
});
