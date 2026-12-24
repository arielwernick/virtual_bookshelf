/**
 * Parse what a visitor pastes into BookTok Studio into a shelf URL segment.
 *
 * Accepts a public shelf link in any of the forms we hand out:
 *   https://virtualbookshelf.app/s/my-books-Xk9mP2vL
 *   virtualbookshelf.app/s/my-books-Xk9mP2vL?view=spines
 *   /embed/Xk9mP2vL
 *   my-books-Xk9mP2vL
 *   Xk9mP2vL
 *
 * Returns the "<slug>-<token>" (or bare token) segment, which the studio
 * route resolves exactly like /s/ does, or null when the input is not a
 * shelf link. Only the path is read: the host is ignored, so preview and
 * localhost links work too.
 */
const SEGMENT_PATTERN = /^[A-Za-z0-9_-]+$/;
const SHELF_PATH_PATTERN = /\/(?:s|embed|studio)\/([^/?#]+)/;

export function parseStudioShelfInput(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let segment: string;
  const pathMatch = trimmed.match(SHELF_PATH_PATTERN);
  if (pathMatch) {
    segment = pathMatch[1];
  } else if (trimmed.includes('/') || trimmed.includes('.')) {
    // A URL or path, but not one of a shelf
    return null;
  } else {
    segment = trimmed.split(/[?#]/)[0];
  }

  try {
    segment = decodeURIComponent(segment);
  } catch {
    return null;
  }

  return SEGMENT_PATTERN.test(segment) ? segment : null;
}
