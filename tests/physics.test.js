import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel, heightAt, critterX, campIndexAt, TRAIL_HALF } from '../js/level.js';
import { newPlayer, stepPlayer, SPEED, MAX_DT, KNOCKBACK, DOWN_TIME } from '../js/physics.js';
import { newPug, stepPug } from '../js/pug.js';
import { newCoop, stepCoop } from '../js/coop.js';

const level = buildLevel();
const DT = 1 / 60;
const run = (p, input, seconds, t0 = 0) => {
  const events = [];
  for (let t = 0; t < seconds; t += DT) events.push(...stepPlayer(p, input, DT, level, t0 + t));
  return events;
};
const at = (s) => Object.assign(newPlayer(level), { s, y: heightAt(level, s), camp: campIndexAt(level, s) });
const empty = { ...level, logs: [], streams: [], critters: [] };

test('andar para frente avança na velocidade certa', () => {
  const p = newPlayer(empty);
  for (let t = 0; t < 1; t += DT) stepPlayer(p, { mx: 0, my: 1, jump: false }, DT, empty, t);
  assert.ok(Math.abs(p.s - 2 - SPEED * 0.8) < 0.2, `s=${p.s}`);
});

test('não sai pelos lados da trilha', () => {
  const p = newPlayer(empty);
  for (let t = 0; t < 3; t += DT) stepPlayer(p, { mx: 1, my: 0, jump: false }, DT, empty, t);
  assert.equal(p.x, TRAIL_HALF - 0.3);
});

test('tronco segura quem anda e deixa passar quem pula', () => {
  const log = level.logs[0];
  const walker = at(log.s - 2);
  const events = run(walker, { mx: 0, my: 1, jump: false }, 2);
  assert.ok(walker.s < log.s, `atravessou: ${walker.s}`);
  assert.equal(events.filter((e) => e === 'bump').length, 1);

  const jumper = at(log.s - 1.6);
  run(jumper, { mx: 0, my: 1, jump: false }, 0.1);
  stepPlayer(jumper, { mx: 0, my: 1, jump: true }, DT, level, 0);
  run(jumper, { mx: 0, my: 1, jump: false }, 1);
  assert.ok(jumper.s > log.s + 0.6, `não passou: ${jumper.s}`);
});

test('córrego estreito: andando cai e volta, pulando atravessa', () => {
  const st = level.streams.find((x) => !x.bridge && x.stones.length === 0);
  const walker = at(st.s0 - 1);
  const events = run(walker, { mx: 0, my: 1, jump: false }, 0.6);
  assert.ok(events.includes('splash'));
  assert.ok(walker.s < st.s0);
  assert.ok(walker.stun > 0);

  const jumper = at(st.s0 - 0.4);
  stepPlayer(jumper, { mx: 0, my: 1, jump: true }, DT, level, 0);
  const ev2 = run(jumper, { mx: 0, my: 1, jump: false }, 1);
  assert.ok(!ev2.includes('splash'));
  assert.ok(jumper.s > st.s1);
});

test('pedra e ponte são seguras', () => {
  const stones = level.streams.find((x) => x.stones.length > 0);
  const p = at(stones.stones[0].s);
  p.x = stones.stones[0].x;
  assert.ok(!run(p, { mx: 0, my: 0, jump: false }, 0.5).includes('splash'));

  const bridge = level.streams.find((x) => x.bridge);
  const q = at(bridge.s0 - 0.5);
  q.x = bridge.bridge.x;
  const ev = run(q, { mx: 0, my: 1, jump: false }, 3);
  assert.ok(!ev.includes('splash'));
  assert.ok(q.s > bridge.s1);

  const off = at(bridge.s0 - 0.5);
  off.x = bridge.bridge.x + (bridge.bridge.x > 0 ? -1.5 : 1.5);
  assert.ok(run(off, { mx: 0, my: 1, jump: false }, 1).includes('splash'));
});

test('encostar num bicho empurra para trás sem game over', () => {
  const c = level.critters[0];
  const p = at(c.s - 0.3);
  p.x = critterX(c, 0);
  const events = stepPlayer(p, { mx: 0, my: 0, jump: false }, DT, level, 0);
  assert.deepEqual(events, ['hit']);
  assert.ok(Math.abs(p.s - (c.s - 0.3 - KNOCKBACK)) < 1, `s=${p.s}`);
  assert.ok(p.stun > 0);
});

test('um quadro enorme não atravessa obstáculo', () => {
  const log = level.logs[0];
  const p = at(log.s - 0.7);
  stepPlayer(p, { mx: 0, my: 1, jump: false }, 5, level, 0);
  assert.ok(p.s <= log.s - 0.6 + 1e-9);
  const q = newPlayer(empty);
  stepPlayer(q, { mx: 0, my: 1, jump: false }, 5, empty, 0);
  assert.ok(q.s - 2 <= SPEED * MAX_DT + 1e-9);
});

test('entradas estranhas não quebram', () => {
  const p = newPlayer(level);
  stepPlayer(p, { mx: NaN, my: Infinity, jump: 1 }, NaN, level, 0);
  assert.ok(Number.isFinite(p.s) && Number.isFinite(p.x) && Number.isFinite(p.y));
});

test('chegar ao acampamento gera evento uma vez; nascer nele já conta', () => {
  const p = at(level.camps[0].s - 2);
  const events = run(p, { mx: 0, my: 1, jump: false }, 1);
  assert.equal(events.filter((e) => e === 'camp').length, 1);
  const q = newPlayer(level, 1);
  assert.equal(q.s, level.camps[1].s);
  assert.deepEqual(run(q, { mx: 0, my: 0, jump: false }, 0.2), []);
});

// O robô joga sozinho: o pug faz o papel do parceiro em todos os desafios de dupla.
function botRun(seconds = 900) {
  const p = newPlayer(level);
  const pug = newPug(level);
  const co = newCoop(level);
  for (const st of level.pugStops) co.fed.add(st.id); // aqui o pug não empaca: isso tem teste próprio
  const events = [];
  let t = 0;
  for (; t < seconds && !events.includes('summit'); t += DT) {
    const input = { mx: 0, my: 1, jump: false };
    const steer = (x) => { const dx = x - p.x; input.mx = Math.abs(dx) > 0.1 ? Math.sign(dx) : 0; return Math.abs(dx); };
    const ahead = (d) => d > 0 && d < 1.3;
    if (level.logs.some((l) => ahead(l.s - 0.6 - p.s))) input.jump = true;
    if (level.critters.some((c) => ahead(c.s - p.s - 0.3))) input.jump = true;
    for (const st of level.streams) {
      const d = st.s0 - p.s;
      if (st.bridge && d < 3 && p.s < st.s1) {
        if (steer(st.bridge.x) > 0.3 && d > 0 && d < 1) input.my = 0;
      } else if (st.stones.length && d < 3 && p.s < st.s1) {
        const target = st.stones.find((s) => s.s > p.s - 0.2) || st.stones.at(-1);
        if (steer(target.x) > 0.4) input.my = d > 0 && d < 1 ? 0 : 0.25;
      } else if (!st.bridge && !st.stones.length && d > 0 && d < 0.5) input.jump = true;
    }
    for (const g of level.gates) {
      if (co.open.has(g.id) || p.s < g.s0 - 2 || p.s > g.s1) continue;
      if (g.kind === 'botoes') {
        // pisa numa placa e espera o pug pisar na outra
        const pl = g.plates[0];
        const off = steer(pl.x);
        input.my = p.s < pl.s - 0.2 ? (off > 0.5 ? 0.3 : 1) : 0;
      } else if (g.kind === 'pug' && co.pugAway === g.id) {
        const spot = g.spots[co.pugHop];
        const off = steer(spot.x * 0.6);
        input.my = Math.abs(p.s - spot.s) < 0.3 ? 0 : (p.s < spot.s ? 1 : -1) * (off > 0.5 ? 0.3 : 1);
      }
    }
    if (co.pee !== null) {
      // o Ezio empacou na árvore do xixi: vai lá buscar
      const sp = level.peeSpots[co.pee];
      const off = steer(sp.x * 0.8);
      input.my = Math.abs(p.s - sp.s) < 0.4 ? 0 : (p.s < sp.s ? 1 : -1) * (off > 0.5 ? 0.3 : 1);
      input.jump = false;
    }
    if (level.cave && p.s > level.cave.fallenS - 1.5 && p.s < level.cave.fallenS) {
      // árvores caídas: o robô "atravessa a caverna" e sai do outro lado
      Object.assign(p, { s: level.cave.exitS + 1.5, x: -1, y: heightAt(level, level.cave.exitS + 1.5), vy: 0, onGround: true, wet: 0 });
      Object.assign(pug, { s: level.cave.exitS + 2.5, x: -0.5 });
      events.push('cave');
    }
    const coop = { open: co.open, held: co.held, helpers: [pug], boost: false };
    events.push(...stepPlayer(p, input, DT, level, t, coop));
    events.push(...stepCoop(co, [p], pug, DT, level));
    stepPug(pug, [p], DT, level, co.pugJob);
  }
  return { p, co, events, t };
}

test('a trilha inteira é vencível sozinho, com o pug ajudando nos desafios de dupla', () => {
  const { p, co, events, t } = botRun();
  assert.ok(events.includes('summit'), `parou em s=${p.s.toFixed(1)} após ${t.toFixed(0)}s`);
  assert.ok(events.includes('cave'), 'as árvores caídas obrigam a passar pela caverna');
  assert.equal(events.filter((e) => e === 'camp').length, 3);
  assert.equal(events.filter((e) => e === 'splash' || e === 'hit').length, 0, 'o robô não deveria errar');
  for (const [ev, kind] of [['gate', 'botoes'], ['boulder', 'pedra'], ['pugback', 'pug']]) {
    assert.equal(events.filter((e) => e === ev).length, level.gates.filter((g) => g.kind === kind).length, ev);
  }
  assert.equal(events.filter((e) => e === 'rope').length, level.gates.filter((g) => g.kind === 'degrau' && !g.rapel).length, 'rope');
  assert.equal(events.filter((e) => e === 'anchor').length, level.gates.filter((g) => g.rapel).length, 'anchor');
  assert.ok(events.filter((e) => e === 'climb').length >= 6, 'sobe pelos degraus e pelo paredão com a corda');
  assert.ok(co.items.size > 0);
});

test('sem ajuda, os desafios de dupla seguram a passagem', () => {
  for (const g of level.gates) {
    const p = at(g.s0 - 1);
    const stop = g.kind === 'ponte' ? g.gap[0] : g.wall;
    for (let t = 0; t < 6; t += DT) {
      const near = g.kind === 'degrau' && p.s > g.wall - 2;
      stepPlayer(p, { mx: 0, my: 1, jump: near }, DT, level, t);
    }
    assert.ok(p.s < stop, `${g.kind} deixou passar: ${p.s} x ${stop}`);
    assert.ok(p.s > stop - 1.5, `${g.kind} parou longe demais`);
  }
});

test('quem cai fica esperando ajuda; o parceiro perto levanta', () => {
  const st = level.streams.find((x) => !x.bridge && x.stones.length === 0);
  const p = at(st.s0 - 1);
  const ev = run(p, { mx: 0, my: 1, jump: false }, 0.6);
  assert.ok(ev.includes('splash') && p.down > 0);
  const s = p.s;
  run(p, { mx: 0, my: 1, jump: true }, 2);
  assert.equal(p.s, s, 'caído não anda');
  const far = { open: new Set(), held: new Set(), helpers: [{ x: 0, s: s - 10 }], boost: false };
  assert.deepEqual(stepPlayer(p, { mx: 0, my: 0, jump: false }, DT, level, 0, far), []);
  const close = { ...far, helpers: [null, { x: 0.5, s: s - 1 }] };
  assert.deepEqual(stepPlayer(p, { mx: 0, my: 0, jump: false }, DT, level, 0, close), ['rescued']);
  assert.equal(p.down, 0);
});

test('sem ninguém para ajudar, levanta sozinho depois de um tempo', () => {
  const c = level.critters[0];
  const p = at(c.s - 0.3);
  p.x = critterX(c, 0);
  stepPlayer(p, { mx: 0, my: 0, jump: false }, DT, level, 0);
  assert.ok(p.down > 0);
  const p0 = p.s;
  let events = [];
  for (let t = 0; t < DOWN_TIME + 1; t += DT) events.push(...stepPlayer(p, { mx: 0, my: 0, jump: false }, DT, level, 100));
  assert.equal(events.filter((e) => e === 'rescued').length, 1);
  assert.equal(events.filter((e) => e === 'hit').length, 0, 'caído não leva outra pancada');
  assert.equal(p.s, p0);
});

test('escadinha do Papai: o Filhinho pula mais alto e sobe o degrau', () => {
  const g = level.gates.find((x) => x.kind === 'degrau');
  const boost = { open: new Set(), held: new Set(), helpers: [], boost: true };
  const p = at(g.wall - 1.2);
  assert.deepEqual(stepPlayer(p, { mx: 0, my: 1, jump: true }, DT, level, 0, boost), ['boost']);
  for (let t = 0; t < 1.5; t += DT) stepPlayer(p, { mx: 0, my: 1, jump: false }, DT, level, t, boost);
  assert.ok(p.s > g.wall && p.onGround, `não subiu: ${p.s}`);
  assert.ok(Math.abs(p.y - heightAt(level, p.s)) < 0.01);
});

test('com a corda, quem ficou embaixo sobe encostando no degrau', () => {
  const g = level.gates.find((x) => x.kind === 'degrau');
  const rope = { open: new Set([g.id]), held: new Set(), helpers: [], boost: false };
  const p = at(g.wall - 1);
  const events = [];
  for (let t = 0; t < 3; t += DT) events.push(...stepPlayer(p, { mx: 0, my: 1, jump: false }, DT, level, t, rope));
  assert.ok(events.includes('climb'));
  assert.ok(p.s > g.wall + 1 && p.onGround, `não subiu: s=${p.s}`);
});

test('ponte levadiça: só passa enquanto alguém segura, dos dois lados', () => {
  const g = level.gates.find((x) => x.kind === 'ponte');
  const held = { open: new Set(), held: new Set([g.id]), helpers: [], boost: false };
  const p = at(g.gap[0] - 1);
  for (let t = 0; t < 3; t += DT) stepPlayer(p, { mx: 0, my: 1, jump: false }, DT, level, t, held);
  assert.ok(p.s > g.gap[1], 'atravessa com a ponte baixada');
  const back = at(g.gap[1] + 1);
  for (let t = 0; t < 2; t += DT) stepPlayer(back, { mx: 0, my: -1, jump: false }, DT, level, t);
  assert.ok(back.s >= g.gap[1], 'levantada, não volta por ela');
  const mid = at((g.gap[0] + g.gap[1]) / 2);
  for (let t = 0; t < 2; t += DT) stepPlayer(mid, { mx: 0, my: 1, jump: false }, DT, level, t);
  assert.ok(mid.s > g.gap[1], 'quem já está em cima termina de atravessar');
});

test('acampamento obrigatório: o limite segura o jogador', () => {
  const level = buildLevel();
  const p = newPlayer(level, 0);
  const limit = level.camps[0].s + 4;
  for (let i = 0; i < 200; i++) stepPlayer(p, { mx: 0, my: 1, jump: false }, 0.05, level, i * 0.05, { open: new Set(), held: new Set(), helpers: [], boost: false, limit });
  assert.ok(p.s <= limit);
  assert.ok(p.s > limit - 0.5);
});

test('super corrida: anda mais rápido com o marshmallow', () => {
  const level = buildLevel();
  const a = newPlayer(level), b = newPlayer(level);
  stepPlayer(a, { mx: 0, my: 1, jump: false }, 0.05, level, 0);
  stepPlayer(b, { mx: 0, my: 1, jump: false }, 0.05, level, 0, { open: new Set(), held: new Set(), helpers: [], boost: false, speed: 1.5 });
  assert.ok(b.s - 2 > (a.s - 2) * 1.4);
});

test('pular sem parar dentro do córrego não salva: cai na água', () => {
  const level = buildLevel();
  const st = level.streams.find((x) => !x.bridge && x.s1 - x.s0 > 2.5 && x.stones.length);
  const p = newPlayer(level);
  const s = (st.s0 + st.s1) / 2;
  const free = [-2.8, 2.8].find((x) => !st.stones.some((k) => Math.hypot(k.x - x, k.s - s) < k.r + 0.3));
  Object.assign(p, { s, x: free, y: heightAt(level, s), onGround: false, vy: 0 });
  const events = [];
  for (let t = 0; t < 4 && !events.includes('splash'); t += 0.016) events.push(...stepPlayer(p, { mx: 0, my: 0, jump: true }, 0.016, level, t));
  assert.ok(events.includes('splash'), 'quem fica pulando na água cai');
});
