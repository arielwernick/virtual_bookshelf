import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import DashboardClient from './DashboardClient';

const router = { push: vi.fn(), replace: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

vi.mock('@/components/shelf/AddItemModal', () => ({ AddItemModal: () => null }));

function createMockDashboard(overrides = {}) {
  return {
    user_id: 'u1',
    username: 'reader',
    email: 'reader@example.com',
    shelves: [],
    ...overrides,
  };
}

function renderComponent() {
  return render(<DashboardClient />);
}

describe('DashboardClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  describe('Rendering', () => {
    it('puts the dashboard inside a <main> landmark', async () => {
      vi.mocked(global.fetch).mockResolvedValue({
        status: 200,
        ok: true,
        json: async () => ({ success: true, data: createMockDashboard() }),
      } as Response);

      renderComponent();

      await waitFor(() => expect(screen.getAllByRole('main')).toHaveLength(1));
      expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    });
  });

  describe('Edge Cases', () => {
    it('goes to /login without logging an error when the session has ended', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(global.fetch).mockResolvedValue({
        status: 401,
        ok: false,
        json: async () => ({ success: false, error: 'Unauthorized - please log in first' }),
      } as Response);

      renderComponent();

      await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it('shows an error instead of sending a signed-in user to /login when the API fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.mocked(global.fetch).mockResolvedValue({
        status: 500,
        ok: false,
        json: async () => ({ success: false, error: 'Database error' }),
      } as Response);

      renderComponent();

      expect(await screen.findByText('Failed to load dashboard')).toBeInTheDocument();
      expect(router.push).not.toHaveBeenCalledWith('/login');
      expect(router.replace).not.toHaveBeenCalled();
    });
  });
});
