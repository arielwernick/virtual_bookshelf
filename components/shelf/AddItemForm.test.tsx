import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AddItemForm } from './AddItemForm';
import { setupFetchMock, mockFetchSuccess, mockFetchError } from '@/test/utils/api';

describe('AddItemForm', () => {
  const mockOnItemAdded = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    setupFetchMock();
  });

  describe('Rendering', () => {
    it('renders type selector buttons', () => {
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      expect(screen.getByRole('button', { name: 'Book' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Podcast' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Music' })).toBeInTheDocument();
    });

    it('lets the type tabs wrap so they fit on a phone (#369)', () => {
      render(<AddItemForm shelfId="shelf-1" onItemAdded={mockOnItemAdded} />);

      expect(screen.getByTestId('item-type-tabs')).toHaveClass('flex-wrap');
    });

    it('renders search input', () => {
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      expect(screen.getByPlaceholderText(/search for books/i)).toBeInTheDocument();
    });

    it('renders manual entry toggle', () => {
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      expect(screen.getByText(/or add manually/i)).toBeInTheDocument();
    });
  });

  describe('Type Selection', () => {
    it('defaults to book type', () => {
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      const bookButton = screen.getByRole('button', { name: 'Book' });
      expect(bookButton.className).toContain('bg-blue-100');
    });

    it('changes to podcast type when clicked', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Podcast' }));

      const podcastButton = screen.getByRole('button', { name: 'Podcast' });
      expect(podcastButton.className).toContain('bg-purple-100');
    });

    it('changes to music type when clicked', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Music' }));

      const musicButton = screen.getByRole('button', { name: 'Music' });
      expect(musicButton.className).toContain('bg-green-100');
    });

    it('updates search placeholder based on type', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      expect(screen.getByPlaceholderText(/search for books/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Podcast' }));
      expect(screen.getByPlaceholderText(/search for podcasts/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Music' }));
      expect(screen.getByPlaceholderText(/search for albums/i)).toBeInTheDocument();
      expect(screen.queryByPlaceholderText(/musics/i)).not.toBeInTheDocument();
    });
  });

  describe('Manual Mode', () => {
    it('switches to manual mode', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByText(/or add manually/i));

      expect(screen.getByText(/title/i)).toBeInTheDocument();
    });

    it('shows Author label for books', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByText(/or add manually/i));

      expect(screen.getByText(/author/i)).toBeInTheDocument();
    });

    it('shows Host label for podcasts', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Podcast' }));
      await user.click(screen.getByText(/or add manually/i));

      expect(screen.getByText(/host/i)).toBeInTheDocument();
    });

    it('shows Artist label for music', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Music' }));
      await user.click(screen.getByText(/or add manually/i));

      expect(screen.getByText(/artist/i)).toBeInTheDocument();
    });

    it('shows back to search button in manual mode', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByText(/or add manually/i));

      expect(screen.getByText(/back to search/i)).toBeInTheDocument();
    });

    it('shows optional fields in manual mode', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByText(/or add manually/i));

      expect(screen.getByText(/image url/i)).toBeInTheDocument();
      expect(screen.getByText(/external url/i)).toBeInTheDocument();
      expect(screen.getByText(/notes/i)).toBeInTheDocument();
    });
  });

  describe('Manual Form Submission', () => {
    it('submits manual entry with valid data', async () => {
      const user = userEvent.setup();
      mockFetchSuccess();

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByText(/or add manually/i));
      
      // Get inputs by their position/role since they don't have proper labels
      const inputs = screen.getAllByRole('textbox');
      await user.type(inputs[0], 'Test Book'); // Title
      await user.type(inputs[1], 'Test Author'); // Creator
      await user.click(screen.getByRole('button', { name: /add to shelf/i }));

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: expect.stringContaining('Test Book'),
        });
      });

      await waitFor(() => {
        expect(mockOnItemAdded).toHaveBeenCalled();
      });
    });

    it('passes the created item on and clears the form after a manual add', async () => {
      const user = userEvent.setup();
      mockFetchSuccess({ id: 'item-9', title: 'Test Book', notes: 'Read it twice' });

      render(<AddItemForm shelfId="shelf-1" onItemAdded={mockOnItemAdded} />);

      await user.click(screen.getByText(/or add manually/i));
      const inputs = screen.getAllByRole('textbox');
      await user.type(inputs[0], 'Test Book');
      await user.type(inputs[1], 'Test Author');
      await user.click(screen.getByRole('button', { name: /add to shelf/i }));

      await waitFor(() => {
        expect(mockOnItemAdded).toHaveBeenCalledWith({
          id: 'item-9',
          title: 'Test Book',
          notes: 'Read it twice',
        });
      });
      // A cleared form reads as "done", not as a form still waiting for input
      expect(screen.getAllByRole('textbox')[0]).toHaveValue('');
      expect(screen.getAllByRole('textbox')[1]).toHaveValue('');
    });

    it('shows alert when title is missing', async () => {
      const user = userEvent.setup();
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByText(/or add manually/i));
      
      const inputs = screen.getAllByRole('textbox');
      await user.type(inputs[1], 'Test Author'); // Only creator
      await user.click(screen.getByRole('button', { name: /add to shelf/i }));

      expect(alertSpy).toHaveBeenCalledWith('Title and creator are required');
      expect(global.fetch).not.toHaveBeenCalled();

      alertSpy.mockRestore();
    });

    it('shows alert when creator is missing', async () => {
      const user = userEvent.setup();
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByText(/or add manually/i));
      
      const inputs = screen.getAllByRole('textbox');
      await user.type(inputs[0], 'Test Book'); // Only title
      await user.click(screen.getByRole('button', { name: /add to shelf/i }));

      expect(alertSpy).toHaveBeenCalledWith('Title and creator are required');

      alertSpy.mockRestore();
    });
  });

  describe('Search Functionality', () => {
    it('calls search API when search button clicked', async () => {
      const user = userEvent.setup();
      mockFetchSuccess([]);

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.type(screen.getByPlaceholderText(/search for books/i), 'gatsby');
      await user.click(screen.getByRole('button', { name: 'Search' }));

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/api/search/books?q=gatsby')
        );
      });
    });

    it('calls search on Enter key', async () => {
      const user = userEvent.setup();
      mockFetchSuccess([]);

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      const searchInput = screen.getByPlaceholderText(/search for books/i);
      await user.type(searchInput, 'gatsby{Enter}');

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalled();
      });
    });

    it('does not search with empty query', async () => {
      const user = userEvent.setup();

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Search' }));

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('uses correct endpoint for music type', async () => {
      const user = userEvent.setup();
      mockFetchSuccess([]);

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Music' }));
      await user.type(screen.getByPlaceholderText(/search for albums/i), 'beatles');
      await user.click(screen.getByRole('button', { name: 'Search' }));

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/api/search/music?q=beatles&type=music')
        );
      });
    });
  });

  describe('Adding several in a row', () => {
    const results = ['Dune', 'Dune Messiah'].map((title, i) => ({
      id: `b${i}`, title, creator: 'Frank Herbert', imageUrl: '', externalUrl: '', type: 'book',
    }));

    it('clears the box, puts the cursor back and keeps the results after an add', async () => {
      const user = userEvent.setup();
      global.fetch = vi.fn().mockImplementation(async (url: string) => ({
        ok: true,
        json: async () => ({
          success: true,
          data: url.startsWith('/api/search') ? results : { id: 'item-1', title: 'Dune' },
        }),
      }));
      render(<AddItemForm shelfId="shelf-1" onItemAdded={mockOnItemAdded} />);
      const box = screen.getByPlaceholderText(/search for books/i);

      await user.type(box, 'dune{Enter}');
      await user.click((await screen.findAllByRole('button', { name: 'Add' }))[0]);

      expect(await screen.findByRole('button', { name: 'Added ✓' })).toBeDisabled();
      expect(box).toHaveValue('');
      expect(box).toHaveFocus();
      expect(screen.getByText('Dune Messiah')).toBeInTheDocument();
      expect(screen.queryByText(/No results/)).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Add' }));
      await waitFor(() => expect(mockOnItemAdded).toHaveBeenCalledTimes(2));
    });
  });

  describe('Searches with nothing to show', () => {
    it('says so when there are no results, and offers manual entry', async () => {
      const user = userEvent.setup();
      mockFetchSuccess([]);
      render(<AddItemForm shelfId="shelf-1" onItemAdded={mockOnItemAdded} />);

      await user.type(screen.getByPlaceholderText(/search for books/i), 'zzzz{Enter}');
      expect(await screen.findByText(/No results for “zzzz”/)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Add it manually' }));
      expect(screen.getByRole('button', { name: /back to search/i })).toBeInTheDocument();
    });

    it('says so when the search fails', async () => {
      const user = userEvent.setup();
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ success: false, error: 'Failed to search books' }),
      });
      render(<AddItemForm shelfId="shelf-1" onItemAdded={mockOnItemAdded} />);

      await user.type(screen.getByPlaceholderText(/search for books/i), 'dune{Enter}');
      expect(await screen.findByText(/Search isn’t working right now/)).toBeInTheDocument();
      expect(screen.queryByText(/No results/)).not.toBeInTheDocument();
    });
  });

  describe('Switching type', () => {
    it('clears search results so they cannot be added as the new type', async () => {
      const user = userEvent.setup();
      mockFetchSuccess([
        { id: 'p1', title: 'Acquired', creator: 'Ben & David', imageUrl: '', externalUrl: 'https://open.spotify.com/show/x', type: 'podcast' },
      ]);

      render(<AddItemForm shelfId="shelf-1" onItemAdded={mockOnItemAdded} />);

      await user.click(screen.getByRole('button', { name: 'Podcast' }));
      await user.type(screen.getByPlaceholderText(/search for podcasts/i), 'acquired');
      await user.click(screen.getByRole('button', { name: 'Search' }));
      expect(await screen.findByText('Acquired')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Music' }));

      expect(screen.queryByText('Acquired')).not.toBeInTheDocument();
      expect(screen.getByRole('textbox')).toHaveValue('');
    });

    it('keeps results when the same type is clicked again', async () => {
      const user = userEvent.setup();
      mockFetchSuccess([
        { id: 'b1', title: 'Gatsby', creator: 'Fitzgerald', imageUrl: '', externalUrl: '', type: 'book' },
      ]);

      render(<AddItemForm shelfId="shelf-1" onItemAdded={mockOnItemAdded} />);

      await user.type(screen.getByPlaceholderText(/search for books/i), 'gatsby');
      await user.click(screen.getByRole('button', { name: 'Search' }));
      expect(await screen.findByText('Gatsby')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Book' }));
      expect(screen.getByText('Gatsby')).toBeInTheDocument();
    });
  });

  describe('Video Mode', () => {
    it('changes to video type when clicked', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Video' }));

      const videoButton = screen.getByRole('button', { name: 'Video' });
      expect(videoButton.className).toContain('bg-red-100');
    });

    it('shows URL input for video type', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Video' }));

      expect(screen.getByPlaceholderText(/paste youtube url/i)).toBeInTheDocument();
    });

    it('shows Add Video button for video type', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Video' }));

      expect(screen.getByRole('button', { name: 'Add Video' })).toBeInTheDocument();
    });

    it('shows supported formats help text', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Video' }));

      expect(screen.getByText(/supported formats/i)).toBeInTheDocument();
    });

    it('calls from-url API when Add Video clicked', async () => {
      const user = userEvent.setup();
      mockFetchSuccess({ 
        id: 'item-1',
        title: 'Test Video',
        creator: 'Test Channel'
      });

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Video' }));
      await user.type(
        screen.getByPlaceholderText(/paste youtube url/i), 
        'https://youtube.com/watch?v=dQw4w9WgXcQ'
      );
      await user.click(screen.getByRole('button', { name: 'Add Video' }));

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          '/api/items/from-url',
          expect.objectContaining({
            method: 'POST',
            body: expect.stringContaining('youtube.com/watch?v=dQw4w9WgXcQ'),
          })
        );
      });
    });

    it('calls onItemAdded after successful video fetch', async () => {
      const user = userEvent.setup();
      mockFetchSuccess({ 
        id: 'item-1',
        title: 'Test Video',
        creator: 'Test Channel'
      });

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Video' }));
      await user.type(
        screen.getByPlaceholderText(/paste youtube url/i), 
        'https://youtube.com/watch?v=dQw4w9WgXcQ'
      );
      await user.click(screen.getByRole('button', { name: 'Add Video' }));

      await waitFor(() => {
        expect(mockOnItemAdded).toHaveBeenCalled();
      });
    });

    it('Add Video button is disabled when URL is empty', async () => {
      const user = userEvent.setup();
      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Video' }));

      const addButton = screen.getByRole('button', { name: 'Add Video' });
      expect(addButton).toBeDisabled();
    });

    it('shows alert on API error', async () => {
      const user = userEvent.setup();
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      
      mockFetchError('Invalid YouTube URL');

      render(
        <AddItemForm
          shelfId="shelf-1"
          onItemAdded={mockOnItemAdded}        />
      );

      await user.click(screen.getByRole('button', { name: 'Video' }));
      await user.type(
        screen.getByPlaceholderText(/paste youtube url/i), 
        'https://invalid-url.com'
      );
      await user.click(screen.getByRole('button', { name: 'Add Video' }));

      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith('Invalid YouTube URL');
      });

      alertSpy.mockRestore();
    });
  });
});
