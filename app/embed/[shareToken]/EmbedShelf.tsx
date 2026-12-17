'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ShelfGrid } from '@/components/shelf/ShelfGrid';
import { ItemModal } from '@/components/shelf/ItemModal';
import { ViewBeacon } from '@/components/ViewBeacon';
import {
  PipMascot,
  PipWakeupMascot,
  PIP_EMBED_PEEK_COPY,
  resolvePipChameleon,
  summarizeShelfItems,
  trackPipEvent,
} from '@/components/mascot';
import { Item } from '@/lib/types/shelf';
import { EMBED_PIP_EXLIBRIS_LINK } from '@/lib/utils/growthLinks';
import { parseBookcaseStyle, parseShelfViewMode } from '@/lib/utils/spineStyle';

interface ShelfPayload {
  name?: string;
  items: Item[];
}

function normalizeHex(value: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  const stripped = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$|^[0-9a-fA-F]{8}$/.test(stripped)) {
    return undefined;
  }
  return `#${stripped}`;
}

export function EmbedShelf() {
  const params = useParams();
  const searchParams = useSearchParams();
  const shareToken = params?.shareToken as string;

  const theme = searchParams?.get('theme');
  const bgParam = searchParams?.get('bg');
  const initialView = parseShelfViewMode(searchParams?.get('view'));
  const initialBookcaseStyle = parseBookcaseStyle(searchParams?.get('style'));
  const accent = normalizeHex(searchParams?.get('accent') ?? null);
  const customBg = bgParam && bgParam !== 'transparent' ? normalizeHex(bgParam) : undefined;
  const transparentBg = bgParam === 'transparent';
  const isDark = theme === 'dark';
  const isLight = theme === 'light';

  const wrapperBg = transparentBg
    ? 'transparent'
    : customBg
    ? customBg
    : isDark
    ? '#0a0a0a'
    : isLight
    ? '#ffffff'
    : undefined;

  const wrapperFg = transparentBg
    ? undefined
    : isDark
    ? '#ededed'
    : isLight
    ? '#171717'
    : undefined;

  const containerRef = useRef<HTMLDivElement>(null);
  const peekHoverTrackedRef = useRef(false);
  const chameleonTrackedRef = useRef<string | null>(null);
  const [shelfData, setShelfData] = useState<ShelfPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const chameleon = useMemo(
    () =>
      resolvePipChameleon(
        summarizeShelfItems(shelfData?.items ?? [], { customAccentHex: accent })
      ),
    [shelfData?.items, accent]
  );

  useEffect(() => {
    if (!shelfData) return;
    const key = `${chameleon.palette}:${chameleon.ambientState}:${chameleon.vibeLabel}`;
    if (chameleonTrackedRef.current === key) return;
    chameleonTrackedRef.current = key;
    trackPipEvent({
      name: 'pip_chameleon_resolved',
      properties: {
        palette: chameleon.palette,
        ambientState: chameleon.ambientState,
        vibeLabel: chameleon.vibeLabel,
      },
    });
  }, [shelfData, chameleon]);

  // Apply background to the iframe document body so the embed can be transparent / themed.
  useEffect(() => {
    const body = document.body;
    const original = body.style.background;
    if (transparentBg) {
      body.style.background = 'transparent';
    } else if (customBg) {
      body.style.background = customBg;
    } else if (isDark) {
      body.style.background = '#0a0a0a';
    } else if (isLight) {
      body.style.background = '#ffffff';
    }
    return () => {
      body.style.background = original;
    };
  }, [transparentBg, customBg, isDark, isLight]);

  useEffect(() => {
    async function fetchShelf() {
      try {
        const res = await fetch(`/api/shelf/share/${shareToken}`);
        if (res.ok) {
          const data = await res.json();
          setShelfData(data.data);
        }
      } catch (error) {
        console.error('Error fetching shelf:', error);
      } finally {
        setLoading(false);
      }
    }
    if (shareToken) fetchShelf();
  }, [shareToken]);

  // Broadcast content height to the parent window so the host can auto-size the iframe.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sendHeight = () => {
      const height = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight,
      );
      try {
        window.parent?.postMessage({ type: 'bookshelf-height', height }, '*');
      } catch {
        // Cross-origin parent without listener — ignore.
      }
    };

    sendHeight();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sendHeight) : null;
    if (ro) ro.observe(document.body);
    window.addEventListener('load', sendHeight);
    window.addEventListener('resize', sendHeight);
    return () => {
      ro?.disconnect();
      window.removeEventListener('load', sendHeight);
      window.removeEventListener('resize', sendHeight);
    };
  }, [loading, shelfData, selectedItem]);

  const wrapperStyle: React.CSSProperties = {
    background: wrapperBg,
    color: wrapperFg,
    ...(accent ? { ['--embed-accent' as string]: accent } : {}),
  };

  if (loading) {
    return (
      <div ref={containerRef} className="w-full p-3 sm:p-4" style={wrapperStyle}>
        <div className="animate-pulse">
          <div className="h-7 w-32 bg-gray-200 dark:bg-gray-800 rounded-full mb-4" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="bg-gray-100 dark:bg-gray-800 rounded-md aspect-[2/3]"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!shelfData) {
    return (
      <div
        ref={containerRef}
        className="min-h-[180px] flex flex-col items-center justify-center gap-2 px-4 py-8"
        style={wrapperStyle}
      >
        <PipWakeupMascot surface="not_found" size={72} showCaption={false} />
        <p className="text-sm text-gray-600 dark:text-gray-400">Shelf not found</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full" style={wrapperStyle}>
      <ViewBeacon shareToken={shareToken} surface="embed" />
      <div className="p-3 sm:p-4">
        <ShelfGrid
          items={shelfData.items}
          shelfName={shelfData.name}
          onItemClick={setSelectedItem}
          theme={isDark ? 'dark' : isLight ? 'light' : undefined}
          initialView={initialView}
          initialBookcaseStyle={initialBookcaseStyle}
        />
      </div>
      <ItemModal
        item={selectedItem}
        isOpen={!!selectedItem}
        onClose={() => setSelectedItem(null)}
        items={shelfData.items}
        onNavigate={setSelectedItem}
      />
      <div className="flex items-center justify-end px-3 pt-1 pb-3 sm:px-4 sm:pb-4">
        <Link
          href={EMBED_PIP_EXLIBRIS_LINK}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Make a shelf like this on Virtual Bookshelf"
          onMouseEnter={() => {
            if (peekHoverTrackedRef.current) return;
            peekHoverTrackedRef.current = true;
            trackPipEvent({
              name: 'pip_embed_peek_hover',
              properties: { palette: chameleon.palette },
            });
          }}
          onClick={() => {
            trackPipEvent({
              name: 'pip_embed_peek_click',
              properties: { palette: chameleon.palette },
            });
          }}
          style={accent ? { backgroundColor: accent } : undefined}
          className="pip-peek-trigger group inline-flex items-center gap-1.5 rounded-full bg-stone-900 dark:bg-stone-900 border border-stone-700/60 pl-1.5 pr-3 py-0.5 text-[11px] font-semibold text-stone-50 shadow-sm hover:bg-black transition-colors max-w-full"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden -my-1">
            <PipMascot
              state="peek"
              palette={chameleon.palette}
              customColor={chameleon.customColor}
              size={32}
              trackCursor={false}
              decorative
            />
          </span>
          <span className="truncate group-hover:hidden group-focus-visible:hidden">
            Virtual Bookshelf
          </span>
          <span className="hidden truncate group-hover:inline group-focus-visible:inline">
            {PIP_EMBED_PEEK_COPY}
          </span>
        </Link>
      </div>
    </div>
  );
}
