import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockUseSession = vi.fn();

vi.mock('next/navigation', () => ({
  useParams: () => ({ shelfId: 'shelf-1' }),
}));

vi.mock('@/lib/auth/client', () => ({
  authClient: { useSession: () => mockUseSession() },
}));

vi.mock('@/components/shelf/ShareModal', () => ({ ShareModal: () => null }));

import ShelfPage from './page';

const mockFetch = vi.fn();
const failed = (status: number) => ({ ok: false, status });
const loaded = {
  ok: true,
  status: 200,
  json: async () => ({
    success: true,
    data: { id: 'shelf-1', is_owner: true, name: 'My Books', description: null, items: [], share_token: 't', is_public: false },
  }),
};

describe('ShelfPage errors (#454)', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal('fetch', mockFetch);
    mockUseSession.mockReturnValue({ data: { user: { id: 'user-1' } } });
  });

  it.each([404, 403])('shows the 404 page for a %s and links back to My Shelves', async (status) => {
    mockFetch.mockResolvedValue(failed(status));
    render(<ShelfPage />);

    expect(await screen.findByText('Shelf Not Found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to My Shelves' })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('links signed-out visitors home', async () => {
    mockUseSession.mockReturnValue({ data: null });
    mockFetch.mockResolvedValue(failed(404));
    render(<ShelfPage />);

    expect(await screen.findByRole('link', { name: 'Go Home' })).toHaveAttribute('href', '/');
  });

  it.each([
    ['a server error', () => mockFetch.mockResolvedValueOnce(failed(500))],
    ['a network error', () => mockFetch.mockRejectedValueOnce(new Error('offline'))],
  ])('offers a retry after %s, and loads the shelf', async (_name, breakOnce) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    breakOnce();
    mockFetch.mockResolvedValue(loaded);
    render(<ShelfPage />);

    expect(await screen.findByText(/couldn't load this shelf/i)).toBeInTheDocument();
    expect(screen.queryByText('404')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'My Books' })).toBeInTheDocument();
  });
});
