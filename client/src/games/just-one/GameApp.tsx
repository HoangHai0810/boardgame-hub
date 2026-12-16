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
import { stripDiacritics, syllables } from '../../../../games/codenames/logic';
import { MIN_PLAYERS, MAX_PLAYERS, CLUE_MAX_LEN } from '../../../../games/just-one/logic';

const SESSION_KEY = 'ct_guest_session:just-one';
const JO_REACTIONS = ['🎯', '🤔', '😅', '🎉', '👀', '🔥', '❓'];

/* ---------- Just One theme: deep teal room, cream clue cards.
 *  Gold #F5B02E = the Mystery Word / score; green #34C77B = correct;
 *  red #E4572E = wrong / lost. One colour means one thing. */
const PAGE_BG = 'bg-[#0B2626]';
const PANEL = 'bg-[#143736] border-[3px] border-[#2A5A52] rounded-[24px] shadow-[0_5px_0_#051414]';
const TXT = 'text-[#FFF6E0]';
const TXT_MUTED = 'text-[#A8C4BC]';
const TXT_FAINT = 'text-[#6E948B]';
const INP_DARK = 'bg-[#0B2626] border-[3px] border-[#2A5A52] rounded-2xl text-[#FFF6E0] placeholder:text-[#6E948B] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const GREEN = '#34C77B';
const RED = '#E4572E';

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
function IcoEyeClosed({ size = 44, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M2 12s3.5-6.5 10-6.5c2.2 0 4 .7 5.5 1.7M22 12s-3.5 6.5-10 6.5c-2.2 0-4-.7-5.5-1.7" />
      <path d="M4 4l16 16" />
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
function IcoTrophy({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4a1 1 0 0 0-1 1c0 2.2 1.8 4 4 4M17 6h3a1 1 0 0 1 1 1c0 2.2-1.8 4-4 4" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#143736] border-2 text-[#F5B02E] ${urgent ? 'border-[#E4572E] !text-[#FF8A7A]' : 'border-[#2A5A52]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/* ---------- the mystery card ----------
 * Non-guessers see the 5 numbered words; the picked number's row is
 * gold (that word is the Mystery Word). The guesser never gets these
 * words — this component only renders for non-guessers. */
function MysteryCard({ words, mysteryIndex }: { words: string[] | null; mysteryIndex: number | null }) {
  return (
    <div className={`${PANEL} px-3 py-2`} data-testid="mystery-card" style={{ borderColor: GOLD }}>
      <div className="flex flex-col gap-1">
        {(words ?? []).map((w, i) => {
          const isMystery = mysteryIndex === i;
          return (
            <div key={i} data-testid="card-word" data-idx={i} data-mystery={isMystery ? '1' : '0'}
              className={`flex items-center gap-2.5 rounded-xl px-2.5 py-1 ${isMystery ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#0B2626] text-[#FFF6E0]'}`}>
              <span className={`disp flex-none w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-sm ${isMystery ? 'bg-[#2B2016] text-[#F5B02E]' : 'bg-[#2A5A52] text-[#FFF6E0]'}`}>{i + 1}</span>
              <span className="disp font-extrabold text-base sm:text-lg leading-none truncate">{w}</span>
              {isMystery && <span className="flex-1" />}
              {isMystery && <IcoCheck size={16} className="flex-none" />}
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

/** The guesser's card back + 5 number buttons (pick stage). */
function CardBackPick({ onPick }: { onPick: (n: number) => void }) {
  return (
    <div className={`${PANEL} px-3 py-2.5`} data-testid="card-back" style={{ borderColor: GOLD }}>
      <div className="rounded-2xl bg-[#0B2626] border-2 border-dashed border-[#2A5A52] py-3 flex items-center justify-center">
        <span className="disp font-extrabold text-3xl text-[#2A5A52] tracking-[0.3em]">?????</span>
      </div>
      <div className="flex gap-2 mt-2.5">
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} data-testid={`pick-num-${n}`} onClick={() => onPick(n)}
            className="flex-1 min-h-[52px] rounded-2xl bg-[#F5B02E] text-[#2B2016] disp font-extrabold text-2xl push border-[3px] border-[#2B2016] shadow-[0_3px_0_#2B2016]">
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Eyes closed: the guesser sees this while clues are written and
 *  compared. No words, no clues — only a dark panel and a closed eye. */
function EyesClosed({ sub }: { sub: string }) {
  return (
    <div className="rounded-[24px] border-[3px] border-[#2A5A52] bg-[#051414] px-3 py-5 flex flex-col items-center justify-center" data-testid="eyes-closed">
      <span className="text-[#F5B02E] anim-bob"><IcoEyeClosed size={52} /></span>
      <p className={`disp font-extrabold text-xl ${TXT} mt-2`}>{sub}</p>
      <span className="inline-flex gap-1 mt-2" aria-hidden>
        <span className="w-2 h-2 rounded-full bg-[#F5B02E] anim-bob" />
        <span className="w-2 h-2 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.15s' }} />
        <span className="w-2 h-2 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.3s' }} />
      </span>
    </div>
  );
}

/** A clue chip. Cancelled clues crack and fade (≤600ms, CSS transition)
 *  — the shatter is the game's signature effect. */
function ClueChip({ text, by, cancelled, big }: { text: string; by?: string; cancelled?: boolean; big?: boolean }) {
  return (
    <span data-testid={cancelled ? 'clue-cancelled' : 'clue-chip'} data-cancelled={cancelled ? '1' : '0'}
      className={`inline-flex items-center gap-1.5 rounded-2xl border-[2.5px] px-3 font-extrabold transition-all duration-500 ${
        big ? 'py-2 text-lg' : 'py-1.5 text-base'
      } ${
        cancelled
          ? 'bg-[#0B2626] text-[#6E948B] border-[#2A5A52] opacity-40 scale-[0.82] rotate-6 line-through'
          : 'bg-[#FFF6E0] text-[#2B2016] border-[#2B2016] shadow-[0_3px_0_#2B2016]'
      }`}>
      <span className="disp leading-none">{text}</span>
      {by && !cancelled && <span className="font-bold text-xs text-[#8A7B63]">{by}</span>}
    </span>
  );
}

/** Landing hero: the mystery card + clue chips, one already cancelled. */
function HeroCard() {
  const words = ['biển', 'cá', 'sao', 'lá', 'đá'];
  return (
    <div className="w-full max-w-[340px] lg:max-w-[420px] mx-auto" aria-hidden>
      <div className="rounded-[24px] border-[3px] border-[#F5B02E] bg-[#FFF6E0] px-3 py-2.5 shadow-[0_6px_0_#051414]">
        {words.map((w, i) => (
          <div key={i} className={`flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 ${i === 1 ? 'bg-[#F5B02E]' : ''}`}>
            <span className={`disp w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-sm ${i === 1 ? 'bg-[#2B2016] text-[#F5B02E]' : 'bg-[#2A5A52] text-white'}`}>{i + 1}</span>
            <span className="disp font-extrabold text-lg leading-none text-[#2B2016]">{w}</span>
            {i === 1 && <span className="flex-1" />}
            {i === 1 && <IcoCheck size={16} className="text-[#2B2016]" />}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2 mt-3">
        <span className="inline-flex rounded-2xl border-[2.5px] border-[#2A5A52] bg-[#0B2626] text-[#6E948B] px-3 py-1.5 font-extrabold opacity-60 line-through rotate-3">nước</span>
        <span className="inline-flex rounded-2xl border-[2.5px] border-[#2B2016] bg-[#FFF6E0] text-[#2B2016] px-3 py-1.5 font-extrabold shadow-[0_3px_0_#2B2016]">bơi</span>
        <span className="inline-flex rounded-2xl border-[2.5px] border-[#2B2016] bg-[#FFF6E0] text-[#2B2016] px-3 py-1.5 font-extrabold shadow-[0_3px_0_#2B2016]">vây</span>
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
    { n: 5, t: d.step5T, s: d.step5D },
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
          <button className="flex-none w-10 h-10 rounded-full bg-[#0B2626] border-2 border-[#2A5A52] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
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
          {section(d.scoringTitle, note(d.scoringNote))}
          {section(d.clueRulesTitle, note(d.clueRulesNote))}
        </div>
        <div className="flex-none px-4 sm:px-5 pb-4 pt-2">
          <button className={`${BTN} btn-amber w-full !py-2.5`} onClick={onClose}>{d.guideClose}</button>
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
  const submitClue = (slot: number) => {
    const err = localClueError(clueInputs[slot], slot);
    if (err) { setClueErr(clueErrText(err)); return; }
    setClueErr('');
    getNet().nightAction('submitClue', undefined, { text: clueInputs[slot].trim(), slot });
  };

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    if (pid === pub.guesserId) return 'turn';
    if (pub.stage === 'clue' && pub.submittedBy.includes(pid)) return 'done';
    return 'idle';
  };

  // Last round's outcome, shown briefly as a banner when a round ends.
  const [outcomeBanner, setOutcomeBanner] = useState<{ key: string; text: string } | null>(null);
  const roundsLen = pub?.rounds.length ?? 0;
  useEffect(() => {
    if (!pub || roundsLen === 0) return;
    const r = pub.rounds[roundsLen - 1];
    const text = r.outcome === 'correct' ? d.correctGuess : r.outcome === 'wrong' ? d.wrongGuess : r.outcome === 'pass' ? d.passedRound : d.allCancelledRound;
    setOutcomeBanner({ key: `${roundsLen}:${r.outcome}`, text });
    const t = setTimeout(() => setOutcomeBanner(null), 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundsLen]);

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#143736] border-2 border-[#2A5A52] text-[#FFF6E0] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF6E0] text-sm bg-[#143736] border-2 border-[#2A5A52] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#143736] border-2 border-[#2A5A52] text-[#FFF6E0] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFF6E0] text-sm bg-[#143736] border-2 border-[#2A5A52] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#2A5A52] lg:border-[#2B2016]' : 'border-[#2A5A52]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#143736] text-[#A8C4BC] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#143736] text-[#A8C4BC]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : invite ? 'bg-[#143736] text-[#A8C4BC] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#143736] text-[#A8C4BC]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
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
            heroBg="#0B2626"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #1B4A44 0%, #0B2626 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl sm:text-5xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                <p className="text-[#A8C4BC] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <HeroCard />
            </div>
            <div className="px-4 pt-3 pb-5 lg:mt-0">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF6E0] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#A8C4BC] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#A8C4BC]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#2A5A52]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#2A5A52]" />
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
              {!status && !error && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-3`}>{d.landingFoot}</p>}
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
  const stripSize = (pub?.players.length ?? 0) > 6 ? 28 : (pub?.players.length ?? 0) > 4 ? 36 : 44;
  const playerStripItem = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-guesser={p.id === pub?.guesserId ? '1' : '0'}
        className="flex flex-col items-center gap-0.5 min-w-0" style={{ width: stripSize + 16 }}>
        <span className="relative flex-none">
          <span className={`block rounded-full overflow-hidden bg-[#143736] flex items-center justify-center border-[3px] border-[#F5B02E] ${mine ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#0B2626]' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
            style={{ width: stripSize, height: stripSize }}>
            <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, stripSize - 8)}</span>
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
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
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-guesser={p.id === pub?.guesserId ? '1' : '0'}
        className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 bg-[#0B2626] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: '#F5B02E' }}>
        <span className="relative flex-none">
          <span className="block w-8 h-8 rounded-full overflow-hidden bg-[#143736] flex items-center justify-center">{avatarNode(p.id, 30)}</span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        </span>
        <span className="flex-1 min-w-0 font-extrabold truncate text-sm">{p.name}{mine ? ` (${d.you})` : ''}</span>
        {p.isHost && <IcoCrown size={13} />}
        {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
        {ts !== 'idle' && <TurnDot state={ts} size={18} />}
      </div>
    );
  };

  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#143736] border-2 border-[#2A5A52] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT}`}>{d.guesser}: {pub.guesserName}</h2>
        <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>{d.roundNo(pub.roundNo)}{iAmGuesser ? ` · ${d.youAreGuesser}` : ''}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  const pilesRow = pub && (
    <div className="flex items-stretch gap-2" data-testid="piles-row">
      <div className={`${PANEL} flex-1 px-3 py-1 flex items-center gap-2`}>
        <IcoCard size={18} className="text-[#A8C4BC] flex-none" />
        <span className={`disp font-extrabold text-sm sm:text-base ${TXT} truncate`}>{d.deckLeft(pub.deckCount)}</span>
      </div>
      <div className={`${PANEL} flex-1 px-3 py-1 flex items-center gap-2`} style={{ borderColor: GREEN }}>
        <IcoTrophy size={18} className="flex-none" />
        <span className={`disp font-extrabold text-sm sm:text-base ${TXT} truncate`}>{d.wonPile(pub.wonCount)}</span>
        <span className="flex-1" />
        <span className="disp font-extrabold text-2xl leading-none" style={{ color: GREEN }} data-testid="score-value" data-score={pub.score}><RollingNumber value={pub.score} /></span>
      </div>
      <div className={`${PANEL} flex-none px-3 py-1 flex items-center gap-2`} style={{ borderColor: RED }}>
        <span className={`disp font-extrabold text-sm ${TXT}`}>{d.lostPile(pub.lostCount)}</span>
      </div>
    </div>
  );

  /* ---------- the focus area: card / clues, by stage and role ---------- */
  const focusArea = pub && phase === 'playing' && (
    <div data-testid="focus-area" data-stage={pub.stage ?? ''}>
      {pub.stage === 'pick' && (
        iAmGuesser
          ? <CardBackPick onPick={(n) => getNet().nightAction('pickNumber', undefined, { number: n })} />
          : <MysteryCard words={cardWords} mysteryIndex={null} />
      )}
      {pub.stage === 'clue' && (
        iAmGuesser
          ? <EyesClosed sub={d.eyesClosed} />
          : <MysteryCard words={cardWords} mysteryIndex={pub.mysteryIndex} />
      )}
      {pub.stage === 'compare' && (
        iAmGuesser
          ? <EyesClosed sub={d.eyesClosed} />
          : (
            <div className={`${PANEL} px-3 py-2.5`} data-testid="compare-clues">
              <p className={`disp font-extrabold text-sm ${TXT_MUTED} mb-2`}>{d.comparing}</p>
              <div className="flex flex-wrap gap-2">
                {(priv?.allClues ?? []).map((c, i) => (
                  <ClueChip key={i} text={c.text} by={playerName(c.by)} cancelled={c.cancelled} big />
                ))}
              </div>
            </div>
          )
      )}
      {pub.stage === 'guess' && (
        <div className={`${PANEL} px-3 py-2.5`} data-testid="guess-clues">
          <p className={`disp font-extrabold text-sm ${TXT_MUTED} mb-2`}>{d.survivingClue}</p>
          <div className="flex flex-wrap gap-2">
            {pub.survivingClues.map((c, i) => (
              <ClueChip key={i} text={c.text} by={playerName(c.by)} big />
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-1.5`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'pick' && (
        iAmGuesser ? (
          <p className={`disp font-extrabold text-base text-center ${TXT} py-1.5`}>{d.yourPick}</p>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`} data-testid="waiting-pick">
            <span className="flex-none">{avatarNode(pub.guesserId ?? '', 26)}</span>
            {d.pickingFor(pub.guesserName ?? '')}
            <span className="inline-flex gap-0.5" aria-hidden>
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.15s' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.3s' }} />
            </span>
          </p>
        )
      )}
      {pub.stage === 'clue' && (
        iAmGuesser ? (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2`}>{d.eyesClosedSub}</p>
        ) : iWroteAll ? (
          <p className={`font-extrabold text-base ${TXT} text-center py-2 flex items-center justify-center gap-2`} data-testid="clue-sent">
            <IcoCheck size={18} className="text-[#34C77B]" /> {d.clueSent} · {d.waitingClues}
          </p>
        ) : (
          <div>
            {Array.from({ length: slots }).map((_, slot) => {
              const sent = myClues.some(c => c.slot === slot);
              return (
                <div key={slot} className="flex gap-2 mt-1.5 first:mt-0">
                  <input data-testid={`clue-input-${slot}`} className={`${INP_DARK} flex-1 min-w-0 px-3 py-2 font-bold ${clueErr ? 'anim-code-shake border-[#E4572E]' : ''}`}
                    placeholder={slot === 0 ? d.cluePh : d.clue2Ph}
                    value={sent ? (myClues.find(c => c.slot === slot)?.text ?? '') : clueInputs[slot]}
                    maxLength={CLUE_MAX_LEN} disabled={sent}
                    onChange={e => { const next = [...clueInputs]; next[slot] = e.target.value; setClueInputs(next); setClueErr(''); }}
                    onKeyDown={e => { if (e.key === 'Enter') submitClue(slot); }} />
                  <button data-testid={`send-clue-${slot}`} className={`${BTN} btn-amber !py-2 !px-4 flex-none`} disabled={sent || migrating}
                    onClick={() => submitClue(slot)}>{sent ? d.clueSent : d.sendClue}</button>
                </div>
              );
            })}
            {clueErr && <p className="font-bold text-sm text-red-400 mt-1.5 text-center">{clueErr}</p>}
          </div>
        )
      )}
      {pub.stage === 'compare' && (
        <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`} data-testid="comparing-note">
          {iAmGuesser ? d.eyesClosedSub : d.comparing}
          <span className="inline-flex gap-0.5" aria-hidden>
            <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.15s' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.3s' }} />
          </span>
        </p>
      )}
      {pub.stage === 'guess' && (
        iAmGuesser ? (
          <div>
            <p className={`disp font-extrabold text-base text-center ${TXT}`}>{d.yourGuess}</p>
            <div className="flex gap-2 mt-1.5">
              <input data-testid="guess-input" className={`${INP_DARK} flex-1 min-w-0 px-3 py-2 font-bold`} placeholder={d.guessPh}
                value={guessInput} maxLength={30}
                onChange={e => setGuessInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && guessInput.trim()) getNet().nightAction('guess', undefined, { text: guessInput.trim() }); }} />
              <button data-testid="send-guess" className={`${BTN} btn-amber !py-2 !px-4 flex-none`} disabled={!guessInput.trim() || migrating}
                onClick={() => getNet().nightAction('guess', undefined, { text: guessInput.trim() })}>{d.sendGuess}</button>
              <button data-testid="pass-guess" className={`${BTN} bg-[#0B2626] border-2 border-[#2A5A52] text-[#FFF6E0] !py-2 !px-4 flex-none`} disabled={migrating}
                onClick={() => getNet().nightAction('pass')}>{d.passGuess}</button>
            </div>
            <p className={`font-bold text-xs ${TXT_FAINT} text-center mt-1.5`}>{d.guessHint}</p>
          </div>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`} data-testid="waiting-guess">
            <span className="flex-none">{avatarNode(pub.guesserId ?? '', 26)}</span>
            {d.guessingFor(pub.guesserName ?? '')}
            <span className="inline-flex gap-0.5" aria-hidden>
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.15s' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B02E] anim-bob" style={{ animationDelay: '0.3s' }} />
            </span>
          </p>
        )
      )}
    </div>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #1B4A44 0%, #0B2626 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoCard size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 6;
          const codeCard = (
            <div className="bg-[#143736] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#051414]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFF6E0] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#0B2626] border-2 border-[#2A5A52] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#0B2626] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && !mine && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#0B2626] border-2 border-[#2A5A52] text-red-400 push flex items-center justify-center`} title={d.kick}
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
              <div className="bg-[#0F2E2C] border-[3px] border-[#2A5A52] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#051414]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #1B4A44 0%, #0F2E2C 65%)' }}>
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
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#143736] border-2 border-[#2A5A52] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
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
                </div>
                <div className={`flex flex-col ${crowded ? 'gap-1 mt-1' : 'gap-1.5 mt-1.5'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
              </div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.turnTime}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[30, 60, 90, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#0B2626] border-[#2A5A52] text-[#A8C4BC]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                        {v === 0 ? d.freeTime : d.secondsUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.wordLangTitle}</span>
                  <span className="flex flex-1 gap-1.5">
                    {(['vi', 'en'] as const).map(wl => (
                      <button key={wl} data-testid={`word-lang-${wl}`} aria-pressed={pub.config.wordLang === wl}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.wordLang === wl ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#0B2626] border-[#2A5A52] text-[#A8C4BC]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { wordLang: wl } }); }}>
                        {wl === 'vi' ? d.wordLangVi : d.wordLangEn}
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
          <div className="flex flex-col gap-1 lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-6 lg:items-start">
            <div className="flex flex-col gap-1 min-w-0">
              {gameHeader}
              {pilesRow}
              {outcomeBanner && (
                <div key={outcomeBanner.key} className="anim-pop rounded-2xl border-2 px-3 py-1 text-center font-extrabold text-sm"
                  style={{ borderColor: outcomeBanner.text === d.correctGuess ? GREEN : RED, color: outcomeBanner.text === d.correctGuess ? GREEN : '#FF8A7A', background: '#0B2626' }}
                  data-testid="outcome-banner">
                  {outcomeBanner.text}
                </div>
              )}
              {focusArea}
              {stagePanel}
              <div className="lg:hidden">
                <div className="flex flex-wrap justify-center gap-x-1.5 gap-y-1" data-testid="players-strip">
                  {pub.players.map(p => playerStripItem(p))}
                </div>
                <button data-testid="chat-open" className="w-full h-8 text-left bg-[#143736] border-2 border-[#2A5A52] rounded-2xl px-3 flex items-center gap-2 mt-1" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                  {lastChat ? (
                    <>
                      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
                      <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, JO_REACTIONS)}</span>
                    </>
                  ) : (
                    <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
                  )}
                  <span className="flex-1" />
                  {unreadChat > 0 && <span className="flex-none bg-[#E4572E] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
                </button>
              </div>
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
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={JO_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const ratingKey = pub.rating as string | null;
          const ratingLabel = ratingKey === 'perfect' ? d.ratingPerfect : ratingKey === 'impressive' ? d.ratingImpressive : ratingKey === 'veryGood' ? d.ratingVeryGood : ratingKey === 'good' ? d.ratingGood : ratingKey === 'average' ? d.ratingAverage : ratingKey === 'notBad' ? d.ratingNotBad : d.ratingEek;
          const outcomeLabel = (o: string) => o === 'correct' ? d.recapCorrect : o === 'wrong' ? d.recapWrong : o === 'pass' ? d.recapPass : d.recapAllCancelled;
          const outcomeColor = (o: string) => o === 'correct' ? GREEN : RED;
          return (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <button className="w-10 h-10 flex-none rounded-2xl bg-[#143736] border-2 border-[#2A5A52] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
              <div>
                <div className="rounded-[24px] border-[3px] px-4 py-3 text-center shadow-[0_5px_0_#051414]"
                  style={{ borderColor: GOLD, background: 'linear-gradient(160deg,#F5B02E33,#0F2E2C 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{d.scoreEyebrow}</p>
                  <h2 className="disp font-extrabold text-5xl leading-none mt-2 text-[#FFF6E0]" data-testid="results-title">
                    <span data-testid="results-score" data-score={pub.score}><RollingNumber value={pub.score} /></span>
                    <span className={`text-2xl ${TXT_MUTED}`}> / 13</span>
                  </h2>
                  <p className="disp font-extrabold text-xl leading-tight mt-2" style={{ color: GOLD }}>{ratingLabel}</p>
                </div>
                <div className={`${PANEL} px-3 py-2.5 mt-2`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.wonCardsTitle.toUpperCase()}</h3>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {pub.wonCards.map((w, i) => (
                      <span key={i} data-testid="won-card" className="inline-flex rounded-xl border-2 border-[#2B2016] bg-[#FFF6E0] text-[#2B2016] px-2.5 py-1 disp font-extrabold text-sm">{w}</span>
                    ))}
                    {pub.wonCards.length === 0 && <span className={`font-bold text-sm ${TXT_MUTED}`}>—</span>}
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-x-1.5 gap-y-1 mt-2">
                  {pub.players.map(p => playerStripItem(p))}
                </div>
              </div>
              <div>
                <div className={`${PANEL} px-3 py-2.5 mt-2 lg:mt-0`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                  <div className="flex flex-col gap-1 mt-1.5 max-h-[190px] lg:max-h-[400px] overflow-y-auto">
                    {pub.rounds.map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#0B2626] border border-[#2A5A52] px-2.5 py-1.5">
                        <span className="flex-none w-2.5 h-2.5 rounded-full" style={{ background: outcomeColor(r.outcome) }} />
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-1 min-w-0`}>
                          {r.guesserName}: <span className="font-extrabold" style={{ color: GOLD }}>{r.mysteryWord ?? '?'}</span>
                          {r.clues.length > 0 && <span className={TXT_MUTED}> · {r.clues.map(c => c.text).join(', ')}</span>}
                        </span>
                        <span className="font-extrabold text-sm flex-none" style={{ color: outcomeColor(r.outcome) }}>{outcomeLabel(r.outcome)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex flex-col lg:flex-row gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#143736] border-2 border-[#2A5A52] text-[#FFF6E0] flex-1 !py-2.5`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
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
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={JO_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
