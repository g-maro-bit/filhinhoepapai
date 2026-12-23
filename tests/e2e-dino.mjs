// Terra dos Dinos no navegador (Playwright): sala, sair e voltar. Arquivos direto do disco.
// Uso: node tests/e2e-dino.mjs [pasta-para-prints]
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), SHOTS = process.argv[2], TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const erros = [], ok = (n) => console.log('ok -', n);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await browser.newContext({ viewport: { width: 420, height: 300 }, hasTouch: true, serviceWorkers: 'block' });
c.setDefaultTimeout(60000);
await c.route('http://jogo.local/**', (r) => { const f = join(ROOT, new URL(r.request().url()).pathname); if (!f.startsWith(ROOT) || !existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: readFileSync(f), contentType: TYPES[extname(f)] || 'application/octet-stream' }); });
const abrir = async (ap, dino) => {
  const p = await c.newPage(); p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(`http://jogo.local/dino/index.html?teste&fakenet&ap=${ap}&dino=${dino}`); await p.waitForFunction(() => window.__dinoOk); return p;
};
const clica = (p, id) => p.evaluate((i) => document.getElementById(i).click(), id);
const n = (p) => p.evaluate(() => __dino.nfriends()), espera = (p, k) => p.waitForFunction((v) => __dino.nfriends() === v, k);
const papel = (p, r) => p.waitForFunction((v) => __dino.role === v, r), texto = (p, id) => p.evaluate((i) => document.getElementById(i).textContent, id);
const esconde = (p, v) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
const entra = async (p, cod) => { await p.evaluate((v) => { document.getElementById('code-in').value = v; }, cod); await clica(p, 'b-join'); await papel(p, 'guest'); };
const foto = async (p, nome) => { if (!SHOTS) return; await p.setViewportSize({ width: 1180, height: 820 }); await p.waitForTimeout(1500); await p.screenshot({ path: join(SHOTS, nome + '.png') }); await p.setViewportSize({ width: 420, height: 300 }); };
try {
  const A = await abrir('papai', 'rex'); let B = await abrir('filho', 'tri');
  assert.equal(await A.isHidden('#b-back'), true);
  await clica(A, 'b-host'); await papel(A, 'host'); const cod = await A.evaluate(() => __dino.room);
  await entra(B, cod); await espera(A, 1); await espera(B, 1); ok('os dois se veem');

  await B.evaluate(() => __dino.grow(60)); const tam = await B.evaluate(() => __dino.me.size);
  await esconde(B, true); await espera(A, 0); assert.match(await texto(A, 'msg'), /Tricerátopo saiu um pouquinho/); ok('convidado saiu do aplicativo: some na hora');
  await esconde(B, false); await espera(A, 1); assert.match(await texto(A, 'msg'), /voltou/); assert.equal(await B.evaluate(() => __dino.me.size), tam); ok('voltou: é o mesmo dinossauro');

  const cala = (p, v) => p.evaluate((h) => Object.defineProperty(document, 'hidden', { value: h, configurable: true }), v); // parou de repente, sem mandar aviso nenhum
  await cala(B, true); await espera(A, 0); await cala(B, false); await espera(A, 1); ok('tablet dormiu sem avisar: some e volta sozinho');

  await esconde(A, true); await espera(B, 0); assert.equal(await B.evaluate(() => __dino.hostAway), true);
  const antes = await B.evaluate(() => __dino.me.eaten); await B.waitForFunction((v) => { __dino.feedNearest(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); return __dino.me.eaten > v; }, antes); ok('dono saiu um pouquinho: o convidado continua comendo');
  await esconde(A, false); await espera(B, 1); await B.waitForFunction(() => !__dino.hostAway); await espera(A, 1);
  await B.waitForTimeout(1500); const [wa, wb] = [await A.evaluate(() => __dino.world()), await B.evaluate(() => __dino.world())]; const ids = new Map(wa.cr.map((x) => [x[0], x[1]])); assert.ok(wb.cr.length > 5 && wb.cr.filter((x) => ids.has(x[0])).every((x) => ids.get(x[0]) === x[1])); assert.ok(wb.cr.filter((x) => ids.has(x[0])).length > wb.cr.length * .7); ok('dono voltou: os bichos são os mesmos nos dois');

  // o aplicativo do convidado morreu com a ligação velha ainda aberta, e ele volta com um toque
  await esconde(B, true); await B.waitForTimeout(200); const B2 = await abrir('filho', 'rex'); assert.equal(await texto(B2, 'b-back'), 'Voltar para a sala ' + cod); await foto(B2, 'menu-voltar');
  await clica(B2, 'b-back'); await papel(B2, 'guest'); await espera(A, 1); await espera(B2, 1); assert.deepEqual(await B2.evaluate(() => [__dino.me.species, __dino.me.size >= 1 && __dino.me.food >= 60]), ['tri', true]);
  await B2.waitForTimeout(1500); assert.deepEqual([await n(A), await n(B2)], [1, 1]); await foto(B2, 'sala-de-novo'); ok('voltou pelo botão: mesmo dinossauro, sem fantasma'); await B.close(); B = B2;

  // um terceiro jogador também não vê fantasma quando o outro sai e volta
  const D = await abrir('tio', 'ptero'); await entra(D, cod); await espera(D, 2); await espera(A, 2); await esconde(B, true); await espera(D, 1); await espera(A, 1); await esconde(B, false); await espera(D, 2); assert.equal(new Set(await D.evaluate(() => __dino.cols)).size, 2); await clica(D, 'menu-btn'); await espera(A, 1); await espera(B, 1); assert.equal(await D.isVisible('#b-back'), true); await D.close(); ok('com três jogadores também');

  // agora fecha quem criou a sala: o convidado continua sozinho e os dois se acham de novo
  await A.evaluate(() => __dino.grow(90)); await A.waitForTimeout(1500); await A.goto('about:blank'); await espera(B, 0); await papel(B, 'solo'); assert.match(await texto(B, 'room'), /procurando/); assert.equal(await B.evaluate(() => __dino.state), 'play');
  const A2 = await abrir('papai', 'tri'); assert.equal(await texto(A2, 'b-back'), 'Voltar para a sala ' + cod); await clica(A2, 'b-back'); await papel(A2, 'host'); await papel(B, 'guest'); await espera(A2, 1); await espera(B, 1);
  assert.ok(await A2.evaluate(() => __dino.me.species === 'rex' && __dino.me.food >= 90)); assert.ok(await B.evaluate(() => __dino.me.food >= 60)); ok('dono fechou e voltou: a sala se junta sozinha, cada um do seu tamanho');

  // menu sem querer também tem volta; jogar sozinho não mexe com a sala
  await clica(B, 'menu-btn'); await espera(A2, 0); assert.match(await texto(A2, 'msg'), /saiu da sala/); await clica(B, 'b-back'); await espera(A2, 1); await espera(B, 1); ok('menu e volta');
  await clica(B, 'menu-btn'); await clica(B, 'start'); await B.waitForTimeout(2500); assert.deepEqual([await B.evaluate(() => [__dino.role, __dino.me.food]), await n(B), await n(A2)], [['solo', 0], 0, 0]); ok('jogar sozinho nasce filhote e fica fora da sala');
  assert.deepEqual(erros, []); console.log('tudo certo');
} finally { await browser.close(); }
