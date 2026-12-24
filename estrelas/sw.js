// Guarda o jogo inteiro na instalação. Depois: rede primeiro (sempre a versão nova); sem internet, usa a cópia guardada.
// O nome da memória é o mesmo dos outros jogos do site, porque cada um apaga as memórias de nome diferente.
const CACHE = 'jogo-v2';
const TUDO = ['./', 'index.html', 'manifest.webmanifest', 'style.css', 'jogo.js', 'logica.js', 'pecas.js', 'palco.js', 'som.js', 'quintal.js', 'espaco.js', 'lua.js', 'cabine.js', 'acampamento.js', 'ezio.js', 'trama.js', 'aulas.js', 'interior.js', 'planetas.js', 'mundo.js', 'fontes/andika.woff2', 'dados/ezio.bin', 'dados/ezio-leve.bin', 'dados/terra.jpg', 'dados/lua.jpg', 'icons/icon-192.png', 'icons/icon-512.png', '../polvo/rede.js', '../polvo/ruido.js', '../js/protocol.js', '../js/level.js', '../vendor/three.module.js', '../vendor/three.core.js', '../vendor/peerjs.min.js'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(TUDO.map((u) => c.add(new Request(u, { cache: 'no-cache' })))))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => { if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); } return res; }).catch(() => caches.match(req, { ignoreSearch: true })));
});
