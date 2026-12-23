// Terra dos Dinos: escolha um dinossauro, nasça filhote e cresça comendo.
import * as THREE from '../vendor/three.module.js';
import { createRoom } from './rede.js';
import { makeDragon, animateDragon } from './dragoes.js';
import { makeCode, normalizeCode } from '../js/protocol.js';
import { SPECIES, STAGES, MAX_HP, PREY, species, newDino, eat, canEat, isThreat, hurt, stageOf, bitesFor, CARCASS_BITES, carcassPiece, predatorSize, preyChoices, preySize, stepNeeds, sizeForFood, saveDino, restoreDino } from './logic.js';

// ---------- ruído e terreno ----------
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < 5; i++) { s += vnoise(x * f, z * f) * a; n += a; a *= 0.5; f *= 2.03; } return s / n; }
const WORLD = 450, WATER = -1.6;
const MOUNTS = [[-160, 50, 60, 55], [200, -200, 50, 40], [-280, 300, 45, 35]]; // [x, z, raio, altura]
// Parque-laboratório no canto do mapa, cercado. Dinossauros não passam pela cerca.
const FAC = { x: 275, z: 280, hx: 95, hz: 70, h: 2 };
const inFence = (x, z) => Math.abs(x - FAC.x) < FAC.hx && Math.abs(z - FAC.z) < FAC.hz;
const facDist = (x, z) => Math.hypot(Math.max(0, Math.abs(x - FAC.x) - FAC.hx), Math.max(0, Math.abs(z - FAC.z) - FAC.hz));
// cordilheira: cristas pontudas em cadeia (ruído "ridged"), sobe perto da borda e continua além dela
function ridgeAt(x, z) {
  const e = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - WORLD + 95); if (e <= 0) return 0;
  const r1 = 1 - Math.abs(2 * fbm(x * 0.011 + 40, z * 0.011 - 20) - 1), r2 = 1 - Math.abs(2 * fbm(x * 0.03 - 9, z * 0.03 + 4) - 1);
  const ridge = r1 * r1 * 0.75 + r2 * r2 * 0.35;
  const ramp = Math.min(1, e / 95);
  return ramp * ramp * (18 + ridge * 85) + e * 0.05;
}
function heightAt(x, z) {
  let h = (fbm(x * 0.012 + 3, z * 0.012 - 7) - 0.39) * 26 + (fbm(x * 0.05, z * 0.05) - 0.5) * 3;
  const d = Math.hypot(x, z);
  const nest = Math.min(1, d / 25);           // ninho plano no centro
  h = h * nest + 1.2 * (1 - nest);
  h += ridgeAt(x, z);                         // cordilheira em volta do mundo
  for (const [mx, mz, mr, mh] of MOUNTS) { const md = Math.hypot(x - mx, z - mz); if (md < mr * 2.5) h += mh * Math.exp(-((md / mr) ** 2)) * (0.85 + 0.3 * fbm(x * 0.04 + 5, z * 0.04)); }
  // rios e lagoas: cava o leito abaixo do nível da água, com margem suave
  const w = waterDist(x, z);
  if (w < 0) h = Math.min(h, WATER - 0.4 - Math.min(1, -w / 5) * 2.4);
  else if (w < 10) h = Math.min(h, WATER + 0.15 + (h - WATER - 0.15) * (w / 10) ** 1.5);
  const fd = facDist(x, z); if (fd < 50) { const k = (fd / 50) ** 1.5; h = h * k + FAC.h * (1 - k); } // chão plano do parque
  return h;
}
// Distância até a água (negativa dentro do rio ou da lagoa).
const RIVERS = [
  { along: 'x', f: (t) => -45 + 70 * Math.sin(t * 0.008) + 20 * Math.sin(t * 0.025 + 1), w: (t) => 7.5 + 3 * Math.sin(t * 0.012) },
  { along: 'z', f: (t) => 85 + 60 * Math.sin(t * 0.009 + 2) + 15 * Math.sin(t * 0.03), w: (t) => 6.5 + 2.5 * Math.sin(t * 0.018 + 1) },
  { along: 'x', f: (t) => -300 + 40 * Math.sin(t * 0.011 + 4) + 12 * Math.sin(t * 0.035), w: (t) => 6.5 + 2 * Math.sin(t * 0.02) },
];
const LAKES = [[-120, 95, 30], [150, -140, 26], [-60, -170, 20], [40, 150, 18], [-190, 150, 35], [225, -75, 30], [-325, -125, 32], [125, 210, 25], [-150, -190, 28], [330, 110, 26]];
function waterDist(x, z) {
  let d = 1e9;
  for (const r of RIVERS) { const t = r.along === 'x' ? x : z, c = r.along === 'x' ? z : x; d = Math.min(d, Math.abs(c - r.f(t)) - r.w(t)); }
  for (const [lx, lz, lr] of LAKES) d = Math.min(d, Math.hypot(x - lx, z - lz) - lr * (1 + 0.15 * Math.sin(Math.atan2(z - lz, x - lx) * 3)));
  return d;
}
const rnd = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

// ---------- texturas feitas na hora ----------
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function scaleTex(stripes) {
  return canvasTex(256, (g, n) => {
    g.fillStyle = '#bbb'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * n, y = Math.random() * n, r = 2 + Math.random() * 5, l = 150 + Math.random() * 90;
      g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(40,40,40,.35)'; g.lineWidth = 1; g.stroke();
    }
    if (stripes) { g.fillStyle = 'rgba(30,25,20,.22)'; for (let i = 0; i < 6; i++) { const x = i * n / 9 + Math.random() * 8; g.fillRect(x, 0, 7 + Math.random() * 6, n); } }
  });
}
function glowTex() {
  return canvasTex(256, (g, n) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
    g.strokeStyle = '#fff'; g.lineWidth = 2.5;
    for (let i = 0; i < 26; i++) { g.beginPath(); let x = Math.random() * n, y = Math.random() * n; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (Math.random() - .5) * 40; y += (Math.random() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 60; i++) { g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.random() * n, Math.random() * n, 1.5 + Math.random() * 2, 0, 7); g.fill(); }
  });
}
const groundTex = canvasTex(512, (g, n) => {
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 26000; i++) { const l = 170 + Math.random() * 85; g.fillStyle = `rgba(${l},${l},${l},.5)`; g.fillRect(Math.random() * n, Math.random() * n, 1 + Math.random() * 3, 1 + Math.random() * 3); }
}, 90);

// ---------- cena ----------
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const FOG = new THREE.Color(0xb7c4b0);
scene.fog = new THREE.FogExp2(FOG, 0.006);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 4000);

const sky = new THREE.Mesh(new THREE.SphereGeometry(3500, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x5a8fc9) }, bottom: { value: FOG.clone() }, glow: { value: new THREE.Color(1, 0.9, 0.7) }, sun: { value: new THREE.Vector3(0.5, 0.45, 0.3).normalize() } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top,bottom,sun,glow; varying vec3 vP; void main(){ float h=clamp(vP.y*1.6,0.,1.); vec3 c=mix(bottom,top,pow(h,.7)); float s=max(dot(vP,sun),0.); c+=glow*(pow(s,600.)*3.+pow(s,8.)*.25); gl_FragColor=vec4(c,1.); }',
}));
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a4330, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const SUN_DIR = new THREE.Vector3(0.5, 0.45, 0.3).normalize();

// terreno com cor por altura e inclinação
{
  const geo = new THREE.PlaneGeometry(WORLD * 2, WORLD * 2, 330, 330); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal, c = new THREE.Color();
  const grass = new THREE.Color(0x4f6a2c), dry = new THREE.Color(0x857a48), dirt = new THREE.Color(0x6b5638), rock = new THREE.Color(0x6e6a62), sand = new THREE.Color(0xa49470), snow = new THREE.Color(0xf2f4f7);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), slope = 1 - nrm.getY(i);
    c.copy(grass).lerp(dry, fbm(x * 0.03 + 50, z * 0.03) * 0.9);
    if (y < WATER + 0.8) c.lerp(sand, Math.min(1, (WATER + 0.8 - y) / 0.8));
    c.lerp(dirt, Math.min(1, slope * 3.5)); if (slope > 0.35 || y > 13) c.lerp(rock, 0.7); if (y > 55) c.lerp(snow, Math.min(1, (y - 55) / 12));
    if (Math.hypot(x, z) < 6) c.lerp(dirt, 0.6);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: groundTex, roughness: 0.95 }));
  m.receiveShadow = true; scene.add(m);
  { const F = WORLD * 5, fg = new THREE.PlaneGeometry(F * 2, F * 2, 180, 180); fg.rotateX(-Math.PI / 2);
    const fp = fg.attributes.position, fc = [];
    for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i), ch = Math.max(Math.abs(x), Math.abs(z));
      let y = ch < WORLD - 5 ? -40 : heightAt(Math.max(-WORLD, Math.min(WORLD, x)), Math.max(-WORLD, Math.min(WORLD, z))) * Math.max(0, 1 - (ch - WORLD) / 300) + (ch > WORLD ? ridgeAt(x, z) * Math.min(1, (ch - WORLD) / 300) : 0);
      if (ch > WORLD + 500) y = y * 0.8 + 25 * fbm(x * 0.004, z * 0.004);
      fp.setY(i, y); }
    fg.computeVertexNormals(); const fn = fg.attributes.normal;
    for (let i = 0; i < fp.count; i++) { const y = fp.getY(i), s = 1 - fn.getY(i); c.copy(rock).lerp(grass, Math.max(0, 0.6 - s * 2)); if (y > 55) c.lerp(snow, Math.min(1, (y - 55) / 12)); fc.push(c.r, c.g, c.b); }
    fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
    scene.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }))); }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD * 2, WORLD * 2), new THREE.MeshStandardMaterial({ color: 0x2f5a5e, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.82 }));
  water.rotation.x = -Math.PI / 2; water.position.y = WATER; scene.add(water);
}

// árvores, cicas e pedras espalhadas (instanciadas)
function scatter(count, ok) { const out = []; let tries = 0; while (out.length < count && tries++ < count * 20) { const x = (rnd() * 2 - 1) * (WORLD - 20), z = (rnd() * 2 - 1) * (WORLD - 20), y = heightAt(x, z); if (facDist(x, z) > 8 && ok(x, y, z)) out.push([x, y, z]); } return out; }
function instanced(geo, mat, spots, place) {
  const m = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D();
  spots.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.rotation.set(0, rnd() * 6.28, 0); o.scale.setScalar(1); place(o, s, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
const trees = { list: [] }; // pinheiros: o braquiossauro come as folhas
const solids = []; // troncos que bloqueiam passagem
{
  const pines = scatter(1170, (x, y, z) => y > WATER + 1 && Math.hypot(x, z) > 18 && fbm(x * 0.02, z * 0.02 + 9) > 0.47);
  const scl = pines.map(() => 0.8 + rnd() * 1.1);
  const trunk = new THREE.CylinderGeometry(0.25, 0.5, 6, 7); trunk.translate(0, 3, 0);
  instanced(trunk, new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), pines, (o, s, i) => o.scale.setScalar(scl[i]));
  const crown = new THREE.ConeGeometry(2.6, 9, 8, 3); crown.translate(0, 8.5, 0);
  const cp = crown.attributes.position; for (let i = 0; i < cp.count; i++) { const k = 1 + (hash(i, 3) - 0.5) * 0.35; cp.setX(i, cp.getX(i) * k); cp.setZ(i, cp.getZ(i) * k); } crown.computeVertexNormals();
  trees.crown = instanced(crown, new THREE.MeshStandardMaterial({ color: 0x24391f, roughness: 0.9, flatShading: true }), pines, (o, s, i) => o.scale.setScalar(scl[i]));
  pines.forEach((s, i) => trees.crown.setColorAt(i, new THREE.Color(0xffffff))); // cor por árvore: o fogo deixa preta
  pines.forEach((s, i) => trees.list.push({ kind: 'tree', i, x: s[0], z: s[2], y: s[1], s: scl[i], size: 1.6, bites: 0, bare: 0 }));
  pines.forEach((s, i) => solids.push({ x: s[0], z: s[2], r: 0.5 * scl[i] }));

  const cyc = scatter(855, (x, y, z) => y > WATER + 0.5 && y < 14 && Math.hypot(x, z) > 10);
  const stem = new THREE.CylinderGeometry(0.22, 0.32, 1.6, 8); stem.translate(0, 0.8, 0);
  instanced(stem, new THREE.MeshStandardMaterial({ color: 0x5c4a32, roughness: 1 }), cyc, () => {});
  const fronds = new THREE.BufferGeometry();
  { const parts = []; for (let k = 0; k < 9; k++) { const f = new THREE.PlaneGeometry(0.5, 2.4, 1, 4); f.translate(0, 1.2, 0); const fp = f.attributes.position; for (let i = 0; i < fp.count; i++) { const yy = fp.getY(i); fp.setZ(i, -yy * yy * 0.12); } f.rotateX(-1.0); f.rotateY(k / 9 * Math.PI * 2); f.translate(0, 1.6, 0); parts.push(f); } fronds.copy(mergeGeos(parts)); }
  instanced(fronds, new THREE.MeshStandardMaterial({ color: 0x3e6b26, roughness: 0.8, side: THREE.DoubleSide }), cyc, () => {});

  const rocks = scatter(585, (x, y, z) => Math.hypot(x, z) > 12);
  const rg = new THREE.DodecahedronGeometry(1, 1); const rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const k = 0.8 + hash(rp.getX(i) * 9, rp.getZ(i) * 7 + rp.getY(i)) * 0.4; rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k * 0.7, rp.getZ(i) * k); } rg.computeVertexNormals();
  instanced(rg, new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: 0.95, flatShading: true }), rocks, (o) => { o.scale.setScalar(0.4 + rnd() * 2.2); o.position.y -= 0.3; });
}
function mergeGeos(list) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g of list) { const gi = g.toNonIndexed ? g.index ? g : g : g; const p = gi.attributes.position, n = gi.attributes.normal, u = gi.attributes.uv; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u.getX(i), u.getY(i)); } if (gi.index) for (let i = 0; i < gi.index.count; i++) idx.push(gi.index.getX(i) + off); off += p.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); out.setIndex(idx); out.computeVertexNormals(); return out;
}

// capim em volta do jogador (reposicionado quando ele anda)
const grassTex = canvasTex(64, (g, n) => { g.clearRect(0, 0, n, n); for (let i = 0; i < 9; i++) { const x = 6 + i * 6.4; g.strokeStyle = `rgb(${105 + i * 7},${150 + i * 6},${55 + i * 3})`; g.lineWidth = 3; g.beginPath(); g.moveTo(x, n); g.quadraticCurveTo(x + 4, n * 0.5, x + (i % 2 ? 9 : -6), 4 + (i % 3) * 8); g.stroke(); } });
const grassGeo = (() => { const a = new THREE.PlaneGeometry(1.2, 0.8); a.translate(0, 0.4, 0); const b = a.clone().rotateY(Math.PI / 2); return mergeGeos([a, b]); })();
const GRASS_N = 5600;
const grass = new THREE.InstancedMesh(grassGeo, new THREE.MeshStandardMaterial({ map: grassTex, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xe4f0b0, roughness: 1, emissive: 0x2a3510, emissiveIntensity: 0.5 }), GRASS_N);
grass.receiveShadow = true; grass.frustumCulled = false; scene.add(grass);
let grassAt = { x: 1e9, z: 1e9 };
// O capim fica preso a uma grade fixa do mapa: ao andar, os tufos de perto continuam no mesmo lugar
// (antes eram sorteados de novo, e o conjunto inteiro sumia quando a câmera saía da área antiga).
function placeGrass(cx, cz) {
  grassAt = { x: cx, z: cz }; const o = new THREE.Object3D(), CELL = 1.25, R = 52; let n = 0;
  const gx0 = Math.floor((cx - R) / CELL), gz0 = Math.floor((cz - R) / CELL), cells = Math.ceil(2 * R / CELL);
  for (let i = 0; i <= cells && n < GRASS_N; i++) for (let j = 0; j <= cells && n < GRASS_N; j++) {
    const gx = gx0 + i, gz = gz0 + j, x = (gx + hash(gx, gz)) * CELL, z = (gz + hash(gz + 7.3, gx)) * CELL;
    if ((x - cx) ** 2 + (z - cz) ** 2 > R * R) continue;
    const y = heightAt(x, z), bare = y < WATER + 0.4 || fbm(x * 0.04, z * 0.04) < 0.38;
    o.position.set(x, y - 0.05, z); o.rotation.y = hash(gx * 3.1, gz) * 6.28; o.scale.set(bare ? 0 : 0.8 + hash(gz, gx * 1.7) * 0.6, bare ? 0 : 0.4 + hash(gx, gz * 1.3) * 0.45, bare ? 0 : 0.8);
    o.updateMatrix(); grass.setMatrixAt(n++, o.matrix);
  }
  grass.count = n; grass.instanceMatrix.needsUpdate = true;
}

// ninho
{
  const nest = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.45, 8, 24), new THREE.MeshStandardMaterial({ color: 0x5e4a30, roughness: 1, map: groundTex }));
  nest.rotation.x = Math.PI / 2; nest.position.set(0, heightAt(0, 0) + 0.15, 0); nest.castShadow = nest.receiveShadow = true; scene.add(nest);
  const shell = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.6, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8, 0, 6.28, 0, 1.7), shell); e.scale.y = 1.3; e.position.set(Math.cos(i * 1.7) * 0.7, heightAt(0, 0) + 0.15, Math.sin(i * 1.7) * 0.7); e.rotation.set(Math.PI + (i - 1.5) * 0.3, i, 0.2 * i); e.castShadow = true; scene.add(e); }
}

// ---------- modelos de dinossauro ----------
const PALETTE = {
  rex: { skin: 0x6c5a3c, belly: 0xa99a76, stripes: true },
  tri: { skin: 0x7d6b48, belly: 0xb4a585, extra: 0x9a4a32 },
  raptor: { skin: 0x8a6b44, belly: 0xc9b48c, stripes: true },
  braqui: { skin: 0x6d7764, belly: 0xa2a690 },
  stego: { skin: 0x5d6a43, belly: 0x9fa47c, extra: 0xa4623a },
  ptero: { skin: 0x7a5a3e, belly: 0xc9b38e, extra: 0xb8402a },
  alien: { skin: 0x2b1846, belly: 0x4a2f6e, extra: 0x34ffd2, glow: true },
};
const skinCache = {};
function skinMat(color, stripes, glow) {
  const key = color + '|' + stripes + '|' + glow;
  if (!skinCache[key]) {
    const map = scaleTex(stripes);
    skinCache[key] = new THREE.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale: 1.6, roughness: glow ? 0.45 : 0.85, metalness: glow ? 0.25 : 0,
      ...(glow ? { emissive: new THREE.Color(0x34ffd2), emissiveMap: glowTex(), emissiveIntensity: 1.4 } : {}) });
  }
  return skinCache[key];
}
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1208, roughness: 0.15 });
const toothMat = new THREE.MeshStandardMaterial({ color: 0xeee6cc, roughness: 0.4 });
const alienEye = new THREE.MeshStandardMaterial({ color: 0x9fffe8, emissive: 0x34ffd2, emissiveIntensity: 3 });
const sph = new THREE.SphereGeometry(1, 24, 16);
function blob(mat, sx, sy, sz, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(sph, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent?.add(m); return m; }
function cone(mat, r, h, x, y, z, rx = 0, rz = 0, parent) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; parent?.add(m); return m; }

// Coluna de cada espécie, do fim do rabo até a nuca: [z, y, largura, altura].
// O corpo é uma pele só, esticada por essa linha, sem emendas de bolas.
const SPINES = {
  rex:    [[-1.45, 0.84, .015, .015], [-1.1, 0.90, .05, .06], [-.7, 0.98, .11, .13], [-.3, 1.06, .22, .25], [.05, 1.08, .29, .31], [.35, 1.10, .26, .29], [.55, 1.20, .17, .2], [.66, 1.32, .14, .17]],
  raptor: [[-1.5, 0.64, .012, .012], [-1.1, 0.66, .04, .045], [-.7, 0.69, .08, .09], [-.3, 0.72, .15, .17], [0, 0.74, .2, .21], [.28, 0.78, .17, .19], [.42, 0.90, .1, .11], [.5, 1.04, .085, .095]],
  alien:  [[-1.5, 0.76, .015, .015], [-1.1, 0.82, .05, .06], [-.7, 0.89, .1, .12], [-.3, 0.96, .2, .23], [.05, 0.99, .26, .28], [.35, 1.02, .23, .26], [.52, 1.16, .14, .16], [.6, 1.30, .12, .14]],
  tri:    [[-1.3, .42, .015, .015], [-.95, .5, .06, .07], [-.6, .6, .16, .18], [-.25, .72, .34, .33], [.15, .72, .38, .36], [.45, .64, .3, .3], [.62, .56, .17, .19], [.72, .54, .14, .16]],
  stego:  [[-1.35, .5, .015, .015], [-1.0, .62, .06, .07], [-.6, .78, .17, .2], [-.25, .86, .32, .36], [.15, .78, .33, .34], [.42, .62, .24, .25], [.58, .5, .12, .13], [.68, .45, .09, .1]],
  braqui: [[-1.6, .55, .012, .012], [-1.2, .64, .05, .06], [-.8, .78, .13, .15], [-.35, .95, .36, .38], [.1, 1.0, .4, .4], [.42, 1.08, .26, .28], [.6, 1.38, .13, .15], [.72, 1.8, .1, .11], [.82, 2.15, .085, .09]],
};
const LEGS = { // [z, comprimento, grossura] das pernas de trás e (se tiver) da frente
  rex: { back: [-.15, .95, .16] }, raptor: { back: [-.1, .62, .1] }, alien: { back: [-.15, .9, .14] },
  tri: { back: [-.3, .66, .15], front: [.4, .6, .12] }, stego: { back: [-.3, .78, .15], front: [.38, .56, .11] }, braqui: { back: [-.35, .92, .17], front: [.4, 1.02, .16] },
};
const RINGS = 56, SEGS = 20, TAIL_END = -0.25; // atrás desse z é rabo e balança

function loftBody(kind, pal) {
  // fecha a ponta do pescoço por dentro da cabeça (sem buraco quando visto de costas)
  const e = SPINES[kind][SPINES[kind].length - 1], pv = SPINES[kind][SPINES[kind].length - 2];
  const dz = e[0] - pv[0], dy = e[1] - pv[1], dl = Math.hypot(dz, dy);
  const pts = [...SPINES[kind], [e[0] + dz / dl * 0.08, e[1] + dy / dl * 0.08, e[2] * 0.75, e[3] * 0.75], [e[0] + dz / dl * 0.14, e[1] + dy / dl * 0.14, 0.005, 0.005]];
  const center = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(0, p[1], p[0])), false, 'centripetal');
  const radii = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[2], p[3], 0)));
  const pos = [], uv = [], col = [], idx = [];
  const cs = new THREE.Color(pal.skin), cb = new THREE.Color(pal.belly), c = new THREE.Color();
  const X = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3();
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS, p = center.getPoint(t), tan = center.getTangent(t), r = radii.getPoint(t);
    up.crossVectors(tan, X).normalize().negate(); if (up.y < 0) up.negate();
    for (let j = 0; j <= SEGS; j++) {
      const a = j / SEGS * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      // seção um pouco achatada embaixo (barriga) e arredondada em cima
      const h = r.y * (sa < 0 ? 0.85 : 1);
      pos.push(p.x + ca * r.x, p.y + up.y * sa * h, p.z + up.z * sa * h);
      uv.push(j / SEGS * 2, t * 3);
      c.copy(cb).lerp(cs, Math.min(1, Math.max(0, sa * 1.6 + 0.75))); col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEGS; j++) { const a = i * (SEGS + 1) + j, b = a + SEGS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return { geo: g, base: Float32Array.from(pos), center, radii };
}
const sway = (z, amp) => z >= TAIL_END ? 0 : amp * Math.pow((TAIL_END - z) / 1.2, 1.6);

const bodyMats = {};
function bodyMat(pal) {
  const key = pal.skin + '|' + pal.belly + '|' + !!pal.stripes + '|' + !!pal.glow;
  if (!bodyMats[key]) {
    const map = scaleTex(pal.stripes);
    bodyMats[key] = new THREE.MeshStandardMaterial({ vertexColors: true, map, bumpMap: map, bumpScale: 1.4, roughness: pal.glow ? 0.45 : 0.82, metalness: pal.glow ? 0.2 : 0,
      ...(pal.glow ? { emissive: new THREE.Color(0x34ffd2), emissiveMap: glowTex(), emissiveIntensity: 1.3 } : {}) });
  }
  return bodyMats[key];
}
// Membro liso: tubo afinando entre dois pontos.
function limb(mat, r0, r1, len, parent, y = 0) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 12, 1); g.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.castShadow = true; parent.add(m);
  const knee = new THREE.Mesh(sph, mat); knee.scale.setScalar(r1); knee.position.y = -len; m.add(knee); knee.castShadow = true;
  return m;
}

// Tubo liso passando por pontos [x, y, z, raioX, raioY]: pernas, crânio, corpo dos bichos.
function tubeGeo(pts, rings = 18, segs = 14, cap = true) {
  const center = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const radii = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[3], p[4] ?? p[3], 0)));
  const pos = [], uv = [], idx = [], ref = new THREE.Vector3(1, 0, 0), n = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, p = center.getPoint(t), tan = center.getTangent(t), r = radii.getPoint(t);
    b.crossVectors(tan, ref).normalize(); n.crossVectors(b, tan).normalize();
    for (let j = 0; j <= segs; j++) { const a = j / segs * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); pos.push(p.x + n.x * ca * r.x + b.x * sa * r.y, p.y + n.y * ca * r.x + b.y * sa * r.y, p.z + n.z * ca * r.x + b.z * sa * r.y); uv.push(j / segs, t * 2); }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, c = a + segs + 1; idx.push(a, a + 1, c, c, a + 1, c + 1); }
  if (cap) for (const [i, p] of [[0, pts[0]], [rings, pts[pts.length - 1]]]) { const ci = pos.length / 3; pos.push(...center.getPoint(i / rings).toArray()); uv.push(0.5, 0.5); for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j; idx.push(...(i ? [ci, a + 1, a] : [ci, a, a + 1])); } void p; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function tube(mat, pts, parent, rings, segs) { const m = new THREE.Mesh(tubeGeo(pts, rings, segs), mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }

// Perna com coxa musculosa, joelho, canela e pé. H = altura do quadril ao chão.
// 'dedo': bípede, anda na ponta dos dedos (canela inclinada, tornozelo alto). 'coluna': quadrúpede grandão. 'fino': bicho (vaca, ovelha).
function buildLeg(g, mat, footMat, H, r, style, front) {
  let upper, lower;
  if (style === 'dedo') {
    upper = [[0, 0, -.02, r * 1.5, r * 1.7], [0, -.2 * H, .06 * H, r * 1.25, r * 1.3], [0, -.42 * H, .15 * H, r * .62]];
    lower = [[0, 0, 0, r * .62], [0, -.17 * H, -.07 * H, r * .48], [0, -.34 * H, -.14 * H, r * .4], [0, -.45 * H, -.1 * H, r * .34], [0, -.58 * H + r * .3, -.02 * H, r * .32]];
  } else if (style === 'coluna') {
    upper = front ? [[0, 0, 0, r * 1.3], [0, -.25 * H, .02 * H, r * 1.05], [0, -.46 * H, -.04 * H, r * .82]]
                  : [[0, 0, -.03, r * 1.6, r * 1.7], [0, -.22 * H, -.06 * H, r * 1.25], [0, -.46 * H, .03 * H, r * .82]];
    lower = [[0, 0, 0, r * .82], [0, -.28 * H, front ? .03 * H : -.03 * H, r * .7], [0, -.5 * H, 0, r * .75], [0, -.54 * H + .01, .01, r * .95, r * .9]];
  } else {
    upper = [[0, 0, 0, r * 1.4], [0, -.25 * H, front ? .02 : -.04, r * .9], [0, -.45 * H, 0, r * .55]];
    lower = [[0, 0, 0, r * .55], [0, -.3 * H, front ? -.02 : .03, r * .45], [0, -.55 * H + .02, 0, r * .5]];
  }
  upper.unshift([0, r * 1.6, upper[0][2], r * 0.5], [0, r * 0.8, upper[0][2], r * 1.25, r * 1.35]);
  tube(mat, upper, g, 22);
  const shin = new THREE.Group(); const k = upper[upper.length - 1]; shin.position.set(k[0], k[1], k[2]); g.add(shin);
  tube(mat, lower, shin);
  const f = lower[lower.length - 1];
  if (style === 'dedo') { for (const a of [-0.35, 0, 0.35]) { const t = cone(footMat, r * .22, r * 1.7, Math.sin(a) * r * .6, f[1] - r * .12, f[2] + r * .9, Math.PI / 2 + 0.15, 0, shin); t.rotation.y = a; } }
  else { const pad = new THREE.Mesh(sph, footMat); pad.scale.set(r * 1.05, r * .3, r * 1.1); pad.position.set(0, f[1] - r * .1, f[2] + r * .05); pad.castShadow = true; shin.add(pad); }
  return shin;
}

// Monta um dinossauro virado para +Z, com ~2 de comprimento no tamanho 1.
function makeDino(kind, tint, opts = {}) {
  if (kind === 'ptero') return makeFlyer(tint);
  if (kind === 'dragao' || kind === 'longo') return makeDragon(kind, scaleTex);
  const pal = { ...PALETTE[kind] }; if (tint) Object.assign(pal, tint);
  const skin = skinMat(pal.skin, !!pal.stripes, !!pal.glow), belly = skinMat(pal.belly, false, false);
  const extra = pal.extra ? new THREE.MeshStandardMaterial({ color: pal.extra, roughness: 0.6, ...(pal.glow ? { emissive: pal.extra, emissiveIntensity: 2 } : {}) }) : skin;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const L = opts.quad ? { ...LEGS[kind], front: [.3, .6, .11] } : LEGS[kind];
  const biped = !L.front, legs = [], toes = biped || kind === 'alien';
  const loft = loftBody(kind, pal);
  const hide = new THREE.Mesh(loft.geo, bodyMat(pal)); hide.castShadow = hide.receiveShadow = true; body.add(hide);
  const at = (z) => { // ponto da coluna mais perto desse z
    let best = 0; for (let i = 0; i <= 40; i++) { const t = i / 40; if (Math.abs(loft.center.getPoint(t).z - z) < Math.abs(loft.center.getPoint(best).z - z)) best = t; }
    return { p: loft.center.getPoint(best), r: loft.radii.getPoint(best) };
  };
  // pernas: coxa grossa que entra no corpo, canela e pé
  const claw = new THREE.MeshStandardMaterial({ color: 0x2a251c, roughness: 0.4 });
  const addLeg = (z, len, th, side, front) => {
    const s = at(z), H = s.p.y - s.r.y * 0.25, g = new THREE.Group(); g.position.set(side * s.r.x * 0.58, H, z); body.add(g);
    const shin = buildLeg(g, skin, toes ? claw : belly, H, th, toes ? 'dedo' : 'coluna', front);
    if (kind === 'raptor') cone(claw, 0.022, 0.12, side * -0.01, -0.5 * H, -0.06 * H, -0.6, 0, shin);
    legs.push(g); void len;
  };
  for (const sd of [1, -1]) addLeg(L.back[0], L.back[1], L.back[2], sd);
  if (L.front) for (const sd of [1, -1]) addLeg(L.front[0], L.front[1], L.front[2], sd, true);
  // bracinhos dos bípedes
  if (biped) { const s = at(SPINES[kind][5][0]); for (const sd of [-1, 1]) { const a = new THREE.Group(); a.position.set(sd * s.r.x * 0.8, s.p.y - s.r.y * 0.35, s.p.z + 0.04); a.rotation.x = -0.9; body.add(a); limb(skin, 0.045, 0.03, kind === 'rex' ? 0.13 : 0.22, a); } }
  // cabeça na ponta do pescoço
  const last = SPINES[kind][SPINES[kind].length - 1];
  const head = new THREE.Group(); head.position.set(0, last[1], last[0]); body.add(head);
  const hs = { rex: 1.15, raptor: 0.85, alien: 1.15, tri: 1.1, stego: 0.7, braqui: 0.6 }[kind];
  const skull = new THREE.Group(); skull.scale.setScalar(hs); head.add(skull);
  const jaw = new THREE.Group(); skull.add(jaw);
  if (kind === 'rex') {
    // crânio alto e comprido, focinho quadrado, sobrancelha fechada e muitos dentes
    tube(skin, [[0, -.03, -.2, .04, .05], [0, -.01, -.11, .11, .12], [0, .05, .06, .15, .17], [0, .06, .2, .15, .16], [0, .03, .36, .12, .13], [0, .0, .5, .1, .1], [0, -.02, .58, .08, .075], [0, -.025, .615, .035, .03]], skull, 26, 18);
    for (const sd of [-1, 1]) {
      const brow = new THREE.Mesh(sph, skin); brow.scale.set(.06, .035, .1); brow.position.set(sd * .1, .17, .2); brow.rotation.set(.1, sd * .2, sd * -.45); brow.castShadow = true; skull.add(brow);
      const cheek = new THREE.Mesh(sph, skin); cheek.scale.set(.06, .08, .1); cheek.position.set(sd * .12, .0, .08); skull.add(cheek);
      const eye = new THREE.Mesh(sph, new THREE.MeshStandardMaterial({ color: 0xd08a18, roughness: .2, emissive: 0x3a1800 })); eye.scale.set(.022, .02, .024); eye.position.set(sd * .135, .12, .22); skull.add(eye);
      const pupil = new THREE.Mesh(sph, eyeMat); pupil.scale.set(.008, .018, .01); pupil.position.set(sd * .152, .12, .228); skull.add(pupil);
      for (let i = 0; i < 9; i++) cone(toothMat, .014 - i * .0006, .075 - i * .003, sd * (.1 - i * .004), -.06, .52 - i * .045, Math.PI, sd * -.08, skull);
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(sph, skin); b.scale.setScalar(.022); b.position.set(sd * .045, .1 - i * .012, .34 + i * .06); skull.add(b); }
    }
    jaw.position.set(0, -.06, -.04);
    tube(belly, [[0, .01, -.08, .03, .03], [0, 0, 0, .1, .07], [0, -.03, .2, .11, .07], [0, -.03, .42, .08, .05], [0, -.01, .56, .06, .035], [0, -.005, .59, .02, .015]], jaw, 18, 14);
    for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) cone(toothMat, .012, .055, sd * (.08 - i * .004), .045, .5 - i * .05, 0, 0, jaw);
  } else {
    // crânio liso: cunha arredondada que já começa na grossura do pescoço
    tube(skin, [[0, -.03, -.17, .03, .04], [0, -.01, -.07, .09, .1], [0, .03, .1, .14, .13], [0, .02, .26, .11, .1], [0, -.01, .4, .07, .07], [0, -.02, .46, .04, .04], [0, -.02, .48, .015, .015]], skull, 20, 16);
    jaw.position.set(0, -0.05, 0.02);
    tube(belly, [[0, .01, -.1, .03, .02], [0, 0, -.02, .09, .05], [0, -.02, .2, .09, .045], [0, -.01, .42, .045, .03]], jaw, 14, 12);
    if (species(kind).diet !== 'herb') for (let i = 0; i < 6; i++) for (const s of [-1, 1]) cone(toothMat, 0.01, 0.045, s * (0.075 - i * 0.004), -0.05, 0.2 + i * 0.04, Math.PI, 0, skull);
  }
  if (kind === 'alien') { for (const s of [-1, 1]) for (const k of [0, 1]) blob(alienEye, 0.028, 0.028, 0.028, s * 0.12, 0.08 - k * 0.045, 0.2 + k * 0.06, skull); }
  else if (kind !== 'rex') for (const s of [-1, 1]) { blob(eyeMat, 0.026, 0.03, 0.026, s * 0.115, 0.08, 0.2, skull); }
  if (kind === 'tri') {
    const frill = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24, 0, Math.PI), new THREE.MeshStandardMaterial({ color: pal.extra, roughness: 0.7, side: THREE.DoubleSide })); frill.position.set(0, 0.1, -0.02); frill.rotation.x = -0.55; frill.castShadow = true; skull.add(frill);
    for (const s of [-1, 1]) cone(toothMat, 0.03, 0.32, s * 0.08, 0.2, 0.2, 1.1, 0, skull);
    cone(toothMat, 0.03, 0.13, 0, 0.1, 0.42, 1.2, 0, skull);
  }
  // placas e cristais nas costas, seguindo a coluna
  const backDeco = [];
  if (kind === 'stego' || kind === 'alien') {
    const crys = kind === 'alien' ? new THREE.MeshStandardMaterial({ color: 0x34ffd2, emissive: 0x34ffd2, emissiveIntensity: 2.2, roughness: 0.2 }) : extra;
    const n = kind === 'stego' ? 10 : 9;
    for (let i = 0; i < n; i++) {
      const z = 0.5 - i * (kind === 'stego' ? 0.17 : 0.2), s = at(z), big = kind === 'stego' ? (0.22 + s.r.y * 0.7) : 0.1 + s.r.y * 0.5;
      const m = cone(crys, big * 0.42, big, (kind === 'stego' ? (i % 2 ? 0.04 : -0.04) : 0), s.p.y + s.r.y * 0.85 + big * 0.35, s.p.z, -0.15, 0, body);
      if (kind === 'stego') m.scale.z = 0.22; backDeco.push(m);
    }
    if (kind === 'alien') for (const s of [-1, 1]) cone(crys, 0.025, 0.22, s * 0.08, 0.2, 0.02, -0.9, s * 0.4, skull);
    if (kind === 'alien') { // cérebro saindo para fora do crânio, com dobras e brilho
      const bg = new THREE.IcosahedronGeometry(1, 4), bp = bg.attributes.position;
      for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i); const fold = 1 + 0.07 * Math.sin(x * 14 + Math.sin(z * 9) * 2) * Math.cos(z * 12 + y * 5) - (Math.abs(x) < 0.08 ? 0.12 : 0); bp.setXYZ(i, x * fold, y * fold, z * fold); }
      bg.computeVertexNormals();
      const brain = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: 0x1f3312, roughness: 0.18, metalness: 0.1, emissive: 0x39ff4a, emissiveMap: glowTex(), emissiveIntensity: 0.9, bumpMap: scaleTex(false), bumpScale: 3 }));
      brain.scale.set(0.12, 0.09, 0.15); brain.position.set(0, 0.16, 0.07); brain.castShadow = true; skull.add(brain);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.18, 8, 24), skin); rim.scale.set(0.1, 0.13, 0.1); rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.12, 0.08); skull.add(rim);
    }
  }
  if (kind === 'stego') { const tip = at(-1.2); for (const s of [-1, 1]) for (const a of [0.5, -0.4]) backDeco.push(cone(extra, 0.035, 0.38, s * 0.12, tip.p.y + 0.05, tip.p.z + a * 0.25, 0, s * 1.2, body)); }
  backDeco.forEach((m) => { m.userData.x0 = m.position.x; });
  return { root, body, head, jaw, legs, hide, loft, backDeco, biped, kind, phase: 0, chomp: 0, swayAmp: 0 };
}

function animateDino(d, dt, speed, t) {
  if (d.dragon) return animateDragon(d, dt, speed, t);
  d.phase += dt * (2 + speed * 7);
  const w = Math.min(1, speed);
  d.legs.forEach((l, i) => { const ph = d.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0); l.rotation.x = Math.sin(ph) * 0.55 * w; if (l.children[1]) l.children[1].rotation.x = Math.max(0, -Math.cos(ph)) * 0.6 * w; });
  d.body.position.y = Math.abs(Math.sin(d.phase)) * 0.025 * w + Math.sin(t * 2) * 0.005;
  d.head.rotation.x = Math.sin(d.phase * 2) * 0.04 * w + Math.sin(t * 0.9) * 0.03;
  d.chomp = Math.max(0, d.chomp - dt * 4);
  d.roar = Math.max(0, (d.roar || 0) - dt * 0.6);
  d.jaw.rotation.x = Math.sin(Math.min(1, d.chomp) * Math.PI) * 0.6 + (d.roar || 0) * 0.7;
  if (d.wings) { // abertas e batendo no ar; dobradas no chão
    d.wingOpen = (d.wingOpen ?? 0) + ((d.flying ? 1 : 0) - (d.wingOpen ?? 0)) * Math.min(1, dt * 4);
    const o = d.wingOpen, flap = Math.sin(t * 5.5) * (0.25 + 0.35 * Math.min(1, speed)) * o;
    for (const w of d.wings) { w.scale.x = 0.25 + 0.75 * o; w.rotation.z = w.userData.sd * (flap + (1 - o) * 0.5); w.rotation.y = w.userData.sd * (1 - o) * 0.9; }
    d.body.rotation.x = -0.12 * o;
    for (const l of d.legs) { l.rotation.x = l.rotation.x * (1 - o) + 1.35 * o; if (l.children[1]) l.children[1].rotation.x *= 1 - o; } // voando: pernas recolhidas para trás
  }
  // rabo balança dobrando a própria pele (sem emenda)
  if (!d.loft) return;
  const amp = (0.08 + 0.1 * w) * Math.sin(t * 1.6 + d.phase * 0.5);
  if (Math.abs(amp - d.swayAmp) < 0.002) return;
  d.swayAmp = amp;
  const p = d.hide.geometry.attributes.position, b = d.loft.base;
  for (let i = 0; i < p.count; i++) { const z = b[i * 3 + 2]; if (z < TAIL_END) p.setX(i, b[i * 3] + sway(z, amp)); }
  p.needsUpdate = true;
  for (const m of d.backDeco) if (m.position.z < TAIL_END) m.position.x = m.userData.x0 + sway(m.position.z, amp);
}

// Bichos que não são dinossauros: roedor, lagarto, ovelha, vaca. Mesmo formato de modelo do dinossauro.
const furCache = {};
function fur(color, rough = 1) { return furCache[color] ||= new THREE.MeshStandardMaterial({ color, roughness: rough, map: groundTex, bumpMap: groundTex, bumpScale: 0.6 }); }
// Pterossauro: corpo leve, bico comprido com crista e asas de pele (abertas voando, dobradas no chão).
function makeFlyer(tint) {
  const pal = { ...PALETTE.ptero, ...(tint || {}) };
  const skin = skinMat(pal.skin, false, false), belly = skinMat(pal.belly, false, false);
  const crestMat = new THREE.MeshStandardMaterial({ color: pal.extra, roughness: 0.6 });
  const memb = new THREE.MeshStandardMaterial({ color: 0x8a5e44, roughness: 0.85, side: THREE.DoubleSide });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const head = new THREE.Group(), jaw = new THREE.Group(), legs = [], wings = []; body.add(head); head.add(jaw);
  tube(skin, [[0, .95, -.6, .015], [0, .96, -.42, .07, .08], [0, 1.0, -.12, .16, .17], [0, 1.03, .15, .15, .16], [0, 1.1, .36, .08, .09], [0, 1.2, .5, .06]], body, 26, 16);
  tube(belly, [[0, .93, -.2, .1, .08], [0, .92, .05, .12, .09], [0, .97, .25, .08, .06]], body, 12, 12);
  head.position.set(0, 1.24, .52);
  tube(skin, [[0, 0, -.08, .065], [0, .02, .05, .08, .07], [0, 0, .2, .045, .04], [0, -.015, .5, .01]], head, 18, 12);
  tube(crestMat, [[0, .03, -.02, .03], [0, .13, -.2, .04, .012], [0, .2, -.38, .008]], head, 12, 8);
  for (const sd of [-1, 1]) blob(eyeMat, .02, .022, .022, sd * .055, .04, .07, head);
  jaw.position.set(0, -.03, .06); tube(belly, [[0, 0, 0, .035], [0, -.01, .22, .022], [0, -.02, .4, .007]], jaw, 12, 8);
  for (const sd of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sd * .12, 1.05, .14); w.userData.sd = sd; body.add(w); wings.push(w);
    tube(skin, [[0, 0, 0, .045], [sd * .55, .05, .08, .032], [sd * 1.0, .03, 0, .022], [sd * 1.65, 0, -.15, .006]], w, 16, 8);
    const v = [[0, 0, 0], [sd * .55, .05, .08], [sd * 1.0, .03, 0], [sd * 1.65, 0, -.15], [sd * .95, -.02, -.42], [sd * .1, -.04, -.55]].flat();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex([0, 1, 2, 0, 2, 4, 2, 3, 4, 0, 4, 5]); g.computeVertexNormals();
    const m = new THREE.Mesh(g, memb); m.castShadow = true; w.add(m);
    const lg = new THREE.Group(); lg.position.set(sd * .09, .9, -.25); body.add(lg); buildLeg(lg, skin, belly, .9, .05, 'fino', false); legs.push(lg);
  }
  return { root, body, head, jaw, legs, hide: null, loft: null, backDeco: [], wings, kind: 'ptero', biped: true, phase: 0, chomp: 0, swayAmp: 0, flying: 0 };
}
// Gente do parque: jaleco de cientista, uniforme cáqui ou roupa de turista.
const CLOTHES = [[0xeeeeea, 0x39404a], [0xb59a62, 0x5a4a30], [0x3a6ea5, 0x2d2d33], [0xc0453a, 0x34495e], [0x4f8a4a, 0x4a3c2c]];
function makeHuman(ci = 0) {
  const [shirtC, pantsC] = CLOTHES[ci % CLOTHES.length];
  const shirt = new THREE.MeshStandardMaterial({ color: shirtC, roughness: .9 }), pants = new THREE.MeshStandardMaterial({ color: pantsC, roughness: .9 });
  const skinH = new THREE.MeshStandardMaterial({ color: [0xe0b090, 0xa5704a, 0x6e4a30][ci % 3], roughness: .7 }), hair = new THREE.MeshStandardMaterial({ color: 0x2a1e14, roughness: 1 });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const head = new THREE.Group(), jaw = new THREE.Group(), legs = []; body.add(head); head.add(jaw);
  tube(shirt, [[0, .88, 0, .15, .1], [0, 1.15, 0, .17, .11], [0, 1.42, 0, .19, .11], [0, 1.5, 0, .08]], body, 10, 10);
  head.position.set(0, 1.62, 0); blob(skinH, .1, .12, .1, 0, 0, 0, head); blob(hair, .105, .07, .105, 0, .06, -.01, head);
  for (const sd of [-1, 1]) {
    tube(shirt, [[sd * .2, 1.42, 0, .05], [sd * .24, 1.15, .02, .045], [sd * .25, .9, .05, .04]], body, 8, 8);
    const lg = new THREE.Group(); lg.position.set(sd * .08, .9, 0); body.add(lg); tube(pants, [[0, 0, 0, .07], [0, -.45, 0, .055], [0, -.88, .02, .05]], lg, 8, 8); legs.push(lg);
  }
  return { root, body, head, jaw, legs, hide: null, loft: null, backDeco: [], kind: 'pessoa', phase: 0, chomp: 0, swayAmp: 0 };
}
function makeAnimal(type) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const head = new THREE.Group(), jaw = new THREE.Group(), legs = []; body.add(head); head.add(jaw);
  const four = (mat, footMat, H, r, zf, zb, x) => { for (const [z, front] of [[zf, true], [zb, false]]) for (const sd of [-1, 1]) { const g = new THREE.Group(); g.position.set(sd * x, H, z); body.add(g); buildLeg(g, mat, footMat, H, r, 'fino', front); legs.push(g); } };
  if (type === 'roedor') { // ~1 de comprimento, tamanho dado pela escala
    const m = fur(0x7a6248); tube(m, [[0, .28, -.42, .06], [0, .32, -.3, .2, .2], [0, .34, -.05, .26, .25], [0, .32, .2, .2, .2], [0, .3, .32, .12]], body, 20, 14);
    tube(fur(0xb08a78), [[0, .3, -.4, .03], [0, .2, -.7, .025], [0, .1, -1.0, .012]], body, 12, 6);
    head.position.set(0, .34, .3); tube(m, [[0, 0, -.05, .14], [0, -.01, .12, .13, .12], [0, -.03, .26, .05]], head, 14, 12);
    for (const sd of [-1, 1]) { blob(fur(0xb08a78), .07, .08, .02, sd * .1, .14, .02, head); blob(eyeMat, .025, .025, .025, sd * .08, .04, .14, head); }
    four(m, fur(0xb08a78), .2, .045, .18, -.2, .14);
  } else if (type === 'lagarto') {
    const m = new THREE.MeshStandardMaterial({ color: 0x6f7a3a, roughness: .6, map: scaleTex(true), bumpMap: scaleTex(false), bumpScale: 1 });
    tube(m, [[0, .12, -1.2, .01], [0, .12, -.7, .05], [0, .14, -.3, .12, .09], [0, .15, .05, .14, .1], [0, .15, .3, .09, .07]], body, 24, 12);
    head.position.set(0, .15, .32); tube(m, [[0, 0, -.04, .09, .07], [0, 0, .12, .08, .055], [0, -.01, .24, .03, .02]], head, 12, 10);
    for (const sd of [-1, 1]) blob(eyeMat, .018, .018, .018, sd * .065, .03, .08, head);
    for (const [z, sd] of [[.15, 1], [.15, -1], [-.25, 1], [-.25, -1]]) { const g = new THREE.Group(); g.position.set(sd * .12, .14, z); body.add(g); tube(m, [[0, 0, 0, .04], [sd * .14, -.03, .03, .03], [sd * .18, -.14, .05, .025]], g, 8, 8); const sh = new THREE.Group(); g.add(sh); legs.push(g); }
  } else if (type === 'ovelha') {
    const wool = new THREE.MeshStandardMaterial({ color: 0xe4ddcc, roughness: 1, flatShading: true });
    const wg = new THREE.IcosahedronGeometry(1, 2), wp = wg.attributes.position; for (let i = 0; i < wp.count; i++) { const k = 1 + (hash(wp.getX(i) * 5, wp.getY(i) * 7 + wp.getZ(i) * 3) - .5) * .25; wp.setXYZ(i, wp.getX(i) * k, wp.getY(i) * k, wp.getZ(i) * k); } wg.computeVertexNormals();
    const w = new THREE.Mesh(wg, wool); w.scale.set(.3, .28, .45); w.position.set(0, .55, 0); w.castShadow = true; body.add(w);
    const face = fur(0x2a2420, .8); head.position.set(0, .62, .42);
    tube(face, [[0, .02, -.08, .1], [0, 0, .08, .1, .11], [0, -.06, .2, .07, .07]], head, 14, 12);
    for (const sd of [-1, 1]) { blob(face, .08, .03, .04, sd * .13, .03, .0, head).rotation.z = sd * .4; blob(eyeMat, .018, .018, .018, sd * .075, .03, .12, head); }
    four(face, face, .38, .032, .25, -.25, .14);
  } else { // vaca
    const hide = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: .9, map: canvasTex(256, (g, n) => { g.fillStyle = '#eee'; g.fillRect(0, 0, n, n); g.fillStyle = '#1e1a18'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(Math.random() * n, Math.random() * n, 15 + Math.random() * 35, 10 + Math.random() * 25, Math.random() * 3, 0, 7); g.fill(); } }) });
    tube(hide, [[0, .9, -.68, .12], [0, .96, -.55, .3, .34], [0, .96, -.1, .34, .38], [0, .98, .35, .31, .36], [0, 1.0, .55, .18, .2]], body, 26, 18);
    tube(hide, [[0, .95, -.7, .03], [0, .6, -.78, .025], [0, .45, -.78, .04]], body, 10, 6);
    const pink = fur(0xd9a49a, .6), dark = fur(0x2a2420, .8); head.position.set(0, 1.05, .62);
    tube(hide, [[0, .05, -.1, .14], [0, .02, .12, .14, .16], [0, -.12, .3, .12, .12]], head, 16, 14);
    blob(pink, .12, .08, .07, 0, -.15, .32, head);
    for (const sd of [-1, 1]) { blob(dark, .09, .03, .05, sd * .18, .06, .0, head); cone(toothMat, .025, .14, sd * .12, .16, .0, 0, sd * -1.0, head); blob(eyeMat, .022, .022, .022, sd * .1, .06, .15, head); }
    blob(pink, .12, .06, .1, 0, .62, -.3, body);
    four(hide, dark, .72, .055, .38, -.4, .2);
  }
  return { root, body, head, jaw, legs, hide: null, loft: null, backDeco: [], kind: type, phase: 0, chomp: 0, swayAmp: 0 };
}

// ---------- som ----------
let actx;
let roarBuf = null, roarLoading = false;
function loadRoar() { if (roarLoading) return; roarLoading = true; fetch('sons/rugido.mp3').then((r) => r.arrayBuffer()).then((b) => actx.decodeAudioData(b)).then((buf) => { roarBuf = buf; }).catch(() => { roarLoading = false; }); }
function sound(type, size = 1, vol = 1) {
  try {
    actx ||= new AudioContext(); if (actx.state === 'suspended') actx.resume(); loadRoar();
    if (type === 'roar' && roarBuf) { // rugido gravado: filhote mais fino, gigante mais grave
      const src = actx.createBufferSource(), g = actx.createGain(); src.buffer = roarBuf; src.playbackRate.value = Math.max(0.62, Math.min(1.6, 1.6 - (size - 1) * 0.15)); g.gain.value = 0.9 * vol; src.connect(g).connect(actx.destination); src.start(); return;
    } const t = actx.currentTime, g = actx.createGain(); g.connect(actx.destination);
    const o = actx.createOscillator(); o.connect(g);
    if (type === 'chomp') { o.type = 'square'; o.frequency.setValueAtTime(240 / Math.sqrt(size), t); o.frequency.exponentialRampToValueAtTime(60, t + 0.12); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.start(t); o.stop(t + 0.16); }
    if (type === 'roar' || type === 'hurt') {
      const len = type === 'roar' ? 1.1 : 0.35; o.type = 'sawtooth'; const f = (type === 'roar' ? 160 : 300) / Math.sqrt(size);
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.55, t + len);
      const lfo = actx.createOscillator(), lg = actx.createGain(); lfo.frequency.value = 23; lg.gain.value = f * 0.2; lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + len);
      const flt = actx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 900; o.disconnect(); o.connect(flt).connect(g);
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.start(t); o.stop(t + len);
    }
    if (type === 'fire') { // chiado de fogo: ruído filtrado
      const len = 1.3, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      const src = actx.createBufferSource(), flt = actx.createBiquadFilter(); src.buffer = buf; flt.type = 'lowpass'; flt.frequency.setValueAtTime(1800 / Math.sqrt(size), t); flt.frequency.linearRampToValueAtTime(500, t + len);
      src.connect(flt).connect(g); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.35 * vol, t + 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + len); src.start(t); src.stop(t + len); return;
    }
    if (type === 'grow') { o.type = 'triangle'; [0, 0.12, 0.24].forEach((d, i) => o.frequency.setValueAtTime([392, 523, 784][i], t + d)); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6); o.start(t); o.stop(t + 0.6); }
  } catch { /* sem som */ }
}

// ---------- entrada ----------
const keys = new Set(); let stick = null; const joy = { x: 0, y: 0 };
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'Space' || e.code === 'KeyR') roar(); if (e.code === 'KeyE' || e.code === 'KeyF') { if (!eatHeld) eatPress = true; eatHeld = true; } });
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyE' || e.code === 'KeyF') eatHeld = false; });
const stickEl = document.getElementById('stick'), knob = document.getElementById('knob');
const camDrag = { id: null, x: 0, y: 0, yaw: 0, pitch: 0, idle: 99 };
canvas.addEventListener('pointerdown', (e) => { if (state !== 'play') return; if (e.clientX > innerWidth / 2) { if (camDrag.id === null) Object.assign(camDrag, { id: e.pointerId, x: e.clientX, y: e.clientY }); return; } });
addEventListener('pointermove', (e) => { if (e.pointerId !== camDrag.id) return; camDrag.yaw -= (e.clientX - camDrag.x) * 0.006; camDrag.pitch = Math.max(-0.5, Math.min(0.9, camDrag.pitch + (e.clientY - camDrag.y) * 0.004)); camDrag.x = e.clientX; camDrag.y = e.clientY; camDrag.idle = 0; });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (e.pointerId === camDrag.id) camDrag.id = null; });
canvas.addEventListener('pointerdown', (e) => { if (state !== 'play' || stick || e.clientX > innerWidth / 2) return; stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px'; stickEl.style.bottom = 'auto'; stickEl.classList.add('on'); document.getElementById('hint').hidden = true; });
addEventListener('pointermove', (e) => { if (!stick || e.pointerId !== stick.id) return; let dx = (e.clientX - stick.x) / 55, dy = (e.clientY - stick.y) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joy.x = dx; joy.y = dy; knob.style.transform = `translate(${dx * 45}px,${dy * 45}px)`; });
const endStick = (e) => { if (stick && e.pointerId === stick.id) { stick = null; joy.x = joy.y = 0; stickEl.classList.remove('on'); knob.style.transform = ''; } };
addEventListener('pointerup', endStick); addEventListener('pointercancel', endStick);
function readInput() {
  let x = joy.x, y = joy.y;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1; if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1; if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
  const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y };
}

// ---------- estado do jogo ----------
const Q = new URLSearchParams(location.search), VIEW = Q.has('vista') ? { frente: Math.PI / 2, lado: 0, costas: -Math.PI / 2, nuca: -Math.PI / 2 - 0.5 }[Q.get('vista')] ?? 0 : null;
let walkSpeed = 3, state = 'menu', picked = Q.get('dino') || 'rex', player = null, me = null, msgTimer = 0, camYaw = 0, roarCd = 0, hurtCd = 0;
const pos = new THREE.Vector3(), critters = [], plants = [];
const hud = document.getElementById('hud'), menu = document.getElementById('menu');
const ui = { food: document.getElementById('food'), water: document.getElementById('water'), name: document.getElementById('sp-name'), stage: document.getElementById('stage'), grow: document.getElementById('grow'), hp: document.getElementById('hp'), msg: document.getElementById('msg') };
function say(text, secs = 2.5) { ui.msg.textContent = text; ui.msg.hidden = false; msgTimer = secs; }

// menu: cartões + dinossauro girando
const preview = { group: new THREE.Group(), dino: null };
scene.add(preview.group);
function showPreview(id) {
  if (preview.dino) preview.group.remove(preview.dino.root);
  const isAnimal = ['roedor', 'lagarto', 'ovelha', 'vaca'].includes(id);
  preview.dino = isAnimal ? makeAnimal(id) : makeDino(id, null, { quad: id === 'alien' && Q.has('filhote') }); preview.dino.root.scale.setScalar(isAnimal ? 3.2 : 2.6); preview.group.add(preview.dino.root); preview.dino.flying = species(id).fly && !isAnimal ? 1 : 0;
  if (isAnimal) return;
  document.getElementById('pick-desc').innerHTML = `<b>${species(id).name}</b> · ${{ herb: 'herbívoro', carn: 'carnívoro', oni: 'come de tudo' }[species(id).diet]}<br>${species(id).desc}`;
}
const cards = document.getElementById('cards');
for (const s of SPECIES) {
  const b = document.createElement('button'); b.className = 'card' + (s.id === 'alien' ? ' alien' : '') + (s.id === picked ? ' on' : '');
  b.innerHTML = `<b>${s.id === 'alien' ? '👽 ' : ''}${s.name}</b><small>${{ herb: 'come plantas', carn: 'come bichos', oni: 'come de tudo' }[s.diet]}</small>`;
  b.onclick = () => { picked = s.id; cards.querySelectorAll('.card').forEach((c) => c.classList.toggle('on', c === b)); showPreview(s.id); };
  cards.append(b);
}
preview.group.position.set(4, heightAt(4, 4), 4);
showPreview(picked);
document.getElementById('start').onclick = () => { closeNet(); start(); };
if (VIEW !== null) menu.hidden = true;
document.getElementById('menu-btn').onclick = () => { saveLast(); netSend({ t: 'tchau' }); closeNet(); showBack(); state = 'menu'; hud.hidden = true; menu.hidden = false; clearWorld(); preview.group.visible = true; };
document.getElementById('roar').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); roar(); });
const runBtn = document.getElementById('run'), eatBtn = document.getElementById('eat');
let runHeld = false, resting = false, eatHeld = false, eatPress = false, biteCd = 0, still = 0;
// Pterossauro: o mesmo botão vira VOAR / POUSAR (um toque sobe, outro desce).
let flyAlt = 0.13, altHeld = 0; const altBox = document.getElementById('alt');
{ const knob = document.getElementById('alt-knob'); let pid = null, y0 = 0;
  const set = (v) => { altHeld = Math.max(-1, Math.min(1, v)); knob.style.transform = `translateY(${altHeld * 55}px)`; };
  altBox.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); pid = e.pointerId; altBox.setPointerCapture(pid); const r = altBox.getBoundingClientRect(); y0 = r.top + r.height / 2; set((e.clientY - y0) / 55); });
  altBox.addEventListener('pointermove', (e) => { if (e.pointerId === pid) set((e.clientY - y0) / 55); });
  for (const ev of ['pointerup', 'pointercancel']) altBox.addEventListener(ev, (e) => { if (e.pointerId === pid) { pid = null; set(0); } }); }
const flyBtn = document.getElementById('fly'), fireBtn = document.getElementById('fire');
fireBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); breatheFire(); });
function shrinkTree(tr, b) { const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  trees.crown.getMatrixAt(tr.i, m); m.decompose(p, q, s); s.setScalar(tr.s * Math.max(0.25, 1 - b * 0.19)); m.compose(p, q, s); trees.crown.setMatrixAt(tr.i, m); trees.crown.instanceMatrix.needsUpdate = true;
  if (b >= 4) setTimeout(() => { tr.bites = 0; shrinkTree(tr, 0); }, 150000); }
function toggleFly() { if (!player || !species(me.species).fly) return; player.wantFly = !player.wantFly; flyBtn.textContent = player.wantFly ? 'POUSAR' : 'VOAR'; flyBtn.classList.toggle('on', player.wantFly); runBtn.textContent = player.wantFly ? 'SPRINT' : 'CORRER'; say(player.wantFly ? 'Voando! 🪽' : 'Pousando…', 1.2); }
flyBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); toggleFly(); });
runBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); runHeld = true; runBtn.classList.add('on'); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) runBtn.addEventListener(ev, () => { runHeld = false; runBtn.classList.remove('on'); });
addEventListener('keydown', (e) => { if (e.code === 'KeyG') breatheFire(); if (e.code === 'KeyV') toggleFly(); if (e.code === 'Minus' || e.code === 'NumpadSubtract') setZoom(zoom * 1.25); if (e.code === 'Equal' || e.code === 'NumpadAdd') setZoom(zoom / 1.25); });
let zoom = +(localStorage.getItem('dino-zoom') || 1);
function setZoom(z) { zoom = Math.min(3, Math.max(0.6, z)); try { localStorage.setItem('dino-zoom', zoom); } catch (e) {} }
document.getElementById('zoom-out').addEventListener('pointerdown', (e) => { e.stopPropagation(); setZoom(zoom * 1.3); });
document.getElementById('zoom-in').addEventListener('pointerdown', (e) => { e.stopPropagation(); setZoom(zoom / 1.3); });
addEventListener('wheel', (e) => setZoom(zoom * (e.deltaY > 0 ? 1.12 : 1 / 1.12)), { passive: true });
eatBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); eatHeld = true; eatPress = true; eatBtn.classList.add('on'); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) eatBtn.addEventListener(ev, () => { eatHeld = false; eatBtn.classList.remove('on'); });
function setRest(on) { if (state !== 'play' || resting === on) return; resting = on; if (on) say('Descansando… 💤', 1.8); }

function clearWorld() { fireT = 0; fireBtn.classList.remove('on', 'wait'); if (player) scene.remove(player.root); for (const c of critters) scene.remove(c.model.root); for (const p of plants) scene.remove(p.mesh); critters.length = 0; plants.length = 0; player = null; }

function start(saved = null) {
  clearWorld(); preview.group.visible = false;
  if (saved) picked = saved.species;
  me = saved || newDino(picked); player = makeDino(picked, null, { quad: picked === 'alien' }); player.quad = picked === 'alien'; scene.add(player.root);
  pos.set(0, heightAt(0, 0), 2); player.heading = 0; player.lastStage = stageOf(me.size); camYaw = 0; camDrag.yaw = camDrag.pitch = 0;
  ui.name.textContent = species(picked).name; runBtn.textContent = 'CORRER'; runBtn.classList.remove('on'); flyBtn.textContent = 'VOAR'; flyBtn.classList.remove('on'); flyBtn.style.display = species(picked).fly ? '' : 'none'; fireBtn.style.display = species(picked).fire ? '' : 'none';
  resting = false; still = 0; state = 'play'; menu.hidden = true; hud.hidden = false; document.getElementById('hint').hidden = false;
  say(saved ? 'Você voltou com o seu dinossauro! 🦖' : 'Você nasceu! Coma para crescer 🌿', 3.5); placeGrass(0, 0); sound('grow');
}

// comida: plantas
const fernMat = new THREE.MeshStandardMaterial({ color: 0x5c8f2e, roughness: 0.75, side: THREE.DoubleSide });
const bushMat = new THREE.MeshStandardMaterial({ color: 0x35582a, roughness: 0.9, flatShading: true });
const berryMat = new THREE.MeshStandardMaterial({ color: 0xb2242a, roughness: 0.3 });
const fernGeo = (() => { const parts = []; for (let k = 0; k < 7; k++) { const f = new THREE.PlaneGeometry(0.25, 1, 1, 4); f.translate(0, 0.5, 0); const fp = f.attributes.position; for (let i = 0; i < fp.count; i++) { const yy = fp.getY(i); fp.setZ(i, -yy * yy * 0.5); fp.setX(i, fp.getX(i) * (1 - yy * 0.7)); } f.rotateX(-0.5); f.rotateY(k / 7 * 6.28); parts.push(f); } return mergeGeos(parts); })();
const bushGeo = new THREE.IcosahedronGeometry(0.5, 1);
let plantId = 0;
function plantMesh(berry, size, rot) {
  const mesh = new THREE.Group();
  if (berry) { const b = new THREE.Mesh(bushGeo, bushMat); b.scale.set(1, 0.75, 1); b.position.y = 0.3; b.castShadow = true; mesh.add(b); for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(sph, berryMat); r.scale.setScalar(0.06); const a = i * 0.9 + rot, h = (i * 0.37) % 1; r.position.set(Math.cos(a) * 0.45 * (1 - h * 0.4), 0.2 + h * 0.35, Math.sin(a) * 0.45 * (1 - h * 0.4)); mesh.add(r); } }
  else { const f = new THREE.Mesh(fernGeo, fernMat); f.castShadow = true; mesh.add(f); }
  mesh.scale.setScalar(size); mesh.rotation.y = rot; return mesh;
}
function addPlant(id, x, z, size, berry, rot) {
  const mesh = plantMesh(berry, size, rot); mesh.position.set(x, heightAt(x, z), z); scene.add(mesh);
  const p = { id, kind: 'plant', size, mesh, x, z, berry, rot }; plants.push(p); return p;
}
// Planta nova perto de um jogador (p = { x, z, size }).
function spawnPlant(p) {
  const size = Math.max(0.4, p.size * (0.35 + Math.random() * 0.5));
  let x, z, y, n = 0;
  do { const a = Math.random() * 6.28, r = 8 + Math.random() * 45 * Math.sqrt(p.size); x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r; y = heightAt(x, z); } while ((y < WATER + 0.2 || Math.abs(x) > WORLD - 30 || Math.abs(z) > WORLD - 30 || facDist(x, z) < 4) && n++ < 20);
  return addPlant(++plantId, x, z, size, Math.random() < 0.4, Math.random() * 6);
}
function removePlant(pl) { scene.remove(pl.mesh); const i = plants.indexOf(pl); if (i >= 0) plants.splice(i, 1); }

// bichos: presas fogem, grandões caçam
const PREY_TINTS = [{ skin: 0x8f7a58, belly: 0xc8b898 }, { skin: 0x5e6e4a, belly: 0xa2ac88 }, { skin: 0x7a5a48, belly: 0xb89c88 }, { skin: 0x9a8a62, belly: 0xd0c4a0 }];
// Plaquinha vermelha "!" em cima dos grandões: dá para ver de longe, até atrás das árvores.
let dangerTex;
function dangerTag() {
  dangerTex ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = 'rgba(210,40,30,.92)'; x.beginPath(); x.moveTo(32, 4); x.lineTo(60, 56); x.lineTo(4, 56); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 38px sans-serif'; x.textAlign = 'center'; x.fillText('!', 32, 51); return new THREE.CanvasTexture(c); })();
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: dangerTex, depthTest: false, fog: false }));
}
function placeTag(c) { if (!c.tag) return; c.tag.visible = !c.fled; const s = 1.2 + me.size * 0.5 + Math.hypot(c.x - pos.x, c.z - pos.z) * 0.025; c.tag.position.set(c.x, heightAt(c.x, c.z) + c.size * 2.3 + s * 0.6, c.z); c.tag.scale.set(s, s, 1); }
const PRED_TINT = { skin: 0x4a3c2c, belly: 0x8a7a60, stripes: true };
const ANIMALS = ['roedor', 'lagarto', 'ovelha', 'vaca'];
// mk = modelo (rex, raptor, tri… ou roedor, ovelha…), ti = cor (-1 predador)
function critterModel(mk, ti, size, type) {
  const model = mk === 'pessoa' ? makeHuman(ti) : ANIMALS.includes(mk) ? makeAnimal(mk) : makeDino(mk, ti < 0 ? PRED_TINT : PREY_TINTS[ti]);
  model.root.scale.setScalar(size * ({ roedor: 2, lagarto: 1.4, ovelha: 1.8, vaca: 1.3, pessoa: 2 }[type] || 1)); scene.add(model.root); return model;
}
function addCritter(id, type, mk, ti, threat, size, x, z, h) {
  const tag = null; // sem plaquinha: tem que ter suspense
  const c = { tag, id, kind: 'critter', type, mk, ti, size, threat, x, z, heading: h, tx: x, tz: z, th: h, speed: 0, wander: 0, bite: 0, model: critterModel(mk, ti, size, type) };
  critters.push(c); return c;
}
function removeCritter(c) { scene.remove(c.model.root); if (c.tag) scene.remove(c.tag); const i = critters.indexOf(c); if (i >= 0) critters.splice(i, 1); }
// Gente fora da cerca do parque (dá para atacar).
function spawnPerson() {
  let x, z, n = 0;
  do { x = FAC.x + (Math.random() * 2 - 1) * (FAC.hx + 35); z = FAC.z + (Math.random() * 2 - 1) * (FAC.hz + 35); } while ((facDist(x, z) < 3 || heightAt(x, z) < WATER + 0.3) && n++ < 30);
  return addCritter(++critterId, 'pessoa', 'pessoa', Math.floor(Math.random() * 5), false, 0.5 * (0.9 + Math.random() * 0.2), x, z, Math.random() * 6.28);
}
// Bicho novo perto de um jogador: presa do tamanho dele, ou grandão que caça.
function spawnCritter(threat, p) {
  let size, type, mk, ti = -1;
  if (threat) { size = predatorSize(p.size, Math.random()); type = mk = Math.random() < 0.6 ? 'rex' : 'raptor'; }
  else {
    // muito rato e lagarto, algumas ovelhas (aparecem mesmo antes de dar para comer), pouca vaca
    const W = { roedor: 6, lagarto: 6, compy: 2, ovelha: 2.5, vaca: 1, herbivoro: 1 };
    const ch = [...new Set([...preyChoices(p.size), 'ovelha'])]; let r = Math.random() * ch.reduce((a, k) => a + W[k], 0); type = ch.find((k) => (r -= W[k]) < 0) || ch[0]; size = preySize(type, p.size, Math.random()); ti = Math.floor(Math.random() * 4);
    mk = type === 'compy' ? 'raptor' : type === 'herbivoro' ? ['tri', 'stego', 'braqui'][Math.floor(Math.random() * 3)] : type;
  }
  let x, z, n = 0;
  do { const a = Math.random() * 6.28, rr = (threat ? 70 : 12) * Math.sqrt(p.size) + Math.random() * (threat ? 35 : 45) * Math.sqrt(p.size); x = p.x + Math.cos(a) * rr; z = p.z + Math.sin(a) * rr; } while ((heightAt(x, z) < WATER || Math.abs(x) > WORLD - 30 || Math.abs(z) > WORLD - 30 || Math.hypot(x, z) < 14 || facDist(x, z) < 4) && n++ < 20);
  return addCritter(++critterId, type, mk, ti, threat, size, x, z, Math.random() * 6.28);
}


// ---------- o mundo: quem cria a sala (ou joga sozinho) cuida dos bichos e plantas de todo mundo ----------
let role = 'solo', hostAway = false; // hostAway: o dono da sala saiu um pouquinho; enquanto isso cada um cuida dos seus bichos
const runsWorld = () => role !== 'guest' || hostAway;
function people() {
  const l = [{ x: pos.x, z: pos.z, size: me.size, diet: species(me.species).diet, local: true, fly: pos.y > heightAt(pos.x, pos.z) + 2 }];
  if (role === 'host') for (const f of friends.values()) if (f.tx !== undefined) l.push({ pid: f.id, x: f.tx, z: f.tz, size: f.size, diet: species(f.sp).diet, local: false, fly: (f.ty ?? 0) > heightAt(f.tx, f.tz) + 2 });
  return l;
}
// Mordida de alguém (eu ou o amigo) num bicho ou planta. Devolve a comida, se comeu.
function applyBite(c, who) {
  if (c.kind === 'plant') { if (!plants.includes(c) || !canEat(who, c)) return {}; chunks(c.x, c.z, c.size, 0x5d8a2e); removePlant(c); return { food: { kind: 'plant', size: c.size } }; }
  if (!critters.includes(c)) return {};
  if (c.dead) { // grandão derrotado: vários pedaços, cada um rende muito
    c.meat = (c.meat ?? CARCASS_BITES) - 1; chunks(c.x, c.z, c.size, 0x8a1c14); c.model.root.scale.multiplyScalar(0.94);
    if (c.meat <= 0) { removeCritter(c); return { food: carcassPiece(who.size), msg: 'Comeu tudo! Que banquete! 🍖🍖', long: true }; }
    return { food: carcassPiece(who.size), msg: `Nhac! Falta${c.meat > 1 ? 'm' : ''} ${c.meat} pedaço${c.meat > 1 ? 's' : ''} 🍖` };
  }
  if (!c.fled && isThreat(who, c)) {
    c.php ??= c.size * 5; c.php -= who.size; c.scared = 0.6; flashModel(c.model);
    if (c.php <= 0 && who.diet !== 'herb') { // carnívoro (ou alienígena) derruba o grandão e pode comer
      killCritter(c); sound('grow');
      if (!who.local) say(`Seu amigo derrubou o ${species(c.type).name}! Venham comer 🍖`, 3);
      return { msg: `Você derrubou o ${species(c.type).name}! Agora COMA 🍖`, long: true };
    }
    if (c.php <= 0) { c.fled = true; if (!who.local) say(`Seu amigo espantou o ${species(c.type).name}! 💪`, 3); sound('grow'); return { msg: `Você espantou o ${species(c.type).name}! 💪`, long: true }; }
    return { msg: 'Acertou! ⚔️' };
  }
  if (!canEat(who, c)) return {};
  c.hp ??= bitesFor(who.size, c.size); c.hp--; c.scared = 3; flashModel(c.model); chunks(c.x, c.z, c.size, c.type === 'pessoa' ? 0xd8d0bc : 0x8a1c14);
  if (c.hp > 0) return { msg: `Mordeu! Falta${c.hp > 1 ? 'm' : ''} ${c.hp} 🍖` };
  vanish(c); return { food: { kind: 'critter', type: c.type, size: c.size } };
}
// Grandão derrotado: tomba de lado e fica parado, virando comida.
function killCritter(c) { c.dead = true; c.threat = false; c.run = 0; c.fall = 0; c.model.chomp = 0; }
function layDead(c, dt) { c.fall = Math.min(1, (c.fall || 0) + dt * 1.5); c.model.root.rotation.z = c.fall * Math.PI / 2 * 0.95; c.model.root.position.y = heightAt(c.x, c.z) + c.fall * c.size * 0.35; }
// Último pedaço: o bicho encolhe e some em vez de sumir de repente.
const fading = [];
function vanish(c) { const i = critters.indexOf(c); if (i >= 0) critters.splice(i, 1); fading.push({ root: c.model.root, k: 1 }); if (c.tag) scene.remove(c.tag); }
// Pedacinhos voando da mordida (vermelho na carne, verde na planta).
const bits = [], bitGeo = new THREE.BoxGeometry(1, 1, 1);
function chunks(x, z, size, color) {
  if (Math.hypot(x - pos.x, z - pos.z) > 60 * Math.sqrt(me.size)) return;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 }), y = heightAt(x, z) + Math.max(0.3, size * 0.5);
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(bitGeo, mat); const s = (0.06 + Math.random() * 0.08) * Math.max(1, me.size * 0.6); m.scale.setScalar(s); m.position.set(x, y, z); scene.add(m);
    bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3).multiplyScalar(Math.max(1, Math.sqrt(me.size) * 0.8)), life: 0.8 + Math.random() * 0.4 }); }
}
function stepBits(dt) {
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; b.v.y -= 9.8 * dt * Math.max(1, Math.sqrt(me.size) * 0.8); b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 8; if (b.life <= 0) { scene.remove(b.m); bits.splice(i, 1); } }
  for (let i = fading.length - 1; i >= 0; i--) { const f = fading[i]; f.k -= dt * 2.5; f.root.scale.multiplyScalar(Math.max(0.01, 1 - dt * 5)); if (f.k <= 0) { scene.remove(f.root); fading.splice(i, 1); } }
}
// Rugido de predador: mais baixo de longe; perto demais de longe não se ouve.
function hearRoar(x, z, size) {
  const d = Math.hypot(x - pos.x, z - pos.z), far = 160 * Math.sqrt(me.size);
  if (d > far) return; roarArc(x, z); sound('roar', size, Math.max(0.12, 1 - d / far));
}
function stepWorld(dt) {
  const ps = people();
  for (let i = critters.length - 1; i >= 0; i--) {
    const c = critters[i];
    if (c.dead) { c.rot = (c.rot || 0) + dt; if (c.rot > 120) removeCritter(c); layDead(c, dt); continue; }
    // quem está mais perto: foge de quem pode comer, caça quem é menor
    let near = null, nd = 1e9; for (const p of ps) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < nd) { nd = d; near = p; } }
    const dx = near.x - c.x, dz = near.z - c.z, d = nd;
    const threat = !c.fled && !near.fly && isThreat(near, c), prey = canEat(near, c) && !near.fly;
    let want = c.heading, run = 0;
    c.scared = Math.max(0, (c.scared || 0) - dt);
    if (c.fled || c.scared > 0 || (prey && d < 10 * Math.sqrt(c.size) + 4 * near.size)) { want = Math.atan2(-dx, -dz); run = 1; }
    else if (threat && d < 26 * Math.sqrt(c.size)) {
      want = Math.atan2(dx, dz); run = 0.85;
      const warn = `Cuidado! Um ${species(c.type).name} grande está te caçando! ⚔️ ATACAR ou 🏃 CORRER`;
      if (near.local && !c.warned) { c.warned = true; say(warn, 3.5); } else if (!near.local && !(c.warnedP ||= new Set()).has(near.pid)) { c.warnedP.add(near.pid); netSend({ t: 'say', m: warn, s: 3.5 }, near.pid); }
    } else { c.wander -= dt; if (c.wander < 0) { c.wander = 2 + Math.random() * 4; c.heading += (Math.random() - 0.5) * 2; c.walk = Math.random() < 0.6 ? 0.35 : 0; } want = c.heading; run = c.walk || 0; }
    if (c.avoid > 0) { c.avoid -= dt; want = c.heading; }
    let dh = ((want - c.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.heading += dh * Math.min(1, dt * 4);
    if (c.freeze > 0) { c.freeze -= dt; run = 0; }
    const ws = 3.2 * Math.pow(near.size, 0.6);
    const v = run * ws * (threat ? 1.2 : prey ? 1.05 : 0.8);
    const cx = c.x + Math.sin(c.heading) * v * dt, cz = c.z + Math.cos(c.heading) * v * dt;
    if (heightAt(cx, cz) > WATER - 0.2 && Math.abs(cx) < WORLD - 20 && Math.abs(cz) < WORLD - 20 && !moveBlocked(cx, cz, c.size) && inFence(cx, cz) === inFence(c.x, c.z)) { c.x = cx; c.z = cz; } else if (!(c.avoid > 0)) { c.heading += (Math.random() < 0.5 ? 1 : -1) * (1.6 + Math.random()); c.avoid = 1.2 + Math.random(); c.wander = Math.max(c.wander || 0, c.avoid); }
    c.run = run;
    c.model.root.position.set(c.x, heightAt(c.x, c.z), c.z); c.model.root.rotation.y = c.heading; placeTag(c);
    if (Math.hypot(c.x - pos.x, c.z - pos.z) < 70 * Math.sqrt(me.size)) animateDino(c.model, dt, run * 1.2, t + i);
    c.bite -= dt;
    // de vez em quando o predador ruge: todo mundo ouve e vê o arco de onde veio
    if (c.threat && !c.fled && (c.growl = (c.growl ?? 8 + Math.random() * 20) - dt) < 0) {
      c.growl = 15 + Math.random() * 25; c.model.roar = 1;
      hearRoar(c.x, c.z, c.size); netSend({ t: 'e', k: 'proar', x: +c.x.toFixed(1), z: +c.z.toFixed(1), sz: +c.size.toFixed(2) });
    }
    if (threat && d < c.size * 0.75 + near.size * 0.4 && c.bite < 0) {
      c.bite = 1.2; c.model.chomp = 1;
      if (near.local) { if (hurtCd < 0) { hurtCd = 0.6; bitten(22); netSend({ t: 'e', k: 'ouch' }); } }
      else netSend({ t: 'bitten', dmg: 22 }, near.pid);
    }
    if (Math.min(...ps.map((p) => Math.hypot(p.x - c.x, p.z - c.z) / Math.sqrt(p.size))) > 140) removeCritter(c);
  }
  for (let i = plants.length - 1; i >= 0; i--) { const pl = plants[i]; if (Math.min(...ps.map((p) => Math.hypot(p.x - pl.x, p.z - pl.z) / Math.sqrt(p.size))) > 90) removePlant(pl); }
  // cada jogador precisa de comida e de um pouco de perigo por perto
  for (const p of ps) {
    const r = 70 * Math.sqrt(p.size), near = (o) => Math.hypot(o.x - p.x, o.z - p.z) < r;
    const plantWant = p.diet === 'carn' ? 40 : 70, preyWant = p.diet === 'herb' ? 16 : 28, predWant = [1, 1, 1, 2, 2][stageOf(p.size)];
    let np = plants.filter(near).length; while (np++ < plantWant && plants.length < 220) spawnPlant(p);
    const cs = critters.filter(near), preds = critters.filter((c) => c.threat && !c.fled && !c.dead && Math.hypot(c.x - p.x, c.z - p.z) < 130 * Math.sqrt(p.size)).length;
    const preysNear = cs.filter((c) => !c.threat).length;
    for (let k = preysNear; k < Math.min(preyWant, preysNear + 3) && critters.length < 90; k++) spawnCritter(false, p);
    if (preds < predWant && critters.length < 90) spawnCritter(true, p);
    if (facDist(p.x, p.z) < 200 && critters.filter((c) => c.type === 'pessoa').length < 6 && critters.length < 96) spawnPerson();
  }
}
function bitten(dmg) {
  sound('hurt', 2); flash();
  if (hurt(me, dmg)) { pos.set(0, heightAt(0, 0), 2); player.root.position.copy(pos); say('Ai! Você fugiu de volta para o ninho 🥚', 3); }
}
// Tablet de quem entrou na sala: só mostra o que o outro manda, deslizando suave.
function stepGuestWorld(dt) {
  const k = 1 - Math.exp(-dt * 10);
  critters.forEach((c, i) => {
    c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.heading += ((((c.th - c.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI)) * k;
    c.model.root.position.set(c.x, heightAt(c.x, c.z), c.z); c.model.root.rotation.y = c.heading; placeTag(c);
    if (c.dead) return layDead(c, dt);
    if (Math.hypot(c.x - pos.x, c.z - pos.z) < 70 * Math.sqrt(me.size)) animateDino(c.model, dt, (c.run || 0) * 1.2, t + i);
  });
}
function worldSnapshot() {
  return { t: 'w', cr: critters.map((c) => [c.id, c.type, c.mk, c.ti, c.threat ? 1 : 0, +c.size.toFixed(3), +c.x.toFixed(2), +c.z.toFixed(2), +c.heading.toFixed(2), +(c.run || 0).toFixed(2), c.fled ? 1 : 0, c.model.chomp > 0.8 ? 1 : 0, c.dead ? 1 : 0, c.meat ?? CARCASS_BITES]) };
}
function plantSnapshot() { return { t: 'pl', pl: plants.map((p) => [p.id, +p.x.toFixed(2), +p.z.toFixed(2), +p.size.toFixed(2), p.berry ? 1 : 0, +p.rot.toFixed(2)]) }; }
function applyWorld(m) {
  const seen = new Set();
  for (const [id, type, mk, ti, th, size, x, z, h, run, fled, chomp, dead, meat] of m.cr) {
    seen.add(id); let c = critters.find((k) => k.id === id);
    if (!c) c = addCritter(id, type, mk, ti, !!th, size, x, z, h);
    Object.assign(c, { tx: x, tz: z, th: h, run, fled: !!fled }); if (chomp) c.model.chomp = 1;
    if (dead && !c.dead) killCritter(c); if (dead && meat < (c.meat ?? CARCASS_BITES)) { chunks(c.x, c.z, c.size, 0x8a1c14); c.model.root.scale.multiplyScalar(0.94); c.meat = meat; }
  }
  for (const c of [...critters]) if (!seen.has(c.id)) (Math.hypot(c.x - pos.x, c.z - pos.z) < 30 * Math.sqrt(me.size) ? vanish(c) : removeCritter(c));
}
function applyPlants(m) {
  const seen = new Set();
  for (const [id, x, z, size, berry, rot] of m.pl) { seen.add(id); if (!plants.some((p) => p.id === id)) addPlant(id, x, z, size, !!berry, rot); }
  for (const p of [...plants]) if (!seen.has(p.id)) removePlant(p);
}

const marker = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, depthWrite: false }));
marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);
function flashModel(m) { m.root.traverse((o) => { if (o.isMesh && o.material.emissive && !o.userData.hit) { o.userData.hit = true; const e = o.material; const old = e.emissiveIntensity; o.material = e.clone(); o.material.emissive = new THREE.Color(0xff2a1a); o.material.emissiveIntensity = 0.8; setTimeout(() => { o.material.dispose(); o.material = e; e.emissiveIntensity = old; o.userData.hit = false; }, 160); } }); }

let critterId = 0;
function scareNear(x, z, size) { if (!runsWorld()) return; for (const c of critters) { const d = Math.hypot(c.x - x, c.z - z); if (d < 18 * size && c.size < size * 1.6) c.scared = 4; } }

function roar() {
  if (state !== 'play' || roarCd > 0) return;
  roarCd = 2.5; player.roar = 1; sound('roar', me.size); netSend({ t: 'e', k: 'roar' });
  scareNear(pos.x, pos.z, me.size);
}

// ---------- fogo dos dragões: queima árvores, frita bichos e seca rios por um tempo ----------
const flames = [], flameGeo = new THREE.IcosahedronGeometry(1, 1);
const flameMats = [0xffe45c, 0xff9418, 0xe23c0a, 0x4a4542, 0xdfe6ea].map((c, i) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: i >= 3 ? 0.45 : 0.9, depthWrite: false, fog: i >= 3 }));
const burning = [], drySpots = [];
let WILD = []; // pterossauros selvagens do céu (o fogo derruba)
let fireCd = 0, fireT = 0, fireDir = null;
const FIRE_TIME = 1.2, FIRE_CD = 2.6, TREE_BACK = 70, DRY_TIME = 35;
const isDry = (x, z) => drySpots.some((s) => Math.hypot(x - s.x, z - s.z) < s.r);
function puff(p, v, s, life, kind) {
  if (flames.length > 500) return;
  const m = new THREE.Mesh(flameGeo, flameMats[kind]); m.position.copy(p); m.scale.setScalar(s); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); scene.add(m);
  flames.push({ m, v, life, max: life, s, kind });
}
// Direção do jato: em frente; voando, aponta para o chão lá na frente.
function fireAim(model, heading, size, flying) {
  const a = flying ? 0.62 : 0.2, dir = new THREE.Vector3(Math.sin(heading) * Math.cos(a), -Math.sin(a), Math.cos(heading) * Math.cos(a));
  const mouth = model.head.getWorldPosition(new THREE.Vector3()).addScaledVector(dir, 0.45 * size);
  let L = 6 * Math.pow(size, 0.85) + 4; // voando alto, o jato vai até o chão
  if (flying) L = Math.max(L, (mouth.y - Math.max(heightAt(mouth.x + dir.x * L, mouth.z + dir.z * L), WATER)) / Math.sin(a) + 2 * size);
  return { mouth, dir, L: Math.min(L, 90) };
}
// Pontos do chão atingidos pelo jato (o mesmo cálculo vale para quem recebe pela rede).
function firePoints(mouth, dir, size, L) {
  const out = [];
  for (let k = 1; k <= 8; k++) {
    const d = L * k / 8, p = mouth.clone().addScaledVector(dir, d), g = Math.max(heightAt(p.x, p.z), WATER);
    const r = 0.6 * size + d * 0.18;
    if (p.y - g < 4 + r + size) { out.push([+p.x.toFixed(1), +p.z.toFixed(1), +r.toFixed(2)]); if (p.y < g) break; }
  }
  return out;
}
function breatheFire() {
  if (state !== 'play' || !player || !species(me.species).fire || fireCd > 0) return;
  fireCd = FIRE_CD; fireT = FIRE_TIME; player.roar = 1; sound('fire', me.size);
  const { mouth, dir, L } = fireAim(player, player.heading, me.size, !!player.flying); fireDir = dir;
  const pts = firePoints(mouth, dir, me.size, L); if (Q.has('teste')) window.__fire = { pts, mouth: mouth.toArray(), dir: dir.toArray(), L, w: pts.map(([x, z]) => +waterDist(x, z).toFixed(1)) };
  setTimeout(() => { if (state === 'play') fireEffects(pts, me.size, runsWorld(), true); }, 250);
  WILD.forEach((f, i) => { if (f.down) return; const p = f.m.root.position, v = p.clone().sub(mouth), along = Math.max(0, Math.min(L, v.dot(dir)));
    if (v.addScaledVector(dir, -along).length() < 3 + 1.2 * me.size + f.m.root.scale.x * 1.2) { downPtero(i, true); netSend({ t: 'e', k: 'ptero', i }); } }); // o fogo chega um pouquinho depois
  netSend({ t: 'e', k: 'fire', p: pts, sz: +me.size.toFixed(2), d: [+dir.x.toFixed(2), +dir.y.toFixed(2), +dir.z.toFixed(2)], l: +L.toFixed(1) });
}
function burnTree(tr) {
  if (tr.burnt) return; tr.burnt = TREE_BACK; tr.bites = 4; burning.push(tr);
  trees.crown.setColorAt(tr.i, new THREE.Color(0x2a2522)); trees.crown.instanceColor.needsUpdate = true; tr.fire = 6;
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  trees.crown.getMatrixAt(tr.i, m); m.decompose(p, q, s); s.setScalar(tr.s * 0.55); m.compose(p, q, s); trees.crown.setMatrixAt(tr.i, m); trees.crown.instanceMatrix.needsUpdate = true;
}
function fryCritter(c, local) {
  if (c.type === 'pessoa') { c.scared = 6; return; } // gente só sai correndo
  if (c.threat && !c.fled) { c.php ??= c.size * 5; c.php -= 4; c.scared = 2; flashModel(c.model); if (c.php > 0) return; }
  killCritter(c); c.fried = true; c.meat = c.threat || c.type === 'herbivoro' ? 4 : c.type === 'vaca' || c.type === 'ovelha' ? 2 : 1;
  c.model.root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(0x6b3a16), 0.75); if (o.material.emissive) o.material.emissiveIntensity = 0; } });
  chunks(c.x, c.z, c.size, 0x3a2210);
  if (local) say(c.threat ? `Você fritou o ${species(c.type).name}! Agora COMA 🍗` : 'Bicho frito! Agora COMA 🍗', 2.5);
}
// Efeitos no mundo: árvores e rios em todo tablet; bichos só onde o mundo é cuidado (sozinho ou dono da sala).
function fireEffects(pts, size, doCritters, local) {
  let dried = false, burnt = 0, fried = 0;
  for (const [x, z, r] of pts) {
    for (const tr of trees.list) if (!tr.burnt && Math.abs(tr.x - x) < r + 3 && Math.hypot(tr.x - x, tr.z - z) < r + 1.2 * tr.s) { burnTree(tr); burnt++; }
    if (doCritters) for (const c of [...critters]) if (!c.dead && Math.hypot(c.x - x, c.z - z) < r + c.size * 0.6) { fryCritter(c, local); fried++; }
    if (waterDist(x, z) < 1 && !isDry(x, z)) {
      const rr = Math.max(4, r * 1.6), mesh = new THREE.Mesh(new THREE.CircleGeometry(rr, 28), new THREE.MeshStandardMaterial({ color: 0x8a7350, roughness: 1, transparent: true, opacity: 0.95 }));
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, WATER + 0.04, z); mesh.receiveShadow = true; scene.add(mesh);
      drySpots.push({ x, z, r: rr, t: DRY_TIME, mesh }); dried = true;
    }
  }
  if (local && dried && !fried) say('O fogo secou o rio! 💨 (a água volta daqui a pouco)', 2.5);
  else if (local && burnt && !fried) say('Árvore queimando! 🔥🌲', 1.5);
}
function stepFire(dt) {
  fireCd -= dt; fireBtn.classList.toggle('wait', fireCd > 0 && fireT <= 0);
  if (fireT > 0 && player) { // jato saindo da boca
    fireT -= dt; fireBtn.classList.toggle('on', fireT > 0); player.roar = 1;
    const { mouth, dir, L } = fireAim(player, player.heading, me.size, !!player.flying); jet(mouth, dir, me.size, L);
  }
  for (const f of friends.values()) if (f.fireT > 0 && f.fireDir) { f.fireT -= dt; f.model.roar = 1; const dir = new THREE.Vector3(...f.fireDir), mouth = f.model.head.getWorldPosition(new THREE.Vector3()).addScaledVector(dir, 0.45 * f.size); jet(mouth, dir, f.size, f.fireL || 10); }
  for (let i = flames.length - 1; i >= 0; i--) {
    const f = flames[i]; f.life -= dt; if (f.life <= 0) { scene.remove(f.m); flames.splice(i, 1); continue; }
    const k = f.life / f.max; f.m.position.addScaledVector(f.v, dt); f.v.multiplyScalar(1 - dt * (f.kind >= 3 ? 0.8 : 1.6)); f.v.y += dt * (f.kind >= 3 ? 1.2 : 2) * f.s;
    f.m.scale.setScalar(f.s * (f.kind >= 3 ? 2 - k : 0.4 + (1 - k) * 2.2) * Math.min(1, k * 5));
    if (f.kind < 3) { const nk = k > 0.75 ? 0 : k > 0.45 ? 1 : k > 0.18 ? 2 : 3; if (nk > f.kind) { f.kind = nk; f.m.material = flameMats[nk]; } }
  }
  for (let i = burning.length - 1; i >= 0; i--) { // árvore em chamas por uns segundos, depois só o tronco preto até brotar de novo
    const tr = burning[i]; tr.burnt -= dt;
    if (tr.fire > 0) { tr.fire -= dt; if (Math.random() < dt * 14 && Math.hypot(tr.x - pos.x, tr.z - pos.z) < 140) { const y = tr.y + tr.s * (5 + Math.random() * 5); puff(new THREE.Vector3(tr.x + (Math.random() - 0.5) * 2 * tr.s, y, tr.z + (Math.random() - 0.5) * 2 * tr.s), new THREE.Vector3(0, 2 + Math.random() * 2, 0), 0.6 + Math.random() * tr.s * 0.6, 1 + Math.random(), tr.fire > 1.5 ? 1 : 3); } }
    if (tr.burnt <= 0) { tr.burnt = 0; tr.bites = 0; trees.crown.setColorAt(tr.i, new THREE.Color(0xffffff)); trees.crown.instanceColor.needsUpdate = true; shrinkTree(tr, 0); burning.splice(i, 1); }
  }
  for (let i = drySpots.length - 1; i >= 0; i--) { // rio seco: solta vapor e depois a água volta devagar
    const s = drySpots[i]; s.t -= dt;
    if (s.t > DRY_TIME - 4 && Math.random() < dt * 7) puff(new THREE.Vector3(s.x + (Math.random() - 0.5) * s.r, WATER + 0.3, s.z + (Math.random() - 0.5) * s.r), new THREE.Vector3(0, 1.5 + Math.random(), 0), 0.4 + Math.random() * 0.5, 2 + Math.random(), 4);
    s.mesh.material.opacity = 0.95 * Math.min(1, s.t / 5);
    if (s.t <= 0) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); drySpots.splice(i, 1); }
  }
}
function jet(mouth, dir, size, L) {
  const sp = L * 1.7;
  for (let n = 0; n < 3; n++) {
    const v = dir.clone().multiplyScalar(sp * (0.8 + Math.random() * 0.4)).add(new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(sp * 0.12));
    puff(mouth.clone(), v, 0.3 * size + 0.12, 0.6 + Math.random() * 0.3, 0);
  }
}

// Pterossauro selvagem atingido pelo fogo: cai girando e pegando fogo; no chão vira comida (frito).
function downPtero(i, local) {
  const f = WILD[i]; if (!f || f.down) return;
  f.down = { vy: 0, spin: 0, t: 0, landed: false };
  f.m.root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(0x6b3a16), 0.75); } });
  if (local) { say('Pterossauro frito! Ele caiu no chão 🔥🍗', 3); sound('grow'); }
}
function fallPtero(f, dt) {
  const d = f.down, M = f.m.root; d.t += dt;
  if (!d.landed) {
    d.vy -= 14 * dt; M.position.y += d.vy * dt; d.spin += dt * 5; M.rotation.z = d.spin; M.rotation.x = 0.6;
    if (Math.random() < dt * 25) puff(M.position.clone(), new THREE.Vector3(0, 2, 0), 0.5 + M.scale.x * 0.3, 0.8, Math.random() < 0.5 ? 1 : 3);
    const g = Math.max(heightAt(M.position.x, M.position.z), WATER);
    if (M.position.y <= g) {
      d.landed = true; scene.remove(M); chunks(M.position.x, M.position.z, 1, 0x3a2210);
      if (runsWorld() && state === 'play') { const c = addCritter(++critterId, 'ptero', 'ptero', -1, false, M.scale.x * 0.8, M.position.x, M.position.z, Math.random() * 6.28); fryCritter(c, false); c.meat = 3; }
    }
  } else if (d.t > 90) { // um tempo depois, outro pterossauro aparece no céu
    const s = M.scale.x; f.m = makeFlyer(); f.m.flying = true; f.m.root.scale.setScalar(s); scene.add(f.m.root); f.down = null;
  }
}

// ---------- laço ----------
const clock = new THREE.Clock();
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let t = 0;

function moveBlocked(x, z, r) { for (const s of solids) { const dx = x - s.x, dz = z - s.z, rr = s.r + r * 0.3; if (dx * dx + dz * dz < rr * rr && r < 4.5) return s; } return null; }

function update(dt) {
  t += dt;
  if (state === 'menu') {
    if (VIEW === null) preview.group.rotation.y += dt * 0.35; else preview.group.rotation.y = VIEW; animateDino(preview.dino, dt, 0, t);
    const c = preview.group.position; if (VIEW === null) { camera.position.set(c.x + 10.5, c.y + 3.4, c.z + 3); camera.lookAt(c.x - 0.5, c.y + 2.2, c.z - 2.2); } else if (Q.get('vista') === 'nuca') { camera.position.set(c.x + 4, c.y + 4.5, c.z); camera.lookAt(c.x - 1, c.y + 2.6, c.z); } else { camera.position.set(c.x + 8.5, c.y + 2.6, c.z); camera.lookAt(c.x, c.y + 2.1, c.z); }
    sun.position.copy(c).addScaledVector(SUN_DIR, 60); sun.target.position.copy(c); sun.shadow.camera.left = sun.shadow.camera.bottom = -15; sun.shadow.camera.right = sun.shadow.camera.top = 15; sun.shadow.camera.updateProjectionMatrix();
    return;
  }
  const sp = species(me.species), size = me.size, inp = readInput();
  roarCd -= dt; hurtCd -= dt; stepFire(dt); player.roar = Math.max(0, (player.roar || 0) - dt * 1.2);
  // andar (tanque: lados giram, frente anda)
  // descanso automático: parado uns 3 segundos (fora da água) ele deita; mexeu, levanta
  const airborne = pos.y > heightAt(pos.x, pos.z) + 1.2 && pos.y > WATER + 1;
  const busy = Math.hypot(inp.x, inp.y) > 0.3 || eatHeld || runHeld || player.wantFly || airborne;
  still = busy ? 0 : still + dt;
  if (busy) setRest(false); else if (still > 3 && heightAt(pos.x, pos.z) > WATER) setRest(true);
  const running = (runHeld || keys.has('ShiftLeft') || keys.has('ShiftRight')) && !resting && inp.y < -0.2;
  // água: na boca dá para beber; funda, o dinossauro afunda um pouco e nada
  const ground = heightAt(pos.x, pos.z), depth = WATER - ground, swimming = !player.wantFly && !airborne && depth > 0.5 * size;
  const mouthWet = heightAt(pos.x + Math.sin(player.heading) * 0.9 * size, pos.z + Math.cos(player.heading) * 0.9 * size) < WATER && !isDry(pos.x + Math.sin(player.heading) * 0.9 * size, pos.z + Math.cos(player.heading) * 0.9 * size);
  const drinking = !airborne && mouthWet && (eatHeld || eatPress) && me.thirst < 100 && !running;
  if (drinking && !player.drinkSaid) { say('Bebendo água 💧', 1.5); player.drinkSaid = true; } if (!drinking) player.drinkSaid = false;
  player.drinkHold = drinking ? 0.4 : Math.max(0, (player.drinkHold || 0) - dt); player.drinking = player.drinkHold > 0;
  player.drinkPose = (player.drinkPose || 0) + ((player.drinking ? 1 : 0) - (player.drinkPose || 0)) * Math.min(1, dt * 6);
  if (swimming && !player.swimSaid) { say('Nadando! 🌊', 1.5); player.swimSaid = true; } if (!swimming) player.swimSaid = false;
  const starving = stepNeeds(me, dt, { running, resting, drinking });
  if (starving && !player.starveSaid) { say(me.thirst <= 0 ? 'Com sede! Procure um rio 💧' : 'Com fome! Coma alguma coisa 🍖', 3); player.starveSaid = true; } if (!starving) player.starveSaid = false;
  if (me.hp <= 0) { hurt(me, 1); pos.set(0, heightAt(0, 0), 2); say('Você desmaiou e voltou para o ninho 🥚', 3); }
  player.heading -= (resting ? 0 : inp.x) * dt * 2.4 / Math.pow(size, 0.15);
  walkSpeed = 3.2 * sp.speed * Math.pow(size, 0.6);
  const fwd = resting ? 0 : -inp.y, speed = walkSpeed * (running ? 1.9 : 1) * (airborne ? 2.3 : 1) * (swimming ? 0.5 : depth > 0 ? 0.75 : 1) * (fwd < 0 ? 0.5 : 1);
  const nx = pos.x + Math.sin(player.heading) * fwd * speed * dt, nz = pos.z + Math.cos(player.heading) * fwd * speed * dt;
  if ((airborne || !moveBlocked(nx, nz, size)) && inFence(nx, nz) === inFence(pos.x, pos.z) && Math.abs(nx) < WORLD - 15 && Math.abs(nz) < WORLD - 15) { pos.x = nx; pos.z = nz; }
  const swimY = WATER - 0.5 * size + Math.sin(t * 2.2) * 0.04 * size;
  if (player.wantFly) { const dir = (altHeld || (keys.has('KeyQ') ? 1 : keys.has('KeyZ') ? -1 : 0)); flyAlt = Math.min(1, Math.max(0, flyAlt + dir * dt * 0.28)); }
  altBox.classList.toggle('show', !!player.wantFly);
  const airY = Math.max(heightAt(pos.x, pos.z), WATER) + 2 + (2 + 2.5 * size) * (0.4 + flyAlt * 8) + Math.sin(t * 1.3) * 0.3 * size;
  pos.y += ((player.wantFly ? airY : swimming ? swimY : heightAt(pos.x, pos.z)) - pos.y) * Math.min(1, dt * (player.wantFly || airborne ? 1.6 : 6));
  player.flying = player.wantFly || airborne; player.dive = player.wantFly ? -(altHeld || (keys.has('KeyQ') ? 1 : keys.has('KeyZ') ? -1 : 0)) : 0;
  player.rest = (player.rest || 0) + ((resting ? 1 : 0) - (player.rest || 0)) * Math.min(1, dt * 3);
  player.root.position.copy(pos); player.root.position.y -= player.rest * 0.3 * size; player.root.rotation.y = player.heading; player.root.scale.setScalar(size);
  const babyHead = 1 + 0.5 * Math.max(0, 1 - (size - 1) / 3); player.head.scale.setScalar(babyHead);
  player.spd = (swimming ? 1.2 : 1) * Math.max(swimming ? 0.6 : 0, Math.abs(fwd) * Math.min(1.5, speed / (3 * Math.pow(size, 0.6)))); player.sw = swimming;
  animateDino(player, dt, player.spd, t);
  if (player.eatAnim > 0) { // comendo: abaixa a cabeça, puxa e mastiga
    player.eatAnim -= dt; const e = Math.sin(Math.max(0, player.eatAnim) / 0.6 * Math.PI);
    player.head.rotation.x += (player.eatUp ? -0.6 : player.dragon ? 0.22 : 0.7) * e; // dragão: abaixa o corpo, não dobra a cabeça player.jaw.rotation.x = Math.max(player.jaw.rotation.x, Math.abs(Math.sin(t * 14)) * 0.45 * e);
    player.root.rotation.x = (player.eatUp ? -0.15 : player.dragon ? 0.32 : 0.12) * e;
  } else { player.pitch = (player.pitch || 0) + ((player.wantFly ? -altHeld * (player.dragon ? 0.3 : 0.45) : 0) - (player.pitch || 0)) * Math.min(1, dt * 5); player.root.rotation.x = player.pitch; }
  if (player.drinkPose > 0.01) { const k = player.drinkPose; const hp = player.head.getWorldPosition(new THREE.Vector3());
    player.dip = Math.min(0.75, Math.max(0, (player.dip || 0) + (hp.y > WATER + 0.12 * size ? 1 : -1) * dt * 0.8));
    player.root.rotation.x += player.dip * k; player.root.position.y -= Math.sin(player.dip) * 0.35 * size * k; player.head.rotation.x += (0.55 + Math.sin(t * 2.4) * 0.05 - player.head.rotation.x) * k; player.jaw.rotation.x += (0.15 + (0.5 + 0.5 * Math.sin(t * 4.8)) * 0.15 - player.jaw.rotation.x) * k; }

  // comer: o botão mostra o que está na frente da boca; cada aperto é uma mordida.
  // Com um grandão agressor perto, o mesmo botão vira ATACAR.
  const mx = pos.x + Math.sin(player.heading) * 0.75 * size, mz = pos.z + Math.cos(player.heading) * 0.75 * size;
  let target = null, foe = null, best = 1e9;
  if (!airborne) for (const c of critters) { if (c.fled || c.dead || !isThreat(me, c)) continue; const d = Math.hypot(c.x - mx, c.z - mz); if (d < 1.3 * size + c.size * 0.7 + 0.4 && d < best) { best = d; foe = c; } }
  best = 1e9;
  if (!foe && !airborne) for (const c of critters) { const d = Math.hypot(c.x - mx, c.z - mz); if (d < 1.2 * size + c.size * (c.dead ? 1.1 : 0.6) + 0.4 && (c.dead || canEat(me, c)) && d < best) { best = d; target = c; } }
  if (!foe && !target && !airborne) for (const p of plants) { const d = Math.hypot(p.x - mx, p.z - mz); if (d < 1.0 * size + p.size * 0.5 + 0.3 && canEat(me, p) && d < best) { best = d; target = p; } }
  if (!foe && !target && !airborne && me.species === 'braqui' && size >= 4) { best = 1e9; for (const tr of trees.list) { if (tr.bites >= 4) continue; const d = Math.hypot(tr.x - mx, tr.z - mz); if (d < 0.7 * size + 1.5 && d < best) { best = d; target = tr; } } }
  const icon = foe ? '⚔️' : target ? (target.kind === 'tree' ? '🌲' : target.kind === 'plant' ? '🌿' : '🍖') : mouthWet ? '💧' : '🌿';
  if (eatBtn.dataset.icon !== icon) { eatBtn.dataset.icon = icon; eatBtn.firstChild.textContent = icon; eatBtn.lastChild.textContent = icon === '💧' ? 'BEBER' : icon === '⚔️' ? 'ATACAR' : 'COMER'; }
  eatBtn.classList.toggle('off', !target && !foe && !mouthWet); eatBtn.classList.toggle('ready', !!(target || foe)); eatBtn.classList.toggle('fight', !!foe);
  const aim = foe || target;
  marker.visible = !!aim; marker.material.color.set(foe ? 0xff4030 : 0xffe08a);
  if (aim) { const r = foe ? foe.size * 0.8 : aim.size * (aim.dead ? 1.1 : 0.7) + 0.2; marker.position.set(aim.x, heightAt(aim.x, aim.z) + 0.05, aim.z); marker.scale.setScalar(r * (1 + Math.sin(t * 6) * 0.08)); }
  biteCd -= dt;
  if ((eatHeld || eatPress) && aim && biteCd <= 0) {
    eatPress = false; biteCd = foe ? 0.5 : 0.45; player.chomp = 1; player.eatAnim = foe ? 0 : 0.6; player.eatUp = false; sound('chomp', me.size); netSend({ t: 'e', k: 'chomp' });
    const who = { size: me.size, diet: sp.diet, local: true };
    if (aim.kind === 'tree') { player.eatUp = true; onAte(eat(me, { kind: 'plant', size: aim.size })); say('Folhas de pinheiro! 🌲', 0.9); chunks(aim.x, aim.z, 1, 0x2f5a22); shrinkTree(aim, ++aim.bites); netSend({ t: 'e', k: 'tree', i: aim.i, b: aim.bites }); }
    else if (!runsWorld()) netSend({ t: 'act', id: aim.id, plant: aim.kind === 'plant', sz: me.size, diet: sp.diet });
    else { const r = applyBite(aim, who); if (r.food) onAte(eat(me, r.food)); if (r.msg) say(r.msg, r.long ? 3 : 0.9); }
  }
  if (!aim) eatPress = false;

  if (runsWorld()) stepWorld(dt); else stepGuestWorld(dt);
  if (Math.hypot(pos.x - grassAt.x, pos.z - grassAt.z) > 12) placeGrass(pos.x, pos.z);

  // câmera atrás, mais longe quanto maior
  // câmera: segue devagar para trás do dinossauro quando ele anda numa direção;
  // o dedo no lado direito gira e inclina, e depois de um tempo ela volta sozinha, suave
  const moving = Math.abs(fwd) > 0.2;
  let dy = ((player.heading - camYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; camYaw += dy * (1 - Math.exp(-dt * (moving ? 0.9 : 0.15)));
  if (camDrag.id === null) { camDrag.idle += dt; if (camDrag.idle > 1.5 && moving) { const k = 1 - Math.exp(-dt * 0.6); camDrag.yaw -= camDrag.yaw * k; camDrag.pitch -= camDrag.pitch * k; } }
  const yaw = camYaw + camDrag.yaw, pitch = 0.32 + camDrag.pitch;
  const dist = (3.4 * Math.pow(size, 0.75) + 1.6) * zoom, look = new THREE.Vector3(pos.x, pos.y + 0.75 * size, pos.z);
  const want = new THREE.Vector3(look.x - Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z - Math.cos(yaw) * Math.cos(pitch) * dist);
  want.y = Math.max(want.y, heightAt(want.x, want.z) + 0.5, WATER + 0.3);
  camera.position.lerp(want, 1 - Math.exp(-dt * 4));
  camera.lookAt(look.x + Math.sin(yaw) * size * 0.8, look.y, look.z + Math.cos(yaw) * size * 0.8);
  scene.fog.density = 0.006 / Math.pow(size, 0.45) / (1 + Math.max(0, pos.y - Math.max(WATER, heightAt(pos.x, pos.z))) / 12);
  const ext = 12 + 10 * size; sun.position.copy(pos).addScaledVector(SUN_DIR, 80 + ext); sun.target.position.copy(pos);
  const sc = sun.shadow.camera; if (sc.right !== ext) { sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.far = 300 + ext * 2; sc.updateProjectionMatrix(); }

  // hud
  const st = stageOf(me.size), next = STAGES[st + 1];
  ui.stage.textContent = STAGES[st].name; ui.grow.style.width = (next ? (me.size - STAGES[st].size) / (next.size - STAGES[st].size) * 100 : 100) + '%';
  for (const [el, v] of [[ui.hp, me.hp], [ui.food, me.hunger], [ui.water, me.thirst]]) { el.style.width = v + '%'; el.classList.toggle('low', v < 25); }
  if (msgTimer > 0 && (msgTimer -= dt) <= 0) ui.msg.hidden = true;
  player.lastStage = st;
  if (player.quad && st >= 3) { // o Xenossauro filhote anda de 4; adulto fica de pé
    const old = player; scene.remove(old.root); player = makeDino('alien'); Object.assign(player, { heading: old.heading, lastStage: st, rest: old.rest, quad: false }); scene.add(player.root);
    say('Seu Xenossauro ficou de pé! 👽', 3);
  }
}
function onAte(r) {
  if (!r.ok) return;
  if (r.grew) { sound('grow'); say(r.stage === STAGES.length - 1 ? `Você virou um ${STAGES[r.stage].name}! 🦖` : `Você cresceu! Agora é ${STAGES[r.stage].name}`, 3); }
}
let flashEl; function flash() { flashEl ||= Object.assign(document.body.appendChild(document.createElement('div')), { style: 'position:fixed;inset:0;background:rgba(200,0,0,.35);pointer-events:none;transition:opacity .4s;opacity:0' }); flashEl.style.opacity = 1; setTimeout(() => flashEl.style.opacity = 0, 80); }


// ---------- até 4 jogadores: quem cria a sala manda o mundo (bichos, plantas, hora do dia) e repassa o resto ----------
const FAKE = Q.has('fakenet');
const PCOL = ['#e9c46a', '#6ac8f0', '#f07ab8', '#9be86a'];
let net = null, netTimer = 0, plantTimer = 0, roomCode = '';
const friends = new Map(); // id -> { sp, model, tag, x, y, z, h, size, ... }
const roomEl = document.getElementById('room'), arrowTpl = document.getElementById('friend-arrow');
// dono: para = id de um convidado (ou todos); convidado: sempre para o dono
function netSend(obj, to, except) { net?.send(obj, to, except); }
function roomText() {
  if (role === 'solo') { roomEl.hidden = !back; if (back) roomEl.innerHTML = `Sala <b>${roomCode}</b> · procurando os amigos…`; return; }
  const n = 1 + friends.size; roomEl.hidden = false;
  roomEl.innerHTML = `Sala <b>${roomCode}</b> · ` + (role === 'host' && n === 1 ? 'esperando amigos…' : `${n} jogando${role === 'host' && n < 4 ? ' (cabem 4)' : ''}`);
}
function closeNet() { tries++; net?.close(); net = null; back = null; role = 'solo'; hostAway = false; for (const id of [...friends.keys()]) dropFriend(id); gone.clear(); apps.clear(); quietFor.clear(); roomEl.hidden = true; }
function dropFriend(id) { const f = friends.get(id); if (!f) return; scene.remove(f.model.root, f.tag); f.arrow.remove(); friends.delete(id); }

// Quem sai do aplicativo some da tela dos outros na hora; quando volta, entra de novo com o mesmo dinossauro (igual ao Mar do Polvo).
const AWAY = 4, DROP = 14, KICK = 45; // segundos calado: some da tela · o convidado desiste dessa ligação · o dono desliga o convidado
const store = { get(k) { try { return JSON.parse(localStorage.getItem('dinos.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('dinos.' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } } };
const newId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
const myApp = FAKE ? Q.get('ap') || newId() : store.get('aparelho') || newId(); if (!FAKE) store.set('aparelho', myApp);
const LAST = FAKE ? 'ultima.' + myApp : 'ultima'; // nas abas de teste, cada aba é um tablet
const apps = new Map(), quietFor = new Map(), gone = new Set(), colors = new Map(); // dono: aparelho e silêncio de cada convidado · quem sumiu · cor de cada aparelho
let back = null, backT = 0, hostQuiet = 0, worldQuiet = 0, tries = 0, lastTick = 0;
function saveLast() { if (state === 'play' && me && (back || (role !== 'solo' && net?.aberta))) store.set(LAST, { code: roomCode, host: role === 'host', at: Date.now(), dino: saveDino(me) }); }
function friendLeft(id, text) {
  const f = friends.get(id); if (!f) return;
  gone.add(f.app || id); dropFriend(id); roomText(); if (text) say(`O ${species(f.sp).name} ${text}`, 3);
}
function wipeWorld() { for (const c of [...critters]) removeCritter(c); for (const p of [...plants]) removePlant(p); }
// O convidado segue brincando sozinho, com os bichos que já estavam ali, enquanto procura a sala de novo.
function lostHost() { net = null; role = 'solo'; hostAway = false; for (const id of [...friends.keys()]) friendLeft(id, 'saiu. Continue brincando!'); roomText(); }
function watchNet() {
  const now = performance.now(), dt = Math.min(1, (now - lastTick) / 1000); lastTick = now; // tempo de verdade: tablet lento não demora mais
  if (net?.aberta && role !== 'solo') {
    for (const f of [...friends.values()]) if ((f.mute = (f.mute || 0) + dt) > AWAY) friendLeft(f.id, 'saiu um pouquinho');
    if (role === 'host') { for (const [pid, q] of [...quietFor]) { quietFor.set(pid, q + dt); if (q > KICK) net.tirar(pid); } }
    else {
      if ((worldQuiet += dt) > AWAY) hostAway = true;
      if ((hostQuiet += dt) > DROP) { const s = net; lostHost(); s.close(); }
    }
  }
  if ((backT -= dt) <= 0) { backT = FAKE ? 1 : 5; if (back && !net) { if (Date.now() < back.until) openRoom(false, back.code, { quiet: true }); else { back = null; roomText(); } } saveLast(); }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { saveLast(); netSend({ t: 'fora' }); return; }
  net?.acordar(); hostQuiet = worldQuiet = netTimer = 0; backT = Math.min(backT, 1); for (const f of friends.values()) f.mute = 0;
});
addEventListener('pagehide', () => { saveLast(); netSend({ t: 'fora' }); });

const NET_ERRORS = { 'sala-nao-encontrada': 'Sala não encontrada. Confira o código.', 'codigo-em-uso': 'Esse código já está em uso, tente de novo.', 'sem-rede': 'Sem conexão com a internet.', 'sala-cheia': 'Essa sala já tem 4 jogadores.', 'sem-ligacao': 'Achei a sala, mas a internet de um dos tablets bloqueou a ligação. Tente os dois no mesmo Wi-Fi, ou troque de rede (Wi-Fi ↔ 4G) e tente de novo.' };
// quiet: o convidado procurando de novo a sala, sem parar a brincadeira · until: até quando o dono tenta reabrir a mesma sala · saved: dinossauro guardado
function openRoom(asHost, code, { quiet = false, until = 0, saved = null } = {}) {
  if (!quiet) closeNet();
  roomCode = code; const mine = tries;
  const s = net = createRoom({
    fake: FAKE,
    onOpen: () => {
      if (s !== net) return;
      backT = hostQuiet = worldQuiet = 0; hostAway = false;
      if (asHost) { role = 'host'; plantTimer = 0; roomText(); return; }
      role = 'guest'; back = { code, until: Date.now() + 20 * 60e3 }; s.send({ t: 'ola', u: myApp });
      if (quiet) { wipeWorld(); roomText(); say('Vocês estão juntos de novo! 🦕🦖', 3); return; }
      joinIdle(); joinMsg(''); start(saved); pos.x += 3 + Math.random() * 4; pos.z += Math.random() * 4 - 2; pos.y = heightAt(pos.x, pos.z); roomText(); say(saved ? 'Você voltou para a sala! 🦕🦖' : 'Você entrou na sala! 🦕🦖', 3);
    },
    onJoin: (pid) => { quietFor.set(pid, 0); plantTimer = 0; },
    onLeave: (pid) => { quietFor.delete(pid); apps.delete(pid); if (s !== net) return; netSend({ t: 'bye', id: pid }); friendLeft(pid, 'saiu da sala'); },
    onMessage: (from, m) => { if (s === net) onNet(from, m); },
    onClose: () => { if (s === net) lostHost(); },
    onError: (kind) => {
      if (s !== net) return; s.close(); net = null; if (quiet) return;
      // o servidor ainda guarda a sala antiga por um tempinho: tenta de novo com o mesmo código
      if (asHost && kind === 'codigo-em-uso' && Date.now() < until) { setTimeout(() => { if (mine === tries && state === 'play') openRoom(true, code, { until }); }, 3000); return; }
      const m = NET_ERRORS[kind] || 'Não deu para conectar.'; closeNet(); joinIdle(); if (state === 'menu') joinMsg(m, true); else say(m, 8);
    },
  });
  if (!quiet) { roomEl.hidden = false; roomEl.innerHTML = until ? `Voltando para a sala <b>${code}</b>…` : asHost ? `Sala <b>${code}</b> · esperando amigos…` : `Entrando na sala <b>${code}</b>…`; }
  asHost ? s.host(code) : s.join(code);
}
document.getElementById('b-host').onclick = () => { const code = makeCode(); start(); openRoom(true, code); };
// Saiu ou o aplicativo fechou no meio da brincadeira: um toque volta para a mesma sala, com o mesmo dinossauro.
const backBtn = document.getElementById('b-back');
function showBack() {
  joinIdle(); joinMsg('');
  const u = store.get(LAST), code = normalizeCode(u?.code || ''), saved = restoreDino(u?.dino);
  backBtn.hidden = !(code && saved && Date.now() - u.at < 30 * 60e3); if (backBtn.hidden) return;
  backBtn.textContent = `Voltar para a sala ${code}`;
  backBtn.onclick = () => { if (u.host) { start(saved); openRoom(true, code, { until: Date.now() + 90e3 }); } else tryJoin(code, saved); };
}
// Quem entra fica no menu até a ligação fechar: mostra o andamento ali mesmo (sem janelinha, que alguns navegadores bloqueiam).
const joinBtn = document.getElementById('b-join'), joinMsgEl = document.getElementById('join-msg');
function joinMsg(text, err = false) { joinMsgEl.hidden = !text; joinMsgEl.textContent = text || ''; joinMsgEl.classList.toggle('erro', err); }
joinBtn.onclick = () => {
  const code = normalizeCode(document.getElementById('code-in').value);
  if (!code) return joinMsg('Digite o código de 3 letras que aparece no tablet de quem criou a sala.', true);
  tryJoin(code);
};
function joinIdle() { joinBtn.disabled = backBtn.disabled = false; joinBtn.textContent = 'Entrar'; }
function tryJoin(code, saved = null) {
  joinBtn.disabled = backBtn.disabled = true; joinBtn.textContent = '…'; joinMsg(`Procurando a sala ${code}… (pode levar até 15 segundos)`);
  openRoom(false, code, { saved });
}
showBack();
function makeTag(color) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.moveTo(64, 60); g.lineTo(44, 30); g.lineTo(84, 30); g.fill(); g.beginPath(); g.arc(64, 22, 20, 0, 7); g.fill();
  g.fillStyle = '#2b2210'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('★', 64, 31);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); sp.scale.set(1, 0.5, 1); return sp;
}
function friendFor(id, m) {
  let f = friends.get(id);
  if (f && f.sp === m.sp && f.q === m.q) return f;
  const app = m.u || id; for (const o of [...friends.values()]) if (o.app === app && o.id !== id) friendLeft(o.id); // o mesmo tablet entrou de novo: nunca ficam dois
  const free = (c) => c && ![...friends.values()].some((o) => o.col === c), old = colors.get(app);
  const col = f?.col || (free(old) ? old : PCOL.slice(1).find(free) || PCOL[1]); colors.set(app, col);
  if (f) { scene.remove(f.model.root, f.tag); f.arrow.remove(); } else if (gone.delete(app)) say(`O ${species(m.sp).name} voltou! 🦕🦖`, 3); else if (id !== 'h') say(`O ${species(m.sp).name} entrou na sala! 🦕🦖`, 3);
  const arrow = arrowTpl.cloneNode(true); arrow.removeAttribute('id'); arrow.className = 'friend-arrow'; arrow.hidden = true; arrow.style.color = col; arrow.firstChild.style.color = col; document.body.appendChild(arrow);
  f = { id, app, sp: m.sp, q: m.q, col, arrow, model: makeDino(m.sp, null, { quad: m.q }), tag: makeTag(col), x: m.x, y: m.y, z: m.z, h: m.h, size: m.sz };
  scene.add(f.model.root, f.tag); friends.set(id, f); roomText(); return f;
}
// from = quem mandou ('h' para o dono, ou o id do convidado, visto pelo dono)
function onNet(from, m) {
  if (state !== 'play') return;
  const id = role === 'host' ? from : (m.id ?? from);
  if (role === 'host') quietFor.set(from, 0); else hostQuiet = 0;
  if (m.t === 'fora' || m.t === 'tchau') {
    if (role === 'host') netSend({ t: m.t, id: from }, undefined, from); else if (id === 'h') hostAway = true;
    friendLeft(id, m.t === 'fora' ? 'saiu um pouquinho' : 'saiu da sala'); return;
  }
  if (role === 'host') {
    if (m.t === 'ola') { // o mesmo tablet voltou com uma ligação nova: tira a velha
      const u = String(m.u || '').slice(0, 24);
      for (const [pid, w] of [...apps]) if (w === u && pid !== from) { friendLeft(pid); netSend({ t: 'bye', id: pid, quiet: 1 }); net.tirar(pid); }
      apps.set(from, u); return;
    }
    // pedidos dos amigos (só quem manda no mundo recebe)
    if (m.t === 'act') {
      const c = m.plant ? plants.find((k) => k.id === m.id) : critters.find((k) => k.id === m.id);
      if (!c) return;
      const r = applyBite(c, { size: m.sz, diet: m.diet, local: false });
      if (r.food) netSend({ t: 'ate', food: r.food }, from); if (r.msg) netSend({ t: 'say', m: r.msg, s: r.long ? 3 : 0.9 }, from);
      return;
    }
    if (m.t === 's' || m.t === 'e') netSend({ ...m, id: from }, undefined, from); // repassa para os outros
  } else {
    if (m.t === 'w') { worldQuiet = 0; if (hostAway) { hostAway = false; wipeWorld(); } return applyWorld(m); }
    if (hostAway && ['pl', 'ate', 'bitten'].includes(m.t)) return; // o dono ainda está voltando
    if (m.t === 'pl') { if (m.dc !== undefined) dayClock = m.dc; return applyPlants(m); }
    if (m.t === 'ate') return onAte(eat(me, m.food));
    if (m.t === 'bitten') { if (hurtCd < 0) { hurtCd = 0.6; bitten(m.dmg); netSend({ t: 'e', k: 'ouch' }); } return; }
    if (m.t === 'bye') return friendLeft(m.id, m.quiet ? '' : 'saiu da sala');
  }
  if (m.t === 'say') return say(m.m, m.s || 2);
  if (m.t === 'e') {
    if (m.k === 'proar') return hearRoar(m.x, m.z, m.sz);
    if (m.k === 'ptero') return downPtero(m.i, false);
    if (m.k === 'fire') { fireEffects(m.p, m.sz, role === 'host'); const f = friends.get(id); if (f) { f.model.roar = 1; f.fireT = 1.2; f.fireDir = m.d; f.fireL = m.l; } return; }
    if (m.k === 'tree') { const tr = trees.list[m.i]; if (tr && m.b > tr.bites) { tr.bites = m.b; chunks(tr.x, tr.z, 1, 0x2f5a22); shrinkTree(tr, m.b); } return; }
    const f = friends.get(id); if (!f) return;
    if (m.k === 'roar') { roarArc(f.x, f.z); f.model.roar = 1; sound('roar', f.size); scareNear(f.x, f.z, f.size); }
    else if (m.k === 'ouch') { flashModel(f.model); if (!f.ouchSaid || t - f.ouchSaid > 6) { f.ouchSaid = t; say('Seu amigo está sendo atacado! ⚔️ Vá ajudar!', 3); } }
    else f.model.chomp = 1;
    return;
  }
  if (m.t !== 's') return;
  Object.assign(friendFor(id, m), { px: m.px || 0, hx: m.hx || 0, tx: m.x, ty: m.y, tz: m.z, th: m.h, size: m.sz, spd: m.v, rs: m.r, mute: 0 });
}
function stepNet(dt) {
  if (state !== 'play' || document.hidden) return;
  watchNet(); if (!net) return;
  if ((netTimer -= dt) <= 0 && player && state === 'play') {
    netTimer = 0.08;
    netSend({ t: 's', id: 'h', u: myApp, sp: me.species, q: !!player.quad, x: +pos.x.toFixed(2), y: +player.root.position.y.toFixed(2), z: +pos.z.toFixed(2), h: +player.heading.toFixed(3), sz: +me.size.toFixed(3), v: +(player.spd || 0).toFixed(2), r: (player.rest || 0) > 0.5, px: +player.root.rotation.x.toFixed(2), hx: +player.head.rotation.x.toFixed(2) });
    if (role === 'host' && net.count) netSend(worldSnapshot());
  }
  if (role === 'host' && net.count && (plantTimer -= dt) <= 0) { plantTimer = 0.5; netSend({ ...plantSnapshot(), dc: +dayClock.toFixed(1) }); }
  let i = 0; const shown = [...friends.values()].filter((f) => f.tx !== undefined);
  for (const f of shown) {
    const k = 1 - Math.exp(-dt * 10);
    f.x += (f.tx - f.x) * k; f.y += (f.ty - f.y) * k; f.z += (f.tz - f.z) * k;
    f.h += ((((f.th - f.h + Math.PI * 3) % (Math.PI * 2)) - Math.PI)) * k;
    f.model.root.position.set(f.x, f.y, f.z); f.model.root.rotation.y = f.h; f.model.root.scale.setScalar(f.size);
    f.model.roar = Math.max(0, (f.model.roar || 0) - dt * 1.2); f.model.flying = f.y > heightAt(f.x, f.z) + 1.2; f.model.dive = Math.max(-1, Math.min(1, (f.px || 0) / 0.45));
    animateDino(f.model, dt, f.spd || 0, t);
    f.rpx = (f.rpx || 0) + ((f.px || 0) - (f.rpx || 0)) * k; f.model.root.rotation.x = f.rpx; if (Math.abs(f.hx || 0) > 0.2) f.model.head.rotation.x = f.hx;
    f.tag.position.set(f.x, f.y + f.size * 2.4 + 0.5, f.z); f.tag.scale.set(0.9 + f.size * 0.25, (0.9 + f.size * 0.25) / 2, 1);
    // seta na tela apontando para cada amigo que está longe (uma cor para cada um)
    const dist = Math.hypot(f.x - pos.x, f.z - pos.z);
    f.arrow.hidden = dist < 25 || state !== 'play';
    if (!f.arrow.hidden) {
      const yaw = camYaw + camDrag.yaw, ang = Math.atan2(f.x - pos.x, f.z - pos.z) - yaw;
      f.arrow.style.left = `calc(50% + ${(i++ - (shown.length - 1) / 2) * 110}px)`;
      f.arrow.firstChild.style.transform = `rotate(${-ang}rad)`; f.arrow.lastChild.textContent = `${species(f.sp).name} · ${Math.round(dist)} m`;
    }
  }
}
// ---------- Parque-laboratório (canto do mapa) ----------
// Cerca alta em volta, laboratório, centro de visitantes, dois recintos com dinossauros em exibição,
// heliponto, jipes e gente andando lá dentro. Os jogadores continuam do lado de fora.
function signTex(text, bg, fg, w = 512, h = 128) { return canvasTex(w, (g, n) => { g.fillStyle = bg; g.fillRect(0, 0, n, n); g.fillStyle = fg; g.font = `bold ${Math.round(n * 0.16)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, n / 2, n / 2); }); }
function box(mat, w, h, d, x, y, z, parent = scene) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }
const insiders = [], showDinos = [];
{
  const Y = FAC.h, cx = FAC.x, cz = FAC.z, hx = FAC.hx, hz = FAC.hz;
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9a978c, roughness: 0.95, map: groundTex });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xb8ab88, roughness: 1, map: groundTex });
  const lawn = new THREE.MeshStandardMaterial({ color: 0x5f8a3a, roughness: 1, map: groundTex });
  const flat = (mat, w, d, x, z, y = 0.04) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, Y + y, z); m.receiveShadow = true; scene.add(m); return m; };
  flat(lawn, hx * 2, hz * 2, cx, cz, 0.02);
  flat(pathMat, hx * 2 - 10, 8, cx, cz); flat(pathMat, 8, hz * 2 - 10, cx, cz, 0.03);
  flat(concrete, 60, 40, cx + 50, cz - 40, 0.05); flat(concrete, 40, 36, cx - 50, cz - 38, 0.05);
  // cerca: postes e cabos, com placas de perigo
  const post = new THREE.MeshStandardMaterial({ color: 0x3c3f42, roughness: 0.5, metalness: 0.6 }), wire = new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.4, metalness: 0.8 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0xe0b21e, roughness: 0.6 }), H = 9;
  const posts = []; for (let x = -hx; x <= hx; x += 6) posts.push([cx + x, cz - hz], [cx + x, cz + hz]); for (let z = -hz + 6; z < hz; z += 6) posts.push([cx - hx, cz + z], [cx + hx, cz + z]);
  const pg = new THREE.CylinderGeometry(0.35, 0.45, H, 8); pg.translate(0, H / 2, 0);
  instanced(pg, post, posts.map(([x, z]) => [x, Y, z]), () => {});
  for (const hgt of [1.5, 3.5, 5.5, 7.5]) { box(wire, hx * 2, 0.12, 0.12, cx, Y + hgt, cz - hz); box(wire, hx * 2, 0.12, 0.12, cx, Y + hgt, cz + hz); box(wire, 0.12, 0.12, hz * 2, cx - hx, Y + hgt, cz); box(wire, 0.12, 0.12, hz * 2, cx + hx, Y + hgt, cz); }
  box(stripe, hx * 2, 0.4, 0.4, cx, Y + H, cz - hz); box(stripe, hx * 2, 0.4, 0.4, cx, Y + H, cz + hz); box(stripe, 0.4, 0.4, hz * 2, cx - hx, Y + H, cz); box(stripe, 0.4, 0.4, hz * 2, cx + hx, Y + H, cz);
  const warn = new THREE.MeshStandardMaterial({ map: signTex('⚡ PERIGO ⚡', '#e0b21e', '#1a1a1a'), roughness: 0.7 });
  for (const [x, z, r] of [[cx - 40, cz - hz - 0.4, 0], [cx + 40, cz - hz - 0.4, 0], [cx - 40, cz + hz + 0.4, Math.PI], [cx + 40, cz + hz + 0.4, Math.PI], [cx + hx + 0.4, cz + 30, Math.PI / 2], [cx - hx - 0.4, cz + 35, -Math.PI / 2], [cx - hx - 0.4, cz - 35, -Math.PI / 2]]) { const m = box(warn, 4, 1, 0.1, x, Y + 2.6, z); m.rotation.y = r; }
  // portão (fechado) do lado de quem vem do ninho
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.9, map: groundTex }), stone = new THREE.MeshStandardMaterial({ color: 0x8b8578, roughness: 1, map: groundTex, flatShading: true });
  for (const sd of [-1, 1]) box(stone, 3, 16, 3, cx - hx - 1.5, Y + 8, cz + sd * 9);
  box(wood, 2, 2.5, 22, cx - hx - 1.5, Y + 15, cz);
  const gt = signTex('PARQUE DOS DINOS', '#5a3a1e', '#f0d080'); const gateSign = box(new THREE.MeshStandardMaterial({ map: gt, emissiveMap: gt, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.8 }), 0.2, 2.2, 14, cx - hx - 2.7, Y + 15, cz); gateSign.material.map.rotation = 0;
  for (const sd of [-1, 1]) box(wood, 0.5, 8, 8.5, cx - hx - 0.6, Y + 4.5, cz + sd * 4.3);
  // laboratório
  const white = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.6 }), glass = new THREE.MeshStandardMaterial({ color: 0x5d8fb0, roughness: 0.1, metalness: 0.4, emissive: 0x2a5a7a, emissiveIntensity: 0.6 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x4a4d50, roughness: 0.8 });
  box(white, 40, 10, 24, cx + 50, Y + 5, cz - 42); box(glass, 40.4, 2.2, 24.4, cx + 50, Y + 6.5, cz - 42); box(roof, 41, 0.8, 25, cx + 50, Y + 10.3, cz - 42);
  box(white, 14, 5, 10, cx + 58, Y + 13, cz - 45); box(new THREE.MeshStandardMaterial({ color: 0x8a8f94, metalness: 0.7, roughness: 0.3 }), 1, 8, 1, cx + 40, Y + 14, cz - 48);
  const lab = box(new THREE.MeshStandardMaterial({ map: signTex('LABORATÓRIO', '#e6e4dc', '#2a5a7a'), roughness: 0.6 }), 16, 2.5, 0.2, cx + 50, Y + 8.5, cz - 29.8); void lab;
  // centro de visitantes com cúpula de vidro
  const dome = new THREE.MeshStandardMaterial({ color: 0x9cc4d8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55, emissive: 0x2a4a5a, emissiveIntensity: 0.4 });
  const vc = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 7, 32), white); vc.position.set(cx - 50, Y + 3.5, cz - 38); vc.castShadow = vc.receiveShadow = true; scene.add(vc);
  const dm = new THREE.Mesh(new THREE.SphereGeometry(14, 32, 12, 0, 6.28, 0, Math.PI / 2), dome); dm.position.set(cx - 50, Y + 7, cz - 38); scene.add(dm);
  // heliponto e jipes
  flat(new THREE.MeshStandardMaterial({ map: signTex('H', '#3a3d40', '#e8e8e8', 256, 256), roughness: 0.8 }), 16, 16, cx + 85, cz - 50, 0.08);
  const jeepMat = new THREE.MeshStandardMaterial({ color: 0x3f6a3a, roughness: 0.6 }), tire = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  for (const [x, z, r] of [[cx - 15, cz - 10, 0.3], [cx + 15, cz + 12, 2.5]]) {
    const j = new THREE.Group(); j.position.set(x, Y, z); j.rotation.y = r; scene.add(j);
    box(jeepMat, 2.2, 1.1, 4.2, 0, 1.1, 0, j); box(jeepMat, 2.1, 0.9, 2, 0, 2.05, -0.6, j); box(glass, 2, 0.7, 0.1, 0, 2.0, 0.42, j);
    for (const [a, b] of [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 14), tire); w.rotation.z = Math.PI / 2; w.position.set(a * 1.1, 0.5, b); w.castShadow = true; j.add(w); }
  }
  // postes de luz
  for (let i = -2; i <= 2; i++) { box(post, 0.25, 6, 0.25, cx + i * 40, Y + 3, cz - 6); box(new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xfff2c0, emissiveIntensity: 1 }), 0.8, 0.3, 0.8, cx + i * 40, Y + 6.1, cz - 6); }
  // recintos de exibição com dinossauros
  for (const [kind, px, scaleK] of [['tri', -40, 2.6], ['stego', 45, 2.4]]) {
    const pz = cz + 40, w = 44, d = 30;
    for (let x = -w / 2; x <= w / 2; x += 4) for (const z of [-d / 2, d / 2]) box(post, 0.25, 4, 0.25, cx + px + x, Y + 2, pz + z);
    for (let z = -d / 2; z <= d / 2; z += 4) for (const x of [-w / 2, w / 2]) box(post, 0.25, 4, 0.25, cx + px + x, Y + 2, pz + z);
    for (const hgt of [1.3, 2.6, 3.8]) { box(wire, w, 0.08, 0.08, cx + px, Y + hgt, pz - d / 2); box(wire, w, 0.08, 0.08, cx + px, Y + hgt, pz + d / 2); box(wire, 0.08, 0.08, d, cx + px - w / 2, Y + hgt, pz); box(wire, 0.08, 0.08, d, cx + px + w / 2, Y + hgt, pz); }
    const m = makeDino(kind); m.root.scale.setScalar(scaleK); scene.add(m.root);
    showDinos.push({ m, x: cx + px, z: pz, r: Math.min(w, d) / 2 - 5, a: Math.random() * 6 });
  }
  // gente lá dentro: cientistas, tratadores e turistas passeando
  for (let i = 0; i < 16; i++) {
    const m = makeHuman(i); scene.add(m.root);
    const hm = { m, x: cx + (Math.random() * 2 - 1) * (hx - 12), z: cz + (Math.random() * 2 - 1) * (hz - 12), tx: 0, tz: 0, wait: Math.random() * 3 };
    hm.tx = hm.x; hm.tz = hm.z; insiders.push(hm);
  }
}
function stepFacility(dt) {
  const near = facDist(pos.x, pos.z) < 250 * Math.sqrt(me.size);
  for (const h of insiders) {
    h.m.root.visible = near; if (!near) continue;
    const dx = h.tx - h.x, dz = h.tz - h.z, d = Math.hypot(dx, dz); let v = 0;
    if (d < 0.5) { if ((h.wait -= dt) < 0) { h.wait = 2 + Math.random() * 6; h.tx = FAC.x + (Math.random() * 2 - 1) * (FAC.hx - 12); h.tz = FAC.z + (Math.random() * 2 - 1) * (FAC.hz - 12); if (Math.abs(h.tz - (FAC.z + 40)) < 18) h.tz = FAC.z; } }
    else { v = 1.3; h.x += dx / d * v * dt; h.z += dz / d * v * dt; h.m.root.rotation.y = Math.atan2(dx, dz); }
    h.m.root.position.set(h.x, FAC.h, h.z); animateDino(h.m, dt, v * 0.5, t);
  }
  for (const s of showDinos) {
    s.m.root.visible = near; if (!near) continue;
    s.a += dt * 0.08; const x = s.x + Math.cos(s.a) * s.r, z = s.z + Math.sin(s.a) * s.r * 0.6;
    s.m.root.position.set(x, FAC.h, z); s.m.root.rotation.y = Math.atan2(-Math.sin(s.a), Math.cos(s.a) * 0.6); animateDino(s.m, dt, 0.3, t);
  }
}
// ---------- dia e noite: uns 4 minutos e meio de sol, uns 4 minutos e meio de noite ----------
const DAY_LEN = 270, CYCLE = 540, TWILIGHT = 25;
let dayClock = 15, wasNight = false;
const stars = (() => {
  const v = []; for (let i = 0; i < 1500; i++) { const a = Math.random() * 6.28, y = Math.random() * 0.95 + 0.05, r = Math.sqrt(1 - y * y); v.push(Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); sky.add(p); return p;
})();
const DAYC = { fog: FOG.clone(), top: new THREE.Color(0x5a8fc9), hemi: new THREE.Color(0xcfe3ff), sun: new THREE.Color(0xfff0d8), glow: new THREE.Color(1, 0.9, 0.7) };
const NIGHTC = { fog: new THREE.Color(0x2c3a55), top: new THREE.Color(0x070d1c), hemi: new THREE.Color(0x7d93c8), sun: new THREE.Color(0x8fa6ff), glow: new THREE.Color(0.8, 0.85, 1) };
function nightAmount(c) {
  c = ((c % CYCLE) + CYCLE) % CYCLE;
  const k = c < DAY_LEN - TWILIGHT ? 0 : c < DAY_LEN ? (c - DAY_LEN + TWILIGHT) / TWILIGHT : c < CYCLE - TWILIGHT ? 1 : 1 - (c - CYCLE + TWILIGHT) / TWILIGHT;
  return k * k * (3 - 2 * k);
}
function stepDay(dt) {
  if (state === 'play') dayClock += dt;
  const n = nightAmount(dayClock), u = sky.material.uniforms;
  sky.position.copy(camera.position);
  sun.intensity = 2.6 * (1 - 0.62 * n); sun.color.copy(DAYC.sun).lerp(NIGHTC.sun, n);
  hemi.intensity = 0.9 - 0.2 * n; hemi.color.copy(DAYC.hemi).lerp(NIGHTC.hemi, n);
  scene.fog.color.copy(DAYC.fog).lerp(NIGHTC.fog, n); u.bottom.value.copy(scene.fog.color);
  u.top.value.copy(DAYC.top).lerp(NIGHTC.top, n); u.glow.value.copy(DAYC.glow).lerp(NIGHTC.glow, n);
  stars.material.opacity = Math.max(0, n * 1.2 - 0.2);
  renderer.toneMappingExposure = 1.05 + 0.35 * n;
  const night = n > 0.5;
  if (state === 'play' && night !== wasNight) say(night ? 'Anoiteceu 🌙 Cuidado no escuro!' : 'Amanheceu ☀️', 3);
  wasNight = night;
}
// Arco vermelho na borda da tela mostrando de onde veio o rugido do amigo.
const arcEl = document.getElementById('roar-arc');
function roarArc(x, z) {
  const ang = Math.atan2(x - pos.x, z - pos.z) - (camYaw + camDrag.yaw);
  arcEl.style.transform = `translate(-50%,-50%) rotate(${-ang}rad)`;
  arcEl.classList.remove('on'); void arcEl.offsetWidth; arcEl.classList.add('on');
}
// Mapinha: relevo, rios, montanha e ninho desenhados uma vez; pontinhos por cima.
const mapEl = document.getElementById('mapa'), mg = mapEl.getContext('2d'), MS = 200;
const mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = MS;
{
  const g = mapBase.getContext('2d'), im = g.createImageData(MS, MS);
  for (let j = 0; j < MS; j++) for (let i = 0; i < MS; i++) {
    const x = -(i / MS * 2 - 1) * WORLD, z = -(j / MS * 2 - 1) * WORLD, h = heightAt(x, z), k = (j * MS + i) * 4;
    let c;
    if (h < WATER) c = [60, 120, 150];
    else if (h > 25) { const f = Math.min(1, (h - 25) / 40); c = [120 + f * 70, 110 + f * 75, 95 + f * 85]; }
    else { const f = Math.min(1, Math.max(0, h / 30)); c = [70 + f * 80, 110 + f * 30, 55 + f * 40]; }
    im.data.set([c[0], c[1], c[2], 235], k);
  }
  g.putImageData(im, 0, 0);
  { const [a, b] = toMap(FAC.x + FAC.hx, FAC.z + FAC.hz), [c, d] = toMap(FAC.x - FAC.hx, FAC.z - FAC.hz); g.fillStyle = 'rgba(150,150,140,.9)'; g.strokeStyle = '#e0b21e'; g.lineWidth = 1.5; g.fillRect(a, b, c - a, d - b); g.strokeRect(a, b, c - a, d - b); g.fillStyle = '#fff'; g.font = 'bold 9px sans-serif'; g.fillText('🔬', (a + c) / 2 - 6, (b + d) / 2 + 4); }
  const [nx, ny] = toMap(0, 0); g.fillStyle = '#f4e3b0'; g.strokeStyle = '#5e4a30'; g.lineWidth = 2;
  g.beginPath(); g.arc(nx, ny, 5, 0, 7); g.fill(); g.stroke(); g.font = '11px sans-serif'; g.fillText('🥚', nx - 6, ny + 4);
}
function toMap(x, z) { return [MS / 2 - x / WORLD * MS / 2, MS / 2 - z / WORLD * MS / 2]; }
function mapDot(x, z, h, col) {
  const [a, b] = toMap(x, z); mg.save(); mg.translate(a, b); mg.rotate(Math.PI - h);
  mg.fillStyle = col; mg.strokeStyle = '#000'; mg.lineWidth = 1.5;
  mg.beginPath(); mg.moveTo(0, 7); mg.lineTo(5, -5); mg.lineTo(0, -2); mg.lineTo(-5, -5); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}
let mapT = 0;
function drawMap(dt) {
  if (state !== 'play' || (mapT -= dt) > 0) return; mapT = 0.15;
  mg.clearRect(0, 0, MS, MS); mg.drawImage(mapBase, 0, 0);
  for (const f of friends.values()) if (f.tx !== undefined) mapDot(f.x, f.z, f.h ?? 0, f.col);
  mapDot(pos.x, pos.z, player.heading, '#ff5a4a');
}
mapEl.onclick = () => mapEl.classList.toggle('big');
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05); update(dt); stepDay(dt); stepNet(dt); drawMap(dt); if (state === 'play') { stepBits(dt); stepFacility(dt); } renderer.render(scene, camera); });
if (Q.has('teste')) window.__dino = { clock(c) { dayClock = c; }, rcd() { return roarCd; }, nfriends() { return [...friends.values()].filter((f) => f.tx !== undefined).length; }, get app() { return myApp; }, get room() { return roomCode; }, get hostAway() { return hostAway; }, get cols() { return [...friends.values()].map((f) => f.col); }, nearTree() { const tr = trees.list.filter((k) => !k.burnt).reduce((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) < Math.hypot(b.x - pos.x, b.z - pos.z) ? a : b); player.heading = Math.atan2(tr.x - pos.x, tr.z - pos.z); pos.x = tr.x - Math.sin(player.heading) * 5; pos.z = tr.z - Math.cos(player.heading) * 5; camYaw = player.heading; return tr.i; }, nearWater() { let best = null; for (let a = 0; a < 6.28; a += 0.1) for (let r = 5; r < 200; r += 3) { const x = pos.x + Math.sin(a) * r, z = pos.z + Math.cos(a) * r; if (waterDist(x, z) < -2) { if (!best || r < best.r) best = { a, r }; break; } } player.heading = best.a; pos.x += Math.sin(best.a) * (best.r - 5); pos.z += Math.cos(best.a) * (best.r - 5); camYaw = player.heading; }, dry() { return drySpots.length; }, get flames() { return flames.slice(-4).map((f) => [f.m.position.toArray().map((v) => +v.toFixed(1)), f.kind, +f.life.toFixed(2), +f.m.scale.x.toFixed(2)]); }, get head() { return player.head.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(1)); }, get hrot() { return [player.head.rotation.x, player.head.rotation.y, player.head.rotation.z, player.jaw.rotation.x, player.root.rotation.x, player.head.scale.x].map((v) => +v.toFixed(2)); }, get ppos() { return pos.toArray().map((v) => +v.toFixed(1)); }, feedNearest() { const p = plants.reduce((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) < Math.hypot(b.x - pos.x, b.z - pos.z) ? a : b); pos.x = p.x - Math.sin(player.heading) * 0.75 * me.size; pos.z = p.z - Math.cos(player.heading) * 0.75 * me.size; },
  get role() { return role; }, get resting() { return resting; }, get roarLoaded() { return !!roarBuf; }, get state() { return state; },
  pred() { const c = spawnCritter(true, { x: pos.x, z: pos.z, size: me.size }); c.x = pos.x + (window.__far || 6); c.z = pos.z; return c.id; },
  world() { return { cr: critters.map((c) => [c.id, c.type, Math.round(c.x), Math.round(c.z), !!c.fled]).sort((a, b) => a[0] - b[0]), pl: plants.map((p) => p.id).sort((a, b) => a - b) }; },
  goTo(x, z, h) { pos.x = x; pos.z = z; player.heading = h; camYaw = h; }, get pos() { return { x: pos.x, z: pos.z }; }, get button() { return eatBtn.textContent; },
  get me() { return me; }, growlSoon() { critters.forEach((c) => { c.growl = 0.1; }); }, grow(n) { me.food = n; me.size = sizeForFood(n); }, get y() { return pos.y; },
 };
{ const wild = [], clk = new THREE.Clock(); let sd = 12345; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 7; i++) { const m = makeFlyer(); m.flying = true; m.root.scale.setScalar(1.2 + R() * 1.6); scene.add(m.root);
    wild.push({ m, cx: (R() * 2 - 1) * (WORLD - 110), cz: (R() * 2 - 1) * (WORLD - 110), r: 25 + R() * 40, a0: R() * 6.28, w: (R() < 0.5 ? -1 : 1) * (0.12 + R() * 0.1), h: 28 + R() * 30, d0: R() * 6.28, dw: 0.01 + R() * 0.02 }); }
  WILD = wild;
  if (Q.has('teste')) { window.__downPtero = (i) => downPtero(i, true); window.__wild = wild; window.__trees = trees; window.__cam = camDrag; }
  (function fly() { requestAnimationFrame(fly); const dt = Math.min(0.1, clk.getDelta()), t = dayClock;
    for (const f of wild) { if (f.down) { fallPtero(f, dt); continue; } const a = f.a0 + f.w * t, d = f.d0 + f.dw * t, ox = f.cx + Math.cos(d) * 40, oz = f.cz + Math.sin(d * 1.3) * 40;
      const x = ox + Math.cos(a) * f.r, z = oz + Math.sin(a) * f.r, M = f.m.root;
      M.position.set(x, Math.max(heightAt(x, z), WATER) + f.h + Math.sin(t * 0.4 + f.r) * 3, z);
      M.rotation.y = -a + (f.w > 0 ? 0 : Math.PI); M.rotation.z = -Math.sign(f.w) * 0.25;
      if (camera.position.distanceTo(M.position) < 260) animateDino(f.m, dt, Math.sin(t * 0.3 + f.r) > 0.3 ? 1 : 0.1, t + f.r); } })(); }
window.__dinoOk = true;
