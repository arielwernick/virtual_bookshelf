'use client';

import Link from 'next/link';
import { PipWakeupMascot } from '@/components/mascot';
import { authClient } from '@/lib/auth/client';

interface ShelfLoadErrorProps {
  /** not_found: no such shelf, or it's private. failed: the request broke. */
  kind: 'not_found' | 'failed';
  onRetry: () => void;
}

const PRIMARY =
  'inline-block px-6 py-3 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors font-medium';
const SECONDARY =
  'inline-block px-6 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors font-medium';

/** Shown in place of a shelf that is missing or didn't load. */
export function ShelfLoadError({ kind, onRetry }: ShelfLoadErrorProps) {
  const { data: session } = authClient.useSession();
  const back = session
    ? { href: '/dashboard', label: 'Back to My Shelves' }
    : { href: '/', label: 'Go Home' };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center px-4">
      <div className="text-center">
        {kind === 'not_found' ? (
          <>
            <PipWakeupMascot surface="not_found" size={108} className="mb-4" />
            <h1 className="text-6xl font-bold text-gray-900 dark:text-gray-100 mb-4">404</h1>
            <h2 className="text-2xl font-semibold text-gray-700 dark:text-gray-300 mb-2">Shelf Not Found</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-8">
              This shelf doesn&apos;t exist or is private.
            </p>
            <Link href={back.href} className={PRIMARY}>
              {back.label}
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
              Couldn&apos;t load this shelf
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-8">
              Something went wrong on the way to the shelf. Please try again.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button onClick={onRetry} className={PRIMARY}>
                Try again
              </button>
              <Link href={back.href} className={SECONDARY}>
                {back.label}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
