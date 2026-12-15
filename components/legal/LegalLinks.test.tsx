import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LegalLinks } from './LegalLinks';

describe('LegalLinks', () => {
  describe('Rendering', () => {
    it('links to Guides, Compare, MCP, Privacy and Terms', () => {
      render(<LegalLinks />);

      expect(screen.getByRole('link', { name: 'Guides' })).toHaveAttribute('href', '/guides');
      expect(screen.getByRole('link', { name: 'Compare' })).toHaveAttribute('href', '/best-virtual-bookshelf-apps');
      expect(screen.getByRole('link', { name: 'MCP' })).toHaveAttribute('href', '/mcp');
      expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
      expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
    });
  });
});
