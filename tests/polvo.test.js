import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from '../vendor/three.module.js';
import * as L from '../polvo/logica.js';
import * as B from '../polvo/luta.js';
import { Mundo, DEITA, lugarToca } from '../polvo/mundo.js';
import { corrente, moverMar } from '../polvo/corrente.js';
import { novoCorpo, passoCorpo, gola, R0, Bracos, TURBO, LR } from '../polvo/movimento.js';

const b = readFileSync(new URL('../polvo/dados/mapa.bin', import.meta.url)), bin = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const mundo = new Mundo(bin), DT = 1 / 30;
const finito = (v) => [v.x, v.y, v.z].every(Number.isFinite);
const roda = (c, quer, n, br) => { for (let i = 0; i < n; i++) { passoCorpo(c, quer, DT, mundo); br?.atualizar(c, DT, mundo); } };
const altoMar = () => novoCorpo(mundo.inicio.x, mundo.inicio.y + 4, mundo.inicio.z);

test('o mapa tem perto de 10% de terra e 90% de água', () => {
  const terra = mundo.h.reduce((s, h) => s + (h > 0), 0) / mundo.h.length;
  assert.ok(terra > .085 && terra < .115, `terra ${terra}`);
});
test('os dois tablets montam exatamente o mesmo mundo', () => {
  const o = new Mundo(bin); assert.deepEqual(o.inicio, mundo.inicio); assert.equal(o.pedras.length, mundo.pedras.length); assert.deepEqual(o.tocas[7].x, mundo.tocas[7].x); assert.equal(o.deco.length, mundo.deco.length);
  const f = L.criarCardumes(o), g = L.criarCardumes(mundo), p = {}, q = {}; L.lugarPeixe(f[3], 1, 77.7, o, p); L.lugarPeixe(g[3], 1, 77.7, mundo, q); assert.deepEqual(p, q);
});
test('começa dentro d\'água, com toca e peixes por perto', () => {
  const i = mundo.inicio; assert.ok(i.y < -2 && mundo.livre(i.x, i.z, .5)); assert.ok(mundo.tocas.some((t) => Math.hypot(t.x - i.x, t.z - i.z) < 6));
  assert.ok(L.criarCardumes(mundo).some((c) => Math.hypot(c.x - i.x, c.z - i.z) < 30 && L.PEIXES[c.k].fase === 0));
});
test('o polvo nada, não atravessa chão nem pedra e não sai da água voando', () => {
  for (let k = 0; k < 8; k++) { const c = altoMar(), d = new Vector3(Math.sin(k), k % 2 ? -.5 : .4, Math.cos(k)).normalize(), p0 = c.p.clone(); roda(c, d, 240); assert.ok(finito(c.p)); assert.ok(c.p.distanceTo(p0) > 3, `direção ${k} andou ${c.p.distanceTo(p0)}`); assert.ok(c.p.y > mundo.alt(c.p.x, c.p.z)); assert.ok(c.p.y < Math.max(.1, mundo.alt(c.p.x, c.p.z) + 1.5)); }
});
test('turbo dispara bem mais rápido que o nado', () => {
  const a = altoMar(), d = new Vector3(0, 0, 1); let vn = 0, vt = 0; for (let i = 0; i < 90; i++) { passoCorpo(a, d, DT, mundo); vn = Math.max(vn, a.v.length()); } const c = altoMar(); c.turbo = 0; c.dirTurbo.copy(d); for (let i = 0; i < 20; i++) { passoCorpo(c, d, DT, mundo); vt = Math.max(vt, c.v.length()); } assert.ok(vt > vn * 1.7, `${vt} x ${vn}`); roda(c, d, 40); assert.equal(c.turbo, -1); assert.ok(TURBO.dura < 2);
});
test('os braços nunca esticam nem quebram', () => {
  const c = altoMar(), br = new Bracos(4), d = new Vector3(.6, .2, .7); roda(c, d, 60, br); c.turbo = 0; roda(c, d, 60, br); for (const n of br.n) { let l = 0; for (let j = 1; j < n.length; j++) { assert.ok(finito(n[j])); l += n[j].distanceTo(n[j - 1]); } assert.ok(Math.abs(l / (LR * c.s) - 1) < .02); }
});
test('captura: o laço chega no peixe, prende e termina na boca', () => {
  const c = altoMar(), br = new Bracos(4); roda(c, new Vector3(), 30, br); const alvo = c.p.clone().add(new Vector3(1.2, .4, .9)), q = br.capturar(c, alvo); let perto = 9; for (let i = 0; i < 60 && !q.fim; i++) { br.atualizar(c, DT, mundo); if (q.t / q.dura > .46 && q.t / q.dura < .54) perto = Math.min(perto, q.centro.distanceTo(alvo)); }
  assert.ok(q.fim && br.cap === null); assert.ok(perto < .25, `errou o peixe por ${perto}`); assert.ok(q.centro.distanceTo(c.p) < .6 * c.s + .2, 'não levou à boca'); roda(c, new Vector3(), 5, br);
});
test('cada fase é bem mais difícil que a anterior, e pede presas maiores', () => {
  const conta = (alvo, val, fase) => { const o = L.novoPolvo(); o.comeu = L.PASSOS[alvo - 1]; let n = 0; while (L.faseDe(o.comeu) < alvo && n++ < 5000) L.comer(o, val, fase); return n; }; const a = conta(1, 10, 0), b = conta(2, 28, 1), c = conta(3, 45, 2), t = conta(3, 130, 2);
  assert.ok(a >= 10 && a <= 15 && b >= a * 1.3 && c > b * 2, `${a} ${b} ${c}`); assert.ok(t >= 12 && t <= 18); assert.ok(conta(2, 10, 0) > 80, 'peixinho não pode levar a adulto fácil'); assert.ok(conta(3, 28, 1) > 120);
  const o = L.novoPolvo(); assert.ok(L.podePegar(o, 'caranguejo') && !L.podePegar(o, 'papagaio') && !L.podeCacar(o, 'moreia')); o.comeu = L.PASSOS[2]; assert.ok(L.podeCacar(o, 'tubarao') && !L.podeCacar(o, 'branco')); o.comeu = L.PASSOS[3]; for (const k in L.PREDADORES) assert.ok(L.podeCacar(o, k)); for (let f = 0; f < 4; f++) assert.equal(L.faseTam(L.tamanho(L.PASSOS[f])), f);
  for (let v = 0, m = 0; v < 1900; v += 5) { assert.ok(L.tamanho(v) >= m); m = L.tamanho(v); }
});
test('há muitos predadores, de vários tipos, e nenhum em cima da toca', () => {
  const l = L.criarPredadores(mundo); for (const k in L.PREDADORES) assert.ok(l.filter((p) => p.k === k).length >= Math.min(3, L.PREDADORES[k].q), k); assert.ok(l.length > 50); for (const p of l) assert.ok(Math.hypot(p.x - mundo.inicio.x, p.z - mundo.inicio.z) > 40);
});
test('caranguejos andam no chão', () => { const c = L.criarCardumes(mundo).find((q) => q.k === 'caranguejo'), o = {}; for (let t = 0; t < 60; t += 3) { L.lugarPeixe(c, 0, t, mundo, o); assert.ok(Math.abs(o.y - mundo.topo(o.x, o.z)) < .2); } });
test('poderes recarregam, e a camuflagem liga e desliga', () => {
  const o = L.novoPolvo(); for (const k of ['turbo', 'tinta', 'braco']) { assert.ok(L.usar(o, k)); assert.ok(!L.usar(o, k)); } for (let i = 0; i < 700; i++) L.passar(o, .05); for (const k of ['turbo', 'tinta', 'braco']) assert.ok(L.usar(o, k)); L.usar(o, 'camo'); assert.ok(o.camo > 0); L.usar(o, 'camo'); assert.equal(o.camo, 0);
});
const cacada = (muda, extra = {}) => { const p = L.criarPredadores(mundo).find((q) => q.k === 'tubarao'), a = { id: 'eu', x: p.x + 4, y: p.y, z: p.z, camo: false, toca: false, ar: false, imune: false, ...muda }; Object.assign(p, extra.p || {}); for (let i = 0; i < 30 * 14; i++) { const m = L.passoPredador(p, [a], extra.iscas || [], extra.nuvens || [], DT, mundo); if (m) return m; } return null; };
test('predador morde quem está à vista, mas não quem se esconde ou se camufla', () => {
  assert.equal(cacada({}), 'eu'); assert.equal(cacada({ toca: true }), null); assert.equal(cacada({ camo: true }), null);
});
test('ser mordido nunca acaba o jogo: volta com a vida cheia', () => {
  const o = L.novoPolvo(); let caiu = false; for (let i = 0; i < 9 && !caiu; i++) caiu = L.machucar(o, 34); assert.ok(caiu); assert.equal(o.vida, 100);
});
test('a lista de arquivos da página inclui tudo o que o jogo importa', () => {
  const h = readFileSync(new URL('../polvo/index.html', import.meta.url), 'utf8'), g = (f) => readFileSync(new URL('../polvo/' + f, import.meta.url), 'utf8'), visto = new Set(['game.js']); for (const f of visto) for (const m of g(f).matchAll(/from '\.\/([\w.]+)'/g)) visto.add(m[1]); for (const f of visto) assert.ok(h.includes(`'${f}'`), f); assert.equal(+h.match(/data-v="(\d+)"/)[1], JSON.parse(g('version.json')).v);
});
test('arranca na hora, com o tablet a 20, 30 ou 60 quadros por segundo', () => {
  for (const fps of [20, 30, 60]) { const c = altoMar(); for (let i = 0; i < fps * 2; i++) passoCorpo(c, new Vector3(), 1 / fps, mundo); const y = c.p.y; for (let i = 0; i < fps * .7; i++) passoCorpo(c, new Vector3(0, .85, 0), 1 / fps, mundo); assert.ok(c.p.y > y + .45, `${fps} fps subiu só ${c.p.y - y}`); }
});
test('andando do chão para uma pedra, sobe nela, vira o corpo e os braços encostam na pedra', () => {
  const i = mundo.inicio, l = mundo.pedras.filter((p) => p.v < 5 && p.e > 1.5 && p.e < 2.6 && -mundo.alt(p.x, p.z) > p.e * 1.6).sort((a, b) => Math.hypot(a.x - i.x, a.z - i.z) - Math.hypot(b.x - i.x, b.z - i.z)).slice(0, 12); let sobe = 0, perto = 0, nos = 0;
  for (const p of l) { const c = novoCorpo(p.x - p.e - 1.6, 0, p.z), br = new Bracos(3); c.p.y = mundo.alt(c.p.x, c.p.z) + .3; const y0 = p.y; let vira = 0, topo = -99; for (let k = 0; k < 200; k++) { const d = new Vector3(p.x - c.p.x, 0, p.z - c.p.z); if (d.length() > .3) d.normalize(); passoCorpo(c, d, DT, mundo); br.atualizar(c, DT, mundo); vira = Math.max(vira, 1 - c.n.y); topo = Math.max(topo, c.p.y); assert.ok(finito(c.p)); }
    if (topo > y0 + p.e * .35 && vira > .15) sobe++; const v = mundo.vizinhos(c.p.x, c.p.z); for (const n of br.n) for (let j = 8; j < n.length; j += 4) { nos++; if (mundo.campo(v, n[j].x, n[j].y, n[j].z) < .35) perto++; } }
  assert.ok(sobe >= l.length * .8, `subiu em ${sobe} de ${l.length}`); assert.ok(perto > nos * .8, `${perto} de ${nos} pontos dos braços encostados`);
});
test('a cabeça mole balança e volta ao lugar', () => {
  const c = altoMar(); roda(c, new Vector3(), 40); let m = 0; for (let i = 0; i < 40; i++) { passoCorpo(c, new Vector3(i < 20 ? 1 : -1, 0, 0), DT, mundo); m = Math.max(m, Math.hypot(c.mole.x, c.mole.z)); assert.ok(finito(c.mole)); } assert.ok(m > .1 && m < 1.05, `${m}`);
});
test('braço solto: o predador larga a perseguição, vai até ele e come', () => {
  const p = L.criarPredadores(mundo).find((q) => q.k === 'tubarao'), a = { id: 'eu', x: p.x + 9, y: p.y, z: p.z, camo: false, toca: false, ar: false, imune: false }; for (let i = 0; i < 150 && p.est !== 'caca'; i++) L.passoPredador(p, [a], [], [], DT, mundo); assert.equal(p.est, 'caca');
  const w = { x: p.x + 4, y: Math.max(p.y, mundo.topo(p.x + 4, p.z + 3) + .3), z: p.z + 3, comido: 0 }; let m = null; for (let i = 0; i < 30 * 22 && w.comido < 6.6; i++) m ||= L.passoPredador(p, [a], [w], [], DT, mundo); assert.equal(m, null); assert.ok(w.comido >= 6.6, `comeu ${w.comido}`);
});
test('rasteja rápido na água e devagar na areia seca', () => {
  const anda = (x, z, y) => { const c = novoCorpo(x, y, z), d = new Vector3(-x, 0, -z).normalize(); let m = 0; for (let i = 0; i < 45; i++) { passoCorpo(c, d, DT, mundo); if (i > 25) m = Math.max(m, Math.hypot(c.v.x, c.v.z)); } return m; }; let x = mundo.inicio.x, z = mundo.inicio.z; while (mundo.alt(x, z) < .3) { x *= .995; z *= .995; } const seco = anda(x, z, mundo.alt(x, z) + .2), i = mundo.inicio, molhado = anda(i.x, i.z, mundo.alt(i.x, i.z) + .25); assert.ok(seco < 1.8 && molhado > 2.2, `seco ${seco} molhado ${molhado}`);
});
test('obedece rápido quando muda de subir para descer', () => {
  for (let f = 0; f < 5; f++) { const c = novoCorpo(0, -9, 262), a = new Vector3(0, .57, .8), b = new Vector3(0, -.75, .65); roda(c, a, 30 + f * 9); const y = c.p.y; roda(c, b, 27); assert.ok(c.p.y < y - .3, `fase ${f}: ${c.p.y - y}`); }
});

// joga uma briga inteira: toques por segundo, chance de esquivar, um ou dois polvos
function briga(k, tam, tps, esq, dois = false, sem = 1) {
  let r = sem * 7919 % 2147483647; const sorte = () => (r = r * 48271 % 2147483647) / 2147483647; const p = L.criarPredadores(mundo).find((q) => q.k === k), vida = { a: 100, b: 100 }; B.agarra(p, 'a'); if (dois) B.agarra(p, 'b'); let mordidas = 0, t = 0, visto = null;
  for (; t < 180; t += DT) { const l = p.luta; for (const id of l.q) if (sorte() < tps * DT) B.aperta(p, id, tam); if (l.e === 'mira' && l.t > .7 && visto !== l.golpes) { visto = l.golpes; if (sorte() < esq) B.esquiva(p, l.alvo); }
    for (const e of B.passoLuta(p, DT, mundo)) { if (e.t === 'mordida') { mordidas++; vida[e.id] -= e.dano; if (vida[e.id] <= 0) B.solta(p, e.id); } if (e.t === 'venceu') return { fim: 'venceu', t, mordidas, vida }; if (e.t === 'fugiu') return { fim: 'fugiu', t, mordidas, vida }; }
    assert.ok([p.x, p.y, p.z, p.dx].every(Number.isFinite) && p.y > mundo.alt(p.x, p.z) && p.y < 0); if (!p.luta) break; } return { fim: 'tempo', t, mordidas, vida };
}
const varias = (...a) => { const l = Array.from({ length: 24 }, (_, i) => briga(...a, i + 1)); return { ganha: l.filter((x) => x.fim === 'venceu').length / 24, t: l.reduce((s, x) => s + x.t, 0) / 24, m: l.reduce((s, x) => s + x.mordidas, 0) / 24 }; };
test('briga com tubarão: ele revida, quem não esquiva perde, em dupla é mais fácil', () => {
  const bom = varias('tubarao', 1.1, 4.5, .75, false), ruim = varias('tubarao', 1.1, 3, 0, false), par = varias('tubarao', 1.1, 3.5, .5, true), branco = varias('branco', 1.55, 5, .75, false), brancoPar = varias('branco', 1.55, 4.5, .7, true); console.log(JSON.stringify({ bom, ruim, par, branco, brancoPar }));
  assert.ok(bom.ganha > .8 && bom.t > 12 && bom.t < 45); assert.ok(ruim.ganha < .35); assert.ok(par.ganha > .9 && par.t < bom.t); assert.ok(brancoPar.ganha > branco.ganha - .01 && branco.t > bom.t && branco.m > 1);
});
test('briga: tinta e amigo salvam quem está na mira, e soltar ou parar de apertar deixa ele fugir', () => {
  const p = L.criarPredadores(mundo).find((q) => q.k === 'tubarao'); B.agarra(p, 'a'); B.agarra(p, 'b'); assert.equal(B.agarra(p, 'c'), false); const ate = (e) => { for (let i = 0; i < 600 && p.luta.e !== e; i++) { p.luta.ocioso = 0; B.passoLuta(p, DT, mundo); } }; ate('mira'); const v = p.luta.alvo, o = v === 'a' ? 'b' : 'a'; assert.equal(B.esquiva(p, o), false); let r; for (let i = 0; i < 40 && r !== 'salvou'; i++) { p.luta.tt += .12; r = B.aperta(p, o, 1.1); } assert.equal(r, 'salvou'); assert.equal(p.luta.e, 'zonzo'); ate('mira'); assert.ok(B.esquiva(p, null));
  let fim = null; for (let i = 0; i < 400 && !fim; i++) fim = B.passoLuta(p, DT, mundo).find((e) => e.t === 'fugiu'); assert.ok(fim); assert.equal(p.luta, null); B.agarra(p, 'a'); B.solta(p, 'a'); assert.equal(B.passoLuta(p, DT, mundo)[0].t, 'fugiu');
});
test('os braços abraçam o corpo do tubarão', () => {
  const c = novoCorpo(0, -9, 262), b = new Bracos(3); c.s = 1.1; const e = (x) => [.4, .35, .33], A = { p: new Vector3(0, -9.7, 262), D: new Vector3(1, 0, 0), U: new Vector3(0, 1, 0), W: new Vector3(0, 0, 1), corte: e, ax: 0, forca: 1 }; c.abraco = A; for (let i = 0; i < 60; i++) b.atualizar(c, DT, mundo); let baixo = 0, n = 0, longe = 0; for (const l of b.n) for (let j = 6; j < l.length; j++) { n++; const d = l[j].clone().sub(A.p); if (d.y < 0) baixo++; if (Math.hypot(d.y, d.z) > .75) longe++; assert.ok(finito(l[j])); } assert.ok(baixo > n * .3, `${baixo}/${n} por baixo`); assert.ok(longe < n * .1, `${longe}/${n} longe`);
});
test('na captura só o braço que pegou o peixe vai à boca; os outros sete ficam como estavam', () => {
  const faz = (pega) => { const c = altoMar(), b = new Bracos(3); c.p.y += 2; const parado = c.p.clone(), v0 = new Vector3(); for (let i = 0; i < 40; i++) { c.tempo += DT; b.atualizar(c, DT, mundo); } const q = pega ? b.capturar(c, new Vector3(1.2, .1, .8).add(c.p)) : null; let perto = Array(8).fill(9); for (let i = 0; i < 45; i++) { c.tempo += DT; c.v.copy(v0); c.p.copy(parado); b.atualizar(c, DT, mundo); b.n.forEach((n, k) => { perto[k] = Math.min(perto[k], n[18].distanceTo(c.p) / c.s); }); } return { perto, quem: q?.i }; };
  const a = faz(true), z = faz(false); a.perto.forEach((d, i) => { if (i === a.quem) assert.ok(d < z.perto[i] * .7, `braço da captura ${d} x ${z.perto[i]}`); else assert.ok(Math.abs(d - z.perto[i]) < .15, `braço ${i} mexeu: ${d} x ${z.perto[i]}`); });
});

test('cada presa rende menos quanto mais perto da próxima fase', () => {
  const o = L.novoPolvo(); let ant = 1e9; for (let i = 0; i < 8; i++) { const g = L.ganho(o, 10, 0); assert.ok(g < ant); ant = g; L.comer(o, 10, 0); }
});

test('ossos atraem caranguejos: igual nos dois tablets, um por um, andando no chão até o esqueleto, e no fim vão embora', () => {
  const lugares = [.7, .4, -.3, -.6, -1.3, -1.6, 1.2].map((ao, i) => ({ ao, lado: i % 2 ? 1 : -1, fora: .5, folga: .15 })), o = { x: mundo.inicio.x, z: mundo.inicio.z, dx: .8, dz: .6 }, faz = () => { const c = L.grupoVisita(3, 900); L.chamarCaranguejos(c, o, lugares, 500, mundo); return c; }, a = faz(), b = faz(), p = {}, q = {};
  assert.deepEqual(a, b); assert.ok(L.OSSOS_DURA >= 180); const naTela = (t) => a.visita.filter((_, i) => L.visitaNaTela(a, i, 500 + t)).length; assert.equal(naTela(1), 0); const l = [10, 30, 60, 100].map(naTela); assert.ok(l[0] >= 1 && l[0] < l[1] && l[1] < l[2] && l[2] < l[3] && l[3] === L.VISITAS, l.join()); assert.equal(naTela(L.OSSOS_DURA - 5), 0);
  for (let i = 0; i < L.VISITAS; i++) { const v = a.visita[i]; let ant = null, comeu = 0; for (let t = v.nasce; t < v.sai + 8.5; t += .1) { L.lugarVisita(a, i, t, mundo, p); L.lugarVisita(b, i, t, mundo, q); assert.deepEqual(p, q); assert.ok([p.x, p.y, p.z, p.dx, p.dy, p.dz].every(Number.isFinite)); assert.ok(Math.abs(p.y + p.fundo - mundo.topoPedra(p.x, p.z)) < .1); if (ant) assert.ok(Math.hypot(p.x - ant[0], p.z - ant[1]) < .2, 'pulou'); ant = [p.x, p.z]; if (p.come > .5) { comeu += .1; assert.ok(Math.hypot(p.x - o.x, p.z - o.z) < 2.2); /* de frente para os ossos */ assert.ok(-p.dz * -v.nx + p.dx * -v.nz > .9); } } assert.ok(comeu > 40, comeu); L.lugarVisita(a, i, v.sai + 8.5, mundo, p); assert.ok(p.fundo > .2); }
});
test('baleias: duas, dão a volta no mapa por água funda sem encostar no chão, e abrem a boca de vez em quando', () => {
  const r = L.criarRota(mundo), r2 = L.criarRota(mundo), o = {}, q = {}, volta = r.L / L.VEL_BALEIA, quad = new Set(); assert.deepEqual([r.L, r.y], [r2.L, r2.y]); assert.ok(r.L > 900); let menor = 1e9;
  for (let t = 0; t < volta; t += .5) { L.lugarBaleia(r, 0, t, o); L.lugarBaleia(r, 0, t + .5, q); const v = Math.hypot(q.x - o.x, q.z - o.z) / .5; assert.ok(v > 2.4 && v < 4.2, `velocidade ${v} em ${t}`); assert.ok(o.y < -3.5 && o.y - mundo.topoLargo(o.x, o.z) > 6.4, `${t}: ${o.y}`); assert.ok(o.dx * q.dx + o.dz * q.dz > .97); for (const k of [-28, 0, 28]) assert.ok(mundo.nav.dist(o.x + o.dx * k, o.y + o.dy * k, o.z + o.dz * k) > 6, `perto demais do navio em ${t}`); quad.add((o.x > 0) * 2 + (o.z > 0)); L.lugarBaleia(r, 1, t, q); menor = Math.min(menor, Math.hypot(q.x - o.x, q.z - o.z)); }
  assert.equal(quad.size, 4); assert.ok(menor > 150, `as duas quase juntas: ${menor}`); let abriu = 0, n = 0; for (let t = 0; t < 960; t += .2) { L.bocaBaleia(0, t, o); n++; if (o.abre > .5) abriu++; } assert.ok(abriu > n * .05 && abriu < n * .35);
});
test('camuflado passa despercebido; sem camuflagem o peixe foge antes de o braço alcançar', () => {
  const chega = (camo, k = 'amarelo', s = .8) => { const alc = L.alcance(s), f = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; let x = 9, susto = 0; for (let t = 0; t < 6; t += DT) { const d = x - f.x; if (d < alc * .97) return { t, susto }; x -= 4 * DT; susto = Math.max(susto, L.fugir(f, 0, 0, 0, [{ x, y: 0, z: 0, vel: 4, camo, toca: false, alc }], L.PEIXES[k].foge, DT)); } return { t: 99, susto }; };
  for (const k in L.PEIXES) { const a = chega(true, k), b = chega(false, k); assert.equal(a.susto, 0); assert.ok(b.susto > 3 && b.t > a.t + .3, `${k}: ${a.t} ${b.t}`); } assert.ok(chega(false, 'papagaio').t > 5);
});
test('comer a carcaça inteira vale um pouco mais que o tubarão de antes', () => { const t = B.PREMIO + B.MORDIDAS * B.NACO; assert.ok(t > 1 && t < 1.3, t); });

test('voltar do aplicativo: o convidado nunca entra duas vezes, e a sala não recomeça', async () => {
  const { createRoom } = await import('../polvo/rede.js'); const feitos = [];
  class Falso { constructor(...a) { this.a = a; this.f = {}; this.ligou = 0; feitos.push(this); } on(k, f) { (this.f[k] ||= []).push(f); } diz(k, ...a) { for (const f of this.f[k] || []) f(...a); } connect() { this.ligou++; const c = { f: {}, on: (k, f) => { c.f[k] = f; }, send() {}, close() {}, open: true }; return this.c = c; } reconnect() { this.voltas = (this.voltas || 0) + 1; this.disconnected = false; this.diz('open'); } destroy() { this.destroyed = true; } }
  const antes = globalThis.window; globalThis.window = { Peer: Falso }; const nada = () => {};
  try {
    let abriu = 0; const g = createRoom({ onOpen: () => abriu++, onMessage: nada, onClose: nada, onError: nada }); g.join('ABC'); const p = feitos[0]; p.diz('open'); p.c.f.open(); p.disconnected = true; p.diz('disconnected'); p.diz('open'); p.diz('open'); assert.equal(p.ligou, 1); assert.equal(abriu, 1);
    let salas = 0, saiu = []; const h = createRoom({ onOpen: () => salas++, onJoin: nada, onLeave: (x) => saiu.push(x), onMessage: nada, onError: nada }); h.host('ABC'); const q = feitos[1]; q.diz('open'); const c = { f: {}, on: (k, f) => { c.f[k] = f; }, send() {}, close() { this.fechou = 1; }, open: true }; q.diz('connection', c); c.f.open(); assert.equal(h.count, 1);
    q.disconnected = true; h.acordar(); assert.equal(q.voltas, 1); assert.equal(salas, 1); h.tirar('p1'); assert.deepEqual([h.count, saiu.join(), c.fechou], [0, 'p1', 1]); g.close(); h.close(); await new Promise((r) => setTimeout(r, 200));
  } finally { globalThis.window = antes; }
});

// ---------- correntes ----------
const fundoDe = (x, z) => mundo.alt(x, z), noMar = (f) => { let n = 0; for (let k = 0; k < 400; k++) { const x = Math.sin(k * 7.1) * 230, z = Math.cos(k * 3.3) * 230; if (fundoDe(x, z) < -6) { f(x, z); n++; } } assert.ok(n > 100); };
test('a corrente é sutil, varia de força e de rumo, e é igual nos dois tablets', () => {
  const v = [], rumos = new Set(), o = {}, p = {}; for (let t = 0; t < 900; t += 30) { moverMar(t); noMar((x, z) => { corrente(mundo, x, fundoDe(x, z) / 2, z, o); v.push(Math.hypot(o.x, o.z)); rumos.add(Math.round(Math.atan2(o.z, o.x) * 4 / Math.PI)); }); }
  v.sort((a, b) => a - b); assert.ok(v.at(-1) < 1.7, 'forte demais'); assert.ok(v[v.length * .9 | 0] > .4 && v[v.length * .1 | 0] < .2, 'não varia'); assert.ok(rumos.size >= 8);
  moverMar(333); corrente(mundo, 40, -5, 90, o); moverMar(1); moverMar(333); corrente(mundo, 40, -5, 90, p); assert.deepEqual(o, p);
});
test('a água não brota nem some, é mais lenta no fundo, para na praia e dá para desligar', () => {
  moverMar(200); let div = 0, vel = 0; const a = {}, b = {}, e = .5; let fundo = 0, meio = 0;
  noMar((x, z) => { const d = fundoDe(x, z); corrente(mundo, x, d + .1, z, a); corrente(mundo, x, d + 4, z, b); fundo += Math.hypot(a.x, a.z); meio += Math.hypot(b.x, b.z); }); assert.ok(fundo < meio * .4);
  const plano = { alt: () => -40 }; for (let i = 0; i < 200; i++) { const x = i * 1.7 - 170, z = i * 2.3 % 200 - 100, u = {}, w = {}; const g = (X, Z, r) => corrente(plano, X, -20, Z, r); g(x + e, z, u); g(x - e, z, w); let q = (u.x - w.x) / (2 * e); g(x, z + e, u); g(x, z - e, w); q += (u.z - w.z) / (2 * e); div += Math.abs(q); vel += Math.hypot(u.x, u.z) / 7; } assert.ok(div < vel * .35, 'divergência ' + div / vel);
  corrente(mundo, 0, .5, 0, a); assert.equal(a.x, 0); moverMar(200, 0); corrente(mundo, 60, -6, 90, a); assert.ok(Math.abs(a.x) + Math.abs(a.z) < 1e-9); moverMar(200);
});
test('a corrente leva o polvo solto de leve, não arranca do chão e não rouba o controle', () => {
  const solto = altoMar(); solto.agua.set(1, 0, 0); roda(solto, new Vector3(), 60); assert.ok(solto.v.x > .2 && solto.v.x < .7);
  const nada = (w) => { const c = altoMar(), x = c.p.z; c.agua.copy(w); roda(c, new Vector3(0, 0, 1), 60); return c.p.z - x; }, calmo = nada(new Vector3()), contra = nada(new Vector3(0, 0, -1)); assert.ok(contra > calmo * .85, contra / calmo + '');
  const c = altoMar(); roda(c, new Vector3(0, -1, 0), 200); roda(c, new Vector3(), 90); assert.ok(c.chao > .9); const p = c.p.clone(); c.agua.set(1.2, 0, 0); roda(c, new Vector3(), 90); assert.ok(p.distanceTo(c.p) < .15);
});

test('dentro da toca a cabeça não fura a pedra, do filhote ao gigante', () => {
  const D = new Vector3(), ax = new Vector3(); for (const s of [L.tamanho(0), .7, 1, 1.3, L.tamanho(1e6)]) for (const t of mundo.tocas) { lugarToca(t, s, D); DEITA(t, ax); assert.ok(Math.abs(ax.length() - 1) < .01); const v = mundo.vizinhos(D.x, D.z); for (const h of [.9, 1.05, 1.2]) { const q = D.clone().addScaledVector(ax, h * s * 1.1), f = mundo.campo(v, q.x, q.y, q.z); assert.ok(f < 0, `toca ${t.id} tamanho ${s} altura ${h}: ${f}`); } }
});
test('há florestas de algas altas em volta de toda a ilha, sem tapar a casa nem as tocas', () => {
  const k = mundo.deco.filter((d) => d.f === 'kelp'), i = mundo.inicio, quad = [0, 0, 0, 0]; for (const d of k) quad[(d.x > 0) + 2 * (d.z > 0)]++; assert.ok(k.length > 1000 && k.length < 2500); assert.ok(quad.every((n) => n > 80), quad.join());
  assert.ok(k.some((d) => Math.hypot(d.x - i.x, d.z - i.z) < 25)); for (const d of k) { assert.ok(Math.hypot(d.x - i.x, d.z - i.z) > 5); const alto = 9 * d.e * (d.a || 1); assert.ok(d.y + alto < .3, 'alga fora da água'); }
  for (const t of mundo.tocas) assert.ok(!k.some((d) => Math.hypot(d.x - t.x - t.nx * 2.5, d.z - t.z - t.nz * 2.5) < 5));
});
const nav = mundo.nav, noNavio = (x, y, z) => nav.mundoDe(x, y, z);
const caminho = (pontos, s) => { const c = novoCorpo(0, 0, 0); c.s = s; c.p.copy(noNavio(...pontos[0])); const d = new Vector3(); for (const q of pontos.slice(1)) { const alvo = noNavio(...q); let k = 0; for (; k < 420 && c.p.distanceTo(alvo) > .9; k++) { d.subVectors(alvo, c.p).normalize(); passoCorpo(c, d, DT, mundo); assert.ok(finito(c.p)); } assert.ok(k < 420, `tamanho ${s}: não chegou em ${q}, parou a ${c.p.distanceTo(alvo).toFixed(2)} m`); } return c; };
test('dá para nadar pelo navio todo: cabine do capitão, passadiço, porões e máquinas, pequeno ou gigante', () => {
  for (const s of [L.tamanho(0), 1, L.tamanho(1e6)]) {
    caminho([[-6, 9.6, -4.6], [-4.2, 9.6, -2.3], [-1.6, 9.6, -2.3], [-1.6, 9.6, 2.2], [2.6, 10.3, 2]], s); // convés, porta, corredor, cabine
    caminho([[-1.4, 9.7, -2.4], [-1.3, 13, -2.4], [1.2, 12.9, 0]], s); // escada até a roda do leme
    caminho([[11.7, 14, 0], [11.7, 6.4, 0], [16, 2.8, -2.6], [20, 2.8, -2.6], [23, 6.4, 0], [23, 12, 0]], s); // porão 2, porta, porão 1 e para fora
    caminho([[-11, 13.5, 0], [-11, 9.6, 0], [-8, 8, 0]], s); // clarabóia da casa de máquinas
    caminho([[11, 3.6, 12], [11, 3.6, 4.6]], s); // pelo rombo do casco
  }
});
test('as paredes do navio seguram o polvo, mesmo no turbo', () => {
  for (const [a, b, lado] of [[[-1, 7, 10], [-1, 7, 0], 2], [[8, 7, -10], [8, 7, 0], 2], [[27.8, 12.4, 0], [27.8, 6, 0], 1]]) for (const s of [L.tamanho(0), 1.55]) { const c = novoCorpo(0, 0, 0); c.s = s; c.p.copy(noNavio(...a)); const d = noNavio(...b).sub(c.p).normalize(); for (let k = 0; k < 40; k++) { c.v.copy(d).multiplyScalar(16); passoCorpo(c, d, DT, mundo); } const q = c.p.clone().applyMatrix4(nav.mat.clone().invert()); assert.ok(lado === 1 ? q.y > 8.3 : Math.abs(q.z) > 5.9, `atravessou: ${q.toArray().map((v) => v.toFixed(1))}`); }
});
test('o navio fica no fundo, perto da casa, sem cobrir tocas, e dentro dele o chão é o da sala', () => {
  const o = nav.o, i = mundo.inicio; assert.ok(mundo.alt(o.x, o.z) < -17); assert.ok(Math.hypot(o.x - i.x, o.z - i.z) < 90); for (const t of mundo.tocas) assert.ok(!nav.dentro(t.x, t.z)); const p = noNavio(2.6, 9.6, 2.2), h = mundo.piso(p.x, p.y, p.z); assert.ok(h < p.y && h > p.y - 2 && mundo.topo(p.x, p.z) > p.y + 2);
});
test('cofre secreto: fechado de todos os lados, só com um buraco menor que a cabeça e maior que o bico', () => {
  const f = nav.fresta, [x0, x1, y0, y1, z0, z1] = f.sala; assert.ok(f.r > .05 * L.tamanho(1e6), 'o bico do gigante passa'); assert.ok(f.r < .4 * L.tamanho(0) + .05, 'a cabeça do filhote não passa sem se espremer');
  for (let k = 0; k < 60; k++) { const a = k * 2.4, e = Math.asin(1 - 2 * (k + .5) / 60), c = novoCorpo(0, 0, 0); c.s = L.tamanho(0); c.p.copy(noNavio((x0 + x1) / 2, (y0 + y1) / 2 + .2, (z0 + z1) / 2)); const d = new Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); for (let i = 0; i < 40; i++) { c.v.copy(d).multiplyScalar(9); passoCorpo(c, d, DT, mundo); } const q = c.p.clone().applyMatrix4(nav.mat.clone().invert()); assert.ok(q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1 && q.z > z0 && q.z < z1, `fugiu: ${q.toArray().map((v) => v.toFixed(1))}`); }
});
test('todos os rombos do costado deixam o polvo entrar e sair, do filhote ao gigante', () => {
  assert.ok(nav.passagens.length >= 8); for (const [nome, a, b] of nav.passagens) for (const s of [L.tamanho(0), 1, L.tamanho(1e6)]) for (const [p, q] of [[a, b], [b, a]]) { const c = novoCorpo(0, 0, 0), alvo = noNavio(...q), d = new Vector3(); c.s = s; c.p.copy(noNavio(...p)); let k = 0; for (; k < 150 && c.p.distanceTo(alvo) > 1.2; k++) { d.subVectors(alvo, c.p).normalize(); passoCorpo(c, d, DT, mundo); } assert.ok(k < 150, `rombo ${nome}, tamanho ${s}`); }
});
test('a base dos braços se espreme ao contrair, fica juntinha boiando e aberta em roda no chão', () => {
  const c = altoMar(), br = new Bracos(4), d = new Vector3(.6, .2, .7), raiz = () => br.n.reduce((a, n) => a + n[0].distanceTo(c.p) / c.s, 0) / 8; roda(c, d.clone().multiplyScalar(0), 90, br); assert.ok(raiz() < R0 * .85, `boiando ${raiz()}`);
  let abre = 0, fecha = 9; for (let i = 0; i < 180; i++) { roda(c, d, 1, br); if (i > 40) { abre = Math.max(abre, raiz()); fecha = Math.min(fecha, raiz()); } } assert.ok(abre > R0 * .9 && fecha < R0 * .68, `${abre} ${fecha}`);
  c.chao = 1; assert.equal(gola(c), 0);
});
test('ao nadar, as pontas dos braços não se cruzam', () => {
  const c = altoMar(), br = new Bracos(9), d = new Vector3(.6, .2, .7); roda(c, d, 60, br);
  for (let i = 0; i < 60; i++) { roda(c, d, 2, br); for (let a = 0; a < 8; a++) for (let e = a + 1; e < 8; e++) for (let j = 12; j < 26; j += 2) for (let k = 12; k < 26; k += 2) assert.ok(br.n[a][j].distanceTo(br.n[e][k]) > .03 * c.s, `${a} e ${e}`); }
});
test('nenhum coral fica pendurado na água, nem perto do navio', () => {
  for (const d of mundo.deco) { const f = mundo.campo(mundo.vizinhos(d.x, d.z), d.x, d.y, d.z); assert.ok(f < .3, `${d.f} solto ${f.toFixed(2)} em ${d.x.toFixed(0)}, ${d.y.toFixed(0)}, ${d.z.toFixed(0)}`); }
});
