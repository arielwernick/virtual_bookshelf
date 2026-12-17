'use client';

import { track } from '@vercel/analytics';

export type PipAnalyticsEvent =
  | {
      name: 'pip_chameleon_resolved';
      properties: { palette: string; ambientState: string; vibeLabel: string };
    }
  | {
      name: 'pip_embed_peek_hover';
      properties?: { palette?: string };
    }
  | {
      name: 'pip_embed_peek_click';
      properties?: { palette?: string };
    }
  | {
      name: 'pip_empty_wakeup_to_add';
      properties?: { surface: string };
    };

/**
 * Lightweight, fail-safe analytics helper using Vercel Analytics.
 * Never throws in SSR, tests, or browsers blocking analytics.
 */
export function trackPipEvent(event: PipAnalyticsEvent): void {
  if (typeof window === 'undefined') return;
  try {
    if (event.properties) {
      track(event.name, event.properties);
    } else {
      track(event.name);
    }
  } catch {
    // Ignore analytics errors
  }
}
