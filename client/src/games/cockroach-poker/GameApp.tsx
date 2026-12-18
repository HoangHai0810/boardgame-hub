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
import { MIN_PLAYERS, MAX_PLAYERS, CREATURES, type Creature } from '../../../../games/cockroach-poker/logic';

const SESSION_KEY = 'ct_guest_session:cockroach-poker';
const SK_REACTIONS = ['🪳', '🕷️', '🤔', '😅', '🎉', '🔥', '❓'];

/* ---------- Cockroach Poker theme: murky green-brown table, creature
 *  cards in per-creature colours. Gold #F5B02E = the claim / turn;
 *  red #E4572E = danger / a lost guess; green #34C77B = a right call.
 *  One colour means one thing. */
const PAGE_BG = 'bg-[#121A0D]';
const PANEL = 'bg-[#1C2A15] border-2 border-[#3E5A2E] rounded-[20px] shadow-[0_4px_0_#0A0D06]';
const TXT = 'text-[#EFEAD8]';
const TXT_MUTED = 'text-[#B8C49A]';
const TXT_FAINT = 'text-[#7A8A5E]';
const INP_DARK = 'bg-[#141A10] border-[3px] border-[#3D4A2E] rounded-2xl text-[#EFEAD8] placeholder:text-[#7A8A5E] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const GREEN = '#34C77B';
const RED = '#E4572E';
const BONE = '#EFEAD8';

/** Per-creature card colours: the face of each creature card. */
export const CREATURE_COLORS: Record<Creature, { bg: string; deep: string; ink: string }> = {
  cockroach: { bg: '#9C6633', deep: '#5E3A17', ink: '#2A1A08' },
  bat: { bg: '#7B61C9', deep: '#4A3680', ink: '#241547' },
  fly: { bg: '#4A90D9', deep: '#2A5A8F', ink: '#14304D' },
  toad: { bg: '#43A047', deep: '#2A6B2E', ink: '#143314' },
  rat: { bg: '#8D99AE', deep: '#5A6678', ink: '#2B333F' },
  scorpion: { bg: '#E8912D', deep: '#9C5E14', ink: '#3A2703' },
  spider: { bg: '#D64541', deep: '#8F2A27', ink: '#3D1210' },
  stinkbug: { bg: '#A8A02C', deep: '#6B6618', ink: '#33300B' },
};
/** Bot display names drop the engine's "Bot " prefix (the BOT pill says it). */
const dispName = (name: string) => name.replace(/^Bot /, '');
const creatureName = (d: any, kind: Creature) => d[kind] as string;

/** One creature, drawn as a characteristic SVG illustration (never a
 *  generic icon): each of the 8 creatures has its own silhouette,
 *  colours and details so it reads at card size. */
function CreatureArt({ kind, size = 40 }: { kind: Creature; size?: number }) {
  const c = CREATURE_COLORS[kind];
  const art = (() => {
    switch (kind) {
      case 'cockroach': return (<>
        <path d="M32 14c-9 0-15 8-15 19 0 12 6 21 15 21s15-9 15-21c0-11-6-19-15-19Z" fill="#FFF3D6" />
        <path d="M32 16c-7 0-12 7-12 16 0 10 5 18 12 18s12-8 12-18c0-9-5-16-12-16Z" fill="#2A1F14" opacity="0.16" />
        <circle cx="32" cy="12" r="6.5" fill="#FFF3D6" />
        <path d="M28 7C24 3 18 2 14 4M36 7c4-4 10-5 14-3" stroke={c.ink} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <circle cx="29.5" cy="11" r="1.6" fill="#1B1206" /><circle cx="34.5" cy="11" r="1.6" fill="#1B1206" />
        <path d="M18 26 8 20M18 34 7 34M18 42 8 48M46 26l10-6M46 34l11 0M46 42l10 6" stroke={c.ink} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M32 20v28" stroke={c.ink} strokeWidth="1.6" opacity="0.6" />
      </>);
      case 'bat': return (<>
        <path d="M32 30C22 12 8 8 4 16c-2 4 2 8 6 8-2 4 0 8 5 7 2 4 8 5 11 2 1 3 4 5 6 5s5-2 6-5c3 3 9 2 11-2 5 1 7-3 5-7 4 0 8-4 6-8-4-8-18-4-28 14Z" fill="#FFF3D6" />
        <path d="M32 26c-5 0-8 4-8 9 0 6 4 11 8 11s8-5 8-11c0-5-3-9-8-9Z" fill="#FFF3D6" />
        <path d="M26 22l-2-7 6 4M38 22l2-7-6 4" fill="#FFF3D6" />
        <circle cx="29" cy="29" r="1.5" fill="#241547" /><circle cx="35" cy="29" r="1.5" fill="#241547" />
        <path d="M29 37c1 1.4 2.2 2 3 2s2-.6 3-2" stroke="#241547" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </>);
      case 'fly': return (<>
        <ellipse cx="24" cy="26" rx="10" ry="7" fill="#E8F2F2" opacity="0.85" transform="rotate(-28 24 26)" />
        <ellipse cx="40" cy="26" rx="10" ry="7" fill="#E8F2F2" opacity="0.85" transform="rotate(28 40 26)" />
        <ellipse cx="32" cy="38" rx="11" ry="15" fill="#FFF3D6" />
        <path d="M32 26v26" stroke={c.deep} strokeWidth="2" opacity="0.6" />
        <circle cx="25" cy="22" r="7.5" fill="#C0392B" /><circle cx="39" cy="22" r="7.5" fill="#C0392B" />
        <circle cx="25" cy="22" r="3" fill="#7B1F14" /><circle cx="39" cy="22" r="3" fill="#7B1F14" />
        <path d="M32 14v-4M28 15 24 11M36 15l4-4" stroke={c.ink} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M22 44 14 50M42 44l8 6M24 50l-4 6M40 50l4 6" stroke={c.ink} strokeWidth="2" strokeLinecap="round" />
      </>);
      case 'toad': return (<>
        <circle cx="22" cy="18" r="7" fill="#FFF3D6" /><circle cx="42" cy="18" r="7" fill="#FFF3D6" />
        <circle cx="22" cy="17" r="3" fill="#1B3312" /><circle cx="42" cy="17" r="3" fill="#1B3312" />
        <ellipse cx="32" cy="38" rx="20" ry="17" fill="#FFF3D6" />
        <ellipse cx="32" cy="44" rx="13" ry="10" fill="#D8E8B0" opacity="0.7" />
        <path d="M20 36c4 4 8 6 12 6s8-2 12-6" stroke={c.ink} strokeWidth="2" fill="none" strokeLinecap="round" />
        <circle cx="18" cy="30" r="1.6" fill="#2A1F14" /><circle cx="46" cy="30" r="1.6" fill="#2A1F14" /><circle cx="26" cy="26" r="1.3" fill="#2A1F14" /><circle cx="38" cy="26" r="1.3" fill="#2A1F14" />
        <path d="M14 46c-4 2-6 6-6 8M50 46c4 2 6 6 6 8" stroke={c.ink} strokeWidth="2.4" strokeLinecap="round" />
      </>);
      case 'rat': return (<>
        <circle cx="20" cy="16" r="8" fill="#FFF3D6" /><circle cx="20" cy="16" r="4" fill="#E8A0A0" />
        <circle cx="44" cy="16" r="8" fill="#FFF3D6" /><circle cx="44" cy="16" r="4" fill="#E8A0A0" />
        <path d="M48 44c8-2 12-8 12-14" stroke="#D08A8A" strokeWidth="3" fill="none" strokeLinecap="round" />
        <ellipse cx="32" cy="36" rx="15" ry="14" fill="#FFF3D6" />
        <circle cx="26" cy="30" r="2" fill="#1B1B1B" /><circle cx="38" cy="30" r="2" fill="#1B1B1B" />
        <ellipse cx="32" cy="38" rx="3.4" ry="2.6" fill="#E8A0A0" />
        <path d="M32 41v3M32 44c-2 1.6-4 2-6 2M32 44c2 1.6 4 2 6 2" stroke={c.ink} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M14 34 4 30M14 38 5 38M50 34l10-4M50 38l9 0" stroke={c.ink} strokeWidth="1.6" strokeLinecap="round" />
      </>);
      case 'scorpion': return (<>
        <path d="M32 50c-2-8 0-14 4-20 3-5 10-8 14-6 3 1 3 5 0 6-2 1-5 0-7-2" stroke="#FFF3D6" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M50 24l3-3 3 3-3 3Z" fill={c.ink} />
        <ellipse cx="30" cy="36" rx="12" ry="9" fill="#FFF3D6" />
        <path d="M22 32h16M22 38h16" stroke={c.deep} strokeWidth="1.6" opacity="0.7" />
        <circle cx="30" cy="24" r="7" fill="#FFF3D6" />
        <circle cx="27" cy="23" r="1.6" fill="#1B1206" /><circle cx="33" cy="23" r="1.6" fill="#1B1206" />
        <path d="M22 22c-5-3-9-2-11 2 3 1 6 0 8-2M38 22c5-3 9-2 11 2-3 1-6 0-8-2" stroke="#FFF3D6" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M20 40 12 46M20 44l-8 2M40 40l8 6M40 44l8 2" stroke={c.ink} strokeWidth="2.2" strokeLinecap="round" />
      </>);
      case 'spider': return (<>
        <path d="M24 22 10 10M26 28 10 26M26 34 12 42M40 22l14-12M38 28l16-2M38 34l14 8" stroke={c.ink} strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="32" cy="36" r="13" fill="#FFF3D6" />
        <circle cx="32" cy="20" r="7.5" fill="#2A1F14" />
        <circle cx="29" cy="19" r="1.8" fill="#FFF" /><circle cx="35" cy="19" r="1.8" fill="#FFF" />
        <circle cx="29" cy="19" r="0.9" fill="#000" /><circle cx="35" cy="19" r="0.9" fill="#000" />
        <path d="M28 24c1 1.4 2 2 4 2s3-.6 4-2" stroke="#FFF" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <circle cx="26" cy="34" r="1.4" fill="#2A1F14" /><circle cx="38" cy="34" r="1.4" fill="#2A1F14" />
      </>);
      case 'stinkbug': return (<>
        <path d="M32 10 50 20c2 12-4 26-18 30-14-4-20-18-18-30L32 10Z" fill="#FFF3D6" />
        <path d="M32 14v34M32 22 18 30M32 22l14 8" stroke={c.deep} strokeWidth="1.8" opacity="0.7" />
        <circle cx="32" cy="13" r="5" fill="#FFF3D6" />
        <path d="M29 9 24 4M35 9l5-5" stroke={c.ink} strokeWidth="2" strokeLinecap="round" />
        <circle cx="30" cy="12" r="1.4" fill="#1B1206" /><circle cx="34" cy="12" r="1.4" fill="#1B1206" />
        <path d="M18 26 8 22M18 36 8 38M46 26l10-4M46 36l10 2" stroke={c.ink} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="24" cy="34" r="1.6" fill="#2A1F14" /><circle cx="40" cy="34" r="1.6" fill="#2A1F14" />
      </>);
    }
  })();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>{art}</svg>
  );
}
function IcoSkull({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2.5c-4.7 0-8 3.4-8 7.6 0 2.4 1.1 4.3 2.7 5.4v3.1c0 .9.7 1.6 1.6 1.6h7.4c.9 0 1.6-.7 1.6-1.6v-3.1c1.6-1.1 2.7-3 2.7-5.4 0-4.2-3.3-7.6-8-7.6Z" fill={BONE} />
      <circle cx="8.7" cy="10.2" r="2" fill="#141A10" />
      <circle cx="15.3" cy="10.2" r="2" fill="#141A10" />
      <path d="M12 12.6 10.9 14.8h2.2Z" fill="#141A10" />
      <path d="M10 17.4v2.2M12 17.4v2.2M14 17.4v2.2" stroke="#141A10" strokeWidth="1.1" strokeLinecap="round" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#20291A] border-2 text-[#F5B02E] ${urgent ? 'border-[#E4572E] !text-[#FF8A7A]' : 'border-[#3D4A2E]'}`}><IcoClock size={15} /> {secs}s</span>;
}

/* ---------- a creature card: face up (art + colour + name) or face down ---------- */
function CreatureCard({ kind, size = 64, faceDown = false, glow = false, dim = false, testId, onClick, disabled, count, label }: {
  kind?: Creature; size?: number; faceDown?: boolean; glow?: boolean; dim?: boolean;
  testId?: string; onClick?: () => void; disabled?: boolean; count?: number; label?: string;
}) {
  const c = kind ? CREATURE_COLORS[kind] : null;
  const cls = `relative rounded-2xl flex flex-col items-center justify-center flex-none transition-transform duration-300 ${
    faceDown ? 'bg-[#24331A] border-2 border-[#3E5A2E]' : 'border-2 border-[#FFF3D6]/85'
  } ${glow ? 'anim-turn-glow ring-2 ring-amber-400' : ''} ${dim ? 'opacity-40' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`;
  return (
    <span className={cls} style={{ width: size, height: Math.round(size * 1.32), background: faceDown ? undefined : c?.bg, boxShadow: '0 3px 0 #0A0D06' }}
      data-testid={testId} data-kind={faceDown ? undefined : kind} onClick={onClick && !disabled ? onClick : undefined}>
      {faceDown ? (
        <span className="block w-[58%] h-[42%] rounded-xl border-2 border-[#F5B02E]/50 flex items-center justify-center">
          <span className="block w-2.5 h-2.5 rounded-full bg-[#F5B02E]/60" />
        </span>
      ) : (<>
        <CreatureArt kind={kind!} size={label ? size * 0.62 : size * 0.74} />
        {label && <span className="disp font-extrabold text-white leading-none drop-shadow-[0_1px_0_rgba(0,0,0,0.55)]" style={{ fontSize: Math.max(10, size * 0.2) }}>{label}</span>}
      </>)}
      {count !== undefined && count > 1 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-6 h-6 px-1 rounded-full bg-[#F5B02E] text-[#141A10] disp font-extrabold text-sm flex items-center justify-center border-2 border-[#141A10]">×{count}</span>
      )}
    </span>
  );
}

/** Landing/lobby hero: three labelled creature cards (Dơi · Gián · Nhện). */
function HeroCard({ d, big = false }: { d: any; big?: boolean }) {
  const side = big ? 104 : 78;
  const mid = big ? 122 : 92;
  return (
    <div className="flex items-end justify-center gap-2.5 py-1" aria-hidden data-testid="hero">
      <span className="anim-bob" style={{ transform: 'rotate(-4deg)' }}><CreatureCard kind="bat" size={side} label={d.bat} /></span>
      <span className="anim-bob" style={{ animationDelay: '0.25s' }}><CreatureCard kind="cockroach" size={mid} label={d.cockroach} /></span>
      <span className="anim-bob" style={{ animationDelay: '0.5s', transform: 'rotate(4deg)' }}><CreatureCard kind="spider" size={side} label={d.spider} /></span>
    </div>
  );
}

function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const step = (n: number, title: string, body: string) => (
    <div className="flex items-start gap-2.5 mt-2.5">
      <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#141A10] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{n}</span>
      <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#EFEAD8]">{title}. </span><span className={TXT_MUTED}>{body}</span></p>
    </div>
  );
  const section = (title: string, body: React.ReactNode) => (
    <div className="mt-3 first:mt-0">
      <div className="disp font-extrabold text-lg leading-none text-[#F5B02E]">{title}</div>
      {body}
    </div>
  );
  const note = (txt: string) => <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-1.5`}>{txt}</p>;
  const pages = [
    <div key="p1">
      {section(d.guideTypes, (
        <>
          <div className="grid grid-cols-4 gap-1.5 mt-2 justify-items-center">
            {CREATURES.map(kind => <CreatureCard key={kind} kind={kind} size={56} label={creatureName(d, kind)} />)}
          </div>
          {note(d.guideDeck)}
        </>
      ))}
      {section(d.howStepsT, step(1, d.step1T, d.step1D))}
    </div>,
    <div key="p2">
      {section(d.howStepsT, <>{step(2, d.step2T, d.step2D)}{step(3, d.step3T, d.step3D)}</>)}
    </div>,
    <div key="p3">
      {section(d.scoringTitle, note(d.scoringNote))}
      {section(d.bluffTitle, note(d.bluffNote))}
    </div>,
  ];
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${PANEL} max-w-lg w-full flex flex-col overflow-hidden p-0 ${TXT}`} onClick={e => e.stopPropagation()} data-testid="howto-modal">
        <div className="flex-none px-4 sm:px-5 pt-3 sm:pt-4 flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <h2 className="disp text-2xl font-extrabold leading-none">{d.how}</h2>
            <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>{d.guideSub}</p>
          </div>
          <button className="flex-none w-10 h-10 rounded-full bg-[#141A10] border-2 border-[#3D4A2E] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="px-4 sm:px-5 py-3">{pages[page]}</div>
        <div className="flex-none px-4 sm:px-5 pb-4 pt-1 flex items-center gap-2">
          <button data-testid="guide-back" className={`${BTN} bg-[#141A10] border-2 border-[#3D4A2E] text-[#EFEAD8] !py-2.5 flex-1`} disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))}>{d.howBack}</button>
          <span className="flex gap-1.5 px-1" aria-hidden>
            {pages.map((_, i) => <span key={i} className={`w-2.5 h-2.5 rounded-full ${i === page ? 'bg-[#F5B02E]' : 'bg-[#3D4A2E]'}`} />)}
          </span>
          {page < pages.length - 1
            ? <button data-testid="guide-next" className={`${BTN} btn-amber !py-2.5 flex-1`} onClick={() => setPage(p => p + 1)}>{d.howNext}</button>
            : <button className={`${BTN} btn-amber !py-2.5 flex-1`} onClick={onClose}>{d.guideClose}</button>}
        </div>
      </div>
    </div>
  );
}

export default function CockroachPokerApp() {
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
  // Offer flow: the pile I tapped + the target I tapped (claim sends it).
  const [offerKind, setOfferKind] = useState<Creature | null>(null);
  const [offerTarget, setOfferTarget] = useState<string | null>(null);
  const [passTarget, setPassTarget] = useState<string | null>(null);
  // New round / new stage: reset the local offer selection.
  useEffect(() => { setOfferKind(null); setOfferTarget(null); setPassTarget(null); }, [pub?.roundNo, pub?.stage, pub?.current?.recipientId]);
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
      }, 'cockroach-poker');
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

  // Stage-change cues: a pop on the pass, a win/lose sting on the reveal.
  const prevStageKey = useRef('');
  useEffect(() => {
    if (!pub) return;
    const key = `${pub.phase}:${pub.stage ?? ''}:${pub.roundNo}:${pub.rounds.length}`;
    if (prevStageKey.current && prevStageKey.current !== key) {
      if (pub.phase === 'results') sfx('win', muted);
      else if (pub.rounds.length > 0 && pub.stage === 'offer') {
        const last = pub.lastReveal;
        if (last) sfx(last.correct ? 'win' : 'lose', muted);
      } else if (pub.stage === 'decide' || pub.stage === 'pass') sfx('pop', muted);
    }
    prevStageKey.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase, pub?.stage, pub?.roundNo, pub?.rounds.length]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'cockroach-poker', getNet().getBrokerUrl?.());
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
  const myHand = priv?.hand ?? [];
  /** My hand grouped by creature: at most 8 piles, each a real card. */
  const myPiles = CREATURES.map(kind => {
    const cards = myHand.filter(c => c.kind === kind);
    return { kind, count: cards.length, cardId: cards[0]?.id ?? null };
  }).filter(p => p.count > 0);
  const displayOf = (pid: string) => pub?.players.find(p => p.id === pid)?.display ?? [];
  const dangerOf = (pid: string) => displayOf(pid).some(g => g.count >= 3);
  /** The player who must act: the offerer / the recipient / the passer. */
  const iAmRecipient = !!pub && pub.stage === 'decide' && pub.current?.recipientId === joined?.playerId;
  const iAmPasser = !!pub && pub.stage === 'pass' && pub.turnId === joined?.playerId;
  const iMustJudge = iAmRecipient && (pub?.unseenIds.length ?? 0) === 0;
  /** The card in transit, if I am the giver or I peeked at it. */
  const knownKind = priv?.knownCardKind ?? null;

  const turnStateOf = (pid: string): 'turn' | 'done' | 'idle' => {
    if (!pub || pub.phase !== 'playing') return 'idle';
    if (pid === pub.turnId) return 'turn';
    // In a pass chain, players who already saw the card get a green tick.
    if ((pub.stage === 'decide' || pub.stage === 'pass') && pub.current?.seenBy.includes(pid)) return 'done';
    return 'idle';
  };

  // The last resolved card, shown briefly as a reveal moment card.
  // The engine has already opened the next round behind it, so the
  // moment carries no button and never blocks taps (design's
  // "Lá tiếp theo" button would be fake UI).
  const [revealKey, setRevealKey] = useState<string | null>(null);
  const roundsLen = pub?.rounds.length ?? 0;
  useEffect(() => {
    if (!pub || roundsLen === 0) { setRevealKey(null); return; }
    setRevealKey(`${roundsLen}`);
    const t = setTimeout(() => setRevealKey(null), 2400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundsLen]);

  const doOffer = (kind: Creature, targetId: string, claim: Creature) => {
    const pile = myPiles.find(p => p.kind === kind);
    if (!pile?.cardId) return;
    getNet().nightAction('offer', undefined, { cardId: pile.cardId, targetId, claim });
    setOfferKind(null); setOfferTarget(null);
  };
  const doJudge = (guess: boolean) => getNet().nightAction('judge', undefined, { guess });
  const doPeek = () => getNet().nightAction('peek');
  const doPassOn = (targetId: string, claim: Creature) => {
    getNet().nightAction('passOn', undefined, { targetId, claim });
    setPassTarget(null);
  };

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#20291A] border-2 border-[#3D4A2E] text-[#EFEAD8] lg:bg-[#FFFBef] lg:border-[#141A10] lg:text-[#141A10] lg:shadow-[0_2px_0_#141A10]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#EFEAD8] text-sm bg-[#20291A] border-2 border-[#3D4A2E] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#20291A] border-2 border-[#3D4A2E] text-[#EFEAD8] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#EFEAD8] text-sm bg-[#20291A] border-2 border-[#3D4A2E] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#3D4A2E] lg:border-[#141A10]' : 'border-[#3D4A2E]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#141A10]' : invite ? 'bg-[#20291A] text-[#B8C49A] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#20291A] text-[#B8C49A]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#141A10]' : invite ? 'bg-[#20291A] text-[#B8C49A] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#20291A] text-[#B8C49A]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#141A10]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="#141A10"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #2A3A1E 0%, #141A10 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="md:grid md:grid-cols-2 md:gap-6 lg:gap-8 md:items-center md:min-h-[calc(100dvh-64px)] md:px-6">
            <div className="md:flex md:flex-col md:justify-center md:gap-5 md:py-6">
              <div className="text-center px-4 pt-2 md:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#EFEAD8] font-extrabold text-4xl md:text-5xl lg:text-6xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                <p className="text-[#B8C49A] font-bold mt-2 leading-snug max-w-[420px] mx-auto">{d.subtitle}</p>
              </div>
              <div className="mt-2 md:hidden"><HeroCard d={d} /></div><div className="mt-2 hidden md:block"><HeroCard d={d} big /></div>
            </div>
            <div className="px-4 pt-3 pb-4 md:mt-0 md:px-0">
              <div className="hidden md:block mb-3">
                <h2 className="disp text-[#EFEAD8] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#B8C49A] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#B8C49A]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#3D4A2E]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#3D4A2E]" />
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
  /* ---------- player rows (design): name · hand, face-up chips, status ---------- */
  const crowdedTable = (pub?.players.length ?? 0) >= 6;
  const displayChips = (p: Pub['players'][number], small = false, showDanger = true) => (
    <span className="flex gap-1 flex-wrap items-center" aria-hidden>
      {p.display.map(g => (
        <span key={g.kind} data-testid={`display-group-${g.kind}`} data-count={g.count}
          className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-px ${g.count >= 3 ? 'bg-[#E4572E] text-white' : 'text-white'}`}
          style={g.count >= 3 ? undefined : { background: CREATURE_COLORS[g.kind].bg }}>
          <CreatureArt kind={g.kind} size={small ? 13 : 15} />
          <span className="disp font-extrabold text-[11px] leading-none">×{g.count}</span>
        </span>
      ))}
      {p.display.length === 0 && <span className={`font-bold text-[11px] ${TXT_FAINT}`}>{d.noDisplay}</span>}
      {showDanger && dangerOf(p.id) && <span className="font-extrabold text-[11px] text-[#FF8A7A] inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full border-2 border-[#FF8A7A] inline-block" />{d.danger3}</span>}
    </span>
  );
  const statusOf = (p: Pub['players'][number]): { text: string; gold: boolean } | null => {
    if (!pub || pub.phase !== 'playing') return null;
    const mine = p.id === joined.playerId;
    if (p.id === pub.turnId) {
      if (mine) return { text: d.yourTurn, gold: true };
      return { text: pub.stage === 'decide' ? d.decidingNow : d.passingNow, gold: true };
    }
    if (pub.current && p.id === pub.current.giverId && pub.current.recipientId === joined.playerId)
      return { text: d.passingToYou, gold: true };
    if (pub.current && pub.current.seenBy.includes(p.id))
      return { text: d.seenTag, gold: false };
    return null;
  };
  const playerRow = (p: Pub['players'][number]) => {
    const ts = turnStateOf(p.id);
    const mine = p.id === joined.playerId;
    const st = statusOf(p);
    const danger = dangerOf(p.id);
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={ts}
        className={`flex items-center gap-2.5 rounded-2xl border-2 px-2.5 ${crowdedTable ? 'py-1' : 'py-1.5'} [@media(max-height:700px)]:py-0 bg-[#1C2A15] ${TXT} ${ts === 'turn' ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: danger ? RED : ts === 'turn' ? GOLD : mine ? '#7A8A5E' : '#3E5A2E' }}>
        <span className="relative flex-none">
          <span className={`block ${crowdedTable ? 'w-9 h-9' : 'w-10 h-10'} [@media(max-height:700px)]:w-7 [@media(max-height:700px)]:h-7 rounded-full overflow-hidden bg-[#FFF3D6] flex items-center justify-center border-2 ${ts === 'turn' ? 'border-[#F5B02E]' : 'border-[#3E5A2E]'}`}>
            <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, crowdedTable ? 30 : 34)}</span>
          </span>
          {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
          {ts === 'done' && <span className="absolute -bottom-1 -right-1"><TurnDot state="done" size={17} /></span>}
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5 min-w-0">
            <span className={`font-extrabold truncate ${crowdedTable ? 'text-sm' : 'text-[15px]'} ${mine ? 'text-[#F5B02E]' : ''}`}>{dispName(p.name)}{mine ? ` (${d.you})` : ''}</span>
            {p.isBot && <span className="flex-none disp font-extrabold text-[9px] bg-[#3E5A2E] text-[#D8E8B0] rounded-full px-1.5 py-px">{d.botTag}</span>}
            {p.isHost && <IcoCrown size={13} />}
            <span className={`flex-none font-bold text-xs ${TXT_MUTED}`}>· {d.handCount(p.handCount)}</span>
            {!p.connected && <span className="flex-none text-[10px] font-bold text-red-400">{d.offline}</span>}
          </span>
          <span className="block mt-0.5 [@media(max-height:700px)]:mt-0">{displayChips(p, crowdedTable)}</span>
        </span>
        {st && (
          <span className={`flex-none disp font-extrabold text-xs sm:text-[13px] inline-flex items-center gap-1 ${st.gold ? 'text-[#F5B02E]' : TXT_FAINT}`}>
            {ts === 'turn' && <span aria-hidden className="anim-turn-nudge inline-block">▶</span>}{st.text}
          </span>
        )}
      </div>
    );
  };

  const stageTitle = !pub ? '' : pub.stage === 'offer' ? d.stageOffer
    : pub.stage === 'pass' ? (iAmPasser ? d.stagePass : d.stagePassWait)
    : iMustJudge ? d.stageMust
    : iAmRecipient ? d.stageDecide : d.stageDecideWait;
  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-xl bg-[#1C2A15] border-2 border-[#3E5A2E] push flex items-center justify-center text-[#EFEAD8]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg sm:text-xl [@media(max-height:700px)]:text-base ${TXT}`}>{d.roundNo(pub.rounds.length + 1)} · {stageTitle}</h2>
        <p className={`font-bold text-xs ${TXT_MUTED} truncate mt-0.5 [@media(max-height:700px)]:hidden`}>{d.tableSub}</p>
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- pickers: avatar targets + dark claim tiles (design) ---------- */
  const targetRow = (candidates: { p: Pub['players'][number]; seen: boolean }[], onPick: (id: string) => void, testPrefix: string) => (
    <div className="flex gap-2 [@media(max-height:700px)]:gap-1.5 flex-wrap justify-center mt-2 [@media(max-height:700px)]:mt-1.5" data-testid={`${testPrefix}-row`}>
      {candidates.map(({ p, seen }) => (
        <button key={p.id} data-testid={`${testPrefix}-${p.id}`} data-player-id={p.id} disabled={seen}
          className={`flex flex-col items-center gap-0.5 ${seen ? 'opacity-40' : 'push'}`}
          onClick={() => !seen && onPick(p.id)}>
          <span className={`w-12 h-12 [@media(max-height:700px)]:w-10 [@media(max-height:700px)]:h-10 rounded-full overflow-hidden bg-[#FFF3D6] flex items-center justify-center border-[3px] ${dangerOf(p.id) ? 'border-[#E4572E]' : 'border-[#F5B02E]'}`}>{avatarNode(p.id, 42)}</span>
          <span className={`disp font-extrabold text-xs leading-none ${TXT}`}>{dispName(p.name)}</span>
          {seen && <span className={`font-bold text-[10px] leading-none ${TXT_FAINT}`}>{d.seenTag}</span>}
        </button>
      ))}
    </div>
  );
  const claimGrid = (onPick: (kind: Creature) => void) => (
    <div className="grid grid-cols-4 gap-1.5 mt-2 [@media(max-height:700px)]:mt-1.5 [@media(max-height:700px)]:[zoom:0.88]" data-testid="claim-row">
      {CREATURES.map(kind => (
        <button key={kind} data-testid={`claim-${kind}`} data-kind={kind}
          className="rounded-2xl border-2 border-[#3E5A2E] bg-[#141A10] py-1.5 px-1 flex flex-col items-center gap-0.5 push hover:border-[#F5B02E]"
          onClick={() => onPick(kind)}>
          <CreatureArt kind={kind} size={30} />
          <span className="disp font-extrabold text-[11px] leading-none text-[#EFEAD8]">{creatureName(d, kind)}</span>
        </button>
      ))}
    </div>
  );
  const claimBubble = pub?.current && (
    <div className="rounded-2xl bg-[#141A10] border-2 border-[#3E5A2E] px-3 py-2 [@media(max-height:700px)]:py-1 flex items-center gap-3 mt-2 [@media(max-height:700px)]:mt-1.5" data-testid="claim-bubble" data-claim={pub.current.claim}>
      <span className="flex-none" data-testid="transit-card"><CreatureCard faceDown size={40} glow={iAmRecipient} /></span>
      <span className="min-w-0">
        <span className={`block font-bold text-[13px] ${TXT_MUTED} truncate`}>
          {iAmRecipient ? d.givesToYou(dispName(pub.current.giverName)) : d.givesTo(dispName(pub.current.giverName), dispName(pub.current.recipientName))}
        </span>
        <span className={`disp font-extrabold text-lg leading-tight ${TXT} inline-flex items-center gap-1.5`}>
          {d.saysLabel} <CreatureArt kind={pub.current.claim} size={22} /> <span style={{ color: GOLD }}>{creatureName(d, pub.current.claim)}</span>
        </span>
      </span>
    </div>
  );
  const panelTitle = (txt: string, red = false) => (
    <p className="disp font-extrabold text-lg sm:text-xl [@media(max-height:700px)]:text-base text-center leading-tight" style={{ color: red ? '#FF8A7A' : GOLD }}>{txt}</p>
  );
  const panelHint = (txt: string) => (
    <p className={`font-bold text-xs ${TXT_MUTED} text-center mt-1.5 leading-snug [@media(max-height:700px)]:hidden`}>{txt}</p>
  );

  /* ---------- the action panel: one decision at a time (design) ---------- */
  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 py-2.5 [@media(max-height:700px)]:py-2`} data-testid="stage-panel" data-stage={pub.stage ?? ''}>
      {pub.stage === 'offer' && (
        iAmTurn ? (
          !offerKind ? (
            <div>
              {panelTitle(d.offerPanelTitle)}
              {panelHint(d.offerHint)}
              <div className="flex gap-1.5 mt-2 [@media(max-height:700px)]:mt-1.5 justify-center flex-wrap [@media(max-height:700px)]:[zoom:0.82]" data-testid="hand-row">
                {myPiles.map(pile => (
                  <span key={pile.kind} className="flex flex-col items-center gap-0.5">
                    <CreatureCard kind={pile.kind} size={52}
                      testId={`hand-pile-${pile.kind}`}
                      onClick={() => setOfferKind(pile.kind)} />
                    <span className={`font-extrabold text-[11px] leading-none ${TXT}`}>{creatureName(d, pile.kind)} ×{pile.count}</span>
                  </span>
                ))}
                {myHand.length === 0 && <span className={`font-bold text-sm ${TXT_FAINT} py-4`}>—</span>}
              </div>
            </div>
          ) : !offerTarget ? (
            <div>
              {panelTitle(d.offerPickTarget)}
              <button className="flex items-center gap-2.5 mx-auto mt-2 push" onClick={() => setOfferKind(null)} title={d.offerPickCard}>
                <CreatureCard kind={offerKind} size={44} label={creatureName(d, offerKind)} />
                <span className={`font-bold text-sm ${TXT_MUTED}`}>{d.offerPicked}: <span className={`font-extrabold ${TXT}`}>{creatureName(d, offerKind)}</span></span>
              </button>
              {targetRow(pub.players.filter(p => p.id !== joined.playerId).map(p => ({ p, seen: false })), setOfferTarget, 'offer-target')}
              {panelHint(d.offerHint2)}
            </div>
          ) : (
            <div>
              {panelTitle(d.offerPickClaim)}
              <button className="block mx-auto push" onClick={() => setOfferTarget(null)}>
                <span className={`font-bold text-[13px] ${TXT_MUTED}`}>{d.offerClaimSub(dispName(playerName(offerTarget)))}</span>
              </button>
              {claimGrid((kind) => doOffer(offerKind, offerTarget, kind))}
              {panelHint(d.offerHint3)}
            </div>
          )
        ) : (
          <div data-testid="waiting-offer">
            {panelTitle(d.offerWaiting(dispName(playerName(pub.turnId))))}
            {panelHint(d.offerWaitSub)}
          </div>
        )
      )}
      {pub.stage === 'decide' && (
        iAmRecipient ? (
          <div>
            {panelTitle(iMustJudge ? d.mustJudge : d.decideTitle, iMustJudge)}
            {claimBubble}
            {panelHint(iMustJudge ? d.mustHint : d.decideHint)}
            <div className="flex gap-2 mt-2">
              <button data-testid="judge-true" className={`${BTN} btn-amber flex-1 !py-3 [@media(max-height:700px)]:!py-2 text-lg`} onClick={() => doJudge(true)}>{d.judgeTrue}</button>
              <button data-testid="judge-false" className={`${BTN} flex-1 !py-3 [@media(max-height:700px)]:!py-2 text-lg bg-[#141A10] border-2 border-[#3E5A2E] text-[#EFEAD8]`} onClick={() => doJudge(false)}>{d.judgeFalse}</button>
            </div>
            {!iMustJudge && (
              <button data-testid="peek-pass" className={`${BTN} w-full mt-2 !py-2.5 [@media(max-height:700px)]:!py-1.5 bg-[#141A10] border-2 border-[#3E5A2E] text-[#EFEAD8]`} onClick={doPeek}>{d.peekPass}</button>
            )}
          </div>
        ) : (
          <div data-testid="waiting-decide">
            {panelTitle(d.decideWaiting(dispName(playerName(pub.turnId))))}
            {claimBubble}
            {panelHint(d.decideWaitSub)}
          </div>
        )
      )}
      {pub.stage === 'pass' && (
        iAmPasser ? (
          <div>
            <div className="flex items-center gap-3 [@media(max-height:700px)]:[zoom:0.85]">
              <span className="flex-none anim-pop" data-testid="transit-card">
                {knownKind && <CreatureCard kind={knownKind} size={52} label={creatureName(d, knownKind)} glow />}
              </span>
              <span className="min-w-0" data-testid="peeked-card" data-kind={knownKind ?? undefined}>
                <span className="block disp font-extrabold text-[11px] tracking-[0.14em]" style={{ color: GOLD }}>◎ {d.onlyYouSee}</span>
                {pub.current && <span className={`block font-bold text-sm ${TXT_MUTED} mt-0.5`}>{d.claimSays(dispName(pub.current.giverName), creatureName(d, pub.current.claim))}</span>}
              </span>
            </div>
            {!passTarget ? (
              <>
                <p className={`disp font-extrabold text-base text-center mt-2 ${TXT}`}>{d.passTitle}</p>
                {targetRow(
                  pub.players.filter(p => p.id !== joined.playerId)
                    .map(p => ({ p, seen: !(pub.unseenIds ?? []).includes(p.id) })),
                  setPassTarget, 'pass-target')}
              </>
            ) : (
              <>
                <button className="block mx-auto mt-2 push" onClick={() => setPassTarget(null)}>
                  <span className={`font-bold text-[13px] ${TXT_MUTED}`}>{d.offerClaimSub(dispName(playerName(passTarget)))}</span>
                </button>
                {claimGrid((kind) => doPassOn(passTarget, kind))}
              </>
            )}
          </div>
        ) : (
          <div data-testid="waiting-pass">
            {panelTitle(d.passWaiting(dispName(playerName(pub.turnId))))}
            {pub.current && panelHint(d.passWaitSub(
              pub.players.filter(p => pub.current!.seenBy.includes(p.id)).map(p => dispName(p.name)).join(', '),
              pub.players.filter(p => (pub.unseenIds ?? []).includes(p.id)).map(p => dispName(p.name)).join(', '),
            ))}
          </div>
        )
      )}
    </div>
  );

  /* ---------- reveal moment: card flips, verdict, who takes it (design) ---------- */
  const lastRound = pub && pub.rounds.length ? pub.rounds[pub.rounds.length - 1] : null;
  const revealMoment = revealKey && pub && phase === 'playing' && lastRound && (
    <div key={revealKey} className="fixed inset-0 z-40 bg-black/55 flex items-center justify-center p-4 pointer-events-none">
      <div className="anim-pop rounded-[24px] border-[3px] bg-[#1C2A15] px-5 py-4 text-center max-w-[340px] w-full shadow-[0_6px_0_#0A0D06]"
        style={{ borderColor: lastRound.correct ? GREEN : RED }}
        data-testid="reveal-moment" data-correct={lastRound.correct ? '1' : '0'}>
        <p className="disp font-extrabold tracking-[0.22em] text-sm" style={{ color: lastRound.correct ? GREEN : '#FF8A7A' }}>
          {lastRound.correct ? d.revealCorrect : d.revealWrong}
        </p>
        <div className="flex items-center justify-center gap-4 mt-3">
          <CreatureCard kind={lastRound.actualKind} size={76} label={creatureName(d, lastRound.actualKind)} glow={lastRound.correct} />
          <span className="w-14 h-14 rounded-full border-4 flex items-center justify-center flex-none"
            style={{ borderColor: lastRound.correct ? GREEN : RED, color: lastRound.correct ? GREEN : RED }} aria-hidden>
            {lastRound.correct
              ? <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5 9.5 18 20 6.5" /></svg>
              : <IcoCross size={26} />}
          </span>
        </div>
        <p className={`disp font-extrabold text-2xl leading-tight mt-3 ${TXT}`}>{d.revealWas(creatureName(d, lastRound.actualKind))}</p>
        <p className={`font-bold text-sm ${TXT_MUTED} mt-1`}>
          {d.revealJudgeLine(dispName(lastRound.judgeName), lastRound.guess, dispName(lastRound.giverName), lastRound.claim === lastRound.actualKind)}
        </p>
        <p className="disp font-extrabold text-base mt-1.5" style={{ color: GOLD }}>{d.revealTaker(dispName(lastRound.takerName))}</p>
      </div>
    </div>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #2A3A1E 0%, #141A10 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<CreatureArt kind="cockroach" size={26} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#16283F] border-2 border-[#F5B02E] rounded-[20px] px-4 py-2 flex items-center gap-3 shadow-[0_4px_0_#0A0D06]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#EFEAD8] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#0E1B2E] border-2 border-[#3E5A7A] text-[#EFEAD8] rounded-xl px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2.5 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} [@media(max-height:700px)]:py-0.5 bg-[#1C2A15] ${TXT}`}
                style={{ borderColor: mine ? '#7A8A5E' : '#3E5A2E' }}>
                <span className={`flex-none ${crowded ? 'w-8 h-8' : 'w-9 h-9'} rounded-full overflow-hidden bg-[#FFF3D6] flex items-center justify-center border-2 border-[#F5B02E]`}><PlayerAvatar avatarId={p.avatar} size={crowded ? 26 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 26 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-sm' : ''} ${p.connected ? '' : 'opacity-50'}`}>{dispName(p.name)}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[9px] bg-[#3E5A2E] text-[#D8E8B0] rounded-full px-1.5 py-px">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-7 h-7' : 'w-8 h-8'} rounded-lg bg-[#141A10] border-2 border-[#3E5A2E] text-[#EFEAD8] push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-7 h-7' : 'w-8 h-8'} rounded-lg bg-[#141A10] border-2 border-[#3E5A2E] text-[#EFEAD8] push flex items-center justify-center`} title={d.kick}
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
              <div className="bg-[#1A2412] border-[3px] border-[#3D4A2E] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#0A0D06]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #2A3A1E 0%, #1A2412 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#EFEAD8] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroCard d={d} big /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#20291A] border-2 border-[#3D4A2E] push flex items-center justify-center text-[#EFEAD8]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold leading-none text-xl sm:text-2xl ${TXT}`}>{d.lobby}</h2>
                  <p className={`font-bold text-[13px] ${TXT_MUTED} mt-0.5`}>{d.lobbyCount(pub.players.length)}</p>
                </div>
                <span className="flex-1" />
              </div>
              <div className="lg:hidden mt-2 md:col-span-2">{codeCard}</div>
              <div className="mt-2.5">
                <div className="flex items-center gap-2">
                  <span className={`disp font-extrabold tracking-wide text-sm ${TXT}`}>{d.playersCount(pub.players.length)} · {pub.players.length}/{MAX_PLAYERS}</span>
                  <span className="flex-1" />
                  {me?.isHost && bots.length < 5 && pub.players.length < MAX_PLAYERS && (
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-transparent border-2 border-[#F5B02E] text-[#F5B02E] rounded-full px-3 py-1.5 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
                  )}
                </div>
                <div className={`flex flex-col ${crowded ? 'gap-1 mt-1.5' : 'gap-1.5 mt-2'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
              </div>
              <div>
              <div className={`${PANEL} ${crowded ? 'p-2.5 mt-2' : 'p-3 mt-2.5'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-lg'} ${TXT}`}>{d.settingsTitle}</h3>
                <p className={`font-bold text-xs ${TXT_MUTED} mt-1`}>{d.turnTime}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="flex flex-1 gap-1.5">
                    {[30, 60, 90, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#141A10] text-[#141A10]' : 'bg-[#141A10] border-[#3D4A2E] text-[#B8C49A]'} disabled:opacity-60`}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}>
                        {v === 0 ? d.freeTime : d.secondsUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
              </div>
              {me?.isHost ? (
                <>
                  <button data-testid="start-game" className={`${BTN} btn-amber w-full mt-2.5 !py-3 [@media(max-height:700px)]:!py-2 text-lg`} disabled={!!startBlocked}
                    onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                  {startBlocked && <p className={`font-bold text-sm text-center mt-1.5 ${TXT_MUTED}`}>{startBlocked}</p>}
                </>
              ) : (
                <p className={`font-bold text-sm text-center mt-2.5 ${TXT_MUTED}`}>{d.waiting}</p>
              )}
              <p className={`font-bold text-[11px] leading-snug text-center ${TXT_MUTED} mt-1.5 [@media(max-height:700px)]:hidden`}>{d.startInfo}</p>
              </div>
            </div>
          </div>
          );
        })()}

        {phase === 'playing' && pub && (
          <div className="flex flex-col gap-1.5 md:grid md:grid-cols-[1fr_360px] lg:grid-cols-[1fr_400px] md:gap-x-4 lg:gap-x-6 md:items-start">
            <div className="flex flex-col gap-1.5 min-w-0 md:col-start-1 md:row-span-2" data-testid="focus-area" data-stage={pub.stage ?? ''}>
              {gameHeader}
              <div className="flex flex-col gap-1.5 [@media(max-height:700px)]:gap-1" data-testid="players-rows">
                {pub.players.map(p => playerRow(p))}
              </div>
            </div>
            <div className="md:col-start-2 md:row-start-1">{stagePanel}</div>
            <button data-testid="chat-open" className="md:hidden w-full h-9 [@media(max-height:700px)]:h-8 text-left bg-[#1C2A15] border-2 border-[#3E5A2E] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
              {lastChat ? (
                <>
                  <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {dispName(lastChat.fromName)}: </span>
                  <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, SK_REACTIONS)}</span>
                </>
              ) : (
                <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
              )}
              <span className="flex-1" />
              {unreadChat > 0 && <span className="flex-none bg-[#E4572E] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
            </button>
            <aside className="hidden md:flex flex-col min-h-0 md:col-start-2 md:row-start-2 md:h-[calc(100dvh-410px)] lg:h-[calc(100dvh-420px)]">
              <div className={`${PANEL} p-3 flex flex-col flex-1 min-h-0`}>
                <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={SK_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const loser = pub.players.find(p => p.id === pub.loserId);
          const loserFourKind = loser?.display.find(g => g.count >= 4)?.kind ?? null;
          const winners = pub.players.filter(p => p.id !== pub.loserId);
          const recap = pub.rounds.slice(-4);
          const recapHidden = pub.rounds.length - recap.length;
          return (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <button className="w-9 h-9 flex-none rounded-xl bg-[#1C2A15] border-2 border-[#3E5A2E] push flex items-center justify-center text-[#EFEAD8]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <div className="min-w-0">
                <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
                <p className={`font-bold text-xs ${TXT_MUTED} mt-0.5 [@media(max-height:700px)]:hidden`}>{d.roundNo(pub.rounds.length)}</p>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-5 lg:gap-8 md:items-start">
              <div>
                <div className="rounded-[24px] border-2 px-4 py-3 [@media(max-height:700px)]:py-2 text-center shadow-[0_5px_0_#0A0D06]"
                  style={{ borderColor: RED, background: 'linear-gradient(160deg,#5A2A1A,#1C2A15 78%)' }}
                  data-testid="results-loser">
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#FF8A7A]">{d.loserEyebrow}</p>
                  {loser && (
                    <span className="block w-16 h-16 [@media(max-height:700px)]:w-10 [@media(max-height:700px)]:h-10 mx-auto mt-2 rounded-full overflow-hidden bg-[#FFF3D6] border-[3px] border-[#E4572E] flex items-center justify-center">
                      {avatarNode(loser.id, 54)}
                    </span>
                  )}
                  <h2 className="disp font-extrabold text-3xl sm:text-4xl [@media(max-height:700px)]:text-2xl leading-none mt-2 [@media(max-height:700px)]:mt-1 text-[#EFEAD8]" data-testid="results-title" data-loser-id={loser?.id ?? ''}>
                    {d.loserIs(dispName(loser?.name ?? '?'))}
                  </h2>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-1.5`} data-testid="loser-reason">
                    {loserFourKind ? d.loserReason4(creatureName(d, loserFourKind)) : d.loserReasonEmpty}
                  </p>
                  {loserFourKind ? (
                    <div className="flex justify-center gap-1.5 mt-2.5" aria-hidden>
                      {[0, 1, 2, 3].map(i => <span key={i} className="[@media(max-height:700px)]:[zoom:0.62]"><CreatureCard kind={loserFourKind} size={52} /></span>)}
                    </div>
                  ) : (
                    <p className={`disp font-extrabold text-base mt-2 ${TXT}`}>{d.emptyHand}</p>
                  )}
                  {loser && loser.display.some(g => g.kind !== loserFourKind) && (
                    <div className="flex justify-center mt-2">{displayChips({ ...loser, display: loser.display.filter(g => g.kind !== loserFourKind) }, true, false)}</div>
                  )}
                </div>
                <div className="rounded-2xl border-2 border-[#34C77B] bg-[#14261A] px-3 py-2 [@media(max-height:700px)]:py-1 mt-2 text-center">
                  <p className="disp font-extrabold text-sm" style={{ color: GREEN }}>✓ {d.winnersAll}</p>
                  <div className="flex flex-wrap justify-center gap-1.5 mt-1.5 [@media(max-height:700px)]:hidden">
                    {winners.map(w => (
                      <span key={w.id} className="inline-flex items-center gap-1.5 rounded-full bg-[#141A10] border border-[#3E5A2E] px-2 py-0.5" data-testid="results-winner" data-player-id={w.id}>
                        <span className="w-5 h-5 rounded-full overflow-hidden bg-[#FFF3D6] flex items-center justify-center">{avatarNode(w.id, 17)}</span>
                        <span className={`disp font-extrabold text-xs ${TXT}`}>{dispName(w.name)}</span>
                      </span>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-3 [@media(max-height:700px)]:!py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#1C2A15] border-2 border-[#3E5A2E] text-[#EFEAD8] flex-1 !py-3 [@media(max-height:700px)]:!py-2`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                  </div>
                ) : (
                  <p className={`font-bold text-sm text-center mt-2 ${TXT_MUTED}`}>{d.waiting}</p>
                )}
              </div>
              <div className="mt-3 md:mt-0">
                <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                <div className="flex flex-col gap-1.5 mt-1.5">
                  {recapHidden > 0 && <p className={`font-bold text-xs ${TXT_FAINT} [@media(max-height:700px)]:hidden`}>{d.recapMore(recapHidden)}</p>}
                  {recap.map((r, i) => (
                    <div key={i} data-testid="recap-row" className={`flex items-center gap-2 rounded-2xl bg-[#1C2A15] border border-[#3E5A2E] px-3 py-2 [@media(max-height:700px)]:py-1.5 ${i === 0 && recap.length === 4 ? '[@media(max-height:700px)]:hidden' : ''}`}>
                      <span className="flex-1 min-w-0">
                        <span className={`block font-extrabold text-sm ${TXT} truncate`}>{dispName(r.giverName)} → {dispName(r.judgeName)}</span>
                        <span className={`block font-bold text-xs ${TXT_MUTED} truncate`}>
                          {d.recapClaim(creatureName(d, r.claim))} · {d.recapActual(creatureName(d, r.actualKind))} · {d.recapTaker(dispName(r.takerName))}
                        </span>
                      </span>
                      <span className="flex-none font-extrabold text-[13px] inline-flex items-center gap-1" style={{ color: r.correct ? GREEN : '#FF8A7A' }}>
                        {r.correct
                          ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12.5 9.5 18 20 6.5" /></svg>
                          : <IcoCross size={12} />}
                        {r.correct ? d.recapCorrect : d.recapWrong}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          );
        })()}
      </div>

      {revealMoment}
      {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
      {pub && (
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={SK_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
