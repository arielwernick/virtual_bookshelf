import Link from 'next/link';
import { buildSharePath } from '@/lib/utils/slug';

/**
 * Hand-picked public shelves with notes on nearly every item. The names must
 * match the live shelves, so the links are canonical and don't redirect.
 */
export const EXAMPLE_SHELVES = [
  {
    name: 'A Living Room Bookcase, Recreated',
    token: 'fS4PKFDP',
    description: 'A real bookcase rebuilt online, with a note on where each book sits and why.',
  },
  {
    name: 'Remembering Warren Buffett',
    token: 'R2ZTYTgG',
    description: 'Books, videos, a podcast episode and music on one shelf.',
  },
  {
    name: 'Album Covers Worth Framing',
    token: 'ejau8gN6',
    description: 'Twelve records picked for their covers.',
  },
  {
    name: 'My 2026 BookTok Shelf',
    token: 'enZBpCbm',
    description: 'Dark academia and romantasy, plus a reading soundtrack.',
  },
];

/**
 * A short list of plain links to public shelves, so search engines can reach
 * them from pages they already value (issue #389). Not for the homepage.
 */
export function ExampleShelves({ className = '' }: { className?: string }) {
  return (
    <section aria-labelledby="example-shelves-heading" className={className}>
      <h2
        id="example-shelves-heading"
        className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight"
      >
        Example shelves
      </h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {EXAMPLE_SHELVES.map((shelf) => (
          <li key={shelf.token}>
            <Link
              href={buildSharePath(shelf.name, shelf.token)}
              prefetch={false}
              className="block h-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-white/60 dark:bg-gray-900/50 p-5 transition hover:border-gray-300 dark:hover:border-gray-700 hover:shadow-md"
            >
              <span className="font-semibold text-gray-900 dark:text-gray-100">{shelf.name}</span>
              <span className="mt-1 block text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {shelf.description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
