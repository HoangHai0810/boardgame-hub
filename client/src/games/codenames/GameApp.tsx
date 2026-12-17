import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { TurnDot, RollingNumber } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel, IcoSwap } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { clueError, MIN_PLAYERS, MAX_PLAYERS } from '../../../../games/codenames/logic';

const SESSION_KEY = 'ct_guest_session:codenames';
const CN_REACTIONS = ['🎯', '🤔', '😅', '🎉', '👀', '🔥', '❓'];

/* ---------- Codenames theme: deep plum room, cream word cards.
 *  Team Red #C23B32, team Blue #2E7CD6 — one colour means one thing.
 *  Bystander beige #D8CDB2, assassin near-black #14101C. */
const PAGE_BG = 'bg-[#191423]';
const PANEL = 'bg-[#2A2138] border-[3px] border-[#4A3D66] rounded-[24px] shadow-[0_5px_0_#0A0714]';
const TXT = 'text-[#FFF6E0]';
const TXT_MUTED = 'text-[#B9B0D8]';
const TXT_FAINT = 'text-[#7E7398]';
const INP_DARK = 'bg-[#191423] border-[3px] border-[#4A3D66] rounded-2xl text-[#FFF6E0] placeholder:text-[#7E7398] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const TEAM_COLORS = ['#C23B32', '#2E7CD6'] as const;
const KIND_COLORS: Record<string, string> = {
  red: '#C23B32', blue: '#2E7CD6', bystander: '#D8CDB2', assassin: '#14101C',
};

function IcoCrown({ size = 16, className = 'flex-none', filled = true }: { size?: number; className?: string; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" fill={filled ? '#F5B02E' : 'none'} stroke="#F5B02E" strokeWidth="1.8" strokeLinejoin="round" />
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
function IcoMute({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
      <path d="M16 9.5 21 14.5 M21 9.5 16 14.5" />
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
function IcoShuffle({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M3 7h4l10 10h4M3 17h4l2.5-2.5M13.5 9.5 17 6h4M18 3.5 21 6l-3 2.5M18 14.5 21 17l-3 2.5" />
    </svg>
  );
}
function IcoSkull({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 2a8 8 0 0 0-8 8c0 2.9 1.6 5.4 4 6.8V19a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-2.2c2.4-1.4 4-3.9 4-6.8a8 8 0 0 0-8-8Z" />
      <circle cx="9" cy="10.5" r="1.8" fill="#14101C" /><circle cx="15" cy="10.5" r="1.8" fill="#14101C" />
      <path d="M12 13.5 11 16h2Z" fill="#14101C" />
    </svg>
  );
}
function IcoPin({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Z" />
      <circle cx="12" cy="9" r="2.6" fill="#FFF6E0" />
    </svg>
  );
}
function IcoKey({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <circle cx="8" cy="12" r="4.5" /><path d="M12.5 12H21M18 12v3.5M15 12v2.5" />
    </svg>
  );
}
function IcoShield({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M12 3 5 5.5v5c0 4.6 3 8.4 7 10 4-1.6 7-5.4 7-10v-5Z" />
    </svg>
  );
}
function IcoStar({ size = 12, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 2.5 14.9 8.6 21.5 9.5 16.7 14.1 17.9 20.7 12 17.5 6.1 20.7 7.3 14.1 2.5 9.5 9.1 8.6Z" />
    </svg>
  );
}
/** Geometric key mark (design 2026-12-17): circle = Red, diamond =
 *  Blue, square = bystander, skull = assassin — colourblind-safe. */
function KindMark({ kind, color, size = 12 }: { kind: string; color: string; size?: number }) {
  if (kind === 'assassin') return <span style={{ color }}><IcoSkull size={size + 2} /></span>;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {kind === 'red' && <circle cx="12" cy="12" r="8" fill={color} />}
      {kind === 'blue' && <path d="M12 3 21 12 12 21 3 12Z" fill={color} />}
      {kind === 'bystander' && <rect x="5" y="5" width="14" height="14" rx="2" fill="none" stroke={color} strokeWidth="3" />}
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#2A2138] border-2 text-[#F5B02E] ${urgent ? 'border-[#C23B32] !text-[#F87171]' : 'border-[#4A3D66]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/* ---------- the 5×5 board ----------
 * Design 2026-12-17 (+ legibility points confirmed 2026-12-07):
 * Operative view — cream while hidden, solid colour + geometric mark
 * once revealed. Spymaster view — solid key colour + mark while the
 * card is still in play, dimmed with a struck-through word once
 * revealed, so flipped vs unflipped reads at a glance. Tap = guess;
 * press-and-hold = pin the team's "considering" marker (gold ring +
 * gold star). */
function WordCard({ word, idx, kind, revealed, spyView, pinned, canGuess, canPin, onGuess, onPin }: {
  word: string; idx: number;
  kind: string | null; // revealed kind, or the Spymaster's secret kind
  revealed: boolean; spyView: boolean; pinned: boolean;
  canGuess: boolean; canPin: boolean;
  onGuess: (idx: number) => void; onPin: (idx: number) => void;
}) {
  const timer = useRef(0);
  const pinFired = useRef(false);
  const clearTimer = () => { if (timer.current) { clearTimeout(timer.current); timer.current = 0; } };
  const dimmed = spyView && revealed; // flipped card in the key view
  const solid = kind === 'red' || kind === 'blue';
  const bg = dimmed
    ? 'bg-[#241C33] text-[#8E84AC]'
    : kind === null
      ? 'bg-[#FFF6E0] text-[#2B2016]'
      : kind === 'assassin'
        ? 'bg-[#14101C] text-[#FFF6E0]'
        : kind === 'bystander'
          ? spyView && !revealed ? 'bg-[#3A3049] text-[#D8CDB2]' : 'bg-[#D8CDB2] text-[#2B2016]'
          : 'text-white';
  const borderColor = pinned
    ? '#F5B02E'
    : dimmed
      ? kind === 'bystander' ? '#8A7B63' : KIND_COLORS[kind ?? 'bystander']
      : kind === 'assassin' ? '#C23B32' : '#2B2016';
  const markColor = dimmed
    ? kind === 'bystander' ? '#8A7B63' : KIND_COLORS[kind ?? 'bystander']
    : kind === 'assassin' ? '#F87171'
      : kind === 'bystander' ? (spyView && !revealed ? '#D8CDB2' : 'rgba(43,32,22,0.45)')
        : '#FFFFFF';
  return (
    <button
      data-testid="word-card" data-idx={idx} data-kind={kind ?? 'hidden'} data-revealed={revealed ? '1' : '0'} data-pinned={pinned ? '1' : '0'}
      className={`relative w-full min-h-[clamp(34px,5.8dvh,50px)] lg:min-h-[clamp(44px,8.5dvh,84px)] rounded-xl lg:rounded-2xl border-[2.5px] px-1 py-1.5 flex flex-col items-center justify-center push select-none touch-none ${bg} ${revealed && !spyView ? 'anim-card-flip' : ''} ${pinned ? 'ring-[3px] ring-[#F5B02E]/60' : ''} ${canGuess ? 'cursor-pointer' : 'cursor-default'}`}
      style={{ borderColor, ...(solid && !dimmed ? { background: KIND_COLORS[kind!] } : {}) }}
      disabled={!canGuess && !canPin}
      onContextMenu={e => e.preventDefault()}
      onPointerDown={e => {
        if (!canGuess && !canPin) return;
        e.preventDefault();
        pinFired.current = false;
        clearTimer();
        if (canPin) timer.current = window.setTimeout(() => { pinFired.current = true; onPin(idx); }, 450);
      }}
      onPointerUp={() => { clearTimer(); if (pinFired.current) { pinFired.current = false; return; } if (canGuess) onGuess(idx); }}
      onPointerLeave={clearTimer}
      onPointerCancel={clearTimer}
    >
      {pinned && (
        <span className="absolute -top-2 -right-1.5 w-5 h-5 rounded-full bg-[#F5B02E] text-[#2B2016] flex items-center justify-center border-2 border-[#191423] anim-badge-pop z-10" aria-hidden>
          <IcoStar size={11} />
        </span>
      )}
      {kind !== null && (
        <span className="absolute top-1 right-1.5" aria-hidden>
          <KindMark kind={kind} color={markColor} size={11} />
        </span>
      )}
      <span className={`disp font-extrabold text-[clamp(11px,3.4vw,13px)] lg:text-[17px] leading-[1.15] text-center line-clamp-2 break-words px-0.5 ${dimmed ? 'line-through decoration-2' : ''}`}>{word}</span>
    </button>
  );
}

/** Landing hero: a mini 5×5 board, a few cards already "revealed". */
function HeroGrid() {
  const cells: { w: string; k: string | null }[] = [
    { w: 'biển', k: 'red' }, { w: 'cá', k: null }, { w: 'sao', k: 'blue' }, { w: 'lá', k: null }, { w: 'đá', k: 'red' },
    { w: 'mưa', k: null }, { w: 'nắng', k: 'blue' }, { w: 'rừng', k: null }, { w: 'núi', k: 'red' }, { w: 'sông', k: null },
    { w: 'chim', k: null }, { w: 'hoa', k: 'blue' }, { w: 'trái', k: null }, { w: 'cây', k: 'red' }, { w: 'nhà', k: null },
    { w: 'xe', k: null }, { w: 'đường', k: 'blue' }, { w: 'sách', k: null }, { w: 'trường', k: 'red' }, { w: 'bệnh', k: null },
    { w: 'viện', k: null }, { w: 'thầy', k: 'blue' }, { w: 'cơm', k: null }, { w: 'phở', k: 'red' }, { w: 'trăng', k: 'assassin' },
  ];
  return (
    <div className="w-full max-w-[340px] lg:max-w-[420px] mx-auto grid grid-cols-5 gap-1.5 -rotate-1" aria-hidden>
      {cells.map((c, i) => (
        <div key={i} className={`min-h-[44px] lg:min-h-[52px] rounded-lg lg:rounded-xl border-2 flex items-center justify-center px-0.5 ${c.k === null ? 'bg-[#FFF6E0] border-[#2B2016]' : c.k === 'assassin' ? 'bg-[#14101C] border-[#C23B32]' : ''}`}
          style={c.k === 'red' ? { background: '#C23B32', borderColor: '#2B2016' } : c.k === 'blue' ? { background: '#2E7CD6', borderColor: '#2B2016' } : undefined}>
          {c.k === 'assassin'
            ? <IcoSkull size={18} className="text-[#FFF6E0]" />
            : <span className={`disp font-extrabold text-[11px] lg:text-[13px] leading-none text-center ${c.k === null ? 'text-[#2B2016]' : 'text-white'}`}>{c.w}</span>}
        </div>
      ))}
    </div>
  );
}

function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  const steps = [
    { n: 1, t: d.step1T, s: d.step1D },
    { n: 2, t: d.step2T, s: d.step2D },
    { n: 3, t: d.step3T, s: d.step3D },
  ];
  const keyCells = ['red', 'blue', 'bystander', 'red', 'blue', 'bystander', 'red', 'assassin', 'blue', 'red', 'bystander', 'blue', 'red', 'bystander', 'blue', 'red', 'blue', 'red', 'bystander', 'blue', 'red', 'bystander', 'blue', 'red', 'blue']; // 9 red / 8 blue / 7 bystander / 1 assassin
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
          <button className="flex-none w-10 h-10 rounded-full bg-[#191423] border-2 border-[#4A3D66] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#2B2016] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFF6E0]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
                </div>
              ))}
            </div>
          ))}
          {section(d.keyTitle, (
            <div className="mt-2">
              <div className="grid grid-cols-5 gap-1.5 w-full max-w-[280px] mx-auto" aria-hidden>
                {keyCells.map((k, i) => (
                  <div key={i} className="h-9 rounded-lg border-2 flex items-center justify-center"
                    style={{ background: k === 'bystander' ? '#FFF6E0' : KIND_COLORS[k], borderColor: k === 'assassin' ? '#C23B32' : '#2B2016' }}>
                    {k === 'assassin' && <IcoSkull size={15} className="text-[#FFF6E0]" />}
                  </div>
                ))}
              </div>
              <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-2 text-center`}>{d.keyNote}</p>
              <div className="flex items-center justify-center gap-4 mt-1.5" aria-hidden>
                {([['red', d.legendRed], ['blue', d.legendBlue], ['bystander', d.legendNeutral], ['assassin', d.legendAssassin]] as const).map(([k, label]) => (
                  <span key={k} className={`inline-flex items-center gap-1.5 font-extrabold text-xs ${TXT_MUTED}`}>
                    <KindMark kind={k} color={k === 'bystander' ? '#D8CDB2' : KIND_COLORS[k]} size={11} /> {label}
                  </span>
                ))}
              </div>
            </div>
          ))}
          {section(d.scoringTitle, note(d.scoringNote))}
          {section(d.clueRulesTitle, note(d.clueRulesNote))}
          {section(d.winTitle, note(d.winNote))}
        </div>
        <div className="flex-none px-4 sm:px-5 pb-4 pt-2">
          <button className={`${BTN} btn-amber w-full !py-2.5`} onClick={onClose}>{d.guideClose}</button>
        </div>
      </div>
    </div>
  );
}

export default function CodenamesApp() {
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
  const [clueInput, setClueInput] = useState('');
  const [clueNum, setClueNum] = useState<number | null>(2);
  const [clueErr, setClueErr] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  const netRef = useRef<Net | null>(null);
  const voiceRef = useRef<VoiceHandle | null>(null);
  const [voiceSpeaker, setVoiceSpeaker] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMic, setVoiceMic] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const spyMutedRef = useRef(false);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(new Set());
  const autoVoiceRef = useRef('');
  const voiceOptOutRef = useRef(false);
  const phase = pub?.phase ?? 'lobby';
  const toggleGuard = useRef(0);
  const me = pub?.players.find(p => p.id === joined?.playerId);
  const toggleMuted = () => setMuted(m => { localStorage.setItem('ct_muted', m ? '0' : '1'); return !m; });
  useEffect(() => { if (!muted) ensureCtx(); }, [muted]);
  useEffect(() => { setClueInput(''); setClueErr(''); setClueNum(2); }, [pub?.stage, pub?.activeTeam, pub?.phase]);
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
            CLUE_REJECTED: d.clueErrBoard,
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
      }, 'codenames');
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

  // Stage-change cues: a soft pop when a phase that needs me starts,
  // a win/lose sting at the reveal of a guess or the results.
  const prevStageKey = useRef('');
  useEffect(() => {
    if (!pub) return;
    const key = `${pub.phase}:${pub.stage ?? ''}:${pub.activeTeam}:${pub.revealed.filter(Boolean).length}`;
    if (prevStageKey.current && prevStageKey.current !== key) {
      if (pub.phase === 'results') sfx(pub.winner === me?.team ? 'win' : 'lose', muted);
      else if (pub.stage === 'guess') sfx('pop', muted);
    }
    prevStageKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.stage, pub?.activeTeam, pub?.revealed]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'codenames', getNet().getBrokerUrl?.());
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
    if (spyMutedRef.current) return; // Spymaster stays muted until the turn ends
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
  const myTeam = me?.team ?? 0;
  const iAmSpymaster = !!me?.isSpymaster;
  const activeSpyId = pub?.players.find(p => p.team === pub?.activeTeam && p.isSpymaster)?.id ?? null;
  const iAmActiveSpy = !!pub && pub.activeTeam === myTeam && iAmSpymaster;
  // Rulebook silence: the Spymaster cannot chat or speak from giving
  // the clue until the turn ends (host drops chat; mic auto-mutes).
  const spyMuted = !!pub && pub.phase === 'playing' && pub.stage === 'guess' && iAmActiveSpy;
  spyMutedRef.current = spyMuted;
  const preSilenceMutedRef = useRef(false);
  useEffect(() => {
    const vh = voiceRef.current;
    if (!vh || voiceMic !== 'on') return;
    if (spyMuted) {
      preSilenceMutedRef.current = voiceMuted;
      try { vh.setMuted(true); } catch { /* noop */ }
      setVoiceMuted(true);
    } else {
      try { vh.setMuted(preSilenceMutedRef.current); } catch { /* noop */ }
      setVoiceMuted(preSilenceMutedRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spyMuted]);
  const iAmGuesser = !!pub && pub.phase === 'playing' && pub.stage === 'guess' && pub.activeTeam === myTeam && !iAmSpymaster;
  const myKey = priv?.key ?? null;
  const [assassinDismissed, setAssassinDismissed] = useState(false);
  useEffect(() => { if (phase !== 'results') setAssassinDismissed(false); }, [phase]);

  const submitClue = () => {
    if (!pub) return;
    const err = clueError(pub as any, clueInput);
    if (err) { setClueErr(err === 'tooLong' ? d.clueErrTooLong : err === 'boardWord' ? d.clueErrBoard : d.clueErrEmpty); return; }
    setClueErr('');
    getNet().nightAction('giveClue', undefined, { word: clueInput.trim(), number: clueNum });
  };

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    const p = pub.players.find(x => x.id === pid);
    if (!p) return 'idle';
    if (pub.stage === 'clue') return pid === activeSpyId ? 'turn' : 'idle';
    if (pub.stage === 'guess') {
      if (p.team !== pub.activeTeam) return 'idle';
      if (p.isSpymaster) return 'done';
      return 'turn';
    }
    return 'idle';
  };

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#2A2138] border-2 border-[#4A3D66] text-[#FFF6E0] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF6E0] text-sm bg-[#2A2138] border-2 border-[#4A3D66] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#2A2138] border-2 border-[#4A3D66] text-[#FFF6E0] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFF6E0] text-sm bg-[#2A2138] border-2 border-[#4A3D66] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#4A3D66] lg:border-[#2B2016]' : 'border-[#4A3D66]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#2A2138] text-[#B9B0D8] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#2A2138] text-[#B9B0D8]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#2A2138] text-[#B9B0D8] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#2A2138] text-[#B9B0D8]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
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
            heroBg="#241532"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #33244A 0%, #191423 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl sm:text-5xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                <p className="text-[#B9B0D8] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <HeroGrid />
            </div>
            <div className="px-4 pt-3 pb-5 lg:mt-0">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF6E0] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#B9B0D8] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#B9B0D8]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#4A3D66]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#4A3D66]" />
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
              <p className="text-center mt-3">
                <button className={`font-bold text-sm ${TXT_MUTED} underline`} onClick={() => setShowHelp(true)}>{d.howScoring}</button>
              </p>
            </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  const teamCounts = [0, 1].map(ti => pub?.players.filter(p => p.team === ti).length ?? 0);
  const spymasterMissing = pub && (!pub.players.some(p => p.team === 0 && p.isSpymaster) || !pub.players.some(p => p.team === 1 && p.isSpymaster));
  const startBlocked = connected < MIN_PLAYERS ? d.needPlayers : (teamCounts[0] < 2 || teamCounts[1] < 2 ? d.needTeams : (spymasterMissing ? d.needSpymaster : ''));

  const stripSize = (pub?.players.length ?? 0) > 8 ? 28 : (pub?.players.length ?? 0) > 6 ? 30 : 44;
  const railCrowded = (pub?.players.length ?? 0) > 8;
  const playerStripItem = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const isSpy = p.isSpymaster && phase === 'playing';
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-team={p.team} data-spymaster={isSpy ? '1' : '0'}
        className="flex flex-col items-center gap-0.5 min-w-0" style={{ width: stripSize + 16 }}>
        <span className="relative flex-none">
          <span className={`block rounded-full overflow-hidden bg-[#2A2138] flex items-center justify-center border-[3px] ${mine ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#191423]' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
            style={{ borderColor: TEAM_COLORS[p.team], width: stripSize, height: stripSize }}>
            <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, stripSize - 8)}</span>
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {isSpy && <span className="absolute -top-1 -right-1.5 w-5 h-5 rounded-full bg-[#F5B02E] text-[#2B2016] flex items-center justify-center border-2 border-[#191423]"><IcoCrown size={11} /></span>}
          {p.isHost && <span className="absolute -bottom-0.5 -left-1.5"><IcoCrown size={13} /></span>}
          {ts !== 'idle' && <span className="absolute -bottom-1 -right-1.5"><TurnDot state={ts} size={18} /></span>}
        </span>
        <span className={`font-extrabold text-[11px] text-center leading-tight truncate w-full ${TXT}`}>
          {p.name}{mine ? ` (${d.you})` : ''}
        </span>
        {!p.connected && <span className="text-[9px] font-bold text-red-400 -mt-0.5">{d.offline}</span>}
      </div>
    );
  };

  const railRow = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const isSpy = p.isSpymaster && phase === 'playing';
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-team={p.team} data-spymaster={isSpy ? '1' : '0'}
        className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 ${railCrowded ? 'py-1' : 'py-1.5'} bg-[#191423] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: TEAM_COLORS[p.team] }}>
        <span className="relative flex-none">
          <span className={`block ${railCrowded ? 'w-6 h-6' : 'w-8 h-8'} rounded-full overflow-hidden bg-[#2A2138] flex items-center justify-center ${p.connected ? '' : 'opacity-40 grayscale'}`}>{avatarNode(p.id, railCrowded ? 22 : 30)}</span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        </span>
        <span className="flex-1 min-w-0 font-extrabold truncate text-sm">{p.name}{mine ? ` (${d.you})` : ''}</span>
        {p.isHost && <IcoCrown size={13} />}
        {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
        {isSpy && <span className="flex-none w-6 h-6 rounded-full bg-[#F5B02E] text-[#2B2016] flex items-center justify-center"><IcoCrown size={13} /></span>}
        {ts !== 'idle' && <TurnDot state={ts} size={18} />}
      </div>
    );
  };

  const headerSub = !pub ? '' : pub.stage === 'clue'
    ? d.teamTurn(pub.activeTeam === 0 ? d.teamRed : d.teamBlue)
    : d.teamGuessing(pub.activeTeam === 0 ? d.teamRed : d.teamBlue);
  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#2A2138] border-2 border-[#4A3D66] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.roundLabel(pub.rounds.length + 1)}</h2>
        <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>{headerSub}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  const scoreBar = pub && (
    <div className="flex items-stretch gap-2" data-testid="score-bar">
      {[0, 1].map(ti => {
        const total = pub.startingTeam === ti ? 9 : 8;
        const left = pub.remaining[ti];
        return (
          <div key={ti} className={`${PANEL} flex-1 px-3 py-1 flex items-center gap-2 ${pub.activeTeam === ti && phase === 'playing' ? 'anim-turn-glow' : ''}`} style={{ borderColor: TEAM_COLORS[ti] }}>
            <span className="w-3.5 h-3.5 rounded-full flex-none" style={{ background: TEAM_COLORS[ti] }} />
            <span className={`disp font-extrabold text-sm sm:text-base ${TXT} truncate`}>{ti === 0 ? d.teamRed : d.teamBlue}</span>
            <span className="flex gap-0.5 lg:gap-1" aria-hidden>
              {Array.from({ length: total }).map((_, i) => (
                <span key={i} className="w-1.5 h-1.5 lg:w-2 lg:h-2 rounded-full" style={{ background: i < left ? TEAM_COLORS[ti] : '#4A3D66' }} />
              ))}
            </span>
            <span className="flex-1" />
            <span className="disp font-extrabold text-[28px] leading-none" style={{ color: TEAM_COLORS[ti] }} data-testid={`remaining-${ti}`} data-remaining={left}><RollingNumber value={left} /></span>
          </div>
        );
      })}
    </div>
  );

  const clueBanner = pub && phase === 'playing' && pub.clue && (
    <div className={`${PANEL} px-3 py-1 flex items-center gap-2`} data-testid="clue-banner" style={{ borderColor: TEAM_COLORS[pub.activeTeam] }}>
      <span className={`font-bold text-xs ${TXT_FAINT} uppercase tracking-wide flex-none`}>{d.clueIs}:</span>
      <span className="disp font-extrabold text-xl leading-none flex-1 truncate" style={{ color: TEAM_COLORS[pub.activeTeam] }} data-testid="clue-text">“{pub.clue.word}” · {pub.clue.number === null ? '∞' : pub.clue.number}</span>
      <span className={`font-bold text-xs ${TXT_MUTED} flex-none`}>
        {pub.guessesLeft === null ? d.guessUnlimited(pub.guessesMade) : d.guessCount(pub.guessesMade, pub.guessesLeft)}
      </span>
    </div>
  );

  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-1.5`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'clue' && (
        iAmActiveSpy ? (
          <div>
            <div className="flex gap-2">
              <input data-testid="clue-input" className={`${INP_DARK} flex-1 min-w-0 px-3 py-2 font-bold focus:border-[#F5B02E]`} placeholder={d.cluePh}
                value={clueInput} maxLength={30} onChange={e => { setClueInput(e.target.value); setClueErr(''); }}
                onKeyDown={e => { if (e.key === 'Enter') submitClue(); }} />
              <button data-testid="send-clue" className={`${BTN} btn-amber !py-2 !px-4 flex-none`} disabled={migrating} onClick={submitClue}>{d.sendClue}</button>
            </div>
            {clueErr && <p className="font-bold text-sm text-red-400 mt-1.5 text-center">{clueErr}</p>}
            <p className={`font-bold text-xs ${TXT_MUTED} mt-2`}>{d.clueNumber}</p>
            <div className="flex gap-1 mt-1">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                <button key={n} data-testid={`clue-num-${n}`} aria-pressed={clueNum === n}
                  className={`flex-1 h-10 rounded-xl border-2 font-extrabold text-sm push ${clueNum === n ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#191423] border-[#4A3D66] text-[#FFF6E0]'}`}
                  onClick={() => setClueNum(n)}>{n}</button>
              ))}
              <button data-testid="clue-num-inf" aria-pressed={clueNum === null}
                className={`flex-1 h-10 rounded-xl border-2 font-extrabold text-sm push ${clueNum === null ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#191423] border-[#4A3D66] text-[#FFF6E0]'}`}
                onClick={() => setClueNum(null)}>∞</button>
            </div>
          </div>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`} data-testid="waiting-clue">
            <span className="flex-none">{avatarNode(activeSpyId ?? '', 26)}</span>
            <IcoCrown size={15} /> {d.waitingClue(playerName(activeSpyId))}
            <span className="inline-flex gap-0.5" aria-hidden>
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.15s' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.3s' }} />
            </span>
          </p>
        )
      )}
      {pub.stage === 'guess' && (
        iAmActiveSpy ? (
          <p className={`font-extrabold text-base ${TXT_MUTED} text-center py-2.5 flex items-center justify-center gap-2`} data-testid="spymaster-silent"><IcoShield size={20} className="text-[#F5B02E]" /> {d.spymasterSilent}</p>
        ) : iAmGuesser ? (
          <div>
            <p className={`disp font-extrabold text-base text-center ${TXT}`}>{d.yourTurnGuess}</p>
            <p className={`font-bold text-xs text-center ${TXT_MUTED} mt-0.5`}>{d.pinHint}</p>
            <button data-testid="end-guessing" className={`${BTN} w-full mt-1.5 !py-1.5 ${pub.guessesMade < 1 ? 'bg-[#191423] border-2 border-[#4A3D66] text-[#FFF6E0]' : 'btn-amber'}`}
              disabled={migrating || pub.guessesMade < 1}
              onClick={() => getNet().nightAction('endGuessing')}>
              {pub.guessesMade < 1 ? d.endGuessingNeedOne : d.endGuessing}
            </button>
          </div>
        ) : (
          <div className="text-center py-2">
            <p className={`font-extrabold text-base ${TXT_MUTED}`}>{d.waitingOther}</p>
            <p className={`font-bold text-xs ${TXT_FAINT} mt-0.5`}>{d.waitingOtherSub}</p>
          </div>
        )
      )}
    </div>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #33244A 0%, #191423 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoKey size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 9;
          const codeCard = (
            <div className="bg-[#2A2138] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#0A0714]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className={`disp font-extrabold ${crowded ? 'text-2xl' : 'text-3xl'} tracking-[0.18em] text-[#FFF6E0] leading-none mt-0.5`} data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#191423] border-2 border-[#4A3D66] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            const inner = (<>
              <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 18 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 18 : 30} state="awake" />} /></span>
              <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine && !crowded ? ` (${d.you})` : ''}</span>
              {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
              {mine ? (
                <button data-testid="set-spymaster" aria-pressed={p.isSpymaster} title={d.spymasterHint}
                  className={`flex-none ${crowded ? 'w-6 h-6' : 'w-8 h-8'} rounded-full border-2 push flex items-center justify-center ${p.isSpymaster ? 'bg-[#F5B02E] border-[#2B2016]' : 'bg-[#191423] border-[#4A3D66]'}`}
                  onClick={e => { e.stopPropagation(); getNet().nightAction('setSpymaster'); }}>
                  <IcoCrown size={15} filled={p.isSpymaster} />
                </button>
              ) : p.isSpymaster ? (
                <span className={`flex-none ${crowded ? 'w-6 h-6' : 'w-8 h-8'} rounded-full bg-[#F5B02E] border-2 border-[#2B2016] flex items-center justify-center`}><IcoCrown size={15} /></span>
              ) : null}
              {mine && (
                <span className={`flex-none inline-flex items-center gap-1 font-extrabold text-white rounded-full ${crowded ? 'text-[10px] px-1.5 py-0.5' : 'text-[11px] px-2 py-1'}`} style={{ background: TEAM_COLORS[p.team] }}>
                  <IcoSwap size={12} /> {d.switchTeam}
                </span>
              )}
              {me?.isHost && !mine && (
                <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#191423] border-2 border-[#4A3D66] text-red-400 push flex items-center justify-center`} title={d.kick}
                  onClick={e => { e.stopPropagation(); getNet().kick(p.id); }}>
                  <IcoCross size={13} />
                </span>
              )}
            </>);
            const cls = `flex items-center ${crowded ? 'gap-1.5 px-2' : 'gap-2 px-2.5'} rounded-2xl border-2 w-full text-left ${crowded ? 'py-0.5' : 'py-1.5'} bg-[#191423] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`;
            const border = { borderColor: TEAM_COLORS[p.team] };
            return mine ? (
              <button key={p.id} data-testid="lobby-player" data-player-id={p.id} data-team={p.team} data-switch="1"
                className={`${cls} push`} style={border} title={d.switchTeamHint}
                onClick={() => getNet().nightAction('switchTeam')}>
                <span data-testid="switch-team" className="contents">{inner}</span>
              </button>
            ) : (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id} data-team={p.team} className={cls} style={border}>{inner}</div>
            );
          };
          return (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[520px]">
              <div className="bg-[#241532] border-[3px] border-[#4A3D66] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#0A0714]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #33244A 0%, #241532 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroGrid /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#2A2138] border-2 border-[#4A3D66] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold leading-none text-xl sm:text-2xl ${TXT}`}>{d.lobby}</h2>
                  <p className={`font-bold text-[13px] ${TXT_MUTED} mt-0.5`}>{d.lobbyCount(pub.players.length)}</p>
                </div>
                <span className="flex-1" />
                {me?.isHost && (
                  <button data-testid="shuffle-teams" className="disp font-extrabold text-xs bg-[#191423] border-2 border-[#4A3D66] text-[#F5B02E] rounded-full px-2.5 py-1.5 push inline-flex items-center gap-1" onClick={() => getNet().nightAction('shuffleTeams')}><IcoShuffle size={13} /> {d.shuffleTeams}</button>
                )}
              </div>
              <div className="lg:hidden mt-2 md:col-span-2">{codeCard}</div>
              <div className={`${PANEL} ${crowded ? 'p-1.5 mt-1' : 'p-2.5 mt-2'}`}>
                <div className="flex items-center gap-2">
                  <span className={`font-extrabold ${crowded ? 'text-sm' : 'text-base'} ${TXT}`}>{d.playersCount(pub.players.length)}</span>
                  <span className={`font-bold text-sm ${TXT_MUTED}`}>{pub.players.length}/{MAX_PLAYERS}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-1.5">
                  {[0, 1].map(ti => (
                    <div key={ti} className="min-w-0">
                      <div className="flex items-center gap-1.5 px-0.5">
                        <span className="w-3 h-3 rounded-full flex-none" style={{ background: TEAM_COLORS[ti] }} />
                        <span className="disp font-extrabold text-sm truncate" style={{ color: TEAM_COLORS[ti] }}>{ti === 0 ? d.teamRed : d.teamBlue}</span>
                        <span className={`font-bold text-xs ${TXT_MUTED}`}>· {teamCounts[ti]}</span>
                      </div>
                      <div className={`flex flex-col ${crowded ? 'gap-0.5 mt-1' : 'gap-1.5 mt-1.5'}`}>
                        {pub.players.filter(p => p.team === ti).map(p => lobbyRow(p))}
                      </div>
                    </div>
                  ))}
                </div>
                <p className={`font-bold ${crowded ? 'text-[11px] mt-1' : 'text-xs mt-2'} ${TXT_FAINT}`}>{d.spymasterHint}</p>
              </div>
              <div className={`${PANEL} ${crowded ? 'p-1.5 mt-1' : 'p-2.5 mt-2'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                <div className={`flex gap-1.5 ${crowded ? 'mt-1.5' : 'mt-2'}`}>
                  {(['vi', 'en'] as const).map(wl => (
                    <button key={wl} data-testid={`word-lang-${wl}`} aria-pressed={pub.config.wordLang === wl}
                      disabled={!me?.isHost}
                      className={`flex-1 px-1 ${crowded ? 'py-1 min-h-[32px]' : 'py-2.5 min-h-[44px]'} rounded-2xl border-2 font-extrabold text-sm push ${pub.config.wordLang === wl ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#191423] border-[#4A3D66] text-[#B9B0D8]'} disabled:opacity-60`}
                      onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { wordLang: wl } }); }}>
                      {wl === 'vi' ? d.wordLangVi : d.wordLangEn}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5 mt-1.5">
                  {[30, 60, 90, 0].map(v => (
                    <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                      disabled={!me?.isHost}
                      className={`flex-1 px-1 ${crowded ? 'py-1 min-h-[32px]' : 'py-2 min-h-[44px]'} rounded-2xl border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#191423] border-[#4A3D66] text-[#B9B0D8]'} disabled:opacity-60`}
                      onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                      {v === 0 ? d.freeTime : d.secondsUnit(v)}
                    </button>
                  ))}
                </div>
                <div className={`flex items-center gap-2.5 ${crowded ? 'mt-1.5' : 'mt-2.5'}`}>
                  <button data-testid={pub.config.rotateSpymaster ? 'rotate-on' : 'rotate-off'} role="switch" aria-checked={pub.config.rotateSpymaster}
                    aria-label={d.rotateTitle} disabled={!me?.isHost}
                    className={`flex-none w-12 h-7 rounded-full border-2 push relative transition-colors ${pub.config.rotateSpymaster ? 'bg-[#F5B02E] border-[#2B2016]' : 'bg-[#191423] border-[#4A3D66]'} disabled:opacity-60`}
                    onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { rotateSpymaster: !pub.config.rotateSpymaster } }); }}>
                    <span className={`absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full transition-all ${pub.config.rotateSpymaster ? 'left-[24px] bg-[#2B2016]' : 'left-[3px] bg-[#B9B0D8]'}`} />
                  </button>
                  <span className={`font-extrabold text-sm ${TXT}`}>{d.rotateTitle}</span>
                </div>
                <p className={`font-bold ${crowded ? 'text-[11px] mt-1' : 'text-xs mt-2'} ${TXT_FAINT}`}>{d.startInfo}</p>
                {me?.isHost ? (
                  <>
                    <button data-testid="start-game" className={`${BTN} btn-amber w-full ${crowded ? 'mt-1.5 !py-2' : 'mt-2 !py-3'}`} disabled={!!startBlocked}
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
          <div className="flex flex-col gap-1 lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-6 lg:items-start">
            <div className="flex flex-col gap-1 min-w-0">
              {gameHeader}
              {scoreBar}
              {clueBanner}
              <div className="grid grid-cols-5 gap-1 lg:gap-1.5 w-full max-w-[560px] lg:max-w-[680px] mx-auto" data-testid="word-grid">
                {pub.words.map((w, idx) => {
                  const revealed = pub.revealed[idx];
                  const kind = revealed ? pub.revealedKinds[idx] : (iAmSpymaster ? myKey?.[idx] ?? null : null);
                  const pinned = pub.pins[pub.activeTeam]?.includes(idx) ?? false;
                  const canGuess = iAmGuesser && pub.stage === 'guess' && !revealed;
                  const canPin = iAmGuesser && pub.stage === 'guess' && !revealed;
                  return (
                    <WordCard key={`${idx}-${revealed ? 'r' : 'h'}`} word={w} idx={idx} kind={kind} revealed={revealed}
                      spyView={iAmSpymaster} pinned={pinned}
                      canGuess={canGuess} canPin={canPin}
                      onGuess={(i) => getNet().nightAction('guess', undefined, { idx: i })}
                      onPin={(i) => getNet().nightAction('togglePin', undefined, { idx: i })} />
                  );
                })}
              </div>
              {iAmSpymaster && (
                <div className="flex items-center justify-center gap-4 py-0.5" data-testid="key-legend" aria-hidden>
                  {([['red', d.legendRed], ['blue', d.legendBlue], ['bystander', d.legendNeutral], ['assassin', d.legendAssassin]] as const).map(([k, label]) => (
                    <span key={k} className={`inline-flex items-center gap-1.5 font-extrabold text-xs ${TXT_MUTED}`}>
                      <KindMark kind={k} color={k === 'bystander' ? '#D8CDB2' : KIND_COLORS[k]} size={11} /> {label}
                    </span>
                  ))}
                </div>
              )}
              {stagePanel}
              <div className="lg:hidden">
                <div className="flex flex-wrap justify-center gap-x-1.5 gap-y-1" data-testid="players-strip">
                  {pub.players.map(p => playerStripItem(p))}
                </div>
                <button data-testid="chat-open" className="w-full h-8 text-left bg-[#2A2138] border-2 border-[#4A3D66] rounded-2xl px-3 flex items-center gap-2 mt-1" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                  {lastChat ? (
                    <>
                      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
                      <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, CN_REACTIONS)}</span>
                    </>
                  ) : (
                    <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
                  )}
                  <span className="flex-1" />
                  {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
                </button>
              </div>
            </div>
            <aside className="hidden lg:flex flex-col gap-2 min-h-0 lg:h-[calc(100dvh-104px)]">
              <div className={`${PANEL} p-3 flex-1 min-h-0 overflow-y-auto`}>
                <div className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle}</div>
                {[0, 1].map(ti => (
                  <div key={ti} className="mt-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full" style={{ background: TEAM_COLORS[ti] }} />
                      <span className="disp font-extrabold text-sm" style={{ color: TEAM_COLORS[ti] }}>{ti === 0 ? d.teamRed : d.teamBlue}</span>
                    </div>
                    <div className="flex flex-col gap-1.5 mt-1.5">
                      {pub.players.filter(p => p.team === ti).map(p => railRow(p))}
                    </div>
                  </div>
                ))}
              </div>
              <div className={`${PANEL} p-3 flex flex-col flex-none h-[210px]`}>
                <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={CN_REACTIONS} readOnly={spyMuted} readOnlyNote={d.spymasterChatMuted} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const winnerColor = TEAM_COLORS[pub.winner ?? 0];
          const winnerCard = (
            <div className="rounded-[24px] border-[3px] px-4 py-3 text-center shadow-[0_5px_0_#0A0714]"
              style={{ borderColor: winnerColor, background: `linear-gradient(160deg,${winnerColor}55,#241532 72%)` }}>
              <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{d.winEyebrow}</p>
              <h2 className="disp font-extrabold text-3xl sm:text-4xl leading-tight mt-1.5 text-[#FFF6E0]" data-testid="results-title">{d.winnerTeam(pub.winner === 0 ? d.teamRed : d.teamBlue)}</h2>
              <p className="disp font-extrabold text-4xl leading-none mt-2">
                <span style={{ color: TEAM_COLORS[0] }}>{(pub.startingTeam === 0 ? 9 : 8) - pub.remaining[0]}</span>
                <span className={`mx-2 ${TXT_FAINT}`}>-</span>
                <span style={{ color: TEAM_COLORS[1] }}>{(pub.startingTeam === 1 ? 9 : 8) - pub.remaining[1]}</span>
              </p>
              {pub.assassinHit && <p className="font-extrabold text-sm text-[#F87171] mt-1.5 flex items-center justify-center gap-1.5"><IcoSkull size={15} /> {d.assassinResultsSub(pub.winner === 0 ? d.teamBlue : d.teamRed)}</p>}
            </div>
          );
          return (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <button className="w-10 h-10 flex-none rounded-2xl bg-[#2A2138] border-2 border-[#4A3D66] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
              <div>
                {winnerCard}
                {pub.key && (
                  <>
                    <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED} mt-2.5`}>{d.keyBoardTitle}</h3>
                    <div className="grid grid-cols-5 gap-1 mt-1.5" data-testid="results-key-grid" aria-label="key">
                      {pub.words.map((w, idx) => {
                        const k = pub.key![idx];
                        const rev = pub.revealed[idx];
                        return (
                          <div key={idx} className={`relative min-h-[34px] lg:min-h-[48px] rounded-lg border-2 flex items-center justify-center px-0.5 ${rev ? 'bg-[#241C33]' : ''}`}
                            style={{
                              background: rev ? undefined : k === 'bystander' ? '#3A3049' : KIND_COLORS[k],
                              borderColor: k === 'assassin' ? '#C23B32' : rev && k === 'bystander' ? '#8A7B63' : rev ? KIND_COLORS[k] : '#2B2016',
                            }}>
                            <span className="absolute top-0.5 right-1" aria-hidden>
                              <KindMark kind={k} color={rev ? (k === 'bystander' ? '#8A7B63' : KIND_COLORS[k]) : k === 'bystander' ? '#D8CDB2' : k === 'assassin' ? '#F87171' : '#FFFFFF'} size={9} />
                            </span>
                            <span className={`disp font-extrabold text-[11px] lg:text-[13px] leading-none text-center ${rev ? 'text-[#8E84AC] line-through decoration-2' : k === 'bystander' ? 'text-[#D8CDB2]' : 'text-white'}`}>{w}</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
                <div className="flex flex-wrap justify-center gap-x-1.5 gap-y-1 mt-2">
                  {pub.players.map(p => playerStripItem(p))}
                </div>
              </div>
              <div>
                <div className={`${PANEL} px-3 py-2.5 mt-2 lg:mt-0`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                  <div className="flex flex-col gap-1 mt-1.5 max-h-[138px] lg:max-h-[400px] overflow-y-auto">
                    {pub.rounds.map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#191423] border border-[#4A3D66] px-2.5 py-1.5">
                        <span className="flex-none w-2.5 h-2.5 rounded-full" style={{ background: TEAM_COLORS[r.team] }} />
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-none`}>“{r.clueWord}” · {r.clueNumber === null ? '∞' : r.clueNumber}</span>
                        <span className={`font-bold text-sm ${TXT_MUTED} break-words leading-snug flex-1 min-w-0 text-right`}>
                          {r.guessed.map((g, gi) => (
                            <span key={gi}>{gi > 0 ? ' · ' : ''}{g.word} <span style={{ color: g.kind === (r.team === 0 ? 'red' : 'blue') ? '#34C77B' : '#F87171' }}>{g.kind === (r.team === 0 ? 'red' : 'blue') ? '✓' : '✗'}</span></span>
                          ))}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#2A2138] border-2 border-[#4A3D66] text-[#FFF6E0] flex-1 !py-2.5`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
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

      {/* assassin: the black card zooms over a darkened table, then the
          results screen takes over (dismiss by tapping anywhere). */}
      {pub && phase === 'results' && pub.assassinHit && !assassinDismissed && (() => {
        const loserTeam = pub.winner === 0 ? 1 : 0;
        const assassinIdx = pub.key ? pub.key.indexOf('assassin') : -1;
        const assassinWord = assassinIdx >= 0 ? pub.words[assassinIdx] : '';
        return (
        <div className="fixed inset-0 z-[70] bg-[#0A0714]/85 flex items-center justify-center p-4" data-testid="assassin-overlay" role="dialog" aria-modal="true">
          <div className="anim-award-pop w-full max-w-md bg-[#171126] border-[3px] border-[#C23B32] rounded-[24px] shadow-[0_6px_0_#0A0714] px-5 py-6 flex flex-col items-center">
            <span className="w-20 h-20 rounded-full bg-[#2A0F0C] border-[3px] border-[#C23B32] flex items-center justify-center">
              <IcoSkull size={44} className="text-[#F87171]" />
            </span>
            <p className="disp font-extrabold tracking-[0.22em] text-sm text-[#F87171] mt-3">{d.assassinHit}</p>
            <p className="disp font-extrabold text-3xl text-[#FFF6E0] text-center leading-tight mt-1.5">{d.assassinTouched(loserTeam === 0 ? d.teamRed : d.teamBlue, assassinWord)}</p>
            <p className="font-bold text-[#B9B0D8] text-sm text-center mt-2">{d.assassinLose(loserTeam === 0 ? d.teamRed : d.teamBlue)} {d.assassinWinSub(pub.winner === 0 ? d.teamRed : d.teamBlue)}</p>
            <button data-testid="assassin-view-results" className={`${BTN} btn-amber w-full mt-4`} onClick={() => setAssassinDismissed(true)}>{d.viewResults}</button>
          </div>
        </div>
        );
      })()}

      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
      {pub && (
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={CN_REACTIONS} readOnly={spyMuted} readOnlyNote={d.spymasterChatMuted} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
