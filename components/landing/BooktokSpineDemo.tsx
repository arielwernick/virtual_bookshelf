'use client';

import { useState } from 'react';
import { BookcaseStyle, Item } from '@/lib/types/shelf';
import { SpineBookshelf } from '@/components/shelf/SpineBookshelf';
import { ItemModal } from '@/components/shelf/ItemModal';

const NOW = new Date('2026-12-01T00:00:00Z');

function olCover(isbn: string): string {
  return `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;
}

/**
 * Curated static showcase shelf so visitors on /booktok-bookshelf can
 * immediately pull real book covers off the 3D bookcase, switch aesthetics,
 * filter to 5-star or annotated books, and test 9:16 Shelf Tour mode with
 * zero database or auth dependency.
 */
const BOOKTOK_SHOWCASE_ITEMS: Item[] = [
  {
    id: 'demo-secret-history',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'The Secret History',
    creator: 'Donna Tartt',
    image_url: olCover('9781400031702'),
    external_url: 'https://openlibrary.org/works/OL28127W',
    notes: 'The blueprint for dark academia. Annotated half the pages in autumn and still think about that opening line.',
    rating: 5,
    order_index: 0,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-fourth-wing',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'Fourth Wing',
    creator: 'Rebecca Yarros',
    image_url: olCover('9781649374042'),
    external_url: 'https://openlibrary.org/works/OL34791009W',
    notes: 'Stayed up until 3am on a Tuesday. Instant romantasy obsession — tabbed every single banter scene.',
    rating: 5,
    order_index: 1,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-piranesi',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'Piranesi',
    creator: 'Susanna Clarke',
    image_url: olCover('9781635575637'),
    external_url: 'https://openlibrary.org/works/OL20832864W',
    notes: 'Short, dreamlike, unforgettable. Read it in one rainy afternoon with tea.',
    rating: 5,
    order_index: 2,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-babel',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'Babel',
    creator: 'R. F. Kuang',
    image_url: olCover('9780063021426'),
    external_url: 'https://openlibrary.org/works/OL27772940W',
    notes: 'Footnotes that actually broke my heart. Peak Oxford library atmosphere.',
    rating: 5,
    order_index: 3,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-acotar',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'A Court of Thorns and Roses',
    creator: 'Sarah J. Maas',
    image_url: olCover('9781635575569'),
    external_url: 'https://openlibrary.org/works/OL17352669W',
    notes: 'The gateway book that got half my friends back into reading.',
    rating: 4,
    order_index: 4,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-evelyn-hugo',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'The Seven Husbands of Evelyn Hugo',
    creator: 'Taylor Jenkins Reid',
    image_url: olCover('9781501161933'),
    external_url: 'https://openlibrary.org/works/OL17936919W',
    notes: 'Zero skips. Made me cry on a flight.',
    rating: 5,
    order_index: 5,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-song-of-achilles',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'The Song of Achilles',
    creator: 'Madeline Miller',
    image_url: olCover('9780062060624'),
    external_url: 'https://openlibrary.org/works/OL16437743W',
    notes: 'Still emotionally recovering from the final ten pages.',
    rating: 5,
    order_index: 6,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-folklore-lp',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'music',
    title: 'folklore',
    creator: 'Taylor Swift',
    image_url: null,
    external_url: null,
    notes: 'Official reading playlist soundtrack for every autumn fantasy novel.',
    rating: 5,
    order_index: 7,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-tomorrow',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'Tomorrow, and Tomorrow, and Tomorrow',
    creator: 'Gabrielle Zevin',
    image_url: olCover('9780593321201'),
    external_url: 'https://openlibrary.org/works/OL26281572W',
    notes: null,
    rating: 4,
    order_index: 8,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-circe',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'Circe',
    creator: 'Madeline Miller',
    image_url: olCover('9780316556347'),
    external_url: 'https://openlibrary.org/works/OL17933997W',
    notes: 'The ultimate cozy-mythology reread.',
    rating: 5,
    order_index: 9,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-if-we-were-villains',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'book',
    title: 'If We Were Villains',
    creator: 'M. L. Rio',
    image_url: olCover('9781250095299'),
    external_url: 'https://openlibrary.org/works/OL20001816W',
    notes: 'Shakespeare conservatory chaos. Mandatory pairing with The Secret History.',
    rating: 4,
    order_index: 10,
    created_at: NOW,
    updated_at: NOW,
  },
  {
    id: 'demo-reading-podcast',
    shelf_id: 'demo-booktok',
    user_id: null,
    type: 'podcast',
    title: 'Overdue',
    creator: 'Andrew Cunningham & Craig Getting',
    image_url: null,
    external_url: null,
    notes: 'Best companion podcast for classic & cult books you have been meaning to read.',
    rating: 4,
    order_index: 11,
    created_at: NOW,
    updated_at: NOW,
  },
];

export function BooktokSpineDemo() {
  const [style, setStyle] = useState<BookcaseStyle>('dark-academia');
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  return (
    <div>
      <SpineBookshelf
        items={BOOKTOK_SHOWCASE_ITEMS}
        shelfName="My 2026 BookTok Shelf"
        style={style}
        onStyleChange={setStyle}
        onItemClick={setSelectedItem}
        enableShelfTour
      />

      <ItemModal
        item={selectedItem}
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        items={BOOKTOK_SHOWCASE_ITEMS}
        onNavigate={setSelectedItem}
      />
    </div>
  );
}
