import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { SPY_ART, CLOCHE_ART, avatarSrc } from '../../platform/art';
import { MIN_PLAYERS, MAX_PLAYERS, LOCATIONS } from '../../../../games/gian-diep/logic';

const SESSION_KEY = 'ct_guest_session:gian-diep';
const SPY_REACTIONS = ['🕵️', '😏', '🤔', '👍', '😱', '👀', '🔥', '😹'];

/* Design palette (v54 boards): full teal theme.
 * page #042F2E, hero #021A19, panels #0B403D, panel-alt #1E6F69,
 * secondary teal #0F766E, amber #F59E0B, text #F0FDFA,
 * mint #99F6E4/#5EEAD4, red #DC2626. */
const DARK_INPUT: React.CSSProperties = { background: '#042F2E', color: '#F0FDFA', borderColor: '#1E6F69' };

/** Sunburst rays behind hero art (the SPY/CLOCHE art carries its own
 *  rays too; this fills the panel around it). */
function Sunburst({ amber = false }: { amber?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0" style={{
      background: amber
        ? 'repeating-conic-gradient(from -90deg at 50% 42%, rgba(255,255,255,0.20) 0deg 9deg, transparent 9deg 18deg)'
        : 'repeating-conic-gradient(from -90deg at 50% 30%, rgba(153,246,228,0.07) 0deg 10deg, transparent 10deg 20deg)',
    }} />
  );
}

/** Mint line icons for the 12 locations, one per location index
 *  (LOCATIONS in logic.ts only carries an emoji — the design shows
 *  small mint glyphs above each location name). */
const LOC_ICONS: string[][] = [
  ['M12 4a8 8 0 0 1 8 8H4a8 8 0 0 1 8-8Z', 'M12 12v8', 'M8 20h8'], // beach — umbrella
  ['M4 4h16v16H4z', 'M12 8v8', 'M8 12h8'], // hospital — cross
  ['m12 4 9 4.5-9 4.5-9-4.5L12 4Z', 'M6.5 11.5V16c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.5', 'M21 9v5'], // school — cap
  ['M7 3v6a2 2 0 0 0 4 0V3', 'M9 11v10', 'M17 3c1.8 1 2.5 2.6 2.5 5v3h-2.5V3', 'M17 11v10'], // restaurant — fork + knife
  ['m3 11 18-8-8 18-2.5-7.5L3 11Z', 'M21 3 10.5 13.5'], // airport — plane
  ['M6 3h12a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z', 'M5 10h14', 'M9 18.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Z', 'M15 18.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Z'], // train station
  ['M3 9h18', 'M3 9l2.5-5h13L21 9', 'M5 9v10a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V9', 'M9.5 4.5 11 9', 'M14.5 4.5 16 9'], // cinema — clapper
  ['M12 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z', 'M12 13v8', 'M8 21h8'], // park — tree
  ['M3 4h2.5l2 11h11l2-8H7', 'M10 18.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Z', 'M17 18.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Z'], // supermarket — cart
  ['M3 5v14', 'M3 15h18v3', 'M3 11h11a4 4 0 0 1 4 4', 'M7.2 7a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2Z'], // hotel — bed
  ['M6 3h12a1 1 0 0 1 1 1v17H5V4a1 1 0 0 1 1-1Z', 'M10 21v-4h4v4', 'M9 7h2', 'M13 7h2', 'M9 11h2', 'M13 11h2'], // office — building
  ['M7 8v8', 'M4 10v4', 'M17 8v8', 'M20 10v4', 'M7 12h10'], // gym — dumbbell
];
function LocIcon({ idx, size = 26, dark = false }: { idx: number; size?: number; dark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={dark ? '#2B2016' : '#5EEAD4'} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {(LOC_ICONS[idx] ?? []).map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}
/** Per-location art (v58 H3): the cloche is the Restaurant's art only
 *  (idx 3). Every other location gets its own big LocIcon glyph on the
 *  amber card instead of the generic cloche on all 12 locations. */
function LocationArt({ idx, size = 120, className = '' }: { idx: number | null; size?: number; className?: string }) {
  if (idx === 3) return <img src={CLOCHE_ART} alt="" className={className} draggable={false} />;
  return (
    <div className={`flex items-center justify-center bg-[#F59E0B] ${className}`} aria-hidden>
      <LocIcon idx={idx ?? 0} size={size} dark />
    </div>
  );
}
/** Short tile labels (v58 L18, display-only — engine names unchanged):
 *  "Rạp chiếu phim" / "Phòng tập gym" wrap to 2 lines in the 4-col grid. */
const SHORT_LOC: Record<number, { vi: string; en: string }> = {
  6: { vi: 'Rạp phim', en: 'Cinema' },
  11: { vi: 'Phòng gym', en: 'Gym' },
};
// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second (A3). The digits
// ride in their own span so a seconds-only countdown reads as exactly
// "28s" (L12: the ask countdown must be visible as its own pill).
function TimerPill({ endsAt, icon = '🕐' }: { endsAt: number | null | undefined; icon?: string }) {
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
  return <span className="disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#0B403D] border-2 border-[#1E6F69] text-white">{icon} <span>{label}</span></span>;
}
/** A static pill for a paused clock (the round timer during a vote). */
function PausedPill({ msLeft }: { msLeft: number | null | undefined }) {
  if (msLeft === null || msLeft === undefined) return null;
  const secs = Math.max(0, Math.ceil(msLeft / 1000));
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  return <span className="disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#0B403D] border-2 border-[#1E6F69] text-white">⏸ {label}</span>;
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const BTN_OUTLINE = 'disp px-5 py-3 rounded-2xl font-extrabold push disabled:opacity-40 bg-transparent border-2 border-[#5EEAD4] text-[#F0FDFA]';
const CARD = 'bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-4 sm:p-5 text-[#F0FDFA]';

function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${CARD} max-w-lg w-full max-h-[85vh] overflow-auto`} onClick={e => e.stopPropagation()}>
        <h2 className="text-2xl font-extrabold mb-3">🕵️ {d.how}</h2>
        <ol className="space-y-2 text-left text-[15px] leading-snug">
          {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
        </ol>
        <button className={`${BTN} btn-amber w-full mt-4`} onClick={onClose}>OK 👍</button>
      </div>
    </div>
  );
}

function Confetti() {
  const colors = ['#F59E0B', '#DC2626', '#5EEAD4', '#99F6E4', '#F0FDFA', '#0F766E'];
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

export default function GianDiepApp() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const d = t(lang);
  const [name, setName] = useState(() => sessionStorage.getItem('ct_name') || '');
  const [roomCodeInput, setRoomCodeInput] = useState(() => new URLSearchParams(location.search).get('room') || '');
  const [forceCreate, setForceCreate] = useState(false);
  // Invite-link mode: a room code in the URL (or typed in) makes JOIN the
  // primary action — the amber Create button hides, so nobody creates a
  // new room by habit instead of joining their friend's.
  const joinMode = !forceCreate && roomCodeInput.trim().length >= 4;
  const [pub, setPub] = useState<Pub | null>(null);
  const [priv, setPriv] = useState<Priv | null>(null);
  const [joined, setJoined] = useState<{ code: string; playerId: string; isHost: boolean } | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [connLost, setConnLost] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [muted, setMuted] = useState(() => localStorage.getItem('ct_muted') === '1');
  const [showHelp, setShowHelp] = useState(false);
  const [botAdding, setBotAdding] = useState(false);
  const [chatSheet, setChatSheet] = useState(false);
  const [myRecord, setMyRecord] = useState<{ w: number; l: number }>({ w: 0, l: 0 });
  const [shareCopied, setShareCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  const recordedSessions = useRef<Set<string>>(new Set());
  // Session counter (L13): the personal W/L record key must include the
  // session, not just roomCode+round — a second session in the same
  // room ends at the same round number and would otherwise be skipped
  // as already recorded.
  const sessionSeq = useRef(0);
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
  const locName = (idx: number | null) => idx === null ? '' : (LOCATIONS[idx]?.name[lang] ?? '');
  const locIcon = (idx: number | null) => idx === null ? '' : (LOCATIONS[idx]?.icon ?? '');
  const roleName = (idx: number | null) => idx === null ? '' : (priv?.locationIdx !== null && priv?.locationIdx !== undefined && LOCATIONS[priv.locationIdx]?.roles[idx]?.[lang]) ?? '';
  const myLoc = priv?.locationIdx ?? null;
  const myRole = priv?.roleIdx ?? null;
  const isSpy = !!priv?.isSpy;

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
      }, 'gian-diep');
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
    // A fresh game starts at roleReveal round 1 — that is a new session.
    if (pub.phase === 'roleReveal' && pub.round === 1 && prevPub.current?.phase !== 'roleReveal') sessionSeq.current += 1;
    if (prevPub.current?.phase !== 'results' && pub.phase === 'results' && !recordedSessions.current.has(pub.roomCode + ':s' + sessionSeq.current)) {
      recordedSessions.current.add(pub.roomCode + ':s' + sessionSeq.current);
      const maxScore = Math.max(...pub.players.map(p => pub.config.pointsOn ? p.score : p.roundWins));
      const won = (pub.config.pointsOn ? (me?.score ?? 0) : (me?.roundWins ?? 0)) === maxScore;
      setMyRecord(r => ({ w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1) }));
      sfx(won ? 'win' : 'lose', muted);
    }
    prevPub.current = { phase: pub.phase };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // A soft chime when my turn to ask starts.
  const prevAsker = useRef<string | null>(null);
  useEffect(() => {
    if (pub?.phase === 'questioning' && pub.currentAskerId === joined?.playerId && prevAsker.current !== joined?.playerId) sfx('pop', muted);
    prevAsker.current = pub?.currentAskerId ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.currentAskerId, pub?.phase]);

  useEffect(() => { setChatSheet(false); }, [phase]);
  // Re-arm the Add-bot button once the new bot actually arrives (the
  // Ma Sói sample leaves it disabled after the first add).
  useEffect(() => { setBotAdding(false); }, [pub?.players.length]);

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
      }, 'gian-diep', getNet().getBrokerUrl?.());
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
  // Chat entry point (M6): opens the chat sheet from anywhere — the
  // preview bar only exists once someone has already chatted, so the
  // first message on phone needs its own button (see the 💬 buttons
  // in the secret bar, lobby header, reveal, round-end and results).
  const openChat = () => { setSeenChat(pub?.chat.length ?? 0); setChatSheet(true); };

  /* ---------- game actions (optimistic where it matters) ---------- */
  const [optReady, setOptReady] = useState(false);
  const [optVote, setOptVote] = useState<boolean | null>(null);
  const [optAsk, setOptAsk] = useState<string | null>(null);
  const [accuseMode, setAccuseMode] = useState(false);
  const [accuseConfirm, setAccuseConfirm] = useState<string | null>(null);
  const [showGuess, setShowGuess] = useState(false);
  const [guessPick, setGuessPick] = useState<number | null>(null);
  // Hold-to-hide on the question secret bar (v58 M3).
  const [secretHidden, setSecretHidden] = useState(false);
  // Typed question for my ask turn (optional — no mic needed to ask).
  const [askText, setAskText] = useState('');
  // Feedback when a tap cannot do anything (M5): a dead player's tile
  // must say so instead of silently eating the tap / typed question.
  const [askError, setAskError] = useState('');
  useEffect(() => { if (!askError) return; const t = setTimeout(() => setAskError(''), 3000); return () => clearTimeout(t); }, [askError]);
  // Location notes: locals tap to cross out eliminated locations; the spy
  // taps to pick the guess. Local-only, reset every round.
  const [crossed, setCrossed] = useState<number[]>([]);
  useEffect(() => { setOptReady(false); setOptVote(null); setOptAsk(null); setAccuseMode(false); setAccuseConfirm(null); setShowGuess(false); setGuessPick(null); setAskText(''); setAskError(''); setCrossed([]); setSecretHidden(false); }, [phase, pub?.round]);
  useEffect(() => { if (priv?.myVote !== null && priv?.myVote !== undefined) setOptVote(priv.myVote); }, [priv?.myVote]);
  useEffect(() => { if (pub && !pub.accusation && !pub.finalVote) setOptVote(null); }, [pub?.accusation, pub?.finalVote]);

  const doReady = () => { setOptReady(true); getNet().nightAction('ready'); };
  const doAsk = (targetId: string) => {
    // A disconnected target cannot be asked (M5): keep the typed
    // question and say why instead of clearing it on a failed ask.
    const target = pub?.players.find(p => p.id === targetId);
    if (target && !target.connected) { setAskError(d.askOffline); return; }
    setOptAsk(targetId); setAskError('');
    const q = askText.trim();
    getNet().nightAction('askTarget', undefined, { targetId, ...(q ? { question: q } : {}) });
    setAskText('');
  };
  const doAccuse = (targetId: string) => {
    setAccuseConfirm(null); setAccuseMode(false);
    getNet().nightAction('accuse', undefined, { targetId });
  };
  const doVote = (yes: boolean) => {
    setOptVote(yes);
    if (pub?.finalVote) getNet().nightAction('finalVote', undefined, { yes });
    else getNet().nightAction('voteAccuse', undefined, { yes });
  };
  const doGuess = () => {
    if (guessPick === null) return;
    setShowGuess(false);
    getNet().nightAction('spyGuess', undefined, { locationIdx: guessPick });
  };
  const doFinalPick = (targetId: string | null) => {
    setAccuseConfirm(null); setAccuseMode(false);
    getNet().nightAction('finalPick', undefined, { targetId });
  };

  /* ---------- shared bits ---------- */
  // Full teal theme on every screen: the shared TopBar only knows
  // 'navy' | 'cream' tones, so 'navy' (dark chips) is the closest fit
  // on the teal page. The page itself is always #042F2E.
  const tone = 'navy' as const;
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const myAskTurn = phase === 'questioning' && !pub?.finalPhase && !pub?.accusation && !pub?.finalVote && pub?.currentAskerId === joined?.playerId;
  const finalMyTurn = phase === 'questioning' && !!pub?.finalPhase && !pub?.finalVote && pub?.finalOrder[pub.finalIdx] === joined?.playerId;
  const voteOpen = pub?.accusation ?? pub?.finalVote ?? null;
  const myVote = optVote ?? priv?.myVote ?? null;
  const canAccuse = !!priv?.canAccuse;
  // Who was asked last — the "ĐANG ĐƯỢC HỎI" tile in the table.
  const lastAskedId = pub ? [...pub.feed].reverse().find(e => e.kind === 'ask')?.targetId ?? null : null;

  const shareText = () => {
    const top = pub ? [...pub.players].sort((a, b) => (pub.config.pointsOn ? b.score - a.score : b.roundWins - a.roundWins))[0] : null;
    const lines = [`🕵️ ${d.title} — ${top?.name ?? ''}: ${pub?.config.pointsOn ? `${top?.score ?? 0} ${d.points}` : `${top?.roundWins ?? 0} ${d.wins}`}`];
    if (myRecord.w + myRecord.l > 0) lines.push('📊 ' + d.recordTitle + ': ' + d.recordLine(myRecord.w, myRecord.l));
    return lines.join('\n');
  };
  const doShare = async () => {
    try { await navigator.clipboard.writeText(shareText()); setShareCopied(true); setTimeout(() => setShareCopied(false), 2000); } catch { /* ignore */ }
  };

  const feedAside = pub && (phase === 'questioning' || phase === 'roundEnd') && (
    <aside className="hidden lg:flex flex-col min-h-0">
      {phase === 'questioning' && (
        <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-4 mb-4">
          <div className="disp font-extrabold text-[11px] tracking-[0.18em] text-[#99F6E4]">{d.myCard}</div>
          <div className="flex items-center gap-3 mt-2">
            {isSpy ? (
              <img src={SPY_ART} alt="" className="w-[72px] h-[58px] rounded-xl border-2 border-[#1E6F69] object-cover flex-none" />
            ) : (
              <LocationArt idx={myLoc} size={36} className="w-[72px] h-[58px] rounded-xl border-2 border-[#1E6F69] flex-none" />
            )}
            <div className="min-w-0">
              {isSpy ? (
                <><div className="disp font-extrabold text-lg text-[#F59E0B] leading-tight">{d.revealYouAreSpy}</div>
                <div className="font-bold text-[#99F6E4] text-xs mt-0.5">{d.guessHint}</div></>
              ) : (
                <><div className="disp font-extrabold text-lg text-[#F0FDFA] leading-tight">{locName(myLoc)}</div>
                {pub.config.rolesOn && myRole !== null && <div className="font-bold text-[#99F6E4] text-xs mt-0.5">{d.revealYourRole}: {roleName(myRole)}</div>}</>
              )}
            </div>
          </div>
        </div>
      )}
      {phase === 'questioning' && (
        <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-4 mb-4">
          <div className="disp font-extrabold text-lg mb-2 text-[#F0FDFA]">💬 {d.recentAsks}</div>
          <div className="space-y-1.5">
            {pub.feed.filter(e => e.kind === 'ask').slice(-3).reverse().map((e, i) => (
              <div key={e.ts + '-' + i} className="font-bold text-sm leading-snug text-[#F0FDFA]">
                <span className="text-[#F59E0B]">{playerName(e.actorId)}</span>
                {' → '}<span className="text-[#F59E0B]">{playerName(e.targetId)}</span>
                {e.text ? <span className="text-[#99F6E4]">: “{e.text}”</span> : ''}
              </div>
            ))}
            {pub.feed.filter(e => e.kind === 'ask').length === 0 && <p className="font-bold text-sm text-[#99F6E4]">…</p>}
          </div>
        </div>
      )}
      <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-3 flex flex-col flex-1 min-h-0 mt-4">
        <div className="disp font-extrabold text-lg mb-2 text-[#F0FDFA]">💬 {d.chatTitle}</div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={SPY_REACTIONS} />
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#0B403D] border-2 border-[#1E6F69] rounded-2xl px-3 py-2 mb-1.5 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#99F6E4] shrink-0">💬 {lastChat.fromName}: </span>
      <span className="font-bold text-sm text-[#F0FDFA] truncate flex-1">{chatPreview(d, lastChat.text, SPY_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#DC2626] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing ---------- */
  if (!joined) {
    return (
      <div className="min-h-dvh bg-[#042F2E] text-[#F0FDFA]">
        <style>{`.spy-inp::placeholder{color:#5EEAD4;opacity:.55}`}</style>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          <div className="flex items-center gap-2 px-3 pt-2">
            <button className="disp font-extrabold text-[#F0FDFA] text-sm bg-[#0B403D] border-2 border-[#1E6F69] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? '🔕' : '🔊'} className="w-11 h-11 push rounded-full bg-[#0B403D] border-2 border-[#1E6F69] text-lg flex items-center justify-center" onClick={toggleMuted}>{muted ? '🔕' : '🔊'}</button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#1E6F69] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F59E0B] text-[#2B2016]' : 'bg-[#0B403D] text-[#99F6E4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F59E0B] text-[#2B2016]' : 'bg-[#0B403D] text-[#99F6E4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-stretch lg:px-6">
            <div className="relative overflow-hidden bg-[#021A19] lg:rounded-[28px] lg:flex lg:flex-col lg:justify-center">
              <Sunburst />
              {/* v58 M4: art above text (design order) on phone too. */}
              <div className="relative flex justify-center mt-2 lg:mt-0">
                <img src={SPY_ART} alt="" className="w-[min(220px,58vw)] lg:w-[430px] anim-bob" draggable={false} />
              </div>
              <div className="relative text-center px-4 pt-2 pb-3">
                <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-white font-extrabold text-4xl lg:text-5xl leading-none mt-2">{d.title}</h1>
                <p className="text-[#99F6E4] font-bold mt-1 leading-snug">{d.subtitle}</p>
              </div>
            </div>
            <div className="bg-[#0B403D] rounded-t-[28px] lg:rounded-[28px] px-4 pt-3 pb-4 mt-3 lg:mt-0">
              <label className="disp font-extrabold text-sm text-[#F0FDFA]">{d.name}</label>
              <input className="inp spy-inp w-full px-4 py-3 font-bold mt-1" style={DARK_INPUT} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-2`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!name.trim() && <p className="text-center font-bold text-[#99F6E4] text-sm mt-1">{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-3 mb-2">
                <span className="flex-1 border-t-2 border-[#1E6F69]" />
                <span className="disp font-extrabold text-xs text-[#99F6E4] tracking-wide">{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#1E6F69]" />
              </div>)}
              <div className="flex gap-2">
                <input className="inp spy-inp flex-1 min-w-0 px-4 py-3 font-bold uppercase" style={DARK_INPUT} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'btn-amber' : 'bg-[#0F766E] text-white'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#99F6E4] underline" onClick={() => setForceCreate(true)}>＋ {d.create}</button></p>)}
              {status && <p className="text-center font-bold mt-3">{status} <button className="text-[#FCA5A5] font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}>{d.cancelConnect}</button></p>}
              {error && <><p className="text-center font-bold text-[#FCA5A5] mt-3">{error}</p><RetryDefaultButton d={d} /></>}
              {!status && !error && <p className="text-center text-[#99F6E4] font-bold text-sm mt-2">{d.landingFoot}</p>}
              <p className="text-center mt-2">
                <button className="font-bold text-sm text-[#99F6E4] underline" onClick={() => setShowHelp(true)}>{d.how}</button>
              </p>
            </div>
          </div>
          <div className="flex justify-center gap-3 px-4 pb-3 pt-3">
            {['mouse', 'bear', 'rabbit', 'fox'].map(a => (
              <img key={a} src={avatarSrc(a)} alt="" width={44} height={44}
                className="rounded-full border-[3px] border-[#F59E0B] object-cover"
                style={{ width: 44, height: 44 }} draggable={false} />
            ))}
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  const rankings = pub ? [...pub.players].sort((a, b) => (pub.config.pointsOn ? b.score - a.score : b.roundWins - a.roundWins)) : [];
  const sessionWinner = rankings[0] ?? null;
  const myPointsThisRound = pub?.roundResult?.points[joined?.playerId ?? ''] ?? 0;

  const onPlayerTap = (p: { id: string }) => {
    // A disconnected tile takes no action at all (M5): say so instead
    // of opening a confirm sheet / eating a typed question for an ask
    // the engine will refuse.
    const target = pub?.players.find(x => x.id === p.id);
    if (target && !target.connected) { setAskError(d.askOffline); return; }
    if (accuseMode || finalMyTurn) { if (p.id !== joined?.playerId) setAccuseConfirm(p.id); return; }
    if (myAskTurn && p.id !== joined?.playerId) doAsk(p.id);
  };

  return (
    <div className="min-h-dvh bg-[#042F2E] text-[#F0FDFA] transition-colors duration-1000">
      <style>{`.spy-inp::placeholder{color:#5EEAD4;opacity:.55}`}</style>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-3">
        <TopBar logo={<span className="text-2xl">🕵️</span>} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase !== 'lobby' && (<button className="disp font-extrabold text-[#F59E0B] text-sm mb-1" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-[#0B403D] border-2 border-[#F59E0B] rounded-2xl px-3 py-2 mb-2 font-bold text-[#FDE68A] text-center">{d.connLost}</div>}
        {migrating && <div className="bg-[#0B403D] border-2 border-[#F59E0B] rounded-2xl px-3 py-2 mb-2 font-bold text-[#FDE68A] text-center">🔄 {d.statusMigrating}</div>}
        {error && <><div className="bg-[#7F1D1D] border-2 border-[#DC2626] rounded-2xl px-3 py-2 mb-2 font-bold text-[#FECACA] text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div>
            <div className="flex items-center gap-3 mb-1">
              <button className="w-11 h-11 flex-none rounded-2xl bg-[#0B403D] border-2 border-[#1E6F69] push font-extrabold text-xl text-[#F0FDFA]" onClick={() => { location.href = location.pathname; }}>‹</button>
              <div className="min-w-0">
                <h2 className="disp font-extrabold text-lg leading-none whitespace-nowrap truncate">🕵️ {d.lobby}</h2>
              </div>
              <span className="flex-1" />
              <button onClick={openChat} aria-label={d.chatTitle} className="flex-none w-11 h-11 rounded-2xl bg-[#0B403D] border-2 border-[#1E6F69] push text-xl flex items-center justify-center">💬</button>
              <button className="hidden lg:block flex-none font-extrabold text-sm text-[#FCA5A5]" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>🚪 {d.leave}</button>
              <span className="hidden sm:block font-bold text-[#99F6E4] text-sm">{connected}/{MAX_PLAYERS}</span>
            </div>
            <div className="bg-[#0B403D] border-2 border-[#F59E0B] rounded-[20px] px-4 py-1.5 flex items-center gap-3">
              <div className="min-w-0">
                <div className="disp text-[#99F6E4] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                <div className="disp font-extrabold text-2xl tracking-[0.14em] text-white leading-none mt-1" data-testid="room-code">{pub!.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F59E0B] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=gian-diep&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? `✅ ${d.copied}` : d.copyLink}</button>
            </div>

            <div className="lg:grid lg:grid-cols-[380px_1fr] lg:gap-4 mt-2">
              {/* Left hero card (laptop): spy art + sunburst + room + title */}
              <div className="hidden lg:flex flex-col relative overflow-hidden rounded-[28px] border-2 border-[#1E6F69] bg-[#021A19]">
                <Sunburst />
                <img src={SPY_ART} alt="" className="relative w-full flex-1 min-h-[200px] object-cover object-top" draggable={false} />
                <div className="relative p-5">
                  <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px]">{lang === 'vi' ? `PHÒNG ${pub!.roomCode}` : `ROOM ${pub!.roomCode}`}</p>
                  <h3 className="disp font-extrabold text-3xl text-white mt-1">{d.title}</h3>
                  <p className="font-bold text-[#99F6E4] text-sm mt-1 leading-snug">{d.subtitle}</p>
                </div>
              </div>
              <div className="space-y-2 min-w-0">
              <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="disp font-extrabold text-xl">{d.players}</h3>
                  <span className="font-bold text-[#99F6E4] text-sm">{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                </div>
                {/* Two columns on phone too (v58 H2): 8 players is 4 rows
                    instead of 8, so the lobby fits one phone screen. */}
                <div className="grid grid-cols-2 gap-1.5 my-1.5">
                  {pub!.players.map(p => (
                    <div key={p.id} className={`flex items-center gap-2 rounded-2xl px-2 py-0.5 border-2 ${p.id === joined.playerId ? 'bg-[#F59E0B]/15 border-[#F59E0B]' : 'bg-[#042F2E] border-[#1E6F69]'}`}>
                      <span className="relative flex-none">
                        <PlayerAvatar avatarId={p.avatar} size={28} fallback={<MouseAvatar seed={p.id} size={28} state={p.connected ? 'awake' : 'asleep'} />} />
                        {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white text-[10px] rounded-full px-1 shadow">🎙️</span>}
                      </span>
                      <span className="flex-1 min-w-0 font-extrabold truncate text-sm text-[#F0FDFA]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      {p.isBot && <span className="flex-none text-[11px] font-extrabold bg-[#F0FDFA] text-[#042F2E] rounded-full px-1.5 py-0.5">🤖 {d.botTag}</span>}
                      {p.isHost && <span title={d.host} className="flex-none text-[11px] font-extrabold bg-[#F59E0B] text-[#2B2016] rounded-full px-1.5 py-0.5">👑</span>}
                      {!p.connected && <span className="flex-none text-[#FCA5A5] text-[11px] font-bold">{d.offline}</span>}
                      {joined.isHost && p.id !== joined.playerId && (
                        <span role="button" title={p.isBot ? d.removeBot : d.kick}
                          onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                          className="flex-none text-[11px] bg-[#7F1D1D] text-[#FECACA] font-bold rounded-full px-1.5 py-0.5 cursor-pointer">✖<span className="hidden sm:inline"> {p.isBot ? d.removeBot : d.kick}</span></span>)}
                    </div>
                  ))}
                </div>
                {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                  <div className="mt-2">
                    <button className={`${BTN} bg-[#0F766E] text-white w-full`} disabled={botAdding} onClick={() => { setBotAdding(true); getNet().nightAction('addBot'); }}>🤖 {d.addBot}</button>
                  </div>
                )}
              </div>

              {/* Game settings — host only */}
              <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-3">
                <h3 className="disp font-extrabold text-xl">{d.rulesTitle}{!joined.isHost && <span className="text-sm font-bold text-[#99F6E4]"> ({d.hostOnlyShort})</span>}</h3>
                {/* Settings chips (design): minutes from config, 12
                    locations and 1 spy are engine-fixed — display them. */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <span className="bg-[#1E6F69] text-[#F0FDFA] font-extrabold text-xs rounded-full px-3 py-1.5">{d.timeChip(pub!.config.roundMinutes)}</span>
                  <span className="bg-[#1E6F69] text-[#F0FDFA] font-extrabold text-xs rounded-full px-3 py-1.5">{d.locChip(LOCATIONS.length)}</span>
                  <span className="bg-[#1E6F69] text-[#F0FDFA] font-extrabold text-xs rounded-full px-3 py-1.5">{d.spyChip}</span>
                </div>
                <div className="mt-2 space-y-2">
                  {/* The two pill groups sit side by side so the lobby
                   * still fits one phone screen (stacked they cost
                   * ~110px more). */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="font-extrabold leading-tight text-sm whitespace-nowrap">{d.ruleMinutes}</div>
                      <div className="flex gap-1.5 mt-1">
                        {[6, 8, 12].map(v => (
                          <button key={v} data-testid="pill-minutes" data-val={v} disabled={!joined.isHost}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { roundMinutes: v } }); }}
                            className={`flex-1 px-1 py-1.5 min-h-[40px] rounded-full border-2 font-extrabold text-sm push ${pub!.config.roundMinutes === v ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : 'bg-[#042F2E] border-[#1E6F69] text-[#F0FDFA]'}`}>{d.minutesUnit(v)}</button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="font-extrabold leading-tight text-sm whitespace-nowrap">{d.ruleRounds}</div>
                      <div className="flex gap-1.5 mt-1">
                        {[3, 5, 7].map(v => (
                          <button key={v} data-testid="pill-rounds" data-val={v} disabled={!joined.isHost}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { roundsTotal: v } }); }}
                            className={`flex-1 px-1 py-1.5 min-h-[40px] rounded-full border-2 font-extrabold text-sm push ${pub!.config.roundsTotal === v ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : 'bg-[#042F2E] border-[#1E6F69] text-[#F0FDFA]'}`}>{d.roundsUnit(v)}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-3 lg:flex-col">
                    {([
                      ['rolesOn', d.ruleRoles],
                      ['pointsOn', d.rulePoints],
                    ] as const).map(([key, label]) => (
                      <div key={key} className="flex items-center gap-2 flex-1 min-w-0">
                        <div className="flex-1 min-w-0">
                          <div className="font-extrabold leading-tight text-sm">{label}</div>
                        </div>
                        <button
                          data-testid={`toggle-${key}`}
                          disabled={!joined.isHost}
                          aria-pressed={pub!.config[key]}
                          onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { [key]: !pub!.config[key] } }); }}
                          className="flex-none min-w-[44px] min-h-[40px] px-1 flex items-center justify-center disabled:opacity-70">
                          <span className={`w-12 h-7 rounded-full border-2 border-[#021A19] relative transition-colors block ${pub!.config[key] ? 'bg-[#0F766E]' : 'bg-[#134E4A]'}`}>
                            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white border-2 border-[#021A19] transition-all ${pub!.config[key] ? 'left-6' : 'left-0.5'}`} />
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                {joined.isHost ? (
                  <>
                    <button className={`${BTN} btn-amber w-full mt-2`} disabled={connected < MIN_PLAYERS}
                      onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                    {connected < MIN_PLAYERS && <p className="text-center font-bold text-[#FCA5A5] text-xs mt-2">{d.need2}</p>}
                  </>
                ) : (
                  <p className="text-center font-bold text-[#99F6E4] mt-3">{d.waiting}</p>
                )}
              </div>
              </div>
            </div>
            {chatPreviewBar}
          </div>
        )}

        {phase === 'roleReveal' && pub && (
          <div className="max-w-md lg:max-w-4xl mx-auto lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
            {/* v58 M1: two-column on laptop — hero panel left, card right. */}
            <div className="text-center lg:text-left">
              <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px]">{d.revealTitle} · {d.roundOf(pub.round, pub.config.roundsTotal)}</p>
              <h2 className="disp font-extrabold text-2xl mt-1">{d.dealerStarts(playerName(pub.dealerId))}</h2>
              <p className="font-extrabold text-sm text-[#F59E0B] mt-1">⚠️ {d.revealSecretWarn}</p>
              <div className="hidden lg:block relative rounded-[28px] overflow-hidden border-2 border-[#1E6F69] bg-[#021A19] mt-4">
                <Sunburst />
                <img src={SPY_ART} alt="" className="relative w-full h-[260px] object-cover" draggable={false} />
              </div>
              <p className="hidden lg:block font-bold text-sm text-[#99F6E4] mt-3 leading-snug">{isSpy ? d.spyGuessTip : d.revealTip}</p>
            </div>
            <div>
            {isSpy ? (
              <>
                <div data-testid="spy-card" className="mt-4 rounded-[28px] border-4 border-white overflow-hidden anim-enter" style={{ background: '#0F766E' }}>
                  <div className="relative p-4 pb-0">
                    <div className="relative rounded-2xl overflow-hidden border-2 border-white/70 bg-[#0B403D]">
                      <Sunburst />
                      <img src={SPY_ART} alt="" className="relative w-full h-[220px] object-cover" draggable={false} />
                    </div>
                  </div>
                  <div className="p-5 text-center">
                    <p className="disp font-extrabold tracking-[0.22em] text-[11px] text-[#99F6E4]">BẠN LÀ · {d.roundOf(pub.round, pub.config.roundsTotal)}</p>
                    <div className="disp font-extrabold text-3xl text-white mt-1">{lang === 'vi' ? 'Gián điệp' : 'The Spy'}</div>
                    <p className="font-bold text-white text-sm leading-snug mt-2">{d.revealSpySub}</p>
                  </div>
                </div>
                <p className="lg:hidden font-bold text-sm text-[#99F6E4] mt-3 text-center leading-snug">{d.spyGuessTip}</p>
              </>
            ) : (
              <>
                <div className="mt-4 rounded-[28px] border-4 border-white overflow-hidden anim-enter" style={{ animation: 'cardFlip 0.5s ease', background: '#92400E' }}>
                  <div className="relative bg-[#F59E0B] p-4">
                    <Sunburst amber />
                    <div className="relative rounded-2xl overflow-hidden border-2 border-white/80">
                      {/* v58 H3: per-location art — cloche only for Nhà hàng. */}
                      <LocationArt idx={myLoc} size={110} className="w-full h-[190px] object-cover" />
                    </div>
                  </div>
                  <div className="p-5 text-center">
                    <p className="disp font-extrabold tracking-[0.22em] text-[11px] text-[#FDE68A]">{d.locationLabel} · {d.roundOf(pub.round, pub.config.roundsTotal)}</p>
                    <div className="disp font-extrabold text-3xl leading-tight text-white mt-1">{locName(myLoc)}</div>
                    {pub.config.rolesOn && myRole !== null && (
                      <div className="mt-3 inline-block bg-white/95 rounded-full px-4 py-1.5 font-extrabold text-sm text-[#2B2016]">{d.revealYourRole}: {roleName(myRole)}</div>
                    )}
                  </div>
                </div>
                <p className="lg:hidden font-bold text-sm text-[#99F6E4] mt-3 text-center leading-snug">{d.revealTip}</p>
              </>
            )}
            </div>
            <div className="lg:col-span-2">
            <button className={`${BTN} btn-amber w-full mt-4`} data-testid="reveal-ready" disabled={optReady || pub.revealReady.includes(joined?.playerId ?? '')} onClick={doReady}>
              {optReady || pub.revealReady.includes(joined?.playerId ?? '') ? `✅ ${d.voted}` : d.revealReady}
            </button>
            <p className="text-center font-bold text-[#99F6E4] text-sm mt-2">
              {d.revealWaiting(Math.max(0, connected - pub.revealReady.length))} · {d.revealTimeout} · <button onClick={openChat} className="underline font-extrabold text-[#5EEAD4]">💬 {d.chatTitle}</button>
            </p>
            {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'questioning' && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div className="min-w-0">
              {/* secret bar: my location + role, always visible.
                  v58 M3: press-and-hold to hide the card. */}
              <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-2xl px-3 py-1.5 mb-2 flex items-center gap-2">
                <span className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer select-none" title={d.holdToHide}
                  onPointerDown={() => setSecretHidden(true)}
                  onPointerUp={() => setSecretHidden(false)}
                  onPointerLeave={() => setSecretHidden(false)}
                  onPointerCancel={() => setSecretHidden(false)}
                  onContextMenu={e => e.preventDefault()}>
                  <span className="text-xl flex-none">{secretHidden ? '🙈' : isSpy ? '🕵️' : locIcon(myLoc)}</span>
                  {secretHidden ? (
                    <span className="font-extrabold text-[#99F6E4] text-sm leading-snug">{d.cardHidden}</span>
                  ) : isSpy ? (
                    <span className="font-extrabold text-[#F59E0B] text-sm leading-snug">{d.revealYouAreSpy} — {d.guessHint}</span>
                  ) : (
                    <span className="font-extrabold text-[#F0FDFA] text-sm leading-snug">{locName(myLoc)}{pub.config.rolesOn && myRole !== null ? ` · ${roleName(myRole)}` : ''}</span>
                  )}
                  {/* v58.1: short eye hint on phone so the location name
                      itself is not truncated ("Rạp chiế…"). */}
                  <span className="flex-none text-[#99F6E4] text-[11px] font-bold whitespace-nowrap sm:hidden">👁 {lang === 'vi' ? 'Ẩn' : 'Hide'}</span>
                  <span className="flex-none text-[#99F6E4] text-[11px] font-bold whitespace-nowrap hidden sm:inline">👁 {d.holdToHide}</span>
                </span>
                <button onClick={openChat} aria-label={d.chatTitle} className="flex-none w-8 h-8 rounded-full bg-[#0F766E] text-base flex items-center justify-center push">💬</button>
                <span className="font-bold text-[#99F6E4] text-xs whitespace-nowrap">{d.roundOf(pub.round, pub.config.roundsTotal)}</span>
              </div>
              {/* header: round clock */}
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="disp font-extrabold text-xl leading-none">
                  {pub.finalPhase ? d.finalTitle : myAskTurn ? d.askYourTurn : d.askTurn(playerName(pub.currentAskerId))}
                </h2>
                {pub.accusation ? <PausedPill msLeft={pub.roundRemainingMs} /> : pub.roundEndsAt ? <TimerPill endsAt={pub.roundEndsAt} /> : null}
                {!pub.finalPhase && !pub.accusation && pub.askEndsAt ? <TimerPill endsAt={pub.askEndsAt} icon="❓" /> : null}
                {pub.finalPickEndsAt && <TimerPill endsAt={pub.finalPickEndsAt} />}
              </div>
              <p className="font-bold text-[#99F6E4] text-xs mt-1">
                {pub.finalPhase ? d.finalSub : d.roundTimerSub}
                {myAskTurn ? ` · ${d.askAuto}` : ''}
              </p>

              {/* last ask — who asked whom, and the typed question if any */}
              {(() => {
                const lastAsk = [...pub.feed].reverse().find(e => e.kind === 'ask');
                if (!lastAsk) return null;
                const nm = (id?: string | null) => (id === joined?.playerId ? d.you : playerName(id));
                const asker = pub.players.find(p => p.id === lastAsk.actorId);
                const target = pub.players.find(p => p.id === lastAsk.targetId);
                return (
                  <div className="mt-1.5 bg-[#0B403D] border-2 border-[#1E6F69] rounded-2xl px-3 py-1.5 flex items-center gap-2">
                    <PlayerAvatar avatarId={asker?.avatar} size={28} fallback={<MouseAvatar seed={lastAsk.actorId} size={28} state="awake" />} />
                    <span className="font-extrabold text-sm text-[#F0FDFA]">→</span>
                    <PlayerAvatar avatarId={target?.avatar} size={28} fallback={<MouseAvatar seed={lastAsk.targetId ?? ''} size={28} state="awake" />} />
                    <span className="font-bold text-sm text-[#F0FDFA] leading-snug">{d.feedAsk(nm(lastAsk.actorId), nm(lastAsk.targetId))}{lastAsk.text ? <span className="text-[#99F6E4]">: “{lastAsk.text}”</span> : ''}</span>
                  </div>
                );
              })()}

              {/* typed question (optional): type first, then tap a player */}
              {myAskTurn && (
                <input value={askText} maxLength={140} onChange={e => setAskText(e.target.value)}
                  placeholder={d.askQuestionPh} className="inp spy-inp w-full px-4 py-2 font-bold mt-1.5" style={DARK_INPUT} />
              )}

              {/* final-phase rotation */}
              {pub.finalPhase && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {pub.finalOrder.map((id, i) => (
                    <span key={id} className={`font-extrabold text-xs rounded-full px-2.5 py-1.5 border-2 ${i === pub.finalIdx ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : i < pub.finalIdx ? 'bg-[#134E4A] border-[#134E4A] text-[#99F6E4] line-through' : 'bg-[#0B403D] border-[#1E6F69] text-[#F0FDFA]'}`}>
                      {i + 1}. {playerName(id)}{i === pub.finalIdx ? ' ←' : ''}
                    </span>
                  ))}
                </div>
              )}
              {finalMyTurn && (
                <p className="font-extrabold text-[#FCA5A5] text-sm mt-2">{d.finalYourTurn}</p>
              )}

              {/* player table — tap to ask / accuse. Compact tiles (M9):
                  8 players is two rows on a phone, so avatars shrink and
                  the points line only shows from sm up. */}
              <div className="grid grid-cols-4 lg:flex gap-2 mt-2">
                {pub.players.map(p => {
                  const isAsker = pub.currentAskerId === p.id && !pub.finalPhase;
                  const isTarget = !pub.finalPhase && lastAskedId !== null && lastAskedId === p.id && !isAsker;
                  const isMe = p.id === joined?.playerId;
                  const tapped = optAsk === p.id;
                  const clickable = (myAskTurn && p.id !== joined?.playerId) || ((accuseMode || finalMyTurn) && p.id !== joined?.playerId);
                  return (
                    <button key={p.id} data-testid="ask-player" data-player-id={p.id} disabled={!clickable}
                      onClick={() => onPlayerTap(p)}
                      className={`rounded-2xl p-1.5 text-center border-2 push lg:flex-1 ${isTarget ? 'bg-[#92400E] border-[#F59E0B]' : isAsker ? 'bg-[#0B403D] border-[#5EEAD4]' : isMe ? 'bg-[#F59E0B]/15 border-[#F59E0B]' : 'bg-[#0B403D] border-[#1E6F69]'} ${tapped ? 'ring-4 ring-[#5EEAD4]' : clickable ? 'ring-2 ring-[#5EEAD4]/60' : ''} ${!p.connected ? 'opacity-60' : ''}`}>
                      <span className="mx-auto block w-fit relative">
                        <PlayerAvatar avatarId={p.avatar} size={40} fallback={<MouseAvatar seed={p.id} size={40} state={p.connected ? 'awake' : 'asleep'} />} />
                        {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white text-[10px] rounded-full px-1 shadow">🎙️</span>}
                      </span>
                      <span className="block font-bold truncate text-xs mt-0.5 text-[#F0FDFA]">{p.name}{isMe ? ` (${d.you})` : ''}</span>
                      {isAsker && <span className="block text-[#5EEAD4] text-[11px] font-extrabold">{d.askingLabel}</span>}
                      {isTarget && <span className="block text-[#F59E0B] text-[11px] font-extrabold">{d.askedLabel}</span>}
                      {pub.accusedOnce.includes(p.id) && <span className="block text-[#99F6E4] text-[11px] font-bold">⚠️ {lang === 'vi' ? 'đã tố cáo' : 'accused'}</span>}
                      {pub.config.pointsOn && <span className="hidden sm:block font-bold text-xs text-[#99F6E4]">{p.score} {d.points}</span>}
                    </button>
                  );
                })}
              </div>
              {askError && <p className="font-extrabold text-[#FCA5A5] text-sm mt-2">{askError}</p>}
              {/* No askHint / finalPickHint lines any more: clickable tiles
                  carry a teal ring, and the "Bỏ qua" button is visible. */}

              {/* action row — design: locals get one full-width RED
                  accuse button; the spy gets accuse OUTLINED + guess AMBER */}
              <div className="flex gap-2 mt-2">
                {!pub.finalPhase && !isSpy && (
                  <button className={`${BTN} bg-[#DC2626] text-white w-full`} data-testid="accuse-btn" disabled={!canAccuse || !!pub.accusation || !!pub.finalVote}
                    onClick={() => setAccuseMode(m => !m)}>
                    {canAccuse ? `⚠️ ${d.accuseBtnFull}` : `⚠️ ${d.accuseBtnFull} · ${d.accusedOut}`}
                  </button>
                )}
                {!pub.finalPhase && isSpy && (
                  <>
                    <button className={`${BTN_OUTLINE} flex-1`} data-testid="accuse-btn" disabled={!canAccuse || !!pub.accusation || !!pub.finalVote}
                      onClick={() => setAccuseMode(m => !m)}>
                      {canAccuse ? `⚠️ ${d.accuseBtn}` : `⚠️ ${d.accuseBtn} · ${d.accusedOut}`}
                    </button>
                    <button className={`${BTN} btn-amber flex-1`} data-testid="guess-btn" disabled={!priv?.canGuess}
                      onClick={() => setShowGuess(true)}>
                      🕵️ {d.guessBtn}
                    </button>
                  </>
                )}
                {finalMyTurn && (
                  <button className={`${BTN_OUTLINE} flex-1`} data-testid="final-pass" onClick={() => doFinalPick(null)}>
                    {d.finalPass}
                  </button>
                )}
                {pub.finalPhase && isSpy && (
                  <button className={`${BTN} btn-amber flex-1`} data-testid="guess-btn" disabled={!priv?.canGuess}
                    onClick={() => setShowGuess(true)}>
                    🕵️ {d.guessBtn}
                  </button>
                )}
              </div>
              {accuseMode && (
                <p className="font-bold text-[#99F6E4] text-sm mt-2">{d.accuseHint}</p>
              )}

              {/* location notes grid (design v48): locals cross out,
                  the spy taps to pick the guess. Four columns even on
                  phone (M9): 12 tiles in 3 rows instead of 4. */}
              {!pub.finalPhase && (
                <div className="mt-2">
                  <p className="disp font-extrabold text-xs tracking-wide text-[#99F6E4]">{isSpy ? d.locationsSpyHint : d.locationsTitle}</p>
                  <div className="grid grid-cols-4 gap-1.5 mt-1.5">
                    {LOCATIONS.map((l, i) => {
                      const isCrossed = crossed.includes(i);
                      const isPicked = isSpy && guessPick === i;
                      return (
                        <button key={i} data-testid={isSpy ? 'spy-loc-pick' : 'loc-note'}
                          onClick={() => {
                            if (isSpy) setGuessPick(isPicked ? null : i);
                            else setCrossed(c => isCrossed ? c.filter(x => x !== i) : [...c, i]);
                          }}
                          className={`relative rounded-xl border-2 px-1.5 py-1.5 font-extrabold text-xs leading-tight push overflow-hidden ${isPicked ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : isCrossed ? 'bg-[#042F2E] border-[#1E6F69] text-[#99F6E4]/50' : 'bg-[#0B403D] border-[#1E6F69] text-[#F0FDFA]'}`}>
                          <span className="flex flex-col items-center gap-1">
                            <LocIcon idx={i} size={20} dark={isPicked} />
                            <span>{SHORT_LOC[i]?.[lang] ?? l.name[lang]}</span>
                          </span>
                          {isCrossed && <span aria-hidden className="pointer-events-none absolute left-[-10%] top-1/2 h-[3px] w-[120%] -translate-y-1/2 -rotate-[16deg] rounded bg-[#DC2626]" />}
                        </button>
                      );
                    })}
                  </div>
                  {/* No guessPickFirst line: the picked tile is amber and
                      the Guess button sits right below the grid. */}
                </div>
              )}

              {chatPreviewBar}
            </div>
            {feedAside}
          </div>
        )}

        {phase === 'roundEnd' && pub && pub.roundResult && (
          <div className="lg:grid lg:grid-cols-[340px_1fr] lg:gap-6 lg:items-start max-w-3xl lg:max-w-none mx-auto">
            <div className="relative rounded-[28px] border-4 border-white overflow-hidden bg-[#021A19]">
              <Sunburst />
              <img src={SPY_ART} alt="" className="relative w-full h-[104px] lg:h-[300px] object-cover" draggable={false} />
              <div className="relative p-2 lg:p-5 text-center bg-[#0F766E]">
                <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px]">{d.roundEndTitle} · {d.roundOf(pub.round, pub.config.roundsTotal)}</p>
                <h2 className="disp font-extrabold text-2xl lg:text-3xl mt-1 text-white">{pub.roundResult.reason === 'spy-caught' ? d.caughtHeadline : pub.roundResult.winner === 'spy' ? d.spyWon : d.localsWon}</h2>
                <p className="font-bold text-[#CCFBF1] mt-1 text-sm">{d.spyWas(playerName(pub.roundResult.spyId))}. {d.locationWas(locName(pub.roundResult.locationIdx))}.</p>
                {/* v58 [D]: the reason + who accused, so a correct
                    accusation visibly reads +2 for the accuser. Scoring
                    is unchanged (engine: accuser +2, other locals +1). */}
                {(() => {
                  const rr = pub.roundResult!;
                  const accuser = playerName(rr.accuserId);
                  const spy = playerName(rr.spyId);
                  const line = rr.reason === 'spy-caught' ? d.reasonLineCaught(accuser, spy)
                    : rr.reason === 'innocent-convicted' ? d.reasonLineInnocent(accuser)
                    : rr.reason === 'spy-guess-right' ? d.reasonLineGuessRight
                    : rr.reason === 'spy-guess-wrong' ? d.reasonLineGuessWrong
                    : d.reasonLineTimeout;
                  return (
                    <>
                      <p className="font-extrabold text-[#F59E0B] mt-1 leading-snug">{line}</p>
                      {rr.reason === 'spy-caught' && <p className="font-bold text-[#CCFBF1] text-sm">{d.reasonLineCaughtSub}</p>}
                    </>
                  );
                })()}
              </div>
            </div>
            <div className="mt-3 lg:mt-0">
              <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[20px] p-2 flex items-center gap-3">
                <LocationArt idx={pub.roundResult.locationIdx} size={34} className="w-[52px] h-[40px] rounded-xl border-2 border-[#1E6F69] flex-none" />
                <div className="min-w-0">
                  <div className="disp font-extrabold text-[11px] tracking-[0.18em] text-[#99F6E4]">{d.locationLabel}</div>
                  <div className="disp font-extrabold text-lg text-[#F0FDFA] leading-tight truncate">{locName(pub.roundResult.locationIdx)}</div>
                </div>
              </div>
              {/* Round-end rows (v58 fix): NO truncate anywhere. Points
                  move up onto the name line so the role line gets the
                  full text-column width and wraps to 2 lines instead of
                  cutting the role / accuser tag. The red spy pill is
                  gone — the role line already says "Gián điệp", and the
                  pill was squeezing the name. */}
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {pub.players.map(p => {
                  const pts = pub.roundResult!.points[p.id] ?? 0;
                  const isSpyRow = p.id === pub.roundResult!.spyId;
                  const roleIdx = pub.roundResult!.roles?.[p.id];
                  const rrRole = roleIdx !== undefined && roleIdx !== null ? (LOCATIONS[pub.roundResult!.locationIdx]?.roles[roleIdx]?.[lang] ?? '') : '';
                  const isAccuser = p.id === pub.roundResult!.accuserId && (pub.roundResult!.reason === 'spy-caught' || pub.roundResult!.reason === 'innocent-convicted');
                  return (
                    <div key={p.id} className={`flex items-start gap-1.5 rounded-2xl px-2 py-1.5 border-2 ${isSpyRow ? 'bg-[#F59E0B]/15 border-[#F59E0B]' : 'bg-[#0B403D] border-[#1E6F69]'}`}>
                      <span className="flex-none mt-0.5">
                        <PlayerAvatar avatarId={p.avatar} size={28} fallback={<MouseAvatar seed={p.id} size={28} state="awake" />} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-1">
                          <div className="flex-1 min-w-0 font-extrabold text-[13px] leading-tight text-[#F0FDFA] break-words">{p.name}{p.id === joined?.playerId ? ` (${d.you})` : ''}</div>
                          <span className="disp font-extrabold text-sm text-[#F59E0B] flex-none whitespace-nowrap">{pub.config.pointsOn ? (pts > 0 ? d.pointsEarned(pts) : '—') : `${p.roundWins} ${d.wins}`}</span>
                        </div>
                        <div className="font-bold text-[11px] leading-[1.3] text-[#99F6E4] break-words">{isSpyRow ? d.spyBadge : rrRole}{isAccuser ? ` · ${d.accuserTag}` : ''}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="font-bold text-[#99F6E4] text-sm mt-2 text-center lg:text-left">{d.nextDealer(playerName(pub.dealerId))}</p>
              <div className="flex gap-2 mt-2">
                {joined.isHost ? (
                  <>
                    <button className={`${BTN} btn-amber flex-1`} data-testid="next-round" onClick={() => getNet().nightAction('nextRound')}>
                      {pub.round >= pub.config.roundsTotal ? d.viewResults : d.playAgain}
                    </button>
                    <button className={`${BTN_OUTLINE} flex-1`} onClick={() => getNet().nightAction('playAgain')}>
                      {d.backLobby}
                    </button>
                  </>
                ) : (
                  <button className={`${BTN_OUTLINE} flex-1`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>
                    🚪 {d.leave}
                  </button>
                )}
                <button className={`${BTN_OUTLINE} flex-none px-3`} onClick={openChat} aria-label={d.chatTitle}>💬</button>
              </div>
              {!joined.isHost && <p className="text-center font-bold text-[#99F6E4] mt-3">{d.waiting}</p>}
            </div>
            {chatPreviewBar}
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="max-w-md lg:max-w-lg mx-auto text-center">
            {sessionWinner && sessionWinner.id === joined?.playerId && <Confetti />}
            <div className="relative rounded-[28px] border-2 border-[#1E6F69] overflow-hidden bg-[#021A19] mt-2">
              <Sunburst />
              <img src={SPY_ART} alt="" className="relative w-full h-[150px] lg:h-[170px] object-cover" draggable={false} />
            </div>
            <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px] mt-3">{d.results}</p>
            <h2 className="disp font-extrabold text-3xl mt-1">{d.sessionOver}</h2>
            <p className="font-bold text-[#99F6E4] mt-1">
              {sessionWinner ? (rankings.filter(r => (pub.config.pointsOn ? r.score : r.roundWins) === (pub.config.pointsOn ? sessionWinner.score : sessionWinner.roundWins)).length > 1 ? d.sessionTie : d.sessionSpyWins(sessionWinner.name)) : ''}
            </p>
            <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[28px] p-4 mt-3 text-left">
              <div className="disp font-extrabold text-lg mb-2">{pub.config.pointsOn ? d.totalPoints : d.roundsWon}</div>
              <div className="space-y-1">
                {rankings.map((p, i) => (
                  <div key={p.id} className={`flex items-center justify-between font-bold ${i === 0 ? 'text-lg' : 'text-sm'}`}>
                    <span>{i === 0 ? '🥇 ' : i === 1 ? '🥈 ' : i === 2 ? '🥉 ' : `${i + 1}. `}{p.name}{p.id === joined?.playerId ? ` (${d.you})` : ''}</span>
                    <span>{pub.config.pointsOn ? `${p.score} ${d.points}` : `${p.roundWins} ${d.wins}`}</span>
                  </div>
                ))}
              </div>
              {(myRecord.w + myRecord.l) > 0 && <p className="font-bold text-[#99F6E4] text-sm mt-3">📊 {d.recordTitle}: {d.recordLine(myRecord.w, myRecord.l)}</p>}
            </div>
            <div className="flex gap-2 mt-3">
              <button className={`${BTN} btn-amber flex-1`} data-testid="play-again" disabled={!joined.isHost} onClick={() => getNet().nightAction('playAgain')}>
                🔄 {d.playAgain}
              </button>
              <button className={`${BTN_OUTLINE} flex-1`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>
                🚪 {d.leave}
              </button>
            </div>
            <div className="flex items-center justify-center gap-4 mt-2">
              <button className="disp font-extrabold text-[#F59E0B] text-sm" onClick={doShare}>{shareCopied ? `✅ ${d.copied}` : `📣 ${d.shareResults}`}</button>
              <button className="disp font-extrabold text-[#5EEAD4] text-sm" onClick={openChat}>💬 {d.chatTitle}</button>
            </div>
            {chatPreviewBar}
          </div>
        )}
      </div>

      {/* accusation vote — FULL SCREEN on dark teal (design):
          player rows + two bottom buttons. Vote counts stay secret:
          no per-player counts, only the "need N more votes" line. */}
      {voteOpen && phase === 'questioning' && (
        <div className="fixed inset-0 bg-[#042F2E] z-50 overflow-y-auto">
          <div className="max-w-md lg:max-w-4xl mx-auto px-4 py-3 min-h-dvh flex flex-col lg:grid lg:grid-cols-[320px_1fr] lg:gap-6 anim-enter">
            {/* v58 M2: two-column on laptop — spy hero art left, vote panel right. */}
            <div className="hidden lg:flex flex-col relative rounded-[28px] overflow-hidden border-2 border-[#1E6F69] bg-[#021A19]">
              <Sunburst />
              <img src={SPY_ART} alt="" className="relative w-full flex-1 min-h-[220px] object-cover object-top" draggable={false} />
              <div className="relative p-5">
                <h3 className="disp font-extrabold text-2xl text-white">{lang === 'vi' ? 'Bỏ phiếu' : 'Vote'}</h3>
                <p className="font-bold text-[#99F6E4] text-sm mt-1">{d.accuseTitle(playerName(pub!.accusation?.accuserId), playerName(voteOpen.suspectId))}</p>
                <p className="font-bold text-[#99F6E4] text-sm mt-1">{d.voteUnanimous}</p>
              </div>
            </div>
            <div className="flex flex-col min-h-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="disp font-extrabold text-2xl text-[#F0FDFA]">{lang === 'vi' ? 'Bỏ phiếu' : 'Vote'}</h3>
                <p className="font-bold text-[#99F6E4] text-sm">{d.accuseTitle(playerName(pub!.accusation?.accuserId), playerName(voteOpen.suspectId))}</p>
              </div>
              <TimerPill endsAt={voteOpen.endsAt} />
            </div>
            {(() => {
              const voters = pub!.players.filter(p => p.connected && p.id !== voteOpen.suspectId);
              const noCount = voteOpen.no ?? 0;
              // A NO vote is counted too (M3): with any NO the conviction
              // is already impossible, so the line must say that instead
              // of still claiming more YES votes are needed.
              const needed = Math.max(0, voters.length - (voteOpen.yes ?? 0) - noCount);
              return (
                <>
                  <div className="mt-2 bg-[#0B403D] border-2 border-[#F59E0B] rounded-2xl px-3 py-2 font-bold text-sm text-[#99F6E4]">
                    {noCount > 0 ? d.voteBlocked(noCount) : (<>{d.voteUnanimous} {playerName(voteOpen.suspectId)} {d.voteSuspect}, {d.needMoreVotes(needed)}.</>)}
                  </div>
                  <div className="mt-2 space-y-1 flex-1">
                    {pub!.players.filter(p => p.id === voteOpen.suspectId).map(p => (
                      <div key={p.id} className="flex items-center gap-2 rounded-2xl px-3 py-1 bg-[#92400E] border-2 border-[#F59E0B]">
                        <PlayerAvatar avatarId={p.avatar} size={28} fallback={<MouseAvatar seed={p.id} size={28} state="awake" />} />
                        <span className="font-extrabold text-sm flex-1 text-white">{p.name}</span>
                        <span className="font-bold text-xs text-white">⚠️ {d.voteSuspect}</span>
                      </div>
                    ))}
                    {voters.map(p => {
                      const hasVoted = voteOpen.voted.includes(p.id);
                      const isMe = p.id === joined?.playerId;
                      return (
                        <div key={p.id} className="flex items-center gap-2 rounded-2xl px-3 py-1 bg-[#0B403D] border-2 border-[#1E6F69]">
                          <PlayerAvatar avatarId={p.avatar} size={28} fallback={<MouseAvatar seed={p.id} size={28} state="awake" />} />
                          <span className="font-extrabold text-sm flex-1 text-[#F0FDFA]">{p.name}{isMe ? ` (${d.you})` : ''}{pub!.accusation?.accuserId === p.id ? ` · ${d.accuserTag}` : ''}</span>
                          {isMe && myVote !== null ? (
                            <span className={`font-extrabold text-xs ${myVote ? 'text-[#5EEAD4]' : 'text-[#FCA5A5]'}`}>{myVote ? `✅ ${d.voteYes}` : `❌ ${d.voteNo}`}</span>
                          ) : hasVoted ? (
                            <span className="font-extrabold text-xs text-[#5EEAD4]">✓ {d.hasVoted}</span>
                          ) : (
                            <span className="font-bold text-xs text-[#99F6E4]">… {d.waitingVote}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
            <p className="font-bold text-[#99F6E4] text-xs mt-2">{d.voteTimeout}</p>
            {voteOpen.suspectId === joined?.playerId ? (
              <p className="text-center font-extrabold text-[#FCA5A5] mt-4">{lang === 'vi' ? 'Bạn đang bị tố cáo — chờ cả bàn bỏ phiếu.' : 'You are being accused — wait for the vote.'}</p>
            ) : myVote !== null ? (
              <p className="text-center font-extrabold text-[#5EEAD4] mt-4">✅ {d.voted} — {myVote ? d.voteYes : d.voteNo}</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 mt-3">
                <button className={`${BTN} btn-amber`} data-testid="vote-yes" onClick={() => doVote(true)}>✅ {d.voteYes}</button>
                <button className={`${BTN_OUTLINE}`} data-testid="vote-no" onClick={() => doVote(false)}>❌ {d.voteNo}</button>
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* accuse confirm bar */}
      {accuseConfirm && phase === 'questioning' && (
        <div className="fixed inset-x-0 bottom-0 z-50 pointer-events-none">
          <div className={`${CARD} rounded-t-[28px] p-4 max-w-md mx-auto pointer-events-auto`}>
            <p className="text-center font-extrabold text-lg">
              {d.accuseTitle(playerName(joined?.playerId), playerName(accuseConfirm))}
            </p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button className={`${BTN} btn-amber`} data-testid="accuse-confirm" onClick={() => pub!.finalPhase ? doFinalPick(accuseConfirm) : doAccuse(accuseConfirm)}>
                ⚠️ {d.accuseBtn}
              </button>
              <button className={`${BTN_OUTLINE}`} onClick={() => setAccuseConfirm(null)}>{lang === 'vi' ? 'Huỷ' : 'Cancel'}</button>
            </div>
          </div>
        </div>
      )}

      {/* spy guess sheet */}
      {showGuess && phase === 'questioning' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowGuess(false)}>
          <div className={`${CARD} rounded-[28px] p-5 w-full max-w-md max-h-[85vh] overflow-auto anim-enter`} onClick={e => e.stopPropagation()}>
            <h3 className="disp font-extrabold text-2xl text-center">{d.guessTitle}</h3>
            <p className="font-bold text-[#99F6E4] text-sm text-center mt-1">{d.guessSub}</p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {LOCATIONS.map((l, i) => (
                <button key={i} data-testid="guess-pick" data-loc={i} onClick={() => setGuessPick(i)}
                  className={`rounded-2xl px-3 py-2.5 font-extrabold text-left border-2 push flex items-center gap-2 ${guessPick === i ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : 'bg-[#042F2E] border-[#1E6F69] text-[#F0FDFA]'}`}>
                  <LocIcon idx={i} size={22} dark={guessPick === i} /> {l.name[lang]}
                </button>
              ))}
            </div>
            <button className={`${BTN} btn-amber w-full mt-4`} data-testid="guess-confirm" disabled={guessPick === null} onClick={doGuess}>
              🕵️ {d.guessBtn2}
            </button>
          </div>
        </div>
      )}

      {chatSheet && pub && (
        <ChatSheet open={chatSheet} d={d} chat={pub.chat} myId={joined?.playerId ?? ''} onChat={onChat} onClose={() => setChatSheet(false)} reactions={SPY_REACTIONS} />
      )}
      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
    </div>
  );
}
