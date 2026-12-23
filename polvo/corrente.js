// Correntes do mar: um só campo de velocidade da água, conta pura do relógio comum (os dois tablets sentem a mesma água).
// Redemoinhos largos que passeiam (água não some nem se junta: divergência zero) + deriva geral que muda de rumo + vaivém das ondas, que some no fundo.
import { passo } from './ruido.js';
const DP = Math.PI * 2;
// [comprimento em m, rumo, força m/s, velocidade com que passeia, tempo entre forte e fraco (s), início]
const REDEMOINHOS = [[118, .6, .50, .55, 83, 0], [74, 2.3, .45, -.70, 59, 2.1], [47, 4.0, .36, .60, 41, 4.4], [29, 5.5, .22, -.50, 31, 1.2]];
const VAI = [.80, .60], KV = [.105, .079]; // direção das ondas e o seu comprimento (uns 48 m)
export const mar = { ondas: REDEMOINHOS.map(() => [0, 0, 0, 0]), geral: [0, 0, 0, 0] }; // o mesmo pacote vai para a placa de vídeo
export function moverMar(t, forca = 1) { // forca 0: mar parado
  const folego = .72 + .28 * Math.sin(t * DP / 137) + .22 * Math.sin(t * DP / 53 + 1.7); // horas calmas e horas fortes
  REDEMOINHOS.forEach(([lam, rumo, f, vel, per, ini], i) => {
    const k = DP / lam, a = rumo + .5 * Math.sin(ini), o = mar.ondas[i]; o[0] = Math.cos(a) * k; o[1] = Math.sin(a) * k; o[2] = (k * vel * t + ini * 3 + 1.1 * Math.sin(t / per + ini)) % DP; o[3] = f * folego * (.70 + .42 * Math.sin(t * DP / per + ini)) / k;
  });
  const r = 2.1 * Math.sin(t / 97) + 1.4 * Math.sin(t / 61 + 1) + t / 400, g = .30 * folego * (.75 + .5 * Math.sin(t / 37 + 2)); mar.geral[0] = Math.cos(r) * g; mar.geral[1] = Math.sin(r) * g;
  mar.geral[2] = .30 * (.75 + .35 * Math.sin(t / 23)); mar.geral[3] = (t * 1.02) % DP; // uma onda a cada 6 segundos
  for (const o of mar.ondas) o[3] *= forca; for (let i = 0; i < 3; i++) mar.geral[i] *= forca;
}
moverMar(0);
export const GLSL_MAR = `uniform vec4 uOnda[${REDEMOINHOS.length}];uniform vec4 uMar;
vec2 corrente(vec3 b){vec2 v=uMar.xy;for(int i=0;i<${REDEMOINHOS.length};i++){vec4 o=uOnda[i];v+=vec2(o.y,-o.x)*o.w*cos(dot(o.xy,b.xz)+o.z);}
 v+=vec2(${VAI[0].toFixed(2)},${VAI[1].toFixed(2)})*uMar.z*exp(b.y*.07)*sin(uMar.w-dot(vec2(${KV[0]},${KV[1]}),b.xz));return v*smoothstep(.5,3.5,-b.y);}
`;
// rente ao fundo a água se arrasta e fica quase parada
export const perfil = (h) => Math.min(1, Math.log(1 + Math.max(0, h) / .15) / 3.05);
// escreve a velocidade da água (m/s) em o.x, o.y, o.z. viz: pedras por perto, que fazem sombra para quem fica atrás delas
export function corrente(mundo, x, y, z, o, viz = null) {
  const g = mar.geral, chao = mundo.alt(x, z); if (y > -.02 || chao > -.5) { o.x = o.y = o.z = 0; return o; }
  let u = g[0], w = g[1]; for (const q of mar.ondas) { const c = q[3] * Math.cos(q[0] * x + q[1] * z + q[2]); u += q[1] * c; w -= q[0] * c; }
  const s = g[2] * Math.exp(y * .07) * Math.sin(g[3] - KV[0] * x - KV[1] * z); u += VAI[0] * s; w += VAI[1] * s; const h = y - chao; let f = passo(.5, 3.5, -chao) * perfil(h);
  if (viz) { const v = Math.hypot(u, w); if (v > .01) { let a = 1; for (const p of viz) { const dx = x - p.x, dz = z - p.z, e = p.e, atras = (dx * u + dz * w) / v, lado = (dx * w - dz * u) / v / (.95 * e); if (atras < 0 || atras > 4.5 * e) continue; a = Math.min(a, 1 - .8 * Math.exp(-lado * lado) * passo(0, .5 * e, atras) * (1 - passo(1.4 * e, 4.5 * e, atras)) * (1 - passo(.5 * e, 1.1 * e, y - p.y))); } f *= a; } }
  o.x = u * f; o.z = w * f; o.y = Math.max(-.5, Math.min(.5, ((mundo.alt(x + 1.5, z) - mundo.alt(x - 1.5, z)) * o.x + (mundo.alt(x, z + 1.5) - mundo.alt(x, z - 1.5)) * o.z) / 3)) * Math.exp(-h / 3); // acompanha a ladeira
  return o;
}
