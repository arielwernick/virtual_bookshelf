'use client';

import { useState } from 'react';

interface SwitchAccountButtonProps {
  /** Where to go once signed out: the login page, returning to this request. */
  loginUrl: string;
}

/**
 * "Not you? Use a different account" on the connector consent page. Signs out
 * through the POST logout route (a plain link could be triggered by another
 * site), then opens the login page, which brings the person back to the same
 * authorize request as whoever they sign in as.
 */
export function SwitchAccountButton({ loginUrl }: SwitchAccountButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleClick = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok) throw new Error(`Logout failed (${res.status})`);
      window.location.assign(loginUrl);
    } catch {
      setError('Could not sign you out. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="text-sm">
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className="text-gray-700 underline underline-offset-2 hover:text-gray-900 disabled:opacity-60"
      >
        {busy ? 'Signing out…' : 'Not you? Use a different account'}
      </button>
      {error && (
        <p role="alert" className="mt-1 text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
