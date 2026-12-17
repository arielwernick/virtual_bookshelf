// TypeScript types for Virtual Bookshelf

export interface User {
  id: string;
  username: string | null;
  email: string;
  password_hash: string | null;
  google_id: string | null;
  share_token: string;
  description: string | null;
  title: string | null;
  signup_source: SignupSource | null;
  first_referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  last_seen_at: Date | null;
  welcome_sent_at: Date | null;
  marketing_opt_out: boolean;
  created_at: Date;
  updated_at: Date;
}

export type SignupSource = 'email' | 'google';

/** First-touch attribution captured before signup and stored on the user. */
export interface SignupAttribution {
  firstReferrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  /** First page of the visit, secrets redacted (lib/utils/attribution.ts). */
  landingPath?: string | null;
}

export interface Shelf {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  share_token: string;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
}

export type ItemType = 'book' | 'podcast' | 'music' | 'podcast_episode' | 'video' | 'link';

/** Visual layout mode for viewing or embedding a shelf. */
export type ShelfViewMode = 'covers' | 'spines';

/** Aesthetic theme for the 3D Spine Bookshelf view. */
export type BookcaseStyle = 'oak' | 'dark-academia' | 'twilight' | 'studio';

export interface Item {
  id: string;
  shelf_id: string;
  user_id: string | null;
  type: ItemType;
  title: string;
  creator: string;
  image_url: string | null;
  external_url: string | null;
  notes: string | null;
  rating: number | null;
  order_index: number;
  /** Catalogue the identifier comes from, e.g. 'google_books' (issue #288). */
  source?: string | null;
  /** The item's id in that catalogue. See lib/utils/itemIdentity.ts. */
  source_id?: string | null;
  created_at: Date;
  updated_at: Date;
}

// Shelf with associated items (for optimized queries)
export interface ShelfWithItems {
  shelf: Shelf;
  items: Item[];
}

// Minimal item fields needed to render a shelf preview (dashboard library view)
export interface ShelfPreviewItem {
  id: string;
  type: ItemType;
  title: string;
  creator: string;
  image_url: string | null;
}

// Shelf plus total item count and leading items, for the dashboard library view
export interface DashboardShelf extends Shelf {
  item_count: number;
  preview_items: ShelfPreviewItem[];
  /** Absent when the shelf has never been viewed, or stats could not be loaded. */
  views?: ShelfViewSummary;
}

// How often a shelf was seen, shown to its owner on the dashboard (issue #68).
// Counts only: nothing is known about who viewed.
export interface ShelfViewSummary {
  /** Views of the shelf page and its embeds in the last 7 days. */
  views_7d: number;
  /** All recorded views. Counting began on Nov 5, 2026. */
  views_total: number;
  /** The site that showed the embed most in the last 30 days, if any. */
  top_embed_host: string | null;
  /** Embed views on that site in the last 30 days. */
  top_embed_host_views: number;
}

// Public-facing shelf data (without sensitive user info)
export interface ShelfData {
  username: string | null;
  description: string | null;
  title: string | null;
  items: Item[];
  created_at: Date;
}

// For creating new items
export interface CreateItemData {
  type: ItemType;
  title: string;
  creator: string;
  image_url?: string;
  external_url?: string;
  notes?: string;
  rating?: number;
  order_index?: number;
}

// For updating existing items (null clears a nullable column)
export interface UpdateItemData {
  title?: string;
  creator?: string;
  image_url?: string;
  external_url?: string;
  notes?: string | null;
  rating?: number | null;
  order_index?: number;
}

// Episode-related types
export interface EpisodeSearchResult {
  id: string;
  title: string;
  description: string;
  duration_ms: number;
  release_date: string;
  imageUrl: string;
  externalUrl: string;
  showName: string;
}

// API response types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// OAuth authorization server types (MCP connector)
export interface OAuthClient {
  id: string;
  client_id: string;
  client_name: string;
  redirect_uris: string[];
  created_at: Date;
}

export interface OAuthAuthorizationCode {
  id: string;
  code_hash: string;
  client_id: string;
  user_id: string;
  redirect_uri: string;
  code_challenge: string;
  scope: string;
  expires_at: Date;
  created_at: Date;
}

export interface OAuthAccessToken {
  id: string;
  token_hash: string;
  client_id: string;
  user_id: string;
  scope: string;
  expires_at: Date;
  created_at: Date;
  last_used_at: Date | null;
}

// Admin dashboard types
/** A time window the admin dashboard and admin tools report on. */
export type AdminPeriod = '7d' | '30d' | '90d';

/** How a trend over a period is grouped. */
export type AdminTrendBucket = 'day' | 'week';

/** Raw headline counts for one period and the period before it. */
export interface AdminPeriodSummary {
  total_users: number;
  /** All-time users with a shelf of ACTIVATION_ITEM_THRESHOLD+ items */
  activated_users: number;
  signups: number;
  previous_signups: number;
  /** Signups in the period who have since activated */
  activated_signups: number;
  /** Users last seen in the period */
  active_users: number;
  shelf_views: number;
  previous_shelf_views: number;
}

export interface AdminSignupBucket {
  bucket_start: Date;
  email: number;
  google: number;
}

export interface AdminAttributionRow {
  tracked: boolean;
  first_referrer: string | null;
  utm_source: string | null;
  /** NULL before migration 008, and for signups before landing pages were recorded */
  first_landing_path: string | null;
  count: number;
}

export interface AdminRecentUser {
  id: string;
  username: string | null;
  email: string;
  signup_method: SignupSource;
  /** False for users created before attribution tracking existed. */
  tracked: boolean;
  first_referrer: string | null;
  utm_source: string | null;
  first_landing_path: string | null;
  created_at: Date;
  last_seen_at: Date | null;
  shelf_count: number;
  item_count: number;
  activated: boolean;
  public_share_token: string | null;
}

// Shelf view tracking (issue #248)
export type ViewSurface = 'shelf' | 'embed';

export interface AdminViewBucket {
  bucket_start: Date;
  shelf: number;
  embed: number;
}

export interface AdminTopShelf {
  shelf_id: string;
  name: string;
  share_token: string;
  is_public: boolean;
  owner_username: string | null;
  shelf_views: number;
  embed_views: number;
  views: number;
}

export interface AdminEmbedHost {
  embed_host: string;
  shelf_count: number;
  views: number;
}

/** A number for a period next to the same number for the period before. */
export interface MetricComparison {
  current: number;
  previous: number;
  /** Relative change, 0.25 for +25%. Null when the previous value is 0. */
  change: number | null;
}

/** Headline numbers for the admin dashboard and admin tools. */
export interface AdminPulse {
  period: AdminPeriod;
  total_users: number;
  activated_users: number;
  signups: MetricComparison;
  active_users: number;
  /** Signups in the period who have activated, out of all signups in it */
  activation: { activated: number; signups: number; rate: number | null };
  shelf_views: MetricComparison;
}

export interface AdminChannelCount {
  channel: string;
  count: number;
  /** Share of all signups in the period, 0 to 1 */
  share: number;
}

export interface AdminLandingPage {
  path: string;
  count: number;
  /** The channel that sent most signups to this page */
  top_channel: string;
}

export interface AdminAcquisition {
  period: AdminPeriod;
  signups: number;
  channels: AdminChannelCount[];
  /** Tracked signups only; older signups have no landing page */
  landing_pages: AdminLandingPage[];
}

export interface AdminReach {
  period: AdminPeriod;
  bucket: AdminTrendBucket;
  trend: AdminViewBucket[];
  top_shelves: AdminTopShelf[];
  embed_hosts: AdminEmbedHost[];
}

export interface AdminSignupTrend {
  period: AdminPeriod;
  bucket: AdminTrendBucket;
  trend: AdminSignupBucket[];
}

/** A recent signup with its attribution already classified into a channel. */
export interface AdminRecentSignup extends AdminRecentUser {
  channel: string;
}

export interface AdminDashboard {
  pulse: AdminPulse;
  signups: AdminSignupTrend;
  acquisition: AdminAcquisition;
  reach: AdminReach;
  recent_users: AdminRecentSignup[];
}

/** A guide under /guides, loaded from a Markdown file in content/guides. */
export interface Guide {
  slug: string;
  /** The question the guide answers: the page's H1 and title */
  question: string;
  description: string;
  /** Short direct answer shown at the top of the page */
  answer: string;
  updated: Date;
  /** The live shelf embedded in the guide */
  shelf: { token: string; label: string };
  /** Optional silent looping UI clip shown above the steps */
  demoVideo?: { src: string; poster?: string; caption?: string; ariaLabel?: string };
  faq: { q: string; a: string }[];
  /** The steps, as Markdown */
  body: string;
}
