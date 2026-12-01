import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { TurnDot } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS, MISSION_COUNT, TEAM_SIZES, teamSizeFor, failsNeeded } from '../../../../games/the-resistance/logic';
import type { FeedEntry } from '../../../../games/the-resistance/logic';

const SESSION_KEY = 'ct_guest_session:the-resistance';
const RES_REACTIONS = ['🤝', '🤔', '🚫', '✊', '👍', '💥', '🎉'];

/* ---------- The Resistance dark-navy theme.
 *  Page #0E1A2E (radial from #1E3A5F), panels #1B2A45 with a steel
 *  border #33415E, cream headings #FFFDF6, muted #A8B8D0, gold
 *  #F5B02E for primary actions. Resistance blue #2E7CD6, Spy red
 *  #C23B32 — one colour means one thing everywhere. ---------- */
const PAGE_BG = 'bg-[#0E1A2E]';
const PANEL = 'bg-[#1B2A45] border-[3px] border-[#33415E] rounded-[24px] shadow-[0_5px_0_#081120]';
const PANEL_SM = 'bg-[#1B2A45] border-[3px] border-[#33415E] rounded-[20px]';
const TXT = 'text-[#FFFDF6]';
const TXT_MUTED = 'text-[#A8B8D0]';
const TXT_FAINT = 'text-[#6B7C99]';
const INP_DARK = 'bg-[#0E1A2E] border-[3px] border-[#33415E] rounded-2xl text-[#FFFDF6] placeholder:text-[#6B7C99] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';

function IcoCrown({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" fill="#F5B02E" stroke="#2B2016" strokeWidth="1.5" strokeLinejoin="round" />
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
function IcoCheck({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M4 12.5 9.5 18 20 6.5" />
    </svg>
  );
}
function IcoCross({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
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
function IcoMask({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M3 8 Q12 2 21 8 L20 14 Q17 17 12 17 Q7 17 4 14 Z" />
      <circle cx="8.5" cy="10.5" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="10.5" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second.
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
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  const urgent = secs > 0 && secs <= 5;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#23233F] border-2 text-[#F5B02E] ${urgent ? 'border-[#C23B32] !text-[#F87171]' : 'border-[#3D3D63]'}`}><IcoClock size={15} /> {label}</span>;
}

/** Laptop hero: the 5 mission slots + a Success/Fail card pair. */
function HeroMissions({ d }: { d: any }) {
  return (
    <div className="flex flex-col items-center mt-3 lg:mt-5">
      <div className="flex gap-2">
        {[0, 1, 2, 3, 4].map(i => (
          <span key={i} className="w-10 h-10 lg:w-16 lg:h-16 rounded-2xl border-[3px] border-[#33415E] bg-[#1B2A45] flex flex-col items-center justify-center">
            <span className="disp font-extrabold text-[#FFFDF6] text-base lg:text-xl leading-none">{i + 1}</span>
            <span className="font-bold text-[#A8B8D0] text-[10px] leading-none mt-0.5">2–5</span>
          </span>
        ))}
      </div>
      <div className="flex gap-3 mt-3 lg:mt-4">
        <span className="w-[64px] h-[90px] lg:w-[74px] lg:h-[104px] rounded-xl border-[3px] border-[#2B2016] bg-[#2E7CD6] flex flex-col items-center justify-center rotate-[-6deg]">
          <IcoCheck size={26} className="text-white" />
          <span className="disp font-extrabold text-white text-[11px] mt-1 text-center leading-tight px-1">{d.successCard}</span>
        </span>
        <span className="w-[64px] h-[90px] lg:w-[74px] lg:h-[104px] rounded-xl border-[3px] border-[#2B2016] bg-[#C23B32] flex flex-col items-center justify-center rotate-[6deg]">
          <IcoCross size={26} className="text-white" />
          <span className="disp font-extrabold text-white text-[11px] mt-1 text-center leading-tight px-1">{d.failCard}</span>
        </span>
      </div>
    </div>
  );
}

function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${PANEL} max-w-lg w-full max-h-[85dvh] flex flex-col overflow-hidden p-0 ${TXT}`} onClick={e => e.stopPropagation()}>
        <div className="flex-none px-4 sm:px-5 pt-4 sm:pt-5">
          <h2 className="text-2xl font-extrabold">{d.how}</h2>
          <p className={`font-bold text-sm ${TXT_MUTED} mt-0.5`}>{d.helpSub}</p>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          <ol className={`space-y-2 text-left text-[15px] leading-snug font-bold ${TXT_MUTED}`}>
            {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
          </ol>
          <div className="disp font-extrabold text-lg mt-5">{d.missionsTitle}</div>
          <div className="flex flex-col gap-1.5 mt-3">
            {Object.keys(TEAM_SIZES).map(n => (
              <div key={n} className="flex items-center gap-2 rounded-2xl border-2 border-[#33415E] bg-[#0E1A2E] px-3 py-2">
                <span className="font-extrabold text-sm w-16 flex-none">{n} {d.players.toLowerCase?.() ?? 'người'}</span>
                <span className="flex gap-1.5 flex-1">
                  {TEAM_SIZES[Number(n)].map((sz, i) => (
                    <span key={i} className="flex-1 text-center rounded-lg bg-[#1B2A45] border border-[#33415E] font-extrabold text-sm py-1">{sz}</span>
                  ))}
                </span>
              </div>
            ))}
          </div>
          <p className={`font-bold text-sm ${TXT_MUTED} mt-3`}>{d.missionNeedsTwoFails}.</p>
        </div>
        <div className="flex-none px-4 sm:px-5 pb-4 sm:pb-5 pt-2">
          <button className={`${BTN} btn-amber w-full`} onClick={onClose}>OK</button>
        </div>
      </div>
    </div>
  );
}

export default function ResistanceApp() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const d = t(lang);
  const [name, setName] = useState(() => sessionStorage.getItem('ct_name') || '');
  const [roomCodeInput, setRoomCodeInput] = useState(() => new URLSearchParams(location.search).get('room') || '');
  const [forceCreate, setForceCreate] = useState(false);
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
  const [chatSheet, setChatSheet] = useState(false);
  // Team proposal picker (leader only).
  const [teamPick, setTeamPick] = useState<string[]>([]);
  const [linkCopied, setLinkCopied] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  useEffect(() => { setTeamPick([]); }, [pub?.phase, pub?.missionIndex, pub?.stage]);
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
  const toggleGuard = useRef(0);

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
          if (m === 'NET_LOST') { setConnLost(true); return; }
          if (m === 'NET_OK') { setConnLost(false); return; }
          if (m === 'STATUS_MIGRATING') { setMigrating(true); return; }
          if (m === 'STATUS_CREATING') setStatus(d.statusCreating);
          else if (m.startsWith('STATUS_CONNECTING:')) setStatus(d.statusConnecting(m.slice('STATUS_CONNECTING:'.length)));
          else setStatus(m);
        },
        onPromoted: () => { setJoined(j => (j ? { ...j, isHost: true } : j)); },
      }, 'the-resistance');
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

  const prevPub = useRef<{ phase?: string } | null>(null);
  useEffect(() => {
    if (!pub || !joined) return;
    if (pub.phase === 'results' && prevPub.current?.phase !== 'results' && !recordedSession.current) {
      recordedSession.current = true;
      const iWon = (pub.winner === 'resistance' && priv?.myRole === 'resistance')
        || (pub.winner === 'spies' && priv?.myRole === 'spy');
      sfx(iWon ? 'win' : 'lose', muted);
    }
    if (pub.phase === 'lobby') recordedSession.current = false;
    prevPub.current = { phase: pub.phase };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // A soft chime when a phase that needs me starts.
  const prevStage = useRef<string | null>(null);
  useEffect(() => {
    if (!pub || pub.phase !== 'playing') return;
    const key = `${pub.stage}:${pub.missionIndex}:${pub.leaderId === joined?.playerId}:${(pub.proposedTeam ?? []).includes(joined?.playerId ?? '')}`;
    if (prevStage.current !== null && prevStage.current !== key) sfx('pop', muted);
    prevStage.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.stage, pub?.missionIndex, pub?.leaderId, pub?.proposedTeam]);

  useEffect(() => { setChatSheet(false); }, [phase]);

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
      }, 'the-resistance', getNet().getBrokerUrl?.());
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

  /* ---------- derived game state ---------- */
  const tone = 'navy' as const;
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const isLeader = pub?.phase === 'playing' && pub.leaderId === joined?.playerId;
  const teamSize = pub ? teamSizeFor(pub.players.length, pub.missionIndex) : 0;
  const myRole = priv?.myRole ?? null;
  const inTeam = !!pub?.proposedTeam?.includes(joined?.playerId ?? '');
  const iVoted = !!pub?.votedIds?.includes(joined?.playerId ?? '');
  const iPlayed = !!pub?.missionPlayedIds?.includes(joined?.playerId ?? '');
  const myVoteStage = pub?.phase === 'playing' && pub.stage === 'vote';
  const myMissionStage = pub?.phase === 'playing' && pub.stage === 'mission' && inTeam && !iPlayed;
  const needsTwoFails = pub ? failsNeeded(pub.players.length, pub.missionIndex) === 2 : false;
  const resWins = pub?.missions.filter(m => m.result === 'success').length ?? 0;
  const spyWins = pub?.missions.filter(m => m.result === 'fail').length ?? 0;
  const currentRecord = pub?.missions[pub.missionIndex];
  const lastVoteRecord = currentRecord && Object.keys(currentRecord.votes).length > 0 ? currentRecord : null;

  const feedText = (e: FeedEntry | null | undefined): string | null => {
    if (!e) return null;
    const by = playerName(e.by);
    const teamNames = (e.team ?? []).map(playerName).join(', ');
    switch (e.kind) {
      case 'proposed': return d.fedProposed(by, teamNames);
      case 'vote-approved': return d.fedVoteApproved(e.approves ?? 0, e.rejects ?? 0);
      case 'vote-rejected': return d.fedVoteRejected(e.approves ?? 0, e.rejects ?? 0);
      case 'mission-success': return d.fedMissionSuccess(e.fails ?? 0);
      case 'mission-fail': return d.fedMissionFail(e.fails ?? 0);
      case 'win': return e.winner === 'resistance' ? d.fedWinResistance : d.fedWinSpies;
      default: return null;
    }
  };

  const chatAside = pub && phase === 'playing' && (
    <aside className="hidden lg:flex flex-col min-h-0">
      <div className={`${PANEL} p-3 flex flex-col flex-1 min-h-0`}>
        <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={RES_REACTIONS} />
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#1B2A45] border-2 border-[#33415E] rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0`}>💬 {lastChat.fromName}: </span>
      <span className={`font-bold text-sm truncate flex-1 ${TXT}`}>{chatPreview(d, lastChat.text, RES_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  const togglePick = (id: string) => {
    setTeamPick(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= teamSize) return prev;
      return [...prev, id];
    });
  };

  /* ---------- landing ---------- */
  if (!joined) {
    return (
      <div className={`min-h-dvh ${PAGE_BG} text-[#2B2016]`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #1E3A5F 0%, #0E1A2E 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          <div className="flex items-center gap-2 px-3 pt-3">
            <button className="disp font-extrabold text-[#FFFDF6] text-sm bg-[#1B2A45] border-2 border-[#33415E] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className="w-11 h-11 push rounded-full bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] flex items-center justify-center" onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
            <button className="hidden sm:flex disp font-extrabold text-[#FFFDF6] text-sm bg-[#1B2A45] border-2 border-[#33415E] rounded-full px-3 py-2.5 push" onClick={() => setShowHelp(true)}>{d.how}</button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#33415E] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#1B2A45] text-[#A8B8D0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#1B2A45] text-[#A8B8D0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-10 lg:py-8">
              <div className="text-center px-4 pt-4 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFFDF6] font-extrabold text-5xl leading-none mt-2">{d.title}</h1>
                <p className="text-[#A8B8D0] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <HeroMissions d={d} />
            </div>
            <div className="px-4 pt-4 pb-6 mt-3 lg:mt-0">
              <label className={`disp font-extrabold text-sm ${TXT}`}>{d.name}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!name.trim() && <p className={`text-center font-bold ${TXT_MUTED} text-sm mt-2`}>{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#33415E]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#33415E]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#C23B32] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className={`font-bold text-sm ${TXT_MUTED} underline`} onClick={() => setForceCreate(true)}>＋ {d.create}</button></p>)}
              {status && <p className={`text-center font-bold mt-3 ${TXT}`}>{status} <button className="text-red-400 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}>{d.cancelConnect}</button></p>}
              {error && <><p className="text-center font-bold text-red-400 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
              {!status && !error && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-4`}>{d.landingFoot}</p>}
              <p className="text-center mt-3">
                <button className={`font-bold text-sm ${TXT_MUTED} underline`} onClick={() => setShowHelp(true)}>{d.how}</button>
              </p>
            </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-dvh ${PAGE_BG} text-[#FFFDF6] transition-colors duration-1000`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #1E3A5F 0%, #0E1A2E 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-2">
        <TopBar logo={<IcoMask size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase !== 'lobby' && (<button className="disp font-extrabold text-[#F5B02E] text-sm mb-2" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[480px] lg:py-6">
              <div className="text-center">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h2 className="disp text-[#FFFDF6] font-extrabold text-5xl leading-none mt-2">{d.title}</h2>
                <p className="text-[#A8B8D0] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <HeroMissions d={d} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-3 mb-1">
                <button className={`w-11 h-11 flex-none rounded-2xl bg-[#1B2A45] border-2 border-[#33415E] push font-extrabold text-xl ${TXT}`} onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}>‹</button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold text-xl sm:text-2xl leading-none ${TXT}`}>{d.title} · {d.lobby}</h2>
                  {!joined.isHost && <p className={`font-bold ${TXT_MUTED} text-sm mt-1 hidden sm:block`}>{d.waiting}</p>}
                </div>
              </div>
              <div className="bg-[#1B2A45] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#081120]">
                <div className="min-w-0">
                  <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                  <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFFDF6] leading-none mt-1" data-testid="room-code">{pub!.roomCode}</div>
                </div>
                <span className="flex-1" />
                <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=the-resistance&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? `✅ ${d.copied}` : `🔗 ${d.copyLink}`}</button>
              </div>
              <div className="mt-2">
                <div className={`${PANEL} p-3`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className={`disp font-extrabold text-xl ${TXT}`}>{d.players}</h3>
                    <span className={`font-bold ${TXT_MUTED} text-sm`}>{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                  </div>
                  <div className="flex flex-col gap-1 my-1.5 lg:gap-1 lg:my-1">
                    {pub!.players.map(p => (
                      <div key={p.id} className={`flex items-center gap-2.5 lg:gap-2 rounded-2xl px-3 py-1 lg:py-0.5 ${p.id === joined.playerId ? 'bg-[#0E1A2E] ring-2 ring-amber-400' : 'bg-[#0E1A2E]'} ${TXT}`}>
                        <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={32} fallback={<MouseAvatar seed={p.id} size={32} state="awake" />} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-extrabold truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                          {!p.connected && <span className="text-red-400 text-xs font-bold">{d.offline}</span>}
                        </span>
                        {p.isHost && <span className="flex-none inline-flex items-center gap-0.5 text-xs font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-2 py-1"><IcoCrown size={12} /> {d.host}</span>}
                        {joined.isHost && p.id !== joined.playerId && (
                          <span role="button" title={d.kick}
                            onClick={() => { getNet().kick(p.id); }}
                            className="flex-none text-xs bg-red-500/20 text-red-300 font-bold rounded-full px-2 py-1 cursor-pointer hover:bg-red-500/30">✖ {d.kick}</span>)}
                      </div>
                    ))}
                    {10 - pub!.players.length > 0 && (
                      <div className={`rounded-2xl border-2 border-dashed border-[#33415E] px-3 py-1.5 text-center ${TXT_FAINT} font-bold text-xs hidden lg:block`}>{lang === 'vi' ? `Còn ${10 - pub!.players.length} chỗ trống` : `${10 - pub!.players.length} seats left`}</div>
                    )}
                  </div>
                  <button className={`${BTN} !py-2 bg-[#0E1A2E] text-[#F87171] border-2 border-[#33415E] w-full mt-1.5 hidden lg:block`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
                </div>
                <div className={`${PANEL} p-3 mt-2 lg:mt-0`}>
                  <h3 className={`disp font-extrabold text-xl ${TXT}`}>{d.settingsTitle}</h3>
                  {joined.isHost && (
                    <div className="mt-2 space-y-3">
                      <div>
                        <div className={`disp font-extrabold text-sm mb-1 ${TXT}`}>{d.turnTime}</div>
                        <div className="flex gap-1.5">
                          {[30, 60, 90, 0].map(v => (
                            <button key={v} data-testid={`turn-seconds-${v}`} data-val={String(v)} aria-pressed={pub!.config.turnSeconds === v}
                              onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}
                              className={`flex-1 px-1 py-2 min-h-[44px] rounded-full border-2 font-extrabold text-sm push ${pub!.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#0E1A2E] border-[#33415E] text-[#A8B8D0]'}`}>{v === 0 ? d.freeTime : d.secondsUnit(v)}</button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                  {!joined.isHost && (
                    <p className={`font-bold text-sm ${TXT_MUTED} mt-2 flex items-center gap-1`}><IcoClock size={14} /> {pub!.config.turnSeconds === 0 ? d.freeTime : d.secondsUnit(pub!.config.turnSeconds)}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <span className="px-2.5 py-1 rounded-full bg-[#0E1A2E] border-2 border-[#33415E] font-extrabold text-xs">🎯 {d.phaseInfo}</span>
                    <span className="px-2.5 py-1 rounded-full bg-[#0E1A2E] border-2 border-[#33415E] font-extrabold text-xs">👥 {d.startInfo}</span>
                  </div>
                  {joined.isHost ? (
                    <>
                      <button className={`${BTN} btn-amber w-full mt-2`} disabled={connected < MIN_PLAYERS}
                        onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                      {connected < MIN_PLAYERS && <p className="text-center font-bold text-red-400 text-sm mt-2">{d.need5}</p>}
                    </>
                  ) : (
                    <p className={`text-center font-bold ${TXT_MUTED} mt-3`}>{d.waiting}</p>
                  )}
                </div>
              </div>
              {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'playing' && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div className="min-w-0">
              {/* mission track — 5 slots: team size + result colour */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {Array.from({ length: MISSION_COUNT }).map((_, i) => {
                  const rec = pub.missions[i];
                  const size = teamSizeFor(pub.players.length, i);
                  const isCurrent = i === pub.missionIndex;
                  const bg = rec?.result === 'success' ? 'bg-[#2E7CD6] border-[#2B2016]' : rec?.result === 'fail' ? 'bg-[#C23B32] border-[#2B2016]' : isCurrent ? 'bg-[#1B2A45] border-[#F5B02E] anim-turn-glow' : 'bg-[#1B2A45] border-[#33415E]';
                  return (
                    <div key={i} data-testid="mission-slot" data-result={rec?.result ?? 'pending'} data-size={size}
                      className={`flex-1 rounded-2xl border-[3px] px-1 py-1.5 text-center ${bg}`}>
                      <span className="disp block font-extrabold text-sm leading-none text-white">{rec?.result === 'success' ? <IcoCheck size={16} className="inline-block" /> : rec?.result === 'fail' ? <IcoCross size={16} className="inline-block" /> : `${i + 1}`}</span>
                      <span className="block font-bold text-[11px] text-white/80 leading-none mt-1">{d.teamSize(size)}</span>
                      {isCurrent && needsTwoFails && <span className="block font-bold text-[10px] text-[#F5B02E] leading-tight mt-0.5">×2 {d.failCard}</span>}
                    </div>
                  );
                })}
              </div>
              {/* score + vote track */}
              <div className="flex items-center gap-2 mt-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#2E7CD6] text-white px-2.5 py-1 text-xs font-extrabold"><IcoCheck size={12} /> {resWins}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#C23B32] text-white px-2.5 py-1 text-xs font-extrabold"><IcoCross size={12} /> {spyWins}</span>
                <span className="flex-1" />
                <span className={`font-bold text-xs ${TXT_MUTED}`}>{d.rejectTrack}</span>
                <span className="flex gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} data-testid="reject-dot" data-filled={i < pub.rejectCount ? '1' : '0'}
                      className={`w-3.5 h-3.5 rounded-full border-2 ${i < pub.rejectCount ? 'bg-[#C23B32] border-[#C23B32]' : 'bg-transparent border-[#33415E]'}`} />
                  ))}
                </span>
                {pub.rejectCount >= 3 && <span className="font-extrabold text-xs text-[#F87171]">{d.rejectWarning(pub.rejectCount)}</span>}
              </div>
              <div className="flex items-center justify-center gap-2 mt-1.5">
                <TimerPill endsAt={pub.turnEndsAt} />
                <span className={`font-extrabold text-sm ${TXT}`}>{d.missionOf(pub.missionIndex + 1, MISSION_COUNT)}</span>
              </div>

              {/* players — tap to pick when I am the proposing leader */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 sm:gap-2 mt-1.5">
                {pub.players.map(p => {
                  const inProposed = !!pub.proposedTeam?.includes(p.id);
                  const picked = teamPick.includes(p.id);
                  const voted = pub.votedIds?.includes(p.id);
                  const played = pub.missionPlayedIds?.includes(p.id);
                  const isTurnLeader = pub.leaderId === p.id;
                  const clickable = pub.stage === 'propose' && isLeader;
                  return (
                    <button key={p.id} data-testid="player-row" data-player-id={p.id}
                      data-in-team={inProposed ? '1' : '0'} data-voted={voted ? '1' : '0'}
                      disabled={!clickable} onClick={() => togglePick(p.id)}
                      className={`min-w-0 text-left rounded-2xl px-2 py-1.5 border-2 transition ${picked ? 'bg-[#F5B02E]/20 border-[#F5B02E] ring-2 ring-[#F5B02E]' : inProposed ? 'bg-[#1B2A45] border-[#F5B02E]/70' : 'bg-[#1B2A45] border-[#33415E]'} ${isTurnLeader ? 'ring-4 ring-amber-400' : ''} ${!p.connected ? 'opacity-60' : ''}`}>
                      <span className="flex items-center gap-2">
                        <span className="relative flex-none">
                          <PlayerAvatar avatarId={p.avatar} size={32} fallback={<MouseAvatar seed={p.id} size={32} state="awake" />} />
                          <span className="absolute -top-1.5 -right-1.5 z-10"><TurnDot state={isTurnLeader ? 'turn' : (pub.stage === 'vote' && voted) || (pub.stage === 'mission' && inProposed && played) ? 'done' : 'idle'} size={20} /></span>
                          {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white text-[10px] rounded-full px-1 shadow">🎙️</span>}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block font-extrabold text-sm truncate ${TXT}`}>{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{!p.connected ? ` (${d.offline})` : ''}</span>
                          <span className="flex items-center gap-1 mt-0.5 flex-wrap">
                            {isTurnLeader && <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-1.5 py-0.5 whitespace-nowrap"><IcoCrown size={11} /> {d.leader}</span>}
                            {inProposed && <span className="inline-flex items-center text-[11px] font-extrabold bg-[#2E7CD6] text-white rounded-full px-1.5 py-0.5 whitespace-nowrap">{d.inTeam}</span>}
                            {pub.stage === 'vote' && voted && <span className="inline-flex items-center text-[11px] font-extrabold text-[#34D399] whitespace-nowrap"><IcoCheck size={11} /> {d.voted}</span>}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* my role card — always visible to me, never to others */}
              {myRole && (
                <div data-testid="role-card" data-role={myRole}
                  className={`mt-2 rounded-[24px] border-[3px] px-4 py-2.5 flex items-center gap-3 ${myRole === 'spy' ? 'bg-[#C23B32]/15 border-[#C23B32]' : 'bg-[#2E7CD6]/15 border-[#2E7CD6]'}`}>
                  <span className={`flex-none w-11 h-11 rounded-2xl flex items-center justify-center ${myRole === 'spy' ? 'bg-[#C23B32] text-white' : 'bg-[#2E7CD6] text-white'}`}>
                    {myRole === 'spy' ? <IcoMask size={24} /> : <IcoCheck size={24} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold text-sm text-[#FFFDF6]">{d.myRole}: {myRole === 'spy' ? d.spy : d.resistance}</span>
                    {myRole === 'spy' && (
                      <span className="block font-bold text-xs text-[#A8B8D0] truncate">
                        {priv?.fellowSpies?.length
                          ? `${d.fellowSpies} ${priv.fellowSpies.map(playerName).join(', ')}`
                          : d.noFellowSpies}
                      </span>
                    )}
                    {myRole === 'resistance' && <span className="block font-bold text-xs text-[#A8B8D0]">{d.mustSuccess}</span>}
                  </span>
                </div>
              )}

              {/* last event banner — one line, all sizes */}
              {feedText(pub.feed?.[0]) && (
                <div className={`mt-1.5 bg-[#1B2A45] border-2 border-[#33415E] rounded-2xl px-3 py-1 font-bold text-[13px] ${TXT_MUTED}`}>{feedText(pub.feed[0])}</div>
              )}

              {/* vote reveal — the last closed vote, player by player */}
              {lastVoteRecord && pub.stage !== 'vote' && (
                <div data-testid="vote-reveal" className={`${PANEL_SM} mt-1.5 px-3 py-2`}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`disp font-extrabold text-xs ${TXT_MUTED}`}>{d.votesReveal}:</span>
                    {pub.players.map(p => {
                      const v = lastVoteRecord.votes[p.id];
                      if (!v) return null;
                      return (
                        <span key={p.id} data-testid="vote-chip" data-player-id={p.id} data-vote={v}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold ${v === 'approve' ? 'bg-[#2E7CD6] text-white' : 'bg-[#C23B32] text-white'}`}>
                          {v === 'approve' ? <IcoCheck size={11} /> : <IcoCross size={11} />} {p.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* propose panel — leader only */}
              {pub.stage === 'propose' && (
                <div className={`mt-2 rounded-[24px] border-[3px] p-3 ${isLeader ? 'bg-[#1B2A45] border-[#F5B02E]' : 'bg-[#1B2A45] border-[#33415E]'}`}>
                  {isLeader ? (
                    <>
                      <div className="disp font-extrabold text-lg text-center">{d.yourLeaderTurn}</div>
                      <p className={`font-bold text-sm ${TXT_MUTED} text-center mt-0.5`}>{d.pickTeamHint(teamSize)} · {d.pickedCount(teamPick.length, teamSize)}</p>
                      <button data-testid="confirm-team" disabled={teamPick.length !== teamSize || migrating}
                        className={`${BTN} btn-amber w-full mt-2`}
                        onClick={() => { getNet().nightAction('proposeTeam', undefined, { teamIds: teamPick }); }}>
                        {d.confirmTeam} ({teamPick.length}/{teamSize})
                      </button>
                    </>
                  ) : (
                    <p className={`font-bold text-sm ${TXT_MUTED} text-center`}>{d.leaderPick} <span className="text-[#FFFDF6]">{playerName(pub.leaderId)}</span> · {d.teamSize(teamSize)}</p>
                  )}
                </div>
              )}

              {/* vote panel — everyone */}
              {pub.stage === 'vote' && (
                <div className={`mt-2 rounded-[24px] border-[3px] p-3 ${!iVoted ? 'bg-[#1B2A45] border-[#F5B02E]' : 'bg-[#1B2A45] border-[#33415E]'}`}>
                  <div className="disp font-extrabold text-lg text-center">{d.voteTitle}</div>
                  <p className={`font-bold text-sm ${TXT_MUTED} text-center mt-0.5`}>
                    {(pub.proposedTeam ?? []).map(playerName).join(' · ')} — {d.teamSize(pub.proposedTeam?.length ?? 0)}
                  </p>
                  {!iVoted ? (
                    <>
                      <p className={`font-bold text-xs ${TXT_MUTED} text-center mt-1`}>{d.voteHint}</p>
                      <div className="flex gap-2 mt-2">
                        <button data-testid="vote-approve" disabled={migrating} className={`${BTN} bg-[#2E7CD6] text-white flex-1`} onClick={() => getNet().nightAction('vote', undefined, { choice: 'approve' })}>
                          <IcoCheck size={16} className="inline-block align-[-0.15em]" /> {d.approve}
                        </button>
                        <button data-testid="vote-reject" disabled={migrating} className={`${BTN} bg-[#C23B32] text-white flex-1`} onClick={() => getNet().nightAction('vote', undefined, { choice: 'reject' })}>
                          <IcoCross size={16} className="inline-block align-[-0.15em]" /> {d.reject}
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className={`font-bold text-sm text-center mt-2 flex items-center justify-center gap-1.5`}><IcoCheck size={15} className="text-[#34D399]" /> {d.waitingVotes(pub.votesCast, connected)}</p>
                  )}
                </div>
              )}

              {/* mission panel — team members only */}
              {pub.stage === 'mission' && (
                <div className={`mt-2 rounded-[24px] border-[3px] p-3 ${myMissionStage ? 'bg-[#1B2A45] border-[#F5B02E]' : 'bg-[#1B2A45] border-[#33415E]'}`}>
                  <div className="disp font-extrabold text-lg text-center">{d.doMission}</div>
                  {needsTwoFails && <p className="font-extrabold text-xs text-[#F5B02E] text-center mt-0.5">{d.missionNeedsTwoFails}</p>}
                  {inTeam ? (
                    iPlayed ? (
                      <p className={`font-bold text-sm text-center mt-2 flex items-center justify-center gap-1.5`}><IcoCheck size={15} className="text-[#34D399]" /> {d.waitingMission(pub.missionPlaysCast, pub.proposedTeam?.length ?? 0)}</p>
                    ) : (
                      <>
                        <p className={`font-bold text-xs ${TXT_MUTED} text-center mt-1`}>{d.missionHint}</p>
                        <div className="flex gap-3 justify-center mt-2">
                          <button data-testid="mission-success" disabled={migrating}
                            className="w-[110px] h-[140px] rounded-2xl border-[3px] border-[#2B2016] bg-[#2E7CD6] flex flex-col items-center justify-center push"
                            onClick={() => getNet().nightAction('playMission', undefined, { card: 'success' })}>
                            <IcoCheck size={30} className="text-white" />
                            <span className="disp font-extrabold text-white text-sm mt-1">{d.successCard}</span>
                          </button>
                          <button data-testid="mission-fail" disabled={migrating || myRole !== 'spy'}
                            title={myRole !== 'spy' ? d.mustSuccess : undefined}
                            className={`w-[110px] h-[140px] rounded-2xl border-[3px] border-[#2B2016] flex flex-col items-center justify-center push ${myRole === 'spy' ? 'bg-[#C23B32]' : 'bg-[#3A4356] opacity-50'}`}
                            onClick={() => getNet().nightAction('playMission', undefined, { card: 'fail' })}>
                            <IcoCross size={30} className="text-white" />
                            <span className="disp font-extrabold text-white text-sm mt-1">{d.failCard}</span>
                            {myRole !== 'spy' && <span className="font-bold text-[11px] text-white/80 mt-0.5 px-1 text-center leading-tight">{d.mustSuccess}</span>}
                          </button>
                        </div>
                      </>
                    )
                  ) : (
                    <p className={`font-bold text-sm ${TXT_MUTED} text-center mt-2`}>{d.onMission} {d.waitingMission(pub.missionPlaysCast, pub.proposedTeam?.length ?? 0)}</p>
                  )}
                </div>
              )}
              {chatPreviewBar}
            </div>
            {chatAside}
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="max-w-md lg:max-w-3xl mx-auto text-center lg:text-left lg:grid lg:grid-cols-[1fr_1.15fr] lg:gap-6 lg:items-start">
            <div>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.results}</p>
              <h2 data-testid="results-title" className={`disp font-extrabold text-3xl sm:text-4xl mt-1 ${pub.winner === 'resistance' ? 'text-[#7DB4F5]' : 'text-[#F87171]'}`}>
                {pub.winner === 'resistance' ? d.winnerResistance : d.winnerSpies}
              </h2>
              <p className={`font-bold mt-1 ${TXT_MUTED}`}>
                {pub.winner === 'resistance' ? d.winnerResistanceSub : (pub.rejectCount >= 5 ? d.winnerSpiesVotesSub : d.winnerSpiesSub)}
              </p>
              <p className={`font-extrabold mt-1 ${TXT}`}>{d.scoreLine(resWins, spyWins)}</p>
              <div className="hidden lg:block mt-6">
                <HeroMissions d={d} />
              </div>
            </div>
            <div>
              <div className={`${PANEL} !rounded-[28px] p-3 sm:p-4 mt-2 lg:mt-0 text-left ${TXT}`}>
                <div className="disp font-extrabold text-lg">{d.standings}</div>
                <div className="mt-1.5 space-y-1">
                  {pub.players.map(p => (
                    <div key={p.id} data-testid="results-player" data-player-id={p.id} data-role={p.role ?? ''}
                      className={`flex items-center gap-2 font-bold rounded-2xl px-2 py-0.5 ${p.role === 'spy' ? 'bg-[#C23B32]/15 ring-2 ring-[#C23B32]' : 'bg-[#2E7CD6]/10 ring-2 ring-[#2E7CD6]/60'}`}>
                      <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={32} fallback={<MouseAvatar seed={p.id} size={32} state="awake" />} /></span>
                      <span className="flex-1 min-w-0">
                        <span className="block leading-tight break-words">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        <span className={`block text-xs font-bold ${TXT_MUTED} mt-0.5`}>{p.role === 'spy' ? d.spy : d.resistance}</span>
                      </span>
                      <span className={`flex-none inline-flex items-center justify-center w-8 h-8 rounded-full ${p.role === 'spy' ? 'bg-[#C23B32] text-white' : 'bg-[#2E7CD6] text-white'}`}>
                        {p.role === 'spy' ? <IcoMask size={18} /> : <IcoCheck size={18} />}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="disp font-extrabold text-lg mt-2">{d.missionsTitle}</div>
                <div className="mt-1.5 space-y-1">
                  {pub.missions.map((m, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-2xl bg-[#0E1A2E] border-2 border-[#33415E] px-3 py-1">
                      <span className={`flex-none w-7 h-7 rounded-full flex items-center justify-center font-extrabold text-sm ${m.result === 'success' ? 'bg-[#2E7CD6] text-white' : m.result === 'fail' ? 'bg-[#C23B32] text-white' : 'bg-[#33415E] text-white'}`}>
                        {m.result === 'success' ? <IcoCheck size={14} /> : m.result === 'fail' ? <IcoCross size={14} /> : i + 1}
                      </span>
                      <span className="flex-1 min-w-0 font-bold text-sm leading-snug">{m.team.map(playerName).join(', ')}</span>
                      <span className={`flex-none font-extrabold text-xs ${m.result === 'success' ? 'text-[#7DB4F5]' : 'text-[#F87171]'}`}>
                        {m.result === 'success' ? d.missionSuccess : m.result === 'fail' ? d.missionFail : '—'}
                        {m.fails !== null && m.fails !== undefined ? ` (${d.failsCount(m.fails)})` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              {joined.isHost ? (
                <div className="flex gap-2 mt-2">
                  <button className={`${BTN} btn-amber flex-1`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                  <button className={`${BTN} bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] flex-1`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                </div>
              ) : (
                <p className={`text-center font-bold ${TXT_MUTED} mt-4`}>{d.waiting}</p>
              )}
            </div>
          </div>
        )}

        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={RES_REACTIONS} />
      </div>
    </div>
  );
}
