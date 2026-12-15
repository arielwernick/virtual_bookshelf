import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PipMascot } from './PipMascot';
import { PipShelfCompanion } from './PipShelfCompanion';
import { PipWakeupMascot } from './PipWakeupMascot';
import type { PipState } from './resolvePipChameleon';

vi.mock('@vercel/analytics', () => ({
  track: vi.fn(),
}));

const ALL_STATES: PipState[] = [
  'idle',
  'happy',
  'searching',
  'magic',
  'listening',
  'watching',
  'celebrate',
  'peek',
  'sleepy',
  'oops',
];

describe('PipMascot', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it.each(ALL_STATES)('renders canonical SVG for "%s" state', (state) => {
      const { container } = render(<PipMascot state={state} />);
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveAttribute('data-state', state);
      expect(svg).toHaveAttribute('viewBox', '0 0 260 260');
      expect(svg).toHaveAttribute('role', 'img');
    });

    it('generates unique gradient and clipPath IDs when multiple instances render together', () => {
      const { container } = render(
        <div>
          <PipMascot state="idle" palette="hunter" />
          <PipMascot state="peek" palette="oxblood" />
          <PipMascot state="searching" palette="midnight" />
        </div>
      );

      const defsIds = Array.from(container.querySelectorAll('defs [id]')).map((el) => el.id);
      expect(defsIds.length).toBeGreaterThanOrEqual(13);
      expect(new Set(defsIds).size).toBe(defsIds.length);
    });

    it('sets aria-hidden="true" when decorative', () => {
      const { container } = render(<PipMascot state="peek" size={32} decorative />);
      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).not.toHaveAttribute('role');
    });
  });

  describe('Interactions & Performance', () => {
    it('does not trigger React re-renders on mousemove', () => {
      let renderCount = 0;
      function TrackedWrapper() {
        renderCount += 1;
        return <PipMascot state="idle" size={120} />;
      }

      render(<TrackedWrapper />);
      expect(renderCount).toBe(1);

      fireEvent.mouseMove(window, { clientX: 120, clientY: 90 });
      fireEvent.mouseMove(window, { clientX: 240, clientY: 180 });
      fireEvent.mouseMove(window, { clientX: 400, clientY: 300 });

      expect(renderCount).toBe(1);
    });

    it('renders a keyboard-accessible button wrapper when interactive', () => {
      const onClick = vi.fn();
      render(<PipMascot state="idle" interactive onClick={onClick} ariaLabel="Poke Pip" />);

      const button = screen.getByRole('button', { name: 'Poke Pip' });
      fireEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    });
  });
});

describe('PipWakeupMascot', () => {
  it('starts sleepy and wakes to happy on click', () => {
    const onWakeup = vi.fn();
    const { container } = render(<PipWakeupMascot onWakeup={onWakeup} />);

    expect(container.querySelector('svg')).toHaveAttribute('data-state', 'sleepy');

    fireEvent.click(screen.getByRole('button', { name: /snoozing/i }));

    expect(container.querySelector('svg')).toHaveAttribute('data-state', 'happy');
    expect(onWakeup).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Wide awake/i)).toBeInTheDocument();
  });
});

describe('PipShelfCompanion', () => {
  it('resolves Listening Room palette and state for podcast/music shelves', () => {
    const { container } = render(
      <PipShelfCompanion
        items={[{ type: 'podcast' }, { type: 'podcast_episode' }, { type: 'music' }]}
      />
    );

    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('data-state', 'listening');
    expect(svg).toHaveAttribute('data-palette', 'oxblood');
    expect(screen.getByText('Listening Room')).toBeInTheDocument();
  });
});
