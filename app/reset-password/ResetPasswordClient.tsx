'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AuthCard, FormError, inputClass, linkClass, submitClass } from '@/components/auth/AuthCard';
import { authClient, friendlyAuthError } from '@/lib/auth/client';

const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 100;

function ExpiredLink() {
  return (
    <div role="alert" className="space-y-4 text-gray-700 dark:text-gray-300">
      <p>This link has expired or was already used. Reset links work once, for one hour.</p>
      <Link href="/forgot-password" className={`${submitClass} block text-center`}>
        Send a new link
      </Link>
    </div>
  );
}

export default function ResetPasswordClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Better Auth sends people here with ?token=… or, for a bad link, ?error=INVALID_TOKEN.
  const token = searchParams.get('token');
  const linkError = searchParams.get('error');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
      return;
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      setError(`Password must be ${MAX_PASSWORD_LENGTH} characters or less`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const { error: resetError } = await authClient.resetPassword({
        newPassword: password,
        token: token as string,
      });
      if (resetError) {
        if (resetError.code === 'INVALID_TOKEN') {
          setExpired(true);
        } else {
          setError(friendlyAuthError(resetError, 'Could not change your password. Please try again.'));
        }
        setLoading(false);
        return;
      }
      router.push('/login?reset=1');
    } catch (err) {
      console.error('Password reset error:', err);
      setError('Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  return (
    <AuthCard
      heading="Choose a new password"
      footer={
        <Link href="/login" className={linkClass}>
          Back to sign in
        </Link>
      }
    >
      {!token || linkError || expired ? (
        <ExpiredLink />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && <FormError message={error} />}

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              New password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
              className={inputClass}
              required
            />
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Confirm new password
            </label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={loading}
              className={inputClass}
              required
            />
          </div>

          <p className="text-sm text-gray-500 dark:text-gray-400">
            Changing it signs you out on your other devices.
          </p>

          <button type="submit" disabled={loading} className={submitClass}>
            {loading ? 'Saving...' : 'Save new password'}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
