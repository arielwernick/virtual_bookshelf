import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { SiteFooter, type SiteFooterProps } from './SiteFooter';

function renderComponent(props: SiteFooterProps = {}) {
  return render(<SiteFooter {...props} />);
}

describe('SiteFooter', () => {
  describe('Rendering', () => {
    it('renders the minimal single-row Footer nav including Guides and Compare (#425)', () => {
      renderComponent();

      const nav = screen.getByRole('navigation', { name: 'Footer' });
      const expectedLinks: [string, string][] = [
        ['Guides', '/guides'],
        ['Compare', '/best-virtual-bookshelf-apps'],
        ['MCP', '/mcp'],
        ['Privacy', '/privacy'],
        ['Terms', '/terms'],
      ];

      expect(within(nav).getAllByRole('link')).toHaveLength(expectedLinks.length);
      for (const [label, href] of expectedLinks) {
        expect(within(nav).getByRole('link', { name: label })).toHaveAttribute('href', href);
      }
    });

    it('renders Back to home on subpages by default', () => {
      renderComponent();

      expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
      expect(screen.queryByRole('link', { name: 'GitHub' })).not.toBeInTheDocument();
    });

    it('renders the GitHub link instead of Back to home on the home variant', () => {
      renderComponent({ variant: 'home' });

      expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
        'href',
        'https://github.com/arielwernick/virtual_bookshelf'
      );
      expect(screen.queryByRole('link', { name: 'Back to home' })).not.toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('supports a narrower 3xl container width for guide and doc pages', () => {
      const { container } = renderComponent({ maxWidth: '3xl' });

      expect(container.querySelector('.max-w-3xl')).not.toBeNull();
    });
  });
});
