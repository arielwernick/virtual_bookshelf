import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import EmbedAnywherePage from './page';

function renderComponent() {
  return render(<EmbedAnywherePage />);
}

describe('EmbedAnywherePage', () => {
  describe('Edge Cases', () => {
    it('promises only what the share menu offers: no theme or accent picker (#361)', () => {
      const { container } = renderComponent();
      const html = container.innerHTML.toLowerCase();

      expect(html).not.toContain('accent color');
      expect(html).not.toMatch(/light or dark theme/);
      expect(html).toContain('transparent background');
    });
  });
});
