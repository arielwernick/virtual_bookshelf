import { expect, type APIRequestContext } from '@playwright/test';
import path from 'node:path';

/**
 * Authentication + seeding helpers for the authenticated Playwright projects.
 *
 * The flow is API-driven (no clicking through forms): sign the test user up,
 * fall back to logging in if they already exist, then ensure they own one
 * seeded shelf with a few items so the authenticated UI isn't empty.
 *
 * Credentials are overridable via env so the same suite can target a shared
 * staging account instead of creating one locally.
 */

export type TestUser = { username: string; email: string; password: string };

export const TEST_USER: TestUser = {
  username: process.env.E2E_USERNAME ?? 'e2e-agent',
  email: process.env.E2E_EMAIL ?? 'e2e-agent@example.test',
  password: process.env.E2E_PASSWORD ?? 'e2e-agent-pw',
};

/**
 * A second account, for flows that switch from one user to another (the
 * connector consent page's "Not you?", issue #334). Derived from TEST_USER so
 * one set of env overrides covers both.
 */
export const SECOND_TEST_USER: TestUser = {
  username: `${TEST_USER.username}-b`,
  email: TEST_USER.email.replace('@', '-b@'),
  password: `${TEST_USER.password}-b`,
};

/** Persisted browser auth state, consumed by the `authenticated` project. */
export const STORAGE_STATE = path.join(__dirname, '..', '.auth', 'user.json');
/** Seed metadata (e.g. the seeded shelf id) shared with the auth specs. */
export const SEED_STATE = path.join(__dirname, '..', '.auth', 'seed.json');

export const SEEDED_SHELF_NAME = 'Agent Demo Shelf';

const SEED_ITEMS = [
  { type: 'book', title: 'The Pragmatic Programmer', creator: 'Hunt & Thomas', rating: 5 },
  { type: 'podcast', title: 'Lenny\'s Podcast', creator: 'Lenny Rachitsky' },
  { type: 'video', title: 'Inside the Spec', creator: 'Playwright', external_url: 'https://playwright.dev' },
] as const;

export type SeedState = { shelfId: string; shareToken: string | null };

/**
 * Ensure the test user exists and is authenticated on `request`.
 * Idempotent: log in first, sign up if the account doesn't exist yet.
 * Better Auth checks the Origin header, so it is sent explicitly.
 */
export async function authenticate(
  request: APIRequestContext,
  baseURL?: string,
  user: TestUser = TEST_USER
): Promise<void> {
  const headers = baseURL ? { Origin: new URL(baseURL).origin } : undefined;

  // Sign-in is rate limited (5 a minute per IP). CI signs in several times in a
  // row, so a 429 means "wait", never "this user doesn't exist": signing up
  // then would fail with "Username is already taken" and hide the real cause.
  for (let attempt = 0; ; attempt++) {
    const login = await request.post('/api/auth/sign-in/username', {
      data: { username: user.username, password: user.password },
      headers,
    });
    if (login.ok()) return;
    if (login.status() !== 429) break;
    expect(attempt, 'Sign-in still rate limited after waiting').toBeLessThan(2);
    const retryAfter = Number(login.headers()['retry-after']) || 30;
    await new Promise((resolve) => setTimeout(resolve, Math.min(retryAfter, 65) * 1000));
  }

  const signup = await request.post('/api/auth/sign-up/email', {
    data: { ...user, name: '' },
    headers,
  });
  expect(signup.ok(), `Signup failed: ${signup.status()} ${await signup.text()}`).toBeTruthy();
}

/**
 * Ensure the authenticated user owns a seeded shelf with items.
 * Reuses an existing seeded shelf if present so reruns don't pile up data.
 */
export async function ensureSeededShelf(
  request: APIRequestContext,
  shelfName: string = SEEDED_SHELF_NAME
): Promise<SeedState> {
  const dashboardRes = await request.get('/api/shelf/dashboard');
  expect(dashboardRes.ok(), 'Could not load dashboard for seeding').toBeTruthy();
  const dashboard = await dashboardRes.json();

  const existing = (dashboard.data?.shelves ?? []).find(
    (s: { name: string }) => s.name === shelfName,
  );
  if (existing) {
    return { shelfId: existing.id, shareToken: existing.share_token ?? null };
  }

  const createRes = await request.post('/api/shelf/create', {
    data: { name: shelfName, description: 'Seeded for agent UI exploration.' },
  });
  expect(createRes.ok(), `Shelf create failed: ${await createRes.text()}`).toBeTruthy();
  const shelf = (await createRes.json()).data;

  for (const item of SEED_ITEMS) {
    const res = await request.post('/api/items', { data: { shelf_id: shelf.id, ...item } });
    expect(res.ok(), `Item create failed: ${await res.text()}`).toBeTruthy();
  }

  return { shelfId: shelf.id, shareToken: shelf.share_token ?? null };
}
