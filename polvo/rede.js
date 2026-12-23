// Sala para 2 tablets (até 4) (PeerJS/WebRTC). Quem cria a sala é o "dono": todos se ligam a ele,
// e ele repassa o que cada um manda para os outros.
// Com ?fakenet usa BroadcastChannel no lugar, para testar em várias abas sem internet.
import { peerIdFor } from '../js/protocol.js';

export const MAX_PLAYERS = 4;
const JOIN_TIMEOUT = 15000;
// Em internets diferentes (casas diferentes, 4G) a ligação direta costuma ser bloqueada pelo roteador.
// Os servidores STUN descobrem o caminho; os TURN (ponte pública e gratuita) repassam quando não há caminho direto.
const ICE = { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:openrelay.metered.ca:80' },
  { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' },
] };

// Dono: onJoin(pid), onLeave(pid), onMessage(pid, dados). Convidado: onOpen(), onClose(), onMessage('h', dados).
export function createRoom({ onOpen, onJoin, onLeave, onMessage, onClose, onError, fake = false }) {
  let peer = null, channel = null, closed = false, timer = null, isHost = false, open = false, nextId = 1;
  const conns = new Map(); // dono: pid -> conexão (ou true no fakenet); convidado: 'h' -> conexão
  const myId = 'g' + Math.random().toString(36).slice(2, 9);

  const fail = (kind) => { if (closed) return; clearTimeout(timer); onError(kind); };
  const joined = (pid, c) => { conns.set(pid, c); onJoin?.(pid); };
  const left = (pid) => { if (!conns.delete(pid) || closed) return; onLeave?.(pid); };
  const opened = () => { if (open || closed) return; open = true; clearTimeout(timer); onOpen?.(); };
  const dropped = () => { if (!open || closed) return; open = false; onClose?.(); };

  // o tablet dormiu ou trocou de aplicativo: quem criou a sala volta a ser encontrado no servidor. O convidado já ligado não precisa dele
  const acordar = () => {
    if (closed || !isHost || !peer || !open) return; if (peer.destroyed) { for (const pid of [...conns.keys()]) left(pid); startPeer(codigo); } else if (peer.disconnected) { try { peer.reconnect(); } catch { /* tenta de novo depois */ } }
  };
  let codigo = '', vigia = null;

  function startPeer(code) {
    codigo = code; if (isHost && !vigia) vigia = setInterval(acordar, 5000);
    if (typeof window.Peer !== 'function') return fail('sem-rede');
    peer = isHost ? new window.Peer(peerIdFor('polvo-' + code), { config: ICE }) : new window.Peer({ config: ICE });
    peer.on('error', (err) => {
      if (err?.type === 'unavailable-id') { if (!open) fail('codigo-em-uso'); }
      else if (err?.type === 'peer-unavailable') fail('sala-nao-encontrada');
      else if (!open) fail('sem-rede');
    });
    peer.on('disconnected', () => { if (isHost) setTimeout(acordar, 800); });
    if (isHost) {
      peer.on('open', opened); // 'open' repete a cada volta do servidor: a sala só abre uma vez
      peer.on('connection', (c) => {
        if (conns.size >= MAX_PLAYERS - 1) { c.on('open', () => { try { c.send({ t: 'cheia' }); } catch { /* */ } setTimeout(() => c.close(), 400); }); return; }
        const pid = 'p' + nextId++;
        c.on('open', () => joined(pid, c));
        c.on('data', (d) => { if (conns.has(pid)) onMessage(pid, d); });
        c.on('close', () => left(pid)); c.on('error', () => left(pid));
      });
    } else {
      let tentou = false; peer.on('open', () => {
        if (open || conns.has('h') || tentou) return; tentou = true; // nunca entrar duas vezes: era isso que deixava um polvo sem dono
        const c = peer.connect(peerIdFor('polvo-' + code), { serialization: 'json' });
        c.on('open', () => { conns.set('h', c); opened(); });
        c.on('data', (d) => { if (d?.t === 'cheia') return fail('sala-cheia'); if (open) onMessage('h', d); });
        c.on('close', dropped); c.on('error', dropped);
      });
      timer = setTimeout(() => fail(peer?.open ? 'sem-ligacao' : 'sem-rede'), JOIN_TIMEOUT); // achou a sala (senão já teria dado erro), mas a ligação não fechou
    }
  }

  function startFake(code) {
    channel = new BroadcastChannel('fakenet-polvo-' + code);
    const post = (o) => { try { channel.postMessage(o); } catch { /* já fechado */ } };
    channel.onmessage = ({ data: m }) => {
      if (closed || !m) return;
      if (isHost) {
        if (m.to !== 'host') return;
        if (m.kind === 'hello') {
          if (conns.size >= MAX_PLAYERS - 1) return post({ to: m.from, kind: 'cheia' });
          post({ to: m.from, kind: 'welcome' }); joined(m.from, true);
        } else if (m.kind === 'bye') left(m.from);
        else if (m.kind === 'msg' && conns.has(m.from)) onMessage(m.from, m.body);
      } else {
        if (m.to !== myId && m.to !== 'all') return;
        if (m.kind === 'welcome') opened();
        else if (m.kind === 'cheia') fail('sala-cheia');
        else if (m.kind === 'bye') dropped();
        else if (m.kind === 'msg' && open) onMessage('h', m.body);
      }
    };
    if (isHost) setTimeout(() => onOpen?.(), 0);
    else { post({ to: 'host', from: myId, kind: 'hello' }); timer = setTimeout(() => fail('sala-nao-encontrada'), 6000); }
    addEventListener('pagehide', () => { if (!closed) post(isHost ? { to: 'all', kind: 'bye' } : { to: 'host', from: myId, kind: 'bye' }); });
    return post;
  }
  let fakePost = null;

  return {
    host(code) { isHost = true; fake ? (fakePost = startFake(code)) : startPeer(code); },
    join(code) { isHost = false; fake ? (fakePost = startFake(code)) : startPeer(code); },
    get count() { return conns.size; }, get aberta() { return open || (isHost && !!fakePost); }, acordar,
    tirar(pid) { const c = conns.get(pid); left(pid); if (fakePost) fakePost({ to: pid, kind: 'bye' }); else try { c?.close(); } catch { /* já fechado */ } }, // dono: desliga um convidado que sumiu
    // Dono: para = pid (um só) ou nada (todos); 'exceto' pula quem mandou. Convidado: sempre para o dono.
    send(obj, to, except) {
      try {
        if (!isHost) { if (!open) return; if (fakePost) fakePost({ to: 'host', from: myId, kind: 'msg', body: obj }); else conns.get('h')?.send(obj); return; }
        for (const [pid, c] of conns) {
          if ((to && pid !== to) || pid === except) continue;
          if (fakePost) fakePost({ to: pid, kind: 'msg', body: obj }); else if (c.open) c.send(obj);
        }
      } catch { /* perder um pacote não importa */ }
    },
    close() {
      closed = true; clearTimeout(timer); clearInterval(vigia);
      try { fakePost?.(isHost ? { to: 'all', kind: 'bye' } : { to: 'host', from: myId, kind: 'bye' }); channel?.close(); } catch { /* já fechado */ }
      const p = peer; setTimeout(() => { try { for (const c of conns.values()) if (c !== true) c.close(); p?.destroy(); } catch { /* já fechado */ } }, 150); // dá tempo de o 'tchau' sair
    },
  };
}
