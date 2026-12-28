import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ShareModal } from './ShareModal';

vi.mock('@/components/ui/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

function renderComponent(props: Partial<React.ComponentProps<typeof ShareModal>> = {}) {
  const defaults = {
    isOpen: true,
    onClose: vi.fn(),
    shareToken: 'abc12345',
    shelfName: 'My Shelf',
    isPublic: false,
    onPublishToggle: vi.fn().mockResolvedValue(undefined),
  };
  const merged = { ...defaults, ...props };
  const utils = render(<ShareModal {...merged} />);
  return { ...utils, props: merged };
}

describe('ShareModal', () => {
  describe('Rendering', () => {
    it('opens on the Share Link tab', () => {
      renderComponent();
      expect(screen.getByText(/share a read-only link/i)).toBeInTheDocument();
    });

    it.each(['Share Link', 'Embed'])('gives gray text and surfaces a dark variant on the %s tab (#461)', async (tab) => {
      const user = userEvent.setup();
      const { container } = renderComponent();
      await user.click(screen.getByRole('button', { name: tab }));

      // Modal.tsx turns the panel dark, so a light-only color here is unreadable.
      const missing = Array.from(container.querySelectorAll('.p-6, .p-6 *'))
        .map((el) => el.getAttribute('class') ?? '')
        .filter(
          (cls) =>
            (/(^|\s)text-gray-\d/.test(cls) && !/dark:text-/.test(cls)) ||
            (/(^|\s)bg-(white|\w+-50)(\s|$)/.test(cls) && !/dark:bg-/.test(cls))
        );
      expect(missing).toEqual([]);
    });
  });

  describe('Interactions', () => {
    it('stays on the Embed tab after publishing from it', async () => {
      const user = userEvent.setup();
      const { rerender, props } = renderComponent();

      await user.click(screen.getByRole('button', { name: 'Embed' }));
      await user.click(screen.getByRole('button', { name: 'Publish Shelf' }));
      expect(props.onPublishToggle).toHaveBeenCalledWith(true);

      // The parent flips isPublic once the publish request succeeds.
      rerender(<ShareModal {...props} isPublic />);

      expect(screen.getByText('Your shelf is live')).toBeInTheDocument();
      expect(screen.getByText(/embed your bookshelf on your website/i)).toBeInTheDocument();
      expect(screen.getByText(/copy the embed code below/i)).toBeInTheDocument();
      expect(screen.queryByText(/share a read-only link/i)).not.toBeInTheDocument();
    });

    it('stays on the Share Link tab after publishing from it', async () => {
      const user = userEvent.setup();
      const { rerender, props } = renderComponent();

      await user.click(screen.getByRole('button', { name: 'Publish Shelf' }));
      rerender(<ShareModal {...props} isPublic />);

      expect(screen.getByText(/share a read-only link/i)).toBeInTheDocument();
      expect(screen.getByText(/share the link below with anyone/i)).toBeInTheDocument();
    });

    it('generates an email-safe image card snippet for newsletters without iframe or script (#396)', async () => {
      const user = userEvent.setup();
      renderComponent({ isPublic: true, shelfName: 'Books "2026" & More' });

      await user.click(screen.getByRole('button', { name: 'Embed' }));
      await user.selectOptions(screen.getByLabelText('Embed Style'), 'email');

      const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
      expect(textarea.value).toContain('/api/og/abc12345');
      expect(textarea.value).toContain('/s/books-2026-more-abc12345');
      expect(textarea.value).toContain('alt="Books &quot;2026&quot; &amp; More — Virtual Bookshelf"');
      expect(textarea.value).not.toContain('<iframe');
      expect(textarea.value).not.toContain('<script');
    });
  });
});
