'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AdminAccount } from '@/lib/types/shelf';

/** The account as it arrives over JSON. */
type FoundAccount = Omit<AdminAccount, 'created_at'> & { created_at: string };

const inputClass =
  'w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent px-3 py-2 text-sm';

async function callAccounts(method: 'POST' | 'DELETE', body: object) {
  const response = await fetch('/api/admin/accounts', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  if (!json.success) throw new Error(json.error);
  return json.data;
}

/** Look an account up by email, check it is the right one, then delete it. */
export function DeleteAccount() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState<FoundAccount | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deletedEmail, setDeletedEmail] = useState('');

  const confirmed =
    account !== null && confirmation.trim().toLowerCase() === account.email.toLowerCase();

  const reset = () => {
    setAccount(null);
    setConfirmation('');
    setError('');
    setDeletedEmail('');
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const handleFind = (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    void run(async () => setAccount(await callAccounts('POST', { email })));
  };

  const handleDelete = (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || !confirmed) return;
    void run(async () => {
      await callAccounts('DELETE', { email: account.email, accountId: account.id });
      reset();
      setEmail('');
      setDeletedEmail(account.email);
      router.refresh();
    });
  };

  return (
    <section className="max-w-xl rounded-lg border border-red-300 dark:border-red-900 p-4">
      <h2 className="text-lg font-semibold">Delete an account</h2>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        For deletion requests. Check the request came from the account&apos;s own email address.
      </p>

      <form onSubmit={handleFind} className="mt-4">
        <label htmlFor="delete-account-email" className="mb-1 block text-sm font-medium">
          Account email
        </label>
        <div className="flex gap-2">
          <input
            id="delete-account-email"
            type="email"
            required
            autoComplete="off"
            value={email}
            disabled={busy}
            onChange={(e) => {
              setEmail(e.target.value);
              reset();
            }}
            className={inputClass}
          />
          <button
            type="submit"
            disabled={busy}
            className="shrink-0 rounded-lg border border-gray-300 dark:border-gray-700 px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            Find account
          </button>
        </div>
      </form>

      {account && (
        <form onSubmit={handleDelete} className="mt-4 space-y-3 border-t border-gray-200 dark:border-gray-800 pt-4">
          <div className="text-sm">
            <div className="font-medium">{account.username || 'No username'}</div>
            <div className="break-all text-gray-500 dark:text-gray-400">{account.email}</div>
            <div className="text-gray-500 dark:text-gray-400">
              Joined{' '}
              {new Date(account.created_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
              , {account.shelf_count} {account.shelf_count === 1 ? 'shelf' : 'shelves'},{' '}
              {account.item_count} {account.item_count === 1 ? 'item' : 'items'}
            </div>
          </div>
          <p className="text-sm">
            This permanently deletes the account, its shelves and items, and signs it out everywhere. It can&apos;t be
            undone.
          </p>
          <div>
            <label htmlFor="delete-account-confirm" className="mb-1 block text-sm font-medium">
              Type the email again to confirm
            </label>
            <input
              id="delete-account-confirm"
              type="text"
              autoComplete="off"
              value={confirmation}
              disabled={busy}
              onChange={(e) => setConfirmation(e.target.value)}
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            disabled={busy || !confirmed}
            className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50"
          >
            Delete account permanently
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      {deletedEmail && (
        <p role="status" className="mt-3 text-sm">
          Deleted the account for {deletedEmail}.
        </p>
      )}
    </section>
  );
}
