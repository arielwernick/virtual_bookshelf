'use client';

import { useState, useCallback, useSyncExternalStore, ReactNode } from 'react';
import { ItemModal } from '@/components/shelf/ItemModal';
import { ShelfGridStatic } from '@/components/shelf/ShelfGridStatic';
import {
  ShelfFilterTabs,
  effectiveShelfFilter,
  filterShelfItems,
  type ShelfFilter,
} from '@/components/shelf/ShelfFilterTabs';
import { ShelfViewToggle } from '@/components/shelf/ShelfViewToggle';
import { SpineBookshelf } from '@/components/shelf/SpineBookshelf';
import { BookcaseStyle, Item, ShelfViewMode } from '@/lib/types/shelf';
import { parseBookcaseStyle, parseShelfViewMode } from '@/lib/utils/spineStyle';

interface SharedShelfInteractiveProps {
  items: Item[];
  shelfName?: string;
  children: ReactNode;
}

const VIEW_CHANGE_EVENT = 'shelf-view-change';

function subscribeLocationSearch(onStoreChange: () => void) {
  window.addEventListener('popstate', onStoreChange);
  window.addEventListener(VIEW_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener('popstate', onStoreChange);
    window.removeEventListener(VIEW_CHANGE_EVENT, onStoreChange);
  };
}

function getClientSearch(): string {
  return window.location.search;
}

function getServerSearch(): string {
  return '';
}

function syncUrlViewParams(view: ShelfViewMode, style: BookcaseStyle) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (view === 'spines') {
      url.searchParams.set('view', 'spines');
      if (style !== 'oak') {
        url.searchParams.set('style', style);
      } else {
        url.searchParams.delete('style');
      }
    } else {
      url.searchParams.delete('view');
      url.searchParams.delete('style');
    }
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
  } catch {
    // Ignore history API errors in restricted environments
  }
}

/**
 * SharedShelfInteractive - Client wrapper for interactive features
 *
 * Handles:
 * - ItemModal state and display
 * - Click handling for static item cards (via event delegation)
 * - Mixed-shelf type filtering (#370)
 * - Classic Covers vs Interactive 3D Spines (?view=spines&style=...) toggle
 *
 * The static content is rendered as children (from server component) so
 * crawlers and AI assistants always receive the full HTML without JS.
 */
export function SharedShelfInteractive({ items, shelfName, children }: SharedShelfInteractiveProps) {
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [chosenFilter, setChosenFilter] = useState<ShelfFilter>('all');
  const filter = effectiveShelfFilter(items, chosenFilter);
  const filteredItems = filterShelfItems(items, filter);

  const search = useSyncExternalStore(
    subscribeLocationSearch,
    getClientSearch,
    getServerSearch,
  );

  const params = new URLSearchParams(search);
  const view = parseShelfViewMode(params.get('view'));
  const bookcaseStyle = parseBookcaseStyle(params.get('style'));

  const handleViewChange = useCallback(
    (nextView: ShelfViewMode) => {
      syncUrlViewParams(nextView, bookcaseStyle);
    },
    [bookcaseStyle],
  );

  const handleStyleChange = useCallback((nextStyle: BookcaseStyle) => {
    syncUrlViewParams('spines', nextStyle);
  }, []);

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
      {items.length > 0 && (
        <div className="mb-4 flex flex-col sm:flex-row sm:items-start sm:justify-between sm:gap-2">
          {/* Filter tabs for mixed shelves (#370). */}
          <div className="min-w-0 sm:flex-1">
            <ShelfFilterTabs items={items} selected={filter} onSelect={setChosenFilter} />
          </div>
          <div className="self-start sm:ml-auto">
            <ShelfViewToggle view={view} onChange={handleViewChange} />
          </div>
        </div>
      )}

      {view === 'spines' && filteredItems.length > 0 && (
        <SpineBookshelf
          items={filteredItems}
          shelfName={shelfName}
          onItemClick={setSelectedItem}
          style={bookcaseStyle}
          onStyleChange={handleStyleChange}
        />
      )}

      {/*
        Wrap children (server-rendered content) with click handling.
        Kept in the DOM (hidden while 3D Spines is active) so SSR HTML stays
        intact for crawlers/AI and toggling back to Covers is instant.
      */}
      <div
        onClickCapture={handleClick}
        onKeyDown={handleKeyDown}
        className={view === 'spines' && filteredItems.length > 0 ? 'hidden' : 'cursor-pointer'}
        role="region"
        aria-label="Interactive shelf - click items for details"
      >
        {filter === 'all' ? children : <ShelfGridStatic items={filteredItems} />}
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
