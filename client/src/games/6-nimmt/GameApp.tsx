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
import { MIN_PLAYERS, MAX_PLAYERS, bullheads, rowBullheads } from '../../../../games/6-nimmt/logic';

const SESSION_KEY = 'ct_guest_session:6-nimmt';
const NM_REACTIONS = ['🐂', '😅', '🤔', '🎉', '🔥', '❓'];

/* ---------- 6 Nimmt! theme: warm dark brown, green row slabs, cream number cards,
 *  bullheads in red (one colour = one thing: red = penalty points),
 *  gold = winner / highlight. */
const PAGE_BG = 'bg-[#17100A]';
const PANEL = 'bg-[#241708] border-[3px] border-[#54401F] rounded-[24px] shadow-[0_5px_0_#0B0603]';
const TXT = 'text-[#FFF6E3]';
const TXT_MUTED = 'text-[#D8C7A8]';
const TXT_FAINT = 'text-[#A89272]';
const INP_DARK = 'bg-[#17100A] border-[3px] border-[#54401F] rounded-2xl text-[#FFF6E3] placeholder:text-[#A89272] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const GREEN = '#34C77B';
const RED = '#E4572E';
const BULL = '#B0341F';

/** A bull head: the game's own iconography (every card bears 1–7 of
 *  them). Horns cream, head red, eyes dark. */
function IcoBull({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M8.2 8.6C6.4 6.4 4.4 5.2 2.4 5.6c1.6 2.3 3.4 4 5.4 5.1Z" fill="#FFF3D6" stroke="#7A2A1D" strokeWidth="0.7" strokeLinejoin="round" />
      <path d="M15.8 8.6c1.8-2.2 3.8-3.4 5.8-3-1.6 2.3-3.4 4-5.4 5.1Z" fill="#FFF3D6" stroke="#7A2A1D" strokeWidth="0.7" strokeLinejoin="round" />
      <path d="M12 6.4 16.4 8.2 15.9 15.2c-.3 2.6-2 4.4-3.9 4.4s-3.6-1.8-3.9-4.4L7.6 8.2Z" fill={BULL} stroke="#7A2A1D" strokeWidth="0.7" strokeLinejoin="round" />
      <circle cx="9.4" cy="11.4" r="1.1" fill="#FFF3D6" />
      <circle cx="14.6" cy="11.4" r="1.1" fill="#FFF3D6" />
      <circle cx="10.2" cy="16.6" r="0.9" fill="#7A2A1D" />
      <circle cx="13.8" cy="16.6" r="0.9" fill="#7A2A1D" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#241708] border-2 text-[#F5B02E] ${urgent ? 'border-[#E4572E] !text-[#FF8A7A]' : 'border-[#54401F]'}`}><IcoClock size={15} /> {secs}s</span>;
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

/* ---------- a number card: big number + its bullheads ---------- */
function NimmtCard({ n, size = 64, faceDown = false, glow = false, dim = false, testId, onClick, disabled, mini = false, fan = false }: {
  n?: number; size?: number; faceDown?: boolean; glow?: boolean; dim?: boolean;
  testId?: string; onClick?: () => void; disabled?: boolean; mini?: boolean;
  /** In the hand fan the next card overlaps the right side, so the
   *  number is left-aligned and the bullheads ride as one icon + count
   *  — otherwise the second digit is hidden behind the next card. */
  fan?: boolean;
}) {
  const w = size;
  const h = Math.round(size * 1.38);
  const bh = n !== undefined ? bullheads(n) : 0;
  const inner = faceDown ? (
    <span className="flex flex-col items-center justify-center gap-1">
      <span className="disp font-extrabold text-[#F5B02E]" style={{ fontSize: size * 0.42, lineHeight: 1 }}>6!</span>
      <span className="flex gap-0.5"><IcoBull size={Math.max(10, size * 0.2)} /><IcoBull size={Math.max(10, size * 0.2)} /></span>
    </span>
  ) : (
    <span className={`flex flex-col w-full h-full px-0.5 ${fan ? 'items-start justify-center pl-1' : 'items-center justify-center'}`}>
      <span className="disp font-extrabold leading-none text-[#241708]" style={{ fontSize: mini ? size * 0.42 : size * 0.44 }}>{n}</span>
      <span className={`flex items-center gap-0.5 mt-0.5 ${fan ? 'pl-0.5' : ''}`}>
          <IcoBull size={Math.max(9, size * 0.16)} />
          <span className="disp font-extrabold leading-none" style={{ color: BULL, fontSize: Math.max(10, size * 0.22) }}>×{bh}</span>
        </span>
    </span>
  );
  const cls = `relative rounded-[10px] flex items-center justify-center flex-none transition-transform duration-300 ${
    faceDown ? 'bg-[#0E5C2E] border-[3px] border-[#F5B02E]/70' : 'bg-[#FFF8E7] border-[3px] border-[#241708]'
  } ${glow ? 'anim-turn-glow ring-2 ring-amber-400' : ''} ${dim ? 'opacity-40' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`;
  return (
    <span className={cls} style={{ width: w, height: h, boxShadow: '0 3px 0 #0B0603' }}
      data-testid={testId} data-card-id={n !== undefined ? n : undefined} data-bullheads={n !== undefined ? bh : undefined}
      onClick={onClick && !disabled ? onClick : undefined}>
      {inner}
    </span>
  );
}

/** Landing hero: 23 / 55 / 6 — the expensive 55 in the middle. */
function HeroCard({ compact = false }: { compact?: boolean }) {
  const s = compact ? 52 : 68;
  return (
    <div className="w-full max-w-[340px] lg:max-w-[420px] mx-auto" aria-hidden>
      <div className={`flex items-end justify-center gap-3 ${compact ? 'py-1' : 'py-2'}`}>
        <span className="anim-bob -rotate-3"><NimmtCard n={23} size={s} mini /></span>
        <span className="anim-bob" style={{ animationDelay: '0.15s' }}><NimmtCard n={55} size={s + 10} glow /></span>
        <span className="anim-bob rotate-3" style={{ animationDelay: '0.3s' }}><NimmtCard n={6} size={s} mini /></span>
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
          <button className="flex-none w-10 h-10 rounded-full bg-[#17100A] border-2 border-[#54401F] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {section(d.guideBullTitle, (
            <div className="flex flex-wrap gap-2 mt-2">
              {[[42, d.bullDefault], [25, d.bullEnds5], [40, d.bullMult10], [33, d.bullMult11], [55, d.bullSpecial]].map(([n, label]) => (
                <span key={n as number} className="flex flex-col items-center gap-1">
                  <NimmtCard n={n as number} size={44} mini />
                  <span className={`font-bold text-[11px] ${TXT_MUTED}`}>{label as string}</span>
                </span>
              ))}
            </div>
          ))}
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#241708] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFF6E3]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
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

export default function NimmtApp() {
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
      }, '6-nimmt');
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

  // Stage-change cues: a pop as each card lands, a sting when a row is
  // taken, a win sting at the results screen.
  const prevResolveKey = useRef('');
  useEffect(() => {
    if (!pub) return;
    const key = `${pub.phase}:${pub.stage ?? ''}:${pub.roundNo}:${pub.turnNo}:${pub.resolveIndex}:${pub.lastPlacements.length}`;
    if (prevResolveKey.current && prevResolveKey.current !== key) {
      if (pub.phase === 'results') sfx('win', muted);
      else if (pub.lastPlacements.length > 0) {
        const last = pub.lastPlacements[pub.lastPlacements.length - 1];
        if (last.took.length > 0) sfx(last.playerId === joined?.playerId ? 'lose' : 'pop', muted);
        else sfx('pop', muted);
      }
    }
    prevResolveKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.stage, pub?.roundNo, pub?.turnNo, pub?.resolveIndex, pub?.lastPlacements.length]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, '6-nimmt', getNet().getBrokerUrl?.());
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
  const iAmRowChooser = !!pub && pub.stage === 'chooseRow' && pub.turnId === joined?.playerId;
  const iPicked = !!pub && !!joined && pub.pickedIds.includes(joined.playerId);
  const myHand = priv?.hand ?? [];
  const canPick = !!pub && pub.stage === 'choose' && !iPicked;

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    if (pub.stage === 'choose') return pub.pickedIds.includes(pid) ? 'done' : 'idle';
    if (pub.stage === 'chooseRow') return pid === pub.turnId ? 'turn' : 'idle';
    if (pub.stage === 'resolve') {
      const cur = pub.resolveQueue[pub.resolveIndex];
      return cur && cur.playerId === pid ? 'turn' : 'idle';
    }
    return 'idle';
  };

  // The latest row-take of this turn, shown briefly as a banner.
  const [takeBanner, setTakeBanner] = useState<{ key: string; text: string; mine: boolean; took: number[]; card: number; points: number; sixth: boolean; name: string } | null>(null);
  const [roundBanner, setRoundBanner] = useState<{ round: number; gained: { playerId: string; playerName: string; points: number }[] } | null>(null);
  const prevRoundsLen = useRef<number | null>(null);
  const placementsLen = pub?.lastPlacements.length ?? 0;
  useEffect(() => {
    if (!pub || placementsLen === 0) return;
    const last = pub.lastPlacements[placementsLen - 1];
    if (last.took.length === 0) return;
    const mine = last.playerId === joined?.playerId;
    setTakeBanner({
      key: `${pub.roundNo}:${pub.turnNo}:${last.playerId}:${last.card}`,
      text: mine ? d.tookRowYou(last.tookPoints) : d.tookRow(last.playerName, last.tookPoints),
      mine, took: last.took, card: last.card, points: last.tookPoints,
      sixth: last.took.length >= 5, name: last.playerName,
    });
    const t = setTimeout(() => setTakeBanner(null), 1900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placementsLen]);

  const roundsLen = pub?.rounds.length ?? 0;
  useEffect(() => {
    if (!pub) return;
    if (prevRoundsLen.current !== null && roundsLen > prevRoundsLen.current && pub.phase === 'playing') {
      const r = pub.rounds[roundsLen - 1];
      setRoundBanner({ round: r.round, gained: r.gained });
      const t = setTimeout(() => setRoundBanner(null), 2400);
      prevRoundsLen.current = roundsLen;
      return () => clearTimeout(t);
    }
    prevRoundsLen.current = roundsLen;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundsLen]);

  const doPick = (card: number) => getNet().nightAction('pickCard', undefined, { card });
  const doChooseRow = (row: number) => getNet().nightAction('chooseRow', undefined, { row });

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#241708] border-2 border-[#54401F] text-[#FFF6E3] lg:bg-[#FFFBef] lg:border-[#241708] lg:text-[#241708] lg:shadow-[0_2px_0_#241708]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF6E3] text-sm bg-[#241708] border-2 border-[#54401F] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#241708] border-2 border-[#54401F] text-[#FFF6E3] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFF6E3] text-sm bg-[#241708] border-2 border-[#54401F] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#54401F] lg:border-[#241708]' : 'border-[#54401F]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#241708]' : invite ? 'bg-[#241708] text-[#D8C7A8] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#241708] text-[#D8C7A8]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#241708]' : invite ? 'bg-[#241708] text-[#D8C7A8] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#241708] text-[#D8C7A8]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#241708]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="#17100A"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #4A2E12 0%, #17100A 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF6E3] font-extrabold text-4xl sm:text-5xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                {!short && <p className="text-[#D8C7A8] font-bold mt-2 leading-snug">{d.subtitle}</p>}
              </div>
              <HeroCard compact={short} />
            </div>
            <div className="px-4 pt-3 pb-5 lg:mt-0">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF6E3] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#D8C7A8] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#D8C7A8]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#54401F]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#54401F]" />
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
  const stripSize = (pub?.players.length ?? 0) > 5 ? 30 : (pub?.players.length ?? 0) > 4 ? 36 : 44;
  const playerStripItem = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts}
        className="flex flex-col items-center gap-0.5 min-w-0" style={{ width: '100%' }}>
        <span className="relative flex-none">
          <span className={`block rounded-full overflow-hidden bg-[#241708] flex items-center justify-center border-[3px] border-[#F5B02E] ${mine ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#17100A]' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
            style={{ width: stripSize, height: stripSize }}>
            <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, stripSize - 8)}</span>
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {p.isHost && <span className="absolute -bottom-0.5 -left-1.5"><IcoCrown size={13} /></span>}
          {ts !== 'idle' && <span className="absolute -bottom-1 -right-1.5"><TurnDot state={ts} size={18} /></span>}
        </span>
        <span className={`font-extrabold text-[11px] text-center leading-tight truncate w-full ${TXT}`}>
          {p.name}{mine && (pub?.players.length ?? 0) <= 5 ? ` (${d.you})` : ''}
        </span>
        <span className="font-extrabold text-[10px] leading-none flex items-center gap-0.5 whitespace-nowrap" style={{ color: p.points > 0 ? '#FF8A7A' : TXT_FAINT }}>
          <IcoBull size={10} /> {p.points}
          {pub?.stage === 'choose' && (ts === 'done'
            ? <span className="text-[#34C77B] flex items-center gap-0.5 ml-0.5"><IcoCheck size={9} />{d.statusDone}</span>
            : <span className={`${TXT_FAINT} ml-0.5`}>{d.statusChoosing}</span>)}
        </span>
        {!p.connected && <span className="text-[9px] font-bold text-red-400 leading-none">{d.offline}</span>}
      </div>
    );
  };

  const railRow = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts}
        className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 bg-[#17100A] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: '#F5B02E' }}>
        <span className="relative flex-none">
          <span className="block w-8 h-8 rounded-full overflow-hidden bg-[#241708] flex items-center justify-center">{avatarNode(p.id, 30)}</span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        </span>
        <span className="flex-1 min-w-0 font-extrabold truncate text-sm">{p.name}{mine ? ` (${d.you})` : ''}</span>
        <span className="flex-none inline-flex items-center gap-1 font-extrabold text-sm" style={{ color: p.points > 0 ? '#FF8A7A' : TXT_FAINT }}>
          <IcoBull size={14} /> {p.points}
        </span>
        <span className={`flex-none font-bold text-xs ${TXT_FAINT}`}>{d.pile(p.takenCount)}</span>
        {p.isHost && <span className="flex-none"><IcoCrown size={13} /></span>}
        {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
        {ts !== 'idle' && <TurnDot state={ts} size={18} />}
      </div>
    );
  };

  const stageLabel = !pub ? '' : pub.stage === 'chooseRow' ? d.stageChooseRow : pub.stage === 'resolve' ? d.stageResolve : iPicked ? d.stageWait : d.stageChoose;
  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#241708] border-2 border-[#54401F] push flex items-center justify-center text-[#FFF6E3]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT}`}>{d.turnNo(pub.turnNo)} · {stageLabel}</h2>
        {!short && <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>{d.roundNo(pub.roundNo)} · {d.headerSub(pub.targetPoints)}{pub.stage === 'chooseRow' && pub.pendingLow ? ` · ${pub.pendingLow.playerName}` : ''}</p>}
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  const pointsRow = pub && phase === 'playing' && (
    <div className="flex items-center gap-1.5 overflow-x-auto" data-testid="points-row">
      {[...pub.players].sort((a, b) => a.points - b.points).map(p => (
        <span key={p.id} className="flex-none inline-flex items-center gap-1 rounded-full px-2 py-1 border-2 border-[#54401F] bg-[#241708]" data-testid="points-chip" data-player-id={p.id} data-points={p.points}>
          <span className={`font-extrabold text-xs truncate max-w-[72px] ${TXT}`}>{p.name}</span>
          <span className="inline-flex items-center gap-0.5 font-extrabold text-xs" style={{ color: p.points > 0 ? '#FF8A7A' : TXT_FAINT }}>
            <IcoBull size={12} /> <RollingNumber value={p.points} />
          </span>
        </span>
      ))}
      <span className="flex-1" />
      <span className={`flex-none disp font-extrabold text-xs ${TXT_MUTED}`}>{d.targetUnit(pub.targetPoints)}</span>
    </div>
  );

  /* ---------- the table: 4 rows of number cards ---------- */
  const miniSize = short ? 30 : 38;
  const rowsGrid = pub && phase === 'playing' && (
    <div className="flex flex-col gap-1.5" data-testid="rows-grid">
      {pub.rows.map((row, i) => {
        const bh = rowBullheads(row);
        const choosable = iAmRowChooser;
        const el = (
          <>
            <span className="flex-none w-[58px] min-w-0">
              <span className="disp block font-extrabold text-[13px] leading-tight text-[#FFF6E3]">{d.rowLabel(i + 1)}</span>
              <span className="flex items-center gap-0.5 font-extrabold text-xs leading-tight" style={{ color: bh >= 5 ? '#FF8A7A' : '#F5B02E' }}><IcoBull size={12} /> {bh}</span>
              <span className={`block font-bold text-[11px] leading-tight ${row.length >= 5 ? 'text-[#FF8A7A]' : 'text-[#BFE3C8]'}`}>{row.length >= 5 ? d.rowFull : d.rowCards(row.length)}</span>
            </span>
            <span className="flex items-center gap-1.5 flex-1 min-w-0">
              {Array.from({ length: 5 }).map((_, slot) => row[slot] !== undefined ? (
                <span key={row[slot]} className="anim-pop"><NimmtCard n={row[slot]} size={miniSize} mini testId={`row-card-${row[slot]}`} /></span>
              ) : (
                <span key={slot} aria-hidden className="flex-none rounded-[10px] border-2 border-dashed border-[#BFE3C8]/45" style={{ width: miniSize, height: Math.round(miniSize * 1.38) }} />
              ))}
            </span>
            {choosable && <span className="flex-none text-[#F5B02E] anim-bob" aria-hidden><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l7 9h-4v9h-6v-9H5z" transform="rotate(90 12 12)"/></svg></span>}
          </>
        );
        const cls = `flex items-center gap-2 rounded-[18px] border-[3px] px-2.5 ${short ? 'py-1' : 'py-1.5'} text-left transition-all ${
          choosable ? 'border-[#F5B02E] bg-[#1B5E35] anim-turn-glow cursor-pointer push' : 'border-[#0E3D22] bg-[#14532D]'
        }`;
        return choosable ? (
          <button key={i} data-testid={`table-row-${i}`} data-row={i} data-bullheads={bh} className={cls} onClick={() => doChooseRow(i)}>{el}</button>
        ) : (
          <div key={i} data-testid={`table-row-${i}`} data-row={i} data-bullheads={bh} className={cls}>{el}</div>
        );
      })}
    </div>
  );

  /* ---------- the reveal strip: played cards, lowest first ---------- */
  const revealStrip = pub && phase === 'playing' && (pub.stage === 'resolve' || pub.stage === 'chooseRow') && pub.resolveQueue.length > 0 && (
    <div className="flex items-center gap-1.5 overflow-x-auto px-1 py-0.5" data-testid="reveal-strip">
      <span className={`flex-none disp font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.revealTitle}</span>
      {pub.resolveQueue.map((q, i) => {
        const placed = i < pub.resolveIndex;
        const current = i === pub.resolveIndex && pub.stage === 'resolve';
        return (
          <span key={q.playerId} className="flex-none flex flex-col items-center gap-0.5">
            <span className="relative"><NimmtCard n={q.card} size={short ? 24 : 30} mini glow={current} dim={placed} testId={`reveal-card-${q.card}`} />{placed && <span className="absolute -bottom-1 -right-1 rounded-full bg-[#34C77B] text-white p-[2px] anim-pop"><IcoCheck size={10} /></span>}</span>
            {!short && pub.players.length <= 5 && <span className={`font-bold text-[10px] leading-none truncate max-w-[44px] ${current ? 'text-[#F5B02E]' : TXT_FAINT}`}>{q.playerName}</span>}
          </span>
        );
      })}
    </div>
  );

  /* ---------- my hand: a fan of number cards, tap to play ---------- */
  // The hand shrinks once the pick is made — during the resolve and the
  // row choice the hand is display-only, so the rows get the space.
  const handSize = short ? (pub?.stage === 'choose' ? 46 : 34) : pub?.stage === 'choose' ? 54 : 44;
  const handRow = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-1.5`} data-testid="hand-row">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.yourCards.toUpperCase()}</span>
        <span className={`font-bold text-xs ${TXT_FAINT}`}>· {myHand.length}</span>
        <span className="flex-1" />
        {iPicked && priv?.myPicked !== null && priv?.myPicked !== undefined && (
          <span className="inline-flex items-center gap-1.5 font-extrabold text-sm" style={{ color: GREEN }}>
            <IcoCheck size={15} /> {d.chooseDone}
          </span>
        )}
        {pub.stage === 'chooseRow' && pub.pendingLow && (
          <span className={`disp font-extrabold text-sm`} style={{ color: RED }}>
            {pub.pendingLow.playerId === joined.playerId ? d.chooseRowTitle : d.chooseRowWaiting(pub.pendingLow.playerName)}
          </span>
        )}
      </div>
      <div className="flex mt-1.5 justify-center">
        {myHand.map((card, idx) => (
          <span key={card} style={{ marginLeft: idx === 0 ? 0 : -(handSize * 0.42) }} className="anim-pop">
            <NimmtCard n={card} size={handSize} glow={canPick} dim={!canPick} fan
              testId={`hand-card-${card}`} onClick={canPick ? () => doPick(card) : undefined} disabled={!canPick} />
          </span>
        ))}
        {iPicked && priv?.myPicked !== null && priv?.myPicked !== undefined && (
          <span style={{ marginLeft: -(handSize * 0.42) }} className="anim-pop">
            <NimmtCard faceDown size={handSize} testId="my-picked-card" />
          </span>
        )}
        {myHand.length === 0 && !iPicked && <span className={`font-bold text-sm ${TXT_FAINT} py-4`}>—</span>}
      </div>
    </div>
  );

  /* ---------- the action panel: one decision at a time ---------- */
  const cheapest = pub ? pub.rows.reduce((best, row, i) => rowBullheads(row) < rowBullheads(pub.rows[best]) ? i : best, 0) : 0;
  const waitingNames = pub ? pub.players.filter(p => p.connected && !pub.pickedIds.includes(p.id)).map(p => p.id === joined.playerId ? d.you : p.name) : [];
  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'}`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'choose' && (iPicked ? (
        <div className="flex items-center justify-center gap-3" data-testid="pick-done">
          <NimmtCard faceDown size={short ? 30 : 38} />
          <div className="min-w-0">
            <p className={`font-extrabold text-base ${TXT} flex items-center gap-2`}><IcoCheck size={18} className="text-[#34C77B]" /> {d.chooseDone}</p>
            <p className={`font-bold text-xs ${TXT_MUTED} truncate`}>{d.pickedCount(pub.pickedIds.length, pub.players.filter(p => p.connected).length)}{waitingNames.length ? ` · ${d.stillChoosing(waitingNames.join(', '))}` : ''}</p>
          </div>
        </div>
      ) : (
        <>
          <p className={`disp font-extrabold text-base text-center text-[#F5B02E]`}>{d.chooseTitle}</p>
          <p className={`font-bold text-xs ${TXT_MUTED} text-center`}>{d.chooseHint}</p>
        </>
      ))}
      {pub.stage === 'resolve' && <p className={`font-bold text-sm ${TXT_MUTED} text-center py-1`} data-testid="waiting-resolve">{d.resolveHint}</p>}
      {pub.stage === 'chooseRow' && pub.pendingLow && (
        <div className="flex items-center justify-center gap-2.5">
          <NimmtCard n={pub.pendingLow.card} size={short ? 32 : 42} mini glow />
          {iAmRowChooser ? (
            <>
              <p className={`disp font-extrabold text-sm sm:text-base ${TXT} flex-1 min-w-0`}>{d.chooseRowHintShort}</p>
              <button data-testid="take-cheapest-row" className={`${BTN} btn-amber !py-2 !px-3 text-sm`} onClick={() => doChooseRow(cheapest)}>
                {d.takeRowBtn(cheapest + 1, rowBullheads(pub.rows[cheapest]))}
              </button>
            </>
          ) : (
            <p className={`font-bold text-sm ${TXT_MUTED} flex items-center gap-2`} data-testid="waiting-row">
              <span className="flex-none">{avatarNode(pub.turnId ?? '', 26)}</span>{d.chooseRowWaiting(pub.pendingLow.playerName)}
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #4A2E12 0%, #17100A 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoBull size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#241708] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#0B0603]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFF6E3] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#17100A] border-2 border-[#54401F] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#17100A] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#17100A] border border-[#54401F] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#17100A] border-2 border-[#54401F] text-red-400 push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#17100A] border-2 border-[#54401F] text-red-400 push flex items-center justify-center`} title={d.kick}
                    onClick={e => { e.stopPropagation(); getNet().kick(p.id); }}>
                    <IcoCross size={13} />
                  </span>
                )}
              </div>
            );
          };
          return (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[430px]">
              <div className="bg-[#1D130B] border-[3px] border-[#54401F] rounded-[28px] px-6 py-5 shadow-[0_6px_0_#0B0603]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #4A2E12 0%, #1D130B 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#FFF6E3] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroCard /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#241708] border-2 border-[#54401F] push flex items-center justify-center text-[#FFF6E3]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold leading-none text-xl sm:text-2xl ${TXT}`}>{d.lobby}</h2>
                  <p className={`font-bold text-[13px] ${TXT_MUTED} mt-0.5`}>{d.lobbyCount(pub.players.length)}</p>
                </div>
                <span className="flex-1" />
              </div>
              <div className="lg:hidden mt-2 md:col-span-2">{codeCard}</div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <div className="flex items-center gap-2">
                  <span className={`font-extrabold ${crowded ? 'text-sm' : 'text-base'} ${TXT}`}>{d.playersTitle} · {pub.players.length}/{MAX_PLAYERS}</span>
                  <span className="flex-1" />
                  {me?.isHost && bots.length < 9 && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#17100A] border-2 border-[#54401F] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
                  )}
                </div>
                <div className={`${crowded ? 'grid grid-cols-2 gap-1 mt-1' : 'flex flex-col gap-1.5 mt-1.5'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
                              </div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.targetPoints}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[33, 66, 100].map(v => (
                      <button key={v} data-testid={`target-points-${v}`} aria-pressed={pub.config.targetPoints === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.targetPoints === v ? 'bg-[#F5B02E] border-[#241708] text-[#241708]' : 'bg-[#17100A] border-[#54401F] text-[#D8C7A8]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { targetPoints: v } }); }}>
                        {d.targetUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.turnTime}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[30, 60, 90, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#241708] text-[#241708]' : 'bg-[#17100A] border-[#54401F] text-[#D8C7A8]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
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
          <div className="flex flex-col gap-1 lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-6 lg:items-start">
            <div className="flex flex-col gap-1 min-w-0" data-testid="focus-area" data-stage={pub.stage ?? ''}>
              {gameHeader}
              {rowsGrid}
              {revealStrip}
              {handRow}
              {stagePanel}
              <div className="lg:hidden">
                {!short && (
                  <div className="grid grid-cols-5 gap-x-1 gap-y-1" data-testid="players-strip">
                    {pub.players.map(p => playerStripItem(p))}
                  </div>
                )}
                <button data-testid="chat-open" className="w-full h-8 text-left bg-[#241708] border-2 border-[#54401F] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                  {lastChat ? (
                    <>
                      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
                      <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, NM_REACTIONS)}</span>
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
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={NM_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const winners = pub.winnerIds.map(id => pub.players.find(p => p.id === id)).filter(Boolean) as Pub['players'];
          const sorted = [...pub.players].sort((a, b) => a.points - b.points);
          const winnerNames = winners.map(w => w.name).join(' · ');
          return (
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <button className="w-9 h-9 flex-none rounded-2xl bg-[#241708] border-2 border-[#54401F] push flex items-center justify-center text-[#FFF6E3]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-8 lg:items-start">
              <div>
                <div className="rounded-[24px] border-[3px] px-4 py-2 text-center shadow-[0_5px_0_#0B0603]"
                  style={{ borderColor: GOLD, background: 'linear-gradient(160deg,#F5B02E33,#241708 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{d.resultsTarget(pub.targetPoints)}</p>
                  <h2 className="disp font-extrabold text-2xl sm:text-3xl leading-none mt-2 text-[#FFF6E3]" data-testid="results-title">
                    <IcoTrophy size={30} className="inline-block mr-2" />{winners.length > 1 ? d.winnersAre(winnerNames) : d.winnerIs(winnerNames || '?')}
                  </h2>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-2`}>{d.resultsReason(pub.players.filter(p => p.points >= pub.targetPoints).map(p => p.name).join(' · ') || '—', pub.targetPoints, winnerNames)}</p>
                  <p className="disp font-extrabold text-xl leading-tight mt-2" style={{ color: GOLD }} data-testid="results-score" data-score={winners[0]?.points ?? 0}>
                    <RollingNumber value={winners[0]?.points ?? 0} /> {d.bullheads}
                  </p>
                </div>
                <div className={`${PANEL} px-3 py-2 mt-2`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle.toUpperCase()}</h3>
                  <div className={`mt-1.5 ${pub.players.length >= 7 ? 'grid grid-cols-2 lg:flex lg:flex-col gap-1' : 'flex flex-col gap-1'}`}>
                    {sorted.map((p, rank) => (
                      <div key={p.id} data-testid="results-player" data-player-id={p.id} data-points={p.points} className="flex items-center gap-2 rounded-xl bg-[#17100A] border border-[#54401F] px-2.5 py-0.5">
                        <span className={`flex-none disp font-extrabold text-xs w-4 text-center ${TXT_MUTED}`}>{rank + 1}</span><span className="flex-none">{avatarNode(p.id, 16)}</span>
                        <span className={`font-bold text-sm ${TXT} truncate flex-1 min-w-0`}>{p.name}{winners.some(w => w.id === p.id) ? <span className="text-[#F5B02E] ml-1" aria-hidden>★</span> : ''}</span>
                        <span className="inline-flex items-center gap-1 font-extrabold text-sm" style={{ color: p.points > 0 ? '#FF8A7A' : TXT_FAINT }}>
                          <IcoBull size={14} /> {p.points}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <div className={`${PANEL} px-3 py-2 mt-2 lg:mt-0`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                  <div className="flex flex-wrap gap-1 mt-1.5" data-testid="my-round-chips">
                    <span className={`font-extrabold text-xs ${TXT_MUTED}`}>{d.yourRounds(me?.name ?? d.you)}:</span>
                    {pub.rounds.map(r => { const g = r.gained.find(x => x.playerId === joined.playerId); return <span key={r.round} className="rounded-full border border-[#54401F] bg-[#17100A] px-2 py-0.5 font-extrabold text-xs text-[#F5B02E]">V{r.round} +{g?.points ?? 0}</span>; })}
                  </div>
                  <div className="flex flex-col gap-1 mt-1.5 max-h-[64px] sm:max-h-[190px] lg:max-h-[400px] overflow-y-auto">
                    {pub.rounds.map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#17100A] border border-[#54401F] px-2.5 py-1">
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-1 min-w-0`}>
                          {d.roundNo(r.round)}: {r.gained.map(g => `${g.playerName} ${d.recapGain(g.points)}`).join(' · ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex flex-row gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#241708] border-2 border-[#54401F] text-[#FFF6E3] flex-1 !py-2`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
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

      {takeBanner && (
        <div className="fixed inset-0 z-40 bg-black/55 flex items-center justify-center p-4" onClick={() => setTakeBanner(null)} data-testid="take-overlay">
          <div className={`${PANEL} max-w-sm w-full px-4 py-4 text-center anim-pop`} onClick={e => e.stopPropagation()}>
            <p className="disp font-extrabold text-xl text-[#F5B02E]">{takeBanner.sixth ? d.sixthTitle(takeBanner.name) : d.tookLowTitle(takeBanner.name)}</p>
            <div className="flex justify-center gap-1.5 mt-3 flex-wrap">
              {takeBanner.took.map(n => <NimmtCard key={n} n={n} size={42} mini />)}
            </div>
            <p className={`font-bold text-sm ${TXT_MUTED} mt-3`}>{takeBanner.text}</p>
            <p className="disp font-extrabold text-2xl mt-1" style={{ color: '#FF8A7A' }}>+{takeBanner.points} {d.bullheads}</p>
          </div>
        </div>
      )}
      {roundBanner && pub && (
        <div className="fixed inset-0 z-40 bg-black/55 flex items-center justify-center p-4" onClick={() => setRoundBanner(null)} data-testid="round-overlay">
          <div className={`${PANEL} max-w-md w-full px-4 py-4 anim-pop`} onClick={e => e.stopPropagation()}>
            <p className="disp font-extrabold text-xl text-center text-[#F5B02E]">{d.roundEndTitle(roundBanner.round)}</p>
            <p className={`font-bold text-sm text-center ${TXT_MUTED} mt-1`}>{d.roundEndSub(pub.targetPoints)}</p>
            <div className="flex flex-col gap-1.5 mt-3">
              {[...roundBanner.gained].sort((a, b) => (pub.players.find(p => p.id === a.playerId)?.points ?? 0) - (pub.players.find(p => p.id === b.playerId)?.points ?? 0)).map(g => {
                const total = pub.players.find(p => p.id === g.playerId)?.points ?? 0;
                return (
                  <div key={g.playerId} className="flex items-center gap-2">
                    <span className={`font-extrabold text-sm w-24 truncate ${TXT}`}>{g.playerName}</span>
                    <span className="font-extrabold text-sm text-[#FF8A7A] w-14">+{g.points}</span>
                    <span className="flex-1 h-2.5 rounded-full bg-[#17100A] overflow-hidden"><span className="block h-full rounded-full bg-[#E4572E]" style={{ width: `${Math.min(100, total / pub.targetPoints * 100)}%` }} /></span>
                    <span className={`font-extrabold text-sm w-10 text-right ${TXT}`}>{total}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
      {pub && (
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={NM_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
