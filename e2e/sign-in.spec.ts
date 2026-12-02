import { test, expect, type Page } from '@playwright/test';
import { config } from 'dotenv';
import { neon } from '@neondatabase/serverless';
import { assertNotProduction } from '../lib/db/prodGuard';

/**
 * Every way into an account, through the real pages (issue #269):
 * email sign-up, sign-in by email and by username, Google (up to the hand-off
 * to Google), and password reset. The connector sign-in is covered by
 * oauth-switch.auth.spec.ts.
 *
 * Each run signs up a fresh user, so it never depends on earlier runs. Run it
 * against a local dev server or a preview, never production: both use the
 * Neon dev database.
 *
 * The reset link arrives by email, which a test can't open. Against a local
 * dev server the test reads the reset token from the dev database instead and
 * follows the link end to end. Against a preview it checks everything up to
 * the email, plus the expired-link page.
 */

const RUN = Date.now().toString(36);
const USER = {
  username: `e2e-signin-${RUN}`,
  email: `e2e-signin-${RUN}@example.test`,
  password: `first-pw-${RUN}`,
  newPassword: `second-pw-${RUN}`,
};

test.describe.configure({ mode: 'serial' });

/** Set when the dev server is local and its database is known not to be production. */
let devDatabaseUrl: string | undefined;

test.beforeAll(({ baseURL }) => {
  const isLocal = !baseURL || /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(baseURL);
  if (isLocal) config({ path: ['.env.local', '.env'], quiet: true });
  assertNotProduction(
    { siteUrl: baseURL, databaseUrl: isLocal ? process.env.DATABASE_URL : undefined },
    { action: 'e2e sign-in tests', allowVar: 'E2E_ALLOW_PROD' }
  );
  if (isLocal) devDatabaseUrl = process.env.DATABASE_URL;
});

async function signIn(page: Page, login: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(login);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: /^sign in$/i }).click();
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Sign In', exact: true })).toBeVisible();
}

test('signs up with email and lands on the dashboard', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel('Username').fill(USER.username);
  await page.getByLabel('Email').fill(USER.email);
  await page.locator('#password').fill(USER.password);
  await page.locator('#confirmPassword').fill(USER.password);
  await page.getByRole('button', { name: /create account/i }).click();

  await expect(page).toHaveURL(/\/dashboard/);
  await signOut(page);
});

test('signs in with the email address', async ({ page }) => {
  await signIn(page, USER.email, USER.password);
  await expect(page).toHaveURL(/\/dashboard/);
  await signOut(page);
});

test('signs in with the username, in any case', async ({ page }) => {
  await signIn(page, USER.username.toUpperCase(), USER.password);
  await expect(page).toHaveURL(/\/dashboard/);
  await signOut(page);
});

test('turns away a wrong password', async ({ page }) => {
  await signIn(page, USER.username, 'not-the-password');
  await expect(page.getByText(/invalid/i)).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('hands Google sign-in to Google with the Better Auth callback', async ({ page, baseURL }) => {
  // Stop at Google's door: capture where the app sends the browser, answer
  // with a blank page, and never talk to Google.
  let googleUrl: URL | undefined;
  await page.route('https://accounts.google.com/**', (route) => {
    googleUrl = new URL(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Google</p>' });
  });

  await page.goto('/login');
  await page.getByRole('button', { name: /sign in with google/i }).click();

  const notConfigured = page.getByText('Could not start Google sign-in');
  await expect
    .poll(async () => Boolean(googleUrl) || (await notConfigured.isVisible()), { timeout: 15_000 })
    .toBe(true);
  test.skip(!googleUrl, 'Google sign-in is not configured on this server');

  expect(googleUrl!.searchParams.get('redirect_uri')).toBe(
    `${new URL(baseURL!).origin}/api/auth/callback/google`
  );
  expect(googleUrl!.searchParams.get('state')).toBeTruthy();
});

test('asks for a reset link from the sign-in page', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password/);

  await page.getByLabel('Email').fill(USER.email);
  const request = page.waitForResponse((response) => response.url().includes('/api/auth/request-password-reset'));
  await page.getByRole('button', { name: /email me a reset link/i }).click();
  expect((await request).ok()).toBe(true);

  await expect(page.getByRole('status').filter({ hasText: `If ${USER.email} has a Virtual Bookshelf account` })).toBeVisible();
});

test('sends a used or made-up reset link to the expired page', async ({ page }) => {
  await page.goto('/api/auth/reset-password/not-a-real-token?callbackURL=%2Freset-password');
  await expect(page).toHaveURL(/\/reset-password\?error=INVALID_TOKEN/);
  // Next.js adds its own role=alert route announcer, so match the one with our words.
  await expect(page.getByRole('alert').filter({ hasText: 'This link has expired' })).toBeVisible();
  await expect(page.getByRole('link', { name: /email me a new link/i })).toHaveAttribute('href', '/forgot-password');
});

test('follows the reset link, sets a new password, and signs in with it', async ({ page }) => {
  test.skip(!devDatabaseUrl, 'Needs the local dev database to read the token that the email would carry');

  // Better Auth stores reset tokens as identifier 'reset-password:<token>',
  // value = the user's id.
  const db = neon(devDatabaseUrl!);
  const rows = (await db`
    SELECT v.identifier
    FROM auth_verifications v
    JOIN users u ON u.id::text = v.value
    WHERE u.email = ${USER.email} AND v.identifier LIKE 'reset-password:%'
    ORDER BY v.created_at DESC
    LIMIT 1
  `) as { identifier: string }[];
  expect(rows, 'No reset token was stored for the test user').toHaveLength(1);
  const token = rows[0].identifier.slice('reset-password:'.length);

  // The link in the email: Better Auth checks the token, then redirects.
  await page.goto(`/api/auth/reset-password/${token}?callbackURL=%2Freset-password`);
  await expect(page).toHaveURL(/\/reset-password\?token=/);

  await page.getByLabel('New password', { exact: true }).fill(USER.newPassword);
  await page.getByLabel('Confirm new password').fill(USER.newPassword);
  await page.getByRole('button', { name: /save new password/i }).click();

  await expect(page).toHaveURL(/\/login\?reset=1/);
  await expect(page.getByRole('status').filter({ hasText: 'Password changed' })).toBeVisible();

  await signIn(page, USER.email, USER.newPassword);
  await expect(page).toHaveURL(/\/dashboard/);
  await signOut(page);

  // The same link can't be used twice.
  await page.goto(`/api/auth/reset-password/${token}?callbackURL=%2Freset-password`);
  await expect(page).toHaveURL(/error=INVALID_TOKEN/);
});
