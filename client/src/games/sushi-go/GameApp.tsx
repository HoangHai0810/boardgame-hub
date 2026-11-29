import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton } from '../../platform/ui';
import { CatAvatar } from '../../platform/avatars';
import { PlayerAvatar, fanLayout, fanFrameH } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS } from '../../../../games/sushi-go/logic';
import type { Card, Kind } from '../../../../games/sushi-go/logic';

const SESSION_KEY = 'ct_guest_session:sushi-go';
const SUSHI_REACTIONS = ['🍣', '🍮', '🥢', '🤔', '👍', '😋', '🔥', '😹'];

const AVATAR_BG = ['bg-rose-100', 'bg-sky-100', 'bg-lime-100', 'bg-violet-100', 'bg-amber-100', 'bg-teal-100', 'bg-pink-100', 'bg-indigo-100'];
const avatarBg = (id: string) => AVATAR_BG[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_BG.length];
// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second (A3).
function TimerPill({ endsAt, dark = false }: { endsAt: number | null | undefined; dark?: boolean }) {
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base ${dark ? 'bg-[#23233F] border-2 border-[#3D3D63] text-[#FFB020]' : 'bg-[#FFFBef] hard-xs text-[#2B2016]'}`}>🕐 {label}</span>;
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const CARD = 'card-cream p-4 sm:p-5';

/* ---------- Sushi Go! cards: flat SVG food illustrations per kind
 *  (same approach as MeoCard / Coup portraits — characteristic art,
 *  readable at card size), on a coloured top with a cream ability box. */
const CARD_COLORS: Record<Kind, string> = {
  tempura: '#E8821E', sashimi: '#E14B6A', dumpling: '#D9A441',
  maki1: '#B3402E', maki2: '#B3402E', maki3: '#B3402E',
  salmon: '#F08A24', squid: '#E88BB0', egg: '#E9C53D',
  pudding: '#C98A4B', wasabi: '#5B9E2E', chopsticks: '#8A5A2B',
};
function MakiRoll({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#1F2937" stroke="#111827" strokeWidth="2" />
      <circle cx={cx} cy={cy} r={r * 0.72} fill="#FFFBEB" />
      <circle cx={cx} cy={cy} r={r * 0.4} fill="#FB923C" />
      <circle cx={cx} cy={cy} r={r * 0.16} fill="#65A30D" />
    </g>
  );
}
function NigiriBase({ top, stripe }: { top: string; stripe?: string }) {
  return (
    <g>
      <rect x="16" y="58" width="68" height="26" rx="7" fill="#FFFBEB" stroke="#D6C9A8" strokeWidth="2" />
      <path d="M22 62 h56 M22 70 h56 M22 78 h56" stroke="#E5DCC0" strokeWidth="2" />
      <rect x="14" y="36" width="72" height="24" rx="10" fill={top} stroke="rgba(43,32,22,0.35)" strokeWidth="2" />
      {stripe && <path d="M28 38 L36 58 M46 38 L54 58 M64 38 L72 58" stroke={stripe} strokeWidth="4" strokeLinecap="round" />}
    </g>
  );
}
function SushiArt({ kind, size = 44 }: { kind: Kind; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 100 100', 'aria-hidden': true } as const;
  if (kind === 'tempura') return (
    <svg {...common}>
      <path d="M16 66 Q20 30 52 24 Q80 22 86 48 Q88 64 74 68 Q48 74 28 72 Q16 72 16 66 Z" fill="#F59E0B" stroke="#B45309" strokeWidth="3" strokeLinejoin="round" />
      <path d="M34 34 Q38 50 34 66 M52 28 Q56 48 52 70 M68 30 Q72 48 68 66" fill="none" stroke="#FDE68A" strokeWidth="3" strokeLinecap="round" />
      <path d="M84 48 L94 40 M84 54 L96 52 M84 60 L94 66" stroke="#FDE68A" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
  if (kind === 'sashimi') return (
    <svg {...common}>
      <g stroke="#BE123C" strokeWidth="2" strokeLinejoin="round">
        <rect x="14" y="34" width="20" height="40" rx="8" fill="#FB7185" transform="rotate(-14 24 54)" />
        <rect x="38" y="28" width="20" height="44" rx="8" fill="#F43F5E" transform="rotate(0 48 50)" />
        <rect x="62" y="34" width="20" height="40" rx="8" fill="#FB7185" transform="rotate(14 72 54)" />
      </g>
      <path d="M24 42 L30 66 M48 36 L48 64 M72 42 L66 66" stroke="#FFE4E6" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
  if (kind === 'dumpling') return (
    <svg {...common}>
      <path d="M14 62 Q50 18 86 62 Q86 74 72 74 L28 74 Q14 74 14 62 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="3" strokeLinejoin="round" />
      <path d="M30 48 Q34 38 40 34 M46 40 Q50 30 56 28 M62 40 Q68 32 74 30" fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M28 62 Q50 70 72 62" fill="none" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
  if (kind === 'maki1') return (<svg {...common}><MakiRoll cx={50} cy={52} r={34} /></svg>);
  if (kind === 'maki2') return (
    <svg {...common}>
      <MakiRoll cx={32} cy={52} r={26} /><MakiRoll cx={70} cy={52} r={26} />
    </svg>
  );
  if (kind === 'maki3') return (
    <svg {...common}>
      <MakiRoll cx={30} cy={36} r={22} /><MakiRoll cx={70} cy={36} r={22} /><MakiRoll cx={50} cy={70} r={22} />
    </svg>
  );
  if (kind === 'salmon') return (<svg {...common}><NigiriBase top="#FB923C" stripe="#FFEDD5" /></svg>);
  if (kind === 'squid') return (<svg {...common}><NigiriBase top="#F9A8D4" stripe="#FCE7F3" /></svg>);
  if (kind === 'egg') return (<svg {...common}><NigiriBase top="#FDE047" stripe="#A16207" /></svg>);
  if (kind === 'pudding') return (
    <svg {...common}>
      <path d="M24 44 L76 44 L70 78 Q69 84 62 84 L38 84 Q31 84 30 78 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 44 L76 44 L76 52 Q50 60 24 52 Z" fill="#B45309" />
      <path d="M38 56 Q38 66 34 70 M58 56 Q58 64 62 68" fill="none" stroke="#B45309" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="50" cy="88" rx="30" ry="4" fill="#E5DCC0" />
    </svg>
  );
  if (kind === 'wasabi') return (
    <svg {...common}>
      <path d="M50 22 Q72 22 78 44 Q84 66 66 76 Q50 84 34 76 Q16 66 22 44 Q28 22 50 22 Z" fill="#65A30D" stroke="#3F6212" strokeWidth="3" strokeLinejoin="round" />
      <path d="M38 38 Q44 50 40 64 M54 34 Q60 48 56 66" fill="none" stroke="#3F6212" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M34 30 Q40 26 46 28" fill="none" stroke="#A3E635" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
  // chopsticks
  return (
    <svg {...common}>
      <g strokeLinecap="round">
        <rect x="42" y="10" width="7" height="80" rx="3.5" fill="#D97706" transform="rotate(10 45 50)" />
        <rect x="54" y="10" width="7" height="80" rx="3.5" fill="#B45309" transform="rotate(-8 57 50)" />
      </g>
      <circle cx="50" cy="88" r="5" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
    </svg>
  );
}
const CARD_SHADOW = '0 3px 0 rgba(43,32,22,0.9), 0 10px 22px rgba(0,0,0,0.35)';
function cardLabel(d: any, card: Card): string {
  return card.kind === 'tempura' ? d.cardTempura : card.kind === 'sashimi' ? d.cardSashimi
    : card.kind === 'dumpling' ? d.cardDumpling : card.kind === 'maki1' ? d.cardMaki1
    : card.kind === 'maki2' ? d.cardMaki2 : card.kind === 'maki3' ? d.cardMaki3
    : card.kind === 'salmon' ? d.cardSalmon : card.kind === 'squid' ? d.cardSquid
    : card.kind === 'egg' ? d.cardEgg : card.kind === 'pudding' ? d.cardPudding
    : card.kind === 'wasabi' ? d.cardWasabi : d.cardChopsticks;
}
function cardAbility(d: any, card: Card): string {
  return card.kind === 'tempura' ? d.abTempura : card.kind === 'sashimi' ? d.abSashimi
    : card.kind === 'dumpling' ? d.abDumpling : card.kind === 'maki1' ? d.abMaki1
    : card.kind === 'maki2' ? d.abMaki2 : card.kind === 'maki3' ? d.abMaki3
    : card.kind === 'salmon' ? d.abSalmon : card.kind === 'squid' ? d.abSquid
    : card.kind === 'egg' ? d.abEgg : card.kind === 'pudding' ? d.abPudding
    : card.kind === 'wasabi' ? d.abWasabi : d.abChopsticks;
}
/** All 12 kinds, for the card guide. */
const ALL_KINDS: Kind[] = ['tempura', 'sashimi', 'dumpling', 'maki1', 'maki2', 'maki3', 'salmon', 'squid', 'egg', 'pudding', 'wasabi', 'chopsticks'];
/** A Sushi Go! card in the real-card style (MeoCard's shape, SVG art). */
function SushiCard({ kind, name, ability, size = 'md', dipped = false }: {
  kind: Kind; name: string; ability: string; size?: 'sm' | 'md' | 'lg'; dipped?: boolean;
}) {
  const w = size === 'lg' ? 'w-[118px]' : size === 'sm' ? 'w-[72px]' : 'w-[100px]';
  const artH = size === 'lg' ? 'h-[92px]' : size === 'sm' ? 'h-[58px]' : 'h-[72px]';
  const nameCls = size === 'sm' ? 'text-[10px]' : 'text-[11px]';
  const abCls = size === 'sm' ? 'text-[9px] leading-[1.15]' : 'text-[10px] leading-[1.25]';
  const color = CARD_COLORS[kind];
  return (
    <span className={`relative inline-flex flex-none flex-col overflow-hidden rounded-xl border-[3px] border-[#2B2016] ${w}`} style={{ background: color, boxShadow: CARD_SHADOW }}>
      <span className="flex items-center gap-1 px-1.5 pt-1 pb-0.5">
        <span className="flex-none w-[18px] h-[18px] rounded-full bg-white/25 border border-white/60 flex items-center justify-center overflow-hidden"><SushiArt kind={kind} size={14} /></span>
        <span className={`disp font-extrabold text-white uppercase tracking-wide truncate ${nameCls}`}>{name}</span>
        {dipped && <span className="flex-none ml-auto bg-[#0E9F6E] text-white text-[10px] font-extrabold rounded-full px-1.5 py-px border border-white/70">×3</span>}
      </span>
      <span className={`flex items-center justify-center mx-1.5 rounded-lg overflow-hidden border-2 border-white/70 bg-[#FFFBef] ${artH}`}>
        <SushiArt kind={kind} size={size === 'lg' ? 76 : size === 'sm' ? 44 : 56} />
      </span>
      <span className={`mx-1.5 mt-1 mb-1 rounded-md bg-[#FFFBef] text-[#2B2016] font-bold text-center px-1 py-0.5 line-clamp-2 ${abCls}`}>{ability}</span>
      {size !== 'sm' && (
        <span className="block text-right pr-1.5 pb-0.5 text-[9px] font-extrabold text-white/75 uppercase tracking-wide" style={{ transform: 'rotate(180deg)', transformOrigin: 'center' }}>{name}</span>
      )}
    </span>
  );
}
/** Group a tableau by kind for the compact rows (keeps the dipped flag
 *  per nigiri so a ×3 still reads). */
function groupTableau(tableau: Card[], dipped: string[]) {
  const groups: { kind: Kind; count: number; dippedCount: number }[] = [];
  for (const c of tableau) {
    const g = groups.find(x => x.kind === c.kind);
    if (g) { g.count++; if (dipped.includes(c.id)) g.dippedCount++; }
    else groups.push({ kind: c.kind, count: 1, dippedCount: dipped.includes(c.id) ? 1 : 0 });
  }
  return groups;
}
function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${CARD} max-w-lg w-full max-h-[85vh] overflow-auto`} onClick={e => e.stopPropagation()}>
        <h2 className="text-2xl font-extrabold mb-3">🍣 {d.how}</h2>
        <ol className="space-y-2 text-left text-[15px] leading-snug">
          {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
        </ol>
        <h3 className="disp font-extrabold text-xl mt-5 mb-2">🃏 {d.cardGuide}</h3>
        <div className="space-y-2">
          {ALL_KINDS.map(k => (
            <div key={k} className="flex items-center gap-3 bg-white rounded-2xl border-2 border-[#E5DCC0] p-2">
              <SushiCard kind={k} name={cardLabel(d, { id: '', kind: k } as Card)} ability={cardAbility(d, { id: '', kind: k } as Card)} size="sm" />
              <span className="min-w-0">
                <span className="block disp font-extrabold">{cardLabel(d, { id: '', kind: k } as Card)}</span>
                <span className="block font-bold text-sm text-[#5C4B33] leading-snug">{cardAbility(d, { id: '', kind: k } as Card)}</span>
              </span>
            </div>
          ))}
        </div>
        <button className={`${BTN} btn-amber w-full mt-4`} onClick={onClose}>OK 👍</button>
      </div>
    </div>
  );
}

function Confetti() {
  const colors = ['#FFB020', '#D63A2F', '#0E9F6E', '#2E7CD6', '#7C4DBD', '#FFFBef'];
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

export default function SushiGoApp() {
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
  const [myRecord, setMyRecord] = useState<{ w: number; l: number }>({ w: 0, l: 0 });
  const [shareCopied, setShareCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [useChop, setUseChop] = useState(false);
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);
  const fanRef = useRef<HTMLDivElement>(null);
  const [fanW, setFanW] = useState(358);
  useEffect(() => {
    const el = fanRef.current; if (!el) return;
    const ro = new ResizeObserver(es => { const w = es[0]?.contentRect.width; if (w) setFanW(w); });
    ro.observe(el); return () => ro.disconnect();
  }, [pub?.phase]);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  const recordedRounds = useRef<Set<string>>(new Set());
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
  const myHand = priv?.myHand ?? [];
  const myPick = priv?.myPick ?? null;
  const iPicked = !!myPick;
  const chopAvailable = !!priv?.hasChopsticks && myHand.length >= 2 && !iPicked;
  const maxSelect = useChop && chopAvailable ? 2 : 1;
  const canPickNow = phase === 'playing' && !iPicked && myHand.length > 0;
  const confirmReady = canPickNow && selected.length === maxSelect;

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
      }, 'sushi-go');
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

  // Record the round in my personal session record (once per round).
  const prevPub = useRef<{ phase?: string; round?: number } | null>(null);
  useEffect(() => {
    if (!pub || !joined) return;
    const key = pub.roomCode + ':' + pub.round;
    if (prevPub.current?.phase === 'playing' && pub.phase === 'results' && !recordedRounds.current.has(key)) {
      recordedRounds.current.add(key);
      const won = (pub.winners ?? []).includes(joined.playerId);
      setMyRecord(r => ({ w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1) }));
    }
    if (pub.phase === 'results') sfx((pub.winners ?? []).includes(joined.playerId) ? 'win' : 'lose', muted);
    prevPub.current = { phase: pub.phase, round: pub.round };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // A soft chime when a new pick turn starts (new hand arrived).
  const prevTurn = useRef<number | null>(null);
  useEffect(() => {
    if (pub?.phase === 'playing' && pub.turnCount !== prevTurn.current) {
      if (prevTurn.current !== null) sfx('pop', muted);
      prevTurn.current = pub.turnCount;
      setSelected([]); setUseChop(false);
    }
    if (pub?.phase !== 'playing') prevTurn.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.turnCount, pub?.phase]);

  useEffect(() => { setChatSheet(false); }, [phase]);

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
      }, 'sushi-go', getNet().getBrokerUrl?.());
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

  /* ---------- turn actions ---------- */
  const onCardTap = (c: Card) => {
    if (!canPickNow) return;
    if (selected.includes(c.id)) { setSelected(selected.filter(id => id !== c.id)); return; }
    if (selected.length >= maxSelect) { setSelected([...selected.slice(1 - maxSelect), c.id].slice(-maxSelect)); return; }
    setSelected([...selected, c.id]);
  };
  const doConfirmPick = () => {
    if (!confirmReady) return;
    getNet().nightAction('pickCards', undefined, { cardIds: selected, useChopsticks: useChop && chopAvailable });
    setSelected([]);
  };
  const toggleChop = () => {
    if (!chopAvailable) return;
    const next = !useChop;
    setUseChop(next);
    if (!next && selected.length > 1) setSelected(selected.slice(0, 1));
  };

  /* ---------- shared bits ---------- */
  const tone = phase === 'results' || phase === 'playing' || phase === 'roundEnd' ? 'navy' : 'cream';
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const selectedCards = myHand.filter(c => selected.includes(c.id));
  const selectedCard = selectedCards[0] ?? null;
  const fanSelIdx = selected.length ? myHand.findIndex(c => c.id === selected[0]) : null;
  const fan = fanLayout(myHand.length, 100, fanW, fanSelIdx, 3.4, 1.2, 170);
  const stillPicking = pub ? pub.players.filter(p => !pub.picksMade.includes(p.id)).length : 0;
  const lastRoundScore = pub?.roundScores.length ? pub.roundScores[pub.roundScores.length - 1] : null;
  const rankings = pub ? [...pub.players].sort((a, b) => b.score - a.score) : [];

  const shareText = () => {
    const lines = [`🍣 ${d.title} — ${(pub?.winners ?? []).map(playerName).join(', ')} ${d.winner}`];
    if (myRecord.w + myRecord.l > 0) lines.push('📊 ' + d.recordTitle + ': ' + d.recordLine(myRecord.w, myRecord.l));
    return lines.join('\n');
  };
  const doShare = async () => {
    try { await navigator.clipboard.writeText(shareText()); setShareCopied(true); setTimeout(() => setShareCopied(false), 2000); } catch { /* ignore */ }
  };

  const chatAside = pub && phase === 'playing' && (
    <aside className="hidden lg:flex flex-col min-h-0">
      <div className="card-cream p-3 flex flex-col flex-1 min-h-0">
        <div className="disp font-extrabold text-lg mb-2">💬 {d.chatTitle}</div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={SUSHI_REACTIONS} />
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#FFFBef] hard-sm rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#5C4B33] shrink-0">💬 {lastChat.fromName}: </span>
      <span className="font-bold text-sm truncate flex-1">{chatPreview(d, lastChat.text, SUSHI_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#D63A2F] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing ---------- */
  if (!joined) {
    return (
      <div className="min-h-dvh bg-[#14142B] text-[#2B2016]">
        <div className="max-w-md lg:max-w-5xl mx-auto">
          <div className="flex items-center gap-2 px-3 pt-3">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#23233F] border-2 border-[#3D3D63] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? '🔕' : '🔊'} className="w-11 h-11 push rounded-full bg-[#23233F] border-2 border-[#3D3D63] text-lg flex items-center justify-center" onClick={toggleMuted}>{muted ? '🔕' : '🔊'}</button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#3D3D63] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#FFB020] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#FFB020] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:px-6">
            <div>
              <div className="text-center px-4 pt-6">
                <p className="disp text-[#FFB020] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-none mt-2">{d.title}</h1>
                <p className="text-[#B9BCE0] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <div className="flex justify-center items-end mt-5 -space-x-3">
                <span className="rotate-[-12deg] translate-y-1"><SushiCard kind="maki3" name={d.cardMaki3} ability={d.abMaki3} size="lg" /></span>
                <span className="z-10"><SushiCard kind="salmon" name={d.cardSalmon} ability={d.abSalmon} size="lg" /></span>
                <span className="rotate-[12deg] translate-y-1"><SushiCard kind="pudding" name={d.cardPudding} ability={d.abPudding} size="lg" /></span>
              </div>
            </div>
            <div className="bg-[#FFF3CF] rounded-t-[28px] lg:rounded-[28px] px-4 pt-4 pb-6 mt-5 lg:mt-0">
              <label className="disp font-extrabold text-sm">{d.name}</label>
              <input className="inp w-full px-4 py-3 font-bold mt-1" placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>🍣 {d.create}</button>)}
              {!name.trim() && <p className="text-center font-bold text-[#8A7B63] text-sm mt-2">{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#E5DCC0]" />
                <span className="disp font-extrabold text-xs text-[#8A7B63] tracking-wide">{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#E5DCC0]" />
              </div>)}
              <div className="flex gap-2">
                <input className="inp flex-1 min-w-0 px-4 py-3 font-bold uppercase" placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'btn-amber' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>🚪 {d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#8A7B63] underline" onClick={() => setForceCreate(true)}>＋ {d.create}</button></p>)}
              {status && <p className="text-center font-bold mt-3">{status} <button className="text-red-500 font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}>{d.cancelConnect}</button></p>}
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

  return (
    <div className={`min-h-dvh ${tone === 'navy' ? 'bg-[#14142B] text-[#FFF3CF]' : 'bg-[#FFF3CF] text-[#2B2016]'} transition-colors duration-1000`}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-3">
        <TopBar logo={<span className="text-2xl">🍣</span>} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase !== 'lobby' && (<button className="disp font-extrabold text-[#FFB020] text-sm mb-2" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">🔄 {d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div>
            <div className="flex items-center gap-3 mb-2">
              <button className="w-11 h-11 flex-none rounded-2xl bg-[#FFFBef] hard-xs push font-extrabold text-xl text-[#2B2016]" onClick={() => { location.href = location.pathname; }}>‹</button>
              <div className="min-w-0">
                <h2 className="disp font-extrabold text-xl leading-none">🍣 {d.title} · {d.lobby}</h2>
                <p className="font-bold text-[#8A7B63] text-sm mt-0.5">{d.waiting}</p>
              </div>
              <span className="flex-1" />
              <span className="hidden sm:block font-bold text-[#8A7B63] text-sm">{connected}/{MAX_PLAYERS}</span>
            </div>
            <div className="bg-[#14142B] rounded-[20px] px-4 py-2 flex items-center gap-3 hard">
              <div className="min-w-0">
                <div className="disp text-[#FFB020] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                <div className="flex gap-1.5 mt-1" data-testid="room-code">
                  {pub!.roomCode.split('').map((c, i) => (
                    <span key={i} className="w-8 h-8 sm:w-9 sm:h-10 rounded-lg bg-[#FFFBef] text-[#2B2016] font-extrabold text-xl flex items-center justify-center">{c}</span>
                  ))}
                </div>
              </div>
              <span className="flex-1" />
              <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#FFB020] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=sushi-go&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? `✅ ${d.copied}` : `🔗 ${d.copyLink}`}</button>
            </div>

            <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4 mt-3">
              <div className="card-cream p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="disp font-extrabold text-xl">{d.players}</h3>
                  <span className="font-bold text-[#8A7B63] text-sm">{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                </div>
                <div className="grid grid-cols-4 lg:grid-cols-5 gap-2 my-3">
                  {pub!.players.map(p => (
                    <div key={p.id} className={`rounded-2xl p-1.5 text-center hard-xs ${p.id === joined.playerId ? 'bg-amber-200 ring-4 ring-amber-400' : 'bg-white'}`}>
                      <span className="mx-auto block w-fit"><PlayerAvatar avatarId={p.avatar} size={40} fallback={<CatAvatar seed={p.id} size={40} />} /></span>
                      <span className="block font-bold truncate text-sm mt-0.5 text-[#2B2016]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      {p.isHost && <span className="block text-amber-600 text-xs font-extrabold leading-tight">👑 {d.host}</span>}
                      {!p.connected && <span className="text-red-500 text-xs font-bold"> • {d.offline}</span>}
                      {joined.isHost && p.id !== joined.playerId && (
                        <span role="button" title={d.kick}
                          onClick={() => { getNet().kick(p.id); }}
                          className="inline-block text-xs bg-red-100 text-red-600 font-bold rounded-full px-2 py-0.5 mt-1 cursor-pointer hover:bg-red-200">✖ {d.kick}</span>)}
                    </div>
                  ))}
                  {MAX_PLAYERS - pub!.players.length > 0 && (
                    <div className="rounded-2xl border-2 border-dashed border-[#C9BFA5] px-3 py-1.5 text-center text-[#8A7B63] font-bold text-xs hidden lg:block">{lang === 'vi' ? `Còn ${MAX_PLAYERS - pub!.players.length} chỗ trống` : `${MAX_PLAYERS - pub!.players.length} seats left`}</div>
                  )}
                </div>
                {joined.isHost && <p className="font-bold text-[#8A7B63] text-sm hidden lg:block">{d.kickHint}</p>}
                <button className={`${BTN} bg-[#FFFBef] text-[#D63A2F] w-full mt-2`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>🚪 {d.leave}</button>
              </div>

              {/* Rule options — host only */}
              <div className="card-cream p-3 mt-3 lg:mt-0">
                <h3 className="disp font-extrabold text-xl">{d.rulesTitle}{!joined.isHost && <span className="text-sm font-bold text-[#8A7B63]"> ({d.hostOnlyShort})</span>}</h3>
                <div className="mt-3 space-y-3">
                  <div>
                    <div className="font-extrabold leading-tight">{d.rulePickSeconds}</div>
                    <div className="font-bold text-sm text-[#8A7B63] leading-snug">{d.rulePickSecondsSub}</div>
                    <div className="flex gap-2 mt-2">
                      {([20, 30, 60] as const).map(sec => (
                        <button key={sec} data-testid={`pick-seconds-${sec}`} aria-pressed={pub!.config.pickSeconds === sec}
                          disabled={!joined.isHost}
                          onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { pickSeconds: sec } }); }}
                          className={`disp flex-1 py-2.5 rounded-2xl font-extrabold hard push disabled:opacity-70 ${pub!.config.pickSeconds === sec ? 'bg-[#0E9F6E] text-white' : 'bg-[#FFFBef] text-[#2B2016]'}`}>{sec}s</button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="font-extrabold leading-tight">{d.rulePassRight}</div>
                      <div className="font-bold text-sm text-[#8A7B63] leading-snug">{d.rulePassRightSub}</div>
                    </div>
                    <button
                      data-testid="toggle-passRightRound2"
                      disabled={!joined.isHost}
                      aria-pressed={pub!.config.passRightRound2}
                      onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { passRightRound2: !pub!.config.passRightRound2 } }); }}
                      className="flex-none min-w-[44px] min-h-[44px] px-1 flex items-center justify-center disabled:opacity-70">
                      <span className={`w-12 h-7 rounded-full border-2 border-[#2B2016] relative transition-colors block ${pub!.config.passRightRound2 ? 'bg-[#0E9F6E]' : 'bg-[#C9BFA5]'}`}>
                        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white border-2 border-[#2B2016] transition-all ${pub!.config.passRightRound2 ? 'left-6' : 'left-0.5'}`} />
                      </span>
                    </button>
                  </div>
                </div>
                {joined.isHost ? (
                  <>
                    <button className={`${BTN} btn-amber w-full mt-3`} disabled={connected < MIN_PLAYERS}
                      onClick={() => { setError(''); getNet().startGame(); }}>▶ {d.start}</button>
                    {connected < MIN_PLAYERS && <p className="text-center font-bold text-red-600 text-xs mt-2">{d.need2}</p>}
                    {connected >= MIN_PLAYERS && <p className="text-center font-bold text-[#8A7B63] text-xs mt-2 hidden sm:block">{d.stillNeed(MAX_PLAYERS - connected)}</p>}
                  </>
                ) : (
                  <p className="text-center font-bold text-[#8A7B63] mt-3">{d.waiting}</p>
                )}
              </div>
            </div>
            {chatPreviewBar}
          </div>
        )}

        {phase === 'playing' && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div className="min-w-0">
              {/* header: round + direction + pick timer + my score */}
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="disp font-extrabold text-2xl leading-none">
                  {d.roundOf(pub.round)}
                </h2>
                <span className="font-extrabold text-[#B9BCE0] text-sm">{pub.passDirection === 'left' ? d.passLeft : d.passRight}</span>
                <TimerPill endsAt={pub.pickEndsAt} dark />
                <span className="flex-1" />
                <span className="disp font-extrabold text-[#FFB020]">{d.scoreNow(me?.score ?? 0)}</span>
                <span className="font-extrabold text-[#FFF3CF] text-sm">{d.puddingCount(me?.puddingCount ?? 0)}</span>
              </div>

              {/* opponents: avatar, score, tableau chips, picked check */}
              <div className="flex gap-2 overflow-x-auto pb-1 mt-2">
                {others.map(p => {
                  const groups = groupTableau(p.tableau, p.dipped);
                  const picked = pub.picksMade.includes(p.id);
                  return (
                    <div key={p.id} data-testid="opponent" data-player-id={p.id} className="flex-none rounded-2xl px-2.5 py-1.5 hard-xs bg-white min-w-[150px] max-w-[220px]">
                      <div className="flex items-center gap-2">
                        <span className="relative flex-none">
                          <PlayerAvatar avatarId={p.avatar} size={36} fallback={<CatAvatar seed={p.id} size={36} />} />
                          {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white text-[10px] rounded-full px-1 shadow">🎙️</span>}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-extrabold text-sm truncate text-[#2B2016]">{p.name}{!p.connected ? ` (${d.offline})` : ''}</span>
                          <span className="block font-bold text-xs text-[#8A7B63]">{d.scoreNow(p.score)} · {d.puddingCount(p.puddingCount)}</span>
                        </span>
                        <span className={`flex-none w-6 h-6 rounded-full flex items-center justify-center text-sm font-extrabold ${picked ? 'bg-[#0E9F6E] text-white' : 'bg-[#E5DCC0] text-[#8A7B63]'}`}>{picked ? '✓' : '…'}</span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {groups.map(g => (
                          <span key={g.kind} className="inline-flex items-center gap-0.5 rounded-full border-2 border-[#2B2016] px-1.5 py-0.5 text-xs font-extrabold text-[#2B2016]" style={{ background: CARD_COLORS[g.kind] + '33' }}>
                            <SushiArt kind={g.kind} size={16} />
                            ×{g.count}
                            {g.dippedCount > 0 && <span className="text-[#0E9F6E]">×3</span>}
                          </span>
                        ))}
                        {groups.length === 0 && <span className="font-bold text-xs text-[#8A7B63]">—</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* my tableau */}
              <div className="mt-2">
                <div className="flex items-baseline gap-2">
                  <h3 className="disp font-extrabold text-lg">{d.myTableau}</h3>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1 mt-1">
                  {me && groupTableau(me.tableau, me.dipped).map(g => (
                    <span key={g.kind} className="flex-none text-center">
                      <SushiCard kind={g.kind} name={cardLabel(d, { id: '', kind: g.kind } as Card)} ability={cardAbility(d, { id: '', kind: g.kind } as Card)} size="sm" dipped={g.dippedCount > 0} />
                      <span className="block disp font-extrabold text-[#FFB020] text-sm mt-0.5">×{g.count}</span>
                    </span>
                  ))}
                  {(!me || me.tableau.length === 0) && <span className="font-bold text-sm text-[#B9BCE0] py-4">—</span>}
                </div>
              </div>

              {/* pick status / hand */}
              <div className="mt-2">
                {iPicked ? (
                  <div className="bg-[#0E9F6E] border-2 border-[#2B2016] rounded-2xl px-3 py-2.5 hard-sm text-center">
                    <div className="disp font-extrabold text-white text-lg">{d.pickedWait}</div>
                    <div className="font-bold text-sm text-white/85">{stillPicking > 0 ? d.stillPicking(stillPicking) : ''}</div>
                    <div className="flex justify-center gap-2 mt-2">
                      {myPick.cardIds.map(id => {
                        const c = myHand.find(x => x.id === id);
                        return c ? <SushiCard key={id} kind={c.kind} name={cardLabel(d, c)} ability={cardAbility(d, c)} size="sm" /> : null;
                      })}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="bg-[#221D45] border-2 border-[#F5B02E] rounded-2xl px-2.5 py-1 flex items-center gap-2">
                      {selectedCard ? (
                        <>
                          <span className="flex-none w-10 h-11 rounded-lg overflow-hidden border-2 border-white/70 bg-[#FFFBef] flex items-center justify-center"><SushiArt kind={selectedCard.kind} size={34} /></span>
                          <span className="font-bold text-[13px] flex-1 text-[#FFF3CF] leading-snug"><span className="disp font-extrabold">{cardLabel(d, selectedCard)}</span> — {cardAbility(d, selectedCard)}</span>
                        </>
                      ) : (
                        <span className="font-bold text-[13px] flex-1 text-[#EDEDF7] leading-snug">{useChop && chopAvailable ? d.pickPromptChop : d.pickPrompt}</span>
                      )}
                      <button className="flex-none w-11 h-11 rounded-full bg-[#FFB020] text-[#2B2016] font-extrabold text-lg border-2 border-[#2B2016] push" onClick={() => setShowHelp(true)} title={d.cardGuide}>?</button>
                    </div>
                    {chopAvailable && (
                      <button data-testid="chopsticks-toggle" aria-pressed={useChop} onClick={toggleChop}
                        className={`disp w-full mt-2 py-2.5 rounded-2xl font-extrabold hard push ${useChop ? 'bg-[#0E9F6E] text-white' : 'bg-[#FFFBef] text-[#2B2016]'}`}>
                        🥢 {d.useChopsticks}{useChop ? ' ✓' : ''}
                      </button>
                    )}
                    <div className="lg:flex lg:items-center lg:gap-3">
                      <div ref={fanRef} className="relative flex-1 min-w-0" style={{ height: fanFrameH(myHand.length, 170, 1.2) }}>
                        <div className="absolute inset-x-0 flex justify-center" style={{ top: 36 }}>
                          {myHand.map((c, hi) => {
                            const isSelected = selected.includes(c.id);
                            const hovered = hoverCardId === c.id && !isSelected;
                            const L = fan[hi];
                            const ty = (isSelected ? -20 : hovered ? -24 : L.ty);
                            const rot = isSelected || hovered ? 0 : L.rot;
                            const sc = isSelected || hovered ? 1.06 : 1;
                            const z = isSelected ? 60 : hovered ? 80 : L.z;
                            return (
                              <span key={c.id} className="flex-none" style={{ marginLeft: L.ml, transform: `translateY(${ty}px) rotate(${rot}deg) scale(${sc})`, transformOrigin: '50% 130%', zIndex: z, position: 'relative', transition: 'transform .25s cubic-bezier(.2,.8,.2,1)' }}>
                                <button data-testid="hand-card" data-card-id={c.id} data-kind={c.kind}
                                  onMouseEnter={() => setHoverCardId(c.id)} onMouseLeave={() => setHoverCardId(null)}
                                  onClick={() => onCardTap(c)}
                                  className={`flex-none rounded-xl touch-none cursor-pointer ${isSelected ? 'ring-4 ring-[#FFB020]' : ''}`}>
                                  <SushiCard kind={c.kind} name={cardLabel(d, c)} ability={cardAbility(d, c)} size="md" dipped={me?.dipped.includes(c.id)} />
                                </button>
                              </span>
                            );
                          })}
                          {myHand.length === 0 && <p className="font-bold text-[#B9BCE0] py-6">…</p>}
                        </div>
                      </div>
                      <div className="flex gap-2 mt-1 lg:mt-0 lg:flex-col lg:w-[220px] lg:flex-none">
                        <button data-testid="confirm-pick-btn" className={`${BTN} btn-amber flex-1 lg:flex-none lg:w-full ${confirmReady ? 'anim-turn-glow' : ''}`} disabled={!confirmReady} onClick={doConfirmPick}>
                          {maxSelect === 2 ? d.confirmPick2 : d.confirmPick}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
              {chatPreviewBar}
            </div>
            {chatAside}
          </div>
        )}

        {phase === 'roundEnd' && pub && lastRoundScore && (
          <div className="max-w-md lg:max-w-2xl mx-auto">
            <p className="disp text-[#FFB020] font-extrabold tracking-[0.22em] text-xs text-center">{d.roundOver(pub.round).toUpperCase()}</p>
            <h2 className="disp font-extrabold text-3xl mt-1 text-center">{d.roundScoreTitle}</h2>
            <div className="card-cream !rounded-[28px] p-3 mt-3 text-[#2B2016]">
              <div className="space-y-1.5">
                {[...pub.players].sort((a, b) => (lastRoundScore.per[b.id]?.total ?? 0) - (lastRoundScore.per[a.id]?.total ?? 0)).map(p => {
                  const b = lastRoundScore.per[p.id];
                  if (!b) return null;
                  return (
                    <div key={p.id} className={`rounded-2xl px-3 py-2 hard-sm ${p.id === joined.playerId ? 'bg-amber-200 ring-4 ring-amber-400' : 'bg-white'}`}>
                      <div className="flex items-baseline gap-2">
                        <span className="font-extrabold truncate flex-1">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        <span className="disp font-extrabold text-xl">+{b.total}</span>
                        <span className="font-bold text-sm text-[#8A7B63]">{d.totalScore}: {p.score}</span>
                      </div>
                      <div className="font-bold text-sm text-[#5C4B33] mt-0.5">
                        🍥 {b.maki} · 🍤 {b.tempura} · 🍣 {b.sashimi} · 🥟 {b.dumpling} · 🍣 {b.nigiri}
                        <span className="ml-2">🍮 ×{p.puddingCount}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              {joined.isHost ? (
                <button data-testid="next-round-btn" className={`${BTN} btn-amber w-full mt-3`} onClick={() => getNet().nightAction('nextRound')}>▶ {d.nextRound(pub.round + 1)}</button>
              ) : (
                <p className="text-center font-bold text-[#8A7B63] mt-3">{d.waitingHostNext}</p>
              )}
            </div>
            {chatPreviewBar}
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="relative">
            <Confetti />
            <div className="relative max-w-md lg:max-w-2xl mx-auto text-center">
              <p className="disp text-[#FFB020] font-extrabold tracking-[0.22em] text-xs">{d.finalResults}</p>
              <div className="flex justify-center mt-1"><PlayerAvatar avatarId={pub.players.find(x => (pub.winners ?? []).includes(x.id))?.avatar} size={56} fallback={<CatAvatar seed={pub.winners?.[0] ?? 'w'} size={56} />} /></div>
              <h2 className="disp font-extrabold text-3xl mt-1">
                {(pub.winners ?? []).map(playerName).join(' · ')} {d.winner}
              </h2>
              <p className="text-[#B9BCE0] font-bold mt-0.5">{(pub.winners ?? []).length > 1 ? d.sharedWin : d.winnerSub}</p>
              <div className="lg:grid lg:grid-cols-[1fr_300px] lg:gap-4 lg:text-left">
                <div className="mt-2 space-y-1.5 text-left">
                  {rankings.map((p, i) => {
                    const pud = pub.puddingScores[p.id] ?? 0;
                    return (
                      <div key={p.id} className={`flex items-center gap-3 rounded-2xl px-3 py-1.5 hard-sm ${i === 0 ? 'bg-[#FFD97A]' : 'bg-[#FFFBef]'} text-[#2B2016]`}>
                        <span className="disp font-extrabold text-xl w-6 text-center flex-none">{i + 1}</span>
                        <PlayerAvatar avatarId={p.avatar} size={36} fallback={<CatAvatar seed={p.id} size={36} />} />
                        <span className="flex-1 min-w-0">
                          <span className="block font-extrabold truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{(pub.winners ?? []).includes(p.id) ? ' 👑' : ''}</span>
                          <span className="block font-bold text-sm text-[#5C4B33]">
                            {d.scoreNow(p.score)} · {d.puddingCount(p.puddingCount)}
                            {pud !== 0 && <span className={pud > 0 ? ' text-[#0E9F6E]' : ' text-[#D63A2F]'}> · {pud > 0 ? `+${pud}` : pud} pudding</span>}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="card-cream !rounded-[28px] p-3 mt-2 text-left text-[#2B2016]">
                  <div className="disp font-extrabold text-lg">{d.standings}</div>
                  <div className="mt-1.5 space-y-1">
                    {[...pub.players].sort((a, b) => b.wins - a.wins).map(p => (
                      <div key={p.id} className="flex items-center gap-2 font-bold">
                        <span className="flex-1 truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        <span>🏆 {p.wins}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 bg-[#DFF5E3] rounded-2xl px-3 py-1.5 font-bold text-sm text-[#2B2016]">
                    📊 {d.recordTitle}: {d.recordLine(myRecord.w, myRecord.l)}
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={doShare}>📋 {shareCopied ? d.copied : d.shareResults}</button>
                  </div>
                  {joined.isHost ? (
                    <div className="flex gap-2 mt-2">
                      <button className={`${BTN} btn-green flex-1 !py-2.5`} onClick={() => getNet().startGame()}>▶ {d.playAgain}</button>
                      <button className={`${BTN} bg-[#FFFBef] text-[#2B2016] flex-1 !py-2.5`} onClick={() => getNet().playAgain()}>{d.backLobby}</button>
                    </div>
                  ) : (
                    <p className="text-center font-bold text-[#B9BCE0] mt-4">{d.waiting}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={SUSHI_REACTIONS} />
      </div>
    </div>
  );
}
