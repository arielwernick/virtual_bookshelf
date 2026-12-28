import type { PipState } from './resolvePipChameleon';

/**
 * Warm, editorial Margin-Note microcopy (< 10 words per line).
 * Zero guilt nudges, zero corporate SaaS filler.
 */
export const PIP_COPY: Record<PipState, string> = {
  idle: 'Ready to curl up with a good shelf.',
  happy: 'Shelved! Cover art looks sharp.',
  searching: 'Adjusting my spectacles—fetching covers…',
  magic: 'Cataloging with Claude MCP…',
  listening: 'Cozy study vibes & a great listen.',
  watching: 'Grab some tea—this talk is worth watching.',
  celebrate: 'Shelf ready. Zero copy-pasting required.',
  peek: 'Make a shelf like this →',
  sleepy: 'Zzz… drop a link to wake me up.',
  oops: 'Hmm, that link slipped behind the stacks.',
};

export const PIP_EMBED_PEEK_COPY = 'Make a shelf like this →';
export const PIP_EMPTY_WAKEUP_COPY = 'Wide awake! Ready for your first title.';
export const PIP_NOT_FOUND_SLEEPY_COPY = 'Zzz… nothing shelved at this address.';
export const PIP_NOT_FOUND_WAKEUP_COPY = 'Awake now—let’s head back to the stacks.';

const STATE_LABELS: Record<PipState, string> = {
  idle: 'resting calmly',
  happy: 'happy and hopping',
  searching: 'wearing brass spectacles while searching',
  magic: 'floating with sparkles',
  listening: 'wearing studio headphones',
  watching: 'watching with a play badge',
  celebrate: 'celebrating with confetti',
  peek: 'peeking over a walnut shelf',
  sleepy: 'snoozing peacefully',
  oops: 'looking puzzled',
};

export function getPipAriaLabel(state: PipState): string {
  return `Pip, the Virtual Bookshelf bookworm mascot, ${STATE_LABELS[state]}`;
}
