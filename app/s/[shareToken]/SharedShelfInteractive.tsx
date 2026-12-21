'use client';

import { useState, useCallback, ReactNode } from 'react';
import { ItemModal } from '@/components/shelf/ItemModal';
import { Item } from '@/lib/types/shelf';
import { ShelfGridStatic } from '@/components/shelf/ShelfGridStatic';
import {
  ShelfFilterTabs,
  effectiveShelfFilter,
  filterShelfItems,
  type ShelfFilter,
} from '@/components/shelf/ShelfFilterTabs';

interface SharedShelfInteractiveProps {
  items: Item[];
  children: ReactNode;
}

/**
 * SharedShelfInteractive - Client wrapper for interactive features
 *
 * Handles:
 * - ItemModal state and display
 * - Click handling for static item cards (via event delegation)
 *
 * The static content is rendered as children (from server component)
 * and this component adds interactivity on top.
 */
export function SharedShelfInteractive({ items, children }: SharedShelfInteractiveProps) {
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [chosenFilter, setChosenFilter] = useState<ShelfFilter>('all');
  const filter = effectiveShelfFilter(items, chosenFilter);

  // Use event delegation to handle clicks on static item cards
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      // Find the closest item card element
      const itemCard = (e.target as HTMLElement).closest('[data-item-id]');
      if (!itemCard) return;

      // Video cards contain a real <a> (next/link) to their /v/[videoId]
      // watch page. Let modified clicks (cmd/ctrl/shift/alt) follow the link so
      // users can open the watch page in a new tab; a plain click keeps the
      // modal UX. This runs in the capture phase, before the Link's own click
      // handler: Link skips navigation when the event is already
      // defaultPrevented, so the modal opens instead of the click being lost.
      const isModifiedClick = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
      if (isModifiedClick && (e.target as HTMLElement).closest('a')) {
        return;
      }
      e.preventDefault();

      const itemId = itemCard.getAttribute('data-item-id');
      const item = items.find((i) => i.id === itemId);
      if (item) {
        setSelectedItem(item);
      }
    },
    [items]
  );

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const itemCard = (e.target as HTMLElement).closest('[data-item-id]');
        if (itemCard) {
          e.preventDefault();
          const itemId = itemCard.getAttribute('data-item-id');
          const item = items.find((i) => i.id === itemId);
          if (item) {
            setSelectedItem(item);
          }
        }
      }
    },
    [items]
  );

  return (
    <>
      {/* Filter tabs for mixed shelves (#370). "All" shows the server-rendered
          grid; a filter re-renders the same static grid with fewer items. */}
      <ShelfFilterTabs items={items} selected={filter} onSelect={setChosenFilter} />
      {/* 
        Wrap children (server-rendered content) with click handling.
        Children are the static shelf grid - they become interactive
        through event delegation.
      */}
      <div
        onClickCapture={handleClick}
        onKeyDown={handleKeyDown}
        className="cursor-pointer"
        role="region"
        aria-label="Interactive shelf - click items for details"
      >
        {filter === 'all' ? children : <ShelfGridStatic items={filterShelfItems(items, filter)} />}
      </div>

      {/* Item Modal - client-only interactive component */}
      <ItemModal
        item={selectedItem}
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        items={items}
        onNavigate={setSelectedItem}
      />
    </>
  );
}
