import { describe, it, expect, vi, beforeEach } from 'vitest';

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

import {
  compareMetric,
  getAdminAcquisition,
  getAdminPulse,
  getAdminReach,
  getAdminRecentSignups,
  getAdminSignupTrend,
  parseAdminPeriod,
  summarizeChannels,
  summarizeLandingPages,
} from './metrics';
import {
  getAdminAttribution,
  getAdminEmbedHosts,
  getAdminPeriodSummary,
  getAdminRecentUsers,
  getAdminSignupSeries,
  getAdminTopShelves,
  getAdminViewSeries,
} from '@/lib/db/queries';
import type { AdminAttributionRow, AdminPeriodSummary, AdminRecentUser } from '@/lib/types/shelf';

function createMockRow(overrides: Partial<AdminAttributionRow> = {}): AdminAttributionRow {
  return { tracked: true, first_referrer: null, utm_source: null, first_landing_path: null, count: 1, ...overrides };
}

function createMockSummary(overrides: Partial<AdminPeriodSummary> = {}): AdminPeriodSummary {
  return {
    total_users: 40,
    activated_users: 10,
    signups: 8,
    previous_signups: 4,
    activated_signups: 2,
    active_users: 12,
    shelf_views: 90,
    previous_shelf_views: 120,
    ...overrides,
  };
}

describe('admin metrics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('parseAdminPeriod', () => {
    it('accepts the known periods', () => {
      expect(parseAdminPeriod('7d')).toBe('7d');
      expect(parseAdminPeriod('90d')).toBe('90d');
      expect(parseAdminPeriod(['7d', '90d'])).toBe('7d');
    });

    it('falls back to 30 days for anything else', () => {
      expect(parseAdminPeriod(undefined)).toBe('30d');
      expect(parseAdminPeriod('365d')).toBe('30d');
      expect(parseAdminPeriod('constructor')).toBe('30d');
    });
  });

  describe('compareMetric', () => {
    it('gives the relative change', () => {
      expect(compareMetric(15, 10)).toEqual({ current: 15, previous: 10, change: 0.5 });
      expect(compareMetric(5, 10).change).toBe(-0.5);
    });

    it('has no rate when the previous value is zero', () => {
      expect(compareMetric(3, 0).change).toBeNull();
    });
  });

  describe('summarizeChannels', () => {
    it('merges rows into channels with their share, largest first', () => {
      const channels = summarizeChannels([
        createMockRow({ first_referrer: 'https://www.google.com', count: 5 }),
        createMockRow({ first_referrer: 'https://www.google.co.uk', count: 3 }),
        createMockRow({ count: 2 }),
      ]);

      expect(channels).toEqual([
        { channel: 'Google', count: 8, share: 0.8 },
        { channel: 'Direct', count: 2, share: 0.2 },
      ]);
    });

    it('returns nothing for no rows', () => {
      expect(summarizeChannels([])).toEqual([]);
    });
  });

  describe('summarizeLandingPages', () => {
    it('totals tracked landing pages and names the top channel', () => {
      const pages = summarizeLandingPages([
        createMockRow({ utm_source: 'chatgpt.com', first_landing_path: '/a', count: 3 }),
        createMockRow({ first_referrer: 'https://www.google.com', first_landing_path: '/a', count: 1 }),
        createMockRow({ tracked: false, first_landing_path: '/b', count: 9 }),
        createMockRow({ count: 4 }),
      ]);

      expect(pages).toEqual([{ path: '/a', count: 4, top_channel: 'ChatGPT' }]);
    });
  });

  describe('getAdminPulse', () => {
    it('queries the period and compares it with the one before', async () => {
      vi.mocked(getAdminPeriodSummary).mockResolvedValue(createMockSummary());

      const pulse = await getAdminPulse('7d');

      expect(getAdminPeriodSummary).toHaveBeenCalledWith(7);
      expect(pulse).toEqual({
        period: '7d',
        total_users: 40,
        activated_users: 10,
        signups: { current: 8, previous: 4, change: 1 },
        active_users: 12,
        activation: { activated: 2, signups: 8, rate: 0.25 },
        shelf_views: { current: 90, previous: 120, change: -0.25 },
      });
    });

    it('has no activation rate without signups', async () => {
      vi.mocked(getAdminPeriodSummary).mockResolvedValue(
        createMockSummary({ signups: 0, activated_signups: 0 })
      );

      expect((await getAdminPulse('30d')).activation.rate).toBeNull();
    });
  });

  describe('windows', () => {
    it('groups 7 days by day and longer periods by week', async () => {
      vi.mocked(getAdminSignupSeries).mockResolvedValue([]);

      expect((await getAdminSignupTrend('7d')).bucket).toBe('day');
      expect(getAdminSignupSeries).toHaveBeenLastCalledWith(7, 'day');
      expect((await getAdminSignupTrend('90d')).bucket).toBe('week');
      expect(getAdminSignupSeries).toHaveBeenLastCalledWith(90, 'week');
    });

    it('uses the same window for every reach query', async () => {
      vi.mocked(getAdminViewSeries).mockResolvedValue([]);
      vi.mocked(getAdminTopShelves).mockResolvedValue([]);
      vi.mocked(getAdminEmbedHosts).mockResolvedValue([]);

      await getAdminReach('90d');

      expect(getAdminViewSeries).toHaveBeenCalledWith(90, 'week');
      expect(getAdminTopShelves).toHaveBeenCalledWith(90, 10);
      expect(getAdminEmbedHosts).toHaveBeenCalledWith(90, 10);
    });

    it('totals acquisition signups over the period', async () => {
      vi.mocked(getAdminAttribution).mockResolvedValue([createMockRow({ count: 2 }), createMockRow({ count: 5 })]);

      const acquisition = await getAdminAcquisition('30d');

      expect(getAdminAttribution).toHaveBeenCalledWith(30);
      expect(acquisition.signups).toBe(7);
    });
  });

  describe('getAdminRecentSignups', () => {
    it('adds the classified channel to each user', async () => {
      vi.mocked(getAdminRecentUsers).mockResolvedValue([
        { tracked: false, first_referrer: null, utm_source: null } as AdminRecentUser,
      ]);

      const [user] = await getAdminRecentSignups(5);

      expect(getAdminRecentUsers).toHaveBeenCalledWith(5);
      expect(user.channel).toBe('Before tracking');
    });
  });
});
