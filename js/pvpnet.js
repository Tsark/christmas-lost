// The line to the lobby server (server/lobby.js, running on Cloudflare). One WebSocket, which mends itself when it drops.
import { PVP_VERSION } from './ranks.js';
// Where the lobby lives. Empty until the Cloudflare account exists; then: 'wss://christmas-lost.<name>.workers.dev'
export const LOBBY = '';
const here = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const lobbyAt = () => (here ? `ws://${location.hostname}:8787` : LOBBY);

const WHY = {
  none: 'The lobby is not open yet. It will be soon!', version: 'The game has been updated. Reload the page and try again.', full: 'Every lobby is full right now. Try again in a little while.',
  elsewhere: 'This character has just joined from another window.', far: 'Could not reach the lobby. Check the internet connection and try again.',
};
// what: { hello() -> what to say first, on(message), trouble(), over(why) }
export class Line {
  constructor(what) { this.w = what; this.ws = null; this.room = 1; this.live = false; this.shut = false; this.tries = 0; this.since = 0; }
  get up() { return this.live && this.ws && this.ws.readyState === 1; }
  // resolves with the server's 'hi'
  open() {
    if (!lobbyAt()) return Promise.reject(new Error(WHY.none));
    return new Promise((res, rej) => { this.first = { res, rej }; this.dial(); });
  }
  dial() {
    if (this.shut) return;
    let ws; try { ws = new WebSocket(`${lobbyAt()}/lobby?n=${this.room}`); } catch { this.fail('far'); return; }
    this.ws = ws; const late = setTimeout(() => { if (ws.readyState !== 1 || !this.live) ws.close(); }, 9000);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', v: PVP_VERSION, ...this.w.hello() }));
    ws.onmessage = (e) => {
      if (this.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch { return; }
      this.heard = performance.now();
      if (m.t === 'no') { this.no = m.why; return; }
      if (m.t === 'hi') { clearTimeout(late); this.live = true; this.tries = 0; this.since = 0; if (this.first) { this.first.res(m); this.first = null; } }
      else if (!this.live) return;
      try { this.w.on(m); } catch (err) { console.error('lobby:', m.t, err); }
    };
    ws.onclose = (e) => {
      clearTimeout(late); if (this.ws !== ws || this.shut) return; const was = this.live; this.live = false; this.ws = null;
      const why = this.no || { 4001: 'elsewhere', 4002: 'version', 4003: 'full' }[e.code]; this.no = null;
      if (why === 'full' && this.first && this.room < 10) { this.room++; this.dial(); return; }
      if (why) { this.fail(why); return; }
      if (was) { this.since = performance.now(); this.w.trouble(); }
      // a new line, a little later each time, for a minute
      if (this.first ? ++this.tries >= 3 : performance.now() - this.since > 60000) { this.fail('far'); return; }
      setTimeout(() => this.dial(), this.first ? 900 : Math.min(5000, 500 + 800 * this.tries++));
    };
    ws.onerror = () => { /* always followed by a close */ };
  }
  fail(why) { this.shut = true; const e = new Error(WHY[why] || WHY.far); if (this.first) { this.first.rej(e); this.first = null; } else this.w.over(e.message); }
  send(m) { if (this.up) this.ws.send(JSON.stringify(m)); }
  close() { this.shut = true; this.live = false; if (this.ws) try { this.ws.close(1000); } catch { /* gone */ } this.ws = null; }
}

// Each character has a secret of its own that the server knows it by (never shown to anyone), and the points it had last time.
const KEY = 'christmas-lost-pvp-v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
export function record(id) {
  const all = read(); if (all[id]?.key) return all[id];
  const b = crypto.getRandomValues(new Uint8Array(18)), key = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_');
  all[id] = { key, points: 0, wins: 0, losses: 0 }; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ }
  return all[id];
}
export function remember(id, o) { const all = read(); all[id] = { ...record(id), ...o }; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ } }
export const recordOf = (id) => read()[id] || { points: 0, wins: 0, losses: 0 };
