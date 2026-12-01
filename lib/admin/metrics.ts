/**
 * Admin metrics: the one place that turns admin queries into numbers.
 *
 * The /admin page and the admin MCP tools both read from here, so they
 * always agree. Every function takes a period ('7d' | '30d' | '90d') and
 * reports on that window only. Server-only: it queries the database.
 */
import {
  ACTIVATION_ITEM_THRESHOLD,
  getAdminAttribution,
  getAdminEmbedHosts,
  getAdminPeriodSummary,
  getAdminRecentUsers,
  getAdminSignupSeries,
  getAdminTopShelves,
  getAdminViewSeries,
} from '@/lib/db/queries';
import { classifyAttribution } from '@/lib/utils/attribution';
import type {
  AdminAcquisition,
  AdminAttributionRow,
  AdminChannelCount,
  AdminDashboard,
  AdminLandingPage,
  AdminPeriod,
  AdminPulse,
  AdminReach,
  AdminRecentSignup,
  AdminSignupTrend,
  AdminTrendBucket,
  MetricComparison,
} from '@/lib/types/shelf';

export { ACTIVATION_ITEM_THRESHOLD };

export const ADMIN_PERIODS: Record<AdminPeriod, { days: number; bucket: AdminTrendBucket; label: string }> = {
  '7d': { days: 7, bucket: 'day', label: 'Last 7 days' },
  '30d': { days: 30, bucket: 'week', label: 'Last 30 days' },
  '90d': { days: 90, bucket: 'week', label: 'Last 90 days' },
};

export const DEFAULT_ADMIN_PERIOD: AdminPeriod = '30d';

const TOP_LIST_LIMIT = 10;
const RECENT_USERS_LIMIT = 50;

/** Read a period from a query string value, falling back to the default. */
export function parseAdminPeriod(value: unknown): AdminPeriod {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' && Object.hasOwn(ADMIN_PERIODS, raw) ? (raw as AdminPeriod) : DEFAULT_ADMIN_PERIOD;
}

export function compareMetric(current: number, previous: number): MetricComparison {
  return { current, previous, change: previous > 0 ? (current - previous) / previous : null };
}

/** Group attribution rows into channels, largest first. */
export function summarizeChannels(rows: AdminAttributionRow[]): AdminChannelCount[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const channel = classifyAttribution(row.first_referrer, row.utm_source, row.tracked);
    totals.set(channel, (totals.get(channel) || 0) + row.count);
  }
  const total = [...totals.values()].reduce((sum, count) => sum + count, 0);
  return [...totals.entries()]
    .map(([channel, count]) => ({ channel, count, share: total ? count / total : 0 }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Where tracked signups first landed, with the channel that sent most of
 * them there. Signups from before landing pages were recorded are left out.
 */
export function summarizeLandingPages(rows: AdminAttributionRow[]): AdminLandingPage[] {
  const pages = new Map<string, { count: number; channels: Map<string, number> }>();
  for (const row of rows) {
    if (!row.tracked || !row.first_landing_path) continue;
    const page = pages.get(row.first_landing_path) ?? { count: 0, channels: new Map() };
    const channel = classifyAttribution(row.first_referrer, row.utm_source, row.tracked);
    page.count += row.count;
    page.channels.set(channel, (page.channels.get(channel) || 0) + row.count);
    pages.set(row.first_landing_path, page);
  }
  return [...pages.entries()]
    .map(([path, { count, channels }]) => ({
      path,
      count,
      top_channel: [...channels.entries()].sort((a, b) => b[1] - a[1])[0][0],
    }))
    .sort((a, b) => b.count - a.count);
}

export async function getAdminPulse(period: AdminPeriod): Promise<AdminPulse> {
  const summary = await getAdminPeriodSummary(ADMIN_PERIODS[period].days);
  return {
    period,
    total_users: summary.total_users,
    activated_users: summary.activated_users,
    signups: compareMetric(summary.signups, summary.previous_signups),
    active_users: summary.active_users,
    activation: {
      activated: summary.activated_signups,
      signups: summary.signups,
      rate: summary.signups ? summary.activated_signups / summary.signups : null,
    },
    shelf_views: compareMetric(summary.shelf_views, summary.previous_shelf_views),
  };
}

export async function getAdminSignupTrend(period: AdminPeriod): Promise<AdminSignupTrend> {
  const { days, bucket } = ADMIN_PERIODS[period];
  return { period, bucket, trend: await getAdminSignupSeries(days, bucket) };
}

export async function getAdminAcquisition(period: AdminPeriod): Promise<AdminAcquisition> {
  const rows = await getAdminAttribution(ADMIN_PERIODS[period].days);
  return {
    period,
    signups: rows.reduce((sum, row) => sum + row.count, 0),
    channels: summarizeChannels(rows),
    landing_pages: summarizeLandingPages(rows),
  };
}

export async function getAdminReach(period: AdminPeriod, limit: number = TOP_LIST_LIMIT): Promise<AdminReach> {
  const { days, bucket } = ADMIN_PERIODS[period];
  const [trend, topShelves, embedHosts] = await Promise.all([
    getAdminViewSeries(days, bucket),
    getAdminTopShelves(days, limit),
    getAdminEmbedHosts(days, limit),
  ]);
  return { period, bucket, trend, top_shelves: topShelves, embed_hosts: embedHosts };
}

export async function getAdminRecentSignups(limit: number = RECENT_USERS_LIMIT): Promise<AdminRecentSignup[]> {
  const users = await getAdminRecentUsers(limit);
  return users.map((user) => ({
    ...user,
    channel: classifyAttribution(user.first_referrer, user.utm_source, user.tracked),
  }));
}

/** Everything the /admin page shows, for one period. */
export async function getAdminDashboard(period: AdminPeriod): Promise<AdminDashboard> {
  const [pulse, signups, acquisition, reach, recentUsers] = await Promise.all([
    getAdminPulse(period),
    getAdminSignupTrend(period),
    getAdminAcquisition(period),
    getAdminReach(period),
    getAdminRecentSignups(),
  ]);
  return { pulse, signups, acquisition, reach, recent_users: recentUsers };
}
