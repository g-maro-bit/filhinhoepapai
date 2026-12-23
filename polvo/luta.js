// Briga com tubarão (sem tela). Só quem criou a sala simula; o amigo recebe o estado.
// debate: ele se sacode e nada feito louco · mira: vai morder alguém, dá para esquivar · zonzo: errou a mordida, dano em dobro · vencido: acabou
import { PREDADORES, faseTam } from './logica.js';
import { passo } from './ruido.js';
export const MIRA = 1.25, ZONZO = 2.8, VENCIDO = 2.6, SOCORRO = 5, LUTADORES = 2;
export const PREMIO = .25, MORDIDAS = 12, NACO = .075; // vencer já alimenta um pouco; o resto vem de comer a carcaça, mordida por mordida
const DANO = [.8, 1.0, 1.35, 1.9];
export const novaLuta = (p) => { p.forca ??= PREDADORES[p.k].forca; p.est = 'luta'; p.alvo = null; return p.luta = { q: [], e: 'debate', t: 0, tt: 0, dura: 2.2, alvo: null, socorro: 0, ocioso: 0, x: p.x, z: p.z, a: Math.atan2(p.dx, p.dz), golpes: 0, ult: {} }; };
export function agarra(p, id) { if (p.cacado || p.luta?.e === 'vencido') return false; const l = p.luta || novaLuta(p); if (l.q.includes(id)) return true; if (l.q.length >= LUTADORES) return false; l.q.push(id); l.ocioso = 0; return true; }
const muda = (l, e, dura) => { l.e = e; l.t = 0; l.dura = dura; l.socorro = 0; };
// cada toque em APERTAR. Em dupla, todo mundo bate mais forte; e quem não está na mira pode salvar o amigo
export function aperta(p, id, s) {
  const l = p.luta; if (!l || !l.q.includes(id) || l.e === 'vencido' || l.tt - (l.ult[id] ?? -9) < .11) return null; l.ult[id] = l.tt; l.ocioso = 0;
  p.forca = Math.max(0, p.forca - DANO[faseTam(s)] * (l.e === 'zonzo' ? 2 : 1) * (l.q.length > 1 ? 1.4 : 1));
  if (p.forca <= 0) { muda(l, 'vencido', VENCIDO); return 'vencido'; }
  if (l.e === 'mira' && l.alvo !== id && ++l.socorro >= SOCORRO) { muda(l, 'zonzo', ZONZO); return 'salvou'; } return 'bateu';
}
export function esquiva(p, id) { const l = p.luta; if (!l || l.e !== 'mira' || (id && l.alvo !== id)) return false; muda(l, 'zonzo', ZONZO); return true; } // turbo de quem está na mira, ou tinta de qualquer um
export function solta(p, id) { const l = p.luta; if (!l) return; l.q = l.q.filter((i) => i !== id); if (l.alvo === id && l.e === 'mira') muda(l, 'debate', 1.6); }
export function passoLuta(p, dt, mundo) {
  const l = p.luta, E = PREDADORES[p.k], ev = []; l.t += dt; l.tt += dt; l.ocioso += dt;
  if (l.e !== 'vencido' && (!l.q.length || l.ocioso > 6)) { ev.push({ t: 'fugiu', q: l.q }); p.luta = null; p.est = 'volta'; p.t = 0; return ev; }
  if (l.t >= l.dura) {
    if (l.e === 'vencido') { ev.push({ t: 'venceu', q: l.q }); p.luta = null; p.est = 'ronda'; p.t = 0; p.forca = E.forca; return ev; }
    if (l.e === 'debate') { l.alvo = l.q[l.golpes++ % l.q.length]; muda(l, 'mira', MIRA); }
    else if (l.e === 'mira') { ev.push({ t: 'mordida', id: l.alvo, dano: Math.round(E.dano * .55) }); muda(l, 'debate', 2.4); }
    else muda(l, 'debate', 1.7 + 1.5 * p.forca / E.forca); // quanto mais fraco, mais furioso
  }
  // nado: curvas bruscas, para um lado e para o outro
  const raiva = l.e === 'debate' ? 1 : l.e === 'mira' ? .45 : .12, vel = l.e === 'vencido' ? .3 : l.e === 'zonzo' ? .9 : l.e === 'mira' ? 2.4 : E.vel * .95; l.a += dt * raiva * (2.3 * Math.sin(l.tt * 1.7 + p.id) + 1.5 * Math.sin(l.tt * 3.1));
  const fx = p.x - l.x, fz = p.z - l.z, f = Math.hypot(fx, fz), h = -mundo.alt(p.x + p.dx * 5, p.z + p.dz * 5); if (f > 13 || h < 5) { const v = h < 5 && f < 13 ? Math.atan2(p.x, p.z) : Math.atan2(-fx, -fz); let d = v - l.a; d -= Math.round(d / 6.28318) * 6.28318; l.a += d * Math.min(1, dt * 2.4); }
  const chao = mundo.topoLargo(p.x + p.dx * 2, p.z + p.dz * 2), alvoY = Math.min(-2.2, Math.max(chao + 2.4, Math.max(chao + 4, -9))), dy = Math.max(-.5, Math.min(.5, (alvoY - p.y) * .25 + raiva * .35 * Math.sin(l.tt * 2.6))), g = 1 - Math.exp(-dt * 5);
  p.dx += (Math.sin(l.a) - p.dx) * g; p.dy += (dy - p.dy) * g; p.dz += (Math.cos(l.a) - p.dz) * g; const n = Math.hypot(p.dx, p.dy, p.dz) || 1; p.dx /= n; p.dy /= n; p.dz /= n; p.v += (vel - p.v) * (1 - Math.exp(-dt * 3)); p.x += p.dx * p.v * dt; p.y += (p.dy * p.v - (l.e === 'vencido' ? .35 : 0)) * dt; p.z += p.dz * p.v * dt;
  const min = mundo.topo(p.x, p.z) + 1.3; if (p.y < min) p.y += (min - p.y) * Math.min(1, dt * 6); if (p.y > -1.6) p.y += (-1.6 - p.y) * Math.min(1, dt * 6); return ev;
}
export const giroLuta = (l, tt) => (l.e === 'debate' ? .75 * Math.sin(tt * 4.3) + .3 * Math.sin(tt * 7.7) : l.e === 'mira' ? .12 * Math.sin(tt * 16) : l.e === 'zonzo' ? .35 * Math.sin(tt * 1.8) : 2.9 * passo(0, 1.3, l.t));
