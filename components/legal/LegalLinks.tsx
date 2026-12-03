import Link from 'next/link';

const linkClass = 'hover:text-gray-700 dark:hover:text-gray-300 transition-colors';

/**
 * The Guides, MCP, Privacy and Terms links, for page footers. The site has no
 * shared footer component: each standalone page has its own, and drops this
 * in. Guides is here so /guides is reachable from every public page.
 */
export function LegalLinks() {
  return (
    <nav aria-label="Footer" className="flex items-center gap-4">
      <Link href="/guides" className={linkClass}>Guides</Link>
      <Link href="/mcp" className={linkClass}>MCP</Link>
      <Link href="/privacy" className={linkClass}>Privacy</Link>
      <Link href="/terms" className={linkClass}>Terms</Link>
    </nav>
  );
}
