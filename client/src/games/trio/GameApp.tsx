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
import { MIN_PLAYERS, MAX_PLAYERS, connectedFor } from '../../../../games/trio/logic';

const SESSION_KEY = 'ct_guest_session:trio';
const TRIO_REACTIONS = ['🎉', '🤔', '👀', '🔥', '🥑', '😱'];

/* ---------- Trio theme: fiesta night. One colour = one thing:
 *  gold = highlights & the 7s, magenta = action, teal = the middle,
 *  cream = cards, red = mismatch. */
const PAGE_BG = 'bg-[#241031]';
const PANEL = 'bg-[#33184A] border-[3px] border-[#5B2A72] rounded-[24px] shadow-[0_5px_0_#12061C]';
const TXT = 'text-[#FFF6E0]';
const TXT_MUTED = 'text-[#D8BCE8]';
const TXT_FAINT = 'text-[#A87FC0]';
const INP_DARK = 'bg-[#241031] border-[3px] border-[#5B2A72] rounded-2xl text-[#FFF6E0] placeholder:text-[#A87FC0] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';
const GOLD = '#F5B02E';
const MAGENTA = '#E93D82';
const TEAL = '#2EC4B6';
const RED = '#E4572E';
const GREEN = '#34C77B';

function IcoTrio({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <rect x="2" y="7" width="8" height="12" rx="2" fill={TEAL} transform="rotate(-10 6 13)" />
      <rect x="8" y="5" width="8" height="12" rx="2" fill={GOLD} />
      <rect x="14" y="7" width="8" height="12" rx="2" fill={MAGENTA} transform="rotate(10 18 13)" />
      <text x="12" y="14.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#241031" className="disp">7</text>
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
function IcoFlame({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2c1 4-3 5.5-3 9a3.5 3.5 0 0 0 7 0c0-1.5-.8-2.6-1.6-3.8C16.6 8.6 19 10.6 19 14a7 7 0 0 1-14 0c0-5 5-7 7-12Z" fill="#E4572E" />
      <path d="M12 21a3.4 3.4 0 0 1-3.4-3.4c0-2.2 1.8-3.4 3.4-5.6 1.6 2.2 3.4 3.4 3.4 5.6A3.4 3.4 0 0 1 12 21Z" fill={GOLD} />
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
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#33184A] border-2 text-[#F5B02E] ${urgent ? 'border-[#E4572E] !text-[#FF8A7A]' : 'border-[#5B2A72]'}`}><IcoClock size={15} /> {secs}s</span>;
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

/* ---------- card art ----------
 * Original fiesta-food cast, one character per number. 7 is the golden
 * avocado (instant win). Connected numbers (Spicy) sit in the bottom
 * corners, as printed on the real cards. */
const CARD_BG = [
  '#D9F2C2', '#FFE0D6', '#FFF3C4', '#FFE3E3', '#FFF0B8', '#FFE0E6',
  '#FFF3C4', '#F2E8D8', '#FFE8D6', '#EADCF5', '#FFE8CC', '#E4D8F5',
];

function CardMotif({ v }: { v: number }) {
  const eyes = (x1: number, x2: number, y: number) => (<>
    <circle cx={x1} cy={y} r="2.6" fill="#241031" /><circle cx={x2} cy={y} r="2.6" fill="#241031" />
    <path d={`M${(x1 + x2) / 2 - 4} ${y + 6} q4 3.5 8 0`} stroke="#241031" strokeWidth="2" fill="none" strokeLinecap="round" />
  </>);
  switch (v) {
    case 1: return (<> {/* lime */}
      <circle cx="50" cy="52" r="30" fill="#7FBF3F" stroke="#4E7A1F" strokeWidth="3" />
      <circle cx="50" cy="52" r="23" fill="#D9F2C2" />
      {[0, 60, 120, 180, 240, 300].map(a => (
        <line key={a} x1="50" y1="52" x2={50 + 22 * Math.cos(a * Math.PI / 180)} y2={52 + 22 * Math.sin(a * Math.PI / 180)} stroke="#7FBF3F" strokeWidth="3" />
      ))}
      <path d="M50 22 q4-10 14-10 q-2 10-14 10Z" fill="#4E9B47" />
      {eyes(43, 57, 50)}
    </>);
    case 2: return (<> {/* tomato */}
      <circle cx="50" cy="56" r="29" fill="#E63946" stroke="#9E1B25" strokeWidth="3" />
      <path d="M50 28 l4 8 10-4-6 8 9 3-10 3 3 9-10-6-10 6 3-9-10-3 9-3-6-8 10 4Z" fill="#2E9E5B" />
      <ellipse cx="38" cy="46" rx="8" ry="5" fill="#FF8A7A" opacity="0.8" transform="rotate(-24 38 46)" />
      {eyes(43, 57, 56)}
    </>);
    case 3: return (<> {/* corn */}
      <path d="M38 84 Q22 60 30 34 Q44 52 44 84Z" fill="#4E9B47" />
      <path d="M62 84 Q78 60 70 34 Q56 52 56 84Z" fill="#5DA854" />
      <rect x="38" y="18" width="24" height="62" rx="12" fill="#F5C02E" stroke="#B8860B" strokeWidth="3" />
      {[30, 42, 54, 66].map(y => [44, 50, 56].map(x => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#FFE066" />))}
      {eyes(45, 55, 48)}
    </>);
    case 4: return (<> {/* chili */}
      <path d="M62 26 Q86 44 74 68 Q62 90 34 88 Q58 76 58 54 Q58 36 62 26Z" fill="#D62828" stroke="#8A1414" strokeWidth="3" strokeLinejoin="round" />
      <path d="M62 26 Q58 14 70 10 Q66 20 70 28 Q64 30 62 26Z" fill="#2E9E5B" />
      <path d="M66 36 Q76 50 68 66" stroke="#FF8A7A" strokeWidth="4" fill="none" strokeLinecap="round" />
      {eyes(58, 70, 52)}
    </>);
    case 5: return (<> {/* pineapple */}
      <path d="M50 26 Q42 8 30 6 Q40 18 44 28 M50 26 Q50 6 58 2 Q60 16 54 28 M50 26 Q62 10 72 10 Q64 22 56 28" fill="#2E9E5B" />
      <ellipse cx="50" cy="58" rx="24" ry="30" fill="#F2A65A" stroke="#B86A14" strokeWidth="3" />
      <path d="M30 42 L70 74 M70 42 L30 74 M34 32 L66 84 M66 32 L34 84" stroke="#B86A14" strokeWidth="2" opacity="0.55" />
      {eyes(43, 57, 56)}
    </>);
    case 6: return (<> {/* watermelon slice */}
      <path d="M16 34 A38 38 0 0 0 84 34Z" fill="#2E9E5B" stroke="#1B5E35" strokeWidth="3" />
      <path d="M22 34 A32 32 0 0 0 78 34Z" fill="#FFF6E0" />
      <path d="M27 34 A27 27 0 0 0 73 34Z" fill="#E93D82" />
      {[[38, 46], [50, 52], [62, 46], [44, 60], [56, 60]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="2.4" ry="3.6" fill="#241031" />
      ))}
      {eyes(43, 57, 42)}
    </>);
    case 7: return (<> {/* golden avocado */}
      <path d="M50 12 Q62 12 66 30 Q82 44 80 62 Q78 86 50 86 Q22 86 20 62 Q18 44 34 30 Q38 12 50 12Z" fill="#F5B02E" stroke="#B8860B" strokeWidth="3" />
      <path d="M50 24 Q58 24 61 36 Q72 47 70 61 Q68 78 50 78 Q32 78 30 61 Q28 47 39 36 Q42 24 50 24Z" fill="#FFE066" />
      <circle cx="50" cy="64" r="11" fill="#8A5A2B" stroke="#5B3A17" strokeWidth="2.4" />
      <path d="M50 12 q2-8 10-9 q0 8-10 9Z" fill="#2E9E5B" />
      {eyes(42, 58, 42)}
    </>);
    case 8: return (<> {/* mushroom */}
      <path d="M18 50 A32 26 0 0 1 82 50Z" fill="#C0392B" stroke="#7A1F16" strokeWidth="3" />
      {[[36, 36, 6], [56, 28, 7], [66, 42, 5]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#FFF6E0" />)}
      <path d="M40 50 h20 l4 30 a6 6 0 0 1-6 7 H42 a6 6 0 0 1-6-7Z" fill="#FFF3D6" stroke="#C9B18C" strokeWidth="2.6" />
      {eyes(45, 55, 66)}
    </>);
    case 9: return (<> {/* carrot */}
      <path d="M50 30 Q44 14 32 10 Q42 24 46 32 M50 30 Q52 12 62 6 Q60 22 54 32 M50 30 Q62 18 72 18 Q62 28 54 32" fill="#2E9E5B" />
      <path d="M34 34 Q50 26 66 34 Q62 62 50 88 Q38 62 34 34Z" fill="#F2762E" stroke="#B84A14" strokeWidth="3" strokeLinejoin="round" />
      <path d="M40 48 h12 M44 62 h10" stroke="#B84A14" strokeWidth="3" strokeLinecap="round" />
      {eyes(44, 56, 44)}
    </>);
    case 10: return (<> {/* eggplant */}
      <path d="M58 30 Q84 40 80 64 Q76 88 50 88 Q28 88 30 66 Q32 48 46 40 Q52 30 58 30Z" fill="#7A4E9F" stroke="#4A2A6B" strokeWidth="3" />
      <path d="M44 42 Q40 26 56 22 Q54 32 62 30 Q58 42 48 46Z" fill="#2E9E5B" />
      <ellipse cx="44" cy="62" rx="7" ry="14" fill="#A87FC0" opacity="0.7" transform="rotate(14 44 62)" />
      {eyes(50, 64, 60)}
    </>);
    case 11: return (<> {/* pumpkin */}
      <ellipse cx="50" cy="58" rx="32" ry="27" fill="#F2762E" stroke="#B84A14" strokeWidth="3" />
      <path d="M36 36 Q28 58 36 80 M64 36 Q72 58 64 80 M50 32 V84" stroke="#B84A14" strokeWidth="2.4" fill="none" opacity="0.6" />
      <path d="M48 32 Q46 18 58 14 Q56 26 54 32Z" fill="#2E7D4F" />
      {eyes(42, 58, 56)}
    </>);
    default: return (<> {/* grapes */}
      <path d="M50 26 Q52 14 64 10 Q62 22 54 28Z" fill="#2E9E5B" />
      {[[38, 38], [52, 34], [64, 42], [32, 54], [46, 52], [60, 58], [40, 68], [54, 72], [47, 84]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="11" fill={i % 2 ? '#7A4E9F' : '#8E5FB8'} stroke="#4A2A6B" strokeWidth="2.2" />
      ))}
      {eyes(42, 56, 54)}
    </>);
  }
}

function TrioCard({ v, size = 56, name, glow = false, dim = false, testId, onClick, disabled, endTag }: {
  v: number; size?: number; name?: string; glow?: boolean; dim?: boolean;
  testId?: string; onClick?: () => void; disabled?: boolean; endTag?: 'low' | 'high';
}) {
  const w = size;
  const h = Math.round(size * 1.38);
  const connected = connectedFor(v);
  return (
    <span
      className={`relative block rounded-[10px] overflow-hidden flex-none transition-transform duration-300 border-[3px] ${v === 7 ? 'border-[#B8860B]' : 'border-[#241031]'} ${glow ? 'anim-turn-glow -translate-y-1' : ''} ${dim ? 'opacity-70' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`}
      style={{ width: w, height: h, background: CARD_BG[v - 1], boxShadow: '0 3px 0 #12061C' }}
      data-testid={testId} data-card={v}
      onClick={onClick && !disabled ? onClick : undefined}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full" style={{ height: h - (name && size >= 52 ? 16 : 0) }} aria-hidden preserveAspectRatio="xMidYMid meet">
        <CardMotif v={v} />
      </svg>
      <span className="absolute top-0.5 left-0.5 disp font-extrabold leading-none rounded-lg px-1.5 py-0.5 border-2 border-[#241031]"
        style={{ background: v === 7 ? GOLD : '#FFF6E0', color: '#241031', fontSize: Math.max(9, size * 0.3) }}>{v}</span>
      {endTag && (
        <span className="absolute top-0.5 right-0.5 rounded-full border-2 border-[#241031] flex items-center justify-center"
          style={{ background: MAGENTA, color: '#FFF6E0', width: Math.max(14, size * 0.32), height: Math.max(14, size * 0.32) }}>
          <IcoChevron dir={endTag === 'low' ? 'd' : 'u'} size={Math.max(9, size * 0.22)} />
        </span>
      )}
      {connected.length > 0 && size >= 40 && (
        <>
          <span className="absolute left-1 disp font-extrabold leading-none text-[#5B2A72]"
            style={{ fontSize: Math.max(8, size * 0.18), bottom: name && size >= 52 ? 20 : 2 }}>{connected[0]}</span>
          {connected[1] !== undefined && (
            <span className="absolute right-1 disp font-extrabold leading-none text-[#5B2A72]"
              style={{ fontSize: Math.max(8, size * 0.18), bottom: name && size >= 52 ? 20 : 2 }}>{connected[1]}</span>
          )}
        </>
      )}
      {name && size >= 52 && (
        <span className="absolute inset-x-0 bottom-0 bg-[#241031]/85 text-[#FFF6E0] font-extrabold text-center leading-tight px-0.5 py-[2px] truncate"
          style={{ fontSize: Math.max(8, size * 0.15) }}>{name}</span>
      )}
    </span>
  );
}

function CardBack({ size = 44, testId, onClick, disabled, glow = false }: {
  size?: number; testId?: string; onClick?: () => void; disabled?: boolean; glow?: boolean;
}) {
  const h = Math.round(size * 1.38);
  return (
    <span
      className={`relative block rounded-[10px] overflow-hidden flex-none border-[3px] border-[#241031] transition-transform duration-300 ${glow ? 'anim-turn-glow -translate-y-1' : ''} ${onClick && !disabled ? 'cursor-pointer push' : ''}`}
      style={{ width: size, height: h, boxShadow: '0 3px 0 #12061C', background: '#5B2A72' }}
      data-testid={testId}
      onClick={onClick && !disabled ? onClick : undefined}>
      <svg viewBox="0 0 100 138" className="w-full h-full" aria-hidden preserveAspectRatio="xMidYMid slice">
        <rect width="100" height="138" fill="#5B2A72" />
        {[TEAL, MAGENTA, GOLD, '#7FBF3F'].map((c, row) => (
          <g key={row}>
            {[0, 1, 2, 3].map(col => (
              <path key={col} d={`M${col * 25} ${row * 34} h25 l-12.5 20Z`} fill={c} opacity="0.9" />
            ))}
          </g>
        ))}
        <circle cx="50" cy="69" r="21" fill="#FFF6E0" stroke="#241031" strokeWidth="3" />
        <text x="50" y="80" textAnchor="middle" fontSize="30" fontWeight="800" fill="#5B2A72" className="disp">3</text>
      </svg>
    </span>
  );
}

function HeroCard({ d, compact = false }: { d: any; compact?: boolean }) {
  const s = compact ? 42 : 52;
  return (
    <div className="w-full max-w-[360px] lg:max-w-[440px] mx-auto" aria-hidden>
      <div className={`flex items-end justify-center gap-2 ${compact ? 'py-1' : 'py-2'}`}>
        {[2, 7, 7, 7, 11].map((v, i) => (
          <span key={i} className="anim-bob" style={{ animationDelay: `${i * 0.15}s`, transform: `rotate(${(i - 2) * 4}deg)` }}>
            <TrioCard v={v} size={i >= 1 && i <= 3 ? s + 10 : s} name={d.cardName(v)} glow={v === 7 && i === 2} />
          </span>
        ))}
      </div>
      <div className="flex justify-center items-center gap-2 mt-2">
        <span className={`inline-flex items-center gap-1.5 rounded-2xl border-[3px] border-[#241031] bg-[#F5B02E] text-[#241031] disp font-extrabold shadow-[0_3px_0_#241031] ${compact ? 'px-3 py-1 text-base' : 'px-4 py-2 text-xl'}`}>
          7 · 7 · 7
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
          <button className="flex-none w-10 h-10 rounded-full bg-[#241031] border-2 border-[#5B2A72] push flex items-center justify-center" onClick={onClose} aria-label={d.guideClose} title={d.guideClose}><IcoCross size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {section(d.howStepsT, (
            <div className="flex flex-col gap-2 mt-2">
              {steps.map(s => (
                <div key={s.n} className="flex items-start gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#241031] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                  <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFF6E0]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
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

export default function TrioApp() {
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
      }, 'trio');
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
    if (prevSeq.current && pub.revealSeq !== prevSeq.current) {
      if (pub.phase === 'results') sfx('win', muted);
      else if (pub.pauseKind === 'trio') sfx('chime-up', muted);
      else if (pub.pauseKind === 'mismatch') sfx('error', muted);
      else if (pub.revealed.length > 0) sfx('flip', muted);
    }
    if (pub.phase === 'results' && prevSeq.current && pub.revealSeq === prevSeq.current) sfx('win', muted);
    prevSeq.current = pub.revealSeq;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.revealSeq, pub?.phase]);

  /* ---------- voice (speaker auto-on in a room, mic off until tapped) ---------- */
  const startSpeaker = async (auto = false) => {
    if (!joined || voiceRef.current) return;
    setVoiceSpeaker('busy');
    try {
      voiceRef.current = await joinVoice(joined.code, joined.playerId, {
        onSpeaking: (ids) => setSpeakingIds(prev => (prev.size === ids.size && [...ids].every(x => prev.has(x)) ? prev : ids)),
        onPeers: () => { /* presence is implicit in the speaking badges */ },
      }, 'trio', getNet().getBrokerUrl?.());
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
  const isMyTurn = !!pub && pub.phase === 'playing' && pub.stage === 'reveal' && pub.turnId === joined?.playerId;
  const myHand = priv?.hand ?? [];
  const opponents = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const target = pub?.revealed.length ? pub.revealed[0].value : null;

  const doReveal = (source: any) => {
    if (!isMyTurn) return;
    getNet().nightAction('reveal', undefined, { source });
  };

  const lastActionText = (a: NonNullable<Pub['lastAction']>) => {
    if (a.kind === 'trio') return d.actedTrio(a.playerName, a.value ?? 0);
    if (a.kind === 'mismatch') return d.actedMismatch(a.playerName);
    return d.actedReveal(a.playerName);
  };
  const [actionBanner, setActionBanner] = useState<{ key: string; text: string } | null>(null);
  const lastActionKey = pub?.lastAction ? `${pub.lastAction.seq}` : '';
  useEffect(() => {
    if (!pub?.lastAction || pub.stage === 'pause') return;
    setActionBanner({ key: lastActionKey, text: lastActionText(pub.lastAction) });
    const t = setTimeout(() => setActionBanner(null), 2200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastActionKey]);

  /* ---------- landing ---------- */
  if (!joined) {
    const landChip = 'rounded-xl min-h-[44px] min-w-[44px] px-3 py-2.5 text-base leading-none flex items-center justify-center push bg-[#33184A] border-2 border-[#5B2A72] text-[#FFF6E0] lg:bg-[#FFFBef] lg:border-[#241031] lg:text-[#241031] lg:shadow-[0_2px_0_#241031]';
    const topRow = (invite: boolean) => (
      <div className={`${invite ? 'absolute inset-x-0 top-0 z-20 px-5 pt-4' : 'px-3 pt-3'} flex items-center gap-2`}>
        <button className={`${invite ? landChip : 'disp font-extrabold text-[#FFF6E0] text-sm bg-[#33184A] border-2 border-[#5B2A72] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap`} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
        <span className="flex-1" />
        <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className={invite ? landChip : 'w-11 h-11 push rounded-full bg-[#33184A] border-2 border-[#5B2A72] text-[#FFF6E0] flex items-center justify-center'} onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
        <button className={`${invite ? landChip : 'hidden sm:flex disp font-extrabold text-[#FFF6E0] text-sm bg-[#33184A] border-2 border-[#5B2A72] rounded-full px-3 py-2.5 push'} disp font-extrabold text-sm whitespace-nowrap ${invite ? 'hidden lg:flex' : ''}`} onClick={() => setShowHelp(true)}>{d.how}</button>
        <span className={`inline-flex rounded-full overflow-hidden border-2 text-sm font-black ${invite ? 'border-[#5B2A72] lg:border-[#241031]' : 'border-[#5B2A72]'}`}>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'vi' ? 'bg-[#F5B02E] text-[#241031]' : invite ? 'bg-[#33184A] text-[#D8BCE8] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#33184A] text-[#D8BCE8]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
          <button className={`px-2.5 py-1 min-h-[44px] ${lang === 'en' ? 'bg-[#F5B02E] text-[#241031]' : invite ? 'bg-[#33184A] text-[#D8BCE8] lg:bg-[#FFFBef] lg:text-[#8A7B63]' : 'bg-[#33184A] text-[#D8BCE8]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
        </span>
      </div>
    );
    const statusBlock = (dark: boolean) => (<>
      {status && <p className={`text-center font-bold mt-3 ${dark ? 'text-[#241031]' : TXT}`}>{status} <button className="text-red-500 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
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
            heroBg="#241031"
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
      <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #4A2160 0%, #241031 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          {topRow(false)}
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-6 lg:py-8">
              <div className="text-center px-4 pt-3 lg:pt-0">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl sm:text-5xl leading-none mt-1.5 whitespace-nowrap">{d.title}</h1>
                {!short && <p className="text-[#D8BCE8] font-bold mt-2 leading-snug">{d.subtitle}</p>}
              </div>
              <HeroCard d={d} compact={short} />
            </div>
            <div className={`px-4 ${short ? 'pt-1 pb-2' : 'pt-3 pb-5'} lg:mt-0`}>
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFF6E0] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#D8BCE8] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className="disp block font-extrabold tracking-[0.14em] text-[11px] text-[#D8BCE8]">{d.nameLabel}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1.5`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#5B2A72]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#5B2A72]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#E93D82] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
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

  const gameHeader = pub && phase === 'playing' && (
    <div className="flex items-center gap-2">
      <button className="w-9 h-9 flex-none rounded-2xl bg-[#33184A] border-2 border-[#5B2A72] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
      <div className="min-w-0">
        <h2 className={`disp font-extrabold leading-none text-lg ${TXT} truncate`}>
          {pub.stage === 'pause'
            ? (pub.pauseKind === 'trio' ? d.trioTitle(pub.revealed[0]?.value ?? 0) : d.mismatchTitle)
            : isMyTurn ? d.yourTurn : d.waitingTurn(pub.turnName ?? '')}
        </h2>
        {!short && <p className={`font-bold text-[13px] ${TXT_MUTED} truncate`}>
          {pub.config.mode === 'spicy' ? d.goalSpicy : d.goalSimple} · {d.turnOf(pub.turnNo)}
        </p>}
      </div>
      <span className="flex-1" />
      {pub.config.mode === 'spicy' && <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 border-2 border-[#E4572E] text-[#FF8A7A] disp font-extrabold text-sm"><IcoFlame size={14} />{d.modeSpicy}</span>}
      <TimerPill endsAt={pub.turnEndsAt} />
    </div>
  );

  /* ---------- opponent panels: avatar, hand fan, trios, end buttons ---------- */
  const endButton = (p: Pub['players'][number], end: 'low' | 'high') => {
    const enabled = isMyTurn && p.handCount > 0;
    return (
      <button
        data-testid={`reveal-${end}-${p.id}`}
        aria-label={end === 'low' ? d.revealLow(p.name) : d.revealHigh(p.name)}
        title={end === 'low' ? d.lowestTag : d.highestTag}
        disabled={!enabled}
        className={`flex-1 h-9 rounded-xl border-2 disp font-extrabold flex items-center justify-center gap-0.5 push ${enabled ? 'bg-[#E93D82] border-[#241031] text-white anim-turn-glow' : 'bg-[#241031] border-[#5B2A72] text-[#A87FC0] opacity-60'}`}
        onClick={() => doReveal({ kind: 'hand', playerId: p.id, end })}>
        <IcoChevron dir={end === 'low' ? 'd' : 'u'} size={16} />
      </button>
    );
  };
  const trioChips = (p: Pub['players'][number], size = 26) => (
    <span className="inline-flex items-center gap-1" data-testid="trio-chips" data-count={p.trioCount}>
      {p.trios.map((v, i) => <TrioCard key={i} v={v} size={size} testId="trio-chip" />)}
      {p.trioCount === 0 && <span className={`font-bold text-[11px] ${TXT_FAINT}`}>—</span>}
    </span>
  );
  const opponentPanel = (p: Pub['players'][number], wide = false) => {
    const isTurn = pub?.turnId === p.id && phase === 'playing';
    const avatar = (
      <span className="relative flex-none">
        <span className="block w-7 h-7 rounded-full overflow-hidden bg-[#33184A] flex items-center justify-center">
          <span className={p.connected ? '' : 'opacity-40 grayscale'}>{avatarNode(p.id, 26)}</span>
        </span>
        {speakingIds.has(p.id) && <span className="absolute inset-0 rounded-full ring-4 ring-emerald-400/70" aria-hidden />}
        {isTurn && <span className="absolute -bottom-1 -right-1.5"><TurnDot state="turn" size={18} /></span>}
      </span>
    );
    const fan = (
      <span className="flex items-center" aria-hidden>
        {Array.from({ length: Math.min(p.handCount, 3) }).map((_, i) => (
          <span key={i} style={{ marginLeft: i === 0 ? 0 : -14, zIndex: i }}>
            <CardBack size={22} />
          </span>
        ))}
        {p.handCount === 0 && <span className={`font-bold text-[11px] ${TXT_FAINT}`}>—</span>}
      </span>
    );
    if (wide) {
      return (
        <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={isTurn ? 'turn' : 'idle'}
          className={`w-full rounded-2xl border-2 px-2 py-1.5 bg-[#241031] ${TXT} ${isTurn ? 'anim-turn-glow' : ''}`}
          style={{ borderColor: isTurn ? GOLD : '#5B2A72' }}>
          <div className="flex items-center gap-1.5">
            {avatar}
            <span className="flex-1 min-w-0">
              <span className="block font-extrabold text-[13px] leading-tight truncate">{p.name}</span>
              <span className={`block font-bold text-[10px] leading-tight ${TXT_FAINT}`}>
                {d.handCount(p.handCount)}{p.isBot ? ` · ${d.botTag}` : ''}{!p.connected ? ` · ${d.offline}` : ''}
              </span>
            </span>
            {fan}
            {trioChips(p, 26)}
            {p.isHost && <IcoCrown size={13} />}
          </div>
          <div className="flex gap-1 mt-1">
            {endButton(p, 'low')}
            {endButton(p, 'high')}
          </div>
        </div>
      );
    }
    return (
      <div key={p.id} data-testid="player-chip" data-player-id={p.id} data-turn={isTurn ? 'turn' : 'idle'}
        className={`flex-1 min-w-0 rounded-2xl border-2 px-1 py-1.5 bg-[#241031] ${TXT} ${isTurn ? 'anim-turn-glow' : ''}`}
        style={{ borderColor: isTurn ? GOLD : '#5B2A72' }}>
        <div className="flex flex-col items-center gap-0.5">
          {avatar}
          <span className="w-full font-extrabold text-[11px] leading-tight truncate text-center">{p.name}</span>
          <span className={`font-bold text-[10px] leading-tight ${TXT_FAINT}`}>
            {d.handCount(p.handCount)}{!p.connected ? ` · ${d.offline}` : ''}
          </span>
        </div>
        <div className="flex items-center justify-between gap-0.5 mt-1 min-h-[32px]">
          {fan}
          {trioChips(p, 22)}
        </div>
        <div className="flex gap-1 mt-1">
          {endButton(p, 'low')}
          {endButton(p, 'high')}
        </div>
      </div>
    );
  };

  /* ---------- centre stage: this turn's revealed cards ---------- */
  const stagePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'} ${pub.stage === 'pause' && pub.pauseKind === 'mismatch' ? 'anim-code-shake' : ''}`}
      data-testid="stage" data-stage={pub.stage} data-pause={pub.pauseKind ?? ''}>
      <div className="flex items-center justify-center gap-2.5">
        {[0, 1, 2].map(i => {
          const r = pub.revealed[i];
          const size = short ? 52 : (typeof window !== 'undefined' && window.innerWidth >= 1024 ? 76 : 62);
          if (!r) {
            return (
              <span key={i} className="rounded-[10px] border-[3px] border-dashed border-[#5B2A72] flex items-center justify-center"
                style={{ width: size, height: Math.round(size * 1.38) }} aria-hidden>
                <span className={`disp font-extrabold ${TXT_FAINT}`} style={{ fontSize: size * 0.4 }}>?</span>
              </span>
            );
          }
          const srcName = r.source.kind === 'hand'
            ? pub.players.find(p => p.id === (r.source as any).playerId)?.name ?? ''
            : d.middleTitle;
          return (
            <span key={`${pub.turnNo}-${i}`} className="flex flex-col items-center gap-0.5 anim-card-flip">
              <TrioCard v={r.value} size={size} name={d.cardName(r.value)}
                glow={pub.stage === 'pause' && pub.pauseKind === 'trio'}
                testId="revealed-card" />
              <span className={`font-bold text-[10px] leading-none ${TXT_FAINT} max-w-full truncate`}>{srcName}</span>
            </span>
          );
        })}
      </div>
      <p className={`text-center font-bold text-[13px] mt-1 ${pub.stage === 'pause' ? (pub.pauseKind === 'trio' ? 'text-[#F5B02E]' : 'text-[#FF8A7A]') : TXT_MUTED}`}
        data-testid="stage-hint">
        {pub.stage === 'pause'
          ? (pub.pauseKind === 'trio' ? d.actedTrio(pub.turnName ?? '', pub.revealed[0]?.value ?? 0) : d.mismatchTitle)
          : target !== null
            ? d.matchHint(target)
            : isMyTurn ? d.stageHint : d.chooseWaiting(pub.turnName ?? '')}
      </p>
    </div>
  );

  /* ---------- middle row ---------- */
  const middlePanel = pub && phase === 'playing' && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'}`} data-testid="middle-row">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.middleTitle}</span>
        <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.handCount(pub.middleCount)}</span>
      </div>
      <div className="flex justify-center gap-1.5 mt-1 flex-wrap">
        {pub.middlePresent.map((present, i) => {
          const size = short ? 34 : (typeof window !== 'undefined' && window.innerWidth >= 1024 ? 50 : 40);
          return present ? (
            <CardBack key={i} size={size} testId={`middle-card-${i}`}
              glow={isMyTurn}
              onClick={isMyTurn ? () => doReveal({ kind: 'middle', index: i }) : undefined}
              disabled={!isMyTurn} />
          ) : (
            <span key={i} className="rounded-[10px] border-[3px] border-dashed border-[#5B2A72]/60 flex-none"
              style={{ width: size, height: Math.round(size * 1.38) }} aria-hidden />
          );
        })}
      </div>
    </div>
  );

  /* ---------- my hand ---------- */
  const myPanel = pub && phase === 'playing' && me && (
    <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'}`} data-testid="my-panel">
      <div className="flex items-center gap-2">
        <span className={`disp font-extrabold text-sm ${TXT_MUTED}`}>{d.yourHand}</span>
        <span className={`font-bold text-xs ${TXT_FAINT}`}>{d.handCount(myHand.length)}</span>
        <span className="flex-1" />
        {trioChips(me, 28)}
      </div>
      {myHand.length === 0 ? (
        <p className={`text-center font-bold text-sm ${TXT_MUTED} py-3`}>{d.emptyHand}</p>
      ) : (
        <div className="flex justify-center mt-1.5 pb-1" data-testid="my-hand">
          {myHand.map((v, i) => {
            const isEnd = i === 0 || i === myHand.length - 1;
            const size = short ? 44 : (typeof window !== 'undefined' && window.innerWidth >= 1024 ? 64 : 54);
            return (
              <span key={`${i}-${v}`} className="anim-pop flex-none"
                style={{ marginLeft: i === 0 ? 0 : myHand.length > 6 ? -18 : 6, zIndex: isEnd ? 10 : i }}>
                <TrioCard v={v} size={size} name={d.cardName(v)}
                  glow={isMyTurn && isEnd}
                  dim={!isEnd}
                  endTag={isEnd ? (i === 0 ? 'low' : 'high') : undefined}
                  testId={i === 0 ? 'my-low-card' : i === myHand.length - 1 ? 'my-high-card' : `my-card-${i}`}
                  onClick={isMyTurn && isEnd ? () => doReveal({ kind: 'hand', playerId: joined.playerId, end: i === 0 ? 'low' : 'high' }) : undefined}
                  disabled={!isMyTurn || !isEnd} />
              </span>
            );
          })}
        </div>
      )}
    </div>
  );

  const chatButton = pub && phase === 'playing' && (
    <button data-testid="chat-open" className="w-full h-8 text-left bg-[#33184A] border-2 border-[#5B2A72] rounded-2xl px-3 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      {lastChat ? (
        <>
          <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
          <span className={`font-bold text-sm truncate flex-1 min-w-0 ${TXT}`}>{chatPreview(d, lastChat.text, TRIO_REACTIONS)}</span>
        </>
      ) : (
        <span className={`font-bold text-sm ${TXT_MUTED} inline-flex items-center gap-1.5`}><IcoChat size={14} /> {d.chatTitle}</span>
      )}
      <span className="flex-1" />
      {unreadChat > 0 && <span className="flex-none bg-[#E93D82] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  return (
    <div className={`min-h-dvh ${PAGE_BG}`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #4A2160 0%, #241031 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1">
        <TopBar logo={<IcoTrio size={26} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && pub && (() => {
          const crowded = pub.players.length >= 5;
          const bots = pub.players.filter(p => p.isBot);
          const codeCard = (
            <div className="bg-[#33184A] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 py-1.5 flex items-center gap-3 shadow-[0_4px_0_#12061C]">
              <div>
                <div className={`font-extrabold text-[11px] tracking-wide ${TXT_FAINT}`}>{d.roomCode}</div>
                <div className="disp font-extrabold text-3xl tracking-[0.18em] text-[#FFF6E0] leading-none mt-0.5" data-testid="room-code">{pub.roomCode}</div>
              </div>
              <span className="flex-1" />
              <button className="disp font-extrabold text-sm bg-[#241031] border-2 border-[#5B2A72] text-[#F5B02E] rounded-full px-3 py-2 push"
                onClick={() => { const u = new URL(location.href); u.searchParams.set('room', pub.roomCode); navigator.clipboard?.writeText(u.toString()).then(() => { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); }).catch(() => {}); }}>
                {linkCopied ? d.copied : d.copyLink}
              </button>
            </div>
          );
          const lobbyRow = (p: Pub['players'][number]) => {
            const mine = p.id === joined.playerId;
            return (
              <div key={p.id} data-testid="lobby-player" data-player-id={p.id}
                className={`flex items-center gap-2 px-2.5 rounded-2xl border-2 w-full text-left ${crowded ? 'py-1' : 'py-1.5'} bg-[#241031] ${TXT} ${mine ? 'ring-2 ring-amber-400' : ''}`}
                style={{ borderColor: '#F5B02E' }}>
                <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={crowded ? 20 : 30} fallback={<MouseAvatar seed={p.id} size={crowded ? 20 : 30} state="awake" />} /></span>
                <span className={`flex-1 min-w-0 font-extrabold truncate ${crowded ? 'text-[13px]' : ''} ${p.connected ? '' : 'opacity-50'}`}>{p.name}{mine ? ` (${d.you})` : ''}</span>
                {p.isBot && <span className="flex-none disp font-extrabold text-[10px] bg-[#241031] border border-[#5B2A72] text-[#F5B02E] rounded-full px-1.5 py-0.5">{d.botTag}</span>}
                {p.isHost && <span className="flex-none"><IcoCrown size={14} /></span>}
                {me?.isHost && p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#241031] border-2 border-[#5B2A72] text-red-400 push flex items-center justify-center`} title={d.removeBot}
                    onClick={e => { e.stopPropagation(); getNet().nightAction('removeBot', undefined, { targetId: p.id }); }}>
                    <IcoCross size={13} />
                  </span>
                )}
                {me?.isHost && !mine && !p.isBot && (
                  <span role="button" tabIndex={0} className={`flex-none ${crowded ? 'w-5 h-5' : 'w-8 h-8'} rounded-full bg-[#241031] border-2 border-[#5B2A72] text-red-400 push flex items-center justify-center`} title={d.kick}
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
          return (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[520px]">
              <div className="bg-[#2B1438] border-[3px] border-[#5B2A72] rounded-[28px] px-6 py-8 shadow-[0_6px_0_#12061C]" style={{ background: 'radial-gradient(120% 70% at 50% 0%, #4A2160 0%, #2B1438 65%)' }}>
                <div className="text-center">
                  <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.lobbyEyebrow}</p>
                  <h1 className="disp text-[#FFF6E0] font-extrabold text-4xl leading-none mt-1.5">{d.title}</h1>
                </div>
                <div className="mt-3"><HeroCard d={d} /></div>
                <div className="mt-3">{codeCard}</div>
              </div>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-3 lg:block">
              <div className="flex items-center gap-2 md:col-span-2">
                <button className="w-10 h-10 flex-none rounded-2xl bg-[#33184A] border-2 border-[#5B2A72] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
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
                    <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#241031] border-2 border-[#5B2A72] text-[#F5B02E] rounded-full px-2.5 py-1 push inline-flex items-center gap-1" onClick={() => { getNet().nightAction('addBot'); }}><IcoPlus size={11} /> {d.addBot}</button>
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
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.modeLabel}</span>
                  <span className="flex flex-1 gap-1.5">
                    {(['simple', 'spicy'] as const).map(m => (
                      <button key={m} data-testid={`mode-${m}`} aria-pressed={pub.config.mode === m}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push inline-flex items-center justify-center gap-1 ${pub.config.mode === m ? 'bg-[#F5B02E] border-[#241031] text-[#241031]' : 'bg-[#241031] border-[#5B2A72] text-[#D8BCE8]'} disabled:opacity-60`}
                        onClick={() => setCfg({ mode: m })}>
                        {m === 'spicy' && <IcoFlame size={14} />}{m === 'simple' ? d.modeSimple : d.modeSpicy}
                      </button>
                    ))}
                  </span>
                </div>
                <p className={`font-bold text-xs ${TXT_FAINT} mt-1`}>{pub.config.mode === 'spicy' ? d.modeSpicyHint : d.modeSimpleHint}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`font-bold text-xs ${TXT_FAINT} flex-none w-[86px]`}>{d.turnTime}</span>
                  <span className="flex flex-1 gap-1.5">
                    {[15, 30, 60, 0].map(v => (
                      <button key={v} data-testid={`turn-seconds-${v}`} aria-pressed={pub.config.turnSeconds === v}
                        disabled={!me?.isHost}
                        className={`flex-1 px-1 ${crowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#241031] text-[#241031]' : 'bg-[#241031] border-[#5B2A72] text-[#D8BCE8]'} disabled:opacity-60`}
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
          <div className="flex flex-col gap-1 lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-6 lg:items-start" data-testid="focus-area" data-phase={phase} data-stage={pub.stage}>
            <div className={`flex flex-col min-w-0 ${short ? 'gap-0.5' : 'gap-1'}`}>
              {gameHeader}
              <div className="lg:hidden flex flex-wrap justify-center gap-1" data-testid="opponents-strip">
                {opponents.map(p => opponentPanel(p))}
              </div>
              {actionBanner && pub.stage !== 'pause' && (
                <div key={actionBanner.key} className="anim-pop rounded-2xl border-2 px-3 py-1 text-center font-extrabold text-sm"
                  style={{ borderColor: GOLD, color: GOLD, background: '#33184A' }}
                  data-testid="last-action-banner">
                  {actionBanner.text}
                </div>
              )}
              {stagePanel}
              {middlePanel}
              {myPanel}
              {!short && <div className="lg:hidden">{chatButton}</div>}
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
                <ChatPanel chat={pub.chat} myId={joined.playerId} d={d} height="flex" onChat={onChat} reactions={TRIO_REACTIONS} />
              </div>
            </aside>
          </div>
        )}

        {phase === 'results' && pub && (() => {
          const winners = pub.players.filter(p => pub.winnerIds.includes(p.id));
          const sorted = [...pub.players].sort((a, b) =>
            (pub.winnerIds.includes(b.id) ? 1 : 0) - (pub.winnerIds.includes(a.id) ? 1 : 0)
            || b.trioCount - a.trioCount);
          return (
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <button className="w-9 h-9 flex-none rounded-2xl bg-[#33184A] border-2 border-[#5B2A72] push flex items-center justify-center text-[#FFF6E0]" onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}><IcoChevron dir="l" size={18} /></button>
              <h2 className={`disp font-extrabold leading-none text-xl ${TXT}`}>{d.results}</h2>
            </div>
            <div className="md:grid md:grid-cols-2 md:gap-8 lg:items-start">
              <div>
                <div className={`rounded-[24px] border-[3px] px-4 ${short ? 'py-1' : 'py-2'} text-center shadow-[0_5px_0_#12061C]`}
                  style={{ borderColor: GOLD, background: 'linear-gradient(160deg,#F5B02E33,#33184A 72%)' }}>
                  <p className="disp font-extrabold tracking-[0.22em] text-xs text-[#F5B02E]">{d.results.toUpperCase()}</p>
                  <h2 className="disp font-extrabold text-2xl sm:text-3xl leading-none mt-2 text-[#FFF6E0]" data-testid="results-title">
                    <IcoTrophy size={30} className="inline-block mr-2" />
                    {winners.length > 1 ? d.winnersAre(winners.map(w => w.name).join(' · ')) : d.winnerIs(winners[0]?.name ?? '?')}
                  </h2>
                  <p className={`font-bold text-sm ${TXT_MUTED} mt-2 hidden lg:block`}>{d.resultsSub}</p>
                  <div className="flex justify-center gap-1.5 mt-2">
                    {(winners[0]?.trios ?? []).map((v, i) => <TrioCard key={i} v={v} size={short ? 40 : 52} name={d.cardName(v)} glow={v === 7} testId="winner-trio" />)}
                  </div>
                  <p className={short ? 'disp font-extrabold text-2xl leading-tight mt-1' : 'disp font-extrabold text-3xl leading-tight mt-2'} style={{ color: GOLD }} data-testid="results-score" data-score={winners[0]?.trioCount ?? 0}>
                    <RollingNumber value={winners[0]?.trioCount ?? 0} /> <span className="text-lg">{d.trioCount(winners[0]?.trioCount ?? 0).replace(/^\d+\s*/, '')}</span>
                  </p>
                </div>
                <div className={`${PANEL} px-3 ${short ? 'py-1' : 'py-2'} mt-2`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.playersTitle.toUpperCase()}</h3>
                  <div className="mt-1.5 flex flex-col gap-1">
                    {sorted.map(p => (
                      <div key={p.id} data-testid="results-player" data-player-id={p.id} data-points={p.trioCount}
                        className={`flex items-center gap-2 rounded-xl bg-[#241031] border px-2.5 ${short ? 'py-0' : 'py-0.5'} ${pub.winnerIds.includes(p.id) ? 'border-[#F5B02E]' : 'border-[#5B2A72]'}`}>
                        <span className="flex-none">{avatarNode(p.id, 22)}</span>
                        <span className={`font-bold text-sm ${TXT} truncate flex-1 min-w-0`}>{p.name}{pub.winnerIds.includes(p.id) ? ' · 👑' : ''}</span>
                        {trioChips(p, 24)}
                        <span className="font-extrabold text-sm flex-none" style={{ color: GOLD }}>{p.trioCount}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <div className={`${PANEL} px-3 py-2 mt-2 lg:mt-0`}>
                  <h3 className={`disp font-extrabold text-[13px] tracking-[0.14em] ${TXT_MUTED}`}>{d.recapTitle.toUpperCase()}</h3>
                  <div className={`flex flex-col gap-1 mt-1.5 ${short ? 'max-h-[120px]' : 'max-h-[120px] sm:max-h-[190px] lg:max-h-[400px]'} overflow-y-auto`}>
                    {pub.trioLog.length === 0 && (
                      <p className={`font-bold text-sm ${TXT_MUTED}`}>{d.noTriosYet}</p>
                    )}
                    {pub.trioLog.map((r, i) => (
                      <div key={i} data-testid="recap-row" className="flex items-center gap-2 rounded-xl bg-[#241031] border border-[#5B2A72] px-2.5 py-1">
                        <TrioCard v={r.value} size={26} />
                        <span className={`font-bold text-sm ${TXT} break-words leading-snug flex-1 min-w-0`}>
                          {d.recapLine(r.playerName, r.value, r.turnNo)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {me?.isHost ? (
                  <div className="flex flex-row gap-2 mt-2">
                    <button className={`${BTN} btn-amber flex-1 !py-2`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#33184A] border-2 border-[#5B2A72] text-[#FFF6E0] flex-1 !py-2`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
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
        <ChatSheet open={chatSheet} chat={pub.chat} myId={joined.playerId} d={d} onChat={onChat} reactions={TRIO_REACTIONS} onClose={() => setChatSheet(false)} />
      )}
    </div>
  );
}
