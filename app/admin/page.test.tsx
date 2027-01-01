import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('@/lib/utils/admin', () => ({
  getAdminUser: vi.fn(),
}));

vi.mock('@/lib/db/queries', () => ({
  ACTIVATION_ITEM_THRESHOLD: 3,
  getAdminPeriodSummary: vi.fn(),
  getAdminSignupSeries: vi.fn(),
  getAdminAttribution: vi.fn(),
  getAdminRecentUsers: vi.fn(),
  getAdminViewSeries: vi.fn(),
  getAdminTopShelves: vi.fn(),
  getAdminEmbedHosts: vi.fn(),
}));

import AdminPage from './page';
import { getAdminUser } from '@/lib/utils/admin';
import {
  getAdminPeriodSummary,
  getAdminSignupSeries,
  getAdminAttribution,
  getAdminRecentUsers,
  getAdminViewSeries,
  getAdminTopShelves,
  getAdminEmbedHosts,
} from '@/lib/db/queries';
import { createMockUser } from '@/test/utils/mocks';
import type { AdminRecentUser } from '@/lib/types/shelf';

function createMockRecentUser(overrides: Partial<AdminRecentUser> = {}): AdminRecentUser {
  return {
    id: 'user-1',
    username: 'reader',
    email: 'reader@example.com',
    signup_method: 'google',
    tracked: true,
    first_referrer: 'https://www.google.com',
    utm_source: null,
    first_landing_path: null,
    created_at: new Date('2026-10-20'),
    last_seen_at: new Date('2026-10-28'),
    shelf_count: 2,
    item_count: 7,
    activated: true,
    public_share_token: 'share-abc',
    ...overrides,
  };
}

async function renderPage(period?: string) {
  render(await AdminPage({ searchParams: Promise.resolve(period ? { period } : {}) }));
}

describe('AdminPage', () => {
  beforeEach(() => {
    vi.mocked(getAdminUser).mockResolvedValue(createMockUser({ email: 'owner@example.com' }));
    vi.mocked(getAdminPeriodSummary).mockResolvedValue({
      total_users: 40,
      activated_users: 10,
      signups: 18,
      previous_signups: 12,
      activated_signups: 6,
      active_users: 21,
      shelf_views: 43,
      previous_shelf_views: 0,
    });
    vi.mocked(getAdminSignupSeries).mockResolvedValue([
      { bucket_start: new Date('2026-10-19'), email: 1, google: 4 },
      { bucket_start: new Date('2026-10-26'), email: 2, google: 3 },
    ]);
    vi.mocked(getAdminAttribution).mockResolvedValue([
      { tracked: true, first_referrer: 'https://www.google.com', utm_source: null, first_landing_path: null, count: 5 },
      { tracked: true, first_referrer: 'https://www.google.co.uk', utm_source: null, first_landing_path: null, count: 2 },
      { tracked: true, first_referrer: null, utm_source: null, first_landing_path: null, count: 3 },
      { tracked: false, first_referrer: null, utm_source: null, first_landing_path: null, count: 30 },
    ]);
    vi.mocked(getAdminRecentUsers).mockResolvedValue([
      createMockRecentUser(),
      createMockRecentUser({
        id: 'user-2',
        username: 'oldtimer',
        email: 'old@example.com',
        signup_method: 'email',
        tracked: false,
        first_referrer: null,
        activated: false,
        public_share_token: null,
      }),
    ]);
    vi.mocked(getAdminViewSeries).mockResolvedValue([
      { bucket_start: new Date('2026-10-19'), shelf: 12, embed: 3 },
      { bucket_start: new Date('2026-10-26'), shelf: 20, embed: 8 },
    ]);
    vi.mocked(getAdminTopShelves).mockResolvedValue([
      {
        shelf_id: 'shelf-1',
        name: 'Sci-fi Favorites',
        share_token: 'tok12345',
        is_public: true,
        owner_username: 'reader',
        shelf_views: 30,
        embed_views: 11,
        views: 41,
      },
      {
        shelf_id: 'shelf-2',
        name: 'Hidden Gems',
        share_token: 'tok67890',
        is_public: false,
        owner_username: null,
        shelf_views: 2,
        embed_views: 0,
        views: 2,
      },
    ]);
    vi.mocked(getAdminEmbedHosts).mockResolvedValue([
      { embed_host: 'blog.example.com', shelf_count: 2, views: 9 },
    ]);
  });

  describe('Access', () => {
    it('returns 404 for non-admins without querying stats', async () => {
      vi.mocked(getAdminUser).mockResolvedValue(null);

      await expect(AdminPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('NEXT_NOT_FOUND');
      expect(getAdminPeriodSummary).not.toHaveBeenCalled();
    });
  });

  describe('Rendering', () => {
    it('shows headline stats with activation rate for the period', async () => {
      await renderPage();

      expect(screen.getByText('Total users').nextSibling).toHaveTextContent('40');
      expect(screen.getByText('10 activated all time')).toBeInTheDocument();
      expect(screen.getByText('Activation').nextSibling).toHaveTextContent('33%');
      expect(screen.getByText('6 of 18 signups have a 3+ item shelf')).toBeInTheDocument();
    });

    it('compares signups and views with the previous period', async () => {
      await renderPage();

      expect(screen.getByText('Signups').parentElement).toHaveTextContent('▲ 50% vs previous 30 days');
      expect(screen.getByText('Shelf views').parentElement).toHaveTextContent('0 in the previous 30 days');
    });

    it('groups attribution rows into channels', async () => {
      await renderPage();

      // google.com + google.co.uk collapse into one channel: 7 of 40 signups in the period
      expect(screen.getByRole('row', { name: 'Google 7 18%' })).toBeInTheDocument();
      expect(screen.getAllByText('Before tracking').length).toBeGreaterThan(0);
      expect(screen.getByText('Direct')).toBeInTheDocument();
    });

    it('lists recent users with source, activation, and shelf link', async () => {
      await renderPage();

      expect(screen.getByText('reader@example.com')).toBeInTheDocument();
      expect(screen.getByText('activated')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'View' })).toHaveAttribute('href', '/s/share-abc');
    });
  });

  describe('Account deletion', () => {
    it('offers a lookup by email', async () => {
      await renderPage();

      expect(screen.getByRole('heading', { name: 'Delete an account' })).toBeInTheDocument();
      expect(screen.getByLabelText('Account email')).toBeInTheDocument();
    });
  });

  describe('Period', () => {
    it('reports on the last 30 days by default, everywhere', async () => {
      await renderPage();

      expect(getAdminPeriodSummary).toHaveBeenCalledWith(30);
      expect(getAdminSignupSeries).toHaveBeenCalledWith(30, 'week');
      expect(getAdminAttribution).toHaveBeenCalledWith(30);
      expect(getAdminViewSeries).toHaveBeenCalledWith(30, 'week');
      expect(getAdminTopShelves).toHaveBeenCalledWith(30, 10);
      expect(getAdminEmbedHosts).toHaveBeenCalledWith(30, 10);
      expect(screen.getByRole('link', { name: '30d' })).toHaveAttribute('aria-current', 'page');
    });

    it('switches every section to the chosen period', async () => {
      await renderPage('7d');

      expect(getAdminPeriodSummary).toHaveBeenCalledWith(7);
      expect(getAdminSignupSeries).toHaveBeenCalledWith(7, 'day');
      expect(getAdminAttribution).toHaveBeenCalledWith(7);
      expect(getAdminTopShelves).toHaveBeenCalledWith(7, 10);
      expect(screen.getByText('Signups per day')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '7d' })).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('link', { name: '90d' })).toHaveAttribute('href', '/admin?period=90d');
    });

    it('ignores an unknown period', async () => {
      await renderPage('forever');

      expect(getAdminPeriodSummary).toHaveBeenCalledWith(30);
    });
  });

  describe('Shelf views', () => {

    it('shows weekly view totals split into shelf page and embed', async () => {
      await renderPage();

      expect(screen.getByText('Shelf views per week')).toBeInTheDocument();
      expect(screen.getByTitle('Shelf page: 20')).toBeInTheDocument();
      expect(screen.getByTitle('Embed: 8')).toBeInTheDocument();
      expect(screen.getByText('28')).toBeInTheDocument();
    });

    it('lists top shelves with links to public shelves only', async () => {
      await renderPage();

      expect(screen.getByRole('row', { name: 'Sci-fi Favorites reader 30 11 41' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Sci-fi Favorites' })).toHaveAttribute('href', '/s/tok12345');
      expect(screen.queryByRole('link', { name: /Hidden Gems/ })).not.toBeInTheDocument();
      expect(screen.getByText('(now private)')).toBeInTheDocument();
    });

    it('lists embedding sites with shelf and view counts', async () => {
      await renderPage();

      expect(screen.getByRole('row', { name: 'blog.example.com 2 9' })).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('renders empty states with no signups', async () => {
      vi.mocked(getAdminSignupSeries).mockResolvedValue([
        { bucket_start: new Date('2026-10-26'), email: 0, google: 0 },
      ]);
      vi.mocked(getAdminAttribution).mockResolvedValue([]);
      vi.mocked(getAdminRecentUsers).mockResolvedValue([]);

      await renderPage();

      expect(screen.getAllByText('No signups in the last 30 days.')).toHaveLength(2);
    });

    it('renders empty states with no shelf views', async () => {
      vi.mocked(getAdminViewSeries).mockResolvedValue([
        { bucket_start: new Date('2026-10-26'), shelf: 0, embed: 0 },
      ]);
      vi.mocked(getAdminTopShelves).mockResolvedValue([]);
      vi.mocked(getAdminEmbedHosts).mockResolvedValue([]);

      await renderPage();

      expect(screen.getAllByText('No shelf views in the last 30 days.')).toHaveLength(2);
      expect(screen.getByText('No embed views in the last 30 days.')).toBeInTheDocument();
    });
  });

  describe('Landing pages', () => {
    it('lists where tracked signups first landed, with the channel that sent them', async () => {
      vi.mocked(getAdminAttribution).mockResolvedValue([
        { tracked: true, first_referrer: null, utm_source: 'chatgpt.com', first_landing_path: '/goodreads-alternative', count: 3 },
        { tracked: true, first_referrer: 'https://www.google.com', utm_source: null, first_landing_path: '/goodreads-alternative', count: 1 },
        { tracked: true, first_referrer: 'https://search.brave.com', utm_source: null, first_landing_path: '/', count: 1 },
        { tracked: true, first_referrer: null, utm_source: null, first_landing_path: null, count: 9 },
      ]);
      await renderPage();

      const row = screen.getByText('/goodreads-alternative').closest('tr')!;
      expect(row).toHaveTextContent('ChatGPT');
      expect(row).toHaveTextContent('4');
      expect(screen.getByText('/').closest('tr')).toHaveTextContent('Brave Search');
    });

    it('says when nothing has been recorded yet', async () => {
      await renderPage();
      expect(screen.getByText(/No landing pages recorded yet/)).toBeInTheDocument();
    });

    it('shows the landing page under a recent user\'s source', async () => {
      vi.mocked(getAdminRecentUsers).mockResolvedValue([
        createMockRecentUser({ first_referrer: null, utm_source: 'chatgpt.com', first_landing_path: '/bento-alternative' }),
      ]);
      await renderPage();

      const cell = screen.getByText('/bento-alternative').closest('td')!;
      expect(cell).toHaveTextContent('ChatGPT');
      expect(cell).not.toHaveTextContent('Campaign');
    });
  });
});
