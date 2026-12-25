// O jogo chega fechado em cofre.bin. Quem digitou a senha neste aparelho tem a chave; aqui os arquivos são abertos e entregues ao navegador.
// O nome da memória é o mesmo dos outros jogos do site, porque cada um apaga as memórias de nome diferente.
const CACHE = 'jogo-v2', RAIZ = new URL('../', self.registration.scope).href, CASA = self.registration.scope, COFRE = CASA + 'cofre.bin';
const FORA = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'cofre.bin', '../vendor/three.module.js', '../vendor/three.core.js', '../vendor/peerjs.min.js'].map((u) => new URL(u, CASA).href);
let aberto = null;
const chave = () => new Promise((ok) => { const r = indexedDB.open('estrelas-chave', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onerror = () => ok(null); r.onsuccess = () => { const b = r.result, q = b.transaction('c').objectStore('c').get('k'); q.onsuccess = () => { b.close(); ok(q.result || null); }; q.onerror = () => { b.close(); ok(null); }; }; });
async function abre(buf) { // devolve caminho -> [bytes, tipo], ou null se a chave não serve
  const k = await chave(); if (!k) return null; const u = new Uint8Array(buf);
  try { const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(16, 28) }, k, u.subarray(28)), t = new Uint8Array(await new Response(new Blob([claro]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(t.buffer).getUint32(0), m = new Map(); let i = 4 + n; for (const [nome, tam, tipo] of JSON.parse(new TextDecoder().decode(t.subarray(4, 4 + n)))) { m.set(nome, [t.subarray(i, i + tam), tipo]); i += tam; } return m; } catch { return null; }
}
const guardado = async () => (await caches.open(CACHE)).match(COFRE);
async function daMemoria() { const r = await guardado(); return r ? abre(await r.arrayBuffer()) : null; }
// ao abrir o jogo: procura a versão nova; sem internet, ou se ela demorar, usa a guardada
async function renova() {
  const velho = await guardado(), rede = fetch(COFRE, { cache: 'no-cache' }).then(async (r) => { if (!r.ok) throw Error(r.status); const c = r.clone(), m = await abre(await r.arrayBuffer()); await (await caches.open(CACHE)).put(COFRE, c); return m; });
  if (!velho) return rede.catch(() => null); rede.catch(() => {});
  try { return await Promise.race([rede, new Promise((_, nao) => setTimeout(() => nao(Error('demorou')), 6000))]); } catch { return daMemoria(); }
}
const entrega = ([b, tipo]) => new Response(b, { headers: { 'Content-Type': tipo, 'Cache-Control': 'no-store' } });
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(FORA.map((u) => c.add(new Request(u, { cache: 'no-cache' })))))); });
// tira da memória as cópias abertas de quando o jogo ainda não tinha senha
self.addEventListener('activate', (e) => e.waitUntil((async () => { const c = await caches.open(CACHE); for (const r of await c.keys()) { const u = r.url.split('?')[0]; if (u.startsWith(CASA) && !FORA.includes(u)) await c.delete(r); } await self.clients.claim(); })()));
self.addEventListener('message', (e) => { if (e.data === 'pronto?') { aberto = null; e.ports[0]?.postMessage('cofre'); } });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const u = req.url.split(/[?#]/)[0], casa = u === CASA || u === CASA + 'index.html';
  e.respondWith((async () => {
    if (u !== COFRE) { if (req.mode === 'navigate') { if (casa) aberto = renova(); } const m = await (aberto ||= daMemoria()), x = m?.get(casa ? 'estrelas/index.html' : u.slice(RAIZ.length)); if (!m) aberto = null; if (x && u.startsWith(RAIZ)) return entrega(x); }
    try { const r = await fetch(req, { cache: 'no-cache' }); if (r.ok && FORA.includes(u)) { const c = r.clone(); caches.open(CACHE).then((q) => q.put(u, c)); } return r; } catch (x) { const c = await (await caches.open(CACHE)).match(casa ? CASA : u); if (c) return c; throw x; }
  })());
});
