import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DemoVideo } from './DemoVideo';

describe('DemoVideo', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
  });

  it('renders a muted looping video with poster and caption (#420)', () => {
    render(
      <DemoVideo
        src="/videos/mcp-build.mp4"
        poster="/videos/mcp-build-poster.jpg"
        ariaLabel="Claude building a shelf via MCP"
        caption="Asking Claude to build and publish a shelf via MCP."
      />
    );

    const video = screen.getByLabelText('Claude building a shelf via MCP') as HTMLVideoElement;
    expect(video).toHaveAttribute('src', '/videos/mcp-build.mp4');
    expect(video).toHaveAttribute('poster', '/videos/mcp-build-poster.jpg');
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute('loop');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('autoplay');
    expect(video).not.toHaveAttribute('controls');
    expect(screen.getByText('Asking Claude to build and publish a shelf via MCP.')).toBeInTheDocument();
  });

  it('pauses and shows native controls when prefers-reduced-motion is enabled', () => {
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    });

    render(
      <DemoVideo
        src="/videos/mcp-build.mp4"
        poster="/videos/mcp-build-poster.jpg"
        ariaLabel="Claude building a shelf via MCP"
      />
    );

    const video = screen.getByLabelText('Claude building a shelf via MCP') as HTMLVideoElement;
    expect(pauseSpy).toHaveBeenCalled();
    expect(video).toHaveAttribute('controls');
    expect(video).not.toHaveAttribute('autoplay');
  });
});
