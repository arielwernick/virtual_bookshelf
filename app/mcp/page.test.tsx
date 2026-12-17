import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import McpPage, { metadata } from './page';
import { getAllGuides } from '@/lib/utils/guides';

function renderComponent() {
  return render(<McpPage />);
}

describe('McpPage', () => {
  describe('Rendering', () => {
    it('shows the MCP server URL that the route handler serves', () => {
      const { container } = renderComponent();

      expect(container.textContent).toContain('/api/mcp/mcp');
    });

    it('gives setup steps for Claude, ChatGPT, Claude Code and other clients', () => {
      renderComponent();

      expect(screen.getByRole('heading', { name: /^Claude \(/ })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'ChatGPT' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Claude Code' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /other MCP clients/ })).toBeInTheDocument();
    });

    it('links to the footer pages, including itself', () => {
      renderComponent();

      expect(screen.getByRole('link', { name: 'MCP' })).toHaveAttribute('href', '/mcp');
    });

    it('sets its own Twitter card instead of the homepage text', () => {
      expect(metadata.twitter).toMatchObject({ title: metadata.title });
    });

    it('provides one-click copy buttons for the server URL and client snippets (#397)', () => {
      renderComponent();

      expect(screen.getByRole('button', { name: 'Copy MCP server URL' })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /^Copy / }).length).toBeGreaterThanOrEqual(5);
    });

    it('embeds the looping MCP build demo clip (#420, #421)', () => {
      const { container } = renderComponent();

      const video = container.querySelector('video');
      expect(video).not.toBeNull();
      expect(video).toHaveAttribute('src', '/videos/mcp-build.mp4');
      expect(video).toHaveAttribute('poster', '/videos/mcp-build-poster.jpg');
    });
  });

  describe('Edge Cases', () => {
    it('links to a guide that exists', () => {
      renderComponent();
      const slugs = getAllGuides().map((guide) => guide.slug);
      const href = screen.getByRole('link', { name: /have an AI agent build your bookshelf/ }).getAttribute('href');

      expect(slugs.map((slug) => `/guides/${slug}`)).toContain(href);
    });
  });
});
