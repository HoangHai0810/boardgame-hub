// Sảnh game — the platform front door, WePlay-style (design 2026-12-02,
// refreshed 2026-12-17): one big art tile per game — illustration fills
// the tile, name top-left, player-count chip bottom-left, no text banner
// on the art. No descriptions, no long chips, no status labels, no
// "Chơi ngay" buttons: tapping the tile enters the game. The newest
// game is the feature tile with a MỚI badge; the rest follow release
// order (design 2026-12-17). The hub is a browse screen and scrolls
// lightly on phone and laptop at 22 games.
// Room-code entry resolves the code to its game before navigating:
// device memory first (ct_room_players / guest sessions), then a live
// probe — MQTT wildcard sub on ct1/+/<code>/pub (the retained public
// state names the game in its topic), PeerJS host-id probe in ?net=peer
// mode, Cheese Thief directly in ?server= mode (server is CT-only).
// Probes load mqtt/peerjs lazily so the hall shell stays light.
import { useRef, useState } from 'react';
import { t, Lang } from './i18n';
import { stagger, prefersReducedMotion, haptic } from './motion';
import { sfx, ensureCtx } from '../transport/sound';
import AvatarPicker from './AvatarPicker';
import { MyAvatar } from './GameCard';
import { HUB_ART } from './art';
import { GAME_IDS } from './games';
import { IcoClose, IcoSpinner } from './ui';

function playUrl(id: string) {
  const q = new URLSearchParams(location.search);
  q.set('game', id);
  return location.pathname + '?' + q.toString();
}
function roomUrl(id: string, code: string) {
  const q = new URLSearchParams(location.search);
  q.set('game', id);
  q.set('room', code);
  return location.pathname + '?' + q.toString();
}

/** Two-heads people glyph for the player-count chip. */
function UsersIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M3 20c.7-3.4 3-5 6-5s5.3 1.6 6 5Z" />
      <circle cx="17" cy="9" r="2.7" />
      <path d="M15.6 15.2c2.4.3 4.2 1.9 4.9 4.8h-3.4c-.4-1.9-1-3.4-1.5-4.8Z" />
    </svg>
  );
}

/** Wavelength feature art: the cream dial with 2/3/4 wedges and the red
 *  needle. Inline SVG so the numerals render in the page display font
 *  and the dial scales cleanly from the phone strip to the 2×2 tile. */
function DialArt() {
  const cx = 240, cy = 262, R = 228, r0 = 138;
  const P = (r: number, deg: number): [number, number] => [
    cx + r * Math.cos((deg * Math.PI) / 180),
    cy - r * Math.sin((deg * Math.PI) / 180),
  ];
  const sector = (a0: number, a1: number) => {
    const [x1, y1] = P(R, a0), [x2, y2] = P(R, a1), [x3, y3] = P(r0, a1), [x4, y4] = P(r0, a0);
    return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L${x3.toFixed(1)} ${y3.toFixed(1)} A${r0} ${r0} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
  };
  const wedges = [
    { a0: 152, a1: 128, fill: '#F5C02E', label: '2', at: 140 },
    { a0: 126, a1: 104, fill: '#F08A1D', label: '3', at: 115 },
    { a0: 102, a1: 78, fill: '#E4572E', label: '4', at: 90 },
    { a0: 76, a1: 54, fill: '#F08A1D', label: '3', at: 65 },
    { a0: 52, a1: 28, fill: '#F5C02E', label: '2', at: 40 },
  ];
  const [nx, ny] = P(218, 34);
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <path d={`M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy} Z`} fill="#FFF6E0" stroke="#0D0824" strokeWidth="6" />
      {wedges.map(w => (
        <path key={w.at} d={sector(w.a0, w.a1)} fill={w.fill} stroke="#0D0824" strokeWidth="3" />
      ))}
      {wedges.map(w => {
        const [lx, ly] = P(183, w.at);
        return (
          <text key={w.at} x={lx} y={ly} textAnchor="middle" dominantBaseline="central" fontSize="30" fontWeight="800" fill="#2B2016" className="disp">
            {w.label}
          </text>
        );
      })}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#C23B32" strokeWidth="8" strokeLinecap="round" />
      <circle cx={nx} cy={ny} r="14" fill="#C23B32" stroke="#FFF6E0" strokeWidth="4" />
      <circle cx={cx} cy={cy} r="15" fill="#2B2016" />
      <circle cx={cx} cy={cy} r="6.5" fill="#F5B02E" />
    </svg>
  );
}

/** Codenames feature art: the 5×5 word board — a few cards already
 *  flipped red/blue, one black assassin card with a skull. Inline SVG
 *  so it scales cleanly from the phone strip to the 2×2 tile. */
function GridArt() {
  const cells: { w: string; k: 'red' | 'blue' | 'cream' | 'black' }[] = [
    { w: 'BIỂN', k: 'red' }, { w: 'CÁ', k: 'cream' }, { w: 'SAO', k: 'blue' }, { w: 'LÁ', k: 'cream' }, { w: 'ĐÁ', k: 'red' },
    { w: 'MƯA', k: 'cream' }, { w: 'NẮNG', k: 'blue' }, { w: 'RỪNG', k: 'cream' }, { w: 'NÚI', k: 'red' }, { w: 'SÔNG', k: 'cream' },
    { w: 'CHIM', k: 'cream' }, { w: 'HOA', k: 'blue' }, { w: 'TRÁI', k: 'cream' }, { w: 'CÂY', k: 'red' }, { w: 'NHÀ', k: 'cream' },
    { w: 'XE', k: 'cream' }, { w: 'ĐƯỜNG', k: 'blue' }, { w: 'SÁCH', k: 'cream' }, { w: 'TRƯỜNG', k: 'red' }, { w: 'BỆNH', k: 'cream' },
    { w: 'VIỆN', k: 'cream' }, { w: 'THẦY', k: 'blue' }, { w: 'CƠM', k: 'cream' }, { w: 'PHỞ', k: 'red' }, { w: '', k: 'black' },
  ];
  const fill = { red: '#C23B32', blue: '#2E7CD6', cream: '#FFF6E0', black: '#14101C' } as const;
  const W = 480, H = 280, gap = 8, cw = (W - gap * 6) / 5, ch = (H - gap * 6) / 5;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width={W} height={H} fill="#241532" />
      {cells.map((c, i) => {
        const col = i % 5, row = Math.floor(i / 5);
        const x = gap + col * (cw + gap), y = gap + row * (ch + gap);
        return (
          <g key={i}>
            <rect x={x} y={y} width={cw} height={ch} rx="10" fill={fill[c.k]} stroke="#0D0824" strokeWidth="2.5" />
            {c.k === 'black' ? (
              <g transform={`translate(${x + cw / 2} ${y + ch / 2})`}>
                <circle r="11" fill="#FFF6E0" />
                <rect x="-7" y="4" width="14" height="7" rx="2" fill="#FFF6E0" />
                <circle cx="-4" cy="-1" r="2.2" fill="#14101C" /><circle cx="4" cy="-1" r="2.2" fill="#14101C" />
              </g>
            ) : (
              <text x={x + cw / 2} y={y + ch / 2} textAnchor="middle" dominantBaseline="central" fontSize={c.w.length > 5 ? 15 : 19} fontWeight="800" fill={c.k === 'cream' ? '#2B2016' : '#FFFFFF'} className="disp">
                {c.w}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Just One feature art: the cream mystery card (5 numbered words,
 *  the picked one gold) with clue chips below — one struck through
 *  (cancelled), two surviving. Inline SVG so it scales cleanly from
 *  the phone strip to the 2×2 tile. */
function JustOneArt() {
  const rows: { n: number; w: string; gold: boolean }[] = [
    { n: 1, w: 'BIỂN', gold: false },
    { n: 2, w: 'CÁ', gold: true },
    { n: 3, w: 'SAO', gold: false },
    { n: 4, w: 'LÁ', gold: false },
    { n: 5, w: 'ĐÁ', gold: false },
  ];
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width="480" height="280" fill="#0B2626" />
      <rect x="90" y="14" width="300" height="196" rx="20" fill="#FFF6E0" stroke="#0D0824" strokeWidth="4" />
      {rows.map((r, i) => {
        const y = 26 + i * 37;
        return (
          <g key={r.n}>
            {r.gold && <rect x="102" y={y - 4} width="276" height="33" rx="10" fill="#F5B02E" />}
            <circle cx="122" cy={y + 12} r="12" fill={r.gold ? '#2B2016' : '#2A5A52'} />
            <text x="122" y={y + 17} textAnchor="middle" fontSize="15" fontWeight="800" fill={r.gold ? '#F5B02E' : '#FFFFFF'} className="disp">{r.n}</text>
            <text x="146" y={y + 19} fontSize="19" fontWeight="800" fill="#2B2016" className="disp">{r.w}</text>
            {r.gold && (
              <g transform="translate(358 12)">
                <path d="M0 9 L3.5 12.5 L9 6" fill="none" stroke="#2B2016" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )}
          </g>
        );
      })}
      <g fontWeight="800" className="disp">
        <rect x="84" y="226" width="104" height="38" rx="12" fill="#0B2626" stroke="#2A5A52" strokeWidth="2.5" transform="rotate(3 136 245)" />
        <text x="136" y="252" textAnchor="middle" fontSize="17" fill="#6E948B" transform="rotate(3 136 245)" style={{ textDecoration: 'line-through' }}>nước</text>
        <rect x="200" y="224" width="84" height="38" rx="12" fill="#FFF6E0" stroke="#0D0824" strokeWidth="2.5" />
        <text x="242" y="250" textAnchor="middle" fontSize="17" fill="#2B2016">bơi</text>
        <rect x="296" y="224" width="84" height="38" rx="12" fill="#FFF6E0" stroke="#0D0824" strokeWidth="2.5" />
        <text x="338" y="250" textAnchor="middle" fontSize="17" fill="#2B2016">vây</text>
      </g>
    </svg>
  );
}

/** Skull feature art: face-down discs, a flipped rose, a skull disc
 *  and the gold bid chip — inline SVG so it scales cleanly from the
 *  phone strip to the 2×2 tile. */
function SkullArt() {
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width="480" height="280" fill="#17110D" />
      <g transform="translate(-36 -7) scale(1.15)">
      <circle cx="104" cy="128" r="52" fill="#2A1F16" stroke="#4A3524" strokeWidth="4" />
      <circle cx="104" cy="128" r="30" fill="none" stroke="#F5B02E" strokeWidth="3" opacity="0.7" />
      <circle cx="212" cy="128" r="52" fill="#2A1F16" stroke="#4A3524" strokeWidth="4" />
      <circle cx="212" cy="128" r="30" fill="none" stroke="#F5B02E" strokeWidth="3" opacity="0.7" />
      <circle cx="320" cy="128" r="56" fill="#F3EAD8" stroke="#0D0824" strokeWidth="4" />
      <circle cx="320" cy="128" r="34" fill="#E4572E" />
      <circle cx="320" cy="128" r="18" fill="#C73E24" />
      <circle cx="320" cy="128" r="7" fill="#7E2A18" />
      <circle cx="420" cy="128" r="50" fill="#F3EAD8" stroke="#0D0824" strokeWidth="4" />
      <circle cx="402" cy="120" r="9" fill="#17110D" />
      <circle cx="438" cy="120" r="9" fill="#17110D" />
      <path d="M420 134 L414 144 H426 Z" fill="#17110D" />
      <path d="M408 158v10M420 158v10M432 158v10" stroke="#17110D" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Cockroach Poker feature art: a fan of face-down cards, one flipped
 *  cockroach card and the claim chip — inline SVG so it scales cleanly
 *  from the phone strip to the 2×2 tile. */
function CockroachArt() {
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width="480" height="280" fill="#141A10" />
      <g transform="translate(-43 -25) scale(1.18)">
      <g transform="rotate(-12 130 140)">
        <rect x="92" y="78" width="76" height="104" rx="14" fill="#2A331F" stroke="#3D4A2E" strokeWidth="4" />
        <rect x="112" y="104" width="36" height="26" rx="8" fill="none" stroke="#F5B02E" strokeWidth="3" opacity="0.7" />
        <text x="130" y="140" textAnchor="middle" fontSize="30" fontWeight="800" fill="#F5B02E" opacity="0.8" className="disp">?</text>
      </g>
      <g transform="rotate(10 350 140)">
        <rect x="312" y="78" width="76" height="104" rx="14" fill="#2A331F" stroke="#3D4A2E" strokeWidth="4" />
        <rect x="332" y="104" width="36" height="26" rx="8" fill="none" stroke="#F5B02E" strokeWidth="3" opacity="0.7" />
        <text x="350" y="140" textAnchor="middle" fontSize="30" fontWeight="800" fill="#F5B02E" opacity="0.8" className="disp">?</text>
      </g>
      <g>
        <rect x="196" y="66" width="88" height="120" rx="14" fill="#8B5A2B" stroke="#141A10" strokeWidth="4" />
        <ellipse cx="240" cy="126" rx="26" ry="34" fill="#8B5A2B" />
        <ellipse cx="240" cy="126" rx="20" ry="28" fill="#5E3A17" opacity="0.55" />
        <circle cx="240" cy="88" r="11" fill="#8B5A2B" />
        <path d="M232 80C226 72 218 70 212 73M248 80c6-8 14-10 20-7" stroke="#2A1A08" strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="236" cy="86" r="2.6" fill="#1B1206" /><circle cx="244" cy="86" r="2.6" fill="#1B1206" />
        <path d="M218 112 202 102M218 126 200 126M218 140 202 150M262 112l16-10M262 126l18 0M262 140l16 10" stroke="#2A1A08" strokeWidth="3.4" strokeLinecap="round" />
      </g>
      </g>
    </svg>
  );
}

/** Hanabi hub art: five firework cards fanned over a night sky — one
 *  per colour, numbers 1–5 — with a gold burst above. Inline SVG so it
 *  scales cleanly from the phone strip to the 2×2 tile. */
function HanabiArt() {
  const card = (x: number, y: number, fill: string, num: string, ink: string, tilt = 0) => (
    <g transform={`rotate(${tilt} ${x + 34} ${y + 48})`}>
      <rect x={x} y={y} width="68" height="96" rx="12" fill={fill} stroke="#0D0824" strokeWidth="4" />
      <text x={x + 34} y={y + 52} textAnchor="middle" fontSize="34" fontWeight="800" fill={ink} className="disp">{num}</text>
      <g transform={`translate(${x + 34} ${y + 76})`}>
        {Array.from({ length: 5 }).map((_, i) => {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          return <circle key={i} cx={Math.cos(a) * 11} cy={Math.sin(a) * 11} r="2.6" fill={ink} opacity="0.85" />;
        })}
        <circle r="3" fill={ink} />
      </g>
    </g>
  );
  const burst = (cx: number, cy: number, color: string, r: number) => (
    <g>
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(a) * r} y2={cy + Math.sin(a) * r} stroke={color} strokeWidth="3" strokeLinecap="round" />;
      })}
      <circle cx={cx} cy={cy} r="5" fill={color} />
    </g>
  );
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width="480" height="280" fill="#14102E" />
      <circle cx="60" cy="40" r="1.8" fill="#FFF3CF" /><circle cx="130" cy="26" r="1.4" fill="#FFF3CF" />
      <circle cx="420" cy="36" r="1.8" fill="#FFF3CF" /><circle cx="360" cy="20" r="1.4" fill="#FFF3CF" />
      <circle cx="240" cy="16" r="1.6" fill="#FFF3CF" /><circle cx="30" cy="120" r="1.4" fill="#FFF3CF" />
      <circle cx="455" cy="110" r="1.4" fill="#FFF3CF" />
      {burst(240, 52, '#F5B02E', 26)}
      {burst(96, 84, '#E4572E', 16)}
      {burst(392, 88, '#2E7CD6', 16)}
      <g transform="translate(0 16)">
      {card(48, 118, '#E4572E', '1', '#FFFFFF', -10)}
      {card(124, 128, '#F5B02E', '2', '#2B2016', -5)}
      {card(206, 132, '#34C77B', '3', '#FFFFFF', 0)}
      {card(288, 128, '#2E7CD6', '4', '#FFFFFF', 5)}
      {card(364, 118, '#F5F1E6', '5', '#14102E', 10)}
      </g>
    </svg>
  );
}



/** No Thanks! hub art: the unwanted gift card (35, plum ribbon) pushed
 *  away under a pile of gold chips, flanked by a safe mint 7 and a
 *  coral 24 — inline SVG so it scales phone strip to 2x2 tile. */
function NoThanksArt() {
  const card = (x: number, y: number, w: number, h: number, bg: string, ribbon: string, num: string, tilt = 0) => (
    <g transform={`rotate(${tilt} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x} y={y} width={w} height={h} rx="12" fill={bg} stroke="#0B2E35" strokeWidth="4" />
      <rect x={x} y={y + h * 0.2} width={w} height={h * 0.12} fill={ribbon} />
      <rect x={x + w * 0.42} y={y + h * 0.2} width={w * 0.16} height={h * 0.8} fill={ribbon} opacity="0.92" />
      <path d={`M${x + w / 2} ${y + h * 0.2} c${-w * 0.18} 0 ${-w * 0.24} ${-h * 0.1} ${-w * 0.17} ${-h * 0.15} c${w * 0.06} ${-h * 0.05} ${w * 0.17} ${h * 0.03} ${w * 0.17} ${h * 0.15} c0 ${-h * 0.12} ${w * 0.11} ${-h * 0.2} ${w * 0.17} ${-h * 0.15} c${w * 0.07} ${h * 0.05} ${w * 0.01} ${h * 0.15} ${-w * 0.17} ${h * 0.15}Z`} fill={ribbon} stroke="#0B2E35" strokeWidth="3" strokeLinejoin="round" />
      <circle cx={x + w / 2} cy={y + h * 0.64} r={w * 0.27} fill="#FFF6E0" stroke="#0B2E35" strokeWidth="3.4" />
      <text x={x + w / 2} y={y + h * 0.64 + w * 0.13} textAnchor="middle" fontSize={w * 0.34} fontWeight="800" fill="#0B2E35" className="disp">{num}</text>
    </g>
  );
  const chip = (cx: number, cy: number, r: number) => (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#F5B02E" stroke="#B8860B" strokeWidth="3" />
      <circle cx={cx} cy={cy} r={r * 0.62} fill="none" stroke="#B8860B" strokeWidth="2.2" strokeDasharray="4 3" />
      <text x={cx} y={cy + r * 0.36} textAnchor="middle" fontSize={r * 0.95} fontWeight="800" fill="#7A5200" className="disp">1</text>
    </g>
  );
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width="480" height="280" fill="#0B2E35" />
      {['#2EC4B6', '#F5B02E', '#FF6B4A', '#B565D8'].map((c, row) => (
        <g key={row} opacity="0.5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map(col => (
            <circle key={col} cx={col * 64 + 24 + (row % 2) * 32} cy={row * 34 + 20} r="5" fill={c} />
          ))}
        </g>
      ))}
      <g transform="translate(0 12)">
      {card(36, 104, 92, 128, '#DFF7F2', '#2EC4B6', '7', -10)}
      {card(188, 78, 104, 144, '#F0E0F7', '#B565D8', '35', 0)}
      {card(352, 104, 92, 128, '#FFE3D6', '#FF6B4A', '24', 10)}
      {chip(150, 226, 21)}{chip(186, 240, 21)}{chip(168, 208, 21)}
      {chip(312, 226, 21)}{chip(330, 206, 21)}
      </g>
    </svg>
  );
}

/** Flip 7 hub art: seven rainbow number cards fanned on green felt
 *  with a Freeze card at the edge — inline SVG so it scales cleanly
 *  from the phone strip to the 2x2 tile. */
function Flip7Art() {
  const card = (x: number, y: number, w: number, h: number, color: string, num: string, copies: string, tilt = 0) => (
    <g transform={`rotate(${tilt} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x} y={y} width={w} height={h} rx="12" fill="#FFF8E7" stroke={color} strokeWidth="5" />
      <rect x={x} y={y} width={w} height={h * 0.19} fill={color} />
      {[0.22, 0.5, 0.78].map((f, i) => (
        <circle key={i} cx={x + w * f} cy={y + h * 0.095} r={w * 0.055} fill="#FFF8E7" opacity="0.9" />
      ))}
      <text x={x + w / 2} y={y + h * 0.72} textAnchor="middle" fontSize={w * 0.52} fontWeight="800" fill={color} className="disp">{num}</text>
      <text x={x + w / 2} y={y + h * 0.9} textAnchor="middle" fontSize={w * 0.17} fontWeight="800" fill={color} className="disp">{copies}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width="480" height="280" fill="#0E3B2E" />
      {['#EC4899', '#F2762E', '#A3C614', '#14B8A6', '#2E7CD6', '#D946EF'].map((c, i) => (
        <circle key={i} cx={36 + i * 82} cy={i % 2 ? 252 : 26} r="5" fill={c} opacity="0.65" />
      ))}
      <g transform="translate(0 14)">
      {card(18, 108, 84, 116, '#F2762E', '3', '×3', -12)}
      {card(84, 92, 90, 124, '#A3C614', '5', '×5', -7)}
      {card(152, 80, 96, 132, '#14B8A6', '7', '×7', -3)}
      {card(222, 74, 102, 140, '#F5B02E', '9', '×9', 0)}
      {card(296, 80, 96, 132, '#6366F1', '10', '×10', 3)}
      {card(364, 96, 88, 122, '#D946EF', '12', '×12', 8)}
      </g>
    </svg>
  );
}

/** Trio hub art: three golden avocado 7s fanned over fiesta bunting,
 *  flanked by a tomato 2 and a pumpkin 11 — inline SVG so it scales
 *  cleanly from the phone strip to the 2x2 tile. */
function TrioArt() {
  const card = (x: number, y: number, w: number, h: number, bg: string, num: string, tilt = 0, motif?: React.ReactNode) => (
    <g transform={`rotate(${tilt} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x} y={y} width={w} height={h} rx="12" fill={bg} stroke="#241031" strokeWidth="4" />
      {motif}
      <rect x={x + 5} y={y + 5} width="30" height="24" rx="7" fill={num === '7' ? '#F5B02E' : '#FFF6E0'} stroke="#241031" strokeWidth="2.4" />
      <text x={x + 20} y={y + 23} textAnchor="middle" fontSize="17" fontWeight="800" fill="#241031" className="disp">{num}</text>
    </g>
  );
  const avocado = (cx: number, cy: number, s: number) => (
    <g transform={`translate(${cx} ${cy}) scale(${s})`}>
      <path d="M0 -34 Q10 -34 13 -20 Q26 -8 24 8 Q22 30 0 30 Q-22 30 -24 8 Q-26 -8 -13 -20 Q-10 -34 0 -34Z" fill="#F5B02E" stroke="#B8860B" strokeWidth="3" />
      <path d="M0 -24 Q7 -24 9 -14 Q18 -4 16 7 Q14 22 0 22 Q-14 22 -16 7 Q-18 -4 -9 -14 Q-7 -24 0 -24Z" fill="#FFE066" />
      <circle cx="0" cy="12" r="8" fill="#8A5A2B" stroke="#5B3A17" strokeWidth="2" />
      <circle cx="-6" cy="-8" r="2.2" fill="#241031" /><circle cx="6" cy="-8" r="2.2" fill="#241031" />
    </g>
  );
  const tomato = (cx: number, cy: number) => (
    <g transform={`translate(${cx} ${cy})`}>
      <circle r="24" fill="#E63946" stroke="#9E1B25" strokeWidth="3" />
      <path d="M0 -24 l3 7 9-3-5 7 8 2-9 3 2 8-8-5-8 5 2-8-9-3 8-2-5-7 9 3Z" fill="#2E9E5B" />
      <circle cx="-6" cy="2" r="2.2" fill="#241031" /><circle cx="6" cy="2" r="2.2" fill="#241031" />
    </g>
  );
  const pumpkin = (cx: number, cy: number) => (
    <g transform={`translate(${cx} ${cy})`}>
      <ellipse rx="27" ry="23" fill="#F2762E" stroke="#B84A14" strokeWidth="3" />
      <path d="M-12 -18 Q-18 0 -12 18 M12 -18 Q18 0 12 18" stroke="#B84A14" strokeWidth="2.2" fill="none" opacity="0.6" />
      <path d="M-2 -22 Q-3 -32 6 -35 Q5 -26 3 -22Z" fill="#2E7D4F" />
      <circle cx="-6" cy="-2" r="2.2" fill="#241031" /><circle cx="6" cy="-2" r="2.2" fill="#241031" />
    </g>
  );
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width="480" height="280" fill="#241031" />
      {['#2EC4B6', '#E93D82'].map((c, row) => (
        <g key={row} opacity="0.85">
          {[0, 1, 2, 3, 4, 5, 6, 7].map(col => (
            <path key={col} d={`M${col * 60 + (row % 2) * 30 - 30} ${row * 16} h60 l-30 26Z`} fill={c} />
          ))}
        </g>
      ))}
      <g transform="translate(0 14)">
      {card(28, 112, 84, 116, '#FFE0D6', '2', -10, tomato(70, 176))}
      {card(116, 96, 92, 128, '#FFF3C4', '7', -5, avocado(162, 168, 1.05))}
      {card(194, 86, 100, 140, '#FFF3C4', '7', 0, avocado(244, 164, 1.2))}
      {card(272, 96, 92, 128, '#FFF3C4', '7', 5, avocado(318, 168, 1.05))}
      {card(368, 112, 84, 116, '#FFE8CC', '11', 10, pumpkin(410, 176))}
      </g>
    </svg>
  );
}

/** For Sale hub art: house cards escalating from a cardboard box to a
 *  castle under a sunny sky, a cheque and a gavel — inline SVG so it
 *  scales cleanly from the phone strip to the 2×2 tile. */
function ForSaleArt() {
  const house = (x: number, y: number, w: number, h: number, wall: string, roof: string, num: string, tilt = 0) => (
    <g transform={`rotate(${tilt} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x} y={y} width={w} height={h} rx="12" fill="#BDE8F5" stroke="#0D0824" strokeWidth="4" />
      <rect x={x} y={y + h - 18} width={w} height="18" fill="#7FBF6A" />
      <rect x={x + w * 0.22} y={y + h * 0.42} width={w * 0.56} height={h * 0.4} fill={wall} stroke="#22303A" strokeWidth="2.4" />
      <path d={`M${x + w * 0.14} ${y + h * 0.44} L${x + w / 2} ${y + h * 0.2} L${x + w * 0.86} ${y + h * 0.44} Z`} fill={roof} stroke="#22303A" strokeWidth="2.4" strokeLinejoin="round" />
      <rect x={x + w * 0.44} y={y + h * 0.62} width={w * 0.13} height={h * 0.2} rx="3" fill="#5B3A17" />
      <rect x={x + 5} y={y + 5} width="30" height="24" rx="7" fill="#F5B02E" stroke="#22303A" strokeWidth="2.4" />
      <text x={x + 20} y={y + 23} textAnchor="middle" fontSize="17" fontWeight="800" fill="#22303A" className="disp">{num}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width="480" height="280" fill="#0C2E2A" />
      <circle cx="404" cy="58" r="20" fill="#FFD93B" stroke="#E8A87C" strokeWidth="4" />
      <path d="M196 46 q14-16 30 0 q16-13 30 2" stroke="#FFF6E0" strokeWidth="9" fill="none" strokeLinecap="round" opacity="0.8" />
      <g transform="translate(0 14)">
      {house(36, 118, 84, 112, '#C68B4E', '#8A4B2A', '1', -9)}
      {house(128, 104, 92, 126, '#F2C894', '#B84A2B', '9', -4)}
      {house(224, 92, 100, 138, '#F5E0B8', '#2E7D6B', '17', 0)}
      {house(330, 104, 92, 126, '#D9E6F2', '#44546A', '26', 5)}
      </g>
    </svg>
  );
}

/** 6 Nimmt! feature art: the rulebook's example row starters (12, 37,
 *  43, 58) with the 55 card — 7 bullheads — flying in as the 6th card,
 *  inline SVG so it scales cleanly from the phone strip to the 2×2 tile. */
function NimmtArt() {
  const bull = (x: number, y: number, s = 1) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-4.4 -1.2C-6.2 -3.4 -8.2 -4.6 -10.2 -4.2c1.6 2.3 3.4 4 5.4 5.1Z" fill="#FFF3D6" stroke="#7A2A1D" strokeWidth="0.7" strokeLinejoin="round" />
      <path d="M4.4 -1.2c1.8-2.2 3.8-3.4 5.8-3-1.6 2.3-3.4 4-5.4 5.1Z" fill="#FFF3D6" stroke="#7A2A1D" strokeWidth="0.7" strokeLinejoin="round" />
      <path d="M0 -3.4 4.4 -1.6 3.9 5.4c-.3 2.6-2 4.4-3.9 4.4s-3.6-1.8-3.9-4.4L-4.4 -1.6Z" fill="#B0341F" stroke="#7A2A1D" strokeWidth="0.7" strokeLinejoin="round" />
      <circle cx="-2.6" cy="1.6" r="1.1" fill="#FFF3D6" />
      <circle cx="2.6" cy="1.6" r="1.1" fill="#FFF3D6" />
    </g>
  );
  const numCard = (x: number, y: number, n: string, bhs: number, tilt = 0) => (
    <g transform={`rotate(${tilt} ${x + 34} ${y + 48})`}>
      <rect x={x} y={y} width="68" height="96" rx="12" fill="#FFF8E7" stroke="#123B22" strokeWidth="4" />
      <text x={x + 34} y={y + 48} textAnchor="middle" fontSize="30" fontWeight="800" fill="#123B22" className="disp">{n}</text>
      <g transform={`translate(${x + 34} ${y + 76})`}>
        {Array.from({ length: Math.min(bhs, 4) }).map((_, i) => (
          <g key={i} transform={`translate(${(i - (Math.min(bhs, 4) - 1) / 2) * 15} 0) scale(0.85)`}>{bull(0, 0)}</g>
        ))}
        {bhs > 4 && (
          <g transform="translate(0 13)">
            {Array.from({ length: bhs - 4 }).map((_, i) => (
              <g key={i} transform={`translate(${(i - (bhs - 5) / 2) * 15} 0) scale(0.85)`}>{bull(0, 0)}</g>
            ))}
          </g>
        )}
      </g>
    </g>
  );
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <defs>
        <radialGradient id="nm-felt" cx="50%" cy="0%" r="120%">
          <stop offset="0%" stopColor="#1D5C33" />
          <stop offset="100%" stopColor="#0E2E1B" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="480" height="280" fill="#0E2E1B" />
      <rect x="0" y="0" width="480" height="280" fill="url(#nm-felt)" opacity="0.25" />
      <g transform="translate(-29 32) scale(1.12)">
      {numCard(36, 72, '12', 1, -6)}
      {numCard(122, 72, '37', 1, -2)}
      {numCard(208, 72, '43', 1, 2)}
      {numCard(294, 72, '58', 1, 6)}
      <g transform="rotate(10 414 120)">
        <rect x="380" y="72" width="68" height="96" rx="12" fill="#FFF8E7" stroke="#E4572E" strokeWidth="5" />
        <text x="414" y="120" textAnchor="middle" fontSize="30" fontWeight="800" fill="#123B22" className="disp">55</text>
        <g transform="translate(414 148)">
          {Array.from({ length: 4 }).map((_, i) => (
            <g key={i} transform={`translate(${(i - 1.5) * 15} 0) scale(0.85)`}>{bull(0, 0)}</g>
          ))}
        </g>
        <g transform="translate(414 161)">
          {Array.from({ length: 3 }).map((_, i) => (
            <g key={i} transform={`translate(${(i - 1) * 15} 0) scale(0.85)`}>{bull(0, 0)}</g>
          ))}
        </g>
      </g>
      </g>
    </svg>
  );
}

/** Secret Hitler hub art: a Liberal tile and a Fascist tile fanned
 *  over a dark parliament table, with a Ja! ballot. */
function SecretHitlerArt() {
  const tile = (x: number, y: number, tilt: number, fill: string, stroke: string, label: string, sub: string) => (
    <g transform={`rotate(${tilt} ${x + 52} ${y + 74})`}>
      <rect x={x} y={y} width="104" height="148" rx="14" fill={fill} stroke={stroke} strokeWidth="5" />
      <rect x={x + 10} y={y + 10} width="84" height="128" rx="9" fill="none" stroke={stroke} strokeWidth="2" opacity="0.55" />
      <text x={x + 52} y={y + 66} textAnchor="middle" fontSize="26" fontWeight="800" fill="#FFF3D6" className="disp">{label}</text>
      <text x={x + 52} y={y + 100} textAnchor="middle" fontSize="15" fontWeight="700" fill="#FFF3D6" opacity="0.85">{sub}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 480 280" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden>
      <rect x="0" y="0" width="480" height="280" fill="#141B2E" />
      <rect x="0" y="0" width="480" height="280" fill="#1E2A4A" opacity="0.5" />
      <rect x="24" y="206" width="432" height="10" rx="5" fill="#0D1220" />
      {tile(52, 44, -8, '#2E6DB4', '#BFD9F2', 'TỰ DO', 'LIBERAL')}
      {tile(196, 36, 2, '#B0341F', '#F2C4BC', 'PHÁT XÍT', 'FASCIST')}
      <g transform="rotate(10 380 120)">
        <rect x="336" y="76" width="88" height="112" rx="12" fill="#FFF8E7" stroke="#141B2E" strokeWidth="5" />
        <text x="380" y="122" textAnchor="middle" fontSize="30" fontWeight="800" fill="#141B2E" className="disp">JA!</text>
        <text x="380" y="152" textAnchor="middle" fontSize="14" fontWeight="700" fill="#5A6478">ĐỒNG Ý</text>
      </g>
    </svg>
  );
}

/** Which game has this device already played this code in? */
function resolveLocal(code: string): string | null {
  try {
    const all = JSON.parse(localStorage.getItem('ct_room_players') || '{}') as Record<string, unknown>;
    for (const k of Object.keys(all)) {
      const [g, cc] = k.split(':');
      if (cc === code && GAME_IDS.has(g)) return g;
    }
    for (const g of GAME_IDS) {
      const raw = sessionStorage.getItem(`ct_guest_session:${g}`);
      if (!raw) continue;
      const s = JSON.parse(raw) as { code?: string };
      if (String(s?.code || '').toUpperCase() === code) return g;
    }
  } catch { /* storage unavailable — fall through to the live probe */ }
  return null;
}

/** MQTT probe: walk the room's deterministic broker order, subscribe to
 *  ct1/+/<code>/pub — the retained public state answers immediately and
 *  its topic names the game. */
async function probeMqtt(code: string): Promise<string | null> {
  const { brokerOrder } = await import('../transport/brokers');
  const mqtt = (await import('mqtt')).default;
  for (const url of brokerOrder(code)) {
    const found = await new Promise<string | null>((resolve) => {
      let client: ReturnType<typeof mqtt.connect> | null = null;
      let done = false;
      const finish = (v: string | null) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { client?.end(true); } catch { /* already gone */ }
        resolve(v);
      };
      const timer = setTimeout(() => finish(null), 2600);
      try {
        client = mqtt.connect(url, {
          connectTimeout: 2500,
          reconnectPeriod: 0,
          clientId: 'hub-probe-' + Math.random().toString(36).slice(2, 10),
        });
      } catch { finish(null); return; }
      client.on('connect', () => client?.subscribe(`ct1/+/${code}/pub`, { qos: 1 }));
      client.on('message', (topic: string) => {
        const m = topic.match(/^ct1\/([^/]+)\//);
        if (m && GAME_IDS.has(m[1])) finish(m[1]);
      });
      client.on('error', () => finish(null));
    });
    if (found) return found;
  }
  return null;
}

/** PeerJS probe (?net=peer): try every game's host id in parallel; the
 *  one that opens is the room's game. The bare connection is dropped
 *  before any join message, so no player is added. */
async function probePeer(code: string): Promise<string | null> {
  const { default: Peer } = await import('peerjs');
  return new Promise<string | null>((resolve) => {
    let done = false;
    const peer = new Peer();
    const finish = (v: string | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { peer.destroy(); } catch { /* already gone */ }
      resolve(v);
    };
    const timer = setTimeout(() => finish(null), 5000);
    peer.on('open', () => {
      for (const g of GAME_IDS) {
        const conn = peer.connect(`ct-${g}-v1-${code}`, { reliable: true });
        conn.on('open', () => finish(g));
      }
    });
    peer.on('error', () => { /* peer-unavailable for the other 10 ids */ });
  });
}

export default function Hub() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('ct_lang') as Lang) || 'vi');
  const d = t(lang);
  const setL = (l: Lang) => { localStorage.setItem('ct_lang', l); setLang(l); };
  const [showAvatar, setShowAvatar] = useState(false);
  // Tap = slide transition (v60): plain left-click plays the exit slide
  // then navigates; reduced motion / modifier clicks navigate at once.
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

  // Room-code entry.
  const [code, setCode] = useState('');
  const [probing, setProbing] = useState(false);
  const [errKind, setErrKind] = useState<'empty' | 'notfound' | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const failCode = (kind: 'empty' | 'notfound') => {
    setProbing(false);
    setErrKind(kind);
    setShakeKey(k => k + 1);
    inputRef.current?.focus();
    if (kind === 'notfound') inputRef.current?.select();
  };
  const submitCode = async () => {
    if (probing || leaving) return;
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!c) { failCode('empty'); return; }
    try { ensureCtx(); } catch { /* audio is best-effort */ }
    sfx('pop', muted);
    haptic('tap', muted);
    setErrKind(null);
    setProbing(true);
    const q = new URLSearchParams(location.search);
    let found = resolveLocal(c);
    if (!found && q.get('server')) found = 'cheese-thief';
    if (!found) {
      try {
        found = q.get('net') === 'peer' ? await probePeer(c) : await probeMqtt(c);
      } catch { found = null; }
    }
    if (!found) { failCode('notfound'); return; }
    if (prefersReducedMotion()) { location.href = roomUrl(found, c); return; }
    setLeaving(true);
    window.setTimeout(() => { location.href = roomUrl(found, c); }, 240);
  };

  // Design 2026-12-17 (p2 hub, 19 games): newest game is the featured
  // MỚI tile, the rest follow release order. For Sale / Trio / Hanabi
  // (shipped after the design) slot in by release order at the end.
  const games = [
    { id: 'flip-7', name: d.f7Name, min: 3, max: 8, art: null, pos: '50% 50%', feature: true },
    { id: 'cheese-thief', name: d.cheeseName, min: 4, max: 8, art: HUB_ART.cheese, pos: '50% 42%' },
    { id: 'ma-soi', name: d.wolfName, min: 6, max: 12, art: HUB_ART.wolf, pos: '50% 50%' },
    { id: 'uno', name: d.unoName, min: 2, max: 10, art: HUB_ART.uno, pos: '50% 50%' },
    { id: 'meo-no', name: d.meoName, min: 2, max: 5, art: HUB_ART.meo, pos: '50% 50%' },
    { id: 'gian-diep', name: d.spyName, min: 3, max: 8, art: HUB_ART.spy, pos: '50% 35%' },
    { id: 'love-letter', name: d.loveName, min: 2, max: 6, art: HUB_ART.love, pos: '50% 50%' },
    { id: 'coup', name: d.coupName, min: 2, max: 6, art: HUB_ART.coup, pos: '50% 45%' },
    { id: 'sushi-go', name: d.sushiName, min: 2, max: 5, art: HUB_ART.sushi, pos: '50% 45%' },
    { id: 'saboteur', name: d.sabName, min: 3, max: 10, art: HUB_ART.saboteur, pos: '50% 45%' },
    { id: 'the-resistance', name: d.resName, min: 5, max: 10, art: HUB_ART.resistance, pos: '50% 45%' },
    { id: 'wavelength', name: d.wlName, min: 2, max: 12, art: HUB_ART.wavelength, pos: '50% 50%' },
    { id: 'codenames', name: d.cnName, min: 4, max: 10, art: null, pos: '50% 50%' },
    { id: 'just-one', name: d.joName, min: 3, max: 7, art: null, pos: '50% 50%' },
    { id: 'skull', name: d.skullName, min: 3, max: 6, art: null, pos: '50% 50%' },
    { id: 'cockroach-poker', name: d.cpName, min: 2, max: 6, art: null, pos: '50% 50%' },
    { id: 'dixit', name: d.dxName, min: 3, max: 8, art: '/art/dixit/dixit-01.webp', pos: '50% 50%' },
    { id: '6-nimmt', name: d.nmName, min: 2, max: 10, art: null, pos: '50% 50%' },
    { id: 'secret-hitler', name: d.shName, min: 5, max: 10, art: null, pos: '50% 50%' },
    { id: 'hanabi', name: d.hbName, min: 2, max: 5, art: null, pos: '50% 50%' },
    { id: 'for-sale', name: d.fsName, min: 3, max: 6, art: null, pos: '50% 50%' },
    { id: 'trio', name: d.trioName, min: 3, max: 6, art: null, pos: '50% 50%' },
    { id: 'no-thanks', name: d.ntName, min: 3, max: 7, art: null, pos: '50% 50%' },
  ];

  const chip = (g: (typeof games)[number], extra = '') => (
    <span className={`inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-[3px] text-white text-[12px] lg:text-[13px] font-extrabold leading-none ${extra}`}>
      <UsersIcon />
      {g.min}–{g.max}
    </span>
  );

  return (
    <div className={`min-h-dvh bg-[#1A1245] p-3 sm:p-4${leaving ? ' anim-hub-exit' : ''}`}>
      <div className="max-w-3xl lg:max-w-6xl mx-auto">
        {/* Header: avatar + title; room-code entry sits in the top bar on
            laptop and on its own row under it on phone. */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          <button className="order-1 flex-none rounded-full ring-[3px] ring-[#F5B02E] bg-[#2A1E5C] p-[3px] push" onClick={() => setShowAvatar(true)} title={d.pickAvatar} aria-label={d.pickAvatar}>
            <MyAvatar size={38} />
          </button>
          <span className="order-2 disp min-w-0 truncate whitespace-nowrap text-[#FFF3CF] font-extrabold text-[22px] lg:text-[26px] leading-none">{d.hubTitle}</span>
          <span className="order-3 flex-1" />
          <div className="order-5 w-full lg:order-4 lg:w-auto relative flex flex-col gap-1.5">
            <form
              key={shakeKey}
              className={`flex items-stretch gap-2${errKind && shakeKey > 0 ? ' anim-code-shake' : ''}`}
              onSubmit={e => { e.preventDefault(); void submitCode(); }}
            >
              <input
                ref={inputRef}
                value={code}
                onChange={e => { setCode(e.target.value.toUpperCase()); if (errKind) setErrKind(null); }}
                placeholder={d.roomCodePh}
                maxLength={8}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                disabled={probing}
                aria-label={d.roomCodePh}
                className={`flex-1 min-w-0 lg:flex-none lg:w-[240px] h-11 rounded-2xl bg-[#241A52] border-2 px-3.5 text-[#FFF3CF] font-extrabold tracking-[0.22em] uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-bold placeholder:text-[#8E84C4] outline-none transition-colors disabled:opacity-70 ${errKind ? 'border-[#E4572E]' : 'border-[#3D2E7A] focus:border-[#F5B02E]'}`}
              />
              <button type="submit" disabled={probing} className="h-11 min-w-[76px] px-5 rounded-2xl bg-[#F5B02E] text-[#2B2016] font-black text-[15px] push flex items-center justify-center disabled:opacity-80">
                {probing ? <IcoSpinner size={20} /> : d.joinRoom}
              </button>
            </form>
            {errKind === 'notfound' && (
              <span className="flex items-center gap-1.5 text-[#FF9D8A] text-[13px] font-bold lg:absolute lg:top-full lg:left-0 lg:mt-1.5 lg:whitespace-nowrap">
                <IcoClose size={14} />
                {d.roomNotFound}
              </span>
            )}
          </div>
          <span className="order-4 lg:order-5 inline-flex flex-none rounded-[10px] overflow-hidden border-2 border-[#3D2E7A] text-sm font-black">
            <button className={`px-3 py-1.5 ${lang === 'vi' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#241A52] text-[#A79BD8]'}`} onClick={() => setL('vi')}>VI</button>
            <button className={`px-3 py-1.5 ${lang === 'en' ? 'bg-[#F5B02E] text-[#2B2016]' : 'bg-[#241A52] text-[#A79BD8]'}`} onClick={() => setL('en')}>EN</button>
          </span>
        </div>

        <div className="flex items-baseline justify-between lg:justify-start lg:gap-3 mt-4 [@media(min-width:1024px)_and_(max-height:720px)]:mt-2.5">
          <span className="disp text-[#FFF3CF] font-extrabold text-[26px] lg:text-[30px] [@media(min-width:1024px)_and_(max-height:720px)]:text-[24px] leading-none">{d.playTogether}</span>
          <span className="text-[#A79BD8] font-bold text-sm">{d.gameCount(games.length)}</span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 lg:gap-3 mt-3">
          {games.map((g, gi) =>
            g.feature ? (
              <a
                key={g.id}
                href={playUrl(g.id)}
                onClick={e => goTo(e, g.id)}
                className="relative block col-span-2 lg:row-span-2 aspect-[19/10] lg:aspect-auto lg:h-full rounded-[22px] overflow-hidden border-[3px] border-[#0D0824] shadow-[0_4px_0_#0D0824] bg-[#14102E] no-underline anim-hub-in lift-6"
                style={{ animationDelay: stagger(gi) }}
              >
                {g.id === 'flip-7' ? <Flip7Art /> : g.id === 'no-thanks' ? <NoThanksArt /> : g.id === 'trio' ? <TrioArt /> : g.id === 'for-sale' ? <ForSaleArt /> : g.id === 'hanabi' ? <HanabiArt /> : g.id === 'secret-hitler' ? <SecretHitlerArt /> : g.id === '6-nimmt' ? <NimmtArt /> : g.id === 'cockroach-poker' ? <CockroachArt /> : g.id === 'skull' ? <SkullArt /> : g.id === 'just-one' ? <JustOneArt /> : <GridArt />}
                <span className="absolute top-2.5 left-3 disp text-white font-extrabold text-[22px] lg:text-[30px] leading-none [text-shadow:0_2px_8px_rgba(0,0,0,0.6)]">{g.name}</span>
                <span className="absolute top-0 right-0 bg-[#E4572E] text-white text-[11px] lg:text-[12px] font-black px-2.5 py-1 rounded-bl-[14px] tracking-wide">{d.newBadge}</span>
                <span className="absolute bottom-2 left-2 flex flex-col items-start gap-1.5">
                  {chip(g)}
                </span>
                <span className="absolute bottom-2 right-2 flex items-center gap-2">
                  <span className="w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-[#F5B02E] border-[3px] border-[#0D0824] shadow-[0_3px_0_#0D0824] grid place-items-center" aria-hidden>
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                      <path d="M8 5v14l11-7Z" fill="#2B2016" />
                    </svg>
                  </span>
                </span>
              </a>
            ) : (
              <a
                key={g.id}
                href={playUrl(g.id)}
                onClick={e => goTo(e, g.id)}
                className="relative block aspect-[4/3] lg:aspect-[9/5] [@media(min-width:1024px)_and_(max-height:720px)]:aspect-[21/10] rounded-[22px] overflow-hidden border-[3px] border-[#0D0824] shadow-[0_4px_0_#0D0824] no-underline anim-hub-in lift-6"
                style={{ animationDelay: stagger(gi) }}
              >
                {g.id === 'flip-7' ? <Flip7Art /> : g.id === 'no-thanks' ? <NoThanksArt /> : g.id === 'trio' ? <TrioArt /> : g.id === 'for-sale' ? <ForSaleArt /> : g.id === 'hanabi' ? <HanabiArt /> : g.id === 'secret-hitler' ? <SecretHitlerArt /> : g.id === '6-nimmt' ? <NimmtArt /> : g.id === 'cockroach-poker' ? <CockroachArt /> : g.id === 'skull' ? <SkullArt /> : g.id === 'just-one' ? <JustOneArt /> : g.id === 'codenames' ? <GridArt /> : (
                  <img src={g.art ?? ''} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: g.pos }} draggable={false} />
                )}
                <span className="absolute inset-x-0 top-0 h-[45%] bg-gradient-to-b from-black/30 to-transparent pointer-events-none" />
                <span className="absolute top-2 left-2.5 right-2 disp text-white font-extrabold text-[15px] max-[359px]:text-[13px] lg:text-[19px] leading-tight truncate [text-shadow:0_2px_6px_rgba(0,0,0,0.55)]">{g.name}</span>
                <span className="absolute bottom-2 left-2">{chip(g)}</span>
              </a>
            ),
          )}
        </div>
      </div>
      {showAvatar && <AvatarPicker lang={lang} onClose={() => setShowAvatar(false)} />}
    </div>
  );
}
