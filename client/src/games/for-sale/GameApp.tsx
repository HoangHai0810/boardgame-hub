import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { TurnDot, RollingNumber } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS } from '../../../../games/for-sale/logic';

const SESSION_KEY = 'ct_guest_session:for-sale';
const FS_REACTIONS = ['🏠', '🤔', '🎉', '🔥', '💸', '👀'];

/* ---------- For Sale theme: sunny real-estate. One colour = one
 *  thing: gold = money & highlights, teal = the table, cream = cards,
 *  red = pass / void. */
const PAGE_BG = 'bg-[#0C2E2A]';
const PANEL = 'bg-[#123B36] border-[3px] border-[#1F5A50] rounded-[24px] shadow-[0_5px_0_#051815]';
const TXT = 'text-[#FFF6E0]';
const TXT_MUTED = 'text-[#A8CFC2]';
const TXT_FAINT = 'text-[#6FA294]';
const INP_DARK = 'bg-[#0C2E2A] border-[3px] border-[#1F5A50] rounded-2xl text-[#FFF6E0] placeholder:text-[#6FA294] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const RED = '#E4572E';
const GREEN = '#34C77B';

function IcoHouse({ size = 16, color = GOLD, className = '' }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path d="M3 11 L12 3 L21 11" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 9.5 V20 H18 V9.5" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10" y="14" width="4" height="6" fill={color} />
    </svg>
  );
}
function IcoBill({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <rect x="2.5" y="6" width="19" height="12" rx="2" fill="#2E9E5B" stroke="#14532D" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="3.2" fill="#D9F2DF" />
      <path d="M5.5 9.5h.01M18.5 14.5h.01" stroke="#D9F2DF" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
function IcoGavel({ size = 16, color = 'currentColor', className = '' }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" aria-hidden className={className}>
      <path d="M13.5 4.5 L19.5 10.5 M10.5 7.5 L16.5 13.5 M13 12 L5 20" />
      <path d="M3 21.5 H11" />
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
function IcoCross({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
function IcoSpeaker({ muted, size = 18 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
      {muted ? <><path d="M16 9.5 21 14.5 M21 9.5 16 14.5" /></> : <><path d="M15.5 8.5a5 5 0 0 1 0 7 M18 6a8.5 8.5 0 0 1 0 12" /></>}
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
function IcoMinus({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden className={className}>
      <path d="M5 12h14" />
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
function IcoChevron({ dir, size = 18, className = '' }: { dir: 'l' | 'r'; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d={dir === 'l' ? 'M15 5 8 12l7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}
function IcoTrophy({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4a1 1 0 0 0-1 1c0 2.2 1.8 4 4 4M17 6h3a1 1 0 0 1 1 1c0 2.2-1.8 4-4 4" />
    </svg>
  );
}
function IcoCrown({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" fill={GOLD} stroke={GOLD} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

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
  const urgent = secs > 0 && secs <= 5;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#123B36] border-2 text-[#F5B02E] ${urgent ? 'border-[#E4572E] !text-[#FF8A7A]' : 'border-[#1F5A50]'}`}><IcoClock size={15} /> {secs}s</span>;
}

function useShort() {
  const [short, setShort] = useState(() => typeof window !== 'undefined' && window.innerHeight <= 700);
  useEffect(() => {
    const onR = () => setShort(window.innerHeight <= 700);
    window.addEventListener('resize', onR);
    return () => window.removeEventListener('resize', onR);
  }, []);
  return short;
}

/* ---------- house card art ----------
 * A drawn scene per value tier: the building grows with the number —
 * cardboard box (1) → tent → hut → treehouse → cave → cottages →
 * townhouses → villas → mansions → castle → palace → skyscraper →
 * private island (29) → space station (30). Windows light up with
 * value; roof/wall colours rotate deterministically by value. */
const WALLS = ['#F2C894', '#E8A87C', '#F5E0B8', '#D9E6F2', '#F2B8C6', '#CDE6C5', '#FFE9A8', '#E6D7F2'];
const ROOFS = ['#B84A2B', '#8A4B2A', '#5B7C99', '#7A4E8F', '#2E7D6B', '#C0392B', '#44546A', '#946B2D'];

function HouseScene({ v }: { v: number }) {
  const wall = WALLS[v % WALLS.length];
  const roof = ROOFS[(v * 3) % ROOFS.length];
  const sky = v === 30 ? '#101736' : v >= 26 ? '#BFE3F2' : v >= 16 ? '#A8DCF0' : v >= 6 ? '#BDE8F5' : '#D8EDF2';
  const ground = v === 30 ? '#1B2450' : v === 29 ? '#F2D38A' : '#7FBF6A';
  const win = (x: number, y: number, lit: boolean, w = 6, h = 8) => (
    <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={1.2} fill={lit ? '#FFE066' : '#33566B'} stroke="#22303A" strokeWidth="0.8" />
  );
  let building: React.ReactNode = null;
  if (v === 1) {
    building = (<>
      <path d="M28 78 V50 L50 40 L72 50 V78 Z" fill="#C68B4E" stroke="#7A4E21" strokeWidth="2" />
      <path d="M28 50 L14 38 L36 34 L50 40 M72 50 L86 38 L64 34 L50 40" fill="#DDA15E" stroke="#7A4E21" strokeWidth="2" strokeLinejoin="round" />
      <path d="M44 78 V62 a6 6 0 0 1 12 0 V78 Z" fill="#5B3A17" />
    </>);
  } else if (v === 2) {
    building = (<>
      <path d="M50 26 L82 78 H18 Z" fill="#E8873A" stroke="#8A4B14" strokeWidth="2" strokeLinejoin="round" />
      <path d="M50 26 L64 78 H36 Z" fill="#F2A65A" />
      <path d="M50 48 L60 78 H40 Z" fill="#5B3A17" />
      <path d="M50 26 V16 M50 16 L62 20 L50 24" stroke="#8A4B14" strokeWidth="2" fill="#E4572E" />
    </>);
  } else if (v === 4) {
    building = (<>
      <rect x="46" y="44" width="8" height="34" fill="#7A4E21" />
      <circle cx="50" cy="30" r="24" fill="#4E9B47" />
      <circle cx="32" cy="40" r="14" fill="#5DA854" /><circle cx="68" cy="40" r="14" fill="#5DA854" />
      <rect x="38" y="34" width="24" height="18" fill="#C68B4E" stroke="#7A4E21" strokeWidth="2" />
      <path d="M34 36 L50 24 L66 36 Z" fill="#B84A2B" stroke="#7A2E17" strokeWidth="1.6" strokeLinejoin="round" />
      {win(46, 40, true, 8, 9)}
      <path d="M44 78 L44 56 M56 78 L56 56 M44 64 H56 M44 71 H56" stroke="#7A4E21" strokeWidth="2" />
    </>);
  } else if (v === 5) {
    building = (<>
      <path d="M14 78 L24 34 Q50 16 76 34 L86 78 Z" fill="#8D99AE" stroke="#4A5568" strokeWidth="2" />
      <path d="M36 78 V54 a14 14 0 0 1 28 0 V78 Z" fill="#22303A" />
      <circle cx="50" cy="60" r="4" fill="#FFE066" opacity="0.9" />
      <path d="M24 44 L36 38 M68 40 L78 48" stroke="#4A5568" strokeWidth="2" strokeLinecap="round" />
    </>);
  } else if (v === 29) {
    building = (<>
      <path d="M6 84 Q50 66 94 84 L94 92 H6 Z" fill="#F2D38A" />
      <rect x="38" y="48" width="26" height="18" fill="#FFF6E0" stroke="#8A6D3B" strokeWidth="1.8" />
      <path d="M34 50 L51 36 L68 50 Z" fill="#2E7D6B" stroke="#14532D" strokeWidth="1.8" strokeLinejoin="round" />
      {win(47, 54, true, 8, 9)}
      <path d="M76 72 Q78 52 70 42" stroke="#7A4E21" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M70 42 Q58 34 50 40 M70 42 Q70 30 80 28 M70 42 Q82 34 90 40" stroke="#2E9E5B" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    </>);
  } else if (v === 30) {
    building = (<>
      {[[16, 14], [84, 10], [70, 26], [26, 30], [90, 40], [10, 46]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 2 ? 1.6 : 2.3} fill="#FFE066" />
      ))}
      <ellipse cx="50" cy="52" rx="36" ry="11" fill="none" stroke="#9FB6C9" strokeWidth="4" />
      <rect x="42" y="30" width="16" height="34" rx="7" fill="#D9E6F2" stroke="#5B7C99" strokeWidth="2" />
      <circle cx="50" cy="42" r="5" fill="#FFE066" stroke="#5B7C99" strokeWidth="1.6" />
      <path d="M42 38 L18 30 L20 42 L42 46 M58 38 L82 30 L80 42 L58 46" fill="#3E6FB0" stroke="#22303A" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="86" cy="70" r="8" fill="#E8873A" /><path d="M78 68 a8 8 0 0 1 16 0" fill="#F2A65A" />
    </>);
  } else if (v >= 26) {
    // Castle / palace / skyscraper
    const tall = v === 28;
    building = (<>
      <rect x={tall ? 38 : 26} y={tall ? 8 : 34} width={tall ? 24 : 48} height={tall ? 70 : 44} fill={wall} stroke="#22303A" strokeWidth="1.8" />
      {!tall && <>
        <rect x="16" y="26" width="14" height="52" fill={wall} stroke="#22303A" strokeWidth="1.8" />
        <rect x="70" y="26" width="14" height="52" fill={wall} stroke="#22303A" strokeWidth="1.8" />
        <path d="M13 28 L23 12 L33 28 Z M67 28 L77 12 L87 28 Z" fill={roof} stroke="#22303A" strokeWidth="1.6" strokeLinejoin="round" />
        {v === 27 && <path d="M38 34 a12 12 0 0 1 24 0 Z" fill={GOLD} stroke="#8A6D1B" strokeWidth="1.6" />}
        <path d="M44 78 V62 a6 6 0 0 1 12 0 V78 Z" fill="#5B3A17" />
      </>}
      {Array.from({ length: tall ? 6 : 2 }).map((_, r) =>
        Array.from({ length: tall ? 2 : 4 }).map((_, c) =>
          win((tall ? 43 : 32) + c * (tall ? 9 : 10), (tall ? 14 : 42) + r * 10, (r * 4 + c + v) % 3 !== 0, 6, 7)))}
      {tall && <path d="M50 8 V2 M50 2 L60 5 L50 8" stroke="#22303A" strokeWidth="1.6" fill={RED} />}
    </>);
  } else {
    // Houses 3, 6–25: body grows with value, floors/windows follow.
    const floors = v >= 21 ? 3 : v >= 11 ? 2 : 1;
    const bw = 30 + Math.min(34, v * 1.5);
    const bh = 20 + floors * 13;
    const x0 = 50 - bw / 2;
    const y0 = 78 - bh;
    const cols = Math.max(2, Math.round(bw / 15));
    building = (<>
      <rect x={x0} y={y0} width={bw} height={bh} fill={wall} stroke="#22303A" strokeWidth="1.8" />
      <path d={`M${x0 - 5} ${y0 + 2} L50 ${y0 - 14 - floors * 2} L${x0 + bw + 5} ${y0 + 2} Z`} fill={roof} stroke="#22303A" strokeWidth="1.8" strokeLinejoin="round" />
      {v >= 16 && <rect x={x0 + bw - 12} y={y0 - 16} width="7" height="14" fill="#B08968" stroke="#22303A" strokeWidth="1.4" />}
      {Array.from({ length: floors }).map((_, r) =>
        Array.from({ length: cols }).map((_, c) => {
          const wx = x0 + 5 + c * ((bw - 16) / Math.max(1, cols - 1 || 1));
          if (r === floors - 1 && c === Math.floor(cols / 2)) return null; // door slot
          return win(wx, y0 + 5 + r * 13, (r * cols + c + v) % 3 !== 1, 7, 8);
        }))}
      <rect x="45.5" y={78 - 15} width="9" height="15" rx="3.5" fill="#5B3A17" stroke="#22303A" strokeWidth="1.2" />
      {v >= 13 && <>
        <circle cx={x0 - 8} cy="66" r="9" fill="#4E9B47" />
        <rect x={x0 - 9.5} y="70" width="3.5" height="8" fill="#7A4E21" />
        <circle cx={x0 + bw + 8} cy="66" r="9" fill="#5DA854" />
        <rect x={x0 + bw + 6.5} y="70" width="3.5" height="8" fill="#7A4E21" />
      </>}
      {v >= 21 && <path d={`M${x0} ${y0 + bh - 16} H${x0 + bw}`} stroke="#22303A" strokeWidth="1.2" opacity="0.35" />}
    </>);
  }
  return (
    <svg viewBox="0 0 100 92" className="w-full h-full" aria-hidden preserveAspectRatio="xMidYMid slice">
      <rect x="0" y="0" width="100" height="92" fill={sky} />
      {v !== 30 && <circle cx="84" cy="15" r="8" fill="#FFD93B" stroke="#E8A87C" strokeWidth="1.6" />}
      {v !== 30 && v !== 29 && <path d="M8 18 q6-7 13 0 q7-6 13 1" stroke="#FFFFFF" strokeWidth="4.5" fill="none" strokeLinecap="round" opacity="0.85" />}
      <rect x="0" y="76" width="100" height="16" fill={ground} />
      {v !== 30 && v !== 29 && <path d="M0 78 Q25 72 50 78 T100 78 V92 H0 Z" fill={ground} opacity="0.75" />}
      {building}
    </svg>
  );
}

/** A house card: scene + big value badge + name (when room allows). */
function HouseCard({ v, size = 56, name, glow = false, dim = false, selected = false, testId, onClick, disabled, tag }: {
  v: number; size?: number; name?: string; glow?: boolean; dim?: boolean; selected?: boolean;
  testId?: string; onClick?: () => void; disabled?: boolean; tag?: string;
}) {
  const w = size;
  const h = Math.round(size * 1.32);
  const cls = `relative block rounded-[10px] overflow-hidden flex-none transition-transform duration-300 border-[3px] ${
    selected ? 'border-[#F5B02E] -translate-y-2 shadow-[0_8px_18px_rgba(245,176,46,0.5)]' : 'border-[#22303A]'
  } ${glow ? 'anim-turn-glow' : ''} ${dim ? 'opacity-45' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`;
  return (
    <span className={cls} style={{ width: w, height: h, boxShadow: selected ? undefined : '0 3px 0 #051815' }}
      data-testid={testId} data-house={v}
      onClick={onClick && !disabled ? onClick : undefined}>
      <HouseScene v={v} />
      <span className="absolute top-0.5 left-0.5 disp font-extrabold leading-none rounded-lg px-1.5 py-0.5 border-2 border-[#22303A]"
        style={{ background: GOLD, color: '#22303A', fontSize: Math.max(9, size * 0.3), paddingLeft: size < 36 ? 3 : undefined, paddingRight: size < 36 ? 3 : undefined }}>{v}</span>
      {name && size >= 48 && (
        <span className="absolute inset-x-0 bottom-0 bg-[#22303A]/85 text-[#FFF6E0] font-extrabold text-center leading-tight px-0.5 py-[2px] truncate"
          style={{ fontSize: Math.max(8, size * 0.15) }}>{name}</span>
      )}
      {tag && (
        <span className="absolute top-0.5 right-0.5 disp font-extrabold leading-none rounded-full px-1.5 py-0.5 border border-[#22303A]"
          style={{ background: '#FFF6E0', color: '#22303A', fontSize: Math.max(8, size * 0.16) }}>{tag}</span>
      )}
    </span>
  );
}

/** A cheque card: cream paper, dashed frame, big $ value; $0 is void. */
function CheckCard({ v, w = 62, voidLabel, testId }: { v: number; w?: number; voidLabel?: string; testId?: string }) {
  const h = Math.round(w * 0.62);
  return (
    <span className="relative rounded-[8px] overflow-hidden flex-none border-[2.5px] border-[#22303A] inline-block"
      style={{ width: w, height: h, background: v === 0 ? '#E8E0D0' : '#FFF9E8', boxShadow: '0 3px 0 #051815' }}
      data-testid={testId} data-check={v}>
      <span className="absolute inset-[3px] rounded-[5px] border border-dashed border-[#B08968]" aria-hidden />
      <span className="absolute top-[3px] left-[6px] font-extrabold text-[#8A6D3B] leading-none" style={{ fontSize: Math.max(7, w * 0.13) }}>$</span>
      <span className="disp absolute inset-0 flex items-center justify-center font-extrabold leading-none"
        style={{ color: v === 0 ? '#9A8B6F' : '#14532D', fontSize: Math.max(11, w * (v >= 10 ? 0.25 : 0.32)) }}>
        {v === 0 ? '0' : `${v}.000`}
      </span>
      <span className="absolute bottom-[4px] left-[6px] right-[6px] border-t border-[#D8C9A3]" aria-hidden />
      {v === 0 && voidLabel && (
        <span className="disp absolute inset-0 flex items-center justify-center font-extrabold text-[#C0392B] leading-none"
          style={{ fontSize: Math.max(9, w * 0.2), transform: 'rotate(-14deg)', letterSpacing: '0.08em' }}>{voidLabel}</span>
      )}
    </span>
  );
}

function HeroCard({ d, compact = false }: { d: any; compact?: boolean }) {
  const s = compact ? 46 : 58;
  const vals = [1, 9, 17, 24, 30];
  return (
    <div className="w-full max-w-[360px] lg:max-w-[440px] mx-auto" aria-hidden>
      <div className={`flex items-end justify-center gap-2 ${compact ? 'py-1' : 'py-2'}`}>
        {vals.map((v, i) => (
          <span key={v} className="anim-bob" style={{ animationDelay: `${i * 0.15}s`, transform: `rotate(${(i - 2) * 4}deg)` }}>
            <HouseCard v={v} size={s} name={d.houseName(v)} />
          </span>
        ))}
      </div>
      <div className="flex justify-center items-center gap-2 mt-2">
        <CheckCard v={15} w={compact ? 64 : 76} />
        <span className="disp font-extrabold text-[#F5B02E] text-xl">→</span>
        <span className={`inline-flex items-center gap-1.5 rounded-2xl border-[3px] border-[#22303A] bg-[#F5B02E] text-[#22303A] disp font-extrabold shadow-[0_3px_0_#22303A] ${compact ? 'px-3 py-1 text-base' : 'px-4 py-2 text-xl'}`}>
          <IcoHouse size={compact ? 16 : 20} color="#22303A" /> 30
        </span>
      </div>
    </div>
  );
}

function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  const steps = [
    { n: 1, t: d.step1T, s: d.step1D },
    { n: 2, t: d.step2T, s: d.step2D },
    { n: 3, t: d.step3T, s: d.step3D },
    { n: 4, t: d.step4T, s: d.step4D },
  ];
  const section = (title: string, body: React.ReactNode) => (
    <div className="mt-4 first:mt-0">
      <div className="disp font-extrabold text-lg leading-none text-[#F5B02E]">{title}</div>
      {body}
    </div>
  );
  const note = (s: string) => <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-1.5`}>{s}</p>;
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${PANEL} max-w-lg lg:max-w-2xl w-full max-h-[88dvh] flex flex-col overflow-hidden p-0 ${TXT}`} onClick={e => e.stopPropagation()} data-testid="howto-modal">
        <div className="flex-none px-4 sm:px-5 pt-3 sm:pt-4 flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <h2 className="disp text-2xl font-extrabold leading-none">{d.how}</h2>
            <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>{d.guideSub}</p>
          </div>
          <button className="flex-none w-10 h-10 rounded-full bg-[#0C2E2A] border-2 border-[#1F5A50] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#22303A] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFF6E0]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
                </div>
              ))}
            </div>
          ))}
          {section(d.scoringTitle, note(d.scoringNote))}
          {section(d.bluffTitle, note(d.bluffNote))}
        </div>
        <div className="flex-none px-4 sm:px-5 pb-4 pt-2">
          <button className={`${BTN} btn-amber w-full !py-2.5`} onClick={onClose}>{d.guideClose}</button>
        </div>
      </div>
    </div>
  );
}

export default function ForSaleApp() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const d = t(lang);
  const [name, setName] = useState(() => sessionStorage.getItem('ct_name') || '');
  const [roomCodeInput, setRoomCodeInput] = useState(() => new URLSearchParams(location.search).get('room') || '');
  const [forceCreate, setForceCreate] = useState(false);
  const joinMode = !forceCreate && roomCodeInput.trim().length >= 4;
  const inviteCode = (() => { const r = new URLSearchParams(location.search).get('room'); return r ? r.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) : ''; })();
  const inviteMode = !!inviteCode && !forceCreate;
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
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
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
  const short = useShort();
  useEffect(() => { setChatSheet(false); }, [phase]);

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
          if (m === 'HOST_GONE' || m === 'KICKED') { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } }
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
      }, 'for-sale');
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

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (joined?.isHost && pub && phase !== 'lobby' && phase !== 'results') { e.preventDefault(); }
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [joined?.isHost, pub, phase]);

  const prevActionKey = useRef('');
  useEffect(() => {
    if (!pub) return;
    const key = `${pub.phase}:${pub.stage}:${pub.roundNo}:${pub.turnNo}:${pub.lastAction?.playerId ?? ''}:${pub.lastAction?.kind ?? ''}`;
    if (prevActionKey.current && prevActionKey.current !== key) {
      if (pub.phase === 'results') sfx('win', muted);
      else if (pub.stage === 'sellReveal') sfx('pop', muted);
      else if (pub.lastAction?.kind === 'winHouse') sfx('win', muted);
      else if (pub.lastAction) sfx('pop', muted);
    }
    prevActionKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.stage, pub?.turnNo, pub?.lastAction]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'for-sale', getNet().getBrokerUrl?.());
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

  /* ---------- derived ---------- */
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const avatarNode = (id: string, size: number) => {
    const pl = pub?.players.find(x => x.id === id);
    return <PlayerAvatar avatarId={pl?.avatar} size={size} fallback={<MouseAvatar seed={id} size={size} state="awake" />} />;
  };
  const stage = pub?.stage ?? 'buy';
  const isMyTurn = !!pub && pub.phase === 'playing' && stage === 'buy' && pub.turnId === joined?.playerId;
  const myMoney = priv?.money ?? 0;
  const myHouses = priv?.houses ?? [];
  const myBid = me?.bid ?? 0;
  const minBid = (pub?.highBid ?? 0) + 1;
  const maxBid = myMoney + myBid;
  const canBid = isMyTurn && minBid <= maxBid;
  const cheapest = pub?.tableHouses.length ? Math.min(...pub.tableHouses) : null;
  const priciest = pub?.tableHouses.length ? Math.max(...pub.tableHouses) : null;
  const passRefund = Math.floor(myBid / 2);

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    if (stage === 'buy') {
      if (pub.turnId === pid) return 'turn';
      const p = pub.players.find(x => x.id === pid);
      if (p?.passed) return 'done';
      return 'idle';
    }
    if (stage === 'sell') {
      const p = pub.players.find(x => x.id === pid);
      return p?.picked ? 'done' : 'turn';
    }
    return 'done';
  };

  /* ---------- my actions ---------- */
  const [bidAmount, setBidAmount] = useState(1);
  useEffect(() => { setBidAmount(minBid); }, [pub?.turnId, pub?.highBid, pub?.roundNo, stage]);
  const [selectedHouse, setSelectedHouse] = useState<number | null>(null);
  useEffect(() => { setSelectedHouse(null); }, [pub?.roundNo, stage, phase]);
  const doBid = () => { if (canBid) getNet().nightAction('bid', undefined, { amount: Math.min(Math.max(bidAmount, minBid), maxBid) }); };
  const doPass = () => { if (isMyTurn) getNet().nightAction('passBid'); };
  const doPick = () => {
    if (selectedHouse !== null && priv?.picked === null) {
      getNet().nightAction('pickHouse', undefined, { house: selectedHouse });
      setSelectedHouse(null);
    }
  };

  const lastActionText = (a: NonNullable<Pub['lastAction']>) => {
    if (a.kind === 'bid') return d.actedBid(a.playerName, a.amount ?? 0);
    if (a.kind === 'pass') return d.actedPass(a.playerName, a.house ?? 0, a.refund ?? 0);
    if (a.kind === 'winHouse') return d.actedWin(a.playerName, a.house ?? 0, a.amount ?? 0);
    return d.actedSell(a.playerName, a.house ?? 0, a.amount ?? 0);
  };
  const [actionBanner, setActionBanner] = useState<{ key: string; text: string } | null>(null);
  const lastActionKey = pub?.lastAction ? `${pub.roundNo}:${pub.turnNo}:${pub.lastAction.playerId}:${pub.lastAction.kind}:${pub.lastAction.house ?? ''}` : '';
  useEffect(() => {
    if (!pub?.lastAction || pub.stage === 'sellReveal') return;
    setActionBanner({ key: lastActionKey, text: lastActionText(pub.lastAction) });
    const t = setTimeout(() => setActionBanner(null), 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastActionKey]);

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#123B36] border-2 border-[#1F5A50] text-[#FFF6E0] lg:bg-[#FFFBef] lg:border-[#22303A] lg:text-[#22303A] lg:shadow-[0_2px_0_#22303A]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF6E0] text-sm bg-[#123B36] border-2 border-[#1F5A50] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#123B36] border-2 border-[#1F5A50] text-[#FFF6E0] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFF6E0] text-sm bg-[#123B36] border-2 border-[#1F5A50] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#1F5A50] lg:border-[#22303A]' : 'border-[#1F5A50]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#22303A]' : invite ? 'bg-[#123B36] text-[#A8CFC2] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#123B36] text-[#A8CFC2]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#22303A]' : invite ? 'bg-[#123B36] text-[#A8CFC2] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#123B36] text-[#A8CFC2]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#22303A]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
      {error && <><p className="text-center font-bold text-red-500 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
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
            heroBg="#0C2E2A"
            footer={<>
              {statusBlock(true)}
              <p className="text-center mt-3">
                <button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setShowHelp(true)}>{d.howScoring}</button>
              </p>
            </>}
          />
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      );
    }
    return (
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #17544A 0%, #0C2E2A 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl sm:text-5xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                {!short && <p className="text-[#A8CFC2] font-bold mt-2 leading-snug">{d.subtitle}</p>}
              </div>
              <HeroCard d={d} compact={short} />
            </div>
            <div className={`px-4 ${short ? 'pt-1 pb-2' : 'pt-3 pb-5'} lg:mt-0`}>
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF6E0] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#A8CFC2] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#A8CFC2]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#1F5A50]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#1F5A50]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#E4572E] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className={`font-bold text-sm ${TXT_MUTED} underline inline-flex items-center gap-1`} onClick={() => setForceCreate(true)}><IcoPlus size={13} /> {d.create}</button></p>)}
              {statusBlock(false)}
              {!short && !status && !error && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-3`}>{d.landingFoot}</p>}
              <p className="text-center mt-2">
                <button className={`font-bold text-sm ${TXT_MUTED} underline`} onClick={() => setShowHelp(true)}>{d.howScoring}</button>
              </p>
            </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  const startBlocked = connected < MIN_PLAYERS ? d.needPlayers : '';

  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#123B36] border-2 border-[#1F5A50] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT} truncate`}>
          {stage === 'buy'
            ? (isMyTurn ? d.yourTurn : d.waitingTurn(pub.turnName ?? ''))
            : stage === 'sell'
              ? (priv?.picked === null || priv?.picked === undefined ? d.sellTurn : d.pickedWaiting)
              : d.revealTitle2}
        </h2>
        {!short && <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>
          {stage === 'buy' ? d.buyPhase : d.sellPhase} · {d.roundOf(pub.roundNo, pub.roundsTotal)}
        </p>}
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- player strip (phone) / rail rows (laptop) ---------- */
  const playerBadge = (p: Pub['players'][number]) => {
    if (stage === 'buy') {
      if (p.passed) return <span className="text-[#FF8A7A]">{d.passedTag}</span>;
      if (p.bid > 0) return <span className="inline-flex items-center gap-0.5 text-[#F5B02E]"><IcoBill size={13} />{p.bid}</span>;
      return <span className={TXT_FAINT}>{d.houseCount(p.houseCount)}</span>;
    }
    if (stage === 'sell') return p.picked
      ? <span className="text-[#34C77B]">{d.pickedTag}</span>
      : <span className={TXT_FAINT}>{d.thinkingTag}</span>;
    return <span className={TXT_FAINT}>{d.checkCount(p.checkCount)}</span>;
  };
  const playerStripItem = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts}
        className="flex flex-col items-center gap-0.5 min-w-0" style={{ width: 56 }}>
        <span className="relative flex-none">
          <span className={`block rounded-full overflow-hidden bg-[#123B36] flex items-center justify-center border-[3px] border-[#F5B02E] ${mine ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#0C2E2A]' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''} ${p.passed && stage === 'buy' ? 'opacity-50 grayscale' : ''}`}
            style={{ width: 42, height: 42 }}>
            <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, 34)}</span>
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {p.isHost && <span className="absolute -bottom-0.5 -left-1.5"><IcoCrown size={13} /></span>}
          {ts !== 'idle' && <span className="absolute -bottom-1 -right-1.5"><TurnDot state={ts} size={18} /></span>}
        </span>
        <span className={`font-extrabold text-[11px] text-center leading-tight truncate w-full ${TXT}`}>
          {p.name}{mine ? ` (${d.you})` : ''}
        </span>
        <span className="font-extrabold text-[10px] leading-none whitespace-nowrap">{playerBadge(p)}</span>
        {!p.connected && <span className="text-[9px] font-bold text-red-400 -mt-0.5">{d.offline}</span>}
      </div>
    );
  };
  const railRow = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts}
        className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 bg-[#0C2E2A] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''} ${p.passed && stage === 'buy' ? 'opacity-60' : ''}`}
        style={{ borderColor: '#F5B02E' }}>
        <span className="relative flex-none">
          <span className="block w-8 h-8 rounded-full overflow-hidden bg-[#123B36] flex items-center justify-center">{avatarNode(p.id, 30)}</span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        </span>
        <span className="flex-1 min-w-0 font-extrabold truncate text-sm">{p.name}{mine ? ` (${d.you})` : ''}</span>
        <span className="flex-none font-bold text-xs">{playerBadge(p)}</span>
        <span className={`flex-none font-bold text-xs ${TXT_FAINT}`}>{stage === 'buy' ? d.houseCount(p.houseCount) : d.checkCount(p.checkCount)}</span>
        {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#0C2E2A] border border-[#1F5A50] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
        {p.isHost && <span className="flex-none"><IcoCrown size={13} /></span>}
        {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
        {ts !== 'idle' && <TurnDot state={ts} size={18} />}
      </div>
    );
  };

  /* ---------- table: houses (buy) / cheques (sell) / reveal ---------- */
  const tableSize = short ? 42 : (typeof window !== 'undefined' && window.innerWidth >= 1024 ? 72 : 48);
  const tablePanel = pub && phase === 'playing' && stage === 'buy' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'}`} data-testid="table-houses">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.housesOnTable}</span>
        <span className="flex-1" />
        <span data-testid="current-bid" data-bid={pub.highBid} className="inline-flex items-center gap-1.5 font-extrabold text-sm" style={{ color: GOLD }}>
          <IcoGavel size={15} />
          {pub.highBid > 0
            ? <>{d.currentBid}: {pub.highBid} · {d.highestBidder(pub.players.find(p => p.id === pub.highBidderId)?.name ?? '')}</>
            : d.noBidYet}
        </span>
      </div>
      <div className="flex justify-center gap-1.5 mt-1.5 flex-wrap">
        {pub.tableHouses.map(v => (
          <span key={v} className="anim-pop">
            <HouseCard v={v} size={tableSize} name={d.houseName(v)}
              glow={v === priciest}
              tag={v === cheapest && pub.tableHouses.length > 1 ? d.cheapestTag : v === priciest && pub.tableHouses.length > 1 ? d.priciestTag : undefined}
              testId="table-house" />
          </span>
        ))}
      </div>
    </div>
  );

  const checksPanel = pub && phase === 'playing' && stage !== 'buy' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'}`} data-testid="table-checks">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.checksOnTable}</span>
        <span className="flex-1" />
        <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.roundOf(pub.roundNo, pub.roundsTotal)}</span>
      </div>
      <div className="flex justify-center gap-1.5 mt-1.5 flex-wrap">
        {pub.tableChecks.map((v, i) => (
          <span key={i} className="anim-pop" style={{ animationDelay: `${i * 0.06}s` }}>
            <CheckCard v={v} w={short ? 46 : (typeof window !== 'undefined' && window.innerWidth >= 1024 ? 68 : 50)} voidLabel={d.voidCheck} testId="table-check" />
          </span>
        ))}
      </div>
    </div>
  );

  const revealPanel = pub && phase === 'playing' && stage === 'sellReveal' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'}`} data-testid="sell-reveal">
      <div className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.revealTitle}</div>
      <div className="flex flex-col gap-1 mt-1.5">
        {pub.lastReveal.map((r, i) => (
          <div key={r.playerId} data-testid="reveal-row" data-player-id={r.playerId}
            className={`flex items-center gap-2 rounded-xl bg-[#0C2E2A] border px-2 py-0.5 anim-pop ${r.playerId === joined.playerId ? 'border-[#F5B02E]' : 'border-[#1F5A50]'}`}
            style={{ animationDelay: `${i * 0.12}s` }}>
            <span className="flex-none">{avatarNode(r.playerId, 22)}</span>
            <span className={`font-bold text-sm ${TXT} truncate flex-1 min-w-0`}>{r.playerName}</span>
            <HouseCard v={r.house} size={26} testId="reveal-house" />
            <span className="disp font-extrabold" style={{ color: GOLD }}>→</span>
            <CheckCard v={r.check} w={54} voidLabel={d.voidCheck} testId="reveal-check" />
          </div>
        ))}
      </div>
    </div>
  );

  /* ---------- my money + houses ---------- */
  const myPanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-1.5'}`} data-testid="my-panel">
      <div className="flex items-center gap-2 flex-wrap">
        <span data-testid="my-money" data-money={myMoney} className="inline-flex items-center gap-1.5 disp font-extrabold text-lg" style={{ color: GOLD }}>
          <IcoBill size={22} /> {myMoney}
          <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.yourMoney}</span>
        </span>
        {myBid > 0 && stage === 'buy' && (
          <span className="inline-flex items-center gap-1 font-extrabold text-sm text-[#FF8A7A]">
            <IcoGavel size={14} /> {myBid}
          </span>
        )}
        <span className="flex-1" />
        <span data-testid="my-checks" data-sum={priv?.checksSum ?? 0} className="inline-flex items-center gap-1.5 font-extrabold text-sm" style={{ color: GREEN }}>
          <CheckCard v={priv?.checksSum ?? 0} w={44} />
          <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.yourChecks} · {me?.checkCount ?? 0}</span>
        </span>
      </div>
      {stage === 'buy' && (
        <div className="flex items-center gap-1 mt-1.5 min-h-[40px]" data-testid="my-houses">
          <span className={`font-bold text-xs ${TXT_FAINT} flex-none`}>{d.yourHouses}</span>
          <span className="flex items-center flex-1 min-w-0 overflow-x-auto py-0.5">
            {myHouses.map((v, i) => (
              <span key={v} className="anim-pop flex-none" style={{ marginLeft: i === 0 ? 4 : -8, zIndex: i }}>
                <HouseCard v={v} size={short ? 28 : 34} testId="my-house" />
              </span>
            ))}
            {myHouses.length === 0 && <span className={`font-bold text-sm ${TXT_FAINT} ml-2`}>—</span>}
          </span>
        </div>
      )}
    </div>
  );

  /* ---------- action bars ---------- */
  const buyBar = pub && phase === 'playing' && stage === 'buy' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1.5' : 'py-2'}`} data-testid="action-bar">
      {isMyTurn ? (
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 flex-none">
            <button data-testid="bid-minus" aria-label="-" disabled={!canBid || bidAmount <= minBid}
              className="w-10 h-11 rounded-2xl bg-[#0C2E2A] border-2 border-[#1F5A50] text-[#FFF6E0] push flex items-center justify-center disabled:opacity-30"
              onClick={() => setBidAmount(a => Math.max(minBid, a - 1))}><IcoMinus size={18} /></button>
            <span data-testid="bid-amount" data-amount={Math.min(Math.max(bidAmount, minBid), Math.max(maxBid, minBid))}
              className="disp font-extrabold text-2xl w-[40px] text-center leading-none" style={{ color: GOLD }}>
              {canBid ? Math.min(Math.max(bidAmount, minBid), maxBid) : '—'}
            </span>
            <button data-testid="bid-plus" aria-label="+" disabled={!canBid || bidAmount >= maxBid}
              className="w-10 h-11 rounded-2xl bg-[#0C2E2A] border-2 border-[#1F5A50] text-[#FFF6E0] push flex items-center justify-center disabled:opacity-30"
              onClick={() => setBidAmount(a => Math.min(maxBid, a + 1))}><IcoPlus size={18} /></button>
          </div>
          <button data-testid="bid-btn" className={`${BTN} btn-amber flex-1 !py-2.5 !px-2 whitespace-nowrap inline-flex items-center justify-center gap-1.5`} disabled={!canBid} onClick={doBid}>
            <IcoGavel size={17} /> {d.bid}
          </button>
          <button data-testid="pass-btn" className={`${BTN} bg-[#0C2E2A] border-2 border-[#E4572E] text-[#FF8A7A] flex-1 !py-2.5 !px-2 !text-sm whitespace-nowrap`} onClick={doPass}>
            {cheapest !== null ? d.passTake(cheapest, passRefund) : d.pass}
          </button>
        </div>
      ) : (
        <p className={`font-bold text-sm ${TXT_MUTED} text-center py-1.5 flex items-center justify-center gap-2`}>
          <span className="flex-none">{avatarNode(pub.turnId ?? '', 26)}</span>
          {d.chooseWaiting(pub.turnName ?? '')}
        </p>
      )}
    </div>
  );

  const sellBar = pub && phase === 'playing' && stage === 'sell' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-1.5'}`} data-testid="action-bar">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.yourHouses}</span>
        <span className={`font-bold text-xs ${TXT_FAINT}`}>· {myHouses.length}</span>
        <span className="flex-1" />
        {priv?.picked === null && selectedHouse === null && (
          <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.pickHouseHint}</span>
        )}
        {priv?.picked !== null && priv?.picked !== undefined && (
          <span className="font-bold text-xs" style={{ color: GREEN }}>{d.pickedWaiting}</span>
        )}
      </div>
      <div className="flex justify-center mt-2 pb-1" data-testid="my-houses">
        {myHouses.map((v, i) => (
          <span key={v} className="anim-pop flex-none" style={{ marginLeft: i === 0 ? 0 : myHouses.length > 6 ? -16 : 6, zIndex: selectedHouse === v ? 20 : i }}>
            <HouseCard v={v} size={short ? 42 : 54} name={d.houseName(v)}
              selected={selectedHouse === v}
              glow={priv?.picked === null && selectedHouse === null}
              dim={priv?.picked !== null && priv?.picked !== undefined && priv.picked !== v}
              testId={`my-house-${v}`}
              onClick={priv?.picked === null ? () => setSelectedHouse(selectedHouse === v ? null : v) : undefined}
              disabled={priv?.picked !== null} />
          </span>
        ))}
        {myHouses.length === 0 && <span className={`font-bold text-sm ${TXT_FAINT} py-4`}>—</span>}
      </div>
      {priv?.picked === null && (
        <button data-testid="pick-btn" className={`${BTN} btn-amber w-full !py-2.5 mt-1`} disabled={selectedHouse === null} onClick={doPick}>
          {selectedHouse !== null ? `${d.sellPhase}: ${selectedHouse} · ${d.houseName(selectedHouse)}` : d.pickHouseHint}
        </button>
      )}
    </div>
  );

  const chatButton = pub && phase === 'playing' && (
    <button data-testid="chat-open" className="w-full h-8 text-left bg-[#123B36] border-2 border-[#1F5A50] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      {lastChat ? (
        <>
          <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
          <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, FS_REACTIONS)}</span>
        </>
      ) : (
        <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
      )}
      <span className="flex-1" />
      {unreadChat > 0 && <span className="flex-none bg-[#E4572E] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #17544A 0%, #0C2E2A 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoHouse size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#123B36] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#051815]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFF6E0] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#0C2E2A] border-2 border-[#1F5A50] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#0C2E2A] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#0C2E2A] border border-[#1F5A50] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#0C2E2A] border-2 border-[#1F5A50] text-red-400 push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#0C2E2A] border-2 border-[#1F5A50] text-red-400 push flex items-center justify-center`} title={d.kick}
                    onClick={e => { e.stopPropagation(); getNet().kick(p.id); }}>
                    <IcoCross size={13} />
                  </span>
                )}
              </div>
            );
          };
          return (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[520px]">
              <div className="bg-[#0F352F] border-[3px] border-[#1F5A50] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#051815]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #17544A 0%, #0F352F 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroCard d={d} /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#123B36] border-2 border-[#1F5A50] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold leading-none text-xl sm:text-2xl ${TXT}`}>{d.lobby}</h2>
                  <p className={`font-bold text-[13px] ${TXT_MUTED} mt-0.5`}>{d.lobbyCount(pub.players.length)}</p>
                </div>
                <span className="flex-1" />
              </div>
              <div className="lg:hidden mt-2 md:col-span-2">{codeCard}</div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <div className="flex items-center gap-2">
                  <span className={`font-extrabold ${crowded ? 'text-sm' : 'text-base'} ${TXT}`}>{d.playersCount(pub.players.length)}</span>
                  <span className={`font-bold text-sm ${TXT_MUTED}`}>{pub.players.length}/{MAX_PLAYERS}</span>
                  <span className="flex-1" />
                  {me?.isHost && bots.length < 5 && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#0C2E2A] border-2 border-[#1F5A50] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
                  )}
                </div>
                <div className={`${crowded ? 'grid grid-cols-2 gap-1 mt-1 lg:flex lg:flex-col lg:gap-1' : 'flex flex-col gap-1.5 mt-1.5'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
                <p className={`font-bold text-xs ${TXT_FAINT} ${crowded ? 'mt-1.5' : 'mt-2'}`}>{d.soloHint}</p>
              </div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.turnTime}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[30, 60, 90, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#22303A] text-[#22303A]' : 'bg-[#0C2E2A] border-[#1F5A50] text-[#A8CFC2]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                        {v === 0 ? d.freeTime : d.secondsUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
                <p className={`font-bold text-xs ${TXT_FAINT} ${crowded ? 'mt-1.5' : 'mt-2'}`}>{d.startInfo}</p>
                {me?.isHost ? (
                  <>
                    <button data-testid="start-game" className={`${BTN} btn-amber w-full ${crowded ? 'mt-1.5 !py-2.5' : 'mt-2 !py-3'}`} disabled={!!startBlocked}
                      onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                    {startBlocked && <p className={`font-bold text-sm text-center mt-1.5 ${TXT_MUTED}`}>{startBlocked}</p>}
                  </>
                ) : (
                  <p className={`font-bold text-sm text-center mt-2 ${TXT_MUTED}`}>{d.waiting}</p>
                )}
              </div>
            </div>
          </div>
          );
        })()}

        {phase === 'playing' && pub && (
          <div className="flex flex-col gap-1 lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-6 lg:items-start" data-testid="focus-area" data-phase={phase} data-stage={stage}>
            <div className={`flex flex-col min-w-0 ${short ? 'gap-0.5' : 'gap-1'}`}>
              {gameHeader}
              {!short && (
                <div className="lg:hidden flex flex-wrap justify-center gap-x-0.5 gap-y-1" data-testid="players-strip">
                  {pub.players.map(p => playerStripItem(p))}
                </div>
              )}
              {actionBanner && stage !== 'sellReveal' && (
                <div key={actionBanner.key} className="anim-pop rounded-2xl border-2 px-3 py-1 text-center font-extrabold text-sm"
                  style={{ borderColor: GOLD, color: GOLD, background: '#123B36' }}
                  data-testid="last-action-banner">
                  {actionBanner.text}
                </div>
              )}
              {tablePanel}
              {checksPanel}
              {revealPanel}
              {myPanel}
              {buyBar}
              {sellBar}
              {!short && <div className="lg:hidden">{chatButton}</div>}
            </div>
            <aside className="hidden lg:flex flex-col gap-2 min-h-0 lg:h-[calc(100dvh-104px)]">
              <div className={`${PANEL} p-3 flex-1 min-h-0 overflow-y-auto`}>
                <div className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle}</div>
                <div className="flex flex-col gap-1.5 mt-2">
                  {pub.players.map(p => railRow(p))}
                </div>
              </div>
              <div className={`${PANEL} p-3 flex flex-col flex-none h-[210px]`}>
                <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={FS_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const winners = pub.players.filter(p => pub.winnerIds.includes(p.id));
          const sorted = [...pub.players].sort((a, b) => (b.total ?? 0) - (a.total ?? 0) || (b.money ?? 0) - (a.money ?? 0));
          return (
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <button className="w-9 h-9 flex-none rounded-2xl bg-[#123B36] border-2 border-[#1F5A50] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-8 lg:items-start">
              <div>
                <div className={`rounded-[24px] border-[3px] px-4 ${short ? 'py-1' : 'py-2'} text-center shadow-[0_5px_0_#051815]`}
                  style={{ borderColor: GOLD, background: 'linear-gradient(160deg,#F5B02E33,#123B36 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{d.results.toUpperCase()}</p>
                  <h2 className="disp font-extrabold text-2xl sm:text-3xl leading-none mt-2 text-[#FFF6E0]" data-testid="results-title">
                    <IcoTrophy size={30} className="inline-block mr-2" />
                    {winners.length > 1 ? d.winnersAre(winners.map(w => w.name).join(' · ')) : d.winnerIs(winners[0]?.name ?? '?')}
                  </h2>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-2 hidden lg:block`}>{d.resultsSub}</p>
                  <p className={short ? 'disp font-extrabold text-3xl leading-tight mt-1' : 'disp font-extrabold text-4xl leading-tight mt-2'} style={{ color: GOLD }} data-testid="results-score" data-score={winners[0]?.total ?? 0}>
                    <RollingNumber value={winners[0]?.total ?? 0} /> <span className="text-xl">{d.bullheads}</span>
                  </p>
                </div>
                <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'} mt-2`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle.toUpperCase()}</h3>
                  <div className="mt-1.5 flex flex-col gap-1">
                    {sorted.map(p => (
                      <div key={p.id} data-testid="results-player" data-player-id={p.id} data-points={p.total ?? 0}
                        className={`flex items-center gap-2 rounded-xl bg-[#0C2E2A] border px-2.5 ${short ? 'py-0' : 'py-0.5'} ${pub.winnerIds.includes(p.id) ? 'border-[#F5B02E]' : 'border-[#1F5A50]'}`}>
                        <span className="flex-none">{avatarNode(p.id, 22)}</span>
                        <span className={`font-bold text-sm ${TXT} truncate flex-1 min-w-0`}>{p.name}{pub.winnerIds.includes(p.id) ? ' · 👑' : ''}</span>
                        <span className={`flex-none font-bold text-xs ${TXT_FAINT}`}>{d.checksLabel} {p.checksSum ?? 0} + {d.billsLabel} {p.money ?? 0}</span>
                        <span className="inline-flex items-center gap-1 font-extrabold text-sm flex-none" style={{ color: GOLD }}>
                          <IcoBill size={15} /> {p.total ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <div className={`${PANEL} px-3 py-2 mt-2 lg:mt-0`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                  <div className={`flex flex-col gap-1 mt-1.5 ${short ? 'max-h-[120px]' : 'max-h-[120px] sm:max-h-[190px] lg:max-h-[400px]'} overflow-y-auto`}>
                    {pub.rounds.map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#0C2E2A] border border-[#1F5A50] px-2.5 py-1">
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-1 min-w-0`}>
                          {r.kind === 'buy' ? d.recapBuy(r.round) : d.recapSell(r.round)}: {r.kind === 'buy'
                            ? (r.buys ?? []).map(b => d.recapBuyLine(b.playerName, b.house, b.paid)).join(' · ')
                            : (r.sells ?? []).map(x => d.recapSellLine(x.playerName, x.house, x.check)).join(' · ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex flex-row gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#123B36] border-2 border-[#1F5A50] text-[#FFF6E0] flex-1 !py-2`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                  </div>
                ) : (
                  <p className={`font-bold text-sm text-center mt-2 ${TXT_MUTED}`}>{d.waiting}</p>
                )}
              </div>
            </div>
          </div>
          );
        })()}
      </div>

      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
      {pub && (
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={FS_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
