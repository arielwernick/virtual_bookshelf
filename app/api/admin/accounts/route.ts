import { NextResponse } from 'next/server';
import { getAdminUser, isAdminEmail } from '@/lib/utils/admin';
import { deleteUserAccount, getAccountsByEmail } from '@/lib/db/queries';
import { revalidateSharedShelf } from '@/lib/utils/revalidateShelf';
import { validateEmail } from '@/lib/utils/validation';
import { API_ERRORS, AUTH_ERRORS, RESOURCE_ERRORS } from '@/lib/constants/errors';
import { createLogger } from '@/lib/utils/logger';
import type { AdminAccount } from '@/lib/types/shelf';

const logger = createLogger('AdminAccounts');

function fail(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

/** The body as an object, or an empty one if it isn't valid JSON. */
async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
}

/** The one account with this email that may be deleted, or why there isn't one. */
async function findDeletableAccount(
  email: unknown
): Promise<{ account: AdminAccount } | { response: NextResponse }> {
  const checked = typeof email === 'string' ? validateEmail(email) : { valid: false };
  if (!checked.valid || !checked.normalized) {
    return { response: fail(AUTH_ERRORS.INVALID_EMAIL, 400) };
  }

  const accounts = await getAccountsByEmail(checked.normalized);
  if (accounts.length === 0) return { response: fail(RESOURCE_ERRORS.NO_ACCOUNT_WITH_EMAIL, 404) };
  if (accounts.length > 1) return { response: fail(RESOURCE_ERRORS.ACCOUNT_AMBIGUOUS, 409) };
  // Also stops an admin deleting the account they are signed in with.
  if (isAdminEmail(accounts[0].email)) return { response: fail(RESOURCE_ERRORS.ACCOUNT_IS_ADMIN, 403) };

  return { account: accounts[0] };
}

/**
 * Find an account by email, to check it before deleting it. Changes nothing.
 * A POST so the address stays out of URLs and request logs. Admins only.
 */
export async function POST(request: Request) {
  try {
    if (!(await getAdminUser())) return fail('Not found', 404);

    const found = await findDeletableAccount((await readBody(request)).email);
    if ('response' in found) return found.response;

    return NextResponse.json({ success: true, data: found.account });
  } catch (error) {
    logger.errorWithException('Failed to find account', error);
    return fail(API_ERRORS.FIND_ACCOUNT_FAILED, 500);
  }
}

/**
 * Permanently delete the account with this email. Needs the id from the
 * lookup too, so only the account the admin looked at can be deleted.
 * Admins only.
 */
export async function DELETE(request: Request) {
  try {
    const admin = await getAdminUser();
    if (!admin) return fail('Not found', 404);

    const body = await readBody(request);
    const found = await findDeletableAccount(body.email);
    if ('response' in found) return found.response;

    const { account } = found;
    if (body.accountId !== account.id) return fail(RESOURCE_ERRORS.ACCOUNT_CHANGED, 409);

    const shelves = await deleteUserAccount(account.id);
    if (!shelves) return fail(RESOURCE_ERRORS.NO_ACCOUNT_WITH_EMAIL, 404);

    for (const shelf of shelves) revalidateSharedShelf(shelf.share_token, shelf.name);

    // Ids only: the point is to stop holding this person's details.
    logger.info('Account deleted by admin', { adminId: admin.id, accountId: account.id });

    return NextResponse.json({ success: true, data: { id: account.id } });
  } catch (error) {
    logger.errorWithException('Failed to delete account', error);
    return fail(API_ERRORS.DELETE_ACCOUNT_FAILED, 500);
  }
}
