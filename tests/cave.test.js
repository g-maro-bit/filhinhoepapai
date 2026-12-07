import test from 'node:test';
import assert from 'node:assert/strict';
import { newCaveState, stepCave, flicker, caveCenter, CAVE_LEN, CAVE_HALF, ZOMBIE_HOMES, CHECKPOINTS, SHAFTS, DRIPS } from '../js/cave.js';
import { buildLevel } from '../js/level.js';
import { newPlayer, stepPlayer } from '../js/physics.js';

const DT = 1 / 60;
const level = buildLevel();

test('depois do 1º acampamento, árvores caídas fecham a trilha e a caverna sai logo depois delas', () => {
  const { s, fallenS, exitS } = level.cave;
  assert.ok(s > level.camps[0].s + 8 && s < level.camps[1].s - 20, `caverna em ${s}`);
  assert.ok(fallenS > s && exitS > fallenS + 15 && exitS < fallenS + 60, `árvores em ${fallenS}, saída em ${exitS}`);
  assert.ok(!level.items.some((it) => it.s > fallenS - 1 && it.s < exitS), 'nada para pegar atrás das árvores');
  assert.ok(!level.pugStops.some((st) => st.s > fallenS - 1 && st.s < exitS));
  assert.deepEqual(level.items.map((i) => i.id), level.items.map((_, i) => i));
  assert.deepEqual(level.pugStops.map((i) => i.id), level.pugStops.map((_, i) => i));
  const wood = level.items.filter((i) => i.kind === 'lenha' && i.s > level.stages[1].start && i.s < level.stages[1].end);
  assert.ok(wood.length >= 3, 'ainda dá lenha para o 2º acampamento');
  assert.ok(level.cave.x < 0, 'à esquerda');
  assert.ok(!level.gates.some((g) => level.cave.s > g.s0 - 3 && level.cave.s < g.s1 + 3));
  assert.ok(!level.streams.some((st) => level.cave.s > st.s0 - 2 && level.cave.s < st.s1 + 2));
});

test('túnel cheio de curvas, 4 zumbis, luzes no teto, água e sangue pingando', () => {
  const xs = Array.from({ length: 50 }, (_, i) => caveCenter((i / 49) * CAVE_LEN));
  assert.ok(Math.max(...xs) - Math.min(...xs) > 8, 'faz curvas');
  assert.equal(ZOMBIE_HOMES.length, 4);
  assert.ok(SHAFTS.length >= 4);
  assert.ok(DRIPS.some((d) => d.blood) && DRIPS.some((d) => !d.blood));
  for (const z of ZOMBIE_HOMES) assert.ok(CHECKPOINTS.some((c) => c < z.s - 4), 'tem ponto de volta antes de cada zumbi');
});

test('a luz falha: às vezes fraca, às vezes forte, às vezes apaga', () => {
  const ks = Array.from({ length: 4000 }, (_, i) => flicker(i * 0.013, 2));
  assert.ok(ks.some((k) => k < 0.15), 'apaga');
  assert.ok(ks.some((k) => k > 1.2), 'clarão');
  assert.ok(ks.some((k) => k > 0.5 && k < 1), 'normal');
});

test('andando reto pelo meio, um zumbi pega e volta para o ponto seguro', () => {
  const st = newCaveState();
  const ev = [];
  for (let t = 0; t < 30 && !ev.includes('caught'); t += DT) ev.push(...stepCave(st, { mx: 0, my: 1 }, DT, t));
  assert.ok(ev.includes('groan'), 'o zumbi percebe');
  assert.ok(ev.includes('caught'));
  assert.ok(CHECKPOINTS.includes(st.s - 1), `voltou para ${st.s}`);
  assert.ok(st.stun > 0);
});

test('desviando dos zumbis dá para atravessar a caverna inteira', () => {
  const st = newCaveState();
  const ev = [];
  let plan = null;
  for (let t = 0; t < 200 && !st.done; t += DT) {
    // robô: quando chega perto de um zumbi, escolhe o lado vazio e passa correndo por ali
    const z = st.zombies.find((q) => q.s > st.s - 1.5 && q.s - st.s < 7);
    if (!z) plan = null;
    else if (!plan || plan.id !== z.id) plan = { id: z.id, side: z.x > 0 ? -1 : 1 };
    const input = { mx: plan ? Math.sign(plan.side * CAVE_HALF - st.x) : 0, my: 1 };
    ev.push(...stepCave(st, input, DT, t));
  }
  assert.ok(st.done, `parou em ${st.s.toFixed(1)}`);
  assert.ok(ev.includes('exit'));
  assert.ok(ev.filter((e) => e === 'caught').length <= 2, `pego ${ev.filter((e) => e === 'caught').length} vezes`);
});

test('as árvores caídas não deixam passar, nem pulando, dos dois lados', () => {
  const { fallenS, exitS } = level.cave;
  const open = { open: new Set(), held: new Set(), helpers: [], boost: false };
  const p = { ...newPlayer(level, 0), s: fallenS - 3, camp: 0 };
  for (let t = 0; t < 4; t += DT) stepPlayer(p, { mx: 0, my: 1, jump: true }, DT, level, t, open);
  assert.ok(p.s < fallenS, `passou: ${p.s}`);
  const q = { ...newPlayer(level, 0), s: fallenS + 2, camp: 0 };
  for (let t = 0; t < 3; t += DT) stepPlayer(q, { mx: 0, my: -1, jump: false }, DT, level, t, open);
  assert.ok(q.s > fallenS, 'do outro lado também não volta');
  assert.ok(exitS > fallenS);
});
