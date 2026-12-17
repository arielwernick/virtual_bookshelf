'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const PRIMARY =
  'inline-block px-8 py-3.5 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-all font-medium text-lg shadow-md hover:shadow-lg';

// Both CTAs mount together; share one request between them. Cleared once it
// settles, so a later visit to the homepage checks again.
let inFlight: Promise<boolean> | null = null;

function fetchSignedIn(): Promise<boolean> {
  inFlight ??= fetch('/api/auth/me')
    .then((res) => res.json())
    .then((data) => data.authenticated === true)
    .catch(() => false)
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/**
 * Whether the visitor is signed in. `false` until the check finishes, so the
 * server-rendered page (and crawlers) get the signed-out buttons, and the
 * homepage stays static.
 */
function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchSignedIn().then((value) => {
      if (!cancelled) setSignedIn(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return signedIn;
}

/** Hero buttons: sign up and sign in, or a way back to the dashboard. */
export function HeroAuthCta() {
  const signedIn = useSignedIn();

  if (signedIn) {
    return (
      <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link href="/dashboard" className={PRIMARY}>
          Go to your dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
      <Link href="/signup" className={PRIMARY}>
        Create your shelf
      </Link>
      <Link
        href="/login"
        className="inline-block px-8 py-3.5 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 font-medium text-lg"
      >
        Sign in
      </Link>
    </div>
  );
}

/** Closing call to action at the bottom of the homepage. */
export function FinalAuthCta() {
  const signedIn = useSignedIn();

  if (signedIn) {
    return (
      <div className="mt-7">
        <Link href="/dashboard" className={PRIMARY}>
          Go to your dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-7">
      <Link href="/signup" className={PRIMARY}>
        Create your shelf
      </Link>
      <p className="mt-5 text-sm text-gray-600 dark:text-gray-400">
        Already have an account?{' '}
        <Link href="/login" className="text-gray-900 dark:text-gray-100 hover:underline font-medium">
          Sign in
        </Link>
      </p>
    </div>
  );
}
