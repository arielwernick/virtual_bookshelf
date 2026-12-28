/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Shelf } from '../types/shelf';

// Mock the database client BEFORE importing queries
vi.mock('./client', () => ({
  sql: vi.fn(),
  sqlQuery: vi.fn(),
  sqlTransaction: vi.fn(),
}));

import { sql, sqlQuery, sqlTransaction } from './client';
import {
  // User queries
  createUser,
  getUserByUsername,
  getUserByEmail,
  getUserById,
  getUserByGoogleId,
  getUserByShareToken,
  updateUserGoogleId,
  updateUserDescription,
  updateUserTitle,
  touchUserLastSeen,
  // Admin queries
  getAdminPeriodSummary,
  getAdminSignupSeries,
  getAdminAttribution,
  getAdminRecentUsers,
  recordShelfView,
  getAdminViewSeries,
  getAdminTopShelves,
  getAdminEmbedHosts,
  // Shelf queries
  createShelf,
  getShelfById,
  getShelfByShareToken,
  getShelfsByUserId,
  getShelvesWithItems,
  updateShelf,
  deleteShelf,
  // Item queries
  createItem,
  getItemsByShelfId,
  getItemsByShelfIdAndType,
  getItemById,
  updateItem,
  deleteItem,
  updateItemOrder,
  getNextOrderIndex,
  getShelfViewsForOwner,
} from './queries';

// ============================================================================
// USER QUERY TESTS
// ============================================================================

describe('User Queries', () => {
  beforeEach(() => {
    vi.mocked(sql).mockReset();
  });

  describe('createUser', () => {
    it('creates user with email and password', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword',
        google_id: null,
      };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await createUser({
        username: 'testuser',
        email: 'test@example.com',
        passwordHash: 'hashedpassword',
      });

      expect(result).toEqual(mockUser);
      expect(sql).toHaveBeenCalledTimes(1);
    });

    it('creates user with Google ID', async () => {
      const mockUser = {
        id: 'user-456',
        email: 'google@example.com',
        username: null,
        password_hash: null,
        google_id: 'google-id-123',
      };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await createUser({
        email: 'google@example.com',
        googleId: 'google-id-123',
      });

      expect(result).toEqual(mockUser);
    });
  });

  describe('createUser attribution', () => {
    it('passes signup source and attribution as query parameters', async () => {
      vi.mocked(sql).mockResolvedValueOnce([{ id: 'user-789' }]);

      await createUser({
        email: 'new@example.com',
        googleId: 'google-id-789',
        signupSource: 'google',
        attribution: {
          firstReferrer: 'https://www.google.com',
          utmSource: 'newsletter',
          utmMedium: null,
          utmCampaign: 'launch',
        },
      });

      const values = vi.mocked(sql).mock.calls[0].slice(1);
      expect(values).toEqual([
        null,
        'new@example.com',
        null,
        'google-id-789',
        'google',
        'https://www.google.com',
        'newsletter',
        null,
        'launch',
      ]);
    });

    it('stores nulls when no attribution is available', async () => {
      vi.mocked(sql).mockResolvedValueOnce([{ id: 'user-790' }]);

      await createUser({ email: 'a@example.com', passwordHash: 'hash', attribution: null });

      const values = vi.mocked(sql).mock.calls[0].slice(1);
      expect(values.slice(4)).toEqual([null, null, null, null, null]);
    });
  });

  describe('touchUserLastSeen', () => {
    it('updates last_seen_at for the user with a throttle condition', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      await touchUserLastSeen('user-1');

      const [strings, ...values] = vi.mocked(sql).mock.calls[0];
      expect(strings.join('?')).toContain('last_seen_at < NOW()');
      expect(values).toEqual(['user-1']);
    });
  });

  describe('getUserByUsername', () => {
    it('returns user when found', async () => {
      const mockUser = { id: 'user-1', username: 'john', email: 'john@example.com' };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await getUserByUsername('john');

      expect(result).toEqual(mockUser);
    });

    it('returns null when user not found', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getUserByUsername('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('getUserByEmail', () => {
    it('returns user when found', async () => {
      const mockUser = { id: 'user-1', email: 'test@example.com' };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await getUserByEmail('test@example.com');

      expect(result).toEqual(mockUser);
    });

    it('returns null when user not found', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getUserByEmail('notfound@example.com');

      expect(result).toBeNull();
    });
  });

  describe('getUserById', () => {
    it('returns user when found', async () => {
      const mockUser = { id: 'user-123', email: 'test@example.com' };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await getUserById('user-123');

      expect(result).toEqual(mockUser);
    });

    it('returns null when user not found', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getUserById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('getUserByGoogleId', () => {
    it('returns user when found', async () => {
      const mockUser = { id: 'user-1', google_id: 'google-123' };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await getUserByGoogleId('google-123');

      expect(result).toEqual(mockUser);
    });

    it('returns null when user not found', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getUserByGoogleId('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('getUserByShareToken', () => {
    it('returns user when found', async () => {
      const mockUser = { id: 'user-1', share_token: 'abc123' };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await getUserByShareToken('abc123');

      expect(result).toEqual(mockUser);
    });

    it('returns null when not found', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getUserByShareToken('invalid');

      expect(result).toBeNull();
    });
  });

  describe('updateUserGoogleId', () => {
    it('updates user with Google ID', async () => {
      const mockUser = { id: 'user-1', google_id: 'new-google-id' };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await updateUserGoogleId('user-1', 'new-google-id');

      expect(result).toEqual(mockUser);
    });
  });

  describe('updateUserDescription', () => {
    it('updates user description', async () => {
      const mockUser = { id: 'user-1', description: 'New description' };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await updateUserDescription('user-1', 'New description');

      expect(result).toEqual(mockUser);
    });

    it('can clear description with null', async () => {
      const mockUser = { id: 'user-1', description: null };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await updateUserDescription('user-1', null);

      expect(result.description).toBeNull();
    });
  });

  describe('updateUserTitle', () => {
    it('updates user title', async () => {
      const mockUser = { id: 'user-1', title: 'My Bookshelf' };
      vi.mocked(sql).mockResolvedValueOnce([mockUser]);

      const result = await updateUserTitle('user-1', 'My Bookshelf');

      expect(result).toEqual(mockUser);
    });
  });
});

// ============================================================================
// SHELF QUERY TESTS
// ============================================================================

describe('Shelf Queries', () => {
  beforeEach(() => {
    vi.mocked(sql).mockReset();
    vi.mocked(sqlQuery).mockReset();
  });

  describe('createShelf', () => {
    it('creates shelf with name', async () => {
      const mockShelf = {
        id: 'shelf-1',
        user_id: 'user-1',
        name: 'My Favorites',
        description: null,
      };
      vi.mocked(sql).mockResolvedValueOnce([mockShelf]);

      const result = await createShelf('user-1', 'My Favorites');

      expect(result).toEqual(mockShelf);
    });

    it('creates shelf with description', async () => {
      const mockShelf = {
        id: 'shelf-2',
        user_id: 'user-1',
        name: 'Reading List',
        description: 'Books to read',
      };
      vi.mocked(sql).mockResolvedValueOnce([mockShelf]);

      const result = await createShelf('user-1', 'Reading List', 'Books to read');

      expect(result).toEqual(mockShelf);
    });
  });

  describe('getShelfById', () => {
    const shelfId = '3f0e8a52-6c1d-4b7e-9a55-0d2c4e6f8a10';

    it('returns shelf when found', async () => {
      const mockShelf = { id: shelfId, name: 'Test Shelf' };
      vi.mocked(sql).mockResolvedValueOnce([mockShelf]);

      const result = await getShelfById(shelfId);

      expect(result).toEqual(mockShelf);
    });

    it('returns null when not found', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getShelfById(shelfId);

      expect(result).toBeNull();
    });
  });

  describe('getShelfByShareToken', () => {
    it('returns shelf when found', async () => {
      const mockShelf = { id: 'shelf-1', share_token: 'token123' };
      vi.mocked(sql).mockResolvedValueOnce([mockShelf]);

      const result = await getShelfByShareToken('token123');

      expect(result).toEqual(mockShelf);
    });

    it('returns null when not found', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getShelfByShareToken('invalid');

      expect(result).toBeNull();
    });
  });

  describe('getShelfsByUserId', () => {
    it('returns array of shelves', async () => {
      const mockShelves = [
        { id: 'shelf-1', name: 'Shelf 1' },
        { id: 'shelf-2', name: 'Shelf 2' },
      ];
      vi.mocked(sql).mockResolvedValueOnce(mockShelves);

      const result = await getShelfsByUserId('user-1');

      expect(result).toEqual(mockShelves);
      expect(result).toHaveLength(2);
    });

    it('returns empty array when user has no shelves', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getShelfsByUserId('user-no-shelves');

      expect(result).toEqual([]);
    });
  });

  describe('getShelvesWithItems', () => {
    it('returns shelves with their items in a single query', async () => {
      const mockResult = [
        {
          shelf_id: 'shelf-1',
          user_id: 'user-1',
          name: 'My Favorites',
          description: 'Best books',
          share_token: 'token-1',
          is_public: true,
          shelf_type: 'standard',
          shelf_created_at: new Date('2024-01-01'),
          shelf_updated_at: new Date('2024-01-01'),
          items: [
            {
              id: 'item-1',
              shelf_id: 'shelf-1',
              user_id: 'user-1',
              type: 'book',
              title: 'Book 1',
              creator: 'Author 1',
              image_url: null,
              external_url: null,
              notes: null,
              rating: null,
              order_index: 0,
              created_at: new Date('2024-01-01'),
              updated_at: new Date('2024-01-01'),
            },
            {
              id: 'item-2',
              shelf_id: 'shelf-1',
              user_id: 'user-1',
              type: 'book',
              title: 'Book 2',
              creator: 'Author 2',
              image_url: null,
              external_url: null,
              notes: null,
              rating: null,
              order_index: 1,
              created_at: new Date('2024-01-01'),
              updated_at: new Date('2024-01-01'),
            },
          ],
        },
      ];
      vi.mocked(sql).mockResolvedValueOnce(mockResult);

      const result = await getShelvesWithItems('user-1');

      expect(result).toHaveLength(1);
      expect(result[0].shelf.id).toBe('shelf-1');
      expect(result[0].shelf.name).toBe('My Favorites');
      expect(result[0].items).toHaveLength(2);
      expect(result[0].items[0].title).toBe('Book 1');
      expect(result[0].items[1].title).toBe('Book 2');
      expect(sql).toHaveBeenCalledTimes(1);
    });

    it('returns empty items array for shelves with no items', async () => {
      const mockResult = [
        {
          shelf_id: 'shelf-1',
          user_id: 'user-1',
          name: 'Empty Shelf',
          description: null,
          share_token: 'token-1',
          is_public: true,
          shelf_type: 'standard',
          shelf_created_at: new Date('2024-01-01'),
          shelf_updated_at: new Date('2024-01-01'),
          items: [],
        },
      ];
      vi.mocked(sql).mockResolvedValueOnce(mockResult);

      const result = await getShelvesWithItems('user-1');

      expect(result).toHaveLength(1);
      expect(result[0].items).toEqual([]);
    });

    it('respects maxShelves parameter', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      await getShelvesWithItems('user-1', 3, 12);

      expect(sql).toHaveBeenCalledTimes(1);
      // Verify the function was called (limit is applied in the query)
    });

    it('respects maxItemsPerShelf parameter', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      await getShelvesWithItems('user-1', 5, 6);

      expect(sql).toHaveBeenCalledTimes(1);
      // Verify the function was called (limit is applied in the query)
    });

    it('returns empty array when user has no public shelves', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getShelvesWithItems('user-no-shelves');

      expect(result).toEqual([]);
    });
  });

  describe('updateShelf', () => {
    it('updates shelf name with a single query', async () => {
      const mockShelf = { id: 'shelf-1', name: 'Updated Name' };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockShelf]);

      const result = await updateShelf('shelf-1', { name: 'Updated Name' });

      expect(result.name).toBe('Updated Name');
      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE shelves SET name = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        ['Updated Name', 'shelf-1']
      );
    });

    it('updates shelf description with a single query', async () => {
      const mockShelf = { id: 'shelf-1', description: 'New description' };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockShelf]);

      const result = await updateShelf('shelf-1', { description: 'New description' });

      expect(result.description).toBe('New description');
      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE shelves SET description = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        ['New description', 'shelf-1']
      );
    });

    it('updates shelf visibility with a single query', async () => {
      const mockShelf = { id: 'shelf-1', is_public: true };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockShelf]);

      const result = await updateShelf('shelf-1', { is_public: true });

      expect(result.is_public).toBe(true);
      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE shelves SET is_public = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        [true, 'shelf-1']
      );
    });

    it('updates multiple shelf fields in a single query', async () => {
      const mockShelf = { id: 'shelf-1', name: 'New Name', description: 'New desc', is_public: true };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockShelf]);

      const result = await updateShelf('shelf-1', {
        name: 'New Name',
        description: 'New desc',
        is_public: true,
      });

      expect(result).toEqual(mockShelf);
      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE shelves SET name = $1, description = $2, is_public = $3, updated_at = NOW() WHERE id = $4 RETURNING *',
        ['New Name', 'New desc', true, 'shelf-1']
      );
    });

    it('updates name and description together', async () => {
      const mockShelf = { id: 'shelf-1', name: 'Name', description: 'Desc' };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockShelf]);

      await updateShelf('shelf-1', { name: 'Name', description: 'Desc' });

      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE shelves SET name = $1, description = $2, updated_at = NOW() WHERE id = $3 RETURNING *',
        ['Name', 'Desc', 'shelf-1']
      );
    });

    it('allows setting description to null', async () => {
      const mockShelf = { id: 'shelf-1', description: null };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockShelf]);

      await updateShelf('shelf-1', { description: null } as Partial<Shelf>);

      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE shelves SET description = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        [null, 'shelf-1']
      );
    });

    it('stores only web URLs: anything else is written as NULL', async () => {
      vi.mocked(sqlQuery).mockResolvedValueOnce([{ id: 'item-1', type: 'link', external_url: null }]);

      await updateItem('item-1', { external_url: 'javascript:alert(1)', image_url: 'data:text/html,x' });

      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE items SET image_url = $1, external_url = $2, updated_at = NOW() WHERE id = $3 RETURNING *',
        [null, null, 'item-1']
      );
    });

    it('throws error when no fields to update', async () => {
      await expect(updateShelf('shelf-1', {})).rejects.toThrow('No fields to update');
    });
  });

  describe('deleteShelf', () => {
    it('deletes the items and the shelf in one transaction', async () => {
      vi.mocked(sqlTransaction).mockReset().mockResolvedValueOnce([[], [{ id: 'shelf-1' }]]);

      const result = await deleteShelf('shelf-1');

      expect(result).toBe(true);
      expect(sqlTransaction).toHaveBeenCalledTimes(1);
      expect(sql).not.toHaveBeenCalled();
    });

    it('returns false when shelf not found', async () => {
      vi.mocked(sqlTransaction).mockReset().mockResolvedValueOnce([[], []]);

      const result = await deleteShelf('nonexistent');

      expect(result).toBe(false);
    });
  });
});

// ============================================================================
// ITEM QUERY TESTS
// ============================================================================

describe('Item Queries', () => {
  beforeEach(() => {
    vi.mocked(sql).mockReset();
    vi.mocked(sqlQuery).mockReset();
  });

  describe('createItem', () => {
    it('stores only web URLs, and derives the identity from the stored URL', async () => {
      vi.mocked(sql).mockResolvedValueOnce([{ id: 'item-1' }]);

      await createItem('shelf-1', {
        type: 'video',
        title: 'T',
        creator: 'C',
        external_url: 'javascript:alert(1)',
        image_url: 'https://example.com/cover.jpg',
      });

      const values = vi.mocked(sql).mock.calls[0].slice(1);
      expect(values).not.toContain('javascript:alert(1)');
      expect(values).toContain('https://example.com/cover.jpg');
    });

    it('records the canonical identifier in a second statement', async () => {
      vi.mocked(sql)
        .mockResolvedValueOnce([{ id: 'item-1', type: 'video', external_url: 'https://youtu.be/dQw4w9WgXcQ' }])
        .mockResolvedValueOnce([{ id: 'item-1', source: 'youtube', source_id: 'dQw4w9WgXcQ' }]);

      const item = await createItem('shelf-1', {
        type: 'video',
        title: 'T',
        creator: 'C',
        external_url: 'https://youtu.be/dQw4w9WgXcQ',
      });

      expect(sql).toHaveBeenCalledTimes(2);
      expect(vi.mocked(sql).mock.calls[1].slice(1)).toEqual(['youtube', 'dQw4w9WgXcQ', 'item-1']);
      expect(item.source).toBe('youtube');
    });

    it('still saves the item when the identity columns are missing', async () => {
      // Code deployed before migration 007: the insert works, the identity
      // update fails, and the add must not fail with it.
      const saved = { id: 'item-1', type: 'video', external_url: 'https://youtu.be/dQw4w9WgXcQ' };
      vi.mocked(sql)
        .mockResolvedValueOnce([saved])
        .mockRejectedValueOnce(new Error('column "source" of relation "items" does not exist'));

      const item = await createItem('shelf-1', {
        type: 'video',
        title: 'T',
        creator: 'C',
        external_url: 'https://youtu.be/dQw4w9WgXcQ',
      });

      expect(item).toEqual(saved);
    });

    it('does not name the identity columns in the insert', async () => {
      vi.mocked(sql).mockResolvedValueOnce([{ id: 'item-1', type: 'link', external_url: null }]);

      await createItem('shelf-1', { type: 'link', title: 'T', creator: 'C' });

      const insertText = (vi.mocked(sql).mock.calls[0][0] as unknown as string[]).join('?');
      expect(insertText).not.toContain('source');
      // No identifier to record, so no second statement either
      expect(sql).toHaveBeenCalledTimes(1);
    });

    it('creates item with required fields', async () => {
      const mockItem = {
        id: 'item-1',
        shelf_id: 'shelf-1',
        user_id: 'user-1',
        type: 'book',
        title: 'The Great Gatsby',
        creator: 'F. Scott Fitzgerald',
        order_index: 0,
      };
      vi.mocked(sql).mockResolvedValueOnce([mockItem]);

      const result = await createItem(
        'shelf-1',
        { type: 'book', title: 'The Great Gatsby', creator: 'F. Scott Fitzgerald' },
        'user-1'
      );

      expect(result).toEqual(mockItem);
    });

    it('creates item with optional fields', async () => {
      const mockItem = {
        id: 'item-2',
        shelf_id: 'shelf-1',
        type: 'book',
        title: 'Test Book',
        creator: 'Author',
        image_url: 'https://example.com/image.jpg',
        external_url: 'https://example.com/book',
        notes: 'Great read!',
        order_index: 5,
      };
      vi.mocked(sql).mockResolvedValueOnce([mockItem]);

      const result = await createItem('shelf-1', {
        type: 'book',
        title: 'Test Book',
        creator: 'Author',
        image_url: 'https://example.com/image.jpg',
        external_url: 'https://example.com/book',
        notes: 'Great read!',
        order_index: 5,
      });

      expect(result).toEqual(mockItem);
    });
  });

  describe('getItemsByShelfId', () => {
    it('returns items ordered by order_index', async () => {
      const mockItems = [
        { id: 'item-1', order_index: 0 },
        { id: 'item-2', order_index: 1 },
        { id: 'item-3', order_index: 2 },
      ];
      vi.mocked(sql).mockResolvedValueOnce(mockItems);

      const result = await getItemsByShelfId('shelf-1');

      expect(result).toEqual(mockItems);
      expect(result).toHaveLength(3);
    });

    it('returns empty array for empty shelf', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getItemsByShelfId('empty-shelf');

      expect(result).toEqual([]);
    });
  });

  describe('getItemsByShelfIdAndType', () => {
    it('returns only items of specified type', async () => {
      const mockBooks = [
        { id: 'book-1', type: 'book' },
        { id: 'book-2', type: 'book' },
      ];
      vi.mocked(sql).mockResolvedValueOnce(mockBooks);

      const result = await getItemsByShelfIdAndType('shelf-1', 'book');

      expect(result).toEqual(mockBooks);
    });
  });

  describe('getItemById', () => {
    it('returns item when found', async () => {
      const mockItem = { id: 'item-1', title: 'Test Item' };
      vi.mocked(sql).mockResolvedValueOnce([mockItem]);

      const result = await getItemById('item-1');

      expect(result).toEqual(mockItem);
    });

    it('returns null when not found', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await getItemById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('updateItem', () => {
    it('updates item title with a single query', async () => {
      const mockItem = { id: 'item-1', title: 'New Title' };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockItem]);

      const result = await updateItem('item-1', { title: 'New Title' });

      expect(result.title).toBe('New Title');
      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE items SET title = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        ['New Title', 'item-1']
      );
    });

    it('updates item creator with a single query', async () => {
      const mockItem = { id: 'item-1', creator: 'New Author' };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockItem]);

      const result = await updateItem('item-1', { creator: 'New Author' });

      expect(result.creator).toBe('New Author');
      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE items SET creator = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        ['New Author', 'item-1']
      );
    });

    it('updates item notes with a single query', async () => {
      const mockItem = { id: 'item-1', notes: 'Updated notes' };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockItem]);

      const result = await updateItem('item-1', { notes: 'Updated notes' });

      expect(result.notes).toBe('Updated notes');
      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE items SET notes = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        ['Updated notes', 'item-1']
      );
    });

    it('updates item order_index with a single query', async () => {
      const mockItem = { id: 'item-1', order_index: 5 };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockItem]);

      const result = await updateItem('item-1', { order_index: 5 });

      expect(result.order_index).toBe(5);
      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE items SET order_index = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        [5, 'item-1']
      );
    });

    it('updates multiple item fields in a single query', async () => {
      const mockItem = { id: 'item-1', title: 'New Title', creator: 'New Author', notes: 'Some notes' };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockItem]);

      const result = await updateItem('item-1', {
        title: 'New Title',
        creator: 'New Author',
        notes: 'Some notes',
      });

      expect(result).toEqual(mockItem);
      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE items SET title = $1, creator = $2, notes = $3, updated_at = NOW() WHERE id = $4 RETURNING *',
        ['New Title', 'New Author', 'Some notes', 'item-1']
      );
    });

    it('updates all item fields in a single query', async () => {
      const mockItem = { id: 'item-1', type: 'link', title: 'T', creator: 'C', image_url: 'https://example.com/img.jpg', external_url: 'https://example.com/ext', notes: 'N', rating: 4, order_index: 2 };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockItem]);

      await updateItem('item-1', {
        title: 'T',
        creator: 'C',
        image_url: 'https://example.com/img.jpg',
        external_url: 'https://example.com/ext',
        notes: 'N',
        rating: 4,
        order_index: 2,
      });

      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE items SET title = $1, creator = $2, image_url = $3, external_url = $4, notes = $5, rating = $6, order_index = $7, updated_at = NOW() WHERE id = $8 RETURNING *',
        ['T', 'C', 'https://example.com/img.jpg', 'https://example.com/ext', 'N', 4, 2, 'item-1']
      );
    });

    it('allows setting nullable fields to null', async () => {
      const mockItem = { id: 'item-1', notes: null, image_url: null };
      vi.mocked(sqlQuery).mockResolvedValueOnce([mockItem]);

      await updateItem('item-1', { notes: undefined, image_url: 'https://example.com/new.jpg' });

      expect(sqlQuery).toHaveBeenCalledTimes(1);
      expect(sqlQuery).toHaveBeenCalledWith(
        'UPDATE items SET image_url = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        ['https://example.com/new.jpg', 'item-1']
      );
    });

    it('throws error when no fields to update', async () => {
      await expect(updateItem('item-1', {})).rejects.toThrow('No fields to update');
    });
  });

  describe('deleteItem', () => {
    it('returns true when item deleted', async () => {
      vi.mocked(sql).mockResolvedValueOnce([{ id: 'item-1' }]);

      const result = await deleteItem('item-1');

      expect(result).toBe(true);
    });

    it('returns false when item not found', async () => {
      vi.mocked(sql).mockResolvedValueOnce([]);

      const result = await deleteItem('nonexistent');

      expect(result).toBe(false);
    });
  });

  describe('updateItemOrder', () => {
    // Collect the statements the transaction would send, as [text, values].
    function runTransaction() {
      const statements: Array<[string, unknown[]]> = [];
      const tx = (strings: TemplateStringsArray, ...values: unknown[]) => {
        statements.push([strings.join('?'), values]);
        return {} as never;
      };
      const build = vi.mocked(sqlTransaction).mock.calls[0][0] as unknown as (
        t: typeof tx
      ) => unknown[];
      build(tx);
      return statements;
    }

    beforeEach(() => {
      vi.mocked(sqlTransaction).mockReset().mockResolvedValue([]);
    });

    it('sends every update in one transaction, not one query per item', async () => {
      await updateItemOrder('shelf-1', ['item-3', 'item-1', 'item-2']);

      expect(sqlTransaction).toHaveBeenCalledTimes(1);
      expect(sql).not.toHaveBeenCalled();
      expect(runTransaction()).toHaveLength(6);
    });

    it('parks items on negative positions first, then sets the final order', async () => {
      await updateItemOrder('shelf-1', ['item-3', 'item-1']);
      const values = runTransaction().map(([, v]) => v);

      expect(values).toEqual([
        [-1, 'item-3', 'shelf-1'],
        [-2, 'item-1', 'shelf-1'],
        [0, 'item-3', 'shelf-1'],
        [1, 'item-1', 'shelf-1'],
      ]);
    });

    it('scopes every statement to the shelf', async () => {
      await updateItemOrder('shelf-1', ['item-1']);
      for (const [text] of runTransaction()) expect(text).toContain('shelf_id = ?');
    });

    it('does nothing for an empty list', async () => {
      await updateItemOrder('shelf-1', []);
      expect(sqlTransaction).not.toHaveBeenCalled();
    });

    it('lets a failed transaction surface to the caller', async () => {
      vi.mocked(sqlTransaction).mockRejectedValueOnce(new Error('unique violation'));
      await expect(updateItemOrder('shelf-1', ['item-1'])).rejects.toThrow('unique violation');
    });
  });

  describe('getNextOrderIndex', () => {
    it('returns next order index', async () => {
      vi.mocked(sql).mockResolvedValueOnce([{ next_index: 5 }]);

      const result = await getNextOrderIndex('shelf-1');

      expect(result).toBe(5);
    });

    it('returns 0 for empty shelf', async () => {
      vi.mocked(sql).mockResolvedValueOnce([{ next_index: 0 }]);

      const result = await getNextOrderIndex('empty-shelf');

      expect(result).toBe(0);
    });
  });
});

// ============================================================================
// ADMIN QUERY TESTS
// ============================================================================

describe('Admin Queries', () => {
  beforeEach(() => {
    vi.mocked(sql).mockReset();
  });

  it('getAdminPeriodSummary passes the period and the period before it', async () => {
    const stats = {
      total_users: 10,
      activated_users: 4,
      signups: 3,
      previous_signups: 2,
      activated_signups: 1,
      active_users: 6,
      shelf_views: 40,
      previous_shelf_views: 20,
    };
    vi.mocked(sql).mockResolvedValueOnce([stats]);

    expect(await getAdminPeriodSummary(30)).toEqual(stats);
    expect(vi.mocked(sql).mock.calls[0].slice(1)).toEqual([3, 30, 60, 30, 30, 60]);
  });

  it('getAdminSignupSeries passes the bucket, window and step', async () => {
    vi.mocked(sql).mockResolvedValueOnce([]);

    await getAdminSignupSeries(30, 'week');

    expect(vi.mocked(sql).mock.calls[0].slice(1)).toEqual(['week', 29, 'week', 7, 'week']);
  });

  it('getAdminAttribution passes the day window and returns rows', async () => {
    const rows = [{ tracked: true, first_referrer: 'https://www.google.com', utm_source: null, count: 3 }];
    vi.mocked(sql).mockResolvedValueOnce(rows);

    expect(await getAdminAttribution(90)).toEqual(rows);
    expect(vi.mocked(sql).mock.calls[0].slice(1)).toEqual([90]);
  });

  it('getAdminRecentUsers passes the limit', async () => {
    vi.mocked(sql).mockResolvedValueOnce([]);

    expect(await getAdminRecentUsers(25)).toEqual([]);
    expect(vi.mocked(sql).mock.calls[0]).toContain(25);
  });

  it('recordShelfView upserts a daily counter for public shelves only', async () => {
    vi.mocked(sql).mockResolvedValueOnce([]);

    await recordShelfView('tok12345', 'embed', 'blog.example.com');

    const [strings, ...values] = vi.mocked(sql).mock.calls[0];
    const query = (strings as unknown as string[]).join('?');
    expect(query).toContain('INSERT INTO shelf_view_daily');
    expect(query).toContain('is_public = true');
    expect(query).toContain('ON CONFLICT (shelf_id, day, surface, embed_host)');
    expect(query).toContain('views = shelf_view_daily.views + 1');
    expect(values).toEqual(['embed', 'blog.example.com', 'tok12345']);
  });

  it('recordShelfView stores an empty embed host for shelf page views', async () => {
    vi.mocked(sql).mockResolvedValueOnce([]);

    await recordShelfView('tok12345', 'shelf');

    expect(vi.mocked(sql).mock.calls[0].slice(1)).toEqual(['shelf', '', 'tok12345']);
  });

  it('getAdminViewSeries passes the bucket, window and step', async () => {
    const rows = [{ bucket_start: new Date('2026-10-26'), shelf: 4, embed: 2 }];
    vi.mocked(sql).mockResolvedValueOnce(rows);

    expect(await getAdminViewSeries(7, 'day')).toEqual(rows);
    expect(vi.mocked(sql).mock.calls[0].slice(1)).toEqual(['day', 6, 'day', 1, 'day']);
  });

  it('getAdminTopShelves passes the day window and limit', async () => {
    vi.mocked(sql).mockResolvedValueOnce([]);

    expect(await getAdminTopShelves(30, 10)).toEqual([]);
    expect(vi.mocked(sql).mock.calls[0].slice(1)).toEqual([30, 10]);
  });

  it('getAdminEmbedHosts passes the day window and limit and skips blank hosts', async () => {
    const rows = [{ embed_host: 'blog.example.com', shelf_count: 1, views: 5 }];
    vi.mocked(sql).mockResolvedValueOnce(rows);

    expect(await getAdminEmbedHosts(30, 10)).toEqual(rows);
    const [strings, ...values] = vi.mocked(sql).mock.calls[0];
    expect((strings as unknown as string[]).join('?')).toContain("embed_host <> ''");
    expect(values).toEqual([30, 10]);
  });
});

// ============================================================================
// OWNER VIEW COUNTS (issue #68)
// ============================================================================

describe('getShelfViewsForOwner', () => {
  beforeEach(() => {
    vi.mocked(sql).mockReset();
  });

  it('merges totals with the busiest embedding site per shelf', async () => {
    vi.mocked(sql)
      .mockResolvedValueOnce([
        { shelf_id: 's1', views_7d: 14, views_total: 40 },
        { shelf_id: 's2', views_7d: 0, views_total: 3 },
      ] as never)
      .mockResolvedValueOnce([{ shelf_id: 's1', embed_host: 'yoursite.com', views: 9 }] as never);

    const views = await getShelfViewsForOwner('user-1');

    expect(views.get('s1')).toEqual({
      views_7d: 14,
      views_total: 40,
      top_embed_host: 'yoursite.com',
      top_embed_host_views: 9,
    });
    expect(views.get('s2')).toMatchObject({ views_total: 3, top_embed_host: null });
    expect(views.has('never-viewed')).toBe(false);
  });

  it('scopes both queries to the owner', async () => {
    vi.mocked(sql).mockResolvedValue([] as never);

    await getShelfViewsForOwner('user-1');

    expect(sql).toHaveBeenCalledTimes(2);
    for (const call of vi.mocked(sql).mock.calls) {
      expect((call[0] as unknown as string[]).join('?')).toContain('s.user_id = ?');
      expect(call.slice(1)).toContain('user-1');
    }
  });
});
