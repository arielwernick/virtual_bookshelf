import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMockItem } from '@/test/utils/mocks';
import { ShelfGridStatic } from '@/components/shelf/ShelfGridStatic';
import type { Item } from '@/lib/types/shelf';
import { SharedShelfInteractive } from './SharedShelfInteractive';

vi.mock('@/components/shelf/ItemModal', () => ({
  ItemModal: ({ item, isOpen }: { item: Item | null; isOpen: boolean }) =>
    isOpen && item ? <div role="dialog">{item.title}</div> : null,
}));

const items = [
  createMockItem({ id: 'b1', title: 'Dune', creator: 'Frank Herbert' }),
  createMockItem({ id: 'b2', title: 'Emma', creator: 'Jane Austen' }),
];

function renderComponent() {
  return render(
    <SharedShelfInteractive items={items}>
      <ShelfGridStatic items={items} />
    </SharedShelfInteractive>
  );
}

describe('SharedShelfInteractive keyboard access (#371)', () => {
  describe('Interactions', () => {
    it('reaches the view toggle and each item with Tab and opens an item with Enter', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.tab();
      expect(screen.getByRole('button', { name: 'Covers' })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole('button', { name: /3D Spines/i })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole('button', { name: 'View details for Dune by Frank Herbert' })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole('button', { name: 'View details for Emma by Jane Austen' })).toHaveFocus();

      await user.keyboard('{Enter}');
      expect(screen.getByRole('dialog')).toHaveTextContent('Emma');
    });

    it('opens an item with Space', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.tab(); // Covers
      await user.tab(); // 3D Spines
      await user.tab(); // Dune
      await user.keyboard(' ');
      expect(screen.getByRole('dialog')).toHaveTextContent('Dune');
    });
  });
});
