'use client';

import { Item } from '@/lib/types/shelf';
import Image from 'next/image';
import { CoverPlaceholder } from './CoverPlaceholder';
import { NoteMarker } from './NoteMarker';
import { getAspectRatio, getAspectRatioNumeric } from '@/lib/constants/aspectRatios';
import { StarDisplay } from '@/components/ui/StarDisplay';
import { calculateJitter, getImageFitMode, isAmazonHostedImage } from '@/lib/utils/imageUtils';
import { useState } from 'react';
import { useShelf } from '@/lib/contexts/ShelfContext';
import { getSpotifyEmbed } from '@/lib/utils/spotifyEmbed';
import { SpotifyPlayBadge } from './SpotifyPlayBadge';
import { ITEM_TYPE_BADGE_LABELS } from '@/lib/constants/itemTypeLabels';

interface ItemCardProps {
  item: Item;
}

/**
 * ItemCard - Displays a single item (book, podcast, music) with image and metadata
 * 
 * Must be used within a ShelfProvider to access editMode and callbacks.
 * The context-based approach eliminates prop drilling in the shelf component hierarchy.
 * 
 * @see lib/contexts/ShelfContext.tsx for provider setup
 */
export function ItemCard({ item }: ItemCardProps) {
  const [imageError, setImageError] = useState(false);
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');

  const effectiveImageUrl = item.image_url;

  // Get state from context
  const shelf = useShelf();
  const editMode = shelf?.editMode ?? false;
  const theme = shelf?.theme;
  const cardBg =
    theme === 'dark' ? 'bg-gray-900' : theme === 'light' ? 'bg-white' : 'bg-white dark:bg-gray-900';
  const titleColor =
    theme === 'dark' ? 'text-gray-100' : theme === 'light' ? 'text-gray-900' : 'text-gray-900 dark:text-gray-100';
  const creatorColor =
    theme === 'dark' ? 'text-gray-400' : theme === 'light' ? 'text-gray-600' : 'text-gray-600 dark:text-gray-400';
  const noteColor =
    theme === 'dark'
      ? 'border-gray-800 text-gray-300'
      : theme === 'light'
      ? 'border-gray-100 text-gray-700'
      : 'border-gray-100 dark:border-gray-800 text-gray-700 dark:text-gray-300';
  
  // Get callbacks from context
  const handleItemClick = shelf?.onItemClick 
    ? () => shelf.onItemClick!(item) 
    : undefined;
  
  const handleDelete = shelf?.onDeleteItem 
    ? () => shelf.onDeleteItem!(item.id) 
    : undefined;
  
  const handleEditNote = shelf?.onEditNote 
    ? () => shelf.onEditNote!(item) 
    : undefined;

  const handleClick = () => {
    if (handleItemClick && !editMode) {
      handleItemClick();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (handleItemClick && !editMode && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      handleItemClick();
    }
  };

  const baseRatioStr = getAspectRatio(item.type);
  const baseRatioNum = getAspectRatioNumeric(item.type);
  const jitter = item.type === 'book' ? calculateJitter(item.id, 0.07) : 0;
  const adjustedRatioNum = baseRatioNum * (1 + jitter);
  const isClickable = handleItemClick && !editMode;
  const hasNotes = Boolean(item.notes);
  const isPlayable = getSpotifyEmbed(item) !== null;

  const badgeColor = {
    book: 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200',
    podcast: 'bg-purple-100 dark:bg-purple-900/50 text-purple-800 dark:text-purple-200',
    music: 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200',
    podcast_episode: 'bg-orange-100 dark:bg-orange-900/50 text-orange-800 dark:text-orange-200',
    video: 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200',
    link: 'bg-orange-100 dark:bg-orange-900/50 text-orange-800 dark:text-orange-200',
  };

  return (
    <div
      className={`group relative ${cardBg} rounded-lg shadow-sm overflow-hidden transition-all hover:shadow-lg hover:-translate-y-1 focus-within:ring-2 focus-within:ring-gray-500 focus-within:ring-offset-2 ${
        isClickable ? 'cursor-pointer' : ''
      }`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={isClickable ? 0 : undefined}
      role={isClickable ? 'button' : undefined}
      aria-label={isClickable ? `View details for ${item.title}` : undefined}
    >
      {/* Image Container */}
      <div
        className="relative bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-700"
        style={{ aspectRatio: adjustedRatioNum || baseRatioStr }}
      >
        {/* Item Image */}
        {effectiveImageUrl && !imageError && (
          <Image
            src={effectiveImageUrl}
            alt={item.title}
            fill
            className={`w-full h-full object-center ${fitMode === 'cover' ? 'object-cover' : 'object-contain'}`}
            sizes="(max-width: 640px) 100px, 140px"
            onLoadingComplete={(img) => {
              try {
                const containerRatio = adjustedRatioNum;
                const isAmazon = isAmazonHostedImage(item.image_url || '');
                if (isAmazon) {
                  setFitMode('contain');
                  return;
                }
                setFitMode(getImageFitMode(img.naturalWidth, img.naturalHeight, containerRatio));
              } catch {
                setFitMode('cover');
              }
            }}
            onError={() => setImageError(true)}
            unoptimized
          />
        )}

        {/* Placeholder cover when there's no image or it fails to load */}
        {(!effectiveImageUrl || imageError) && (
          <CoverPlaceholder
            item={item}
            clearNoteMarker={editMode ? Boolean(handleEditNote) : (hasNotes || isPlayable)}
          />
        )}

        {!editMode && hasNotes && <NoteMarker />}

        {/* Type Badge */}
        <div className="absolute top-1 right-1 sm:top-2 sm:right-2 max-w-[calc(100%-2.75rem)] sm:max-w-[calc(100%-3.5rem)]">
          <span className={`block truncate px-1.5 py-0.5 sm:px-2 sm:py-1 text-[10px] sm:text-xs font-medium rounded-full ${badgeColor[item.type]}`}>
            {ITEM_TYPE_BADGE_LABELS[item.type]}
          </span>
        </div>

        {/* Spotify ▶ - clicking the card opens the item window with the player */}
        {isPlayable && !editMode && <SpotifyPlayBadge />}

        {/* Delete Button - Always visible in edit mode for better discoverability */}
        {editMode && handleDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDelete();
            }}
            onPointerDown={e => e.stopPropagation()}
            className="absolute top-1 left-1 sm:top-2 sm:left-2 p-1.5 sm:p-2 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors"
            title="Delete item"
          >
            <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}

        {/* Edit Note Button (edit mode) - Always visible for better discoverability */}
        {editMode && handleEditNote && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleEditNote();
            }}
            onPointerDown={e => e.stopPropagation()}
            className={`absolute bottom-1 left-1 sm:bottom-2 sm:left-2 flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md text-[10px] sm:text-xs font-medium transition-colors ${
              hasNotes 
                ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-100' 
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
            title={hasNotes ? 'Edit note' : 'Add note'}
            data-testid={hasNotes ? 'edit-note-button' : 'add-note-button'}
          >
            <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
            <span className="hidden sm:inline">{hasNotes ? 'Edit' : 'Note'}</span>
          </button>
        )}
      </div>

      {/* Item Metadata */}
      <div className="p-2 sm:p-3">
        <h3 className={`font-semibold text-xs sm:text-sm ${titleColor} line-clamp-2 mb-0.5 sm:mb-1`}>
          {item.title}
        </h3>
        <p className={`text-[10px] sm:text-xs ${creatorColor} line-clamp-1`}>{item.creator}</p>
        
        {/* Rating display */}
        {item.rating && (
          <div className="mt-0.5 sm:mt-1">
            <StarDisplay rating={item.rating} size="sm" />
          </div>
        )}
        
        {/* Note teaser - the full note is in the HTML; the popup shows it in full */}
        {!editMode && hasNotes && (
          <p className={`mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 border-t font-serif italic text-[9px] sm:text-[9.75px] ${noteColor} line-clamp-2 leading-snug`} data-testid="note-preview">
            {item.notes}
          </p>
        )}
      </div>
    </div>
  );
}
