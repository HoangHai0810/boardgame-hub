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
import { MIN_PLAYERS, MAX_PLAYERS, copiesOf } from '../../../../games/flip-7/logic';

const SESSION_KEY = 'ct_guest_session:flip-7';
const F7_REACTIONS = ['🔥', '😬', '🎉', '💥', '❄️', '🤞'];

/* ---------- Flip 7 theme: green felt, cream cards, rainbow numbers.
 *  One colour = one thing: gold = score/highlight, coral = hit/danger,
 *  mint = stay/safe, ice = frozen, red = busted. Every number value
 *  owns a colour so a line reads at a glance. */
const PAGE_BG = 'bg-[#0E3B2E]';
const PANEL = 'bg-[#14532D] border-[3px] border-[#1F6B45] rounded-[24px] shadow-[0_5px_0_#06231A]';
const TXT = 'text-[#FFF8E7]';
const TXT_MUTED = 'text-[#A7D7BC]';
const TXT_FAINT = 'text-[#6FA98A]';
const INP_DARK = 'bg-[#0E3B2E] border-[3px] border-[#1F6B45] rounded-2xl text-[#FFF8E7] placeholder:text-[#6FA98A] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const CORAL = '#FF6B4A';
const MINT = '#2EC4B6';
const ICE = '#7DD3FC';

/** One colour per number value, 0 (grey-lavender) through 12 (magenta). */
const NUM_COLORS = ['#8E8EA8', '#EC4899', '#EF4444', '#F2762E', '#F5A623', '#A3C614', '#34C77B',
  '#14B8A6', '#06B6D4', '#2E7CD6', '#6366F1', '#8B5CF6', '#D946EF'];

function IcoSnow({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden className={className}>
      <path d="M12 2v20M4 6l16 12M20 6L4 18M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3" />
    </svg>
  );
}
function IcoShieldHeart({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 3l7 2.5V11c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V5.5Z" fill="#34C77B" stroke="#0E3B2E" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12 16.5c-2.6-2-4-3.4-4-5a2.3 2.3 0 0 1 4-1.6 2.3 2.3 0 0 1 4 1.6c0 1.6-1.4 3-4 5Z" fill="#FFF8E7" />
    </svg>
  );
}
function IcoFlipThree({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M4 5l6 7-6 7M11 5l6 7-6 7M18 5l4 7-4 7" opacity="0.95" />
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
function IcoCheck({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M4 12.5l5 5L20 6.5" />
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
function IcoChevron({ dir, size = 18, className = '' }: { dir: 'l' | 'r' | 'u' | 'd'; size?: number; className?: string }) {
  const d = { l: 'M15 5 8 12l7 7', r: 'M9 5l7 7-7 7', u: 'M5 15 12 8l7 7', d: 'M5 9l7 7 7-7' }[dir];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d={d} />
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
function IcoCrown({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" fill={GOLD} stroke={GOLD} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
function IcoFlame({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2c1 4-3 5.5-3 9a3 3 0 0 0 6 0c0-1.5-1-2.5-1-4 3 1.6 5 4.4 5 7.5A7 7 0 0 1 5 14.5C5 8.5 10.5 6 12 2Z" fill="#F2762E" stroke="#B84A14" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 21a3.4 3.4 0 0 1-3.4-3.4c0-2 1.7-3 3.4-5 1.7 2 3.4 3 3.4 5A3.4 3.4 0 0 1 12 21Z" fill="#F5B02E" />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#14532D] border-2 text-[#F5B02E] ${urgent ? 'border-[#FF6B4A] !text-[#FF9D8A]' : 'border-[#1F6B45]'}`}><IcoClock size={15} /> {secs}s</span>;
}

function useShort() {
  const [short, setShort] = useState(() => typeof window !== 'undefined' && window.innerHeight <= 700);
  useEffect(() => {
    const onR = () => setShort(window.innerHeight <= 700);
    window.addEventListener('resize', onR);
    return () => window.removeEventListener('resize', onR);
  }, []);
  return short;
}

/* ---------- card art: original SVG. Number cards carry their value
 *  colour, a pattern band and the copy count in the deck (×12…×1) so
 *  bust risk reads off the card itself. */
function NumCard({ v, size = 48, dim = false, testId }: {
  v: number; size?: number; dim?: boolean; testId?: string;
}) {
  const h = Math.round(size * 1.38);
  const color = NUM_COLORS[v];
  const pattern = v % 3;
  return (
    <span
      className={`relative block rounded-[10px] overflow-hidden flex-none border-[3px] ${dim ? 'opacity-55 saturate-50' : ''}`}
      style={{ width: size, height: h, background: '#FFF8E7', borderColor: color, boxShadow: '0 3px 0 #06231A' }}
      data-testid={testId} data-card={`n${v}`}>
      <svg viewBox="0 0 100 138" className="w-full h-full" aria-hidden preserveAspectRatio="xMidYMid slice">
        <rect x="0" y="0" width="100" height="26" fill={color} />
        {pattern === 0 && [14, 38, 62, 86].map(cx => <circle key={cx} cx={cx} cy="13" r="5" fill="#FFF8E7" opacity="0.85" />)}
        {pattern === 1 && [8, 32, 56, 80].map(x => <path key={x} d={`M${x} 24 L${x + 12} 2 L${x + 20} 2 L${x + 8} 24Z`} fill="#FFF8E7" opacity="0.7" />)}
        {pattern === 2 && <path d="M0 18 Q12 6 25 18 T50 18 T75 18 T100 18" fill="none" stroke="#FFF8E7" strokeWidth="5" opacity="0.85" />}
        <text x="50" y="102" textAnchor="middle" fontSize={v >= 10 ? 56 : 64} fontWeight="800" fill={color} className="disp">{v}</text>
        <rect x="30" y="112" width="40" height="19" rx="9" fill={color} opacity="0.16" />
        <text x="50" y="126" textAnchor="middle" fontSize="15" fontWeight="800" fill={color} className="disp">×{copiesOf(v)}</text>
      </svg>
    </span>
  );
}

function ModCard({ label, size = 48, dim = false, testId }: {
  label: string; size?: number; dim?: boolean; testId?: string;
}) {
  const h = Math.round(size * 1.38);
  return (
    <span
      className={`relative block rounded-[10px] overflow-hidden flex-none border-[3px] border-[#B8860B] ${dim ? 'opacity-55 saturate-50' : ''}`}
      style={{ width: size, height: h, background: '#FFF3C4', boxShadow: '0 3px 0 #06231A' }}
      data-testid={testId} data-card={`m${label}`}>
      <svg viewBox="0 0 100 138" className="w-full h-full" aria-hidden preserveAspectRatio="xMidYMid slice">
        <rect x="0" y="0" width="100" height="26" fill={GOLD} />
        {[14, 38, 62, 86].map(cx => (
          <path key={cx} d={`M${cx} 5 l2.4 5.4 5.8.6 -4.3 3.9 1.2 5.7 -5.1-3 -5.1 3 1.2-5.7 -4.3-3.9 5.8-.6Z`} fill="#FFF8E7" />
        ))}
        <text x="50" y="100" textAnchor="middle" fontSize={label.length > 2 ? 44 : 54} fontWeight="800" fill="#B8860B" className="disp">{label}</text>
      </svg>
    </span>
  );
}

function ActionCard({ kind, size = 48, dim = false, testId }: {
  kind: 'freeze' | 'flipThree' | 'secondChance'; size?: number; dim?: boolean; testId?: string;
}) {
  const h = Math.round(size * 1.38);
  const conf = {
    freeze: { bg: '#E0F2FE', border: '#0284C7', label: 'FREEZE' },
    flipThree: { bg: '#EDE9FE', border: '#7C3AED', label: 'FLIP 3' },
    secondChance: { bg: '#DCFCE7', border: '#16A34A', label: '2ND' },
  }[kind];
  return (
    <span
      className={`relative flex flex-col items-center justify-center rounded-[10px] overflow-hidden flex-none border-[3px] ${dim ? 'opacity-55 saturate-50' : ''}`}
      style={{ width: size, height: h, background: conf.bg, borderColor: conf.border, boxShadow: '0 3px 0 #06231A', color: conf.border }}
      data-testid={testId} data-card={`a-${kind}`}>
      {kind === 'freeze' && <IcoSnow size={Math.round(size * 0.52)} />}
      {kind === 'flipThree' && <IcoFlipThree size={Math.round(size * 0.56)} />}
      {kind === 'secondChance' && <IcoShieldHeart size={Math.round(size * 0.56)} />}
      {size >= 34 && <span className="disp font-extrabold leading-none mt-0.5" style={{ fontSize: Math.max(9, size * 0.19) }}>{conf.label}</span>}
    </span>
  );
}

/** Any card by code: n12 / m+4 / mx2 / aFreeze … */
function AnyCard({ code, size = 48, dim = false, testId }: {
  code: string; size?: number; dim?: boolean; testId?: string;
}) {
  if (code.startsWith('n')) return <NumCard v={Number(code.slice(1))} size={size} dim={dim} testId={testId} />;
  if (code.startsWith('m')) return <ModCard label={code === 'mx2' ? 'x2' : `+${code.slice(1)}`} size={size} dim={dim} testId={testId} />;
  const kind = code === 'aFreeze' ? 'freeze' : code === 'aFlipThree' ? 'flipThree' : 'secondChance';
  return <ActionCard kind={kind} size={size} dim={dim} testId={testId} />;
}

function CardBack({ size = 44, testId }: { size?: number; testId?: string }) {
  const h = Math.round(size * 1.38);
  return (
    <span
      className="relative block rounded-[10px] overflow-hidden flex-none border-[3px] border-[#06231A]"
      style={{ width: size, height: h, boxShadow: '0 3px 0 #06231A', background: '#14532D' }}
      data-testid={testId}>
      <svg viewBox="0 0 100 138" className="w-full h-full" aria-hidden preserveAspectRatio="xMidYMid slice">
        <rect width="100" height="138" fill="#14532D" />
        {NUM_COLORS.slice(1, 9).map((c, i) => (
          <circle key={i} cx={18 + (i % 4) * 22} cy={22 + Math.floor(i / 4) * 92} r="6" fill={c} opacity="0.8" />
        ))}
        <circle cx="50" cy="69" r="26" fill="#FFF8E7" stroke="#06231A" strokeWidth="3" />
        <text x="50" y="82" textAnchor="middle" fontSize="34" fontWeight="800" fill="#14532D" className="disp">7</text>
      </svg>
    </span>
  );
}

/** A player's line: modifiers + Second Chance above the number row,
 *  overlapping so seven numbers fit a phone panel. */
function LineCards({ p, size = 30, emptyText }: {
  p: Pub['players'][number]; size?: number; emptyText?: string;
}) {
  const dim = p.status === 'busted';
  if (p.numbers.length === 0 && p.modifiers.length === 0 && !p.secondChance) {
    return <span className={`font-bold text-[11px] ${TXT_FAINT}`}>{emptyText ?? '—'}</span>;
  }
  const overlap = -Math.round(size * 0.42);
  return (
    <span className="inline-flex items-end" data-testid="line-cards">
      {p.numbers.map((v, i) => (
        <span key={`n${v}`} style={{ marginLeft: i === 0 ? 0 : overlap, zIndex: i }}>
          <NumCard v={v} size={size} dim={dim} testId="line-card" />
        </span>
      ))}
      {p.modifiers.map((m, i) => (
        <span key={`m${m}`} style={{ marginLeft: p.numbers.length === 0 && i === 0 ? 0 : overlap, zIndex: 10 + i }}>
          <ModCard label={m} size={size} dim={dim} testId="line-card" />
        </span>
      ))}
      {p.secondChance && (
        <span style={{ marginLeft: overlap, zIndex: 20 }}>
          <ActionCard kind="secondChance" size={size} dim={dim} testId="line-card" />
        </span>
      )}
    </span>
  );
}

function StatusBadge({ status, d }: { status: string; d: any }) {
  if (status === 'stayed') return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#2EC4B6] text-[#06231A] disp font-extrabold text-[10px] px-1.5 py-0.5" data-testid="status-badge" data-status={status}>
      <IcoCheck size={11} /> {d.statusStayed}
    </span>
  );
  if (status === 'frozen') return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#7DD3FC] text-[#082F49] disp font-extrabold text-[10px] px-1.5 py-0.5" data-testid="status-badge" data-status={status}>
      <IcoSnow size={11} /> {d.statusFrozen}
    </span>
  );
  if (status === 'busted') return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EF4444] text-white disp font-extrabold text-[10px] px-1.5 py-0.5" data-testid="status-badge" data-status={status}>
      <IcoCross size={10} /> {d.statusBusted}
    </span>
  );
  return null;
}

function HeroCard({ d, compact = false }: { d: any; compact?: boolean }) {
  const s = compact ? 42 : 54;
  return (
    <div className="w-full max-w-[380px] lg:max-w-[460px] mx-auto" aria-hidden>
      <div className={`flex items-end justify-center ${compact ? 'py-1' : 'py-2'}`}>
        {[0, 3, 5, 7, 9, 11, 12].map((v, i) => (
          <span key={v} className="anim-bob" style={{ animationDelay: `${i * 0.13}s`, transform: `rotate(${(i - 3) * 4}deg)`, marginLeft: i === 0 ? 0 : -10, zIndex: i }}>
            <NumCard v={v} size={i === 3 ? s + 14 : s} />
          </span>
        ))}
        <span className="anim-bob" style={{ animationDelay: '0.9s', transform: 'rotate(14deg)', marginLeft: -6, zIndex: 8 }}>
          <ActionCard kind="freeze" size={s} />
        </span>
      </div>
      <div className="flex justify-center items-center gap-2 mt-2">
        <span className={`inline-flex items-center gap-1.5 rounded-2xl border-[3px] border-[#06231A] bg-[#FF6B4A] text-white disp font-extrabold shadow-[0_3px_0_#06231A] ${compact ? 'px-3 py-1 text-base' : 'px-4 py-2 text-xl'}`}>
          <IcoFlame size={18} /> {d.hitBtn}
        </span>
        <span className={`inline-flex items-center gap-1.5 rounded-2xl border-[3px] border-[#06231A] bg-[#2EC4B6] text-[#06231A] disp font-extrabold shadow-[0_3px_0_#06231A] ${compact ? 'px-3 py-1 text-base' : 'px-4 py-2 text-xl'}`}>
          <IcoCheck size={18} /> {d.stayBtn(28)}
        </span>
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
          <button className="flex-none w-10 h-10 rounded-full bg-[#0E3B2E] border-2 border-[#1F6B45] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          <div className="flex items-end justify-center gap-1.5" aria-hidden>
            {[2, 5, 7, 9, 12].map(v => <NumCard key={v} v={v} size={44} />)}
            <ActionCard kind="freeze" size={44} />
            <ActionCard kind="flipThree" size={44} />
            <ActionCard kind="secondChance" size={44} />
          </div>
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#06231A] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFF8E7]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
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

export default function Flip7App() {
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
      }, 'flip-7');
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

  const prevSeq = useRef(0);
  useEffect(() => {
    if (!pub) return;
    if (prevSeq.current && pub.seq !== prevSeq.current && pub.lastEvent) {
      const k = pub.lastEvent.kind;
      if (pub.phase === 'results' || k === 'flip7') sfx('win', muted);
      else if (k === 'bust') sfx('elim', muted);
      else if (k === 'saved' || k === 'secondChance') sfx('chime-up', muted, 3);
      else if (k === 'modifier') sfx('coin', muted);
      else if (k === 'freeze') sfx('pop', muted);
      else if (k === 'flipThree' || k === 'held') sfx('draw', muted);
      else if (k === 'stay') sfx('tick', muted);
      else sfx('flip', muted);
    }
    prevSeq.current = pub.seq;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.seq, pub?.phase]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'flip-7', getNet().getBrokerUrl?.());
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
  const avatarNode = (id: string, size: number) => {
    const pl = pub?.players.find(x => x.id === id);
    return <PlayerAvatar avatarId={pl?.avatar} size={size} fallback={<MouseAvatar seed={id} size={size} state="awake" />} />;
  };
  const isMyTurn = !!pub && pub.phase === 'playing' && pub.turnId === joined?.playerId;
  const mustChoose = !!priv?.mustChoose;
  const opponents = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const eligible = new Set(pub?.pending?.eligibleIds ?? []);

  const eventText = (e: Pub['lastEvent']): string => {
    if (!e) return '';
    const card = e.card ?? '';
    switch (e.kind) {
      case 'number': return d.evNumber(e.playerName, Number(card.slice(1)));
      case 'modifier': return d.evModifier(e.playerName, card === 'mx2' ? 'x2' : `+${card.slice(1)}`);
      case 'secondChance': return d.evSecondChance(e.playerName);
      case 'secondChancePass': return d.evSecondChancePass(e.playerName, e.targetName ?? '');
      case 'secondChanceLost': return d.evSecondChanceLost(e.playerName);
      case 'freeze': return d.evFreeze(e.playerName, e.targetName ?? '');
      case 'flipThree': return d.evFlipThree(e.playerName, e.targetName ?? '');
      case 'held': return d.evHeld(e.playerName,
        card === 'aFreeze' ? d.actFreeze : card === 'aFlipThree' ? d.actFlipThree : d.actSecondChance);
      case 'bust': return d.evBust(e.playerName, Number(card.slice(1)));
      case 'saved': return d.evSaved(e.playerName, Number(card.slice(1)));
      case 'stay': return d.evStay(e.playerName);
      case 'flip7': return d.evFlip7(e.playerName);
      default: return '';
    }
  };

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#14532D] border-2 border-[#1F6B45] text-[#FFF8E7] lg:bg-[#FFFBef] lg:border-[#0E3B2E] lg:text-[#0E3B2E] lg:shadow-[0_2px_0_#0E3B2E]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF8E7] text-sm bg-[#14532D] border-2 border-[#1F6B45] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#14532D] border-2 border-[#1F6B45] text-[#FFF8E7] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFF8E7] text-sm bg-[#14532D] border-2 border-[#1F6B45] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#1F6B45] lg:border-[#0E3B2E]' : 'border-[#1F6B45]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#06231A]' : invite ? 'bg-[#14532D] text-[#A7D7BC] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#14532D] text-[#A7D7BC]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#06231A]' : invite ? 'bg-[#14532D] text-[#A7D7BC] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#14532D] text-[#A7D7BC]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#0E3B2E]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="#0E3B2E"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #1B6B45 0%, #0E3B2E 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF8E7] font-extrabold text-5xl sm:text-6xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                {!short && <p className="text-[#A7D7BC] font-bold mt-2 leading-snug">{d.subtitle}</p>}
              </div>
              <HeroCard d={d} compact={short} />
            </div>
            <div className={`px-4 ${short ? 'pt-1 pb-2' : 'pt-3 pb-5'} lg:mt-0`}>
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF8E7] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#A7D7BC] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#A7D7BC]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#1F6B45]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#1F6B45]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#FF6B4A] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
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
  const crowdedTable = (pub?.players.length ?? 0) >= 6;

  const headerText = (() => {
    if (!pub) return '';
    if (pub.dealing) return d.dealingNow;
    if (pub.forced) {
      const fp = pub.players.find(p => p.id === pub.forced?.playerId);
      return d.forcedNow(fp?.name ?? '', pub.forced.remaining);
    }
    if (pub.pending) return mustChoose
      ? (pub.pending.action === 'freeze' ? d.chooseFreeze
        : pub.pending.action === 'flipThree' ? d.chooseFlipThree : d.chooseSecondChance)
      : d.choosingTurn(pub.pending.chooserName);
    return isMyTurn ? d.yourTurn : d.waitingTurn(pub.turnName ?? '');
  })();

  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#14532D] border-2 border-[#1F6B45] push flex items-center justify-center text-[#FFF8E7]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT} truncate`} data-testid="turn-header">{headerText}</h2>
        {!short && <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>
          {d.roundOf(pub.round)} · {d.deckLeft(pub.deckCount)}
        </p>}
      </div>
      <span className="flex-1" />
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- opponent panels (tappable while I choose a target) ---------- */
  const opponentPanel = (p: Pub['players'][number], wide = false) => {
    const isTurn = pub?.turnId === p.id && phase === 'playing';
    const canPick = mustChoose && eligible.has(p.id);
    const border = canPick ? GOLD : isTurn ? GOLD : p.status === 'frozen' ? ICE : '#1F6B45';
    const avatar = (
      <span className="relative flex-none mr-1.5">
        <span className="block w-7 h-7 rounded-full overflow-hidden bg-[#14532D] flex items-center justify-center">
          <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, 26)}</span>
        </span>
        {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        {isTurn && !mustChoose && <span className="absolute -bottom-1 -left-1.5 z-10"><TurnDot state="turn" size={18} /></span>}
        {p.status === 'stayed' && <span className="absolute -bottom-1 -left-1.5 z-10 w-[18px] h-[18px] rounded-full bg-[#2EC4B6] text-[#06231A] flex items-center justify-center anim-pop"><IcoCheck size={12} /></span>}
      </span>
    );
    const inner = (
      <>
        <div className="flex items-center gap-1">
          {avatar}
          <span className="flex-1 min-w-0">
            <span className="block font-extrabold text-[12px] leading-tight truncate">{p.name}</span>
            <span className={`block font-bold text-[10px] leading-tight ${TXT_FAINT}`}>
              {d.lineTag(p.lineScore)} · {d.totalTag(p.total)}{p.isBot ? ` · ${d.botTag}` : ''}{!p.connected ? ` · ${d.offline}` : ''}
            </span>
          </span>
          {pub?.dealerId === p.id && <span className="flex-none disp font-extrabold text-[9px] bg-[#0E3B2E] border border-[#F5B02E] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.dealerTag}</span>}
          {p.isHost && <IcoCrown size={13} />}
        </div>
        <div className={`mt-0.5 flex items-end justify-between gap-1 ${wide ? (opponents.length > 5 ? 'min-h-[38px]' : 'min-h-[46px]') : 'min-h-[34px]'}`}>
          <LineCards p={p} size={wide ? (opponents.length > 5 ? 27 : 32) : 24} emptyText={d.noCardsYet} />
          <StatusBadge status={p.status} d={d} />
        </div>
      </>
    );
    const cls = `${wide ? 'w-full' : ''} rounded-2xl border-2 px-2 py-1 bg-[#0E3B2E] ${TXT} text-left ${isTurn && !mustChoose ? 'anim-turn-glow' : ''} ${p.status === 'busted' ? 'opacity-75' : ''}`;
    if (canPick) {
      return (
        <button key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={isTurn ? 'turn' : 'idle'} data-status={p.status}
          className={cls} style={{ borderColor: border }}
          onClick={() => getNet().nightAction('chooseTarget', p.id)}>
          {inner}
        </button>
      );
    }
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={isTurn ? 'turn' : 'idle'} data-status={p.status}
        className={cls} style={{ borderColor: border }}>
        {inner}
      </div>
    );
  };

  /* ---------- centre stage: deck + last flip + event ---------- */
  const lastCard = pub?.lastEvent?.card ?? null;
  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'}`} data-testid="stage" data-deck={pub.deckCount} data-last-card={lastCard ?? ''}>
      <div className="flex items-center justify-center gap-3">
        <span className="flex flex-col items-center gap-0.5">
          <CardBack size={short ? 36 : 44} testId="deck-back" />
          <span className={`font-bold text-[11px] ${TXT_FAINT}`} data-testid="deck-count">{d.deckLeft(pub.deckCount)}</span>
        </span>
        {lastCard ? (
          <span key={pub.seq} className="anim-card-flip">
            <AnyCard code={lastCard} size={short ? 52 : 64} testId="last-card" />
          </span>
        ) : (
          <span className={`font-bold text-sm ${TXT_MUTED}`}>{d.dealingNow}</span>
        )}
        <span className="flex-1 min-w-0">
          {pub.lastEvent && (
            <span key={pub.seq} className="anim-pop block disp font-extrabold text-base sm:text-lg leading-tight" style={{ color: pub.lastEvent.kind === 'bust' ? '#FF9D8A' : pub.lastEvent.kind === 'flip7' ? GOLD : '#FFF8E7' }} data-testid="last-event-banner">
              {eventText(pub.lastEvent)}
            </span>
          )}
          <span className={`block font-bold text-xs ${TXT_FAINT} mt-0.5`}>
            {d.roundOf(pub.round)} · {d.goalLine(pub.config.target)}
          </span>
        </span>
      </div>
    </div>
  );

  /* ---------- my decision: Hit / Stay, or target buttons ---------- */
  const actionPanel = pub && phase === 'playing' && (
    mustChoose ? (
      <div className="grid grid-cols-4 gap-1.5" data-testid="target-panel">
        {pub.players.filter(p => eligible.has(p.id)).map(p => (
          <button key={p.id} data-testid="target-btn" data-target-id={p.id}
            className={`${BTN} !py-2 !px-1 text-[13px] bg-[#F5B02E] text-[#06231A] border-[3px] border-[#06231A] anim-turn-glow truncate`}
            onClick={() => getNet().nightAction('chooseTarget', p.id)}>
            {p.id === joined.playerId ? `${p.name} (${d.you})` : p.name}
          </button>
        ))}
      </div>
    ) : (
      <div className="flex gap-2" data-testid="action-panel">
        <button data-testid="hit-btn" disabled={!priv?.canHit}
          className={`${BTN} flex-1 !py-3 !px-2 whitespace-nowrap text-lg bg-[#FF6B4A] text-white border-[3px] border-[#06231A] inline-flex items-center justify-center gap-2 ${priv?.canHit ? 'anim-turn-glow' : ''}`}
          onClick={() => getNet().nightAction('hit')}>
          <IcoFlame size={22} /> {d.hitBtn}
        </button>
        <button data-testid="stay-btn" disabled={!priv?.canStay}
          className={`${BTN} flex-1 !py-3 !px-2 whitespace-nowrap text-lg bg-[#2EC4B6] text-[#06231A] border-[3px] border-[#06231A] inline-flex items-center justify-center gap-2 ${priv?.canStay ? 'anim-turn-glow' : ''}`}
          onClick={() => getNet().nightAction('stay')}>
          <IcoCheck size={20} /> {d.stayBtn(me?.lineScore ?? 0)}
        </button>
      </div>
    )
  );

  /* ---------- my line ---------- */
  const myPanel = pub && phase === 'playing' && me && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'} ${mustChoose && eligible.has(me.id) ? 'anim-turn-glow' : ''}`}
      data-testid="my-panel" data-status={me.status}
      onClick={mustChoose && eligible.has(me.id) ? () => getNet().nightAction('chooseTarget', me.id) : undefined}
      role={mustChoose && eligible.has(me.id) ? 'button' : undefined}>
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.yourCards}</span>
        <StatusBadge status={me.status} d={d} />
        <span className="flex-1" />
        <span className="disp font-extrabold text-xl" style={{ color: GOLD }} data-testid="my-score" data-score={me.lineScore}>
          <RollingNumber value={me.lineScore} />
        </span>
        <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.totalTag(me.total)}/{pub.config.target}</span>
      </div>
      <div className="flex justify-center mt-1 items-end" data-testid="my-cards" style={{ minHeight: short ? 54 : 66 }}>
        <LineCards p={me} size={short ? 38 : 46} emptyText={d.noCardsYet} />
      </div>
      {isMyTurn && !mustChoose && priv && !priv.canStay && priv.canHit && (
        <p className="text-center font-extrabold text-sm mt-0.5 text-[#FF9D8A]" data-testid="stay-locked-note">{d.stayLocked}</p>
      )}
      <div className="h-1.5 rounded-full bg-[#0E3B2E] mt-1.5 overflow-hidden" aria-hidden>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (me.total / pub.config.target) * 100)}%`, background: GOLD }} />
      </div>
    </div>
  );

  const chatButton = pub && phase === 'playing' && (
    <button data-testid="chat-open" className="w-full h-8 text-left bg-[#14532D] border-2 border-[#1F6B45] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      {lastChat ? (
        <>
          <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
          <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, F7_REACTIONS)}</span>
        </>
      ) : (
        <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
      )}
      <span className="flex-1" />
      {unreadChat > 0 && <span className="flex-none bg-[#FF6B4A] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  const scoreRows = (sorted: Pub['players']) => sorted.map(p => (
    <div key={p.id} data-testid="results-player" data-player-id={p.id} data-points={p.total} data-status={p.status}
      className={`flex items-center gap-2 rounded-xl bg-[#0E3B2E] border px-2.5 ${short ? 'py-0.5' : 'py-1'} ${pub && pub.winnerIds.includes(p.id) ? 'border-[#F5B02E]' : 'border-[#1F6B45]'}`}>
      <span className="flex-none">{avatarNode(p.id, 22)}</span>
      <span className={`font-bold text-sm ${TXT} flex-1 min-w-0`}>
        <span className="block truncate">{p.name}{pub && pub.winnerIds.includes(p.id) ? ' · 👑' : ''}{pub?.flip7By === p.id ? ' · FLIP 7' : ''}</span>
        <span className={`block font-bold text-[11px] leading-tight ${TXT_FAINT}`}>
          {d.roundScoreTag(p.lastRoundScore)}
          {p.roundScores.length > 1 ? ` · ${p.roundScores.join(' + ')}` : ''}
        </span>
      </span>
      <LineCards p={p} size={22} emptyText="—" />
      <span className="disp font-extrabold text-lg flex-none" style={{ color: GOLD }}>{p.total}</span>
    </div>
  ));

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #1B6B45 0%, #0E3B2E 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<span className="disp font-extrabold text-xl" style={{ color: GOLD }}>7</span>} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#14532D] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#06231A]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFF8E7] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#0E3B2E] border-2 border-[#1F6B45] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#0E3B2E] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#0E3B2E] border border-[#1F6B45] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#0E3B2E] border-2 border-[#1F6B45] text-red-400 push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#0E3B2E] border-2 border-[#1F6B45] text-red-400 push flex items-center justify-center`} title={d.kick}
                    onClick={e => { e.stopPropagation(); getNet().kick(p.id); }}>
                    <IcoCross size={13} />
                  </span>
                )}
              </div>
            );
          };
          const setCfg = (config: any) => {
            const n = Date.now(); if (n - toggleGuard.current < 400) return; toggleGuard.current = n;
            getNet().nightAction('setConfig', undefined, { config });
          };
          const segBtn = (active: boolean) =>
            `flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push inline-flex items-center justify-center gap-1 ${active ? 'bg-[#F5B02E] border-[#06231A] text-[#06231A]' : 'bg-[#0E3B2E] border-[#1F6B45] text-[#A7D7BC]'} disabled:opacity-60`;
          return (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[520px]">
              <div className="bg-[#0F4630] border-[3px] border-[#1F6B45] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#06231A]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #1B6B45 0%, #0F4630 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#FFF8E7] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroCard d={d} /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#14532D] border-2 border-[#1F6B45] push flex items-center justify-center text-[#FFF8E7]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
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
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#0E3B2E] border-2 border-[#1F6B45] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
                  )}
                </div>
                <div className={`${crowded ? 'grid grid-cols-2 gap-1 mt-1 lg:flex lg:flex-col lg:gap-1' : 'flex flex-col gap-1.5 mt-1.5'}`}>
                  {pub.players.map(p => lobbyRow(p))}
                </div>
                <p className={`font-bold text-xs ${TXT_FAINT} ${crowded ? 'mt-1.5' : 'mt-2'}`}>{d.soloHint}</p>
              </div>
              <div className={`${PANEL} ${crowded ? 'p-2 mt-1.5' : 'p-2.5 mt-2'}`}>
                <h3 className={`disp font-extrabold ${crowded ? 'text-base' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.targetLabel}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[100, 200, 300].map(v => (
                      <button key={v} data-testid={`target-${v}`} aria-pressed={pub.config.target === v}
                        disabled={!me?.isHost} className={segBtn(pub.config.target === v)}
                        onClick={() => setCfg({ target: v })}>
                        {d.targetUnit(v)}
                      </button>
                    ))}
                  </span>
                </div>
                <p className={`font-bold text-xs ${TXT_FAINT} mt-1`}>{d.targetHint}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.turnTime}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[15, 30, 60, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost} className={segBtn(pub.config.turnSeconds === v)}
                        onClick={() => setCfg({ turnSeconds: v })}>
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
          <div className="flex flex-col gap-1 lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-6 lg:items-start" data-testid="focus-area" data-phase={phase}>
            <div className={`flex flex-col min-w-0 ${short ? 'gap-0.5' : 'gap-1'}`}>
              {gameHeader}
              <div className={`lg:hidden grid ${crowdedTable ? 'grid-cols-2' : 'grid-cols-2'} gap-1`} data-testid="opponents-strip">
                {opponents.map(p => opponentPanel(p))}
              </div>
              {stagePanel}
              {actionPanel}
              {myPanel}
              {!short && !crowdedTable && <div className="lg:hidden">{chatButton}</div>}
            </div>
            <aside className="hidden lg:flex flex-col gap-2 min-h-0 lg:h-[calc(100dvh-104px)]">
              <div className={`${PANEL} p-3 flex-1 min-h-0 overflow-y-auto`}>
                <div className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle}</div>
                <div className="flex flex-col gap-1.5 mt-2">
                  {opponents.map(p => opponentPanel(p, true))}
                </div>
              </div>
              <div className={`${PANEL} p-3 flex flex-col flex-none h-[210px]`}>
                <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={F7_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {(phase === 'roundEnd' || phase === 'results') && pub && (() => {
          const isFinal = phase === 'results';
          const winners = pub.players.filter(p => pub.winnerIds.includes(p.id));
          const sorted = [...pub.players].sort((a, b) => b.total - a.total);
          const leader = sorted[0];
          const flip7Player = pub.players.find(p => p.id === pub.flip7By);
          return (
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <button className="w-9 h-9 flex-none rounded-2xl bg-[#14532D] border-2 border-[#1F6B45] push flex items-center justify-center text-[#FFF8E7]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl whitespace-nowrap ${TXT}`}>{isFinal ? d.results : d.roundEndTitle(pub.round)}</h2>
              <span className={`font-bold text-sm truncate ${TXT_MUTED}`}>{d.roundOf(pub.round)} · {d.goalLine(pub.config.target)}</span>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-8 lg:items-start">
              <div>
                <div className={`rounded-[24px] border-[3px] px-4 ${short ? 'py-1' : 'py-2'} text-center shadow-[0_5px_0_#06231A]`}
                  style={{ borderColor: GOLD, background: 'linear-gradient(160deg,#F5B02E33,#14532D 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{isFinal ? d.results.toUpperCase() : d.roundEndTitle(pub.round).toUpperCase()}</p>
                  <h2 className="disp font-extrabold text-2xl sm:text-3xl leading-none mt-2 text-[#FFF8E7]" data-testid="results-title">
                    <IcoTrophy size={30} className="inline-block mr-2" />
                    {isFinal
                      ? (winners.length > 1 ? d.winnersAre(winners.map(w => w.name).join(' · ')) : d.winnerIs(winners[0]?.name ?? '?'))
                      : d.winnerIs(leader?.name ?? '?')}
                  </h2>
                  {flip7Player && (
                    <p className="disp font-extrabold text-base mt-1.5" style={{ color: GOLD }} data-testid="flip7-note">
                      {d.evFlip7(flip7Player.name)}
                    </p>
                  )}
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-2 hidden lg:block`}>{d.resultsSub}</p>
                  <p className={short ? 'disp font-extrabold text-2xl leading-tight mt-1' : 'disp font-extrabold text-3xl leading-tight mt-2'} style={{ color: GOLD }} data-testid="results-score" data-score={(isFinal ? winners[0]?.total : leader?.total) ?? 0}>
                    <RollingNumber value={(isFinal ? winners[0]?.total : leader?.total) ?? 0} /> <span className="text-lg">{d.finalScore(0).replace(/^0\s*/, '')}</span>
                  </p>
                </div>
                <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'} mt-2`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle.toUpperCase()}</h3>
                  <div className="mt-1.5 flex flex-col gap-1">{scoreRows(sorted)}</div>
                </div>
              </div>
              <div>
                {me?.isHost ? (
                  isFinal ? (
                    <div className="flex flex-row gap-2 mt-2 lg:mt-0">
                      <button className={`${BTN} btn-amber flex-1 !py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                      <button className={`${BTN} bg-[#14532D] border-2 border-[#1F6B45] text-[#FFF8E7] flex-1 !py-2`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                    </div>
                  ) : (
                    <button data-testid="next-round" className={`${BTN} btn-amber w-full mt-2 lg:mt-0 !py-2.5`} onClick={() => getNet().nightAction('nextRound')}>{d.nextRoundBtn}</button>
                  )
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
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={F7_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
