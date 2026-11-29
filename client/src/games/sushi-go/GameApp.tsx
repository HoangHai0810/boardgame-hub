import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatSheet, chatPreview, RetryDefaultButton } from '../../platform/ui';
import { CatAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS } from '../../../../games/sushi-go/logic';
import type { Card, Kind } from '../../../../games/sushi-go/logic';

const SESSION_KEY = 'ct_guest_session:sushi-go';
const SUSHI_REACTIONS = ['🍣', '🍮', '🥢', '🤔', '👍', '😋', '🔥', '😹'];

/* ---------- Sushi Go! design v56 (file Sushigo.html) ----------
 *  Dark warm-brown theme: page #2B1512, panels #432019 / border #7A3A2C,
 *  amber #F5B02E, coral #FF8A65, cream text #FFF3CF, muted #D8CDB4. */
const BG = '#2B1512';
const AMBER = '#F5B02E';
const PANEL_CLS = 'rounded-[20px] bg-[#432019] border-2 border-[#7A3A2C]';
const INP_DARK = 'w-full px-4 py-3 font-bold mt-1 rounded-2xl bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF] placeholder:text-[#D8CDB4]';
function IcoClock({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
    </svg>
  );
}
function IcoCrown({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={AMBER} stroke="#0B0918" strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" />
    </svg>
  );
}
// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second (A3).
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
  const label = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#432019] border-2 border-[#F5B02E] text-[#F5B02E]`}><IcoClock size={15} /> {label}</span>;
}

const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';

/* ---------- Sushi Go! cards: flat SVG food illustrations per kind
 *  (same approach as MeoCard / Coup portraits — characteristic art,
 *  readable at card size), on a coloured top with a cream ability box. */
const CARD_GRADIENTS: Record<Kind, [string, string]> = {
  tempura: ['#A855F7', '#581C87'], sashimi: ['#22C55E', '#14532D'], dumpling: ['#3B82F6', '#1E3A8A'],
  maki1: ['#EF4444', '#7F1D1D'], maki2: ['#EF4444', '#7F1D1D'], maki3: ['#EF4444', '#7F1D1D'],
  salmon: ['#F59E0B', '#78350F'], squid: ['#F59E0B', '#78350F'], egg: ['#F59E0B', '#78350F'],
  pudding: ['#EC4899', '#831843'], wasabi: ['#84CC16', '#365314'], chopsticks: ['#94A3B8', '#334155'],
};
const cardGradient = (kind: Kind) => `linear-gradient(165deg, ${CARD_GRADIENTS[kind][0]}, ${CARD_GRADIENTS[kind][1]})`;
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
/** Short name printed ON the card face (design v58: "Cá hồi", "Mực",
 *  "Trứng", "Maki" — the full "Salmon Nigiri" never fits an 86px card). */
function cardShort(d: any, card: Card): string {
  return card.kind === 'tempura' ? d.shortTempura : card.kind === 'sashimi' ? d.shortSashimi
    : card.kind === 'dumpling' ? d.shortDumpling
    : (card.kind === 'maki1' || card.kind === 'maki2' || card.kind === 'maki3') ? d.shortMaki
    : card.kind === 'salmon' ? d.shortSalmon : card.kind === 'squid' ? d.shortSquid
    : card.kind === 'egg' ? d.shortEgg : card.kind === 'pudding' ? d.shortPudding
    : card.kind === 'wasabi' ? d.shortWasabi : d.shortChopsticks;
}
/** Circled point/icon badge on the card face (design v58): nigiri points,
 *  maki icon count, wasabi x3. */
function cardBadge(kind: Kind): string | null {
  return kind === 'salmon' ? '2' : kind === 'squid' ? '3' : kind === 'egg' ? '1'
    : kind === 'maki1' ? '1' : kind === 'maki2' ? '2' : kind === 'maki3' ? '3'
    : kind === 'wasabi' ? '×3' : null;
}
function cardAbility(d: any, card: Card): string {
  return card.kind === 'tempura' ? d.abTempura : card.kind === 'sashimi' ? d.abSashimi
    : card.kind === 'dumpling' ? d.abDumpling : card.kind === 'maki1' ? d.abMaki1
    : card.kind === 'maki2' ? d.abMaki2 : card.kind === 'maki3' ? d.abMaki3
    : card.kind === 'salmon' ? d.abSalmon : card.kind === 'squid' ? d.abSquid
    : card.kind === 'egg' ? d.abEgg : card.kind === 'pudding' ? d.abPudding
    : card.kind === 'wasabi' ? d.abWasabi : d.abChopsticks;
}
function cardHint(d: any, card: Card): string {
  return card.kind === 'tempura' ? d.hintTempura : card.kind === 'sashimi' ? d.hintSashimi
    : card.kind === 'dumpling' ? d.hintDumpling : card.kind === 'maki1' ? d.hintMaki1
    : card.kind === 'maki2' ? d.hintMaki2 : card.kind === 'maki3' ? d.hintMaki3
    : card.kind === 'salmon' ? d.hintSalmon : card.kind === 'squid' ? d.hintSquid
    : card.kind === 'egg' ? d.hintEgg : card.kind === 'pudding' ? d.hintPudding
    : card.kind === 'wasabi' ? d.hintWasabi : d.hintChopsticks;
}
/** All 12 kinds, for the card guide. */
const ALL_KINDS: Kind[] = ['tempura', 'sashimi', 'dumpling', 'maki1', 'maki2', 'maki3', 'salmon', 'squid', 'egg', 'pudding', 'wasabi', 'chopsticks'];
/** A Sushi Go! card in the real-card style (MeoCard's shape, SVG art). */
function SushiCard({ kind, name, ability, size = 'md', dipped = false }: {
  kind: Kind; name: string; ability: string; size?: 'sm' | 'md' | 'lg' | 'grid' | 'xl'; dipped?: boolean;
}) {
  const w = size === 'lg' ? 'w-[118px]' : size === 'xl' ? 'w-[140px]' : size === 'sm' ? 'w-[72px]' : size === 'grid' ? 'w-[86px]' : 'w-[100px]';
  const artH = size === 'lg' ? 'h-[92px]' : size === 'xl' ? 'h-[108px]' : size === 'sm' ? 'h-[58px]' : size === 'grid' ? 'h-[64px]' : 'h-[72px]';
  const nameCls = size === 'lg' || size === 'xl' ? 'text-[11px]' : 'text-[9px]';
  const showMiniIcon = size !== 'sm' && size !== 'grid';
  const abCls = size === 'sm' ? 'text-[9px] leading-[1.15]' : size === 'grid' ? 'text-[8px] leading-[1.2]' : 'text-[10px] leading-[1.25]';
  const badge = cardBadge(kind);
  const badgeCls = size === 'sm' ? 'w-4 h-4 text-[9px]' : 'w-5 h-5 text-[10px]';
  return (
    <span className={`relative inline-flex flex-none flex-col overflow-hidden rounded-xl border-[3px] border-[#2B2016] ${w}`} style={{ background: cardGradient(kind), boxShadow: CARD_SHADOW }}>
      <span className="flex items-center gap-1 px-1.5 pt-1 pb-0.5">
        {showMiniIcon && <span className="flex-none w-[18px] h-[18px] rounded-full bg-white/25 border border-white/60 flex items-center justify-center overflow-hidden"><SushiArt kind={kind} size={14} /></span>}
        <span className={`disp font-extrabold text-white truncate ${nameCls}`}>{name}</span>
        {dipped && <span className="flex-none ml-auto bg-[#0E7C6B] text-white text-[10px] font-extrabold rounded-full px-1.5 py-px border border-white/70">×3</span>}
      </span>
      <span className={`relative flex items-center justify-center mx-1.5 rounded-lg overflow-hidden border-2 border-white/70 bg-[#FFFBef] ${artH}`}>
        {badge && <span className={`absolute left-1 top-1 z-10 rounded-full bg-white border-2 border-[#2B2016] text-[#2B2016] font-extrabold flex items-center justify-center ${badgeCls}`}>{badge}</span>}
        <SushiArt kind={kind} size={size === 'lg' ? 76 : size === 'xl' ? 88 : size === 'sm' ? 44 : size === 'grid' ? 50 : 56} />
      </span>
      <span className={`mx-1.5 mt-1 mb-1 rounded-md bg-[#FFFBef] text-[#2B2016] font-bold text-center px-1 py-0.5 line-clamp-2 ${abCls}`}>{ability}</span>
    </span>
  );
}
/** The 5-card fan from the design (landing / lobby + round-end art panels). */
function CardFan({ d, size = 'md', overlap = '-space-x-6' }: { d: any; size?: 'md' | 'lg'; overlap?: string }) {
  const cards: { kind: Kind; rot: string }[] = [
    { kind: 'tempura', rot: 'rotate-[-12deg] translate-y-1' },
    { kind: 'salmon', rot: 'rotate-[-6deg]' },
    { kind: 'wasabi', rot: 'z-10' },
    { kind: 'pudding', rot: 'rotate-[6deg]' },
    { kind: 'maki3', rot: 'rotate-[12deg] translate-y-1' },
  ];
  return (
    <div className={`flex justify-center items-end ${overlap}`}>
      {cards.map(c => (
        <span key={c.kind} className={c.rot}>
          <SushiCard kind={c.kind} name={cardShort(d, { id: '', kind: c.kind } as Card)} ability={cardHint(d, { id: '', kind: c.kind } as Card)} size={size} />
        </span>
      ))}
    </div>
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
      <div className={`${PANEL_CLS} relative max-w-lg w-full max-h-[85vh] overflow-auto text-[#FFF3CF] p-4 sm:p-5`} onClick={e => e.stopPropagation()}>
        <button className="absolute right-3 top-3 w-9 h-9 rounded-full bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF] font-extrabold text-lg push" onClick={onClose} aria-label="Close">✕</button>
        <h2 className="text-2xl font-extrabold mb-1 pr-10">{d.how}</h2>
        <p className="font-bold text-sm text-[#D8CDB4] mb-3">{d.howSub}</p>
        <ol className="space-y-2 text-left text-[15px] leading-snug list-decimal pl-5 marker:font-extrabold marker:text-[#F5B02E]">
          {d.tutorial.map((s: string, i: number) => <li key={i}>{s}</li>)}
        </ol>
        <h3 className="disp font-extrabold text-xl mt-5 mb-2">{d.cardGuide}</h3>
        <div className="space-y-2">
          {ALL_KINDS.map(k => (
            <div key={k} className="flex items-center gap-3 bg-[#2B1512] rounded-2xl border-2 border-[#7A3A2C] p-2">
              <SushiCard kind={k} name={cardShort(d, { id: '', kind: k } as Card)} ability={cardAbility(d, { id: '', kind: k } as Card)} size="sm" />
              <span className="min-w-0">
                <span className="block disp font-extrabold">{cardLabel(d, { id: '', kind: k } as Card)}</span>
                <span className="block font-bold text-sm text-[#D8CDB4] leading-snug">{cardAbility(d, { id: '', kind: k } as Card)}</span>
              </span>
            </div>
          ))}
        </div>
        <button className={`${BTN} btn-amber w-full mt-4`} onClick={onClose}>{d.gotIt}</button>
      </div>
    </div>
  );
}

function Confetti() {
  const colors = ['#F5B02E', '#C23B32', '#0E7C6B', '#2E7CD6', '#7C4DBD', '#FFFBef'];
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
  const [linkCopied, setLinkCopied] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [useChop, setUseChop] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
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
          // A GAME_STARTED rejection can also arrive AFTER 'joined' (the
          // host lets a mid-game rejoin through the gate, then finds the
          // name matches no vacant seat): drop back to the landing
          // screen with the error instead of sitting in a room with no
          // seat and no way to play.
          if (m === 'GAME_STARTED') { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } }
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
          if (m === 'HOST_GONE' || m === 'KICKED' || m === 'GAME_STARTED') { setJoined(null); setPub(null); setPriv(null); }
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

  // Win/lose jingle once when the results screen appears.
  const prevPhase = useRef<string | null>(null);
  useEffect(() => {
    if (!pub || !joined) return;
    if (pub.phase === 'results' && prevPhase.current !== 'results') sfx((pub.winners ?? []).includes(joined.playerId) ? 'win' : 'lose', muted);
    prevPhase.current = pub.phase;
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
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const selectedCards = myHand.filter(c => selected.includes(c.id));
  const selectedCard = selectedCards[0] ?? null;
  const lastRoundScore = pub?.roundScores.length ? pub.roundScores[pub.roundScores.length - 1] : null;
  /** Maki footnote inputs (L5): a tied first place scores 6 split
   *  (3/2/1 each — nobody holds a 6), so it must not be read as second
   *  place; a tied second scores 3 split (1 each), not a sole 3. */
  const makiPts = (id: string) => lastRoundScore?.per[id]?.maki ?? 0;
  const makiFirstNames = pub ? pub.players.filter(p => makiPts(p.id) === 6).map(p => p.name).join(', ') : '';
  const makiTiedPlayers = pub && !makiFirstNames ? pub.players.filter(p => makiPts(p.id) > 0) : [];
  const makiTiedNames = makiTiedPlayers.map(p => p.name).join(', ');
  const makiTiedPts = makiTiedPlayers.length ? makiPts(makiTiedPlayers[0].id) : 0;
  const makiSecondPlayers = pub && makiFirstNames ? pub.players.filter(p => { const m = makiPts(p.id); return m > 0 && m < 6; }) : [];
  const makiSecondNames = makiSecondPlayers.map(p => p.name).join(', ');
  const makiSecondPts = makiSecondPlayers.length ? makiPts(makiSecondPlayers[0].id) : 0;
  const rankings = pub ? [...pub.players].sort((a, b) => b.score - a.score) : [];
  /** Unused wasabi on my tableau (a wasabi is used once a nigiri dips). */
  const unusedWasabiCount = me ? me.tableau.filter(c => c.kind === 'wasabi').length - me.dipped.length : 0;
  const nigiriPts: Record<string, number> = { salmon: 2, squid: 3, egg: 1 };
  /** Design hint for the selected card: a nigiri with an unused wasabi
   *  shows the ×3 math, otherwise the card's own scoring line. */
  const selectedHint = selectedCard
    ? (nigiriPts[selectedCard.kind] !== undefined && unusedWasabiCount > 0
      ? d.hintNigiriWasabi(cardLabel(d, selectedCard), nigiriPts[selectedCard.kind])
      : `${cardLabel(d, selectedCard)} — ${cardAbility(d, selectedCard)}`)
    : (useChop && chopAvailable ? d.pickPromptChop : d.pickPrompt);

  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#432019] border-2 border-[#7A3A2C] rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className="font-bold text-sm text-[#D8CDB4] shrink-0">💬 {lastChat.fromName}: </span>
      <span className="font-bold text-sm truncate flex-1 text-[#FFF3CF]">{chatPreview(d, lastChat.text, SUSHI_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  /* ---------- landing ---------- */
  if (!joined) {
    return (
      <div className="min-h-dvh text-[#FFF3CF]" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #5C1E0E 0%, ${BG} 65%)` }}>
        <div className="max-w-md lg:max-w-5xl mx-auto lg:min-h-dvh lg:flex lg:flex-col">
          <div className="flex items-center gap-2 px-3 pt-3">
            <button className="disp font-extrabold text-[#FFF3CF] text-sm bg-[#432019] border-2 border-[#7A3A2C] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? '🔕' : '🔊'} className="w-11 h-11 push rounded-full bg-[#432019] border-2 border-[#7A3A2C] text-lg flex items-center justify-center" onClick={toggleMuted}>{muted ? '🔕' : '🔊'}</button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#7A3A2C] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#432019] text-[#D8CDB4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#432019] text-[#D8CDB4]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
            <button className="hidden lg:block disp font-extrabold text-sm bg-[#432019] border-2 border-[#7A3A2C] rounded-full px-3 py-2.5 push" onClick={() => setShowHelp(true)}>{d.how}</button>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-stretch lg:px-6 lg:flex-1 lg:min-h-0">
            <div className="lg:flex lg:flex-col lg:min-h-0">
              <div className="text-center px-4 pt-6">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px]">{d.kicker}</p>
                <h1 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-none mt-2">{d.title}</h1>
                <p className="text-[#F4EFFF] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <div className="mt-5 overflow-hidden lg:mt-auto lg:pt-8 lg:h-[132px]">
                <div className="lg:hidden"><CardFan d={d} size="md" /></div>
                <div className="hidden lg:block"><CardFan d={d} size="lg" overlap="-space-x-6" /></div>
              </div>
            </div>
            <div className="bg-[#432019] border-2 border-[#7A3A2C] rounded-t-[28px] lg:rounded-[28px] px-4 pt-4 pb-6 mt-5 lg:mt-0 lg:self-center">
              <label className="disp font-extrabold text-sm text-[#FFF3CF]">{d.name}</label>
              <input className={INP_DARK} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!name.trim() && <p className="text-center font-bold text-[#D8CDB4] text-sm mt-2">{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#7A3A2C]" />
                <span className="disp font-extrabold text-xs text-[#D8CDB4] tracking-wide">{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#7A3A2C]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} bg-[#FF8A65] text-[#2B2016] border-2 border-[#0B0918]`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className="font-bold text-sm text-[#D8CDB4] underline" onClick={() => setForceCreate(true)}>＋ {d.create}</button></p>)}
              {status && <p className="text-center font-bold mt-3">{status} <button className="text-[#FF8A80] font-extrabold ml-1" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}>{d.cancelConnect}</button></p>}
              {error && <><p className="text-center font-bold text-[#FF8A80] mt-3">{error}</p><RetryDefaultButton d={d} /></>}
              <p className="text-center mt-4">
                <button className="font-bold text-sm text-[#FFF3CF] underline" onClick={() => setShowHelp(true)}>{d.howLink}</button>
              </p>
              <p className="hidden lg:block text-center mt-3 font-bold text-sm text-[#D8CDB4]">{d.landingFoot} · {d.footRounds}</p>
            </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#2B1512] text-[#FFF3CF] transition-colors duration-1000">
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-3">
{phase !== 'lobby' && (        <TopBar logo={<SushiArt kind="salmon" size={28} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone="navy" />)}
        {phase !== 'lobby' && (<button className="disp font-extrabold text-[#F5B02E] text-sm mb-2" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">🔄 {d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div className="lg:grid lg:grid-cols-[440px_1fr] lg:gap-6 lg:min-h-[calc(100dvh-24px)]">
            {/* Laptop art panel (H4): full-height left column, design v58 */}
            <div className="hidden lg:flex flex-col rounded-[28px] border-2 border-[#7A3A2C] p-6 relative overflow-hidden" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #5C1E0E 0%, ${BG} 65%)` }}>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] text-center">{d.kicker}</p>
              <h2 className="disp text-[#FFF3CF] font-extrabold text-5xl leading-none mt-2 text-center">{d.title}</h2>
              <p className="text-[#F4EFFF] font-bold mt-2 leading-snug text-center">{d.subtitle}</p>
              <div className="mt-auto pt-8 h-[132px] overflow-hidden">
                <CardFan d={d} size="md" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <button className="w-11 h-11 flex-none rounded-2xl bg-[#432019] border-2 border-[#7A3A2C] push font-extrabold text-xl text-[#FFF3CF]" onClick={() => { location.href = location.pathname; }}>‹</button>
                <div className="min-w-0">
                  <h2 className="disp font-extrabold text-xl leading-none text-[#FFF3CF]">{d.lobby}</h2>
                  <p className="font-bold text-[#D8CDB4] text-sm mt-0.5">{d.lobbySub(MIN_PLAYERS, MAX_PLAYERS)}</p>
                </div>
                <span className="flex-1" />
                <button title={muted ? '🔕' : '🔊'} className="w-9 h-9 flex-none push rounded-full bg-[#432019] border-2 border-[#7A3A2C] text-base flex items-center justify-center" onClick={toggleMuted}>{muted ? '🔕' : '🔊'}</button>
                <button className="w-9 h-9 flex-none rounded-full bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF] font-extrabold text-lg push" onClick={() => setShowHelp(true)} title={d.cardGuide}>?</button>
                <span className="hidden sm:block font-bold text-[#D8CDB4] text-sm">{connected}/{MAX_PLAYERS}</span>
              </div>
              <div className={`${PANEL_CLS} px-4 py-1.5 flex items-center gap-3 hard`}>
                <div className="min-w-0">
                  <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                  <div className="flex gap-1 mt-0.5" data-testid="room-code">
                    {pub!.roomCode.split('').map((c, i) => (
                      <span key={i} className="w-7 h-7 sm:w-8 sm:h-9 rounded-lg bg-[#FFFBef] text-[#2B2016] font-extrabold text-lg flex items-center justify-center">{c}</span>
                    ))}
                  </div>
                </div>
                <span className="flex-1" />
                <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=sushi-go&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? `✅ ${d.copied}` : `🔗 ${d.copyLink}`}</button>
              </div>

              <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-4 mt-2">
                <div className={`${PANEL_CLS} p-2.5 text-[#FFF3CF]`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="disp font-extrabold text-xl">{d.players}</h3>
                    <span className="font-bold text-[#D8CDB4] text-sm">{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                  </div>
                  <div className="space-y-1.5 my-2">
                    {pub!.players.map(p => (
                      <div key={p.id} className={`flex items-center gap-2.5 rounded-2xl px-2.5 py-1.5 border-2 ${p.id === joined.playerId ? 'bg-[#2B1512] border-[#F5B02E]' : 'bg-[#2B1512] border-[#7A3A2C]'}`}>
                        <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={36} fallback={<CatAvatar seed={p.id} size={36} />} /></span>
                        <span className="flex-1 min-w-0 font-bold truncate text-sm text-[#FFF3CF]">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{!p.connected && <span className="text-[#FF8A80]"> • {d.offline}</span>}</span>
                        {p.isHost && <span className="flex-none bg-[#F5B02E] text-[#2B2016] text-xs font-extrabold leading-tight rounded-full px-2 py-0.5">{d.host}</span>}
                        {joined.isHost && p.id !== joined.playerId && (
                          <button title={d.kick} aria-label={d.kick}
                            onClick={() => { getNet().kick(p.id); }}
                            className="flex-none w-8 h-8 rounded-full bg-[#7F1D1D] text-[#FF8A80] font-extrabold push">✖</button>)}
                      </div>
                    ))}
                  </div>
                  <button className={`${BTN} bg-[#2B1512] text-[#FF8A80] border-2 border-[#7A3A2C] w-full !py-2`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
                </div>

                {/* Rule options — host only; bare labels, no long subtitles (B-05) */}
                <div className={`${PANEL_CLS} p-2.5 mt-2 lg:mt-0 text-[#FFF3CF]`}>
                  <h3 className="disp font-extrabold text-xl">{d.rulesTitle}{!joined.isHost && <span className="text-sm font-bold text-[#D8CDB4]"> ({d.hostOnlyShort})</span>}</h3>
                  <div className="mt-2 space-y-2">
                    <div>
                      <div className="font-extrabold leading-tight">{d.rulePickSeconds}</div>
                      <div className="flex gap-2 mt-1.5">
                        {([20, 30, 45, 0] as const).map(sec => (
                          <button key={sec} data-testid={`pick-seconds-${sec}`} aria-pressed={pub!.config.pickSeconds === sec}
                            disabled={!joined.isHost}
                            onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { pickSeconds: sec } }); }}
                            className={`disp flex-1 py-2 rounded-2xl font-extrabold hard push disabled:opacity-70 ${pub!.config.pickSeconds === sec ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#2B1512] text-[#FFF3CF] border-2 border-[#7A3A2C]'}`}>{sec === 0 ? d.pickFree : `${sec}s`}</button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 min-w-0 font-extrabold leading-tight">{d.rulePassRight}</div>
                      <button
                        data-testid="toggle-passRightRound2"
                        disabled={!joined.isHost}
                        aria-pressed={pub!.config.passRightRound2}
                        onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { passRightRound2: !pub!.config.passRightRound2 } }); }}
                        className="flex-none min-w-[44px] min-h-[44px] px-1 flex items-center justify-center disabled:opacity-70">
                        <span className={`w-12 h-7 rounded-full border-2 border-[#2B2016] relative transition-colors block ${pub!.config.passRightRound2 ? 'bg-[#22C55E]' : 'bg-[#7A3A2C]'}`}>
                          <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white border-2 border-[#2B2016] transition-all ${pub!.config.passRightRound2 ? 'left-6' : 'left-0.5'}`} />
                        </span>
                      </button>
                    </div>
                  </div>
                  {joined.isHost ? (
                    <>
                      <div className="flex gap-2 mt-2">
                        <button className={`${BTN} btn-amber flex-1`} disabled={connected < MIN_PLAYERS}
                          onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                        <button className="hidden lg:block disp px-4 py-3 rounded-2xl font-extrabold hard push bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF]" onClick={() => setShowHelp(true)}>{d.how}</button>
                      </div>
                      {connected < MIN_PLAYERS && <p className="text-center font-bold text-[#FF8A80] text-xs mt-2">{d.need2}</p>}
                      {connected >= MIN_PLAYERS && <p className="text-center font-bold text-[#D8CDB4] text-xs mt-2 hidden sm:block">{d.stillNeed(MAX_PLAYERS - connected)}</p>}
                    </>
                  ) : (
                    <p className="text-center font-bold text-[#D8CDB4] mt-2">{d.waiting}</p>
                  )}
                </div>
              </div>
              {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'playing' && pub && (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4 lg:min-h-[calc(100dvh-118px)]">
            <div className="min-w-0 lg:flex lg:flex-col lg:min-h-0">
              {/* header: round + direction + pick timer (score lives on the tableau line) */}
              <div className="flex items-center gap-2">
                <h2 className="disp font-extrabold text-2xl leading-none text-[#FFF3CF]">
                  {d.roundOf(pub.round)}
                </h2>
                <span className="font-extrabold text-[#D8CDB4] text-sm whitespace-nowrap">{pub.passDirection === 'left' ? d.passLeft : d.passRight}</span>
                <TimerPill endsAt={pub.pickEndsAt} />
              </div>
              {(() => { const n = pub.players.filter(p => !pub.picksMade.includes(p.id)).length; return n > 0 ? <p className="hidden lg:block font-bold text-sm text-[#D8CDB4] mt-1">{d.stillPicking(n)}</p> : null; })()}

              {/* opponents: avatar, score, tableau chips, picked state */}
              <div className="flex gap-2 overflow-x-auto pb-1 mt-2">
                {others.map(p => {
                  const groups = groupTableau(p.tableau, p.dipped);
                  const picked = pub.picksMade.includes(p.id);
                  return (
                    <div key={p.id} data-testid="opponent" data-player-id={p.id} className={`flex-none rounded-2xl px-2.5 py-1.5 border-2 min-w-[150px] max-w-[220px] ${picked ? 'bg-[#432019] border-[#7A3A2C]' : 'bg-[#432019] border-[#F5B02E]'}`}>
                      <div className="flex items-center gap-2">
                        <span className="relative flex-none">
                          <PlayerAvatar avatarId={p.avatar} size={36} fallback={<CatAvatar seed={p.id} size={36} />} />
                          {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 bg-green-500 text-white text-[10px] rounded-full px-1 shadow">🎙️</span>}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-extrabold text-sm truncate text-[#FFF3CF]">{p.name}{!p.connected ? ` (${d.offline})` : ''}</span>
                          <span className="block font-bold text-xs text-[#D8CDB4]">{d.scoreNow(p.score)} · {d.puddingCount(p.puddingCount)}</span>
                          <span className={`block font-extrabold text-xs ${picked ? 'text-[#22C55E]' : 'text-[#F5B02E]'}`}>{picked ? d.pickedState : d.pickingState}</span>
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {groups.map(g => (
                          <span key={g.kind} className="inline-flex items-center gap-0.5 rounded-full border-2 border-[#2B2016] px-1.5 py-0.5 text-xs font-extrabold text-[#FFF3CF]" style={{ background: CARD_GRADIENTS[g.kind][0] + '55' }}>
                            <SushiArt kind={g.kind} size={16} />
                            ×{g.count}
                            {g.dippedCount > 0 && <span className="text-[#A3E635]">×3</span>}
                          </span>
                        ))}
                        {groups.length === 0 && <span className="font-bold text-xs text-[#D8CDB4]">—</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* my tableau — one slim line while empty (phone fit), mini cards once something is kept */}
              <div className="mt-2">
                {me && me.tableau.length === 0 ? (
                  <p className="font-bold text-sm text-[#D8CDB4]">{d.myTableau} · <span className="text-[#F5B02E]">{d.scoreNow(me.score)}</span> · {d.puddingCount(me.puddingCount)} —</p>
                ) : (
                  <>
                    <div className="flex items-baseline gap-2">
                      <h3 className="disp font-extrabold text-lg text-[#FFF3CF]">{d.myTableau}</h3>
                      <span className="font-bold text-[#D8CDB4] text-sm"><span className="text-[#F5B02E]">{d.scoreNow(me?.score ?? 0)}</span> · {d.puddingCount(me?.puddingCount ?? 0)}{me && me.tableau.length > 0 && ` · ${me.tableau.length} ${d.cards}`}</span>
                    </div>
                    <div className="rounded-2xl border-2 border-dashed border-[#7A3A2C] px-2.5 py-2 mt-1">
                      <div className="flex gap-1.5 overflow-x-auto">
                        {me && groupTableau(me.tableau, me.dipped).map(g => (
                          <span key={g.kind} className="flex-none text-center">
                            <span className="block w-[52px] h-[52px] rounded-xl border-2 border-white/70 overflow-hidden mx-auto flex items-center justify-center" style={{ background: cardGradient(g.kind) }}>
                              <SushiArt kind={g.kind} size={40} />
                            </span>
                            <span className="block disp font-extrabold text-[#F5B02E] text-xs mt-0.5">×{g.count}{g.dippedCount > 0 ? ' · ×3' : ''}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* pick status / hand */}
              <div className="mt-2 lg:mt-auto">
                {iPicked ? (
                  <div data-testid="picked-state" className={`${PANEL_CLS} px-3 py-3 text-center`}>
                    <div className="flex justify-center gap-2">
                      {myPick.cardIds.map(id => {
                        const c = myHand.find(x => x.id === id);
                        return c ? <SushiCard key={id} kind={c.kind} name={cardShort(d, c)} ability={cardHint(d, c)} size="xl" /> : null;
                      })}
                    </div>
                    <div className="disp font-extrabold text-[#FFF3CF] text-xl mt-2">{d.pickedCards(myPick.cardIds.map(id => { const c = myHand.find(x => x.id === id); return c ? cardLabel(d, c) : ''; }).filter(Boolean).join(', '))}</div>
                    <div className="flex justify-center gap-2 mt-3">
                      {pub.players.map(p => {
                        const picked = pub.picksMade.includes(p.id);
                        return (
                          <span key={p.id} className={`relative flex-none rounded-full ring-2 ${picked ? 'ring-[#22C55E]' : 'ring-[#F5B02E]'}`}>
                            <PlayerAvatar avatarId={p.avatar} size={36} fallback={<CatAvatar seed={p.id} size={36} />} />
                          </span>
                        );
                      })}
                    </div>
                    {(() => { const rest = pub.players.filter(p => !pub.picksMade.includes(p.id)); return rest.length > 0 ? <div className="font-bold text-sm text-[#D8CDB4] mt-2">{d.stillPicking(rest.length)} — {d.pickingNow(rest[0].name)}</div> : null; })()}
                    <div className="font-bold text-sm text-[#D8CDB4] mt-1">{d.waitExplain}</div>
                  </div>
                ) : (
                  <>
                    <div className="lg:hidden bg-[#432019] border-2 border-[#A3E635] rounded-2xl px-2.5 py-1.5 flex items-center gap-2">
                      {selectedCard && (
                        <span className="flex-none w-10 h-11 rounded-lg overflow-hidden border-2 border-white/70 flex items-center justify-center" style={{ background: cardGradient(selectedCard.kind) }}><SushiArt kind={selectedCard.kind} size={34} /></span>
                      )}
                      <span className="font-bold text-[13px] flex-1 text-[#FFF3CF] leading-snug">{selectedHint}</span>
                      <button className="flex-none w-9 h-9 rounded-full bg-[#F5B02E] text-[#2B2016] font-extrabold text-lg border-2 border-[#2B2016] push" onClick={() => setShowHelp(true)} title={d.cardGuide}>?</button>
                    </div>
                    {useChop && chopAvailable && (
                      <div className="bg-[#432019] border-2 border-[#F5B02E] rounded-2xl px-3 py-2 mt-2 font-bold text-[13px] text-[#FFF3CF] leading-snug flex items-center gap-2">
                        <span className="flex-none w-9 h-9 rounded-lg overflow-hidden border-2 border-white/70 flex items-center justify-center" style={{ background: cardGradient('chopsticks') }}><SushiArt kind="chopsticks" size={30} /></span>
                        <span>{d.chopInfo(selected.length)}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-4 lg:grid-cols-7 gap-2 mt-2">
                      {myHand.map(c => {
                        const isSelected = selected.includes(c.id);
                        return (
                          <button key={c.id} data-testid="hand-card" data-card-id={c.id} data-kind={c.kind}
                            onClick={() => onCardTap(c)}
                            className={`rounded-xl touch-none cursor-pointer justify-self-center ${isSelected ? 'ring-4 ring-[#F5B02E]' : ''}`}>
                            <SushiCard kind={c.kind} name={cardShort(d, c)} ability={cardHint(d, c)} size="grid" dipped={me?.dipped.includes(c.id)} />
                          </button>
                        );
                      })}
                      {myHand.length === 0 && <p className="font-bold text-[#D8CDB4] py-6 col-span-4">…</p>}
                    </div>
                    <div className="flex gap-2 mt-2 lg:hidden">
                      <button data-testid="confirm-pick-btn" className={`${BTN} btn-amber flex-1 ${confirmReady ? 'anim-turn-glow' : ''}`} disabled={!confirmReady} onClick={doConfirmPick}>
                        {maxSelect === 2 ? d.confirmPick2 : d.confirmPick}
                      </button>
                      {chopAvailable && (
                        <button data-testid="chopsticks-toggle" aria-pressed={useChop} onClick={toggleChop}
                          className={`disp px-5 py-3 rounded-2xl font-extrabold hard push ${useChop ? 'bg-[#0E7C6B] text-white' : 'bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF]'}`}>
                          {d.useChopsticks}{useChop ? ' ✓' : ''}
                        </button>
                      )}
                    </div>
                    {useChop && chopAvailable && (
                      <button className="w-full mt-2 font-bold text-sm text-[#D8CDB4] underline lg:hidden" onClick={toggleChop}>{d.cancelChop}</button>
                    )}
                  </>
                )}
              </div>
              {chatPreviewBar}
            </div>
            {/* laptop right column: selected card + confirm/chop (design); chat opens as a sheet */}
            <div className="hidden lg:flex flex-col gap-3 min-h-0">
              <div className={`${PANEL_CLS} p-3 text-[#FFF3CF]`}>
                <div className="disp font-extrabold text-lg mb-2">{iPicked ? d.pickedTitle : d.selectedCardTitle}</div>
                {(() => {
                  const panelCards = iPicked
                    ? myPick.cardIds.map(id => myHand.find(x => x.id === id)).filter((c): c is Card => !!c)
                    : (selectedCard ? [selectedCard] : []);
                  if (panelCards.length === 0) return <p className="font-bold text-[13px] text-[#D8CDB4] leading-snug">{selectedHint}</p>;
                  return (
                    <>
                      <div className="flex justify-center gap-2">
                        {panelCards.map(c => <SushiCard key={c.id} kind={c.kind} name={cardShort(d, c)} ability={cardAbility(d, c)} size="lg" />)}
                      </div>
                      <p className="font-bold text-[13px] leading-snug mt-2">{iPicked ? d.pickedCards(panelCards.map(c => cardLabel(d, c)).join(', ')) : selectedHint}</p>
                    </>
                  );
                })()}
              </div>
              <button data-testid="confirm-pick-btn-lg" className={`${BTN} btn-amber w-full ${confirmReady ? 'anim-turn-glow' : ''}`} disabled={!confirmReady} onClick={doConfirmPick}>
                {maxSelect === 2 ? d.confirmPick2 : d.confirmPick}
              </button>
              {chopAvailable && (
                <button data-testid="chopsticks-toggle-lg" aria-pressed={useChop} onClick={toggleChop}
                  className={`disp px-5 py-3 rounded-2xl font-extrabold hard push ${useChop ? 'bg-[#0E7C6B] text-white' : 'bg-[#432019] border-2 border-[#7A3A2C] text-[#FFF3CF]'}`}>
                  {d.useChopsticks}{useChop ? ' ✓' : ''}
                </button>
              )}
              {useChop && chopAvailable && (
                <button className="w-full font-bold text-sm text-[#D8CDB4] underline" onClick={toggleChop}>{d.cancelChop}</button>
              )}
              <button className="w-full text-left bg-[#432019] border-2 border-[#7A3A2C] rounded-2xl px-3 py-2.5 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                <span className="font-bold text-sm text-[#D8CDB4] shrink-0">💬 {lastChat ? lastChat.fromName : d.chatTitle}</span>
                {lastChat ? (
                  <span className="font-bold text-sm truncate flex-1 text-[#FFF3CF]">{chatPreview(d, lastChat.text, SUSHI_REACTIONS)}</span>
                ) : (
                  <span className="font-bold text-sm truncate flex-1 text-[#FFF3CF]">{d.chatPh}</span>
                )}
                {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
              </button>
            </div>
          </div>
        )}

        {phase === 'roundEnd' && pub && lastRoundScore && (
          <div className="max-w-md lg:max-w-6xl mx-auto lg:grid lg:grid-cols-[440px_1fr] lg:gap-6">
            {/* Laptop art panel (H5) */}
            <div className="hidden lg:flex flex-col rounded-[28px] border-2 border-[#7A3A2C] p-6 relative overflow-hidden" style={{ background: `radial-gradient(ellipse 90% 45% at 50% 0%, #5C1E0E 0%, ${BG} 65%)` }}>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] text-center">{d.roundOver(pub.round).toUpperCase()}</p>
              <h2 className="disp text-[#FFF3CF] font-extrabold text-4xl leading-tight mt-2 text-center">{d.roundEndPanelTitle}</h2>
              <p className="text-[#F4EFFF] font-bold mt-2 leading-snug text-center">{d.roundEndPanelSub}</p>
              <div className="mt-auto pt-8 h-[132px] overflow-hidden">
                <CardFan d={d} size="md" />
              </div>
            </div>
            <div className="min-w-0 flex flex-col lg:min-h-[calc(100dvh-120px)]">
              <h2 className="disp font-extrabold text-2xl leading-none text-[#FFF3CF]">{d.roundOver(pub.round)}</h2>
              <p className="font-bold text-sm text-[#D8CDB4] mt-1">{d.roundScored}</p>
              <div className={`${PANEL_CLS} !rounded-[28px] p-3 mt-3 text-[#FFF3CF] flex-1 flex flex-col`}>
                <div className="space-y-1.5">
                  {[...pub.players].sort((a, b) => (lastRoundScore.per[b.id]?.total ?? 0) - (lastRoundScore.per[a.id]?.total ?? 0)).map(p => {
                    const b = lastRoundScore.per[p.id];
                    if (!b) return null;
                    const parts: [string, number][] = [['Tempura', b.tempura], ['Sashimi', b.sashimi], ['Maki', b.maki], ['Nigiri', b.nigiri], ['Dumpling', b.dumpling]];
                    const chips = parts.filter(([, v]) => v > 0);
                    return (
                      <div key={p.id} className={`rounded-2xl px-3 py-2 border-2 ${p.id === joined.playerId ? 'bg-[#2B1512] border-[#F5B02E]' : 'bg-[#2B1512] border-[#7A3A2C]'}`}>
                        <div className="flex items-center gap-2.5">
                          <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={36} fallback={<CatAvatar seed={p.id} size={36} />} /></span>
                          <span className="flex-1 min-w-0">
                            <span className="block font-extrabold truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                            <span className="block font-bold text-xs text-[#D8CDB4]">{d.puddingKept(p.puddingCount)}</span>
                          </span>
                          <span className="text-right flex-none">
                            <span className="block disp font-extrabold text-2xl text-[#F5B02E] leading-none">+{b.total}</span>
                            <span className="block font-extrabold text-[10px] tracking-wide text-[#D8CDB4]">{d.thisRound}</span>
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {chips.map(([label, v]) => (
                            <span key={label} className="inline-flex items-center rounded-full bg-[#432019] border border-[#7A3A2C] px-2 py-0.5 text-xs font-extrabold text-[#FFF3CF]">{label} +{v}</span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="font-bold text-sm text-[#D8CDB4] leading-snug mt-3">{d.makiFoot(makiFirstNames, makiSecondNames, makiSecondPts, makiTiedNames, makiTiedPts)}</p>
                <div className="mt-auto pt-3">
                  {joined.isHost ? (
                    <button data-testid="next-round-btn" className={`${BTN} btn-amber w-full`} onClick={() => getNet().nightAction('nextRound')}>{pub.round >= 3 ? d.seeResults : d.nextRound(pub.round + 1)}</button>
                  ) : (
                    <p className="text-center font-bold text-[#D8CDB4]">{pub.round >= 3 ? d.waitingHostResults : d.waitingHostNext}</p>
                  )}
                </div>
              </div>
              {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'results' && pub && (
          <div className="relative">
            <Confetti />
            <div className="relative max-w-md lg:max-w-5xl mx-auto lg:grid lg:grid-cols-[1fr_1.25fr] lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-120px)]">
              <div className="text-center">
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.finalResults}</p>
                <div className="flex justify-center mt-2"><IcoCrown size={56} /></div>
                <div className="flex justify-center mt-1"><span className="rounded-full ring-4 ring-[#F5B02E]"><PlayerAvatar avatarId={pub.players.find(x => (pub.winners ?? []).includes(x.id))?.avatar} size={104} fallback={<CatAvatar seed={pub.winners?.[0] ?? 'w'} size={104} />} /></span></div>
                <h2 className="disp font-extrabold text-2xl lg:text-3xl mt-2 text-[#FFF3CF]">
                  {(pub.winners ?? []).map(playerName).join(' · ')} {d.winner}
                </h2>
                <p className="text-[#D8CDB4] font-bold text-sm lg:text-base mt-0.5">{(pub.winners ?? []).length > 1 ? d.sharedWin : d.winnerSub}</p>
                <p className="inline-block mt-2 rounded-full border-2 border-[#7A3A2C] bg-[#432019] px-3 py-1 font-bold text-sm text-[#FFF3CF]">{d.tieBreak}</p>
              </div>
              <div className="mt-4 lg:mt-0 text-left">
                <div className="space-y-1.5">
                  {rankings.map((p, i) => {
                    const pud = pub.puddingScores[p.id] ?? 0;
                    const pudMax = Math.max(0, ...pub.players.map(x => pub.puddingScores[x.id] ?? 0));
                    const pudNote = pud > 0 ? d.puddingBonus(pud) : pud < 0 ? d.puddingPenalty(pud) : (pudMax > 0 && p.puddingCount > 0 ? d.pudMid : '');
                    return (
                      <div key={p.id} className={`flex items-center gap-2.5 rounded-2xl px-3 py-2 border-2 ${i === 0 ? 'bg-[#432019] border-[#F5B02E]' : 'bg-[#432019] border-[#7A3A2C]'} text-[#FFF3CF]`}>
                        <span className="disp font-extrabold text-lg w-5 text-center flex-none text-[#F5B02E]">{i + 1}</span>
                        <PlayerAvatar avatarId={p.avatar} size={32} fallback={<CatAvatar seed={p.id} size={32} />} />
                        <span className="flex-1 min-w-0">
                          <span className="block font-extrabold truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                          <span className="block font-bold text-[13px] text-[#D8CDB4] truncate">
                            {d.puddingN(p.puddingCount)}
                            {pudNote && <span className={pud > 0 ? ' text-[#22C55E]' : pud < 0 ? ' text-[#FF8A80]' : ''}> · {pudNote}</span>}
                          </span>
                        </span>
                        <span className="disp font-extrabold text-2xl flex-none text-[#FFF3CF]">{p.score}</span>
                      </div>
                    );
                  })}
                </div>
                {joined.isHost ? (
                  <div className="flex gap-2 mt-3">
                    <button className={`${BTN} btn-amber flex-1`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                    <button className={`${BTN} bg-[#2B1512] border-2 border-[#7A3A2C] text-[#FFF3CF] flex-1`} onClick={() => getNet().playAgain()}>{d.backLobby}</button>
                  </div>
                ) : (
                  <p className="text-center font-bold text-[#D8CDB4] mt-3">{d.waiting}</p>
                )}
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
