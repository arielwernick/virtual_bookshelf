import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Guide } from '@/lib/types/shelf';
import GuidePage, { generateMetadata, generateStaticParams } from './page';
import { getAllGuides, getGuide } from '@/lib/utils/guides';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

vi.mock('@/lib/utils/guides', () => ({
  getAllGuides: vi.fn(),
  getGuide: vi.fn(),
}));

function createMockGuide(overrides: Partial<Guide> = {}): Guide {
  return {
    slug: 'my-guide',
    question: 'How do you do it?',
    description: 'A description.',
    answer: 'The direct answer.',
    updated: new Date('2026-11-05'),
    shelf: { token: 'abc123', label: 'A shelf' },
    faq: [{ q: 'A question?', a: 'An answer.' }],
    body: '## How to do it\n\n1. **First** step\n\n<script>alert(1)</script>',
    ...overrides,
  };
}

async function renderPage(guide: Guide | null = createMockGuide()) {
  vi.mocked(getGuide).mockReturnValue(guide);
  const page = await GuidePage({ params: Promise.resolve({ slug: 'my-guide' }) });
  return render(page);
}

function getJsonLdTypes(container: HTMLElement) {
  return [...container.querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => JSON.parse(script.innerHTML)['@type']
  );
}

describe('GuidePage', () => {
  describe('Rendering', () => {
    it('renders the question as the H1, followed by the direct answer', async () => {
      await renderPage();

      expect(screen.getByRole('heading', { level: 1, name: 'How do you do it?' })).toBeInTheDocument();
      expect(screen.getByText('The direct answer.')).toBeInTheDocument();
    });

    it('renders the Markdown steps', async () => {
      await renderPage();

      expect(screen.getByRole('heading', { level: 2, name: 'How to do it' })).toBeInTheDocument();
      expect(screen.getByText('First').tagName).toBe('STRONG');
      expect(screen.getByText('First').closest('ol')).toHaveTextContent('First step');
    });

    it('embeds the live shelf', async () => {
      await renderPage();

      expect(screen.getByTitle('A shelf')).toHaveAttribute('src', expect.stringContaining('/embed/abc123?theme=light'));
    });

    it('links to the shelf page as well as embedding it (#389)', async () => {
      await renderPage();

      expect(screen.getByRole('link', { name: /open a shelf/i })).toHaveAttribute('href', '/s/a-shelf-abc123');
    });

    it('renders the demo video when configured on the guide (#420)', async () => {
      await renderPage(
        createMockGuide({
          demoVideo: {
            src: '/videos/mcp-build.mp4',
            poster: '/videos/mcp-build-poster.jpg',
            caption: 'Asking Claude to build a shelf.',
            ariaLabel: 'Claude MCP build demo',
          },
        })
      );

      expect(screen.getByLabelText('Claude MCP build demo')).toHaveAttribute('src', '/videos/mcp-build.mp4');
      expect(screen.getByText('Asking Claude to build a shelf.')).toBeInTheDocument();
    });

    it('omits the demo video when not configured on the guide', async () => {
      const { container } = await renderPage();

      expect(container.querySelector('video')).toBeNull();
    });

    it('links to Privacy and Terms in the footer', async () => {
      await renderPage();

      expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
      expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
    });

    it('links the CTA to signup', async () => {
      await renderPage();

      expect(screen.getByRole('link', { name: /create your shelf/i })).toHaveAttribute('href', '/signup');
    });

    it('includes Article, FAQ and breadcrumb structured data', async () => {
      const { container } = await renderPage();

      expect(screen.getByText('A question?')).toBeInTheDocument();
      expect(getJsonLdTypes(container)).toEqual(['Article', 'FAQPage', 'BreadcrumbList']);
    });

    it('shows when the guide was last updated, in the page and in the Article markup', async () => {
      const { container } = await renderPage();

      expect(screen.getByText('November 5, 2026').tagName).toBe('TIME');
      expect(screen.getByText('November 5, 2026')).toHaveAttribute('dateTime', '2026-11-05');
      const article = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.innerHTML);
      expect(article).toMatchObject({
        headline: 'How do you do it?',
        dateModified: '2026-11-05T00:00:00.000Z',
        url: expect.stringContaining('/guides/my-guide'),
      });
    });
  });

  describe('Edge Cases', () => {
    it('leaves out the FAQ section and markup when a guide has no FAQ', async () => {
      const { container } = await renderPage(createMockGuide({ faq: [] }));

      expect(screen.queryByRole('heading', { name: /frequently asked/i })).not.toBeInTheDocument();
      expect(getJsonLdTypes(container)).toEqual(['Article', 'BreadcrumbList']);
    });

    it('does not render raw HTML from Markdown', async () => {
      const { container } = await renderPage();

      expect(container.querySelector('main script')).toBeNull();
    });

    it('returns 404 for an unknown guide', async () => {
      await expect(renderPage(null)).rejects.toThrow('NEXT_NOT_FOUND');
    });
  });

  describe('Metadata', () => {
    it('uses the question as the title, with a canonical URL', async () => {
      vi.mocked(getGuide).mockReturnValue(createMockGuide());

      const metadata = await generateMetadata({ params: Promise.resolve({ slug: 'my-guide' }) });

      expect(metadata.title).toBe('How do you do it?');
      expect(metadata.alternates?.canonical).toBe('/guides/my-guide');
    });

    it('sets Twitter card text to match Open Graph, not the homepage', async () => {
      vi.mocked(getGuide).mockReturnValue(createMockGuide());

      const metadata = await generateMetadata({ params: Promise.resolve({ slug: 'my-guide' }) });

      expect(metadata.twitter).toMatchObject({
        title: metadata.openGraph?.title,
        description: metadata.openGraph?.description,
      });
    });

    it('pre-builds every guide', () => {
      vi.mocked(getAllGuides).mockReturnValue([createMockGuide()]);

      expect(generateStaticParams()).toEqual([{ slug: 'my-guide' }]);
    });
  });
});
