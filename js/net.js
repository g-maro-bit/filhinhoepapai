// Conexão direta entre os dois tablets (PeerJS/WebRTC).
// Com ?fakenet=1 usa BroadcastChannel no lugar, para testar em duas abas sem internet.
import { peerIdFor } from './protocol.js';

const JOIN_TIMEOUT = 10000;

export function createNet({ onOpen, onMessage, onClose, onError, fake = false }) {
  let peer = null, conn = null, channel = null, open = false, closed = false, timer = null;

  const fail = (kind) => {
    if (closed) return;
    clearTimeout(timer);
    onError(kind);
  };
  const opened = () => {
    if (open || closed) return;
    open = true;
    clearTimeout(timer);
    onOpen();
  };
  const dropped = () => {
    if (!open || closed) return;
    open = false;
    onClose();
  };

  function wire(c) {
    conn = c;
    c.on('open', opened);
    c.on('data', (data) => { if (open) onMessage(data); });
    c.on('close', dropped);
    c.on('error', dropped);
  }

  function startPeer(id, asHost, hostId) {
    if (typeof window.Peer !== 'function') return fail('sem-rede');
    peer = id ? new window.Peer(id) : new window.Peer();
    peer.on('error', (err) => {
      if (err?.type === 'unavailable-id') fail('codigo-em-uso');
      else if (err?.type === 'peer-unavailable') fail('sala-nao-encontrada');
      else if (!open) fail('sem-rede');
    });
    peer.on('disconnected', () => { if (!closed && peer && !peer.destroyed) { try { peer.reconnect(); } catch { /* segue sem o servidor de encontro */ } } });
    if (asHost) {
      peer.on('connection', (c) => {
        if (conn && conn.open) { c.close(); return; } // sala é só para dois
        wire(c);
      });
    } else {
      peer.on('open', () => wire(peer.connect(hostId, { serialization: 'json' })));
      timer = setTimeout(() => fail('sala-nao-encontrada'), JOIN_TIMEOUT);
    }
  }

  function startFake(code, asHost) {
    channel = new BroadcastChannel('fakenet-' + code);
    channel.onmessage = ({ data }) => {
      if (closed || !data) return;
      if (data.from === (asHost ? 'host' : 'guest')) return;
      if (data.kind === 'hello' && asHost) { channel.postMessage({ from: 'host', kind: 'welcome' }); opened(); }
      else if (data.kind === 'welcome' && !asHost) opened();
      else if (data.kind === 'bye') dropped();
      else if (data.kind === 'msg' && open) onMessage(data.body);
    };
    if (!asHost) {
      channel.postMessage({ from: 'guest', kind: 'hello' });
      timer = setTimeout(() => fail('sala-nao-encontrada'), 3000);
    }
    window.addEventListener('pagehide', () => {
      if (closed) return;
      try { channel.postMessage({ from: asHost ? 'host' : 'guest', kind: 'bye' }); } catch { /* já fechado */ }
    });
  }

  return {
    host(code) { fake ? startFake(code, true) : startPeer(peerIdFor(code), true); },
    join(code) { fake ? startFake(code, false) : startPeer(null, false, peerIdFor(code)); },
    send(obj) {
      if (!open) return;
      try {
        if (channel) channel.postMessage({ from: 'x', kind: 'msg', body: obj });
        else if (conn?.open) conn.send(obj);
      } catch { /* perder um pacote não importa */ }
    },
    close() {
      closed = true;
      clearTimeout(timer);
      try { channel?.postMessage({ from: 'x', kind: 'bye' }); channel?.close(); } catch { /* já fechado */ }
      try { conn?.close(); peer?.destroy(); } catch { /* já fechado */ }
    },
  };
}
