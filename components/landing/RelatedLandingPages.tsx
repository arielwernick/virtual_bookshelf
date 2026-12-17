import Link from 'next/link';

export interface LandingPageLink {
  href: string;
  title: string;
}

export const LANDING_PAGES: LandingPageLink[] = [
  { href: '/goodreads-alternative', title: 'Goodreads alternative' },
  { href: '/bento-alternative', title: 'Bento.me alternative' },
  { href: '/linktree-alternative', title: 'Linktree alternative' },
  { href: '/best-virtual-bookshelf-apps', title: 'Best virtual bookshelf apps' },
  { href: '/books-and-podcasts', title: 'Books and podcasts' },
  { href: '/booktok-bookshelf', title: 'BookTok 3D bookshelf' },
  { href: '/embed-anywhere', title: 'Embed anywhere' },
  { href: '/curate-conference-resources', title: 'Conference resources' },
];

export interface RelatedLandingPagesProps {
  /** Canonical path of the current page so it is omitted from the cross-link line. */
  currentPath: string;
}

/**
 * Quiet, single-line cross-link strip connecting sibling comparison and use-case
 * landing pages without adding heavy visual chrome (#425).
 */
export function RelatedLandingPages({ currentPath }: RelatedLandingPagesProps) {
  const siblings = LANDING_PAGES.filter((page) => page.href !== currentPath);

  return (
    <nav
      aria-label="Related pages"
      className="border-t border-gray-200/70 dark:border-gray-800/70 py-6 text-center text-xs sm:text-sm text-gray-500 dark:text-gray-400"
    >
      <span className="font-medium text-gray-600 dark:text-gray-300 mr-2">Also see:</span>
      {siblings.map((page, index) => (
        <span key={page.href}>
          {index > 0 && (
            <span aria-hidden="true" className="mx-2 text-gray-300 dark:text-gray-700">
              ·
            </span>
          )}
          <Link href={page.href} className="hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
            {page.title}
          </Link>
        </span>
      ))}
    </nav>
  );
}
