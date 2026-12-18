import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { RollingNumber, flyTo, shake, haptic, stagger, TurnDot } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, IcoCheck, IcoClose, IcoHeart, InviteJoinPanel } from '../../platform/ui';
import { WolfAvatar, MouseAvatar, RoleIcon, ROLE_STRONG, MoonVillage } from '../../platform/avatars';
import { RoleCard, PlayerAvatar, RoleGlyph } from '../../platform/GameCard';
import { roleTable, effectiveRoleConfig, MIN_PLAYERS, MAX_PLAYERS } from '../../../../games/ma-soi/logic';
import type { RoleConfig } from '../../../../games/ma-soi/logic';
import type { Role } from '../../../../games/ma-soi/logic';

const SESSION_KEY = 'ct_guest_session:ma-soi';
const WOLF_REACTIONS = ['👀', '🐺', '😱', '🤔', '👍', '👎', '😂', '❓'];

const AVATAR_BG = ['bg-rose-100', 'bg-sky-100', 'bg-lime-100', 'bg-violet-100', 'bg-amber-100', 'bg-teal-100', 'bg-pink-100', 'bg-indigo-100'];
const avatarBg = (id: string) => AVATAR_BG[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_BG.length];
// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second (A3).
// v60: tick 5s cuối (sfx 'tick', cùng cờ muted với sfx khác) + đồng hồ SVG
// thay emoji 🕐.
function TimerPill({ endsAt, dark = false, muted = true }: { endsAt: number | null | undefined; dark?: boolean; muted?: boolean }) {
  const [secs, setSecs] = useState<number | null>(() => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null));
  const prevSecs = useRef<number | null>(null);
  useEffect(() => {
    if (!endsAt) { setSecs(null); return; }
    prevSecs.current = null;
    const tick = () => setSecs(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  useEffect(() => {
    if (secs === null) return;
    if (prevSecs.current !== null && secs < prevSecs.current && secs <= 5 && secs > 0) sfx('tick', muted);
    prevSecs.current = secs;
  }, [secs, muted]);
  if (secs === null || secs === undefined) return null;
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base ${dark ? 'bg-[#23233F] border-2 border-[#3D3D63] text-[#F5B02E]' : 'bg-[#FFFBef] hard-xs text-[#2B2016]'}`}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg> {label}</span>;
}

// v60: trăng lưỡi liềm SVG (thay emoji 🌙 ở thẻ ngủ + orb chuyển ngày/đêm).
function MoonMark({ size = 26 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.8 6.8 0 0 0 20 14.5Z" fill="#FFE9A8" /></svg>);
}

// Uno-hotfix (5): mic + speaker SVG thay emoji 🎙️ / 🔕🔊.
function MicIcon({ size = 12 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>);
}
function SoundIcon({ muted, size = 20 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
      {muted ? <path d="m15 9 6 6M21 9l-6 6" /> : <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18 6a8.5 8.5 0 0 1 0 12" /></>}
    </svg>
  );
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const CARD = 'card-cream p-4 sm:p-5';

// Redesign 2026-12-02: host crown on the lobby card (design MaSoi-Lobby)
// instead of a "Chủ phòng" text line — icon over words, and one line
// shorter on crowded 12-player lobbies.
function CrownIcon({ size = 16 }: { size?: number }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5 7.5 12 12 5l4.5 7L21 8.5 19.4 18H4.6L3 8.5Z" fill="#F5B02E" stroke="#2B2016" strokeWidth="1.6" strokeLinejoin="round" /><circle cx="12" cy="14.5" r="1.6" fill="#C23B32" /></svg>);
}

// Role chip with the role's glyph in a coloured disc (design MaSoi-Lobby
// chips + MaSoi-Results role lines). RoleGlyph strokes are cream, so the
// disc carries the role colour.
function RoleChip({ d, role, count }: { d: any; role: Role; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-1 text-xs font-extrabold bg-[#FFFBef] border-2 border-[#E5DCC0] text-[#2B2016]">
      <span className="flex-none w-5 h-5 rounded-full flex items-center justify-center" style={{ background: ROLE_STRONG[role] }}><RoleGlyph artKey={role} size={13} /></span>
      {roleLabel(d, role)}{count !== undefined ? ` ×${count}` : ''}
    </span>
  );
}

const roleLabel = (d: any, role?: Role | null) => role ? d[role] : '';
const roleColor = (role?: Role | null) =>
  role === 'wolf' ? 'text-[#C23B32]'
  : role === 'witch' ? 'text-[#7C4DBD]'
  : role === 'seer' ? 'text-[#2E7CD6]'
  : role === 'guardian' ? 'text-[#0E7C6B]'
  : role === 'hunter' ? 'text-[#B45309]'
  : 'text-[#5C4B33]';

function HelpModal({ d, onClose, playerCount = 8, overrides = {} }: { d: any; onClose: () => void; playerCount?: number; overrides?: Partial<RoleConfig> }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      {/* C1: card-cream sets no text colour, so on navy in-game screens
       *  this modal inherited light text on the cream card — unreadable.
       *  Force the dark ink for the whole modal. */}
      <div className={`${CARD} max-w-lg w-full max-h-[85vh] overflow-auto text-[#2B2016]`} onClick={e => e.stopPropagation()}>
        <h2 className="text-2xl font-extrabold mb-3">{d.how}</h2>
        <ol className="space-y-2 text-left text-[15px] leading-snug">
          {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
        </ol>
        {/* D6 — "Các lá vai trong làng": the role deck lives here as a
         *  section, not a new route. Counts follow the current table
         *  size (landing: the 8-player table). */}
        <h3 className="disp font-extrabold text-lg mt-5 mb-2">{d.roleDeckTitle} ({playerCount})</h3>
        <div className="space-y-2">
          {roleTable(playerCount, overrides).map(x => (
            <div key={x.role} className="flex items-start gap-2.5 bg-white rounded-2xl px-3 py-2 hard-xs">
              <span className="flex-none mt-0.5"><RoleIcon role={x.role} size={44} /></span>
              <span className="min-w-0">
                <span className="flex items-baseline gap-2 flex-wrap">
                  <span className={`font-extrabold ${roleColor(x.role)}`}>{roleLabel(d, x.role)}</span>
                  <span className="font-extrabold text-sm bg-[#FFF3CF] border-2 border-[#E5DCC0] rounded-full px-2 py-0.5">×{x.count}</span>
                </span>
                <span className="block font-bold text-sm text-[#5C4B33] leading-snug mt-0.5">{d[x.role + 'Desc' as keyof typeof d] as string}</span>
              </span>
            </div>
          ))}
        </div>
        <button className={`${BTN} btn-amber w-full mt-4`} onClick={onClose}>OK</button>
      </div>
    </div>
  );
}

export default function MaSoiApp() {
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
  // Short-viewport (125% zoom, 312×675) compression switch: 12-player
  // lobby/day/vote overflowed there (probe 2026-12-02), so avatar sizes
  // and paddings shrink below 700px tall.
  const [shortH, setShortH] = useState(() => typeof window !== 'undefined' && window.innerHeight < 700);
  useEffect(() => {
    const f = () => setShortH(window.innerHeight < 700);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  const [pub, setPub] = useState<Pub | null>(null);
  const [priv, setPriv] = useState<Priv | null>(null);
  const [joined, setJoined] = useState<{ code: string; playerId: string; isHost: boolean } | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [connLost, setConnLost] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [muted, setMuted] = useState(() => localStorage.getItem('ct_muted') === '1');
  const [showHelp, setShowHelp] = useState(false);
  const [roleSettingsOpen, setRoleSettingsOpen] = useState(false);
  const [chatSheet, setChatSheet] = useState(false);
  const [myRecord, setMyRecord] = useState<{ w: number; l: number; roles: Record<string, { w: number; g: number }> }>({ w: 0, l: 0, roles: {} });
  const [shareCopied, setShareCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [botAdding, setBotAdding] = useState(false);
  // Optimistic UI (same pattern as Cheese Thief): show the tap result
  // immediately, replace it when the host state arrives (6s fallback).
  const [optVote, setOptVote] = useState<string | null>(null);
  const [optReady, setOptReady] = useState(false);
  const [optReadyVote, setOptReadyVote] = useState(false);
  useEffect(() => { if (!optVote) return; const t = setTimeout(() => setOptVote(null), 6000); return () => clearTimeout(t); }, [optVote]);
  useEffect(() => { if (!optReady) return; const t = setTimeout(() => setOptReady(false), 6000); return () => clearTimeout(t); }, [optReady]);
  useEffect(() => { if (!optReadyVote) return; const t = setTimeout(() => setOptReadyVote(false), 6000); return () => clearTimeout(t); }, [optReadyVote]);
  useEffect(() => {
    if (!joined || !pub) return;
    if (pub.players.find(p => p.id === joined.playerId)?.hasVoted) setOptVote(null);
    if (pub.revealReady?.includes(joined.playerId)) setOptReady(false);
    if (pub.dayReady?.includes(joined.playerId)) setOptReadyVote(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);
  useEffect(() => { setBotAdding(false); }, [pub?.players.length]);
  // Local pick highlight for the night grid (reset each step); the
  // authoritative pick lives in priv (wolves) / the peek list (seer).
  const [nightPick, setNightPick] = useState<string | null>(null);
  // v60 — công bố người chết: id người mới chết trong lần trời sáng này
  // (đổ + xám qua .anim-dead-fall, rung vừa, sfx death, haptic big nếu là
  // mình). Bao gồm cả người bị bầu loại hôm trước (lastVoteOut).
  const [deadAnimIds, setDeadAnimIds] = useState<string[]>([]);
  const deadCardRef = useRef<HTMLDivElement>(null);
  const prevDeathsRef = useRef<{ night: string[]; voteOut: string | null }>({ night: [], voteOut: null });
  // v60 — thợ săn bắn: chớp đỏ toàn màn + rung vừa (xem hunter panel).
  const [hunterFlash, setHunterFlash] = useState(false);
  const hunterBoxRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setNightPick(null); }, [pub?.nightStep]);
  // Unread chat count for the mobile preview bar: everything since the
  // player last opened the chat sheet or entered a new phase.
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  const [wolfChatText, setWolfChatText] = useState('');
  // Phone wolf-chat toggle (the desktop chat aside is hidden lg:flex,
  // so phones had no way into the wolf chat at all).
  const [wolfChatOpen, setWolfChatOpen] = useState(false);
  const recordedRounds = useRef<Set<string>>(new Set());
  const netRef = useRef<Net | null>(null);
  const voiceRef = useRef<VoiceHandle | null>(null);
  const [voiceSpeaker, setVoiceSpeaker] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMic, setVoiceMic] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(new Set());
  const autoVoiceRef = useRef('');
  const voiceOptOutRef = useRef(false);
  const tapGuard = useRef(0);
  const allowTap = () => { const n = Date.now(); if (n - tapGuard.current < 500) return false; tapGuard.current = n; return true; };
  // Pending intents (v29 pattern): a tap that the host never confirmed is
  // re-fired when the connection recovers, so a vote never silently dies.
  const pendingRef = useRef<Record<string, { kind: string; targetId?: string }>>({});
  const phase = pub?.phase ?? 'lobby';

  const me = pub?.players.find(p => p.id === joined?.playerId);

  const toggleMuted = () => setMuted(m => { localStorage.setItem('ct_muted', m ? '0' : '1'); return !m; });
  useEffect(() => { if (!muted) ensureCtx(); }, [muted]);
  // v60: mở khoá AudioContext sau gesture đầu tiên (giống Chuột Phô Mai) —
  // không có nó, mọi sfx (night/morning/flip/tick/death/vote) đều câm vì
  // ctx kẹt ở 'suspended': ensureCtx trên mount chạy trước khi có gesture.
  useEffect(() => {
    const unlock = () => ensureCtx();
    window.addEventListener('pointerdown', unlock);
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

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
      }, 'ma-soi');
    }
    return netRef.current;
  };

  // Auto-rejoin after a refresh: a stored GUEST session goes straight back
  // into its room. The key is per-game, so a Cheese Thief session never
  // auto-joins a Ma Sói room (and vice versa).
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

  // Record the round in my personal session record (once per round).
  const prevPub = useRef<{ phase?: string; round?: number } | null>(null);
  useEffect(() => {
    if (!pub || !priv?.myRole || !joined) return;
    const key = pub.roomCode + ':' + pub.round;
    // Record on ANY entry into results (not just from voting): games
    // that end at night — wolves reaching parity overnight, or a hunter
    // shot ending it — never recorded a personal W/L.
    if (prevPub.current && prevPub.current.phase !== 'results' && pub.phase === 'results' && !recordedRounds.current.has(key)) {
      recordedRounds.current.add(key);
      const won = pub.winner === 'wolves' ? priv.myRole === 'wolf' : priv.myRole !== 'wolf';
      setMyRecord(r => {
        const roles = { ...r.roles };
        const e = roles[priv.myRole!] ?? { w: 0, g: 0 };
        roles[priv.myRole!] = { w: e.w + (won ? 1 : 0), g: e.g + 1 };
        return { w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1), roles };
      });
    }
    if (pub.phase === 'night' && prevPub.current?.phase !== 'night') sfx('night', muted);
    if (pub.phase === 'day' && prevPub.current?.phase !== 'day') sfx('morning', muted);
    if (pub.phase === 'roleReveal' && prevPub.current?.phase !== 'roleReveal') { sfx('flip', muted); haptic('tap', muted); }
    if (pub.phase === 'results') sfx(pub.winner === 'wolves' ? (priv.myRole === 'wolf' ? 'win' : 'lose') : (priv.myRole === 'wolf' ? 'lose' : 'win'), muted);
    prevPub.current = { phase: pub.phase, round: pub.round };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub, priv?.myRole]);

  // v60: khi trời sáng, người mới chết (đêm qua / bị bầu loại) được công
  // bố bằng hiệu ứng — chỉ tên, KHÔNG cách chết (quy tắc chốt 2026-11-25).
  useEffect(() => {
    if (!pub || phase !== 'day') return;
    const nightIds = pub.nightDeaths.map(x => x.id);
    const fresh = nightIds.filter(id => !prevDeathsRef.current.night.includes(id));
    if (pub.lastVoteOut && pub.lastVoteOut.id !== prevDeathsRef.current.voteOut) fresh.push(pub.lastVoteOut.id);
    prevDeathsRef.current = { night: nightIds, voteOut: pub.lastVoteOut?.id ?? null };
    if (!fresh.length) return;
    setDeadAnimIds(fresh);
    sfx('death', muted);
    if (fresh.includes(joined?.playerId ?? '')) haptic('big', muted);
    shake(deadCardRef.current, 'medium');
    const t = setTimeout(() => setDeadAnimIds([]), 1600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.nightDeaths, pub?.lastVoteOut, phase]);

  // v60: rời màn ngày thì tắt hiệu ứng công bố chết (tránh rò sang màn bỏ phiếu).
  useEffect(() => { if (phase !== 'day') setDeadAnimIds([]); }, [phase]);

  // Pending intents: re-fire unconfirmed ones when the connection recovers.
  useEffect(() => { setChatSheet(false); setWolfChatOpen(false); pendingRef.current = {}; setOptVote(null); setOptReady(false); setOptReadyVote(false); }, [phase]);
  useEffect(() => {
    if (connLost || !joined) return;
    const pend = pendingRef.current;
    if (pend.vote && phase === 'voting' && !(pub as any)?.players?.find((p: any) => p.id === joined.playerId)?.hasVoted) getNet().vote(pend.vote.targetId!);
    if (pend.readyVote && phase === 'day' && !(pub as any).dayReady?.includes(joined.playerId)) getNet().readyVote();
    if (pend.ready && phase === 'roleReveal' && !(pub as any).revealReady?.includes(joined.playerId)) getNet().ready();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connLost]);

  // Host F5 guard: the room lives in the host's tab.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (joined?.isHost && pub && phase !== 'lobby' && phase !== 'results') { e.preventDefault(); }
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [joined?.isHost, pub, phase]);

  /* ---------- voice (same rules as Cheese Thief: speaker auto-on when
   *  entering a room, mic stays off until the player taps it) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'ma-soi', getNet().getBrokerUrl?.());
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

  const doNight = (kind: string, targetId?: string) => {
    pendingRef.current.night = { kind, targetId };
    getNet().nightAction(kind as any, targetId);
  };
  const doVote = (targetId: string) => {
    // Dead players cannot vote — the engine rejects them, so never show
    // the optimistic "Bạn đã bầu cho" confirmation for a dead tap.
    const meNow = pub?.players.find(p => p.id === joined?.playerId);
    if (meNow && !meNow.alive) return;
    // v60: phiếu bay từ lá của mình tới lá người bị bầu (flyTo, không chờ
    // hạ cánh mới gửi — phiếu gửi ngay, hiệu ứng chỉ là visual).
    void flyTo(document.getElementById(`vote-card-${joined?.playerId}`), document.getElementById(`vote-card-${targetId}`),
      <span className="inline-flex w-8 h-8 rounded-full bg-[#C23B32] border-2 border-[#2B2016] items-center justify-center text-white"><IcoCheck size={16} /></span>);
    sfx('vote', muted); haptic('play', muted);
    setOptVote(targetId);
    pendingRef.current.vote = { kind: 'vote', targetId };
    getNet().vote(targetId);
  };

  const voice = joined ? {
    speaker: voiceSpeaker, mic: voiceMic, muted: voiceMuted,
    onSpeaker: toggleSpeaker, onMic: toggleMic,
  } : undefined;
  const lastChat = pub?.chat?.length ? pub.chat[pub.chat.length - 1] : null;
  const onChat = (text: string) => getNet().chat(text);

  /* ---------- shared bits ---------- */
  const tone = phase === 'night' || phase === 'roleReveal' || phase === 'results' ? 'navy' : 'cream';
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';

  // One grid, five faces (mockup): lobby = small mouse cards + empty
  // slots; pick = night picker (wolves see wolf faces, others mice);
  // day = compact mouse cards; vote = big 2-col cards with a status line;
  // results = horizontal rows (wolf = pink tint, dead = grey + strike).
  function PlayerGrid({ variant = 'day', pickable, onPick, selectedId }: {
    variant?: 'lobby' | 'pick' | 'day' | 'vote' | 'results';
    pickable?: (p: any) => boolean; onPick?: (id: string) => void; selectedId?: string | null;
  }) {
    const players = pub?.players ?? [];
    const cols = variant === 'vote' ? 'grid-cols-2 md:grid-cols-4'
      : variant === 'results' ? 'grid-cols-2 md:grid-cols-3'
      : variant === 'lobby' ? 'grid-cols-4'
      : variant === 'pick' ? 'grid-cols-4 md:grid-cols-5'
      : 'grid-cols-4 md:grid-cols-5';
    const emptySlots = variant === 'lobby' ? Math.max(0, 12 - players.length) : 0;
    return (
      <div className={`grid ${cols} ${variant === 'pick' ? (shortH ? 'gap-1 my-1' : 'gap-1.5 my-2') : variant === 'lobby' ? (shortH ? 'gap-1 my-0.5' : 'gap-1.5 my-1') : variant === 'vote' ? 'gap-1 my-1.5' : variant === 'results' ? (shortH ? 'gap-1 my-1' : 'gap-1.5 my-1.5') : shortH ? 'gap-1.5 my-2' : 'gap-2 my-3'}`}>
        {players.map((p, pi) => {
          const canPick = onPick && pickable ? pickable(p) : false;
          const dead = !p.alive;
          const isMe = p.id === joined?.playerId;
          const isWolfCard = (variant === 'pick' || variant === 'results')
            && ((variant === 'results' && p.role === 'wolf')
              || (variant === 'pick' && priv?.wolfTeam.some(w => w.id === p.id)));
          const selected = selectedId === p.id;
          // Compact avatars so 12-player grids fit one phone screen:
          // lobby 36 / night pick 44 / day-vote 48 (vote card below).
          // Redesign 2026-12-02: short viewports (125% zoom) shrink them
          // further — the 12p lobby/day/vote overflowed there.
          const avSize = variant === 'lobby' ? (shortH ? 22 : 30) : variant === 'pick' ? (shortH ? 30 : 44) : (shortH ? 40 : 52);
          if (variant === 'results') {
            const bg = p.role === 'wolf' ? 'bg-[#FBE3E0]' : dead ? 'bg-[#E5E5E5]' : 'bg-[#FFFBef]';
            // sweep-a v58.1: 12p phone results ran 66px over — compact
            // cards (avatar 44→38, py-2.5→py-2, role line 13px).
            // Redesign 2026-12-02: role line carries the role glyph disc
            // (design MaSoi-Results); short viewports shrink further.
            const rAv = shortH ? 30 : 38;
            return (
              <div key={p.id} className={`flex items-center gap-2 rounded-2xl px-2.5 ${shortH ? 'py-0.5' : 'py-1'} hard-xs ${bg} anim-slide-up`} style={{ animationDelay: stagger(pi) }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={rAv} fallback={isWolfCard ? <WolfAvatar seed={p.id} size={rAv} state="dead" /> : <MouseAvatar seed={p.id} size={rAv} state={dead ? 'dead' : 'awake'} />} /></span>
                <span className="min-w-0">
                  <span className={`block font-extrabold truncate ${shortH ? 'text-sm' : 'text-[15px]'} ${dead ? 'line-through text-[#6B6257]' : 'text-[#2B2016]'}`}>{p.name}{isMe ? ` (${d.you})` : ''}</span>
                  {p.role && <span className={`flex items-center gap-1 ${shortH ? 'text-[11px]' : 'text-[13px]'} font-extrabold ${roleColor(p.role)}`}><span className="flex-none w-4 h-4 rounded-full flex items-center justify-center" style={{ background: ROLE_STRONG[p.role as Role] }}><RoleGlyph artKey={p.role} size={11} /></span>{roleLabel(d, p.role)}</span>}
                </span>
              </div>
            );
          }
          if (variant === 'vote') {
            const voted = !dead && p.hasVoted;
            // H3 (2-col grid): 6 rows at 12p only fit with compact cards —
            // small avatars above 8 players, one-line status always.
            // Redesign 2026-12-02: cards were tall for their content
            // (~95px for a 30px avatar) and overflowed at 125% zoom —
            // tighter padding/avatars, green tick kept (2026-11-25 rule;
            // the design board drops it, live wins).
            const compact = players.length > 8;
            const vAv = compact ? (shortH ? 24 : 30) : (shortH ? 32 : 44);
            return (
              <button key={p.id} data-testid="vote-card" data-player-id={p.id} data-voted={voted ? '1' : '0'} id={`vote-card-${p.id}`} aria-label={isMe ? p.name : d.voteFor(p.name)} disabled={!canPick}
                onClick={() => onPick?.(p.id)}
                style={{ animationDelay: stagger(pi) }}
                className={`anim-slide-up relative rounded-[20px] ${compact ? (shortH ? 'px-1 py-0.5' : 'px-1 py-1') : 'p-1.5'} text-center hard-sm ${deadAnimIds.includes(p.id) ? 'anim-dead-fall' : ''} ${dead ? 'bg-[#EFEFEF] opacity-70' : voted ? 'bg-[#FFFBef]' : isMe ? 'bg-[#EFE7D3]' : 'bg-white'} ${canPick ? 'hover:scale-[1.03] transition cursor-pointer' : 'cursor-default'}`}>
                {voted && <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#0E7C6B] text-white flex items-center justify-center border-2 border-[#2B2016] anim-badge-pop"><IcoCheck size={13} /></span>}
                <span className="mx-auto block w-fit"><PlayerAvatar avatarId={p.avatar} size={vAv} fallback={isWolfCard ? <WolfAvatar seed={p.id} size={vAv} state="wolf" /> : <MouseAvatar seed={p.id} size={vAv} state={dead ? 'dead' : 'awake'} />} /></span>
                <span className={`block font-extrabold truncate ${compact ? 'text-sm' : 'text-[15px]'} leading-tight ${dead ? 'line-through text-gray-500' : 'text-[#2B2016]'}`}>{p.name}{isMe ? ` (${d.you})` : ''}</span>
                <span className={`flex items-center justify-center gap-1 font-bold text-[#8A7B63] whitespace-nowrap overflow-hidden text-ellipsis leading-tight ${compact ? 'text-[11px]' : 'text-xs'}`}>
                  {!dead && <TurnDot state={p.hasVoted ? 'done' : 'idle'} size={16} label={p.hasVoted ? d.votedAlready : d.thinking} />}
                  <span className="truncate">{dead ? '' : p.hasVoted ? d.votedAlready : isMe ? d.cantSelfVote : d.thinking}</span>
                </span>
              </button>
            );
          }
          if (variant === 'lobby') {
            // Lobby cards are plain divs, NOT disabled buttons: the host's
            // kick / remove-bot ✕ lives inside the card, and a disabled
            // <button> swallows clicks on its children (B1: kick was dead).
            // Redesign 2026-12-02: host gets a crown badge (design
            // MaSoi-Lobby) instead of a text line, and kick shrinks to a
            // corner ✕ — two lines saved per card, which is what makes
            // the 12-player lobby fit at 125% zoom.
            return (
              <div key={p.id} data-testid="lobby-player" style={{ animationDelay: stagger(pi) }} className={`anim-slide-up relative rounded-2xl text-[#2B2016] p-0.5 text-center hard-xs ${dead ? 'bg-[#D8D8D8]' : isMe ? 'bg-amber-200 ring-4 ring-amber-400' : 'bg-white'}`}>
                {speakingIds.has(p.id) && <span className="absolute -bottom-2 -left-2 bg-green-500 text-white rounded-full px-1.5 py-1 shadow anim-pulse-soft inline-flex"><MicIcon size={12} /></span>}
                {p.isHost && <span title={d.host} className="absolute top-1 right-1 inline-flex"><CrownIcon size={shortH ? 13 : 16} /></span>}
                <span className="mx-auto block w-fit">
                  <PlayerAvatar avatarId={p.avatar} size={avSize} fallback={isWolfCard ? <WolfAvatar seed={p.id} size={avSize} state={dead ? 'dead' : 'wolf'} /> : <MouseAvatar seed={p.id} size={avSize} state={dead ? 'dead' : phase === 'night' ? 'asleep' : 'awake'} />} />
                </span>
                <span className={`block font-bold truncate ${shortH ? 'text-xs mt-0' : 'text-sm mt-0.5'} ${dead ? 'line-through text-gray-500' : ''}`}>{p.name}{isMe ? ` (${d.you})` : ''}</span>
                {((p as any).isBot || !p.connected) && (
                  <span className="block leading-tight">
                    {(p as any).isBot && <span className="text-[10px] font-extrabold bg-[#23233F] text-[#F5B02E] rounded-full px-1.5 py-px inline-block whitespace-nowrap">{d.botTag}</span>}
                    {!p.connected && <span className="text-red-500 text-[10px] font-bold"> • {d.offline}</span>}
                  </span>
                )}
                {joined?.isHost && !isMe && (
                  <span role="button" title={(p as any).isBot ? d.removeBot : d.kick} aria-label={(p as any).isBot ? d.removeBot : d.kick}
                    onClick={() => { if ((p as any).isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                    className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-red-100 text-red-600 border-2 border-[#2B2016] flex items-center justify-center cursor-pointer hover:bg-red-200 push"><IcoClose size={11} /></span>)}
              </div>
            );
          }
          return (
            <button key={p.id} aria-label={onPick ? d.choosePlayer(p.name) : p.name} disabled={onPick ? !canPick : true}
              onClick={() => { onPick?.(p.id); }}
              style={{ animationDelay: stagger(pi) }}
              className={`anim-slide-up relative rounded-2xl text-[#2B2016] ${variant === 'pick' ? (shortH ? 'p-0.5' : 'p-1') : 'p-1.5'} text-center hard-xs ${deadAnimIds.includes(p.id) ? 'anim-dead-fall' : ''} ${selected ? 'bg-[#FFE3E0] ring-4 ring-[#C23B32]' : dead ? 'bg-[#D8D8D8]' : isMe ? 'bg-amber-200 ring-4 ring-amber-400' : 'bg-white'} ${onPick ? 'hover:scale-105 transition cursor-pointer' : 'cursor-default'} disabled:opacity-70 disabled:hover:scale-100`}>
              {speakingIds.has(p.id) && <span className="absolute -bottom-2 -left-2 bg-green-500 text-white rounded-full px-1.5 py-1 shadow anim-pulse-soft inline-flex"><MicIcon size={12} /></span>}
              <span className="mx-auto block w-fit">
                <PlayerAvatar avatarId={p.avatar} size={avSize} fallback={isWolfCard ? <WolfAvatar seed={p.id} size={avSize} state={dead ? 'dead' : 'wolf'} /> : <MouseAvatar seed={p.id} size={avSize} state={dead ? 'dead' : phase === 'night' ? 'asleep' : 'awake'} />} />
              </span>
              <span className={`block font-bold truncate ${variant === 'pick' && shortH ? 'text-xs mt-0' : 'text-sm mt-0.5'} ${dead ? 'line-through text-gray-500' : ''}`}>{p.name}{isMe ? ` (${d.you})` : ''}</span>
              {/* Redesign 2026-12-02: pick cards carry a stable sub-label
                  line (design MaSoi-Night) — a wolf teammate gets a red
                  "Sói" tag (wolves already know; custom avatars hid the
                  wolf face), the picked card keeps "đã chọn", everyone
                  else gets a blank line so rows stay even. Dead players
                  get NO role label (roles stay secret until results). */}
              {variant === 'pick' && (
                selected
                  ? <span className={`block ${shortH ? 'text-[10px]' : 'text-xs'} font-extrabold text-[#C23B32] mt-0.5 leading-tight`}>{lang === 'vi' ? 'đã chọn' : 'picked'}</span>
                  : !isMe && priv?.wolfTeam.some(w => w.id === p.id)
                    ? <span className={`block ${shortH ? 'text-[10px]' : 'text-xs'} font-extrabold text-[#C23B32] mt-0.5 leading-tight`}>{d.wolfTag}</span>
                    : <span className={`block ${shortH ? 'text-[10px]' : 'text-xs'} mt-0.5 leading-tight`}>&nbsp;</span>
              )}
            </button>
          );
        })}
        {!shortH && Array.from({ length: emptySlots }).map((_, i) => (
          <div key={'empty-' + i} style={{ animationDelay: stagger(players.length + i) }} className="anim-slide-up rounded-2xl border-2 border-dashed border-[#C9BFA5] p-2 text-center text-[#8A7B63] font-bold text-xs flex items-center justify-center min-h-[64px]">{lang === 'vi' ? 'Đang chờ…' : 'Waiting…'}</div>
        ))}
      </div>
    );
  }

  const shareText = () => {
    const lines = [`${d.title} — ${pub?.winner === 'wolves' ? d.wolvesWin : d.villagersWin}`];
    if (priv?.myRole) lines.push(`${d.yourRole}: ${roleLabel(d, priv.myRole)}`);
    if (myRecord.w + myRecord.l > 0) lines.push(d.recordLine(myRecord.w, myRecord.l));
    return lines.join('\n');
  };
  const doShare = async () => {
    try { await navigator.clipboard.writeText(shareText()); setShareCopied(true); setTimeout(() => setShareCopied(false), 2000); } catch { /* ignore */ }
  };

  const nightStepTitle = pub?.nightStep ? d[('step' + pub.nightStep[0].toUpperCase() + pub.nightStep.slice(1)) as keyof typeof d] as string : '';
  const amDead = joined && me && !me.alive;
  const amWolf = priv?.myRole === 'wolf' && me?.alive;
  const amSeer = priv?.myRole === 'seer' && me?.alive;
  const amGuardian = priv?.myRole === 'guardian' && me?.alive;
  const amWitch = priv?.myRole === 'witch' && me?.alive;
  const amHunter = !!priv?.canShoot;

  /* ---------- landing (mockup "Ma Sói 1": moon + village hero, cream form) ---------- */
  if (!joined) {
    // Redesign 2026-12-02: invite links (?room=CODE, incl. the hub's
    // room-code box) get the shared InviteJoinPanel; the top icon row
    // floats above it (navy hero on phone, cream form side on laptop).
    if (inviteMode) {
      const landChip = 'rounded-full min-h-[44px] px-3 py-2.5 flex items-center justify-center push bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
      return (
        <div className="relative">
          <div className="absolute inset-x-0 top-0 z-20 px-5 pt-4 flex items-center gap-2">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#23233F] border-2 border-[#3D3D63] rounded-full px-3 py-2.5 push whitespace-nowrap" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={d.sound} aria-label={d.sound} className={landChip} onClick={toggleMuted}><SoundIcon muted={muted} /></button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#3D3D63] lg:border-[#2B2016] text-sm font-black">
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <InviteJoinPanel
            eyebrow={d.invitedEyebrow} title={d.title} sub={d.invitedSub} code={inviteCode}
            nameLabel={d.nameLabel} namePlaceholder={d.namePlaceholder} nameHint={d.nameHint} errorText={d.nameRequired}
            joinLabel={d.joinRoomCode} createLabel={d.orCreateNew}
            name={name} onName={n => { setName(n); sessionStorage.setItem('ct_name', n); }}
            onJoin={n => { setError(''); getNet().joinRoom(inviteCode, n); }}
            onCreate={() => setForceCreate(true)}
            heroBg="#15122B"
            footer={<>
              {status && <p className="text-center font-bold text-[#2B2016] mt-3">{status} <button className="text-red-500 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
              {error && <><p className="text-center font-bold text-red-600 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
              <p className="text-center mt-3">
                <button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setShowHelp(true)}>{d.how}</button>
              </p>
            </>}
          />
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      );
    }
    return (
      <div className="min-h-dvh bg-[#15122B] text-[#2B2016] flex flex-col">
        <div className="max-w-md md:max-w-5xl mx-auto w-full flex-1 flex flex-col">
          <div className="flex items-center gap-2 px-3 pt-3">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#23233F] border-2 border-[#3D3D63] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={d.sound} aria-label={d.sound} className="w-11 h-11 push rounded-full bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF] flex items-center justify-center" onClick={toggleMuted}><SoundIcon muted={muted} /></button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#3D3D63] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          {/* v58: the landing fills the viewport — the grid stretches and
           *  the cream form grows to the bottom edge on phones (L1), while
           *  laptop centres the whole hero instead of leaving ~364px of
           *  dead navy below the content. No "Vào bàn nào!" heading (D1). */}
          <div className="flex-1 flex flex-col md:grid md:grid-cols-[1.15fr_1fr] md:gap-8 md:items-center md:px-6">
            <div>
          <div className="text-center px-4 pt-4">
            <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
            <h1 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-none mt-2">{d.title}</h1>
            <p className="text-[#B9BCE0] font-bold mt-2 leading-snug">{d.subtitle}</p>
          </div>
          <MoonVillage width={600} />
            </div>
          <div className="bg-[#FFF3CF] rounded-t-[28px] md:rounded-[28px] px-4 pt-4 pb-6 -mt-1 md:mt-0 flex-1 md:flex-none">
            <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#8A7B63]">{d.nameLabel}</label>
            <input className="inp w-full px-4 py-3 font-bold mt-1" placeholder="VD: An"
              value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
            {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3 flex items-center justify-center gap-2`} disabled={!name.trim() || !!status}
              onClick={() => { setError(''); getNet().createRoom(name.trim()); }}><MoonMark size={18} /> {d.create}</button>)}
            {!name.trim() && <p className="text-center font-bold text-[#8A7B63] text-sm mt-2">{d.nameFirst}</p>}
            {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
              <span className="flex-1 border-t-2 border-[#E5DCC0]" />
              <span className="disp font-extrabold text-xs text-[#8A7B63] tracking-wide">{d.orJoinFriend}</span>
              <span className="flex-1 border-t-2 border-[#E5DCC0]" />
            </div>)}
            <div className="flex gap-2">
              <input className="inp flex-1 min-w-0 px-4 py-3 font-bold uppercase tracking-[0.3em]" placeholder={d.codePh}
                value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
              <button className={`${BTN} ${joinMode ? 'btn-amber' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
            </div>
            {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setForceCreate(true)}>＋ {d.create}</button></p>)}
            {status && <p className="text-center font-bold mt-3">{status} <button className="text-red-500 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
            {error && <><p className="text-center font-bold text-red-600 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
            {!status && !error && <p className="text-center text-[#8A7B63] font-bold text-sm mt-4">{d.landingFoot}</p>}
            <p className="text-center mt-3">
              <button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setShowHelp(true)}>{d.how}</button>
            </p>
          </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  // Hidden at results: every role is revealed in the grid there and the
  // record card repeats your own role, so the bar is pure duplication
  // (and ~64px the 12-player results screen needs at 125% zoom).
  const secretBar = priv?.myRole && phase !== 'lobby' && phase !== 'results' && (
    <div className={`bg-[#23233F] border-2 border-[#3D3D63] rounded-2xl px-3 ${shortH ? 'py-0.5' : 'py-1'} mb-1`}>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="disp font-extrabold text-[#F5B02E] text-sm tracking-wide">BÍ MẬT</span>
        <span className="font-extrabold text-[#FFF3CF]">{d.roleWord}: <span className={priv.myRole === 'wolf' ? 'text-[#FF8A80]' : 'text-[#F5B02E]'}>{roleLabel(d, priv.myRole)}</span></span>
        {priv.myRole === 'wolf' && priv.wolfTeam.length > 1 && (
          <span className="text-[#B9BCE0] font-bold text-sm">{d.wolfTeammates}: {priv.wolfTeam.filter(w => w.id !== joined.playerId).map(w => w.name).join(', ')}</span>
        )}
        {/* The hunter's shot prompt already says "Bạn đã chết" — the bar
            note would just repeat it (and cost a line at 125% zoom). */}
        {amDead && !priv.canShoot && <span className="text-red-300 font-bold text-sm">{lang === 'vi' ? 'Bạn đã chết — đang theo dõi' : 'You are dead — watching'}</span>}
      </div>
      {/* At short viewports the save/poison controls themselves carry
          the potion state (save button shows only while a save is left),
          so the counts line drops to keep the witch screen one-screen. */}
      {priv.myRole === 'witch' && !shortH && (
        <div className="text-[#B9BCE0] font-bold text-sm mt-0.5">{d.witchPotions(priv.witchSaveLeft ? 1 : 0, priv.witchKillLeft ? 1 : 0)}</div>
      )}
      {priv.myRole === 'seer' && priv.seerPeeks.length > 0 && (
        phase === 'night' ? (
          <div className="mt-1 space-y-0.5">
            {priv.seerPeeks.map(pk => (
              <div key={pk.targetId} className="text-[#FFF3CF] font-bold text-sm">{d.seerResult(playerName(pk.targetId), pk.isWolf)}</div>
            ))}
          </div>
        ) : (
          <div className="text-[#B9BCE0] font-bold text-sm mt-0.5">{priv.seerPeeks.length} {lang === 'vi' ? 'đã soi' : 'peeked'}</div>
        )
      )}
    </div>
  );

  /* ---------- lobby role setup (host only): wolves 2/3, witch +
   *  hunter toggles. A toggle is disabled when the table would have no
   *  villager left — the engine would silently drop it, so the UI says
   *  so first. The role preview underneath updates live. */
  function RoleSettings({ showSummary, showDiscussion, collapsible, open, onToggle }: { showSummary?: boolean; showDiscussion?: boolean; collapsible?: boolean; open?: boolean; onToggle?: () => void }) {
    if (!joined?.isHost || !pub) return null;
    const n = connected;
    const o = pub.roleOverrides ?? {};
    const eff = effectiveRoleConfig(n, o);
    const canSet = (patch: Partial<RoleConfig>) => {
      const t = roleTable(n, { ...o, ...patch });
      if (patch.witch === true) return t.some(x => x.role === 'witch' && x.count === 1);
      if (patch.hunter === true) return t.some(x => x.role === 'hunter' && x.count === 1);
      if (patch.wolves === 3) return (t.find(x => x.role === 'villager')?.count ?? 0) >= 1;
      return true;
    };
    const set = (patch: Partial<RoleConfig>) => { if (!allowTap()) return; getNet().nightAction('setRoles', undefined, { overrides: patch }); };
    const pillStyle = (on: boolean, color: string) => on ? { background: color, color: '#FFF3CF' } : { background: '#FFFBef', color: '#2B2016' };
    return (
      <div className={`${shortH ? 'mt-1 p-0.5' : 'mt-1.5 p-1'} rounded-2xl border-2 border-dashed border-[#C9BFA5] text-[#2B2016]`}>
        {collapsible ? (
          <button className="disp font-extrabold text-sm w-full text-left flex items-center justify-between" onClick={onToggle}>
            <span>{d.rolesSettings}</span><span>{open ? '▾' : '▸'}</span>
          </button>
        ) : (
          <div className="disp font-extrabold text-sm">{d.rolesSettings}</div>
        )}
        {showSummary && (
          <div className="flex flex-wrap gap-1.5 mt-1">
            {roleTable(n, o).map(x => (<RoleChip key={x.role} d={d} role={x.role} count={x.count} />))}
          </div>
        )}
        {(!collapsible || open) && (
        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
          <span className="font-extrabold text-sm">{d.wolvesCount}:</span>
          {[2, 3].map(v => (
            <button key={v} disabled={v === 3 && !canSet({ wolves: 3 })}
              onClick={() => set({ wolves: v as 2 | 3 })}
              className={`disp px-3.5 py-2 min-h-[40px] rounded-full font-extrabold text-sm push ${eff.wolves === v ? 'bg-[#C23B32] text-white hard-xs' : 'bg-white hard-xs'} disabled:opacity-30`}>
              {v}
            </button>
          ))}
          <button disabled={!eff.witch && !canSet({ witch: true })} onClick={() => set({ witch: !eff.witch })}
            className="disp px-3.5 py-2 min-h-[40px] rounded-full font-extrabold text-sm push hard-xs border-2 border-[#2B2016] disabled:opacity-30"
            style={pillStyle(eff.witch, '#7C4DBD')}>{d.witch}</button>
          <button disabled={!eff.hunter && !canSet({ hunter: true })} onClick={() => set({ hunter: !eff.hunter })}
            className="disp px-3.5 py-2 min-h-[40px] rounded-full font-extrabold text-sm push hard-xs border-2 border-[#2B2016] disabled:opacity-30"
            style={pillStyle(eff.hunter, '#B45309')}>{d.hunter}</button>
        </div>
        )}
        {/* M4: the discussion-time selector is ALWAYS visible on phones —
         *  it used to hide inside the collapsed role settings, so hosts
         *  never found it (and non-hosts never saw it at all). Compact
         *  pills so the always-visible row costs only ~42px. */}
        {showDiscussion && (
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <span className="font-extrabold text-sm">{d.discussionTime}:</span>
            {[60000, 120000, 180000].map(ms => (
              <button key={ms} onClick={() => { if (allowTap()) getNet().setDiscussion(ms); }}
                className={`disp px-3 py-1.5 ${shortH ? 'min-h-[30px]' : 'min-h-[36px]'} rounded-full font-extrabold text-sm push ${pub!.discussionMs === ms ? 'bg-[#2B2016] text-[#FFF3CF] hard-xs' : 'bg-white hard-xs'}`}>
                {ms / 60000}:00
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Night step tabs (mockup): only the steps this game actually has, in
  // night order; the current step is filled with its role color.
  const nightSteps = (): { key: string; label: string; color: string }[] => {
    const steps: { key: string; label: string; color: string }[] = [];
    if (pub?.pendingHunterShot || pub?.nightStep === 'hunter' || roleTable(pub?.players.length ?? 0, pub?.roleOverrides ?? {}).some(t => t.role === 'hunter')) steps.push({ key: 'hunter', label: d.stepHunterShort, color: '#B45309' });
    steps.push({ key: 'wolves', label: d.stepWolfShort, color: '#C23B32' });
    steps.push({ key: 'seer', label: d.stepSeerShort, color: '#2E7CD6' });
    steps.push({ key: 'guardian', label: d.stepGuardShort, color: '#0E7C6B' });
    if (roleTable(pub?.players.length ?? 0, pub?.roleOverrides ?? {}).some(t => t.role === 'witch')) steps.push({ key: 'witch', label: d.stepWitchShort, color: '#7C4DBD' });
    return steps;
  };

  const chatAside = pub && phase === 'day' && (
    <aside className="hidden lg:flex flex-col min-h-0">
      <div className="card-cream p-3 flex flex-col flex-1 min-h-0">
        <div className="disp font-extrabold text-lg mb-2">{d.villageChat}</div>
        <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={WOLF_REACTIONS} readOnly={!!amDead} />
        {amDead
          ? <p className="text-center font-extrabold text-[#8A7B63] mt-3">{d.deadSpectate}</p>
          : pub!.dayReady.includes(joined.playerId) || optReadyVote
          ? <p className="text-center font-extrabold text-[#0E7C6B] mt-3">{d.readyVoteDone}</p>
          : <button className={`${BTN} btn-dark w-full mt-3`} onClick={() => { setOptReadyVote(true); pendingRef.current.readyVote = { kind: 'readyVote' }; getNet().readyVote(); }}>
            {d.readyVoteBtn}
          </button>}
        <p className="text-center font-bold text-[#8A7B63] text-sm mt-2">{d.readyVoteOf(pub!.dayReady.length, pub!.players.filter(p => p.connected && p.alive).length)}</p>
        {joined.isHost && (
          <button className="disp w-full text-center font-extrabold text-sm text-[#C23B32] mt-1" onClick={() => getNet().toVoting()}>{d.toVote}</button>
        )}
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (phase === 'lobby' || phase === 'day') && (
    <button className="lg:hidden w-full text-left bg-[#FFFBef] hard-sm rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#5C4B33] shrink-0">{lastChat.fromName}: </span>
      <span className="font-bold text-sm truncate flex-1 min-w-0">{chatPreview(d, lastChat.text, WOLF_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  // Wolves-only night chat, shared by the desktop aside and the phone
  // toggle below (the aside alone was hidden lg:flex, so phones had no
  // way into the wolf chat at all).
  const WolfChatBox = ({ tall }: { tall?: boolean }) => (
    <div className="bg-[#1D1D38] border-2 border-[#3D3D63] rounded-[28px] p-4 flex flex-col flex-1 min-h-0">
      <div className="disp font-extrabold text-lg text-[#FFF3CF] mb-2">{d.wolfChatTitle}</div>
      <div className={`flex-1 overflow-auto space-y-2 ${tall ? 'min-h-[200px]' : 'max-h-[220px] min-h-[120px]'}`}>
        {(priv?.wolfChat ?? []).map((m, i) => (
          <div key={i} className={`max-w-[88%] rounded-2xl px-3 py-2 font-bold text-sm leading-snug ${m.fromId === joined!.playerId ? 'ml-auto bg-[#C23B32] text-white' : 'bg-[#3D3D63] text-[#FFF3CF]'}`}>
            {m.fromId !== joined!.playerId && <span className="text-[#F5B02E]">{m.fromName}: </span>}{m.text}
          </div>
        ))}
        {!(priv?.wolfChat?.length) && <p className="text-[#B9BCE0] font-bold text-sm">{lang === 'vi' ? 'Bàn với đồng bọn xem tối nay ăn ai…' : 'Plan tonight’s victim with your fellow wolves…'}</p>}
      </div>
      <div className="flex gap-2 mt-3">
        <input className="flex-1 min-w-0 px-3 py-2.5 font-bold bg-[#23233F] border-2 border-[#3D3D63] rounded-2xl text-[#FFF3CF] placeholder:text-[#7C83B8] outline-none" placeholder={d.wolfChatPh}
          value={wolfChatText} maxLength={300} onChange={e => setWolfChatText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && wolfChatText.trim()) { getNet().wolfChat(wolfChatText.trim()); setWolfChatText(''); } }} />
        <button title={d.send} aria-label={d.send} className="disp px-3.5 py-2.5 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016]" onClick={() => { if (wolfChatText.trim()) { getNet().wolfChat(wolfChatText.trim()); setWolfChatText(''); } }}>➤</button>
      </div>
    </div>
  );

  return (
    <div data-phase={phase} className={`min-h-dvh ${tone === 'navy' ? 'bg-[#15122B] text-[#FFF3CF]' : 'bg-[#FFF3CF] text-[#2B2016]'} transition-colors duration-[800ms]`}>
      {/* D5: TopBar stays (voice controls live there) but the top area is
       *  compacted — tighter container padding and an icon-only back link.
       *  (TopBar's own 44px chips live in platform/ui.tsx, not this file.) */}
      <div className={`max-w-3xl lg:max-w-6xl mx-auto px-3 ${shortH ? 'py-1' : 'py-2'}`}>
        <TopBar logo={<WolfAvatar seed="logo" size={30} state="wolf" />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase !== 'lobby' && (<button aria-label={d.backToHub} title={d.backToHub} className={`disp font-extrabold text-[#F5B02E] text-xl leading-none ${shortH ? 'mb-0' : 'mb-1'} px-1`} onClick={() => { location.href = location.pathname; }}>‹</button>)}
        {phase !== 'roleReveal' && secretBar}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div>
            <div className={`flex items-center gap-3 ${shortH ? 'mb-1' : 'mb-1.5'}`}>
              <button aria-label={d.backToHub} title={d.backToHub} className="w-10 h-10 flex-none rounded-2xl bg-[#FFFBef] hard-xs push font-extrabold text-xl text-[#2B2016]" onClick={() => { location.href = location.pathname; }}>‹</button>
              <div className="min-w-0">
                <h2 className="disp font-extrabold text-xl sm:text-2xl leading-none">{d.title} · {d.lobby}</h2>
                {!shortH && <p className="font-bold text-[#8A7B63] text-sm mt-1">{d.waiting}</p>}
              </div>
              <span className="flex-1" />
              {/* desktop: bare code tiles in the header row (no dark bar) */}
              <div className="hidden md:flex gap-1.5 flex-none">
                {pub!.roomCode.split('').map((c, i) => (
                  <span key={i} className="w-9 h-10 rounded-lg bg-[#FFFBef] text-[#2B2016] font-extrabold text-xl flex items-center justify-center hard-xs">{c}</span>
                ))}
              </div>
            </div>
            {/* room code bar: dark navy, tiles + copy link (mobile only; desktop uses bare tiles above) */}
            <div className={`bg-[#15122B] rounded-[20px] px-4 ${shortH ? 'py-0.5' : 'py-1'} flex items-center gap-3 hard md:hidden`}>
              <div className="min-w-0">
                <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                <div className="flex gap-1.5 mt-1" data-testid="room-code">
                  {pub!.roomCode.split('').map((c, i) => (
                    <span key={i} className={`${shortH ? 'w-6 h-6 text-base' : 'w-7 h-7 sm:w-9 sm:h-10 text-lg sm:text-xl'} rounded-lg bg-[#FFFBef] text-[#2B2016] font-extrabold flex items-center justify-center`}>{c}</span>
                  ))}
                </div>
              </div>
              <span className="flex-1" />
              <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=ma-soi&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? <span className="inline-flex items-center gap-1"><IcoCheck size={13} /> {d.copied}</span> : d.copyLink}</button>
            </div>
            <div className={`md:grid md:grid-cols-[1fr_300px] lg:grid-cols-[1fr_340px] md:gap-3 lg:gap-4 ${shortH ? 'mt-1.5' : 'mt-2'}`}>
              <div className="lg:card-cream lg:p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className={`disp font-extrabold ${shortH ? 'text-base' : 'text-lg'}`}>{d.players}</h3>
                  <span className="font-bold text-[#8A7B63] text-sm">{connected}/12 · {d.needAtLeast(MIN_PLAYERS)}</span>
                </div>
                <PlayerGrid variant="lobby" />
                {joined.isHost && <p className="font-bold text-[#8A7B63] text-sm hidden lg:block">{d.kickHint}</p>}
                {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                  <div className="mt-1.5">
                    <button data-testid="add-bot" className={`${BTN} btn-dark w-full !py-2.5`} disabled={botAdding} onClick={() => { setBotAdding(true); getNet().nightAction('addBot'); }}>{d.addBot}</button>
                  </div>
                )}
                <div className="mt-1.5 md:hidden">
                  <RoleSettings showSummary showDiscussion collapsible open={roleSettingsOpen} onToggle={() => setRoleSettingsOpen(o => !o)} />
                  {!joined.isHost && (
                    <div className="mt-2">
                      <div className="disp font-extrabold text-sm">{d.rolesPreview(connected)}</div>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {roleTable(connected, pub?.roleOverrides ?? {}).map(t => (
                          <RoleChip key={t.role} d={d} role={t.role} count={t.count} />
                        ))}
                      </div>
                      {/* M4: non-hosts see the discussion time too (read-only). */}
                      <p className="font-bold text-[#8A7B63] text-sm mt-1.5">{d.discussionTime}: <span className="text-[#2B2016]">{(pub!.discussionMs / 60000)}:00</span></p>
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-2 lg:mt-0">
                <div className="hidden md:block card-cream md:p-3 lg:p-5">
                  <div className="disp font-extrabold text-xl">{d.rolesPreview(connected)}</div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {roleTable(connected, pub?.roleOverrides ?? {}).map(t => (
                      <RoleChip key={t.role} d={d} role={t.role} count={t.count} />
                    ))}
                  </div>
                  <RoleSettings />
                  {joined.isHost && (
                    <div className="hidden lg:block mt-4">
                      <span className="font-extrabold text-sm">{d.discussionTime}:</span>
                      <div className="flex gap-2 mt-2">
                        {[60000, 120000, 180000].map(ms => (
                          <button key={ms} onClick={() => getNet().setDiscussion(ms)}
                            className={`disp px-3 py-1.5 rounded-full font-extrabold text-sm push ${pub!.discussionMs === ms ? 'bg-[#F5B02E] text-[#2B2016] hard-xs' : 'bg-white hard-xs'}`}>
                            {ms / 60000}:00
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {joined.isHost ? (
                  <>
                    <button data-testid="start-game" className={`${BTN} btn-amber w-full ${shortH ? 'mt-1 !py-2' : 'mt-2 !py-2.5'}`} disabled={connected < MIN_PLAYERS}
                      onClick={() => { setError(''); getNet().startGame(); }}>▶ {d.start}</button>
                    {connected < MIN_PLAYERS && <p className="text-center font-bold text-red-600 text-sm mt-2">{d.need6}</p>}
                  </>
                ) : (
                  <p className="text-center font-bold text-[#8A7B63] mt-4">{d.waiting}</p>
                )}
                <button className={`${BTN} bg-[#FFFBef] text-[#C23B32] w-full mt-1.5 ${shortH ? '!py-2' : '!py-2.5'}`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
              </div>
            </div>
            {chatPreviewBar}
          </div>
        )}

        {phase === 'roleReveal' && (
          <div className="max-w-md mx-auto text-center">
            <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.revealKicker}</p>
            <p className="text-[#B9BCE0] font-bold text-sm mt-1">{d.revealCover}</p>
            <div className="mt-4 anim-card-flip flex justify-center">
              <RoleCard
                color={ROLE_STRONG[priv?.myRole ?? 'villager']}
                title={roleLabel(d, priv?.myRole)}
                sub={priv?.myRole === 'wolf' ? d.factionWolves : d.factionVillagers}
                artKey={priv?.myRole ?? 'villager'}
                ability={priv?.myRole ? d[priv.myRole + 'Desc' as keyof typeof d] as string : ''}
                size="lg" />
            </div>
            {priv?.myRole === 'wolf' && priv.wolfTeam.length > 1 && (
              <p className="text-[#F87171] font-bold mt-3">{d.wolfTeammates}: {priv.wolfTeam.filter(w => w.id !== joined.playerId).map(w => w.name).join(', ')}</p>
            )}
            {pub!.revealReady.includes(joined.playerId) || optReady
              ? <p className="text-center font-extrabold text-[#0E7C6B] mt-5">{d.imReady}</p>
              : <button className={`${BTN} btn-amber w-full mt-5 flex items-center justify-center gap-2`} onClick={() => { setOptReady(true); pendingRef.current.ready = { kind: 'ready' }; getNet().ready(); }}>
                <IcoCheck size={18} /> {d.imReady}
              </button>}
            <div className="flex items-center justify-center gap-1.5 mt-3">
              {Array.from({ length: connected }).map((_, i) => (
                <TurnDot key={i} state={i < pub!.revealReady.length ? 'done' : 'idle'} size={18} label={i < pub!.revealReady.length ? d.imReady : d.readyOf(pub!.revealReady.length, connected)} />
              ))}
              <span className="text-[#B9BCE0] font-bold text-sm ml-2">{d.readyOf(pub!.revealReady.length, connected)}</span>
            </div>
            {joined.isHost && <button className="disp font-extrabold text-sm text-[#F5B02E] mt-2 underline" onClick={() => getNet().beginNight()}>{d.forceNight}</button>}
          </div>
        )}

        {phase === 'night' && (
          <div className="lg:max-w-6xl mx-auto">
            {/* Redesign 2026-12-02 (design MaSoi-Night laptop): step tabs
                and timer share the title row on laptop; on phones the
                tabs wrap to their own row under the title. */}
            <div className={`flex flex-wrap items-start gap-x-3 ${shortH ? 'gap-y-1.5 mb-1.5' : 'gap-y-2 mb-2'}`}>
              <div className="order-1">
                <h2 className={`disp font-extrabold ${shortH ? 'text-xl' : 'text-2xl sm:text-3xl'} text-[#FFF3CF] leading-none`}><span key={`ms-night-${pub!.night}`} className="anim-phase-orb mr-2 inline-flex align-[-4px]"><MoonMark size={26} /></span>{d.night} {pub!.night}</h2>
                <p className={`text-[#B9BCE0] font-bold ${shortH ? 'text-xs mt-0.5' : 'mt-1'}`}>{nightStepTitle}</p>
              </div>
              <div className="order-3 w-full lg:order-2 lg:w-auto lg:ml-auto flex gap-1.5 flex-wrap lg:pt-1">
                {nightSteps().map(st => {
                  const active = pub!.nightStep === st.key;
                  return (
                    <span key={st.key} data-testid={`night-step-${st.key}`} data-active={active ? '1' : '0'} className={`disp px-2.5 ${shortH ? 'py-0.5' : 'py-1'} rounded-full font-extrabold text-xs sm:text-sm border-2 ${active ? 'text-white' : 'bg-transparent border-[#3D3D63] text-[#B9BCE0]'}`}
                      style={active ? { background: st.color, borderColor: st.color } : undefined}>{st.label}</span>
                  );
                })}
              </div>
              <div className="order-2 lg:order-3 ml-auto lg:ml-0 flex items-center gap-2 flex-none">
                {amWolf && (
                  <button title={d.wolfChatTitle} aria-label={d.wolfChatTitle} className="lg:hidden relative disp px-3 py-2 rounded-full font-extrabold text-sm bg-[#23233F] border-2 border-[#3D3D63] text-[#FFF3CF] push" onClick={() => setWolfChatOpen(o => !o)}>
                    <span className="inline-flex align-[-3px]"><WolfAvatar seed="wolf-chat" size={18} state="wolf" /></span>{wolfChatOpen ? ' ▾' : ' ▸'}
                    {(priv?.wolfChat?.length ?? 0) > 0 && <span className="absolute -top-1.5 -right-1.5 bg-[#C23B32] text-white text-[11px] font-extrabold rounded-full min-w-5 h-5 px-1 flex items-center justify-center border-2 border-[#15122B]">{priv!.wolfChat.length}</span>}
                  </button>
                )}
                <TimerPill endsAt={pub!.nightEndsAt} dark muted={muted} />
              </div>
            </div>
            <div className={amWolf ? 'lg:grid lg:grid-cols-[1fr_340px] lg:gap-4' : 'max-w-3xl mx-auto'}>
              <div key={pub!.nightStep} className="anim-enter">
                {/* Redesign 2026-12-02 BUG FIX: the hunter branch must come
                    BEFORE amDead — a hunter who just died is dead by
                    definition, so the spectate branch swallowed the shot
                    UI and a human hunter could never shoot (only bots
                    could). Probe caught it: hunter step expired unshot. */}
                {pub!.nightStep === 'hunter' && amHunter ? (
                  <div ref={hunterBoxRef} className={`bg-[#1D1D38] border-2 border-[#3D3D63] rounded-[28px] ${shortH ? 'p-2' : 'p-3'}`}>
                    <p className="font-extrabold text-[#FFF3CF] text-base sm:text-lg">{d.hunterPrompt}</p>
                    <PlayerGrid variant="pick"
                      pickable={p => p.alive}
                      onPick={id => { setNightPick(id); setHunterFlash(true); shake(hunterBoxRef.current, 'medium'); sfx('elim', muted); haptic('play', muted); setTimeout(() => setHunterFlash(false), 650); doNight('hunterShoot', id); }}
                      selectedId={nightPick}
                    />
                    <button className="disp w-full px-5 py-2.5 rounded-2xl font-extrabold hard push bg-[#23233F] text-[#B9BCE0] border-2 border-[#3D3D63]" onClick={() => doNight('hunterPass')}>{d.hunterPass}</button>
                  </div>
                ) : amDead ? (
                  <div className="bg-[#1D1D38] border-2 border-[#3D3D63] rounded-[28px] p-4 text-center">
                    <p className="text-[#B9BCE0] font-bold">{lang === 'vi' ? 'Bạn đã chết — đang theo dõi ván đấu.' : 'You are dead — watching the game.'}</p>
                    <PlayerGrid variant="day" />
                  </div>
                ) : pub!.nightStep === 'wolves' && amWolf ? (
                  <div className={`bg-[#1D1D38] border-2 border-[#3D3D63] rounded-[28px] ${shortH ? 'p-2.5' : 'p-3'}`}>
                    <p className="font-extrabold text-[#FFF3CF] text-base sm:text-lg">{d.wolfPrompt}</p>
                    {priv!.wolfTeam.filter(w => w.id !== joined.playerId && w.alive).length > 0 && (
                      <p className="text-[#B9BCE0] font-bold text-sm mt-1 truncate">{priv!.wolfTeam.filter(w => w.id !== joined.playerId && w.alive).map(w => {
                        const pick = priv!.wolfPicks.find(x => x.id === w.id);
                        return pick ? d.matePicking(w.name, playerName(pick.targetId)) : `${w.name} (${d.looking})`;
                      }).join(' · ')}</p>
                    )}
                    <PlayerGrid variant="pick"
                      pickable={p => p.alive && p.id !== joined.playerId && !priv!.wolfTeam.some(w => w.id === p.id)}
                      onPick={id => {
                        // v58: tap = confirm — no "Chốt lựa chọn" button.
                        // The pick locks at once (engine wolfConfirm), so a
                        // tap can no longer be changed afterwards; the
                        // step still advances on every wolf's pick/pass
                        // via maybeAdvance, exactly as before.
                        if (priv!.wolfConfirmed) return;
                        setNightPick(id); sfx('play', muted); haptic('tap', muted); doNight('wolfPick', id); doNight('wolfConfirm');
                      }}
                      selectedId={nightPick ?? priv!.wolfPick}
                    />
                    {priv!.wolfPick && (
                      <div className="text-center font-bold text-[#FFF3CF] text-sm mb-2">
                        {d.wolfPickMade(playerName(priv!.wolfPick))}
                      </div>
                    )}
                    <button className="disp w-full px-4 py-2.5 rounded-2xl font-extrabold hard push bg-transparent text-[#B9BCE0] border-2 border-[#3D3D63] disabled:opacity-40" disabled={priv!.wolfConfirmed} onClick={() => { setNightPick(null); doNight('wolfPass'); }}>{d.passNoKill}</button>
                  </div>
                ) : pub!.nightStep === 'seer' && amSeer ? (
                  <div className={`bg-[#1D1D38] border-2 border-[#3D3D63] rounded-[28px] ${shortH ? 'p-2.5' : 'p-3'}`}>
                    <p className="font-extrabold text-[#FFF3CF] text-base sm:text-lg">{d.seerPrompt}</p>
                    <PlayerGrid variant="pick"
                      pickable={p => p.alive && p.id !== joined.playerId && !priv!.seerPeeks.some(x => x.targetId === p.id)}
                      onPick={id => { setNightPick(id); sfx('play', muted); haptic('tap', muted); doNight('seerPeek', id); }}
                      selectedId={nightPick}
                    />
                    {priv!.seerPeeks.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {priv!.seerPeeks.map(pk => (
                          <div key={pk.targetId} className="font-bold text-sm text-[#FFF3CF] bg-[#23233F] rounded-xl px-3 py-2">
                            {d.seerResult(playerName(pk.targetId), pk.isWolf)}
                          </div>
                        ))}
                      </div>
                    )}
                    <button className="disp w-full px-5 py-2.5 rounded-2xl font-extrabold hard push bg-[#23233F] text-[#B9BCE0] border-2 border-[#3D3D63] mt-3" onClick={() => doNight('seerPass')}>{d.seerPass}</button>
                  </div>
                ) : pub!.nightStep === 'guardian' && amGuardian ? (
                  <div className={`bg-[#1D1D38] border-2 border-[#3D3D63] rounded-[28px] ${shortH ? 'p-2.5' : 'p-3'}`}>
                    <p className="font-extrabold text-[#FFF3CF] text-base sm:text-lg">{d.guardPrompt}</p>
                    {priv!.guardianLastTarget && <p className="text-[#F5B02E] font-bold text-sm mt-1">{d.guardLast(playerName(priv!.guardianLastTarget))}</p>}
                    <PlayerGrid variant="pick"
                      pickable={p => p.alive && p.id !== priv!.guardianLastTarget}
                      onPick={id => { setNightPick(id); sfx('play', muted); haptic('tap', muted); doNight('guardProtect', id); }}
                      selectedId={nightPick}
                    />
                    {nightPick && <p className="text-center font-bold text-[#0E7C6B] text-sm mb-2">{d.guardDone(playerName(nightPick))}</p>}
                    <button className="disp w-full px-5 py-2.5 rounded-2xl font-extrabold hard push bg-[#23233F] text-[#B9BCE0] border-2 border-[#3D3D63]" onClick={() => doNight('guardPass')}>{d.guardPass}</button>
                  </div>
                ) : pub!.nightStep === 'witch' && amWitch ? (
                  <div className={`bg-[#1D1D38] border-2 border-[#3D3D63] rounded-[28px] ${shortH ? 'p-2.5' : 'p-3'}`}>
                    <div className={`bg-[#2B2140] border-2 border-[#7C4DBD] rounded-2xl ${shortH ? 'p-2' : 'p-3'} flex items-center gap-3`}>
                      <PlayerAvatar avatarId={pub!.players.find(x => x.id === priv!.nightVictim)?.avatar} size={shortH ? 30 : 48} fallback={<MouseAvatar seed={priv!.nightVictim ?? 'witch-none'} size={shortH ? 30 : 48} state="dead" />} />
                      <div className="min-w-0">
                        <div className="text-[#B9BCE0] font-bold text-sm">{d.witchVictimTitle}</div>
                        <div className={`disp font-extrabold ${shortH ? 'text-base' : 'text-xl'} text-[#FFF3CF] truncate`}>{priv!.nightVictim ? playerName(priv!.nightVictim) : d.witchVictimNone}</div>
                      </div>
                    </div>
                    {/* At short viewports Save and Pass share one row above
                        the poison grid — stacked, they pushed the 12-player
                        witch screen ~160px past one screen at 125% zoom. */}
                    {shortH ? (
                      <div className="flex gap-2 mt-2">
                        {priv!.witchSaveLeft && priv!.nightVictim && (
                          <button className={`${BTN} btn-green flex-1 !py-1.5 flex items-center justify-center gap-2`} onClick={() => { sfx('play', muted); haptic('tap', muted); doNight('witchSave'); }}><IcoHeart size={18} /> {d.witchSaveBtn}</button>
                        )}
                        <button className="disp flex-1 px-4 py-1.5 rounded-2xl font-extrabold hard push bg-[#23233F] text-[#B9BCE0] border-2 border-[#3D3D63]" onClick={() => doNight('witchPass')}>{d.witchPass}</button>
                      </div>
                    ) : (
                      priv!.witchSaveLeft && priv!.nightVictim && (
                        <button className={`${BTN} btn-green w-full mt-3 flex items-center justify-center gap-2`} onClick={() => { sfx('play', muted); haptic('tap', muted); doNight('witchSave'); }}><IcoHeart size={18} /> {d.witchSaveBtn}</button>
                      )
                    )}
                    {priv!.witchKillLeft && (
                      <>
                        <p className={`font-extrabold text-[#FFF3CF] ${shortH ? 'mt-1.5 text-sm' : 'mt-4'} mb-1 flex items-center gap-1.5`}><span className="flex-none w-5 h-5 rounded-full flex items-center justify-center" style={{ background: ROLE_STRONG.witch }}><RoleGlyph artKey="witch" size={13} /></span>{d.witchKillBtn}</p>
                        <PlayerGrid variant="pick"
                          pickable={p => p.alive && p.id !== joined.playerId}
                          onPick={id => { setNightPick(id); sfx('play', muted); haptic('tap', muted); doNight('witchKill', id); }}
                          selectedId={nightPick}
                        />
                      </>
                    )}
                    {!priv!.witchSaveLeft && !priv!.witchKillLeft && (
                      <p className="text-[#B9BCE0] font-bold mt-3">{d.witchNoPotions}</p>
                    )}
                    {!shortH && <button className="disp w-full px-5 py-2.5 rounded-2xl font-extrabold hard push bg-[#23233F] text-[#B9BCE0] border-2 border-[#3D3D63] mt-3" onClick={() => doNight('witchPass')}>{d.witchPass}</button>}
                  </div>
                ) : (
                  <div className="bg-[#1D1D38] border-2 border-[#3D3D63] rounded-[28px] p-4 text-center">
                    <div className="mb-2 flex justify-center"><span key={`ms-sleep-${pub!.night}`} className="anim-phase-orb inline-block"><MoonMark size={56} /></span></div>
                    <p className="text-[#FFF3CF] font-extrabold text-xl">{d.sleeping}</p>
                  </div>
                )}
              </div>
              {amWolf && (
                <aside className="hidden lg:flex flex-col min-h-0 mt-4 lg:mt-0">
                  <WolfChatBox tall />
                </aside>
              )}
              {amWolf && wolfChatOpen && (
                <div className="lg:hidden mt-3">
                  <WolfChatBox />
                </div>
              )}
            </div>
          </div>
        )}

        {phase === 'day' && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span key={`ms-day-${pub!.night}`} className={`anim-phase-orb ${shortH ? 'w-9 h-9' : 'w-12 h-12'} flex-none rounded-full bg-[#F5B02E] hard-xs flex items-center justify-center`}>
                  <svg width={shortH ? 22 : 30} height={shortH ? 22 : 30} viewBox="0 0 100 100" aria-hidden>
                    <circle cx="50" cy="50" r="22" fill="#2B2016" />
                    <g stroke="#2B2016" strokeWidth="7" strokeLinecap="round">
                      <path d="M50 8 V20 M50 80 V92 M8 50 H20 M80 50 H92 M20 20 L28 28 M72 72 L80 80 M80 20 L72 28 M28 72 L20 80" />
                    </g>
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className={`disp font-extrabold ${shortH ? 'text-xl' : 'text-2xl'} leading-none`}>{d.day} · {d.dayNum(pub!.night)}</h2>
                  {!shortH && <p className="font-bold text-[#8A7B63] text-sm mt-1">{d.discussSub}</p>}
                </div>
                <TimerPill endsAt={pub!.discussionEndsAt} muted={muted} />
              </div>
              {(pub!.nightDeaths.length > 0 || pub!.lastVoteOut || pub!.voteTie) ? (
                <div ref={deadCardRef} data-testid="morning-card" className={shortH ? 'card-cream p-2.5' : CARD}>
                  {pub!.nightDeaths.length > 0 ? (<>
                    <p className="font-extrabold">{d.diedLastNight}</p>
                    <div className="grid sm:grid-cols-2 gap-2 mt-2">
                      {pub!.nightDeaths.map((x, di) => (
                        <div key={x.id} className={`flex items-center gap-2 bg-white hard-sm rounded-2xl px-3 ${shortH ? 'py-1.5' : 'py-2'} ${deadAnimIds.includes(x.id) ? 'anim-dead-fall' : 'anim-slide-up'}`} style={{ animationDelay: stagger(di) }}>
                          <PlayerAvatar avatarId={pub!.players.find(pp => pp.id === x.id)?.avatar} size={shortH ? 32 : 40} fallback={<MouseAvatar seed={x.id} size={shortH ? 32 : 40} state="dead" />} />
                          <div className="font-bold min-w-0 truncate">{x.name}</div>
                        </div>
                      ))}
                    </div>
                  </>) : (
                    <p className="font-extrabold text-[#0E7C6B]">{d.peacefulNight}</p>
                  )}
                  {pub!.lastVoteOut && <p className="font-bold text-[#8A7B63] mt-2">{d.votedOutYesterday(pub!.lastVoteOut.name)}</p>}
                  {pub!.voteTie && <p className="font-bold text-[#8A7B63] mt-2">{d.voteTieYesterday}</p>}
                </div>
              ) : (
                <p className="font-extrabold mt-1 text-[#0E7C6B]">{d.peacefulNight}</p>
              )}
              {!shortH && <p className="font-extrabold text-lg mt-4">{d.discuss}</p>}
              <PlayerGrid variant="day" />
              <div className="lg:hidden">
                {amDead
                  ? <p className="text-center font-extrabold text-[#8A7B63] mt-2">{d.deadSpectate}</p>
                  : pub!.dayReady.includes(joined.playerId) || optReadyVote
                  ? <p className="text-center font-extrabold text-[#0E7C6B] mt-2">{d.readyVoteDone}</p>
                  : <button className={`${BTN} btn-dark w-full mt-2`} onClick={() => { setOptReadyVote(true); pendingRef.current.readyVote = { kind: 'readyVote' }; getNet().readyVote(); }}>
                    {d.readyVoteBtn}
                  </button>}
                <p className="text-center font-bold text-[#8A7B63] text-sm mt-2">{d.readyVoteOf(pub!.dayReady.length, pub!.players.filter(p => p.connected && p.alive).length)}</p>
                {joined.isHost && (
                  <button className="disp w-full text-center font-extrabold text-sm text-[#C23B32] mt-1" onClick={() => getNet().toVoting()}>{d.toVote}</button>
                )}
              </div>
              {chatPreviewBar}
            </div>
            {chatAside}
          </div>
        )}

        {phase === 'voting' && (
          <div className="max-w-3xl mx-auto">
            <div className={`flex items-center gap-3 ${shortH ? 'mb-1.5' : 'mb-2'}`}>
              <span className={`${shortH ? 'w-8 h-8' : 'w-10 h-10'} flex-none rounded-full bg-[#C23B32] hard-xs flex items-center justify-center overflow-hidden`}>
                <WolfAvatar seed="vote-icon" size={shortH ? 28 : 36} state="wolf" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className={`disp font-extrabold ${shortH ? 'text-lg' : 'text-xl sm:text-2xl'} leading-none`}>{d.voting}</h2>
                <p className="font-bold text-[#8A7B63] text-xs sm:text-sm mt-1"><RollingNumber value={pub!.players.filter(p => p.alive && p.hasVoted).length} ms={450} />/{pub!.players.filter(p => p.alive).length} {d.votedCountSuffix}</p>
              </div>
              <TimerPill endsAt={pub!.voteEndsAt} muted={muted} />
            </div>
            {amDead ? (
              <div className={`card-cream ${shortH ? 'p-2' : 'p-2.5 sm:p-3'}`}>
                <p className="text-center font-extrabold text-lg">{d.deadSpectate}</p>
                <PlayerGrid variant="vote" />
              </div>
            ) : (
              <div className={`card-cream ${shortH ? 'p-2' : 'p-2.5 sm:p-3'}`}>
                <PlayerGrid variant="vote"
                  pickable={p => p.alive && p.id !== joined.playerId}
                  onPick={id => doVote(id)}
                />
                {((me?.hasVoted && priv?.myVote) || optVote) && <p className="text-center font-extrabold text-[#0E7C6B] text-xs mt-1.5">{d.votedFor(playerName(priv?.myVote || optVote))}</p>}
              </div>
            )}
          </div>
        )}

        {phase === 'results' && (
          <div className="lg:max-w-6xl mx-auto">
            <p className="disp text-center font-extrabold tracking-[0.22em] text-[#F5B02E] text-xs mt-1">{d.results.toUpperCase()}</p>
            <h2 data-testid="results-title" className={`disp font-extrabold ${shortH ? 'text-xl' : 'text-3xl'} text-center text-[#FFF3CF] leading-tight`}>
              {pub!.winner === 'wolves' ? d.wolvesWin : d.villagersWin}
            </h2>
            <p className={`text-center text-[#B9BCE0] font-bold ${shortH ? 'text-sm mt-0.5' : 'mt-1'}`}>{pub!.winner === 'wolves' ? d.wolvesWinSub : d.villagersWinSub}</p>
            <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-4 mt-2 lg:mt-4">
              <PlayerGrid variant="results" />
              <div className={`grid grid-cols-2 lg:grid-cols-1 ${shortH ? 'gap-2 mt-2' : 'gap-3 mt-3'} lg:mt-0`}>
                {pub!.players.some(p => (p.wins ?? 0) > 0) && (
                  <div className={`card-cream ${shortH ? 'p-1.5' : 'p-3'} text-[#2B2016]`}>
                    <div className={`font-extrabold ${shortH ? 'text-xs' : 'text-sm'}`}>{d.standings}</div>
                    <div className={`${shortH ? 'mt-1 space-y-0.5' : 'mt-2 space-y-0.5'}`}>
                      {(() => {
                        const rows = [...pub!.players].filter(p => (p.wins ?? 0) > 0).sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0));
                        const shown = shortH ? rows.slice(0, 5) : rows;
                        return (<>
                          {shown.map(p => (
                            <div key={p.id} className={`flex items-center justify-between font-bold ${shortH ? 'text-xs' : 'text-sm'} leading-tight`}>
                              <span className="truncate">{p.name}</span>
                              <span className="font-extrabold">{p.wins}</span>
                            </div>
                          ))}
                          {rows.length > shown.length && <div className="font-bold text-xs text-[#8A7B63]">{d.standingsMore(rows.length - shown.length)}</div>}
                        </>);
                      })()}
                    </div>
                  </div>
                )}
                {myRecord.w + myRecord.l > 0 && (
                  <div className={`rounded-[20px] border-2 border-[#2B2016] bg-[#FBE3E0] ${shortH ? 'p-2' : 'p-3'} hard-sm`}>
                    <div className="font-extrabold text-sm text-[#C23B32]">{d.recordTitle}</div>
                    <div className={`disp font-extrabold ${shortH ? 'text-base' : 'text-xl'} text-[#2B2016] mt-1`}>{d.recordLine(myRecord.w, myRecord.l)}</div>
                    {priv?.myRole && <div className="font-bold text-sm text-[#C23B32] mt-1">{d.recordAs(roleLabel(d, priv.myRole))}</div>}
                  </div>
                )}
                <div className="col-span-2 lg:col-span-1 flex gap-2 lg:flex-col">
                  <button className={`disp flex-1 px-3 ${shortH ? 'py-1' : 'py-1.5'} rounded-2xl font-extrabold hard push bg-[#FFFBef] text-[#2B2016] whitespace-nowrap`} onClick={doShare}>
                    {shareCopied ? <span className="inline-flex items-center gap-1"><IcoCheck size={13} /> {d.copied}</span> : d.shareResults}
                  </button>
                  {joined.isHost ? (
                    <button className={`disp flex-1 px-3 ${shortH ? 'py-1' : 'py-1.5'} rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] whitespace-nowrap`} onClick={() => getNet().playAgain()}>{d.playAgain}</button>
                  ) : (
                    <p className="flex-1 min-w-0 text-center font-bold text-[#B9BCE0] self-center text-[13px] leading-tight truncate">{d.waiting}</p>
                  )}
                </div>
              </div>
            </div>
            {chatPreviewBar}
          </div>
        )}
      </div>
      {hunterFlash && <div className="anim-red-flash pointer-events-none fixed inset-0 z-50 bg-[#C23B32]" aria-hidden="true" />}
      {chatSheet && pub && <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={WOLF_REACTIONS} readOnly={!!amDead && phase === 'day'} />}
      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} playerCount={pub?.players.length ?? 8} overrides={pub?.roleOverrides ?? {}} />}
    </div>
  );
}
