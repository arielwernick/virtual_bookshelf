import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { EmbedShelf } from './EmbedShelf';

let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useParams: () => ({ shareToken: 'tok-123' }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/components/ViewBeacon', () => ({
  ViewBeacon: () => null,
}));

vi.mock('@vercel/analytics', () => ({
  track: vi.fn(),
}));

describe('EmbedShelf Ex Libris Peek & Shelf Chameleon', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
  });

  it('renders a 32px peek Pip linking to Paste-a-List with Ex Libris hover copy', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          name: 'Audio Room',
          items: [
            {
              id: 'i1',
              shelf_id: 's1',
              user_id: null,
              type: 'podcast',
              title: 'Acquired',
              creator: 'Ben & David',
              image_url: null,
              external_url: null,
              notes: null,
              rating: null,
              order_index: 0,
              created_at: new Date(),
              updated_at: new Date(),
            },
          ],
        },
      }),
    }) as unknown as typeof fetch;

    const { container } = render(<EmbedShelf />);

    const link = await screen.findByRole('link', {
      name: /Make a shelf like this on Virtual Bookshelf/i,
    });
    expect(link).toHaveAttribute(
      'href',
      '/?utm_source=embed&utm_medium=pip_exlibris&flow=paste'
    );
    expect(screen.getByText('Make a shelf like this →')).toBeInTheDocument();

    const pipSvg = link.querySelector('svg[data-state="peek"]');
    expect(pipSvg).toBeInTheDocument();
    expect(pipSvg).toHaveAttribute('width', '32');
    expect(pipSvg).toHaveAttribute('height', '32');
    expect(pipSvg).toHaveAttribute('data-palette', 'oxblood');
    expect(container.querySelector('.pip-peek-trigger')).toBeInTheDocument();
  });

  it('applies custom accent hex override from query params', async () => {
    mockSearchParams = new URLSearchParams('accent=336699');
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          name: 'Book Club',
          items: [
            {
              id: 'i2',
              shelf_id: 's1',
              user_id: null,
              type: 'book',
              title: 'Dune',
              creator: 'Frank Herbert',
              image_url: null,
              external_url: null,
              notes: null,
              rating: null,
              order_index: 0,
              created_at: new Date(),
              updated_at: new Date(),
            },
          ],
        },
      }),
    }) as unknown as typeof fetch;

    render(<EmbedShelf />);

    const link = await screen.findByRole('link', {
      name: /Make a shelf like this on Virtual Bookshelf/i,
    });
    const stops = link.querySelectorAll('stop');
    const stopColors = Array.from(stops).map((s) => s.getAttribute('stop-color'));
    expect(stopColors).toContain('#336699');
  });

  it('renders sleepy Pip when embedded shelf is not found', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ success: false }),
    }) as unknown as typeof fetch;

    const { container } = render(<EmbedShelf />);

    await waitFor(() => expect(screen.getByText('Shelf not found')).toBeInTheDocument());
    expect(container.querySelector('svg[data-state="sleepy"]')).toBeInTheDocument();
  });
});
