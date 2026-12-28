import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Guide } from '@/lib/types/shelf';
import GuidesPage, { metadata } from './page';

vi.mock('@/lib/utils/guides', () => ({
  getAllGuides: (): Guide[] => [
    {
      slug: 'my-guide',
      question: 'How do you do it?',
      description: 'A description.',
      answer: 'The direct answer.',
      updated: new Date('2026-11-05'),
      shelf: { token: 'abc123', label: 'A shelf' },
      faq: [],
      body: '',
    },
  ],
}));

function renderComponent() {
  return render(<GuidesPage />);
}

describe('GuidesPage', () => {
  describe('Rendering', () => {
    it('lists the guides', () => {
      renderComponent();
      expect(screen.getByRole('link', { name: /how do you do it\?/i })).toHaveAttribute('href', '/guides/my-guide');
    });

    it('links to the example shelves (#389)', () => {
      renderComponent();
      expect(screen.getByRole('link', { name: /living room bookcase/i })).toHaveAttribute(
        'href',
        '/s/a-living-room-bookcase-recreated-fS4PKFDP'
      );
    });

    it('ends with a sign-up call to action', () => {
      renderComponent();
      expect(screen.getByRole('link', { name: 'Create your shelf — free' })).toHaveAttribute('href', '/signup');
    });

    it('has no empty links', () => {
      const { container } = renderComponent();
      container.querySelectorAll('a').forEach((a) => expect(a.getAttribute('href')).toBeTruthy());
    });
  });

  describe('Metadata', () => {
    it('sets Twitter card text to match Open Graph, not the homepage', () => {
      expect(metadata.twitter).toMatchObject({
        title: metadata.openGraph?.title,
        description: metadata.openGraph?.description,
      });
    });
  });
});
