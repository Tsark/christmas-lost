// The lobby server for Christmas Lost's PvP. It runs on Cloudflare (a Worker and two Durable Objects) and is
// published from this folder by Cloudflare whenever `main` changes (see wrangler.jsonc).
//
// What it does: keeps who is in the lobby, passes messages between them, runs the queues on the four sigils and
// their countdowns, sends players to an arena, decides who has won, and remembers everyone's PvP points.
// What it doesn't do: simulate fights. Each player's own game decides what hits them (so dodging feels instant).
// In a mini game (MODES[..].game) one player's game is the host: it owns the foes and the clock, the server only passes
// its messages on ('g') and picks another host if that player goes.
//
//   Lobby  one per lobby ("lobby-1", "lobby-2"... when one is full): everything live, kept in memory
//   Book   just one: the points, in its own small database
import { DurableObject } from 'cloudflare:workers';
import { MODES, ARENAS, COUNTDOWN, READY, STORM_AT, STORM_FOR, PVP_VERSION, HOUR, bossAt, pointsFor, pvpOf } from '../js/ranks.js';

const ROOM = 40;                // players in one lobby
const RATE = 45, BURST = 120;   // messages a second from one player, and how many may come at once
const AWAY = 12000;             // ms a dropped player's place is kept
const HEROES = new Set(['santa', 'elf', 'reindeer', 'direwolf', 'lostboy', 'huntsman', 'krampus', 'yeti', 'snowman']);
const PATHS = new Set(['crunch', 'magic', ...HEROES]);
const HOMES = [/^https:\/\/tsark\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

const words = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, a, b, d = 0) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/lobby') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('This address is for the game.', { status: 426 });
      const from = req.headers.get('Origin');
      if (!from || !HOMES.some((h) => h.test(from))) return new Response('Not from the game.', { status: 403 });
      return env.LOBBY.getByName('lobby-' + Math.round(num(url.searchParams.get('n'), 1, 25, 1))).fetch(req);
    }
    if (url.pathname === '/') return new Response('The lobby of Christmas Lost is open. Merry Christmas!', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    return new Response('Nothing here but snow.', { status: 404 });
  },
};

/* ---------------------------------------------------------------- the points */
export class Book extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS players (key TEXT PRIMARY KEY, name TEXT, char TEXT, points INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, seen INTEGER)');
  }
  look(key) { const r = this.ctx.storage.sql.exec('SELECT points, wins, losses FROM players WHERE key = ?', key).toArray()[0]; return r ? { points: r.points, wins: r.wins, losses: r.losses } : { points: 0, wins: 0, losses: 0 }; }
  add(key, name, char, points, won) {
    this.ctx.storage.sql.exec('INSERT INTO players (key, name, char, points, wins, losses, seen) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT(key) DO UPDATE SET name = ?2, char = ?3, points = points + ?4, wins = wins + ?5, losses = losses + ?6, seen = ?7', key, name, char, points, won ? 1 : 0, won ? 0 : 1, Date.now());
    return this.look(key);
  }
}

/* ---------------------------------------------------------------- one lobby */
export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.players = new Map(); // id -> { id, ws, key, name, char, path, level, points, room, queue, watch, st, ... }
    this.matches = new Map();
    this.queues = Object.fromEntries(Object.keys(MODES).map((m) => [m, { seats: [], watch: new Set(), at: 0, timer: null }]));
    this.n = 0;
  }
  async fetch() {
    const { 0: client, 1: ws } = new WebSocketPair();
    ws.accept();
    const line = { p: null, budget: BURST, t: Date.now(), hello: false };
    // whoever never says hello is shown out
    const late = setTimeout(() => { if (!line.p) this.shut(ws, 4000, 'no hello'); }, 10000);
    ws.addEventListener('message', (e) => {
      const now = Date.now();
      line.budget = Math.min(BURST, line.budget + ((now - line.t) * RATE) / 1000); line.t = now;
      if (line.budget < 1 || typeof e.data !== 'string' || e.data.length > 8000) return;
      line.budget--;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try {
        if (!line.p) { if (m.t === 'hello' && !line.hello) { line.hello = true; this.hello(ws, m).then((p) => { line.p = p; clearTimeout(late); }).catch((err) => { console.error('hello', err); this.shut(ws, 1011, 'try again'); }); } return; }
        if (line.p.ws === ws) this.hear(line.p, m);
      } catch (err) { console.error(m.t, err); }
    });
    const gone = () => { clearTimeout(late); const p = line.p; if (p && p.ws === ws) this.lose(p); };
    ws.addEventListener('close', gone); ws.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
  shut(ws, code, why) { try { ws.close(code, why); } catch { /* already gone */ } }
  post(p, m) { if (p.ws) try { p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch { /* it will say so by closing */ } }
  // to everyone in the same place (the lobby, or one match with its onlookers)
  tell(room, m, but = null) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.room === room && p !== but) this.post(p, s); }
  card(p) { return { id: p.id, name: p.name, char: p.char, path: p.path, level: p.level, points: p.points }; }

  async hello(ws, m) {
    if (m.v !== PVP_VERSION) { this.post({ ws }, { t: 'no', why: 'version' }); this.shut(ws, 4002, 'version'); return null; }
    const key = String(m.key || '');
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(key)) { this.shut(ws, 4000, 'key'); return null; }
    const had = await this.env.BOOK.getByName('book').look(key);
    // the same character on a new line (a dropped connection, or another window): the old place is theirs
    let p = [...this.players.values()].find((q) => q.key === key);
    if (!p && this.players.size >= ROOM) { this.post({ ws }, { t: 'no', why: 'full' }); this.shut(ws, 4003, 'full'); return null; }
    const again = !!p;
    if (p) { if (p.ws) { const old = p.ws; p.ws = null; this.shut(old, 4001, 'elsewhere'); } clearTimeout(p.timer); }
    else { p = { id: 'p' + ++this.n, key, room: 'lobby', queue: null, watch: null, st: null }; this.players.set(p.id, p); }
    Object.assign(p, { ws, name: words(m.name, 14) || 'Someone', char: HEROES.has(m.char) ? m.char : 'santa', path: PATHS.has(m.path) ? m.path : null, level: Math.round(num(m.level, 1, 999, 1)), points: had.points });
    // someone back in the middle of a match finds it as it is; everyone else starts in the lobby
    const g = this.matches.get(p.room), still = again && m.match && g && g.id === m.match;
    if (g && !still) this.quit(p);
    this.post(p, { t: 'hi', id: p.id, points: p.points, wins: had.wins, losses: had.losses, match: still ? g.id : null, players: [...this.players.values()].filter((q) => q !== p && q.room === p.room).map((q) => ({ ...this.card(q), st: q.st })) });
    for (const mode in MODES) this.post(p, this.board(mode));
    if (still && g.game) { this.rehost(g); this.post(p, { t: 'host', id: g.host }); }
    this.tell(p.room, { t: 'join', ...this.card(p), again }, p);
    return p;
  }
  // a line went dead: keep the place for a moment, in case they come back
  lose(p) {
    p.ws = null; this.unqueue(p);
    this.tell(p.room, { t: 'away', id: p.id });
    const g = this.matches.get(p.room); if (g && g.game) this.rehost(g);
    clearTimeout(p.timer); p.timer = setTimeout(() => { if (!p.ws) this.drop(p); }, AWAY);
  }
  drop(p) { if (!this.players.has(p.id)) return; clearTimeout(p.timer); this.unqueue(p); if (this.matches.has(p.room)) this.quit(p); this.players.delete(p.id); this.tell(p.room, { t: 'bye', id: p.id }); }

  /* ---- messages ---- */
  hear(p, m) {
    const g = this.matches.get(p.room), on = g && g.on && g.seats.find((s) => s.id === p.id && !s.out);
    p.heard = Date.now();
    switch (m.t) {
      case 'st': { // where someone is and what they look like: passed straight on
        if (g && !g.seats.some((s) => s.id === p.id)) return; // (onlookers are never seen)
        delete m.t; p.st = m; this.tell(p.room, { t: 'st', id: p.id, s: m }, p); return;
      }
      case 'fx': case 'cast': if (!g || on) this.tell(p.room, { ...m, id: p.id }, p); return;
      case 'aid': if (on) for (const s of g.seats) if (s.team === on.team && s.id !== p.id) this.post(this.players.get(s.id), { ...m, id: p.id }); return;
      case 'hit': case 'took': { // between two players of the same fight
        const to = on && g.seats.find((s) => s.id === m.to && !s.out); if (!to || to.team === on.team || (m.t === 'hit' && Date.now() < g.starts - 300)) return;
        const q = this.players.get(to.id); if (q) this.post(q, { ...m, id: p.id }); return;
      }
      case 'say': { const text = words(m.text, 120); if (text && !((p.said || 0) > Date.now() - 600)) { p.said = Date.now(); this.tell(p.room, { t: 'say', id: p.id, text }, p); } return; }
      case 'queue': if (!g && MODES[m.mode]) this.queue(p, m.mode); return;
      case 'watch': if (!g && MODES[m.mode] && !MODES[m.mode].game) this.look(p, m.mode); return;
      case 'step': if (!g) this.unqueue(p); return;           // off the sigil, or off the platform
      case 'down': if (on && !g.game) { on.by = String(m.by || ''); this.fell(g, on, on.by); } return;
      case 'quit': if (g) this.quit(p); return;
      // the mini games: whatever their players tell each other, to everyone or to one of them
      case 'g': if (on && g.game) { const h = this.players.get(g.host); if (h && h !== p && p.heard - (h.heard || 0) > 5000) this.rehost(g, h.id); m.id = p.id; const s = JSON.stringify(m); for (const q of g.seats) if (q.id !== p.id && !q.out && (!m.to || m.to === q.id)) this.post(this.players.get(q.id), s); } return;
      case 'done': if (on && g.game && g.host === p.id) this.finish(g, m.res); return;
      case 'level': p.level = Math.round(num(m.level, 1, 999, p.level)); return;
      case 'ping': this.post(p, { t: 'pong', a: m.a }); return;
      default:
    }
  }

  /* ---- the sigils ---- */
  board(mode) { const q = this.queues[mode], live = [...this.matches.values()].filter((g) => g.mode === mode && g.on).length; return { t: 'board', mode, seats: q.seats.map((id) => this.players.get(id)?.name || ''), ids: q.seats, watch: q.watch.size, left: q.at ? Math.max(0, q.at - Date.now()) : null, live, ...(mode === 'trial' ? { boss: bossAt(Date.now()), turn: HOUR - (Date.now() % HOUR) } : {}) }; }
  show(mode) { this.tell('lobby', this.board(mode)); }
  queue(p, mode) {
    const q = this.queues[mode]; if (p.queue === mode) return;
    this.unqueue(p); p.queue = mode; q.seats.push(p.id); this.count(mode);
  }
  look(p, mode) {
    // a match is on already: straight in, to the best seats
    const g = [...this.matches.values()].filter((x) => x.mode === mode && x.on).pop();
    this.unqueue(p);
    if (g) { this.enter(p, g); this.post(p, this.ticket(g, p)); return; }
    p.watch = mode; this.queues[mode].watch.add(p.id); this.show(mode);
  }
  unqueue(p) {
    for (const mode of [p.queue, p.watch]) if (mode) { const q = this.queues[mode]; q.seats = q.seats.filter((id) => id !== p.id); q.watch.delete(p.id); if (p.queue === mode) { p.queue = null; this.count(mode); } else { p.watch = null; this.show(mode); } }
  }
  // enough players on the sigil: ten seconds. Too few again: the count stops
  count(mode) {
    const q = this.queues[mode], M = MODES[mode], ready = q.seats.length >= M.min;
    if (!ready) { clearTimeout(q.timer); q.timer = null; q.at = 0; }
    else {
      const full = q.seats.length >= M.max, left = q.at ? q.at - Date.now() : 0;
      // (a free-for-all waits a little for whoever has just run up)
      if (M.game) { const wait = full ? 3000 : COUNTDOWN * 1000; if (!q.at || (full && left > wait)) { clearTimeout(q.timer); q.at = Date.now() + wait; q.timer = setTimeout(() => this.begin(mode), wait); } }
      else if (!q.at || (!full && left < 5000)) { const wait = q.at ? 5000 : COUNTDOWN * 1000; clearTimeout(q.timer); q.at = Date.now() + wait; q.timer = setTimeout(() => this.begin(mode), wait); }
    }
    this.show(mode);
  }

  /* ---- matches ---- */
  begin(mode) {
    const q = this.queues[mode], M = MODES[mode]; q.at = 0; q.timer = null;
    const ids = q.seats.slice(0, M.max).filter((id) => this.players.get(id)?.ws);
    if (ids.length < M.min) { this.count(mode); return; }
    q.seats = q.seats.filter((id) => !ids.includes(id));
    const ps = ids.map((id) => this.players.get(id));
    let team = ps.map((_, i) => i);
    if (M.coop) team = ps.map(() => 0);
    if (M.team > 1) { // fair teams: the strongest with the weakest
      const by = ps.map((p, i) => [pvpOf(p.points).level + p.level * 0.2, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]); by.forEach((i, k) => { team[i] = k === 0 || k === 3 ? 0 : 1; });
    }
    const g = { id: 'm' + ++this.n, mode, arena: ARENAS[Math.floor(Math.random() * ARENAS.length)], seed: Math.floor(Math.random() * 1e9), on: true, starts: Date.now() + READY * 1000 + 800, fell: [],
      seats: ps.map((p, i) => ({ id: p.id, name: p.name, team: team[i], spot: i, out: false, card: { pvp: pvpOf(p.points).level, level: p.level } })) };
    if (M.game) { g.game = true; g.host = ps[0].id; g.boss = mode === 'trial' ? bossAt(Date.now()) : undefined; }
    if (M.team > 1) { const k = [0, 0]; for (const s of g.seats) s.spot = s.team * 2 + k[s.team]++; }
    this.matches.set(g.id, g);
    for (const p of ps) { p.queue = null; this.enter(p, g); }
    for (const id of q.watch) { const p = this.players.get(id); if (p && p.ws) { p.watch = null; this.enter(p, g); } }
    q.watch.clear();
    for (const p of this.players.values()) if (p.room === g.id) this.post(p, this.ticket(g, p));
    // nobody can stand in the storm for ever: this is only a safety net
    g.timer = setTimeout(() => (g.game ? this.finish(g, null) : this.over(g, null)), M.game ? M.hours * HOUR : (READY + STORM_AT + STORM_FOR + 60) * 1000);
    this.count(mode);
  }
  enter(p, g) { this.tell(p.room, { t: 'bye', id: p.id, to: g.mode }, p); p.room = g.id; p.st = null; }
  ticket(g, p) {
    const seat = g.seats.find((s) => s.id === p.id);
    return { t: 'match', id: g.id, mode: g.mode, arena: g.arena, seed: g.seed, in: Math.round(g.starts - Date.now()), host: g.host, boss: g.boss, watch: !seat, watchers: [...this.players.values()].filter((q) => q.room === g.id && !g.seats.some((s) => s.id === q.id)).length,
      seats: g.seats.map((s) => ({ id: s.id, team: s.team, spot: s.spot, out: s.out, ...(this.players.has(s.id) ? this.card(this.players.get(s.id)) : { name: s.name, char: 'santa', level: 1, points: 0 }) })) };
  }
  fell(g, seat, by = '', left = false) {
    if (!g.on || seat.out) return;
    seat.out = true; seat.left = left; g.fell.push(seat.id);
    this.tell(g.id, { t: 'down', id: seat.id, by, left });
    const alive = new Set(g.seats.filter((s) => !s.out).map((s) => s.team));
    if (alive.size <= 1) this.over(g, alive.size ? [...alive][0] : null);
  }
  // leaving a match counts as losing it
  quit(p) {
    const g = this.matches.get(p.room); if (!g) return;
    const seat = g.seats.find((s) => s.id === p.id);
    if (g.game) this.part(g, seat); else if (seat && g.on) this.fell(g, seat, '', true);
    this.home(p);
  }
  // somebody leaves a mini game: the others play on, with another host if need be
  part(g, seat) {
    if (!seat || seat.out) return;
    seat.out = true; this.tell(g.id, { t: 'left', id: seat.id }); this.rehost(g);
    if (g.seats.every((s) => s.out)) { g.on = false; clearTimeout(g.timer); this.matches.delete(g.id); this.show(g.mode); }
  }
  // the host is whoever has been there longest and still has a line
  // (skip: a host nobody has heard from for a while, whose line may be dead without knowing it)
  rehost(g, skip) {
    const up = (id) => id !== skip && g.seats.some((s) => s.id === id && !s.out) && this.players.get(id)?.ws;
    if (up(g.host)) return; const next = g.seats.find((s) => up(s.id)); if (!next) return;
    g.host = next.id; this.tell(g.id, { t: 'host', id: g.host });
  }
  finish(g, res) {
    if (!g.on) return; g.on = false; clearTimeout(g.timer);
    const text = JSON.stringify(res ?? null); this.tell(g.id, { t: 'fin', res: text.length < 4000 ? res ?? null : null }); this.show(g.mode);
    setTimeout(() => { this.matches.delete(g.id); for (const p of [...this.players.values()]) if (p.room === g.id) this.home(p); }, 11000);
  }
  // back to the lobby
  home(p) {
    if (p.room === 'lobby') return;
    const old = p.room; p.room = 'lobby'; p.st = null;
    this.tell(old, { t: 'bye', id: p.id }); this.tell('lobby', { t: 'join', ...this.card(p) }, p);
    this.post(p, { t: 'lobby', points: p.points, players: [...this.players.values()].filter((q) => q !== p && q.room === 'lobby').map((q) => ({ ...this.card(q), st: q.st })) });
    for (const mode in MODES) this.post(p, this.board(mode));
  }
  over(g, team) {
    if (!g.on) return;
    g.on = false; clearTimeout(g.timer);
    const M = MODES[g.mode], n = g.seats.length, res = [];
    for (const s of g.seats) {
      const won = team !== null && s.team === team, place = won ? 1 : n - g.fell.indexOf(s.id), foes = g.seats.filter((q) => q.team !== s.team).map((q) => q.card);
      const pts = s.left ? 0 : pointsFor({ me: s.card, foes, won, even: M.even, place, of: M.team === 1 ? n : 2 });
      const p = this.players.get(s.id), was = p ? p.points : 0;
      if (p) p.points += pts;
      res.push({ id: s.id, name: s.name, team: s.team, won, place, pts, was });
      const key = p ? p.key : null;
      if (key) this.ctx.waitUntil(this.env.BOOK.getByName('book').add(key, s.name, p.char, pts, won).then((r) => { p.points = r.points; }).catch((e) => console.error('book', e)));
    }
    this.tell(g.id, { t: 'over', team, res });
    this.show(g.mode);
    setTimeout(() => { this.matches.delete(g.id); for (const p of [...this.players.values()]) if (p.room === g.id) this.home(p); }, 6500);
  }
}
