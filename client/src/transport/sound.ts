// Synthesized sound effects via Web Audio — zero audio files, zero deps.
// Every cue is one oscillator + a gain envelope. Audio must NEVER crash the
// game: all entry points are guarded, and browsers require a user gesture
// before an AudioContext may start (see ensureCtx / App's pointerdown hook).

export type SfxKind = 'hour' | 'wake' | 'steal' | 'morning' | 'vote' | 'win' | 'lose' | 'pop' | 'night' | 'death' | 'fx'
  // v60 shared cues (platform/motion.tsx callers): draw = rút lá, play =
  // đánh lá, flip = lật lá, coin = xu/điểm rơi, chime-up = chuỗi điểm tăng
  // (nốt theo `step`), error = hành động không hợp lệ, elim = bị loại,
  // tick = đếm ngược 5s cuối.
  | 'draw' | 'play' | 'flip' | 'coin' | 'chime-up' | 'error' | 'elim' | 'tick';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function ensureCtx(): void {
  try {
    if (!ctx) {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      const c: AudioContext = new AC();
      const g = c.createGain();
      g.gain.value = 0.2; // conservative: several phones play in one room
      g.connect(c.destination);
      master = g;
      ctx = c;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* audio is best-effort only */ }
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number): void {
  if (!ctx || !master) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  // Exponential ramps cannot reach 0 — target 0.0001 (inaudible).
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

// Rising scale for chime-up: call sfx('chime-up', muted, i) with i = 0,1,2…
// as points roll in, so the pitch climbs with the score.
const CHIME_SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];

const CUES: Record<SfxKind, (step?: number) => void> = {
  hour: () => tone(660, 0.07, 'sine', 0.5),
  wake: () => { tone(523, 0.1, 'sine', 0.7); tone(784, 0.14, 'sine', 0.7, 0.09); },
  steal: () => tone(392, 0.25, 'triangle', 0.7, 0, 196),
  morning: () => { tone(523, 0.1, 'triangle', 0.6); tone(659, 0.1, 'triangle', 0.6, 0.08); tone(784, 0.16, 'triangle', 0.6, 0.16); },
  vote: () => tone(880, 0.05, 'square', 0.25),
  win: () => { tone(523, 0.12, 'sine', 0.7); tone(659, 0.12, 'sine', 0.7, 0.1); tone(784, 0.12, 'sine', 0.7, 0.2); tone(1047, 0.22, 'sine', 0.7, 0.3); },
  lose: () => { tone(392, 0.16, 'sine', 0.6); tone(262, 0.26, 'sine', 0.6, 0.14); },
  pop: () => tone(1200, 0.03, 'sine', 0.25),
  night: () => { tone(196, 0.4, 'sine', 0.5, 0, 147); tone(147, 0.5, 'sine', 0.4, 0.25); },
  death: () => { tone(330, 0.2, 'sawtooth', 0.3, 0, 165); tone(165, 0.35, 'sawtooth', 0.25, 0.18); },
  fx: () => { tone(880, 0.08, 'triangle', 0.6); tone(1318, 0.12, 'triangle', 0.6, 0.07); },
  // --- v60 ---
  draw: () => tone(520, 0.07, 'triangle', 0.5, 0, 780),
  play: () => { tone(440, 0.08, 'triangle', 0.6); tone(660, 0.1, 'triangle', 0.6, 0.06); },
  flip: () => tone(1050, 0.045, 'sine', 0.35, 0, 1500),
  coin: () => { tone(988, 0.07, 'sine', 0.55); tone(1319, 0.28, 'sine', 0.55, 0.07); },
  'chime-up': (step = 0) => {
    const i = ((step % CHIME_SCALE.length) + CHIME_SCALE.length) % CHIME_SCALE.length;
    tone(CHIME_SCALE[i], 0.16, 'sine', 0.7);
  },
  error: () => { tone(180, 0.12, 'sawtooth', 0.35, 0, 120); tone(120, 0.16, 'sawtooth', 0.3, 0.1); },
  elim: () => { tone(392, 0.14, 'sawtooth', 0.35, 0, 311); tone(311, 0.14, 'sawtooth', 0.3, 0.12, 233); tone(196, 0.3, 'sawtooth', 0.3, 0.24, 98); },
  tick: () => tone(1250, 0.03, 'square', 0.18),
};

export function sfx(kind: SfxKind, muted: boolean, step = 0): void {
  if (muted) return;
  try {
    ensureCtx();
    if (!ctx || ctx.state !== 'running') return; // no gesture yet — stay silent
    CUES[kind](step);
    // Testability hook: counts cues actually played (browser self-play asserts on it).
    (window as any).__ctSfx = ((window as any).__ctSfx ?? 0) + 1;
  } catch { /* best-effort only */ }
}
