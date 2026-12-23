import * as THREE from 'three';
import { palco } from './cena.js';
import { U } from './agua.js';
import { Polvo, poseAndando, poseNadando, bracoCaptura, LR } from './polvo.js';
import { chao, plantar, porPedra, pontos } from './recife.js';
import { ESPECIES, solto, cardume, peixe } from './peixes.js';
import { rng, fbm, vnoise, passo, mix } from './ruido.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = {};
const olha = (p, a, b, fov = 50) => { p.cam.position.copy(a); p.cam.fov = fov; p.cam.updateProjectionMatrix(); p.cam.lookAt(b); p.cam.updateMatrixWorld(); };
// ambiente de recife em volta da origem; fundo em y ~ base
function recife(p, { base = -9, sem = 1, vale = 3.2, denso = 1 } = {}) {
  const r = rng(sem), alt = (x, z) => base + .5 * fbm(x * .12 + sem, z * .12, 0, 4) + 1.6 * passo(4, 30, Math.abs(x)) + passo(0, 40, z) * -1.2; p.cena.add(chao(alt));
  const it = [], pedras = [];
  const P = (x, z, e, s, a, af = .25) => { const m = porPedra(p.cena, x, alt(x, z) + e * a * af, z, e, s, a, r() * 6.28); pedras.push(m); return m; };
  for (let i = 0; i < 34 * denso; i++) { const lado = r() < .5 ? -1 : 1, z = 6 - r() * 42, x = lado * (vale + 1.2 + r() ** 1.4 * 15 - z * .05), e = .9 + r() * 2.1 + Math.abs(x) * .10; const m = P(x, z, e, 1 + (r() * 5 | 0), .7 + (r() * 3 | 0) * .25); vestir(m, e, r, it); }
  for (let i = 0; i < 60; i++) { const x = (r() - .5) * 26, z = 6 - r() * 34; if (Math.abs(x) < 1.2) continue; const e = .12 + r() * .4; const m = P(x, z, e, 1 + (r() * 5 | 0), .75, .1); if (e > .3) vestir(m, e, r, it, 4); }
  for (let i = 0; i < 90; i++) { const x = (r() - .5) * 30, z = 6 - r() * 32; if (Math.abs(x) < 1.6 || vnoise(x * .25, z * .25, 5) < .05) continue; it.push({ f: 'capim', p: V(x, alt(x, z) - .02, z), e: .6 + r() * .5 }); }
  plantar(p.cena, it, sem); neve(p, sem); return { alt, r, pedras };
}
export function vestir(m, e, r, it, n = Math.round(12 + e * 9)) {
  const tp = [['galho', 1, .55], ['galho', 1, .5], ['mesa', .75, .62], ['cerebro', .42, .6], ['cerebro', .3, .6], ['leque', .85, .85], ['esponja', .8, .85], ['folhas', .85, .4], ['folhas', .7, .4], ['anemona', .8, .3], ['capim', .5, .6]];
  for (const q of pontos(m, n, r, .25)) { const [f, b, reto] = tp[r() * tp.length | 0]; it.push({ f, p: q.p, n: q.n, reto, e: b * (.55 + r() * .75) * Math.min(1.3, .55 + e * .25) }); }
}
function disco(t = 64, mole = 1) { const c = document.createElement('canvas'); c.width = c.height = t; const x = c.getContext('2d'), g = x.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, t / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, `rgba(255,255,255,${.35 * mole})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, t, t); return new THREE.CanvasTexture(c); }
function neve(p, sem = 1, n = 1400) { const r = rng(sem + 77), a = []; for (let i = 0; i < n; i++) a.push((r() - .5) * 34, -r() * 14, 9 - r() * 34); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); p.cena.add(new THREE.Points(g, new THREE.PointsMaterial({ size: .035, map: disco(), transparent: true, opacity: .55, depthWrite: false, color: 0xcfeeff }))); }
function bolhas(p, o, n = 30, h = 3, sem = 1, tam = .06) { const r = rng(sem), g = new THREE.SphereGeometry(1, 16, 12), m = new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, transparent: true, opacity: .32, roughness: .02, clearcoat: 1, metalness: .1, depthWrite: false }), im = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const t = r(), e = tam * (.25 + r() * .9); M.makeScale(e, e * .85, e); M.setPosition(o.x + (r() - .5) * (.3 + t * .8), o.y + t * h, o.z + (r() - .5) * (.3 + t * .8)); im.setMatrixAt(i, M); } p.cena.add(im); }
function cardumeEm(p, k, c, d, n, esp, sem = 1, fase = 2) { const r = rng(sem), l = []; for (let i = 0; i < n; i++) { const a = r() * 6.28, b = Math.acos(2 * r() - 1), R = Math.cbrt(r()); l.push({ p: V(c.x + Math.sin(b) * Math.cos(a) * R * esp.x, c.y + Math.cos(b) * R * esp.y, c.z + Math.sin(b) * Math.sin(a) * R * esp.z), d: d.clone().add(V((r() - .5) * .35, (r() - .5) * .25, (r() - .5) * .35)), e: .8 + r() * .4 }); } cardume(p.cena, k, l, fase); }
C.teste = () => { const p = palco(); const o = new Polvo(); poseAndando(o, 3); o.atualizar(); o.g.position.y = -5; p.cena.add(o.g); p.mirar(0, -5, 0); olha(p, V(1.7, -4.3, 2.4), V(0, -4.65, 0), 38); return p; };
const orienta = (g, cima, ladoX) => { const y = cima.clone().normalize(), x = ladoX.clone().addScaledVector(y, -ladoX.dot(y)).normalize(), z = new THREE.Vector3().crossVectors(x, y); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
const vida = (p) => { cardumeEm(p, 'fuzileiro', V(5, -4.4, -11), V(-1, .1, .35), 130, V(6, 1.3, 3), 3); cardumeEm(p, 'amarelo', V(-4.0, -6.4, -4.5), V(1, 0, .4), 9, V(1.5, .8, 1.3), 8); cardumeEm(p, 'cirurgiao', V(3.9, -6.7, -3.4), V(-1, .05, .3), 8, V(1.4, .8, 1.2), 9); };
C.recife = () => {
  const p = palco({ sombra: 18, sombraMapa: 4096 }); recife(p, { sem: 4, vale: 2.2, denso: 1.5 });
  const o = new Polvo(); poseNadando(o, 5, .42); o.atualizar({ sopro: .05 }); o.g.position.set(-.1, -6.55, .6); orienta(o.g, V(-.80, .42, .30), V(-.25, .05, 1)); p.cena.add(o.g); vida(p);
  solto(p.cena, 'anjo', V(1.9, -7.5, 1.6), V(-1, .05, .25), 2, 1.0); solto(p.cena, 'papagaio', V(-2.6, -7.75, .6), V(1, .05, .3), 3, 1.1); solto(p.cena, 'borboleta', V(1.0, -8.0, 2.6), V(-1, .1, -.2), 1, .9); solto(p.cena, 'borboleta', V(1.35, -7.9, 2.3), V(-1, .0, -.1), 2, .85);
  p.mirar(0, -8, -4); olha(p, V(.2, -6.9, 6.0), V(.2, -6.65, -4), 54); return p;
};
C.personagem = () => {
  const p = palco({ sombra: 12, sombraMapa: 4096 }); recife(p, { sem: 9, vale: 3.4, denso: 1.2 }); const m = porPedra(p.cena, 0, -9.0, -.4, 2.0, 2, .5), it = []; vestir(m, 1, rng(3), it, 7); it.forEach((q) => { q.e *= .55; }); plantar(p.cena, it.filter((q) => Math.hypot(q.p.x, q.p.z + .4) > 1.1), 3);
  const o = new Polvo(); poseAndando(o, 12, -.42); o.atualizar({ sopro: .04 }); o.g.position.set(0, -7.62, -.2); o.g.rotation.y = -.62; p.cena.add(o.g);
  cardumeEm(p, 'fuzileiro', V(-5, -4.8, -12), V(1, .1, .2), 90, V(5, 1.2, 3), 3); cardumeEm(p, 'amarelo', V(3.2, -6.4, -4.5), V(-1, 0, .4), 6, V(1, .7, 1), 8);
  const f = new THREE.PointLight(0xffe6c8, 9, 9, 1.6); f.position.set(1.5, -6.2, 3.4); p.cena.add(f); p.mirar(0, -8, 0); olha(p, V(.2, -6.95, 4.1), V(0, -7.28, 0), 42); return p;
};
C.jardim = () => {
  const p = palco({ sombra: 9, sombraMapa: 4096 }); const { r } = recife(p, { sem: 14, vale: 2.1, denso: 1.8 });
  const m = porPedra(p.cena, 0, -8.7, 0, 1.5, 3, .7), it = [{ f: 'anemona', p: V(.12, -7.72, .55), e: 1.15, cor: 0xb8c070 }, { f: 'galho', p: V(-1.0, -7.95, .1), e: 1.1, cor: 0xe0738a }, { f: 'cerebro', p: V(1.10, -7.98, .35), e: .30, cor: 0xb8a24a }, { f: 'leque', p: V(-.55, -7.7, -.7), e: 1.1, cor: 0xd0344e, giro: .2 }, { f: 'esponja', p: V(1.25, -7.9, -.5), e: 1.0, cor: 0x9a4fc0 }, { f: 'folhas', p: V(-.95, -8.0, .55), e: .42, cor: 0xc98fae }, { f: 'mesa', p: V(.5, -7.8, -.95), e: .9, cor: 0xb98a56 }]; plantar(p.cena, it, 2); vida(p);
  solto(p.cena, 'palhaco', V(-.02, -7.12, .95), V(-1, .12, .35), 1, 1.0); solto(p.cena, 'palhaco', V(.45, -7.32, .85), V(1, .2, .3), 2, .85); solto(p.cena, 'palhaco', V(.12, -7.30, .60), V(-.8, .5, .5), 3, .7); solto(p.cena, 'cirurgiao', V(-.8, -6.95, .2), V(1, .0, .25), 2, .9); solto(p.cena, 'borboleta', V(.95, -7.0, .1), V(-1, -.05, .3), 2, 1);
  p.mirar(0, -8, 0); olha(p, V(.05, -6.8, 2.9), V(.1, -7.28, 0), 46); return p;
};
// ---- captura: t de 0 a 1 ----
function cenaCaptura(hud) {
  const p = palco({ sombra: 11, sombraMapa: 2048 }); recife(p, { sem: 9, vale: 3.6, denso: 1.1 }); porPedra(p.cena, -1.5, -9.0, -.4, 2.0, 2, .5); vida(p);
  const o = new Polvo(); o.g.position.set(-1.45, -7.55, -.1); o.g.rotation.y = .55; p.cena.add(o.g); o.g.updateMatrixWorld();
  const fp = V(1.55, -6.95, .55), pe = solto(p.cena, 'cirurgiao', fp, V(1, .05, .25), 1, 1); p.mirar(0, -8, 0); olha(p, hud ? V(-.1, -6.35, 4.9) : V(.1, -6.75, 4.6), V(0, -7.2, 0), 46);
  const alvo0 = o.g.worldToLocal(fp.clone()), an = Math.atan2(alvo0.x, alvo0.z); let I = 0, b = 9; for (let i = 0; i < 8; i++) { let d = Math.abs(((i + .5) * Math.PI / 4 - an + Math.PI * 3) % (Math.PI * 2) - Math.PI); if (d < b) { b = d; I = i; } }
  const RP = .13, sv = (x) => x * x * (3 - 2 * x), f = (a, b, t) => sv(Math.min(1, Math.max(0, (t - a) / (b - a)))); let a = alvo0.clone(); for (let k = 0; k < 6; k++) { const { centro } = bracoCaptura(o, I, a, { ext: 1, enl: 1, raioPeixe: RP }); a.add(alvo0).sub(centro); }
  const q0 = pe.quaternion.clone(), hd = V(Math.sin((I + .5) * Math.PI / 4), 0, Math.cos((I + .5) * Math.PI / 4));
  p.quadro = (t) => {
    U.tempo.value = 3 + t * 2.4; poseAndando(o, 12, -.40, [I], t * 2.4); const ext = f(.06, .42, t) ** .8, enl = f(.40, .56, t), vol = f(.58, .92, t), boca = hd.clone().multiplyScalar(.46).add(V(0, -.14, 0));
    const A = a.clone().lerp(boca, vol); A.y += Math.sin(vol * Math.PI) * .30; const { centro } = bracoCaptura(o, I, A, { ext, enl, raioPeixe: RP, arco: .55 * (1 - vol) + .1, cotovelo: vol * .5 }); o.atualizar({ sopro: .03 + .05 * f(.9, 1, t) });
    pe.quaternion.copy(q0); const w = o.g.localToWorld(centro.clone()); pe.position.copy(fp).lerp(w, f(.42, .5, t)); pe.position.x += (1 - f(.0, .42, t)) * -.12; if (vol > 0) pe.rotateZ(vol * 1.2); pe.un.uFase.value = t * (enl > .5 && vol < .9 ? 60 : 16); pe.un.uCurva.value = enl > .5 ? 1.8 : 1; pe.scale.setScalar(pe.tam * (1 - f(.93, 1, t) * .999)); pe.visible = t < .985; p.render();
  };
  return p;
}
for (const [i, t] of [.12, .27, .42, .58, .75, .95].entries()) C['cap' + i] = () => { const p = cenaCaptura(); p.quadro(t); return p; };
C.captura = C.cap3; C.filme = () => { const p = cenaCaptura(); p.quadro(0); return p; };
C.jogo = () => { const p = cenaCaptura(1); p.quadro(.27); hud(); return p; };
// ---- tinta e braço solto ----
function fumaca(p, c, n, esp, sem = 1, tam = 1.1, cor = 0x0b0710) { const r = rng(sem), tx = [0, 1, 2].map((s) => { const k = document.createElement('canvas'); k.width = k.height = 160; const x = k.getContext('2d'), d = x.createImageData(160, 160); for (let j = 0; j < 160; j++) for (let i = 0; i < 160; i++) { const u = i / 80 - 1, v = j / 80 - 1, R = Math.hypot(u, v), w = fbm(u * 1.6 + s * 9, v * 1.6, 2, 3); const a = passo(1, .15, R + w * .75) * (.55 + .9 * fbm(u * 3 + w * 2, v * 3 + s * 5, 7, 5)); d.data.set([255, 255, 255, Math.max(0, Math.min(1, a * passo(1, .8, R))) * 255], (j * 160 + i) * 4); } x.putImageData(d, 0, 0); return new THREE.CanvasTexture(k); });
  for (let i = 0; i < n; i++) { const t = r(), a = r() * 6.28, R = Math.sqrt(r()); const m = new THREE.SpriteMaterial({ map: tx[i % 3], color: new THREE.Color(cor).lerp(new THREE.Color(0x2a3a52), r() * .35), transparent: true, opacity: .20 + r() * .36, depthWrite: false, rotation: r() * 6.28 }), s = new THREE.Sprite(m); s.position.set(c.x + Math.cos(a) * R * esp.x, c.y + (r() - .5) * 2 * esp.y * (1 - R * .4), c.z + Math.sin(a) * R * esp.z); s.scale.setScalar(tam * (.5 + r() * 1.1)); p.cena.add(s); } }
C.tinta = () => {
  const p = palco({ raios: .5, sombra: 16, sombraMapa: 4096 }); recife(p, { sem: 21, vale: 3.4, denso: 1.3 });
  const o = new Polvo(); poseNadando(o, 8, .14); o.atualizar(); o.g.position.set(-2.1, -6.0, 1.5); orienta(o.g, V(-.88, .36, .30), V(.1, .15, 1)); p.cena.add(o.g);
  solto(p.cena, 'tubarao', V(3.55, -5.15, -.9), V(-1, -.16, .42), 2.2, 1.12); fumaca(p, V(1.0, -6.35, 1.0), 95, V(1.5, 1.05, .8), 4, 1.15); fumaca(p, V(-.45, -6.45, 1.1), 40, V(.75, .35, .4), 9, .7); bolhas(p, V(-1.2, -6.2, 1.4), 26, 1.6, 3, .05);
  p.mirar(0, -8, 0); olha(p, V(.4, -6.4, 6.3), V(.4, -6.05, 0), 50); return p;
};
C.braco = () => {
  const p = palco({ sombra: 14, sombraMapa: 4096 }); recife(p, { sem: 33, vale: 3.4, denso: 1.3 });
  const o = new Polvo(); poseNadando(o, 3, .22); o.corte[1] = .75; o.atualizar(); o.g.position.set(-1.6, -6.1, 1.2); orienta(o.g, V(-.84, .48, .25), V(.15, .1, 1)); p.cena.add(o.g);
  // o braço solto: só o pedaço de fora de um braço, se contorcendo
  const b = new Polvo(); for (let i = 0; i < 8; i++) b.bracoAng(i, (S) => .9 * Math.sin(S * 2.2), (S) => .8 * Math.sin(S * 2.6 + 1) + (S > 2 ? 1.6 * Math.log(1.26 / (LR - S + .16)) : 0)); b.soltar(1, .75); b.g.position.set(-.15, -6.75, 1.1); b.g.rotation.y = .4; p.cena.add(b.g);
  solto(p.cena, 'moreia', V(3.5, -6.75, .4), V(-1, .10, .30), 2.4, 1.3); bolhas(p, V(-.4, -6.8, 1), 14, 1.2, 5, .04); vida(p);
  p.mirar(0, -8, 0); olha(p, V(.2, -6.4, 5.4), V(.2, -6.55, 0), 48); return p;
};
C.kelp = () => {
  const p = palco({ sombra: 20, sombraMapa: 4096, raios: 1.3 }); const r = rng(6); const alt = (x, z) => -11 + .7 * fbm(x * .1, z * .1, 3, 4); p.cena.add(chao(alt)); const it = []; for (let i = 0; i < 90; i++) { const x = (r() - .5) * 34, z = 3 - r() * 34; if (Math.abs(x + .8 * Math.sin(z * .2)) < 2.4) continue; it.push({ f: 'kelp', p: V(x, alt(x, z), z), e: .85 + r() * .35 }); } for (let i = 0; i < 16; i++) { const x = (r() < .5 ? -1 : 1) * (2.6 + r() * 9), z = 3 - r() * 22, e = .5 + r() * 1.1; vestir(porPedra(p.cena, x, alt(x, z), z, e, 1 + i % 5, .75), e, r, it, 9); } plantar(p.cena, it, 3); neve(p, 2);
  const o = new Polvo(); poseAndando(o, 21, -.2); o.atualizar(); o.g.position.set(.3, alt(.3, -.6) + .26, -.6); o.g.rotation.y = .5; p.cena.add(o.g); cardumeEm(p, 'fuzileiro', V(0, -6.6, -8), V(1, .05, .3), 160, V(5, 1.3, 3), 4); solto(p.cena, 'barracuda', V(-2.0, -7.4, -2.5), V(1, .02, .3), 1, 1);
  p.mirar(0, -10, -5); olha(p, V(0, -10.0, 5.4), V(0, -8.7, -3), 58); return p;
};
C.peixes = () => {
  const p = palco({ raios: .6 }); U.nivel.value = 0; const l = ['palhaco', 'cirurgiao', 'borboleta', 'amarelo', 'anjo', 'papagaio', 'fuzileiro', 'barracuda', 'moreia', 'tubarao'];
  const LARG = { barracuda: 1.2, moreia: 1.5, tubarao: 1.95 }; const pos = [[-1.95, .75], [-.95, .75], [.05, .75], [1.05, .75], [-1.9, -.05], [-.6, -.05], [.55, -.02], [1.72, .02], [-1.35, -.85], [.95, -.80]];
  l.forEach((k, i) => { const [x, y] = pos[i], e = (LARG[k] || .80) / ESPECIES[k].tam; solto(p.cena, k, V(x, -5 + y, 0), V(-1, 0, .28), k === 'moreia' ? 2 : 1.2, e); });
  const nomes = l.map((k, i) => { const [x, y] = pos[i]; return [ESPECIES[k].nome, x, -5 + y - ({ tubarao: .42, moreia: .24, barracuda: .24, fuzileiro: .24, papagaio: .30 }[k] || .37), k]; }); p.nomes = nomes;
  p.mirar(0, -5, 0); p.cena.add(new THREE.DirectionalLight(0xffffff, 1.6).translateZ(5).translateY(3)); olha(p, V(.12, -5.05, 6), V(.12, -5.08, 0), 27.5); rotulos(p, nomes); return p;
};
function rotulos(p, l) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;font:600 17px "DejaVu Sans",sans-serif;color:#fff;text-shadow:0 1px 6px #012'; for (const [n, x, y] of l) { const v = V(x, y, 0).project(p.cam), e = document.createElement('div'); e.textContent = n; e.style.cssText = `position:absolute;transform:translate(-50%,-50%);left:${(v.x + 1) * 50}%;top:${(1 - v.y) * 50}%;white-space:nowrap`; d.append(e); } document.body.append(d); }
function hud() { const d = document.createElement('div'); d.innerHTML = document.getElementById('hud').innerHTML; d.id = 'h'; document.body.append(d); }
import { mundo } from './mundo.js';
C.aerea = () => mundo('aerea'); C.mapa = () => { const p = mundo('mapa'); const l = [['Ilha', 12, -30], ['Lagoa rasa', -52, 128], ['Buraco azul', 122, 120], ['Jardim de corais', -20, -168], ['Paredão', 200, 42], ['Recifes isolados', -215, 162], ['Mar aberto', 236, -60], ['Floresta de algas', -222, -40]]; const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;font:600 1.35vw "DejaVu Sans",sans-serif;color:#fff'; const px = (x, z) => { const v = V(x, 0, z).project(p.cam); return [(v.x + 1) * 50, (1 - v.y) * 50]; }; const [a, b] = px(-300, -300), [c2, d2] = px(300, 300); d.innerHTML = `<div style="position:absolute;left:${a}%;top:${b}%;width:${c2 - a}%;height:${d2 - b}%;border:2px dashed #ffffffa0;box-sizing:border-box"></div>`; for (const [n, x, z] of l) { const e = document.createElement('div'), [X, Y] = px(x, z); e.textContent = n; e.style.cssText = `position:absolute;left:${X}%;top:${Y}%;transform:translate(-50%,-50%);background:#032238c8;padding:.35em .8em;border-radius:1em;white-space:nowrap`; d.append(e); } document.body.append(d); return p; }; C.ilha = () => mundo('ilha');
export async function montar(n) { const t = performance.now(), p = await C[n](); p.render(); console.log('ok', n, Math.round(performance.now() - t) + 'ms'); window.p = p; window.pronto = 1; }
