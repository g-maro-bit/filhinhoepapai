// O mapa inteiro visto de cima: 600 x 600 m, 90% água, 10% ilha.
import * as THREE from 'three';
import { mergeGeometries } from './addons/utils/BufferGeometryUtils.js';
import { palco } from './cena.js';
import { molhar, U } from './agua.js';
import { rng, fbm, vnoise, crista, passo, mix, GLSL } from './ruido.js';
export const LADO = 600; let RAIO = 107;
const rio = [[-14, -6], [-6, 16], [0, 34], [-6, 56], [6, 78], [2, 128]];
const noRio = (x, z) => { let b = 1e9, t = 0; for (let i = 0; i < rio.length - 1; i++) { const [ax, az] = rio[i], [cx, cz] = rio[i + 1], dx = cx - ax, dz = cz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - ax - dx * u, z - az - dz * u); if (d < b) { b = d; t = i + u; } } return [b, t]; };
const altRio = (t) => t < 1.05 ? 37 - t * 2 : t < 1.32 ? mix(35, 11, passo(1.05, 1.32, t)) : t < 2.45 ? 11 - (t - 1.32) * 1.2 : t < 2.62 ? mix(9.6, 4, passo(2.45, 2.62, t)) : mix(4, -1.5, (t - 2.62) / 2.38);
const ATOIS = [[-215, 120, 26], [205, -170, 30], [-190, -200, 22], [225, 150, 20], [-60, 245, 17], [60, -250, 20]]; export const BURACO = [118, 92, 19];
export function altura(x, z) {
  const r = Math.hypot(x, z), c = x / (r || 1), s = z / (r || 1), R = RAIO * (1 + .34 * vnoise(c * 1.25 + 4, s * 1.25, 2.3) + .13 * vnoise(c * 3.6, s * 3.6, 8) + .035 * vnoise(x * .06, z * .06, 1)) - 26 * Math.exp(-(((x - 62) ** 2 + (z - 88) ** 2) / 900)); const d = R - r; let h;
  if (d > -2) {
    h = d * .085 + 7 * passo(9, 40, d) * (.65 + .8 * fbm(x * .02, z * .02, 4, 4));
    const pk = (a, b, H, w) => H * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * w * w)); const m = pk(-12, -22, 64, 26) + pk(34, -34, 34, 19) + pk(-52, -8, 27, 20) + pk(16, 14, 9, 18);
    h += m * passo(4, 38, d) * (.55 + .75 * crista(x * .028, z * .028, 6, 5)) + passo(10, 40, d) * 2.2 * fbm(x * .09, z * .09, 2, 4);
    const [b, t] = noRio(x, z); if (b < 26) { const hr = altRio(t); h = mix(hr - 1.3 * passo(5, 1, b), h, passo(3, 12 + (t < 1.5 ? 6 : 4), b)); }
  } else {
    const e = -d * (1 + .16 * vnoise(x * .02, z * .02, 7)), pas = passo(.80, .95, vnoise(c * 2 + 9, s * 2, 3) * .5 + .5); const lag = -3.6 * passo(0, 22, e) - .9 * fbm(x * .05, z * .05, 3, 4);
    const cr = Math.exp(-(((e - 58) / 9) ** 2)) * 3.0 * (1 - pas); h = lag + cr - 12 * passo(64, 88, e) - 27 * passo(92, 170, e) + 3 * fbm(x * .03, z * .03, 9, 4) * passo(60, 90, e); h = Math.min(h, -d < 3 ? d * .085 : -.55);
    for (const [a, b2, w] of ATOIS) { const q = Math.hypot(x - a, z - b2) * (1 + .35 * vnoise(x * .04, z * .04, a)); h = Math.max(h, mix(-44, -2.6 - 3.2 * passo(w * .55, w * .15, q) - 1.4 * fbm(x * .1, z * .1, 2, 3), passo(w * 2.0, w * .75, q))); }
  }
  { const q = Math.hypot(x - BURACO[0], z - BURACO[1]) * (1 + .07 * vnoise(x * .1, z * .1)); h = mix(-46, h, passo(BURACO[2] - 2, BURACO[2] + 2.5, q)); }
  return h;
}
export function porcentagemTerra(n = 300) { let k = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (altura((i + .5) / n * LADO - LADO / 2, (j + .5) / n * LADO - LADO / 2) > 0) k++; return k / n / n * 100; }
function calibrar() { let a = 70, b = 150; for (let i = 0; i < 9; i++) { RAIO = (a + b) / 2; porcentagemTerra(160) > 10 ? b = RAIO : a = RAIO; } return porcentagemTerra(); }
const cv = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
function copa(s) { let l = []; const r = rng(s); for (let k = 0; k < 7; k++) { const g = new THREE.IcosahedronGeometry(1, 6), a = k * 2.4, R = k ? .55 : 0, e = k ? .5 + r() * .22 : .72, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = e * (1 + .30 * vnoise(x * 3 + s + k, y * 3, z * 3) + .16 * vnoise(x * 8 + k, y * 8, z * 8)); p.setXYZ(i, x * q + Math.cos(a) * R, y * q * .78 + .85 + (k ? r() * .001 - .12 + .1 * Math.sin(k * 2) : .22), z * q + Math.sin(a) * R); } g.computeVertexNormals(); const N = g.attributes.normal; l.push(g); } const g = mergeGeometries(l); return cv(g, (x, y, z) => { const v = .55 + .5 * passo(.4, 1.5, y); return [v, v, v]; }); }
function palmeira(s) { const r = rng(s), l = []; const inc = .8 + r() * 1.4, H = 7; const cx = (t) => inc * t * t; { const g = new THREE.CylinderGeometry(.13, .22, H, 8, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / H + .5; const k = 1 + .10 * Math.sin(t * 90); p.setXYZ(i, p.getX(i) * k + cx(t), t * H, p.getZ(i) * k); } g.computeVertexNormals(); l.push(cv(g.toNonIndexed(), () => [.42, .33, .24])); }
  const P = [], C = []; for (let k = 0; k < 15; k++) { const a = k * 2.399 + r() * .3, el = .95 - k * .10, L = 3.1 + r() * .7; const pt = (t) => { const d = L * t; return [cx(1) + Math.cos(a) * d * Math.cos(el * .5) , H + Math.sin(el) * d - .16 * d * d, Math.sin(a) * d * Math.cos(el * .5)]; }; for (let i = 0; i < 24; i++) { const t = .08 + i / 25, q = pt(t), q2 = pt(t + .035), w = .85 * Math.sin(Math.PI * Math.min(1, t * .85 + .14)) ** .7; for (const sg of [1, -1]) { const e = pt(Math.min(1.1, t + .16)); P.push(...q, ...q2, e[0] - Math.sin(a) * w * sg, e[1] - w * .38, e[2] + Math.cos(a) * w * sg); const v = .75 + r() * .4; for (let m = 0; m < 3; m++) C.push(.22 * v, .38 * v, .07 * v); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); } l.push(g); return mergeGeometries(l); }
export function mundo(vista) {
  U.sol.value.set(-.52, .62, .42).normalize(); const p = palco({ seco: true, sombra: 175, sombraMapa: 8192, bloom: .10, expo: .78 }); p.mirar(0, 0, 0); p.copia.uniforms.sat.value = 1.30;
  const pct = calibrar(); console.log('terra: ' + pct.toFixed(1) + '%  raio ' + RAIO.toFixed(0)); p.pct = pct;
  // céu
  p.cena.add(new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 sol;${GLSL}void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.55,.74,.92),vec3(.10,.30,.68),pow(y,.55));vec2 q=v.xz/(y+.10);float n=fbm(vec3(q*1.1,1.));float k=smoothstep(.50,.78,n)*smoothstep(.0,.12,y);c=mix(c,vec3(1.)*(.80+.35*fbm(vec3(q*2.2+.2,4.))),k*.85);c+=vec3(1.,.9,.7)*pow(max(dot(v,sol),0.),300.);gl_FragColor=vec4(c,1.);}` })));
  // terra
  { const T = 330, n = 520, g = new THREE.PlaneGeometry(T, T, n, n); g.rotateX(-Math.PI / 2); const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, Math.max(-6, altura(q.getX(i), q.getZ(i)))); g.computeVertexNormals();
    const m = new THREE.Mesh(g, molhar(new THREE.MeshStandardMaterial({ roughness: .95 }), { seco: true, cor: `vec3 q=vMundo;float n=fbm(q*.10),f=fbm(q*.7),s=1.-vNm.y;vec3 areia=mix(vec3(.74,.62,.42),vec3(.90,.80,.60),f);areia*=mix(.55,1.,smoothstep(.05,.75,q.y+f*.5));
      vec3 mato=mix(vec3(.07,.13,.025),vec3(.20,.27,.06),n*.6+f*.5);vec3 roc=mix(vec3(.12,.105,.09),vec3(.42,.37,.31),fbm(q*vec3(.35,.9,.35)));roc=mix(roc,mato,smoothstep(.45,.65,fbm(q*.3+9.))*.6);
      vec3 c=mix(areia,mato,smoothstep(1.5,2.5,q.y+n*1.2));c=mix(c,roc,smoothstep(.26,.44,s+.10*(f-.5))*smoothstep(1.,3.,q.y));diffuseColor.rgb=c;`, relevo: 'h+=1.5*fbm(q*.35)+.25*fbm(q*2.);' })); m.receiveShadow = m.castShadow = true; p.cena.add(m); }
  // mar
  { const n = 700, L = 760, d = new Float32Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[(j * n + i) * 4] = altura((i + .5) / n * L - L / 2, (j + .5) / n * L - L / 2); const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.LinearFilter; p.r.getContext().getExtension('OES_texture_float_linear'); t.needsUpdate = true;
    const g = new THREE.PlaneGeometry(6000, 6000); g.rotateX(-Math.PI / 2); p.cena.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, alt: { value: t }, L: { value: L } }, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader: `varying vec3 w;uniform sampler2D alt;uniform float L,tempo,dens;uniform vec3 sol;${GLSL}
      float on(vec2 q){return fbm(vec3(q*.05,tempo*.1))*3.2+fbm(vec3(q*.30+7.,tempo*.3))*.85+vn(vec3(q*1.3,tempo))*.10;}
      void main(){vec3 v=w-cameraPosition;float d=length(v);v/=d;vec2 q=w.xz;float e=.25+d*.0016;float h=on(q);vec3 n=normalize(vec3(h-on(q+vec2(e,0.)),e*4.5,h-on(q+vec2(0.,e))));
       vec2 uv=q/L+.5+n.xz*.0008;float b=(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.))))?texture2D(alt,uv).r:-44.;float pr=max(-b,0.);
       float f=fbm(vec3(q*.11,2.)),f2=fbm(vec3(q*.42,5.));vec3 areia=vec3(.86,.78,.60)*(.85+.25*f2);float rc=smoothstep(.47,.60,f*.62+f2*.42)*smoothstep(1.2,2.6,pr);
       float dv=length(vec2(dFdx(b),dFdy(b)))/max(length(vec2(dFdx(q.x),dFdy(q.y))),.001);rc=max(rc,smoothstep(.18,.5,dv)*.8*step(1.5,pr));
       vec3 coral=mix(vec3(.13,.12,.06),vec3(.34,.20,.13),vn(vec3(q*.8,1.)));vec3 fundo=mix(areia,coral,rc*.88);
       fundo=mix(fundo,mix(vec3(.30,.27,.15),vec3(.50,.40,.24),f2),smoothstep(-15.,5.,length(q)-135.)*smoothstep(4.5,1.5,pr)*(.45+.5*smoothstep(.35,.6,f2)));vec3 T=exp(-pr*vec3(.42,.075,.060));vec3 c=fundo*T*1.15+vec3(.003,.055,.145)*(1.-exp(-pr*.09))+vec3(.0,.10,.12)*(1.-exp(-pr*.5))*exp(-pr*.10);
       float fr=.02+.98*pow(1.-max(dot(n,-v),0.),5.);vec3 r=reflect(v,n);vec3 ceu=mix(vec3(.55,.74,.92),vec3(.10,.30,.68),pow(max(r.y,0.),.55));c=mix(c,ceu,min(fr,.7)*.75);c+=vec3(1.,.92,.75)*pow(max(dot(r,sol),0.),340.)*1.6;
       float on2=fbm(vec3(q*.22,tempo*.3))*1.1;float esp=smoothstep(.55,.0,pr+on2*.55-.15)+.75*smoothstep(.16,.0,abs(pr-.95-on2*.55))*smoothstep(.42,.6,f2+.1);
       float cr=smoothstep(1.15,.55,pr)*smoothstep(20.,40.,length(q)-70.)*smoothstep(.40,.60,fbm(vec3(q*.045,8.)))*smoothstep(.36,.58,vn(vec3(q*.55+tempo,3.))*.5+f2*.5+.06);esp=max(esp,cr);
       esp*=.5+.5*smoothstep(.25,.6,vn(vec3(q*2.4,1.)));c=mix(c,vec3(.93,.97,1.),clamp(esp,0.,1.)*.88);
       c=mix(c,vec3(.50,.68,.86),1.-exp(-d*.00020*dens));gl_FragColor=vec4(c,1.);}` }))); }
  // floresta, coqueiros e pedras
  const r = rng(5), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const inst = (g, mat, l, cor) => { const im = new THREE.InstancedMesh(g, mat, l.length); l.forEach(([x, y, z, e, a], i) => { Q.setFromAxisAngle(Y, a); M.compose(new THREE.Vector3(x, y, z), Q, S.set(e, e * (.9 + r() * .35), e)); im.setMatrixAt(i, M); im.setColorAt(i, cor()); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; p.cena.add(im); };
  const A = [[], [], []], K = [[], [], []], B = []; for (let i = 0; i < 90000; i++) { const x = (r() - .5) * 310, z = (r() - .5) * 310, h = altura(x, z); if (h < .9) continue; const s = Math.hypot(altura(x + 1.5, z) - h, altura(x, z + 1.5) - h) / 1.5, [b, t] = noRio(x, z); const lim = t < 1.5 ? 4.5 : 5.5; if (b < lim) continue;
    if (h > 2.6 && s < 1.05 && vnoise(x * .03, z * .03, 12) > -.42 + (h > 50 ? .5 : 0) && r() < .42) A[r() * 3 | 0].push([x, h - .5, z, 1.7 + r() * 1.9, r() * 6.28]); else if (h > 1.15 && h < 3.6 && s < .5 && r() < .055) K[r() * 3 | 0].push([x, h - .1, z, .65 + r() * .8, r() * 6.28]); else if (h < 1.6 && r() < .010) B.push([x, h, z, .5 + r() * 1.8, r() * 6.28]); }
  console.log('arvores', A.map((a) => a.length).join('+'), 'coqueiros', K.map((a) => a.length).join('+'));
  const mf = molhar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), { seco: true, cor: 'diffuseColor.rgb*=.50+.95*fbm(vMundo*2.6);', relevo: 'h+=.5*fbm(q*2.2);' }), mp = molhar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide }), { seco: true });
  A.forEach((l, i) => inst(copa(i + 1), mf, l, () => c.setHSL(.235 + r() * .075, .55 + r() * .15, .13 + r() * .10))); K.forEach((l, i) => inst(palmeira(i + 1), mp, l, () => c.setScalar(.95 + r() * .4)));
  { const g = new THREE.IcosahedronGeometry(1, 5), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = .6 + .5 * crista(x, y, z, 4); q.setXYZ(i, x * k, y * k * .7, z * k); } g.computeVertexNormals(); g.deleteAttribute('uv'); inst(g, molhar(new THREE.MeshStandardMaterial({ roughness: .9 }), { seco: true, cor: 'diffuseColor.rgb*=.5+.8*fbm(vMundo*1.5);' }), B, () => c.set(0x8a7f70)); }
  // rio e cachoeira
  { const P = [], UV = [], I = [], n = 420, m = 10, mt = 3.75, pt = (t) => { t = Math.max(0, Math.min(rio.length - 1.001, t)); const k = Math.floor(t), u = t - k; return [mix(rio[k][0], rio[k + 1][0], u), mix(rio[k][1], rio[k + 1][1], u)]; };
    for (let i = 0; i <= n; i++) { const t = i / n * mt, [x, z] = pt(t), a = pt(t - .22), b = pt(t + .22), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), cai = t > 1.02 && t < 1.38, w = cai ? 3.4 : t < 1.4 ? 3 : 4.2; for (let j = 0; j <= m; j++) { const s = (j / m * 2 - 1) * w; P.push(x - dz / L * s, altRio(t) - .35 + (cai ? 1.5 - .6 * Math.abs(j / m * 2 - 1) : 0), z + dx / L * s + (cai ? .5 * vnoise(j * 1.3, 3) : 0)); UV.push(j / m, t); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; I.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
    p.cena.add(new THREE.Mesh(g, molhar(new THREE.MeshStandardMaterial({ roughness: .2, side: THREE.DoubleSide }), { seco: true, vertComum: 'varying vec2 vT2;', comum: 'varying vec2 vT2;', vert: 'vT2=uv;', cor: `float t=vT2.y,x=vT2.x*2.-1.;float cai=smoothstep(1.0,1.08,t)*smoothstep(1.62,1.34,t)+smoothstep(2.42,2.50,t)*smoothstep(2.85,2.62,t);
      float fio=fbm(vec3(vT2.x*22.+fbm(vec3(vT2.x*9.,vMundo.y*.12,2.))*3.,vMundo.y*.16,1.));float f=fbm(vec3(vMundo.xz*1.4,tempo));
      if(t>1.03&&t<1.36&&abs(x)+ (fbm(vec3(x*3.,vMundo.y*.35,6.))-.5)*1.3>.80-.25*smoothstep(12.,30.,vMundo.y))discard;
      diffuseColor.rgb=mix(vec3(.03,.15,.14),vec3(.92,.97,1.)*(.62+.6*fio),clamp(cai*(.55+f*.7),0.,1.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.92,.95),smoothstep(.60,.80,f)*.18);rug=mix(.2,.9,cai);` })));
    const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const tx = new THREE.CanvasTexture(k); for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, opacity: .32, depthWrite: false })); s.position.set(rio[2][0] - 2 + (r() - .5) * 9, 11 + r() * 4.5, 23.5 + r() * 4); s.scale.setScalar(3 + r() * 4); p.cena.add(s); } }
  const cam = p.cam, ver = (a, b, f) => { cam.position.set(...a); cam.fov = f; cam.near = 1; cam.far = 6000; cam.updateProjectionMatrix(); cam.lookAt(...b); cam.updateMatrixWorld(); };
  U.dens.value = vista === 'mapa' ? .05 : 1;
  if (vista === 'ilha') ver([48, 11, 176], [3, 19, 0], 46); else if (vista === 'mapa') { ver([0, 760, 1], [0, 0, 0], 45); } else ver([20, 285, 415], [0, -8, 26], 46);
  return p;
}
