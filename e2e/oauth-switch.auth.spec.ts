import { test, expect, request as playwrightRequest, type Page } from '@playwright/test';
import { assertNotProduction } from '../lib/db/prodGuard';
import { BYPASS_STATE } from './global-setup';
import {
  authenticate,
  ensureSeededShelf,
  SECOND_TEST_USER,
  SEEDED_SHELF_NAME,
  TEST_USER,
} from './lib/auth';
import { CALLBACK_URL, listShelfNames, startConnectorAuthorization } from './lib/mcpClient';

/**
 * The connector consent page, end to end (issue #334).
 *
 * The test plays the AI client with the official MCP SDK: it registers,
 * opens /oauth/authorize in the browser signed in as user A, switches to
 * user B with "Not you?", allows, exchanges the code, and calls list_shelves.
 * The token must belong to B. In the Nov 28 beta the page used whoever was
 * signed in, and a tester's shelves landed on the wrong account.
 *
 * Runs locally against the dev server and in CI against each PR's preview
 * (e2e-preview.yml), both on the Neon dev database. Google sign-in is not
 * covered: Google blocks scripted logins.
 */

const B_SHELF = 'E2E switch target';

/** Catch the redirect to the test client's callback and return its query. */
async function catchCallback(page: Page): Promise<() => Promise<URLSearchParams>> {
  let resolve!: (params: URLSearchParams) => void;
  const caught = new Promise<URLSearchParams>((r) => (resolve = r));
  await page.route(`${CALLBACK_URL}**`, async (route) => {
    resolve(new URL(route.request().url()).searchParams);
    await route.fulfill({ status: 200, contentType: 'text/plain', body: 'callback caught' });
  });
  return () => caught;
}

test.describe('connector consent page', () => {
  // Sign-ins can wait out the login rate limit (see authenticate()).
  test.describe.configure({ timeout: 180_000 });

  test.beforeAll(async ({ baseURL }) => {
    // User B must exist and own a shelf A doesn't. Same production guard as
    // e2e/auth.setup.ts.
    assertNotProduction(
      { siteUrl: baseURL, databaseUrl: undefined },
      { action: 'e2e seeding', allowVar: 'E2E_ALLOW_PROD' }
    );
    const useBypass = Boolean(process.env.VERCEL_AUTOMATION_BYPASS_SECRET && process.env.PLAYWRIGHT_BASE_URL);
    const b = await playwrightRequest.newContext({
      baseURL,
      ...(useBypass ? { storageState: BYPASS_STATE } : {}),
    });
    await authenticate(b, baseURL, SECOND_TEST_USER);
    await ensureSeededShelf(b, B_SHELF);
    await b.dispose();
  });

  test('switching to another account connects that account, not the one signed in first', async ({
    page,
    baseURL,
  }) => {
    // A fresh session for A in this page only. "Not you?" ends the session on
    // the server, and the cookie saved by the setup project is shared with
    // every other authenticated test.
    await authenticate(page.request, baseURL, TEST_USER);

    const connector = await startConnectorAuthorization(baseURL!);
    const callback = await catchCallback(page);

    // Signed in as A: the page says so.
    await page.goto(connector.authorizationUrl.toString());
    const account = page.getByRole('region', { name: 'Account being connected' });
    await expect(account).toContainText(TEST_USER.username);
    await expect(page.getByText(/edit/i)).toHaveCount(0);

    // "Not you?" signs A out and opens login, set to come back here.
    await page.getByRole('button', { name: 'Not you? Use a different account' }).click();
    await page.waitForURL(/\/login\?returnTo=/);
    const returnTo = new URL(page.url()).searchParams.get('returnTo') ?? '';
    expect(returnTo.startsWith('/oauth/authorize?')).toBe(true);
    expect(new URL(returnTo, page.url()).searchParams.get('state')).toBe(connector.state);

    // Sign in as B in the form, as a person would.
    await page.getByLabel(/username/i).fill(SECOND_TEST_USER.username);
    await page.getByLabel(/password/i).fill(SECOND_TEST_USER.password);
    // Sign-in is rate limited (5 a minute per IP) and this run has signed in
    // several times already. A limited form just stays on /login, so give it
    // a pause and submit again rather than fail.
    for (let attempt = 0; ; attempt++) {
      await page.getByRole('button', { name: /^sign in$/i }).click();
      try {
        await page.waitForURL(/\/oauth\/authorize\?/, { timeout: 15_000 });
        break;
      } catch (error) {
        if (attempt >= 2) throw error;
        await page.waitForTimeout(30_000);
      }
    }

    // Back on the same consent page, now as B. Compare emails, not usernames:
    // "e2e-agent" is a prefix of "e2e-agent-b".
    await expect(account).toContainText(SECOND_TEST_USER.email);
    await expect(account).not.toContainText(TEST_USER.email);
    await page.getByRole('button', { name: 'Allow access' }).click();

    const params = await callback();
    expect(params.get('state')).toBe(connector.state);
    const code = params.get('code');
    expect(code, 'authorization code in the redirect').toBeTruthy();

    // The token is B's: the connector lists B's shelf and not A's.
    const client = await connector.connectWithCode(code!);
    try {
      const names = await listShelfNames(client);
      expect(names).toContain(B_SHELF);
      expect(names).not.toContain(SEEDED_SHELF_NAME);
    } finally {
      await client.close();
    }
  });

  test('deny returns access_denied with the same state', async ({ page, baseURL }) => {
    const connector = await startConnectorAuthorization(baseURL!);
    const callback = await catchCallback(page);

    await page.goto(connector.authorizationUrl.toString());
    await page.getByRole('link', { name: 'Deny' }).click();

    const params = await callback();
    expect(params.get('error')).toBe('access_denied');
    expect(params.get('state')).toBe(connector.state);
    expect(params.get('code')).toBeNull();
  });

  test('fits a phone screen', async ({ page, baseURL }, testInfo) => {
    const connector = await startConnectorAuthorization(baseURL!);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto(connector.authorizationUrl.toString());
    await expect(page.getByRole('region', { name: 'Account being connected' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Not you? Use a different account' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Allow access' })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow, 'no sideways scrolling').toBeLessThanOrEqual(0);

    await testInfo.attach('consent-phone', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
  });
});
