import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { TurnDot } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS } from '../../../../games/dixit/logic';

const SESSION_KEY = 'ct_guest_session:dixit';
const SK_REACTIONS = ['✨', '🤔', '😅', '🎉', '🔥', '❓'];

/* ---------- Dixit theme: deep indigo night sky, gold = the clue /
 *  the storyteller, violet = the table. One colour means one thing. */
const PAGE_BG = 'bg-[#12162E]';
const PANEL = 'bg-[#1C2342] border-[3px] border-[#39447A] rounded-[24px] shadow-[0_5px_0_#080A18]';
const TXT = 'text-[#EDEAFF]';
const TXT_MUTED = 'text-[#A9B1D6]';
const TXT_FAINT = 'text-[#6E78A8]';
const INP_DARK = 'bg-[#12162E] border-[3px] border-[#39447A] rounded-2xl text-[#EDEAFF] placeholder:text-[#6E78A8] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const GREEN = '#34C77B';
const RED = '#E4572E';
const VIOLET = '#8B7CF6';

const artUrl = (cardId: string) => `/art/dixit/${cardId}.webp`;

function IcoCross({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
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
function IcoMoon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M20 13.5A8.5 8.5 0 0 1 10.5 4 8.5 8.5 0 1 0 20 13.5Z" fill={GOLD} />
    </svg>
  );
}

/** True on short viewports (125% zoom ≈ 675px tall): cards shrink so
 *  every stage still fits one screen without scrolling. */
function useShortViewport() {
  const [short, setShort] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-height: 700px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-height: 700px)');
    const fn = () => setShort(mq.matches);
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, []);
  return short;
}
/** True on narrow phones: the table of 8 cards drops a size so it
 *  stays two short rows instead of three tall ones. */
function useNarrowViewport() {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 480px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 480px)');
    const fn = () => setNarrow(mq.matches);
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, []);
  return narrow;
}
/** True on laptop widths: the side rail is visible. */
function useWideViewport() {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const fn = () => setWide(mq.matches);
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, []);
  return wide;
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#1C2342] border-2 text-[#F5B02E] ${urgent ? 'border-[#E4572E] !text-[#FF8A7A]' : 'border-[#39447A]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/* ---------- one Dixit picture card: real art, portrait 1:2 ---------- */
function DixitCard({ cardId, width = 64, glow = false, dim = false, selected = false, testId, onClick, disabled, badge }: {
  cardId: string; width?: number; glow?: boolean; dim?: boolean; selected?: boolean;
  testId?: string; onClick?: () => void; disabled?: boolean; badge?: React.ReactNode;
}) {
  const h = Math.round(width * 2);
  return (
    <span className={`block relative rounded-xl flex-none overflow-hidden transition-transform duration-300 border-[3px] ${selected ? 'border-[#F5B02E] -translate-y-2 scale-105 shadow-[0_8px_20px_rgba(245,176,46,0.45)]' : 'border-[#080A18]'} ${glow ? 'anim-turn-glow ring-2 ring-amber-400' : ''} ${dim ? 'opacity-40' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`}
      style={{ width, height: h, boxShadow: '0 3px 0 #080A18' }}
      data-testid={testId} data-card-id={cardId} onClick={onClick && !disabled ? onClick : undefined}>
      <img src={artUrl(cardId)} alt="" draggable={false} className="w-full h-full object-cover" />
      {badge}
    </span>
  );
}

/** Card back: indigo with a gold crescent moon (the draw pile). */
function CardBack({ width = 64 }: { width?: number }) {
  return (
    <span className="relative rounded-xl flex-none overflow-hidden border-[3px] border-[#080A18] flex items-center justify-center"
      style={{ width, height: Math.round(width * 2), background: 'linear-gradient(160deg,#2A3568,#12162E)', boxShadow: '0 3px 0 #080A18' }}>
      <span className="block w-[70%] h-[70%] rounded-lg border-2 border-[#F5B02E]/50 flex items-center justify-center">
        <IcoMoon size={Math.round(width * 0.4)} />
      </span>
    </span>
  );
}

/** Landing hero: a fan of three real Dixit cards + the clue bubble. */
function HeroCard({ small = false }: { small?: boolean }) {
  const w = small ? 46 : 62;
  const wBig = small ? 56 : 76;
  return (
    <div className="w-full max-w-[340px] lg:max-w-[420px] mx-auto" aria-hidden>
      <div className={`flex items-end justify-center gap-2 ${small ? 'py-1' : 'py-2'}`}>
        <span className="anim-bob" style={{ transform: 'rotate(-9deg)' }}><DixitCard cardId="dixit-02" width={w} /></span>
        <span className="anim-bob" style={{ animationDelay: '0.25s' }}><DixitCard cardId="dixit-01" width={wBig} glow /></span>
        <span className="anim-bob" style={{ animationDelay: '0.5s', transform: 'rotate(9deg)' }}><DixitCard cardId="dixit-24" width={w} /></span>
      </div>
      <div className={`flex justify-center ${small ? 'mt-1' : 'mt-2'}`}>
        <span className={`inline-flex items-center gap-2 rounded-2xl border-[3px] border-[#080A18] bg-[#F5B02E] text-[#12162E] px-4 py-2 disp font-extrabold ${small ? 'text-base' : 'text-xl'} shadow-[0_3px_0_#080A18]`}>“BAY LÊN…”</span>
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
          <button className="flex-none w-10 h-10 rounded-full bg-[#12162E] border-2 border-[#39447A] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#12162E] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#EDEAFF]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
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

export default function DixitApp() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const shortVp = useShortViewport();
  const narrowVp = useNarrowViewport();
  const wideVp = useWideViewport();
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
  // Local selections, reset on every new round / stage.
  const [clueCard, setClueCard] = useState<string | null>(null);
  const [clueText, setClueText] = useState('');
  const [submitSel, setSubmitSel] = useState<string[]>([]);
  const [voteSel, setVoteSel] = useState<number | null>(null);
  useEffect(() => { setClueCard(null); setClueText(''); setSubmitSel([]); setVoteSel(null); }, [pub?.roundNo, pub?.stage]);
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
      }, 'dixit');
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

  // Stage-change cues: a pop when the table is laid out, a win sting
  // on the reveal when I gained points.
  const prevStageKey = useRef('');
  useEffect(() => {
    if (!pub) return;
    const key = `${pub.phase}:${pub.stage ?? ''}:${pub.roundNo}`;
    if (prevStageKey.current && prevStageKey.current !== key) {
      if (pub.phase === 'results') sfx('win', muted);
      else if (pub.stage === 'vote') sfx('pop', muted);
      else if (pub.stage === 'reveal' && pub.lastRound) {
        const myGain = pub.lastRound.gains.find(g => g.playerId === joined?.playerId);
        sfx(myGain && myGain.points > 0 ? 'win' : 'pop', muted);
      } else if (pub.stage === 'submit') sfx('pop', muted);
    }
    prevStageKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.stage, pub?.roundNo]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'dixit', getNet().getBrokerUrl?.());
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
  const iAmStoryteller = !!pub && pub.storytellerId === joined?.playerId;
  const myHand = priv?.hand ?? [];
  const mySubmitted = priv?.mySubmitted ?? [];
  const myVote = priv?.myVote ?? null;
  const iSubmitted = !!pub?.players.find(p => p.id === joined?.playerId)?.submitted;
  const iVoted = !!pub?.players.find(p => p.id === joined?.playerId)?.voted;
  const submitWant = pub?.submitCount ?? 1;
  const target = pub?.config.targetScore ?? 30;
  const myScore = me?.score ?? 0;

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    if (pub.stage === 'clue' && pid === pub.storytellerId) return 'turn';
    if (pub.stage === 'submit') {
      if (pid === pub.storytellerId) return 'idle';
      return pub.submittedIds.includes(pid) ? 'done' : 'turn';
    }
    if (pub.stage === 'vote') {
      if (pid === pub.storytellerId) return 'idle';
      return pub.votedIds.includes(pid) ? 'done' : 'turn';
    }
    if (pub.stage === 'reveal' && pid === pub.storytellerId) return 'turn';
    return 'idle';
  };

  const doClue = () => {
    if (!clueCard || !clueText.trim()) return;
    getNet().nightAction('clue', undefined, { cardId: clueCard, text: clueText.trim() });
    setClueCard(null); setClueText('');
  };
  const doSubmit = () => {
    if (submitSel.length !== submitWant) return;
    getNet().nightAction('submit', undefined, { cardIds: submitSel });
    setSubmitSel([]);
  };
  const doVote = () => {
    if (voteSel === null) return;
    getNet().nightAction('vote', undefined, { slot: voteSel });
    setVoteSel(null);
  };
  const toggleSubmitCard = (cardId: string) => {
    setSubmitSel(prev => {
      if (prev.includes(cardId)) return prev.filter(x => x !== cardId);
      if (prev.length >= submitWant) return [...prev.slice(1), cardId];
      return [...prev, cardId];
    });
  };

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#1C2342] border-2 border-[#39447A] text-[#EDEAFF] lg:bg-[#FFFBef] lg:border-[#12162E] lg:text-[#12162E] lg:shadow-[0_2px_0_#12162E]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#EDEAFF] text-sm bg-[#1C2342] border-2 border-[#39447A] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#1C2342] border-2 border-[#39447A] text-[#EDEAFF] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#EDEAFF] text-sm bg-[#1C2342] border-2 border-[#39447A] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#39447A] lg:border-[#12162E]' : 'border-[#39447A]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#12162E]' : invite ? 'bg-[#1C2342] text-[#A9B1D6] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#1C2342] text-[#A9B1D6]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#12162E]' : invite ? 'bg-[#1C2342] text-[#A9B1D6] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#1C2342] text-[#A9B1D6]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#12162E]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="#12162E"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #2A3568 0%, #12162E 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className={`disp text-[#EDEAFF] font-extrabold ${shortVp ? 'text-3xl' : 'text-4xl sm:text-5xl'} leading-none mt-1.5 whitespace-nowrap`}>{d.title}</h1>
                {!shortVp && <p className="text-[#A9B1D6] font-bold mt-2 leading-snug">{d.subtitle}</p>}
              </div>
              <HeroCard small={shortVp} />
            </div>
            <div className="px-4 pt-3 pb-5 lg:mt-0">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#EDEAFF] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#A9B1D6] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#A9B1D6]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 ${shortVp ? 'py-2' : 'py-3'} font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3 ${shortVp ? '!py-2' : ''}`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className={`flex items-center gap-3 ${shortVp ? 'mt-3 mb-2' : 'mt-4 mb-3'}`}>
                <span className="flex-1 border-t-2 border-[#39447A]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#39447A]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 ${shortVp ? 'py-2' : 'py-3'} font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#E4572E] text-white' : 'btn-dark'} ${shortVp ? '!py-2' : ''}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className={`font-bold text-sm ${TXT_MUTED} underline inline-flex items-center gap-1`} onClick={() => setForceCreate(true)}><IcoPlus size={13} /> {d.create}</button></p>)}
              {statusBlock(false)}
              {!status && !error && !shortVp && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-3`}>{d.landingFoot}</p>}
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
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts} data-score={p.score}
        className="flex flex-col items-center gap-0.5 min-w-0" style={{ width: stripSize + 16 }}>
        <span className="relative flex-none">
          <span className={`block rounded-full overflow-hidden bg-[#1C2342] flex items-center justify-center border-[3px] border-[#F5B02E] ${mine ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#12162E]' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
            style={{ width: stripSize, height: stripSize }}>
            <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, stripSize - 8)}</span>
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {p.isHost && <span className="absolute -bottom-0.5 -left-1.5"><IcoCrown size={13} /></span>}
          {p.id === pub?.storytellerId && pub?.phase === 'playing' && <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#F5B02E] border-2 border-[#12162E] flex items-center justify-center"><IcoMoon size={10} /></span>}
          {ts !== 'idle' && <span className="absolute -bottom-1 -right-1.5"><TurnDot state={ts} size={18} /></span>}
        </span>
        <span className={`font-extrabold text-[11px] text-center leading-tight truncate w-full ${TXT}`}>
          {p.name}{mine ? ` (${d.you})` : ''}
        </span>
        <span className="disp font-extrabold text-sm leading-none" style={{ color: GOLD }}>{p.score}</span>
        {!p.connected && <span className="text-[9px] font-bold text-red-400 -mt-0.5">{d.offline}</span>}
      </div>
    );
  };

  const railRow = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts} data-score={p.score}
        className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 bg-[#12162E] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: '#F5B02E' }}>
        <span className="relative flex-none">
          <span className="block w-8 h-8 rounded-full overflow-hidden bg-[#1C2342] flex items-center justify-center">{avatarNode(p.id, 30)}</span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        </span>
        <span className="flex-1 min-w-0 font-extrabold truncate text-sm">{p.name}{mine ? ` (${d.you})` : ''}</span>
        <span className="flex-none w-16 h-2 rounded-full bg-[#1C2342] overflow-hidden" title={d.pointsUnit(p.score)}>
          <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (p.score / target) * 100)}%`, background: GOLD }} />
        </span>
        <span className="flex-none disp font-extrabold text-sm" style={{ color: GOLD }} data-testid="rail-score">{p.score}</span>
        {p.id === pub?.storytellerId && pub?.phase === 'playing' && <span title={d.clueTitle}><IcoMoon size={14} /></span>}
        {p.isHost && <IcoCrown size={13} />}
        {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
        {ts !== 'idle' && <TurnDot state={ts} size={18} />}
      </div>
    );
  };

  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#1C2342] border-2 border-[#39447A] push flex items-center justify-center text-[#EDEAFF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT}`}>
          {pub.stage === 'clue' ? (iAmStoryteller ? d.clueTitle : d.clueWaiting(playerName(pub.storytellerId))) : pub.stage === 'submit' ? d.submitTitle : pub.stage === 'vote' ? d.voteTitle : d.revealTitle}
        </h2>
        <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>{d.roundNo(pub.roundNo)} · {d.pointsUnit(myScore)} / {target}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- the clue bubble + the table of numbered cards ---------- */
  const centerArea = pub && phase === 'playing' && (
    <div className="rounded-[20px] border-[3px] border-[#39447A] bg-[#1C2342] px-3 py-1.5" data-testid="center-area" data-stage={pub.stage ?? ''}>
      {pub.clue && (
        <p className="disp font-extrabold text-base leading-tight text-center mb-1.5" style={{ color: GOLD }} data-testid="clue-bubble" data-clue={pub.clue}>
          “{pub.clue}” <span className={`font-bold text-xs ${TXT_MUTED}`}>— {playerName(pub.storytellerId)}</span>
        </p>
      )}
      {pub.table.length > 0 ? (
        <div className="flex gap-1.5 flex-wrap justify-center" data-testid="table-row">
          {pub.table.map(slot => {
            const isMine = mySubmitted.includes(slot.cardId);
            const isStoryCard = pub.stage === 'reveal' && slot.ownerId === pub.storytellerId;
            const votes = pub.stage === 'reveal' ? slot.votes : 0;
            const canVote = pub.stage === 'vote' && !iVoted && !isMine;
            const selected = voteSel === slot.slot;
            return (
              <span key={slot.slot} className="flex flex-col items-center gap-0.5">
                <DixitCard cardId={slot.cardId} width={pub.table.length > 5 ? (narrowVp ? 44 : shortVp ? 46 : 58) : (narrowVp ? 48 : shortVp ? 52 : 66)}
                  glow={isStoryCard} dim={pub.stage === 'vote' && isMine} selected={selected}
                  testId={`table-slot-${slot.slot}`}
                  onClick={canVote ? () => setVoteSel(selected ? null : slot.slot) : undefined}
                  disabled={!canVote}
                  badge={<>
                    <span className="absolute top-1 left-1 min-w-6 h-6 px-1 rounded-full bg-[#12162E]/85 text-[#EDEAFF] disp font-extrabold text-sm flex items-center justify-center border-2 border-[#EDEAFF]/70" data-testid={`table-slot-num-${slot.slot}`}>{slot.slot}</span>
                    {pub.stage === 'reveal' && votes > 0 && (
                      <span className="absolute bottom-1 right-1 min-w-6 h-6 px-1 rounded-full bg-[#F5B02E] text-[#12162E] disp font-extrabold text-xs flex items-center justify-center border-2 border-[#12162E]" data-testid={`table-slot-votes-${slot.slot}`}>{lang === 'vi' ? `${votes} phiếu` : `${votes} vote${votes > 1 ? 's' : ''}`}</span>
                    )}
                    {pub.stage === 'reveal' && isStoryCard && (
                      <span className="absolute bottom-1 left-1 rounded-full bg-[#12162E]/85 text-[#F5B02E] disp font-extrabold text-[10px] px-1.5 py-0.5 border border-[#F5B02E]/70">{d.storyCardIs}</span>
                    )}
                  </>} />
                {(pub.stage === 'reveal' || isMine) && (
                  <span className={`font-extrabold text-[10px] leading-none ${isMine ? TXT_FAINT : TXT_MUTED}`}>
                    {pub.stage === 'reveal' ? playerName(slot.ownerId) : d.voteOwn}
                  </span>
                )}
              </span>
            );
          })}
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 py-1">
          <CardBack width={40} />
          <p className={`font-bold text-sm ${TXT_MUTED} text-center`}>
            {pub.stage === 'clue' ? d.clueWaiting(playerName(pub.storytellerId)) : d.submitTitle}
          </p>
        </div>
      )}
      {pub.stage === 'reveal' && pub.lastRound && (
        <div className="grid gap-1 mt-2 grid-cols-2" data-testid="reveal-gains">
          {pub.lastRound.gains.map(g => {
            const parts: string[] = [];
            if (g.correct) parts.push(g.playerId === pub.storytellerId ? d.gainStory : d.gainCorrect);
            else if (g.points > g.decoyVotes) parts.push(d.gainConsolation);
            if (g.decoyVotes > 0) parts.push(d.gainDecoy(g.decoyVotes));
            return (
              <div key={g.playerId} className="flex items-center gap-2 rounded-xl bg-[#12162E] border border-[#39447A] px-2.5 py-1" data-testid="reveal-gain" data-player-id={g.playerId} data-points={g.points}>
                <span className="flex-none">{avatarNode(g.playerId, 22)}</span>
                <span className={`font-bold text-sm ${TXT} truncate flex-1 min-w-0`}>{g.name}</span>
                <span className={`disp font-extrabold text-sm whitespace-nowrap flex-none`} style={{ color: g.points > 0 ? GREEN : TXT_FAINT }}>
                  +{g.points} · {parts.join(' · ') || d.noGain}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  /* ---------- my hand: an overlapping fan of real picture cards ---------- */
  const handRow = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-2`} data-testid="hand-row">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.yourHand}</span>
        <span className="flex-1" />
        {pub.stage === 'submit' && iSubmitted && <span className={`font-extrabold text-xs`} style={{ color: GREEN }}>{d.submitDone}</span>}
        {pub.stage === 'vote' && iVoted && <span className={`font-extrabold text-xs`} style={{ color: GREEN }}>{d.voteDone}</span>}
      </div>
      <div className="flex justify-center mt-1.5" style={{ minHeight: shortVp ? 96 : 132 }}>
        <div className="flex" style={{ paddingLeft: 8 }}>
          {myHand.map((c, i) => {
            const canClue = pub.stage === 'clue' && iAmStoryteller;
            const canSubmit = pub.stage === 'submit' && !iSubmitted;
            const selected = (canClue && clueCard === c.id) || (canSubmit && submitSel.includes(c.id));
            const inHand = mySubmitted.includes(c.id);
            return (
              <span key={c.id} style={{ marginLeft: i === 0 ? 0 : -26, zIndex: selected ? 10 : i }} className="relative">
                <DixitCard cardId={c.id} width={shortVp ? 48 : 62} selected={selected} dim={inHand || (!canClue && !canSubmit)}
                  testId={`hand-card-${c.id}`}
                  onClick={canClue ? () => setClueCard(selected ? null : c.id) : canSubmit ? () => toggleSubmitCard(c.id) : undefined}
                  disabled={!canClue && !canSubmit}
                  badge={canSubmit && submitSel.includes(c.id) ? (
                    <span className="absolute top-1 right-1 min-w-6 h-6 px-1 rounded-full bg-[#34C77B] text-[#12162E] disp font-extrabold text-sm flex items-center justify-center border-2 border-[#12162E]">{submitSel.indexOf(c.id) + 1}</span>
                  ) : undefined} />
              </span>
            );
          })}
          {myHand.length === 0 && <span className={`font-bold text-sm ${TXT_FAINT} py-4`}>—</span>}
        </div>
      </div>
    </div>
  );

  /* ---------- the action panel: one decision at a time ---------- */
  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-1.5`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'clue' && (
        iAmStoryteller ? (
          <div>
            <p className={`disp font-extrabold text-base text-center ${TXT}`}>{clueCard ? d.cluePickCard : d.clueTitle}</p>
            <div className="flex gap-2 mt-1.5">
              <input className={`${INP_DARK} flex-1 min-w-0 px-3 py-2 font-bold`} placeholder={d.cluePh}
                value={clueText} maxLength={80} data-testid="clue-input"
                onChange={e => setClueText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') doClue(); }} />
              <button data-testid="clue-submit" className={`${BTN} btn-amber !py-2`} disabled={!clueCard || !clueText.trim()} onClick={doClue}>{d.clueButton}</button>
            </div>
          </div>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2 flex items-center justify-center gap-2`} data-testid="waiting-clue">
            <span className="flex-none">{avatarNode(pub.storytellerId ?? '', 26)}</span>
            {d.clueWaiting(playerName(pub.storytellerId))}
          </p>
        )
      )}
      {pub.stage === 'submit' && (
        iAmStoryteller ? (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2`} data-testid="waiting-submit">
            {d.submitTitle} · {pub.submittedIds.length}/{pub.players.length - 1}
          </p>
        ) : iSubmitted ? (
          <p className={`font-extrabold text-sm text-center py-2`} style={{ color: GREEN }} data-testid="submit-done">{d.submitDone} ✓</p>
        ) : (
          <div>
            <p className={`disp font-extrabold text-base text-center ${TXT}`}>{d.submitPick(submitWant)}</p>
            <button data-testid="submit-button" className={`${BTN} btn-amber w-full mt-1.5 !py-2`} disabled={submitSel.length !== submitWant} onClick={doSubmit}>
              {submitWant > 1 ? d.submitButton2 : d.submitButton} ({submitSel.length}/{submitWant})
            </button>
          </div>
        )
      )}
      {pub.stage === 'vote' && (
        iAmStoryteller ? (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-2`} data-testid="waiting-vote">
            {d.voteTitle} · {pub.votedIds.length}/{pub.players.length - 1}
          </p>
        ) : iVoted ? (
          <p className={`font-extrabold text-sm text-center py-2`} style={{ color: GREEN }} data-testid="vote-done">{d.voteDone} ✓</p>
        ) : (
          <div>
            <p className={`disp font-extrabold text-base text-center ${TXT}`}>{d.votePick}</p>
            <button data-testid="vote-button" className={`${BTN} btn-amber w-full mt-1.5 !py-2`} disabled={voteSel === null} onClick={doVote}>{d.voteButton}</button>
          </div>
        )
      )}
      {pub.stage === 'reveal' && (
        <div className="flex items-center gap-2">
          <p className={`font-bold text-sm ${TXT_MUTED} flex-1 text-center`}>{d.revealAuto}</p>
          {iAmStoryteller && (
            <button data-testid="continue-round" className={`${BTN} btn-amber !py-2`} onClick={() => getNet().nightAction('continueRound')}>{d.continueButton}</button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #2A3568 0%, #12162E 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoMoon size={26} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#1C2342] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#080A18]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-2xl tracking-[0.18em] text-[#EDEAFF] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#12162E] border-2 border-[#39447A] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#12162E] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#12162E] border border-[#39447A] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#12162E] border-2 border-[#39447A] text-red-400 push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#12162E] border-2 border-[#39447A] text-red-400 push flex items-center justify-center`} title={d.kick}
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
              <div className="bg-[#1A2040] border-[3px] border-[#39447A] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#080A18]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #2A3568 0%, #1A2040 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#EDEAFF] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroCard /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#1C2342] border-2 border-[#39447A] push flex items-center justify-center text-[#EDEAFF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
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
                  {me?.isHost && bots.length < 7 && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#12162E] border-2 border-[#39447A] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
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
                    {[60, 90, 120, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#12162E] text-[#12162E]' : 'bg-[#12162E] border-[#39447A] text-[#A9B1D6]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                        {v === 0 ? d.freeTime : d.secondsUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.targetScore}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[20, 30, 40].map(v => (
                      <button key={v} data-testid={`target-score-${v}`} aria-pressed={pub.config.targetScore === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.targetScore === v ? 'bg-[#F5B02E] border-[#12162E] text-[#12162E]' : 'bg-[#12162E] border-[#39447A] text-[#A9B1D6]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { targetScore: v } }); }}>
                        {v}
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
              {centerArea}
              {!(pub.stage === 'reveal' && shortVp) && handRow}
              {stagePanel}
              {!(pub.stage === 'reveal' && shortVp) && (
              <div className="lg:hidden">
                <div className="flex flex-nowrap gap-x-1.5 overflow-x-auto w-fit max-w-full mx-auto" data-testid="players-strip">
                  {pub.players.map(p => playerStripItem(p))}
                </div>
                <button data-testid="chat-open" className="w-full h-8 text-left bg-[#1C2342] border-2 border-[#39447A] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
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
              )}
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
          const winners = pub.players.filter(p => pub.winnerIds.includes(p.id));
          const sorted = [...pub.players].sort((a, b) => b.score - a.score);
          return (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <button className="w-10 h-10 flex-none rounded-2xl bg-[#1C2342] border-2 border-[#39447A] push flex items-center justify-center text-[#EDEAFF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-8 md:items-start">
              <div>
                <div className="rounded-[24px] border-[3px] px-4 py-3 text-center shadow-[0_5px_0_#080A18]"
                  style={{ borderColor: GOLD, background: 'linear-gradient(160deg,#F5B02E33,#1C2342 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{d.results.toUpperCase()}</p>
                  <h2 className="disp font-extrabold text-4xl leading-none mt-2 text-[#EDEAFF]" data-testid="results-title">
                    <IcoTrophy size={30} className="inline-block mr-2" />
                    {winners.length > 1 ? d.winnersTie(winners.map(w => w.name).join(' · ')) : d.winnerIs(winners[0]?.name ?? '?')}
                  </h2>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-2`}>{d.resultsSub}</p>
                  <div className="grid grid-cols-2 gap-1.5 mt-3">
                    {sorted.map(p => (
                      <div key={p.id} data-testid="results-player" data-player-id={p.id} data-winner={pub.winnerIds.includes(p.id) ? '1' : '0'} className="flex items-center gap-2 rounded-xl bg-[#12162E] border border-[#39447A] px-2.5 py-1.5">
                        <span className="flex-none">{avatarNode(p.id, 26)}</span>
                        <span className={`font-bold text-sm ${TXT} truncate flex-1 min-w-0 text-left`}>{p.name}</span>
                        {pub.winnerIds.includes(p.id) && <IcoTrophy size={14} />}
                        <span className="disp font-extrabold text-lg" style={{ color: GOLD }}>{p.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <div className={`${PANEL} px-3 py-2.5 mt-2 md:mt-0`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                  <div className={`flex flex-col gap-1 mt-1.5 ${wideVp ? 'max-h-[400px]' : 'max-h-[140px]'} overflow-y-auto`}>
                    {pub.rounds.map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#12162E] border border-[#39447A] px-2.5 py-1.5">
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-1 min-w-0`}>
                          {d.roundNo(r.round)}: {d.recapStory(r.storytellerName, r.clue)}
                        </span>
                        <span className="flex-none" aria-hidden>
                          <DixitCard cardId={r.storytellerCardId} width={22} />
                        </span>
                        <span className="disp font-extrabold text-sm break-words leading-snug min-w-0 max-w-[52%] text-right" style={{ color: GOLD }}>
                          {r.gains.filter(g => g.points > 0).map(g => `${g.name} +${g.points}`).join(' · ') || '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex flex-row gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#1C2342] border-2 border-[#39447A] text-[#EDEAFF] flex-1 !py-2.5`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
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
