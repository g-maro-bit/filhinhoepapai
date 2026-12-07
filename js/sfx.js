// Sons simples feitos na hora (sem arquivos). Só ligam depois do primeiro toque.
let ctx = null;

export function unlockSound() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}

function tone(freq, to, dur, type = 'sine', vol = 0.15, delay = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const SOUNDS = {
  jump: () => tone(320, 640, 0.16, 'square', 0.07),
  bump: () => tone(140, 70, 0.12, 'triangle', 0.2),
  splash: () => { tone(700, 120, 0.35, 'sawtooth', 0.08); tone(300, 80, 0.4, 'sine', 0.15, 0.05); },
  hit: () => { tone(500, 200, 0.15, 'square', 0.08); tone(400, 150, 0.2, 'square', 0.08, 0.12); },
  item: () => { tone(880, 1320, 0.12, 'triangle', 0.12); tone(1320, 1760, 0.12, 'triangle', 0.1, 0.08); },
  boost: () => tone(300, 1200, 0.3, 'square', 0.07),
  rumble: () => { for (let i = 0; i < 6; i++) tone(70 + (i % 2) * 18, 38, 0.9, 'sawtooth', 0.1 + i * 0.03, i * 0.85); },
  wind: () => { for (let i = 0; i < 5; i++) tone(260 + (i % 3) * 90, 110, 1.1, 'sawtooth', 0.04 + i * 0.012, i * 0.45); },
  bark: () => { tone(520, 300, 0.09, 'sawtooth', 0.12); tone(560, 320, 0.1, 'sawtooth', 0.12, 0.16); },
  fart: () => { tone(110, 55, 0.5, 'sawtooth', 0.16); tone(90, 60, 0.35, 'square', 0.08, 0.12); tone(130, 70, 0.25, 'sawtooth', 0.1, 0.4); },
  pee: () => { for (let i = 0; i < 4; i++) tone(1400 + i * 60, 1200, 0.12, 'sine', 0.03, i * 0.18); },
  groan: () => { tone(95, 70, 1.1, 'sawtooth', 0.09); tone(120, 80, 0.9, 'triangle', 0.08, 0.15); },
  scare: () => { tone(900, 200, 0.35, 'sawtooth', 0.12); tone(60, 40, 0.6, 'square', 0.12); },
  drip: () => tone(1500 + Math.random() * 600, 600, 0.12, 'sine', 0.035),
  hug: () => [660, 784, 988].forEach((f, i) => tone(f, f * 1.02, 0.28, 'sine', 0.1, i * 0.12)),
  creak: () => { tone(220, 90, 1.0, 'sawtooth', 0.07); tone(160, 70, 0.9, 'square', 0.04, 0.25); },
  crash: () => { tone(90, 30, 0.7, 'sawtooth', 0.22); tone(140, 40, 0.5, 'square', 0.14, 0.05); tone(60, 30, 0.9, 'triangle', 0.2, 0.15); },
  camp: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.14, i * 0.13)),
  summit: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.14, i * 0.16)),
};

export function play(name) {
  try { SOUNDS[name]?.(); } catch { /* som é opcional */ }
}
