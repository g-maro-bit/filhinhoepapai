import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel, heightAt, critterX, campIndexAt, centerX, centerSlope, JUMP_REACH, TRAIL_HALF, LEDGE_H, BOOST_V } from '../js/level.js';

const level = buildLevel();
const extents = (lv) => [
  ...lv.logs.map((l) => [l.s - 0.6, l.s + 0.6]),
  ...lv.streams.map((s) => [s.s0, s.s1]),
  ...lv.critters.map((c) => [c.s, c.s]),
  // o paredão (degraus seguidos) conta como um obstáculo só
  ...lv.gates.filter((g) => !g.step).map((g) => [g.s0, g.tower === undefined ? g.s1 : Math.max(...lv.gates.filter((x) => x.tower === g.tower).map((x) => x.s1))]),
].sort((a, b) => a[0] - b[0]);

test('a trilha é sempre a mesma', () => {
  assert.deepEqual(buildLevel(), level);
});

test('quatro etapas longas com acampamento no fim de cada uma', () => {
  assert.deepEqual(level.stages.map((s) => s.end - s.start), [170, 210, 220, 260]);
  assert.deepEqual(level.stages.map((s) => s.biome), ['grama', 'floresta', 'pedra', 'neve']);
  assert.deepEqual(level.camps.map((c) => c.s), [170, 380, 600, 860]);
  assert.equal(level.length, 860);
  assert.equal(level.summit, 860);
});

test('nada fica perto do início nem dos acampamentos', () => {
  for (const [a, b] of extents(level)) {
    assert.ok(a >= 6, `obstáculo em ${a} perto demais do início`);
    for (const c of level.camps) assert.ok(b <= c.s - 6 || a >= c.s + 6, `obstáculo ${a}-${b} perto do acampamento ${c.s}`);
  }
});

test('obstáculos têm pelo menos 5 de distância entre si', () => {
  const e = extents(level);
  for (let i = 1; i < e.length; i++) assert.ok(e[i][0] - e[i - 1][1] >= 5, `${e[i - 1]} e ${e[i]}`);
});

test('todo córrego dá para atravessar', () => {
  assert.ok(level.streams.length > 5);
  for (const st of level.streams) {
    const width = st.s1 - st.s0;
    if (st.bridge) {
      assert.ok(Math.abs(st.bridge.x) + st.bridge.half <= TRAIL_HALF - 0.3);
    } else if (st.stones.length === 0) {
      assert.ok(width <= JUMP_REACH - 1.4, `córrego estreito com ${width}`);
    } else {
      const first = st.stones[0], last = st.stones.at(-1);
      assert.ok(first.s - st.s0 <= first.r && st.s1 - last.s <= last.r, 'margem longe da pedra');
      for (let i = 1; i < st.stones.length; i++) {
        const a = st.stones[i - 1], b = st.stones[i];
        assert.ok(Math.hypot(a.x - b.x, a.s - b.s) <= a.r + b.r + 0.3, 'pedras longe demais');
        assert.ok(Math.abs(b.x) <= TRAIL_HALF - 1);
      }
    }
  }
});

test('as etapas vão ficando mais cheias de obstáculos', () => {
  const counts = level.stages.map((st) => extents(level).filter(([a]) => a >= st.start && a < st.end).length);
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] >= counts[0], counts.join(','));
  assert.ok(counts[2] > counts[0], counts.join(','));
  
});

test('a altura nunca desce e é plana nos acampamentos', () => {
  let prev = heightAt(level, 0);
  for (let s = 0.5; s <= level.length; s += 0.5) {
    const h = heightAt(level, s);
    assert.ok(h >= prev - 1e-9);
    prev = h;
  }
  assert.equal(heightAt(level, 166), heightAt(level, 174));
  assert.ok(heightAt(level, 150) < heightAt(level, 160));
});

test('bichos se movem dentro da trilha e acampamentos são reconhecidos', () => {
  for (const c of level.critters) for (let t = 0; t < 10; t += 0.3) assert.ok(Math.abs(critterX(c, t)) <= TRAIL_HALF);
  assert.equal(campIndexAt(level, 10), -1);
  assert.equal(campIndexAt(level, 169.5), 0);
  assert.equal(campIndexAt(level, 860), 3);
});

test('a trilha faz curvas de verdade, mas suaves e sempre subindo', () => {
  let min = 0, max = 0, turns = 0, prevSign = 0;
  for (let s = 0; s <= level.length; s += 0.5) {
    const x = centerX(level, s), slope = centerSlope(level, s);
    min = Math.min(min, x); max = Math.max(max, x);
    assert.ok(Math.abs(slope) <= 2.05, `curva fechada demais em ${s}: ${slope}`);
    const sign = Math.abs(slope) > 0.1 ? Math.sign(slope) : 0;
    if (sign && sign !== prevSign) { turns++; prevSign = sign; }
    assert.ok(heightAt(level, s + 0.5) >= heightAt(level, s), 'continua subindo');
  }
  assert.ok(max > 4 && min < -4, `curvas para os dois lados: ${min}..${max}`);
  assert.ok(max > 12 && min < -12 && max < 16.5 && min > -16.5);
  assert.ok(turns >= 16, `poucas curvas: ${turns}`);
});

test('a trilha é reta no início e nos acampamentos', () => {
  for (let s = 0; s <= 4; s += 0.5) assert.equal(centerX(level, s), 0);
  for (const c of level.camps) for (let d = -6; d <= 6; d += 0.5) assert.equal(centerX(level, c.s + d), 0);
  assert.equal(centerX(level, 123.4), centerX(buildLevel(), 123.4));
});

test('cada etapa tem seus desafios de dupla, na ordem planejada', () => {
  const byStage = level.stages.map((st) => level.gates.filter((g) => g.s0 >= st.start && g.s1 <= st.end).map((g) => g.kind));
  assert.deepEqual(byStage, [['botoes', 'pug'], ['ponte', 'pug', 'botoes'], ['pedra', 'degrau', 'ponte'], ['botoes', 'degrau', 'degrau', 'degrau', 'degrau', 'degrau', 'pug', 'pedra', 'ponte']]);
  assert.deepEqual(level.gates.map((g) => g.id), level.gates.map((_, i) => i));
  for (const g of level.gates) {
    for (const pl of g.plates || []) assert.ok(Math.abs(pl.x) <= TRAIL_HALF - 0.6 && pl.s > g.s0 && pl.s < g.s1);
    for (const sp of g.spots || (g.spot ? [g.spot] : [])) assert.ok(Math.abs(sp.x) <= TRAIL_HALF - 0.6 && sp.s > g.s0 && sp.s < g.s1);
    if (g.kind === 'ponte') assert.ok(g.plates[0].s < g.gap[0] - 1 && g.plates[1].s > g.gap[1] + 1, 'uma placa de cada lado');
  }
});

test('na neve, um paredão de 5 degraus: os 3 primeiros de corda e os 2 últimos de rapel', () => {
  const wall = level.gates.filter((g) => g.tower !== undefined);
  assert.equal(wall.length, 5);
  assert.deepEqual(wall.map((g) => g.step), [0, 1, 2, 3, 4]);
  assert.deepEqual(wall.map((g) => !!g.rapel), [false, false, false, true, true]);
  for (let i = 1; i < 5; i++) assert.equal(wall[i].s0, wall[i - 1].s1, 'um degrau logo depois do outro');
  assert.ok(wall.every((g) => level.stages[3].start < g.s0 && g.s1 < level.stages[3].end));
});

test('o degrau é alto demais para um pulo normal, mas não para a escadinha', () => {
  const apex = (v) => (v * v) / (2 * 22);
  assert.ok(apex(9) < LEDGE_H - 0.2, 'pulo normal não alcança');
  assert.ok(apex(BOOST_V) > LEDGE_H + 0.5, 'com a escadinha alcança');
  const g = level.gates.find((x) => x.kind === 'degrau');
  assert.ok(Math.abs(heightAt(level, g.wall) - heightAt(level, g.wall - 0.001) - LEDGE_H) < 0.01);
});

test('lenha e frutas ficam em lugar livre e alcançável', () => {
  assert.ok(level.items.length >= 20, `poucos itens: ${level.items.length}`);
  assert.deepEqual(level.items.map((i) => i.id), level.items.map((_, i) => i));
  for (const it of level.items) {
    assert.ok(Math.abs(it.x) <= TRAIL_HALF - 0.7);
    for (const [a, b] of extents(level)) assert.ok(it.s < a - 0.5 || it.s > b + 0.5, `item ${it.s} em cima de obstáculo`);
  }
  for (const st of level.stages.slice(0, -1)) {
    const here = level.items.filter((i) => i.s > st.start && i.s < st.end);
    const wood = here.filter((i) => i.kind === 'lenha');
    assert.equal(wood.length, 5, `lenha na etapa ${st.index}`);
    for (const it of wood) assert.equal(Math.abs(it.x), 2.3, 'lenha fica na beirada');
    assert.ok(here.some((i) => i.kind === 'fruta') && here.some((i) => i.kind === 'espeto'), 'toda etapa tem comida');
  }
});

test('na neve todo córrego é fosso de gelo: largo demais para pular, com ponte', () => {
  const snow = level.stages.find((st) => st.biome === 'neve');
  const ice = level.streams.filter((st) => st.s0 >= snow.start && st.s0 < snow.end);
  assert.ok(ice.length >= 2, `poucos fossos: ${ice.length}`);
  for (const st of ice) {
    assert.ok(st.ice && st.bridge, 'fosso com ponte');
    assert.ok(st.s1 - st.s0 > JUMP_REACH + 0.8, 'não dá para pular');
  }
  assert.ok(level.streams.filter((st) => st.s0 < snow.start).every((st) => !st.ice));
});

test('rapel: parede bem mais alta; nem a escadinha alcança, só o arremesso do Papai', async () => {
  const { RAPEL_H, THROW_V } = await import('../js/level.js');
  const apex = (v) => (v * v) / (2 * 22);
  const rapel = level.gates.filter((g) => g.rapel);
  assert.equal(rapel.length, 2);
  for (const g of rapel) {
    assert.equal(g.h, RAPEL_H);
    assert.ok(Math.abs(heightAt(level, g.wall) - heightAt(level, g.wall - 0.001) - RAPEL_H) < 0.01);
  }
  assert.ok(RAPEL_H > LEDGE_H * 2, 'muito mais alta');
  assert.ok(apex(BOOST_V) < RAPEL_H - 0.3, 'a escadinha não alcança');
  assert.ok(apex(THROW_V) > RAPEL_H + 0.6, 'o arremesso alcança');
});
