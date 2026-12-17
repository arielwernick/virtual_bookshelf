import type { Metadata } from 'next';
import Link from 'next/link';
import { BooktokSpineDemo } from '@/components/landing/BooktokSpineDemo';
import { RelatedLandingPages } from '@/components/landing/RelatedLandingPages';
import { SiteFooter } from '@/components/legal/SiteFooter';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { getItemsByShelfId, getShelfByShareToken } from '@/lib/db/queries';
import type { Item } from '@/lib/types/shelf';
import { breadcrumbJsonLd, faqPageJsonLd, type FaqItem } from '@/lib/utils/landingSchema';
import { createLogger } from '@/lib/utils/logger';
import { buildSharePath } from '@/lib/utils/slug';
import { appendShelfViewParams } from '@/lib/utils/spineStyle';

const logger = createLogger('BooktokBookshelfPage');

// Re-read the showcase shelf at most hourly so edits to it show up without a deploy.
export const revalidate = 3600;

/**
 * Share token of the public "My 2026 BookTok Shelf" that powers the live
 * 3D demo. Edit that shelf (on the site or over MCP) to change the demo.
 */
const BOOKTOK_SHOWCASE_SHARE_TOKEN = 'enZBpCbm';

interface ShowcaseShelf {
  name: string;
  sharePath: string;
  items: Item[];
}

async function getShowcaseShelf(): Promise<ShowcaseShelf | null> {
  try {
    const shelf = await getShelfByShareToken(BOOKTOK_SHOWCASE_SHARE_TOKEN);
    if (!shelf || !shelf.is_public) return null;

    const items = await getItemsByShelfId(shelf.id);
    if (items.length === 0) return null;

    return { name: shelf.name, sharePath: buildSharePath(shelf.name, shelf.share_token), items };
  } catch (error) {
    logger.errorWithException('Failed to load BookTok showcase shelf', error);
    return null;
  }
}

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://virtualbookshelf.app';
const path = '/booktok-bookshelf';

const description =
  'Build an aesthetic 3D virtual bookshelf for BookTok. Switch between Warm Oak, Dark Academia, Twilight, and Studio bookcases, show annotated sticky tabs and 5-star gold foil picks, and run a 1-click Shelf Tour.';

export const metadata: Metadata = {
  title: '3D Virtual Bookshelf for BookTok — Interactive Spines & Shelf Tour',
  description,
  alternates: { canonical: path },
  openGraph: {
    title: '3D Virtual Bookshelf for BookTok — Interactive Spines & Shelf Tour',
    description,
    type: 'website',
    url: `${baseUrl}${path}`,
    siteName: 'Virtual Bookshelf',
    images: [{ url: `${baseUrl}/api/og/landing?v=2`, width: 1200, height: 630, alt: 'Virtual Bookshelf 3D Spines for BookTok' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '3D Virtual Bookshelf for BookTok — Interactive Spines & Shelf Tour',
    description,
    images: [`${baseUrl}/api/og/landing?v=2`],
  },
};

const FAQ: FaqItem[] = [
  {
    q: 'How do I make an aesthetic 3D virtual bookshelf for BookTok?',
    a: 'Create a free shelf on Virtual Bookshelf, search your favorite books (or paste your reading list on /import), add star ratings and short annotation notes, then switch the view to 3D Spines and pick Warm Oak, Dark Academia, Twilight, or Studio.',
  },
  {
    q: 'How do I film a BookTok bookshelf tour with it?',
    a: 'Switch any shelf to 3D Spines and click Shelf Tour. It smoothly pulls each book off the shelf in 3D, turns the cover toward the viewer, and highlights your star rating and quote so you can screen-record a clean tour for TikTok or Reels.',
  },
  {
    q: 'What are the little colorful tabs on top of the book spines?',
    a: 'Whenever you add a curator note or review to a book, Virtual Bookshelf automatically places BookTok-style sticky annotation tabs peeking out of the top pages of that book. 5-star favorites also receive a subtle gold foil star on the spine.',
  },
  {
    q: 'Can I put reading playlists or book podcasts on the same 3D shelf?',
    a: 'Yes. Albums appear as slim vinyl LP jackets beside your books, and podcasts appear as audio cases — so your BookTok shelf can include your reading soundtrack right next to your favorite novels.',
  },
  {
    q: 'Can I put my 3D virtual bookshelf in my TikTok bio or Notion?',
    a: 'Yes. In the Share menu, select 3D Spines and your bookcase aesthetic to copy a direct ?view=spines link for your TikTok bio, or an embed snippet for Notion, Substack, or your website.',
  },
  {
    q: 'Is Virtual Bookshelf free?',
    a: 'Yes — creating shelves, using 3D Spines and Shelf Tour, sharing links, and embedding are all free with no ads.',
  },
];

const BOOKTOK_IDEAS = [
  {
    hook: '"Guess my personality from my 3D shelf"',
    why: 'High comment velocity — switch to Dark Academia or Twilight, hit Shelf Tour, and let viewers debate your 5-star gold-foil picks in the comments.',
  },
  {
    hook: '"Books I annotated so hard they needed page tabs"',
    why: 'Every item with a curator note gets visible colorful sticky tabs on top of the spine. Tap each tabbed spine to reveal your hottest take.',
  },
  {
    hook: '"My 2026 5-star bookshelf + reading soundtrack"',
    why: 'Mix books with your Spotify reading playlist album on one shelf — viewers click your bio link to explore and play the soundtrack inline.',
  },
];

const jsonLd = [
  faqPageJsonLd(FAQ),
  breadcrumbJsonLd([
    { name: 'Home', url: baseUrl },
    { name: 'BookTok 3D Bookshelf', url: `${baseUrl}${path}` },
  ]),
];

export default async function BooktokBookshelfPage() {
  const showcase = await getShowcaseShelf();

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900 flex flex-col">
      {jsonLd.map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-18 pb-10 text-center">
          <Breadcrumbs
            align="center"
            className="mb-6"
            items={[
              { label: 'Home', href: '/' },
              { label: 'BookTok 3D Bookshelf' },
            ]}
          />

          <p className="inline-flex items-center gap-2 rounded-full border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/40 pl-1.5 pr-3.5 py-1 text-xs font-semibold text-amber-900 dark:text-amber-200 mb-4">
            <span className="rounded-full bg-amber-900/10 dark:bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
              Beta
            </span>
            <span>Interactive 3D Spines · Built for BookTok</span>
          </p>

          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-gray-100 mb-4 tracking-tight">
            Your aesthetic 3D virtual bookshelf — ready for BookTok
          </h1>
          <p className="text-gray-600 dark:text-gray-400 text-lg sm:text-xl max-w-2xl mx-auto">
            Hover a spine to pull it off the shelf, flip between Dark Academia, Warm Oak, and Twilight
            bookcases, and run a 1-click <strong>Shelf Tour</strong> for your next video.
          </p>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/signup"
              className="inline-block px-8 py-3.5 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-all font-medium text-lg shadow-md hover:shadow-lg"
            >
              Build your 3D shelf — free
            </Link>
            <Link
              href="/import"
              className="inline-block px-6 py-3.5 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 font-medium text-lg"
            >
              Paste a book list first →
            </Link>
          </div>
        </section>

        {/* Live Interactive 3D Demo (a real public shelf) */}
        {showcase && (
          <section aria-labelledby="live-demo-heading" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24">
            <h2 id="live-demo-heading" className="sr-only">
              Interactive 3D Spine Bookshelf Demo
            </h2>
            <BooktokSpineDemo items={showcase.items} shelfName={showcase.name} />
            <p className="mt-3 text-center text-xs text-gray-500 dark:text-gray-400">
              Try switching bookcase themes above or tapping <strong>Shelf Tour</strong> · Books with sticky tabs include curator annotations ·{' '}
              <Link
                href={appendShelfViewParams(showcase.sharePath, 'spines', 'dark-academia')}
                className="underline underline-offset-2 hover:text-gray-700 dark:hover:text-gray-200"
              >
                Open this shelf
              </Link>
            </p>
          </section>
        )}

        {/* BookTok Formats That Hit the Feed */}
        <section aria-labelledby="formats-heading" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div className="text-center mb-10">
            <h2 id="formats-heading" className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
              Three BookTok formats built right in
            </h2>
            <p className="mt-2 text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              Every shelf link works in your TikTok bio, embeds in Notion, and turns into a screen-recordable tour.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {BOOKTOK_IDEAS.map((idea) => (
              <div
                key={idea.hook}
                className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white/75 dark:bg-gray-900/60 p-6 shadow-xs"
              >
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-base">
                  {idea.hook}
                </h3>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  {idea.why}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Seasonal BookTok Guides & Live Examples */}
        <section aria-labelledby="booktok-guides-heading" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div className="text-center mb-8">
            <h2 id="booktok-guides-heading" className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
              Step-by-step BookTok guides
            </h2>
            <p className="mt-2 text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              Start with our year-end wrap-up and TBR guides — each includes a live shelf you can explore in 3D Spines.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white/75 dark:bg-gray-900/60 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-lg">
                  <Link href="/guides/how-to-make-a-reading-wrap-up" className="hover:underline">
                    How to make a reading wrap-up of your year
                  </Link>
                </h3>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  Pick your 5–10 standout reads, hand out one-line awards (&ldquo;most tears&rdquo;, &ldquo;stayed up latest&rdquo;), add your reading soundtrack, and share one link.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-medium">
                <Link
                  href="/guides/how-to-make-a-reading-wrap-up"
                  className="text-gray-900 dark:text-gray-100 hover:underline"
                >
                  Read guide →
                </Link>
                <Link
                  href="/s/2026-reading-wrap-up-XMeWE7tB?view=spines&style=dark-academia"
                  className="text-amber-800 dark:text-amber-300 hover:underline"
                >
                  See 2026 Wrap-Up in 3D Spines
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white/75 dark:bg-gray-900/60 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-lg">
                  <Link href="/guides/how-to-make-a-tbr-list-you-will-actually-read" className="hover:underline">
                    How to make a TBR list you&apos;ll actually read
                  </Link>
                </h3>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  Build a focused 6–12 book TBR where every pick has a mood and a plan, then film a quick shelf tour for your next post.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-medium">
                <Link
                  href="/guides/how-to-make-a-tbr-list-you-will-actually-read"
                  className="text-gray-900 dark:text-gray-100 hover:underline"
                >
                  Read guide →
                </Link>
                <Link
                  href="/s/2027-tbr-six-books-for-the-year-dMPwNReJ?view=spines"
                  className="text-amber-800 dark:text-amber-300 hover:underline"
                >
                  See 2027 TBR in 3D Spines
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq-heading" className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <h2 id="faq-heading" className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight text-center mb-10">
            BookTok virtual bookshelf FAQ
          </h2>
          <dl className="space-y-8">
            {FAQ.map((item) => (
              <div key={item.q}>
                <dt className="font-semibold text-gray-900 dark:text-gray-100 text-base sm:text-lg">
                  {item.q}
                </dt>
                <dd className="mt-2 text-gray-600 dark:text-gray-400 leading-relaxed">
                  {item.a}
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <RelatedLandingPages currentPath={path} />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
