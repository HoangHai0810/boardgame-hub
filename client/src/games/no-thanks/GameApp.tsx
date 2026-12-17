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
import { MIN_PLAYERS, MAX_PLAYERS } from '../../../../games/no-thanks/logic';

const SESSION_KEY = 'ct_guest_session:no-thanks';
const NT_REACTIONS = ['🙅', '🪙', '🎁', '😱', '🤔', '🔥'];

/* ---------- No Thanks! theme: midnight gift shop. One colour = one
 *  thing: gold = chips & highlights, coral = refuse/danger, mint =
 *  safe low cards, cream = cards, teal night = the table. A card's
 *  ribbon colour shifts with its value band so danger reads before
 *  the number does. */
const PAGE_BG = 'bg-[#0B2E35]';
const PANEL = 'bg-[#123E47] border-[3px] border-[#1F5C66] rounded-[24px] shadow-[0_5px_0_#051A1F]';
const TXT = 'text-[#FFF6E0]';
const TXT_MUTED = 'text-[#A8D8D0]';
const TXT_FAINT = 'text-[#6FA8A0]';
const INP_DARK = 'bg-[#0B2E35] border-[3px] border-[#1F5C66] rounded-2xl text-[#FFF6E0] placeholder:text-[#6FA8A0] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const CORAL = '#FF6B4A';
const MINT = '#2EC4B6';
const PLUM = '#B565D8';

/** Ribbon colour by value band: mint safe → gold → coral → plum. */
const bandColor = (v: number) => v <= 10 ? MINT : v <= 20 ? GOLD : v <= 28 ? CORAL : PLUM;
const bandBg = (v: number) => v <= 10 ? '#DFF7F2' : v <= 20 ? '#FFF3C4' : v <= 28 ? '#FFE3D6' : '#F0E0F7';

function IcoGift({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <rect x="3" y="10" width="18" height="4" rx="1.5" fill={CORAL} />
      <rect x="5" y="14" width="14" height="8" rx="1.5" fill="#FFF6E0" />
      <rect x="10.6" y="10" width="2.8" height="12" fill={CORAL} />
      <path d="M12 10 C8 10 6 7.5 7.5 5.5 C9 3.8 12 6 12 10 C12 6 15 3.8 16.5 5.5 C18 7.5 16 10 12 10Z" fill={GOLD} />
    </svg>
  );
}
function IcoChip({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <circle cx="12" cy="12" r="10" fill={GOLD} stroke="#B8860B" strokeWidth="2.4" />
      <circle cx="12" cy="12" r="6.4" fill="none" stroke="#B8860B" strokeWidth="1.8" strokeDasharray="3 2.4" />
      <text x="12" y="15.6" textAnchor="middle" fontSize="9" fontWeight="800" fill="#7A5200" className="disp">1</text>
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
function IcoChevron({ dir, size = 18, className = '' }: { dir: 'l' | 'r' | 'u' | 'd'; size?: number; className?: string }) {
  const d = { l: 'M15 5 8 12l7 7', r: 'M9 5l7 7-7 7', u: 'M5 15 12 8l7 7', d: 'M5 9l7 7 7-7' }[dir];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d={d} />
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
function IcoHand({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <circle cx="12" cy="12" r="9" /><path d="M6 6l12 12" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#123E47] border-2 text-[#F5B02E] ${urgent ? 'border-[#FF6B4A] !text-[#FF9D8A]' : 'border-[#1F5C66]'}`}><IcoClock size={15} /> {secs}s</span>;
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

/* ---------- card art: a gift nobody wants. Ribbon colour = danger
 *  band, big number centre, bow on top. Original art, not the
 *  published card design. */
function GiftCard({ v, size = 56, glow = false, dim = false, testId }: {
  v: number; size?: number; glow?: boolean; dim?: boolean; testId?: string;
}) {
  const h = Math.round(size * 1.38);
  const ribbon = bandColor(v);
  return (
    <span
      className={`relative block rounded-[10px] overflow-hidden flex-none border-[3px] border-[#0B2E35] ${glow ? 'anim-turn-glow -translate-y-1' : ''} ${dim ? 'opacity-60' : ''}`}
      style={{ width: size, height: h, background: bandBg(v), boxShadow: '0 3px 0 #051A1F' }}
      data-testid={testId} data-card={v}>
      <svg viewBox="0 0 100 138" className="w-full h-full" aria-hidden preserveAspectRatio="xMidYMid slice">
        <rect x="0" y="30" width="100" height="16" fill={ribbon} />
        <rect x="42" y="30" width="16" height="108" fill={ribbon} opacity="0.92" />
        <path d="M50 30 C34 30 26 18 32 10 C38 2 50 14 50 30 C50 14 62 2 68 10 C74 18 66 30 50 30Z" fill={ribbon} stroke="#0B2E35" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="50" cy="86" r="27" fill="#FFF6E0" stroke="#0B2E35" strokeWidth="3.4" />
        <text x="50" y="99" textAnchor="middle" fontSize={v >= 30 ? 34 : 38} fontWeight="800" fill="#0B2E35" className="disp">{v}</text>
      </svg>
    </span>
  );
}

function CardBack({ size = 44, testId }: { size?: number; testId?: string }) {
  const h = Math.round(size * 1.38);
  return (
    <span
      className="relative block rounded-[10px] overflow-hidden flex-none border-[3px] border-[#0B2E35]"
      style={{ width: size, height: h, boxShadow: '0 3px 0 #051A1F', background: '#1F5C66' }}
      data-testid={testId}>
      <svg viewBox="0 0 100 138" className="w-full h-full" aria-hidden preserveAspectRatio="xMidYMid slice">
        <rect width="100" height="138" fill="#1F5C66" />
        {[MINT, GOLD, CORAL, PLUM].map((c, row) => (
          <g key={row} opacity="0.75">
            {[0, 1, 2, 3].map(col => (
              <circle key={col} cx={col * 28 + 12 + (row % 2) * 14} cy={row * 36 + 18} r="6" fill={c} />
            ))}
          </g>
        ))}
        <circle cx="50" cy="69" r="23" fill="#FFF6E0" stroke="#0B2E35" strokeWidth="3" />
        <path d="M38 78 L62 60 M38 60 L62 78" stroke={CORAL} strokeWidth="6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** A player's taken cards grouped in runs: the lowest of each run is
 *  full colour (it is the one that scores), the rest are dimmed. */
function RunCards({ runs, size = 30, emptyText }: { runs: number[][]; size?: number; emptyText?: string }) {
  if (runs.length === 0) return <span className={`font-bold text-[11px] ${TXT_FAINT}`}>{emptyText ?? '—'}</span>;
  return (
    <span className="inline-flex items-end gap-1.5 flex-wrap justify-center" data-testid="run-cards">
      {runs.map((run, i) => (
        <span key={i} className="inline-flex items-end rounded-xl bg-[#0B2E35]/60 px-1 py-0.5" data-testid="run-group">
          {run.map((v, j) => (
            <span key={v} style={{ marginLeft: j === 0 ? 0 : -Math.round(size * 0.45), zIndex: j }}>
              <GiftCard v={v} size={size} dim={j > 0} testId="taken-card" />
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

/** The chip pile on the active card: stacked gold discs + count. */
function ChipPile({ n, d }: { n: number; d: any }) {
  if (n === 0) return null;
  return (
    <span className="inline-flex items-center gap-1.5 anim-pop" data-testid="chip-pile" data-count={n}>
      <span className="relative inline-block" style={{ width: 34, height: 30 }} aria-hidden>
        {Array.from({ length: Math.min(n, 5) }).map((_, i) => (
          <span key={i} className="absolute" style={{ left: i * 3, bottom: i * 4 }}>
            <IcoChip size={24} />
          </span>
        ))}
      </span>
      <span className="disp font-extrabold text-xl" style={{ color: GOLD }}>+{n}</span>
      <span className={`font-bold text-xs ${TXT_MUTED}`}>{d.pileChips(n)}</span>
    </span>
  );
}

function HeroCard({ d, compact = false }: { d: any; compact?: boolean }) {
  const s = compact ? 46 : 58;
  return (
    <div className="w-full max-w-[360px] lg:max-w-[440px] mx-auto" aria-hidden>
      <div className={`flex items-end justify-center gap-2 ${compact ? 'py-1' : 'py-2'}`}>
        {[7, 18, 35, 24, 12].map((v, i) => (
          <span key={i} className="anim-bob" style={{ animationDelay: `${i * 0.15}s`, transform: `rotate(${(i - 2) * 4}deg)` }}>
            <GiftCard v={v} size={i === 2 ? s + 14 : s} glow={i === 2} />
          </span>
        ))}
      </div>
      <div className="flex justify-center items-center gap-2 mt-2">
        <span className={`inline-flex items-center gap-1.5 rounded-2xl border-[3px] border-[#0B2E35] bg-[#FF6B4A] text-white disp font-extrabold shadow-[0_3px_0_#0B2E35] ${compact ? 'px-3 py-1 text-base' : 'px-4 py-2 text-xl'}`}>
          <IcoHand size={18} /> {d.passBtn}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-2xl border-[3px] border-[#0B2E35] bg-[#F5B02E] text-[#0B2E35] disp font-extrabold shadow-[0_3px_0_#0B2E35] ${compact ? 'px-3 py-1 text-base' : 'px-4 py-2 text-xl'}`}>
          <IcoChip size={20} /> +9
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
          <button className="flex-none w-10 h-10 rounded-full bg-[#0B2E35] border-2 border-[#1F5C66] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#0B2E35] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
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

export default function NoThanksApp() {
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
      }, 'no-thanks');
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

  const prevSeq = useRef(0);
  useEffect(() => {
    if (!pub) return;
    if (prevSeq.current && pub.seq !== prevSeq.current) {
      if (pub.phase === 'results') sfx('win', muted);
      else if (pub.lastAction?.kind === 'take') sfx('coin', muted);
      else if (pub.lastAction?.kind === 'pass') sfx('pop', muted);
    }
    prevSeq.current = pub.seq;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.seq, pub?.phase]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'no-thanks', getNet().getBrokerUrl?.());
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
  const isMyTurn = !!pub && pub.phase === 'playing' && pub.turnId === joined?.playerId;
  const myChips = priv?.chips ?? 0;
  const opponents = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];

  const [actionBanner, setActionBanner] = useState<{ key: string; text: string } | null>(null);
  const lastActionKey = pub?.lastAction ? `${pub.lastAction.seq}` : '';
  useEffect(() => {
    if (!pub?.lastAction || pub.phase !== 'playing') return;
    const a = pub.lastAction;
    setActionBanner({
      key: lastActionKey,
      text: a.kind === 'pass' ? d.actedPass(a.playerName, a.card) : d.actedTake(a.playerName, a.card, a.chips),
    });
    const t = setTimeout(() => setActionBanner(null), 2400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastActionKey]);

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#123E47] border-2 border-[#1F5C66] text-[#FFF6E0] lg:bg-[#FFFBef] lg:border-[#0B2E35] lg:text-[#0B2E35] lg:shadow-[0_2px_0_#0B2E35]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF6E0] text-sm bg-[#123E47] border-2 border-[#1F5C66] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#123E47] border-2 border-[#1F5C66] text-[#FFF6E0] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFF6E0] text-sm bg-[#123E47] border-2 border-[#1F5C66] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#1F5C66] lg:border-[#0B2E35]' : 'border-[#1F5C66]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#0B2E35]' : invite ? 'bg-[#123E47] text-[#A8D8D0] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#123E47] text-[#A8D8D0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#0B2E35]' : invite ? 'bg-[#123E47] text-[#A8D8D0] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#123E47] text-[#A8D8D0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#0B2E35]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="#0B2E35"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #17525E 0%, #0B2E35 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl sm:text-5xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                {!short && <p className="text-[#A8D8D0] font-bold mt-2 leading-snug">{d.subtitle}</p>}
              </div>
              <HeroCard d={d} compact={short} />
            </div>
            <div className={`px-4 ${short ? 'pt-1 pb-2' : 'pt-3 pb-5'} lg:mt-0`}>
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF6E0] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#A8D8D0] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#A8D8D0]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#1F5C66]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#1F5C66]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#FF6B4A] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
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
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#123E47] border-2 border-[#1F5C66] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT} truncate`}>
          {isMyTurn ? d.yourTurn : d.waitingTurn(pub.turnName ?? '')}
        </h2>
        {!short && <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>
          {d.roundOf(pub.round, pub.config.rounds)} · {d.deckLeft(pub.deckCount)}
        </p>}
      </div>
      <span className="flex-1" />
      {pub.amigoActive && <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 border-2 border-[#2EC4B6] text-[#2EC4B6] disp font-extrabold text-sm">{d.modeAmigo}</span>}
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- opponent panels ---------- */
  const opponentPanel = (p: Pub['players'][number], wide = false) => {
    const isTurn = pub?.turnId === p.id && phase === 'playing';
    const avatar = (
      <span className="relative flex-none mr-1.5">
        <span className="block w-7 h-7 rounded-full overflow-hidden bg-[#123E47] flex items-center justify-center">
          <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, 26)}</span>
        </span>
        {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        {isTurn && <span className="absolute -bottom-1 -right-1.5"><TurnDot state="turn" size={18} /></span>}
      </span>
    );
    if (wide) {
      return (
        <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={isTurn ? 'turn' : 'idle'}
          className={`w-full rounded-2xl border-2 px-2 py-1.5 bg-[#0B2E35] ${TXT} ${isTurn ? 'anim-turn-glow' : ''}`}
          style={{ borderColor: isTurn ? GOLD : '#1F5C66' }}>
          <div className="flex items-center gap-1.5">
            {avatar}
            <span className="flex-1 min-w-0">
              <span className="block font-extrabold text-[13px] leading-tight truncate">{p.name}</span>
              <span className={`block font-bold text-[10px] leading-tight ${TXT_FAINT}`}>
                {d.cardPointsTag(p.cardPoints)}{pub && pub.config.rounds > 1 ? ` · ${d.totalTag(p.total)}` : ''}{p.isBot ? ` · ${d.botTag}` : ''}{!p.connected ? ` · ${d.offline}` : ''}
              </span>
            </span>
            {p.isHost && <IcoCrown size={13} />}
          </div>
          <div className="mt-1 min-h-[44px] flex items-end">
            <RunCards runs={p.runs} size={30} emptyText={d.noCardsYet} />
          </div>
        </div>
      );
    }
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={isTurn ? 'turn' : 'idle'}
        className={`flex-1 min-w-[30%] rounded-2xl border-2 px-1 py-1 bg-[#0B2E35] ${TXT} ${isTurn ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: isTurn ? GOLD : '#1F5C66' }}>
        <div className="flex items-center gap-1">
          {avatar}
          <span className="flex-1 min-w-0">
            <span className="block font-extrabold text-[11px] leading-tight truncate">{p.name}</span>
            <span className={`block font-bold text-[10px] leading-tight ${TXT_FAINT}`}>
              {d.cardPointsTag(p.cardPoints)}{!p.connected ? ` · ${d.offline}` : ''}
            </span>
          </span>
        </div>
        <div className="mt-0.5 min-h-[36px] flex items-center justify-center">
          <RunCards runs={p.runs} size={24} emptyText="—" />
        </div>
      </div>
    );
  };

  /* ---------- centre stage: deck + active card + chip pile ---------- */
  const stagePanel = pub && phase === 'playing' && pub.active !== null && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'}`} data-testid="stage" data-active={pub.active} data-pile={pub.pile}>
      <div className="flex items-end justify-center gap-4">
        <span className="flex flex-col items-center gap-0.5">
          <CardBack size={short ? 40 : 50} testId="deck-back" />
          <span className={`font-bold text-[11px] ${TXT_FAINT}`} data-testid="deck-count">{d.deckLeft(pub.deckCount)}</span>
        </span>
        <span key={`${pub.round}-${pub.active}-${pub.deckCount}`} className="anim-card-flip">
          <GiftCard v={pub.active} size={short ? 84 : (typeof window !== 'undefined' && window.innerWidth >= 1024 ? 112 : 104)} glow={isMyTurn} testId="active-card" />
        </span>
        <span className="flex flex-col items-center justify-end min-w-[76px]" style={{ minHeight: short ? 90 : 110 }}>
          <ChipPile n={pub.pile} d={d} />
        </span>
      </div>
      {isMyTurn && myChips === 0 && (
        <p className="text-center font-extrabold text-sm mt-1 text-[#FF9D8A]" data-testid="no-chips-note">{d.noChipsLeft}</p>
      )}
    </div>
  );

  /* ---------- my decision buttons ---------- */
  const actionPanel = pub && phase === 'playing' && (
    <div className="flex gap-2" data-testid="action-panel">
      <button data-testid="pass-btn" disabled={!isMyTurn || myChips === 0}
        className={`${BTN} flex-1 !py-3 !px-2 whitespace-nowrap text-base sm:text-lg bg-[#FF6B4A] text-white border-[3px] border-[#0B2E35] inline-flex items-center justify-center gap-2 ${isMyTurn && myChips > 0 ? 'anim-turn-glow' : ''}`}
        onClick={() => getNet().nightAction('pass')}>
        <IcoHand size={20} /> {d.passBtn} <span className="text-sm opacity-90">{d.passCost}</span>
      </button>
      <button data-testid="take-btn" disabled={!isMyTurn}
        className={`${BTN} flex-1 !py-3 !px-2 whitespace-nowrap text-base sm:text-lg bg-[#F5B02E] text-[#0B2E35] border-[3px] border-[#0B2E35] inline-flex items-center justify-center gap-2 ${isMyTurn ? 'anim-turn-glow' : ''}`}
        onClick={() => getNet().nightAction('take')}>
        <IcoGift size={20} /> {d.takeBtn(pub.pile)}
      </button>
    </div>
  );

  /* ---------- my cards + secret chips ---------- */
  const myPanel = pub && phase === 'playing' && me && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'}`} data-testid="my-panel">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.yourCards}</span>
        <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.cardPointsTag(me.cardPoints)}{pub.config.rounds > 1 ? ` · ${d.totalTag(me.total)}` : ''}</span>
        <span className="flex-1" />
        <span className="inline-flex items-center gap-1 rounded-full bg-[#0B2E35] border-2 border-[#F5B02E] px-2.5 py-0.5 disp font-extrabold text-[#F5B02E]" data-testid="my-chips" data-count={myChips}>
          <IcoChip size={18} /> {d.yourChips(myChips)}
        </span>
      </div>
      <div className="flex justify-center mt-1 min-h-[52px] items-end" data-testid="my-cards">
        <RunCards runs={me.runs} size={short ? 36 : 46} emptyText={d.noCardsYet} />
      </div>
    </div>
  );

  const chatButton = pub && phase === 'playing' && (
    <button data-testid="chat-open" className="w-full h-8 text-left bg-[#123E47] border-2 border-[#1F5C66] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      {lastChat ? (
        <>
          <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
          <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, NT_REACTIONS)}</span>
        </>
      ) : (
        <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
      )}
      <span className="flex-1" />
      {unreadChat > 0 && <span className="flex-none bg-[#FF6B4A] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  const scoreRows = (sorted: Pub['players']) => sorted.map(p => (
    <div key={p.id} data-testid="results-player" data-player-id={p.id} data-points={p.total}
      className={`flex items-center gap-2 rounded-xl bg-[#0B2E35] border px-2.5 ${short ? 'py-0.5' : 'py-1'} ${pub && pub.winnerIds.includes(p.id) ? 'border-[#F5B02E]' : 'border-[#1F5C66]'}`}>
      <span className="flex-none">{avatarNode(p.id, 22)}</span>
      <span className={`font-bold text-sm ${TXT} truncate flex-1 min-w-0`}>
        {p.name}{pub && pub.winnerIds.includes(p.id) ? ' · 👑' : ''}
        <span className={`block font-bold text-[11px] ${TXT_FAINT}`}>
          {d.cardPointsTag(p.cardPoints)} · {d.chipsRevealed(p.chips ?? 0)}
          {p.roundScores.length > 1 ? ` · ${p.roundScores.join(' + ')}` : ''}
        </span>
      </span>
      <RunCards runs={p.runs} size={22} emptyText="—" />
      <span className="disp font-extrabold text-lg flex-none" style={{ color: GOLD }}>{p.total}</span>
    </div>
  ));

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #17525E 0%, #0B2E35 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoGift size={26} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#123E47] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#051A1F]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFF6E0] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#0B2E35] border-2 border-[#1F5C66] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#0B2E35] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#0B2E35] border border-[#1F5C66] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#0B2E35] border-2 border-[#1F5C66] text-red-400 push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#0B2E35] border-2 border-[#1F5C66] text-red-400 push flex items-center justify-center`} title={d.kick}
                    onClick={e => { e.stopPropagation(); getNet().kick(p.id); }}>
                    <IcoCross size={13} />
                  </span>
                )}
              </div>
            );
          };
          const setCfg = (config: any) => {
            const n = Date.now(); if (n - toggleGuard.current < 400) return; toggleGuard.current = n;
            getNet().nightAction('setConfig', undefined, { config });
          };
          const segBtn = (active: boolean) =>
            `flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push inline-flex items-center justify-center gap-1 ${active ? 'bg-[#F5B02E] border-[#0B2E35] text-[#0B2E35]' : 'bg-[#0B2E35] border-[#1F5C66] text-[#A8D8D0]'} disabled:opacity-60`;
          return (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[520px]">
              <div className="bg-[#0E3540] border-[3px] border-[#1F5C66] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#051A1F]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #17525E 0%, #0E3540 65%)' }}>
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
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#123E47] border-2 border-[#1F5C66] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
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
                  {me?.isHost && bots.length < 6 && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#0B2E35] border-2 border-[#1F5C66] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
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
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.modeLabel}</span>
                  <span className="flex flex-1 gap-1.5">
                    {(['classic', 'amigo'] as const).map(m => (
                      <button key={m} data-testid={`mode-${m}`} aria-pressed={pub.config.mode === m}
                        disabled={!me?.isHost} className={segBtn(pub.config.mode === m)}
                        onClick={() => setCfg({ mode: m })}>
                        {m === 'classic' ? d.modeClassic : d.modeAmigo}
                      </button>
                    ))}
                  </span>
                </div>
                <p className={`font-bold text-xs ${TXT_FAINT} mt-1`}>{pub.config.mode === 'amigo' ? d.modeAmigoHint : d.modeClassicHint}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.roundsLabel}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[1, 2, 4].map(v => (
                      <button key={v} data-testid={`rounds-${v}`} aria-pressed={pub.config.rounds === v}
                        disabled={!me?.isHost} className={segBtn(pub.config.rounds === v)}
                        onClick={() => setCfg({ rounds: v })}>
                        {d.roundsUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.turnTime}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[15, 30, 60, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost} className={segBtn(pub.config.turnSeconds === v)}
                        onClick={() => setCfg({ turnSeconds: v })}>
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
          <div className="flex flex-col gap-1 lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-6 lg:items-start" data-testid="focus-area" data-phase={phase}>
            <div className={`flex flex-col min-w-0 ${short ? 'gap-0.5' : 'gap-1'}`}>
              {gameHeader}
              <div className="lg:hidden flex flex-wrap justify-center gap-1" data-testid="opponents-strip">
                {opponents.map(p => opponentPanel(p))}
              </div>
              {actionBanner && (
                <div key={actionBanner.key} className="anim-pop rounded-2xl border-2 px-3 py-1 text-center font-extrabold text-sm"
                  style={{ borderColor: GOLD, color: GOLD, background: '#123E47' }}
                  data-testid="last-action-banner">
                  {actionBanner.text}
                </div>
              )}
              {stagePanel}
              {actionPanel}
              {myPanel}
              {!short && <div className="lg:hidden">{chatButton}</div>}
            </div>
            <aside className="hidden lg:flex flex-col gap-2 min-h-0 lg:h-[calc(100dvh-104px)]">
              <div className={`${PANEL} p-3 flex-1 min-h-0 overflow-y-auto`}>
                <div className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle}</div>
                <div className="flex flex-col gap-1.5 mt-2">
                  {opponents.map(p => opponentPanel(p, true))}
                </div>
              </div>
              <div className={`${PANEL} p-3 flex flex-col flex-none h-[210px]`}>
                <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={NT_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {(phase === 'roundEnd' || phase === 'results') && pub && (() => {
          const isFinal = phase === 'results';
          const winners = pub.players.filter(p => pub.winnerIds.includes(p.id));
          const sorted = [...pub.players].sort((a, b) => a.total - b.total);
          const leader = sorted[0];
          return (
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <button className="w-9 h-9 flex-none rounded-2xl bg-[#123E47] border-2 border-[#1F5C66] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{isFinal ? d.results : d.roundEndTitle(pub.round)}</h2>
              <span className={`font-bold text-sm ${TXT_MUTED}`}>{d.roundOf(pub.round, pub.config.rounds)}</span>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-8 lg:items-start">
              <div>
                <div className={`rounded-[24px] border-[3px] px-4 ${short ? 'py-1' : 'py-2'} text-center shadow-[0_5px_0_#051A1F]`}
                  style={{ borderColor: GOLD, background: 'linear-gradient(160deg,#F5B02E33,#123E47 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{isFinal ? d.results.toUpperCase() : d.roundEndTitle(pub.round).toUpperCase()}</p>
                  <h2 className="disp font-extrabold text-2xl sm:text-3xl leading-none mt-2 text-[#FFF6E0]" data-testid="results-title">
                    <IcoTrophy size={30} className="inline-block mr-2" />
                    {isFinal
                      ? (winners.length > 1 ? d.winnersAre(winners.map(w => w.name).join(' · ')) : d.winnerIs(winners[0]?.name ?? '?'))
                      : d.winnerIs(leader?.name ?? '?')}
                  </h2>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-2 hidden lg:block`}>{d.resultsSub}</p>
                  <p className={short ? 'disp font-extrabold text-2xl leading-tight mt-1' : 'disp font-extrabold text-3xl leading-tight mt-2'} style={{ color: GOLD }} data-testid="results-score" data-score={(isFinal ? winners[0]?.total : leader?.total) ?? 0}>
                    <RollingNumber value={(isFinal ? winners[0]?.total : leader?.total) ?? 0} /> <span className="text-lg">{d.finalScore(0).replace(/^0\s*/, '')}</span>
                  </p>
                </div>
                <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'} mt-2`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle.toUpperCase()}</h3>
                  <div className="mt-1.5 flex flex-col gap-1">{scoreRows(sorted)}</div>
                </div>
              </div>
              <div>
                <div className={`${PANEL} px-3 py-2 mt-2 lg:mt-0`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                  <div className={`flex flex-col gap-1 mt-1.5 ${short ? 'max-h-[120px]' : 'max-h-[120px] sm:max-h-[190px] lg:max-h-[400px]'} overflow-y-auto`}>
                    {pub.takeLog.length === 0 && (
                      <p className={`font-bold text-sm ${TXT_MUTED}`}>{d.noTakesYet}</p>
                    )}
                    {[...pub.takeLog].reverse().map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#0B2E35] border border-[#1F5C66] px-2.5 py-1">
                        <GiftCard v={r.card} size={26} />
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-1 min-w-0`}>
                          {d.recapLine(r.playerName, r.card, r.chips)}
                        </span>
                        {r.chips > 0 && <IcoChip size={18} />}
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  isFinal ? (
                    <div className="flex flex-row gap-2 mt-2">
                      <button className={`${BTN} btn-amber flex-1 !py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                      <button className={`${BTN} bg-[#123E47] border-2 border-[#1F5C66] text-[#FFF6E0] flex-1 !py-2`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                    </div>
                  ) : (
                    <button data-testid="next-round" className={`${BTN} btn-amber w-full mt-2 !py-2.5`} onClick={() => getNet().nightAction('nextRound')}>{d.nextRoundBtn}</button>
                  )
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
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={NT_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
