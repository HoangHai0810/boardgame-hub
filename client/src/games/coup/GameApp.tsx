import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { RollingNumber, flyTo, shake, haptic, stagger, TurnDot, prefersReducedMotion } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel, IcoCard, IcoCheck, IcoClose, IcoDice, IcoLink, IcoMic, IcoSpinner, IcoSwap } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { legalActions, MIN_PLAYERS, MAX_PLAYERS, BLOCK_CHARS, NEEDS_TARGET, MUST_COUP_AT, ACTION_CHAR } from '../../../../games/coup/logic';
import type { Card, CharKind, ActionKind, FeedEntry } from '../../../../games/coup/logic';
import { COUP_ART } from '../../platform/art';

const SESSION_KEY = 'ct_guest_session:coup';
const COUP_REACTIONS = ['👑', '🗡️', '🪙', '🤔', '👍', '💥', '🛡️', '🎉'];

const AVATAR_BG = ['bg-rose-100', 'bg-sky-100', 'bg-lime-100', 'bg-violet-100', 'bg-amber-100', 'bg-teal-100', 'bg-pink-100', 'bg-indigo-100'];
const avatarBg = (id: string) => AVATAR_BG[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_BG.length];
/** Uno-hotfix: the remaining emoji that acted as icons are inline SVG
 *  (coin / crown / clock / shield / sword / speaker), same size as the
 *  glyph they replace. Reactions + quick-chat text are player-sent
 *  content and keep their emoji. */
function IcoCoin({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <circle cx="12" cy="12" r="10" fill="#F5B02E" stroke="#2B2016" strokeWidth="2" />
      <circle cx="12" cy="12" r="5.5" fill="none" stroke="#2B2016" strokeWidth="1.8" />
    </svg>
  );
}
function IcoCrown({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" fill="#F5B02E" stroke="#2B2016" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
function IcoClock({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden className={className}>
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
    </svg>
  );
}
function IcoShield({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 2 L20 5 V11 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 11 V5 Z" />
    </svg>
  );
}
function IcoSword({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" /><path d="M13 19l6-6" /><path d="M16 16l4 4" /><path d="M19 21l2-2" />
    </svg>
  );
}
function IcoSpeaker({ muted, size = 18 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
      {muted
        ? <><path d="M16 9.5 21 14.5 M21 9.5 16 14.5" /></>
        : <><path d="M15.5 8.5a5 5 0 0 1 0 7 M18 6a8.5 8.5 0 0 1 0 12" /></>}
    </svg>
  );
}
// Redesign 2026-12-02: the last glyphs that acted as icons (⇄ 👥 ⚖️ ⏳
// 📜 🎯 🤥 ＋) are inline SVG, same size as the glyph they replace.
function IcoPlus({ size = 14, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function IcoScales({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M12 3v3M12 6v12M8 21h8M12 6H5m7 0h7" /><path d="M5 6 2.5 12a3.5 3.5 0 0 0 5 0L5 6ZM19 6l-2.5 6a3.5 3.5 0 0 0 5 0L19 6Z" />
    </svg>
  );
}
function IcoUsers({ size = 14, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className={className}>
      <circle cx="9" cy="8" r="3.5" /><path d="M3 20c.8-3.2 3.2-5 6-5s5.2 1.8 6 5M16 5.2a3.5 3.5 0 0 1 0 5.6M17.5 15.4c2 .6 3.2 2.2 3.8 4.6" />
    </svg>
  );
}
function IcoScroll({ size = 14, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className={className}>
      <path d="M7 3h11a2 2 0 0 1 2 2v12a3 3 0 0 1-3 3H7M7 3a2 2 0 0 0-2 2v12a3 3 0 0 0 3 3M9 8h7M9 12h7" />
    </svg>
  );
}
function IcoTarget({ size = 14, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className={className}>
      <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
function IcoMask({ size = 14, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M2.5 5.5C6 4 9 3.5 12 3.5S18 4 21.5 5.5c.3 4.5-1 8-3.5 10-1.8 1.4-4 2-6 2s-4.2-.6-6-2C3.5 13.5 2.2 10 2.5 5.5ZM8 10.2c.9 0 1.6-.8 1.6-1.7S8.9 6.8 8 6.8 6.4 7.6 6.4 8.5 7.1 10.2 8 10.2Zm8 0c.9 0 1.6-.8 1.6-1.7S16.9 6.8 16 6.8s-1.6.8-1.6 1.7.7 1.7 1.6 1.7Z" />
    </svg>
  );
}
function IcoBot({ size = 14, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className={className}>
      <path d="M12 3v3" /><circle cx="12" cy="2.6" r="1" fill="currentColor" stroke="none" />
      <rect x="4" y="7" width="16" height="11" rx="3" />
      <circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <path d="M9.5 15.5h5" />
    </svg>
  );
}
/** True on short viewports (125% zoom ≈ 675px tall): stage cards drop
 *  one size so sheets/modals fit without internal scroll. */
function useShortViewport() {
  const [short, setShort] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-height: 700px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-height: 700px)');
    const fn = () => setShort(mq.matches);
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, []);
  return short;
}
// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second (A3).
function TimerPill({ endsAt, dark = false }: { endsAt: number | null | undefined; dark?: boolean }) {
  const [secs, setSecs] = useState<number | null>(() => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null));
  useEffect(() => {
    if (!endsAt) { setSecs(null); return; }
    const tick = () => setSecs(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  if (secs === null || secs === undefined) return null;
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  // v60: 5s cuối đỏ lên (cùng ngưỡng với tiếng tick ở ResponseCountdown).
  const urgent = secs > 0 && secs <= 5;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base ${dark ? 'bg-[#23233F] border-2 text-[#F5B02E]' : 'bg-[#FFFDF6] hard-xs text-[#2B2016]'} ${urgent ? 'border-[#C23B32] !text-[#F87171]' : dark ? 'border-[#3D3D63]' : ''}`}><IcoClock size={15} /> {label}</span>;
}

/** A thin countdown bar for the response sheet: fraction of the window
 *  left, ticking locally (isolated re-renders only — the sheet itself
 *  does not re-render the table). Also renders the seconds text
 *  (v58 RCT-4: the design shows "Còn 12 giây để phản ứng…", not
 *  just the bar). v60: a draining ring around the seconds (SVG
 *  stroke-dashoffset = progress, allowed: it IS the progress) + the
 *  ring/seconds turn red and tick once per second in the last 5s. */
function ResponseCountdown({ endsAt, totalSeconds, d, muted }: { endsAt: number | null | undefined; totalSeconds: number; d: any; muted: boolean }) {
  const shortVp = useShortViewport();
  const [frac, setFrac] = useState(1);
  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    if (!endsAt) { setFrac(0); return; }
    const tick = () => {
      const f = Math.max(0, Math.min(1, (endsAt - Date.now()) / (totalSeconds * 1000)));
      setFrac(f);
      const s = Math.max(0, Math.ceil(f * totalSeconds));
      if (s > 0 && s <= 5 && lastTick.current !== s) { lastTick.current = s; sfx('tick', muted); }
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [endsAt, totalSeconds, muted]);
  if (!endsAt) return null;
  const secs = Math.max(0, Math.ceil(frac * totalSeconds));
  const urgent = secs > 0 && secs <= 5;
  const C = 2 * Math.PI * 18;
  return (
    <div data-testid="respond-countdown" data-secs={secs}>
      <div className="flex items-center justify-center gap-2 mt-2 [@media(max-height:700px)]:mt-1.5">
        <span className={`relative inline-flex flex-none ${shortVp ? 'w-9 h-9' : 'w-11 h-11'}`} aria-hidden="true">
          <svg width={shortVp ? 36 : 44} height={shortVp ? 36 : 44} viewBox="0 0 44 44" className="-rotate-90">
            <circle cx="22" cy="22" r="18" fill="none" stroke="#1A0F2E" strokeWidth="4" />
            <circle cx="22" cy="22" r="18" fill="none" stroke={urgent ? '#C23B32' : '#F5B02E'} strokeWidth="4" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={{ transition: 'stroke-dashoffset .5s linear' }} />
          </svg>
          <span className={`absolute inset-0 flex items-center justify-center font-extrabold text-sm ${urgent ? 'text-[#F87171]' : 'text-[#F5B02E]'}`}>{secs}</span>
        </span>
        <span className={`font-extrabold text-xs ${urgent ? 'text-[#F87171]' : 'text-[#F5B02E]'}`}>{d.respondCountdown(secs)}</span>
      </div>
      <div className="h-2 rounded-full bg-[#1A0F2E] overflow-hidden mt-1 [@media(max-height:700px)]:hidden">
        <div className={`h-full rounded-full transition-[width] duration-500 ease-linear ${urgent ? 'bg-[#C23B32]' : 'bg-[#F5B02E]'}`} style={{ width: `${frac * 100}%` }} />
      </div>
    </div>
  );
}

/** Laptop hero fan (v58 H2): the 5-character fan every laptop design
 *  shows at the bottom of the left hero column. `big` = laptop size. */
function HeroFan({ d, big = false }: { d: any; big?: boolean }) {
  const shortVp = useShortViewport();
  const kinds: CharKind[] = ['duke', 'assassin', 'captain', 'ambassador', 'contessa'];
  const rots = ['rotate-[-18deg] translate-y-2', 'rotate-[-9deg] translate-y-1', 'z-10 -translate-y-1', 'rotate-[9deg] translate-y-1', 'rotate-[18deg] translate-y-2'];
  return (
    // Redesign: the rotated fan overflowed a 312px viewport (347px wide)
    // — clip it and scale down on narrow screens.
    <div className="flex justify-center items-end mt-5 -space-x-3 max-w-full overflow-hidden [@media(max-height:700px)]:mt-3">
      {kinds.map((k, i) => (
        // v60: cards deal in staggered (inner wrapper — the outer span
        // carries the fan rotation, anim-deal-in would flatten it).
        <span key={k} className={`${rots[i]} [@media(max-width:360px)]:scale-[0.78]`}><span className="anim-deal-in block" style={{ animationDelay: stagger(i) }}><CoupCardFace card={{ id: `fan-${k}`, kind: k }} d={d} size={shortVp ? 'sm' : big ? 'lg' : 'md'} /></span></span>      ))}
    </div>
  );
}

const BTN = 'disp px-5 py-3 [@media(max-height:700px)]:py-2.5 rounded-2xl font-extrabold hard push disabled:opacity-40';

/* ---------- Coup dark-purple theme (Claude Design v52, palette v54).
 *  The whole Coup game runs on a deep purple night: page #1A0F2E
 *  (radial from #5B21B6), panels #2A1A47 with a lighter purple border
 *  #4B2F7A, cream headings #FFFDF6, lavender secondary text #D9C8FF,
 *  amber #F5B02E for primary actions. ---------- */
const PAGE_BG = 'bg-[#1A0F2E]';
const PANEL = 'bg-[#2A1A47] border-[3px] border-[#4B2F7A] rounded-[24px] shadow-[0_5px_0_#16082E]';
const PANEL_SM = 'bg-[#2A1A47] border-[3px] border-[#4B2F7A] rounded-[20px]';
const TXT = 'text-[#FFFDF6]';
const TXT_MUTED = 'text-[#D9C8FF]';
const TXT_FAINT = 'text-[#9D8FD0]';
const INP_DARK = 'bg-[#1A0F2E] border-[3px] border-[#4B2F7A] rounded-2xl text-[#FFFDF6] placeholder:text-[#9D8FD0] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
/** The Coup treasury holds 50 coins (La Mame 2012 box). Coins in play
 *  are public, so the remainder is public too. */
const TREASURY_TOTAL = 50;

/* ---------- Coup character cards (CSS art, same chunky style as the platform).
 *  Character names stay in English — they are the original game's names. ---------- */
/* Design v54 card-face gradients — top stop = the solid chip colour. */
const CARD_GRADIENTS: Record<CharKind, string> = {
  duke: 'linear-gradient(165deg, #7C3AED 0%, #2E1065 100%)',
  assassin: 'linear-gradient(165deg, #475569 0%, #0F172A 100%)',
  captain: 'linear-gradient(165deg, #2563EB 0%, #172554 100%)',
  ambassador: 'linear-gradient(165deg, #0D9488 0%, #042F2E 100%)',
  contessa: 'linear-gradient(165deg, #BE123C 0%, #4C0519 100%)',
};
const CARD_NAMES: Record<CharKind, string> = {
  duke: 'Duke', assassin: 'Assassin', captain: 'Captain', ambassador: 'Ambassador', contessa: 'Contessa',
};
const CARD_EFFECTS = (d: any): Record<CharKind, string> => ({
  duke: d.effDuke, assassin: d.effAssassin, captain: d.effCaptain, ambassador: d.effAmbassador, contessa: d.effContessa,
});
const ACTION_NAMES = (d: any): Record<ActionKind, string> => ({
  income: d.actIncome, 'foreign-aid': d.actForeignAid, coup: d.actCoup, tax: d.actTax,
  assassinate: d.actAssassinate, steal: d.actSteal, exchange: d.actExchange,
});
// The cost of an action as a PICTURE, not words (v53 — Hải Anh: "thay
// chữ bằng đồ họa"). A coin pill with a signed number; the required
// character is already shown by the portrait next to the action name,
// so no "· cần Duke" text is needed anywhere. Green = free money,
// gold = taken money, red = spent money, violet = swap.
const ACTION_COST: Record<ActionKind, { n: number; tone: 'gain' | 'take' | 'cost' } | { swap: true }> = {
  income: { n: 1, tone: 'gain' },
  'foreign-aid': { n: 2, tone: 'gain' },
  tax: { n: 3, tone: 'gain' },
  assassinate: { n: -3, tone: 'cost' },
  steal: { n: 2, tone: 'take' },
  exchange: { swap: true },
  coup: { n: -7, tone: 'cost' },
};
function CostChip({ kind }: { kind: ActionKind }) {
  const c = ACTION_COST[kind];
  if ('swap' in c) return <span className="inline-flex items-center gap-1 rounded-full bg-[#7C4DBD] text-white px-2 py-0.5"><IcoSwap size={12} /></span>;
  const bg = c.tone === 'gain' ? 'bg-[#0E7C6B] text-white' : c.tone === 'take' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#C23B32] text-white';
  return <span className={`inline-flex items-center gap-0.5 rounded-full px-2 text-xs font-extrabold ${bg}`}><IcoCoin size={12} /> {c.n > 0 ? `+${c.n}` : c.n}</span>;
}
function CoupCardFace({ card, d, size = 'md' }: { card: Card; d: any; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hand' }) {
  const box = size === 'xl' ? 'w-[124px] h-[176px]' : size === 'lg' ? 'w-[92px] h-[134px]' : size === 'hand' ? 'w-[80px] h-[112px] sm:w-[110px] sm:h-[154px] [@media(max-height:700px)]:w-[68px] [@media(max-height:700px)]:h-[96px]' : size === 'sm' ? 'w-[46px] h-[66px]' : size === 'xs' ? 'w-[34px] h-[50px]' : 'w-[80px] h-[112px]';
  // "AMBASSADOR" (10 chars) truncated at 9px on the 76px md face and at
  // 11px on the 92px lg face — 8px/9px fits the full name.
  const nm = size === 'sm' || size === 'xs' ? 'hidden' : size === 'xl' ? 'text-[11px]' : size === 'lg' ? 'text-[9px]' : size === 'hand' ? 'text-[8px] sm:text-[9px]' : 'text-[8px]';
  const eff = CARD_EFFECTS(d)[card.kind];
  return (
    <span className={`relative inline-flex flex-none flex-col rounded-xl border-[3px] border-[#2B2016] overflow-hidden ${box}`} style={{ background: CARD_GRADIENTS[card.kind] }}>
      <img src={COUP_ART[card.kind]} alt="" className="relative w-full flex-1 min-h-0 object-cover" draggable={false} />
      {size !== 'sm' && size !== 'xs' && (
        <span className="relative px-1 pt-1 pb-1.5">
          <span className={`block disp font-extrabold ${nm} leading-none text-white drop-shadow-[0_1px_0_rgba(0,0,0,0.35)] uppercase text-center truncate`}>{CARD_NAMES[card.kind]}</span>
          <span className={`mx-0.5 mt-1 rounded-md bg-white/95 px-1 py-0.5 ${size === 'xl' ? 'text-[10px]' : 'text-[8px]'} leading-[1.15] font-bold text-[#2B2016] text-center line-clamp-2`}>{eff}</span>
        </span>
      )}
    </span>
  );
}
function CoupCardBack({ size = 'md' }: { size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg' }) {
  const box = size === 'lg' ? 'w-[92px] h-[134px]' : size === 'sm' ? 'w-[46px] h-[66px]' : size === 'xs' ? 'w-[34px] h-[50px]' : size === 'xxs' ? 'w-[15px] h-[22px]' : 'w-[76px] h-[112px]';
  // xxs = the "×3" visual: three tiny backs side by side instead of the
  // text "×3" (v53). The crown + ellipse shrink with it.
  const border = size === 'xxs' ? 'border-[2px] rounded-md' : 'border-[3px] rounded-xl';
  const ellipse = size === 'xxs' ? 'inset-x-[2px]' : 'inset-x-[7px]';
  return (
    <span className={`relative inline-flex flex-none items-center justify-center ${border} border-[#2B2016] ${box}`} style={{ background: 'linear-gradient(160deg, #7C3AED 0%, #2E1065 100%)' }}>
      <span className={`absolute ${ellipse} top-1/2 -translate-y-1/2 h-[40%] bg-[#F5B02E]/20 rounded-[50%] rotate-[-24deg]`} />
      <span className="relative flex items-center justify-center"><IcoCrown size={size === 'xxs' ? 8 : 24} /></span>
    </span>
  );
}
function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  const shortVp = useShortViewport();
  const chars: CharKind[] = ['duke', 'assassin', 'captain', 'ambassador', 'contessa'];
  // Which action each character blocks — shown as a shield chip, not a
  // sentence (v53). Assassin blocks nothing.
  const BLOCKS: Partial<Record<CharKind, ActionKind>> = { duke: 'foreign-aid', captain: 'steal', ambassador: 'steal', contessa: 'assassinate' };
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      {/* v58 HLP-2: flex column — the OK button lives in a fixed footer
       *  OUTSIDE the scroll area, so it can never be half-cut again. */}
      <div data-testid="guide-modal" className={`${PANEL} max-w-lg w-full max-h-[92dvh] flex flex-col overflow-hidden p-0 ${TXT}`} onClick={e => e.stopPropagation()}>
        <div className="flex-none px-4 sm:px-5 pt-4 sm:pt-5 [@media(max-height:700px)]:pt-2.5">
          <h2 className="text-2xl [@media(max-height:700px)]:text-xl font-extrabold">{d.how}</h2>
          <p className={`font-bold text-sm ${TXT_MUTED} mt-0.5`}>{d.helpSub}</p>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3 [@media(max-height:700px)]:py-1.5">
        <ol className={`space-y-2 [@media(max-height:700px)]:space-y-0.5 text-left text-[15px] [@media(max-height:700px)]:text-[13px] leading-snug font-bold ${TXT_MUTED}`}>
          {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
        </ol>
        <div className="disp font-extrabold text-lg mt-5 [@media(max-height:700px)]:mt-2">{d.cardsRefTitle}</div>
        <div className="flex flex-col gap-1.5 mt-3 [@media(max-height:700px)]:mt-1.5 [@media(max-height:700px)]:gap-1">
          {chars.map(k => (
            <div key={k} className="flex items-center gap-3 rounded-2xl border-2 border-[#4B2F7A] bg-[#1A0F2E] px-2.5 py-2 [@media(max-height:700px)]:py-0.5">
              <CoupCardFace card={{ id: k, kind: k }} d={d} size={shortVp ? 'xs' : 'sm'} />
              <span className="flex-1 min-w-0 text-left">
                <span className="flex items-center gap-1.5">
                  <span className={`font-extrabold text-sm ${TXT}`}>{CARD_NAMES[k]}</span>
                  <span className="flex -space-x-1" title="×3">
                    {[0, 1, 2].map(i => <CoupCardBack key={i} size="xxs" />)}
                  </span>
                </span>
                <span className={`block font-bold text-xs ${TXT_MUTED} leading-snug mt-0.5`}>{CARD_EFFECTS(d)[k]}</span>
              </span>
              {BLOCKS[k] && (
                <span className="flex-none inline-flex items-center gap-1 rounded-full bg-[#1A0F2E] border-2 border-[#4B2F7A] px-2 py-1 text-[11px] font-extrabold text-[#D9C8FF]"><IcoShield size={12} /> {ACTION_NAMES(d)[BLOCKS[k]!]}</span>
              )}
            </div>
          ))}
        </div>
        </div>
        <div className="flex-none px-4 sm:px-5 pb-4 sm:pb-5 pt-2">
          <button className={`${BTN} btn-amber w-full`} onClick={onClose}>OK</button>
        </div>
      </div>
    </div>
  );
}

const ACTIONS: { kind: ActionKind; needsTarget: boolean }[] = [
  { kind: 'income', needsTarget: false },
  { kind: 'foreign-aid', needsTarget: false },
  { kind: 'tax', needsTarget: false },
  { kind: 'assassinate', needsTarget: true },
  { kind: 'steal', needsTarget: true },
  { kind: 'exchange', needsTarget: false },
  { kind: 'coup', needsTarget: true },
];

export default function CoupApp() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const d = t(lang);
  const [name, setName] = useState(() => sessionStorage.getItem('ct_name') || '');
  const [roomCodeInput, setRoomCodeInput] = useState(() => new URLSearchParams(location.search).get('room') || '');
  const [forceCreate, setForceCreate] = useState(false);
  const joinMode = !forceCreate && roomCodeInput.trim().length >= 4;
  const inviteCode = (() => { const r = new URLSearchParams(location.search).get('room'); return r ? r.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) : ''; })();
  const inviteMode = !!inviteCode && !forceCreate;
  const shortVp = useShortViewport();
  const [pub, setPub] = useState<Pub | null>(null);
  const [priv, setPriv] = useState<Priv | null>(null);
  const [joined, setJoined] = useState<{ code: string; playerId: string; isHost: boolean } | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [connLost, setConnLost] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [muted, setMuted] = useState(() => localStorage.getItem('ct_muted') === '1');
  const [showHelp, setShowHelp] = useState(false);
  const [chatSheet, setChatSheet] = useState(false);
  // Target picker for Coup / Assassinate / Steal.
  const [actionPick, setActionPick] = useState<ActionKind | null>(null);
  const [pickTarget, setPickTarget] = useState<string | null>(null);
  // Lose-influence picker (mine only).
  const [losePick, setLosePick] = useState<string | null>(null);
  // Exchange keep picker (mine only).
  const [keepPick, setKeepPick] = useState<string[]>([]);
  // Elimination verdict (v50 pattern): staged — face-up hand + one-line cause, then spectate.
  const [elimOpen, setElimOpen] = useState(false);
  const [elimInfo, setElimInfo] = useState<{ cause: string; cards: Card[] } | null>(null);
  const [elimFlashId, setElimFlashId] = useState<string | null>(null);
  const prevElimRef = useRef<boolean | null>(null);
  // v60 refs: coin flight endpoints (treasury ↔ my wallet), the table
  // (shaken hard on elimination), the VS avatars (lunge), lose modal.
  const treasuryRef = useRef<HTMLDivElement | null>(null);
  const myCoinsBoxRef = useRef<HTMLDivElement | null>(null);
  const tableRef = useRef<HTMLDivElement | null>(null);
  const challengerRef = useRef<HTMLSpanElement | null>(null);
  const claimantRef = useRef<HTMLSpanElement | null>(null);
  const loseModalRef = useRef<HTMLDivElement | null>(null);
  const prevCoinsRef = useRef<number | null>(null);
  const prevHandLenRef = useRef(0);
  const prevPendingKeyRef = useRef<string | null>(null);
  const myHandRef = useRef<Card[]>([]);
  // Challenge-reveal verdict (design v52, board 6): when a challenge
  // resolves, show the VS moment — challenger vs claimant, the revealed
  // card big, one outcome line, then "Tiếp tục". Local-only, never
  // blocks the engine; auto-dismisses after 6s.
  const [challengeReveal, setChallengeReveal] = useState<null | {
    key: string; challengerId: string; claimantId: string; cardKind: CharKind; claimKind: CharKind; outcome: string; isBlock: boolean; proven: boolean;
  }>(null);
  const seenChallengeRef = useRef<Set<string>>(new Set());
  const challengeInitRef = useRef(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  useEffect(() => { setActionPick(null); setPickTarget(null); setLosePick(null); setKeepPick([]); setElimOpen(false); }, [pub?.phase]);
  // A new stage is a fresh choice: a selection made in an earlier
  // Exchange (M4) or lose-choice must never carry into the next one —
  // the timer auto-resolve path never clicks Confirm, so without this
  // the old keepPick/losePick stayed selected and pre-enabled Confirm.
  useEffect(() => { setActionPick(null); setPickTarget(null); setLosePick(null); setKeepPick([]); }, [pub?.pending?.stage]);
  const recordedSession = useRef(false);
  const netRef = useRef<Net | null>(null);
  const voiceRef = useRef<VoiceHandle | null>(null);
  const [voiceSpeaker, setVoiceSpeaker] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMic, setVoiceMic] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(new Set());
  const autoVoiceRef = useRef('');
  const voiceOptOutRef = useRef(false);
  const phase = pub?.phase ?? 'lobby';
  const toggleGuard = useRef(0);

  const me = pub?.players.find(p => p.id === joined?.playerId);

  const toggleMuted = () => setMuted(m => { localStorage.setItem('ct_muted', m ? '0' : '1'); return !m; });
  useEffect(() => { if (!muted) ensureCtx(); }, [muted]);

  const getNet = () => {
    if (!netRef.current) {
      netRef.current = createNet({
        onState: (s) => { setPub(s); setStatus(''); setConnLost(false); setMigrating(false); },
        onPrivate: (p) => setPriv(p),
        onJoined: (c, pid, isHost) => {
          setJoined({ code: c, playerId: pid, isHost });
          if (!isHost) sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code: c, name: sessionStorage.getItem('ct_name') || '' }));
          else sessionStorage.removeItem(SESSION_KEY);
        },
        onError: (m) => {
          setStatus('');
          if (m === 'HOST_GONE') { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } }
          if (m === 'KICKED') { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } }
          const map: Record<string, string> = {
            ROOM_FULL: d.errRoomFull, GAME_STARTED: d.errGameStarted, ROOM_NOT_FOUND: d.errRoomNotFound,
            HOST_GONE: d.errHostGone, KICKED: d.kickedMsg, HOST_DISCONNECTED: d.errHostDisconnected,
            PEER_BLOCKED: d.errPeerBlocked, SERVER_UNREACHABLE: d.errServerUnreachable,
            GAME_NOT_SUPPORTED: d.errGameNotSupported, HOST_UNREACHABLE: d.errHostUnreachable,
          };
          if (m.startsWith('CONN_ERROR:')) setError(d.errConnError(m.slice('CONN_ERROR:'.length)));
          else if (m === 'NET_LOST') setConnLost(true);
          else if (m === 'NET_OK') setConnLost(false);
          else setError(map[m] || d.errFailed);
          if (m === 'HOST_GONE' || m === 'KICKED') { setJoined(null); setPub(null); setPriv(null); }
        },
        onStatus: (m) => {
          if (!m) { setStatus(''); return; }
          if (m === 'NET_LOST') { setConnLost(true); return; }
          if (m === 'NET_OK') { setConnLost(false); return; }
          if (m === 'STATUS_MIGRATING') { setMigrating(true); return; }
          if (m === 'STATUS_CREATING') setStatus(d.statusCreating);
          else if (m.startsWith('STATUS_CONNECTING:')) setStatus(d.statusConnecting(m.slice('STATUS_CONNECTING:'.length)));
          else setStatus(m);
        },
        onPromoted: () => { setJoined(j => (j ? { ...j, isHost: true } : j)); },
      }, 'coup');
    }
    return netRef.current;
  };

  const autoJoinTried = useRef(false);
  useEffect(() => {
    if (autoJoinTried.current) return;
    autoJoinTried.current = true;
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (!s?.code) return;
      const urlRoom = new URLSearchParams(location.search).get('room');
      if (urlRoom && urlRoom.toUpperCase() !== String(s.code).toUpperCase()) return;
      getNet().joinRoom(String(s.code), String(s.name || ''));
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Record the session in my personal record (once per session).
  const prevPub = useRef<{ phase?: string } | null>(null);
  useEffect(() => {
    if (!pub || !joined) return;
    if (pub.phase === 'results' && prevPub.current?.phase !== 'results' && !recordedSession.current) {
      recordedSession.current = true;
      sfx(pub.winner === joined.playerId ? 'win' : 'lose', muted);
    }
    if (pub.phase === 'lobby') recordedSession.current = false;
    prevPub.current = { phase: pub.phase };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // A soft chime when my turn starts.
  const prevTurn = useRef<string | null>(null);
  useEffect(() => {
    if (pub?.phase === 'playing' && pub.turn === joined?.playerId && prevTurn.current !== joined?.playerId) sfx('pop', muted);
    prevTurn.current = pub?.turn ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.turn, pub?.phase]);

  useEffect(() => { setChatSheet(false); }, [phase]);

  // Host F5 guard: the room lives in the host's tab.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (joined?.isHost && pub && phase !== 'lobby' && phase !== 'results') { e.preventDefault(); }
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [joined?.isHost, pub, phase]);

  /* ---------- voice (same rules as the other games: speaker auto-on
   *  when entering a room, mic stays off until the player taps it) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'coup', getNet().getBrokerUrl?.());
      setVoiceSpeaker('on');
    } catch {
      setVoiceSpeaker('off');
      if (!auto) setError(d.errNetUnreachable);
    }
  };
  const toggleSpeaker = async () => {
    if (voiceSpeaker === 'on' && voiceRef.current) {
      voiceOptOutRef.current = true;
      try { voiceRef.current.leave(); } catch { /* noop */ }
      voiceRef.current = null; setVoiceSpeaker('off'); setVoiceMic('off'); return;
    }
    if (voiceSpeaker === 'off') { voiceOptOutRef.current = false; await startSpeaker(false); }
  };
  const toggleMic = async () => {
    const vh = voiceRef.current;
    if (!vh) return;
    if (voiceMic === 'on' || voiceMic === 'busy') {
      try { vh.setMuted(!voiceMuted); } catch { /* noop */ }
      setVoiceMuted(m => !m); return;
    }
    setVoiceMic('busy');
    try { await vh.enableMic(); setVoiceMic('on'); setVoiceMuted(false); }
    catch { setVoiceMic('off'); setError(d.errVoiceMic); }
  };
  const leaveVoice = () => {
    try { voiceRef.current?.leave(); } catch { /* noop */ }
    voiceRef.current = null; setVoiceSpeaker('off'); setVoiceMic('off');
  };
  useEffect(() => {
    if (!joined) { autoVoiceRef.current = ''; voiceOptOutRef.current = false; return; }
    const key = joined.code + ':' + joined.playerId;
    if (autoVoiceRef.current === key || voiceOptOutRef.current) return;
    autoVoiceRef.current = key;
    void startSpeaker(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined]);
  useEffect(() => { if (!joined) leaveVoice(); }, [joined]);

  const voice = joined ? {
    speaker: voiceSpeaker, mic: voiceMic, muted: voiceMuted,
    onSpeaker: toggleSpeaker, onMic: toggleMic,
  } : undefined;
  const lastChat = pub?.chat?.length ? pub.chat[pub.chat.length - 1] : null;
  const onChat = (text: string) => getNet().chat(text);

  /* ---------- derived game state ---------- */
  const myTurn = pub?.phase === 'playing' && pub.turn === joined?.playerId && !!me && !me.eliminated;
  const myHand = priv?.myHand ?? [];
  const pending = pub?.pending ?? null;
  // 'passed' exists only on the respond/block stages — narrow the union once.
  const passedIds: string[] = pending && 'passed' in pending ? pending.passed : [];
  const pendingAction = pending && (pending.stage === 'respond' || pending.stage === 'blockWindow' || pending.stage === 'blockRespond') ? pending.action : null;
  const myActionPending = myTurn && !pending;
  const legal = new Set(myTurn && me ? legalActions({ phase: 'playing' } as any, { ...me } as any) : []);
  const mustCoup = !!me && me.coins >= MUST_COUP_AT;
  // Am I being asked to respond to someone else's action?
  const respondStage = pending && (pending.stage === 'respond' || pending.stage === 'blockWindow') ? pending.stage : null;
  const iRespond = !!pending && (pending.stage === 'respond' || pending.stage === 'blockWindow')
    && !!pendingAction && pendingAction.actorId !== joined?.playerId
    && !pending.passed.includes(joined!.playerId) && !!me && !me.eliminated;
  const iAmTarget = !!pendingAction && pendingAction.targetId === joined?.playerId;
  const blockChars = pendingAction ? (BLOCK_CHARS[pendingAction.kind] ?? []) : [];
  const canBlockNow = !!pendingAction && (pendingAction.kind === 'foreign-aid' ? true : iAmTarget);
  const canChallengeNow = !!pendingAction && !!pendingAction.char;
  const iChallengeBlock = !!pending && pending.stage === 'blockRespond' && pending.blockerId !== joined?.playerId
    && !pending.passed.includes(joined!.playerId) && !!me && !me.eliminated;
  const myLose = pending?.stage === 'chooseLose' && pending.playerId === joined?.playerId;
  const myExchange = pending?.stage === 'exchange' && pending.actorId === joined?.playerId;
  const keepCount = pending?.stage === 'exchange' ? pending.keepCount : 0;

  const doDeclare = (kind: ActionKind, targetId?: string) => {
    getNet().nightAction('declareAction', undefined, { kind, ...(targetId ? { targetId } : {}) });
    setActionPick(null); setPickTarget(null);
  };
  const doRespond = (move: 'pass' | 'challenge' | 'block', blockChar?: CharKind) => {
    if (respondStage === 'blockWindow') getNet().nightAction('respondBlockWindow', undefined, { move, ...(blockChar ? { blockChar } : {}) });
    else getNet().nightAction('respond', undefined, { move, ...(blockChar ? { blockChar } : {}) });
  };
  const doRespondBlock = (move: 'pass' | 'challenge') => {
    getNet().nightAction('respondBlock', undefined, { move });
  };

  // H2: my hand, shown INSIDE the response sheet — the fixed bottom
  // sheet covers the in-flow hand while I decide Challenge/Block, so
  // the decision would be made blind without this strip. Same cards,
  // readable size, distinct testid from the in-flow hand.
  const respondHandStrip = myHand.length > 0 ? (
    <div className="mt-3 [@media(max-height:700px)]:mt-2">
      <div className={`text-center font-extrabold text-xs ${TXT_MUTED} [@media(max-height:700px)]:hidden`}>{d.myHand}</div>
      <div className="flex justify-center gap-1.5 mt-1">
        {myHand.map((c, i) => (
          <span key={c.id} data-testid="respond-hand-card" className="anim-card-fall" style={{ animationDelay: stagger(i) }}><CoupCardFace card={c} d={d} size={shortVp ? 'sm' : 'md'} /></span>
        ))}
      </div>
    </div>
  ) : null;

  // v60 (a): my coins fly — gain = treasury → my wallet, spend/loss =
  // my wallet → treasury + a small shake on the wallet. The number
  // itself rolls (RollingNumber at the render sites); the flight is
  // visual only and resolves instantly under reduced motion.
  const myCoins = me?.coins ?? 0;
  useEffect(() => {
    if (phase !== 'playing' || !me) return;
    const prev = prevCoinsRef.current;
    prevCoinsRef.current = me.coins;
    if (prev === null || prev === me.coins) return;
    const coin = <IcoCoin size={28} />;
    if (me.coins > prev) {
      void flyTo(treasuryRef.current, myCoinsBoxRef.current, coin);
      sfx('coin', muted); haptic('tap', muted);
    } else {
      void flyTo(myCoinsBoxRef.current, treasuryRef.current, coin);
      sfx('coin', muted); shake(myCoinsBoxRef.current, 'small');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myCoins, phase]);

  // v60 (e): a growing hand is a deal — one draw cue per new card.
  useEffect(() => {
    const n = myHand.length;
    if (n > prevHandLenRef.current) sfx('draw', muted);
    prevHandLenRef.current = n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myHand.length]);

  // v60 (b): a fresh claim pops onto the table — one play cue + tap
  // haptic per new pending action I have to answer (key-guarded: the
  // public state object is replaced on every update).
  useEffect(() => {
    const key = pendingAction && iRespond
      ? `${pendingAction.actorId}:${pendingAction.kind}:${pendingAction.char ?? ''}:${pending?.stage ?? ''}` : null;
    if (key && prevPendingKeyRef.current !== key) { sfx('play', muted); haptic('play', muted); }
    prevPendingKeyRef.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.pending, iRespond]);

  // v60 (b): challenge verdict — the two avatars lunge at each other
  // (WAAPI, 400ms) + a sharp "ting" (sfx 'flip': the shortest bright
  // cue; 'chime-up' is the rising score cue and would read as points).
  // Reduced motion: no lunge, the verdict card still flips in.
  useEffect(() => {
    if (!challengeReveal) return;
    sfx('flip', muted);
    if (prefersReducedMotion()) return;
    const lunge = (el: HTMLElement | null, dx: number) => {
      if (!el) return;
      try {
        el.animate(
          [{ transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` }, { transform: 'translateX(0)' }],
          { duration: 400, easing: 'cubic-bezier(.22,1,.36,1)' },
        );
      } catch { /* best-effort only */ }
    };
    lunge(challengerRef.current, 16);
    lunge(claimantRef.current, -16);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeReveal?.key]);

  /* ---------- shared bits ---------- */
  // The whole Coup game is dark purple (design v52); the TopBar always
  // renders in its dark ('navy') variant on it.
  const tone = 'navy' as const;
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  // A full 6-seat table (the solo 1-human + 5-bot lobby included)
  // compacts lobby/results spacing so every screen stays one viewport.
  const crowded6 = (pub?.players.length ?? 0) >= 6;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const turnPlayer = pub?.players.find(p => p.id === pub?.turn);
  const pendingActor = pendingAction ? pub?.players.find(p => p.id === pendingAction.actorId) : null;
  const pendingBlocker = pending?.stage === 'blockRespond' ? pub?.players.find(p => p.id === pending.blockerId) : null;

  const feedText = (e: FeedEntry | null | undefined): string | null => {
    if (!e) return null;
    const by = playerName(e.by);
    const tgt = e.targetId ? playerName(e.targetId) : '';
    const charName = (e.char ?? e.card) ? CARD_NAMES[(e.char ?? e.card)!] : '';
    const actionName = e.action ? ACTION_NAMES(d)[e.action] : '';
    switch (e.kind) {
      case 'action': return d.fedAction(by, actionName, tgt || undefined);
      case 'challenge-win': return d.fedChallengeWin(by, tgt, charName);
      case 'challenge-fail': return d.fedChallengeFail(by, tgt, charName);
      case 'block': return d.fedBlock(by, tgt, charName);
      case 'block-challenge-win': return d.fedBlockChallengeWin(by, tgt, charName);
      case 'block-challenge-fail': return d.fedBlockChallengeFail(by, tgt, charName);
      case 'lose': return d.fedLose(by, charName);
      case 'eliminated': return d.fedEliminated(by);
      case 'exchange': return d.fedExchange(by);
      case 'win': return d.fedWin(by);
      default: return null;
    }
  };

  // Elimination verdict (v50): remember the hand I held while alive —
  // the engine reveals it face-up the moment I am out, so the private
  // hand is empty by the time the public state arrives.
  useEffect(() => { if (me && !me.eliminated && myHand.length) myHandRef.current = myHand; }, [myHand, me?.eliminated]);
  useEffect(() => {
    if (phase !== 'playing' || !me) return;
    const was = prevElimRef.current;
    prevElimRef.current = me.eliminated;
    if (!me.eliminated) { setElimOpen(false); return; }
    if (was === false && me.eliminated === true) {
      setElimInfo({ cause: feedText(pub?.feed?.[0]) ?? '', cards: myHandRef.current });
      setElimOpen(true);
      // v60 (c): elimination hits hard — big shake + big haptic + elim cue.
      sfx('elim', muted); haptic('big', muted); shake(tableRef.current, 'large');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.eliminated, phase]);
  // Brief red ring pulse on ANY seat that just got eliminated.
  const prevElimMap = useRef<Record<string, boolean>>({});
  useEffect(() => {
    if (phase !== 'playing' || !pub) return;
    const prev = prevElimMap.current;
    const next: Record<string, boolean> = {};
    for (const p of pub.players) {
      next[p.id] = p.eliminated;
      if (prev[p.id] === false && p.eliminated === true) {
        setElimFlashId(p.id);
        // v60 (c): someone else out — the elim cue (no haptic: not mine).
        if (p.id !== joined?.playerId) sfx('elim', muted);
      }
    }
    prevElimMap.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.players, phase]);
  useEffect(() => {
    if (!elimFlashId) return;
    const t = setTimeout(() => setElimFlashId(null), 1200);
    return () => clearTimeout(t);
  }, [elimFlashId]);

  // Challenge-reveal verdict (design v52, board 6). The feed is the
  // source of truth; each challenge shows at most once. Two shapes:
  //  - claim PROVEN (challenge-win / block-challenge-win): the revealed
  //    card is the claimed character itself (it is shown and returned
  //    to the Court deck, never entering a revealed pile).
  //  - bluff EXPOSED (challenge-fail / block-challenge-fail): the loser
  //    reveals a real card — the 'lose' entry that follows carries it.
  // The feed can arrive as [lose, challenge] or [eliminated, lose,
  // challenge] in a single update, so scan the first three entries.
  // The first run only seeds the seen-set (a mid-game join must not
  // replay old challenges). Never shown while the elimination verdict
  // is open — that one is about me and wins.
  useEffect(() => {
    if (phase !== 'playing' || !pub) return;
    const feed = pub.feed ?? [];
    const keyOf = (e: FeedEntry) => `${e.kind}:${e.by ?? ''}:${e.targetId ?? ''}:${e.char ?? e.card ?? ''}`;
    if (!challengeInitRef.current) {
      challengeInitRef.current = true;
      for (const e of feed) {
        if (e.kind.startsWith('challenge') || e.kind.startsWith('block-challenge')) seenChallengeRef.current.add(keyOf(e));
        if (e.kind === 'lose') seenChallengeRef.current.add('lose:' + keyOf(e));
      }
      return;
    }
    if (elimOpen) return;
    // Never queue a VS verdict while I owe a mandatory choice (M3):
    // the lose-influence and Exchange modals are the confirm the
    // player must reach — a VS overlay on top of them swallows the tap.
    // The feed entry stays unseen, so the verdict appears once the
    // choice is done (if its 6s window has not expired).
    if (myLose || myExchange) return;
    // Proven claims first (the card is the claimed character).
    for (let i = 0; i < Math.min(3, feed.length); i++) {
      const e = feed[i];
      if ((e.kind === 'challenge-win' || e.kind === 'block-challenge-win') && e.char && e.by && e.targetId) {
        const key = keyOf(e);
        if (seenChallengeRef.current.has(key)) continue;
        seenChallengeRef.current.add(key);
        setChallengeReveal({
          key, challengerId: e.by, claimantId: e.targetId, cardKind: e.char, claimKind: e.char,
          outcome: feedText(e) ?? '', isBlock: e.kind === 'block-challenge-win', proven: true,
        });
        return;
      }
    }
    // Exposed bluffs: a 'lose' entry whose next entry is the challenge.
    for (let i = 0; i < Math.min(2, feed.length); i++) {
      const lose = feed[i];
      const chal = feed[i + 1];
      if (lose?.kind === 'lose' && lose.card && chal && (chal.kind === 'challenge-fail' || chal.kind === 'block-challenge-fail') && chal.by && chal.targetId) {
        const key = 'lose-after:' + keyOf(chal) + ':' + lose.card;
        if (seenChallengeRef.current.has(key)) continue;
        seenChallengeRef.current.add(key);
        setChallengeReveal({
          key, challengerId: chal.by, claimantId: chal.targetId, cardKind: lose.card, claimKind: (chal.char ?? lose.card) as CharKind,
          outcome: `${feedText(chal) ?? ''} ${feedText(lose) ?? ''}`.trim(),
          isBlock: chal.kind === 'block-challenge-fail', proven: false,
        });
        return;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.feed, phase, elimOpen, myLose, myExchange]);
  // Auto-dismiss the challenge verdict after 6s (it never blocks play).
  useEffect(() => {
    if (!challengeReveal) return;
    const t = setTimeout(() => setChallengeReveal(null), 6000);
    return () => clearTimeout(t);
  }, [challengeReveal]);
  // The elimination verdict wins over a challenge verdict.
  useEffect(() => { if (elimOpen) setChallengeReveal(null); }, [elimOpen]);

  const standings = pub && phase === 'results'
    ? [pub.winner!, ...[...pub.eliminationOrder].reverse()].filter(Boolean)
    : [];

  // No Diễn biến feed panel anywhere (user order: removed in every
  // game) — the one-line last-event banner below the table is the only
  // feed, on all screen sizes. The aside is chat only.
  const chatAside = pub && phase === 'playing' && (
    <aside className="hidden lg:flex flex-col min-h-0">
      <div className={`${PANEL} p-3 flex flex-col flex-1 min-h-0`}>
        <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={COUP_REACTIONS} />
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#2A1A47] border-2 border-[#4B2F7A] rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0`}>{lastChat.fromName}: </span>
      <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, COUP_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing ---------- */
  if (!joined) {
    // Redesign 2026-12-02: invite links (?room=CODE, incl. the hub's
    // room-code box) get the shared InviteJoinPanel; the top icon row
    // floats above it (purple hero on phone, cream form side on laptop).
    const landChip = 'rounded-full min-h-[44px] px-3 py-2.5 flex items-center justify-center push bg-[#2A1A47] border-2 border-[#4B2F7A] text-[#FFFDF6] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFFDF6] text-sm bg-[#2A1A47] border-2 border-[#4B2F7A] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#2A1A47] border-2 border-[#4B2F7A] text-[#FFFDF6] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFFDF6] text-sm bg-[#2A1A47] border-2 border-[#4B2F7A] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#4B2F7A] lg:border-[#2B2016]' : 'border-[#4B2F7A]'}`}>
          <button className={`px-2.5 py-1 ${invite ? 'min-h-[44px]' : ''} ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#2A1A47] text-[#D9C8FF] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#2A1A47] text-[#D9C8FF]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 ${invite ? 'min-h-[44px]' : ''} ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#2A1A47] text-[#D9C8FF] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#2A1A47] text-[#D9C8FF]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#2B2016]' : TXT}`}>{status} <button className="text-red-400 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
      {error && <><p className="text-center font-bold text-red-400 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
    </>);
    if (inviteMode) {
      return (
        <div className="relative">
          {topRow(true)}
          <InviteJoinPanel
            eyebrow={d.invitedEyebrow} title={d.title} sub={d.invitedSub} code={inviteCode}
            nameLabel={d.nameLabel} namePlaceholder="VD: An" nameHint={d.nameHint} errorText={d.nameRequired}
            joinLabel={d.joinRoomCode} createLabel={d.orCreateNew}
            name={name} onName={n => { setName(n); sessionStorage.setItem('ct_name', n); }}
            onJoin={n => { setError(''); getNet().joinRoom(inviteCode, n); }}
            onCreate={() => setForceCreate(true)}
            heroBg="#2A1A47"
            footer={<>
              {statusBlock(true)}
              <p className="text-center mt-3">
                <button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setShowHelp(true)}>{d.viewCards}</button>
              </p>
            </>}
          />
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      );
    }
    return (
      <div className={`min-h-dvh ${PAGE_BG} text-[#2B2016]`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #5B21B6 0%, #1A0F2E 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          {/* v60 (g): the two columns are vertically centred in the
           *  viewport (min-h = viewport − top bar) — the laptop hero
           *  used to end at ~440/800 with ~360px of dead space below. */}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            {/* v58 H2: laptop hero column — title + explainer up top,
             *  the big 5-card fan bottom-anchored (fills the dead space
             *  below the fold instead of a heading — D1). */}
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-10 lg:py-8">
          <div className="text-center px-4 pt-6 lg:pt-0 [@media(max-height:700px)]:pt-3">
            <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
            <h1 className="disp text-[#FFFDF6] font-extrabold text-5xl [@media(max-height:700px)]:text-3xl leading-none mt-2">{d.title}</h1>
            <p className="text-[#D9C8FF] font-bold mt-2 [@media(max-height:700px)]:mt-1 leading-snug">{d.subtitle}</p>
          </div>
          <div className="lg:hidden">
            <HeroFan d={d} />
          </div>
          <div className="hidden lg:block">
            <HeroFan d={d} big />
          </div>
            </div>
          {/* v58 LND-1: the landing form sits on the gradient with NO
           *  dark panel behind it (design). Inputs keep their own dark
           *  fill, so they still read. */}
          <div className="px-4 pt-4 pb-6 mt-5 lg:mt-0 [@media(max-height:700px)]:pt-2 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:pb-3">
            {/* Redesign: laptop right column gets the design's heading. */}
            <div className="hidden lg:block mb-4">
              <h2 className="disp text-[#FFFDF6] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
              <p className="text-[#D9C8FF] font-bold mt-1.5 leading-snug">{d.joinSub}</p>
            </div>
            <label className={`disp font-extrabold text-sm ${TXT}`}>{d.name}</label>
            <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1`} placeholder="VD: An"
              value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
            {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3 [@media(max-height:700px)]:mt-2`} disabled={!name.trim() || !!status}
              onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
            {!name.trim() && <p className={`text-center font-bold ${TXT_MUTED} text-sm mt-2 [@media(max-height:700px)]:mt-1`}>{d.nameFirst}</p>}
            {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3 [@media(max-height:700px)]:mt-2.5 [@media(max-height:700px)]:mb-2">
              <span className="flex-1 border-t-2 border-[#4B2F7A]" />
              <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
              <span className="flex-1 border-t-2 border-[#4B2F7A]" />
            </div>)}
            <div className="flex gap-2">
              <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
              <button className={`${BTN} ${joinMode ? 'bg-[#C23B32] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
            </div>
            {joinMode && (<p className="text-center mt-3"><button className={`inline-flex items-center gap-1 font-bold text-sm ${TXT_MUTED} underline`} onClick={() => setForceCreate(true)}><IcoPlus size={12} /> {d.create}</button></p>)}
            {statusBlock(false)}
            {!status && !error && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-4`}>{d.landingFoot}</p>}
            <p className="text-center mt-3">
              <button className={`font-bold text-sm ${TXT_MUTED} underline`} onClick={() => setShowHelp(true)}>{d.viewCards}</button>
            </p>
          </div>
          </div>
        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-dvh ${PAGE_BG} text-[#FFFDF6] transition-colors duration-1000`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #5B21B6 0%, #1A0F2E 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-2 [@media(max-height:700px)]:py-1">
        <TopBar logo={<IcoCrown size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase === 'results' && (<button className="disp font-extrabold text-[#F5B02E] text-sm mb-2" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center"><IcoSpinner size={15} /> {d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            {/* v58 H2: laptop hero column (title + explainer + big fan);
             *  phone keeps the header below, unchanged. */}
            {/* Redesign: laptop hero sits in a framed panel (design). */}
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[480px] lg:py-6 lg:rounded-[28px] lg:border-[3px] lg:border-[#4B2F7A] lg:bg-[#241040] lg:px-6">
              <div className="text-center">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h2 className="disp text-[#FFFDF6] font-extrabold text-5xl leading-none mt-2">{d.title}</h2>
                <p className="text-[#D9C8FF] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <HeroFan d={d} big />
            </div>
            <div className="min-w-0">
            <div className="flex items-center gap-3 mb-1">
              <button className={`${crowded6 ? 'w-9 h-9 text-lg lg:w-9 lg:h-9' : 'w-11 h-11 text-xl'} flex-none rounded-2xl bg-[#2A1A47] border-2 border-[#4B2F7A] push font-extrabold ${TXT}`} onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}>‹</button>
              <div className="min-w-0">
                <h2 className={`disp font-extrabold text-xl sm:text-2xl leading-none ${TXT}`}>{d.title} · {d.lobby}</h2>
                {!joined.isHost && <p className={`font-bold ${TXT_MUTED} text-sm mt-1 hidden sm:block`}>{d.waiting}</p>}
              </div>
            </div>
            <div className={`bg-[#2A1A47] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 ${crowded6 ? 'py-1' : 'py-1.5'} flex items-center gap-3 shadow-[0_4px_0_#16082E]`}>
              <div className="min-w-0">
                <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                {/* v58 LOB-2: one big text, not letter tiles (design). */}
                <div className={`disp font-extrabold ${crowded6 ? 'text-2xl' : 'text-3xl'} tracking-[0.18em] text-[#FFFDF6] leading-none mt-1`} data-testid="room-code">{pub!.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=coup&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? <span className="inline-flex items-center gap-1"><IcoCheck size={13} /> {d.copied}</span> : <span className="inline-flex items-center gap-1"><IcoLink size={13} /> {d.copyLink}</span>}</button>
            </div>
            <div className={crowded6 ? 'mt-1.5' : 'mt-2'}>
              <div className={`${PANEL} ${crowded6 ? 'p-2' : 'p-3'}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className={`disp font-extrabold ${crowded6 ? 'text-lg' : 'text-xl'} ${TXT}`}>{d.players}</h3>
                  <span className="flex items-center gap-2">
                    {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                      <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#1A0F2E] border-2 border-[#4B2F7A] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
                    )}
                    <span className={`font-bold ${TXT_MUTED} text-sm`}>{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                  </span>
                </div>
                <div className={crowded6 ? 'flex flex-col gap-0.5 my-1' : 'flex flex-col gap-1 my-1.5 lg:gap-1 lg:my-1'}>
                  {pub!.players.map(p => (
                    <div key={p.id} className={`flex items-center gap-2.5 lg:gap-2 rounded-2xl px-3 ${crowded6 ? 'py-0.5' : 'py-1 lg:py-0.5'} ${p.id === joined.playerId ? 'bg-[#1A0F2E] ring-2 ring-amber-400' : 'bg-[#1A0F2E]'} ${TXT}`}>
                      <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded6 ? 26 : 32} fallback={<MouseAvatar seed={p.id} size={crowded6 ? 26 : 32} state="awake" />} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-extrabold truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        {!p.connected && <span className="text-red-400 text-xs font-bold">{d.offline}</span>}
                      </span>
                      {p.isHost && <span className="flex-none inline-flex items-center gap-0.5 text-xs font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-2 py-1"><IcoCrown size={12} /> {d.host}</span>}
                      {p.isBot && <span className="flex-none inline-flex items-center gap-1 text-xs font-extrabold bg-[#4B2F7A] text-[#D9C8FF] rounded-full px-2 py-1"><IcoBot size={12} /> {d.botTag}</span>}
                      {joined.isHost && p.id !== joined.playerId && (
                        <span role="button" title={p.isBot ? d.removeBot : d.kick}
                          onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                          className="flex-none inline-flex items-center gap-1 text-xs bg-red-500/20 text-red-300 font-bold rounded-full px-2 py-1 cursor-pointer hover:bg-red-500/30"><IcoClose size={11} /> {p.isBot ? d.removeBot : d.kick}</span>)}
                    </div>
                  ))}
                  {6 - pub!.players.length > 0 && (
                    <div className={`rounded-2xl border-2 border-dashed border-[#4B2F7A] px-3 py-1.5 text-center ${TXT_FAINT} font-bold text-xs`}>{lang === 'vi' ? `Còn ${6 - pub!.players.length} chỗ trống` : `${6 - pub!.players.length} seats left`}</div>
                  )}
                </div>
                {/* v60 (g): the kick hint line is gone — the ✖ buttons
                 *  already say it, and the line cost ~20px at 6 players. */}
                <button className={`${BTN} !py-2 bg-[#1A0F2E] text-[#F87171] border-2 border-[#4B2F7A] w-full mt-1.5 hidden lg:block`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
              </div>
              <div className={`${PANEL} ${crowded6 ? 'p-2 mt-1.5 lg:mt-0' : 'p-3 mt-2 lg:mt-0'}`}>
                {/* Redesign: no "Cài đặt ván" heading — the timer label
                 *  heads the merged panel (design). */}
                {joined.isHost && (
                  <div className="space-y-3">
                    <div>
                      <div className={`disp font-extrabold text-sm mb-1 ${TXT}`}>{d.turnTime}</div>
                      <div className="flex gap-1.5">
                        {[30, 60, 90].map(v => (
                          <button key={v} data-testid="pill-turnSeconds" data-val={String(v)}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}
                            className={`flex-1 px-1 py-2 min-h-[44px] ${crowded6 ? 'lg:min-h-[36px] lg:py-1' : ''} rounded-full border-2 font-extrabold text-sm push ${pub!.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#1A0F2E] border-[#4B2F7A] text-[#D9C8FF]'}`}>{d.secondsUnit(v)}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                {!joined.isHost && (
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-2 flex items-center gap-1`}><IcoClock size={14} /> {d.secondsUnit(pub!.config.turnSeconds)}</p>
                )}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A0F2E] border-2 border-[#4B2F7A] font-extrabold text-xs"><IcoCard size={13} /> {d.deckInfo}</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A0F2E] border-2 border-[#4B2F7A] font-extrabold text-xs"><IcoUsers size={13} /> {d.startInfo}</span>
                </div>
                {joined.isHost ? (
                  <>
                    {/* Redesign: Cách chơi sits beside Bắt đầu ván on
                     *  laptop (design); phone keeps the TopBar help. */}
                    <div className="flex gap-2 mt-2">
                      <button className={`${BTN} btn-amber flex-1`} disabled={connected < MIN_PLAYERS}
                        onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                      <button className={`${BTN} hidden lg:block bg-[#1A0F2E] border-2 border-[#4B2F7A] text-[#FFFDF6] flex-1`} onClick={() => setShowHelp(true)}>{d.how}</button>
                    </div>
                    {connected < MIN_PLAYERS && <p className="text-center font-bold text-red-400 text-sm mt-2">{d.need2}</p>}
                  </>
                ) : (
                  <p className={`text-center font-bold ${TXT_MUTED} mt-3`}>{d.waiting}</p>
                )}
              </div>
            </div>
            {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'playing' && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div className="min-w-0" ref={tableRef}>
              {/* spectating banner — labelled, with a way out (v50) */}
              {me && me.eliminated && !elimOpen && (
                <div className="flex items-center gap-2 bg-[#2B2016] text-[#FFFDF6] rounded-2xl px-3 py-1.5 mb-2 font-bold text-sm">
                  <span className="flex-1">{d.spectating}</span>
                  <button className="font-extrabold text-[#F5B02E] underline" onClick={() => { location.href = location.pathname; }}>{d.leaveTable}</button>
                </div>
              )}
              {/* Redesign: one header row — back, table size + court
               *  count, timer pill (design header). The turn itself is
               *  still told by TurnDot + the glowing table, not text. */}
              <div className="flex items-center gap-2 mb-1.5">
                <button className="disp font-extrabold text-[#F5B02E] text-sm whitespace-nowrap" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
                <span className={`font-bold text-sm ${TXT_MUTED} truncate flex-1 min-w-0`}>
                  <span className="sm:hidden">{d.tableInfoShort(pub.players.length, pub.courtCount)}</span>
                  <span className="hidden sm:inline">{d.tableInfo(pub.players.length, pub.courtCount)}</span>
                </span>
                <TimerPill endsAt={pub.turnEndsAt} dark />
              </div>
              {/* v60 (a/f): my coins roll (RollingNumber) + my turn dot.
               *  Treasury rolls too — every coin change rolls, never jumps.
               *  Redesign: the coin flight endpoints live on these pills
               *  (the duplicated boxes inside the table panel are gone). */}
              <div className="grid grid-cols-2 gap-2 mb-1.5">
                <div ref={myCoinsBoxRef} data-testid="my-coins-box" className="bg-[#2A1A47] border-[3px] border-[#F5B02E]/70 rounded-2xl px-3 py-1 sm:py-1.5 [@media(max-height:700px)]:py-0.5 font-extrabold text-sm flex items-center gap-2"><TurnDot state={myTurn ? 'turn' : passedIds.includes(joined?.playerId ?? '') ? 'done' : 'idle'} size={20} label={myTurn ? d.yourTurn : undefined} /><IcoCoin size={18} /><span className="truncate"><RollingNumber value={me?.coins ?? 0} ms={450} /> {lang === 'vi' ? 'xu của bạn' : 'coins — yours'}</span></div>
                <div ref={treasuryRef} data-testid="treasury-box" className="bg-[#2A1A47] border-[3px] border-[#4B2F7A] rounded-2xl px-3 py-1 sm:py-1.5 [@media(max-height:700px)]:py-0.5 font-extrabold text-sm flex items-center gap-2"><span>{d.treasury}</span><IcoCoin size={18} /><RollingNumber value={Math.max(0, TREASURY_TOTAL - pub.players.reduce((a, p) => a + p.coins, 0))} ms={450} /></div>
              </div>
              {/* v58.1: the amber banner is NO LONGER an instruction — it
               *  only ever shows the latest LOSE event (decision info:
               *  you just lost influence and must pick a card). The
               *  "Chọn 1 hành động — có thể nói dối…" line is gone.
               *  Hidden while the target picker is open: the picker state
               *  is the tallest table state, and the banner pushed it
               *  ~30px over the fold (837→868). The lose info is still in
               *  the 📜 feed line below the court. */}
              {myTurn && !actionPick && pub.feed?.[0]?.kind === 'lose' && feedText(pub.feed[0]) && (
                <div className="bg-[#F5B02E] text-[#2B2016] rounded-2xl px-3 py-1 sm:py-1.5 mb-1.5 sm:mb-2 font-extrabold text-[13px] leading-snug">{feedText(pub.feed[0])}</div>
              )}
              {/* opponents — 3-column grid on phones, 5 on laptop so all
               *  5 foes fit one row (design v54): mini card backs for
               *  hidden influence, greyed faces for revealed cards. */}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2 pb-1">
                {others.map(p => (
                  <div key={p.id} className={`min-w-0 rounded-2xl px-2 py-0.5 sm:py-1 [@media(max-height:700px)]:py-0 border-2 border-[#4B2F7A] bg-[#2A1A47] transition-opacity duration-500 ${pub.turn === p.id ? 'ring-4 ring-amber-400' : ''} ${p.eliminated ? 'opacity-60' : ''} ${elimFlashId === p.id ? 'anim-elim-flash' : ''}`}>
                    <div className="flex items-center gap-2">
                      <span className="relative flex-none">
                        <PlayerAvatar avatarId={p.avatar} size={shortVp ? 28 : 32} fallback={<MouseAvatar seed={p.id} size={shortVp ? 28 : 32} state={p.eliminated ? 'dead' : 'awake'} />} />
                        {/* v60 (f): one shared turn indicator — gold dot
                         *  breathing on the turn player, green tick that
                         *  pops once they have answered (pending.passed).
                         *  No "Lượt của X" text anywhere. */}
                        <span className="absolute -top-1.5 -right-1.5 z-10"><TurnDot state={pub.turn === p.id ? 'turn' : passedIds.includes(p.id) ? 'done' : 'idle'} size={20} label={pub.turn === p.id ? d.turnOf(p.name) : undefined} /></span>
                        {p.isBot && <span className="absolute -bottom-1 -right-1 bg-[#4B2F7A] text-[#D9C8FF] rounded-full p-0.5 shadow flex items-center" title={d.botTag}><IcoBot size={11} /></span>}
                        {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white rounded-full px-1 py-0.5 shadow flex items-center"><IcoMic size={10} /></span>}
                      </span>
                      <span className="min-w-0">
                        <span className={`block font-extrabold text-sm truncate ${TXT} max-w-[96px]`}>{p.name}{!p.connected ? ` (${d.offline})` : ''}</span>
                        <span className={`block font-bold text-xs ${TXT_MUTED}`}>{p.eliminated ? <span className="text-[#F3C6D8]">{d.out}</span> : <><IcoCoin size={12} className="inline-block align-[-0.1em]" /> <RollingNumber value={p.coins} ms={450} /></>}</span>
                      </span>
                    </div>
                    <div className="flex gap-0.5 mt-1 [@media(max-height:700px)]:mt-0.5">
                      {p.revealed.map((c, i) => (
                        // v60 (c): a lost influence lies face-up and greyed.
                        <span key={c.id + '-' + i} className="opacity-60 grayscale"><CoupCardFace card={c} d={d} size="xs" /></span>
                      ))}
                      {Array.from({ length: p.handCount }).map((_, i) => <CoupCardBack key={i} size="xs" />)}
                    </div>
                  </div>
                ))}
              </div>

              {/* table — glows amber on my turn (turn signal, no text needed).
               *  Redesign center stage (design): the Court deck big, the
               *  Treasury as one big number on laptop; phone keeps the
               *  treasury in the top pill only. */}
              <div className={`mt-1.5 sm:mt-2 rounded-[28px] border-[3px] border-[#4B2F7A] p-2 sm:p-3 [@media(max-height:700px)]:p-1.5 shadow-[0_5px_0_#16082E] ${myTurn ? 'anim-turn-glow' : ''}`} style={{ background: '#2A1A47' }}>
                <div className="flex items-center justify-center gap-6 sm:gap-10">
                  {/* Phone stage is a slim row (court + label) so the
                   *  mid-game table fits with the feed/chat bars;
                   *  laptop keeps the big stage (design). */}
                  <div className="lg:hidden flex items-center gap-2.5">
                    <CoupCardBack size="sm" />
                    <span className={`font-extrabold ${TXT} text-sm`}>{d.courtDeck} · {pub.courtCount}</span>
                  </div>
                  <div className="hidden lg:block text-center">
                    <CoupCardBack size="lg" />
                    <span className={`block font-extrabold ${TXT} text-sm mt-1`}>{d.courtDeck} · {pub.courtCount}</span>
                  </div>
                  <div className="hidden lg:block text-center">
                    <span className="flex items-center justify-center gap-2"><IcoCoin size={34} /><span className={`disp font-extrabold text-5xl ${TXT}`}><RollingNumber value={Math.max(0, TREASURY_TOTAL - pub.players.reduce((a, p) => a + p.coins, 0))} ms={450} /></span></span>
                    <span className={`block font-extrabold ${TXT_MUTED} text-sm mt-1`}>{d.treasury}</span>
                  </div>
                </div>
                {pending && pending.stage === 'respond' && pendingAction && (
                  <p className={`text-center font-bold ${TXT} text-sm mt-3 flex items-center justify-center gap-1.5`}><IcoScales size={15} /> {d.respondWaiting(playerName(pendingAction.actorId), ACTION_NAMES(d)[pendingAction.kind])}</p>
                )}
                {pending && pending.stage === 'blockWindow' && pendingAction && (
                  <p className={`text-center font-bold ${TXT} text-sm mt-3 flex items-center justify-center gap-1.5`}><IcoShield size={14} /> {d.respondWaiting(playerName(pendingAction.actorId), ACTION_NAMES(d)[pendingAction.kind])}</p>
                )}
                {pending && pending.stage === 'blockRespond' && pendingBlocker && (
                  <p className={`text-center font-bold ${TXT} text-sm mt-3 flex items-center justify-center gap-1.5`}><IcoShield size={14} /> {d.blockWaiting(playerName(pendingBlocker.id), CARD_NAMES[pending.blockChar])}</p>
                )}
                {pending && (pending.stage === 'chooseLose' || pending.stage === 'exchange') && (
                  <p className={`text-center font-bold ${TXT} text-sm mt-3 flex items-center justify-center gap-1.5`}><IcoClock size={14} /> {d.waitingResponse}</p>
                )}
              </div>

              {/* last event banner — one line, ALL sizes (the laptop
               *  Diễn biến feed panel is removed; this is the only feed) */}
              {feedText(pub.feed?.[0]) && (
                <div className={`mt-1.5 sm:mt-2 bg-[#2A1A47] border-2 border-[#4B2F7A] rounded-2xl px-3 py-0.5 font-bold text-[13px] ${TXT_MUTED} flex items-center gap-1.5`}><IcoScroll size={14} /> {feedText(pub.feed[0])}</div>
              )}

              {/* response sheet — bottom sheet (design v52, boards 4–5):
               *  the claimed character big, the quote, the stakes, a
               *  countdown bar, then Challenge / Block / Pass. Fixed, so
               *  it never pushes the table off-screen. Same testids as
               *  the old in-flow bar. */}
              {(iRespond || iChallengeBlock) && (
                <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center gap-4 p-3 pointer-events-none">
                  {/* Laptop hero "Có dám tố không?" đã gỡ (audit coup-laptop
                   *  2026-12-01): khe 17px giữa thẻ hero và modal để lộ
                   *  mảnh chữ của bàn phía sau, trông như chữ bị cắt ở
                   *  mép modal; dời/thu hẹp không dời được khe khỏi chữ
                   *  nền. Nội dung thẻ đã có tương đương trong modal
                   *  (chip ❌ Sai/✅ Đúng + "Cần có lá đó"). */}
                  <div data-testid="respond-bar" className="pointer-events-auto w-full max-w-md bg-[#2A1A47] border-[3px] border-[#F5B02E] rounded-[24px] shadow-[0_8px_0_#16082E] p-4 [@media(max-height:700px)]:p-3 anim-slide-up max-h-[92dvh] overflow-y-auto">
                    {iChallengeBlock && pendingBlocker ? (
                      <>
                        <div key={`block-${pending.blockChar}`} data-testid="block-card" className="flex justify-center mb-2 anim-pop">
                          <span className="inline-block rounded-xl ring-4 ring-[#F5B02E] shadow-[0_0_28px_rgba(245,176,46,0.45)]">
                            <CoupCardFace card={{ id: 'block-' + pending.blockChar, kind: pending.blockChar }} d={d} size={shortVp ? 'md' : 'xl'} />
                          </span>
                        </div>
                        <div className="flex items-center justify-center gap-2">
                          <span className="flex-none"><PlayerAvatar avatarId={pendingBlocker.avatar} size={32} fallback={<MouseAvatar seed={pendingBlocker.id} size={32} state="awake" />} /></span>
                          <span className="disp font-extrabold text-[#F5B02E] tracking-[0.22em] text-xs">{d.blockLabel}</span>
                        </div>
                        <div className={`disp font-extrabold text-lg leading-tight text-center ${TXT} mt-1 flex items-center justify-center gap-1.5`}><IcoShield size={16} /> {d.blockWaiting(playerName(pendingBlocker.id), CARD_NAMES[pending.blockChar])}</div>
                        <ResponseCountdown endsAt={pub.turnEndsAt} totalSeconds={pub.config.turnSeconds} d={d} muted={muted} />
                        {respondHandStrip}
                        <div className="flex gap-2 mt-3">
                          <button data-testid="respond-block-challenge" disabled={migrating} className={`${BTN} btn-dark flex-1 text-sm`} onClick={() => doRespondBlock('challenge')}><IcoSword size={15} className="inline-block align-[-0.15em]" /> {d.challengeBlock}</button>
                          <button data-testid="respond-pass" disabled={migrating} className={`${BTN} bg-[#1A0F2E] border-2 border-[#4B2F7A] text-[#D9C8FF] flex-1 text-sm`} onClick={() => doRespondBlock('pass')}>{d.pass}</button>
                        </div>
                      </>
                    ) : pendingAction ? (
                      <>
                        {/* v60 (b): the claimed card pops in (anim-pop,
                         *  remounts per claim via key) — the "bật ra"
                         *  moment of the declaration. Redesign: the card
                         *  is stage-size with a glow (red when the
                         *  assassination targets me). */}
                        <div key={`${pendingAction.actorId}:${pendingAction.kind}:${pendingAction.char ?? 'none'}`} data-testid="claim-card" className="flex justify-center mb-2 anim-pop">
                          {pendingAction.char ? (
                            <span className={`inline-block rounded-xl ring-4 ${iAmTarget && pendingAction.kind === 'assassinate' ? 'ring-[#C23B32] shadow-[0_0_28px_rgba(194,59,50,0.55)]' : 'ring-[#F5B02E] shadow-[0_0_28px_rgba(245,176,46,0.45)]'}`}>
                              <CoupCardFace card={{ id: 'claim-' + pendingAction.char, kind: pendingAction.char }} d={d} size={shortVp ? 'md' : 'xl'} />
                            </span>
                          ) : (
                            <span className={`flex-none ${shortVp ? 'w-[80px] h-[112px]' : 'w-[124px] h-[176px]'} rounded-xl border-[3px] border-[#2B2016] bg-[#F5B02E] flex items-center justify-center ring-4 ring-[#F5B02E] shadow-[0_0_28px_rgba(245,176,46,0.45)]`}><IcoCoin size={44} /></span>
                          )}
                        </div>
                        {iAmTarget && pendingAction.kind === 'assassinate' && (
                          <div className="disp font-extrabold text-[#F87171] text-lg text-center mb-1">{d.youAreTargeted}</div>
                        )}
                        <div className="flex items-center justify-center gap-2">
                          {pendingActor && (
                            <span className="flex-none"><PlayerAvatar avatarId={pendingActor.avatar} size={32} fallback={<MouseAvatar seed={pendingActor.id} size={32} state="awake" />} /></span>
                          )}
                          <span className="disp font-extrabold text-[#F5B02E] tracking-[0.22em] text-xs">{d.claimLabel}</span>
                        </div>
                        <div className={`disp font-extrabold text-base [@media(max-height:700px)]:text-sm leading-tight text-center ${TXT} mt-1`}>
                          {pendingAction.char ? d.claimSays(playerName(pendingAction.actorId), CARD_NAMES[pendingAction.char]) : `${playerName(pendingAction.actorId)} · ${ACTION_NAMES(d)[pendingAction.kind]}`}
                        </div>
                        <p className={`font-bold text-sm ${TXT_MUTED} mt-1 flex items-center justify-center gap-1.5 flex-wrap`}>
                          <span>{ACTION_NAMES(d)[pendingAction.kind]}</span>
                          <CostChip kind={pendingAction.kind} />
                          {pendingAction.targetId ? <span>→ {playerName(pendingAction.targetId)}</span> : null}
                        </p>
                        <ResponseCountdown endsAt={pub.turnEndsAt} totalSeconds={pub.config.turnSeconds} d={d} muted={muted} />
                        {respondHandStrip}
                        {canChallengeNow ? (
                          <div className="flex flex-wrap gap-1.5 mt-2 [@media(max-height:700px)]:mt-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#C23B32]/25 border-2 border-[#C23B32] px-2.5 py-1 [@media(max-height:700px)]:py-0.5 text-xs [@media(max-height:700px)]:text-[11px] font-extrabold text-[#F87171]"><IcoClose size={11} /> {d.wrong} · {d.you} −1 lá</span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#0E7C6B]/25 border-2 border-[#0E7C6B] px-2.5 py-1 [@media(max-height:700px)]:py-0.5 text-xs [@media(max-height:700px)]:text-[11px] font-extrabold text-[#34D399]"><IcoCheck size={11} /> {d.right} · {playerName(pendingAction.actorId)} −1 lá</span>
                          </div>
                        ) : canBlockNow ? (
                          <div className="flex flex-wrap gap-1.5 mt-2 [@media(max-height:700px)]:mt-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#1A0F2E] border-2 border-[#4B2F7A] px-2.5 py-1 [@media(max-height:700px)]:py-0.5 text-xs [@media(max-height:700px)]:text-[11px] font-extrabold text-[#D9C8FF]">{d.blockStakes}</span>
                          </div>
                        ) : null}
                        {/* Redesign (design): block buttons full-width
                         *  with the blocker's portrait, then Challenge /
                         *  Pass share one row — shorter sheet, and the
                         *  long block label still fits full-width. */}
                        <div className="flex flex-col gap-2 mt-3">
                          {canBlockNow && blockChars.map(c => (
                            <button key={c} data-testid="respond-block" data-block-char={c} disabled={migrating} className={`${BTN} bg-[#F5B02E] text-[#2B2016] w-full text-[15px] flex items-center justify-center gap-2`} onClick={() => doRespond('block', c)}>
                              <span className="w-7 h-7 rounded-full overflow-hidden border-2 border-[#2B2016] flex-none"><img src={COUP_ART[c]} alt="" className="w-full h-full object-cover" draggable={false} /></span>
                              <span><IcoShield size={13} className="inline-block align-[-0.15em]" /> {d.blockAs(CARD_NAMES[c])}</span>
                            </button>
                          ))}
                          <div className="flex gap-2">
                            {canChallengeNow && (
                              <button data-testid="respond-challenge" disabled={migrating} className={`${BTN} bg-[#C23B32] text-white flex-1 text-[15px]`} onClick={() => doRespond('challenge')}><IcoSword size={15} className="inline-block align-[-0.15em]" /> {iAmTarget && pendingAction.kind === 'assassinate' ? d.challengeName(playerName(pendingAction.actorId)) : d.challenge}</button>
                            )}
                            <button data-testid="respond-pass" disabled={migrating} className={`${BTN} bg-[#1A0F2E] border-2 border-[#4B2F7A] text-[#D9C8FF] flex-1 text-[15px]`} onClick={() => doRespond('pass')}>{iAmTarget && pendingAction.kind === 'assassinate' ? d.acceptHit : d.pass}</button>
                          </div>
                        </div>
                      </>
                    ) : null}
                  </div>
                </div>
              )}

              {/* v58 TBL-7: laptop two-column split [my cards | actions];
               *  phone keeps the stacked order. */}
              <div className="lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-5 lg:items-start">
              {/* my hand — no "Bài của tôi · N lá" header: the cards below
               *  are obviously mine (and only I can see them). */}
              <div className="mt-1.5 sm:mt-2 [@media(max-height:700px)]:mt-1">
                <div className="flex gap-2 overflow-x-auto pb-1 pt-0.5 sm:pt-1 -mx-1 px-1">
                  {myHand.map((c, hi) => (
                    <span key={c.id} data-testid="hand-card" data-card-id={c.id} className="flex-none anim-card-fall" style={{ animationDelay: stagger(hi) }}>
                      {/* v60 (e): hover lifts the card 12px on laptop —
                       *  on the INNER span: anim-card-fall's fill
                       *  (both) would override a hover transform on the
                       *  same element. */}
                      <span className="block transition-transform duration-[var(--dur-fast)] lg:hover:-translate-y-3">
                        <CoupCardFace card={c} d={d} size="hand" />
                      </span>
                    </span>
                  ))}
                  {myHand.length === 0 && <p className={`font-bold ${TXT_FAINT} py-6`}>…</p>}
                </div>
              </div>

              {/* action bar — my turn, no open pending. Compact (M6): one
               *  row per button — avatar + label + cost chip inline — so
               *  the grid is ~20px shorter per row, and at 10+ coins
               *  only the Coup button shows (the other six are not legal
               *  anyway) instead of a 4-row grid whose Coup row was
               *  half-cut off the phone screen. */}
              {myActionPending && (
                <div className="mt-1.5 sm:mt-2 [@media(max-height:700px)]:mt-1">
                  <div className="grid grid-cols-2 gap-1 sm:gap-1.5 mt-1">
                    {(mustCoup ? ACTIONS.filter(a => a.kind === 'coup') : ACTIONS).map(a => {
                      const ok = legal.has(a.kind);
                      const label = ACTION_NAMES(d)[a.kind];
                      const char = (ACTION_CHAR as any)[a.kind] as CharKind | undefined;
                      return (
                        <button key={a.kind} data-testid="action-btn" data-action-kind={a.kind} disabled={!ok || migrating}
                          onClick={() => { if (a.needsTarget) { setActionPick(a.kind); setPickTarget(null); } else doDeclare(a.kind); }}
                          className={`rounded-2xl border-[3px] px-2 py-0.5 sm:py-1 [@media(max-height:700px)]:py-0 font-extrabold text-sm push text-left ${ok ? 'bg-[#2A1A47] border-[#4B2F7A] text-[#FFFDF6]' : 'bg-[#241640] border-[#4B2F7A] text-[#9D8FD0] opacity-60'} ${a.kind === 'coup' ? 'bg-[#C23B32] !text-white border-[#2B2016]' : ''} ${mustCoup ? 'col-span-2' : ''}`}>
                          <span className="flex items-center gap-1.5">
                            {char ? (
                              <span className="w-6 h-6 rounded-full overflow-hidden border-2 border-[#2B2016] flex-none"><img src={COUP_ART[char]} alt="" className="w-full h-full object-cover" draggable={false} /></span>
                            ) : (
                              <span className="w-6 h-6 rounded-full bg-[#F5B02E] border-2 border-[#2B2016] flex-none items-center justify-center flex"><IcoCoin size={14} /></span>
                            )}
                            <span className="flex-1 min-w-0">
                              <span className="block disp text-sm leading-none">{label}</span>
                              {char && <span className="block text-[10px] sm:text-[11px] font-bold text-[#D9C8FF] mt-0.5 leading-none">{CARD_NAMES[char]}</span>}
                            </span>
                            <CostChip kind={a.kind} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {mustCoup && <p className="font-bold text-xs text-[#F87171] mt-1">{d.mustCoupHint}</p>}
                </div>
              )}
              </div>
              {chatPreviewBar}
            </div>
            {chatAside}
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="max-w-md lg:max-w-3xl mx-auto text-center lg:text-left lg:grid lg:grid-cols-[1fr_1.15fr] lg:gap-6 lg:items-start">
            <div>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.roundEnd(pub.round)}</p>
              {/* Redesign: crown above the winner's avatar (design). */}
              <div className="mt-3 flex justify-center lg:justify-start">
                <span className="relative inline-flex flex-col items-center">
                  <span className="-mb-2 z-10"><IcoCrown size={34} /></span>
                  <span className="lg:hidden"><PlayerAvatar avatarId={pub.players.find(x => x.id === pub.winner)?.avatar} size={shortVp ? 56 : 72} fallback={<MouseAvatar seed={pub.winner ?? ''} size={shortVp ? 56 : 72} state="awake" />} /></span>
                  <span className="hidden lg:block"><PlayerAvatar avatarId={pub.players.find(x => x.id === pub.winner)?.avatar} size={84} fallback={<MouseAvatar seed={pub.winner ?? ''} size={84} state="awake" />} /></span>
                </span>
              </div>
              <h2 className={`disp font-extrabold text-4xl [@media(max-height:700px)]:text-3xl mt-2 ${TXT}`}>{playerName(pub.winner)} {d.winner}</h2>
              <p className={`font-bold mt-1 ${TXT_MUTED}`}>{d.winnerSub}</p>
              {/* v58 H2: laptop hero fan under the winner block. */}
              <div className="hidden lg:block mt-6">
                <HeroFan d={d} />
              </div>
            </div>
            <div>
              <div className={`${PANEL} !rounded-[28px] ${crowded6 ? 'p-2.5 sm:p-3 mt-3 lg:mt-0' : 'p-3 sm:p-4 mt-4 lg:mt-0'} text-left ${TXT}`}>
              <div className="disp font-extrabold text-lg">{d.standings}</div>
              <div className={crowded6 ? 'mt-1.5 space-y-1' : 'mt-2 space-y-1.5'}>
                {standings.map((pid, i) => {
                  const p = pub.players.find(x => x.id === pid);
                  if (!p) return null;
                  const isWinner = p.id === pub.winner;
                  return (
                    <div key={pid} className={`flex items-center gap-2 font-bold rounded-2xl px-2 ${crowded6 ? 'py-0.5' : 'py-1'} ${isWinner ? 'ring-2 ring-[#F5B02E] bg-[#F5B02E]/10' : 'bg-[#1A0F2E] border-2 border-[#4B2F7A]'}`}>
                      <span className="flex-none w-7 text-center disp font-extrabold">{i + 1}</span>
                      <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={32} fallback={<MouseAvatar seed={p.id} size={32} state="awake" />} /></span>
                      {/* Redesign (design): name + status line, coins big
                       *  at the right. The winner's remaining influence
                       *  shows as face-down backs ×N — the engine never
                       *  publishes the winner's card faces. */}
                      <span className="flex-1 min-w-0">
                        <span className="block leading-tight break-words">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{p.isBot ? <> <span className="inline-flex items-center gap-1 align-middle text-[10px] font-extrabold bg-[#4B2F7A] text-[#D9C8FF] rounded-full px-1.5 py-0.5"><IcoBot size={10} /> {d.botTag}</span></> : ''}{p.id === pub.winner ? <> <IcoCrown size={12} className="inline-block align-[-0.1em]" /></> : ''}</span>
                        <span className={`flex items-center gap-1.5 text-xs font-bold ${TXT_MUTED} mt-0.5`}>
                          {p.eliminated ? d.out : (
                            <>
                              <span>{d.stillIn(p.handCount)}</span>
                              <span className="flex gap-0.5">{Array.from({ length: p.handCount }).map((_, k) => <CoupCardBack key={k} size="xxs" />)}</span>
                            </>
                          )}
                          {pub.stats && pub.stats[pid] ? <span className="inline-flex items-center gap-1">· <IcoDice size={12} /> {pub.stats[pid].actions}</span> : ''}
                        </span>
                      </span>
                      <span className="flex-none inline-flex items-center gap-1 disp font-extrabold text-lg"><IcoCoin size={18} /> {p.coins}</span>
                    </div>
                  );
                })}
              </div>
              {pub.stats && joined?.playerId && pub.stats[joined.playerId] && (
                <div className={`flex flex-wrap gap-1.5 ${crowded6 ? 'mt-1.5' : 'mt-2'}`}>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A0F2E] border-2 border-[#4B2F7A] font-extrabold text-xs"><IcoTarget size={13} /> {d.statChallengeWins} {pub.stats[joined.playerId].challengeWins}</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A0F2E] border-2 border-[#4B2F7A] font-extrabold text-xs"><IcoMask size={13} /> {d.statBluffs} {pub.stats[joined.playerId].bluffs}</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A0F2E] border-2 border-[#4B2F7A] font-extrabold text-xs"><IcoDice size={13} /> {d.statTurns(pub.stats[joined.playerId].actions)}</span>
                </div>
              )}
            </div>
            {joined.isHost ? (
              <div className="flex gap-2 mt-2">
                <button className={`${BTN} btn-amber flex-1`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                <button className={`${BTN} bg-[#2A1A47] border-2 border-[#4B2F7A] text-[#FFFDF6] flex-1`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
              </div>
            ) : (
              <p className={`text-center font-bold ${TXT_MUTED} mt-4`}>{d.waiting}</p>
            )}
            </div>
          </div>
        )}

        {/* target picker modal (Coup / Assassinate / Steal) */}
        {myActionPending && actionPick && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setActionPick(null)}>
            <div data-testid="target-modal" className={`${PANEL} max-w-sm w-full text-center max-h-[92dvh] overflow-auto p-4 sm:p-5 [@media(max-height:700px)]:p-3 ${TXT}`} onClick={e => e.stopPropagation()}>
              {/* Redesign (design): action name heads the sheet, my
               *  coins pill top-right, Coup carries its unblockable
               *  note, the picked row tints by action, and the
               *  consequence line names the target. */}
              <div className="flex items-start justify-between gap-2 text-left">
                <div className="min-w-0">
                  <div className="disp font-extrabold text-xl leading-none">{ACTION_NAMES(d)[actionPick]}</div>
                  <div className={`font-bold text-[13px] ${TXT_MUTED} mt-1`}>{d.chooseTarget}</div>
                </div>
                <span className="flex-none inline-flex items-center gap-1 rounded-full border-2 border-[#F5B02E]/70 bg-[#1A0F2E] px-2.5 py-1 font-extrabold text-sm"><IcoCoin size={14} /> {me?.coins ?? 0}</span>
              </div>
              <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-2 flex items-center gap-1.5 flex-wrap`}>
                <CostChip kind={actionPick} />
                {actionPick === 'coup' && <span>{d.coupUnblockable}</span>}
              </p>
              <div className="flex flex-col gap-1.5 mt-2 text-left">
                {pub!.players.filter(p => p.id !== joined.playerId && !p.eliminated).map(p => {
                  const sel = pickTarget === p.id;
                  const lethal = actionPick === 'coup' || actionPick === 'assassinate';
                  return (
                  <button key={p.id} data-testid="pick-target" data-player-id={p.id}
                    onClick={() => setPickTarget(p.id)}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 [@media(max-height:700px)]:py-1 rounded-2xl font-extrabold text-sm push text-left border-2 ${sel ? (lethal ? 'bg-[#C23B32]/30 border-[#C23B32] text-[#FFFDF6] ring-2 ring-[#C23B32]/60' : 'bg-[#F5B02E] text-[#2B2016] border-[#2B2016] ring-4 ring-[#F5B02E]/50') : 'bg-[#1A0F2E] text-[#FFFDF6] border-[#4B2F7A]'}`}>
                    <PlayerAvatar avatarId={p.avatar} size={32} fallback={<MouseAvatar seed={p.id} size={32} state="awake" />} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{p.name}</span>
                      <span className={`flex items-center gap-1 text-xs font-bold ${sel && !lethal ? 'text-[#5C4B33]' : TXT_FAINT}`}><IcoCoin size={12} className="inline-block align-[-0.1em]" /> {p.coins} · <IcoCard size={12} /> {p.handCount}</span>
                    </span>
                    {sel && <span className="flex-none w-6 h-6 rounded-full bg-[#0E7C6B] text-white flex items-center justify-center border-2 border-[#2B2016]"><IcoCheck size={13} /></span>}
                  </button>
                  );
                })}
              </div>
              {/* Dòng số học sau Coup — hiện ngay khi mở modal, kể cả
               *  chưa chọn mục tiêu (audit coup-laptop §3.3): một dòng
               *  duy nhất, N = xu hiện tại − 7. */}
              {actionPick === 'coup' && (
                <p data-testid="coup-coins-left" className={`font-bold text-[13px] ${TXT_MUTED} mt-2`}>{d.coupCoinsLeft(Math.max(0, (pub!.players.find(p => p.id === joined.playerId)?.coins ?? 0) - 7))}{pickTarget ? ` ${d.targetWillLose(playerName(pickTarget))}` : ''}</p>
              )}
              {actionPick === 'assassinate' && pickTarget && (
                <p className={`font-bold text-[13px] ${TXT_MUTED} mt-2`}>{d.targetWillLose(playerName(pickTarget))}</p>
              )}
              <div className="flex flex-col gap-2 mt-3">
                {/* Chưa chọn mục tiêu: disabled + nền tối hẳn (chỉ
                 *  opacity-40 trên nền đỏ #BE123C vẫn trông như đang
                 *  bật — audit coup-laptop §3.6). */}
                <button data-testid="pick-confirm" className={`${BTN} bg-[#BE123C] text-white w-full disabled:bg-[#3A1F33] disabled:text-[#8A7FB8]`} disabled={!pickTarget || migrating} onClick={() => { if (pickTarget) doDeclare(actionPick, pickTarget); }}>{pickTarget ? d.confirmTargetNamed(ACTION_NAMES(d)[actionPick], playerName(pickTarget)) : d.confirmTarget}</button>
                <button className={`px-3 py-2.5 rounded-2xl font-bold text-sm bg-[#1A0F2E] border-2 border-[#4B2F7A] ${TXT_MUTED} push w-full`} onClick={() => setActionPick(null)}>{d.cancelPick}</button>
              </div>
            </div>
          </div>
        )}
        {/* lose-influence modal (my choice) — design v52 board 7: big
         *  cards, the chosen one ringed red with a label, and the
         *  confirm button names the card. */}
        {myLose && (
          <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center gap-4 p-4">
            {/* v58 O1: NO laptop hero panel here — the v58 RCT-1 hero
             *  repeated loseTitle (twice: kicker + heading) and loseHint
             *  verbatim, so on laptop the overlay read as TWO "Bạn mất
             *  1 ảnh hưởng!" cards side by side (see
             *  loop/v58-coup-reveal-phone.png). The modal below is the
             *  single rendering of that title; the fan/hero pattern is
             *  kept only where its copy differs from the modal (respond
             *  sheet), not where it duplicates it. */}
            <div ref={loseModalRef} className={`${PANEL} max-w-sm w-full text-center max-h-[92dvh] overflow-auto p-4 sm:p-5 ${TXT}`}>
              <div className="disp font-extrabold text-xl">{d.loseTitle}</div>
              <div className="flex justify-center gap-2.5 mt-3 flex-wrap">
                {myHand.map(c => {
                  const sel = losePick === c.id;
                  return (
                    <button key={c.id} data-testid="lose-pick" data-card-id={c.id} aria-label={CARD_NAMES[c.kind]}
                      onClick={(e) => { setLosePick(c.id); sfx('flip', muted); shake(e.currentTarget, 'medium'); }}
                      className={`rounded-xl push transition ${sel ? 'ring-4 ring-[#C23B32] shadow-[0_0_24px_rgba(194,59,50,0.5)] -translate-y-1 grayscale opacity-70' : ''}`}>
                      {/* v60 (c): the picked card flips face-up, then
                       *  greys out — the flip lives on this inner span
                       *  so the button's -translate-y-1 still applies.
                       *  Redesign: stage-size cards (design). */}
                      <span key={sel ? 'flipped' : 'face-down'} className={sel ? 'anim-card-flip block' : 'block'}>
                        <CoupCardFace card={c} d={d} size={shortVp ? 'lg' : 'xl'} />
                      </span>
                      <span className="block font-extrabold text-xs text-[#FFFDF6] mt-1">{CARD_NAMES[c.kind]}</span>
                      {sel && <span className="flex items-center gap-1 font-extrabold text-xs text-[#F87171] mt-0.5"><IcoClose size={11} /> {d.loseSelected}</span>}
                    </button>
                  );
                })}
              </div>
              <button data-testid="lose-confirm" className={`${BTN} bg-[#C23B32] text-white w-full mt-4`} disabled={!losePick || migrating}
                onClick={() => { if (!losePick) return; sfx('flip', muted); haptic('play', muted); getNet().nightAction('chooseLose', undefined, { cardId: losePick }); setLosePick(null); }}>
                {losePick && myHand.find(c => c.id === losePick) ? d.revealCardNamed(CARD_NAMES[myHand.find(c => c.id === losePick)!.kind]) : d.loseReveal}
              </button>
            </div>
          </div>
        )}
        {/* exchange modal (my choice) */}
        {myExchange && (
          <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
            <div className={`${PANEL} max-w-sm w-full text-center max-h-[92dvh] overflow-auto p-4 sm:p-5 ${TXT}`}>
              <div className="disp font-extrabold text-xl">{d.exchangeTitle}</div>
              <p className="font-extrabold text-sm mt-1">{d.keepCount(keepCount)} · {d.exchangePicked(keepPick.length, keepCount)}</p>
              {/* Lưới 2×2 (audit coup-laptop §2.3). Redesign: stage-size
               *  cards; kept cards ring gold and lift, returned cards
               *  dim (design) — the keep/return state reads at a glance. */}
              <div className="grid grid-cols-2 gap-2.5 mt-3 w-fit mx-auto">
                {myHand.map((c, i) => {
                  const sel = keepPick.includes(c.id);
                  const isNew = i >= keepCount;
                  return (
                    <button key={c.id} data-testid="exchange-pick" data-card-id={c.id} aria-label={CARD_NAMES[c.kind]}
                      onClick={() => setKeepPick(prev => sel ? prev.filter(x => x !== c.id) : [...prev, c.id])}
                      className={`rounded-xl push transition ${sel ? 'ring-4 ring-[#F5B02E] shadow-[0_0_24px_rgba(245,176,46,0.45)] -translate-y-1' : 'opacity-55 grayscale-[0.4]'}`}>
                      <CoupCardFace card={c} d={d} size={shortVp ? 'lg' : 'xl'} />
                      <div className={`font-extrabold text-[11px] mt-1 ${isNew ? 'text-[#F5B02E]' : TXT_MUTED}`}>{isNew ? d.exchangeNew : d.exchangeOld} · {sel ? d.exchangeKeepOne : d.exchangeReturnOne}</div>
                    </button>
                  );
                })}
              </div>
              <button data-testid="exchange-confirm" className={`${BTN} btn-amber w-full mt-4`} disabled={keepPick.length !== keepCount || migrating}
                onClick={() => { getNet().nightAction('chooseExchange', undefined, { keepCardIds: keepPick }); setKeepPick([]); }}>{d.exchangeKeep}</button>
            </div>
          </div>
        )}
        {/* Elimination verdict (v50): staged — face-up hand + one-line cause + spectate */}
        {phase === 'playing' && elimOpen && elimInfo && (
          <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setElimOpen(false)}>
            <div data-testid="elim-overlay" className={`${PANEL} max-w-sm w-full text-center p-5 anim-pop ${TXT}`} onClick={e => e.stopPropagation()}>
              <div className="disp font-extrabold text-3xl mt-2 text-[#F87171]">{d.elimTitle}</div>
              {elimInfo.cause && <p className={`font-bold text-sm ${TXT_MUTED} mt-2`}>{elimInfo.cause}</p>}
              {elimInfo.cards.length > 0 && (
                <div className="flex justify-center gap-2 mt-3">
                  {elimInfo.cards.map(c => <span key={c.id} className="anim-card-flip"><CoupCardFace card={c} d={d} size={shortVp ? 'md' : 'lg'} /></span>)}
                </div>
              )}
              <p className={`font-bold text-xs ${TXT_FAINT} mt-2`}>{d.elimHandNote}</p>
              <div className="flex gap-2 mt-4">
                <button data-testid="elim-spectate" className={`${BTN} btn-amber flex-1`} onClick={() => setElimOpen(false)}>{d.spectate}</button>
                <button className={`px-3 py-2 rounded-2xl font-bold text-sm bg-[#1A0F2E] border-2 border-[#4B2F7A] ${TXT_MUTED} push`} onClick={() => { location.href = location.pathname; }}>{d.leaveTable}</button>
              </div>
            </div>
          </div>
        )}
        {/* Challenge-reveal verdict (design v52, board 6): the VS moment
         *  — challenger vs claimant, the revealed card big, one outcome
         *  line, then "Tiếp tục". Local-only, auto-dismisses in 6s.
         *  Never rendered over a mandatory choice (M3): the lose and
         *  Exchange modals sit above it (z-60) and the verdict is
         *  suppressed entirely while either is open. */}
        {phase === 'playing' && challengeReveal && !myLose && !myExchange && (
          <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center gap-4 p-4" onClick={() => setChallengeReveal(null)}>
            {/* Redesign: no laptop side hero (the design sheet is one
             *  centered column); the verdict gets a headline line and a
             *  stage-size card. */}
            <div data-testid="challenge-reveal" className={`${PANEL} max-w-sm w-full text-center p-5 anim-pop max-h-[92dvh] overflow-y-auto ${TXT}`} onClick={e => e.stopPropagation()}>
              <div className="disp font-extrabold text-xl flex items-center justify-center gap-2"><IcoScales size={20} /> {d.challenge}</div>
              <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>{d.revealSubtitle(playerName(challengeReveal.challengerId), playerName(challengeReveal.claimantId))}</p>
              <div className="flex items-center justify-center gap-3 mt-3">
                <span ref={challengerRef} className="text-center inline-block">
                  <PlayerAvatar avatarId={pub?.players.find(p => p.id === challengeReveal.challengerId)?.avatar} size={44} fallback={<MouseAvatar seed={challengeReveal.challengerId} size={44} state="awake" />} />
                  <span className="block font-extrabold text-sm mt-1 truncate max-w-[110px]">{playerName(challengeReveal.challengerId)}</span>
                  <span className="block font-extrabold text-[11px] text-[#F87171]">{d.revealChallenger}</span>
                </span>
                <span className="disp font-extrabold text-2xl text-[#F5B02E]">VS</span>
                <span ref={claimantRef} className="text-center inline-block">
                  <PlayerAvatar avatarId={pub?.players.find(p => p.id === challengeReveal.claimantId)?.avatar} size={44} fallback={<MouseAvatar seed={challengeReveal.claimantId} size={44} state="awake" />} />
                  <span className="block font-extrabold text-sm mt-1 truncate max-w-[110px]">{playerName(challengeReveal.claimantId)}</span>
                  <span className="block font-extrabold text-[11px] text-[#F5B02E]">{challengeReveal.isBlock ? d.revealBlocker(CARD_NAMES[challengeReveal.cardKind]) : d.revealClaimant(CARD_NAMES[challengeReveal.cardKind])}</span>
                </span>
              </div>
              <div className="flex justify-center mt-3">
                {/* v60 (b): the revealed card flips in (anim-card-flip,
                 *  remounts per verdict via key) with a verdict flash —
                 *  GREEN ring when the claim was true, RED when the
                 *  bluff was exposed (was amber for both). Redesign:
                 *  stage-size card. */}
                <span key={challengeReveal.key} data-testid="reveal-card"
                  className={`inline-block rounded-xl ring-4 anim-card-flip ${challengeReveal.proven
                    ? 'ring-[#0E7C6B] shadow-[0_0_28px_rgba(14,124,107,0.65)]'
                    : 'ring-[#C23B32] shadow-[0_0_28px_rgba(194,59,50,0.65)]'}`}>
                  <CoupCardFace card={{ id: 'reveal-' + challengeReveal.cardKind, kind: challengeReveal.cardKind }} d={d} size={shortVp ? 'lg' : 'xl'} />
                </span>
              </div>
              {/* Redesign: the verdict headline (design) — the feed
               *  sentence below stays as the detail line. For an exposed
               *  bluff the headline names the claimed character, which
               *  the outcome sentence also carries. */}
              <div className={`disp font-extrabold text-xl mt-3 ${challengeReveal.proven ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                {challengeReveal.proven
                  ? d.verdictProven(playerName(challengeReveal.claimantId), CARD_NAMES[challengeReveal.claimKind])
                  : d.verdictExposed(playerName(challengeReveal.claimantId), CARD_NAMES[challengeReveal.claimKind])}
              </div>
              {challengeReveal.outcome && <p className={`font-bold text-sm ${TXT_MUTED} mt-1.5`}>{challengeReveal.outcome}</p>}
              {/* v58 REV-1: a proven claim draws a replacement card and
               *  the action still resolves — the old outcome line said
               *  neither. */}
              {challengeReveal.proven && <p className={`font-bold text-sm text-[#F5B02E] mt-1`}>{d.revealReplace(playerName(challengeReveal.claimantId), CARD_NAMES[challengeReveal.cardKind])}</p>}
              <button data-testid="challenge-continue" className={`${BTN} btn-amber w-full mt-4`} onClick={() => setChallengeReveal(null)}>{d.continueBtn}</button>
            </div>
          </div>
        )}
        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={COUP_REACTIONS} />
      </div>
    </div>
  );
}
