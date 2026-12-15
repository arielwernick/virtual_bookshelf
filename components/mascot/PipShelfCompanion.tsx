'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { ItemType } from '@/lib/types/shelf';
import { PipMascot } from './PipMascot';
import {
  resolvePipChameleon,
  summarizeShelfItems,
  type PipState,
} from './resolvePipChameleon';
import { trackPipEvent } from './pip-analytics';

export interface PipShelfCompanionProps {
  items: ReadonlyArray<{ type: ItemType }>;
  isMcpAnnotated?: boolean;
  customAccentHex?: string;
  /** Temporary reactive state override (e.g., 'happy' when an item is added) */
  overrideState?: PipState | null;
  size?: number;
  showVibeBadge?: boolean;
  className?: string;
}

/**
 * Shelf Chameleon companion that automatically resolves Pip's library palette
 * and ambient state/prop from a shelf's media mix and optional custom accent.
 */
export function PipShelfCompanion({
  items,
  isMcpAnnotated,
  customAccentHex,
  overrideState = null,
  size = 56,
  showVibeBadge = true,
  className = '',
}: PipShelfCompanionProps) {
  const profile = useMemo(
    () =>
      resolvePipChameleon(
        summarizeShelfItems(items, { isMcpAnnotated, customAccentHex })
      ),
    [items, isMcpAnnotated, customAccentHex]
  );

  const lastTrackedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const key = `${profile.palette}:${profile.ambientState}:${profile.vibeLabel}`;
    if (lastTrackedKeyRef.current === key) return;
    lastTrackedKeyRef.current = key;
    trackPipEvent({
      name: 'pip_chameleon_resolved',
      properties: {
        palette: profile.palette,
        ambientState: profile.ambientState,
        vibeLabel: profile.vibeLabel,
      },
    });
  }, [profile]);

  const activeState = overrideState ?? profile.ambientState;

  return (
    <div
      className={`inline-flex items-center gap-2 shrink-0 ${className}`.trim()}
      data-testid="pip-shelf-companion"
      data-chameleon-vibe={profile.vibeLabel}
    >
      <PipMascot
        state={activeState}
        palette={profile.palette}
        customColor={profile.customColor}
        size={size}
        interactive
        ariaLabel={`Pip — ${profile.vibeLabel}`}
      />
      {showVibeBadge && (
        <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80 text-gray-600 dark:text-gray-300">
          {profile.vibeLabel}
        </span>
      )}
    </div>
  );
}
