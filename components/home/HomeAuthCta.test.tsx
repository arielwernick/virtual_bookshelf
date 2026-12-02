import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HeroAuthCta, FinalAuthCta } from './HomeAuthCta';

function mockMe(authenticated: boolean) {
  vi.mocked(global.fetch).mockResolvedValue({
    ok: true,
    json: async () => ({ authenticated }),
  } as Response);
}

function renderComponent() {
  return render(
    <>
      <HeroAuthCta />
      <FinalAuthCta />
    </>
  );
}

describe('HomeAuthCta', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  describe('Rendering', () => {
    it('shows sign up and sign in to signed-out visitors', async () => {
      mockMe(false);
      renderComponent();

      expect(screen.getAllByRole('link', { name: 'Create your shelf' })).toHaveLength(2);
      expect(screen.getAllByRole('link', { name: 'Sign in' })).toHaveLength(2);
      // Still signed out once the check finishes
      await vi.waitFor(() => expect(global.fetch).toHaveBeenCalled());
      expect(screen.queryByRole('link', { name: /dashboard/i })).not.toBeInTheDocument();
    });

    it('shows a dashboard link and no "Sign in" to signed-in visitors', async () => {
      mockMe(true);
      renderComponent();

      const links = await screen.findAllByRole('link', { name: 'Go to your dashboard' });
      expect(links).toHaveLength(2);
      links.forEach((link) => expect(link).toHaveAttribute('href', '/dashboard'));
      expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('checks the session once for both buttons', async () => {
      mockMe(true);
      renderComponent();

      await screen.findAllByRole('link', { name: 'Go to your dashboard' });
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('stays signed out if the check fails', async () => {
      vi.mocked(global.fetch).mockRejectedValue(new Error('offline'));
      renderComponent();

      await vi.waitFor(() => expect(global.fetch).toHaveBeenCalled());
      expect(screen.getAllByRole('link', { name: 'Sign in' })).toHaveLength(2);
    });
  });
});
