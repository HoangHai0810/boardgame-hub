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

function IcoBook({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M12 6c-1.8-1.6-4.2-2.3-8-2.3v14c3.8 0 6.2.7 8 2.3 1.8-1.6 4.2-2.3 8-2.3v-14c-3.8 0-6.2.7-8 2.3Z" /><path d="M12 6v14" />
    </svg>
  );
}
function IcoLock({ size = 13, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden className={className}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </svg>
  );
}
function IcoCheck({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />
    </svg>
  );
}
function IcoPeople({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className={className}>
      <circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19.5c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5" /><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.8 15.3c1.6.7 2.5 2.1 2.8 4.2" />
    </svg>
  );
}
function IcoCopy({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" transform="translate(2 2)" />
    </svg>
  );
}
/** Gold tick badge on a picked card (design: selected = gold ring + tick). */
function PickTick() {
  return (
    <span className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#F5B02E] text-[#12162E] border-2 border-[#12162E] flex items-center justify-center anim-tick-pop" aria-hidden>
      <IcoCheck size={15} />
    </span>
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

/** Landing/lobby hero: a fan of three real Dixit cards (design DX-Home). */
function HeroCard({ small = false, large = false }: { small?: boolean; large?: boolean }) {
  const w = large ? 104 : small ? 56 : 78;
  const wBig = large ? 128 : small ? 66 : 94;
  return (
    <div className="w-full max-w-[360px] lg:max-w-[440px] mx-auto" aria-hidden>
      <div className={`flex items-end justify-center gap-2 ${small ? 'py-1' : 'py-2'}`}>
        <span className="anim-bob" style={{ transform: 'rotate(-9deg)' }}><DixitCard cardId="dixit-02" width={w} /></span>
        <span className="anim-bob" style={{ animationDelay: '0.25s' }}><DixitCard cardId="dixit-01" width={wBig} glow /></span>
        <span className="anim-bob" style={{ animationDelay: '0.5s', transform: 'rotate(9deg)' }}><DixitCard cardId="dixit-24" width={w} /></span>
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
  const box = (title: string, body: React.ReactNode) => (
    <div className="mt-3 rounded-2xl border-2 border-[#39447A] bg-[#12162E] px-3.5 py-3">
      <div className="disp font-extrabold text-lg leading-none text-[#F5B02E]">{title}</div>
      {body}
    </div>
  );
  const note = (s: string) => <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-1.5`}>{s}</p>;
  const scoreRow = (icon: React.ReactNode, text: string) => (
    <p className={`flex items-start gap-2 font-bold text-[13px] leading-snug ${TXT_MUTED} mt-2`}>
      <span className="flex-none text-[#F5B02E] mt-0.5">{icon}</span><span>{text}</span>
    </p>
  );
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${PANEL} max-w-lg md:max-w-3xl w-full max-h-[92dvh] flex overflow-hidden p-0 ${TXT}`} onClick={e => e.stopPropagation()} data-testid="howto-modal">
        <div className="hidden md:flex flex-col items-center justify-center flex-none w-[300px] px-6 py-8" style={{ background: 'radial-gradient(120% 60% at 50% 0%, #2A3568 0%, #12162E 68%)' }} aria-hidden>
          <h2 className="disp text-4xl font-extrabold leading-none">{d.title}</h2>
          <div className="mt-4"><HeroCard /></div>
        </div>
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-none px-4 sm:px-5 pt-3 sm:pt-4 flex items-start gap-2">
            <div className="flex-1 min-w-0">
              <h2 className="disp text-2xl font-extrabold leading-none">{d.how}</h2>
              <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>{d.guideSub}</p>
            </div>
            <button className="flex-none w-10 h-10 rounded-full bg-[#12162E] border-2 border-[#39447A] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
            <div className="disp font-extrabold text-lg leading-none text-[#F5B02E]">{d.howStepsT}</div>
            <div className="flex flex-col gap-2.5 mt-2.5">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-8 h-8 rounded-full bg-[#F5B02E] text-[#12162E] disp font-extrabold flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#EDEAFF]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
                </div>
              ))}
            </div>
            {box(d.scoringBoxTitle, <>
              {scoreRow(<IcoBook size={16} />, d.scoreSome)}
              {scoreRow(<IcoCross size={14} />, d.scoreAllNone)}
              {scoreRow(<IcoPeople size={16} />, d.scoreDecoy)}
            </>)}
            {box(d.scoringTitle, note(d.scoringNote))}
            {box(d.bluffTitle, note(d.bluffNote))}
          </div>
          <div className="flex-none px-4 sm:px-5 pb-4 pt-2">
            <button className={`${BTN} btn-amber w-full !py-2.5`} onClick={onClose}>{d.guideClose}</button>
          </div>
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
        <button className={`${invite ? landChip : 'flex disp font-extrabold text-[#EDEAFF] text-sm bg-[#1C2342] border-2 border-[#39447A] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)} aria-label={d.how} title={d.how}><span className="sm:hidden">?</span><span className="hidden sm:inline">? {d.how}</span></button>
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
                <h1 className={`disp text-[#EDEAFF] font-extrabold ${shortVp ? 'text-3xl' : 'text-5xl sm:text-6xl'} leading-none mt-1.5 whitespace-nowrap`}>{d.title}</h1>
                {!shortVp && <p className="text-[#A9B1D6] font-bold mt-2 leading-snug">{d.subtitle}</p>}
              </div>
              <HeroCard small={shortVp} large={wideVp} />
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
            </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  const startBlocked = connected < MIN_PLAYERS ? d.needPlayers : '';
  /* ---------- player strip (phone, design DX-Clue): seat cards on top,
   *  storyteller gold + "Kể", turn = breathing gold + arrow, done = tick ---------- */
  const playerStripItem = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    const isStory = p.id === pub?.storytellerId && pub?.phase === 'playing';
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts} data-score={p.score}
        className={`relative flex-1 min-w-0 max-w-[84px] flex flex-col items-center gap-0.5 rounded-2xl border-2 px-0.5 py-1.5 bg-[#1C2342] ${isStory ? 'border-[#F5B02E]' : 'border-[#39447A]'} ${isStory && ts === 'turn' ? 'anim-turn-glow' : ''} ${mine ? 'ring-1 ring-amber-400/70' : ''}`}>
        <span className="relative flex-none">
          <span className={`block w-8 h-8 rounded-full overflow-hidden bg-[#12162E] flex items-center justify-center ${p.connected ? '' : 'opacity-40 grayscale'}`}>
            {avatarNode(p.id, 30)}
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {p.isHost && <span className="absolute -bottom-0.5 -left-2"><IcoCrown size={12} /></span>}
          {ts !== 'idle' && <span className="absolute -bottom-1 -right-2"><TurnDot state={ts} size={17} /></span>}
        </span>
        <span className={`font-extrabold ${(pub?.players.length ?? 0) > 6 ? 'text-[9px]' : 'text-[11px]'} text-center leading-tight truncate w-full ${mine ? 'text-[#F5B02E]' : TXT}`}>
          {p.name}
        </span>
        <span className="disp font-extrabold text-sm leading-none" style={{ color: GOLD }}>{p.score}</span>
        {isStory && (
          <span className="inline-flex items-center gap-0.5 font-extrabold text-[10px] leading-none text-[#F5B02E]">
            <IcoBook size={11} /> {d.storyTag}
          </span>
        )}
        {!p.connected && <span className="text-[9px] font-bold text-red-400 leading-none">{d.offline}</span>}
      </div>
    );
  };

  /* ---------- desktop score rail (design Desktop-DX-Clue): ranked,
   *  score bars, storyteller tag, my row gold ---------- */
  const railRow = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    const isStory = p.id === pub?.storytellerId && pub?.phase === 'playing';
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts} data-score={p.score}
        className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 bg-[#12162E] ${TXT} ${mine || isStory ? 'border-[#F5B02E]' : 'border-[#39447A]'} ${isStory && ts === 'turn' ? 'anim-turn-glow' : ''}`}>
        <span className="relative flex-none">
          <span className={`block w-8 h-8 rounded-full overflow-hidden bg-[#1C2342] flex items-center justify-center ${p.connected ? '' : 'opacity-40 grayscale'}`}>{avatarNode(p.id, 30)}</span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        </span>
        <span className={`flex-1 min-w-0 font-extrabold truncate text-sm ${mine ? 'text-[#F5B02E]' : ''}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
        {isStory && <span className="flex-none inline-flex items-center gap-1 font-extrabold text-[11px] text-[#F5B02E]"><IcoBook size={13} /> {d.storytellerTag}</span>}
        <span className="flex-none w-8 h-2 rounded-full bg-[#1C2342] overflow-hidden" title={d.pointsUnit(p.score)}>
          <span className="block h-full rounded-full bg-[#2EC4B6] transition-all duration-500" style={{ width: `${Math.min(100, (p.score / target) * 100)}%` }} />
        </span>
        <span className="flex-none disp font-extrabold text-sm w-6 text-right" data-testid="rail-score">{p.score}</span>
        {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
        {ts !== 'idle' && <TurnDot state={ts} size={18} />}
      </div>
    );
  };

  const stageName = !pub ? '' : pub.stage === 'clue'
    ? (iAmStoryteller ? d.stageClue : d.stageClueWait)
    : pub.stage === 'submit' ? (submitWant > 1 ? d.stageSubmit2 : d.stageSubmit)
    : pub.stage === 'vote' ? d.stageVote : d.revealTitle;
  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#1C2342] border-2 border-[#39447A] push flex items-center justify-center text-[#EDEAFF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT} truncate`}>
          {d.roundNo(pub.roundNo)} · {stageName}
        </h2>
        <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>{d.toTarget(target)}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- clue box (design: gold frame + book icon) ---------- */
  const clueBox = pub && pub.clue && (
    <div className="rounded-2xl border-2 border-[#F5B02E] bg-[#12162E] px-3.5 py-2 flex items-center gap-2.5" data-testid="clue-bubble" data-clue={pub.clue}>
      <span className="flex-none text-[#F5B02E]"><IcoBook size={22} /></span>
      <span className="min-w-0">
        <span className={`block font-bold text-xs ${TXT_MUTED} leading-tight`}>
          {iAmStoryteller ? d.yourClue : d.clueBy(playerName(pub.storytellerId))}
        </span>
        <span className="disp block font-extrabold text-lg leading-tight text-[#EDEAFF] break-words">“{pub.clue}”</span>
      </span>
    </div>
  );

  /* Card sizes: big and clear, but every stage fits one screen —
   * phone 390×844, laptop 1440×900, 800×600 / 125% zoom (short). */
  const handCardW = myHand.length > 6 ? (wideVp ? 92 : shortVp ? 48 : 72) : (wideVp ? 104 : shortVp ? 56 : 86);
  const tableCount = pub?.stage === 'reveal' ? (pub.lastRound?.table.length ?? 0) : (pub?.table.length ?? 0);
  const tableCardW = tableCount > 6 ? (wideVp ? 92 : shortVp ? 48 : 72) : (wideVp ? 104 : shortVp ? 56 : 86);

  const handGrid = pub && (
    <div className="flex flex-wrap gap-2 justify-center mx-auto" style={{ maxWidth: (myHand.length > 6 ? 4 : 3) * (handCardW + 8) }} data-testid="hand-row">
      {myHand.map(c => {
        const canClue = pub.stage === 'clue' && iAmStoryteller;
        const canSubmit = pub.stage === 'submit' && !iSubmitted;
        const selected = (canClue && clueCard === c.id) || (canSubmit && submitSel.includes(c.id));
        return (
          <DixitCard key={c.id} cardId={c.id} width={handCardW} selected={selected}
            testId={`hand-card-${c.id}`}
            onClick={canClue ? () => setClueCard(selected ? null : c.id) : canSubmit ? () => toggleSubmitCard(c.id) : undefined}
            disabled={!canClue && !canSubmit}
            badge={selected ? <>
              <PickTick />
              {canSubmit && (
                <span className="absolute top-1.5 left-1.5 min-w-6 h-6 px-1 rounded-full bg-[#34C77B] text-[#12162E] disp font-extrabold text-sm flex items-center justify-center border-2 border-[#12162E]">{submitSel.indexOf(c.id) + 1}</span>
              )}
            </> : undefined} />
        );
      })}
      {myHand.length === 0 && <span className={`font-bold text-sm ${TXT_FAINT} py-4 col-span-3 text-center`}>—</span>}
    </div>
  );

  /* The numbered table. During the vote owners stay secret (the engine
   * sends ownerId null); at the reveal the last round's table is public. */
  const tableGrid = pub && (() => {
    const slots = pub.stage === 'reveal'
      ? (pub.lastRound?.table ?? []).map(t => ({ slot: t.slot, cardId: t.cardId, ownerId: t.ownerId as string | null, votes: t.votes }))
      : pub.table.map(t => ({ slot: t.slot, cardId: t.cardId, ownerId: t.ownerId, votes: t.votes }));
    if (!slots.length) return null;
    return (
      <div className="flex flex-wrap gap-2 justify-center mx-auto" style={{ maxWidth: (slots.length > 6 ? 4 : 3) * (tableCardW + 8) }} data-testid="table-row">
        {slots.map(slot => {
          const isMine = mySubmitted.includes(slot.cardId);
          const isStoryCard = pub.stage === 'reveal' && slot.ownerId === pub.storytellerId;
          const canVote = pub.stage === 'vote' && !iVoted && !isMine;
          const selected = voteSel === slot.slot || (pub.stage === 'vote' && iVoted && myVote === slot.slot);
          return (
            <span key={slot.slot} className="flex flex-col items-center gap-0.5">
              <DixitCard cardId={slot.cardId} width={tableCardW}
                glow={isStoryCard} dim={pub.stage === 'vote' && isMine} selected={selected}
                testId={`table-slot-${slot.slot}`}
                onClick={canVote ? () => setVoteSel(voteSel === slot.slot ? null : slot.slot) : undefined}
                disabled={!canVote}
                badge={<>
                  <span className="absolute top-1 left-1 min-w-6 h-6 px-1 rounded-full bg-[#12162E]/85 text-[#EDEAFF] disp font-extrabold text-sm flex items-center justify-center border-2 border-[#EDEAFF]/70" data-testid={`table-slot-num-${slot.slot}`}>{slot.slot}</span>
                  {selected && <PickTick />}
                  {pub.stage === 'vote' && isMine && (
                    <span className="absolute inset-x-0 bottom-0 bg-[#12162E]/85 text-[#EDEAFF] font-extrabold text-[10px] leading-tight px-0.5 py-1 flex items-center justify-center gap-0.5 whitespace-nowrap">
                      <IcoLock size={12} /> {d.voteOwn}
                    </span>
                  )}
                  {pub.stage === 'reveal' && slot.votes > 0 && (
                    <span className="absolute bottom-1 right-1 min-w-6 h-6 px-1 rounded-full bg-[#F5B02E] text-[#12162E] disp font-extrabold text-xs flex items-center justify-center border-2 border-[#12162E]" data-testid={`table-slot-votes-${slot.slot}`}>{lang === 'vi' ? `${slot.votes} phiếu` : `${slot.votes} vote${slot.votes > 1 ? 's' : ''}`}</span>
                  )}
                  {pub.stage === 'reveal' && isStoryCard && (
                    <span className="absolute bottom-1 left-1 rounded-full bg-[#12162E]/85 text-[#F5B02E] disp font-extrabold text-[10px] px-1.5 py-0.5 border border-[#F5B02E]/70">{d.storyCardIs}</span>
                  )}
                </>} />
              {pub.stage === 'reveal' && slot.ownerId && (
                <span className={`font-extrabold text-[10px] leading-none ${TXT_MUTED} truncate max-w-full`}>
                  {playerName(slot.ownerId)}
                </span>
              )}
            </span>
          );
        })}
      </div>
    );
  })();

  /* Who is done / still choosing (design Submit-Done progress row). */
  const progressRow = (doneIds: string[]) => pub && (
    <div className="flex justify-center gap-3 flex-wrap" data-testid="progress-row">
      {pub.players.filter(p => p.id !== pub.storytellerId).map(p => {
        const done = doneIds.includes(p.id);
        return (
          <span key={p.id} className="flex flex-col items-center gap-0.5 min-w-0" data-testid="progress-player" data-player-id={p.id} data-done={done ? '1' : '0'}>
            <span className="relative flex-none">
              <span className={`block w-10 h-10 rounded-full overflow-hidden bg-[#12162E] flex items-center justify-center border-[3px] ${done ? 'border-[#34C77B]' : 'border-[#39447A]'}`}>
                {avatarNode(p.id, 34)}
              </span>
              {done && <span className="absolute -bottom-1 -right-1"><TurnDot state="done" size={17} /></span>}
            </span>
            <span className={`font-extrabold text-[11px] leading-tight truncate max-w-[64px] ${TXT}`}>{p.name}</span>
            <span className={`font-extrabold text-[11px] leading-none inline-flex items-center gap-0.5 ${done ? 'text-[#34C77B]' : TXT_FAINT}`}>
              {done ? <><IcoCheck size={11} /> {d.doneTag}</> : d.choosingTag}
            </span>
          </span>
        );
      })}
    </div>
  );

  const focusTitle = (text: string, gold = true, green = false) => (
    <h3 className={`disp font-extrabold text-xl text-center leading-tight ${green ? 'text-[#34C77B]' : gold ? 'text-[#F5B02E]' : TXT}`}>{text}</h3>
  );
  const focusSub = (text: string) => (
    <p className={`font-bold text-sm ${TXT_MUTED} text-center leading-snug`}>{text}</p>
  );

  /* ---------- the focus panel: one stage, one decision (design) ---------- */
  const focusPanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-3 flex flex-col gap-2.5`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'clue' && (iAmStoryteller ? <>
        <div>{focusTitle(d.clueTitle)}{focusSub(d.cluePickCard)}</div>
        {handGrid}
      </> : <>
        {focusTitle(d.clueWaiting(playerName(pub.storytellerId)), false)}
        {handGrid}
      </>)}
      {pub.stage === 'submit' && (iAmStoryteller || iSubmitted ? <>
        {iAmStoryteller ? focusTitle(d.waitingSubmitTitle, false) : focusTitle(d.submitDone, false, true)}
        {clueBox}
        {focusSub(d.progressSubmitted(pub.submittedIds.length, pub.players.length - 1))}
        <div className="flex justify-center gap-2" data-testid="my-submitted">
          {(iAmStoryteller ? (priv?.myStorytellerCard ? [priv.myStorytellerCard] : []) : mySubmitted).map(id => (
            <DixitCard key={id} cardId={id} width={shortVp ? 56 : wideVp ? 92 : 84} testId={`hand-card-${id}`} />
          ))}
        </div>
        {progressRow(pub.submittedIds)}
      </> : <>
        {focusTitle(d.submitTitle)}
        {clueBox}
        {focusSub(submitWant > 1 ? `${d.submitPick(submitWant)} (${submitSel.length}/${submitWant})` : d.submitPick(submitWant))}
        {handGrid}
      </>)}
      {pub.stage === 'vote' && <>
        {iAmStoryteller ? focusTitle(d.votingNow, false) : iVoted ? focusTitle(d.voteDone, false, true) : focusTitle(d.voteTitle)}
        {clueBox}
        {focusSub(iAmStoryteller
          ? d.yourCardOnTable(pub.votedIds.length, pub.players.length - 1)
          : iVoted ? d.progressVoted(pub.votedIds.length, pub.players.length - 1)
          : d.votePick)}
        {tableGrid}
      </>}
      {pub.stage === 'reveal' && <>
        {clueBox}
        {tableGrid}
      </>}
    </div>
  );

  /* ---------- the action panel: clue input / submit / vote buttons.
   *  Phone: directly under the focus panel. Desktop: top of the rail. ---------- */
  const actionPanel = pub && phase === 'playing' && (
    (pub.stage === 'clue' && iAmStoryteller) ? (
      <div className={`${PANEL} px-3 py-3`} data-testid="action-panel">
        <input className={`${INP_DARK} w-full px-3.5 py-2.5 font-bold !border-[#F5B02E]`} placeholder={d.cluePh}
          value={clueText} maxLength={80} data-testid="clue-input"
          onChange={e => setClueText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') doClue(); }} />
        <p className={`font-bold text-[13px] ${TXT_MUTED} text-center mt-1.5`}>{d.clueHint}</p>
        <button data-testid="clue-submit" className={`${BTN} btn-amber w-full mt-2`} disabled={!clueCard || !clueText.trim()} onClick={doClue}>{d.clueButton}</button>
      </div>
    ) : (pub.stage === 'submit' && !iAmStoryteller && !iSubmitted) ? (
      <div className={`${PANEL} px-3 py-3`} data-testid="action-panel">
        <button data-testid="submit-button" className={`${BTN} btn-amber w-full`} disabled={submitSel.length !== submitWant} onClick={doSubmit}>
          {submitWant > 1 ? d.submitButton2 : d.submitButton}
        </button>
      </div>
    ) : (pub.stage === 'vote' && !iAmStoryteller && !iVoted) ? (
      <div className={`${PANEL} px-3 py-3`} data-testid="action-panel">
        <button data-testid="vote-button" className={`${BTN} btn-amber w-full`} disabled={voteSel === null} onClick={doVote}>{d.voteButton}</button>
      </div>
    ) : null
  );

  /* ---------- reveal modal (design DX-Reveal): outcome, chips, totals ---------- */
  const outcomeOf = (rec: NonNullable<Pub['lastRound']>) => {
    const storyGain = rec.gains.find(g => g.playerId === rec.storytellerId);
    if (storyGain?.correct) return 'some' as const;
    const storyVotes = rec.table.find(t => t.ownerId === rec.storytellerId)?.votes ?? 0;
    return storyVotes > 0 ? 'all' as const : 'none' as const;
  };
  const revealModal = pub && phase === 'playing' && pub.stage === 'reveal' && pub.lastRound && (() => {
    const rec = pub.lastRound;
    const outcome = outcomeOf(rec);
    const title = outcome === 'some' ? d.revealSome : outcome === 'all' ? d.revealAll : d.revealNone;
    const sub = outcome === 'some' ? d.revealSomeSub : outcome === 'all' ? d.revealAllSub : d.revealNoneSub;
    const crowded = pub.players.length > 6;
    return (
      <div className="fixed inset-0 bg-black/65 z-40 flex items-center justify-center p-3" data-testid="reveal-modal">
        <div className="w-full max-w-md max-h-[94dvh] overflow-y-auto rounded-[24px] border-[3px] border-[#F5B02E] bg-[#1C2342] shadow-[0_6px_0_#080A18] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <DixitCard cardId={rec.storytellerCardId} width={crowded ? 40 : 48} glow />
            <div className="min-w-0">
              <h3 className="disp font-extrabold text-[#F5B02E] leading-tight text-base sm:text-lg">{title}</h3>
              <p className={`font-bold text-[13px] ${TXT_MUTED} leading-snug`}>{d.storyCardIs}</p>
              <p className="disp font-extrabold text-lg leading-tight text-[#EDEAFF] break-words">“{rec.clue}”</p>
            </div>
          </div>
          <p className={`font-bold text-sm ${TXT} mt-2`}>{sub}</p>
          <div className="flex flex-col gap-1.5 mt-2.5" data-testid="reveal-gains">
            {pub.players.map(p => {
              const g = rec.gains.find(x => x.playerId === p.id);
              const points = g?.points ?? 0;
              const chips: { label: string; cls: string; icon: React.ReactNode }[] = [];
              if (g?.correct && p.id === rec.storytellerId) chips.push({ label: d.gainStory, cls: 'border-[#F5B02E] text-[#F5B02E]', icon: <IcoBook size={12} /> });
              else if (g?.correct) chips.push({ label: d.gainCorrect, cls: 'border-[#34C77B] text-[#34C77B]', icon: <IcoCheck size={11} /> });
              else if (outcome !== 'some' && p.id !== rec.storytellerId) chips.push({ label: d.gainConsolation, cls: 'border-[#F472B6] text-[#F9A8D4]', icon: <IcoPeople size={12} /> });
              if ((g?.decoyVotes ?? 0) > 0) chips.push({ label: d.gainDecoy(g!.decoyVotes), cls: 'border-[#2EC4B6] text-[#2EC4B6]', icon: <IcoPeople size={12} /> });
              if (!chips.length) chips.push({ label: d.noGain, cls: 'border-[#39447A] text-[#A9B1D6]', icon: <IcoCross size={10} /> });
              return (
                <div key={p.id} className={`flex items-center gap-2 rounded-2xl bg-[#12162E] border border-[#39447A] px-2.5 ${crowded ? 'py-1' : 'py-1.5'}`}
                  data-testid="reveal-gain" data-player-id={p.id} data-points={points}>
                  <span className="flex-none">{avatarNode(p.id, crowded ? 24 : 30)}</span>
                  <span className="flex-1 min-w-0">
                    <span className={`block font-extrabold ${crowded ? 'text-[13px]' : 'text-sm'} ${p.id === joined.playerId ? 'text-[#F5B02E]' : TXT} truncate leading-tight`}>{p.name}</span>
                    <span className="flex flex-wrap gap-1 mt-0.5">
                      {chips.map((c, i) => (
                        <span key={i} className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-px font-extrabold text-[11px] leading-tight ${c.cls}`}>{c.icon}{c.label}</span>
                      ))}
                    </span>
                  </span>
                  <span className="disp font-extrabold text-xl flex-none text-[#EDEAFF]" data-testid="reveal-total">{p.score}</span>
                </div>
              );
            })}
          </div>
          {iAmStoryteller && (
            <button data-testid="continue-round" className={`${BTN} btn-amber w-full mt-3`} onClick={() => getNet().nightAction('continueRound')}>{d.continueButton}</button>
          )}
          <p className={`font-bold text-[13px] ${TXT_MUTED} text-center mt-2`}>{d.revealAuto}</p>
        </div>
      </div>
    );
  })();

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
              <button className="disp font-extrabold text-sm bg-[#12162E] border-2 border-[#39447A] text-[#EDEAFF] rounded-2xl px-3 py-2 push inline-flex items-center gap-1.5"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                <IcoCopy size={14} /> {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#12162E] ${TXT}`}
                style={{ borderColor: mine ? '#F5B02E' : '#39447A' }}>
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
                <div className="mt-3"><HeroCard large /></div>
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
                  <span className={`disp font-extrabold tracking-[0.12em] ${crowded ? 'text-xs' : 'text-sm'} ${TXT_MUTED}`}>{d.playersTitle} · {pub.players.length}/{MAX_PLAYERS}</span>
                  <span className="flex-1" />
                  {me?.isHost && bots.length < 7 && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-sm bg-[#12162E] border-2 border-[#F5B02E] text-[#F5B02E] rounded-full px-3 py-1.5 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={12} /> {d.addBot}</button>
                  )}
                </div>
                <div className={`flex flex-col ${crowded ? 'gap-1 mt-1' : 'gap-1.5 mt-1.5'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
              </div>
              <div className={`${PANEL} ${crowded ? 'p-2.5 mt-1.5' : 'p-3 mt-2'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                <div className="mt-2">
                  <span className={`font-bold text-[13px] ${TXT_MUTED}`}>{d.targetScore}</span>
                  <span className="flex gap-1.5 mt-1">
                    {[20, 30, 40].map(v => (
                      <button key={v} data-testid={`target-score-${v}`} aria-pressed={pub.config.targetScore === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-2xl border-2 font-extrabold text-sm push ${pub.config.targetScore === v ? 'bg-[#F5B02E] border-[#12162E] text-[#12162E]' : 'bg-[#12162E] border-[#39447A] text-[#A9B1D6]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { targetScore: v } }); }}>
                        {v}
                      </button>
                    ))}
                  </span>
                </div>
                <div className="mt-2.5">
                  <span className={`font-bold text-[13px] ${TXT_MUTED}`}>{d.turnTime}</span>
                  <span className="flex gap-1.5 mt-1">
                    {[60, 90, 120, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-2xl border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#12162E] text-[#12162E]' : 'bg-[#12162E] border-[#39447A] text-[#A9B1D6]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                        {v === 0 ? d.freeTime : d.secondsUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
              </div>
              <div className="md:col-start-2 lg:col-auto">
                {me?.isHost ? (
                  <>
                    <button data-testid="start-game" className={`${BTN} btn-amber w-full ${crowded ? 'mt-2 !py-2.5' : 'mt-2.5 !py-3'}`} disabled={!!startBlocked}
                      onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                    {startBlocked && <p className={`font-bold text-sm text-center mt-1.5 ${TXT_MUTED}`}>{startBlocked}</p>}
                  </>
                ) : (
                  <p className={`font-bold text-sm text-center mt-2.5 ${TXT_MUTED}`}>{d.waiting}</p>
                )}
                <p className={`font-bold text-[13px] text-center ${TXT_MUTED} mt-1.5`}>
                  {pub.players.filter(p => !p.isBot).length <= 1 ? d.soloHint : d.startInfo(pub.config.targetScore, pub.players.length === 3 ? 7 : 6)}
                </p>
              </div>
            </div>
          </div>
          );
        })()}

        {phase === 'playing' && pub && (
          <div className="flex flex-col gap-1.5 lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-6 lg:items-start">
            <div className="flex flex-col gap-1.5 min-w-0 lg:col-start-1 lg:row-start-1 lg:row-span-2" data-testid="focus-area" data-stage={pub.stage ?? ''}>
              {gameHeader}
              <div className="flex gap-1 justify-center lg:hidden" data-testid="players-strip">
                {pub.players.map(p => playerStripItem(p))}
              </div>
              {focusPanel}
            </div>
            <div className="flex flex-col gap-2 min-w-0 lg:col-start-2 lg:row-start-1 lg:h-[calc(100dvh-104px)]">
              {actionPanel}
              <aside className="hidden lg:flex flex-col gap-2 flex-1 min-h-0">
                <div className={`${PANEL} p-3 flex-1 min-h-0 overflow-y-auto`}>
                  <div className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.scoreTo(target)}</div>
                  <div className="flex flex-col gap-1.5 mt-2">
                    {[...pub.players].sort((a, b) => b.score - a.score).map(p => railRow(p))}
                  </div>
                </div>
                <div className={`${PANEL} p-3 flex flex-col flex-none ${shortVp ? 'h-[130px]' : 'h-[180px]'}`}>
                  <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
                  <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={SK_REACTIONS} />
                </div>
              </aside>
            </div>
              <button data-testid="chat-open" className="lg:hidden w-full h-8 text-left bg-[#1C2342] border-2 border-[#39447A] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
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
        {revealModal}

        {phase === 'results' && pub && (() => {
          const winners = pub.players.filter(p => pub.winnerIds.includes(p.id));
          const sorted = [...pub.players].sort((a, b) => b.score - a.score);
          const crowded = pub.players.length > 6;
          return (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <button className="w-10 h-10 flex-none rounded-2xl bg-[#1C2342] border-2 border-[#39447A] push flex items-center justify-center text-[#EDEAFF]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <div className="min-w-0">
                <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
                <p className={`font-bold text-[13px] ${TXT_MUTED}`}>{d.roundNo(pub.roundNo)}</p>
              </div>
            </div>
            <div className="flex flex-col gap-2 md:grid md:grid-cols-2 md:gap-x-8 md:items-start">
              <div className="rounded-[24px] border-[3px] border-[#F5B02E] px-4 py-3.5 text-center shadow-[0_5px_0_#080A18] md:col-start-1 md:row-start-1"
                style={{ background: 'radial-gradient(120% 90% at 50% 0%, #3B2F6B 0%, #1C2342 72%)' }}>
                <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{winners.length > 1 ? d.tieTitle : d.champion}</p>
                <div className="flex justify-center gap-2 mt-2">
                  {winners.map(w => (
                    <span key={w.id} className={`block ${crowded ? 'w-12 h-12' : 'w-16 h-16'} rounded-full overflow-hidden bg-[#12162E] border-[3px] border-[#F5B02E] flex items-center justify-center anim-tick-pop`}>
                      {avatarNode(w.id, crowded ? 42 : 56)}
                    </span>
                  ))}
                </div>
                <h2 className={`disp font-extrabold ${crowded ? 'text-2xl' : 'text-3xl'} sm:text-4xl leading-tight mt-2 text-[#EDEAFF]`} data-testid="results-title">
                  {winners.length > 1 ? d.winnersTie(winners.map(w => w.name).join(', ')) : d.winnerIs(winners[0]?.name ?? '?')}
                </h2>
                <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>{d.resultsSub}</p>
              </div>
              <div className="flex flex-col gap-1.5 md:col-start-2 md:row-start-1">
                {sorted.map((p, i) => {
                  const isWinner = pub.winnerIds.includes(p.id);
                  return (
                    <div key={p.id} data-testid="results-player" data-player-id={p.id} data-winner={isWinner ? '1' : '0'}
                      className={`flex items-center gap-2.5 rounded-2xl bg-[#1C2342] border-2 px-3 ${crowded ? 'py-1' : 'py-1.5'} ${isWinner ? 'border-[#F5B02E]' : 'border-[#39447A]'}`}>
                      <span className={`disp font-extrabold flex-none w-5 text-center ${isWinner ? 'text-[#F5B02E]' : TXT_MUTED}`}>{i + 1}</span>
                      <span className="flex-none">{avatarNode(p.id, crowded ? 24 : 30)}</span>
                      <span className={`font-extrabold text-sm truncate flex-1 min-w-0 ${p.id === joined.playerId ? 'text-[#F5B02E]' : TXT}`}>
                        {p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}
                      </span>
                      <span className="flex-none w-20 sm:w-28 h-2.5 rounded-full bg-[#12162E] overflow-hidden">
                        <span className={`block h-full rounded-full transition-all duration-500 ${isWinner ? 'bg-[#F5B02E]' : 'bg-[#2EC4B6]'}`}
                          style={{ width: `${Math.min(100, (p.score / target) * 100)}%` }} />
                      </span>
                      <span className="disp font-extrabold text-lg flex-none w-8 text-right text-[#EDEAFF]">{p.score}</span>
                      {isWinner && <span className="flex-none text-[#F5B02E]"><IcoCheck size={16} /></span>}
                    </div>
                  );
                })}
              </div>
              <div className="md:col-start-2 md:row-start-2">
                <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                <div className={`flex flex-col gap-1.5 mt-1.5 ${wideVp ? 'max-h-[300px]' : 'max-h-[88px]'} overflow-y-auto pr-0.5`}>
                  {pub.rounds.map((r, i) => {
                    const outcome = outcomeOf(r);
                    return (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2.5 rounded-2xl bg-[#1C2342] border-2 border-[#39447A] px-3 py-1.5">
                        <span className="flex-1 min-w-0">
                          <span className={`block font-extrabold text-sm ${TXT} break-words leading-snug`}>{d.recapStory(r.storytellerName, r.clue)}</span>
                          <span className={`block font-bold text-[13px] ${TXT_MUTED} leading-snug`}>
                            {outcome === 'some' ? d.outcomeSome : outcome === 'all' ? d.outcomeAll : d.outcomeNone}
                          </span>
                        </span>
                        <span className="flex-none" aria-hidden>
                          <DixitCard cardId={r.storytellerCardId} width={22} />
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="md:col-start-1 md:row-start-2">
                {me?.isHost ? (
                  <div className="flex flex-row gap-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#1C2342] border-2 border-[#39447A] text-[#EDEAFF] flex-1 !py-2.5`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                  </div>
                ) : (
                  <p className={`font-bold text-sm text-center ${TXT_MUTED}`}>{d.waiting}</p>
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
