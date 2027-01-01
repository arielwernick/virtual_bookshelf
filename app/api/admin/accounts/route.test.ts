// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/utils/admin', () => ({ getAdminUser: vi.fn(), isAdminEmail: vi.fn() }));
vi.mock('@/lib/db/queries', () => ({ getAccountsByEmail: vi.fn(), deleteUserAccount: vi.fn() }));
vi.mock('@/lib/utils/revalidateShelf', () => ({ revalidateSharedShelf: vi.fn() }));

import { DELETE, POST } from './route';
import { getAdminUser, isAdminEmail } from '@/lib/utils/admin';
import { deleteUserAccount, getAccountsByEmail } from '@/lib/db/queries';
import { revalidateSharedShelf } from '@/lib/utils/revalidateShelf';
import type { AdminAccount, User } from '@/lib/types/shelf';

const createMockAccount = (overrides: Partial<AdminAccount> = {}): AdminAccount => ({
  id: 'user-1',
  username: 'reader',
  email: 'reader@example.com',
  created_at: new Date('2026-10-20'),
  shelf_count: 2,
  item_count: 7,
  ...overrides,
});

const request = (method: string, body: unknown) =>
  new Request('http://localhost/api/admin/accounts', {
    method,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const valid = { email: 'reader@example.com', accountId: 'user-1' };

describe('/api/admin/accounts', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAdminUser).mockResolvedValue({ id: 'admin-1', email: 'admin@example.com' } as User);
    vi.mocked(isAdminEmail).mockReturnValue(false);
    vi.mocked(getAccountsByEmail).mockResolvedValue([createMockAccount()]);
    vi.mocked(deleteUserAccount).mockResolvedValue([]);
  });

  describe.each([
    ['POST', POST],
    ['DELETE', DELETE],
  ])('%s checks', (method, handler) => {
    it('returns 404 to anyone who is not an admin and reads nothing', async () => {
      vi.mocked(getAdminUser).mockResolvedValue(null);

      expect((await handler(request(method, valid))).status).toBe(404);
      expect(getAccountsByEmail).not.toHaveBeenCalled();
      expect(deleteUserAccount).not.toHaveBeenCalled();
    });

    it.each([['not json'], [{}], [{ email: 42 }], [{ email: 'nope' }]])('returns 400 for %j', async (body) => {
      expect((await handler(request(method, body))).status).toBe(400);
      expect(deleteUserAccount).not.toHaveBeenCalled();
    });

    it('returns 404 when no account has the email', async () => {
      vi.mocked(getAccountsByEmail).mockResolvedValue([]);

      expect((await handler(request(method, valid))).status).toBe(404);
      expect(deleteUserAccount).not.toHaveBeenCalled();
    });

    it('refuses to choose between two accounts', async () => {
      vi.mocked(getAccountsByEmail).mockResolvedValue([createMockAccount(), createMockAccount({ id: 'user-2' })]);

      expect((await handler(request(method, valid))).status).toBe(409);
      expect(deleteUserAccount).not.toHaveBeenCalled();
    });

    it('refuses admin accounts', async () => {
      vi.mocked(isAdminEmail).mockReturnValue(true);

      expect((await handler(request(method, valid))).status).toBe(403);
      expect(deleteUserAccount).not.toHaveBeenCalled();
    });

    it('returns 500 without details when the database fails', async () => {
      vi.mocked(getAccountsByEmail).mockRejectedValue(new Error('secret detail'));

      const res = await handler(request(method, valid));
      expect(res.status).toBe(500);
      expect(JSON.stringify(await res.json())).not.toContain('secret detail');
    });
  });

  it('POST returns the account and deletes nothing', async () => {
    const res = await POST(request('POST', { email: ' Reader@Example.com ' }));

    expect(getAccountsByEmail).toHaveBeenCalledWith('reader@example.com');
    expect((await res.json()).data).toMatchObject({ id: 'user-1', shelf_count: 2, item_count: 7 });
    expect(deleteUserAccount).not.toHaveBeenCalled();
  });

  it('DELETE removes the account and purges its public pages', async () => {
    vi.mocked(deleteUserAccount).mockResolvedValue([{ share_token: 'tok1', name: 'Favorites' }]);

    const res = await DELETE(request('DELETE', valid));

    expect(res.status).toBe(200);
    expect(deleteUserAccount).toHaveBeenCalledWith('user-1');
    expect(revalidateSharedShelf).toHaveBeenCalledWith('tok1', 'Favorites');
  });

  it.each([[undefined], ['user-9']])('DELETE refuses when the account id is %s', async (accountId) => {
    const res = await DELETE(request('DELETE', { ...valid, accountId }));

    expect(res.status).toBe(409);
    expect(deleteUserAccount).not.toHaveBeenCalled();
  });
});
