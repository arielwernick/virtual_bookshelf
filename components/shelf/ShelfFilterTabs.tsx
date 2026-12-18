'use client';

import type { Item } from '@/lib/types/shelf';
import type { ShelfTheme } from '@/lib/contexts/ShelfContext';

/** A filter tab: one per kind of item. Episodes count as podcasts. */
export type ShelfFilter = 'all' | 'book' | 'podcast' | 'music' | 'video' | 'link';

const TABS: { type: Exclude<ShelfFilter, 'all'>; label: string }[] = [
  { type: 'book', label: 'Books' },
  { type: 'podcast', label: 'Podcasts' },
  { type: 'music', label: 'Music' },
  { type: 'video', label: 'Videos' },
  { type: 'link', label: 'Links' },
];

const ACTIVE_COLOR: Record<ShelfFilter, string> = {
  all: 'border-gray-900 dark:border-gray-100 text-gray-900 dark:text-gray-100',
  book: 'border-blue-600 text-blue-600',
  podcast: 'border-purple-600 text-purple-600',
  music: 'border-green-600 text-green-600',
  video: 'border-red-600 text-red-600',
  link: 'border-orange-500 text-orange-500',
};

const ACTIVE_COLOR_DARK: Record<ShelfFilter, string> = {
  all: 'border-gray-100 text-gray-100',
  book: 'border-blue-400 text-blue-400',
  podcast: 'border-purple-400 text-purple-400',
  music: 'border-green-400 text-green-400',
  video: 'border-red-400 text-red-400',
  link: 'border-orange-400 text-orange-400',
};

const ACTIVE_COLOR_LIGHT: Record<ShelfFilter, string> = {
  all: 'border-gray-900 text-gray-900',
  book: 'border-blue-600 text-blue-600',
  podcast: 'border-purple-600 text-purple-600',
  music: 'border-green-600 text-green-600',
  video: 'border-red-600 text-red-600',
  link: 'border-orange-500 text-orange-500',
};

function filterOf(item: Item): Exclude<ShelfFilter, 'all'> {
  return item.type === 'podcast_episode' ? 'podcast' : item.type;
}

/** The items a filter shows. */
export function filterShelfItems(items: Item[], filter: ShelfFilter): Item[] {
  return filter === 'all' ? items : items.filter((item) => filterOf(item) === filter);
}

/** Tabs worth showing: only kinds the shelf has, and none for a single-kind shelf. */
export function visibleShelfFilters(items: Item[]): { type: ShelfFilter; label: string; count: number }[] {
  const tabs = TABS.map((tab) => ({ ...tab, count: items.filter((i) => filterOf(i) === tab.type).length })).filter(
    (tab) => tab.count > 0
  );
  if (tabs.length < 2) return [];
  return [{ type: 'all', label: 'All', count: items.length }, ...tabs];
}

/**
 * The filter a shelf should actually use: falls back to "all" when the chosen
 * kind is no longer on the shelf (its last item was deleted), so the viewer
 * is never left looking at an empty filter with no tab to leave it.
 */
export function effectiveShelfFilter(items: Item[], filter: ShelfFilter): ShelfFilter {
  if (filter === 'all') return filter;
  return visibleShelfFilters(items).some((tab) => tab.type === filter) ? filter : 'all';
}

interface ShelfFilterTabsProps {
  items: Item[];
  selected: ShelfFilter;
  onSelect: (filter: ShelfFilter) => void;
  theme?: ShelfTheme;
}

/** Filter tabs for a shelf. Renders nothing when the shelf holds one kind of item. */
export function ShelfFilterTabs({ items, selected, onSelect, theme }: ShelfFilterTabsProps) {
  const tabs = visibleShelfFilters(items);
  if (tabs.length === 0) return null;

  const activePalette =
    theme === 'dark' ? ACTIVE_COLOR_DARK : theme === 'light' ? ACTIVE_COLOR_LIGHT : ACTIVE_COLOR;
  const borderClass =
    theme === 'dark'
      ? 'border-gray-700'
      : theme === 'light'
      ? 'border-gray-200'
      : 'border-gray-200 dark:border-gray-700';
  const inactiveClass =
    theme === 'dark'
      ? 'border-transparent text-gray-400 hover:text-gray-100'
      : theme === 'light'
      ? 'border-transparent text-gray-500 hover:text-gray-700'
      : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200';

  return (
    // One row that scrolls sideways when it overflows, never one tab per line (#449).
    <div
      className={`flex flex-nowrap gap-2 mb-6 border-b overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${borderClass}`}
      role="group"
      aria-label="Filter by type"
    >
      {tabs.map(({ type, label, count }) => (
        <button
          key={type}
          type="button"
          onClick={() => onSelect(type)}
          aria-pressed={selected === type}
          className={`shrink-0 whitespace-nowrap px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
            selected === type ? activePalette[type] : inactiveClass
          }`}
        >
          {label} ({count})
        </button>
      ))}
    </div>
  );
}
