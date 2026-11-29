import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SwitchAccountButton } from './SwitchAccountButton';

const LOGIN_URL = '/login?returnTo=%2Foauth%2Fauthorize%3Fclient_id%3Dc%26state%3Ds';

function renderComponent(props: Partial<{ loginUrl: string }> = {}) {
  return render(<SwitchAccountButton loginUrl={LOGIN_URL} {...props} />);
}

describe('SwitchAccountButton', () => {
  const fetchMock = vi.fn();
  const assignMock = vi.fn();
  const originalLocation = window.location;

  beforeEach(() => {
    fetchMock.mockReset();
    assignMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, assign: assignMock },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  describe('Rendering', () => {
    it('offers to use a different account', () => {
      renderComponent();
      expect(screen.getByRole('button', { name: 'Not you? Use a different account' })).toBeInTheDocument();
    });
  });

  describe('Interactions', () => {
    it('signs out with a POST, then opens the login page for this request', async () => {
      fetchMock.mockResolvedValue({ ok: true, status: 200 });
      renderComponent();

      await userEvent.click(screen.getByRole('button'));

      expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST' });
      await waitFor(() => expect(assignMock).toHaveBeenCalledWith(LOGIN_URL));
    });
  });

  describe('Edge Cases', () => {
    it('stays put and says so when sign-out fails', async () => {
      fetchMock.mockResolvedValue({ ok: false, status: 500 });
      renderComponent();

      await userEvent.click(screen.getByRole('button'));

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not sign you out');
      expect(assignMock).not.toHaveBeenCalled();
      expect(screen.getByRole('button')).not.toBeDisabled();
    });

    it('treats a network error the same way', async () => {
      fetchMock.mockRejectedValue(new Error('offline'));
      renderComponent();

      await userEvent.click(screen.getByRole('button'));

      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(assignMock).not.toHaveBeenCalled();
    });
  });
});
