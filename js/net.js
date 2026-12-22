// Multiplayer connections. Players connect browser-to-browser (WebRTC) using PeerJS; PeerJS's free
// public server only introduces the two browsers to each other, then game data flows directly
// between them. The host is the hub: guests talk to the host, and the host passes messages on.
//
// A code like XMAS-K7Q2P is just the host's PeerJS id with a prefix, so no server of our own is needed.

const LIB = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX = 'christmaslost-v1-';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I to mix up
const ICE = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' },
  // a free public relay for networks that block direct connections
  { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
];

let libPromise = null;
function loadLib() {
  if (window.Peer) return Promise.resolve();
  if (!libPromise) libPromise = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = LIB; s.async = true;
    s.onload = () => res(); s.onerror = () => { libPromise = null; rej(new Error('Could not load the multiplayer library. Check the internet connection.')); };
    document.head.appendChild(s);
  });
  return libPromise;
}
export const prettyCode = (raw) => 'XMAS-' + raw;
export const rawCode = (txt) => txt.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^XMAS/, '');

export class Net {
  constructor() {
    this.role = null; // 'host' | 'guest' | null
    this.peer = null; this.conns = new Map(); // host: peerId -> conn; guest: 'host' -> conn
    this.handlers = {}; this.code = null; this.myId = null;
  }
  get active() { return !!this.role; }
  on(type, fn) { this.handlers[type] = fn; }
  emit(type, ...a) { if (this.handlers[type]) this.handlers[type](...a); }

  // become the host; resolves with the pretty code to share
  async host() {
    await loadLib();
    for (let attempt = 0; attempt < 4; attempt++) {
      const raw = Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
      try {
        await this.open(PREFIX + raw);
        this.role = 'host'; this.code = raw; this.myId = 'host';
        this.peer.on('connection', (conn) => this.adopt(conn));
        return prettyCode(raw);
      } catch (e) { if (!/taken|unavailable/i.test(e.message)) throw e; }
    }
    throw new Error('Could not get a free code. Try again.');
  }
  // join a host by its code
  async join(code) {
    await loadLib();
    const raw = rawCode(code);
    if (raw.length < 4) throw new Error('That code looks too short.');
    await this.open(undefined);
    return new Promise((res, rej) => {
      const conn = this.peer.connect(PREFIX + raw, { reliable: true, serialization: 'json' });
      const to = setTimeout(() => { rej(new Error('No game found with that code (or the connection was blocked).')); this.close(); }, 15000);
      conn.on('open', () => {
        clearTimeout(to);
        this.role = 'guest'; this.code = raw; this.myId = this.peer.id;
        this.conns.set('host', conn);
        conn.on('data', (m) => this.emit('msg', m, 'host'));
        conn.on('close', () => { this.emit('lost', 'host'); this.close(); });
        res();
      });
      conn.on('error', (e) => { clearTimeout(to); rej(e); });
      this.peer.on('error', (e) => { clearTimeout(to); rej(new Error(e.type === 'peer-unavailable' ? 'No game found with that code.' : e.message || String(e))); });
    });
  }
  open(id) {
    return new Promise((res, rej) => {
      const P = window.Peer;
      const peer = id ? new P(id, { config: { iceServers: ICE } }) : new P({ config: { iceServers: ICE } });
      const fail = (e) => { peer.destroy(); rej(new Error(e.type === 'unavailable-id' ? 'taken' : e.message || String(e))); };
      peer.once ? peer.once('error', fail) : peer.on('error', fail);
      peer.on('open', () => { peer.off && peer.off('error', fail); this.peer = peer; res(); });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* ignore */ } });
    });
  }
  adopt(conn) {
    conn.on('open', () => {
      this.conns.set(conn.peer, conn);
      conn.on('data', (m) => this.emit('msg', m, conn.peer));
      this.emit('join', conn.peer);
    });
    conn.on('close', () => { this.conns.delete(conn.peer); this.emit('leave', conn.peer); });
    conn.on('error', () => { this.conns.delete(conn.peer); this.emit('leave', conn.peer); });
  }
  // guest: to the host. host: to everyone (or everyone but `except`, or just `to`)
  send(m, to) {
    if (this.role === 'guest') { const c = this.conns.get('host'); if (c && c.open) c.send(m); return; }
    if (to) { const c = this.conns.get(to); if (c && c.open) c.send(m); return; }
    for (const [id, c] of this.conns) if (c.open && id !== m.except) c.send(m);
  }
  close() {
    for (const c of this.conns.values()) try { c.close(); } catch { /* ignore */ }
    this.conns.clear();
    if (this.peer) try { this.peer.destroy(); } catch { /* ignore */ }
    this.peer = null; this.role = null; this.code = null; this.myId = null;
  }
}
