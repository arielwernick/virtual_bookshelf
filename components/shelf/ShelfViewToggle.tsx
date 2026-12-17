'use client';

import { ShelfViewMode } from '@/lib/types/shelf';

interface ShelfViewToggleProps {
  view: ShelfViewMode;
  onChange: (view: ShelfViewMode) => void;
  className?: string;
}

/**
 * Compact segmented control to switch between classic Covers and the
 * Interactive 3D Spines bookshelf view.
 */
export function ShelfViewToggle({ view, onChange, className = '' }: ShelfViewToggleProps) {
  return (
    <div
      role="group"
      aria-label="Shelf display view"
      className={`inline-flex items-center rounded-lg border border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-gray-900/80 p-0.5 shadow-xs ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange('covers')}
        aria-pressed={view === 'covers'}
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
          view === 'covers'
            ? 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900 shadow-xs'
            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
        }`}
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="9" rx="1" />
          <rect x="3" y="15" width="7" height="6" rx="1" />
          <rect x="14" y="15" width="7" height="6" rx="1" />
        </svg>
        <span>Covers</span>
      </button>

      <button
        type="button"
        onClick={() => onChange('spines')}
        aria-pressed={view === 'spines'}
        aria-label="3D Spines (Beta)"
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
          view === 'spines'
            ? 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900 shadow-xs'
            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
        }`}
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <rect x="3" y="4" width="4" height="16" rx="0.8" />
          <rect x="9" y="6" width="4" height="14" rx="0.8" />
          <rect x="15" y="3" width="4" height="17" rx="0.8" />
          <line x1="2" y1="21" x2="22" y2="21" />
        </svg>
        <span>3D Spines</span>
        <span
          aria-hidden="true"
          className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider leading-none ${
            view === 'spines'
              ? 'bg-amber-400/20 text-amber-200 dark:bg-amber-700/15 dark:text-amber-800'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
          }`}
        >
          Beta
        </span>
      </button>
    </div>
  );
}
