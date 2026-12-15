import Link from 'next/link';

export interface LandingPageLink {
  href: string;
  title: string;
  summary: string;
}

export const LANDING_PAGES: LandingPageLink[] = [
  {
    href: '/goodreads-alternative',
    title: 'Goodreads alternative',
    summary: 'Share a clean shelf with no ads or Amazon account.',
  },
  {
    href: '/bento-alternative',
    title: 'Bento.me alternative',
    summary: 'Visual cards with automatic cover art behind one link.',
  },
  {
    href: '/linktree-alternative',
    title: 'Linktree alternative',
    summary: 'Show real cover art instead of a plain list of links.',
  },
  {
    href: '/best-virtual-bookshelf-apps',
    title: 'Best virtual bookshelf apps',
    summary: 'Five bookshelf apps compared side by side.',
  },
  {
    href: '/books-and-podcasts',
    title: 'Books and podcasts',
    summary: 'Put books, shows and single episodes on one shelf.',
  },
  {
    href: '/embed-anywhere',
    title: 'Embed anywhere',
    summary: 'Drop a live shelf into your site, Notion or newsletter.',
  },
  {
    href: '/curate-conference-resources',
    title: 'Conference resources',
    summary: 'Turn talks, slides and event links into one recap page.',
  },
];

export interface RelatedLandingPagesProps {
  /** Canonical path of the current page so it is omitted from the cross-link grid. */
  currentPath: string;
}

/**
 * Compact cross-link strip connecting sibling comparison and use-case landing
 * pages so visitors and search crawlers can move between them without dead ends (#425).
 */
export function RelatedLandingPages({ currentPath }: RelatedLandingPagesProps) {
  const siblings = LANDING_PAGES.filter((page) => page.href !== currentPath);

  return (
    <section aria-labelledby="related-pages-heading" className="border-t border-gray-200 dark:border-gray-800 pt-12 pb-16 sm:pb-20">
      <h2
        id="related-pages-heading"
        className="text-lg font-semibold text-gray-900 dark:text-gray-100 tracking-tight text-center mb-6"
      >
        More ways to use Virtual Bookshelf
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {siblings.map((page) => (
          <li key={page.href}>
            <Link
              href={page.href}
              className="block h-full rounded-xl border border-gray-200 dark:border-gray-800 bg-white/60 dark:bg-gray-900/40 px-4 py-3.5 hover:border-gray-300 dark:hover:border-gray-700 transition-colors"
            >
              <span className="block text-sm font-semibold text-gray-900 dark:text-gray-100">
                {page.title}
              </span>
              <span className="mt-1 block text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                {page.summary}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
