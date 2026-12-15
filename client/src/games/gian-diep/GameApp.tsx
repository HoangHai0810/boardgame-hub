import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { RollingNumber, flyTo, shake, haptic, stagger, TurnDot, prefersReducedMotion } from '../../platform/motion';
import { sfx, ensureCtx } from '../../transport/sound';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton, InviteJoinPanel, IcoClose } from '../../platform/ui';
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
 *  (the design shows small mint glyphs above each location name;
 *  logic.ts carries no icon data — glyphs live here, keyed by index). */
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
/* ---- v60: inline SVG glyphs replacing emoji UI chrome (Hải Anh: emoji
 *  as text/decoration goes; indicators are SVG/CSS, never emoji). ---- */
/** Eye / eye-off (secret card, hold-to-hide hint). */
function EyeIcon({ off = false, size = 16, className = '' }: { off?: boolean; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#99F6E4" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {off ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c7 0 10 7 10 7a17 17 0 0 1-2.9 3.9M6.6 6.6A16.6 16.6 0 0 0 2 12s3 7 10 7a9.6 9.6 0 0 0 5.4-1.6" />
          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </>
      ) : (
        <>
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}
/** Chat bubble (chat buttons / headers). */
function ChatIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5Z" />
    </svg>
  );
}
/** Magnifier (spy glyph: TopBar logo, guess buttons, spy secret bar). */
function SpyGlyph({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
      <path d="M10.5 7.5v6M7.5 10.5h6" />
    </svg>
  );
}
/** Crown (host pill). */
function CrownIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#2B2016" aria-hidden>
      <path d="M3 8.5 6.2 11 12 4.5 17.8 11 21 8.5 19.2 17.5H4.8L3 8.5Z" />
    </svg>
  );
}
/** Clock / pause / question glyphs for the timer pills. */
function ClockIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" />
    </svg>
  );
}
function PauseIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  );
}
function QuestionIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" /><path d="M9.5 9.2a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.2 1-1.2 1.9" /><circle cx="12" cy="17" r="0.5" fill="currentColor" />
    </svg>
  );
}
/** Speaker / speaker-muted (landing mute toggle). */
function SoundIcon({ muted, size = 20 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
      {muted ? (
        <path d="m15 9 6 6M21 9l-6 6" />
      ) : (
        <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" />
      )}
    </svg>
  );
}
/** Green pulsing dot: "đang nói" voice indicator (replaces the mic badge). */
function MicDot() {
  return <span aria-label="đang nói" className="anim-pulse-soft absolute -bottom-1 -left-1 w-3 h-3 rounded-full bg-green-500 border-2 border-[#042F2E] shadow" />;
}
/** Red X dot: "Không" vote (pairs with TurnDot 'done' for "Đúng"). */
function NoDot({ size = 20 }: { size?: number }) {
  return (
    <span aria-label="không" className="inline-flex items-center justify-center rounded-full bg-[#DC2626] border-2 border-[#2B2016]" style={{ width: size, height: size }}>
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
    </span>
  );
}
/** v60 (a): the reveal card. Starts face-down (eye-off card back); tap
 *  flips it face-up in 3D (inner rotateY + face crossfade — the front
 *  stays in the DOM at opacity 0, so its text is still readable by
 *  innerText while face-down). Face-up it flips itself back down after
 *  5s; the amber bar drains (scaleX only) while the card is showing. */
function RevealFlipCard({ face, flipAt, onFlip, front, frontTestId, backHint }: {
  face: 'back' | 'front'; flipAt: number; onFlip: () => void;
  front: React.ReactNode; frontTestId?: string; backHint: string;
}) {
  const reduced = prefersReducedMotion();
  const faceTrans = reduced ? 'none' : 'transform var(--dur-slow) var(--ease-out), opacity var(--dur-slow) var(--ease-out)';
  return (
    <div data-testid="reveal-card" data-face={face} role="button" aria-label={backHint} onClick={onFlip}
      className="anim-deal-in mt-4 cursor-pointer select-none" style={{ perspective: '1000px', animationDelay: stagger(1) }}>
      <div data-testid="reveal-card-inner" className="gd-flip-inner relative"
        style={{ transformStyle: 'preserve-3d', transform: face === 'front' ? 'rotateY(0deg)' : 'rotateY(180deg)', transition: reduced ? 'none' : 'transform var(--dur-slow) var(--ease-out)' }}>
        {/* Front never rotates itself (only fades) — the wrapper's
            rotateY does the flip. The back is fixed at rotateY(180deg)
            so it reads correctly once the wrapper turns it to face the
            viewer (a 0deg back here would mirror its text). */}
        <div data-testid="reveal-front" className="gd-flip-face"
          style={{ opacity: face === 'front' ? 1 : 0, transition: faceTrans }}>
          <div {...(frontTestId ? { 'data-testid': frontTestId } : {})}>{front}</div>
        </div>
        <div data-testid="reveal-back" aria-hidden={face === 'front'} className="gd-flip-face absolute inset-0 rounded-[28px] border-4 border-white overflow-hidden flex flex-col items-center justify-center gap-3"
          style={{ background: '#0F766E', transform: 'rotateY(180deg)', opacity: face === 'front' ? 0 : 1, transition: faceTrans }}>
          <EyeIcon off size={56} />
          <span className="disp font-extrabold text-lg text-white text-center px-4">{backHint}</span>
        </div>
      </div>
      {face === 'front' && (
        <div data-testid="reveal-timer" className="h-1.5 rounded-full bg-[#1E6F69] overflow-hidden mt-2" aria-hidden>
          <div key={flipAt} className="gd-bar h-full w-full origin-left bg-[#F59E0B]" style={{ animation: 'gdBarDrain 5s linear both' }} />
        </div>
      )}
    </div>
  );
}
// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second (A3). The digits
// ride in their own span so a seconds-only countdown reads as exactly
// "28s" (L12: the ask countdown must be visible as its own pill).
// v60: the round/vote clock ticks (sfx 'tick') in the last 5 seconds.
function TimerPill({ endsAt, icon, muted = false, tick = false }: { endsAt: number | null | undefined; icon?: React.ReactNode; muted?: boolean; tick?: boolean }) {
  const [secs, setSecs] = useState<number | null>(() => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null));
  useEffect(() => {
    if (!endsAt) { setSecs(null); return; }
    const tickFn = () => setSecs(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tickFn();
    const t = setInterval(tickFn, 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  useEffect(() => {
    if (tick && secs !== null && secs <= 5 && secs > 0) sfx('tick', muted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secs]);
  if (secs === null || secs === undefined) return null;
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  // Redesign 2026-12-02: the pill turns red in the last 10 seconds
  // (design SP-Vote) — urgency by colour, not words.
  const urgent = secs <= 10;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 [@media(max-height:700px)]:px-2 [@media(max-height:700px)]:py-0.5 font-extrabold text-base [@media(max-height:700px)]:text-sm border-2 ${urgent ? 'bg-[#7F1D1D] border-[#DC2626] text-[#FECACA] anim-pulse-soft' : 'bg-[#0B403D] border-[#1E6F69] text-white'}`}>{icon ?? <ClockIcon />} <span>{label}</span></span>;
}
/** A static pill for a paused clock (the round timer during a vote). */
function PausedPill({ msLeft }: { msLeft: number | null | undefined }) {
  if (msLeft === null || msLeft === undefined) return null;
  const secs = Math.max(0, Math.ceil(msLeft / 1000));
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  return <span className="disp inline-flex items-center gap-1 rounded-full px-3 py-1 [@media(max-height:700px)]:px-2 [@media(max-height:700px)]:py-0.5 font-extrabold text-base [@media(max-height:700px)]:text-sm bg-[#0B403D] border-2 border-[#1E6F69] text-white"><PauseIcon /> {label}</span>;
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const BTN_OUTLINE = 'disp px-5 py-3 rounded-2xl font-extrabold push disabled:opacity-40 bg-transparent border-2 border-[#5EEAD4] text-[#F0FDFA]';
const CARD = 'bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-4 sm:p-5 text-[#F0FDFA]';

function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${CARD} max-w-lg w-full max-h-[85vh] overflow-auto [@media(max-height:700px)]:p-3`} onClick={e => e.stopPropagation()}>
        <h2 className="text-2xl [@media(max-height:700px)]:text-xl font-extrabold mb-3 [@media(max-height:700px)]:mb-2">{d.how}</h2>
        <ol className="space-y-2 [@media(max-height:700px)]:space-y-1.5 text-left text-[15px] [@media(max-height:700px)]:text-[13px] leading-snug">
          {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
        </ol>
        <button className={`${BTN} btn-amber w-full mt-4 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:py-2.5`} onClick={onClose}>OK</button>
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
  // Redesign 2026-12-02: invite links (?room=CODE — shared links and the
  // hub's room-code box both land here) get the shared InviteJoinPanel.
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
  // first message on phone needs its own button (see the chat buttons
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
  // v60 (a): reveal card starts face-down; tap flips it face-up (3D) and
  // it flips itself back down after 5s (view-time bar drains meanwhile).
  const [cardFace, setCardFace] = useState<'back' | 'front'>('back');
  const [flipAt, setFlipAt] = useState(0);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flipCard = (toFront: boolean) => {
    if (revealTimerRef.current) { clearTimeout(revealTimerRef.current); revealTimerRef.current = null; }
    setCardFace(toFront ? 'front' : 'back');
    sfx('flip', muted); haptic('tap', muted);
    if (toFront) {
      setFlipAt(Date.now());
      revealTimerRef.current = setTimeout(() => { setCardFace('back'); sfx('flip', muted); }, 5000);
    }
  };
  useEffect(() => () => { if (revealTimerRef.current) clearTimeout(revealTimerRef.current); }, []);
  // v60 (d): spy-guess reveal — the grid lights up in sequence, then
  // stops on the picked location before the guess is sent.
  const [guessCycleIdx, setGuessCycleIdx] = useState<number | null>(null);
  const [guessCycling, setGuessCycling] = useState(false);
  const guessCycleRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const guessSendRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (guessCycleRef.current) clearInterval(guessCycleRef.current);
    if (guessSendRef.current) clearTimeout(guessSendRef.current);
  }, []);
  // v60 (c): vote flight — from the tapped vote button to the suspect row.
  const voteYesRef = useRef<HTMLButtonElement | null>(null);
  const voteNoRef = useRef<HTMLButtonElement | null>(null);
  const suspectRowRef = useRef<HTMLDivElement | null>(null);
  // v60 (b): ask arc — tile refs + grid box, path computed in layout effect.
  const tableGridRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef(new Map<string, HTMLButtonElement>());
  const [askArc, setAskArc] = useState('');
  // v60 (c/e): round-end flash / shake targets.
  const convictedRowRef = useRef<HTMLDivElement | null>(null);
  const roundEndLocRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { setOptReady(false); setOptVote(null); setOptAsk(null); setAccuseMode(false); setAccuseConfirm(null); setShowGuess(false); setGuessPick(null); setAskText(''); setAskError(''); setCrossed([]); setSecretHidden(false); setCardFace('back'); setGuessCycleIdx(null); setGuessCycling(false); if (revealTimerRef.current) { clearTimeout(revealTimerRef.current); revealTimerRef.current = null; } }, [phase, pub?.round]);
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
  const doVote = (yes: boolean, fromEl?: HTMLButtonElement | null) => {
    setOptVote(yes);
    sfx('play', muted); haptic('play', muted);
    // v60 (c): the vote chip flies from the tapped button to the suspect.
    void flyTo(fromEl, suspectRowRef.current, (
      <span className="inline-flex items-center justify-center w-9 h-9 rounded-full border-2 border-[#021A19]" style={{ background: yes ? '#0F766E' : '#DC2626' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {yes ? <path d="M4 12.5 9.5 18 20 6.5" /> : <path d="M6 6l12 12M18 6 6 18" />}
        </svg>
      </span>
    ));
    if (pub?.finalVote) getNet().nightAction('finalVote', undefined, { yes });
    else getNet().nightAction('voteAccuse', undefined, { yes });
  };
  const doGuess = () => {
    if (guessPick === null) return;
    setShowGuess(false);
    getNet().nightAction('spyGuess', undefined, { locationIdx: guessPick });
  };
  // v60 (d): confirm runs the sequential light-up first, then sends.
  const confirmGuess = () => {
    if (guessPick === null || guessCycling) return;
    setGuessCycling(true);
    sfx('flip', muted);
    let step = 0;
    const total = 14;
    guessCycleRef.current = setInterval(() => {
      step += 1;
      if (step >= total) {
        if (guessCycleRef.current) clearInterval(guessCycleRef.current);
        setGuessCycleIdx(guessPick);
        sfx('play', muted); haptic('play', muted);
        guessSendRef.current = setTimeout(() => { setGuessCycling(false); setGuessCycleIdx(null); doGuess(); }, 450);
        return;
      }
      setGuessCycleIdx((guessPick + step) % LOCATIONS.length);
    }, 90);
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
  const lastAsk = pub ? [...pub.feed].reverse().find(e => e.kind === 'ask') : undefined;
  // v60 (c): who was convicted this round (feed 'accuse' = the suspect
  // whose unanimous vote ended the round) — for the flip + flash.
  const convictedId = pub?.roundResult && (pub.roundResult.reason === 'spy-caught' || pub.roundResult.reason === 'innocent-convicted')
    ? [...pub.feed].reverse().find(e => e.kind === 'accuse')?.targetId ?? null : null;
  // v60 (e): the role cards deal in with a draw cue when the round is dealt.
  useEffect(() => {
    if (phase === 'roleReveal') { sfx('draw', muted); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  // v60 (b): curved teal arc from asker tile to target tile on the table.
  useLayoutEffect(() => {
    const compute = () => {
      if (!lastAsk?.actorId || !lastAsk?.targetId || lastAsk.actorId === lastAsk.targetId) { setAskArc(''); return; }
      const grid = tableGridRef.current;
      const aEl = tileRefs.current.get(lastAsk.actorId);
      const bEl = tileRefs.current.get(lastAsk.targetId);
      if (!grid || !aEl || !bEl) { setAskArc(''); return; }
      const g = grid.getBoundingClientRect();
      const ra = aEl.getBoundingClientRect();
      const rb = bEl.getBoundingClientRect();
      const x1 = ra.left + ra.width / 2 - g.left, y1 = ra.top + ra.height / 2 - g.top;
      const x2 = rb.left + rb.width / 2 - g.left, y2 = rb.top + rb.height / 2 - g.top;
      const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 34;
      setAskArc(`M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    };
    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastAsk?.actorId, lastAsk?.targetId, pub?.players.length, phase]);
  // v60 (c/e): round-end — points chime up in player order, the convicted
  // row shakes + elim cue, the guessed location glows (right) or greys (wrong).
  const roundEndTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    if (phase !== 'roundEnd' || !pub?.roundResult) return;
    const rr = pub.roundResult;
    roundEndTimers.current.forEach(clearTimeout);
    roundEndTimers.current = [];
    pub.players.forEach((p, i) => {
      if ((rr.points[p.id] ?? 0) > 0) {
        roundEndTimers.current.push(setTimeout(() => sfx('chime-up', muted, i), 150 + i * 140));
      }
    });
    if (rr.reason === 'spy-caught' || rr.reason === 'innocent-convicted') {
      roundEndTimers.current.push(setTimeout(() => { shake(convictedRowRef.current, 'medium'); sfx('elim', muted); haptic('big', muted); }, 350));
    } else if (rr.reason === 'spy-guess-right') {
      roundEndTimers.current.push(setTimeout(() => { shake(roundEndLocRef.current, 'small'); sfx('coin', muted); }, 350));
    } else if (rr.reason === 'spy-guess-wrong') {
      roundEndTimers.current.push(setTimeout(() => sfx('error', muted), 350));
    }
    return () => { roundEndTimers.current.forEach(clearTimeout); roundEndTimers.current = []; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, pub?.roundResult]);

  const shareText = () => {
    const top = pub ? [...pub.players].sort((a, b) => (pub.config.pointsOn ? b.score - a.score : b.roundWins - a.roundWins))[0] : null;
    const lines = [`${d.title} — ${top?.name ?? ''}: ${pub?.config.pointsOn ? `${top?.score ?? 0} ${d.points}` : `${top?.roundWins ?? 0} ${d.wins}`}`];
    if (myRecord.w + myRecord.l > 0) lines.push(d.recordTitle + ': ' + d.recordLine(myRecord.w, myRecord.l));
    return lines.join('\n');
  };
  const doShare = async () => {
    try { await navigator.clipboard.writeText(shareText()); setShareCopied(true); setTimeout(() => setShareCopied(false), 2000); } catch { /* ignore */ }
  };

  const feedAside = pub && (phase === 'questioning' || phase === 'roundEnd') && (
    <aside className="hidden lg:flex flex-col min-h-0">
      {phase === 'questioning' && (
        <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-4 mb-4 [@media(max-height:700px)]:p-2.5 [@media(max-height:700px)]:mb-2">
          <div className="disp font-extrabold text-[11px] tracking-[0.18em] text-[#99F6E4]">{d.myCard}</div>
          <div className="flex items-center gap-3 mt-2">
            {isSpy ? (
              <img src={SPY_ART} alt="" className="w-[72px] h-[58px] rounded-xl border-2 border-[#1E6F69] object-cover flex-none" />
            ) : (
              <LocationArt idx={myLoc} size={36} className="w-[72px] h-[58px] rounded-xl border-2 border-[#1E6F69] flex-none" />
            )}
            <div className="min-w-0">
              {isSpy ? (
                <><div className="disp font-extrabold text-lg text-[#F59E0B] leading-tight">{d.revealYouAreSpy}</div></>
              ) : (
                <><div className="disp font-extrabold text-lg text-[#F0FDFA] leading-tight">{locName(myLoc)}</div>
                {pub.config.rolesOn && myRole !== null && <div className="font-bold text-[#99F6E4] text-xs mt-0.5">{d.revealYourRole}: {roleName(myRole)}</div>}</>
              )}
            </div>
          </div>
        </div>
      )}
      {phase === 'questioning' && (
        // Short viewports (125% zoom): the recent-asks panel is the one
        // block that can go — the last-ask banner on the table already
        // shows the latest question, and without this the timer-end
        // accusation controls fall below the fold (probe 2026-12-03:
        // content bottom 695px in a 640px viewport).
        <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-4 mb-4 [@media(max-height:700px)]:hidden">
          <div className="disp font-extrabold text-lg mb-2 text-[#F0FDFA] flex items-center gap-2"><ChatIcon /> {d.recentAsks}</div>
          <div className="space-y-1.5">
            {pub.feed.filter(e => e.kind === 'ask').slice(-3).reverse().map((e, i) => (
              <div key={e.ts + '-' + i} className="font-bold text-sm leading-snug text-[#F0FDFA] flex gap-1.5">
                <span aria-hidden className="flex-none mt-[7px] w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                <span><span className="text-[#F59E0B]">{playerName(e.actorId)}</span> {lang === 'vi' ? 'hỏi' : 'asked'} <span className="text-[#F59E0B]">{playerName(e.targetId)}</span>{e.text ? <span className="text-[#99F6E4]">: “{e.text}”</span> : ''}</span>
              </div>
            ))}
            {pub.feed.filter(e => e.kind === 'ask').length === 0 && <p className="font-bold text-sm text-[#99F6E4]">…</p>}
          </div>
        </div>
      )}
      <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-3 flex flex-col flex-1 min-h-0 mt-4 [@media(max-height:700px)]:mt-2">
        <div className="disp font-extrabold text-lg mb-2 text-[#F0FDFA] flex items-center gap-2"><ChatIcon /> {d.chatTitle}</div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={SPY_REACTIONS} />
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#0B403D] border-2 border-[#1E6F69] rounded-2xl px-3 py-2 mb-1.5 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#99F6E4] shrink-0 flex items-center gap-1"><ChatIcon size={15} /> {lastChat.fromName}: </span>
      <span className="font-bold text-sm text-[#F0FDFA] truncate flex-1 min-w-0">{chatPreview(d, lastChat.text, SPY_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#DC2626] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing ---------- */
  if (!joined) {
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#2B2016]' : ''}`}>{status} <button className="text-[#FCA5A5] font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><span className="inline-flex items-center gap-1"><IcoClose size={11} /> {d.cancelConnect}</span></button></p>}
      {error && <><p className={`text-center font-bold mt-3 ${dark ? 'text-[#C23B32]' : 'text-[#FCA5A5]'}`}>{error}</p><RetryDefaultButton d={d} /></>}
    </>);
    if (inviteMode) {
      // The top icon row floats above the panel: dark teal chips on the
      // phone hero, cream chips on the laptop form side.
      const landChip = 'rounded-full min-h-[44px] px-3 py-2.5 flex items-center justify-center push bg-[#0B403D] border-2 border-[#1E6F69] text-[#F0FDFA] lg:bg-[#FFFBef] lg:border-[#2B2016] lg:text-[#2B2016] lg:shadow-[0_2px_0_#2B2016]';
      return (
        <div className="relative">
          <div className="absolute inset-x-0 top-0 z-20 px-5 pt-4 flex items-center gap-2">
            <button className="disp font-extrabold text-[#F0FDFA] text-sm bg-[#0B403D] border-2 border-[#1E6F69] rounded-full px-3 py-2.5 push whitespace-nowrap" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={d.sound} aria-label={d.sound} className={landChip} onClick={toggleMuted}><SoundIcon muted={muted} /></button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#1E6F69] lg:border-[#2B2016] text-sm font-black">
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F59E0B] text-[#2B2016]' : 'bg-[#0B403D] text-[#99F6E4] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F59E0B] text-[#2B2016]' : 'bg-[#0B403D] text-[#99F6E4] lg:bg-[#FFFBef] lg:text-[#8A7B63]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <InviteJoinPanel
            eyebrow={d.invitedEyebrow} title={d.title} sub={d.invitedSub} code={inviteCode}
            nameLabel={d.nameLabel} namePlaceholder="VD: An" nameHint={d.nameHint} errorText={d.nameRequired}
            joinLabel={d.joinRoomCode} createLabel={d.orCreateNew}
            name={name} onName={n => { setName(n); sessionStorage.setItem('ct_name', n); }}
            onJoin={n => { setError(''); getNet().joinRoom(inviteCode, n); }}
            onCreate={() => setForceCreate(true)}
            heroBg="#021A19"
            footer={<>
              {statusBlock(true)}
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
      <div className="min-h-dvh bg-[#042F2E] text-[#F0FDFA]">
        <style>{`.spy-inp::placeholder{color:#5EEAD4;opacity:.55}`}</style>
        <div className="max-w-md lg:max-w-5xl mx-auto lg:min-h-dvh lg:flex lg:flex-col lg:justify-center lg:py-4">
          <div className="flex items-center gap-2 px-3 pt-2">
            <button className="disp font-extrabold text-[#F0FDFA] text-sm bg-[#0B403D] border-2 border-[#1E6F69] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={d.sound} aria-label={d.sound} className="w-11 h-11 push rounded-full bg-[#0B403D] border-2 border-[#1E6F69] text-[#F0FDFA] flex items-center justify-center" onClick={toggleMuted}><SoundIcon muted={muted} /></button>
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
                <img src={SPY_ART} alt="" className="w-[min(220px,58vw)] lg:w-[430px] [@media(max-height:700px)]:w-[128px] anim-bob" draggable={false} />
              </div>
              <div className="relative text-center px-4 pt-2 pb-3 [@media(max-height:700px)]:pb-1">
                <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-white font-extrabold text-4xl lg:text-5xl [@media(max-height:700px)]:text-3xl leading-none mt-2">{d.title}</h1>
                <p className="text-[#99F6E4] font-bold mt-1 leading-snug [@media(max-height:700px)]:text-sm">{d.subtitle}</p>
              </div>
            </div>
            <div className="bg-[#0B403D] rounded-t-[28px] lg:rounded-[28px] px-4 pt-3 pb-4 mt-3 lg:mt-0 [@media(max-height:700px)]:pt-2 [@media(max-height:700px)]:pb-2">
              {/* Redesign 2026-12-02 (SP-Home laptop): form heading. */}
              <h2 className="hidden lg:block disp font-extrabold text-3xl text-[#F0FDFA] mb-2">{d.landingFormTitle}</h2>
              <label className="disp font-extrabold text-sm text-[#F0FDFA]">{d.name}</label>
              <input className="inp spy-inp w-full px-4 py-3 font-bold mt-1" style={DARK_INPUT} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-2`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!name.trim() && <p className="text-center font-bold text-[#99F6E4] text-sm mt-1">{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-3 mb-2 [@media(max-height:700px)]:mt-2">
                <span className="flex-1 border-t-2 border-[#1E6F69]" />
                <span className="disp font-extrabold text-xs text-[#99F6E4] tracking-wide">{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#1E6F69]" />
              </div>)}
              <div className="flex gap-2">
                <input className="inp spy-inp flex-1 min-w-0 px-4 py-3 font-bold uppercase tracking-[0.15em]" style={DARK_INPUT} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'btn-amber' : 'bg-[#0F766E] text-white'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#99F6E4] underline" onClick={() => setForceCreate(true)}>＋ {d.create}</button></p>)}
              {statusBlock(false)}
              {!status && !error && <p className="text-center text-[#99F6E4] font-bold text-sm mt-2">{d.landingFoot}</p>}
              <p className="text-center mt-2">
                <button className="font-bold text-sm text-[#99F6E4] underline" onClick={() => setShowHelp(true)}>{d.how}</button>
              </p>
            </div>
          </div>
          <div className="flex justify-center gap-3 px-4 pb-3 pt-3 [@media(max-height:700px)]:hidden">
            {['mouse', 'bear', 'rabbit', 'fox'].map((a, i) => (
              // v60: no card fan on this landing (hero is the spy art) —
              // the avatar row deals in staggered instead, same 60ms step.
              <img key={a} src={avatarSrc(a)} alt="" width={44} height={44}
                className="anim-deal-in rounded-full border-[3px] border-[#F59E0B] object-cover"
                style={{ width: 44, height: 44, animationDelay: stagger(i) }} draggable={false} />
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
      <style>{`.spy-inp::placeholder{color:#5EEAD4;opacity:.55}
@keyframes gdBarDrain{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@keyframes gdDash{to{stroke-dashoffset:0}}
@keyframes gdFlashRed{0%{box-shadow:0 0 0 0 rgba(220,38,38,.85)}100%{box-shadow:0 0 0 18px rgba(220,38,38,0)}}
@keyframes gdFlashGreen{0%{box-shadow:0 0 0 0 rgba(34,197,94,.85)}100%{box-shadow:0 0 0 18px rgba(34,197,94,0)}}
.gd-flash-red{animation:gdFlashRed 1s var(--ease-out) both}
.gd-flash-green{animation:gdFlashGreen 1s var(--ease-out) both}
.gd-guess-right{box-shadow:0 0 0 3px #22C55E,0 0 24px rgba(34,197,94,.7)}
.gd-guess-wrong{opacity:.55;filter:grayscale(.6)}
@media (prefers-reduced-motion: reduce){.gd-flip-inner,.gd-flip-face{transition:none!important}.gd-bar{animation:none!important}.gd-arc-path{animation:none!important;stroke-dashoffset:0!important}.gd-flash-red,.gd-flash-green{animation:none!important}}`}</style>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-3">
        <TopBar logo={<span className="inline-flex items-center"><SpyGlyph size={24} /></span>} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase !== 'lobby' && (<button className="disp font-extrabold text-[#F59E0B] text-sm mb-1" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-[#0B403D] border-2 border-[#F59E0B] rounded-2xl px-3 py-2 mb-2 font-bold text-[#FDE68A] text-center">{d.connLost}</div>}
        {migrating && <div className="bg-[#0B403D] border-2 border-[#F59E0B] rounded-2xl px-3 py-2 mb-2 font-bold text-[#FDE68A] text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-[#7F1D1D] border-2 border-[#DC2626] rounded-2xl px-3 py-2 mb-2 font-bold text-[#FECACA] text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div>
            <div className="flex items-center gap-3 mb-1">
              <button aria-label={d.backToHub} title={d.backToHub} className="w-11 h-11 flex-none rounded-2xl bg-[#0B403D] border-2 border-[#1E6F69] push font-extrabold text-xl text-[#F0FDFA]" onClick={() => { location.href = location.pathname; }}>‹</button>
              <div className="min-w-0">
                <h2 className="disp font-extrabold text-lg leading-none whitespace-nowrap truncate">{d.lobby}</h2>
                {/* Redesign 2026-12-02 (SP-Lobby): game + player-count subline. */}
                <p className="font-bold text-[#99F6E4] text-xs leading-none mt-1 whitespace-nowrap">{d.title} · {MIN_PLAYERS}–{MAX_PLAYERS} {lang === 'vi' ? 'người' : 'players'}</p>
              </div>
              <span className="flex-1" />
              <button onClick={openChat} aria-label={d.chatTitle} title={d.chatTitle} className="flex-none w-11 h-11 rounded-2xl bg-[#0B403D] border-2 border-[#1E6F69] push text-[#F0FDFA] flex items-center justify-center"><ChatIcon /></button>
              <button className="hidden lg:block flex-none font-extrabold text-sm text-[#FCA5A5]" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
              <span className="hidden sm:block font-bold text-[#99F6E4] text-sm">{connected}/{MAX_PLAYERS}</span>
            </div>
            <div className="bg-[#0B403D] border-2 border-[#F59E0B] rounded-[20px] px-4 py-1.5 [@media(max-height:700px)]:py-1 flex items-center gap-3">
              <div className="min-w-0">
                <div className="disp text-[#99F6E4] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                <div className="disp font-extrabold text-2xl [@media(max-height:700px)]:text-xl tracking-[0.14em] text-white leading-none mt-1" data-testid="room-code">{pub!.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F59E0B] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=gian-diep&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? d.copied : d.copyLink}</button>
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
              <div className="space-y-2 [@media(max-height:700px)]:space-y-1.5 min-w-0">
              <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-3 [@media(max-height:700px)]:p-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg">{d.players}</h3>
                  <span className="font-bold text-[#99F6E4] text-sm [@media(max-height:700px)]:text-xs whitespace-nowrap">{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                </div>
                {/* Two columns on phone too (v58 H2): 8 players is 4 rows
                    instead of 8, so the lobby fits one phone screen. */}
                <div className="grid grid-cols-2 gap-1.5 [@media(max-height:700px)]:gap-1 my-1.5 [@media(max-height:700px)]:my-1">
                  {pub!.players.map((p, i) => (
                    <div key={p.id} className={`anim-enter flex items-center gap-2 rounded-2xl px-2 py-0.5 [@media(max-height:700px)]:py-0 border-2 ${p.id === joined.playerId ? 'bg-[#F59E0B]/15 border-[#F59E0B]' : 'bg-[#042F2E] border-[#1E6F69]'}`} style={{ animationDelay: stagger(i) }}>
                      <span className="relative flex-none">
                        <PlayerAvatar avatarId={p.avatar} size={28} fallback={<MouseAvatar seed={p.id} size={28} state={p.connected ? 'awake' : 'asleep'} />} />
                        {speakingIds.has(p.id) && <MicDot />}
                      </span>
                      <span className="flex-1 min-w-0 font-extrabold truncate text-sm text-[#F0FDFA]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      {p.isBot && <span className="flex-none text-[11px] font-extrabold bg-[#F0FDFA] text-[#042F2E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                      {p.isHost && <span title={d.host} aria-label={d.host} className="flex-none text-[11px] font-extrabold bg-[#F59E0B] text-[#2B2016] rounded-full px-1.5 py-0.5 inline-flex items-center"><CrownIcon /></span>}
                      {!p.connected && <span className="flex-none text-[#FCA5A5] text-[11px] font-bold">{d.offline}</span>}
                      {joined.isHost && p.id !== joined.playerId && (
                        <span role="button" title={p.isBot ? d.removeBot : d.kick} aria-label={p.isBot ? d.removeBot : d.kick}
                          onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                          className="flex-none inline-flex items-center gap-1 text-[11px] bg-[#7F1D1D] text-[#FECACA] font-bold rounded-full px-1.5 py-0.5 cursor-pointer"><IcoClose size={10} /><span className="hidden sm:inline"> {p.isBot ? d.removeBot : d.kick}</span></span>)}
                    </div>
                  ))}
                </div>
                {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                  <div className="mt-2 [@media(max-height:700px)]:mt-1.5">
                    <button className={`${BTN} bg-[#0F766E] text-white w-full [@media(max-height:700px)]:py-2`} disabled={botAdding} onClick={() => { setBotAdding(true); getNet().nightAction('addBot'); }}>{d.addBot}</button>
                  </div>
                )}
              </div>

              {/* Game settings — host only */}
              <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[24px] p-3 [@media(max-height:700px)]:p-2">
                <h3 className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg">{d.rulesTitle}{!joined.isHost && <span className="text-sm font-bold text-[#99F6E4]"> ({d.hostOnlyShort})</span>}</h3>
                {/* Settings chips (design): minutes from config, 12
                    locations and 1 spy are engine-fixed — display them.
                    Hidden at short heights: the pills below already show
                    the minutes, and the zoom lobby needs the room. */}
                <div className="flex flex-wrap gap-1.5 mt-2 [@media(max-height:700px)]:hidden">
                  <span className="bg-[#1E6F69] text-[#F0FDFA] font-extrabold text-xs rounded-full px-3 py-1.5">{d.timeChip(pub!.config.roundMinutes)}</span>
                  <span className="bg-[#1E6F69] text-[#F0FDFA] font-extrabold text-xs rounded-full px-3 py-1.5">{d.locChip(LOCATIONS.length)}</span>
                  <span className="bg-[#1E6F69] text-[#F0FDFA] font-extrabold text-xs rounded-full px-3 py-1.5">{d.spyChip}</span>
                </div>
                <div className="mt-2 [@media(max-height:700px)]:mt-1.5 space-y-2 [@media(max-height:700px)]:space-y-1.5">
                  {/* The two pill groups sit side by side on laptop. On
                   * phone they stack: EN pill labels ("7 rounds") are
                   * wider than VI and overflowed the half-width group
                   * (redesign 2026-12-02 EN check). */}
                  <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1 max-sm:gap-1.5">
                    <div>
                      <div className="font-extrabold leading-tight text-sm whitespace-nowrap">{d.ruleMinutes}</div>
                      <div className="flex gap-1.5 mt-1">
                        {[6, 8, 12].map(v => (
                          <button key={v} data-testid="pill-minutes" data-val={v} disabled={!joined.isHost}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { roundMinutes: v } }); }}
                            className={`flex-1 px-1 py-1.5 min-h-[40px] [@media(max-height:700px)]:min-h-[36px] rounded-full border-2 font-extrabold text-sm [@media(max-width:400px)]:text-[13px] whitespace-nowrap push ${pub!.config.roundMinutes === v ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : 'bg-[#042F2E] border-[#1E6F69] text-[#F0FDFA]'}`}>{d.minutesUnit(v)}</button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="font-extrabold leading-tight text-sm whitespace-nowrap">{d.ruleRounds}</div>
                      <div className="flex gap-1.5 mt-1">
                        {[3, 5, 7].map(v => (
                          <button key={v} data-testid="pill-rounds" data-val={v} disabled={!joined.isHost}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { roundsTotal: v } }); }}
                            className={`flex-1 px-1 py-1.5 min-h-[40px] [@media(max-height:700px)]:min-h-[36px] rounded-full border-2 font-extrabold text-sm [@media(max-width:400px)]:text-[13px] whitespace-nowrap push ${pub!.config.roundsTotal === v ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : 'bg-[#042F2E] border-[#1E6F69] text-[#F0FDFA]'}`}>{d.roundsUnit(v)}</button>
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
                          aria-label={label}
                          onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { [key]: !pub!.config[key] } }); }}
                          className="flex-none min-w-[44px] min-h-[40px] [@media(max-height:700px)]:min-h-[36px] px-1 flex items-center justify-center disabled:opacity-70">
                          <span className={`w-12 h-7 rounded-full border-2 border-[#021A19] relative transition-colors block ${pub!.config[key] ? 'bg-[#0F766E]' : 'bg-[#134E4A]'}`}>
                            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white border-2 border-[#021A19] transition-all ${pub!.config[key] ? 'left-6' : 'left-0.5'}`} />
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {/* Redesign 2026-12-02 (SP-Lobby): Start is its own big
                  block under the settings, not buried inside the card. */}
              {joined.isHost ? (
                <div>
                  <button className={`${BTN} btn-amber w-full [@media(max-height:700px)]:py-2.5`} disabled={connected < MIN_PLAYERS}
                    onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                  {connected < MIN_PLAYERS && <p className="text-center font-bold text-[#FCA5A5] text-xs mt-2">{d.need2}</p>}
                </div>
              ) : (
                <p className="text-center font-bold text-[#99F6E4]">{d.waiting}</p>
              )}
              </div>
            </div>
            {chatPreviewBar}
          </div>
        )}

        {phase === 'roleReveal' && pub && (
          <div className="max-w-md lg:max-w-4xl mx-auto lg:grid lg:grid-cols-2 lg:gap-6 lg:items-stretch">
            {/* Redesign 2026-12-02 (SP-Role/SP-Spy laptop): neutral hero
                panel — identical for spy and locals. The design's spy
                board put "Bạn là gián điệp" in giant type here, which
                leaks the secret to anyone glancing at the screen. */}
            <div className="hidden lg:flex flex-col relative rounded-[28px] overflow-hidden border-2 border-[#1E6F69] bg-[#021A19] anim-deal-in" style={{ animationDelay: stagger(0) }}>
              <Sunburst />
              <img src={SPY_ART} alt="" className="relative w-full flex-1 min-h-[240px] object-cover object-top" draggable={false} />
              <div className="relative p-5">
                <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px]">{d.heroEyebrow}</p>
                <h3 className="disp font-extrabold text-3xl text-white mt-1">{d.heroTitle}</h3>
                <p className="font-bold text-[#99F6E4] text-sm mt-1 leading-snug">{d.heroSub}</p>
              </div>
            </div>
            <div>
            <div className="anim-deal-in text-center lg:text-left" style={{ animationDelay: stagger(0) }}>
              <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px]">{d.revealTitle} · {d.roundOf(pub.round, pub.config.roundsTotal)}</p>
              <h2 className="disp font-extrabold text-2xl [@media(max-height:700px)]:text-xl mt-1">{d.dealerStarts(playerName(pub.dealerId))}</h2>
              {/* v60 (a): no "đừng cho ai thấy" text line any more — the
                  card back itself carries the eye-off icon. */}
            </div>
            {isSpy ? (
              <>
                <RevealFlipCard face={cardFace} flipAt={flipAt} onFlip={() => flipCard(cardFace === 'back')} frontTestId="spy-card"
                  backHint={d.cardBackHint}
                  front={(
                    <div className="rounded-[28px] border-4 border-white overflow-hidden" style={{ background: '#0F766E' }}>
                      <div className="relative p-4 [@media(max-height:700px)]:p-2.5 pb-0">
                        <div className="relative rounded-2xl overflow-hidden border-2 border-white/70 bg-[#0B403D]">
                          <Sunburst />
                          <img src={SPY_ART} alt="" className="relative w-full h-[220px] [@media(max-height:700px)]:h-[128px] object-cover object-top" draggable={false} />
                        </div>
                      </div>
                      <div className="p-5 [@media(max-height:700px)]:p-3 text-center">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="disp font-extrabold tracking-[0.22em] text-[11px] text-[#99F6E4]">{d.youAre}</p>
                          <p className="disp font-extrabold text-[11px] text-[#99F6E4]">{d.roundOf(pub.round, pub.config.roundsTotal)}</p>
                        </div>
                        <div className="disp font-extrabold text-3xl [@media(max-height:700px)]:text-2xl text-white mt-1">{d.spyBadge}</div>
                        <p className="font-bold text-white text-sm leading-snug mt-2">{d.revealSpySub}</p>
                      </div>
                    </div>
                  )} />
                <p className="font-bold text-sm text-[#99F6E4] mt-3 [@media(max-height:700px)]:mt-2 text-center lg:text-left leading-snug">{d.spyGuessTip}</p>
              </>
            ) : (
              <>
                <RevealFlipCard face={cardFace} flipAt={flipAt} onFlip={() => flipCard(cardFace === 'back')}
                  backHint={d.cardBackHint}
                  front={(
                    <div className="rounded-[28px] border-4 border-white overflow-hidden" style={{ background: '#92400E' }}>
                      <div className="relative bg-[#F59E0B] p-4 [@media(max-height:700px)]:p-2.5">
                        <Sunburst amber />
                        <div className="relative rounded-2xl overflow-hidden border-2 border-white/80">
                          {/* v58 H3: per-location art — cloche only for Nhà hàng. */}
                          <LocationArt idx={myLoc} size={110} className="w-full h-[190px] [@media(max-height:700px)]:h-[118px] object-cover" />
                        </div>
                      </div>
                      <div className="p-5 [@media(max-height:700px)]:p-3 text-center">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="disp font-extrabold tracking-[0.22em] text-[11px] text-[#FDE68A]">{d.locationLabel}</p>
                          <p className="disp font-extrabold text-[11px] text-[#FDE68A]">{d.roundOf(pub.round, pub.config.roundsTotal)}</p>
                        </div>
                        <div className="disp font-extrabold text-3xl [@media(max-height:700px)]:text-2xl leading-tight text-white mt-1">{locName(myLoc)}</div>
                        {pub.config.rolesOn && myRole !== null && (
                          <div className="mt-3 [@media(max-height:700px)]:mt-2 inline-block bg-white/95 rounded-full px-4 py-1.5 font-extrabold text-sm text-[#2B2016]">{d.revealYourRole}: {roleName(myRole)}</div>
                        )}
                      </div>
                    </div>
                  )} />
                <p className="font-bold text-sm text-[#99F6E4] mt-3 [@media(max-height:700px)]:mt-2 text-center lg:text-left leading-snug">{d.revealTip}</p>
              </>
            )}
            </div>
            <div className="anim-deal-in lg:col-span-2" style={{ animationDelay: stagger(2) }}>
            <button className={`${BTN} btn-amber w-full mt-4 [@media(max-height:700px)]:mt-2`} data-testid="reveal-ready" disabled={optReady || pub.revealReady.includes(joined?.playerId ?? '')} onClick={doReady}>
              {optReady || pub.revealReady.includes(joined?.playerId ?? '') ? (<span className="inline-flex items-center gap-2"><TurnDot state="done" size={20} /> {d.voted}</span>) : d.revealReady}
            </button>
            <p className="text-center font-bold text-[#99F6E4] text-sm mt-2">
              {d.revealWaiting(Math.max(0, connected - pub.revealReady.length))} · {d.revealTimeout} · <button onClick={openChat} className="underline font-extrabold text-[#5EEAD4] inline-flex items-center gap-1"><ChatIcon size={14} /> {d.chatTitle}</button>
            </p>
            {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'questioning' && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            {/* Redesign 2026-12-02: the column fills the viewport so the
                action row pins to the bottom (SP-Round) instead of
                leaving dead space under the location grid. */}
            <div className="min-w-0 flex flex-col min-h-[calc(100dvh-124px)]">
              {/* Secret bar (SP-Round): art thumb + name/role line +
                  hold-to-hide hint + eye. Press-and-hold hides the card
                  (v58 M3). */}
              <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-2xl px-3 py-1.5 [@media(max-height:700px)]:py-1 mb-2 [@media(max-height:700px)]:mb-1.5 flex items-center gap-2">
                <span className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer select-none"
                  onPointerDown={() => setSecretHidden(true)}
                  onPointerUp={() => setSecretHidden(false)}
                  onPointerLeave={() => setSecretHidden(false)}
                  onPointerCancel={() => setSecretHidden(false)}
                  onContextMenu={e => e.preventDefault()}>
                  {secretHidden ? (
                    <span className="flex-none w-11 h-11 [@media(max-height:700px)]:w-8 [@media(max-height:700px)]:h-8 rounded-lg bg-[#042F2E] border-2 border-[#1E6F69] flex items-center justify-center"><EyeIcon off size={22} /></span>
                  ) : isSpy ? (
                    <img src={SPY_ART} alt="" className="flex-none w-11 h-11 [@media(max-height:700px)]:w-8 [@media(max-height:700px)]:h-8 rounded-lg border-2 border-[#1E6F69] object-cover" draggable={false} />
                  ) : (
                    <LocationArt idx={myLoc} size={22} className="flex-none w-11 h-11 [@media(max-height:700px)]:w-8 [@media(max-height:700px)]:h-8 rounded-lg border-2 border-[#1E6F69]" />
                  )}
                  <span className="min-w-0">
                    {secretHidden ? (
                      <span className="block font-extrabold text-[#99F6E4] text-sm leading-snug truncate">{d.cardHidden}</span>
                    ) : isSpy ? (
                      <span className="block font-extrabold text-[#F59E0B] text-sm leading-snug truncate">{d.revealYouAreSpy}</span>
                    ) : (
                      <span className="block font-extrabold text-[#F0FDFA] text-sm leading-snug truncate">{locName(myLoc)}{pub.config.rolesOn && myRole !== null ? ` · ${roleName(myRole)}` : ''}</span>
                    )}
                    <span className="block font-bold text-[#99F6E4] text-[11px] leading-snug">{d.hideHint}</span>
                  </span>
                  <span className="flex-none ml-auto"><EyeIcon size={20} /></span>
                </span>
                <button onClick={openChat} aria-label={d.chatTitle} title={d.chatTitle} className="flex-none w-8 h-8 rounded-full bg-[#0F766E] text-[#F0FDFA] flex items-center justify-center push"><ChatIcon size={16} /></button>
              </div>
              {/* header: turn headline + round/players subline (SP-Round),
                  clocks on the right */}
              <div className="flex items-start gap-2 flex-wrap">
                <div className="min-w-0">
                  <h2 className="disp font-extrabold text-xl [@media(max-height:700px)]:text-lg leading-none">
                    {pub.finalPhase ? d.finalTitle : myAskTurn ? d.askYourTurn : d.askTurn(playerName(pub.currentAskerId))}
                    {/* At zoom heights the round rides on the headline so
                        the subline row can go (fit). */}
                    <span className="hidden [@media(max-height:700px)]:inline font-bold text-[#99F6E4] text-xs"> · {d.roundOf(pub.round, pub.config.roundsTotal)}</span>
                  </h2>
                  <p className="font-bold text-[#99F6E4] text-xs mt-1 [@media(max-height:700px)]:hidden">{d.roundOf(pub.round, pub.config.roundsTotal)} · {d.playersCount(pub.players.length)}</p>
                </div>
                <span className="flex-1" />
                {pub.accusation ? <PausedPill msLeft={pub.roundRemainingMs} /> : pub.roundEndsAt ? <TimerPill endsAt={pub.roundEndsAt} muted={muted} tick /> : null}
                {!pub.finalPhase && !pub.accusation && pub.askEndsAt ? <TimerPill endsAt={pub.askEndsAt} icon={<QuestionIcon />} muted={muted} /> : null}
                {pub.finalPickEndsAt && <TimerPill endsAt={pub.finalPickEndsAt} muted={muted} tick />}
              </div>

              {/* last ask — who asked whom, and the typed question if any.
                  v60 (b): the new question slides in (anim-enter, keyed by
                  ts) with a small teal arc between the two avatars. */}
              {(() => {
                if (!lastAsk) return null;
                const nm = (id?: string | null) => (id === joined?.playerId ? d.you : playerName(id));
                const asker = pub.players.find(p => p.id === lastAsk.actorId);
                const target = pub.players.find(p => p.id === lastAsk.targetId);
                return (
                  <div key={lastAsk.ts} data-testid="last-ask" className="anim-enter mt-1.5 [@media(max-height:700px)]:mt-1 bg-[#3F2D04] border-2 border-[#F59E0B] rounded-2xl px-3 py-1.5 [@media(max-height:700px)]:py-0.5 flex items-center gap-2">
                    <span className="flex-none [@media(max-height:700px)]:-my-0.5"><PlayerAvatar avatarId={asker?.avatar} size={28} fallback={<MouseAvatar seed={lastAsk.actorId} size={28} state="awake" />} /></span>
                    <svg width="26" height="18" viewBox="0 0 26 18" fill="none" aria-hidden className="flex-none">
                      <path d="M2 15 Q13 1 22 13" stroke="#5EEAD4" strokeWidth="2" strokeLinecap="round" />
                      <path d="M22 13 17.5 11.5 M22 13 19 8.5" stroke="#5EEAD4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="flex-none [@media(max-height:700px)]:-my-0.5"><PlayerAvatar avatarId={target?.avatar} size={28} fallback={<MouseAvatar seed={lastAsk.targetId ?? ''} size={28} state="awake" />} /></span>
                    <span className="font-bold text-sm text-[#F0FDFA] leading-snug">{d.feedAsk(nm(lastAsk.actorId), nm(lastAsk.targetId))}{lastAsk.text ? <span className="text-[#99F6E4]">: “{lastAsk.text}”</span> : ''}</span>
                  </div>
                );
              })()}

              {/* typed question (optional): type first, then tap a player */}
              {myAskTurn && (
                <input value={askText} maxLength={140} onChange={e => setAskText(e.target.value)}
                  placeholder={d.askQuestionPh} className="inp spy-inp w-full px-4 py-2 [@media(max-height:700px)]:py-0.5 [@media(max-height:700px)]:h-8 font-bold mt-1.5 [@media(max-height:700px)]:mt-0.5" style={DARK_INPUT} />
              )}

              {/* final-phase rotation — v60 (f): the current accuser
                  carries the TurnDot; the "←" text and the "Đến lượt bạn"
                  line are gone (the dot + Bỏ qua button carry it). */}
              {pub.finalPhase && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {pub.finalOrder.map((id, i) => (
                    <span key={id} className={`inline-flex items-center gap-1.5 font-extrabold text-xs rounded-full px-2.5 py-1.5 [@media(max-height:700px)]:py-1 border-2 ${i === pub.finalIdx ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : i < pub.finalIdx ? 'bg-[#134E4A] border-[#134E4A] text-[#99F6E4] line-through' : 'bg-[#0B403D] border-[#1E6F69] text-[#F0FDFA]'}`}>
                      {i === pub.finalIdx && <TurnDot state="turn" size={16} label={d.finalTurnOf(playerName(id))} />}
                      {i + 1}. {playerName(id)}
                    </span>
                  ))}
                </div>
              )}

              {/* player table — tap to ask / accuse. Compact tiles (M9):
                  8 players is two rows on a phone, so avatars shrink and
                  the points line only shows from sm up. */}
              <div ref={tableGridRef} className="relative grid grid-cols-4 lg:flex gap-2 [@media(max-height:700px)]:gap-1 mt-2 [@media(max-height:700px)]:mt-1.5">
                {/* v60 (b): animated teal arc from the asker tile to the
                    target tile (recomputed from tile positions). */}
                {askArc && (
                  <svg data-testid="ask-arc" aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible">
                    <defs>
                      <marker id="gd-arc-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                        <path d="M0 0L10 5L0 10z" fill="#5EEAD4" />
                      </marker>
                    </defs>
                    <path key={askArc} d={askArc} fill="none" stroke="#5EEAD4" strokeWidth="2.5" strokeLinecap="round" markerEnd="url(#gd-arc-arrow)" className="gd-arc-path" pathLength={100} style={{ strokeDasharray: 100, strokeDashoffset: 100, animation: 'gdDash var(--dur-slow) var(--ease-out) forwards' }} />
                  </svg>
                )}
                {pub.players.map(p => {
                  const isAsker = pub.currentAskerId === p.id && !pub.finalPhase;
                  const isTarget = !pub.finalPhase && lastAskedId !== null && lastAskedId === p.id && !isAsker;
                  const isMe = p.id === joined?.playerId;
                  const tapped = optAsk === p.id;
                  const clickable = (myAskTurn && p.id !== joined?.playerId) || ((accuseMode || finalMyTurn) && p.id !== joined?.playerId);
                  const tileLabel = (accuseMode || finalMyTurn) ? d.accusePlayer(p.name) : myAskTurn ? d.askPlayer(p.name) : p.name;
                  return (
                    <button key={p.id} data-testid="ask-player" data-player-id={p.id} aria-label={tileLabel} disabled={!clickable}
                      ref={el => { if (el) tileRefs.current.set(p.id, el); else tileRefs.current.delete(p.id); }}
                      onClick={() => onPlayerTap(p)}
                      className={`rounded-2xl p-1.5 [@media(max-height:700px)]:p-0.5 lg:p-2.5 text-center border-2 push lg:flex-1 ${isTarget ? 'bg-[#92400E] border-[#F59E0B]' : isAsker ? 'bg-[#0B403D] border-[#5EEAD4]' : isMe ? 'bg-[#F59E0B]/15 border-[#F59E0B]' : 'bg-[#0B403D] border-[#1E6F69]'} ${tapped ? 'ring-4 ring-[#5EEAD4]' : clickable ? 'ring-2 ring-[#5EEAD4]/60' : ''} ${!p.connected ? 'opacity-60' : ''}`}>
                      <span className="mx-auto block w-fit relative [@media(max-height:700px)]:scale-[0.75] [@media(max-height:700px)]:origin-top [@media(max-height:700px)]:-mb-2.5">
                        <PlayerAvatar avatarId={p.avatar} size={40} fallback={<MouseAvatar seed={p.id} size={40} state={p.connected ? 'awake' : 'asleep'} />} />
                        {speakingIds.has(p.id) && <MicDot />}
                        {/* v60 (f): turn is a TurnDot on the asker tile, not
                            the "ĐANG HỎI" text; the target gets a small teal
                            arrow instead of the "ĐANG ĐƯỢC HỎI" text. */}
                        {isAsker && <span className="absolute -top-2 -right-2 z-10"><TurnDot state="turn" size={22} label={d.askingLabel} /></span>}
                        {isTarget && <span className="absolute -top-2 -right-2 z-10" aria-label={d.askedLabel}>
                          <svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden><path d="M10 13 2 2h16L10 13Z" fill="#5EEAD4" stroke="#2B2016" strokeWidth="1.5" strokeLinejoin="round" /></svg>
                        </span>}
                      </span>
                      <span className="block font-bold truncate text-xs [@media(max-height:700px)]:text-[11px] lg:text-sm mt-0.5 [@media(max-height:700px)]:mt-0 text-[#F0FDFA]">{p.name}{isMe ? ` (${d.you})` : ''}</span>
                      {pub.accusedOnce.includes(p.id) && <span className="block text-[#99F6E4] text-[11px] font-bold">{lang === 'vi' ? 'đã tố cáo' : 'accused'}</span>}
                      {pub.config.pointsOn && <span className="hidden sm:block font-bold text-xs text-[#99F6E4]">{p.score} {d.points}</span>}
                    </button>
                  );
                })}
              </div>
              {askError && <p className="font-extrabold text-[#FCA5A5] text-sm mt-2">{askError}</p>}
              {/* No askHint / finalPickHint lines any more: clickable tiles
                  carry a teal ring, and the "Bỏ qua" button is visible. */}

              {/* location notes grid (SP-Round): locals cross out, the
                  spy taps to pick the guess candidate. Four columns even
                  on phone (M9): 12 tiles in 3 rows instead of 4. The
                  design's 3-column phone grid would overflow the zoom
                  viewport once the player tiles are counted. */}
              {!pub.finalPhase && (
                <div className="mt-2 [@media(max-height:700px)]:mt-1.5">
                  <p className="disp font-extrabold text-[11px] tracking-[0.14em] text-[#99F6E4]">{d.locGridTitle} · {isSpy ? d.locGridPick : d.locGridCross}</p>
                  <div className="grid grid-cols-4 gap-1.5 [@media(max-height:700px)]:gap-1 mt-1.5 [@media(max-height:700px)]:mt-1">
                    {LOCATIONS.map((l, i) => {
                      const isCrossed = crossed.includes(i);
                      const isPicked = isSpy && guessPick === i;
                      const isCycling = guessCycleIdx === i;
                      return (
                        <button key={i} data-testid={isSpy ? 'spy-loc-pick' : 'loc-note'} data-cycling={isCycling ? 'true' : undefined} aria-label={l.name[lang]} aria-pressed={isSpy ? isPicked : isCrossed}
                          onClick={() => {
                            if (isSpy) { setGuessPick(isPicked ? null : i); sfx('play', muted); haptic('tap', muted); }
                            else { setCrossed(c => isCrossed ? c.filter(x => x !== i) : [...c, i]); sfx('pop', muted); }
                          }}
                          className={`anim-enter relative rounded-xl border-2 px-1.5 py-1.5 [@media(max-height:700px)]:py-0.5 font-extrabold text-xs [@media(max-height:700px)]:text-[11px] leading-tight push overflow-hidden ${isCycling ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016] anim-pulse-soft' : isPicked ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : isCrossed ? 'bg-[#042F2E] border-[#1E6F69] text-[#99F6E4]/50' : 'bg-[#0B403D] border-[#1E6F69] text-[#F0FDFA]'}`}
                          style={{ animationDelay: stagger(i) }}>
                          <span className="flex flex-col items-center gap-1 [@media(max-height:700px)]:gap-0">
                            <span className="[@media(max-height:700px)]:scale-[0.85] [@media(max-height:700px)]:origin-top [@media(max-height:700px)]:-mb-1"><LocIcon idx={i} size={20} dark={isPicked} /></span>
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

              {/* action row — pinned to the bottom of the column
                  (SP-Round). Locals get one full-width RED accuse
                  button; the spy gets accuse OUTLINED + guess AMBER. */}
              <div className="flex gap-2 mt-auto pt-2">
                {!pub.finalPhase && !isSpy && (
                  <button className={`${BTN} bg-[#DC2626] text-white w-full [@media(max-height:700px)]:py-2.5`} data-testid="accuse-btn" disabled={!canAccuse || !!pub.accusation || !!pub.finalVote}
                    onClick={() => setAccuseMode(m => !m)}>
                    {canAccuse ? d.accuseBtnFull : `${d.accuseBtnFull} · ${d.accusedOut}`}
                  </button>
                )}
                {!pub.finalPhase && isSpy && (
                  <>
                    <button className={`${BTN_OUTLINE} flex-1 [@media(max-height:700px)]:py-2.5`} data-testid="accuse-btn" disabled={!canAccuse || !!pub.accusation || !!pub.finalVote}
                      onClick={() => setAccuseMode(m => !m)}>
                      {canAccuse ? d.accuseBtn : `${d.accuseBtn} · ${d.accusedOut}`}
                    </button>
                    <button className={`${BTN} btn-amber flex-1 [@media(max-height:700px)]:py-2.5`} data-testid="guess-btn" disabled={!priv?.canGuess}
                      onClick={() => setShowGuess(true)}>
                      <span className="inline-flex items-center gap-1.5 justify-center"><SpyGlyph size={18} /> {d.guessBtn}</span>
                    </button>
                  </>
                )}
                {finalMyTurn && (
                  <button className={`${BTN_OUTLINE} flex-1 [@media(max-height:700px)]:py-2.5`} data-testid="final-pass" onClick={() => doFinalPick(null)}>
                    {d.finalPass}
                  </button>
                )}
                {pub.finalPhase && isSpy && (
                  <button className={`${BTN} btn-amber flex-1 [@media(max-height:700px)]:py-2.5`} data-testid="guess-btn" disabled={!priv?.canGuess}
                    onClick={() => setShowGuess(true)}>
                    <span className="inline-flex items-center gap-1.5 justify-center"><SpyGlyph size={18} /> {d.guessBtn}</span>
                  </button>
                )}
              </div>

              {chatPreviewBar}
            </div>
            {feedAside}
          </div>
        )}

        {phase === 'roundEnd' && pub && pub.roundResult && (
          <div className="lg:grid lg:grid-cols-[340px_1fr] lg:gap-6 lg:items-start max-w-3xl lg:max-w-none mx-auto">
            <div className="relative rounded-[28px] border-4 border-white overflow-hidden bg-[#021A19]">
              <Sunburst />
              <img src={SPY_ART} alt="" className="relative w-full h-[150px] [@media(max-height:700px)]:h-[56px] lg:h-[300px] object-cover object-top" draggable={false} />
              <div className="relative p-2 [@media(max-height:700px)]:p-1 lg:p-5 text-center bg-[#0F766E]">
                <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px]">{d.roundEndTitle} · {d.roundOf(pub.round, pub.config.roundsTotal)}</p>
                <h2 className="disp font-extrabold text-2xl [@media(max-height:700px)]:text-xl lg:text-3xl mt-1 text-white">{pub.roundResult.reason === 'spy-caught' ? d.caughtHeadline : pub.roundResult.winner === 'spy' ? d.spyWon : d.localsWon}</h2>
                <p className="font-bold text-[#CCFBF1] mt-1 [@media(max-height:700px)]:mt-0.5 text-sm [@media(max-height:700px)]:text-xs">{d.spyWas(playerName(pub.roundResult.spyId))}. {d.locationWas(locName(pub.roundResult.locationIdx))}.</p>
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
                      <p className="font-extrabold text-[#F59E0B] mt-1 [@media(max-height:700px)]:mt-0.5 [@media(max-height:700px)]:text-sm leading-snug">{line}</p>
                      {rr.reason === 'spy-caught' && <p className="font-bold text-[#CCFBF1] text-sm [@media(max-height:700px)]:text-xs">{d.reasonLineCaughtSub}</p>}
                    </>
                  );
                })()}
              </div>
            </div>
            <div className="mt-3 lg:mt-0">
              <div ref={roundEndLocRef} data-testid="roundend-location" className={`bg-[#0B403D] border-2 border-[#1E6F69] rounded-[20px] p-2 [@media(max-height:700px)]:p-1.5 flex items-center gap-3 ${pub.roundResult.reason === 'spy-guess-right' ? 'gd-guess-right' : pub.roundResult.reason === 'spy-guess-wrong' ? 'gd-guess-wrong' : ''}`}>
                <LocationArt idx={pub.roundResult.locationIdx} size={34} className="w-[52px] h-[40px] [@media(max-height:700px)]:w-[44px] [@media(max-height:700px)]:h-[34px] rounded-xl border-2 border-[#1E6F69] flex-none" />
                <div className="min-w-0">
                  <div className="disp font-extrabold text-[11px] tracking-[0.18em] text-[#99F6E4]">{d.locationLabel}</div>
                  <div className="disp font-extrabold text-lg [@media(max-height:700px)]:text-base text-[#F0FDFA] leading-tight truncate">{locName(pub.roundResult.locationIdx)}</div>
                </div>
              </div>
              {/* Round-end rows (v58 fix): NO truncate anywhere. Points
                  move up onto the name line so the role line gets the
                  full text-column width and wraps to 2 lines instead of
                  cutting the role / accuser tag. Redesign 2026-12-02:
                  single-column rows on laptop (SP-Results), the spy row
                  carries the design's red pill, zero points read "0".
                  At short heights the name truncates instead of breaking
                  mid-word ("(Bạ n)"). */}
              <div className="mt-2 grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                {pub.players.map(p => {
                  const pts = pub.roundResult!.points[p.id] ?? 0;
                  const isSpyRow = p.id === pub.roundResult!.spyId;
                  const roleIdx = pub.roundResult!.roles?.[p.id];
                  const rrRole = roleIdx !== undefined && roleIdx !== null ? (LOCATIONS[pub.roundResult!.locationIdx]?.roles[roleIdx]?.[lang] ?? '') : '';
                  const isAccuser = p.id === pub.roundResult!.accuserId && (pub.roundResult!.reason === 'spy-caught' || pub.roundResult!.reason === 'innocent-convicted');
                  // v60 (c): the convicted player flips in and flashes —
                  // red when the convicted player IS the spy, green when
                  // an innocent local was convicted (Coup convention).
                  const isConvicted = convictedId !== null && p.id === convictedId;
                  const flashCls = isConvicted ? (isSpyRow ? 'gd-flash-red' : 'gd-flash-green') : '';
                  return (
                    <div key={p.id} data-testid="roundend-row" data-convicted={isConvicted ? 'true' : undefined}
                      ref={isConvicted ? convictedRowRef : undefined}
                      className={`flex items-start gap-1.5 rounded-2xl px-2 py-1.5 [@media(max-height:700px)]:py-0.5 border-2 ${flashCls} ${isSpyRow ? 'bg-[#F59E0B]/15 border-[#F59E0B]' : 'bg-[#0B403D] border-[#1E6F69]'}`}>
                      <span className={`flex-1 min-w-0 flex items-start gap-1.5 ${isConvicted ? 'anim-card-flip' : ''}`}>
                      <span className="flex-none mt-0.5 [@media(max-height:700px)]:-my-0.5">
                        <PlayerAvatar avatarId={p.avatar} size={28} fallback={<MouseAvatar seed={p.id} size={28} state="awake" />} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-1">
                          <div className="flex-1 min-w-0 font-extrabold text-[13px] leading-tight text-[#F0FDFA] break-words [@media(max-height:700px)]:break-normal [@media(max-height:700px)]:truncate">{p.name}{p.id === joined?.playerId ? ` (${d.you})` : ''}</div>
                          <span className="disp font-extrabold text-sm text-[#F59E0B] flex-none whitespace-nowrap">{pub.config.pointsOn ? (pts > 0 ? <RollingNumber value={pts} ms={450} format={n => d.pointsEarned(n)} /> : '0') : `${p.roundWins} ${d.wins}`}</span>
                        </div>
                        <div className="font-bold text-[11px] leading-[1.3] text-[#99F6E4] break-words [@media(max-height:700px)]:truncate">{isSpyRow ? (<span className="inline-block bg-[#DC2626] text-white font-extrabold text-[10px] rounded-full px-2 py-0.5 align-middle">{d.spyBadge}</span>) : rrRole}{isAccuser ? ` · ${d.accuserTag}` : ''}</div>
                      </div>
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="font-bold text-[#99F6E4] text-sm [@media(max-height:700px)]:text-xs mt-2 [@media(max-height:700px)]:mt-1.5 text-center lg:text-left">{d.nextDealer(playerName(pub.dealerId))}</p>
              <div className="flex gap-2 mt-2 [@media(max-height:700px)]:mt-1.5">
                {joined.isHost ? (
                  <>
                    <button className={`${BTN} btn-amber flex-1 [@media(max-height:700px)]:py-2.5`} data-testid="next-round" onClick={() => getNet().nightAction('nextRound')}>
                      {pub.round >= pub.config.roundsTotal ? d.viewResults : d.playAgain}
                    </button>
                    <button className={`${BTN_OUTLINE} flex-1 [@media(max-height:700px)]:py-2.5`} onClick={() => getNet().nightAction('playAgain')}>
                      {d.backLobby}
                    </button>
                  </>
                ) : (
                  <button className={`${BTN_OUTLINE} flex-1 [@media(max-height:700px)]:py-2.5`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>
                    {d.leave}
                  </button>
                )}
                <button className={`${BTN_OUTLINE} flex-none px-3 [@media(max-height:700px)]:py-2.5 text-[#F0FDFA] flex items-center justify-center`} onClick={openChat} aria-label={d.chatTitle} title={d.chatTitle}><ChatIcon /></button>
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
              <img src={SPY_ART} alt="" className="relative w-full h-[150px] [@media(max-height:700px)]:h-[56px] lg:h-[148px] object-cover object-top" draggable={false} />
            </div>
            {/* Redesign 2026-12-02: winner medallion overlapping the art
                (results screens stay lively, not static text). */}
            {sessionWinner && rankings.filter(r => (pub.config.pointsOn ? r.score : r.roundWins) === (pub.config.pointsOn ? sessionWinner.score : sessionWinner.roundWins)).length === 1 && (
              <div className="relative z-10 -mt-12 [@media(max-height:700px)]:-mt-11 flex justify-center anim-pop">
                <span className="rounded-full border-4 border-[#F59E0B] shadow-lg overflow-hidden bg-[#0B403D]">
                  <PlayerAvatar avatarId={sessionWinner.avatar} size={64} fallback={<MouseAvatar seed={sessionWinner.id} size={64} state="awake" />} />
                </span>
              </div>
            )}
            <p className="disp text-[#F59E0B] font-extrabold tracking-[0.22em] text-[11px] mt-3 [@media(max-height:700px)]:hidden">{d.results}</p>
            <h2 className="disp font-extrabold text-3xl [@media(max-height:700px)]:text-2xl mt-1">{d.sessionOver}</h2>
            <p className="font-bold text-[#99F6E4] mt-1">
              {sessionWinner ? (rankings.filter(r => (pub.config.pointsOn ? r.score : r.roundWins) === (pub.config.pointsOn ? sessionWinner.score : sessionWinner.roundWins)).length > 1 ? d.sessionTie : d.sessionSpyWins(sessionWinner.name)) : ''}
            </p>
            <div className="bg-[#0B403D] border-2 border-[#1E6F69] rounded-[28px] p-4 [@media(max-height:700px)]:p-3 mt-3 [@media(max-height:700px)]:mt-2 text-left">
              <div className="disp font-extrabold text-lg [@media(max-height:700px)]:text-base mb-2 [@media(max-height:700px)]:mb-1">{pub.config.pointsOn ? d.totalPoints : d.roundsWon}</div>
              <div className="space-y-1 [@media(max-height:700px)]:space-y-0.5">
                {rankings.map((p, i) => (
                  <div key={p.id} className={`flex items-center justify-between font-bold ${i === 0 ? 'text-lg [@media(max-height:700px)]:text-base' : 'text-sm'}`}>
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="flex-none w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-extrabold" style={{ background: i === 0 ? '#F59E0B' : i === 1 ? '#CBD5E1' : i === 2 ? '#B45309' : '#1E6F69', color: i <= 2 ? '#2B2016' : '#F0FDFA' }}>{i + 1}</span>
                      <span className="truncate">{p.name}{p.id === joined?.playerId ? ` (${d.you})` : ''}</span>
                    </span>
                    <span>{pub.config.pointsOn ? (<><RollingNumber value={p.score} ms={450} /> {d.points}</>) : `${p.roundWins} ${d.wins}`}</span>
                  </div>
                ))}
              </div>
              {(myRecord.w + myRecord.l) > 0 && <p className="font-bold text-[#99F6E4] text-sm mt-3">{d.recordTitle}: {d.recordLine(myRecord.w, myRecord.l)}</p>}
            </div>
            <div className="flex gap-2 mt-3 [@media(max-height:700px)]:mt-2">
              <button className={`${BTN} btn-amber flex-1 [@media(max-height:700px)]:py-2.5`} data-testid="play-again" disabled={!joined.isHost} onClick={() => getNet().nightAction('playAgain')}>
                {d.playAgain}
              </button>
              <button className={`${BTN_OUTLINE} flex-1 [@media(max-height:700px)]:py-2.5`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>
                {d.leave}
              </button>
            </div>
            <div className="flex items-center justify-center gap-4 mt-2">
              <button className="disp font-extrabold text-[#F59E0B] text-sm" onClick={doShare}>{shareCopied ? d.copied : d.shareResults}</button>
              <button className="disp font-extrabold text-[#5EEAD4] text-sm inline-flex items-center gap-1" onClick={openChat}><ChatIcon size={14} /> {d.chatTitle}</button>
            </div>
            {chatPreviewBar}
          </div>
        )}
      </div>

      {/* accusation vote — FULL SCREEN on phone; on laptop a sheet over
          the dimmed table (SP-Vote laptop). Vote counts stay secret:
          no per-player tallies, only the "need N more votes" line. */}
      {voteOpen && phase === 'questioning' && (
        <div className="fixed inset-0 z-50 bg-[#042F2E] lg:bg-black/60 lg:flex lg:items-center lg:justify-center lg:p-4 overflow-y-auto lg:overflow-visible">
          <div className="max-w-md w-full mx-auto px-4 py-3 min-h-dvh lg:min-h-0 lg:max-h-[92dvh] lg:overflow-y-auto flex flex-col anim-enter lg:bg-[#042F2E] lg:border-2 lg:border-[#F59E0B] lg:rounded-[28px] lg:px-5 lg:py-4">
            <div className="flex flex-col min-h-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="disp font-extrabold text-2xl [@media(max-height:700px)]:text-xl text-[#F0FDFA]">{lang === 'vi' ? 'Bỏ phiếu' : 'Vote'}</h3>
                <p className="font-bold text-[#99F6E4] text-sm">{d.accuseTitle(playerName(pub!.accusation?.accuserId), playerName(voteOpen.suspectId))}</p>
              </div>
              <TimerPill endsAt={voteOpen.endsAt} muted={muted} tick />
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
                  <div className="mt-2 bg-[#0B403D] border-2 border-[#F59E0B] rounded-2xl px-3 py-2 [@media(max-height:700px)]:py-1.5 font-bold text-sm [@media(max-height:700px)]:text-xs text-[#99F6E4]">
                    {noCount > 0 ? d.voteBlocked(noCount) : (<>{d.voteUnanimous} {playerName(voteOpen.suspectId)} {d.voteSuspect}, {d.needMorePre} <RollingNumber value={needed} ms={450} /> {needed === 1 ? d.needMorePostOne : d.needMorePost}.</>)}
                  </div>
                  <div className="mt-2 space-y-1 flex-1">
                    {pub!.players.filter(p => p.id === voteOpen.suspectId).map(p => (
                      <div key={p.id} ref={suspectRowRef} className="flex items-center gap-2 rounded-2xl px-3 py-1 [@media(max-height:700px)]:py-0.5 bg-[#92400E] border-2 border-[#F59E0B]">
                        <PlayerAvatar avatarId={p.avatar} size={28} fallback={<MouseAvatar seed={p.id} size={28} state="awake" />} />
                        <span className="font-extrabold text-sm flex-1 text-white">{p.name}</span>
                        <span className="font-bold text-xs text-white">{d.voteSuspect}</span>
                      </div>
                    ))}
                    {voters.map(p => {
                      const hasVoted = voteOpen.voted.includes(p.id);
                      const isMe = p.id === joined?.playerId;
                      return (
                        <div key={p.id} className="flex items-center gap-2 rounded-2xl px-3 py-1 [@media(max-height:700px)]:py-0.5 bg-[#0B403D] border-2 border-[#1E6F69]">
                          <PlayerAvatar avatarId={p.avatar} size={28} fallback={<MouseAvatar seed={p.id} size={28} state="awake" />} />
                          <span className="font-extrabold text-sm flex-1 text-[#F0FDFA]">{p.name}{isMe ? ` (${d.you})` : ''}{pub!.accusation?.accuserId === p.id ? ` · ${d.accuserTag}` : ''}</span>
                          {isMe && myVote !== null ? (
                            <span className={`inline-flex items-center gap-1.5 font-extrabold text-xs ${myVote ? 'text-[#5EEAD4]' : 'text-[#FCA5A5]'}`}>{myVote ? <TurnDot state="done" size={18} /> : <NoDot size={18} />} {myVote ? d.voteYes : d.voteNo}</span>
                          ) : hasVoted ? (
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-xs text-[#5EEAD4]"><TurnDot state="done" size={18} /> {d.hasVoted}</span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-bold text-xs text-[#99F6E4]"><TurnDot state="idle" size={18} /> {d.waitingVote}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
            {voteOpen.suspectId === joined?.playerId ? (
              <p className="text-center font-extrabold text-[#FCA5A5] mt-4">{lang === 'vi' ? 'Bạn đang bị tố cáo — chờ cả bàn bỏ phiếu.' : 'You are being accused — wait for the vote.'}</p>
            ) : myVote !== null ? (
              <p className="text-center font-extrabold text-[#5EEAD4] mt-4 inline-flex items-center gap-2 justify-center"><TurnDot state="done" size={20} /> {d.voted} — {myVote ? d.voteYes : d.voteNo}</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 mt-3">
                <button ref={voteYesRef} className={`${BTN} btn-amber [@media(max-height:700px)]:py-2.5`} data-testid="vote-yes" onClick={(e) => doVote(true, e.currentTarget)}>{d.voteYes}</button>
                <button ref={voteNoRef} className={`${BTN_OUTLINE} [@media(max-height:700px)]:py-2.5`} data-testid="vote-no" onClick={(e) => doVote(false, e.currentTarget)}>{d.voteNo}</button>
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
                {d.accuseBtn}
              </button>
              <button className={`${BTN_OUTLINE}`} onClick={() => setAccuseConfirm(null)}>{lang === 'vi' ? 'Huỷ' : 'Cancel'}</button>
            </div>
          </div>
        </div>
      )}

      {/* spy guess sheet */}
      {showGuess && phase === 'questioning' && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => { if (!guessCycling) setShowGuess(false); }}>
          <div data-guess-cycling={guessCycling ? 'true' : undefined} className={`${CARD} rounded-[28px] p-5 [@media(max-height:700px)]:p-3 w-full max-w-md max-h-[85vh] overflow-auto anim-enter`} onClick={e => e.stopPropagation()}>
            <h3 className="disp font-extrabold text-2xl [@media(max-height:700px)]:text-xl text-center">{d.guessTitle}</h3>
            <p className="font-bold text-[#99F6E4] text-sm text-center mt-1">{d.guessSub}</p>
            <div className="grid grid-cols-2 gap-2 [@media(max-height:700px)]:gap-1.5 mt-3 [@media(max-height:700px)]:mt-2">
              {LOCATIONS.map((l, i) => (
                <button key={i} data-testid="guess-pick" data-loc={i} data-cycling={guessCycleIdx === i ? 'true' : undefined} aria-label={l.name[lang]} aria-pressed={guessPick === i} disabled={guessCycling} onClick={() => setGuessPick(i)}
                  className={`anim-enter rounded-2xl px-3 py-2.5 [@media(max-height:700px)]:py-1.5 font-extrabold text-left border-2 push flex items-center gap-2 ${guessCycleIdx === i ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016] anim-pulse-soft' : guessPick === i ? 'bg-[#F59E0B] border-[#021A19] text-[#2B2016]' : 'bg-[#042F2E] border-[#1E6F69] text-[#F0FDFA]'}`}
                  style={{ animationDelay: stagger(i) }}>
                  <LocIcon idx={i} size={22} dark={guessCycleIdx === i || guessPick === i} /> {l.name[lang]}
                </button>
              ))}
            </div>
            <button className={`${BTN} btn-amber w-full mt-4 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:py-2.5`} data-testid="guess-confirm" disabled={guessPick === null || guessCycling} onClick={confirmGuess}>
              <span className="inline-flex items-center gap-1.5 justify-center"><SpyGlyph size={18} /> {d.guessBtn2}</span>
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
