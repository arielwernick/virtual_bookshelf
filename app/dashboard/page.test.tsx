import { describe, it, expect, vi, beforeEach } from 'vitest';

const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`);
});
vi.mock('next/navigation', () => ({ redirect: (url: string) => redirect(url) }));

const getCurrentUser = vi.fn();
vi.mock('@/lib/auth/session', () => ({ getCurrentUser: () => getCurrentUser() }));

vi.mock('./DashboardClient', () => ({ default: () => null }));

import DashboardPage, { metadata } from './page';

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends signed-out visitors to /login on the server', async () => {
    getCurrentUser.mockResolvedValue(null);

    await expect(DashboardPage()).rejects.toThrow('NEXT_REDIRECT /login');
    expect(redirect).toHaveBeenCalledWith('/login');
  });

  it('renders the dashboard for a signed-in user', async () => {
    getCurrentUser.mockResolvedValue({ userId: 'u1', username: 'reader', email: 'r@example.com' });

    const element = await DashboardPage();

    expect(element).toBeTruthy();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('uses plural "My Shelves" in page metadata to match the heading (#401)', () => {
    expect(metadata.title).toBe('My Shelves');
  });
});
