import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { RollingNumber } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { stripDiacritics, syllables } from '../../../../games/codenames/logic';
import { MIN_PLAYERS, MAX_PLAYERS, CLUE_MAX_LEN } from '../../../../games/just-one/logic';

const SESSION_KEY = 'ct_guest_session:just-one';
const JO_REACTIONS = ['🎯', '🤔', '😅', '🎉', '👀', '🔥', '❓'];

/* ---------- Just One theme: deep teal room, cream clue cards.
 *  Gold #F5B02E = the Mystery Word / score; green #2FBF71 = correct;
 *  red #E5484D = wrong / lost. One colour means one thing. */
const PAGE_BG = 'bg-[#0A1A30]';
const PANEL = 'bg-[#12263F] border-[3px] border-[#2A4A6E] rounded-[24px] shadow-[0_5px_0_#050E1C]';
const TXT = 'text-[#FFF6E0]';
const TXT_MUTED = 'text-[#9FB8D8]';
const TXT_FAINT = 'text-[#6E8FB3]';
const INP_DARK = 'bg-[#0A1A30] border-[3px] border-[#2A4A6E] rounded-2xl text-[#FFF6E0] placeholder:text-[#6E8FB3] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const GREEN = '#2FBF71';
const RED = '#E5484D';

function IcoCrown({ size = 16, className = 'flex-none', filled = true }: { size?: number; className?: string; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" fill={filled ? GOLD : 'none'} stroke={GOLD} strokeWidth="1.8" strokeLinejoin="round" />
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
function IcoCheck({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M4 12.5 9.5 18 20 6.5" />
    </svg>
  );
}
function IcoCard({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3 10h18" />
    </svg>
  );
}

function IcoStar({ size = 13, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.6l-6 3.3 1.3-6.7-5-4.7 6.8-.8Z" />
    </svg>
  );
}
function IcoLashEye({ size = 56, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 0.55} viewBox="0 0 64 36" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" aria-hidden className={className}>
      <path d="M6 8c8 9 18 13 26 13s18-4 26-13" />
      <path d="M14 17l-3 7M32 21v8M50 17l3 7" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#12263F] border-2 text-[#F5B02E] ${urgent ? 'border-[#E5484D] !text-[#FF8A8A]' : 'border-[#2A4A6E]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/* ---------- the mystery card ----------
 * Non-guessers see the 5 numbered words on cream rows; the picked
 * number's row is gold with a star label (that word is the Mystery
 * Word). The guesser never gets these words — this component only
 * renders for non-guessers. */
function MysteryCard({ words, mysteryIndex, mysteryLabel, compact }: { words: string[] | null; mysteryIndex: number | null; mysteryLabel: string; compact?: boolean }) {
  return (
    <div className={`${PANEL} px-2.5 py-2`} data-testid="mystery-card">
      <div className="flex flex-col gap-1.5 [@media(max-height:700px)]:gap-1">
        {(words ?? []).map((w, i) => {
          const isMystery = mysteryIndex === i;
          return (
            <div key={i} data-testid="card-word" data-idx={i} data-mystery={isMystery ? '1' : '0'}
              className={`flex items-center gap-2.5 rounded-2xl px-3 ${compact ? 'py-1 [@media(max-height:700px)]:py-0' : 'py-2.5 [@media(max-height:700px)]:py-0.5'} ${isMystery ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#FFF6E0] text-[#4A3520]'}`}>
              <span className={`disp flex-none w-7 h-7 [@media(max-height:700px)]:w-6 [@media(max-height:700px)]:h-6 rounded-full flex items-center justify-center font-extrabold text-sm ${isMystery ? 'bg-[#2B2016] text-[#F5B02E]' : 'bg-[#E8DCC0] text-[#4A3520]'}`}>{i + 1}</span>
              <span className={`disp font-extrabold ${compact ? 'text-lg' : 'text-xl'} leading-tight truncate`}>{w}</span>
              {isMystery && <span className="flex-1" />}
              {isMystery && <span className="flex-none inline-flex items-center gap-1 disp font-extrabold text-[11px] tracking-wide"><IcoStar size={12} /> {mysteryLabel.toUpperCase()}</span>}
            </div>
          );
        })}
        {(!words || words.length === 0) && (
          <div className="flex items-center justify-center py-3">
            <span className="inline-flex gap-1" aria-hidden>
              <span className="w-2 h-2 rounded-full bg-[#F5B02E] anim-bob" />
              <span className="w-2 h-2 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.15s' }} />
              <span className="w-2 h-2 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.3s' }} />
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/** The guesser's card back: 5 numbered rows with the words covered.
 *  The number buttons live in the stage panel; tapping one picks it
 *  immediately (no separate confirm tap). */
function CardBackPick() {
  return (
    <div className={`${PANEL} px-2.5 py-2`} data-testid="card-back">
      <div className="flex flex-col gap-1.5 [@media(max-height:700px)]:gap-1">
        {[1, 2, 3, 4, 5].map(n => (
          <div key={n} className="flex items-center gap-2.5 rounded-2xl bg-[#16304F] px-3 py-2.5 [@media(max-height:700px)]:py-1">
            <span className="disp flex-none w-7 h-7 rounded-full bg-[#0A1A30] text-[#9FB8D8] flex items-center justify-center font-extrabold text-sm">{n}</span>
            <span className="flex-1 h-3.5 rounded-full bg-[#24466B]" aria-hidden />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Eyes closed: the guesser sees this while clues are written and
 *  compared. No words, no clues — only a dark panel and a closed eye. */
function EyesClosed({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="rounded-[24px] border-[3px] border-[#2A4A6E] bg-[#071426] px-4 py-6 [@media(max-height:700px)]:py-4 flex flex-col items-center justify-center text-center" data-testid="eyes-closed">
      <span className="text-[#FFF6E0] anim-bob"><IcoLashEye size={64} /></span>
      <p className="disp font-extrabold text-2xl text-[#F5B02E] mt-2">{title}</p>
      <p className={`font-bold text-sm ${TXT_MUTED} mt-1.5 leading-snug`}>{sub}</p>
    </div>
  );
}

/** A clue card in the compare / guess grid. Cancelled clues are dark
 *  with a red dashed border and a struck-through word — the shatter
 *  is the game's signature effect (≤600ms transition). */
function ClueCard({ text, by, cancelled, tag }: { text: string; by?: string; cancelled?: boolean; tag: string }) {
  return (
    <div data-testid={cancelled ? 'clue-cancelled' : 'clue-chip'} data-cancelled={cancelled ? '1' : '0'}
      className={`rounded-2xl border-[2.5px] px-3 py-1.5 transition-all duration-500 ${
        cancelled
          ? 'bg-[#0A1A30]/70 text-[#6E8FB3] border-dashed border-[#E5484D]/70 opacity-70 scale-[0.97]'
          : 'bg-[#FFF6E0] text-[#2B2016] border-[#2B2016] shadow-[0_3px_0_#050E1C]'
      }`}>
      <div className={`disp font-extrabold text-lg leading-tight break-words ${cancelled ? 'line-through' : ''}`}>{text}</div>
      {by && <div className={`font-bold text-xs leading-tight [@media(max-height:700px)]:hidden ${cancelled ? 'text-[#6E8FB3]' : 'text-[#8A7B63]'}`}>{by}</div>}
      <div className={`font-extrabold text-xs leading-tight mt-0.5 inline-flex items-center gap-1 ${cancelled ? 'text-[#FF8A8A]' : 'text-[#1E8A4C]'}`}>
        {cancelled ? <IcoCross size={11} /> : <IcoCheck size={12} />} {tag}
      </div>
    </div>
  );
}

/** 13 progress pips: won = green check, lost = red cross, the card in
 *  play = gold star, deck = empty. Extra cards lost to a wrong guess
 *  (no round of their own) fill red pips after the rounds. */
function ProgressStrip({ pub, d }: { pub: Pub; d: any }) {
  const pips: ('won' | 'lost' | 'current' | 'deck')[] = pub.rounds.map(r => (r.outcome === 'correct' ? 'won' : 'lost'));
  const extraLost = pub.lostCount - pub.rounds.filter(r => r.outcome !== 'correct').length;
  for (let i = 0; i < extraLost; i++) pips.push('lost');
  if (pub.phase === 'playing') pips.push('current');
  while (pips.length < 13) pips.push('deck');
  return (
    <div data-testid="progress-strip">
      <div className="flex gap-1">
        {pips.slice(0, 13).map((k, i) => (
          <span key={i} data-testid="progress-pip" data-kind={k}
            className={`flex-1 h-6 [@media(max-height:700px)]:h-5 rounded-md border-2 flex items-center justify-center ${
              k === 'won' ? 'bg-[#2FBF71] border-[#2FBF71] text-white'
              : k === 'lost' ? 'bg-[#E5484D]/25 border-[#E5484D] text-[#FF8A8A]'
              : k === 'current' ? 'bg-[#FFF6E0] border-[#F5B02E] text-[#2B2016] anim-turn-glow'
              : 'bg-transparent border-[#2A4A6E] text-transparent'
            }`}>
            {k === 'won' && <IcoCheck size={13} />}
            {k === 'lost' && <IcoCross size={11} />}
            {k === 'current' && <IcoStar size={12} />}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-3 mt-1 font-extrabold text-[13px]">
        <span className="inline-flex items-center gap-1 text-[#2FBF71]"><IcoCheck size={13} /> {d.wonPile(pub.wonCount)}</span>
        <span className="inline-flex items-center gap-1 text-[#FF8A8A]"><IcoCross size={11} /> {d.lostPile(pub.lostCount)}</span>
        <span className={TXT_MUTED}>{d.deckLeft(pub.deckCount)}</span>
        <span className="flex-1" />
        <span className="disp text-lg leading-none text-[#F5B02E]" data-testid="score-value" data-score={pub.score}><RollingNumber value={pub.score} /></span>
      </div>
    </div>
  );
}

/** Landing hero: a fan of three cream cards, the front one showing
 *  the 5 numbered words with the mystery row gold, clue chips below
 *  (one already cancelled). Abstract sample words only — never a
 *  real card from a live game. */
function HeroCard() {
  const words = ['biển', 'cá', 'sao', 'lá', 'đá'];
  const backCard = (rot: string, left: string) => (
    <div aria-hidden className="absolute top-2 w-[150px] lg:w-[180px] rounded-[18px] border-[3px] border-[#2B2016] bg-[#F3E8CC] px-3 py-2.5 shadow-[0_5px_0_#050E1C]"
      style={{ transform: `rotate(${rot})`, left }}>
      {[0, 1, 2, 3, 4].map(i => <div key={i} className="h-3 rounded-full bg-[#D8C9A3] my-2" />)}
    </div>
  );
  return (
    <div className="relative w-full max-w-[340px] lg:max-w-[420px] mx-auto" aria-hidden>
      <div className="relative h-[196px] lg:h-[228px] [@media(max-height:700px)]:h-[158px]">
        {backCard('-9deg', '6%')}
        {backCard('-4deg', '20%')}
        <div className="absolute top-0 right-[4%] w-[196px] lg:w-[230px] rounded-[18px] border-[3px] border-[#2B2016] bg-[#FFF6E0] px-3 py-2 shadow-[0_6px_0_#050E1C]" style={{ transform: 'rotate(2deg)' }}>
          {words.map((w, i) => (
            <div key={i} className={`flex items-center gap-2 rounded-lg px-2 py-[3px] [@media(max-height:700px)]:py-[1px] ${i === 1 ? 'bg-[#F5B02E]' : ''}`}>
              <span className={`disp w-5 h-5 rounded-full flex items-center justify-center font-extrabold text-xs ${i === 1 ? 'bg-[#2B2016] text-[#F5B02E]' : 'bg-[#E8DCC0] text-[#4A3520]'}`}>{i + 1}</span>
              <span className="disp font-extrabold text-base leading-none text-[#2B2016]">{w}</span>
              {i === 1 && <span className="flex-1" />}
              {i === 1 && <IcoStar size={12} className="text-[#2B2016]" />}
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2 -mt-2 relative">
        <span className="inline-flex rounded-2xl border-[2.5px] border-dashed border-[#E5484D]/70 bg-[#0A1A30] text-[#6E8FB3] px-3 py-1.5 font-extrabold opacity-80 line-through rotate-3">nước</span>
        <span className="inline-flex rounded-2xl border-[2.5px] border-[#2B2016] bg-[#FFF6E0] text-[#2B2016] px-3 py-1.5 font-extrabold shadow-[0_3px_0_#050E1C]">bơi</span>
        <span className="inline-flex rounded-2xl border-[2.5px] border-[#2B2016] bg-[#FFF6E0] text-[#2B2016] px-3 py-1.5 font-extrabold shadow-[0_3px_0_#050E1C]">vây</span>
      </div>
    </div>
  );
}

function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const steps = [
    { n: 1, t: d.step1T, s: d.step1D },
    { n: 2, t: d.step2T, s: d.step2D },
    { n: 3, t: d.step3T, s: d.step3D },
    { n: 4, t: d.step4T, s: d.step4D },
    { n: 5, t: d.step5T, s: d.step5D },
  ];
  const stepRow = (s: { n: number; t: string; s: string }) => (
    <div key={s.n} className="flex items-start gap-2.5 rounded-2xl bg-[#0A1A30] border-2 border-[#2A4A6E] px-3 py-2.5">
      <span className="flex-none w-8 h-8 rounded-full bg-[#F5B02E] text-[#2B2016] disp font-extrabold flex items-center justify-center">{s.n}</span>
      <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFF6E0]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
    </div>
  );
  const sectionTitle = (title: string) => (
    <div className="disp font-extrabold text-lg leading-none text-[#F5B02E]">{title}</div>
  );
  const pages = [
    <div key="p1" className="flex flex-col gap-2">
      {sectionTitle(d.howStepsT)}
      {steps.slice(0, 3).map(stepRow)}
    </div>,
    <div key="p2" className="flex flex-col gap-2">
      {steps.slice(3).map(stepRow)}
      {sectionTitle(d.clueRulesTitle)}
      <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED}`}>{d.clueRulesNote}</p>
    </div>,
    <div key="p3" className="flex flex-col gap-2">
      {sectionTitle(d.scoringTitle)}
      <div className="grid grid-cols-4 gap-1.5">
        {['13', '12', '11', '9–10', '7–8', '4–6', '0–3'].map((n, i) => (
          <span key={n} className={`disp rounded-xl border-2 px-1 py-2 text-center font-extrabold ${i === 0 ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#0A1A30] border-[#2A4A6E] text-[#FFF6E0]'}`}>{n}</span>
        ))}
      </div>
      <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED}`}>{d.scoringNote}</p>
    </div>,
  ];
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${PANEL} max-w-lg w-full flex flex-col p-0 ${TXT}`} onClick={e => e.stopPropagation()} data-testid="howto-modal">
        <div className="flex-none px-4 sm:px-5 pt-3 sm:pt-4 flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <h2 className="disp text-2xl font-extrabold leading-none">{d.how}</h2>
            <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>{d.guideSub}</p>
          </div>
          <button className="flex-none w-10 h-10 rounded-full bg-[#0A1A30] border-2 border-[#2A4A6E] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="px-4 sm:px-5 py-3">{pages[page]}</div>
        <div className="flex-none px-4 sm:px-5 pb-4 pt-1 flex items-center gap-2">
          {page > 0
            ? <button className={`${BTN} bg-[#0A1A30] border-2 border-[#2A4A6E] text-[#FFF6E0] !py-2.5 flex-1`} onClick={() => setPage(page - 1)}>{d.howBack}</button>
            : <span className="flex-1" />}
          <span className="flex gap-1.5" aria-hidden>
            {pages.map((_, i) => <span key={i} className={`w-2 h-2 rounded-full ${i === page ? 'bg-[#F5B02E]' : 'bg-[#2A4A6E]'}`} />)}
          </span>
          {page < pages.length - 1
            ? <button className={`${BTN} btn-amber !py-2.5 flex-1`} onClick={() => setPage(page + 1)}>{d.howNext}</button>
            : <button className={`${BTN} btn-amber !py-2.5 flex-1`} onClick={onClose}>{d.guideClose}</button>}
        </div>
      </div>
    </div>
  );
}

export default function JustOneApp() {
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
  const [clueInputs, setClueInputs] = useState<string[]>(['', '']);
  const [clueErr, setClueErr] = useState('');
  const [guessInput, setGuessInput] = useState('');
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
  // New round: clear the local inputs.
  useEffect(() => { setClueInputs(['', '']); setClueErr(''); setGuessInput(''); }, [pub?.roundNo, pub?.phase]);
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
            CLUE_REJECTED: d.clueErrMystery,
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
      }, 'just-one');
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

  // Stage-change cues: a soft pop when the guess opens, a win/lose sting
  // at the results (cooperative: 7+ is a good table night).
  const prevStageKey = useRef('');
  useEffect(() => {
    if (!pub) return;
    const key = `${pub.phase}:${pub.stage ?? ''}:${pub.roundNo}:${pub.wonCount}`;
    if (prevStageKey.current && prevStageKey.current !== key) {
      if (pub.phase === 'results') sfx(pub.score >= 7 ? 'win' : 'lose', muted);
      else if (pub.stage === 'guess') sfx('pop', muted);
      else if (pub.stage === 'clue') sfx('pop', muted);
    }
    prevStageKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.stage, pub?.roundNo, pub?.wonCount]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'just-one', getNet().getBrokerUrl?.());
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
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const avatarNode = (id: string, size: number) => {
    const pl = pub?.players.find(x => x.id === id);
    return <PlayerAvatar avatarId={pl?.avatar} size={size} fallback={<MouseAvatar seed={id} size={size} state="awake" />} />;
  };
  const iAmGuesser = !!priv?.isGuesser;
  const slots = pub?.slotsPerWriter ?? 1;
  const myClues = priv?.myClues ?? [];
  const iWroteAll = myClues.length >= slots;
  const cardWords = priv?.cardWords ?? null;
  const mysteryWord = priv?.mysteryWord ?? null;

  // Client-side clue check (the host re-checks): empty / too long / the
  // Mystery Word (accent-aware, like Codenames) / duplicate of my other slot.
  const localClueError = (text: string, slot: number): '' | 'empty' | 'tooLong' | 'mystery' | 'duplicate' => {
    const t = text.trim();
    if (!t) return 'empty';
    if (t.length > CLUE_MAX_LEN) return 'tooLong';
    if (mysteryWord) {
      const tokens = syllables(t);
      const undiacriticed = /^[a-z0-9\s]+$/i.test(t);
      const cTokens = undiacriticed ? tokens.map(stripDiacritics) : tokens;
      const mTokens = syllables(mysteryWord);
      const bTokens = undiacriticed ? mTokens.map(stripDiacritics) : mTokens;
      const contains = (a: string[], b: string[]) => a.every(x => b.includes(x));
      if (contains(cTokens, bTokens) || contains(bTokens, cTokens)) return 'mystery';
    }
    const norm = (x: string) => stripDiacritics(x).trim().replace(/\s+/g, ' ');
    const otherLocal = slot === 0 ? clueInputs[1] : clueInputs[0];
    const otherSent = myClues.find(c => c.slot !== slot);
    if ((otherLocal.trim() && norm(otherLocal) === norm(t)) || (otherSent && norm(otherSent.text) === norm(t))) return 'duplicate';
    return '';
  };
  const clueErrText = (e: string) => e === 'empty' ? d.clueErrEmpty : e === 'tooLong' ? d.clueErrTooLong : e === 'mystery' ? d.clueErrMystery : e === 'duplicate' ? d.clueErrDuplicate : '';
  // One send button for every slot (design): validate all unsent
  // slots first, then submit them in order.
  const submitAllClues = () => {
    for (let slot = 0; slot < slots; slot++) {
      if (myClues.some(c => c.slot === slot)) continue;
      const err = localClueError(clueInputs[slot], slot);
      if (err) { setClueErr(clueErrText(err)); return; }
    }
    setClueErr('');
    for (let slot = 0; slot < slots; slot++) {
      if (myClues.some(c => c.slot === slot)) continue;
      getNet().nightAction('submitClue', undefined, { text: clueInputs[slot].trim(), slot });
    }
  };

  // Status label under / beside each player, per stage (design).
  const statusOf = (pid: string): { text: string; kind: 'guesser' | 'done' | 'writing' | 'idle' } => {
    if (!pub || pub.phase !== 'playing') return { text: '', kind: 'idle' };
    if (pid === pub.guesserId) return { text: d.statusGuessShort, kind: 'guesser' };
    if (pub.stage === 'clue') {
      return pub.submittedBy.includes(pid)
        ? { text: d.statusDone, kind: 'done' }
        : { text: d.statusWriting, kind: 'writing' };
    }
    if (pub.stage === 'compare' || pub.stage === 'guess') return { text: d.statusDone, kind: 'done' };
    return { text: '', kind: 'idle' };
  };

  // Last round's outcome moment card (design Correct/Wrong/Pass/
  // Cancelled): shown briefly over the table when a round ends, then
  // it dismisses itself — the engine has already dealt the next round,
  // so there is no "next round" button. The Mystery Word is public
  // only after a correct guess (or at results, where no card shows);
  // after wrong/pass/all-cancelled it stays secret from the guesser,
  // so the card shows the outcome and its cost, never the word.
  const [outcomeCard, setOutcomeCard] = useState<{ key: string; outcome: string; guesserName: string; word: string | null } | null>(null);
  const roundsLen = pub?.rounds.length ?? 0;
  useEffect(() => {
    if (!pub || roundsLen === 0 || pub.phase === 'results') return;
    const r = pub.rounds[roundsLen - 1];
    setOutcomeCard({ key: `${roundsLen}:${r.outcome}`, outcome: r.outcome, guesserName: r.guesserName, word: r.mysteryWord });
    const t = setTimeout(() => setOutcomeCard(null), 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundsLen]);

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#12263F] border-2 border-[#2A4A6E] text-[#FFF6E0] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF6E0] text-sm bg-[#12263F] border-2 border-[#2A4A6E] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#12263F] border-2 border-[#2A4A6E] text-[#FFF6E0] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFF6E0] text-sm bg-[#12263F] border-2 border-[#2A4A6E] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#2A4A6E] lg:border-[#2B2016]' : 'border-[#2A4A6E]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#12263F] text-[#9FB8D8] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#12263F] text-[#9FB8D8]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#12263F] text-[#9FB8D8] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#12263F] text-[#9FB8D8]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#2B2016]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="#0A1A30"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #17365C 0%, #0A1A30 62%)' }}>
        <div className="max-w-md md:max-w-4xl lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="md:grid md:grid-cols-2 md:gap-6 lg:gap-8 md:items-center md:min-h-[calc(100dvh-64px)] md:px-6">
            <div className="md:flex md:flex-col md:justify-center md:gap-4 lg:gap-6 md:py-4 lg:py-8">
              <div className="text-center px-4 pt-2 md:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl sm:text-5xl [@media(max-height:700px)]:text-3xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                <p className="text-[#9FB8D8] font-bold mt-1.5 leading-snug">{d.subtitle}</p>
              </div>
              <HeroCard />
            </div>
            <div className="px-4 pt-2 pb-3 md:pb-5 md:px-0">
              <div className="hidden md:block mb-3">
                <h2 className="disp text-[#FFF6E0] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#9FB8D8] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#9FB8D8]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-2.5 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-3 mb-2.5">
                <span className="flex-1 border-t-2 border-[#2A4A6E]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#2A4A6E]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-2.5 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#E5484D] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className={`font-bold text-sm ${TXT_MUTED} underline inline-flex items-center gap-1`} onClick={() => setForceCreate(true)}><IcoPlus size={13} /> {d.create}</button></p>)}
              {statusBlock(false)}
              {!status && !error && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-2.5`}>{d.landingFoot}</p>}
              <p className="text-center mt-1.5">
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
  const stripSize = (pub?.players.length ?? 0) > 6 ? 34 : (pub?.players.length ?? 0) > 4 ? 40 : 46;
  const playerStripItem = (p: Pub['players'][number]) => {
    const st = statusOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-guesser={p.id === pub?.guesserId ? '1' : '0'}
        className="flex flex-col items-center gap-0.5 min-w-0 flex-1">
        <span className="relative flex-none">
          <span className={`block rounded-full overflow-hidden bg-[#12263F] flex items-center justify-center border-[3px] ${
            st.kind === 'guesser' ? 'border-[#F5B02E] anim-turn-glow' : st.kind === 'done' ? 'border-[#2FBF71]' : 'border-[#2A4A6E]'
          } ${mine ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#0A1A30]' : ''}`}
            style={{ width: stripSize, height: stripSize }}>
            <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, stripSize - 8)}</span>
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {p.isHost && <span className="absolute -bottom-0.5 -left-1.5"><IcoCrown size={13} /></span>}
          {st.kind === 'done' && <span className="absolute -bottom-1 -right-1.5 text-[#2FBF71] anim-pop"><IcoCheck size={15} /></span>}
        </span>
        <span className={`font-extrabold text-[11px] text-center leading-tight truncate w-full ${TXT}`}>
          {p.name}{mine && (pub?.players.length ?? 0) <= 6 ? ` (${d.you})` : ''}
        </span>
        {!p.connected
          ? <span className="text-[9px] font-bold text-red-400 leading-tight">{d.offline}</span>
          : st.text
            ? <span className={`text-[9px] font-extrabold leading-tight whitespace-nowrap w-full text-center inline-flex items-center justify-center gap-0.5 [@media(max-height:700px)]:hidden ${
                st.kind === 'guesser' ? 'text-[#F5B02E]' : st.kind === 'done' ? 'text-[#2FBF71]' : TXT_MUTED
              }`}>{st.kind === 'guesser' && <IcoLashEye size={13} />}{st.text}</span>
            : <span className="text-[10px] leading-tight [@media(max-height:700px)]:hidden">&nbsp;</span>}
      </div>
    );
  };

  const railRow = (p: Pub['players'][number]) => {
    const st = statusOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-guesser={p.id === pub?.guesserId ? '1' : '0'}
        className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 [@media(max-height:800px)]:py-0 bg-[#0A1A30] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''} ${st.kind === 'guesser' ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: st.kind === 'guesser' ? '#F5B02E' : st.kind === 'done' ? '#2FBF71' : '#2A4A6E' }}>
        <span className="relative flex-none">
          <span className="block w-8 h-8 [@media(max-height:800px)]:w-6 [@media(max-height:800px)]:h-6 rounded-full overflow-hidden bg-[#12263F] flex items-center justify-center">{avatarNode(p.id, 30)}</span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        </span>
        <span className="flex-1 min-w-0 font-extrabold truncate text-sm">{p.name}{mine ? ` (${d.you})` : ''}</span>
        {p.isHost && <IcoCrown size={13} />}
        {!p.connected
          ? <span className="text-[10px] font-bold text-red-400 flex-none">{d.offline}</span>
          : st.text && (
            <span className={`text-xs font-extrabold flex-none inline-flex items-center gap-1 ${
              st.kind === 'guesser' ? 'text-[#F5B02E]' : st.kind === 'done' ? 'text-[#2FBF71]' : TXT_MUTED
            }`}>
              {st.kind === 'done' && <IcoCheck size={13} />}
              {st.kind === 'guesser' && <IcoLashEye size={15} />}
              {st.kind === 'guesser' ? d.statusGuesser : st.text}
            </span>
          )}
      </div>
    );
  };

  const stageTitle = pub?.stage === 'pick' ? d.stagePick : pub?.stage === 'clue' ? d.stageClue : pub?.stage === 'compare' ? d.stageCompare : d.stageGuess;
  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#12263F] border-2 border-[#2A4A6E] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg sm:text-xl truncate ${TXT}`}>{d.roundNo(pub.roundNo)} · {stageTitle}</h2>
        <p className={`font-bold text-[13px] ${TXT_MUTED} truncate mt-0.5 [@media(max-height:700px)]:hidden`}>{iAmGuesser ? d.youAreGuesser : d.guessingNow(pub.guesserName ?? '')}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- the focus area: card / clues, by stage and role ---------- */
  const clueGrid = (clues: { text: string; by: string; cancelled?: boolean }[], testid: string) => (
    <div className={`grid ${clues.length > 4 ? 'grid-cols-3' : 'grid-cols-2'} gap-2`} data-testid={testid}>
      {clues.map((c, i) => (
        <ClueCard key={i} text={c.text} by={c.by} cancelled={c.cancelled}
          tag={c.cancelled ? d.clueCancelledTag : d.clueAliveTag} />
      ))}
    </div>
  );
  const cancelledInGuess = pub ? Math.max(0, pub.cluesSubmitted - pub.survivingClues.length) : 0;
  const focusArea = pub && phase === 'playing' && (
    <div data-testid="focus-area" data-stage={pub.stage ?? ''} className="flex flex-col gap-2 min-w-0">
      {pub.stage === 'pick' && (
        iAmGuesser
          ? <CardBackPick />
          : <MysteryCard words={cardWords} mysteryIndex={null} mysteryLabel={d.mysteryWord} />
      )}
      {pub.stage === 'clue' && (
        iAmGuesser
          ? <EyesClosed title={d.eyesClosed} sub={d.eyesClosedSub} />
          : <MysteryCard words={cardWords} mysteryIndex={pub.mysteryIndex} mysteryLabel={d.mysteryWord} />
      )}
      {pub.stage === 'compare' && (
        iAmGuesser
          ? <EyesClosed title={d.eyesClosed} sub={d.eyesClosedSub} />
          : clueGrid((priv?.allClues ?? []).map(c => ({ text: c.text, by: playerName(c.by) + (c.by === joined.playerId ? ` (${d.you})` : ''), cancelled: c.cancelled })), 'compare-clues')
      )}
      {pub.stage === 'guess' && (
        <>
          {!iAmGuesser && <MysteryCard words={cardWords} mysteryIndex={pub.mysteryIndex} mysteryLabel={d.mysteryWord} compact />}
          <div>
            <p className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED} mb-1.5`}>{d.survivingClue.toUpperCase()}</p>
            {clueGrid(pub.survivingClues.map(c => ({ text: c.text, by: playerName(c.by) + (c.by === joined.playerId ? ` (${d.you})` : '') })), 'guess-clues')}
            {cancelledInGuess > 0 && (
              <p className="font-extrabold text-[13px] text-[#FF8A8A] mt-1.5 inline-flex items-center gap-1">
                <IcoCross size={11} /> {d.cancelledCount(cancelledInGuess)}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );

  const waitDots = (
    <span className="inline-flex gap-0.5" aria-hidden>
      <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" />
      <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.15s' }} />
      <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.3s' }} />
    </span>
  );
  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-2.5 [@media(max-height:700px)]:py-2`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'pick' && (
        iAmGuesser ? (
          <div className="text-center">
            <p className="disp font-extrabold text-xl text-[#F5B02E]">{d.yourPick}</p>
            <p className={`font-bold text-[13px] ${TXT_MUTED} leading-snug mt-1 [@media(max-height:800px)]:hidden`}>{d.pickHint}</p>
            <div className="flex gap-2 mt-2.5">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} data-testid={`pick-num-${n}`} disabled={migrating}
                  onClick={() => getNet().nightAction('pickNumber', undefined, { number: n })}
                  className="flex-1 min-h-[52px] [@media(max-height:700px)]:min-h-[44px] rounded-2xl bg-[#0A1A30] text-[#FFF6E0] disp font-extrabold text-2xl push border-2 border-[#2A4A6E] hover:border-[#F5B02E] hover:bg-[#F5B02E] hover:text-[#2B2016] disabled:opacity-40">
                  {n}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-1" data-testid="waiting-pick">
            <p className={`disp font-extrabold text-lg ${TXT} flex items-center justify-center gap-2`}>
              <span className="flex-none">{avatarNode(pub.guesserId ?? '', 26)}</span>
              {d.pickingFor(pub.guesserName ?? '')} {waitDots}
            </p>
            <p className={`font-bold text-[13px] ${TXT_MUTED} leading-snug mt-1 [@media(max-height:700px)]:hidden`}>{d.pickWaitSub(pub.guesserName ?? '')}</p>
          </div>
        )
      )}
      {pub.stage === 'clue' && (
        iAmGuesser ? (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-1.5 flex items-center justify-center gap-2`}>
            {d.waitingClues} {waitDots}
          </p>
        ) : iWroteAll ? (
          <div className="text-center py-1" data-testid="clue-sent">
            <p className={`disp font-extrabold text-xl ${TXT} flex items-center justify-center gap-2`}>
              <span className="text-[#2FBF71] anim-pop inline-flex"><IcoCheck size={22} /></span> {d.clueSent}
            </p>
            <div className="flex flex-wrap justify-center gap-2 mt-2">
              {myClues.map((c, i) => (
                <span key={i} className="inline-flex rounded-2xl border-[2.5px] border-[#2B2016] bg-[#FFF6E0] text-[#2B2016] px-3 py-1.5 disp font-extrabold shadow-[0_3px_0_#050E1C]">{c.text}</span>
              ))}
            </div>
            <p className={`font-bold text-[13px] ${TXT_MUTED} mt-2`}>
              {d.sentWait(pub.submittedBy.length, Math.max(1, connected - 1))}
            </p>
          </div>
        ) : (
          <div>
            <p className={`disp font-extrabold text-lg text-center ${TXT}`}>{d.writeClue}</p>
            {Array.from({ length: slots }).map((_, slot) => {
              const sent = myClues.some(c => c.slot === slot);
              return (
                <input key={slot} data-testid={`clue-input-${slot}`}
                  className={`${INP_DARK} w-full px-3.5 py-2 font-bold text-lg mt-2 ${clueErr ? 'anim-code-shake !border-[#E5484D]' : 'focus:!border-[#F5B02E]'}`}
                  placeholder={slot === 0 ? d.cluePh : d.clue2Ph}
                  value={sent ? (myClues.find(c => c.slot === slot)?.text ?? '') : clueInputs[slot]}
                  maxLength={CLUE_MAX_LEN} disabled={sent}
                  onChange={e => { const next = [...clueInputs]; next[slot] = e.target.value; setClueInputs(next); setClueErr(''); }}
                  onKeyDown={e => { if (e.key === 'Enter') submitAllClues(); }} />
              );
            })}
            {clueErr
              ? <p className="font-extrabold text-sm text-[#FF8A8A] mt-1.5 text-center">{clueErr}</p>
              : <p className={`font-bold text-[13px] ${TXT_MUTED} text-center mt-1.5 [@media(max-height:800px)]:hidden`}>{slots > 1 ? d.clue2Hint : d.clueHint}</p>}
            <button data-testid="send-clue-0" className={`${BTN} btn-amber w-full mt-2 !py-2.5`} disabled={migrating}
              onClick={submitAllClues}>{d.sendClue}</button>
          </div>
        )
      )}
      {pub.stage === 'compare' && (
        <div className="text-center py-1" data-testid="comparing-note">
          <p className={`disp font-extrabold text-lg ${TXT} flex items-center justify-center gap-2`}>
            {iAmGuesser ? d.eyesClosed : d.comparing} {waitDots}
          </p>
          <p className={`font-bold text-[13px] ${TXT_MUTED} leading-snug mt-1`}>
            {iAmGuesser ? d.eyesClosedSub : d.compareSub(pub.guesserName ?? '')}
          </p>
        </div>
      )}
      {pub.stage === 'guess' && (
        iAmGuesser ? (
          <div>
            <p className="disp font-extrabold text-xl text-center text-[#F5B02E]">{d.yourGuess}</p>
            <input data-testid="guess-input" className={`${INP_DARK} w-full px-3.5 py-2 font-bold text-lg mt-2 focus:!border-[#F5B02E]`} placeholder={d.guessPh}
              value={guessInput} maxLength={30}
              onChange={e => setGuessInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && guessInput.trim()) getNet().nightAction('guess', undefined, { text: guessInput.trim() }); }} />
            <p className={`font-bold text-[13px] ${TXT_MUTED} text-center mt-1.5 [@media(max-height:800px)]:hidden`}>{d.guessHint}</p>
            <div className="flex gap-2 mt-2">
              <button data-testid="send-guess" className={`${BTN} btn-amber flex-1 !py-2.5`} disabled={!guessInput.trim() || migrating}
                onClick={() => getNet().nightAction('guess', undefined, { text: guessInput.trim() })}>{d.sendGuess}</button>
              <button data-testid="pass-guess" className={`${BTN} bg-[#0A1A30] border-2 border-[#2A4A6E] text-[#FFF6E0] flex-1 !py-2.5`} disabled={migrating}
                onClick={() => getNet().nightAction('pass')}>{d.passGuess}</button>
            </div>
          </div>
        ) : (
          <div className="text-center py-1" data-testid="waiting-guess">
            <p className={`disp font-extrabold text-lg ${TXT} flex items-center justify-center gap-2`}>
              <span className="flex-none">{avatarNode(pub.guesserId ?? '', 26)}</span>
              {d.guessingFor(pub.guesserName ?? '')} {waitDots}
            </p>
            <p className={`font-bold text-[13px] ${TXT_MUTED} leading-snug mt-1 [@media(max-height:700px)]:hidden`}>{d.guessWaitSub}</p>
          </div>
        )
      )}
    </div>
  );

  /* ---------- outcome moment card (design Correct/Wrong/Pass/Cancelled) ---------- */
  const momentCard = outcomeCard && (() => {
    const o = outcomeCard.outcome;
    const good = o === 'correct';
    const title = good ? d.momentCorrect : o === 'wrong' ? d.momentWrong : o === 'pass' ? d.momentPass : d.momentCancelled;
    const sub = good && outcomeCard.word
      ? d.momentGuessed(outcomeCard.guesserName, outcomeCard.word)
      : o === 'wrong' ? d.momentWrongSub(outcomeCard.guesserName)
      : o === 'pass' ? d.momentPassSub(outcomeCard.guesserName)
      : d.momentCancelledSub;
    const cost = good ? d.momentPlusOne : o === 'wrong' ? d.momentWrongCost : o === 'pass' ? d.momentPassCost : d.momentCancelledCost;
    return (
      <div key={outcomeCard.key} className="fixed inset-0 z-40 bg-black/55 flex items-center justify-center p-5 pointer-events-none" data-testid="outcome-card" data-outcome={o}>
        <div className="anim-pop w-full max-w-sm rounded-[26px] border-[3px] bg-[#0E2238] px-5 py-6 text-center shadow-[0_8px_0_#050E1C]"
          style={{ borderColor: good ? GREEN : RED }}>
          <span className="inline-flex w-16 h-16 rounded-full border-[3px] items-center justify-center" style={{ borderColor: good ? GREEN : RED, color: good ? GREEN : '#FF8A8A' }}>
            {good ? <IcoCheck size={34} /> : <IcoCross size={30} />}
          </span>
          <p className="disp font-extrabold tracking-[0.18em] text-sm mt-3" style={{ color: good ? GREEN : '#FF8A8A' }}>{title}</p>
          {good && outcomeCard.word && (
            <>
              <p className={`disp font-extrabold tracking-[0.18em] text-[11px] ${TXT_MUTED} mt-2.5`}>{d.mysteryWord.toUpperCase()}</p>
              <p className="disp font-extrabold text-4xl leading-tight text-[#FFF6E0] break-words">{outcomeCard.word}</p>
            </>
          )}
          <p className={`font-bold ${TXT} mt-2`}>{sub}</p>
          <p className={`font-extrabold mt-1 ${good ? 'text-[#2FBF71]' : 'text-[#FF8A8A]'}`}>{cost}</p>
        </div>
      </div>
    );
  })();

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #17365C 0%, #0A1A30 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoCard size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 6;
          const codeCard = (
            <div className="bg-[#12263F] border-[3px] border-[#F5B02E] rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#050E1C]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl [@media(max-height:700px)]:text-2xl tracking-[0.18em] text-[#FFF6E0] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#0A1A30] border-2 border-[#2A4A6E] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#0A1A30] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#2A4A6E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && !mine && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#0A1A30] border-2 border-[#2A4A6E] text-red-400 push flex items-center justify-center`} title={d.kick}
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
              <div className="bg-[#0E2238] border-[3px] border-[#2A4A6E] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#050E1C]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #17365C 0%, #0E2238 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroCard /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#12263F] border-2 border-[#2A4A6E] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold leading-none text-xl sm:text-2xl ${TXT}`}>{d.lobby}</h2>
                  <p className={`font-bold text-[13px] ${TXT_MUTED} mt-0.5 [@media(max-height:700px)]:hidden`}>{d.lobbySub}</p>
                </div>
                <span className="flex-1" />
              </div>
              <div className="lg:hidden mt-2 md:col-span-2">{codeCard}</div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <div className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED} [@media(max-height:700px)]:hidden`}>{d.playersOf(pub.players.length, MAX_PLAYERS)}</div>
                <div className={`flex flex-col ${crowded ? 'gap-1 mt-1' : 'gap-1.5 mt-1.5'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
              </div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-xl'} ${TXT} [@media(max-height:700px)]:text-sm`}>{d.settingsTitle}</h3>
                <div className={`font-bold text-[13px] ${TXT_MUTED} mt-2`}>{d.wordLangTitle}</div>
                <span className="flex gap-1.5 mt-1">
                  {(['vi', 'en'] as const).map(wl => (
                    <button key={wl} data-testid={`word-lang-${wl}`} aria-pressed={pub.config.wordLang === wl}
                      disabled={!me?.isHost}
                      className={`flex-1 px-1 ${crowded ? 'py-0.5 min-h-[30px] [@media(max-height:700px)]:min-h-[26px]' : 'py-2 min-h-[44px]'} rounded-2xl border-2 font-extrabold text-sm push ${pub.config.wordLang === wl ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#0A1A30] border-[#2A4A6E] text-[#9FB8D8]'} disabled:opacity-60`}
                      onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { wordLang: wl } }); }}>
                      {wl === 'vi' ? d.wordLangVi : d.wordLangEn}
                    </button>
                  ))}
                </span>
                <div className={`font-bold text-[13px] ${TXT_MUTED} mt-2`}>{d.turnTime}</div>
                <span className="flex gap-1.5 mt-1">
                  {[30, 60, 90, 0].map(v => (
                    <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                      disabled={!me?.isHost}
                      className={`flex-1 px-1 ${crowded ? 'py-0.5 min-h-[30px] [@media(max-height:700px)]:min-h-[26px]' : 'py-2 min-h-[44px]'} rounded-2xl border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#0A1A30] border-[#2A4A6E] text-[#9FB8D8]'} disabled:opacity-60`}
                      onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                      {v === 0 ? d.freeTime : d.secondsUnit(v)}
                    </button>
                  ))}
                </span>
              </div>
              <div className="md:col-span-2">
                {me?.isHost ? (
                  <>
                    <button data-testid="start-game" className={`${BTN} btn-amber w-full mt-2 !py-2.5 [@media(max-height:700px)]:!py-2`} disabled={!!startBlocked}
                      onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                    {startBlocked
                      ? <p className={`font-bold text-sm text-center mt-1.5 ${TXT_MUTED}`}>{startBlocked}</p>
                      : <p className={`font-bold text-[13px] text-center mt-1.5 ${TXT_MUTED} [@media(max-height:700px)]:hidden`}>{d.startInfo}</p>}
                  </>
                ) : (
                  <p className={`font-bold text-sm text-center mt-2 ${TXT_MUTED}`}>{d.waiting} · {d.startInfo}</p>
                )}
              </div>
            </div>
          </div>
          );
        })()}

        {phase === 'playing' && pub && (
          <div className="flex flex-col gap-2 md:grid md:grid-cols-[1fr_300px] lg:grid-cols-[1fr_340px] md:gap-x-4 lg:gap-x-6 md:items-start">
            <div className="flex flex-col gap-2 min-w-0 md:col-start-1 md:row-start-1 md:row-span-2">
              {gameHeader}
              <ProgressStrip pub={pub} d={d} />
              {focusArea}
            </div>
            <div className="md:col-start-2 md:row-start-1 min-w-0">{stagePanel}</div>
            <div className="md:hidden">
              <div className="flex justify-between gap-1" data-testid="players-strip">
                {pub.players.map(p => playerStripItem(p))}
              </div>
              <button data-testid="chat-open" className="w-full h-9 [@media(max-height:700px)]:h-8 text-left bg-[#12263F] border-2 border-[#2A4A6E] rounded-2xl px-3 flex items-center gap-2 mt-1.5" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                {lastChat ? (
                  <>
                    <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
                    <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, JO_REACTIONS)}</span>
                  </>
                ) : (
                  <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
                )}
                <span className="flex-1" />
                {unreadChat > 0 && <span className="flex-none bg-[#E5484D] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
              </button>
            </div>
            <aside className="hidden md:flex flex-col gap-2 min-w-0 md:col-start-2 md:row-start-2">
              <div className={`${PANEL} p-3 [@media(max-height:800px)]:p-2`}>
                <div className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED} [@media(max-height:800px)]:hidden`}>{d.playersTitle}</div>
                <div className="flex flex-col gap-1.5 [@media(max-height:800px)]:gap-1 mt-2 [@media(max-height:800px)]:mt-1">
                  {pub.players.map(p => railRow(p))}
                </div>
              </div>
              <div className={`${PANEL} p-3 [@media(max-height:800px)]:p-2 flex flex-col overflow-hidden h-[190px] [@media(max-height:800px)]:h-[104px]`}>
                <div className={`disp font-extrabold text-lg mb-2 ${TXT} [@media(max-height:800px)]:hidden`}>{d.chatTitle}</div>
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={JO_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const ratingKey = pub.rating as string | null;
          const ratingLabel = ratingKey === 'perfect' ? d.ratingPerfect : ratingKey === 'impressive' ? d.ratingImpressive : ratingKey === 'veryGood' ? d.ratingVeryGood : ratingKey === 'good' ? d.ratingGood : ratingKey === 'average' ? d.ratingAverage : ratingKey === 'notBad' ? d.ratingNotBad : d.ratingEek;
          const outcomeLabel = (o: string) => o === 'correct' ? d.recapCorrect : o === 'wrong' ? d.recapWrong : o === 'pass' ? d.recapPass : d.recapAllCancelled;
          const outcomeColor = (o: string) => o === 'correct' ? GREEN : '#FF8A8A';
          return (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <button className="w-10 h-10 flex-none rounded-2xl bg-[#12263F] border-2 border-[#2A4A6E] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-5 lg:gap-8 md:items-start">
              <div className="flex flex-col gap-2">
                <div className="rounded-[24px] border-[3px] border-[#F5B02E] px-4 py-3 [@media(max-height:700px)]:py-2 text-center shadow-[0_5px_0_#050E1C]"
                  style={{ background: 'radial-gradient(120% 90% at 50% 0%, #17365C 0%, #0E2238 75%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{d.scoreEyebrow}</p>
                  <h2 className="disp font-extrabold text-5xl [@media(max-height:700px)]:text-4xl leading-none mt-1.5 text-[#FFF6E0]" data-testid="results-title">
                    <span data-testid="results-score" data-score={pub.score}><RollingNumber value={pub.score} /></span>
                    <span className={`text-2xl ${TXT_MUTED}`}> / 13</span>
                  </h2>
                  <p className="disp font-extrabold text-xl leading-tight mt-1.5" style={{ color: GOLD }}>{ratingLabel}</p>
                </div>
                <ProgressStrip pub={pub} d={d} />
                <div className="flex justify-between gap-1">
                  {pub.players.map(p => playerStripItem(p))}
                </div>
                {me?.isHost ? (
                  <div className="flex gap-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#12263F] border-2 border-[#2A4A6E] text-[#FFF6E0] flex-1 !py-2.5`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                  </div>
                ) : (
                  <p className={`font-bold text-sm text-center ${TXT_MUTED}`}>{d.waiting}</p>
                )}
              </div>
              <div className="mt-2 md:mt-0">
                <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                <div className="grid grid-cols-2 md:grid-cols-1 gap-1 mt-1.5" data-testid="recap-list">
                  {pub.rounds.map((r, i) => (
                    <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#12263F] border-2 border-[#2A4A6E] px-2.5 py-1 [@media(max-height:700px)]:py-0.5 min-w-0">
                      <span className="flex-none" style={{ color: outcomeColor(r.outcome) }}>
                        {r.outcome === 'correct' ? <IcoCheck size={14} /> : <IcoCross size={12} />}
                      </span>
                      <span className={`font-bold text-xs ${TXT} truncate flex-1 min-w-0`}>
                        {r.guesserName} · <span className="font-extrabold">“{r.mysteryWord ?? '?'}”</span>
                        {r.clues.length > 0 && <span className={`${TXT_MUTED} hidden xl:inline`}> · {r.clues.map(c => c.text).join(', ')}</span>}
                      </span>
                      <span className="font-extrabold text-[13px] flex-none" style={{ color: outcomeColor(r.outcome) }}>{outcomeLabel(r.outcome)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          );
        })()}
      </div>

      {momentCard}
      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
      {pub && (
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={JO_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
