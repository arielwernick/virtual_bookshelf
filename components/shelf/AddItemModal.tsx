'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { AddItemForm, AddedItem } from '@/components/shelf/AddItemForm';
import { AddedStatus, AddedSoFar, NOTHING_ADDED } from '@/components/shelf/AddedStatus';
import { useRouter } from 'next/navigation';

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
  const [added, setAdded] = useState<AddedSoFar>(NOTHING_ADDED);
  const hasAddedItems = added.count > 0;

  // The window stays open so the next item is one search away. It used to open
  // the shelf after the first add (#392), and many new users stopped at one
  // item. There is no note prompt here: that is what read as unfinished.
  const handleItemAdded = (item?: AddedItem) => {
    setAdded((prev) => ({ count: prev.count + 1, last: item }));
    onItemAdded();
  };

  // Handle animation state based on modal visibility
  // Use isOpen directly in classes instead of separate animation state to avoid effect issues
  const animationClasses = {
    icon: `transform transition-all duration-500 ${isOpen ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`,
    content: `transform transition-all duration-700 delay-200 ${isOpen ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`,
    form: `transform transition-all duration-700 delay-400 ${isOpen ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`,
    actions: `transform transition-all duration-700 delay-600 ${isOpen ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`
  };

  const footer = (
    <div className={`flex items-center justify-between gap-3 ${animationClasses.actions}`}>
      <AddedStatus added={added} />
      {hasAddedItems ? (
        <button
          onClick={() => router.push(`/shelf/${shelfId}/edit`)}
          className="px-6 py-2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors font-medium"
        >
          Done
        </button>
      ) : (
        <button
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 transition-colors"
        >
          Skip for now
        </button>
      )}
    </div>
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
            <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              {hasAddedItems ? 'What else belongs on it?' : <>Let&apos;s add your first item ✨</>}
            </p>
          </div>
        </div>

        <div className={animationClasses.form}>
          <AddItemForm shelfId={shelfId} onItemAdded={handleItemAdded} />
        </div>
      </div>
    </Modal>
  );
}
