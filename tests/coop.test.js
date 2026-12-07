import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel, heightAt } from '../js/level.js';
import { newCoop, stepCoop, mergeCoop, campHarvest, stepAvalanche, avalSafe, AVAL_WARN, pugStopsFor, treatsLeft, LEASH, STOPS_PER_CLIMB, MIN_STUCK, FEED_TIME, CALL_TIME, DRINK_TIME, ANCHOR_TIME, PEE_TIME, FETCH_TIME, stepFart, inFart, FART_WARN, FART_TIME, FART_R } from '../js/coop.js';

const level = buildLevel();
const DT = 1 / 60;
const gate = (kind) => level.gates.find((g) => g.kind === kind);
const who = (x, s, extra = {}) => ({ x, s, y: heightAt(level, s), down: 0, ...extra });
const farPug = { x: 0, s: 0 };
const run = (co, people, pug, seconds) => {
  const events = [];
  for (let t = 0; t < seconds; t += DT) events.push(...stepCoop(co, people, pug, DT, level));
  return events;
};

test('porteira: precisa dos dois, cada um em uma placa', () => {
  const g = gate('botoes'), [a, b] = g.plates;
  const co = newCoop(level);
  for (const it of level.items) co.items.add(it.id); // nada de coleta atrapalhando
  assert.deepEqual(stepCoop(co, [who(a.x, a.s), who(0, a.s - 3)], farPug, DT, level), []);
  assert.deepEqual([...co.pressed], [g.id + ':0'], 'a placa pisada acende');
  assert.deepEqual(stepCoop(co, [who(a.x, a.s), who(a.x + 0.3, a.s)], farPug, DT, level), [], 'os dois na mesma placa não vale');
  assert.deepEqual(stepCoop(co, [who(a.x, a.s), who(b.x, b.s)], farPug, DT, level), ['gate']);
  assert.ok(co.open.has(g.id));
  assert.deepEqual(stepCoop(co, [who(a.x, a.s), who(b.x, b.s)], farPug, DT, level), [], 'abre uma vez só');
});

test('em dupla o pug não resolve o desafio no lugar do parceiro', () => {
  const g = gate('botoes'), [a, b] = g.plates;
  const co = newCoop(level);
  stepCoop(co, [who(a.x, a.s), who(0, a.s - 8)], { x: b.x, s: b.s }, DT, level);
  assert.ok(!co.open.has(g.id));
  assert.equal(co.pugJob, null);
  const solo = newCoop(level);
  stepCoop(solo, [who(a.x, a.s)], farPug, DT, level);
  assert.deepEqual(solo.pugJob, b, 'sozinho, o pug é chamado para a outra placa');
  assert.deepEqual(stepCoop(solo, [who(a.x, a.s)], { x: b.x, s: b.s }, DT, level), ['gate']);
});

test('pedra: só rola com os dois empurrando por um tempo', () => {
  const g = gate('pedra');
  const co = newCoop(level);
  assert.deepEqual(run(co, [who(0, g.wall - 0.5), who(1, g.wall - 8)], farPug, 3), []);
  const ev = run(co, [who(-1, g.wall - 0.5), who(1, g.wall - 0.6)], farPug, 0.5);
  assert.deepEqual(ev, [], 'ainda não deu tempo');
  assert.deepEqual(run(co, [who(-1, g.wall - 0.5), who(1, g.wall - 0.6)], farPug, 1), ['boulder']);
});

test('ponte: baixada só enquanto alguém pisa numa placa', () => {
  const g = gate('ponte');
  const co = newCoop(level);
  stepCoop(co, [who(g.plates[0].x, g.plates[0].s), who(0, g.gap[0] - 0.5)], farPug, DT, level);
  assert.ok(co.held.has(g.id));
  stepCoop(co, [who(0, g.plates[0].s - 3), who(0, g.gap[0] - 0.5)], farPug, DT, level);
  assert.ok(!co.held.has(g.id), 'saiu da placa, a ponte levanta');
  stepCoop(co, [who(0, g.gap[1] + 3), who(g.plates[1].x, g.plates[1].s)], farPug, DT, level);
  assert.ok(co.held.has(g.id), 'a placa do outro lado também segura');
  assert.ok(!co.open.has(g.id), 'ponte nunca fica aberta de vez');
});

test('degrau: a corda cai quando alguém chega lá em cima', () => {
  const g = gate('degrau');
  const co = newCoop(level);
  const below = who(0, g.wall - 1);
  assert.deepEqual(stepCoop(co, [below, who(g.spot.x, g.spot.s, { y: heightAt(level, g.wall - 1) })], farPug, DT, level), [], 'ainda no ar, embaixo');
  assert.deepEqual(stepCoop(co, [below, who(g.spot.x, g.spot.s)], farPug, DT, level), ['rope']);
});

test('rapel: lá em cima, o Filhinho prende a âncora um tempinho antes da corda descer', () => {
  const g = level.gates.find((x) => x.rapel);
  const co = newCoop(level);
  const below = who(0, g.wall - 1), top = who(g.spot.x, g.spot.s);
  const ev = [];
  for (let t = 0; t < ANCHOR_TIME - 0.2; t += DT) ev.push(...stepCoop(co, [below, top], farPug, DT, level));
  assert.deepEqual(ev, [], 'ainda martelando');
  assert.ok(!co.open.has(g.id));
  stepCoop(co, [below, who(0, g.wall - 1)], farPug, DT, level);
  assert.equal(co.anchor[g.id], 0, 'saiu de perto: começa de novo');
  for (let t = 0; t < ANCHOR_TIME + 0.1; t += DT) ev.push(...stepCoop(co, [below, top], farPug, DT, level));
  assert.deepEqual(ev, ['anchor']);
  assert.ok(co.open.has(g.id));
});

test('pug fujão: só volta quando todos vão buscá-lo', () => {
  const g = gate('pug');
  const co = newCoop(level);
  for (const it of level.items) co.items.add(it.id); // sem coleta no caminho deste teste
  for (const sp of level.peeSpots) co.peed.add(sp.id); // nem xixi
  const pug = { x: 0, s: g.s0 - 6 };
  assert.deepEqual(stepCoop(co, [who(0, g.s0 - 2), who(0, g.s0 - 8)], pug, DT, level), ['pugaway']);
  const [first, far, last] = g.spots;
  assert.ok(far.s - first.s < 6 && last.s - far.s < 6, 'não foge longe demais');
  assert.deepEqual(co.pugJob, first);
  Object.assign(pug, first);
  assert.deepEqual(stepCoop(co, [who(first.x, first.s - 1), who(0, g.s0 - 8)], pug, DT, level), [], 'só um chegou: ele espera');
  assert.deepEqual(stepCoop(co, [who(first.x, first.s - 1), who(first.x - 1, first.s)], pug, DT, level), ['pughop'], 'os dois chegaram: foge de novo');
  assert.deepEqual(co.pugJob, far);
  assert.deepEqual(stepCoop(co, [who(first.x, first.s - 1), who(0, g.s0 - 8)], pug, DT, level), [], 'ainda correndo');
  Object.assign(pug, far);
  assert.deepEqual(stepCoop(co, [who(far.x, far.s - 1), who(far.x + 1, far.s)], pug, DT, level), ['pughop']);
  Object.assign(pug, last);
  assert.deepEqual(stepCoop(co, [who(last.x, last.s - 1), who(0, g.s0 - 8)], pug, DT, level), [], 'no último, só um não basta');
  const called = [];
  for (let i = 0; i < (CALL_TIME + 0.1) / DT; i++) called.push(...stepCoop(co, [who(last.x, last.s - 1), who(last.x - 1, last.s)], pug, DT, level));
  assert.deepEqual(called.filter((e) => e.startsWith('pug')), ['pugback'], 'na última vez, chamam com a mão até ele vir');
  assert.ok(co.open.has(g.id) && co.pugAway === null);
  // o outro tablet, atrasado, acompanha quando vê o pug num esconderijo adiante
  const late = newCoop(level);
  for (const it of level.items) late.items.add(it.id);
  for (const sp of level.peeSpots) late.peed.add(sp.id);
  const pug2 = { ...far };
  assert.deepEqual(stepCoop(late, [who(0, g.s0 - 2), who(0, g.s0 - 2)], pug2, DT, level), ['pugaway', 'pughop']);
  assert.deepEqual(late.pugJob, far);
  assert.deepEqual(stepCoop(co, [who(0, g.s0 - 2), who(0, g.s0 - 2)], pug, DT, level), [], 'não foge de novo');
});

test('coleta: qualquer um pega; quem está caído não pega', () => {
  const it = level.items[0];
  const co = newCoop(level);
  assert.deepEqual(stepCoop(co, [who(it.x, it.s, { down: 3 }), who(0, 0)], farPug, DT, level), []);
  assert.deepEqual(stepCoop(co, [who(0, 0), who(it.x, it.s)], farPug, DT, level), ['item']);
  assert.deepEqual(stepCoop(co, [who(it.x, it.s), who(it.x, it.s)], farPug, DT, level), []);
  const h = campHarvest(co, level, 0);
  assert.equal(h.lenha + h.fruta + h.espeto, 1);
  assert.ok(h.total >= 2);
  assert.deepEqual(campHarvest(co, level, 99), { lenha: 0, fruta: 0, espeto: 0, total: 0 });
});

test('quem caiu chama o pug, antes de qualquer outra tarefa', () => {
  const co = newCoop(level);
  stepCoop(co, [who(1, 30, { down: 5 }), who(0, 10)], farPug, DT, level);
  assert.ok(Math.abs(co.pugJob.s - 30) < 0.3 && Math.abs(co.pugJob.x - 1) > 0.8 && Math.abs(co.pugJob.x - 1) < 1.2, 'do lado de quem caiu, sem ficar em cima');
});

test('começar de um acampamento já conta o que ficou para trás', () => {
  const camp = level.camps[1].s;
  const co = newCoop(level, camp);
  for (const g of level.gates) assert.equal(co.open.has(g.id), g.s1 < camp);
  for (const it of level.items) assert.equal(co.items.has(it.id), it.s < camp);
});

test('juntar com o outro tablet aceita só ids válidos e só acrescenta', () => {
  const co = newCoop(level);
  const bridge = gate('ponte').id, door = gate('botoes').id;
  mergeCoop(co, level, [door, bridge, -1, 999, 1.5, 'x', null], [0, 2, 99999, NaN, '1']);
  assert.deepEqual([...co.open], [door]);
  assert.deepEqual([...co.items], [0, 2]);
  mergeCoop(co, level, undefined, null);
  mergeCoop(co, level, [], []);
  assert.deepEqual([...co.open], [door]);
});

test('entradas estranhas não quebram', () => {
  const co = newCoop(level);
  assert.deepEqual(stepCoop(co, [], farPug, DT, level), []);
  assert.deepEqual(stepCoop(co, [null, { x: NaN, s: NaN }], null, DT, level), []);
  assert.deepEqual(stepCoop(co, [who(0, 5)], null, DT, level), []);
});

test('marshmallow: quem come (e o parceiro) corre mais rápido por um tempo', () => {
  const m = level.items.filter((i) => i.kind === 'marsh');
  assert.ok(m.length >= 12, `poucos marshmallows: ${m.length}`);
  for (const st of level.stages) assert.ok(m.some((i) => i.s > st.start && i.s < st.end), 'toda etapa tem marshmallow');
  const co = newCoop(level);
  assert.deepEqual(stepCoop(co, [who(m[0].x, m[0].s), who(0, 0)], farPug, DT, level), ['marsh']);
  assert.ok(co.fast > 5);
  for (let i = 0; i < 7 / DT; i++) stepCoop(co, [who(0, 0), who(0, 0)], farPug, DT, level);
  assert.equal(co.fast, 0);
  assert.equal(campHarvest(co, level, 0).lenha + campHarvest(co, level, 0).fruta, 0, 'não conta no jantar');
  const other = newCoop(level);
  mergeCoop(other, level, [], [m[0].id]);
  assert.ok(other.fast > 5, 'o parceiro também ganha');
});

test('avalanche: só na neve, com aviso; juntos aguentam', () => {
  const snow = level.stages.find((st) => st.biome === 'neve');
  const run = (s, host, secs = 60) => {
    const co = newCoop(level, level.length); // tudo aberto: nenhum desafio segura o sorteio
    const got = [];
    for (let i = 0; i < secs / DT; i++) got.push(...stepAvalanche(co, who(0, s), DT, level, () => 0.5, host));
    return got;
  };
  assert.deepEqual(run(30, true), [], 'na grama não tem');
  assert.deepEqual(run(snow.start + 40, false), [], 'o convidado não sorteia');
  assert.deepEqual(run(level.camps[2].s + 5, true), [], 'perto do acampamento não começa');
  const got = run(snow.start + 40, true);
  assert.deepEqual(got.slice(0, 2), ['avalanche', 'avalhit']);
  const co = newCoop(level);
  co.aval = AVAL_WARN;
  let hitAt = -1;
  for (let i = 0; co.aval !== null; i++) if (stepAvalanche(co, who(0, 0), DT, level, Math.random, false).includes('avalhit')) hitAt = i * DT;
  assert.ok(Math.abs(hitAt - AVAL_WARN) < 0.1, 'o convidado também conta o aviso');
  assert.ok(avalSafe(who(0, 10), who(1, 11)));
  assert.ok(!avalSafe(who(0, 10), who(0, 14)));
  assert.ok(!avalSafe(who(0, 10), null));
  // sozinho: o pug vem ficar junto durante o aviso
  const solo = newCoop(level, level.length);
  solo.aval = 3;
  stepCoop(solo, [who(1, snow.start + 40)], farPug, DT, level);
  assert.deepEqual(solo.pugJob, { x: 1, s: snow.start + 40 });
});

test('pug empacado: duas paradas sorteadas por subida; só anda com espetinho', () => {
  assert.ok(level.pugStops.length >= 6);
  const picks = pugStopsFor(level, 123);
  assert.equal(picks.length, STOPS_PER_CLIMB);
  assert.ok(STOPS_PER_CLIMB >= 4, 'acontece várias vezes');
  assert.deepEqual(pugStopsFor(level, 123), picks, 'mesma semente, mesmas paradas nos dois tablets');
  const seen = new Set();
  for (let seed = 0; seed < 40; seed++) pugStopsFor(level, seed).forEach((id) => seen.add(id));
  assert.equal(seen.size, level.pugStops.length, 'todas as paradas podem ser sorteadas');
  for (const stop of level.pugStops) {
    assert.ok(level.items.some((i) => i.kind === 'espeto' && i.s > stop.s && i.s < stop.s + LEASH - 1), 'tem espetinho ao alcance');
    assert.ok(!level.gates.some((g) => stop.s > g.s0 - 6 && stop.s < g.s1 + 3), 'longe dos desafios');
  }
  const stop = level.pugStops[picks[0]], st = level.stages.find((x) => stop.s >= x.start && stop.s < x.end);
  const co = newCoop(level, stop.s - 1); // começa logo antes: nada coletado nesta etapa a partir daqui
  for (const it of level.items) if (it.kind !== 'espeto') co.items.add(it.id);
  for (const it of level.items) if (it.kind === 'espeto' && it.s >= st.start) co.items.delete(it.id);
  co.stopSeed = 123;
  const pug = { x: stop.x, s: stop.s };
  assert.deepEqual(stepCoop(co, [who(0, stop.s + 0.5), who(0, stop.s - 3)], pug, DT, level), ['pugstop']);
  assert.equal(co.stuck, stop.id);
  assert.deepEqual(co.pugJob, { x: stop.x, s: stop.s });
  assert.deepEqual(stepCoop(co, [who(stop.x, stop.s + 0.5), who(0, stop.s - 3)], pug, DT, level), [], 'sem espetinho ele não sai');
  const treat = level.items.find((i) => i.kind === 'espeto' && i.s > stop.s);
  co.items.add(treat.id);
  assert.equal(treatsLeft(co, level, st), 1);
  const run = (people, secs) => { const ev = []; for (let i = 0; i < secs / DT; i++) ev.push(...stepCoop(co, people, pug, DT, level)); return ev.filter((e) => e.startsWith('pug')); };
  assert.deepEqual(run([who(0, stop.s + 6), who(0, stop.s - 6)], 1), [], 'precisa chegar perto dele');
  const before = treatsLeft(co, level, st);
  assert.deepEqual(run([who(stop.x, stop.s + 0.5), who(0, stop.s - 3)], 1.5), [], 'logo no começo ele está bravo demais');
  assert.ok(co.stuckT < MIN_STUCK);
  assert.deepEqual(run([who(stop.x, stop.s + 0.5), who(0, stop.s - 3)], MIN_STUCK + FEED_TIME), ['pugfed'], 'oferecendo um tempinho, ele aceita');
  assert.equal(co.stuck, null);
  assert.equal(treatsLeft(co, level, st), before - 1, 'o espetinho foi para o pug');
  assert.deepEqual(stepCoop(co, [who(0, stop.s + 0.5), who(0, stop.s + 0.5)], pug, DT, level).filter((e) => e === 'pugstop'), [], 'não empaca de novo no mesmo lugar');
  // o outro tablet fica sabendo
  const other = newCoop(level);
  other.stuck = stop.id;
  mergeCoop(other, level, [], [], [stop.id]);
  stepCoop(other, [who(0, 0), who(0, 0)], farPug, DT, level);
  assert.equal(other.stuck, null);
});

test('ventania: só na neve, sorteada no lugar de algumas avalanches', () => {
  const snow = level.stages.find((st) => st.biome === 'neve');
  const co = newCoop(level, level.length);
  const got = [];
  for (let i = 0; i < 60 / DT; i++) got.push(...stepAvalanche(co, who(0, snow.start + 40), DT, level, () => 0.1, true));
  assert.deepEqual(got.slice(0, 2), ['wind', 'windhit']);
  assert.ok(!got.includes('avalanche'));
  const grass = newCoop(level, level.length);
  for (let i = 0; i < 60 / DT; i++) assert.deepEqual(stepAvalanche(grass, who(0, 30), DT, level, () => 0.1, true), []);
  // o convidado conta o aviso que recebeu
  const guest = newCoop(level);
  guest.wind = 2;
  const ev = [];
  for (let i = 0; guest.wind !== null; i++) ev.push(...stepAvalanche(guest, who(0, 0), DT, level, Math.random, false));
  assert.deepEqual(ev, ['windhit']);
});

test('Ezio fujão: estar pertinho dele vale, mesmo se ele não chegou bem no arbusto', () => {
  const g = level.gates.find((x) => x.kind === 'pug');
  const co = newCoop(level);
  for (const it of level.items) co.items.add(it.id);
  for (const st of level.pugStops) co.fed.add(st.id);
  const pug = { x: 0, s: g.s0 - 6 };
  stepCoop(co, [who(0, g.s0 - 2), who(0, g.s0 - 2)], pug, DT, level);
  // ele ficou enroscado longe do esconderijo: os dois chegam juntinho dele
  Object.assign(pug, { x: -2.8, s: g.s0 + 0.5 });
  const ev = [];
  for (let i = 0; i < 5 / DT; i++) ev.push(...stepCoop(co, [who(-2.5, g.s0), who(-2, g.s0 + 1)], pug, DT, level));
  assert.ok(ev.includes('pughop'), 'não fica preso para sempre');
});

test('pocinhos: dois na neve, os dois bebem juntos', () => {
  const snow = level.stages.find((st) => st.biome === 'neve');
  assert.equal(level.wells.length, 2);
  for (const w of level.wells) assert.ok(w.s > snow.start + 10 && w.s < snow.end - 10);
  const co = newCoop(level);
  const [w] = level.wells;
  const run = (people, secs) => { const ev = []; for (let i = 0; i < secs / DT; i++) ev.push(...stepCoop(co, people, farPug, DT, level)); return ev.filter((e) => e === 'drink'); };
  assert.deepEqual(run([who(w.x, w.s), who(0, w.s - 20)], 3), [], 'um só não basta');
  assert.deepEqual(run([who(w.x, w.s), who(w.x - 1, w.s)], DRINK_TIME + 0.1), ['drink']);
  assert.ok(co.drunk.has(w.id));
  const other = newCoop(level);
  mergeCoop(other, level, [], [], [], [w.id, 99]);
  assert.deepEqual([...other.drunk], [w.id]);
});

test('xixi na árvore: o Ezio vai até a árvore, empaca, e alguém precisa ir buscar', () => {
  const sp = level.peeSpots[0];
  const co = newCoop(level);
  for (const it of level.items) co.items.add(it.id);
  const pug = { x: sp.x, s: sp.s };
  assert.deepEqual(stepCoop(co, [who(0, sp.s + 1)], pug, DT, level), ['pee']);
  assert.deepEqual(co.pugJob, { x: sp.x, s: sp.s });
  const ev = [];
  for (let t = 0; t < PEE_TIME + 1; t += DT) ev.push(...stepCoop(co, [who(0, sp.s + 6)], pug, DT, level));
  assert.deepEqual(ev, [], 'longe: ele fica lá');
  for (let t = 0; t < FETCH_TIME + 0.1; t += DT) ev.push(...stepCoop(co, [who(sp.x * 0.8, sp.s + 0.5)], pug, DT, level));
  assert.deepEqual(ev, ['peeback']);
  assert.ok(co.peed.has(sp.id) && co.pee === null);
  const other = newCoop(level);
  mergeCoop(other, level, [], [], [], [], [sp.id, 99]);
  assert.deepEqual([...other.peed], [sp.id]);
});

test('pum do Ezio: aviso, fumaça verde por um tempo, e quem fica perto quase não anda', () => {
  const co = newCoop(level);
  const s = level.camps[0].s + 30;
  const pug = { x: 0, s };
  const me = who(0.5, s + 1);
  let ev = [];
  for (let t = 0; t < 60 && !ev.length; t += DT) ev = stepFart(co, [me], pug, DT, level, () => 0, true);
  assert.deepEqual(ev, ['fartwarn']);
  assert.ok(!inFart(co, me), 'no aviso ainda dá para sair');
  ev = [];
  for (let t = 0; t < FART_WARN + 0.1; t += DT) ev.push(...stepFart(co, [me], pug, DT, level, () => 0, true));
  assert.deepEqual(ev, ['fart']);
  assert.ok(inFart(co, me));
  assert.ok(!inFart(co, who(0, s + FART_R + 1)), 'longe da nuvem está livre');
  for (let t = 0; t < FART_TIME + 0.1; t += DT) ev.push(...stepFart(co, [me], pug, DT, level, () => 0, true));
  assert.ok(ev.includes('fartend') && co.fart === null && !inFart(co, me));
  const guest = newCoop(level);
  assert.deepEqual(stepFart(guest, [me], pug, 100, level, () => 0, false), [], 'quem não é o dono da sala não sorteia');
});
