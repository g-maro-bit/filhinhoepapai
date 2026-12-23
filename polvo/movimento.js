// Movimento do polvo: corpo (nado em pulsos, turbo, andar no fundo) e braços (onda + arrasto da água + captura).
// Sem nada de tela aqui: dá para testar no Node.
import { Vector3, Quaternion, Euler } from '../vendor/three.module.js';
import { rng, passo, mix } from './ruido.js';
export const LR = 3.1, R0 = .16, N = 26, M = 40; // comprimento do braço, raio da raiz, nós da simulação, amostras para o desenho
export const DIR = Array.from({ length: 8 }, (_, i) => { const a = (i + .5) * Math.PI / 4; return [Math.sin(a), Math.cos(a)]; });
export const raio = (S) => { const u = Math.min(1, Math.max(0, S / LR)); return .1 * Math.pow(1 - u, .8) * (1 - .12 * u) + .0065; };
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const enrola = (S, a, ini, e = .16) => S < ini ? 0 : a * Math.log((LR - ini + e) / (LR - S + e));

// Um ciclo do nado: abre devagar como guarda-chuva (enche de água), fecha rápido (jato) e desliza fechado.
export function abertura(f) { f -= Math.floor(f); if (f < .5) return passo(0, .5, f); if (f < .72) return 1 - passo(.5, .72, f); return 0; }
export function empurrao(f) { f -= Math.floor(f); return f > .5 && f < .78 ? 3.0 * Math.sin((f - .5) / .28 * Math.PI) ** 1.2 + .15 : .22; }
export const TURBO = { prepara: .20, fecha: .16, dura: 1.15 };

export function novoCorpo(x = 0, y = -3, z = 0) {
  return { p: new Vector3(x, y, z), v: new Vector3(), q: new Quaternion(), rumo: 0, giro: 0, fase: .4, nado: 0, chao: 0, turbo: -1, dirTurbo: new Vector3(0, 0, 1), s: .6, camo: 0, esp: 0, casa: 0, sopro: 0, abre: .6, ar: false, tempo: 0 };
}
const _d = new Vector3(), _e = new Euler(), _q = new Quaternion(), _q2 = new Quaternion(), EY = new Vector3(0, 1, 0), _z = new Vector3(0, 0, 1);
// quer: Vector3 com a direção desejada (tamanho 0..1) já no mundo
export function passoCorpo(c, quer, dt, mundo) {
  c.tempo += dt; const mag = Math.min(1, quer.length()), vmax = 3.1 + 1.3 * c.s, chaoY = mundo.topo(c.p.x, c.p.z), alto = c.p.y - chaoY, ar = c.p.y > -.18 && mundo.alt(c.p.x, c.p.z) > -.5;
  c.ar = ar;
  if (c.turbo >= 0) { // turbo: abre, contrai tudo de uma vez e dispara
    const a = c.turbo; c.turbo += dt; if (a < TURBO.prepara) c.v.addScaledVector(c.dirTurbo, -3 * dt); else if (a < TURBO.prepara + TURBO.fecha) c.v.addScaledVector(c.dirTurbo, (8 + 4 * c.s) / TURBO.fecha * dt);
    if (mag > .1 && a > .4) { const l = c.v.length(); _d.copy(quer).normalize(); c.v.addScaledVector(_d, 5 * dt).setLength(l); }
    if (c.turbo > TURBO.dura) { c.turbo = -1; c.fase = .85; }
  }
  const tb = c.turbo >= TURBO.prepara;
  // no chão: anda com os braços; longe dele: nada em pulsos
  const perto = alto < .75 * c.s + .25, querNadar = quer.y > .25 || (mag > .1 && !perto) || c.turbo >= 0;
  c.chao += ((perto && !querNadar ? 1 : 0) - c.chao) * (1 - Math.exp(-dt * 4)); if (ar) c.chao += (1 - c.chao) * Math.min(1, dt * 8);
  const nd = querNadar && !ar ? (c.turbo >= 0 ? 1 : passo(.05, .5, mag)) : 0; if (nd > .4 && c.nado < .15 && c.turbo < 0) c.fase = .44; c.nado += (nd - c.nado) * (1 - Math.exp(-dt * (nd > c.nado ? 7 : 1.8)));
  c.fase += dt * mix(.32, .58 + .24 * mag, c.nado);
  const freio = tb ? 1.0 : mix(1.5, 3.2, c.chao), f = c.camo > .5 ? .5 : 1;
  c.v.multiplyScalar(Math.exp(-freio * dt));
  if (mag > .02 && c.turbo < 0) c.v.addScaledVector(quer, vmax * freio * mix(empurrao(c.fase), .45, c.chao) * f * dt);
  if (mag < .05 && c.turbo < 0) c.v.y -= (alto < 2.4 * c.s && alto > .36 * c.s ? .55 : 0) * dt; // desce e pousa de leve
  if (ar) c.v.y -= 9 * dt;
  c.p.addScaledVector(c.v, dt);
  // limites: chão, pedras, superfície e borda do mapa
  mundo.colide(c.p, .42 * c.s, c.v);
  const h = mundo.alt(c.p.x, c.p.z), min = h + .34 * c.s; if (c.p.y < min) { c.p.y += (min - c.p.y) * Math.min(1, dt * 14); if (c.v.y < 0) c.v.y = 0; }
  const teto = Math.max(-.14 * c.s, h + .34 * c.s); if (c.p.y > teto) { c.p.y = teto; if (c.v.y > 0) c.v.y = 0; }
  const R = Math.hypot(c.p.x, c.p.z), B = 285; if (R > B) { const k = (R - B) * 1.2 * dt; c.v.x -= c.p.x / R * k * 4; c.v.z -= c.p.z / R * k * 4; }
  // orientação: a cabeça vai na frente quando nada; em pé quando para ou anda
  const vh = Math.hypot(c.v.x, c.v.z), ref = c.turbo >= 0 ? c.dirTurbo : mag > .1 ? quer : null; let al = c.rumo;
  if (ref && Math.hypot(ref.x, ref.z) > .08) al = Math.atan2(ref.x, ref.z); let da = al - c.rumo; da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2; const g = da * (1 - Math.exp(-dt * (c.turbo >= 0 ? 9 : 3.6))); c.rumo += g; c.giro += (g / Math.max(dt, .001) - c.giro) * (1 - Math.exp(-dt * 4));
  const el = Math.atan2(c.v.y, vh + .6), pit = c.nado * lim(1.26 - el * .95, 0, 2.2) + (c.chao > .5 ? .12 * Math.min(1, vh) : 0);
  _q.setFromEuler(_e.set(pit, c.rumo, 0, 'YXZ')); _q2.setFromAxisAngle(_z, -lim(c.giro * .28, -.6, .6) * c.nado); _d.set(Math.sin(c.rumo), 0, Math.cos(c.rumo)); _q2.setFromAxisAngle(_d, -lim(c.giro * .28, -.6, .6) * c.nado); _q.premultiply(_q2);
  c.q.slerp(_q, 1 - Math.exp(-dt * (c.turbo >= 0 ? 11 : 4.5)));
  // fôlego do manto
  const ab = abreAgora(c, 0), alvo = c.turbo >= 0 ? (c.turbo < TURBO.prepara ? .17 : -.12) : mix(.030 * Math.sin(c.tempo * 1.7), .10 * ab - .045, c.nado); c.sopro += (alvo - c.sopro) * (1 - Math.exp(-dt * (c.turbo >= 0 ? 22 : 9))); c.abre = ab;
}
export function abreAgora(c, atraso) {
  if (c.turbo >= 0) { const a = c.turbo - atraso * .045; return a < TURBO.prepara ? mix(.55, 1.35, passo(0, TURBO.prepara, a)) : 1.35 * (1 - passo(TURBO.prepara, TURBO.prepara + TURBO.fecha, a)); }
  return mix(.62 + .12 * Math.sin(c.tempo * .8 - atraso * 1.6), abertura(c.fase - atraso * .30), c.nado);
}

export class Bracos {
  constructor(sem = 1) {
    const r = rng(sem); this.k = Array.from({ length: 8 }, () => ({ f: r() * 6.28, g: r() * 6.28, d: (r() - .5) * .45, fr: 1.6 + r() * .8, am: .35 + r() * .35, l: r() < .5 ? -1 : 1, cu: 1.3 + r() * 1.6, ini: LR * (.54 + r() * .18), w: .8 + r() * .5 }));
    this.n = Array.from({ length: 8 }, () => Array.from({ length: N }, () => new Vector3())); this.novo = true; this.corte = new Float32Array(8).fill(9);
    this.dados = new Float32Array(M * 24 * 4); this.cap = null; this.pAnt = new Vector3(); this.passeio = 0; this.loc = Array.from({ length: N }, () => new Vector3());
  }
  // pose desejada do braço i, em espaço do corpo
  #pose(i, c, L) {
    const k = this.k[i], t = c.tempo, h0 = Math.atan2(DIR[i][0], DIR[i][1]), dS = LR / (N - 1), n = c.nado, tb = c.turbo >= TURBO.prepara ? 1 : 0, calma = 1 - .8 * tb, fe = 1 - c.esp; let x = DIR[i][0] * R0 * mix(.55, 1, fe), y = 0, z = DIR[i][1] * R0 * mix(.55, 1, fe);
    const am = mix(.34, .13, n) * calma * fe, pas = Math.sin(this.passeio * 2.1 + i * 2.4);
    for (let j = 0; j < N; j++) {
      const S = j * dS; L[j].set(x, y, z);
      const ab = c.esp > .3 ? .02 : abreAgora(c, S), solta = passo(.25, 1.3, S);
      // nadando ou parado na água: onda que corre da raiz para a ponta
      let sub = -(Math.PI / 2 - mix(.06, 1.02, ab)) * passo(-.08, .62, S) + am * Math.sin(S * 2.2 - t * 1.9 * k.w + k.f) * solta + enrola(S, k.cu * (ab * .8 + .12) * calma * fe, k.ini);
      let ru = k.d * passo(.3, 1.3, S) * mix(1, .3, n) * fe + am * .9 * Math.sin(S * 1.7 - t * 1.25 * k.w + k.g) * solta;
      if (c.chao > .01) { // no fundo: braços espalhados, passadas alternadas, pontas explorando
        const cs = -.62 * Math.exp(-(((S - .28) / .24) ** 2)) + .16 * Math.max(0, pas) * Math.sin(Math.min(1, S / 1.6) * Math.PI) + .05 * Math.sin(S * 4 - t * .9 + k.f) + enrola(S, .35 + .25 * Math.sin(t * .5 + k.g), LR * .7);
        const cr = k.d * passo(0, .8, S) + k.am * Math.sin(S * k.fr + k.f - this.passeio * .9 + Math.sin(t * .35 + k.g) * .5) * passo(.1, 1.1, S) + k.l * enrola(S, k.cu * (.75 + .25 * Math.sin(t * .45 + k.f)), k.ini);
        sub = mix(sub, cs, c.chao); ru = mix(ru, cr, c.chao);
      }
      if (c.casa > .01) { const g = passo(0, 1, c.casa); sub = mix(sub, -1.35 + 3.3 * S + .30 * Math.sin(t * .7 + k.f + S), g); ru = mix(ru, k.d * .6 + k.l * .30 * S + .15 * Math.sin(t * .5 + k.g), g); } // na toca: braços enrolados em volta
      const hh = h0 + ru, cp = Math.cos(sub); x += Math.sin(hh) * cp * dS; y += Math.sin(sub) * dS; z += Math.cos(hh) * cp * dS;
    }
  }
  // começa a captura; alvo() devolve a posição do peixe no mundo enquanto ele não foi laçado
  capturar(c, alvo, { raioPeixe = .13, dura = 1.25 } = {}) {
    const a = _d.copy(alvo).sub(c.p).applyQuaternion(_q.copy(c.q).invert()), an = Math.atan2(a.x, a.z); let I = 0, b = 9;
    for (let i = 0; i < 8; i++) { if (this.corte[i] < LR * .9) continue; const d = Math.abs(((i + .5) * Math.PI / 4 - an + Math.PI * 5) % (Math.PI * 2) - Math.PI); if (d < b) { b = d; I = i; } }
    if (b === 9) return null; return this.cap = { i: I, t: 0, dura, alvo: new Vector3().copy(alvo), rp: raioPeixe / c.s, centro: new Vector3().copy(alvo), preso: 0, vol: 0, peso: 0, fim: false };
  }
  #laco(c, L) { // curva elegante até o alvo, laço em volta do peixe e volta dobrada até a boca
    const q = this.cap, u = q.t / q.dura, f = (a, b) => passo(a, b, u), ext = f(.03, .40) ** .85, enl = f(.36, .52), vol = f(.54, .90); q.preso = f(.38, .46); q.vol = vol; q.peso = f(0, .10) * (1 - f(.93, 1));
    const h = _h.set(DIR[q.i][0], 0, DIR[q.i][1]), alvo = _a.copy(q.alvo).sub(c.p).applyQuaternion(_q.copy(c.q).invert()).divideScalar(c.s), P0 = _p0.copy(h).multiplyScalar(R0), arco = .42;
    if (vol > 0) { _b.copy(h).multiplyScalar(.44); _b.y = -.15; alvo.lerp(_b, vol); alvo.y += Math.sin(vol * Math.PI) * .22; }
    const mede = () => { const d = P0.distanceTo(alvo); _p1.copy(P0).addScaledVector(h, .30 + d * .28 + vol * .45); _p1.y += -.05 + vol * .5; _p2.copy(alvo).addScaledVector(h, -d * .18 + vol * .45); _p2.x += h.z * .12 * d; _p2.z -= h.x * .12 * d; _p2.y += arco * (1 - vol * .8) * d * .75 + vol * .55; };
    const bz = (t, o) => { const m = 1 - t, a = m * m * m, b = 3 * m * m * t, e = 3 * m * t * t, g = t * t * t; return o.set(a * P0.x + b * _p1.x + e * _p2.x + g * alvo.x, a * P0.y + b * _p1.y + e * _p2.y + g * alvo.y, a * P0.z + b * _p1.z + e * _p2.z + g * alvo.z); };
    const X = 40, ac = q.ac ||= new Float32Array(X + 1); let Lc = 0, T, up, ex, re;
    for (let volta = 0; volta < 2; volta++) { // na 2ª volta corrige para o centro do laço cair no peixe
      mede(); Lc = 0; bz(0, _u); for (let i = 1; i <= X; i++) { bz(i / X, _w); Lc += _w.distanceTo(_u); ac[i] = Lc; _u.copy(_w); }
      re = Math.max(LR, Lc + .8); const cor = Math.max(.12, Lc * ext); q.cor = cor; const tt = this.#inv(ac, cor); bz(Math.min(1, tt + .004), _w); bz(Math.max(0, tt - .004), _u); T = _T.copy(_w).sub(_u).normalize(); bz(tt, _base); ex = _ex.crossVectors(T, EY); if (ex.lengthSq() < 1e-3) ex.set(h.z, 0, -h.x); ex.normalize(); up = _up.crossVectors(ex, T);
      const rr = q.rp + raio(LR * cor / re); _cc.copy(T).multiplyScalar(.12).addScaledVector(up, -rr).addScaledVector(ex, .10); if (!volta) alvo.sub(_v.copy(_cc).multiplyScalar(1 - vol)); }
    const cor = q.cor, resto = re - cor, Q = 60, ds = resto / Q; let a = 0, k = 0; const est = re / LR, dS = LR / (N - 1) * est; _u.copy(_base); let s = cor;
    for (let j = 0; j < N; j++) {
      const S = j * dS; if (S <= cor) { bz(this.#inv(ac, S), L[j]); continue; }
      while (s < S - 1e-6 && k < Q + 2) { const fal = re - s, liv = 1.25 / (fal + .10) * (1 - ext * .55), rr = raio(LR * s / re) + q.rp, kap = mix(liv, s - cor < .10 ? .6 : 1 / rr, enl), st = Math.min(ds, S - s); a += kap * st; _u.addScaledVector(T, Math.cos(a) * st).addScaledVector(up, -Math.sin(a) * st).addScaledVector(ex, enl * st * .32); s += st; if (st === ds) k++; }
      L[j].copy(_u);
    }
    q.centro.copy(_base).add(_cc).multiplyScalar(c.s).applyQuaternion(c.q).add(c.p);
  }
  #inv(ac, s) { const X = ac.length - 1; let i = 1; while (i < X && ac[i] < s) i++; const a = ac[i - 1], b = ac[i]; return Math.min(1, (i - 1 + (s - a) / Math.max(1e-6, b - a)) / X); }
  atualizar(c, dt, mundo) {
    dt = Math.min(dt, .05); this.passeio += Math.hypot(c.v.x, c.v.z) * dt / Math.max(.4, c.s) * 1.6 + dt * .12; let q = this.cap; if (q) { q.t += dt; if (q.t >= q.dura) { q.fim = true; this.cap = q = null; } }
    _mov.copy(c.p).sub(this.pAnt); if (_mov.length() > 4) { this.novo = true; } this.pAnt.copy(c.p); const seg = LR / (N - 1) * c.s, L = this.loc;
    for (let i = 0; i < 8; i++) {
      const n = this.n[i]; this.#pose(i, c, L); for (let j = 0; j < N; j++) L[j].multiplyScalar(c.s).applyQuaternion(c.q).add(c.p);
      if (this.novo) { for (let j = 0; j < N; j++) n[j].copy(L[j]); }
      else {
        const rijo = c.turbo >= 0 ? 3.4 : c.esp > .1 ? 2.5 : 1;
        for (let j = 0; j < N; j++) { const u = j / (N - 1); n[j].addScaledVector(_mov, 1 - .55 * Math.sqrt(u)); n[j].lerp(L[j], j < 2 ? 1 : 1 - Math.exp(-dt * mix(34, 5.5, Math.pow(u, .6)) * rijo)); }
        for (let j = N - 2; j > 1; j--) n[j].lerp(_v.copy(n[j - 1]).add(n[j + 1]).multiplyScalar(.5), .22);
        for (let v = 0; v < 2; v++) for (let j = 1; j < N; j++) { _v.copy(n[j]).sub(n[j - 1]); const l = _v.length() || 1; n[j].copy(n[j - 1]).addScaledVector(_v, seg / l); if (!v && j > 2 && c.esp < .05 && mundo) mundo.colide(n[j], raio(j / (N - 1) * LR) * c.s * 1.05, null, true); }
      }
      if (q && q.i === i) { this.#laco(c, L); for (let j = 0; j < N; j++) { L[j].multiplyScalar(c.s).applyQuaternion(c.q).add(c.p); n[j].lerp(L[j], q.peso); } }
      this.#quadro(i, c);
    }
    this.novo = false;
  }
  // passa os nós para o desenho: posições suaves e eixos sem torção
  #quadro(i, c) {
    const n = this.n[i], D = this.dados, inv = _q.copy(c.q).invert(), pt = (k, o) => o.copy(n[k]).sub(c.p).applyQuaternion(inv).divideScalar(c.s); const l = this.loc; for (let j = 0; j < N; j++) pt(j, l[j]);
    const el = (t, o) => { const x = Math.min(N - 1.0001, t * (N - 1)), k = Math.floor(x), u = x - k, a = l[Math.max(0, k - 1)], b = l[k], e = l[k + 1], g = l[Math.min(N - 1, k + 2)], u2 = u * u, u3 = u2 * u; for (const w of ['x', 'y', 'z']) o[w] = .5 * (2 * b[w] + (e[w] - a[w]) * u + (2 * a[w] - 5 * b[w] + 4 * e[w] - g[w]) * u2 + (3 * b[w] - a[w] - 3 * e[w] + g[w]) * u3); return o; };
    const P = this.pp ||= Array.from({ length: M }, () => new Vector3()); for (let k = 0; k < M; k++) el(k / (M - 1), P[k]);
    _N.set(DIR[i][1], 0, -DIR[i][0]);
    for (let k = 0; k < M; k++) { _T.copy(P[Math.min(M - 1, k + 1)]).sub(P[Math.max(0, k - 1)]).normalize(); _N.addScaledVector(_T, -_N.dot(_T)); if (_N.lengthSq() < 1e-6) _N.set(_T.y, _T.z, _T.x).addScaledVector(_T, -(_T.x * _T.y + _T.y * _T.z + _T.z * _T.x)); _N.normalize(); _u.crossVectors(_T, _N); let o = (i * 3 * M + k) * 4; D[o] = P[k].x; D[o + 1] = P[k].y; D[o + 2] = P[k].z; o += M * 4; D[o] = _N.x; D[o + 1] = _N.y; D[o + 2] = _N.z; o += M * 4; D[o] = _u.x; D[o + 1] = _u.y; D[o + 2] = _u.z; }
  }
}
const [_h, _a, _b, _p0, _p1, _p2, _u, _w, _v, _T, _up, _ex, _cc, _base, _N, _mov] = Array.from({ length: 16 }, () => new Vector3());
