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
  getShelfById,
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
  getPublicVideoByVideoId,
  getPublicVideoItems,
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
  getAccountsByEmail,
  deleteUserAccount,
} from './queries';

let counter = 0;

async function createTestUser() {
  counter += 1;
  return createUser({
    username: `user${counter}`,
    email: `user${counter}@example.com`,
    passwordHash: 'not-a-real-hash',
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

  it('can be run twice without error (idempotent)', async () => {
    const db = await resetTestDatabase();
    for (const file of migrationFiles()) {
      await expect(db.exec(readMigration(file))).resolves.toBeDefined();
    }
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

  it('010 turns stock items into links that keep their logo, and refuses new stocks (#352)', async () => {
    const db = await resetTestDatabase();
    // Put the database back as it was before 010, with two stock items on it.
    await db.exec(readMigration('010_remove_stock_type.down.sql'));
    const user = await createTestUser();
    const shelf = await createTestShelf(user.id);
    await db.query(
      `INSERT INTO items (shelf_id, user_id, type, title, creator, external_url, image_url, notes, order_index, source, source_id)
       VALUES ($1, $2, 'stock', 'Apple Inc.', 'aapl', 'https://finance.yahoo.com/quote/AAPL', NULL, 'Long', 0, 'ticker', 'AAPL'),
              ($1, $2, 'stock', 'Odd one', 'not a ticker!', NULL, 'https://example.com/logo.png', NULL, 1, NULL, NULL)`,
      [shelf.id, user.id]
    );

    await db.exec(readMigration('010_remove_stock_type.sql'));

    const items = await getItemsByShelfId(shelf.id);
    expect(items.map((i) => i.type)).toEqual(['link', 'link']);
    expect(items[0]).toMatchObject({
      title: 'Apple Inc.',
      creator: 'aapl',
      external_url: 'https://finance.yahoo.com/quote/AAPL',
      image_url: 'https://financialmodelingprep.com/image-stock/AAPL.png',
      notes: 'Long',
    });
    expect(items[1].image_url).toBe('https://example.com/logo.png');
    const identity = await db.query<{ source: string | null }>(
      'SELECT source FROM items WHERE shelf_id = $1',
      [shelf.id]
    );
    expect(identity.rows.every((row) => row.source === null)).toBe(true);

    await expect(
      db.query(
        `INSERT INTO items (shelf_id, user_id, type, title, creator, order_index) VALUES ($1, $2, 'stock', 'New', 'NEW', 2)`,
        [shelf.id, user.id]
      )
    ).rejects.toThrow(/items_type_check/);
  });
});

describe('queries against a real database', () => {
  beforeAll(async () => {
    await resetTestDatabase();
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

  describe('getShelfById (#454)', () => {
    it('finds a shelf, and returns null for unknown and malformed ids', async () => {
      const shelf = await createTestShelf((await createTestUser()).id);

      expect((await getShelfById(shelf.id))?.id).toBe(shelf.id);
      expect(await getShelfById('00000000-0000-0000-0000-000000000000')).toBeNull();
      expect(await getShelfById('not-a-shelf')).toBeNull();
    });
  });

  describe('createItem and updateItem', () => {
    it('saves every one of ten parallel adds to a shelf, at positions 0 to 9 (#418)', async () => {
      const user = await createTestUser();
      const shelf = await createTestShelf(user.id);

      await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          createItem(shelf.id, { type: 'book', title: `Parallel ${i}`, creator: 'An Author' }, user.id)
        )
      );

      const items = await getItemsByShelfId(shelf.id);
      expect(items.map((item) => item.order_index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    });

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

    it('getPublicShelves lists only published shelves with item and curator-note counts (#388)', async () => {
      const me = await createTestUser();
      await createTestShelf(me.id, { name: 'Hidden Draft Shelf' });
      const empty = await createTestShelf(me.id, { name: 'Empty Published Shelf', isPublic: true });
      const annotated = await createTestShelf(me.id, { name: 'Annotated Published Shelf', isPublic: true });
      await createItem(annotated.id, book('Book A', 0, { notes: 'Great book' }), me.id);
      await createItem(annotated.id, book('Book B', 1, { notes: '   ' }), me.id);
      await createItem(annotated.id, book('Book C', 2, { notes: 'Another note' }), me.id);

      const rows = await getPublicShelves();
      const names = rows.map((shelf) => shelf.name);

      expect(names).not.toContain('Hidden Draft Shelf');
      expect(rows.find((row) => row.share_token === empty.share_token)).toMatchObject({
        item_count: 0,
        noted_item_count: 0,
      });
      expect(rows.find((row) => row.share_token === annotated.share_token)).toMatchObject({
        item_count: 3,
        noted_item_count: 2,
      });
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

    it('adds to the end of the shelf, reusing the position of a deleted last item', async () => {
      const me = await createTestUser();
      const shelf = await createTestShelf(me.id);
      const add = (title: string) =>
        createItem(shelf.id, { type: 'book', title, creator: 'An Author' }, me.id);

      expect((await add('A')).order_index).toBe(0);
      const b = await add('B');
      expect(b.order_index).toBe(1);
      expect(await deleteItem(b.id)).toBe(true);
      expect((await add('C')).order_index).toBe(1);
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

    it('prefers an annotated copy over an earlier unannotated copy and exposes notes in getPublicVideoItems (#388)', async () => {
      const me = await createTestUser();
      const first = await createTestShelf(me.id, { name: 'First Shelf', isPublic: true });
      const second = await createTestShelf(me.id, { name: 'Second Shelf', isPublic: true });
      await createItem(
        first.id,
        { type: 'video', title: 'Unannotated copy', creator: 'C', external_url: 'https://youtu.be/ccccccccccc' },
        me.id
      );
      await createItem(
        second.id,
        {
          type: 'video',
          title: 'Annotated copy',
          creator: 'C',
          external_url: 'https://www.youtube.com/watch?v=ccccccccccc',
          notes: 'Worth watching for the architecture demo.',
        },
        me.id
      );

      const found = await getPublicVideoByVideoId('ccccccccccc');
      expect(found).toMatchObject({
        shelfName: 'Second Shelf',
        item: { title: 'Annotated copy', notes: 'Worth watching for the architecture demo.' },
      });

      const items = await getPublicVideoItems();
      const forVideo = items.filter((item) => item.external_url?.includes('ccccccccccc'));
      expect(forVideo.map((item) => item.notes)).toEqual(
        expect.arrayContaining([null, 'Worth watching for the architecture demo.'])
      );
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

  describe('account deletion', () => {
    /** An account with a row in every table that holds user data. */
    async function createFullAccount() {
      const user = await createTestUser();
      const shelf = await createTestShelf(user.id, { isPublic: true });
      await createItem(shelf.id, book('Dune', 0), user.id);
      await recordShelfView(shelf.share_token, 'shelf', '');

      const clientId = `delete-client-${user.id}`;
      await createOAuthClient(clientId, 'Claude', ['https://claude.ai/callback']);
      const db = getTestDatabase();
      await db.query(
        `INSERT INTO oauth_authorization_codes (code_hash, client_id, user_id, redirect_uri, code_challenge, expires_at)
         VALUES ($1, $2, $3, 'https://claude.ai/callback', 'challenge', NOW() + INTERVAL '1 hour')`,
        [`code-${user.id}`, clientId, user.id]
      );
      await db.query(
        `INSERT INTO oauth_access_tokens (token_hash, client_id, user_id, expires_at)
         VALUES ($1, $2, $3, NOW() + INTERVAL '1 hour')`,
        [`token-${user.id}`, clientId, user.id]
      );
      await db.query(
        "INSERT INTO auth_sessions (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour')",
        [user.id, `session-${user.id}`]
      );
      await db.query(
        "INSERT INTO auth_accounts (user_id, account_id, provider_id) VALUES ($1, $2, 'credential')",
        [user.id, user.id]
      );
      await db.query(
        "INSERT INTO auth_verifications (identifier, value, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour')",
        [`reset-password:${user.id}`, user.id]
      );
      return { user, shelf };
    }

    async function countRows(userId: string, shelfId: string) {
      const { rows } = await getTestDatabase().query<Record<string, number>>(
        `SELECT
          (SELECT COUNT(*) FROM users WHERE id = $1)::int AS users,
          (SELECT COUNT(*) FROM shelves WHERE user_id = $1)::int AS shelves,
          (SELECT COUNT(*) FROM items WHERE user_id = $1 OR shelf_id = $2)::int AS items,
          (SELECT COUNT(*) FROM shelf_view_daily WHERE shelf_id = $2)::int AS views,
          (SELECT COUNT(*) FROM oauth_authorization_codes WHERE user_id = $1)::int AS codes,
          (SELECT COUNT(*) FROM oauth_access_tokens WHERE user_id = $1)::int AS tokens,
          (SELECT COUNT(*) FROM auth_sessions WHERE user_id = $1)::int AS sessions,
          (SELECT COUNT(*) FROM auth_accounts WHERE user_id = $1)::int AS accounts,
          (SELECT COUNT(*) FROM auth_verifications WHERE value = $1::text)::int AS verifications`,
        [userId, shelfId]
      );
      return rows[0];
    }

    const each = (n: number) => ({
      users: n, shelves: n, items: n, views: n, codes: n, tokens: n, sessions: n, accounts: n, verifications: n,
    });

    it('removes everything the user has and nothing of anyone else', async () => {
      const mine = await createFullAccount();
      const other = await createFullAccount();
      expect(await countRows(mine.user.id, mine.shelf.id)).toEqual(each(1));

      expect(await deleteUserAccount(mine.user.id)).toEqual([
        { share_token: mine.shelf.share_token, name: mine.shelf.name },
      ]);

      expect(await countRows(mine.user.id, mine.shelf.id)).toEqual(each(0));
      expect(await countRows(other.user.id, other.shelf.id)).toEqual(each(1));
    });

    it('deletes an account with no shelves, and returns null for a missing one', async () => {
      const user = await createTestUser();

      expect(await deleteUserAccount(user.id)).toEqual([]);
      expect(await deleteUserAccount(user.id)).toBeNull();
    });

    it('finds an account by email in any case, with its counts', async () => {
      const { user } = await createFullAccount();

      expect(await getAccountsByEmail(user.email.toUpperCase())).toEqual([
        expect.objectContaining({ id: user.id, email: user.email, shelf_count: 1, item_count: 1 }),
      ]);
      expect(await getAccountsByEmail('nobody@example.com')).toEqual([]);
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
        passwordHash: 'not-a-real-hash',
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
          passwordHash: 'not-a-real-hash',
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
