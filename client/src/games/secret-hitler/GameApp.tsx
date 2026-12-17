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
import { MIN_PLAYERS, MAX_PLAYERS, ROLE_TABLE, powerFor } from '../../../../games/secret-hitler/logic';
import type { Policy, Power } from '../../../../games/secret-hitler/logic';

const SESSION_KEY = 'ct_guest_session:secret-hitler';
const SH_REACTIONS = ['🤔', '👍', '👎', '🎉', '😱', '❓'];

/* ---------- Secret Hitler theme: 1930s parliament — deep navy /
 *  charcoal table, Liberal blue, Fascist red, gold = turn / winner.
 *  One colour = one thing everywhere. ---------- */
const PAGE_BG = 'bg-[#12141F]';
const PANEL = 'bg-[#1B2233] border-[3px] border-[#33415E] rounded-[24px] shadow-[0_5px_0_#080A12]';
const TXT = 'text-[#FFFDF6]';
const TXT_MUTED = 'text-[#A8B8D0]';
const TXT_FAINT = 'text-[#6B7C99]';
const INP_DARK = 'bg-[#12141F] border-[3px] border-[#33415E] rounded-2xl text-[#FFFDF6] placeholder:text-[#6B7C99] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const LIB = '#3B82C4';
const LIB_DARK = '#1E4E79';
const FAS = '#C0392B';
const FAS_DARK = '#7B241C';
const TXT_MUTED_HEX = '#A8B8D0';

function IcoCrown({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" fill={GOLD} stroke="#2B2016" strokeWidth="1.5" strokeLinejoin="round" />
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
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
function IcoLock({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" fill="currentColor" stroke="none" opacity="0.9" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.2" r="1.4" fill="#1B2233" stroke="none" />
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
function IcoSpeaker({ muted, size = 18 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
      {muted ? <><path d="M16 9.5 21 14.5 M21 9.5 16 14.5" /></> : <><path d="M15.5 8.5a5 5 0 0 1 0 7 M18 6a8.5 8.5 0 0 1 0 12" /></>}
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
function IcoEye({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M2 12 Q12 4.5 22 12 Q12 19.5 2 12 Z" fill="#FFFDF6" stroke="#7F1D1D" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="4" fill={FAS} />
      <circle cx="12" cy="12" r="1.8" fill="#2B2016" />
    </svg>
  );
}
function IcoSwap({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" />
    </svg>
  );
}
function IcoSkull({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2.5c-4.4 0-7.5 3.2-7.5 7.4 0 2.6 1.3 4.5 3 5.6v3.2c0 .9.7 1.6 1.6 1.6h5.8c.9 0 1.6-.7 1.6-1.6v-3.2c1.7-1.1 3-3 3-5.6 0-4.2-3.1-7.4-7.5-7.4Z" fill="#FFFDF6" stroke="#2B2016" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="9" cy="10" r="1.7" fill="#2B2016" />
      <circle cx="15" cy="10" r="1.7" fill="#2B2016" />
      <path d="M12 13.5 11 16h2Z" fill="#2B2016" />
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
/** Liberal emblem: a five-point star (the blue policy tile's mark). */
function IcoStar({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2.5 L14.7 9.2 L21.8 9.4 L16.2 13.7 L18.2 20.5 L12 16.6 L5.8 20.5 L7.8 13.7 L2.2 9.4 L9.3 9.2 Z" fill="currentColor" stroke="#FFFDF6" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}
/** Fascist emblem: stylised wings (the red policy tile's mark). */
function IcoWings({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 13 C10 7 6 4 2 3.5 C3.5 7.5 5.5 10.5 8.5 12.5 L12 13 Z M12 13 C14 7 18 4 22 3.5 C20.5 7.5 18.5 10.5 15.5 12.5 L12 13 Z" fill="currentColor" stroke="#FFFDF6" strokeWidth="0.8" strokeLinejoin="round" />
      <circle cx="12" cy="15.5" r="2.6" fill="currentColor" stroke="#FFFDF6" strokeWidth="0.8" />
      <path d="M10.5 18.5 L12 21 L13.5 18.5 Z" fill="currentColor" />
    </svg>
  );
}
function IcoCards({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="3" y="7" width="13" height="14" rx="2" fill="currentColor" stroke="none" opacity="0.85" />
      <rect x="8" y="3" width="13" height="14" rx="2" />
    </svg>
  );
}
function IcoPerson({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <circle cx="12" cy="7.5" r="4" />
      <path d="M4 21 C4 15.5 7.5 13.5 12 13.5 C16.5 13.5 20 15.5 20 21 Z" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#1B2233] border-2 text-[#F5B02E] ${urgent ? 'border-[#C0392B] !text-[#F87171]' : 'border-[#33415E]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/** True when the viewport is short (800×600 laptop window): shrink the
 *  tracks and the seats so the whole table still fits one screen. */
function useShort() {
  const [short, setShort] = useState(() => typeof window !== 'undefined' && window.innerHeight <= 700);
  useEffect(() => {
    const onR = () => setShort(window.innerHeight <= 700);
    window.addEventListener('resize', onR);
    return () => window.removeEventListener('resize', onR);
  }, []);
  return short;
}

/* ---------- a policy tile: a real-looking card with 3D depth ---------- */
function PolicyTile({ policy, size = 56, label, tilt = 0, glow = false, dim = false, faceDown = false, hitler = false, testId, onClick, disabled }: {
  policy?: Policy; size?: number; label?: string; tilt?: number; glow?: boolean; dim?: boolean;
  faceDown?: boolean; hitler?: boolean; testId?: string; onClick?: () => void; disabled?: boolean;
}) {
  const w = size;
  const h = Math.round(size * 1.42);
  const bg = hitler
    ? 'linear-gradient(160deg,#5B1A1A,#2A0D0D)'
    : faceDown
    ? 'repeating-linear-gradient(45deg,#232C42 0 8px,#171E30 8px 16px)'
    : policy === 'liberal'
      ? `linear-gradient(160deg,${LIB},${LIB_DARK})`
      : `linear-gradient(160deg,${FAS},${FAS_DARK})`;
  return (
    <span
      className={`relative rounded-[10px] flex flex-col items-center justify-center flex-none border-[3px] transition-transform duration-300 ${glow ? 'anim-turn-glow ring-2 ring-amber-400' : ''} ${dim ? 'opacity-40' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`}
      style={{ width: w, height: h, background: bg, borderColor: faceDown ? '#33415E' : '#FFFDF6', boxShadow: '0 3px 0 #080A12', transform: tilt ? `rotate(${tilt}deg)` : undefined }}
      data-testid={testId} data-policy={faceDown ? undefined : policy}
      onClick={onClick && !disabled ? onClick : undefined}>
      {faceDown ? (
        <span className="rounded-full border-[3px] border-[#F5B02E]/80" style={{ width: size * 0.42, height: size * 0.42 }} aria-hidden />
      ) : (
        <>
          <span className="text-white">{hitler ? <IcoSkull size={size * 0.46} /> : policy === 'liberal' ? <IcoStar size={size * 0.42} /> : <IcoSkull size={size * 0.42} />}</span>
          {label && <span className="disp font-extrabold text-white text-center leading-none px-0.5" style={{ fontSize: Math.max(8, size * 0.16) }}>{label}</span>}
        </>
      )}
    </span>
  );
}

/** Small power glyph for a Fascist track slot. */
function PowerIcon({ power, size = 13 }: { power: Power; size?: number }) {
  const color = '#FFFDF6';
  switch (power) {
    case 'investigate': return <span className="text-white" title="investigate"><IcoEye size={size} className="text-white" /></span>;
    case 'special': return <span style={{ color }}><IcoSwap size={size} /></span>;
    case 'peek': return <span style={{ color }}><IcoCards size={size} /></span>;
    case 'execute': return <span className="text-white"><IcoSkull size={size} /></span>;
    default: return null;
  }
}

/* ---------- the two policy tracks ---------- */
function TrackRow({ d, kind, total, filled, playerCount, compact }: {
  d: any; kind: Policy; total: number; filled: number; playerCount: number; compact?: boolean;
}) {
  const color = kind === 'liberal' ? LIB : FAS;
  const powerShort = (power: Power) => power === 'investigate' ? d.powerShortInvestigate
    : power === 'special' ? d.powerShortSpecial : power === 'peek' ? d.powerShortPeek : d.powerShortExecute;
  return (
    <div className="flex items-start gap-1.5">
      <span className="flex-none w-6 flex items-center justify-center pt-2" style={{ color }}>
        {kind === 'liberal' ? <IcoStar size={15} /> : <IcoSkull size={15} />}
      </span>
      <span className="flex items-start gap-1 flex-1 min-w-0">
        {Array.from({ length: total }).map((_, i) => {
          const isFilled = i < filled;
          const power = kind === 'fascist' ? powerFor(playerCount, i + 1) : null;
          const isWin = i === total - 1;
          return (
            <span key={i} className="flex-1 min-w-0 flex flex-col items-center gap-0.5">
              <span data-testid={`${kind}-slot-${i + 1}`} data-filled={isFilled ? '1' : '0'} data-power={power ?? ''}
                className={`relative w-full rounded-[8px] border-[2.5px] flex items-center justify-center ${isFilled ? 'border-solid' : 'border-dashed'} ${compact ? 'h-[26px]' : 'h-[42px]'}`}
                style={{
                  background: isFilled ? color : 'rgba(0,0,0,0.35)',
                  borderColor: isFilled ? '#FFFDF6' : color, boxShadow: isFilled ? '0 2px 0 #080A12' : undefined,
                }}>
                {isFilled
                  ? <span className="text-white">{kind === 'liberal' ? <IcoStar size={compact ? 15 : 20} /> : <IcoSkull size={compact ? 15 : 20} />}</span>
                  : isWin
                    ? (kind === 'liberal' ? <span style={{ color: LIB }}><IcoStar size={compact ? 13 : 16} /></span> : <IcoCrown size={compact ? 13 : 16} />)
                    : power
                      ? <span className="text-white/85 font-extrabold" style={{ fontSize: compact ? 12 : 15 }}>×</span>
                      : null}
              </span>
              <span className={`font-extrabold leading-none text-center truncate w-full ${compact ? 'text-[8px]' : 'text-[10px]'}`} style={{ color: isWin ? GOLD : TXT_MUTED_HEX }}>
                {isWin ? d.winSlot : power ? powerShort(power) : ' '}
              </span>
            </span>
          );
        })}
      </span>
      <span className="hidden">{filled}/{total}</span>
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
          <button className="flex-none w-10 h-10 rounded-full bg-[#12141F] border-2 border-[#33415E] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {section(d.guideRolesTitle, (
            <>
              <div className="flex gap-3 mt-2">
                <span className="flex items-center gap-2"><PolicyTile policy="liberal" size={44} label={d.liberal.toUpperCase()} /><span className={`font-bold text-[13px] ${TXT_MUTED}`}>{d.guideLiberal}</span></span>
                <span className="flex items-center gap-2"><PolicyTile policy="fascist" size={44} label={d.fascist.toUpperCase()} /><span className={`font-bold text-[13px] ${TXT_MUTED}`}>{d.guideFascist}</span></span>
              </div>
              <div className="grid grid-cols-3 gap-1 mt-3">
                {[5, 6, 7, 8, 9, 10].map(n => { const r = ROLE_TABLE[n]; return (
                  <span key={n} className="rounded-xl bg-[#12141F] border border-[#33415E] px-2 py-1 text-center font-extrabold text-xs">
                    {n} {d.playersShort}: <span style={{ color: LIB }}>{r[0]}</span> · <span style={{ color: '#F87171' }}>{r[1]}</span> · <span className="text-[#F5B02E]">1</span>
                  </span>); })}
              </div>
              {note(d.guideNight)}
            </>
          ))}
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#12141F] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFFDF6]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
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

/** Full-screen role reveal (Resistance pattern): a wide secret card
 *  with a big party watermark, the night-info slot under it, button
 *  pinned at the bottom. Client-local only — dismissing it just hides
 *  it here. Everything shown comes from Priv, never from Pub. */
function RoleRevealOverlay({ d, priv, meName, avatar, fellowNames, hitlerName, onSeen }: {
  d: any; priv: Priv; meName: string; avatar: React.ReactNode;
  fellowNames: { id: string; name: string; avatar: React.ReactNode }[];
  hitlerName: string | null; onSeen: () => void;
}) {
  const role = priv.myRole;
  const fascistSide = priv.myParty === 'fascist';
  const bg = fascistSide
    ? `linear-gradient(165deg,${FAS},${FAS_DARK})`
    : `linear-gradient(165deg,${LIB},${LIB_DARK})`;
  return (
    <div className="fixed inset-0 z-[60] bg-[#12141F] overflow-auto" data-testid="role-reveal" data-role={role ?? ''} role="dialog" aria-modal="true">
      <div className="min-h-full flex flex-col items-center justify-center px-4 py-5">
        <div className="w-full max-w-md flex flex-col">
          <h2 className="disp text-[#FFFDF6] font-extrabold text-2xl leading-tight text-center">{d.roleSecret}</h2>
          <p className="font-bold text-[#A8B8D0] text-sm mt-0.5 text-center">{d.roleSecretSub}</p>
          <div className="flex flex-col items-center justify-center py-4">
            <div className="anim-card-flip relative w-full max-w-[280px] rounded-[28px] border-4 border-white px-4 pt-5 pb-6 flex flex-col items-center overflow-hidden"
              style={{ background: bg }}>
              <span className="absolute -right-4 top-1/2 -translate-y-1/2 opacity-[0.16] pointer-events-none text-white" aria-hidden>
                {fascistSide ? <IcoSkull size={150} /> : <IcoStar size={150} />}
              </span>
              <p className="disp relative font-extrabold text-white/90 tracking-[0.2em] text-xs">{fascistSide ? d.fascist.toUpperCase() : d.liberal.toUpperCase()}</p>
              <div className="relative mt-3 w-[104px] h-[104px] rounded-full bg-white flex items-center justify-center overflow-hidden">{avatar}</div>
              <p className="disp relative text-white font-extrabold text-4xl mt-3 text-center leading-none flex items-center gap-2">
                {role === 'hitler' ? <IcoCrown size={32} /> : fascistSide ? <IcoSkull size={32} /> : <IcoStar size={32} />}
                {role === 'hitler' ? d.hitler : fascistSide ? d.fascist : d.liberal}
              </p>
              <p className="relative font-bold text-white/85 text-sm mt-1.5">{meName}</p>
            </div>
            {fascistSide ? (
              <div className="mt-5 flex flex-col items-center" data-testid="role-reveal-fellows">
                {fellowNames.length > 0 && (
                  <>
                    <p className="font-extrabold text-[#A8B8D0] text-sm">{d.fellowFascists}</p>
                    <div className="flex gap-4 mt-2 flex-wrap justify-center">
                      {fellowNames.map(f => (
                        <span key={f.id} className="flex flex-col items-center gap-1" data-testid="night-face" data-player-id={f.id}>
                          <span className="relative w-14 h-14 rounded-full overflow-hidden ring-[3px] ring-[#C0392B] bg-[#1B2233] flex items-center justify-center">{f.avatar}</span>
                          <span className="font-extrabold text-[#FFFDF6] text-sm">{f.name}</span>
                          <span className="disp font-extrabold text-[10px] rounded-full px-2 py-0.5 text-white" style={{ background: hitlerName && f.name === hitlerName ? '#5B1A1A' : FAS }}>{hitlerName && f.name === hitlerName ? d.hitler : d.fascist}</span>
                        </span>
                      ))}
                    </div>
                  </>
                )}
                {hitlerName && <p className="font-extrabold text-[#F5B02E] text-sm mt-2">{d.hitlerIs(hitlerName)}</p>}
                {role === 'hitler' && fellowNames.length === 0 && (
                  <p className="font-bold text-[#A8B8D0] text-sm text-center mt-2 max-w-[280px]">{d.noFellow}</p>
                )}
                {role === 'fascist' && <p className="font-bold text-[#A8B8D0] text-sm text-center mt-2 max-w-[280px]">{d.fascistKnowsHitler}</p>}
              </div>
            ) : (
              <p className="font-bold text-[#A8B8D0] text-sm text-center mt-4 max-w-[300px]">{d.liberalKnowsNothing}</p>
            )}
          </div>
          <button className={`${BTN} btn-amber w-full max-w-[360px] mx-auto !py-4 !text-lg`} onClick={onSeen}>{d.roleSeenBtn}</button>
        </div>
      </div>
    </div>
  );
}

/** The President's own last-power result (Priv.lastPower only):
 *  an investigation party card, or the 3 peeked tiles in order. */
function PowerResultModal({ d, priv, playerName, onClose }: {
  d: any; priv: Priv; playerName: (id?: string | null) => string; onClose: () => void;
}) {
  const lp = priv.lastPower;
  if (!lp || (lp.kind !== 'investigate' && lp.kind !== 'peek')) return null;
  const isInvestigate = lp.kind === 'investigate';
  return (
    <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4" data-testid="power-result" data-kind={lp.kind} role="dialog" aria-modal="true" onClick={onClose}>
      <div className={`${PANEL} w-full max-w-sm px-4 py-4 flex flex-col items-center ${TXT}`} onClick={e => e.stopPropagation()}>
        <h2 className="disp font-extrabold text-xl text-center leading-tight">
          {isInvestigate ? d.powerInvestigate : d.powerPeek}
        </h2>
        {isInvestigate && lp.targetId && (
          <>
            <p className={`font-bold text-sm ${TXT_MUTED} text-center mt-1`}>{d.investigateResult(playerName(lp.targetId))}</p>
            <div className="mt-3">
              <PolicyTile policy={lp.party ?? 'liberal'} size={84} label={lp.party === 'fascist' ? d.fascist.toUpperCase() : d.liberal.toUpperCase()} />
            </div>
            <p className="disp font-extrabold text-2xl mt-3" style={{ color: lp.party === 'fascist' ? FAS : LIB }}>
              {lp.party === 'fascist' ? d.fascist : d.liberal}
            </p>
          </>
        )}
        {!isInvestigate && lp.policies && (
          <>
            <div className="flex items-start justify-center gap-2 mt-3">
              {lp.policies.map((pol, i) => (
                <span key={i} className="flex flex-col items-center gap-1">
                  <PolicyTile policy={pol} size={64} label={pol === 'fascist' ? d.fascist.toUpperCase() : d.liberal.toUpperCase()}  />
                  <span className={`font-extrabold text-[11px] ${TXT_FAINT}`}>{i === 0 ? d.peekTop : `${i + 1}`}</span>
                </span>
              ))}
            </div>
            <p className={`font-bold text-xs ${TXT_MUTED} text-center mt-3`}>{d.peekNote}</p>
          </>
        )}
        <button className={`${BTN} btn-amber w-full mt-4 !py-3`} onClick={onClose}>{d.roleSeenBtn}</button>
      </div>
    </div>
  );
}

export default function SecretHitlerApp() {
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
  // Role reveal: one local overlay per game entry + re-openable from
  // my own seat.
  const [roleEntry, setRoleEntry] = useState(0);
  const [roleDismissedEntry, setRoleDismissedEntry] = useState(0);
  const [roleOpen, setRoleOpen] = useState(false);
  // Last-power result modal (investigate / peek): dismissed per round.
  const [powerDismissedRound, setPowerDismissedRound] = useState(-1);
  // Execution confirm (inline, two taps: seat → confirm).
  const [executeTarget, setExecuteTarget] = useState<string | null>(null);
  const [enactMode, setEnactMode] = useState(false);
  const [eventOverlay, setEventOverlay] = useState<any | null>(null);
  const prevFeedKey = useRef<string | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    const ph = pub?.phase ?? 'lobby';
    if (ph === 'playing' && prevPhaseRef.current !== 'playing') setRoleEntry(e => e + 1);
    prevPhaseRef.current = ph;
  }, [pub?.phase]);

  useEffect(() => { setEnactMode(false); }, [pub?.stage, pub?.roundNo]);
  useEffect(() => {
    if (!pub) return;
    const head = pub.feed[0] as any;
    const key = head ? JSON.stringify(head) + ':' + pub.roundNo + ':' + pub.liberalEnacted + ':' + pub.fascistEnacted + ':' + pub.tracker : '';
    if (prevFeedKey.current === null || pub.phase === 'lobby') { prevFeedKey.current = key; return; }
    if (key !== prevFeedKey.current && pub.phase === 'playing' && head) {
      prevFeedKey.current = key;
      if (['vote-passed', 'vote-failed', 'policy', 'chaos', 'veto', 'executed'].includes(head.kind)) {
        setEventOverlay({ ...head, key, record: pub.records[pub.records.length - 1] ?? null,
          liberalEnacted: pub.liberalEnacted, fascistEnacted: pub.fascistEnacted, pendingPower: pub.pendingPower });
        const t = setTimeout(() => setEventOverlay(null), 2200);
        return () => clearTimeout(t);
      }
      return;
    }
    prevFeedKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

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
      }, 'secret-hitler');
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

  // Sound cues: a flip when a policy lands on a track, a death sting
  // when a seat is executed, a pop when my turn starts, win/lose at
  // the results screen.
  const prevCues = useRef('');
  const recordedSession = useRef(false);
  useEffect(() => {
    if (!pub || !joined) return;
    const alive = pub.players.filter(p => p.alive).length;
    const key = `${pub.phase}:${pub.liberalEnacted}:${pub.fascistEnacted}:${alive}:${pub.stage}:${pub.presidentId === joined.playerId}:${pub.chancellorId === joined.playerId}`;
    if (prevCues.current && prevCues.current !== key) {
      if (pub.phase === 'results' && !recordedSession.current) {
        recordedSession.current = true;
        const iWon = (pub.winner === 'liberal' && priv?.myParty === 'liberal')
          || (pub.winner === 'fascist' && priv?.myParty === 'fascist');
        sfx(iWon ? 'win' : 'lose', muted);
      } else if (pub.phase === 'playing') {
        const [oldPhase, oldLib, oldFas, oldAlive] = prevCues.current.split(':');
        if (oldPhase === 'playing' && (Number(oldLib) !== pub.liberalEnacted || Number(oldFas) !== pub.fascistEnacted)) sfx('flip', muted);
        else if (oldPhase === 'playing' && Number(oldAlive) > alive) sfx('death', muted);
        else sfx('pop', muted);
      }
    }
    if (pub.phase === 'lobby') recordedSession.current = false;
    prevCues.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'secret-hitler', getNet().getBrokerUrl?.());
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
  const iAmPresident = !!pub && pub.phase === 'playing' && pub.presidentId === joined?.playerId;
  const iAmChancellor = !!pub && pub.phase === 'playing' && pub.chancellorId === joined?.playerId;
  const iVoted = !!pub && !!joined && pub.votedIds.includes(joined.playerId);
  const eligible = new Set(pub?.eligibleIds ?? []);
  /** The most recent vote record (revealed ballots) — shown as Ja! /
   *  Nein badges on the seats once the vote has closed. */
  const lastVoteRecord = pub ? [...pub.records].reverse().find(r => r.votes && Object.keys(r.votes).length > 0) : undefined;
  const showVoteBadges = !!lastVoteRecord && pub?.stage !== 'vote';
  const showRoleReveal = phase === 'playing' && !!priv?.myRole && ((roleEntry > 0 && roleDismissedEntry !== roleEntry) || roleOpen);
  const showPowerResult = !!priv?.lastPower && (priv.lastPower.kind === 'investigate' || priv.lastPower.kind === 'peek')
    && pub?.lastPower?.roundNo !== undefined && pub.lastPower.roundNo !== powerDismissedRound;
  const myInvestigations = priv?.investigations ?? {};
  const notebookEntries = Object.entries(myInvestigations);

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    if (pub.stage === 'vote') return pub.votedIds.includes(pid) ? 'done' : 'idle';
    if (pub.stage === 'nominate') return pid === pub.presidentId ? 'turn' : 'idle';
    if (pub.stage === 'presidentDiscard') return pid === pub.presidentId ? 'turn' : 'idle';
    if (pub.stage === 'chancellorDiscard') return pid === pub.chancellorId ? 'turn' : 'idle';
    if (pub.stage === 'veto') return pid === pub.presidentId ? 'turn' : 'idle';
    if (pub.stage === 'power') return pid === pub.presidentId ? 'turn' : 'idle';
    return 'idle';
  };

  /* ---------- actions (intents to the host engine) ---------- */
  const doNominate = (id: string) => getNet().nightAction('nominate', id);
  const doVote = (choice: 'ja' | 'nein') => getNet().nightAction('vote', undefined, { choice });
  const doPresDiscard = (index: number) => getNet().nightAction('presidentDiscard', undefined, { index });
  const doChancDiscard = (index: number) => getNet().nightAction('chancellorDiscard', undefined, { index });
  const doRequestVeto = () => getNet().nightAction('requestVeto');
  const doAnswerVeto = (agree: boolean) => getNet().nightAction('answerVeto', undefined, { agree });
  const doPower = (power: Power, targetId?: string) => getNet().nightAction('usePower', undefined, { power, targetId });
  const doPeek = () => doPower('peek');

  /** A seat tap during nominate / power stages. */
  const onSeatTap = (p: Pub['players'][number]) => {
    if (!pub || pub.phase !== 'playing' || !p.alive) return;
    if (pub.stage === 'nominate' && iAmPresident) {
      if (eligible.has(p.id)) doNominate(p.id);
      return;
    }
    if (pub.stage === 'power' && iAmPresident && pub.pendingPower) {
      if (p.id === joined?.playerId) return;
      if (pub.pendingPower === 'investigate' && pub.investigated.includes(p.id)) return;
      if (pub.pendingPower === 'execute') { setExecuteTarget(p.id); return; }
      doPower(pub.pendingPower, p.id);
    }
  };

  const powerName = (power: Power | null) => {
    switch (power) {
      case 'investigate': return d.powerInvestigate;
      case 'special': return d.powerSpecial;
      case 'peek': return d.powerPeek;
      case 'execute': return d.powerExecute;
      default: return d.powerTitle;
    }
  };
  const powerHint = (power: Power | null) => {
    switch (power) {
      case 'investigate': return d.powerInvestigateHint;
      case 'special': return d.powerSpecialHint;
      case 'peek': return d.powerPeekHint;
      case 'execute': return d.powerExecuteHint;
      default: return '';
    }
  };
  const winReasonText = () => {
    switch (pub?.winReason) {
      case 'liberal-policies': return d.winLiberalPolicies;
      case 'fascist-policies': return d.winFascistPolicies;
      case 'hitler-chancellor': return d.winHitlerChancellor;
      case 'hitler-executed': return d.winHitlerExecuted;
      default: return '';
    }
  };

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#1B2233] border-2 border-[#33415E] text-[#FFFDF6] lg:bg-[#FFFBef] lg:border-[#12141F] lg:text-[#12141F] lg:shadow-[0_2px_0_#12141F]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFFDF6] text-sm bg-[#1B2233] border-2 border-[#33415E] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#1B2233] border-2 border-[#33415E] text-[#FFFDF6] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFFDF6] text-sm bg-[#1B2233] border-2 border-[#33415E] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#33415E] lg:border-[#12141F]' : 'border-[#33415E]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#12141F]' : invite ? 'bg-[#1B2233] text-[#A8B8D0] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#1B2233] text-[#A8B8D0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#12141F]' : invite ? 'bg-[#1B2233] text-[#A8B8D0] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#1B2233] text-[#A8B8D0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#12141F]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
      {error && <><p className="text-center font-bold text-red-500 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
    </>);
    // Landing hero: the two policy tracks, compact — the table itself.
    const heroTracks = (
      <div className="w-full max-w-[340px] lg:max-w-[420px] mx-auto" aria-hidden>
        <div className={`flex items-end justify-center gap-3 ${short ? 'py-1' : 'py-2'}`}>
          <span className="anim-bob -rotate-3"><PolicyTile policy="liberal" size={short ? 56 : 68} label={d.liberal.toUpperCase()} /></span>
          <span className="anim-bob" style={{ animationDelay: '0.2s' }}><PolicyTile policy="fascist" size={short ? 56 : 68} label={d.fascist.toUpperCase()} /></span>
          <span className="anim-bob rotate-3" style={{ animationDelay: '0.4s' }}><PolicyTile hitler size={short ? 56 : 68} /></span>
        </div>
      </div>
    );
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
            heroBg="#12141F"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #1E2A44 0%, #12141F 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className={`text-center px-4 ${short ? 'pt-1.5' : 'pt-3'} lg:pt-0`}>
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className={`disp text-[#FFFDF6] font-extrabold ${short ? 'text-3xl' : 'text-4xl sm:text-5xl'} leading-none mt-1.5 whitespace-nowrap`}>{d.title}</h1>
                {!short && <p className="text-[#A8B8D0] font-bold mt-2 leading-snug">{d.subtitle}</p>}
              </div>
              {heroTracks}
            </div>
            <div className={`px-4 ${short ? 'pt-2 pb-4' : 'pt-3 pb-5'} lg:mt-0`}>
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFFDF6] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#A8B8D0] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#A8B8D0]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#33415E]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#33415E]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#C0392B] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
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
  const roleSplit = pub ? ROLE_TABLE[pub.players.length] ?? null : null;

  /* ---------- the table: tracks + seats + action panel ---------- */
  const tracksPanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-1.5'} flex flex-col gap-1`} data-testid="tracks-panel">
      <TrackRow d={d} kind="liberal" total={5} filled={pub.liberalEnacted} playerCount={pub.players.length} compact={short} />
      <TrackRow d={d} kind="fascist" total={6} filled={pub.fascistEnacted} playerCount={pub.players.length} compact={short} />
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`font-bold text-[11px] ${TXT_MUTED}`}>{d.trackerShort}</span>
        <span className="flex gap-1">
          {[0, 1, 2].map(i => (
            <span key={i} data-testid="tracker-dot" data-filled={i < pub.tracker ? '1' : '0'}
              className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${i < pub.tracker ? 'bg-[#F5B02E] border-[#F5B02E] text-[#12141F]' : 'bg-transparent border-[#33415E] text-transparent'}`}>{i < pub.tracker ? <IcoCross size={9} /> : null}</span>
          ))}
        </span>
                <span className="flex-1" />
        <span className={`font-bold text-[11px] ${TXT_MUTED}`}>{d.deck} <b className={TXT}>{pub.deckCount}</b> · {d.discard} <b className={TXT}>{pub.discardCount}</b></span>
              </div>
    </div>
  );

  const seatItem = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    const isPres = pub?.presidentId === p.id;
    const isChanc = pub?.chancellorId === p.id;
    const isCand = pub?.candidateId === p.id;
    const termLimited = !!pub && pub.stage === 'nominate' && iAmPresident && p.alive && p.id !== pub.presidentId && !eligible.has(p.id);
    const tappable = !!pub && pub.phase === 'playing' && p.alive && (
      (pub.stage === 'nominate' && iAmPresident && eligible.has(p.id))
      || (pub.stage === 'power' && iAmPresident && !!pub.pendingPower && p.id !== joined?.playerId
        && !(pub.pendingPower === 'investigate' && pub.investigated.includes(p.id))));
    const vote = showVoteBadges ? lastVoteRecord?.votes[p.id] : undefined;
    const investigatedByMe = notebookEntries.some(([id]) => id === p.id);
    const status = !p.alive ? d.dead
      : isPres ? d.president
      : isChanc ? d.chancellor
      : isCand ? d.candidate
      : tappable ? d.tapToChoose
      : termLimited ? d.noNominate
      : pub?.stage === 'vote' ? (pub.votedIds.includes(p.id) ? d.votedStatus : d.choosingStatus)
      : pub?.investigated.includes(p.id) ? (investigatedByMe ? (myInvestigations[p.id] === 'fascist' ? d.fascist : d.liberal) : d.investigatedStatus)
      : '';
    const el = (
      <>
        <span className="relative flex-none">
          <span className={`block rounded-full overflow-hidden bg-[#12141F] flex items-center justify-center border-[3px] ${isPres ? 'border-[#F5B02E]' : isChanc || isCand ? 'border-[#3B82C4]' : 'border-[#33415E]'} ${mine ? 'ring-2 ring-amber-400' : ''}`}
            style={{ width: short ? 30 : 40, height: short ? 30 : 40 }}>
            <span className={p.alive ? '' : 'opacity-30 grayscale'}>{avatarNode(p.id, (short ? 30 : 40) - 8)}</span>
            {!p.alive && <span className="absolute inset-0 flex items-center justify-center text-white"><IcoSkull size={16} /></span>}
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {ts === 'done' && <span className="absolute -bottom-1 -right-1 rounded-full bg-[#34C77B] text-white p-[2px] anim-pop"><IcoCheck size={10} /></span>}
          {termLimited && <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#12141F] border-2 border-[#33415E] flex items-center justify-center text-[#A8B8D0]"><IcoLock size={11} /></span>}
        </span>
        <span className="flex-1 min-w-0 text-left">
          <span className={`flex items-center gap-1 font-extrabold text-[13px] leading-tight truncate ${mine ? 'text-[#F5B02E]' : p.alive ? TXT : 'text-[#6B7C99] line-through'}`}>
            <span className="truncate">{p.name}{mine ? ` (${d.you})` : ''}</span>
            {p.isBot && <span className="flex-none disp font-extrabold text-[9px] bg-[#12141F] border border-[#33415E] text-[#A8B8D0] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
            {p.isHost && <IcoCrown size={12} />}
          </span>
          {status && <span className={`flex items-center gap-1 font-bold text-[11px] leading-tight truncate ${isPres || tappable ? 'text-[#F5B02E]' : isChanc || isCand ? 'text-[#7FB3E8]' : TXT_MUTED}`}>
            {isPres && <IcoCrown size={11} />}{isCand && <IcoEye size={11} />}
            {pub?.stage === 'vote' && pub.votedIds.includes(p.id) && p.alive && <IcoCheck size={11} className="text-[#34C77B]" />}
            {status}
          </span>}
          {!p.connected && <span className="block text-[10px] font-bold text-red-400 leading-tight">{d.offline}</span>}
        </span>
        {tappable && <span className="flex-none text-[#F5B02E] anim-bob" aria-hidden><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l7 9h-4v9h-6v-9H5z" transform="rotate(90 12 12)"/></svg></span>}
        {vote && (
          <span data-testid={`vote-badge-${p.id}`} data-vote={vote}
            className={`flex-none disp font-extrabold text-[10px] leading-none rounded-full px-2 py-1 ${vote === 'ja' ? 'bg-[#2E7D5B] text-white' : 'bg-[#C0392B] text-white'}`}>
            {vote === 'ja' ? d.ja : d.nein}
          </span>
        )}
      </>
    );
    const cls = `flex items-center gap-2 min-w-0 rounded-2xl px-2 ${short ? 'py-1' : 'py-1.5'} border-2 ${tappable ? 'cursor-pointer push bg-[#F5B02E]/10 border-[#F5B02E] anim-turn-glow' : ts === 'turn' ? 'border-[#F5B02E] anim-turn-glow bg-[#1B2233]' : 'border-[#33415E] bg-[#1B2233]'} ${!p.alive ? 'opacity-60' : ''}`;
    return tappable ? (
      <button key={p.id} data-testid="player-seat" data-player-id={p.id} data-turn={ts} className={cls} onClick={() => onSeatTap(p)}>{el}</button>
    ) : (
      <div key={p.id} data-testid="player-seat" data-player-id={p.id} data-turn={ts} className={cls}
        title={termLimited ? d.termLimited : undefined} onClick={() => onSeatTap(p)}>{el}</div>
    );
  };

  const seatsGrid = pub && phase === 'playing' && (
    <div className={`grid grid-cols-2 sm:grid-cols-3 gap-1.5`} data-testid="seats-grid">
      {pub.players.map(p => seatItem(p))}
    </div>
  );

  /* ---------- centre action panel: one decision at a time ---------- */
  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-1.5'}`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'nominate' && (
        iAmPresident ? (
          <p className={`disp font-extrabold text-base text-center ${TXT} py-0.5`}>{d.nominateHint}</p>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-1.5 flex items-center justify-center gap-2`} data-testid="waiting-nominate">
            <span className="flex-none">{avatarNode(pub.presidentId ?? '', 26)}</span>
            {d.nominateWaiting(playerName(pub.presidentId))}
          </p>
        )
      )}
      {pub.stage === 'vote' && (
        !iVoted ? (
          <>
            <p className={`disp font-extrabold text-base text-center text-[#F5B02E] py-0.5`}>{d.voteTitle}</p><p className={`font-bold text-sm ${TXT} text-center`}>{d.govLine(playerName(pub.presidentId), playerName(pub.candidateId))}</p>{!short && <p className={`font-bold text-xs ${TXT_MUTED} text-center`}>{d.voteHint}</p>}
            <div className="flex gap-3 mt-1.5">
              <button data-testid="vote-ja" className={`flex-1 ${short ? 'h-[46px]' : 'h-[64px]'} rounded-[20px] border-[3px] border-[#12141F] bg-[#F5B02E] text-[#12141F] flex flex-col items-center justify-center gap-0.5 push`}
                onClick={() => doVote('ja')}>
                <span className="w-8 h-8 rounded-full border-[2.5px] border-[#12141F] flex items-center justify-center"><IcoCheck size={18} className="text-[#12141F]" /></span>
                <span className="disp font-extrabold text-xl leading-none">{d.ja}</span>
              </button>
              <button data-testid="vote-nein" className={`flex-1 ${short ? 'h-[46px]' : 'h-[64px]'} rounded-[20px] border-[3px] border-[#12141F] bg-[#1B2233] text-[#FFFDF6] flex flex-col items-center justify-center gap-0.5 push`}
                onClick={() => doVote('nein')}>
                <span className="w-8 h-8 rounded-full border-[2.5px] border-white flex items-center justify-center"><IcoCross size={18} className="text-white" /></span>
                <span className="disp font-extrabold text-xl leading-none">{d.nein}</span>
              </button>
            </div>
            <p className={`font-bold text-xs ${TXT_FAINT} text-center mt-1`}>{d.voteWaiting(pub.votesCast, pub.players.filter(p => p.alive).length)}</p>
          </>
        ) : (
          <div data-testid="vote-cast" className="py-1 text-center">
            <p className={`font-extrabold text-base flex items-center justify-center gap-2 ${TXT}`}><IcoCheck size={18} className="text-[#34C77B]" /> {d.voteWaiting(pub.votesCast, pub.players.filter(p => p.alive).length)}</p>
            <p className={`font-bold text-xs ${TXT_MUTED} truncate`}>{d.stillVoting(pub.players.filter(p => p.alive && !pub.votedIds.includes(p.id)).map(p => p.name).join(', '))}</p>
          </div>
        )
      )}
      {pub.stage === 'presidentDiscard' && (
        iAmPresident && priv?.presidentHand.length ? (
          <>
            <p className={`disp font-extrabold text-base text-center ${TXT} py-0.5`}>{d.presidentDiscardHint}</p>
            <div className="flex items-start justify-center gap-2 mt-1.5">
              {priv.presidentHand.map((pol, i) => (
                <span key={i} className="flex flex-col items-center gap-1">
                  <PolicyTile policy={pol} size={short ? 52 : 60} label={pol === 'fascist' ? d.fascist.toUpperCase() : d.liberal.toUpperCase()} glow testId={`president-tile-${i}`} onClick={() => doPresDiscard(i)} />
                  <span className={`font-bold text-[11px] ${TXT_MUTED}`}>{d.tapToDiscard}</span>
                </span>
              ))}
            </div>
          </>
        ) : (
          <div className="py-1 text-center" data-testid="waiting-president-discard">
            <p className={`font-bold text-sm ${TXT_MUTED} flex items-center justify-center gap-2`}><span className="flex-none">{avatarNode(pub.presidentId ?? '', 26)}</span>{d.presidentWaiting(playerName(pub.presidentId))}</p>
            <div className="flex justify-center gap-2 mt-1.5">{[0,1,2].map(i => <PolicyTile key={i} faceDown size={short ? 36 : 44} />)}</div>
          </div>
        )
      )}
      {pub.stage === 'chancellorDiscard' && (
        iAmChancellor && priv?.chancellorHand.length ? (
          <>
            <p className={`disp font-extrabold text-base text-center ${TXT} py-0.5`}>{d.chancellorDiscardHint}</p>
            <div className="flex items-start justify-center gap-2 mt-1.5">
              {priv.chancellorHand.map((pol, i) => (
                <span key={i} className="flex flex-col items-center gap-1">
                  <PolicyTile policy={pol} size={short ? 52 : 60} label={pol === 'fascist' ? d.fascist.toUpperCase() : d.liberal.toUpperCase()} glow={enactMode} testId={`chancellor-tile-${i}`} onClick={() => doChancDiscard(i)} />
                  <span className={`font-bold text-[11px] ${TXT_MUTED}`}>{d.tapToDiscard}</span>
                </span>
              ))}
            </div>
            {pub.vetoAvailable && !pub.vetoRefused && (
              <div className="flex gap-3 mt-2">
                <button data-testid="request-veto" className="flex-1 !py-2.5 rounded-2xl font-extrabold disp bg-[#F5B02E] text-[#12141F] push"
                  onClick={doRequestVeto}>{d.vetoAsk}</button>
                <button data-testid="enact-one" className="flex-1 !py-2.5 rounded-2xl font-extrabold disp bg-[#1B2233] border-2 border-[#33415E] text-[#FFFDF6] push"
                  onClick={() => setEnactMode(true)}>{d.enactOne}</button>
              </div>
            )}
          </>
        ) : (
          <div className="py-1 text-center" data-testid="waiting-chancellor-discard">
            <p className={`font-bold text-sm ${TXT_MUTED} flex items-center justify-center gap-2`}><span className="flex-none">{avatarNode(pub.chancellorId ?? '', 26)}</span>{d.chancellorWaiting(playerName(pub.chancellorId))}</p>
            <div className="flex justify-center gap-2 mt-1.5">{[0,1].map(i => <PolicyTile key={i} faceDown size={short ? 36 : 44} />)}</div>
            <p className={`font-bold text-xs ${TXT_FAINT} mt-1`}>{d.passedTilesNote}</p>
          </div>
        )
      )}
      {pub.stage === 'veto' && (
        iAmPresident ? (
          <>
            <p className={`disp font-extrabold text-base text-center ${TXT} py-0.5`}>{d.vetoTitle}</p>
            <p className={`font-bold text-xs ${TXT_MUTED} text-center`}>{d.vetoHint}</p>
            {priv?.passedPolicies.length === 2 && (
              <div className="flex items-start justify-center gap-2 mt-1.5">
                {priv.passedPolicies.map((pol, i) => (
                  <PolicyTile key={i} policy={pol} size={48} label={pol === 'fascist' ? d.fascist.toUpperCase() : d.liberal.toUpperCase()} />
                ))}
              </div>
            )}
            <div className="flex gap-3 mt-2">
              <button data-testid="veto-agree" className="flex-1 !py-2.5 rounded-2xl font-extrabold disp bg-[#F5B02E] text-[#12141F] push" onClick={() => doAnswerVeto(true)}>{d.vetoAgree}</button>
              <button data-testid="veto-refuse" className="flex-1 !py-2.5 rounded-2xl font-extrabold disp bg-[#1B2233] border-2 border-[#33415E] text-[#FFFDF6] push" onClick={() => doAnswerVeto(false)}>{d.vetoRefuse}</button>
            </div>
          </>
        ) : iAmChancellor ? (
          <p className={`font-extrabold text-base text-center py-1.5 ${TXT}`}>{d.vetoAsked(playerName(pub.chancellorId))}</p>
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-1.5 flex items-center justify-center gap-2`} data-testid="waiting-veto">
            <span className="flex-none">{avatarNode(pub.presidentId ?? '', 26)}</span>
            {d.vetoWaiting(playerName(pub.presidentId))}
          </p>
        )
      )}
      {pub.stage === 'power' && pub.pendingPower && (
        iAmPresident ? (
          pub.pendingPower === 'peek' ? (
            <>
              <p className={`disp font-extrabold text-base text-center ${TXT} py-0.5`}>{powerName(pub.pendingPower)}</p>
              <button data-testid="power-peek" className={`${BTN} btn-amber w-full mt-1.5 !py-2.5`} onClick={doPeek}>{d.powerPeekHint}</button>
            </>
          ) : (
            <p className={`disp font-extrabold text-base text-center ${TXT} py-0.5`}>{powerHint(pub.pendingPower)}</p>
          )
        ) : (
          <p className={`font-bold text-sm ${TXT_MUTED} text-center py-1.5 flex items-center justify-center gap-2`} data-testid="waiting-power">
            <span className="flex-none">{avatarNode(pub.presidentId ?? '', 26)}</span>
            {d.powerWaitingNamed(playerName(pub.presidentId), powerName(pub.pendingPower))}
          </p>
        )
      )}
    </div>
  );

  /* ---------- my investigation notebook (Priv only) ---------- */
  const notebookPanel = pub && phase === 'playing' && notebookEntries.length > 0 && (
    <div className={`${PANEL} px-3 py-1 flex items-center gap-2 flex-wrap`} data-testid="notebook">
      <span className={`disp font-extrabold text-xs ${TXT_MUTED}`}>{d.notebook.toUpperCase()}</span>
      {notebookEntries.map(([id, party]) => (
        <span key={id} data-testid="notebook-entry" data-player-id={id} data-party={party}
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-extrabold text-xs text-white"
          style={{ background: party === 'fascist' ? FAS : LIB }}>
          {playerName(id)} · {party === 'fascist' ? d.fascist : d.liberal}
        </span>
      ))}
    </div>
  );

  const stageLabel = !pub ? '' : pub.stage === 'nominate' ? d.stageNominate
    : pub.stage === 'vote' ? d.stageVote
    : pub.stage === 'presidentDiscard' || pub.stage === 'chancellorDiscard' ? d.stagePolicy
    : pub.stage === 'veto' ? d.stageVeto
    : pub.stage === 'power' ? d.stagePower : d.title;
  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#1B2233] border-2 border-[#33415E] push flex items-center justify-center text-[#FFFDF6]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT}`}>{d.roundNo(pub.roundNo)} · {stageLabel}</h2>
        {!short && <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>{d.headerWin}</p>}
      </div>
      <span className="flex-1" />
      <button data-testid="my-role" className="flex-none disp font-extrabold text-xs bg-[#1B2233] border-2 border-[#F5B02E] text-[#F5B02E] rounded-full px-2.5 py-1.5 push"
        onClick={() => setRoleOpen(true)}>{d.myRole}</button>
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #1E2A44 0%, #12141F 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<span className="text-[#F5B02E]"><IcoSkull size={24} /></span>} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#1B2233] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#080A12]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFFDF6] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#12141F] border-2 border-[#33415E] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#12141F] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#12141F] border border-[#33415E] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#12141F] border-2 border-[#33415E] text-red-400 push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', p.id); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#12141F] border-2 border-[#33415E] text-red-400 push flex items-center justify-center`} title={d.kick}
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
              <div className="bg-[#0F1420] border-[3px] border-[#33415E] rounded-[28px] px-6 py-5 shadow-[0_6px_0_#080A12]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #1E2A44 0%, #0F1420 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#FFFDF6] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="flex items-end justify-center gap-3 mt-4 py-2">
                  <span className="anim-bob -rotate-3"><PolicyTile policy="liberal" size={64} label={d.liberal.toUpperCase()} /></span>
                  <span className="anim-bob" style={{ animationDelay: '0.2s' }}><PolicyTile policy="fascist" size={64} label={d.fascist.toUpperCase()} /></span>
                  <span className="anim-bob rotate-3" style={{ animationDelay: '0.4s' }}><PolicyTile hitler size={64} /></span>
                </div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#1B2233] border-2 border-[#33415E] push flex items-center justify-center text-[#FFFDF6]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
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
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#12141F] border-2 border-[#33415E] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
                  )}
                </div>
                <div className={`${crowded ? 'grid grid-cols-2 gap-1 mt-1' : 'flex flex-col gap-1.5 mt-1.5'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
                {roleSplit && (
                  <p className={`font-bold text-xs ${TXT_FAINT} ${crowded ? 'mt-1.5' : 'mt-2'}`} data-testid="role-table">
                    <span className="inline-flex items-center gap-1"><IcoPerson size={11} /> {d.roleTable(roleSplit[0], roleSplit[1])}</span>
                  </p>
                )}
                              </div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.turnTime}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[30, 60, 90, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#12141F] text-[#12141F]' : 'bg-[#12141F] border-[#33415E] text-[#A8B8D0]'} disabled:opacity-60`}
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
              {tracksPanel}
              {seatsGrid}
              {stagePanel}
              {notebookPanel}
              <div className="lg:hidden">
                <button data-testid="chat-open" className="w-full h-8 text-left bg-[#1B2233] border-2 border-[#33415E] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                  {lastChat ? (
                    <>
                      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
                      <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, SH_REACTIONS)}</span>
                    </>
                  ) : (
                    <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
                  )}
                  <span className="flex-1" />
                  {unreadChat > 0 && <span className="flex-none bg-[#C0392B] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
                </button>
              </div>
            </div>
            <aside className="hidden lg:flex flex-col gap-2 min-h-0 lg:h-[calc(100dvh-104px)]">
              <div className={`${PANEL} p-3 flex-1 min-h-0 overflow-y-auto`}>
                <div className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle}</div>
                <div className="flex flex-col gap-1.5 mt-2">
                  {pub.players.map(p => (
                    <div key={p.id} data-testid="rail-player" data-player-id={p.id} className={`flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 bg-[#12141F] ${TXT} ${p.id === joined.playerId ? 'ring-2 ring-amber-400' : ''}`} style={{ borderColor: '#F5B02E' }}>
                      <span className="relative flex-none">
                        <span className="block w-8 h-8 rounded-full overflow-hidden bg-[#1B2233] flex items-center justify-center">{avatarNode(p.id, 30)}</span>
                        {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
                      </span>
                      <span className="flex-1 min-w-0 font-extrabold truncate text-sm">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      {pub.presidentId === p.id && <span className="flex-none"><IcoCrown size={14} /></span>}
                      {!p.alive && <span className="flex-none text-[#F87171]"><IcoSkull size={14} /></span>}
                      {p.isBot && <span className="flex-none disp font-extrabold text-[10px] text-[#F5B02E]">{d.botTag}</span>}
                      {!p.connected && <span className="text-[10px] font-bold text-red-400">{d.offline}</span>}
                      {turnStateOf(p.id) !== 'idle' && <TurnDot state={turnStateOf(p.id)} size={18} />}
                    </div>
                  ))}
                </div>
                {notebookEntries.length > 0 && (
                  <div className="mt-3">
                    <div className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.notebook.toUpperCase()}</div>
                    <div className="flex flex-col gap-1 mt-1.5">
                      {notebookEntries.map(([id, party]) => (
                        <span key={id} data-testid="notebook-entry" data-player-id={id} data-party={party}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-extrabold text-xs text-white w-fit"
                          style={{ background: party === 'fascist' ? FAS : LIB }}>
                          {playerName(id)} · {party === 'fascist' ? d.fascist : d.liberal}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className={`${PANEL} p-3 flex flex-col flex-none h-[210px]`}>
                <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={SH_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const liberalWon = pub.winner === 'liberal';
          const iWon = (liberalWon && priv?.myParty === 'liberal') || (!liberalWon && priv?.myParty === 'fascist');
          return (
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <button className="w-9 h-9 flex-none rounded-2xl bg-[#1B2233] border-2 border-[#33415E] push flex items-center justify-center text-[#FFFDF6]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
              <span className="flex-1" />
              <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.gameNo(pub.sessionGame)}</span>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-8 lg:items-start">
              <div>
                <div className="rounded-[24px] border-[3px] px-4 py-2 text-center shadow-[0_5px_0_#080A12]"
                  style={{ borderColor: GOLD, background: liberalWon ? 'linear-gradient(160deg,#3B82C433,#1B2233 72%)' : 'linear-gradient(160deg,#C0392B33,#1B2233 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{d.results.toUpperCase()}</p>
                  <h2 className="disp font-extrabold text-2xl sm:text-3xl leading-none mt-2 text-[#FFFDF6]" data-testid="results-title">
                    <IcoTrophy size={30} className="inline-block mr-2 text-[#F5B02E]" />{liberalWon ? d.winnerLiberal : d.winnerFascist}
                  </h2>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-2`}>{winReasonText()}</p>
                  <p className="disp font-extrabold text-xl leading-tight mt-2" style={{ color: GOLD }} data-testid="results-score">
                    <span style={{ color: LIB }}><RollingNumber value={pub.liberalEnacted} /> {d.liberal}</span>
                    {' · '}
                    <span style={{ color: FAS }}><RollingNumber value={pub.fascistEnacted} /> {d.fascist}</span>
                    {iWon && <span className="mt-1 inline-flex items-center justify-center text-[#F5B02E]"><IcoStar size={20} /></span>}
                  </p>
                </div>
                <div className={`${PANEL} px-3 py-2 mt-2`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.rolesTitle}</h3>
                  <div className={`mt-1.5 ${pub.players.length >= 7 ? 'grid grid-cols-2 lg:grid-cols-1 gap-1' : 'flex flex-col gap-1'}`}>
                    {pub.players.map(p => (
                      <div key={p.id} data-testid="results-player" data-player-id={p.id} data-role={p.role ?? ''} className="flex items-center gap-1 rounded-xl bg-[#12141F] border border-[#33415E] px-1.5 py-0.5">
                        <span className="flex-none">{avatarNode(p.id, 18)}</span>
                        <span className={`font-bold text-[13px] ${TXT} truncate flex-1 min-w-0`}>{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                        {!p.alive && <span className="flex-none text-[#F87171]"><IcoSkull size={13} /></span>}
                        <span className="disp font-extrabold text-xs rounded-full px-2 py-0.5 text-white"
                          style={{ background: p.role === 'liberal' ? LIB : FAS }}>
                          {p.role === 'hitler' ? d.hitler : p.role === 'fascist' ? d.fascist : d.liberal}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <div className={`${PANEL} px-3 py-2 mt-2 lg:mt-0`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.historyTitle}</h3>
                  <div className="flex flex-col gap-1 mt-1.5 max-h-[180px] sm:max-h-[240px] lg:max-h-[400px] overflow-y-auto">
                    {pub.records.length === 0 && <p className={`font-bold text-sm ${TXT_FAINT}`}>{d.historyEmpty}</p>}
                    {[...pub.records].reverse().map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#12141F] border border-[#33415E] px-2.5 py-1">
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-1 min-w-0`}>
                          {r.result === 'chaos'
                            ? <>{d.historyChaos} · {r.enacted === 'fascist' ? d.fascist : d.liberal}</>
                            : r.result === 'veto'
                              ? <>{d.historyPassed(playerName(r.presidentId), playerName(r.chancellorId))} — {d.historyVeto}</>
                              : r.result === 'failed'
                                ? <>{d.historyFailed(playerName(r.presidentId), playerName(r.chancellorId))} — {d.resultFailed}</>
                                : <>{d.historyPassed(playerName(r.presidentId), playerName(r.chancellorId))} — {d.resultPassed}{r.enacted ? ` · ${r.enacted === 'fascist' ? d.fascist : d.liberal}` : ''}</>}
                        </span>
                        {r.enacted && (
                          <span className="flex-none w-5 h-5 rounded-full flex items-center justify-center text-white" style={{ background: r.enacted === 'fascist' ? FAS : LIB }}>
                            {r.enacted === 'fascist' ? <IcoSkull size={11} /> : <IcoStar size={11} />}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex flex-row gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#1B2233] border-2 border-[#33415E] text-[#FFFDF6] flex-1 !py-2`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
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

      {eventOverlay && pub && (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4" onClick={() => setEventOverlay(null)} data-testid="event-overlay" data-kind={eventOverlay.kind}>
          <div className={`${PANEL} max-w-sm w-full px-4 py-4 text-center anim-pop`} onClick={e => e.stopPropagation()}>
            {(eventOverlay.kind === 'vote-passed' || eventOverlay.kind === 'vote-failed') && (
              <>
                <p className="disp font-extrabold text-xl" style={{ color: eventOverlay.kind === 'vote-passed' ? '#34C77B' : '#F87171' }}>
                  {eventOverlay.kind === 'vote-passed' ? d.votePassedTitle : d.voteFailedTitle}
                </p>
                <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>{d.govLine(playerName(eventOverlay.by), playerName(eventOverlay.target))}</p>
                <p className="disp font-extrabold text-2xl mt-2">{d.ja} {eventOverlay.ja ?? 0} · {d.nein} {eventOverlay.nein ?? 0}</p>
                {eventOverlay.record?.votes && (
                  <div className="flex flex-wrap justify-center gap-1 mt-3">
                    {Object.entries(eventOverlay.record.votes).map(([id, v]) => (
                      <span key={id} className={`rounded-full px-2 py-0.5 font-extrabold text-xs text-white ${v === 'ja' ? 'bg-[#2E7D5B]' : 'bg-[#C0392B]'}`}>{playerName(id)} {v === 'ja' ? d.ja : d.nein}</span>
                    ))}
                  </div>
                )}
              </>
            )}
            {(eventOverlay.kind === 'policy' || eventOverlay.kind === 'chaos') && eventOverlay.policy && (
              <>
                <p className="disp font-extrabold text-xl text-[#F5B02E]">{eventOverlay.kind === 'chaos' ? d.chaosTitle : d.enactedTitle}</p>
                <div className="flex justify-center mt-3"><PolicyTile policy={eventOverlay.policy} size={76} label={eventOverlay.policy === 'fascist' ? d.fascist.toUpperCase() : d.liberal.toUpperCase()} /></div>
                <p className={`font-bold text-sm ${TXT_MUTED} mt-3`}>
                  {eventOverlay.policy === 'fascist' ? d.fascistCount(eventOverlay.fascistEnacted) : d.liberalCount(eventOverlay.liberalEnacted)}
                  {eventOverlay.pendingPower ? ` · ${d.powerGranted(powerName(eventOverlay.pendingPower))}` : ''}
                  {eventOverlay.kind === 'chaos' ? ` · ${d.chaosNote}` : ''}
                </p>
              </>
            )}
            {eventOverlay.kind === 'veto' && (
              <>
                <p className="disp font-extrabold text-xl text-[#F5B02E]">{d.vetoPassedTitle}</p>
                <div className="flex justify-center gap-2 mt-3"><PolicyTile faceDown size={56} /><PolicyTile faceDown size={56} /></div>
                <p className={`font-bold text-sm ${TXT_MUTED} mt-3`}>{d.vetoPassed}</p>
              </>
            )}
            {eventOverlay.kind === 'executed' && (
              <>
                <p className="disp font-extrabold text-xl text-[#F87171]">{d.executedTitle}</p>
                <div className="flex justify-center mt-3"><span className="w-16 h-16 rounded-full overflow-hidden bg-[#12141F] flex items-center justify-center grayscale opacity-70">{avatarNode(eventOverlay.target ?? '', 56)}</span></div>
                <p className={`font-extrabold text-base ${TXT} mt-2`}>{d.executed(playerName(eventOverlay.target))}</p>
              </>
            )}
          </div>
        </div>
      )}
      {executeTarget && pub && (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-4" onClick={() => setExecuteTarget(null)} data-testid="execute-overlay">
          <div className={`${PANEL} max-w-xs w-full px-4 py-4 text-center anim-pop`} onClick={e => e.stopPropagation()}>
            <div className="flex justify-center"><span className="w-16 h-16 rounded-full overflow-hidden bg-[#12141F] flex items-center justify-center">{avatarNode(executeTarget, 56)}</span></div>
            <p className={`disp font-extrabold text-xl ${TXT} mt-2`}>{d.executeConfirm(playerName(executeTarget))}</p>
            <div className="flex gap-3 mt-3">
              <button data-testid="execute-confirm" className="flex-1 !py-2.5 rounded-2xl font-extrabold disp bg-[#C0392B] text-white push"
                onClick={() => { doPower('execute', executeTarget); setExecuteTarget(null); }}>{d.executeYes}</button>
              <button data-testid="execute-cancel" className="flex-1 !py-2.5 rounded-2xl font-extrabold disp bg-[#1B2233] border-2 border-[#33415E] text-[#FFFDF6] push"
                onClick={() => setExecuteTarget(null)}>{d.executeNo}</button>
            </div>
          </div>
        </div>
      )}
      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
      {pub && (
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={SH_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
      {showRoleReveal && priv && pub && (
        <RoleRevealOverlay d={d} priv={priv} meName={me?.name ?? ''}
          avatar={<PlayerAvatar avatarId={me?.avatar} size={88} fallback={<MouseAvatar seed={joined.playerId} size={88} state="awake" />} />}
          fellowNames={(priv.fellowFascists ?? []).map(id => {
            const fp = pub.players.find(x => x.id === id);
            return { id, name: fp?.name ?? '', avatar: <PlayerAvatar avatarId={fp?.avatar} size={48} fallback={<MouseAvatar seed={id} size={48} state="awake" />} /> };
          })}
          hitlerName={priv.hitlerId ? playerName(priv.hitlerId) : null}
          onSeen={() => { setRoleDismissedEntry(roleEntry); setRoleOpen(false); }} />
      )}
      {showPowerResult && priv && (
        <PowerResultModal d={d} priv={priv} playerName={playerName}
          onClose={() => setPowerDismissedRound(pub?.lastPower?.roundNo ?? -1)} />
      )}
    </div>
  );
}
