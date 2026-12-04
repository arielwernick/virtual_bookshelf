'use client';

import { useState } from 'react';

interface CopyCodeBlockProps {
  code: string;
  label?: string;
}

export function CopyCodeBlock({ code, label = 'code' }: CopyCodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable (e.g. insecure context)
    }
  };

  return (
    <div className="relative mt-3 group">
      <code className="block overflow-x-auto rounded-lg bg-gray-900 dark:bg-gray-950 border border-gray-800 pl-4 pr-20 py-3 text-sm text-gray-100 font-mono whitespace-pre">
        {code}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
        className={`absolute top-2 right-2 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
          copied
            ? 'bg-emerald-600 text-white'
            : 'bg-gray-800 text-gray-200 hover:bg-gray-700 border border-gray-700'
        }`}
      >
        {copied ? 'Copied!' : 'Copy'}
      </button>
    </div>
  );
}
