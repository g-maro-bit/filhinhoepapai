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
  return { p: new Vector3(x, y, z), v: new Vector3(), q: new Quaternion(), rumo: 0, giro: 0, fase: .4, nado: 0, chao: 0, turbo: -1, dirTurbo: new Vector3(0, 0, 1), s: .6, camo: 0, esp: 0, casa: 0, n: new Vector3(0, 1, 0), d: 9, assenta: 0, fecha: 0, aperto: 0, anel: 0, mole: new Vector3(), movel: 99, ponta: null, vPonta: new Vector3(), viz: null, sopro: 0, gola: 0, abre: .6, ar: false, tempo: 0, agua: new Vector3() };
}
const _d = new Vector3(), _e = new Euler(), _q = new Quaternion(), _q2 = new Quaternion(), EY = new Vector3(0, 1, 0), _z = new Vector3(0, 0, 1);
// quer: Vector3 com a direção desejada (tamanho 0..1) já no mundo
// porta, escotilha ou rombo do navio bem à frente: nada por ali em vez de subir na parede
function passagem(c, quer, mundo) { const n = mundo.nav, p = c.p, s = c.s, l = quer.length() || 1; if (n.dist(p.x, p.y, p.z) > 1.6 * s) return false; for (const k of [.5, 1, 1.5, 2]) { const t = k * s / l; if (n.dist(p.x + quer.x * t, p.y + quer.y * t, p.z + quer.z * t) < .40 * s) return false; } return true; }
// arremesso: saiu do convés pelo ar (pulo ou paulada). Só a gravidade manda, até cair na água (ou de volta no navio, se foi pulo)
export const G_VOO = 12;
export function voar(c, v, longo = false) { c.voo = .001; c.vooLongo = longo; c.v.copy(v); c.turbo = -1; c.bordo = c.ar = false; }
function passoVoo(c, dt, mundo) {
  c.voo += dt; c.tempo += dt; c.v.y -= G_VOO * dt; c.p.addScaledVector(c.v, dt); c.viz = mundo.vizinhos(c.p.x, c.p.z); c.chao *= Math.exp(-dt * 9); c.nado *= Math.exp(-dt * 9); c.assenta = 0; c.d = 9; c.movel = mundo.moveis.length ? mundo.movel(c.p.x, c.p.y, c.p.z) : 99; c.n.lerp(EY, Math.min(1, dt * 6)).normalize();
  _q.setFromEuler(_e.set(.9 * Math.sin(Math.min(3, c.voo * 2.2)), c.rumo, 0, 'YXZ')); c.q.slerp(_q, 1 - Math.exp(-dt * 7)); c.sopro += (.08 - c.sopro) * Math.min(1, dt * 8); c.abre = 1.1; passoMole(c, dt);
  const h = mundo.alt(c.p.x, c.p.z); if (c.p.y < h + .3 * c.s) { c.p.y = h + .3 * c.s; c.voo = 0; } else if (c.p.y < -.35) { c.voo = 0; c.mergulhou = true; c.v.multiplyScalar(.5); } else if (!c.vooLongo && c.v.y < 0 && c.movel < .4 * c.s) { c.voo = 0; c.v.set(0, 0, 0); }
}
export function passoCorpo(c, quer, dt, mundo) {
  if (c.voo) return passoVoo(c, dt, mundo);
  c.tempo += dt; const mag = Math.min(1, quer.length()), vmax = 4.0 + 1.6 * c.s, viz = c.viz = mundo.vizinhos(c.p.x, c.p.z), alto = c.d = mundo.campo(viz, c.p.x, c.p.y, c.p.z), noBarco = mundo.barco ? mundo.barco.dist(c.p.x, c.p.y, c.p.z) : 99, pir = Math.min(noBarco, mundo.pirata ? mundo.pirata.dist(c.p.x, c.p.y, c.p.z) : 99), bordo = c.p.y > -.18 && pir < (c.bordo ? 1.3 : .9) * c.s, ar = bordo || c.p.y > -.18 && mundo.alt(c.p.x, c.p.z) > -.5;
  if (c.bordo && !bordo && c.p.y > .3) { voar(c, _d.copy(c.v)); return passoVoo(c, dt, mundo); } c.ar = ar; c.bordo = bordo; c.noBarco = bordo && noBarco <= pir; // a bordo do navio pirata: fora d'água, mas as ventosas seguram até na parede
  if (c.turbo >= 0) { // turbo: abre, contrai tudo de uma vez e dispara
    const a = c.turbo; c.turbo += dt; if (a < TURBO.prepara) c.v.addScaledVector(c.dirTurbo, -3 * dt); else if (a < TURBO.prepara + TURBO.fecha) c.v.addScaledVector(c.dirTurbo, (10.5 + 5 * c.s) / TURBO.fecha * dt);
    if (mag > .1 && a > .4) { const l = c.v.length(); _d.copy(quer).normalize(); c.v.addScaledVector(_d, 5 * dt).setLength(l); }
    if (c.turbo > TURBO.dura) { c.turbo = -1; c.fase = .85; }
  }
  const tb = c.turbo >= TURBO.prepara;
  // no chão: anda com os braços; longe dele: nada em pulsos
  const perto = alto < (c.chao > .4 ? .95 * c.s + .3 : .55 * c.s + .12), querNadar = !bordo && (quer.y > .25 || (mag > .1 && !perto) || c.turbo >= 0 || (mag > .1 && passagem(c, quer, mundo)));
  c.chao += ((perto && !querNadar ? 1 : 0) - c.chao) * (1 - Math.exp(-dt * 5)); if (alto < 3 * c.s) mundo.normal(viz, c.p.x, c.p.y, c.p.z, .16 + .2 * c.s, _n); else _n.set(0, 1, 0); if (_n.y < -.2) _n.setY(-.2).normalize(); c.n.lerp(_n, 1 - Math.exp(-dt * 6.5)).normalize();
  c.assenta += ((c.chao > .5 && (mag < .1 || c.camo > .5) ? (mag < .1 ? 1 : .5) : 0) - c.assenta) * (1 - Math.exp(-dt * 1.6)); if (ar) c.chao += (1 - c.chao) * Math.min(1, dt * 8);
  const nd = querNadar && !ar ? (c.turbo >= 0 ? 1 : passo(.05, .5, mag)) : 0; if (nd > .4 && c.nado < .15 && c.turbo < 0) c.fase = .44; c.nado += (nd - c.nado) * (1 - Math.exp(-dt * (nd > c.nado ? 7 : 1.8)));
  c.calmo = (c.calmo || 0) + ((c.pega ? 1 : 0) - (c.calmo || 0)) * (1 - Math.exp(-dt * (c.pega ? 9 : 2.5))); if (c.pega) { const d = .93 - (c.fase % 1); if (d > 0) c.fase += Math.min(d, dt * 2.2); } else c.fase += dt * mix(.32, .58 + .24 * mag, c.nado);
  const freio = tb ? 1.0 : mix(1.5, 3.2, c.chao), f = c.camo > .5 ? .5 : 1;
  // o arrasto é em relação à água: quem nada solto vai junto com a corrente; no chão as ventosas seguram. Leva só uma parte, para não roubar o controle: menos ainda quando o jogador está mandando
  const leva = (ar ? 0 : mag > .05 ? .20 : .32) * (1 - c.chao) * (1 - Math.exp(-freio * dt)); c.v.multiplyScalar(Math.exp(-freio * dt)).addScaledVector(c.agua, leva);
  _qs.setFromUnitVectors(EY, c.n); _dir.copy(quer); if (c.chao > .3 && mag > .02) { _dir.y = 0; _dir.setLength(mag).applyQuaternion(_qs); } // no chão e na pedra, "para a frente" acompanha a superfície
  if (mag > .02 && c.turbo < 0) c.v.addScaledVector(_dir, vmax * freio * mix(Math.max(empurrao(c.fase), 1.25 * (1 - passo(-.1, .75, _dir.dot(c.v) / Math.max(.3, c.v.length()) / mag))), bordo ? .52 : c.ar ? .33 : .60, c.chao) * f * dt);
  if (c.nado > .3 && mag > .1 && c.turbo < 0 && !ar && Math.abs(quer.y) > .15 && c.v.y * quer.y < .4) c.v.y += (quer.y * vmax * .7 - c.v.y) * (1 - Math.exp(-dt * 3.5)); // mudou entre subir e descer: obedece logo
  c.movel = mundo.moveis.length ? mundo.movel(c.p.x, c.p.y, c.p.z) : 99; const nela = c.movel < 2.6 * c.s; // pertinho da baleia
  if (mag < .05 && c.turbo < 0 && nela) c.v.addScaledVector(_n, c.movel > .36 * c.s ? -2.6 * dt : 0); else if (mag < .05 && c.turbo < 0) c.v.y -= (alto < 2.4 * c.s && alto > .36 * c.s ? .55 : 0) * dt; // desce e pousa de leve
  if (ar && !bordo) c.v.y -= 9 * dt;
  { const l = c.v.length() * dt, n = l > .14 && mundo.nav.dist(c.p.x, c.p.y, c.p.z) < 2.4 ? Math.ceil(l / .14) : 1; for (let i = 0; i < n; i++) { c.p.addScaledVector(c.v, dt / n); if (n > 1) mundo.nav.colide(c.p, .30 * c.s, c.v); } }
  // limites: chão, pedras, superfície e borda do mapa
  if (c.chao > .2 && c.turbo < 0) { const alvo = (mix(.42, .27, c.assenta) - .10 * c.camo * c.assenta + .12 * c.fecha) * c.s, k = c.chao * Math.min(1, dt * 8); c.p.addScaledVector(c.n, lim(alvo - mundo.campo(viz, c.p.x, c.p.y, c.p.z), -.5, .5) * k); const vn = c.v.dot(c.n); c.v.addScaledVector(c.n, -vn * k); }
  mundo.colide(c.p, mix(.42, .20, c.chao) * c.s, c.v);
  const h = mundo.alt(c.p.x, c.p.z), min = h + mix(.34, .20, c.chao) * c.s; if (c.p.y < min) { c.p.y += (min - c.p.y) * Math.min(1, dt * 14); if (c.v.y < 0) c.v.y = 0; }
  const teto = Math.max(-.14 * c.s, h + .34 * c.s); if (c.p.y > teto && !bordo && c.movel > .9 * c.s) { c.p.y = Math.max(teto, c.p.y - (c.p.y > teto + .5 ? 7 * dt : 1)); /* saiu do dorso da baleia fora da água: cai no mar */ if (c.v.y > 0) c.v.y = 0; }
  const R = Math.hypot(c.p.x, c.p.z), B = 285; if (R > B && noBarco > 60) { const k = Math.min(R - B, 5) * 1.2 * dt; /* perto do nosso navio, ou agarrado nele, a borda não puxa */ c.v.x -= c.p.x / R * k * 4; c.v.z -= c.p.z / R * k * 4; }
  // orientação: a cabeça vai na frente quando nada; em pé quando para ou anda
  const vh = Math.hypot(c.v.x, c.v.z), ref = c.turbo >= 0 ? c.dirTurbo : mag > .1 ? quer : null; let al = c.rumo;
  if (ref && Math.hypot(ref.x, ref.z) > .08) al = Math.atan2(ref.x, ref.z); let da = al - c.rumo; da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2; const g = da * (1 - Math.exp(-dt * (c.turbo >= 0 ? 9 : 3.6))); c.rumo += g; c.giro += (g / Math.max(dt, .001) - c.giro) * (1 - Math.exp(-dt * 4));
  const el = Math.atan2(c.v.y, vh + .6), pit = c.nado * lim(1.26 - el * .95, 0, 2.2) + (c.chao > .5 ? .12 * Math.min(1, vh) : 0);
  _q.setFromEuler(_e.set(pit, c.rumo, 0, 'YXZ')); _q2.setFromAxisAngle(_z, -lim(c.giro * .28, -.6, .6) * c.nado); _d.set(Math.sin(c.rumo), 0, Math.cos(c.rumo)); _q2.setFromAxisAngle(_d, -lim(c.giro * .28, -.6, .6) * c.nado); _q.premultiply(_q2);
  if (c.chao > .01) { _qg.setFromAxisAngle(EY, c.rumo).premultiply(_qs); _q.slerp(_qg, c.chao); } // deita o corpo na inclinação do lugar
  c.q.slerp(_q, 1 - Math.exp(-dt * (c.turbo >= 0 ? 11 : 4.5)));
  // fôlego do manto
  const ab = abreAgora(c, 0), alvo = c.turbo >= 0 ? (c.turbo < TURBO.prepara ? .17 : -.12) : mix(.030 * Math.sin(c.tempo * 1.7), .10 * ab - .045, c.nado); c.sopro += (alvo - c.sopro) * (1 - Math.exp(-dt * (c.turbo >= 0 ? 22 : 9))); c.abre = ab; passoMole(c, dt);
}
// a cabeça é um saco mole: a ponta fica para trás quando ele arranca, balança quando ele para e tomba para o lado de baixo no morro
export function passoMole(c, dt) {
  const H = .9 * c.s; _m.set(0, 1 - .10 * c.assenta - .30 * c.camo * c.chao, -.30 * c.chao - .12 * c.assenta - .50 * c.camo * c.chao).multiplyScalar(H).applyQuaternion(c.q).add(c.p); if (!c.ponta || c.ponta.distanceTo(_m) > 3 * c.s) { c.ponta = _m.clone(); c.vPonta.copy(c.v); }
  dt = Math.min(dt, .05); for (let i = 0; i < 2; i++) { const h = dt / 2; _a2.copy(_m).sub(c.ponta).multiplyScalar(46); _a2.addScaledVector(_d.copy(c.v).sub(c.vPonta), 5.2).addScaledVector(c.v, -1.1 * c.s).addScaledVector(c.agua, (1.1 + 2.2 * c.chao) * c.s); _a2.y -= (c.ar ? 15 : 10 * c.chao * (.6 + .4 * c.assenta) + 1) * c.s; c.vPonta.addScaledVector(_a2, h); c.ponta.addScaledVector(c.vPonta, h); }
  _a2.copy(c.ponta).sub(c.p).applyQuaternion(_qg.copy(c.q).invert()).divideScalar(H); let x = _a2.x * 1.25, z = _a2.z * 1.25; const l = Math.hypot(x, z), m = 1.0 * Math.tanh(l / 1.0) / Math.max(l, 1e-4); c.mole.set(x * m, lim(_a2.y - 1 + .35 * l * l, -.2, .2), z * m);
}
export function abreAgora(c, atraso) {
  if (c.turbo >= 0) { const a = c.turbo - atraso * .045; return a < TURBO.prepara ? mix(.55, 1.35, passo(0, TURBO.prepara, a)) : 1.35 * (1 - passo(TURBO.prepara, TURBO.prepara + TURBO.fecha, a)); }
  return mix(mix(.40 + .12 * Math.sin(c.tempo * .8 - atraso * 1.6), abertura(c.fase - atraso * .30), c.nado), .16, c.calmo || 0);
}

// quanto a base dos braços está espremida: 0 = aberta em roda, 1 = juntinha e apontando para baixo. Aperta um pouco antes dos braços: a onda desce da cabeça para as pontas
export function gola(c) {
  const livre = (1 - passo(.05, .8, c.chao)) * (1 - passo(.02, .4, c.casa)) * (1 - passo(.02, .3, c.esp)) * (c.abraco ? 1 - c.abraco.forca : 1);
  return livre * (c.turbo >= 0 ? mix(1.15, .12, Math.min(1, abreAgora(c, -.6))) : mix(1.02, .10, passo(.10, 1, abreAgora(c, -.25))));
}

export class Bracos {
  constructor(sem = 1) {
    const r = rng(sem); this.k = Array.from({ length: 8 }, () => ({ f: r() * 6.28, g: r() * 6.28, d: (r() - .5) * .45, fr: 1.6 + r() * .8, am: .35 + r() * .35, l: r() < .5 ? -1 : 1, cu: 1.3 + r() * 1.6, ini: LR * (.40 + r() * .18), w: .8 + r() * .5, at: r() * .45 }));
    this.n = Array.from({ length: 8 }, () => Array.from({ length: N }, () => new Vector3())); this.novo = true; this.corte = new Float32Array(8).fill(9);
    this.dados = new Float32Array(M * 24 * 4); this.cap = null; this.mastiga = 0; this.quem = -1; this.gruda = new Float32Array(8); this.nLivre = new Vector3(); this.nn = Array.from({ length: 8 }, () => Array.from({ length: N }, () => new Vector3(0, 1, 0))); this.sp = new Vector3(); this.sn = new Vector3(); this.st = new Vector3(); this.pAnt = new Vector3(); this.passeio = 0; this.loc = Array.from({ length: N }, () => new Vector3());
  }
  // a baleia andou: os braços vão junto
  leva(f, k) { if (this.novo) return; for (const n of this.n) for (const p of n) p.lerp(f(_v.copy(p)), k); }
  // pose desejada do braço i, em espaço do corpo
  #pose(i, c, L) {
    const k = this.k[i], t = c.tempo, h0 = Math.atan2(DIR[i][0], DIR[i][1]), dS = LR / (N - 1), n = c.nado, tb = c.turbo >= TURBO.prepara ? 1 : 0, calma = 1 - .8 * tb, fe = 1 - c.esp; const ap = c.gola, ro = R0 * mix(.55, 1, fe) * (1 - .40 * ap); let x = DIR[i][0] * ro, y = 0, z = DIR[i][1] * ro;
    const am = mix(.34, .13, n) * calma * fe, pas = Math.sin(this.passeio * 2.1 + i * 2.4);
    for (let j = 0; j < N; j++) {
      const S = j * dS; L[j].set(x, y, z);
      const ab = c.esp > .3 ? .02 : abreAgora(c, S), solta = passo(.25, 1.3, S);
      // nadando ou parado na água: onda que corre da raiz para a ponta
      let sub = -(Math.PI / 2 - mix(mix(-.02, .08, n * Math.min(1, ap)), .64, ab)) * mix(passo(-.08, .62, S), passo(-.42, .34, S), Math.min(1, ap)) + am * Math.sin(S * 2.2 - t * 1.9 * k.w + k.f) * solta + enrola(S, k.cu * (ab * .9 + .22) * calma * fe, k.ini);
      let ru = k.d * passo(.3, 1.3, S) * mix(1, .3, n) * fe + am * .9 * Math.sin(S * 1.7 - t * 1.25 * k.w + k.g) * solta;
      if (c.chao > .01) { // no fundo: braços espalhados, passadas alternadas, pontas explorando
        const cs = -.62 * Math.exp(-(((S - .28) / .24) ** 2)) + .16 * Math.max(0, pas) * Math.sin(Math.min(1, S / 1.6) * Math.PI) + .05 * Math.sin(S * 4 - t * .9 + k.f) + enrola(S, .35 + .25 * Math.sin(t * .5 + k.g), LR * .7);
        const cr = k.d * passo(0, .8, S) + k.am * Math.sin(S * k.fr + k.f - this.passeio * .9 + Math.sin(t * .35 + k.g) * .5) * passo(.1, 1.1, S) + k.l * enrola(S, k.cu * (.75 + .25 * Math.sin(t * .45 + k.f)), k.ini);
        sub = mix(sub, cs, c.chao); ru = mix(ru, cr, c.chao);
      }
      if (c.fecha > .01 && i === this.quem) { const g = c.fecha; sub = mix(sub, -.35 - 2.35 * passo(0, 1.35, S) - .7 * passo(1.2, 2.9, S) + .16 * Math.sin(t * 9 - S * 3 + k.f) * passo(.4, 1.5, S), g); ru = mix(ru, k.d * .4 + .25 * k.l * passo(1, 3, S), g); } // só o braço que pegou o peixe fica dobrado na boca; os outros seguem soltos
      if (c.casa > .01) { const g = passo(k.at, k.at + .55, c.casa); sub = mix(sub, (i === 0 || i === 7 ? -.9 - 2.7 * S : -1.45 + 3.0 * S) + .30 * Math.sin(t * .7 + k.f + S), g); ru = mix(ru, (i === 0 ? .55 : i === 7 ? -.55 : 0) * passo(0, .5, S) + k.d * .6 + k.l * .30 * S + .15 * Math.sin(t * .5 + k.g), g); } // na toca: braços enrolados em volta
      const hh = h0 + ru, cp = Math.cos(sub); x += Math.sin(hh) * cp * dS; y += Math.sin(sub) * dS; z += Math.cos(hh) * cp * dS;
    }
  }
  // no chão: cada braço caminha pela superfície a partir do corpo; se encontra uma pedra, sobe por ela
  #solo(i, c, L, mundo) {
    const k = this.k[i], t = c.tempo, dS = LR / (N - 1), ds = dS * c.s, p = this.sp.copy(L[0]), n = mundo.normal(c.viz, p.x, p.y, p.z, .15, this.sn), d = this.st.set(DIR[i][0], 0, DIR[i][1]).applyQuaternion(c.q), W = c.chao * (i === this.quem ? 1 - .85 * c.fecha : 1) * (1 - passo(k.at, k.at + .55, c.casa)), d0 = Math.max(0, mundo.campo(c.viz, p.x, p.y, p.z)), pas = Math.max(0, Math.sin(this.passeio * 2.1 + i * 2.4)), anda = passo(.1, .8, c.v.length());
    const cr = (S) => k.d * passo(0, .8, S) + k.am * Math.sin(S * k.fr + k.f - this.passeio * .9 + Math.sin(t * .35 + k.g) * .5) * passo(.1, 1.1, S) + k.l * enrola(S, k.cu * (.85 + .35 * c.assenta + .25 * Math.sin(t * .45 + k.f)), k.ini); let a = cr(0); this.gruda[i] = W; const x = d.dot(n); d.addScaledVector(n, -x); if (d.lengthSq() < .05) d.set(DIR[i][1], 0, -DIR[i][0]).applyQuaternion(c.q).addScaledVector(n, -d.dot(n)); d.normalize();
    for (let j = 1; j < N; j++) {
      const S = j * dS, b = cr(S); d.applyAxisAngle(n, b - a); a = b; p.addScaledVector(d, ds);
      if (j % 2) { mundo.normal(c.viz, p.x, p.y, p.z, .10 + .06 * c.s, _n); d.applyQuaternion(_qs.setFromUnitVectors(n, _n)); d.addScaledVector(_n, -d.dot(_n)).normalize(); n.copy(_n); }
      const h = raio(S) * .95 * c.s + d0 * (1 - passo(0, .62, S)) + (.05 * Math.exp(-(((S - .5) / .3) ** 2)) + .20 * pas * anda * Math.sin(Math.min(1, S / 2.1) * Math.PI) + .035 * passo(1.4, 2.8, S) * (1 + Math.sin(S * 5 - t * 1.3 + k.f))) * c.s; p.addScaledVector(n, lim(h - mundo.campo(c.viz, p.x, p.y, p.z), -ds * 1.1, ds * 1.1)); L[j].lerp(p, W); this.nn[i][j].copy(n);
    }
  }
  // começa a captura; alvo() devolve a posição do peixe no mundo enquanto ele não foi laçado
  capturar(c, alvo, { raioPeixe = .13, dura = 1.4 } = {}) {
    const a = _d.copy(alvo).sub(c.p).applyQuaternion(_q.copy(c.q).invert()), an = Math.atan2(a.x, a.z); let I = 0, b = 9;
    for (let i = 0; i < 8; i++) { if (this.corte[i] < LR * .9) continue; const d = Math.abs(((i + .5) * Math.PI / 4 - an + Math.PI * 5) % (Math.PI * 2) - Math.PI); if (d < b) { b = d; I = i; } }
    if (b === 9) return null; this.quem = I; return this.cap = { i: I, t: 0, dura, alvo: new Vector3().copy(alvo), rp: raioPeixe / c.s, centro: new Vector3().copy(alvo), preso: 0, vol: 0, peso: 0, fim: false };
  }
  #laco(c, L) { // curva elegante até o alvo, laço em volta do peixe e volta dobrada até a boca
    const q = this.cap, u = q.t / q.dura, f = (a, b) => passo(a, b, u), ext = f(0, .20) ** .7, enl = f(.18, .31), vol = f(.36, .86); q.preso = f(.26, .32); q.vol = vol; q.peso = f(0, .07) * (1 - f(.90, 1));
    const h = _h.set(DIR[q.i][0], 0, DIR[q.i][1]), alvo = _a.copy(q.alvo).sub(c.p).applyQuaternion(_q.copy(c.q).invert()).divideScalar(c.s), P0 = _p0.copy(h).multiplyScalar(R0 * (1 - .40 * c.gola)), arco = .42;
    if (vol > 0) { // traz o peixe por fora, ao lado da cabeça, bem à vista, e só então desce para a boca
      const lx = Math.sign(h.x) || 1, m = 1 - vol; _b.set(lx * 1.45, 1.05, .1 + h.z * .2).multiplyScalar(2 * m * vol); alvo.multiplyScalar(m * m).add(_b); _b.set(h.x * .30, -.22, h.z * .30); alvo.addScaledVector(_b, vol * vol); }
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
  // enrola os braços em volta do corpo do bicho: metade para cada lado, em espiral
  #abraca(i, c, L) {
    const A = c.abraco, f = DIR[i][1], lado = DIR[i][0] > 0 ? 1 : -1, seg = LR / (N - 1) * c.s, k = A.forca; let th = lado * .10, ax = A.ax + f * .16 * c.s; this.gruda[i] = k;
    for (let j = 0; j < N; j++) {
      const u = j / (N - 1), [a, b, w] = A.corte(ax), cs = Math.cos(th), sn = Math.sin(th), h = cs > 0 ? a : b, e = raio(u * LR) * c.s * .8, onda = .05 * c.s * Math.sin(c.tempo * 5 - j * .5 + i) * u;
      _w.copy(A.U).multiplyScalar(cs / Math.max(.05, h)).addScaledVector(A.W, sn / Math.max(.05, w)).normalize(); _v.copy(A.p).addScaledVector(A.D, ax).addScaledVector(A.U, cs * h).addScaledVector(A.W, sn * w).addScaledVector(_w, e + Math.max(0, onda)); if (j < 4) _v.lerp(L[j], 1 - j / 4); L[j].lerp(_v, k); this.nn[i][j].copy(_w);
      const giro = passo(.02, .22, u), r = Math.max(.12, Math.hypot(cs * w, sn * h) + e); th += lado * seg * .86 * giro / r; ax += f * seg * (.50 + .55 * (1 - giro) + .1 * Math.sin(i * 2.1));
    }
  }
  #inv(ac, s) { const X = ac.length - 1; let i = 1; while (i < X && ac[i] < s) i++; const a = ac[i - 1], b = ac[i]; return Math.min(1, (i - 1 + (s - a) / Math.max(1e-6, b - a)) / X); }
  atualizar(c, dt, mundo) {
    dt = Math.min(dt, .05); c.gola += (gola(c) - c.gola) * (1 - Math.exp(-dt * (c.turbo >= 0 ? 26 : 12))); this.passeio += Math.hypot(c.v.x, c.v.z) * dt / Math.max(.4, c.s) * 1.6 + dt * .12; let q = this.cap; if (q) { q.t += dt; if (q.t >= q.dura) { q.fim = true; this.cap = q = null; this.mastiga = .3; } }
    this.mastiga = Math.max(0, this.mastiga - dt); const fa = c.casa > .1 || c.turbo >= 0 ? 0 : q ? passo(.35, .8, q.vol) : this.mastiga > 0 ? 1 : 0; c.fecha += (fa - c.fecha) * (1 - Math.exp(-dt * (fa > c.fecha ? 8 : 3)));
    _mov.copy(c.p).sub(this.pAnt); if (_mov.length() > 4) { this.novo = true; } this.pAnt.copy(c.p); const seg = LR / (N - 1) * c.s, L = this.loc;
    for (let i = 0; i < 8; i++) {
      const n = this.n[i]; this.#pose(i, c, L); for (let j = 0; j < N; j++) L[j].multiplyScalar(c.s).applyQuaternion(c.q).add(c.p); this.gruda[i] = 0; if (c.abraco) this.#abraca(i, c, L); if (c.chao > .02 && mundo && c.viz) this.#solo(i, c, L, mundo);
      const preso = c.chao * (i === this.quem ? 1 - c.fecha : 1) * passo(.3, .9, c.v.length()) * (1 - passo(-.1, .4, Math.sin(this.passeio * 2.1 + i * 2.4))); // ventosas grudadas: o braço fica enquanto o corpo passa
      if (this.novo) { for (let j = 0; j < N; j++) n[j].copy(L[j]); }
      else {
        const leva = c.abraco || c.esp > .1 || c.ar ? 0 : dt * (1 + .8 * c.chao), rijo = c.abraco ? 6 : c.turbo >= 0 ? 3.4 : c.esp > .1 ? 2.5 : 1 + 1.3 * c.nado * c.gola; /* ao espremer, o músculo puxa os braços com força */
        for (let j = 0; j < N; j++) { const u = j / (N - 1); const g = preso * passo(.18, .5, u), a = .55 * Math.sqrt(u); n[j].addScaledVector(_mov, (1 - a) * (1 - g)); if (leva > 0) n[j].addScaledVector(c.agua, leva * a * (1 - .6 * this.gruda[i]) * (1 + .45 * Math.sin(c.tempo * 2.6 - u * 5 + this.k[i].f))); /* a água arrasta a ponta mais que a raiz, com um tremor que corre pelo braço */ n[j].lerp(L[j], j < 2 ? 1 : 1 - Math.exp(-dt * mix(34, 5.5, Math.pow(u, .6)) * rijo * (1 - .82 * g))); }
        for (let j = N - 2; j > 1; j--) n[j].lerp(_v.copy(n[j - 1]).add(n[j + 1]).multiplyScalar(.5), .22);
        for (let v = 0; v < 2; v++) for (let j = 1; j < N; j++) { _v.copy(n[j]).sub(n[j - 1]); const l = _v.length() || 1; n[j].copy(n[j - 1]).addScaledVector(_v, seg / l); if (!v && j > 2 && c.esp < .05 && !c.abraco && mundo) mundo.colide(n[j], raio(j / (N - 1) * LR) * c.s * 1.05, null, true); }
      }
      if (c.segura?.[i]) this.#segurar(n, c.segura[i], seg);
      if (q && q.i === i) { this.#laco(c, L); for (let j = 0; j < N; j++) { L[j].multiplyScalar(c.s).applyQuaternion(c.q).add(c.p); n[j].lerp(L[j], q.peso); } }
      this.#quadro(i, c);
    }
    this.novo = false;
  }
  // braço que segura alguma coisa (roda do leme): curva da raiz até o ponto, com o que sobra enrolado nele
  #segurar(n, alvo, seg) {
    const K = 17, quer = seg * (K - 1), d = n[0].distanceTo(alvo); let h = .3; for (let v = 0; v < 6; v++) { let l = 0; for (let j = 1; j <= K; j++) { const t = (j - 1) / (K - 1), m = 1 - t; _w.copy(n[0]).multiplyScalar(m * m).addScaledVector(_p1.copy(n[0]).add(alvo).multiplyScalar(.5).setY((n[0].y + alvo.y) / 2 + h), 2 * m * t).addScaledVector(alvo, t * t); if (j > 1) { l += _w.distanceTo(_u); n[j - 1].copy(_w); } _u.copy(_w); } h *= lim(quer / Math.max(.01, l), .6, 1.7); if (d > quer) h = .1; }
    for (let j = K; j < N; j++) { const a = (j - K + 1) * .75; n[j].set(alvo.x + Math.cos(a) * .2 - .2, alvo.y + Math.sin(a) * .2, alvo.z + (j - K) * .05); }
  }
  // passa os nós para o desenho: posições suaves e eixos sem torção
  #quadro(i, c) {
    const n = this.n[i], D = this.dados, inv = _q.copy(c.q).invert(), pt = (k, o) => o.copy(n[k]).sub(c.p).applyQuaternion(inv).divideScalar(c.s); const l = this.loc; for (let j = 0; j < N; j++) pt(j, l[j]);
    const el = (t, o) => { const x = Math.min(N - 1.0001, t * (N - 1)), k = Math.floor(x), u = x - k, a = l[Math.max(0, k - 1)], b = l[k], e = l[k + 1], g = l[Math.min(N - 1, k + 2)], u2 = u * u, u3 = u2 * u; for (const w of ['x', 'y', 'z']) o[w] = .5 * (2 * b[w] + (e[w] - a[w]) * u + (2 * a[w] - 5 * b[w] + 4 * e[w] - g[w]) * u2 + (3 * b[w] - a[w] - 3 * e[w] + g[w]) * u3); return o; };
    const P = this.pp ||= Array.from({ length: M }, () => new Vector3()); for (let k = 0; k < M; k++) el(k / (M - 1), P[k]);
    _N.set(DIR[i][1], 0, -DIR[i][0]); let th = 0;
    for (let k = 0; k < M; k++) { _T.copy(P[Math.min(M - 1, k + 1)]).sub(P[Math.max(0, k - 1)]).normalize(); _N.addScaledVector(_T, -_N.dot(_T)); if (_N.lengthSq() < 1e-6) _N.set(_T.y, _T.z, _T.x).addScaledVector(_T, -(_T.x * _T.y + _T.y * _T.z + _T.z * _T.x)); _N.normalize(); _u.crossVectors(_T, _N); const w = this.gruda[i] * passo(.05, .75, k / (M - 1) * LR); this.nLivre.copy(_N); if (w > .01) { // vira o lado das ventosas para a superfície
      const nn = this.nn[i][Math.min(N - 1, Math.round(k / (M - 1) * (N - 1)))]; _w.copy(nn).applyQuaternion(_q2.copy(c.q).invert()); let g = Math.atan2(-_N.dot(_w), _u.dot(_w)); g -= Math.round((g - th) / (Math.PI * 2)) * Math.PI * 2; th = g; g *= w; const a = Math.cos(g), b = Math.sin(g); _v.copy(_N); _N.multiplyScalar(a).addScaledVector(_u, b); _u.multiplyScalar(a).addScaledVector(_v, -b); } let o = (i * 3 * M + k) * 4; D[o] = P[k].x; D[o + 1] = P[k].y; D[o + 2] = P[k].z; o += M * 4; D[o] = _N.x; D[o + 1] = _N.y; D[o + 2] = _N.z; o += M * 4; D[o] = _u.x; D[o + 1] = _u.y; D[o + 2] = _u.z; _N.copy(this.nLivre); }
  }
}
const _n = new Vector3(), _m = new Vector3(), _a2 = new Vector3(), _dir = new Vector3(), _qs = new Quaternion(), _qg = new Quaternion();
const [_h, _a, _b, _p0, _p1, _p2, _u, _w, _v, _T, _up, _ex, _cc, _base, _N, _mov] = Array.from({ length: 16 }, () => new Vector3());
