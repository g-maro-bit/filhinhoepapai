// Cenário da montanha, montado a partir dos dados da trilha.
// Jogo (x, s, y) vira mundo (x, y, -s).
import * as THREE from '../vendor/three.module.js';
import { TRAIL_HALF, heightAt, critterX, stageAt, mulberry32, centerX, centerSlope } from './level.js';
import { makeCritter } from './characters.js';

const FLAT_HALF = 8; // faixa plana em volta da trilha, onde ficam água e acampamentos

const BIOMES = {
  grama: { ground: 0x6fae4f, trail: 0xc9a36b, sky: 0x9fd3f5, tree: 0x2f7d3b, trees: 0.7, rocks: 0.1, wall: 0.35, fog: [38, 115] },
  floresta: { ground: 0x3d7a3c, trail: 0x9c7a50, sky: 0x86b3a8, tree: 0x18552b, trees: 1.3, rocks: 0.1, wall: 1, fog: [14, 62] },
  pedra: { ground: 0x9a9a8c, trail: 0xb9a98a, sky: 0xa9cfe6, tree: 0x4d7a4a, trees: 0.2, rocks: 0.8 },
  neve: { ground: 0xeef3f7, trail: 0xcfd8dc, sky: 0xc9e2f2, tree: 0xdfeee6, trees: 0.35, rocks: 0.4 },
  cume: { ground: 0xffffff, trail: 0xd9e2e8, sky: 0xd8ecf8, tree: 0xe6f2ee, trees: 0.08, rocks: 0.6 },
};

// Junta muitas formas em uma malha só (uma chamada de desenho), com cor por vértice.
class Batch {
  constructor() { this.pos = []; this.col = []; this.m = new THREE.Matrix4(); this.c = new THREE.Color(); }
  add(geo, color, x, y, z, { ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    this.m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(this.m);
    const p = g.getAttribute('position').array;
    this.c.set(color);
    for (let i = 0; i < p.length; i += 3) {
      this.pos.push(p[i], p[i + 1], p[i + 2]);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
    g.dispose();
  }
  quad(a, b, c, d, color) {
    this.c.set(color);
    for (const v of [a, b, c, a, c, d]) {
      this.pos.push(v[0], v[1], v[2]);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
  }
  // quadrilátero com uma cor em cada canto (THREE.Color)
  quadC(a, b, c, d, [ca, cb, cc, cd]) {
    const vs = [a, b, c, a, c, d], cs = [ca, cb, cc, ca, cc, cd];
    vs.forEach((v, i) => { this.pos.push(v[0], v[1], v[2]); this.col.push(cs[i].r, cs[i].g, cs[i].b); });
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return new THREE.Mesh(g, material || new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  }
}

// Vários Batch, um por pedaço da trilha: só os pedaços perto do jogador são desenhados.
class Chunks {
  constructor(size = 60) { this.size = size; this.map = new Map(); }
  at(z) { const k = Math.floor(-z / this.size); if (!this.map.has(k)) this.map.set(k, new Batch()); return this.map.get(k); }
  add(geo, color, x, y, z, o) { this.at(z).add(geo, color, x, y, z, o); }
  quad(a, b, c, d, color) { this.at(a[2]).quad(a, b, c, d, color); }
  quadC(a, b, c, d, colors) { this.at(a[2]).quadC(a, b, c, d, colors); }
  mesh(material) {
    const group = new THREE.Group();
    for (const [k, b] of this.map) { const m = b.mesh(material); m.userData.s = (k + 0.5) * this.size; group.add(m); }
    return group;
  }
}

function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const WIND_SHOW = 3; // o vento começa a aparecer um pouco antes da rajada

export function buildWorld(scene, level) {
  const H = (s) => heightAt(level, Math.min(Math.max(s, 0), level.length));
  const C = (s) => centerX(level, s); // meio da trilha no mundo
  const biomeAt = (s) => BIOMES[stageAt(level, Math.min(Math.max(s, 0), level.length - 0.01)).biome];
  const sideY = (x, s) => {
    const ax = Math.abs(x);
    if (ax <= FLAT_HALF) return 0;
    const n = hash(Math.round(x), Math.round(s)) * 1.6;
    return x < 0 ? (ax - FLAT_HALF) * 0.85 + n : -(ax - FLAT_HALF) * 0.45 + n * 0.6;
  };

  // --- chão ---
  const land = new Chunks();
  const iceCuts = level.streams.filter((x) => x.ice).map((x) => [x.s0, x.s1]);
  const xs = [-44, -26, -15, -FLAT_HALF, -TRAIL_HALF - 0.2, TRAIL_HALF + 0.2, FLAT_HALF, 15, 26, 44];
  const STEP = 1;
  const EPS = 1e-4;
  for (let s = -24; s < level.length + 30; s += STEP) {
    const b = biomeAt(s + 0.5);
    const ya = H(s), yb = H(s + STEP - EPS); // antes de um degrau, a fatia termina na altura de baixo
    const step = H(s + STEP) - yb;
    if (step > 0.5) {
      // paredão do degrau
      for (let i = 0; i < xs.length - 1; i++) {
        const x0 = xs[i], x1 = xs[i + 1], z = -(s + STEP), c = C(s + STEP);
        land.quad([c + x0, yb + sideY(x0, s + STEP), z], [c + x1, yb + sideY(x1, s + STEP), z],
          [c + x1, yb + step + sideY(x1, s + STEP), z], [c + x0, yb + step + sideY(x0, s + STEP), z], i % 2 ? 0x7d7468 : 0x8a8176);
      }
    }
    for (let i = 0; i < xs.length - 1; i++) {
      const x0 = xs[i], x1 = xs[i + 1];
      const trail = i === 4;
      const shade = trail ? 1 : 0.92 + hash(i, s) * 0.16;
      const color = new THREE.Color(trail ? b.trail : b.ground).multiplyScalar(shade);
      if (i >= 3 && i <= 5 && iceCuts.some(([u, v]) => u < s + STEP && v > s)) {
        // fatia cortada pelo fosso de gelo: só o chão que fica fora do buraco
        let parts = [[s, s + STEP - EPS]];
        for (const [u, v] of iceCuts) parts = parts.flatMap(([a, c]) => (v <= a || u >= c ? [[a, c]] : [[a, u], [v, c]].filter(([p, q]) => q - p > 0.01)));
        for (const [a, c] of parts) {
          land.quad([C(a) + x0, H(a) + sideY(x0, s), -a], [C(a) + x1, H(a) + sideY(x1, s), -a],
            [C(c) + x1, H(c) + sideY(x1, s), -c], [C(c) + x0, H(c) + sideY(x0, s), -c], color);
        }
        continue;
      }
      land.quad(
        [C(s) + x0, ya + sideY(x0, s), -s], [C(s) + x1, ya + sideY(x1, s), -s],
        [C(s + STEP) + x1, yb + sideY(x1, s + STEP), -(s + STEP)], [C(s + STEP) + x0, yb + sideY(x0, s + STEP), -(s + STEP)], color,
      );
    }
  }
  const chunked = [land.mesh()];
  scene.add(chunked[0]);

  // --- objetos parados ---
  const props = new Chunks();
  const backdrop = new Batch();
  const cone = (r, h, seg) => new THREE.ConeGeometry(r, h, seg);
  const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  for (const log of level.logs) {
    const r = log.h / 2 + 0.05;
    const y = H(log.s) + r - 0.05;
    props.add(new THREE.CylinderGeometry(r, r, TRAIL_HALF * 2 + 1.2, 7), 0x7a4e2a, C(log.s), y, -log.s, { rz: Math.PI / 2 });
    props.add(new THREE.CylinderGeometry(0.07, 0.1, 0.7, 5), 0x5d3b1f, C(log.s) + 1.4, y + r + 0.1, -log.s, { rz: 0.6 });
    props.add(new THREE.CylinderGeometry(0.06, 0.09, 0.6, 5), 0x5d3b1f, C(log.s) - 1.8, y + r + 0.05, -log.s, { rz: -0.8 });
  }

  const water = new Chunks();
  // Água: facetas com cor de raso nas beiradas e fundo no meio, espuma nas margens e barro em volta.
  const DEEP = new THREE.Color(0x2a74b8), SHALLOW = new THREE.Color(0x6fcbe0), FOAM = new THREE.Color(0xeef9fc);
  const wcol = (x, s) => SHALLOW.clone().lerp(DEEP, Math.min(1, Math.max(0, 1 - Math.abs(x) / (TRAIL_HALF + 2.5)) * 0.9 + (hash(Math.round(x * 2), Math.round(s * 2)) - 0.5) * 0.25));
  const wy = (x, s, edge) => H(s) + 0.12 + (edge ? 0 : (hash(Math.round(x * 2) + 7, Math.round(s * 2)) - 0.5) * 0.07);
  // Fosso de gelo (na neve): um buracão com paredes de gelo e fundo escuro.
  const ICE_TOP = new THREE.Color(0xd8f1fa), ICE_DEEP = new THREE.Color(0x3d7fa6), ICE_BOTTOM = new THREE.Color(0x0f2236);
  const iceQuad = (p, q, r, t, cs) => { props.quadC(p, q, r, t, cs); props.quadC(t, r, q, p, [cs[3], cs[2], cs[1], cs[0]]); };
  for (const st of level.streams.filter((x) => x.ice)) {
    const xl = -FLAT_HALF, xr = FLAT_HALF, depth = 5;
    const slices = Math.max(2, Math.ceil((st.s1 - st.s0) / 0.8));
    for (let i = 0; i < slices; i++) {
      const a = st.s0 + ((st.s1 - st.s0) * i) / slices, b = st.s0 + ((st.s1 - st.s0) * (i + 1)) / slices;
      iceQuad([C(a) + xl, H(a) - depth, -a], [C(a) + xr, H(a) - depth, -a], [C(b) + xr, H(b) - depth, -b], [C(b) + xl, H(b) - depth, -b], [ICE_BOTTOM, ICE_BOTTOM, ICE_BOTTOM, ICE_BOTTOM]);
    }
    // paredes de gelo nas laterais do buraco
    for (const x of [xl, xr]) {
      for (let i = 0; i < slices; i++) {
        const a = st.s0 + ((st.s1 - st.s0) * i) / slices, b = st.s0 + ((st.s1 - st.s0) * (i + 1)) / slices;
        iceQuad([C(a) + x, H(a), -a], [C(b) + x, H(b), -b], [C(b) + x, H(b) - depth, -b], [C(a) + x, H(a) - depth, -a], [ICE_TOP, ICE_TOP, ICE_BOTTOM, ICE_BOTTOM]);
      }
    }
    // paredes de gelo nas duas beiradas (a de baixo e a de cima)
    for (const e of [st.s0, st.s1]) {
      for (let j = 0; j < 10; j++) {
        const xa = xl + ((xr - xl) * j) / 10, xb = xl + ((xr - xl) * (j + 1)) / 10;
        const top = H(e) + 0.02, jag = (hash(j, Math.round(e)) - 0.5) * 0.4;
        iceQuad([C(e) + xa, top, -e], [C(e) + xb, top, -e], [C(e) + xb, top - depth, -e + jag], [C(e) + xa, top - depth, -e + jag], [ICE_TOP, ICE_TOP, ICE_BOTTOM, ICE_BOTTOM]);
        iceQuad([C(e) + xa, top - 1.2, -e - 0.01], [C(e) + xb, top - 1.2, -e - 0.01], [C(e) + xb, top - 2.2, -e - 0.01], [C(e) + xa, top - 2.2, -e - 0.01], [ICE_DEEP, ICE_DEEP, ICE_DEEP, ICE_DEEP]);
      }
      // montinhos de neve e pingentes na beirada
      for (let k = 0; k < 9; k++) {
        const px = xl + 0.5 + hash(k, Math.round(e * 10)) * (xr - xl - 1), r = 0.2 + hash(k + 4, Math.round(e)) * 0.25;
        props.add(new THREE.IcosahedronGeometry(r, 0), 0xffffff, C(e) + px, H(e) + r * 0.4, -e + (e === st.s0 ? 0.25 : -0.25));
        props.add(new THREE.ConeGeometry(0.09, 0.6, 4), 0xcfeefa, C(e) + px + 0.3, H(e) - 0.3, -e, { rx: Math.PI });
      }
    }
    // corrimão de corda na ponte
    for (const side of [-1, 1]) {
      const bx = st.bridge.x + side * (st.bridge.half + 0.1);
      for (const e of [st.s0 - 0.4, st.s1 + 0.4]) props.add(boxG(0.14, 1.1, 0.14), 0x6b4423, C(e) + bx, H(e) + 0.55, -e);
      const n = Math.ceil(st.s1 - st.s0 + 0.8);
      for (let i = 0; i < n; i++) {
        const a = st.s0 - 0.4 + ((st.s1 - st.s0 + 0.8) * i) / n, b = st.s0 - 0.4 + ((st.s1 - st.s0 + 0.8) * (i + 1)) / n;
        const sag = (u) => 0.95 - Math.sin(u * Math.PI) * 0.25, ua = i / n, ub = (i + 1) / n;
        props.quad([C(a) + bx - 0.03, H(a) + sag(ua), -a], [C(a) + bx + 0.03, H(a) + sag(ua), -a], [C(b) + bx + 0.03, H(b) + sag(ub), -b], [C(b) + bx - 0.03, H(b) + sag(ub), -b], 0xc9a25e);
      }
    }
  }
  // tábuas da ponte (rio ou fosso de gelo)
  for (const st of level.streams) {
    const y0 = H(st.s0) + 0.05, y1 = H(st.s1) + 0.05;
    if (st.bridge) {
      // ponte de tábuas, uma a uma, acompanhando a curva
      const tilt = Math.atan2(y1 - y0, st.s1 - st.s0);
      for (let s = st.s0 - 0.5, i = 0; s <= st.s1 + 0.5; s += 0.62, i++) {
        props.add(boxG(st.bridge.half * 2 + 0.3, 0.16, 0.5), i % 2 ? 0x8a5a2b : 0x7a4e2a, C(s) + st.bridge.x, H(s) + 0.1, -s, { rx: tilt });
      }
    }
  }
  // Pocinhos de água na neve
  const wellWater = [];
  for (const wl of level.wells) {
    const x = C(wl.s) + wl.x, y = H(wl.s), z = -wl.s;
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2, r = 0.22 + hash(k, wl.id + 50) * 0.12;
      props.add(new THREE.IcosahedronGeometry(r, 0), 0x8d8f92, x + Math.cos(ang) * 0.95, y + r * 0.5, z + Math.sin(ang) * 0.95);
    }
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.85, 12), new THREE.MeshPhongMaterial({ color: 0x3f9fdc, shininess: 100, specular: 0xbfe8ff }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, y + 0.08, z);
    scene.add(pool);
    wellWater.push({ wl, pool });
  }
  for (const st of level.streams.filter((x) => !x.ice)) {
    const y0 = H(st.s0) + 0.05, y1 = H(st.s1) + 0.05;
    const slices = Math.max(2, Math.ceil((st.s1 - st.s0) / 0.6));
    const cols = 12, x0 = -TRAIL_HALF - 2.5, x1 = TRAIL_HALF + 2.5;
    for (let i = 0; i < slices; i++) {
      const a = st.s0 + ((st.s1 - st.s0) * i) / slices, b = st.s0 + ((st.s1 - st.s0) * (i + 1)) / slices;
      const ca = C(a), cb = C(b);
      // a água que escorre morro abaixo, para fora da trilha
      water.quadC([ca - 15, H(a) + 0.45, -a], [ca + x0, H(a) + 0.12, -a], [cb + x0, H(b) + 0.12, -b], [cb - 15, H(b) + 0.45, -b], [SHALLOW, SHALLOW, SHALLOW, SHALLOW]);
      water.quadC([ca + x1, H(a) + 0.12, -a], [ca + FLAT_HALF + 6, H(a) - 2.6, -a], [cb + FLAT_HALF + 6, H(b) - 2.6, -b], [cb + x1, H(b) + 0.12, -b], [SHALLOW, DEEP, DEEP, SHALLOW]);
      for (let j = 0; j < cols; j++) {
        const xa = x0 + ((x1 - x0) * j) / cols, xb = x0 + ((x1 - x0) * (j + 1)) / cols;
        const ea = i === 0, eb = i === slices - 1;
        water.quadC([ca + xa, wy(xa, a, ea), -a], [ca + xb, wy(xb, a, ea), -a], [cb + xb, wy(xb, b, eb), -b], [cb + xa, wy(xa, b, eb), -b],
          [ea ? FOAM : wcol(xa, a), ea ? FOAM : wcol(xb, a), eb ? FOAM : wcol(xb, b), eb ? FOAM : wcol(xa, b)]);
      }
    }
    // barro e pedrinhas nas duas margens
    for (const [e, dir] of [[st.s0, -1], [st.s1, 1]]) {
      const f = e + dir * 0.45;
      props.quad([C(e) + x0, H(e) + 0.1, -e], [C(e) + x1, H(e) + 0.1, -e], [C(f) + x1, H(f) + 0.1, -f], [C(f) + x0, H(f) + 0.1, -f], 0x8f7650);
      for (let k = 0; k < 7; k++) {
        const px = x0 + 0.4 + hash(k, Math.round(e * 10)) * (x1 - x0 - 0.8), ps = e + dir * (0.1 + hash(k + 3, Math.round(e * 10)) * 0.3), r = 0.08 + hash(k + 9, Math.round(e)) * 0.12;
        props.add(new THREE.IcosahedronGeometry(r, 0), 0x9a978e, C(ps) + px, H(ps) + r * 0.5, -ps);
      }
    }
    for (const stone of st.stones) {
      props.add(new THREE.CylinderGeometry(stone.r * 0.98, stone.r * 1.05, 0.3, 7), 0x8f8f86, C(stone.s) + stone.x, H(stone.s) + 0.1, -stone.s, { ry: hash(stone.s, 3) * 3 });
    }

  }
  // --- desafios de dupla e itens (peças que se mexem ficam soltas) ---
  const solid = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const plates = [], doors = [], boulders = [], decks = [], ropes = [];
  const addPlate = (g, i) => {
    const pl = g.plates[i];
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.14, 10), solid(0xd23b3b));
    mesh.position.set(C(pl.s) + pl.x, H(pl.s) + 0.07, -pl.s);
    scene.add(mesh);
    plates.push({ key: g.id + ':' + i, mesh, y: mesh.position.y });
  };
  for (const g of level.gates) {
    const y = H(g.wall ?? g.gap[0]);
    if (g.kind === 'botoes') {
      addPlate(g, 0); addPlate(g, 1);
      const cx = C(g.wall);
      for (const side of [-1, 1]) props.add(boxG(0.35, 2.4, 0.35), 0x5d3b1f, cx + side * (TRAIL_HALF + 0.3), y + 1.2, -g.wall);
      const bars = new THREE.Group();
      for (const h of [0.5, 1.1, 1.7]) {
        const bar = new THREE.Mesh(boxG(TRAIL_HALF * 2 + 0.4, 0.3, 0.16), solid(0x9a6a3a));
        bar.position.y = h;
        bars.add(bar);
      }
      bars.position.set(cx, y, -g.wall);
      scene.add(bars);
      doors.push({ g, mesh: bars, y });
    } else if (g.kind === 'pedra') {
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 0), solid(0x86867e));
      mesh.scale.set(1.9, 1, 1);
      scene.add(mesh);
      boulders.push({ g, mesh, x: C(g.wall + 1), y: y + 1.3, roll: 0 });
    } else if (g.kind === 'pug') {
      for (const spot of g.spots) {
        const bx = C(spot.s) + Math.sign(spot.x) * (TRAIL_HALF + 0.7);
        for (const [dx, dz, r] of [[0, 0, 0.8], [0.6, 0.4, 0.55], [-0.5, -0.5, 0.6]]) props.add(new THREE.IcosahedronGeometry(r, 0), 0x2f7d3b, bx + dx, H(spot.s) + r * 0.6, -spot.s + dz);
        for (const [dx, dz] of [[0.3, 0.2], [-0.4, 0.5], [0.1, -0.4]]) props.add(new THREE.IcosahedronGeometry(0.12, 0), 0xe53935, bx + dx, H(spot.s) + 0.9, -spot.s + dz);
      }
    } else if (g.kind === 'ponte') {
      addPlate(g, 0); addPlate(g, 1);
      const [g0, g1] = g.gap;
      for (let i = 0; i < 5; i++) {
        const a = g0 + ((g1 - g0) * i) / 5, b = g0 + ((g1 - g0) * (i + 1)) / 5;
        water.quad([C(a) - 15, H(a) + 0.46, -a], [C(a) + FLAT_HALF + 6, H(a) - 2.5, -a], [C(b) + FLAT_HALF + 6, H(b) - 2.5, -b], [C(b) - 15, H(b) + 0.46, -b], 0x2c6fb8);
        water.quad([C(a) - FLAT_HALF, H(a) + 0.06, -a], [C(a) + FLAT_HALF, H(a) + 0.06, -a], [C(b) + FLAT_HALF, H(b) + 0.06, -b], [C(b) - FLAT_HALF, H(b) + 0.06, -b], 0x2f7fd0);
      }
      const deck = new THREE.Group();
      const len = g1 - g0 + 0.6;
      for (let d = 0.3, i = 0; d < len; d += 0.62, i++) {
        const plank = new THREE.Mesh(boxG(TRAIL_HALF * 2 - 0.2, 0.16, 0.5), solid(i % 2 ? 0x8a5a2b : 0x7a4e2a));
        plank.position.set(0, 0, -d);
        deck.add(plank);
      }
      deck.position.set((C(g0) + C(g1)) / 2, H(g0) + 0.14, -g0 + 0.3);
      scene.add(deck);
      decks.push({ g, mesh: deck, flat: Math.atan2(H(g1) - H(g0), g1 - g0), angle: 1.2 });
      for (const side of [-1, 1]) props.add(boxG(0.3, 1.6, 0.3), 0x5d3b1f, C(g0) + side * TRAIL_HALF, H(g0) + 0.8, -g0 + 0.4);
    } else {
      // degrau: estaca lá em cima e a corda que desce quando alguém chega
      const top = H(g.wall);
      let anchor = null;
      if (g.rapel) {
        // rapel: âncora de metal presa na rocha (aparece enquanto o Filhinho martela) e corda laranja
        anchor = new THREE.Group();
        anchor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.5, 6), solid(0x9aa3ab)));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 5, 10), solid(0xc0c6cc));
        ring.position.y = 0.3;
        anchor.add(ring);
        const clip = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 4, 8), solid(0xff7a1a));
        clip.position.set(0, 0.2, 0.1);
        clip.rotation.y = Math.PI / 2;
        anchor.add(clip);
        anchor.position.set(C(g.wall) + 0.9, top + 0.15, -g.wall - 0.35);
        anchor.visible = false;
        scene.add(anchor);
        props.add(new THREE.IcosahedronGeometry(0.35, 0), 0x8a8176, C(g.wall) + 0.9, top + 0.05, -g.wall - 0.4); // pedra onde a âncora entra
      } else {
        props.add(boxG(0.22, 0.9, 0.22), 0x5d3b1f, C(g.spot.s) + g.spot.x + 0.9, top + 0.45, -g.wall - 0.5);
      }
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, g.h + 0.5, 5), solid(g.rapel ? 0xff7a1a : 0xd9b98a));
      rope.position.set(C(g.wall) + 0.9, top - g.h / 2 + 0.2, -g.wall + 0.12);
      rope.visible = false;
      scene.add(rope);
      ropes.push({ g, mesh: rope, anchor });
    }
  }
  // avalanche: uma onda de bolas de neve que desce a trilha
  const avalanche = new THREE.Group();
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const r = 0.9 + ((i * 7) % 5) * 0.35;
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), snowMat);
    ball.userData = { x: -15 + (i % 13) * 2.5 + (i > 12 ? 1.2 : 0), dz: i > 12 ? 2.6 : 0, r, spin: 2 + (i % 4) };
    avalanche.add(ball);
  }
  avalanche.visible = false;
  scene.add(avalanche);
  // barraca rápida da ventania
  // fumaça verde do pum do Ezio
  const fartCloud = new THREE.Group();
  const fartMat = new THREE.MeshLambertMaterial({ color: 0x8bd94a, transparent: true, opacity: 0.5, depthWrite: false, flatShading: true });
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), fartMat);
    m.userData = { a: (i / 14) * Math.PI * 2 + hash(i, 3), r: 0.25 + hash(i, 5) * 0.75, h: 0.2 + hash(i, 7) * 1.1, z: 0.35 + hash(i, 9) * 0.45 };
    fartCloud.add(m);
  }
  fartCloud.visible = false;
  scene.add(fartCloud);
  const quickTent = new THREE.Group();
  const tentBody = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.9, 4), new THREE.MeshLambertMaterial({ color: 0xf2a33a, flatShading: true }));
  tentBody.rotation.y = Math.PI / 4;
  tentBody.position.y = 0.95;
  const tentDoor = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 3), new THREE.MeshLambertMaterial({ color: 0x2a211c, flatShading: true }));
  tentDoor.position.set(0, 0.5, 0.95);
  quickTent.add(tentBody, tentDoor);
  quickTent.visible = false;
  scene.add(quickTent);
  // riscos brancos do vento descendo a montanha
  const gusts = new THREE.Group();
  const gustMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
  for (let i = 0; i < 46; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2.6), gustMat);
    m.userData = { x: ((i * 37) % 25) - 12.5, y: 0.4 + ((i * 13) % 9) * 0.5, phase: (i * 7.3) % 50 };
    gusts.add(m);
  }
  gusts.visible = false;
  scene.add(gusts);
  // buracos cavados para se proteger da avalanche
  const holes = [0, 1, 2].map(() => {
    const grp = new THREE.Group();
    const pit = new THREE.Mesh(new THREE.CircleGeometry(0.95, 10), new THREE.MeshBasicMaterial({ color: 0x39424f }));
    pit.rotation.x = -Math.PI / 2;
    pit.position.y = 0.04;
    grp.add(pit);
    for (let i = 0; i < 8; i++) {
      const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3 + (i % 3) * 0.08, 0), snowMat);
      lump.position.set(Math.cos(i * 0.785) * 1.05, 0.12, Math.sin(i * 0.785) * 1.05);
      grp.add(lump);
    }
    grp.visible = false;
    scene.add(grp);
    return grp;
  });
  const itemGeo = {
    lenha: () => { const grp = new THREE.Group(); for (const [dx, dy, rz] of [[-0.14, 0, 0.1], [0.14, 0, -0.1], [0, 0.2, 0]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 6), solid(0x8a5a2b)); m.rotation.set(Math.PI / 2, 0, rz); m.position.set(dx, dy, 0); grp.add(m); } return grp; },
    fruta: () => { const grp = new THREE.Group(); grp.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), solid(0xe53935))); const leaf = new THREE.Mesh(boxG(0.2, 0.05, 0.1), solid(0x3ba55d)); leaf.position.set(0.08, 0.28, 0); leaf.rotation.z = 0.5; grp.add(leaf); return grp; },
  };
  itemGeo.espeto = () => {
    const grp = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 5), solid(0xd9b98a));
    grp.add(stick);
    [0x9c4a2a, 0xe0b23a, 0x9c4a2a, 0xd9412f].forEach((color, i) => { const m = new THREE.Mesh(boxG(0.2, 0.15, 0.2), solid(color)); m.position.y = -0.22 + i * 0.19; m.rotation.y = i; grp.add(m); });
    grp.rotation.z = 0.5;
    return grp;
  };
  itemGeo.marsh = () => {
    const grp = new THREE.Group();
    const puff = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), solid(0xfffaf2));
    const toast = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.07, 10), solid(0xf2c9a0));
    toast.position.y = 0.12;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 5), solid(0x8a5a2b));
    stick.position.y = -0.4;
    grp.add(puff, toast, stick);
    grp.rotation.z = 0.35;
    return grp;
  };
  const items = level.items.map((it) => {
    const mesh = itemGeo[it.kind]();
    const lift = it.kind === 'lenha' ? 0.22 : 0.6;
    mesh.position.set(C(it.s) + it.x, H(it.s) + lift, -it.s);
    if (it.kind === 'lenha') {
      // deitada no chão, com uma moita (ou monte de neve) na frente: só aparece chegando perto
      mesh.rotation.y = it.id;
      const side = Math.sign(it.x), tint = biomeAt(it.s).tree;
      for (const [ds, dx, r] of [[-0.9, 0.3, 0.75], [-0.6, -0.5, 0.55], [-1.1, -0.2, 0.5]]) props.add(new THREE.IcosahedronGeometry(r, 0), tint, C(it.s + ds) + it.x + side * dx, H(it.s + ds) + r * 0.55, -(it.s + ds), { sy: 0.85 });
    }
    scene.add(mesh);
    return { it, mesh, y: H(it.s) + lift };
  });

  const waterMesh = water.mesh(new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.9, flatShading: true, shininess: 90, specular: 0x9fd8ff }));
  const rippleGeo = new THREE.PlaneGeometry(0.75, 0.07);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 });
  const ripples = [];
  for (const st of level.streams.filter((x) => !x.ice)) {
    for (let k = 0; k < 9; k++) {
      const m = new THREE.Mesh(rippleGeo, rippleMat);
      m.userData = { s: st.s0 + 0.35 + hash(k, Math.round(st.s0)) * (st.s1 - st.s0 - 0.7), ph: hash(k + 5, Math.round(st.s0)) * 20, sp: 1.1 + hash(k + 11, Math.round(st.s0)) * 1.2 };
      m.visible = false;
      scene.add(m);
      ripples.push(m);
    }
  }
  scene.add(waterMesh);
  chunked.push(waterMesh);

  // --- acampamentos ---
  const flames = [];
  const tentColors = [0xe2572b, 0x2b8fe2, 0xe2b12b, 0x8e44ad, 0xd23b3b];
  for (const camp of level.camps) {
    const y = H(camp.s), z = -camp.s;
    const last = camp.index === level.camps.length - 1;
    props.add(cone(1.6, 1.8, 4), tentColors[camp.index], -5.6, y + 0.9, z - 0.5, { ry: Math.PI / 4 });
    props.add(cone(0.6, 1.0, 3), 0x2a211c, -5.0, y + 0.5, z + 0.35, { ry: 0.2 });
    for (const a of [0.4, 2.0, 3.6]) props.add(boxG(0.9, 0.14, 0.16), 0x6b4423, 5.2, y + 0.1, z, { ry: a });
    for (let k = 0; k < 6; k++) props.add(new THREE.IcosahedronGeometry(0.16, 0), 0x8f8f86, 5.2 + Math.cos(k) * 0.65, y + 0.08, z + Math.sin(k) * 0.65);
    const flame = new THREE.Mesh(cone(0.28, 0.8, 5), new THREE.MeshBasicMaterial({ color: 0xffa726 }));
    flame.position.set(5.2, y + 0.55, z);
    scene.add(flame);
    flames.push(flame);
    props.add(boxG(0.14, 1.5, 0.14), 0x6b4423, TRAIL_HALF + 0.8, y + 0.75, z + 1);
    props.add(boxG(1.1, 0.5, 0.1), 0xf3e2b3, TRAIL_HALF + 0.8, y + 1.4, z + 1.06);
    for (const side of [-1, 1]) props.add(boxG(1.6, 0.35, 0.4), 0x7a4e2a, 5.2 + side * 1.7, y + 0.18, z + side * 0.8, { ry: side * 0.5 });
    if (last) {
      props.add(new THREE.CylinderGeometry(0.07, 0.07, 4.2, 6), 0xdddddd, 0, y + 2.1, z - 4);
      props.add(cone(2.6, 0.5, 8), 0xf7fbff, 0, y + 0.2, z - 4);
    }
  }
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9, 6, 1), new THREE.MeshBasicMaterial({ color: 0xe53935, side: THREE.DoubleSide }));
  flag.position.set(0.82, H(level.summit) + 3.7, -level.summit - 4);
  scene.add(flag);
  const flagBase = flag.geometry.getAttribute('position').array.slice();

  // --- decoração: árvores e pedras, sempre fora da trilha ---
  const rand = mulberry32(777);
  for (let s = -18; s < level.length + 24; s += 1.6) {
    const b = biomeAt(s);
    const nearCamp = level.camps.some((c) => s > c.s - 17 && s < c.s + 7); // clareira: as câmeras das cenas ficam aqui
    for (const side of [-1, 1]) {
      const r = rand(), far = rand();
      const off = side * (5.6 + far * far * 26);
      const x = C(s) + off;
      if (nearCamp && Math.abs(off) < 15) continue;
      if (level.cave && side < 0 && (Math.abs(s - level.cave.s) < 8 || Math.abs(s - level.cave.exitS) < 8) && Math.abs(off) < 16) continue; // a boca da caverna fica livre
      if (s < 9 && Math.abs(off) < 13) { rand(); continue; }
      const y = H(s) + sideY(off, s) - 0.1, z = -s - rand();
      if (r < b.trees * 0.75) {
        const k = 0.8 + rand() * 0.9;
        props.add(boxG(0.3, 1, 0.3), 0x6b4423, x, y + 0.5 * k, z, { sx: k, sy: k, sz: k });
        for (let i = 0; i < 3; i++) props.add(cone(1.1 - i * 0.25, 1.3, 6), b.tree, x, y + (1.5 + i * 0.75) * k, z, { sx: k, sy: k, sz: k, ry: rand() * 3 });
      } else if (r > 1 - b.rocks * 0.5) {
        const k = 0.4 + rand() * 1.3;
        props.add(new THREE.IcosahedronGeometry(1, 0), 0x8a8a84, x, y + k * 0.4, z, { sx: k, sy: k * 0.8, sz: k, ry: rand() * 3 });
      } else if (r > 0.45 && r < 0.5 && b.trees > 0.3) {
        props.add(new THREE.IcosahedronGeometry(0.5, 0), b.tree, x, y + 0.3, z, { sy: 0.7 });
      }
    }
  }
  // Boca da caverna dos zumbis: um buraco escuro e torto no paredão de pedra, à esquerda da trilha.
  const caveEyes = new THREE.Group();
  const fallingTrees = []; // { pivot, side, delay }
  if (level.cave) {
    const cs = level.cave.s, at = (ds) => C(cs + ds), y0 = H(cs);
    const caveMouth = (ms, turn, eyes) => {
      // tudo num grupo virado para quem vem subindo a trilha (meio de frente, meio de lado)
      const mouth = new THREE.Group();
      mouth.position.set(C(ms) - 4.3, H(ms), -ms);
      mouth.rotation.y = turn;
      scene.add(mouth);
      const rockMat = [0x6e665c, 0x5f584f].map((color) => new THREE.MeshLambertMaterial({ color, flatShading: true }));
      [[0, 1.6, -2.6, 2.8], [-2.1, 1.1, -0.9, 1.6], [2.1, 1.1, -0.9, 1.6], [0, 3.6, -1.2, 1.6], [-1.7, 0.45, 0.2, 0.9], [1.7, 0.45, 0.2, 0.9],
        [-1.2, 2.7, -0.6, 1.0], [1.2, 2.7, -0.6, 1.0], [-3.1, 2, -2.5, 2.3], [3.1, 2, -2.5, 2.3], [0, 3.2, -4.6, 3.3], [-0.7, 0.15, 0.7, 0.35]]
        .forEach(([x, y, z, r], i) => {
          const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rockMat[i % 2]);
          m.position.set(x, y, z);
          m.rotation.set(i, i * 2, 0);
          m.scale.y = 0.92;
          mouth.add(m);
        });
      // o buraco: várias manchas pretas sobrepostas, para a borda ficar irregular
      const dark = new THREE.MeshBasicMaterial({ color: 0x050403 });
      [[0, 1.15, 1.25, 1.3], [0, 1.95, 0.95, 0.75], [0.45, 0.65, 0.8, 0.7], [-0.45, 0.7, 0.85, 0.75], [0.15, 2.35, 0.55, 0.4]].forEach(([x, y, sx, sy], i) => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(1, 9), dark);
        m.scale.set(sx, sy, 1);
        m.position.set(x, y, 0.3 + i * 0.005);
        mouth.add(m);
      });
      if (!eyes) return;
      // olhinhos vermelhos piscando lá dentro
      for (const [x, y] of [[-0.5, 1.3], [0.55, 0.85]]) {
        for (const e of [-0.09, 0.09]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff3b2f }));
          eye.position.set(x + e, y, 0.34);
          caveEyes.add(eye);
        }
      }
      mouth.add(caveEyes);
    };
    caveMouth(cs, 0.9, true);
    caveMouth(level.cave.exitS, 0.5, false); // a saída, logo depois das árvores caídas
    // árvores que caem atravessando a trilha quando alguém chega perto: o caminho fica fechado
    const fs = level.cave.fallenS, fy = H(fs);
    const barkMat = [0x6b4423, 0x5d3b1f].map((color) => new THREE.MeshLambertMaterial({ color, flatShading: true }));
    const leafMat = [0x2f6b35, 0x1f5a2b].map((color) => new THREE.MeshLambertMaterial({ color, flatShading: true }));
    const rootMat = new THREE.MeshLambertMaterial({ color: 0x4a3524, flatShading: true });
    [[-0.5, 0.45, 0.35, 0.45], [0.6, 0.4, -0.3, 0.4], [0.05, 0.9, 0.1, 0.38], [-1.2, 0.32, -0.15, 0.32]].forEach(([ds, y, rot, r], i) => {
      const side = i % 2 ? 1 : -1, len = 16;
      const root = new THREE.Group();
      root.position.set(C(fs + ds) + side * 8.5, fy + y, -(fs + ds));
      root.rotation.y = rot;
      const pivot = new THREE.Group();
      root.add(pivot);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r * 1.15, len, 7), barkMat[i % 2]);
      trunk.position.y = len / 2;
      pivot.add(trunk);
      // copa de pinheiro (em pé) que vira galhada no chão (caída)
      for (let k = 0; k < 5; k++) {
        const cr = 2.1 - k * 0.35;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(cr, 2.4, 7), leafMat[k % 2]);
        leaf.position.y = len * 0.5 + k * 1.7;
        leaf.rotation.y = k;
        pivot.add(leaf);
      }
      for (let k = 0; k < 3; k++) {
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.3, 5), barkMat[0]);
        br.position.set(0.4 * (k % 2 ? 1 : -1), 3 + k * 2, 0);
        br.rotation.z = 0.8 * (k % 2 ? -1 : 1);
        pivot.add(br);
      }
      const clump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), rootMat);
      clump.scale.set(1, 0.5, 1);
      clump.position.y = -0.1;
      pivot.add(clump);
      scene.add(root);
      fallingTrees.push({ pivot, side, delay: i * 0.12 });
    });
    // placa de madeira
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 96;
    const g2 = cv.getContext('2d');
    g2.fillStyle = '#7a4e2a'; g2.fillRect(0, 0, 256, 96);
    g2.fillStyle = '#f4e4c1'; g2.font = 'bold 44px system-ui, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillText('CAVERNA', 128, 40);
    g2.font = 'bold 22px system-ui, sans-serif'; g2.fillStyle = '#ffb3a8'; g2.fillText('cuidado: zumbis!', 128, 78);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv) }));
    board.position.set(at(-3) - 3.1, y0 + 1.35, -(cs - 3));
    board.rotation.y = Math.PI / 2 - 0.5;
    scene.add(board);
    props.add(boxG(0.12, 1.3, 0.12), 0x5d3b1f, at(-3) - 3.15, y0 + 0.65, -(cs - 3));
    // ossinhos na entrada
    for (const [ds, r] of [[-0.8, 0.3], [0.7, -0.6]]) props.add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), 0xece6d6, at(ds) - 3.2, y0 + 0.06, -(cs + ds), { rz: Math.PI / 2, ry: r });
  }
  // árvores do xixi do Ezio, coladas na beira da trilha (com uma pocinha amarela embaixo)
  for (const sp of level.peeSpots || []) {
    const b = biomeAt(sp.s), x = C(sp.s) + sp.treeX, y = H(sp.s), z = -sp.s;
    props.add(boxG(0.34, 1.2, 0.34), 0x6b4423, x, y + 0.6, z);
    for (let i = 0; i < 3; i++) props.add(cone(1.0 - i * 0.22, 1.2, 6), b.tree, x, y + 1.6 + i * 0.7, z, { ry: i });
    props.add(new THREE.CylinderGeometry(0.35, 0.35, 0.02, 10), 0xe8cf4a, x - Math.sign(sp.treeX) * 0.35, y + 0.03, z);
  }
  // floresta fechada: uma parede de árvores altas colada na trilha, e cogumelos no chão
  const fireflySpots = [];
  for (let s = 6; s < level.length; s += 1.1) {
    const b = biomeAt(s);
    if (!b.wall || level.camps.some((c) => s > c.s - 18 && s < c.s + 8)) continue;
    for (const side of [-1, 1]) {
      if (rand() > b.wall) continue;
      if (level.cave && side < 0 && (Math.abs(s - level.cave.s) < 6 || Math.abs(s - level.cave.exitS) < 6)) continue;
      const off = side * (7 + rand() * 4.5);
      const x = C(s) + off, y = H(s) + sideY(off, s) - 0.1, z = -s - rand();
      const k = 1.3 + rand() * 0.9;
      props.add(boxG(0.34, 1.6, 0.34), 0x4a2f1a, x, y + 0.8 * k, z, { sx: k, sy: k, sz: k });
      for (let i = 0; i < 4; i++) props.add(cone(1.25 - i * 0.24, 1.4, 6), i % 2 ? b.tree : 0x1f6a34, x, y + (2 + i * 0.8) * k, z, { sx: k, sy: k, sz: k, ry: rand() * 3 });
      if (b.wall === 1 && rand() < 0.3 && !level.streams.some((st) => s > st.s0 - 1 && s < st.s1 + 1)) {
        const mx = C(s) + side * (3.4 + rand() * 0.9), my = H(s) + sideY(side * 3.6, s);
        props.add(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 5), 0xf4ecd8, mx, my + 0.15, z);
        props.add(cone(0.24, 0.2, 7), rand() < 0.5 ? 0xd9412f : 0x8e5bd1, mx, my + 0.38, z);
      }
      if (b.wall === 1 && rand() < 0.5) fireflySpots.push(C(s) + (rand() * 2 - 1) * 5, H(s) + 0.6 + rand() * 2.4, -s);
    }
  }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.Float32BufferAttribute(fireflySpots, 3));
  const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ color: 0xfff27a, size: 5, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false }));
  scene.add(flies);
  // pico ao fundo, para dar um alvo
  backdrop.add(cone(70, 80, 6), 0x8c97a6, -30, H(level.length) - 8, -level.length - 150);
  backdrop.add(cone(22, 26, 6), 0xffffff, -30, H(level.length) + 45.2, -level.length - 150);
  backdrop.add(cone(50, 55, 5), 0x7c8a99, 60, H(level.length) - 30, -level.length - 110);
  // --- abertura: estrada no pé da montanha, o carro, o tronco do café da manhã ---
  const ROAD_S = -12;
  props.quad([-FLAT_HALF, 0.1, -(ROAD_S - 1.7)], [FLAT_HALF, 0.1, -(ROAD_S - 1.7)], [FLAT_HALF, 0.1, -(ROAD_S + 1.7)], [-FLAT_HALF, 0.1, -(ROAD_S + 1.7)], 0x5d6168);
  for (let x = -FLAT_HALF + 0.4; x < FLAT_HALF - 0.8; x += 1.6) props.quad([x, 0.11, -(ROAD_S - 0.07)], [x + 0.8, 0.11, -(ROAD_S - 0.07)], [x + 0.8, 0.11, -(ROAD_S + 0.07)], [x, 0.11, -(ROAD_S + 0.07)], 0xf2d14a);
  props.add(boxG(2.7, 0.7, 1.3), 0xc0392b, 4.5, 0.66, -ROAD_S - 0.6);
  props.add(boxG(1.4, 0.6, 1.2), 0xd9e6ee, 4.2, 1.31, -ROAD_S - 0.6);
  for (const [dx, dz] of [[-0.85, 0.66], [0.85, 0.66], [-0.85, -0.66], [0.85, -0.66]]) props.add(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 10), 0x222222, 4.5 + dx, 0.36, -ROAD_S - 0.6 + dz, { rx: Math.PI / 2 });
  props.add(new THREE.CylinderGeometry(0.24, 0.27, 2.6, 8), 0x7a4e2a, 0, 0.24, 8.45, { rz: Math.PI / 2 });
  props.add(new THREE.CylinderGeometry(0.12, 0.1, 0.3, 8), 0x2b8fe2, 1.55, 0.6, 8.45); // garrafa térmica
  chunked.push(props.mesh());
  scene.add(chunked[2], backdrop.mesh());

  const opening = new THREE.Group();
  const peak = (x, z, r, h, color) => {
    const rock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), new THREE.MeshLambertMaterial({ color, flatShading: true, fog: false }));
    rock.position.set(x, h / 2 - 12, z);
    const snow = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.34, 7), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, fog: false }));
    snow.position.set(x, h - 12 - h * 0.17 + 0.3, z);
    opening.add(rock, snow);
  };
  peak(-15, -330, 200, 195, 0x8796ab);
  peak(150, -300, 130, 120, 0x97a5b8);
  peak(-175, -290, 125, 110, 0x9aa8ba);
  opening.visible = false;
  scene.add(opening);

  // --- bichos ---
  const critters = level.critters.map((c) => {
    const mesh = makeCritter(c.kind);
    scene.add(mesh);
    return { c, mesh };
  });

  // --- luz e céu ---
  const hemi = new THREE.HemisphereLight(0xffffff, 0x7a8f6a, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.9);
  sun.position.set(6, 10, 8);
  scene.add(sun);

  // Céu da cena do acampamento: sol, lua, estrelas, brilho da fogueira e a panela.
  const skyMat = (color) => new THREE.MeshBasicMaterial({ color, fog: false });
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), skyMat(0xffd54a));
  const moonBall = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 12), skyMat(0xf4f1de));
  const starPos = [];
  const starRand = mulberry32(99);
  for (let i = 0; i < 90; i++) starPos.push((starRand() - 0.5) * 220, 12 + starRand() * 70, -90 - starRand() * 20);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
  const fireLight = new THREE.PointLight(0xff9a3c, 0, 16, 1.6);
  const pot = new THREE.Group();
  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.34, 8), new THREE.MeshLambertMaterial({ color: 0x3a3f47, flatShading: true }));
  potBody.position.y = 1.05;
  pot.add(potBody);
  const soup = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 8), new THREE.MeshLambertMaterial({ color: 0xd9822b }));
  soup.position.y = 1.2;
  pot.add(soup);
  for (const a of [0, 2.1, 4.2]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 4), new THREE.MeshLambertMaterial({ color: 0x4a3524 }));
    leg.position.set(Math.cos(a) * 0.4, 0.7, Math.sin(a) * 0.4);
    leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    pot.add(leg);
  }
  const steam = [0, 1, 2].map(() => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
    pot.add(puff);
    return puff;
  });
  for (const o of [sunBall, moonBall, stars, pot]) { o.visible = false; scene.add(o); }
  scene.add(fireLight);
  const DUSK = new THREE.Color(0xf2925a), NIGHT = new THREE.Color(0x0e1a3a);
  scene.background = new THREE.Color(BIOMES.grama.sky);
  scene.fog = new THREE.Fog(BIOMES.grama.sky, 45, 130);
  const sky = new THREE.Color();

  return {
    setOpening(on) { opening.visible = on; },
    // árvores caindo: k = segundos desde que começaram a cair (null = em pé; Infinity = já caídas)
    setTreeFall(k) {
      for (const tr of fallingTrees) {
        const u = k === null ? 0 : Math.max(0, k - tr.delay);
        let a = Math.min(1, (u / 1.1) ** 2) * (Math.PI / 2);
        if (u > 1.1 && u < 1.5) a -= Math.sin(((u - 1.1) / 0.4) * Math.PI) * 0.06; // quique no chão
        tr.pivot.rotation.z = tr.side * a;
      }
    },
    heightAt: H,
    centerX: C,
    // camp = null no jogo normal; na cena do acampamento: { s, night, sun, moon, cooking, fire }.
    // co = estado da dinâmica de dupla (o que está aberto, pisado, coletado).
    update(t, focusS, camp = null, co = null) {
      for (const m of ripples) {
        const u = m.userData;
        m.visible = Math.abs(u.s - focusS) < 60;
        if (!m.visible) continue;
        const span = TRAIL_HALF * 2 + 5;
        const x = -TRAIL_HALF - 2.5 + ((t * u.sp + u.ph) % span);
        m.position.set(C(u.s) + x, H(u.s) + 0.17, -u.s);
      }
      for (const group of chunked) for (const m of group.children) m.visible = m.userData.s > focusS - 110 && m.userData.s < focusS + 190;
      if (co) {
        for (const pl of plates) {
          const on = co.pressed.has(pl.key);
          pl.mesh.material.color.setHex(on ? 0x3bd25a : 0xd23b3b);
          pl.mesh.position.y = pl.y - (on ? 0.06 : 0);
        }
        for (const d of doors) {
          const target = co.open.has(d.g.id) ? d.y - 2.3 : d.y;
          d.mesh.position.y += (target - d.mesh.position.y) * 0.12;
        }
        for (const b of boulders) {
          const open = co.open.has(b.g.id);
          b.roll += ((open ? 1 : 0) - b.roll) * 0.06;
          const shake = !open && co.push[b.g.id] ? Math.sin(t * 40) * 0.06 : 0;
          b.mesh.position.set(b.x + b.roll * 9 + shake, b.y - b.roll * 2.5, -b.g.wall - 1);
          b.mesh.rotation.z = -b.roll * 5;
        }
        for (const d of decks) {
          d.angle += ((co.held.has(d.g.id) ? 0 : 1.2) - d.angle) * 0.14;
          d.mesh.rotation.x = d.flat + d.angle;
        }
        for (const r of ropes) {
          r.mesh.visible = co.open.has(r.g.id);
          if (!r.anchor) continue;
          const k = co.open.has(r.g.id) ? 1 : Math.min(1, ((co.anchor && co.anchor[r.g.id]) || 0) / 2.2);
          r.anchor.visible = k > 0;
          r.anchor.position.y = H(r.g.wall) + 0.15 + (1 - k) * 0.35; // vai entrando na rocha a cada martelada
        }
        // pum: sai um fiozinho de fumaça, cresce numa nuvem verde e some aos poucos
        fartCloud.visible = co.fart !== null && co.fart !== undefined && co.fart < 0.3 && !!co.fartAt;
        if (fartCloud.visible) {
          const age = 0.3 - co.fart, grow = Math.min(1, age / 0.9), fade = Math.min(1, (co.fart + 5) / 1.2);
          fartMat.opacity = 0.55 * Math.max(0, fade);
          fartCloud.position.set(C(co.fartAt.s) + co.fartAt.x, H(co.fartAt.s), -co.fartAt.s);
          fartCloud.children.forEach((m, i) => {
            const u = m.userData, wob = Math.sin(t * 2 + i) * 0.15;
            m.position.set(Math.cos(u.a + t * 0.3) * u.r * 2.3 * grow, u.h * (0.4 + grow) + wob, Math.sin(u.a + t * 0.3) * u.r * 2.3 * grow);
            m.scale.setScalar(u.z * (0.3 + grow * 0.9));
          });
        }
        caveEyes.visible = Math.sin(t * 1.3) > -0.6 && Math.sin(t * 7.1) < 0.97; // piscam
        const tent = co.shelters && co.shelters[0];
        quickTent.visible = !!tent && tent.k > 0.02;
        if (quickTent.visible) { quickTent.position.set(C(tent.s) + tent.x, H(tent.s), -tent.s); quickTent.scale.set(0.4 + tent.k * 0.6, Math.max(0.05, tent.k), 0.4 + tent.k * 0.6); }
        gusts.visible = co.wind !== null && co.wind !== undefined && co.wind < WIND_SHOW;
        if (gusts.visible) {
          const strong = co.wind <= 0;
          gusts.children.forEach((m, i) => {
            const u = m.userData;
            m.visible = strong || i % 3 === 0;
            const s = focusS + 25 - ((t * (strong ? 42 : 18) + u.phase) % 50);
            m.position.set(C(s) + u.x, H(Math.max(s, 0)) + u.y, -s);
            m.rotation.y = Math.atan(-centerSlope(level, s) || 0);
          });
        }
        holes.forEach((grp, i) => {
          const h = co.holes && co.holes[i];
          grp.visible = !!h && h.k > 0.02;
          if (grp.visible) { grp.position.set(C(h.s) + h.x, H(h.s), -h.s); grp.scale.setScalar(Math.min(1, h.k * 1.6)); }
        });
        avalanche.visible = co.aval !== null && co.aval !== undefined;
        if (avalanche.visible) {
          const front = focusS + co.aval * 9; // chega no jogador quando o aviso zera, e segue morro abaixo
          for (const ball of avalanche.children) {
            const u = ball.userData, bs = front + u.dz;
            ball.position.set(C(bs) + u.x, H(Math.max(bs, 0)) + u.r * 0.6 + Math.abs(Math.sin(t * 5 + u.x)) * 0.8, -bs);
            ball.rotation.x = t * u.spin;
          }
        }
        for (const { it, mesh, y } of items) {
          mesh.visible = !co.items.has(it.id) && Math.abs(it.s - focusS) < 70;
          if (mesh.visible && it.kind !== 'lenha') { mesh.position.y = y + Math.sin(t * 3 + it.id) * 0.12; mesh.rotation.y = t * 1.5 + it.id; }
        }
      }
      for (const { c, mesh } of critters) {
        if (Math.abs(c.s - focusS) > 70) { mesh.visible = false; continue; }
        mesh.visible = true;
        mesh.position.set(C(c.s) + critterX(c, t), H(c.s), -c.s);
        mesh.rotation.y = Math.cos(c.speed * t + c.phase) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        mesh.userData.animate('run', t + c.phase);
      }
      flames.forEach((f, i) => {
        const big = camp && Math.abs(f.position.z + camp.s) < 1 ? camp.fire || 1 : 1; // mais lenha, mais fogo
        f.scale.set(big * (1 + Math.sin(t * 13 + i) * 0.15), big * (1 + Math.sin(t * 9 + i * 2) * 0.25), big);
        f.rotation.y = t * 3;
      });
      const fp = flag.geometry.getAttribute('position');
      for (let i = 0; i < fp.count; i++) fp.array[i * 3 + 2] = Math.sin(t * 6 + flagBase[i * 3] * 3) * 0.12 * (flagBase[i * 3] + 0.75);
      fp.needsUpdate = true;
      sky.set(biomeAt(focusS).sky);
      const fogTo = biomeAt(focusS).fog || [45, 130];
      scene.fog.near += (fogTo[0] - scene.fog.near) * 0.03;
      scene.fog.far += (fogTo[1] - scene.fog.far) * 0.03;
      flies.position.y = Math.sin(t * 0.9) * 0.25;
      flies.material.opacity = 0.55 + 0.4 * Math.sin(t * 2.3);
      const night = camp ? camp.night : 0;
      if (camp) {
        // Dia -> pôr do sol -> noite, direto (sem a troca lenta de bioma).
        if (night < 0.55) scene.background.copy(sky).lerp(DUSK, night / 0.55);
        else scene.background.copy(DUSK).lerp(NIGHT, (night - 0.55) / 0.45);
        const y = H(camp.s), z = -camp.s;
        sunBall.position.set(camp.sun > 0 || camp.night < 0.9 ? 2 : -2, y + 4 + camp.sun * 22, z - 95);
        moonBall.position.set(-16, y + 12 + camp.moon * 20, z - 95);
        stars.position.set(0, y, z);
        fireLight.position.set(5.2, y + 1, z);
        pot.position.set(5.2, y, z);
        steam.forEach((puff, i) => {
          const k = (t * 0.5 + i / 3) % 1;
          puff.position.set(Math.sin(t * 2 + i * 2) * 0.12, 1.3 + k * 1.1, 0);
          puff.material.opacity = 0.7 * (1 - k);
          puff.scale.setScalar(0.7 + k);
        });
      } else {
        scene.background.lerp(sky, 0.03);
      }
      sunBall.visible = !!camp && camp.sun > -0.95;
      moonBall.visible = !!camp && camp.moon > -0.95;
      stars.visible = night > 0.5;
      stars.material.opacity = Math.max(0, (night - 0.5) * 2);
      pot.visible = !!camp && camp.cooking;
      fireLight.intensity = night * 40;
      hemi.intensity = 1.5 - night * 1.15;
      sun.intensity = 1.9 - night * 1.75;
      scene.fog.color.copy(scene.background);
    },
  };
}
