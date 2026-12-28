import { NextRequest, NextResponse } from 'next/server';
import { createLogger } from '@/lib/utils/logger';
import { loadPublicShelf } from '@/lib/shelf/loadPublicShelf';
import { redactItemForPublic } from '@/lib/shelf/publicShelf';

const logger = createLogger('ShelfShare');

/**
 * GET: Fetch a public shelf by share token
 * No authentication required - these are public shelves
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ shareToken: string }> }
) {
  try {
    const { shareToken } = await params;

    // Accepts a bare token or "<name-slug>-<token>", like /s/[shareToken].
    // Unpublished shelves 404 (matching /s/[shareToken] and the OG route)
    // rather than 403, so their existence isn't leaked
    const loaded = await loadPublicShelf(shareToken);
    if (!loaded) {
      return NextResponse.json(
        { success: false, error: 'Shelf not found' },
        { status: 404 }
      );
    }

    const { shelf, items } = loaded;

    return NextResponse.json(
      {
        success: true,
        data: {
          // Explicit fields only: no owner id, no internal shelf id (#285)
          name: shelf.name,
          description: shelf.description,
          // The bare token, so an embed opened by its slug counts its views
          share_token: shelf.share_token,
          items: items.map(redactItemForPublic),
          created_at: shelf.created_at,
        },
      },
      {
        headers: {
          // Public data: let the CDN serve embeds without hitting the
          // function/DB. Fresh for 60s, then served stale while revalidating.
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (error) {
    logger.errorWithException('Failed to fetch shared shelf', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch shelf' },
      { status: 500 }
    );
  }
}
