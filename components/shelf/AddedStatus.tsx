import type { AddedItem } from '@/components/shelf/AddItemForm';

/** What has been added since the window opened. */
export interface AddedSoFar {
  count: number;
  last?: AddedItem;
}

export const NOTHING_ADDED: AddedSoFar = { count: 0 };

/**
 * Confirms each add while the window stays open. It belongs in the modal's
 * pinned footer: above the form it could be scrolled out of view, which made a
 * finished add look unfinished (#390). The live region is always rendered so
 * screen readers announce the first add too.
 */
export function AddedStatus({ added }: { added: AddedSoFar }) {
  return (
    <p role="status" data-testid="added-status" className="min-w-0 flex-1 text-sm text-green-800 dark:text-green-300">
      {added.count > 0 && (
        <>
          <span className="block truncate font-medium">
            ✓ {added.last ? <>Added &ldquo;{added.last.title}&rdquo;</> : 'Added to your shelf'}
          </span>
          <span className="block text-gray-600 dark:text-gray-400">
            {added.count} {added.count === 1 ? 'item' : 'items'} added. Add another, or press Done.
          </span>
        </>
      )}
    </p>
  );
}
