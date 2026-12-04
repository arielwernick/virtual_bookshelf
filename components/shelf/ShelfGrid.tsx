'use client';

import { Item } from '@/lib/types/shelf';
import { ShelfFilterTabs, filterShelfItems, effectiveShelfFilter, type ShelfFilter } from './ShelfFilterTabs';
import { ItemCard } from './ItemCard';
import { type ComponentType, useEffect, useRef, useState } from 'react';
import { ShelfProvider, type ShelfTheme } from '@/lib/contexts/ShelfContext';
import { useShelfRows } from '@/lib/hooks/useShelfRows';

type DndContainerComponent = ComponentType<{ items: Item[] }>;

/**
 * Module-scoped cache for the lazily loaded DnD container so @dnd-kit is only
 * downloaded by users who open a shelf in edit mode (#96), while subsequent
 * edit-mode mounts render it without re-fetching.
 */
let cachedDndContainer: DndContainerComponent | null = null;

/** Test helper to reset the lazy DnD container cache between unit tests. */
export function _resetDndContainerCacheForTest() {
  cachedDndContainer = null;
}

interface ShelfRowProps {
  items: Item[];
  theme?: ShelfTheme;
}

/**
 * ShelfRow - A single shelf displaying items with a visual divider (view mode).
 * Uses ShelfContext for callbacks (no prop drilling).
 */
function ShelfRow({ items, theme }: ShelfRowProps) {
  const rowSurface =
    theme === 'dark'
      ? 'bg-gray-900/70 border-gray-800'
      : theme === 'light'
      ? 'bg-white/80 border-gray-100'
      : 'bg-white/50 dark:bg-gray-900/50 border-gray-100 dark:border-gray-800';
  return (
    <div className={`${rowSurface} backdrop-blur-sm rounded-lg border shadow-xs overflow-hidden`}>
      <div
        className="px-3 py-3 sm:px-6 sm:py-5 flex flex-wrap"
        style={{
          gap: '0.5rem',
          alignItems: 'flex-end',
        }}
      >
        {items.map((item) => (
          <div key={item.id} className="w-[100px] sm:w-[140px] flex-shrink-0">
            <ItemCard item={item} />
          </div>
        ))}
      </div>
      <div
        className="h-1.5 sm:h-2 bg-gradient-to-r from-warm-brown via-muted-gold to-warm-brown"
        style={{
          boxShadow: '0 8px 16px rgba(139, 95, 71, 0.4), 0 4px 8px rgba(139, 95, 71, 0.3), inset 0 1px 0 rgba(212, 146, 26, 0.2)',
        }}
      />
    </div>
  );
}

interface ShelfContainerProps {
  items: Item[];
  theme?: ShelfTheme;
}

/**
 * ShelfContainer - View-mode container (no @dnd-kit on the viewer bundle).
 * Rows are sized to the live container width via useShelfRows so a shelf never
 * wraps its items onto a second visual line under one ledge.
 */
function ShelfContainer({ items, theme }: ShelfContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rows = useShelfRows(items, containerRef);
  return (
    <div ref={containerRef} className="space-y-4 sm:space-y-6">
      {rows.map((rowItems, index) => (
        <ShelfRow key={`shelf-${index}`} items={rowItems} theme={theme} />
      ))}
    </div>
  );
}

interface ShelfGridProps {
  items: Item[];
  onItemClick?: (item: Item) => void;
  editMode?: boolean;
  onDeleteItem?: (itemId: string) => void;
  onEditNote?: (item: Item) => void;
  theme?: ShelfTheme;
}

export function ShelfGrid({ items, onItemClick, editMode = false, onDeleteItem, onEditNote, theme }: ShelfGridProps) {
  const [chosenFilter, setChosenFilter] = useState<ShelfFilter>('all');
  const [DndContainer, setDndContainer] = useState<DndContainerComponent | null>(() => cachedDndContainer);
  const selectedType = effectiveShelfFilter(items, chosenFilter);
  const filteredItems = filterShelfItems(items, selectedType);

  // Load the drag-and-drop container only in edit mode. While the chunk is in
  // flight, ShelfContainer renders the items immediately so the first item on
  // a newly created shelf is never invisible after redirect (#394).
  useEffect(() => {
    if (!editMode || DndContainer) return;
    let cancelled = false;
    import('./ShelfContainerDnd')
      .then((m) => {
        cachedDndContainer = m.ShelfContainerDnd;
        if (!cancelled) {
          setDndContainer(() => m.ShelfContainerDnd);
        }
      })
      .catch(() => {
        // Keep rendering the non-DnD edit-mode shelf if chunk loading fails.
      });
    return () => {
      cancelled = true;
    };
  }, [editMode, DndContainer]);

  return (
    <ShelfProvider
      editMode={editMode}
      theme={theme}
      onDeleteItem={onDeleteItem}
      onEditNote={onEditNote}
      onItemClick={onItemClick}
    >
      <div>
        {/* Filter tabs: only kinds the shelf has, none for a single-kind shelf (#370) */}
        <ShelfFilterTabs items={items} selected={selectedType} onSelect={setChosenFilter} theme={theme} />

        {/* Shelves or empty state */}
        {filteredItems.length === 0 ? (
          <div className="text-center py-16">
            <svg className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
              />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-gray-100">No items</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {selectedType === 'all'
                ? 'This shelf is empty.'
                : `No ${selectedType}s in this shelf.`}
            </p>
          </div>
        ) : editMode && DndContainer ? (
          <DndContainer items={filteredItems} />
        ) : (
          <ShelfContainer items={filteredItems} theme={theme} />
        )}
      </div>
    </ShelfProvider>
  );
}
