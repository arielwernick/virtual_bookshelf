import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

// The real form talks to search APIs. A stand-in with one button is enough to
// drive the modal: clicking it reports an item as added.
vi.mock('@/components/shelf/AddItemForm', () => ({
  AddItemForm: ({ onItemAdded }: { onItemAdded: (item?: { id: string; title: string }) => void }) => (
    <button onClick={() => onItemAdded({ id: 'item-1', title: 'Deep Work' })}>Add a test item</button>
  ),
}));

import { AddItemModal, OPEN_SHELF_DELAY_MS } from './AddItemModal';

function renderComponent(props: Partial<React.ComponentProps<typeof AddItemModal>> = {}) {
  const onItemAdded = vi.fn();
  const onClose = vi.fn();
  render(
    <AddItemModal
      isOpen
      onClose={onClose}
      shelfId="shelf-1"
      shelfName="Favorite Books"
      onItemAdded={onItemAdded}
      {...props}
    />
  );
  return { onItemAdded, onClose };
}

describe('AddItemModal', () => {
  beforeEach(() => {
    push.mockReset();
  });

  describe('Rendering', () => {
    it('invites the first item, with a real apostrophe', () => {
      renderComponent();

      expect(screen.getByText("Let's add your first item ✨")).toBeInTheDocument();
      expect(screen.queryByText(/&apos;/)).not.toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
  });

  describe('Interactions', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('confirms the first add, then opens the edit page, with no note prompt', () => {
      vi.useFakeTimers();
      const { onItemAdded } = renderComponent();

      fireEvent.click(screen.getByRole('button', { name: 'Add a test item' }));

      expect(screen.getByRole('status')).toHaveTextContent('Added “Deep Work” to your shelf.');
      expect(screen.getByRole('status')).toHaveTextContent('Opening your shelf…');
      expect(screen.queryByLabelText(/Why this one\?/)).not.toBeInTheDocument();
      // The form and the footer buttons go away, so the add reads as finished
      expect(screen.queryByRole('button', { name: 'Add a test item' })).not.toBeInTheDocument();
      expect(screen.queryByTestId('modal-footer')).not.toBeInTheDocument();
      expect(onItemAdded).toHaveBeenCalledTimes(1);
      expect(push).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(OPEN_SHELF_DELAY_MS);
      });

      expect(push).toHaveBeenCalledTimes(1);
      expect(push).toHaveBeenCalledWith('/shelf/shelf-1/edit');
    });

    it('does not navigate if the window is closed before the delay', () => {
      vi.useFakeTimers();
      const { unmount } = render(
        <AddItemModal isOpen onClose={vi.fn()} shelfId="shelf-1" shelfName="Favorite Books" onItemAdded={vi.fn()} />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Add a test item' }));
      unmount();
      act(() => {
        vi.advanceTimersByTime(OPEN_SHELF_DELAY_MS);
      });

      expect(push).not.toHaveBeenCalled();
    });

    it('pins its buttons in the modal footer, outside the scrolling form (#369)', () => {
      renderComponent();

      const footer = screen.getByTestId('modal-footer');
      expect(footer).toContainElement(screen.getByRole('button', { name: 'View Empty Shelf' }));
      expect(footer).toContainElement(screen.getByRole('button', { name: 'Add Items Later' }));
      expect(screen.getByTestId('modal-body')).not.toContainElement(footer);
    });

    it('with nothing added, the buttons view the empty shelf or close', async () => {
      const { onClose } = renderComponent();

      await userEvent.click(screen.getByRole('button', { name: 'View Empty Shelf' }));
      expect(push).toHaveBeenCalledWith('/shelf/shelf-1');

      await userEvent.click(screen.getByRole('button', { name: 'Add Items Later' }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
