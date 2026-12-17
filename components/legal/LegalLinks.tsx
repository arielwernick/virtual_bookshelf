import Link from 'next/link';

const linkClass = 'hover:text-gray-700 dark:hover:text-gray-300 transition-colors';

/**
 * The Guides, Compare, MCP, Privacy and Terms links, for page footers.
 * Keeps the single-row footer minimal while linking /guides and the
 * comparison hub (/best-virtual-bookshelf-apps) from every public page (#425).
 */
export function LegalLinks() {
  return (
    <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-4">
      <Link href="/guides" className={linkClass}>Guides</Link>
      <Link href="/best-virtual-bookshelf-apps" className={linkClass}>Compare</Link>
      <Link href="/mcp" className={linkClass}>MCP</Link>
      <Link href="/privacy" className={linkClass}>Privacy</Link>
      <Link href="/terms" className={linkClass}>Terms</Link>
    </nav>
  );
}
