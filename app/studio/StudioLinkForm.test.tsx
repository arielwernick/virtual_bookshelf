import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

import { StudioLinkForm } from './StudioLinkForm';

function renderComponent() {
  return render(<StudioLinkForm />);
}

describe('StudioLinkForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Interactions', () => {
    it('opens the studio for a pasted shelf link', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.type(screen.getByLabelText('Public shelf link'), 'https://virtualbookshelf.app/s/my-books-Xk9mP2vL');
      await user.click(screen.getByRole('button', { name: 'Open in Studio' }));

      expect(mockPush).toHaveBeenCalledWith('/studio/my-books-Xk9mP2vL');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('shows an error and stays put for a non-shelf link', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.type(screen.getByLabelText('Public shelf link'), 'https://example.com/page');
      await user.click(screen.getByRole('button', { name: 'Open in Studio' }));

      expect(mockPush).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent('doesn’t look like a shelf link');
      expect(screen.getByLabelText('Public shelf link')).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('Edge Cases', () => {
    it('clears the error once the visitor edits the link', async () => {
      const user = userEvent.setup();
      renderComponent();

      await user.click(screen.getByRole('button', { name: 'Open in Studio' }));
      expect(screen.getByRole('alert')).toBeInTheDocument();

      await user.type(screen.getByLabelText('Public shelf link'), 'X');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});
