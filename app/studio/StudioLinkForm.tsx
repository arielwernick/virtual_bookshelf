'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { parseStudioShelfInput } from '@/lib/utils/studioLink';

/**
 * Paste a public shelf link and open it in BookTok Studio.
 */
export function StudioLinkForm() {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const segment = parseStudioShelfInput(value);
    if (!segment) {
      setError('That doesn’t look like a shelf link. Copy it from a shelf’s Share menu, like virtualbookshelf.app/s/my-books-Xk9mP2vL.');
      return;
    }
    setError(null);
    router.push(`/studio/${encodeURIComponent(segment)}`);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <label htmlFor="studio-shelf-link" className="block text-sm font-medium text-gray-200 mb-2">
        Public shelf link
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id="studio-shelf-link"
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="virtualbookshelf.app/s/my-books-Xk9mP2vL"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? 'studio-shelf-link-error' : undefined}
          className="flex-1 min-w-0 rounded-lg border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
        <button
          type="submit"
          className="rounded-lg bg-amber-400 px-5 py-3 font-semibold text-gray-950 hover:bg-amber-300 transition-colors"
        >
          Open in Studio
        </button>
      </div>
      {error && (
        <p id="studio-shelf-link-error" role="alert" className="mt-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </form>
  );
}
