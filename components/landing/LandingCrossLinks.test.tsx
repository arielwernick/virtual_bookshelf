import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import GoodreadsAlternativePage from '@/app/goodreads-alternative/page';
import BentoAlternativePage from '@/app/bento-alternative/page';
import LinktreeAlternativePage from '@/app/linktree-alternative/page';
import BooksAndPodcastsPage from '@/app/books-and-podcasts/page';
import BestVirtualBookshelfAppsPage from '@/app/best-virtual-bookshelf-apps/page';
import CurateConferenceResourcesPage from '@/app/curate-conference-resources/page';
import EmbedAnywherePage from '@/app/embed-anywhere/page';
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

describe('Landing page cross-links and shared footer (#425)', () => {
  describe('Rendering', () => {
    it.each(ROUTES)('$path cross-links to every sibling landing page without linking to itself', ({ path, Component }) => {
      render(<Component />);

      const relatedHeading = screen.getByRole('heading', { name: 'More ways to use Virtual Bookshelf' });
      const section = relatedHeading.closest('section') as HTMLElement;
      const hrefs = within(section)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'));

      expect(hrefs).not.toContain(path);
      for (const page of LANDING_PAGES) {
        if (page.href !== path) {
          expect(hrefs).toContain(page.href);
        }
      }

      const footerNav = screen.getByRole('navigation', { name: 'Footer' });
      expect(within(footerNav).getByRole('link', { name: 'Goodreads Alternative' })).toHaveAttribute(
        'href',
        '/goodreads-alternative'
      );
      expect(within(footerNav).getByRole('link', { name: 'Conference Resources' })).toHaveAttribute(
        'href',
        '/curate-conference-resources'
      );
    });
  });
});
