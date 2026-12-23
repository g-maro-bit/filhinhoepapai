import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3, Matrix4, Quaternion } from '../vendor/three.module.js';
import * as L from '../polvo/logica.js';
import * as P from '../polvo/pirata.js';
import { Mundo } from '../polvo/mundo.js';
import { novoCorpo, passoCorpo, voar } from '../polvo/movimento.js';

const b = readFileSync(new URL('../polvo/dados/mapa.bin', import.meta.url)), mundo = new Mundo(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), rota = L.criarRota(mundo), DT = 1 / 30, volta = rota.L / L.VEL_BALEIA;

test('navio pirata: navega por água funda, longe das baleias, devagar perto de casa', () => {
  const o = {}, q = {}, w = {}; let perto = 1e9, max = 0;
  for (let t = 0; t < volta; t += 1) {
    P.lugarPirata(rota, t, o); P.lugarPirata(rota, t + .5, q); const v = Math.hypot(q.x - o.x, q.z - o.z) / .5; max = Math.max(max, v); assert.ok(v > .9 && v < 7.5, `velocidade ${v} em ${t}`);
    for (let x = -15; x <= 15; x += 5) for (const z of [-5, 0, 5]) { const f = mundo.topoLargo(o.x + o.dx * x - o.dz * z, o.z + o.dz * x + o.dx * z); assert.ok(f < -P.NAVIO.calado - .4, `raso ${f} em ${t}`); }
    for (let i = 0; i < L.BALEIAS; i++) { L.lugarBaleia(rota, i, t, w); assert.ok(Math.hypot(w.x - o.x, w.z - o.z) > 60, `baleia perto em ${t}`); }
    const d = Math.hypot(o.x - mundo.inicio.x, o.z - mundo.inicio.z); if (d < 60) assert.ok(v < 2.2, `rápido perto de casa: ${v}`); perto = Math.min(perto, d);
  }
  assert.ok(perto < 30 && max > 4, `${perto} ${max}`);
});
// navio parado na água funda, com a mesma interface que o jogo usa
const mar = () => { const m = Object.create(mundo), M = new Matrix4().compose(new Vector3(rota.x[0], 0, rota.z[0]), new Quaternion(), new Vector3(1, 1, 1)), I = M.clone().invert(), v = new Vector3(), n = { dist: (x, y, z) => { v.set(x, y, z).applyMatrix4(I); return v.length() > 40 ? 99 : P.distNavio(v.x, v.y, v.z); } }; m.moveis = [n]; m.pirata = n; return { m, o: new Vector3(rota.x[0], 0, rota.z[0]) }; };
test('do mar ao convés: empurrando para a frente o polvo sobe pelo casco e chega lá em cima, em todos os tamanhos', () => {
  for (const s of L.TAMS) for (const x of [-11, -2, 6]) for (const l of [1, -1]) {
    const { m, o } = mar(), c = novoCorpo(o.x + x, -1.5, o.z + l * 9), q = new Vector3(0, 0, -l); c.s = s; let n = 0; const alto = x < P.NAVIO.tomba ? P.NAVIO.alto : P.NAVIO.conves;
    for (; n < 900 && !(c.bordo && Math.abs(c.p.z - o.z) < 2.5); n++) passoCorpo(c, q, DT, m);
    assert.ok(c.bordo && c.p.y > alto && c.p.y < alto + 1.3, `s ${s} x ${x} l ${l}: y ${c.p.y} z ${c.p.z - o.z} em ${n * DT}s`); assert.ok(n * DT < 20, `demorou ${n * DT}`);
    for (let i = 0; i < 60; i++) passoCorpo(c, new Vector3(), DT, m); assert.ok(c.bordo && P.distNavio(c.p.x - o.x, c.p.y, c.p.z - o.z) > .1 * s, 'parado, fica no convés');
  }
});
test('o gigante entra na cozinha e sai dela', () => {
  const { m, o } = mar(), c = novoCorpo(o.x - 5, 3.2, o.z + .5); c.s = 1.55; for (let i = 0; i < 300; i++) passoCorpo(c, new Vector3(-1, 0, 0), DT, m); assert.ok(c.p.x - o.x < -10.5 && c.p.y < 5, `${c.p.x - o.x} ${c.p.y}`);
  for (let i = 0; i < 300; i++) passoCorpo(c, new Vector3(1, 0, 0), DT, m); assert.ok(c.p.x - o.x > -7, `${c.p.x - o.x}`);
});
test('quem leva paulada cai no mar, fora do casco, de qualquer lugar', () => {
  for (let x = -13; x < 12; x += 1.5) for (let z = -4; z <= 4; z += 1) { if (!P.noConves(x, z, .3)) continue; const { m, o } = mar(), c = novoCorpo(o.x + x, 3, o.z + z), l = z < 0 ? -1 : 1; voar(c, new Vector3(0, 6.5, l * 8), true); let n = 0; for (; c.voo && n < 200; n++) passoCorpo(c, new Vector3(), DT, m); assert.ok(n < 90 && P.distNavio(c.p.x - o.x, c.p.y, c.p.z - o.z) > .5, `${x} ${z}`); for (let i = 0; i < 30; i++) passoCorpo(c, new Vector3(), DT, m); assert.ok(c.p.y < 0 && !c.bordo); }
});
const polvo = (o = {}) => ({ id: 'a', x: 5, y: 3, z: 0, r: .4, some: false, livre: false, ...o });
test('piratas: avisam antes de bater, dá para desviar, não veem camuflado e a tinta cega', () => {
  let ps = P.criarPiratas(), bat = [], aviso = 0, n = 0; for (; n < 600 && !bat.length; n++) { bat = P.passoPirata(ps, [polvo()], DT); if (ps.some((p) => p.est === 'arma')) aviso += DT; } assert.ok(bat.length === 1 && bat[0].id === 'a' && aviso >= P.PIRATA.avisa - .05, `${n} ${aviso}`);
  ps = P.criarPiratas(); bat = []; for (let i = 0; i < 900; i++) bat.push(...P.passoPirata(ps, [polvo({ some: true, x: 5, z: 2.6 })], DT)); assert.equal(bat.length, 0);
  ps = P.criarPiratas(); assert.equal(P.cegar(ps, 0, 0, 50), 4); for (let i = 0; i < 140; i++) assert.equal(P.passoPirata(ps, [polvo()], DT).length, 0);
  ps = P.criarPiratas(); for (let i = 0; i < 900; i++) assert.equal(P.passoPirata(ps, [polvo({ y: 0 })], DT).length, 0); // no mar, ninguém bate
  // no máximo dois correm atrás ao mesmo tempo; com dois polvos, eles se dividem ou ficam com um só
  ps = P.criarPiratas(); for (let i = 0; i < 300; i++) { P.passoPirata(ps, [polvo({ x: 1 + 5 * Math.sin(i / 40), z: 2 * Math.cos(i / 30) }), polvo({ id: 'b', x: -7, z: 0 })], DT); for (const p of ps) assert.ok(P.noConves(p.x, p.z, .5) && Number.isFinite(p.a)); }
});
test('comida: em lugares onde o polvo alcança, volta depois', () => {
  const l = P.criarComidas(); assert.deepEqual(['chucrute', 'carne', 'pernil'].map((k) => l.filter((c) => c.k === k).length), [3, 3, 1]); for (const c of l) { assert.ok(P.distNavio(c.x, c.y, c.z) > .15, c.k + c.id + ' ' + P.distNavio(c.x, c.y, c.z)); assert.ok(P.noConves(c.x, c.z, .3)); for (const s of L.TAMS) assert.ok(Math.abs(c.z) + P.pegada(s) < P.largura(c.x) + (c.x < P.NAVIO.tomba ? 9 : 0), 'não dá para pegar de fora do navio'); }
  l[0].volta = 50; assert.ok(!P.temComida(l[0], 49) && P.temComida(l[0], 51)); l[0].dono = 'a'; assert.ok(!P.temComida(l[0], 99)); assert.ok(P.COMIDAS.pernil.val > P.COMIDAS.carne.val && P.COMIDAS.carne.val > 3 * L.PEIXES.amarelo.val);
});
test('em dupla é mais fácil: com um amigo distraindo, quem rouba leva bem menos paulada', () => {
  const tenta = (dupla) => { let ok = 0, n = 0; for (const c of P.criarComidas()) for (let r = 0; r < 12; r++) { n++; const ps = P.criarPiratas(); for (const p of ps) p.t = r * .37; const l = r % 2 ? 1 : -1, q = polvo({ x: Math.max(-6, c.x) + (r % 5 - 2) * .6, y: -1, z: l * 5.4, r: .17 }), am = polvo({ id: 'b', x: c.x < 0 ? 9 : -7, z: 0, y: 2.7, r: .17 }); let pau = false, pegou = false;
      for (let t = 0; t < 25 && !pau && !pegou; t += DT) { if (dupla) am.z = 1.5 * Math.sin(t * 1.5); if (t > 3) { if (q.y < 2.7) q.y += 1.6 * DT; else { const dx = c.x - q.x, dz = c.z - q.z, d = Math.hypot(dx, dz); if (d < P.pegada(.55)) pegou = true; q.x += dx / d * 2.3 * DT; q.z += dz / d * 2.3 * DT; } } const b = P.passoPirata(ps, dupla ? [q, am] : [q], DT); if (b.some((v) => v.id === 'a')) pau = true; } if (pegou) ok++; } return ok / n; };
  const so = tenta(false), dois = tenta(true); console.log('# sozinho', so.toFixed(2), 'dupla', dois.toFixed(2)); assert.ok(so > .2 && so < .8 && dois > so + .15, `sozinho ${so} dupla ${dois}`);
});
