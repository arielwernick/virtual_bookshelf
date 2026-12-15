import Link from 'next/link';
import { LegalLinks } from './LegalLinks';

export interface SiteFooterProps {
  /** 'home' shows the GitHub link; 'subpage' shows Back to home. */
  variant?: 'home' | 'subpage';
  /** Match the page container width ('5xl' default, '3xl' for narrower guide/doc pages). */
  maxWidth?: '5xl' | '3xl';
}

/**
 * Shared minimal single-row footer used across public pages (#425).
 */
export function SiteFooter({ variant = 'subpage', maxWidth = '5xl' }: SiteFooterProps) {
  const containerWidth = maxWidth === '3xl' ? 'max-w-3xl' : 'max-w-5xl';

  return (
    <footer className="border-t border-gray-200 dark:border-gray-800 bg-white/50 dark:bg-gray-900/50">
      <div className={`${containerWidth} mx-auto px-4 sm:px-6 lg:px-8 py-6`}>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500 dark:text-gray-400">
          <p>© {new Date().getFullYear()} Virtual Bookshelf</p>
          <LegalLinks />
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
