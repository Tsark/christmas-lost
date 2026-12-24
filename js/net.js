// Multiplayer connections. Players connect browser-to-browser (WebRTC) using PeerJS; PeerJS's free
// public server only introduces the two browsers to each other, then game data flows directly
// between them. The host is the hub: guests talk to the host, and the host passes messages on.
//
// A code like XMAS-K7Q2P is just the host's PeerJS id with a prefix, so no server of our own is needed.
//
// Connections drop without saying so (a phone sleeps, Wi-Fi changes), so both ends listen for each other:
// everyone sends a small ping every second or two, and silence means trouble. A line can also die in one
// direction only, so the host tells a guest it can no longer hear ('deaf'). A guest then quietly makes a
// new connection to the same host; the host keeps the guest's place for a while. Events for mp.js:
//   join(id)  leave(id)  quiet(id)  back(id)          about the other players' connections
//   trouble()  rejoined()  lost(why)                  about a guest's own connection to the host

const LIB = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
// (raise the number when old and new versions of the game can no longer play together)
const PREFIX = 'christmaslost-v5-';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I to mix up
const ICE = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' },
  // free public relays for networks that block direct connections
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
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

const PING_EVERY = 1500;   // ms between pings
const QUIET_AFTER = 5000;  // ms of silence before a connection counts as in trouble
const DROP_AFTER = 90000;  // the host keeps a silent guest's place this long; a guest keeps trying this long
const PART = 12000;        // characters per message: longer ones are sent in pieces (the channel has a limit)
const BACKLOG = 60000;     // bytes still waiting to go out: past this, skip updates that will be out of date anyway
const LIVE = new Set(['st', 'en', 'fx', 'p']); // messages that are replaced by a newer one within moments

export class Net {
  constructor() {
    this.role = null; // 'host' | 'guest' | null
    this.peer = null; this.conns = new Map(); // host: peerId -> conn; guest: 'host' -> conn
    this.handlers = {}; this.code = null; this.myId = null;
    this.heard = new Map(); // id -> when we last heard from them
    this.quiet = new Set(); // ids that have gone silent
    this.watchAt = 0; this.timer = null; this.redial = null; this.lineAt = 0;
  }
  get active() { return !!this.role; }
  on(type, fn) { this.handlers[type] = fn; }
  // a mistake while handling one message must never take the connection down with it
  emit(type, ...a) { try { if (this.handlers[type]) this.handlers[type](...a); } catch (e) { console.error('multiplayer:', type, e); } }

  // become the host; resolves with the pretty code to share
  async host() {
    await loadLib();
    for (let attempt = 0; attempt < 4; attempt++) {
      const raw = Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
      try {
        await this.open(PREFIX + raw);
        this.role = 'host'; this.code = raw; this.myId = 'host';
        this.peer.on('connection', (conn) => this.adopt(conn));
        this.watch();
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
    try {
      const conn = await this.dial(raw, 15000);
      this.role = 'guest'; this.code = raw; this.myId = this.peer.id;
      this.useHost(conn);
      this.watch();
    } catch (e) { this.close(); throw e; }
  }
  // one attempt to reach the host with that code
  dial(raw, wait) {
    return new Promise((res, rej) => {
      const peer = this.peer, conn = peer.connect(PREFIX + raw, { reliable: true, serialization: 'json' });
      let over = false;
      const done = (fn, v) => { if (over) return; over = true; clearTimeout(to); peer.off('error', onErr); if (fn === rej) { try { conn.close(); } catch { /* ignore */ } } fn(v); };
      const onErr = (e) => { if (e.type === 'peer-unavailable') done(rej, new Error('No game found with that code. Check it, and make sure everyone has reloaded the page so you all have the same version.')); else if (!this.role) done(rej, new Error(e.message || String(e))); };
      const to = setTimeout(() => done(rej, new Error('No game found with that code (or the connection was blocked).')), wait);
      if (!conn) { done(rej, new Error('No connection to the matchmaking service.')); return; }
      peer.on('error', onErr);
      conn.on('open', () => done(res, conn));
      conn.on('error', (e) => done(rej, e));
      conn.on('close', () => done(rej, new Error('The connection closed.')));
    });
  }
  useHost(conn) {
    const old = this.conns.get('host');
    this.conns.set('host', conn); this.heard.set('host', performance.now()); this.lineAt = performance.now();
    if (old && old !== conn) try { old.close(); } catch { /* ignore */ }
    conn.on('data', (m) => { if (this.conns.get('host') === conn) this.receive(m, 'host', conn); });
    conn.on('close', () => { if (this.conns.get('host') === conn) this.reconnect(); });
    conn.on('error', () => { /* a closed connection also says 'close'; anything else is survivable */ });
  }
  // the guest's way back after a drop: the game goes on while this tries again and again
  // (deaf: the host can't hear us although we still hear the host, so the old line is no good)
  async reconnect(deaf = false) {
    if (this.redial) { this.redial.deaf = this.redial.deaf || deaf; return; }
    if (this.role !== 'guest') return;
    const me = (this.redial = { deaf }), raw = this.code, t0 = performance.now();
    this.emit('trouble');
    for (let k = 0; this.redial === me && performance.now() - t0 < DROP_AFTER; k++) {
      try {
        if (!this.peer || this.peer.destroyed) await this.open(undefined);
        else if (this.peer.disconnected) this.peer.reconnect();
        const conn = await this.dial(raw, 9000);
        if (this.redial !== me) { conn.close(); return; }
        this.redial = null; this.myId = this.peer.id;
        this.useHost(conn);
        this.emit('rejoined');
        return;
      } catch { /* try again in a moment */ }
      await new Promise((r) => setTimeout(r, Math.min(4000, 700 + k * 700)));
    }
    if (this.redial !== me) return;
    this.redial = null; this.emit('lost', 'gone'); this.close();
  }
  open(id) {
    return new Promise((res, rej) => {
      const P = window.Peer;
      const peer = id ? new P(id, { config: { iceServers: ICE } }) : new P({ config: { iceServers: ICE } });
      const fail = (e) => { peer.destroy(); rej(new Error(e.type === 'unavailable-id' ? 'taken' : e.message || String(e))); };
      peer.on('error', fail);
      peer.on('open', () => { peer.off('error', fail); this.peer = peer; res(); });
      // the matchmaking line drops now and then; games already running don't need it, but new friends do
      let tries = 0;
      peer.on('open', () => { tries = 0; });
      peer.on('disconnected', () => { setTimeout(() => { if (!peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch { /* ignore */ } }, Math.min(15000, 500 * 2 ** tries++)); });
    });
  }
  // host: a guest's browser has reached us
  adopt(conn) {
    const id = conn.peer;
    conn.on('open', () => {
      const old = this.conns.get(id), back = !!old || this.quiet.has(id);
      this.conns.set(id, conn); this.heard.set(id, performance.now());
      if (old && old !== conn) try { old.close(); } catch { /* ignore */ }
      if (back) { this.quiet.delete(id); this.emit('back', id); } else this.emit('join', id);
    });
    conn.on('data', (m) => { if (this.conns.get(id) === conn) this.receive(m, id, conn); });
    // a guest whose line closes gets time to come back before losing their place
    conn.on('close', () => { if (this.conns.get(id) === conn) this.hush(id); });
    conn.on('error', () => { /* one message that couldn't be sent is no reason to throw a player out */ });
  }
  hush(id) { if (!this.quiet.has(id)) { this.quiet.add(id); this.emit('quiet', id); } }
  forget(id) {
    const c = this.conns.get(id);
    this.conns.delete(id); this.heard.delete(id); this.quiet.delete(id);
    if (c) try { c.close(); } catch { /* ignore */ }
  }
  receive(m, id, conn) {
    this.heard.set(id, performance.now());
    if (this.quiet.has(id)) { this.quiet.delete(id); this.emit('back', id); }
    if (m && m.t === 'deaf') { if (id === 'host' && performance.now() - this.lineAt > 5000) this.reconnect(true); return; }
    if (id === 'host' && this.redial && !this.redial.deaf) { this.redial = null; this.emit('rejoined'); } // the old line woke up by itself
    if (!m || m.t === 'p') return;
    if (m.t === 'part') { // a long message, in pieces
      const box = conn.box && conn.box.id === m.id ? conn.box : (conn.box = { id: m.id, s: [] });
      box.s[m.i] = m.s;
      if (m.i !== m.n - 1) return;
      conn.box = null;
      try { m = JSON.parse(box.s.join('')); } catch { return; }
    }
    if (m.t === 'end') { // the other side left on purpose
      if (id === 'host') { this.emit('lost', 'left'); this.close(); } else { this.forget(id); this.emit('leave', id); }
      return;
    }
    this.emit('msg', m, id);
  }
  // pings, and listening for silence. (A timer, not the drawing loop: that stops in a hidden tab.)
  watch() {
    clearInterval(this.timer); this.watchAt = performance.now(); let pinged = 0;
    this.timer = setInterval(() => {
      const now = performance.now(), slept = now - this.watchAt > 3500; this.watchAt = now;
      if (slept) for (const id of this.heard.keys()) this.heard.set(id, now); // it was us who slept: give everyone a moment
      if (now - pinged >= PING_EVERY) { pinged = now; this.send({ t: 'p' }); }
      for (const [id, t] of [...this.heard]) {
        if (now - t < QUIET_AFTER) continue;
        if (id === 'host') this.reconnect();
        else if (now - t > DROP_AFTER) { this.forget(id); this.emit('leave', id); } else { this.hush(id); this.post(this.conns.get(id), { t: 'deaf' }); } // a line can die in one direction only: tell them
      }
    }, 1000);
  }
  // guest: to the host. host: to everyone (or everyone but `except`, or just `to`)
  send(m, to) {
    if (this.role === 'guest') { this.post(this.conns.get('host'), m); return; }
    if (to) { this.post(this.conns.get(to), m); return; }
    for (const [id, c] of this.conns) if (id !== m.except) this.post(c, m);
  }
  post(c, m) {
    if (!c || !c.open) return;
    try {
      if (LIVE.has(m.t) && c.dataChannel && c.dataChannel.bufferedAmount > BACKLOG) return; // a slow line catches up instead of falling ever further behind
      const s = LIVE.has(m.t) && m.t !== 'en' ? '' : JSON.stringify(m);
      if (s.length <= PART) { c.send(m); return; }
      const id = Math.random().toString(36).slice(2), n = Math.ceil(s.length / PART);
      for (let i = 0; i < n; i++) c.send({ t: 'part', id, i, n, s: s.slice(i * PART, (i + 1) * PART) });
    } catch (e) { console.warn('multiplayer: could not send', m.t, e); }
  }
  // leaving on purpose: say so first, so nobody waits for us to come back
  leave() {
    this.send({ t: 'end' });
    const peer = this.peer, conns = [...this.conns.values()];
    this.reset();
    setTimeout(() => { for (const c of conns) try { c.close(); } catch { /* ignore */ } if (peer) try { peer.destroy(); } catch { /* ignore */ } }, 120);
  }
  close() {
    const peer = this.peer, conns = [...this.conns.values()];
    this.reset();
    for (const c of conns) try { c.close(); } catch { /* ignore */ }
    if (peer) try { peer.destroy(); } catch { /* ignore */ }
  }
  reset() {
    clearInterval(this.timer); this.redial = null;
    this.conns.clear(); this.heard.clear(); this.quiet.clear();
    this.peer = null; this.role = null; this.code = null; this.myId = null;
  }
}
