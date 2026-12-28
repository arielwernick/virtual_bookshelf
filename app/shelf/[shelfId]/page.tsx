'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { ShelfGrid } from '@/components/shelf/ShelfGrid';
import { ItemModal } from '@/components/shelf/ItemModal';
import { ShareModal } from '@/components/shelf/ShareModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { SkeletonItemGrid } from '@/components/ui/SkeletonLoader';
import { PipWakeupMascot } from '@/components/mascot';
import { Item } from '@/lib/types/shelf';
import Link from 'next/link';
import { ShelfLoadError } from './ShelfLoadError';

interface ShelfPageData {
  id: string;
  /** Only present for the owner */
  user_id?: string;
  is_owner?: boolean;
  name: string;
  description: string | null;
  items: Item[];
  share_token: string;
  is_public: boolean;
}

export default function ShelfPage() {
  const params = useParams();
  const shelfId = params?.shelfId as string;

  const [shelfData, setShelfData] = useState<ShelfPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<'not_found' | 'failed' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    if (!shelfId) return;

    async function fetchData() {
      try {
        const shelfRes = await fetch(`/api/shelf/${shelfId}`);
        if (!shelfRes.ok) {
          // 403 is someone else's private shelf: trying again won't help
          setError(shelfRes.status === 404 || shelfRes.status === 403 ? 'not_found' : 'failed');
          setLoading(false);
          return;
        }
        const shelfJson = await shelfRes.json();
        setShelfData(shelfJson.data);

        // The server says whether the signed-in person owns this shelf, so
        // visitors are never sent the owner's id to compare against.
        setIsOwner(shelfJson.data.is_owner === true);
      } catch (err) {
        console.error('Error fetching shelf:', err);
        setError('failed');
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [shelfId, attempt]);

  const retry = () => {
    setError(null);
    setLoading(true);
    setAttempt((n) => n + 1);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
        {/* Header Skeleton */}
        <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex justify-between items-center mb-4">
              <div>
                <div className="h-9 w-48 bg-gray-200 dark:bg-gray-700 rounded animate-pulse mb-2"></div>
                <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
              </div>
              <div className="flex gap-3">
                <div className="h-10 w-28 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse"></div>
                <div className="h-10 w-24 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse"></div>
              </div>
            </div>
          </div>
        </header>
        {/* Items Skeleton */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <SkeletonItemGrid count={10} />
        </main>
      </div>
    );
  }

  if (error || !shelfData) {
    return <ShelfLoadError kind={error ?? 'not_found'} onRetry={retry} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Breadcrumbs
            items={
              isOwner
                ? [
                    { label: 'Home', href: '/' },
                    { label: 'My Shelves', href: '/dashboard' },
                    { label: shelfData.name },
                  ]
                : [{ label: 'Home', href: '/' }, { label: shelfData.name }]
            }
            className="mb-3"
          />
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">{shelfData.name}</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {shelfData.items.length} {shelfData.items.length === 1 ? 'item' : 'items'}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowShareModal(true)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-sm font-medium"
              >
                Share Shelf
              </button>
              {isOwner && (
                <Link
                  href={`/shelf/${shelfId}/edit`}
                  className="px-4 py-2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors text-sm font-medium"
                >
                  Edit Shelf
                </Link>
              )}
            </div>
          </div>
          {shelfData.description && (
            <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-800">
              <p className="text-gray-700 dark:text-gray-300">{shelfData.description}</p>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {shelfData.items.length === 0 ? (
          <EmptyState
            icon={<PipWakeupMascot surface="empty_shelf" />}
            heading="Your shelf is empty"
            subheading={
              isOwner
                ? 'Add your first book, podcast, or album to get started'
                : 'Check back later for updates.'
            }
            ctaText={isOwner ? 'Add Item' : undefined}
            ctaHref={isOwner ? `/shelf/${shelfId}/edit` : undefined}
          />
        ) : (
          <ShelfGrid items={shelfData.items} onItemClick={setSelectedItem} />
        )}
      </main>

      <ItemModal
        item={selectedItem}
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        items={shelfData.items}
        onNavigate={setSelectedItem}
      />

      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        shareToken={shelfData.share_token}
        shelfName={shelfData.name}
        isPublic={shelfData.is_public}
        onPublishToggle={isOwner ? async (isPublic) => {
          const res = await fetch(`/api/shelf/${shelfId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_public: isPublic }),
          });
          if (res.ok) {
            setShelfData(prev => prev ? { ...prev, is_public: isPublic } : null);
          }
        } : undefined}
      />

      <footer className="mt-16 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Powered by <Link href="/" className="font-medium text-gray-900 dark:text-gray-100 hover:underline">Virtual Bookshelf</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
