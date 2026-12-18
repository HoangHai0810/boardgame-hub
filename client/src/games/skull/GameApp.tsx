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
import { MIN_PLAYERS, MAX_PLAYERS } from '../../../../games/skull/logic';

const SESSION_KEY = 'ct_guest_session:skull';
const SK_REACTIONS = ['🌹', '💀', '🤔', '😅', '🎉', '🔥', '❓'];

/* ---------- Skull theme (design p1 SK-*): deep plum table, pink rose
 *  discs, black skull discs. Gold #F7B32B = points / the bid / turn;
 *  pink #D6455B = rose; red #FF5A5A = fail; cream #FFF3E0 = skull. */
const PAGE_BG = 'bg-[#160B12]';
const PANEL = 'bg-[#2A1424] border-[3px] border-[#5A3350] rounded-[24px] shadow-[0_5px_0_#0A0508]';
const TXT = 'text-[#FFF3E0]';
const TXT_MUTED = 'text-[#D8B7C9]';
const TXT_FAINT = 'text-[#A97E97]';
const INP_DARK = 'bg-[#160B12] border-[3px] border-[#5A3350] rounded-2xl text-[#FFF3E0] placeholder:text-[#A97E97] focus:outline-none focus:ring-2 focus:ring-[#F7B32B]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F7B32B';
const GREEN = '#2FD67F';
const RED = '#FF5A5A';
const ROSE = '#D6455B';
const BONE = '#FFF3E0';

function IcoRose({ size = 20, className = '' }: { size?: number; className?: string }) {
  const petals = [0, 72, 144, 216, 288].map(a => {
    const r = (a * Math.PI) / 180;
    return { cx: 12 + 4.6 * Math.sin(r), cy: 12 - 4.6 * Math.cos(r) };
  });
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      {petals.map((pt, i) => <circle key={i} cx={pt.cx} cy={pt.cy} r="4.1" fill="#FFD7DE" />)}
      <circle cx="12" cy="12" r="3" fill="#7E1F35" />
    </svg>
  );
}
function IcoSkull({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2.5c-4.7 0-8 3.4-8 7.6 0 2.4 1.1 4.3 2.7 5.4v3.1c0 .9.7 1.6 1.6 1.6h7.4c.9 0 1.6-.7 1.6-1.6v-3.1c1.6-1.1 2.7-3 2.7-5.4 0-4.2-3.3-7.6-8-7.6Z" fill={BONE} />
      <circle cx="8.7" cy="10.2" r="2" fill="#160B12" />
      <circle cx="15.3" cy="10.2" r="2" fill="#160B12" />
      <path d="M12 12.6 10.9 14.8h2.2Z" fill="#160B12" />
      <path d="M10 17.4v2.2M12 17.4v2.2M14 17.4v2.2" stroke="#160B12" strokeWidth="1.1" strokeLinecap="round" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#2A1424] border-2 text-[#F7B32B] ${urgent ? 'border-[#D6455B] !text-[#FF9D9D]' : 'border-[#5A3350]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/* ---------- a disc: rose / skull face, or the identical back ---------- */
function Disc({ kind, size = 56, faceDown = false, glow = false, dim = false, testId, onClick, disabled }: {
  kind?: 'rose' | 'skull'; size?: number; faceDown?: boolean; glow?: boolean; dim?: boolean;
  testId?: string; onClick?: () => void; disabled?: boolean;
}) {
  const inner = faceDown
    ? <span className="block rounded-full border-2 border-[#8A5A7D] w-[58%] h-[58%] flex items-center justify-center"><span className="block w-[26%] h-[26%] rounded-full border-2 border-[#8A5A7D]" /></span>
    : kind === 'rose' ? <IcoRose size={size * 0.72} /> : <IcoSkull size={size * 0.66} />;
  const cls = `relative rounded-full flex items-center justify-center flex-none transition-transform duration-300 ${
    faceDown ? 'bg-[#3A2133] border-2 border-[#6B425F]'
      : kind === 'rose' ? 'bg-[#D6455B] border-2 border-[#FFD7DE]/80'
      : 'bg-[#120A10] border-2 border-[#FFF3E0]/85'
  } ${glow ? 'anim-turn-glow ring-2 ring-amber-400' : ''} ${dim ? 'opacity-40' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`;
  const el = (
    <span className={cls} style={{ width: size, height: size, boxShadow: '0 3px 0 #0A0508' }} data-testid={testId} data-kind={faceDown ? undefined : kind} onClick={onClick && !disabled ? onClick : undefined}>
      {inner}
    </span>
  );
  return el;
}

/** A player's stack: flipped discs face up, then the face-down discs
 *  overlapping (counts are public, kinds are not). */
function StackView({ count, flipped, size = 34 }: { count: number; flipped: ('rose' | 'skull')[]; size?: number }) {
  const off = Math.round(size * 0.34);
  const total = flipped.length + count;
  return (
    <span className="relative inline-flex items-center flex-none" data-testid="stack-view" data-count={count}>
      <span className="relative" style={{ width: total === 0 ? size : size + (total - 1) * off, height: size }}>
        {total === 0 && <span className="block rounded-full border-2 border-dashed border-[#5A3350]" style={{ width: size, height: size }} />}
        {flipped.map((k, i) => (
          <span key={`f${i}`} className="absolute top-0 anim-pop" style={{ left: i * off }} data-testid="flipped-disc" data-kind={k}>
            <Disc kind={k} size={size} />
          </span>
        ))}
        {Array.from({ length: count }).map((_, i) => (
          <span key={i} className="absolute top-0" style={{ left: (flipped.length + i) * off }}>
            <Disc faceDown size={size} />
          </span>
        ))}
      </span>
    </span>
  );
}

/** Landing hero: rose — skull — rose, the three faces of the game. */
function HeroCard() {
  return (
    <div className="w-full mx-auto" aria-hidden>
      <div className="flex items-center justify-center gap-3 lg:gap-5 py-1 [@media(max-height:700px)]:py-0">
        <span className="anim-bob lg:hidden"><Disc kind="rose" size={76} /></span>
        <span className="anim-bob lg:hidden" style={{ animationDelay: '0.2s' }}><Disc kind="skull" size={84} /></span>
        <span className="anim-bob lg:hidden" style={{ animationDelay: '0.4s' }}><Disc kind="rose" size={76} /></span>
        <span className="anim-bob hidden lg:block"><Disc kind="rose" size={132} /></span>
        <span className="anim-bob hidden lg:block" style={{ animationDelay: '0.2s' }}><Disc kind="skull" size={148} /></span>
        <span className="anim-bob hidden lg:block" style={{ animationDelay: '0.4s' }}><Disc kind="rose" size={132} /></span>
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
  ];
  const section = (title: string, body: React.ReactNode) => (
    <div className="mt-3 first:mt-0 [@media(max-height:700px)]:mt-2">
      <div className="disp font-extrabold text-lg leading-none text-[#F7B32B]">{title}</div>
      {body}
    </div>
  );
  const note = (s: string) => <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-1.5`}>{s}</p>;
  const stepRows = (list: typeof steps) => (
    <div className="flex flex-col gap-2 mt-2 [@media(max-height:700px)]:gap-1.5">
      {list.map(s => (
        <div key={s.n} className="flex items-start gap-2.5">
          <span className="flex-none w-7 h-7 rounded-full bg-[#F7B32B] text-[#160B12] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
          <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFF3E0]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
        </div>
      ))}
    </div>
  );
  const pages = [
    <div key="p1">
      {section(d.guideDiscsTitle, (
        <div className="flex items-start justify-center gap-8 mt-2.5 [@media(max-height:700px)]:mt-1.5">
          <span className="flex flex-col items-center gap-1">
            <Disc kind="rose" size={56} />
            <span className={`font-extrabold text-sm ${TXT}`}>{d.rose} ×3</span>
          </span>
          <span className="flex flex-col items-center gap-1">
            <Disc kind="skull" size={56} />
            <span className={`font-extrabold text-sm ${TXT}`}>{d.skull} ×1</span>
          </span>
        </div>
      ))}
      {section(d.howStepsT, stepRows(steps.slice(0, 2)))}
    </div>,
    <div key="p2">
      {section(d.howStepsT, stepRows(steps.slice(2, 4)))}
    </div>,
    <div key="p3">
      {section(d.scoringTitle, note(d.scoringNote))}
      {section(d.bluffTitle, note(d.bluffNote))}
    </div>,
  ];
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${PANEL} max-w-lg lg:max-w-2xl w-full flex flex-col overflow-hidden p-0 ${TXT}`} onClick={e => e.stopPropagation()} data-testid="howto-modal" data-page={page}>
        <div className="flex-none px-4 sm:px-5 pt-3 sm:pt-4 flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <h2 className="disp text-2xl font-extrabold leading-none">{d.how}</h2>
            <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>{d.guideSub}</p>
          </div>
          <button className="flex-none w-10 h-10 rounded-full bg-[#160B12] border-2 border-[#5A3350] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="px-4 sm:px-5 py-3 [@media(max-height:700px)]:py-2">{pages[page]}</div>
        <div className="flex-none px-4 sm:px-5 pb-4 pt-1 flex items-center gap-2">
          {page > 0
            ? <button data-testid="howto-back" className={`${BTN} bg-[#160B12] border-2 border-[#5A3350] text-[#FFF3E0] !py-2.5 flex-none`} onClick={() => setPage(page - 1)}>{d.howBack}</button>
            : <span className="flex-none w-[92px]" aria-hidden />}
          <span className="flex-1 flex justify-center gap-1.5" aria-hidden>
            {pages.map((_, i) => (
              <span key={i} className="w-2.5 h-2.5 rounded-full border border-[#F7B32B]" style={{ background: i === page ? GOLD : 'transparent' }} />
            ))}
          </span>
          {page < pages.length - 1
            ? <button data-testid="howto-next" className={`${BTN} btn-amber !py-2.5 flex-none`} onClick={() => setPage(page + 1)}>{d.howNext}</button>
            : <button className={`${BTN} btn-amber !py-2.5 flex-none`} onClick={onClose}>{d.guideClose}</button>}
        </div>
      </div>
    </div>
  );
}

export default function SkullApp() {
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
  const [showBid, setShowBid] = useState(false);
  const [bidDraft, setBidDraft] = useState(1);
  // New round / new bid: reset the local bid panel.
  useEffect(() => { setShowBid(false); setBidDraft(1); }, [pub?.roundNo, pub?.stage]);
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
      }, 'skull');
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

  // Stage-change cues: a pop on the flip, a win/lose sting on the round end.
  const prevStageKey = useRef('');
  useEffect(() => {
    if (!pub) return;
    const key = `${pub.phase}:${pub.stage ?? ''}:${pub.roundNo}:${pub.flipsDone}:${pub.rounds.length}`;
    if (prevStageKey.current && prevStageKey.current !== key) {
      if (pub.phase === 'results') sfx('win', muted);
      else if (pub.stage === 'flip' && pub.flipsDone > 0) sfx('pop', muted);
      else if (pub.rounds.length > 0 && pub.stage === 'ante') {
        const last = pub.rounds[pub.rounds.length - 1];
        sfx(last.outcome === 'win' ? 'win' : 'lose', muted);
      }
    }
    prevStageKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.stage, pub?.roundNo, pub?.flipsDone, pub?.rounds.length]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'skull', getNet().getBrokerUrl?.());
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
  const iAmTurn = !!pub && pub.turnId === joined?.playerId;
  const iAmChallenger = !!priv?.isChallenger;
  const iAnted = !!pub && !!joined && pub.anted.includes(joined.playerId);
  const myHand = priv?.hand ?? [];
  const myStackCount = pub?.stacks.find(s => s.playerId === joined?.playerId)?.count ?? 0;
  const stackOf = (pid: string) => pub?.stacks.find(s => s.playerId === pid) ?? { playerId: pid, count: 0, flipped: [] as ('rose' | 'skull')[] };
  const isFlippable = (pid: string) => !!pub && pub.stage === 'flip' && iAmChallenger && (pub.flipTargets ?? []).includes(pid);
  const bidMin = pub?.stage === 'bid' && pub.bid ? pub.bid.amount + 1 : 1;
  const bidMax = pub?.totalDiscs ?? 1;
  const bidDraftClamped = Math.max(bidMin, Math.min(bidMax, bidDraft));

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    if (pub.stage === 'ante') return pub.anted.includes(pid) ? 'done' : 'idle';
    if (pub.stage === 'place' || pub.stage === 'bid') {
      if (pid === pub.turnId) return 'turn';
      if (pub.stage === 'bid' && pub.passedBid.includes(pid)) return 'done';
      return 'idle';
    }
    if (pub.stage === 'flip' || pub.stage === 'chooseLose') return pid === pub.challengerId ? 'turn' : 'idle';
    return 'idle';
  };

  // Round outcome moment (design SK-Win/Fail/Lost/Elim): a transient
  // card over the table — the engine already moved to the next round,
  // so there is deliberately NO "next round" button (it would be fake)
  // and the card never blocks taps.
  type Outcome = { key: string; kind: 'win' | 'fail' | 'lost' | 'elim'; eyebrow: string; title: string; sub: string; flips: ('rose' | 'skull')[] };
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const roundsLen = pub?.rounds.length ?? 0;
  const seenRounds = useRef(0);
  const pendingOwnSkull = useRef<number | null>(null);
  useEffect(() => {
    if (!pub) return;
    const show = (o: Outcome) => {
      setOutcome(o);
      const t = setTimeout(() => setOutcome(cur => (cur?.key === o.key ? null : cur)), 2400);
      return () => clearTimeout(t);
    };
    const build = (r: Pub['rounds'][number]): Outcome => {
      const flips = r.flips.map(f => f.kind);
      const challenger = pub.players.find(p => p.id === r.challengerId);
      const iAmChallenger = r.challengerId === joined?.playerId;
      if (r.outcome === 'win') return {
        key: `r${r.round}:win`, kind: 'win', eyebrow: d.outcomeWinEyebrow,
        title: d.outcomeWinTitle(r.challengerName.replace(/^Bot /, '')), sub: d.outcomeWinSub(r.bid), flips,
      };
      if (iAmChallenger && challenger?.eliminated) return {
        key: `r${r.round}:elim`, kind: 'elim', eyebrow: d.outcomeElimEyebrow,
        title: d.outcomeElimTitle, sub: d.outcomeElimSub, flips,
      };
      if (r.skullOwnerId && r.skullOwnerId !== r.challengerId) return {
        key: `r${r.round}:fail`, kind: 'fail', eyebrow: d.outcomeFailEyebrow,
        title: d.skullOwner((r.skullOwnerName ?? '').replace(/^Bot /, '')),
        sub: challenger?.eliminated ? d.outcomeElimOther(r.challengerName.replace(/^Bot /, '')) : d.outcomeFailSub(r.challengerName.replace(/^Bot /, '')),
        flips,
      };
      return {
        key: `r${r.round}:lost`, kind: 'lost', eyebrow: d.outcomeLostEyebrow,
        title: d.lostDisc(r.challengerName.replace(/^Bot /, '')),
        sub: challenger?.eliminated ? d.outcomeElimOther(r.challengerName.replace(/^Bot /, '')) : d.outcomeLostSub(r.challengerName.replace(/^Bot /, '')),
        flips,
      };
    };
    if (roundsLen > seenRounds.current) {
      seenRounds.current = roundsLen;
      const r = pub.rounds[roundsLen - 1];
      if (pub.phase === 'results') return; // the results screen is the moment
      if (r.outcome === 'fail' && r.skullOwnerId === r.challengerId && pub.stage === 'chooseLose') {
        pendingOwnSkull.current = r.round; // the lose-a-disc panel is up; celebrate after
        return;
      }
      return show(build(r));
    }
    if (pendingOwnSkull.current !== null && pub.stage !== 'chooseLose') {
      const r = pub.rounds.find(x => x.round === pendingOwnSkull.current);
      pendingOwnSkull.current = null;
      if (r && pub.phase !== 'results') return show(build(r));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundsLen, pub?.stage, pub?.phase]);

  const doAnte = (discId: string) => getNet().nightAction('ante', undefined, { discId });
  const doPlace = (discId: string) => getNet().nightAction('place', undefined, { discId });
  const doFlip = (targetId: string) => getNet().nightAction('flip', undefined, { targetId });
  const doChooseLose = (discId: string) => getNet().nightAction('chooseLose', undefined, { discId });
  const doChallenge = () => { getNet().nightAction('challenge', undefined, { amount: bidDraftClamped }); setShowBid(false); };
  const doRaise = () => { getNet().nightAction('raiseBid', undefined, { amount: bidDraftClamped }); setShowBid(false); };

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#2A1424] border-2 border-[#5A3350] text-[#FFF3E0] lg:bg-[#FFFBef] lg:border-[#160B12] lg:text-[#160B12] lg:shadow-[0_2px_0_#160B12]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF3E0] text-sm bg-[#2A1424] border-2 border-[#5A3350] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#2A1424] border-2 border-[#5A3350] text-[#FFF3E0] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFF3E0] text-sm bg-[#2A1424] border-2 border-[#5A3350] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#5A3350] lg:border-[#160B12]' : 'border-[#5A3350]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F7B32B] text-[#160B12]' : invite ? 'bg-[#2A1424] text-[#D8B7C9] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#2A1424] text-[#D8B7C9]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F7B32B] text-[#160B12]' : invite ? 'bg-[#2A1424] text-[#D8B7C9] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#2A1424] text-[#D8B7C9]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#160B12]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="radial-gradient(120% 70% at 50% 0%, #5B1F3D 0%, #160B12 65%)"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #5B1F3D 0%, #160B12 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0 [@media(max-height:700px)]:pt-1">
                <p className="disp text-[#F7B32B] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF3E0] font-extrabold text-4xl sm:text-5xl lg:text-6xl leading-none mt-1.5 [@media(max-height:700px)]:text-3xl whitespace-nowrap">{d.title}</h1>
                <p className="text-[#D8B7C9] font-bold mt-2 [@media(max-height:700px)]:mt-1 leading-snug">{d.subtitle}</p>
              </div>
              <div className="[@media(max-height:700px)]:scale-[0.7] [@media(max-height:700px)]:-my-3 lg:scale-100 lg:my-0"><HeroCard /></div>
            </div>
            <div className="px-4 pt-3 pb-5 lg:mt-0 [@media(max-height:700px)]:pt-1 [@media(max-height:700px)]:pb-2">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF3E0] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#D8B7C9] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#D8B7C9]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#5A3350]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#5A3350]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#D6455B] text-white' : 'bg-[#2A1424] border-2 border-[#5A3350] text-[#FFF3E0]'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className={`font-bold text-sm ${TXT_MUTED} underline inline-flex items-center gap-1`} onClick={() => setForceCreate(true)}><IcoPlus size={13} /> {d.create}</button></p>)}
              {statusBlock(false)}
              {!status && !error && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-3 [@media(max-height:700px)]:mt-2`}>{d.landingFoot}</p>}
              <p className="text-center mt-1.5 [@media(max-height:700px)]:mt-1">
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
  const displayName = (name: string) => name.replace(/^Bot /, '');

  const stageShort = pub?.stage === 'ante' ? d.stageAnte
    : pub?.stage === 'place' ? d.stagePlace
    : pub?.stage === 'bid' ? d.stageBid
    : pub?.stage === 'flip' ? d.stageFlip
    : d.stageLose;

  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#2A1424] border-2 border-[#5A3350] push flex items-center justify-center text-[#FFF3E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg sm:text-xl ${TXT} truncate`}>
          {d.roundNo(pub.roundNo)} · {stageShort}
        </h2>
        <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>{d.winTwo}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- player rows: avatar, points, stack, status (design SK-*) ---------- */
  const rowStatus = (p: Pub['players'][number]): string => {
    if (!pub) return '';
    const mine = p.id === joined.playerId;
    if (p.eliminated) return d.eliminated;
    if (pub.stage === 'ante') return pub.anted.includes(p.id) ? '' : d.notPlaced;
    if (pub.stage === 'place') return p.id === pub.turnId ? (mine ? d.yourTurnTag : d.choosingTag) : '';
    if (pub.stage === 'bid') {
      if (pub.bid?.bidderId === p.id) return d.holdBidTag(pub.bid.amount);
      if (pub.passedBid.includes(p.id)) return d.passedBid;
      if (p.id === pub.turnId) return mine ? d.yourTurnTag : d.decidingTag;
      return '';
    }
    if (pub.stage === 'flip') return p.id === pub.challengerId ? d.challengerTag(pub.bid?.amount ?? 0) : '';
    if (pub.stage === 'chooseLose') return p.id === pub.challengerId ? `${d.stageLose}…` : '';
    return '';
  };

  const playerRows = pub && phase === 'playing' && (
    <div className="flex flex-col gap-1.5 [@media(max-height:700px)]:gap-1" data-testid="mats-grid">
      {pub.players.map(p => {
        const st = stackOf(p.id);
        const flippable = isFlippable(p.id);
        const ts = turnStateOf(p.id);
        const mine = p.id === joined.playerId;
        const status = rowStatus(p);
        const discsOwned = p.handCount + st.count + st.flipped.length;
        return (
          <button key={p.id} data-testid={`mat-${p.id}`} data-player-id={p.id} data-flippable={flippable ? '1' : '0'}
            disabled={!flippable}
            onClick={() => { if (flippable) doFlip(p.id); }}
            className={`w-full min-w-0 flex items-center gap-2 min-[380px]:gap-2.5 rounded-[18px] border-2 px-2 min-[380px]:px-2.5 py-1.5 [@media(max-height:700px)]:py-1 lg:py-2 text-left transition-all ${
              flippable ? 'border-[#F7B32B] bg-[#3D1B31] anim-turn-glow cursor-pointer push'
                : ts === 'turn' ? 'border-[#F7B32B] bg-[#2A1424] anim-turn-glow'
                : 'border-[#5A3350] bg-[#2A1424]'
            } ${pub.passedBid.includes(p.id) && pub.stage === 'bid' ? 'opacity-55' : ''} ${p.eliminated ? 'opacity-45' : ''}`}>
            <span className="relative flex-none">
              <span className={`block w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 lg:w-10 lg:h-10 rounded-full overflow-hidden bg-[#160B12] flex items-center justify-center border-2 ${mine || ts === 'turn' ? 'border-[#F7B32B]' : 'border-[#5A3350]'}`}>
                <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, 34)}</span>
              </span>
              {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
              {p.isHost && <span className="absolute -bottom-1 -left-1.5"><IcoCrown size={13} /></span>}
            </span>
            <span className="flex-none min-w-0 w-[72px] min-[380px]:w-[122px]">
              <span className={`flex items-center gap-1 font-extrabold text-sm leading-tight ${ts === 'turn' ? 'text-[#F7B32B]' : TXT}`}>
                <span className="truncate">{displayName(p.name)}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[9px] bg-[#5A3350] text-[#FFD7DE] rounded-full px-1.5 py-px">{d.botTag}</span>}
              </span>
              <span className="flex items-center gap-1.5 mt-0.5" data-testid="points-chip" data-player-id={p.id} data-points={p.points}>
                <span className="flex gap-1" aria-hidden>
                  {[0, 1].map(i => (
                    <span key={i} className="w-2.5 h-2.5 rounded-full border border-[#A97E97]" style={{ background: p.points > i ? GOLD : 'transparent' }} />
                  ))}
                </span>
                <span className={`font-bold text-[11px] leading-none ${TXT_FAINT}`}>{d.discsLeft(discsOwned)}</span>
                {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
              </span>
            </span>
            <StackView count={st.count} flipped={st.flipped} size={34} />
            <span className="flex-1" />
            {status && <span className={`flex-none min-w-0 truncate max-w-[66px] min-[380px]:max-w-none font-extrabold text-[11px] min-[380px]:text-xs sm:text-[13px] text-right ${ts === 'turn' || pub.bid?.bidderId === p.id || pub.challengerId === p.id ? 'text-[#F7B32B]' : TXT_MUTED}`}>{status}</span>}
            {ts !== 'idle' && <span className="flex-none"><TurnDot state={ts} size={20} /></span>}
          </button>
        );
      })}
    </div>
  );

  /* ---------- my discs: big in the action panel, mini while waiting ---------- */
  const handDiscs = (big: boolean) => pub && (
    <div data-testid="hand-row" className={big ? 'flex items-center justify-center gap-2.5 mt-2 [@media(max-height:700px)]:mt-1.5' : 'flex items-center justify-center gap-1.5 mt-2 [@media(max-height:700px)]:mt-1.5'}>
      {!big && <span className={`font-extrabold text-[13px] ${TXT_MUTED} mr-1`}>{d.handLabel}</span>}
      {myHand.map(disc => {
        const canAnte = pub.stage === 'ante' && !iAnted;
        const canPlace = pub.stage === 'place' && iAmTurn && myHand.length > 0;
        const canLose = pub.stage === 'chooseLose' && iAmChallenger;
        const clickable = big && (canAnte || canPlace || canLose);
        const onTap = () => {
          if (canAnte) doAnte(disc.id);
          else if (canPlace) doPlace(disc.id);
          else if (canLose) doChooseLose(disc.id);
        };
        return (
          <Disc key={disc.id} kind={disc.kind} size={big ? 60 : 30} glow={clickable}
            testId={`hand-disc-${disc.id}`} onClick={clickable ? onTap : undefined} disabled={!clickable} />
        );
      })}
      {myHand.length === 0 && <span className={`font-bold text-sm ${TXT_FAINT}`}>—</span>}
    </div>
  );

  const panelTitle = (text: string, color?: string) => (
    <p className="disp font-extrabold text-lg [@media(max-height:700px)]:text-base leading-tight text-center" style={{ color: color ?? GOLD }}>{text}</p>
  );
  const panelSub = (text: string) => (
    <p className={`font-bold text-[13px] leading-snug text-center ${TXT_MUTED} mt-0.5`}>{text}</p>
  );
  const allFlippedKinds = pub ? pub.stacks.flatMap(s2 => s2.flipped) : [];

  /* ---------- the action panel: one decision at a time ---------- */
  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-2.5 [@media(max-height:700px)]:py-2`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'ante' && (iAnted ? (
        <div data-testid="ante-done">
          {panelTitle(d.anteDone)}
          {panelSub(d.anteWaitSub(
            pub.players.filter(p => !p.eliminated && !pub.anted.includes(p.id)).map(p => displayName(p.name)).join(', '),
            pub.anted.length,
            pub.players.filter(p => !p.eliminated).length,
          ))}
          {handDiscs(true)}
        </div>
      ) : (
        <div>
          {panelTitle(d.anteTitle)}
          {panelSub(d.anteHint)}
          {handDiscs(true)}
        </div>
      ))}
      {pub.stage === 'place' && (
        iAmTurn ? (
          showBid ? (
            <div>
              {panelTitle(d.bidTitle)}
              <BidStepper d={d} min={1} max={bidMax} value={bidDraftClamped} onChange={setBidDraft}
              confirmTestId="challenge-confirm" confirmLabel={d.bidConfirm(bidDraftClamped)} onConfirm={doChallenge}
              onCancel={() => setShowBid(false)} />
            </div>
          ) : myHand.length === 0 ? (
            <div>
              {panelTitle(d.mustChallenge, RED)}
              {panelSub(d.mustChallengeSub)}
              <button data-testid="challenge-open" className={`${BTN} btn-amber w-full mt-2 !py-2.5`} onClick={() => { setBidDraft(1); setShowBid(true); }}>{d.challengeBtn}</button>
              {handDiscs(false)}
            </div>
          ) : (
            <div>
              {panelTitle(d.placeTitle)}
              {panelSub(d.placeHint)}
              {handDiscs(true)}
              <button data-testid="challenge-open" className={`${BTN} w-full mt-2.5 [@media(max-height:700px)]:mt-2 !py-2.5 bg-[#160B12] border-2 border-[#5A3350] text-[#FFF3E0]`} onClick={() => { setBidDraft(1); setShowBid(true); }}>{d.challengeBtn}</button>
            </div>
          )
        ) : (
          <div data-testid="waiting-place">
            {panelTitle(d.placeWaitTitle(displayName(playerName(pub.turnId))), BONE)}
            {panelSub(d.placeWaitSub)}
            {handDiscs(false)}
          </div>
        )
      )}
      {pub.stage === 'bid' && (
        iAmTurn ? (
          <div>
            {panelTitle(d.yourBidTurn)}
            {panelSub(`${d.bidIs(pub.bid?.amount ?? 0)} · ${d.bidderIs(displayName(pub.bid?.bidderName ?? ''))}`)}
            <BidStepper d={d} min={bidMin} max={bidMax} value={bidDraftClamped} onChange={setBidDraft}
              confirmTestId="bid-raise" confirmLabel={d.raiseConfirm(bidDraftClamped)} onConfirm={doRaise}
              cancelTestId="bid-pass" cancelLabel={d.passBtn} onCancel={() => getNet().nightAction('passBid')} />
          </div>
        ) : pub.bid?.bidderId === joined.playerId ? (
          <div>
            {panelTitle(d.youHoldBid(pub.bid.amount))}
            {panelSub(d.bidWaitTitle(displayName(playerName(pub.turnId))))}
            {handDiscs(false)}
          </div>
        ) : (
          <div data-testid="waiting-bid">
            {panelTitle(d.bidWaitTitle(displayName(playerName(pub.turnId))), BONE)}
            {panelSub(`${d.bidderIs(displayName(pub.bid?.bidderName ?? ''))} · ${d.bidIs(pub.bid?.amount ?? 0)}`)}
            {handDiscs(false)}
          </div>
        )
      )}
      {pub.stage === 'flip' && (
        iAmChallenger ? (
          <div>
            {panelTitle(d.flipLeftTitle(Math.max(0, (pub.bid?.amount ?? 0) - pub.flipsDone)))}
            {panelSub(myStackCount > 0 ? d.flipYourStack : d.flipAny)}
            <p className={`disp font-extrabold text-sm text-center ${TXT} mt-1`} data-testid="flip-count">{d.flippedCount(pub.flipsDone, pub.bid?.amount ?? 0)}</p>
            {handDiscs(false)}
          </div>
        ) : (
          <div data-testid="waiting-flip">
            {panelTitle(d.flippingFor(displayName(pub.challengerName ?? '')), BONE)}
            {panelSub(`${d.flippedCount(pub.flipsDone, pub.bid?.amount ?? 0)}${allFlippedKinds.length > 0 && allFlippedKinds.every(k => k === 'rose') ? ` · ${d.flipAllRose}` : ''}`)}
            {handDiscs(false)}
          </div>
        )
      )}
      {pub.stage === 'chooseLose' && (
        iAmChallenger ? (
          <div>
            {panelTitle(d.chooseLoseTitle, RED)}
            {panelSub(d.chooseLoseHint)}
            {handDiscs(true)}
          </div>
        ) : (
          <div>
            {panelTitle(`${d.stageLose} · ${displayName(pub.challengerName ?? '')}`, BONE)}
            {panelSub(d.outcomeLostSub(displayName(pub.challengerName ?? '')))}
            {handDiscs(false)}
          </div>
        )
      )}
    </div>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #5B1F3D 0%, #160B12 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoSkull size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#12283D] border-2 border-[#F7B32B] rounded-[20px] px-4 py-2 [@media(max-height:700px)]:py-1.5 flex items-center gap-3 shadow-[0_4px_0_#0A0508]">
              <div>
                <div className="font-extrabold text-[11px] tracking-wide text-[#9DB8D2]">{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl [@media(max-height:700px)]:text-2xl tracking-[0.18em] text-[#FFF3E0] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#0D1E30] border-2 border-[#2E4A66] text-[#FFF3E0] rounded-xl px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2.5 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#2A1424] ${TXT} ${mine ? 'border-[#F7B32B]' : 'border-[#5A3350]'}`}>
                <span className={`flex-none rounded-full overflow-hidden bg-[#160B12] border-2 ${mine ? 'border-[#F7B32B]' : 'border-[#5A3350]'} flex items-center justify-center`} style={{ width: crowded ? 30 : 36, height: crowded ? 30 : 36 }}>
                  <PlayerAvatar avatarId={p.avatar} size={crowded ? 26 : 32} fallback={<MouseAvatar seed={p.id} size={crowded ? 26 : 32} state="awake" />} />
                </span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-sm' : ''} ${p.connected ? '' : 'opacity-50'}`}>{displayName(p.name)}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#5A3350] text-[#FFD7DE] rounded-full px-2 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={15} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className="flex-none w-8 h-8 rounded-xl bg-[#160B12] border-2 border-[#5A3350] text-[#FF9D9D] push flex items-center justify-center" title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className="flex-none w-8 h-8 rounded-xl bg-[#160B12] border-2 border-[#5A3350] text-[#FF9D9D] push flex items-center justify-center" title={d.kick}
                    onClick={e => { e.stopPropagation(); getNet().kick(p.id); }}>
                    <IcoCross size={13} />
                  </span>
                )}
              </div>
            );
          };
          return (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center">
              <div className="border-[3px] border-[#5A3350] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#0A0508]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #5B1F3D 0%, #1E0E1A 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F7B32B] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#FFF3E0] font-extrabold text-5xl leading-none mt-2">{d.title}</h1>
                </div>
                <div className="mt-5"><HeroCard /></div>
                <div className="mt-5">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#2A1424] border-2 border-[#5A3350] push flex items-center justify-center text-[#FFF3E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold leading-none text-xl sm:text-2xl ${TXT}`}>{d.lobby}</h2>
                  <p className={`font-bold text-[13px] ${TXT_MUTED} mt-0.5 [@media(max-height:700px)]:hidden`}>{d.lobbySub}</p>
                </div>
                <span className="flex-1" />
              </div>
              <div className="lg:hidden mt-2 [@media(max-height:700px)]:mt-1.5 md:col-span-2">{codeCard}</div>
              <div className="mt-2.5 [@media(max-height:700px)]:mt-2">
                <div className="flex items-center gap-2">
                  <span className={`disp font-extrabold text-[13px] tracking-[0.12em] ${TXT_MUTED}`}>{d.playersTitle} · {pub.players.length}/{MAX_PLAYERS}</span>
                  <span className="flex-1" />
                  {me?.isHost && bots.length < 5 && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-[13px] bg-[#160B12] border-2 border-[#F7B32B] text-[#F7B32B] rounded-full px-3 py-1.5 [@media(max-height:700px)]:py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={12} /> {d.addBot}</button>
                  )}
                </div>
                <div className={`flex flex-col ${crowded ? 'gap-1 mt-1.5' : 'gap-1.5 mt-2'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
              </div>
              <div>
                <div className={`${PANEL} ${crowded ? 'p-2.5 mt-2' : 'p-3 mt-2.5'} [@media(max-height:700px)]:mt-2`}>
                  <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-lg'} ${TXT}`}>{d.settingsTitle}</h3>
                  <p className={`font-bold text-xs ${TXT_MUTED} mt-1`}>{d.turnTime}</p>
                  <span className="flex gap-1.5 mt-1.5">
                    {[30, 60, 90, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[38px]' : 'py-2 min-h-[44px]'} [@media(max-height:700px)]:min-h-[34px] rounded-xl border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F7B32B] border-[#160B12] text-[#160B12]' : 'bg-[#160B12] border-[#5A3350] text-[#D8B7C9]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                        {v === 0 ? d.freeTime : d.secondsUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
                {me?.isHost ? (
                  <>
                    <button data-testid="start-game" className={`${BTN} btn-amber w-full mt-2.5 [@media(max-height:700px)]:mt-2 !py-3 [@media(max-height:700px)]:!py-2.5 text-lg`} disabled={!!startBlocked}
                      onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                    {startBlocked
                      ? <p className={`font-bold text-sm text-center mt-1.5 ${TXT_MUTED}`}>{startBlocked}</p>
                      : <p className={`font-bold text-xs text-center ${TXT_FAINT} mt-1.5 [@media(max-height:700px)]:hidden`}>{d.startInfo}</p>}
                  </>
                ) : (
                  <p className={`font-bold text-sm text-center mt-2.5 ${TXT_MUTED}`}>{d.waiting}</p>
                )}
              </div>
            </div>
          </div>
          );
        })()}

        {phase === 'playing' && pub && (
          <div className="flex flex-col gap-1.5 md:grid md:grid-cols-[1fr_330px] lg:grid-cols-[1fr_380px] md:gap-x-4 lg:gap-x-6 md:items-start">
            <div className="flex flex-col gap-1.5 [@media(max-height:700px)]:gap-1 min-w-0" data-testid="focus-area" data-stage={pub.stage ?? ''}>
              {gameHeader}
              {playerRows}
            </div>
            <div className="flex flex-col gap-1.5 min-w-0">
              {stagePanel}
              <div className="md:hidden">
                <button data-testid="chat-open" className="w-full h-9 [@media(max-height:700px)]:h-8 text-left bg-[#2A1424] border-2 border-[#5A3350] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                  {lastChat ? (
                    <>
                      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {displayName(lastChat.fromName)}: </span>
                      <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, SK_REACTIONS)}</span>
                    </>
                  ) : (
                    <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
                  )}
                  <span className="flex-1" />
                  {unreadChat > 0 && <span className="flex-none bg-[#D6455B] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
                </button>
              </div>
              <div className={`${PANEL} p-3 hidden md:flex flex-col h-[220px] [@media(max-height:700px)]:h-[170px]`}>
                <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={SK_REACTIONS} />
              </div>
            </div>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const winner = pub.players.find(p => p.id === pub.winnerId);
          const recap = pub.rounds.slice(-4);
          const earlier = pub.rounds.length - recap.length;
          return (
          <div>
            <div className="flex items-center gap-2 mb-2 [@media(max-height:700px)]:mb-1.5">
              <button className="w-10 h-10 flex-none rounded-2xl bg-[#2A1424] border-2 border-[#5A3350] push flex items-center justify-center text-[#FFF3E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="flex flex-col gap-2 [@media(max-height:700px)]:gap-1.5 md:grid md:grid-cols-2 md:gap-4 lg:gap-8 md:items-start">
              <div className="contents md:flex md:flex-col md:gap-2">
                <div className="order-1 rounded-[24px] border-2 px-4 py-3 [@media(max-height:700px)]:py-2 text-center shadow-[0_5px_0_#0A0508]"
                  style={{ borderColor: GOLD, background: 'radial-gradient(120% 90% at 50% 0%, #5B1F3D 0%, #2A1424 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F7B32B]">{d.champion}</p>
                  {winner && (
                    <span className="inline-flex mt-1.5 [@media(max-height:700px)]:mt-1 rounded-full overflow-hidden bg-[#FFF3E0] border-[3px] border-[#F7B32B] items-center justify-center w-[60px] h-[60px] [@media(max-height:700px)]:w-11 [@media(max-height:700px)]:h-11">
                      {avatarNode(winner.id, 54)}
                    </span>
                  )}
                  <h2 className="disp font-extrabold text-3xl sm:text-4xl [@media(max-height:700px)]:text-2xl leading-none mt-1.5 text-[#FFF3E0]" data-testid="results-title">
                    {d.winnerIs(displayName(winner?.name ?? '?'))}
                  </h2>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-1.5`}>
                    {(winner?.points ?? 0) >= 2 ? d.championSub : d.lastStandingSub}
                    {' · '}
                    <span className="disp font-extrabold" style={{ color: GOLD }} data-testid="results-score" data-score={winner?.points ?? 0}>
                      <RollingNumber value={winner?.points ?? 0} /> / 2
                    </span>
                  </p>
                </div>
                <div className="order-3 grid grid-cols-3 md:grid-cols-2 gap-1.5">
                  {pub.players.map(p => (
                    <div key={p.id} data-testid="results-player" data-player-id={p.id} data-points={p.points}
                      className={`flex items-center gap-1.5 rounded-xl bg-[#2A1424] border px-2 py-1.5 [@media(max-height:700px)]:py-1 min-w-0 ${p.id === pub.winnerId ? 'border-[#F7B32B]' : 'border-[#5A3350]'} ${p.eliminated ? 'opacity-55' : ''}`}>
                      <span className={`font-bold text-[13px] ${TXT} truncate flex-1 min-w-0`}>{displayName(p.name)}</span>
                      {p.eliminated && <span className="flex-none" title={d.eliminated}><IcoSkull size={13} /></span>}
                      <span className="flex gap-0.5 flex-none" aria-hidden>
                        {[0, 1].map(i => (
                          <span key={i} className="w-2.5 h-2.5 rounded-full border border-[#F7B32B]" style={{ background: p.points > i ? GOLD : 'transparent' }} />
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
                {me?.isHost ? (
                  <div className="order-4 flex gap-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5 [@media(max-height:700px)]:!py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#2A1424] border-2 border-[#5A3350] text-[#FFF3E0] flex-1 !py-2.5 [@media(max-height:700px)]:!py-2`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                  </div>
                ) : (
                  <p className={`order-4 font-bold text-sm text-center ${TXT_MUTED}`}>{d.waiting}</p>
                )}
              </div>
              <div className="contents md:block">
                <div className="order-2">
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                  <div className="flex flex-col gap-1 mt-1.5">
                    {earlier > 0 && <p className={`font-bold text-xs ${TXT_FAINT}`}>{d.recapEarlier(earlier)}</p>}
                    {recap.map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-2xl bg-[#2A1424] border border-[#5A3350] px-3 py-1.5 [@media(max-height:700px)]:py-1">
                        <span className="flex-1 min-w-0">
                          <span className={`block font-extrabold text-sm ${TXT} truncate`}>{displayName(r.challengerName)} · {d.recapBid(r.bid)}</span>
                          {r.outcome === 'fail' && r.skullOwnerName && (
                            <span className={`block font-bold text-xs ${TXT_FAINT} truncate`}>{d.skullOwner(displayName(r.skullOwnerName))}</span>
                          )}
                        </span>
                        <span className="flex gap-0.5 flex-none" aria-hidden>
                          {r.flips.map((f, fi) => <Disc key={fi} kind={f.kind} size={20} />)}
                        </span>
                        <span className="font-extrabold text-sm flex-none inline-flex items-center gap-1" style={{ color: r.outcome === 'win' ? GREEN : RED }}>
                          {r.outcome === 'win' ? <IcoCheck size={14} /> : <IcoCross size={12} />}
                          {r.outcome === 'win' ? d.recapWin : d.recapFail}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
          );
        })()}
      </div>

      {outcome && phase === 'playing' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-5 pointer-events-none" aria-live="polite">
          <div key={outcome.key} data-testid="outcome-banner" data-outcome={outcome.kind}
            className="anim-pop w-full max-w-[360px] rounded-[28px] border-[3px] px-5 py-5 text-center shadow-[0_8px_0_rgba(0,0,0,0.55)]"
            style={{ borderColor: outcome.kind === 'win' ? GREEN : RED, background: 'rgba(36,16,30,0.97)' }}>
            <span className="inline-flex w-16 h-16 rounded-full border-[3px] items-center justify-center"
              style={{ borderColor: outcome.kind === 'win' ? GREEN : RED, color: outcome.kind === 'win' ? GREEN : RED }}>
              {outcome.kind === 'win' ? <IcoCheck size={34} /> : <IcoCross size={30} />}
            </span>
            <p className="disp font-extrabold tracking-[0.22em] text-xs mt-3" style={{ color: outcome.kind === 'win' ? GREEN : RED }}>{outcome.eyebrow}</p>
            <h2 className="disp font-extrabold text-3xl leading-tight mt-1 text-[#FFF3E0]">{outcome.title}</h2>
            {outcome.flips.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5 mt-3" aria-hidden>
                {outcome.flips.map((k, i) => <Disc key={i} kind={k} size={outcome.flips.length > 5 ? 34 : 44} />)}
              </div>
            )}
            <p className={`font-bold text-sm ${TXT_MUTED} mt-3`}>{outcome.sub}</p>
          </div>
        </div>
      )}
      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
      {pub && (
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={SK_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}

/** Bid stepper (design SK-Bid): minus / big number / plus, then
 *  confirm + cancel-or-pass side by side. */
function BidStepper({ d, min, max, value, onChange, confirmTestId, confirmLabel, onConfirm, onCancel, cancelTestId = 'bid-cancel', cancelLabel }: {
  d: any; min: number; max: number; value: number; onChange: (n: number) => void;
  confirmTestId: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void;
  cancelTestId?: string; cancelLabel?: string;
}) {
  return (
    <div data-testid="bid-stepper">
      <div className="flex items-center justify-center gap-3 mt-1.5">
        <button data-testid="bid-minus" className="w-12 h-12 flex-none rounded-2xl bg-[#160B12] border-2 border-[#5A3350] text-[#FFF3E0] disp font-extrabold text-2xl push disabled:opacity-40" disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}>−</button>
        <span className="text-center min-w-[76px]">
          <span className="block disp font-extrabold text-4xl leading-none text-[#F7B32B]" data-testid="bid-amount" data-value={value}>{value}</span>
          <span className={`block font-bold text-[11px] ${TXT_FAINT} mt-0.5`}>{d.bidOnTable(max)}</span>
        </span>
        <button data-testid="bid-plus" className="w-12 h-12 flex-none rounded-2xl bg-[#160B12] border-2 border-[#5A3350] text-[#FFF3E0] disp font-extrabold text-2xl push disabled:opacity-40" disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      </div>
      <div className="flex gap-2 mt-2.5 [@media(max-height:700px)]:mt-2">
        <button data-testid={confirmTestId} className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={onConfirm}>{confirmLabel}</button>
        <button data-testid={cancelTestId} className={`${BTN} bg-[#160B12] border-2 border-[#5A3350] text-[#FFF3E0] flex-1 !py-2.5`} onClick={onCancel}>{cancelLabel ?? d.cancelBid}</button>
      </div>
    </div>
  );
}
