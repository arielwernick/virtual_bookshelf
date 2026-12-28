import { canonicalShareSlugFor } from '@/lib/utils/slug';
import { findPublicShelf } from './loadPublicShelf';

/**
 * Where a `/s/<param>?query` request should go, query string included, or
 * null when the URL is already canonical or the shelf isn't public.
 *
 * The shelf page redirects bare tokens and old slugs itself, but it is cached
 * without looking at the query string: reading it there would make every shelf
 * page dynamic. Middleware calls this instead, only when there is a query
 * string to keep (issue #463).
 */
export async function shareRedirectPath(param: string, search: string): Promise<string | null> {
  // Null for private shelves too, so a redirect never reveals their names
  const shelf = await findPublicShelf(param);
  if (!shelf) return null;

  const slug = canonicalShareSlugFor(param, shelf.name, shelf.share_token);
  return slug ? `/s/${slug}${search}` : null;
}
