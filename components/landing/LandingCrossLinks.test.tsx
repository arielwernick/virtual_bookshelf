import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import GoodreadsAlternativePage from '@/app/goodreads-alternative/page';
import BentoAlternativePage from '@/app/bento-alternative/page';
import LinktreeAlternativePage from '@/app/linktree-alternative/page';
import BooksAndPodcastsPage from '@/app/books-and-podcasts/page';
import BestVirtualBookshelfAppsPage from '@/app/best-virtual-bookshelf-apps/page';
import CurateConferenceResourcesPage from '@/app/curate-conference-resources/page';
import EmbedAnywherePage from '@/app/embed-anywhere/page';
import GuidesPage from '@/app/guides/page';
import { buildSharePath } from '@/lib/utils/slug';
import { EXAMPLE_SHELVES } from './ExampleShelves';
import { LANDING_PAGES } from './RelatedLandingPages';

vi.mock('@/components/landing/LiveShelfExamples', () => ({
  LiveShelfExamples: () => <div data-testid="live-shelf-examples" />,
}));

const ROUTES: { path: string; Component: () => React.ReactElement }[] = [
  { path: '/goodreads-alternative', Component: GoodreadsAlternativePage },
  { path: '/bento-alternative', Component: BentoAlternativePage },
  { path: '/linktree-alternative', Component: LinktreeAlternativePage },
  { path: '/books-and-podcasts', Component: BooksAndPodcastsPage },
  { path: '/best-virtual-bookshelf-apps', Component: BestVirtualBookshelfAppsPage },
  { path: '/curate-conference-resources', Component: CurateConferenceResourcesPage },
  { path: '/embed-anywhere', Component: EmbedAnywherePage },
];

describe('Landing page cross-links, /guides hub, and minimal footer (#425)', () => {
  describe('Rendering', () => {
    it.each(ROUTES.filter(({ path }) => /alternative|books-and|best-/.test(path)))(
      '$path links to every example shelf (#389)',
      ({ Component }) => {
        render(<Component />);
        const section = screen.getByRole('region', { name: 'Example shelves' });
        const hrefs = within(section).getAllByRole('link').map((link) => link.getAttribute('href'));
        expect(hrefs).toEqual(EXAMPLE_SHELVES.map((s) => buildSharePath(s.name, s.token)));
      }
    );

    it.each(ROUTES)('$path cross-links to every sibling landing page without linking to itself', ({ path, Component }) => {
      render(<Component />);

      const relatedNav = screen.getByRole('navigation', { name: 'Related pages' });
      const hrefs = within(relatedNav)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'));

      expect(hrefs).not.toContain(path);
      for (const page of LANDING_PAGES) {
        if (page.href !== path) {
          expect(hrefs).toContain(page.href);
        }
      }

      const footerNav = screen.getByRole('navigation', { name: 'Footer' });
      expect(within(footerNav).getByRole('link', { name: 'Compare' })).toHaveAttribute(
        'href',
        '/best-virtual-bookshelf-apps'
      );
      expect(within(footerNav).getByRole('link', { name: 'Guides' })).toHaveAttribute('href', '/guides');
    });

    it('/guides links to all seven commercial landing pages under Use cases & comparisons', () => {
      render(<GuidesPage />);

      const heading = screen.getByRole('heading', { name: /Use cases & comparisons/i });
      const section = heading.closest('section') as HTMLElement;
      const hrefs = within(section)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'));

      for (const page of LANDING_PAGES) {
        expect(hrefs).toContain(page.href);
      }
    });
  });
});
