import { Suspense } from 'react';
import type { Metadata } from 'next';
import SignupClient from './SignupClient';

// Utility page: keep it out of search results (#426).
export const metadata: Metadata = {
  title: 'Create account',
  description: 'Create a free Virtual Bookshelf account to build and share shelves of books, podcasts, music, videos and links.',
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignupClient />
    </Suspense>
  );
}
