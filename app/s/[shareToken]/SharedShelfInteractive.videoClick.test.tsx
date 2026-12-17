import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode, MouseEvent } from 'react';
import { createMockItem } from '@/test/utils/mocks';
import { ItemCardStatic } from '@/components/shelf/ItemCardStatic';
import { SharedShelfInteractive } from './SharedShelfInteractive';

// Stand-in for next/link with the part that matters here: its own click
// handler navigates (and calls preventDefault) unless the event was already
// prevented, and it leaves modified clicks to the browser.
const navigate = vi.fn();
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children?: ReactNode }) => (
    <a
      href={href}
      {...rest}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (e.defaultPrevented) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(href);
      }}
    >
      {children}
    </a>
  ),
}));

vi.mock('@/components/shelf/ItemModal', () => ({
  ItemModal: ({ item, isOpen }: { item: { title: string } | null; isOpen: boolean }) =>
    isOpen && item ? <div role="dialog">{item.title}</div> : null,
}));

const video = createMockItem({
  id: 'v1',
  type: 'video',
  title: 'A Talk',
  external_url: 'https://www.youtube.com/watch?v=7Z6x-Ov1smU',
});

function renderComponent() {
  return render(
    <SharedShelfInteractive items={[video]}>
      <ItemCardStatic item={video} />
    </SharedShelfInteractive>
  );
}

describe('SharedShelfInteractive video cards', () => {
  beforeEach(() => {
    navigate.mockReset();
  });

  describe('Interactions', () => {
    it('opens the item window when the thumbnail watch link is clicked', async () => {
      renderComponent();

      await userEvent.click(screen.getByRole('link', { name: 'Watch A Talk' }));

      expect(screen.getByRole('dialog')).toHaveTextContent('A Talk');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('leaves a cmd-click on the thumbnail to the link, for a new tab', () => {
      renderComponent();

      fireEvent.click(screen.getByRole('link', { name: 'Watch A Talk' }), { metaKey: true });

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
