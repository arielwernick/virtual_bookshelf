/**
 * ShelfGridStatic - Server-rendered shelf grid for the shared /s/ page.
 *
 * Item markup (ItemCardStatic) is rendered into the initial HTML so crawlers
 * and AI can read items without executing JavaScript. The visual row grouping
 * is delegated to ShelfRowsResponsive, a thin client layer that sizes rows to
 * the viewer's width (it falls back to a fixed split before hydration, so the
 * server HTML stays stable). Without that, a row of fixed-width cards wraps
 * onto a second visual line under a single ledge.
 */

import { Item } from '@/lib/types/shelf';
import { ShelfRowsResponsive } from './ShelfRowsResponsive';
import { PipWakeupMascot } from '@/components/mascot';

interface ShelfGridStaticProps {
  items: Item[];
}

export function ShelfGridStatic({ items }: ShelfGridStaticProps) {
  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
        <div className="text-center">
          <PipWakeupMascot surface="empty_shelf" size={84} className="mb-2" />
          <p className="text-sm">No items in this shelf yet</p>
        </div>
      </div>
    );
  }

  return <ShelfRowsResponsive items={items} />;
}
