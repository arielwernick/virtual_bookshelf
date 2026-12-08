import { Suspense } from 'react';
import type { Metadata } from 'next';
import LoginClient from './LoginClient';

// Utility page: keep it out of search results (#426).
export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to Virtual Bookshelf to edit and share your shelves.',
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginClient />
    </Suspense>
  );
}
