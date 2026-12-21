import test from 'node:test';
import assert from 'node:assert/strict';
import { newDino, eat, canEat, isThreat, hurt, stageOf, sizeForFood, predatorSize, preyChoices, stepNeeds, SPECIES, MAX_SIZE } from '../dino/logic.js';

test('tem dinossauro alienígena no menu', () => {
  assert.ok(SPECIES.some((s) => s.id === 'alien'));
});

test('começa filhote e cresce comendo', () => {
  const d = newDino('tri');
  assert.equal(stageOf(d.size), 0);
  for (let i = 0; i < 400 && stageOf(d.size) < 2; i++) eat(d, { kind: 'plant', size: d.size * 0.5 });
  assert.ok(stageOf(d.size) >= 2);
});

test('herbívoro rende mais com planta, carnívoro com bicho', () => {
  const g = (id, kind) => { const d = newDino(id); eat(d, { kind, type: 'compy', size: 0.5 }); return d.food; };
  assert.ok(g('tri', 'plant') > g('tri', 'critter'));
  assert.ok(g('rex', 'critter') > g('rex', 'plant'));
});

test('não engole bicho do seu tamanho, e bicho grande é perigo', () => {
  const d = newDino('rex');
  assert.equal(canEat(d, { kind: 'critter', size: 1 }), false);
  assert.equal(eat(d, { kind: 'critter', size: 1 }).ok, false);
  assert.ok(isThreat(d, { size: 2 }));
});

test('sem vida volta cheio de vida, sem encolher', () => {
  const d = newDino('raptor'); d.size = 3;
  assert.equal(hurt(d, 500), true);
  assert.equal(d.hp, 100); assert.equal(d.size, 3);
});

test('tamanho tem limite e os bichos acompanham o jogador', () => {
  assert.equal(sizeForFood(1e9), MAX_SIZE);
  assert.ok(predatorSize(4, 0) > 4 * 1.25);
});

test('planta rende pouco, carne do mesmo tamanho rende mais (até pro alien)', () => {
  const g = (kind) => { const d = newDino('alien'); eat(d, { kind, type: 'ovelha', size: 0.6 }); return d.food; };
  assert.ok(g('critter') > g('plant') * 2);
});

test('filhote só vê bicho pequeno; grandão vê vaca e herbívoro', () => {
  assert.deepEqual(preyChoices(1), ['roedor', 'lagarto', 'compy']);
  assert.ok(preyChoices(4.4).includes('vaca') && preyChoices(4.4).includes('herbivoro'));
});

test('correr dá sede e fome; beber mata a sede; descansar cura', () => {
  const a = newDino('rex'), b = newDino('rex');
  for (let i = 0; i < 600; i++) { stepNeeds(a, 1 / 60); stepNeeds(b, 1 / 60, { running: true }); }
  assert.ok(b.thirst < a.thirst && b.hunger < a.hunger);
  for (let i = 0; i < 120; i++) stepNeeds(b, 1 / 60, { drinking: true });
  assert.equal(b.thirst, 100);
  b.hp = 40; for (let i = 0; i < 300; i++) stepNeeds(b, 1 / 60, { resting: true });
  assert.ok(b.hp > 90);
});

test('comer enche a fome; com sede zerada a vida cai', () => {
  const d = newDino('tri'); d.hunger = 10;
  eat(d, { kind: 'plant', size: 0.8 }); assert.ok(d.hunger > 15);
  d.thirst = 0; const hp = d.hp; stepNeeds(d, 1); assert.ok(d.hp < hp);
});

test('bicho pequeno sai numa mordida, bicho grande precisa de várias', async () => {
  const { bitesFor } = await import('../dino/logic.js');
  assert.equal(bitesFor(3, 0.2), 1);
  assert.ok(bitesFor(3, 2) >= 3);
  assert.ok(bitesFor(1, 0.7) <= 4);
});

test('parado sem comer nem beber, aguenta bem mais de 5 minutos', async () => {
  const { stepNeeds } = await import('../dino/logic.js');
  const d = newDino('rex'); let s = 0;
  while (d.hp > 0 && s < 3600) { stepNeeds(d, 1); s++; }
  assert.ok(s > 300, `morreu em ${s}s`);
});

test('os dois dragões voam e cospem fogo', () => {
  for (const id of ['dragao', 'longo']) { const s = SPECIES.find((k) => k.id === id); assert.ok(s && s.fly && s.fire, id); }
});
