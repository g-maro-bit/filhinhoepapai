// Regras do jogo dos dinossauros, sem nada de tela: espécies, crescimento, o que dá para comer.

export const SPECIES = [
  { id: 'rex', name: 'Tiranossauro', diet: 'carn', speed: 1.0, desc: 'Mordida mais forte de todas.' },
  { id: 'tri', name: 'Tricerátopo', diet: 'herb', speed: 0.85, desc: 'Três chifres e muita coragem.' },
  { id: 'raptor', name: 'Velocirraptor', diet: 'carn', speed: 1.35, desc: 'Pequeno, esperto e muito rápido.' },
  { id: 'braqui', name: 'Braquiossauro', diet: 'herb', speed: 0.75, desc: 'Pescoço gigante, come no alto.' },
  { id: 'stego', name: 'Estegossauro', diet: 'herb', speed: 0.8, desc: 'Placas nas costas e cauda de espinhos.' },
  { id: 'ptero', name: 'Pterossauro', diet: 'carn', speed: 1.1, fly: true, desc: 'Voa! Toque em VOAR para subir e de novo para pousar.' },
  { id: 'dragao', name: 'Dragão Medieval', diet: 'carn', speed: 1.1, fly: true, fire: true, desc: 'Asas enormes e chifres. Voa e cospe FOGO: queima árvores, frita bichos e seca rios!' },
  { id: 'longo', name: 'Dragão Chinês', diet: 'oni', speed: 1.15, fly: true, fire: true, desc: 'Voa sem asas, remexendo como cobra. Cospe FOGO: queima árvores, frita bichos e seca rios!' },
  { id: 'alien', name: 'Xenossauro', diet: 'oni', speed: 1.15, desc: 'Veio de outro planeta. Come de tudo e brilha no escuro.' },
];

export const STAGES = [
  { name: 'Filhote', size: 1 },
  { name: 'Pequeno', size: 2.2 },
  { name: 'Jovem', size: 4.4 },
  { name: 'Adulto', size: 8.2 },
  { name: 'Gigante', size: 13.8 },
];
// Crescimento acentuado: cada fase fica bem maior que a anterior (o adulto é ~8x o filhote).
export const GROW = 1.35, MAX_SIZE = 16;
export const MAX_HP = 100;

export const species = (id) => SPECIES.find((s) => s.id === id) || SPECIES[0];

export function newDino(id) {
  return { species: id, size: 1, food: 0, hp: MAX_HP, hunger: 80, thirst: 80, eaten: 0 };
}

// Guarda o dinossauro no tablet, para voltar à sala do mesmo tamanho. Dado estragado ou de versão velha: null.
export const saveDino = (d) => ({ species: d.species, food: d.food, hp: d.hp, hunger: d.hunger, thirst: d.thirst, eaten: d.eaten });
export function restoreDino(o) {
  if (!o || !SPECIES.some((s) => s.id === o.species) || !Number.isFinite(o.food) || o.food < 0) return null;
  const pct = (v) => (Number.isFinite(v) ? Math.max(10, Math.min(100, v)) : 80);
  return { species: o.species, size: sizeForFood(o.food), food: o.food, hp: pct(o.hp), hunger: pct(o.hunger), thirst: pct(o.thirst), eaten: o.eaten | 0 };
}

// Tamanho cresce com a comida, cada vez mais devagar.
export const sizeForFood = (food) => Math.min(MAX_SIZE, (1 + Math.sqrt(food) * 0.3) ** GROW);

export function stageOf(size) {
  let i = 0;
  while (i + 1 < STAGES.length && size >= STAGES[i + 1].size) i++;
  return i;
}

// Bichos que dá para caçar, com o tamanho natural (no tamanho 1 o filhote tem ~2 de comprimento)
// e quanto rendem por mordida. Planta rende pouco; carne rende mais.
export const PREY = {
  roedor:   { name: 'roedor', size: 0.18, meat: 1.6 },
  lagarto:  { name: 'lagarto', size: 0.3, meat: 1.6 },
  compy:    { name: 'dinossauro pequeno', size: 0.5, meat: 1.5 },
  ovelha:   { name: 'ovelha', size: 0.75, meat: 5 },   // ovelha rende muito
  vaca:     { name: 'vaca', size: 1.4, meat: 1.4 },
  herbivoro:{ name: 'dinossauro herbívoro', size: 3, meat: 1.3 },
  pessoa:   { name: 'pessoa', size: 0.5, meat: 2 },   // só aparece fora da cerca do parque
  carcaca:  { name: 'dinossauro grande', size: 0, meat: 3 },   // pedaço de um grandão derrotado
};
export const PLANT_VALUE = 0.4;

// Quais bichos aparecem perto de um dinossauro desse tamanho: os que cabem na boca dele,
// e o herbívoro grande que acompanha o tamanho do jogador.
export function preyChoices(playerSize) {
  const out = Object.keys(PREY).filter((k) => k !== 'herbivoro' && k !== 'carcaca' && k !== 'pessoa' && PREY[k].size <= playerSize * 0.72 && PREY[k].size >= playerSize * 0.06);
  if (playerSize >= 3.4) out.push('herbivoro');
  return out.length ? out : ['roedor'];
}
export function preySize(type, playerSize, r) {
  if (type === 'herbivoro') return playerSize * (0.35 + r * 0.35);
  return PREY[type].size * (0.85 + r * 0.3);
}

// Comida da dieta certa rende mais; a outra ainda ajuda um pouco.
export function foodValue(dietId, food) {
  const fits = dietId === 'oni' || (dietId === 'herb' ? food.kind === 'plant' : food.kind === 'critter');
  const k = food.kind === 'plant' ? PLANT_VALUE : (PREY[food.type]?.meat ?? 1.4);
  return food.size * food.size * 4 * k * (fits ? 1 : 0.2);
}

// Três necessidades: vida (descansar), fome (comer) e sede (beber água).
// Correr dá mais fome e mais sede. Com fome ou sede zerada, a vida vai caindo.
export const MAX_FOOD = 100, MAX_WATER = 100;
export function stepNeeds(dino, dt, { running = false, resting = false, drinking = false } = {}) {
  const k = running ? 2.5 : resting ? 0.5 : 1;
  dino.hunger = Math.max(0, dino.hunger - 0.17 * k * dt);   // cheio → vazio em ~10 min andando
  dino.thirst = drinking ? Math.min(MAX_WATER, dino.thirst + 30 * dt) : Math.max(0, dino.thirst - 0.25 * k * dt);   // ~6,5 min
  const starving = dino.hunger <= 0 || dino.thirst <= 0;
  if (starving) dino.hp = Math.max(0, dino.hp - 1.2 * dt);   // ainda dá ~1,5 min para achar comida/água
  else if (resting) dino.hp = Math.min(MAX_HP, dino.hp + 12 * dt);
  else dino.hp = Math.min(MAX_HP, dino.hp + 0.5 * dt);
  return starving;
}
// Sem vida: volta para o ninho com vida cheia e meio de fome e sede, sem encolher.
export function faint(dino) { dino.hp = MAX_HP; dino.hunger = Math.max(dino.hunger, 50); dino.thirst = Math.max(dino.thirst, 50); }

// Só dá para engolir o que é bem menor que você.
export const canEat = (dino, food) => food.kind === 'plant' ? food.size <= dino.size * 1.2 : food.size < dino.size * 0.75;
export const isThreat = (dino, critter) => critter.size > dino.size * 1.25;

export function eat(dino, food) {
  if (!canEat(dino, food)) return { ok: false };
  const before = stageOf(dino.size);
  dino.food += foodValue(species(dino.species).diet, food);
  dino.size = sizeForFood(dino.food);
  dino.hunger = Math.min(100, dino.hunger + 6 + foodValue(species(dino.species).diet, food) * 4 / dino.size ** (2 / GROW));
  dino.eaten++;
  const after = stageOf(dino.size);
  return { ok: true, grew: after > before, stage: after };
}

// Mordida de bicho maior: tira vida. Sem vida, volta para o ninho (sem perder o tamanho).
export function hurt(dino, amount) {
  dino.hp = Math.max(0, dino.hp - amount);
  if (dino.hp > 0) return false;
  faint(dino);
  return true;
}

// Predadores acompanham o seu tamanho: sempre tem perigo por perto.
export const predatorSize = (playerSize, r) => playerSize * (1.4 + r * 0.9);

// Grandão derrotado vira comida: 6 pedaços, cada um rende como um banquete.
export const CARCASS_BITES = 6;
export const carcassPiece = (dinoSize) => ({ kind: 'critter', type: 'carcaca', size: 0.35 * dinoSize ** (1 / GROW) });

// Quantas mordidas um bicho aguenta: pequeno sai numa, grande (perto do seu tamanho) precisa de até 4.
export const bitesFor = (dinoSize, preySize) => Math.max(1, Math.min(4, Math.ceil((preySize / dinoSize) * 5 - 0.5)));
