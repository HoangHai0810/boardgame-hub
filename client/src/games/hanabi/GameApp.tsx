import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { TurnDot, RollingNumber, shake } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { COLORS, MIN_PLAYERS, MAX_PLAYERS, scoreBand } from '../../../../games/hanabi/logic';
import type { Color, Card } from '../../../../games/hanabi/logic';

const SESSION_KEY = 'ct_guest_session:hanabi';
const HB_REACTIONS = ['🎆', '🤔', '🎉', '🔥', '❓', '👀'];

/* ---------- Hanabi theme: night sky / fireworks. One colour = one
 *  thing: gold = clues & highlights, red = fuses & danger, green =
 *  success, indigo = the night table. */
const PAGE_BG = 'bg-[#14102E]';
const PANEL = 'bg-[#1E1845] border-[3px] border-[#3A2F6B] rounded-[24px] shadow-[0_5px_0_#0A0818]';
const TXT = 'text-[#F2EDFF]';
const TXT_MUTED = 'text-[#B9B0E0]';
const TXT_FAINT = 'text-[#7E74B3]';
const INP_DARK = 'bg-[#14102E] border-[3px] border-[#3A2F6B] rounded-2xl text-[#F2EDFF] placeholder:text-[#7E74B3] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const RED = '#E4572E';

/** The five firework colours — the exact hexes used everywhere. */
const COLOR_HEX: Record<Color, string> = {
  red: '#E4572E', yellow: '#F5B02E', green: '#34C77B', blue: '#2E7CD6', white: '#F5F1E6',
};
/** Number ink on a face-up card: dark on the light cards, white on the rest. */
const numInk = (c: Color) => (c === 'white' || c === 'yellow' ? '#14102E' : '#FFFFFF');
/** Each colour also carries its own shape + letter (design HN-*), so a
 *  card is readable without relying on colour alone. */
const COLOR_LETTER: Record<Color, string> = { red: 'Đ', yellow: 'V', green: 'L', blue: 'D', white: 'T' };
function IcoShape({ color, size = 12, ink }: { color: Color; size?: number; ink?: string }) {
  const fill = ink ?? numInk(color);
  const paths: Record<Color, React.ReactNode> = {
    red: <path d="M12 3 L21 20 H3 Z" fill={fill} />,
    yellow: <path d="M12 2.5 L14.7 9.2 L21.8 9.6 L16.4 14.1 L18.1 21 L12 17.1 L5.9 21 L7.6 14.1 L2.2 9.6 L9.3 9.2 Z" fill={fill} />,
    green: <path d="M12 2.5 L21.5 12 L12 21.5 L2.5 12 Z" fill={fill} />,
    blue: <circle cx="12" cy="12" r="8.5" fill={fill} />,
    white: <rect x="4" y="4" width="16" height="16" rx="2" fill={fill} />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="flex-none">{paths[color]}</svg>;
}

/** A firework burst: the game's own iconography. */
function IcoBurst({ size = 16, color = GOLD, className = '' }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" aria-hidden className={className}>
      <circle cx="12" cy="12" r="2.2" fill={color} stroke="none" />
      <path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5M5.2 5.2l2.5 2.5M16.3 16.3l2.5 2.5M18.8 5.2l-2.5 2.5M7.7 16.3l-2.5 2.5" />
    </svg>
  );
}
/** A fuse: a lit stick with a spark. Spent fuses render dim + red. */
function IcoFuse({ size = 18, spent = false, className = '' }: { size?: number; spent?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className={className} opacity={spent ? 0.35 : 1}>
      <circle cx="10" cy="14" r="6.5" fill={spent ? RED : GOLD} />
      <path d="M14.5 9.5c1.5-2.5 4-3 5.5-2" stroke={spent ? RED : '#FFF3D6'} strokeWidth="2" strokeLinecap="round" />
      <circle cx="20.5" cy="7" r="1.6" fill={spent ? RED : '#FFF3D6'} />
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
function IcoTrophy({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4a1 1 0 0 0-1 1c0 2.2 1.8 4 4 4M17 6h3a1 1 0 0 1 1 1c0 2.2-1.8 4-4 4" />
    </svg>
  );
}
function IcoCrown({ size = 16, className = 'flex-none', filled = true }: { size?: number; className?: string; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" fill={filled ? GOLD : 'none'} stroke={GOLD} strokeWidth="1.8" strokeLinejoin="round" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#1E1845] border-2 text-[#F5B02E] ${urgent ? 'border-[#E4572E] !text-[#FF8A7A]' : 'border-[#3A2F6B]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/** True when the viewport is short (800×600 laptop window): shrink the
 *  table and the hand so the whole game still fits one screen. */
function useShort() {
  const [short, setShort] = useState(() => typeof window !== 'undefined' && window.innerHeight <= 700);
  useEffect(() => {
    const onR = () => setShort(window.innerHeight <= 700);
    window.addEventListener('resize', onR);
    return () => window.removeEventListener('resize', onR);
  }, []);
  return short;
}

/* ---------- a Hanabi card ----------
 * Face-up: coloured rounded rect, big number, tiny firework burst.
 * Face-down (my hand): dark indigo back with a gold firework icon —
 *   the identity is never rendered (and never in priv at all).
 * Marks (clue chips I received) render ON the face-down card as a
 *   small colour dot and/or number badge — never the card identity. */
function HanabiCard({ card, size = 56, faceDown = false, marks, glow = false, dim = false, testId, onClick, disabled, mini = false }: {
  card?: Card; size?: number; faceDown?: boolean;
  marks?: { color?: Color; number?: number }; glow?: boolean; dim?: boolean;
  testId?: string; onClick?: () => void; disabled?: boolean; mini?: boolean;
}) {
  const w = size;
  const h = Math.round(size * 1.38);
  const bg = faceDown ? '#241D55' : card ? COLOR_HEX[card.color] : '#1E1845';
  const ink = faceDown ? GOLD : card ? numInk(card.color) : '#F2EDFF';
  const chip = Math.max(18, size * 0.42);
  const inner = faceDown ? (
    <span className="flex flex-col items-center justify-center gap-1">
      {marks?.color && (
        <span className="rounded-lg border-2 border-white/80 flex items-center justify-center" style={{ width: chip, height: chip, background: COLOR_HEX[marks.color] }}>
          <IcoShape color={marks.color} size={chip * 0.62} />
        </span>
      )}
      {marks?.number !== undefined && (
        <span className="rounded-lg bg-[#F5B02E] text-[#14102E] disp font-extrabold flex items-center justify-center"
          style={{ width: chip, height: chip, fontSize: chip * 0.62, lineHeight: 1 }}>{marks.number}</span>
      )}
      {!marks?.color && marks?.number === undefined && (
        <span className="disp font-extrabold leading-none" style={{ color: '#7E74B3', fontSize: size * 0.34 }}>?</span>
      )}
    </span>
  ) : (
    <span className="flex flex-col w-full h-full items-center justify-center relative">
      <span className="absolute" style={{ top: 3, left: 3 }}><IcoShape color={card!.color} size={Math.max(9, size * 0.24)} /></span>
      <span className="disp font-extrabold leading-none" style={{ color: ink, fontSize: size * 0.46 }}>{card?.number}</span>
      <span className="absolute disp font-extrabold leading-none" style={{ bottom: 3, right: 4, color: ink, fontSize: Math.max(8, size * 0.2) }}>{card ? COLOR_LETTER[card.color] : ''}</span>
    </span>
  );
  const cls = `relative rounded-[10px] flex items-center justify-center flex-none transition-transform duration-300 ${
    faceDown ? 'border-[3px] border-[#3A2F6B]' : 'border-[3px]'
  } ${glow ? 'anim-turn-glow ring-2 ring-amber-400' : ''} ${dim ? 'opacity-40' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`;
  return (
    <span className={cls}
      style={{ width: w, height: h, background: faceDown ? 'repeating-linear-gradient(45deg,#241D55 0 7px,#1B1545 7px 14px)' : bg, borderColor: faceDown ? undefined : card ? (card.color === 'white' ? '#14102E' : COLOR_HEX[card.color]) : '#3A2F6B', boxShadow: '0 3px 0 #0A0818' }}
      data-testid={testId}
      data-color={faceDown ? undefined : card?.color}
      data-number={faceDown ? undefined : card?.number}
      data-mark-color={marks?.color}
      data-mark-number={marks?.number}
      onClick={onClick && !disabled ? onClick : undefined}>
      {inner}
    </span>
  );
}

/** Landing hero: the 5 fireworks fanned 1–5, one per colour, under a
 *  gold burst. */
function HeroCard({ d, compact = false }: { d: any; compact?: boolean }) {
  const s = compact ? 44 : 58;
  const nums = [1, 2, 3, 4, 5];
  return (
    <div className="w-full max-w-[340px] lg:max-w-[420px] mx-auto" aria-hidden>
      <div className={`flex items-end justify-center gap-2 ${compact ? 'py-1' : 'py-2'}`}>
        {COLORS.map((c, i) => (
          <span key={c} className="anim-bob" style={{ animationDelay: `${i * 0.15}s`, transform: `rotate(${(i - 2) * 4}deg)` }}>
            <HanabiCard card={{ color: c, number: nums[i] }} size={s} mini />
          </span>
        ))}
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
            <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>{d.guideTurnSub}</p>
          </div>
          <button className="flex-none w-10 h-10 rounded-full bg-[#14102E] border-2 border-[#3A2F6B] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {section(d.guideColorsT, (
            <div className="flex flex-col gap-1.5 mt-2">
              {COLORS.map(c => (
                <div key={c} className="flex items-center gap-2.5">
                  <HanabiCard card={{ color: c, number: 1 }} size={30} mini />
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#F2EDFF]">{d.guideColorRow(d.colorName(c), COLOR_LETTER[c])}</span><br /><span className={TXT_MUTED}>{d.guideColorCount}</span></p>
                </div>
              ))}
              <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED}`}>{d.guideColorTip}</p>
            </div>
          ))}
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#14102E] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#F2EDFF]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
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

export default function HanabiApp() {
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
      }, 'hanabi');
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

  // Stage-change cues: a pop as each card lands, a sting on a misplay,
  // a win sting at the results screen.
  const prevActionKey = useRef('');
  useEffect(() => {
    if (!pub) return;
    const key = `${pub.phase}:${pub.turnNo}:${pub.lastAction?.playerId ?? ''}:${pub.lastAction?.kind ?? ''}:${pub.lastAction?.turnNo ?? ''}`;
    if (prevActionKey.current && prevActionKey.current !== key) {
      if (pub.phase === 'results') sfx(pub.lost ? 'lose' : 'win', muted);
      else if (pub.lastAction?.kind === 'play' && pub.lastAction.success === false) sfx('lose', muted);
      else if (pub.lastAction) sfx('pop', muted);
    }
    prevActionKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.turnNo, pub?.lastAction]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'hanabi', getNet().getBrokerUrl?.());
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
  const isMyTurn = !!pub && pub.phase === 'playing' && pub.turnId === joined?.playerId;
  const canAct = !!priv?.canAct && isMyTurn;
  const myHandCount = priv?.myHandCount ?? 0;
  const myMarks = priv?.myMarks ?? [];
  const opponents = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const marksOf = (pid: string) => pub?.players.find(p => p.id === pid)?.marks ?? [];

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    if (pub.turnId === pid) return 'turn';
    if (pub.lastAction && pub.lastAction.playerId === pid) return 'done';
    return 'idle';
  };

  /* ---------- my turn: selection + clue mode ---------- */
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [confirmKind, setConfirmKind] = useState<'play' | 'discard' | null>(null);
  const [clueMode, setClueMode] = useState(false);
  const [clueTargetId, setClueTargetId] = useState<string | null>(null);
  const [cluePick, setCluePick] = useState<{ kind: 'color' | 'number'; value: Color | number } | null>(null);
  useEffect(() => {
    setSelectedSlot(null); setConfirmKind(null); setClueMode(false); setClueTargetId(null); setCluePick(null);
  }, [pub?.turnId, pub?.phase]);
  const targetHand = clueTargetId && priv ? priv.hands[clueTargetId] : undefined;
  const colorLegal = (c: Color) => (pub?.clueTokens ?? 0) > 0 && !!targetHand?.some(card => card.color === c);
  const numberLegal = (n: number) => (pub?.clueTokens ?? 0) > 0 && !!targetHand?.some(card => card.number === n);

  const doPlay = (slot: number) => { getNet().nightAction('playCard', undefined, { slot }); setSelectedSlot(null); setConfirmKind(null); };
  const doDiscard = (slot: number) => { getNet().nightAction('discardCard', undefined, { slot }); setSelectedSlot(null); setConfirmKind(null); };
  const doClue = (targetId: string, kind: 'color' | 'number', value: Color | number) => {
    getNet().nightAction('giveClue', targetId, { kind, value });
    setClueMode(false); setClueTargetId(null); setCluePick(null);
  };
  const doPass = () => getNet().nightAction('passTurn');

  // The latest action of this turn, shown briefly as a banner.
  const lastActionText = (a: NonNullable<Pub['lastAction']>) => {
    if (a.kind === 'play' && a.card) {
      if (a.success === false) return d.actedMisplay(a.playerName, a.card.number, a.card.color);
      if (a.card.number === 5) return d.actedComplete(a.playerName, a.card.color);
      return d.actedPlay(a.playerName, a.card.number, a.card.color);
    }
    if (a.kind === 'discard' && a.card) return d.actedDiscard(a.playerName, a.card.number, a.card.color);
    if (a.kind === 'clue' && a.clue) {
      return a.clue.kind === 'color'
        ? d.actedClueColor(a.playerName, a.clue.targetName, a.clue.value as string)
        : d.actedClueNumber(a.playerName, a.clue.targetName, a.clue.value as number);
    }
    return d.actedPass(a.playerName);
  };
  const [actionBanner, setActionBanner] = useState<{ key: string; text: string; bad: boolean; title: string; sub: string; card?: Card; clueKind?: 'color' | 'number'; clueValue?: Color | number } | null>(null);
  const lastActionKey = pub?.lastAction ? `${pub.lastAction.turnNo}:${pub.lastAction.playerId}:${pub.lastAction.kind}` : '';
  useEffect(() => {
    if (!pub?.lastAction || pub.phase !== 'playing') return;
    const a = pub.lastAction;
    let title = d.evClue; let sub = '';
    if (a.kind === 'clue') { title = d.evClue; sub = d.evClueTokens(pub.clueTokens); }
    else if (a.kind === 'discard') { title = d.evDiscard; sub = d.evPlusToken(pub.clueTokens); }
    else if (a.kind === 'play' && a.success === false) { title = d.evMisplay; sub = d.evFuseLeft(3 - pub.fuseTokens); }
    else if (a.kind === 'play' && a.card?.number === 5) { title = d.evComplete; sub = d.evPlusToken(pub.clueTokens); }
    else if (a.kind === 'play' && a.card) { title = d.evPlay; sub = d.evStackUp(a.card.color, a.card.number); }
    else return;
    setActionBanner({ key: lastActionKey, text: lastActionText(a), bad: a.kind === 'play' && a.success === false, title, sub, card: a.card, clueKind: a.clue?.kind, clueValue: a.clue?.value });
    const t = setTimeout(() => setActionBanner(null), 1900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastActionKey]);

  // A misplay shakes the fuse row.
  const fuseRowRef = useRef<HTMLSpanElement | null>(null);
  const prevFuses = useRef(0);
  useEffect(() => {
    const f = pub?.fuseTokens ?? 0;
    if (pub && f > prevFuses.current) shake(fuseRowRef.current, 'small');
    prevFuses.current = f;
  }, [pub?.fuseTokens, pub]);

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#1E1845] border-2 border-[#3A2F6B] text-[#F2EDFF] lg:bg-[#FFFBef] lg:border-[#14102E] lg:text-[#14102E] lg:shadow-[0_2px_0_#14102E]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#F2EDFF] text-sm bg-[#1E1845] border-2 border-[#3A2F6B] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#1E1845] border-2 border-[#3A2F6B] text-[#F2EDFF] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#F2EDFF] text-sm bg-[#1E1845] border-2 border-[#3A2F6B] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#3A2F6B] lg:border-[#14102E]' : 'border-[#3A2F6B]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#14102E]' : invite ? 'bg-[#1E1845] text-[#B9B0E0] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#1E1845] text-[#B9B0E0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#14102E]' : invite ? 'bg-[#1E1845] text-[#B9B0E0] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#1E1845] text-[#B9B0E0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#14102E]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="#14102E"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #2A2266 0%, #14102E 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#F2EDFF] font-extrabold text-4xl sm:text-5xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                {!short && <p className="text-[#B9B0E0] font-bold mt-2 leading-snug">{d.subtitle}</p>}
              </div>
              <HeroCard d={d} compact={short} />
            </div>
            <div className="px-4 pt-3 pb-5 lg:mt-0">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#F2EDFF] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#B9B0E0] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#B9B0E0]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#3A2F6B]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#3A2F6B]" />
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
      <button className="w-10 h-10 flex-none rounded-2xl bg-[#1E1845] border-2 border-[#3A2F6B] push flex items-center justify-center text-[#F2EDFF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.turnNo(pub.turnNo)}</h2>
        <p className={`font-bold text-[13px] ${isMyTurn ? 'text-[#F5B02E]' : TXT_MUTED} truncate`}>{isMyTurn ? d.yourTurn.replace('!','') : d.waitingTurn(pub.turnName ?? '')}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- tokens row: clue clocks, fuses, deck, discards ---------- */
  const tokensRow = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'} flex items-center gap-3`}>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className={`font-bold text-xs whitespace-nowrap ${TXT_MUTED}`}>{d.clueTokens} {pub.clueTokens}/8</span>
          <span data-testid="clue-tokens" data-count={pub.clueTokens} className="flex items-center gap-[3px]" title={d.clueTokens}>
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className={`w-[11px] h-[11px] rounded-full border-2 ${i < pub.clueTokens ? 'bg-[#F5B02E] border-[#F5B02E]' : 'bg-transparent border-[#3A2F6B]'}`} />
            ))}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <span className={`font-bold text-xs whitespace-nowrap ${TXT_MUTED}`}>{d.fuseTokens} {3 - pub.fuseTokens}/3</span>
          <span ref={fuseRowRef} data-testid="fuse-tokens" data-count={pub.fuseTokens} className="flex items-center gap-[3px]" title={d.fuseTokens}>
            {[0, 1, 2].map(i => i < pub.fuseTokens
              ? <span key={i} className="w-[15px] h-[15px] rounded-full bg-[#3A2F6B] text-[#FF8A7A] flex items-center justify-center"><IcoCross size={8} /></span>
              : <span key={i} className="w-[15px] h-[15px] rounded-full bg-[#E4572E]" />)}
          </span>
        </div>
      </div>
      <span className="flex-1" />
      {([[d.deckLabel, pub.deckCount, 'deck-count'], [d.discardsLabel, pub.discards.length, 'discard-pile'], [d.scoreLabel, pub.score, 'score-now']] as const).map(([label, val, tid]) => (
        <span key={tid} data-testid={tid} data-count={val} className="flex-none text-center">
          <span className={`disp block font-extrabold text-lg leading-none ${TXT}`}>{val}</span>
          <span className={`block font-bold text-[10px] leading-tight ${TXT_FAINT}`}>{label}</span>
        </span>
      ))}
    </div>
  );

  /* ---------- the 5 firework stacks ---------- */
  const stackSize = short ? 30 : 44;
  const stacksRow = pub && phase === 'playing' && (
    <div className="flex justify-between px-1 w-full max-w-[430px] lg:max-w-[560px] mx-auto" data-testid="stacks-row">
      {COLORS.map(c => {
        const top = pub.stacks[c];
        return (
          <span key={c} data-testid={`stack-${c}`} data-top={top} className="flex flex-col items-center gap-0.5">
            {top > 0 ? (
              <span className="anim-pop"><HanabiCard card={{ color: c, number: top }} size={stackSize} mini /></span>
            ) : (
              <span className="rounded-[10px] border-[3px] border-dashed flex items-center justify-center"
                style={{ width: stackSize, height: Math.round(stackSize * 1.38), borderColor: COLOR_HEX[c], opacity: 0.6 }}>
                <span className="rounded-full" style={{ width: stackSize * 0.3, height: stackSize * 0.3, background: COLOR_HEX[c] }} />
              </span>
            )}
            <span className="font-extrabold text-[11px] leading-none" style={{ color: COLOR_HEX[c] }}>{COLOR_LETTER[c]}</span>
          </span>
        );
      })}
    </div>
  );

  /* ---------- opponents' hands (face-up to me) ---------- */
  const oppSize = short ? 25 : 38;
  const opponentsList = pub && phase === 'playing' && (
    <div className="flex flex-col gap-1">
      {opponents.map(p => {
        const hand = priv?.hands[p.id] ?? [];
        const marks = marksOf(p.id);
        const ts = turnStateOf(p.id);
        const isTarget = clueMode && clueTargetId === p.id;
        const matchSlot = (card: Card) => isTarget && cluePick
          ? (cluePick.kind === 'color' ? card.color === cluePick.value : card.number === cluePick.value) : false;
        const row = (
          <>
            <span className="relative flex-none">
              <span className={`block w-9 h-9 rounded-full overflow-hidden bg-[#14102E] flex items-center justify-center border-2 ${ts === 'turn' ? 'border-[#F5B02E] anim-turn-glow' : 'border-[#3A2F6B]'}`}>
                <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, 32)}</span>
              </span>
              {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
              {p.isHost && <span className="absolute -bottom-0.5 -left-1"><IcoCrown size={12} /></span>}
              {ts !== 'idle' && <span className="absolute -bottom-1 -right-1"><TurnDot state={ts} size={16} /></span>}
            </span>
            <span className="flex-none min-w-0">
              <span className={`font-extrabold text-[13px] leading-tight block truncate max-w-[76px] ${TXT}`}>{p.name}</span>
              {p.isBot && <span className="disp font-extrabold text-[9px] bg-[#2A2266] text-[#B9B0E0] rounded-full px-1.5 py-px inline-block">{d.botTag}</span>}
              {!p.connected && <span className="text-[9px] font-bold text-red-400 block">{d.offline}</span>}
              {clueMode && canAct && !isTarget && <span className="font-bold text-[10px] text-[#F5B02E] block">{d.tapToClue}</span>}
            </span>
            <span className="flex items-center gap-1 flex-1 min-w-0 justify-end">
              {hand.map((card, i) => (
                <span key={i} className="anim-pop" style={matchSlot(card) ? { transform: 'translateY(-5px)' } : undefined}>
                  <HanabiCard card={card} size={oppSize} mini marks={marks[i]} glow={matchSlot(card)} dim={!!cluePick && isTarget && !matchSlot(card)} testId="opp-card" />
                </span>
              ))}
              {hand.length === 0 && <span className={`font-bold text-xs ${TXT_FAINT}`}>—</span>}
            </span>
          </>
        );
        const cls = `flex items-center gap-2 rounded-[16px] border-[3px] px-2 ${short ? 'py-0.5' : 'py-1'} text-left transition-all ${
          isTarget || ts === 'turn' ? 'border-[#F5B02E] bg-[#241D55]' : 'border-[#3A2F6B] bg-[#1E1845]'
        } ${ts === 'turn' ? 'anim-turn-glow' : ''} ${clueMode && canAct ? 'cursor-pointer push' : ''}`;
        return clueMode && canAct ? (
          <button key={p.id} data-testid={`clue-target-${p.id}`} data-player-id={p.id} data-turn={ts} className={cls}
            onClick={() => { setClueTargetId(p.id); setCluePick(null); }}>
            <span data-testid={`opponent-hand-${p.id}`} data-player-id={p.id} className="contents">{row}</span>
            <span data-testid="player-chip" data-player-id={p.id} data-turn={ts} className="hidden" />
          </button>
        ) : (
          <div key={p.id} data-testid={`opponent-hand-${p.id}`} data-player-id={p.id} data-turn={ts} className={cls}>
            {row}
            <span data-testid="player-chip" data-player-id={p.id} data-turn={ts} className="hidden" />
          </div>
        );
      })}
    </div>
  );

  /* ---------- my hand: face-down, tap to select ---------- */
  const mySize = short ? 35 : 50;
  const myHandRow = pub && phase === 'playing' && (
    <div data-testid="hand-row">
      <div className="flex items-center justify-center gap-2">
        <span data-testid="player-chip" data-player-id={joined.playerId} data-turn={turnStateOf(joined.playerId)} className="hidden" />
        <span className={`disp font-extrabold text-[11px] tracking-[0.14em] ${TXT_MUTED}`}>{d.yourCardsHidden}</span>
        {turnStateOf(joined.playerId) !== 'idle' && <TurnDot state={turnStateOf(joined.playerId)} size={16} />}
      </div>
      <div className="flex mt-1 justify-center gap-1.5">
        {Array.from({ length: myHandCount }).map((_, slot) => (
          <span key={slot} className="flex flex-col items-center gap-0.5">
            <span className="anim-pop" style={{ transform: selectedSlot === slot ? 'translateY(-6px)' : undefined }}>
              <HanabiCard faceDown size={mySize} marks={myMarks[slot]} glow={selectedSlot === slot}
                testId={`my-card-${slot}`}
                onClick={canAct && !clueMode ? () => { setSelectedSlot(selectedSlot === slot ? null : slot); setConfirmKind(null); } : undefined}
                disabled={!canAct || clueMode} />
            </span>
            <span className={`font-bold text-[11px] leading-none ${selectedSlot === slot ? 'text-[#F5B02E]' : TXT_FAINT}`}>{d.cardSlot(slot + 1)}</span>
          </span>
        ))}
        {myHandCount === 0 && <span className={`font-bold text-sm ${TXT_FAINT} py-4`}>—</span>}
      </div>
    </div>
  );

  /* ---------- the action bar ---------- */
  const knownText = (slot: number) => {
    const m = myMarks[slot] ?? {};
    if (m.color && m.number !== undefined) return d.knownBoth(m.color, m.number);
    if (m.color) return d.knownColor(m.color);
    if (m.number !== undefined) return d.knownNumber(m.number);
    return d.knownNone;
  };
  const clueMatches = clueTargetId && cluePick && targetHand
    ? targetHand.map((c, i) => (cluePick.kind === 'color' ? c.color === cluePick.value : c.number === cluePick.value) ? i : -1).filter(i => i >= 0)
    : [];
  const actionBar = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1.5' : 'py-2.5'}`} data-testid="action-bar">
      {canAct ? (
        clueMode ? (
          <div className="flex flex-col gap-1.5">
            <div className="disp font-extrabold text-center text-[#F5B02E] text-lg leading-none">
              {clueTargetId ? d.clueTarget(playerName(clueTargetId)) : d.cluePickTitle}
            </div>
            {!clueTargetId && <p className={`font-bold text-sm text-center ${TXT_MUTED}`}>{d.clueTargetHint}</p>}
            {clueTargetId && (
              <div className="flex flex-col gap-1.5">
                <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.clueColorLabel}</span>
                <span className="flex gap-1.5">
                  {COLORS.map(c => (
                    <button key={c} data-testid={`clue-color-${c}`} data-color={c} disabled={!colorLegal(c)}
                      className={`flex-1 rounded-xl border-[3px] push disabled:opacity-30 flex flex-col items-center gap-0.5 py-1 ${cluePick?.kind === 'color' && cluePick.value === c ? 'border-[#F5B02E] anim-turn-glow' : 'border-[#3A2F6B]'} bg-[#14102E]`}
                      aria-label={d.colorName(c)} title={d.colorName(c)}
                      onClick={() => setCluePick({ kind: 'color', value: c })}>
                      <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: COLOR_HEX[c] }}><IcoShape color={c} size={16} /></span>
                      <span className={`font-bold text-[10px] leading-none ${TXT}`}>{d.colorName(c)}</span>
                    </button>
                  ))}
                </span>
                <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.clueNumberLabel}</span>
                <span className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map(n => (
                    <button key={n} data-testid={`clue-number-${n}`} data-number={n} disabled={!numberLegal(n)}
                      className={`flex-1 h-10 rounded-xl border-2 font-extrabold text-lg push disabled:opacity-30 ${cluePick?.kind === 'number' && cluePick.value === n ? 'bg-[#F5B02E] border-[#14102E] text-[#14102E] anim-turn-glow' : 'bg-[#14102E] border-[#3A2F6B] text-[#F2EDFF]'}`}
                      onClick={() => setCluePick({ kind: 'number', value: n })}>{n}</button>
                  ))}
                </span>
                {cluePick && <p className="font-bold text-sm text-center text-[#F5B02E]">{d.cluePreview(clueMatches.map(i => d.cardSlot(i + 1)).join(', '))}</p>}
                <div className="flex gap-2">
                  <button data-testid="clue-confirm" className={`${BTN} btn-amber flex-1 !py-2`} disabled={!cluePick}
                    onClick={() => cluePick && doClue(clueTargetId, cluePick.kind, cluePick.value)}>
                    {cluePick ? (cluePick.kind === 'color' ? d.clueConfirmColor(cluePick.value as string) : d.clueConfirmNumber(cluePick.value as number)) : d.clue}
                  </button>
                  <button className={`${BTN} bg-[#14102E] border-2 border-[#3A2F6B] text-[#F2EDFF] !py-2`} onClick={() => { setClueMode(false); setClueTargetId(null); setCluePick(null); }}>{d.cancel}</button>
                </div>
              </div>
            )}
            {!clueTargetId && (
              <button className={`${BTN} bg-[#14102E] border-2 border-[#3A2F6B] text-[#F2EDFF] !py-2`} onClick={() => { setClueMode(false); setClueTargetId(null); setCluePick(null); }}>{d.cancel}</button>
            )}
          </div>
        ) : confirmKind && selectedSlot !== null ? (
          <div className="flex flex-col gap-1.5">
            <div className="disp font-extrabold text-center text-[#F5B02E] text-lg leading-none">
              {confirmKind === 'play' ? d.playConfirmT(selectedSlot + 1) : d.discardConfirmT(selectedSlot + 1)}
            </div>
            <p className={`font-bold text-sm text-center ${TXT_MUTED}`}>
              {confirmKind === 'play' ? d.playConfirmD(3 - pub.fuseTokens) : d.discardConfirmD(pub.clueTokens, Math.min(8, pub.clueTokens + 1))}
            </p>
            <div className="flex gap-2">
              {confirmKind === 'play'
                ? <button data-testid="play-card" className={`${BTN} btn-amber flex-1 !py-2`} onClick={() => doPlay(selectedSlot)}>{d.playThis}</button>
                : <button data-testid="discard-card" className={`${BTN} btn-amber flex-1 !py-2`} onClick={() => doDiscard(selectedSlot)}>{d.discardThis}</button>}
              <button className={`${BTN} bg-[#14102E] border-2 border-[#3A2F6B] text-[#F2EDFF] !py-2`} onClick={() => setConfirmKind(null)}>{d.cancel}</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {pub.clueTokens >= 8 && selectedSlot !== null ? (
              <>
                <div className="disp font-extrabold text-center text-[#FF8A7A] text-lg leading-none">{d.cannotDiscardT}</div>
                <p className={`font-bold text-sm text-center ${TXT_MUTED}`}>{d.cannotDiscardFull}. {d.cannotDiscardD}</p>
              </>
            ) : pub.clueTokens <= 0 && selectedSlot === null ? (
              <>
                <div className="disp font-extrabold text-center text-[#FF8A7A] text-lg leading-none">{d.noClueTokens}</div>
                <p className={`font-bold text-sm text-center ${TXT_MUTED}`}>0/8 · {d.noClueD}</p>
              </>
            ) : selectedSlot !== null ? (
              <>
                <div className="disp font-extrabold text-center text-[#F5B02E] text-lg leading-none">{d.selectedCard(selectedSlot + 1)}</div>
                <p className={`font-bold text-sm text-center ${TXT_MUTED}`}>{knownText(selectedSlot)}</p>
              </>
            ) : (
              <>
                {pub.finalTurnsLeft !== null && <div className="disp font-extrabold text-center text-[#F5B02E] text-sm leading-none" data-testid="final-round-banner">{d.finalRound(pub.finalTurnsLeft)}</div>}
                <div className="disp font-extrabold text-center text-[#F5B02E] text-lg leading-none">{d.yourTurn}</div>
                {!short && <p className={`font-bold text-sm text-center ${TXT_MUTED}`}>{d.turnHint}</p>}
              </>
            )}
            <div className="flex gap-2">
              <button data-testid="clue-mode" className={`${BTN} flex-1 !py-2 ${selectedSlot === null && pub.clueTokens > 0 ? 'btn-amber' : 'bg-[#14102E] border-2 border-[#3A2F6B] text-[#F2EDFF]'}`}
                disabled={pub.clueTokens <= 0}
                onClick={() => { setSelectedSlot(null); setConfirmKind(null); setClueMode(true); }}>{d.clueMode}</button>
              {myHandCount === 0 && pub.clueTokens <= 0 ? (
                <button data-testid="pass-turn" className={`${BTN} btn-amber flex-1 !py-2`} onClick={doPass}>{d.pass}</button>
              ) : (
                <>
                  <button data-testid="play-card" className={`${BTN} flex-1 !py-2 ${selectedSlot !== null ? 'btn-amber' : 'bg-[#14102E] border-2 border-[#3A2F6B] text-[#F2EDFF]'}`}
                    disabled={selectedSlot === null} onClick={() => setConfirmKind('play')}>{d.play}</button>
                  <button data-testid="discard-card" className={`${BTN} bg-[#14102E] border-2 border-[#3A2F6B] text-[#F2EDFF] flex-1 !py-2`}
                    disabled={selectedSlot === null || pub.clueTokens >= 8} onClick={() => setConfirmKind('discard')}>{d.discard}</button>
                </>
              )}
            </div>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-1">
          {pub.finalTurnsLeft !== null
            ? <div className="disp font-extrabold text-center text-[#F5B02E] text-lg leading-none" data-testid="final-round-banner">{d.finalRound(pub.finalTurnsLeft)}</div>
            : <div className={`disp font-extrabold text-center text-lg leading-none ${TXT}`}>{d.chooseWaiting(pub.turnName ?? '')}</div>}
          <p className={`font-bold text-sm text-center ${TXT_MUTED} flex items-center justify-center gap-2`}>
            <span className="flex-none">{avatarNode(pub.turnId ?? '', 24)}</span>
            {pub.finalTurnsLeft !== null ? d.chooseWaiting(pub.turnName ?? '') : d.waitingTurn(pub.turnName ?? '')}
          </p>
        </div>
      )}
    </div>
  );

  const chatButton = pub && phase === 'playing' && (
    <button data-testid="chat-open" className="w-full h-8 text-left bg-[#1E1845] border-2 border-[#3A2F6B] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      {lastChat ? (
        <>
          <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
          <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, HB_REACTIONS)}</span>
        </>
      ) : (
        <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
      )}
      <span className="flex-1" />
      {unreadChat > 0 && <span className="flex-none bg-[#E4572E] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  const railRow = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts}
        className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 bg-[#14102E] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: ts === 'turn' ? '#F5B02E' : '#3A2F6B' }}>
        <span className="relative flex-none">
          <span className="block w-8 h-8 rounded-full overflow-hidden bg-[#1E1845] flex items-center justify-center">{avatarNode(p.id, 30)}</span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        </span>
        <span className="flex-1 min-w-0 font-extrabold truncate text-sm">{p.name}{mine ? ` (${d.you})` : ''}</span>
        <span className={`flex-none font-bold text-xs ${TXT_FAINT}`}>{d.handCount(p.handCount)}</span>
        {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#14102E] border border-[#3A2F6B] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
        {p.isHost && <span className="flex-none"><IcoCrown size={13} /></span>}
        {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
        {ts !== 'idle' && <TurnDot state={ts} size={18} />}
      </div>
    );
  };

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #2A2266 0%, #14102E 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoBurst size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#1E1845] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#0A0818]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#F2EDFF] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#14102E] border-2 border-[#3A2F6B] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#14102E] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#14102E] border border-[#3A2F6B] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#14102E] border-2 border-[#3A2F6B] text-red-400 push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#14102E] border-2 border-[#3A2F6B] text-red-400 push flex items-center justify-center`} title={d.kick}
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
              <div className="bg-[#17123A] border-[3px] border-[#3A2F6B] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#0A0818]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #2A2266 0%, #17123A 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#F2EDFF] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroCard d={d} /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#1E1845] border-2 border-[#3A2F6B] push flex items-center justify-center text-[#F2EDFF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold leading-none text-xl sm:text-2xl ${TXT}`}>{d.lobby}</h2>
                  <p className={`font-bold text-[13px] ${TXT_MUTED} mt-0.5`}>{d.lobbyCount(pub.players.length)}</p>
                </div>
                <span className="flex-1" />
              </div>
              <div className="lg:hidden mt-2 md:col-span-2">{codeCard}</div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <div className="flex items-center gap-2">
                  <span className={`disp font-extrabold tracking-[0.12em] ${crowded ? 'text-xs' : 'text-sm'} ${TXT_MUTED}`}>{d.playersTitle} · {pub.players.length}/{MAX_PLAYERS}</span>
                  <span className="flex-1" />
                  {me?.isHost && bots.length < 4 && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#14102E] border-2 border-[#3A2F6B] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
                  )}
                </div>
                <div className={`${crowded ? 'grid grid-cols-2 gap-1 mt-1 lg:flex lg:flex-col lg:gap-1' : 'flex flex-col gap-1.5 mt-1.5'}`}>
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
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#14102E] text-[#14102E]' : 'bg-[#14102E] border-[#3A2F6B] text-[#B9B0E0]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                        {v === 0 ? d.freeTime : d.secondsUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
                {me?.isHost ? (
                  <>
                    <button data-testid="start-game" className={`${BTN} btn-amber w-full ${crowded ? 'mt-1.5 !py-2.5' : 'mt-2 !py-3'}`} disabled={!!startBlocked}
                      onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                    {startBlocked && <p className={`font-bold text-sm text-center mt-1.5 ${TXT_MUTED}`}>{startBlocked}</p>}
                  </>
                ) : (
                  <p className={`font-bold text-sm text-center mt-2 ${TXT_MUTED}`}>{d.waiting}</p>
                )}
                <p className={`font-bold text-xs text-center ${TXT_FAINT} mt-2`}>{d.startInfo}</p>
              </div>
            </div>
          </div>
          );
        })()}

        {phase === 'playing' && pub && (
          <div className="flex flex-col gap-1 lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-6 lg:items-start" data-testid="focus-area" data-phase={phase} data-stage="playing">
            <div className={`flex flex-col min-w-0 ${short ? 'gap-0.5' : 'gap-1'}`}>
              {gameHeader}
              {tokensRow}
              {stacksRow}
              {pub.finalTurnsLeft !== null && (
                <div className="anim-pop rounded-2xl border-2 px-3 py-1 text-center font-extrabold text-sm"
                  style={{ borderColor: GOLD, color: GOLD, background: '#1E1845' }}
                  data-testid="final-round-banner">
                  {d.finalRound(pub.finalTurnsLeft)}
                </div>
              )}
              {opponentsList}
              {!(clueMode && clueTargetId) && myHandRow}
              {actionBar}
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
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={HB_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'playing' && actionBanner && (
          <div className="fixed inset-0 z-40 bg-black/55 flex items-center justify-center p-5" data-testid="event-overlay" onClick={() => setActionBanner(null)}>
            <div key={actionBanner.key} className={`anim-pop w-full max-w-[340px] rounded-[24px] border-[3px] bg-[#1E1845] px-5 py-5 text-center shadow-[0_6px_0_#0A0818] ${actionBanner.bad ? 'border-[#E4572E]' : 'border-[#F5B02E]'}`}>
              <p className={`disp font-extrabold tracking-[0.22em] text-sm ${actionBanner.bad ? 'text-[#FF8A7A]' : 'text-[#F5B02E]'}`}>{actionBanner.title}</p>
              <div className="flex items-center justify-center gap-3 mt-3">
                {actionBanner.card && <HanabiCard card={actionBanner.card} size={62} />}
                {actionBanner.clueKind === 'color' && (
                  <span className="w-[62px] h-[86px] rounded-[10px] border-[3px] flex items-center justify-center" style={{ background: COLOR_HEX[actionBanner.clueValue as Color], borderColor: COLOR_HEX[actionBanner.clueValue as Color] }}>
                    <IcoShape color={actionBanner.clueValue as Color} size={30} />
                  </span>
                )}
                {actionBanner.clueKind === 'number' && (
                  <span className="w-[62px] h-[86px] rounded-[10px] border-[3px] border-[#14102E] bg-[#F5B02E] text-[#14102E] disp font-extrabold text-4xl flex items-center justify-center">{actionBanner.clueValue}</span>
                )}
                {actionBanner.bad
                  ? <span className="w-14 h-14 rounded-full border-[3px] border-[#E4572E] text-[#FF8A7A] flex items-center justify-center"><IcoCross size={26} /></span>
                  : <span className="w-14 h-14 rounded-full border-[3px] border-[#34C77B] text-[#34C77B] flex items-center justify-center"><IcoBurst size={28} color="#34C77B" /></span>}
              </div>
              <p className={`disp font-extrabold text-xl leading-snug mt-3 ${TXT}`} data-testid="last-action-banner">{actionBanner.text}</p>
              <p className={`font-bold text-sm mt-1 ${TXT_MUTED}`}>{actionBanner.sub}</p>
            </div>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const band = scoreBand(pub.score);
          const bandLabel = [d.band0, d.band1, d.band2, d.band3, d.band4, d.band5][band];
          const recapText = (r: Pub['rounds'][number]) => {
            if (r.kind === 'play' && r.card) return r.success === false ? d.recapPlayBad(r.card.number, r.card.color) : d.recapPlay(r.card.number, r.card.color);
            if (r.kind === 'discard' && r.card) return d.recapDiscard(r.card.number, r.card.color);
            if (r.kind === 'clue' && r.clue) return r.clue.kind === 'color' ? d.recapClueColor(r.clue.targetName, r.clue.value as string) : d.recapClueNumber(r.clue.targetName, r.clue.value as number);
            return d.recapPass;
          };
          return (
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <button className="w-9 h-9 flex-none rounded-2xl bg-[#1E1845] border-2 border-[#3A2F6B] push flex items-center justify-center text-[#F2EDFF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-8 lg:items-start">
              <div>
                <div className={`rounded-[24px] border-[3px] px-4 ${short ? 'py-2' : 'py-3'} text-center shadow-[0_5px_0_#0A0818]`}
                  style={{ borderColor: pub.lost ? RED : '#34C77B', background: '#1E1845' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs" style={{ color: pub.lost ? '#FF8A7A' : '#34C77B' }}>
                    {pub.lost ? d.exploded.toUpperCase() : pub.score === 25 ? d.resultsWin.toUpperCase() : d.results.toUpperCase()}
                  </p>
                  <h2 className="hidden" data-testid="results-title">{pub.lost ? d.exploded : d.resultsWin}</h2>
                  <p className="disp font-extrabold leading-none mt-2 text-[#F2EDFF]" data-testid="results-score" data-score={pub.score}>
                    <span className={short ? 'text-5xl' : 'text-6xl'}><RollingNumber value={pub.score} /></span>
                    <span className={`text-2xl ${TXT_MUTED}`}> / 25</span>
                  </p>
                  <p className={`disp font-extrabold text-xl leading-none mt-2 ${TXT}`}>{pub.lost ? d.exploded : bandLabel}</p>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-1.5`}>
                    {pub.lost ? d.resultsReasonBoom : pub.score === 25 ? d.resultsReasonWin : d.resultsReasonDeck}
                  </p>
                </div>
                <div className="mt-2.5">
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.finalStacks.toUpperCase()}</h3>
                  <div className="flex justify-between mt-1.5 px-0.5" data-testid="stacks-row">
                    {COLORS.map(c => {
                      const top = pub.stacks[c];
                      return (
                        <span key={c} data-testid={`stack-${c}`} data-top={top} className="flex flex-col items-center gap-0.5">
                          {top > 0 ? (
                            <HanabiCard card={{ color: c, number: top }} size={stackSize} mini />
                          ) : (
                            <span className="rounded-[10px] border-[3px] border-dashed flex items-center justify-center"
                              style={{ width: stackSize, height: Math.round(stackSize * 1.38), borderColor: COLOR_HEX[c], opacity: 0.55 }}>
                              <span className="rounded-full" style={{ width: stackSize * 0.3, height: stackSize * 0.3, background: COLOR_HEX[c] }} />
                            </span>
                          )}
                          <span className="font-extrabold text-[11px] leading-none" style={{ color: COLOR_HEX[c] }}>{COLOR_LETTER[c]}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-2.5 flex flex-col gap-1" data-testid="score-scale">
                  {([['≤5', d.band0], ['6–10', d.band1], ['11–15', d.band2], ['16–20', d.band3], ['21–24', d.band4], ['25', d.band5]] as const).map(([range, label], i) => (
                    <div key={range} className={`flex items-center justify-between rounded-xl border-2 px-3 ${short ? 'py-0.5' : 'py-1'} ${!pub.lost && band === i ? 'bg-[#F5B02E] border-[#14102E] text-[#14102E]' : 'bg-[#14102E] border-[#3A2F6B] ' + TXT}`}>
                      <span className="font-extrabold text-sm">{range}</span>
                      <span className="font-extrabold text-sm inline-flex items-center gap-1">{!pub.lost && band === i && <IcoBurst size={13} color="#14102E" />}{label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className={`${PANEL} px-3 py-2 mt-2 md:mt-0`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                  <div className={`flex flex-col gap-1 mt-1.5 ${short ? 'max-h-[96px]' : 'max-h-[120px] sm:max-h-[190px] lg:max-h-[400px]'} overflow-y-auto`}>
                    {pub.rounds.map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#14102E] border border-[#3A2F6B] px-2.5 py-1">
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-1 min-w-0`}>
                          {d.turnNo(r.turn)}: {r.playerName} — {recapText(r)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex flex-row gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#1E1845] border-2 border-[#3A2F6B] text-[#F2EDFF] flex-1 !py-2.5`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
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
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={HB_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
