'use client';

import { useState } from 'react';
import { PipMascot } from './PipMascot';
import {
  PIP_COPY,
  PIP_EMPTY_WAKEUP_COPY,
  PIP_NOT_FOUND_SLEEPY_COPY,
  PIP_NOT_FOUND_WAKEUP_COPY,
} from './pip-copy';
import { trackPipEvent } from './pip-analytics';

export interface PipWakeupMascotProps {
  /** Surface identifier for analytics & copy tone */
  surface?: 'empty_shelf' | 'empty_dashboard' | 'not_found';
  size?: number;
  /** Optional callback triggered when the user wakes Pip up */
  onWakeup?: () => void;
  showCaption?: boolean;
  className?: string;
}

/**
 * Interactive sleepy -> happy wake-up mascot for empty shelves and 404 pages.
 * Clicking or activating via keyboard wakes Pip up with a warm margin note.
 */
export function PipWakeupMascot({
  surface = 'empty_shelf',
  size = 96,
  onWakeup,
  showCaption = true,
  className = '',
}: PipWakeupMascotProps) {
  const [awake, setAwake] = useState(false);

  const handleWake = () => {
    if (!awake) {
      setAwake(true);
      trackPipEvent({
        name: 'pip_empty_wakeup_to_add',
        properties: { surface },
      });
      onWakeup?.();
    }
  };

  const copy =
    surface === 'not_found'
      ? { asleep: PIP_NOT_FOUND_SLEEPY_COPY, awake: PIP_NOT_FOUND_WAKEUP_COPY }
      : { asleep: PIP_COPY.sleepy, awake: PIP_EMPTY_WAKEUP_COPY };
  const caption = awake ? copy.awake : copy.asleep;

  return (
    <div className={`inline-flex flex-col items-center ${className}`.trim()}>
      <PipMascot
        state={awake ? 'happy' : 'sleepy'}
        palette="hunter"
        size={size}
        interactive
        onClick={handleWake}
        ariaLabel={
          awake
            ? 'Pip is awake and ready'
            : 'Pip is snoozing — click to wake Pip up'
        }
      />
      {showCaption && (
        <p className="mt-1 text-xs italic text-gray-500 dark:text-gray-400">
          {caption}
        </p>
      )}
    </div>
  );
}
