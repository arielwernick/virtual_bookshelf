import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMockItem, createMockShelf } from '@/test/utils/mocks';
import { RotatingDemoShelf, type ShelfPreview } from './RotatingDemoShelf';

function createPreview(id: string, items = [createMockItem({ id: `${id}-i` })]): ShelfPreview {
  return { shelf: createMockShelf({ id, name: `Shelf ${id}`, share_token: `tok${id}` }), items };
}

function renderComponent(shelves: ShelfPreview[]) {
  return render(<RotatingDemoShelf shelves={shelves} autoRotateInterval={60_000} />);
}

describe('RotatingDemoShelf', () => {
  describe('Rendering', () => {
    it('gives each cover the shape of its item, not a book shape (#372)', () => {
      const items = [
        createMockItem({ id: 'b', type: 'book', image_url: 'https://example.com/b.jpg' }),
        createMockItem({ id: 'p', type: 'podcast', image_url: 'https://example.com/p.jpg' }),
        createMockItem({ id: 'v', type: 'video', image_url: 'https://example.com/v.jpg' }),
      ];
      renderComponent([createPreview('1', items)]);

      const ratios = screen.getAllByTestId('carousel-cover').map((el) => el.style.aspectRatio.replace(/\s/g, ''));
      expect(ratios).toEqual(['2/3', '1/1', '16/9']);
    });

    it('fits link images inside their slot instead of cropping them', () => {
      renderComponent([
        createPreview('1', [createMockItem({ id: 'l', type: 'link', title: 'Logo', image_url: 'https://example.com/l.png' })]),
      ]);

      expect(screen.getByAltText('Logo')).toHaveClass('object-contain');
    });

    it('hides the arrow buttons on phones, where swiping works', () => {
      renderComponent([createPreview('1'), createPreview('2')]);

      expect(screen.getByRole('button', { name: 'Previous shelf' })).toHaveClass('hidden', 'sm:flex');
      expect(screen.getByRole('button', { name: 'Next shelf' })).toHaveClass('hidden', 'sm:flex');
    });
  });
});
