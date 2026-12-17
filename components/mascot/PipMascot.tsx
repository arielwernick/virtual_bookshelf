'use client';

import React, { useCallback, useEffect, useId, useRef } from 'react';
import { resolvePipPaletteTokens, type PipPalette } from './pip-palettes';
import type { PipState } from './resolvePipChameleon';
import { getPipAriaLabel } from './pip-copy';
import './pip-animations.css';

const BODY_SPIRAL_PATH =
  'M113 94 C84 122, 74 156, 94 182 C114 208, 168 208, 196 182 C216 162, 210 124, 182 122 C156 120, 146 142, 158 160 C166 172, 184 166, 182 154';
const BODY_SHEEN_PATH =
  'M107 104 C85 128, 79 156, 95 178 C112 200, 162 201, 188 182';
const SEGMENT_DOTS_PATH =
  'M97 130 C87 150, 88 170, 102 186 C120 202, 160 202, 186 183';

type EyeMode = 'normal' | 'happy' | 'star' | 'sleepy';
type BrowMode = 'neutral' | 'raised' | 'curious' | 'worried' | 'sleepy';
type MouthMode = 'smile' | 'grin' | 'tinyO' | 'smirk' | 'sleepy' | 'wavy';

const STATE_EXPRESSION: Record<
  PipState,
  { eye: EyeMode; brow: BrowMode; mouth: MouthMode }
> = {
  idle: { eye: 'normal', brow: 'neutral', mouth: 'smile' },
  happy: { eye: 'happy', brow: 'raised', mouth: 'grin' },
  searching: { eye: 'normal', brow: 'curious', mouth: 'tinyO' },
  magic: { eye: 'star', brow: 'raised', mouth: 'grin' },
  listening: { eye: 'happy', brow: 'raised', mouth: 'smirk' },
  watching: { eye: 'normal', brow: 'raised', mouth: 'grin' },
  celebrate: { eye: 'happy', brow: 'raised', mouth: 'grin' },
  peek: { eye: 'normal', brow: 'curious', mouth: 'smile' },
  sleepy: { eye: 'sleepy', brow: 'sleepy', mouth: 'sleepy' },
  oops: { eye: 'normal', brow: 'worried', mouth: 'wavy' },
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface PipMascotProps {
  /** Animation & prop state */
  state?: PipState;
  /** Library color palette */
  palette?: PipPalette;
  /** Optional custom shelf accent hex override */
  customColor?: string;
  /** Square size in pixels */
  size?: number;
  /** Track pointer with pupils (automatically disabled < 48px and under reduced motion) */
  trackCursor?: boolean;
  /** Enable click/keyboard spring-poke interaction */
  interactive?: boolean;
  /** Purely decorative next to text (sets aria-hidden="true") */
  decorative?: boolean;
  /** Custom accessible label (overrides default state description) */
  ariaLabel?: string;
  /** Optional click callback (also enables button wrapper) */
  onClick?: () => void;
  /** Optional wrapper or SVG className */
  className?: string;
}

export function PipMascot({
  state = 'idle',
  palette = 'hunter',
  customColor,
  size = 96,
  trackCursor = true,
  interactive = false,
  decorative = false,
  ariaLabel,
  onClick,
  className = '',
}: PipMascotProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const svgRef = useRef<SVGSVGElement>(null);
  const pupilLeftRef = useRef<SVGGElement>(null);
  const pupilRightRef = useRef<SVGGElement>(null);
  const pokeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tokens = resolvePipPaletteTokens(palette, customColor);
  const expr = STATE_EXPRESSION[state] ?? STATE_EXPRESSION.idle;
  const isButton = interactive || Boolean(onClick);
  const label = ariaLabel ?? getPipAriaLabel(state);

  // Ref-driven cursor eye-tracking (zero React re-renders on mousemove)
  useEffect(() => {
    const canTrack =
      trackCursor &&
      size >= 48 &&
      expr.eye !== 'happy' &&
      expr.eye !== 'sleepy' &&
      !prefersReducedMotion();

    if (!canTrack) {
      pupilLeftRef.current?.setAttribute('transform', 'translate(0, 0)');
      pupilRightRef.current?.setAttribute('transform', 'translate(0, 0)');
      return;
    }

    let rafId: number | null = null;
    let lastX = 0;
    let lastY = 0;

    const updatePupils = () => {
      rafId = null;
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const cx = rect.left + rect.width * 0.44;
      const cy = rect.top + rect.height * 0.32;
      const dx = lastX - cx;
      const dy = lastY - cy;
      const angle = Math.atan2(dy, dx);
      const dist = Math.min(2.8, Math.hypot(dx, dy) / 42);
      const tx = (Math.cos(angle) * dist).toFixed(2);
      const ty = (Math.sin(angle) * dist).toFixed(2);
      const transform = `translate(${tx}, ${ty})`;

      pupilLeftRef.current?.setAttribute('transform', transform);
      pupilRightRef.current?.setAttribute('transform', transform);
    };

    const handleMouseMove = (e: MouseEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updatePupils);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [trackCursor, size, expr.eye]);

  // Organic double-blink via DOM class toggle (zero React re-renders)
  useEffect(() => {
    if (state === 'sleepy' || expr.eye === 'happy' || prefersReducedMotion()) {
      svgRef.current?.classList.remove('is-blinking');
      return;
    }

    let nextTimer: ReturnType<typeof setTimeout> | null = null;
    let closeTimer: ReturnType<typeof setTimeout> | null = null;
    let doubleTimer: ReturnType<typeof setTimeout> | null = null;
    let doubleCloseTimer: ReturnType<typeof setTimeout> | null = null;

    const triggerBlink = () => {
      const svg = svgRef.current;
      if (!svg) return;
      svg.classList.add('is-blinking');
      closeTimer = setTimeout(() => {
        svg.classList.remove('is-blinking');
      }, 130);
    };

    const scheduleNext = () => {
      nextTimer = setTimeout(() => {
        triggerBlink();
        if (Math.random() < 0.28) {
          doubleTimer = setTimeout(() => {
            const svg = svgRef.current;
            if (!svg) return;
            svg.classList.add('is-blinking');
            doubleCloseTimer = setTimeout(() => {
              svg.classList.remove('is-blinking');
            }, 130);
          }, 230);
        }
        scheduleNext();
      }, 2600 + Math.random() * 2800);
    };

    scheduleNext();
    return () => {
      if (nextTimer) clearTimeout(nextTimer);
      if (closeTimer) clearTimeout(closeTimer);
      if (doubleTimer) clearTimeout(doubleTimer);
      if (doubleCloseTimer) clearTimeout(doubleCloseTimer);
    };
  }, [state, expr.eye]);

  // Clean up poke timeout on unmount
  useEffect(() => {
    return () => {
      if (pokeTimeoutRef.current) clearTimeout(pokeTimeoutRef.current);
    };
  }, []);

  const handleInteraction = useCallback(() => {
    const svg = svgRef.current;
    if (svg && !prefersReducedMotion()) {
      svg.classList.remove('is-poked');
      void svg.getBoundingClientRect();
      svg.classList.add('is-poked');
      if (pokeTimeoutRef.current) clearTimeout(pokeTimeoutRef.current);
      pokeTimeoutRef.current = setTimeout(() => {
        svg.classList.remove('is-poked');
      }, 560);
    }
    onClick?.();
  }, [onClick]);

  const wormGradId = `wormGrad-${uid}`;
  const headGradId = `headGrad-${uid}`;
  const eyeClipLId = `eyeClipL-${uid}`;
  const eyeClipRId = `eyeClipR-${uid}`;
  const peekMaskId = `peekMask-${uid}`;

  const blushOpacity = state === 'happy' || state === 'celebrate' ? 0.85 : 0.45;

  const svgElement = (
    <svg
      ref={svgRef}
      className={`pip-svg ${isButton ? '' : className}`.trim()}
      data-state={state}
      data-palette={palette}
      width={size}
      height={size}
      viewBox="0 0 260 260"
      xmlns="http://www.w3.org/2000/svg"
      role={isButton || decorative ? undefined : 'img'}
      aria-label={isButton || decorative ? undefined : label}
      aria-hidden={isButton || decorative ? true : undefined}
    >
      <defs>
        <linearGradient id={wormGradId} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor={tokens.highlight} />
          <stop offset="52%" stopColor={tokens.body} />
          <stop offset="100%" stopColor={tokens.dark} />
        </linearGradient>
        <linearGradient id={headGradId} x1="15%" y1="5%" x2="85%" y2="95%">
          <stop offset="0%" stopColor={tokens.highlight} />
          <stop offset="60%" stopColor={tokens.body} />
          <stop offset="100%" stopColor={tokens.dark} />
        </linearGradient>
        <clipPath id={eyeClipLId}>
          <circle cx="100" cy="83" r="10.2" />
        </clipPath>
        <clipPath id={eyeClipRId}>
          <circle cx="126" cy="83" r="10.2" />
        </clipPath>
        {state === 'peek' && (
          <clipPath id={peekMaskId}>
            <rect x="0" y="0" width="260" height="170" />
          </clipPath>
        )}
      </defs>

      {/* Soft Ground Shadow */}
      <ellipse
        className="pip-shadow"
        cx="134"
        cy="218"
        rx="60"
        ry="8"
        fill="#1E1610"
        opacity="0.16"
      />

      <g clipPath={state === 'peek' ? `url(#${peekMaskId})` : undefined}>
        <g className="pip-body-rig">
          {/* Open-Spiral Bookworm Body */}
          <g className="pip-coil-rig">
            <path
              d={BODY_SPIRAL_PATH}
              fill="none"
              stroke={tokens.dark}
              strokeWidth="21"
              strokeLinecap="round"
              strokeLinejoin="round"
              transform="translate(0, 3)"
              opacity="0.32"
            />
            <path
              d={BODY_SPIRAL_PATH}
              fill="none"
              stroke={`url(#${wormGradId})`}
              strokeWidth="19"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={BODY_SHEEN_PATH}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.2"
            />
            <path
              d={SEGMENT_DOTS_PATH}
              fill="none"
              stroke={tokens.segment}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="1 13"
              opacity="0.62"
            />
            <circle cx="182" cy="154" r="3.4" fill={tokens.brass} />
          </g>

          {/* Sculpted Head Rig */}
          <g className="pip-head-rig">
            <ellipse
              cx="113"
              cy="86"
              rx="31"
              ry="26"
              fill={tokens.dark}
              opacity="0.22"
              transform="translate(0, 3)"
            />
            <ellipse cx="113" cy="84" rx="31" ry="26" fill={`url(#${headGradId})`} />
            <path
              d="M94 67 Q108 60 124 64"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.22"
            />

            {/* Subtle warm blush dots */}
            <ellipse cx="89" cy="92" rx="4.5" ry="2.6" fill={tokens.cheek} opacity={blushOpacity} />
            <ellipse cx="137" cy="92" rx="4.5" ry="2.6" fill={tokens.cheek} opacity={blushOpacity} />

            {/* Expressive Eyes */}
            <g>
              <circle cx="100" cy="83" r="10.2" fill="#FFFDF9" />
              <g clipPath={`url(#${eyeClipLId})`}>
                {expr.eye === 'happy' ? (
                  <path
                    d="M92 85 Q100 76 108 85"
                    fill="none"
                    stroke="#181411"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                  />
                ) : expr.eye === 'star' ? (
                  <g ref={pupilLeftRef} className="pip-pupil-left">
                    <circle cx="100" cy="83" r="6.4" fill="#181411" />
                    <path
                      d="M100 77.6 L101.5 81.4 L105.4 83 L101.5 84.6 L100 88.4 L98.5 84.6 L94.6 83 L98.5 81.4 Z"
                      fill={tokens.brass}
                    />
                  </g>
                ) : (
                  <g ref={pupilLeftRef} className="pip-pupil-left">
                    <circle cx="100" cy="83" r="6.3" fill="#181411" />
                    <circle cx="97.8" cy="80.6" r="2.2" fill="#FFFFFF" />
                  </g>
                )}
                <rect className="pip-eyelid-top" x="88" y="71" width="24" height="24" fill={tokens.body} />
              </g>

              <circle cx="126" cy="83" r="10.2" fill="#FFFDF9" />
              <g clipPath={`url(#${eyeClipRId})`}>
                {expr.eye === 'happy' ? (
                  <path
                    d="M118 85 Q126 76 134 85"
                    fill="none"
                    stroke="#181411"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                  />
                ) : expr.eye === 'star' ? (
                  <g ref={pupilRightRef} className="pip-pupil-right">
                    <circle cx="126" cy="83" r="6.4" fill="#181411" />
                    <path
                      d="M126 77.6 L127.5 81.4 L131.4 83 L127.5 84.6 L126 88.4 L124.5 84.6 L120.6 83 L124.5 81.4 Z"
                      fill={tokens.brass}
                    />
                  </g>
                ) : (
                  <g ref={pupilRightRef} className="pip-pupil-right">
                    <circle cx="126" cy="83" r="6.3" fill="#181411" />
                    <circle cx="123.8" cy="80.6" r="2.2" fill="#FFFFFF" />
                  </g>
                )}
                <rect className="pip-eyelid-top" x="114" y="71" width="24" height="24" fill={tokens.body} />
              </g>
            </g>

            {/* Minimal Eyebrows */}
            {expr.brow === 'raised' && (
              <>
                <path
                  d="M93 68 Q100 63 107 68"
                  fill="none"
                  stroke={tokens.segment}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.8"
                />
                <path
                  d="M119 68 Q126 63 133 68"
                  fill="none"
                  stroke={tokens.segment}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.8"
                />
              </>
            )}
            {expr.brow === 'curious' && (
              <>
                <path
                  d="M93 70 Q100 68 107 70"
                  fill="none"
                  stroke={tokens.segment}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.8"
                />
                <path
                  d="M119 66 Q126 62 133 67"
                  fill="none"
                  stroke={tokens.segment}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.8"
                />
              </>
            )}
            {expr.brow === 'worried' && (
              <>
                <path
                  d="M93 71 Q100 68 107 66"
                  fill="none"
                  stroke={tokens.segment}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.85"
                />
                <path
                  d="M119 66 Q126 68 133 71"
                  fill="none"
                  stroke={tokens.segment}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.85"
                />
              </>
            )}

            {/* Minimalist Mouth */}
            {expr.mouth === 'smile' && (
              <path
                d="M107 97 Q113 102.5 119 97"
                fill="none"
                stroke={tokens.segment}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            )}
            {expr.mouth === 'grin' && (
              <>
                <path d="M105 95.5 Q113 107 121 95.5 Z" fill="#181411" />
                <path
                  d="M109 100.5 Q113 103.5 117 100.5"
                  fill="none"
                  stroke={tokens.cheek}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </>
            )}
            {expr.mouth === 'tinyO' && <ellipse cx="113" cy="99" rx="3.4" ry="4.2" fill="#181411" />}
            {expr.mouth === 'smirk' && (
              <path
                d="M108 98 Q114 101.5 121 95.5"
                fill="none"
                stroke={tokens.segment}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            )}
            {expr.mouth === 'sleepy' && (
              <ellipse cx="113" cy="99" rx="3" ry="3.5" fill="#181411" opacity="0.78" />
            )}
            {expr.mouth === 'wavy' && (
              <path
                d="M106 99 Q109.5 96 113 99 T120 99"
                fill="none"
                stroke={tokens.segment}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            )}

            {/* Thin-wire brass spectacles (searching) */}
            {state === 'searching' && (
              <g className="pip-prop-glasses">
                <circle
                  cx="100"
                  cy="83"
                  r="13"
                  fill="rgba(255,250,238,0.14)"
                  stroke={tokens.brass}
                  strokeWidth="2.4"
                />
                <circle
                  cx="126"
                  cy="83"
                  r="13"
                  fill="rgba(255,250,238,0.14)"
                  stroke={tokens.brass}
                  strokeWidth="2.4"
                />
                <path
                  d="M113 82 Q113 80 113 82"
                  fill="none"
                  stroke={tokens.brass}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <line
                  x1="81"
                  y1="81"
                  x2="87"
                  y2="82"
                  stroke={tokens.brass}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <line
                  x1="139"
                  y1="82"
                  x2="145"
                  y2="81"
                  stroke={tokens.brass}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* Matte espresso + brass studio headphones (listening) */}
            {state === 'listening' && (
              <g className="pip-prop-headphones">
                <path
                  d="M77 84 C77 42, 149 42, 149 84"
                  fill="none"
                  stroke="#261D17"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M79 84 C79 45, 147 45, 147 84"
                  fill="none"
                  stroke={tokens.brass}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeDasharray="7 6"
                />
                <rect x="70" y="75" width="11" height="22" rx="5.5" fill="#261D17" />
                <rect x="78" y="78" width="4" height="16" rx="2" fill={tokens.brass} />
                <rect x="145" y="75" width="11" height="22" rx="5.5" fill="#261D17" />
                <rect x="144" y="78" width="4" height="16" rx="2" fill={tokens.brass} />
                <text className="pip-note-1" x="166" y="64" fontSize="20" fill={tokens.brass}>
                  ♪
                </text>
                <text className="pip-note-2" x="184" y="84" fontSize="16" fill={tokens.accent}>
                  ♫
                </text>
              </g>
            )}

            {/* Single sweat drop (oops) */}
            {state === 'oops' && (
              <g className="pip-sweat">
                <path
                  d="M148 66 C148 66 154 75 154 79 A6 6 0 0 1 142 79 C142 75 148 66 148 66 Z"
                  fill="#60A5FA"
                />
                <circle cx="146" cy="77.5" r="1.5" fill="#FFFFFF" opacity="0.85" />
              </g>
            )}
          </g>

          {/* AI Sparkles (magic) */}
          {state === 'magic' && (
            <g className="pip-prop-magic">
              <path
                className="pip-sparkle-1"
                d="M54 54 L57 63 L66 66 L57 69 L54 78 L51 69 L42 66 L51 63 Z"
                fill={tokens.brass}
              />
              <path
                className="pip-sparkle-2"
                d="M196 58 L198.5 65.5 L206 68 L198.5 70.5 L196 78 L193.5 70.5 L186 68 L193.5 65.5 Z"
                fill="#818CF8"
              />
              <path
                className="pip-sparkle-3"
                d="M204 124 L206 130 L212 132 L206 134 L204 140 L202 134 L196 132 L202 130 Z"
                fill={tokens.brass}
              />
            </g>
          )}

          {/* Sleek antique-brass video play badge (watching) */}
          {state === 'watching' && (
            <g className="pip-prop-watching">
              <rect
                x="160"
                y="38"
                width="60"
                height="34"
                rx="11"
                fill="#1E1814"
                stroke={tokens.brass}
                strokeWidth="2.2"
              />
              <polygon points="184,48 184,62 198,55" fill={tokens.brass} />
            </g>
          )}

          {/* Minimal Geometric Confetti (celebrate) */}
          {state === 'celebrate' && (
            <g className="pip-prop-celebrate">
              <circle cx="56" cy="58" r="4.5" fill={tokens.brass} />
              <rect
                x="176"
                y="48"
                width="8"
                height="8"
                rx="2"
                fill={tokens.highlight}
                transform="rotate(24 180 52)"
              />
              <circle cx="196" cy="100" r="4" fill={tokens.accent} />
              <rect
                x="48"
                y="108"
                width="7"
                height="7"
                rx="2"
                fill={tokens.brass}
                transform="rotate(-18 51 111)"
              />
              <path
                d="M114 26 L116.5 33.5 L124 36 L116.5 38.5 L114 46 L111.5 38.5 L104 36 L111.5 33.5 Z"
                fill={tokens.brass}
              />
            </g>
          )}

          {/* Floating serif Zzz (sleepy) */}
          {state === 'sleepy' && (
            <g
              className="pip-prop-sleepy"
              fontFamily="Georgia, serif"
              fontWeight="700"
              fill={tokens.brass}
            >
              <text className="pip-zzz-1" x="158" y="72" fontSize="20">
                Z
              </text>
              <text className="pip-zzz-2" x="176" y="54" fontSize="14" opacity="0.82">
                z
              </text>
            </g>
          )}
        </g>
      </g>

      {/* Minimal walnut shelf foreground (peek) */}
      {state === 'peek' && (
        <g className="pip-peek-shelf">
          <rect x="34" y="168" width="192" height="14" rx="7" fill="#523624" />
          <rect x="40" y="170.5" width="180" height="3" rx="1.5" fill="#78533B" opacity="0.55" />
        </g>
      )}
    </svg>
  );

  if (!isButton) {
    return svgElement;
  }

  return (
    <button
      type="button"
      onClick={handleInteraction}
      aria-label={label}
      className={`inline-flex items-center justify-center rounded-full bg-transparent p-0 border-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${className}`.trim()}
    >
      {svgElement}
    </button>
  );
}
