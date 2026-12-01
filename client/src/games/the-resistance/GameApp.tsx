import { useEffect, useRef, useState } from 'react';
import { createNet, Net } from '../../transport/net';
import { Pub, Priv } from './hostEngine';
import { t, Lang } from './i18n';
import { sfx, ensureCtx } from '../../transport/sound';
import { TurnDot } from '../../platform/motion';
import { joinVoice, VoiceHandle } from '../../transport/voice';
import { TopBar, ChatPanel, ChatSheet, chatPreview, RetryDefaultButton } from '../../platform/ui';
import { MouseAvatar } from '../../platform/avatars';
import { PlayerAvatar } from '../../platform/GameCard';
import { MIN_PLAYERS, MAX_PLAYERS, MISSION_COUNT, TEAM_SIZES, ROLE_TABLE, teamSizeFor, failsNeeded } from '../../../../games/the-resistance/logic';
import type { FeedEntry, VoteChoice } from '../../../../games/the-resistance/logic';

const SESSION_KEY = 'ct_guest_session:the-resistance';
const RES_REACTIONS = ['🤝', '🤔', '🚫', '✊', '👍', '💥', '🎉'];

/* ---------- The Resistance dark-navy theme.
 *  Page #0E1A2E (radial from #1E3A5F), panels #1B2A45 with a steel
 *  border #33415E, cream headings #FFFDF6, muted #A8B8D0, gold
 *  #F5B02E for primary actions. Resistance blue #2E7CD6, Spy red
 *  #C23B32 — one colour means one thing everywhere. ---------- */
const PAGE_BG = 'bg-[#0E1A2E]';
const PANEL = 'bg-[#1B2A45] border-[3px] border-[#33415E] rounded-[24px] shadow-[0_5px_0_#081120]';
const TXT = 'text-[#FFFDF6]';
const TXT_MUTED = 'text-[#A8B8D0]';
const TXT_FAINT = 'text-[#6B7C99]';
const INP_DARK = 'bg-[#0E1A2E] border-[3px] border-[#33415E] rounded-2xl text-[#FFFDF6] placeholder:text-[#6B7C99] focus:outline-none focus:ring-2 focus:ring-[#F5B02E]';
const BTN = 'disp px-5 py-3 rounded-2xl font-extrabold hard push disabled:opacity-40';

function IcoCrown({ size = 16, className = 'flex-none' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M3 8 L6 5 L12 10 L18 5 L21 8 L19 17 L5 17 Z" fill="#F5B02E" stroke="#2B2016" strokeWidth="1.5" strokeLinejoin="round" />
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
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
/** Padlock — the locked Fail card for Resistance (effect, not words). */
function IcoLock({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" fill="currentColor" stroke="none" opacity="0.9" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.2" r="1.4" fill="#1B2A45" stroke="none" />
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
      {muted
        ? <><path d="M16 9.5 21 14.5 M21 9.5 16 14.5" /></>
        : <><path d="M15.5 8.5a5 5 0 0 1 0 7 M18 6a8.5 8.5 0 0 1 0 12" /></>}
    </svg>
  );
}
function IcoMask({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M3 8 Q12 2 21 8 L20 14 Q17 17 12 17 Q7 17 4 14 Z" />
      <circle cx="8.5" cy="10.5" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="10.5" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
/** Torch (Resistance) — drawn SVG, same art as the design fan/reveal. */
function IcoTorch({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 1.5 C13.5 5 17 7.5 17 11.5 A5 5 0 1 1 7 11.5 C7 7.5 10.5 5 12 1.5 Z" fill="#F5B02E" stroke="#B45309" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M12 8 C13 9.5 14 10.5 14 12 A2 2 0 1 1 10 12 C10 10.5 11 9.5 12 8 Z" fill="#FFF3CF" />
      <rect x="10.2" y="17" width="3.6" height="5.5" rx="1" fill="#8B5A2B" stroke="#5C3A17" strokeWidth="0.8" />
    </svg>
  );
}
/** Eye (Spy) — drawn SVG. */
function IcoEye({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M2 12 Q12 4.5 22 12 Q12 19.5 2 12 Z" fill="#FFFDF6" stroke="#7F1D1D" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="4" fill="#C23B32" />
      <circle cx="12" cy="12" r="1.8" fill="#2B2016" />
    </svg>
  );
}
/** Five-point star (Success card). */
function IcoStar({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2.5 L14.7 9.2 L21.8 9.4 L16.2 13.7 L18.2 20.5 L12 16.6 L5.8 20.5 L7.8 13.7 L2.2 9.4 L9.3 9.2 Z" fill="currentColor" stroke="#FFFDF6" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}
/** Spiky burst (Fail card) with a cross cut through it. */
function IcoBurst({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 1 L14 7 L20 4 L17 10 L23 12 L17 14 L20 20 L14 17 L12 23 L10 17 L4 20 L7 14 L1 12 L7 10 L4 4 L10 7 Z" fill="#FF6B5E" stroke="#7F1D1D" strokeWidth="1" strokeLinejoin="round" />
      <path d="M8.5 8.5 L15.5 15.5 M15.5 8.5 L8.5 15.5" stroke="#FFFDF6" strokeWidth="2.4" strokeLinecap="round" />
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
function IcoLink({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden className={className}>
      <path d="M10 14.5a4.5 4.5 0 0 0 6.4 0l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4l-1.3 1.3" />
      <path d="M14 9.5a4.5 4.5 0 0 0-6.4 0L5 12.1a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3" />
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
/** Night skyline silhouette with lit windows, as on the design hero. */
function Skyline({ className = '' }: { className?: string }) {
  const buildings = [
    { x: 0, w: 34, h: 34 }, { x: 34, w: 26, h: 52 }, { x: 60, w: 30, h: 26 },
    { x: 90, w: 24, h: 44 }, { x: 114, w: 34, h: 30 }, { x: 148, w: 26, h: 56 },
    { x: 174, w: 32, h: 36 }, { x: 206, w: 24, h: 48 }, { x: 230, w: 30, h: 28 },
    { x: 260, w: 28, h: 54 }, { x: 288, w: 26, h: 32 }, { x: 314, w: 30, h: 46 },
    { x: 344, w: 16, h: 26 },
  ];
  const windows = [
    [8, 10], [42, 14], [42, 30], [68, 8], [97, 12], [97, 28], [122, 10], [156, 16],
    [156, 34], [182, 12], [213, 14], [213, 30], [238, 10], [268, 16], [268, 34],
    [296, 12], [322, 14], [322, 30], [349, 10],
  ];
  return (
    <svg viewBox="0 0 360 60" preserveAspectRatio="none" aria-hidden className={className}>
      {buildings.map((b, i) => <rect key={i} x={b.x} y={60 - b.h} width={b.w} height={b.h} fill="#081120" />)}
      {windows.map(([x, y], i) => <rect key={i} x={x} y={y} width="4" height="5" fill="#F5B02E" opacity="0.85" />)}
    </svg>
  );
}

// The countdown ticks inside the pill (1s) instead of a 250ms clock at
// App level re-rendering the whole screen 4×/second.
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
  const label = `${secs}s`;
  const urgent = secs > 0 && secs <= 5;
  return <span className={`disp inline-flex items-center gap-1 rounded-full px-3 py-1 font-extrabold text-base bg-[#23233F] border-2 text-[#F5B02E] ${urgent ? 'border-[#C23B32] !text-[#F87171]' : 'border-[#3D3D63]'}`}><IcoClock size={15} /> {label}</span>;
}

/** Laptop (lg) only: true when the viewport is a laptop/desktop width.
 *  The dedicated laptop screens (propose / mission) are rendered ONLY
 *  when this is true, so the phone table and the laptop screen never
 *  share the DOM — no duplicate testids, no hidden double buttons. */
function useIsLaptop() {
  const [isLaptop, setIsLaptop] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsLaptop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isLaptop;
}

/** Left hero panel of the laptop 2-column screens (design d1–d6):
 *  theme gradient + eyebrow + big title + one short subtitle only.
 *  No big illustration (per Hải Anh's note), no second back button —
 *  the single "← Sảnh game" pill above the playing view stays the
 *  only way back, and the overlays keep no back button at all. */
function LaptopHeroPanel({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return (
    <div className="hidden lg:flex flex-col items-center justify-center text-center px-10 xl:px-14"
      style={{ background: 'radial-gradient(110% 55% at 50% 0%, #223E68 0%, #0E1A2E 75%)' }}>
      <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{eyebrow}</p>
      <h2 className="disp text-[#FFFDF6] font-extrabold text-[40px] xl:text-[48px] leading-[1.08] mt-3">{title}</h2>
      <p className="text-[#A8B8D0] font-bold mt-3 leading-snug text-[15px] max-w-[400px]">{sub}</p>
    </div>
  );
}

/** Mission track — 5 round slots (design 04): star / burst / number +
 *  team size below, ×2 where 2 Fail cards are needed. Shared by the
 *  table and the laptop propose/mission screens so the numbers are
 *  always the same real ones. */
function MissionTrack({ pub, compact }: { pub: Pub; compact?: boolean }) {
  const needsTwo = failsNeeded(pub.players.length, pub.missionIndex) === 2;
  return (
    <div className="relative mt-1">
      <div className={`absolute left-8 right-8 ${compact ? 'top-[20px]' : 'top-[24px] lg:top-[28px]'} h-[3px] bg-[#33415E]`} aria-hidden />
      <div className="relative flex items-start gap-1 sm:gap-2">
        {Array.from({ length: MISSION_COUNT }).map((_, i) => {
          const rec = pub.missions[i];
          const size = teamSizeFor(pub.players.length, i);
          const isCurrent = i === pub.missionIndex;
          const bg = rec?.result === 'success' ? 'bg-[#2E7CD6] border-[#FFFDF6]' : rec?.result === 'fail' ? 'bg-[#C23B32] border-[#FFFDF6]' : isCurrent ? 'bg-[#1B2A45] border-[#F5B02E] anim-turn-glow' : 'bg-[#1B2A45] border-[#33415E]';
          return (
            <div key={i} className="flex-1 flex flex-col items-center">
              <div data-testid="mission-slot" data-result={rec?.result ?? 'pending'} data-size={size}
                className={`relative ${compact ? 'w-10 h-10' : 'w-12 h-12 lg:w-14 lg:h-14'} rounded-full border-[3px] flex items-center justify-center ${bg}`}>
                <span className="disp font-extrabold text-lg lg:text-xl leading-none text-white flex items-center justify-center">{rec?.result === 'success' ? <IcoStar size={compact ? 18 : 22} className="text-white" /> : rec?.result === 'fail' ? <IcoBurst size={compact ? 18 : 22} /> : `${i + 1}`}</span>
                {isCurrent && needsTwo && <span className="absolute -top-1.5 -right-1.5 bg-[#C23B32] text-white text-[10px] font-extrabold rounded-full px-1.5 py-0.5 leading-none">×2</span>}
              </div>
              <span className="flex items-center gap-0.5 font-bold text-[11px] lg:text-xs text-[#A8B8D0] leading-none mt-1.5"><IcoPerson size={11} /> {size}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Gold pick banner (design 05): "Chọn N người đi nhiệm vụ" + picked
 *  avatars (dashed empty slots). Shared by the phone propose panel
 *  and the laptop propose screen. */
function PickBanner({ d, pub, teamPick, teamSize }: { d: any; pub: Pub; teamPick: string[]; teamSize: number }) {
  return (
    <div className="rounded-2xl border-2 border-[#F5B02E] bg-[#F5B02E]/10 px-3 py-1.5 flex items-center gap-2" data-testid="pick-banner">
      <span className="flex-none"><IcoCrown size={20} /></span>
      <span className="disp font-extrabold text-[15px] text-[#FFFDF6] flex-1 leading-tight">{d.pickBanner(teamSize)}</span>
      <span className="flex items-center gap-1.5 flex-none">
        {teamPick.map(id => {
          const pp = pub.players.find(x => x.id === id);
          return pp ? (
            <span key={id} className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-[#F5B02E] bg-[#1B2A45] flex items-center justify-center">
              <PlayerAvatar avatarId={pp.avatar} size={28} fallback={<MouseAvatar seed={id} size={28} state="awake" />} />
            </span>
          ) : null;
        })}
        {Array.from({ length: Math.max(0, teamSize - teamPick.length) }).map((_, i) => (
          <span key={`empty-${i}`} className="w-8 h-8 rounded-full border-2 border-dashed border-[#F5B02E]/60" />
        ))}
      </span>
    </div>
  );
}

/** Mission card picker (design 08): pick a card first (gold ring),
 *  then confirm; the Fail card is padlocked for Resistance — lock
 *  icon, no words. Shared by the phone table panel and the laptop
 *  mission screen; on laptop the cards are bigger (design d4/d5). */
function MissionPanelBody({ d, pub, myMissionStage, inTeam, iPlayed, pickedCard, setPickedCard, myRole, needsTwoFails, migrating, onPlay }: {
  d: any; pub: Pub; myMissionStage: boolean; inTeam: boolean; iPlayed: boolean;
  pickedCard: 'success' | 'fail' | null; setPickedCard: (c: 'success' | 'fail') => void;
  myRole: 'resistance' | 'spy' | null; needsTwoFails: boolean; migrating: boolean;
  onPlay: (card: 'success' | 'fail') => void;
}) {
  return (
    <>
      <div className="disp font-extrabold text-lg text-center leading-tight">{myMissionStage ? d.pickCard : d.doMission}</div>
      {needsTwoFails && <p className="font-extrabold text-xs text-[#F5B02E] text-center mt-0.5">{d.missionNeedsTwoFails}</p>}
      {inTeam ? (
        iPlayed ? (
          <p className={`font-bold text-sm text-center mt-2 flex items-center justify-center gap-1.5`}><IcoCheck size={15} className="text-[#34D399]" /> {d.waitingMission(pub.missionPlaysCast, pub.proposedTeam?.length ?? 0)}</p>
        ) : (
          <>
            <div className="flex gap-3 justify-center mt-2">
              <button data-testid="mission-success" data-selected={pickedCard === 'success' ? '1' : '0'} disabled={migrating}
                className={`relative w-[96px] h-[120px] lg:w-[128px] lg:h-[176px] rounded-2xl border-[3px] flex flex-col items-center justify-center push ${pickedCard === 'success' ? 'border-[#F5B02E] ring-4 ring-[#F5B02E]/60 bg-[#2E7CD6]' : 'border-[#FFFDF6] bg-[#2E7CD6]'}`}
                onClick={() => setPickedCard('success')}>
                <IcoStar size={30} className="text-white" />
                <span className="disp font-extrabold text-white text-sm mt-1">{d.successCard}</span>
                {pickedCard === 'success' && <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#F5B02E] border-2 border-white flex items-center justify-center"><IcoCheck size={15} className="text-[#2B2016]" /></span>}
              </button>
              <button data-testid="mission-fail" data-selected={pickedCard === 'fail' ? '1' : '0'} disabled={migrating || myRole !== 'spy'}
                title={myRole !== 'spy' ? d.mustSuccess : undefined}
                className={`relative w-[96px] h-[120px] lg:w-[128px] lg:h-[176px] rounded-2xl border-[3px] flex flex-col items-center justify-center push ${pickedCard === 'fail' ? 'border-[#F5B02E] ring-4 ring-[#F5B02E]/60 bg-[#C23B32]' : myRole === 'spy' ? 'border-[#FFFDF6] bg-[#C23B32]' : 'border-[#33415E] bg-[#3A4356] opacity-60'}`}
                onClick={() => setPickedCard('fail')}>
                {myRole !== 'spy' ? (
                  <>
                    <IcoLock size={30} className="text-white/70" />
                    <span className="disp font-extrabold text-white/70 text-sm mt-1">{d.failCard}</span>
                  </>
                ) : (
                  <>
                    <IcoBurst size={30} />
                    <span className="disp font-extrabold text-white text-sm mt-1">{d.failCard}</span>
                  </>
                )}
                {pickedCard === 'fail' && <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#F5B02E] border-2 border-white flex items-center justify-center"><IcoCheck size={15} className="text-[#2B2016]" /></span>}
              </button>
            </div>
            <button data-testid="mission-confirm" disabled={!pickedCard || migrating}
              className={`${BTN} w-full mt-2.5 ${pickedCard === 'fail' ? 'bg-[#C23B32] text-white' : pickedCard === 'success' ? 'bg-[#2E7CD6] text-white' : 'bg-[#1B2A45] border-2 border-[#33415E] text-[#A8B8D0]'}`}
              onClick={() => { if (pickedCard) onPlay(pickedCard); }}>
              {!pickedCard ? d.chooseFirst : pickedCard === 'fail' ? d.playFailCard : d.playSuccessCard}
            </button>
          </>
        )
      ) : (
        <p className={`font-bold text-sm ${TXT_MUTED} text-center mt-2`}>{d.onMission} {d.waitingMission(pub.missionPlaysCast, pub.proposedTeam?.length ?? 0)}</p>
      )}
    </>
  );
}

/** Laptop-only propose screen (design d3): hero panel + 520px column
 *  with track, gold banner, a vertical player list with tick circles,
 *  confirm button + "Đã chọn a/b". Rendered INSTEAD of the table when
 *  I am the proposing leader on a laptop; non-leaders keep the table.
 *  Rows are compact (36px avatar) so even a 10-player list fits one
 *  800px viewport (design d3 itself is 860px — D-H1, do not copy). */
function ProposeLaptopScreen({ d, pub, teamPick, teamSize, myId, onTogglePick, onConfirm, migrating }: {
  d: any; pub: Pub; teamPick: string[]; teamSize: number; myId: string;
  onTogglePick: (id: string) => void; onConfirm: () => void; migrating: boolean;
}) {
  // 8+ players: compact rows (28px avatars) so the list still fits one
  // 800px viewport — 10 rows at the regular 48px would overflow by
  // ~107px (measured). 7 or fewer keep the roomier rows.
  const compact = pub.players.length >= 8;
  return (
    <div className="hidden lg:grid lg:grid-cols-[1fr_520px] lg:grid-rows-1" data-testid="propose-laptop">
      <LaptopHeroPanel eyebrow={d.pickHeroEyebrow} title={d.pickHeroTitle} sub={d.pickHeroSub} />
      <div className={`border-l border-[#33415E] px-5 ${compact ? 'py-2' : 'py-3'} flex flex-col min-h-0`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="disp font-extrabold text-2xl text-[#FFFDF6] leading-none">{d.pickTeam}</h2>
            <p className="font-bold text-[#A8B8D0] text-sm mt-1">{d.leaderTeamLine(teamSize)}</p>
          </div>
          <TimerPill endsAt={pub.turnEndsAt} />
        </div>
        <MissionTrack pub={pub} compact />
        <div className="mt-2"><PickBanner d={d} pub={pub} teamPick={teamPick} teamSize={teamSize} /></div>
        <div className="flex flex-col gap-1 mt-2">
          {pub.players.map(p => {
            const picked = teamPick.includes(p.id);
            return (
              <button key={p.id} type="button" data-testid="pick-row" data-player-id={p.id} data-picked={picked ? '1' : '0'}
                onClick={() => onTogglePick(p.id)}
                className={`w-full flex items-center gap-3 rounded-2xl border-2 px-3 ${compact ? 'py-0.5' : 'py-1'} text-left ${picked ? 'bg-[#F5B02E]/15 border-[#F5B02E]' : 'bg-[#1B2A45] border-[#33415E]'}`}>
                <span className={`flex-none ${compact ? 'w-7 h-7' : 'w-9 h-9'} rounded-full overflow-hidden bg-[#0E1A2E] flex items-center justify-center`}>
                  <PlayerAvatar avatarId={p.avatar} size={compact ? 28 : 32} fallback={<MouseAvatar seed={p.id} size={compact ? 28 : 32} state="awake" />} />
                </span>
                <span className="flex-1 min-w-0 font-extrabold text-[15px] text-[#FFFDF6] truncate">{p.name}{p.id === myId ? ` (${d.you})` : ''}</span>
                {pub.leaderId === p.id && <span className="flex-none inline-flex items-center gap-0.5 text-[11px] font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-1.5 py-0.5 whitespace-nowrap"><IcoCrown size={11} /> {d.leader}</span>}
                <span className={`flex-none w-7 h-7 rounded-full border-[3px] flex items-center justify-center ${picked ? 'bg-[#2E7CD6] border-white' : 'border-[#33415E]'}`}>
                  {picked && <IcoCheck size={15} className="text-white" />}
                </span>
              </button>
            );
          })}
        </div>
        <button data-testid="confirm-team" disabled={teamPick.length !== teamSize || migrating}
          className={`${BTN} btn-amber w-full mt-2`}
          onClick={onConfirm}>{d.confirmTeam}</button>
        <p className={`font-bold text-sm text-center mt-1.5 ${teamPick.length === teamSize ? 'text-[#F5B02E]' : TXT_MUTED}`}>{d.pickedCount(teamPick.length, teamSize)}</p>
      </div>
    </div>
  );
}

/** Laptop-only mission screen (design d4/d5): hero panel + 520px
 *  column with mission header + track + the same card picker as the
 *  phone panel (bigger cards on laptop). The table hides while this
 *  is up on laptop; the phone keeps table + panel. Non-team players
 *  see the waiting line here instead of the cards. */
function MissionLaptopScreen({ d, pub, myMissionStage, inTeam, iPlayed, pickedCard, setPickedCard, myRole, needsTwoFails, migrating, onPlay }: {
  d: any; pub: Pub; myMissionStage: boolean; inTeam: boolean; iPlayed: boolean;
  pickedCard: 'success' | 'fail' | null; setPickedCard: (c: 'success' | 'fail') => void;
  myRole: 'resistance' | 'spy' | null; needsTwoFails: boolean; migrating: boolean;
  onPlay: (card: 'success' | 'fail') => void;
}) {
  const spy = myRole === 'spy';
  return (
    <div className="hidden lg:grid lg:grid-cols-[1fr_520px] lg:grid-rows-1" data-testid="mission-laptop">
      <LaptopHeroPanel eyebrow={d.missionHeroEyebrow} title={spy ? d.missionSpyHeroTitle : d.missionHeroTitle} sub={spy ? d.missionSpyHeroSub : d.missionHeroSub} />
      <div className="border-l border-[#33415E] px-5 py-3 flex flex-col min-h-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="disp font-extrabold text-2xl text-[#FFFDF6] leading-none">{d.missionOf(pub.missionIndex + 1, MISSION_COUNT)}</h2>
            <p className="font-bold text-[#A8B8D0] text-sm mt-1">{inTeam ? d.onTeamLine : d.notOnMission}</p>
          </div>
          <TimerPill endsAt={pub.turnEndsAt} />
        </div>
        <MissionTrack pub={pub} compact />
        <div className="mt-2 flex flex-col justify-center flex-1 min-h-0">
          <MissionPanelBody d={d} pub={pub} myMissionStage={myMissionStage} inTeam={inTeam} iPlayed={iPlayed} pickedCard={pickedCard} setPickedCard={setPickedCard} myRole={myRole} needsTwoFails={needsTwoFails} migrating={migrating} onPlay={onPlay} />
        </div>
      </div>
    </div>
  );
}

/** Hero art.
 *  Landing (no playerCount): the design's fan of 5 illustrated cards
 *  (star / burst / torch / eye / tick) over a night skyline.
 *  Lobby/results (playerCount given): the circular mission track with
 *  the REAL team sizes for that player count (TEAM_SIZES) + a ×2 badge
 *  where the mission needs 2 Fail cards — never a generic "2–5". */
function HeroMissions({ d, playerCount }: { d: any; playerCount?: number }) {
  if (playerCount !== undefined && TEAM_SIZES[playerCount]) {
    const sizes = TEAM_SIZES[playerCount];
    return (
      <div className="flex flex-col items-center mt-3 lg:mt-5">
        <div className="flex items-start gap-1.5 lg:gap-2">
          {sizes.map((sz, i) => (
            <div key={i} className="flex flex-col items-center">
              <span className="relative w-11 h-11 lg:w-14 lg:h-14 rounded-full border-[3px] border-[#33415E] bg-[#1B2A45] flex items-center justify-center">
                <span className="disp font-extrabold text-[#FFFDF6] text-lg lg:text-xl leading-none">{i + 1}</span>
                {failsNeeded(playerCount, i) === 2 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[#C23B32] text-white text-[10px] font-extrabold rounded-full px-1.5 py-0.5 leading-none">×2</span>
                )}
              </span>
              <span className="flex items-center gap-0.5 font-bold text-[#A8B8D0] text-xs leading-none mt-1.5"><IcoPerson size={11} /> {sz}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-3 mt-4 lg:mt-5">
          <span className="w-[64px] h-[90px] lg:w-[74px] lg:h-[104px] rounded-xl border-[3px] border-[#FFFDF6] bg-[#2E7CD6] flex flex-col items-center justify-center rotate-[-6deg]">
            <IcoStar size={26} className="text-white" />
            <span className="disp font-extrabold text-white text-[11px] mt-1 text-center leading-tight px-1">{d.successCard}</span>
          </span>
          <span className="w-[64px] h-[90px] lg:w-[74px] lg:h-[104px] rounded-xl border-[3px] border-[#FFFDF6] bg-[#C23B32] flex flex-col items-center justify-center rotate-[6deg]">
            <IcoBurst size={26} />
            <span className="disp font-extrabold text-white text-[11px] mt-1 text-center leading-tight px-1">{d.failCard}</span>
          </span>
        </div>
      </div>
    );
  }
  const fan = [
    { key: 'star', bg: 'bg-[#2E7CD6]', rot: '-rotate-[13deg]', art: <IcoStar size={30} className="text-white" />, label: d.successCard },
    { key: 'burst', bg: 'bg-[#C23B32]', rot: '-rotate-[6deg]', art: <IcoBurst size={30} />, label: d.failCard },
    { key: 'torch', bg: 'bg-[#2E7CD6]', rot: 'rotate-0', art: <IcoTorch size={32} />, label: '' },
    { key: 'eye', bg: 'bg-[#C23B32]', rot: 'rotate-[6deg]', art: <IcoEye size={32} />, label: '' },
    { key: 'tick', bg: 'bg-[#2E7D5B]', rot: 'rotate-[13deg]', art: <span className="w-9 h-9 rounded-full border-[3px] border-white flex items-center justify-center"><IcoCheck size={20} className="text-white" /></span>, label: '' },
  ];
  return (
    <div className="flex flex-col items-center mt-3 lg:mt-5 overflow-hidden">
      <div className="flex items-end justify-center -space-x-1.5 px-2">
        {fan.map(c => (
          <span key={c.key} className={`relative w-[56px] h-[80px] sm:w-[64px] sm:h-[90px] rounded-xl border-[3px] border-[#FFFDF6] ${c.bg} flex flex-col items-center justify-center ${c.rot} shadow-[0_4px_0_rgba(0,0,0,0.35)]`}>
            {c.art}
            {c.label && <span className="disp font-extrabold text-white text-[8px] whitespace-nowrap mt-1 text-center leading-none px-0.5">{c.label}</span>}
          </span>
        ))}
      </div>
      <Skyline className="w-full max-w-[420px] h-[44px] lg:h-[56px] -mt-1" />
    </div>
  );
}

/** Full-screen role reveal (design 03/03b, Saboteur #14 pattern):
 *  shown once per game when my role first becomes known. Client-local
 *  only — dismissing it just hides it here; it never blocks anyone
 *  else and touches no engine state. */
function RoleRevealOverlay({ role, d, avatar, fellowSpies, roleSplit, onSeen }: {
  role: 'resistance' | 'spy'; d: any; avatar: React.ReactNode;
  fellowSpies: { id: string; name: string; avatar: React.ReactNode }[];
  roleSplit: [number, number] | null;
  onSeen: () => void;
}) {
  const spy = role === 'spy';
  return (
    <div className="fixed inset-0 z-[60] bg-[#0E1A2E] overflow-auto lg:overflow-hidden" data-testid="role-reveal" role="dialog" aria-modal="true">
      <div className="min-h-full lg:h-full flex flex-col items-center lg:grid lg:grid-cols-[1fr_520px] lg:grid-rows-1">
        <LaptopHeroPanel eyebrow={spy ? d.spyHeroEyebrow : d.roleHeroEyebrow} title={spy ? d.spyHeroTitle : d.roleHeroTitle} sub={spy ? d.spyHeroSub : d.roleHeroSub} />
        <div className="w-full max-w-md lg:max-w-none mx-auto lg:mx-0 my-auto lg:my-0 flex flex-col items-center justify-center px-4 py-6 lg:py-4 lg:px-6 lg:border-l lg:border-[#33415E] lg:overflow-y-auto">
          <h2 className="disp text-[#FFFDF6] font-extrabold text-2xl text-center leading-tight">{d.roleSecret}</h2>
          <p className="font-bold text-[#A8B8D0] text-sm text-center mt-1">{d.roleSecretSub}</p>
        <div className="w-full max-w-[340px] rounded-[28px] border-4 border-white mt-6 px-4 pt-5 pb-6 flex flex-col items-center"
          style={{ background: spy ? 'linear-gradient(165deg, #C23B32, #7F1D1D)' : 'linear-gradient(165deg, #2E7CD6, #1B3A6B)' }}>
          <p className="disp font-extrabold text-white/90 tracking-[0.2em] text-xs">{d.roleSecretCard}</p>
          <div className="mt-3 w-[104px] h-[104px] rounded-full bg-white flex items-center justify-center overflow-hidden">{avatar}</div>
          <p className="disp text-white font-extrabold text-4xl mt-3 text-center leading-none flex items-center gap-2">
            {spy ? <IcoEye size={32} /> : <IcoTorch size={32} />} {spy ? d.spy : d.resistance}
          </p>
          <p className="font-bold text-white/90 text-sm text-center mt-2 leading-snug">{spy ? d.roleSpyDesc : d.roleResDesc}</p>
        </div>
        {spy ? (
          <div className="mt-5 flex flex-col items-center" data-testid="role-reveal-fellows">
            <p className="font-extrabold text-[#A8B8D0] text-sm">{d.fellowSpiesTitle}</p>
            {fellowSpies.length ? (
              <div className="flex gap-4 mt-2">
                {fellowSpies.map(f => (
                  <span key={f.id} className="flex flex-col items-center gap-1">
                    <span className="w-14 h-14 rounded-full overflow-hidden ring-[3px] ring-[#C23B32] bg-[#1B2A45] flex items-center justify-center">{f.avatar}</span>
                    <span className="font-extrabold text-[#FFFDF6] text-sm">{f.name}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="font-bold text-[#A8B8D0] text-sm text-center mt-2 max-w-[280px]">{d.noFellowSpies}</p>
            )}
          </div>
        ) : roleSplit ? (
          <div className="mt-5 flex items-center gap-3" data-testid="role-reveal-split" aria-label={d.roleSplit(roleSplit[0], roleSplit[1])}>
            <span className="flex gap-1">{Array.from({ length: roleSplit[0] }).map((_, i) => <IcoTorch key={i} size={18} />)}</span>
            <span className="flex gap-1">{Array.from({ length: roleSplit[1] }).map((_, i) => <IcoEye key={i} size={18} />)}</span>
          </div>
        ) : null}
        <button className={`${BTN} btn-amber w-full max-w-[340px] lg:max-w-[440px] mt-5 !py-4 !text-lg`} onClick={onSeen}>{d.roleSeenBtn}</button>
        </div>
      </div>
    </div>
  );
}

/** Vote flip reveal (design 07, Saboteur gold-moment pattern):
 *  full-screen, client-local — dismissing it just hides it here and
 *  never blocks anyone else or touches engine state. Vote cards flip
 *  in one by one (staggered .anim-card-flip), then the big count and
 *  the approved/rejected banner pop.
 *  NOTE (Part C): Desktop-TR-VoteReveal.dc.html is a single CENTERED
 *  column (min-height 800, no left hero panel) — it does NOT follow
 *  the d1–d6 two-column pattern, so this overlay deliberately stays
 *  a centered overlay on laptop too. */
function VoteRevealOverlay({ d, team, votes, onDone }: {
  d: any; team: { id: string; name: string; avatar: React.ReactNode }[];
  votes: { id: string; name: string; avatar: React.ReactNode; choice: 'approve' | 'reject' }[];
  onDone: () => void;
}) {
  const approves = votes.filter(v => v.choice === 'approve').length;
  const rejects = votes.length - approves;
  const approved = approves > rejects;
  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center bg-[#0E1A2E] px-4 py-5 overflow-auto" data-testid="vote-reveal-overlay" role="dialog" aria-modal="true">
      <div className="w-full max-w-md flex flex-col items-center my-auto">
        <h2 className="disp text-[#FFFDF6] font-extrabold text-2xl text-center leading-tight">{d.votesReveal}</h2>
        <p className="font-bold text-[#A8B8D0] text-sm text-center mt-1">{d.voteTeamLine(team.map(p => p.name).join(', '))}</p>
        <div className="grid grid-cols-3 gap-2 w-full mt-4" style={{ perspective: '600px' }}>
          {votes.map((v, i) => (
            <div key={v.id} className="flex flex-col items-center min-w-0">
              <div data-testid="vote-flip-card" data-player-id={v.id} data-vote={v.choice}
                className={`anim-card-flip w-full aspect-[3/4] max-h-[104px] rounded-2xl border-[3px] border-white flex items-center justify-center ${v.choice === 'approve' ? 'bg-[#2E7D5B]' : 'bg-[#C23B32]'}`}
                style={{ animationDelay: `${i * 70}ms` }}>
                {v.choice === 'approve' ? <IcoCheck size={34} className="text-white" /> : <IcoCross size={34} className="text-white" />}
              </div>
              <span className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-[#33415E] bg-[#1B2A45] flex items-center justify-center -mt-4 relative z-10">{v.avatar}</span>
              <span className="font-extrabold text-[#FFFDF6] text-xs text-center truncate w-full mt-0.5">{v.name}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-5 mt-4">
          <span className="flex items-baseline gap-1.5">
            <span className="anim-num-bounce disp font-extrabold text-4xl text-[#34D399] leading-none" style={{ animationDelay: '450ms' }}>{approves}</span>
            <span className="font-extrabold text-[#A8B8D0] text-sm">{d.approveWord}</span>
          </span>
          <span className="w-px h-8 bg-[#33415E]" aria-hidden />
          <span className="flex items-baseline gap-1.5">
            <span className="anim-num-bounce disp font-extrabold text-4xl text-[#F87171] leading-none" style={{ animationDelay: '450ms' }}>{rejects}</span>
            <span className="font-extrabold text-[#A8B8D0] text-sm">{d.rejectWord}</span>
          </span>
        </div>
        <div className={`anim-award-pop mt-3 w-full max-w-[340px] rounded-2xl border-[3px] px-4 py-2.5 flex items-center justify-center gap-2 ${approved ? 'bg-[#2E7D5B]/25 border-[#2E7D5B]' : 'bg-[#C23B32]/25 border-[#C23B32]'}`} style={{ animationDelay: '550ms' }}>
          {approved ? <IcoCheck size={22} className="text-[#34D399]" /> : <IcoCross size={22} className="text-[#F87171]" />}
          <span className="disp font-extrabold text-lg text-[#FFFDF6]">{approved ? d.teamApprovedShort : d.teamRejectedShort}</span>
        </div>
        <button className={`${BTN} btn-amber w-full max-w-[340px] mt-4 !py-4 !text-lg`} onClick={onDone} data-testid="vote-reveal-continue">
          {approved ? d.doMission : d.continueBtn}
        </button>
      </div>
    </div>
  );
}

/** Mission result reveal (design 09): fanned mission cards (Fail
 *  cards spread evenly so the fan never hints at who played what),
 *  a tilted THẤT BẠI / THÀNH CÔNG stamp, the Fail count, the running
 *  score, one "Tiếp tục" tap. Client-local like the vote reveal. */
function MissionResultOverlay({ d, missionNo, fails, teamSize, failed, resWins, spyWins, onDone }: {
  d: any; missionNo: number; fails: number; teamSize: number; failed: boolean;
  resWins: number; spyWins: number; onDone: () => void;
}) {
  const cards: ('success' | 'fail')[] = Array.from({ length: teamSize }, () => 'success');
  for (let k = 0; k < fails; k++) {
    const pos = Math.min(teamSize - 1, Math.round(((k + 0.5) * teamSize) / Math.max(1, fails)) - 1);
    cards[Math.max(0, pos)] = 'fail';
  }
  return (
    <div className="fixed inset-0 z-[70] bg-[#0E1A2E] overflow-auto lg:overflow-hidden" data-testid="mission-result-overlay" role="dialog" aria-modal="true">
      <div className="min-h-full lg:h-full flex flex-col items-center lg:grid lg:grid-cols-[1fr_520px] lg:grid-rows-1">
        <LaptopHeroPanel eyebrow={d.resultHeroEyebrow} title={d.resultHeroTitle} sub={d.resultHeroSub} />
        <div className="w-full max-w-md lg:max-w-none mx-auto lg:mx-0 my-auto lg:my-0 flex flex-col items-center justify-center px-4 py-5 lg:py-4 lg:px-6 lg:border-l lg:border-[#33415E] lg:overflow-y-auto">
          <h2 className="disp text-[#FFFDF6] font-extrabold text-2xl text-center leading-tight">{d.missionResult} {missionNo}</h2>
          <p className="font-bold text-[#A8B8D0] text-sm text-center mt-1">{d.missionResultSub}</p>
        <div className="flex items-end justify-center mt-5 -space-x-1.5 px-2">
          {cards.map((c, i) => {
            const mid = (cards.length - 1) / 2;
            const rot = Math.round((i - mid) * 7);
            return (
              <span key={i} style={{ transform: `rotate(${rot}deg)` }} className="flex">
                <span data-testid="mission-result-card" data-card={c}
                  className={`anim-card-flip relative w-[64px] h-[92px] rounded-xl border-[3px] border-white flex flex-col items-center justify-center shadow-[0_4px_0_rgba(0,0,0,0.35)] ${c === 'fail' ? 'bg-[#C23B32]' : 'bg-[#2E7CD6]'}`}
                  style={{ animationDelay: `${i * 90}ms` }}>
                  {c === 'fail' ? <IcoBurst size={28} /> : <IcoStar size={28} className="text-white" />}
                  <span className="disp font-extrabold text-white text-[10px] mt-1 text-center leading-tight px-1">{c === 'fail' ? d.failCard : d.successCard}</span>
                </span>
              </span>
            );
          })}
        </div>
        <div className={`anim-award-pop mt-5 rounded-xl border-4 px-5 py-1.5 -rotate-6 ${failed ? 'border-[#C23B32] text-[#F87171]' : 'border-[#2E7CD6] text-[#7DB4F5]'}`} style={{ animationDelay: '500ms' }}>
          <span className="disp font-extrabold text-3xl uppercase tracking-wide">{failed ? d.missionFail : d.missionSuccess}</span>
        </div>
        <p className="font-extrabold text-[#FFFDF6] text-base mt-4">{d.failCardsCount(fails)}</p>
        <p className="font-extrabold text-sm mt-1 flex items-center gap-1.5">
          <IcoTorch size={15} /> {d.resistance} {resWins}
          <span className="text-[#A8B8D0] mx-1">·</span>
          <IcoEye size={15} /> {d.spy} {spyWins}
        </p>
        <button className={`${BTN} btn-amber w-full max-w-[340px] lg:max-w-[440px] mt-5 !py-4 !text-lg`} onClick={onDone} data-testid="mission-result-continue">
          {d.continueBtn}
        </button>
        </div>
      </div>
    </div>
  );
}

/** How to play — 2 pages with a pager, no inner scroll (design 11,
 *  PO rule: one viewport, no scroll). Page 0: two sides + role table
 *  (real ROLE_TABLE numbers) + 3 steps. Page 1: mission cards +
 *  team-size table (real TEAM_SIZES) + reject-5 rule. */
function HelpModal({ d, onClose }: { d: any; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const steps = [
    { n: 1, t: d.stepProposeT, s: d.stepProposeD },
    { n: 2, t: d.stepVoteT, s: d.stepVoteD },
    { n: 3, t: d.stepMissionT, s: d.stepMissionD },
  ];
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`${PANEL} max-w-lg w-full max-h-[85dvh] flex flex-col overflow-hidden p-0 ${TXT}`} onClick={e => e.stopPropagation()} data-testid="howto-modal" data-page={page}>
        <div className="flex-none px-4 sm:px-5 pt-3 sm:pt-4">
          <h2 className="text-2xl font-extrabold">{d.how}</h2>
          <p className={`font-bold text-sm ${TXT_MUTED} mt-0.5`}>{d.helpSub}</p>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3">
          {page === 0 ? (
            <>
              <div className="disp font-extrabold text-lg leading-none">{d.twoFactions}</div>
              <div className="flex gap-2 mt-2">
                <div className="flex-1 rounded-2xl border-2 border-[#2E7CD6] bg-[#2E7CD6]/10 px-3 py-1.5">
                  <p className="font-extrabold text-sm flex items-center gap-1.5"><IcoTorch size={16} /> {d.resistance}</p>
                  <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-0.5`}>{d.resWinHow}</p>
                </div>
                <div className="flex-1 rounded-2xl border-2 border-[#C23B32] bg-[#C23B32]/10 px-3 py-1.5">
                  <p className="font-extrabold text-sm flex items-center gap-1.5"><IcoEye size={16} /> {d.spy}</p>
                  <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} mt-0.5`}>{d.spyWinHow}</p>
                </div>
              </div>
              <div className="disp font-extrabold text-lg leading-none mt-3">{d.roleTableTitle}</div>
              <div className="flex flex-col gap-1 mt-2">
                {Object.keys(ROLE_TABLE).map(n => (
                  <div key={n} className="flex items-center gap-2 rounded-xl border-2 border-[#33415E] bg-[#0E1A2E] px-2.5 py-0.5">
                    <span className="font-extrabold text-[13px] w-[68px] shrink-0 whitespace-nowrap">{n} {d.playersUnit}</span>
                    <span className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-[#1B2A45] border border-[#33415E] font-extrabold text-sm py-0.5"><IcoTorch size={13} /> {ROLE_TABLE[Number(n)][0]}</span>
                    <span className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-[#1B2A45] border border-[#33415E] font-extrabold text-sm py-0.5"><IcoEye size={13} /> {ROLE_TABLE[Number(n)][1]}</span>
                  </div>
                ))}
              </div>
              <div className="disp font-extrabold text-lg leading-none mt-3">{d.eachMission}</div>
              <div className="flex flex-col gap-1 mt-2">
                {steps.map(s => (
                  <div key={s.n} className="flex items-start gap-2.5">
                    <span className="flex-none w-7 h-7 rounded-full bg-[#F5B02E] text-[#2B2016] disp font-extrabold text-sm flex items-center justify-center mt-0.5">{s.n}</span>
                    <p className="font-bold text-[13px] leading-snug"><span className="font-extrabold text-[#FFFDF6]">{s.t}. </span><span className={TXT_MUTED}>{s.s}</span></p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="disp font-extrabold text-lg leading-none">{d.missionCardsTitle}</div>
              <div className="flex gap-3 mt-2">
                <span className="w-[64px] h-[84px] rounded-xl border-[3px] border-[#FFFDF6] bg-[#2E7CD6] flex flex-col items-center justify-center rotate-[-5deg]">
                  <IcoStar size={24} className="text-white" />
                  <span className="disp font-extrabold text-white text-[10px] mt-1 text-center leading-tight px-1">{d.successCard}</span>
                </span>
                <span className="w-[64px] h-[84px] rounded-xl border-[3px] border-[#FFFDF6] bg-[#C23B32] flex flex-col items-center justify-center rotate-[5deg]">
                  <IcoBurst size={24} />
                  <span className="disp font-extrabold text-white text-[10px] mt-1 text-center leading-tight px-1">{d.failCard}</span>
                </span>
                <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED} flex-1 self-center`}>{d.cardsNote}</p>
              </div>
              <div className="disp font-extrabold text-lg leading-none mt-3">{d.teamSizesTitle}</div>
              <div className="flex flex-col gap-1 mt-2">
                {Object.keys(TEAM_SIZES).map(n => (
                  <div key={n} className="flex items-center gap-2 rounded-xl border-2 border-[#33415E] bg-[#0E1A2E] px-2.5 py-0.5">
                    <span className="font-extrabold text-[13px] w-[68px] shrink-0 whitespace-nowrap">{n} {d.playersUnit}</span>
                    <span className="flex gap-1 flex-1">
                      {TEAM_SIZES[Number(n)].map((sz, i) => (
                        <span key={i} className="flex-1 text-center rounded-lg bg-[#1B2A45] border border-[#33415E] font-extrabold text-sm py-0.5">{sz}{failsNeeded(Number(n), i) === 2 ? '*' : ''}</span>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
              <p className={`font-bold text-[13px] ${TXT_MUTED} mt-1`}>* {d.missionNeedsTwoFails}</p>
              <div className="disp font-extrabold text-lg leading-none mt-3">{d.reject5Title}</div>
              <div className="flex items-center gap-2 mt-2">
                <span className="flex gap-1 flex-none">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} className="w-3.5 h-3.5 rounded-full bg-[#C23B32] border-2 border-[#C23B32]" />
                  ))}
                </span>
                <span className="font-extrabold text-sm flex-none">5/5</span>
                <p className={`font-bold text-[13px] leading-snug ${TXT_MUTED}`}>{d.reject5Desc}</p>
              </div>
            </>
          )}
        </div>
        <div className="flex-none px-4 sm:px-5 pb-3 sm:pb-4 pt-2 flex items-center gap-2">
          {page === 1 && (
            <button className={`${BTN} bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] flex-1`} data-testid="howto-back" onClick={() => setPage(0)}>{d.howBack}</button>
          )}
          <span className="flex-none flex gap-1.5 justify-center" aria-hidden>
            <span className={`w-2 h-2 rounded-full ${page === 0 ? 'bg-[#F5B02E]' : 'bg-[#33415E]'}`} />
            <span className={`w-2 h-2 rounded-full ${page === 1 ? 'bg-[#F5B02E]' : 'bg-[#33415E]'}`} />
          </span>
          {page === 0 ? (
            <button className={`${BTN} btn-amber flex-1`} data-testid="howto-next" onClick={() => setPage(1)}>{d.howNext}</button>
          ) : (
            <button className={`${BTN} btn-amber flex-1`} data-testid="howto-ok" onClick={onClose}>OK</button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResistanceApp() {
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
  // Team proposal picker (leader only).
  const [teamPick, setTeamPick] = useState<string[]>([]);
  const [linkCopied, setLinkCopied] = useState(false);
  // Role reveal (design 03/03b): one local overlay per game entry.
  const [roleEntry, setRoleEntry] = useState(0);
  const [roleDismissedEntry, setRoleDismissedEntry] = useState(0);
  // Vote flip reveal (design 07) + mission result reveal (design 09):
  // client-local overlays, one per closed vote / resolved mission —
  // dismissing one just hides it here, never blocks anyone else.
  const [voteEntry, setVoteEntry] = useState(0);
  const [voteDismissedEntry, setVoteDismissedEntry] = useState(0);
  const [voteSnap, setVoteSnap] = useState<{ approves: number; rejects: number; team: string[]; leaderId: string | null; votes: Record<string, VoteChoice> } | null>(null);
  const prevStageRef = useRef<string | null>(null);
  const [missionEntry, setMissionEntry] = useState(0);
  const [missionDismissedEntry, setMissionDismissedEntry] = useState(0);
  const [missionSnap, setMissionSnap] = useState<{ missionNo: number; fails: number; teamSize: number; failed: boolean } | null>(null);
  const prevResultsRef = useRef('');
  const missionWatchStartedRef = useRef(false);
  // Mission card picker (design 08): select first, then confirm.
  const [pickedCard, setPickedCard] = useState<'success' | 'fail' | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    const ph = pub?.phase ?? 'lobby';
    if (ph === 'playing' && prevPhaseRef.current !== 'playing') setRoleEntry(e => e + 1);
    prevPhaseRef.current = ph;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.phase]);
  // A vote just closed when the stage leaves 'vote' (approved -> mission,
  // rejected -> propose, 5th rejection -> results). The mission record
  // carries the ballots; the stage edge fires exactly once per close,
  // even when two closes cast identical votes in identical order.
  useEffect(() => {
    const st = pub?.stage ?? null;
    const prev = prevStageRef.current;
    prevStageRef.current = st;
    if (!pub || pub.missions.length === 0) { if (voteSnap) setVoteSnap(null); return; }
    if (prev !== 'vote' || st === 'vote') return;
    const rec = pub.missions[pub.missionIndex];
    if (!rec || Object.keys(rec.votes).length === 0) return;
    const approves = Object.values(rec.votes).filter(v => v === 'approve').length;
    const rejects = Object.values(rec.votes).filter(v => v === 'reject').length;
    setVoteSnap({ approves, rejects, team: [...rec.team], leaderId: rec.leaderId, votes: { ...rec.votes } });
    setVoteEntry(e => e + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.stage, pub?.missions, pub?.missionIndex]);
  // A mission just resolved when a record's result flips null -> set.
  useEffect(() => {
    if (!pub) return;
    const resultsKey = JSON.stringify(pub.missions.map(m => m.result));
    const prev = prevResultsRef.current;
    prevResultsRef.current = resultsKey;
    if (!missionWatchStartedRef.current) { missionWatchStartedRef.current = true; return; }
    if (!resultsKey.includes('"success"') && !resultsKey.includes('"fail"')) { if (missionSnap) setMissionSnap(null); return; }
    const prevArr: (string | null)[] = prev ? JSON.parse(prev) : [];
    const idx = pub.missions.findIndex((m, i) => m.result !== null && prevArr[i] !== m.result);
    if (idx < 0) return;
    const rec = pub.missions[idx];
    setMissionSnap({ missionNo: idx + 1, fails: rec.fails ?? 0, teamSize: teamSizeFor(pub.players.length, idx), failed: rec.result === 'fail' });
    setMissionEntry(e => e + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.missions]);
  const [seenChat, setSeenChat] = useState(0);
  const unreadChat = Math.max(0, (pub?.chat.length ?? 0) - seenChat);
  useEffect(() => { setSeenChat(pub?.chat.length ?? 0); }, [pub?.phase]);
  useEffect(() => { setTeamPick([]); setPickedCard(null); }, [pub?.phase, pub?.missionIndex, pub?.stage]);
  const recordedSession = useRef(false);
  const netRef = useRef<Net | null>(null);
  const voiceRef = useRef<VoiceHandle | null>(null);
  const [voiceSpeaker, setVoiceSpeaker] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMic, setVoiceMic] = useState<'off' | 'busy' | 'on'>('off');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(new Set());
  const autoVoiceRef = useRef('');
  const voiceOptOutRef = useRef(false);
  const phase = pub?.phase ?? 'lobby';
  // Lobby rows + panels go compact once the room gets crowded (6+):
  // 10 full-size rows overflow both viewports, so avatar/padding shrink.
  const lobbyCrowded = (pub?.players.length ?? 0) >= 6;
  const toggleGuard = useRef(0);
  const isLaptop = useIsLaptop();

  const me = pub?.players.find(p => p.id === joined?.playerId);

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
          if (m === 'NET_LOST') { setConnLost(true); return; }
          if (m === 'NET_OK') { setConnLost(false); return; }
          if (m === 'STATUS_MIGRATING') { setMigrating(true); return; }
          if (m === 'STATUS_CREATING') setStatus(d.statusCreating);
          else if (m.startsWith('STATUS_CONNECTING:')) setStatus(d.statusConnecting(m.slice('STATUS_CONNECTING:'.length)));
          else setStatus(m);
        },
        onPromoted: () => { setJoined(j => (j ? { ...j, isHost: true } : j)); },
      }, 'the-resistance');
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

  const prevPub = useRef<{ phase?: string } | null>(null);
  useEffect(() => {
    if (!pub || !joined) return;
    if (pub.phase === 'results' && prevPub.current?.phase !== 'results' && !recordedSession.current) {
      recordedSession.current = true;
      const iWon = (pub.winner === 'resistance' && priv?.myRole === 'resistance')
        || (pub.winner === 'spies' && priv?.myRole === 'spy');
      sfx(iWon ? 'win' : 'lose', muted);
    }
    if (pub.phase === 'lobby') recordedSession.current = false;
    prevPub.current = { phase: pub.phase };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub]);

  // A soft chime when a phase that needs me starts.
  const prevStage = useRef<string | null>(null);
  useEffect(() => {
    if (!pub || pub.phase !== 'playing') return;
    const key = `${pub.stage}:${pub.missionIndex}:${pub.leaderId === joined?.playerId}:${(pub.proposedTeam ?? []).includes(joined?.playerId ?? '')}`;
    if (prevStage.current !== null && prevStage.current !== key) sfx('pop', muted);
    prevStage.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.stage, pub?.missionIndex, pub?.leaderId, pub?.proposedTeam]);

  useEffect(() => { setChatSheet(false); }, [phase]);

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
      }, 'the-resistance', getNet().getBrokerUrl?.());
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

  /* ---------- derived game state ---------- */
  const tone = 'navy' as const;
  const connected = pub?.players.filter(p => p.connected).length ?? 0;
  const playerName = (id?: string | null) => pub?.players.find(p => p.id === id)?.name ?? '';
  const avatarNode = (id: string, size: number) => {
    const pl = pub?.players.find(x => x.id === id);
    return <PlayerAvatar avatarId={pl?.avatar} size={size} fallback={<MouseAvatar seed={id} size={size} state="awake" />} />;
  };
  const others = pub?.players.filter(p => p.id !== joined?.playerId) ?? [];
  const isLeader = pub?.phase === 'playing' && pub.leaderId === joined?.playerId;
  // Part C: on laptop the proposing leader and the whole mission stage
  // get dedicated 2-column screens instead of the table (phone keeps
  // the table). Non-leaders keep the table during propose.
  const showProposeLaptop = isLaptop && pub?.phase === 'playing' && pub?.stage === 'propose' && isLeader;
  const showMissionLaptop = isLaptop && pub?.phase === 'playing' && pub?.stage === 'mission';
  const teamSize = pub ? teamSizeFor(pub.players.length, pub.missionIndex) : 0;
  const myRole = priv?.myRole ?? null;
  const showRoleReveal = phase === 'playing' && !!myRole && roleEntry > 0 && roleDismissedEntry !== roleEntry;
  const showVoteReveal = phase === 'playing' && !!voteSnap && voteEntry > 0 && voteDismissedEntry !== voteEntry;
  const showMissionResult = (phase === 'playing' || phase === 'results') && !!missionSnap && missionEntry > 0 && missionDismissedEntry !== missionEntry;
  const roleSplit = pub ? (ROLE_TABLE[pub.players.length] ?? null) : null;
  const inTeam = !!pub?.proposedTeam?.includes(joined?.playerId ?? '');
  const iVoted = !!pub?.votedIds?.includes(joined?.playerId ?? '');
  const iPlayed = !!pub?.missionPlayedIds?.includes(joined?.playerId ?? '');
  const myVoteStage = pub?.phase === 'playing' && pub.stage === 'vote';
  const myMissionStage = pub?.phase === 'playing' && pub.stage === 'mission' && inTeam && !iPlayed;
  const needsTwoFails = pub ? failsNeeded(pub.players.length, pub.missionIndex) === 2 : false;
  const resWins = pub?.missions.filter(m => m.result === 'success').length ?? 0;
  const spyWins = pub?.missions.filter(m => m.result === 'fail').length ?? 0;

  const feedText = (e: FeedEntry | null | undefined): string | null => {
    if (!e) return null;
    const by = playerName(e.by);
    const teamNames = (e.team ?? []).map(playerName).join(', ');
    switch (e.kind) {
      case 'proposed': return d.fedProposed(by, teamNames);
      case 'vote-approved': return d.fedVoteApproved(e.approves ?? 0, e.rejects ?? 0);
      case 'vote-rejected': return d.fedVoteRejected(e.approves ?? 0, e.rejects ?? 0);
      case 'mission-success': return d.fedMissionSuccess(e.fails ?? 0);
      case 'mission-fail': return d.fedMissionFail(e.fails ?? 0);
      case 'win': return e.winner === 'resistance' ? d.fedWinResistance : d.fedWinSpies;
      default: return null;
    }
  };

  const chatAside = pub && phase === 'playing' && (
    <aside className="hidden lg:flex flex-col min-h-0">
      <div className={`${PANEL} p-3 flex flex-col flex-1 min-h-0`}>
        <div className={`disp font-extrabold text-lg mb-2 ${TXT}`}>{d.chatTitle}</div>
        <ChatPanel chat={pub.chat} myId={joined?.playerId ?? ''} d={d} height="flex" onChat={onChat} reactions={RES_REACTIONS} />
      </div>
    </aside>
  );
  const chatPreviewBar = pub && lastChat && (
    <button className="lg:hidden w-full text-left bg-[#1B2A45] border-2 border-[#33415E] rounded-2xl px-3 py-2 mb-2 flex items-center gap-2" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
      <span className={`font-bold text-sm ${TXT_MUTED} shrink-0 inline-flex items-center gap-1`}><IcoChat size={14} /> {lastChat.fromName}: </span>
      <span className={`font-bold text-sm truncate flex-1 ${TXT}`}>{chatPreview(d, lastChat.text, RES_REACTIONS)}</span>
      {unreadChat > 0 && <span className="flex-none bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-6 h-6 px-1.5 flex items-center justify-center">{unreadChat}</span>}
    </button>
  );

  const togglePick = (id: string) => {
    setTeamPick(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= teamSize) return prev;
      return [...prev, id];
    });
  };

  /* ---------- landing ---------- */
  if (!joined) {
    return (
      <div className={`min-h-dvh ${PAGE_BG} text-[#2B2016]`} style={{ background: 'radial-gradient(120% 55% at 50% 0%, #1E3A5F 0%, #0E1A2E 62%)' }}>
        <div className="max-w-md lg:max-w-5xl mx-auto">
          <div className="flex items-center gap-2 px-3 pt-3">
            <button className="disp font-extrabold text-[#FFFDF6] text-sm bg-[#1B2A45] border-2 border-[#33415E] rounded-full px-3 py-2.5 push" onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>
            <span className="flex-1" />
            <button title={muted ? d.soundOff : d.soundOn} aria-label={muted ? d.soundOff : d.soundOn} className="w-11 h-11 push rounded-full bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] flex items-center justify-center" onClick={toggleMuted}><IcoSpeaker muted={muted} size={20} /></button>
            <button className="hidden sm:flex disp font-extrabold text-[#FFFDF6] text-sm bg-[#1B2A45] border-2 border-[#33415E] rounded-full px-3 py-2.5 push" onClick={() => setShowHelp(true)}>{d.how}</button>
            <span className="inline-flex rounded-full overflow-hidden border-2 border-[#33415E] text-sm font-black">
              <button className={`px-2.5 py-1 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#1B2A45] text-[#A8B8D0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'vi'); setLang('vi'); }}>VI</button>
              <button className={`px-2.5 py-1 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#1B2A45] text-[#A8B8D0]'}`} onClick={() => { localStorage.setItem('ct_lang', 'en'); setLang('en'); }}>EN</button>
            </span>
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-center lg:min-h-[calc(100dvh-64px)] lg:px-6">
            <div className="lg:flex lg:flex-col lg:justify-center lg:gap-10 lg:py-8">
              <div className="text-center px-4 pt-4 lg:pt-0">
                <div className="flex justify-center"><IcoTorch size={30} /></div>
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] mt-1.5">{d.kicker}</p>
                <h1 className="disp text-[#FFFDF6] font-extrabold text-4xl sm:text-5xl leading-none mt-2 whitespace-nowrap">{d.title}</h1>
                <p className="text-[#A8B8D0] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <HeroMissions d={d} />
            </div>
            <div className="px-4 pt-4 pb-6 mt-3 lg:mt-0">
              <div className="hidden lg:block mb-3">
                <h2 className="disp text-[#FFFDF6] font-extrabold text-3xl leading-none">{d.joinHeading}</h2>
                <p className="text-[#A8B8D0] font-bold text-sm mt-1.5 leading-snug">{d.joinSub}</p>
              </div>
              <label className={`disp font-extrabold text-sm ${TXT}`}>{d.name}</label>
              <input className={`${INP_DARK} w-full px-4 py-3 font-bold mt-1`} placeholder="VD: An"
                value={name} maxLength={20} onChange={e => { setName(e.target.value); sessionStorage.setItem('ct_name', e.target.value); }} />
              {!joinMode && (<button className={`${BTN} btn-amber w-full mt-3`} disabled={!name.trim() || !!status}
                onClick={() => { setError(''); getNet().createRoom(name.trim()); }}>{d.create}</button>)}
              {!name.trim() && <p className={`text-center font-bold ${TXT_MUTED} text-sm mt-2`}>{d.nameFirst}</p>}
              {!joinMode && (<div className="flex items-center gap-3 mt-4 mb-3">
                <span className="flex-1 border-t-2 border-[#33415E]" />
                <span className={`disp font-extrabold text-xs ${TXT_FAINT} tracking-wide`}>{d.orJoinFriend}</span>
                <span className="flex-1 border-t-2 border-[#33415E]" />
              </div>)}
              <div className="flex gap-2">
                <input className={`${INP_DARK} flex-1 min-w-0 px-4 py-3 font-bold uppercase`} placeholder={d.codePh}
                  value={roomCodeInput} maxLength={5} onChange={e => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  onKeyDown={e => { if (e.key === 'Enter' && roomCodeInput.trim() && name.trim()) getNet().joinRoom(roomCodeInput.trim(), name.trim()); }} />
                <button className={`${BTN} ${joinMode ? 'bg-[#C23B32] text-white' : 'btn-dark'}`} disabled={!name.trim() || !roomCodeInput.trim() || !!status}
                  onClick={() => { setError(''); getNet().joinRoom(roomCodeInput.trim(), name.trim()); }}>{d.join}</button>
              </div>
              {joinMode && (<p className="text-center mt-3"><button className={`font-bold text-sm ${TXT_MUTED} underline inline-flex items-center gap-1`} onClick={() => setForceCreate(true)}><IcoPlus size={13} /> {d.create}</button></p>)}
              {status && <p className={`text-center font-bold mt-3 ${TXT}`}>{status} <button className="text-red-400 font-extrabold ml-1 inline-flex items-center gap-0.5" onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } try { getNet().leave(); } catch { /* ignore */ } location.href = location.pathname; }}><IcoCross size={12} /> {d.cancelConnect}</button></p>}
              {error && <><p className="text-center font-bold text-red-400 mt-3">{error}</p><RetryDefaultButton d={d} /></>}
              {!status && !error && <p className={`text-center ${TXT_MUTED} font-bold text-sm mt-4`}>{d.landingFoot}</p>}
              <p className="text-center mt-3">
                <button className={`font-bold text-sm ${TXT_MUTED} underline`} onClick={() => setShowHelp(true)}>{d.how}</button>
              </p>
            </div>
          </div>
          {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-dvh ${PAGE_BG} text-[#FFFDF6] transition-colors duration-1000`} style={{ background: 'radial-gradient(120% 45% at 50% 0%, #1E3A5F 0%, #0E1A2E 55%)' }}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-3 py-1.5">
        <TopBar logo={<IcoMask size={24} />} d={d} lang={lang} muted={muted} onToggleMuted={toggleMuted} onHelp={() => setShowHelp(true)} onToggleLang={() => setLang(l => { const n: Lang = l === 'en' ? 'vi' : 'en'; localStorage.setItem('ct_lang', n); return n; })} voice={voice} tone={tone} />
        {phase !== 'lobby' && (<button className={phase === 'results' ? 'disp font-extrabold text-[#F5B02E] text-xs mb-1' : 'disp font-extrabold text-[#F5B02E] text-sm mb-2'} onClick={() => { location.href = location.pathname; }}>{d.backToHub}</button>)}
        {connLost && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.connLost}</div>}
        {migrating && <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-3 py-2 mb-2 font-bold text-amber-800 text-center">{d.statusMigrating}</div>}
        {error && <><div className="bg-red-100 border-2 border-red-400 rounded-2xl px-3 py-2 mb-2 font-bold text-red-700 text-center">{error}</div><RetryDefaultButton d={d} /></>}

        {phase === 'lobby' && (
          <div className="lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
            <div className="hidden lg:flex lg:flex-col lg:justify-center lg:min-h-[480px] lg:py-6">
              <div className="text-center">
                <div className="flex justify-center"><IcoTorch size={30} /></div>
                <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-[11px] mt-1.5">{d.kicker}</p>
                <h2 className="disp text-[#FFFDF6] font-extrabold text-5xl leading-none mt-2">{d.title}</h2>
                <p className="text-[#A8B8D0] font-bold mt-2 leading-snug">{d.subtitle}</p>
              </div>
              <HeroMissions d={d} playerCount={pub!.players.length} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-3 mb-1">
                <button className={`${lobbyCrowded ? 'w-9 h-9 text-lg' : 'w-11 h-11 text-xl'} flex-none rounded-2xl bg-[#1B2A45] border-2 border-[#33415E] push font-extrabold ${TXT}`} onClick={() => { location.href = location.pathname; }} aria-label={d.backToHub} title={d.backToHub}>‹</button>
                <div className="min-w-0">
                  <h2 className={`disp font-extrabold leading-none ${lobbyCrowded ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'} ${TXT}`}>{d.lobby}</h2>
                  <p className={`font-bold ${TXT_MUTED} text-sm mt-1`}>{d.title} · 5–10 {lang === 'vi' ? 'người' : 'players'}</p>
                </div>
              </div>
              <div className={`bg-[#1B2A45] border-[3px] border-[#F5B02E]/70 rounded-[20px] px-4 ${lobbyCrowded ? 'py-0.5' : 'py-1'} flex items-center gap-3 shadow-[0_4px_0_#081120]`}>
                <div className="min-w-0">
                  <div className="disp text-[#F5B02E] font-extrabold text-[11px] tracking-[0.18em]">{d.roomCode}</div>
                  <div className={`disp font-extrabold ${lobbyCrowded ? 'text-2xl' : 'text-3xl'} tracking-[0.18em] text-[#FFFDF6] leading-none ${lobbyCrowded ? 'mt-0.5' : 'mt-1'}`} data-testid="room-code">{pub!.roomCode}</div>
                </div>
                <span className="flex-1" />
                <button className="disp flex-none px-3 py-2 rounded-2xl font-extrabold hard push bg-[#F5B02E] text-[#2B2016] text-sm inline-flex items-center gap-1.5" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split('?')[0] + `?game=the-resistance&room=${pub!.roomCode}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1500); } catch { /* ignore */ } }}>{linkCopied ? <><IcoCheck size={14} /> {d.copied}</> : <><IcoLink size={14} /> {d.copyLink}</>}</button>
              </div>
              <div className={lobbyCrowded ? 'mt-1.5' : 'mt-2'}>
                <div className={`${PANEL} ${lobbyCrowded ? 'p-1.5' : 'p-2.5'}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className={`disp font-extrabold ${lobbyCrowded ? 'text-lg' : 'text-xl'} ${TXT}`}>{d.players}</h3>
                    <span className="flex items-center gap-2">
                      {joined.isHost && pub!.players.length < MAX_PLAYERS && (
                        <button data-testid="add-bot" className="disp font-extrabold text-xs bg-[#1B2A45] border-2 border-[#33415E] text-[#7DB4F5] rounded-full px-2.5 py-1 push" onClick={() => { getNet().nightAction('addBot'); }}>+ {d.addBot}</button>
                      )}
                      <span className={`font-bold ${TXT_MUTED} text-sm`}>{connected}/{MAX_PLAYERS} · {d.needAtLeast(MIN_PLAYERS)}</span>
                    </span>
                  </div>
                  <div className={lobbyCrowded ? 'flex flex-col gap-0.5 my-1' : 'flex flex-col gap-1 my-1.5 lg:gap-1 lg:my-1'}>
                    {pub!.players.map(p => (
                      <div key={p.id} className={`flex items-center ${lobbyCrowded ? 'gap-2 rounded-xl px-2.5 py-0.5' : 'gap-2.5 lg:gap-2 rounded-2xl px-3 py-1 lg:py-0.5'} ${p.id === joined.playerId ? 'bg-[#0E1A2E] ring-2 ring-amber-400' : 'bg-[#0E1A2E]'} ${TXT}`}>
                        <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={lobbyCrowded ? 24 : 32} fallback={<MouseAvatar seed={p.id} size={lobbyCrowded ? 24 : 32} state="awake" />} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-extrabold truncate">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                          {!p.connected && <span className="text-red-400 text-xs font-bold">{d.offline}</span>}
                        </span>
                        {p.isHost && <span className="flex-none inline-flex items-center gap-0.5 text-xs font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-2 py-1"><IcoCrown size={12} /> {d.host}</span>}
                        {p.isBot && <span className="flex-none text-xs font-extrabold bg-[#33415E] text-[#A8B8D0] rounded-full px-2 py-1">{d.botTag}</span>}
                        {joined.isHost && p.id !== joined.playerId && (
                          <span role="button" title={p.isBot ? d.removeBot : d.kick}
                            onClick={() => { if (p.isBot) getNet().nightAction('removeBot', p.id); else getNet().kick(p.id); }}
                            className="flex-none text-xs bg-red-500/20 text-red-300 font-bold rounded-full px-2 py-1 cursor-pointer hover:bg-red-500/30 inline-flex items-center gap-1"><IcoCross size={11} /> {p.isBot ? d.removeBot : d.kick}</span>)}
                      </div>
                    ))}
                    {10 - pub!.players.length > 0 && (
                      <div className={`rounded-2xl border-2 border-dashed border-[#33415E] px-3 ${lobbyCrowded ? 'py-0.5' : 'py-1.5'} text-center ${TXT_FAINT} font-bold text-xs hidden lg:block`}>{lang === 'vi' ? `Còn ${10 - pub!.players.length} chỗ trống` : `${10 - pub!.players.length} seats left`}</div>
                    )}
                  </div>
                  <button className={`${BTN} ${lobbyCrowded ? '!py-1.5' : '!py-2'} bg-[#0E1A2E] text-[#F87171] border-2 border-[#33415E] w-full mt-1.5 hidden lg:block`} onClick={() => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } getNet().leave(); setJoined(null); setPub(null); setPriv(null); }}>{d.leave}</button>
                </div>
                {/* Role split for the current headcount (design 02) — real
                    numbers from ROLE_TABLE, updates as players join/leave. */}
                {ROLE_TABLE[pub!.players.length] && (
                  <div className={`${PANEL} px-3 ${lobbyCrowded ? 'py-1 mt-1' : 'py-2 mt-2'}`} data-testid="role-split">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`disp font-extrabold ${lobbyCrowded ? 'text-sm' : 'text-base'} ${TXT}`}>{pub!.players.length} {lang === 'vi' ? 'người' : 'players'}</span>
                      <span className={`font-bold text-sm ${TXT_MUTED}`}>{d.roleSplit(ROLE_TABLE[pub!.players.length][0], ROLE_TABLE[pub!.players.length][1])}</span>
                      <span className="flex-1" />
                      <span className="flex items-center gap-2">
                        <span className="flex gap-0.5">{Array.from({ length: ROLE_TABLE[pub!.players.length][0] }).map((_, i) => <IcoTorch key={i} size={lobbyCrowded ? 13 : 15} />)}</span>
                        <span className="flex gap-0.5">{Array.from({ length: ROLE_TABLE[pub!.players.length][1] }).map((_, i) => <IcoEye key={i} size={lobbyCrowded ? 13 : 15} />)}</span>
                      </span>
                    </div>
                  </div>
                )}
                <div className={`${PANEL} ${lobbyCrowded ? 'p-1.5 mt-1 lg:mt-0' : 'p-2.5 mt-2 lg:mt-0'}`}>
                  <h3 className={`disp font-extrabold ${lobbyCrowded ? 'text-lg' : 'text-xl'} ${TXT}`}>{d.settingsTitle}</h3>
                  {joined.isHost && (
                    <div className={lobbyCrowded ? 'mt-1.5 space-y-2' : 'mt-2 space-y-3'}>
                      <div>
                        <div className={`disp font-extrabold text-sm mb-1 ${TXT}`}>{d.turnTime}</div>
                        <div className="flex gap-1.5">
                          {[30, 60, 90, 0].map(v => (
                            <button key={v} data-testid={`turn-seconds-${v}`} data-val={String(v)} aria-pressed={pub!.config.turnSeconds === v}
                              onClick={() => { const n = Date.now(); if (n - toggleGuard.current < 500) return; toggleGuard.current = n; getNet().nightAction('setConfig', undefined, { config: { turnSeconds: v } }); }}
                              className={`flex-1 px-1 ${lobbyCrowded ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[44px]'} rounded-full border-2 font-extrabold text-sm push ${pub!.config.turnSeconds === v ? 'bg-[#F5B02E] border-[#2B2016] text-[#2B2016]' : 'bg-[#0E1A2E] border-[#33415E] text-[#A8B8D0]'}`}>{v === 0 ? d.freeTime : d.secondsUnit(v)}</button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                  {!joined.isHost && (
                    <p className={`font-bold text-sm ${TXT_MUTED} mt-2 flex items-center gap-1`}><IcoClock size={14} /> {pub!.config.turnSeconds === 0 ? d.freeTime : d.secondsUnit(pub!.config.turnSeconds)}</p>
                  )}
                  {joined.isHost ? (
                    <>
                      <button className={`${BTN} btn-amber w-full ${lobbyCrowded ? 'mt-1.5 !py-2.5' : 'mt-2'}`} disabled={connected < MIN_PLAYERS}
                        onClick={() => { setError(''); getNet().startGame(); }}>{d.start}</button>
                      {connected < MIN_PLAYERS && <p className="text-center font-bold text-red-400 text-sm mt-2">{d.need5}</p>}
                    </>
                  ) : (
                    <p className={`text-center font-bold ${TXT_MUTED} mt-3`}>{d.waiting}</p>
                  )}
                </div>
              </div>
              {chatPreviewBar}
            </div>
          </div>
        )}

        {phase === 'playing' && pub && (
          <>
            {showProposeLaptop ? (
              <ProposeLaptopScreen d={d} pub={pub} teamPick={teamPick} teamSize={teamSize} myId={joined.playerId} onTogglePick={togglePick} onConfirm={() => { getNet().nightAction('proposeTeam', undefined, { teamIds: teamPick }); }} migrating={migrating} />
            ) : showMissionLaptop ? (
              <MissionLaptopScreen d={d} pub={pub} myMissionStage={myMissionStage} inTeam={inTeam} iPlayed={iPlayed} pickedCard={pickedCard} setPickedCard={setPickedCard} myRole={myRole} needsTwoFails={needsTwoFails} migrating={migrating} onPlay={(card) => getNet().nightAction('playMission', undefined, { card })} />
            ) : (
          <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
            <div className="min-w-0">
              <MissionTrack pub={pub} />
              {/* score + reject track */}
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className={`font-extrabold text-sm ${TXT}`}>{d.resistance} <span className="text-[#7DB4F5]">{resWins}</span> · {d.spy} <span className="text-[#F87171]">{spyWins}</span></span>
                <span className="flex-1" />
                <span className={`font-bold text-xs ${TXT_MUTED}`}>{d.rejectTrack}</span>
                <span className="flex gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} data-testid="reject-dot" data-filled={i < pub.rejectCount ? '1' : '0'}
                      className={`w-3.5 h-3.5 rounded-full border-2 ${i < pub.rejectCount ? 'bg-[#C23B32] border-[#C23B32]' : 'bg-transparent border-[#33415E]'}`} />
                  ))}
                </span>
                <span className="font-extrabold text-xs text-[#FFFDF6]">{pub.rejectCount}/5</span>
                {pub.rejectCount >= 3 && <span className="font-extrabold text-xs text-[#F87171]">{d.rejectWarning(pub.rejectCount)}</span>}
              </div>
              <div className="flex items-center justify-center gap-2 mt-1.5">
                <TimerPill endsAt={pub.turnEndsAt} />
                <span className={`font-extrabold text-sm ${TXT}`}>{d.missionOf(pub.missionIndex + 1, MISSION_COUNT)}</span>
              </div>

              {/* players — square cards with big avatars (design 04);
                  tap to pick when I am the proposing leader */}
              <div className="grid grid-cols-4 lg:grid-cols-5 gap-1.5 sm:gap-2 mt-1.5">
                {pub.players.map(p => {
                  const inProposed = !!pub.proposedTeam?.includes(p.id);
                  const picked = teamPick.includes(p.id);
                  const voted = pub.votedIds?.includes(p.id);
                  const played = pub.missionPlayedIds?.includes(p.id);
                  const isTurnLeader = pub.leaderId === p.id;
                  const clickable = pub.stage === 'propose' && isLeader;
                  return (
                    <button key={p.id} data-testid="player-row" data-player-id={p.id}
                      data-in-team={inProposed ? '1' : '0'} data-voted={voted ? '1' : '0'}
                      disabled={!clickable} onClick={() => togglePick(p.id)}
                      className={`min-w-0 rounded-2xl px-1 py-1.5 lg:py-2.5 border-2 transition flex flex-col items-center ${picked ? 'bg-[#F5B02E]/20 border-[#F5B02E] ring-2 ring-[#F5B02E]' : inProposed ? 'bg-[#1B2A45] border-[#F5B02E]/70' : 'bg-[#1B2A45] border-[#33415E]'} ${isTurnLeader ? 'ring-4 ring-amber-400' : ''} ${!p.connected ? 'opacity-60' : ''}`}>
                      <span className="relative flex-none">
                        <span className={`block rounded-full overflow-hidden ${isTurnLeader ? 'ring-[3px] ring-[#F5B02E]' : ''}`}>
                          <span className="block lg:hidden"><PlayerAvatar avatarId={p.avatar} size={40} fallback={<MouseAvatar seed={p.id} size={40} state="awake" />} /></span>
                          <span className="hidden lg:block"><PlayerAvatar avatarId={p.avatar} size={56} fallback={<MouseAvatar seed={p.id} size={56} state="awake" />} /></span>
                        </span>
                        {isTurnLeader && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10"><IcoCrown size={16} /></span>}
                        {picked && <span className="absolute -top-1.5 -right-1.5 z-10 w-5 h-5 rounded-full bg-[#2E7CD6] border-2 border-white flex items-center justify-center"><IcoCheck size={11} className="text-white" /></span>}
                        <span className="absolute -bottom-1 -right-1 z-10"><TurnDot state={isTurnLeader ? 'turn' : (pub.stage === 'vote' && voted) || (pub.stage === 'mission' && inProposed && played) ? 'done' : 'idle'} size={20} /></span>
                        {speakingIds.has(p.id) && <span className="absolute -bottom-1 -left-1 w-3 h-3 rounded-full bg-green-500 border-2 border-[#1B2A45]" aria-hidden />}
                      </span>
                      <span className={`block font-extrabold text-[13px] lg:text-[15px] leading-tight truncate w-full text-center mt-1.5 lg:mt-2 ${TXT}`}>{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}{!p.connected ? ` (${d.offline})` : ''}</span>
                      <span className="flex items-center justify-center gap-1 mt-1 flex-wrap min-h-[18px]">
                        {isTurnLeader && <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold bg-[#F5B02E] text-[#2B2016] rounded-full px-1.5 py-0.5 whitespace-nowrap"><IcoCrown size={11} /> {d.leader}</span>}
                        {inProposed && <span className="inline-flex items-center text-[11px] font-extrabold bg-[#2E7CD6] text-white rounded-full px-1.5 py-0.5 whitespace-nowrap">{d.inTeam}</span>}
                        {pub.stage === 'vote' && voted && <span className="inline-flex items-center text-[11px] font-extrabold text-[#34D399] whitespace-nowrap"><IcoCheck size={11} /> {d.voted}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* my role card — always visible to me, never to others
                  (hidden while the mission panel is up: the cards already
                  encode my role, and the phone mission screen needs the room) */}
              {myRole && pub.stage !== 'mission' && (
                <div data-testid="role-card" data-role={myRole}
                  className={`mt-2 rounded-[24px] border-[3px] px-4 py-2 lg:py-3 flex items-center gap-3 ${pub.stage === 'vote' ? 'max-lg:hidden' : ''} ${myRole === 'spy' ? 'bg-[#C23B32]/15 border-[#C23B32]' : 'bg-[#2E7CD6]/15 border-[#2E7CD6]'}`}>
                  <span className={`flex-none w-11 h-11 lg:w-14 lg:h-14 rounded-2xl flex items-center justify-center ${myRole === 'spy' ? 'bg-[#C23B32] text-white' : 'bg-[#2E7CD6] text-white'}`}>
                    {myRole === 'spy' ? <IcoMask size={24} /> : <IcoCheck size={24} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold text-sm lg:text-base text-[#FFFDF6]">{d.myRole}: {myRole === 'spy' ? d.spy : d.resistance}</span>
                    {myRole === 'spy' && (
                      <span className="block font-bold text-xs text-[#A8B8D0] truncate">
                        {priv?.fellowSpies?.length
                          ? `${d.fellowSpies} ${priv.fellowSpies.map(playerName).join(', ')}`
                          : d.noFellowSpies}
                      </span>
                    )}
                    {myRole === 'resistance' && <span className="block font-bold text-xs text-[#A8B8D0]">{d.mustSuccess}</span>}
                  </span>
                </div>
              )}

              {/* last event banner — one line, all sizes (hidden while
                  voting: the vote panel already shows the team) */}
              {feedText(pub.feed?.[0]) && pub.stage !== 'vote' && (
                <div className={`mt-1.5 bg-[#1B2A45] border-2 border-[#33415E] rounded-2xl px-3 py-1 font-bold text-[13px] ${TXT_MUTED}`}>{feedText(pub.feed[0])}</div>
              )}

              {/* vote outcome lives in the full-screen flip overlay
                  (design 07) + the one-line event below — no chip row. */}

              {/* propose panel — leader only (gold banner + picked avatars,
                  design 05); everyone else sees the gold leader banner */}
              {pub.stage === 'propose' && (
                <div className="mt-2 rounded-[24px] border-[3px] p-3 bg-[#1B2A45] border-[#F5B02E]">
                  {isLeader ? (
                    <>
                      <PickBanner d={d} pub={pub} teamPick={teamPick} teamSize={teamSize} />
                      <p className={`font-bold text-sm ${TXT_MUTED} text-center mt-2`}>{d.pickTeamHint(teamSize)}</p>
                      <button data-testid="confirm-team" disabled={teamPick.length !== teamSize || migrating}
                        className={`${BTN} btn-amber w-full mt-2`}
                        onClick={() => { getNet().nightAction('proposeTeam', undefined, { teamIds: teamPick }); }}>
                        {d.confirmTeam}
                      </button>
                      <p className={`font-bold text-sm text-center mt-1.5 ${teamPick.length === teamSize ? 'text-[#F5B02E]' : TXT_MUTED}`}>{d.pickedCount(teamPick.length, teamSize)}</p>
                    </>
                  ) : (
                    <p className="font-extrabold text-base text-[#FFFDF6] text-center flex items-center justify-center gap-2 flex-wrap"><IcoCrown size={18} /> {d.leaderPicking(playerName(pub.leaderId), teamSize)}</p>
                  )}
                </div>
              )}

              {/* vote panel — everyone (design 06): team card with
                  avatars + 2 big vote cards + cast count */}
              {pub.stage === 'vote' && (
                <div className={`mt-2 rounded-[24px] border-[3px] p-3 ${!iVoted ? 'bg-[#1B2A45] border-[#F5B02E]' : 'bg-[#1B2A45] border-[#33415E]'}`}>
                  <div className="disp font-extrabold text-lg text-center leading-none">{d.voteTitle}</div>
                  <div className="mt-2 rounded-2xl border-2 border-[#2E7CD6] bg-[#2E7CD6]/10 px-3 py-1.5 flex items-center gap-2" data-testid="vote-team-card">
                    <span className="flex items-center -space-x-1.5 flex-none">
                      {(pub.proposedTeam ?? []).map(id => (
                        <span key={id} className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-[#2E7CD6] bg-[#1B2A45] flex items-center justify-center">{avatarNode(id, 32)}</span>
                      ))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold text-sm text-[#FFFDF6] leading-tight break-words">{(pub.proposedTeam ?? []).map(playerName).join(', ')}</span>
                      <span className={`block font-bold text-xs ${TXT_MUTED}`}>{d.teamSize(pub.proposedTeam?.length ?? 0)}</span>
                    </span>
                  </div>
                  {!iVoted && (
                    <div className="flex gap-2 mt-2">
                      <button data-testid="vote-approve" disabled={migrating} className="flex-1 h-[88px] lg:h-[120px] rounded-2xl border-[3px] border-[#2B2016] bg-[#2E7D5B] text-white flex flex-col items-center justify-center gap-1 push"
                        onClick={() => getNet().nightAction('vote', undefined, { choice: 'approve' })}>
                        <span className="w-12 h-12 lg:w-14 lg:h-14 rounded-full border-[3px] border-white flex items-center justify-center"><IcoCheck size={28} className="text-white" /></span>
                        <span className="disp font-extrabold text-lg leading-none">{d.approve}</span>
                      </button>
                      <button data-testid="vote-reject" disabled={migrating} className="flex-1 h-[88px] lg:h-[120px] rounded-2xl border-[3px] border-[#2B2016] bg-[#C23B32] text-white flex flex-col items-center justify-center gap-1 push"
                        onClick={() => getNet().nightAction('vote', undefined, { choice: 'reject' })}>
                        <span className="w-12 h-12 lg:w-14 lg:h-14 rounded-full border-[3px] border-white flex items-center justify-center"><IcoCross size={28} className="text-white" /></span>
                        <span className="disp font-extrabold text-lg leading-none">{d.reject}</span>
                      </button>
                    </div>
                  )}
                  <p className={`font-bold text-sm text-center mt-2 flex items-center justify-center gap-1.5 ${iVoted ? 'text-[#FFFDF6]' : TXT_MUTED}`}>
                    {iVoted && <IcoCheck size={15} className="text-[#34D399]" />}
                    {d.waitingVotes(pub.votesCast, connected)} · {d.voteFlipNote}
                  </p>
                </div>
              )}

              {/* mission panel — team members only (design 08):
                  pick a card first (gold ring), then confirm; the Fail
                  card is padlocked for Resistance — lock icon, no words */}
              {pub.stage === 'mission' && (
                <div className={`mt-2 rounded-[24px] border-[3px] p-3 ${myMissionStage ? 'bg-[#1B2A45] border-[#F5B02E]' : 'bg-[#1B2A45] border-[#33415E]'}`}>
                  <MissionPanelBody d={d} pub={pub} myMissionStage={myMissionStage} inTeam={inTeam} iPlayed={iPlayed} pickedCard={pickedCard} setPickedCard={setPickedCard} myRole={myRole} needsTwoFails={needsTwoFails} migrating={migrating} onPlay={(card) => getNet().nightAction('playMission', undefined, { card })} />
                </div>
              )}
              {/* bottom bar (design 04, phone): my role pill + Chat */}
              {myRole && (
                <div className="lg:hidden flex items-center gap-2 mt-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-extrabold border-2 ${myRole === 'spy' ? 'bg-[#7F1D1D] border-[#C23B32] text-white' : 'bg-[#1B2A45] border-[#2E7CD6] text-[#7DB4F5]'}`}>
                    {myRole === 'spy' ? <IcoEye size={16} /> : <IcoTorch size={16} />} {myRole === 'spy' ? d.spy : d.resistance}
                  </span>
                  <span className="flex-1" />
                  <button className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-extrabold bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] push" onClick={() => { setSeenChat(pub.chat.length); setChatSheet(true); }}>
                    <IcoChat size={15} /> {d.chatBtn}
                    {unreadChat > 0 && <span className="bg-[#C23B32] text-white text-xs font-extrabold rounded-full min-w-5 h-5 px-1 flex items-center justify-center">{unreadChat}</span>}
                  </button>
                </div>
              )}
              {chatPreviewBar}
            </div>
            {chatAside}
          </div>
            )}
          </>
        )}

        {phase === 'results' && pub && (
          <div className="max-w-md lg:max-w-4xl mx-auto text-center lg:text-left lg:grid lg:grid-cols-[1fr_1.15fr] lg:gap-6 lg:items-start">
            <div>
              <p className="disp text-[#F5B02E] font-extrabold tracking-[0.22em] text-xs">{d.results}</p>
              {/* winner banner (design 10): big eye / torch + title + sub */}
              <div className={`mt-1.5 rounded-[24px] border-[3px] px-3 py-2 sm:px-3.5 sm:py-3 flex items-center gap-3 text-left ${pub.winner === 'resistance' ? 'border-[#2E7CD6] bg-[#2E7CD6]/15' : 'border-[#C23B32] bg-[#C23B32]/15'}`}>
                <span className={`flex-none w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center ${pub.winner === 'resistance' ? 'bg-[#2E7CD6] text-white' : 'bg-[#C23B32] text-white'}`}>
                  {pub.winner === 'resistance' ? <IcoTorch size={24} /> : <IcoEye size={24} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span data-testid="results-title" className={`disp block font-extrabold text-xl sm:text-3xl leading-tight ${pub.winner === 'resistance' ? 'text-[#7DB4F5]' : 'text-[#F87171]'}`}>
                    {pub.winner === 'resistance' ? d.winnerResistance : d.winnerSpies}
                  </span>
                  <span className={`block font-bold text-xs sm:text-[13px] leading-tight sm:leading-snug ${TXT_MUTED}`}>
                    {pub.winner === 'resistance' ? d.winnerResistanceSub : (pub.rejectCount >= 5 ? d.winnerSpiesVotesSub : d.winnerSpiesSub)}
                  </span>
                </span>
              </div>
              <p className={`font-extrabold text-[15px] sm:text-base mt-1.5 ${TXT}`}>{d.scoreLine(resWins, spyWins)}</p>
              {/* mission track (design 10): the 5 missions at a glance */}
              <div className="flex items-center justify-center lg:justify-start gap-1.5 mt-1.5" data-testid="results-track">
                {Array.from({ length: MISSION_COUNT }).map((_, i) => {
                  const rec = pub.missions[i];
                  const bg = rec?.result === 'success' ? 'bg-[#2E7CD6] border-[#FFFDF6]' : rec?.result === 'fail' ? 'bg-[#C23B32] border-[#FFFDF6]' : 'bg-[#1B2A45] border-[#33415E]';
                  return (
                    <span key={i} data-testid="results-track-slot" data-result={rec?.result ?? 'pending'}
                      className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full border-[3px] flex items-center justify-center ${bg}`}>
                      <span className="disp font-extrabold text-base leading-none text-white flex items-center justify-center">{rec?.result === 'success' ? <IcoStar size={16} className="text-white" /> : rec?.result === 'fail' ? <IcoBurst size={16} /> : `${i + 1}`}</span>
                      {failsNeeded(pub.players.length, i) === 2 && <span className="absolute -top-1.5 -right-1.5 bg-[#C23B32] text-white text-[9px] font-extrabold rounded-full px-1 py-0.5 leading-none">×2</span>}
                    </span>
                  );
                })}
              </div>
              <div className="hidden lg:block mt-6">
                <HeroMissions d={d} />
              </div>
            </div>
            <div>
              <div className={`${PANEL} !rounded-[28px] p-2.5 sm:p-4 mt-1.5 lg:mt-0 text-left ${TXT}`}>
                <div className="disp font-extrabold text-base sm:text-lg">{d.standings}</div>
                <div className="mt-1 space-y-0.5 sm:space-y-1">
                  {pub.players.map(p => (
                    <div key={p.id} data-testid="results-player" data-player-id={p.id} data-role={p.role ?? ''}
                      className={`flex items-center gap-2 font-bold rounded-2xl px-2 py-0.5 sm:py-1 ${p.role === 'spy' ? 'bg-[#C23B32]/15 ring-2 ring-[#C23B32]' : 'bg-[#2E7CD6]/10 ring-2 ring-[#2E7CD6]/60'}`}>
                      <span className="flex-none"><PlayerAvatar avatarId={p.avatar} size={24} fallback={<MouseAvatar seed={p.id} size={24} state="awake" />} /></span>
                      <span className="flex-1 min-w-0 font-extrabold text-sm sm:text-base leading-tight break-words">{p.name}{p.id === joined.playerId ? ` (${d.you})` : ''}</span>
                      <span className={`flex-none inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 sm:px-2 sm:py-1 text-[11px] sm:text-xs font-extrabold border-2 whitespace-nowrap ${p.role === 'spy' ? 'bg-[#C23B32] border-[#C23B32] text-white' : 'bg-[#2E7CD6] border-[#2E7CD6] text-white'}`}>
                        {p.role === 'spy' ? <IcoEye size={13} /> : <IcoTorch size={13} />} {p.role === 'spy' ? d.spy : d.resistance}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="disp font-extrabold text-base sm:text-lg mt-1.5">{d.missionsRecap}</div>
                <div className="mt-1 space-y-0.5 sm:space-y-1">
                  {pub.missions.map((m, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-2xl bg-[#0E1A2E] border-2 border-[#33415E] px-3 py-0.5">
                      <span className={`flex-none w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-[13px] ${m.result === 'success' ? 'bg-[#2E7CD6] text-white' : m.result === 'fail' ? 'bg-[#C23B32] text-white' : 'bg-[#33415E] text-white'}`}>
                        {m.result === 'success' ? <IcoCheck size={13} /> : m.result === 'fail' ? <IcoCross size={13} /> : i + 1}
                      </span>
                      <span className="flex-1 min-w-0 font-bold text-[13px] sm:text-sm leading-tight sm:leading-snug">{m.team.map(playerName).join(', ')}</span>
                      <span className={`flex-none font-extrabold text-xs ${m.result === 'success' ? 'text-[#7DB4F5]' : 'text-[#F87171]'}`}>
                        {m.result === 'success' ? d.missionSuccess : m.result === 'fail' ? d.missionFail : '—'}
                        {m.fails !== null && m.fails !== undefined ? ` (${d.failsCount(m.fails)})` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              {joined.isHost ? (
                <div className="flex gap-2 mt-1.5">
                  <button className={`${BTN} btn-amber flex-1 !py-2.5`} onClick={() => getNet().startGame()}>{d.playAgain}</button>
                  <button className={`${BTN} bg-[#1B2A45] border-2 border-[#33415E] text-[#FFFDF6] flex-1 !py-2.5`} onClick={() => getNet().nightAction('playAgain')}>{d.backLobby}</button>
                </div>
              ) : (
                <p className={`text-center font-bold ${TXT_MUTED} mt-2`}>{d.waiting}</p>
              )}
            </div>
          </div>
        )}

        {showRoleReveal && myRole && pub && (
          <RoleRevealOverlay role={myRole} d={d}
            avatar={<PlayerAvatar avatarId={me?.avatar} size={88} fallback={<MouseAvatar seed={joined.playerId} size={88} state="awake" />} />}
            fellowSpies={(priv?.fellowSpies ?? []).map(id => {
              const fp = pub.players.find(x => x.id === id);
              return { id, name: fp?.name ?? '', avatar: <PlayerAvatar avatarId={fp?.avatar} size={48} fallback={<MouseAvatar seed={id} size={48} state="awake" />} /> };
            })}
            roleSplit={roleSplit}
            onSeen={() => setRoleDismissedEntry(roleEntry)} />
        )}

        {showVoteReveal && voteSnap && pub && (
          <VoteRevealOverlay d={d}
            team={voteSnap.team.map(id => ({ id, name: playerName(id), avatar: avatarNode(id, 36) }))}
            votes={pub.players.filter(p => voteSnap.votes[p.id]).map(p => ({ id: p.id, name: p.name, avatar: avatarNode(p.id, 36), choice: voteSnap.votes[p.id] }))}
            onDone={() => setVoteDismissedEntry(voteEntry)} />
        )}

        {showMissionResult && missionSnap && (
          <MissionResultOverlay d={d}
            missionNo={missionSnap.missionNo} fails={missionSnap.fails} teamSize={missionSnap.teamSize}
            failed={missionSnap.failed} resWins={resWins} spyWins={spyWins}
            onDone={() => setMissionDismissedEntry(missionEntry)} />
        )}

        {showHelp && <HelpModal d={d} onClose={() => setShowHelp(false)} />}
        <ChatSheet open={chatSheet} onClose={() => setChatSheet(false)} chat={pub?.chat ?? []} myId={joined.playerId} d={d} onChat={onChat} reactions={RES_REACTIONS} />
      </div>
    </div>
  );
}
