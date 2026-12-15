'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EmptyState } from '@/components/ui/EmptyState';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { SkeletonShelfGrid } from '@/components/ui/SkeletonLoader';
import { AddItemModal } from '@/components/shelf/AddItemModal';
import { ShelfPreviewCard } from '@/components/shelf/ShelfPreviewCard';
import { PipWakeupMascot } from '@/components/mascot';
import type { ShelfPreviewItem, ShelfViewSummary } from '@/lib/types/shelf';
import { hasPendingImportDraft } from '@/lib/utils/importDraft';

interface Shelf {
  id: string;
  name: string;
  description: string | null;
  share_token: string;
  is_public: boolean;
  item_count: number;
  preview_items: ShelfPreviewItem[];
  views?: ShelfViewSummary;
  created_at: string;
  updated_at: string;
}

interface DashboardData {
  user_id: string;
  username: string | null;
  email: string;
  shelves: Shelf[];
}

export default function DashboardClient() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creatingShelf, setCreatingShelf] = useState(false);
  const [shelfName, setShelfName] = useState('');
  const [shelfDescription, setShelfDescription] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [newShelfId, setNewShelfId] = useState<string>('');
  const [newShelfName, setNewShelfName] = useState<string>('');

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await fetch('/api/shelf/dashboard');

        // The page already sent signed-out visitors to /login on the server,
        // so a 401 here means the session ended in between. Not an error.
        if (res.status === 401) {
          router.replace('/login');
          return;
        }

        const json = await res.json();

        if (!json.success) {
          console.error('Dashboard API error:', json.error);
          setError('Failed to load dashboard');
          return;
        }

        // A visitor who previewed a pasted list and then signed in (Google
        // sign-in always lands here) goes back to finish saving that shelf.
        if (hasPendingImportDraft()) {
          router.replace('/import');
          return;
        }

        setData(json.data);
      } catch (err) {
        console.error('Failed to fetch dashboard:', err);
        setError('Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [router]);

  const handleCreateShelf = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingShelf(true);
    setError('');

    try {
      const res = await fetch('/api/shelf/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: shelfName,
          description: shelfDescription || undefined,
        }),
      });

      const json = await res.json();

      if (!json.success) {
        setError(json.error || 'Failed to create shelf');
        setCreatingShelf(false);
        return;
      }

      // Store new shelf info for modal
      setNewShelfId(json.data.id);
      setNewShelfName(shelfName);

      // Clear form
      setShelfName('');
      setShelfDescription('');
      setShowCreateForm(false);
      setCreatingShelf(false);

      // Refresh dashboard data to include new shelf
      const dashRes = await fetch('/api/shelf/dashboard');
      const dashJson = await dashRes.json();
      if (dashJson.success) {
        setData(dashJson.data);
      }

      // Show add item modal
      setShowAddItemModal(true);
    } catch {
      setError('Something went wrong. Please try again.');
      setCreatingShelf(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900">
        <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header Skeleton */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="h-9 w-40 bg-gray-200 dark:bg-gray-700 rounded animate-pulse mb-2"></div>
                <div className="h-5 w-56 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
              </div>
              <div className="h-12 w-36 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse"></div>
            </div>
          </div>
          {/* Shelf Cards Skeleton */}
          <SkeletonShelfGrid count={6} />
        </main>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900 flex items-center justify-center">
        <main id="main-content" className="text-gray-600 dark:text-gray-400">{error || 'Failed to load dashboard'}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900">
      {/* Main Content */}
      <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'My Shelves' }]} className="mb-4" />
        {/* Section Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">My Shelves</h1>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                {data.shelves.length === 0
                  ? "You don't have any shelves yet. Create one to get started!"
                  : `You have ${data.shelves.length} ${data.shelves.length === 1 ? 'shelf' : 'shelves'}`}
              </p>
            </div>
            {/* Only show header button when user has shelves - empty state has its own CTA */}
            {!showCreateForm && data.shelves.length > 0 && (
              <button
                onClick={() => setShowCreateForm(true)}
                className="px-6 py-3 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors font-medium"
              >
                + Create Shelf
              </button>
            )}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-200 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Create Shelf Form */}
        {showCreateForm && (
          <div className="mb-8 bg-white dark:bg-gray-900 rounded-lg shadow-sm p-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-6">Create New Shelf</h2>
            <form onSubmit={handleCreateShelf} className="space-y-4">
              <div>
                <label htmlFor="shelfName" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Shelf Name *
                </label>
                <input
                  id="shelfName"
                  type="text"
                  value={shelfName}
                  onChange={(e) => setShelfName(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-gray-900 dark:focus:ring-gray-100 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                  placeholder="e.g., My Reading List"
                  required
                  maxLength={100}
                  disabled={creatingShelf}
                />
              </div>

              <div>
                <label htmlFor="shelfDescription" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Description (optional)
                </label>
                <textarea
                  id="shelfDescription"
                  value={shelfDescription}
                  onChange={(e) => setShelfDescription(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-gray-900 dark:focus:ring-gray-100 focus:border-transparent resize-none bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                  placeholder="A brief description of this shelf..."
                  rows={3}
                  maxLength={1000}
                  disabled={creatingShelf}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={creatingShelf || !shelfName.trim()}
                  className="px-6 py-2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-all duration-200 font-medium disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 active:scale-95"
                >
                  {creatingShelf ? (
                    <div className="flex items-center gap-2">
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white dark:text-gray-900" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Creating...
                    </div>
                  ) : (
                    'Create Shelf'
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateForm(false);
                    setShelfName('');
                    setShelfDescription('');
                  }}
                  className="px-6 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Shelves Grid */}
        {data.shelves.length === 0 ? (
          <EmptyState
            icon={<PipWakeupMascot surface="empty_dashboard" />}
            heading="Create your first shelf"
            subheading="Share your favorite books, podcasts, music, videos, and links with the world"
            ctaText={showCreateForm ? undefined : "Create Shelf"}
            onCTA={showCreateForm ? undefined : () => setShowCreateForm(true)}
          />
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.shelves.map((shelf) => (
              <ShelfPreviewCard key={shelf.id} shelf={shelf} />
            ))}
          </div>
        )}

        {/* Your shelves are yours: one file with everything on them (#289) */}
        {data.shelves.length > 0 && (
          <p className="mt-10 text-sm text-gray-500 dark:text-gray-400">
            Your shelves are yours.{' '}
            <a
              href="/api/account/export"
              download
              className="font-medium text-gray-700 dark:text-gray-300 underline hover:text-gray-900 dark:hover:text-gray-100"
            >
              Export my data
            </a>
            {' · '}
            <Link
              href="/mcp"
              className="font-medium text-gray-700 dark:text-gray-300 underline hover:text-gray-900 dark:hover:text-gray-100"
            >
              Connect via MCP
            </Link>
          </p>
        )}
      </main>

      {/* Add Item Modal */}
      {/* Keyed by shelf, so a second new shelf starts with a clean "added" count */}
      <AddItemModal
        key={newShelfId || 'none'}
        isOpen={showAddItemModal}
        onClose={() => {
          setShowAddItemModal(false);
          setNewShelfId('');
          setNewShelfName('');
        }}
        shelfId={newShelfId}
        shelfName={newShelfName}
        onItemAdded={async () => {
          // Refresh dashboard data to show updated item counts
          try {
            const res = await fetch('/api/shelf/dashboard');
            const json = await res.json();
            if (json.success) {
              setData(json.data);
            }
          } catch (error) {
            console.error('Failed to refresh dashboard:', error);
          }
        }}
      />
    </div>
  );
}
