import type { Metadata } from 'next';
import Link from 'next/link';
import { StudioLinkForm } from './StudioLinkForm';

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://virtualbookshelf.app';
const path = '/studio';
const title = 'BookTok Studio — Film a 3D Tour of Any Shelf';
const description =
  'Paste a public Virtual Bookshelf link to open it as a 3D bookcase. Pick Warm Oak, Dark Academia, Twilight, or Studio, then run a Shelf Tour to screen-record for TikTok or Reels.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, type: 'website', url: `${baseUrl}${path}`, siteName: 'Virtual Bookshelf' },
  twitter: { card: 'summary', title, description },
};

const STEPS = [
  { title: 'Copy a public link', body: 'Open a shelf’s Share menu and copy its link. The shelf must be public.' },
  { title: 'Pick a bookcase', body: 'Warm Oak, Dark Academia, Twilight, or Studio. Hover a spine to pull it out.' },
  { title: 'Run a Shelf Tour', body: 'Each book turns to face the camera with its rating and note. Screen-record it.' },
];

/**
 * BookTok Studio entry: paste a public shelf link, get the 3D view.
 *
 * The 3D bookcase lives only here, away from everyday shelf pages.
 */
export default function StudioPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-300 mb-3">BookTok Studio</p>
        <h1 className="text-3xl sm:text-4xl font-bold mb-4">Film a 3D tour of any shelf</h1>
        <p className="text-gray-300 mb-10">
          Paste a public shelf link to open it as an interactive 3D bookcase, ready for your next BookTok.
        </p>

        <StudioLinkForm />

        <ol className="mt-14 grid gap-6 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <p className="text-amber-300 text-sm font-semibold mb-1">{i + 1}. {step.title}</p>
              <p className="text-sm text-gray-400">{step.body}</p>
            </li>
          ))}
        </ol>

        <p className="mt-14 text-sm text-gray-400">
          No shelf yet?{' '}
          <Link href="/" className="text-white underline underline-offset-2 hover:text-amber-200">
            Make one free on Virtual Bookshelf
          </Link>
        </p>
      </main>
    </div>
  );
}
