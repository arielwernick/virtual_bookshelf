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
      setError('Enter the email you signed up with, like you@example.com');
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
      heading="Forgot your password?"
      footer={
        <>
          Signed up with Google? You don&apos;t need a password.{' '}
          <Link href="/login" className={linkClass}>
            Sign in with Google
          </Link>
        </>
      }
    >
      {sentTo ? (
        <div role="status" className="space-y-3 text-gray-700 dark:text-gray-300">
          <p className="font-medium text-gray-900 dark:text-gray-100">Check your inbox</p>
          <p>
            If <strong className="text-gray-900 dark:text-gray-100">{sentTo}</strong> has a Virtual Bookshelf
            account, a reset link is on its way. It expires in {RESET_LINK_HOURS} hour.
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Not there after a few minutes? Check spam, or{' '}
            <button type="button" onClick={() => setSentTo(null)} className={linkClass}>
              try a different email
            </button>
            .
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Enter the email on your account and we&apos;ll send you a link to choose a new one.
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
            {loading ? 'Sending...' : 'Email me a reset link'}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
