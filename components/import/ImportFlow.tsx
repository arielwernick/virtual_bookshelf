'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImportPreviewList } from './ImportPreviewList';
import { PreviewItem, getPreviewTitle } from './ParsedItemPreview';
import { ImportShelfPreview } from './ImportShelfPreview';
import { ImportItemEditor } from './ImportItemEditor';
import {
  PipMascot,
  PIP_COPY,
  resolvePipChameleon,
  summarizeShelfItems,
} from '@/components/mascot';
import { ParsedItem } from '@/lib/utils/textParser';
import { detectItemType } from '@/lib/utils/itemTypeDetector';
import { saveImportDraft, loadImportDraft, clearImportDraft } from '@/lib/utils/importDraft';

type ImportState = 'input' | 'processing' | 'preview' | 'creating';

/** The name a new preview starts with; the visitor can change it before or after saving. */
export const DEFAULT_SHELF_TITLE = 'My shelf';

/** A short list a visitor can load to see the flow without hunting for text to paste. */
export const EXAMPLE_LIST = `Harry Potter and the Sorcerer's Stone
The book that made me a reader.
https://books.google.com/books?id=wrOQLV6xB-wC

Steve Jobs at Stanford
Fifteen minutes I rewatch every year.
https://www.youtube.com/watch?v=UF8uR6Z6KLc

Kind of Blue — Miles Davis
On repeat every Sunday morning.
https://open.spotify.com/album/1weenld61qoidwYuZ1GESA

Acquired
The best long-form stories about how great companies were built.
https://open.spotify.com/show/7Fj0XEuUQLUqoMZQdsLXqp

Your Life in Weeks
A short read that changes how you plan.
https://waitbutwhy.com/2014/05/life-weeks.html`;

const importCelebrationStyles = `
@keyframes import-celebration-card-in {
    0% { opacity: 0; transform: translateY(8px) scale(0.97); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes import-celebration-circle-draw {
    to { stroke-dashoffset: 0; }
}
@keyframes import-celebration-tick-draw {
    to { stroke-dashoffset: 0; }
}
@keyframes import-celebration-fade-up {
    0% { opacity: 0; transform: translateY(6px); }
    100% { opacity: 1; transform: translateY(0); }
}
.import-celebration-card {
    animation: import-celebration-card-in 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.import-celebration-check-circle {
    stroke-dasharray: 251;
    stroke-dashoffset: 251;
    animation: import-celebration-circle-draw 0.6s cubic-bezier(0.65, 0, 0.45, 1) 0.1s forwards;
}
.import-celebration-check-tick {
    stroke-dasharray: 80;
    stroke-dashoffset: 80;
    animation: import-celebration-tick-draw 0.34s cubic-bezier(0.65, 0, 0.45, 1) 0.55s forwards;
}
.import-celebration-headline {
    opacity: 0;
    animation: import-celebration-fade-up 0.4s ease-out 0.75s forwards;
}
.import-celebration-subtext {
    opacity: 0;
    animation: import-celebration-fade-up 0.4s ease-out 0.9s forwards;
}
@media (prefers-reduced-motion: reduce) {
    .import-celebration-card,
    .import-celebration-check-circle,
    .import-celebration-check-tick,
    .import-celebration-headline,
    .import-celebration-subtext {
        animation: none;
        opacity: 1;
        stroke-dashoffset: 0;
    }
}
`;

interface ImportFlowProps {
  /**
   * 'page' is the full /import page: it restores a saved preview and finishes
   * a save the visitor asked for before signing up.
   * 'embedded' is the same flow inside another page (the homepage section):
   * it never restores or saves on load, and hands off to /import for sign-up.
   */
  variant?: 'page' | 'embedded';
}

export function ImportFlow({ variant = 'page' }: ImportFlowProps) {
  const restoreOnLoad = variant === 'page';
  const router = useRouter();
  const [text, setText] = useState('');
  const [state, setState] = useState<ImportState>('input');
  const [items, setItems] = useState<PreviewItem[]>([]);
  const [shelfTitle, setShelfTitle] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [progress, setProgress] = useState({ current: 0, total: 0, step: '' });
  const [createdShelfId, setCreatedShelfId] = useState<string | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  // null while the sign-in check is in flight
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [celebratingPreview, setCelebratingPreview] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const celebrateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const previewChameleon = useMemo(() => {
    const selected = items
      .filter((item) => item.selected)
      .map((item) => ({ type: detectItemType(item.resolvedUrl || item.url) }));
    return resolvePipChameleon(summarizeShelfItems(selected));
  }, [items]);

  useEffect(() => {
    return () => {
      if (celebrateTimerRef.current) clearTimeout(celebrateTimerRef.current);
    };
  }, []);

  // Honor ?flow=paste from the Ex Libris embed peek link by scrolling to and focusing Paste-a-List
  useEffect(() => {
    if (variant !== 'embedded' || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('flow') !== 'paste') return;
    const section = document.getElementById('paste-a-list');
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    section?.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    textareaRef.current?.focus({ preventScroll: true });
  }, [variant]);

  const createShelf = useCallback(async (shelfItems: PreviewItem[], title: string) => {
    setState('creating');
    setError('');

    try {
      const selectedItems = shelfItems.filter((item) => item.selected);

      const res = await fetch('/api/import/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          items: selectedItems.map((item) => ({
            url: item.resolvedUrl || item.url,
            title: getPreviewTitle(item),
            creator: item.fetchedPublisher,
            imageUrl: item.fetchedImage,
            notes: item.parsedDescription,
          })),
        }),
      });

      const json = await res.json();
      if (!json.success) {
        if (res.status === 401) {
          // The session ended; show the sign-up step instead of a dead end
          setIsLoggedIn(false);
          setError('Sign in to save this shelf. Your preview is kept on this device.');
        } else {
          setError(json.error || 'Failed to create shelf');
        }
        setState('preview');
        return;
      }

      clearImportDraft();
      setCreatedShelfId(json.data.shelf.id);

      setTimeout(() => {
        router.push(`/shelf/${json.data.shelf.id}/edit`);
      }, 2200);
    } catch (err) {
      console.error('Create error:', err);
      setError('Failed to create shelf. Please try again.');
      setState('preview');
    }
  }, [router]);

  // The restore below must run once per visit, so it reads the latest
  // createShelf through a ref instead of depending on it.
  const createShelfRef = useRef(createShelf);
  useEffect(() => {
    createShelfRef.current = createShelf;
  }, [createShelf]);

  // Check sign-in, then bring back a preview saved before a trip through
  // sign-up or sign-in. If the visitor asked to save it and is now signed in,
  // finish the save for them.
  useEffect(() => {
    let cancelled = false;

    const start = (authenticated: boolean) => {
      if (cancelled) return;
      setIsLoggedIn(authenticated);

      if (!restoreOnLoad) return;
      const draft = loadImportDraft();
      if (!draft) return;

      setItems(draft.items);
      setShelfTitle(draft.shelfTitle);
      setState('preview');

      const canSave =
        draft.shelfTitle.trim().length > 0 && draft.items.some((item) => item.selected);
      if (authenticated && draft.saveAfterAuth && canSave) {
        // Drop the flag first so a reload mid-request can't create the shelf twice
        saveImportDraft({ items: draft.items, shelfTitle: draft.shelfTitle, saveAfterAuth: false });
        createShelfRef.current(draft.items, draft.shelfTitle);
      }
    };

    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => start(data.authenticated === true))
      .catch(() => start(false));

    return () => { cancelled = true; };
  }, [restoreOnLoad]);

  // Keep the preview in this browser while it is on screen
  useEffect(() => {
    if (state !== 'preview' || items.length === 0) return;
    saveImportDraft({ items, shelfTitle, saveAfterAuth: false });
  }, [state, items, shelfTitle]);

  const handleExtract = async () => {
    if (!text.trim()) {
      setError('Paste some text with links first.');
      return;
    }

    setError('');
    setNotice('');
    setState('processing');
    setProgress({ current: 0, total: 0, step: 'Parsing text...' });

    try {
      // Step 1: Parse text to extract URLs and context
      const parseRes = await fetch('/api/import/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      const parseJson = await parseRes.json();
      if (!parseJson.success) {
        setError(parseJson.error || 'Failed to parse text');
        setState('input');
        return;
      }

      const parsedItems: ParsedItem[] = parseJson.data.items;
      if (parsedItems.length === 0) {
        setError("We couldn't find any links in that text. Each item needs a link (https://…).");
        setState('input');
        return;
      }

      const notices: string[] = [];
      if (parseJson.data.warning) {
        notices.push(parseJson.data.warning);
      }
      const skippedLines = Number(parseJson.data.skippedLines || 0);
      if (skippedLines > 0) {
        notices.push(
          `Skipped ${skippedLines} ${skippedLines === 1 ? 'line' : 'lines'} without a link — add a URL (https://…) to include ${skippedLines === 1 ? 'it' : 'them'}.`
        );
      }
      setNotice(notices.join(' '));

      // Start with a name so the shelf can be saved in one click
      setShelfTitle((current) => (current.trim() ? current : DEFAULT_SHELF_TITLE));

      // Initialize preview items
      let previewItems: PreviewItem[] = parsedItems.map((item) => ({
        url: item.url,
        parsedTitle: item.parsedTitle,
        parsedDescription: item.parsedDescription,
        selected: true,
        loading: true,
      }));

      setItems(previewItems);
      setProgress({ current: 0, total: previewItems.length, step: 'Resolving URLs...' });

      // Step 2: Resolve shortened URLs
      const urls = parsedItems.map((item) => item.url);
      const resolveRes = await fetch('/api/import/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls }),
      });

      const resolveJson = await resolveRes.json();
      if (resolveJson.success) {
        previewItems = previewItems.map((item) => ({
          ...item,
          resolvedUrl: resolveJson.data.resolved[item.url] || item.url,
        }));
        setItems([...previewItems]);
      }

      setProgress({ current: 0, total: previewItems.length, step: 'Fetching metadata...' });

      // Step 3: Fetch metadata in batches
      const resolvedUrls = previewItems.map((item) => item.resolvedUrl || item.url);
      const batchSize = 10;

      for (let i = 0; i < resolvedUrls.length; i += batchSize) {
        const batch = resolvedUrls.slice(i, i + batchSize);
        
        try {
          const metadataRes = await fetch('/api/import/metadata', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ urls: batch }),
          });

          const metadataJson = await metadataRes.json();
          if (metadataJson.success) {
            const results = metadataJson.data.results;
            
            previewItems = previewItems.map((item) => {
              const itemUrl = item.resolvedUrl || item.url;
              const result = results.find((r: { url: string }) => r.url === itemUrl);
              
              if (result?.metadata) {
                return {
                  ...item,
                  fetchedTitle: result.metadata.title,
                  fetchedImage: result.metadata.image,
                  fetchedPublisher: result.metadata.publisher,
                  loading: false,
                };
              } else if (result?.error) {
                return {
                  ...item,
                  loading: false,
                  error: result.error === 'Quota exceeded' ? 'Preview unavailable' : undefined,
                };
              }
              return { ...item, loading: false };
            });

            setItems([...previewItems]);
          }
        } catch {
          // Mark batch items as done even on error
          previewItems = previewItems.map((item, idx) => {
            if (idx >= i && idx < i + batchSize) {
              return { ...item, loading: false };
            }
            return item;
          });
          setItems([...previewItems]);
        }

        setProgress({ 
          current: Math.min(i + batchSize, resolvedUrls.length), 
          total: resolvedUrls.length,
          step: 'Fetching metadata...'
        });
      }

      setState('preview');
      setCelebratingPreview(true);
      if (celebrateTimerRef.current) clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = setTimeout(() => setCelebratingPreview(false), 2800);
    } catch (err) {
      console.error('Extract error:', err);
      setError('Failed to process text. Please try again.');
      setState('input');
    }
  };

  const handleToggleItem = (index: number) => {
    setItems((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, selected: !item.selected } : item
      )
    );
  };

  const handleSaveItemEdit = ({ title, note }: { title: string; note: string }) => {
    setItems((prev) =>
      prev.map((item, i) =>
        i === editingIndex
          ? { ...item, customTitle: title || undefined, parsedDescription: note || undefined }
          : item
      )
    );
    setEditingIndex(null);
  };

  const handleCreateShelf = () => createShelf(items, shelfTitle);

  const handleSaveAfterAuth = (destination: 'signup' | 'login') => {
    const saved = saveImportDraft({ items, shelfTitle, saveAfterAuth: true });
    if (!saved) {
      setError(
        "This browser is blocking site storage, so the preview can't be kept through sign-up. Create your account first, then paste the list again."
      );
      return;
    }
    router.push(`/${destination}?returnTo=${encodeURIComponent('/import')}`);
  };

  const handleReset = () => {
    setText('');
    setItems([]);
    setShelfTitle('');
    setError('');
    setNotice('');
    setState('input');
    setProgress({ current: 0, total: 0, step: '' });
    setEditingIndex(null);
    clearImportDraft();
  };

  if (createdShelfId) {
    return (
      <>
        <style>{importCelebrationStyles}</style>
        <div className="import-celebration-card flex flex-col items-center text-center py-12 px-6">
          <PipMascot
            state="celebrate"
            palette={previewChameleon.palette}
            size={96}
            className="mb-3"
          />
          <h2 className="import-celebration-headline text-2xl font-bold text-gray-900 dark:text-white">
            Shelf created
          </h2>
          <p className="import-celebration-subtext mt-2 text-gray-600 dark:text-gray-400">
            Taking you to your new shelf…
          </p>
        </div>
      </>
    );
  }

  const embedded = variant === 'embedded';

  return (
    <>
      {error && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm"
        >
          {error}
        </div>
      )}

      {/* Paste step */}
      {state === 'input' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <PipMascot
              state={error ? 'oops' : 'idle'}
              palette="hunter"
              size={48}
              interactive
            />
            <p className="text-xs sm:text-sm italic text-gray-500 dark:text-gray-400">
              {error ? PIP_COPY.oops : PIP_COPY.idle}
            </p>
          </div>
          <div>
            <label htmlFor="import-text" className="sr-only">
              Paste text with links
            </label>
            <textarea
              ref={textareaRef}
              id="import-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={embedded ? 7 : 11}
              placeholder={`Paste a reading list, a newsletter, a LinkedIn post…

Harry Potter and the Sorcerer's Stone
The book that made me a reader.
https://books.google.com/books?id=wrOQLV6xB-wC`}
              className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700
                         bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100
                         placeholder:text-gray-400 dark:placeholder:text-gray-500
                         focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-transparent
                         text-sm leading-relaxed resize-y min-h-[140px]"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              onClick={handleExtract}
              disabled={!text.trim()}
              className="w-full sm:w-auto px-8 py-3 rounded-lg font-medium text-white dark:text-gray-900
                         bg-gray-900 dark:bg-gray-100 hover:bg-gray-800 dark:hover:bg-gray-200 shadow-md hover:shadow-lg
                         disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:text-white disabled:shadow-none disabled:cursor-not-allowed
                         transition-all"
            >
              Preview my shelf
            </button>
            <button
              type="button"
              onClick={() => {
                setText(EXAMPLE_LIST);
                setError('');
              }}
              className="text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:underline"
            >
              Try an example
            </button>
          </div>
        </div>
      )}

      {/* Building step: the shelf fills in as covers arrive */}
      {state === 'processing' && (
        <div className="space-y-5" aria-busy="true">
          <div className="flex items-center gap-3" role="status">
            <PipMascot state="searching" palette="hunter" size={52} decorative />
            <div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                {items.length === 0
                  ? 'Reading your list…'
                  : progress.total > 0 && progress.step.startsWith('Fetching')
                    ? `Finding covers… ${progress.current} of ${progress.total}`
                    : 'Building your shelf…'}
              </p>
              <p className="text-xs italic text-gray-500 dark:text-gray-400">
                {PIP_COPY.searching}
              </p>
            </div>
          </div>
          {items.length > 0 && (
            <ImportShelfPreview items={items} onRemove={handleToggleItem} onEdit={() => {}} busy />
          )}
        </div>
      )}

      {/* Preview step */}
      {state === 'preview' && items.length > 0 && (
        <>
          <div className="mb-4 flex items-center gap-3">
            <PipMascot
              state={celebratingPreview ? 'celebrate' : previewChameleon.ambientState}
              palette={previewChameleon.palette}
              size={48}
              interactive
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm italic text-gray-600 dark:text-gray-300">
                {celebratingPreview ? PIP_COPY.celebrate : previewChameleon.vibeLabel}
              </p>
            </div>
          </div>
          {notice && (
            <div
              role="status"
              className="mb-4 p-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-sm"
            >
              {notice}
            </div>
          )}
          <ImportPreviewList
            items={items}
            shelfTitle={shelfTitle}
            onShelfTitleChange={setShelfTitle}
            onToggleItem={handleToggleItem}
            onEditItem={setEditingIndex}
            onCreateShelf={handleCreateShelf}
            creating={false}
            signedOut={isLoggedIn === false}
            onSignUpToSave={() => handleSaveAfterAuth('signup')}
            onSignInToSave={() => handleSaveAfterAuth('login')}
          />

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={handleReset}
              className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:underline"
            >
              Start over with different text
            </button>
          </div>

          <ImportItemEditor
            item={editingIndex !== null ? items[editingIndex] ?? null : null}
            onSave={handleSaveItemEdit}
            onClose={() => setEditingIndex(null)}
          />
        </>
      )}

      {/* Saving step */}
      {state === 'creating' && (
        <div className="flex flex-col items-center py-8 gap-2" role="status">
          <PipMascot
            state="searching"
            palette={previewChameleon.palette}
            size={64}
            decorative
          />
          <p className="text-gray-600 dark:text-gray-400">Saving your shelf…</p>
        </div>
      )}
    </>
  );
}
