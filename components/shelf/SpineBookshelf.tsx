'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { BookcaseStyle, Item, ItemType } from '@/lib/types/shelf';
import {
  BOOKCASE_STYLE_IDS,
  BOOKCASE_THEMES,
  computeSpineMetrics,
  packSpineRows,
  SpineMetrics,
} from '@/lib/utils/spineStyle';
import { MOBILE_BREAKPOINT } from '@/lib/utils/shelfLayout';
import { StarDisplay } from '@/components/ui/StarDisplay';
import { CoverPlaceholder } from './CoverPlaceholder';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const TOUR_INTERVAL_MS = 3200;
const MOBILE_SPINE_SCALE = 0.84;
const REEL_SPINE_SCALE = 0.78;

type SpineQuickFilter = 'all' | 'annotated' | 'five-star';

function resolveItemCoverUrl(item: Item): string | null {
  if (item.type === 'stock') {
    return `https://financialmodelingprep.com/image-stock/${encodeURIComponent(item.creator)}.png`;
  }
  return item.image_url;
}

function mediaTypeLabel(type: ItemType): string {
  switch (type) {
    case 'podcast_episode':
      return 'Episode';
    case 'book':
      return 'Book';
    case 'music':
      return 'Album';
    case 'podcast':
      return 'Podcast';
    case 'video':
      return 'Video';
    case 'stock':
      return 'Stock';
    default:
      return 'Link';
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

// ============================================================================
// SINGLE 3D SPINE ITEM
// ============================================================================

interface SpineBookProps {
  item: Item;
  metrics: SpineMetrics;
  scale: number;
  leaning: boolean;
  edgeRight: boolean;
  isActive: boolean;
  isDimmed: boolean;
  onHover: (item: Item | null) => void;
  onSelect: (item: Item) => void;
}

function SpineBook({
  item,
  metrics,
  scale,
  leaning,
  edgeRight,
  isActive,
  isDimmed,
  onHover,
  onSelect,
}: SpineBookProps) {
  const [imgError, setImgError] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const coverUrl = resolveItemCoverUrl(item);

  // Gently scroll the active book into view as Shelf Tour moves across rows
  useEffect(() => {
    if (isActive && typeof buttonRef.current?.scrollIntoView === 'function') {
      buttonRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isActive]);

  const width = Math.round(metrics.width * scale);
  const height = Math.round(metrics.height * scale);
  const coverWidth = Math.round(metrics.coverWidth * scale);

  const { swatch, hasBands, doubleBand, hasRibs, annotationTabs, silhouette } = metrics;
  const isFiveStar = item.rating === 5;
  const displayTitle = silhouette === 'plaque' ? item.creator : item.title;
  const displayCreator = silhouette === 'plaque' ? item.title : item.creator;

  return (
    <button
      ref={buttonRef}
      type="button"
      data-testid="spine-item"
      data-item-id={item.id}
      data-item-type={item.type}
      data-leaning={leaning && !isActive ? 'true' : 'false'}
      data-edge={edgeRight ? 'right' : 'none'}
      data-active={isActive ? 'true' : 'false'}
      data-dimmed={isDimmed ? 'true' : 'false'}
      onMouseEnter={() => onHover(item)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(item)}
      onBlur={() => onHover(null)}
      onClick={() => onSelect(item)}
      aria-label={`${item.title} by ${item.creator}${item.rating ? `, rated ${item.rating} out of 5` : ''}${item.notes ? ', includes curator note' : ''}`}
      className="spine-book group relative flex-shrink-0 cursor-pointer text-left focus:outline-none"
      style={{
        width: `${width}px`,
        height: `${height}px`,
      }}
    >
      {/* Glossy vinyl record peeking out from music sleeves on hover / active */}
      {silhouette === 'vinyl' && (
        <span aria-hidden="true" className="spine-vinyl-disc pointer-events-none" />
      )}

      {/* BookTok sticky annotation tabs peeking from the top page edge */}
      {annotationTabs.length > 0 && (
        <span
          aria-hidden="true"
          data-testid="annotation-tabs"
          className="pointer-events-none absolute -top-2.5 left-1 right-1 flex justify-center gap-0.5"
          style={{ transform: 'translateZ(-4px)' }}
        >
          {annotationTabs.map((color, idx) => (
            <span
              key={idx}
              className="block h-3 w-2 rounded-t-[2px] shadow-xs"
              style={{
                backgroundColor: color,
                opacity: 0.94,
                transform: `translateY(${idx % 2 === 0 ? '0px' : '1.5px'})`,
              }}
            />
          ))}
        </span>
      )}

      {/* Top paper page block (visible in 3D as the book tilts/pulls out) */}
      {silhouette !== 'plaque' && (
        <span
          aria-hidden="true"
          className="spine-face-pages-top"
          style={{
            height: `${coverWidth}px`,
          }}
        />
      )}

      {/* Front-facing spine */}
      <span
        className="spine-face-spine flex flex-col items-center justify-between overflow-hidden px-1 py-2.5"
        style={{
          backgroundColor: swatch.bg,
          color: swatch.text,
          borderTop: `1px solid ${swatch.accent}33`,
        }}
      >
        {/* Woven cloth headband along top edge of hardcover books */}
        {silhouette === 'book' && <span aria-hidden="true" className="spine-headband" />}

        {/* Top foil / embossed rib / vinyl / audio accent band */}
        {hasRibs ? (
          <span aria-hidden="true" className="mt-0.5 flex w-full flex-col gap-[5px] px-0.5">
            <span className="spine-rib" />
            <span className="block h-[1.5px] w-full opacity-75" style={{ backgroundColor: swatch.accent }} />
          </span>
        ) : hasBands ? (
          <span aria-hidden="true" className="mt-0.5 flex w-full flex-col gap-[3px] px-0.5">
            <span className="block h-[2px] w-full opacity-75" style={{ backgroundColor: swatch.accent }} />
            {doubleBand && (
              <span className="block h-[1px] w-full opacity-55" style={{ backgroundColor: swatch.accent }} />
            )}
          </span>
        ) : silhouette === 'vinyl' ? (
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full border opacity-85"
            style={{ borderColor: swatch.accent, background: 'radial-gradient(circle, transparent 30%, currentColor 34%)' }}
          />
        ) : silhouette === 'audio' ? (
          <span
            aria-hidden="true"
            className="h-1.5 w-3/4 rounded-full opacity-80"
            style={{ backgroundColor: swatch.accent }}
          />
        ) : silhouette === 'video' ? (
          <span
            aria-hidden="true"
            className="h-2 w-full rounded-[1px] opacity-85"
            style={{ backgroundColor: '#ef4444' }}
          />
        ) : silhouette === 'plaque' ? (
          <span
            aria-hidden="true"
            className="text-[8px] font-bold uppercase tracking-widest opacity-80"
            style={{ color: swatch.accent }}
          >
            LIVE
          </span>
        ) : (
          <span aria-hidden="true" className="h-1 w-2/3 opacity-45" style={{ backgroundColor: swatch.accent }} />
        )}

        {/* Vertical spine title + subtle creator */}
        <span className="spine-vertical-text flex min-h-0 flex-1 items-center justify-center gap-1.5 overflow-hidden pt-1.5 pb-2.5">
          <span
            className={`max-h-full overflow-hidden text-ellipsis whitespace-nowrap leading-none tracking-wide ${
              swatch.font === 'serif' ? 'font-serif font-semibold' : 'font-sans font-bold'
            }`}
            style={{
              fontSize: width >= 44 ? '12.5px' : width >= 34 ? '11px' : '9.5px',
            }}
          >
            {displayTitle}
          </span>
          {width >= 38 && displayCreator && (
            <span
              className="hidden max-h-[36%] overflow-hidden text-ellipsis whitespace-nowrap opacity-75 sm:inline"
              style={{ fontSize: '9px' }}
            >
              {displayCreator}
            </span>
          )}
        </span>

        {/* Bottom 5-star foil emblem or matching foil band / rib */}
        <span aria-hidden="true" className="flex w-full flex-col items-center gap-1 px-0.5 pt-0.5">
          {isFiveStar && (
            <span
              data-testid="five-star-foil"
              className="text-[10px] leading-none"
              style={{ color: swatch.accent }}
              title="5-star favorite"
            >
              ★
            </span>
          )}
          {hasRibs ? (
            <span className="spine-rib" />
          ) : hasBands ? (
            <span className="block h-[2px] w-full opacity-75" style={{ backgroundColor: swatch.accent }} />
          ) : null}
        </span>
      </span>

      {/* 3D Front Cover face (rotates into view on hover / spotlight / tour) */}
      <span
        aria-hidden="true"
        className="spine-face-cover"
        style={{
          width: `${coverWidth}px`,
          backgroundColor: item.type === 'stock' ? '#ffffff' : swatch.bgDeep,
        }}
      >
        {coverUrl && !imgError ? (
          <Image
            src={coverUrl}
            alt=""
            fill
            sizes="180px"
            className={item.type === 'stock' ? 'object-contain p-3' : 'object-cover'}
            onError={() => setImgError(true)}
            unoptimized
          />
        ) : (
          <CoverPlaceholder item={item} />
        )}
        {/* Subtle book-hinge groove shadow along spine edge */}
        <span
          className="pointer-events-none absolute inset-y-0 left-0 w-3.5"
          style={{
            background: 'linear-gradient(90deg, rgba(0,0,0,0.42) 0%, rgba(255,255,255,0.16) 40%, rgba(0,0,0,0.08) 65%, transparent 100%)',
          }}
        />
      </span>
    </button>
  );
}

// ============================================================================
// BOOKTOK SHELF TOUR SPOTLIGHT CARD
// ============================================================================

interface TourSpotlightCardProps {
  item: Item;
  index: number;
  total: number;
  paused: boolean;
  reelMode: boolean;
  onToggleReelMode: () => void;
  onTogglePause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onStop: () => void;
  onOpenModal: (item: Item) => void;
}

function TourSpotlightCard({
  item,
  index,
  total,
  paused,
  reelMode,
  onToggleReelMode,
  onTogglePause,
  onPrev,
  onNext,
  onStop,
  onOpenModal,
}: TourSpotlightCardProps) {
  const [imgError, setImgError] = useState(false);
  const coverUrl = resolveItemCoverUrl(item);

  return (
    <div
      data-testid="shelf-tour-card"
      className="relative mb-4 overflow-hidden rounded-xl border border-amber-200/70 dark:border-amber-700/40 bg-white/95 dark:bg-gray-900/95 p-4 shadow-lg backdrop-blur-md transition-all"
    >
      {/* Animated 3.2s tour cadence bar */}
      {!paused && total > 1 && (
        <div
          key={`${item.id}-${index}`}
          aria-hidden="true"
          className="spine-tour-bar absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-500 via-amber-400 to-rose-400"
        />
      )}

      <div className={`flex gap-3.5 ${reelMode ? 'flex-col' : 'flex-col sm:flex-row sm:items-center'}`}>
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          {/* Cover thumbnail */}
          <div
            className={`relative h-24 w-16 sm:h-28 sm:w-20 flex-shrink-0 overflow-hidden rounded-md shadow-md ${
              item.type === 'stock' ? 'bg-white' : 'bg-gray-100 dark:bg-gray-800'
            }`}
          >
            {coverUrl && !imgError ? (
              <Image
                key={item.id}
                src={coverUrl}
                alt={item.title}
                fill
                sizes="80px"
                className={item.type === 'stock' ? 'object-contain p-1.5' : 'object-cover'}
                onError={() => setImgError(true)}
                unoptimized
              />
            ) : (
              <CoverPlaceholder item={item} />
            )}
          </div>

          {/* Content */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/50 px-2 py-0.5 font-semibold text-amber-900 dark:text-amber-200">
                Shelf Tour · {index + 1} / {total}
              </span>
              <span className="uppercase tracking-wider text-[10px] font-medium">
                {mediaTypeLabel(item.type)}
              </span>
            </div>

            <h3 className="mt-1 truncate text-base sm:text-lg font-bold text-gray-900 dark:text-gray-100">
              {item.title}
            </h3>
            <p className="truncate text-xs sm:text-sm text-gray-600 dark:text-gray-400">
              {item.creator}
            </p>

            {item.rating ? (
              <div className="mt-1.5">
                <StarDisplay rating={item.rating} size="sm" />
              </div>
            ) : null}

            {item.notes?.trim() && (
              <blockquote
                className={`mt-2 border-l-2 border-amber-500 pl-2.5 font-serif italic text-xs sm:text-sm text-gray-700 dark:text-gray-300 ${
                  reelMode ? 'line-clamp-3' : 'line-clamp-2'
                }`}
              >
                {item.notes.trim()}
              </blockquote>
            )}
          </div>
        </div>

        {/* Tour controls */}
        <div
          className={`flex flex-wrap items-center gap-1.5 ${
            reelMode ? 'justify-between border-t border-gray-100 dark:border-gray-800 pt-2.5' : 'sm:flex-col sm:items-end'
          }`}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous item in tour"
              className="rounded-md border border-gray-200 dark:border-gray-700 p-1.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={paused ? 'Resume shelf tour' : 'Pause shelf tour'}
              className="rounded-md border border-gray-200 dark:border-gray-700 px-2.5 py-1 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next item in tour"
              className="rounded-md border border-gray-200 dark:border-gray-700 p-1.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleReelMode}
              aria-pressed={reelMode}
              title="Frame in a 9:16 portrait layout for TikTok & Reels screen recording"
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                reelMode
                  ? 'border-amber-700 bg-amber-700 text-white'
                  : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              9:16 Reel
            </button>
            <button
              type="button"
              onClick={() => onOpenModal(item)}
              className="rounded-md bg-gray-900 dark:bg-gray-100 px-2.5 py-1 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-200"
            >
              Inspect
            </button>
            <button
              type="button"
              onClick={onStop}
              className="rounded-md px-2 py-1 text-xs font-medium text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
            >
              Stop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN 3D SPINE BOOKSHELF COMPONENT
// ============================================================================

export interface SpineBookshelfProps {
  items: Item[];
  onItemClick?: (item: Item) => void;
  style?: BookcaseStyle;
  onStyleChange?: (style: BookcaseStyle) => void;
  /** Optional shelf title shown in the 9:16 BookTok Reel Frame header. */
  shelfName?: string;
  /** Show aesthetic theme picker and BookTok Shelf Tour button. */
  showControls?: boolean;
}

export function SpineBookshelf({
  items,
  onItemClick,
  style: controlledStyle,
  onStyleChange,
  shelfName,
  showControls = true,
}: SpineBookshelfProps) {
  const [internalStyle, setInternalStyle] = useState<BookcaseStyle>(controlledStyle ?? 'oak');
  const activeStyle = controlledStyle ?? internalStyle;
  const theme = BOOKCASE_THEMES[activeStyle];

  const handleStyleSelect = (next: BookcaseStyle) => {
    setInternalStyle(next);
    onStyleChange?.(next);
  };

  // Interactive BookTok quick filters (All / Annotated / 5-Star)
  const [quickFilter, setQuickFilter] = useState<SpineQuickFilter>('all');

  const annotatedCount = useMemo(() => items.filter((i) => Boolean(i.notes?.trim())).length, [items]);
  const fiveStarCount = useMemo(() => items.filter((i) => i.rating === 5).length, [items]);

  const effectiveQuickFilter: SpineQuickFilter =
    quickFilter === 'annotated' && annotatedCount === 0
      ? 'all'
      : quickFilter === 'five-star' && fiveStarCount === 0
        ? 'all'
        : quickFilter;

  const visibleItems = useMemo(() => {
    if (effectiveQuickFilter === 'annotated') {
      return items.filter((i) => Boolean(i.notes?.trim()));
    }
    if (effectiveQuickFilter === 'five-star') {
      return items.filter((i) => i.rating === 5);
    }
    return items;
  }, [items, effectiveQuickFilter]);

  // Hover, Shelf Tour & 9:16 BookTok Reel Frame state
  const [hoveredItem, setHoveredItem] = useState<Item | null>(null);
  const [tourActive, setTourActive] = useState(false);
  const [tourPaused, setTourPaused] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [reelMode, setReelMode] = useState(false);

  const safeTourIndex = visibleItems.length > 0 ? tourIndex % visibleItems.length : 0;
  const activeTourItem = tourActive && visibleItems.length > 0 ? visibleItems[safeTourIndex] : null;

  // Container measurement for variable-width spine row packing
  const stageRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ width: number; isMobile: boolean }>({
    width: 960,
    isMobile: false,
  });

  useIsomorphicLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const measure = () => {
      const nextWidth = el.clientWidth || 960;
      const nextMobile = typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT;
      setLayout((prev) =>
        prev.width === nextWidth && prev.isMobile === nextMobile
          ? prev
          : { width: nextWidth, isMobile: nextMobile },
      );
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [reelMode]);

  // Auto-advance Shelf Tour timer
  useEffect(() => {
    if (!tourActive || tourPaused || visibleItems.length <= 1) return;
    const timer = setInterval(() => {
      setTourIndex((prev) => (prev + 1) % visibleItems.length);
    }, TOUR_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [tourActive, tourPaused, visibleItems.length]);

  // Keyboard shortcuts during Shelf Tour (Left/Right/Escape)
  useEffect(() => {
    if (!tourActive) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setTourPaused(true);
        setTourIndex((prev) => (prev + 1) % visibleItems.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setTourPaused(true);
        setTourIndex((prev) => (prev - 1 + visibleItems.length) % visibleItems.length);
      } else if (e.key === 'Escape') {
        setTourActive(false);
        setTourPaused(false);
        setReelMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tourActive, visibleItems.length]);

  const effectiveWidth = reelMode ? Math.min(layout.width, 370) : layout.width;
  const effectiveCompact = reelMode || layout.isMobile;
  const rows = useMemo(
    () => packSpineRows(visibleItems, effectiveWidth, activeStyle, effectiveCompact),
    [visibleItems, effectiveWidth, activeStyle, effectiveCompact],
  );

  const scale = reelMode ? REEL_SPINE_SCALE : layout.isMobile ? MOBILE_SPINE_SCALE : 1;
  const previewItem = activeTourItem ?? hoveredItem;

  const handleQuickFilterToggle = (next: Exclude<SpineQuickFilter, 'all'>) => {
    setQuickFilter((prev) => (prev === next ? 'all' : next));
    setTourIndex(0);
  };

  const handleToggleTour = () => {
    if (tourActive) {
      setTourActive(false);
      setTourPaused(false);
      setReelMode(false);
    } else if (visibleItems.length > 0) {
      setTourIndex(0);
      setTourPaused(false);
      setTourActive(true);
    }
  };

  const handleSpineSelect = (item: Item) => {
    if (tourActive) {
      const idx = visibleItems.findIndex((i) => i.id === item.id);
      if (idx >= 0) {
        setTourIndex(idx);
        setTourPaused(true);
        return;
      }
    }
    onItemClick?.(item);
  };

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/60 dark:bg-gray-900/50 py-16 text-center text-sm text-gray-500 dark:text-gray-400">
        No items on this bookshelf yet.
      </div>
    );
  }

  return (
    <div data-testid="spine-bookshelf" data-bookcase-style={activeStyle} data-reel-mode={reelMode ? 'true' : 'false'}>
      {/* Aesthetic, Quick Filter & BookTok Shelf Tour Toolbar */}
      {showControls && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {/* Bookcase aesthetic pills */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Bookcase aesthetic">
            {BOOKCASE_STYLE_IDS.map((styleId) => {
              const t = BOOKCASE_THEMES[styleId];
              const selected = styleId === activeStyle;
              return (
                <button
                  key={styleId}
                  type="button"
                  onClick={() => handleStyleSelect(styleId)}
                  aria-pressed={selected}
                  title={t.tagline}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                    selected
                      ? 'border-gray-900 bg-gray-900 text-white dark:border-gray-100 dark:bg-gray-100 dark:text-gray-900 shadow-xs'
                      : 'border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-gray-900/70 text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: t.swatchHex }}
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right cluster: Interactive BookTok quick filters + Shelf Tour CTA */}
          <div className="flex flex-wrap items-center gap-2">
            {annotatedCount > 0 && annotatedCount < items.length && (
              <button
                type="button"
                onClick={() => handleQuickFilterToggle('annotated')}
                aria-pressed={effectiveQuickFilter === 'annotated'}
                title="Show only books with curator annotations"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  effectiveQuickFilter === 'annotated'
                    ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                    : 'border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-900/60 text-gray-600 dark:text-gray-400 hover:border-amber-400'
                }`}
              >
                <span className="inline-block h-2 w-2 rounded-[2px] bg-amber-400" aria-hidden="true" />
                <span>{annotatedCount} annotated</span>
              </button>
            )}

            {fiveStarCount > 0 && fiveStarCount < items.length && (
              <button
                type="button"
                onClick={() => handleQuickFilterToggle('five-star')}
                aria-pressed={effectiveQuickFilter === 'five-star'}
                title="Show only 5-star gold-foil picks"
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  effectiveQuickFilter === 'five-star'
                    ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                    : 'border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-900/60 text-gray-600 dark:text-gray-400 hover:border-amber-400'
                }`}
              >
                <span className="text-amber-500" aria-hidden="true">★</span>
                <span>{fiveStarCount} five-star</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleTour}
              aria-pressed={tourActive}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all shadow-xs ${
                tourActive
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-gray-900 text-white hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200'
              }`}
            >
              {tourActive ? (
                <>
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <rect x="6" y="6" width="12" height="12" rx="1.5" />
                  </svg>
                  <span>Stop Tour</span>
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  <span>Shelf Tour</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Stage wrapper — locks into a sleek 9:16 portrait Reel studio frame when reelMode is active */}
      <div
        ref={stageRef}
        className={
          reelMode
            ? 'mx-auto max-w-[396px] rounded-[28px] border border-gray-200 dark:border-gray-700 bg-gradient-to-b from-gray-100 to-gray-200/80 dark:from-gray-900 dark:to-gray-950 p-3.5 shadow-2xl transition-all'
            : 'transition-all'
        }
      >
        {reelMode && (
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="truncate text-sm font-bold text-gray-900 dark:text-gray-100">
              {shelfName || 'My 3D Bookshelf'}
            </span>
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              9:16 Reel
            </span>
          </div>
        )}

        {/* Cinematic BookTok Shelf Tour Spotlight Card */}
        {activeTourItem && (
          <TourSpotlightCard
            key={activeTourItem.id}
            item={activeTourItem}
            index={safeTourIndex}
            total={visibleItems.length}
            paused={tourPaused}
            reelMode={reelMode}
            onToggleReelMode={() => setReelMode((r) => !r)}
            onTogglePause={() => setTourPaused((p) => !p)}
            onPrev={() => {
              setTourPaused(true);
              setTourIndex((prev) => (prev - 1 + visibleItems.length) % visibleItems.length);
            }}
            onNext={() => {
              setTourPaused(true);
              setTourIndex((prev) => (prev + 1) % visibleItems.length);
            }}
            onStop={() => {
              setTourActive(false);
              setTourPaused(false);
              setReelMode(false);
            }}
            onOpenModal={(item) => onItemClick?.(item)}
          />
        )}

        {/* 3D Bookcase Cabinet */}
        <div
          className="rounded-2xl p-2.5 sm:p-3.5 shadow-xl transition-colors duration-300"
          style={{
            background: theme.frameBg,
            border: `2px solid ${theme.frameBorder}`,
          }}
        >
          <div className="space-y-3 sm:space-y-4">
            {rows.map((row, rowIndex) => (
              <div
                key={`spine-row-${rowIndex}`}
                className="relative overflow-visible rounded-lg"
                style={{
                  background: theme.backWallBg,
                  boxShadow:
                    'inset 0 14px 28px rgba(0,0,0,0.24), inset 0 -10px 18px rgba(0,0,0,0.16)',
                }}
              >
                {/* Soft overhead bookcase lamp glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-lg"
                  style={{ background: theme.topGlow }}
                />

                {/* 3D perspective stage for spines */}
                <div
                  className={`spine-scene relative flex items-end justify-start pt-9 pb-0 ${
                    effectiveCompact ? 'pl-3.5 pr-8' : 'pl-7 pr-14 sm:pt-11'
                  }`}
                  style={{ gap: '3px', minHeight: effectiveCompact ? '210px' : '276px' }}
                  role="list"
                  aria-label={`Bookshelf row ${rowIndex + 1}`}
                >
                  {row.items.map((item, idx) => {
                    const metrics = computeSpineMetrics(item, activeStyle);
                    const isLast = idx === row.items.length - 1;
                    const isActive = activeTourItem?.id === item.id;
                    const isDimmed = Boolean(activeTourItem && activeTourItem.id !== item.id);
                    const edgeRight =
                      row.items.length >= 4 &&
                      idx >= row.items.length - (effectiveCompact ? 3 : 2);

                    return (
                      <div
                        key={item.id}
                        role="listitem"
                        className={`relative flex-shrink-0 hover:z-30 focus-within:z-30 ${
                          isActive ? 'z-40' : 'z-10'
                        }`}
                      >
                        <SpineBook
                          item={item}
                          metrics={metrics}
                          scale={scale}
                          leaning={row.canLeanLast && isLast}
                          edgeRight={edgeRight}
                          isActive={isActive}
                          isDimmed={isDimmed}
                          onHover={setHoveredItem}
                          onSelect={handleSpineSelect}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Soft grounding contact shadow strip along the ledge */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none relative z-10 h-1 -mt-1"
                  style={{
                    background: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.28) 100%)',
                  }}
                />

                {/* 3D Beveled Wooden Shelf Ledge */}
                <div
                  aria-hidden="true"
                  className="spine-wood-ledge relative z-10 h-3.5 sm:h-4 rounded-b-md"
                  style={{
                    background: theme.ledgeBg,
                    borderTop: `1px solid ${theme.ledgeTopEdge}`,
                    boxShadow: theme.ledgeShadow,
                  }}
                />
              </div>
            ))}
          </div>

          {/* Live hover / shelf footer plaque */}
          <div
            className="mt-3 flex min-h-[38px] items-center justify-between gap-3 rounded-lg px-3.5 py-2 text-xs transition-all"
            style={{
              background: theme.plaqueBg,
              color: theme.plaqueText,
            }}
          >
            {previewItem ? (
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="truncate font-semibold">{previewItem.title}</span>
                <span className="truncate opacity-75" style={{ color: theme.plaqueMuted }}>
                  — {previewItem.creator}
                </span>
                {previewItem.rating ? (
                  <span className="flex-shrink-0 text-amber-500" aria-label={`Rated ${previewItem.rating} of 5`}>
                    {'★'.repeat(previewItem.rating)}
                  </span>
                ) : null}
                {previewItem.notes?.trim() && !reelMode && (
                  <span className="hidden truncate font-serif italic opacity-80 lg:inline">
                    &ldquo;{previewItem.notes.trim()}&rdquo;
                  </span>
                )}
              </div>
            ) : (
              <span style={{ color: theme.plaqueMuted }}>
                Hover a spine to pull it out · click to open details, notes, or player
              </span>
            )}
            <span className="flex-shrink-0 font-medium" style={{ color: theme.plaqueMuted }}>
              {visibleItems.length} {visibleItems.length === 1 ? 'volume' : 'volumes'}
            </span>
          </div>
        </div>

        {/* Subtle watermark inside 9:16 Reel Frame for organic BookTok discovery */}
        {reelMode && (
          <p className="mt-2.5 text-center text-[11px] font-medium tracking-wide text-gray-500 dark:text-gray-400">
            virtualbookshelf.app
          </p>
        )}
      </div>
    </div>
  );
}
