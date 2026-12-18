import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { RollingNumber, flyTo, shake, haptic, stagger, TurnDot } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel, IcoCard, IcoCheck, IcoHeart, IcoMic, IcoTrophy, IcoClose, IcoEquals, IcoSwap, IcoRedraw } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { legalPlays, MIN_PLAYERS, MAX_PLAYERS, GUESSABLE, CARD_VALUE, CARD_COUNT, tokensFor } from '../../../../games/love-letter/logic';
import type { LastPlay } from '../../../../games/love-letter/logic';
import { LL_ART } from '../../platform/art';
import type { Card, CardKind } from '../../../../games/love-letter/logic';

const SESSION_KEY = 'ct_guest_session:love-letter';
const LL_REACTIONS = ['💌', '😱', '🙏', '🤔', '👍', '👸', '👑', '🎉'];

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
  // v60: a tick cue on each of the last 5 seconds of the turn timer.
  useEffect(() => { if (secs !== null && secs <= 5 && secs > 0) sfx('tick', muted); }, [secs, muted]);
  if (secs === null || secs === undefined) return null;
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base ${dark ? 'bg-[#23233F] border-2 border-[#3D3D63] text-[#F5B02E]' : 'bg-[#FFFBef] hard-xs text-[#2B2016]'}`}>{label}</span>;
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const CARD = 'card-cream p-4 sm:p-5 text-[#2B2016]';

/* ---------- Love Letter cards (CSS art, same chunky style as the platform).
 *  Card names stay in English — they are the original game's names. ---------- */
/* Design band colors (v57, boards 01/06): the art SVGs already carry the
 * design gradients — these colors paint the name/effect band, the
 * discard chips and the guess rows. */
const CARD_COLORS: Record<CardKind, string> = {
  spy: '#0F766E', guard: '#2563EB', priest: '#7C3AED', baron: '#E07B39', handmaid: '#0D9488',
  prince: '#EA580C', chancellor: '#0E7490', king: '#B91C1C', countess: '#C0397A', princess: '#D63A6B',
};
const CARD_NAMES: Record<CardKind, string> = {
  spy: 'Spy', guard: 'Guard', priest: 'Priest', baron: 'Baron', handmaid: 'Handmaid',
  prince: 'Prince', chancellor: 'Chancellor', king: 'King', countess: 'Countess', princess: 'Princess',
};
const CARD_EFFECTS = (d: any): Record<CardKind, string> => ({
  spy: d.effSpy, guard: d.effGuard, priest: d.effPriest, baron: d.effBaron, handmaid: d.effHandmaid,
  prince: d.effPrince, chancellor: d.effChancellor, king: d.effKing, countess: d.effCountess, princess: d.effPrincess,
});
/* Batch 5: the card face prints a SHORT effect (the full text lives in
 * the guide) — the full strings were line-clamp-truncated with an
 * ellipsis on every hand card ("Đoán 1 lá (trừ Guard) trên ta…"). */
const CARD_EFFECTS_SHORT = (d: any): Record<CardKind, string> => ({
  spy: d.effShortSpy, guard: d.effShortGuard, priest: d.effShortPriest, baron: d.effShortBaron, handmaid: d.effShortHandmaid,
  prince: d.effShortPrince, chancellor: d.effShortChancellor, king: d.effShortKing, countess: d.effShortCountess, princess: d.effShortPrincess,
});
/** Uno-hotfix: the remaining emoji that acted as icons are inline SVG
 *  (letter / shield / speaker), same size as the glyph they replace.
 *  Reactions + quick-chat text are player-sent content and keep theirs. */
function IcoLetter({ size = 24, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <rect x="2" y="5" width="20" height="14" rx="2" fill="#FFFBEF" stroke="#2B2016" strokeWidth="1.5" />
      <path d="M3.5 7.5 L12 13.5 L20.5 7.5" fill="none" stroke="#DB2777" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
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
/** Illustrated card face (design v48). The artwork is the design's
 *  flat-style animal portrait per card; the Spy reuses the Spyfall
 *  portrait and the Chancellor panda is drawn in the same style. The
 *  values, names and counts are the 2019 edition, not the design's
 *  2012 numbering. Layout: art fills the card, value badge top-left,
 *  name + effect in a band at the bottom (the design's card layout). */
function LLCardFace({ card, d, size = 'md', hideEffect = false }: { card: Card; d: any; size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'; hideEffect?: boolean }) {
  // v58.1: 'xxs' (28x40) is for the final-hand recap rows at 6p — the xs
  // card (48px tall) drove each row to ~52px and the phone round-end
  // overflowed by ~56px. The recap row names the card in text, so the
  // tiny art + value badge suffice.
  const box = size === 'xl' ? 'w-[116px] h-[168px]' : size === 'lg' ? 'w-[92px] h-[134px]' : size === 'sm' ? 'w-[46px] h-[66px]' : size === 'xs' ? 'w-[34px] h-[48px]' : size === 'xxs' ? 'w-[28px] h-[40px]' : 'w-[76px] h-[112px]';
  const val = size === 'sm' ? 'text-sm w-5 h-5' : size === 'xs' || size === 'xxs' ? 'text-[10px] w-4 h-4' : size === 'xl' ? 'text-xl w-8 h-8' : size === 'lg' ? 'text-lg w-7 h-7' : 'text-base w-6 h-6';
  const nm = size === 'sm' || size === 'xs' || size === 'xxs' ? 'hidden' : size === 'xl' ? 'text-[13px]' : size === 'lg' ? 'text-[11px]' : (CARD_NAMES[card.kind].length > 8 ? 'text-[7px] tracking-tight' : 'text-[9px]');
  const eff = CARD_EFFECTS_SHORT(d)[card.kind];
  return (
    <span className={`relative inline-flex flex-none flex-col rounded-xl border-[3px] border-[#2B2016] overflow-hidden ${box}`} style={{ background: CARD_COLORS[card.kind] }}>
      <img src={LL_ART[card.kind]} alt="" className="relative w-full flex-1 min-h-0 object-cover" draggable={false} />
      <span className={`absolute top-1 left-1 disp font-extrabold ${val} leading-none rounded-full bg-white/95 text-[#2B2016] flex items-center justify-center flex-none shadow`}>{card.value}</span>
      {size !== 'sm' && size !== 'xs' && size !== 'xxs' && (
        <span className="relative px-1 pt-1 pb-1.5">
          <span className={`block disp font-extrabold ${nm} leading-none text-white drop-shadow-[0_1px_0_rgba(0,0,0,0.35)] uppercase text-center truncate`}>{CARD_NAMES[card.kind]}</span>
          {!hideEffect && <span className="mx-0.5 mt-1 rounded-md bg-white/95 px-1 py-0.5 text-[7.5px] leading-[1.15] font-bold text-[#2B2016] text-center line-clamp-3">{eff}</span>}
        </span>
      )}
    </span>
  );
}
function LLCardBack({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'lg' ? 'w-[92px] h-[134px]' : size === 'sm' ? 'w-[46px] h-[66px]' : 'w-[76px] h-[112px]';
  return (
    <span className={`relative inline-flex flex-none items-center justify-center rounded-xl border-[3px] border-[#2B2016] ${box}`} style={{ background: '#D63A6B' }}>
      <span className="absolute inset-x-[7px] top-1/2 -translate-y-1/2 h-[46%] bg-white/90 rounded-[50%] rotate-[-24deg]" />
      <span className="relative flex items-center justify-center"><IcoLetter size={24} /></span>
    </span>
  );
}
/** Bottom art strip (laptop only, v58): all 10 card faces fanned along
 *  the bottom edge — fills the dead plum space with art, no text.
 *  `hidden lg:flex` so the phone layout is untouched. The sm size shows
 *  art + value badge only (name/effect band is hidden at sm). End cards
 *  sit at translate-y-1, not -2: at -2 their rotated corners overhung
 *  the 800px laptop viewport by 1px (scrollHeight 801). */
function LLCardStrip({ d }: { d: any }) {
  const fan: { kind: CardKind; cls: string }[] = [
    { kind: 'spy', cls: 'rotate-[-14deg] translate-y-1' },
    { kind: 'guard', cls: 'rotate-[-11deg] translate-y-1' },
    { kind: 'priest', cls: 'rotate-[-8deg]' },
    { kind: 'baron', cls: 'rotate-[-5deg] -translate-y-0.5' },
    { kind: 'handmaid', cls: 'rotate-[-2deg] -translate-y-1' },
    { kind: 'prince', cls: 'rotate-[2deg] -translate-y-1' },
    { kind: 'chancellor', cls: 'rotate-[5deg] -translate-y-0.5' },
    { kind: 'king', cls: 'rotate-[8deg]' },
    { kind: 'countess', cls: 'rotate-[11deg] translate-y-1' },
    { kind: 'princess', cls: 'rotate-[14deg] translate-y-1' },
  ];
  return (
    <div aria-hidden className="hidden lg:flex [@media(max-height:760px)]:!hidden justify-center items-end -space-x-2 px-6 pt-2 pb-3">
      {fan.map(f => (
        <span key={f.kind} className={f.cls}>
          <LLCardFace card={{ id: `strip-${f.kind}`, kind: f.kind, value: CARD_VALUE[f.kind] }} d={d} size="sm" hideEffect />
        </span>
      ))}
    </div>
  );
}
/** A tiny value chip for a face-up discard pile. */
function DiscardChips({ pile, dark = false }: { pile: Card[]; dark?: boolean }) {
  if (!pile.length) return <span className={`font-bold text-xs ${dark ? 'text-[#F3C6D8]' : 'text-[#8A7B63]'}`}>—</span>;
  return (
    <span className="inline-flex flex-wrap gap-0.5">
      {pile.map((c, i) => (
        <span key={c.id + '-' + i} className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-md border border-[#2B2016] text-[10px] font-extrabold text-white" style={{ background: CARD_COLORS[c.kind] }} title={CARD_NAMES[c.kind]}>{c.value}</span>
      ))}
    </span>
  );
}

/** v60 HeartBreak: a pure-CSS heart (.ll-heart, index.css) that pops and
 *  shatters into 3 small shards flying out — the elimination cue for a
 *  Guard hit / Baron loss / Princess out. No emoji: the heart is CSS art
 *  and the shards are CSS hearts too. */
function HeartBreak() {
  return (
    <span data-testid="heart-break" className="relative inline-flex items-center justify-center w-12 h-12" aria-hidden>
      <span className="anim-heart-break absolute inset-0 flex items-center justify-center"><span className="ll-heart" /></span>
      <span className="anim-heart-shard absolute left-1/2 top-1/2" style={{ '--dx': '-22px', '--dy': '-18px', '--rr': '-50deg' } as CSSProperties}><span className="ll-heart" style={{ transform: 'rotate(-45deg) scale(.45)' }} /></span>
      <span className="anim-heart-shard absolute left-1/2 top-1/2" style={{ '--dx': '20px', '--dy': '-20px', '--rr': '45deg' } as CSSProperties}><span className="ll-heart" style={{ transform: 'rotate(-45deg) scale(.45)' }} /></span>
      <span className="anim-heart-shard absolute left-1/2 top-1/2" style={{ '--dx': '2px', '--dy': '20px', '--rr': '120deg' } as CSSProperties}><span className="ll-heart" style={{ transform: 'rotate(-45deg) scale(.4)' }} /></span>
    </span>
  );
}

/** Final-hands list (boards 05/09, "BÀI CUỐI CÙNG"): one compact row per
 *  player — the card they held at the end of the round, or BỊ LOẠI.
 *  Winners first, winner row ringed amber. Shared by round-end and results.
 *  v60: each final card flips in (cardFlip) staggered by its VALUE —
 *  lowest first, ~300ms apart — so the reveal reads low → high. */
function FinalHandRows({ pub, playerName, d }: { pub: Pub; playerName: (id?: string | null) => string; d: any }) {
  const hands = pub.roundResult?.hands ?? {};
  const rows = [
    ...pub.players.filter(p => pub.roundWinners.includes(p.id)),
    ...pub.players.filter(p => !pub.roundWinners.includes(p.id)),
  ];
  // Flip order = card value ascending (rows stay winners-first; only the
  // flip timing follows the value).
  const valueRank = new Map<string, number>();
  [...rows].filter(p => hands[p.id]).sort((a, b) => hands[a.id].value - hands[b.id].value)
    .forEach((p, i) => valueRank.set(p.id, i));
  return (
    <div className="mt-1 space-y-0 [@media(max-height:700px)]:grid [@media(max-height:700px)]:grid-cols-2 [@media(max-height:700px)]:gap-1">
      {rows.map((p, ri) => {
        const card = hands[p.id];
        // Uno-hotfix: an eliminated player has no final hand in
        // roundResult.hands — but knockOut() discards their hand
        // face-up into their discard pile, so the last discard IS the
        // card they held when eliminated. Show it as the row thumbnail
        // (no "holds" text: they no longer hold it).
        const elimCard = !card && !p.inRound ? p.discardPile[p.discardPile.length - 1] : undefined;
        const thumb = card ?? elimCard;
        const isWinner = pub.roundWinners.includes(p.id);
        return (
          <div key={p.id} data-testid={isWinner ? 'winner-hand-row' : undefined} data-player-id={p.id} className={`flex items-center gap-2 [@media(max-height:700px)]:gap-1 rounded-2xl px-2 [@media(max-height:700px)]:px-1.5 py-0 ${isWinner ? 'bg-[#6B2253] ring-2 ring-[#F5B02E]' : 'bg-[#2A0A1E]/60'} ${!thumb ? 'opacity-60' : ''}`}>
            <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={20} fallback={<MouseAvatar seed={p.id} size={20} state={card ? 'awake' : 'dead'} />} /></span>
            <span className="flex-1 min-w-0 text-left">
              <span className="block font-extrabold text-sm [@media(max-height:700px)]:text-[12px] truncate text-[#FFFBEF]">{p.name}</span>
              {card && <span className="block font-bold text-xs [@media(max-height:700px)]:text-[10px] leading-tight text-[#F5C6DD]">{d.holdsCard(CARD_NAMES[card.kind], card.value)}</span>}
            </span>
            {thumb && (
              <span className="anim-card-flip inline-block" style={{ animationDelay: stagger(valueRank.get(p.id) ?? ri, 110) }}>
                <LLCardFace card={thumb} d={d} size="xxs" />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  // Redesign 2026-12-02 (LL-Guide): no-scroll guide — the 10 cards of the
  // 2019 edition with their full effect text (the design board's 8-card /
  // 16-card classic list is the wrong edition and scrolls 1560px). Laptop
  // shows all 10 in a 2-column grid; phone/zoom pages 5 + 5 so the full
  // text fits one screen at 312×675 without truncation.
  const [page, setPage] = useState(0);
  const kinds = Object.keys(CARD_NAMES) as CardKind[];
  const row = (k: CardKind) => (
    <div key={k} data-testid="help-card" data-card-kind={k} className="flex items-center gap-2 rounded-2xl border-2 border-[#6B2253] bg-[#2A0A1E]/60 px-2 py-1.5">
      <LLCardFace card={{ id: k, kind: k, value: CARD_VALUE[k] }} d={d} size="xs" />
      <span className="flex-1 min-w-0 text-left">
        <span className="block font-extrabold text-[12px] leading-tight">{CARD_NAMES[k]} <span className="text-[#F5C6DD]">×{CARD_COUNT[k]}</span></span>
        <span className="block font-bold text-[10px] text-[#F3C6D8] leading-[1.2]">{CARD_EFFECTS(d)[k]}</span>
      </span>
      <span className="flex-none w-6 h-6 rounded-full text-white text-xs font-extrabold flex items-center justify-center" style={{ background: CARD_COLORS[k] }}>{CARD_VALUE[k]}</span>
    </div>
  );
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3" onClick={onClose}>
      <div data-testid="help-modal" className="w-full max-w-3xl max-h-[calc(100dvh-1.5rem)] overflow-hidden rounded-[24px] border-[3px] border-[#2B2016] hard text-[#FFFBEF] lg:grid lg:grid-cols-[250px_1fr]" style={{ background: '#3D1230' }} onClick={e => e.stopPropagation()}>
        <div className="px-4 pt-3 lg:p-5 lg:flex lg:flex-col lg:justify-center lg:text-center">
          <h2 className="disp font-extrabold text-xl lg:text-3xl leading-none">{d.cardsRefTitle}</h2>
          <p className="font-bold text-xs lg:text-sm text-[#F5C6DD] mt-1">{d.cardsRefSub}</p>
          <p className="font-bold text-[11px] lg:text-[13px] leading-snug text-[#FFF3CF] mt-2 rounded-2xl border border-[#F5B02E]/60 bg-[#2A0A1E]/60 px-2.5 py-1.5">{d.cardsRefHint}</p>
          <div aria-hidden className="hidden lg:flex justify-center items-end -space-x-2 mt-5">
            <span className="rotate-[-10deg] translate-y-1"><LLCardFace card={{ id: 'guide-guard', kind: 'guard', value: 1 }} d={d} size="sm" hideEffect /></span>
            <span className="rotate-[-3deg]"><LLCardFace card={{ id: 'guide-handmaid', kind: 'handmaid', value: 4 }} d={d} size="sm" hideEffect /></span>
            <span className="z-10 -translate-y-1"><LLCardFace card={{ id: 'guide-princess', kind: 'princess', value: 9 }} d={d} size="sm" hideEffect /></span>
            <span className="rotate-[5deg]"><LLCardFace card={{ id: 'guide-king', kind: 'king', value: 7 }} d={d} size="sm" hideEffect /></span>
            <span className="rotate-[11deg] translate-y-1"><LLCardFace card={{ id: 'guide-spy', kind: 'spy', value: 0 }} d={d} size="sm" hideEffect /></span>
          </div>
        </div>
        <div className="px-3 pb-3 lg:p-4 lg:pl-0">
          <div className="lg:hidden flex flex-col gap-1.5">
            {kinds.slice(page * 5, page * 5 + 5).map(row)}
          </div>
          <div className="hidden lg:grid grid-cols-2 gap-1.5">
            {kinds.map(row)}
          </div>
          <div className="lg:hidden flex items-center justify-center gap-3 mt-2">
            <button data-testid="help-prev" className="w-9 h-9 rounded-full bg-[#2A0A1E] border-2 border-[#6B2253] font-extrabold push disabled:opacity-30" disabled={page === 0} onClick={() => setPage(0)} aria-label="←">‹</button>
            <span className="flex gap-1.5">{[0, 1].map(i => <span key={i} className={`w-2.5 h-2.5 rounded-full ${page === i ? 'bg-[#F5B02E]' : 'bg-[#6B2253]'}`} />)}</span>
            <button data-testid="help-next" className="w-9 h-9 rounded-full bg-[#2A0A1E] border-2 border-[#6B2253] font-extrabold push disabled:opacity-30" disabled={page === 1} onClick={() => setPage(1)} aria-label="→">›</button>
          </div>
          <button className={`${BTN} btn-amber w-full mt-2 !py-2.5`} onClick={onClose}>OK</button>
        </div>
      </div>
    </div>
  );
}

export default function LoveLetterApp() {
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
  const [myRecord, setMyRecord] = useState<{ w: number; l: number; tokens: number }>({ w: 0, l: 0, tokens: 0 });
  // Round-end hold (like Uno's results hold): when a round ends, keep
  // the table visible ~2.5s so the final play/elimination is seen
  // before the round-end screen jumps in.
  const [roundEndHold, setRoundEndHold] = useState(false);
  useEffect(() => {
    if (pub?.phase !== 'roundEnd') return;
    setRoundEndHold(true);
    const t = setTimeout(() => setRoundEndHold(false), 2500);
    return () => clearTimeout(t);
  }, [pub?.phase, pub?.round]);
  // Chancellor feedback (v57): the engine already returns the 2 unkept
  // cards to the deck bottom — this just makes it VISIBLE: when a
  // Chancellor resolves, two card-backs fly to the draw pile and the
  // pile pulses for ~1.8s.
  const [chancellorFx, setChancellorFx] = useState(false);
  // Fire when the (player, outcome) pair BECOMES (anyone, 'chancellor'):
  // the engine mutates the same lastPlay object (outcome 'none' ->
  // 'chancellor'), so a reference dep would never re-fire; and a bot
  // that plays + resolves in one broadcast has no intermediate 'none'
  // render, so the guard must compare the full pair, not the outcome
  // alone. Every play creates a fresh lastPlay first, so the pair always
  // changes between two Chancellor resolutions.
  // v58.1 STALE BUG: the old code only ever set the fx TRUE here — the
  // 1800ms timeout that clears it was cancelled by this effect's own
  // cleanup whenever a new play landed within 1.8s (e.g. the round
  // ending right after a Chancellor), leaving chancellorFx stuck true
  // into the NEXT round ("Qua ván mới vẫn có hiệu ứng"). Now a pair
  // change to anything but chancellor explicitly clears it.
  const prevPairRef = useRef('');
  useEffect(() => {
    const lp = pub?.lastPlay;
    const pair = lp ? `${lp.by}:${lp.outcome}` : '';
    const prev = prevPairRef.current;
    prevPairRef.current = pair;
    if (pair === prev) return;
    if (!lp || lp.outcome !== 'chancellor') { setChancellorFx(false); return; }
    setChancellorFx(true);
    const t = setTimeout(() => setChancellorFx(false), 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.lastPlay?.outcome, pub?.lastPlay?.by]);
  // v58.1: the fx belongs to the round that played the Chancellor —
  // a new round always starts with it cleared, no matter what the
  // last play of the previous round was.
  useEffect(() => { setChancellorFx(false); }, [pub?.round]);
  // Target/guess picker for the open card effect (mine only).
  const [pickOpen, setPickOpen] = useState(false);
  // Chancellor keep-one picker (mine only).
  const [chancellorOpen, setChancellorOpen] = useState(false);
  const [keepPick, setKeepPick] = useState<string | null>(null);
  const [pickTarget, setPickTarget] = useState<string | null>(null);
  const [pickGuess, setPickGuess] = useState<CardKind | null>(null);
  // Priest peek modal: shown once per new peek.
  const [peekOpen, setPeekOpen] = useState(false);
  const peekKeyRef = useRef('');
  // Elimination verdict (v50): staged per market research — brief red pulse on
  // the eliminated seat, face-up hand, one-line cause, then spectate.
  const [elimOpen, setElimOpen] = useState(false);
  const [elimInfo, setElimInfo] = useState<{ cause: string; mark: React.ReactNode; cards: Card[] } | null>(null);
  const [elimFlashId, setElimFlashId] = useState<string | null>(null);
  const prevInRoundRef = useRef<boolean | null>(null);
  const myHandRef = useRef<Card[]>([]);
  // Optimistic UI: the played card fades out at once (6s fallback).
  const [optPlayed, setOptPlayed] = useState<string | null>(null);
  useEffect(() => { if (!optPlayed) return; const t = setTimeout(() => setOptPlayed(null), 6000); return () => clearTimeout(t); }, [optPlayed]);
  const [linkCopied, setLinkCopied] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  useEffect(() => { setOptPlayed(null); setPickOpen(false); setPickTarget(null); setPickGuess(null); setChancellorOpen(false); setKeepPick(null); setElimOpen(false); }, [pub?.phase]);
  useEffect(() => {
    if (optPlayed && priv && !priv.myHand.some(c => c.id === optPlayed)) setOptPlayed(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub, priv]);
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
  // One click guard PER control: a single shared 500ms guard swallowed
  // a rapid tap on a different control (e.g. Add Bot, then a turn-time
  // pill within 500ms did nothing with no feedback).
  const addBotGuard = useRef(0);
  const turnSecondsGuard = useRef(0);
  const quickModeGuard = useRef(0);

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
      }, 'love-letter');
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
      const won = pub.sessionWinner === joined.playerId;
      const myTokens = pub.players.find(p => p.id === joined.playerId)?.tokens ?? 0;
      setMyRecord(r => ({ w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1), tokens: myTokens }));
      sfx(won ? 'win' : 'lose', muted);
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

  // Auto-open the target picker when an effect of mine opens; show the
  // Priest peek modal once per new peek.
  const myPending = pub?.phase === 'playing' && pub.pendingAction?.actorId === joined?.playerId ? pub.pendingAction : null;
  useEffect(() => { if (myPending && myPending.type !== 'chancellor') setPickOpen(true); }, [myPending?.type, myPending?.actorId]);
  useEffect(() => { if (myPending?.type === 'chancellor') setChancellorOpen(true); }, [myPending?.type, myPending?.actorId]);
  useEffect(() => {
    const seen = priv?.mySeen;
    if (!seen) return;
    const key = seen.targetId + ':' + seen.card.id;
    if (peekKeyRef.current !== key) { peekKeyRef.current = key; setPeekOpen(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priv?.mySeen]);
  useEffect(() => { if (phase !== 'playing') setPeekOpen(false); }, [phase]);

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
      }, 'love-letter', getNet().getBrokerUrl?.());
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
  const myHand = priv?.myHand ?? [];
  // The engine enforces the Countess rule; the UI mirrors it so the
  // forced card is obvious before the tap.
  const playableIds = new Set(legalPlays({} as any, { hand: myHand } as any).map(c => c.id));
  const forcedCountess = myTurn && myHand.some(c => c.kind === 'countess') && myHand.some(c => c.kind === 'king' || c.kind === 'prince');
  const canPlay = (c: Card) => myTurn && !myPending && playableIds.has(c.id) && optPlayed !== c.id;
  const doPlay = (card: Card, el?: HTMLElement | null) => {
    // v60: the card flies from the hand to the table centre (then the
    // optimistic fade takes it out of the hand) — play cue + haptic.
    sfx('play', muted);
    haptic('play', muted);
    const fromEl = el ?? document.querySelector(`[data-card-id="${card.id}"]`);
    if (fromEl && tableCentreRef.current) {
      void flyTo(fromEl, tableCentreRef.current, (
        <span data-testid="play-fly"><LLCardFace card={card} d={d} size="sm" /></span>
      ), 600);
    }
    setOptPlayed(card.id);
    getNet().nightAction('playCard', undefined, { cardId: card.id });
  };
  const validTargets = (pub?.players ?? []).filter(p => {
    if (!p.inRound || p.protected) return false;
    if (p.id === joined?.playerId) return myPending?.type === 'prince';
    return true;
  });
  const submitTarget = (targetId: string, guess?: CardKind | null) => {
    if (myPending?.type === 'guard' && !guess) return;
    getNet().nightAction('chooseTarget', undefined, { targetId, ...(guess ? { guess } : {}) });
    setPickOpen(false); setPickTarget(null); setPickGuess(null);
  };
  const doChooseTarget = () => {
    if (!pickTarget) return;
    submitTarget(pickTarget, pickGuess);
  };
  // Redesign 2026-12-02 (fewer taps): a completed selection submits at
  // once — a non-Guard target tap fires immediately, and for the Guard
  // the second of (target, guess) fires. The confirm button stays as a
  // fallback for anyone who reopens the picker mid-choice.
  const onPickTarget = (id: string) => {
    setPickTarget(id);
    if (myPending?.type !== 'guard') submitTarget(id);
    else if (pickGuess) submitTarget(id, pickGuess);
  };
  const onPickGuess = (k: CardKind) => {
    setPickGuess(k);
    if (pickTarget) submitTarget(pickTarget, k);
  };

  /* ---------- v60 effects (platform/motion.tsx + transport/sound.ts) ---------- */
  const tableCentreRef = useRef<HTMLDivElement | null>(null);
  const handRef = useRef<HTMLDivElement | null>(null);
  const drawPileRef = useRef<HTMLDivElement | null>(null);
  // Elimination cue: Guard hit / Baron loss / Princess out. Renders a
  // flipped revealed card + HeartBreak on the eliminated seat.
  const [elimFx, setElimFx] = useState<{ id: string; kind: 'guard' | 'baron' | 'princess'; key: string; card: Card | null } | null>(null);
  // Baron clash: two cards slide together, the lower one flips face-up.
  const [baronFx, setBaronFx] = useState<{ key: string; actorId: string; targetId: string; loserId: string | null; loserCard: Card | null } | null>(null);
  // Players who already took their turn this round (TurnDot 'done').
  const [actedIds, setActedIds] = useState<string[]>([]);
  const prevTurnIdRef = useRef<string | null>(null);
  const prevRoundRef = useRef<number>(1);
  const lastPlayKeyRef = useRef('');
  const elimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const baronTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Priest peek: the seen card shows face-up, then flips back over.
  const [peekFaceUp, setPeekFaceUp] = useState(true);
  useEffect(() => {
    if (!peekOpen) return;
    setPeekFaceUp(true);
    sfx('flip', muted);
    const t = setTimeout(() => { setPeekFaceUp(false); sfx('flip', muted); }, 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peekOpen]);
  // Turn tracking for TurnDot: whoever held the turn before it moved has
  // acted; a new round clears the set.
  useEffect(() => {
    const r = pub?.round ?? 1;
    if (r !== prevRoundRef.current) {
      prevRoundRef.current = r;
      prevTurnIdRef.current = pub?.turn ?? null;
      setActedIds([]);
      return;
    }
    const prev = prevTurnIdRef.current;
    const cur = pub?.turn ?? null;
    if (prev && cur && prev !== cur) setActedIds(a => (a.includes(prev) ? a : [...a, prev]));
    prevTurnIdRef.current = cur;
  }, [pub?.turn, pub?.round]);
  // Draw: my hand grows 1 -> 2 (turn draw) or 1 -> 3 (Chancellor draws 2)
  // — a card-back flies from the draw pile into my hand. pub (turn) and
  // priv (hand) arrive in separate messages and EITHER may land first, so
  // a bare prev-length check swallows the draw when priv lands first: the
  // growth is remembered in pendingDrawRef and the flight fires the moment
  // the turn flag is also true, whichever order the two arrive in.
  const prevHandLenRef = useRef(0);
  const pendingDrawRef = useRef(false);
  useEffect(() => {
    const len = myHand.length;
    const prev = prevHandLenRef.current;
    prevHandLenRef.current = len;
    if (len > prev && prev >= 1) pendingDrawRef.current = true;
    if (phase !== 'playing' || len === 0) { pendingDrawRef.current = false; return; }
    if (!myTurn) return;
    if (pendingDrawRef.current) {
      pendingDrawRef.current = false;
      sfx('draw', muted);
      haptic('tap', muted);
      if (drawPileRef.current && handRef.current) {
        void flyTo(drawPileRef.current, handRef.current, (
          <span data-testid="draw-fly"><LLCardBack size="sm" /></span>
        ), 600);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myHand.length, myTurn, phase]);
  // Resolved plays: Guard hit / Baron compare / Princess out. The engine
  // mutates lastPlay in place for Chancellor, so the deps are the
  // outcome/by/target strings (like the chancellorFx effect), and a key
  // ref guards against re-firing on re-renders.
  useEffect(() => {
    const lp = pub?.lastPlay;
    const key = lp ? `${lp.by}:${lp.card}:${lp.outcome}:${lp.targetId ?? ''}:${lp.guess ?? ''}` : '';
    if (!key || key === lastPlayKeyRef.current) return;
    lastPlayKeyRef.current = key;
    if (phase !== 'playing' || !lp) return;
    // A knocked-out player's hand lands face-up in their discard pile,
    // so the last discard IS the revealed/losing card.
    const loserCardOf = (id: string | undefined) => {
      if (!id) return null;
      const p = pub?.players.find(x => x.id === id);
      return p?.discardPile?.length ? p.discardPile[p.discardPile.length - 1] : null;
    };
    let elim: { id: string; kind: 'guard' | 'baron' | 'princess' } | null = null;
    let baron: { actorId: string; targetId: string; loserId: string | null } | null = null;
    if (lp.card === 'baron' && (lp.outcome === 'win' || lp.outcome === 'lose' || lp.outcome === 'tie')) {
      const loserId = lp.outcome === 'win' ? lp.targetId : lp.outcome === 'lose' ? lp.by : null;
      baron = { actorId: lp.by, targetId: lp.targetId ?? '', loserId: loserId ?? null };
      if (loserId) elim = { id: loserId, kind: 'baron' };
    } else if (lp.outcome === 'hit') {
      if (lp.targetId) elim = { id: lp.targetId, kind: 'guard' };
    } else if (lp.outcome === 'princess') {
      const id = lp.card === 'princess' ? lp.by : lp.targetId;
      if (id) elim = { id, kind: 'princess' };
    }
    if (baron) {
      sfx('flip', muted);
      setBaronFx({ key, ...baron, loserCard: baron.loserId ? loserCardOf(baron.loserId) : null });
      if (baronTimerRef.current) clearTimeout(baronTimerRef.current);
      baronTimerRef.current = setTimeout(() => setBaronFx(b => (b?.key === key ? null : b)), 2000);
    }
    if (elim) {
      if (elim.kind === 'guard') { sfx('flip', muted); sfx('elim', muted); }
      else if (elim.kind === 'princess') sfx('elim', muted);
      setElimFx({ ...elim, key, card: loserCardOf(elim.id) });
      if (elimTimerRef.current) clearTimeout(elimTimerRef.current);
      elimTimerRef.current = setTimeout(() => setElimFx(e => (e?.key === key ? null : e)), 1800);
      shake(document.querySelector(`[data-testid="opp-tile"][data-player-id="${elim.id}"]`), elim.kind === 'baron' ? 'small' : 'medium');
      if (elim.id === joined?.playerId) haptic('big', muted);
      else if (lp.by === joined?.playerId) haptic('play', muted);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.lastPlay?.outcome, pub?.lastPlay?.by, pub?.lastPlay?.targetId, pub?.lastPlay?.card, pub?.lastPlay?.guess, phase]);
  // Round end: a heart flies from each winner's final hand into the
  // standings, with a rising chime per heart.
  useEffect(() => {
    if (phase !== 'roundEnd' || roundEndHold || !pub) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    pub.roundWinners.forEach((wid, i) => {
      timers.push(setTimeout(() => {
        const fromEl = document.querySelector(`[data-testid="winner-hand-row"][data-player-id="${wid}"]`);
        const toEl = document.querySelector('[data-testid="standings-panel"]');
        if (fromEl && toEl) void flyTo(fromEl, toEl, (<span data-testid="heart-fly"><span className="ll-heart" /></span>), 600);
        sfx('chime-up', muted, i);
      }, 350 + i * 350));
    });
    if (pub.roundWinners.includes(joined?.playerId ?? '')) haptic('big', muted);
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundEndHold, pub?.round]);

  /* ---------- shared bits ---------- */
  // v57: every in-game screen is dark plum (no cream lobby/table).
  const tone = 'navy' as const;
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const turnPlayer = pub?.players.find(p => p.id === pub?.turn);
  const pendingActor = pub?.players.find(p => p.id === pub?.pendingAction?.actorId);
  const mySeen = priv?.mySeen ?? null;

  const playText = (lp: LastPlay | null | undefined): string | null => {
    if (!lp) return null;
    const by = playerName(lp.by);
    const cardName = CARD_NAMES[lp.card];
    const tgt = lp.targetId ? playerName(lp.targetId) : '';
    const guessName = lp.guess ? CARD_NAMES[lp.guess] : '';
    switch (lp.outcome) {
      case 'hit': return `${d.playedCard(by, cardName)} — ${d.guardHit(tgt, guessName)}`;
      case 'miss': return `${d.playedCard(by, cardName)} — ${d.guardMiss(tgt, guessName)}`;
      case 'peek': return `${d.playedCard(by, cardName)} — ${d.priestPeek(tgt)}`;
      case 'win': return `${d.playedCard(by, cardName)} — ${d.baronWin(tgt)}`;
      case 'lose': return `${d.playedCard(by, cardName)} — ${d.baronLose(tgt)}`;
      case 'tie': return `${d.playedCard(by, cardName)} — ${d.baronTie(tgt)}`;
      case 'trade': return `${d.playedCard(by, cardName)} — ${d.kingTrade(tgt)}`;
      case 'redraw': return `${d.playedCard(by, cardName)} — ${d.princeRedraw(tgt)}`;
      case 'chancellor': return `${d.playedCard(by, cardName)} — ${d.chancellorPlayed}`;
      case 'princess': return `${d.playedCard(by, cardName)} — ${lp.card === 'princess' ? d.princessSelf(by) : d.princePrincess(tgt)}`;
      case 'no-target': return `${d.playedCard(by, cardName)} — ${d.noTarget}`;
      default: return d.playedNoEffect(by, cardName);
    }
  };
  // Outcome mark for the last-play line (2026-12-01 sweep: the ✓/✗/＝/⇄/↺
  // text glyphs in the i18n feed strings became SVG marks).
  const playMark = (lp: LastPlay | null | undefined) => {
    switch (lp?.outcome) {
      case 'hit': case 'win': return <span className="text-[#0E7C6B]"><IcoCheck size={14} /></span>;
      case 'miss': case 'lose': case 'princess': return <span className="text-[#C23B32]"><IcoClose size={13} /></span>;
      case 'tie': return <span className="text-[#8A7B63]"><IcoEquals size={14} /></span>;
      case 'trade': return <span className="text-[#7C3AED]"><IcoSwap size={14} /></span>;
      case 'redraw': return <span className="text-[#B45309]"><IcoRedraw size={14} /></span>;
      default: return null;
    }
  };

  // Elimination verdict (v50): remember the hand I held while still in the
  // round — the server discards it face-up the moment I am out, so the
  // private hand is empty by the time the public state arrives.
  useEffect(() => { if (me?.inRound && myHand.length) myHandRef.current = myHand; }, [myHand, me?.inRound]);
  // When *I* drop out of the round, stage the verdict card: one-line cause
  // (the last play), my hand flipped face-up, then spectate. A new round
  // (inRound back to true) clears it.
  useEffect(() => {
    if (phase !== 'playing' || !me) return;
    const was = prevInRoundRef.current;
    prevInRoundRef.current = me.inRound;
    if (me.inRound) { setElimOpen(false); return; }
    if (was === true && me.inRound === false) {
      setElimInfo({ cause: playText(pub?.lastPlay) ?? '', mark: playMark(pub?.lastPlay), cards: myHandRef.current });
      setElimOpen(true);
      sfx('pop', muted);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.inRound, phase]);
  // Brief red ring pulse on ANY seat that just got eliminated.
  const prevRoundMap = useRef<Record<string, boolean>>({});
  useEffect(() => {
    if (phase !== 'playing' || !pub) return;
    const prev = prevRoundMap.current;
    const next: Record<string, boolean> = {};
    for (const p of pub.players) {
      next[p.id] = p.inRound;
      if (prev[p.id] === true && p.inRound === false) setElimFlashId(p.id);
    }
    prevRoundMap.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.players, phase]);
  useEffect(() => {
    if (!elimFlashId) return;
    const t = setTimeout(() => setElimFlashId(null), 1200);
    return () => clearTimeout(t);
  }, [elimFlashId]);

  // (Results share button removed v57 — no design counterpart.)

  const chatAside = pub && phase === 'playing' && (
    <aside className="hidden lg:flex flex-col min-h-0">
      {/* Diễn biến feed REMOVED (v57, user order: no feed panel in any
       * game) — the one-line last-play banner below the table shows the
       * latest play on all sizes instead. */}
      <div className="rounded-[24px] border-[3px] border-[#2B2016] p-3 flex flex-col flex-1 min-h-0 hard" style={{ background: '#3D1230' }}>
        <div className="disp font-extrabold text-lg mb-2 text-[#FFFBEF]">{d.chatTitle}</div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={LL_REACTIONS} />
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden [@media(max-height:700px)]:hidden w-full text-left bg-[#FFFBef] hard-sm rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#5C4B33] shrink-0">{lastChat.fromName}: </span>
      <span className="font-bold text-sm truncate flex-1 min-w-0">{chatPreview(d, lastChat.text, LL_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing ---------- */
  if (!joined) {
    // Redesign 2026-12-02: invite links (?room=CODE, incl. the hub's
    // room-code box) get the shared InviteJoinPanel; the top icon row
    // floats above it (plum hero on phone, cream form side on laptop).
    if (inviteMode) {
      const landChip = 'rounded-full min-h-[44px] px-3 py-2.5 flex items-center justify-center push bg-[#3D1230] border-2 border-[#6B2253] text-[#FFFBEF] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
      return (
        <div className="relative">
          <div className="absolute inset-x-0 top-0 z-20 px-5 pt-4 flex items-center gap-2">
            <button className="disp font-extrabold text-[#FFFBEF] text-sm bg-[#3D1230] border-2 border-[#6B2253] rounded-full px-3 py-2.5 push whitespace-nowrap" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={landChip} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#6B2253] lg:border-[#2B2016] text-sm font-black">
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#3D1230] text-[#F5C6DD] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#3D1230] text-[#F5C6DD] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <InviteJoinPanel
            eyebrow={d.invitedEyebrow} title={d.title} sub={d.invitedSub} code={inviteCode}
            nameLabel={d.nameLabel} namePlaceholder="VD: An" nameHint={d.nameHint} errorText={d.nameRequired}
            joinLabel={d.joinRoomCode} createLabel={d.orCreateNew}
            name={name} onName={n => { setName(n); sessionStorage.setItem('ct_name', n); }}
            onJoin={n => { setError(''); getNet().joinRoom(inviteCode, n); }}
            onCreate={() => setForceCreate(true)}
            heroBg="#2A0A1E"
            footer={<>
              {status && <p className="text-center font-bold text-[#2B2016] mt-3">{status} <button className="text-red-500 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
              {error && <><p className="text-center font-bold text-red-600 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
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
      <div className="min-h-dvh lg:flex lg:flex-col overflow-x-clip text-[#FFFBEF]" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #7A1F55 0%, #2A0A1E 100%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto lg:flex-1 lg:flex lg:flex-col lg:w-full lg:min-h-0">
          <div className="flex items-center gap-2 px-3 pt-3 [@media(max-height:700px)]:pt-2">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#23233F] border-2 border-[#3D3D63] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className="w-11 h-11 push rounded-full bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF] flex items-center justify-center" onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#3D3D63] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-stretch lg:px-6 lg:flex-1 lg:min-h-0">
            <div className="lg:flex lg:flex-col lg:justify-between lg:py-4">
          <div className="text-center px-4 pt-6 [@media(max-height:700px)]:pt-2">
            <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
            <h1 className="disp text-[#FFF3CF] font-extrabold text-5xl lg:text-6xl [@media(max-height:700px)]:text-4xl leading-none mt-2 [@media(max-height:700px)]:mt-1">{d.title}</h1>
            <p className="text-[#F5C6DD] font-bold mt-2 [@media(max-height:700px)]:mt-1 leading-snug">{d.subtitle}</p>
          </div>
          {/* Deck row (laptop only, v58): face-down cards mid-column, so
           * the art — not empty plum — carries the stretched column.
           * v60: backs deal in staggered (inner wrapper — the outer span
           * carries the fan rotation, anim-deal-in would flatten it). */}
          <div aria-hidden className="hidden lg:flex justify-center items-end -space-x-3">
            {[0, 1, 2, 3].map(i => (
              <span key={i} className={['rotate-[-10deg] translate-y-1', 'rotate-[-3deg] -translate-y-0.5', 'rotate-[3deg] -translate-y-0.5', 'rotate-[10deg] translate-y-1'][i]}>
                <span className="anim-deal-in block" style={{ animationDelay: stagger(i) }}><LLCardBack size="md" /></span>
              </span>
            ))}
          </div>
          <div className="flex justify-center items-end mt-5 lg:mt-8 lg:mb-4 lg:scale-150 origin-bottom [@media(max-width:360px)]:scale-[0.84] [@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:-mb-5 [@media(max-height:700px)]:scale-[0.72] lg:[@media(max-height:700px)]:scale-125 -space-x-1">
            <span className="rotate-[-18deg] translate-y-2"><span className="anim-deal-in block" style={{ animationDelay: stagger(0) }}><LLCardFace card={{ id: 'fan-spy', kind: 'spy', value: 0 }} d={d} size="md" hideEffect /></span></span>
            <span className="rotate-[-9deg] translate-y-1"><span className="anim-deal-in block" style={{ animationDelay: stagger(1) }}><LLCardFace card={{ id: 'fan-guard', kind: 'guard', value: 1 }} d={d} size="md" hideEffect /></span></span>
            <span className="z-10 -translate-y-1"><span className="anim-deal-in block" style={{ animationDelay: stagger(2) }}><LLCardFace card={{ id: 'fan-princess', kind: 'princess', value: 9 }} d={d} size="md" hideEffect /></span></span>
            <span className="rotate-[9deg] translate-y-1"><span className="anim-deal-in block" style={{ animationDelay: stagger(3) }}><LLCardFace card={{ id: 'fan-chancellor', kind: 'chancellor', value: 6 }} d={d} size="md" hideEffect /></span></span>
            <span className="rotate-[18deg] translate-y-2"><span className="anim-deal-in block" style={{ animationDelay: stagger(4) }}><LLCardFace card={{ id: 'fan-king', kind: 'king', value: 7 }} d={d} size="md" hideEffect /></span></span>
          </div>
            </div>
          {/* Form sits directly on the plum bg (v57) — no cream panel. */}
          <div className="rounded-t-[28px] lg:rounded-[28px] px-4 pt-4 pb-6 lg:py-6 mt-5 lg:mt-0 [@media(max-height:700px)]:pt-2 [@media(max-height:700px)]:pb-3 [@media(max-height:700px)]:mt-3 lg:flex lg:flex-col lg:justify-center">
            {/* Redesign (LL-Home laptop): form heading on the right column. */}
            <div className="hidden lg:block mb-4">
              <h2 className="disp font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
              <p className="text-[#F5C6DD] font-bold mt-1.5 leading-snug">{d.joinSub}</p>
            </div>
            <label className="disp font-extrabold text-sm">{d.name}</label>
            <input className="inp w-full px-4 py-3 lg:py-4 [@media(max-height:700px)]:py-2 font-bold mt-1" placeholder="VD: An"
              value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
            {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3 lg:mt-5 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:!py-2`} disabled={!name.trim() || !!status}
              onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
            {!name.trim() && <p className="text-center font-bold text-[#F5C6DD] text-sm mt-2 [@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:text-xs">{d.nameFirst}</p>}
            {!joinMode && (<div className="flex items-center gap-3 mt-4 lg:my-6 mb-3 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:mb-2">
              <span className="flex-1 border-t-2 border-[#6B2253]" />
              <span className="disp font-extrabold text-xs text-[#F5C6DD] tracking-wide">{d.orJoinFriend}</span>
              <span className="flex-1 border-t-2 border-[#6B2253]" />
            </div>)}
            <div className="flex gap-2">
              <input className="inp flex-1 min-w-0 px-4 py-3 lg:py-4 [@media(max-height:700px)]:py-2 font-bold uppercase" placeholder={d.codePh}
                value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
              <button className={`${BTN} flex-none lg:py-4 [@media(max-height:700px)]:!py-2 text-[#FFFBEF]`} style={{ background: '#DB2777' }} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
            </div>
            {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#F5C6DD] underline" onClick={() => setForceCreate(true)}>{d.create}</button></p>)}
            {status && <p className="text-center font-bold mt-3">{status} <button className="text-red-500 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
            {error && <><p className="text-center font-bold text-red-600 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
            {!status && !error && <p className="text-center text-[#F5C6DD] font-bold text-sm mt-4 lg:mt-6 [@media(max-height:700px)]:hidden">{d.landingFoot}</p>}
            <p className="text-center mt-3 lg:mt-5 [@media(max-height:700px)]:mt-2">
              <button className="font-bold text-sm text-[#F5C6DD] underline" onClick={() => setShowHelp(true)}>{d.viewCards}</button>
            </p>
          </div>
          </div>
          <LLCardStrip d={d} />
        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-dvh text-[#FFFBEF] transition-colors duration-1000${phase === 'lobby' ? ' lg:flex lg:flex-col' : ''}`} style={{ background: 'radial-gradient(120% 90% at 50% 0%, #7A1F55 0%, #2A0A1E 100%)' }}>
      {/* Local keyframes only (v57): Chancellor card-backs flying to the
       * draw pile + floating hearts on the results hero. index.css is
       * shared and off-limits to this game. */}
      <style>{`
        @keyframes ll-fly-to-pile { 0% { transform: translateY(84px) scale(1); opacity: 1; } 70% { opacity: 1; } 100% { transform: translateY(0) scale(.45); opacity: 0; } }
        .ll-fly-card { animation: ll-fly-to-pile 1.4s ease-in both; display: inline-block; }
        .ll-fly-card-2 { animation-delay: .18s; }
        @keyframes ll-float-heart { 0% { transform: translateY(0) scale(.7); opacity: 0; } 15% { opacity: .9; } 100% { transform: translateY(-84px) scale(1.15); opacity: 0; } }
        .ll-float-heart { animation: ll-float-heart 2.6s ease-in infinite; display: inline-block; }
      `}</style>
      <div className={`max-w-3xl lg:max-w-6xl mx-auto px-3 py-3 [@media(max-height:700px)]:py-2${phase === 'lobby' ? ' lg:flex-1 lg:flex lg:flex-col lg:w-full lg:min-h-0' + (pub?.players.length === 1 ? ' lg:pb-0' : '') : ''}`}>
        <TopBar logo={<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3" fill="#DB2777" stroke="#2B2016" strokeWidth="1.5" /><path d="M3.5 7.5 12 13.5 20.5 7.5" fill="none" stroke="#FFF3CF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase !== 'lobby' && (<button className={`disp font-extrabold text-[#F5B02E] text-sm mb-2 [@media(max-height:700px)]:mb-1${phase !== 'playing' ? ' [@media(max-height:700px)]:hidden' : ''}`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div className="lg:flex-1 lg:flex lg:flex-col lg:min-h-0">
            <div className="flex items-center gap-3 mb-1">
              <button className="w-11 h-11 flex-none rounded-2xl bg-[#3D1230] border-2 border-[#6B2253] hard-xs push font-extrabold text-xl text-[#FFFBEF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}>‹</button>
              <div className="min-w-0">
                <h2 className="disp font-extrabold text-xl sm:text-2xl [@media(max-height:700px)]:text-lg leading-none">{d.title} · {d.lobby}</h2>
                <p className="font-bold text-[#F5C6DD] text-sm mt-1 hidden sm:block [@media(max-height:760px)]:!hidden">{d.waiting}</p>
              </div>
            </div>
            {/* Laptop: hero + settings left, room code + players right
             * (board-07). Phone: room code + players first, settings after. */}
            <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-4 mt-2 lg:flex-1 lg:min-h-0">
              <div className="order-1 lg:order-2 min-w-0 lg:flex lg:flex-col lg:min-h-0">
            <div className="bg-[#3D1230] border-2 border-[#F5B02E] rounded-[20px] px-4 py-2 [@media(max-height:700px)]:py-1.5 flex items-center gap-3 hard">
              <div className="min-w-0">
                <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                <div className="disp font-extrabold text-2xl sm:text-3xl [@media(max-height:700px)]:text-xl tracking-[0.22em] text-[#FFFBEF]" data-testid="room-code">{pub!.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=love-letter&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? d.copied : d.copyLink}</button>
            </div>
              {/* Laptop (v58): the players panel stretches (lg:flex-1) so
               * it — not empty plum — fills the grid height under the
               * room-code panel; lg:flex-col lets the card-back fan
               * below sit at the panel foot via mt-auto. Phone untouched. */}
              <div className="rounded-[24px] border-[3px] border-[#2B2016] p-2 [@media(max-height:700px)]:p-1.5 mt-2 [@media(max-height:700px)]:mt-1.5 hard text-[#FFFBEF] lg:flex-1 lg:flex lg:flex-col" style={{ background: '#3D1230' }}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="disp font-extrabold text-lg">{d.players} <span className="font-bold text-[#F5C6DD] text-sm whitespace-nowrap">{connected}/{MAX_PLAYERS}</span></h3>
                  {/* Add-bot lives in the header (v57): the player list grows
                   * below it, so the button never jumps down when a bot joins. */}
                  {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                    <button className="disp flex-none px-3 py-2 rounded-full font-extrabold text-sm push text-[#FFFBEF]" style={{ background: '#DB2777' }} onClick={() => { const n = Date.now(); if (n - addBotGuard.current < 500) return; addBotGuard.current = n; getNet().nightAction('addBot'); }}>{d.addBot}</button>
                  )}
                </div>
                <div className="flex flex-col gap-1 [@media(max-height:700px)]:gap-0.5 mt-2 [@media(max-height:700px)]:mt-1">
                  {pub!.players.map(p => (
                    <div key={p.id} className={`flex items-center gap-2 rounded-2xl px-2.5 py-0.5 [@media(max-height:700px)]:py-0 hard-xs ${p.id === joined.playerId ? 'bg-[#2B2016] ring-2 ring-amber-400' : 'bg-[#6B2253]'} text-[#FFF3CF]`}>
                      <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={28} fallback={<MouseAvatar seed={p.id} size={28} state="awake" />} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-extrabold truncate text-sm">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        {!p.connected && <span className="text-red-400 text-xs font-bold">{d.offline}</span>}
                      </span>
                      {p.isHost && <span className="flex-none text-xs font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-2 py-1">{d.host}</span>}
                      {p.isBot && <span className="flex-none text-xs font-extrabold bg-[#23233F] text-[#F5B02E] border border-[#3D3D63] rounded-full px-2 py-1">{d.botTag}</span>}
                      {joined.isHost && p.id !== joined.playerId && (
                        <span role="button" title={p.isBot ? d.removeBot : d.kick}
                          onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                          className="flex-none inline-flex items-center gap-1 text-xs bg-red-500/20 text-red-300 font-bold rounded-full px-2 py-1 cursor-pointer hover:bg-red-500/30"><IcoClose size={11} /> {p.isBot ? d.removeBot : d.kick}</span>)}
                    </div>
                  ))}
                </div>
                {/* Rules for this table size (board-02): values from the
                 * engine — tokens to win for N players, 21 cards, 1 card
                 * set aside. 2019 edition, never the design's 2012 numbers. */}
                <div className="rounded-2xl border-2 border-[#6B2253] bg-[#2A0A1E]/60 px-3 py-1.5 mt-1.5 [@media(max-height:700px)]:hidden">
                  <div className="disp font-extrabold text-sm">{d.rulesFor(pub!.players.length)}</div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <span className="rounded-full border border-[#F5C6DD]/40 px-2.5 py-1 text-xs font-extrabold">{d.winHearts(tokensFor(pub!.players.length, pub!.config.quickMode))}</span>
                    <span className="rounded-full border border-[#F5C6DD]/40 px-2.5 py-1 text-xs font-extrabold">{d.cards21}</span>
                    <span className="rounded-full border border-[#F5C6DD]/40 px-2.5 py-1 text-xs font-extrabold">{d.oneSetAside}</span>
                  </div>
                </div>
                <button className={`${BTN} bg-[#FFFBef] text-[#C23B32] w-full mt-2 [@media(max-height:760px)]:!py-2 hidden lg:block`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
                {/* Laptop-only card-back fan (v58): art, not text — fills
                 * the stretched panel's foot where ~230px of plain plum
                 * sat in the 1-player lobby. Same 4-back motif as the
                 * landing deck row. Few-players only (≤3): at 4+ players
                 * the list already fills the panel, so the fan stays out
                 * and adds no height to the 800px fit. Phone: hidden. */}
                {pub!.players.length <= 3 && (
                  <div aria-hidden className="hidden lg:flex justify-center items-end -space-x-3 mt-auto pt-4">
                    <span className="rotate-[-10deg] translate-y-1"><LLCardBack size="sm" /></span>
                    <span className="rotate-[-3deg] -translate-y-0.5"><LLCardBack size="sm" /></span>
                    <span className="rotate-[3deg] -translate-y-0.5"><LLCardBack size="sm" /></span>
                    <span className="rotate-[10deg] translate-y-1"><LLCardBack size="sm" /></span>
                  </div>
                )}
              </div>
              </div>
              <div className="order-2 lg:order-1 min-w-0 mt-2 [@media(max-height:700px)]:mt-1.5 lg:mt-0 lg:flex lg:flex-col lg:min-h-0">
                {/* Laptop hero (board-07): title + 4-card fan. Stretches
                 * (lg:flex-1) so the art panel — not empty plum — takes
                 * the laptop's extra height. Slimmed lg:py so the panel
                 * fits the 800px viewport with the bottom art strip. */}
                <div className="hidden lg:flex flex-col items-center justify-center rounded-[24px] border-[3px] border-[#2B2016] hard p-6 lg:py-4 lg:[@media(max-height:760px)]:py-2 lg:flex-1 text-center" style={{ background: '#3D1230' }}>
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">PHÒNG {pub!.roomCode}</p>
                  <h2 className="disp font-extrabold text-4xl lg:[@media(max-height:760px)]:text-3xl text-[#FFFBEF] mt-2">{d.title}</h2>
                  <p className="font-bold text-[#F5C6DD] text-sm mt-1">{d.subtitle}</p>
                  <div className="flex justify-center items-end mt-5 lg:mt-8 lg:scale-125 lg:[@media(max-height:760px)]:scale-100 -space-x-3">
                    <span className="rotate-[-18deg] translate-y-2"><LLCardFace card={{ id: 'hero-guard', kind: 'guard', value: 1 }} d={d} size="md" hideEffect /></span>
                    <span className="rotate-[-9deg] translate-y-1"><LLCardFace card={{ id: 'hero-priest', kind: 'priest', value: 2 }} d={d} size="md" hideEffect /></span>
                    <span className="z-10 -translate-y-1"><LLCardFace card={{ id: 'hero-princess', kind: 'princess', value: 9 }} d={d} size="md" hideEffect /></span>
                    <span className="rotate-[9deg] translate-y-1"><LLCardFace card={{ id: 'hero-king', kind: 'king', value: 7 }} d={d} size="md" hideEffect /></span>
                  </div>
                </div>
                <div className="rounded-[24px] border-[3px] border-[#2B2016] p-3 [@media(max-height:700px)]:p-1.5 mt-2 lg:mt-4 lg:[@media(max-height:760px)]:mt-2 hard text-[#FFFBEF]" style={{ background: '#3D1230' }}>
                <h3 className="disp font-extrabold text-xl [@media(max-height:700px)]:hidden">{d.settingsTitle}</h3>
                {joined.isHost && (
                  <div className="mt-2 [@media(max-height:700px)]:mt-1 space-y-2 [@media(max-height:700px)]:space-y-1">
                    <div>
                      <div className="disp font-extrabold text-sm mb-1 [@media(max-height:700px)]:hidden">{d.turnTime}</div>
                      <div className="flex gap-1.5">
                        {[30, 60, 90].map(v => (
                          <button key={v} data-testid="pill-turnSeconds" data-val={String(v)}
                            onClick={() => { const n = Date.now(); if (n - turnSecondsGuard.current < 500) return; turnSecondsGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}
                            className={`flex-1 px-1 py-2 [@media(max-height:700px)]:py-1 min-h-[40px] [@media(max-height:700px)]:min-h-[34px] rounded-full border-2 font-extrabold text-sm push ${pub!.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-white border-[#C9BFA5] text-[#5C4B33]'}`}>{d.secondsUnit(v)}</button>
                        ))}
                      </div>
                    </div>
                    <button data-testid="toggle-quickMode" aria-pressed={pub!.config.quickMode}
                      onClick={() => { const n = Date.now(); if (n - quickModeGuard.current < 500) return; quickModeGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { quickMode: !pub!.config.quickMode } }); }}
                      className="w-full flex items-center gap-2 text-left">
                      <span className={`w-12 h-7 rounded-full border-2 border-[#2B2016] relative transition-colors block flex-none ${pub!.config.quickMode ? 'bg-[#0E7C6B]' : 'bg-[#C9BFA5]'}`}>
                        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white border-2 border-[#2B2016] transition-all ${pub!.config.quickMode ? 'left-6' : 'left-0.5'}`} />
                      </span>
                      <span>
                        <span className="disp font-extrabold text-sm block">{d.quickMode}</span>
                      </span>
                    </button>
                  </div>
                )}
                {!joined.isHost && (
                  <p className="font-bold text-sm text-[#F5C6DD] mt-2">{d.secondsUnit(pub!.config.turnSeconds)} · {pub!.config.quickMode ? `${d.quickMode} — ` : ''}{d.tokensToWin(tokensFor(connected, pub!.config.quickMode))}</p>
                )}
                {joined.isHost ? (
                  <>
                    <button className={`${BTN} btn-amber w-full mt-2 [@media(max-height:700px)]:!py-2.5`} disabled={connected < MIN_PLAYERS}
                      onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                    {connected < MIN_PLAYERS && <p className="text-center font-bold text-[#FF9D9D] text-sm mt-2">{d.need2}</p>}
                  </>
                ) : (
                  <p className="text-center font-bold text-[#F5C6DD] mt-3">{d.waiting}</p>
                )}
                </div>
              </div>
            </div>
            {chatPreviewBar}
            <LLCardStrip d={d} />
          </div>
        )}

        {(phase === 'playing' || (phase === 'roundEnd' && roundEndHold)) && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div className="min-w-0">
              {/* spectating banner — labelled, with a way out (v50) */}
              {me && !me.inRound && !elimOpen && (
                <div className="flex items-center gap-2 bg-[#2B2016] text-[#FFF3CF] rounded-2xl px-3 py-1.5 mb-2 font-bold text-sm">
                  <span className="flex-1">{d.spectating}</span>
                  <button className="font-extrabold text-[#F5B02E] underline" onClick={() => { location.href = location.pathname; }}>{d.leaveTable}</button>
                </div>
              )}
              {/* opponents — redesign 2026-12-02 (LL-Table): a centered
               * grid (3 cols phone, 5 laptop), never a horizontally
               * scrolling strip, so a 6-player table fits one screen. */}
              <div className="grid grid-cols-3 lg:grid-cols-5 gap-2 [@media(max-height:700px)]:gap-1.5">
                {others.map(p => (
                  <div key={p.id} data-testid="opp-tile" data-player-id={p.id} className={`relative rounded-2xl px-1.5 py-1.5 [@media(max-height:700px)]:py-1 hard-xs border-2 border-[#2B2016] bg-[#4A1942] transition-all duration-500 text-center ${pub.turn === p.id ? 'ring-4 ring-amber-400' : ''} ${!p.inRound ? 'opacity-60' : ''} ${baronFx?.loserId === p.id ? 'grayscale opacity-50' : ''} ${elimFlashId === p.id ? 'anim-elim-flash' : ''}`}>
                    <div className="flex flex-col items-center">
                      <span className={`relative flex-none ${p.protected ? 'anim-turn-glow rounded-full' : ''}`}>
                        <PlayerAvatar avatarId={p.avatar} size={24} fallback={<MouseAvatar seed={p.id} size={24} state={p.inRound ? 'awake' : 'dead'} />} />
                        {p.protected && <span className="absolute -top-1 -right-1 z-10" title={d.protected} aria-label={d.protected}><IcoShield size={14} /></span>}
                        {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white rounded-full px-1 py-0.5 shadow flex items-center"><IcoMic size={10} /></span>}
                        {/* v60: shared turn dot — gold breathing + arrow on
                         *  the turn player, green tick once they acted. */}
                        <span className="absolute -bottom-1.5 -right-1.5 z-10">
                          <TurnDot state={pub.turn === p.id ? 'turn' : actedIds.includes(p.id) ? 'done' : 'idle'} size={20} label={pub.turn === p.id ? d.turnOf(p.name) : undefined} />
                        </span>
                      </span>
                      <span className="flex items-center justify-center gap-1 font-extrabold text-[13px] text-[#FFF3CF] w-full mt-1 [@media(max-height:700px)]:mt-0.5"><span className="truncate">{p.name}{!p.connected ? ` (${d.offline})` : ''}</span>{p.isBot && <span className="flex-none bg-[#6D28D9] text-[#F5C6DD] text-[9px] font-extrabold leading-tight rounded-full px-1.5 py-0.5">{d.botTag}</span>}</span>
                      <span className="flex items-center justify-center gap-1 font-bold text-xs text-[#F3C6D8]"><IcoCard size={13} /> {p.handCount} · <IcoHeart size={12} /> <RollingNumber value={p.tokens} ms={450} /></span>
                    </div>
                    {/* v60 elimination cue: the revealed card flips face-up
                     *  on the seat and the CSS heart shatters over it. */}
                    {elimFx?.id === p.id && (
                      <div className="absolute inset-0 z-10 flex items-center justify-center gap-1 pointer-events-none">
                        {elimFx.card && <span className="anim-card-flip inline-block"><LLCardFace card={elimFx.card} d={d} size="sm" /></span>}
                        <HeartBreak />
                      </div>
                    )}
                    {/* v58.1: Handmaid protection is an EFFECT, not words —
                     *  the avatar glows gold (anim-turn-glow) with a shield
                     *  badge. No "ĐƯỢC BẢO VỆ" text anywhere. Out players
                     *  read as dimmed chip + dead avatar, no "BỊ LOẠI"
                     *  line either. */}
                    <div className="mt-1 [@media(max-height:700px)]:mt-0.5 flex justify-center [@media(max-height:700px)]:h-[18px] [@media(max-height:700px)]:overflow-hidden"><DiscardChips pile={p.discardPile} dark /></div>
                  </div>
                ))}
              </div>

              {/* table — dashed centre panel (board-08): a large face-down
               * card-back + the drawn card's effect text. Glows amber on
               * my turn (turn signal, no text needed). */}
              <div ref={tableCentreRef} className={`relative mt-2 [@media(max-height:700px)]:mt-1 rounded-[28px] border-2 border-dashed border-[#F5C6DD]/60 p-3 [@media(max-height:700px)]:p-2 ${myTurn ? 'anim-turn-glow' : ''}`} style={{ background: 'rgba(61,18,48,0.7)' }}>
                <div className="flex items-center justify-center gap-2 flex-wrap [@media(max-height:700px)]:absolute [@media(max-height:700px)]:top-2 [@media(max-height:700px)]:right-2 [@media(max-height:700px)]:justify-end [@media(max-height:700px)]:z-10">
                  {roundEndHold && (
                    <span className="disp font-extrabold text-[#FFF3CF] text-lg">
                      {pub.roundWinners.length === 1 ? d.roundWinner(playerName(pub.roundWinners[0])) : d.roundWinners(pub.roundWinners.map(playerName).join(', '))}
                    </span>
                  )}
                  <TimerPill endsAt={pub.turnEndsAt} dark muted={muted} />
                  <span className="disp rounded-full bg-[#2A0A1E] border-2 border-[#6B2253] px-2.5 py-1 font-extrabold text-sm text-[#F5B02E]">{lang === 'vi' ? `Vòng ${pub.round}` : `Round ${pub.round}`}</span>
                </div>
                <div className="relative flex items-center justify-center gap-4 mt-2">
                  {/* Draw pile is display-only (the draw is automatic at
                   * turn start): a plain div, not a button — a tappable
                   * affordance that does nothing is a dead button. */}
                  <div ref={drawPileRef} data-testid="draw-pile" className={`text-center ${chancellorFx ? 'animate-pulse' : ''}`}>
                    <span className="hidden lg:inline-block [@media(max-height:700px)]:!hidden"><LLCardBack size="lg" /></span>
                    <span className="lg:hidden [@media(max-height:700px)]:hidden inline-block"><LLCardBack size="md" /></span>
                    <span className="hidden [@media(max-height:700px)]:inline-block"><LLCardBack size="sm" /></span>
                    <span className="flex items-center justify-center gap-1 font-extrabold text-[#FFF3CF] text-sm mt-1.5 [@media(max-height:700px)]:mt-1"><IcoCard size={15} /> {pub.deckCount}</span>
                  </div>
                  {/* Redesign 2026-12-02: the drawn card is NOT duplicated
                   *  here any more — the hand card itself carries a gold
                   *  pulse dot (below), so the centre stays the draw pile
                   *  + round state only. */}
                  {chancellorFx && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <span className="ll-fly-card"><LLCardBack size="sm" /></span>
                      <span className="ll-fly-card ll-fly-card-2"><LLCardBack size="sm" /></span>
                    </div>
                  )}
                </div>
                {chancellorFx && <div className="flex justify-center mt-1"><span className="inline-flex items-center gap-1 rounded-full bg-[#2A0A1E] border border-[#6B2253] px-2 py-0.5 font-extrabold text-[11px] text-[#F5C6DD]"><IcoLetter size={12} /> ↓2</span></div>}
                {pub.faceUpRemoved.length > 0 && (
                  <div className="mt-2 text-center">
                    <span className="font-bold text-[#F3C6D8] text-xs">{d.removedFaceUp}: </span>
                    <span className="inline-flex gap-1 align-middle">
                      {pub.faceUpRemoved.map(c => <LLCardFace key={c.id} card={c} d={d} size="sm" />)}
                    </span>
                  </div>
                )}
                {myPending && myPending.type === 'chancellor' && !chancellorOpen && (
                  <button data-testid="reopen-chancellor" className="mt-3 w-full disp px-5 py-3 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-lg animate-pulse" onClick={() => setChancellorOpen(true)}>{d.chancellorTitle}</button>
                )}
                {myPending && myPending.type !== 'chancellor' && !pickOpen && (
                  <button data-testid="reopen-pick" className="mt-3 w-full disp px-5 py-3 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-lg animate-pulse" onClick={() => setPickOpen(true)}>{d.chooseTarget}</button>
                )}
                {/* v60 Baron clash: the two compared cards slide together;
                 * the lower one flips face-up (loser, left/right by seat)
                 * and greys out on its owner's tile. Tie: two backs. */}
                {baronFx && (
                  <div data-testid="baron-clash" className="flex items-center justify-center gap-1 mt-2" aria-hidden>
                    <span className="anim-clash-l inline-block">
                      {baronFx.loserId === baronFx.actorId && baronFx.loserCard
                        ? <span className="anim-card-flip inline-block" style={{ animationDelay: '450ms' }}><LLCardFace card={baronFx.loserCard} d={d} size="sm" /></span>
                        : <LLCardBack size="sm" />}
                    </span>
                    <span className="anim-clash-r inline-block">
                      {baronFx.loserId === baronFx.targetId && baronFx.loserCard
                        ? <span className="anim-card-flip inline-block" style={{ animationDelay: '450ms' }}><LLCardFace card={baronFx.loserCard} d={d} size="sm" /></span>
                        : <LLCardBack size="sm" />}
                    </span>
                  </div>
                )}
              </div>

              {/* last play banner — one line, all sizes (the Diễn biến
               * feed panel was removed v57; this banner is the feed now) */}
              {(playText(pub?.lastPlay) || mySeen) && (
                <div className="mt-2 [@media(max-height:700px)]:mt-1.5 flex gap-2">
                  {playText(pub?.lastPlay) && (
                    <div className="flex-1 min-w-0 bg-[#FFFBef] border-2 border-[#E5DCC0] rounded-2xl px-3 py-1.5 [@media(max-height:700px)]:py-1 font-bold text-[13px] [@media(max-height:700px)]:text-xs text-[#5C4B33] flex items-center gap-1.5"><span className="truncate">{playText(pub?.lastPlay)}</span>{playMark(pub?.lastPlay)}</div>
                  )}
                  {/* my peek memory (private) — rides in the banner row so
                   *  it never adds a row to the table height */}
                  {mySeen && (
                    <div className="flex-none bg-[#EAF3FF] border-2 border-[#2E7CD6] rounded-2xl px-3 py-1.5 [@media(max-height:700px)]:py-1 font-bold text-sm [@media(max-height:700px)]:text-xs text-[#1D4E8A] flex items-center" title={d.peekChip(playerName(mySeen.targetId))}>
                      {playerName(mySeen.targetId)}: {CARD_NAMES[mySeen.card.kind]} ({mySeen.card.value})
                    </div>
                  )}
                </div>
              )}

              {/* my hand — no "Bài của bạn · N lá" header; the ❤ tokens
               *  stay right-aligned (they are the score). */}
              <div className="mt-2 [@media(max-height:700px)]:mt-1">
                <div className="flex items-center justify-between gap-2">
                  {/* At 125% zoom my discard chips ride in this row (the
                   *  labelled row below hides) so the table still fits. */}
                  <span className="hidden [@media(max-height:700px)]:inline-flex items-center gap-1 min-w-0 overflow-hidden"><DiscardChips pile={me?.discardPile ?? []} /></span>
                  <span className="flex items-center gap-2 ml-auto">
                  {/* v60: my turn dot + rolling heart count. */}
                  <TurnDot state={myTurn ? 'turn' : actedIds.includes(joined?.playerId ?? '') ? 'done' : 'idle'} size={20} label={myTurn ? d.yourTurn : undefined} />
                  <span className="inline-flex items-center gap-1 font-bold text-[#F5C6DD] text-sm"><IcoHeart size={14} /> <RollingNumber value={me?.tokens ?? 0} ms={450} /> / {pub.tokensToWin}</span>
                  </span>
                </div>
                {forcedCountess && <p className="font-bold text-sm text-[#FF8FBF] mt-1">{d.forcedCountess}</p>}
                <div ref={handRef} data-testid="my-hand" className="flex gap-2 overflow-x-auto pb-2 [@media(max-height:700px)]:pb-1 pt-2 [@media(max-height:700px)]:pt-1.5 -mx-1 px-1">
                  {myHand.map((c, hi) => {
                    const playable = canPlay(c);
                    return (
                      <span key={c.id} className="flex-none anim-card-fall" style={{ animationDelay: stagger(hi) }}>
                      <button data-testid="hand-card" data-card-id={c.id} disabled={!playable} onClick={(e) => doPlay(c, e.currentTarget)} aria-label={CARD_NAMES[c.kind]}
                        className={`relative flex-none rounded-xl transition ${playable ? 'hover:-translate-y-2 cursor-pointer ring-4 ring-[#F5B02E]' : 'cursor-default'} ${myTurn && forcedCountess && !playable ? 'opacity-50 grayscale' : ''} ${optPlayed === c.id ? 'opacity-30 scale-90 pointer-events-none' : ''}`}>
                        <span className="hidden lg:inline-block [@media(max-height:760px)]:!hidden"><LLCardFace card={c} d={d} size="xl" /></span>
                        <span className="[@media(max-height:700px)]:hidden lg:[@media(min-height:761px)]:hidden inline-block"><LLCardFace card={c} d={d} size="lg" /></span>
                        <span className="hidden [@media(max-height:700px)]:inline-block"><LLCardFace card={c} d={d} size="md" /></span>
                        {myTurn && myHand.length === 2 && hi === myHand.length - 1 && (
                          <span aria-hidden className="absolute top-1 right-1 z-10 w-3.5 h-3.5 rounded-full bg-[#F5B02E] border-2 border-[#2B2016] animate-pulse" />
                        )}
                      </button>
                      </span>
                    );
                  })}
                  {myHand.length === 0 && <p className="font-bold text-[#F5C6DD] py-6">…</p>}
                </div>
                <div className="mt-1 flex items-center gap-2 [@media(max-height:700px)]:hidden">
                  <span className="font-bold text-sm text-[#F5C6DD] flex-none">{d.myDiscards}:</span>
                  <span className="overflow-x-auto"><DiscardChips pile={me?.discardPile ?? []} /></span>
                </div>
              </div>
              {(!me || me.inRound) && chatPreviewBar}
            </div>
            {chatAside}
          </div>
        )}

        {phase === 'roundEnd' && !roundEndHold && pub && (
          <div className="max-w-md lg:max-w-4xl mx-auto text-center">
            <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.roundEndTitle.toUpperCase()} · {lang === 'vi' ? `Vòng ${pub.round}` : `Round ${pub.round}`}</p>
            <h2 className="disp font-extrabold text-xl sm:text-3xl [@media(max-height:700px)]:text-lg mt-1">
              {pub.roundWinners.length === 1 ? d.roundWinner(playerName(pub.roundWinners[0])) : d.roundWinners(pub.roundWinners.map(playerName).join(', '))}
            </h2>
            <p className="text-[#F5C6DD] font-bold mt-0.5 text-sm [@media(max-height:700px)]:text-xs">
              {pub.roundResult?.reason === 'last-standing' ? d.reasonLast
                : pub.roundResult?.reason === 'showdown' ? d.reasonShowdown
                : pub.roundResult?.reason === 'showdown-tiebreak' ? d.reasonTiebreak
                : d.reasonTie}
              {' '}
              {pub.roundWinners.map((id, i) => (
                <span key={id}>{i > 0 ? ', ' : ''}{playerName(id)}{' '}<span className="anim-award-pop inline-block font-extrabold text-[#F5B02E]">{d.tokensEarned(1)}</span></span>
              ))}
            </p>
            {pub.roundResult?.spyFavorId && (
              <p className="text-[#F5B02E] font-bold mt-1 [@media(max-height:700px)]:mt-0.5 text-sm [@media(max-height:700px)]:text-xs">{d.spyFavor(playerName(pub.roundResult.spyFavorId))}</p>
            )}
            {/* Laptop: final hands left, standings right (board-09). */}
            <div className="lg:grid lg:grid-cols-2 lg:gap-4 [@media(min-width:640px)_and_(max-height:700px)]:grid [@media(min-width:640px)_and_(max-height:700px)]:grid-cols-2 [@media(min-width:640px)_and_(max-height:700px)]:gap-3 mt-1 text-left">
              <div className="rounded-[24px] border-[3px] border-[#2B2016] p-1.5 [@media(max-height:700px)]:p-1 hard" style={{ background: '#3D1230' }}>
                <div className="disp font-extrabold text-[11px] tracking-[0.18em] text-[#F5B02E]">{d.finalHand.toUpperCase()}</div>
                <FinalHandRows pub={pub} playerName={playerName} d={d} />
              </div>
              <div data-testid="standings-panel" className="rounded-[24px] border-[3px] border-[#2B2016] p-1.5 [@media(max-height:700px)]:p-1 mt-2 lg:mt-0 [@media(min-width:640px)_and_(max-height:700px)]:mt-0 hard" style={{ background: '#3D1230' }}>
                <div className="disp font-extrabold text-lg [@media(max-height:700px)]:text-base text-[#FFFBEF]">{d.standings}</div>
                {/* v58.1: the token-race line is gone here — every row already
                    shows "❤ N/3" with the target. (Results keeps its own
                    hearts-grid title.) */}
                <div className="mt-1 space-y-0">
                  {[...pub.players].sort((a, b) => b.tokens - a.tokens || b.roundWins - a.roundWins).map(p => (
                    <div key={p.id} className="flex items-center gap-1.5 font-bold">
                      <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={20} fallback={<MouseAvatar seed={p.id} size={20} state="awake" />} /></span>
                      <span className="flex-1 truncate text-sm text-[#FFFBEF]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      <span className="inline-flex items-center gap-1 text-sm text-[#FFFBEF]"><IcoHeart size={13} /> <RollingNumber value={p.tokens} ms={450} /> / {pub.tokensToWin} · <IcoTrophy size={13} /> <RollingNumber value={p.roundWins} ms={450} /></span>
                    </div>
                  ))}
                </div>
                <p className="font-bold text-xs text-[#F5C6DD] mt-1 [@media(max-height:700px)]:hidden">{d.winnerGoesFirst(playerName(pub.nextFirstPlayerId ?? pub.roundWinners[0]))}</p>
              </div>
            </div>
            {joined.isHost ? (
              <div className="flex gap-2 mt-1.5">
                <button data-testid="next-round" className={`${BTN} btn-amber flex-1 [@media(max-height:700px)]:!py-2`} onClick={() => getNet().nightAction('nextRound')}>{d.nextRound}</button>
                <button className={`${BTN} flex-1 border-2 border-[#FFFBEF]/60 text-[#FFFBEF] [@media(max-height:700px)]:!py-2`} style={{ background: '#2A0A1E' }} onClick={() => getNet().playAgain()}>{d.backLobby}</button>
              </div>
            ) : (
              <>
                <p className="text-center font-bold text-[#F5C6DD] mt-2">{d.waiting}</p>
                <button className={`${BTN} w-full mt-1.5 !py-2 border-2 border-[#FFFBEF]/60 text-[#FFFBEF]`} style={{ background: '#2A0A1E' }} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
              </>
            )}
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="max-w-md lg:max-w-4xl mx-auto text-center">
            {/* Winner hero (boards 05/09): floating hearts + the winner's
             * final card, ringed amber. Compact (M2): the results screen
             * overflowed a 390x844 phone by ~28px in 3+ player games, so
             * the hero is tightened and the winner's card is md, not lg. */}
            <div className="relative overflow-hidden px-2 pt-0 pb-0">
              <span className="ll-float-heart absolute left-[8%] top-10 text-[#F472B6]" style={{ animationDelay: '0s' }}><IcoHeart size={20} /></span>
              <span className="ll-float-heart absolute left-[20%] top-16 text-[#F9A8D4]" style={{ animationDelay: '.7s' }}><IcoHeart size={17} /></span>
              <span className="ll-float-heart absolute right-[20%] top-14 text-[#F9A8D4]" style={{ animationDelay: '1.2s' }}><IcoHeart size={17} /></span>
              <span className="ll-float-heart absolute right-[8%] top-8 text-[#F472B6]" style={{ animationDelay: '.4s' }}><IcoHeart size={20} /></span>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.results.toUpperCase()} · {lang === 'vi' ? `Vòng ${pub.round}` : `Round ${pub.round}`}</p>
              <h2 className="disp font-extrabold text-xl sm:text-3xl [@media(max-height:700px)]:text-xl mt-0.5">{d.winnerReceives(playerName(pub.sessionWinner))}</h2>
              <p className="text-[#F5C6DD] font-bold mt-0.5 text-sm">{d.winnerSub(pub.tokensToWin)}</p>
              {pub.sessionWinner && pub.roundResult?.hands?.[pub.sessionWinner] && (
                /* v60: the winner's final card is duplicated in the
                   "BÀI CUỐI CÙNG" winner row below — at 5–6 players on
                   phone the hero card is hidden so the whole results
                   screen fits one viewport (laptop keeps it). */
                <div className={`justify-center mt-1.5 [@media(max-height:700px)]:!hidden ${pub.players.length > 4 ? 'hidden sm:flex' : 'flex'}`}>
                  {/* Phone: the winner card is sm (66px) so the 6-player
                      results fit 844px; laptop keeps md. */}
                  <span className="sm:hidden inline-block rounded-2xl ring-4 ring-[#F5B02E] shadow-[0_0_36px_rgba(245,176,46,0.45)]">
                    <LLCardFace card={pub.roundResult.hands[pub.sessionWinner]} d={d} size="sm" />
                  </span>
                  <span className="hidden sm:inline-block rounded-2xl ring-4 ring-[#F5B02E] shadow-[0_0_36px_rgba(245,176,46,0.45)]">
                    <LLCardFace card={pub.roundResult.hands[pub.sessionWinner]} d={d} size="md" />
                  </span>
                </div>
              )}
            </div>
            {/* Laptop: final hands left, standings right (board-09). */}
            <div className="lg:grid lg:grid-cols-2 lg:gap-4 [@media(min-width:640px)_and_(max-height:700px)]:grid [@media(min-width:640px)_and_(max-height:700px)]:grid-cols-2 [@media(min-width:640px)_and_(max-height:700px)]:gap-3 mt-1 text-left">
              <div className="rounded-[24px] border-[3px] border-[#2B2016] p-1.5 hard" style={{ background: '#3D1230' }}>
                <div className="disp font-extrabold text-[11px] tracking-[0.18em] text-[#F5B02E]">{d.finalHand.toUpperCase()}</div>
                <FinalHandRows pub={pub} playerName={playerName} d={d} />
              </div>
              <div className="rounded-[24px] border-[3px] border-[#2B2016] p-1.5 [@media(max-height:700px)]:p-1 mt-2 lg:mt-0 [@media(min-width:640px)_and_(max-height:700px)]:mt-0 hard" style={{ background: '#3D1230' }}>
                <div className="disp font-extrabold text-lg [@media(max-height:700px)]:text-base text-[#FFFBEF]">{d.standings}</div>
                <p className="font-bold text-xs text-[#F5C6DD]">{d.heartsGridTitle(pub.tokensToWin)}</p>
                <div className="mt-1 space-y-0">
                  {[...pub.players].sort((a, b) => b.tokens - a.tokens || b.roundWins - a.roundWins).map(p => (
                    <div key={p.id} className="flex items-center gap-2">
                      <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={20} fallback={<MouseAvatar seed={p.id} size={20} state="awake" />} /></span>
                      <span className="flex-1 truncate font-bold text-sm text-[#FFFBEF]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      <span className="inline-flex items-center gap-0.5 leading-none">
                        {Array.from({ length: pub.tokensToWin }, (_, i) => (
                          <span key={i} className={i < p.tokens ? 'text-[#DB2777]' : 'text-[#FFFBEF]/25'}><IcoHeart size={14} /></span>
                        ))}
                      </span>
                      <span className={`inline-flex items-center gap-1 text-xs font-extrabold ${p.id === pub.sessionWinner ? 'anim-award-pop text-[#F5B02E]' : 'text-[#F5C6DD]'}`}><IcoTrophy size={13} /> <RollingNumber value={p.roundWins} ms={450} /></span>
                    </div>
                  ))}
                </div>
                <div className={`mt-1.5 bg-[#2A0A1E]/60 rounded-2xl px-3 py-1 font-bold text-sm text-[#FFFBEF] [@media(max-height:700px)]:!hidden ${pub.players.length > 4 ? 'hidden sm:block' : ''}`}>
                  {d.recordTitle}: {d.recordLine(myRecord.w, myRecord.l, myRecord.tokens)}
                </div>
              </div>
            </div>
            {joined.isHost ? (
              <div className="flex gap-2 mt-1.5">
                <button className={`${BTN} btn-amber flex-1 [@media(max-height:700px)]:!py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                <button className={`${BTN} flex-1 border-2 border-[#FFFBEF]/60 text-[#FFFBEF] [@media(max-height:700px)]:!py-2`} style={{ background: '#2A0A1E' }} onClick={() => getNet().playAgain()}>{d.backLobby}</button>
              </div>
            ) : (
              <p className="text-center font-bold text-[#F5C6DD] mt-3">{d.waiting}</p>
            )}
          </div>
        )}

        {/* target + guess picker modal (my open effect) */}
        {myPending && myPending.type !== 'chancellor' && pickOpen && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setPickOpen(false)}>
            <div data-testid="pick-modal" className="max-w-sm w-full text-center max-h-[calc(100dvh-2rem)] overflow-hidden rounded-[24px] border-[3px] border-[#2B2016] p-2.5 sm:p-4 text-[#FFFBEF]" style={{ background: '#3D1230' }} onClick={e => e.stopPropagation()}>
              <div className="disp font-extrabold text-lg text-[#FFFBEF]">{d.playTitle(CARD_NAMES[myPending.type])}</div>
              {/* No effect paragraph here — the card face already printed it
                  (and the help modal has it). Title + step only. */}
              <div className="disp font-extrabold text-sm mt-1 text-left text-[#F5B02E]">1 · {d.chooseTarget}</div>
              <div className="grid grid-cols-3 gap-1.5 mt-2">
                {pub!.players.filter(p => p.id !== joined.playerId || validTargets.some(v => v.id === p.id)).map(p => {
                  const isValid = validTargets.some(v => v.id === p.id);
                  return (
                    <button key={p.id} data-testid="pick-target" data-player-id={p.id}
                      disabled={!isValid}
                      onClick={() => onPickTarget(p.id)}
                      className={`relative flex flex-col items-center gap-0.5 rounded-2xl px-1.5 py-1.5 [@media(max-height:700px)]:py-1 font-extrabold push text-center ${pickTarget === p.id ? 'bg-[#F5B02E] text-[#2B2016] ring-4 ring-[#F5B02E]/50' : 'bg-[#2A0A1E] text-[#FFFBEF] border-2 border-[#6B2253]'} ${p.protected && p.inRound ? 'ring-2 ring-[#F5B02E] shadow-[0_0_12px_rgba(245,176,46,0.6)]' : ''} ${!isValid ? 'opacity-50' : ''}`}>
                      <PlayerAvatar avatarId={p.avatar} size={26} fallback={<MouseAvatar seed={p.id} size={26} state={p.inRound ? 'awake' : 'dead'} />} />
                      <span className="w-full truncate text-[12px] leading-tight">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      <span className={`text-[10px] font-bold leading-tight ${pickTarget === p.id ? 'text-[#5C4B33]' : 'text-[#F5C6DD]'}`}>{d.discardedCount(p.discardPile.length)}</span>
                      {p.protected && p.inRound && <span className="absolute -top-1.5 -left-1.5" aria-label={d.protected} title={d.protected}><IcoShield size={16} /></span>}
                      {pickTarget === p.id && <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#0E7C6B] text-white flex items-center justify-center border-2 border-[#2B2016]"><IcoCheck size={13} /></span>}
                    </button>
                  );
                })}
              </div>
              {myPending.type === 'guard' && (
                <>
                  <div className="disp font-extrabold text-base mt-2 [@media(max-height:700px)]:mt-1.5 text-left text-[#F5B02E]">2 · {d.chooseGuess}</div>
                  {/* Redesign 2026-12-02 (LL-Guess): guess tiles carry the
                   *  card art (3×3 grid, no scroll) — all 9 guessable kinds
                   *  of the 2019 edition, Spy and Chancellor included (the
                   *  design board lists only the 7 classic kinds). */}
                  <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                    {GUESSABLE.map(k => {
                      const remaining = Math.max(0, CARD_COUNT[k]
                        - (pub?.players ?? []).reduce((n, p) => n + p.discardPile.filter(c => c.kind === k).length, 0)
                        - (pub?.faceUpRemoved ?? []).filter(c => c.kind === k).length
                        - (myHand ?? []).filter(c => c.kind === k).length);
                      return (
                        <button key={k} data-testid="pick-guess" data-card-kind={k} aria-label={CARD_NAMES[k]}
                          onClick={() => onPickGuess(k)}
                          className={`relative flex flex-col [@media(max-height:700px)]:flex-row items-center gap-0.5 [@media(max-height:700px)]:gap-1.5 rounded-xl border-[3px] px-1 py-1 font-extrabold push ${pickGuess === k ? 'border-[#F5B02E] bg-[#F5B02E] text-[#2B2016]' : 'border-[#2B2016] text-white'}`}
                          style={{ background: pickGuess === k ? undefined : CARD_COLORS[k] }}>
                          <LLCardFace card={{ id: `guess-${k}`, kind: k, value: CARD_VALUE[k] }} d={d} size="xs" />
                          <span className="w-full [@media(max-height:700px)]:w-auto [@media(max-height:700px)]:flex-1 [@media(max-height:700px)]:text-left truncate text-[11px] leading-tight text-center">{CARD_NAMES[k]}</span>
                          <span className="text-[10px] font-bold opacity-90 leading-tight flex-none">{d.remaining(remaining)}</span>
                          {pickGuess === k && <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#0E7C6B] text-white flex items-center justify-center border-2 border-[#2B2016]"><IcoCheck size={13} /></span>}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              <div className="flex gap-2 mt-1.5">
                <button data-testid="pick-confirm" className={`${BTN} flex-1 text-[#FFFBEF] !py-2.5`} style={{ background: '#DB2777' }} disabled={!pickTarget || (myPending.type === 'guard' && !pickGuess)} onClick={doChooseTarget}>{myPending.type === 'guard' && pickGuess && pickTarget ? d.confirmGuess(CARD_NAMES[pickGuess], playerName(pickTarget)) : pickTarget ? d.confirmPick(playerName(pickTarget)) : d.confirmTarget}</button>
                <button className="px-3 py-2 rounded-2xl font-bold text-sm bg-transparent border-2 border-[#6B2253] text-[#F5C6DD] push" onClick={() => setPickOpen(false)}>{d.cancelPick}</button>
              </div>
            </div>
          </div>
        )}
        {/* Chancellor keep-one modal (my open effect) */}
        {myPending && myPending.type === 'chancellor' && chancellorOpen && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setChancellorOpen(false)}>
            <div data-testid="chancellor-modal" className="max-w-sm w-full text-center max-h-[calc(100dvh-2rem)] overflow-hidden rounded-[24px] border-[3px] border-[#2B2016] p-4 text-[#FFFBEF]" style={{ background: '#3D1230' }} onClick={e => e.stopPropagation()}>
              <div className="disp font-extrabold text-xl">{d.chancellorTitle}</div>
              <div className="flex justify-center gap-1.5 mt-3">
                {myHand.map(c => (
                  <button key={c.id} data-testid="chancellor-keep-pick" data-card-id={c.id} aria-label={CARD_NAMES[c.kind]}
                    onClick={() => setKeepPick(c.id)}
                    className={`rounded-xl push transition ${keepPick === c.id ? 'ring-4 ring-[#F5B02E] -translate-y-1' : ''}`}>
                    <LLCardFace card={c} d={d} size="md" />
                  </button>
                ))}
              </div>
              <button data-testid="chancellor-keep" className={`${BTN} btn-amber w-full mt-4`} disabled={!keepPick}
                onClick={() => { if (!keepPick) return; getNet().nightAction('resolveChancellor', undefined, { keepCardId: keepPick }); setChancellorOpen(false); setKeepPick(null); }}>{keepPick ? `${d.chancellorKeep}: ${CARD_NAMES[myHand.find(c => c.id === keepPick)?.kind ?? 'spy']}` : d.chancellorKeep}</button>
              <button className="font-bold text-sm text-[#F5C6DD] underline mt-3" onClick={() => setChancellorOpen(false)}>{d.cancelPick}</button>
            </div>
          </div>
        )}
        {/* Priest peek modal (private): the seen card flips face-up, then
            flips back over after ~1s — only this client ever holds the
            seen card (priv.mySeen), so nobody else can see it. The chip
            under the table keeps the name for this player afterwards. */}
        {peekOpen && mySeen && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setPeekOpen(false)}>
            <div className={`${CARD} max-w-xs w-full text-center`} onClick={e => e.stopPropagation()}>
              <div className="disp font-extrabold text-xl text-[#2B2016]">{d.peekTitle}</div>
              <p className="font-bold text-sm text-[#5C4B33] mt-1">{d.peekText(playerName(mySeen.targetId))}</p>
              <div className="flex justify-center mt-3">
                {peekFaceUp
                  ? <span key="face" data-testid="peek-face" className="anim-card-flip inline-block"><LLCardFace card={mySeen.card} d={d} size="lg" /></span>
                  : <span key="back" data-testid="peek-back" className="anim-card-flip inline-block"><LLCardBack size="lg" /></span>}
              </div>
              <button className={`${BTN} btn-amber w-full mt-3`} onClick={() => setPeekOpen(false)}>OK</button>
            </div>
          </div>
        )}
        {/* Elimination verdict (v50): staged — face-up hand + one-line cause + spectate */}
        {phase === 'playing' && elimOpen && elimInfo && (
          <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setElimOpen(false)}>
            <div data-testid="elim-overlay" className="card-cream max-w-sm w-full text-center p-5 anim-pop text-[#2B2016]" onClick={e => e.stopPropagation()}>
              <div className="flex justify-center"><HeartBreak /></div>
              <div className="disp font-extrabold text-3xl mt-2 text-[#C23B32]">{d.elimTitle}</div>
              {elimInfo.cause && <p className="font-bold text-sm text-[#5C4B33] mt-2 flex items-center gap-1.5">{elimInfo.cause}{elimInfo.mark}</p>}
              {elimInfo.cards.length > 0 && (
                <div className="flex justify-center gap-2 mt-3">
                  {elimInfo.cards.map(c => <span key={c.id} className="anim-card-flip"><LLCardFace card={c} d={d} size="md" /></span>)}
                </div>
              )}
              <p className="font-bold text-xs text-[#8A7B63] mt-2">{d.elimHandNote}</p>
              <div className="flex gap-2 mt-4">
                <button data-testid="elim-spectate" className={`${BTN} btn-amber flex-1`} onClick={() => setElimOpen(false)}>{d.spectate}</button>
                <button className="px-3 py-2 rounded-2xl font-bold text-sm bg-white border-2 border-[#E5DCC0] text-[#8A7B63] push" onClick={() => { location.href = location.pathname; }}>{d.leaveTable}</button>
              </div>
            </div>
          </div>
        )}
        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={LL_REACTIONS} />
      </div>
    </div>
  );
}
