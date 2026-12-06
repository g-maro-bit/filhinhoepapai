// O pug: segue o jogador mais próximo. Puro, sem DOM.
import { TRAIL_HALF, heightAt } from './level.js';

const MAX_SPEED = 7.5;
const KEEP = 1.6; // distância em que ele para
const TELEPORT = 25;

export function newPug(level, s = 2) {
  return { x: 1.2, s: Math.max(s - 1, 0), y: heightAt(level, Math.max(s - 1, 0)), ry: 0, anim: 'idle', hop: 0 };
}

function overObstacle(level, s) {
  return level.logs.some((l) => Math.abs(s - l.s) < 0.9) || level.streams.some((st) => s > st.s0 - 0.3 && s < st.s1 + 0.3);
}

// job = {x, s}: um lugar para onde o pug precisa ir agora (placa, pedra, quem caiu). Tem prioridade sobre seguir.
export function stepPug(pug, players, dt, level, job = null) {
  const live = players.filter((p) => p && Number.isFinite(p.s) && Number.isFinite(p.x));
  if (!live.length || !(dt > 0)) return;
  let target = live[0];
  let best = Infinity;
  for (const p of live) {
    const d = Math.hypot(p.x - pug.x, p.s - pug.s);
    if (d < best) { best = d; target = p; }
  }
  if (job && Number.isFinite(job.x) && Number.isFinite(job.s)) {
    const jx = job.x - pug.x, js = job.s - pug.s, jd = Math.hypot(jx, js);
    if (jd > 0.15) {
      const step = Math.min(MAX_SPEED * 1.3 * dt, jd);
      pug.x += (jx / jd) * step;
      pug.s += (js / jd) * step;
      pug.ry = Math.atan2(jx, js);
      pug.anim = 'run';
    } else {
      pug.anim = 'happy';
    }
    pug.hop += ((overObstacle(level, pug.s) ? 1 : 0) - pug.hop) * Math.min(1, dt * 10);
    pug.y = heightAt(level, pug.s) + pug.hop * 1.1;
    return;
  }
  const dx = target.x - pug.x;
  const ds = target.s - pug.s;
  if (best > TELEPORT) {
    pug.s = Math.max(target.s - 1.5, 0);
    pug.x = Math.max(-TRAIL_HALF + 0.4, Math.min(TRAIL_HALF - 0.4, target.x + 1));
  } else if (best > KEEP) {
    const step = Math.min(MAX_SPEED * dt, best - KEEP);
    pug.x += (dx / best) * step;
    pug.s += (ds / best) * step;
    pug.ry = Math.atan2(dx, ds);
    pug.anim = 'run';
  } else {
    const resting = level.camps.some((c) => Math.abs(c.s - target.s) < 5);
    pug.anim = resting ? 'happy' : 'idle';
    if (best > 0.01) pug.ry = Math.atan2(dx, ds);
  }
  // Ele nunca é punido: passa por cima de tronco e córrego com um pulinho.
  const want = overObstacle(level, pug.s) ? 1 : 0;
  pug.hop += (want - pug.hop) * Math.min(1, dt * 10);
  pug.y = heightAt(level, pug.s) + pug.hop * 1.1;
}
