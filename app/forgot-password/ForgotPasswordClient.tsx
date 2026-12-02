'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AuthCard, FormError, inputClass, linkClass, submitClass } from '@/components/auth/AuthCard';
import { authClient, friendlyAuthError } from '@/lib/auth/client';
import { RESET_LINK_HOURS } from '@/lib/email/authEmails';

export default function ForgotPasswordClient() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const address = email.trim().toLowerCase();
    if (!address.includes('@')) {
      setError('Enter the email address on your account');
      return;
    }

    setLoading(true);
    try {
      // The answer is the same whether or not the address has an account.
      const { error: requestError } = await authClient.requestPasswordReset({
        email: address,
        redirectTo: '/reset-password',
      });
      if (requestError) {
        setError(friendlyAuthError(requestError, 'Could not send the email. Please try again.'));
        return;
      }
      setSentTo(address);
    } catch (err) {
      console.error('Password reset request error:', err);
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      heading="Reset your password"
      footer={
        <>
          Remembered it?{' '}
          <Link href="/login" className={linkClass}>
            Sign in
          </Link>
        </>
      }
    >
      {sentTo ? (
        <div role="status" className="space-y-3 text-gray-700 dark:text-gray-300">
          <p>
            If an account uses <strong className="text-gray-900 dark:text-gray-100">{sentTo}</strong>, we sent it
            a link to choose a new password. The link works for {RESET_LINK_HOURS} hour.
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Nothing after a few minutes? Check your spam folder, or{' '}
            <button type="button" onClick={() => setSentTo(null)} className={linkClass}>
              try another address
            </button>
            .
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Enter the email address on your account and we&apos;ll send you a link to choose a new password.
          </p>

          {error && <FormError message={error} />}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Email
            </label>
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              placeholder="you@example.com"
              className={inputClass}
              required
            />
          </div>

          <button type="submit" disabled={loading} className={submitClass}>
            {loading ? 'Sending...' : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
