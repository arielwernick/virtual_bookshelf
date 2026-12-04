import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ShelfGrid, _resetDndContainerCacheForTest } from './ShelfGrid';
import type { Item } from '@/lib/types/shelf';

vi.mock('./ShelfContainerDnd', () => ({
  ShelfContainerDnd: ({ items }: { items: Item[] }) => (
    <div data-testid="shelf-container-dnd">
      {items.map((item) => (
        <div key={item.id}>{item.title}</div>
      ))}
    </div>
  ),
}));

function createMockItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    shelf_id: 'shelf-1',
    user_id: 'user-1',
    type: 'book',
    title: 'Dune',
    creator: 'Frank Herbert',
    image_url: null,
    external_url: null,
    notes: null,
    rating: null,
    order_index: 0,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

describe('ShelfGrid', () => {
  beforeEach(() => {
    _resetDndContainerCacheForTest();
  });

  it('renders items immediately in editMode before the DnD chunk resolves (#394)', async () => {
    const onDeleteItem = vi.fn();
    const onEditNote = vi.fn();

    render(
      <ShelfGrid
        items={[createMockItem()]}
        editMode
        onDeleteItem={onDeleteItem}
        onEditNote={onEditNote}
      />
    );

    // Synchronous initial paint shows the item card right away (no blank gap)
    expect(screen.getAllByText('Dune').length).toBeGreaterThan(0);
    expect(screen.getByTitle('Delete item')).toBeInTheDocument();
    expect(screen.getByTestId('add-note-button')).toBeInTheDocument();

    // Upgrades seamlessly to ShelfContainerDnd once the dynamic import resolves
    await waitFor(() => {
      expect(screen.getByTestId('shelf-container-dnd')).toBeInTheDocument();
    });
    expect(screen.getByText('Dune')).toBeInTheDocument();
  });

  it('renders view-mode container without loading DnD when editMode is false', () => {
    render(<ShelfGrid items={[createMockItem()]} />);

    expect(screen.getAllByText('Dune').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('shelf-container-dnd')).not.toBeInTheDocument();
  });
});
