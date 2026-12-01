/* ---------- Real-card style (Claude design files, Nov 2026): a colored
 *  frame, header band with a small badge + name, a 3D art window, an
 *  ability box, and the name upside-down at the bottom-right — like a
 *  physical card. The art is generated 3D (platform/art.ts); the tiny
 *  badge glyphs below are only the header mark, never the main image. */
import { CAT_ART, ROLE_ART, avatarSrc, getAvatar } from './art';

const CARD_SHADOW = '0 3px 0 rgba(43,32,22,0.9), 0 10px 22px rgba(0,0,0,0.35)';

/** Tiny header glyph for a Mèo Nổ kind (same shapes as the old CardIcon). */
export function KindGlyph({ kind, size = 14 }: { kind: string; size?: number }) {
  const ink = '#FFFBef';
  const sw = 6;
  const common = { width: size, height: size, viewBox: '0 0 100 100', 'aria-hidden': true } as const;
  if (kind === 'defuse') return (<svg {...common}><path d="M50 8 L86 22 V52 Q86 76 50 92 Q14 76 14 52 V22 Z" fill="none" stroke={ink} strokeWidth={sw + 2} strokeLinejoin="round" /><path d="M34 50 L46 62 L68 36" fill="none" stroke={ink} strokeWidth={sw + 2} strokeLinecap="round" strokeLinejoin="round" /></svg>);
  if (kind === 'nope') return (<svg {...common}><circle cx="50" cy="50" r="36" fill="none" stroke={ink} strokeWidth={sw + 2} /><path d="M24 24 L76 76" stroke={ink} strokeWidth={sw + 2} strokeLinecap="round" /></svg>);
  if (kind === 'skip') return (<svg {...common}><path d="M28 22 L62 50 L28 78 Z" fill={ink} strokeLinejoin="round" /><rect x="66" y="22" width="10" height="56" rx="4" fill={ink} /></svg>);
  if (kind === 'shuffle') return (<svg {...common}><g fill="none" stroke={ink} strokeWidth={sw + 1} strokeLinecap="round" strokeLinejoin="round"><path d="M14 30 H52 Q66 30 72 44" /><path d="M14 70 H52 Q66 70 72 56" /><path d="M64 36 L76 44 L64 52" /><path d="M64 48 L76 56 L64 64" /><path d="M22 30 Q40 50 22 70" opacity="0.7" /></g></svg>);
  if (kind === 'peek') return (<svg {...common}><path d="M8 50 Q50 8 92 50 Q50 92 8 50 Z" fill="none" stroke={ink} strokeWidth={sw + 1} strokeLinejoin="round" /><circle cx="50" cy="50" r="18" fill={ink} /><circle cx="50" cy="50" r="7" fill="#0891B2" /></svg>);
  if (kind === 'attack') return (<svg {...common}><path d="M56 6 L18 56 H42 L38 94 L78 40 H52 Z" fill={ink} strokeLinejoin="round" /></svg>);
  if (kind === 'favor') return (<svg {...common}><rect x="18" y="38" width="64" height="48" rx="6" fill="none" stroke={ink} strokeWidth={sw + 1} /><path d="M18 52 H82 M50 38 V86" stroke={ink} strokeWidth={sw + 1} /><path d="M50 38 Q30 12 20 26 Q16 40 50 38 Q70 12 80 26 Q84 40 50 38" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" /></svg>);
  if (kind === 'exploding') return (<svg {...common}><circle cx="48" cy="58" r="32" fill={ink} /><path d="M66 34 Q78 18 88 14" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" /><circle cx="89" cy="13" r="6" fill="#F5B02E" stroke={ink} strokeWidth="3" /><path d="M36 52 l10 10 M46 52 l-10 10" stroke="#2B2016" strokeWidth="4" strokeLinecap="round" /><path d="M38 74 q10 6 20 0" stroke="#2B2016" strokeWidth="4" fill="none" strokeLinecap="round" /></svg>);
  return (<svg {...common}><path d="M24 42 L16 12 L46 24 Z" fill={ink} stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" /><path d="M76 42 L84 12 L54 24 Z" fill={ink} stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" /><circle cx="50" cy="56" r="33" fill={ink} stroke="#2B2016" strokeWidth="3" /><circle cx="38" cy="52" r="4.5" fill="#2B2016" /><circle cx="62" cy="52" r="4.5" fill="#2B2016" /><path d="M45 66 h10 l-5 6 Z" fill="#F2728C" stroke="#2B2016" strokeWidth="1.6" strokeLinejoin="round" /></svg>);
}

export const MEO_CARD_COLORS: Record<string, string> = {
  defuse: 'linear-gradient(165deg,#10B981,#065F46)', nope: 'linear-gradient(165deg,#8B5CF6,#4C1D95)', skip: 'linear-gradient(165deg,#3B82F6,#1E3A8A)', shuffle: 'linear-gradient(165deg,#6B7280,#374151)',
  peek: 'linear-gradient(165deg,#22B8D8,#0E5A76)', attack: 'linear-gradient(165deg,#FB923C,#B83C0B)', favor: 'linear-gradient(165deg,#F472B6,#9D174D)', cat: 'linear-gradient(165deg,#E69A3B,#8A4B0F)', exploding: 'linear-gradient(165deg,#4B5563,#0B0F19)',
};

/** Curved fan hand (Claude design v47, shared by Mèo Nổ + Uno): cards
 *  overlap and rotate around a pivot below the hand. `W` = card width,
 *  `availW` = measured fan width, `per` = degrees per step from center,
 *  `k` = vertical curve. The selected card lifts, straightens and grows;
 *  hover lifts a touch more. Returns per-card {ml, rot, ty, sc, z} to apply
 *  as margin-left + `transform: translateY(ty) rotate(rot) scale(sc)` with
 *  `transform-origin: 50% 130%`. */
export function fanLayout(n: number, W: number, availW: number, selIdx: number | null, per: number, k: number, cardH: number) {
  if (n <= 0) return [] as { ml: number; rot: number; ty: number; sc: number; z: number }[];
  if (n === 1) return [{ ml: 0, rot: 0, ty: 0, sc: 1, z: 1 }];
  const mid = (n - 1) / 2;
  /* A card rotated around a pivot 30% BELOW its bottom swings its top
   * corner far sideways: the outer cards' boxes extend past their layout
   * boxes by ~1.3H·sinθ + (W/2)(1−cosθ) per side — for Uno that is
   * ~30px, not the ~(boxW−W)/2 ≈ 10px a centred-rotation estimate gives.
   * Without room for it the page scrolls sideways on phones (measured
   * Uno table scrollWidth 406 on a 390px viewport). So the row is
   * narrowed by twice that sideways swing. */
  const maxRot = (mid * per * Math.PI) / 180;
  const extra = 1.3 * cardH * Math.sin(maxRot) + (W / 2) * (1 - Math.cos(maxRot));
  const step = Math.min(W * 0.92, (availW - 2 * extra - W) / (n - 1));
  return Array.from({ length: n }, (_, i) => {
    const off = i - mid, sel = i === selIdx;
    return {
      ml: i === 0 ? 0 : Math.round(step - W),
      rot: sel ? 0 : +(off * per).toFixed(2),
      /* The design's -46 lift + 1.12 scale lifts the card over the detail
       *  bar above the fan (scale about the 130% pivot adds ~26px). The
       *  design's own render only lifts ~13px — so -20 / 1.06 is the
       *  honest version that stays inside the frame. Edge drop is capped
       *  at 11px so a big hand never pushes the table past one screen. */
      ty: sel ? -20 : Math.min(Math.round(off * off * k), 11),
      sc: sel ? 1.06 : 1,
      z: sel ? 60 : i + 1,
    };
  });
}
/** Frame height for a fan: lift room (36) + card height + deepest edge drop. */
export function fanFrameH(n: number, cardH: number, k: number) {
  if (n <= 1) return cardH + 36;
  const mid = (n - 1) / 2;
  return 36 + cardH + Math.min(Math.round(mid * mid * k), 11);
}

/** A Mèo Nổ card in the real-card style. `name`/`ability` come from i18n
 *  (card names stay English per Hải Anh's v40 decision). Cat cards show
 *  their NAME ONLY — no ability box on the card; the ability text lives
 *  in the HelpModal card guide. `hideAbility` is for the hand fan: an
 *  unselected fan card shows only a narrow strip, so its ability box is
 *  always cut mid-sentence by the neighbour (v58.1 complaint 1) — hide
 *  it there and show it only when the card is selected/hovered, when it
 *  pops above the fan and the box is fully readable. The box allows 3
 *  lines (v60 hotfix): the longest abilities need a 3rd line at md/sm
 *  width, and a 2-line clamp cut Defuse mid-word on phones. */
export function MeoCard({ kind, name, ability, size = 'md', tint, hideAbility = false, hideBottomName = false, tag }: {
  kind: string; name: string; ability: string; size?: 'sm' | 'md' | 'lg'; tint?: string; hideAbility?: boolean; hideBottomName?: boolean; tag?: string;
}) {
  const w = size === 'lg' ? 'w-[118px]' : size === 'sm' ? 'w-[72px]' : 'w-[100px]';
  const artH = size === 'lg' ? 'h-[92px]' : size === 'sm' ? 'h-[58px]' : 'h-[72px]';
  // "Exploding Kitten" (16 chars) truncated to "EXPLODING…" in the 118px
  // lg header (H-3): let long names wrap to 2 lines instead of truncating.
  const nameCls = size === 'sm' ? 'text-[10px]' : size === 'lg' ? 'text-[10px]' : 'text-[11px]';
  const abCls = size === 'sm' ? 'text-[9px] leading-[1.15]' : 'text-[10px] leading-[1.25]';
  const color = tint ?? MEO_CARD_COLORS[kind] ?? '#8A7B63';
  return (
    <span className={`relative inline-flex flex-none flex-col overflow-hidden rounded-xl border-[3px] border-[#2B2016] ${w}`} style={{ background: color, boxShadow: CARD_SHADOW }}>
      <span className="flex items-center gap-1 px-1.5 pt-1 pb-0.5">
        <span className="flex-none w-[18px] h-[18px] rounded-full bg-white/25 border border-white/60 flex items-center justify-center"><KindGlyph kind={kind} size={12} /></span>
        <span className={`disp font-extrabold text-white uppercase tracking-wide line-clamp-2 leading-[1.1] ${nameCls}`}>{name}</span>
      </span>
      <span className={`relative block mx-1.5 rounded-lg overflow-hidden border-2 border-white/70 ${artH}`}>
        <img src={CAT_ART[kind] ?? CAT_ART.cat} alt={name} className="w-full h-full object-cover" draggable={false} />
      </span>
      {kind !== 'cat' && !hideAbility && (
        <span className={`mx-1.5 mt-1 mb-1 rounded-md bg-[#FFFBef] text-[#2B2016] font-bold text-center px-1 py-0.5 line-clamp-3 ${abCls}`}>{ability}</span>
      )}
      {kind !== 'cat' && hideAbility && tag && (
        <span className="mx-0 mt-1 mb-1 rounded-r-md bg-[#FFFBef] text-[#2B2016] font-bold text-left pl-1 pr-1.5 py-0.5 text-[8px] leading-[1.25] whitespace-nowrap">{tag}</span>
      )}
      {size !== 'sm' && !hideBottomName && (
        <span className="block text-right pr-1.5 pb-0.5 text-[9px] font-extrabold text-white/75 uppercase tracking-wide" style={{ transform: 'rotate(180deg)', transformOrigin: 'center' }}>{name}</span>
      )}
    </span>
  );
}

/** A secret role card (Chuột Phô Mai / Ma Sói reveal), same card language.
 *  Design gradients (Ma Sói "Các lá vai" board, 165deg) + the design's
 *  white gloss sheen (115deg, .34) over the whole card. Roles without a
 *  design gradient fall back to the passed flat color + gloss. */
const ROLE_GRADIENTS: Record<string, string> = {
  wolf: 'linear-gradient(165deg,#B91C1C,#3B0A0A)',
  villager: 'linear-gradient(165deg,#22A55A,#14532D)',
  seer: 'linear-gradient(165deg,#8B5CF6,#312E81)',
  hunter: 'linear-gradient(165deg,#84CC16,#3F6212)',
};
/** Per-role header badge for RoleCard (2026-12-01 cleanup: the generic
 *  ◉ text glyph became a role-specific mark in the KindGlyph idiom —
 *  a role card's badge must read as ITS role, never a generic dot). */
export function RoleGlyph({ artKey, size = 20 }: { artKey: string; size?: number }) {
  const ink = '#FFFBef';
  const sw = 7;
  const common = { width: size, height: size, viewBox: '0 0 100 100', 'aria-hidden': true } as const;
  if (artKey === 'wolf') return (<svg {...common}><path d="M64 10 A42 42 0 1 0 90 64 A33 33 0 0 1 64 10 Z" fill={ink} strokeLinejoin="round" /></svg>);
  if (artKey === 'seer') return (<svg {...common}><path d="M8 50 Q50 8 92 50 Q50 92 8 50 Z" fill="none" stroke={ink} strokeWidth={sw} strokeLinejoin="round" /><circle cx="50" cy="50" r="17" fill={ink} /><circle cx="50" cy="50" r="7" fill="#312E81" /></svg>);
  if (artKey === 'guardian') return (<svg {...common}><path d="M50 8 L86 22 V52 Q86 76 50 92 Q14 76 14 52 V22 Z" fill="none" stroke={ink} strokeWidth={sw + 1} strokeLinejoin="round" /><path d="M34 50 L46 62 L68 36" fill="none" stroke={ink} strokeWidth={sw + 1} strokeLinecap="round" strokeLinejoin="round" /></svg>);
  if (artKey === 'witch') return (<svg {...common}><path d="M42 10 h16 M46 10 v22 L30 62 a20 20 0 1 0 40 0 L54 32 V10" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" /><circle cx="44" cy="66" r="5" fill={ink} /><circle cx="58" cy="74" r="3.5" fill={ink} /></svg>);
  if (artKey === 'hunter') return (<svg {...common}><path d="M16 28 Q50 52 84 28" fill="none" stroke={ink} strokeWidth={sw + 1} strokeLinecap="round" /><path d="M16 28 L84 28 M50 28 V82" stroke={ink} strokeWidth={sw} strokeLinecap="round" /><path d="M40 74 L50 88 L60 74" fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" /></svg>);
  if (artKey === 'thief') return (<svg {...common}><path d="M10 38 Q50 24 90 38 Q88 62 66 64 Q56 64 50 56 Q44 64 34 64 Q12 62 10 38 Z" fill={ink} strokeLinejoin="round" /><circle cx="34" cy="46" r="5.5" fill="#2B2016" /><circle cx="66" cy="46" r="5.5" fill="#2B2016" /></svg>);
  if (artKey === 'mouse') return (<svg {...common}><path d="M12 72 L88 72 L88 34 Q50 50 12 72 Z" fill={ink} strokeLinejoin="round" /><circle cx="66" cy="58" r="7" fill="#2B2016" opacity="0.35" /><circle cx="42" cy="64" r="4.5" fill="#2B2016" opacity="0.35" /><circle cx="80" cy="46" r="4" fill="#2B2016" opacity="0.35" /></svg>);
  return (<svg {...common}><path d="M78 14 Q34 20 22 58 Q18 78 22 86 Q30 82 48 76 Q84 62 80 18 Q80 14 78 14 Z" fill="none" stroke={ink} strokeWidth={sw} strokeLinejoin="round" /><path d="M26 82 Q44 52 72 24" fill="none" stroke={ink} strokeWidth={sw - 1} strokeLinecap="round" /></svg>);
}
export function RoleCard({ color, title, sub, artKey, ability, size = 'md' }: {
  color: string; title: string; sub: string; artKey: string; ability: string; size?: 'md' | 'lg';
}) {
  const w = size === 'lg' ? 'w-[240px]' : 'w-[200px]';
  const bg = ROLE_GRADIENTS[artKey] ?? color;
  return (
    <span className={`relative inline-flex flex-none flex-col overflow-hidden rounded-2xl border-4 border-white ${w}`} style={{ background: bg, boxShadow: CARD_SHADOW }}>
      <span className="flex items-center gap-2 px-3 pt-2.5 pb-1.5">
        <span className="flex-none w-8 h-8 rounded-full bg-white/25 border-2 border-white/70 flex items-center justify-center"><RoleGlyph artKey={artKey} size={20} /></span>
        <span className="min-w-0">
          <span className="block disp font-extrabold text-white text-lg leading-none uppercase tracking-wide truncate">{title}</span>
          <span className="block font-bold text-white/85 text-[11px] tracking-[0.14em] uppercase mt-0.5">{sub}</span>
        </span>
      </span>
      <span className="block mx-2.5 rounded-xl overflow-hidden border-2 border-white/80 aspect-[3/2]">
        <img src={ROLE_ART[artKey] ?? ROLE_ART.villager} alt={title} className="w-full h-full object-cover" draggable={false} />
      </span>
      <span className="block mx-2.5 mt-2 mb-2.5 rounded-xl bg-[#FFFBef] text-[#2B2016] font-bold text-center text-[13px] leading-snug px-2.5 py-2">{ability}</span>
      {/* No rotated bottom name strip: on a secret reveal card (one
          viewer, held upright) the duplicated upside-down title read as
          a defect — Vietnamese diacritics pointed down and clipped on
          the card's bottom edge (Ma Sói reveal, 2026-12-01). The title
          already sits large at the top. */}
      <span className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(115deg, rgba(255,255,255,.34), rgba(255,255,255,0) 55%)' }} />
    </span>
  );
}

/** A player's avatar: their picked 3D animal when synced (player.avatar),
 *  otherwise the game-local fallback avatar passed in. */
export function PlayerAvatar({ avatarId, size = 40, fallback }: {
  avatarId?: string | null; size?: number; fallback: React.ReactNode;
}) {
  if (avatarId && AVATARS_HAS(avatarId)) {
    return <img src={avatarSrc(avatarId)} alt="" width={size} height={size} className="rounded-full border-2 border-[#2B2016] object-cover flex-none" style={{ width: size, height: size }} draggable={false} />;
  }
  return <>{fallback}</>;
}
function AVATARS_HAS(id: string) {
  return ['cat-orange', 'cat-grey', 'mouse', 'fox', 'wolf', 'bear', 'rabbit', 'panda', 'frog', 'owl', 'pig', 'dog'].includes(id);
}

/** My own picked avatar (local choice, for the Hub corner / my cells). */
export function MyAvatar({ size = 40 }: { size?: number }) {
  const a = getAvatar();
  return <img src={avatarSrc(a.animal)} alt="" width={size} height={size} className="rounded-full border-2 border-[#2B2016] object-cover flex-none" style={{ width: size, height: size, background: a.bg }} draggable={false} />;
}

/** A notice that stays until the player taps "Đã hiểu" (design MN3/Uno3):
 *  important news must never auto-dismiss while the player is reading. */
export function NoticeBanner({ text, ackLabel, onAck, tone = 'amber' }: {
  text: string; ackLabel: string; onAck: () => void; tone?: 'amber' | 'red';
}) {
  const box = tone === 'red'
    ? 'bg-[#2B1214] border-[#C23B32] text-[#FCA5A5]'
    : 'bg-[#FFF3CF] border-[#F5B02E] text-[#2B2016]';
  return (
    <div className={`mt-2 border-2 rounded-2xl px-3 py-2 flex items-center gap-2 ${box}`} role="alert">
      {/* v60 emoji sweep: the lightning-bolt prefix was decoration — the
          amber/red box + "Đã hiểu" button already signal importance. */}
      <span className="font-bold text-sm flex-1 leading-snug">{text}</span>
      <button className="disp flex-none px-3 py-2 min-h-[44px] rounded-xl font-extrabold bg-[#F5B02E] text-[#2B2016] border-2 border-[#2B2016] push text-sm" onClick={onAck}>{ackLabel}</button>
    </div>
  );
}
