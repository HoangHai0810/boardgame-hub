// Sảnh Board Game — the platform front door. One card per game in the
// registry; live games open, the rest are visible placeholders so the
// platform direction is obvious before the next game lands.
// v58 compact hub (Hải Anh: minimal text, one screen, no scroll): header is
// ONE row (logo + avatar/lang, no kicker/hero/subtitle); laptop banners
// 120px; phone is compact 2-column tiles (art + name + players·minutes —
// no long tag, no "Chơi ngay" button). NO "ĐANG MỞ" / "ĐANG CHƠI ĐƯỢC"
// pills (repeated identical labels, removed by order 2026-11-28).
// v60 Hub effects: tiles stagger in 60ms apart (motion.stagger), hover
// lifts 6px + shadow (.lift-6), tapping a tile slides the whole hall
// left and fades (anim-hub-exit, 350ms) before the game loads, with a
// pop cue + tap haptic — both silenced by the shared ct_muted flag.
// Design files (Sảnh thiết kế lại, 2 live games only) were checked:
// their hero ("Chọn game nào?" + subtitle), "ĐANG CHƠI ĐƯỢC" badges,
// long tags and "Chơi ngay" buttons are all superseded by the later
// PO orders above, so they stay out — the Hub keeps the design's
// palette, cream tiles and art banners.
import { useState } from 'react';
import { t, Lang } from './i18n';
import { stagger, prefersReducedMotion, haptic } from './motion';
import { sfx, ensureCtx } from '../transport/sound';
import { CheeseWedge, MouseAvatar, WolfAvatar, CatAvatar } from './avatars';
import AvatarPicker from './AvatarPicker';
import { MyAvatar } from './GameCard';
import { CAT_ART, HUB_ART, ROLE_ART } from './art';

function playUrl(id: string) {
  const q = new URLSearchParams(location.search);
  q.set('game', id);
  return location.pathname + '?' + q.toString();
}

const CHIP_DARK = 'inline-block bg-[#23233F] text-[#B9BCE0] text-xs font-bold rounded-full px-2.5 py-1 border border-[#3D3D63]';

/** Uno = two overlapping cards; Spy = an eye. Flat lavender line icons for
 *  the dark coming-soon cards. */
function UnoIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <rect x="14" y="22" width="52" height="68" rx="10" fill="none" stroke="#B9BCE0" strokeWidth="6" transform="rotate(-8 40 56)" />
      <rect x="36" y="14" width="52" height="68" rx="10" fill="#F5B02E" stroke="#2B2016" strokeWidth="3" transform="rotate(8 62 48)" />
      <text x="62" y="62" textAnchor="middle" fontSize="30" fontWeight="800" fill="#2B2016" transform="rotate(8 62 48)">7</text>
    </svg>
  );
}
function SpyIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <path d="M8 50 Q50 12 92 50 Q50 88 8 50 Z" fill="none" stroke="#B9BCE0" strokeWidth="6" strokeLinejoin="round" />
      <circle cx="50" cy="50" r="18" fill="none" stroke="#B9BCE0" strokeWidth="6" />
      <circle cx="50" cy="50" r="7" fill="#B9BCE0" />
    </svg>
  );
}
/** Love Letter = a sealed envelope. Flat line icon, readable at 44px. */
function LetterIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <rect x="12" y="26" width="76" height="52" rx="8" fill="#FFF3CF" stroke="#2B2016" strokeWidth="3" />
      <path d="M14 30 L50 58 L86 30" fill="none" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="50" cy="56" r="11" fill="#D63A6B" stroke="#2B2016" strokeWidth="3" />
      <path d="M50 61 C46 58 44 55 44 52 C44 49 47 48 50 50 C53 48 56 49 56 52 C56 55 54 58 50 61 Z" fill="#FFF3CF" />
    </svg>
  );
}
/** Coup = a gold crown. Flat line icon, readable at 44px. */
function CoupIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <path d="M16 66 L24 30 L38 50 L50 24 L62 50 L76 30 L84 66 Z" fill="#C99327" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <rect x="16" y="66" width="68" height="12" rx="4" fill="#C99327" stroke="#2B2016" strokeWidth="3" />
      <circle cx="50" cy="72" r="4" fill="#C23B32" stroke="#2B2016" strokeWidth="2" />
    </svg>
  );
}
/** Sushi Go! = a salmon nigiri on rice. Flat icon, readable at 44px. */
function SushiIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <rect x="14" y="58" width="72" height="26" rx="8" fill="#FFFBEB" stroke="#D6C9A8" strokeWidth="3" />
      <path d="M20 64 h60 M20 72 h60 M20 80 h60" stroke="#E5DCC0" strokeWidth="2" />
      <rect x="12" y="34" width="76" height="26" rx="11" fill="#FB923C" stroke="#B45309" strokeWidth="3" />
      <path d="M28 38 L36 58 M48 38 L56 58 M68 38 L76 58" stroke="#FFEDD5" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Saboteur = a pickaxe over gold. Flat icon, readable at 44px. */
function SaboteurIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <path d="M14 30 Q50 8 86 30 Q82 40 72 34 Q50 20 28 34 Q18 40 14 30 Z" fill="#9CA3AF" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <rect x="45" y="32" width="10" height="56" rx="4" fill="#B45309" stroke="#2B2016" strokeWidth="3" transform="rotate(-12 50 60)" />
      <circle cx="68" cy="76" r="11" fill="#FFD34D" stroke="#B45309" strokeWidth="3" />
      <circle cx="82" cy="82" r="7" fill="#F5B02E" stroke="#B45309" strokeWidth="2" />
    </svg>
  );
}

/** The Resistance = a mask over a mission slot. Flat icon, readable at 44px. */
function ResistanceIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <rect x="12" y="14" width="76" height="30" rx="8" fill="#2E7CD6" stroke="#2B2016" strokeWidth="3" />
      <path d="M30 29 L38 37 L50 25" fill="none" stroke="#FFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M62 23 L74 35 M74 23 L62 35" stroke="#FFF" strokeWidth="4" strokeLinecap="round" />
      <path d="M22 62 Q50 46 78 62 L76 76 Q70 84 50 84 Q30 84 24 76 Z" fill="#1B2A45" stroke="#2B2016" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="40" cy="68" r="4" fill="#F5B02E" />
      <circle cx="60" cy="68" r="4" fill="#F5B02E" />
    </svg>
  );
}

/** Wavelength = a semicircle dial with target wedges. Flat icon, readable at 44px. */
function WavelengthIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <path d="M8 82 A42 42 0 0 1 92 82 Z" fill="#FFF6E0" stroke="#2B2016" strokeWidth="3" />
      <path d="M38 44 A42 42 0 0 1 62 44 L56 66 A26 26 0 0 0 44 66 Z" fill="#E4572E" stroke="#2B2016" strokeWidth="2" />
      <path d="M62 44 A42 42 0 0 1 74 52 L64 70 A26 26 0 0 0 56 66 Z" fill="#F2A03D" stroke="#2B2016" strokeWidth="2" />
      <path d="M26 52 A42 42 0 0 1 38 44 L44 66 A26 26 0 0 0 36 70 Z" fill="#F2A03D" stroke="#2B2016" strokeWidth="2" />
      <line x1="50" y1="82" x2="66" y2="46" stroke="#C23B32" strokeWidth="5" strokeLinecap="round" />
      <circle cx="50" cy="82" r="5" fill="#2B2016" />
      <circle cx="66" cy="46" r="4.5" fill="#C23B32" stroke="#FFF6E0" strokeWidth="1.6" />
    </svg>
  );
}

/** Uno banner = two overlapping cards (design: "hai lá bài Uno"). */
function UnoBanner() {
  const card = (bg: string, sym: string, rot: string, ml: string) => (
    <span className={`relative inline-flex flex-none w-[54px] h-[78px] rounded-lg border-[3px] border-white items-center justify-center ${rot} ${ml}`} style={{ background: bg, boxShadow: '0 3px 0 rgba(43,32,22,0.9)' }}>
      <span className="absolute inset-x-[6px] top-1/2 -translate-y-1/2 h-[46%] bg-white rounded-[50%] rotate-[-24deg]" />
      <span className="relative disp font-extrabold text-2xl" style={{ color: bg }}>{sym}</span>
    </span>
  );
  return (
    <span className="inline-flex items-center">
      {card('#C23B32', '7', 'rotate-[-10deg]', '')}
      {card('#F5B02E', '+2', 'rotate-[10deg] translate-y-1', '-ml-2')}
    </span>
  );
}

export default function Hub() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const d = t(lang);
  const setL = (l: Lang) => { localStorage.setItem('ct_lang', l); setLang(l); };
  const [showAvatar, setShowAvatar] = useState(false);
  const myName = sessionStorage.getItem('ct_name') || '';
  // v60: tap = slide transition. Plain left-click plays the exit slide
  // (350ms) then navigates; reduced motion / modifier-clicks / middle
  // click navigate immediately, so the link never gets slower or stuck.
  const [leaving, setLeaving] = useState(false);
  const muted = (() => { try { return localStorage.getItem('ct_muted') === '1'; } catch { return false; } })();
  const goTo = (e: React.MouseEvent, id: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (leaving) return;
    try { ensureCtx(); } catch { /* audio is best-effort */ }
    sfx('pop', muted);
    haptic('tap', muted);
    if (prefersReducedMotion()) { location.href = playUrl(id); return; }
    setLeaving(true);
    window.setTimeout(() => { location.href = playUrl(id); }, 240);
  };
  const live = [
    {
      id: 'cheese-thief', name: d.cheeseName, tag: d.cheeseTag, tagWide: d.cheeseTagWide, tagWideFull: d.cheeseTagWideFull ?? d.cheeseTagWide,
      color: '#F5B02E', min: 4, max: 8, minsMobile: 10, minsWide: 10,
      hubArt: HUB_ART.cheese,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#F5E9C8] border-2 border-[#2B2016] flex-none"><MouseAvatar seed="hub-thief" size={48} state="thief" /></span>,
      bannerIcon: <CheeseWedge size={72} />,
      bannerArt: ROLE_ART.thief,
    },
    {
      id: 'ma-soi', name: d.wolfName, tag: d.wolfTag, tagWide: d.wolfTagWide, tagWideFull: d.wolfTagWideFull ?? d.wolfTagWide,
      color: '#C23B32', min: 6, max: 12, minsMobile: 20, minsWide: 20,
      hubArt: HUB_ART.wolf,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#E8E8E8] border-2 border-[#2B2016] flex-none"><WolfAvatar seed="hub-wolf" size={48} state="wolf" /></span>,
      bannerIcon: <WolfAvatar seed="hub-wolf" size={72} state="wolf" />,
      bannerArt: ROLE_ART.wolf,
    },
    {
      id: 'uno', name: d.unoName, tag: d.unoTag, tagWide: d.unoTagWide, tagWideFull: d.unoTagWide,
      color: '#2E7CD6', min: 2, max: 10, minsMobile: 15, minsWide: 15,
      hubArt: HUB_ART.uno,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#15122B] border-2 border-[#2B2016] flex-none"><UnoIcon size={44} /></span>,
      bannerIcon: <UnoBanner />,
      bannerArt: undefined,
    },
    {
      id: 'meo-no', name: d.meoName, tag: d.meoTag, tagWide: d.meoTagWide, tagWideFull: d.meoTagWideFull ?? d.meoTagWide,
      color: '#F08A1D', min: 2, max: 5, minsMobile: 10, minsWide: 10,
      hubArt: HUB_ART.meo,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#F5E9C8] border-2 border-[#2B2016] flex-none"><CatAvatar seed="hub-cat" size={48} /></span>,
      bannerIcon: <CatAvatar seed="hub-cat" size={72} />,
      bannerArt: CAT_ART.exploding,
    },
    {
      id: 'gian-diep', name: d.spyName, tag: d.spyTag, tagWide: d.spyTagWide, tagWideFull: d.spyTagWide,
      color: '#7C4DBD', min: 3, max: 8, minsMobile: 30, minsWide: 30,
      hubArt: HUB_ART.spy,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#15122B] border-2 border-[#2B2016] flex-none"><SpyIcon size={44} /></span>,
      bannerIcon: <SpyIcon size={72} />,
      bannerArt: undefined,
    },
    {
      id: 'love-letter', name: d.loveName, tag: d.loveTag, tagWide: d.loveTagWide, tagWideFull: d.loveTagWideFull ?? d.loveTagWide,
      color: '#D63A6B', min: 2, max: 6, minsMobile: 20, minsWide: 20,
      hubArt: HUB_ART.love,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#F5E9C8] border-2 border-[#2B2016] flex-none"><LetterIcon size={44} /></span>,
      bannerIcon: <LetterIcon size={72} />,
      bannerArt: undefined,
    },
    {
      id: 'coup', name: d.coupName, tag: d.coupTag, tagWide: d.coupTagWide, tagWideFull: d.coupTagWideFull ?? d.coupTagWide,
      color: '#C99327', min: 2, max: 6, minsMobile: 15, minsWide: 15,
      hubArt: HUB_ART.coup,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#F5E9C8] border-2 border-[#2B2016] flex-none"><CoupIcon size={44} /></span>,
      bannerIcon: <CoupIcon size={72} />,
      bannerArt: undefined,
    },
    {
      id: 'sushi-go', name: d.sushiName, tag: d.sushiTag, tagWide: d.sushiTagWide, tagWideFull: d.sushiTagWideFull ?? d.sushiTagWide,
      color: '#DE5B49', min: 2, max: 5, minsMobile: 20, minsWide: 20,
      hubArt: HUB_ART.sushi,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#F5E9C8] border-2 border-[#2B2016] flex-none"><SushiIcon size={44} /></span>,
      bannerIcon: <SushiIcon size={72} />,
      bannerArt: undefined,
    },
    {
      id: 'saboteur', name: d.sabName, tag: d.sabTag, tagWide: d.sabTagWide, tagWideFull: d.sabTagWideFull ?? d.sabTagWide,
      color: '#B45309', min: 3, max: 10, minsMobile: 30, minsWide: 30,
      hubArt: HUB_ART.saboteur,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#F5E9C8] border-2 border-[#2B2016] flex-none"><SaboteurIcon size={44} /></span>,
      bannerIcon: <SaboteurIcon size={72} />,
      bannerArt: undefined,
    },
    {
      id: 'the-resistance', name: d.resName, tag: d.resTag, tagWide: d.resTagWide, tagWideFull: d.resTagWideFull ?? d.resTagWide,
      color: '#2E7CD6', min: 5, max: 10, minsMobile: 30, minsWide: 30,
      hubArt: HUB_ART.resistance,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#0E1A2E] border-2 border-[#2B2016] flex-none"><ResistanceIcon size={44} /></span>,
      bannerIcon: <ResistanceIcon size={72} />,
      bannerArt: undefined,
    },
    {
      id: 'wavelength', name: d.wlName, tag: d.wlTag, tagWide: d.wlTagWide, tagWideFull: d.wlTagWideFull ?? d.wlTagWide,
      color: '#E4572E', min: 2, max: 12, minsMobile: 30, minsWide: 30,
      hubArt: HUB_ART.wavelength,
      icon: <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#14102E] border-2 border-[#2B2016] flex-none"><WavelengthIcon size={44} /></span>,
      bannerIcon: <WavelengthIcon size={72} />,
      bannerArt: undefined,
    },
  ];
  const soon: { name: string; tag: string; min: number; max: number; mins: number; icon: React.ReactNode }[] = [];
  return (
    <div className={`min-h-dvh bg-[#15122B] p-3 sm:p-4${leaving ? ' anim-hub-exit' : ''}`}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto">
        {/* v58: ONE header row only — logo + avatar/lang. No kicker, no
            hero title, no subtitle (Hải Anh: too many words at the top).
            Avatar button is icon-only below sm: the wide "Chọn avatar của
            bạn" pill used to push the VI/EN toggle off-screen on 390px
            (toggle right edge 441px in v57). Title stays on one line. */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <span className="flex-none [@media(max-width:359px)]:hidden"><CheeseWedge size={30} /></span>
          <span className="disp min-w-0 truncate whitespace-nowrap text-[#FFF3CF] font-extrabold text-base max-[399px]:text-[15px] sm:text-2xl leading-none">Sảnh Board Game</span>
          <span className="flex-1" />
          {/* v60 hotfix: avatar button is big + dashed (optional, not
              required) — 40px preview, roomy padding, a small "Tùy chọn"
              label from sm up. Phone stays icon-only so the VI/EN toggle
              keeps its place (v57 lesson). */}
          <button className="flex flex-none items-center rounded-full bg-[#23233F] border-2 border-dashed border-[#8A7B63] p-1 sm:gap-2 sm:pl-1 sm:pr-3 sm:py-1 push" onClick={() => setShowAvatar(true)} title={d.pickAvatar} aria-label={d.pickAvatar}>
            <span className="sm:hidden"><MyAvatar size={32} /></span>
            <span className="hidden sm:block"><MyAvatar size={36} /></span>
            <span className="hidden sm:inline font-extrabold text-sm text-[#FFF3CF] max-w-[150px] truncate">{myName || d.pickAvatar}</span>
            <span className="hidden sm:inline text-[11px] font-bold text-[#B9BCE0]">({d.avatarOptional})</span>
          </button>
          <span className="inline-flex flex-none rounded-full overflow-hidden border-2 border-[#3D3D63] text-sm font-black">
            <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => setL('vi')}>VI</button>
            <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#23233F] text-[#B9BCE0]'}`} onClick={() => setL('en')}>EN</button>
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-3 mt-2 lg:mt-4">
          {live.map((g, gi) => (
            <a key={g.id} href={playUrl(g.id)} onClick={e => goTo(e, g.id)} className="card-cream !rounded-[28px] overflow-hidden flex flex-col no-underline anim-hub-in lift-6" style={{ animationDelay: stagger(gi) }}>
              {/* Compact tile: one art banner + name + players·minutes.
                  No long tag or "Chơi ngay" button on phone — that layout
                  measured 2427px tall in v57.
                  2026-12-02 (11 games): phone banner 64→48 and the name is
                  ONE truncated line (every current VI/EN name fits), so 6
                  rows fit 844px; under 700px viewport height (125% zoom)
                  banners shrink further (phone 32 / laptop 56, laptop tag
                  hidden) so the hall still fits one screen. */}
              <div className="relative h-[48px] lg:h-[88px] [@media(max-width:1023px)_and_(max-height:700px)]:h-[30px] [@media(min-width:1024px)_and_(max-height:700px)]:h-[56px] flex-none overflow-hidden">
                <img src={g.hubArt} alt="" className="absolute inset-0 w-full h-full object-cover" draggable={false} />
              </div>
              <div className="p-2.5 lg:p-3 flex flex-col flex-1">
                <div className="disp text-[15px] max-[399px]:text-[14px] lg:text-2xl font-extrabold text-[#2B2016] leading-tight truncate">{g.name}</div>
                <div className="hidden lg:block [@media(min-width:1024px)_and_(max-height:700px)]:hidden mt-2"><p className="font-bold text-[#5C4B33] text-[15px] leading-snug line-clamp-2" title={g.tagWideFull}>{g.tagWide}</p></div>
                <p className="mt-1 lg:mt-auto lg:pt-3 font-bold text-[#2B2016] text-xs max-[399px]:text-[11px] lg:text-[15px] whitespace-nowrap overflow-hidden text-ellipsis">{d.players(g.min, g.max)} · {d.minutesPlain(g.minsWide)}</p>
              </div>
            </a>
          ))}

          {soon.map((c, ci) => (
            <div key={c.name} className="bg-[#1D1D38] border-2 border-[#3D3D63] rounded-[28px] p-3 sm:p-5 flex flex-col opacity-95 anim-hub-in" style={{ animationDelay: stagger(live.length + ci) }}>
              <div className="flex items-start justify-between gap-2">
                {c.icon}
                <span className="lg:hidden inline-block border-2 border-[#F5B02E] text-[#F5B02E] text-[10px] font-black rounded-full px-2 py-px whitespace-nowrap">{d.comingSoon}</span>
                <span className="hidden lg:inline-block bg-[#2B2B4A] text-[#B9BCE0] text-[11px] font-black rounded-full px-2.5 py-1 whitespace-nowrap">{d.comingSoon}</span>
              </div>
              <div className="disp text-lg lg:text-2xl font-extrabold text-[#FFF3CF] leading-tight mt-2">{c.name}</div>
              <p className="hidden lg:block font-bold text-[#B9BCE0] text-[15px] leading-snug mt-3">{c.tag}</p>
              <div className="flex flex-wrap gap-1.5 mt-2 lg:mt-auto lg:pt-4">
                <span className={CHIP_DARK}>{d.players(c.min, c.max)}</span>
                <span className={CHIP_DARK}>{d.minutes(c.mins)}</span>
              </div>
              <p className="hidden lg:block font-bold text-[#B9BCE0] text-sm mt-2">{d.workingOn}</p>
            </div>
          ))}
        </div>
      </div>
      {showAvatar && <AvatarPicker lang={lang} onClose={() => setShowAvatar(false)} />}
    </div>
  );
}
