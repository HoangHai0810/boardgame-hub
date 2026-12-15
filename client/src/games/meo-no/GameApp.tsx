import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { flyTo, shake, haptic, stagger, TurnDot, RollingNumber } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, IcoCheck, IcoClose, InviteJoinPanel, NAME_MAX } from '../../platform/ui';
import { CatAvatar } from '../../platform/avatars';
import { MeoCard, PlayerAvatar, fanLayout, fanFrameH } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS, NOPE_MS } from '../../../../games/meo-no/logic';
import type { Card, Kind } from '../../../../games/meo-no/logic';

const SESSION_KEY = 'ct_guest_session:meo-no';
const MEO_REACTIONS = ['💣', '😱', '🙏', '🤔', '👍', '🐱', '🔥', '😹'];
// v60: reactions + quick-chat are text the USER sends (like typing an
// emoji in chat) — kept as-is. Every other emoji in this file is UI
// decoration and is replaced by an SVG below or dropped outright.

const AVATAR_BG = ['bg-rose-100', 'bg-sky-100', 'bg-lime-100', 'bg-violet-100', 'bg-amber-100', 'bg-teal-100', 'bg-pink-100', 'bg-indigo-100'];
const avatarBg = (id: string) => AVATAR_BG[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_BG.length];
// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second (A3).
function TimerPill({ endsAt, dark = false, muted = false }: { endsAt: number | null | undefined; dark?: boolean; muted?: boolean }) {
  const [secs, setSecs] = useState<number | null>(() => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null));
  useEffect(() => {
    if (!endsAt) { setSecs(null); return; }
    const tick = () => setSecs(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  // v60: tick once per second in the last 5s of the turn.
  const prevSecs = useRef<number | null>(null);
  useEffect(() => {
    if (secs !== null && secs <= 5 && secs > 0 && prevSecs.current !== secs) sfx('tick', muted);
    prevSecs.current = secs;
  }, [secs, muted]);
  if (secs === null || secs === undefined) return null;
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base ${dark ? 'bg-[#23233F] border-2 border-[#3D3D63] text-[#F5B02E]' : 'bg-[#FFFBef] hard-xs text-[#2B2016]'}`}><IconClock size={16} /> {label}</span>;
}
const secsLeft = (endsAt: number | null, now: number) => endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : null;

/** Tiny inline SVGs replacing the UI emoji (v60, effects-over-words):
 *  clock (turn timer), chat bubble, speaker, and the explosion burst. */
function IconClock({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></svg>
  );
}
function IconChat({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H4l2.3-2.9A8 8 0 1 1 21 12Z" /></svg>
  );
}
function IconSpeaker({ muted, size = 20 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" />{muted && <path d="M16 9l5 6M21 9l-5 6" stroke="#F87171" />}</svg>
  );
}
/** Spiky explosion burst for the boom overlay (SVG, not an emoji). */
function BurstIcon({ size = 96 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 2 60 26 84 12 74 36 98 40 78 52 96 66 70 68 76 92 56 78 50 100 44 78 24 92 30 68 4 66 22 52 2 40 26 36 16 12 40 26Z" fill="#F5B02E" stroke="#C23B32" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="50" cy="52" r="14" fill="#C23B32" />
      <circle cx="50" cy="52" r="7" fill="#FFF3CF" />
    </svg>
  );
}
/** Play triangle / plus / chevron as SVG (redesign 2026-12-02: the last
 *  text glyphs ▶ + ‹ become icons, like Saboteur's Plus). */
function IcoPlay({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5Z" /></svg>;
}
function IcoPlus({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>;
}
function IcoChevronLeft({ size = 20 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14.5 5 7.5 12l7 7" /></svg>;
}
/** Live viewport size — card-size choices (landing fan, peek, favor-give,
 *  fan density) depend on it; spacing compression uses the
 *  [@media(max-height:700px)] variants instead. */
function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

/** Minimum visible strip of each fan card (M9): fanLayout's step shrinks
 *  with hand size, so a big hand's cards overlap down to ~7px strips no
 *  tap can hit. Flatten the fan's rotation until the step reaches
 *  MIN_STRIP; when even a flat md fan can't (12+ cards on a phone), drop
 *  to sm cards and flatten those. The returned size/cardH drive MeoCard
 *  + fanFrameH so the frame still fits the cards. */
const MIN_STRIP = 28;
function fanForHand(n: number, availW: number, selIdx: number | null, short = false) {
  // Redesign 2026-12-02: at short heights (125% zoom, 675px) the md fan
  // (170px tall) pushed the action buttons off-screen — prefer sm cards
  // there (proportionally as big at 312px wide as md is at 390px).
  const sizes = short
    ? [{ W: 72, cardH: 128, size: 'sm' as const }, { W: 100, cardH: 170, size: 'md' as const }]
    : [{ W: 100, cardH: 170, size: 'md' as const }, { W: 72, cardH: 128, size: 'sm' as const }];
  for (const s of sizes) {
    // v58.1: the fan was too steep (per 3.4 → outer cards ±10°) and names
    // were cut mid-word by the neighbour. Cap the tilt so cards stay
    // near-upright and readable; the strip width still guards tap size.
    for (const per of [1.6, 1.0, 0.6, 0]) {
      const f = fanLayout(n, s.W, availW, selIdx, per, 1.2, s.cardH);
      const step = n <= 1 ? Infinity : f[1].ml + s.W;
      if (step >= MIN_STRIP || per === 0) {
        if (step >= MIN_STRIP || s.size === 'sm') return { fan: f, size: s.size, cardH: s.cardH };
        break; // md exhausted even flat — try sm
      }
    }
  }
  return { fan: fanLayout(n, 72, availW, selIdx, 0, 1.2, 128), size: 'sm' as const, cardH: 128 };
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const CARD = 'card-cream p-4 sm:p-5';

/* ---------- Mèo Nổ cards (CSS art per Hoàng's design: colored top with
 *  icon, cream bottom with the card name) ---------- */
/* The peek eye's inner dot is the design's cyan (the old CARD_COLORS
 *  table is deleted — only `peek` was ever used, the rest conflicted
 *  with platform MEO_CARD_COLORS). */
const PEEK_COLOR = '#0891B2';
const CAT_TINT: Record<string, string> = { tacocat: '#F8CD9E', rainbow: '#F7BDD6', cattermelon: '#BFE3B4', bikini: '#D8B4FE', potato: '#D9B380', hero: '#F7DC6F' };
function CardIcon({ kind, variant, size = 30 }: { kind: Kind; variant?: string; size?: number }) {
  const ink = '#FFFBef';
  const sw = 5;
  if (kind === 'defuse') return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><path d="M50 8 L86 22 V52 Q86 76 50 92 Q14 76 14 52 V22 Z" fill="none" stroke={ink} strokeWidth={sw + 2} strokeLinejoin="round" /><path d="M34 50 L46 62 L68 36" fill="none" stroke={ink} strokeWidth={sw + 2} strokeLinecap="round" strokeLinejoin="round" /></svg>
  );
  if (kind === 'nope') return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="36" fill="none" stroke={ink} strokeWidth={sw + 2} /><path d="M24 24 L76 76" stroke={ink} strokeWidth={sw + 2} strokeLinecap="round" /></svg>
  );
  if (kind === 'skip') return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><path d="M28 22 L62 50 L28 78 Z" fill={ink} strokeLinejoin="round" /><rect x="66" y="22" width="10" height="56" rx="4" fill={ink} /></svg>
  );
  if (kind === 'shuffle') return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><g fill="none" stroke={ink} strokeWidth={sw + 1} strokeLinecap="round" strokeLinejoin="round"><path d="M14 30 H52 Q66 30 72 44" /><path d="M14 70 H52 Q66 70 72 56" /><path d="M64 36 L76 44 L64 52" /><path d="M64 48 L76 56 L64 64" /><path d="M22 30 Q40 50 22 70" opacity="0.7" /></g></svg>
  );
  if (kind === 'peek') return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><path d="M8 50 Q50 8 92 50 Q50 92 8 50 Z" fill="none" stroke={ink} strokeWidth={sw + 1} strokeLinejoin="round" /><circle cx="50" cy="50" r="18" fill={ink} /><circle cx="50" cy="50" r="7" fill={PEEK_COLOR} /></svg>
  );
  if (kind === 'attack') return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><path d="M56 6 L18 56 H42 L38 94 L78 40 H52 Z" fill={ink} strokeLinejoin="round" /></svg>
  );
  if (kind === 'favor') return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><rect x="18" y="38" width="64" height="48" rx="6" fill="none" stroke={ink} strokeWidth={sw + 1} /><path d="M18 52 H82 M50 38 V86" stroke={ink} strokeWidth={sw + 1} /><path d="M50 38 Q30 12 20 26 Q16 40 50 38 Q70 12 80 26 Q84 40 50 38" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" /></svg>
  );
  if (kind === 'exploding') return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><circle cx="48" cy="58" r="32" fill={ink} /><path d="M66 34 Q78 18 88 14" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" /><circle cx="89" cy="13" r="6" fill="#F5B02E" stroke={ink} strokeWidth="3" /><path d="M36 52 l10 10 M46 52 l-10 10" stroke="#2B2016" strokeWidth="4" strokeLinecap="round" /><path d="M38 74 q10 6 20 0" stroke="#2B2016" strokeWidth="4" fill="none" strokeLinecap="round" /></svg>
  );
  // cat — a small face tinted by variant. The five variants read apart
  // by face tint + card background colour + name (no letter/emoji badge:
  // the pair-steal matches on variant, and the name is always printed).
  const tint = CAT_TINT[variant ?? 'tacocat'] ?? '#F8CD9E';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <path d="M24 42 L16 12 L46 24 Z" fill={tint} stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <path d="M76 42 L84 12 L54 24 Z" fill={tint} stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="50" cy="56" r="33" fill={tint} stroke="#2B2016" strokeWidth="3" />
      <circle cx="38" cy="52" r="4.5" fill="#2B2016" /><circle cx="62" cy="52" r="4.5" fill="#2B2016" />
      <path d="M45 66 h10 l-5 6 Z" fill="#F2728C" stroke="#2B2016" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
function cardLabel(d: any, card: Card): string {
  return card.kind === 'defuse' ? d.cardDefuse : card.kind === 'nope' ? d.cardNope
    : card.kind === 'skip' ? d.cardSkip : card.kind === 'shuffle' ? d.cardShuffle
    : card.kind === 'peek' ? d.cardPeek : card.kind === 'attack' ? d.cardAttack
    : card.kind === 'favor' ? d.cardFavor
    : card.kind === 'cat' ? (card.variant && d.catVariant ? d.catVariant[card.variant] : d.cardCat) : d.cardEK;
}
/** One background colour per cat variant, so a matching pair reads at a
 *  glance in the fan. The colour is passed to MeoCard as `tint`; the
 *  `variant` prop is NOT passed — MeoCard (platform) renders an emoji
 *  mark per variant from it, and the five variants must not carry an
 *  emoji glyph. Colour + printed name carry the distinction instead. */
const CAT_VARIANT_COLORS: Record<string, string> = {
  tacocat: '#B45309', rainbow: '#DB2777', cattermelon: '#15803D', bikini: '#7C4DBD', potato: '#8A7B63',
};
function cardAbility(d: any, card: Card): string {
  return card.kind === 'defuse' ? d.abDefuse : card.kind === 'nope' ? d.abNope
    : card.kind === 'skip' ? d.abSkip : card.kind === 'shuffle' ? d.abShuffle
    : card.kind === 'peek' ? d.abPeek : card.kind === 'attack' ? d.abAttack
    : card.kind === 'favor' ? d.abFavor : card.kind === 'cat' ? d.abCat : d.abEK;
}
/** 2-word ability tag for the hand fan (v60 hotfix): the unselected fan
 *  card hides its full ability box (it would be cut mid-sentence by the
 *  neighbour), but the card must still show what it does at a glance.
 *  Cat cards have no tag — name only, per Hải Anh's rule. */
function cardTag(d: any, card: Card): string | undefined {
  if (card.kind === 'cat') return undefined;
  return card.kind === 'defuse' ? d.tagDefuse : card.kind === 'nope' ? d.tagNope
    : card.kind === 'skip' ? d.tagSkip : card.kind === 'shuffle' ? d.tagShuffle
    : card.kind === 'peek' ? d.tagPeek : card.kind === 'attack' ? d.tagAttack
    : card.kind === 'favor' ? d.tagFavor : d.tagEK;
}
/** Readable label for a card button (a11y): card name + its short tag
 *  when it has one ("Defuse · Gỡ", "Mèo Cầu Vồng", "NOPE · Chặn").
 *  Cat cards have no tag — the variant name is the label. */
function cardAriaLabel(d: any, card: Card): string {
  const tag = cardTag(d, card);
  return tag ? `${cardLabel(d, card)} · ${tag}` : cardLabel(d, card);
}
/** All 9 kinds, for the card guide (design MN9). */
const ALL_KINDS: Kind[] = ['defuse', 'nope', 'skip', 'shuffle', 'peek', 'attack', 'favor', 'cat', 'exploding'];
/** The draw pile: a dark card-back with a bomb (design MN3). Lighter than
 *  the table so the pile reads at a glance (v48: was near-invisible). */
function DeckBack({ count, shake: shakeOn, spin }: { count: number; shake: boolean; spin?: boolean }) {
  return (
    <span className={`relative inline-flex flex-none items-center justify-center w-[88px] h-[124px] rounded-xl border-[3px] border-[#2B2016] ${shakeOn ? 'anim-pile-shake' : ''} ${spin ? 'anim-deck-spin' : ''}`} style={{ background: '#3D3D63' }}>
      <span className="absolute inset-x-[12px] top-1/2 -translate-y-1/2 h-[42%] bg-[#565687] rounded-[50%] rotate-[-24deg] opacity-70" />
      <span className="relative"><CardIcon kind="exploding" size={48} /></span>
      <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[#F5B02E] text-[#2B2016] disp font-extrabold text-sm rounded-full px-2.5 py-0.5 border-2 border-[#2B2016]">{count}</span>
    </span>
  );
}
/** Landing art (design MN1): the exploding-kitten 3D art. */
function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${CARD} max-w-lg w-full max-h-[85vh] overflow-auto text-[#2B2016] [@media(max-height:700px)]:p-3`} onClick={e => e.stopPropagation()}>
        <h2 className="text-2xl font-extrabold mb-3 [@media(max-height:700px)]:text-xl [@media(max-height:700px)]:mb-2">{d.how}</h2>
        <ol className="space-y-2 text-left text-[15px] leading-snug [@media(max-height:700px)]:space-y-1.5 [@media(max-height:700px)]:text-sm">
          {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
        </ol>
        <h3 className="disp font-extrabold text-xl mt-5 mb-2 [@media(max-height:700px)]:mt-3 [@media(max-height:700px)]:text-lg">{d.cardGuide}</h3>
        <div className="space-y-2 [@media(max-height:700px)]:space-y-1.5">
          {ALL_KINDS.map(k => {
            const guideCard = { id: '', kind: k, variant: k === 'cat' ? 'tacocat' as const : undefined } as Card;
            return (
            <div key={k} className="flex items-center gap-3 bg-white rounded-2xl border-2 border-[#E5DCC0] p-2">
              <MeoCard kind={k} name={cardLabel(d, guideCard)} ability={cardAbility(d, guideCard)} size="sm" tint={guideCard.variant ? CAT_VARIANT_COLORS[guideCard.variant] : undefined} />
              <span className="min-w-0">
                <span className="block disp font-extrabold">{cardLabel(d, guideCard)}</span>
                <span className="block font-bold text-sm text-[#5C4B33] leading-snug">{cardAbility(d, guideCard)}</span>
                {k === 'cat' && <span className="block font-bold text-xs text-[#8A7B63] leading-snug mt-0.5">{Object.values(d.catVariant).join(' · ')}</span>}
              </span>
            </div>
            );
          })}
        </div>
        <button className={`${BTN} btn-amber w-full mt-4`} onClick={onClose}>OK</button>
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

export default function MeoNoApp() {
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
  // room-code box) gets the shared InviteJoinPanel landing.
  const inviteCode = (() => { const r = new URLSearchParams(location.search).get('room'); return r ? r.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) : ''; })();
  const inviteMode = !!inviteCode && !forceCreate;
  const vp = useViewport();
  const shortH = vp.h < 700;
  // Results at phone height (844) overflowed with two-line ranking rows
  // (875/844): compact one-line rows below 900px tall on non-laptop widths.
  const compactResults = vp.h < 900 && vp.w < 1024;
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
  const [myRecord, setMyRecord] = useState<{ w: number; l: number }>({ w: 0, l: 0 });
  const [shareCopied, setShareCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);
  const fanRef = useRef<HTMLDivElement>(null);
  const [fanW, setFanW] = useState(358);
  // v60 effect refs + state (platform/motion helpers only).
  const drawPileRef = useRef<HTMLButtonElement>(null);
  const topCardRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const oppRefs = useRef(new Map<string, HTMLDivElement>());
  const flyLock = useRef(false);
  const [dealAnim, setDealAnim] = useState(false);
  const [redFlash, setRedFlash] = useState(false);
  const [defuseFly, setDefuseFly] = useState(false);
  const [nopeRingKey, setNopeRingKey] = useState('');
  const [nopeBlockedAt, setNopeBlockedAt] = useState(0);
  const [shuffleSpin, setShuffleSpin] = useState(false);
  useEffect(() => {
    const el = fanRef.current; if (!el) return;
    const ro = new ResizeObserver(es => { const w = es[0]?.contentRect.width; if (w) setFanW(w); });
    ro.observe(el); return () => ro.disconnect();
  }, [pub?.phase]);
  const [favorPick, setFavorPick] = useState<Card | null>(null);
  // Pair-steal selection: 0-2 tapped cat ids of one variant.
  const [pairSel, setPairSel] = useState<string[]>([]);
  const [pairPick, setPairPick] = useState<{ c1: Card; c2: Card } | null>(null);
  // Drag-to-play: pointer drag state for one fan card at a time.
  const [drag, setDrag] = useState<{ id: string; dy: number } | null>(null);
  const dragStart = useRef<{ y: number; id: string } | null>(null);
  const dragged = useRef(false);
  const [favorGiveId, setFavorGiveId] = useState<string | null>(null);
  const [showPeek, setShowPeek] = useState(false);
  const [showEliminated, setShowEliminated] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  const recordedRounds = useRef<Set<string>>(new Set());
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
  const myHand = priv?.myHand ?? [];
  const myTurn = phase === 'playing' && pub?.turn === joined?.playerId && !!me?.alive;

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
      }, 'meo-no');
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
      setMyRecord(r => ({ w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1) }));
    }
    if (pub.phase === 'results') sfx(pub.winner === joined.playerId ? 'win' : 'lose', muted);
    prevPub.current = { phase: pub.phase, round: pub.round };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // A soft chime when my turn starts; a death sting when I explode.
  const prevTurn = useRef<string | null>(null);
  useEffect(() => {
    if (pub?.phase === 'playing' && pub.turn === joined?.playerId && prevTurn.current !== joined?.playerId) sfx('pop', muted);
    prevTurn.current = pub?.turn ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.turn, pub?.phase]);
  const prevAlive = useRef(true);
  useEffect(() => {
    if (!pub || !joined) return;
    const alive = pub.players.find(p => p.id === joined.playerId)?.alive;
    if (alive === false && prevAlive.current) { sfx('death', muted); setShowEliminated(true); }
    if (alive !== undefined) prevAlive.current = alive;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.players]);

  // v60: deal stagger — the 7 cards fly in one by one (60ms apart)
  // when a round starts; the class comes off after 1.4s so later
  // re-renders never replay it.
  const prevPhase = useRef(phase);
  useEffect(() => {
    if (phase === 'playing' && prevPhase.current !== 'playing') {
      setDealAnim(true);
      sfx('draw', muted);
      const t = setTimeout(() => setDealAnim(false), 1400);
      prevPhase.current = phase;
      return () => clearTimeout(t);
    }
    prevPhase.current = phase;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Explosion burst: when anyone explodes, flash a big burst + name for
  // ~2.2s. The Diễn biến log is gone (removed per Hải Anh), so without
  // this the explosion is invisible to everyone except the victim.
  const [boom, setBoom] = useState<{ name: string; key: string } | null>(null);
  const lastExploded = pub?.feed ? [...pub.feed].reverse().find(e => e.kind === 'exploded') : null;
  const boomKey = lastExploded ? `${lastExploded.actorId}:${lastExploded.ts}` : '';
  useEffect(() => {
    if (!lastExploded) return;
    setBoom({ name: playerName(lastExploded.actorId), key: boomKey });
    // v60: full-screen red flash + big table shake + haptic + elim sting.
    setRedFlash(true);
    shake(tableRef.current, 'large');
    haptic('big', muted);
    sfx('elim', muted);
    const f = setTimeout(() => setRedFlash(false), 650);
    const t = setTimeout(() => setBoom(null), 2200);
    return () => { clearTimeout(t); clearTimeout(f); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boomKey]);

  // v60: a Nope that lands blocks the card — a red ring wave spreads
  // over the table and the blocked card greys out and trembles. A
  // Shuffle spins the draw pile a full turn. Both key off the feed
  // (no rule change).
  const lastFeedKey = pub?.feed?.length ? `${pub.feed[pub.feed.length - 1].kind}:${pub.feed[pub.feed.length - 1].ts}` : '';
  useEffect(() => {
    const ev = pub?.feed?.length ? pub.feed[pub.feed.length - 1] : null;
    if (!ev) return;
    if (ev.kind === 'nope-block') {
      setNopeRingKey(`${ev.ts}`);
      setNopeBlockedAt(Date.now());
      shake(topCardRef.current, 'small');
      sfx('flip', muted);
      const r = setTimeout(() => setNopeRingKey(''), 700);
      const t = setTimeout(() => setNopeBlockedAt(0), 1800);
      return () => { clearTimeout(r); clearTimeout(t); };
    }
    if (ev.kind === 'shuffle') {
      setShuffleSpin(true);
      shake(drawPileRef.current, 'medium');
      sfx('flip', muted);
      const t = setTimeout(() => setShuffleSpin(false), 600);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastFeedKey]);

  // v60: when ANY player explodes, their chip greys + trembles + the
  // elim sting plays (self: haptic only — the death sting + overlay
  // already play in the prevAlive effect below).
  const aliveMap = useRef(new Map<string, boolean>());
  useEffect(() => {
    if (!pub) return;
    for (const p of pub.players) {
      const was = aliveMap.current.get(p.id);
      if (was === true && p.alive === false) {
        if (p.id !== joined?.playerId) {
          shake(oppRefs.current.get(p.id), 'medium');
          sfx('elim', muted);
          haptic('big', muted);
        } else {
          haptic('big', muted);
        }
      }
      aliveMap.current.set(p.id, p.alive);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.players]);

  // Pair-steal banner (L13): when anyone steals a card, everyone sees
  // WHO took WHAT from WHOM for ~3s — the victim is never left guessing.
  // Mirrors the explosion burst above; the feed event carries the card.
  const [steal, setSteal] = useState<{ text: string; key: string } | null>(null);
  const lastSteal = pub?.feed ? [...pub.feed].reverse().find(e => e.kind === 'steal') : null;
  const stealKey = lastSteal ? `${lastSteal.actorId}:${lastSteal.ts}` : '';
  useEffect(() => {
    if (!lastSteal) return;
    const cardName = lastSteal.cardKind ? cardLabel(d, { id: '', kind: lastSteal.cardKind, variant: lastSteal.variant } as Card) : '';
    setSteal({ text: d.stealBanner(playerName(lastSteal.actorId), cardName, playerName(lastSteal.targetId)), key: stealKey });
    const t = setTimeout(() => setSteal(null), 3000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stealKey]);

  // Played-card spotlight: when the discard top changes to an action
  // card (or a pair-steal cat), pop it big in the center for ~1.4s so
  // the play is seen, not just logged. Skips the opening top card.
  const [spot, setSpot] = useState<{ card: Card; key: string } | null>(null);
  const topKey = pub?.topCard ? `${pub.topCard.id}:${pub.topCard.kind}` : '';
  const topSeenRef = useRef(false);
  useEffect(() => {
    const tc = pub?.topCard;
    if (!tc) return;
    if (!topSeenRef.current) { topSeenRef.current = true; return; }
    if (!['skip', 'shuffle', 'peek', 'attack', 'favor', 'nope', 'cat'].includes(tc.kind)) return;
    setSpot({ card: tc, key: tc.id });
    const t = setTimeout(() => setSpot(null), 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topKey]);

  // Open the peek overlay when a FRESH peek arrives. The key is
  // pub.peekSeq (M11), NOT the card ids: peekShownFor stays set until
  // the turn advances, so any deck-top change in the same turn (a draw,
  // a shuffle) used to re-issue the same cards under a new key and
  // re-open the overlay — on top of the Exploding Kitten modal, hiding
  // the Defuse button. A second Peek still re-opens (peekSeq bumps).
  const prevPeekSeq = useRef<number>(0);
  useEffect(() => {
    if (priv?.peekCards && (pub?.peekSeq ?? 0) !== prevPeekSeq.current) {
      prevPeekSeq.current = pub?.peekSeq ?? 0;
      setShowPeek(true);
    }
  }, [priv?.peekCards, pub?.peekSeq]);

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
      }, 'meo-no', getNet().getBrokerUrl?.());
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
  const busy = !!(pub?.pendingAction || pub?.pendingExplode || pub?.pendingReinsert || pub?.pendingFavor);
  const canDraw = myTurn && !busy;
  const isActionKind = (k: Kind) => k === 'skip' || k === 'shuffle' || k === 'peek' || k === 'attack' || k === 'favor';
  const canPlay = (c: Card) => myTurn && !busy && isActionKind(c.kind);
  const selectedCard = myHand.find(c => c.id === selectedCardId) ?? null;
  const fanSelIdx = myHand.findIndex(c => c.id === selectedCardId);
  const fanCfg = fanForHand(myHand.length, fanW, fanSelIdx, shortH);
  const fan = fanCfg.fan;
  /** v60: the played card flies from the hand to the last-played slot
   *  before the action is sent (600ms flight; reduced-motion skips it
   *  and the action sends at once). */
  const flyPlayCard = async (card: Card) => {
    if (flyLock.current) return;
    flyLock.current = true;
    sfx('play', muted);
    haptic('play', muted);
    const from = document.querySelector(`[data-card-id="${card.id}"]`);
    await flyTo(from, topCardRef.current,
      <MeoCard kind={card.kind} name={cardLabel(d, card)} ability={cardAbility(d, card)} size="md" tint={card.kind === 'cat' && card.variant ? CAT_VARIANT_COLORS[card.variant] : undefined} />);
    flyLock.current = false;
  };
  const doPlaySelected = async () => {
    if (!selectedCard || !canPlay(selectedCard)) return;
    if (selectedCard.kind === 'favor') { setFavorPick(selectedCard); return; }
    const card = selectedCard;
    setSelectedCardId(null);
    await flyPlayCard(card);
    getNet().nightAction('playCard', undefined, { cardId: card.id });
  };
  const doPlayFavor = async (targetId: string) => {
    if (!favorPick) return;
    const card = favorPick;
    setFavorPick(null); setSelectedCardId(null);
    await flyPlayCard(card);
    getNet().nightAction('playCard', undefined, { cardId: card.id, targetId });
  };
  const doPlayPair = async (targetId: string) => {
    if (!pairPick) return;
    const { c1, c2 } = pairPick;
    setPairPick(null); setPairSel([]); setSelectedCardId(null);
    await flyPlayCard(c1);
    getNet().nightAction('playPair', undefined, { cardId: c1.id, cardId2: c2.id, targetId });
  };
  /** Tap a fan card: a NOPE card is playable off-turn while a Nope
   *  window is open; otherwise a tap always selects the card to view its
   *  detail (the hand is never greyed/disabled off-turn). On my turn,
   *  action cards select/deselect as before; cats build a pair — a second
   *  tap on the same variant opens the steal picker. */
  const onCardTap = (c: Card) => {
    if (c.kind === 'nope' && pendingNope && iCanNope) { doNope(); return; }
    if (!myTurn || busy) { setPairSel([]); setSelectedCardId(selectedCardId === c.id ? null : c.id); return; }
    if (c.kind === 'cat') {
      if (pairSel.includes(c.id)) { setPairSel(pairSel.filter(id => id !== c.id)); setSelectedCardId(null); return; }
      if (pairSel.length === 1) {
        const first = myHand.find(x => x.id === pairSel[0]);
        if (first && first.variant === c.variant) {
          setPairPick({ c1: first, c2: c });
          setPairSel([]); setSelectedCardId(null);
          return;
        }
      }
      setPairSel([c.id]);
      setSelectedCardId(c.id);
      return;
    }
    setPairSel([]);
    setSelectedCardId(selectedCardId === c.id ? null : c.id);
  };
  /** Drag an action card up out of the fan to play it at once (favor
   *  opens its target picker instead). A short drag snaps back and the
   *  tap still selects the card. */
  const onCardPointerDown = (e: React.PointerEvent, c: Card) => {
    if (!canPlay(c)) return;
    dragStart.current = { y: e.clientY, id: c.id };
    dragged.current = false;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onCardPointerMove = (e: React.PointerEvent, c: Card) => {
    const st = dragStart.current;
    if (!st || st.id !== c.id) return;
    const dy = Math.min(0, e.clientY - st.y);
    if (dy < -8) dragged.current = true;
    setDrag(dy < 0 ? { id: c.id, dy } : null);
  };
  const onCardPointerUp = (e: React.PointerEvent, c: Card) => {
    const st = dragStart.current;
    dragStart.current = null;
    setDrag(null);
    if (!st || st.id !== c.id) return;
    if (e.clientY - st.y < -60 && canPlay(c)) {
      dragged.current = true; // swallow the click that follows the drop
      setPairSel([]);
      if (c.kind === 'favor') { setFavorPick(c); setSelectedCardId(c.id); }
      else { setSelectedCardId(null); void flyPlayCard(c).then(() => getNet().nightAction('playCard', undefined, { cardId: c.id })); }
    } else {
      // M8: a short drag (8–60px) is not a play — clear the flag so the
      // tap that follows the release still selects the card.
      dragged.current = false;
    }
  };
  /** A cancelled gesture leaves no drag state behind. */
  const onCardPointerCancel = () => {
    dragStart.current = null;
    dragged.current = false;
    setDrag(null);
  };
  /** v60: the drawn card flies from the pile into the hand (then the
   *  draw is sent). */
  const doDraw = async () => {
    if (!canDraw || flyLock.current) return;
    flyLock.current = true;
    sfx('draw', muted);
    await flyTo(drawPileRef.current, fanRef.current,
      <span className="inline-block w-[72px] h-[100px] rounded-xl border-[3px] border-[#2B2016]" style={{ background: '#3D3D63' }} />);
    flyLock.current = false;
    getNet().nightAction('drawCard');
  };
  const doNope = async () => {
    const nopeCard = myHand.find(c => c.kind === 'nope');
    if (nopeCard) await flyPlayCard(nopeCard);
    getNet().nightAction('playNope');
  };
  /** v60: the Defuse card flies onto the kitten and the fuse goes out
   *  (the kitten dims under it for 550ms) — then the action is sent.
   *  No popup text either way. */
  const doDefuse = () => {
    if (defuseFly) return;
    setDefuseFly(true);
    sfx('flip', muted);
    haptic('play', muted);
    setTimeout(() => { getNet().nightAction('defuse'); setDefuseFly(false); }, 550);
  };
  const doReinsert = (pos: number) => getNet().nightAction('reinsert', undefined, { pos });
  const doGiveFavor = () => {
    if (!favorGiveId) return;
    getNet().nightAction('giveFavorCard', undefined, { cardId: favorGiveId });
    setFavorGiveId(null);
  };

  /* ---------- shared bits ---------- */
  const tone = phase === 'results' || phase === 'playing' ? 'navy' : 'cream';
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const turnPlayer = pub?.players.find(p => p.id === pub?.turn);
  const risk = pub && pub.deckCount > 0 ? Math.round((pub.ekInDeck / pub.deckCount) * 100) : 0;
  const pendingNope = pub?.pendingAction ?? null;
  const iHoldNope = myHand.some(c => c.kind === 'nope');
  // v58.1: no more banner, no more "Bỏ qua" — the window is shown only
  // by the thin countdown line above the table + the glowing NOPE card.
  // iCanNope gates the glow/tap; the window always runs its full 8s.
  const iCanNope = !!pendingNope && iHoldNope && me?.alive
    && (pendingNope.nopes === 0 ? pendingNope.actorId !== joined?.playerId : pendingNope.lastNoper !== joined?.playerId);
  // The Nope drain bar ticks at 1s — the countdown shows whole seconds,
  // so 250ms only bought 4×/second full re-renders during the window.
  // M12: tick immediately when the window opens — nopeNow is otherwise
  // stale from component mount, so the first paint showed ~17s/31s.
  const [nopeNow, setNopeNow] = useState(Date.now());
  useEffect(() => {
    if (!pendingNope) return;
    const tick = () => {
      setNopeNow(Date.now());
      // v60: tick once per second in the last 5s of the Nope window.
      const s = secsLeft(pendingNope.endsAt, Date.now());
      if (s !== null && s <= 5 && s > 0) sfx('tick', muted);
    };
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, [pendingNope, muted]);
  const nopeSecs = pendingNope ? secsLeft(pendingNope.endsAt, nopeNow) : null;
  const favorTarget = pub?.pendingFavor ? pub.players.find(p => p.id === pub.pendingFavor!.targetId) : null;
  const favorFrom = pub?.pendingFavor ? pub.players.find(p => p.id === pub.pendingFavor!.fromId) : null;
  const lastDrewEk = pub?.feed.length ? [...pub.feed].reverse().find(e => e.kind === 'drew-ek') : null;
  const pileShake = !!lastDrewEk && Date.now() - lastDrewEk.ts < 1200;

  const shareText = () => {
    const lines = [`${d.title} — ${playerName(pub?.winner)} ${d.winner}`];
    if (myRecord.w + myRecord.l > 0) lines.push(d.recordTitle + ': ' + d.recordLine(myRecord.w, myRecord.l));
    return lines.join('\n');
  };
  const doShare = async () => {
    try { await navigator.clipboard.writeText(shareText()); setShareCopied(true); setTimeout(() => setShareCopied(false), 2000); } catch { /* ignore */ }
  };

  const chatAside = pub && phase === 'playing' && (
    <aside className="hidden lg:flex flex-col min-h-0">
      <div className="card-cream p-3 flex flex-col flex-1 min-h-0 text-[#2B2016]">
        <div className="disp font-extrabold text-lg mb-2 inline-flex items-center gap-1.5"><IconChat size={20} /> {d.chatTitle}</div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={MEO_REACTIONS} />
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#FFFBef] hard-sm rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#5C4B33] shrink-0 inline-flex items-center gap-1"><IconChat size={16} /> {lastChat.fromName}: </span>
      <span className="font-bold text-sm truncate flex-1 min-w-0">{chatPreview(d, lastChat.text, MEO_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing (design MN1) ---------- */
  if (!joined) {
    // Redesign 2026-12-02: invite links (?room=CODE, incl. the hub's
    // room-code box) get the shared InviteJoinPanel; the top icon row
    // floats above it (navy hero on phone, cream form side on laptop).
    if (inviteMode) {
      const landChip = 'rounded-full min-h-[44px] px-3 py-2.5 flex items-center justify-center push bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
      return (
        <div className="relative">
          <div className="absolute inset-x-0 top-0 z-20 px-5 pt-4 flex items-center gap-2">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#23233F] border-2 border-[#3D3D63] rounded-full px-3 py-2.5 push whitespace-nowrap" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} aria-label={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} className={landChip} onClick={toggleMuted}><IconSpeaker muted={muted} size={20} /></button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#3D3D63] lg:border-[#2B2016] text-sm font-black">
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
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
              <p className="text-center mt-3">
                <button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setShowHelp(true)}>{d.how}</button>
              </p>
            </>}
          />
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      );
    }
    return (
      <div className="min-h-dvh bg-[#15122B] text-[#2B2016]">
        <div className="max-w-md lg:max-w-5xl mx-auto lg:min-h-dvh lg:flex lg:flex-col">
          <div className="flex items-center gap-2 px-3 pt-3">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#23233F] border-2 border-[#3D3D63] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} aria-label={muted ? (lang === 'vi' ? 'Bật âm thanh' : 'Unmute') : (lang === 'vi' ? 'Tắt âm thanh' : 'Mute')} className="w-11 h-11 push rounded-full bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF] flex items-center justify-center" onClick={toggleMuted}><IconSpeaker muted={muted} size={20} /></button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#3D3D63] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-stretch lg:px-6 lg:flex-1">
            <div className="lg:flex lg:flex-col">
          <div className="text-center px-4 pt-6 lg:pt-10 [@media(max-height:700px)]:pt-2">
            <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
            <h1 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-none mt-2 [@media(max-height:700px)]:text-4xl [@media(max-height:700px)]:mt-1">{d.title}</h1>
            <p className="text-[#B9BCE0] font-bold mt-2 leading-snug [@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:text-sm">{d.subtitle}</p>
          </div>
          <div className="flex justify-center items-end mt-5 -space-x-3 lg:hidden [@media(max-height:700px)]:mt-3">
            {/* v60 (hub step): the landing fan deals in staggered — the
                in-game hand already did, the landing fan did not. Inner
                wrapper: the outer span carries the fan rotation.
                Redesign 2026-12-02: below 360px wide the 3 lg cards
                (330px) overflowed the 312px zoom viewport — md there. */}
            <span className="rotate-[-12deg] translate-y-1"><span className="anim-deal-in block" style={{ animationDelay: stagger(0) }}><MeoCard kind="nope" name={d.cardNope} ability={d.abNope} size={shortH ? 'sm' : vp.w < 360 ? 'md' : 'lg'} /></span></span>
            <span className="z-10"><span className="anim-deal-in block" style={{ animationDelay: stagger(1) }}><MeoCard kind="exploding" name={d.cardEK} ability={d.abEK} size={shortH ? 'sm' : vp.w < 360 ? 'md' : 'lg'} /></span></span>
            <span className="rotate-[12deg] translate-y-1"><span className="anim-deal-in block" style={{ animationDelay: stagger(2) }}><MeoCard kind="defuse" name={d.cardDefuse} ability={d.abDefuse} size={shortH ? 'sm' : vp.w < 360 ? 'md' : 'lg'} /></span></span>
          </div>
          {/* Laptop: the design's 5-card fan, bottom-anchored so the left
           *  column fills the viewport instead of ending mid-screen (H-4).
           *  v60: pb-6 — the outer cards rotate ±14° AND translate down
           *  8px, so their corners dip ~18px past the fan row's bottom
           *  edge; pb-2 let them poke 6px past the 800px fold (806),
           *  pb-4 still 2px (802). */}
          <div className="hidden lg:flex justify-center items-end mt-auto -space-x-2 pt-8 pb-6">
            <span className="rotate-[-14deg] translate-y-2"><span className="anim-deal-in block" style={{ animationDelay: stagger(0) }}><MeoCard kind="nope" name={d.cardNope} ability={d.abNope} size="md" /></span></span>
            <span className="rotate-[-7deg]"><span className="anim-deal-in block" style={{ animationDelay: stagger(1) }}><MeoCard kind="skip" name={d.cardSkip} ability={d.abSkip} size="md" /></span></span>
            <span className="z-10 -translate-y-2"><span className="anim-deal-in block" style={{ animationDelay: stagger(2) }}><MeoCard kind="exploding" name={d.cardEK} ability={d.abEK} size="md" /></span></span>
            <span className="rotate-[7deg]"><span className="anim-deal-in block" style={{ animationDelay: stagger(3) }}><MeoCard kind="defuse" name={d.cardDefuse} ability={d.abDefuse} size="md" /></span></span>
            <span className="rotate-[14deg] translate-y-2"><span className="anim-deal-in block" style={{ animationDelay: stagger(4) }}><MeoCard kind="attack" name={d.cardAttack} ability={d.abAttack} size="md" /></span></span>
          </div>
            </div>
          <div className="bg-[#FFF3CF] rounded-t-[28px] lg:rounded-[28px] px-4 pt-4 pb-6 mt-5 lg:mt-0 lg:flex lg:flex-col lg:justify-center [@media(max-height:700px)]:pt-3 [@media(max-height:700px)]:pb-4 [@media(max-height:700px)]:mt-3">
            <label className="disp font-extrabold text-sm">{d.name}</label>
            <input className="inp w-full px-4 py-3 font-bold mt-1 [@media(max-height:700px)]:py-2.5" placeholder={d.namePlaceholder}
              value={name} maxLength={NAME_MAX} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
            {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3 [@media(max-height:700px)]:!py-2.5`} disabled={!name.trim() || !!status}
              onClick={() => { setError(''); getNet().createRoom(name.trim()); }}><span className="inline-flex items-center gap-1.5"><IcoPlus size={18} /> {d.create}</span></button>)}
            {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3 [@media(max-height:700px)]:mt-2.5 [@media(max-height:700px)]:mb-2">
              <span className="flex-1 border-t-2 border-[#E5DCC0]" />
              <span className="disp font-extrabold text-xs text-[#8A7B63] tracking-wide">{d.orJoinFriend}</span>
              <span className="flex-1 border-t-2 border-[#E5DCC0]" />
            </div>)}
            <div className="flex gap-2">
              <input className="inp flex-1 min-w-0 px-4 py-3 font-bold uppercase [@media(max-height:700px)]:py-2.5" placeholder={d.codePh}
                value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
              <button className={`${BTN} ${joinMode ? 'btn-amber' : 'btn-dark'} [@media(max-height:700px)]:!py-2.5`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
            </div>
            {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setForceCreate(true)}>{d.create}</button></p>)}
            {status && <p className="text-center font-bold mt-3">{status} <button className="text-red-500 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
            {error && <><p className="text-center font-bold text-red-600 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
            {!status && !error && <p className="text-center text-[#8A7B63] font-bold text-sm mt-4 [@media(max-height:700px)]:mt-2">{d.landingFoot}</p>}
            <p className="text-center mt-3 [@media(max-height:700px)]:mt-2">
              <button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setShowHelp(true)}>{d.how}</button>
            </p>
          </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  const rankings = pub ? [...pub.players].sort((a, b) => {
    if (a.id === pub.winner) return -1;
    if (b.id === pub.winner) return 1;
    return (b.explodedTurn ?? 0) - (a.explodedTurn ?? 0);
  }) : [];

  return (
    <div className={`min-h-dvh ${tone === 'navy' ? 'bg-[#15122B] text-[#FFF3CF]' : 'bg-[#FFF3CF] text-[#2B2016]'} transition-colors duration-1000`}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-2 sm:py-3 [@media(max-height:700px)]:py-1.5">
        <TopBar logo={<CardIcon kind="exploding" size={26} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase === 'results' && (<button className="disp font-extrabold text-[#F5B02E] text-sm mb-1" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div>
            <div className="flex items-center gap-3 mb-1 [@media(max-height:700px)]:mb-0">
              <button className="w-11 h-11 flex-none rounded-2xl bg-[#FFFBef] hard-xs push text-[#2B2016] flex items-center justify-center" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevronLeft size={20} /></button>
              <div className="min-w-0">
                <h2 className="disp font-extrabold text-xl leading-none truncate [@media(max-height:700px)]:text-lg">{d.title} · {d.lobby}</h2>
              </div>
              <span className="flex-1" />
              {/* M10: chat entry that does not depend on an existing message —
               * the lobby has no chat input otherwise. Opens the chat sheet. */}
              <button data-testid="chat-open-btn" title={d.chatTitle} aria-label={d.chatTitle}
                className="flex-none w-11 h-11 rounded-2xl bg-[#FFFBef] hard-xs push font-extrabold text-lg text-[#2B2016] flex items-center justify-center"
                onClick={() => setChatSheet(true)}><IconChat size={20} /></button>
              <span className="hidden sm:block font-bold text-[#8A7B63] text-sm">{connected}/{MAX_PLAYERS}</span>
            </div>
            <div className="bg-[#FFFBEF] border-[3px] border-[#2B2016] rounded-[20px] px-3 py-1 flex items-center gap-3 hard [@media(max-height:700px)]:py-0.5">
              <div className="min-w-0">
                <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                <div className="flex gap-1.5 mt-1" data-testid="room-code">
                  {pub!.roomCode.split('').map((c, i) => (
                    <span key={i} className="w-8 h-8 sm:w-9 sm:h-10 rounded-lg bg-white border-2 border-[#2B2016] text-[#2B2016] font-extrabold text-xl flex items-center justify-center [@media(max-height:700px)]:w-7 [@media(max-height:700px)]:h-7 [@media(max-height:700px)]:text-lg">{c}</span>
                  ))}
                </div>
              </div>
              <span className="flex-1" />
              <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm [@media(max-height:700px)]:py-1.5" onClick={async () => { try { await navigator.clipboard.writeText(pub!.roomCode); setCodeCopied(true); setTimeout(() => setCodeCopied(false), 1500); } catch { /* ignore */ } }}>{codeCopied ? <span className="inline-flex items-center gap-1"><IcoCheck size={13} /> {d.copied}</span> : d.copyCode}</button>
            </div>

            <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4 mt-1.5 [@media(max-height:700px)]:mt-1">
              <div className="card-cream p-2 sm:p-3 [@media(max-height:700px)]:p-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg">{d.players}</h3>
                  <span className="font-bold text-[#8A7B63] text-sm">{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 my-1 [@media(max-height:700px)]:my-0.5">
                  {pub!.players.map(p => (
                    <div key={p.id} className={`relative rounded-2xl p-1 text-center hard-xs [@media(max-height:700px)]:p-0.5 ${p.id === joined.playerId ? 'bg-amber-200 ring-4 ring-amber-400' : 'bg-white'}`}>
                      <span className="mx-auto block w-fit"><PlayerAvatar avatarId={p.avatar} size={shortH ? 28 : 36} fallback={<CatAvatar seed={p.id} size={shortH ? 28 : 36} />} /></span>
                      <span className="block font-bold truncate text-sm mt-0.5 text-[#2B2016] [@media(max-height:700px)]:text-[13px]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{shortH && p.isHost ? <span className="text-amber-600 text-xs font-extrabold"> · {d.host}</span> : null}</span>
                      {p.isBot && <span className="text-xs font-extrabold bg-[#23233F] text-[#F5B02E] rounded-full px-2 py-0.5 mt-0.5 inline-block">{d.botTag}</span>}
                      {!shortH && p.isHost && <span className="block text-amber-600 text-xs font-extrabold leading-tight">{d.host}</span>}
                      {!p.connected && <span className="text-red-500 text-xs font-bold"> • {d.offline}</span>}
                      {joined.isHost && p.id !== joined.playerId && (shortH ? (
                        /* Redesign 2026-12-02: at short heights the labelled
                         * kick chip made every tile ~92px tall and pushed
                         * the rules panel off-screen — icon-only corner
                         * button there (label kept in title/aria). */
                        <span role="button" title={p.isBot ? d.removeBot : d.kick} aria-label={p.isBot ? d.removeBot : d.kick}
                          onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                          className="absolute top-0.5 right-0.5 w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center cursor-pointer hover:bg-red-200"><IcoClose size={13} /></span>
                      ) : (
                        <span role="button" title={p.isBot ? d.removeBot : d.kick} aria-label={p.isBot ? d.removeBot : d.kick}
                          onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                          className="inline-flex items-center gap-1 whitespace-nowrap text-xs bg-red-100 text-red-600 font-bold rounded-full px-2 py-0.5 mt-1 cursor-pointer hover:bg-red-200"><IcoClose size={10} /> {p.isBot ? d.removeBot : d.kick}</span>
                      ))}
                    </div>
                  ))}
                  {MAX_PLAYERS - pub!.players.length > 0 && (
                    <div className="rounded-2xl border-2 border-dashed border-[#C9BFA5] px-3 py-1.5 text-center text-[#8A7B63] font-bold text-xs">{lang === 'vi' ? `Còn ${MAX_PLAYERS - pub!.players.length} chỗ trống` : `${MAX_PLAYERS - pub!.players.length} seats left`}</div>
                  )}
                </div>
                {joined.isHost && <p className="font-bold text-[#8A7B63] text-sm hidden lg:block">{d.kickHint}</p>}
                {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                  <div className="mt-1.5 [@media(max-height:700px)]:mt-0.5">
                    <button className={`${BTN} btn-dark w-full [@media(max-height:700px)]:!py-1.5`} onClick={() => getNet().nightAction('addBot')}>{d.addBot}</button>
                  </div>
                )}
                <button className={`${BTN} bg-[#FFFBef] text-[#C23B32] w-full mt-1.5 [@media(max-height:700px)]:mt-0.5 [@media(max-height:700px)]:!py-1.5`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
              </div>

              {/* Rule toggles (design MN2/MN9) — host only */}
              <div className="card-cream p-2 sm:p-3 mt-1.5 lg:mt-0 [@media(max-height:700px)]:p-1 [@media(max-height:700px)]:mt-0.5">
                <h3 className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg">{d.rulesTitle}{!joined.isHost && <span className="text-sm font-bold text-[#8A7B63]"> ({d.hostOnlyShort})</span>}</h3>
                <div className="mt-2 space-y-1 [@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:space-y-0">
                  {([
                    ['nopeEnabled', d.ruleNope, d.ruleNopeSub],
                    ['showCounts', d.ruleCounts, d.ruleCountsSub],
                    ['timerEnabled', d.ruleTimer, d.ruleTimerSub],
                  ] as const).map(([key, label, sub]) => (
                    <div key={key} className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="font-extrabold leading-tight [@media(max-height:700px)]:text-[15px]">{label}</div>
                        <div className="font-bold text-sm text-[#8A7B63] leading-snug [@media(max-height:700px)]:text-[12.5px] [@media(max-height:700px)]:leading-tight">{sub}</div>
                      </div>
                      <button
                        data-testid={`toggle-${key}`}
                        disabled={!joined.isHost}
                        aria-pressed={pub!.config[key]}
                        aria-label={label} title={label}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { [key]: !pub!.config[key] } }); }}
                        className="flex-none min-w-[44px] min-h-[44px] px-1 flex items-center justify-center disabled:opacity-70">
                        <span className={`w-12 h-7 rounded-full border-2 border-[#2B2016] relative transition-colors block ${pub!.config[key] ? 'bg-[#0E7C6B]' : 'bg-[#C9BFA5]'}`}>
                          <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white border-2 border-[#2B2016] transition-all ${pub!.config[key] ? 'left-6' : 'left-0.5'}`} />
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
                {joined.isHost ? (
                  <>
                    <button className={`${BTN} btn-amber w-full mt-1.5 [@media(max-height:700px)]:mt-0.5 [@media(max-height:700px)]:!py-2`} disabled={connected < MIN_PLAYERS}
                      onClick={() => { setError(''); getNet().startGame(); }}><span className="inline-flex items-center gap-1.5"><IcoPlay size={16} /> {d.start}</span></button>
                    {connected < MIN_PLAYERS && <p className="text-center font-bold text-red-600 text-xs mt-1">{d.need2}</p>}
                    {connected >= MIN_PLAYERS && <p className="text-center font-bold text-[#8A7B63] text-xs mt-1 [@media(max-height:700px)]:mt-0.5">{d.stillNeed(MAX_PLAYERS - connected)}</p>}
                  </>
                ) : (
                  <p className="text-center font-bold text-[#8A7B63] mt-3">{d.waiting}</p>
                )}
              </div>
            </div>
            {chatPreviewBar}
          </div>
        )}

        {phase === 'playing' && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div className="min-w-0">
              {/* header: turn state is effects, not words — the turn
               *  player's chip glows amber, the table glows on my turn,
               *  the clock counts down. No "Lượt của bạn!" title. */}
              <div className="flex items-center gap-2">
                <button className="disp font-extrabold text-[#F5B02E] text-sm flex-none whitespace-nowrap [@media(max-height:700px)]:text-[13px]" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
                {/* v60: one shared turn indicator — the dot breathes gold
                 *  on the player to move, no "Lượt của X" words. */}
                <TurnDot state={myTurn ? 'turn' : 'idle'} size={shortH ? 24 : 28} label={myTurn ? d.yourTurn : d.turnOf(turnPlayer?.name ?? '')} />
                {pub.config.timerEnabled && <TimerPill endsAt={pub.turnEndsAt} dark muted={muted} />}
                {!me?.alive && <span className="font-extrabold text-[#F87171] text-sm">{d.exploded} — {d.keepWatching}</span>}
                <span className="flex-1" />
                {/* M10: phone chat entry that does not depend on an existing
                 * message (the preview bar only renders after the first
                 * message). Laptop keeps the chat aside instead. */}
                <button data-testid="chat-open-btn" title={d.chatTitle} aria-label={d.chatTitle}
                  className="lg:hidden flex-none w-11 h-11 rounded-2xl bg-[#23233F] border-2 border-[#3D3D63] push font-extrabold text-lg text-[#FFF3CF] flex items-center justify-center"
                  onClick={() => setChatSheet(true)}><IconChat size={20} /></button>
                {/* v58.1: the "?" card guide moved here from the removed
                 *  hand detail bar, so the guide stays one tap away. */}
                <button data-testid="help-btn" className="flex-none w-11 h-11 rounded-full bg-[#F5B02E] text-[#2B2016] font-extrabold text-lg border-2 border-[#2B2016] push" onClick={() => setShowHelp(true)} title={d.cardGuide} aria-label={d.cardGuide}>?</button>
              </div>
              {/* v58.1: the Attack banner is gone (words explaining the
               *  debt). The debt itself is a number on the draw pile:
               *  a red Attack-icon pill under the deck while I owe draws. */}
              {/* opponents (design MN3; redesign 2026-12-02: tile layout —
               *  avatar centered, name below — so 5p names stay readable
               *  at 312px instead of truncating to one letter) */}
              <div className="flex gap-1.5 mt-2.5">
                {others.map(p => (
                  <div key={p.id} data-testid="opponent" data-player-id={p.id} ref={el => { if (el) oppRefs.current.set(p.id, el); else oppRefs.current.delete(p.id); }} className={`relative flex-1 min-w-0 flex flex-col items-center rounded-2xl px-1 py-1.5 hard-xs [@media(max-height:700px)]:py-1 ${pub.turn === p.id ? 'bg-amber-200 ring-4 ring-amber-400' : 'bg-white'} ${!p.alive ? 'opacity-60' : ''}`}>
                    <span className="absolute -top-2 -right-1 z-10 w-6 h-6 rounded-full bg-[#F5B02E] text-[#2B2016] border-2 border-[#2B2016] disp font-extrabold text-[13px] leading-none flex items-center justify-center">{p.handCount ?? '?'}</span>
                    <span className="relative flex-none">
                      <PlayerAvatar avatarId={p.avatar} size={shortH ? 26 : 32} fallback={<CatAvatar seed={p.id} size={shortH ? 26 : 32} state={p.alive ? 'awake' : 'dead'} />} />
                      {/* v60: the shared turn dot sits on the avatar corner. */}
                      <span className="absolute -top-2.5 -left-2.5 z-10"><TurnDot state={pub.turn === p.id ? 'turn' : 'idle'} size={20} label={pub.turn === p.id ? d.turnOf(p.name) : p.name} /></span>
                      {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 w-3 h-3 rounded-full bg-green-500 border-2 border-white anim-pulse-soft" aria-label="đang nói" />}
                    </span>
                    <span className={`block w-full text-center font-extrabold text-[12px] truncate text-[#2B2016] mt-0.5 ${!p.alive ? 'line-through' : ''}`}>{p.name}{!p.connected ? ` (${d.offline})` : ''}</span>
                  </div>
                ))}
              </div>

              {/* v58.1: NO banner for the Nope window — no words, no
               *  button. The window is a thin 3px countdown line at the
               *  table's top edge (space always reserved, so nothing
               *  shifts when it appears) + the glowing NOPE card in hand.
               *  It always runs its full 8s; there is no early pass. */}
              {/* Favor waiting banner */}
              {pub.pendingFavor && favorFrom?.id !== joined.playerId && favorTarget?.id !== joined.playerId && (
                <div className="mt-2 bg-[#FFFBef] hard-sm rounded-2xl px-3 py-2 font-bold text-sm text-[#5C4B33]">
                  {d.favorWait(favorTarget?.name ?? '')}
                </div>
              )}
              {pub.pendingFavor && favorFrom?.id === joined.playerId && (
                <div className="mt-2 bg-[#FFFBef] hard-sm rounded-2xl px-3 py-2 font-bold text-sm text-[#5C4B33]">
                  {d.favorWait(favorTarget?.name ?? '')}
                </div>
              )}

              {/* Nope countdown line — 3px, no text. Width = time left
               *  in the 8s window; the track is always there (empty) so
               *  the table never shifts when a window opens, but the
               *  testid'd fill only exists WHILE a window is open —
               *  an always-present element would read as "window open"
               *  to any DOM check (this stalled verify-meo-no: the
               *  driver waited out a window that never existed). */}
              <div className="mt-2 h-[3px] rounded-full overflow-hidden [@media(max-height:700px)]:mt-1.5">
                {pendingNope && (
                  <div data-testid="nope-timer-line" className="h-full bg-[#A78BFA] rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${Math.max(0, Math.min(100, ((nopeSecs ?? 0) / (NOPE_MS / 1000)) * 100))}%` }} />
                )}
              </div>

              {/* table: draw pile + last played + danger meter */}
              <div ref={tableRef} className={`relative mt-2 rounded-[28px] border-[3px] border-[#2B2016] hard p-2 [@media(max-height:700px)]:mt-1.5 [@media(max-height:700px)]:p-1.5 ${myTurn ? 'anim-turn-glow' : ''}`} style={{ background: '#15122B' }}>
                {/* v60: a Nope that lands sends a red ring wave over the table. */}
                {nopeRingKey && (
                  <span key={nopeRingKey} className="pointer-events-none absolute left-1/2 top-[38%] z-20" aria-hidden>
                    <span className="fly-ring" style={{ borderColor: '#C23B32', boxShadow: '0 0 18px rgba(194,59,50,0.85)' }} />
                    <span className="fly-ring" style={{ borderColor: '#A78BFA', boxShadow: '0 0 18px rgba(167,139,250,0.85)', animationDelay: '.12s' }} />
                  </span>
                )}
                <div className="flex items-start justify-center gap-4 sm:gap-8">
                  <button ref={drawPileRef} data-testid="draw-pile" disabled={!canDraw} onClick={doDraw} className={`relative text-center disabled:opacity-60 ${myTurn && canDraw ? 'anim-turn-glow rounded-2xl' : ''}`} title={d.drawPile} aria-label={d.drawPile}>
                    <DeckBack count={pub.deckCount} shake={pileShake} spin={shuffleSpin} />
                    {myTurn && (pub.debt ?? 0) > 0 && <span data-testid="debt-pill" className="absolute -top-2 -right-2 z-10 bg-[#C23B32] text-white border-2 border-[#2B2016] rounded-full px-2 py-0.5 disp font-extrabold text-sm leading-none inline-flex items-center gap-0.5"><CardIcon kind="attack" size={13} />{pub.debt}</span>}
                  </button>
                  <div ref={topCardRef} data-testid="last-played" className="text-center">
                    {pub.topCard ? (
                      <span key={pub.topCard.id} className={`inline-block anim-card-fall ${nopeBlockedAt > 0 ? 'grayscale opacity-70' : ''}`}><MeoCard kind={pub.topCard.kind} name={cardLabel(d, pub.topCard)} ability={cardAbility(d, pub.topCard)} size="md" tint={pub.topCard.kind === 'cat' && pub.topCard.variant ? CAT_VARIANT_COLORS[pub.topCard.variant] : undefined} /></span>
                    ) : (
                      <span className="inline-flex items-center justify-center w-[88px] h-[124px] rounded-xl border-[3px] border-dashed border-[#8A8AB0] bg-[#23233F] text-[#FFF3CF] font-extrabold">?</span>
                    )}
                    <span className="block font-extrabold text-[#FFF3CF] text-sm mt-1.5 [@media(max-height:700px)]:mt-1">{d.lastPlayed}</span>
                  </div>
                </div>
                {/* danger meter (design MN3) — redesign 2026-12-02: the
                 *  nowrap pile text forced the meter wider than the table
                 *  at 312px (page scrollW 328); let it shrink/wrap and
                 *  drop a font size on narrow screens. */}
                <div className="mt-1 bg-[#23233F] border-2 border-[#3D3D63] rounded-2xl px-3 py-1 [@media(max-height:700px)]:py-0.5">
                  <div className="flex items-baseline justify-between gap-2 font-bold text-[13px] [@media(max-width:359px)]:text-[12px] [@media(max-height:700px)]:text-[12px]">
                    <span className="text-[#EDEDF7] min-w-0 [@media(max-height:700px)]:whitespace-nowrap [@media(max-height:700px)]:overflow-hidden [@media(max-height:700px)]:text-ellipsis">{d.pileLeft(pub.deckCount, pub.ekInDeck)}</span>
                    <span className="text-[#F87171] font-extrabold whitespace-nowrap flex-none">{d.risk(risk)}</span>
                  </div>
                  <div className="h-2.5 bg-[#15122B] rounded-full overflow-hidden mt-1.5 border border-[#3D3D63] [@media(max-height:700px)]:h-2 [@media(max-height:700px)]:mt-1">
                    <span className="block h-full bg-[#C23B32] transition-[width] duration-500 ease-linear" style={{ width: `${risk}%` }} />
                  </div>
                </div>
              </div>

              {/* my hand — curved fan (design v47): cards overlap and rotate
               *  around a pivot below the hand; the selected card lifts,
               *  straightens and grows. v58.1: the "Bài của bạn · N lá" /
               *  selected-card detail bar is GONE — it only restated what
               *  the fan already shows. The selected card is readable on
               *  its own face (ability text now fits the card), and the
               *  "?" guide lives in the top bar. */}
              <div className="mt-2 [@media(max-height:700px)]:mt-1.5">
                {/* Hand + actions (v48): on laptop the two action buttons sit
                 *  BESIDE the fan (design MN3 laptop board) instead of below
                 *  it — below the fan they fell off-screen and the player had
                 *  to scroll to reach them. On phone they stay below. */}
                <div className="lg:flex lg:items-center lg:gap-3">
                  <div ref={fanRef} className="relative flex-1 min-w-0" style={{ height: fanFrameH(myHand.length, fanCfg.cardH, 1.2) - (shortH ? 10 : 0) }}>
                    <div className="absolute inset-x-0 flex justify-center" style={{ top: shortH ? 26 : 36 }}>
                      {myHand.map((c, hi) => {
                      const playable = canPlay(c);
                      const selected = c.id === selectedCardId;
                      // A cat with a matching partner in hand is playable as half of a pair.
                      const pairMatch = c.kind === 'cat' && myHand.some(x => x.id !== c.id && x.kind === 'cat' && x.variant === c.variant);
                      const enabled = playable || (myTurn && !busy && pairMatch);
                      // A NOPE is playable off-turn while its window is open.
                      const nopeGlow = c.kind === 'nope' && !!pendingNope && iCanNope;
                      const hovered = hoverCardId === c.id && !selected;
                      const L = fan[hi];
                      const dragDy = drag?.id === c.id ? drag.dy : 0;
                      const ty = (selected ? -20 : hovered ? -24 : L.ty) + dragDy;
                      const rot = selected || hovered || dragDy !== 0 ? 0 : L.rot;
                      const sc = selected || hovered ? 1.06 : 1;
                      // C4: no fan card may render above an open modal (z-50) —
                      // selected/hover stay below 50; only an active drag pops over.
                      const z = dragDy !== 0 ? 90 : selected ? 40 : hovered ? 35 : L.z;
                      return (
                        <span key={c.id} className="flex-none" style={{ marginLeft: L.ml, transform: `translateY(${ty}px) rotate(${rot}deg) scale(${sc})`, transformOrigin: '50% 130%', zIndex: z, position: 'relative', transition: dragDy !== 0 ? 'none' : 'transform .25s cubic-bezier(.2,.8,.2,1)' }}>
                        <button data-testid="hand-card" data-card-id={c.id} data-kind={c.kind} data-variant={c.variant ?? ''} data-nope-glow={nopeGlow ? '1' : undefined} aria-label={cardAriaLabel(d, c)}
                          onMouseEnter={() => setHoverCardId(c.id)} onMouseLeave={() => setHoverCardId(null)}
                          onPointerDown={e => onCardPointerDown(e, c)} onPointerMove={e => onCardPointerMove(e, c)} onPointerUp={e => onCardPointerUp(e, c)} onPointerCancel={onCardPointerCancel}
                          onClick={() => { if (dragged.current) { dragged.current = false; return; } onCardTap(c); }}
                          style={{ animationDelay: dealAnim ? stagger(hi) : undefined }}
                          className={`flex-none rounded-xl touch-none cursor-pointer ${dealAnim ? 'anim-deal-in' : ''} ${nopeGlow ? 'anim-turn-glow ring-4 ring-[#A78BFA]' : ''} ${selected ? 'ring-4 ring-[#F5B02E]' : ''}`}>
                          {/* v58.1: hide the ability box on unselected fan
                              cards — the fan strip always cuts it mid-sentence
                              (complaint 1). The selected/hovered card pops
                              above the fan and shows its full face + ability. */}
                          <MeoCard kind={c.kind} name={cardLabel(d, c)} ability={cardAbility(d, c)} size={fanCfg.size} tint={c.kind === 'cat' && c.variant ? CAT_VARIANT_COLORS[c.variant] : undefined} hideAbility={!(selected || hovered)} hideBottomName tag={cardTag(d, c)} />
                        </button>
                        </span>
                      );
                    })}
                    {myHand.length === 0 && <p className="font-bold text-[#B9BCE0] py-6">…</p>}
                    </div>
                  </div>
                  <div className="flex gap-2 mt-1 lg:mt-0 lg:flex-col lg:w-[220px] lg:flex-none">
                    <button data-testid="play-selected-btn" className={`${BTN} btn-amber flex-1 lg:flex-none lg:w-full [@media(max-height:700px)]:!py-2.5 [@media(max-height:700px)]:text-[15px] ${selectedCard && canPlay(selectedCard) ? 'anim-turn-glow' : ''}`} disabled={!selectedCard || !canPlay(selectedCard)} onClick={doPlaySelected}>{d.playSelected}</button>
                    <button data-testid="draw-btn" className={`${BTN} btn-dark flex-1 lg:flex-none lg:w-full [@media(max-height:700px)]:!py-2.5 [@media(max-height:700px)]:text-[15px]`} disabled={!canDraw} onClick={doDraw}>
                      <span>{d.drawCardBtnWide}</span>
                    </button>
                  </div>
                </div>
              </div>
              {chatPreviewBar}
            </div>
            {chatAside}
          </div>
        )}

        {/* Explosion burst + played-card spotlight (non-blocking) */}
        {phase === 'playing' && redFlash && (
          <div className="fixed inset-0 z-[46] pointer-events-none bg-[#C23B32] anim-red-flash" data-testid="red-flash" aria-hidden />
        )}
        {phase === 'playing' && boom && (
          <div className="fixed inset-0 z-[45] flex items-center justify-center pointer-events-none overflow-hidden anim-ek-shake" data-testid="boom-overlay">
            {/* Fire embers rising off the blast (existing `fall` keyframe, reversed by rotation) */}
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} className="absolute rounded-full" style={{
                left: `${6 + ((i * 67) % 88)}%`, top: `${58 + ((i * 37) % 30)}%`,
                width: 6 + (i % 3) * 4, height: 6 + (i % 3) * 4,
                background: ['#F5B02E', '#FB923C', '#C23B32', '#FDE68A'][i % 4],
                animation: `fall ${1.1 + (i % 4) * 0.3}s linear ${i * 0.06}s both`,
              }} />
            ))}
            <div className="relative text-center anim-pop px-8 py-6 rounded-full" style={{ background: 'radial-gradient(circle, rgba(194,59,50,0.65), transparent 70%)' }}>
              <div className="flex justify-center"><BurstIcon size={96} /></div>
              <div className="disp font-extrabold text-3xl text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.5)] mt-2">{boom.name} {d.exploded}</div>
            </div>
          </div>
        )}
        {phase === 'playing' && steal && (
          <div className="fixed inset-x-0 top-16 z-40 flex justify-center pointer-events-none px-3" data-testid="steal-banner">
            <div className="anim-pop bg-[#23233F] border-2 border-[#F5B02E] text-[#FFF3CF] rounded-2xl px-4 py-2 font-extrabold text-center text-sm sm:text-base">{steal.text}</div>
          </div>
        )}
        {phase === 'playing' && spot && (
          <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none" data-testid="spot-overlay">
            <span className="anim-pop inline-block"><MeoCard kind={spot.card.kind} name={cardLabel(d, spot.card)} ability={cardAbility(d, spot.card)} size="lg" tint={spot.card.kind === 'cat' && spot.card.variant ? CAT_VARIANT_COLORS[spot.card.variant] : undefined} /></span>
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="relative">
            <Confetti />
            <div className="relative max-w-md lg:max-w-2xl mx-auto text-center">
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.roundOver}</p>
              <div className="flex justify-center mt-1"><CardIcon kind="cat" variant="hero" size={shortH ? 32 : 64} /></div>
              <h2 className="disp font-extrabold text-2xl sm:text-3xl mt-1 [@media(max-height:700px)]:text-[22px]">{pub.winner ? <>{playerName(pub.winner)} {d.winner}</> : d.noWinner}</h2>
              {pub.winner && <p className="text-[#B9BCE0] font-bold mt-0.5 [@media(max-height:700px)]:hidden">{playerName(pub.winner)} {d.winnerSub}</p>}
              <div className="lg:grid lg:grid-cols-[1fr_300px] lg:gap-4 lg:text-left">
                <div className="mt-1 space-y-0.5 sm:space-y-1 text-left [@media(max-height:700px)]:space-y-0.5">
                  {rankings.map((p, i) => (
                    <div key={p.id} className={`flex items-center gap-3 rounded-2xl px-3 py-1 hard-sm [@media(max-height:700px)]:py-0.5 [@media(max-height:700px)]:gap-2 ${i === 0 ? 'bg-[#F5B02E] anim-award-pop' : 'bg-[#FFFBef]'} text-[#2B2016]`}>
                      <span className="disp font-extrabold text-xl w-6 text-center flex-none [@media(max-height:700px)]:text-lg">{i + 1}</span>
                      <PlayerAvatar avatarId={p.avatar} size={compactResults ? 26 : 32} fallback={<CatAvatar seed={p.id} size={compactResults ? 26 : 32} state={p.alive ? 'awake' : 'dead'} />} />
                      {/* Redesign 2026-12-02: at compact heights name +
                       *  outcome share one line (5 two-line rows overflowed
                       *  both 675px zoom and 844px phone). */}
                      <span className={`flex-1 min-w-0 ${compactResults ? 'flex items-baseline gap-1.5' : ''}`}>
                        <span className={`block font-extrabold truncate ${compactResults ? 'flex-none' : ''}`}>{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        <span className={`block font-bold text-sm text-[#5C4B33] ${compactResults ? 'text-[12px] truncate' : ''}`}>{p.id === pub.winner ? (p.handCount === null ? (lang === 'vi' ? 'Sống sót' : 'Survived') : d.survived(p.handCount)) : (p.id === joined.playerId ? d.explodedAt(p.explodedTurn ?? 0) : d.explodedAtPlain(p.explodedTurn ?? 0))}</span>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="card-cream !rounded-[28px] p-2 sm:p-3 mt-1 sm:mt-1.5 text-left text-[#2B2016] [@media(max-height:700px)]:p-2">
                  <div className="disp font-extrabold text-lg [@media(max-height:700px)]:text-base">{d.standings}</div>
                  <div className="mt-1 space-y-1 [@media(max-height:700px)]:grid [@media(max-height:700px)]:grid-cols-2 [@media(max-height:700px)]:gap-x-3 [@media(max-height:700px)]:gap-y-0.5 [@media(max-height:700px)]:space-y-0">
                    {[...pub.players].sort((a, b) => b.wins - a.wins).map(p => (
                      <div key={p.id} className="flex items-center gap-2 font-bold text-sm">
                        <span className="flex-1 truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        <span><RollingNumber value={p.wins} ms={450} /></span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-1.5 bg-[#DFF5E3] rounded-2xl px-3 py-1 font-bold text-sm text-[#2B2016] [@media(max-height:700px)]:mt-1">
                    {d.recordTitle}: {d.recordLine(myRecord.w, myRecord.l)}
                  </div>
                  <div className="flex gap-2 mt-2 [@media(max-height:700px)]:mt-1.5">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5 [@media(max-height:700px)]:!py-1.5`} onClick={doShare}>{shareCopied ? d.copied : d.shareResults}</button>
                  </div>
                  {joined.isHost ? (
                    <>
                      <div className="flex gap-2 mt-2 [@media(max-height:700px)]:mt-1.5">
                        {/* M5: with 1 player left the button was dead — the
                         * engine needs 2 connected players to start. Disable
                         * it with the reason, like the lobby start button. */}
                        <button className={`${BTN} btn-amber flex-1 !py-2.5 [@media(max-height:700px)]:!py-1.5`} disabled={connected < MIN_PLAYERS} onClick={() => getNet().startGame()}><span className="inline-flex items-center gap-1.5"><IcoPlay size={15} /> {d.playAgain}</span></button>
                        <button className={`${BTN} bg-[#FFFBef] text-[#2B2016] flex-1 !py-2.5 [@media(max-height:700px)]:!py-1.5`} onClick={() => getNet().playAgain()}>{d.backLobby}</button>
                      </div>
                      {connected < MIN_PLAYERS && <p className="text-center font-bold text-red-600 text-xs mt-1">{d.need2}</p>}
                    </>
                  ) : (
                    <p className="text-center font-bold text-[#B9BCE0] mt-2 sm:mt-4">{d.waiting}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Favor target picker */}
        {favorPick && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setFavorPick(null)}>
            <div className={`${CARD} max-w-xs w-full text-center text-[#2B2016] [@media(max-height:700px)]:p-3`} onClick={e => e.stopPropagation()}>
              <div className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg">{d.favorPickTarget}</div>
              <div className="flex justify-center mt-3 [@media(max-height:700px)]:mt-2"><MeoCard kind={favorPick.kind} name={cardLabel(d, favorPick)} ability={cardAbility(d, favorPick)} size={shortH ? 'md' : 'lg'} /></div>
              <div className="space-y-2 mt-4 [@media(max-height:700px)]:mt-3 [@media(max-height:700px)]:space-y-1.5">
                {others.filter(p => p.alive && (p.handCount ?? 1) > 0).map(p => (
                  <button key={p.id} data-testid="favor-target" data-player-id={p.id} className={`${BTN} btn-amber w-full !py-2.5 [@media(max-height:700px)]:!py-2`} onClick={() => doPlayFavor(p.id)}>
                    <span className="inline-flex items-center gap-2"><PlayerAvatar avatarId={p.avatar} size={28} fallback={<CatAvatar seed={p.id} size={28} />} /> {p.name} · {p.handCount ?? '?'} {d.cards}</span>
                  </button>
                ))}
              </div>
              <button className="font-bold text-sm text-[#8A7B63] underline mt-3 [@media(max-height:700px)]:mt-2" onClick={() => setFavorPick(null)}>{lang === 'vi' ? 'Hủy' : 'Cancel'}</button>
            </div>
          </div>
        )}

        {/* Pair-steal target picker: two matching cats steal a random card */}
        {pairPick && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setPairPick(null)}>
            <div className={`${CARD} max-w-xs w-full text-center text-[#2B2016] [@media(max-height:700px)]:p-3`} onClick={e => e.stopPropagation()}>
              <div className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg">{d.pairTitle}</div>
              <div className="flex justify-center gap-2 mt-3 [@media(max-height:700px)]:mt-2">
                <MeoCard kind="cat" name={cardLabel(d, pairPick.c1)} ability={cardAbility(d, pairPick.c1)} size={shortH ? 'md' : 'lg'} tint={pairPick.c1.variant ? CAT_VARIANT_COLORS[pairPick.c1.variant] : undefined} />
                <MeoCard kind="cat" name={cardLabel(d, pairPick.c2)} ability={cardAbility(d, pairPick.c2)} size={shortH ? 'md' : 'lg'} tint={pairPick.c2.variant ? CAT_VARIANT_COLORS[pairPick.c2.variant] : undefined} />
              </div>
              <div className="space-y-2 mt-4 [@media(max-height:700px)]:mt-3 [@media(max-height:700px)]:space-y-1.5">
                {others.filter(p => p.alive && (p.handCount ?? 1) > 0).map(p => (
                  <button key={p.id} data-testid="pair-target" data-player-id={p.id} className={`${BTN} btn-amber w-full !py-2.5 [@media(max-height:700px)]:!py-2`} onClick={() => doPlayPair(p.id)}>
                    <span className="inline-flex items-center gap-2"><PlayerAvatar avatarId={p.avatar} size={28} fallback={<CatAvatar seed={p.id} size={28} />} /> {p.name} · {p.handCount ?? '?'} {d.cards}</span>
                  </button>
                ))}
              </div>
              <button className="font-bold text-sm text-[#8A7B63] underline mt-3 [@media(max-height:700px)]:mt-2" onClick={() => setPairPick(null)}>{lang === 'vi' ? 'Hủy' : 'Cancel'}</button>
            </div>
          </div>
        )}

        {/* Favor give: I must hand over a card (design MN4 target side).
         *  Redesign 2026-12-02: card size follows hand size + viewport so
         *  the picker never scrolls internally (big hands: sm cards with
         *  the short tag, like the fan — the giver knows their cards). */}
        {pub?.pendingFavor && favorTarget?.id === joined.playerId && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className={`${CARD} max-w-lg w-full text-center max-h-[92vh] overflow-auto text-[#2B2016] [@media(max-height:700px)]:p-3`}>
              <div className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg">{d.favorGiveTitle(favorFrom?.name ?? '')}</div>
              <p className="font-bold text-sm text-[#5C4B33] mt-1 [@media(max-height:700px)]:mt-0.5">{d.favorGiveSub}</p>
              <div className="flex flex-wrap justify-center gap-2 mt-4 [@media(max-height:700px)]:mt-2.5 [@media(max-height:700px)]:gap-1.5" style={myHand.length > 12 ? { zoom: 0.85 } : undefined}>
                {myHand.map(c => {
                  const giveSize = (vp.w < 640 || myHand.length > 7) ? 'sm' as const : 'md' as const;
                  const giveCompact = myHand.length > 7 || vp.w < 360;
                  return (
                  <button key={c.id} data-testid="favor-give-card" data-card-id={c.id} aria-label={cardAriaLabel(d, c)} onClick={() => setFavorGiveId(c.id)}
                    className={`rounded-xl transition ${favorGiveId === c.id ? 'ring-4 ring-[#F5B02E] -translate-y-1' : 'hover:-translate-y-1'}`}>
                    <MeoCard kind={c.kind} name={cardLabel(d, c)} ability={cardAbility(d, c)} size={giveSize} tint={c.kind === 'cat' && c.variant ? CAT_VARIANT_COLORS[c.variant] : undefined} hideAbility={giveCompact} hideBottomName={giveCompact} tag={giveCompact ? cardTag(d, c) : undefined} />
                  </button>
                  );
                })}
              </div>
              <button data-testid="favor-give-btn" className={`${BTN} btn-amber w-full mt-4 [@media(max-height:700px)]:mt-2.5 [@media(max-height:700px)]:!py-2.5`} disabled={!favorGiveId} onClick={doGiveFavor}>{d.favorGiveBtn}</button>
            </div>
          </div>
        )}

        {/* Exploding kitten (design MN5) — I drew it and hold a Defuse */}
        {pub?.pendingExplode?.playerId === joined.playerId && priv?.hasDefuse && !pub.pendingReinsert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'radial-gradient(circle at 50% 30%, #7A1F18, #15122B 75%)' }}>
            <div className="w-full max-w-md text-center text-[#FFF3CF]">
              <p className="disp text-[#F87171] font-extrabold tracking-[0.22em] text-xs">{d.youDrewEyebrow}</p>
              <h2 className="disp font-extrabold text-4xl mt-1 anim-ek-shake [@media(max-height:700px)]:text-3xl">{d.youDrewEK}</h2>
              {/* v60: the Defuse card lands on the kitten and the fuse
               *  goes out — the kitten dims under it, no popup text. */}
              <div className="flex justify-center mt-4 [@media(max-height:700px)]:mt-2.5">
                <span className={`relative inline-block transition-opacity duration-500 ${defuseFly ? 'opacity-40' : ''}`}>
                  <span className="anim-card-fall anim-elim-flash inline-block"><MeoCard kind="exploding" name={d.cardEK} ability={d.abEK} size={shortH ? 'md' : 'lg'} /></span>
                  {defuseFly && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="anim-pop inline-block ring-4 ring-[#0E7C6B] rounded-xl"><MeoCard kind="defuse" name={d.cardDefuse} ability={d.abDefuse} size={shortH ? 'md' : 'lg'} /></span>
                    </span>
                  )}
                </span>
              </div>
              <p className="font-bold mt-4 leading-snug [@media(max-height:700px)]:mt-2.5">{d.ekNoDefuse}</p>
              <p className="font-bold text-sm text-[#B9BCE0] mt-1">{d.ekDefuseHint}</p>
              <button data-testid="defuse-btn" className={`${BTN} btn-green w-full mt-4 !text-xl [@media(max-height:700px)]:mt-2.5`} disabled={defuseFly} onClick={doDefuse}>{d.defuseBtn}</button>
            </div>
          </div>
        )}

        {/* Reinsert (design MN6) */}
        {pub?.pendingReinsert === joined.playerId && priv?.reinsertOptions && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#15122B]/95">
            <div className="w-full max-w-md text-[#FFF3CF]">
              <div className="bg-[#0E7C6B] rounded-2xl px-4 py-3 hard-sm [@media(max-height:700px)]:py-2">
                <div className="disp font-extrabold text-lg flex items-center gap-1.5"><IcoCheck size={18} /> {d.defusedOk}</div>
                <div className="font-bold text-sm">{d.defusedSub}</div>
              </div>
              <h2 className="disp font-extrabold text-3xl mt-4 [@media(max-height:700px)]:text-2xl [@media(max-height:700px)]:mt-2.5">{d.reinsertTitle}</h2>
              <p className="font-bold text-sm text-[#B9BCE0] mt-1">{d.reinsertSub}</p>
              <div className="space-y-2 mt-4 [@media(max-height:700px)]:mt-2.5 [@media(max-height:700px)]:space-y-1.5">
                {priv.reinsertOptions.map(o => (
                  <button key={o.pos} data-testid="reinsert-option" data-pos={o.pos} onClick={() => doReinsert(o.pos)}
                    className={`w-full flex items-center gap-3 bg-[#23233F] border-2 rounded-2xl px-3 py-2.5 text-left push [@media(max-height:700px)]:py-2 ${o.pos === 1 ? 'border-[#F5B02E]' : 'border-[#3D3D63] hover:border-[#F5B02E]'}`}>
                    <span className={`flex-none w-9 h-9 rounded-xl text-white disp font-extrabold flex items-center justify-center border-2 border-[#2B2016] ${o.pos === 1 ? 'bg-[#C23B32]' : 'bg-[#7C4DBD]'}`}>{o.pos}</span>
                    <span className="min-w-0">
                      <span className="block font-extrabold leading-tight">{o.label === 'Trên cùng' ? d.reinsertTop : o.label === 'Lá thứ 2' ? d.reinsert2 : o.label === 'Lá thứ 3' ? d.reinsert3 : o.label === 'Giữa chồng' ? d.reinsertMid : d.reinsertBottom}</span>
                      <span className="block font-bold text-xs text-[#B9BCE0]">{o.label === 'Trên cùng' ? d.reinsertTopSub : o.label === 'Lá thứ 2' ? d.reinsert2Sub : o.label === 'Lá thứ 3' ? d.reinsert3Sub : o.label === 'Giữa chồng' ? d.reinsertMidSub : o.label === 'Dưới đáy' ? d.reinsertBottomSub : ''}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-center font-bold text-sm text-[#B9BCE0] mt-4 [@media(max-height:700px)]:mt-2.5">{d.reinsertFoot(pub.deckCount)}</p>
            </div>
          </div>
        )}

        {/* Peek (design MN7) — redesign 2026-12-02: card size follows the
         *  available width (3 lg cards = 370px overflowed even a 390px
         *  phone); lg ≥374, md ≥320, else sm. */}
        {showPeek && priv?.peekCards && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#15122B]/95">
            <div className="w-full max-w-md text-center text-[#FFF3CF]">
              <p className="disp text-[#67E8F9] font-extrabold tracking-[0.22em] text-xs">{d.peekEyebrow}</p>
              <h2 className="disp font-extrabold text-3xl mt-1 [@media(max-height:700px)]:text-2xl">{d.peekTitle}</h2>
              <p className="font-bold text-sm text-[#B9BCE0] mt-1">{d.peekSub}</p>
              <div className="flex justify-center gap-2 mt-5 [@media(max-height:700px)]:mt-3">
                {priv.peekCards.map((c, i) => {
                  const avail = Math.min(vp.w, 448) - 32;
                  const peekSize = avail >= 374 ? 'lg' as const : avail >= 320 ? 'md' as const : 'sm' as const;
                  return (
                  <div key={c.id + '-' + i} className="anim-card-flip" style={{ animationDelay: `${i * 0.15}s` }}>
                    <MeoCard kind={c.kind} name={cardLabel(d, c)} ability={cardAbility(d, c)} size={peekSize} tint={c.kind === 'cat' && c.variant ? CAT_VARIANT_COLORS[c.variant] : undefined} />
                    <div className="mt-2">
                      <span className={`disp font-extrabold text-xs rounded-full px-2 py-0.5 ${c.kind === 'exploding' ? 'bg-[#C23B32] text-white' : 'bg-[#23233F] text-[#B9BCE0] border border-[#3D3D63]'}`}>{d.peekCardN(i + 1)}{c.kind === 'exploding' ? ` · ${d.peekDanger}` : ''}</span>
                    </div>
                  </div>
                  );
                })}
              </div>
              {priv.peekCards.findIndex(c => c.kind === 'exploding') >= 0 && (
                <div className="mt-4 bg-[#2B1214] border-2 border-[#C23B32] rounded-2xl px-3 py-2 font-bold text-sm text-left [@media(max-height:700px)]:mt-3">
                  {d.peekHint(priv.peekCards.findIndex(c => c.kind === 'exploding') + 1)}
                </div>
              )}
              <button data-testid="peek-close-btn" className={`${BTN} btn-amber w-full mt-5 [@media(max-height:700px)]:mt-3`} onClick={() => setShowPeek(false)}>{d.peekClose}</button>
            </div>
          </div>
        )}

        {/* Elimination scene (design MN5, no-defuse side) — plays
         *  automatically when I explode; there is no preview button. */}
        {(showEliminated && me && !me.alive) && phase === 'playing' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-hidden anim-ek-shake" style={{ background: 'radial-gradient(circle at 50% 30%, #7A1F18, #15122B 75%)' }}>
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="absolute rounded-full" style={{
                left: `${8 + ((i * 71) % 84)}%`, top: `${55 + ((i * 41) % 32)}%`,
                width: 6 + (i % 3) * 4, height: 6 + (i % 3) * 4,
                background: ['#F5B02E', '#FB923C', '#C23B32', '#FDE68A'][i % 4],
                animation: `fall ${1.1 + (i % 4) * 0.3}s linear ${i * 0.06}s both`,
              }} />
            ))}
            <div className="relative w-full max-w-md text-center text-[#FFF3CF]">
              <h2 className="disp font-extrabold text-4xl anim-ek-shake [@media(max-height:700px)]:text-3xl">{d.eliminatedTitle}</h2>
              <div className="flex justify-center mt-4 [@media(max-height:700px)]:mt-2.5"><span className="anim-card-fall anim-elim-flash inline-block"><MeoCard kind="exploding" name={d.cardEK} ability={d.abEK} size={shortH ? 'md' : 'lg'} /></span></div>
              <div className="flex justify-center mt-3 [@media(max-height:700px)]:mt-2"><PlayerAvatar avatarId={pub?.players.find(x => x.id === joined.playerId)?.avatar} size={shortH ? 64 : 96} fallback={<CatAvatar seed={joined.playerId} size={shortH ? 64 : 96} state="dead" />} /></div>
              <p className="font-bold mt-4 leading-snug [@media(max-height:700px)]:mt-2.5">{d.eliminatedSub}</p>
              <button className={`${BTN} btn-amber w-full mt-5 [@media(max-height:700px)]:mt-3`} onClick={() => { setShowEliminated(false); }}>{d.keepWatching}</button>
            </div>
          </div>
        )}

        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={MEO_REACTIONS} />
      </div>
    </div>
  );
}
