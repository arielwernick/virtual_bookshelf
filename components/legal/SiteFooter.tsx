import Link from 'next/link';

const linkClass = 'hover:text-gray-900 dark:hover:text-gray-200 transition-colors';

interface FooterColumn {
  heading: string;
  links: { href: string; label: string }[];
}

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    heading: 'Use cases',
    links: [
      { href: '/embed-anywhere', label: 'Embed Anywhere' },
      { href: '/curate-conference-resources', label: 'Conference Resources' },
      { href: '/books-and-podcasts', label: 'Books & Podcasts' },
      { href: '/import', label: 'Paste a List' },
      { href: '/mcp', label: 'MCP' },
    ],
  },
  {
    heading: 'Compare',
    links: [
      { href: '/goodreads-alternative', label: 'Goodreads Alternative' },
      { href: '/bento-alternative', label: 'Bento.me Alternative' },
      { href: '/linktree-alternative', label: 'Linktree Alternative' },
      { href: '/best-virtual-bookshelf-apps', label: 'Best Virtual Bookshelf Apps' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { href: '/guides', label: 'Guides' },
      { href: '/privacy', label: 'Privacy' },
      { href: '/terms', label: 'Terms' },
    ],
  },
];

export interface SiteFooterProps {
  /** 'home' shows the GitHub link; 'subpage' shows Back to home. */
  variant?: 'home' | 'subpage';
  /** Match the page container width ('5xl' default, '3xl' for narrower guide/doc pages). */
  maxWidth?: '5xl' | '3xl';
}

/**
 * Shared public site footer with grouped links to use cases, comparisons,
 * guides and legal pages so every landing page is reachable in one click
 * from the homepage and across the site (#425).
 */
export function SiteFooter({ variant = 'subpage', maxWidth = '5xl' }: SiteFooterProps) {
  const containerWidth = maxWidth === '3xl' ? 'max-w-3xl' : 'max-w-5xl';

  return (
    <footer className="border-t border-gray-200 dark:border-gray-800 bg-white/50 dark:bg-gray-900/50">
      <div className={`${containerWidth} mx-auto px-4 sm:px-6 lg:px-8 py-10`}>
        <nav aria-label="Footer" className="grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading}>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-900 dark:text-gray-100 mb-3">
                {column.heading}
              </p>
              <ul className="space-y-2 text-gray-500 dark:text-gray-400">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClass}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-8 pt-6 border-t border-gray-200/80 dark:border-gray-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500 dark:text-gray-400">
          <p>© {new Date().getFullYear()} Virtual Bookshelf</p>
          {variant === 'home' ? (
            <a
              href="https://github.com/arielwernick/virtual_bookshelf"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-gray-700 dark:hover:text-gray-300 transition-colors flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
              GitHub
            </a>
          ) : (
            <Link href="/" className="hover:text-gray-700 dark:hover:text-gray-300 transition-colors font-medium">
              Back to home
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}
