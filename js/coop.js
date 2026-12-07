// Dinâmica de dupla: coleta, porteira de dois botões, pedra, ponte levadiça, degrau com corda,
// o pug fujão e o resgate. Puro, sem DOM. Cada tablet calcula o seu a partir das posições que vê;
// o que é definitivo (abertos, coletados) é trocado entre os tablets e só cresce.
import { heightAt, stageAt, mulberry32 } from './level.js';

const PLATE_R = 0.9;
const ITEM_R = 1.0;
const PUSH_TIME = 1.2; // segundos empurrando a pedra juntos
const near = (a, b, r) => !!a && !!b && Math.hypot(a.x - b.x, a.s - b.s) < r;

// fromS: de onde o jogo começa; o que ficou para trás conta como feito.
export const FAST_TIME = 6; // segundos de corrida rápida por marshmallow
export const FAST_SPEED = 1.5;
export const AVAL_WARN = 5; // segundos de aviso antes da avalanche chegar
export const HUG_RANGE = 2.2; // quem está juntinho aguenta a avalanche
export const WIND_WARN = 4; // segundos de aviso antes da rajada de vento
export const WIND_GUST = 3; // quanto tempo a rajada dura
export const WIND_CHANCE = 0.4; // das surpresas na neve, quantas são ventania (o resto é avalanche)
export const CALL_TIME = 1.6; // na última fuga, chamam o Ezio com a mão por esse tempo
export const DRINK_TIME = 1.5; // bebendo água no pocinho
export const ANCHOR_TIME = 2.2; // no rapel, prendendo a âncora lá em cima antes de soltar a corda
export const PEE_TIME = 3; // o Ezio fazendo xixi na árvore
export const FETCH_TIME = 1.2; // pertinho dele esse tempo para trazê-lo de volta
export const FART_WARN = 1.6; // aviso antes do pum
export const FART_TIME = 5; // quanto tempo a fumaça verde fica no ar
export const FART_R = 2.6; // tamanho da nuvem
export const FART_SLOW = 0.22; // dentro da fumaça, mão no nariz: quase não anda
export const WOOD_NEED = 3; // lenhas para acender a fogueira de cada acampamento

export const STOPS_PER_CLIMB = 4;
export const MIN_STUCK = 3.5; // o Ezio fica bravo pelo menos esse tempo, mesmo se já tiver espetinho por perto
export const FEED_TIME = 2; // segundos oferecendo o espetinho, pertinho dele, até ele aceitar // quantas vezes o pug empaca em cada subida
export const LEASH = 9; // até onde dá para ir sem o pug empacado

// Em quais lugares o pug empaca nesta subida: sorteio pela semente (igual nos dois tablets).
export function pugStopsFor(level, seed) {
  const rand = mulberry32(seed >>> 0);
  const ids = level.pugStops.map((st) => st.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, STOPS_PER_CLIMB).sort((a, b) => a - b);
}

// Espetinhos na mão na etapa: os coletados menos os que o pug já comeu.
export function treatsLeft(co, level, st) {
  let n = 0;
  for (const it of level.items) if (it.kind === 'espeto' && it.s >= st.start && it.s < st.end && co.items.has(it.id)) n++;
  for (const stop of level.pugStops) if (co.fed.has(stop.id) && co.eaten && co.eaten.has(stop.id) && stop.s >= st.start && stop.s < st.end) n--;
  return Math.max(0, n);
}

export function newCoop(level, fromS = 0) {
  const co = { open: new Set(), held: new Set(), items: new Set(), pressed: new Set(), push: {}, pugAway: null, pugHop: 0, pugJob: null, fast: 0, round: 0, aval: null, wind: null, avalCool: null, fed: new Set(), drunk: new Set(), drinkT: {}, callT: 0, pugNear: 0, anchor: {}, pee: null, peeT: 0, fetchT: 0, peed: new Set(), fart: null, fartAt: null, fartCool: null, stuck: null, stuckT: 0, feedT: 0, party: 0, stopSeed: 0 };
  co.eaten = new Set(); // paradas em que ele comeu um espetinho de verdade (as puladas não contam)
  for (const st of level.pugStops) if (st.s < fromS) co.fed.add(st.id);
  for (const sp of level.peeSpots || []) if (sp.s < fromS) co.peed.add(sp.id);
  for (const g of level.gates) if (g.s1 < fromS) co.open.add(g.id);
  for (const it of level.items) if (it.s < fromS) co.items.add(it.id);
  return co;
}

// people = jogadores presentes [{x, s, y, down}] (o primeiro é o deste tablet); pug = {x, s}.
// Sozinho (people.length === 1), o pug faz o papel do parceiro.
// Devolve eventos: 'item', 'marsh', 'gate', 'boulder', 'rope', 'anchor', 'pugaway', 'pughop', 'pugback'.
export function stepCoop(co, people, pug, dt, level) {
  const events = [];
  const crew = people.filter((p) => p && Number.isFinite(p.s));
  if (!crew.length) return events;
  const alone = crew.length === 1;
  const me = crew[0];
  const actors = alone ? [...crew, pug] : crew;
  co.pressed.clear();
  co.party = Math.max(0, (co.party || 0) - dt);
  co.fast = Math.max(0, co.fast - dt);
  co.pugJob = null;

  for (const it of level.items) {
    if (!co.items.has(it.id) && crew.some((p) => p.down <= 0 && near(p, it, ITEM_R))) {
      co.items.add(it.id);
      if (it.kind === 'marsh') { co.fast = FAST_TIME; events.push('marsh'); } else events.push('item');
    }
  }

  for (const g of level.gates) {
    const close = Math.abs(me.s - (g.s0 + g.s1) / 2) < (g.s1 - g.s0) / 2 + 6;
    if (g.kind === 'ponte') {
      // baixada enquanto alguém pisa em uma das placas
      const on = g.plates.map((pl) => actors.some((a) => near(a, pl, PLATE_R)));
      on.forEach((v, i) => { if (v) co.pressed.add(g.id + ':' + i); });
      if (on[0] || on[1]) co.held.add(g.id); else co.held.delete(g.id);
      // sozinho: o pug segura a placa de cá até o jogador atravessar
      if (alone && close && me.s < g.gap[1] + 0.3 && me.s > g.s0 - 5) co.pugJob = g.plates[0];
      continue;
    }
    if (co.open.has(g.id)) continue;
    if (g.kind === 'botoes') {
      const by = g.plates.map((pl) => actors.findIndex((a) => near(a, pl, PLATE_R)));
      by.forEach((v, i) => { if (v >= 0) co.pressed.add(g.id + ':' + i); });
      if (by[0] >= 0 && by[1] >= 0 && by[0] !== by[1]) { co.open.add(g.id); events.push('gate'); }
      else if (alone && close && me.s > g.s0 - 4) {
        // o pug vai para a placa mais longe do jogador
        co.pugJob = Math.abs(me.x - g.plates[0].x) > Math.abs(me.x - g.plates[1].x) ? g.plates[0] : g.plates[1];
      }
    } else if (g.kind === 'pedra') {
      const at = (a) => !!a && a.s > g.wall - 2 && a.s <= g.wall;
      const pushing = crew.filter(at).length + (alone && pug && Math.abs(pug.s - (g.wall - 1)) < 1.6 ? 1 : 0);
      co.push[g.id] = pushing >= 2 ? (co.push[g.id] || 0) + dt : 0;
      if (co.push[g.id] >= PUSH_TIME) { co.open.add(g.id); delete co.push[g.id]; events.push('boulder'); }
      else if (alone && at(me)) co.pugJob = { x: me.x > 0 ? me.x - 1.2 : me.x + 1.2, s: g.wall - 0.9 };
    } else if (g.kind === 'degrau') {
      const top = heightAt(level, g.wall) - 0.1;
      const up = (a) => !!a && a.s >= g.wall && near(a, g.spot, 1.3);
      const someoneUp = crew.some((p) => up(p) && p.y >= top) || (alone && up(pug));
      if (someoneUp && g.rapel) {
        // rapel: quem subiu precisa prender a âncora antes de soltar a corda
        co.anchor[g.id] = (co.anchor[g.id] || 0) + dt;
        if (co.anchor[g.id] >= ANCHOR_TIME) { co.open.add(g.id); delete co.anchor[g.id]; events.push('anchor'); }
      } else if (someoneUp) { co.open.add(g.id); events.push('rope'); }
      else if (g.rapel) co.anchor[g.id] = 0;
      if (alone && ((someoneUp && g.rapel && !co.open.has(g.id)) || (!someoneUp && me.s > g.wall - 3 && me.s < g.wall))) co.pugJob = g.spot; // o pug sobe e solta a corda
    } else if (g.kind === 'pug') {
      if (co.pugAway !== g.id && co.pee === null && crew.some((p) => p.s > g.s0 - 4 && p.s < g.wall + 1)) {
        co.pugAway = g.id;
        co.pugHop = 0;
        co.callT = 0;
        co.pugNear = 0;
        events.push('pugaway');
      }
      if (co.pugAway === g.id) {
        const last = g.spots.length - 1;
        // se o pug já está num esconderijo mais adiante (o outro tablet viu antes), acompanha
        for (let j = co.pugHop + 1; j <= last; j++) if (near(pug, g.spots[j], 1.8)) { co.pugHop = j; co.pugNear = 0; events.push('pughop'); }
        const spot = g.spots[co.pugHop];
        co.pugJob = spot;
        // todo mundo pertinho do Ezio (ou do arbusto dele); se ele ficar enroscado longe do arbusto, vale estar junto dele
        const all = crew.every((p) => near(p, pug, 3) || near(p, spot, 3));
        co.pugNear = all ? co.pugNear + dt : 0;
        const ready = all && (near(pug, spot, 1.8) || co.pugNear > 4);
        if (co.pugHop < last) {
          // chegaram perto: ele late e foge para o próximo arbusto
          if (ready) { co.pugHop++; co.pugNear = 0; co.pugJob = g.spots[co.pugHop]; events.push('pughop'); }
        } else {
          // na última vez, ele só vem quando chamam com a mão
          co.callT = ready ? co.callT + dt : Math.max(0, co.callT - dt);
          if (co.callT >= CALL_TIME) {
            co.open.add(g.id);
            co.pugAway = null;
            co.pugJob = null;
            co.callT = 0;
            events.push('pugback');
          }
        }
      }
    }
  }
  if (co.pugAway !== null && co.open.has(co.pugAway)) { co.pugAway = null; co.callT = 0; } // o outro tablet já resolveu

  // Pocinhos: todos juntos em volta dele, bebendo um pouquinho.
  for (const w of level.wells) {
    if (co.drunk.has(w.id)) continue;
    const all = crew.every((p) => p.down <= 0 && near(p, w, 2.2));
    co.drinkT[w.id] = all ? (co.drinkT[w.id] || 0) + dt : 0;
    if (co.drinkT[w.id] >= DRINK_TIME) { co.drunk.add(w.id); delete co.drinkT[w.id]; events.push('drink'); }
  }

  // O pug empacou? Só volta a andar quando alguém chega com um espetinho.
  if (co.stuck !== null && co.fed.has(co.stuck)) co.stuck = null; // o outro tablet já deu
  // Xixi na árvore: ele vai até a árvore, faz xixi e empaca; alguém precisa ir lá buscar.
  if (co.pee !== null && co.peed.has(co.pee)) co.pee = null; // o outro tablet já buscou
  if (co.pee === null && co.stuck === null && co.pugAway === null) {
    for (const sp of level.peeSpots || []) {
      if (!co.peed.has(sp.id) && crew.some((p) => p.s > sp.s && p.s < sp.s + LEASH + 3)) { co.pee = sp.id; co.peeT = 0; co.fetchT = 0; events.push('pee'); break; }
    }
  }
  if (co.pee !== null) {
    const sp = level.peeSpots[co.pee];
    co.pugJob = { x: sp.x, s: sp.s };
    co.peeT += dt;
    const fetcher = crew.some((p) => p.down <= 0 && near(p, pug, 1.8));
    co.fetchT = fetcher && co.peeT > PEE_TIME && near(pug, sp, 1.5) ? co.fetchT + dt : Math.max(0, co.fetchT - dt);
    if (co.fetchT >= FETCH_TIME) {
      co.peed.add(sp.id);
      co.pee = null;
      co.pugJob = null;
      co.fetchT = 0;
      co.party = 1.2;
      events.push('peeback');
    }
  }
  if (co.stuck === null && co.pugAway === null && co.pee === null) {
    for (const id of pugStopsFor(level, co.stopSeed)) {
      const stop = level.pugStops[id];
      if (!co.fed.has(id) && crew.some((p) => p.s > stop.s && p.s < stop.s + LEASH + 3)) { co.stuck = id; co.stuckT = 0; co.feedT = 0; events.push('pugstop'); break; }
    }
  }
  if (co.stuck !== null) {
    const stop = level.pugStops[co.stuck];
    co.pugJob = { x: stop.x, s: stop.s };
    co.stuckT += dt;
    const giver = crew.find((p) => p.down <= 0 && near(p, pug, 1.8));
    const offering = !!giver && near(pug, stop, 1.5) && co.stuckT > MIN_STUCK && treatsLeft(co, level, stageAt(level, stop.s)) > 0;
    co.feedT = offering ? co.feedT + dt : Math.max(0, co.feedT - dt * 2);
    if (co.feedT >= FEED_TIME) {
      co.fed.add(stop.id);
      co.eaten.add(stop.id);
      co.stuck = null;
      co.pugJob = null;
      co.feedT = 0;
      co.party = 1.8; // pula de alegria antes de seguir
      events.push('pugfed');
    }
  }
  // Avalanche chegando e está sozinho: o pug vem ficar junto.
  if (alone && (co.aval > 0 || co.wind > 0)) co.pugJob = { x: me.x, s: me.s };
  // Resgate tem prioridade: o pug corre até quem caiu.
  const fallen = crew.find((p) => p.down > 0);
  if (fallen) co.pugJob = pugBeside(fallen); // fica do lado de quem caiu, não em cima
  return events;
}

// Lugar ao lado de alguém (para o lado do meio da trilha), para o Ezio lamber sem atravessar o boneco.
export function pugBeside(who) {
  return { x: who.x + (who.x > 0 ? -0.95 : 0.95), s: who.s + 0.15 };
}

// Pum do Ezio: de vez em quando ele para, solta um pum e a fumaça verde fica no ar um tempinho.
// co.fart = segundos até o pum (negativo enquanto a fumaça está no ar); quem sorteia é só o host.
// Eventos: 'fartwarn' (vai soltar), 'fart' (soltou), 'fartend'.
export function stepFart(co, people, pug, dt, level, rand, host) {
  const events = [];
  const crew = people.filter((p) => p && Number.isFinite(p.s));
  if (co.fart !== null) {
    const before = co.fart;
    co.fart -= dt;
    if (before > 0 && co.fart <= 0) events.push('fart');
    if (co.fart > 0 && !crew.some((p) => p.down > 0)) co.pugJob = co.fartAt; // fica paradinho fazendo força
    if (co.fart < -FART_TIME) { co.fart = null; co.fartAt = null; events.push('fartend'); }
    return events;
  }
  if (!host || !crew.length || !pug) return events;
  if (co.fartCool === null) co.fartCool = 25 + rand() * 20;
  const me = crew[0];
  const calm = co.stuck === null && co.pee === null && co.pugAway === null && co.aval === null && co.wind === null
    && !crew.some((p) => p.down > 0) && crew.some((p) => near(p, pug, 4))
    && !level.camps.some((c) => Math.abs(c.s - me.s) < 12) && me.s < level.length - 15
    && !level.gates.some((g) => !co.open.has(g.id) && me.s > g.s0 - 4 && me.s < g.s1 + 2);
  if (!calm) return events;
  co.fartCool -= dt;
  if (co.fartCool <= 0) {
    co.fart = FART_WARN;
    co.fartAt = { x: pug.x, s: pug.s };
    co.fartCool = 45 + rand() * 30;
    events.push('fartwarn');
  }
  return events;
}

// Está dentro da fumaça verde?
export function inFart(co, p) {
  return co.fart !== null && co.fart <= 0 && !!co.fartAt && near(p, co.fartAt, FART_R);
}

// Junta o que o outro tablet já abriu/coletou. Aceita só ids válidos.
export function mergeCoop(co, level, openIds, itemIds, fedIds, drunkIds, peedIds) {
  for (const id of peedIds || []) if (Number.isInteger(id) && id >= 0 && id < (level.peeSpots || []).length) co.peed.add(id);
  for (const id of drunkIds || []) if (Number.isInteger(id) && id >= 0 && id < level.wells.length) co.drunk.add(id);
  for (const id of fedIds || []) if (Number.isInteger(id) && id >= 0 && id < level.pugStops.length) { co.fed.add(id); co.eaten.add(id); }
  for (const id of openIds || []) if (Number.isInteger(id) && id >= 0 && id < level.gates.length && level.gates[id].kind !== 'ponte') co.open.add(id);
  for (const id of itemIds || []) {
    if (!Number.isInteger(id) || id < 0 || id >= level.items.length || co.items.has(id)) continue;
    co.items.add(id);
    if (level.items[id].kind === 'marsh') co.fast = FAST_TIME; // o parceiro comeu: os dois correm
  }
}

// Quantos itens de cada tipo foram coletados na etapa que termina no acampamento dado.
export function campHarvest(co, level, campIndex) {
  const st = level.stages[campIndex];
  const out = { lenha: 0, fruta: 0, espeto: 0, total: 0 };
  if (!st) return out;
  for (const it of level.items) {
    if (it.kind === 'marsh' || it.s < st.start || it.s >= st.end) continue;
    out.total++;
    if (co.items.has(it.id)) out[it.kind]++;
  }
  out.espeto = treatsLeft(co, level, st); // o que o pug comeu não vai para o jantar
  return out;
}

// Avalanche: na neve, de vez em quando. Quem sorteia é só o dono da sala (host); o outro recebe o aviso.
// co.aval = segundos até a neve chegar (negativo enquanto ela passa); null = sem avalanche.
// Também sorteia a ventania (co.wind, mesma ideia). Eventos: 'avalanche'/'avalhit' e 'wind'/'windhit'.
export function stepAvalanche(co, me, dt, level, rand, host) {
  const events = [];
  if (co.aval !== null) {
    const before = co.aval;
    co.aval -= dt;
    if (before > 0 && co.aval <= 0) events.push('avalhit');
    if (co.aval < -2.5) co.aval = null;
    return events;
  }
  if (co.wind !== null) {
    const before = co.wind;
    co.wind -= dt;
    if (before > 0 && co.wind <= 0) events.push('windhit');
    if (co.wind < -WIND_GUST) co.wind = null;
    return events;
  }
  if (!host) return events;
  const biome = stageAt(level, Math.min(me.s, level.length - 0.01)).biome;
  if (biome !== 'neve') { co.avalCool = null; return events; }
  if (co.avalCool === null) co.avalCool = 3 + rand() * 4;
  // não começa perto de acampamento, do cume, nem no meio de um desafio de dupla
  const calm = me.down > 0 || co.stuck !== null || me.s > level.length - 15 || level.camps.some((cp) => Math.abs(cp.s - me.s) < 12)
    || level.gates.some((g) => !co.open.has(g.id) && me.s > g.s0 - 4 && me.s < g.s1 + 2);
  if (calm) return events;
  co.avalCool -= dt;
  if (co.avalCool <= 0) {
    if (rand() < WIND_CHANCE) { co.wind = WIND_WARN; events.push('wind'); }
    else { co.aval = AVAL_WARN; events.push('avalanche'); }
    co.avalCool = 11 + rand() * 8;
  }
  return events;
}

// Na hora que a neve chega: está protegido quem está juntinho do parceiro.
export function avalSafe(me, partner) {
  return !!partner && Math.hypot(partner.x - me.x, partner.s - me.s) <= HUG_RANGE;
}
