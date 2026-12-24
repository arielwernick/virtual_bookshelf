'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BookcaseStyle, Item } from '@/lib/types/shelf';
import { SpineBookshelf } from '@/components/shelf/SpineBookshelf';
import { ItemModal } from '@/components/shelf/ItemModal';

interface StudioShelfProps {
  shelfName: string;
  /** Canonical /s/ path of the shelf, for the link back to it */
  sharePath: string;
  items: Item[];
  initialStyle: BookcaseStyle;
}

/** Keep ?style= in the address bar so a studio link reopens the same look. */
function syncStyleParam(style: BookcaseStyle) {
  try {
    const url = new URL(window.location.href);
    if (style === 'oak') url.searchParams.delete('style');
    else url.searchParams.set('style', style);
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore history API errors in restricted environments
  }
}

/**
 * The studio surface: a full-width 3D bookcase with the creator tools
 * (style picker, quick filters, Shelf Tour) turned on.
 */
export function StudioShelf({ shelfName, sharePath, items, initialStyle }: StudioShelfProps) {
  const [style, setStyle] = useState<BookcaseStyle>(initialStyle);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const handleStyleChange = (next: BookcaseStyle) => {
    setStyle(next);
    syncStyleParam(next);
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">
            <Link href="/studio" className="hover:text-amber-200">BookTok Studio</Link>
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold truncate">{shelfName}</h1>
        </div>
        <nav className="flex items-center gap-4 text-sm text-gray-400">
          <Link href={sharePath} className="hover:text-white">View shelf</Link>
          <Link href="/studio" className="hover:text-white">Open another shelf</Link>
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {items.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-white/5 px-6 py-16 text-center">
            <p className="text-lg font-semibold mb-2">This shelf is empty</p>
            <p className="text-gray-400">Add a few books to it, then come back to film your tour.</p>
          </div>
        ) : (
          <SpineBookshelf
            items={items}
            shelfName={shelfName}
            style={style}
            onStyleChange={handleStyleChange}
            onItemClick={setSelectedItem}
            enableShelfTour
          />
        )}
      </main>

      <ItemModal
        item={selectedItem}
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        items={items}
        onNavigate={setSelectedItem}
      />
    </div>
  );
}
