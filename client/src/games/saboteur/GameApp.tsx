import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatSheet, chatPreview, RetryDefaultButton } from '../../platform/ui';
import { CatAvatar } from '../../platform/avatars';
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
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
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
          <line x1={mid[e][0]} y1={mid[e][1]} x2={plug[e][0]} y2={plug[e][1]} stroke="#C89B5A" strokeWidth="13" strokeLinecap="round" />
          <circle cx={plug[e][0]} cy={plug[e][1]} r="11" fill="#5C4A33" stroke="#2B2016" strokeWidth="3" />
        </g>
      ) : (
        <line key={e} x1={mid[e][0]} y1={mid[e][1]} x2="50" y2="70" stroke="#C89B5A" strokeWidth="13" strokeLinecap="round" />
      ))}
      {!deadend && <circle cx="50" cy="70" r="9" fill="#C89B5A" />}
    </svg>
  );
}

/** A path card face: rock-brown card, tunnel drawing, shape name + a
 *  small dead-end mark. `rotated` applies the 180° turn visually. */
function PathCardFace({ card, rotated = false, size = 'md' }: { card: PathCard; rotated?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  const w = size === 'lg' ? 'w-[118px]' : size === 'sm' ? 'w-[64px]' : 'w-[84px]';
  const edges = effCardEdges(card, rotated);
  return (
    <span className={`relative inline-flex flex-none flex-col items-center justify-center overflow-hidden rounded-xl border-[3px] border-[#2B2016] ${w} aspect-[5/7]`} style={{ background: 'linear-gradient(165deg, #6B4A26, #3A2A18)', boxShadow: '0 3px 0 rgba(43,32,22,0.9), 0 10px 22px rgba(0,0,0,0.35)' }}>
      <TunnelSvg edges={edges} deadend={card.path === 'deadend'} size={size === 'lg' ? 62 : size === 'sm' ? 34 : 44} />
      {card.path === 'deadend' && <span className="absolute right-1 top-1 rounded-full bg-[#C23B32] text-white text-[10px] font-extrabold w-5 h-5 flex items-center justify-center border-2 border-[#2B2016]">✕</span>}
    </span>
  );
}

/** An action card face: coloured by kind, tool art or map/rockfall art. */
function ActionCardFace({ card, size = 'md' }: { card: ActionCard; size?: 'sm' | 'md' | 'lg' }) {
  const w = size === 'lg' ? 'w-[118px]' : size === 'sm' ? 'w-[64px]' : 'w-[84px]';
  const bg = card.kind === 'break' ? 'linear-gradient(165deg, #C23B32, #7F1D1D)'
    : card.kind === 'repair' ? 'linear-gradient(165deg, #0E7C6B, #134E4A)'
    : card.kind === 'map' ? 'linear-gradient(165deg, #2E7CD6, #1E3A8A)'
    : 'linear-gradient(165deg, #78716C, #44403C)';
  const art = size === 'lg' ? 56 : size === 'sm' ? 32 : 42;
  return (
    <span className={`relative inline-flex flex-none flex-col items-center justify-center overflow-hidden rounded-xl border-[3px] border-[#2B2016] ${w} aspect-[5/7]`} style={{ background: bg, boxShadow: '0 3px 0 rgba(43,32,22,0.9), 0 10px 22px rgba(0,0,0,0.35)' }}>
      {card.kind === 'break' && card.tool && (
        <span className="relative flex items-center justify-center">
          <ToolArt tool={card.tool} size={art} />
          <span className="absolute -right-1 -bottom-1 rounded-full bg-white text-[#C23B32] text-sm font-black w-6 h-6 flex items-center justify-center border-2 border-[#2B2016]">✕</span>
        </span>
      )}
      {card.kind === 'repair' && card.tools && (
        <span className="flex items-center">
          {card.tools.map(t => <span key={t} className={card.tools!.length > 1 ? '-mx-1' : ''}><ToolArt tool={t} size={card.tools!.length > 1 ? art * 0.75 : art} /></span>)}
          <span className="absolute right-1 top-1 rounded-full bg-white text-[#0E7C6B] text-sm font-black w-6 h-6 flex items-center justify-center border-2 border-[#2B2016]">✓</span>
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
      <span className="relative w-full h-full flex flex-col items-center justify-center rounded-lg border-2 border-[#2B2016]" style={{ background: 'linear-gradient(165deg, #4A3220, #241708)' }}>
        <span className="disp font-extrabold text-[#F5B02E] leading-none" style={{ fontSize: 'clamp(14px, 2.2vw, 22px)' }}>?</span>
        {peeked && <span className="absolute right-0.5 top-0.5 text-[10px] leading-none" title={peeked === 'gold' ? d.peekedGold : d.peekedRock}>👁️</span>}
      </span>
    );
  }
  if (cell.isGold) {
    return (
      <span className="relative w-full h-full flex flex-col items-center justify-center rounded-lg border-2 border-[#2B2016] overflow-hidden" style={{ background: 'linear-gradient(165deg, #FFD34D, #B45309)' }}>
        <span className="text-lg leading-none">💰</span>
        <span className="disp font-extrabold text-[#2B2016] leading-none" style={{ fontSize: 'clamp(8px, 1.4vw, 12px)' }}>{d.goalGold}</span>
      </span>
    );
  }
  return (
    <span className="relative w-full h-full flex flex-col items-center justify-center rounded-lg border-2 border-[#2B2016]" style={{ background: 'linear-gradient(165deg, #6B7280, #374151)' }}>
      <span className="text-lg leading-none">🪨</span>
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
function MineBoard({ board, legal, targetMode, onCell, peekedGoals, d }: {
  board: BoardCell[]; legal: { x: number; y: number }[];
  targetMode: 'none' | 'map' | 'rockfall';
  onCell: (x: number, y: number, cell: BoardCell | undefined) => void;
  peekedGoals: Record<string, 'gold' | 'rock'>;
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
  // Cap the mine's rendered height (~300px) so the table still fits one
  // viewport when the mine grows sideways/upwards: shrink the grid width
  // (cells stay 5:7) instead of growing taller.
  const w = Math.min(560, 300 * (cols / rows) * (5 / 7));
  return (
    <div className="w-full mx-auto" style={{ maxWidth: `${w}px` }}>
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
                ${!clickable && !cell ? 'bg-transparent' : ''}
                ${cell ? 'bg-[#2B1D0E] border-2 border-[#6B4A26]' : ''}
                ${clickable ? 'cursor-pointer push' : 'cursor-default'}`}
              aria-label={cell ? `${cell.kind} ${x},${y}` : `cell ${x},${y}`}>
              {cell?.kind === 'start' && <StartFace />}
              {cell?.kind === 'goal' && <GoalFace cell={cell} peeked={peekedGoals[k]} d={d} />}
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

/** Mini mine for the landing page: ladder — tunnel — 3 hidden goals. */
function MinePreview() {
  const card = (edges: Side[], deadend = false, extra = '') => (
    <span className={`relative inline-flex flex-none w-[64px] aspect-[5/7] items-center justify-center rounded-xl border-[3px] border-[#2B2016] ${extra}`} style={{ background: 'linear-gradient(165deg, #6B4A26, #3A2A18)', boxShadow: '0 3px 0 rgba(43,32,22,0.9)' }}>
      <TunnelSvg edges={edges} deadend={deadend} size={34} />
    </span>
  );
  return (
    <div className="flex justify-center items-center gap-1.5">
      <span className="relative inline-flex flex-none w-[64px] aspect-[5/7] items-center justify-center rounded-xl border-[3px] border-[#2B2016]" style={{ background: 'linear-gradient(165deg, #6B4A26, #3A2A18)', boxShadow: '0 3px 0 rgba(43,32,22,0.9)' }}>
        <TunnelSvg edges={['top', 'right', 'bottom', 'left']} deadend={false} size={34} />
        <span className="absolute inset-0 flex items-center justify-center">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFF3CF" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M7 3v18 M17 3v18 M7 7h10 M7 12h10 M7 17h10" /></svg>
        </span>
      </span>
      {card(['right', 'left'])}
      {card(['top', 'right', 'left'])}
      {card(['top', 'right'], true)}
      <span className="relative inline-flex flex-none w-[64px] aspect-[5/7] items-center justify-center rounded-xl border-[3px] border-[#F5B02E]" style={{ background: 'linear-gradient(165deg, #4A3220, #241708)', boxShadow: '0 3px 0 rgba(43,32,22,0.9)' }}>
        <span className="disp font-extrabold text-[#F5B02E] text-2xl">?</span>
      </span>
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
  const samples: { card: Card; label: string }[] = [
    { card: { id: 'h1', kind: 'path', path: 'passage', edges: ['right', 'left'] }, label: d.shapeStraight },
    { card: { id: 'h2', kind: 'path', path: 'passage', edges: ['top', 'right', 'left'] }, label: d.shapeT },
    { card: { id: 'h3', kind: 'path', path: 'deadend', edges: ['top', 'right'] }, label: d.shapeDeadCorner },
    { card: { id: 'h4', kind: 'break', tool: 'pick' }, label: `${d.cardBreak} · ${d.toolPick}` },
    { card: { id: 'h5', kind: 'repair', tools: ['pick', 'lamp'] }, label: d.cardRepair2 },
    { card: { id: 'h6', kind: 'map' }, label: d.cardMap },
    { card: { id: 'h7', kind: 'rockfall' }, label: d.cardRockfall },
  ];
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${PANEL_CLS} relative max-w-lg w-full max-h-[85vh] overflow-auto text-[#FFF3CF] p-4 sm:p-5`} onClick={e => e.stopPropagation()}>
        <button className="absolute right-3 top-3 w-9 h-9 rounded-full bg-[#1E1409] border-2 border-[#6B4A26] text-[#FFF3CF] font-extrabold text-lg push" onClick={onClose} aria-label={d.close} title={d.close}>✕</button>
        <h2 className="text-2xl font-extrabold mb-1 pr-10">{d.how}</h2>
        <p className="font-bold text-sm text-[#D8CDB4] mb-3">{d.howSub}</p>
        <ol className="space-y-2 text-left text-[15px] leading-snug list-decimal pl-5 marker:font-extrabold marker:text-[#F5B02E]">
          {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
        </ol>
        <h3 className="disp font-extrabold text-xl mt-5 mb-2">{d.cardGuide}</h3>
        <div className="space-y-2">
          {samples.map(s => (
            <div key={s.card.id} className="flex items-center gap-3 bg-[#1E1409] rounded-2xl border-2 border-[#6B4A26] p-2">
              {s.card.kind === 'path'
                ? <PathCardFace card={s.card as PathCard} size="sm" />
                : <ActionCardFace card={s.card as ActionCard} size="sm" />}
              <span className="min-w-0">
                <span className="block disp font-extrabold">{s.label}</span>
                <span className="block font-bold text-sm text-[#D8CDB4] leading-snug">{cardAbility(d, s.card)}</span>
              </span>
            </div>
          ))}
        </div>
        <button className={`${BTN} btn-amber w-full mt-4`} onClick={onClose}>{d.gotIt}</button>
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

  const me = pub?.players.find(p => p.id === joined?.playerId);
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
  const myNuggets = priv?.myNuggets ?? 0;
  const mySeen = priv?.mySeenGoals ?? {};


  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#2B1D0E] border-2 border-[#6B4A26] rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#D8CDB4] shrink-0">💬 {lastChat.fromName}: </span>
      <span className="font-bold text-sm truncate flex-1 text-[#FFF3CF]">{chatPreview(d, lastChat.text, SABOTEUR_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing ---------- */
  if (!joined) {
    return (
      <div className="min-h-dvh text-[#FFF3CF]" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #4A2E10 0%, ${BG} 65%)` }}>
        <div className="max-w-md lg:max-w-5xl mx-auto lg:min-h-dvh lg:flex lg:flex-col">
          <div className="flex items-center gap-2 px-3 pt-3">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#2B1D0E] border-2 border-[#6B4A26] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} aria-label={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} className="w-11 h-11 push rounded-full bg-[#2B1D0E] border-2 border-[#6B4A26] text-lg flex items-center justify-center" onClick={toggleMuted}>{muted ? '🔕' : '🔊'}</button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#6B4A26] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#2B1D0E] text-[#D8CDB4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#2B1D0E] text-[#D8CDB4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
            <button className="hidden lg:block disp font-extrabold text-sm bg-[#2B1D0E] border-2 border-[#6B4A26] rounded-full px-3 py-2.5 push" onClick={() => setShowHelp(true)}>{d.how}</button>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-stretch lg:px-6 lg:flex-1 lg:min-h-0">
            <div className="lg:flex lg:flex-col lg:min-h-0">
              <div className="text-center px-4 pt-6">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-none mt-2">{d.title}</h1>
                <p className="text-[#F4EFFF] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <div className="mt-5 overflow-hidden lg:mt-auto lg:pt-8 lg:h-[132px]">
                <MinePreview />
              </div>
            </div>
            <div className="bg-[#2B1D0E] border-2 border-[#6B4A26] rounded-t-[28px] lg:rounded-[28px] px-4 pt-4 pb-6 mt-5 lg:mt-0 lg:self-center">
              <label className="disp font-extrabold text-sm text-[#FFF3CF]">{d.name}</label>
              <input className={INP_DARK} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!name.trim() && <p className="text-center font-bold text-[#D8CDB4] text-sm mt-2">{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#6B4A26]" />
                <span className="disp font-extrabold text-xs text-[#D8CDB4] tracking-wide">{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#6B4A26]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} bg-[#FF8A65] text-[#2B2016] border-2 border-[#0B0918]`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#D8CDB4] underline" onClick={() => setForceCreate(true)}>＋ {d.create}</button></p>)}
              {status && <p className="text-center font-bold mt-3">{status} <button className="text-[#FF8A80] font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}>{d.cancelConnect}</button></p>}
              {error && <><p className="text-center font-bold text-[#FF8A80] mt-3">{error}</p><RetryDefaultButton d={d} /></>}
              <p className="text-center mt-4">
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

  return (
    <div className="min-h-dvh bg-[#1E1409] text-[#FFF3CF] transition-colors duration-1000">
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-3">
        {phase !== 'lobby' && (<TopBar logo={<PickaxeIcon size={28} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />)}
        {phase !== 'lobby' && (<button className="disp font-extrabold text-[#F5B02E] text-sm mb-2" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">🔄 {d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div className="lg:grid lg:grid-cols-[440px_1fr] lg:gap-6 lg:min-h-[calc(100dvh-24px)]">
            {/* Laptop art panel (H4): full-height left column */}
            <div className="hidden lg:flex flex-col rounded-[28px] border-2 border-[#6B4A26] p-6 relative overflow-hidden" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #4A2E10 0%, ${BG} 65%)` }}>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] text-center">{d.kicker}</p>
              <h2 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-none mt-2 text-center">{d.title}</h2>
              <p className="text-[#F4EFFF] font-bold mt-2 leading-snug text-center">{d.subtitle}</p>
              <div className="mt-auto pt-8 h-[132px] overflow-hidden">
                <MinePreview />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <button className="w-11 h-11 flex-none rounded-2xl bg-[#2B1D0E] border-2 border-[#6B4A26] push font-extrabold text-xl text-[#FFF3CF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}>‹</button>
                <div className="min-w-0">
                  <h2 className="disp font-extrabold text-xl leading-none text-[#FFF3CF]">{d.lobby}</h2>
                  <p className="font-bold text-[#D8CDB4] text-sm mt-0.5">{d.lobbySub(MIN_PLAYERS, MAX_PLAYERS)}</p>
                </div>
                <span className="flex-1" />
                <button title={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} aria-label={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} className="w-9 h-9 flex-none push rounded-full bg-[#2B1D0E] border-2 border-[#6B4A26] text-base flex items-center justify-center" onClick={toggleMuted}>{muted ? '🔕' : '🔊'}</button>
                <button className="w-9 h-9 flex-none rounded-full bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF] font-extrabold text-lg push" onClick={() => setShowHelp(true)} title={d.cardGuide} aria-label={d.cardGuide}>?</button>
                <span className="hidden sm:block font-bold text-[#D8CDB4] text-sm">{connected}/{MAX_PLAYERS}</span>
              </div>
              <div className={`${PANEL_CLS} px-4 py-1.5 flex items-center gap-3 hard`}>
                <div className="min-w-0">
                  <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                  <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFF3CF] leading-none mt-1" data-testid="room-code">{pub!.roomCode}</div>
                </div>
                <span className="flex-1" />
                <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=saboteur&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? `✅ ${d.copied}` : `🔗 ${d.copyLink}`}</button>
              </div>

              <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-4 mt-2">
                <div className={`${PANEL_CLS} p-2.5 text-[#FFF3CF]`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="disp font-extrabold text-xl">{d.players}</h3>
                    <span className="font-bold text-[#D8CDB4] text-sm">{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                  </div>
                  <div className="space-y-1.5 my-2">
                    {pub!.players.map(p => (
                      <div key={p.id} className={`flex items-center gap-2.5 rounded-2xl px-2.5 py-1.5 border-2 ${p.id === joined.playerId ? 'bg-[#1E1409] border-[#F5B02E]' : 'bg-[#1E1409] border-[#6B4A26]'}`}>
                        <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={36} fallback={<CatAvatar seed={p.id} size={36} />} /></span>
                        <span className="flex-1 min-w-0 font-bold truncate text-sm text-[#FFF3CF]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{!p.connected && <span className="text-[#FF8A80]"> • {d.offline}</span>}</span>
                        {p.isHost && <span className="flex-none bg-[#F5B02E] text-[#2B2016] text-xs font-extrabold leading-tight rounded-full px-2 py-0.5">{d.host}</span>}
                        {joined.isHost && p.id !== joined.playerId && (
                          <button title={d.kick} aria-label={d.kick}
                            onClick={() => { getNet().kick(p.id); }}
                            className="flex-none w-8 h-8 rounded-full bg-[#7F1D1D] text-[#FF8A80] font-extrabold push">✖</button>)}
                      </div>
                    ))}
                  </div>
                  <button className={`${BTN} bg-[#1E1409] text-[#FF8A80] border-2 border-[#6B4A26] w-full !py-2`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
                </div>

                {/* Rule options — host only; bare labels, no long subtitles (B-05) */}
                <div className={`${PANEL_CLS} p-2.5 mt-2 lg:mt-0 text-[#FFF3CF]`}>
                  <h3 className="disp font-extrabold text-xl">{d.rulesTitle}{!joined.isHost && <span className="text-sm font-bold text-[#D8CDB4]"> ({d.hostOnlyShort})</span>}</h3>
                  <div className="mt-2 space-y-2">
                    <div>
                      <div className="font-extrabold leading-tight">{d.ruleTurnSeconds}</div>
                      <div className="flex gap-2 mt-1.5">
                        {([45, 60, 90, 0] as const).map(sec => (
                          <button key={sec} data-testid={`turn-seconds-${sec}`} aria-pressed={pub!.config.turnSeconds === sec}
                            disabled={!joined.isHost}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: sec } }); }}
                            className={`disp flex-1 py-2 rounded-2xl font-extrabold hard push disabled:opacity-70 ${pub!.config.turnSeconds === sec ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#1E1409] text-[#FFF3CF] border-2 border-[#6B4A26]'}`}>{sec === 0 ? d.turnFree : `${sec}s`}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  {joined.isHost ? (
                    <>
                      <div className="flex gap-2 mt-2">
                        <button className={`${BTN} btn-amber flex-1`} disabled={connected < MIN_PLAYERS}
                          onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                        <button className="hidden lg:block disp px-4 py-3 rounded-2xl font-extrabold hard push bg-[#1E1409] border-2 border-[#6B4A26] text-[#FFF3CF]" onClick={() => setShowHelp(true)}>{d.how}</button>
                      </div>
                      {connected < MIN_PLAYERS && <p className="text-center font-bold text-[#FF8A80] text-xs mt-2">{d.need2}</p>}
                      {connected >= MIN_PLAYERS && <p className="text-center font-bold text-[#D8CDB4] text-xs mt-2 hidden sm:block">{d.stillNeed(MAX_PLAYERS - connected)}</p>}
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
            {/* header: round + turn + timer */}
            <div className="flex items-center gap-2">
              <h2 className="disp font-extrabold text-2xl leading-none text-[#FFF3CF]">{d.roundOf(pub.round)}</h2>
              <span className={`font-extrabold text-sm whitespace-nowrap ${isMyTurn ? 'text-[#F5B02E]' : 'text-[#D8CDB4]'}`}>
                {isMyTurn ? d.yourTurn : turnPlayer ? d.turnOf(turnPlayer.name) : ''}
              </span>
              {phase === 'goldPick' && pub.goldPick && (
                <span className="font-extrabold text-sm text-[#F5B02E] whitespace-nowrap">
                  {iAmPicker ? d.pickGoldTitle : d.pickingGold(playerName(pub.goldPick.pickerId))}
                </span>
              )}
              <span className="flex-1" />
              <span className="font-bold text-[#D8CDB4] text-sm whitespace-nowrap">{d.deckLeft(pub.deckCount)}</span>
              {phase === 'playing' && <TimerPill endsAt={pub.turnEndsAt} />}
              {phase === 'goldPick' && <TimerPill endsAt={pub.pickEndsAt} />}
            </div>

            {/* my role + gold: one slim line (gold total is mine only) */}
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-extrabold border-2 ${myRole === 'saboteur' ? 'bg-[#7F1D1D] border-[#C23B32] text-white' : 'bg-[#2B1D0E] border-[#F5B02E] text-[#F5B02E]'}`} data-testid="my-role">
                {myRole === 'saboteur' ? '😈 ' : '⛏️ '}{myRole === 'saboteur' ? d.roleSaboteur : d.roleMiner}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-extrabold bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF]" data-testid="my-nuggets">
                🪙 {d.myNuggets(myNuggets)}
              </span>
              {me && me.broken.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-extrabold bg-[#7F1D1D] border-2 border-[#C23B32] text-white">
                  {me.broken.map(b => <ToolArt key={b} tool={b} size={18} />)} {d.broken}
                </span>
              )}
            </div>

            {/* players strip: avatar, tools, gold count, turn glow — tap to target with break/repair */}
            <div className="flex gap-2 overflow-x-auto pb-1 mt-2">
              {pub.players.map(p => {
                const isTurn = pub.turn === p.id;
                const targetable = !!selectedCard && (selectedCard.kind === 'break' || selectedCard.kind === 'repair') && isMyTurn;
                const canTarget = targetable && (selectedCard.kind === 'break'
                  ? !p.broken.includes(selectedCard.tool!)
                  : selectedCard.tools!.some(t => p.broken.includes(t)));
                return (
                  <button key={p.id} type="button" data-testid="player-chip" data-player-id={p.id}
                    disabled={!canTarget}
                    onClick={() => onPlayerTap(p.id)}
                    className={`flex-none rounded-2xl px-2.5 py-1.5 border-2 min-w-[112px] sm:min-w-[132px] max-w-[190px] text-left
                      ${isTurn ? 'bg-[#2B1D0E] border-[#F5B02E]' : 'bg-[#2B1D0E] border-[#6B4A26]'}
                      ${canTarget ? 'ring-2 ring-[#2E7CD6] cursor-pointer push' : ''}`}>
                    <div className="flex items-center gap-2">
                      <span className="relative flex-none">
                        <PlayerAvatar avatarId={p.avatar} size={34} fallback={<CatAvatar seed={p.id} size={34} />} />
                        {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white text-[10px] rounded-full px-1 shadow">🎙️</span>}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-extrabold text-sm truncate text-[#FFF3CF]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{!p.connected ? ` (${d.offline})` : ''}</span>
                        <span className="block font-bold text-xs text-[#D8CDB4]">{d.goldCards(p.goldCount)} · {d.cards} {p.handCount}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-1">
                      {(['pick', 'lamp', 'cart'] as Tool[]).map(t => (
                        <span key={t} className={`relative inline-flex rounded-lg border-2 p-0.5 ${p.broken.includes(t) ? 'bg-[#7F1D1D] border-[#C23B32]' : 'bg-[#1E1409] border-[#6B4A26]'}`} title={toolName(d, t)}>
                          <span className={p.broken.includes(t) ? 'opacity-40' : ''}><ToolArt tool={t} size={20} /></span>
                          {p.broken.includes(t) && <span className="absolute inset-0 flex items-center justify-center text-[#FF8A80] font-black text-sm leading-none">✕</span>}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* the mine */}
            <div className="mt-2" data-testid="mine">
              <MineBoard board={pub.board} legal={legal} targetMode={targetMode} onCell={onCellTap} peekedGoals={mySeen} d={d} />
            </div>

            {/* selection bar: card name + rotate / discard */}
            <div className="mt-2">
              <p className="font-bold text-sm text-[#D8CDB4] text-center min-h-[20px]">
                {selectedCard ? `${cardName(d, selectedCard)} — ${cardAbility(d, selectedCard)}` : ''}
              </p>
              {me && me.broken.length > 0 && isMyTurn && !selectedCard && (
                <p className="font-bold text-sm text-[#FF8A80] text-center mt-1">{d.cannotPathBroken}</p>
              )}
            </div>

            {/* my hand — fan */}
            <div className="mt-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="disp font-extrabold text-lg text-[#FFF3CF]">{d.myHand}</h3>
                <span className="font-bold text-[#D8CDB4] text-sm">{myHand.length} {d.cards}</span>
                {selectedCard && (
                  <span className="flex items-center gap-2 ml-auto">
                    {selectedCard.kind === 'path' && (
                      <button className="disp px-3 py-1.5 rounded-xl font-extrabold hard push bg-[#2B1D0E] border-2 border-[#6B4A26] text-[#FFF3CF] text-sm" data-testid="rotate-card" onClick={doRotate}>{d.rotate}</button>
                    )}
                    <button className="disp px-3 py-1.5 rounded-xl font-extrabold hard push bg-[#7F1D1D] border-2 border-[#C23B32] text-white text-sm" data-testid="discard-card" onClick={doDiscard}>{d.discardBtn}</button>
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
              <div className="flex w-fit max-w-full mx-auto justify-start items-end mt-1 -space-x-4 sm:-space-x-3 overflow-x-auto pb-1 px-1">
                {myHand.map(c => {
                  const sel = selected === c.id;
                  return (
                    <button key={c.id} type="button" data-testid="hand-card" data-card-id={c.id} data-card-kind={c.kind}
                      disabled={!isMyTurn}
                      onClick={() => onCardTap(c)}
                      className={`relative flex-none transition-all push ${sel ? '-translate-y-3 ring-4 ring-[#F5B02E] rounded-xl z-10' : 'hover:-translate-y-1'} ${!isMyTurn ? 'opacity-70' : ''}`}
                      aria-label={cardName(d, c)}>
                      {c.kind === 'path'
                        ? <PathCardFace card={c as PathCard} rotated={sel && rotated} size="md" />
                        : <ActionCardFace card={c as ActionCard} size="md" />}
                    </button>
                  );
                })}
                {myHand.length === 0 && <p className="font-bold text-sm text-[#D8CDB4] py-4">—</p>}
              </div>
            </div>
            {chatPreviewBar}
          </div>
        )}

        {/* gold pick overlay */}
        {phase === 'goldPick' && pub && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className={`${PANEL_CLS} relative max-w-lg w-full text-[#FFF3CF] p-4 sm:p-5`}>
              <h2 className="disp text-2xl font-extrabold text-center">{d.pickGoldTitle}</h2>
              {iAmPicker ? (
                <>
                  <p className="font-bold text-sm text-[#D8CDB4] text-center mt-1">{d.pickGoldHint}</p>
                  <div className="flex justify-center gap-2 mt-4 flex-wrap">
                    {(goldPickCards ?? []).map(g => (
                      <button key={g.id} type="button" data-testid="gold-card" data-gold-value={g.value}
                        onClick={() => doPickGold(g.id)}
                        aria-label={`${g.value} ${lang === 'vi' ? 'hạt vàng' : 'gold nuggets'}`}
                        className="relative w-[84px] aspect-[5/7] rounded-xl border-[3px] border-[#2B2016] push flex flex-col items-center justify-center"
                        style={{ background: 'linear-gradient(165deg, #FFD34D, #B45309)', boxShadow: '0 3px 0 rgba(43,32,22,0.9)' }}>
                        <span className="text-3xl leading-none">{'🪙'.repeat(1)}</span>
                        <span className="disp font-extrabold text-[#2B2016] text-2xl leading-none mt-1">{g.value}</span>
                        <span className="font-bold text-[#2B2016] text-xs">{g.value === 1 ? '1 hạt' : `${g.value} hạt`}</span>
                      </button>
                    ))}
                  </div>
                  <p className="font-bold text-xs text-[#D8CDB4] text-center mt-3">{d.nuggetsHidden}</p>
                </>
              ) : (
                <p className="font-bold text-center mt-3">{pub.goldPick ? d.pickingGold(playerName(pub.goldPick.pickerId)) : d.waitingPick}</p>
              )}
              <TimerPill endsAt={pub.pickEndsAt} />
            </div>
          </div>
        )}

        {phase === 'roundEnd' && pub && lastRound && (
          <div className="lg:max-w-2xl lg:mx-auto">
            <h2 className="disp font-extrabold text-3xl text-center text-[#FFF3CF]">{d.roundOver(lastRound.round)}</h2>
            <p className="font-bold text-center text-[#F5B02E] mt-1">
              {lastRound.winner === 'miners' ? d.minersWinRound : d.sabsWinRound}
            </p>
            {lastRound.winner === 'saboteurs' && Object.keys(lastRound.roles).filter(id => lastRound.roles[id] === 'saboteur').length === 0 && (
              <p className="font-bold text-center text-[#D8CDB4] text-sm mt-1">{d.noSabGold}</p>
            )}
            <div className={`${PANEL_CLS} p-4 mt-3`}>
              <h3 className="disp font-extrabold text-xl">{d.rolesRevealed}</h3>
              <div className="space-y-1.5 mt-2">
                {pub.players.map(p => {
                  const role = lastRound.roles[p.id];
                  const got = lastRound.goldCounts[p.id] ?? 0;
                  return (
                    <div key={p.id} className="flex items-center gap-2.5 rounded-2xl px-2.5 py-1.5 border-2 bg-[#1E1409] border-[#6B4A26]">
                      <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={36} fallback={<CatAvatar seed={p.id} size={36} />} /></span>
                      <span className="flex-1 min-w-0 font-bold truncate text-sm text-[#FFF3CF]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      <span className={`flex-none text-xs font-extrabold rounded-full px-2 py-0.5 ${role === 'saboteur' ? 'bg-[#7F1D1D] text-white' : 'bg-[#F5B02E] text-[#2B2016]'}`}>
                        {role === 'saboteur' ? `😈 ${d.roleSaboteur}` : `⛏️ ${d.roleMiner}`}
                      </span>
                      {got > 0 && <span className="flex-none font-extrabold text-sm text-[#F5B02E]">{d.goldCardsGot(got)}</span>}
                      {p.id === joined.playerId && <span className="flex-none font-extrabold text-sm text-[#FFF3CF]">{d.myNuggets(myNuggets)}</span>}
                    </div>
                  );
                })}
              </div>
              <p className="font-bold text-xs text-[#D8CDB4] mt-3 text-center">{d.nuggetsHidden}</p>
            </div>
            {joined.isHost ? (
              <button className={`${BTN} btn-amber w-full mt-3`} data-testid="next-round"
                onClick={() => getNet().nightAction('nextRound', undefined, {})}>
                {pub.round >= 3 ? d.seeResults : d.nextRound(pub.round + 1)}
              </button>
            ) : (
              <p className="text-center font-bold text-[#D8CDB4] mt-3">{pub.round >= 3 ? d.waitingHostResults : d.waitingHostNext}</p>
            )}
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="lg:max-w-2xl lg:mx-auto relative">
            <Confetti />
            <div className="relative">
              <h2 className="disp font-extrabold text-3xl text-center text-[#FFF3CF]">{d.finalResults}</h2>
              <p className="font-bold text-center text-[#F5B02E] mt-1">{d.mostNuggets}</p>
              <div className={`${PANEL_CLS} p-4 mt-3`}>
                <div className="space-y-1.5">
                  {rankings.map((p, i) => {
                    const isWinner = (pub.winners ?? []).includes(p.id);
                    return (
                      <div key={p.id} className={`flex items-center gap-2.5 rounded-2xl px-2.5 py-2 border-2 ${isWinner ? 'bg-[#2B1D0E] border-[#F5B02E]' : 'bg-[#1E1409] border-[#6B4A26]'}`}>
                        <span className="flex-none w-8 text-center disp font-extrabold text-xl text-[#FFF3CF]">{i + 1}</span>
                        <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={36} fallback={<CatAvatar seed={p.id} size={36} />} /></span>
                        <span className="flex-1 min-w-0 font-bold truncate text-sm text-[#FFF3CF]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        {isWinner && <IcoCrown size={26} />}
                        <span className="flex-none font-extrabold text-[#F5B02E]">🪙 {p.nuggets ?? 0}</span>
                      </div>
                    );
                  })}
                </div>
                {(pub.winners ?? []).length > 1 && <p className="font-bold text-center text-[#F5B02E] mt-3">{d.sharedWin}</p>}
                {(pub.winners ?? []).length === 1 && (
                  <p className="font-bold text-center text-[#FFF3CF] mt-3">
                    {playerName(pub.winners![0])} {d.winner}
                  </p>
                )}
              </div>
              <div className="flex gap-2 mt-3">
                {joined.isHost && (
                  <button className={`${BTN} btn-amber flex-1`} onClick={() => getNet().nightAction('playAgain', undefined, {})}>{d.playAgain}</button>
                )}
                <button className={`${BTN} bg-[#2B1D0E] text-[#FFF3CF] border-2 border-[#6B4A26] flex-1`} onClick={() => { location.href = location.pathname; }}>{d.backLobby}</button>
              </div>
            </div>
          </div>
        )}

        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        {chatSheet && <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={SABOTEUR_REACTIONS} />}
      </div>
    </div>
  );
}
