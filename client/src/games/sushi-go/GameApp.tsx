import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { RollingNumber, flyTo, haptic, stagger, TurnDot } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel, IcoCheck, IcoClose } from '../../platform/ui';
import { CatAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS } from '../../../../games/sushi-go/logic';
import type { Card, Kind } from '../../../../games/sushi-go/logic';

const SESSION_KEY = 'ct_guest_session:sushi-go';
const SUSHI_REACTIONS = ['🍣', '🍮', '🥢', '🤔', '👍', '😋', '🔥', '😹'];

/* ---------- Sushi Go! design v56 (file Sushigo.html) ----------
 *  Dark warm-brown theme: page #2B1512, panels #432019 / border #7A3A2C,
 *  amber #F5B02E, coral #FF8A65, cream text #FFF3CF, muted #D8CDB4. */
const BG = '#2B1512';
const AMBER = '#F5B02E';
const PANEL_CLS = 'rounded-[20px] bg-[#432019] border-2 border-[#7A3A2C]';
const INP_DARK = 'w-full px-4 py-3 font-bold mt-1 rounded-2xl bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF] placeholder:text-[#D8CDB4]';
function IcoClock({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
    </svg>
  );
}
function IcoPlus({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function IcoChevron({ dir = 'left', size = 18 }: { dir?: 'left' | 'right'; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {dir === 'left' ? <path d="M15 5 8 12l7 7" /> : <path d="M9 5l7 7-7 7" />}
    </svg>
  );
}
/** Viewport flags for card sizing (2026-12-02 redesign): laptop hands
 *  use bigger cards; short viewports (125% zoom) shrink them so a
 *  10-card hand still fits one screen. */
function useViewportFlags() {
  const [flags, setFlags] = useState(() => ({
    lg: typeof window !== 'undefined' && window.innerWidth >= 1024,
    short: typeof window !== 'undefined' && window.innerHeight <= 700,
  }));
  useEffect(() => {
    const on = () => setFlags({ lg: window.innerWidth >= 1024, short: window.innerHeight <= 700 });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return flags;
}
function IcoCrown({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={AMBER} stroke="#0B0918" strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" />
    </svg>
  );
}
/** Uno-hotfix: the pudding glyph is an inline SVG now (same size as
 *  the glyph it replaces). Reactions + quick-chat keep their emoji. */
function IcoPudding({ size = 14, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M4 11 h16 l-1.2 7.2 a2.5 2.5 0 0 1 -2.5 2.1 H7.7 a2.5 2.5 0 0 1 -2.5 -2.1 Z" fill="#F5C66B" stroke="#7A3A2C" strokeWidth="1.5" strokeLinejoin="round" />
      <ellipse cx="12" cy="11" rx="8" ry="2.6" fill="#E8A33D" stroke="#7A3A2C" strokeWidth="1.2" />
      <circle cx="12" cy="7" r="2.4" fill="#C23B32" stroke="#7A3A2C" strokeWidth="1" />
    </svg>
  );
}
/** Inline pudding count (SVG + ×N) for score lines. */
function PudCount({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5"><IcoPudding size={12} /> ×{n}</span>
  );
}
/** v60: emoji that acted as text/decoration are SVG icons instead
 *  (speaker / chat bubble / link). The pudding count is an SVG too. */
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
function IcoChat({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z" />
    </svg>
  );
}
function IcoLink({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
      <path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
    </svg>
  );
}
/** v60: the pass-direction arrow is a moving icon, not words
 *  (anim-arrow-l/r nudges it along the pass direction). */
function PassArrow({ dir }: { dir: 'left' | 'right' }) {
  return (
    <span className={dir === 'left' ? 'anim-arrow-l' : 'anim-arrow-r'} aria-hidden>
      <svg width="26" height="18" viewBox="0 0 26 18" fill="none" stroke="#F5B02E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        {dir === 'left' ? <path d="M25 9 H3 M9 3 L3 9 L9 15" /> : <path d="M1 9 H23 M17 3 L23 9 L17 15" />}
      </svg>
    </span>
  );
}
// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second (A3). v60: a soft
// tick sounds on each of the last 5 seconds.
function TimerPill({ endsAt, muted }: { endsAt: number | null | undefined; muted: boolean }) {
  const [secs, setSecs] = useState<number | null>(() => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null));
  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    if (!endsAt) { setSecs(null); return; }
    const tick = () => {
      const s = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecs(s);
      if (s > 0 && s <= 5 && lastTick.current !== s) { lastTick.current = s; sfx('tick', muted); }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endsAt, muted]);
  if (secs === null || secs === undefined) return null;
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#432019] border-2 border-[#F5B02E] text-[#F5B02E]`}><IcoClock size={15} /> {label}</span>;
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';

/* ---------- Sushi Go! cards: flat SVG food illustrations per kind
 *  (same approach as MeoCard / Coup portraits — characteristic art,
 *  readable at card size), on a coloured top with a cream ability box. */
const CARD_GRADIENTS: Record<Kind, [string, string]> = {
  tempura: ['#A855F7', '#581C87'], sashimi: ['#22C55E', '#14532D'], dumpling: ['#3B82F6', '#1E3A8A'],
  maki1: ['#EF4444', '#7F1D1D'], maki2: ['#EF4444', '#7F1D1D'], maki3: ['#EF4444', '#7F1D1D'],
  salmon: ['#F59E0B', '#78350F'], squid: ['#F59E0B', '#78350F'], egg: ['#F59E0B', '#78350F'],
  pudding: ['#EC4899', '#831843'], wasabi: ['#84CC16', '#365314'], chopsticks: ['#94A3B8', '#334155'],
};
const cardGradient = (kind: Kind) => `linear-gradient(165deg, ${CARD_GRADIENTS[kind][0]}, ${CARD_GRADIENTS[kind][1]})`;
function MakiRoll({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#1F2937" stroke="#111827" strokeWidth="2" />
      <circle cx={cx} cy={cy} r={r * 0.72} fill="#FFFBEB" />
      <circle cx={cx} cy={cy} r={r * 0.4} fill="#FB923C" />
      <circle cx={cx} cy={cy} r={r * 0.16} fill="#65A30D" />
    </g>
  );
}
function NigiriBase({ top, stripe }: { top: string; stripe?: string }) {
  return (
    <g>
      <rect x="16" y="58" width="68" height="26" rx="7" fill="#FFFBEB" stroke="#D6C9A8" strokeWidth="2" />
      <path d="M22 62 h56 M22 70 h56 M22 78 h56" stroke="#E5DCC0" strokeWidth="2" />
      <rect x="14" y="36" width="72" height="24" rx="10" fill={top} stroke="rgba(43,32,22,0.35)" strokeWidth="2" />
      {stripe && <path d="M28 38 L36 58 M46 38 L54 58 M64 38 L72 58" stroke={stripe} strokeWidth="4" strokeLinecap="round" />}
    </g>
  );
}
function SushiArt({ kind, size = 44 }: { kind: Kind; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 100 100', 'aria-hidden': true } as const;
  if (kind === 'tempura') return (
    <svg {...common}>
      <path d="M16 66 Q20 30 52 24 Q80 22 86 48 Q88 64 74 68 Q48 74 28 72 Q16 72 16 66 Z" fill="#F59E0B" stroke="#B45309" strokeWidth="3" strokeLinejoin="round" />
      <path d="M34 34 Q38 50 34 66 M52 28 Q56 48 52 70 M68 30 Q72 48 68 66" fill="none" stroke="#FDE68A" strokeWidth="3" strokeLinecap="round" />
      <path d="M84 48 L94 40 M84 54 L96 52 M84 60 L94 66" stroke="#FDE68A" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
  if (kind === 'sashimi') return (
    <svg {...common}>
      <g stroke="#BE123C" strokeWidth="2" strokeLinejoin="round">
        <rect x="14" y="34" width="20" height="40" rx="8" fill="#FB7185" transform="rotate(-14 24 54)" />
        <rect x="38" y="28" width="20" height="44" rx="8" fill="#F43F5E" transform="rotate(0 48 50)" />
        <rect x="62" y="34" width="20" height="40" rx="8" fill="#FB7185" transform="rotate(14 72 54)" />
      </g>
      <path d="M24 42 L30 66 M48 36 L48 64 M72 42 L66 66" stroke="#FFE4E6" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
  if (kind === 'dumpling') return (
    <svg {...common}>
      <path d="M14 62 Q50 18 86 62 Q86 74 72 74 L28 74 Q14 74 14 62 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="3" strokeLinejoin="round" />
      <path d="M30 48 Q34 38 40 34 M46 40 Q50 30 56 28 M62 40 Q68 32 74 30" fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M28 62 Q50 70 72 62" fill="none" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
  if (kind === 'maki1') return (<svg {...common}><MakiRoll cx={50} cy={52} r={34} /></svg>);
  if (kind === 'maki2') return (
    <svg {...common}>
      <MakiRoll cx={32} cy={52} r={26} /><MakiRoll cx={70} cy={52} r={26} />
    </svg>
  );
  if (kind === 'maki3') return (
    <svg {...common}>
      <MakiRoll cx={30} cy={36} r={22} /><MakiRoll cx={70} cy={36} r={22} /><MakiRoll cx={50} cy={70} r={22} />
    </svg>
  );
  if (kind === 'salmon') return (<svg {...common}><NigiriBase top="#FB923C" stripe="#FFEDD5" /></svg>);
  if (kind === 'squid') return (<svg {...common}><NigiriBase top="#F9A8D4" stripe="#FCE7F3" /></svg>);
  if (kind === 'egg') return (<svg {...common}><NigiriBase top="#FDE047" stripe="#A16207" /></svg>);
  if (kind === 'pudding') return (
    <svg {...common}>
      <path d="M24 44 L76 44 L70 78 Q69 84 62 84 L38 84 Q31 84 30 78 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 44 L76 44 L76 52 Q50 60 24 52 Z" fill="#B45309" />
      <path d="M38 56 Q38 66 34 70 M58 56 Q58 64 62 68" fill="none" stroke="#B45309" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="50" cy="88" rx="30" ry="4" fill="#E5DCC0" />
    </svg>
  );
  if (kind === 'wasabi') return (
    <svg {...common}>
      <path d="M50 22 Q72 22 78 44 Q84 66 66 76 Q50 84 34 76 Q16 66 22 44 Q28 22 50 22 Z" fill="#65A30D" stroke="#3F6212" strokeWidth="3" strokeLinejoin="round" />
      <path d="M38 38 Q44 50 40 64 M54 34 Q60 48 56 66" fill="none" stroke="#3F6212" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M34 30 Q40 26 46 28" fill="none" stroke="#A3E635" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
  // chopsticks
  return (
    <svg {...common}>
      <g strokeLinecap="round">
        <rect x="42" y="10" width="7" height="80" rx="3.5" fill="#D97706" transform="rotate(10 45 50)" />
        <rect x="54" y="10" width="7" height="80" rx="3.5" fill="#B45309" transform="rotate(-8 57 50)" />
      </g>
      <circle cx="50" cy="88" r="5" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
    </svg>
  );
}
const CARD_SHADOW = '0 3px 0 rgba(43,32,22,0.9), 0 10px 22px rgba(0,0,0,0.35)';
function cardLabel(d: any, card: Card): string {
  return card.kind === 'tempura' ? d.cardTempura : card.kind === 'sashimi' ? d.cardSashimi
    : card.kind === 'dumpling' ? d.cardDumpling : card.kind === 'maki1' ? d.cardMaki1
    : card.kind === 'maki2' ? d.cardMaki2 : card.kind === 'maki3' ? d.cardMaki3
    : card.kind === 'salmon' ? d.cardSalmon : card.kind === 'squid' ? d.cardSquid
    : card.kind === 'egg' ? d.cardEgg : card.kind === 'pudding' ? d.cardPudding
    : card.kind === 'wasabi' ? d.cardWasabi : d.cardChopsticks;
}
/** Short name printed ON the card face (design v58: "Cá hồi", "Mực",
 *  "Trứng", "Maki" — the full "Salmon Nigiri" never fits an 86px card). */
function cardShort(d: any, card: Card): string {
  return card.kind === 'tempura' ? d.shortTempura : card.kind === 'sashimi' ? d.shortSashimi
    : card.kind === 'dumpling' ? d.shortDumpling
    : (card.kind === 'maki1' || card.kind === 'maki2' || card.kind === 'maki3') ? d.shortMaki
    : card.kind === 'salmon' ? d.shortSalmon : card.kind === 'squid' ? d.shortSquid
    : card.kind === 'egg' ? d.shortEgg : card.kind === 'pudding' ? d.shortPudding
    : card.kind === 'wasabi' ? d.shortWasabi : d.shortChopsticks;
}
/** Circled point/icon badge on the card face (design v58): nigiri points,
 *  maki icon count, wasabi x3. */
function cardBadge(kind: Kind): string | null {
  return kind === 'salmon' ? '2' : kind === 'squid' ? '3' : kind === 'egg' ? '1'
    : kind === 'maki1' ? '1' : kind === 'maki2' ? '2' : kind === 'maki3' ? '3'
    : kind === 'wasabi' ? '×3' : null;
}
function cardAbility(d: any, card: Card): string {
  return card.kind === 'tempura' ? d.abTempura : card.kind === 'sashimi' ? d.abSashimi
    : card.kind === 'dumpling' ? d.abDumpling : card.kind === 'maki1' ? d.abMaki1
    : card.kind === 'maki2' ? d.abMaki2 : card.kind === 'maki3' ? d.abMaki3
    : card.kind === 'salmon' ? d.abSalmon : card.kind === 'squid' ? d.abSquid
    : card.kind === 'egg' ? d.abEgg : card.kind === 'pudding' ? d.abPudding
    : card.kind === 'wasabi' ? d.abWasabi : d.abChopsticks;
}
function cardHint(d: any, card: Card): string {
  return card.kind === 'tempura' ? d.hintTempura : card.kind === 'sashimi' ? d.hintSashimi
    : card.kind === 'dumpling' ? d.hintDumpling : card.kind === 'maki1' ? d.hintMaki1
    : card.kind === 'maki2' ? d.hintMaki2 : card.kind === 'maki3' ? d.hintMaki3
    : card.kind === 'salmon' ? d.hintSalmon : card.kind === 'squid' ? d.hintSquid
    : card.kind === 'egg' ? d.hintEgg : card.kind === 'pudding' ? d.hintPudding
    : card.kind === 'wasabi' ? d.hintWasabi : d.hintChopsticks;
}
/** All 12 kinds, for the card guide. */
const ALL_KINDS: Kind[] = ['tempura', 'sashimi', 'dumpling', 'maki1', 'maki2', 'maki3', 'salmon', 'squid', 'egg', 'pudding', 'wasabi', 'chopsticks'];
/** A Sushi Go! card in the real-card style (MeoCard's shape, SVG art).
 *  v60: names always fit (short names + no truncation at 10–11px).
 *  L1 fix (2026-12-01): the lg/xl panel cards show the FULL ability text
 *  ("1 điểm — ×3 nếu chấm wasabi.", "1/2/3/4/5+ lá = 1/3/6/10/15 điểm."),
 *  which never fits one 11px nowrap line in a 118px card — the old
 *  whitespace-nowrap + overflow-hidden clipped it mid-word ("…nếu c…").
 *  Panel cards now wrap at 10px, up to 3 lines. Grid/md/sm cards keep
 *  the short hint on one nowrap line (their strings are ≤12 chars). */
function SushiCard({ kind, name, ability, size = 'md', dipped = false }: {
  kind: Kind; name: string; ability: string; size?: 'xs' | 'sm' | 'md' | 'lg' | 'grid' | 'xl'; dipped?: boolean;
}) {
  const w = size === 'lg' ? 'w-[118px]' : size === 'xl' ? 'w-[140px]' : size === 'sm' ? 'w-[72px]' : size === 'xs' ? 'w-[64px]' : size === 'grid' ? 'w-[86px]' : 'w-[100px]';
  const artH = size === 'lg' ? 'h-[92px]' : size === 'xl' ? 'h-[108px]' : size === 'sm' ? 'h-[58px]' : size === 'xs' ? 'h-[46px]' : size === 'grid' ? 'h-[64px]' : 'h-[72px]';
  const nameCls = size === 'grid' ? 'text-[10px]' : size === 'sm' ? 'text-[9px]' : size === 'xs' ? 'text-[8px]' : 'text-[11px]';
  const showMiniIcon = size !== 'sm' && size !== 'grid' && size !== 'xs';
  const abCls = size === 'sm' ? 'text-[8px] leading-[1.15] whitespace-nowrap'
    : size === 'xs' ? 'text-[8px] leading-[1.15] whitespace-nowrap'
    : (size === 'lg' || size === 'xl') ? 'text-[10px] leading-[1.25]'
    : 'text-[11px] leading-[1.2] whitespace-nowrap';
  const abClamp = (size === 'grid' || size === 'xs') ? '' : (size === 'lg' || size === 'xl') ? 'line-clamp-3' : 'line-clamp-2';
  const badge = cardBadge(kind);
  const badgeCls = (size === 'sm' ? 'h-4 text-[9px]' : size === 'xs' ? 'h-3.5 text-[8px]' : 'h-5 text-[10px]') + (badge === '×3' ? ' px-1' : size === 'sm' ? ' w-4' : size === 'xs' ? ' w-3.5' : ' w-5');
  return (
    <span className={`relative inline-flex flex-none flex-col overflow-hidden rounded-xl border-[3px] border-[#2B2016] ${w}`} style={{ background: cardGradient(kind), boxShadow: CARD_SHADOW }}>
      <span className="flex items-center gap-1 px-1.5 pt-1 pb-0.5">
        {showMiniIcon && <span className="flex-none w-[18px] h-[18px] rounded-full bg-white/25 border border-white/60 flex items-center justify-center overflow-hidden"><SushiArt kind={kind} size={14} /></span>}
        <span className={`disp font-extrabold text-white truncate ${nameCls}`}>{name}</span>
        {dipped && <span className="flex-none ml-auto bg-[#0E7C6B] text-white text-[10px] font-extrabold rounded-full px-1.5 py-px border border-white/70">×3</span>}
      </span>
      <span className={`relative flex items-center justify-center mx-1.5 rounded-lg overflow-hidden border-2 border-white/70 bg-[#FFFBef] ${artH}`}>
        {badge && <span className={`absolute left-1 top-1 z-10 rounded-full bg-white border-2 border-[#2B2016] text-[#2B2016] font-extrabold flex items-center justify-center ${badgeCls}`}>{badge}</span>}
        <SushiArt kind={kind} size={size === 'lg' ? 76 : size === 'xl' ? 88 : size === 'sm' ? 44 : size === 'xs' ? 36 : size === 'grid' ? 50 : 56} />
      </span>
      {/* v60: grid strips run edge-to-edge (mx-0.5) so the 12-char
          11px hints ("nhất+6·nhì+3") fit without clipping. */}
      <span className={`${(size === 'grid' || size === 'xs' || size === 'sm') ? 'mx-0.5 px-0.5' : 'mx-1.5 px-1'} mt-1 mb-1 rounded-md bg-[#FFFBef] text-[#2B2016] font-bold text-center py-0.5 ${abCls} ${abClamp}`}>{ability}</span>
    </span>
  );
}
/** Face-down card back for the deal animation (v60): 10 backs fly in
 *  staggered from the centre, then flip face-up. Same footprint as
 *  the grid card so the hand never shifts when it flips. */
function SushiCardBack({ size = 'grid' }: { size?: 'xs' | 'sm' | 'md' | 'lg' | 'grid' | 'xl' }) {
  const w = size === 'lg' ? 'w-[118px]' : size === 'xl' ? 'w-[140px]' : size === 'sm' ? 'w-[72px]' : size === 'xs' ? 'w-[64px]' : size === 'grid' ? 'w-[86px]' : 'w-[100px]';
  const artH = size === 'lg' ? 'h-[92px]' : size === 'xl' ? 'h-[108px]' : size === 'sm' ? 'h-[58px]' : size === 'xs' ? 'h-[46px]' : size === 'grid' ? 'h-[64px]' : 'h-[72px]';
  return (
    <span className={`relative inline-flex flex-none flex-col overflow-hidden rounded-xl border-[3px] border-[#2B2016] ${w}`} style={{ background: 'linear-gradient(165deg, #7A3A2C, #2B1512)', boxShadow: CARD_SHADOW }}>
      <span className="flex items-center justify-center px-1.5 pt-1 pb-0.5">
        <span className="disp font-extrabold text-[#F5B02E] text-[10px] tracking-wide">SUSHI GO!</span>
      </span>
      <span className={`relative flex items-center justify-center mx-1.5 rounded-lg overflow-hidden border-2 border-[#F5B02E]/70 bg-[#432019] ${artH}`}>
        <span className="w-[38px] h-[38px] rounded-full bg-[#F5B02E] border-2 border-[#2B2016] flex items-center justify-center overflow-hidden"><SushiArt kind="salmon" size={30} /></span>
      </span>
      <span className="mx-1.5 mt-1 mb-1 rounded-md bg-[#432019] text-[#F5B02E] font-bold text-center px-1 py-0.5 text-[11px] leading-[1.2] whitespace-nowrap">• • •</span>
    </span>
  );
}
/** The 5-card fan from the design (landing / lobby + round-end art panels). */
function CardFan({ d, size = 'md', overlap = '-space-x-6' }: { d: any; size?: 'md' | 'lg'; overlap?: string }) {
  const cards: { kind: Kind; rot: string }[] = [
    { kind: 'tempura', rot: 'rotate-[-12deg] translate-y-1' },
    { kind: 'salmon', rot: 'rotate-[-6deg]' },
    { kind: 'wasabi', rot: 'z-10' },
    { kind: 'pudding', rot: 'rotate-[6deg]' },
    { kind: 'maki3', rot: 'rotate-[12deg] translate-y-1' },
  ];
  return (
    <div className={`flex justify-center items-end ${overlap}`}>
      {cards.map((c, i) => (
        // v60: cards deal in staggered (inner wrapper — the outer span
        // carries the fan rotation, anim-deal-in would flatten it).
        <span key={c.kind} className={c.rot}>
          <span className="anim-deal-in block" style={{ animationDelay: stagger(i) }}>
            <SushiCard kind={c.kind} name={cardShort(d, { id: '', kind: c.kind } as Card)} ability={cardHint(d, { id: '', kind: c.kind } as Card)} size={size} />
          </span>
        </span>
      ))}
    </div>
  );
}
/** Group a tableau by kind for the compact rows (keeps the dipped flag
 *  per nigiri so a ×3 still reads). */
function groupTableau(tableau: Card[], dipped: string[]) {
  const groups: { kind: Kind; count: number; dippedCount: number }[] = [];
  for (const c of tableau) {
    const g = groups.find(x => x.kind === c.kind);
    if (g) { g.count++; if (dipped.includes(c.id)) g.dippedCount++; }
    else groups.push({ kind: c.kind, count: 1, dippedCount: dipped.includes(c.id) ? 1 : 0 });
  }
  return groups;
}
/** Portrait mini-card for a tableau group (2026-12-02 design): gradient
 *  card face + art, ×N count under it, ×3 dip badge on the corner. */
function MiniTile({ kind, count, dippedCount, size = 'md', dipTestId = false }: {
  kind: Kind; count: number; dippedCount: number; size?: 'sm' | 'md'; dipTestId?: boolean;
}) {
  const w = size === 'md' ? 'w-[46px]' : 'w-[30px]';
  const h = size === 'md' ? 'h-[60px]' : 'h-[40px]';
  const art = size === 'md' ? 36 : 22;
  return (
    <span className="flex-none text-center">
      <span className={`relative block ${w} ${h} rounded-lg border-2 border-white/70 overflow-hidden mx-auto flex items-center justify-center ${kind === 'chopsticks' ? 'anim-chop-wobble' : ''}`} style={{ background: cardGradient(kind) }}>
        <SushiArt kind={kind} size={art} />
        {dippedCount > 0 && (
          <span key={dippedCount} {...(dipTestId ? { 'data-testid': 'wasabi-x3' } : {})}
            className={`anim-num-bounce absolute right-0.5 top-0.5 rounded-full bg-[#0E7C6B] text-white font-extrabold border border-white/80 ${size === 'md' ? 'text-[9px] px-1' : 'text-[7px] px-0.5'}`}>×3</span>
        )}
      </span>
      <span className={`block disp font-extrabold text-[#F5B02E] ${size === 'md' ? 'text-xs mt-0.5' : 'text-[10px] leading-tight'}`}>×{count}</span>
    </span>
  );
}
function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const vp = useViewportFlags();
  const compact = vp.short || (typeof window !== 'undefined' && window.innerHeight <= 760);
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3" onClick={onClose}>
      <div className={`${PANEL_CLS} relative max-w-lg w-full text-[#FFF3CF] p-4 sm:p-5 [@media(max-height:700px)]:p-3`} onClick={e => e.stopPropagation()} data-testid="help-modal">
        <button className="absolute right-3 top-3 w-9 h-9 rounded-full bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF] flex items-center justify-center push" onClick={onClose} aria-label={d.close} title={d.close}><IcoClose size={16} /></button>
        <h2 className="text-2xl [@media(max-height:700px)]:text-xl font-extrabold mb-0.5 pr-10">{page === 0 ? d.how : d.cardGuide}</h2>
        <p className="font-bold text-sm text-[#D8CDB4] mb-3 [@media(max-height:700px)]:mb-2">{d.howSub}</p>
        {page === 0 ? (
          <ol className="space-y-2 text-left text-[15px] leading-snug list-decimal pl-5 marker:font-extrabold marker:text-[#F5B02E]">
            {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
          </ol>
        ) : (
          <div className="grid grid-cols-3 [@media(max-height:700px)]:grid-cols-4 gap-2 [@media(max-height:700px)]:gap-1.5">
            {ALL_KINDS.map(k => (
              <div key={k} className="text-center">
                <SushiCard kind={k} name={cardShort(d, { id: '', kind: k } as Card)} ability={cardHint(d, { id: '', kind: k } as Card)} size={compact ? 'xs' : 'sm'} />
                {/* Short viewports: the tutorial page already spells out
                    every scoring rule; captions would overflow the modal. */}
                <span className="block font-bold text-[10px] leading-tight text-[#D8CDB4] mt-1 [@media(max-height:760px)]:hidden">{cardAbility(d, { id: '', kind: k } as Card)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 mt-4 [@media(max-height:700px)]:mt-2.5">
          <button data-testid="help-prev" disabled={page === 0} aria-label="prev"
            className="w-11 h-11 flex-none rounded-full bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF] flex items-center justify-center push disabled:opacity-30"
            onClick={() => setPage(0)}><IcoChevron dir="left" /></button>
          <span className="flex-1 flex items-center justify-center gap-1.5" aria-hidden>
            {[0, 1].map(i => <span key={i} className={`w-2.5 h-2.5 rounded-full ${page === i ? 'bg-[#F5B02E]' : 'bg-[#7A3A2C]'}`} />)}
          </span>
          {page === 0 ? (
            <button data-testid="help-next" className={`${BTN} btn-amber flex-none !py-2.5`} onClick={() => setPage(1)}>{d.cardGuide}</button>
          ) : (
            <button className={`${BTN} btn-amber flex-none !py-2.5`} onClick={onClose}>{d.gotIt}</button>
          )}
          <button data-testid="help-next-arrow" disabled={page === 1} aria-label="next"
            className="w-11 h-11 flex-none rounded-full bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF] flex items-center justify-center push disabled:opacity-30"
            onClick={() => setPage(1)}><IcoChevron dir="right" /></button>
        </div>
      </div>
    </div>
  );
}

function Confetti() {
  const colors = ['#F5B02E', '#C23B32', '#0E7C6B', '#2E7CD6', '#7C4DBD', '#FFFBef'];
  const pieces = Array.from({ length: 24 }, (_, i) => ({
    left: (i * 41) % 100, delay: (i % 7) * 0.35, dur: 2.6 + (i % 5) * 0.5,
    color: colors[i % colors.length], rotate: (i * 53) % 360, w: 8 + (i % 3) * 3,
  }));
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden>
      {pieces.map((p, i) => (
        <span key={i} className="absolute top-0" style={{
          left: `${p.left}%`, width: p.w, height: p.w * 0.6, background: p.color,
          animation: `fall ${p.dur}s linear ${p.delay}s infinite`, transform: `rotate(${p.rotate}deg)`,
        }} />
      ))}
    </div>
  );
}

export default function SushiGoApp() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const d = t(lang);
  const [name, setName] = useState(() => sessionStorage.getItem('ct_name') || '');
  const [roomCodeInput, setRoomCodeInput] = useState(() => new URLSearchParams(location.search).get('room') || '');
  const [forceCreate, setForceCreate] = useState(false);
  const joinMode = !forceCreate && roomCodeInput.trim().length >= 4;
  const inviteCode = (() => { const r = new URLSearchParams(location.search).get('room'); return r ? r.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) : ''; })();
  const inviteMode = !!inviteCode && !forceCreate;
  const vp = useViewportFlags();
  const handSize: 'xs' | 'grid' | 'lg' = vp.short ? 'xs' : vp.lg ? 'lg' : 'grid';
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
  const [linkCopied, setLinkCopied] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [useChop, setUseChop] = useState(false);
  // v60: deal/flip state + fly refs. `dealt` false = hand shows backs;
  // `flipOn` true = face-up cards replay the flip once after dealing.
  const [dealt, setDealt] = useState(true);
  const [flipOn, setFlipOn] = useState(false);
  const dealKeyRef = useRef('');
  const handCardRefs = useRef(new Map<string, HTMLButtonElement>());
  const tableauRef = useRef<HTMLDivElement | null>(null);
  const flyingRef = useRef(false);
  // v60: round-end sequential reveal — how many of the 6 categories
  // (Tempura → Sashimi → Dumpling → Maki → Nigiri → Pudding) are shown.
  const [revealedCats, setRevealedCats] = useState(0);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  const netRef = useRef<Net | null>(null);
  const toggleGuard = useRef(0);
  const voiceRef = useRef<VoiceHandle | null>(null);
  const [voiceSpeaker, setVoiceSpeaker] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMic, setVoiceMic] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(new Set());
  const autoVoiceRef = useRef('');
  const voiceOptOutRef = useRef(false);
  const phase = pub?.phase ?? 'lobby';
  // v60: round-turn signature — a new round (turn 1) re-deals, later
  // turns slide the passed hand in.
  const roundTurnKey = `${pub?.round ?? 0}-${pub?.turnCount ?? 0}`;

  const me = pub?.players.find(p => p.id === joined?.playerId);
  const myHand = priv?.myHand ?? [];
  // Who receives MY hand after this pick (logic.ts: passing left, player
  // i receives from i+1, so my hand travels to i−1; right → i+1). The
  // receiver's cell carries the badge so the pass target is a person,
  // not an abstract arrow. No badge on the final card (no pass follows).
  const receiverId = (() => {
    if (!pub || pub.phase !== 'playing' || myHand.length <= 1) return null;
    const n = pub.players.length;
    const myIdx = pub.players.findIndex(p => p.id === joined?.playerId);
    if (myIdx < 0 || n < 2) return null;
    return pub.players[pub.passDirection === 'left' ? (myIdx - 1 + n) % n : (myIdx + 1) % n].id;
  })();
  const myPick = priv?.myPick ?? null;
  const iPicked = !!myPick;
  const chopAvailable = !!priv?.hasChopsticks && myHand.length >= 2 && !iPicked;
  const maxSelect = useChop && chopAvailable ? 2 : 1;
  const canPickNow = phase === 'playing' && !iPicked && myHand.length > 0;
  const confirmReady = canPickNow && selected.length === maxSelect;
  /** 2026-12-02 design: chopsticks mode and the picked/wait state are
   *  stage screens (phone full-screen, laptop sheet over the dimmed
   *  table) instead of in-flow panels. */
  const stageActive = phase === 'playing' && (iPicked || (useChop && chopAvailable));
  const stillPickingCount = pub ? pub.players.filter(p => !pub.picksMade.includes(p.id)).length : 0;
  /** v60: backs show while dealing — including the single render
   *  between a new round arriving and the deal effect running. */
  const showBacks = !dealt || (pub?.turnCount === 1 && dealKeyRef.current !== roundTurnKey);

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
          // A GAME_STARTED rejection can also arrive AFTER 'joined' (the
          // host lets a mid-game rejoin through the gate, then finds the
          // name matches no vacant seat): drop back to the landing
          // screen with the error instead of sitting in a room with no
          // seat and no way to play.
          if (m === 'GAME_STARTED') { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } }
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
          if (m === 'HOST_GONE' || m === 'KICKED' || m === 'GAME_STARTED') { setJoined(null); setPub(null); setPriv(null); }
        },
        onStatus: (m) => {
          if (!m) { setStatus(''); return; }
          if (m === 'STATUS_MIGRATING') { setMigrating(true); return; }
          if (m === 'STATUS_CREATING') setStatus(d.statusCreating);
          else if (m.startsWith('STATUS_CONNECTING:')) setStatus(d.statusConnecting(m.slice('STATUS_CONNECTING:'.length)));
          else setStatus(m);
        },
        onPromoted: () => { setJoined(j => (j ? { ...j, isHost: true } : j)); },
      }, 'sushi-go');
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

  // Win/lose jingle once when the results screen appears.
  const prevPhase = useRef<string | null>(null);
  useEffect(() => {
    if (!pub || !joined) return;
    if (pub.phase === 'results' && prevPhase.current !== 'results') {
      const won = (pub.winners ?? []).includes(joined.playerId);
      sfx(won ? 'win' : 'lose', muted);
      if (won) haptic('big', muted);
      if (Object.values(pub.puddingScores).some(v => v !== 0)) {
        const t = setTimeout(() => sfx('coin', muted), 500);
        // cleanup via the same timeout list as the phase change
        prevPhase.current = pub.phase;
        return () => clearTimeout(t);
      }
    }
    prevPhase.current = pub.phase;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // v60 deal: a fresh round (turn 1) deals face-down cards staggered
  // from the centre, then flips them face-up. Later turns only slide
  // the hand in (pass direction, CSS class on the grid, keyed below).
  useEffect(() => {
    if (pub?.phase !== 'playing') return;
    if (dealKeyRef.current === roundTurnKey) return;
    dealKeyRef.current = roundTurnKey;
    if (pub.turnCount !== 1) return;
    setDealt(false);
    setFlipOn(false);
    sfx('draw', muted);
    const t1 = setTimeout(() => { setDealt(true); setFlipOn(true); sfx('flip', muted); }, 650);
    const t2 = setTimeout(() => setFlipOn(false), 1400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, roundTurnKey]);

  // v60 round-end: reveal one category every ~300ms with a rising
  // chime (Tempura → Sashimi → Dumpling → Maki → Nigiri → Pudding).
  // (Reads pub.roundScores directly: lastRoundScore is declared below.)
  const roundScoresLen = pub?.roundScores.length ?? 0;
  useEffect(() => {
    const rs = pub?.roundScores.length ? pub.roundScores[pub.roundScores.length - 1] : null;
    if (phase !== 'roundEnd' || !rs) { setRevealedCats(0); return; }
    setRevealedCats(0);
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i <= 6; i++) {
      timers.push(setTimeout(() => { setRevealedCats(i); sfx('chime-up', muted, i - 1); }, 300 * i));
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundScoresLen]);

  // A soft chime when a new pick turn starts (new hand arrived).
  const prevTurn = useRef<number | null>(null);
  useEffect(() => {
    if (pub?.phase === 'playing' && pub.turnCount !== prevTurn.current) {
      if (prevTurn.current !== null) sfx('pop', muted);
      prevTurn.current = pub.turnCount;
      setSelected([]); setUseChop(false);
    }
    if (pub?.phase !== 'playing') prevTurn.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.turnCount, pub?.phase]);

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
      }, 'sushi-go', getNet().getBrokerUrl?.());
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

  /* ---------- turn actions ---------- */
  const onCardTap = (c: Card) => {
    if (!canPickNow || flyingRef.current) return;
    haptic('tap', muted);
    if (selected.includes(c.id)) { setSelected(selected.filter(id => id !== c.id)); return; }
    if (selected.length >= maxSelect) { setSelected([...selected.slice(1 - maxSelect), c.id].slice(-maxSelect)); return; }
    setSelected([...selected, c.id]);
  };
  /** v60: the picked card(s) fly down to the tableau first, then the
   *  pick is sent — the state only updates after the flight lands
   *  (flyTo resolves at once under reduced motion). */
  const doConfirmPick = async () => {
    if (!confirmReady || flyingRef.current) return;
    flyingRef.current = true;
    haptic('play', muted);
    sfx('play', muted);
    try {
      // In the chopsticks stage the tableau is behind the sheet — the
      // flight would be invisible, so the pick sends at once and the
      // wait stage pops the picked cards in instead.
      if (!stageActive) {
        await Promise.all(selected.map(id => {
          const card = myHand.find(c => c.id === id);
          if (!card) return Promise.resolve();
          return flyTo(handCardRefs.current.get(id), tableauRef.current,
            <SushiCard kind={card.kind} name={cardShort(d, card)} ability={cardHint(d, card)} size={handSize} />);
        }));
      }
    } finally { flyingRef.current = false; }
    getNet().nightAction('pickCards', undefined, { cardIds: selected, useChopsticks: useChop && chopAvailable });
    setSelected([]);
  };
  const toggleChop = () => {
    if (!chopAvailable) return;
    const next = !useChop;
    setUseChop(next);
    if (!next && selected.length > 1) setSelected(selected.slice(0, 1));
  };

  /* ---------- shared bits ---------- */
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const selectedCards = myHand.filter(c => selected.includes(c.id));
  const selectedCard = selectedCards[0] ?? null;
  const lastRoundScore = pub?.roundScores.length ? pub.roundScores[pub.roundScores.length - 1] : null;
  const rankings = pub ? [...pub.players].sort((a, b) => b.score - a.score) : [];
  /** Unused wasabi on my tableau (a wasabi is used once a nigiri dips). */
  const unusedWasabiCount = me ? me.tableau.filter(c => c.kind === 'wasabi').length - me.dipped.length : 0;
  const nigiriPts: Record<string, number> = { salmon: 2, squid: 3, egg: 1 };
  /** Design hint for the selected card: a nigiri with an unused wasabi
   *  shows the ×3 math, otherwise the card's own scoring line. */
  const selectedHint = selectedCard
    ? (nigiriPts[selectedCard.kind] !== undefined && unusedWasabiCount > 0
      ? d.hintNigiriWasabi(cardShort(d, selectedCard), nigiriPts[selectedCard.kind])
      : `${cardLabel(d, selectedCard)} — ${cardAbility(d, selectedCard)}`)
    : (useChop && chopAvailable ? d.pickPromptChop : d.pickPrompt);
  /** Which picked nigiri will dip into an unused wasabi at the reveal
   *  (wasabi from a previous turn only — logic.ts:138). */
  const pickedWillDip = (() => {
    const out = new Set<string>();
    if (!myPick) return out;
    let avail = unusedWasabiCount;
    for (const id of myPick.cardIds) {
      const c = myHand.find(x => x.id === id);
      if (c && nigiriPts[c.kind] !== undefined && avail > 0) { out.add(id); avail--; }
    }
    return out;
  })();

  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden [@media(max-height:700px)]:hidden w-full text-left bg-[#432019] border-2 border-[#7A3A2C] rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#D8CDB4] shrink-0 flex items-center gap-1"><IcoChat /> {lastChat.fromName}: </span>
      <span className="font-bold text-sm truncate flex-1 min-w-0 text-[#FFF3CF]">{chatPreview(d, lastChat.text, SUSHI_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /** Stage chat affordance (chopsticks/wait stages cover the table). */
  const stageChatBtn = pub && (
    <button className="w-full text-left bg-[#432019] border-2 border-[#7A3A2C] rounded-2xl px-3 py-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#D8CDB4] shrink-0 flex items-center gap-1"><IcoChat /> {lastChat ? lastChat.fromName : d.chatTitle}</span>
      <span className="font-bold text-sm truncate flex-1 min-w-0 text-[#FFF3CF]">{lastChat ? chatPreview(d, lastChat.text, SUSHI_REACTIONS) : d.chatPh}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /** The hand grid — rendered on the table normally, inside the
   *  chopsticks stage while chopsticks mode is on (never both). The
   *  stage sheet is narrower than the table column, so its grid stays
   *  4-wide even on laptop (7 md cards would overlap). */
  const handGrid = (colsCls = 'grid-cols-4 sm:grid-cols-7') => pub && (
    <div key={roundTurnKey} data-testid="hand-grid" data-pass-direction={pub.passDirection}
      className={`grid ${colsCls} gap-1.5 mt-1.5 ${pub.turnCount > 1 ? (pub.passDirection === 'left' ? 'anim-pass-l' : 'anim-pass-r') : ''}`}>
      {showBacks ? (
        myHand.map((c, i) => (
          <span key={c.id} data-testid="hand-card-back" className="anim-deal-in justify-self-center" style={{ animationDelay: stagger(i) }}>
            <SushiCardBack size={handSize} />
          </span>
        ))
      ) : (
        myHand.map((c, i) => {
          const isSelected = selected.includes(c.id);
          const chopBounce = useChop && chopAvailable && selected.length === 2 && isSelected;
          return (
            <button key={c.id} data-testid="hand-card" data-card-id={c.id} data-kind={c.kind} aria-label={cardLabel(d, c)}
              ref={el => { if (el) handCardRefs.current.set(c.id, el); else handCardRefs.current.delete(c.id); }}
              onClick={() => onCardTap(c)}
              style={{
                // Stagger delay is always present (the flip
                // only replays while flipOn); the probe
                // reads it to confirm the staggered deal.
                animationDelay: stagger(i),
                transform: isSelected ? 'translateY(-24px)' : undefined,
              }}
              className={`rounded-xl touch-none cursor-pointer justify-self-center transition-transform ${flipOn ? 'anim-card-flip' : ''} ${chopBounce ? 'anim-badge-pop' : ''} ${isSelected ? 'ring-4 ring-[#F5B02E]' : '[@media(hover:hover)]:hover:-translate-y-3'}`}>
              <SushiCard kind={c.kind} name={cardShort(d, c)} ability={cardHint(d, c)} size={handSize} dipped={me?.dipped.includes(c.id)} />
            </button>
          );
        })
      )}
      {myHand.length === 0 && <p className="font-bold text-[#D8CDB4] py-6 col-span-4">…</p>}
    </div>
  );

  /** Stage shell (2026-12-02 design): phone full-screen, laptop a
   *  gold-bordered sheet over the dimmed table. */
  const stageShell = (testId: string, children: React.ReactNode) => (
    <div className="fixed inset-0 z-40 flex items-stretch justify-center" data-testid={testId} role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-[#1A0B06]/70 hidden lg:block" aria-hidden />
      <div className="relative w-full lg:max-w-[520px] lg:my-3 lg:mx-3 lg:rounded-[28px] lg:border-[3px] lg:border-[#F5B02E] bg-[#2B1512] px-4 py-3 flex flex-col min-h-0 anim-slide-up shadow-[0_10px_40px_rgba(0,0,0,0.55)]">
        {children}
      </div>
    </div>
  );

  const chopStage = stageActive && !iPicked && pub && stageShell('chop-stage', (<>
    <div className="flex items-center gap-2">
      <button className="w-11 h-11 flex-none rounded-2xl bg-[#432019] border-2 border-[#7A3A2C] push text-[#FFF3CF] flex items-center justify-center" onClick={toggleChop} aria-label={d.cancelChop} title={d.cancelChop}><IcoChevron dir="left" /></button>
      <div className="min-w-0">
        <h2 className="disp font-extrabold text-2xl leading-none text-[#FFF3CF]">{d.stageChopTitle}</h2>
        <p className="font-bold text-sm text-[#D8CDB4] mt-0.5">{d.stageChopSub}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.pickEndsAt} muted={muted} />
    </div>
    <div className="bg-[#432019] border-2 border-[#F5B02E] rounded-2xl px-3 py-2 mt-3 font-bold text-sm text-[#FFF3CF] leading-snug flex items-center gap-2.5">
      <span className="anim-chop-wobble flex-none w-10 h-10 rounded-lg overflow-hidden border-2 border-white/70 flex items-center justify-center" style={{ background: cardGradient('chopsticks') }}><SushiArt kind="chopsticks" size={30} /></span>
      <span>{d.chopInfo(selected.length)}</span>
    </div>
    {/* pt-6: selected cards lift -24px; without the padding they
        overlap the info card above the grid. */}
    <div className="pt-6">{handGrid('grid-cols-4')}</div>
    <div className="mt-auto pt-3 space-y-2">
      <button data-testid="confirm-pick-btn" className={`${BTN} btn-amber w-full ${confirmReady ? 'anim-turn-glow' : ''}`} disabled={!confirmReady} onClick={doConfirmPick}>
        {d.confirmPick2}
      </button>
      <button className={`${BTN} bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF] w-full`} onClick={toggleChop}>{d.cancelChop}</button>
      {stageChatBtn}
    </div>
  </>));

  const waitStage = stageActive && iPicked && pub && stageShell('picked-state', (<>
    <div className="flex items-center gap-2">
      <div className="min-w-0">
        <h2 className="disp font-extrabold text-2xl leading-none text-[#FFF3CF]">{d.roundOf(pub.round)}</h2>
        <p className="font-bold text-sm text-[#D8CDB4] mt-0.5 flex items-center gap-1.5">
          <span aria-label={pub.passDirection === 'left' ? d.passLeft : d.passRight} title={pub.passDirection === 'left' ? d.passLeft : d.passRight} className="inline-flex"><PassArrow dir={pub.passDirection} /></span>
          {stillPickingCount > 0 ? d.stillPicking(stillPickingCount) : ''}
        </p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.pickEndsAt} muted={muted} />
    </div>
    <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
      <div className="flex justify-center gap-2">
        {myPick.cardIds.map(id => {
          const c = myHand.find(x => x.id === id);
          return c ? <span key={id} className="anim-badge-pop"><SushiCard kind={c.kind} name={cardShort(d, c)} ability={cardHint(d, c)} size="xl" dipped={pickedWillDip.has(id)} /></span> : null;
        })}
      </div>
      <div className="disp font-extrabold text-[#FFF3CF] text-2xl mt-3">{d.pickedCards(myPick.cardIds.map(id => { const c = myHand.find(x => x.id === id); return c ? cardShort(d, c) : ''; }).filter(Boolean).join(', '))}</div>
      <div className="font-bold text-sm text-[#D8CDB4] mt-1.5 max-w-[320px]">{d.waitExplain}</div>
      <div className="flex justify-center gap-2 mt-4">
        {pub.players.map(p => {
          const picked = pub.picksMade.includes(p.id);
          return (
            <span key={p.id} className="relative flex-none rounded-full">
              <PlayerAvatar avatarId={p.avatar} size={40} fallback={<CatAvatar seed={p.id} size={40} />} />
              <span className="absolute -bottom-1 -right-1"><TurnDot state={picked ? 'done' : 'turn'} size={20} /></span>
            </span>
          );
        })}
      </div>
    </div>
    {stageChatBtn}
  </>));

  /* ---------- landing ---------- */
  if (!joined) {
    // Redesign 2026-12-02: invite links (?room=CODE, incl. the hub's
    // room-code box) get the shared InviteJoinPanel; the top icon row
    // floats above it (brown hero on phone, cream form side on laptop).
    const landChip = 'rounded-full min-h-[44px] px-3 py-2.5 flex items-center justify-center push bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF3CF] text-sm bg-[#432019] border-2 border-[#7A3A2C] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#7A3A2C] lg:border-[#2B2016]' : 'border-[#7A3A2C]'}`}>
          <button className={`px-2.5 py-1 ${invite ? 'min-h-[44px]' : ''} ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#432019] text-[#D8CDB4] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#432019] text-[#D8CDB4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 ${invite ? 'min-h-[44px]' : ''} ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#432019] text-[#D8CDB4] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#432019] text-[#D8CDB4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
        <button className={`${invite ? landChip : 'hidden lg:block disp font-extrabold text-sm bg-[#432019] border-2 border-[#7A3A2C] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#2B2016]' : 'text-[#FFF3CF]'}`}>{status} <button className="text-[#FF8A80] font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
      {error && <><p className="text-center font-bold text-[#FF8A80] mt-3">{error}</p><RetryDefaultButton d={d} /></>}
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
            heroBg="#38190F"
            footer={<>
              {statusBlock(true)}
              <p className="text-center mt-3">
                <button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setShowHelp(true)}>{d.howLink}</button>
              </p>
            </>}
          />
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      );
    }
    return (
      <div className="min-h-dvh text-[#FFF3CF]" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #5C1E0E 0%, ${BG} 65%)` }}>
        <div className="max-w-md lg:max-w-5xl mx-auto min-h-dvh flex flex-col">
          {topRow(false)}
          {/* v60: two-column hero fills the laptop viewport — left art
              column (title + full card fan anchored at the bottom) and
              a full-height right form panel with its own heading.
              No Desktop-Sushi-Home design file exists; this follows the
              v58 audit description (L-01/L-02). */}
          <div className="flex flex-col justify-between lg:grid lg:grid-cols-2 lg:gap-8 lg:items-stretch lg:px-6 flex-1 lg:min-h-0">
            <div className="flex flex-col lg:min-h-0">
              <div className="text-center px-4 pt-8 [@media(max-height:700px)]:pt-2">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF3CF] font-extrabold text-5xl [@media(max-height:700px)]:text-2xl leading-none mt-2 [@media(max-height:700px)]:mt-1">{d.title}</h1>
                <p className="text-[#F4EFFF] font-bold mt-2 [@media(max-height:700px)]:mt-1 leading-snug">{d.subtitle}</p>
              </div>
              {/* lg:mb-5: the outer cards rotate ±12°, so their corners dip
                  ~13px past the fan row's bottom edge (flex aligns margin
                  boxes, not the rotated corners) — mb-3 left the page 1px
                  scrollable (scrollHeight 801, measured). */}
              <div className="mt-8 [@media(max-height:700px)]:mt-2 overflow-hidden lg:mt-auto lg:pt-4 lg:mb-5 lg:h-auto lg:overflow-visible">
                <div className="lg:hidden scale-[0.92] origin-bottom [@media(max-height:700px)]:scale-[0.7] [@media(max-height:700px)]:-mb-6"><CardFan d={d} size="md" /></div>
                {/* lg fan stays md: lg cards end ~6px past the fold (diag). */}
                <div className="hidden lg:block"><CardFan d={d} size="md" overlap="-space-x-6" /></div>
              </div>
            </div>
            <div className="bg-[#432019] border-2 border-[#7A3A2C] rounded-t-[28px] lg:rounded-[28px] px-4 pt-4 pb-6 [@media(max-height:700px)]:pt-2.5 [@media(max-height:700px)]:pb-3 mt-8 [@media(max-height:700px)]:mt-2 lg:mt-0 lg:self-stretch lg:flex lg:flex-col lg:justify-center">
              <div className="hidden lg:block text-center mb-3">
                <h2 className="disp font-extrabold text-2xl text-[#FFF3CF]">{d.joinHeading}</h2>
                <p className="font-bold text-sm text-[#D8CDB4] mt-1">{d.joinSub}</p>
              </div>
              <label className="disp font-extrabold text-[11px] tracking-[0.14em] text-[#D8CDB4]">{d.nameLabel}</label>
              <input className={INP_DARK} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:py-2.5`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!name.trim() && <p className="text-center font-bold text-[#D8CDB4] text-sm mt-2 [@media(max-height:700px)]:mt-1">{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:mb-1.5">
                <span className="flex-1 border-t-2 border-[#7A3A2C]" />
                <span className="disp font-extrabold text-xs text-[#D8CDB4] tracking-wide">{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#7A3A2C]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 uppercase tracking-[0.3em] [@media(max-height:700px)]:tracking-[0.1em] font-extrabold`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} bg-[#FF8A65] text-[#2B2016] border-2 border-[#0B0918]`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#D8CDB4] underline inline-flex items-center gap-1" onClick={() => setForceCreate(true)}><IcoPlus size={12} /> {d.create}</button></p>)}
              {statusBlock(false)}
              <p className="text-center mt-4 [@media(max-height:700px)]:mt-2">
                <button className="font-bold text-sm text-[#FFF3CF] underline" onClick={() => setShowHelp(true)}>{d.howLink}</button>
              </p>
              <p className="text-center mt-3 [@media(max-height:700px)]:hidden font-bold text-sm text-[#D8CDB4]">{d.landingFoot} · {d.footRounds}</p>
            </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#2B1512] text-[#FFF3CF] transition-colors duration-1000">
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-3 [@media(max-height:700px)]:py-1">
{phase !== 'lobby' && (        <TopBar logo={<SushiArt kind="salmon" size={28} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />)}
        {phase !== 'lobby' && phase !== 'playing' && phase !== 'roundEnd' && phase !== 'results' && (<button className="disp font-extrabold text-[#F5B02E] text-sm mb-2" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div className="lg:grid lg:grid-cols-[440px_1fr] lg:gap-6 lg:min-h-[calc(100dvh-24px)]">
            {/* Laptop art panel (H4): full-height left column, design v58 */}
            <div className="hidden lg:flex flex-col rounded-[28px] border-2 border-[#7A3A2C] p-6 relative overflow-hidden" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #5C1E0E 0%, ${BG} 65%)` }}>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] text-center">{d.kicker}</p>
              <h2 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-none mt-2 text-center">{d.title}</h2>
              <p className="text-[#F4EFFF] font-bold mt-2 leading-snug text-center">{d.subtitle}</p>
              <div className="mt-auto pt-2 h-[142px] overflow-hidden">
                <div className="scale-[0.92] origin-bottom"><CardFan d={d} size="md" /></div>
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-2 [@media(max-height:700px)]:mb-1">
                <button className="w-11 h-11 flex-none rounded-2xl bg-[#432019] border-2 border-[#7A3A2C] push font-extrabold text-xl text-[#FFF3CF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}>‹</button>
                <div className="min-w-0">
                  <h2 className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg leading-none text-[#FFF3CF]">{d.lobby}</h2>
                  <p className="font-bold text-[#D8CDB4] text-sm mt-0.5 [@media(max-height:700px)]:hidden">{d.lobbySub(MIN_PLAYERS, MAX_PLAYERS)}</p>
                </div>
                <span className="flex-1" />
                <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className="w-9 h-9 flex-none push rounded-full bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF] flex items-center justify-center" onClick={toggleMuted}><IcoSpeaker muted={muted} size={16} /></button>
                <button className="w-9 h-9 flex-none rounded-full bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF] font-extrabold text-lg push" onClick={() => setShowHelp(true)} title={d.cardGuide} aria-label={d.cardGuide}>?</button>
                <span className="hidden sm:block font-bold text-[#D8CDB4] text-sm">{connected}/{MAX_PLAYERS}</span>
              </div>
              <div className={`${PANEL_CLS} px-4 py-1.5 [@media(max-height:700px)]:py-1 flex items-center gap-3 hard`}>
                <div className="min-w-0">
                  <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                  {/* v58.1: one big text, not letter tiles — matches the
                      other games + design (Coup LOB-2). Same height. */}
                  <div className="disp font-extrabold text-3xl [@media(max-height:700px)]:text-2xl tracking-[0.18em] text-[#FFF3CF] leading-none mt-1" data-testid="room-code">{pub!.roomCode}</div>
                </div>
                <span className="flex-1" />
                <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm flex items-center gap-1.5" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=sushi-go&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? <><IcoCheck size={14} /> {d.copied}</> : <><IcoLink /> {d.copyLink}</>}</button>
              </div>

              <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-4 mt-2 [@media(max-height:700px)]:mt-1">
                <div className={`${PANEL_CLS} p-2.5 [@media(max-height:700px)]:p-2 text-[#FFF3CF]`}>
                  <div className="flex items-baseline justify-between gap-2 [@media(max-height:700px)]:hidden">
                    <h3 className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg">{d.players}</h3>
                    <span className="font-bold text-[#D8CDB4] text-sm">{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                  </div>
                  {/* v60: compact rows — smaller avatar + name, host shown
                      by the crown icon (B-01 margin for 5 players). */}
                  <div className="space-y-1.5 [@media(max-height:700px)]:space-y-1 my-2 [@media(max-height:700px)]:my-1.5">
                    {pub!.players.map(p => (
                      <div key={p.id} className={`flex items-center gap-2 rounded-2xl px-2.5 py-1 [@media(max-height:700px)]:py-0.5 border-2 ${p.id === joined.playerId ? 'bg-[#2B1512] border-[#F5B02E]' : 'bg-[#2B1512] border-[#7A3A2C]'}`}>
                        <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={vp.short ? 26 : 32} fallback={<CatAvatar seed={p.id} size={vp.short ? 26 : 32} />} /></span>
                        <span className="flex-1 min-w-0 font-bold truncate text-sm text-[#FFF3CF]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{!p.connected && <span className="text-[#FF8A80]"> • {d.offline}</span>}</span>
                        {p.isHost && <span className="flex-none flex items-center gap-1 bg-[#F5B02E] text-[#2B2016] text-xs font-extrabold leading-tight rounded-full px-2 py-0.5" title={d.host} aria-label={d.host}><IcoCrown size={12} /> {d.host}</span>}
                        {p.isBot && <span className="flex-none bg-[#7A3A2C] text-[#D8CDB4] text-xs font-extrabold leading-tight rounded-full px-2 py-0.5">{d.botTag}</span>}
                        {joined.isHost && p.id !== joined.playerId && (
                          <button title={p.isBot ? d.removeBot : d.kick} aria-label={p.isBot ? d.removeBot : d.kick}
                            onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                            className="flex-none w-8 h-8 rounded-full bg-[#7F1D1D] text-[#FF8A80] flex items-center justify-center push"><IcoClose size={14} /></button>)}
                      </div>
                    ))}
                  </div>
                  {/* 2026-12-02 design: dashed add-bot row under the
                      player list (host only, seats free). */}
                  {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp w-full mb-2 [@media(max-height:700px)]:mb-1.5 rounded-2xl border-2 border-dashed border-[#7A3A2C] text-[#F5B02E] font-extrabold py-2.5 [@media(max-height:700px)]:py-1.5 flex items-center justify-center gap-1.5 push"
                      onClick={() => { getNet().nightAction('addBot'); }}>
                      <IcoPlus size={13} /> {d.addBot} ({pub!.players.length}/{MAX_PLAYERS})
                    </button>
                  )}
                  <button className={`${BTN} bg-[#2B1512] text-[#FF8A80] border-2 border-[#7A3A2C] w-full !py-2 [@media(max-height:700px)]:!py-1.5`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
                </div>

                {/* Rule options — host only; bare labels, no long subtitles (B-05) */}
                <div className={`${PANEL_CLS} p-2.5 [@media(max-height:700px)]:p-2 mt-2 [@media(max-height:700px)]:mt-1 lg:mt-0 text-[#FFF3CF]`}>
                  <h3 className="disp font-extrabold text-xl [@media(max-height:700px)]:hidden">{d.rulesTitle}{!joined.isHost && <span className="text-sm font-bold text-[#D8CDB4]"> ({d.hostOnlyShort})</span>}</h3>
                  <div className="mt-2 [@media(max-height:700px)]:mt-1 space-y-2 [@media(max-height:700px)]:space-y-1">
                    <div>
                      <div className="font-extrabold leading-tight">{d.rulePickSeconds}</div>
                      <div className="flex gap-2 mt-1.5">
                        {([20, 30, 45, 0] as const).map(sec => (
                          <button key={sec} data-testid={`pick-seconds-${sec}`} aria-pressed={pub!.config.pickSeconds === sec}
                            disabled={!joined.isHost}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { pickSeconds: sec } }); }}
                            className={`disp flex-1 py-2 [@media(max-height:700px)]:py-1.5 rounded-2xl font-extrabold hard push disabled:opacity-70 ${pub!.config.pickSeconds === sec ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#2B1512] text-[#FFF3CF] border-2 border-[#7A3A2C]'}`}>{sec === 0 ? d.pickFree : `${sec}s`}</button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 min-w-0 font-extrabold leading-tight">{d.rulePassRight}</div>
                      <button
                        data-testid="toggle-passRightRound2"
                        disabled={!joined.isHost}
                        aria-pressed={pub!.config.passRightRound2}
                        aria-label={d.rulePassRight} title={d.rulePassRight}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { passRightRound2: !pub!.config.passRightRound2 } }); }}
                        className="flex-none min-w-[44px] min-h-[44px] [@media(max-height:700px)]:min-h-[34px] px-1 flex items-center justify-center disabled:opacity-70">
                        <span className={`w-12 h-7 rounded-full border-2 border-[#2B2016] relative transition-colors block ${pub!.config.passRightRound2 ? 'bg-[#22C55E]' : 'bg-[#7A3A2C]'}`}>
                          <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white border-2 border-[#2B2016] transition-all ${pub!.config.passRightRound2 ? 'left-6' : 'left-0.5'}`} />
                        </span>
                      </button>
                    </div>
                  </div>
                  {joined.isHost ? (
                    <>
                      <div className="flex gap-2 mt-2 [@media(max-height:700px)]:mt-1">
                        <button className={`${BTN} btn-amber flex-1`} disabled={connected < MIN_PLAYERS}
                          onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                        <button className="hidden lg:block disp px-4 py-3 rounded-2xl font-extrabold hard push bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF]" onClick={() => setShowHelp(true)}>{d.how}</button>
                      </div>
                      {connected < MIN_PLAYERS && <p className="text-center font-bold text-[#FF8A80] text-xs mt-2">{d.need2}</p>}
                      {connected >= MIN_PLAYERS && connected < MAX_PLAYERS && <p className="text-center font-bold text-[#D8CDB4] text-xs mt-2 hidden sm:block [@media(max-height:700px)]:hidden">{d.stillNeed(MAX_PLAYERS - connected)}</p>}
                    </>
                  ) : (
                    <p className="text-center font-bold text-[#D8CDB4] mt-2">{d.waiting}</p>
                  )}
                </div>
              </div>
              {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'playing' && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4 lg:min-h-[calc(100dvh-118px)]">
            <div className="min-w-0 lg:flex lg:flex-col lg:min-h-0">
              {/* header: back + round + still-picking count + direction + timer */}
              <div className="flex items-center gap-2">
                <button className="w-10 h-10 flex-none rounded-xl bg-[#432019] border-2 border-[#7A3A2C] push text-[#FFF3CF] flex items-center justify-center" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="left" /></button>
                <div className="min-w-0">
                  <h2 className="disp font-extrabold text-2xl leading-none text-[#FFF3CF] flex items-center gap-2">
                    {d.roundOf(pub.round)}
                    {/* v60: pass direction is a moving arrow icon, not words
                        (the text survives only in the aria-label). */}
                    <span aria-label={pub.passDirection === 'left' ? d.passLeft : d.passRight} title={pub.passDirection === 'left' ? d.passLeft : d.passRight} className="inline-flex"><PassArrow dir={pub.passDirection} /></span>
                  </h2>
                  {stillPickingCount > 0 && <p className="font-bold text-xs text-[#D8CDB4] mt-0.5">{d.stillPicking(stillPickingCount)}</p>}
                </div>
                <span className="flex-1" />
                <TimerPill endsAt={pub.pickEndsAt} muted={muted} />
              </div>

              {/* opponents: avatar, score, tableau mini-cards, picked state.
                  2026-12-02: a grid, not a scroll strip — at 5 players the
                  old strip hid opponents 3-4 off-screen on phones. */}
              <div className={`grid gap-2 mt-2 ${others.length <= 1 ? 'grid-cols-1' : 'grid-cols-2'} sm:grid-cols-4`}>
                {others.map((p, oi) => {
                  const groups = groupTableau(p.tableau, p.dipped);
                  const picked = pub.picksMade.includes(p.id);
                  const isReceiver = receiverId === p.id;
                  return (
                    <div key={p.id} data-testid="opponent" data-player-id={p.id} data-receiver={isReceiver ? '1' : undefined}
                      className={`anim-enter relative rounded-2xl px-2.5 py-1.5 border-2 ${picked ? 'bg-[#432019] border-[#7A3A2C]' : 'bg-[#432019] border-[#F5B02E]'} ${isReceiver ? 'shadow-[0_0_0_2px_#A3E635,0_0_16px_#A3E63555]' : ''}`}
                      style={{ animationDelay: stagger(oi) }}>
                      {isReceiver && (
                        <span data-testid="receiver-badge" aria-hidden className="anim-badge-pop absolute -top-2.5 -right-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#2B2016] bg-[#A3E635] text-[#2B2016] shadow">
                          <svg className={pub.passDirection === 'left' ? 'anim-arrow-l' : 'anim-arrow-r'} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                            {pub.passDirection === 'left' ? <path d="M20 12 H5 M11 5 L4 12 L11 19" /> : <path d="M4 12 H19 M13 5 L20 12 L13 19" />}
                          </svg>
                        </span>
                      )}
                      <div className="flex items-center gap-2">
                        <span className="relative flex-none">
                          <PlayerAvatar avatarId={p.avatar} size={32} fallback={<CatAvatar seed={p.id} size={32} />} />
                          {/* v60: TurnDot replaces the "Đang chọn…/Đã chọn" text. */}
                          <span className="absolute -bottom-1 -right-1"><TurnDot state={picked ? 'done' : 'turn'} size={18} /></span>
                          {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 w-3 h-3 rounded-full bg-green-500 border-2 border-[#2B2016] anim-pulse-soft" title="đang nói" aria-label="đang nói" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-extrabold text-sm truncate text-[#FFF3CF]">{p.name}{!p.connected ? ` (${d.offline})` : ''}</span>
                          <span className="block font-bold text-xs text-[#D8CDB4]"><RollingNumber value={p.score} ms={450} format={n => d.scoreNow(n)} /> · <PudCount n={p.puddingCount} /></span>
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {groups.map(g => (
                          <MiniTile key={g.kind} kind={g.kind} count={g.count} dippedCount={g.dippedCount} size="sm" />
                        ))}
                        {groups.length === 0 && <span className="font-bold text-xs text-[#D8CDB4] [@media(max-height:700px)]:hidden">—</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* my tableau — one slim line while empty (phone fit), mini cards once something is kept */}
              <div className="mt-2" ref={tableauRef}>
                {me && me.tableau.length === 0 ? (
                  <p className="font-bold text-sm text-[#D8CDB4] flex items-center gap-2">
                    <TurnDot state={iPicked ? 'done' : 'turn'} size={20} />
                    <span>{d.myTableau} · <span className="text-[#F5B02E]"><RollingNumber value={me.score} ms={450} format={n => d.scoreNow(n)} /></span> · <PudCount n={me.puddingCount} /> —</span>
                  </p>
                ) : (
                  <>
                    <div className="flex items-baseline gap-2">
                      <TurnDot state={iPicked ? 'done' : 'turn'} size={22} />
                      <h3 className="disp font-extrabold text-lg text-[#FFF3CF]">{d.myTableau}</h3>
                      <span className="font-bold text-[#D8CDB4] text-sm"><span className="text-[#F5B02E]"><RollingNumber value={me?.score ?? 0} ms={450} format={n => d.scoreNow(n)} /></span> · <PudCount n={me?.puddingCount ?? 0} />{me && me.tableau.length > 0 && ` · ${me.tableau.length} ${d.cards}`}</span>
                    </div>
                    <div className="rounded-2xl border-2 border-dashed border-[#7A3A2C] px-2.5 py-1.5 mt-1">
                      <div className="flex gap-1.5 overflow-x-auto">
                        {me && groupTableau(me.tableau, me.dipped).map(g => (
                          <MiniTile key={g.kind} kind={g.kind} count={g.count} dippedCount={g.dippedCount} size={vp.short ? 'sm' : 'md'} dipTestId />
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* pick status / hand — while a stage is up (chopsticks or
                  picked/wait), the stage overlay owns the hand + confirm. */}
              {!stageActive && (
              <div className="mt-2 lg:mt-auto">
                    <div className="lg:hidden bg-[#432019] border-2 border-[#A3E635] rounded-2xl px-2.5 py-1 flex items-center gap-2 min-h-[44px] [@media(max-height:700px)]:min-h-[38px]">
                      {selectedCard && (
                        <span className="flex-none w-10 h-11 rounded-lg overflow-hidden border-2 border-white/70 flex items-center justify-center" style={{ background: cardGradient(selectedCard.kind) }}><SushiArt kind={selectedCard.kind} size={34} /></span>
                      )}
                      <span className="font-bold text-[13px] flex-1 text-[#FFF3CF] leading-snug">{selectedHint}</span>
                      <button className="flex-none w-9 h-9 rounded-full bg-[#F5B02E] text-[#2B2016] font-extrabold text-lg border-2 border-[#2B2016] push" onClick={() => setShowHelp(true)} title={d.cardGuide} aria-label={d.cardGuide}>?</button>
                    </div>
                    {handGrid()}
                    <div className="flex gap-2 mt-1.5 lg:hidden">
                      {/* L4 fix (2026-12-01): this phone copy used to share the
                          testid "confirm-pick-btn" with the laptop button, and
                          querySelector returned this hidden (rect 0x0) copy
                          first at laptop viewports. Phone copy is now
                          "-phone"; the laptop button owns "confirm-pick-btn". */}
                      <button data-testid="confirm-pick-btn-phone" className={`${BTN} btn-amber flex-1 ${confirmReady ? 'anim-turn-glow' : ''}`} disabled={!confirmReady} onClick={doConfirmPick}>
                        {maxSelect === 2 ? d.confirmPick2 : d.confirmPick}
                      </button>
                      {chopAvailable && (
                        <button data-testid="chopsticks-toggle" aria-pressed={useChop} onClick={toggleChop}
                          className="disp px-5 py-3 rounded-2xl font-extrabold hard push inline-flex items-center gap-1.5 bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF]">
                          {d.useChopsticks}
                        </button>
                      )}
                    </div>
              </div>
              )}
              {chatPreviewBar}
            </div>
            {/* laptop right column: selected card(s) + confirm/chop (design); chat opens as a sheet */}
            <div className="hidden lg:flex flex-col gap-3 min-h-0">
              <div className={`${PANEL_CLS} p-3 text-[#FFF3CF]`}>
                <div className="disp font-extrabold text-lg mb-2">{iPicked ? d.pickedTitle : d.selectedCardTitle}</div>
                {(() => {
                  const panelCards = iPicked
                    ? myPick.cardIds.map(id => myHand.find(x => x.id === id)).filter((c): c is Card => !!c)
                    : selectedCards;
                  if (panelCards.length === 0) return <p className="font-bold text-[13px] text-[#D8CDB4] leading-snug">{selectedHint}</p>;
                  return (
                    <>
                      <div className="flex justify-center gap-2">
                        {panelCards.map(c => <SushiCard key={c.id} kind={c.kind} name={cardShort(d, c)} ability={cardAbility(d, c)} size="lg" dipped={iPicked ? pickedWillDip.has(c.id) : me?.dipped.includes(c.id)} />)}
                      </div>
                      <p className="font-bold text-[13px] leading-snug mt-2">{iPicked ? d.pickedCards(panelCards.map(c => cardShort(d, c)).join(', ')) : selectedHint}</p>
                    </>
                  );
                })()}
              </div>
              {/* L4 fix (2026-12-01): this visible laptop button owns the
                  canonical testid "confirm-pick-btn" (was "-lg"); the hidden
                  phone twin is now "confirm-pick-btn-phone". While a stage
                  is up, the stage owns the confirm instead. */}
              {!stageActive && (<>
              <button data-testid="confirm-pick-btn" className={`${BTN} btn-amber w-full ${confirmReady ? 'anim-turn-glow' : ''}`} disabled={!confirmReady} onClick={doConfirmPick}>
                {maxSelect === 2 ? d.confirmPick2 : d.confirmPick}
              </button>
              {chopAvailable && (
                <button data-testid="chopsticks-toggle-lg" aria-pressed={useChop} onClick={toggleChop}
                  className="disp px-5 py-3 rounded-2xl font-extrabold hard push inline-flex items-center gap-1.5 bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF]">
                  {d.useChopsticks}
                </button>
              )}
              </>)}
              <button className="w-full text-left bg-[#432019] border-2 border-[#7A3A2C] rounded-2xl px-3 py-2.5 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                <span className="font-bold text-sm text-[#D8CDB4] shrink-0 flex items-center gap-1"><IcoChat /> {lastChat ? lastChat.fromName : d.chatTitle}</span>
                {lastChat ? (
                  <span className="font-bold text-sm truncate flex-1 min-w-0 text-[#FFF3CF]">{chatPreview(d, lastChat.text, SUSHI_REACTIONS)}</span>
                ) : (
                  <span className="font-bold text-sm truncate flex-1 min-w-0 text-[#FFF3CF]">{d.chatPh}</span>
                )}
                {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
              </button>
            </div>
            {chopStage}
            {waitStage}
          </div>
        )}

        {phase === 'roundEnd' && pub && lastRoundScore && (
          <div className="max-w-md lg:max-w-6xl mx-auto lg:grid lg:grid-cols-[440px_1fr] lg:gap-6">
            {/* Laptop art panel (H5) */}
            <div className="hidden lg:flex flex-col rounded-[28px] border-2 border-[#7A3A2C] p-6 relative overflow-hidden" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #5C1E0E 0%, ${BG} 65%)` }}>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] text-center">{d.roundOver(pub.round).toUpperCase()}</p>
              <h2 className="disp text-[#FFF3CF] font-extrabold text-4xl leading-tight mt-2 text-center">{d.roundEndPanelTitle}</h2>
              <div className="mt-auto pt-2 h-[142px] overflow-hidden">
                <div className="scale-[0.92] origin-bottom"><CardFan d={d} size="md" /></div>
              </div>
            </div>
            <div className="min-w-0 flex flex-col min-h-[calc(100dvh-120px)]">
              <div className="flex items-center gap-2">
                <button className="w-10 h-10 flex-none rounded-xl bg-[#432019] border-2 border-[#7A3A2C] push text-[#FFF3CF] flex items-center justify-center" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="left" /></button>
                <div>
                  <h2 className="disp font-extrabold text-2xl leading-none text-[#FFF3CF]">{d.roundOver(pub.round)}</h2>
                  <p className="font-bold text-sm text-[#D8CDB4] mt-1 [@media(max-height:760px)]:hidden">{d.roundScored}</p>
                </div>
              </div>
              <div className={`${PANEL_CLS} !rounded-[28px] p-3 [@media(max-height:760px)]:p-2 mt-3 [@media(max-height:760px)]:mt-2 text-[#FFF3CF] flex-1 flex flex-col`}>
                <div className="space-y-1.5 [@media(max-height:760px)]:space-y-[3px]">
                  {(() => {
                    const maxMaki = Math.max(0, ...pub.players.map(x => lastRoundScore.per[x.id]?.maki ?? 0));
                    // v60 category order: Tempura → Sashimi → Dumpling →
                    // Maki → Nigiri → Pudding (pudding is a kept count,
                    // shown as the line under the name per the design).
                    return [...pub.players].sort((a, b) => (lastRoundScore.per[b.id]?.total ?? 0) - (lastRoundScore.per[a.id]?.total ?? 0)).map((p, pi) => {
                      const b = lastRoundScore.per[p.id];
                      if (!b) return null;
                      const cats: { label: string; v: number }[] = [
                        { label: 'Tempura', v: b.tempura },
                        { label: 'Sashimi', v: b.sashimi },
                        { label: 'Dumpling', v: b.dumpling },
                        { label: 'Maki', v: b.maki },
                        { label: 'Nigiri', v: b.nigiri },
                      ];
                      const shown = cats.slice(0, Math.min(revealedCats, 5));
                      const partial = shown.reduce((s, c) => s + c.v, 0);
                      const isMakiTop = b.maki > 0 && b.maki === maxMaki;
                      return (
                        <div key={p.id} data-testid="round-score-row" data-revealed={revealedCats >= 6 ? 'true' : 'false'}
                          className={`anim-enter rounded-2xl px-3 [@media(max-height:760px)]:px-2 py-2 [@media(max-height:760px)]:py-1 border-2 ${p.id === joined.playerId ? 'bg-[#2B1512] border-[#F5B02E]' : 'bg-[#2B1512] border-[#7A3A2C]'}`}
                          style={{ animationDelay: stagger(pi) }}>
                          <div className="flex items-center gap-2.5">
                            <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={vp.short ? 26 : 36} fallback={<CatAvatar seed={p.id} size={vp.short ? 26 : 36} />} /></span>
                            <span className="flex-1 min-w-0">
                              <span className="flex items-center gap-1.5 font-extrabold truncate leading-tight">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}
                                {isMakiTop && <span data-testid="maki-winner-badge" className="anim-badge-pop inline-flex flex-none items-center gap-0.5 rounded-full bg-[#F5B02E] text-[#2B2016] text-[10px] font-extrabold px-1.5 py-0.5"><IcoCrown size={11} /> Maki</span>}
                              </span>
                              <span className={`flex items-center gap-1 font-bold text-xs [@media(max-height:700px)]:text-[11px] text-[#D8CDB4] leading-tight transition-opacity duration-300 ${revealedCats >= 6 ? 'opacity-100' : 'opacity-0'}`}>
                                <IcoPudding size={12} /> {d.puddingKept(p.puddingCount)}
                              </span>
                            </span>
                            <span className="text-right flex-none">
                              <span className="block disp font-extrabold text-2xl [@media(max-height:700px)]:text-lg text-[#F5B02E] leading-none"><RollingNumber value={partial} ms={300} format={n => `+${n}`} /></span>
                              <span className="block font-extrabold text-[10px] tracking-wide text-[#D8CDB4]">{d.thisRound}</span>
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 [@media(max-height:700px)]:gap-1 mt-1.5 [@media(max-height:700px)]:mt-1 min-h-[22px] [@media(max-height:700px)]:min-h-[18px]">
                            {shown.filter(c => c.v > 0).map(c => (
                              <span key={c.label} className="anim-enter inline-flex items-center gap-1 rounded-full bg-[#432019] border border-[#7A3A2C] px-2 [@media(max-height:700px)]:px-1.5 py-0.5 [@media(max-height:700px)]:py-0 text-xs [@media(max-height:700px)]:text-[11px] font-extrabold text-[#FFF3CF]">{`${c.label} +${c.v}`}</span>
                            ))}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
                {revealedCats >= 6 && (
                  <p data-testid="maki-footnote" className="anim-enter font-bold text-sm [@media(max-height:760px)]:hidden text-[#D8CDB4] mt-2.5 leading-snug">
                    {(() => {
                      // Maki outcome line (2026-12-02 design; the board's
                      // sample names contradict its own chips, so this is
                      // computed from the real icon counts + points).
                      const icons = pub.players.map(p => ({
                        name: p.name,
                        n: p.tableau.reduce((a, c) => a + (c.kind === 'maki1' ? 1 : c.kind === 'maki2' ? 2 : c.kind === 'maki3' ? 3 : 0), 0),
                        pts: lastRoundScore.per[p.id]?.maki ?? 0,
                      })).filter(x => x.n > 0);
                      if (!icons.length) return d.makiFoot('', '', 0, '', 0);
                      const max = Math.max(...icons.map(x => x.n));
                      const first = icons.filter(x => x.n === max);
                      if (first.length > 1) return d.makiFoot('', '', 0, first.map(x => x.name).join(', '), first[0].pts);
                      const rest = icons.filter(x => x.n < max);
                      const second = rest.length ? Math.max(...rest.map(x => x.n)) : 0;
                      const seconds = rest.filter(x => x.n === second);
                      return d.makiFoot(first[0].name, seconds.map(x => x.name).join(', '), seconds[0]?.pts ?? 0, '', 0);
                    })()}
                  </p>
                )}
                <div className="mt-auto pt-3 [@media(max-height:700px)]:pt-1.5">
                  {joined.isHost ? (
                    <button data-testid="next-round-btn" className={`${BTN} btn-amber w-full [@media(max-height:700px)]:py-2.5`} onClick={() => getNet().nightAction('nextRound')}>{pub.round >= 3 ? d.seeResults : d.nextRound(pub.round + 1)}</button>
                  ) : (
                    <p className="text-center font-bold text-[#D8CDB4]">{pub.round >= 3 ? d.waitingHostResults : d.waitingHostNext}</p>
                  )}
                </div>
              </div>
              {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="relative">
            <Confetti />
            <div className="relative max-w-md lg:max-w-5xl mx-auto lg:grid lg:grid-cols-[1fr_1.25fr] lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-120px)]">
              <div className="text-center relative">
                <button className="absolute left-0 top-0 w-10 h-10 rounded-xl bg-[#432019] border-2 border-[#7A3A2C] push text-[#FFF3CF] flex items-center justify-center" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="left" /></button>
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.finalResults}</p>
                <div className="anim-badge-pop flex justify-center mt-1"><IcoCrown size={vp.short ? 24 : vp.lg ? 56 : 36} /></div>
                <div className="flex justify-center mt-0.5"><span className="rounded-full ring-4 ring-[#F5B02E]"><PlayerAvatar avatarId={pub.players.find(x => (pub.winners ?? []).includes(x.id))?.avatar} size={vp.short ? 48 : vp.lg ? 104 : 72} fallback={<CatAvatar seed={pub.winners?.[0] ?? 'w'} size={vp.short ? 48 : vp.lg ? 104 : 72} />} /></span></div>
                <h2 className="disp font-extrabold text-[20px] lg:text-3xl mt-1 text-[#FFF3CF] leading-tight">
                  {(pub.winners ?? []).map(playerName).join(' · ')} {d.winner}
                </h2>
                <p className="text-[#D8CDB4] font-bold text-sm lg:text-base mt-0.5 [@media(max-height:700px)]:hidden">{(pub.winners ?? []).length > 1 ? d.sharedWin : d.winnerSub}</p>
                <p className="inline-block mt-1 rounded-full border-2 border-[#7A3A2C] bg-[#432019] px-3 py-0.5 font-bold text-xs text-[#FFF3CF] [@media(max-height:700px)]:hidden">{d.tieBreak}</p>
              </div>
              <div className="mt-3 lg:mt-0 text-left">
                <div className="space-y-1.5 [@media(max-height:700px)]:space-y-[3px]">
                  {(() => {
                    const maxPud = Math.max(0, ...pub.players.map(x => x.puddingCount));
                    return rankings.map((p, i) => {
                      const pud = pub.puddingScores[p.id] ?? 0;
                      const pudMax = Math.max(0, ...pub.players.map(x => pub.puddingScores[x.id] ?? 0));
                      const pudNote = pud > 0 ? d.puddingBonus(pud) : pud < 0 ? d.puddingPenalty(pud) : (pudMax > 0 && p.puddingCount > 0 ? d.pudMid : '');
                      return (
                        <div key={p.id} className={`flex items-center gap-2.5 rounded-2xl px-3 py-1 lg:py-2 [@media(max-height:700px)]:py-0.5 border-2 ${i === 0 ? 'bg-[#432019] border-[#F5B02E]' : 'bg-[#432019] border-[#7A3A2C]'} text-[#FFF3CF]`}>
                          <span className="disp font-extrabold text-lg w-5 text-center flex-none text-[#F5B02E]">{i + 1}</span>
                          <PlayerAvatar avatarId={p.avatar} size={vp.short ? 26 : 32} fallback={<CatAvatar seed={p.id} size={vp.short ? 26 : 32} />} />
                          <span className="flex-1 min-w-0">
                            <span className="block font-extrabold truncate leading-tight">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                            <span className="block font-bold text-xs text-[#D8CDB4] truncate leading-tight">
                              {d.puddingN(p.puddingCount)}
                              {pudNote && <span className={pud > 0 ? ' text-[#22C55E]' : pud < 0 ? ' text-[#FF8A80]' : ''}> · {vp.short && pud !== 0 ? (pud > 0 ? `+${pud}` : `−${Math.abs(pud)}`) : pudNote}</span>}
                            </span>
                            {/* v60: pudding bar — full for the most puddings,
                                hollow (empty track) for none; the +/− delta
                                flies up off the row when results land. */}
                            {maxPud > 0 && (
                              <span data-testid="pudding-bar" className="mt-0.5 flex items-center gap-1.5">
                                <span className="text-xs leading-none flex items-center" aria-hidden><IcoPudding size={12} /></span>
                                <span className="h-1.5 flex-1 rounded-full bg-[#2B1512] border border-[#7A3A2C] overflow-hidden">
                                  <span className="block h-full rounded-full bg-[#EC4899]" style={{ width: `${Math.round((p.puddingCount / maxPud) * 100)}%` }} />
                                </span>
                                <span className="text-xs font-extrabold">×{p.puddingCount}</span>
                                {pud !== 0 && (
                                  <span data-testid="pudding-fly" className={`anim-fly-up-fade inline-block disp font-extrabold text-sm ${pud > 0 ? 'text-[#22C55E]' : 'text-[#FF8A80]'}`}>{pud > 0 ? `+${pud}` : `−${Math.abs(pud)}`}</span>
                                )}
                              </span>
                            )}
                          </span>
                          <span className="disp font-extrabold text-xl lg:text-2xl flex-none text-[#FFF3CF]"><RollingNumber value={p.score} ms={600} /></span>
                        </div>
                      );
                    });
                  })()}
                </div>
                <div className="mt-2 [@media(max-height:700px)]:hidden rounded-2xl px-3 py-1.5 border-2 border-[#7A3A2C] bg-[#432019] text-[#FFF3CF]">
                  <div className="disp font-extrabold text-sm [@media(max-height:700px)]:text-xs">{d.standings}</div>
                  <div className="mt-0.5 space-y-0.5 [@media(max-height:700px)]:mt-0 [@media(max-height:700px)]:flex [@media(max-height:700px)]:flex-wrap [@media(max-height:700px)]:gap-x-3 [@media(max-height:700px)]:space-y-0">
                    {[...pub.players].filter(p => p.wins > 0).sort((a, b) => b.wins - a.wins || b.score - a.score).map(p => (
                      <div key={p.id} className="flex items-center justify-between [@media(max-height:700px)]:justify-start [@media(max-height:700px)]:gap-1.5 font-bold text-[13px] leading-tight">
                        <span className="truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        <span><RollingNumber value={p.wins} ms={450} /></span>
                      </div>
                    ))}
                  </div>
                </div>
                {joined.isHost ? (
                  <div className="flex gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 [@media(max-height:700px)]:py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF] flex-1 [@media(max-height:700px)]:py-2.5`} onClick={() => getNet().playAgain()}>{d.backLobby}</button>
                  </div>
                ) : (
                  <p className="text-center font-bold text-[#D8CDB4] mt-3">{d.waiting}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={SUSHI_REACTIONS} />
      </div>
    </div>
  );
}
