// Junta tudo: telas, laço do jogo, câmera e a conversa entre os dois tablets.
import * as THREE from '../vendor/three.module.js';
import { buildLevel, centerX, centerSlope, stageAt, THROW_V } from './level.js';
import { newPlayer, stepPlayer, MAX_DT } from './physics.js';
import { newPug, stepPug } from './pug.js';
import { makeCode, normalizeCode, encodeState, encodePug, encodeClock, encodeCoop, decode, VERSION } from './protocol.js';
import { newCoop, stepCoop, mergeCoop, campHarvest, FAST_TIME, FAST_SPEED, WOOD_NEED, stepAvalanche, avalSafe, treatsLeft, LEASH, WIND_GUST, MIN_STUCK, FEED_TIME, CALL_TIME, ANCHOR_TIME, stepFart, inFart, FART_SLOW, FART_TIME, PEE_TIME } from './coop.js';
import { makePerson, makePug } from './characters.js';
import { buildWorld } from './world.js';
import { buildCave } from './caveworld.js';
import { newCaveState, stepCave, CAVE_LEN, ZOMBIE_SEE } from './cave.js';
import { createInput } from './input.js';
import { createNet } from './net.js';
import { campPhase, campToPlay, CAMP_TOTAL } from './camp.js';
import { unlockSound, play } from './sfx.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FAKE_NET = params.get('fakenet') === '1';
const SAVE_KEY = 'montanha.acampamento';
const SEND_EVERY = 1 / 15;
const SILENCE_LIMIT = 5; // segundos sem notícia do outro tablet = caiu

const level = buildLevel();
const lastCamp = level.camps.length - 1;

// ---------- progresso salvo (pode faltar: navegação privada etc.) ----------
function loadCamp() {
  try {
    const n = Number.parseInt(localStorage.getItem(SAVE_KEY), 10);
    return Number.isInteger(n) && n >= 0 && n < lastCamp ? n : -1;
  } catch { return -1; }
}
function saveCamp(n) {
  try {
    if (n >= 0 && n < lastCamp) localStorage.setItem(SAVE_KEY, String(n));
    else localStorage.removeItem(SAVE_KEY);
  } catch { /* sem armazenamento: só não salva */ }
}

// ---------- cena ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
const world = buildWorld(scene, level);
const cave3d = buildCave();
const actors = { pai: makePerson('pai'), filho: makePerson('filho'), pug: makePug() };
Object.values(actors).forEach((a) => scene.add(a));

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 70 : 52;
  camera.updateProjectionMatrix();
  cave3d.resize(w / h);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

// ---------- estado ----------
const game = {
  mode: 'menu', // menu | solo | host | guest
  me: 'pai',
  player: newPlayer(level),
  remote: null, // { x, s, y, ry, a } alvo recebido + posição suavizada em .view
  pug: newPug(level),
  pugTarget: null,
  co: newCoop(level), // dinâmica de dupla: abertos, coletados, placas pisadas
  connected: false,
  paused: false,
  code: null,
  level,
  time: 0,
};
Object.defineProperty(game, 'camping', { get: () => camping });
Object.defineProperty(game, 'ending', { get: () => ending });
Object.defineProperty(game, 'opening', { get: () => opening });
Object.defineProperty(game, 'anim', { get: () => anim });
window.__game = game;
let net = null, clockOffset = 0, lastHeard = 0, sendTimer = 0, synced = false, bannerTimer = 0, anim = 'idle';
let campDone = -1; // último acampamento em que já acamparam
let opening = null; // cena de abertura: { t0, said }
let ending = null; // cena final no topo: { t0, s, from, said, panel }
let endingDone = false; // já viram o final e escolheram ficar no topo
let camping = null; // cena do acampamento em andamento: { index, s, t0, from, withOther, said }
const other = () => (game.me === 'pai' ? 'filho' : 'pai');
const input = createInput($('game'));
const now = () => performance.now() / 1000;

// ---------- telas ----------
const panels = ['p-main', 'p-solo', 'p-host', 'p-join', 'p-pause', 'p-summit'];
function show(panel) {
  $('overlay').classList.toggle('clear', !panel);
  $('overlay').classList.toggle('menu', $('hud').hidden);
  panels.forEach((id) => { $(id).hidden = id !== panel; });
  game.paused = !!panel && game.mode !== 'menu' && panel !== 'p-summit' ? game.mode === 'solo' : false;
}
function banner(text, seconds = 2.2) {
  const el = $('banner');
  el.textContent = text;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  bannerTimer = seconds;
}
function chip(text, warn = false) {
  $('chip').hidden = !text;
  $('chip').textContent = text || '';
  $('chip').classList.toggle('warn', warn);
}
function refreshMenu() {
  const camp = loadCamp();
  $('saved').hidden = camp < 0;
  $('b-reset').hidden = camp < 0;
  $('saved').textContent = camp >= 0 ? `Progresso salvo: acampamento ${camp + 1} de ${lastCamp}.` : '';
}

const track = $('track');
level.camps.slice(0, -1).forEach((c) => {
  const tick = document.createElement('i');
  tick.style.left = (c.s / level.length) * 100 + '%';
  track.appendChild(tick);
});

function startPlaying(mode, me) {
  unlockSound();
  game.mode = mode;
  game.me = me;
  game.player = newPlayer(level, loadCamp());
  game.player.x = me === 'pai' ? -0.8 : 0.8;
  game.pug = newPug(level, game.player.s);
  game.remote = null;
  synced = false;
  campDone = game.player.camp;
  camping = null;
  ending = null;
  endingDone = false;
  game.co = newCoop(level, game.player.s);
  game.treeFall = null;
  $('dot-me').className = 'dot ' + me;
  $('dot-other').className = 'dot ' + other();
  $('hud').hidden = false;
  updateBag();
  show(null);
  if (game.player.camp < 0) startOpening();
  snapCamera();
}

function confetti() {
  const box = $('confetti');
  box.textContent = '';
  const colors = ['#e2572b', '#2b8fe2', '#e2b12b', '#2f7d3b', '#8e44ad', '#ffffff'];
  for (let i = 0; i < 70; i++) {
    const bit = document.createElement('i');
    bit.style.left = Math.random() * 100 + '%';
    bit.style.background = colors[i % colors.length];
    bit.style.animationDuration = 2 + Math.random() * 2.5 + 's';
    bit.style.animationDelay = Math.random() * 1.5 + 's';
    box.appendChild(bit);
  }
  setTimeout(() => { box.textContent = ''; }, 6500);
}

// ---------- rede ----------
const NET_ERRORS = {
  'sala-nao-encontrada': 'Não achei essa sala. Confira o código no tablet do Papai.',
  'codigo-em-uso': null, // tenta outro código sozinho
  'sem-rede': 'Não consegui conectar agora. Veja a internet e tente de novo.',
};
function closeNet() {
  net?.close();
  net = null;
  game.connected = false;
}
function onNetOpen() {
  game.connected = true;
  lastHeard = now();
  chip('Juntos! 🎉');
  setTimeout(() => { if (game.connected && !game.mismatch) chip(''); }, 2500);
  play('camp');
  if (game.mode === 'guest') {
    startPlaying('guest', 'filho');
  } else if (!$('p-host').hidden) {
    $('host-msg').textContent = 'O Filhinho entrou! Podem subir.';
  }
  $('dot-other').hidden = false;
}
function onNetClose() {
  if (!game.connected) return;
  game.connected = false;
  game.remote = null;
  $('dot-other').hidden = true;
  actors[other()].visible = false;
  chip((other() === 'pai' ? 'Papai' : 'Filhinho') + ' desconectou', true);
  // O Ezio passa a ser cuidado aqui mesmo.
  game.pugTarget = null;
}
function onNetMessage(raw) {
  const msg = decode(raw, level);
  if (!msg) return;
  lastHeard = now();
  if (msg.t === 'c') {
    clockOffset = msg.time - now();
  } else if (msg.t === 's') {
    if (!game.remote) game.remote = { ...msg, view: { ...msg } };
    else {
      if ((game.remote.k || 0) !== msg.k) Object.assign(game.remote.view, msg); // entrou ou saiu da caverna: pula direto
      Object.assign(game.remote, msg);
    }
    // Versões diferentes mostram trilhas e regras diferentes: avisa em vez de deixar confuso.
    game.mismatch = msg.v !== VERSION;
    if (game.mismatch) chip('Versões diferentes: recarreguem a página nos dois tablets', true);
    if (game.mode === 'guest' && !synced) {
      // Começa do mesmo acampamento que o Papai.
      synced = true;
      if (msg.c !== game.player.camp) {
        game.player = newPlayer(level, msg.c);
        game.player.x = 0.8;
        campDone = msg.c;
        resetCoop(game.player.s, game.co.round);
        saveCamp(msg.c);
        snapCamera();
      }
    }
  } else if (msg.t === 'p' && game.mode === 'guest') {
    game.pugTarget = msg;
  } else if (msg.t === 'k') {
    if (msg.r < game.co.round) return; // ainda é da subida anterior
    if (msg.r > game.co.round) {
      // o outro recomeçou a subida: zera tudo aqui também
      resetCoop(0, msg.r);
      game.co.fresh = true;
    }
    mergeCoop(game.co, level, msg.o, msg.i, msg.f, msg.d, msg.u);
    if (game.mode === 'guest' && msg.g && game.co.fart === null && msg.g[0] > -FART_TIME + 0.5) {
      game.co.fart = msg.g[0];
      game.co.fartAt = { x: msg.g[1], s: msg.g[2] };
      if (msg.g[0] > 0) handle(['fartwarn']);
    }
    if (game.mode === 'guest' && msg.a > 0.5 && game.co.aval === null) { game.co.aval = msg.a; handle(['avalanche']); }
    if (game.mode === 'guest' && msg.w > 0.5 && game.co.wind === null) { game.co.wind = msg.w; handle(['wind']); }
    updateBag();
  }
}
function openRoom(tries = 0) {
  closeNet();
  game.code = makeCode();
  $('code').textContent = game.code;
  $('host-msg').textContent = 'Abra o jogo no outro tablet, toque em “Entrar na sala” e digite este código.';
  $('host-msg').className = '';
  net = createNet({
    fake: FAKE_NET,
    onOpen: onNetOpen,
    onMessage: onNetMessage,
    onClose: onNetClose,
    onError: (kind) => {
      if (kind === 'codigo-em-uso' && tries < 5) return openRoom(tries + 1);
      $('host-msg').textContent = 'Não consegui abrir a sala agora. Dá para jogar sozinho e tentar de novo depois.';
      $('host-msg').className = 'err';
      closeNet();
    },
  });
  net.host(game.code);
}
function joinRoom() {
  const code = normalizeCode($('code-in').value);
  const msg = $('join-msg');
  if (!code) {
    msg.textContent = 'O código tem 3 letras, sem números.';
    msg.className = 'err';
    return;
  }
  unlockSound();
  closeNet();
  msg.textContent = 'Procurando a sala…';
  msg.className = '';
  $('b-join-go').disabled = true;
  game.mode = 'guest';
  game.code = code;
  net = createNet({
    fake: FAKE_NET,
    onOpen: () => { $('b-join-go').disabled = false; onNetOpen(); },
    onMessage: onNetMessage,
    onClose: onNetClose,
    onError: (kind) => {
      closeNet();
      $('b-join-go').disabled = false;
      if (game.mode === 'guest' && $('hud').hidden) game.mode = 'menu';
      msg.textContent = NET_ERRORS[kind] || NET_ERRORS['sem-rede'];
      msg.className = 'err';
    },
  });
  net.join(code);
}

// ---------- botões ----------
const on = (id, fn) => $(id).addEventListener('click', fn);
on('b-solo', () => show('p-solo'));
on('b-solo-pai', () => startPlaying('solo', 'pai'));
on('b-solo-filho', () => startPlaying('solo', 'filho'));
on('b-host', () => { unlockSound(); show('p-host'); openRoom(); });
on('b-host-go', () => {
  startPlaying('host', 'pai');
  if (net && !game.connected) chip('Sala ' + game.code + ' · esperando o Filhinho');
  $('dot-other').hidden = !game.connected;
});
on('b-join', () => { show('p-join'); $('code-in').value = ''; $('join-msg').className = ''; $('join-msg').textContent = 'São as 3 letras que aparecem no tablet do Papai.'; });
on('b-join-go', joinRoom);
$('code-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinRoom(); });
on('b-reset', () => { saveCamp(-1); refreshMenu(); });
document.querySelectorAll('.back').forEach((b) => b.addEventListener('click', () => {
  closeNet();
  game.mode = 'menu';
  show('p-main');
  refreshMenu();
}));
on('pause-btn', () => show('p-pause'));
on('b-resume', () => show(null));
on('b-respawn', () => {
  const x = game.player.x;
  game.player = newPlayer(level, Math.min(game.player.camp, lastCamp - 1));
  game.player.x = x;
  campDone = Math.max(campDone, game.player.camp);
  show(null);
  snapCamera();
});
on('b-quit', () => location.reload());
on('b-again', () => {
  saveCamp(-1);
  ending = null;
  endingDone = false;
  $('hud').classList.remove('cine');
  startOpening();
  game.player = newPlayer(level);
  game.player.x = game.me === 'pai' ? -0.8 : 0.8;
  campDone = -1;
  game.treeFall = null;
  // subida nova: porteiras, cordas, pedras e coleta voltam ao começo (nos dois tablets)
  resetCoop(0, game.co.fresh ? game.co.round : game.co.round + 1);
  coopTimer = 1;
  show(null);
  snapCamera();
});
on('b-stay', () => {
  ending = null;
  endingDone = true;
  $('hud').classList.remove('cine');
  show(null);
});
window.addEventListener('pagehide', () => net?.close());

// Semente do sorteio de onde o Ezio empaca: a mesma nos dois tablets (vem do código da sala) e muda a cada subida.
const soloSeed = Math.floor(Math.random() * 1e9);
function stopSeed() {
  let h = game.mode === 'solo' || !game.code ? soloSeed : 0;
  if (!h) for (const ch of game.code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h + game.co.round * 7919) >>> 0;
}
function resetCoop(fromS, round) {
  game.co = newCoop(level, fromS);
  game.co.round = round;
}

// Separados na ventania: o vento leva morro abaixo, de volta ao último acampamento.
function blowBack() {
  const p = game.player;
  const back = campDone >= 0 ? level.camps[campDone].s + 0.6 : 2;
  Object.assign(p, { x: game.me === 'pai' ? -0.8 : 0.8, s: back, y: world.heightAt(back), vy: 0, onGround: true, down: 0, stun: 0 });
  if (!duo()) Object.assign(game.pug, { x: 1.2, s: Math.max(back - 1, 0), y: world.heightAt(Math.max(back - 1, 0)) });
  play('splash');
  banner('O vento levou vocês morro abaixo! 🌬️', 3);
  snapCamera();
}
const WIND_BUILD = 2.4; // segundos antes da rajada em que o Papai começa a montar a barraca
const CUDDLE = 1.5; // segundos de carinho depois do resgate
const DIG_AT = 1.8; // segundos antes da avalanche em que começam a cavar

// ---------- laço ----------
function handle(events) {
  for (const e of events) {
    if (e === 'jump') play('jump');
    else if (e === 'bump') { play('bump'); if (level.cave && Math.abs(game.player.s - level.cave.fallenS) < 1.5) banner('Árvores caídas! 🌲 Entrem na caverna 🕳️', 3); else gateHint(); }
    else if (e === 'boost') { play('boost'); banner('Escadinha! 🚀', 1.2); }
    else if (e === 'splash') { play('splash'); banner(helpText('Splash! 💦'), 2.5); }
    else if (e === 'icefall') { play('splash'); banner(helpText('Caiu no buraco de gelo! 🧊 Só dá pela ponte.'), 3); }
    else if (e === 'drink') { play('item'); coopTimer = 1; const n = game.co.drunk.size; banner(n >= level.wells.length ? 'Água fresquinha! 💧 Agora sim, para o topo! 🏔️' : `Água fresquinha! 💧 (${n}/${level.wells.length})`, 2.6); }
    else if (e === 'hit') { play('hit'); banner(helpText('Ops! 🙈'), 2.5); }
    else if (e === 'rescued') {
      // fica sentadinho mais um pouco, recebendo carinho (ou lambida) de quem veio ajudar
      const p = game.player;
      const byMate = duo() && game.remote.a !== 'sit' && Math.hypot(game.remote.view.x - p.x, game.remote.view.s - p.s) < 2.2;
      game.cuddle = CUDDLE;
      play('item');
      banner(byMate ? 'Carinho cura tudo ❤️' : 'Lambida do Ezio! 👅❤️', 1.6);
    }
    else if (e === 'item') { play('item'); coopTimer = 1; }
    else if (e === 'marsh') { play('boost'); banner('Marshmallow! Super corrida ⚡', 1.6); coopTimer = 1; }
    else if (e === 'gate') { play('camp'); banner('Porteira aberta! 🎉'); }
    else if (e === 'boulder') { play('camp'); banner('A pedra rolou! 💪'); }
    else if (e === 'rope') { play('camp'); banner(towerText('Corda! Pode subir 🧗')); }
    else if (e === 'pee') { play('bark'); play('pee'); banner('O Ezio foi fazer xixi na árvore! 🌳🐶', 2.2); }
    else if (e === 'peeback') { play('item'); banner('Ezio de volta! Bora 🐶', 1.6); coopTimer = 1; }
    else if (e === 'fartwarn') { play('bark'); banner('Ih… o Ezio vai soltar um pum! Saiam de perto! 💨', 1.8); coopTimer = 1; }
    else if (e === 'fart') { play('fart'); }
    else if (e === 'anchor') { play('camp'); banner(towerText('Âncora presa! Rapel liberado 🧗')); }
    else if (e === 'pugaway') { play('bark'); banner('O Ezio saiu correndo! Vão buscar 🐶', 3); }
    else if (e === 'avalanche') {
      play('rumble'); coopTimer = 1;
      banner(duo() ? 'AVALANCHE! Fiquem juntinhos! ❄️' : 'AVALANCHE! Abrace o Ezio! ❄️', 4.5);
    } else if (e === 'avalhit') {
      const p = game.player;
      const partner = duo() ? game.remote.view : game.pug;
      if (game.hiding || avalSafe(p, partner)) { play('item'); banner('Ufa! Juntos aguentaram 💪', 2.4); }
      else { p.down = 8; p.vy = 0; play('splash'); banner('A neve derrubou! ❄️', 2); }
    }
    else if (e === 'pughop') { play('bark'); banner('Quase! Ele fugiu de novo 🐶💨', 2.2); }
    else if (e === 'wind') {
      play('wind'); coopTimer = 1;
      banner(duo() ? 'VENTANIA chegando! Fiquem juntinhos! 🌬️' : 'VENTANIA chegando! Fique junto do Ezio! 🌬️', 3.5);
    } else if (e === 'windhit') {
      const p = game.player;
      const partner = duo() ? game.remote.view : game.pug;
      if (game.shelter || avalSafe(p, partner)) { play('item'); banner('Ufa! A barraca aguentou o vento ⛺💪', 2.4); }
      else blowBack();
    }
    else if (e === 'pugstop') { play('bark'); play('bump'); game.pugDrama = 2.4; game.barkT = 1.2; banner('O Ezio EMPACOU! 😤 Sem espetinho ele não sai daí 🍢', 3.5); }
    else if (e === 'pugfed') { play('item'); play('bark'); coopTimer = 1; banner('Nham nham! 🍢 O Ezio perdoou vocês 🐶❤️', 2.6); }
    else if (e === 'pugback') { play('bark'); banner('Achamos o Ezio! 🐶'); }
    else if (e === 'camp') {
      saveCamp(game.player.camp);
      play('camp');
      setTimeout(() => play('bark'), 600);
    } else if (e === 'summit') {
      play('bark');
    }
  }
}

let waitingChip = false, coopTimer = 0;
function sendState(dt) {
  if (!game.connected || !net) return;
  sendTimer += dt;
  if (sendTimer < SEND_EVERY) return;
  sendTimer = 0;
  net.send(inCave ? encodeState({ ...game.player, x: inCave.st.x, s: inCave.st.s, y: 0, ry: inCave.ry }, anim, 1) : encodeState(game.player, anim));
  coopTimer += SEND_EVERY;
  if (coopTimer >= 1) { coopTimer = 0; net.send(encodeCoop(game.co)); }
  updateBag();
  if (game.mode === 'host') {
    net.send(encodePug(game.pug));
    net.send(encodeClock(game.time));
  }
}
const partnerName = () => (other() === 'pai' ? 'Papai' : 'Filhinho');
const duo = () => game.connected && !!game.remote;
const helpText = (lead) => lead + (duo() ? ` Espere o ${partnerName()} ajudar` : ' O Ezio vem ajudar');
// No paredão, diz em qual degrau estão (ex.: "Corda! Pode subir 🧗 (3/5)").
function towerText(text) {
  const p = game.player;
  const g = level.gates.find((x) => x.kind === 'degrau' && x.tower !== undefined && p.s > x.s0 - 3 && p.s < x.s1 + 3);
  if (!g) return text;
  const all = level.gates.filter((x) => x.tower === g.tower);
  return `${text} (${all.filter((x) => game.co.open.has(x.id)).length}/${all.length})`;
}
// Dica do que fazer quando alguém esbarra num desafio de dupla fechado.
function gateHint() {
  const p = game.player;
  const g = level.gates.find((x) => p.s > x.s0 - 1.5 && p.s < x.s1 + 0.5);
  if (!g || game.co.open.has(g.id)) return;
  const solo = !duo();
  const text = {
    botoes: solo ? 'Pise numa placa: o Ezio pisa na outra!' : 'Cada um pisa numa placa!',
    pedra: solo ? 'Empurre: o Ezio vem ajudar!' : 'Empurrem a pedra juntos!',
    pug: duo() ? 'O Ezio está escondido no arbusto! Vão os dois até ele 🐶' : 'O Ezio está escondido no arbusto! Vá até ele 🐶',
    ponte: solo ? 'Espere: o Ezio segura a ponte!' : 'Um pisa na placa para baixar a ponte!',
    degrau: g.rapel
      ? (solo ? 'Espere: o Ezio sobe e prende a âncora!' : game.me === 'filho' ? 'Pule pertinho do Papai: ele te arremessa lá em cima! 🚀' : 'Fique parado: o Filhinho pula e você arremessa ele! 🚀')
      : solo ? 'Espere: o Ezio sobe e joga a corda!' : game.me === 'filho' ? 'Pule pertinho do Papai!' : 'Fique parado: o Filhinho pula em você!',
  }[g.kind];
  banner(text, 3);
}
function updateBag() {
  // conta só a etapa atual: a fogueira queima a lenha e o jantar usa a comida; depois começa do zero
  const st = stageAt(level, Math.min(game.player.s, level.length - 0.01));
  const n = { lenha: 0, fruta: 0, espeto: 0 };
  for (const it of level.items) if (it.kind in n && it.s >= st.start && it.s < st.end && game.co.items.has(it.id)) n[it.kind]++;
  n.espeto = treatsLeft(game.co, level, st);
  for (const kind of ['lenha', 'fruta', 'espeto']) {
    const el = $('bag-' + kind), b = el.querySelector('b');
    const text = kind === 'lenha' ? `${Math.min(n.lenha, WOOD_NEED)}/${WOOD_NEED}` : String(n[kind]);
    if (b.textContent === text) continue;
    const grew = parseInt(b.textContent, 10) < n[kind];
    b.textContent = text;
    if (kind === 'lenha') el.classList.toggle('full', n.lenha >= WOOD_NEED);
    if (grew) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  }
  const inSnow = st.biome === 'neve';
  $('bag-water').hidden = !inSnow;
  if (inSnow) $('bag-water').querySelector('b').textContent = `${game.co.drunk.size}/${level.wells.length}`;
  $('bag-water').classList.toggle('full', game.co.drunk.size >= level.wells.length);
  const fast = game.co.fast > 0;
  $('bag-fast').hidden = !fast;
  if (fast) $('bag-fast').querySelector('u').style.width = `${(game.co.fast / FAST_TIME) * 100}%`;
}
function place(actor, st, time, a) {
  actor.visible = true;
  // A trilha faz curvas: o meio dela se desloca no mundo, e quem anda "para cima" vira junto.
  actor.position.set(centerX(level, st.s) + st.x, st.y, -st.s);
  actor.rotation.y = Math.PI - Math.atan2(Math.sin(st.ry) + centerSlope(level, st.s) * Math.cos(st.ry), Math.cos(st.ry));
  actor.userData.animate(a, time);
  if (actor.userData.shadow) actor.userData.shadow.position.y = Math.min(0, world.heightAt(st.s) - st.y) + 0.03;
}
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), camLookNow = new THREE.Vector3();
function cameraTargets() {
  const p = game.player;
  const ground = world.heightAt(p.s);
  const y = ground + (p.y - ground) * 0.4;
  const portrait = camera.aspect < 1;
  const dist = portrait ? 14 : 12;
  // A câmera fica em cima da trilha, atrás do jogador. Nas curvas fechadas a trilha anda muito
  // para o lado, então recua menos "morro abaixo" para manter a mesma distância de verdade.
  let back = dist;
  for (let i = 0; i < 4; i++) back *= dist / Math.hypot(back, centerX(level, p.s) - centerX(level, p.s - back));
  const here = centerX(level, p.s) + p.x * 0.6;
  camPos.set(centerX(level, p.s - back) + p.x * 0.5, y + (portrait ? 8.2 : 6.6), -p.s + back);
  // Olha um pouco adiante, seguindo a curva (também medido em distância de verdade).
  let ahead = 7;
  for (let i = 0; i < 4; i++) ahead *= 7 / Math.hypot(ahead, centerX(level, p.s + ahead) - centerX(level, p.s));
  camLook.set(here * 0.4 + centerX(level, p.s + ahead) * 0.6, y + 1.2, -p.s - ahead * 0.6);
  if (game.pugDrama > 0) {
    // close dramático no Ezio emburrado
    const X = centerX(level, game.pug.s) + game.pug.x, Y = world.heightAt(game.pug.s);
    camPos.set(X + 1.3, Y + 1.2, -(game.pug.s - 3));
    camLook.set(X, Y + 0.45, -game.pug.s);
  }
}
function snapCamera() {
  cameraTargets();
  camera.position.copy(camPos);
  camLookNow.copy(camLook);
  camera.lookAt(camLookNow);
}
const approach = (from, to, k) => from + (to - from) * k;
function smooth(view, target, k) {
  view.x = approach(view.x, target.x, k);
  view.s = approach(view.s, target.s, k);
  view.y = approach(view.y, target.y, k);
  let d = target.ry - view.ry;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  view.ry += d * k;
}

// ---------- cena do acampamento ----------
// [x, s relativo ao acampamento, direção]: sentados atrás da fogueira, virados para ela (e para a câmera)
const SEATS = { pai: [4.1, 0.9, 2.3], filho: [6.3, 0.9, -2.3], pug: [6.9, -0.5, -1.2] };
const DOORS = { pai: [-4.7, -1.0], filho: [-4.0, -1.3], pug: [-4.4, -0.8] };
const EXITS = { pai: [-0.8, 0.6], filho: [0.8, 0.6], pug: [1.8, 0.2] };
const ease = (k) => k * k * (3 - 2 * k);

// Cena de abertura: café da manhã na beira da estrada, no pé da montanha.
const OPEN_S = -8.6, OPEN_TALK = 5.2, OPEN_NOD = 7.8, OPEN_END = 11;
function startOpening() {
  opening = { t0: now(), said: '' };
  world.setOpening(true);
  $('hud').classList.add('cine');
  $('skip').hidden = false;
  chip('');
}
function endOpening() {
  opening = null;
  world.setOpening(false);
  $('hud').classList.remove('cine');
  $('skip').hidden = true;
  $('fade').classList.remove('on');
  snapCamera();
}
$('skip').addEventListener('click', () => { if (opening) opening.t0 = Math.min(opening.t0, now() - (OPEN_END - 0.6)); });
function openingFrame(t, dt) {
  const u = t - opening.t0, S = OPEN_S, ground = world.heightAt(0);
  const onLog = ground + 0.44;
  place(actors.pai, { x: -0.7, s: S, y: onLog, ry: Math.PI }, t, u > OPEN_TALK && u < OPEN_NOD + 0.3 ? 'talk' : 'eat');
  place(actors.filho, { x: 0.7, s: S, y: onLog, ry: Math.PI }, t, u > OPEN_NOD && u < OPEN_END - 0.7 ? 'nod' : 'eat');
  place(actors.pug, { x: 0.05, s: S - 1.1, y: ground, ry: Math.PI }, t, u > OPEN_NOD ? 'happy' : 'idle');
  const text = u < 0.4 ? '' : u < OPEN_TALK ? 'No pé da montanha… café da manhã ☀️🥪' : u < OPEN_NOD ? 'Papai: — E aí, João, vamos subir a montanha?' : 'João faz que sim com a cabeça 😄👍';
  if (text && opening.said !== text) { opening.said = text; banner(text, 3); }
  // a câmera chega devagar, com a montanha bem grande ao fundo
  const k = ease(Math.min(u / OPEN_END, 1)), far = camera.aspect < 1 ? 1.5 : 1;
  camPos.set(0.5 - 0.3 * k, ground + 2.5 - 0.8 * k, -(S - (12 - 4 * k) * far));
  camLook.set(0, ground + 5.5 - 1.2 * k, -(S + 30));
  const ck = 1 - Math.exp(-dt * 4);
  camera.position.lerp(camPos, ck);
  camLookNow.lerp(camLook, ck);
  camera.lookAt(camLookNow);
  world.update(game.time, S, { s: S, night: 0.16 * (1 - k), sun: 0.2 + k * 0.3, moon: -1, cooking: false, fire: 1 }, game.co);
  if (u > OPEN_END - 0.6) $('fade').classList.add('on');
  if (u > OPEN_END) endOpening();
}

// Cena final: os três sentados na fogueira do topo, vendo o sol se pôr atrás das montanhas.
const END_SEATS = { pai: [4.7, -2.3], filho: [5.8, -2.5], pug: [6.8, -2.1] };
const END_WALK = 2.4, END_SUNSET = 9, END_PANEL = 11.5;
function startEnding() {
  const withOther = game.connected && !!game.remote;
  ending = {
    t0: now(), s: level.camps[lastCamp].s, said: '', panel: false,
    from: { [game.me]: { ...game.player }, [other()]: withOther ? { ...game.remote.view } : null, pug: { ...game.pug } },
  };
  saveCamp(-1);
  $('hud').classList.add('cine');
  chip('');
  $('banner').hidden = true;
  bannerTimer = 0;
  play('summit');
}
function endingFrame(t, dt) {
  const u = t - ending.t0, cs = ending.s;
  for (const who of ['pai', 'filho']) if (!ending.from[who]) actors[who].visible = false;
  for (const who of ['pai', 'filho', 'pug']) {
    if (!ending.from[who]) continue;
    const seat = [END_SEATS[who][0], cs + END_SEATS[who][1]];
    if (u < END_WALK) walkTo(actors[who], ending.from[who], seat, u / END_WALK, t);
    else place(actors[who], { x: seat[0], s: seat[1], y: world.heightAt(seat[1]), ry: 0 }, t, who === 'pug' ? (u > END_PANEL ? 'sleep' : 'idle') : 'sit');
  }
  const text = u < END_WALK ? 'Chegamos ao topo! 🏔️' : u < END_WALK + 4.5 ? 'Que pôr do sol lindo… 🌅' : 'Papai, Filhinho e Ezio: juntos lá no alto ❤️';
  if (ending.said !== text) { ending.said = text; banner(text, 4); }
  if (u > END_PANEL && !ending.panel) { ending.panel = true; confetti(); show('p-summit'); }

  // Câmera atrás deles, olhando o pôr do sol por cima da fogueira.
  const y = world.heightAt(cs), far = camera.aspect < 1 ? 1.6 : 1;
  camPos.set(5.8, y + 2.4 * far, -(cs - 7 * far));
  camLook.set(3.8, y + 3.2, -(cs + 30));
  const ck = 1 - Math.exp(-dt * 2.5);
  camera.position.lerp(camPos, ck);
  camLookNow.lerp(camLook, ck);
  camera.lookAt(camLookNow);
  const k = Math.min(Math.max((u - END_WALK) / END_SUNSET, 0), 1);
  world.update(game.time, cs, { s: cs, night: k * 0.5, sun: 0.7 - k * 0.85, moon: -1, cooking: false, fire: 1.5 }, game.co);
}
function startCamping(index) {
  const withOther = game.connected && !!game.remote;
  camping = {
    index, s: level.camps[index].s, t0: now(), withOther, said: '', harvest: campHarvest(game.co, level, index),
    from: { [game.me]: { ...game.player }, [other()]: withOther ? { ...game.remote.view } : null, pug: { ...game.pug } },
  };
  $('hud').classList.add('cine');
  chip('');
}
function walkTo(actor, from, to, k, time) {
  const e = ease(Math.min(Math.max(k, 0), 1));
  const x = from.x + (to[0] - from.x) * e, s = from.s + (to[1] - from.s) * e;
  const moving = k > 0 && k < 1;
  place(actor, { x, s, y: world.heightAt(s), ry: Math.atan2(to[0] - from.x, to[1] - from.s) }, time, moving ? 'run' : 'idle');
}
function say(text) {
  if (camping.said === text) return;
  camping.said = text;
  banner(text, 3);
}
// Desenha um quadro da cena; devolve false quando ela acabou.
function campFrame(t, dt) {
  const u = t - camping.t0;
  const ph = campPhase(u);
  const cs = camping.s;
  const abs = (table, who) => [table[who][0], cs + table[who][1]];
  const cast = ['pai', 'filho', 'pug'].filter((who) => camping.from[who]);
  for (const who of ['pai', 'filho']) if (!camping.from[who]) actors[who].visible = false;

  for (const who of cast) {
    const actor = actors[who];
    const seat = abs(SEATS, who), door = abs(DOORS, who), exit = abs(EXITS, who);
    const seated = { x: seat[0], s: seat[1], y: world.heightAt(seat[1]), ry: SEATS[who][2] };
    const atDoor = { x: door[0], s: door[1] };
    if (ph.phase === 'walk') walkTo(actor, camping.from[who], seat, ph.k * 1.15, t);
    else if (ph.phase === 'cook') place(actor, seated, t, who === 'pug' ? 'happy' : 'sit');
    else if (ph.phase === 'tent') walkTo(actor, seated, door, ph.k * 1.15, t);
    else if (ph.phase === 'night' || (ph.phase === 'dawn' && ph.k < 0.45)) {
      actor.visible = false; // todos dentro da barraca, o Ezio também
    } else walkTo(actor, atDoor, exit, (ph.k - 0.45) / 0.5, t);
  }
  if (ph.phase === 'walk') say(`Acampamento ${camping.index + 1}! 🏕️`);
  else if (ph.phase === 'cook') {
    const h = camping.harvest;
    say(h.fruta + h.espeto ? `Hora do jantar! 🔥${h.espeto ? `  🍢 ${h.espeto}` : ''}${h.fruta ? `  🍎 ${h.fruta}` : ''}` : 'Sem comida hoje… só um chazinho 🍵');
  }
  else if (ph.phase === 'tent') say('Hora de dormir… 🌙');
  else if (ph.phase === 'night') say('Zzz… 💤');
  else if (ph.phase === 'dawn' && ph.k > 0.45) say('Bom dia! ☀️');

  // Câmera de cinema: vê a fogueira e a barraca.
  const y = world.heightAt(cs), portrait = camera.aspect < 1;
  const far = portrait ? 1.7 : 1;
  if (ph.phase === 'walk' || ph.phase === 'cook') {
    camPos.set(6.6, y + 2.6 * far, -cs + 6.5 * far); // perto da fogueira
    camLook.set(5.2, y + 1.0, -cs);
  } else {
    camPos.set(-1.5, y + 3.2 * far, -cs + 9 * far); // barraca, com o céu aparecendo
    camLook.set(-3.6, y + 2.2, -cs - 1);
  }
  const ck = 1 - Math.exp(-dt * 3);
  camera.position.lerp(camPos, ck);
  camLookNow.lerp(camLook, ck);
  camera.lookAt(camLookNow);
  world.update(game.time, cs, { s: cs, night: ph.night, sun: ph.sun, moon: ph.moon, cooking: ph.phase === 'cook', fire: 1 + Math.min(camping.harvest.lenha, 5) * 0.22 }, game.co);

  if (ph.phase !== 'done') return true;
  // Acordaram: cada um volta para a trilha e o jogo continua.
  const p = game.player, exit = abs(EXITS, game.me);
  Object.assign(p, { x: exit[0], s: exit[1], y: world.heightAt(exit[1]), vy: 0, onGround: true, stun: 0, ry: 0 });
  const pugExit = abs(EXITS, 'pug');
  Object.assign(game.pug, { x: pugExit[0], s: pugExit[1], y: world.heightAt(pugExit[1]) });
  if (game.remote) Object.assign(game.remote.view, { x: game.remote.x, s: game.remote.s, y: game.remote.y });
  campDone = camping.index;
  camping = null;
  $('hud').classList.remove('cine');
  play('bark');
  return false;
}

// ---------- caverna dos zumbis (primeira pessoa) ----------
// Árvores caídas fecham a trilha depois do 1º acampamento: o caminho é pela caverna, que sai logo depois delas.
let inCave = null;
const zone = (o) => !!o && Math.abs(o.s - level.cave.s) < 1.5 && o.x < -2.1;
// 'go' = entrar agora, 'wait' = esperando o parceiro na entrada, 'near' = a caverna está ali, '' = nada
function caveDoor() {
  const p = game.player;
  if (!level.cave || p.camp !== 0 || campDone < 0 || p.down > 0) return '';
  if (zone(p)) return !duo() || game.remote.k === 1 || zone(game.remote.view) ? 'go' : 'wait';
  return p.s > level.cave.s - 7 && p.s < level.cave.fallenS + 0.5 ? 'near' : '';
}
function enterCave() {
  const st = newCaveState();
  st.x = game.me === 'pai' ? -0.6 : 0.6;
  inCave = { st, ry: 0, pug: { x: 0.9, s: 0.2, y: 0, ry: 0, anim: 'run' }, leaving: 0, barkT: 0, groanT: 0, dripT: 1, scare: 0, warned: false };
  cave3d.scene.add(actors.pug, actors[other()]);
  $('hud').classList.add('cave');
  input.setLookMode(true);
  setTimeout(() => { if (inCave && !inCave.looked) banner('Arraste o 📷 para olhar em volta 👀', 2.5); }, 3300);
  $('fade').classList.add('on');
  setTimeout(() => $('fade').classList.remove('on'), 350);
  play('groan');
  banner('Caverna dos zumbis! 🧟 Desviem deles!', 3);
}
function leaveCave() {
  // sai por outra boca de caverna, logo depois das árvores caídas
  const out = level.cave.exitS + 1.5;
  scene.add(actors.pug, actors[other()]);
  Object.assign(game.player, { x: game.me === 'pai' ? -1.6 : -0.6, s: out, y: world.heightAt(out), vy: 0, onGround: true, down: 0, stun: 0, ry: 0, wet: 0 });
  Object.assign(game.pug, { x: -1.1, s: out + 1, y: world.heightAt(out + 1) });
  if (game.remote) Object.assign(game.remote.view, game.remote);
  inCave = null;
  $('hud').classList.remove('cave');
  input.setLookMode(false);
  $('fade').classList.remove('on', 'red');
  chip('');
  updateBag();
  snapCamera();
  play('camp');
  banner('Saíram da caverna! 🌄 Ufa, passamos as árvores caídas!', 3);
}
function caveFrame(t, dt) {
  if (game.connected && t - lastHeard > SILENCE_LIMIT) onNetClose();
  const c = inCave, st = c.st;
  const inp = game.paused || c.leaving ? { mx: 0, my: 0, jump: false, lookX: 0, lookY: 0 } : input.read();
  if (inp.mx || inp.my) $('hint').classList.add('gone');
  // câmera: arrastando, olha para os lados e para trás; soltando, volta devagar para a frente
  if (inp.lookX || inp.lookY) c.looked = true;
  const ek = Math.min(1, dt * 7);
  c.yaw = (c.yaw || 0) + ((inp.lookX || 0) * Math.PI - (c.yaw || 0)) * ek;
  c.pitch = (c.pitch || 0) + ((inp.lookY || 0) * 0.45 - (c.pitch || 0)) * ek;
  const mate = duo() && game.remote.k === 1 ? game.remote.view : null;
  if (mate) smooth(mate, game.remote, 1 - Math.exp(-dt * 12));
  const events = game.paused ? [] : stepCave(st, inp, dt, game.time, mate ? [mate] : []);
  c.scare = Math.max(0, c.scare - dt);
  c.groanT -= dt;
  for (const e of events) {
    if (e === 'caught') {
      play('scare');
      c.scare = 0.6;
      $('fade').classList.add('on', 'red');
      setTimeout(() => $('fade').classList.remove('on', 'red'), 260);
      banner('Um zumbi pegou você! 🧟 Voltando um pouquinho…', 2.2);
    } else if (e === 'groan' && c.groanT <= 0) { play('groan'); c.groanT = 2.5; }
    else if (e === 'exit') play('item');
  }
  const moving = Math.hypot(inp.mx, inp.my) > 0.1 && st.stun <= 0;
  if (moving) c.ry = Math.atan2(inp.mx, Math.max(inp.my, 0.2));
  anim = moving ? 'run' : 'idle';
  // Ezio vai um pouquinho na frente, farejando; late quando tem zumbi perto
  const pug = c.pug, target = { x: Math.max(-1.6, Math.min(1.6, st.x + (st.x > 0 ? -1.3 : 1.3))), s: Math.min(CAVE_LEN, st.s + 3.4) };
  const dx = target.x - pug.x, ds = target.s - pug.s, d = Math.hypot(dx, ds);
  if (d > 0.2) { const k = Math.min(1, (6 * dt) / d); pug.x += dx * k; pug.s += ds * k; pug.ry = Math.atan2(dx, ds); }
  if (pug.s < st.s - 6) { pug.s = st.s + 1; pug.x = target.x; } // voltou para o começo: o Ezio vem junto
  const zNear = st.zombies.some((z) => Math.hypot(z.x - st.x, z.s - st.s) < ZOMBIE_SEE);
  c.barkT -= dt;
  pug.anim = zNear ? 'stubborn' : d > 0.3 ? 'run' : 'idle';
  if (zNear) {
    pug.ry = 0;
    if (c.barkT <= 0) { play('bark'); c.barkT = 1.6; }
    if (!c.warned) { c.warned = true; banner('O Ezio está latindo: zumbi perto! 🐶🧟', 2); }
  }
  // pingos ecoando
  if ((c.dripT -= dt) <= 0) { play('drip'); c.dripT = 0.9 + Math.random() * 1.6; }
  cave3d.place(actors.pug, pug, t, pug.anim);
  if (mate) cave3d.place(actors[other()], { ...mate, y: 0 }, t, game.remote.a);
  else actors[other()].visible = false;
  // saída: em dupla, espera o outro chegar também
  if (st.done) {
    const mateOut = !duo() || game.remote.k !== 1 || game.remote.s >= CAVE_LEN - 1;
    if (!mateOut) chip(`Esperando o ${partnerName()} sair da caverna… 🕳️`);
    else if (!c.leaving) { c.leaving = t; $('fade').classList.add('on'); }
  } else chip(`Caverna dos zumbis 🧟 · ${Math.round((st.s / CAVE_LEN) * 100)}% do caminho`);
  sendState(dt);
  if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('banner').hidden = true;
  cave3d.update(game.time, st, game.me === 'pai' ? 1.55 : 1.1, moving ? 1 : 0, c.scare, c.yaw, c.pitch);
  if (c.leaving && t - c.leaving > 0.7) leaveCave();
}
Object.defineProperty(game, 'cave', { get: () => inCave });

// ---------- chameguinho: pertinho do outro, um abraço (sozinho, um carinho no Ezio) ----------
const HUG_TIME = 2.4, HUG_RANGE_NEAR = 2.3;
function hugBuddy() {
  const p = game.player;
  if (inCave || camping || ending || opening || p.down > 0 || !p.onGround) return null;
  if (duo()) {
    const m = game.remote.view;
    return !game.remote.k && game.remote.a !== 'sit' && Math.hypot(m.x - p.x, m.s - p.s) < HUG_RANGE_NEAR ? m : null;
  }
  return Math.hypot(game.pug.x - p.x, game.pug.s - p.s) < HUG_RANGE_NEAR ? game.pug : null;
}
function startHug() {
  if (!hugBuddy() || (game.hugT || 0) > 0) return;
  game.hugT = HUG_TIME;
  play('hug');
  banner(duo() ? 'Chameguinho! 🤗❤️' : 'Carinho no Ezio! 🐶❤️', 1.8);
  hearts.t = 0;
}
on('hug', startHug);
window.addEventListener('keydown', (e) => { if (e.code === 'KeyH' && game.mode !== 'menu') startHug(); });
// coraçõezinhos subindo em cima do abraço
const hearts = new THREE.Group();
hearts.t = 99;
{
  const red = new THREE.MeshBasicMaterial({ color: 0xff4f7a });
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Group();
    for (const sx of [-0.09, 0.09]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), red); b.position.set(sx, 0.05, 0); h.add(b); }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.24, 8), red);
    tip.rotation.z = Math.PI;
    tip.position.y = -0.1;
    h.add(tip);
    hearts.add(h);
  }
  hearts.visible = false;
  scene.add(hearts);
}

let last = now();
function frame() {
  requestAnimationFrame(frame);
  const t = now();
  let dt = Math.min(Math.max(t - last, 0), 0.25);
  last = t;
  game.time = game.mode === 'guest' && game.connected ? Math.max(0, t + clockOffset) : t;

  if (game.mode === 'menu' || $('hud').hidden) {
    // Vitrine: os três parados no começo da trilha.
    const y = world.heightAt(2);
    place(actors.pai, { x: -1, s: 2, y, ry: Math.PI }, t, 'idle');
    place(actors.filho, { x: 0.3, s: 2.2, y: world.heightAt(2.2), ry: Math.PI }, t, 'happy');
    place(actors.pug, { x: 1.5, s: 2.6, y: world.heightAt(2.6), ry: Math.PI + 0.4 }, t, 'idle');
    const portrait = camera.aspect < 1;
    // O painel fica à direita (deitado) ou em cima (em pé); os bonecos aparecem no espaço livre.
    camera.position.set((portrait ? 0.2 : 1.6) + Math.sin(t * 0.3) * 0.5, y + 1.7, portrait ? 6.5 : 3.6);
    camera.lookAt(portrait ? 0.2 : 2.3, y + (portrait ? 2.6 : 1.0), -2);
    world.update(game.time, 0, null, game.co);
    renderer.render(scene, camera);
    return;
  }

  const p = game.player;
  // Acampar: sozinho ao chegar; em dupla, quando os dois chegaram.
  const otherCamp = game.connected && game.remote ? game.remote.c : null;
  if (!camping && !game.paused) {
    const index = campToPlay(p.camp, otherCamp, campDone, lastCamp);
    let wait = '';
    if (p.camp > campDone && p.camp < lastCamp) {
      // Para acampar: lenha para a fogueira, e todo mundo no acampamento.
      const missing = WOOD_NEED - campHarvest(game.co, level, p.camp).lenha;
      const at = level.camps[p.camp].s - 3;
      const mateS = game.connected && game.remote ? game.remote.view.s : Infinity;
      if (missing > 0) wait = `Falta${missing > 1 ? 'm' : ''} ${missing} lenha${missing > 1 ? 's' : ''} para a fogueira 🪵 Voltem para buscar!`;
      else if (index < 0) wait = 'Esperando o ' + (other() === 'pai' ? 'Papai' : 'Filhinho') + ' para acampar…';
      else if (p.s < at || mateS < at) wait = 'Lenha completa! Todos para o acampamento 🏕️';
      else startCamping(index);
    } else if (p.camp === lastCamp && !ending && !endingDone) {
      // No topo: a cena final começa quando todos chegaram.
      if (otherCamp === null || otherCamp === lastCamp) startEnding();
      else wait = 'Esperando o ' + (other() === 'pai' ? 'Papai' : 'Filhinho') + ' no topo… 🏔️';
    }
    const door = caveDoor();
    if (!wait && door === 'wait') wait = `Esperando o ${partnerName()} na entrada da caverna… 🕳️`;
    else if (!wait && door === 'near' && game.treeFall === null) wait = 'Uma caverna! 🕳️🧟';
    else if (!wait && door === 'near') wait = duo() ? 'Árvores caídas no caminho! 🌲 Entrem os dois juntos na caverna, à esquerda 🕳️' : 'Árvores caídas no caminho! 🌲 Entre na caverna, à esquerda 🕳️';
    const nextWell = level.wells.find((w) => !game.co.drunk.has(w.id) && Math.abs(w.s - p.s) < 6);
    if (!wait && nextWell) wait = (game.co.drinkT[nextWell.id] || 0) > 0 ? 'Bebendo água… 💧' : duo() ? 'Um pocinho! Os dois pertinho dele para beber 💧' : 'Um pocinho! Chegue pertinho para beber 💧';
    if (!wait && game.co.drunk.size < level.wells.length && p.s > level.summit - 16) wait = `Antes do topo, bebam água nos ${level.wells.length} pocinhos 💧 (${game.co.drunk.size}/${level.wells.length})`;
    if (!wait && inFart(game.co, p)) wait = 'Que fedor! Saiam da fumaça verde 🤢💨';
    else if (!wait && game.co.fart !== null && game.co.fart > 0) wait = 'O Ezio vai soltar um pum! Saiam de perto 💨';
    if (!wait && game.co.pee !== null) wait = game.co.peeT < PEE_TIME ? 'O Ezio está fazendo xixi na árvore… 🌳' : game.co.fetchT > 0 ? 'Buscando o Ezio… 🐶' : 'O Ezio empacou na árvore! Vão lá buscar 🌳🐶';
    const anchorG = level.gates.find((g) => g.rapel && !game.co.open.has(g.id) && (game.co.anchor[g.id] || 0) > 0);
    if (!wait && anchorG) {
      const k = Math.round((game.co.anchor[anchorG.id] / ANCHOR_TIME) * 6);
      wait = `Prendendo a âncora… ⚓ ${'▮'.repeat(k)}${'▯'.repeat(6 - k)}`;
    }
    if (!wait && game.co.stuck !== null) {
      const co = game.co, treats = treatsLeft(co, level, stageAt(level, level.pugStops[co.stuck].s));
      const bar = '▮'.repeat(Math.round((co.feedT / FEED_TIME) * 6)) + '▯'.repeat(6 - Math.round((co.feedT / FEED_TIME) * 6));
      wait = co.feedT > 0 ? `Convencendo o Ezio… 🍢 ${bar}`
        : co.stuckT < MIN_STUCK ? 'O Ezio está muito bravo 😤🐶'
        : treats > 0 ? 'Fiquem pertinho do Ezio com o espetinho 🍢'
        : 'Sem espetinho! Procurem um 🍢 pela trilha';
    }
    if (wait) { if (!game.mismatch) chip(wait); waitingChip = true; }
    else if (waitingChip) { if (!game.mismatch) chip(''); waitingChip = false; }
  }
  if (opening) {
    if (game.connected && t - lastHeard > SILENCE_LIMIT) onNetClose();
    sendState(dt);
    if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('banner').hidden = true;
    openingFrame(t, dt);
    renderer.render(scene, camera);
    return;
  }
  if (ending) {
    if (game.connected && t - lastHeard > SILENCE_LIMIT) onNetClose();
    sendState(dt);
    if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('banner').hidden = true;
    endingFrame(t, dt);
    renderer.render(scene, camera);
    return;
  }
  if (camping) {
    if (game.connected && t - lastHeard > SILENCE_LIMIT) onNetClose();
    sendState(dt);
    $('dot-me').style.left = (p.s / level.length) * 100 + '%';
    if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('banner').hidden = true;
    campFrame(t, dt);
    renderer.render(scene, camera);
    return;
  }
  if (!inCave && !game.paused && caveDoor() === 'go') enterCave();
  if (inCave) {
    caveFrame(t, dt);
    renderer.render(cave3d.scene, cave3d.camera);
    return;
  }
  // Árvores caindo: quando alguém chega perto, elas desabam e fecham a trilha (aí, só pela caverna).
  if (level.cave) {
    const fs = level.cave.fallenS;
    const coming = (o) => !!o && o.s > fs - 7 && o.s < fs + 1;
    if (game.treeFall === null || game.treeFall === undefined) {
      if (p.s > fs + 1) game.treeFall = Infinity; // começou mais adiante: já estão caídas
      else if (coming(p) || (duo() && !game.remote.k && coming(game.remote.view))) {
        game.treeFall = 0;
        play('creak');
        banner('Cuidado! As árvores estão caindo! 🌲💥', 2);
      }
    } else if (game.treeFall < 9) {
      const before = game.treeFall;
      game.treeFall += dt;
      if (before < 1.15 && game.treeFall >= 1.15) { play('crash'); game.treeShake = 0.6; }
      if (before < 2.2 && game.treeFall >= 2.2) banner('O caminho fechou! Entrem na caverna 🕳️', 3);
    }
    world.setTreeFall(game.treeFall ?? null);
  }
  game.treeShake = Math.max(0, (game.treeShake || 0) - dt);
  // Avalanche chegando e os dois juntinhos: cavam um buraco e ficam lá até ela passar.
  {
    const a = game.co.aval;
    const buddy = duo() ? (game.remote.a === 'sit' ? null : game.remote.view) : game.pug;
    if (a === null) game.hiding = false;
    else if (!game.hiding && a < DIG_AT && a > 0 && p.down <= 0 && p.onGround && avalSafe(p, buddy)) {
      game.hiding = true;
      play('bump');
      banner('Cavem um buraco! ⛏️', 1.4);
    }
    // Ventania chegando e os dois juntinhos: o Papai monta uma barraca rápida e se escondem dentro.
    const w = game.co.wind;
    if (w === null) game.shelter = false;
    else if (!game.shelter && w < WIND_BUILD && w > 0 && p.down <= 0 && p.onGround && avalSafe(p, buddy)) {
      game.shelter = true;
      game.shelterAt = buddy ? { x: (p.x + buddy.x) / 2, s: (p.s + buddy.s) / 2 } : { x: p.x, s: p.s };
      play('bump');
      banner(game.me === 'pai' ? 'Monte a barraca rápido! ⛺' : duo() ? 'O Papai está montando a barraca! ⛺' : 'Monte a barraca rápido! ⛺', 1.6);
    }
  }
  game.cuddle = Math.max(0, (game.cuddle || 0) - dt);
  game.pugDrama = Math.max(0, (game.pugDrama || 0) - dt);
  if (game.co.stuck !== null && (game.barkT = (game.barkT || 0) - dt) <= 0) { play('bark'); game.barkT = 2.4; }
  game.hugT = Math.max(0, (game.hugT || 0) - dt);
  // Papai: o Filhinho pulou nas mãos dele no paredão do rapel → segura pelos pés e arremessa
  const remoteA = duo() ? game.remote.a : null;
  if (game.lastRemoteA === 'held' && remoteA !== 'held') game.throwT = 0.7;
  game.lastRemoteA = remoteA;
  game.throwT = Math.max(0, (game.throwT || 0) - dt);
  const throwing = game.me === 'pai' && duo() && (remoteA === 'held' || game.throwT > 0) && Math.hypot(game.remote.view.x - p.x, game.remote.view.s - p.s) < 3;
  // o outro começou um abraço pertinho de mim: abraço junto
  if (duo() && game.remote.a === 'hug' && game.hugT <= 0 && !game.hugSeen && hugBuddy()) startHug();
  game.hugSeen = duo() && game.remote.a === 'hug';
  $('hug').classList.toggle('near', !!hugBuddy());
  const inp = game.paused || game.hiding || game.shelter || game.cuddle > 0 || game.pugDrama > 0 || game.hugT > 0 || throwing || game.lift || (game.treeFall !== null && game.treeFall < 1.6) ? { mx: 0, my: 0, jump: false } : input.read();
  if (inp.mx || inp.my) $('hint').classList.add('gone');
  const events = [];
  const co = game.co;
  const mate = duo() ? { x: game.remote.view.x, s: game.remote.view.s, y: game.remote.view.y, down: game.remote.a === 'sit' ? 1 : 0 } : null;
  const coopCtx = {
    open: co.open, held: co.held,
    speed: (co.fast > 0 ? FAST_SPEED : 1) * (inFart(co, p) ? FART_SLOW : 1), // na fumaça do pum, mão no nariz: quase não anda
    limit: Math.min(game.co.drunk.size < level.wells.length ? level.summit - 6 : Infinity, p.camp > campDone && p.camp < lastCamp ? level.camps[p.camp].s + 4 : Infinity, co.stuck !== null ? level.pugStops[co.stuck].s + LEASH : Infinity, co.pee !== null ? level.peeSpots[co.pee].s + LEASH : Infinity), // em dupla só o parceiro levanta quem caiu; sozinho, o Ezio
    // se os dois caíram, o Ezio vem socorrer
    helpers: mate ? (mate.down > 0 ? [game.pug] : [mate]) : [game.pug],
    // escadinha: o Filhinho pula mais alto quando está pertinho do Papai
    boost: game.me === 'filho' && !!mate && mate.down <= 0 && Math.hypot(mate.x - p.x, mate.s - p.s) < 1.5 && Math.abs(mate.y - p.y) < 1,
  };
  // Arremesso do Papai (paredão do rapel): o Filhinho pula pertinho dele, o Papai pega pelos pés e joga lá para cima.
  const rapelWall = level.gates.find((g) => g.rapel && !co.open.has(g.id) && p.s > g.wall - 3 && p.s < g.wall && p.y < world.heightAt(g.wall) - 0.5);
  const mateClose = !!mate && mate.down <= 0 && Math.hypot(mate.x - p.x, mate.s - p.s) < 1.7 && Math.abs(mate.y - p.y) < 1;
  if (game.me === 'filho' && !game.lift && !game.paused && inp.jump && p.onGround && p.down <= 0 && mateClose && rapelWall) {
    game.lift = { t: 0, x: p.x, s: p.s, y: p.y, wall: rapelWall.wall };
    banner('Papai, me joga! 🤾', 1.4);
    play('bump');
  }
  if (game.lift && (!mate || game.paused)) game.lift = null;
  const lifting = !!game.lift;
  if (lifting) {
    const L = game.lift;
    L.t += dt;
    const k = Math.min(1, L.t / 0.8), e = k * k * (3 - 2 * k);
    const hx = mate.x, hs = Math.min(mate.s + 0.4, L.wall - 0.45);
    Object.assign(p, { x: L.x + (hx - L.x) * e, s: L.s + (hs - L.s) * e, y: L.y + 0.25 + 1.05 * e, vy: 0, onGround: true });
    if (L.t >= 0.8) {
      // lá vai!
      Object.assign(p, { vy: THROW_V, onGround: false });
      game.lift = null;
      game.fly = 1.5;
      play('boost');
      banner('Uaaau! 🚀', 1.2);
    }
  }
  game.fly = Math.max(0, (game.fly || 0) - dt);
  const flyInp = game.fly > 0 ? { ...inp, my: Math.max(inp.my, 0.9), jump: false } : inp; // no ar, vai para cima da parede
  for (let left = game.paused || lifting ? 0 : dt; left > 1e-6; left -= MAX_DT) {
    const steer = flyInp; // para frente = seguir a trilha, mesmo nas curvas
    events.push(...stepPlayer(p, steer, Math.min(left, MAX_DT), level, game.time, coopCtx));
  }
  if (!game.paused) {
    co.stopSeed = stopSeed();
    events.push(...stepCoop(co, [p, mate], game.pug, dt, level));
    events.push(...stepAvalanche(co, p, dt, level, Math.random, game.mode !== 'guest'));
    events.push(...stepFart(co, [p, mate], game.pug, dt, level, Math.random, game.mode !== 'guest'));
  }
  handle(events);
  // quem está pertinho do parceiro caído faz carinho nele
  const facing = (from, to) => Math.atan2(to.x - from.x, to.s - from.s);
  const petting = !!mate && mate.down > 0 && p.down <= 0 && game.cuddle <= 0 && Math.hypot(mate.x - p.x, mate.s - p.s) < 2;
  if (petting) p.ry = facing(p, mate);
  const tentK = co.wind === null ? 0 : Math.max(0, Math.min(1, (WIND_BUILD - co.wind) / 1.4, (co.wind + WIND_GUST) / 0.5));
  const builder = game.me === 'pai' || !duo();
  const feeding = co.feedT > 0 && Math.hypot(game.pug.x - p.x, game.pug.s - p.s) < 1.9;
  if (feeding) p.ry = facing(p, game.pug);
  const chase = game.co.pugAway !== null ? level.gates[game.co.pugAway] : null;
  // na última fuga, eles chamam o Ezio (só o aviso, sem gesto de braço)
  const lastCall = !!chase && game.co.pugHop === chase.spots.length - 1 && game.co.callT > 0;
  if (lastCall && !game.wasCalling) banner('Vem, Ezio! 👋🐶', 1.6);
  game.wasCalling = lastCall;
  // paredão: prendendo a âncora lá em cima, ou subindo pela corda (os 2 últimos degraus são de rapel)
  const anchoring = level.gates.some((g) => g.rapel && !co.open.has(g.id) && (co.anchor[g.id] || 0) > 0 && p.s >= g.wall
    && Math.hypot(p.x - g.spot.x, p.s - g.spot.s) < 1.3 && p.y >= world.heightAt(g.wall) - 0.1);
  if (anchoring) p.ry = Math.PI;
  const wallG = p.climbing ? level.gates.find((g) => g.kind === 'degrau' && Math.abs(p.s - g.wall) < 1) : null;
  if (wallG) p.ry = 0;
  const drinking = level.wells.some((w) => (co.drinkT[w.id] || 0) > 0 && Math.hypot(w.x - p.x, w.s - p.s) < 2.3);
  const stinky = inFart(co, p) && p.down <= 0 && p.onGround;
  const hugging = game.hugT > 0 && p.down <= 0;
  if (hugging) {
    // chega bem pertinho e fica de frente para o outro
    const buddy = duo() ? game.remote.view : game.pug;
    const d = Math.hypot(buddy.x - p.x, buddy.s - p.s);
    const want = duo() ? 0.62 : 0.9;
    if (d > want + 0.02) { const k = Math.min(1, dt * 4) * (d - want) / d; p.x += (buddy.x - p.x) * k; p.s += (buddy.s - p.s) * k; }
    p.ry = facing(p, buddy);
    hearts.position.set(centerX(level, (p.s + buddy.s) / 2) + (p.x + buddy.x) / 2, world.heightAt(p.s) + 2.1, -(p.s + buddy.s) / 2);
  }
  if (throwing) p.ry = 0;
  anim = lifting ? 'held' : game.fly > 0 && !p.onGround ? 'flip' : throwing ? (remoteA === 'held' ? 'lift' : 'throw') : hugging ? (duo() ? 'hug' : 'pet') : wallG ? (wallG.rapel ? 'rapel' : 'climb') : anchoring ? 'anchor' : drinking && p.down <= 0 ? 'drink' : feeding && p.down <= 0 ? 'pet' : game.shelter ? (tentK >= 0.98 ? 'tent' : builder ? 'build' : 'sit') : game.hiding ? (co.aval > 0.7 ? 'dig' : 'hide') : p.stun > 0 ? 'ouch' : p.down > 0 || game.cuddle > 0 ? 'sit' : petting ? 'pet' : stinky ? 'stink' : !p.onGround ? 'jump' : Math.hypot(inp.mx, inp.my) > 0.1 ? 'run' : p.camp === lastCamp ? 'happy' : 'idle';
  const holeK = co.aval === null ? 0 : Math.max(0, Math.min(1, (DIG_AT - co.aval) / 1.1, (co.aval + 2.5) / 0.5));
  co.holes = [];
  co.shelters = game.shelter ? [{ ...game.shelterAt, k: tentK }] : [];
  const inHole = (actor, st, a, shown) => {
    place(actor, st, t, a === 'hide' || a === 'tent' ? 'sit' : shown);
    if (a === 'tent') actor.visible = false; // dentro da barraca
    if ((a === 'build' || a === 'tent') && !co.shelters.length) co.shelters.push({ x: st.x, s: st.s, k: a === 'tent' ? 1 : tentK });
    if (a !== 'dig' && a !== 'hide') return;
    actor.position.y -= holeK * 1.15;
    co.holes.push({ x: st.x, s: st.s, k: holeK });
  };
  inHole(actors[game.me], p, anim, anim);

  // O outro jogador.
  const k = 1 - Math.exp(-dt * 12);
  if (game.connected && game.remote && !game.remote.k) {
    smooth(game.remote.view, game.remote, k);
    inHole(actors[other()], game.remote.view, game.remote.a, game.remote.a);
  } else {
    actors[other()].visible = false;
  }
  if (game.connected && t - lastHeard > SILENCE_LIMIT) onNetClose();

  // O Ezio: quem criou a sala cuida dele; o convidado só mostra.
  if (game.mode === 'guest' && game.connected && game.pugTarget) {
    smooth(game.pug, game.pugTarget, k);
    game.pug.anim = game.pugTarget.a;
  } else if (!game.paused) {
    stepPug(game.pug, [p, game.connected ? game.remote : null], dt, level, co.pugJob);
    // o Ezio lambe quem está sentado no chão pertinho dele
    const sad = [p.down > 0 || game.cuddle > 0 ? p : null, mate && mate.down > 0 ? mate : null].find((who) => who && Math.hypot(who.x - game.pug.x, who.s - game.pug.s) < 1.9);
    if (sad) { game.pug.anim = 'lick'; game.pug.ry = facing(game.pug, sad); }
    // empacado: senta emburrado olhando para vocês; depois de comer, pula de alegria
    const peeSpot = co.pee !== null ? level.peeSpots[co.pee] : null;
    if (co.party > 0) game.pug.anim = 'happy';
    else if (co.fart !== null && co.fart > -0.8 && !sad) game.pug.anim = 'fart';
    else if (peeSpot && Math.hypot(game.pug.x - peeSpot.x, game.pug.s - peeSpot.s) < 0.6) {
      // xixi com a perna levantada para o lado da árvore; depois fica empacado ali
      game.pug.anim = co.peeT < PEE_TIME ? 'pee' : 'stubborn';
      game.pug.ry = co.peeT < PEE_TIME ? (peeSpot.treeX > 0 ? Math.PI : 0) : facing(game.pug, p); // a perna levantada fica virada para a árvore
    }
    else if (co.stuck !== null && Math.hypot(game.pug.x - level.pugStops[co.stuck].x, game.pug.s - level.pugStops[co.stuck].s) < 1.5) {
      game.pug.anim = 'stubborn';
      game.pug.ry = facing(game.pug, p);
    }
  }
  if (game.hugT > 0 && !duo()) { game.pug.anim = 'lick'; game.pug.ry = facing(game.pug, p); }
  hearts.t += dt;
  hearts.visible = hearts.t < HUG_TIME;
  hearts.children.forEach((h, i) => {
    const u = hearts.t - i * 0.35;
    h.visible = u > 0;
    h.position.set(Math.sin(u * 3 + i * 2) * 0.35, u * 0.6, 0);
    h.scale.setScalar(Math.max(0.01, Math.min(1, u * 3) * (1 - Math.max(0, u - 1.4))));
    h.lookAt(camera.position);
  });
  // o Ezio se esconde junto no buraco de quem está pertinho
  const pugHides = (game.hiding || (game.connected && game.remote && (game.remote.a === 'dig' || game.remote.a === 'hide'))) && avalSafe(game.pug, p);
  place(actors.pug, game.pug, t, pugHides ? 'sleep' : game.pug.anim);
  if (pugHides) { actors.pug.position.y -= holeK * 0.9; if (!duo()) co.holes.push({ x: game.pug.x, s: game.pug.s, k: holeK }); }
  // e entra na barraca da ventania se estiver pertinho
  const tentUp = co.shelters[0];
  if (tentUp && tentUp.k >= 0.98 && Math.hypot(tentUp.x - game.pug.x, tentUp.s - game.pug.s) < 2.4) actors.pug.visible = false;

  sendState(dt);

  // HUD
  $('dot-me').style.left = (p.s / level.length) * 100 + '%';
  if (game.connected && game.remote) $('dot-other').style.left = ((game.remote.k ? level.cave.s : game.remote.s) / level.length) * 100 + '%';
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) $('banner').hidden = true;
  }

  cameraTargets();
  const ck = 1 - Math.exp(-dt * 6);
  camera.position.lerp(camPos, ck);
  camLookNow.lerp(camLook, ck);
  camera.lookAt(camLookNow);
  if (co.wind !== null && co.wind <= 0) {
    // a rajada sacode a câmera
    camera.position.x += (Math.random() - 0.5) * 0.25;
    camera.position.y += (Math.random() - 0.5) * 0.12;
  }
  if (game.treeShake > 0) {
    // as árvores batem no chão: tudo treme
    camera.position.x += (Math.random() - 0.5) * 0.35 * game.treeShake;
    camera.position.y += (Math.random() - 0.5) * 0.25 * game.treeShake;
  }
  if (co.aval !== null) {
    // o chão treme, cada vez mais forte até a neve chegar
    const k = 0.05 + 0.2 * Math.max(0, 1 - Math.abs(co.aval) / 4);
    camera.position.x += (Math.random() - 0.5) * k;
    camera.position.y += (Math.random() - 0.5) * k;
  }
  world.update(game.time, p.s, null, co);
  renderer.render(scene, camera);
}

$('version').textContent = 'versão ' + VERSION;
$('version').classList.toggle('old', String(VERSION) !== document.documentElement.dataset.v);
refreshMenu();
show('p-main');
frame();
