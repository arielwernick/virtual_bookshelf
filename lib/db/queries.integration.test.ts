// @vitest-environment node
/**
 * Database-backed tests: the real queries, the real migrations, a real
 * Postgres engine (PGlite) inside the test process. See
 * test/utils/pgliteClient.ts for what this does and does not prove.
 */
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

vi.mock('./client', () => import('@/test/utils/pgliteClient'));

import {
  getTestDatabase,
  migrationFiles,
  readMigration,
  resetTestDatabase,
} from '@/test/utils/pgliteClient';
import {
  createUser,
  createShelf,
  updateShelf,
  createItem,
  updateItem,
  getItemsByShelfId,
  getItemsForUserShelves,
  updateItemOrder,
  getShelvesForDashboard,
  getShelfViewsForOwner,
  getPublicShelves,
  recordShelfView,
  deleteShelf,
  deleteItem,
  getNextOrderIndex,
  getPublicVideoByVideoId,
  createOAuthClient,
  getOAuthClientByClientId,
  createOAuthAuthorizationCode,
  consumeOAuthAuthorizationCode,
  createOAuthAccessToken,
  getLiveOAuthAccessToken,
  deleteOAuthAccessTokensForUser,
  getAdminAttribution,
  getAdminRecentUsers,
  getAdminPeriodSummary,
  getAdminSignupSeries,
  getAdminViewSeries,
  claimWelcomeEmail,
  getUserById,
  createPasswordAccount,
} from './queries';

let counter = 0;

async function createTestUser() {
  counter += 1;
  return createUser({
    username: `user${counter}`,
    email: `user${counter}@example.com`,
  });
}

async function createTestShelf(userId: string, options: { name?: string; isPublic?: boolean } = {}) {
  const shelf = await createShelf(userId, options.name ?? 'Favorite Books', null);
  return options.isPublic ? updateShelf(shelf.id, { is_public: true }) : shelf;
}

const book = (title: string, order_index: number, extra: Record<string, unknown> = {}) => ({
  type: 'book' as const,
  title,
  creator: 'An Author',
  order_index,
  ...extra,
});

describe('migrations', () => {
  it('apply cleanly to an empty database, in order', async () => {
    const db = await resetTestDatabase();
    const tables = await db.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
    );

    expect(tables.rows.map((row) => row.table_name)).toEqual(
      expect.arrayContaining(['users', 'shelves', 'items', 'shelf_view_daily'])
    );
  });

  it('can each be run twice in a row without error (idempotent)', async () => {
    // The runner records each file and never reruns it, so a file only has to
    // survive a retry of itself. Replaying 001 after 010 is not a real case:
    // 001 indexes users.google_id, which 010 drops.
    const rerun: string[] = [];
    await resetTestDatabase(async (db, file) => {
      await expect(db.exec(readMigration(file)), file).resolves.toBeDefined();
      rerun.push(file);
    });
    expect(rerun).toEqual(migrationFiles());
  });

  describe('010 drops users.password_hash and users.google_id (#269)', () => {
    const userColumns = async (db: Awaited<ReturnType<typeof resetTestDatabase>>) =>
      (
        await db.query<{ column_name: string }>(
          "SELECT column_name FROM information_schema.columns WHERE table_name = 'users'"
        )
      ).rows.map((row) => row.column_name);

    /** A database at 009, with one old-style user per case. */
    async function at009() {
      const db = await resetTestDatabase();
      await db.exec(readMigration('010_drop_users_old_auth_columns.down.sql'));
      return db;
    }

    async function oldUser(db: Awaited<ReturnType<typeof resetTestDatabase>>, name: string, fields: { password_hash?: string; google_id?: string }) {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO users (username, email, password_hash, google_id) VALUES ($1, $2, $3, $4) RETURNING id`,
        [name, `${name}@example.com`, fields.password_hash ?? null, fields.google_id ?? null]
      );
      return rows[0].id;
    }

    it('drops both columns and the Google id index', async () => {
      const db = await resetTestDatabase();
      const columns = await userColumns(db);
      expect(columns).not.toContain('password_hash');
      expect(columns).not.toContain('google_id');
      const indexes = await db.query("SELECT 1 FROM pg_indexes WHERE indexname = 'idx_users_google_id'");
      expect(indexes.rows).toHaveLength(0);
    });

    it('refuses to drop them while a password or Google id is missing from auth_accounts', async () => {
      const db = await at009();
      const withPassword = await oldUser(db, 'oldpw', { password_hash: 'hash-1' });
      await oldUser(db, 'oldgoogle', { google_id: 'g-1' });
      await db.query(
        `INSERT INTO auth_accounts (user_id, account_id, provider_id, password) VALUES ($1::uuid, $1::text, 'credential', 'hash-1')`,
        [withPassword]
      );

      await expect(
        db.exec(`BEGIN; ${readMigration('010_drop_users_old_auth_columns.sql')} COMMIT;`)
      ).rejects.toThrow(/0 user\(s\) have a password and 1 a Google id/);
      await db.exec('ROLLBACK');
      expect(await userColumns(db)).toEqual(expect.arrayContaining(['password_hash', 'google_id']));
    });

    it('drops them once every old value is in auth_accounts, and the down file restores them', async () => {
      const db = await at009();
      const withPassword = await oldUser(db, 'pw2', { password_hash: 'hash-2' });
      const withGoogle = await oldUser(db, 'google2', { google_id: 'g-2' });
      await db.query(
        `INSERT INTO auth_accounts (user_id, account_id, provider_id, password) VALUES ($1::uuid, $1::text, 'credential', 'hash-2')`,
        [withPassword]
      );
      await db.query(
        `INSERT INTO auth_accounts (user_id, account_id, provider_id) VALUES ($1, 'g-2', 'google')`,
        [withGoogle]
      );

      await db.exec(readMigration('010_drop_users_old_auth_columns.sql'));
      expect(await userColumns(db)).not.toContain('password_hash');

      await db.exec(readMigration('010_drop_users_old_auth_columns.down.sql'));
      const { rows } = await db.query<{ username: string; password_hash: string | null; google_id: string | null }>(
        `SELECT username, password_hash, google_id FROM users WHERE username IN ('pw2', 'google2') ORDER BY username`
      );
      expect(rows).toEqual([
        { username: 'google2', password_hash: null, google_id: 'g-2' },
        { username: 'pw2', password_hash: 'hash-2', google_id: null },
      ]);
    });
  });

  it('007 adds the identity columns and its down file removes them', async () => {
    const db = await resetTestDatabase();
    const columns = async () =>
      (
        await db.query<{ column_name: string }>(
          "SELECT column_name FROM information_schema.columns WHERE table_name = 'items'"
        )
      ).rows.map((row) => row.column_name);

    expect(await columns()).toEqual(expect.arrayContaining(['source', 'source_id']));

    await db.exec(readMigration('007_item_identity.down.sql'));
    expect(await columns()).not.toContain('source');
    expect(await columns()).not.toContain('source_id');

    await db.exec(readMigration('007_item_identity.sql'));
    expect(await columns()).toEqual(expect.arrayContaining(['source', 'source_id']));
  });
});

describe('queries against a real database', () => {
  beforeAll(async () => {
    await resetTestDatabase();
  });

  describe('sign-in methods live in auth_accounts, not users (#269)', () => {
    it('createPasswordAccount stores the hash the way Better Auth reads it', async () => {
      const user = await createTestUser();
      await createPasswordAccount(user.id, '$2b$10$not-a-real-bcrypt-hash');

      const rows = await getTestDatabase().query<{ account_id: string; provider_id: string; password: string }>(
        `SELECT account_id, provider_id, password FROM auth_accounts WHERE user_id = $1`,
        [user.id]
      );
      expect(rows.rows).toEqual([
        { account_id: user.id, provider_id: 'credential', password: '$2b$10$not-a-real-bcrypt-hash' },
      ]);
    });

    it('labels untracked old users by their sign-in method on the admin page', async () => {
      const withPassword = await createTestUser();
      await createPasswordAccount(withPassword.id, 'hash');
      const googleOnly = await createTestUser();

      const recent = await getAdminRecentUsers(500);
      const method = (id: string) => recent.find((row) => row.id === id)?.signup_method;
      expect(method(withPassword.id)).toBe('email');
      expect(method(googleOnly.id)).toBe('google');
    });

    it('keeps the recorded signup source when there is one', async () => {
      counter += 1;
      const user = await createUser({
        username: `tracked${counter}`,
        email: `tracked${counter}@example.com`,
        signupSource: 'google',
      });
      await createPasswordAccount(user.id, 'hash');

      const recent = await getAdminRecentUsers(500);
      expect(recent.find((row) => row.id === user.id)?.signup_method).toBe('google');
    });
  });

  describe('claimWelcomeEmail (#268)', () => {
    it('claims a new user once, so a retried signup sends one welcome', async () => {
      const user = await createTestUser();
      expect(user.welcome_sent_at).toBeNull();

      expect(await claimWelcomeEmail(user.id)).toBe(true);
      expect(await claimWelcomeEmail(user.id)).toBe(false);

      const saved = await getUserById(user.id);
      expect(saved?.welcome_sent_at).toBeInstanceOf(Date);
    });

    it('only touches the user it is given', async () => {
      const first = await createTestUser();
      const second = await createTestUser();
      await claimWelcomeEmail(first.id);
      expect((await getUserById(second.id))?.welcome_sent_at).toBeNull();
    });

    it('does nothing for an id with no user', async () => {
      expect(await claimWelcomeEmail('00000000-0000-0000-0000-000000000000')).toBe(false);
    });
  });

  describe('createItem and updateItem', () => {
    it('saves an item and records its canonical identifier', async () => {
      const user = await createTestUser();
      const shelf = await createTestShelf(user.id);

      const item = await createItem(
        shelf.id,
        { type: 'video', title: 'A Video', creator: 'A Channel', external_url: 'https://youtu.be/dQw4w9WgXcQ' },
        user.id
      );

      expect(item.id).toBeTruthy();
      expect(item.source).toBe('youtube');
      expect(item.source_id).toBe('dQw4w9WgXcQ');

      const [stored] = await getItemsByShelfId(shelf.id);
      expect(stored).toMatchObject({ source: 'youtube', source_id: 'dQw4w9WgXcQ' });
    });

    it('stores NULL, not the text, for a URL that is not a web address', async () => {
      const user = await createTestUser();
      const shelf = await createTestShelf(user.id);

      const item = await createItem(shelf.id, book('Odd', 0, { external_url: 'javascript:alert(1)' }), user.id);

      expect(item.external_url).toBeNull();
      expect(item.source).toBeNull();
    });

    it('keeps the identifier in step when the link changes or is cleared', async () => {
      const user = await createTestUser();
      const shelf = await createTestShelf(user.id);
      const item = await createItem(shelf.id, book('A Book', 0), user.id);

      const linked = await updateItem(item.id, { external_url: 'https://books.google.com/books?id=zyTCAlFPjgYC' });
      expect(linked).toMatchObject({ source: 'google_books', source_id: 'zyTCAlFPjgYC' });

      const cleared = await updateItem(item.id, { external_url: '' });
      expect(cleared.external_url).toBeNull();
      expect(cleared.source).toBeNull();
      expect(cleared.source_id).toBeNull();
    });

    it('still saves items on a database that has not had migration 007', async () => {
      const db = getTestDatabase();
      await db.exec(readMigration('007_item_identity.down.sql'));
      try {
        const user = await createTestUser();
        const shelf = await createTestShelf(user.id);

        const item = await createItem(
          shelf.id,
          { type: 'video', title: 'A Video', creator: 'C', external_url: 'https://youtu.be/dQw4w9WgXcQ' },
          user.id
        );

        expect(item.id).toBeTruthy();
        expect(await getItemsByShelfId(shelf.id)).toHaveLength(1);
      } finally {
        await db.exec(readMigration('007_item_identity.sql'));
      }
    });
  });

  describe('updateItemOrder', () => {
    async function shelfWithThree() {
      const user = await createTestUser();
      const shelf = await createTestShelf(user.id);
      const a = await createItem(shelf.id, book('A', 0), user.id);
      const b = await createItem(shelf.id, book('B', 1), user.id);
      const c = await createItem(shelf.id, book('C', 2), user.id);
      return { shelf, a, b, c };
    }
    const titles = async (shelfId: string) => (await getItemsByShelfId(shelfId)).map((item) => item.title);

    it('reorders a shelf despite the unique (shelf, position) constraint', async () => {
      const { shelf, a, b, c } = await shelfWithThree();

      await updateItemOrder(shelf.id, [c.id, a.id, b.id]);

      expect(await titles(shelf.id)).toEqual(['C', 'A', 'B']);
      const positions = (await getItemsByShelfId(shelf.id)).map((item) => item.order_index);
      expect(positions).toEqual([0, 1, 2]);
    });

    it('rolls back completely when it cannot finish, leaving the old order', async () => {
      const { shelf, a, b, c } = await shelfWithThree();

      // A partial list: C is sent to position 0, which A (not in the list)
      // still holds. The first half of the work has already parked C and B on
      // negative positions by then, so without a transaction the shelf would
      // be left half-moved.
      expect(a.order_index).toBe(0);
      await expect(updateItemOrder(shelf.id, [c.id, b.id])).rejects.toThrow();

      expect(await titles(shelf.id)).toEqual(['A', 'B', 'C']);
      const positions = (await getItemsByShelfId(shelf.id)).map((item) => item.order_index);
      expect(positions).toEqual([0, 1, 2]);
    });

    it('does not move items that belong to another shelf', async () => {
      const first = await shelfWithThree();
      const second = await shelfWithThree();

      await updateItemOrder(first.shelf.id, [second.c.id, second.b.id, second.a.id]);

      expect(await titles(second.shelf.id)).toEqual(['A', 'B', 'C']);
    });
  });

  describe('getItemsForUserShelves (account export)', () => {
    it('returns every item on the user\'s shelves and nobody else\'s', async () => {
      const me = await createTestUser();
      const other = await createTestUser();
      const mine = await createTestShelf(me.id);
      const alsoMine = await createTestShelf(me.id, { name: 'Private' });
      const theirs = await createTestShelf(other.id);
      await createItem(mine.id, book('Mine 1', 0), me.id);
      await createItem(alsoMine.id, book('Mine 2', 0), me.id);
      await createItem(theirs.id, book('Theirs', 0), other.id);

      const items = await getItemsForUserShelves(me.id);

      expect(items.map((item) => item.title).sort()).toEqual(['Mine 1', 'Mine 2']);
    });
  });

  describe('getShelfViewsForOwner', () => {
    beforeEach(async () => {
      await getTestDatabase().exec('DELETE FROM shelf_view_daily');
    });

    it('totals views per shelf and names the busiest embedding site', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id, { isPublic: true });
      const quiet = await createTestShelf(me.id, { name: 'Quiet', isPublic: true });

      await recordShelfView(shelf.share_token, 'shelf');
      await recordShelfView(shelf.share_token, 'shelf');
      await recordShelfView(shelf.share_token, 'embed', 'small.example');
      await recordShelfView(shelf.share_token, 'embed', 'big.example');
      await recordShelfView(shelf.share_token, 'embed', 'big.example');

      const views = await getShelfViewsForOwner(me.id);

      expect(views.get(shelf.id)).toEqual({
        views_7d: 5,
        views_total: 5,
        top_embed_host: 'big.example',
        top_embed_host_views: 2,
      });
      expect(views.has(quiet.id)).toBe(false);
    });

    it('counts old views in the total but not in the week', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id, { isPublic: true });
      await getTestDatabase().query(
        "INSERT INTO shelf_view_daily (shelf_id, day, surface, embed_host, views) VALUES ($1, CURRENT_DATE - 40, 'shelf', '', 7)",
        [shelf.id]
      );
      await recordShelfView(shelf.share_token, 'shelf');

      const views = await getShelfViewsForOwner(me.id);

      expect(views.get(shelf.id)).toMatchObject({ views_7d: 1, views_total: 8, top_embed_host: null });
    });

    it('never includes another owner\'s shelves', async () => {
      const me = await createTestUser();
      const other = await createTestUser();
      const theirs = await createTestShelf(other.id, { isPublic: true });
      await recordShelfView(theirs.share_token, 'shelf');

      expect((await getShelfViewsForOwner(me.id)).size).toBe(0);
    });
  });

  describe('existing queries the new pages rely on', () => {
    it('getShelvesForDashboard returns counts and preview items', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id);
      await createItem(shelf.id, book('A', 0), me.id);
      await createItem(shelf.id, book('B', 1), me.id);

      const [dashboardShelf] = await getShelvesForDashboard(me.id);

      expect(dashboardShelf.item_count).toBe(2);
      expect(dashboardShelf.preview_items.map((item) => item.title)).toEqual(['A', 'B']);
    });

    it('getPublicShelves lists only published shelves (sitemap and llms.txt)', async () => {
      const me = await createTestUser();
      await createTestShelf(me.id, { name: 'Hidden Draft Shelf' });
      await createTestShelf(me.id, { name: 'Published Shelf', isPublic: true });

      const names = (await getPublicShelves()).map((shelf) => shelf.name);

      expect(names).toContain('Published Shelf');
      expect(names).not.toContain('Hidden Draft Shelf');
    });
  });

  describe('deletes', () => {
    it('deleting a shelf removes its items too', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id);
      await createItem(shelf.id, book('A', 0), me.id);

      expect(await deleteShelf(shelf.id)).toBe(true);
      expect(await getItemsByShelfId(shelf.id)).toEqual([]);
      expect(await deleteShelf(shelf.id)).toBe(false);
    });

    it('deleting an item frees its position for the next add', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id);
      await createItem(shelf.id, book('A', 0), me.id);
      const b = await createItem(shelf.id, book('B', 1), me.id);

      expect(await getNextOrderIndex(shelf.id)).toBe(2);
      expect(await deleteItem(b.id)).toBe(true);
      expect(await getNextOrderIndex(shelf.id)).toBe(1);
    });

    it('starts an empty shelf at position 0', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id);
      expect(await getNextOrderIndex(shelf.id)).toBe(0);
    });
  });

  describe('recordShelfView', () => {
    beforeEach(async () => {
      await getTestDatabase().exec('DELETE FROM shelf_view_daily');
    });

    it('keeps one row per shelf, day and surface, and counts in it', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id, { isPublic: true });

      await recordShelfView(shelf.share_token, 'shelf');
      await recordShelfView(shelf.share_token, 'shelf');

      const rows = (
        await getTestDatabase().query<{ views: number }>(
          'SELECT views FROM shelf_view_daily WHERE shelf_id = $1',
          [shelf.id]
        )
      ).rows;
      expect(rows).toEqual([{ views: 2 }]);
    });

    it('does not count views of a private shelf', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id);

      await recordShelfView(shelf.share_token, 'shelf');

      const count = (
        await getTestDatabase().query<{ n: number }>('SELECT COUNT(*)::int AS n FROM shelf_view_daily')
      ).rows[0].n;
      expect(count).toBe(0);
    });
  });

  describe('admin metrics over a period', () => {
    const DAY_MS = 24 * 60 * 60 * 1000;

    beforeEach(async () => {
      await getTestDatabase().exec('DELETE FROM shelf_view_daily');
    });

    async function backdate(userId: string, daysAgo: number) {
      await getTestDatabase().query(
        "UPDATE users SET created_at = NOW() - make_interval(days => $2), last_seen_at = NULL WHERE id = $1",
        [userId, daysAgo]
      );
    }

    it('getAdminPeriodSummary counts this period against the one before', async () => {
      const before = await getAdminPeriodSummary(30);

      const fresh = await createTestUser();
      const shelf = await createTestShelf(fresh.id, { isPublic: true });
      for (let i = 0; i < 3; i++) await createItem(shelf.id, book(`Book ${i}`, i), fresh.id);
      await getTestDatabase().query('UPDATE users SET last_seen_at = NOW() WHERE id = $1', [fresh.id]);
      const older = await createTestUser();
      await backdate(older.id, 40);
      const ancient = await createTestUser();
      await backdate(ancient.id, 100);

      await recordShelfView(shelf.share_token, 'shelf');
      await recordShelfView(shelf.share_token, 'embed', 'blog.example');
      await getTestDatabase().query(
        "INSERT INTO shelf_view_daily (shelf_id, day, surface, embed_host, views) VALUES ($1, CURRENT_DATE - 40, 'shelf', '', 5)",
        [shelf.id]
      );

      const after = await getAdminPeriodSummary(30);

      expect(after.total_users - before.total_users).toBe(3);
      expect(after.signups - before.signups).toBe(1);
      expect(after.previous_signups - before.previous_signups).toBe(1);
      expect(after.activated_signups - before.activated_signups).toBe(1);
      expect(after.activated_users - before.activated_users).toBe(1);
      expect(after.active_users - before.active_users).toBe(1);
      expect(after.shelf_views).toBe(2);
      expect(after.previous_shelf_views).toBe(5);
    });

    it('getAdminSignupSeries returns every day of the period, empty ones included', async () => {
      const before = await getAdminSignupSeries(7, 'day');
      await createTestUser();
      const series = await getAdminSignupSeries(7, 'day');

      expect(series).toHaveLength(7);
      for (let i = 1; i < series.length; i++) {
        expect(new Date(series[i].bucket_start).getTime() - new Date(series[i - 1].bucket_start).getTime()).toBe(DAY_MS);
      }
      const total = (rows: typeof series) => rows.reduce((sum, b) => sum + b.email + b.google, 0);
      expect(total(series) - total(before)).toBe(1);
      expect(series[6].email + series[6].google).toBeGreaterThan(0);
    });

    it('getAdminSignupSeries groups a longer period into whole weeks covering it', async () => {
      const series = await getAdminSignupSeries(30, 'week');

      expect(series.length).toBeGreaterThanOrEqual(5);
      expect(series.length).toBeLessThanOrEqual(6);
      expect(new Date(series[0].bucket_start).getTime()).toBeLessThanOrEqual(Date.now() - 29 * DAY_MS);
      for (let i = 1; i < series.length; i++) {
        expect(new Date(series[i].bucket_start).getTime() - new Date(series[i - 1].bucket_start).getTime()).toBe(7 * DAY_MS);
      }
    });

    it('getAdminViewSeries puts views in their day and fills the rest with zeros', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id, { isPublic: true });
      await getTestDatabase().query(
        "INSERT INTO shelf_view_daily (shelf_id, day, surface, embed_host, views) VALUES ($1, CURRENT_DATE - 3, 'embed', 'blog.example', 10), ($1, CURRENT_DATE - 20, 'shelf', '', 4)",
        [shelf.id]
      );
      await recordShelfView(shelf.share_token, 'shelf');

      const series = await getAdminViewSeries(7, 'day');

      expect(series).toHaveLength(7);
      expect(series.map((b) => [b.shelf, b.embed])).toEqual([
        [0, 0], [0, 0], [0, 0], [0, 10], [0, 0], [0, 0], [1, 0],
      ]);
    });
  });

  describe('getPublicVideoByVideoId (/v/ watch pages)', () => {
    it('finds a video only on a public shelf, by exact id', async () => {
      const me = await createTestUser();
      const hidden = await createTestShelf(me.id, { name: 'Hidden' });
      const shown = await createTestShelf(me.id, { name: 'Shown', isPublic: true });
      await createItem(hidden.id, { type: 'video', title: 'Private copy', creator: 'C', external_url: 'https://youtu.be/aaaaaaaaaaa' }, me.id);
      await createItem(shown.id, { type: 'video', title: 'Public copy', creator: 'C', external_url: 'https://www.youtube.com/watch?v=bbbbbbbbbbb' }, me.id);

      expect(await getPublicVideoByVideoId('aaaaaaaaaaa')).toBeNull();
      const found = await getPublicVideoByVideoId('bbbbbbbbbbb');
      expect(found).toMatchObject({ shelfName: 'Shown', item: { title: 'Public copy' } });
      // An id that only appears inside another id does not match
      expect(await getPublicVideoByVideoId('bbbbbbbbbb')).toBeNull();
    });
  });

  describe('OAuth for the connector', () => {
    async function clientAndUser() {
      const me = await createTestUser();
      counter += 1;
      const client = await createOAuthClient(`client-${counter}`, 'Test client', ['https://example.com/cb']);
      return { me, client };
    }

    it('stores a client with its redirect URIs as a list', async () => {
      const { client } = await clientAndUser();
      const found = await getOAuthClientByClientId(client.client_id);

      expect(found?.redirect_uris).toEqual(['https://example.com/cb']);
      expect(await getOAuthClientByClientId('no-such-client')).toBeNull();
    });

    it('lets an authorization code be used exactly once', async () => {
      const { me, client } = await clientAndUser();
      await createOAuthAuthorizationCode({
        codeHash: `hash-${counter}`,
        clientId: client.client_id,
        userId: me.id,
        redirectUri: 'https://example.com/cb',
        codeChallenge: 'challenge',
        scope: 'shelves',
        expiresAt: new Date(Date.now() + 60_000),
      });

      const first = await consumeOAuthAuthorizationCode(`hash-${counter}`);
      const second = await consumeOAuthAuthorizationCode(`hash-${counter}`);

      expect(first?.user_id).toBe(me.id);
      expect(second).toBeNull();
    });

    it('accepts a live access token, refuses an expired one, and can revoke all of a user\'s tokens', async () => {
      const { me, client } = await clientAndUser();
      const base = { clientId: client.client_id, userId: me.id, scope: 'shelves' };
      await createOAuthAccessToken({ ...base, tokenHash: `live-${counter}`, expiresAt: new Date(Date.now() + 60_000) });
      await createOAuthAccessToken({ ...base, tokenHash: `old-${counter}`, expiresAt: new Date(Date.now() - 60_000) });

      const live = await getLiveOAuthAccessToken(`live-${counter}`);
      expect(live?.user_id).toBe(me.id);
      expect(live?.last_used_at).toBeTruthy();
      expect(await getLiveOAuthAccessToken(`old-${counter}`)).toBeNull();

      expect(await deleteOAuthAccessTokensForUser(me.id)).toBe(2);
      expect(await getLiveOAuthAccessToken(`live-${counter}`)).toBeNull();
    });
  });

  describe('signup landing page (migration 008)', () => {
    const attribution = {
      firstReferrer: null,
      utmSource: 'chatgpt.com',
      utmMedium: null,
      utmCampaign: null,
      landingPath: '/goodreads-alternative',
    };

    it('is stored at signup and shown by the admin queries', async () => {
      counter += 1;
      const user = await createUser({
        username: `landing${counter}`,
        email: `landing${counter}@example.com`,
        signupSource: 'email',
        attribution,
      });

      const recent = (await getAdminRecentUsers(500)).find((row) => row.id === user.id);
      expect(recent?.first_landing_path).toBe('/goodreads-alternative');

      const rows = await getAdminAttribution(90);
      expect(rows.some((row) => row.first_landing_path === '/goodreads-alternative' && row.utm_source === 'chatgpt.com')).toBe(true);
    });

    it('does not block signups, or break the admin page, before migration 008 runs', async () => {
      const db = getTestDatabase();
      await db.exec(readMigration('008_signup_landing_path.down.sql'));
      try {
        counter += 1;
        const user = await createUser({
          username: `early${counter}`,
          email: `early${counter}@example.com`,
          signupSource: 'email',
          attribution,
        });

        expect(user.id).toBeTruthy();
        const recent = (await getAdminRecentUsers(500)).find((row) => row.id === user.id);
        expect(recent).toBeDefined();
        expect(recent?.first_landing_path).toBeNull();
        await expect(getAdminAttribution(90)).resolves.toBeDefined();
      } finally {
        await db.exec(readMigration('008_signup_landing_path.sql'));
      }
    });
  });
});
