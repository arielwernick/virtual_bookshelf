import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadPublicShelf } from '@/lib/shelf/loadPublicShelf';
import { redactItemForPublic } from '@/lib/shelf/publicShelf';
import { buildSharePath } from '@/lib/utils/slug';
import { parseBookcaseStyle } from '@/lib/utils/spineStyle';
import { StudioShelf } from './StudioShelf';

interface PageProps {
  params: Promise<{ shareToken: string }>;
  searchParams: Promise<{ style?: string | string[] }>;
}

// Dedupe the lookup shared by generateMetadata and the page render.
const getStudioShelf = cache(loadPublicShelf);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { shareToken } = await params;
  const data = await getStudioShelf(shareToken);
  if (!data) {
    return { title: 'Shelf Not Found', robots: { index: false } };
  }
  // The shelf's own /s/ page is the one search engines should index.
  return {
    title: `${data.shelf.name} · BookTok Studio`,
    robots: { index: false, follow: true },
    alternates: { canonical: buildSharePath(data.shelf.name, data.shelf.share_token) },
  };
}

/**
 * BookTok Studio for one public shelf: the 3D bookcase with style picker and
 * Shelf Tour. Uses the same visibility rule as /s/: private or missing
 * shelves answer 404.
 */
export default async function StudioShelfPage({ params, searchParams }: PageProps) {
  const [{ shareToken }, { style }] = await Promise.all([params, searchParams]);
  const data = await getStudioShelf(shareToken);
  if (!data) notFound();

  const items = data.items.map(redactItemForPublic);

  return (
    <StudioShelf
      shelfName={data.shelf.name}
      sharePath={buildSharePath(data.shelf.name, data.shelf.share_token)}
      items={items}
      initialStyle={parseBookcaseStyle(Array.isArray(style) ? style[0] : style)}
    />
  );
}
