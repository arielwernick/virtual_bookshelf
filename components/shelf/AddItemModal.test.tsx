import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

import { AddItemModal } from './AddItemModal';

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
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });
  });

  describe('Interactions', () => {
    it('stays open after each add, names the item and counts them, with no note prompt', async () => {
      const { onItemAdded, onClose } = renderComponent();
      const add = screen.getByRole('button', { name: 'Add a test item' });

      await userEvent.click(add);
      expect(screen.getByRole('status')).toHaveTextContent('Added “Deep Work”');
      expect(screen.getByRole('status')).toHaveTextContent('1 item added');

      await userEvent.click(add);
      expect(screen.getByRole('status')).toHaveTextContent('2 items added');

      expect(screen.queryByLabelText(/Why this one\?/)).not.toBeInTheDocument();
      expect(onItemAdded).toHaveBeenCalledTimes(2);
      expect(onClose).not.toHaveBeenCalled();
      expect(push).not.toHaveBeenCalled();
    });

    it('opens the edit page from Done once something is added', async () => {
      renderComponent();
      expect(screen.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Add a test item' }));
      expect(screen.queryByRole('button', { name: 'Skip for now' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(push).toHaveBeenCalledWith('/shelf/shelf-1/edit');
    });

    it('pins the confirmation and button in the footer, outside the scrolling form (#369, #390)', () => {
      renderComponent();

      const footer = screen.getByTestId('modal-footer');
      expect(footer).toContainElement(screen.getByRole('status'));
      expect(footer).toContainElement(screen.getByRole('button', { name: 'Skip for now' }));
      expect(screen.getByTestId('modal-body')).not.toContainElement(footer);
    });

    it('with nothing added, Skip for now closes the window', async () => {
      const { onClose } = renderComponent();

      await userEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(push).not.toHaveBeenCalled();
    });
  });
});
