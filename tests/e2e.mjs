// Teste de ponta a ponta no navegador (Playwright). Os arquivos são servidos direto do disco.
// Uso: node tests/e2e.mjs [pasta-para-prints]
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const URL_BASE = 'http://jogo.local/index.html';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const errors = [];
async function newPage(context, query = '') {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL_BASE + query);
  await page.waitForFunction(() => window.__game);
  return page;
}
async function newContext(browser, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1180, height: 820 }, ...options });
  await context.route('http://jogo.local/**', (route) => {
    const file = join(ROOT, new URL(route.request().url()).pathname);
    if (!file.startsWith(ROOT) || !existsSync(file)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] || 'application/octet-stream' });
  });
  return context;
}
const game = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, name + '.png') }); };
const step = (name) => console.log('ok -', name);

const browser = await chromium.launch();
try {
  // ---------- sozinho ----------
  {
    const context = await newContext(browser);
    const page = await newPage(context);
    await page.waitForTimeout(400);
    await shot(page, '1-menu');
    assert.match(await page.textContent('#version'), /^versão \d+$/);
    assert.ok(await page.isVisible('#version'), 'versão visível na página inicial');
    await page.click('#b-solo');
    await page.click('#b-solo-pai');
    await page.waitForFunction(() => window.__game.opening);
    await page.waitForTimeout(6200);
    await shot(page, '1b-abertura');
    await page.waitForFunction(() => /vamos subir a montanha/.test(document.getElementById('banner').textContent), null, { timeout: 4000 });
    await page.click('#skip');
    await page.waitForFunction(() => !window.__game.opening, null, { timeout: 3000 });
    step('cena de abertura: café da manhã, a pergunta do Papai, e o jogo começa');
    assert.equal(await game(page, () => window.__game.mode), 'solo');
    const logS = await game(page, () => window.__game.level.logs[0].s);
    const s0 = await game(page, () => window.__game.player.s);
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(700);
    assert.ok(await game(page, () => window.__game.player.s) > s0 + 2, 'deveria andar para frente');
    await shot(page, '2-trilha');
    await page.waitForFunction((target) => window.__game.player.s >= target - 0.01, logS - 0.6, { timeout: 8000 });
    await page.waitForTimeout(400);
    const blocked = await game(page, () => window.__game.player.s);
    assert.ok(Math.abs(blocked - (logS - 0.6)) < 0.05, `deveria parar no tronco: ${blocked} x ${logS}`);
    await shot(page, '3-tronco');
    step('anda e para no primeiro tronco');

    await page.keyboard.down('Space');
    await page.waitForFunction((target) => window.__game.player.s > target + 0.7, logS, { timeout: 4000 });
    await page.keyboard.up('Space');
    await page.keyboard.up('ArrowUp');
    step('pulando passa o tronco');

    // Prints de lugares da trilha (teletransporta o boneco).
    if (SHOTS) {
      const spots = await game(page, () => {
        const lv = window.__game.level;
        const stones = lv.streams.find((s) => s.stones.length), bridge = lv.streams.find((s) => s.bridge);
        const gate = (k) => lv.gates.find((g) => g.kind === k);
        return { botoes: gate('botoes').s0 - 2.5, fujao: gate('pug').s0 - 1, levadica: gate('ponte').s0 - 2, pedra: gate('pedra').s0 - 3, degrau: gate('degrau').s0 - 3, curva: 40, curva2: 215, pedras: stones.s0 - 2, ponte: bridge.s0 - 2.5, bicho: lv.critters[0].s - 3.5, camp: lv.camps[0].s - 3, neve: lv.camps[2].s + 30, cume: lv.summit - 2.5 };
      });
      for (const [name, s] of Object.entries(spots)) {
        await game(page, (target) => { const g = window.__game; g.player.s = target; g.player.x = 0; g.player.camp = 9; }, s);
        await page.waitForTimeout(1300);
        await shot(page, '4-' + name);
      }
    }
    // Acampamento salva; cume mostra a tela final.
    await game(page, () => { const g = window.__game; g.player.camp = -1; g.player.s = g.level.camps[0].s - 0.5; });
    await page.waitForFunction(() => window.__game.player.camp === 0);
    // sem lenha não tem fogueira: o acampamento só começa com 3 lenhas
    await game(page, () => { const g = window.__game; for (const it of g.level.items) if (it.kind === 'lenha') g.co.items.delete(it.id); });
    await page.waitForFunction(() => /Faltam 3 lenhas/.test(document.getElementById('chip').textContent));
    assert.equal(await game(page, () => window.__game.camping), null, 'sem lenha não acampa');
    await game(page, () => { const g = window.__game; for (const it of g.level.items) if (it.s < g.level.camps[0].s) g.co.items.add(it.id); });
    await page.waitForFunction(() => window.__game.camping);
    assert.equal(await game(page, () => localStorage.getItem('montanha.acampamento')), '0');
    step('acampamento salva o progresso');

    // A cena: fogueira e jantar, barraca, noite com lua, amanhecer, e o controle volta.
    await page.waitForFunction(() => window.__game.camping);
    assert.ok(await page.evaluate(() => document.getElementById('hud').classList.contains('cine')));
    const seen = new Set();
    const wanted = { 'Hora do jantar': 'a-jantar', 'Zzz': 'b-noite', 'Bom dia': 'c-bom-dia' };
    for (let i = 0; i < 120 && await game(page, () => !!window.__game.camping); i++) {
      const text = await page.textContent('#banner');
      for (const [key, name] of Object.entries(wanted)) {
        if (text.includes(key) && !seen.has(key)) { seen.add(key); await page.waitForTimeout(1200); await shot(page, '5' + name); }
      }
      await page.waitForTimeout(200);
    }
    assert.deepEqual([...seen], Object.keys(wanted), 'fases da cena');
    const after = await game(page, () => ({ s: window.__game.player.s, camp: window.__game.level.camps[0].s, cine: document.getElementById('hud').classList.contains('cine') }));
    assert.ok(Math.abs(after.s - (after.camp + 0.6)) < 0.01 && !after.cine, 'volta para a trilha depois de acampar');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(500);
    await page.keyboard.up('ArrowUp');
    assert.ok(await game(page, () => window.__game.player.s) > after.s + 1, 'controle volta depois da cena');
    assert.equal(await game(page, () => window.__game.camping), null, 'não acampa duas vezes no mesmo lugar');
    step('cena do acampamento: jantar, noite, bom dia, e o jogo continua');
    // Pug empacado: sem espetinho não anda e ninguém vai longe; com espetinho ele volta.
    const stop = await game(page, () => { const g = window.__game; const id = g.level.pugStops.find((st) => st.s > g.player.s + 5).id; return g.level.pugStops[id]; });
    await game(page, (stop) => {
      const g = window.__game;
      for (const st of g.level.pugStops) if (st.id !== stop.id) g.co.fed.add(st.id);
      for (const it of g.level.items) if (it.kind === 'espeto') g.co.items.delete(it.id);
      g.co.stuck = stop.id; g.pug.s = stop.s; g.pug.x = stop.x; g.player.s = stop.s + 30; g.player.x = -2.5;
    }, stop);
    await page.waitForTimeout(400);
    assert.ok(await game(page, (stop) => { const g = window.__game; return g.co.stuck === stop.id && g.player.s <= stop.s + 9.01; }, stop), 'não dá para ir longe sem o pug');
    await game(page, (stop) => { const g = window.__game; g.co.items.add(g.level.items.find((i) => i.kind === 'espeto' && i.s > stop.s).id); g.player.s = stop.s + 0.6; g.player.x = stop.x - 0.6; }, stop);
    await page.waitForFunction(() => window.__game.co.stuck === null);
    assert.match(await page.textContent('#banner'), /Nham/);
    assert.equal(await page.textContent('#bag-espeto b'), '0', 'o espetinho foi para o pug');
    step('pug empacado: só anda com espetinho');

    // Avalanche: longe do pug derruba; juntinho aguenta.
    await game(page, () => { const g = window.__game; g.pug.s = g.player.s - 20; g.co.aval = 0.15; });
    await page.waitForFunction(() => window.__game.player.down > 0);
    await game(page, () => { const g = window.__game; g.player.down = 0; g.pug.s = g.player.s - 0.8; g.pug.x = g.player.x; g.co.aval = 2.2; });
    await page.waitForFunction(() => window.__game.hiding && window.__game.co.aval < 0.3);
    await shot(page, '5d-avalanche');
    assert.ok(await game(page, () => window.__game.co.holes.length >= 1), 'cavam um buraco para se proteger');
    await page.waitForFunction(() => window.__game.co.aval === null);
    assert.equal(await game(page, () => window.__game.player.down), 0, 'juntinho do pug aguenta a avalanche');
    step('avalanche: derruba quem está longe, poupa quem está junto');
    // Neve: fosso de gelo com ponte, e o pocinho de água.
    await game(page, () => { const g = window.__game; const st = g.level.streams.find((x) => x.ice); g.co.aval = null; g.co.wind = null; g.player.camp = 9; g.player.s = st.s0 - 2.5; g.player.x = 0; });
    await page.waitForTimeout(1300);
    await shot(page, '4-fosso-gelo');
    await game(page, () => { const g = window.__game; const w = g.level.wells[0]; g.co.aval = null; g.co.wind = null; g.player.s = w.s - 0.6; g.player.x = w.x - 0.6; g.pug.s = w.s - 3; });
    await page.waitForFunction(() => window.__game.co.drunk.size === 1, null, { timeout: 5000 });
    await shot(page, '4-pocinho');
    step('neve: fosso de gelo com ponte e pocinho para beber');

    // Paredão: lá em cima prendendo a âncora, depois subindo de rapel.
    await game(page, () => { const g = window.__game; const w = g.level.gates.find((x) => x.rapel); for (const x of g.level.gates) if (x.id < w.id) g.co.open.add(x.id); g.co.aval = null; g.co.wind = null; g.player.s = w.spot.s; g.player.x = w.spot.x; g.player.y += 30; g.player.vy = 0; g.player.onGround = false; g.pug.s = w.wall - 1.5; });
    await page.waitForTimeout(1200);
    await shot(page, '5-ancora');
    await page.waitForFunction(() => { const g = window.__game; return g.co.open.has(g.level.gates.find((x) => x.rapel).id); }, null, { timeout: 6000 });
    await game(page, () => { const g = window.__game; const w = g.level.gates.find((x) => x.rapel); g.co.aval = null; g.co.wind = null; g.player.s = w.wall - 0.6; g.player.x = 0.9; g.player.y -= 2.2; g.player.vy = 0; g.player.onGround = false; });
    await page.waitForTimeout(700);
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(350);
    await shot(page, '5-rapel');
    await page.keyboard.up('ArrowUp');
    step('paredão: âncora no rapel e subida pela corda');

    // Ezio: xixi na árvore (e ir buscar), pum com fumaça verde, e lambida do lado de quem caiu.
    await game(page, () => { const g = window.__game; const sp = g.level.peeSpots[0]; g.co.aval = null; g.co.wind = null; g.co.fartCool = 999; g.player.camp = 0; g.player.s = sp.s - 3; g.player.x = 0; g.player.y += 0; g.player.onGround = false; g.player.vy = 0; g.player.y = 80; g.pug.s = sp.s - 4; g.pug.x = 1; });
    await page.waitForFunction(() => window.__game.player.onGround, null, { timeout: 8000 });
    await game(page, () => { const g = window.__game; const sp = g.level.peeSpots[0]; g.player.s = sp.s + 2; g.player.x = -1; });
    await page.waitForFunction(() => window.__game.co.pee !== null, null, { timeout: 5000 });
    await game(page, () => { const g = window.__game; const sp = g.level.peeSpots[0]; g.player.s = sp.s - 3.5; g.player.x = -1.5; });
    await page.waitForTimeout(1400);
    await shot(page, '6-xixi');
    await game(page, () => { const g = window.__game; const sp = g.level.peeSpots[0]; g.player.s = sp.s + 0.6; g.player.x = sp.x * 0.8; });
    await page.waitForFunction(() => window.__game.co.pee === null && window.__game.co.peed.size === 1, null, { timeout: 8000 });
    step('Ezio: xixi na árvore e ir buscar');
    await game(page, () => { const g = window.__game; g.co.fartCool = 0.01; g.pug.s = g.player.s + 0.8; g.pug.x = g.player.x + 0.5; });
    await page.waitForFunction(() => window.__game.co.fart !== null && window.__game.co.fart < -0.9, null, { timeout: 8000 });
    await shot(page, '6-pum');
    const stinkA = await game(page, () => window.__game.anim);
    await page.waitForFunction(() => window.__game.co.fart === null, null, { timeout: 9000 });
    step('Ezio: pum com fumaça verde (anim ' + stinkA + ')');
    await game(page, () => { const g = window.__game; g.co.fartCool = 999; g.player.down = 4; g.pug.s = g.player.s - 4; g.pug.x = 0; });
    await page.waitForTimeout(1300);
    await shot(page, '6-lambida');
    step('Ezio: lambida do lado de quem caiu');
    await game(page, () => { const g = window.__game; g.player.down = 0; g.pug.s = g.player.s + 0.8; g.pug.x = g.player.x + 0.4; });
    await page.waitForTimeout(1500);
    assert.ok(!(await page.isVisible('#hug')), 'sozinho não tem botão de chameguinho');
    assert.notEqual(await game(page, () => window.__game.anim), 'pet', 'parado perto do Ezio não fica fazendo carinho');
    // Ezio empacado: dá o espetinho sem ficar fazendo carinho nele
    await game(page, () => { const g = window.__game; const st = g.level.pugStops[0]; g.co.stuck = st.id; g.co.stuckT = 99; g.co.feedT = 0.5; g.pug.s = st.s; g.pug.x = st.x; g.player.s = st.s - 0.8; g.player.x = st.x; });
    await page.waitForTimeout(300);
    assert.notEqual(await game(page, () => window.__game.anim), 'pet', 'dando o espetinho sem carinho');
    await game(page, () => { const g = window.__game; g.co.stuck = null; g.co.feedT = 0; for (const st of g.level.pugStops) g.co.fed.add(st.id); });
    step('sem carinho no Ezio: nem parado perto, nem empacado, e sozinho sem botão de chameguinho');

    // Ventania: separados, o vento leva de volta ao acampamento; juntos, o Papai monta a barraca.
    const windAt = await game(page, () => { const g = window.__game; g.player.camp = 9; g.player.s = g.level.camps[2].s + 40; g.player.x = 0; g.pug.s = g.player.s - 20; g.co.aval = null; g.co.wind = 0.15; return g.player.s; });
    await page.waitForFunction((at) => window.__game.player.s < at - 20, windAt);
    assert.match(await page.textContent('#banner'), /vento levou/);
    await game(page, () => { const g = window.__game; g.player.s = g.level.camps[2].s + 40; g.player.x = 0; g.pug.s = g.player.s - 0.8; g.pug.x = 0.3; g.co.aval = null; g.co.wind = 2.9; });
    await page.waitForFunction(() => window.__game.shelter && window.__game.co.wind < 0.3);
    await shot(page, '5f-barraca');
    const tentS = await game(page, () => window.__game.player.s);
    await page.waitForFunction(() => window.__game.co.wind === null);
    assert.ok(Math.abs(await game(page, () => window.__game.player.s) - tentS) < 0.5, 'a barraca segura o vento');
    step('ventania: separados o vento leva; juntos o Papai monta a barraca');

    // Topo: cena final com pôr do sol, depois a tela de parabéns.
    await game(page, () => { const g = window.__game; g.co.aval = null; g.co.wind = null; for (const w of g.level.wells) g.co.drunk.add(w.id); g.player.camp = -1; g.player.s = g.level.summit - 0.5; });
    await page.waitForFunction(() => window.__game.ending);
    await page.waitForTimeout(8000);
    await shot(page, '5e-por-do-sol');
    await page.waitForSelector('#p-summit:not([hidden])', { timeout: 15000 });
    await page.waitForTimeout(600);
    await shot(page, '5-topo');
    await page.click('#b-again');
    assert.ok(await game(page, () => window.__game.player.s) < 5);
    assert.deepEqual(await game(page, () => { const c = window.__game.co; return [c.open.size, c.items.size, c.round]; }), [0, 0, 1], 'recomeço zera porteiras, cordas e coleta');
    step('cume mostra a tela final e recomeça');
    await context.close();
  }

  // ---------- caverna dos zumbis (depois do 1º acampamento) ----------
  {
    const context = await newContext(browser);
    await context.addInitScript(() => localStorage.setItem('montanha.acampamento', '0'));
    const page = await newPage(context);
    await page.click('#b-solo');
    await page.click('#b-solo-pai');
    await page.waitForFunction(() => window.__game.player.camp === 0 && !window.__game.opening);
    assert.equal(await game(page, () => window.__game.treeFall), null, 'as árvores começam em pé');
    await game(page, () => { const g = window.__game; g.player.s = g.level.cave.fallenS - 6.5; g.player.x = 0.3; g.pug.s = g.player.s - 1; });
    await page.waitForFunction(() => window.__game.treeFall > 0.7, null, { timeout: 3000 });
    await shot(page, '7-arvores-caindo');
    assert.match(await page.textContent('#banner'), /árvores estão caindo/);
    await page.waitForFunction(() => window.__game.treeFall > 2.4, null, { timeout: 4000 });
    await shot(page, '7-arvores-no-chao');
    step('as árvores caem quando chegam perto e fecham a trilha');
    await game(page, () => { const g = window.__game; g.player.s = g.level.cave.s - 1.4; g.player.x = -0.5; g.pug.s = g.player.s - 1; });
    await page.waitForTimeout(1200);
    await shot(page, '7-entrada-caverna');
    assert.match(await page.textContent('#chip'), /caverna/i);
    // as árvores caídas não deixam seguir pela trilha
    await game(page, () => { const g = window.__game; g.player.s = g.level.cave.fallenS - 2; g.player.x = 0.5; });
    await page.waitForTimeout(3200);
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(1200);
    await page.keyboard.up('ArrowUp');
    assert.ok(await game(page, () => window.__game.player.s < window.__game.level.cave.fallenS), 'árvores fecham a trilha');
    assert.match(await page.textContent('#banner'), /Árvores caídas|caminho fechou/);
    await shot(page, '7-arvores-caidas');
    await game(page, () => { const g = window.__game; g.player.s = g.level.cave.s - 1.4; g.player.x = -0.5; });
    await game(page, () => { const g = window.__game; g.player.s = g.level.cave.s; g.player.x = -2.6; });
    await page.waitForFunction(() => !!window.__game.cave, null, { timeout: 3000 });
    await page.waitForTimeout(1500);
    await shot(page, '7-caverna');
    await game(page, () => { const c = window.__game.cave; c.st.s = 13; c.st.x = 0.8; c.pug.s = 15; });
    await page.waitForTimeout(900);
    await shot(page, '7-zumbi');
    assert.ok(await page.isVisible('#look') && !(await page.isVisible('#jump')) && !(await page.isVisible('#hug')), 'na caverna: câmera no lugar do pular');
    await page.keyboard.down('KeyE');
    await page.waitForFunction(() => window.__game.cave.yaw > 2.8, null, { timeout: 3000 });
    assert.ok(Math.abs(await game(page, () => window.__game.cave.ry - window.__game.cave.yaw)) < 0.01, 'na caverna o corpo vira para onde a câmera olha');
    await shot(page, '7-olhando-para-tras');
    await page.keyboard.up('KeyE');
    await page.waitForFunction(() => Math.abs(window.__game.cave.yaw) < 0.3, null, { timeout: 3000 });
    // arrastando a câmera com o dedo/mouse na metade direita
    await page.mouse.move(1000, 600);
    await page.mouse.down();
    await page.mouse.move(930, 600, { steps: 4 });
    await page.waitForFunction(() => window.__game.cave.yaw < -1.5, null, { timeout: 3000 });
    await page.mouse.up();
    step('caverna: botão de câmera para olhar para os lados e para trás');
    await game(page, () => { const c = window.__game.cave; const z = c.st.zombies[0]; c.st.s = z.s - 0.3; c.st.x = z.x; });
    await page.waitForFunction(() => /zumbi pegou/.test(document.getElementById('banner').textContent), null, { timeout: 5000 });
    assert.ok(await game(page, () => window.__game.cave.st.s < 5), 'voltou para o começo');
    step('caverna: entra pela esquerda, primeira pessoa, zumbi pega e volta');
    await game(page, () => { const c = window.__game.cave; c.st.s = 110; c.st.x = 0; c.pug.s = 112; });
    await page.waitForTimeout(700);
    await shot(page, '7-fim-caverna');
    await game(page, () => { const c = window.__game.cave; c.st.s = 129.9; c.st.zombies.forEach((z) => { z.s = 0; }); });
    await page.waitForFunction(() => !window.__game.cave, null, { timeout: 5000 });
    assert.ok(await page.isVisible('#jump') && !(await page.isVisible('#look')), 'fora da caverna, o pular volta');
    const out = await game(page, () => ({ camp: window.__game.player.camp, s: window.__game.player.s, exit: window.__game.level.cave.exitS }));
    assert.equal(out.camp, 0, 'continua na mesma etapa');
    assert.ok(Math.abs(out.s - out.exit) < 3, `sai logo depois das árvores (${out.s})`);
    await page.waitForTimeout(800);
    await shot(page, '7-saida');
    step('caverna: sai logo depois das árvores caídas');
    await context.close();
  }

  // ---------- toque: direcional + pulo ao mesmo tempo, tablet em pé ----------
  {
    const context = await newContext(browser, { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });
    const page = await newPage(context);
    await page.tap('#b-solo');
    await page.tap('#b-solo-filho');
    await page.waitForTimeout(1500);
    await shot(page, '1c-abertura-em-pe');
    await page.tap('#skip');
    await page.waitForFunction(() => !window.__game.opening, null, { timeout: 3000 });
    const client = await context.newCDPSession(page);
    const touch = (type, points) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await touch('touchStart', [{ x: 150, y: 1000, id: 1 }]);
    await touch('touchMove', [{ x: 150, y: 930, id: 1 }]);
    await page.waitForTimeout(500);
    await touch('touchStart', [{ x: 150, y: 930, id: 1 }, { x: 700, y: 1000, id: 2 }]);
    await page.waitForFunction(() => !window.__game.player.onGround, null, { timeout: 2000 });
    assert.ok(await game(page, () => window.__game.player.s) > 3, 'direcional deveria andar');
    await shot(page, '6-toque-em-pe');
    await touch('touchEnd', []);
    await page.waitForTimeout(900);
    const stopped = await game(page, () => window.__game.player.s);
    await page.waitForTimeout(300);
    assert.equal(await game(page, () => window.__game.player.s), stopped, 'soltar deveria parar');
    step('toque: andar e pular juntos, e parar ao soltar');
    await context.close();
  }

  // ---------- dois tablets (transporte falso em memória) ----------
  {
    const context = await newContext(browser);
    const a = await newPage(context, '?fakenet=1');
    const b = await newPage(context, '?fakenet=1');

    await b.click('#b-join');
    await b.fill('#code-in', 'a1');
    await b.click('#b-join-go');
    assert.match(await b.textContent('#join-msg'), /3 letras/);
    await b.fill('#code-in', 'zzz');
    await b.click('#b-join-go');
    await b.waitForFunction(() => /Não achei/.test(document.getElementById('join-msg').textContent), null, { timeout: 6000 });
    step('código errado ou inexistente dá mensagem clara');

    await a.click('#b-host');
    const code = (await a.textContent('#code')).trim();
    assert.match(code, /^[A-HJ-NP-Z]{3}$/);
    await shot(a, '7-sala');
    await a.click('#b-host-go');
    await b.fill('#code-in', code.toLowerCase());
    await b.click('#b-join-go');
    await b.waitForFunction(() => window.__game.connected && window.__game.remote && window.__game.mode === 'guest');
    await a.waitForFunction(() => window.__game.connected && window.__game.remote);
    for (const pg of [a, b]) { await pg.bringToFront(); await pg.click('#skip'); await pg.waitForFunction(() => !window.__game.opening, null, { timeout: 3000 }); }
    step('convidado entra com o código em minúsculas');

    const seen0 = await game(b, () => window.__game.remote.s);
    await a.bringToFront();
    await a.keyboard.down('ArrowUp');
    await a.waitForTimeout(900);
    await a.keyboard.up('ArrowUp');
    await b.waitForFunction((s) => window.__game.remote.view.s > s + 2, seen0, { timeout: 4000 });
    assert.ok(await game(b, () => window.__game.pugTarget), 'convidado deveria receber o pug');
    await b.bringToFront();
    await b.waitForTimeout(500);
    await shot(b, '8-juntos');
    step('convidado vê o Papai andar e recebe o pug');

    // Porteira: precisa de um em cada placa; o que um abre vale para os dois.
    const door = await game(a, () => window.__game.level.gates.find((g) => g.kind === 'botoes'));
    const stand = ([i, plates]) => { const g = window.__game; g.player.x = plates[i].x; g.player.s = plates[i].s; };
    await a.bringToFront();
    await game(a, stand, [0, door.plates]);
    await a.waitForTimeout(600);
    assert.equal(await game(a, (id) => window.__game.co.open.has(id), door.id), false, 'um só não abre');
    await b.bringToFront();
    await game(b, stand, [1, door.plates]);
    await b.waitForFunction((id) => window.__game.co.open.has(id), door.id, { timeout: 4000 });
    await a.waitForFunction((id) => window.__game.co.open.has(id), door.id, { timeout: 4000 });
    await b.waitForTimeout(500);
    await shot(b, '8b-porteira');
    step('em dupla: a porteira abre com um em cada placa, nos dois tablets');

    // Resgate: quem cai fica sentado até o outro chegar perto.
    await game(a, () => { const p = window.__game.player; p.down = 8; });
    await a.bringToFront();
    await a.waitForTimeout(400);
    assert.ok(await game(a, () => window.__game.player.down > 0), 'continua caído com o parceiro longe');
    await b.waitForFunction(() => window.__game.remote.a === 'sit', null, { timeout: 4000 });
    await game(b, (plates) => { const g = window.__game; g.player.x = plates[0].x + 0.8; g.player.s = plates[0].s; }, door.plates);
    await a.waitForFunction(() => window.__game.player.down === 0, null, { timeout: 4000 });
    assert.ok(await game(a, () => window.__game.cuddle > 0), 'fica sentado recebendo carinho');
    await a.waitForFunction(() => window.__game.remote.a === 'pet', null, { timeout: 3000 });
    await a.waitForTimeout(300);
    await shot(a, '8c-carinho');
    await a.waitForFunction(() => window.__game.cuddle === 0, null, { timeout: 4000 });
    step('em dupla: o parceiro levanta quem caiu');

    // Coleta: o que um pega some para os dois.
    const item = await game(a, () => window.__game.level.items.find((i) => i.s > window.__game.player.s + 3));
    await game(a, (it) => { const g = window.__game; g.player.x = it.x; g.player.s = it.s; }, item);
    await a.waitForFunction((id) => window.__game.co.items.has(id), item.id);
    await b.waitForFunction((id) => window.__game.co.items.has(id), item.id, { timeout: 4000 });
    assert.match(await b.textContent('#bag'), /[1-9]/);
    step('em dupla: a coleta vale para os dois');
    await game(a, () => { const g = window.__game; g.player.s = 12; g.player.x = -0.7; });
    await game(b, () => { const g = window.__game; g.player.s = 12.4; g.player.x = 0.7; });
    await a.waitForFunction(() => document.getElementById('hug').classList.contains('near'), null, { timeout: 5000 });
    await a.click('#hug', { force: true });
    await a.waitForFunction(() => window.__game.anim === 'hug');
    await b.waitForFunction(() => window.__game.anim === 'hug', null, { timeout: 4000 });
    await a.waitForTimeout(700);
    await shot(a, '8-chameguinho');
    step('chameguinho em dupla: um aperta, os dois se abraçam');

    // Paredão do rapel: o Filhinho pula pertinho do Papai e é arremessado lá em cima.
    await a.waitForTimeout(2200);
    const wallInfo = await game(a, () => { const g = window.__game; const w = g.level.gates.find((x) => x.rapel); for (const x of g.level.gates) if (x.id < w.id) g.co.open.add(x.id); g.co.aval = null; g.co.wind = null; g.co.fartCool = 999; g.co.stuck = null; g.co.pee = null; for (const sp of g.level.peeSpots) g.co.peed.add(sp.id); for (const st of g.level.pugStops) g.co.fed.add(st.id); g.pug.s = w.wall - 2; g.pug.x = 1; Object.assign(g.player, { camp: 9, s: w.wall - 0.6, x: 0, y: g.player.y + 60, vy: 0, onGround: false }); return { id: w.id, wall: w.wall }; });
    await game(b, (w) => { const g = window.__game; g.co.open.clear(); for (const x of g.level.gates) if (x.id < w.id) g.co.open.add(x.id); g.co.aval = null; g.co.wind = null; g.co.fartCool = 999; Object.assign(g.player, { camp: 9, s: w.wall - 1.2, x: 0.3, y: g.player.y + 60, vy: 0, onGround: false }); }, wallInfo);
    await b.waitForFunction(() => window.__game.player.onGround, null, { timeout: 15000 });
    await a.waitForFunction(() => window.__game.player.onGround, null, { timeout: 15000 });
    await b.waitForTimeout(800);
    await b.bringToFront();
    await b.keyboard.down('Space');
    await b.waitForFunction(() => window.__game.anim === 'held', null, { timeout: 3000 }).catch(async (e) => { console.log('DBG', JSON.stringify(await game(b, (w) => { const g = window.__game; const p = g.player; return { p: { s: p.s, x: p.x, y: p.y, on: p.onGround, down: p.down }, r: g.remote.view && { s: g.remote.view.s, x: g.remote.view.x, y: g.remote.view.y }, ra: g.remote.a, me: g.me, anim: g.anim, hugT: g.hugT, paused: g.paused, w }; }, wallInfo))); throw e; });
    await b.keyboard.up('Space');
    await a.bringToFront();
    await a.waitForFunction(() => window.__game.anim === 'lift' || window.__game.anim === 'throw', null, { timeout: 3000 });
    await shot(a, '8-papai-segura');
    await a.waitForFunction(() => window.__game.anim === 'throw', null, { timeout: 3000 });
    await a.waitForTimeout(150);
    await shot(a, '8-papai-arremessa');
    await b.bringToFront();
    await b.waitForFunction((w) => { const g = window.__game; return g.player.s > w.wall && g.player.onGround; }, wallInfo, { timeout: 6000 });
    step('rapel: o Papai segura o Filhinho pelos pés e arremessa lá em cima');
    for (const pg of [a, b]) await game(pg, () => { const g = window.__game; g.co.open.clear(); Object.assign(g.player, { camp: -1, s: 12, x: 0, vy: 0, onGround: false }); });
    await a.waitForTimeout(1500);

    // Acampar em dupla: quem chega primeiro espera; a cena começa quando os dois chegam.
    const toCamp = () => { const g = window.__game; g.player.s = g.level.camps[0].s - 0.5; };
    await game(a, () => { const g = window.__game; for (const it of g.level.items) if (it.kind === 'lenha' && it.s < g.level.camps[0].s) g.co.items.add(it.id); });
    await a.bringToFront();
    await game(a, toCamp);
    await a.waitForFunction(() => /Esperando o Filhinho/.test(document.getElementById('chip').textContent));
    assert.equal(await game(a, () => window.__game.camping), null, 'Papai espera o Filhinho');
    await game(a, () => { window.__game.player.s += 30; });
    await a.waitForTimeout(300);
    assert.ok(await game(a, () => { const g = window.__game; return g.player.s <= g.level.camps[0].s + 4.01; }), 'não passa do acampamento sem acampar');
    await b.bringToFront();
    await game(b, toCamp);
    await b.waitForFunction(() => window.__game.camping && window.__game.camping.withOther);
    await a.waitForFunction(() => window.__game.camping && window.__game.camping.withOther);
    await b.waitForFunction(() => /jantar|chazinho/.test(document.getElementById('banner').textContent), null, { timeout: 8000 });
    await b.waitForTimeout(1500);
    await shot(b, '9-acampando-juntos');
    await b.waitForFunction(() => !window.__game.camping, null, { timeout: 30000 });
    await a.waitForFunction(() => !window.__game.camping, null, { timeout: 30000 });
    step('em dupla: espera o outro e acampam juntos');

    await a.close();
    await b.waitForFunction(() => !window.__game.connected, null, { timeout: 8000 });
    assert.match(await b.textContent('#chip'), /Papai desconectou/);
    const before = await game(b, () => window.__game.player.s);
    await b.keyboard.down('ArrowUp');
    await b.waitForTimeout(600);
    await b.keyboard.up('ArrowUp');
    assert.ok(await game(b, () => window.__game.player.s) > before + 1, 'deveria continuar jogável');
    const pugBefore = await game(b, () => window.__game.pug.s);
    await b.waitForTimeout(500);
    assert.ok(Number.isFinite(pugBefore));
    step('queda de conexão: aviso e o jogo continua');
    await context.close();
  }

  assert.deepEqual(errors, [], 'erros no navegador');
  step('sem erros no console');
} finally {
  await browser.close();
}
