// Trilha da montanha: dados puros e determinísticos (iguais nos dois tablets).
// s = distância ao longo da trilha, x = lateral, y = altura.

export const TRAIL_HALF = 3;
export const JUMP_REACH = 4.4;
const SLOPE = 0.16;
const CAMP_FLAT = 6; // metade do trecho plano em volta de cada acampamento
const STAGE_LENGTHS = [170, 210, 220, 260];
const BIOMES = ['grama', 'floresta', 'pedra', 'neve'];
const CRITTERS = { grama: 'coelho', floresta: 'capivara', pedra: 'cabra', neve: 'pinguim', cume: 'pinguim' };
// [tronco, córrego estreito, córrego de pedras, córrego de ponte, bicho]
const WEIGHTS = [
  [5, 3, 0, 1, 1],
  [4, 2, 2, 1, 2],
  [3, 2, 2, 2, 3],
  [2, 1, 3, 2, 4],
];
const BASE_GAP = [8.5, 6.6, 6, 5.2];
// Desafios de dupla em cada etapa, na ordem em que aparecem.
const COOP = [
  ['botoes', 'pug'],
  ['ponte', 'pug', 'botoes'],
  ['pedra', 'degrau', 'ponte'],
  ['botoes', 'paredao', 'pug', 'pedra', 'ponte'],
];
export const WALL_STEPS = 5; // paredão da neve: 5 degraus seguidos
export const RAPEL_STEPS = 2; // os últimos degraus do paredão são de rapel (âncora + corda)
export const WOOD_PER_STAGE = 5;
export const LEDGE_H = 2.2; // altura do degrau: mais alto que um pulo normal
export const RAPEL_H = 5.2; // os degraus do rapel: altos demais até para a escadinha; o Papai arremessa o Filhinho
export const THROW_V = 16.8; // arremesso do Papai
export const BOOST_V = 13.2; // pulo do Filhinho com a escadinha do Papai

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round2 = (n) => Math.round(n * 100) / 100;

function pick(weights, r) {
  const total = weights.reduce((a, b) => a + b, 0);
  let v = r * total;
  for (let i = 0; i < weights.length; i++) {
    v -= weights[i];
    if (v < 0) return i;
  }
  return weights.length - 1;
}

// Um desafio que só passa em dupla (sozinho, o pug ajuda). Todos têm id, kind e o trecho [s0, s1].
function makeGate(kind, id, a, rand) {
  const side = rand() < 0.5 ? -1 : 1;
  if (kind === 'botoes') {
    // duas placas no chão; a porteira abre quando as duas estão pisadas
    return { id, kind, s0: a, s1: round2(a + 4), wall: round2(a + 3.6), plates: [{ x: -1.9, s: round2(a + 1.2) }, { x: 1.9, s: round2(a + 1.2) }] };
  }
  if (kind === 'pedra') {
    // pedra grande: rola quando os dois empurram juntos
    return { id, kind, s0: a, s1: round2(a + 3.4), wall: round2(a + 1.8) };
  }
  if (kind === 'pug') {
    // o pug corre para um cantinho; só dá para seguir depois que todos vão buscá-lo
    // esconde-esconde: ele foge de arbusto em arbusto, um pouco mais adiante a cada vez
    const spots = [[side, 2], [-side, 6.5], [side, 11]].map(([sd, d]) => ({ x: sd * 2.3, s: round2(a + d) }));
    return { id, kind, s0: a, s1: round2(a + 14), wall: round2(a + 14), spots };
  }
  if (kind === 'ponte') {
    // ponte levadiça: fica baixada enquanto alguém pisa numa das placas (uma de cada lado)
    return { id, kind, s0: a, s1: round2(a + 10.4), gap: [round2(a + 2.6), round2(a + 7.6)], plates: [{ x: -2.1, s: round2(a + 1) }, { x: 2.1, s: round2(a + 9.3) }] };
  }
  // degrau alto: o Filhinho sobe com a escadinha do Papai e joga a corda lá de cima
  const wall = Math.round(a + 1.5);
  return { id, kind: 'degrau', s0: a, s1: wall + 3.2, wall, h: LEDGE_H, spot: { x: 0, s: wall + 1.8 } };
}

export function buildLevel() {
  const rand = mulberry32(20261206);
  const level = { length: 0, stages: [], camps: [], logs: [], streams: [], critters: [], gates: [], items: [], pugStops: [], wells: [], peeSpots: [], cave: null, summit: 0 };
  let start = 0;
  STAGE_LENGTHS.forEach((len, index) => {
    const end = start + len;
    const biome = BIOMES[index];
    level.stages.push({ index, biome, start, end });
    level.camps.push({ index, s: end });
    let cursor = start + 8;
    const limit = end - 8;
    const coop = COOP[index];
    let nextCoop = 0;
    for (;;) {
      const a = round2(cursor + BASE_GAP[index] + rand() * (2 - index * 0.4));
      // Hora de um desafio de dupla? Eles ficam espalhados pela etapa.
      if (nextCoop < coop.length && a >= start + 8 + ((nextCoop + 0.6) / (coop.length + 0.6)) * (len - 30)) {
        if (coop[nextCoop] === 'paredao') {
          // paredão: vários degraus, um em cima do outro, com um patamar entre eles
          let at = a;
          const tower = level.gates.length;
          for (let k = 0; k < WALL_STEPS; k++) {
            const gate = makeGate('degrau', level.gates.length, at, rand);
            Object.assign(gate, { tower, step: k, rapel: k >= WALL_STEPS - RAPEL_STEPS });
            if (gate.rapel) gate.h = RAPEL_H;
            level.gates.push(gate);
            at = gate.s1;
          }
          cursor = at;
        } else {
          const gate = makeGate(coop[nextCoop], level.gates.length, a, rand);
          level.gates.push(gate);
          cursor = gate.s1;
        }
        nextCoop++;
        continue;
      }
      let type = pick(WEIGHTS[index], rand());
      // Na neve não há rio: todo córrego vira um fosso de gelo largo demais para pular, só dá pela ponte.
      if (biome === 'neve' && (type === 1 || type === 2)) type = 3;
      let b = a;
      if (type === 0) {
        if (a + 0.6 > limit) break;
        const s = round2(a + 0.6);
        level.logs.push({ s, h: index < 2 ? 0.6 : 0.8 });
        b = s + 0.6;
      } else if (type === 4) {
        if (a > limit) break;
        level.critters.push({
          s: a, kind: CRITTERS[biome], amp: 2.2,
          speed: round2(1.2 + rand() * (0.4 + index * 0.15)), phase: round2(rand() * 6.28),
        });
      } else {
        const width = biome === 'neve' ? round2(5.6 + rand() * 1.2) : type === 1 ? round2(2.2 + rand() * 0.8) : round2(5 + rand() * (1.5 + index * 0.4));
        b = round2(a + width);
        if (b > limit) break;
        const stream = { s0: a, s1: b, stones: [] };
        if (type === 2) {
          const n = Math.max(2, Math.ceil((width - 1.6) / 1.7) + 1);
          let x = round2((rand() * 2 - 1) * 1.2);
          for (let k = 0; k < n; k++) {
            stream.stones.push({ x, s: round2(a + 0.8 + (k * (width - 1.6)) / (n - 1)), r: 1 });
            const dx = (0.6 + rand() * 0.6) * (rand() < 0.5 ? -1 : 1);
            x = round2(Math.abs(x + dx) > 1.7 ? x - dx : x + dx);
          }
        } else if (type === 3) {
          stream.bridge = { x: round2((rand() * 2 - 1) * 1.5), half: 0.8 };
          if (biome === 'neve') stream.ice = true;
        }
        level.streams.push(stream);
      }
      cursor = b;
    }
    start = end;
  });
  level.length = start;
  level.summit = start;
  // Lenha e frutas para o jantar, nos espaços livres da trilha.
  const busy = [
    ...level.logs.map((l) => [l.s - 1.2, l.s + 1.2]),
    ...level.streams.map((st) => [st.s0 - 1, st.s1 + 1]),
    ...level.gates.map((g) => [g.s0 - 1, g.s1 + 1]),
    ...level.critters.map((c) => [c.s - 1.2, c.s + 1.2]),
    ...level.camps.map((c) => [c.s - 7, c.s + 7]),
  ];
  const free = (at, gap) => !busy.some(([a, b]) => at > a && at < b) && !level.items.some((i) => Math.abs(i.s - at) < gap);
  for (let s = 9; s < level.length - 8; s += 6 + rand() * 4) {
    const at = round2(s);
    if (!free(at, 0)) continue;
    level.items.push({ id: level.items.length, x: round2((rand() * 2 - 1) * 2.2), s: at, kind: level.items.length % 2 ? 'espeto' : 'fruta' });
  }
  // Lenha: pouca (5 por etapa, para precisar de 3) e na beirada da trilha, meio escondida atrás de uma moita.
  for (const st of level.stages.slice(0, -1)) {
    const seg = (st.end - st.start - 26) / WOOD_PER_STAGE;
    for (let k = 0; k < WOOD_PER_STAGE; k++) {
      let at = round2(st.start + 12 + (k + rand() * 0.8) * seg);
      for (let tries = 0; tries < 30 && !free(at, 1.6); tries++) at = round2(at + 1.3);
      level.items.push({ id: level.items.length, x: rand() < 0.5 ? -2.3 : 2.3, s: at, kind: 'lenha' });
    }
  }
  // Lugares onde o pug pode empacar (só alguns valem em cada subida). Logo adiante sempre há um espetinho,
  // para ninguém ficar preso sem ter o que dar para ele.
  const calmSpot = (at) => free(at, 1.2) && !level.gates.some((g) => at > g.s0 - 8 && at < g.s1 + 4) && !level.camps.some((c) => Math.abs(c.s - at) < 16);
  for (const st of level.stages) {
    for (const frac of [0.3, 0.68]) {
      let at = round2(st.start + (st.end - st.start) * frac);
      const treatFor = (from) => [3, 4, 5, 6, 2.2, 6.8].map((d) => round2(from + d)).find((t) => free(t, 1.2));
      for (let tries = 0; tries < 40 && !(calmSpot(at) && treatFor(at)); tries++) at = round2(at + 1.4);
      const treat = calmSpot(at) && treatFor(at);
      if (!treat) continue;
      level.items.push({ id: level.items.length, x: round2((rand() * 2 - 1) * 1.8), s: treat, kind: 'espeto' });
      level.pugStops.push({ id: level.pugStops.length, s: at, x: 1.2 });
    }
  }
  // Árvores do xixi: uma por etapa, na beira da trilha. O Ezio vai até ela, faz xixi e empaca lá.
  const peeOk = (at) => calmSpot(at) && !level.pugStops.some((p) => Math.abs(p.s - at) < 12);
  level.stages.forEach((st, i) => {
    let at = round2(st.start + (st.end - st.start) * 0.5);
    for (let tries = 0; tries < 50 && !peeOk(at); tries++) at = round2(at + 1.3);
    if (!peeOk(at)) return;
    const side = i % 2 ? -1 : 1;
    level.peeSpots.push({ id: level.peeSpots.length, s: at, x: side * 2.7, treeX: side * 3.7 });
  });
  // Marshmallows: quem come corre mais rápido por um tempinho.
  for (let s = 16; s < level.length - 10; s += 12 + rand() * 6) {
    let at = round2(s);
    for (let tries = 0; tries < 10 && !free(at, 1.2); tries++) at = round2(at + 1.1);
    if (!free(at, 1.2)) continue;
    level.items.push({ id: level.items.length, x: round2((rand() * 2 - 1) * 2.2), s: at, kind: 'marsh' });
  }
  // Pocinhos de água na neve: os dois precisam beber neles antes de chegar ao topo.
  const snow = level.stages.find((st) => st.biome === 'neve');
  const wellOk = (at) => free(at, 2) && !level.gates.some((g) => at > g.s0 - 6 && at < g.s1 + 3)
    && !level.camps.some((c) => Math.abs(c.s - at) < 14) && !level.pugStops.some((p) => Math.abs(p.s - at) < 8) && !level.peeSpots.some((p) => Math.abs(p.s - at) < 10);
  for (const frac of [0.38, 0.76]) {
    const base = snow.start + (snow.end - snow.start) * frac;
    // procura o lugar livre mais perto, para cima e para baixo, sem chegar perto demais do topo
    let at = round2(base);
    for (let k = 1; k < 60 && !(wellOk(at) && at < snow.end - 18); k++) at = round2(base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.1);
    level.wells.push({ id: level.wells.length, x: level.wells.length ? -1.7 : 1.7, s: at });
  }
  // Caverna dos zumbis: logo depois do 1º acampamento, à esquerda, entrando na montanha.
  // Logo depois dela, árvores caídas fecham a trilha: o único jeito é pela caverna, que sai 1 ou 2 curvas adiante.
  const caveOk = (at) => free(at, 1.5) && !level.gates.some((g) => at > g.s0 - 3 && at < g.s1 + 3)
    && !level.pugStops.some((p) => Math.abs(p.s - at) < 6) && !level.peeSpots.some((p) => Math.abs(p.s - at) < 6)
    && !level.streams.some((st) => at > st.s0 - 2 && at < st.s1 + 2);
  let caveS = round2(level.camps[0].s + 14);
  while (!caveOk(caveS) && caveS < level.camps[0].s + 60) caveS = round2(caveS + 1);
  const fallenS = round2(caveS + 4.5);
  const exitOk = (at) => !level.gates.some((g) => at > g.s0 - 4 && at < g.s1 + 4)
    && !level.streams.some((st) => at > st.s0 - 7 && at < st.s1 + 3) && !level.logs.some((l) => Math.abs(l.s - at) < 2.5)
    && !level.critters.some((c) => Math.abs(c.s - at) < 2.5) && !level.peeSpots.some((p) => Math.abs(p.s - at) < 6);
  let exitS = round2(fallenS + 18);
  while (!exitOk(exitS)) exitS = round2(exitS + 0.5);
  level.cave = { s: caveS, x: -2.7, exitS, fallenS };
  // O trecho atrás das árvores caídas fica de fora: sem coleta, sem parada do Ezio, e o desafio dali conta como feito.
  const hidden = (at) => at > fallenS - 1 && at < exitS;
  for (const g of level.gates) if (g.s0 > fallenS && g.s1 < exitS) g.skip = true;
  // a lenha que ficaria escondida vai para logo depois da saída (a fogueira ainda precisa dela)
  let moved = 0;
  for (const it of level.items) {
    if (it.kind !== 'lenha' || !hidden(it.s)) continue;
    let at = round2(exitS + 4 + moved * 2.5);
    for (let tries = 0; tries < 30 && !free(at, 1.6); tries++) at = round2(at + 1.3);
    it.s = at;
    moved++;
  }
  level.items = level.items.filter((it) => !hidden(it.s)).map((it, id) => ({ ...it, id }));
  level.pugStops = level.pugStops.filter((st) => !hidden(st.s)).map((st, id) => ({ ...st, id }));
  return level;
}

export function heightAt(level, s) {
  let flat = 0;
  for (const c of level.camps) flat += Math.min(Math.max(s - (c.s - CAMP_FLAT), 0), CAMP_FLAT * 2);
  let steps = 0;
  for (const g of level.gates) if (g.kind === 'degrau' && s >= g.wall) steps += g.h;
  return SLOPE * (s - flat) + steps;
}

export function critterX(c, t) {
  return c.amp * Math.sin(c.speed * t + c.phase);
}

export function campIndexAt(level, s) {
  let index = -1;
  for (const c of level.camps) if (s >= c.s - 1) index = c.index;
  return index;
}

export function stageAt(level, s) {
  return level.stages.find((st) => s < st.end) || level.stages[level.stages.length - 1];
}

// Está em lugar seguro dentro de um córrego? (pedra ou ponte)
export function isSafeInStream(stream, x, s) {
  if (stream.bridge) return Math.abs(x - stream.bridge.x) <= stream.bridge.half;
  return stream.stones.some((st) => Math.hypot(x - st.x, s - st.s) <= st.r);
}

// Curvas: deslocamento lateral do meio da trilha no mundo. A trilha serpenteia,
// mas fica reta perto do início e dos acampamentos (onde ficam barraca e fogueira).
const smooth = (v, a, b) => {
  const k = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return k * k * (3 - 2 * k);
};
export function centerX(level, s) {
  let w = smooth(s, 4, 30);
  for (const c of level.camps) w *= smooth(Math.abs(s - c.s), 6, 30);
  return w * (14 * Math.sin(s * 0.105) + 2 * Math.sin(s * 0.25 + 1.3)) || 0; // voltas largas e fechadas, de serra
}
// Inclinação lateral da curva (quanto o meio da trilha anda para o lado a cada passo para cima).
export function centerSlope(level, s) {
  return (centerX(level, s + 0.25) - centerX(level, s - 0.25)) / 0.5;
}
