import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMockItem } from '@/test/utils/mocks';
import { SharedShelfInteractive } from './SharedShelfInteractive';

vi.mock('@/components/shelf/ItemModal', () => ({ ItemModal: () => null }));

const items = [
  createMockItem({ id: 'v1', type: 'video', title: 'A Talk' }),
  createMockItem({ id: 'l1', type: 'link', title: 'An Article' }),
];

function renderComponent(shelfItems = items) {
  return render(
    <SharedShelfInteractive items={shelfItems}>
      <p>server-rendered grid</p>
    </SharedShelfInteractive>
  );
}

describe('SharedShelfInteractive', () => {
  describe('Rendering', () => {
    it('shows filter tabs on a mixed shelf, with the server grid under "All"', () => {
      renderComponent();

      expect(screen.getByRole('button', { name: 'Videos (1)' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Links (1)' })).toBeInTheDocument();
      expect(screen.getByText('server-rendered grid')).toBeInTheDocument();
    });

    it('shows no tabs on a single-kind shelf', () => {
      renderComponent([items[0]]);
      expect(screen.queryByRole('button', { name: /\(\d+\)/ })).not.toBeInTheDocument();
    });
  });

  describe('Interactions', () => {
    it('shows only the chosen kind', async () => {
      renderComponent();

      await userEvent.click(screen.getByRole('button', { name: 'Links (1)' }));

      expect(screen.queryByText('server-rendered grid')).not.toBeInTheDocument();
      expect(screen.getAllByText('An Article').length).toBeGreaterThan(0);
      expect(screen.queryByText('A Talk')).not.toBeInTheDocument();
    });

    it('renders 3D Spines on public shelves without leaking editor-only Shelf Tour or 9:16 Reel controls', async () => {
      renderComponent();

      await userEvent.click(screen.getByRole('button', { name: /3D Spines/i }));

      expect(screen.getByTestId('spine-bookshelf')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Shelf Tour/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /9:16 Reel/i })).not.toBeInTheDocument();
      expect(screen.queryByTestId('shelf-tour-card')).not.toBeInTheDocument();
    });
  });
});
