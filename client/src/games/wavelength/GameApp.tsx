import { useEffect, useMemo, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { TurnDot, RollingNumber } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { SPECTRA, MIN_PLAYERS, MAX_PLAYERS, ZONE_CENTER, ZONE_INNER, ZONE_OUTER, coopResult, clueError } from '../../../../games/wavelength/logic';

const SESSION_KEY = 'ct_guest_session:wavelength';
const WL_REACTIONS = ['🎯', '🤔', '👈', '👉', '🔥', '❄️', '🎉'];

/* ---------- Wavelength theme: indigo room, cream device face.
 *  Team A orange #F08A1D, team B blue #2E7CD6 — one colour means one
 *  thing. Target wedges: 2 = pale gold, 3 = amber, 4 = vermilion. */
const PAGE_BG = 'bg-[#14102E]';
const PANEL = 'bg-[#221B4A] border-[3px] border-[#3D3480] rounded-[24px] shadow-[0_5px_0_#0A0720]';
const TXT = 'text-[#FFF6E0]';
const TXT_MUTED = 'text-[#B9BCE0]';
const TXT_FAINT = 'text-[#7E7FB0]';
const INP_DARK = 'bg-[#14102E] border-[3px] border-[#3D3480] rounded-2xl text-[#FFF6E0] placeholder:text-[#7E7FB0] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const TEAM_COLORS = ['#F08A1D', '#2E7CD6'] as const;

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
function IcoEye({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M2 12 Q12 4.5 22 12 Q12 19.5 2 12 Z" /><circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" />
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
function IcoTarget({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden className={className}>
      <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#221B4A] border-2 text-[#F5B02E] ${urgent ? 'border-[#C23B32] !text-[#F87171]' : 'border-[#3D3480]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/* ---------- the dial ----------
 * Semicircle gauge, position 0 (left pole) … 100 (right pole).
 * Target wedges drawn only when `target` is non-null (Psychic peek
 * or reveal) — the hidden target never reaches other clients. */
const CX = 160, CY = 168, R_OUT = 142, R_IN = 98;
function pt(pos: number, r: number): [number, number] {
  const a = Math.PI * (1 - pos / 100);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
}
function wedgePath(from: number, to: number): string {
  const [x1, y1] = pt(from, R_OUT); const [x2, y2] = pt(to, R_OUT);
  const [x3, y3] = pt(to, R_IN); const [x4, y4] = pt(from, R_IN);
  const large = to - from > 50 ? 1 : 0;
  return `M ${x1} ${y1} A ${R_OUT} ${R_OUT} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${R_IN} ${R_IN} 0 ${large} 0 ${x4} ${y4} Z`;
}

function DialGauge({ dial, target, canDrag, onDial, coop, testId = 'dial' }: {
  dial: number; target: number | null; canDrag: boolean;
  onDial: (pos: number) => void; coop: boolean; testId?: string;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragging = useRef(false);
  const lastSent = useRef(0);
  const posFromEvent = (e: React.PointerEvent): number | null => {
    const svg = svgRef.current; if (!svg) return null;
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 320;
    const y = ((e.clientY - r.top) / r.height) * 190;
    const ang = Math.atan2(CY - y, x - CX);
    if (ang < -0.2 || ang > Math.PI + 0.2) return null;
    const pos = (1 - Math.max(0, Math.min(Math.PI, ang)) / Math.PI) * 100;
    return Math.round(pos * 2) / 2;
  };
  const send = (pos: number, force = false) => {
    const now = Date.now();
    if (!force && now - lastSent.current < 70) return;
    lastSent.current = now;
    onDial(pos);
  };
  const [nx, ny] = pt(dial, R_OUT + 6);
  const zones: { from: number; to: number; fill: string; label: string }[] = target === null ? [] : [
    { from: target - ZONE_OUTER, to: target - ZONE_INNER, fill: '#F7D154', label: '2' },
    { from: target - ZONE_INNER, to: target - ZONE_CENTER, fill: '#F2A03D', label: '3' },
    { from: target - ZONE_CENTER, to: target + ZONE_CENTER, fill: '#E4572E', label: coop ? '3' : '4' },
    { from: target + ZONE_CENTER, to: target + ZONE_INNER, fill: '#F2A03D', label: '3' },
    { from: target + ZONE_INNER, to: target + ZONE_OUTER, fill: '#F7D154', label: '2' },
  ];
  return (
    <svg ref={svgRef} viewBox="0 0 320 190" className="w-full h-auto select-none touch-none"
      data-testid={testId} data-dial={dial} data-target={target ?? ''}
      role="slider" aria-label="dial" aria-valuenow={Math.round(dial)}
      onPointerDown={e => { if (!canDrag) return; dragging.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); const p = posFromEvent(e); if (p !== null) send(p, true); }}
      onPointerMove={e => { if (!canDrag || !dragging.current) return; const p = posFromEvent(e); if (p !== null) send(p); }}
      onPointerUp={e => { if (!dragging.current) return; dragging.current = false; const p = posFromEvent(e); if (p !== null) send(p, true); }}
      onPointerCancel={() => { dragging.current = false; }}
      style={{ cursor: canDrag ? 'grab' : 'default' }}>
      {/* device face */}
      <path d={`M ${CX - R_OUT - 10} ${CY} A ${R_OUT + 10} ${R_OUT + 10} 0 0 1 ${CX + R_OUT + 10} ${CY} Z`} fill="#FFF6E0" stroke="#2B2016" strokeWidth="3" />
      <path d={wedgePath(0, 100)} fill="#EFE3C2" />
      {/* ticks every 10 */}
      {Array.from({ length: 11 }).map((_, i) => {
        const [x1, y1] = pt(i * 10, R_IN - 4); const [x2, y2] = pt(i * 10, R_IN + 6);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#8A7B63" strokeWidth={i % 5 === 0 ? 3 : 1.6} strokeLinecap="round" />;
      })}
      {/* target wedges */}
      {zones.map((z, i) => {
        const from = Math.max(0, z.from); const to = Math.min(100, z.to);
        if (to <= from) return null;
        const [lx, ly] = pt((from + to) / 2, (R_IN + R_OUT) / 2);
        return (
          <g key={i}>
            <path d={wedgePath(from, to)} fill={z.fill} stroke="#2B2016" strokeWidth="1.4" />
            <text x={lx} y={ly + 5} textAnchor="middle" fontSize="15" fontWeight="900" fill="#2B2016">{z.label}</text>
          </g>
        );
      })}
      {target !== null && (() => { const [tx, ty] = pt(target, R_IN - 12); return <circle cx={tx} cy={ty} r="4.5" fill="#E4572E" stroke="#2B2016" strokeWidth="1.6" />; })()}
      {/* needle */}
      <line x1={CX} y1={CY} x2={nx} y2={ny} stroke="#C23B32" strokeWidth="6" strokeLinecap="round" style={{ transition: dragging.current ? 'none' : 'all .25s ease-out' }} />
      <circle cx={CX} cy={CY} r="13" fill="#2B2016" />
      <circle cx={CX} cy={CY} r="6" fill="#F5B02E" />
      <circle cx={nx} cy={ny} r="9" fill="#C23B32" stroke="#FFF6E0" strokeWidth="2.5" style={{ transition: dragging.current ? 'none' : 'all .25s ease-out' }} />
    </svg>
  );
}

/** Landing hero: the device with its wedges and needle parked. */
function HeroDial() {
  return (
    <div className="w-full max-w-[340px] lg:max-w-[420px] mx-auto">
      <DialGauge dial={64} target={58} canDrag={false} onDial={() => {}} coop={false} testId="hero-dial" />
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
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${PANEL} max-w-lg w-full max-h-[85dvh] flex flex-col overflow-hidden p-0 ${TXT}`} onClick={e => e.stopPropagation()} data-testid="howto-modal" data-page={page}>
        <div className="flex-none px-4 sm:px-5 pt-3 sm:pt-4">
          <h2 className="text-2xl font-extrabold">{d.how}</h2>
          <p className={`font-bold text-sm ${TXT_MUTED} mt-0.5`}>{d.helpSub}</p>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {page === 0 ? (
            <>
              <div className="disp font-extrabold text-lg leading-none">{d.howStepsT}</div>
              <div className="flex flex-col gap-2 mt-2">
                {steps.map(s => (
                  <div key={s.n} className="flex items-start gap-2.5">
                    <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#2B2016] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                    <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFF6E0]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
                  </div>
                ))}
              </div>
              <div className="disp font-extrabold text-lg leading-none mt-4">{d.scoringTitle}</div>
              <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-1.5`}>{d.scoringNote}</p>
            </>
          ) : (
            <>
              <div className="disp font-extrabold text-lg leading-none">{d.clueRulesTitle}</div>
              <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-1.5`}>{d.clueRulesNote}</p>
              <div className="disp font-extrabold text-lg leading-none mt-4">{d.coopTitle}</div>
              <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-1.5`}>{d.coopNote}</p>
            </>
          )}
        </div>
        <div className="flex-none px-4 sm:px-5 pb-4 pt-2 flex gap-2">
          <button className={`${BTN} flex-1 bg-[#14102E] border-2 border-[#3D3480] ${TXT} !py-2.5`} onClick={() => setPage(p => (p === 0 ? 1 : 0))}>{page === 0 ? d.howNext : d.howBack}</button>
          <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={onClose}>{d.continueBtn}</button>
        </div>
      </div>
    </div>
  );
}

export default function WavelengthApp() {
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
  const [clueInput, setClueInput] = useState('');
  const [clueErr, setClueErr] = useState('');
  const [peeking, setPeeking] = useState(false);
  const [localDial, setLocalDial] = useState<number | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  const netRef = useRef<Net | null>(null);
  const voiceRef = useRef<VoiceHandle | null>(null);
  const [voiceSpeaker, setVoiceSpeaker] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMic, setVoiceMic] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const psychicMutedRef = useRef(false);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(new Set());
  const autoVoiceRef = useRef('');
  const voiceOptOutRef = useRef(false);
  const phase = pub?.phase ?? 'lobby';
  const toggleGuard = useRef(0);
  const me = pub?.players.find(p => p.id === joined?.playerId);
  const toggleMuted = () => setMuted(m => { localStorage.setItem('ct_muted', m ? '0' : '1'); return !m; });
  useEffect(() => { if (!muted) ensureCtx(); }, [muted]);
  useEffect(() => { setClueInput(''); setClueErr(''); setPeeking(false); setLocalDial(null); }, [pub?.stage, pub?.rounds.length, pub?.phase]);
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
      }, 'wavelength');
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
  // a win/lose sting at the reveal.
  const prevStageKey = useRef('');
  useEffect(() => {
    if (!pub) return;
    const key = `${pub.phase}:${pub.stage ?? ''}:${pub.rounds.length}`;
    if (prevStageKey.current && prevStageKey.current !== key) {
      if (pub.stage === 'reveal' && pub.reveal) sfx(pub.reveal.points >= 3 ? 'win' : pub.reveal.points > 0 ? 'pop' : 'lose', muted);
      else if (pub.phase === 'results') sfx('win', muted);
      else sfx('pop', muted);
    }
    prevStageKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.stage, pub?.rounds.length]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'wavelength', getNet().getBrokerUrl?.());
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
    if (psychicMutedRef.current) return; // Psychic stays muted until the reveal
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
  const spec = pub ? SPECTRA[pub.spectrumIdx] : SPECTRA[0];
  const poles = lang === 'vi' ? spec.vi : spec.en;
  const coop = pub?.mode === 'coop';
  const iAmPsychic = !!pub && pub.psychicId === joined?.playerId;
  // Rulebook silence: the Psychic cannot chat or speak from seeing
  // the target until the reveal (host drops chat; mic auto-mutes).
  const psychicMuted = iAmPsychic && pub?.phase === 'playing' && pub.stage !== null && pub.stage !== 'reveal';
  psychicMutedRef.current = psychicMuted;
  const preSilenceMutedRef = useRef(false);
  useEffect(() => {
    const vh = voiceRef.current;
    if (!vh || voiceMic !== 'on') return;
    if (psychicMuted) {
      preSilenceMutedRef.current = voiceMuted;
      try { vh.setMuted(true); } catch { /* noop */ }
      setVoiceMuted(true);
    } else {
      try { vh.setMuted(preSilenceMutedRef.current); } catch { /* noop */ }
      setVoiceMuted(preSilenceMutedRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [psychicMuted]);
  const myTeam = me?.team ?? 0;
  const iAmGuesser = !!pub && !iAmPsychic && (coop || myTeam === pub.activeTeam);
  const iAmLrVoter = !!pub && !coop && myTeam !== pub.activeTeam;
  const iReady = !!pub?.readyIds.includes(joined?.playerId ?? '');
  const guesserCount = pub ? pub.players.filter(p => p.id !== pub.psychicId && (coop || p.team === pub.activeTeam) && p.connected).length : 0;
  const lrVoterCount = pub && !coop ? pub.players.filter(p => p.team !== pub.activeTeam && p.connected).length : 0;
  const clueDisplay = pub ? (pub.clueBankIdx !== null ? spec.clues[pub.clueBankIdx]?.[lang === 'vi' ? 0 : 1] ?? pub.clueText : pub.clueText) : '';
  const dialShown = localDial ?? pub?.dial ?? 50;
  const reveal = pub?.stage === 'reveal' ? pub.reveal : null;
  const targetShown = reveal ? reveal.target : (iAmPsychic && peeking ? priv?.target ?? null : null);
  // Bank chips shuffled deterministically per round so chip position
  // never leaks the clue's score order.
  const bankOrder = useMemo(() => {
    if (!pub) return [];
    const idx = spec.clues.map((_, i) => i);
    let seed = (pub.round * 31 + pub.rounds.length * 7 + pub.spectrumIdx * 13 + 5) >>> 0;
    for (let i = idx.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.spectrumIdx, pub?.rounds.length, pub?.round]);

  const sendDial = (pos: number) => {
    setLocalDial(pos);
    getNet().nightAction('setDial', undefined, { pos });
  };
  const submitClue = (bankIdx: number | null) => {
    if (!pub) return;
    if (bankIdx === null) {
      const fakeState = { spectrumIdx: pub.spectrumIdx } as any;
      const err = clueError(fakeState, clueInput);
      if (err) { setClueErr(err === 'digit' ? d.clueErrDigit : err === 'pole' ? d.clueErrPole : d.clueErrEmpty); return; }
    }
    setClueErr('');
    getNet().nightAction('giveClue', undefined, bankIdx !== null ? { bankIdx } : { text: clueInput.trim() });
  };

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    const p = pub.players.find(x => x.id === pid);
    if (!p) return 'idle';
    if (pub.stage === 'clue') return pid === pub.psychicId ? 'turn' : 'idle';
    if (pub.stage === 'guess') {
      if (pid === pub.psychicId) return 'idle';
      if (!coop && p.team !== pub.activeTeam) return 'idle';
      return pub.readyIds.includes(pid) ? 'done' : 'turn';
    }
    if (pub.stage === 'leftright') {
      if (coop || p.team === pub.activeTeam) return 'idle';
      return pub.lrVotedIds.includes(pid) ? 'done' : 'turn';
    }
    return 'idle';
  };

  /* ---------- landing ---------- */
  if (!joined) {
    return (
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #2A2166 0%, #14102E 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          <div className="flex items-center gap-2 px-3 pt-3">
            <button className="disp font-extrabold text-[#FFF6E0] text-sm bg-[#221B4A] border-2 border-[#3D3480] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className="w-11 h-11 push rounded-full bg-[#221B4A] border-2 border-[#3D3480] text-[#FFF6E0] flex items-center justify-center" onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
            <button className="hidden sm:flex disp font-extrabold text-[#FFF6E0] text-sm bg-[#221B4A] border-2 border-[#3D3480] rounded-full px-3 py-2.5 push" onClick={() => setShowHelp(true)}>{d.how}</button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#3D3480] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#221B4A] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#221B4A] text-[#B9BCE0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl sm:text-5xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                <p className="text-[#B9BCE0] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <HeroDial />
            </div>
            <div className="px-4 pt-3 pb-5 lg:mt-0">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF6E0] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#B9BCE0] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className={`disp font-extrabold text-sm ${TXT}`}>{d.name}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!name.trim() && <p className={`text-center font-bold ${TXT_MUTED} text-sm mt-2`}>{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#3D3480]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#3D3480]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#E4572E] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className={`font-bold text-sm ${TXT_MUTED} underline inline-flex items-center gap-1`} onClick={() => setForceCreate(true)}><IcoPlus size={13} /> {d.create}</button></p>)}
              {status && <p className={`text-center font-bold mt-3 ${TXT}`}>{status} <button className="text-red-400 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
              {error && <><p className="text-center font-bold text-red-400 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
              {!status && !error && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-3`}>{d.landingFoot}</p>}
              <p className="text-center mt-2">
                <button className={`font-bold text-sm ${TXT_MUTED} underline`} onClick={() => setShowHelp(true)}>{d.how}</button>
              </p>
            </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  const lobbyCrowded = (pub?.players.length ?? 0) >= 7;
  const effCoop = (pub?.players.length ?? 0) < 4 || pub?.config.mode === 'coop';
  const teamCounts = [0, 1].map(ti => pub?.players.filter(p => p.team === ti).length ?? 0);
  const startBlocked = connected < MIN_PLAYERS ? d.needPlayers : (!effCoop && (teamCounts[0] < 2 || teamCounts[1] < 2) ? d.needTeams : '');

  const playerChip = (p: Pub['players'][number], compact: boolean) => {
    const ts = turnStateOf(p.id);
    const isPsychic = pub?.psychicId === p.id && phase === 'playing';
    const tiny = (pub?.players.length ?? 0) > 8;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-team={p.team} data-psychic={isPsychic ? '1' : '0'}
        className={`relative flex flex-col items-center gap-0.5 rounded-2xl border-2 px-1 ${tiny ? 'py-0.5' : compact ? 'py-1' : 'py-1.5'} ${p.id === joined.playerId ? 'bg-[#14102E] ring-2 ring-amber-400' : 'bg-[#14102E]'} ${isPsychic ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: coop ? '#3D3480' : TEAM_COLORS[p.team] }}>
        <span className="relative flex-none">
          <span className={`block ${tiny ? 'w-6 h-6' : compact ? 'w-8 h-8' : 'w-10 h-10'} rounded-full overflow-hidden bg-[#221B4A] flex items-center justify-center ${p.connected ? '' : 'opacity-40 grayscale'}`}>
            {avatarNode(p.id, tiny ? 24 : compact ? 32 : 40)}
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {ts !== 'idle' && <span className="absolute -bottom-1 -right-1.5"><TurnDot state={ts} size={18} /></span>}
        </span>
        <span className={`font-extrabold ${compact ? 'text-[11px]' : 'text-xs'} text-center leading-tight truncate w-full ${TXT}`}>
          {p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}
        </span>
        <span className="flex items-center gap-1">
          {p.isHost && <IcoCrown size={12} />}
          {isPsychic && <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-1.5 py-px whitespace-nowrap"><IcoEye size={10} /> {d.psychic}</span>}
          {p.isBot && <span className="text-[10px] font-extrabold bg-[#3D3480] text-[#B9BCE0] rounded-full px-1.5 py-px">{d.botTag}</span>}
          {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
        </span>
      </div>
    );
  };

  const scoreBar = pub && (
    <div className="flex items-stretch gap-2" data-testid="score-bar">
      {coop ? (
        <div className={`${PANEL} flex-1 px-3 py-1.5 flex items-center gap-3`}>
          <span className="disp font-extrabold text-3xl leading-none text-[#F5B02E]" data-testid="score-coop" data-score={pub.scores[0]}><RollingNumber value={pub.scores[0]} /></span>
          <span className={`font-bold text-sm ${TXT_MUTED}`}>{d.cardsLeft(pub.cardsLeft)}</span>
          <span className="flex-1" />
          <TimerPill endsAt={pub.turnEndsAt} />
        </div>
      ) : (
        <>
          {[0, 1].map(ti => (
            <div key={ti} className={`${PANEL} flex-1 px-3 py-1.5 flex items-center gap-2 ${pub.activeTeam === ti && phase === 'playing' ? 'anim-turn-glow' : ''}`} style={{ borderColor: TEAM_COLORS[ti] }}>
              <span className="w-3.5 h-3.5 rounded-full flex-none" style={{ background: TEAM_COLORS[ti] }} />
              <span className={`disp font-extrabold text-sm sm:text-base ${TXT} truncate`}>{ti === 0 ? d.teamA : d.teamB}</span>
              <span className="flex-1" />
              <span className="disp font-extrabold text-2xl leading-none" style={{ color: TEAM_COLORS[ti] }} data-testid={`score-${ti}`} data-score={pub.scores[ti]}><RollingNumber value={pub.scores[ti]} /></span>
            </div>
          ))}
          <span className="flex items-center"><TimerPill endsAt={pub.turnEndsAt} /></span>
        </>
      )}
    </div>
  );

  const spectrumCard = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-2`} data-testid="spectrum-card">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-base sm:text-lg ${TXT} flex-1 text-left truncate`}>{poles[0]}</span>
        <span className={`font-extrabold text-xs ${TXT_FAINT} flex-none`}>{d.roundOf(pub.rounds.length + 1)}</span>
        <span className={`disp font-extrabold text-base sm:text-lg ${TXT} flex-1 text-right truncate`}>{poles[1]}</span>
      </div>
      <div className="h-2 rounded-full mt-1.5" style={{ background: 'linear-gradient(90deg,#3D3480,#F5B02E 50%,#3D3480)' }} aria-hidden />
      {pub.clueText ? (
        <p className="text-center mt-1.5">
          <span className={`font-bold text-xs ${TXT_FAINT} uppercase tracking-wide`}>{d.clueIs}: </span>
          <span className="disp font-extrabold text-xl text-[#F5B02E]" data-testid="clue-text">{clueDisplay}</span>
        </p>
      ) : (
        <p className={`text-center font-bold text-sm ${TXT_MUTED} mt-1.5 flex items-center justify-center gap-1.5`} data-testid="waiting-clue">
          {iAmPsychic ? <><IcoEye size={15} /> {d.youArePsychic}</> : d.waitingClue(playerName(pub.psychicId))}
        </p>
      )}
      {pub.suddenDeath && <p className="text-center font-extrabold text-sm text-[#F87171] mt-0.5">{d.suddenDeath}{pub.sdGains ? <> <span className="text-[#F5B02E]">{d.sdGains(pub.sdGains[0], pub.sdGains[1])}</span></> : null}</p>}
    </div>
  );

  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-2.5`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'clue' && (
        iAmPsychic ? (
          <div>
            <button data-testid="peek-btn"
              className={`${BTN} w-full !py-2 bg-[#14102E] border-2 border-[#F5B02E] text-[#F5B02E] flex items-center justify-center gap-2`}
              onPointerDown={() => setPeeking(true)} onPointerUp={() => setPeeking(false)} onPointerLeave={() => setPeeking(false)} onPointerCancel={() => setPeeking(false)}
              onContextMenu={e => e.preventDefault()}>
              <IcoEye size={18} /> {d.holdToPeek}
            </button>
            <div className="flex gap-2 mt-2">
              <input data-testid="clue-input" className={`${INP_DARK} flex-1 min-w-0 px-3 py-2.5 font-bold`} placeholder={d.cluePh}
                value={clueInput} maxLength={60} onChange={e => { setClueInput(e.target.value); setClueErr(''); }}
                onKeyDown={e => { if (e.key === 'Enter') submitClue(null); }} />
              <button data-testid="send-clue" className={`${BTN} btn-amber !py-2.5`} disabled={migrating} onClick={() => submitClue(null)}>{d.sendClue}</button>
            </div>
            {clueErr && <p className="font-bold text-sm text-red-400 mt-1.5 text-center">{clueErr}</p>}
            <p className={`font-bold text-xs ${TXT_FAINT} mt-2`}>{d.quickClue}</p>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {bankOrder.map(bi => (
                <button key={bi} data-testid="bank-clue" data-idx={bi} disabled={migrating}
                  className="disp font-bold text-xs bg-[#14102E] border-2 border-[#3D3480] text-[#FFF6E0] rounded-full px-2.5 py-1 push"
                  onClick={() => submitClue(bi)}>{spec.clues[bi][lang === 'vi' ? 0 : 1]}</button>
              ))}
            </div>
          </div>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`}><IcoEye size={16} /> {d.waitingClue(playerName(pub.psychicId))}</p>
        )
      )}
      {pub.stage === 'guess' && (
        iAmPsychic ? (
          <p className={`font-extrabold text-base ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`} data-testid="psychic-silent"><IcoMute size={20} className="text-[#F5B02E]" /> {d.psychicSilent}</p>
        ) : iAmGuesser ? (
          <div>
            <p className={`disp font-extrabold text-base text-center ${TXT}`}>{d.dragDial}</p>
            <input data-testid="dial-range" type="range" min={0} max={100} step={0.5} value={dialShown}
              className="w-full mt-1 accent-[#E4572E]" disabled={migrating}
              onChange={e => sendDial(Number(e.target.value))} />
            <button data-testid="ready-btn" className={`${BTN} w-full mt-1.5 ${iReady ? 'bg-[#0E7C6B] text-white' : 'btn-amber'}`} disabled={migrating || iReady}
              onClick={() => getNet().nightAction('readyDial')}>
              {iReady ? <span className="inline-flex items-center gap-1.5"><IcoCheck size={16} /> {d.readyDone}</span> : d.readyBtn}
            </button>
            <p className={`font-bold text-sm text-center mt-1 ${TXT_MUTED}`}>{d.readyCount(pub.readyIds.length, guesserCount)}</p>
          </div>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2`}>{d.readyCount(pub.readyIds.length, guesserCount)}</p>
        )
      )}
      {pub.stage === 'leftright' && (
        iAmLrVoter ? (
          <div>
            <p className={`disp font-extrabold text-base text-center ${TXT}`}>{d.lrTitle}</p>
            <div className="flex gap-2 mt-2">
              <button data-testid="lr-left" className={`${BTN} flex-1 !py-3 ${pub.lrVotedIds.includes(joined.playerId) ? 'bg-[#2E7CD6] text-white' : 'bg-[#14102E] border-2 border-[#3D3480] text-[#FFF6E0]'}`} disabled={migrating}
                onClick={() => getNet().nightAction('voteSide', undefined, { side: 'left' })}>◀ {d.lrLeft}</button>
              <button data-testid="lr-right" className={`${BTN} flex-1 !py-3 ${pub.lrVotedIds.includes(joined.playerId) ? 'bg-[#2E7CD6] text-white' : 'bg-[#14102E] border-2 border-[#3D3480] text-[#FFF6E0]'}`} disabled={migrating}
                onClick={() => getNet().nightAction('voteSide', undefined, { side: 'right' })}>{d.lrRight} ▶</button>
            </div>
            <p className={`font-bold text-sm text-center mt-1.5 ${TXT_MUTED}`}>{d.lrWaiting(pub.lrVotedIds.length, lrVoterCount)}</p>
          </div>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2`}>{d.lrWaitingOther} {d.lrWaiting(pub.lrVotedIds.length, lrVoterCount)}</p>
        )
      )}
      {pub.stage === 'reveal' && (
        <p className={`font-bold text-sm ${TXT_MUTED} text-center py-1`}>{d.roundOf(pub.rounds.length)}</p>
      )}
    </div>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #2A2166 0%, #14102E 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1.5">
        <TopBar logo={<IcoTarget size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {phase !== 'lobby' && (<button className="disp font-extrabold text-[#F5B02E] text-sm mb-1.5" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[480px] lg:py-6">
              <div className="text-center">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                <p className="text-[#B9BCE0] font-bold mt-2 leading-snug max-w-[420px] mx-auto">{d.subtitle}</p>
              </div>
              <div className="mt-4"><HeroDial /></div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#221B4A] border-2 border-[#3D3480] push font-extrabold text-xl text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}>‹</button>
                <h2 className={`disp font-extrabold leading-none text-xl sm:text-2xl ${TXT}`}>{d.lobby}</h2>
              </div>
              <div className="bg-[#221B4A] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#0A0720] mt-2">
                <div>
                  <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                  <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFF6E0] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
                </div>
                <span className="flex-1" />
                <button className="disp font-extrabold text-sm bg-[#14102E] border-2 border-[#3D3480] text-[#F5B02E] rounded-full px-3 py-2 push"
                  onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                  {linkCopied ? d.copied : d.copyLink}
                </button>
              </div>
              <div className={`${PANEL} ${pub.players.length >= 9 ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <div className="flex items-center gap-2">
                  <h3 className={`disp font-extrabold ${pub.players.length >= 9 ? 'text-base' : 'text-xl'} ${TXT}`}>{d.players}</h3>
                  <span className={`font-bold text-sm ${TXT_MUTED}`}>{pub.players.length}/{MAX_PLAYERS}</span>
                  <span className="flex-1" />
                  {me?.isHost && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#14102E] border-2 border-[#3D3480] text-[#7DB4F5] rounded-full px-2.5 py-1 push" onClick={() => getNet().nightAction('addBot')}>+ {d.addBot}</button>
                  )}
                </div>
                {!effCoop && (
                  <div className="flex items-center gap-2 mt-1.5">
                    {[0, 1].map(ti => (
                      <span key={ti} className="inline-flex items-center gap-1.5 font-extrabold text-sm" style={{ color: TEAM_COLORS[ti] }}>
                        <span className="w-3 h-3 rounded-full" style={{ background: TEAM_COLORS[ti] }} /> {ti === 0 ? d.teamA : d.teamB} · {teamCounts[ti]}
                      </span>
                    ))}
                    <span className="flex-1" />
                    {me?.isHost && <button data-testid="shuffle-teams" className="disp font-extrabold text-xs bg-[#14102E] border-2 border-[#3D3480] text-[#F5B02E] rounded-full px-2.5 py-1 push" onClick={() => getNet().nightAction('shuffleTeams')}>{d.shuffleTeams}</button>}
                  </div>
                )}
                <div className={pub.players.length >= 9 ? 'grid grid-cols-2 gap-1 my-1' : `flex flex-col ${lobbyCrowded ? 'gap-0.5 my-1' : 'gap-1 my-1.5'}`}>
                  {pub.players.map(p => (
                    <div key={p.id} data-testid="lobby-player" data-player-id={p.id} data-team={p.team}
                      className={`flex items-center gap-2 rounded-2xl px-2.5 ${pub.players.length >= 9 ? 'py-0.5' : lobbyCrowded ? 'py-0.5' : 'py-1'} ${p.id === joined.playerId ? 'bg-[#14102E] ring-2 ring-amber-400' : 'bg-[#14102E]'} ${TXT}`}>
                      <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={pub.players.length >= 9 ? 22 : lobbyCrowded ? 24 : 32} fallback={<MouseAvatar seed={p.id} size={pub.players.length >= 9 ? 22 : lobbyCrowded ? 24 : 32} state="awake" />} /></span>
                      <span className={`flex-1 min-w-0 font-extrabold truncate ${pub.players.length >= 9 ? 'text-sm' : ''}`}>{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      {p.isHost && (pub.players.length >= 9
                        ? <span className="flex-none"><IcoCrown size={13} /></span>
                        : <span className="flex-none inline-flex items-center gap-0.5 text-[11px] font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-1.5 py-0.5 whitespace-nowrap"><IcoCrown size={11} /> {d.host}</span>)}
                      {p.isBot && <span className="flex-none text-[10px] font-extrabold bg-[#3D3480] text-[#B9BCE0] rounded-full px-1.5 py-px">{d.botTag}</span>}
                      {!effCoop && (
                        p.id === joined.playerId ? (
                          <button data-testid="switch-team" className="flex-none disp font-extrabold text-xs rounded-full px-2.5 py-1 push text-white" style={{ background: TEAM_COLORS[p.team] }}
                            onClick={() => getNet().nightAction('switchTeam')} title={d.switchTeamHint}>
                            {p.team === 0 ? d.teamA : d.teamB} ⇄
                          </button>
                        ) : (
                          <span className="flex-none w-3 h-3 rounded-full" style={{ background: TEAM_COLORS[p.team] }} />
                        )
                      )}
                      {me?.isHost && p.id !== joined.playerId && (
                        <button className="flex-none w-8 h-8 rounded-full bg-[#14102E] border-2 border-[#3D3480] text-red-400 push flex items-center justify-center" title={p.isBot ? d.removeBot : d.kick}
                          onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}>
                          <IcoCross size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button className={`${BTN} !py-2 bg-[#14102E] text-[#F87171] border-2 border-[#3D3480] w-full mt-1 ${pub.players.length >= 9 ? 'hidden' : 'hidden lg:block'}`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
              </div>
              <div className={`${PANEL} ${pub.players.length >= 9 ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <h3 className={`disp font-extrabold ${pub.players.length >= 9 ? 'text-base' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                <p className={`font-extrabold text-sm ${TXT_MUTED} ${pub.players.length >= 9 ? 'mt-1' : 'mt-1.5'}`}>{d.modeTitle}</p>
                <div className="flex gap-1.5 mt-1">
                  {(['teams', 'coop'] as const).map(m => (
                    <button key={m} data-testid={`mode-${m}`} aria-pressed={effCoop === (m === 'coop')}
                      disabled={!me?.isHost || pub.players.length < 4}
                      className={`flex-1 px-1 ${pub.players.length >= 9 ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${effCoop === (m === 'coop') ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#14102E] border-[#3D3480] text-[#B9BCE0]'} disabled:opacity-60`}
                      onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { mode: m } }); }}>
                      {m === 'teams' ? d.modeTeams : d.modeCoop}
                    </button>
                  ))}
                </div>
                {pub.players.length < 4 && <p className={`font-bold text-xs ${TXT_FAINT} mt-1`}>{d.modeCoopLocked}</p>}
                <p className={`font-extrabold text-sm ${TXT_MUTED} ${pub.players.length >= 9 ? 'mt-1.5' : 'mt-2.5'}`}>{d.turnTime}</p>
                <div className="flex gap-1.5 mt-1">
                  {[30, 60, 90, 0].map(v => (
                    <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                      disabled={!me?.isHost}
                      className={`flex-1 px-1 ${pub.players.length >= 9 ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#14102E] border-[#3D3480] text-[#B9BCE0]'} disabled:opacity-60`}
                      onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                      {v === 0 ? d.freeTime : d.secondsUnit(v)}
                    </button>
                  ))}
                </div>
                <p className={`font-bold text-xs ${TXT_FAINT} ${pub.players.length >= 9 ? 'mt-1' : 'mt-2'}`}>{effCoop ? d.coopInfo : d.startInfo}</p>
                {me?.isHost ? (
                  <>
                    <button data-testid="start-game" className={`${BTN} btn-amber w-full ${pub.players.length >= 9 ? 'mt-1.5 !py-2.5' : 'mt-2'}`} disabled={!!startBlocked}
                      onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                    {startBlocked && <p className={`font-bold text-sm text-center mt-1.5 ${TXT_MUTED}`}>{startBlocked}</p>}
                  </>
                ) : (
                  <p className={`font-bold text-sm text-center mt-2 ${TXT_MUTED}`}>{d.waiting}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {phase === 'playing' && pub && (
          <div className="flex flex-col gap-2 lg:grid lg:grid-cols-[380px_1fr] lg:gap-x-6 lg:items-start lg:h-[calc(100dvh-112px)]">
            <div className="flex flex-col gap-2 lg:col-start-1 lg:min-h-0 lg:h-full">
              {scoreBar}
              {spectrumCard}
              <div className="lg:hidden w-full max-w-[330px] mx-auto">
                <DialGauge dial={dialShown} target={targetShown} canDrag={pub.stage === 'guess' && iAmGuesser && !migrating} onDial={sendDial} coop={coop} />
              </div>
              {stagePanel}
              <div className={`grid gap-1.5 ${pub.players.length > 8 ? 'grid-cols-6' : pub.players.length > 6 ? 'grid-cols-4 sm:grid-cols-6' : 'grid-cols-3 sm:grid-cols-4'}`} data-testid="players-strip">
                {pub.players.map(p => playerChip(p, pub.players.length > 4))}
              </div>
              {lastChat && (
                <button className="lg:hidden w-full text-left bg-[#221B4A] border-2 border-[#3D3480] rounded-2xl px-3 py-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                  <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
                  <span className={`font-bold text-sm truncate flex-1 ${TXT}`}>{chatPreview(d, lastChat.text, WL_REACTIONS)}</span>
                  {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
                </button>
              )}
            </div>
            <div className="hidden lg:flex lg:col-start-2 flex-col items-center min-h-0 h-full">
              <div className="w-full max-w-[560px] flex-none">
                <DialGauge dial={dialShown} target={targetShown} canDrag={pub.stage === 'guess' && iAmGuesser && !migrating} onDial={sendDial} coop={coop} testId="dial-laptop" />
              </div>
              <p className={`font-bold text-sm ${TXT_FAINT} mt-1 flex-none`}>{poles[0]} — {poles[1]}</p>
              <aside className="flex flex-col min-h-0 flex-1 w-full max-w-[560px] mt-3">
                <div className={`${PANEL} p-3 flex flex-col flex-1 min-h-0`}>
                  <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
                  <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={WL_REACTIONS} readOnly={psychicMuted} readOnlyNote={d.psychicChatMuted} />
                </div>
              </aside>
            </div>
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[480px] lg:py-6">
              <div className="text-center">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.results}</p>
                <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl leading-tight mt-2" data-testid="results-title-lg">
                  {coop ? coopResult(pub.scores[0])[lang] : d.winnerTeam(pub.winner === 0 ? d.teamA : d.teamB)}
                </h1>
                <p className="text-[#B9BCE0] font-bold mt-2">{coop ? d.coopScoreLine(pub.scores[0]) : `${d.teamA} ${pub.scores[0]} · ${d.teamB} ${pub.scores[1]}`}</p>
              </div>
              <div className="mt-4"><HeroDial /></div>
            </div>
            <div>
              <div className={`${PANEL} px-4 py-3 text-center lg:text-left`}>
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs lg:hidden">{d.results}</p>
                <h2 className="disp font-extrabold text-2xl sm:text-3xl leading-tight mt-1" data-testid="results-title"
                  style={{ color: coop ? '#F5B02E' : TEAM_COLORS[pub.winner ?? 0] }}>
                  {coop ? coopResult(pub.scores[0])[lang] : d.winnerTeam(pub.winner === 0 ? d.teamA : d.teamB)}
                </h2>
                <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>
                  {coop ? d.coopScoreLine(pub.scores[0]) : `${d.teamA} ${pub.scores[0]} · ${d.teamB} ${pub.scores[1]}`}
                </p>
                <div className={`grid gap-1.5 mt-3 ${pub.players.length > 6 ? 'grid-cols-4' : 'grid-cols-3'}`}>
                  {pub.players.map(p => playerChip(p, pub.players.length > 8))}
                </div>
              </div>
              <div className={`${PANEL} px-3 py-2.5 mt-2`}>
                <h3 className={`disp font-extrabold text-lg ${TXT}`}>{d.recapTitle}</h3>
                <div className="flex flex-col gap-1 mt-1.5 max-h-[340px] overflow-y-auto">
                  {pub.rounds.map((r, i) => {
                    const rs = SPECTRA[r.spectrumIdx];
                    const rp = lang === 'vi' ? rs.vi : rs.en;
                    const rc = r.clueBankIdx !== null ? rs.clues[r.clueBankIdx]?.[lang === 'vi' ? 0 : 1] ?? r.clueText : r.clueText;
                    return (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#14102E] border border-[#3D3480] px-2.5 py-1">
                        <span className="flex-none w-2.5 h-2.5 rounded-full" style={{ background: coop ? '#F5B02E' : TEAM_COLORS[r.activeTeam] }} />
                        <span className={`font-bold text-[13px] ${TXT_MUTED} truncate flex-1`}>{rp[0]}—{rp[1]} · “{rc}”{r.lrPoint ? ' · +1' : ''}</span>
                        <span className={`font-extrabold text-[13px] ${r.points >= 3 ? 'text-[#34D399]' : r.points > 0 ? 'text-[#F5B02E]' : 'text-[#F87171]'}`}>{r.points}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              {me?.isHost ? (
                <div className="flex gap-2 mt-2">
                  <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                  <button className={`${BTN} bg-[#221B4A] border-2 border-[#3D3480] text-[#FFF6E0] flex-1 !py-2.5`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                </div>
              ) : (
                <p className={`font-bold text-sm text-center mt-2 ${TXT_MUTED}`}>{d.waiting}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* reveal overlay: the screen opens, wedges light up */}
      {pub && reveal && (
        <div className="fixed inset-0 z-[70] bg-[#14102E] flex flex-col items-center px-4 py-5 overflow-auto" data-testid="reveal-overlay" role="dialog" aria-modal="true">
          <div className="w-full max-w-md lg:max-w-2xl flex flex-col items-center my-auto">
            <h2 className="disp text-[#FFF6E0] font-extrabold text-2xl text-center leading-tight">{d.revealTitle}</h2>
            <p className="font-bold text-[#B9BCE0] text-sm text-center mt-1">{poles[0]} — {poles[1]} · {d.clueIs}: <span className="text-[#F5B02E] font-extrabold">{clueDisplay}</span></p>
            <div className="w-full max-w-[420px] lg:max-w-[520px] mt-2">
              <DialGauge dial={reveal.dial} target={reveal.target} canDrag={false} onDial={() => {}} coop={coop} testId="reveal-dial" />
            </div>
            <div className="anim-award-pop flex items-baseline gap-2 mt-1" style={{ animationDelay: '120ms' }}>
              <span className="disp font-extrabold text-5xl leading-none" style={{ color: reveal.points >= 3 ? '#34D399' : reveal.points > 0 ? '#F5B02E' : '#F87171' }} data-testid="reveal-points" data-points={reveal.points}>
                <RollingNumber value={reveal.points} />
              </span>
              <span className="disp font-extrabold text-xl text-[#FFF6E0]">{reveal.points === 4 || (coop && reveal.points === 3 && Math.abs(reveal.dial - reveal.target) <= ZONE_CENTER) ? d.bullseye : d.pointsScored(reveal.points)}</span>
            </div>
            {!coop && (
              <p className="font-bold text-sm text-[#B9BCE0] text-center mt-1.5">
                {reveal.lrPoint ? d.lrPointGot : (reveal.points === 4 ? d.lrPointBlocked : d.lrPointMiss)}
              </p>
            )}
            {coop && reveal.points === 3 && Math.abs(reveal.dial - reveal.target) <= ZONE_CENTER && (
              <p className="font-extrabold text-sm text-[#34D399] text-center mt-1.5">{d.bonusCard}</p>
            )}
            {reveal.catchUp && <p className="font-extrabold text-sm text-[#F5B02E] text-center mt-1">{d.catchUpNote}</p>}
            <p className="font-extrabold text-sm text-[#FFF6E0] mt-2">
              {coop ? `${d.teamScore(pub.scores[0])} · ${d.cardsLeft(pub.cardsLeft)}` : `${d.teamA} ${pub.scores[0]} · ${d.teamB} ${pub.scores[1]}`}
            </p>
            {(iAmPsychic || me?.isHost) && (
              <button data-testid="reveal-continue" className={`${BTN} btn-amber w-full max-w-[340px] mt-4 !py-3.5 !text-lg`} onClick={() => getNet().nightAction('skipReveal')}>{d.continueBtn}</button>
            )}
          </div>
        </div>
      )}

      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
      {pub && (
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={WL_REACTIONS} readOnly={psychicMuted} readOnlyNote={d.psychicChatMuted} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
