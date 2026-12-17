import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LANDING_PAGES, RelatedLandingPages } from './RelatedLandingPages';

function renderComponent(currentPath: string) {
  return render(<RelatedLandingPages currentPath={currentPath} />);
}

describe('RelatedLandingPages', () => {
  describe('Rendering', () => {
    it.each(LANDING_PAGES.map((page) => page.href))(
      'links to all sibling landing pages except the current path (%s)',
      (currentPath) => {
        renderComponent(currentPath);

        const links = screen.getAllByRole('link');
        const hrefs = links.map((link) => link.getAttribute('href'));

        expect(hrefs).toHaveLength(LANDING_PAGES.length - 1);
        expect(hrefs).not.toContain(currentPath);
        for (const page of LANDING_PAGES) {
          if (page.href !== currentPath) {
            expect(hrefs).toContain(page.href);
          }
        }
      }
    );
  });
});
