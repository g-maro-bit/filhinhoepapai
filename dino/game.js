// Terra dos Dinos: escolha um dinossauro, nasça filhote e cresça comendo.
import * as THREE from '../vendor/three.module.js';
import { SPECIES, STAGES, MAX_HP, species, newDino, eat, canEat, isThreat, hurt, stageOf, critterSize } from './logic.js';

// ---------- ruído e terreno ----------
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < 5; i++) { s += vnoise(x * f, z * f) * a; n += a; a *= 0.5; f *= 2.03; } return s / n; }
const WORLD = 300, WATER = -1.6;
function heightAt(x, z) {
  let h = (fbm(x * 0.012 + 3, z * 0.012 - 7) - 0.45) * 26 + (fbm(x * 0.05, z * 0.05) - 0.5) * 3;
  const d = Math.hypot(x, z);
  const nest = Math.min(1, d / 25);           // ninho plano no centro
  h = h * nest + 1.2 * (1 - nest);
  const edge = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - WORLD + 60);
  return h + edge * edge * 0.02;              // morros na borda do mundo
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
    if (stripes) { g.fillStyle = 'rgba(30,25,20,.45)'; for (let i = 0; i < 9; i++) { const x = i * n / 9 + Math.random() * 8; g.fillRect(x, 0, 7 + Math.random() * 6, n); } }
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
scene.fog = new THREE.FogExp2(FOG, 0.0085);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1200);

const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x5a8fc9) }, bottom: { value: FOG }, sun: { value: new THREE.Vector3(0.5, 0.45, 0.3).normalize() } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top,bottom,sun; varying vec3 vP; void main(){ float h=clamp(vP.y*1.6,0.,1.); vec3 c=mix(bottom,top,pow(h,.7)); float s=max(dot(vP,sun),0.); c+=vec3(1.,.9,.7)*(pow(s,600.)*3.+pow(s,8.)*.25); gl_FragColor=vec4(c,1.); }',
}));
scene.add(sky);

scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x4a4330, 0.9));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const SUN_DIR = new THREE.Vector3(0.5, 0.45, 0.3).normalize();

// terreno com cor por altura e inclinação
{
  const geo = new THREE.PlaneGeometry(WORLD * 2, WORLD * 2, 260, 260); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal, c = new THREE.Color();
  const grass = new THREE.Color(0x4f6a2c), dry = new THREE.Color(0x857a48), dirt = new THREE.Color(0x6b5638), rock = new THREE.Color(0x6e6a62), sand = new THREE.Color(0xa49470);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), slope = 1 - nrm.getY(i);
    c.copy(grass).lerp(dry, fbm(x * 0.03 + 50, z * 0.03) * 0.9);
    if (y < WATER + 0.8) c.lerp(sand, Math.min(1, (WATER + 0.8 - y) / 0.8));
    c.lerp(dirt, Math.min(1, slope * 3.5)); if (slope > 0.35 || y > 13) c.lerp(rock, 0.7);
    if (Math.hypot(x, z) < 6) c.lerp(dirt, 0.6);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: groundTex, roughness: 0.95 }));
  m.receiveShadow = true; scene.add(m);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD * 2, WORLD * 2), new THREE.MeshStandardMaterial({ color: 0x2f5a5e, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.82 }));
  water.rotation.x = -Math.PI / 2; water.position.y = WATER; scene.add(water);
}

// árvores, cicas e pedras espalhadas (instanciadas)
function scatter(count, ok) { const out = []; let tries = 0; while (out.length < count && tries++ < count * 20) { const x = (rnd() * 2 - 1) * (WORLD - 20), z = (rnd() * 2 - 1) * (WORLD - 20), y = heightAt(x, z); if (ok(x, y, z)) out.push([x, y, z]); } return out; }
function instanced(geo, mat, spots, place) {
  const m = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D();
  spots.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.rotation.set(0, rnd() * 6.28, 0); o.scale.setScalar(1); place(o, s, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
const solids = []; // troncos que bloqueiam passagem
{
  const pines = scatter(520, (x, y, z) => y > WATER + 1 && Math.hypot(x, z) > 18 && fbm(x * 0.02, z * 0.02 + 9) > 0.47);
  const scl = pines.map(() => 0.8 + rnd() * 1.1);
  const trunk = new THREE.CylinderGeometry(0.25, 0.5, 6, 7); trunk.translate(0, 3, 0);
  instanced(trunk, new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), pines, (o, s, i) => o.scale.setScalar(scl[i]));
  const crown = new THREE.ConeGeometry(2.6, 9, 8, 3); crown.translate(0, 8.5, 0);
  const cp = crown.attributes.position; for (let i = 0; i < cp.count; i++) { const k = 1 + (hash(i, 3) - 0.5) * 0.35; cp.setX(i, cp.getX(i) * k); cp.setZ(i, cp.getZ(i) * k); } crown.computeVertexNormals();
  instanced(crown, new THREE.MeshStandardMaterial({ color: 0x24391f, roughness: 0.9, flatShading: true }), pines, (o, s, i) => o.scale.setScalar(scl[i]));
  pines.forEach((s, i) => solids.push({ x: s[0], z: s[2], r: 0.5 * scl[i] }));

  const cyc = scatter(380, (x, y, z) => y > WATER + 0.5 && y < 10 && Math.hypot(x, z) > 10);
  const stem = new THREE.CylinderGeometry(0.22, 0.32, 1.6, 8); stem.translate(0, 0.8, 0);
  instanced(stem, new THREE.MeshStandardMaterial({ color: 0x5c4a32, roughness: 1 }), cyc, () => {});
  const fronds = new THREE.BufferGeometry();
  { const parts = []; for (let k = 0; k < 9; k++) { const f = new THREE.PlaneGeometry(0.5, 2.4, 1, 4); f.translate(0, 1.2, 0); const fp = f.attributes.position; for (let i = 0; i < fp.count; i++) { const yy = fp.getY(i); fp.setZ(i, -yy * yy * 0.12); } f.rotateX(-1.0); f.rotateY(k / 9 * Math.PI * 2); f.translate(0, 1.6, 0); parts.push(f); } fronds.copy(mergeGeos(parts)); }
  instanced(fronds, new THREE.MeshStandardMaterial({ color: 0x3e6b26, roughness: 0.8, side: THREE.DoubleSide }), cyc, () => {});

  const rocks = scatter(260, (x, y, z) => Math.hypot(x, z) > 12);
  const rg = new THREE.DodecahedronGeometry(1, 1); const rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const k = 0.8 + hash(rp.getX(i) * 9, rp.getZ(i) * 7 + rp.getY(i)) * 0.4; rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k * 0.7, rp.getZ(i) * k); } rg.computeVertexNormals();
  instanced(rg, new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: 0.95, flatShading: true }), rocks, (o) => { o.scale.setScalar(0.4 + rnd() * 2.2); o.position.y -= 0.3; });
}
function mergeGeos(list) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g of list) { const gi = g.toNonIndexed ? g.index ? g : g : g; const p = gi.attributes.position, n = gi.attributes.normal, u = gi.attributes.uv; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u.getX(i), u.getY(i)); } if (gi.index) for (let i = 0; i < gi.index.count; i++) idx.push(gi.index.getX(i) + off); off += p.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); out.setIndex(idx); out.computeVertexNormals(); return out;
}

// capim em volta do jogador (reposicionado quando ele anda)
const grassTex = canvasTex(64, (g, n) => { g.clearRect(0, 0, n, n); for (let i = 0; i < 9; i++) { const x = 6 + i * 6.4; g.strokeStyle = `rgb(${70 + i * 6},${105 + i * 5},40)`; g.lineWidth = 3; g.beginPath(); g.moveTo(x, n); g.quadraticCurveTo(x + 4, n * 0.5, x + (i % 2 ? 9 : -6), 4 + (i % 3) * 8); g.stroke(); } });
const grassGeo = (() => { const a = new THREE.PlaneGeometry(1.2, 0.8); a.translate(0, 0.4, 0); const b = a.clone().rotateY(Math.PI / 2); return mergeGeos([a, b]); })();
const GRASS_N = 7000;
const grass = new THREE.InstancedMesh(grassGeo, new THREE.MeshStandardMaterial({ map: grassTex, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xaabb88, roughness: 1 }), GRASS_N);
grass.receiveShadow = true; scene.add(grass);
let grassAt = { x: 1e9, z: 1e9 };
function placeGrass(cx, cz) {
  grassAt = { x: cx, z: cz }; const o = new THREE.Object3D(); let n = 0;
  for (let i = 0; i < GRASS_N; i++) {
    const x = cx + (Math.random() * 2 - 1) * 55, z = cz + (Math.random() * 2 - 1) * 55, y = heightAt(x, z);
    o.position.set(x, y - 0.05, z); o.rotation.y = Math.random() * 6.28; o.scale.setScalar(y < WATER + 0.4 || fbm(x * 0.04, z * 0.04) < 0.38 ? 0 : 0.6 + Math.random() * 0.9);
    o.updateMatrix(); grass.setMatrixAt(n++, o.matrix);
  }
  grass.instanceMatrix.needsUpdate = true;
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

// Monta um dinossauro virado para +Z, com ~1,6 de comprimento no tamanho 1.
function makeDino(kind, tint) {
  const pal = { ...PALETTE[kind] }; if (tint) Object.assign(pal, tint);
  const skin = skinMat(pal.skin, !!pal.stripes, !!pal.glow), belly = skinMat(pal.belly, false, false);
  const extra = pal.extra ? new THREE.MeshStandardMaterial({ color: pal.extra, roughness: 0.6, ...(pal.glow ? { emissive: pal.extra, emissiveIntensity: 2 } : {}) }) : skin;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const biped = kind === 'rex' || kind === 'raptor' || kind === 'alien';
  const hip = biped ? (kind === 'raptor' ? 0.5 : 0.62) : kind === 'braqui' ? 0.75 : 0.5;
  const legs = [], tail = [];
  // tronco
  if (biped) { blob(skin, 0.3, 0.32, 0.55, 0, hip + 0.08, 0.05, body).rotation.x = -0.15; blob(belly, 0.24, 0.24, 0.45, 0, hip - 0.02, 0.08, body); }
  else { const r = kind === 'braqui' ? [0.42, 0.42, 0.7] : [0.38, 0.34, 0.65]; blob(skin, r[0], r[1], r[2], 0, hip + 0.12, 0, body); blob(belly, r[0] * 0.85, r[1] * 0.7, r[2] * 0.85, 0, hip, 0, body); }
  // pernas
  const leg = (x, z, len, thick) => {
    const g = new THREE.Group(); g.position.set(x, hip, z); body.add(g);
    blob(skin, thick, len * 0.45, thick * 1.1, 0, -len * 0.25, 0, g);
    const shin = new THREE.Group(); shin.position.set(0, -len * 0.5, 0); g.add(shin);
    blob(skin, thick * 0.65, len * 0.32, thick * 0.65, 0, -len * 0.22, -0.03, shin);
    blob(belly, thick * 0.8, 0.05, thick * 1.3, 0, -len * 0.48, 0.05, shin);
    legs.push(g); return g;
  };
  if (biped) { leg(0.2, 0.02, hip, 0.13); leg(-0.2, 0.02, hip, 0.13); }
  else { const th = kind === 'braqui' ? 0.13 : 0.11; leg(0.22, 0.42, hip + 0.02, th); leg(-0.22, 0.42, hip + 0.02, th); leg(0.22, -0.38, hip, th); leg(-0.22, -0.38, hip, th); }
  // cauda
  let parent = body, tx = -0.5, tr = biped ? 0.22 : 0.25;
  const segs = kind === 'raptor' || kind === 'braqui' ? 7 : 6;
  for (let i = 0; i < segs; i++) {
    const g = new THREE.Group(); g.position.set(0, i === 0 ? hip + 0.12 : 0, i === 0 ? tx : -0.22); parent.add(g);
    blob(skin, tr, tr * 0.95, 0.17, 0, 0, -0.1, g); tr *= 0.78; g.rotation.x = i === 0 ? -0.08 : 0.03;
    tail.push(g); parent = g;
  }
  if (kind === 'stego') { for (const s of [-1, 1]) for (const a of [0.5, -0.5]) cone(extra, 0.04, 0.4, s * 0.08, 0.05, -0.05, a, s * 1.2, tail[segs - 1]); }
  // pescoço e cabeça
  const neckBase = new THREE.Group(); neckBase.position.set(0, hip + (biped ? 0.25 : 0.18), biped ? 0.45 : 0.55); body.add(neckBase);
  let headParent = neckBase;
  if (kind === 'braqui') {
    let p = neckBase;
    for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.position.set(0, i ? 0.2 : 0, i ? 0.06 : 0); g.rotation.x = i ? -0.12 : -0.7; p.add(g); blob(skin, 0.13 - i * 0.012, 0.16, 0.13 - i * 0.012, 0, 0.1, 0, g); p = g; }
    headParent = p;
  } else blob(skin, 0.17, 0.2, 0.22, 0, 0, 0.05, neckBase).rotation.x = 0.6;
  const head = new THREE.Group(); body.add(head);
  if (kind === 'braqui') { headParent.add(head); head.position.set(0, 0.25, 0.08); head.rotation.x = 0.7; } else { neckBase.add(head); head.position.set(0, 0.12, 0.25); }
  const hs = kind === 'rex' ? 1.25 : kind === 'braqui' ? 0.55 : kind === 'raptor' ? 0.8 : 0.95;
  const skull = new THREE.Group(); skull.scale.setScalar(hs); head.add(skull);
  blob(skin, 0.17, 0.15, 0.27, 0, 0.03, 0.12, skull);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.04, -0.02); skull.add(jaw);
  blob(belly, 0.13, 0.06, 0.24, 0, -0.03, 0.15, jaw);
  if (species(kind).diet !== 'herb') for (let i = 0; i < 5; i++) for (const s of [-1, 1]) cone(toothMat, 0.012, 0.05, s * (0.1 - i * 0.005), -0.04, 0.12 + i * 0.05, Math.PI, 0, skull);
  if (kind === 'alien') { for (const s of [-1, 1]) for (const k of [0, 1]) blob(alienEye, 0.03, 0.03, 0.03, s * 0.13, 0.09 - k * 0.05, 0.18 + k * 0.05, skull); }
  else for (const s of [-1, 1]) blob(eyeMat, 0.03, 0.035, 0.03, s * 0.14, 0.09, 0.16, skull);
  // detalhes de cada espécie
  if (kind === 'rex' || kind === 'raptor' || kind === 'alien') for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.2, hip + 0.1, 0.35); body.add(a); blob(skin, 0.04, 0.04, kind === 'rex' ? 0.1 : 0.16, 0, -0.03, 0.06, a).rotation.x = 0.8; }
  if (kind === 'raptor') { const claw = new THREE.MeshStandardMaterial({ color: 0x222018 }); for (const l of legs) cone(claw, 0.02, 0.1, 0, -hip * 0.95, 0.12, 1.2, 0, l.children[1]); }
  if (kind === 'tri') {
    const frill = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20, 0, Math.PI), extra); frill.position.set(0, 0.12, -0.05); frill.rotation.x = -0.5; frill.material.side = THREE.DoubleSide; frill.castShadow = true; skull.add(frill);
    for (const s of [-1, 1]) cone(toothMat, 0.03, 0.3, s * 0.09, 0.2, 0.18, 1.1, 0, skull);
    cone(toothMat, 0.03, 0.14, 0, 0.12, 0.36, 1.2, 0, skull);
  }
  if (kind === 'stego') for (let i = 0; i < 7; i++) { const t = i / 6; const p = cone(extra, 0.12 - Math.abs(t - 0.4) * 0.07, 0.36 - Math.abs(t - 0.4) * 0.2, 0, hip + 0.42 - Math.abs(t - 0.45) * 0.2, 0.45 - t * 1.0, 0, 0, body); p.scale.z = 0.25; }
  if (kind === 'alien') { const crys = new THREE.MeshStandardMaterial({ color: 0x34ffd2, emissive: 0x34ffd2, emissiveIntensity: 2.2, roughness: 0.2 }); for (let i = 0; i < 8; i++) cone(crys, 0.05, 0.25 - i * 0.02, 0, hip + 0.42 - i * 0.04, 0.35 - i * 0.16, -0.4, 0, body); for (const s of [-1, 1]) cone(crys, 0.025, 0.22, s * 0.08, 0.22, 0.02, -0.9, s * 0.4, skull); }
  return { root, body, head, jaw, legs, tail, biped, kind, phase: 0, chomp: 0 };
}

function animateDino(d, dt, speed, t) {
  d.phase += dt * (2 + speed * 7);
  const w = Math.min(1, speed);
  d.legs.forEach((l, i) => { const ph = d.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0); l.rotation.x = Math.sin(ph) * 0.6 * w; l.children[1] && (l.children[1].rotation.x = Math.max(0, -Math.cos(ph)) * 0.6 * w); });
  d.body.position.y = Math.abs(Math.sin(d.phase)) * 0.03 * w + Math.sin(t * 2) * 0.006;
  d.tail.forEach((s, i) => { s.rotation.y = Math.sin(t * 1.6 + d.phase * 0.5 - i * 0.6) * (0.06 + 0.05 * w); });
  d.head.rotation.x = Math.sin(d.phase * 2) * 0.04 * w + Math.sin(t * 0.9) * 0.03;
  d.chomp = Math.max(0, d.chomp - dt * 4);
  d.jaw.rotation.x = Math.sin(Math.min(1, d.chomp) * Math.PI) * 0.6 + (d.roar || 0) * 0.7;
}

// ---------- som ----------
let actx;
function sound(type, size = 1) {
  try {
    actx ||= new AudioContext(); const t = actx.currentTime, g = actx.createGain(); g.connect(actx.destination);
    const o = actx.createOscillator(); o.connect(g);
    if (type === 'chomp') { o.type = 'square'; o.frequency.setValueAtTime(240 / Math.sqrt(size), t); o.frequency.exponentialRampToValueAtTime(60, t + 0.12); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.start(t); o.stop(t + 0.16); }
    if (type === 'roar' || type === 'hurt') {
      const len = type === 'roar' ? 1.1 : 0.35; o.type = 'sawtooth'; const f = (type === 'roar' ? 160 : 300) / Math.sqrt(size);
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.55, t + len);
      const lfo = actx.createOscillator(), lg = actx.createGain(); lfo.frequency.value = 23; lg.gain.value = f * 0.2; lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + len);
      const flt = actx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 900; o.disconnect(); o.connect(flt).connect(g);
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.start(t); o.stop(t + len);
    }
    if (type === 'grow') { o.type = 'triangle'; [0, 0.12, 0.24].forEach((d, i) => o.frequency.setValueAtTime([392, 523, 784][i], t + d)); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6); o.start(t); o.stop(t + 0.6); }
  } catch { /* sem som */ }
}

// ---------- entrada ----------
const keys = new Set(); let stick = null; const joy = { x: 0, y: 0 };
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'Space' || e.code === 'KeyR') roar(); });
addEventListener('keyup', (e) => keys.delete(e.code));
const stickEl = document.getElementById('stick'), knob = document.getElementById('knob');
canvas.addEventListener('pointerdown', (e) => { if (state !== 'play' || stick) return; stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px'; stickEl.style.bottom = 'auto'; stickEl.classList.add('on'); document.getElementById('hint').hidden = true; });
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
let state = 'menu', picked = 'rex', player = null, me = null, msgTimer = 0, camYaw = 0, roarCd = 0, hurtCd = 0;
const pos = new THREE.Vector3(), critters = [], plants = [];
const hud = document.getElementById('hud'), menu = document.getElementById('menu');
const ui = { name: document.getElementById('sp-name'), stage: document.getElementById('stage'), grow: document.getElementById('grow'), hp: document.getElementById('hp'), msg: document.getElementById('msg') };
function say(text, secs = 2.5) { ui.msg.textContent = text; ui.msg.hidden = false; msgTimer = secs; }

// menu: cartões + dinossauro girando
const preview = { group: new THREE.Group(), dino: null };
scene.add(preview.group);
function showPreview(id) {
  if (preview.dino) preview.group.remove(preview.dino.root);
  preview.dino = makeDino(id); preview.dino.root.scale.setScalar(2.6); preview.group.add(preview.dino.root);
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
document.getElementById('start').onclick = start;
document.getElementById('menu-btn').onclick = () => { state = 'menu'; hud.hidden = true; menu.hidden = false; clearWorld(); preview.group.visible = true; };
document.getElementById('roar').onclick = roar;

function clearWorld() { if (player) scene.remove(player.root); for (const c of critters) scene.remove(c.model.root); for (const p of plants) scene.remove(p.mesh); critters.length = 0; plants.length = 0; player = null; }

function start() {
  clearWorld(); preview.group.visible = false;
  me = newDino(picked); player = makeDino(picked); scene.add(player.root);
  pos.set(0, heightAt(0, 0), 2); player.heading = 0; player.lastStage = 0; camYaw = 0;
  ui.name.textContent = species(picked).name;
  state = 'play'; menu.hidden = true; hud.hidden = false; document.getElementById('hint').hidden = false;
  say('Você nasceu! Coma para crescer 🌿', 3.5); placeGrass(0, 0); sound('grow');
}

// comida: plantas
const fernMat = new THREE.MeshStandardMaterial({ color: 0x5c8f2e, roughness: 0.75, side: THREE.DoubleSide });
const bushMat = new THREE.MeshStandardMaterial({ color: 0x35582a, roughness: 0.9, flatShading: true });
const berryMat = new THREE.MeshStandardMaterial({ color: 0xb2242a, roughness: 0.3 });
const fernGeo = (() => { const parts = []; for (let k = 0; k < 7; k++) { const f = new THREE.PlaneGeometry(0.25, 1, 1, 4); f.translate(0, 0.5, 0); const fp = f.attributes.position; for (let i = 0; i < fp.count; i++) { const yy = fp.getY(i); fp.setZ(i, -yy * yy * 0.5); fp.setX(i, fp.getX(i) * (1 - yy * 0.7)); } f.rotateX(-0.5); f.rotateY(k / 7 * 6.28); parts.push(f); } return mergeGeos(parts); })();
const bushGeo = new THREE.IcosahedronGeometry(0.5, 1);
function spawnPlant(near) {
  const size = me ? Math.max(0.4, me.size * (0.35 + Math.random() * 0.5)) : 0.5;
  let x, z, y, n = 0;
  do { const a = Math.random() * 6.28, r = (near ? 8 : 4) + Math.random() * 45 * Math.sqrt(me.size); x = pos.x + Math.cos(a) * r; z = pos.z + Math.sin(a) * r; y = heightAt(x, z); } while ((y < WATER + 0.2 || Math.abs(x) > WORLD - 30 || Math.abs(z) > WORLD - 30) && n++ < 20);
  const mesh = new THREE.Group(), berry = Math.random() < 0.4;
  if (berry) { const b = new THREE.Mesh(bushGeo, bushMat); b.scale.set(1, 0.75, 1); b.position.y = 0.3; b.castShadow = true; mesh.add(b); for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(sph, berryMat); r.scale.setScalar(0.06); const a = Math.random() * 6.28, h = Math.random(); r.position.set(Math.cos(a) * 0.45 * (1 - h * 0.4), 0.2 + h * 0.35, Math.sin(a) * 0.45 * (1 - h * 0.4)); mesh.add(r); } }
  else { const f = new THREE.Mesh(fernGeo, fernMat); f.castShadow = true; mesh.add(f); }
  mesh.scale.setScalar(size); mesh.position.set(x, y, z); mesh.rotation.y = Math.random() * 6; scene.add(mesh);
  plants.push({ kind: 'plant', size, mesh, x, z });
}

// bichos: presas fogem, grandões caçam
const PREY_TINTS = [{ skin: 0x8f7a58, belly: 0xc8b898 }, { skin: 0x5e6e4a, belly: 0xa2ac88 }, { skin: 0x7a5a48, belly: 0xb89c88 }, { skin: 0x9a8a62, belly: 0xd0c4a0 }];
function spawnCritter(r) {
  const size = critterSize(me.size, r), threat = r >= 0.7;
  const kinds = threat ? ['rex', 'raptor', 'rex'] : ['raptor', 'tri', 'stego', 'braqui', 'raptor'];
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const model = makeDino(kind, threat ? { skin: 0x4a3c2c, belly: 0x8a7a60, stripes: true } : PREY_TINTS[Math.floor(Math.random() * 4)]);
  let x, z, n = 0;
  do { const a = Math.random() * 6.28, rr = (threat ? 45 : 18) * Math.sqrt(me.size) + Math.random() * 40 * Math.sqrt(me.size); x = pos.x + Math.cos(a) * rr; z = pos.z + Math.sin(a) * rr; } while ((heightAt(x, z) < WATER || Math.abs(x) > WORLD - 30 || Math.abs(z) > WORLD - 30 || Math.hypot(x, z) < 14) && n++ < 20);
  model.root.scale.setScalar(size); scene.add(model.root);
  critters.push({ kind: 'critter', size, model, x, z, heading: Math.random() * 6.28, speed: 0, wander: 0, threat, bite: 0 });
}

function roar() {
  if (state !== 'play' || roarCd > 0) return;
  roarCd = 2.5; player.roar = 1; sound('roar', me.size);
  for (const c of critters) { const d = Math.hypot(c.x - pos.x, c.z - pos.z); if (d < 18 * me.size && c.size < me.size * 1.6) { c.scared = 4; } }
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
    preview.group.rotation.y += dt * 0.35; animateDino(preview.dino, dt, 0, t);
    const c = preview.group.position; camera.position.set(c.x + 7.5, c.y + 2.6, c.z + 2); camera.lookAt(c.x, c.y + 1.4, c.z - 1.6);
    sun.position.copy(c).addScaledVector(SUN_DIR, 60); sun.target.position.copy(c); sun.shadow.camera.left = sun.shadow.camera.bottom = -15; sun.shadow.camera.right = sun.shadow.camera.top = 15; sun.shadow.camera.updateProjectionMatrix();
    return;
  }
  const sp = species(me.species), size = me.size, inp = readInput();
  roarCd -= dt; hurtCd -= dt; player.roar = Math.max(0, (player.roar || 0) - dt * 1.2);
  // andar (tanque: lados giram, frente anda)
  player.heading -= inp.x * dt * 2.4 / Math.pow(size, 0.15);
  const inWater = heightAt(pos.x, pos.z) < WATER - 0.3 * size;
  const fwd = -inp.y, speed = 3.2 * sp.speed * Math.pow(size, 0.6) * (inWater ? 0.55 : 1) * (fwd < 0 ? 0.5 : 1);
  const nx = pos.x + Math.sin(player.heading) * fwd * speed * dt, nz = pos.z + Math.cos(player.heading) * fwd * speed * dt;
  if (!moveBlocked(nx, nz, size) && Math.abs(nx) < WORLD - 15 && Math.abs(nz) < WORLD - 15) { pos.x = nx; pos.z = nz; }
  pos.y = Math.max(heightAt(pos.x, pos.z), WATER - 0.55 * size);
  player.root.position.copy(pos); player.root.rotation.y = player.heading; player.root.scale.setScalar(size);
  const babyHead = 1 + 0.5 * Math.max(0, 1 - (size - 1) / 3); player.head.scale.setScalar(babyHead);
  animateDino(player, dt, Math.abs(fwd) * Math.min(1.5, speed / (3 * Math.pow(size, 0.6))), t);

  // comer
  const mx = pos.x + Math.sin(player.heading) * 0.75 * size, mz = pos.z + Math.cos(player.heading) * 0.75 * size;
  for (let i = plants.length - 1; i >= 0; i--) {
    const p = plants[i]; if (Math.hypot(p.x - mx, p.z - mz) > 0.45 * size + p.size * 0.4) continue;
    const r = eat(me, p); if (!r.ok) continue;
    scene.remove(p.mesh); plants.splice(i, 1); onAte(r);
  }
  for (let i = critters.length - 1; i >= 0; i--) {
    const c = critters[i], d = Math.hypot(c.x - mx, c.z - mz);
    if (d < 0.5 * size + c.size * 0.5 && canEat(me, c)) { eat(me, c); scene.remove(c.model.root); critters.splice(i, 1); onAte({ ok: true, grew: stageOf(me.size) > player.lastStage, stage: stageOf(me.size) }); }
  }

  // bichos
  for (let i = critters.length - 1; i >= 0; i--) {
    const c = critters[i], dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz);
    const threat = isThreat(me, c), prey = canEat(me, c);
    let want = c.heading, run = 0;
    c.scared = Math.max(0, (c.scared || 0) - dt);
    if (c.scared > 0 || (prey && d < 10 * Math.sqrt(c.size) + 4 * size)) { want = Math.atan2(-dx, -dz); run = 1; }
    else if (threat && d < 26 * Math.sqrt(c.size)) { want = Math.atan2(dx, dz); run = 0.85; }
    else { c.wander -= dt; if (c.wander < 0) { c.wander = 2 + Math.random() * 4; c.heading += (Math.random() - 0.5) * 2; c.walk = Math.random() < 0.6 ? 0.35 : 0; } want = c.heading; run = c.walk || 0; }
    let dh = ((want - c.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.heading += dh * Math.min(1, dt * 4);
    const v = run * 3 * Math.pow(c.size, 0.55) * (threat ? 0.92 : 0.82) * sp.speed;
    const cx = c.x + Math.sin(c.heading) * v * dt, cz = c.z + Math.cos(c.heading) * v * dt;
    if (heightAt(cx, cz) > WATER - 0.2 && Math.abs(cx) < WORLD - 20 && Math.abs(cz) < WORLD - 20 && !moveBlocked(cx, cz, c.size)) { c.x = cx; c.z = cz; } else c.heading += 1.5;
    c.model.root.position.set(c.x, heightAt(c.x, c.z), c.z); c.model.root.rotation.y = c.heading;
    if (d < 70 * Math.sqrt(size)) animateDino(c.model, dt, run * 1.2, t + i);
    c.bite -= dt;
    if (threat && d < c.size * 0.75 + size * 0.4 && c.bite < 0 && hurtCd < 0) {
      c.bite = 1.2; c.model.chomp = 1; hurtCd = 0.6; sound('hurt', c.size); flash();
      if (hurt(me, 22)) { pos.set(0, heightAt(0, 0), 2); say('Ai! Você fugiu de volta para o ninho 🥚', 3); }
    }
    if (d > 140 * Math.sqrt(size)) { scene.remove(c.model.root); critters.splice(i, 1); }
  }
  for (let i = plants.length - 1; i >= 0; i--) { const p = plants[i]; if (Math.hypot(p.x - pos.x, p.z - pos.z) > 90 * Math.sqrt(size)) { scene.remove(p.mesh); plants.splice(i, 1); } }
  const plantWant = sp.diet === 'carn' ? 40 : 70, preyWant = sp.diet === 'herb' ? 8 : 12, predWant = size < 1.4 ? 2 : 3;
  while (plants.length < plantWant) spawnPlant(true);
  const preds = critters.filter((c) => c.threat).length, preys = critters.length - preds;
  if (preys < preyWant) spawnCritter(Math.random() * 0.69); if (preds < predWant) spawnCritter(0.7 + Math.random() * 0.3);
  if (Math.hypot(pos.x - grassAt.x, pos.z - grassAt.z) > 25) placeGrass(pos.x, pos.z);

  // câmera atrás, mais longe quanto maior
  let dy = ((player.heading - camYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; camYaw += dy * Math.min(1, dt * 2.2);
  const dist = 3.2 * Math.pow(size, 0.9) + 1.5, hgt = 1.3 * Math.pow(size, 0.9) + 0.6;
  const want = new THREE.Vector3(pos.x - Math.sin(camYaw) * dist, 0, pos.z - Math.cos(camYaw) * dist);
  want.y = Math.max(pos.y + hgt, heightAt(want.x, want.z) + 0.6);
  camera.position.lerp(want, Math.min(1, dt * 5));
  camera.lookAt(pos.x + Math.sin(camYaw) * size, pos.y + 0.6 * size, pos.z + Math.cos(camYaw) * size);
  scene.fog.density = 0.0085 / Math.pow(size, 0.45);
  const ext = 12 + 10 * size; sun.position.copy(pos).addScaledVector(SUN_DIR, 80 + ext); sun.target.position.copy(pos);
  const sc = sun.shadow.camera; if (sc.right !== ext) { sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.far = 300 + ext * 2; sc.updateProjectionMatrix(); }

  // hud
  const st = stageOf(me.size), next = STAGES[st + 1];
  ui.stage.textContent = STAGES[st].name; ui.grow.style.width = (next ? (me.size - STAGES[st].size) / (next.size - STAGES[st].size) * 100 : 100) + '%';
  ui.hp.style.width = (me.hp / MAX_HP * 100) + '%';
  if (msgTimer > 0 && (msgTimer -= dt) <= 0) ui.msg.hidden = true;
  player.lastStage = st;
}
function onAte(r) {
  player.chomp = 1; sound('chomp', me.size);
  if (r.grew) { sound('grow'); say(r.stage === STAGES.length - 1 ? `Você virou um ${STAGES[r.stage].name}! 🦖` : `Você cresceu! Agora é ${STAGES[r.stage].name}`, 3); }
}
let flashEl; function flash() { flashEl ||= Object.assign(document.body.appendChild(document.createElement('div')), { style: 'position:fixed;inset:0;background:rgba(200,0,0,.35);pointer-events:none;transition:opacity .4s;opacity:0' }); flashEl.style.opacity = 1; setTimeout(() => flashEl.style.opacity = 0, 80); }

renderer.setAnimationLoop(() => { update(Math.min(clock.getDelta(), 0.05)); renderer.render(scene, camera); });
window.__dino = { feedNearest() { const p = plants.reduce((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) < Math.hypot(b.x - pos.x, b.z - pos.z) ? a : b); pos.x = p.x - Math.sin(player.heading) * 0.75 * me.size; pos.z = p.z - Math.cos(player.heading) * 0.75 * me.size; }, get state() { return state; }, get me() { return me; }, get critters() { return critters.length; }, get plants() { return plants.length; } };
