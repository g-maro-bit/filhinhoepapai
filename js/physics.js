// Física do jogador: pura, sem DOM. Muta o jogador e devolve os eventos do passo.
import { TRAIL_HALF, heightAt, critterX, campIndexAt, isSafeInStream, BOOST_V, centerSlope } from './level.js';

export const SPEED = 6;
export const WALK = 0.8; // fração da velocidade ao andar no chão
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
export const DOWN_TIME = 8; // caído, esperando ajuda; depois disso levanta sozinho
export const HELP_RANGE = 1.6; // distância em que o parceiro (ou o pug) levanta quem caiu
const CLIMB_SPEED = 4.5;
const NO_COOP = { open: new Set(), held: new Set(), helpers: [], boost: false };

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

export function newPlayer(level, campIndex = -1) {
  const camp = level.camps[campIndex];
  const s = camp ? camp.s : 2;
  return { x: 0, s, y: heightAt(level, s), vy: 0, onGround: true, ry: 0, stun: 0, down: 0, camp: camp ? campIndex : -1, wet: 0, bumping: false };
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
  for (const g of level.gates) if (g.s1 < from && g.s1 + 0.5 > limit) limit = g.s1 + 0.5;
  return Math.min(limit, from);
}

// coop = { open: Set de ids de desafios já abertos, held: Set de pontes baixadas agora,
//          helpers: [{x, s}] quem pode levantar este jogador, boost: tem escadinha do Papai? }
export function stepPlayer(p, input, dtRaw, level, t, coop = NO_COOP) {
  const events = [];
  const dt = clamp(dtRaw || 0, 0, MAX_DT);
  let mx = Number.isFinite(input.mx) ? input.mx : 0;
  let my = Number.isFinite(input.my) ? input.my : 0;
  let jump = !!input.jump;
  if (p.stun > 0) {
    p.stun = Math.max(0, p.stun - dt);
    mx = 0; my = 0; jump = false;
  }
  // Caído: fica sentado até alguém chegar perto para ajudar (ou o tempo acabar).
  if (p.down > 0) {
    p.down = Math.max(0, p.down - dt);
    mx = 0; my = 0; jump = false;
    if (p.down === 0 || coop.helpers.some((h) => h && Math.hypot(h.x - p.x, h.s - p.s) < HELP_RANGE)) {
      p.down = 0;
      events.push('rescued');
    }
  }
  const mag = Math.hypot(mx, my);
  if (mag > 1) { mx /= mag; my /= mag; }
  if (mag > 0.05) p.ry = Math.atan2(mx, my);

  // No chão o passo é mais calmo, e nas curvas (onde a trilha anda de lado) não acelera.
  // No ar vale a velocidade cheia, para o pulo alcançar o mesmo de sempre.
  const walk = p.onGround ? WALK : 1;
  const along = p.onGround ? WALK / Math.hypot(1, centerSlope(level, p.s)) : 1;
  p.x = clamp(p.x + mx * SPEED * walk * (coop.speed || 1) * dt, -X_LIMIT, X_LIMIT);
  let ns = clamp(p.s + my * SPEED * along * (coop.speed || 1) * dt, 0, level.length);

  // Tronco é sólido para quem está abaixo do topo dele.
  const log = logAt(level, ns);
  let blocked = false;
  if (log && !logAt(level, p.s) && p.y < heightAt(level, log.s) + log.h - 0.05) {
    ns = p.s < log.s ? log.s - LOG_HALF : log.s + LOG_HALF;
    blocked = true;
  }
  // Árvores caídas fecham a trilha depois da caverna (não passa nem pulando).
  const fallen = level.cave && level.cave.fallenS;
  if (fallen) {
    if (p.s < fallen && ns > fallen - 0.8) { ns = fallen - 0.8; blocked = true; }
    else if (p.s > fallen && p.s < fallen + 3 && ns < fallen + 0.8) { ns = fallen + 0.8; blocked = true; }
  }
  // Desafios de dupla fechados seguram a passagem.
  let climbing = false;
  for (const g of level.gates) {
    if (g.kind === 'ponte') {
      if (coop.held.has(g.id) || (p.s > g.gap[0] - 0.3 && p.s < g.gap[1] + 0.3)) continue; // baixada, ou já está em cima
      if (p.s <= g.gap[0] - 0.3 && ns > g.gap[0] - 0.3) { ns = g.gap[0] - 0.3; blocked = true; }
      else if (p.s >= g.gap[1] + 0.3 && ns < g.gap[1] + 0.3) { ns = g.gap[1] + 0.3; blocked = true; }
    } else if (g.kind === 'degrau') {
      if (p.s < g.wall && ns >= g.wall - 0.35 && p.y < heightAt(level, g.wall) - 0.05) {
        ns = Math.min(ns, g.wall - 0.35);
        blocked = true;
        if (coop.open.has(g.id) && my > 0.2) climbing = true; // sobe pela corda
      }
    } else if (!coop.open.has(g.id) && p.s <= g.wall - 0.4 && ns > g.wall - 0.4) {
      ns = g.wall - 0.4;
      blocked = true;
    }
  }
  if (blocked && !p.bumping && !climbing) events.push('bump');
  p.bumping = blocked;
  p.s = ns;

  const ground = groundAt(level, p.s);
  if (climbing) {
    p.y += CLIMB_SPEED * dt;
    p.vy = 0;
    p.onGround = false;
    if (!p.climbing) events.push('climb');
  } else if (jump && p.onGround) {
    p.vy = coop.boost ? BOOST_V : JUMP_V;
    p.onGround = false;
    events.push(coop.boost ? 'boost' : 'jump');
  }
  p.climbing = climbing;
  if (p.onGround) {
    if (p.y - ground > 0.3) p.onGround = false; // saiu de cima de um tronco
    else p.y = ground;
  }
  if (!p.onGround && !climbing) {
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
  if (stream && !isSafeInStream(stream, p.x, p.s)) {
    // pulando dentro da água não escapa: no ar o tempo molhado não zera, e cada pouso na água conta
    if (p.onGround) p.wet += dt;
    if (events.includes('land')) p.wet += WET_GRACE * 0.7;
    if (p.wet > WET_GRACE && p.onGround) {
      p.s = stream.s0 - 1.5;
      p.y = groundAt(level, p.s);
      p.vy = 0;
      p.stun = STUN;
      p.down = DOWN_TIME;
      p.wet = 0;
      events.push(stream.ice ? 'icefall' : 'splash');
    }
  } else {
    p.wet = 0;
  }

  // Bichos.
  if (p.stun <= 0 && p.down <= 0) {
    for (const c of level.critters) {
      if (Math.abs(c.s - p.s) >= CRITTER_R) continue;
      if (p.y - heightAt(level, p.s) >= CRITTER_H) continue; // pulou por cima
      if (Math.hypot(p.x - critterX(c, t), p.s - c.s) < CRITTER_R) {
        p.s = safeBack(level, p.s, c.s - KNOCKBACK - CRITTER_R);
        p.y = groundAt(level, p.s);
        p.vy = 0;
        p.onGround = true;
        p.stun = STUN;
        p.down = DOWN_TIME;
        events.push('hit');
        break;
      }
    }
  }

  // acampamento obrigatório: não passa dele enquanto não acampar
  if (coop.limit !== undefined && p.s > coop.limit) p.s = coop.limit;

  const camp = campIndexAt(level, p.s);
  if (camp > p.camp) {
    p.camp = camp;
    events.push(camp === level.camps.length - 1 ? 'summit' : 'camp');
  }
  return events;
}
