'use client';

import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { AddItemForm, AddedItem } from '@/components/shelf/AddItemForm';
import { useRouter } from 'next/navigation';

/** How long the "added" confirmation shows before the shelf opens. */
export const OPEN_SHELF_DELAY_MS = 1000;

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  shelfId: string;
  shelfName: string;
  onItemAdded: () => void;
}

export function AddItemModal({ 
  isOpen, 
  onClose, 
  shelfId, 
  shelfName, 
  onItemAdded 
}: AddItemModalProps) {
  const router = useRouter();
  const [added, setAdded] = useState<{ item?: AddedItem } | null>(null);
  const hasAddedItems = added !== null;

  // After the first add, confirm it, then open the shelf's edit page, where
  // more items and notes can be added. This is the flow from before #292,
  // landing on the edit page instead of the read-only one (#392). Staying in
  // the window with a note prompt read as unfinished.
  const handleItemAdded = (item?: AddedItem) => {
    setAdded({ item });
    onItemAdded();
  };

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => router.push(`/shelf/${shelfId}/edit`), OPEN_SHELF_DELAY_MS);
    return () => clearTimeout(timer);
  }, [added, router, shelfId]);

  // Handle animation state based on modal visibility
  // Use isOpen directly in classes instead of separate animation state to avoid effect issues
  const animationClasses = {
    icon: `transform transition-all duration-500 ${isOpen ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`,
    content: `transform transition-all duration-700 delay-200 ${isOpen ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`,
    form: `transform transition-all duration-700 delay-400 ${isOpen ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`,
    actions: `transform transition-all duration-700 delay-600 ${isOpen ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`
  };

  const handleViewShelf = () => {
    router.push(`/shelf/${shelfId}`);
  };

  const handleSkip = () => {
    onClose();
  };

  // Once an item is in, the shelf opens on its own; the buttons go away so
  // nothing competes with the confirmation.
  const footer = hasAddedItems ? undefined : (
    <>
      {/* Action buttons, pinned to the bottom of the modal */}
      <div className={`flex flex-col sm:flex-row gap-3 ${animationClasses.actions}`}>
        <button
          onClick={handleViewShelf}
          className="flex-1 px-4 py-3 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-all duration-200 font-medium text-center transform hover:scale-105 active:scale-95"
        >
          View Empty Shelf
        </button>
        <button
          onClick={handleSkip}
          className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-all duration-200 font-medium text-center transform hover:scale-105 active:scale-95"
        >
          Add Items Later
        </button>
      </div>

      {/* Helper Text */}
      <p className={`text-xs text-gray-500 dark:text-gray-400 text-center mt-3 ${animationClasses.actions}`}>
        You can always add or edit items later from your shelf page
      </p>
    </>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} footer={footer}>
      <div className="p-6">
        {/* Success Header */}
        <div className="mb-6 text-center">
          <div className="mb-4">
            <div className={animationClasses.icon}>
              <svg 
                className="w-12 h-12 mx-auto text-green-500 animate-bounce" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" 
                />
              </svg>
            </div>
          </div>
          <div className={animationClasses.content}>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              Shelf Created Successfully!
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-1">
              <span className="font-medium">&ldquo;{shelfName}&rdquo;</span> is ready to go
            </p>
            {!hasAddedItems && (
              <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                Let&apos;s add your first item ✨
              </p>
            )}
          </div>
        </div>

        {added ? (
          <div
            role="status"
            className="rounded-lg border border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-950/40 p-4 text-center"
          >
            <p className="font-medium text-green-900 dark:text-green-200">
              {added.item ? <>Added &ldquo;{added.item.title}&rdquo; to your shelf.</> : 'Added to your shelf.'}
            </p>
            <p className="mt-1 text-sm text-green-800 dark:text-green-300">Opening your shelf…</p>
          </div>
        ) : (
          <div className={animationClasses.form}>
            <AddItemForm shelfId={shelfId} onItemAdded={handleItemAdded} />
          </div>
        )}

      </div>
    </Modal>
  );
}