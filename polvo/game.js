import * as THREE from 'three';
import { createRoom } from './rede.js';
import { Mundo } from './mundo.js';
import { U, prepararTexturas, ceuDagua, superficie } from './material.js';
import { novoCorpo, passoCorpo, passoMole, TURBO, LR, R0, M, DIR } from './movimento.js';
import { PolvoTela, carregarCorpo, CORES } from './polvo.js';
import { Recife, Chao } from './recife.js';
import { GrupoPeixes, ESPECIES } from './peixes.js';
import { criarIlha, mapinha } from './ilha.js';
import { Poeira, RaiosSol, Bolhas, Tinta, Mira, caranguejo } from './efeitos.js';
import { criarControles } from './controles.js';
import { som, ligarSom } from './som.js';
import * as L from './logica.js';
import { passo, mix } from './ruido.js';

const $ = (i) => document.getElementById(i), V3 = THREE.Vector3, Q = new URLSearchParams(location.search), manual = Q.has('manual'), falsa = Q.has('fakenet');
const guarda = { ler: (k, d) => { try { return JSON.parse(localStorage.getItem('polvo.' + k)) ?? d; } catch { return d; } }, por: (k, v) => { try { localStorage.setItem('polvo.' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } } };
const lerBin = (u) => fetch(u + '?v=' + (document.documentElement.dataset.v)).then((r) => { if (!r.ok) throw Error('não achei ' + u); return r.arrayBuffer(); });
const [bMapa, bPolvo] = await Promise.all([lerBin('dados/mapa.bin'), lerBin('dados/polvo.bin')]);

// ---------- cena ----------
const r = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: manual }); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; prepararTexturas(r, Q.has('leve') ? 128 : 512); carregarCorpo(bPolvo);
const mundo = new Mundo(bMapa), cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .1, 420), agua = new THREE.Group(); cena.add(agua);
const sol = new THREE.DirectionalLight(0xfff3e2, 4.6), hemi = new THREE.HemisphereLight(0xa9d8e6, 0x5f6a62, 1.55); sol.castShadow = !Q.has('leve'); sol.shadow.mapSize.set(1536, 1536); { const c = sol.shadow.camera; c.left = c.bottom = -15; c.right = c.top = 15; c.near = 1; c.far = 90; sol.shadow.bias = -.0005; sol.shadow.normalBias = .045; sol.shadow.radius = 3; } cena.add(sol, sol.target, hemi);
const sup = superficie(); agua.add(ceuDagua(), sup); const recife = new Recife(agua, mundo), chao = new Chao(agua, mundo); new Poeira(agua); const raios = new RaiosSol(agua), bolhas = new Bolhas(agua), mira = new Mira(cena), ilha = criarIlha(cena, mundo), mapa = mapinha(mundo);
const cardumes = L.criarCardumes(mundo), MAXP = { fuzileiro: 150, amarelo: 70, cirurgiao: 60 }, peixes = {}; for (const k of Object.keys(ESPECIES)) peixes[k] = new GrupoPeixes(agua, k, MAXP[k] || 30);
let qual = Math.min(devicePixelRatio || 1, 1.6), teto = qual; const tamanhoTela = () => { r.setPixelRatio(qual); r.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 72 : 58; cam.updateProjectionMatrix(); bolhas.o.material.uniforms.e.value = innerHeight * qual * .9; }; addEventListener('resize', tamanhoTela); tamanhoTela();

// ---------- estado ----------
let estado = 'menu', sala = null, dono = true, codigo = '', T = 0, difRelogio = null, envio = 0, envioP = 0, predadores = L.criarPredadores(mundo), avisoT = 0; const comidos = new Map(), tintas = [], soltos = [], jogadores = new Map(), tocaVazia = new Map();
let lupa = Math.max(.5, Math.min(2.2, +guarda.ler('zoom', 1) || 1)); const NEUTRO = .22; let minhaCor = guarda.ler('cor', 'coral'), meuNome = guarda.ler('nome', 'Filhinho'), camYaw = 0, camPit = .22, tremor = 0, zoom = 1; if (!CORES[minhaCor]) minhaCor = 'coral';
const camP = new V3(), camA = new V3();
function novoJogador(id, nome, cor) { const j = { id, nome, cor, o: L.novoPolvo(), c: novoCorpo(mundo.inicio.x, mundo.inicio.y, mundo.inicio.z), tela: new PolvoTela(cor), quer: new V3(), cap: null, toca: null, camoOn: false, camo: 0, imune: 4, flash: 0, rede: null, pedra: 0, bolha: 0 }; j.c.tempo = Math.random() * 20; cena.add(j.tela.g); jogadores.set(id, j); return j; }
let eu = novoJogador('eu', meuNome, minhaCor); eu.c.rumo = Math.atan2(mundo.casa.nx, mundo.casa.nz) + 1.2; camYaw = eu.c.rumo;

// ---------- mensagens na tela ----------
let msgT = 0; function msg(t, s = 2.6) { $('msg').textContent = t; $('msg').hidden = false; msgT = s; }
const DICAS = [['Arraste o dedo do lado esquerdo para nadar', () => eu.c.v.length() > 1.5], ['Arraste do lado direito: olhe para CIMA para subir, para BAIXO para descer', () => Math.abs(eu.quer.y) > .3], ['Chegue perto de um peixe e toque em CAPTURAR', () => eu.o.comeu > 0], ['TURBO: o polvo contrai os braços e dispara', () => eu.usou?.turbo], ['CAMUFLAR: os peixes não fogem e o predador não vê', () => eu.usou?.camo], ['Encoste numa pedra para subir nela. Se tiver buraco, toque em ENTRAR', () => eu.usou?.toca]]; let dica = 0, dicaT = 0;

// ---------- ações ----------
const manda = (o) => sala?.send(dono ? { ...o, de: 'h' } : o), fora = () => eu.toca && eu.toca.est !== 'saindo';
const acoes = {
  turbo() { if (estado !== 'jogo' || eu.cap && eu.cap.k !== 'x' && eu.tela.bracos.cap) return; if (eu.toca) { if (eu.toca.est === 'dentro') acoes.toca(); return; } if (eu.c.ar || !L.usar(eu.o, 'turbo')) return; const d = direcaoTurbo(); fazTurbo(eu, d); (eu.usou ||= {}).turbo = 1; if (eu.camoOn) acoes.camo(); manda({ t: 'turbo', d: d.toArray() }); },
  tinta() { if (estado !== 'jogo' || eu.toca || eu.c.ar || !L.usar(eu.o, 'tinta')) return; const d = eu.c.v.clone().multiplyScalar(-1); if (d.length() < .5) d.set(-Math.sin(eu.c.rumo), 0, -Math.cos(eu.c.rumo)); d.normalize(); const p = eu.c.p.clone().addScaledVector(d, .5 * eu.c.s); fazTinta(p, d, eu.c.s); manda({ t: 'tinta', p: p.toArray(), d: d.toArray(), s: eu.c.s }); },
  braco() { if (estado !== 'jogo' || eu.toca || eu.tela.bracos.cap) return; const b = eu.tela.bracos; const l = [3, 4, 2, 5, 1, 6, 0, 7].filter((i) => b.corte[i] > LR); if (l.length <= 4) return msg('Espere os braços crescerem de novo'); if (!L.usar(eu.o, 'braco')) return; fazSoltar(eu, l[0]); manda({ t: 'braco', i: l[0] }); msg('O braço solto distrai o predador!'); },
  camo() { if (estado !== 'jogo') return; if (!eu.camoOn && eu.o.rec.camo > 0) return; L.usar(eu.o, 'camo'); eu.camoOn = eu.o.camo > 0; (eu.usou ||= {}).camo = 1; som.camo(); manda({ t: 'camo', v: eu.camoOn }); },
  capturar() { if (estado !== 'jogo' || eu.cap) return; if (eu.toca) { if (eu.toca.est === 'dentro') procurar(); return; } const a = eu.alvo; if (!a) return; fazCaptura(eu, a.c, a.i); manda({ t: 'cap', c: a.c, i: a.i }); },
  toca() { if (estado !== 'jogo' || eu.cap) return; if (eu.toca) { if (eu.toca.est === 'dentro') { fazToca(eu, eu.toca.id, false); manda({ t: 'toca', id: eu.toca.id, v: false }); } return; } if (!eu.perto) return; if (eu.camoOn) acoes.camo(); fazToca(eu, eu.perto.id, true); manda({ t: 'toca', id: eu.perto.id, v: true }); (eu.usou ||= {}).toca = 1; },
};
const ctl = criarControles(acoes);
function direcaoTurbo() { const d = querer(); if (d.length() < .15) { const e = mira3(); d.set(Math.sin(camYaw) * Math.cos(e), Math.sin(e), Math.cos(camYaw) * Math.cos(e)); } d.normalize(); if (eu.c.d < 2.2 * eu.c.s + .3) { const q = d.dot(eu.c.n); if (q < .18) d.addScaledVector(eu.c.n, .18 - q); } return d.normalize(); }
function querer() { const f = camYaw, s = Math.sin(f), c = Math.cos(f); const e = mira3(), h = Math.cos(e); return new V3((s * h) * ctl.y - c * ctl.x, Math.max(-1, Math.min(1, Math.sin(e) * ctl.y + ctl.sobe * .85)), (c * h) * ctl.y + s * ctl.x).clampLength(0, 1); }
// inclinação do nado: olhando para cima sobe, para baixo desce (com uma folga no meio para nadar reto)
function mira3() { const a = NEUTRO - camPit, f = Math.max(0, Math.abs(a) - .09); return Math.sign(a) * Math.min(1.35, f * 1.55); }
function fazTurbo(j, d) { j.c.turbo = 0; j.c.dirTurbo.copy(d); j.jato = true; if (j === eu || j.c.p.distanceTo(eu.c.p) < 20) som.turbo(); }
function fazTinta(p, d, s) { tintas.push(new Tinta(agua, p, d, s)); bolhas.soltar(p, 12, .4); som.tinta(); }
function fazSoltar(j, i) {
  const b = j.tela.bracos, S = .75; b.corte[i] = S; j.cresce ||= {}; j.cresce[i] = 0; const t = new PolvoTela(j.cor, { i, S }); t.soltarDe(j.tela); t.g.position.copy(j.c.p); t.g.quaternion.copy(j.c.q); t.g.scale.setScalar(j.c.s); cena.add(t.g);
  const n = b.n[i][12], m0 = new V3().copy(n), w = { t: 0, tela: t, i, S, x: n.x, y: n.y, z: n.z, v: j.c.v.clone().multiplyScalar(-.15).add(new V3(0, -.35, 0)), m0, base: new Float32Array(t.arr), s: j.c.s, comido: 0 }; w.desl = new V3(); soltos.push(w); bolhas.soltar(m0, 8, .2); som.solta();
}
function fazCaptura(j, ci, i) {
  const f = peixeVivo(ci, i); if (!f) return false; const k = cardumes[ci].k, E = ESPECIES[k]; const q = j.tela.bracos.capturar(j.c, f.p, { raioPeixe: Math.min(.20, .07 + E.tam * .20), dura: .95 }); if (!q) return false; f.preso = true; j.cap = { q, ci, i, k, f, q0: f.d.clone() }; j.flash = 1; if (j === eu) som.bote(); return true;
}
// dentro da pedra: um braço vasculha o fundo e às vezes acha um caranguejo
function procurar() { const id = eu.toca.id; if ((tocaVazia.get(id) || 0) > T) return msg('Essa pedra está vazia. Volte daqui a pouco'); tocaVazia.set(id, T + 70); fazProcurar(eu); manda({ t: 'proc', id }); }
function fazProcurar(j) { const t = mundo.tocas[j.toca.id], alvo = new V3(t.x + t.nx * 1.0 * j.c.s + t.nz * .75 * j.c.s, t.y - .55 * j.c.s, t.z + t.nz * 1.0 * j.c.s - t.nx * .75 * j.c.s); const q = j.tela.bracos.capturar(j.c, alvo, { raioPeixe: .10, dura: 1.7 }); if (!q) return; const m = caranguejo(); m.position.copy(alvo); m.scale.setScalar(1.25); m.visible = false; cena.add(m); j.cap = { q, k: 'caranguejo', malha: m }; }

// ---------- toca: entrar espremido, braços primeiro ----------
const _n = new V3(), _y = new V3(), _z = new V3(), _x = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), UP = new V3(0, 1, 0);
const base = (y, z, q) => { _x.crossVectors(y, z).normalize(); _z.crossVectors(_x, y); return q.setFromRotationMatrix(_m.makeBasis(_x, y, _z)); };
function fazToca(j, id, entra) { const c = j.c; if (entra) { j.toca = { id, est: 'entrando', t: 0, p0: c.p.clone(), q0: c.q.clone() }; c.turbo = -1; } else if (j.toca) { j.toca.est = 'saindo'; j.toca.t = 0; j.toca.p0 = c.p.clone(); j.toca.q0 = c.q.clone(); } if (j === eu) som.toca(); }
function passoToca(j, dt) {
  const k = j.toca, t = mundo.tocas[k.id], c = j.c, s = c.s; k.t += dt; c.tempo += dt; _n.set(t.nx, 0, t.nz); const boca = new V3(t.x, t.y, t.z), F = boca.clone().addScaledVector(_n, .6 * s + .15).addScaledVector(UP, -.45 * s), I = boca.clone().addScaledVector(_n, .06 * s), D = new V3(t.x, t.y - .12 * s, t.z).addScaledVector(_n, .34 * s - .26 * t.e), ant = c.p.clone(); c.nado = Math.max(0, c.nado - dt * 2); c.turbo = -1; c.viz = mundo.vizinhos(c.p.x, c.p.z); c.assenta = 0;
  const qSai = base(_y.copy(_n), UP, new THREE.Quaternion()), incl = k.est === 'entrando' ? passo(.42, .85, k.t / 3.1) : 1, qCab = base(_y.copy(_n).multiplyScalar(mix(-.45, -1, incl)).addScaledVector(UP, mix(.9, .55, incl)).normalize(), _n, new THREE.Quaternion()), qSenta = base(_y.set(t.nx * .35, 1, t.nz * .35).normalize(), _n, new THREE.Quaternion()); let sop = .03 * Math.sin(c.tempo * 1.7), ap = 0;
  if (k.est === 'entrando') { // agarra a borda com os braços, mete a cabeça mole no buraco, aperta em empurrões e puxa os braços um a um
    const T = 3.1, u = k.t / T, a = passo(0, .34, u), b = passo(.26, .84, u), emp = b + .045 * Math.sin(b * 18.85) * (1 - b); for (let i = 0; i < 4; i++) { const f = .46 * s - mundo.campo(c.viz, F.x, F.y, F.z); if (f > .01) F.addScaledVector(_n, f); } c.p.lerpVectors(k.p0, F, a).lerp(_x.copy(I), Math.max(0, emp)); c.p.addScaledVector(UP, Math.sin(u * 23) * .018 * s * b).addScaledVector(_z.set(t.nz, 0, -t.nx), Math.sin(u * 15) * .05 * s * a * (1 - b)); c.q.copy(k.q0).slerp(qCab, passo(.04, .40, u)); c.q.multiply(_q.setFromAxisAngle(UP, Math.sin(u * 13) * .22 * a * (1 - passo(.8, 1, u))));
    c.chao = Math.max(c.chao * (1 - a), passo(.08, .34, u)); ap = passo(.26, .42, u); c.esp = .30 * passo(.3, .6, u) + .15 * passo(.7, 1, u); c.casa = passo(.60, 1, u); sop = .13 * Math.sin(k.t * 6.5) * ap; if (Math.random() < dt * 9 * ap) bolhas.soltar(boca, 1, .35); if (u >= 1) { k.est = 'vira'; k.t = 0; k.p0 = c.p.clone(); k.q0 = c.q.clone(); } }
  else if (k.est === 'vira') { const e = passo(0, 1.2, k.t); c.p.lerpVectors(k.p0, D, e); c.q.copy(k.q0).slerp(qSenta, passo(0, 1.05, k.t)); c.chao = 0; ap = 1 - passo(0, .5, k.t); c.casa = 1; c.esp += (.35 - c.esp) * Math.min(1, dt * 3); if (k.t > 1.2) { k.est = 'dentro'; k.t = 0; if (j === eu) msg((tocaVazia.get(k.id) || 0) > T ? 'Escondido! Nenhum predador alcança você aqui' : 'Escondido! Toque em PROCURAR para achar comida', 3.5); } }
  else if (k.est === 'dentro') { c.p.copy(D).addScaledVector(UP, Math.sin(c.tempo * .9) * .025 * s).addScaledVector(_n, Math.sin(c.tempo * .37) * .05); c.q.slerp(qSenta, Math.min(1, dt * 5)); c.casa = 1; c.esp += (.35 - c.esp) * Math.min(1, dt * 4); }
  else { // sai de cabeça, escorregando; os braços desenrolam por último
    const u = k.t / 1.5, e = passo(0, .95, u) ** 1.25; c.casa = 1 - passo(.35, .8, u); c.chao = 0; c.p.lerpVectors(k.p0, _x.copy(boca).addScaledVector(_n, 1.5 * s + .3), Math.min(1, e)); c.q.copy(k.q0).slerp(qSai, passo(0, .32, u)); c.esp = .30 * (1 - passo(.55, 1, u)); ap = passo(.05, .25, u) * (1 - passo(.75, .95, u)); sop = .12 * Math.sin(k.t * 8) * ap; if (u >= 1) { j.toca = null; c.esp = c.casa = c.aperto = 0; c.v.copy(_n).multiplyScalar(2.4); c.rumo = Math.atan2(t.nx, t.nz); c.nado = 1; c.fase = .8; bolhas.soltar(c.p, 8, .4); return; } }
  c.sopro += (sop - c.sopro) * Math.min(1, dt * 8); c.aperto = ap; c.anel = Math.max(-.2, Math.min(1.4, _y.set(0, 1, 0).applyQuaternion(c.q).dot(boca.sub(c.p)) / s));
  c.v.copy(c.p).sub(ant).divideScalar(Math.max(dt, .001)); c.rumo = Math.atan2(t.nx, t.nz); passoMole(c, dt);
}

// ---------- peixes ----------
const viv = new Map(), _o = { x: 0, y: 0, z: 0 }; let quadro = 0;
const chave = (c, i) => cardumes[c].id0 + i;
function peixeVivo(ci, i) { const id = chave(ci, i); if ((comidos.get(id) || 0) > T) return null; let f = viv.get(id); if (!f) { L.lugarPeixe(cardumes[ci], i, T, mundo, _o); f = { p: new V3(_o.x, _o.y, _o.z), b: new V3(_o.x, _o.y, _o.z), d: new V3(1, 0, 0), g: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }, fase: Math.random() * 6, y: _o.y, e: 1, nasce: 0 }; viv.set(id, f); } return f; }
function passoPeixes(dt) {
  quadro++; const lista = [...jogadores.values()].map((j) => ({ x: j.c.p.x, y: j.c.p.y, z: j.c.p.z, vel: j.c.v.length(), camo: j.camoOn, toca: !!j.toca })); for (const k in peixes) peixes[k].zerar(); let melhor = null, md = 1e9; const ec = eu.c, alc = L.alcance(ec.s), frente = new V3(Math.sin(camYaw), 0, Math.cos(camYaw)); eu.grande = null;
  for (let ci = 0; ci < cardumes.length; ci++) {
    const c = cardumes[ci], dx = c.x - camP.x, dz = c.z - camP.z; if (dx * dx + dz * dz > 44 * 44) { if (c.on) { c.on = false; for (let i = 0; i < c.n; i++) viv.delete(c.id0 + i); } continue; } c.on = true;
    for (let i = 0; i < c.n; i++) {
      const f = peixeVivo(ci, i); if (!f) { viv.delete(c.id0 + i); continue; } f.nasce = Math.min(1, f.nasce + dt * 1.5); const ax = f.p.x, ay = f.p.y, az = f.p.z;
      if (!f.preso) {
        if ((quadro + i) % 4 === 0 || !f.ini) { L.lugarPeixe(c, i, T + 4 * dt, mundo, _o); f.b.set(_o.x, _o.y, _o.z); f.ini = 1; }
        const g = f.g, sv = L.fugir(g, f.b.x, f.b.y, f.b.z, lista, L.PEIXES[c.k].foge, dt); f.susto = sv; const m = 1 - Math.exp(-dt * 7); f.p.x += (f.b.x + g.x - f.p.x) * m; f.p.y += (Math.min(-.3, f.b.y + g.y) - f.p.y) * m; f.p.z += (f.b.z + g.z - f.p.z) * m;
        const vx = f.p.x - ax, vy = f.p.y - ay, vz = f.p.z - az, v = Math.hypot(vx, vy, vz) / Math.max(dt, .001); if (v > .02) { const a = 1 - Math.exp(-dt * 5); f.d.x += (vx / v / dt - f.d.x) * a; f.d.y += (vy / v / dt * .6 - f.d.y) * a; f.d.z += (vz / v / dt - f.d.z) * a; } f.fase += dt * (5 + Math.min(14, v * 4));
        const d = f.p.distanceTo(ec.p); if (d < alc + .5 && estado === 'jogo') { const pode = L.podePegar(eu.o, c.k); if (d < alc) { const fr = (f.p.x - ec.p.x) * frente.x + (f.p.z - ec.p.z) * frente.z, pt = d - fr * .35; if (!pode) eu.grande = c.k; else if (pt < md) { md = pt; melhor = { c: ci, i, f, k: c.k }; } } }
      }
      peixes[c.k].por(f.p.x, f.p.y, f.p.z, f.d.x, f.d.y, f.d.z, f.fase, c.p[i].t * f.nasce * f.e, f.rola || 0);
    }
  }
  if (eu.alvo && melhor && eu.alvo.f !== melhor.f && !eu.alvo.f.preso && eu.alvo.f.p.distanceTo(ec.p) < alc && viv.has(chave(eu.alvo.c, eu.alvo.i))) { const a = eu.alvo.f.p.distanceTo(ec.p); if (a < md + .9) melhor = eu.alvo; } eu.alvo = eu.cap || eu.toca ? null : melhor;
  for (const p of predadores) if (Math.hypot(p.x - camP.x, p.z - camP.z) < 60) peixes[p.k].por(p.x, p.y, p.z, p.dx, p.dy, p.dz, p.fase = (p.fase || 0) + dt * (1.6 + p.v * 1.1), 1); for (const k in peixes) peixes[k].fechar();
}
function passoCaptura(j, dt) {
  const k = j.cap; if (!k) return; const q = k.q;
  if (k.f) { const f = k.f; f.fase += dt * (q.preso > .5 && q.vol < .8 ? 34 : 14); if (q.preso < 1) { f.p.y += Math.sin(T * 30) * .004; q.alvo.copy(f.p); f.p.lerp(q.centro, q.preso * .5); } else f.p.copy(q.centro); f.rola = q.vol * 1.1 + (q.preso > .5 ? Math.sin(T * 22) * .16 * (1 - q.vol) : 0); f.e = 1 - passo(.90, .985, q.t / q.dura) * .98; if (q.preso > .5 && !k.som) { k.som = 1; bolhas.soltar(f.p, 7, .25); if (j === eu) som.pegou(); } }
  if (k.malha) { k.malha.visible = q.t / q.dura > .30; if (q.preso > .5) k.malha.position.copy(q.centro); k.malha.rotation.y += dt * 3; k.malha.scale.setScalar(1.25 * j.c.s * (1 - passo(.92, .99, q.t / q.dura))); }
  if (!q.fim) return; j.cap = null; bolhas.soltar(j.c.p, 5, .2); if (k.malha) cena.remove(k.malha); if (k.f) { const id = chave(k.ci, k.i); comidos.set(id, T + 45); viv.delete(id); }
  if (j === eu) { const val = k.k === 'caranguejo' ? 20 : L.PEIXES[k.k].val; comi(val); for (const o of jogadores.values()) if (o !== eu && o.c.p.distanceTo(eu.c.p) < 12) manda({ t: 'divide', v: Math.round(val / 2), para: o.id }); }
}
function comi(val, amigo) { const subiu = L.comer(eu.o, val); som.comeu(); guarda.por('comeu', eu.o.comeu); if (subiu) { som.cresceu(); msg('Você cresceu! Agora é ' + L.FASES[L.faseDe(eu.o.comeu)], 3.4); eu.flash = 1; } else if (amigo) msg('Seu amigo dividiu a comida com você'); }

// ---------- predadores e braço solto ----------
function passoPredadores(dt) {
  if (dono) { const alvos = [...jogadores.values()].map((j) => ({ id: j.id, x: j.c.p.x, y: j.c.p.y, z: j.c.p.z, camo: j.camoOn && j.camo > .6, toca: !!j.toca, ar: j.c.ar, imune: j.imune > 0 })); for (const p of predadores) { if (!alvos.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < 75)) continue; const m = L.passoPredador(p, alvos, soltos, tintas, dt, mundo); if (m) { if (m === 'eu') mordeu(p); else { sala?.send({ t: 'mord', p: p.id }, m); const j = jogadores.get(m); if (j) j.imune = 4; } } } }
  else for (const p of predadores) if (p.rx !== undefined) { p.rx += p.rdx * p.rv * dt; p.ry += p.rdy * p.rv * dt; p.rz += p.rdz * p.rv * dt; const a = 1 - Math.exp(-dt * 6); p.x += (p.rx - p.x) * a; p.y += (p.ry - p.y) * a; p.z += (p.rz - p.z) * a; p.dx += (p.rdx - p.dx) * a; p.dy += (p.rdy - p.dy) * a; p.dz += (p.rdz - p.dz) * a; p.v = p.rv; }
  const caca = predadores.find((p) => p.est === 'caca' && p.alvo === (dono ? 'eu' : sala?.eu) && Math.hypot(p.x - eu.c.p.x, p.y - eu.c.p.y, p.z - eu.c.p.z) < 26); $('perigo').classList.toggle('on', !!caca); if (caca && T > avisoT) { avisoT = T + 7; som.perigo(); msg('Um ' + L.PREDADORES[caca.k].nome + ' viu você! Fuja ou se esconda', 2.4); }
}
function mordeu(p) { if (eu.imune > 0 || eu.toca || estado !== 'jogo') return; eu.imune = 4; eu.camoOn = false; const caiu = L.machucar(eu.o, L.PREDADORES[p.k].dano); som.dor(); tremor = .5; $('dor').classList.remove('on'); void $('dor').offsetWidth; $('dor').classList.add('on'); eu.c.v.add(new V3(p.dx, .3, p.dz).multiplyScalar(5)); if (caiu) voltarToca(); else msg('Ai! Use TINTA, TURBO ou entre numa pedra'); }
function voltarToca() { eu.cap && (eu.cap.malha && cena.remove(eu.cap.malha), eu.cap.f && (eu.cap.f.preso = false, eu.cap.f.e = 1, eu.cap.f.rola = 0)); eu.cap = null; eu.tela.bracos.cap = null; eu.c.p.copy(mundo.inicio); eu.c.v.set(0, 0, 0); eu.c.turbo = -1; eu.c.esp = eu.c.casa = 0; eu.o.seco = 0; eu.toca = null; eu.tela.bracos.novo = true; eu.imune = 6; msg('Você voltou para casa para descansar', 3.2); eu.c.aperto = eu.c.fecha = 0; eu.c.ponta = null; camP.copy(eu.c.p).add(new V3(0, 1, 3)); }
function passoSoltos(dt) { // o braço solto se contorce e vai afundando
  for (let n = soltos.length - 1; n >= 0; n--) { const w = soltos[n]; w.t += dt; w.v.multiplyScalar(Math.exp(-dt * 1.2)); w.v.y -= .22 * dt; w.desl.addScaledVector(w.v, dt); const chaoY = mundo.topo(w.x, w.z) + .15; w.x = w.m0.x + w.desl.x; w.y = w.m0.y + w.desl.y; w.z = w.m0.z + w.desl.z; if (w.y < chaoY) { w.desl.y += chaoY - w.y; w.y = chaoY; w.v.y = 0; }
    const A = w.tela.arr, B = w.base, i = w.i, dS = LR / (M - 1), forca = passo(0, .25, w.t) * mix(1, .35, passo(4, 34, w.t)), k0 = Math.floor(w.S / dS), o0 = (i * 3 * M + k0) * 4; const g = w.tela.g; let x = B[o0], y = B[o0 + 1], z = B[o0 + 2]; const Tn = _x.set(0, 0, 0), Nn = _y, Bb = _z; let an = 0, bn = 0; const n0 = o0 + M * 4, b0 = n0 + M * 4; const N0 = new V3(B[n0], B[n0 + 1], B[n0 + 2]), B0 = new V3(B[b0], B[b0 + 1], B[b0 + 2]), T0 = new V3().crossVectors(N0, B0);
    for (let k = k0; k < M; k++) { const S = (k - k0) * dS; an = forca * (.9 * Math.sin(S * 2.4 - w.t * 7) + .9 * S * Math.sin(w.t * 1.3)); bn = forca * .8 * Math.sin(S * 2 - w.t * 5.2 + 1); Tn.copy(T0).multiplyScalar(Math.cos(an) * Math.cos(bn)).addScaledVector(B0, Math.sin(an) * Math.cos(bn)).addScaledVector(N0, Math.sin(bn)); Nn.copy(N0).addScaledVector(Tn, -N0.dot(Tn)).normalize(); Bb.crossVectors(Tn, Nn); const o = (i * 3 * M + k) * 4; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + M * 4] = Nn.x; A[o + M * 4 + 1] = Nn.y; A[o + M * 4 + 2] = Nn.z; A[o + M * 8] = Bb.x; A[o + M * 8 + 1] = Bb.y; A[o + M * 8 + 2] = Bb.z; x += Tn.x * dS; y += Tn.y * dS; z += Tn.z * dS; }
    w.tela.tex.needsUpdate = true; g.position.addScaledVector(w.v, dt); w.p0 ||= g.position.clone().sub(w.desl); g.position.copy(w.p0).add(w.desl); if (!dono) for (const p of predadores) if (p.est === 'isca' && Math.hypot(p.x - w.x, p.y - w.y, p.z - w.z) < L.PREDADORES[p.k].r + .5) w.comido += dt;
    const fr = Math.min(1, Math.floor(w.comido / 1.1) / 6); if (fr !== w.fr) { if (w.fr !== undefined) { bolhas.soltar(w, 9, .35); if (eu.c.p.distanceTo(_v.set(w.x, w.y, w.z)) < 18) som.pegou(); } w.fr = fr; } const ct = w.tela.u.uCorte.value; ct[i] += (mix(LR + .1, w.S + .12, fr) - ct[i]) * Math.min(1, dt * 7); // cada mordida encurta o braço
    if (w.t > 45 || w.comido > 6.6) { bolhas.soltar(w, 10, .3); w.tela.tirar(); soltos.splice(n, 1); } }
}

// ---------- cada polvo ----------
function passoJogador(j, dt) {
  const c = j.c; j.imune = Math.max(0, j.imune - dt); if (j === eu) { j.quer.copy(estado === 'jogo' && !(j.cap && j.cap.q.t / j.cap.q.dura > .1 && j.cap.q.t / j.cap.q.dura < .5) ? querer() : new V3()); if (j.cap) j.quer.multiplyScalar(.45); c.s += (L.tamanho(j.o.comeu) - c.s) * (1 - Math.exp(-dt * 1.2)); j.camoOn = j.o.camo > 0; }
  j.camo += ((j.camoOn ? 1 : 0) - j.camo) * (1 - Math.exp(-dt * 1.5)); if (Math.abs(j.camo - (j.camoOn ? 1 : 0)) < .02) j.camo = j.camoOn ? 1 : 0; c.camo = j.camo;
  if (j.toca) passoToca(j, dt); else { const ant = c.turbo; if (c.ar) j.quer.y = Math.min(0, j.quer.y); passoCorpo(c, j.quer, dt, mundo); if (j.jato && c.turbo > TURBO.prepara) { j.jato = false; const a = c.p.clone().addScaledVector(c.dirTurbo, -.9 * c.s); bolhas.soltar(a, 26, .55 * c.s, c.dirTurbo.clone().multiplyScalar(-3.5), .09); if (j === eu) tremor = .16; } if (c.turbo > .3 && Math.random() < dt * 26) bolhas.soltar(c.p.clone().addScaledVector(c.dirTurbo, -1.4 * c.s), 1, .5 * c.s); if (ant < 0 && c.nado > .8 && Math.abs((c.fase % 1) - .6) < .02 && Math.random() < .5) bolhas.soltar(c.p.clone().addScaledVector(c.v, -.25), 2, .3); }
  if (j.rede && !j.toca) { const n = j.rede; n.p.addScaledVector(n.v, dt); n.idade += dt; const e = n.p.clone().sub(c.p), d = e.length(); if (d > 7) { c.p.copy(n.p); j.tela.bracos.novo = true; } else { c.p.addScaledVector(e, 1 - Math.exp(-dt * 3.5)); } c.v.lerp(n.v, 1 - Math.exp(-dt * 2)); }
  if (j.cresce) for (const i in j.cresce) { j.cresce[i] += dt; const u = j.cresce[i] / L.BRACO_CRESCE; j.tela.bracos.corte[i] = u >= 1 ? 9 : mix(.75, LR, passo(.1, 1, u)); if (u >= 1) delete j.cresce[i]; }
  j.tela.bracos.atualizar(c, dt, mundo); passoCaptura(j, dt); const u = j.tela.u; u.uCamo.value = j.camo; j.flash = Math.max(0, j.flash - dt * 1.1); u.uFlash.value = j.flash; const na = mundo.topo(c.p.x, c.p.z) - mundo.alt(c.p.x, c.p.z) > .15 || j.toca ? 1 : 0; camuflar(j, u, na, dt); u.uCinza.value += ((j.imune > 2.6 && estado === 'jogo' && T > 6 ? .7 : 0) - u.uCinza.value) * Math.min(1, dt * 4); j.tela.desenhar(c);
}
// a pele guarda o desenho do lugar (âncora A) e troca para o novo (âncora B) quando o polvo anda
function camuflar(j, u, na, dt) {
  const c = j.c, A = u.uAncA.value, B = u.uAncB.value; if (!j.ancora) { j.ancora = 1; A.set(c.p.x, c.p.y, c.p.z, na); B.copy(A); u.uTroca.value = 0; } const longe = j.toca ? 0 : passo(1.3, 2.6, c.d / c.s); u.uAgua.value.y += (longe - u.uAgua.value.y) * Math.min(1, dt * 1.8);
  if (u.uTroca.value > 0) { u.uTroca.value += dt * 1.25; if (u.uTroca.value >= 1) { A.copy(B); u.uTroca.value = 0; } } else if (Math.hypot(c.p.x - A.x, c.p.y - A.y, c.p.z - A.z) > .9 || Math.abs(na - A.w) > .5) { B.set(c.p.x, c.p.y, c.p.z, na); if (j.camo < .05) A.copy(B); else u.uTroca.value = .001; }
}
function acharToca() { eu.perto = null; if (eu.toca || eu.c.ar) return; let m = 3.4 + eu.c.s; for (const t of mundo.tocas) { const d = Math.hypot(t.x + t.nx * .8 - eu.c.p.x, t.y - eu.c.p.y, t.z + t.nz * .8 - eu.c.p.z); if (d < m && ![...jogadores.values()].some((j) => j !== eu && j.toca?.id === t.id)) { m = d; eu.perto = t; } } }

// ---------- câmera ----------
const _v = new V3(), olhando = () => { cam.getWorldDirection(_v); return Math.abs(_v.y) > .97 ? camYaw : Math.atan2(_v.x, _v.z); }, meiaTela = () => { cam.getWorldDirection(_v); return Math.abs(_v.y) > .72 ? 3.2 : Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect); }; let foraDagua = false, ergue = 0; const _f = new V3();
function passoCamera(dt) {
  const c = eu.c, s = c.s; if (estado === 'menu') { const a = T * .10 + 2.2; camP.set(c.p.x + Math.cos(a) * 2.5, c.p.y + .55, c.p.z + Math.sin(a) * 2.5); const h = mundo.topo(camP.x, camP.z) + .3; camP.y = Math.max(camP.y, h); cam.position.copy(camP); cam.lookAt(c.p.x, c.p.y + .15, c.p.z); foraDagua = false; }
  else {
    camYaw -= ctl.olhaX; camPit = Math.max(-.95, Math.min(1.25, camPit + ctl.olhaY)); ctl.olhaX = ctl.olhaY = 0; ctl.olhou += dt; if (!eu.toca) camYaw -= ctl.x * dt * 1.15;
    if (eu.toca && ctl.olhou > 1) { const t = mundo.tocas[eu.toca.id], al = Math.atan2(-t.nx, -t.nz) + (eu.toca.est === 'saindo' ? Math.PI : .55); let d = al - camYaw; d -= Math.round(d / 6.28318) * 6.28318; camYaw += d * (1 - Math.exp(-dt * 2)); }
    foraDagua = foraDagua ? c.p.y > -.75 * s - .25 : c.ar || c.p.y > -.30 * s - .02; const dist = (2.5 + 2.3 * s) * lupa * (eu.toca ? .85 : 1) * (1 + (c.turbo > .2 ? .14 : 0)); zoom += (dist - zoom) * (1 - Math.exp(-dt * 3)); const pit = foraDagua ? Math.max(.30, camPit) : camPit;
    _f.set(-Math.sin(camYaw) * Math.cos(pit), Math.sin(pit), -Math.cos(camYaw) * Math.cos(pit)).multiplyScalar(zoom).add(c.p); _f.y += .35 * s; const livreY = _f.y, h = mundo.topo(_f.x, _f.z) + .38; if (_f.y < h) _f.y = h; mundo.colide(_f, .32); if (foraDagua) _f.y = Math.max(_f.y, .9); else _f.y = Math.min(_f.y, -.28);
    if (camP.distanceTo(_f) > 15) camP.copy(_f); ergue += (Math.max(0, Math.min(2.2, (_f.y - livreY) * .55)) - ergue) * (1 - Math.exp(-dt * 6)); const k = 1 - Math.exp(-dt * 8); camP.lerp(_f, k); camA.lerp(_y.copy(c.p).addScaledVector(c.v, .12).add(UP.clone().multiplyScalar(.28 * s + ergue)), 1 - Math.exp(-dt * 12)); if (Math.abs(camP.y) < .16) camP.y = foraDagua ? .16 : -.16; tremor = Math.max(0, tremor - dt * 1.2); cam.position.copy(camP); if (tremor) cam.position.add(_x.set(Math.sin(T * 71), Math.sin(T * 83), Math.sin(T * 67)).multiplyScalar(tremor * .10)); cam.lookAt(camA);
  }
  const f = (cam.aspect < 1 ? 72 : 58) + (c.turbo > TURBO.prepara ? 9 * (1 - (c.turbo - TURBO.prepara) / TURBO.dura) : 0); if (Math.abs(f - cam.fov) > .05) { cam.fov += (f - cam.fov) * (1 - Math.exp(-dt * 8)); cam.updateProjectionMatrix(); }
  const acima = cam.position.y > 0; if (acima !== ilha.visible) { ilha.visible = acima; agua.visible = !acima; U.ar.value = acima ? 1 : 0; hemi.intensity = acima ? 1.1 : 1.55; sol.intensity = acima ? 3.4 : 4.6; r.toneMappingExposure = acima ? .82 : 1; }
  sup.position.set(cam.position.x, 0, cam.position.z); sol.target.position.copy(eu.c.p); sol.position.copy(U.sol.value).multiplyScalar(45).add(eu.c.p);
}

// ---------- tela ----------
const anel = (id, u, on) => { const e = $(id); e.style.setProperty('--r', (u * 360 | 0) + 'deg'); e.classList.toggle('off', u > 0); e.classList.toggle('on', !!on); }; const MC = $('mapa').getContext('2d'); let hudT = 0;
function hud(dt) {
  if (msgT > 0 && (msgT -= dt) <= 0) $('msg').hidden = true; if ((hudT -= dt) > 0) return; hudT = .08; const o = eu.o, u = Math.sqrt(o.comeu / L.META), f = L.faseDe(o.comeu);
  $('vida').style.width = Math.max(0, o.vida) + '%'; $('fome').style.width = o.fome + '%'; $('fome').classList.toggle('low', o.fome < 20); $('vida').classList.toggle('low', o.vida < 35); $('cresce').style.width = u * 100 + '%'; $('fase').textContent = L.FASES[f]; $('metros').textContent = Math.max(0, -eu.c.p.y).toFixed(0) + ' m';
  anel('b-turbo', o.rec.turbo / L.RECARGA.turbo); anel('b-tinta', o.rec.tinta / L.RECARGA.tinta); anel('b-braco', o.rec.braco / L.RECARGA.braco); anel('b-camo', o.camo > 0 ? 1 - o.camo / L.CAMO_DURA : o.rec.camo / L.RECARGA.camo, o.camo > 0);
  const d = eu.toca?.est === 'dentro', p = d ? (tocaVazia.get(eu.toca.id) || 0) <= T : !!eu.alvo; $('b-cap').classList.toggle('on', p && !eu.cap); $('t-cap').textContent = d ? 'PROCURAR' : 'CAPTURAR'; $('b-toca').hidden = !(eu.perto || d); $('t-toca').textContent = d ? 'SAIR' : 'ENTRAR';
  if (eu.grande && !eu.alvo && !eu.cap && T > (eu.avG || 0)) { eu.avG = T + 20; msg('Cresça mais para pegar o ' + L.PEIXES[eu.grande].nome); } if (o.seco > 28 && T > (eu.avS || 0)) { eu.avS = T + 8; msg('Sua pele está secando. Volte para a água!'); }
  if (estado === 'jogo' && dica < DICAS.length) { const [t, ok] = DICAS[dica]; $('dica').textContent = t; $('dica').hidden = false; dicaT += .08; if (ok() && dicaT > 1.5) { dica++; dicaT = 0; if (dica === DICAS.length) { $('dica').hidden = true; guarda.por('dicas', 1); } } } else $('dica').hidden = true;
  const t = 168, k = t / 600 * 1.0, X = (v) => t / 2 + v * k; MC.clearRect(0, 0, t, t); MC.save(); MC.beginPath(); MC.arc(t / 2, t / 2, t / 2, 0, 7); MC.clip(); MC.drawImage(mapa, 0, 0, t, t); const ponto = (x, z, c, q) => { MC.fillStyle = c; MC.beginPath(); MC.arc(X(x), X(z), q, 0, 7); MC.fill(); }; ponto(mundo.inicio.x, mundo.inicio.z, '#fff', 3); for (const p of predadores) if (Math.hypot(p.x - eu.c.p.x, p.z - eu.c.p.z) < 40) ponto(p.x, p.z, '#ff3b30', 4); for (const j of jogadores.values()) if (j !== eu) { ponto(j.c.p.x, j.c.p.z, '#fff', 7); ponto(j.c.p.x, j.c.p.z, CORES[j.cor][1], 5); }
  MC.translate(X(eu.c.p.x), X(eu.c.p.z)); MC.rotate(Math.PI - camYaw); MC.fillStyle = '#fff'; MC.beginPath(); MC.moveTo(0, -11); MC.lineTo(8, 9); MC.lineTo(0, 4); MC.lineTo(-8, 9); MC.fill(); MC.fillStyle = CORES[eu.cor][1]; MC.beginPath(); MC.moveTo(0, -7); MC.lineTo(5, 6); MC.lineTo(0, 2); MC.lineTo(-5, 6); MC.fill(); MC.restore();
  const am = [...jogadores.values()].find((j) => j !== eu), sa = $('amigo'); if (am) { const dd = am.c.p.distanceTo(eu.c.p); sa.hidden = dd < 7; let a = Math.atan2(am.c.p.x - eu.c.p.x, am.c.p.z - eu.c.p.z) - camYaw; sa.firstElementChild.style.transform = `rotate(${-a}rad)`; sa.lastElementChild.textContent = `${am.nome} · ${dd.toFixed(0)} m`; } else sa.hidden = true;
}

// ---------- rede ----------
const relogio = () => performance.now() / 1000;
const euEstado = () => ({ t: 'e', p: eu.c.p.toArray().map((v) => +v.toFixed(2)), v: eu.c.v.toArray().map((v) => +v.toFixed(2)), q: eu.quer.toArray().map((v) => +v.toFixed(2)), s: +eu.c.s.toFixed(3), f: +(eu.c.fase % 1).toFixed(2), c: eu.camoOn ? 1 : 0, k: eu.toca ? [eu.toca.id, eu.toca.est] : 0, n: eu.nome, r: eu.cor });
function chegou(pid, m) {
  if (!m || typeof m.t !== 'string') return; const id = dono ? pid : m.de || 'h'; if (dono && m.t !== 'mord' && jogadores.size > 2) sala.send({ ...m, de: pid }, null, pid); const v3 = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? new V3(...a) : null;
  if (m.t === 'e') { const p = v3(m.p), v = v3(m.v), q = v3(m.q); if (!p || !v || !q) return; let j = jogadores.get(id); const cor = CORES[m.r] ? m.r : 'azul', nome = String(m.n || 'Amigo').slice(0, 12); if (j && j.cor !== cor) { sair(id); j = null; } if (!j) { j = novoJogador(id, nome, cor); j.c.p.copy(p); j.c.s = m.s; msg(nome + ' entrou no mar!'); } j.nome = nome; if (m.T !== undefined && !dono) { const d = m.T - relogio(); if (difRelogio === null || Math.abs(d - difRelogio) > .6) difRelogio = d; else difRelogio += (d - difRelogio) * .08; }
    j.rede = { p, v, idade: 0 }; j.quer.copy(q); j.c.s += (Math.max(.4, Math.min(1.4, m.s)) - j.c.s) * .3; j.camoOn = !!m.c; if (j.c.nado > .5 && j.c.turbo < 0) { let d = m.f - (j.c.fase % 1); d -= Math.round(d); j.c.fase += d * .15; }
    if (m.k && !j.toca && mundo.tocas[m.k[0]] && m.k[1] !== 'saindo') { j.toca = { id: m.k[0], est: 'dentro', t: 0, p0: p.clone(), q0: j.c.q.clone() }; } else if (!m.k && j.toca?.est === 'dentro' && (j.toca.duv = (j.toca.duv || 0) + 1) > 14) { j.toca = null; j.c.esp = j.c.casa = j.c.aperto = 0; } return; }
  if (m.t === 'pred' && !dono && Array.isArray(m.l)) { m.l.forEach((a) => { const p = predadores[a[0]]; if (!p) return;[, p.rx, p.ry, p.rz, p.rdx, p.rdy, p.rdz, p.rv, p.est, p.alvo] = a; if (Math.hypot(p.rx - p.x, p.rz - p.z) > 12 || p.x === undefined) { p.x = p.rx; p.y = p.ry; p.z = p.rz; } }); return; }
  if (m.t === 'mord') { const p = predadores[m.p]; if (p) mordeu(p); return; } if (m.t === 'voce') { sala.eu = m.id; for (const [k, t] of m.com || []) comidos.set(k, t); return; }
  if (m.t === 'divide') { if (m.para === (dono ? 'eu' : sala.eu) || (dono && m.para === 'h')) comi(Math.min(20, +m.v || 0), true); else if (dono) sala.send({ t: 'divide', v: m.v, para: m.para }, m.para); return; }
  const j = jogadores.get(id); if (!j) return;
  if (m.t === 'turbo') { const d = v3(m.d); if (d) fazTurbo(j, d); } else if (m.t === 'tinta') { const p = v3(m.p), d = v3(m.d); if (p && d) fazTinta(p, d, +m.s || .6); } else if (m.t === 'braco' && m.i >= 0 && m.i < 8) fazSoltar(j, m.i | 0); else if (m.t === 'camo') j.camoOn = !!m.v; else if (m.t === 'toca' && mundo.tocas[m.id]) { if (m.v || j.toca) fazToca(j, m.id, !!m.v); } else if (m.t === 'proc' && j.toca) { tocaVazia.set(m.id, T + 70); fazProcurar(j); }
  else if (m.t === 'cap' && cardumes[m.c] && m.i >= 0 && m.i < cardumes[m.c].n) { if (eu.cap && eu.cap.ci === m.c && eu.cap.i === m.i) return; if (!fazCaptura(j, m.c, m.i)) comidos.set(chave(m.c, m.i), T + 45); }
}
function sair(id) { const j = jogadores.get(id); if (!j || j === eu) return; j.cap?.malha && cena.remove(j.cap.malha); if (j.cap?.f) j.cap.f.preso = false; j.tela.tirar(); jogadores.delete(id); }
function passoRede(dt) { if (!sala || estado !== 'jogo') return; if ((envio -= dt) <= 0) { envio = 1 / 12; const e = euEstado(); if (dono) e.T = +T.toFixed(3); manda(e); } if (dono && (envioP -= dt) <= 0) { envioP = 1 / 8; const l = predadores.filter((p) => [...jogadores.values()].some((j) => Math.hypot(j.c.p.x - p.x, j.c.p.z - p.z) < 85)).map((p) => [p.id, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +p.dx.toFixed(2), +p.dy.toFixed(2), +p.dz.toFixed(2), +p.v.toFixed(2), p.est, p.alvo === 'eu' ? 'h' : p.alvo]); sala.send({ t: 'pred', l }); } }

// ---------- menu ----------
function pintarCores() { $('cores').replaceChildren(...Object.entries(CORES).map(([k, [n, c]]) => { const b = document.createElement('button'); b.className = 'cor' + (k === minhaCor ? ' sel' : ''); b.style.setProperty('--c', c); b.textContent = n; b.setAttribute('aria-pressed', k === minhaCor); b.onclick = () => { minhaCor = k; guarda.por('cor', k); trocarCor(); pintarCores(); }; return b; })); for (const b of document.querySelectorAll('[data-nome]')) { b.classList.toggle('sel', b.dataset.nome === meuNome); b.onclick = () => { meuNome = b.dataset.nome; guarda.por('nome', meuNome); eu.nome = meuNome; pintarCores(); }; } }
function trocarCor() { const c = eu.c; eu.tela.tirar(); eu.tela = new PolvoTela(minhaCor); eu.cor = minhaCor; eu.c = c; cena.add(eu.tela.g); }
const aviso = (t, erro) => { $('aviso').textContent = t; $('aviso').hidden = !t; $('aviso').classList.toggle('erro', !!erro); };
function comecar() { estado = 'jogo'; eu.o = L.novoPolvo(); eu.o.comeu = Math.min(L.META, Math.max(0, +guarda.ler('comeu', 0) || 0)); dica = guarda.ler('dicas', 0) ? DICAS.length : 0; eu.imune = 5; $('menu').hidden = true; $('hud').hidden = false; camYaw = eu.c.rumo; camP.copy(eu.c.p).add(new V3(-Math.sin(camYaw) * 4, 1, -Math.cos(camYaw) * 4)); camA.copy(eu.c.p); ligarSom(); }
function voltarMenu(t) { sala?.close(); sala = null; dono = true; difRelogio = null; for (const id of [...jogadores.keys()]) sair(id); if (eu.toca || eu.cap) voltarToca(); estado = 'menu'; $('menu').hidden = false; $('hud').hidden = true; $('sala').hidden = true; $('pausa').hidden = true; aviso(t || ''); $('perigo').classList.remove('on'); }
const ERROS = { 'sem-rede': 'Sem internet para criar ou achar a sala.', 'sala-nao-encontrada': 'Não achei essa sala. Confira o código.', 'codigo-em-uso': 'Esse código já existe. Tente de novo.', 'sala-cheia': 'A sala está cheia.', 'sem-ligacao': 'Achei a sala, mas os tablets não conseguiram se ligar. Tente no mesmo Wi-Fi.' };
function abrirSala(host, cod) {
  sala?.close(); dono = host; codigo = cod; aviso(host ? 'Criando a sala…' : 'Procurando a sala ' + cod + '…'); const s = sala = createRoom({ fake: falsa,
    onOpen: () => { if (s !== sala) return; aviso(''); if (host) { $('sala').hidden = false; $('sala').innerHTML = 'Código da sala <b>' + cod + '</b>'; } comecar(); if (!host) { eu.c.p.x += mundo.casa.nz * 2; eu.c.p.z -= mundo.casa.nx * 2; eu.tela.bracos.novo = true; } if (host) msg('Diga o código ' + cod + ' para seu parceiro', 5); },
    onJoin: (pid) => { $('sala').hidden = true; s.send({ t: 'voce', id: pid, com: [...comidos].filter(([, t]) => t > T) }, pid); }, onLeave: (pid) => { const j = jogadores.get(pid); if (j) msg(j.nome + ' saiu do mar'); sair(pid); if (!s.count) $('sala').hidden = false; }, onMessage: chegou,
    onClose: () => { if (s !== sala) return; sala = null; dono = true; difRelogio = null; for (const id of [...jogadores.keys()]) sair(id); msg('A ligação caiu. Você pode continuar sozinho', 4); }, onError: (k) => { if (s !== sala) return; s.close(); sala = null; dono = true; aviso(ERROS[k] || 'Não deu para ligar os tablets.', true); } }); host ? s.host(cod) : s.join(cod);
}
$('b-solo').onclick = () => { sala?.close(); sala = null; dono = true; comecar(); }; $('b-criar').onclick = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; ligarSom(); abrirSala(true, Array.from({ length: 3 }, () => A[Math.random() * A.length | 0]).join('')); };
$('b-entrar').onclick = () => { const c = $('codigo').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 3) return aviso('Digite as 3 letras do código.', true); ligarSom(); abrirSala(false, c); }; $('codigo').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('b-entrar').click(); });
const darZoom = (f) => { lupa = Math.max(.5, Math.min(2.2, lupa * f)); guarda.por('zoom', +lupa.toFixed(3)); $('z-mais').disabled = lupa <= .5; $('z-menos').disabled = lupa >= 2.2; $('z-nivel').style.left = (1 - Math.log(lupa / .5) / Math.log(4.4)) * 100 + '%'; }; darZoom(1); $('z-mais').onclick = () => darZoom(1 / 1.22); $('z-menos').onclick = () => darZoom(1.22); addEventListener('wheel', (e) => { if (estado === 'jogo') darZoom(Math.exp(Math.sign(e.deltaY) * .08)); }, { passive: true }); $('b-menu').onclick = () => { $('pausa').hidden = false; }; $('p-volta').onclick = () => { $('pausa').hidden = true; }; $('p-casa').onclick = () => { $('pausa').hidden = true; voltarToca(); }; $('p-sair').onclick = () => voltarMenu(); $('p-zero').onclick = () => { guarda.por('comeu', 0); guarda.por('dicas', 0); eu.o.comeu = 0; dica = 0; $('pausa').hidden = true; msg('Você é filhote de novo'); }; $('ver').textContent = 'versão ' + document.documentElement.dataset.v; pintarCores();

// ---------- laço ----------
let ant = 0, mq = 0, mt = 0;
function simular(dt) {
  if (sala && !dono && difRelogio !== null) { const a = relogio() + difRelogio; T = Math.abs(a - T) > 1 ? a : T + dt + (a - T - dt) * .1; } else T += dt; U.tempo.value = (U.tempo.value + dt) % 3600; ctl.ler(); for (const j of [...jogadores.values()]) passoJogador(j, dt);
  if (estado === 'jogo') { L.passar(eu.o, dt, { ar: eu.c.ar, toca: !!eu.toca }); if (eu.o.vida <= 0) { eu.o.vida = 100; voltarToca(); } passoPredadores(dt); } acharToca(); passoPeixes(dt); passoSoltos(dt); for (let i = tintas.length - 1; i >= 0; i--) if (!tintas[i].passo(dt)) tintas.splice(i, 1); bolhas.passo(dt, T); passoRede(dt); passoCamera(dt);
  mira.em(estado === 'jogo' && eu.alvo ? eu.alvo.f.p : null, eu.alvo ? Math.max(.34, ESPECIES[eu.alvo.k].tam) : .4, dt, T); recife.atualizar(eu.c.p, false, cam.position, olhando(), meiaTela()); chao.atualizar(cam.position); hud(dt);
}
function ajustarQualidade(dt) { mq++; mt += dt; if (mt < 1.6) return; const q = mt / mq * 1000; mq = mt = 0; if (document.hidden) return; if (q > 24) { if (qual > .75) { qual = Math.max(.7, qual * .86); tamanhoTela(); } else if (recife.alc > .55) { recife.alc -= .15; recife.ult.x = 1e9; } else if (sol.castShadow) { sol.castShadow = false; } else raios.o.visible = false; teto = Math.min(teto, qual + .12); } else if (q < 17.5 && qual < teto - .05) { qual = Math.min(teto, qual * 1.06); tamanhoTela(); } }
function laco(t) { requestAnimationFrame(laco); if (manual) return; const dt = Math.min(.05, (t - ant) / 1000 || .016); const real = (t - ant) / 1000; ant = t; simular(dt); r.render(cena, cam); if (real < .5) ajustarQualidade(real); }
recife.atualizar(eu.c.p, true); simular(.016); r.render(cena, cam); requestAnimationFrame(laco); window.__polvoOk = true; $('carregando')?.remove();
window.__polvo = { get eu() { return eu; }, get T() { return T; }, get estado() { return estado; }, get codigo() { return codigo; }, get cam() { return { y: camYaw, p: camPit }; }, get lupa() { return lupa; }, set cam(v) { camYaw = v.y; camPit = v.p; ctl.olhou = 0; }, r, cena, camera: cam, jogadores, predadores, cardumes, mundo, soltos, tintas, acoes, ctl, viv, L, avancar: (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) simular(dt); }, pintar: () => r.render(cena, cam), olhar: (a, b) => { cam.position.set(...a); cam.lookAt(...b); r.render(cena, cam); } };
