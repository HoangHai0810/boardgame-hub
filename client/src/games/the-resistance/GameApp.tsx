import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { TurnDot } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS, MISSION_COUNT, TEAM_SIZES, ROLE_TABLE, teamSizeFor, failsNeeded } from '../../../../games/the-resistance/logic';
import type { FeedEntry, VoteChoice, Character } from '../../../../games/the-resistance/logic';

const SESSION_KEY = 'ct_guest_session:the-resistance';
const RES_REACTIONS = ['🤝', '🤔', '🚫', '✊', '👍', '💥', '🎉'];

/* ---------- The Resistance dark-navy theme.
 *  Page #0E1A2E (radial from #1E3A5F), panels #1B2A45 with a steel
 *  border #33415E, cream headings #FFFDF6, muted #A8B8D0, gold
 *  #F5B02E for primary actions. Resistance blue #2E7CD6, Spy red
 *  #C23B32 — one colour means one thing everywhere. ---------- */
const PAGE_BG = 'bg-[#0E1A2E]';
const PANEL = 'bg-[#1B2A45] border-[3px] border-[#33415E] rounded-[24px] shadow-[0_5px_0_#081120]';
const TXT = 'text-[#FFFDF6]';
const TXT_MUTED = 'text-[#A8B8D0]';
const TXT_FAINT = 'text-[#6B7C99]';
const INP_DARK = 'bg-[#0E1A2E] border-[3px] border-[#33415E] rounded-2xl text-[#FFFDF6] placeholder:text-[#6B7C99] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';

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
function IcoCheck({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M4 12.5 9.5 18 20 6.5" />
    </svg>
  );
}
function IcoCross({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
/** Padlock — the locked Fail card for Resistance (effect, not words). */
function IcoLock({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" fill="currentColor" stroke="none" opacity="0.9" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.2" r="1.4" fill="#1B2A45" stroke="none" />
    </svg>
  );
}
function IcoPlus({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden className={className}>
      <path d="M12 5v14M5 12h14" />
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
function IcoMask({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M3 8 Q12 2 21 8 L20 14 Q17 17 12 17 Q7 17 4 14 Z" />
      <circle cx="8.5" cy="10.5" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="10.5" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
/** Torch (Resistance) — drawn SVG, same art as the design fan/reveal. */
function IcoTorch({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 1.5 C13.5 5 17 7.5 17 11.5 A5 5 0 1 1 7 11.5 C7 7.5 10.5 5 12 1.5 Z" fill="#F5B02E" stroke="#B45309" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M12 8 C13 9.5 14 10.5 14 12 A2 2 0 1 1 10 12 C10 10.5 11 9.5 12 8 Z" fill="#FFF3CF" />
      <rect x="10.2" y="17" width="3.6" height="5.5" rx="1" fill="#8B5A2B" stroke="#5C3A17" strokeWidth="0.8" />
    </svg>
  );
}
/** Eye (Spy) — drawn SVG. */
function IcoEye({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M2 12 Q12 4.5 22 12 Q12 19.5 2 12 Z" fill="#FFFDF6" stroke="#7F1D1D" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="4" fill="#C23B32" />
      <circle cx="12" cy="12" r="1.8" fill="#2B2016" />
    </svg>
  );
}
/** Merlin's staff with a star. */
function IcoStaff({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M14 10 L6.5 21" />
      <path d="M16.5 2.5 L18 6 L21.5 6.2 L18.8 8.3 L19.7 11.7 L16.5 9.8 L13.3 11.7 L14.2 8.3 L11.5 6.2 L15 6 Z" fill="currentColor" stroke="none" />
    </svg>
  );
}
/** Percival's grail. */
function IcoGrail({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M5 3h14c0 5-2.8 8-7 8S5 8 5 3Z" fill="currentColor" stroke="none" opacity="0.9" />
      <path d="M12 11v5M7.5 20.5h9M12 16v4.5" />
    </svg>
  );
}
/** Morgana's crescent moon. */
function IcoMoon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.8 6.8 0 0 0 20 14.5Z" fill="currentColor" />
    </svg>
  );
}
/** The Assassin's dagger. */
function IcoDagger({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M5 19 L15.5 8.5" />
      <path d="M15 3.5 L20.5 9 L16.5 10.5 L13.5 7.5 Z" fill="currentColor" stroke="none" />
      <path d="M3.5 20.5 L6 18" />
    </svg>
  );
}
/** Shield (Servant bright / Minion dark by colour at the call site). */
function IcoShield({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M12 3 L19 5.5 V11 C19 16 15.8 19.4 12 21 C8.2 19.4 5 16 5 11 V5.5 Z" fill="currentColor" stroke="none" opacity="0.9" />
      <path d="M12 6.5 V18" stroke="#0E1A2E" strokeWidth="1.6" />
    </svg>
  );
}
/** Oberon's closed-eye mask. */
function IcoMaskClosed({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M3 8 Q12 2 21 8 L20 14 Q17 17 12 17 Q7 17 4 14 Z" />
      <path d="M6.5 11 Q8.5 12.5 10.5 11 M13.5 11 Q15.5 12.5 17.5 11" />
    </svg>
  );
}
function CharacterIcon({ character, size = 16, className = '' }: { character: Character | null | undefined; size?: number; className?: string }) {
  switch (character) {
    case 'merlin': return <IcoStaff size={size} className={className} />;
    case 'percival': return <IcoGrail size={size} className={className} />;
    case 'assassin': return <IcoDagger size={size} className={className} />;
    case 'morgana': return <IcoMoon size={size} className={className} />;
    case 'mordred': return <IcoCrown size={size} className={className} />;
    case 'oberon': return <IcoMaskClosed size={size} className={className} />;
    case 'servant': return <IcoShield size={size} className={className} />;
    case 'minion': return <IcoShield size={size} className={className} />;
    default: return <IcoPerson size={size} className={className} />;
  }
}
function charName(d: any, character: Character | null | undefined): string {
  switch (character) {
    case 'merlin': return d.charMerlin;
    case 'percival': return d.charPercival;
    case 'servant': return d.charServant;
    case 'assassin': return d.charAssassin;
    case 'morgana': return d.charMorgana;
    case 'mordred': return d.charMordred;
    case 'oberon': return d.charOberon;
    case 'minion': return d.charMinion;
    default: return '';
  }
}
function charHeroSub(d: any, character: Character | null | undefined): string {
  switch (character) {
    case 'merlin': return d.merlinHeroSub;
    case 'percival': return d.percivalHeroSub;
    case 'servant': return d.servantHeroSub;
    case 'assassin': return d.assassinHeroSub;
    case 'morgana': return d.morganaHeroSub;
    case 'mordred': return d.mordredHeroSub;
    case 'oberon': return d.oberonHeroSub;
    case 'minion': return d.minionHeroSub;
    default: return d.roleHeroSub;
  }
}

/** Five-point star (Success card). */
function IcoStar({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2.5 L14.7 9.2 L21.8 9.4 L16.2 13.7 L18.2 20.5 L12 16.6 L5.8 20.5 L7.8 13.7 L2.2 9.4 L9.3 9.2 Z" fill="currentColor" stroke="#FFFDF6" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}
/** Spiky burst (Fail card) with a cross cut through it. */
function IcoBurst({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 1 L14 7 L20 4 L17 10 L23 12 L17 14 L20 20 L14 17 L12 23 L10 17 L4 20 L7 14 L1 12 L7 10 L4 4 L10 7 Z" fill="#FF6B5E" stroke="#7F1D1D" strokeWidth="1" strokeLinejoin="round" />
      <path d="M8.5 8.5 L15.5 15.5 M15.5 8.5 L8.5 15.5" stroke="#FFFDF6" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
function IcoPerson({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <circle cx="12" cy="7.5" r="4" />
      <path d="M4 21 C4 15.5 7.5 13.5 12 13.5 C16.5 13.5 20 15.5 20 21 Z" />
    </svg>
  );
}
function IcoLink({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden className={className}>
      <path d="M10 14.5a4.5 4.5 0 0 0 6.4 0l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4l-1.3 1.3" />
      <path d="M14 9.5a4.5 4.5 0 0 0-6.4 0L5 12.1a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3" />
    </svg>
  );
}
function IcoChat({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H9.5L4 21.5Z" />
    </svg>
  );
}
/** Night skyline silhouette with lit windows, as on the design hero. */
function Skyline({ className = '' }: { className?: string }) {
  const buildings = [
    { x: 0, w: 34, h: 34 }, { x: 34, w: 26, h: 52 }, { x: 60, w: 30, h: 26 },
    { x: 90, w: 24, h: 44 }, { x: 114, w: 34, h: 30 }, { x: 148, w: 26, h: 56 },
    { x: 174, w: 32, h: 36 }, { x: 206, w: 24, h: 48 }, { x: 230, w: 30, h: 28 },
    { x: 260, w: 28, h: 54 }, { x: 288, w: 26, h: 32 }, { x: 314, w: 30, h: 46 },
    { x: 344, w: 16, h: 26 },
  ];
  const windows = [
    [8, 10], [42, 14], [42, 30], [68, 8], [97, 12], [97, 28], [122, 10], [156, 16],
    [156, 34], [182, 12], [213, 14], [213, 30], [238, 10], [268, 16], [268, 34],
    [296, 12], [322, 14], [322, 30], [349, 10],
  ];
  return (
    <svg viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden className={className}>
      {buildings.map((b, i) => <rect key={i} x={b.x} y={60 - b.h} width={b.w} height={b.h} fill="#081120" />)}
      {windows.map(([x, y], i) => <rect key={i} x={x} y={y} width="4" height="5" fill="#F5B02E" opacity="0.85" />)}
    </svg>
  );
}

// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second.
function TimerPill({ endsAt }: { endsAt: number | null | undefined }) {
  const [secs, setSecs] = useState<number | null>(() => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null));
  useEffect(() => {
    if (!endsAt) { setSecs(null); return; }
    const tick = () => setSecs(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  if (secs === null || secs === undefined) return null;
  const label = `${secs}s`;
  const urgent = secs > 0 && secs <= 5;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#23233F] border-2 text-[#F5B02E] ${urgent ? 'border-[#C23B32] !text-[#F87171]' : 'border-[#3D3D63]'}`}><IcoClock size={15} /> {label}</span>;
}

/** Laptop (lg) only: true when the viewport is a laptop/desktop width.
 *  The dedicated laptop screens (propose / mission) are rendered ONLY
 *  when this is true, so the phone table and the laptop screen never
 *  share the DOM — no duplicate testids, no hidden double buttons. */
function useIsLaptop() {
  const [isLaptop, setIsLaptop] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsLaptop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isLaptop;
}

/** Left hero panel of the laptop 2-column screens (design d1–d6):
 *  theme gradient + eyebrow + big title + one short subtitle only.
 *  No big illustration (per Hải Anh's note), no second back button —
 *  the single "← Sảnh game" pill above the playing view stays the
 *  only way back, and the overlays keep no back button at all. */
function LaptopHeroPanel({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return (
    <div className="hidden lg:flex flex-col items-center justify-center text-center px-10 xl:px-14"
      style={{ background: 'radial-gradient(110% 55% at 50% 0%, #223E68 0%, #0E1A2E 75%)' }}>
      <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{eyebrow}</p>
      <h2 className="disp text-[#FFFDF6] font-extrabold text-[40px] xl:text-[48px] leading-[1.08] mt-3">{title}</h2>
      <p className="text-[#A8B8D0] font-bold mt-3 leading-snug text-[15px] max-w-[400px]">{sub}</p>
    </div>
  );
}

/** Mission track — 5 round slots (design 04): star / burst / number +
 *  team size below, ×2 on every slot whose mission needs 2 Fail cards
 *  (2026-12-02 design shows the badge even before that mission).
 *  `final` drops the current-mission glow (results / mission-result
 *  overlays). Shared by the table, the stage screens and results so
 *  the numbers are always the same real ones. */
function MissionTrack({ pub, compact, final, wrapTestId, slotTestId }: { pub: Pub; compact?: boolean; final?: boolean; wrapTestId?: string; slotTestId?: string }) {
  return (
    <div className="relative mt-1" data-testid={wrapTestId}>
      <div className={`absolute left-8 right-8 ${compact ? 'top-[20px]' : 'top-[24px] lg:top-[28px]'} h-[3px] bg-[#33415E]`} aria-hidden />
      <div className="relative flex items-start gap-1 sm:gap-2">
        {Array.from({ length: MISSION_COUNT }).map((_, i) => {
          const rec = pub.missions[i];
          const size = teamSizeFor(pub.players.length, i);
          const isCurrent = !final && i === pub.missionIndex;
          const bg = rec?.result === 'success' ? 'bg-[#2E7CD6] border-[#FFFDF6]' : rec?.result === 'fail' ? 'bg-[#C23B32] border-[#FFFDF6]' : isCurrent ? 'bg-[#1B2A45] border-[#F5B02E] anim-turn-glow' : 'bg-[#1B2A45] border-[#33415E]';
          return (
            <div key={i} className="flex-1 flex flex-col items-center">
              <div data-testid={slotTestId ?? 'mission-slot'} data-result={rec?.result ?? 'pending'} data-size={size}
                className={`relative ${compact ? 'w-10 h-10 [@media(max-height:700px)]:w-7 [@media(max-height:700px)]:h-7' : 'w-12 h-12 lg:w-14 lg:h-14 [@media(max-height:700px)]:w-10 [@media(max-height:700px)]:h-10'} rounded-full border-[3px] flex items-center justify-center ${bg}`}>
                <span className="disp font-extrabold text-lg lg:text-xl leading-none text-white flex items-center justify-center">{rec?.result === 'success' ? <IcoStar size={compact ? 18 : 22} className="text-white" /> : rec?.result === 'fail' ? <IcoBurst size={compact ? 18 : 22} /> : `${i + 1}`}</span>
                {failsNeeded(pub.players.length, i) === 2 && <span className="absolute -top-1.5 -right-1.5 bg-[#C23B32] text-white text-[10px] font-extrabold rounded-full px-1.5 py-0.5 leading-none">×2</span>}
              </div>
              <span className="flex items-center gap-0.5 font-bold text-[11px] lg:text-xs text-[#A8B8D0] leading-none mt-1.5 [@media(max-height:700px)]:mt-1"><IcoPerson size={11} /> {size}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Gold pick banner (design 05): "Chọn N người đi nhiệm vụ" + picked
 *  avatars (dashed empty slots). Shared by the phone propose panel
 *  and the laptop propose screen. */
function PickBanner({ d, pub, teamPick, teamSize }: { d: any; pub: Pub; teamPick: string[]; teamSize: number }) {
  return (
    <div className="rounded-2xl border-2 border-[#F5B02E] bg-[#F5B02E]/10 px-3 py-1.5 [@media(max-height:700px)]:py-0.5 flex items-center gap-2" data-testid="pick-banner">
      <span className="flex-none"><IcoCrown size={20} /></span>
      <span className="disp font-extrabold text-[15px] [@media(max-height:700px)]:text-sm text-[#FFFDF6] flex-1 leading-tight">{d.pickBanner(teamSize)}</span>
      <span className="flex items-center gap-1.5 flex-none">
        {teamPick.map(id => {
          const pp = pub.players.find(x => x.id === id);
          return pp ? (
            <span key={id} className="w-8 h-8 [@media(max-height:700px)]:w-6 [@media(max-height:700px)]:h-6 rounded-full overflow-hidden ring-2 ring-[#F5B02E] bg-[#1B2A45] flex items-center justify-center">
              <PlayerAvatar avatarId={pp.avatar} size={28} fallback={<MouseAvatar seed={id} size={28} state="awake" />} />
            </span>
          ) : null;
        })}
        {Array.from({ length: Math.max(0, teamSize - teamPick.length) }).map((_, i) => (
          <span key={`empty-${i}`} className="w-8 h-8 [@media(max-height:700px)]:w-6 [@media(max-height:700px)]:h-6 rounded-full border-2 border-dashed border-[#F5B02E]/60" />
        ))}
      </span>
    </div>
  );
}

/** Mission card picker (2026-12-02 design): big cards, pick first
 *  (thick gold border), then confirm pinned at the bottom. The Fail
 *  card stays visible for Resistance but dimmed with a padlock badge
 *  — lock effect, no words. Waiting states show the team row with a
 *  tick on whoever already played. Shared by the phone mission
 *  screen and the laptop sheet. */
function MissionPanelBody({ d, pub, myMissionStage, inTeam, iPlayed, pickedCard, setPickedCard, myRole, needsTwoFails, migrating, onPlay, avatarNode, playerName }: {
  d: any; pub: Pub; myMissionStage: boolean; inTeam: boolean; iPlayed: boolean;
  pickedCard: 'success' | 'fail' | null; setPickedCard: (c: 'success' | 'fail') => void;
  myRole: 'resistance' | 'spy' | null; needsTwoFails: boolean; migrating: boolean;
  onPlay: (card: 'success' | 'fail') => void;
  avatarNode: (id: string, size: number) => React.ReactNode;
  playerName: (id?: string | null) => string;
}) {
  const teamProgress = (
    <>
      <div className="flex items-start justify-center gap-3 mt-3">
        {(pub.proposedTeam ?? []).map(id => {
          const played = !!pub.missionPlayedIds?.includes(id);
          return (
            <span key={id} className="flex flex-col items-center gap-1 min-w-0">
              <span className={`relative w-12 h-12 rounded-full overflow-hidden bg-[#1B2A45] flex items-center justify-center ${played ? 'ring-[3px] ring-[#34D399]' : 'ring-2 ring-[#33415E] opacity-50 grayscale'}`}>
                {avatarNode(id, 44)}
                {played && <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#2E7D5B] border-2 border-white flex items-center justify-center"><IcoCheck size={11} className="text-white" /></span>}
              </span>
              <span className="font-extrabold text-xs text-[#FFFDF6] max-w-[72px] truncate">{playerName(id)}</span>
            </span>
          );
        })}
      </div>
      <p className={`font-bold text-sm text-center mt-3 flex items-center justify-center gap-1.5 ${iPlayed ? 'text-[#FFFDF6]' : TXT_MUTED}`}>
        {iPlayed && <IcoCheck size={15} className="text-[#34D399]" />}
        {d.waitingMission(pub.missionPlaysCast, pub.proposedTeam?.length ?? 0)}
      </p>
    </>
  );
  return (
    <>
      <div className="disp font-extrabold text-xl text-center leading-tight mt-3">{myMissionStage ? d.pickCard : d.doMission}</div>
      {needsTwoFails && <p className="font-extrabold text-xs text-[#F5B02E] text-center mt-1">{d.missionNeedsTwoFails}</p>}
      {inTeam && !iPlayed ? (
        <>
          <div className="flex gap-3 justify-center mt-4">
            <button data-testid="mission-success" data-selected={pickedCard === 'success' ? '1' : '0'} disabled={migrating}
              className={`relative w-[138px] h-[194px] sm:w-[150px] sm:h-[210px] lg:w-[168px] lg:h-[236px] rounded-[20px] border-4 flex flex-col items-center justify-center push ${pickedCard === 'success' ? 'border-[#F5B02E] bg-[#2E7CD6]' : 'border-[#FFFDF6] bg-[#2E7CD6]'}`}
              onClick={() => setPickedCard('success')}>
              <IcoStar size={52} className="text-white" />
              <span className="disp font-extrabold text-white text-base mt-2">{d.successCard}</span>
            </button>
            <button data-testid="mission-fail" data-selected={pickedCard === 'fail' ? '1' : '0'} disabled={migrating || myRole !== 'spy'}
              title={myRole !== 'spy' ? (pub.config.mode === 'avalon' ? d.mustSuccessAvalon : d.mustSuccess) : undefined}
              className={`relative w-[138px] h-[194px] sm:w-[150px] sm:h-[210px] lg:w-[168px] lg:h-[236px] rounded-[20px] border-4 flex flex-col items-center justify-center push ${pickedCard === 'fail' ? 'border-[#F5B02E] bg-[#C23B32]' : myRole === 'spy' ? 'border-[#FFFDF6] bg-[#C23B32]' : 'border-[#5B6B85] bg-[#5A2430]'}`}
              onClick={() => setPickedCard('fail')}>
              <span className={myRole !== 'spy' ? 'opacity-45' : ''}><IcoBurst size={52} /></span>
              <span className={`disp font-extrabold text-base mt-2 ${myRole !== 'spy' ? 'text-white/50' : 'text-white'}`}>{d.failCard}</span>
              {myRole !== 'spy' && (
                <span className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#1B2A45] border-2 border-[#5B6B85] flex items-center justify-center"><IcoLock size={16} className="text-[#A8B8D0]" /></span>
              )}
            </button>
          </div>
          <button data-testid="mission-confirm" disabled={!pickedCard || migrating}
            className={`${BTN} w-full mt-auto !py-3.5 !text-lg ${pickedCard === 'fail' ? 'bg-[#C23B32] text-white' : pickedCard === 'success' ? 'bg-[#2E7CD6] text-white' : 'bg-[#1B2A45] border-2 border-[#33415E] text-[#A8B8D0]'}`}
            onClick={() => { if (pickedCard) onPlay(pickedCard); }}>
            {!pickedCard ? d.chooseFirst : pickedCard === 'fail' ? d.playFailCard : d.playSuccessCard}
          </button>
        </>
      ) : (
        <div className="flex-1 flex flex-col justify-center">{teamProgress}</div>
      )}
    </>
  );
}

/** Stage header (2026-12-02 design): big title + one short sub-line
 *  on the left, the countdown pill on the right. Shared by the
 *  pick / vote / mission stage screens. */
function StageHeader({ title, sub, endsAt }: { title: string; sub: string; endsAt: number | null | undefined }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="disp font-extrabold text-2xl [@media(max-height:700px)]:text-xl text-[#FFFDF6] leading-none">{title}</h2>
        <p className="font-bold text-[#A8B8D0] text-sm [@media(max-height:700px)]:text-xs mt-1 [@media(max-height:700px)]:mt-0.5">{sub}</p>
      </div>
      <TimerPill endsAt={endsAt} />
    </div>
  );
}

/** Consecutive-rejection track: label + 5 dots + n/5, centered.
 *  The warning line appears at 3+ (real danger state). */
function RejectRow({ d, pub, dotTestId = 'reject-dot' }: { d: any; pub: Pub; dotTestId?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 mt-1.5 flex-wrap">
      <span className={`font-bold text-xs ${TXT_MUTED}`}>{d.rejectTrack}</span>
      <span className="flex gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} data-testid={dotTestId} data-filled={i < pub.rejectCount ? '1' : '0'}
            className={`w-3.5 h-3.5 rounded-full border-2 ${i < pub.rejectCount ? 'bg-[#C23B32] border-[#C23B32]' : 'bg-transparent border-[#33415E]'}`} />
        ))}
      </span>
      <span className="font-extrabold text-xs text-[#FFFDF6]">{pub.rejectCount}/5</span>
      {pub.rejectCount >= 3 && <span className="font-extrabold text-xs text-[#F87171]">{pub.config.mode === 'avalon' ? d.rejectWarningAvalon(pub.rejectCount) : d.rejectWarning(pub.rejectCount)}</span>}
    </div>
  );
}

/** Laptop stage sheet (2026-12-02 design): the focused stage sits in
 *  a gold-bordered 520px sheet over the dimmed table, so the board
 *  context (track, players) stays visible behind it. Phone uses the
 *  same content full-screen instead (see StageScreen). */
function StageSheet({ testId, children }: { testId: string; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-stretch justify-center" data-testid={testId} role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-[#060D1A]/70" aria-hidden />
      <div className="relative w-full max-w-[520px] my-3 mx-3 rounded-[28px] border-[3px] border-[#F5B02E] bg-[#0E1A2E] px-4 py-3 flex flex-col min-h-0 overflow-y-auto shadow-[0_10px_40px_rgba(0,0,0,0.55)]">
        {children}
      </div>
    </div>
  );
}

/** Phone stage screen: same content as the laptop sheet, full-bleed
 *  in place of the table, confirm pinned to the bottom. */
function StageScreen({ testId, children }: { testId: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-[calc(100dvh-124px)]" data-testid={testId}>
      {children}
    </div>
  );
}

/** My role pill — the single role reminder (2026-12-02 design drops
 *  the big role card). Spies see their fellow names right in the
 *  pill. Phone: bottom bar. Laptop: chat rail header. Keeps the
 *  role-card testid the probes read. */
function RolePill({ d, myRole, fellowNames, character }: { d: any; myRole: 'resistance' | 'spy'; fellowNames: string[]; character?: Character | null }) {
  const spy = myRole === 'spy';
  return (
    <span data-testid="role-card" data-role={myRole} data-character={character ?? ''}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-extrabold border-2 ${spy ? 'bg-[#7F1D1D] border-[#C23B32] text-white' : 'bg-[#1B2A45] border-[#2E7CD6] text-[#7DB4F5]'}`}>
      {character ? <CharacterIcon character={character} size={16} /> : spy ? <IcoEye size={16} /> : <IcoTorch size={16} />}
      <span>{character ? charName(d, character) : spy ? d.spy : d.resistance}{spy && fellowNames.length ? ` · ${fellowNames.join(', ')}` : ''}</span>
    </span>
  );
}

/** Leader propose stage (2026-12-02 design TR-Pick): header, track,
 *  gold banner, vertical pick rows with tick circles, confirm +
 *  count pinned at the bottom. Rows compact at 8+ players so a
 *  10-player list fits one viewport. */
function ProposeStage({ d, pub, teamPick, teamSize, myId, onTogglePick, onConfirm, migrating, slotTestId }: {
  d: any; pub: Pub; teamPick: string[]; teamSize: number; myId: string;
  onTogglePick: (id: string) => void; onConfirm: () => void; migrating: boolean;
  slotTestId?: string;
}) {
  const compact = pub.players.length >= 8;
  return (
    <>
      <StageHeader title={d.pickTeam} sub={d.leaderTeamLine(teamSize)} endsAt={pub.turnEndsAt} />
      <MissionTrack pub={pub} compact slotTestId={slotTestId} />
      <div className="mt-2 [@media(max-height:700px)]:mt-1.5"><PickBanner d={d} pub={pub} teamPick={teamPick} teamSize={teamSize} /></div>
      <div className="flex flex-col gap-1 mt-2 [@media(max-height:700px)]:gap-0.5 [@media(max-height:700px)]:mt-1.5">
        {pub.players.map(p => {
          const picked = teamPick.includes(p.id);
          return (
            <button key={p.id} type="button" data-testid="pick-row" data-player-id={p.id} data-picked={picked ? '1' : '0'}
              onClick={() => onTogglePick(p.id)}
              className={`w-full flex items-center gap-3 rounded-2xl border-2 px-3 ${compact ? 'py-0.5 [@media(max-height:700px)]:py-0' : 'py-1 [@media(max-height:700px)]:py-0.5'} text-left ${picked ? 'bg-[#F5B02E]/15 border-[#F5B02E]' : 'bg-[#1B2A45] border-[#33415E]'}`}>
              <span className={`flex-none ${compact ? 'w-7 h-7 [@media(max-height:700px)]:-my-[3px]' : 'w-9 h-9 [@media(max-height:700px)]:-my-[4px]'} rounded-full overflow-hidden bg-[#0E1A2E] flex items-center justify-center`}>
                <PlayerAvatar avatarId={p.avatar} size={compact ? 28 : 32} fallback={<MouseAvatar seed={p.id} size={compact ? 28 : 32} state="awake" />} />
              </span>
              <span className="flex-1 min-w-0 font-extrabold text-[15px] [@media(max-height:700px)]:text-sm text-[#FFFDF6] truncate">{p.name}{p.id === myId ? ` (${d.you})` : ''}</span>
              <span className={`flex-none w-7 h-7 [@media(max-height:700px)]:w-6 [@media(max-height:700px)]:h-6 rounded-full border-[3px] flex items-center justify-center ${picked ? 'bg-[#2E7CD6] border-white' : 'border-[#33415E]'}`}>
                {picked && <IcoCheck size={15} className="text-white" />}
              </span>
            </button>
          );
        })}
      </div>
      <button data-testid="confirm-team" disabled={teamPick.length !== teamSize || migrating}
        className={`${BTN} btn-amber w-full mt-auto !py-3.5 [@media(max-height:700px)]:!py-2 !text-lg`}
        onClick={onConfirm}>{d.confirmTeam}</button>
      <p className={`font-bold text-sm [@media(max-height:700px)]:text-xs text-center mt-1.5 [@media(max-height:700px)]:mt-0.5 ${teamPick.length === teamSize ? 'text-[#F5B02E]' : TXT_MUTED}`}>{d.pickedCount(teamPick.length, teamSize)}</p>
    </>
  );
}

/** Vote stage (2026-12-02 design TR-Vote): proposer-named header,
 *  track, team card (avatar + name per member), two big vote cards,
 *  voter strip (voted = colour + green ring, waiting = greyed),
 *  cast count, rejection track. */
function VoteStage({ d, pub, leaderName, iVoted, migrating, onVote, avatarNode, playerName, slotTestId, dotTestId }: {
  d: any; pub: Pub; leaderName: string; iVoted: boolean; migrating: boolean;
  onVote: (choice: 'approve' | 'reject') => void;
  avatarNode: (id: string, size: number) => React.ReactNode;
  playerName: (id?: string | null) => string;
  slotTestId?: string; dotTestId?: string;
}) {
  const connected = pub.players.filter(p => p.connected).length;
  return (
    <>
      <StageHeader title={d.voteTitle} sub={d.voteProposer(leaderName)} endsAt={pub.turnEndsAt} />
      <MissionTrack pub={pub} compact slotTestId={slotTestId} />
      <div className="mt-3 rounded-[20px] border-2 border-[#2E7CD6] bg-[#2E7CD6]/10 px-3 py-3" data-testid="vote-team-card">
        <div className="flex items-start justify-center gap-3 flex-wrap">
          {(pub.proposedTeam ?? []).map(id => (
            <span key={id} className="flex flex-col items-center gap-1 min-w-0">
              <span className="w-14 h-14 rounded-full overflow-hidden ring-[3px] ring-[#2E7CD6] bg-[#1B2A45] flex items-center justify-center">{avatarNode(id, 52)}</span>
              <span className="font-extrabold text-sm text-[#FFFDF6] max-w-[80px] text-center leading-tight break-words">{playerName(id)}</span>
            </span>
          ))}
        </div>
      </div>
      {!iVoted ? (
        <div className="flex gap-3 mt-3">
          <button data-testid="vote-approve" disabled={migrating} className="flex-1 h-[132px] lg:h-[150px] rounded-[20px] border-[3px] border-[#2B2016] bg-[#2E7D5B] text-white flex flex-col items-center justify-center gap-1.5 push"
            onClick={() => onVote('approve')}>
            <span className="w-14 h-14 rounded-full border-[3px] border-white flex items-center justify-center"><IcoCheck size={30} className="text-white" /></span>
            <span className="disp font-extrabold text-xl leading-none">{d.approve}</span>
          </button>
          <button data-testid="vote-reject" disabled={migrating} className="flex-1 h-[132px] lg:h-[150px] rounded-[20px] border-[3px] border-[#2B2016] bg-[#C23B32] text-white flex flex-col items-center justify-center gap-1.5 push"
            onClick={() => onVote('reject')}>
            <span className="w-14 h-14 rounded-full border-[3px] border-white flex items-center justify-center"><IcoCross size={30} className="text-white" /></span>
            <span className="disp font-extrabold text-xl leading-none">{d.reject}</span>
          </button>
        </div>
      ) : (
        <p className="font-extrabold text-base text-center mt-4 flex items-center justify-center gap-1.5 text-[#FFFDF6]">
          <IcoCheck size={17} className="text-[#34D399]" /> {d.waitingVotes(pub.votesCast, connected)}
        </p>
      )}
      <div className="flex items-center justify-center gap-1.5 mt-3 flex-wrap">
        {pub.players.map(p => {
          const voted = !!pub.votedIds?.includes(p.id);
          return (
            <span key={p.id} data-testid="voter-dot" data-player-id={p.id} data-voted={voted ? '1' : '0'}
              className={`w-9 h-9 rounded-full overflow-hidden bg-[#1B2A45] flex items-center justify-center ${voted ? 'ring-[3px] ring-[#34D399]' : 'ring-2 ring-[#33415E] opacity-40 grayscale'}`}>
              {avatarNode(p.id, 34)}
            </span>
          );
        })}
      </div>
      <p className={`font-bold text-sm text-center mt-2 ${TXT_MUTED}`}>{iVoted ? d.voteFlipNote : `${d.waitingVotes(pub.votesCast, connected)} · ${d.voteFlipNote}`}</p>
      <div className="mt-auto"><RejectRow d={d} pub={pub} dotTestId={dotTestId} /></div>
    </>
  );
}

/** Mission stage (2026-12-02 design TR-Mission): header, track, the
 *  card picker with the confirm pinned at the bottom. */
function MissionStage({ d, pub, myMissionStage, inTeam, iPlayed, pickedCard, setPickedCard, myRole, needsTwoFails, migrating, onPlay, avatarNode, playerName, slotTestId }: {
  d: any; pub: Pub; myMissionStage: boolean; inTeam: boolean; iPlayed: boolean;
  pickedCard: 'success' | 'fail' | null; setPickedCard: (c: 'success' | 'fail') => void;
  myRole: 'resistance' | 'spy' | null; needsTwoFails: boolean; migrating: boolean;
  onPlay: (card: 'success' | 'fail') => void;
  avatarNode: (id: string, size: number) => React.ReactNode;
  playerName: (id?: string | null) => string;
  slotTestId?: string;
}) {
  return (
    <>
      <StageHeader title={d.mission(pub.missionIndex + 1)} sub={inTeam ? d.onTeamLine : d.notOnMission} endsAt={pub.turnEndsAt} />
      <MissionTrack pub={pub} compact slotTestId={slotTestId} />
      <MissionPanelBody d={d} pub={pub} myMissionStage={myMissionStage} inTeam={inTeam} iPlayed={iPlayed} pickedCard={pickedCard} setPickedCard={setPickedCard} myRole={myRole} needsTwoFails={needsTwoFails} migrating={migrating} onPlay={onPlay} avatarNode={avatarNode} playerName={playerName} />
    </>
  );
}

/** Hero art.
 *  Landing (no playerCount): the design's fan of 5 illustrated cards
 *  (star / burst / torch / eye / tick) over a night skyline.
 *  Lobby/results (playerCount given): the circular mission track with
 *  the REAL team sizes for that player count (TEAM_SIZES) + a ×2 badge
 *  where the mission needs 2 Fail cards — never a generic "2–5". */
function HeroMissions({ d, playerCount }: { d: any; playerCount?: number }) {
  if (playerCount !== undefined && TEAM_SIZES[playerCount]) {
    const sizes = TEAM_SIZES[playerCount];
    return (
      <div className="flex flex-col items-center mt-3 lg:mt-5">
        <div className="relative flex items-start gap-1.5 lg:gap-2">
          <div className="absolute left-6 right-6 top-[22px] lg:top-[28px] h-[3px] bg-[#33415E]" aria-hidden />
          {sizes.map((sz, i) => (
            <div key={i} className="relative flex flex-col items-center">
              <span className="relative w-11 h-11 lg:w-14 lg:h-14 rounded-full border-[3px] border-[#33415E] bg-[#1B2A45] flex items-center justify-center">
                <span className="disp font-extrabold text-[#FFFDF6] text-lg lg:text-xl leading-none">{i + 1}</span>
                {failsNeeded(playerCount, i) === 2 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[#C23B32] text-white text-[10px] font-extrabold rounded-full px-1.5 py-0.5 leading-none">×2</span>
                )}
              </span>
              <span className="flex items-center gap-0.5 font-bold text-[#A8B8D0] text-xs leading-none mt-1.5"><IcoPerson size={11} /> {sz}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-3 mt-4 lg:mt-5">
          <span className="w-[64px] h-[90px] lg:w-[84px] lg:h-[118px] rounded-xl border-[3px] border-[#FFFDF6] bg-[#2E7CD6] flex flex-col items-center justify-center rotate-[-6deg]">
            <IcoStar size={30} className="text-white" />
            <span className="disp font-extrabold text-white text-[11px] lg:text-xs mt-1 text-center leading-tight px-1">{d.successCard}</span>
          </span>
          <span className="w-[64px] h-[90px] lg:w-[84px] lg:h-[118px] rounded-xl border-[3px] border-[#FFFDF6] bg-[#C23B32] flex flex-col items-center justify-center rotate-[6deg]">
            <IcoBurst size={30} />
            <span className="disp font-extrabold text-white text-[11px] lg:text-xs mt-1 text-center leading-tight px-1">{d.failCard}</span>
          </span>
        </div>
      </div>
    );
  }
  const fan = [
    { key: 'star', bg: 'bg-[#2E7CD6]', rot: '-rotate-[13deg]', art: <IcoStar size={30} className="text-white" />, label: d.successCard },
    { key: 'burst', bg: 'bg-[#C23B32]', rot: '-rotate-[6deg]', art: <IcoBurst size={30} />, label: d.failCard },
    { key: 'torch', bg: 'bg-[#2E7CD6]', rot: 'rotate-0', art: <IcoTorch size={32} />, label: '' },
    { key: 'eye', bg: 'bg-[#C23B32]', rot: 'rotate-[6deg]', art: <IcoEye size={32} />, label: '' },
    { key: 'tick', bg: 'bg-[#2E7D5B]', rot: 'rotate-[13deg]', art: <span className="w-9 h-9 rounded-full border-[3px] border-white flex items-center justify-center"><IcoCheck size={20} className="text-white" /></span>, label: '' },
  ];
  return (
    <div className="flex flex-col items-center mt-3 lg:mt-5 overflow-hidden">
      <div className="flex items-end justify-center -space-x-1.5 px-2">
        {fan.map(c => (
          <span key={c.key} className={`relative w-[56px] h-[80px] sm:w-[64px] sm:h-[90px] lg:w-[92px] lg:h-[130px] [@media(max-height:700px)]:w-[42px] [@media(max-height:700px)]:h-[60px] rounded-xl border-[3px] border-[#FFFDF6] ${c.bg} flex flex-col items-center justify-center ${c.rot} shadow-[0_4px_0_rgba(0,0,0,0.35)]`}>
            {c.art}
            {c.label && <span className="disp font-extrabold text-white text-[8px] lg:text-[11px] whitespace-nowrap mt-1 text-center leading-none px-0.5">{c.label}</span>}
          </span>
        ))}
      </div>
      <Skyline className="w-full max-w-[420px] lg:max-w-[520px] h-[44px] lg:h-[64px] [@media(max-height:700px)]:h-[16px] -mt-1" />
    </div>
  );
}

/** Full-screen role reveal (2026-12-02 design TR-Role): header at the
 *  top, a wide secret card with a big faction watermark (no rules
 *  text on the card), the night-info slot under it, button pinned at
 *  the bottom. Client-local only — dismissing it just hides it here.
 *  AVALON ANCHOR: the card's name slot + the info slot under the card
 *  are where special-role names (Merlin…) and per-role night info
 *  (Merlin sees Evils, Percival sees the pair) plug in — keep the
 *  role-reveal / role-reveal-fellows / role-reveal-split testids. */
function RoleRevealOverlay({ role, d, avatar, fellowSpies, roleSplit, onSeen, character, seenEvil, percivalPair }: {
  role: 'resistance' | 'spy'; d: any; avatar: React.ReactNode;
  fellowSpies: { id: string; name: string; avatar: React.ReactNode }[];
  roleSplit: [number, number] | null;
  onSeen: () => void;
  character?: Character | null;
  seenEvil?: { id: string; name: string; avatar: React.ReactNode }[];
  percivalPair?: { id: string; name: string; avatar: React.ReactNode }[];
}) {
  const spy = role === 'spy';
  const avalon = !!character;
  const nightFaces = (faces: { id: string; name: string; avatar: React.ReactNode }[], ring: string, badge?: React.ReactNode) => (
    <div className="flex gap-4 mt-2 flex-wrap justify-center">
      {faces.map(f => (
        <span key={f.id} className="flex flex-col items-center gap-1" data-testid="night-face" data-player-id={f.id}>
          <span className={`relative w-14 h-14 rounded-full overflow-hidden ring-[3px] ${ring} bg-[#1B2A45] flex items-center justify-center`}>
            {f.avatar}
            {badge && <span className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#F5B02E] border-2 border-[#2B2016] text-[#2B2016] disp font-extrabold text-[11px] flex items-center justify-center">{badge}</span>}
          </span>
          <span className="font-extrabold text-[#FFFDF6] text-sm">{f.name}</span>
        </span>
      ))}
    </div>
  );
  return (
    <div className="fixed inset-0 z-[60] bg-[#0E1A2E] overflow-auto lg:overflow-hidden" data-testid="role-reveal" data-character={character ?? ''} role="dialog" aria-modal="true">
      <div className="min-h-full lg:h-full flex flex-col lg:grid lg:grid-cols-[1fr_520px] lg:grid-rows-1">
        <LaptopHeroPanel eyebrow={avalon ? (spy ? d.evilSide : d.goodSide).toUpperCase() : spy ? d.spyHeroEyebrow : d.roleHeroEyebrow}
          title={avalon ? charName(d, character) : spy ? d.spyHeroTitle : d.roleHeroTitle}
          sub={avalon ? charHeroSub(d, character) : spy ? d.spyHeroSub : d.roleHeroSub} />
        <div className="w-full max-w-md lg:max-w-none mx-auto lg:mx-0 flex-1 lg:flex-none flex flex-col px-4 py-5 lg:py-4 lg:px-6 lg:border-l lg:border-[#33415E] lg:overflow-y-auto">
          <h2 className="disp text-[#FFFDF6] font-extrabold text-2xl leading-tight">{d.roleSecret}</h2>
          <p className="font-bold text-[#A8B8D0] text-sm mt-0.5">{d.roleSecretSub}</p>
          <div className="flex-1 flex flex-col items-center justify-center py-4">
            <div className="relative w-full max-w-[360px] rounded-[28px] border-4 border-white px-4 pt-5 pb-6 flex flex-col items-center overflow-hidden"
              style={{ background: spy ? 'linear-gradient(165deg, #C23B32, #7F1D1D)' : 'linear-gradient(165deg, #2E7CD6, #1B3A6B)' }}>
              <span className="absolute -right-4 top-1/2 -translate-y-1/2 opacity-[0.16] pointer-events-none text-white" aria-hidden>
                {avalon ? <CharacterIcon character={character} size={150} /> : spy ? <IcoEye size={150} /> : <IcoTorch size={150} />}
              </span>
              <p className="disp relative font-extrabold text-white/90 tracking-[0.2em] text-xs">{avalon ? (spy ? d.evilSide : d.goodSide) : d.roleSecretCard}</p>
              <div className="relative mt-3 w-[104px] h-[104px] rounded-full bg-white flex items-center justify-center overflow-hidden">{avatar}</div>
              <p className="disp relative text-white font-extrabold text-4xl mt-3 text-center leading-none flex items-center gap-2">
                {avalon ? <CharacterIcon character={character} size={32} /> : spy ? <IcoEye size={32} /> : <IcoTorch size={32} />} {avalon ? charName(d, character) : spy ? d.spy : d.resistance}
              </p>
            </div>
            {avalon && character === 'merlin' ? (
              <div className="mt-5 flex flex-col items-center" data-testid="role-reveal-fellows">
                <p className="font-extrabold text-[#A8B8D0] text-sm">{d.nightMerlinSees}</p>
                {nightFaces(seenEvil ?? [], 'ring-[#C23B32]')}
              </div>
            ) : avalon && character === 'percival' ? (
              <div className="mt-5 flex flex-col items-center" data-testid="role-reveal-fellows">
                <p className="font-extrabold text-[#A8B8D0] text-sm">{d.nightPercivalSees}</p>
                {nightFaces(percivalPair ?? [], 'ring-[#F5B02E]', '?')}
              </div>
            ) : avalon && character === 'oberon' ? (
              <div className="mt-5 flex flex-col items-center" data-testid="role-reveal-fellows">
                <span className="text-[#F87171]"><IcoMaskClosed size={30} /></span>
                <p className="font-bold text-[#A8B8D0] text-sm text-center mt-1.5 max-w-[280px]">{d.nightOberonAlone}</p>
              </div>
            ) : avalon && character === 'servant' && roleSplit ? (
              <div className="mt-5 flex flex-col items-center" data-testid="role-reveal-split" aria-label={d.roleSplitAvalon(roleSplit[0], roleSplit[1])}>
                <span className="flex items-center gap-3">
                  <span className="flex gap-1">{Array.from({ length: roleSplit[0] }).map((_, i) => <IcoShield key={i} size={18} className="text-[#7DB4F5]" />)}</span>
                  <span className="flex gap-1">{Array.from({ length: roleSplit[1] }).map((_, i) => <IcoDagger key={i} size={18} className="text-[#F87171]" />)}</span>
                </span>
                <p className="font-bold text-[#A8B8D0] text-sm text-center mt-1.5">{d.nightServant}</p>
              </div>
            ) : spy ? (
              <div className="mt-5 flex flex-col items-center" data-testid="role-reveal-fellows">
                <p className="font-extrabold text-[#A8B8D0] text-sm">{avalon ? d.nightEvilSees : d.fellowSpiesTitle}</p>
                {fellowSpies.length ? nightFaces(fellowSpies, 'ring-[#C23B32]') : (
                  <p className="font-bold text-[#A8B8D0] text-sm text-center mt-2 max-w-[280px]">{d.noFellowSpies}</p>
                )}
              </div>
            ) : roleSplit ? (
              <div className="mt-5 flex items-center gap-3" data-testid="role-reveal-split" aria-label={d.roleSplit(roleSplit[0], roleSplit[1])}>
                <span className="flex gap-1">{Array.from({ length: roleSplit[0] }).map((_, i) => <IcoTorch key={i} size={18} />)}</span>
                <span className="flex gap-1">{Array.from({ length: roleSplit[1] }).map((_, i) => <IcoEye key={i} size={18} />)}</span>
              </div>
            ) : null}
          </div>
          <button className={`${BTN} btn-amber w-full max-w-[360px] lg:max-w-[440px] mx-auto !py-4 !text-lg`} onClick={onSeen}>{d.roleSeenBtn}</button>
        </div>
      </div>
    </div>
  );
}

/** Avalon assassination stage: the Assassin has stepped forward and
 *  must name Merlin. The grid lists EVERY player except the Assassin
 *  (a Good-only grid would leak Oberon by elimination). Evil taps
 *  leave anonymous suggestion marks (dagger badges, Evil eyes only);
 *  the Assassin taps a target then confirms. Good watches. */
function AssassinationStage({ d, pub, myId, myRole, assassinId, marks, myMark, pick, setPick, migrating, onMark, onShoot, avatarNode, playerName, slotTestId }: {
  d: any; pub: Pub; myId: string; myRole: 'resistance' | 'spy' | null;
  assassinId: string | null; marks: Record<string, number>; myMark: string | null;
  pick: string | null; setPick: (id: string | null) => void; migrating: boolean;
  onMark: (id: string) => void; onShoot: (id: string) => void;
  avatarNode: (id: string, size: number) => React.ReactNode;
  playerName: (id?: string | null) => string;
  slotTestId?: string;
}) {
  const iAmAssassin = assassinId === myId;
  const iAmEvil = myRole === 'spy';
  const sub = iAmAssassin ? d.assassinatePick : iAmEvil ? d.markHint : d.assassinChoosing(playerName(assassinId));
  const targets = pub.players.filter(p => p.id !== assassinId);
  return (
    <>
      <StageHeader title={d.assassinateTitle} sub={sub} endsAt={pub.turnEndsAt} />
      <MissionTrack pub={pub} final slotTestId={slotTestId} />
      <div className="flex items-center justify-center gap-2 mt-1">
        <span className="relative w-11 h-11 rounded-full overflow-hidden ring-[3px] ring-[#C23B32] bg-[#1B2A45] flex items-center justify-center">{avatarNode(assassinId ?? '', 40)}</span>
        <span className="text-[#F87171]"><IcoDagger size={22} /></span>
        <span className="font-extrabold text-[#FFFDF6]">{playerName(assassinId)}{iAmAssassin ? ` (${d.you})` : ''}</span>
      </div>
      <div className="grid grid-cols-3 sm:max-lg:grid-cols-5 gap-2 mt-3" data-testid="assassinate-grid">
        {targets.map(p => {
          const markCount = marks[p.id] ?? 0;
          const selected = iAmAssassin ? pick === p.id : myMark === p.id;
          const clickable = !migrating && (iAmAssassin || iAmEvil);
          return (
            <button key={p.id} type="button" data-testid="assassinate-target" data-player-id={p.id} data-marked={markCount > 0 ? '1' : '0'} data-selected={selected ? '1' : '0'}
              disabled={!clickable}
              onClick={() => { if (iAmAssassin) setPick(pick === p.id ? null : p.id); else if (iAmEvil) onMark(p.id); }}
              className={`relative rounded-2xl px-1 py-2 border-2 transition flex flex-col items-center ${selected ? 'bg-[#C23B32]/25 border-[#C23B32] ring-2 ring-[#C23B32]' : 'bg-[#1B2A45] border-[#33415E]'} ${clickable ? 'push' : ''} ${!p.connected ? 'opacity-60' : ''}`}>
              <span className="relative flex-none">
                <span className={`block rounded-full overflow-hidden ${selected ? 'ring-[3px] ring-[#C23B32]' : 'ring-2 ring-[#33415E]'}`}>{avatarNode(p.id, 48)}</span>
                {markCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 z-10 inline-flex items-center gap-0.5 rounded-full bg-[#C23B32] border-2 border-white px-1.5 py-0.5 text-white" data-testid="assassinate-mark" data-count={markCount}>
                    <IcoDagger size={11} />{markCount > 1 && <span className="disp font-extrabold text-[11px] leading-none">{markCount}</span>}
                  </span>
                )}
              </span>
              <span className={`block font-extrabold text-[13px] leading-tight truncate w-full text-center mt-1.5 ${TXT}`}>{p.name}{p.id === myId ? ` (${d.you})` : ''}</span>
            </button>
          );
        })}
      </div>
      {iAmAssassin ? (
        <button data-testid="assassinate-confirm" disabled={!pick || migrating}
          className={`${BTN} w-full mt-auto !py-3.5 !text-lg ${pick ? 'bg-[#C23B32] text-white' : 'bg-[#1B2A45] border-2 border-[#33415E] text-[#A8B8D0]'}`}
          onClick={() => { if (pick) onShoot(pick); }}>
          <span className="inline-flex items-center gap-2"><IcoDagger size={20} /> {pick ? `${d.assassinateConfirm} ${playerName(pick)}` : d.assassinateConfirm}</span>
        </button>
      ) : iAmEvil ? (
        <p className={`font-bold text-sm text-center mt-auto pt-3 ${TXT_MUTED}`}>{d.assassinChoosing(playerName(assassinId))}</p>
      ) : (
        <span className="mt-auto" />
      )}
    </>
  );
}

/** Vote flip reveal (2026-12-02 design TR-VoteReveal): full-screen,
 *  client-local. Vote cards flip in one by one (staggered
 *  .anim-card-flip); each avatar wears a ring in its vote colour.
 *  Phone: header top, 4-column grid, button pinned bottom. Laptop:
 *  centred wide composition — eyebrow with the proposer, one card
 *  row, counts flanking the banner. */
function VoteRevealOverlay({ d, leaderName, team, votes, onDone }: {
  d: any; leaderName: string; team: { id: string; name: string; avatar: React.ReactNode }[];
  votes: { id: string; name: string; avatar: React.ReactNode; choice: 'approve' | 'reject' }[];
  onDone: () => void;
}) {
  const approves = votes.filter(v => v.choice === 'approve').length;
  const rejects = votes.length - approves;
  const approved = approves > rejects;
  const teamNames = team.map(p => p.name).join(', ');
  const banner = (
    <div className={`anim-award-pop rounded-2xl border-[3px] px-4 py-2.5 flex items-center justify-center gap-2 ${approved ? 'bg-[#2E7D5B]/25 border-[#2E7D5B]' : 'bg-[#C23B32]/25 border-[#C23B32]'}`} style={{ animationDelay: '550ms' }}>
      {approved ? <IcoCheck size={22} className="text-[#34D399]" /> : <IcoCross size={22} className="text-[#F87171]" />}
      <span className="disp font-extrabold text-lg text-[#FFFDF6] whitespace-nowrap">{approved ? d.teamApprovedShort : d.teamRejectedShort}</span>
    </div>
  );
  const count = (n: number, word: string, color: string) => (
    <span className="flex flex-col items-center">
      <span className={`anim-num-bounce disp font-extrabold text-4xl [@media(max-height:700px)]:text-3xl leading-none ${color}`} style={{ animationDelay: '450ms' }}>{n}</span>
      <span className="font-extrabold text-[#A8B8D0] text-sm mt-0.5">{word}</span>
    </span>
  );
  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#0E1A2E] px-4 py-5 [@media(max-height:700px)]:py-2 overflow-auto" data-testid="vote-reveal-overlay" role="dialog" aria-modal="true">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex flex-col items-center flex-1">
        <p className="disp text-[#F5B02E] font-extrabold tracking-[0.16em] text-[11px] text-center uppercase">{d.voteEyebrow(leaderName, teamNames)}</p>
        <h2 className="disp text-[#FFFDF6] font-extrabold text-2xl lg:text-4xl text-center leading-tight mt-1">{d.votesReveal}</h2>
        <div className="flex-1 flex flex-col justify-center w-full">
        <div className="grid grid-cols-4 sm:grid-cols-5 lg:flex lg:flex-wrap lg:justify-center gap-2 lg:gap-3 w-full mt-4 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:gap-1.5" style={{ perspective: '600px' }}>
          {votes.map((v, i) => (
            <div key={v.id} className="flex flex-col items-center min-w-0 lg:w-[92px]">
              <div data-testid="vote-flip-card" data-player-id={v.id} data-vote={v.choice}
                className={`anim-card-flip w-full lg:w-[76px] aspect-[3/4] max-h-[104px] lg:max-h-[110px] [@media(max-height:700px)]:max-h-[56px] rounded-2xl border-[3px] border-white flex items-center justify-center ${v.choice === 'approve' ? 'bg-[#2E7D5B]' : 'bg-[#C23B32]'}`}
                style={{ animationDelay: `${i * 70}ms` }}>
                <span className="w-10 h-10 lg:w-11 lg:h-11 [@media(max-height:700px)]:w-8 [@media(max-height:700px)]:h-8 rounded-full border-[3px] border-white flex items-center justify-center">
                  {v.choice === 'approve' ? <IcoCheck size={22} className="text-white" /> : <IcoCross size={22} className="text-white" />}
                </span>
              </div>
              <span className={`w-10 h-10 [@media(max-height:700px)]:w-6 [@media(max-height:700px)]:h-6 rounded-full overflow-hidden bg-[#1B2A45] flex items-center justify-center mt-1.5 [@media(max-height:700px)]:mt-0.5 ${v.choice === 'approve' ? 'ring-[3px] ring-[#34D399]' : 'ring-[3px] ring-[#F87171]'}`}>{v.avatar}</span>
              <span className="font-extrabold text-[#FFFDF6] text-xs [@media(max-height:700px)]:text-[11px] text-center truncate w-full mt-0.5">{v.name}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-5 mt-4 lg:mt-5 [@media(max-height:700px)]:mt-2 w-full">
          {count(approves, d.approveWord, 'text-[#34D399]')}
          <span className="hidden lg:block w-full max-w-[320px]">{banner}</span>
          <span className="lg:hidden w-px h-10 bg-[#33415E]" aria-hidden />
          {count(rejects, d.rejectWord, 'text-[#F87171]')}
        </div>
        <div className="lg:hidden w-full max-w-[340px] mt-3 mx-auto">{banner}</div>
        </div>
        <button className={`${BTN} btn-amber w-full max-w-[340px] mt-auto !py-4 [@media(max-height:700px)]:!py-2.5 !text-lg`} onClick={onDone} data-testid="vote-reveal-continue">
          {approved ? d.doMission : d.continueBtn}
        </button>
      </div>
    </div>
  );
}

/** Mission result reveal (2026-12-02 design TR-MissionResult):
 *  mission track up top, fanned mission cards (Fail cards spread
 *  evenly so the fan never hints at who played what), a filled
 *  THẤT BẠI / THÀNH CÔNG stamp, the Fail count, the running score.
 *  Phone: full screen. Laptop: sheet over the dimmed table. */
function MissionResultOverlay({ d, pub, missionNo, fails, teamSize, failed, resWins, spyWins, isLaptop, onDone }: {
  d: any; pub: Pub; missionNo: number; fails: number; teamSize: number; failed: boolean;
  resWins: number; spyWins: number; isLaptop: boolean; onDone: () => void;
}) {
  const cards: ('success' | 'fail')[] = Array.from({ length: teamSize }, () => 'success');
  for (let k = 0; k < fails; k++) {
    const pos = Math.min(teamSize - 1, Math.round(((k + 0.5) * teamSize) / Math.max(1, fails)) - 1);
    cards[Math.max(0, pos)] = 'fail';
  }
  const body = (
    <>
      <h2 className="disp text-[#FFFDF6] font-extrabold text-2xl [@media(max-height:700px)]:text-xl leading-tight">{d.missionResult} {missionNo}</h2>
      <p className="font-bold text-[#A8B8D0] text-sm mt-0.5">{d.missionResultSub}</p>
      <MissionTrack pub={pub} compact final slotTestId="result-slot" />
      <div className="flex-1 flex flex-col items-center justify-center py-4 [@media(max-height:700px)]:py-2">
        <div className="flex items-end justify-center -space-x-1.5 px-2">
          {cards.map((c, i) => {
            const mid = (cards.length - 1) / 2;
            const rot = Math.round((i - mid) * 7);
            return (
              <span key={i} style={{ transform: `rotate(${rot}deg)` }} className="flex">
                <span data-testid="mission-result-card" data-card={c}
                  className={`anim-card-flip relative w-[76px] h-[110px] sm:w-[88px] sm:h-[128px] [@media(max-height:700px)]:w-[64px] [@media(max-height:700px)]:h-[92px] rounded-xl border-[3px] border-white flex flex-col items-center justify-center shadow-[0_4px_0_rgba(0,0,0,0.35)] ${c === 'fail' ? 'bg-[#C23B32]' : 'bg-[#2E7CD6]'}`}
                  style={{ animationDelay: `${i * 90}ms` }}>
                  {c === 'fail' ? <IcoBurst size={34} /> : <IcoStar size={34} className="text-white" />}
                  <span className="disp font-extrabold text-white text-[11px] mt-1 text-center leading-tight px-1">{c === 'fail' ? d.failCard : d.successCard}</span>
                </span>
              </span>
            );
          })}
        </div>
        <div className={`anim-award-pop mt-5 [@media(max-height:700px)]:mt-3 rounded-2xl border-[3px] px-6 py-2 [@media(max-height:700px)]:px-4 [@media(max-height:700px)]:py-1.5 -rotate-3 ${failed ? 'bg-[#3D0F14] border-[#C23B32] text-[#FF8A80]' : 'bg-[#0F2A4A] border-[#2E7CD6] text-[#7DB4F5]'}`} style={{ animationDelay: '500ms' }}>
          <span className="disp font-extrabold text-3xl [@media(max-height:700px)]:text-2xl uppercase tracking-wide">{failed ? d.missionFail : d.missionSuccess}</span>
        </div>
        <p className="font-extrabold text-[#FFFDF6] text-base mt-4 [@media(max-height:700px)]:mt-2">{d.failCardsCount(fails)}</p>
      </div>
      <p className="font-extrabold text-base flex items-center justify-center gap-1.5">
        <IcoStar size={16} className="text-[#7DB4F5]" /> <span className="text-[#7DB4F5]">{d.resistance} {resWins}</span>
        <span className="text-[#A8B8D0] mx-1">·</span>
        <IcoBurst size={16} /> <span className="text-[#F87171]">{d.spy} {spyWins}</span>
      </p>
      <button className={`${BTN} btn-amber w-full max-w-[440px] mx-auto mt-3 [@media(max-height:700px)]:mt-2 !py-4 [@media(max-height:700px)]:!py-3 !text-lg`} onClick={onDone} data-testid="mission-result-continue">
        {d.continueBtn}
      </button>
    </>
  );
  if (isLaptop) {
    return (
      <div data-testid="mission-result-overlay" role="dialog" aria-modal="true">
        <StageSheet testId="mission-result-sheet">{body}</StageSheet>
      </div>
    );
  }
  return (
    <div className="fixed inset-0 z-[70] bg-[#0E1A2E] overflow-auto" data-testid="mission-result-overlay" role="dialog" aria-modal="true">
      <div className="min-h-full max-w-md mx-auto flex flex-col px-4 py-5 [@media(max-height:700px)]:py-3">
        {body}
      </div>
    </div>
  );
}

/** How to play (2026-12-02 design TR-Guide): full-screen overlay,
 *  2 pages with a pager, no scroll. Page 0: two sides + role table
 *  (real ROLE_TABLE numbers) + 3 steps. Page 1: mission cards +
 *  team-size table (real TEAM_SIZES) + reject-5 rule. Laptop gets
 *  the hero column ("Ai là điệp viên?" + card fan). */
function HelpModal({ d, onClose, isAvalon }: { d: any; onClose: () => void; isAvalon?: boolean }) {
  const [page, setPage] = useState(0);
  const steps = [
    { n: 1, t: d.stepProposeT, s: d.stepProposeD },
    { n: 2, t: d.stepVoteT, s: d.stepVoteD },
    { n: 3, t: d.stepMissionT, s: d.stepMissionD },
  ];
  return (
    <div className="fixed inset-0 z-50 bg-[#0E1A2E] text-[#FFFDF6] overflow-auto" style={{ background: 'radial-gradient(120% 55% at 50% 0%, #1E3A5F 0%, #0E1A2E 62%)' }}>
      <div className="min-h-full lg:h-full flex flex-col lg:grid lg:grid-cols-[1fr_560px] lg:grid-rows-1" data-testid="howto-modal" data-page={page}>
        <div className="hidden lg:flex flex-col items-center justify-center text-center px-10 relative overflow-hidden">
          <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.how.toUpperCase()}</p>
          <h2 className="disp text-[#FFFDF6] font-extrabold text-[48px] leading-[1.08] mt-3">{d.guideHeroTitle}</h2>
          <p className="text-[#A8B8D0] font-bold mt-3 leading-snug text-[15px] max-w-[400px]">{d.guideHeroSub}</p>
          <div className="mt-6"><HeroMissions d={d} /></div>
        </div>
        <div className="w-full max-w-md lg:max-w-none mx-auto lg:mx-0 flex-1 lg:flex-none flex flex-col px-4 py-4 lg:py-4 lg:px-6 [@media(max-height:700px)]:py-2 lg:border-l lg:border-[#33415E] lg:overflow-y-auto">
          <div className="flex items-center gap-3">
            <button className="w-10 h-10 flex-none rounded-2xl bg-[#1B2A45] border-2 border-[#33415E] push font-extrabold text-[#FFFDF6] text-lg" onClick={onClose} aria-label={d.howBack} title={d.howBack}>‹</button>
            <div className="min-w-0">
              <h2 className="disp text-[#FFFDF6] font-extrabold text-2xl [@media(max-height:700px)]:text-xl leading-none">{d.how}</h2>
              <p className="font-bold text-[#A8B8D0] text-sm mt-1">{d.helpSub}</p>
            </div>
          </div>
          <div className="flex-1 min-h-0 py-3 [@media(max-height:700px)]:py-2">
            {page === 0 ? (
              <>
                <div className={`${PANEL} p-3 [@media(max-height:700px)]:p-2`}>
                  <div className="disp font-extrabold text-lg leading-none">{d.twoFactions}</div>
                  <div className="flex gap-2 mt-2.5 [@media(max-height:700px)]:mt-1.5">
                    <div className="flex-1 rounded-2xl border-2 border-[#2E7CD6] bg-[#2E7CD6]/10 px-3 py-2.5 [@media(max-height:700px)]:py-1.5 flex flex-col items-center text-center">
                      <span className="[@media(max-height:700px)]:-my-[5px] [@media(max-height:700px)]:scale-[0.72] flex">{isAvalon ? <span className="text-[#7DB4F5]"><IcoShield size={30} /></span> : <IcoTorch size={30} />}</span>
                      <p className="font-extrabold text-base [@media(max-height:700px)]:text-sm mt-1.5 [@media(max-height:700px)]:mt-0.5">{isAvalon ? d.goodSide : d.resistance}</p>
                      <p className={`font-bold text-[13px] [@media(max-height:700px)]:text-[12px] leading-snug ${TXT_MUTED} mt-0.5`}>{isAvalon ? d.goodWinHow : d.resWinHow}</p>
                    </div>
                    <div className="flex-1 rounded-2xl border-2 border-[#C23B32] bg-[#C23B32]/10 px-3 py-2.5 [@media(max-height:700px)]:py-1.5 flex flex-col items-center text-center">
                      <span className="[@media(max-height:700px)]:-my-[5px] [@media(max-height:700px)]:scale-[0.72] flex">{isAvalon ? <span className="text-[#F87171]"><IcoDagger size={30} /></span> : <IcoEye size={30} />}</span>
                      <p className="font-extrabold text-base [@media(max-height:700px)]:text-sm mt-1.5 [@media(max-height:700px)]:mt-0.5">{isAvalon ? d.evilSide : d.spy}</p>
                      <p className={`font-bold text-[13px] [@media(max-height:700px)]:text-[12px] leading-snug ${TXT_MUTED} mt-0.5`}>{isAvalon ? d.evilWinHow : d.spyWinHow}</p>
                    </div>
                  </div>
                  <div className="mt-3 [@media(max-height:700px)]:mt-1.5">
                    <div className="flex items-center gap-2 px-1">
                      <span className={`font-bold text-xs w-[76px] shrink-0 ${TXT_MUTED}`}>{d.playersUnit === 'người' ? 'Người chơi' : 'Players'}</span>
                      <span className={`flex-1 text-center font-bold text-xs ${TXT_MUTED}`}>{d.resistance}</span>
                      <span className={`flex-1 text-center font-bold text-xs ${TXT_MUTED}`}>{d.spy}</span>
                    </div>
                    {Object.keys(ROLE_TABLE).map(n => (
                      <div key={n} className="flex items-center gap-2 px-1 py-0.5 [@media(max-height:700px)]:py-0">
                        <span className="font-extrabold text-sm w-[76px] shrink-0">{n}</span>
                        <span className="flex-1 text-center font-extrabold text-sm text-[#7DB4F5]">{ROLE_TABLE[Number(n)][0]}</span>
                        <span className="flex-1 text-center font-extrabold text-sm text-[#F87171]">{ROLE_TABLE[Number(n)][1]}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {isAvalon && (
                  <div className={`${PANEL} p-3 [@media(max-height:700px)]:p-2 mt-2.5 [@media(max-height:700px)]:mt-1.5`} data-testid="howto-avalon">
                    <div className="disp font-extrabold text-lg leading-none">{d.avalonHelpTitle}</div>
                    <div className="flex gap-2 mt-2 flex-wrap">
                      {(['merlin', 'percival', 'assassin', 'morgana', 'mordred', 'oberon'] as Character[]).map(c => (
                        <span key={c} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-extrabold border-2 ${['merlin', 'percival'].includes(c) ? 'border-[#2E7CD6] text-[#7DB4F5] bg-[#2E7CD6]/10' : 'border-[#C23B32] text-[#F87171] bg-[#C23B32]/10'}`}>
                          <CharacterIcon character={c} size={14} /> {charName(d, c)}
                        </span>
                      ))}
                    </div>
                    <p className={`font-bold text-[13px] [@media(max-height:700px)]:text-[12px] leading-snug ${TXT_MUTED} mt-2`}>{d.avalonHelpBody}</p>
                  </div>
                )}
                <div className={`${PANEL} p-3 [@media(max-height:700px)]:p-2 mt-2.5 [@media(max-height:700px)]:mt-1.5`}>
                  <div className="disp font-extrabold text-lg leading-none">{d.eachMission}</div>
                  <div className="flex flex-col gap-2 mt-2.5 [@media(max-height:700px)]:gap-1.5 [@media(max-height:700px)]:mt-1.5">
                    {steps.map(s => (
                      <div key={s.n} className="flex items-start gap-3">
                        <span className="flex-none w-9 h-9 [@media(max-height:700px)]:w-7 [@media(max-height:700px)]:h-7 rounded-full bg-[#2E7CD6] text-white disp font-extrabold text-base flex items-center justify-center">{s.n}</span>
                        <p className="font-bold text-[13px] [@media(max-height:700px)]:text-[12px] leading-snug pt-0.5"><span className="font-extrabold text-[#FFFDF6]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className={`${PANEL} p-3 [@media(max-height:700px)]:p-2`}>
                  <div className="disp font-extrabold text-lg leading-none">{d.missionCardsTitle}</div>
                  <div className="flex gap-3 mt-2.5 [@media(max-height:700px)]:mt-1.5">
                    <span className="w-[64px] h-[84px] [@media(max-height:700px)]:w-[56px] [@media(max-height:700px)]:h-[72px] rounded-xl border-[3px] border-[#FFFDF6] bg-[#2E7CD6] flex flex-col items-center justify-center rotate-[-5deg]">
                      <IcoStar size={24} className="text-white" />
                      <span className="disp font-extrabold text-white text-[10px] mt-1 text-center leading-tight px-1">{d.successCard}</span>
                    </span>
                    <span className="w-[64px] h-[84px] [@media(max-height:700px)]:w-[56px] [@media(max-height:700px)]:h-[72px] rounded-xl border-[3px] border-[#FFFDF6] bg-[#C23B32] flex flex-col items-center justify-center rotate-[5deg]">
                      <IcoBurst size={24} />
                      <span className="disp font-extrabold text-white text-[10px] mt-1 text-center leading-tight px-1">{d.failCard}</span>
                    </span>
                    <p className={`font-bold text-[13px] [@media(max-height:700px)]:text-[12px] leading-snug ${TXT_MUTED} flex-1 self-center`}>{d.cardsNote}</p>
                  </div>
                </div>
                <div className={`${PANEL} p-3 [@media(max-height:700px)]:p-2 mt-2.5 [@media(max-height:700px)]:mt-1.5`}>
                  <div className="disp font-extrabold text-lg leading-none">{d.teamSizesTitle}</div>
                  <div className="mt-2.5">
                    <div className="flex items-center gap-2 px-1">
                      <span className={`font-bold text-xs w-[76px] shrink-0 ${TXT_MUTED}`}>{d.playersUnit === 'người' ? 'Người chơi' : 'Players'}</span>
                      <span className="flex gap-1 flex-1">
                        {[1, 2, 3, 4, 5].map(i => <span key={i} className={`flex-1 text-center font-bold text-xs ${TXT_MUTED}`}>NV{i}</span>)}
                      </span>
                    </div>
                    {Object.keys(TEAM_SIZES).map(n => (
                      <div key={n} className="flex items-center gap-2 px-1 py-0.5 [@media(max-height:700px)]:py-0">
                        <span className="font-extrabold text-sm w-[76px] shrink-0">{n}</span>
                        <span className="flex gap-1 flex-1">
                          {TEAM_SIZES[Number(n)].map((sz, i) => (
                            <span key={i} className="flex-1 text-center font-extrabold text-sm text-[#FFFDF6]">{sz}{failsNeeded(Number(n), i) === 2 ? '*' : ''}</span>
                          ))}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className={`font-bold text-[13px] ${TXT_MUTED} mt-1.5`}>* {d.missionNeedsTwoFails}</p>
                </div>
                <div className={`${PANEL} p-3 [@media(max-height:700px)]:p-2 mt-2.5 [@media(max-height:700px)]:mt-1.5`}>
                  <div className="disp font-extrabold text-lg leading-none">{d.reject5Title}</div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="flex gap-1 flex-none">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span key={i} className="w-3.5 h-3.5 rounded-full bg-[#C23B32] border-2 border-[#C23B32]" />
                      ))}
                    </span>
                    <span className="font-extrabold text-sm flex-none">5/5</span>
                    <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED}`}>{d.reject5Desc}</p>
                  </div>
                </div>
              </>
            )}
          </div>
          <div className="flex-none pt-2 flex items-center gap-2">
            {page === 1 && (
              <button className={`${BTN} bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] flex-1`} data-testid="howto-back" onClick={() => setPage(0)}>{d.howBack}</button>
            )}
            <span className="flex-none flex gap-1.5 justify-center" aria-hidden>
              <span className={`w-2 h-2 rounded-full ${page === 0 ? 'bg-[#F5B02E]' : 'bg-[#33415E]'}`} />
              <span className={`w-2 h-2 rounded-full ${page === 1 ? 'bg-[#F5B02E]' : 'bg-[#33415E]'}`} />
            </span>
            {page === 0 ? (
              <button className={`${BTN} btn-amber flex-1`} data-testid="howto-next" onClick={() => setPage(1)}>{d.howNext}</button>
            ) : (
              <button className={`${BTN} btn-amber flex-1`} data-testid="howto-ok" onClick={onClose}>OK</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ResistanceApp() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const d = t(lang);
  const [name, setName] = useState(() => sessionStorage.getItem('ct_name') || '');
  const [roomCodeInput, setRoomCodeInput] = useState(() => new URLSearchParams(location.search).get('room') || '');
  const [forceCreate, setForceCreate] = useState(false);
  // 2026-12-02: a ?room=CODE invite link opens the shared
  // InviteJoinPanel; "create new" flips back to the normal landing.
  const inviteCode = (new URLSearchParams(location.search).get('room') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const inviteMode = !!inviteCode && !forceCreate;
  const joinMode = !forceCreate && roomCodeInput.trim().length >= 4;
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
  // Team proposal picker (leader only).
  const [teamPick, setTeamPick] = useState<string[]>([]);
  const [linkCopied, setLinkCopied] = useState(false);
  // Role reveal (design 03/03b): one local overlay per game entry.
  const [roleEntry, setRoleEntry] = useState(0);
  const [roleDismissedEntry, setRoleDismissedEntry] = useState(0);
  // Vote flip reveal (design 07) + mission result reveal (design 09):
  // client-local overlays, one per closed vote / resolved mission —
  // dismissing one just hides it here, never blocks anyone else.
  const [voteEntry, setVoteEntry] = useState(0);
  const [voteDismissedEntry, setVoteDismissedEntry] = useState(0);
  const [voteSnap, setVoteSnap] = useState<{ approves: number; rejects: number; team: string[]; leaderId: string | null; votes: Record<string, VoteChoice> } | null>(null);
  const prevStageRef = useRef<string | null>(null);
  const [missionEntry, setMissionEntry] = useState(0);
  const [missionDismissedEntry, setMissionDismissedEntry] = useState(0);
  const [missionSnap, setMissionSnap] = useState<{ missionNo: number; fails: number; teamSize: number; failed: boolean } | null>(null);
  const prevResultsRef = useRef('');
  const missionWatchStartedRef = useRef(false);
  // Mission card picker (design 08): select first, then confirm.
  const [pickedCard, setPickedCard] = useState<'success' | 'fail' | null>(null);
  const [assassinPick, setAssassinPick] = useState<string | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    const ph = pub?.phase ?? 'lobby';
    if (ph === 'playing' && prevPhaseRef.current !== 'playing') setRoleEntry(e => e + 1);
    prevPhaseRef.current = ph;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase]);
  // A vote just closed when the stage leaves 'vote' (approved -> mission,
  // rejected -> propose, 5th rejection -> results). The mission record
  // carries the ballots; the stage edge fires exactly once per close,
  // even when two closes cast identical votes in identical order.
  useEffect(() => {
    const st = pub?.stage ?? null;
    const prev = prevStageRef.current;
    prevStageRef.current = st;
    if (!pub || pub.missions.length === 0) { if (voteSnap) setVoteSnap(null); return; }
    if (prev !== 'vote' || st === 'vote') return;
    const rec = pub.missions[pub.missionIndex];
    if (!rec || Object.keys(rec.votes).length === 0) return;
    const approves = Object.values(rec.votes).filter(v => v === 'approve').length;
    const rejects = Object.values(rec.votes).filter(v => v === 'reject').length;
    setVoteSnap({ approves, rejects, team: [...rec.team], leaderId: rec.leaderId, votes: { ...rec.votes } });
    setVoteEntry(e => e + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.stage, pub?.missions, pub?.missionIndex]);
  // A mission just resolved when a record's result flips null -> set.
  useEffect(() => {
    if (!pub) return;
    const resultsKey = JSON.stringify(pub.missions.map(m => m.result));
    const prev = prevResultsRef.current;
    prevResultsRef.current = resultsKey;
    if (!missionWatchStartedRef.current) { missionWatchStartedRef.current = true; return; }
    if (!resultsKey.includes('"success"') && !resultsKey.includes('"fail"')) { if (missionSnap) setMissionSnap(null); return; }
    const prevArr: (string | null)[] = prev ? JSON.parse(prev) : [];
    const idx = pub.missions.findIndex((m, i) => m.result !== null && prevArr[i] !== m.result);
    if (idx < 0) return;
    const rec = pub.missions[idx];
    setMissionSnap({ missionNo: idx + 1, fails: rec.fails ?? 0, teamSize: teamSizeFor(pub.players.length, idx), failed: rec.result === 'fail' });
    setMissionEntry(e => e + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.missions]);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  useEffect(() => { setTeamPick([]); setPickedCard(null); }, [pub?.phase, pub?.missionIndex, pub?.stage]);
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
  // Lobby rows + panels go compact once the room gets crowded (6+):
  // 10 full-size rows overflow both viewports, so avatar/padding shrink.
  const lobbyCrowded = (pub?.players.length ?? 0) >= 6;
  const toggleGuard = useRef(0);
  const isLaptop = useIsLaptop();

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
      }, 'the-resistance');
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

  const prevPub = useRef<{ phase?: string } | null>(null);
  useEffect(() => {
    if (!pub || !joined) return;
    if (pub.phase === 'results' && prevPub.current?.phase !== 'results' && !recordedSession.current) {
      recordedSession.current = true;
      const iWon = (pub.winner === 'resistance' && priv?.myRole === 'resistance')
        || (pub.winner === 'spies' && priv?.myRole === 'spy');
      sfx(iWon ? 'win' : 'lose', muted);
    }
    if (pub.phase === 'lobby') recordedSession.current = false;
    prevPub.current = { phase: pub.phase };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // A soft chime when a phase that needs me starts.
  const prevStage = useRef<string | null>(null);
  useEffect(() => {
    if (!pub || pub.phase !== 'playing') return;
    const key = `${pub.stage}:${pub.missionIndex}:${pub.leaderId === joined?.playerId}:${(pub.proposedTeam ?? []).includes(joined?.playerId ?? '')}`;
    if (prevStage.current !== null && prevStage.current !== key) sfx('pop', muted);
    prevStage.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.stage, pub?.missionIndex, pub?.leaderId, pub?.proposedTeam]);

  useEffect(() => { setChatSheet(false); }, [phase]);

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
      }, 'the-resistance', getNet().getBrokerUrl?.());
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
  const tone = 'navy' as const;
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const avatarNode = (id: string, size: number) => {
    const pl = pub?.players.find(x => x.id === id);
    return <PlayerAvatar avatarId={pl?.avatar} size={size} fallback={<MouseAvatar seed={id} size={size} state="awake" />} />;
  };
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const isLeader = pub?.phase === 'playing' && pub.leaderId === joined?.playerId;
  // 2026-12-02 design: pick / vote / mission are dedicated stage
  // screens — full-bleed on phone, a sheet over the dimmed table on
  // laptop. The table stays mounted behind the laptop sheet (and for
  // non-leaders during propose) so board context never disappears.
  const stageKind = pub?.phase === 'playing'
    ? pub.stage === 'propose' && isLeader ? 'propose'
      : pub.stage === 'vote' ? 'vote'
        : pub.stage === 'mission' ? 'mission'
          : pub.stage === 'assassination' ? 'assassination'
            : null
    : null;
  const isAvalon = pub?.config.mode === 'avalon';
  const myCharacter: Character | null = priv?.myCharacter ?? null;
  const assassinId = pub?.assassination?.assassinId ?? null;
  const teamSize = pub ? teamSizeFor(pub.players.length, pub.missionIndex) : 0;
  const myRole = priv?.myRole ?? null;
  const showRoleReveal = phase === 'playing' && !!myRole && roleEntry > 0 && roleDismissedEntry !== roleEntry;
  const showVoteReveal = phase === 'playing' && !!voteSnap && voteEntry > 0 && voteDismissedEntry !== voteEntry;
  const showMissionResult = (phase === 'playing' || phase === 'results') && !!missionSnap && missionEntry > 0 && missionDismissedEntry !== missionEntry;
  const roleSplit = pub ? (ROLE_TABLE[pub.players.length] ?? null) : null;
  const inTeam = !!pub?.proposedTeam?.includes(joined?.playerId ?? '');
  const iVoted = !!pub?.votedIds?.includes(joined?.playerId ?? '');
  const iPlayed = !!pub?.missionPlayedIds?.includes(joined?.playerId ?? '');
  const myVoteStage = pub?.phase === 'playing' && pub.stage === 'vote';
  const myMissionStage = pub?.phase === 'playing' && pub.stage === 'mission' && inTeam && !iPlayed;
  const needsTwoFails = pub ? failsNeeded(pub.players.length, pub.missionIndex) === 2 : false;
  const resWins = pub?.missions.filter(m => m.result === 'success').length ?? 0;
  const spyWins = pub?.missions.filter(m => m.result === 'fail').length ?? 0;

  const feedText = (e: FeedEntry | null | undefined): string | null => {
    if (!e) return null;
    const by = playerName(e.by);
    const teamNames = (e.team ?? []).map(playerName).join(', ');
    switch (e.kind) {
      case 'proposed': return d.fedProposed(by, teamNames);
      case 'vote-approved': return d.fedVoteApproved(e.approves ?? 0, e.rejects ?? 0);
      case 'vote-rejected': return d.fedVoteRejected(e.approves ?? 0, e.rejects ?? 0);
      case 'mission-success': return d.fedMissionSuccess(e.fails ?? 0);
      case 'mission-fail': return d.fedMissionFail(e.fails ?? 0);
      case 'assassination': return e.hit ? d.fedAssassinationHit(by, playerName(e.target)) : d.fedAssassinationMiss(by, playerName(e.target));
      case 'win': return isAvalon ? (e.winner === 'resistance' ? d.winnerGood : d.winnerEvil) : e.winner === 'resistance' ? d.fedWinResistance : d.fedWinSpies;
      default: return null;
    }
  };

  // Latest-event line gets a leading SVG mark by kind (design
  // TR-Table): crown / check / cross / star / burst / faction icon.
  const feedIcon = (e: FeedEntry | null | undefined): React.ReactNode => {
    if (!e) return null;
    switch (e.kind) {
      case 'proposed': return <IcoCrown size={15} />;
      case 'vote-approved': return <IcoCheck size={15} className="text-[#34D399]" />;
      case 'vote-rejected': return <IcoCross size={15} className="text-[#F87171]" />;
      case 'mission-success': return <IcoStar size={15} className="text-[#7DB4F5]" />;
      case 'mission-fail': return <IcoBurst size={15} />;
      case 'assassination': return <span className="text-[#F87171]"><IcoDagger size={15} /></span>;
      case 'win': return isAvalon ? (e.winner === 'resistance' ? <span className="text-[#7DB4F5]"><IcoShield size={15} /></span> : <span className="text-[#F87171]"><IcoDagger size={15} /></span>) : e.winner === 'resistance' ? <IcoTorch size={15} /> : <IcoEye size={15} />;
      default: return null;
    }
  };
  const fellowNames = (priv?.fellowSpies ?? []).map(playerName).filter(Boolean);

  const chatAside = pub && phase === 'playing' && (
    <aside className="hidden lg:flex flex-col min-h-0">
      <div className={`${PANEL} p-3 flex flex-col flex-1 min-h-0`}>
        <div className="flex items-center gap-2 mb-2">
          <span className={`disp font-extrabold text-lg ${TXT}`}>{d.chatTitle}</span>
          <span className="flex-1" />
          {myRole && <RolePill d={d} myRole={myRole} fellowNames={fellowNames} character={myCharacter} />}
        </div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={RES_REACTIONS} />
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#1B2A45] border-2 border-[#33415E] rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
      <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, RES_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  const togglePick = (id: string) => {
    setTeamPick(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= teamSize) return prev;
      return [...prev, id];
    });
  };

  /* ---------- landing ---------- */
  if (!joined) {
    const landTopRow = (
      <div className="flex items-center gap-2 px-3 pt-3">
        <button className="disp font-extrabold text-[#FFFDF6] text-sm bg-[#1B2A45] border-2 border-[#33415E] rounded-full px-3 py-2.5 push lg:bg-[#FFFDF6]/95 lg:text-[#2B2016] lg:border-[#E8D9B0]" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className="w-11 h-11 push rounded-full bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] flex items-center justify-center lg:bg-[#FFFDF6]/95 lg:text-[#2B2016] lg:border-[#E8D9B0]" onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className="hidden sm:flex disp font-extrabold text-[#FFFDF6] text-sm bg-[#1B2A45] border-2 border-[#33415E] rounded-full px-3 py-2.5 push lg:bg-[#FFFDF6]/95 lg:text-[#2B2016] lg:border-[#E8D9B0]" onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className="inline-flex rounded-full overflow-hidden border-2 border-[#33415E] lg:border-[#E8D9B0] text-sm font-black">
          <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#1B2A45] lg:bg-[#FFFDF6] text-[#A8B8D0] lg:text-[#6B5D43]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#1B2A45] lg:bg-[#FFFDF6] text-[#A8B8D0] lg:text-[#6B5D43]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const landFooter = (
      <>
        {status && <p className={`text-center font-bold mt-3 ${TXT}`}>{status} <button className="text-red-400 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
        {error && <><p className="text-center font-bold text-red-400 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
        {!status && !error && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-4 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:text-xs`}>{d.landingFoot}</p>}
        <p className="text-center mt-3 [@media(max-height:700px)]:mt-1">
          <button className={`font-bold text-sm ${TXT_MUTED} underline`} onClick={() => setShowHelp(true)}>{d.how}</button>
        </p>
      </>
    );
    // Same footer, cream-side colours for the invite panel.
    const inviteFooter = (
      <>
        {status && <p className="text-center font-bold mt-3 text-[#2B2016]">{status} <button className="text-red-600 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
        {error && <><p className="text-center font-bold text-red-600 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
        {!status && !error && <p className="text-center text-[#6B5D43] font-bold text-sm mt-4">{d.landingFoot}</p>}
        <p className="text-center mt-3">
          <button className="font-bold text-sm text-[#6B5D43] underline" onClick={() => setShowHelp(true)}>{d.how}</button>
        </p>
      </>
    );
    if (inviteMode) {
      return (
        <div className={`min-h-dvh ${PAGE_BG} text-[#2B2016] relative`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #1E3A5F 0%, #0E1A2E 62%)' }}>
          <div className="absolute inset-x-0 top-0 z-20 max-w-md lg:max-w-5xl mx-auto">{landTopRow}</div>
          <InviteJoinPanel
            eyebrow={d.invitedEyebrow}
            title={d.title}
            sub={d.invitedSub}
            code={inviteCode}
            nameLabel={d.nameLabel}
            namePlaceholder={lang === 'vi' ? 'VD: An' : 'e.g. Alex'}
            nameHint={d.nameHint}
            errorText={d.nameRequired}
            joinLabel={d.joinRoomCode}
            createLabel={d.orCreateNew}
            name={name}
            onName={v => { setName(v); sessionStorage.setItem('ct_name', v); }}
            onJoin={() => { setError(''); getNet().joinRoom(inviteCode, name.trim()); }}
            onCreate={() => { setForceCreate(true); setRoomCodeInput(''); }}
            heroBg="radial-gradient(120% 60% at 50% 0%, #1E3A5F 0%, #0E1A2E 70%)"
            footer={inviteFooter}
          />
          {showHelp && <HelpModal d={d} isAvalon={isAvalon} onClose={() => setShowHelp(false)} />}
        </div>
      );
    }
    return (
      <div className={`min-h-dvh ${PAGE_BG} text-[#2B2016]`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #1E3A5F 0%, #0E1A2E 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {landTopRow}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-10 lg:py-8">
              <div className="text-center px-4 pt-4 lg:pt-0 [@media(max-height:700px)]:pt-2">
                <div className="flex justify-center"><IcoTorch size={30} /></div>
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] mt-1.5">{d.kicker}</p>
                <h1 className="disp text-[#FFFDF6] font-extrabold text-4xl sm:text-5xl lg:text-[64px] lg:leading-[1.05] lg:max-w-[340px] lg:mx-auto [@media(max-height:700px)]:text-3xl leading-none mt-2">{d.title}</h1>
                <p className="text-[#A8B8D0] font-bold mt-2 leading-snug [@media(max-height:700px)]:text-sm [@media(max-height:700px)]:mt-1">{d.subtitle}</p>
              </div>
              <HeroMissions d={d} />
            </div>
            <div className="px-4 pt-4 pb-6 mt-3 lg:mt-0 [@media(max-height:700px)]:pt-2 [@media(max-height:700px)]:pb-3 [@media(max-height:700px)]:mt-1">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFFDF6] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#A8B8D0] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className={`disp font-extrabold text-sm ${TXT}`}>{d.name}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 [@media(max-height:700px)]:py-2 font-bold mt-1`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3 [@media(max-height:700px)]:mt-2`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!name.trim() && <p className={`text-center font-bold ${TXT_MUTED} text-sm mt-2 [@media(max-height:700px)]:hidden`}>{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:mb-2">
                <span className="flex-1 border-t-2 border-[#33415E]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#33415E]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 [@media(max-height:700px)]:py-2 font-bold uppercase tracking-[0.3em]`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} bg-[#2E7CD6] text-white`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className={`font-bold text-sm ${TXT_MUTED} underline inline-flex items-center gap-1`} onClick={() => setForceCreate(true)}><IcoPlus size={13} /> {d.create}</button></p>)}
              {landFooter}
            </div>
          </div>
          {showHelp && <HelpModal d={d} isAvalon={isAvalon} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-dvh ${PAGE_BG} text-[#FFFDF6] transition-colors duration-1000`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #1E3A5F 0%, #0E1A2E 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1.5">
        <TopBar logo={<IcoMask size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase !== 'lobby' && (<button className={phase === 'results' ? 'disp font-extrabold text-[#F5B02E] text-xs mb-1' : 'disp font-extrabold text-[#F5B02E] text-sm mb-2'} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[520px] lg:rounded-[32px] lg:border-[3px] lg:border-[#33415E] lg:relative lg:overflow-hidden lg:px-6 lg:py-8" style={{ background: 'linear-gradient(180deg, #16305A 0%, #0E1A2E 72%)' }}>
              <div className="text-center relative z-10">
                <div className="flex justify-center"><IcoTorch size={30} /></div>
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] mt-1.5">{d.kicker}</p>
                <h2 className="disp text-[#FFFDF6] font-extrabold text-5xl leading-none mt-2">{d.title}</h2>
                <p className="text-[#A8B8D0] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <div className="relative z-10"><HeroMissions d={d} playerCount={pub!.players.length} /></div>
              <Skyline className="absolute bottom-0 inset-x-0 w-full h-[64px] opacity-80" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-3 mb-1">
                <button className={`${lobbyCrowded ? 'w-9 h-9 text-lg [@media(max-height:760px)]:w-8 [@media(max-height:760px)]:h-8' : 'w-11 h-11 text-xl'} flex-none rounded-2xl bg-[#1B2A45] border-2 border-[#33415E] push font-extrabold ${TXT}`} onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}>‹</button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold leading-none ${lobbyCrowded ? 'text-lg sm:text-xl [@media(max-height:760px)]:text-base' : 'text-xl sm:text-2xl'} ${TXT}`}>{d.lobby}</h2>
                  <p className={`font-bold ${TXT_MUTED} text-sm mt-1 [@media(max-height:760px)]:hidden`}>{d.title} · 5–10 {lang === 'vi' ? 'người' : 'players'}</p>
                </div>
              </div>
              <div className={`bg-[#1B2A45] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 ${lobbyCrowded ? 'py-0.5 [@media(max-height:760px)]:py-0' : 'py-1'} flex items-center gap-3 shadow-[0_4px_0_#081120]`}>
                <div className="min-w-0">
                  <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                  <div className={`disp font-extrabold ${lobbyCrowded ? 'text-2xl [@media(max-height:760px)]:text-xl' : 'text-3xl'} tracking-[0.18em] text-[#FFFDF6] leading-none ${lobbyCrowded ? 'mt-0.5 [@media(max-height:760px)]:mt-0' : 'mt-1'}`} data-testid="room-code">{pub!.roomCode}</div>
                </div>
                <span className="flex-1" />
                <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm inline-flex items-center gap-1.5" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=the-resistance&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? <><IcoCheck size={14} /> {d.copied}</> : <><IcoLink size={14} /> {d.copyLink}</>}</button>
              </div>
              <div className={lobbyCrowded ? 'mt-1.5' : 'mt-2'}>
                <div className={`${PANEL} ${lobbyCrowded ? 'p-1.5 [@media(max-height:760px)]:p-1' : 'p-2.5'}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className={`disp font-extrabold ${lobbyCrowded ? 'text-lg [@media(max-height:760px)]:text-sm' : 'text-xl'} ${TXT}`}>{d.players}</h3>
                    <span className="flex items-center gap-2">
                      {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                        <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#1B2A45] border-2 border-[#33415E] text-[#7DB4F5] rounded-full px-2.5 py-1 push" onClick={() => { getNet().nightAction('addBot'); }}>+ {d.addBot}</button>
                      )}
                      <span className={`font-bold ${TXT_MUTED} text-sm`}>{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                    </span>
                  </div>
                  <div className={lobbyCrowded ? 'flex flex-col gap-0.5 my-1 [@media(max-height:760px)]:gap-[2px] [@media(max-height:760px)]:my-0.5 sm:max-lg:grid sm:max-lg:grid-cols-2' : 'flex flex-col gap-1 my-1.5 lg:gap-1 lg:my-1'}>
                    {pub!.players.map(p => (
                      <div key={p.id} className={`flex items-center ${lobbyCrowded ? 'gap-2 rounded-xl px-2.5 py-0.5 [@media(max-height:700px)]:py-0' : 'gap-2.5 lg:gap-2 rounded-2xl px-3 py-1 lg:py-0.5'} ${p.id === joined.playerId ? 'bg-[#0E1A2E] ring-2 ring-amber-400' : 'bg-[#0E1A2E]'} ${TXT}`}>
                        <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={lobbyCrowded ? 24 : 32} fallback={<MouseAvatar seed={p.id} size={lobbyCrowded ? 24 : 32} state="awake" />} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-extrabold truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                          {!p.connected && <span className="text-red-400 text-xs font-bold">{d.offline}</span>}
                        </span>
                        {p.isHost && <span className="flex-none inline-flex items-center gap-0.5 text-xs font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-2 py-1"><IcoCrown size={12} /> {d.host}</span>}
                        {p.isBot && <span className="flex-none text-xs font-extrabold bg-[#33415E] text-[#A8B8D0] rounded-full px-2 py-1">{d.botTag}</span>}
                        {joined.isHost && p.id !== joined.playerId && (
                          <span role="button" title={p.isBot ? d.removeBot : d.kick}
                            onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                            className="flex-none text-xs [@media(max-height:760px)]:text-[11px] bg-red-500/20 text-red-300 font-bold rounded-full px-2 py-1 [@media(max-height:760px)]:px-1.5 [@media(max-height:760px)]:py-0.5 cursor-pointer hover:bg-red-500/30 inline-flex items-center gap-1"><IcoCross size={11} /> {p.isBot ? d.removeBot : d.kick}</span>)}
                      </div>
                    ))}
                    {10 - pub!.players.length > 0 && (
                      <div className={`rounded-2xl border-2 border-dashed border-[#33415E] px-3 ${lobbyCrowded ? 'py-0.5' : 'py-1.5'} text-center ${TXT_FAINT} font-bold text-xs hidden lg:block`}>{lang === 'vi' ? `Còn ${10 - pub!.players.length} chỗ trống` : `${10 - pub!.players.length} seats left`}</div>
                    )}
                  </div>
                  <button className={`${BTN} ${lobbyCrowded ? '!py-1.5' : '!py-2'} bg-[#0E1A2E] text-[#F87171] border-2 border-[#33415E] w-full mt-1.5 hidden lg:block [@media(max-height:760px)]:lg:hidden`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
                </div>
                {/* Merged panel (2026-12-02 design TR-Lobby): role split
                    for the current headcount (real ROLE_TABLE numbers)
                    + phase timer in ONE panel, no settings heading.
                    AVALON ANCHOR: this panel is where the mode toggle
                    (Resistance/Avalon) + special-role toggles plug in. */}
                <div className={`${PANEL} px-3 ${lobbyCrowded ? 'py-1.5 mt-1 [@media(max-height:760px)]:py-1' : 'py-2.5 mt-2'}`}>
                  <div className="flex items-center gap-2 flex-wrap" data-testid="role-split">
                    <span className={`disp font-extrabold ${lobbyCrowded ? 'text-sm' : 'text-base'} ${TXT}`}>{pub!.players.length} {lang === 'vi' ? 'người' : 'players'}</span>
                    <span className={`font-bold text-sm ${TXT_MUTED}`}>{ROLE_TABLE[pub!.players.length] ? (isAvalon ? d.roleSplitAvalon(ROLE_TABLE[pub!.players.length][0], ROLE_TABLE[pub!.players.length][1]) : d.roleSplit(ROLE_TABLE[pub!.players.length][0], ROLE_TABLE[pub!.players.length][1])) : d.needAtLeast(MIN_PLAYERS)}</span>
                    <span className="flex-1" />
                    {ROLE_TABLE[pub!.players.length] && (
                      <span className="flex items-center gap-2 [@media(max-height:760px)]:hidden">
                        <span className="flex gap-0.5">{Array.from({ length: ROLE_TABLE[pub!.players.length][0] }).map((_, i) => isAvalon ? <IcoShield key={i} size={lobbyCrowded ? 13 : 15} className="text-[#7DB4F5]" /> : <IcoTorch key={i} size={lobbyCrowded ? 13 : 15} />)}</span>
                        <span className="flex gap-0.5">{Array.from({ length: ROLE_TABLE[pub!.players.length][1] }).map((_, i) => isAvalon ? <IcoDagger key={i} size={lobbyCrowded ? 13 : 15} className="text-[#F87171]" /> : <IcoEye key={i} size={lobbyCrowded ? 13 : 15} />)}</span>
                      </span>
                    )}
                  </div>
                  {/* Avalon mode toggle + character toggles (host-only;
                      guests see the same pills read-only). The engine
                      refuses over-slot Evil toggles and enforces the
                      5-player Percival pairing. */}
                  <div className={lobbyCrowded ? 'mt-1.5 [@media(max-height:760px)]:mt-1' : 'mt-2.5'}>
                    <div className="flex gap-1.5" role="group" aria-label={d.modeAvalon}>
                      {(['resistance', 'avalon'] as const).map(m => (
                        <button key={m} data-testid={`mode-${m}`} aria-pressed={pub!.config.mode === m} disabled={!joined.isHost}
                          onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { mode: m } }); }}
                          className={`flex-1 px-1 ${lobbyCrowded ? 'py-1.5 min-h-[36px] [@media(max-height:760px)]:py-1 [@media(max-height:760px)]:min-h-[30px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push inline-flex items-center justify-center gap-1.5 ${pub!.config.mode === m ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#0E1A2E] border-[#33415E] text-[#A8B8D0]'}`}>
                          {m === 'avalon' ? <IcoStaff size={15} /> : <IcoTorch size={15} />} {m === 'avalon' ? d.modeAvalon : d.modeResistance}
                        </button>
                      ))}
                    </div>
                    {isAvalon && (
                      <div className="flex gap-1.5 mt-1.5 flex-wrap lg:flex-nowrap" data-testid="avalon-toggles">
                        {(['percival', 'morgana', 'mordred', 'oberon'] as const).map(k => {
                          const on = pub!.config.avalon[k];
                          const evilSlots = ROLE_TABLE[pub!.players.length] ? ROLE_TABLE[pub!.players.length][1] - 1 : 1;
                          const evilOn = (pub!.config.avalon.morgana ? 1 : 0) + (pub!.config.avalon.mordred ? 1 : 0) + (pub!.config.avalon.oberon ? 1 : 0);
                          const slotFull = k !== 'percival' && !on && evilOn >= evilSlots;
                          return (
                            <button key={k} data-testid={`avalon-toggle-${k}`} aria-pressed={on} disabled={!joined.isHost || slotFull}
                              onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { avalon: { [k]: !on } } }); }}
                              className={`flex-1 min-w-[calc(50%-4px)] [@media(max-height:760px)]:min-w-0 lg:min-w-0 px-1 [@media(max-height:760px)]:text-[11px] [@media(max-height:760px)]:gap-0.5 ${lobbyCrowded ? 'py-1 min-h-[32px] [@media(max-height:760px)]:py-0.5 [@media(max-height:760px)]:min-h-[26px]' : 'py-1.5 min-h-[40px]'} rounded-full border-2 font-extrabold text-[13px] push inline-flex items-center justify-center gap-1.5 ${on ? (k === 'percival' ? 'bg-[#2E7CD6] border-[#7DB4F5] text-white' : 'bg-[#C23B32] border-[#F87171] text-white') : 'bg-[#0E1A2E] border-[#33415E] text-[#A8B8D0]'} ${slotFull ? 'opacity-40' : ''}`}>
                              <CharacterIcon character={k} size={15} /> {charName(d, k)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {joined.isHost ? (
                    <div className={lobbyCrowded ? 'mt-1.5 [@media(max-height:760px)]:mt-1' : 'mt-2.5'}>
                      <div className={`disp font-extrabold text-sm mb-1 [@media(max-height:760px)]:hidden ${TXT}`}>{d.turnTime}</div>
                      <div className="flex gap-1.5">
                        {[30, 60, 90, 0].map(v => (
                          <button key={v} data-testid={`turn-seconds-${v}`} data-val={String(v)} aria-pressed={pub!.config.turnSeconds === v}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}
                            className={`flex-1 px-1 ${lobbyCrowded ? 'py-1.5 min-h-[36px] [@media(max-height:760px)]:py-1 [@media(max-height:760px)]:min-h-[30px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub!.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#0E1A2E] border-[#33415E] text-[#A8B8D0]'}`}>{v === 0 ? d.freeTime : d.secondsUnit(v)}</button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className={`font-bold text-sm ${TXT_MUTED} mt-2 flex items-center gap-1`}><IcoClock size={14} /> {pub!.config.turnSeconds === 0 ? d.freeTime : d.secondsUnit(pub!.config.turnSeconds)}</p>
                  )}
                </div>
                {joined.isHost ? (
                  <>
                    <div className="flex gap-2 mt-2 [@media(max-height:760px)]:mt-1.5">
                      <button className={`${BTN} btn-amber flex-1 ${lobbyCrowded ? '!py-2.5 [@media(max-height:760px)]:!py-2' : ''}`} disabled={connected < MIN_PLAYERS}
                        onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                      <button className={`${BTN} hidden lg:block bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6]`} onClick={() => setShowHelp(true)}>{d.how}</button>
                    </div>
                    {connected < MIN_PLAYERS && <p className="text-center font-bold text-red-400 text-sm mt-2">{d.need5}</p>}
                  </>
                ) : (
                  <p className={`text-center font-bold ${TXT_MUTED} mt-3`}>{d.waiting}</p>
                )}
              </div>
              {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'playing' && pub && (
          <>
            {/* Stage screens (2026-12-02 design): phone = full-bleed
                screen in place of the table; laptop = sheet over the
                dimmed table, which stays mounted behind it. */}
            {stageKind && !isLaptop ? (
              <StageScreen testId={stageKind === 'propose' ? 'propose-phone' : stageKind === 'vote' ? 'vote-phone' : stageKind === 'assassination' ? 'assassination-phone' : 'mission-phone'}>
                {stageKind === 'propose' && (
                  <ProposeStage d={d} pub={pub} teamPick={teamPick} teamSize={teamSize} myId={joined.playerId} onTogglePick={togglePick} migrating={migrating}
                    onConfirm={() => getNet().nightAction('proposeTeam', undefined, { teamIds: teamPick })} />
                )}
                {stageKind === 'vote' && (
                  <VoteStage d={d} pub={pub} leaderName={playerName(pub.leaderId)} iVoted={iVoted} migrating={migrating}
                    onVote={choice => getNet().nightAction('vote', undefined, { choice })} avatarNode={avatarNode} playerName={playerName} />
                )}
                {stageKind === 'mission' && (
                  <MissionStage d={d} pub={pub} myMissionStage={myMissionStage} inTeam={inTeam} iPlayed={iPlayed} pickedCard={pickedCard} setPickedCard={setPickedCard}
                    myRole={myRole} needsTwoFails={needsTwoFails} migrating={migrating}
                    onPlay={card => getNet().nightAction('playMission', undefined, { card })} avatarNode={avatarNode} playerName={playerName} />
                )}
                {stageKind === 'assassination' && (
                  <AssassinationStage d={d} pub={pub} myId={joined.playerId} myRole={myRole} assassinId={assassinId}
                    marks={priv?.evilMarks ?? {}} myMark={priv?.myMark ?? null} pick={assassinPick} setPick={setAssassinPick} migrating={migrating}
                    onMark={id => getNet().nightAction('markAssassination', undefined, { targetId: id })}
                    onShoot={id => getNet().nightAction('assassinate', undefined, { targetId: id })}
                    avatarNode={avatarNode} playerName={playerName} />
                )}
              </StageScreen>
            ) : (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div className="min-w-0">
              {/* Table header (design TR-Table): mission + needs on
                  the left, countdown on the right. */}
              <StageHeader title={pub.stage === 'assassination' ? d.assassinateTitle : d.missionOf(pub.missionIndex + 1, MISSION_COUNT)} sub={isAvalon ? d.needsLineAvalon(3 - resWins, 3 - spyWins) : d.needsLine(3 - resWins, 3 - spyWins)} endsAt={pub.turnEndsAt} />
              <div className="lg:bg-[#1B2A45] lg:border-[3px] lg:border-[#33415E] lg:rounded-[24px] lg:px-3 lg:pb-2 lg:mt-2">
                <MissionTrack pub={pub} />
                <RejectRow d={d} pub={pub} />
              </div>
              {/* players — state by effect only (design TR-Table):
                  crown + gold ring = leader, gold border = in team,
                  TurnDot = acted. No text chips. */}
              <div className="grid grid-cols-4 lg:grid-cols-5 gap-1.5 sm:gap-2 mt-2">
                {pub.players.map(p => {
                  const inProposed = !!pub.proposedTeam?.includes(p.id);
                  const picked = teamPick.includes(p.id);
                  const voted = pub.votedIds?.includes(p.id);
                  const played = pub.missionPlayedIds?.includes(p.id);
                  const isTurnLeader = pub.leaderId === p.id;
                  const clickable = pub.stage === 'propose' && isLeader;
                  return (
                    <button key={p.id} data-testid="player-row" data-player-id={p.id}
                      data-in-team={inProposed ? '1' : '0'} data-voted={voted ? '1' : '0'}
                      disabled={!clickable} onClick={() => togglePick(p.id)}
                      className={`min-w-0 rounded-2xl px-1 py-1.5 lg:py-2.5 border-2 transition flex flex-col items-center ${picked ? 'bg-[#F5B02E]/20 border-[#F5B02E] ring-2 ring-[#F5B02E]' : inProposed ? 'bg-[#1B2A45] border-[#F5B02E]' : 'bg-[#1B2A45] border-[#33415E]'} ${isTurnLeader ? 'ring-4 ring-amber-400 anim-turn-glow' : ''} ${!p.connected ? 'opacity-60' : ''}`}>
                      <span className="relative flex-none">
                        <span className={`block rounded-full overflow-hidden ${isTurnLeader ? 'ring-[3px] ring-[#F5B02E]' : ''}`}>
                          <span className="block lg:hidden"><PlayerAvatar avatarId={p.avatar} size={40} fallback={<MouseAvatar seed={p.id} size={40} state="awake" />} /></span>
                          <span className="hidden lg:block"><PlayerAvatar avatarId={p.avatar} size={56} fallback={<MouseAvatar seed={p.id} size={56} state="awake" />} /></span>
                        </span>
                        {isTurnLeader && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10"><IcoCrown size={16} /></span>}
                        {picked && <span className="absolute -top-1.5 -right-1.5 z-10 w-5 h-5 rounded-full bg-[#2E7CD6] border-2 border-white flex items-center justify-center"><IcoCheck size={11} className="text-white" /></span>}
                        <span className="absolute -bottom-1 -right-1 z-10"><TurnDot state={isTurnLeader ? 'turn' : (pub.stage === 'vote' && voted) || (pub.stage === 'mission' && inProposed && played) ? 'done' : 'idle'} size={20} /></span>
                        {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 w-3 h-3 rounded-full bg-green-500 border-2 border-[#1B2A45]" aria-hidden />}
                      </span>
                      <span className={`block font-extrabold text-[12px] lg:text-[15px] leading-tight truncate w-full text-center mt-1.5 lg:mt-2 ${TXT}`}>{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{!p.connected ? ` (${d.offline})` : ''}</span>
                    </button>
                  );
                })}
              </div>

              {/* Non-leader propose: gold banner over the table while
                  the leader picks on their stage screen. */}
              {pub.stage === 'propose' && !isLeader && (
                <div className="mt-2 rounded-[20px] border-2 border-[#F5B02E] bg-[#F5B02E]/10 px-3 py-2 flex items-center justify-center gap-2">
                  <IcoCrown size={18} />
                  <span className="disp font-extrabold text-[15px] text-[#FFFDF6] text-center">{d.leaderPicking(playerName(pub.leaderId))}</span>
                </div>
              )}
              {/* Latest event — ONE line with a kind mark (design
                  TR-Table). No history list, no "Diễn biến" panel. */}
              {feedText(pub.feed?.[0]) && (
                <div className={`mt-2 bg-[#1B2A45] border-2 border-[#33415E] rounded-2xl px-3 py-1.5 font-bold text-[13px] ${TXT_MUTED} flex items-center gap-2`}>
                  <span className="flex-none flex items-center">{feedIcon(pub.feed[0])}</span>
                  <span className="min-w-0">{feedText(pub.feed[0])}</span>
                </div>
              )}
              {/* Phone bottom bar: my role pill + Chat. Laptop keeps
                  the role pill in the chat rail header instead. */}
              {myRole && (
                <div className="lg:hidden flex items-center gap-2 mt-2">
                  <RolePill d={d} myRole={myRole} fellowNames={fellowNames} character={myCharacter} />
                  <span className="flex-1" />
                  <button className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-extrabold bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] push" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                    <IcoChat size={15} /> {d.chatBtn}
                    {unreadChat > 0 && <span className="bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-5 h-5 px-1 flex items-center justify-center">{unreadChat}</span>}
                  </button>
                </div>
              )}
              {chatPreviewBar}
            </div>
            {chatAside}
          </div>
            )}
            {/* Laptop stage sheet over the dimmed table. Stage tracks
                use distinct slot/dot testids here so the table's
                mission-slot / reject-dot stay unique in the DOM. */}
            {stageKind && isLaptop && (
              <StageSheet testId={stageKind === 'propose' ? 'propose-laptop' : stageKind === 'vote' ? 'vote-laptop' : stageKind === 'assassination' ? 'assassination-laptop' : 'mission-laptop'}>
                {stageKind === 'propose' && (
                  <ProposeStage d={d} pub={pub} teamPick={teamPick} teamSize={teamSize} myId={joined.playerId} onTogglePick={togglePick} migrating={migrating} slotTestId="stage-slot"
                    onConfirm={() => getNet().nightAction('proposeTeam', undefined, { teamIds: teamPick })} />
                )}
                {stageKind === 'vote' && (
                  <VoteStage d={d} pub={pub} leaderName={playerName(pub.leaderId)} iVoted={iVoted} migrating={migrating} slotTestId="stage-slot" dotTestId="stage-reject-dot"
                    onVote={choice => getNet().nightAction('vote', undefined, { choice })} avatarNode={avatarNode} playerName={playerName} />
                )}
                {stageKind === 'mission' && (
                  <MissionStage d={d} pub={pub} myMissionStage={myMissionStage} inTeam={inTeam} iPlayed={iPlayed} pickedCard={pickedCard} setPickedCard={setPickedCard} slotTestId="stage-slot"
                    myRole={myRole} needsTwoFails={needsTwoFails} migrating={migrating}
                    onPlay={card => getNet().nightAction('playMission', undefined, { card })} avatarNode={avatarNode} playerName={playerName} />
                )}
                {stageKind === 'assassination' && (
                  <AssassinationStage d={d} pub={pub} myId={joined.playerId} myRole={myRole} assassinId={assassinId}
                    marks={priv?.evilMarks ?? {}} myMark={priv?.myMark ?? null} pick={assassinPick} setPick={setAssassinPick} migrating={migrating} slotTestId="stage-slot"
                    onMark={id => getNet().nightAction('markAssassination', undefined, { targetId: id })}
                    onShoot={id => getNet().nightAction('assassinate', undefined, { targetId: id })}
                    avatarNode={avatarNode} playerName={playerName} />
                )}
              </StageSheet>
            )}
          </>
        )}

        {phase === 'results' && pub && (
          /* Results (2026-12-02 design TR-Results). Blocks stay
             separate — eyebrow / banner / track / roles / recap /
             actions — so Avalon's assassination phase + Merlin
             reveal can insert between banner and roles. The
             "Kết quả 5 nhiệm vụ" recap is kept (verified behaviour)
             even though the design board drops it. */
          <div className="max-w-md sm:max-lg:max-w-none lg:max-w-4xl mx-auto sm:max-lg:grid sm:max-lg:grid-cols-[1fr_1.15fr] sm:max-lg:gap-4 lg:grid lg:grid-cols-[1fr_1.15fr] lg:gap-6 lg:items-start">
            <div>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs [@media(max-height:700px)]:text-[11px] text-center lg:text-left">{d.results.toUpperCase()} · {d.sessionGame(pub.sessionGame).toUpperCase()}</p>
              <div className="hidden lg:flex justify-center mt-5">
                <span className={`w-[120px] h-[120px] rounded-[32px] border-[3px] flex items-center justify-center ${pub.winner === 'resistance' ? 'bg-[#2E7CD6]/15 border-[#2E7CD6]' : 'bg-[#C23B32]/15 border-[#C23B32]'}`}>
                  {isAvalon ? (pub.winner === 'resistance' ? <span className="text-[#7DB4F5]"><IcoShield size={64} /></span> : <span className="text-[#F87171]"><IcoDagger size={64} /></span>) : pub.winner === 'resistance' ? <IcoTorch size={64} /> : <IcoEye size={64} />}
                </span>
              </div>
              <div className={`mt-1.5 lg:mt-4 [@media(max-height:700px)]:mt-1 rounded-[24px] border-[3px] px-3 py-2 [@media(max-height:700px)]:py-1.5 sm:px-4 sm:py-3 flex items-center gap-3 ${pub.winner === 'resistance' ? 'border-[#2E7CD6] bg-[#2E7CD6]/15' : 'border-[#C23B32] bg-[#C23B32]/15'}`}>
                <span className={`flex-none w-10 h-10 [@media(max-height:700px)]:w-8 [@media(max-height:700px)]:h-8 sm:w-12 sm:h-12 lg:hidden rounded-2xl flex items-center justify-center ${pub.winner === 'resistance' ? 'bg-[#2E7CD6] text-white' : 'bg-[#C23B32] text-white'}`}>
                  {isAvalon ? (pub.winner === 'resistance' ? <IcoShield size={24} /> : <IcoDagger size={24} />) : pub.winner === 'resistance' ? <IcoTorch size={24} /> : <IcoEye size={24} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span data-testid="results-title" className={`disp block font-extrabold ${pub.players.length >= 9 ? 'text-lg' : 'text-xl'} [@media(max-height:700px)]:text-base sm:text-3xl lg:text-4xl leading-tight ${pub.winner === 'resistance' ? 'text-[#7DB4F5]' : 'text-[#F87171]'}`}>
                    {isAvalon ? (pub.winner === 'resistance' ? d.winnerGood : d.winnerEvil) : pub.winner === 'resistance' ? d.winnerResistance : d.winnerSpies}
                  </span>
                  <span className={`block font-bold text-xs sm:text-[13px] leading-tight sm:leading-snug ${TXT_MUTED}`}>
                    {isAvalon
                      ? pub.winReason === 'assassination-hit' ? d.winnerEvilAssassinSub
                        : pub.winReason === 'assassination-miss' ? d.winnerGoodMissSub
                          : pub.winner === 'resistance' ? d.winnerGoodSub : (pub.winReason === 'rejects' ? d.winnerEvilVotesSub : d.winnerEvilSub)
                      : pub.winner === 'resistance' ? d.winnerResistanceSub : (pub.rejectCount >= 5 ? d.winnerSpiesVotesSub : d.winnerSpiesSub)}
                  </span>
                </span>
              </div>
              <div className="lg:bg-[#1B2A45] lg:border-[3px] lg:border-[#33415E] lg:rounded-[24px] lg:px-3 lg:pb-2 lg:mt-3">
                <MissionTrack pub={pub} final compact={pub.players.length >= 8} wrapTestId="results-track" slotTestId="results-track-slot" />
              </div>
              {isAvalon && pub.assassination?.targetId && (
                <div data-testid="assassination-reveal" data-hit={pub.assassination.hit ? '1' : '0'}
                  className={`anim-award-pop mt-2 rounded-[24px] border-[3px] px-3 py-2.5 [@media(max-height:700px)]:py-1.5 flex items-center justify-center gap-3 ${pub.assassination.hit ? 'border-[#C23B32] bg-[#C23B32]/15' : 'border-[#2E7CD6] bg-[#2E7CD6]/15'}`}>
                  <span className="flex flex-col items-center gap-0.5 min-w-0">
                    <span className="w-11 h-11 [@media(max-height:700px)]:w-9 [@media(max-height:700px)]:h-9 rounded-full overflow-hidden ring-[3px] ring-[#C23B32] bg-[#1B2A45] flex items-center justify-center">{avatarNode(pub.assassination.assassinId ?? '', 40)}</span>
                    <span className="font-extrabold text-xs text-[#FFFDF6] max-w-[90px] truncate">{playerName(pub.assassination.assassinId)}</span>
                  </span>
                  <span className="flex flex-col items-center gap-0.5 flex-none">
                    <span className="text-[#F87171]"><IcoDagger size={26} /></span>
                    <span className={`disp font-extrabold text-sm [@media(max-height:700px)]:text-xs whitespace-nowrap ${pub.assassination.hit ? 'text-[#F87171]' : 'text-[#7DB4F5]'}`}>{pub.assassination.hit ? d.assassinationHit : d.assassinationMiss}</span>
                  </span>
                  <span className="flex flex-col items-center gap-0.5 min-w-0">
                    <span className={`w-11 h-11 [@media(max-height:700px)]:w-9 [@media(max-height:700px)]:h-9 rounded-full overflow-hidden ring-[3px] bg-[#1B2A45] flex items-center justify-center ${pub.assassination.hit ? 'ring-[#C23B32]' : 'ring-[#F5B02E]'}`}>{avatarNode(pub.assassination.targetId, 40)}</span>
                    <span className="font-extrabold text-xs text-[#FFFDF6] max-w-[90px] truncate">{playerName(pub.assassination.targetId)}</span>
                  </span>
                </div>
              )}
              <div className="hidden lg:block mt-4">
                {joined.isHost ? (
                  <div className="flex gap-2">
                    <button className={`${BTN} btn-amber flex-1`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] flex-1`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                  </div>
                ) : (
                  <p className={`text-center font-bold ${TXT_MUTED}`}>{d.waiting}</p>
                )}
              </div>
            </div>
            <div>
              <div className={`${PANEL} !rounded-[28px] p-2 sm:p-4 [@media(max-height:700px)]:p-1.5 mt-1.5 lg:mt-0 text-left ${TXT}`}>
                {/* Short viewports (125% zoom): roles go 2-column so
                    the whole results screen stays in one viewport. */}
                <div className={`${pub.players.length >= 9 ? 'space-y-0.5' : 'space-y-1'} [@media(max-height:700px)]:grid [@media(max-height:700px)]:grid-cols-2 [@media(max-height:700px)]:gap-1 [@media(max-height:700px)]:space-y-0`}>
                  {pub.players.map(p => {
                    const n = pub.players.length;
                    const compactRow = n >= 7;
                    const tightRow = n >= 9;
                    const av = tightRow ? 24 : compactRow ? 28 : 36;
                    return (
                      <div key={p.id} data-testid="results-player" data-player-id={p.id} data-role={p.role ?? ''} data-character={p.character ?? ''}
                        className={`flex items-center gap-2.5 [@media(max-height:700px)]:gap-1.5 font-bold rounded-2xl border-2 ${tightRow ? 'px-2 py-0' : compactRow ? 'px-2 py-0.5' : 'px-2.5 py-1'} [@media(max-height:700px)]:px-1.5 [@media(max-height:700px)]:py-0.5 ${p.role === 'spy' ? 'bg-[#C23B32]/10 border-[#C23B32]' : 'bg-[#2E7CD6]/10 border-[#2E7CD6]/60'}`}>
                        <span className={`flex-none rounded-full overflow-hidden ${p.role === 'spy' ? 'ring-[3px] ring-[#C23B32]' : 'ring-[3px] ring-[#2E7CD6]'}`}>
                          <PlayerAvatar avatarId={p.avatar} size={av} fallback={<MouseAvatar seed={p.id} size={av} state="awake" />} />
                        </span>
                        <span className={`flex-1 min-w-0 font-extrabold ${tightRow ? 'text-[13px]' : 'text-sm sm:text-base'} [@media(max-height:700px)]:text-[11px] leading-tight [@media(max-height:700px)]:leading-none break-words`}>{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        <span className={`flex-none inline-flex items-center gap-1 rounded-full ${tightRow ? 'px-1.5 text-[10px]' : 'px-2 text-[11px] sm:text-xs'} [@media(max-height:700px)]:px-1 py-0.5 font-extrabold border-2 whitespace-nowrap ${p.role === 'spy' ? 'border-[#C23B32] text-[#F87171] bg-[#C23B32]/10' : 'border-[#2E7CD6] text-[#7DB4F5] bg-[#2E7CD6]/10'}`}>
                          {isAvalon && p.character ? <CharacterIcon character={p.character} size={13} /> : p.role === 'spy' ? <IcoEye size={13} /> : <IcoTorch size={13} />} <span className="[@media(max-height:700px)]:hidden">{isAvalon && p.character ? charName(d, p.character) : p.role === 'spy' ? d.spy : d.resistance}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="disp font-extrabold text-base sm:text-lg [@media(max-height:700px)]:text-sm mt-1.5 [@media(max-height:700px)]:mt-0.5">{d.missionsRecap}</div>
                <div className={`mt-1 ${pub.players.length >= 9 ? 'space-y-0.5' : 'space-y-0.5 sm:space-y-1'} [@media(max-height:700px)]:space-y-0.5`}>
                  {pub.missions.map((m, i) => (
                    <div key={i} className={`flex items-center gap-2 rounded-2xl bg-[#0E1A2E] border-2 border-[#33415E] px-3 ${pub.players.length >= 9 ? 'py-0' : 'py-0.5'} [@media(max-height:700px)]:py-0 [@media(max-height:700px)]:px-2`}>
                      <span className={`flex-none ${pub.players.length >= 9 ? 'w-5 h-5' : 'w-6 h-6'} [@media(max-height:700px)]:w-4 [@media(max-height:700px)]:h-4 rounded-full flex items-center justify-center font-extrabold text-[13px] ${m.result === 'success' ? 'bg-[#2E7CD6] text-white' : m.result === 'fail' ? 'bg-[#C23B32] text-white' : 'bg-[#33415E] text-white'}`}>
                        {m.result === 'success' ? <IcoCheck size={13} /> : m.result === 'fail' ? <IcoCross size={13} /> : i + 1}
                      </span>
                      <span className={`flex-1 min-w-0 font-bold ${pub.players.length >= 9 ? 'text-[12px]' : 'text-[13px] sm:text-sm'} [@media(max-height:700px)]:text-[11px] leading-tight sm:leading-snug`}>{m.team.map(playerName).join(', ')}</span>
                      <span className={`flex-none font-extrabold text-xs ${m.result === 'success' ? 'text-[#7DB4F5]' : 'text-[#F87171]'}`}>
                        <span className="[@media(max-height:700px)]:hidden">{m.result === 'success' ? d.missionSuccess : m.result === 'fail' ? d.missionFail : '—'}</span>
                        {m.fails !== null && m.fails !== undefined ? ` (${d.failsCount(m.fails)})` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="lg:hidden">
                {joined.isHost ? (
                  pub.players.length >= 9 ? (
                    /* 9–10 players: side-by-side buttons keep the
                       results screen inside one viewport */
                    <div className="flex gap-2 mt-1.5 [@media(max-height:700px)]:mt-1">
                      <button className={`${BTN} btn-amber flex-1 !py-2.5 [@media(max-height:700px)]:!py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                      <button className={`${BTN} bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] flex-1 !py-2.5 [@media(max-height:700px)]:!py-2`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5 mt-1.5 [@media(max-height:700px)]:flex-row [@media(max-height:700px)]:gap-2">
                      <button className={`${BTN} btn-amber w-full !py-3 [@media(max-height:700px)]:flex-1 [@media(max-height:700px)]:!py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                      <button className={`${BTN} bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] w-full !py-2.5 [@media(max-height:700px)]:flex-1`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                    </div>
                  )
                ) : (
                  <p className={`text-center font-bold ${TXT_MUTED} mt-2`}>{d.waiting}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {showRoleReveal && myRole && pub && (
          <RoleRevealOverlay role={myRole} d={d} character={myCharacter}
            avatar={<PlayerAvatar avatarId={me?.avatar} size={88} fallback={<MouseAvatar seed={joined.playerId} size={88} state="awake" />} />}
            fellowSpies={(priv?.fellowSpies ?? []).map(id => {
              const fp = pub.players.find(x => x.id === id);
              return { id, name: fp?.name ?? '', avatar: <PlayerAvatar avatarId={fp?.avatar} size={48} fallback={<MouseAvatar seed={id} size={48} state="awake" />} /> };
            })}
            seenEvil={(priv?.seenEvilIds ?? []).map(id => {
              const fp = pub.players.find(x => x.id === id);
              return { id, name: fp?.name ?? '', avatar: <PlayerAvatar avatarId={fp?.avatar} size={48} fallback={<MouseAvatar seed={id} size={48} state="awake" />} /> };
            })}
            percivalPair={(priv?.percivalPair ?? []).map(id => {
              const fp = pub.players.find(x => x.id === id);
              return { id, name: fp?.name ?? '', avatar: <PlayerAvatar avatarId={fp?.avatar} size={48} fallback={<MouseAvatar seed={id} size={48} state="awake" />} /> };
            })}
            roleSplit={roleSplit}
            onSeen={() => setRoleDismissedEntry(roleEntry)} />
        )}

        {showVoteReveal && voteSnap && pub && (
          <VoteRevealOverlay d={d} leaderName={playerName(voteSnap.leaderId)}
            team={voteSnap.team.map(id => ({ id, name: playerName(id), avatar: avatarNode(id, 36) }))}
            votes={pub.players.filter(p => voteSnap.votes[p.id]).map(p => ({ id: p.id, name: p.name, avatar: avatarNode(p.id, 36), choice: voteSnap.votes[p.id] }))}
            onDone={() => setVoteDismissedEntry(voteEntry)} />
        )}

        {showMissionResult && missionSnap && pub && (
          <MissionResultOverlay d={d} pub={pub} isLaptop={isLaptop}
            missionNo={missionSnap.missionNo} fails={missionSnap.fails} teamSize={missionSnap.teamSize}
            failed={missionSnap.failed} resWins={resWins} spyWins={spyWins}
            onDone={() => setMissionDismissedEntry(missionEntry)} />
        )}

        {showHelp && <HelpModal d={d} isAvalon={isAvalon} onClose={() => setShowHelp(false)} />}
        <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={RES_REACTIONS} />
      </div>
    </div>
  );
}
