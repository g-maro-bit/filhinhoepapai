// Mensagens entre os dois tablets. Tudo que chega é validado antes de usar.
import { TRAIL_HALF } from './level.js';

// Sobe a cada mudança que altera a trilha ou as regras: os dois tablets precisam ter a mesma.
export const VERSION = 27; // manter igual em index.html (data-v e texto) e version.json
export const CODE_LENGTH = 3;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sem I e O, que confundem
const ANIMS = ['idle', 'run', 'jump', 'ouch', 'happy', 'sit', 'dig', 'hide', 'pet', 'lick', 'build', 'tent', 'stubborn', 'sleep', 'call', 'drink', 'anchor', 'climb', 'rapel', 'stink', 'pee', 'fart', 'hug', 'held', 'flip', 'lift', 'throw'];
const r2 = (n) => Math.round(n * 100) / 100;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const num = (v) => typeof v === 'number' && Number.isFinite(v);

export function makeCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[Math.min(Math.floor(rand() * ALPHABET.length), ALPHABET.length - 1)];
  return code;
}

export function normalizeCode(text) {
  const code = String(text ?? '').toUpperCase().replace(/\s+/g, '');
  return code.length === CODE_LENGTH && [...code].every((ch) => ALPHABET.includes(ch)) ? code : null;
}

export const peerIdFor = (code) => 'filhinhoepapai-' + code;

export const encodeState = (p, anim, cave = 0) => ({ t: 's', x: r2(p.x), s: r2(p.s), y: r2(p.y), ry: r2(p.ry), a: anim, c: p.camp, v: VERSION, k: cave ? 1 : 0 });
export const encodePug = (pug) => ({ t: 'p', x: r2(pug.x), s: r2(pug.s), y: r2(pug.y), ry: r2(pug.ry), a: pug.anim });
export const encodeClock = (t) => ({ t: 'c', time: r2(t) });
// o que já foi aberto e coletado (só cresce; os dois tablets juntam as listas)
export const encodeCoop = (co) => ({ t: 'k', o: [...co.open], i: [...co.items], r: co.round || 0, a: co.aval ?? null, f: [...(co.eaten || [])], w: co.wind ?? null, d: [...(co.drunk || [])], u: [...(co.peed || [])], g: co.fart !== null && co.fart !== undefined && co.fartAt ? [r2(co.fart), r2(co.fartAt.x), r2(co.fartAt.s)] : null });

export function decode(msg, level) {
  if (!msg || typeof msg !== 'object') return null;
  if (msg.t === 'c') return num(msg.time) && msg.time >= 0 ? { t: 'c', time: msg.time } : null;
  if (msg.t === 'k') {
    const ints = (list) => (Array.isArray(list) ? list.slice(0, 300).filter((n) => Number.isInteger(n) && n >= 0) : []);
    return { t: 'k', o: ints(msg.o), i: ints(msg.i), f: ints(msg.f), r: Number.isInteger(msg.r) && msg.r >= 0 ? msg.r : 0, a: num(msg.a) ? clamp(msg.a, -5, 10) : null, w: num(msg.w) ? clamp(msg.w, -5, 10) : null, d: ints(msg.d), u: ints(msg.u), g: Array.isArray(msg.g) && msg.g.length === 3 && msg.g.every(num) ? [clamp(msg.g[0], -10, 5), clamp(msg.g[1], -5, 5), msg.g[2]] : null };
  }
  if (msg.t !== 's' && msg.t !== 'p') return null;
  if (!num(msg.x) || !num(msg.s) || !num(msg.y) || !num(msg.ry)) return null;
  const out = {
    t: msg.t,
    x: clamp(msg.x, -TRAIL_HALF, TRAIL_HALF),
    s: clamp(msg.s, 0, level.length),
    y: clamp(msg.y, 0, level.length),
    ry: clamp(msg.ry, -7, 7),
    a: ANIMS.includes(msg.a) ? msg.a : 'idle',
  };
  if (msg.t === 's') {
    out.c = Number.isInteger(msg.c) ? clamp(msg.c, -1, level.camps.length - 1) : -1;
    out.v = Number.isInteger(msg.v) ? msg.v : 0; // 0 = versão antiga, que não dizia a versão
    out.k = msg.k === 1 ? 1 : 0; // 1 = está dentro da caverna (x e s são do túnel)
  }
  return out;
}
