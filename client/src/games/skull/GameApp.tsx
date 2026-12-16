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

/* ---------- Skull theme: dark leather table, bone discs, rose red.
 *  Gold #F5B02E = points / the bid; red #E4572E = rose / fail;
 *  bone #F3EAD8 = skulls / cream. One colour means one thing. */
const PAGE_BG = 'bg-[#17110D]';
const PANEL = 'bg-[#241A12] border-[3px] border-[#4A3524] rounded-[24px] shadow-[0_5px_0_#0B0705]';
const TXT = 'text-[#F3EAD8]';
const TXT_MUTED = 'text-[#C4A882]';
const TXT_FAINT = 'text-[#8A6F52]';
const INP_DARK = 'bg-[#17110D] border-[3px] border-[#4A3524] rounded-2xl text-[#F3EAD8] placeholder:text-[#8A6F52] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const GREEN = '#34C77B';
const RED = '#E4572E';
const BONE = '#F3EAD8';

function IcoRose({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <circle cx="12" cy="11" r="8.2" fill={RED} />
      <path d="M12 4.5c3 0 5.4 2.3 5.4 5.2 0 3-2.4 5.3-5.4 5.3S6.6 12.7 6.6 9.7C6.6 6.8 9 4.5 12 4.5Z" fill="#F2633F" />
      <path d="M12 6.6c1.9 0 3.3 1.4 3.3 3.1 0 1.8-1.4 3.2-3.3 3.2s-3.3-1.4-3.3-3.2c0-1.7 1.4-3.1 3.3-3.1Z" fill="#C73E24" />
      <circle cx="12" cy="9.7" r="1.4" fill="#7E2A18" />
      <path d="M8.5 17.5c1.2-1.3 2.6-1.9 3.5-1.9s2.3.6 3.5 1.9c-1 .8-2.2 1.2-3.5 1.2s-2.5-.4-3.5-1.2Z" fill="#4E7A3A" />
    </svg>
  );
}
function IcoSkull({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2.5c-4.7 0-8 3.4-8 7.6 0 2.4 1.1 4.3 2.7 5.4v3.1c0 .9.7 1.6 1.6 1.6h7.4c.9 0 1.6-.7 1.6-1.6v-3.1c1.6-1.1 2.7-3 2.7-5.4 0-4.2-3.3-7.6-8-7.6Z" fill={BONE} />
      <circle cx="8.7" cy="10.2" r="2" fill="#17110D" />
      <circle cx="15.3" cy="10.2" r="2" fill="#17110D" />
      <path d="M12 12.6 10.9 14.8h2.2Z" fill="#17110D" />
      <path d="M10 17.4v2.2M12 17.4v2.2M14 17.4v2.2" stroke="#17110D" strokeWidth="1.1" strokeLinecap="round" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#241A12] border-2 text-[#F5B02E] ${urgent ? 'border-[#E4572E] !text-[#FF8A7A]' : 'border-[#4A3524]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/* ---------- a disc: rose / skull face, or the identical back ---------- */
function Disc({ kind, size = 56, faceDown = false, glow = false, dim = false, testId, onClick, disabled }: {
  kind?: 'rose' | 'skull'; size?: number; faceDown?: boolean; glow?: boolean; dim?: boolean;
  testId?: string; onClick?: () => void; disabled?: boolean;
}) {
  const inner = faceDown
    ? <span className="block rounded-full border-2 border-[#F5B02E]/70 w-[62%] h-[62%] flex items-center justify-center"><span className="block w-2.5 h-2.5 rotate-45 bg-[#F5B02E]/70" /></span>
    : kind === 'rose' ? <IcoRose size={size * 0.66} /> : <IcoSkull size={size * 0.66} />;
  const cls = `relative rounded-full flex items-center justify-center flex-none transition-transform duration-300 ${
    faceDown ? 'bg-[#2A1F16] border-[3px] border-[#4A3524]' : 'bg-[#F3EAD8] border-[3px] border-[#17110D]'
  } ${glow ? 'anim-turn-glow ring-2 ring-amber-400' : ''} ${dim ? 'opacity-40' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`;
  const el = (
    <span className={cls} style={{ width: size, height: size, boxShadow: '0 3px 0 #0B0705' }} data-testid={testId} data-kind={faceDown ? undefined : kind} onClick={onClick && !disabled ? onClick : undefined}>
      {inner}
    </span>
  );
  return el;
}

/** A face-down stack: offset discs + count badge (counts are public, kinds are not). */
function StackView({ count, flipped, size = 46 }: { count: number; flipped: ('rose' | 'skull')[]; size?: number }) {
  return (
    <span className="relative inline-flex items-center" data-testid="stack-view" data-count={count}>
      <span className="relative" style={{ width: size + Math.min(2, count) * 5, height: size }}>
        {count === 0 && <span className="block rounded-full border-2 border-dashed border-[#4A3524]" style={{ width: size, height: size }} />}
        {Array.from({ length: Math.min(3, count) }).map((_, i) => (
          <span key={i} className="absolute top-0" style={{ left: i * 5 }}>
            <Disc faceDown size={size} />
          </span>
        ))}
        {count > 0 && <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#F5B02E] text-[#17110D] disp font-extrabold text-sm flex items-center justify-center border-2 border-[#17110D]">{count}</span>}
      </span>
      {flipped.length > 0 && (
        <span className="flex gap-1 ml-2">
          {flipped.map((k, i) => (
            <span key={i} className="anim-pop" data-testid="flipped-disc" data-kind={k}>
              <Disc kind={k} size={size - 12} />
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** Landing hero: a stack of face-down discs, one flipped rose, one skull, a bid chip. */
function HeroCard() {
  return (
    <div className="w-full max-w-[340px] lg:max-w-[420px] mx-auto" aria-hidden>
      <div className="flex items-end justify-center gap-3 py-2">
        <span className="anim-bob"><Disc faceDown size={64} /></span>
        <span className="anim-bob" style={{ animationDelay: '0.2s' }}><Disc faceDown size={64} /></span>
        <span className="anim-bob" style={{ animationDelay: '0.4s' }}><Disc kind="rose" size={72} glow /></span>
        <span className="anim-bob" style={{ animationDelay: '0.6s' }}><Disc kind="skull" size={64} /></span>
      </div>
      <div className="flex justify-center mt-2">
        <span className="inline-flex items-center gap-2 rounded-2xl border-[3px] border-[#17110D] bg-[#F5B02E] text-[#17110D] px-4 py-2 disp font-extrabold text-xl shadow-[0_3px_0_#17110D]">TỐ 2 ĐĨA</span>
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
          <button className="flex-none w-10 h-10 rounded-full bg-[#17110D] border-2 border-[#4A3524] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#17110D] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#F3EAD8]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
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

  // Last round's outcome, shown briefly as a banner when a round ends.
  const [outcomeBanner, setOutcomeBanner] = useState<{ key: string; text: string; win: boolean } | null>(null);
  const roundsLen = pub?.rounds.length ?? 0;
  useEffect(() => {
    if (!pub || roundsLen === 0) { setOutcomeBanner(null); return; }
    const r = pub.rounds[roundsLen - 1];
    const win = r.outcome === 'win';
    const text = win ? d.winChallenge : `${d.loseChallenge} · ${d.lostDisc(r.challengerName)}`;
    setOutcomeBanner({ key: `${roundsLen}:${r.outcome}`, text, win });
    const t = setTimeout(() => setOutcomeBanner(null), 2600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundsLen]);

  const doAnte = (discId: string) => getNet().nightAction('ante', undefined, { discId });
  const doPlace = (discId: string) => getNet().nightAction('place', undefined, { discId });
  const doFlip = (targetId: string) => getNet().nightAction('flip', undefined, { targetId });
  const doChooseLose = (discId: string) => getNet().nightAction('chooseLose', undefined, { discId });
  const doChallenge = () => { getNet().nightAction('challenge', undefined, { amount: bidDraftClamped }); setShowBid(false); };
  const doRaise = () => { getNet().nightAction('raiseBid', undefined, { amount: bidDraftClamped }); setShowBid(false); };

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#241A12] border-2 border-[#4A3524] text-[#F3EAD8] lg:bg-[#FFFBef] lg:border-[#17110D] lg:text-[#17110D] lg:shadow-[0_2px_0_#17110D]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#F3EAD8] text-sm bg-[#241A12] border-2 border-[#4A3524] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#241A12] border-2 border-[#4A3524] text-[#F3EAD8] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#F3EAD8] text-sm bg-[#241A12] border-2 border-[#4A3524] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#4A3524] lg:border-[#17110D]' : 'border-[#4A3524]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#17110D]' : invite ? 'bg-[#241A12] text-[#C4A882] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#241A12] text-[#C4A882]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#17110D]' : invite ? 'bg-[#241A12] text-[#C4A882] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#241A12] text-[#C4A882]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#17110D]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="#17110D"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #3A2415 0%, #17110D 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#F3EAD8] font-extrabold text-4xl sm:text-5xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                <p className="text-[#C4A882] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <HeroCard />
            </div>
            <div className="px-4 pt-3 pb-5 lg:mt-0">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#F3EAD8] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#C4A882] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#C4A882]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#4A3524]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#4A3524]" />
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
  const stripSize = (pub?.players.length ?? 0) > 5 ? 30 : (pub?.players.length ?? 0) > 4 ? 36 : 44;
  const playerStripItem = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts}
        className="flex flex-col items-center gap-0.5 min-w-0" style={{ width: stripSize + 16 }}>
        <span className="relative flex-none">
          <span className={`block rounded-full overflow-hidden bg-[#241A12] flex items-center justify-center border-[3px] border-[#F5B02E] ${mine ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#17110D]' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
            style={{ width: stripSize, height: stripSize }}>
            <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, stripSize - 8)}</span>
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {p.isHost && <span className="absolute -bottom-0.5 -left-1.5"><IcoCrown size={13} /></span>}
          {p.eliminated && <span className="absolute -top-1 -right-1"><IcoSkull size={16} /></span>}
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
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts}
        className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 bg-[#17110D] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: '#F5B02E' }}>
        <span className="relative flex-none">
          <span className="block w-8 h-8 rounded-full overflow-hidden bg-[#241A12] flex items-center justify-center">{avatarNode(p.id, 30)}</span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        </span>
        <span className="flex-1 min-w-0 font-extrabold truncate text-sm">{p.name}{mine ? ` (${d.you})` : ''}</span>
        <span className="flex-none flex gap-0.5" aria-hidden>
          {[0, 1].map(i => (
            <span key={i} className="w-2.5 h-2.5 rounded-full border border-[#F5B02E]" style={{ background: p.points > i ? GOLD : 'transparent' }} />
          ))}
        </span>
        {p.eliminated && <IcoSkull size={15} />}
        {p.isHost && <IcoCrown size={13} />}
        {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
        {ts !== 'idle' && <TurnDot state={ts} size={18} />}
      </div>
    );
  };

  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#241A12] border-2 border-[#4A3524] push flex items-center justify-center text-[#F3EAD8]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT}`}>
          {pub.stage === 'flip' ? `${d.flipTitle} · ${pub.challengerName}` : pub.stage === 'ante' ? d.anteTitle : pub.stage === 'place' ? d.placeTitle : pub.stage === 'bid' ? d.bidTitle : d.chooseLoseTitle}
        </h2>
        <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>{d.roundNo(pub.roundNo)}{pub.bid ? ` · ${d.bidIs(pub.bid.amount)} (${pub.bid.bidderName})` : ''}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  const pointsRow = pub && phase === 'playing' && (
    <div className="flex items-center gap-1.5 overflow-x-auto" data-testid="points-row">
      {pub.players.map(p => (
        <span key={p.id} className={`flex-none inline-flex items-center gap-1 rounded-full px-2 py-1 border-2 ${p.eliminated ? 'border-[#4A3524] opacity-50' : 'border-[#4A3524] bg-[#241A12]'}`} data-testid="points-chip" data-player-id={p.id} data-points={p.points}>
          <span className={`font-extrabold text-xs truncate max-w-[72px] ${TXT}`}>{p.name}</span>
          <span className="flex gap-0.5" aria-hidden>
            {[0, 1].map(i => (
              <span key={i} className="w-2.5 h-2.5 rounded-full border border-[#F5B02E]" style={{ background: p.points > i ? GOLD : 'transparent' }} />
            ))}
          </span>
          {p.eliminated && <IcoSkull size={13} />}
        </span>
      ))}
      <span className="flex-1" />
      {pub.stage === 'flip' && <span className={`disp font-extrabold text-sm ${TXT}`} data-testid="flip-count">{d.flippedCount(pub.flipsDone, pub.bid?.amount ?? 0)}</span>}
    </div>
  );

  /* ---------- the table: every player's mat ---------- */
  const matsGrid = pub && phase === 'playing' && (
    <div className="grid grid-cols-3 gap-1.5" data-testid="mats-grid">
      {pub.players.map(p => {
        const st = stackOf(p.id);
        const flippable = isFlippable(p.id);
        const isBidder = pub.bid?.bidderId === p.id;
        const passed = pub.passedBid.includes(p.id);
        return (
          <button key={p.id} data-testid={`mat-${p.id}`} data-player-id={p.id} data-flippable={flippable ? '1' : '0'}
            disabled={!flippable}
            onClick={() => { if (flippable) doFlip(p.id); }}
            className={`rounded-[20px] border-[3px] px-2 py-1 text-left transition-all ${
              flippable ? 'border-[#F5B02E] bg-[#2E2013] anim-turn-glow cursor-pointer push' : 'border-[#4A3524] bg-[#241A12]'
            } ${passed ? 'opacity-50' : ''} ${p.eliminated ? 'opacity-40' : ''}`}>
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="flex-none w-6 h-6 rounded-full overflow-hidden bg-[#17110D] flex items-center justify-center">{avatarNode(p.id, 22)}</span>
              <span className={`font-extrabold text-xs truncate flex-1 min-w-0 ${TXT}`}>{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
              {isBidder && <span className="flex-none disp font-extrabold text-[11px] bg-[#F5B02E] text-[#17110D] rounded-full px-1.5 py-0.5" data-testid="bid-chip">{pub.bid!.amount}</span>}
              {p.isHost && <span className="flex-none"><IcoCrown size={11} /></span>}
            </span>
            <span className="flex items-center gap-1 mt-1.5">
              <StackView count={st.count} flipped={st.flipped} size={34} />
            </span>
            <span className={`block font-bold text-[10px] leading-none mt-1 ${TXT_FAINT}`}>
              {p.eliminated ? d.eliminated : passed ? d.passedBid : pub.stage === 'ante' && pub.anted.includes(p.id) ? d.anteDone : ''}
            </span>
          </button>
        );
      })}
    </div>
  );

  /* ---------- my hand ---------- */
  const handRow = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-2`} data-testid="hand-row">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.yourDiscs}</span>
        <span className={`font-bold text-xs ${TXT_FAINT}`}>· {myHand.length} · {d.wins(me?.points ?? 0)}</span>
        <span className="flex-1" />
        {pub.stage === 'chooseLose' && iAmChallenger && <span className={`disp font-extrabold text-sm`} style={{ color: RED }}>{d.chooseLoseTitle}</span>}
      </div>
      <div className="flex gap-2.5 mt-1.5 justify-center">
        {myHand.map(disc => {
          const canAnte = pub.stage === 'ante' && !iAnted;
          const canPlace = pub.stage === 'place' && iAmTurn && myHand.length > 0;
          const canLose = pub.stage === 'chooseLose' && iAmChallenger;
          const clickable = canAnte || canPlace || canLose;
          const onTap = () => {
            if (canAnte) doAnte(disc.id);
            else if (canPlace) doPlace(disc.id);
            else if (canLose) doChooseLose(disc.id);
          };
          return (
            <Disc key={disc.id} kind={disc.kind} size={58} glow={clickable} dim={!clickable && pub.stage !== 'flip' && pub.stage !== 'bid'}
              testId={`hand-disc-${disc.id}`} onClick={clickable ? onTap : undefined} disabled={!clickable} />
          );
        })}
        {myHand.length === 0 && <span className={`font-bold text-sm ${TXT_FAINT} py-4`}>—</span>}
      </div>
    </div>
  );

  /* ---------- the action panel: one decision at a time ---------- */
  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-1.5`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'ante' && (
        iAnted
          ? <p className={`font-extrabold text-base ${TXT} text-center py-1.5 flex items-center justify-center gap-2`} data-testid="ante-done"><IcoCheck size={18} className="text-[#34C77B]" /> {d.anteDone}</p>
          : <p className={`disp font-extrabold text-base text-center ${TXT} py-1.5`}>{d.anteHint}</p>
      )}
      {pub.stage === 'ante' && !iAnted && (
        <p className={`font-bold text-xs ${TXT_FAINT} text-center`}>
          {pub.players.filter(p => !p.eliminated && !pub.anted.includes(p.id) && p.id !== joined.playerId).map(p => d.anteWaiting(p.name)).join(' ')}
        </p>
      )}
      {pub.stage === 'place' && (
        iAmTurn ? (
          myHand.length === 0 ? (
            <div>
              <p className={`disp font-extrabold text-base text-center ${TXT}`}>{d.mustChallenge}</p>
              <button data-testid="challenge-open" className={`${BTN} btn-amber w-full mt-1.5`} onClick={() => { setBidDraft(1); setShowBid(true); }}>{d.challengeBtn}</button>
            </div>
          ) : showBid ? (
            <BidStepper d={d} min={1} max={bidMax} value={bidDraftClamped} onChange={setBidDraft}
              confirmTestId="challenge-confirm" confirmLabel={d.challengeBtn} onConfirm={doChallenge}
              onCancel={() => setShowBid(false)} />
          ) : (
            <div className="flex gap-2">
              <p className={`disp font-extrabold text-base ${TXT} flex-1 text-center py-2`}>{d.placeHint}</p>
              <button data-testid="challenge-open" className={`${BTN} bg-[#E4572E] text-white !py-2 !px-4 flex-none`} onClick={() => { setBidDraft(1); setShowBid(true); }}>{d.challengeBtn}</button>
            </div>
          )
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`} data-testid="waiting-place">
            <span className="flex-none">{avatarNode(pub.turnId ?? '', 26)}</span>
            {d.placeTitle} · {playerName(pub.turnId)}
          </p>
        )
      )}
      {pub.stage === 'bid' && (
        iAmTurn ? (
          showBid ? (
            <BidStepper d={d} min={bidMin} max={bidMax} value={bidDraftClamped} onChange={setBidDraft}
              confirmTestId="bid-raise" confirmLabel={d.raiseBtn} onConfirm={doRaise}
              onCancel={() => setShowBid(false)} />
          ) : (
            <div>
              <p className={`disp font-extrabold text-base text-center ${TXT}`}>{d.yourBidTurn}</p>
              <div className="flex gap-2 mt-1.5">
                <button data-testid="bid-open" className={`${BTN} btn-amber flex-1 !py-2`} onClick={() => { setBidDraft(bidMin); setShowBid(true); }}>{d.raiseBtn}</button>
                <button data-testid="bid-pass" className={`${BTN} bg-[#17110D] border-2 border-[#4A3524] text-[#F3EAD8] flex-1 !py-2`} onClick={() => getNet().nightAction('passBid')}>{d.passBtn}</button>
              </div>
            </div>
          )
        ) : pub.bid?.bidderId === joined.playerId ? (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2`}>{d.bidIs(pub.bid.amount)} · {d.bidderIs(pub.bid.bidderName)}</p>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`} data-testid="waiting-bid">
            <span className="flex-none">{avatarNode(pub.turnId ?? '', 26)}</span>
            {d.bidderIs(pub.bid?.bidderName ?? '')} · {d.bidIs(pub.bid?.amount ?? 0)}
          </p>
        )
      )}
      {pub.stage === 'flip' && (
        iAmChallenger ? (
          <p className={`disp font-extrabold text-base text-center ${TXT} py-1.5`}>
            {myStackCount > 0 ? d.flipYourStack : d.flipAny} · {d.flippedCount(pub.flipsDone, pub.bid?.amount ?? 0)}
          </p>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`} data-testid="waiting-flip">
            <span className="flex-none">{avatarNode(pub.challengerId ?? '', 26)}</span>
            {d.flippingFor(pub.challengerName ?? '')} · {d.flippedCount(pub.flipsDone, pub.bid?.amount ?? 0)}
          </p>
        )
      )}
      {pub.stage === 'chooseLose' && (
        iAmChallenger ? (
          <p className={`disp font-extrabold text-base text-center ${TXT} py-1.5`}>{d.chooseLoseHint}</p>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2`}>{d.chooseLoseTitle} · {pub.challengerName}</p>
        )
      )}
    </div>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #3A2415 0%, #17110D 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoSkull size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#241A12] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#0B0705]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#F3EAD8] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#17110D] border-2 border-[#4A3524] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#17110D] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#17110D] border border-[#4A3524] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#17110D] border-2 border-[#4A3524] text-red-400 push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#17110D] border-2 border-[#4A3524] text-red-400 push flex items-center justify-center`} title={d.kick}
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
              <div className="bg-[#1E150E] border-[3px] border-[#4A3524] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#0B0705]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #3A2415 0%, #1E150E 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#F3EAD8] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroCard /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#241A12] border-2 border-[#4A3524] push flex items-center justify-center text-[#F3EAD8]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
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
                  {me?.isHost && bots.length < 5 && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#17110D] border-2 border-[#4A3524] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
                  )}
                </div>
                <div className={`flex flex-col ${crowded ? 'gap-1 mt-1' : 'gap-1.5 mt-1.5'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
                <p className={`font-bold text-xs ${TXT_FAINT} ${crowded ? 'mt-1.5' : 'mt-2'}`}>{d.soloHint}</p>
              </div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.turnTime}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[30, 60, 90, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#17110D] text-[#17110D]' : 'bg-[#17110D] border-[#4A3524] text-[#C4A882]'} disabled:opacity-60`}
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
              {pointsRow}
              {outcomeBanner && (
                <div key={outcomeBanner.key} className="anim-pop rounded-2xl border-2 px-3 py-1 text-center font-extrabold text-sm"
                  style={{ borderColor: outcomeBanner.win ? GREEN : RED, color: outcomeBanner.win ? GREEN : '#FF8A7A', background: '#17110D' }}
                  data-testid="outcome-banner">
                  {outcomeBanner.text}
                </div>
              )}
              {matsGrid}
              {handRow}
              {stagePanel}
              <div className="lg:hidden">
                <div className="flex flex-wrap justify-center gap-x-1.5 gap-y-1" data-testid="players-strip">
                  {pub.players.map(p => playerStripItem(p))}
                </div>
                <button data-testid="chat-open" className="w-full h-8 text-left bg-[#241A12] border-2 border-[#4A3524] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                  {lastChat ? (
                    <>
                      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
                      <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, SK_REACTIONS)}</span>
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
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={SK_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const winner = pub.players.find(p => p.id === pub.winnerId);
          return (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <button className="w-10 h-10 flex-none rounded-2xl bg-[#241A12] border-2 border-[#4A3524] push flex items-center justify-center text-[#F3EAD8]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
              <div>
                <div className="rounded-[24px] border-[3px] px-4 py-3 text-center shadow-[0_5px_0_#0B0705]"
                  style={{ borderColor: GOLD, background: 'linear-gradient(160deg,#F5B02E33,#241A12 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{d.results.toUpperCase()}</p>
                  <h2 className="disp font-extrabold text-4xl leading-none mt-2 text-[#F3EAD8]" data-testid="results-title">
                    <IcoTrophy size={30} className="inline-block mr-2" />{d.winnerIs(winner?.name ?? '?')}
                  </h2>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-2`}>{d.resultsSub}</p>
                  <p className="disp font-extrabold text-xl leading-tight mt-2" style={{ color: GOLD }} data-testid="results-score" data-score={winner?.points ?? 0}>
                    <RollingNumber value={winner?.points ?? 0} /> / 2
                  </p>
                </div>
                <div className={`${PANEL} px-3 py-2.5 mt-2`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle.toUpperCase()}</h3>
                  <div className="flex flex-col gap-1.5 mt-1.5">
                    {pub.players.map(p => (
                      <div key={p.id} data-testid="results-player" data-player-id={p.id} data-points={p.points} className="flex items-center gap-2 rounded-xl bg-[#17110D] border border-[#4A3524] px-2.5 py-1.5">
                        <span className="flex-none">{avatarNode(p.id, 26)}</span>
                        <span className={`font-bold text-sm ${TXT} truncate flex-1 min-w-0`}>{p.name}{p.eliminated ? ` · ${d.eliminated}` : ''}</span>
                        <span className="flex gap-0.5" aria-hidden>
                          {[0, 1].map(i => (
                            <span key={i} className="w-2.5 h-2.5 rounded-full border border-[#F5B02E]" style={{ background: p.points > i ? GOLD : 'transparent' }} />
                          ))}
                        </span>
                        <span className="disp font-extrabold text-sm" style={{ color: GOLD }}>{d.wins(p.points)}</span>
                      </div>
                    ))}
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
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#17110D] border border-[#4A3524] px-2.5 py-1.5">
                        <span className="flex-none w-2.5 h-2.5 rounded-full" style={{ background: r.outcome === 'win' ? GREEN : RED }} />
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-1 min-w-0`}>
                          {d.roundNo(r.round)}: {r.challengerName} · {d.recapBid(r.bid)}
                          {r.outcome === 'fail' && r.skullOwnerName ? ` · ${d.skullOwner(r.skullOwnerName)}` : ''}
                        </span>
                        <span className="flex gap-0.5 flex-none" aria-hidden>
                          {r.flips.map((f, fi) => <Disc key={fi} kind={f.kind} size={18} />)}
                        </span>
                        <span className="font-extrabold text-sm flex-none" style={{ color: r.outcome === 'win' ? GREEN : RED }}>{r.outcome === 'win' ? d.recapWin : d.recapFail}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex flex-col lg:flex-row gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#241A12] border-2 border-[#4A3524] text-[#F3EAD8] flex-1 !py-2.5`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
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
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={SK_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}

/** Bid stepper: minus / amount / plus + confirm + cancel. */
function BidStepper({ d, min, max, value, onChange, confirmTestId, confirmLabel, onConfirm, onCancel }: {
  d: any; min: number; max: number; value: number; onChange: (n: number) => void;
  confirmTestId: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div data-testid="bid-stepper">
      <p className={`disp font-extrabold text-base text-center ${TXT}`}>{d.bidTitle}</p>
      <div className="flex items-center gap-2 mt-1.5">
        <button data-testid="bid-minus" className="w-11 h-11 flex-none rounded-2xl bg-[#17110D] border-2 border-[#4A3524] text-[#F3EAD8] disp font-extrabold text-2xl push" disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}>−</button>
        <span className="flex-1 text-center disp font-extrabold text-2xl text-[#F5B02E]" data-testid="bid-amount" data-value={value}>{d.bidUnit(value)}</span>
        <button data-testid="bid-plus" className="w-11 h-11 flex-none rounded-2xl bg-[#17110D] border-2 border-[#4A3524] text-[#F3EAD8] disp font-extrabold text-2xl push" disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      </div>
      <p className={`font-bold text-xs ${TXT_FAINT} text-center mt-1`}>{d.bidHint}</p>
      <div className="flex gap-2 mt-1.5">
        <button data-testid={confirmTestId} className={`${BTN} btn-amber flex-1 !py-2`} onClick={onConfirm}>{confirmLabel}</button>
        <button data-testid="bid-cancel" className={`${BTN} bg-[#17110D] border-2 border-[#4A3524] text-[#F3EAD8] flex-1 !py-2`} onClick={onCancel}>{d.cancelBid}</button>
      </div>
    </div>
  );
}
