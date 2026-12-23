import * as THREE from 'three';
import { EffectComposer } from './addons/postprocessing/EffectComposer.js';
import { RenderPass } from './addons/postprocessing/RenderPass.js';
import { ShaderPass } from './addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from './addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './addons/postprocessing/OutputPass.js';
import { U, Raios, ceuDagua, superficie } from './agua.js';
const q = new URLSearchParams(location.search);
export const W = +(q.get('w') || innerWidth), H = +(q.get('h') || innerHeight);
export function palco({ seco = false, expo = 1, bloom = .22, raios = 1, sombra = 14, sombraMapa = 2048 } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H); document.body.appendChild(r.domElement);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = expo;
  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, W / H, .08, seco ? 4000 : 420);
  const sol = new THREE.DirectionalLight(seco ? 0xfff1da : 0xfff3e2, seco ? 3.6 : 4.6); sol.castShadow = true; sol.shadow.mapSize.set(sombraMapa, sombraMapa); const sc = sol.shadow.camera; sc.left = sc.bottom = -sombra; sc.right = sc.top = sombra; sc.near = 1; sc.far = seco ? 1200 : 120; sol.shadow.bias = -.0004; sol.shadow.normalBias = seco ? .3 : .045; sol.shadow.radius = 5; cena.add(sol, sol.target);
  const mirar = (x, y, z) => { sol.target.position.set(x, y, z); sol.position.copy(U.sol.value).multiplyScalar(seco ? 600 : 50).add(sol.target.position); };
  mirar(0, -8, 0);
  const hemi = new THREE.HemisphereLight(seco ? 0xbfdcff : 0xa9d8e6, seco ? 0x5b5a40 : 0x5f6a62, seco ? 1.0 : 1.55); cena.add(hemi);
  if (!seco) cena.add(ceuDagua(), superficie());
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
  const cp = new EffectComposer(r, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }));
  const copia = new ShaderPass(Raios);
  if (seco) copia.uniforms.forca.value = 0; else copia.uniforms.forca.value = raios;
  copia.needsSwap = true; copia.render = ((orig) => function (rr, wb, rb) { this.uniforms.tDepth.value = rt.depthTexture; this.uniforms.cam.value.copy(cam.position); this.uniforms.invPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); orig.call(this, rr, wb, { texture: rt.texture }); })(copia.render);
  cp.addPass(copia); cp.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), bloom, .7, .82)); cp.addPass(new OutputPass());
  const render = () => { const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.render(cena, cam); r.setRenderTarget(null); r.toneMapping = tm; cp.render(); };
  return { r, cena, cam, copia, sol, hemi, mirar, render, U };
}
