import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang, type Dict } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { RollingNumber, flyTo, shake, haptic, stagger, TurnDot, prefersReducedMotion } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, IcoCheck, IcoClose, IcoSpeaker, IcoTrophy, InviteJoinPanel, NAME_MAX } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar, fanLayout, fanFrameH } from '../../platform/GameCard';
import { isPlayable, MIN_PLAYERS, MAX_PLAYERS, COLORS } from '../../../../games/uno/logic';
import type { Card, Color } from '../../../../games/uno/logic';

const SESSION_KEY = 'ct_guest_session:uno';
const UNO_REACTIONS = ['🎉', '😱', '🙏', '🤔', '👍', '🔴', '🔵', '🟢'];

const AVATAR_BG = ['bg-rose-100', 'bg-sky-100', 'bg-lime-100', 'bg-violet-100', 'bg-amber-100', 'bg-teal-100', 'bg-pink-100', 'bg-indigo-100'];
const avatarBg = (id: string) => AVATAR_BG[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_BG.length];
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base ${dark ? 'bg-[#221D45] border-2 border-[#3A3366] text-[#F5B02E]' : 'bg-[#FFFBef] hard-xs text-[#2B2016]'}`}>{label}</span>;
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const CARD = 'card-cream p-4 sm:p-5';

/* ---------- Uno cards (CSS art, same chunky style as the platform) ---------- */
/* Design faces are gradients; the flat hexes are the colour-pick buttons
 * and the symbol colours (white oval behind the symbol). */
const CARD_FACE: Record<string, string> = {
  red: 'linear-gradient(155deg,#E5483B 0%,#A3201A 100%)',
  yellow: 'linear-gradient(155deg,#F9BE35 0%,#C98A0C 100%)',
  green: 'linear-gradient(155deg,#25B067 0%,#0E7A44 100%)',
  blue: 'linear-gradient(155deg,#2B63D1 0%,#1F4DA6 100%)',
  wild: '#2B2016',
};
const FLAT_COLORS: Record<Color, string> = { red: '#C23B32', yellow: '#F5B02E', green: '#0E7C6B', blue: '#2B63D1' };
const SYM_COLORS: Record<string, string> = { red: '#C23B32', yellow: '#F5B02E', green: '#0E7C6B', blue: '#2B63D1' };
const COLOR_LABEL: Record<Color, string> = { red: 'Đỏ', yellow: 'Vàng', green: 'Xanh lá', blue: 'Xanh dương' };
function cardSymbol(card: Card): string {
  return card.kind === 'number' ? String(card.value)
    : card.kind === 'skip' ? '⊘' : card.kind === 'reverse' ? '⟳'
    : card.kind === 'draw2' ? '+2' : card.kind === 'wild' ? 'WILD' : '+4';
}
/* Hotfix 30/11 (8): screen-reader label for a card — colour + kind,
 * e.g. "Đỏ 2" / "Xanh lá Bỏ lượt" / "Wild +4". No visible change. */
function cardLabel(d: Dict, card: Card): string {
  if (card.kind === 'wild') return d.kindWild;
  if (card.kind === 'wild4') return d.kindWild4;
  const colorName = card.color === 'red' ? d.red : card.color === 'yellow' ? d.yellow : card.color === 'green' ? d.green : d.blue;
  if (card.kind === 'number') return `${colorName} ${card.value}`;
  if (card.kind === 'skip') return `${colorName} ${d.kindSkip}`;
  if (card.kind === 'reverse') return `${colorName} ${d.kindReverse}`;
  return `${colorName} +2`;
}
function UnoCardFace({ card, size = 'md' }: { card: Card; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const box = size === 'xl' ? 'w-[96px] h-[140px]' : size === 'lg' ? 'w-[76px] h-[110px]' : size === 'sm' ? 'w-[52px] h-[76px]' : 'w-[62px] h-[90px]';
  const sym = size === 'xl' ? 'text-4xl' : size === 'sm' ? 'text-base' : size === 'lg' ? (card.color === 'wild' ? 'text-2xl' : 'text-3xl') : (card.color === 'wild' ? 'text-xl' : 'text-2xl');
  const pip = size === 'sm' ? 'text-[10px]' : 'text-xs';
  const bg = CARD_FACE[card.color];
  const symColor = card.color === 'wild' ? '#2B2016' : SYM_COLORS[card.color];
  return (
    <span className={`relative inline-flex flex-none items-center justify-center rounded-xl border-[3px] border-white overflow-hidden ${box}`} style={{ background: bg, boxShadow: '0 3px 0 rgba(43,32,22,0.9), 0 8px 18px rgba(0,0,0,0.35)' }}>
      {card.color === 'wild' ? (
        /* Design wild face: a black card with ONE 4-color oval (not four
         * separate quadrant squares). The oval is the four flat colors
         * clipped to a rotated ellipse. */
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[54%] rounded-[50%] overflow-hidden grid grid-cols-2 grid-rows-2 rotate-[-18deg] border-2 border-white/80">
          <span style={{ background: '#C23B32' }} /><span style={{ background: '#F5B02E' }} />
          <span style={{ background: '#0E7C6B' }} /><span style={{ background: '#2B63D1' }} />
        </span>
      ) : (
        <span className="absolute inset-x-[7px] top-1/2 -translate-y-1/2 h-[46%] bg-white rounded-[50%] rotate-[-24deg]" />
      )}
      <span className={`relative disp font-extrabold ${sym} ${card.color === 'wild' ? 'text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.45)]' : ''}`} style={card.color === 'wild' ? undefined : { color: symColor }}>
        {cardSymbol(card)}
      </span>
      <span className={`absolute top-1 left-1.5 disp font-extrabold ${pip} text-white drop-shadow-[0_1px_0_rgba(0,0,0,0.35)]`}>{card.kind === 'number' ? card.value : card.kind === 'draw2' ? '+2' : card.kind === 'wild4' ? '+4' : card.kind === 'skip' ? '⊘' : card.kind === 'reverse' ? '⟳' : 'W'}</span>
      <span className={`absolute bottom-1 right-1.5 disp font-extrabold ${pip} text-white drop-shadow-[0_1px_0_rgba(0,0,0,0.35)] rotate-180`}>{card.kind === 'number' ? card.value : card.kind === 'draw2' ? '+2' : card.kind === 'wild4' ? '+4' : card.kind === 'skip' ? '⊘' : card.kind === 'reverse' ? '⟳' : 'W'}</span>
    </span>
  );
}
function UnoCardBack({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'lg' ? 'w-[76px] h-[110px]' : size === 'sm' ? 'w-[52px] h-[76px]' : 'w-[62px] h-[90px]';
  return (
    <span className={`relative inline-flex flex-none items-center justify-center rounded-xl border-[3px] border-white ${box}`} style={{ background: '#2B2016', boxShadow: '0 3px 0 rgba(43,32,22,0.9), 0 8px 18px rgba(0,0,0,0.35)' }}>
      <span className="absolute inset-x-[7px] top-1/2 -translate-y-1/2 h-[46%] bg-[#C23B32] rounded-[50%] rotate-[-24deg]" />
      <span className="relative disp font-extrabold italic text-lg" style={{ color: '#F5B02E' }}>UNO</span>
    </span>
  );
}

/* Direction arrows — redrawn v58.1: two arcs of a circle hugging the
 * table. The LEFT arc ALWAYS bulges left, the RIGHT arc ALWAYS bulges
 * right; changing direction only moves the arrowhead to the other end of
 * the SAME arc (a separate path drawn the other way round). v58 flipped
 * one path with rotate-180, which in reverse made BOTH arcs cave INTO the
 * table — the "ngược/khó chịu" shape. Thick (16px), solid (no pulse fade),
 * big triangular head, colour = the last played card's colour. The pair
 * is spun with the Web Animations API when the direction reverses (see
 * the table effect). */
function DirArrow({ side, flow, color }: { side: 'left' | 'right'; flow: 'down' | 'up'; color: string }) {
  const d = side === 'left'
    ? (flow === 'down' ? 'M 62 12 C 18 50, 18 130, 62 168' : 'M 62 168 C 18 130, 18 50, 62 12')
    : (flow === 'down' ? 'M 18 12 C 62 50, 62 130, 18 168' : 'M 18 168 C 62 130, 62 50, 18 12');
  const id = `dirhead-${side}-${flow}`;
  return (
    <svg width="64" height="148" viewBox="0 0 80 180" aria-hidden="true" className="flex-none" style={{ filter: `drop-shadow(0 0 7px ${color}99)` }}>
      <defs>
        <marker id={id} markerWidth="34" markerHeight="34" refX="27" refY="17" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M 4 4 L 30 17 L 4 30 Z" fill={color} stroke="#2B2016" strokeWidth="2.5" strokeLinejoin="round" />
        </marker>
      </defs>
      <path d={d} fill="none" stroke={color} strokeWidth="16" strokeLinecap="round" markerEnd={`url(#${id})`} />
    </svg>
  );
}

/* Next-player badge: marks who receives the turn after the current
 * holder, so a +2/+4/Reverse target is visible before the card is
 * played. The glyph points along the direction of play (right =
 * forward, matching the clockwise DirArrows) and nudges that way. */
function NextBadge({ direction, size = 26 }: { direction: 1 | -1; size?: number }) {
  return (
    <span data-testid="next-badge" aria-hidden className="anim-badge-pop flex items-center justify-center rounded-full border-2 border-[#2B2016] bg-[#0E7C6B] text-white shadow" style={{ width: size, height: size }}>
      <svg className={direction === 1 ? 'anim-arrow-r' : 'anim-arrow-l'} width={size * 0.64} height={size * 0.64} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        {direction === 1 ? <path d="M4 12 H19 M13 5 L20 12 L13 19" /> : <path d="M20 12 H5 M11 5 L4 12 L11 19" />}
      </svg>
    </span>
  );
}

/* UNO bell: a big round bell button replaces the "Hô UNO" text button.
 * Ring it BEFORE playing your 2nd-to-last card (2 cards, your turn),
 * or after reaching 1 card. Armed = green + ✓ badge. */
/** Falling confetti on the results screen (design board: coloured pieces
 *  around the title). Same local pattern as the other games. */
function Confetti() {
  const colors = ['#F5B02E', '#C23B32', '#0E7C6B', '#2B63D1', '#7C3AED', '#FFFBef'];
  const pieces = Array.from({ length: 36 }, (_, i) => ({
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

function BellIcon({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" fill="currentColor" stroke="none" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
  );
}

/* Hotfix 30/11 (5): glyph → inline SVG (v60 §6) — no emoji in Uno UI.
 * Prohibition ring (skip slam), mic (speaking badge) and playing card
 * (TopBar logo) are drawn paths, sized to the glyph they replace. */
function ProhibitIcon({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.35))' }}>
      <circle cx="12" cy="12" r="10" fill="#FFFBef" stroke="#C23B32" strokeWidth="2.6" />
      <line x1="5.2" y1="5.2" x2="18.8" y2="18.8" stroke="#C23B32" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
function MicIcon({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10.5a7 7 0 0 0 14 0h-2a5 5 0 0 1-10 0H5z" />
      <rect x="11" y="17" width="2" height="4.5" rx="1" />
    </svg>
  );
}
function CardLogoIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="2.5" width="16" height="19" rx="3" fill="#FFFBef" stroke="#2B2016" strokeWidth="1.6" />
      <path d="M12 6.5 L15.5 11 L12 15.5 L8.5 11 Z" fill="#C23B32" />
    </svg>
  );
}
/* Redesign 2026-12-02: local SVG marks (platform has no IcoPlus/IcoChat
 * export) — plus for Create, chat bubble for the persistent phone chat
 * bar, crown for the host badge on lobby tiles. */
function PlusIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function ChatIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2z" />
    </svg>
  );
}
function CrownIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.6 9H4.6L3 8z" fill="#F5B02E" stroke="#2B2016" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/* Card-fly (v48): a played card flies from the hand (or the player's
 * seat) to the discard pile. Fixed-position clone, pure translate —
 * hand and discard use the same lg size, so no scaling is needed.
 * The real discard card stays hidden until the clone lands.
 * v60: the card lands with a random ±8° tilt, like a real thrown card.
 * Reduced motion: no flight at all — the clone never renders and the
 * discard appears at once (onDone fires immediately). */
type FlyRect = { x: number; y: number; w: number; h: number };
function FlyCard({ card, from, to, onDone }: { card: Card; from: FlyRect; to: FlyRect; onDone: () => void }) {
  const [go, setGo] = useState(false);
  // One random landing tilt per flight, fixed for the flight's life.
  const [tilt] = useState(() => Math.round((Math.random() * 16 - 8) * 10) / 10);
  const reduced = prefersReducedMotion();
  useEffect(() => {
    if (reduced) { const t = setTimeout(onDone, 30); return () => clearTimeout(t); }
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setGo(true)));
    const t = setTimeout(onDone, 540);
    return () => { cancelAnimationFrame(raf); clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (reduced) return null;
  return (
    <div className="fixed z-50 pointer-events-none" style={{ left: from.x, top: from.y, width: from.w, height: from.h, transform: go ? `translate(${to.x - from.x}px, ${to.y - from.y}px) rotate(${tilt}deg)` : 'translate(0,0)', transition: 'transform .48s cubic-bezier(.3,.7,.3,1)' }}>
      <UnoCardFace card={card} size="lg" />
    </div>
  );
}

/* Draw-fly (v58): a card back flies from the deck to a seat (or to my
 * hand / the drawn-card spot). `delay` staggers multi-card draws
 * (+4 = 1,2,3,4 at ~175ms apart, never all at once). `onLand` fires
 * when the .5s translate finishes (delay+500): the seat's staged hand
 * count ticks up by one as this card arrives. If the fly is removed
 * before `onLand` fires (throttled background-tab timers), the parent's
 * removal path counts it as landed instead — see removeDrawFly. */
function DrawFly({ from, to, delay, onDone, onLand }: { from: FlyRect; to: FlyRect; delay: number; onDone: () => void; onLand?: () => void }) {
  const [go, setGo] = useState(false);
  const reduced = prefersReducedMotion();
  useEffect(() => {
    // Reduced motion: no flight — the seat count ticks up at once and
    // the fly is gone immediately, so nothing is stuck mid-flight.
    if (reduced) { onLand?.(); const t = setTimeout(onDone, 30); return () => clearTimeout(t); }
    const t1 = setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => setGo(true))), delay);
    const t2 = setTimeout(onDone, delay + 580);
    const t3 = onLand ? setTimeout(onLand, delay + 500) : undefined;
    return () => { clearTimeout(t1); clearTimeout(t2); if (t3) clearTimeout(t3); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (reduced) return null;
  return (
    <div className="fixed z-50 pointer-events-none" style={{ left: from.x, top: from.y, width: from.w, height: from.h, transform: go ? `translate(${to.x - from.x}px, ${to.y - from.y}px) rotate(8deg)` : 'translate(0,0)', transition: 'transform .5s cubic-bezier(.3,.7,.3,1)' }}>
      <UnoCardBack size="md" />
    </div>
  );
}

/* Colour picker (v58): a full-screen navy page, not a small cream modal
 * (the cream title on a cream card was unreadable — C1). Big heading,
 * the four colors as a pie wheel, a white oval behind each label. No
 * cancel — the player must pick.
 * (v58 fix: the bottom-row labels sat near the wheel's narrow lower edge
 * and the circular clip cut "Xanh dương" to "Xanh dươ". Content now hugs
 * the horizontal midline — top row bottom-aligned, bottom row
 * top-aligned — where the circle is widest, the wheel is 288px, and the
 * label wraps at 15px, so the longest word ("dương") is all the clip
 * ever has to fit.)
 * Redesign 2026-12-02: the design board shrank the wheel to a ~110px
 * decoration and made 2×2 buttons the control — NOT copied: the wheel
 * stays the big clickable control, sized min(288px, 84vw) so it fits a
 * 312px-wide 125%-zoom viewport without horizontal overflow. The
 * board's explanatory paragraph and strategy hint are dropped (the
 * heading says what to do; the +4 debt pill shows the consequence). */
function ColorPickerOverlay({ title, sub, testId = 'color-pick', onPick }: { title: string; sub: string; testId?: string; onPick: (c: Color) => void }) {
  return (
    <div className="fixed inset-0 bg-[#15122B] z-50 flex flex-col items-center justify-center p-4 text-[#FFF3CF]" role="dialog" aria-label={title}>
      <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] text-center">{title}</p>
      <h2 className="disp font-extrabold text-3xl text-center mt-2">{sub}</h2>
      <div className="relative w-[min(288px,84vw)] aspect-square rounded-full overflow-hidden border-4 border-white grid grid-cols-2 mt-5" style={{ boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
        {COLORS.map((c, i) => (
          <button key={c} data-testid={testId} data-color={c} onClick={() => onPick(c)}
            className={`disp flex flex-col items-center gap-1 font-extrabold push ${i < 2 ? 'justify-end pb-4' : 'justify-start pt-4'}`}
            style={{ background: FLAT_COLORS[c], color: c === 'yellow' ? '#2B2016' : '#fff' }}>
            <span className="w-8 h-8 rounded-[50%] bg-white/90 border-2 border-white" />
            <span className="px-1 text-center text-[15px] leading-tight">{COLOR_LABEL[c]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* Guide (redesign 2026-12-02): two paged sections with real card art
 * instead of the old scrolling text list — page 1: goal + action cards;
 * page 2: +4 challenge, UNO bell, scoring. Sized to fit one screen at
 * 390×844 and 312×675 with no internal scroll. */
function HelpModal({ d, onClose }: { d: Dict; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const actions: { card: Card; label: string }[] = [
    { card: { id: 'g-skip', color: 'red', kind: 'skip' }, label: d.guideSkip },
    { card: { id: 'g-rev', color: 'blue', kind: 'reverse' }, label: d.guideReverse },
    { card: { id: 'g-d2', color: 'yellow', kind: 'draw2' }, label: d.guideDraw2 },
    { card: { id: 'g-wild', color: 'wild', kind: 'wild' }, label: d.guideWild },
    { card: { id: 'g-w4', color: 'wild', kind: 'wild4' }, label: d.guideWild4 },
  ];
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3" onClick={onClose}>
      <div className={`${CARD} max-w-lg w-full text-[#2B2016] !p-4`} onClick={e => e.stopPropagation()} role="dialog" aria-label={d.how}>
        <div className="flex items-center justify-between">
          <h2 className="disp text-xl font-extrabold">{d.how}</h2>
          <button aria-label={d.dismiss} title={d.dismiss} className="w-9 h-9 rounded-full bg-white hard-xs push flex items-center justify-center" onClick={onClose}><IcoClose size={15} /></button>
        </div>
        {page === 0 ? (
          <div>
            <h3 className="disp font-extrabold text-base mt-2">{d.guideGoal}</h3>
            <p className="font-bold text-sm text-[#5C4B33] leading-snug mt-0.5">{d.guideGoalSub}</p>
            <h3 className="disp font-extrabold text-base mt-3">{d.guideActions}</h3>
            <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-2">
              {actions.map(a => (
                <div key={a.card.id} className="flex items-center gap-2">
                  <UnoCardFace card={a.card} size="sm" />
                  <span className="font-bold text-[13px] leading-tight">{a.label}</span>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <UnoCardBack size="sm" />
                <span className="font-bold text-[13px] leading-tight">{d.guideDraw}</span>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <h3 className="disp font-extrabold text-base mt-2">{d.guideChallenge}</h3>
            <div className="flex items-start gap-2.5 mt-1">
              <UnoCardFace card={{ id: 'g-w4b', color: 'wild', kind: 'wild4' }} size="sm" />
              <p className="font-bold text-sm text-[#5C4B33] leading-snug">{d.guideChallengeSub}</p>
            </div>
            <h3 className="disp font-extrabold text-base mt-3">{d.guideUno}</h3>
            <div className="flex items-start gap-2.5 mt-1">
              <span className="flex-none w-[52px] h-[52px] rounded-full bg-[#F5B02E] border-[3px] border-[#2B2016] hard-xs flex items-center justify-center text-[#2B2016]"><BellIcon size={26} /></span>
              <p className="font-bold text-sm text-[#5C4B33] leading-snug">{d.guideUnoSub}</p>
            </div>
            <h3 className="disp font-extrabold text-base mt-3">{d.guideScore}</h3>
            <div className="flex items-center gap-2 mt-1">
              <UnoCardFace card={{ id: 'g-n7', color: 'green', kind: 'number', value: 7 }} size="sm" />
              <UnoCardFace card={{ id: 'g-sk2', color: 'red', kind: 'skip' }} size="sm" />
              <UnoCardFace card={{ id: 'g-w42', color: 'wild', kind: 'wild4' }} size="sm" />
              <span className="disp font-extrabold text-sm">7 · 20 · 50</span>
            </div>
            <p className="font-bold text-sm text-[#5C4B33] leading-snug mt-1.5">{d.guideScoreSub}</p>
          </div>
        )}
        <div className="flex items-center gap-2 mt-4">
          <span className="flex gap-1.5 flex-none" aria-hidden>
            {[0, 1].map(i => <span key={i} className={`w-2.5 h-2.5 rounded-full border-2 border-[#2B2016] ${page === i ? 'bg-[#F5B02E]' : 'bg-white'}`} />)}
          </span>
          <span className="flex-1" />
          {page === 1 && <button className={`${BTN} bg-[#FFFBef] !py-2`} onClick={() => setPage(0)}>{d.guideBack}</button>}
          {page === 0
            ? <button className={`${BTN} btn-amber !py-2`} onClick={() => setPage(1)}>{d.guideNext}</button>
            : <button className={`${BTN} btn-amber !py-2`} onClick={onClose}>{d.guideDone}</button>}
        </div>
      </div>
    </div>
  );
}

export default function UnoApp() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const d = t(lang);
  const [name, setName] = useState(() => sessionStorage.getItem('ct_name') || '');
  const [roomCodeInput, setRoomCodeInput] = useState(() => new URLSearchParams(location.search).get('room') || '');
  const [forceCreate, setForceCreate] = useState(false);
  // Invite-link mode: a room code in the URL (or typed in) makes JOIN the
  // primary action — the amber Create button hides, so nobody creates a
  // new room by habit instead of joining their friend's.
  const joinMode = !forceCreate && roomCodeInput.trim().length >= 4;
  // Redesign 2026-12-02: a room code in the URL (invite link or the hub's
  // room-code box, which navigates ?game=uno&room=CODE) gets the shared
  // InviteJoinPanel landing.
  const inviteCode = (() => { const r = new URLSearchParams(location.search).get('room'); return r ? r.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) : ''; })();
  const inviteMode = !!inviteCode && !forceCreate;
  // Short-viewport (125% zoom, 312×675) compression switch: the 10p
  // lobby/table overflowed there (probe 2026-12-02: lobby +71px, table
  // +61px), so paddings, the fan's top space and the bell slot shrink
  // below 700px tall.
  const [shortH, setShortH] = useState(() => typeof window !== 'undefined' && window.innerHeight < 700);
  useEffect(() => {
    const f = () => setShortH(window.innerHeight < 700);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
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
  const [myRecord, setMyRecord] = useState<{ w: number; l: number; points: number }>({ w: 0, l: 0, points: 0 });
  const [shareCopied, setShareCopied] = useState(false);
  // A wild card in my hand waiting for a color choice (or the first-card
  // wild: colorPickPending === me, with no card involved).
  const [wildPick, setWildPick] = useState<Card | null>(null);
  // Optimistic UI: the played card fades out at once; the draw pile shows
  // "drawing" until the host state arrives (6s fallback).
  const [optPlayed, setOptPlayed] = useState<string | null>(null);
  const [optDrew, setOptDrew] = useState(false);
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);
  const fanRef = useRef<HTMLDivElement>(null);
  const [fanW, setFanW] = useState(358);
  useEffect(() => {
    const el = fanRef.current; if (!el) return;
    const ro = new ResizeObserver(es => { const w = es[0]?.contentRect.width; if (w) setFanW(w); });
    ro.observe(el); return () => ro.disconnect();
  }, [pub?.phase]);
  useEffect(() => { if (!optPlayed) return; const t = setTimeout(() => setOptPlayed(null), 6000); return () => clearTimeout(t); }, [optPlayed]);
  useEffect(() => { if (!optDrew) return; const t = setTimeout(() => setOptDrew(false), 6000); return () => clearTimeout(t); }, [optDrew]);
  // Card-fly (v48): the rect of the card I just tapped (captured before
  // the optimistic update removes it) + the running fly overlay.
  const [fly, setFly] = useState<{ card: Card; from: FlyRect; to: FlyRect } | null>(null);
  // v58 draw flies: card backs flying deck → seat/hand, staggered.
  const [drawFlies, setDrawFlies] = useState<{ id: string; from: FlyRect; to: FlyRect; delay: number; playerId?: string }[]>([]);
  // v58 +4 staging (UI-only, no engine change): card backs still in
  // flight to a seat, per player. The seat badge shows handCount minus
  // this, so the count ticks up 1-by-1 as each fly lands instead of
  // jumping 5→9 in the single broadcast that carries the draw. Pure
  // display state: it never touches turn flow, stacking, challenge, or
  // bot play, and it can only ever lag the true count, never exceed it.
  const [drawPending, setDrawPending] = useState<Record<string, number>>({});
  // Reconciliation bookkeeping (v58 fix): every fly id already counted
  // as landed, by onLand OR by removal (see removeDrawFly). A fly is
  // removed by TWO mechanisms — its own onDone timer (delay+580) and
  // the spawn effect's removal timeout (delay+650) — and on a throttled
  // background tab the timers can coalesce so the removal unmounts the
  // fly before its onLand timer (delay+500) fires, leaving the badge
  // stuck 1 below the true count for the rest of the round (seen live:
  // 3→4→5→6, stuck at 6 vs true 7). So landing is reconciled at
  // removal: whichever path removes a fly, if it has not landed yet it
  // counts as landed. The set makes the decrement exactly-once per fly,
  // so the badge settles at exactly the true count once every fly for
  // a take has landed or been removed — and never above it, since a fly
  // is counted at most once and only for cards the broadcast already
  // added to the true count. One short string per flown card, kept for
  // the session; never cleared mid-round, so a late removal of a stale
  // fly can never decrement a new round's pending.
  const landedFlyIdsRef = useRef<Set<string>>(new Set());
  // Monotonic suffix so two flies spawned in the same millisecond for
  // the same player can never share an id (a shared id would let the
  // exactly-once guard swallow a landing).
  const flyIdSeqRef = useRef(0);
  // One fly has landed on its seat (or was removed before landing):
  // that seat's staged count ticks up. Exactly once per fly id.
  const landDrawFly = (flyId: string, playerId: string) => {
    if (landedFlyIdsRef.current.has(flyId)) return;
    landedFlyIdsRef.current.add(flyId);
    setDrawPending(prev => {
      const n = (prev[playerId] ?? 0) - 1;
      if (n <= 0) { const next = { ...prev }; delete next[playerId]; return next; }
      return { ...prev, [playerId]: n };
    });
  };
  // Single removal path for draw flies: unmount the fly AND reconcile
  // its landing (see above). Safe to call twice — the second call is a
  // no-op filter plus a guarded land. Flies with no playerId (the
  // drawn-card-zone fly) stage nothing, so they just unmount.
  const removeDrawFly = (flyId: string, playerId?: string) => {
    setDrawFlies(f => f.filter(x => x.id !== flyId));
    if (playerId) landDrawFly(flyId, playerId);
  };
  // The count a seat badge shows: the true count minus the cards still
  // flying to it. Settles at exactly the true count once every fly has
  // landed; if a new broadcast arrives mid-flight the badge holds its
  // value (new true − new pending = old shown) and keeps ticking.
  const shownHandCount = (p: { id: string; handCount: number }) => Math.max(0, p.handCount - (drawPending[p.id] ?? 0));
  // v58 "Giữ lại": the drawn card flies back to the hand before passing.
  const [keepFly, setKeepFly] = useState<{ card: Card; from: FlyRect; to: FlyRect } | null>(null);
  // v58 skip slam: prohibition SVG + shake on the skipped player's avatar.
  const [skipSlam, setSkipSlam] = useState<{ id: string; key: string } | null>(null);
  // Hotfix 30/11 (4): transient ✓ pop when MY callUno succeeds —
  // ~600ms, pinned to the bell's spot (it must outlive the bell itself:
  // on the late path the bell unmounts the moment the foul clears).
  const [unoPop, setUnoPop] = useState<{ x: number; y: number } | null>(null);
  const unoPopTimer = useRef<number | null>(null);
  const arrowsRef = useRef<HTMLDivElement>(null);
  const prevCountsRef = useRef<Map<string, number>>(new Map());
  const prevRoundRef = useRef(-1);
  const prevDirectionRef = useRef<1 | -1 | null>(null);
  const prevDrawnRef = useRef<string | null>(null);
  const flyFromRef = useRef<{ cardId: string; card: Card; rect: FlyRect } | null>(null);
  const prevTurnRef = useRef<string | null>(null);
  const seenTopRef = useRef(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const toggleGuard = useRef(0);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  useEffect(() => { setOptPlayed(null); setOptDrew(false); setFly(null); }, [pub?.phase]);
  useEffect(() => {
    if (optPlayed && priv && !priv.myHand.some(c => c.id === optPlayed)) setOptPlayed(null);
    if (optDrew && pub?.turnDrawn) setOptDrew(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub, priv]);
  const recordedRounds = useRef<Set<string>>(new Set());
  const netRef = useRef<Net | null>(null);
  const voiceRef = useRef<VoiceHandle | null>(null);
  const [voiceSpeaker, setVoiceSpeaker] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMic, setVoiceMic] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(new Set());
  const autoVoiceRef = useRef('');
  const voiceOptOutRef = useRef(false);
  const phase = pub?.phase ?? 'lobby';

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
          if (m === 'STATUS_MIGRATING') { setMigrating(true); return; }
          if (m === 'STATUS_CREATING') setStatus(d.statusCreating);
          else if (m.startsWith('STATUS_CONNECTING:')) setStatus(d.statusConnecting(m.slice('STATUS_CONNECTING:'.length)));
          else setStatus(m);
        },
        onPromoted: () => { setJoined(j => (j ? { ...j, isHost: true } : j)); },
      }, 'uno');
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

  // Record the round in my personal session record (once per round).
  const prevPub = useRef<{ phase?: string; round?: number } | null>(null);
  useEffect(() => {
    if (!pub || !joined) return;
    const key = pub.roomCode + ':' + pub.round;
    if (prevPub.current?.phase === 'playing' && pub.phase === 'results' && !recordedRounds.current.has(key)) {
      recordedRounds.current.add(key);
      const won = pub.winner === joined.playerId;
      const myPoints = pub.players.find(p => p.id === joined.playerId)?.points ?? 0;
      setMyRecord(r => ({ w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1), points: myPoints }));
    }
    if (pub.phase === 'results') sfx(pub.winner === joined.playerId ? 'win' : 'lose', muted);
    prevPub.current = { phase: pub.phase, round: pub.round };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // Results hold: when someone plays their last card, keep the table
  // on screen for a moment so everyone sees the winning card (and the
  // fly animation) before the results screen takes over.
  const [resultsHold, setResultsHold] = useState(false);
  useEffect(() => {
    if (pub?.phase !== 'results') { setResultsHold(false); return; }
    setResultsHold(true);
    const t = setTimeout(() => setResultsHold(false), 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.round]);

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
      }, 'uno', getNet().getBrokerUrl?.());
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
  const myTurn = pub?.phase === 'playing' && pub.turn === joined?.playerId;
  const canDraw = myTurn && !pub.turnDrawn && !pub.pendingDraw4 && !pub.colorPickPending;
  const canPlay = (c: Card) => {
    if (!myTurn || !pub) return false;
    if (pub.pendingDraw4 || pub.colorPickPending) return false;
    // While a +2/+4 debt is owed, only a +2/+4 may answer it.
    if (pub.drawDebt > 0 && c.kind !== 'draw2' && c.kind !== 'wild4') return false;
    if (!isPlayable(c, pub.topCard, pub.currentColor)) return false;
    if (pub.turnDrawn && c.id !== priv?.drawnCardId) return false; // after drawing, only the drawn card
    return true;
  };
  const doPlay = (card: Card, color?: Color) => {
    if (card.color === 'wild' && !color) { setWildPick(card); return; }
    setWildPick(null);
    setOptPlayed(card.id);
    // v60: play cue — sound + phone buzz; the card itself flies with a
    // random ±8° landing tilt (FlyCard) to the discard pile.
    sfx('play', muted);
    haptic('play', muted);
    // Card-fly (v48): capture the tapped card's rect before it leaves my hand.
    const el = document.querySelector(`[data-card-id="${card.id}"]`);
    const r = el?.getBoundingClientRect();
    if (r) flyFromRef.current = { cardId: card.id, card, rect: { x: r.x, y: r.y, w: r.width, h: r.height } };
    getNet().nightAction('playCard', undefined, { cardId: card.id, ...(color ? { color } : {}) });
  };
  const doDraw = () => {
    setOptDrew(true);
    // v60: draw cue — the sound plays here (the tap); the card-back
    // flight itself is the v58 DrawFly deck → seat/hand.
    sfx('draw', muted);
    haptic('tap', muted);
    getNet().nightAction('drawCard');
  };
  const doPass = () => getNet().nightAction('passTurn');
  // "Giữ lại" (v58): the big drawn card flies back to the hand, then the
  // turn passes — the card is not just dismissed by a button.
  const keepDrawnCard = () => {
    if (keepFly || !drawnCard) return;
    const el = document.querySelector('[data-testid="drawn-big-card"]');
    const r = el?.getBoundingClientRect();
    const fanR = fanRef.current?.getBoundingClientRect();
    if (r && fanR) {
      setKeepFly({ card: drawnCard, from: { x: r.x, y: r.y, w: r.width, h: r.height }, to: { x: fanR.x + fanR.width / 2 - 38, y: fanR.y + fanR.height - 110, w: 76, h: 110 } });
      setTimeout(() => { setKeepFly(null); doPass(); }, 500);
    } else {
      doPass();
    }
  };
  const doCallUno = () => {
    // Pin the pop to the bell's centre BEFORE the call lands — on the
    // late path the bell unmounts at once, so the rect must be captured
    // while the bell is still on screen. The bell is only ever shown
    // when a call is legal, so the tap itself is the success signal.
    const r = document.querySelector('[data-testid="uno-bell"]')?.getBoundingClientRect();
    getNet().nightAction('callUno');
    if (!r) return;
    setUnoPop({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
    if (unoPopTimer.current) window.clearTimeout(unoPopTimer.current);
    unoPopTimer.current = window.setTimeout(() => setUnoPop(null), 600);
  };
  const doCatchUno = (targetId: string) => getNet().nightAction('catchUno', targetId);
  const doTakeDraw4 = () => getNet().nightAction('takeDraw4');
  const doChallenge = () => getNet().nightAction('challengeWild4');
  const doPickColor = (color: Color) => {
    setWildPick(null);
    getNet().nightAction('pickColor', undefined, { color });
  };

  // Card-fly trigger (v48): when the top card changes, fly the played
  // card from its source — my tapped card, or the previous turn player's
  // seat chip — to the discard pile.
  const topCardId = pub?.topCard?.id;
  useEffect(() => {
    if (!pub || !pub.topCard || !topCardId) return;
    const pending = flyFromRef.current;
    const actorId = prevTurnRef.current; // who played this card (before the turn moves on)
    let from: FlyRect | null = null;
    if (pending && pending.cardId === topCardId) {
      from = pending.rect;
      flyFromRef.current = null;
    } else {
      flyFromRef.current = null;
      const actor = prevTurnRef.current;
      if (actor && actor !== joined?.playerId) {
        const chip = document.querySelector(`[data-player-id="${actor}"]`);
        const r = chip?.getBoundingClientRect();
        if (r) from = { x: r.x, y: r.y, w: r.width, h: r.height };
      }
    }
    prevTurnRef.current = pub.turn;
    // v60 special-card landing cues (no text flash — the card face +
    // the effect below carries it):
    //  +2/+4: the draw pile SHAKES (medium) and the "+2"/"+4" number
    //   flies from the discard pile to the player who owes the draw,
    //   with a 'flip' cue. 'flip' was chosen over 'error': a +2/+4 is
    //   a legal play, not a mistake — 'error' stays for invalid acts.
    //  Skip: the prohibition-slam (below) + 'flip'. Reverse/Wild: 'fx' as before
    //   (the reverse spin is the separate WAAPI effect).
    const isFirstTop = !seenTopRef.current;
    seenTopRef.current = true;
    const nextAfter = (id: string | null | undefined) => {
      if (!id) return undefined;
      const idx = pub.players.findIndex(p => p.id === id);
      if (idx < 0) return undefined;
      return pub.players[(idx + pub.direction + pub.players.length) % pub.players.length];
    };
    if (!isFirstTop && pub.topCard.kind === 'draw2') {
      sfx('flip', muted);
      shake(document.querySelector('[data-testid="draw-pile"]'), 'medium');
      const owed = nextAfter(actorId);
      const toEl = owed
        ? (owed.id === joined?.playerId ? fanRef.current : document.querySelector(`[data-player-id="${owed.id}"]`))
        : null;
      const fromEl = document.querySelector('[data-testid="discard-pile"]');
      if (toEl && fromEl) {
        void flyTo(fromEl, toEl, (
          <span data-testid="debt-fly" className="disp inline-flex items-center justify-center min-w-11 h-11 px-2 rounded-full bg-[#C23B32] text-white border-[3px] border-[#2B2016] font-extrabold text-xl" style={{ boxShadow: '0 3px 0 rgba(43,32,22,0.9)' }}>+2</span>
        ), 600);
      }
    } else if (!isFirstTop && pub.topCard.kind === 'wild4') {
      sfx('flip', muted);
      shake(document.querySelector('[data-testid="draw-pile"]'), 'medium');
      const owed = nextAfter(actorId);
      const toEl = owed
        ? (owed.id === joined?.playerId ? fanRef.current : document.querySelector(`[data-player-id="${owed.id}"]`))
        : null;
      const fromEl = document.querySelector('[data-testid="discard-pile"]');
      if (toEl && fromEl) {
        void flyTo(fromEl, toEl, (
          <span data-testid="debt-fly" className="disp inline-flex items-center justify-center min-w-11 h-11 px-2 rounded-full bg-[#C23B32] text-white border-[3px] border-[#2B2016] font-extrabold text-xl" style={{ boxShadow: '0 3px 0 rgba(43,32,22,0.9)' }}>+4</span>
        ), 600);
      }
    } else if (!isFirstTop && pub.topCard.kind === 'skip') {
      sfx('flip', muted);
    } else if (!isFirstTop && ['reverse', 'wild'].includes(pub.topCard.kind)) {
      sfx('fx', muted);
    }
    // Skip slam (v58): the skipped player is one step past the actor in
    // the current direction — the prohibition SVG slams onto their avatar + it shakes.
    if (!isFirstTop && pub.topCard.kind === 'skip' && actorId) {
      const skipped = nextAfter(actorId);
      if (skipped) {
        setSkipSlam({ id: skipped.id, key: topCardId });
        setTimeout(() => setSkipSlam(s => (s?.key === topCardId ? null : s)), 1500);
      }
    }
    if (!from) return;
    const target = document.querySelector('[data-testid="discard-pile"]');
    const tr = target?.getBoundingClientRect();
    if (!tr || tr.width === 0) return;
    setFly({ card: pub.topCard, from, to: { x: tr.x, y: tr.y, w: tr.width, h: tr.height } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topCardId]);

  // Reverse animation (v58): when the direction flips, the arrow row
  // visibly spins a full turn (Web Animations API) — not just a state flip.
  useEffect(() => {
    if (!pub) return;
    if (prevDirectionRef.current === null) { prevDirectionRef.current = pub.direction; return; }
    if (prevDirectionRef.current !== pub.direction) {
      prevDirectionRef.current = pub.direction;
      // v60: the spin is the motion — under reduced motion the arrows
      // just swap direction with no spin (the geometry is unchanged).
      // The spin lands in the NEW direction: forward = clockwise (+360°),
      // reverse = counter-clockwise (−360°).
      if (!prefersReducedMotion()) {
        arrowsRef.current?.animate(
          [{ transform: 'rotate(0deg)' }, { transform: `rotate(${pub.direction === 1 ? 360 : -360}deg)` }],
          { duration: 650, easing: 'ease-in-out' },
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.direction]);

  // Draw flies (v58): whenever a hand grows, card backs fly from the
  // deck to that seat — self AND other players, one by one (~175ms
  // apart, so a +4 arrives as 1,2,3,4). The single card I draw this
  // turn is covered by the drawn-card zone fly below instead.
  useEffect(() => {
    if (!pub) return;
    if (pub.phase !== 'playing') {
      prevCountsRef.current = new Map(pub.players.map(p => [p.id, p.handCount]));
      prevRoundRef.current = pub.round;
      setDrawPending(prev => (Object.keys(prev).length ? {} : prev));
      return;
    }
    if (prevRoundRef.current !== pub.round) {
      prevCountsRef.current = new Map(pub.players.map(p => [p.id, p.handCount]));
      prevRoundRef.current = pub.round;
      setDrawPending(prev => (Object.keys(prev).length ? {} : prev));
      // v60 deal cue: a new round was just dealt (7 cards each) — one
      // draw sound for the deal; the cards themselves stagger in
      // (anim-deal-in + stagger() on the hand fan).
      if (pub.phase === 'playing') sfx('draw', muted);
      return;
    }
    const prev = prevCountsRef.current;
    const deckEl = document.querySelector('[data-testid="draw-pile"]');
    const deckR = deckEl?.getBoundingClientRect();
    const flies: { id: string; from: FlyRect; to: FlyRect; delay: number; playerId?: string }[] = [];
    if (deckR) {
      for (const p of pub.players) {
        const old = prev.get(p.id);
        if (old === undefined) continue;
        const delta = p.handCount - old;
        if (delta <= 0) continue;
        if (p.id === joined?.playerId && pub.turnDrawn && priv?.drawnCardId && delta === 1) continue;
        const targetEl = p.id === joined?.playerId
          ? fanRef.current
          : document.querySelector(`[data-player-id="${p.id}"]`);
        const tr = targetEl?.getBoundingClientRect();
        if (!tr) continue;
        for (let i = 0; i < delta; i++) {
          flies.push({
            id: `${p.id}-${pub.round}-${Date.now()}-${flyIdSeqRef.current++}-${i}`,
            from: { x: deckR.x, y: deckR.y, w: deckR.width, h: deckR.height },
            to: { x: tr.x + tr.width / 2 - 31, y: tr.y + tr.height / 2 - 45, w: 62, h: 90 },
            delay: i * 175,
            playerId: p.id,
          });
        }
      }
    }
    if (flies.length) {
      setDrawFlies(f => [...f, ...flies]);
      // v60: opponents drawing (incl. +2/+4 debts arriving 1-by-1)
      // gets one draw cue; my own tap already cued in doDraw, and my
      // single drawn card is covered by the drawn-card-zone fly below.
      if (flies.some(f => f.playerId !== joined?.playerId)) sfx('draw', muted);
      // Stage the seat counts: each spawned fly holds one count back
      // until it lands (DrawFly onLand), so the badge ticks 1-by-1.
      // One broadcast can carry a whole stacked debt (+2/+4/+6…): the
      // same mechanism stages it, since delta is the whole debt.
      setDrawPending(prev => {
        const next = { ...prev };
        for (const fl of flies) if (fl.playerId) next[fl.playerId] = (next[fl.playerId] ?? 0) + 1;
        return next;
      });
      for (const fl of flies) setTimeout(() => removeDrawFly(fl.id, fl.playerId), fl.delay + 650);
    }
    prevCountsRef.current = new Map(pub.players.map(p => [p.id, p.handCount]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // My drawn card flies from the deck onto the table (v58): the big
  // drawn card appears on the table, so the flight lands on its spot.
  useEffect(() => {
    const id = priv?.drawnCardId ?? null;
    if (!id || id === prevDrawnRef.current) { if (!id) prevDrawnRef.current = null; return; }
    prevDrawnRef.current = id;
    const t = setTimeout(() => {
      const deckEl = document.querySelector('[data-testid="draw-pile"]');
      const zoneEl = document.querySelector('[data-testid="drawn-card-zone"]');
      const deckR = deckEl?.getBoundingClientRect();
      const zoneR = zoneEl?.getBoundingClientRect();
      if (!deckR || !zoneR) return;
      const fl = {
        id: `drawn-${id}`,
        from: { x: deckR.x, y: deckR.y, w: deckR.width, h: deckR.height },
        to: { x: zoneR.x + zoneR.width / 2 - 31, y: zoneR.y + zoneR.height / 2 - 45, w: 62, h: 90 },
        delay: 0,
      };
      setDrawFlies(f => [...f, fl]);
      setTimeout(() => removeDrawFly(fl.id), 650);
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priv?.drawnCardId]);

  /* ---------- shared bits ---------- */
  const tone = phase === 'results' || phase === 'playing' ? 'navy' : 'cream';
  // sweep-a v58.1: at 10p the results list ran 99px over on laptop and
  // 271px on phone — dense rows/title only when >6 players, so smaller
  // games keep the design spacing.
  const denseResults = (pub?.players.length ?? 0) > 6;
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  // Resolved +4 challenge / UNO catch feedback (M5): the engine stamps
  // lastEvent with a seq; show it as a banner for a few seconds, then
  // hide it. A repeated outcome bumps the seq, so it re-shows.
  const [eventBanner, setEventBanner] = useState<{ text: string; tone: 'win' | 'lose'; key: number } | null>(null);
  useEffect(() => {
    const ev = pub?.lastEvent;
    if (!ev) return;
    // Redesign 2026-12-02: challenge banners are written from the
    // viewer's seat (the old lose text said "bạn rút 6 lá" to everyone,
    // including players who never challenged).
    const meId = joined?.playerId;
    const text = ev.kind === 'caughtUno' ? d.caughtUno(playerName(ev.target))
      : ev.kind === 'challengeWin'
        ? (ev.by === meId ? d.challengeWinBy(playerName(ev.target)) : ev.target === meId ? d.challengeWinTarget(playerName(ev.by)) : d.challengeWinOther(playerName(ev.by), playerName(ev.target)))
        : (ev.by === meId ? d.challengeLoseBy : d.challengeLoseOther(playerName(ev.by)));
    const tone = ev.kind === 'challengeWin'
      ? (ev.target === meId ? 'lose' : 'win')
      : ev.kind === 'challengeLose'
        ? (ev.by === meId ? 'lose' : 'win')
        : 'lose';
    setEventBanner({ text, tone, key: ev.seq });
    // v60: caught forgetting UNO = a small shake on the penalised
    // player's seat (my own hand if it was me) + error cue + tap buzz.
    if (ev.kind === 'caughtUno' && ev.target) {
      const el = ev.target === joined?.playerId
        ? fanRef.current
        : document.querySelector(`[data-player-id="${ev.target}"]`);
      shake(el, 'small');
      sfx('error', muted);
      haptic('tap', muted);
    }
    const t = setTimeout(() => setEventBanner(null), 6000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.lastEvent?.seq]);
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const turnPlayer = pub?.players.find(p => p.id === pub?.turn);
  // Who receives the turn after the current holder — the same walk
  // advanceTurn/nextPlayer do in logic.ts: from the turn seat, step by
  // direction over the players array, skipping disconnected seats.
  // During a pending +2/+4 the turn already sits on the decider, so
  // this is who plays once they resolve. Hidden at 2 players when the
  // next seat is me (the badge would only restate the obvious).
  const nextId = (() => {
    if (!pub || pub.phase !== 'playing' || !pub.turn) return null;
    const seat = pub.players.findIndex(p => p.id === pub.turn);
    if (seat < 0 || pub.players.length < 2) return null;
    let cur = seat;
    for (let i = 0; i < pub.players.length; i++) {
      cur = (cur + pub.direction + pub.players.length) % pub.players.length;
      if (pub.players[cur].connected) break;
    }
    const id = pub.players[cur].id;
    if (id === pub.turn) return null;
    if (pub.players.length === 2 && id === joined?.playerId) return null;
    return id;
  })();
  const unoPendingPlayer = pub?.players.find(p => p.id === pub?.unoPending);
  const draw4Player = pub?.players.find(p => p.id === pub?.pendingDraw4?.from);
  const colorLabel = (c: Color) => COLOR_LABEL[c];
  const drawnCard = priv?.myHand.find(c => c.id === priv?.drawnCardId);
  const drawnIsPlayable = drawnCard ? canPlay(drawnCard) : false;
  /** Short label for the fan detail bar, e.g. "7 đỏ", "+2 đỏ", "Cấm xanh". */
  const unoLabel = (c: Card) => {
    if (c.color === 'wild') return c.kind === 'wild4' ? '+4' : (lang === 'vi' ? 'Đổi màu' : 'Wild');
    const col = colorLabel(c.color);
    if (c.kind === 'number') return `${c.value} ${col}`;
    if (c.kind === 'draw2') return `+2 ${col}`;
    if (c.kind === 'skip') return lang === 'vi' ? `Cấm ${col}` : `Skip ${col}`;
    return lang === 'vi' ? `Đảo ${col}` : `Reverse ${col}`;
  };
  const myHand = priv?.myHand ?? [];
  // While the drawn card lies big on the table it is NOT in the fan —
  // "Giữ lại" flies it back into the hand.
  const handCards = (priv?.drawnCardId && myTurn) ? myHand.filter(c => c.id !== priv.drawnCardId) : myHand;
  const anyPlayable = myHand.some(canPlay);
  const fan = fanLayout(handCards.length, 76, fanW, null, 4, 1.6, 110);
  // Redesign 2026-12-02: at short viewports the fan's 36px top space
  // (lift room) shrinks to 16px — the playable lift is 12px, so cards
  // stay big and clear while the frame gives back 20px.
  const fanTop = shortH ? 12 : 36;
  const fanH = fanFrameH(handCards.length, 110, 1.6) - (36 - fanTop);
  // anyPlayable drives the visual hierarchy: playable cards get the thick
  // amber ring + lift, and the deck only glows when nothing is playable.

  const shareText = () => {
    const lines = [`${d.title} — ${playerName(pub?.winner)} ${d.winner}`];
    if (pub) lines.push(`+${pub.roundPoints} ${d.points}`);
    if (myRecord.w + myRecord.l > 0) lines.push(d.recordLine(myRecord.w, myRecord.l, myRecord.points));
    return lines.join('\n');
  };
  const doShare = async () => {
    try { await navigator.clipboard.writeText(shareText()); setShareCopied(true); setTimeout(() => setShareCopied(false), 2000); } catch { /* ignore */ }
  };

  const chatAside = pub && phase === 'playing' && (
    <aside className="hidden lg:flex flex-col min-h-0">
      {/* v58.1: card-cream sets no text colour — the navy page's pale
          text was inherited, so "Chat" was cream-on-cream. MN already
          sets text-[#2B2016] on its card; Uno was the only one missing it. */}
      <div className="card-cream p-3 flex flex-col flex-1 min-h-0 text-[#2B2016]">
        <div className="disp font-extrabold text-lg mb-2">{d.chatTitle}</div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={UNO_REACTIONS} />
      </div>
    </aside>
  );
  // Redesign 2026-12-02: the phone chat entry is ALWAYS rendered (the
  // old preview bar only appeared once a message existed, so nobody
  // could send the first message on a phone — same bug class the
  // Wavelength redesign fixed). With messages it previews the latest;
  // empty, it is just the chat entry with its icon.
  const openChat = () => { setSeenChat(pub?.chat.length ?? 0); setChatSheet(true); };
  const chatBar = pub && (
    <button data-testid="chat-bar" className={`lg:hidden w-full text-left bg-[#FFFBef] hard-sm rounded-2xl px-3 ${shortH ? 'py-1.5' : 'py-2'} mt-2 flex items-center gap-2 text-[#2B2016]`} onClick={openChat}>
      <span className="flex-none"><ChatIcon size={17} /></span>
      {lastChat ? (<>
        <span className="font-bold text-sm text-[#5C4B33] shrink-0">{lastChat.fromName}: </span>
        <span className="font-bold text-sm truncate flex-1 min-w-0">{chatPreview(d, lastChat.text, UNO_REACTIONS)}</span>
      </>) : <span className="font-bold text-sm flex-1">{d.chatTitle}</span>}
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing ---------- */
  if (!joined) {
    // Redesign 2026-12-02: invite links (?room=CODE, incl. the hub's
    // room-code box) get the shared InviteJoinPanel; the top icon row
    // floats above it (navy hero on phone, cream form side on laptop).
    if (inviteMode) {
      const landChip = 'rounded-full min-h-[44px] px-3 py-2.5 flex items-center justify-center push bg-[#221D45] border-2 border-[#3A3366] text-[#FFF3CF] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
      return (
        <div className="relative">
          <div className="absolute inset-x-0 top-0 z-20 px-3 pt-3 flex items-center gap-2">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#221D45] border-2 border-[#3A3366] rounded-full px-3 py-2.5 push whitespace-nowrap" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button className={`${landChip} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => setShowHelp(true)}>{d.how}</button>
            <button aria-label={muted ? d.soundOn : d.soundOff} title={muted ? d.soundOn : d.soundOff} className={landChip} onClick={toggleMuted}><IcoSpeaker muted={muted} size={19} /></button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#3A3366] lg:border-[#2B2016] text-sm font-black">
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#221D45] text-[#B9BCE0] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#221D45] text-[#B9BCE0] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <InviteJoinPanel
            eyebrow={d.invitedEyebrow} title={d.title} sub={d.invitedSub} code={inviteCode}
            nameLabel={d.nameLabel} namePlaceholder={d.namePlaceholder} nameHint={d.nameHint} errorText={d.nameRequired}
            joinLabel={d.joinRoomCode} createLabel={d.orCreateNew}
            name={name} onName={n => { setName(n); sessionStorage.setItem('ct_name', n); }}
            onJoin={n => { setError(''); getNet().joinRoom(inviteCode, n); }}
            onCreate={() => setForceCreate(true)}
            heroBg="#15122B"
            footer={<>
              {status && <p className="text-center font-bold text-[#2B2016] mt-3">{status} <button className="text-red-500 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
              {error && <><p className="text-center font-bold text-red-600 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
            </>}
          />
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      );
    }
    return (
      <div className="min-h-dvh bg-[#15122B] text-[#2B2016]">
        <div className="max-w-md lg:max-w-5xl mx-auto flex flex-col min-h-dvh w-full">
          <div className="flex items-center gap-2 px-3 pt-3">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#221D45] border-2 border-[#3A3366] rounded-full px-3 py-2.5 push whitespace-nowrap" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#221D45] border-2 border-[#3A3366] rounded-full px-3 py-2.5 push whitespace-nowrap" onClick={() => setShowHelp(true)}>{d.how}</button>
            <button aria-label={muted ? d.soundOn : d.soundOff} title={muted ? d.soundOn : d.soundOff} className="w-11 h-11 push rounded-full bg-[#221D45] border-2 border-[#3A3366] text-[#FFF3CF] flex items-center justify-center" onClick={toggleMuted}><IcoSpeaker muted={muted} size={19} /></button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#3A3366] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#221D45] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#221D45] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-stretch lg:px-6 flex-1">
            {/* v60: the left column's text block is vertically centred
                in the space ABOVE the fan — the fan itself keeps its
                bottom-anchored bleed (Hải Anh decides on the bleed). */}
            <div className="overflow-x-hidden lg:flex lg:flex-col lg:overflow-hidden">
          <div className={`text-center px-4 ${shortH ? 'pt-3' : 'pt-6'} lg:flex-1 lg:flex lg:flex-col lg:justify-center lg:pt-0`}>
            <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
            <h1 className={`disp text-[#FFF3CF] font-extrabold ${shortH ? 'text-4xl' : 'text-5xl'} leading-none mt-2`}>{d.title}</h1>
            <p className="text-[#B9BCE0] font-bold mt-2 leading-snug">{d.subtitle}</p>
          </div>
          <div className={`flex justify-center lg:justify-start lg:pl-4 items-end ${shortH ? 'mt-3' : 'mt-5'} lg:mt-auto -space-x-3 lg:-space-x-1 lg:-mb-4`}>
            {/* v60 (hub step): the landing fan deals in staggered — the
                in-game hand already did (anim-deal-in + stagger), the
                landing fan did not. Inner wrapper: the outer span
                carries the fan rotation, anim-deal-in would flatten it.
                Redesign 2026-12-02: at short viewports the fan drops to
                lg cards so the landing fits 312×675. */}
            <span className="rotate-[-18deg] translate-y-2"><span className="anim-deal-in block" style={{ animationDelay: stagger(0) }}><UnoCardFace card={{ id: 'fan-b5', color: 'blue', kind: 'number', value: 5 }} size={shortH ? 'lg' : 'xl'} /></span></span>
            <span className="rotate-[-9deg] translate-y-1"><span className="anim-deal-in block" style={{ animationDelay: stagger(1) }}><UnoCardFace card={{ id: 'fan-g9', color: 'green', kind: 'number', value: 9 }} size={shortH ? 'lg' : 'xl'} /></span></span>
            <span className="z-10 -translate-y-1"><span className="anim-deal-in block" style={{ animationDelay: stagger(2) }}><UnoCardFace card={{ id: 'fan-r7', color: 'red', kind: 'number', value: 7 }} size={shortH ? 'lg' : 'xl'} /></span></span>
            <span className="rotate-[9deg] translate-y-1"><span className="anim-deal-in block" style={{ animationDelay: stagger(3) }}><UnoCardFace card={{ id: 'fan-y2', color: 'yellow', kind: 'draw2' }} size={shortH ? 'lg' : 'xl'} /></span></span>
            <span className="rotate-[18deg] translate-y-2"><span className="anim-deal-in block" style={{ animationDelay: stagger(4) }}><UnoCardFace card={{ id: 'fan-w4', color: 'wild', kind: 'wild4' }} size={shortH ? 'lg' : 'xl'} /></span></span>
          </div>
            </div>
          <div className={`bg-[#FFF3CF] rounded-t-[28px] lg:rounded-[28px] px-4 ${shortH ? 'pt-2.5 pb-3 mt-3' : 'pt-4 pb-6 mt-5'} lg:mt-0 flex-1 lg:flex-none`}>
            {/* Design desktop: the form panel carries its own heading. */}
            <h2 className="disp hidden lg:block font-extrabold text-3xl mb-3">{d.landTitle}</h2>
            <label className="disp font-extrabold text-sm uppercase tracking-wide">{d.name}</label>
            <input className="inp w-full px-4 py-3 font-bold mt-1" placeholder="VD: An"
              value={name} maxLength={NAME_MAX} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
            {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3 flex items-center justify-center gap-2`} disabled={!name.trim() || !!status}
              onClick={() => { setError(''); getNet().createRoom(name.trim()); }}><PlusIcon size={18} /> {d.create}</button>)}
            {!name.trim() && <p className="text-center font-bold text-[#8A7B63] text-sm mt-2">{d.nameFirst}</p>}
            {!joinMode && (<div className={`flex items-center gap-3 ${shortH ? 'mt-3 mb-2' : 'mt-4 mb-3'}`}>
              <span className="flex-1 border-t-2 border-[#E5DCC0]" />
              <span className="disp font-extrabold text-xs text-[#8A7B63] tracking-wide">{d.orJoinFriend}</span>
              <span className="flex-1 border-t-2 border-[#E5DCC0]" />
            </div>)}
            <div className="flex gap-2">
              <input className="inp flex-1 min-w-0 px-4 py-3 font-bold uppercase tracking-[0.3em]" placeholder={d.codePh}
                value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
              <button className={`${BTN} ${joinMode ? 'btn-amber' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
            </div>
            {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#8A7B63] underline inline-flex items-center gap-1" onClick={() => setForceCreate(true)}><PlusIcon size={13} /> {d.create}</button></p>)}
            {status && <p className="text-center font-bold mt-3">{status} <button className="text-red-500 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
            {error && <><p className="text-center font-bold text-red-600 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
            {!status && !error && <><p className={`text-center text-[#8A7B63] font-bold ${shortH ? 'text-xs mt-2' : 'text-sm mt-4'} lg:hidden`}>{d.landingFoot}</p><p className="hidden lg:block text-center text-[#8A7B63] font-bold text-sm mt-4">{d.landingFootLaptop}</p></>}
            {/* Redesign 2026-12-02: the duplicate "Cách chơi" underline
                link is gone — the top-row button already opens the guide. */}
          </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-dvh ${tone === 'navy' ? 'bg-[#15122B] text-[#FFF3CF]' : 'bg-[#FFF3CF] text-[#2B2016]'} transition-colors duration-1000`}>
      <div className={`max-w-3xl lg:max-w-6xl mx-auto px-3 ${shortH ? 'py-2' : 'py-4'}`}>
        {/* Redesign 2026-12-02: the back-to-hub link shares the TopBar
            row (it used to cost its own ~28px row above the table). At
            short viewports the row cannot hold back + logo + voice +
            sound + help + lang in 312px, so the logo hides and the back
            button moves to the table/results corner instead. */}
        <div className="flex items-start gap-2">
          {phase !== 'lobby' && !shortH && <button aria-label={d.backToHub} title={d.backToHub} className={`disp flex-none font-extrabold text-sm rounded-xl px-2.5 py-2 push ${tone === 'navy' ? 'bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF]' : 'bg-[#FFFBef] hard-xs text-[#2B2016]'}`} onClick={() => { location.href = location.pathname; }}>‹</button>}
          <div className="flex-1 min-w-0">
            <TopBar logo={shortH ? undefined : <CardLogoIcon size={26} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
          </div>
        </div>
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div>
            <div className="flex items-center gap-3 mb-1.5">
              <button aria-label={d.backToHub} title={d.backToHub} className="w-11 h-11 flex-none rounded-2xl bg-[#FFFBef] hard-xs push font-extrabold text-xl text-[#2B2016]" onClick={() => { location.href = location.pathname; }}>‹</button>
              <h2 className="disp font-extrabold text-lg leading-none min-w-0">{d.title} · {d.lobby}</h2>
            </div>
            <div className="card-cream px-3 py-1.5 flex items-center gap-3">
              <div className="min-w-0">
                <div className="disp text-[#8A7B63] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                <div className="flex gap-1.5 mt-0.5" data-testid="room-code">
                  {pub!.roomCode.split('').map((c, i) => (
                    <span key={i} className="w-6 h-7 sm:w-7 sm:h-8 rounded-lg bg-white border-2 border-[#2B2016] text-[#2B2016] font-extrabold text-base flex items-center justify-center">{c}</span>
                  ))}
                </div>
              </div>
              <span className="flex-1" />
              <button className="disp flex-none px-3 py-1.5 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] border-2 border-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(pub!.roomCode); setCodeCopied(true); setTimeout(() => setCodeCopied(false), 1500); } catch { /* ignore */ } }}>{codeCopied ? d.copied : d.copyCode}</button>
            </div>
            {/* Lobby fit (M4): players + rules sit side-by-side on laptop so
                the lobby fits one viewport; on phone both cards are
                compacted (smaller avatars/tiles, tighter padding). The
                rule toggles stay — everything else shrinks. */}
            <div className="mt-2 md:grid md:grid-cols-2 md:gap-3 md:items-start">
            <div className="card-cream p-2">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="disp font-extrabold text-base">{d.players}</h3>
                <span className="font-bold text-[#8A7B63] text-sm">{connected}/{MAX_PLAYERS}</span>
              </div>
              <div className="grid grid-cols-5 gap-1 my-1.5">
                {pub!.players.map(p => (
                  <div key={p.id} data-testid="lobby-player" className={`relative rounded-2xl p-1 text-center hard-xs ${p.id === joined.playerId ? 'bg-amber-200 ring-4 ring-amber-400' : 'bg-white'}`}>
                    {/* Redesign 2026-12-02: host = crown badge, bot = corner
                        pill on the avatar (bot tiles drop the "Bot " name
                        prefix — the pill already says it, and the short
                        name fits the narrow zoom tile). */}
                    {p.isHost && <span className="absolute -top-1.5 -left-1.5 z-10" aria-hidden><CrownIcon size={17} /></span>}
                    <span className="relative mx-auto block w-fit">
                      <PlayerAvatar avatarId={p.avatar} size={shortH ? 28 : 32} fallback={<MouseAvatar seed={p.id} size={shortH ? 28 : 32} state="awake" />} />
                      {(p as any).isBot && <span className="absolute -bottom-1.5 -right-2 text-[8px] font-extrabold bg-[#221D45] text-[#F5B02E] rounded-full px-1 py-px leading-tight">{d.botTag}</span>}
                    </span>
                    <span className="block font-bold truncate text-xs text-[#2B2016] leading-tight mt-0.5">{(p as any).isBot ? p.name.replace(/^Bot /, '') : p.name}{p.id === joined.playerId ? <span className="text-amber-700"> ({d.you})</span> : ''}</span>
                    {!p.connected && <span className="block text-red-500 text-[10px] font-bold leading-tight">{d.offline}</span>}
                    {joined.isHost && p.id !== joined.playerId && (
                      <span role="button" aria-label={(p as any).isBot ? d.removeBot : d.kick} title={(p as any).isBot ? d.removeBot : d.kick}
                        onClick={() => { if ((p as any).isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-100 text-red-600 flex items-center justify-center cursor-pointer hover:bg-red-200"><IcoClose size={10} /></span>)}
                  </div>
                ))}
                {Array.from({ length: Math.max(0, MAX_PLAYERS - pub!.players.length) }).map((_, i) => (
                  <div key={'empty-' + i} className={`rounded-2xl border-2 border-dashed border-[#C9BFA5] ${shortH ? 'min-h-[46px]' : 'min-h-[54px]'}`} aria-hidden />
                ))}
              </div>
              {joined.isHost && <p className="font-bold text-[#8A7B63] text-xs hidden lg:block">{d.kickHint}</p>}
              {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                <div className="mt-1">
                  <button data-testid="add-bot" className={`${BTN} btn-dark w-full !py-2`} onClick={() => getNet().nightAction('addBot')}>{d.addBot}</button>
                </div>
              )}
            </div>
            {/* House rules (design "Luật chơi") — host only, live in the lobby */}
            <div className={`mt-2 md:mt-0 card-cream ${shortH ? 'p-1.5' : 'p-2'}`}>
              <h3 className="disp font-extrabold text-base">{d.rulesTitle}</h3>
              <div className={`mt-1 ${shortH ? 'space-y-0.5' : 'space-y-1'}`}>
                {([
                  ['stacking', d.ruleStack, d.ruleStackSub],
                  ['mustCallUno', d.ruleMustUno, d.ruleMustUnoSub],
                  ['drawUntilPlayable', d.ruleDrawUntil, d.ruleDrawUntilSub],
                ] as const).map(([key, label, sub]) => (
                  <div key={key} className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="font-extrabold leading-tight">{label}</div>
                      <div className="font-bold text-[13px] text-[#8A7B63] leading-tight">{sub}</div>
                    </div>
                    <button
                      data-testid={`toggle-${key}`}
                      disabled={!joined.isHost}
                      aria-pressed={pub!.config[key]}
                      onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { [key]: !pub!.config[key] } }); }}
                      className="flex-none min-w-[44px] min-h-[40px] px-1 flex items-center justify-center disabled:opacity-70">
                      <span className={`w-12 h-7 rounded-full border-2 border-[#2B2016] relative transition-colors block ${pub!.config[key] ? 'bg-[#0E7C6B]' : 'bg-[#E4DFD2]'}`}>
                        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white border-2 border-[#2B2016] transition-all ${pub!.config[key] ? 'left-6' : 'left-0.5'}`} />
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
            </div>
            {joined.isHost ? (
              <>
                <button data-testid="start-game" className={`${BTN} btn-amber w-full mt-2 ${shortH ? '!py-1.5' : '!py-2'}`} disabled={connected < MIN_PLAYERS}
                  onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                {connected < MIN_PLAYERS && <p className="text-center font-bold text-red-600 text-sm mt-1.5">{d.need2}</p>}
              </>
            ) : (
              <p className={`text-center font-bold text-[#8A7B63] ${shortH ? 'mt-2' : 'mt-3'}`}>{d.waiting}</p>
            )}
            {/* Redesign 2026-12-02: chat entry shares the leave row, so
                the lobby gains a chat affordance (laptop had none) at
                zero extra height. */}
            <div className="flex gap-2 mt-1.5">
              <button data-testid="chat-bar" aria-label={d.chatTitle} title={d.chatTitle} className="relative flex-none w-[52px] rounded-2xl bg-[#FFFBef] hard-xs push flex items-center justify-center text-[#2B2016]" onClick={openChat}>
                <ChatIcon size={20} />
                {unreadChat > 0 && <span className="absolute -top-1.5 -right-1.5 bg-[#C23B32] text-white text-[10px] font-extrabold rounded-full min-w-5 h-5 px-1 flex items-center justify-center border-2 border-[#2B2016]">{unreadChat}</span>}
              </button>
              <button className={`${BTN} bg-[#FFFBef] text-[#C23B32] flex-1 ${shortH ? '!py-1.5' : '!py-2'}`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
            </div>
          </div>
        )}

        {(phase === 'playing' || (phase === 'results' && resultsHold)) && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div className="min-w-0">
              {/* Hotfix 30/11 (1): the one-card text banner is gone — the
                  pending player's chip already glows gold with a red "1"
                  badge, and the catch strip below names them. No words. */}
              {/* Resolved +4 challenge / UNO catch feedback (M5).
                  Redesign 2026-12-02: a fixed toast under the TopBar —
                  in flow it pushed the whole table down ~44px and
                  overflowed the 125%-zoom viewport whenever it showed. */}
              {eventBanner && (
                <div data-testid="event-banner" className={`fixed top-[70px] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-md rounded-2xl border-2 px-3 py-2 flex items-center gap-2 hard-xs ${eventBanner.tone === 'win' ? 'bg-[#DFF5E3] border-[#0E7C6B]' : 'bg-[#FBE3E0] border-[#C23B32]'}`}>
                  <span className="font-bold text-sm flex-1 text-[#2B2016]">{eventBanner.text}</span>
                  <button aria-label={d.dismiss} title={d.dismiss} className="flex-none text-[#8A7B63] px-1 flex items-center" onClick={() => setEventBanner(null)}><IcoClose size={15} /></button>
                </div>
              )}
              {/* opponents — cream cards, avatar above name, count badge.
                  Redesign 2026-12-02: fixed-width chips wrap to 2–3 rows
                  (the old overflow-x strip hid most opponents off-screen
                  at 10p on phone/zoom). Bot = corner pill on the avatar. */}
              <div className="flex flex-wrap justify-center gap-1.5">
                {others.map(p => (
                  <div key={p.id} data-testid="opponent-chip" data-player-id={p.id} data-turn={pub.turn === p.id ? '1' : '0'} className={`relative ${shortH ? 'w-[52px] pt-1.5' : 'w-[64px] sm:w-[76px] pt-2'} rounded-2xl border-2 border-[#2B2016] px-1 pb-1.5 text-center hard-xs ${skipSlam?.id === p.id ? 'anim-pile-shake' : ''} ${shownHandCount(p) === 1 ? 'anim-turn-glow' : ''} ${pub.turn === p.id ? 'bg-[#FFE08A] ring-4 ring-[#F5B02E]' : 'bg-[#FFFBEF]'}`}>
                    {skipSlam?.id === p.id && <span className="absolute -top-3 -right-2 z-20 anim-badge-pop" aria-hidden><ProhibitIcon size={30} /></span>}
                    {/* v60: the unified turn indicator — gold breathing dot
                        + nudging arrow on the turn player's chip. The
                        amber ring stays (verify-uno reads it), the dot is
                        the shared TurnDot every game now uses. */}
                    {pub.turn === p.id && <span className="absolute -top-3 -left-2 z-20"><TurnDot state="turn" size={28} /></span>}
                    {nextId === p.id && <span className="absolute -bottom-2 -right-2 z-20"><NextBadge direction={pub.direction} size={shortH ? 22 : 26} /></span>}
                    <span className={`absolute -top-2 -right-2 z-10 w-7 h-7 rounded-full border-2 border-[#2B2016] disp font-extrabold text-base flex items-center justify-center ${shownHandCount(p) === 1 ? 'bg-[#C23B32] text-white' : 'bg-[#F5B02E] text-[#2B2016]'}`}>{shownHandCount(p)}</span>
                    <span className="relative mx-auto block w-fit">
                      <PlayerAvatar avatarId={p.avatar} size={shortH ? 28 : 40} fallback={<MouseAvatar seed={p.id} size={shortH ? 28 : 40} state="awake" />} />
                      {(p as any).isBot && <span className="absolute -bottom-1.5 -right-2.5 text-[8px] font-extrabold bg-[#221D45] text-[#F5B02E] rounded-full px-1 py-px leading-tight">{d.botTag}</span>}
                      {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white rounded-full px-1 py-0.5 shadow flex items-center justify-center"><MicIcon size={11} /></span>}
                    </span>
                    <span className={`block font-extrabold ${shortH ? 'text-[11px]' : 'text-xs'} truncate text-[#2B2016] mt-0.5`}>{(p as any).isBot ? p.name.replace(/^Bot /, '') : p.name}{!p.connected ? ` (${d.offline})` : ''}</span>
                  </div>
                ))}
              </div>

              {/* table — fixed size: the +4 / colour panels live in the
                  slot BELOW, never inside, so the table never grows or
                  shrinks mid-game. Only the deck glows, never the table. */}
              <div className={`relative mt-2 rounded-[28px] border-[3px] border-[#2B2016] hard ${shortH ? 'p-3' : 'p-4'}`} style={{ background: '#15122B', minHeight: shortH ? 184 : 264 }}>
                {shortH && <button aria-label={d.backToHub} title={d.backToHub} className="disp absolute top-2 left-2 z-10 font-extrabold text-sm rounded-xl px-2.5 py-1.5 push bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF]" onClick={() => { location.href = location.pathname; }}>‹</button>}
                {/* Turn state is shown by effects, not words: the turn
                    player's chip glows, the clock counts down, the arrows
                    show colour + direction. No "Lượt của bạn!" line, no
                    timeout explanation, no +2/+4 flash badge. */}
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {phase === 'results' ? (
                    <span className="disp font-extrabold text-[#FFF3CF] text-lg animate-pulse">{playerName(pub.winner)} {d.winner}</span>
                  ) : (
                    <TimerPill endsAt={pub.turnEndsAt} dark />
                  )}
                  {pub.pendingDraw4 && pub.turn !== joined.playerId && (
                    // Event attribution only ("Bình đánh +4!") — the turn
                    // itself is carried by the TurnDot on the deciding
                    // player's chip, never by "Lượt của…" text (v58.1 rule).
                    <span className="disp font-extrabold text-sm bg-[#C23B32] text-white border-2 border-[#2B2016] rounded-full px-3 py-1 whitespace-nowrap">{d.draw4Title(draw4Player?.name ?? '')}</span>
                  )}
                </div>
                <div className="relative mt-3">
                <div className="flex items-start justify-center gap-4 sm:gap-8">
                  {/* The deck IS the draw control (tap it to draw) — the
                      separate "Bốc bài" button below the table is gone.
                      It glows STRONGLY only when I have NO playable card
                      (drawing is then the only move); while playable cards
                      exist the eye must go to them first, not the deck.
                      The count rides on the card back as a badge; a draw
                      debt rides as a red +N pill. No label under it. */}
                  <button data-testid="draw-pile" disabled={!canDraw || optDrew} onClick={doDraw} className={`relative text-center disabled:opacity-60 ${canDraw && !optDrew && !anyPlayable ? 'anim-turn-glow rounded-2xl' : ''}`} aria-label={d.draw} title={d.draw}>
                    <UnoCardBack size="lg" />
                    <span className="absolute -top-2 -right-2 z-10 min-w-7 h-7 px-1 rounded-full bg-[#F5B02E] border-2 border-[#2B2016] disp font-extrabold text-sm text-[#2B2016] flex items-center justify-center">{pub.deckCount}</span>
                    {pub.drawDebt > 0 && <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 z-10 min-w-8 h-6 px-1.5 rounded-full bg-[#C23B32] border-2 border-[#2B2016] disp font-extrabold text-xs text-white flex items-center justify-center">+{pub.drawDebt}</span>}
                  </button>
                  <div className="text-center">
                    {/* Redesign 2026-12-02: the current colour glows around
                        the discard pile (stronger after a Wild, when the
                        top card itself is black) — the design's "Màu hiện
                        tại" text line becomes light, not words. */}
                    {pub.topCard ? <span data-testid="discard-pile" className="inline-block rounded-xl" style={{ opacity: fly ? 0 : 1, boxShadow: pub.topCard.color === 'wild' ? `0 0 0 4px ${FLAT_COLORS[pub.currentColor]}, 0 0 26px ${FLAT_COLORS[pub.currentColor]}` : `0 0 0 3px ${FLAT_COLORS[pub.currentColor]}88, 0 0 14px ${FLAT_COLORS[pub.currentColor]}55` }}><UnoCardFace card={pub.topCard} size="lg" /></span> : <UnoCardBack size="lg" />}
                  </div>
                </div>
                {/* Direction arrows hug the deck/discard row at the table's
                    outer edges. Flow: forward = left side up, right side
                    down (clockwise — the turn moves right along the chip
                    row, matching players[idx + direction]); reverse = the
                    opposite. Colour = last played card.
                    The inner div spins (WAAPI) on Reverse; the outer div
                    only centres — a WAAPI transform must never fight the
                    Tailwind -translate-y-1/2 on the same element. */}
                <div data-testid="dir-arrows" data-direction={pub.direction} className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 z-10">
                  <div ref={arrowsRef} className="flex items-center justify-between">
                    <DirArrow side="left" flow={pub.direction === 1 ? 'up' : 'down'} color={FLAT_COLORS[pub.currentColor]} />
                    <DirArrow side="right" flow={pub.direction === 1 ? 'down' : 'up'} color={FLAT_COLORS[pub.currentColor]} />
                  </div>
                </div>
                </div>
                {/* Drawn card (v58): the card I just drew lies BIG on the
                    table, as if I were holding it. Tap it to play it;
                    "Giữ lại" flies it back to my hand. */}
                {drawnCard && myTurn && (
                  <div data-testid="drawn-card-zone" className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-[28px]" style={{ background: 'rgba(21,18,43,0.88)' }}>
                    <button data-testid="drawn-big-card" data-playable={drawnIsPlayable ? '1' : '0'} onClick={() => { if (drawnIsPlayable) doPlay(drawnCard); }}
                      className={`anim-card-fall push rounded-2xl ${drawnIsPlayable ? 'ring-[6px] ring-[#F5B02E] shadow-[0_0_26px_rgba(245,176,46,0.85)]' : ''}`} style={{ transform: `scale(${shortH ? 1.15 : 1.3})` }} aria-label={cardLabel(d, drawnCard)}>
                      <UnoCardFace card={drawnCard} size="lg" />
                    </button>
                    {/* Hotfix 30/11 (1): no hint line here any more — a
                        playable drawn card carries the same gold ring as a
                        playable hand card; an unplayable one has none. */}
                    <button data-testid="pass-btn" className={`${BTN} btn-dark !py-2`} onClick={keepDrawnCard}>{d.keepIt}</button>
                  </div>
                )}
                {/* +4 decision (redesign 2026-12-02): an overlay sheet on
                    the table, like the drawn-card zone — the old fixed
                    92px slot below the table wasted height on every turn
                    and still shifted when the panel outgrew it. */}
                {pub.pendingDraw4 && pub.turn === joined.playerId && (
                  <div data-testid="draw4-zone" className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-[28px] px-4" style={{ background: 'rgba(21,18,43,0.9)' }}>
                    <div className="disp font-extrabold text-2xl text-[#F5B02E] text-center">{d.draw4Title(draw4Player?.name ?? '')}</div>
                    <p className="font-bold text-sm text-[#B9BCE0] text-center max-w-xs">{d.draw4Prompt(pub.pendingDraw4.count)}</p>
                    <div className="flex gap-2 mt-1 w-full max-w-sm">
                      <button data-testid="take-4" className={`${BTN} btn-dark flex-1 !py-3`} onClick={doTakeDraw4}>{pub.pendingDraw4.count > 4 ? d.drawDebt(pub.pendingDraw4.count) : d.take4}</button>
                      <button data-testid="challenge-btn" className={`${BTN} btn-amber flex-1 !py-3`} onClick={doChallenge}>{d.challenge}</button>
                    </div>
                  </div>
                )}
              </div>

              {/* UNO bell only (the draw button is gone — tap the deck):
                  ring it BEFORE playing your 2nd-to-last card (2 cards,
                  your turn), or after reaching 1 card. Armed = green + ✓.
                  No "HÔ UNO!" text button — the bell stays.
                  Redesign 2026-12-02: bell + catch strip live in a
                  reserved slot of fixed height, so the hand fan never
                  jumps when the bell appears. */}
              <div className={`mt-2 flex items-center justify-center gap-2 ${pub.config.mustCallUno ? (shortH ? 'min-h-[60px]' : 'min-h-[84px]') : ''}`}>
                {(((myTurn && myHand.length === 2) || pub.unoPending === joined.playerId) && pub.config.mustCallUno) && (
                  <button data-testid="uno-bell" aria-label="UNO" title="UNO" onClick={doCallUno}
                    className={`relative flex-none ${shortH ? 'w-14 h-14' : 'w-16 h-16'} rounded-full border-[3px] border-[#2B2016] hard push flex items-center justify-center animate-pulse ${pub.unoPending === joined.playerId && pub.unoArmed !== joined.playerId ? 'anim-turn-glow' : ''} ${pub.unoArmed === joined.playerId ? 'bg-[#0E7C6B] text-white' : 'bg-[#F5B02E] text-[#2B2016]'}`}>
                    <BellIcon size={shortH ? 30 : 34} />
                    {pub.unoArmed === joined.playerId && <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-white border-2 border-[#2B2016] text-[#0E7C6B] flex items-center justify-center"><IcoCheck size={13} /></span>}
                  </button>
                )}
                {pub.unoPending && pub.unoPending !== joined.playerId && (
                  <div className="flex-1 min-w-0 bg-[#FBE3E0] border-2 border-[#C23B32] rounded-2xl px-3 py-2 flex items-center gap-2">
                    {/* Hotfix 30/11 (1): name + button only — the "bắt
                        ngay!" rule sentence is gone; the red "1" badge +
                        gold glow on their chip already says why. */}
                    <span className="font-bold text-sm flex-1 truncate text-[#7A1F18]">{unoPendingPlayer?.name ?? ''}</span>
                    <button data-testid="catch-uno-btn" className="disp px-4 py-2 rounded-xl font-extrabold hard push bg-[#C23B32] text-white text-sm" onClick={() => doCatchUno(pub.unoPending!)}>{d.catchUno}</button>
                  </div>
                )}
              </div>
              {/* Hotfix 30/11 (4): transient ✓ pop on a successful UNO
                  call — fixed to the bell's spot, so it survives the bell
                  unmounting on the late path. ~600ms, then gone. Under
                  reduced motion anim-badge-pop degrades to a fade. */}
              {unoPop && (
                <span data-testid="uno-success-pop" aria-hidden="true" className="pointer-events-none fixed z-50" style={{ left: unoPop.x, top: unoPop.y, transform: 'translate(-50%,-50%)' }}>
                  <span className="anim-badge-pop flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#2B2016] bg-[#0E7C6B] text-white" style={{ boxShadow: '0 3px 0 rgba(43,32,22,0.9), 0 8px 18px rgba(0,0,0,0.35)' }}><IcoCheck size={34} /></span>
                </span>
              )}

              {/* my hand — curved fan (D4, kept): cards overlap and rotate
               *  around a pivot below the hand. Unplayable cards stay FULL
               *  COLOUR — no grey, just no ring; on my turn they sit a
               *  touch flatter (opacity-85, never grayscale) so the
               *  playable cards — thicker gold ring, lifted higher, soft
               *  glow — read at a glance. Hotfix 30/11 (5): the whole fan
               *  breathes gold on EVERY turn of mine, not just at 1 card.
               *  v60 lift: hover lifts a card 12px; pressing it (the
               *  mobile "select", tap = play) lifts it 24px
               *  (active:-translate-y-6 on the button). Deal: each card
               *  staggers in (anim-deal-in + stagger 60ms/card, like
               *  Coup). */}
              <div className="mt-2 relative">
                {skipSlam?.id === joined?.playerId && <span className="absolute -top-2 left-1/2 -translate-x-1/2 z-20" aria-hidden><span className="block anim-badge-pop"><ProhibitIcon size={36} /></span></span>}
                {nextId === joined?.playerId && <span className="absolute -top-3 right-1 z-20"><NextBadge direction={pub.direction} size={shortH ? 22 : 26} /></span>}
                <div ref={fanRef} className={`relative ${myTurn ? 'anim-turn-glow rounded-2xl' : ''}`} style={{ height: fanH }}>
                  <div className="absolute inset-x-0 flex justify-center" style={{ top: fanTop }}>
                    {handCards.map((c, hi) => {
                      const playable = canPlay(c);
                      const hovered = hoverCardId === c.id && playable;
                      const L = fan[hi];
                      const ty = hovered ? -12 : L.ty;
                      const rot = hovered ? 0 : L.rot;
                      const sc = hovered ? 1.06 : 1;
                      // C4: a lifted card must never paint above an open
                      // modal (z-50) — cap the hover z at 40.
                      const z = hovered ? 40 : L.z;
                      return (
                        <span key={c.id} className="flex-none" style={{ marginLeft: L.ml, transform: `translateY(${ty}px) rotate(${rot}deg) scale(${sc})`, transformOrigin: '50% 130%', zIndex: z, position: 'relative', transition: 'transform .25s cubic-bezier(.2,.8,.2,1)' }}>
                        <button data-testid="hand-card" data-card-id={c.id} disabled={!playable || optPlayed === c.id}
                          onMouseEnter={() => setHoverCardId(c.id)} onMouseLeave={() => setHoverCardId(null)}
                          onClick={() => doPlay(c)} aria-label={cardLabel(d, c)}
                          className={`flex-none rounded-xl ${playable ? 'cursor-pointer active:-translate-y-6' : 'cursor-default'} ${playable && myTurn ? 'ring-[6px] ring-[#F5B02E] -translate-y-3 shadow-[0_0_26px_rgba(245,176,46,0.85)]' : ''} ${!playable && myTurn && optPlayed !== c.id ? 'opacity-85' : ''} ${optPlayed === c.id ? 'opacity-30 scale-90 pointer-events-none' : ''}`}>
                          {/* v60 deal-in: each card staggers in on mount
                              (deal = all 7 at once, 60ms apart). The
                              wrapper carries no layout transform, so the
                              animation can't flatten the fan geometry. */}
                          <span className="anim-deal-in block" style={{ animationDelay: stagger(hi) }}>
                            <UnoCardFace card={c} size="lg" />
                          </span>
                        </button>
                        </span>
                      );
                    })}
                    {handCards.length === 0 && <p className="font-bold text-[#B9BCE0] py-6">…</p>}
                  </div>
                </div>
              </div>
              {/* Card-fly overlay (v48): the played card, mid-flight. */}
              {fly && <FlyCard card={fly.card} from={fly.from} to={fly.to} onDone={() => setFly(null)} />}
              {/* Draw flies (v58): card backs flying deck → seat/hand. */}
              {drawFlies.map(fl => (
                <DrawFly key={fl.id} from={fl.from} to={fl.to} delay={fl.delay} onDone={() => removeDrawFly(fl.id, fl.playerId)} onLand={fl.playerId ? () => landDrawFly(fl.id, fl.playerId!) : undefined} />
              ))}
              {/* "Giữ lại" fly-back (v58): the drawn card returns to the hand. */}
              {keepFly && <FlyCard card={keepFly.card} from={keepFly.from} to={keepFly.to} onDone={() => setKeepFly(null)} />}
              {chatBar}
            </div>
            {chatAside}
          </div>
        )}

        {phase === 'results' && !resultsHold && pub && (
          <div className="relative max-w-md lg:max-w-3xl mx-auto text-center">
            <Confetti />
            {shortH && <button aria-label={d.backToHub} title={d.backToHub} className="disp absolute top-0 left-0 z-10 font-extrabold text-sm rounded-xl px-2.5 py-1.5 push bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF]" onClick={() => { location.href = location.pathname; }}>‹</button>}
            <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.results.toUpperCase()}</p>
            <h2 data-testid="results-title" className={`disp font-extrabold ${shortH ? 'text-2xl' : denseResults ? 'text-3xl' : 'text-4xl'} mt-2`}>{playerName(pub.winner)} {d.winner}</h2>
            <p className={`text-[#B9BCE0] font-bold mt-1 ${shortH ? 'hidden' : ''}`}>{d.winnerSubName(playerName(pub.winner))}</p>
            {pub.forfeitWinner && (
              <p data-testid="forfeit-banner" className="inline-block bg-[#F5B02E] text-[#2B2016] font-extrabold rounded-2xl px-4 py-2 mt-3 hard-xs">{d.forfeitWin(playerName(pub.forfeitWinner))}</p>
            )}
            <div className="lg:grid lg:grid-cols-[1fr_280px] lg:gap-4 lg:text-left">
              {/* sweep-a v58.1: 1-col rank rows still ran 106px over on phone
                  at 10p even after dense rows — above 6 players the phone
                  list becomes 2 columns (5 rows); laptop keeps 1 column. */}
              <div className={denseResults ? 'grid grid-cols-2 gap-1.5 mt-3 lg:block lg:space-y-1.5' : 'space-y-2 mt-4'}>
                {[...pub.players].sort((a, b) => a.handCount - b.handCount || a.handPoints - b.handPoints).map((p, i) => {
                  const isWinner = p.id === pub.winner;
                  const isMe = p.id === joined.playerId;
                  return (
                    <div key={p.id} className={`flex items-center ${denseResults ? 'gap-1.5' : 'gap-2.5'} rounded-2xl border-2 border-[#2B2016] hard-xs ${denseResults ? (shortH ? 'px-2 py-0.5' : 'px-2 py-1') : 'px-3 py-2'} text-left ${isWinner ? 'bg-[#FFE08A]' : 'bg-[#FFFBEF]'} ${isMe && !isWinner ? 'ring-[3px] ring-amber-400' : ''}`}>
                      <span className={`disp font-extrabold ${denseResults ? 'text-base' : 'text-xl'} w-5 flex-none text-center text-[#2B2016]`}>{i + 1}</span>
                      {/* Redesign 2026-12-02: the winner's trophy rides on
                          the avatar corner — inline it starved the name
                          in the narrow 2-column dense rows. */}
                      <span className="relative flex-none">
                        <PlayerAvatar avatarId={p.avatar} size={denseResults ? 24 : 36} fallback={<MouseAvatar seed={p.id} size={denseResults ? 24 : 36} state="awake" />} />
                        {isWinner && <span className="absolute -top-1.5 -right-1.5 w-[18px] h-[18px] rounded-full bg-[#F5B02E] border-2 border-[#2B2016] text-[#2B2016] flex items-center justify-center"><IcoTrophy size={10} /></span>}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className={`block font-extrabold truncate text-[#2B2016] ${denseResults ? 'text-sm' : ''}`}>{(p as any).isBot ? p.name.replace(/^Bot /, '') : p.name}{isMe && !denseResults ? ` (${d.you})` : ''}</span>
                        {isWinner
                          ? (!denseResults && <span className="block font-bold text-xs text-[#8A7B63]">{d.outOfCards}</span>)
                          : denseResults
                            ? <span className="block font-bold text-[11px] truncate text-[#8A7B63]">{d.remainingCompact(p.handCount, p.handPoints)}</span>
                            : <span className="block font-bold text-xs text-[#8A7B63]">{d.remainingCards(p.handCount)} · <RollingNumber value={p.handPoints} ms={450} format={n => d.pointsOnly(n)} /></span>}
                      </span>
                      {/* v60: the winner's points roll up (RollingNumber,
                          450ms) instead of sitting as static text. */}
                      {isWinner && <span className={`disp font-extrabold ${denseResults ? 'text-sm' : 'text-xl'} flex-none text-[#2B2016]`}><RollingNumber value={pub.roundPoints} ms={450} format={n => `+${n}`} /></span>}
                    </div>
                  );
                })}
              </div>
              <div>
                <div className={`card-cream !rounded-[28px] ${shortH ? 'p-2.5 mt-2' : denseResults ? 'p-3 mt-3' : 'p-4 mt-4'} lg:mt-4 text-left text-[#2B2016]`}>
                  <div className={`disp font-extrabold ${denseResults ? 'text-base' : 'text-lg'}`}>{d.standings}</div>
                  <div className={`mt-2 ${shortH ? 'space-y-0.5' : denseResults ? 'space-y-1' : 'space-y-1.5'}`}>
                    {[...pub.players].filter(p => p.wins > 0).sort((a, b) => b.wins - a.wins || b.points - a.points).map(p => (
                      <div key={p.id} className="flex items-center justify-between font-bold">
                        <span className="truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        <span>{p.wins}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className={`flex gap-2 ${denseResults ? 'mt-3' : 'mt-4'}`}>
                  <button className={`${BTN} flex-1 bg-[#FFFBEF] text-[#2B2016] border-2 border-[#2B2016] whitespace-nowrap`} onClick={doShare}>{shareCopied ? d.copied : d.shareResults}</button>
                </div>
                {joined.isHost ? (
                  <div className="flex gap-2 mt-2">
                    <button className={`${BTN} flex-1 border-2 text-[#2B2016] whitespace-nowrap`} style={{ background: '#F5B02E', borderColor: '#0B0918' }} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#FFFBEF] text-[#2B2016] flex-1 whitespace-nowrap`} onClick={() => getNet().playAgain()}>{d.backLobby}</button>
                  </div>
                ) : (
                  <p className={`text-center font-bold text-[#B9BCE0] ${denseResults ? 'mt-3' : 'mt-4'}`}>{d.waiting}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* color picker (wild / wild4 in hand): full-screen navy overlay
            with a pie wheel — see ColorPickerOverlay. The first-card wild
            pick uses the same overlay. */}
        {wildPick && (
          <ColorPickerOverlay
            title={d.colorTitle} sub={d.colorSub}
            onPick={(c) => doPlay(wildPick, c)} />
        )}
        {pub?.colorPickPending === joined?.playerId && !wildPick && (
          <ColorPickerOverlay
            title={d.colorPickFirstTitle} sub={d.colorPickFirstSub}
            testId="color-pick-first"
            onPick={(c) => doPickColor(c)} />
        )}
        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={UNO_REACTIONS} />
      </div>
    </div>
  );
}
