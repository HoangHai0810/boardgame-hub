// Shared motion helpers (v60) — the ONLY place new effects live.
// Rules: every duration/easing comes from the --dur-*/--ease-* tokens in
// index.css (≤600ms for main effects, Hải Anh v59); every helper respects
// prefers-reduced-motion (jump / resolve instantly, no shake/fly/bounce);
// haptic() respects the SAME mute flag as sfx(kind, muted) in
// transport/sound.ts — pass the same `muted` state you pass to sfx().
// No new deps: CSS keyframes + WAAPI + rAF + navigator.vibrate only.
// Game workers import from here; do NOT copy these helpers per game.
//
//   import { RollingNumber, flyTo, shake, haptic, stagger, TurnDot } from '../platform/motion';
//   import { sfx } from '../transport/sound';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

/** True when the user asked for reduced motion (OS / browser setting). */
export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch { return false; }
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

// ---------------------------------------------------------------- count-up
/** Animate a number from its previous value to `value` over `ms` (default
 *  600ms, ease-out). Reduced motion: jumps straight to the final value. */
export function useCountUp(value: number, ms = 600): number {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const rafRef = useRef(0);
  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (from === to) { setDisplay(to); return; }
    if (prefersReducedMotion() || ms <= 0) {
      prevRef.current = to;
      setDisplay(to);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      setDisplay(Math.round(from + (to - from) * easeOutCubic(p)));
      if (p < 1) rafRef.current = requestAnimationFrame(step);
      else prevRef.current = to;
    };
    rafRef.current = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(rafRef.current); prevRef.current = to; };
  }, [value, ms]);
  return display;
}

/** A number that rolls up to `value` then "bounces" one beat
 *  (scale 1 → 1.15 → 1, .anim-num-bounce). Use for scores / coins / cups.
 *  `format` turns the raw number into text (e.g. n => `${n} xu`). */
export function RollingNumber({ value, ms = 600, format, className = '' }: {
  value: number; ms?: number; format?: (n: number) => string; className?: string;
}) {
  const n = useCountUp(value, ms);
  const text = format ? format(n) : String(n);
  return (
    <span className={`inline-block tabular-nums ${className}`}>
      {/* key remounts on each new target so the bounce replays once. */}
      <span key={value} className="anim-num-bounce inline-block">{text}</span>
    </span>
  );
}

// ------------------------------------------------------------------- flyTo
/** Fly a node from `fromEl` to `toEl` along an arc (WAAPI/FLIP, 0.45–0.9s,
 *  ease-out). `node` is a React element or an HTMLElement (cloned).
 *  Resolves when the flight lands so callers can `await` it; the flying
 *  clone is removed afterwards. Reduced motion / missing elements:
 *  resolves immediately, nothing flies. */
export function flyTo(
  fromEl: Element | null | undefined,
  toEl: Element | null | undefined,
  node: ReactNode | HTMLElement,
  ms = 600,
): Promise<void> {
  if (!fromEl || !toEl || prefersReducedMotion()) return Promise.resolve();
  try {
    if (typeof document === 'undefined') return Promise.resolve();
    const from = fromEl.getBoundingClientRect();
    const to = toEl.getBoundingClientRect();
    if (!from.width || !to.width) return Promise.resolve();
    const dur = Math.min(900, Math.max(450, ms));
    const fromX = from.left + from.width / 2;
    const fromY = from.top + from.height / 2;
    const toX = to.left + to.width / 2;
    const toY = to.top + to.height / 2;
    const midX = fromX + (toX - fromX) / 2;
    const midY = fromY + (toY - fromY) / 2 - 60; // arc lift
    const host = document.createElement('div');
    host.setAttribute('data-v60-fly', '');
    host.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;pointer-events:none;';
    let root: Root | null = null;
    if (node instanceof HTMLElement) {
      host.appendChild(node.cloneNode(true) as HTMLElement);
    } else {
      root = createRoot(host);
      root.render(node as ReactElement);
    }
    document.body.appendChild(host);
    const at = (x: number, y: number, s: number) =>
      `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
    const anim = host.animate([
      { transform: at(fromX, fromY, 1), opacity: 1, offset: 0 },
      { transform: at(midX, midY, 1.05), opacity: 1, offset: 0.5 },
      { transform: at(toX, toY, 0.6), opacity: 0.9, offset: 1 },
    ], { duration: dur, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    const cleanup = () => {
      try { root?.unmount(); } catch { /* already gone */ }
      host.remove();
    };
    return anim.finished.then(cleanup, cleanup);
  } catch {
    return Promise.resolve();
  }
}

// ------------------------------------------------------------------- shake
export type ShakeLevel = 'small' | 'medium' | 'large';
const SHAKE: Record<ShakeLevel, { dx: number; dur: number; rot: number }> = {
  small: { dx: 2, dur: 200, rot: 0 },
  medium: { dx: 4, dur: 300, rot: 0 },
  large: { dx: 7, dur: 500, rot: 1 },
};
const activeShakes = new WeakMap<Element, Animation>();

/** Shake an element (WAAPI). Levels: small ±2px/0.2s, medium ±4px/0.3s,
 *  large ±7px + ±1°/0.5s. Re-shaking cancels the previous shake.
 *  Reduced motion: no shake at all. */
export function shake(el: Element | null | undefined, level: ShakeLevel = 'medium'): void {
  if (!el || prefersReducedMotion()) return;
  try {
    const { dx, dur, rot } = SHAKE[level];
    activeShakes.get(el)?.cancel();
    const k = (x: number, r: number) => ({ transform: `translateX(${x}px) rotate(${r}deg)` });
    const anim = (el as HTMLElement).animate([
      k(0, 0), k(-dx, -rot), k(dx, rot),
      k(-dx * 0.7, -rot * 0.7), k(dx * 0.5, rot * 0.5), k(0, 0),
    ], { duration: dur, easing: 'ease-in-out' });
    activeShakes.set(el, anim);
    anim.onfinish = () => { if (activeShakes.get(el) === anim) activeShakes.delete(el); };
  } catch { /* best-effort only */ }
}

// ------------------------------------------------------------------ haptic
export type HapticKind = 'tap' | 'play' | 'big';
const HAPTIC_PATTERN: Record<HapticKind, number | number[]> = {
  tap: 10, // pick a card
  play: 30, // play a card
  big: [40, 40, 80], // big event (win / elimination / explosion)
};

/** Phone vibration, wrapped in try/catch. Pass the SAME `muted` boolean
 *  you pass to sfx() — the sound toggle silences haptics too. No-op on
 *  devices without navigator.vibrate. */
export function haptic(kind: HapticKind, muted: boolean): void {
  if (muted) return;
  try {
    if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
    navigator.vibrate(HAPTIC_PATTERN[kind]);
  } catch { /* best-effort only */ }
}

// ----------------------------------------------------------------- stagger
/** animation-delay for staggered entrances: stagger(0) → "0ms",
 *  stagger(2) → "120ms" (default step 60ms). */
export function stagger(i: number, ms = 60): string {
  return `${Math.max(0, i) * ms}ms`;
}

// ----------------------------------------------------------------- TurnDot
export type TurnState = 'turn' | 'done' | 'idle';

/** One shared turn indicator for every game (v59: effects, not words).
 *  - turn: gold breathing border (.anim-turn-glow) + small arrow nudging
 *    above the avatar — "it's this player's turn".
 *  - done: green circle with a white tick that pops in (.anim-tick-pop).
 *  - idle: muted ring (same size, so layout never shifts) — dark warm
 *    border + translucent white fill so it reads on cream AND on dark
 *    boards; clearly quieter than the gold 'turn' ring and the green
 *    'done' tick, but no longer invisible on cream.
 *  Place it over / next to the player's avatar. `size` is px (default 28). */
export function TurnDot({ state, size = 28, label }: {
  state: TurnState; size?: number; label?: string;
}) {
  const px = { width: size, height: size };
  if (state === 'idle') {
    return (
      <span aria-label={label ?? 'chưa tới lượt'} className="inline-flex rounded-full border-2 border-[#6B5D43] bg-white/45" style={px} />
    );
  }
  if (state === 'done') {
    return (
      <span aria-label={label ?? 'đã xong lượt'} title={label ?? 'đã xong lượt'}
        className="anim-tick-pop inline-flex items-center justify-center rounded-full bg-[#0E7C6B] border-2 border-[#2B2016]" style={px}>
        <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6.5" /></svg>
      </span>
    );
  }
  return (
    <span aria-label={label ?? 'tới lượt'} title={label ?? 'tới lượt'} className="relative inline-flex" style={px}>
      {/* small arrow above the avatar, nudging up/down */}
      <svg className="anim-turn-nudge absolute -top-[13px] left-1/2 -translate-x-1/2" width="14" height="10" viewBox="0 0 14 10" fill="#F5B02E" stroke="#2B2016" strokeWidth="1.5" aria-hidden="true"><path d="M7 10 1 1h12L7 10Z" /></svg>
      <span className="anim-turn-glow inline-flex items-center justify-center rounded-full bg-[#FFF3CF] border-2 border-[#F5B02E]" style={px}>
        <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="#2B2016" aria-hidden="true"><circle cx="12" cy="12" r="6" /></svg>
      </span>
    </span>
  );
}
