'use client';

import { useState } from 'react';
import { BookcaseStyle, Item } from '@/lib/types/shelf';
import { SpineBookshelf } from '@/components/shelf/SpineBookshelf';
import { ItemModal } from '@/components/shelf/ItemModal';

interface BooktokSpineDemoProps {
  /** Items of the real public showcase shelf, loaded server-side */
  items: Item[];
  shelfName: string;
}

/**
 * Interactive 3D spine demo for /booktok-bookshelf, rendered from a real
 * public shelf so covers and book details come from the same catalog
 * metadata every user's shelf gets (no hand-maintained IDs to drift).
 */
export function BooktokSpineDemo({ items, shelfName }: BooktokSpineDemoProps) {
  const [style, setStyle] = useState<BookcaseStyle>('dark-academia');
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  return (
    <div>
      <SpineBookshelf
        items={items}
        shelfName={shelfName}
        style={style}
        onStyleChange={setStyle}
        onItemClick={setSelectedItem}
        enableShelfTour
      />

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
