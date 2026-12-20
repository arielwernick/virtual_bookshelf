import Link from 'next/link';
import { PipWakeupMascot } from '@/components/mascot';

/**
 * Shown, with a 404 status, when the studio is opened for a shelf that
 * doesn't exist or isn't public.
 */
export default function StudioShelfNotFound() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <PipWakeupMascot surface="not_found" size={108} className="mb-4" />
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-2">Shelf not found</h1>
        <p className="text-gray-600 dark:text-gray-400 mb-8">
          BookTok Studio only opens public shelves. Check the link, or make the shelf public from its Share menu.
        </p>
        <Link
          href="/studio"
          className="inline-block px-6 py-3 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors font-medium"
        >
          Paste another link
        </Link>
      </div>
    </div>
  );
}
