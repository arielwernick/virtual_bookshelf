import { useRef, useState } from 'react';
import { ItemType } from '@/lib/types/shelf';

export interface SearchResult {
  id: string;
  title: string;
  creator: string;
  imageUrl: string;
  externalUrl: string;
  type: 'book' | 'music' | 'podcast';
}

export function useSearch() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  // Bumped on every search and reset, so a response that arrives after the
  // user started a new search or switched item type is dropped.
  const requestId = useRef(0);

  const handleSearch = async (itemType: ItemType) => {
    if (!searchQuery.trim()) return;

    const id = ++requestId.current;
    setLoading(true);
    try {
      const endpoint = itemType === 'book'
        ? `/api/search/books?q=${encodeURIComponent(searchQuery)}`
        : `/api/search/music?q=${encodeURIComponent(searchQuery)}&type=${itemType === 'podcast' ? 'podcast' : 'music'}`;

      const res = await fetch(endpoint);
      const data = await res.json();
      if (id !== requestId.current) return;

      if (data.success) {
        setSearchResults(data.data);
      }
    } catch (error) {
      if (id === requestId.current) console.error('Search error:', error);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  /** Clear the query and results, and ignore any search still in flight. */
  const reset = () => {
    requestId.current++;
    setSearchQuery('');
    setSearchResults([]);
    setLoading(false);
  };

  return {
    searchQuery,
    setSearchQuery,
    searchResults,
    loading,
    handleSearch,
    reset,
  };
}
