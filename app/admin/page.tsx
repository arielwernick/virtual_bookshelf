import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DeleteAccount } from '@/components/admin/DeleteAccount';
import { getAdminUser } from '@/lib/utils/admin';
import {
  ACTIVATION_ITEM_THRESHOLD,
  ADMIN_PERIODS,
  getAdminDashboard,
  parseAdminPeriod,
} from '@/lib/admin/metrics';
import type { AdminPeriod, MetricComparison } from '@/lib/types/shelf';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

function formatDate(value: Date | string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatBucket(value: Date | string): string {
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function percent(fraction: number | null): string {
  return fraction === null ? '—' : `${Math.round(fraction * 100)}%`;
}

function StatTile({ label, value, hint }: { label: string; value: string | number; hint?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-4">
      <div className="text-sm text-gray-500 dark:text-gray-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</div>}
    </div>
  );
}

/** "▲ 25% vs previous 30 days", or the previous value when there is no rate. */
function Change({ metric, days }: { metric: MetricComparison; days: number }) {
  if (metric.change === null) {
    return <span>{metric.previous} in the previous {days} days</span>;
  }
  const rounded = Math.round(metric.change * 100);
  const tone =
    rounded > 0
      ? 'text-emerald-700 dark:text-emerald-400'
      : rounded < 0
        ? 'text-red-700 dark:text-red-400'
        : '';
  const arrow = rounded > 0 ? '▲' : rounded < 0 ? '▼' : '';
  return (
    <span>
      <span className={tone}>
        {arrow} {Math.abs(rounded)}%
      </span>{' '}
      vs previous {days} days
    </span>
  );
}

function PeriodPicker({ current }: { current: AdminPeriod }) {
  return (
    <nav aria-label="Period" className="inline-flex rounded-lg border border-gray-200 dark:border-gray-800 p-0.5 text-sm">
      {(Object.keys(ADMIN_PERIODS) as AdminPeriod[]).map((period) => (
        <Link
          key={period}
          href={`/admin?period=${period}`}
          aria-current={period === current ? 'page' : undefined}
          className={
            period === current
              ? 'rounded-md bg-gray-900 px-3 py-1 text-white dark:bg-gray-100 dark:text-gray-900'
              : 'rounded-md px-3 py-1 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
          }
        >
          {period}
        </Link>
      ))}
    </nav>
  );
}

interface AdminPageProps {
  searchParams: Promise<{ period?: string | string[] }>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const admin = await getAdminUser();
  if (!admin) notFound();

  const period = parseAdminPeriod((await searchParams).period);
  const { days, label } = ADMIN_PERIODS[period];
  const { pulse, signups, acquisition, reach, recent_users: recentUsers } = await getAdminDashboard(period);

  const signupTotal = signups.trend.reduce((sum, b) => sum + b.email + b.google, 0);
  const viewTotal = reach.trend.reduce((sum, b) => sum + b.shelf + b.embed, 0);
  const maxSignups = Math.max(1, ...signups.trend.map((b) => b.email + b.google));
  const maxViews = Math.max(1, ...reach.trend.map((b) => b.shelf + b.embed));

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Admin</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {label}: signups, acquisition, activation, and shelf views.
          </p>
        </div>
        <PeriodPicker current={period} />
      </header>

      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatTile
          label="Total users"
          value={pulse.total_users}
          hint={`${pulse.activated_users} activated all time`}
        />
        <StatTile label="Signups" value={pulse.signups.current} hint={<Change metric={pulse.signups} days={days} />} />
        <StatTile label="Active users" value={pulse.active_users} hint={`Seen in the last ${days} days`} />
        <StatTile
          label="Activation"
          value={percent(pulse.activation.rate)}
          hint={`${pulse.activation.activated} of ${pulse.activation.signups} signups have a ${ACTIVATION_ITEM_THRESHOLD}+ item shelf`}
        />
        <StatTile
          label="Shelf views"
          value={pulse.shelf_views.current}
          hint={<Change metric={pulse.shelf_views} days={days} />}
        />
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="text-lg font-semibold mb-3">Signups per {signups.bucket}</h2>
          {signupTotal === 0 ? (
            <p className="text-sm text-gray-500">No signups in the last {days} days.</p>
          ) : (
            <div className="space-y-1.5">
              {signups.trend.map((b) => {
                const total = b.email + b.google;
                return (
                  <div key={String(b.bucket_start)} className="flex items-center gap-3 text-sm">
                    <div className="w-20 shrink-0 text-gray-500 dark:text-gray-400">{formatBucket(b.bucket_start)}</div>
                    <div className="flex-1 flex h-4 rounded overflow-hidden bg-gray-100 dark:bg-gray-900">
                      <div
                        className="bg-blue-500"
                        style={{ width: `${(b.google / maxSignups) * 100}%` }}
                        title={`Google: ${b.google}`}
                      />
                      <div
                        className="bg-emerald-500"
                        style={{ width: `${(b.email / maxSignups) * 100}%` }}
                        title={`Email: ${b.email}`}
                      />
                    </div>
                    <div className="w-8 text-right tabular-nums">{total}</div>
                  </div>
                );
              })}
              <div className="flex gap-4 pt-2 text-xs text-gray-500 dark:text-gray-400">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-blue-500" /> Google
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Email
                </span>
              </div>
            </div>
          )}
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-3">Where signups came from</h2>
          {acquisition.channels.length === 0 ? (
            <p className="text-sm text-gray-500">No signups in the last {days} days.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {acquisition.channels.map((c) => (
                  <tr key={c.channel} className="border-b border-gray-100 dark:border-gray-900">
                    <td className="py-1.5">{c.channel}</td>
                    <td className="py-1.5 text-right tabular-nums">{c.count}</td>
                    <td className="py-1.5 w-14 text-right tabular-nums text-gray-500 dark:text-gray-400">
                      {percent(c.share)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <h3 className="text-sm font-semibold mt-6 mb-2">First page they landed on</h3>
          {acquisition.landing_pages.length === 0 ? (
            <p className="text-sm text-gray-500">
              No landing pages recorded yet. They are recorded for signups from now on.
            </p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {acquisition.landing_pages.map((page) => (
                  <tr key={page.path} className="border-b border-gray-100 dark:border-gray-900">
                    <td className="py-1.5 font-mono text-xs break-all">{page.path}</td>
                    <td className="py-1.5 px-2 text-gray-500 dark:text-gray-400">{page.top_channel}</td>
                    <td className="py-1.5 text-right tabular-nums">{page.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="text-lg font-semibold mb-3">Shelf views per {reach.bucket}</h2>
          {viewTotal === 0 ? (
            <p className="text-sm text-gray-500">No shelf views in the last {days} days.</p>
          ) : (
            <div className="space-y-1.5">
              {reach.trend.map((b) => {
                const total = b.shelf + b.embed;
                return (
                  <div key={String(b.bucket_start)} className="flex items-center gap-3 text-sm">
                    <div className="w-20 shrink-0 text-gray-500 dark:text-gray-400">{formatBucket(b.bucket_start)}</div>
                    <div className="flex-1 flex h-4 rounded overflow-hidden bg-gray-100 dark:bg-gray-900">
                      <div
                        className="bg-violet-500"
                        style={{ width: `${(b.shelf / maxViews) * 100}%` }}
                        title={`Shelf page: ${b.shelf}`}
                      />
                      <div
                        className="bg-amber-500"
                        style={{ width: `${(b.embed / maxViews) * 100}%` }}
                        title={`Embed: ${b.embed}`}
                      />
                    </div>
                    <div className="w-12 text-right tabular-nums">{total}</div>
                  </div>
                );
              })}
              <div className="flex gap-4 pt-2 text-xs text-gray-500 dark:text-gray-400">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-violet-500" /> Shelf page
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-500" /> Embed
                </span>
              </div>
            </div>
          )}
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-3">Top embedding sites</h2>
          {reach.embed_hosts.length === 0 ? (
            <p className="text-sm text-gray-500">No embed views in the last {days} days.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-gray-500 dark:text-gray-400">
                <tr className="border-b border-gray-200 dark:border-gray-800">
                  <th className="py-2 pr-4 font-medium">Site</th>
                  <th className="py-2 pr-4 font-medium text-right">Shelves</th>
                  <th className="py-2 font-medium text-right">Views</th>
                </tr>
              </thead>
              <tbody>
                {reach.embed_hosts.map((h) => (
                  <tr key={h.embed_host} className="border-b border-gray-100 dark:border-gray-900">
                    <td className="py-1.5 pr-4 break-all">{h.embed_host}</td>
                    <td className="py-1.5 pr-4 text-right tabular-nums">{h.shelf_count}</td>
                    <td className="py-1.5 text-right tabular-nums">{h.views}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section>
        <h2 className="text-lg font-semibold mb-3">Top shelves</h2>
        {reach.top_shelves.length === 0 ? (
          <p className="text-sm text-gray-500">No shelf views in the last {days} days.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-500 dark:text-gray-400">
                <tr className="border-b border-gray-200 dark:border-gray-800">
                  <th className="py-2 pr-4 font-medium">Shelf</th>
                  <th className="py-2 pr-4 font-medium">Owner</th>
                  <th className="py-2 pr-4 font-medium text-right">Page</th>
                  <th className="py-2 pr-4 font-medium text-right">Embed</th>
                  <th className="py-2 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {reach.top_shelves.map((s) => (
                  <tr key={s.shelf_id} className="border-b border-gray-100 dark:border-gray-900">
                    <td className="py-2 pr-4">
                      {s.is_public ? (
                        <a
                          href={`/s/${s.share_token}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {s.name}
                        </a>
                      ) : (
                        <span>
                          {s.name} <span className="text-xs text-gray-500 dark:text-gray-400">(now private)</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-4">{s.owner_username || '—'}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{s.shelf_views}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{s.embed_views}</td>
                    <td className="py-2 text-right tabular-nums font-medium">{s.views}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Recent users</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500 dark:text-gray-400">
              <tr className="border-b border-gray-200 dark:border-gray-800">
                <th className="py-2 pr-4 font-medium">User</th>
                <th className="py-2 pr-4 font-medium">Joined</th>
                <th className="py-2 pr-4 font-medium">Via</th>
                <th className="py-2 pr-4 font-medium">Source</th>
                <th className="py-2 pr-4 font-medium text-right">Shelves</th>
                <th className="py-2 pr-4 font-medium text-right">Items</th>
                <th className="py-2 pr-4 font-medium">Last seen</th>
                <th className="py-2 font-medium">Shelf</th>
              </tr>
            </thead>
            <tbody>
              {recentUsers.map((u) => (
                <tr key={u.id} className="border-b border-gray-100 dark:border-gray-900 align-top">
                  <td className="py-2 pr-4">
                    <div className="font-medium">
                      {u.username || '—'}
                      {u.activated && (
                        <span className="ml-2 rounded bg-emerald-100 dark:bg-emerald-900/40 px-1.5 py-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                          activated
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">{u.email}</div>
                  </td>
                  <td className="py-2 pr-4 whitespace-nowrap">{formatDate(u.created_at)}</td>
                  <td className="py-2 pr-4 capitalize">{u.signup_method}</td>
                  <td className="py-2 pr-4">
                    {u.channel}
                    {u.first_landing_path && (
                      <div className="font-mono text-xs text-gray-500 dark:text-gray-400 break-all">
                        {u.first_landing_path}
                      </div>
                    )}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">{u.shelf_count}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{u.item_count}</td>
                  <td className="py-2 pr-4 whitespace-nowrap">{formatDate(u.last_seen_at)}</td>
                  <td className="py-2">
                    {u.public_share_token ? (
                      <a
                        href={`/s/${u.public_share_token}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        View
                      </a>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <DeleteAccount />
    </main>
  );
}
