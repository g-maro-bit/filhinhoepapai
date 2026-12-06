// Física do jogador: pura, sem DOM. Muta o jogador e devolve os eventos do passo.
import { TRAIL_HALF, heightAt, critterX, campIndexAt, isSafeInStream } from './level.js';

export const SPEED = 6;
export const JUMP_V = 9;
export const GRAVITY = 22;
export const MAX_DT = 0.05;
export const KNOCKBACK = 3;
const LOG_HALF = 0.6; // meia espessura do tronco + raio do boneco
const X_LIMIT = TRAIL_HALF - 0.3;
const STUN = 0.6;
export const CRITTER_R = 0.8; // distância em que o bicho encosta
export const CRITTER_H = 0.6; // altura dos pés que passa por cima do bicho
const WET_GRACE = 0.12; // tempo na água antes de contar como queda

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

export function newPlayer(level, campIndex = -1) {
  const camp = level.camps[campIndex];
  const s = camp ? camp.s : 2;
  return { x: 0, s, y: heightAt(level, s), vy: 0, onGround: true, ry: 0, stun: 0, camp: camp ? campIndex : -1, wet: 0, bumping: false };
}

function logAt(level, s) {
  return level.logs.find((l) => Math.abs(s - l.s) < LOG_HALF);
}

export function groundAt(level, s) {
  const log = logAt(level, s);
  return heightAt(level, s) + (log ? log.h : 0);
}

// Ponto mais atrás para onde um recuo pode levar sem atravessar tronco nem cair em córrego.
function safeBack(level, from, to) {
  let limit = Math.max(to, 0);
  for (const l of level.logs) if (l.s < from && l.s + LOG_HALF + 0.3 > limit) limit = l.s + LOG_HALF + 0.3;
  for (const st of level.streams) if (st.s1 < from && st.s1 + 1 > limit) limit = st.s1 + 1;
  return Math.min(limit, from);
}

export function stepPlayer(p, input, dtRaw, level, t) {
  const events = [];
  const dt = clamp(dtRaw || 0, 0, MAX_DT);
  let mx = Number.isFinite(input.mx) ? input.mx : 0;
  let my = Number.isFinite(input.my) ? input.my : 0;
  let jump = !!input.jump;
  if (p.stun > 0) {
    p.stun = Math.max(0, p.stun - dt);
    mx = 0; my = 0; jump = false;
  }
  const mag = Math.hypot(mx, my);
  if (mag > 1) { mx /= mag; my /= mag; }
  if (mag > 0.05) p.ry = Math.atan2(mx, my);

  p.x = clamp(p.x + mx * SPEED * dt, -X_LIMIT, X_LIMIT);
  let ns = clamp(p.s + my * SPEED * dt, 0, level.length);

  // Tronco é sólido para quem está abaixo do topo dele.
  const log = logAt(level, ns);
  let blocked = false;
  if (log && !logAt(level, p.s) && p.y < heightAt(level, log.s) + log.h - 0.05) {
    ns = p.s < log.s ? log.s - LOG_HALF : log.s + LOG_HALF;
    blocked = true;
  }
  if (blocked && !p.bumping) events.push('bump');
  p.bumping = blocked;
  p.s = ns;

  const ground = groundAt(level, p.s);
  if (jump && p.onGround) {
    p.vy = JUMP_V;
    p.onGround = false;
    events.push('jump');
  }
  if (p.onGround) {
    if (p.y - ground > 0.3) p.onGround = false; // saiu de cima de um tronco
    else p.y = ground;
  }
  if (!p.onGround) {
    p.vy -= GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y <= ground && p.vy <= 0) {
      p.y = ground;
      p.vy = 0;
      p.onGround = true;
      events.push('land');
    }
  }

  // Córrego: no chão, dentro da água e fora de pedra/ponte.
  const stream = level.streams.find((st) => p.s > st.s0 && p.s < st.s1);
  if (stream && p.onGround && !isSafeInStream(stream, p.x, p.s)) {
    p.wet += dt;
    if (p.wet > WET_GRACE) {
      p.s = stream.s0 - 1.5;
      p.y = groundAt(level, p.s);
      p.vy = 0;
      p.stun = STUN;
      p.wet = 0;
      events.push('splash');
    }
  } else {
    p.wet = 0;
  }

  // Bichos.
  if (p.stun <= 0) {
    for (const c of level.critters) {
      if (Math.abs(c.s - p.s) >= CRITTER_R) continue;
      if (p.y - heightAt(level, p.s) >= CRITTER_H) continue; // pulou por cima
      if (Math.hypot(p.x - critterX(c, t), p.s - c.s) < CRITTER_R) {
        p.s = safeBack(level, p.s, c.s - KNOCKBACK - CRITTER_R);
        p.y = groundAt(level, p.s);
        p.vy = 0;
        p.onGround = true;
        p.stun = STUN;
        events.push('hit');
        break;
      }
    }
  }

  const camp = campIndexAt(level, p.s);
  if (camp > p.camp) {
    p.camp = camp;
    events.push(camp === level.camps.length - 1 ? 'summit' : 'camp');
  }
  return events;
}
