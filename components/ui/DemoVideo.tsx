'use client';

import { useEffect, useRef, useState } from 'react';

export interface DemoVideoProps {
  src: string;
  poster?: string;
  caption?: string;
  ariaLabel: string;
  className?: string;
}

/**
 * Silent, looping product UI clip for guides and feature pages (#420, #421).
 * Autoplays muted inline for standard visitors and pauses with native controls
 * when `prefers-reduced-motion: reduce` is enabled.
 */
export function DemoVideo({ src, poster, caption, ariaLabel, className = '' }: DemoVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) {
        videoRef.current?.pause();
      }
    };
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);

  return (
    <figure className={`my-8 ${className}`}>
      <div className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-950 shadow-sm max-w-xl mx-auto">
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          aria-label={ariaLabel}
          autoPlay={!reducedMotion}
          loop
          muted
          playsInline
          controls={reducedMotion}
          preload="metadata"
          className="block w-full h-auto"
        />
      </div>
      {caption && (
        <figcaption className="mt-2.5 text-center text-sm text-gray-500 dark:text-gray-400">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
