import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel, IcoCheck, IcoClose, IcoEye, IcoLink, IcoMic, IcoRedraw, IcoSpeaker, IcoSpinner } from '../../platform/ui';
import { CatAvatar, MouseAvatar, WolfAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS, legalCellsOnBoard, effCardEdges } from '../../../../games/saboteur/logic';
import type { Card, PathCard, ActionCard, Tool, Side, BoardCell } from '../../../../games/saboteur/logic';

const SESSION_KEY = 'ct_guest_session:saboteur';
const SABOTEUR_REACTIONS = ['⛏️', '💰', '👀', '🤔', '👍', '😹', '🔥', '🪨'];

/* ---------- Saboteur design v59 ----------
 *  Deep-mine theme: page #1E1409, panels #2B1D0E / border #6B4A26,
 *  amber #F5B02E, gold #FFD34D, cream text #FFF3CF, muted #D8CDB4.
 *  Path cards are drawn as dug tunnels (passage = through-lines,
 *  dead-end = stubs plugged with rock) so the mechanic reads from the
 *  art, not from text. */
const BG = '#1E1409';
const AMBER = '#F5B02E';
const PANEL_CLS = 'rounded-[20px] bg-[#2B1D0E] border-2 border-[#6B4A26]';
const INP_DARK = 'w-full px-4 py-3 font-bold mt-1 rounded-2xl bg-[#1E1409] border-2 border-[#6B4A26] text-[#FFF3CF] placeholder:text-[#D8CDB4]';
function IcoPlus({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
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
function IcoClock({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
    </svg>
  );
}
function IcoCrown({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={AMBER} stroke="#0B0918" strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" />
    </svg>
  );
}
// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second (A3).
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
  // Always seconds ("60s"), never minutes:seconds — matches the design.
  const label = `${secs}s`;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#2B1D0E] border-2 border-[#F5B02E] text-[#F5B02E]`}><IcoClock size={15} /> {label}</span>;
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';

/* ---------- tool art: flat SVG pickaxe / lamp / cart ---------- */
function ToolArt({ tool, size = 28 }: { tool: Tool; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 100 100', 'aria-hidden': true } as const;
  if (tool === 'pick') return (
    <svg {...common}>
      <path d="M14 26 Q50 6 86 26 Q82 34 74 30 Q50 18 26 30 Q18 34 14 26 Z" fill="#9CA3AF" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <rect x="45" y="26" width="10" height="62" rx="4" fill="#B45309" stroke="#2B2016" strokeWidth="3" transform="rotate(-12 50 57)" />
    </svg>
  );
  if (tool === 'lamp') return (
    <svg {...common}>
      <path d="M38 12 h24 v10 h-24 Z" fill="#9CA3AF" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <path d="M30 22 h40 l6 44 Q74 78 50 78 Q26 78 24 66 Z" fill="#FDE68A" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="50" cy="46" r="10" fill="#F59E0B" stroke="#B45309" strokeWidth="3" />
      <path d="M42 78 h16 v8 h-16 Z" fill="#9CA3AF" stroke="#2B2016" strokeWidth="3" />
    </svg>
  );
  return (
    <svg {...common}>
      <path d="M18 34 h64 l-8 34 H26 Z" fill="#B45309" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <path d="M26 34 L18 18 M74 34 L82 18" stroke="#B45309" strokeWidth="6" strokeLinecap="round" />
      <circle cx="34" cy="76" r="9" fill="#374151" stroke="#2B2016" strokeWidth="3" />
      <circle cx="66" cy="76" r="9" fill="#374151" stroke="#2B2016" strokeWidth="3" />
      <circle cx="50" cy="50" r="10" fill="#F5B02E" stroke="#2B2016" strokeWidth="3" />
    </svg>
  );
}
function PickaxeIcon({ size = 28 }: { size?: number }) { return <ToolArt tool="pick" size={size} />; }

/* ---------- role hats (SVG, shared by the reveal card, the role pill
 *  and the help modal — the design uses hat art, never emoji) ---------- */
function MinerHat({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 100 62" aria-hidden>
      <path d="M10 52 Q12 16 50 12 Q88 16 90 52 Z" fill="#F5B02E" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <path d="M4 52 h92 v5 a4 4 0 0 1 -4 4 H8 a4 4 0 0 1 -4 -4 Z" fill="#B45309" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="50" cy="34" r="10" fill="#FFF3CF" stroke="#2B2016" strokeWidth="3" />
      <circle cx="50" cy="34" r="4.5" fill="#F5B02E" />
    </svg>
  );
}
function SabCap({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.55} viewBox="0 0 100 55" aria-hidden>
      <path d="M6 50 Q4 12 50 8 Q96 12 94 50 Q70 40 50 40 Q30 40 6 50 Z" fill="#1F2937" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 33 Q50 24 76 33" fill="none" stroke="#4B5563" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="16" r="3.5" fill="#374151" />
    </svg>
  );
}

/** A gold nugget (used on the role card, the fan and the gold samples). */
function Nugget({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.8} viewBox="0 0 24 19" aria-hidden>
      <ellipse cx="12" cy="11" rx="10" ry="7.5" fill="#F5B02E" stroke="#7C4A03" strokeWidth="1.6" />
      <ellipse cx="9" cy="8" rx="3.4" ry="2.4" fill="#FFE98A" />
      <circle cx="16.5" cy="12.5" r="1.8" fill="#FFE98A" />
    </svg>
  );
}

/** The cat face with its role hat on, as on the design reveal card. */
function RoleCat({ role, seed, size = 132 }: { role: 'miner' | 'saboteur'; seed: string; size?: number }) {
  return (
    <span className="relative inline-flex items-center justify-center rounded-full bg-[#FFF3CF] border-4 border-white overflow-hidden" style={{ width: size, height: size }}>
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"><CatAvatar seed={seed} size={size * 0.86} /></span>
      <span className="absolute left-1/2 -translate-x-1/2" style={{ top: size * 0.04 }}>
        {role === 'miner' ? <MinerHat size={size * 0.66} /> : <SabCap size={size * 0.66} />}
      </span>
    </span>
  );
}

const SAB_AVATAR_BGS = ['#FFDCC8', '#DCE9FF', '#E4D6FF', '#D8F0DC', '#FFE9A8', '#FFD6E8', '#D6F0F0', '#E8E0D0'];
const SAB_AVATAR_RINGS = ['#E8734A', '#5B8DEF', '#9B7EDE', '#4CAF7D', '#D9A419', '#E87AA8', '#4FB3BF', '#A08B62'];
function hashSeed(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
/** One distinct avatar per player, everywhere (lobby, table, round end,
 *  results — same helper, same seed). A deliberately picked avatar
 *  (anything but the platform default orange cat everyone gets) stays
 *  as-is; otherwise animal + face colour + disc + ring all hash from
 *  independently salted seeds, so no two players at a table look alike
 *  (3 animals × 8 faces × 8 discs × 8 rings). */
function SabAvatar({ playerId, avatarId, size = 36 }: { playerId: string; avatarId?: string | null; size?: number }) {
  if (avatarId && avatarId !== 'cat-orange') {
    return <PlayerAvatar avatarId={avatarId} size={size} fallback={<CatAvatar seed={playerId} size={size} />} />;
  }
  const id = playerId || '?';
  const bg = SAB_AVATAR_BGS[hashSeed(id + ':bg') % SAB_AVATAR_BGS.length];
  const ring = SAB_AVATAR_RINGS[hashSeed(id + ':ring') % SAB_AVATAR_RINGS.length];
  const kind = hashSeed(id) % 3;
  const faceSeed = id + ':face';
  return (
    <span className="inline-flex flex-none items-center justify-center rounded-full overflow-hidden" style={{ width: size, height: size, background: bg, border: `3px solid ${ring}` }}>
      {kind === 0 ? <CatAvatar seed={faceSeed} size={size - 6} />
        : kind === 1 ? <MouseAvatar seed={faceSeed} size={size - 6} />
        : <WolfAvatar seed={faceSeed} size={size - 6} state="villager" />}
    </span>
  );
}

/** Tunnel drawing: lines from the card centre to each open edge
 *  (passage), or short stubs plugged with rock (dead-end). ViewBox
 *  100×140 (portrait card); edge midpoints: top (50,0), right (100,70),
 *  bottom (50,140), left (0,70). */
function TunnelSvg({ edges, deadend, size = 40 }: { edges: Side[]; deadend: boolean; size?: number }) {
  const mid: Record<Side, [number, number]> = { top: [50, 4], right: [96, 70], bottom: [50, 136], left: [4, 70] };
  const plug: Record<Side, [number, number]> = { top: [50, 44], right: [68, 70], bottom: [50, 96], left: [32, 70] };
  return (
    <svg width={size} height={size * 1.4} viewBox="0 0 100 140" aria-hidden>
      {edges.map(e => deadend ? (
        <g key={e}>
          <line x1={mid[e][0]} y1={mid[e][1]} x2={plug[e][0]} y2={plug[e][1]} stroke="#E3C08A" strokeWidth="21" strokeLinecap="round" />
          <circle cx={plug[e][0]} cy={plug[e][1]} r="13" fill="#5C4A33" stroke="#2B2016" strokeWidth="3" />
        </g>
      ) : (
        <line key={e} x1={mid[e][0]} y1={mid[e][1]} x2="50" y2="70" stroke="#E3C08A" strokeWidth="21" strokeLinecap="round" />
      ))}
      {!deadend && <circle cx="50" cy="70" r="13" fill="#E3C08A" />}
    </svg>
  );
}

/** A path card face: rock-brown card, tunnel drawing, shape name + a
 *  small dead-end mark. `rotated` applies the 180° turn visually. */
function PathCardFace({ card, rotated = false, size = 'md' }: { card: PathCard; rotated?: boolean; size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'fan' }) {
  const w = size === 'lg' ? 'w-[118px]' : size === 'sm' ? 'w-[64px]' : size === 'xs' ? 'w-[60px]' : size === 'xxs' ? 'w-[52px]' : size === 'fan' ? 'w-[72px]' : 'w-[84px]';
  const edges = effCardEdges(card, rotated);
  return (
    <span className={`relative inline-flex flex-none flex-col items-center justify-center overflow-hidden rounded-xl border-[3px] border-[#2B2016] ${w} aspect-[5/7]`} style={{ background: 'linear-gradient(165deg, #6B4A26, #3A2A18)', boxShadow: '0 3px 0 rgba(43,32,22,0.9), 0 10px 22px rgba(0,0,0,0.35)' }}>
      <TunnelSvg edges={edges} deadend={card.path === 'deadend'} size={size === 'lg' ? 62 : size === 'sm' ? 34 : size === 'xs' ? 32 : size === 'xxs' ? 28 : size === 'fan' ? 38 : 44} />
      {card.path === 'deadend' && <span className="absolute right-1 top-1 rounded-full bg-[#C23B32] text-white w-5 h-5 flex items-center justify-center border-2 border-[#2B2016]"><IcoClose size={11} /></span>}
    </span>
  );
}

/** Short name printed ON an action card ("Phá cuốc", "Sửa đèn", "Bản đồ",
 *  "Đá lở") — a card with a function shows the function on the card,
 *  briefly. Path cards stay pictorial (shape name lives in the caption
 *  when selected). */
function actionShortName(d: any, card: ActionCard): string {
  const short = (tool: Tool) => tool === 'pick' ? d.toolPickShort : tool === 'lamp' ? d.toolLampShort : d.toolCartShort;
  if (card.kind === 'break') return d.actBreakShort(short(card.tool!));
  if (card.kind === 'repair') return card.tools!.length === 2 ? `${short(card.tools![0])}/${short(card.tools![1])}` : d.actRepairShort(short(card.tools![0]));
  if (card.kind === 'map') return d.cardMap;
  return d.cardRockfall;
}

/** An action card face: coloured by kind, tool art or map/rockfall art. */
function ActionCardFace({ card, size = 'md', d, showName = true }: { card: ActionCard; size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'fan'; d?: any; showName?: boolean }) {
  const w = size === 'lg' ? 'w-[118px]' : size === 'sm' ? 'w-[64px]' : size === 'xs' ? 'w-[60px]' : size === 'fan' ? 'w-[72px]' : 'w-[84px]';
  const bg = card.kind === 'break' ? 'linear-gradient(165deg, #C23B32, #7F1D1D)'
    : card.kind === 'repair' ? 'linear-gradient(165deg, #0E7C6B, #134E4A)'
    : card.kind === 'map' ? 'linear-gradient(165deg, #2E7CD6, #1E3A8A)'
    : 'linear-gradient(165deg, #78716C, #44403C)';
  const art = size === 'lg' ? 56 : size === 'sm' ? 32 : size === 'xs' ? 30 : size === 'fan' ? 36 : 42;
  const label = d && showName ? actionShortName(d, card) : null;
  return (
    <span className={`relative inline-flex flex-none flex-col items-center justify-center overflow-hidden rounded-xl border-[3px] border-[#2B2016] ${w} aspect-[5/7]`} style={{ background: bg, boxShadow: '0 3px 0 rgba(43,32,22,0.9), 0 10px 22px rgba(0,0,0,0.35)' }}>
      {card.kind === 'break' && card.tool && (
        <span className="relative flex items-center justify-center">
          <ToolArt tool={card.tool} size={art} />
          <span className="absolute -right-1 -bottom-1 rounded-full bg-white text-[#C23B32] w-6 h-6 flex items-center justify-center border-2 border-[#2B2016]"><IcoClose size={13} /></span>
        </span>
      )}
      {card.kind === 'repair' && card.tools && (
        <span className="flex items-center">
          {card.tools.map(t => <span key={t} className={card.tools!.length > 1 ? '-mx-1' : ''}><ToolArt tool={t} size={card.tools!.length > 1 ? art * 0.75 : art} /></span>)}
          <span className="absolute right-1 top-1 rounded-full bg-white text-[#0E7C6B] w-6 h-6 flex items-center justify-center border-2 border-[#2B2016]"><IcoCheck size={13} /></span>
        </span>
      )}
      {card.kind === 'map' && (
        <svg width={art} height={art} viewBox="0 0 100 100" aria-hidden>
          <path d="M8 22 Q50 8 92 22 L92 78 Q50 92 8 78 Z" fill="#FFFBEB" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
          <path d="M20 30 Q35 44 30 62 M55 28 Q48 46 58 60 M78 30 Q70 50 76 66" fill="none" stroke="#2E7CD6" strokeWidth="4" strokeLinecap="round" />
          <circle cx="58" cy="58" r="7" fill="#C23B32" stroke="#2B2016" strokeWidth="2" />
        </svg>
      )}
      {card.kind === 'rockfall' && (
        <svg width={art} height={art} viewBox="0 0 100 100" aria-hidden>
          <path d="M20 78 L38 34 L58 58 L72 30 L88 78 Z" fill="#78716C" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="42" cy="66" r="7" fill="#57534E" stroke="#2B2016" strokeWidth="2" />
          <circle cx="64" cy="70" r="5" fill="#57534E" stroke="#2B2016" strokeWidth="2" />
        </svg>
      )}
      {label && (
        <span className={`absolute bottom-1 left-0.5 right-0.5 text-center disp font-extrabold text-white leading-none whitespace-nowrap ${size === 'sm' ? (label.length > 8 ? 'text-[8px]' : 'text-[10px]') : (label.length > 11 ? 'text-[9px]' : 'text-[11px]')}`} style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>{label}</span>
      )}
    </span>
  );
}

/** Short label for a hand card (shown in the action bar + help). */
function cardName(d: any, card: Card): string {
  if (card.kind === 'path') {
    const n = card.edges.length;
    if (card.path === 'deadend') {
      return n === 1 ? d.shapeDeadStub : n === 2 ? (card.edges.includes('top') && card.edges.includes('bottom')) || (card.edges.includes('left') && card.edges.includes('right')) ? d.shapeDeadStraight : d.shapeDeadCorner
        : n === 3 ? d.shapeDeadT : d.shapeDeadCross;
    }
    return n === 2 ? (card.edges.includes('top') && card.edges.includes('bottom')) || (card.edges.includes('left') && card.edges.includes('right')) ? d.shapeStraight : d.shapeCorner
      : n === 3 ? d.shapeT : d.shapeCross;
  }
  if (card.kind === 'break') return `${d.cardBreak} · ${toolName(d, card.tool!)}`;
  if (card.kind === 'repair') return card.tools!.length === 2 ? `${d.cardRepair2} · ${toolName(d, card.tools![0])}/${toolName(d, card.tools![1])}` : `${d.cardRepair} · ${toolName(d, card.tools![0])}`;
  if (card.kind === 'map') return d.cardMap;
  return d.cardRockfall;
}
function toolName(d: any, tool: Tool): string {
  return tool === 'pick' ? d.toolPick : tool === 'lamp' ? d.toolLamp : d.toolCart;
}
function cardAbility(d: any, card: Card): string {
  if (card.kind === 'path') return card.path === 'deadend' ? d.abDeadend : d.abPath;
  if (card.kind === 'break') return d.abBreak(toolName(d, card.tool!));
  if (card.kind === 'repair') return card.tools!.length === 2 ? d.abRepair2(toolName(d, card.tools![0]), toolName(d, card.tools![1])) : d.abRepair(toolName(d, card.tools![0]));
  if (card.kind === 'map') return d.abMap;
  return d.abRockfall;
}

/* ---------- the mine ---------- */

function GoalFace({ cell, peeked, d }: { cell: BoardCell; peeked?: 'gold' | 'rock'; d: any }) {
  if (cell.faceDown) {
    return (
      <span className={`relative w-full h-full flex flex-col items-center justify-center rounded-lg border-2 border-[#2B2016] ${peeked === 'gold' ? 'ring-2 ring-[#FFD34D] shadow-[0_0_14px_3px_rgba(255,211,77,0.8)]' : peeked === 'rock' ? 'ring-2 ring-[#9CA3AF]' : ''}`} style={{ background: 'linear-gradient(165deg, #4A3220, #241708)' }}>
        <span className="disp font-extrabold text-[#F5B02E] leading-none" style={{ fontSize: 'clamp(14px, 2.2vw, 22px)' }}>?</span>
        {peeked && <span className="absolute right-0.5 top-0.5 leading-none text-[#FFD34D]"><IcoEye size={12} /></span>}
      </span>
    );
  }
  if (cell.isGold) {
    return (
      <span className="relative w-full h-full flex flex-col items-center justify-center rounded-lg border-2 border-[#2B2016] overflow-hidden" style={{ background: 'linear-gradient(165deg, #FFD34D, #B45309)' }}>
        <Nugget size={22} />
        <span className="disp font-extrabold text-[#2B2016] leading-none" style={{ fontSize: 'clamp(8px, 1.4vw, 12px)' }}>{d.goalGold}</span>
      </span>
    );
  }
  return (
    <span className="relative w-full h-full flex flex-col items-center justify-center rounded-lg border-2 border-[#2B2016]" style={{ background: 'linear-gradient(165deg, #6B7280, #374151)' }}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19 6 9 12 4l7 3 2 8-4 4H8L4 19Z" fill="#9CA3AF" stroke="#2B2016" strokeWidth="1.6" strokeLinejoin="round" /><path d="M6 9l6 3 7-5M12 12v6" fill="none" stroke="#4B5563" strokeWidth="1.4" strokeLinejoin="round" /></svg>
      <span className="disp font-extrabold text-white leading-none" style={{ fontSize: 'clamp(8px, 1.4vw, 12px)' }}>{d.goalRock}</span>
    </span>
  );
}

function StartFace() {
  return (
    <span className="relative w-full h-full flex items-center justify-center rounded-lg border-2 border-[#2B2016] overflow-hidden" style={{ background: 'linear-gradient(165deg, #6B4A26, #3A2A18)' }}>
      <TunnelSvg edges={['top', 'right', 'bottom', 'left']} deadend={false} size={26} />
      <span className="absolute inset-0 flex items-center justify-center">
        <svg width="34%" height="34%" viewBox="0 0 24 24" fill="none" stroke="#FFF3CF" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="M7 3v18 M17 3v18 M7 7h10 M7 12h10 M7 17h10" />
        </svg>
      </span>
    </span>
  );
}

/** The mine grid: placed cards + highlighted legal cells. Bounds cover
 *  placed cards and (when a path card is selected) its legal cells.
 *  Rows render top (max y) first. */
function MineBoard({ board, legal, targetMode, onCell, peekedGoals, peekFlash, d }: {
  board: BoardCell[]; legal: { x: number; y: number }[];
  targetMode: 'none' | 'map' | 'rockfall';
  onCell: (x: number, y: number, cell: BoardCell | undefined) => void;
  peekedGoals: Record<string, 'gold' | 'rock'>;
  peekFlash?: { key: string; result: 'gold' | 'rock' } | null;
  d: any;
}) {
  const xs = board.map(c => c.x).concat(legal.map(c => c.x));
  const ys = board.map(c => c.y).concat(legal.map(c => c.y));
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const byKey = new Map(board.map(c => [`${c.x},${c.y}`, c]));
  const legalSet = new Set(legal.map(c => `${c.x},${c.y}`));
  const cells: { x: number; y: number; cell?: BoardCell }[] = [];
  for (let y = maxY; y >= minY; y--) for (let x = minX; x <= maxX; x++) cells.push({ x, y, cell: byKey.get(`${x},${y}`) });
  // Cap the mine's rendered height (~380px) so the table still fits one
  // viewport when the mine grows sideways/upwards: shrink the grid width
  // (cells stay 5:7) instead of growing taller.
  const w = Math.min(560, 380 * (cols / rows) * (5 / 7));
  return (
    <div className="relative w-full mx-auto" style={{ maxWidth: `${w}px` }}>
      {peekFlash && (
        <div data-testid="peek-result" className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 rounded-full px-4 py-2 font-extrabold text-sm border-2 shadow-lg whitespace-nowrap ${peekFlash.result === 'gold' ? 'bg-[#FFD34D] text-[#2B2016] border-[#B45309] shadow-[0_0_18px_rgba(255,211,77,0.7)]' : 'bg-[#4B5563] text-white border-[#1F2937]'}`}>
          {peekFlash.result === 'gold' ? <><Nugget size={16} /> {d.peekGoldShort}</> : (
            <><svg width="16" height="16" viewBox="0 0 100 100" aria-hidden><path d="M20 78 L38 34 L58 58 L72 30 L88 78 Z" fill="#D1D5DB" stroke="#1F2937" strokeWidth="5" strokeLinejoin="round" /></svg> {d.peekRockShort}</>
          )}
        </div>
      )}
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {cells.map(({ x, y, cell }) => {
          const k = `${x},${y}`;
          const isLegal = legalSet.has(k);
          const isTarget = targetMode === 'map' ? cell?.kind === 'goal' && cell.faceDown
            : targetMode === 'rockfall' ? cell?.kind === 'tunnel' : false;
          const clickable = isLegal || isTarget;
          return (
            <button key={k} type="button" data-testid={`cell-${x}-${y}`}
              data-legal={isLegal ? '1' : undefined} data-target={isTarget ? '1' : undefined}
              disabled={!clickable}
              onClick={() => onCell(x, y, cell)}
              className={`relative aspect-[5/7] rounded-lg p-[2px] transition-all
                ${isLegal ? 'bg-[#F5B02E]/25 border-2 border-dashed border-[#F5B02E] animate-pulse' : ''}
                ${isTarget ? 'bg-[#2E7CD6]/25 border-2 border-dashed border-[#2E7CD6] animate-pulse' : ''}
                ${!clickable && !cell ? 'bg-[#2B1D0E] border-2 border-[#6B4A26]/50' : ''}
                ${cell ? 'bg-[#2B1D0E] border-2 border-[#6B4A26]' : ''}
                ${clickable ? 'cursor-pointer push' : 'cursor-default'}`}
              aria-label={cell ? `${cell.kind} ${x},${y}` : `cell ${x},${y}`}>
              {cell?.kind === 'start' && <StartFace />}
              {cell?.kind === 'goal' && <GoalFace cell={cell} peeked={peekedGoals[k]} d={d} />}
              {/* #19: peek result stays on the goal until the round ends —
                  not just the ~4s flash. Private: peekedGoals comes from
                  priv.mySeenGoals only (logic privateState), so nobody
                  else's page renders this pill. */}
              {cell?.kind === 'goal' && cell.faceDown && peekedGoals[k] && (
                <span data-testid={`peek-keep-${x}-${y}`} className={`pointer-events-none absolute -top-1 z-20 flex flex-col items-center rounded-full px-1.5 py-0.5 whitespace-nowrap border font-extrabold shadow ${x === maxX ? 'right-0' : 'left-1/2 -translate-x-1/2'} ${peekedGoals[k] === 'gold' ? 'bg-[#FFD34D] text-[#2B2016] border-[#B45309]' : 'bg-[#4B5563] text-white border-[#1F2937]'}`}>
                  <span className="text-[10px] leading-tight">{peekedGoals[k] === 'gold' ? d.peekGoldShort : d.peekRockShort}</span>
                  <span className="text-[8px] leading-tight font-bold opacity-80">{d.peekOnlyYou}</span>
                </span>
              )}
              {cell?.kind === 'tunnel' && cell.edges && (
                <span className="w-full h-full flex items-center justify-center rounded-lg border-2 border-[#2B2016]" style={{ background: 'linear-gradient(165deg, #6B4A26, #3A2A18)' }}>
                  <TunnelSvg edges={cell.edges} deadend={cell.path === 'deadend'} size={26} />
                </span>
              )}
              {isLegal && <span className="absolute inset-0 flex items-center justify-center pointer-events-none"><span className="disp text-[#F5B02E] font-black leading-none" style={{ fontSize: 'clamp(14px, 2.4vw, 24px)' }}>+</span></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The landing card fan (design 01): 5 real card faces fanned out —
 *  2 path cards + break-pick (red) + repair-lamp (teal) + 1 path card —
 *  with a few gold nuggets floating lightly around it. */
function CardFan({ d }: { d: any }) {
  const fan: { el: React.ReactNode; deg: number; lift: number; cls?: string }[] = [
    { el: <PathCardFace card={{ id: 'f1', kind: 'path', path: 'passage', edges: ['right', 'left'] }} size="fan" />, deg: -14, lift: 10 },
    { el: <PathCardFace card={{ id: 'f2', kind: 'path', path: 'passage', edges: ['top', 'right', 'bottom', 'left'] }} size="fan" />, deg: -7, lift: 4 },
    {
      el: (
        <span className="relative inline-flex">
          <ActionCardFace card={{ id: 'f3', kind: 'break', tool: 'pick' }} size="fan" />
          <span className="absolute bottom-5 left-0 right-0 text-center disp font-extrabold text-white text-[13px] leading-none whitespace-nowrap" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.7)' }}>{d.fanBreak}</span>
        </span>
      ), deg: 0, lift: 0, cls: 'relative z-20',
    },
    {
      el: (
        <span className="relative inline-flex">
          <ActionCardFace card={{ id: 'f4', kind: 'repair', tools: ['lamp'] }} size="fan" />
          <span className="absolute bottom-5 left-0 right-0 text-center disp font-extrabold text-white text-[13px] leading-none whitespace-nowrap" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.7)' }}>{d.fanRepair}</span>
        </span>
      ), deg: 7, lift: 4, cls: 'relative z-10',
    },
    { el: <PathCardFace card={{ id: 'f5', kind: 'path', path: 'passage', edges: ['top', 'right'] }} size="fan" />, deg: 14, lift: 10 },
  ];
  const nuggets = [
    { left: '2%', top: '6%', size: 16, dur: '3.2s', delay: '0s' },
    { left: '88%', top: '2%', size: 18, dur: '3.8s', delay: '0.6s' },
    { left: '96%', top: '58%', size: 13, dur: '3.0s', delay: '1.2s' },
    { left: '8%', top: '62%', size: 12, dur: '3.5s', delay: '0.9s' },
  ];
  return (
    <div className="relative flex justify-center items-end">
      {nuggets.map((n, i) => (
        <span key={i} className="absolute" style={{ left: n.left, top: n.top, animation: `floaty ${n.dur} ease-in-out ${n.delay} infinite` }}><Nugget size={n.size} /></span>
      ))}
      {fan.map((c, i) => (
        <span key={i} className={`flex-none -mx-1 ${c.cls ?? ''}`} style={{ transform: `rotate(${c.deg}deg) translateY(${c.lift}px)`, transformOrigin: '50% 120%' }}>{c.el}</span>
      ))}
    </div>
  );
}

/** Static sample mine for the laptop lobby art panel (design 02): the
 *  ladder, one dug tunnel, a dead-end rock branch and the 3 hidden
 *  goals — pure decoration, no game state behind it. */
function LobbyMineArt() {
  type Tok = Side[] | 'start' | 'goal' | 'rock' | null;
  const rows: Tok[][] = [
    [null, null, null, 'rock', null, null, null, null, 'goal'],
    [null, null, null, ['top', 'bottom'], null, null, null, null, null],
    ['start', ['left', 'right'], ['top', 'right', 'bottom', 'left'], ['left', 'right'], ['left', 'right'], ['left', 'right'], ['left', 'right'], ['left', 'right'], 'goal'],
    [null, null, ['top', 'bottom'], null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null, 'goal'],
    [null, null, null, null, null, null, null, null, null],
  ];
  return (
    <div className="w-full max-w-[380px] grid gap-[3px]" style={{ gridTemplateColumns: 'repeat(9, minmax(0, 1fr))' }}>
      {rows.flatMap((row, y) => row.map((tok, x) => {
        const k = `${x}-${y}`;
        const tunnel = Array.isArray(tok);
        return (
          <span key={k} className={`aspect-square rounded-md border flex items-center justify-center overflow-hidden ${tok === 'goal' ? 'border-dashed border-2 border-[#F5B02E] bg-[#241708]' : 'border-[#6B4A26]/60 ' + (tunnel || tok === 'start' ? 'bg-[#4A3220]' : 'bg-[#2B1D0E]')}`}>
            {tok === 'start' && (
              <span className="relative w-full h-full flex items-center justify-center" style={{ background: 'linear-gradient(165deg, #6B4A26, #3A2A18)' }}>
                <TunnelSvg edges={['top', 'right', 'bottom', 'left']} deadend={false} size={40} />
                <span className="absolute inset-0 flex items-center justify-center">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFF3CF" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M7 3v18 M17 3v18 M7 7h10 M7 12h10 M7 17h10" /></svg>
                </span>
              </span>
            )}
            {tok === 'goal' && <span className="disp font-extrabold text-[#F5B02E] text-lg leading-none">?</span>}
            {tok === 'rock' && (
              <svg width="28" height="28" viewBox="0 0 100 100" aria-hidden>
                <path d="M22 78 L40 26 L62 44 L82 30 L90 78 Z" fill="#78716C" stroke="#2B2016" strokeWidth="4" strokeLinejoin="round" />
              </svg>
            )}
            {tunnel && <TunnelSvg edges={tok} deadend={false} size={40} />}
          </span>
        );
      }))}
    </div>
  );
}

/** Laptop left-panel copy for the role reveal (design 01/02): the
 *  panel carries the eyebrow + big title + description, so on laptop
 *  the right column drops its own "Vai bí mật của bạn" heading to
 *  avoid repeating the same words. Phone keeps the heading (no panel). */
const ROLE_PANEL_COPY: Record<'miner' | 'saboteur', Record<Lang, { eyebrow: string; title: string; desc: string }>> = {
  miner: {
    vi: { eyebrow: 'VAI BÍ MẬT', title: 'Xem vai của bạn', desc: 'Thợ mỏ hay Kẻ phá hoại? Che màn hình, đừng để ai thấy.' },
    en: { eyebrow: 'SECRET ROLE', title: 'See your role', desc: 'Miner or Saboteur? Hide your screen, don’t let anyone see.' },
  },
  // Neutral hero for BOTH roles (batch 7): the design's saboteur hero
  // ("Bạn là Kẻ phá hoại" in 48px) leaks identity to anyone glancing at
  // the laptop — same refusal as Resistance batch 6. Only the secret
  // card in the right column differs.
  saboteur: {
    vi: { eyebrow: 'VAI BÍ MẬT', title: 'Xem vai của bạn', desc: 'Thợ mỏ hay Kẻ phá hoại? Che màn hình, đừng để ai thấy.' },
    en: { eyebrow: 'SECRET ROLE', title: 'See your role', desc: 'Miner or Saboteur? Hide your screen, don’t let anyone see.' },
  },
};

/** Full-screen role reveal (design 03/03b): shown once per round when
 *  my role for that round first becomes known. Client-local only —
 *  dismissing it just hides it here; it never blocks anyone else and
 *  touches no engine state.
 *  Laptop (≥1024px): 2-column layout per the laptop design — dark-brown
 *  gradient left panel (back-to-hub + eyebrow + big title + description)
 *  + 520px right column with the role card and the CTA. Phone keeps the
 *  original single-column overlay. */
function RoleRevealOverlay({ role, seed, d, lang, onSeen }: { role: 'miner' | 'saboteur'; seed: string; d: any; lang: Lang; onSeen: () => void }) {
  const miner = role === 'miner';
  const copy = ROLE_PANEL_COPY[role][lang];
  return (
    <div className="fixed inset-0 z-[60] bg-[#1E1409] overflow-auto lg:overflow-hidden" data-testid="role-reveal" role="dialog" aria-modal="true">
      <div className="flex min-h-full flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_520px] lg:h-full">
        {/* Laptop left panel (design 01/02) — hidden on phone. The back
          button uses the exact same action as the table's "← Sảnh game"
          link (location.href = location.pathname). */}
        <div className="hidden lg:flex flex-col p-8 xl:p-12" style={{ background: 'radial-gradient(circle at 50% 75%, #6B4A26 0%, #1E1409 70%)' }}>
          <div className="flex-none">
            <button type="button" className="disp font-extrabold text-sm text-[#FFF3CF] border-2 border-[#FFF3CF]/40 rounded-full px-4 py-2 push" onClick={() => { location.href = location.pathname; }}>
              {lang === 'vi' ? '‹ Sảnh game' : '‹ Game hub'}
            </button>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
            <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{copy.eyebrow}</p>
            <h2 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-tight mt-3">{copy.title}</h2>
            <p className="font-bold text-[#D8CDB4] text-base leading-snug mt-3 max-w-md">{copy.desc}</p>
          </div>
        </div>
        {/* Right column: 520px on laptop, full width on phone. */}
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-6 lg:px-6 lg:py-4 lg:border-l lg:border-[#6B4A26]/60">
          <div className="w-full max-w-md flex flex-col items-center my-auto lg:my-0">
            <h2 className="disp text-[#FFF3CF] font-extrabold text-2xl text-center leading-tight lg:hidden">{d.roleSecret}</h2>
            <p className="font-bold text-[#D8CDB4] text-sm text-center mt-1 lg:hidden">{d.roleSecretSub}</p>
            <div className="w-full max-w-[340px] rounded-[28px] border-4 border-white mt-6 lg:mt-0 px-4 pt-5 pb-6 flex flex-col items-center"
              style={{ background: miner ? 'linear-gradient(165deg, #F5B02E, #92400E)' : 'linear-gradient(165deg, #7F1D1D, #111827)' }}>
              <p className="disp font-extrabold text-white/90 tracking-[0.2em] text-xs">{d.roleYours}</p>
              <div className="mt-3"><RoleCat role={role} seed={seed} size={132} /></div>
              <p className="disp text-white font-extrabold text-4xl mt-3 text-center leading-none">{miner ? d.roleMiner : d.roleSaboteur}</p>
              <div className="flex items-center gap-2 mt-3">
                {(['pick', 'lamp', 'cart'] as Tool[]).map(t => (
                  <span key={t} className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-black/25 border-2 border-white/40"><ToolArt tool={t} size={26} /></span>
                ))}
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/35 text-white font-extrabold text-sm px-4 py-1.5">
                {miner ? d.roleMinerGoal : d.roleSabGoal} <Nugget size={16} />
              </span>
            </div>
            <button className={`${BTN} btn-amber w-full max-w-[340px] mt-5 !py-4 !text-lg`} onClick={onSeen}>{d.roleSeenBtn}</button>
          </div>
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

function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  // Batch 7: 3-page pager, no inner scroll (the design guide scrolls;
  // Hải Anh's one-screen rule wins, same as Resistance batch 6).
  // P1 roles + path, P2 action, P3 gold + quick rules — measured:
  // 2 pages overflowed 312x675 by ~200px.
  const [page, setPage] = useState(0);
  const pathSamples: { card: PathCard }[] = [
    { card: { id: 'p1', kind: 'path', path: 'passage', edges: ['right', 'left'] } },
    { card: { id: 'p2', kind: 'path', path: 'passage', edges: ['top', 'bottom'] } },
    { card: { id: 'p3', kind: 'path', path: 'passage', edges: ['top', 'right'] } },
    { card: { id: 'p4', kind: 'path', path: 'passage', edges: ['top', 'right', 'left'] } },
    { card: { id: 'p5', kind: 'path', path: 'passage', edges: ['top', 'right', 'bottom', 'left'] } },
    { card: { id: 'p6', kind: 'path', path: 'deadend', edges: ['top', 'right'] } },
    { card: { id: 'p7', kind: 'path', path: 'deadend', edges: ['top', 'right', 'left'] } },
  ];
  const actionSamples: { card: Card; label: string }[] = [
    { card: { id: 'h4', kind: 'break', tool: 'pick' }, label: `${d.cardBreak} · ${d.toolPick}` },
    { card: { id: 'h5', kind: 'repair', tools: ['pick', 'lamp'] }, label: d.cardRepair2 },
    { card: { id: 'h6', kind: 'map' }, label: d.cardMap },
    { card: { id: 'h7', kind: 'rockfall' }, label: d.cardRockfall },
  ];
  const secCls = 'disp font-extrabold text-lg [@media(max-height:700px)]:text-base mt-3 [@media(max-height:700px)]:mt-2 mb-1.5';
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3" onClick={onClose}>
      <div data-testid="howto-modal" data-page={page} className={`${PANEL_CLS} relative max-w-lg w-full text-[#FFF3CF] p-4 [@media(max-height:700px)]:p-3`} onClick={e => e.stopPropagation()}>
        <button className="absolute right-3 top-3 w-9 h-9 rounded-full bg-[#1E1409] border-2 border-[#6B4A26] text-[#FFF3CF] flex items-center justify-center push" onClick={onClose} aria-label={d.close} title={d.close}><IcoClose size={16} /></button>
        <h2 className="text-2xl [@media(max-height:700px)]:text-xl font-extrabold mb-0.5 pr-10">{d.how}</h2>
        <p className="font-bold text-sm text-[#D8CDB4]">{d.howSub}</p>
        {page === 0 && (<>
          <h3 className={secCls}>{d.twoRoles}</h3>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border-2 border-[#F5B02E] bg-[#1E1409] p-2.5 flex flex-col items-center text-center">
              <MinerHat size={48} />
              <span className="disp font-extrabold mt-0.5">{d.roleMiner}</span>
              <span className="font-bold text-sm text-[#D8CDB4] leading-snug">{d.roleMinerGoal}</span>
            </div>
            <div className="rounded-2xl border-2 border-[#C23B32] bg-[#1E1409] p-2.5 flex flex-col items-center text-center">
              <SabCap size={48} />
              <span className="disp font-extrabold mt-0.5">{d.roleSaboteur}</span>
              <span className="font-bold text-sm text-[#D8CDB4] leading-snug">{d.roleSabGoal}</span>
            </div>
          </div>
          <h3 className={secCls}>{d.pathSection}</h3>
          <div className="flex flex-wrap gap-1.5 justify-center bg-[#1E1409] rounded-2xl border-2 border-[#6B4A26] p-2.5">
            {pathSamples.map(s => <PathCardFace key={s.card.id} card={s.card} size="xxs" />)}
          </div>
          <p className="font-bold text-sm text-[#D8CDB4] leading-snug mt-2">{d.pathRule}</p>
        </>)}
        {page === 1 && (<>
          <h3 className={secCls}>{d.actionSection}</h3>
          <div className="space-y-2 [@media(max-height:700px)]:space-y-1.5">
            {actionSamples.map(s => (
              <div key={s.card.id} className="flex items-center gap-3 bg-[#1E1409] rounded-2xl border-2 border-[#6B4A26] p-2 [@media(max-height:700px)]:p-1.5 min-w-0">
                <span className="[@media(max-height:700px)]:hidden"><ActionCardFace card={s.card as ActionCard} size="sm" d={d} /></span>
                <span className="hidden [@media(max-height:700px)]:block"><ActionCardFace card={s.card as ActionCard} size="xs" d={d} /></span>
                <span className="min-w-0">
                  <span className="block disp font-extrabold leading-tight">{s.label}</span>
                  <span className="block font-bold text-sm text-[#D8CDB4] leading-snug">{cardAbility(d, s.card)}</span>
                </span>
              </div>
            ))}
          </div>
        </>)}
        {page === 2 && (<>
          <h3 className={secCls}>{d.goldSection}</h3>
          <div className="bg-[#1E1409] rounded-2xl border-2 border-[#6B4A26] p-2.5">
            <div className="flex justify-center gap-3">
              {[1, 2, 3].map(v => (
                <span key={v} className="flex flex-col items-center">
                  <span className="relative w-[52px] [@media(max-height:700px)]:w-[44px] aspect-[5/7] rounded-xl border-[3px] border-[#2B2016] flex flex-col items-center justify-center" style={{ background: 'linear-gradient(165deg, #FFD34D, #B45309)', boxShadow: '0 3px 0 rgba(43,32,22,0.9)' }}>
                    <span className="flex gap-0.5 flex-wrap justify-center px-1">{Array.from({ length: v }).map((_, i) => <Nugget key={i} size={11} />)}</span>
                    <span className="disp font-extrabold text-[#2B2016] text-xl leading-none mt-0.5">{v}</span>
                  </span>
                  <span className="font-extrabold text-xs text-[#FFF3CF] mt-0.5">{d.goldCount(v === 1 ? 16 : v === 2 ? 8 : 4)}</span>
                </span>
              ))}
            </div>
            <p className="font-bold text-[13px] text-[#D8CDB4] leading-snug mt-2">{d.goldRuleMiners} {d.goldRuleSabs}</p>
          </div>
          <h3 className={secCls}>{d.quickRules}</h3>
          <ul className="space-y-0.5 text-left text-sm leading-snug list-disc pl-5 marker:text-[#F5B02E]">
            {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
          </ul>
        </>)}
        <div className="flex items-center gap-2 mt-3">
          {page > 0 && <button className={`${BTN} bg-[#1E1409] text-[#FFF3CF] border-2 border-[#6B4A26] flex-1 !py-2`} data-testid="howto-back" onClick={() => setPage(page - 1)}>{d.howBack}</button>}
          <span className="flex gap-1.5 mx-auto" aria-hidden>
            {[0, 1, 2].map(i => <span key={i} className={`w-2.5 h-2.5 rounded-full ${page === i ? 'bg-[#F5B02E]' : 'bg-[#6B4A26]'}`} />)}
          </span>
          {page < 2
            ? <button className={`${BTN} btn-amber flex-1 !py-2`} data-testid="howto-next" onClick={() => setPage(page + 1)}>{d.howNext}</button>
            : <button className={`${BTN} btn-amber flex-1 !py-2`} data-testid="howto-ok" onClick={onClose}>{d.gotIt}</button>}
        </div>
      </div>
    </div>
  );
}

export default function SaboteurApp() {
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
  const [selected, setSelected] = useState<string | null>(null);
  const [rotated, setRotated] = useState(false);
  const [repairPick, setRepairPick] = useState<{ playerId: string } | null>(null);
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

  // Role reveal (#14): one local overlay per entry into a round. The
  // overlay is purely client-side — dismissing it only hides it here,
  // it never blocks other players and touches no engine state.
  const [roleEntry, setRoleEntry] = useState(0);
  const [roleDismissedEntry, setRoleDismissedEntry] = useState(0);
  const prevPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    if (phase === 'playing' && prevPhaseRef.current !== 'playing') setRoleEntry(e => e + 1);
    prevPhaseRef.current = phase;
  }, [phase]);

  const me = pub?.players.find(p => p.id === joined?.playerId);

  // Peek flash (#35): when my private seen-goals gain a new entry (I just
  // peeked a goal), flash the result on the board for ~4s — readable on
  // touch, no hover needed.
  const [peekFlash, setPeekFlash] = useState<{ key: string; result: 'gold' | 'rock' } | null>(null);
  const seenKeysRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const seen = priv?.mySeenGoals ?? {};
    const prev = seenKeysRef.current;
    const fresh = Object.keys(seen).filter(k => !prev.has(k));
    seenKeysRef.current = new Set(Object.keys(seen));
    if (fresh.length === 0) return;
    const key = fresh[fresh.length - 1];
    setPeekFlash({ key, result: seen[key] });
    const t = setTimeout(() => setPeekFlash(null), 4000);
    return () => clearTimeout(t);
  }, [priv?.mySeenGoals]);

  // Rock-goal reveal moment: when a goal flips face-down → rock the
  // round continues, but everyone should notice the goal is dead.
  // Detect the public board transition and flash a banner ~2.6s.
  const [rockFlash, setRockFlash] = useState(0);
  const prevGoalsRef = useRef<Record<string, boolean>>({});
  useEffect(() => {
    if (!pub) return;
    const prev = prevGoalsRef.current;
    const next: Record<string, boolean> = {};
    let flippedRock = false;
    for (const c of pub.board) {
      if (c.kind !== 'goal') continue;
      const k = `${c.x},${c.y}`;
      next[k] = c.faceDown;
      if (prev[k] === true && !c.faceDown && !c.isGold) flippedRock = true;
    }
    prevGoalsRef.current = next;
    if (flippedRock) {
      setRockFlash(f => f + 1);
      sfx('pop', muted);
      const t = setTimeout(() => setRockFlash(0), 2600);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.board]);

  // Gold-found moment (#37): goldPick only ever opens when miners found
  // the gold goal, so entering that phase IS the celebration moment.
  // Local overlay only — dismissing it just reveals the pick modal.
  const [goldEntry, setGoldEntry] = useState(0);
  const [goldDismissedEntry, setGoldDismissedEntry] = useState(0);
  const goldPrevPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    if (phase === 'goldPick' && goldPrevPhaseRef.current !== 'goldPick') setGoldEntry(e => e + 1);
    goldPrevPhaseRef.current = phase;
  }, [phase]);
  const showGoldMoment = phase === 'goldPick' && goldEntry > 0 && goldDismissedEntry !== goldEntry;
  const myHand: Card[] = priv?.myHand ?? [];
  const selectedCard = myHand.find(c => c.id === selected) ?? null;
  const isMyTurn = phase === 'playing' && pub?.turn === joined?.playerId;
  const turnPlayer = pub?.players.find(p => p.id === pub?.turn);
  const iAmPicker = phase === 'goldPick' && pub?.goldPick?.pickerId === joined?.playerId;
  const goldPickCards = priv?.goldPickCards ?? null;

  // Legal cells for the selected path card (recomputed from the public board).
  // A player with any broken tool cannot place path cards at all (the
  // engine rejects them), so no cells are highlighted then — the player
  // must repair or discard instead of tapping cells that do nothing.
  const iAmBroken = (me?.broken.length ?? 0) > 0;
  const legal = selectedCard?.kind === 'path' && pub && !iAmBroken
    ? legalCellsOnBoard(pub.board, selectedCard as PathCard, rotated) : [];
  const targetMode: 'none' | 'map' | 'rockfall' =
    selectedCard?.kind === 'map' ? 'map' : selectedCard?.kind === 'rockfall' ? 'rockfall' : 'none';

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
      }, 'saboteur');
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
    if (pub.phase === 'results' && prevPhase.current !== 'results') sfx((pub.winners ?? []).includes(joined.playerId) ? 'win' : 'lose', muted);
    prevPhase.current = pub.phase;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // A soft chime when my turn starts; clear the selection on phase/turn change.
  const prevTurn = useRef<string | null>(null);
  useEffect(() => {
    if (pub?.phase === 'playing' && pub.turn !== prevTurn.current) {
      if (prevTurn.current !== null && pub.turn === joined?.playerId) sfx('pop', muted);
      prevTurn.current = pub.turn;
      setSelected(null); setRotated(false); setRepairPick(null);
    }
    if (pub?.phase !== 'playing') prevTurn.current = null;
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
      }, 'saboteur', getNet().getBrokerUrl?.());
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
    if (phase !== 'playing' || !isMyTurn) return;
    if (selected === c.id) { setSelected(null); setRotated(false); setRepairPick(null); return; }
    setSelected(c.id); setRotated(false); setRepairPick(null);
  };
  const doDiscard = () => {
    if (!selectedCard || !isMyTurn) return;
    getNet().nightAction('discardCard', undefined, { cardId: selectedCard.id });
    setSelected(null); setRotated(false); setRepairPick(null);
  };
  const doCancel = () => { setSelected(null); setRotated(false); setRepairPick(null); };
  const doRotate = () => { if (selectedCard?.kind === 'path') setRotated(r => !r); };
  const onCellTap = (x: number, y: number, cell: BoardCell | undefined) => {
    if (!selectedCard || !isMyTurn) return;
    if (selectedCard.kind === 'path') {
      if (legal.some(c => c.x === x && c.y === y)) {
        getNet().nightAction('playPath', undefined, { cardId: selectedCard.id, x, y, rotated });
        setSelected(null); setRotated(false);
      }
      return;
    }
    if (selectedCard.kind === 'map' && cell?.kind === 'goal' && cell.faceDown) {
      getNet().nightAction('playAction', undefined, { cardId: selectedCard.id, target: { goalKey: `${x},${y}` } });
      setSelected(null);
      return;
    }
    if (selectedCard.kind === 'rockfall' && cell?.kind === 'tunnel') {
      getNet().nightAction('playAction', undefined, { cardId: selectedCard.id, target: { x, y } });
      setSelected(null);
    }
  };
  const onPlayerTap = (pid: string) => {
    if (!selectedCard || !isMyTurn) return;
    const target = pub?.players.find(p => p.id === pid);
    if (!target) return;
    if (selectedCard.kind === 'break' && selectedCard.tool) {
      // Rule (#28): break hits ANOTHER player — never yourself.
      if (pid === joined?.playerId) return;
      if (target.broken.includes(selectedCard.tool)) return;
      getNet().nightAction('playAction', undefined, { cardId: selectedCard.id, target: { playerId: pid } });
      setSelected(null);
      return;
    }
    if (selectedCard.kind === 'repair' && selectedCard.tools) {
      const brokenHere = selectedCard.tools.filter(t => target.broken.includes(t));
      if (brokenHere.length === 0) return;
      if (brokenHere.length === 1) {
        getNet().nightAction('playAction', undefined, { cardId: selectedCard.id, target: { playerId: pid, tool: brokenHere[0] } });
        setSelected(null);
        return;
      }
      // Both broken and the card repairs one of two: pick the tool.
      setRepairPick({ playerId: pid });
    }
  };
  const onRepairToolPick = (tool: Tool) => {
    if (!selectedCard || !repairPick) return;
    getNet().nightAction('playAction', undefined, { cardId: selectedCard.id, target: { playerId: repairPick.playerId, tool } });
    setSelected(null); setRepairPick(null);
  };
  const doPickGold = (cardId: string) => {
    if (!iAmPicker) return;
    getNet().nightAction('pickGold', undefined, { cardId });
  };

  /* ---------- shared bits ---------- */
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const rankings = pub ? [...pub.players].sort((a, b) => (b.nuggets ?? 0) - (a.nuggets ?? 0)) : [];
  // Session standings (hub pattern): wins are tracked in logic and
  // published every state — the results screen just never rendered them.
  const standings = pub ? [...pub.players].filter(p => (p.wins ?? 0) > 0).sort((a, b) => (b.wins - a.wins) || ((b.nuggets ?? 0) - (a.nuggets ?? 0))) : [];
  const myNuggets = priv?.myNuggets ?? 0;
  const mySeen = priv?.mySeenGoals ?? {};


  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#2B1D0E] border-2 border-[#6B4A26] rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#D8CDB4] shrink-0">{lastChat.fromName}: </span>
      <span className="font-bold text-sm truncate flex-1 min-w-0 text-[#FFF3CF]">{chatPreview(d, lastChat.text, SABOTEUR_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF3CF] text-sm bg-[#2B1D0E] border-2 border-[#6B4A26] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} aria-label={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={19} /></button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#6B4A26] lg:border-[#2B2016]' : 'border-[#6B4A26]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#2B1D0E] text-[#D8CDB4] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#2B1D0E] text-[#D8CDB4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#2B1D0E] text-[#D8CDB4] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#2B1D0E] text-[#D8CDB4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
        <button className={`${invite ? landChip : 'hidden lg:block disp font-extrabold text-sm bg-[#2B1D0E] border-2 border-[#6B4A26] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#2B2016]' : ''}`}>{status} <button className="text-[#FF8A80] font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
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
            heroBg="#241708"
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
      <div className="min-h-dvh text-[#FFF3CF]" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #4A2E10 0%, ${BG} 65%)` }}>
        <div className="max-w-md lg:max-w-5xl mx-auto min-h-dvh flex flex-col">
          {topRow(false)}
          <div className="flex-1 flex flex-col lg:grid lg:grid-cols-2 lg:gap-8 lg:items-stretch lg:px-6 lg:min-h-0">
            <div className="flex-1 flex flex-col min-h-0">
              <div className="text-center px-4 pt-6 [@media(max-height:700px)]:pt-2">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF3CF] font-extrabold text-5xl [@media(max-height:700px)]:text-4xl leading-none mt-2">{d.title}</h1>
                <p className="text-[#F4EFFF] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <div className="hidden lg:flex flex-1 flex-col items-center justify-center gap-2 py-4">
                <PickaxeIcon size={120} />
              </div>
              <div className="mt-auto overflow-hidden pt-2 pb-9 [@media(max-height:700px)]:pb-3 h-[168px] [@media(max-height:700px)]:h-[100px] lg:h-[220px] lg:pb-12 flex items-end justify-center">
                <div className="lg:scale-[1.3] origin-bottom"><CardFan d={d} /></div>
              </div>
            </div>
            <div className="bg-[#2B1D0E] border-2 border-[#6B4A26] rounded-t-[28px] lg:rounded-[28px] px-4 pt-4 [@media(max-height:700px)]:pt-3 pb-6 [@media(max-height:700px)]:pb-3 mt-5 [@media(max-height:700px)]:mt-3 lg:mt-0 lg:self-center">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF3CF] font-extrabold text-3xl leading-none">{d.downWeGo}</h2>
                <p className="text-[#D8CDB4] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp font-extrabold text-sm text-[#FFF3CF]">{d.name}</label>
              <input className={INP_DARK} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 [@media(max-height:700px)]:mt-2 mb-3 [@media(max-height:700px)]:mb-2">
                <span className="flex-1 border-t-2 border-[#6B4A26]" />
                <span className="disp font-extrabold text-xs text-[#D8CDB4] tracking-wide">{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#6B4A26]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} bg-[#0E7C6B] text-white border-2 border-[#0B0918]`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#D8CDB4] underline inline-flex items-center gap-1" onClick={() => setForceCreate(true)}><IcoPlus size={13} /> {d.create}</button></p>)}
              {statusBlock(false)}
              <p className="text-center mt-4 [@media(max-height:700px)]:mt-2">
                <button className="font-bold text-sm text-[#FFF3CF] underline" onClick={() => setShowHelp(true)}>{d.howLink}</button>
              </p>
              <p className="hidden lg:block text-center mt-3 font-bold text-sm text-[#D8CDB4]">{d.landingFoot} · {d.footRounds}</p>
            </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  const myRole = priv?.myRole ?? null;
  const lastRound = pub?.lastRound ?? null;
  const showRoleReveal = (phase === 'playing' || phase === 'goldPick') && !!myRole && roleEntry > 0 && roleDismissedEntry !== roleEntry;

  return (
    <div className="min-h-dvh bg-[#1E1409] text-[#FFF3CF] transition-colors duration-1000">
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-2">
        {phase !== 'lobby' && (<TopBar logo={<PickaxeIcon size={28} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />)}
        {(phase === 'roundEnd' || phase === 'results') && (<button className="disp font-extrabold text-[#F5B02E] text-sm mb-2 [@media(max-height:700px)]:mb-1" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center"><IcoSpinner size={15} /> {d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div className="lg:grid lg:grid-cols-[440px_1fr] lg:gap-6 lg:min-h-[calc(100dvh-24px)]">
            {/* Laptop art panel (H4): full-height left column */}
            <div className="hidden lg:flex flex-col rounded-[28px] border-2 border-[#6B4A26] p-6 relative overflow-hidden" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #4A2E10 0%, ${BG} 65%)` }}>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] text-center">{d.kicker}</p>
              <h2 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-none mt-2 text-center">{d.title}</h2>
              <p className="text-[#F4EFFF] font-bold mt-2 leading-snug text-center">{d.subtitle}</p>
              <div className="flex-1 flex items-center justify-center py-6">
                <LobbyMineArt />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1.5 [@media(max-height:700px)]:mb-1">
                <button className="w-11 h-11 [@media(max-height:700px)]:w-9 [@media(max-height:700px)]:h-9 flex-none rounded-2xl bg-[#2B1D0E] border-2 border-[#6B4A26] push font-extrabold text-xl text-[#FFF3CF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}>‹</button>
                <div className="min-w-0">
                  <h2 className="disp font-extrabold text-xl leading-none text-[#FFF3CF]">{d.lobby}</h2>
                  <p className="font-bold text-[#D8CDB4] text-sm mt-0.5">{d.lobbySub(MIN_PLAYERS, MAX_PLAYERS)}</p>
                </div>
                <span className="flex-1" />
                <button title={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} aria-label={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} className="w-9 h-9 flex-none push rounded-full bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF] flex items-center justify-center" onClick={toggleMuted}><IcoSpeaker muted={muted} size={16} /></button>
                <button className="w-9 h-9 flex-none rounded-full bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF] font-extrabold text-lg push" onClick={() => setShowHelp(true)} title={d.cardGuide} aria-label={d.cardGuide}>?</button>
                <span className="hidden sm:block font-bold text-[#D8CDB4] text-sm">{connected}/{MAX_PLAYERS}</span>
              </div>
              <div className={`${PANEL_CLS} px-4 py-1 flex items-center gap-3 hard`}>
                <div className="min-w-0">
                  <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                  <div className="disp font-extrabold text-2xl min-[360px]:text-3xl [@media(max-height:700px)]:text-2xl tracking-[0.18em] text-[#FFF3CF] leading-none mt-0.5" data-testid="room-code">{pub!.roomCode}</div>
                </div>
                <span className="flex-1" />
                <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=saboteur&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? <span className="inline-flex items-center gap-1"><IcoCheck size={14} /> {d.copied}</span> : <span className="inline-flex items-center gap-1"><IcoLink size={14} /> {d.copyLink}</span>}</button>
              </div>

              <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-4 mt-1.5">
                <div className={`${PANEL_CLS} p-2 [@media(max-height:700px)]:p-1.5 text-[#FFF3CF]`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="disp font-extrabold text-lg [@media(max-height:700px)]:text-base">{d.players}</h3>
                    <span className="flex items-center gap-2">
                      {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                        <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#1E1409] border-2 border-[#6B4A26] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
                      )}
                      <span className="font-bold text-[#D8CDB4] text-sm">{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                    </span>
                  </div>
                  {/* >6 players: 2-column compact grid so a full 10-player
                      lobby still fits one screen (phone + 125% zoom). */}
                  <div className={`grid gap-1 my-1.5 [@media(max-height:700px)]:my-1 ${pub!.players.length > 6 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {pub!.players.map(p => {
                      const many = pub!.players.length > 6;
                      return (
                      <div key={p.id} className={`flex items-center gap-2 rounded-2xl px-2 py-0.5 border-2 min-w-0 ${p.id === joined.playerId ? 'bg-[#1E1409] border-[#F5B02E]' : 'bg-[#1E1409] border-[#6B4A26]'}`}>
                        <span className="flex-none"><SabAvatar playerId={p.id} avatarId={p.avatar} size={many ? 28 : 36} /></span>
                        {/* Crowded lobby: drop the "Bot " prefix so the
                            distinguishing name survives truncation (the
                            BOT pill already marks the seat). */}
                        <span className={`flex-1 min-w-0 font-bold truncate text-[#FFF3CF] ${many ? 'text-[13px]' : 'text-sm'}`}>{many && p.isBot ? p.name.replace(/^Bot /, '') : p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{!p.connected && <span className="text-[#FF8A80]"> • {d.offline}</span>}</span>
                        {p.isHost && <span title={d.host} className="flex-none inline-flex items-center gap-1 bg-[#F5B02E] text-[#2B2016] text-xs font-extrabold leading-tight rounded-full px-2 py-0.5">{many ? <IcoCrown size={12} /> : d.host}</span>}
                        {p.isBot && <span data-testid="bot-badge" title={d.botTag} className="flex-none inline-flex items-center gap-1 text-[10px] font-extrabold bg-[#4B2F7A] text-[#D9C8FF] rounded-full px-1.5 py-0.5"><IcoBot size={10} />{!many && <> {d.botTag}</>}</span>}
                        {joined.isHost && p.id !== joined.playerId && (
                          <button title={p.isBot ? d.removeBot : d.kick} aria-label={p.isBot ? d.removeBot : d.kick}
                            onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                            className={`flex-none ${many ? 'w-7 h-7 [@media(max-height:700px)]:w-6 [@media(max-height:700px)]:h-6' : 'w-8 h-8'} rounded-full bg-[#7F1D1D] text-[#FF8A80] flex items-center justify-center push`}><IcoClose size={14} /></button>)}
                      </div>
                      );
                    })}
                  </div>
                  <button className={`${BTN} bg-[#1E1409] text-[#FF8A80] border-2 border-[#6B4A26] w-full !py-1.5 [@media(max-height:700px)]:!py-1`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
                </div>

                {/* Rule options — host only; bare labels, no long subtitles (B-05) */}
                <div className={`${PANEL_CLS} p-2.5 [@media(max-height:700px)]:p-2 mt-1.5 lg:mt-0 text-[#FFF3CF]`}>
                  <h3 className="disp font-extrabold text-lg [@media(max-height:700px)]:text-base">{d.rulesTitle}{!joined.isHost && <span className="text-sm font-bold text-[#D8CDB4]"> ({d.hostOnlyShort})</span>}</h3>
                  <div className="mt-1.5 space-y-2">
                    <div>
                      <div className="font-extrabold leading-tight">{d.ruleTurnSeconds}</div>
                      <div className="flex gap-2 mt-1.5">
                        {([45, 60, 90, 0] as const).map(sec => (
                          <button key={sec} data-testid={`turn-seconds-${sec}`} aria-pressed={pub!.config.turnSeconds === sec}
                            disabled={!joined.isHost}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: sec } }); }}
                            className={`disp flex-1 py-1.5 rounded-2xl font-extrabold hard push disabled:opacity-70 ${pub!.config.turnSeconds === sec ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#1E1409] text-[#FFF3CF] border-2 border-[#6B4A26]'}`}>{sec === 0 ? d.turnFree : `${sec}s`}</button>
                        ))}
                      </div>
                      <p className="font-bold text-[#D8CDB4] text-xs mt-1.5 [@media(max-height:700px)]:hidden">{d.ruleTurnSecondsSub}</p>
                    </div>
                  </div>
                  {joined.isHost ? (
                    <>
                      <div className="flex gap-2 mt-1.5">
                        <button className={`${BTN} btn-amber flex-1 !py-2.5 [@media(max-height:700px)]:!py-2`} disabled={connected < MIN_PLAYERS}
                          onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                        <button className="hidden lg:block disp px-4 py-3 rounded-2xl font-extrabold hard push bg-[#1E1409] border-2 border-[#6B4A26] text-[#FFF3CF]" onClick={() => setShowHelp(true)}>{d.how}</button>
                      </div>
                      {connected < MIN_PLAYERS && <p className="text-center font-bold text-[#FF8A80] text-xs mt-2">{d.need2}</p>}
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

        {(phase === 'playing' || phase === 'goldPick') && pub && (
          <div>
            {/* header: back + round + turn + my role/gold + deck + timer
                in one wrapping row (saves two stacked rows on phone). */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <button className="disp font-extrabold text-[#F5B02E] text-sm whitespace-nowrap" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
              <h2 className="disp font-extrabold text-xl sm:text-2xl leading-none whitespace-nowrap text-[#FFF3CF]">{d.roundOf(pub.round)}</h2>
              <span className={`font-extrabold text-sm whitespace-nowrap ${isMyTurn ? 'text-[#F5B02E]' : 'text-[#D8CDB4]'}`}>
                {isMyTurn ? d.yourTurn : turnPlayer ? d.turnOf(turnPlayer.name) : ''}
              </span>
              {phase === 'goldPick' && pub.goldPick && (
                <span className="font-extrabold text-sm text-[#F5B02E] whitespace-nowrap">
                  {iAmPicker ? d.pickGoldTitle : d.pickingGold(playerName(pub.goldPick.pickerId))}
                </span>
              )}
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-extrabold border-2 ${myRole === 'saboteur' ? 'bg-[#7F1D1D] border-[#C23B32] text-white' : 'bg-[#2B1D0E] border-[#F5B02E] text-[#F5B02E]'}`} data-testid="my-role">
                {myRole === 'saboteur' ? <SabCap size={18} /> : <MinerHat size={18} />}{myRole === 'saboteur' ? d.roleSaboteur : d.roleMiner}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-extrabold bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF]" data-testid="my-nuggets">
                <Nugget size={15} /> {myNuggets}<span className="hidden min-[360px]:inline">{d.nuggetsUnit}</span>
              </span>
              {me && me.broken.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-extrabold bg-[#7F1D1D] border-2 border-[#C23B32] text-white">
                  {me.broken.map(b => <ToolArt key={b} tool={b} size={16} />)} {d.broken}
                </span>
              )}
              <span className="flex-1" />
              <span className="font-bold text-[#D8CDB4] text-[13px] min-[360px]:text-sm whitespace-nowrap">{d.deckLeft(pub.deckCount)}</span>
              {phase === 'playing' && <TimerPill endsAt={pub.turnEndsAt} />}
              {phase === 'goldPick' && <TimerPill endsAt={pub.pickEndsAt} />}
            </div>

            {/* players strip: avatar, tools, gold count, turn glow — tap to target with break/repair.
                ≤6 players share one row; >6 wraps to a 5×2 grid on phone
                (compact chips, hand-count badge) so a 10-player table
                fits one screen. The turn player's chip breathes gold
                with a nudging arrow (hub turn-indicator standard). */}
            <div className={`${pub.players.length > 6 ? 'grid grid-cols-5 sm:flex' : 'flex'} gap-1 sm:gap-2 mt-1 lg:mt-2 pt-2 [@media(max-height:700px)]:pt-1`}>
              {pub.players.map(p => {
                const many = pub.players.length > 6;
                const isTurn = pub.turn === p.id && phase === 'playing';
                const targetable = !!selectedCard && (selectedCard.kind === 'break' || selectedCard.kind === 'repair') && isMyTurn;
                // Break never targets yourself (#28); repair may.
                const canTarget = targetable && (selectedCard.kind === 'break'
                  ? p.id !== joined?.playerId && !p.broken.includes(selectedCard.tool!)
                  : selectedCard.tools!.some(t => p.broken.includes(t)));
                // #18: my own chip while holding a break card is visibly
                // dimmer than the other non-targetable chips (visual only).
                const isSelfBreak = targetable && selectedCard.kind === 'break' && p.id === joined?.playerId;
                return (
                  <button key={p.id} type="button" data-testid="player-chip" data-player-id={p.id}
                    disabled={!canTarget}
                    onClick={() => onPlayerTap(p.id)}
                    className={`relative flex-1 min-w-0 rounded-2xl px-1 min-[900px]:px-2.5 py-0.5 min-[900px]:py-1.5 border-2 text-left
                      ${isTurn ? 'bg-[#2B1D0E] border-[#F5B02E] anim-turn-glow' : 'bg-[#2B1D0E] border-[#6B4A26]'}
                      ${canTarget ? 'ring-2 ring-[#F5B02E] cursor-pointer push' : ''}
                      ${isSelfBreak ? 'opacity-25' : targetable && !canTarget ? 'opacity-50' : ''}`}>
                    {isTurn && (
                      <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 anim-turn-nudge" aria-hidden>
                        <svg width="14" height="9" viewBox="0 0 14 9"><path d="M1 1h12L7 8Z" fill="#F5B02E" stroke="#2B2016" strokeWidth="1.2" strokeLinejoin="round" /></svg>
                      </span>
                    )}
                    {/* Phone: avatar on top, name + count + tools stacked below,
                        so the whole name fits in ~70px. Laptop: row layout. */}
                    <div className="flex flex-col items-center gap-0.5 min-[900px]:flex-row min-[900px]:items-center min-[900px]:gap-2">
                      <span className="relative flex-none">
                        <span className={many && p.id === joined.playerId ? 'inline-flex rounded-full ring-2 ring-[#F5B02E]' : 'inline-flex'}><SabAvatar playerId={p.id} avatarId={p.avatar} size={many ? 24 : 28} /></span>
                        {many && <span className="min-[900px]:hidden absolute -top-1 -right-1.5 min-w-4 h-4 px-0.5 rounded-full bg-[#F5B02E] text-[#2B2016] text-[9px] font-extrabold flex items-center justify-center border border-[#2B2016]">{p.handCount}</span>}
                        {p.isBot && <span data-testid="bot-badge" className="absolute -bottom-1 -right-1 bg-[#4B2F7A] text-[#D9C8FF] rounded-full p-0.5 shadow flex items-center" title={d.botTag}><IcoBot size={11} /></span>}
                        {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white rounded-full px-1 py-0.5 shadow flex items-center"><IcoMic size={10} /></span>}
                      </span>
                      <span className="block min-w-0 w-full min-[900px]:flex-1">
                        <span className={`flex items-baseline justify-center min-[900px]:justify-start gap-1 min-w-0 font-extrabold leading-tight text-[#FFF3CF] ${many ? 'text-[9px] min-[900px]:text-[13px]' : 'text-[11px] min-[900px]:text-sm'}`}><span className="truncate min-w-0">{many && p.isBot ? p.name.replace(/^Bot /, '') : p.name}</span>{p.id === joined.playerId && !many && <span className="flex-none">({d.you})</span>}{!p.connected && <span className="flex-none">({d.offline})</span>}</span>
                        <span className={`${many ? 'hidden min-[900px]:flex' : 'flex'} items-center justify-center min-[900px]:justify-start gap-0.5 font-bold text-[9px] min-[900px]:text-xs text-[#D8CDB4] whitespace-nowrap truncate`}><Nugget size={11} /><span>×{p.goldCount} · </span>{p.handCount} {d.cards}</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-center min-[900px]:justify-start gap-0.5 min-[900px]:gap-1 mt-0.5 min-[900px]:mt-1">
                      {(['pick', 'lamp', 'cart'] as Tool[]).map(t => (
                        <span key={t} className={`relative inline-flex rounded-lg border p-0 min-[900px]:border-2 min-[900px]:p-0.5 ${p.broken.includes(t) ? 'bg-[#7F1D1D] border-[#C23B32]' : 'bg-[#1E1409] border-[#6B4A26]'}`} title={toolName(d, t)}>
                          <span className={`inline-block ${many ? 'w-3.5 h-3.5' : 'w-4 h-4'} min-[900px]:w-5 min-[900px]:h-5 [&>svg]:w-full [&>svg]:h-full ${p.broken.includes(t) ? 'opacity-40' : ''}`}><ToolArt tool={t} size={20} /></span>
                          {p.broken.includes(t) && <span className="absolute inset-0 flex items-center justify-center text-[#FF8A80]"><IcoClose size={13} /></span>}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Laptop (≥1024px): 2 columns — mine left, hand panel right.
                Phone: same single column as before. */}
            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-4 lg:items-start">
              <div className="min-w-0">
                {/* the mine — phone: capped at 320px wide so the grid
                    stays ~30px shorter and the one-column phone stack
                    (chips + mine + banner + hand) fits 844px; laptop
                    untouched (lg:max-w-none). */}
                <div className="mt-1 lg:mt-2 max-w-[260px] min-[360px]:max-w-[300px] [@media(max-height:700px)]:max-w-[225px] lg:max-w-none mx-auto" data-testid="mine">
                  <MineBoard board={pub.board} legal={legal} targetMode={targetMode} onCell={onCellTap} peekedGoals={mySeen} peekFlash={peekFlash} d={d} />
                </div>

                {/* my-turn banner (#19): full-width gold strip above the hand */}
                {/* At 125% zoom (<360px) the banner merges into the
                    selection bar below to save a row. */}
                {isMyTurn && phase === 'playing' && (
                  <div data-testid="my-turn-banner" className="hidden min-[360px]:block [@media(max-height:700px)]:!hidden mt-1 lg:mt-2 rounded-2xl border-2 border-[#F5B02E] bg-[#2B1D0E] px-3 py-1.5 lg:py-2.5 text-center disp font-extrabold text-base sm:text-lg text-[#FFF3CF] shadow-[0_0_18px_rgba(245,176,46,0.35)]">{d.yourTurn}</div>
                )}

                {/* selection bar: card name + ability + legal-cell count, one row */}
                <div className="mt-1 lg:mt-2 flex items-center justify-center gap-2 flex-wrap min-h-[24px]">
                  {selectedCard ? (<>
                    {iAmBroken && selectedCard.kind === 'path' ? (
                      <p className="font-bold text-sm text-[#FF8A80] text-center">{d.cannotPathBroken}</p>
                    ) : (
                      <p className="font-bold text-sm text-[#D8CDB4] text-center">
                        {cardName(d, selectedCard)}<span className="hidden min-[360px]:inline"> — {cardAbility(d, selectedCard)}</span>
                      </p>
                    )}
                    {selectedCard.kind === 'path' && (
                      <span data-testid="legal-count" className="inline-flex items-center rounded-full px-3 py-1 text-sm font-extrabold border-2 border-[#F5B02E] text-[#F5B02E] bg-[#2B1D0E]">{d.legalCount(legal.length)}</span>
                    )}
                  </>) : (<>
                    {isMyTurn && phase === 'playing' && (
                      <p className="min-[360px]:hidden disp font-extrabold text-base text-[#F5B02E] text-center">{d.yourTurn}</p>
                    )}
                    {me && me.broken.length > 0 && isMyTurn && (
                      <p className="font-bold text-sm text-[#FF8A80] text-center">{d.cannotPathBroken}</p>
                    )}
                  </>)}
                </div>
              </div>

              {/* my hand — fan on phone, 2-row panel on laptop */}
              <div className="mt-1 lg:mt-0 lg:rounded-[20px] lg:bg-[#2B1D0E] lg:border-2 lg:border-[#6B4A26] lg:p-3">
                {/* #9: buttons sit above the raised selected card (z-20) —
                    the card's -translate-y-3 lift used to cover half of
                    "Xoay ↻" and eat its clicks. Zero height change. */}
                {/* No "Bài trên tay · N lá" label (duplicate-noise rule,
                    batch 7): the fan speaks for itself; the row only
                    carries the selected card's actions. */}
                <div className="relative z-20 flex items-center gap-2 flex-wrap">
                  {selectedCard && (
                    <span className="flex items-center gap-2 ml-auto">
                      {selectedCard.kind === 'path' && (
                        <button className="disp px-3 py-1.5 rounded-xl font-extrabold hard push bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF] text-sm inline-flex items-center gap-1.5" data-testid="rotate-card" onClick={doRotate}><IcoRedraw size={15} /> {d.rotate}</button>
                      )}
                      <button className="disp px-3 py-1.5 rounded-xl font-extrabold hard push bg-[#7F1D1D] border-2 border-[#C23B32] text-white text-sm" data-testid="discard-card" onClick={doDiscard}>{d.discardBtn}</button>
                      <button className="disp px-3 py-1.5 rounded-xl font-extrabold hard push bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF] text-sm" data-testid="cancel-select" onClick={doCancel}>{d.cancelSel}</button>
                      {repairPick && selectedCard.kind === 'repair' && selectedCard.tools && (
                        <span className="flex items-center gap-2" data-testid="repair-tool-picker">
                          {selectedCard.tools.filter(t => (pub.players.find(p => p.id === repairPick.playerId)?.broken ?? []).includes(t)).map(t => (
                            <button key={t} className="disp px-3 py-1.5 rounded-xl font-extrabold hard push bg-[#0E7C6B] text-white border-2 border-[#2B2016] flex items-center gap-1 text-sm" onClick={() => onRepairToolPick(t)}>
                              <ToolArt tool={t} size={20} /> {toolName(d, t)}
                            </button>
                          ))}
                        </span>
                      )}
                    </span>
                  )}
                </div>
                {/* Phone fan: 60px cards; overlap 16px only under 380px
                    (125% zoom) so labels stay readable on real phones. */}
                <div className="relative z-0 flex justify-center items-end mt-1 lg:mt-2 -space-x-4 min-[380px]:-space-x-1 sm:-space-x-3 pb-1 lg:grid lg:grid-cols-3 lg:gap-2 lg:space-x-0 lg:w-full lg:justify-items-center">
                  {myHand.map(c => {
                    const sel = selected === c.id;
                    return (
                      <button key={c.id} type="button" data-testid="hand-card" data-card-id={c.id} data-card-kind={c.kind}
                        disabled={!isMyTurn}
                        onClick={() => onCardTap(c)}
                        className={`relative flex-none transition-all push ${sel ? '-translate-y-3 ring-4 ring-[#F5B02E] rounded-xl z-10' : 'hover:-translate-y-1'} `}
                        aria-label={cardName(d, c)}>
                        {c.kind === 'path' ? (
                          <>
                            <span className="sm:hidden"><PathCardFace card={c as PathCard} rotated={sel && rotated} size="xs" /></span>
                            <span className="hidden sm:block"><PathCardFace card={c as PathCard} rotated={sel && rotated} size="md" /></span>
                          </>
                        ) : (
                          <>
                            <span className="sm:hidden"><ActionCardFace card={c as ActionCard} size="xs" d={d} /></span>
                            <span className="hidden sm:block"><ActionCardFace card={c as ActionCard} size="md" d={d} /></span>
                          </>
                        )}
                      </button>
                    );
                  })}
                  {myHand.length === 0 && <p className="font-bold text-sm text-[#D8CDB4] py-4">—</p>}
                </div>
              </div>
            </div>
            {chatPreviewBar}
          </div>
        )}

        {/* gold pick overlay */}
        {phase === 'goldPick' && pub && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className={`${PANEL_CLS} relative max-w-lg w-full text-[#FFF3CF] p-4 sm:p-5`}>
              <div className="flex items-center gap-2">
                <h2 className="disp text-2xl font-extrabold flex-1">{d.pickGoldTitle}</h2>
                <TimerPill endsAt={pub.pickEndsAt} />
              </div>
              {/* pick order (#39): avatars in order, arrow between, current picker ringed */}
              {pub.goldPick && (
                <div data-testid="gold-pick-order" className="flex items-center justify-center gap-1 mt-3 flex-wrap">
                  {pub.goldPick.order.map((id, idx) => {
                    const gp = pub.goldPick!;
                    const curIdx = gp.order.indexOf(gp.pickerId ?? '');
                    const done = idx < curIdx;
                    const cur = idx === curIdx;
                    const gpPlayer = pub.players.find(x => x.id === id);
                    return (
                      <span key={id} className="flex items-center gap-1">
                        {idx > 0 && <span className="text-[#F5B02E] font-black">›</span>}
                        <span className={`flex flex-col items-center ${done ? 'opacity-50' : ''}`}>
                          <span className={cur ? 'rounded-full ring-2 ring-[#F5B02E]' : ''}><SabAvatar playerId={id} avatarId={gpPlayer?.avatar} size={30} /></span>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[#FFF3CF] max-w-[52px] truncate">{gpPlayer?.isBot ? gpPlayer.name.replace(/^Bot /, '') : gpPlayer?.name}{done && <IcoCheck size={10} />}</span>
                        </span>
                      </span>
                    );
                  })}
                </div>
              )}
              {iAmPicker ? (
                <>
                  <p className="font-bold text-sm text-[#D8CDB4] text-center mt-1">{d.pickGoldHint}</p>
                  <div className="flex justify-center gap-2 mt-4 flex-wrap">
                    {(goldPickCards ?? []).map(g => (
                      <button key={g.id} type="button" data-testid="gold-card"
                        onClick={() => doPickGold(g.id)}
                        aria-label={lang === 'vi' ? 'Lá vàng úp, chạm để lấy' : 'Face-down gold card, tap to take'}
                        className="relative w-[96px] sm:w-[104px] aspect-[5/7] rounded-xl border-[3px] border-[#FFF3CF] push flex items-center justify-center"
                        style={{ background: 'linear-gradient(165deg, #E8A83C, #8A5A1E)', boxShadow: '0 3px 0 rgba(43,32,22,0.9)' }}>
                        <span className="absolute inset-[6px] rounded-lg border-2 border-[#FFF3CF]/50" aria-hidden />
                        <Nugget size={34} />
                      </button>
                    ))}
                  </div>
                  <p className="font-bold text-xs text-[#D8CDB4] text-center mt-3">{d.nuggetsHidden}</p>
                </>
              ) : (
                <p className="font-bold text-center mt-3">{pub.goldPick ? d.pickingGold(playerName(pub.goldPick.pickerId)) : d.waitingPick}</p>
              )}
            </div>
          </div>
        )}

        {phase === 'roundEnd' && pub && lastRound && (
          <div className="lg:max-w-4xl lg:mx-auto">
            <h2 className="disp font-extrabold text-2xl [@media(max-height:700px)]:text-xl text-center text-[#FFF3CF]">{d.roundOver(lastRound.round)}</h2>
            {/* Phone: banner → roles → button. Laptop: banner + button
                left, roles right (design RoundEnd laptop). */}
            <div className="flex flex-col lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-4 lg:items-start">
              <div className="order-1 lg:col-start-1">
                {/* winning-side art + big banner (#44): the winning role's cat */}
                <div data-testid="round-win-banner" className="mt-3 [@media(max-height:700px)]:mt-1.5 rounded-[20px] border-2 border-[#F5B02E] bg-[#2B1D0E] px-4 py-2 [@media(max-height:700px)]:py-0.5 flex flex-col items-center text-center">
                  <span className="min-[360px]:hidden"><RoleCat role={lastRound.winner === 'miners' ? 'miner' : 'saboteur'} seed={joined.playerId} size={52} /></span>
                  <span className="hidden min-[360px]:block [@media(max-height:700px)]:!hidden"><RoleCat role={lastRound.winner === 'miners' ? 'miner' : 'saboteur'} seed={joined.playerId} size={pub.players.length > 6 ? 72 : 92} /></span>
                  <span className="hidden [@media(max-height:700px)]:block"><RoleCat role={lastRound.winner === 'miners' ? 'miner' : 'saboteur'} seed={joined.playerId} size={28} /></span>
                  <p className="disp font-extrabold text-lg min-[360px]:text-2xl sm:text-3xl [@media(max-height:700px)]:text-base text-[#FFF3CF] mt-1 [@media(max-height:700px)]:mt-0.5 leading-tight">
                    {lastRound.winner === 'miners' ? d.minersWinRoundBanner(lastRound.round) : d.sabsWinRoundBanner(lastRound.round)}
                  </p>
                </div>
                {lastRound.winner === 'saboteurs' && Object.keys(lastRound.roles).filter(id => lastRound.roles[id] === 'saboteur').length === 0 && (
                  <p className="font-bold text-center text-[#D8CDB4] text-sm mt-1">{d.noSabGold}</p>
                )}
              </div>
              <div className="order-3 lg:col-start-1 lg:row-start-2">
                {joined.isHost ? (
                  <button className={`${BTN} btn-amber w-full mt-2 [@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:!py-1.5`} data-testid="next-round"
                    onClick={() => getNet().nightAction('nextRound', undefined, {})}>
                    {pub.round >= 3 ? d.seeResults : d.nextRound(pub.round + 1)}
                  </button>
                ) : (
                  <p className="text-center font-bold text-[#D8CDB4] mt-3">{pub.round >= 3 ? d.waitingHostResults : d.waitingHostNext}</p>
                )}
              </div>
              <div className="order-2 lg:col-start-2 lg:row-start-1 lg:row-span-2">
                <div className={`${PANEL_CLS} p-2.5 [@media(max-height:700px)]:p-2 mt-2 [@media(max-height:700px)]:mt-1.5`}>
                  <h3 className="disp font-extrabold text-lg min-[360px]:text-xl [@media(max-height:700px)]:text-sm">{d.rolesRevealed}</h3>
                  {/* >6 players: 2-column rows so 10 roles fit one screen */}
                  <div className={`grid gap-1 [@media(max-height:700px)]:gap-0.5 mt-2 [@media(max-height:700px)]:mt-1.5 ${pub.players.length > 6 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {pub.players.map(p => {
                      const role = lastRound.roles[p.id];
                      const got = lastRound.goldCounts[p.id] ?? 0;
                      const many = pub.players.length > 6;
                      return (
                        <div key={p.id} className={`flex items-center ${many ? 'gap-1 px-1.5' : 'gap-1.5 min-[360px]:gap-2 px-2'} rounded-2xl py-1 [@media(max-height:700px)]:py-0.5 border-2 bg-[#1E1409] min-w-0 ${role === 'saboteur' ? 'border-[#C23B32]' : 'border-[#6B4A26]'}`}>
                          <span className="relative flex-none">
                            <SabAvatar playerId={p.id} avatarId={p.avatar} size={many ? 22 : 36} />
                            {got > 0 && (
                              <span className="min-[360px]:hidden absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-0.5 rounded-full bg-[#F5B02E] text-[#2B2016] text-[10px] font-extrabold flex items-center justify-center border border-[#2B2016] shadow">{got}</span>
                            )}
                          </span>
                          <span className="flex-1 min-w-0 [@media(max-height:700px)]:flex [@media(max-height:700px)]:items-center [@media(max-height:700px)]:gap-2">
                            {/* Crowded rows: drop the "Bot " prefix so the
                                distinguishing name survives truncation. */}
                            <span className="block font-bold truncate text-[13px] min-[360px]:text-sm [@media(max-height:700px)]:text-xs text-[#FFF3CF] leading-tight">{many && p.isBot ? p.name.replace(/^Bot /, '') : p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{p.isBot ? <> <span data-testid="bot-badge" title={d.botTag} className="inline-flex items-center gap-1 align-middle text-[10px] font-extrabold bg-[#4B2F7A] text-[#D9C8FF] rounded-full px-1.5 py-0.5"><IcoBot size={10} />{!many && <> {d.botTag}</>}</span></> : ''}</span>
                            <span className="flex items-center gap-1 min-[360px]:gap-1.5 mt-0.5 [@media(max-height:700px)]:mt-0 [@media(max-height:700px)]:flex-none min-w-0">
                              <span className={`inline-flex items-center gap-1 text-[10px] min-[360px]:text-xs font-extrabold rounded-full ${many ? 'px-1.5' : 'px-1 min-[360px]:px-2'} py-0.5 whitespace-nowrap ${role === 'saboteur' ? 'bg-[#7F1D1D] text-white' : 'bg-[#F5B02E] text-[#2B2016]'}`}>
                                <span className={`${many ? 'hidden' : 'hidden min-[360px]:inline-block'} w-4 h-4 [&>svg]:w-full [&>svg]:h-full`}>{role === 'saboteur' ? <SabCap size={16} /> : <MinerHat size={16} />}</span> {role === 'saboteur' ? d.roleSaboteur : d.roleMiner}
                              </span>
                            </span>
                          </span>
                          {got > 0 && (many ? (
                            /* Crowded rows: compact gold pill — the card
                               graphic + long label overlapped the role
                               pill in 2-column rows. */
                            <span className="hidden min-[360px]:inline-flex flex-none items-center gap-0.5 rounded-full bg-[#F5B02E] text-[#2B2016] px-1.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap"><Nugget size={11} />×{got}</span>
                          ) : (
                            <span className="hidden min-[360px]:flex flex-none flex-col items-center">
                              {/* Short viewports: the gold-card graphic makes
                                  saboteur rows ~20px taller and pushes the
                                  next-round button off an 800x600 screen —
                                  swap it for a compact pill there. */}
                              <span className="relative w-7 aspect-[5/7] rounded-md border-2 border-[#FFF3CF] flex items-center justify-center [@media(max-height:700px)]:hidden" style={{ background: 'linear-gradient(165deg, #E8A83C, #8A5A1E)' }}><Nugget size={13} /></span>
                              <span className="text-[11px] font-extrabold text-[#F5B02E] leading-tight whitespace-nowrap [@media(max-height:700px)]:rounded-full [@media(max-height:700px)]:bg-[#F5B02E] [@media(max-height:700px)]:text-[#2B2016] [@media(max-height:700px)]:px-1.5 [@media(max-height:700px)]:py-0.5">{d.goldCardsGot(got)}</span>
                            </span>
                          ))}
                          {p.id === joined.playerId && <span className="flex-none inline-flex items-center gap-0.5 font-extrabold text-[12px] min-[360px]:text-sm text-[#FFF3CF] whitespace-nowrap">{many && <Nugget size={12} />}{myNuggets}<span className={`hidden min-[360px]:inline ${many ? 'min-[360px]:hidden' : ''}`}> {d.nuggetsUnit}</span></span>}
                        </div>
                      );
                    })}
                  </div>
                  <p className="font-bold text-[11px] min-[360px]:text-xs text-[#D8CDB4] mt-1.5 [@media(max-height:700px)]:mt-1 text-center">{d.nuggetsHidden}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="lg:max-w-4xl lg:mx-auto relative overflow-hidden">
            <Confetti />
            {/* Phone: single column. Laptop: headline left, rankings +
                session standings right (design Results laptop). */}
            <div className="relative lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-6 lg:items-start [@media(max-height:700px)]:grid [@media(max-height:700px)]:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] [@media(max-height:700px)]:gap-4 [@media(max-height:700px)]:items-start">
              <div className="lg:pt-10 [@media(max-height:700px)]:pt-2">
                <h2 className="disp font-extrabold text-xl min-[360px]:text-3xl [@media(max-height:700px)]:text-2xl text-center text-[#FFF3CF]">{d.finalResults}</h2>
                {/* winner headline (#48): big crown + "{name} thắng!" + "Nhiều hạt vàng nhất" */}
                <div data-testid="results-headline" className="flex flex-col items-center mt-1.5">
                  <span className="min-[360px]:hidden"><IcoCrown size={30} /></span>
                  <span className="hidden min-[360px]:block [@media(max-height:700px)]:hidden"><IcoCrown size={44} /></span>
                  <span className="hidden [@media(max-height:700px)]:block"><IcoCrown size={28} /></span>
                  {(pub.winners ?? []).length === 1 ? (
                    <>
                      <p className="disp font-extrabold text-2xl min-[360px]:text-4xl [@media(max-height:700px)]:text-3xl text-[#FFF3CF] mt-1 text-center leading-tight">{d.winHeadline(playerName(pub.winners![0]))}</p>
                      <p className="font-bold text-sm min-[360px]:text-base [@media(max-height:700px)]:text-sm text-[#F5B02E] mt-0.5">{d.mostNuggets}</p>
                    </>
                  ) : (
                    <>
                      <p className="disp font-extrabold text-2xl min-[360px]:text-3xl [@media(max-height:700px)]:text-2xl text-[#FFF3CF] mt-1 text-center leading-tight">{d.sharedWin}</p>
                      <p className="font-bold text-sm min-[360px]:text-base [@media(max-height:700px)]:text-sm text-[#F5B02E] mt-0.5">{d.mostNuggets}</p>
                    </>
                  )}
                </div>
              </div>
              <div>
                <div className={`${PANEL_CLS} p-2 min-[360px]:p-2.5 [@media(max-height:700px)]:p-1.5 mt-2.5 [@media(max-height:700px)]:mt-0 lg:mt-0`}>
                  {/* >6 players: two columns (1–5 / 6–10) so 10 rankings
                      fit one screen at every size. */}
                  <div className={`grid gap-1 min-[360px]:gap-1.5 [@media(max-height:700px)]:gap-0.5 ${pub.players.length > 6 ? 'grid-cols-2 grid-flow-col grid-rows-5' : 'grid-cols-1'}`}>
                    {rankings.map((p, i) => {
                      const isWinner = (pub.winners ?? []).includes(p.id);
                      const many = pub.players.length > 6;
                      return (
                        <div key={p.id} className={`flex items-center ${many ? 'gap-1.5 px-1.5' : 'gap-2 px-2'} rounded-2xl py-0.5 min-[360px]:py-1 [@media(max-height:700px)]:py-0 border-2 min-w-0 ${isWinner ? 'bg-[#2B1D0E] border-[#F5B02E]' : 'bg-[#1E1409] border-[#6B4A26]'}`}>
                          <span className={`flex-none ${many ? 'w-5' : 'w-6'} text-center disp font-extrabold text-base [@media(max-height:700px)]:text-sm text-[#FFF3CF]`}>{i + 1}</span>
                          <span className="relative flex-none">
                            <span className="[@media(max-height:700px)]:hidden"><SabAvatar playerId={p.id} avatarId={p.avatar} size={many ? 22 : 30} /></span>
                            <span className="hidden [@media(max-height:700px)]:block"><SabAvatar playerId={p.id} avatarId={p.avatar} size={22} /></span>
                            <span className="min-[360px]:hidden absolute -bottom-1.5 -right-2 inline-flex items-center gap-0.5 rounded-full bg-[#2B1D0E] border border-[#F5B02E] px-1 py-px text-[10px] font-extrabold text-[#F5B02E]"><Nugget size={10} />{p.nuggets ?? 0}</span>
                            {/* Crowded rows: bot badge rides the avatar
                                corner (like the table chips) so the name
                                keeps its full width. */}
                            {many && p.isBot && <span data-testid="bot-badge" title={d.botTag} className="absolute -bottom-1 -right-1 bg-[#4B2F7A] text-[#D9C8FF] rounded-full p-0.5 shadow flex items-center"><IcoBot size={10} /></span>}
                          </span>
                          <span className={`flex-1 min-w-0 font-bold truncate ${many ? 'text-[13px]' : 'text-sm'} text-[#FFF3CF]`}>{many && p.isBot ? p.name.replace(/^Bot /, '') : p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{p.isBot && !many ? <> <span data-testid="bot-badge" title={d.botTag} className="inline-flex items-center gap-1 align-middle text-[10px] font-extrabold bg-[#4B2F7A] text-[#D9C8FF] rounded-full px-1.5 py-0.5"><IcoBot size={10} /> {d.botTag}</span></> : ''}</span>
                          {isWinner && <span className="hidden min-[360px]:block flex-none"><span className="[@media(max-height:700px)]:hidden"><IcoCrown size={many ? 18 : 24} /></span><span className="hidden [@media(max-height:700px)]:block"><IcoCrown size={18} /></span></span>}
                          <span className="hidden min-[360px]:inline-flex flex-none items-center gap-1 font-extrabold text-[#F5B02E]"><Nugget size={many ? 14 : 18} /> {p.nuggets ?? 0}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                {standings.length > 0 && (
                  <div className={`${PANEL_CLS} p-2 min-[360px]:p-2.5 [@media(max-height:700px)]:p-1.5 mt-1.5 [@media(max-height:700px)]:mt-1`} data-testid="session-standings">
                    <h3 className="disp font-extrabold text-base [@media(max-height:700px)]:text-xs text-[#FFF3CF]">{d.standings}</h3>
                    <div className={`grid gap-1 [@media(max-height:700px)]:gap-0.5 mt-1.5 [@media(max-height:700px)]:mt-1 ${standings.length > 3 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {standings.map(p => (
                        <div key={p.id} className="flex items-center gap-2 rounded-xl px-2 py-0 min-[360px]:py-0.5 [@media(max-height:700px)]:py-0 bg-[#1E1409] min-w-0">
                          <span className="flex-none"><span className="[@media(max-height:700px)]:hidden"><SabAvatar playerId={p.id} avatarId={p.avatar} size={22} /></span><span className="hidden [@media(max-height:700px)]:block"><SabAvatar playerId={p.id} avatarId={p.avatar} size={18} /></span></span>
                          <span className="flex-1 min-w-0 font-bold truncate text-sm [@media(max-height:700px)]:text-xs text-[#FFF3CF]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                          <span className="flex-none inline-flex items-center gap-1 font-extrabold text-sm [@media(max-height:700px)]:text-xs text-[#F5B02E]"><IcoCrown size={18} /> {p.wins} {d.wins}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="flex gap-2 mt-1.5 [@media(max-height:700px)]:mt-1">
                  {joined.isHost && (
                    <button className={`${BTN} btn-amber flex-1 !py-2 min-[360px]:!py-2.5 [@media(max-height:700px)]:!py-1.5`} onClick={() => getNet().nightAction('playAgain', undefined, {})}>{d.playAgain}</button>
                  )}
                  <button className={`${BTN} bg-[#2B1D0E] text-[#FFF3CF] border-2 border-[#6B4A26] flex-1 !py-2 min-[360px]:!py-2.5 [@media(max-height:700px)]:!py-1.5`} onClick={() => { location.href = location.pathname; }}>{d.backLobby}</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {showRoleReveal && myRole && (
          <RoleRevealOverlay role={myRole === 'saboteur' ? 'saboteur' : 'miner'} seed={joined.playerId} d={d} lang={lang} onSeen={() => setRoleDismissedEntry(roleEntry)} />
        )}
        {rockFlash > 0 && phase === 'playing' && (
          <div data-testid="rock-reveal-banner" className="pointer-events-none fixed left-1/2 top-[22%] z-[65] -translate-x-1/2 anim-slide-up">
            <div className="flex items-center gap-2.5 rounded-full border-2 border-[#1F2937] bg-[#4B5563] px-5 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
              <svg width="26" height="26" viewBox="0 0 100 100" aria-hidden><path d="M20 78 L38 34 L58 58 L72 30 L88 78 Z" fill="#D1D5DB" stroke="#1F2937" strokeWidth="5" strokeLinejoin="round" /></svg>
              <span className="disp font-extrabold text-lg text-white whitespace-nowrap">{d.goalRockBanner}</span>
            </div>
          </div>
        )}
        {showGoldMoment && (
          <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#1E1409]/60 px-4" data-testid="gold-found-moment" role="dialog" aria-modal="true">
            <div className="flex flex-col items-center">
              {/* #24: dynamic round line above the gold card. */}
              <p data-testid="gold-opened-round" className="disp font-extrabold text-sm text-[#FFD34D] mb-8 px-3 py-1 rounded-full bg-[#1E1409]/80 border border-[#F5B02E]/60">{d.goldOpenedGoal(pub?.round ?? 1)}</p>
              {/* #25: 5 nuggets popping around the gold card (0.55s,
                  anim-award-pop collapses to a fade under
                  prefers-reduced-motion; pointer-events-none so the
                  "Chia vàng" button is never blocked). */}
              <span className="relative pointer-events-none">
                <span className="absolute -left-7 top-2 anim-award-pop" style={{ animationDelay: '0s' }} aria-hidden><Nugget size={20} /></span>
                <span className="absolute -right-8 top-6 anim-award-pop" style={{ animationDelay: '0.08s' }} aria-hidden><Nugget size={16} /></span>
                <span className="absolute -left-9 bottom-8 anim-award-pop" style={{ animationDelay: '0.16s' }} aria-hidden><Nugget size={14} /></span>
                <span className="absolute -right-7 bottom-2 anim-award-pop" style={{ animationDelay: '0.24s' }} aria-hidden><Nugget size={20} /></span>
                <span className="absolute left-1/2 -translate-x-1/2 -top-7 anim-award-pop" style={{ animationDelay: '0.32s' }} aria-hidden><Nugget size={15} /></span>
                <span className="relative w-[150px] aspect-[5/7] rounded-2xl border-4 border-white flex items-center justify-center" style={{ background: 'linear-gradient(165deg, #FFD34D, #B45309)', boxShadow: '0 0 40px rgba(255,211,77,0.7)' }}>
                  <Nugget size={76} />
                </span>
              </span>
              <p className="disp text-[#FFF3CF] font-extrabold text-3xl text-center mt-6 leading-tight">{d.goldMomentTitle}</p>
              <button className={`${BTN} btn-amber w-full max-w-[340px] mt-6 !py-4 !text-lg`} onClick={() => setGoldDismissedEntry(goldEntry)}>{d.goldMomentBtn}</button>
            </div>
          </div>
        )}
        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        {chatSheet && <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={SABOTEUR_REACTIONS} />}
      </div>
    </div>
  );
}
