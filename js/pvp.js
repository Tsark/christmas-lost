// PvP: the lobby, the sigils, the matches. Works on top of the ordinary game: the same hero, spells and combat code,
// in small worlds of their own (land.js), with the lobby server (server/lobby.js) in the middle.
//
// How a fight works: every player runs their own hero. In my game each opponent is a stand-in foe (Rival) in
// combat.enemies, standing where their player is, so everything that can hit a foe (blades, spells, wolves, traps,
// nets) can hit them. What lands is sent to them, and their own game applies it: dodges, armor, shields and passives are
// theirs to use. They answer with what it really did, and that is the number shown.
//
// Damage, healing and stuns are toned down here (the numbers below), or two finished heroes would be over in a second.
// Nothing in here touches the story: a character keeps only what was bought or worn in the lobby (saveFor).
import { STATE_KEYS, round as r2 } from './mp.js';
import { drawBubble } from './chat.js';
import { drawFriend, LOOKS, SHOTS } from './friends.js';
import { buildLobby, buildArena, spotOf, MODE_COLOR, SIGIL_R, DECK, ARENA_NAMES } from './land.js';
import { createLife } from './critters.js';
import { MODES, STORM_AT, STORM_FOR, pvpOf, TITLES } from './ranks.js';
import { emblem, metal } from './emblems.js';
import { Line, record, remember } from './pvpnet.js';
import { HEROES } from './heroes.js';
import { PALS } from './abilities.js';
import { SLOT_KEYS } from './abilities.js';

export const TUNE = {
  hurt: 0.036,     // how much of a blow gets through, between two heroes of the same level
  ease: 14,        // the more has landed in the last second (in units of the hero's power), the less each further blow adds:
                   // finished snowflakes still win, but by two or three times as much as plain blows, not by ten
  heal: 0.12,      // healing, and new shields, during a match
  shield: 0.25,
  stun: 0.35, stunMax: 0.9, stunRest: 2.6, // a stun lasts this much of its usual time, at most so long, and not again for a while
  slow: 0.5, shove: 0.7,
  pet: 0.35,       // companions fall quicker than heroes
  level: 20,       // evened levels: everybody has the health and damage of this level
};
const { hypot, min, max, round, floor, abs, cos, sin, PI, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v)), now = () => performance.now();
const KEYS = [...STATE_KEYS, 'iceT', 'slowT'];
const CHARS = Object.keys(HEROES);

export function createPvp(H) {
  // H: { game, player, combat, art, ui, chat, input, sfx, weather, Player, setWorld(w), size() -> [w, h, left], refresh(), closeMenus(), leave(why), touch(), key(name) }
  const G = H.game, C = H.combat, remotes = new Map();
  const P = { on: false, remotes, where: 'lobby', match: null, points: 0, wins: 0, losses: 0, heat: new WeakMap() };
  const me = () => H.player;
  let line = null, lobby = null, life = null, world = null, myId = null, tSend = 0, last = '', lastAt = 0, own = null, uid = 0, mode = null, queued = null, watching = null, hpSeen = 0, shSeen = 0, inHurt = false, near = null, tick = 0, away = false, readyT = 0;
  const boards = Object.fromEntries(Object.keys(MODES).map((m) => [m, { seats: [], ids: [], watch: 0, left: null, live: 0 }]));
  const fighting = () => P.where === 'match' && P.match.seat && !P.match.over;
  P.live = () => fighting() && !P.match.seat.out && now() >= P.match.t0;       // blows count
  P.hidden = () => P.where === 'match' && (!P.match.seat || false);             // an onlooker is never drawn
  P.frozen = () => P.where === 'match' && (!P.match.seat || P.match.seat.out || now() < P.match.t0 || !!P.match.over) || me().iceT > 0;
  P.inMatch = () => P.where === 'match';

  /* ---------------------------------------------------------------- coming and going */
  // connect as this character. Resolves once the server has let us in
  P.connect = async (who) => {
    P.id = who.id; P.name = who.name; const rec = record(who.id);
    line = new Line({
      hello: () => ({ key: rec.key, name: P.name, char: who.char, path: who.path, level: who.level, match: P.where === 'match' ? P.match.id : null }),
      on: (m) => { if (P.on) hear(m); else (P.early = P.early || []).push(m); },
      trouble: () => { away = true; say('Connection lost. Reconnecting...'); H.ui.banner('Connection lost. Reconnecting...'); },
      over: (why) => { P.over = why; H.leave(why); },
    });
    P.line = line; const hi = await line.open(); return hi;
  };
  P.start = () => {
    P.on = true; G.pvp = P; own = { ...me()._b }; me().noPotion = false;
    lobby = buildLobby(H.scenery()); life = createLife(lobby, H.art); P.life = life;
    for (const s of lobby.sigils) lobby.interact.push({ x: s.x, y: s.y, r: SIGIL_R + 4, sigil: s.mode, label: '' });
    toLobby(null, true);
    for (const m of P.early || []) hear(m); P.early = null;
    H.ui.banner('Merrymeet');
  };
  P.stop = () => { if (line) line.close(); };
  const say = (t) => H.chat.add(t, 'sys');

  function fresh(p) { // rested, with everything ready
    p.dead = false; p.vx = p.vy = 0; p.iceT = p.immT = 0; p.slowT = 0; p.drag = null; p.invuln = 0; p.shield = 0; p.shieldT = 0; p.shieldOn = null; p.run = null; p.leapT = 0; p.rollT = p.dashT = p.attackT = p.castT = p.beamT = p.twirlT = p.breathT = p.meltT = 0; p.unseen = false; p.quarry = null; p.fallen = []; p.uses = {}; p.lastHit = null; p.z = 0; p.angelT = 0;
    for (const k in p.cd) p.cd[k] = 0; for (const k of ['lastCd', 'pieceCd', 'breathCd', 'songT', 'guardT', 'firmT', 'burstT', 'hideT', 'ambushT', 'howlT', 'avalancheT']) p[k] = 0;
    p.touchKit(); p.hp = p.maxHp; hpSeen = p.hp; shSeen = 0; p.buf = {}; p.prints = []; p.trail = [];
  }
  function move(w) { world = w; C.clearAll(); C.sentries = []; C.pickups = []; C.events.length = 0; H.setWorld(w); G.fadeA = 1; last = ''; }
  function toLobby(from, first) {
    P.where = 'lobby'; P.match = null; queued = watching = null; const p = me(); H.closeMenus(true);
    if (own) p._b = { ...own }; move(lobby); fresh(p);
    const s = from && lobby.sigils.find((q) => q.mode === from), a = Math.random() * 6.28;
    if (s) { p.x = s.x + cos(a) * 20; p.y = s.y + 66 + sin(a) * 8; } else { p.x = lobby.start.x + cos(a) * 22; p.y = lobby.start.y + 14 + sin(a) * 10; }
    p.dir = first ? 'up' : 'down'; H.look(p.x, p.y);
    for (const d of lobby.yard) C.enemies.push(new Dummy(d, H.art)); H.refresh();
  }
  function toArena(m) {
    const w = buildArena(m.arena, m.seed, m.seats.length, H.scenery()), seat = m.seats.find((s) => s.id === myId) || null;
    H.closeMenus(true); P.where = 'match'; mode = m.mode; queued = watching = null; const p = me(), M = MODES[m.mode];
    P.match = { ...m, seat, M, t0: now() + m.in, over: null, eye: null, n: m.seats.length }; remotes.clear();
    if (M.even && seat) { const b = HEROES[p.char].stats; p._b = { ...b, power: b.power + 3 * (TUNE.level - 1), maxHp: b.maxHp + 15 * (TUNE.level - 1) }; } else p._b = { ...own };
    // how hard blows land: the same for everyone in the match
    const lv = M.even ? TUNE.level : m.seats.reduce((a, s) => a + s.level, 0) / m.seats.length; P.match.k = TUNE.hurt * ((100 + 15 * (lv - 1)) / (10 + 3 * (lv - 1))) / (385 / 67);
    move(w); fresh(p); for (const s of m.seats) { const q = spotOf(w, s.spot, m.seats.length, m.mode); if (s === seat) { p.x = q.x; p.y = q.y; p.dir = q.x < w.cx ? 'right' : 'left'; } else { const r = remoteFor(s); r.seat = s; r.pl.x = r.tx = q.x; r.pl.y = r.ty = q.y; r.pl.dir = q.x < w.cx ? 'right' : 'left'; r.pl.dead = s.out; } }
    if (!seat) { p.x = w.cx; p.y = w.cy; }
    H.look(seat ? p.x : w.cx, seat ? p.y : w.cy); rivals(); H.refresh(); tick = 99;
    H.ui.banner(`${M.name}  -  ${ARENA_NAMES[m.arena]}`); if (!seat) say(`Watching. ${H.touch() ? 'Tap attack' : 'Attack'} to follow a different fighter.`);
  }

  /* ---------------------------------------------------------------- the others */
  function remoteFor(o) {
    let r = remotes.get(o.id);
    if (!r) { const pl = new H.Player(me().x, me().y, H.art); pl.remote = true; pl.hurt = () => false; r = { id: o.id, pl, tx: pl.x, ty: pl.y, bubble: null, crew: [], seen: false }; remotes.set(o.id, r); }
    for (const k of ['name', 'level', 'points']) if (o[k] !== undefined) r[k] = o[k];
    r.name = String(r.name || 'Someone').slice(0, 14); if (CHARS.includes(o.char)) r.pl.char = o.char; if (o.path !== undefined) r.pl.path = o.path; r.pl.level = r.level || 1; r.rank = pvpOf(r.points); r.away = false;
    if (o.st) state(r, o.st); return r;
  }
  function state(r, s) {
    if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) return;
    for (const k of KEYS) if (k in s && k !== 'x' && k !== 'y' && k !== 'char' && k !== 'path' && k !== 'dead') { const v = s[k]; if (v === null || ['number', 'boolean'].includes(typeof v) || (k === 'dir' && ['up', 'down', 'left', 'right'].includes(v)) || (k === 'pose' && typeof v === 'string')) r.pl[k] = v; }
    if (!['up', 'down', 'left', 'right'].includes(r.pl.dir)) r.pl.dir = 'down';
    if (!r.seen || hypot(r.pl.x - s.x, r.pl.y - s.y) > 260) { r.pl.x = s.x; r.pl.y = s.y; r.seen = true; } r.tx = s.x; r.ty = s.y; r.away = false;
    const old = r.crew; r.crew = (Array.isArray(s.crew) ? s.crew : []).slice(0, 9).filter((q) => Array.isArray(q) && LOOKS[q[0]] && Number.isFinite(q[1]) && Number.isFinite(q[2])).map((q, i) => { const o = old.find((z) => z.uid === q[7]) || { x: q[1], y: q[2], anim: i }; return Object.assign(o, { uid: q[7], look: LOOKS[q[0]], tx: q[1], ty: q[2], left: !!q[3], moving: !!q[4], big: clamp((q[5] || 10) / 10, 0.5, 2), sit: !!q[6] }); });
  }
  const mine = () => { const p = me(), o = {}; for (const k of KEYS) if (k !== 'char' && k !== 'path') o[k] = r2(p[k]); const crew = C.sentries.filter((s) => !(s.born > 0) && s.hp > 0).slice(0, 9); if (crew.length) o.crew = crew.map((s) => [max(0, LOOKS.indexOf(s.look)), round(s.x), round(s.y - (s.z || 0) * 0.5), s.left ? 1 : 0, s.moving ? 1 : 0, round((s.big || 1) * 10), s.sit ? 1 : 0, (s.uid = s.uid || ++uid)]); return o; };

  /* ---------------------------------------------------------------- stand-ins */
  class Rival {
    constructor(r) { Object.assign(this, { r, pvp: true, custom: true, x: r.pl.x, y: r.pl.y, hp: r.pl.hp, maxHp: r.pl.maxHp, T: { name: r.name, r: 8, xp: 0, hp: 100 }, type: 'rival', state: 'chase', kx: 0, ky: 0, stunT: 0, slowT: 0, alertT: 0, cdT: 0, fl: 1, flash: 0, tauntT: 0, dead: false }); }
    update() { /* its player moves it */ }
    draw() { /* and draws it (drawables) */ }
  }
  class Pet extends Rival { constructor(r, q) { super(r); this.q = q; this.pet = q.uid; this.x = q.x; this.y = q.y; this.hp = this.maxHp = 1e6; this.T = { name: 'companion', r: 7, xp: 0, hp: 100 }; } }
  const foe = (r) => fighting() && !P.match.seat.out && r.seat && !r.seat.out && r.seat.team !== P.match.seat.team;
  // one stand-in for each opponent still up, and one for each of their companions
  function rivals() {
    if (P.where !== 'match') return;
    C.enemies = C.enemies.filter((e) => e.pvp && foe(e.r) && !e.r.away && (!e.pet || e.r.crew.includes(e.q)));
    for (const r of remotes.values()) if (foe(r) && !r.away) { if (!C.enemies.some((e) => e.r === r && !e.pet)) C.enemies.push(new Rival(r)); for (const q of r.crew) if (q.uid && !C.enemies.some((e) => e.q === q)) C.enemies.push(new Pet(r, q)); }
  }
  const tally = (e) => (e.acc = e.acc || { d: 0, kx: 0, ky: 0, s: 0, w: 0, x: me().x, y: me().y });
  // a blow of mine lands on a stand-in
  function strike(e, dmg, ang, kb, opts) {
    if (!P.live() || e.dead) return;
    const p = me(), thorn = inHurt; let raw = dmg * (0.9 + Math.random() * 0.2); opts = { ...opts }; raw = p.striking(e, raw, opts, C);
    if (e.brittleT > 0) raw *= 1 + (e.brittleV || 0.15);
    const c = P.heat.get(e) || { h: 0, t: now() }, t = now(); c.h = c.h * Math.exp((c.t - t) / 1000) + raw / p.power; c.t = t; P.heat.set(e, c);
    const d = (raw * P.match.k) / (1 + c.h / TUNE.ease), a = tally(e); a.d += d; a.kx += cos(ang || 0) * (kb || 0); a.ky += sin(ang || 0) * (kb || 0) * 0.8; a.s = max(a.s, opts.stun || 0); a.w = max(a.w, opts.slow || 0); a.x = p.x; a.y = p.y; if (opts.lucky) a.l = 1; if (thorn) a.th = 1; if (hypot(e.x - p.x, e.y - p.y) > 75) a.sh = 1;
    if (opts.leech) C.leeched = (C.leeched || 0) + d * opts.leech * 3;
    e.flash = 0.1; e.r.pl.flash = e.pet ? 0 : 0.08; H.sfx(d > 12 ? 'bigHit' : 'hit', 0.6); C.burst(e.x, e.y - 14, opts.frost ? ['#d8eeff', '#8ec5f0'] : ['#ffffff', '#ffd9c0', '#ff8a7a'], 5, 70);
  }
  const was = C.damage; C.damage = (e, dmg, ang, kb, opts = {}) => (e.pvp ? strike(e, dmg, ang, kb, opts) : was(e, dmg, ang, kb, opts));
  const cast0 = C.onCast; C.onCast = (X) => { if (cast0) cast0(X); if (P.on && speaks()) line.send({ t: 'cast', a: X.ab.id, m: X.mask, x: r2(X.x), y: r2(X.y), g: r2(X.ang), tx: r2(X.tx), ty: r2(X.ty), mv: r2(X.moveAng) }); };
  const shoot0 = C.shoot; C.shoot = (q) => { shoot0(q); if (P.on && q.team === 'player' && !q.noNet && speaks()) line.send({ t: 'fx', x: r2(q.x), y: r2(q.y), g: r2(q.ang), v: q.speed, k: q.kind, z: q.size, l: q.life }); };
  const aid0 = C.aid; C.aid = (o) => { if (aid0) aid0(o); if (P.on && P.live()) line.send({ t: 'aid', ...o }); };
  const friends0 = C.friendsNear; C.friendsNear = (p) => (P.on ? [...remotes.values()].filter((r) => fighting() && r.seat && !r.seat.out && r.seat.team === P.match.seat.team && hypot(r.pl.x - p.x, r.pl.y - p.y) < 200).length : friends0 ? friends0(p) : 0);
  const speaks = () => line && line.up && (P.where === 'lobby' || (P.match.seat && !P.match.seat.out && !P.match.over));

  // after the frame: whatever spells did to a stand-in directly (a pull, a throw, a freeze) goes to its player too
  function sync(dt) {
    for (const e of C.enemies) {
      if (!e.pvp) continue; const src = e.pet ? e.q : e.r.pl;
      if (e.lx !== undefined && P.live() && !e.pet) {
        if (abs(e.kx) + abs(e.ky) > 8) { const a = tally(e); a.kx += e.kx; a.ky += e.ky; }
        else if (hypot(e.x - e.lx, e.y - e.ly) > 1) { const a = tally(e); a.gx = round(e.x); a.gy = round(e.y); e.dragT = 0.16; }
        if (e.stunT > (e.st || 0) + 0.05) { const a = tally(e); a.s = max(a.s, e.stunT); }
      }
      e.kx = e.ky = 0; e.air = null; if (e.dragT > 0) e.dragT -= dt; else { e.x = src.x; e.y = src.y; } e.lx = e.x; e.ly = e.y;
      e.stunT = e.st = e.pet ? 0 : max(0, e.r.pl.iceT || 0); if (!e.pet) { e.hp = max(1, e.r.pl.hp); e.maxHp = e.r.pl.maxHp || 100; e.cloaked = !!e.r.pl.unseen; }
      e.sendT = (e.sendT || 0) - dt;
      if (e.acc && e.sendT <= 0) { const a = e.acc; e.acc = null; e.sendT = 0.09; line.send({ t: 'hit', to: e.r.id, pet: e.pet || undefined, d: r2(a.d), kx: round(a.kx), ky: round(a.ky), s: r2(a.s), w: r2(a.w), x: round(a.x), y: round(a.y), l: a.l, th: a.th, sh: a.sh, gx: a.gx, gy: a.gy }); }
    }
  }
  // a blow of theirs reaches me
  function struck(m) {
    const p = me(), r = remotes.get(m.id); if (!P.live() || p.dead || !r) return; const n = (v, a, b) => (Number.isFinite(+v) ? clamp(+v, a, b) : 0);
    if (m.pet) { const s = C.sentries.find((q) => q.uid === m.pet); if (s) { const d = n(m.d, 0, 1e4) * TUNE.pet * 3; C.hurtSentry(s, max(1, d)); line.send({ t: 'took', to: m.id, pet: m.pet, d: round(d) }); } return; }
    if (p.invuln > 0 || p.rollT > 0 || p.dashT > 0) { line.send({ t: 'took', to: m.id, d: 0 }); return; }
    const d = min(n(m.d, 0, 1e5), p.maxHp * 0.45), hp = p.hp, sh = p.shield || 0, vx = p.vx, vy = p.vy, shake = C.shakeA, sum = () => hp - p.hp + max(0, sh - (p.shield || 0));
    if (d >= 0.5) {
      p.noThorns = !!m.th; p.byShot = !!m.sh; inHurt = true; p.hurt(d, n(m.x, -1e5, 1e5), n(m.y, -1e5, 1e5), C); inHurt = false; p.noThorns = p.byShot = false;
      if (p.invuln < 1.2) p.invuln = 0; // (many small blows, not one with a pause after it. Only being brought back buys time)
      p.vx = vx; p.vy = vy; if (sum() < p.maxHp * 0.03) C.shakeA = shake;
    }
    if (!(p.firmT > 0)) { const kx = n(m.kx, -600, 600) * TUNE.shove, ky = n(m.ky, -600, 600) * TUNE.shove; p.vx = clamp(p.vx + kx, -420, 420); p.vy = clamp(p.vy + ky, -340, 340); if (Number.isFinite(m.gx) && Number.isFinite(m.gy) && hypot(m.gx - p.x, m.gy - p.y) < 330) p.drag = { x: m.gx, y: m.gy, t: 0.14 }; }
    if (m.s > 0.05) stun(p, n(m.s, 0, 5)); if (m.w > 0) p.slowT = max(p.slowT || 0, min(1.3, n(m.w, 0, 5) * TUNE.slow));
    hpSeen = p.hp; shSeen = p.shield || 0; line.send({ t: 'took', to: m.id, d: round(max(0, sum())), l: m.l });
    if (p.dead) line.send({ t: 'down', by: m.id });
  }
  function stun(p, s) {
    if (p.iceT > 0) return; if (p.immT > 0) { p.slowT = max(p.slowT || 0, 0.5); return; }
    p.iceT = min(TUNE.stunMax, 0.15 + s * TUNE.stun); p.immT = p.iceT + TUNE.stunRest; p.beamT = p.twirlT = p.breathT = 0; p.buf = {}; C.fx.wave(p.x, p.y, 22, PALS.frost, { w: 3 }); H.sfx('freeze', 0.6);
  }

  /* ---------------------------------------------------------------- what the server says */
  function hear(m) {
    const r = m.id && remotes.get(m.id);
    switch (m.t) {
      case 'hi': {
        const back = away; away = false; myId = m.id; P.points = m.points; P.wins = m.wins; P.losses = m.losses; remember(P.id, { points: m.points, wins: m.wins, losses: m.losses });
        if (P.where === 'match' && !m.match) { toLobby(mode); H.ui.banner('The match went on without you.'); } else if (back) H.ui.banner('Reconnected!');
        if (!m.match) { remotes.clear(); queued = watching = null; } for (const o of m.players) { const q = remoteFor(o); if (P.match) q.seat = P.match.seats.find((s) => s.id === o.id) || q.seat; } last = ''; return;
      }
      case 'join': { if (m.id === myId) return; const q = remoteFor(m); if (P.where === 'lobby' && !m.again) { q.seen = false; C.fx.motes(q.pl.x, q.pl.y, 1, 1, ['#ffffff']); } last = ''; return; }
      case 'bye': if (r && !(P.match && r.seat)) remotes.delete(m.id); else if (r) r.gone = true; return;
      case 'away': if (r) { r.away = true; r.pl.moving = false; } return;
      case 'st': if (r && m.s) { state(r, m.s); } return;
      case 'fx': if (Number.isFinite(m.x) && Number.isFinite(m.y)) shoot0({ x: m.x, y: m.y, ang: +m.g || 0, speed: clamp(+m.v || 240, 0, 700), kind: String(m.k), size: clamp(+m.z || 4, 1, 12), life: clamp(+m.l || 1, 0, 3), team: 'fx', dmg: 0, draw: SHOTS[m.k] || (m.k === 'arrow' ? SHOTS.shaft : undefined) }); return;
      // (an opponent's spells show at full strength in a duel; with more fighters the screen would drown)
      case 'cast': if (r && Number.isFinite(m.x) && Number.isFinite(m.y) && hypot(m.x - H.eye().x, m.y - H.eye().y) < 640) try { r.pl.spell(String(m.a), m.m | 0, C, world, null, null, { ang: +m.g || 0, tx: Number.isFinite(m.tx) ? m.tx : m.x, ty: Number.isFinite(m.ty) ? m.ty : m.y, mv: +m.mv || 0, foe: P.where === 'match' && P.match.n === 2 }); } catch (e) { console.warn('spell', m.a, e); } return;
      case 'aid': { const p = me(); if (!P.live() || hypot(p.x - m.x, p.y - m.y) > min(200, m.r || 100)) return; if (m.heal > 0) p.hp = min(p.maxHp, p.hp + p.maxHp * min(0.3, m.heal)); if (m.sh > 0) { p.shield = min(p.maxHp * 0.3, max(p.shield || 0, 0) + p.maxHp * min(0.12, m.sh)); p.shieldT = max(p.shieldT, 2.5); } if (m.song > 0) p.songT = max(p.songT || 0, min(20, m.song)); return; }
      case 'hit': struck(m); return;
      case 'took': { const e = C.enemies.find((q) => q.pvp && q.r.id === m.id && (q.pet || 0) === (m.pet || 0)); if (e) C.number(e.x, e.y - 40, max(0, +m.d || 0), m.d > 0 ? (m.l ? '#ffe066' : '#fff1b0') : '#8fa3c0'); return; }
      case 'say': if (r) { const text = String(m.text).slice(0, 120); r.bubble = { text, t: 6 }; H.chat.add(text, 'say', r.name); } return;
      case 'board': boards[m.mode] = m; if (m.mode === queued && !m.ids.includes(myId)) queued = null; return;
      case 'match': toArena(m); return;
      case 'lobby': P.points = m.points; toLobby(mode); remotes.clear(); for (const o of m.players) remoteFor(o); return;
      case 'down': {
        const g = P.match; if (!g) return; const s = g.seats.find((q) => q.id === m.id); if (!s) return; s.out = true;
        const by = m.by === myId ? { name: P.name } : remotes.get(m.by), who = m.id === myId ? { name: P.name } : r || s; say(m.left ? `${who.name} left the match.` : by && m.by !== m.id ? `${who.name} fell to ${by.name}.` : `${who.name} fell.`);
        const at = m.id === myId ? me() : r && r.pl; if (at) { at.dead = true; at.hp = 0; C.burst(at.x, at.y - 12, ['#ffffff', '#d8eeff', '#ffd36b'], 40, 130, 60, 1.2); C.ring(at.x, at.y, 46, '#ffffff', '#ffd36b'); C.shake(5); H.sfx('death', 0.8); }
        if (m.id === myId) { C.sentries = []; } rivals(); return;
      }
      case 'over': {
        const g = P.match; if (!g) return; const mineRes = m.res.find((q) => q.id === myId), top = m.res.filter((q) => q.won); g.over = { ...m, mine: mineRes, top, at: now() };
        if (mineRes) { const a = pvpOf(mineRes.was), b = pvpOf(mineRes.was + mineRes.pts); g.over.a = a; g.over.b = b; P.points = mineRes.was + mineRes.pts; if (mineRes.won) P.wins++; else P.losses++; remember(P.id, { points: P.points, wins: P.wins, losses: P.losses }); }
        for (const q of m.res) { const o = remotes.get(q.id); if (o) { o.points = q.was + q.pts; o.rank = pvpOf(o.points); } }
        C.enemies = []; H.sfx(mineRes?.won ? 'finale' : 'level', 0.8); return;
      }
      default:
    }
  }

  /* ---------------------------------------------------------------- every frame */
  // before the hero moves
  P.before = (dt) => {
    const p = me();
    if (p.iceT > 0) p.iceT -= dt; if (p.immT > 0) p.immT -= dt;
    if (p.drag) { const d = p.drag, L = hypot(d.x - p.x, d.y - p.y), v = min(L, 420 * dt); if (L > 1) p.tryMove(((d.x - p.x) / L) * v, ((d.y - p.y) / L) * v, world, false); if ((d.t -= dt) <= 0) p.drag = null; }
    rivals();
  };
  // after everything has moved and struck
  P.after = (dt) => {
    const p = me(), seeing = P.where === 'match' && (!P.match.seat || P.match.seat.out || !!P.match.over); if (seeing !== P.seeing) { P.seeing = seeing; document.body.classList.toggle('pvp-watch', seeing); }
    if (P.where === 'match') {
      if (fighting() && !p.dead) { // healing and shields count for less here
        if (p.hp > hpSeen) p.hp = hpSeen + (p.hp - hpSeen) * TUNE.heal; if ((p.shield || 0) > shSeen) p.shield = shSeen + (p.shield - shSeen) * TUNE.shield;
        if (now() < P.match.t0) p.hp = p.maxHp;
        storm(dt, p); hpSeen = p.hp; shSeen = p.shield || 0;
      }
      sync(dt);
      const left = Math.ceil((P.match.t0 - now()) / 1000); if (left !== tick && left >= 0 && left <= 3 && !P.match.over) { tick = left; H.sfx(left ? 'click' : 'bell', left ? 0.7 : 1); if (!left) readyT = 1.1; }
      if (!P.match.seat || P.match.seat.out) watch();
    } else sigils(dt, p);
    if (readyT > 0) readyT -= dt;
    for (const r of remotes.values()) {
      const pl = r.pl, f = min(1, dt * (P.where === 'match' ? 16 : 11)); pl.x += (r.tx - pl.x) * f; pl.y += (r.ty - pl.y) * f; if (pl.moving && !r.away) pl.anim += dt * 9;
      for (const k of ['attackT', 'castT', 'flash', 'iceT', 'twirlT']) if (pl[k] > 0) pl[k] -= dt;
      // blows that are drawn as light by their owner's game only
      if (pl.attackT > (r.at0 || 0) + 0.06) { const ch = pl.char; if (ch === 'direwolf' || ch === 'huntsman' || (ch === 'santa' && pl.path === 'crunch')) C.fx.slash(pl.x, pl.y - 13, pl.attackAng || 0, 1.1, 40, ch === 'direwolf' ? PALS.moon : ch === 'huntsman' ? PALS.steel : PALS.pepper, 0.2); } r.at0 = pl.attackT;
      for (const q of r.crew) { q.x += (q.tx - q.x) * f; q.y += (q.ty - q.y) * f; if (q.moving) q.anim += dt * 12; else if (!String(q.look).startsWith('wolf')) q.anim += dt * 2; }
      if (r.bubble && (r.bubble.t -= dt) <= 0) r.bubble = null;
    }
    if (life && P.where === 'lobby') life.update(dt, [p, ...[...remotes.values()].map((r) => r.pl)]);
    // tell the others where I am: often in a fight, less so in the lobby, and hardly at all when nothing changes
    tSend -= dt; if (tSend <= 0 && speaks()) { const s = mine(), j = JSON.stringify(s); tSend = 1 / (P.where === 'match' ? 15 : 10); if (j !== last || now() - lastAt > 4000) { last = j; lastAt = now(); line.send({ t: 'st', ...s }); } }
  };
  function storm(dt, p) {
    const s = stormAt(); if (s === null || now() < P.match.t0) return; const w = world, e = hypot((p.x - w.cx) / w.rx, (p.y - w.cy) / w.ry);
    if (e > s) { const t = (now() - P.match.t0) / 1000 - STORM_AT; p.hp -= p.maxHp * dt * (0.05 + 0.05 * (t / 30)); p.stormT = (p.stormT || 0) - dt; if (p.stormT <= 0) { p.stormT = 0.5; C.number(p.x, p.y - 40, round(p.maxHp * (0.025 + 0.025 * (t / 30))), '#bfe9ff'); H.sfx('freeze', 0.3); } if (p.hp <= 0) { p.hp = 0; p.dead = true; line.send({ t: 'down', by: '' }); } }
  }
  // how far out the blizzard stands (1 = the edge of the arena), or null before it comes
  const stormAt = () => { const t = P.where === 'match' ? (now() - P.match.t0) / 1000 - STORM_AT : -1; return t < 0 ? null : max(0.12, 1.08 - 0.96 * (t / STORM_FOR)); };

  /* ---- the sigils ---- */
  function sigils(dt, p) {
    near = null; let deck = null;
    for (const s of lobby.sigils) {
      const b = boards[s.mode], n = b.seats.length; s.n = n; s.heat += ((b.left !== null ? 1 : n ? 0.45 : 0) - s.heat) * min(1, dt * 3); const M = MODES[s.mode];
      if (hypot(p.x - s.x, (p.y - s.y) / 0.62) < SIGIL_R + 6) near = s;
      if (abs(p.x - s.deck.x) < DECK.w / 2 && abs(p.y - s.deck.y) < DECK.h / 2) deck = s;
      const it = lobby.interact.find((q) => q.sigil === s.mode); it.label = queued === s.mode ? `Step out (${n} of ${M.min} here)` : `Join: ${M.name} (${n} of ${M.min} here)`;
      if (b.left !== null) b.left = max(0, b.left - dt * 1000);
      if (queued === s.mode && b.left !== null) { const k = Math.ceil(b.left / 1000); if (k !== s.k) { s.k = k; if (k <= 5) H.sfx('click', 0.6); } }
    }
    if (queued && near?.mode !== queued) { queued = null; line.send({ t: 'step' }); H.ui.banner('You stepped off the sigil'); }
    if (deck && watching !== deck.mode && !queued) { if ((P.deckT = (P.deckT || 0) + dt) > 0.6) { watching = deck.mode; line.send({ t: 'watch', mode: deck.mode }); if (!boards[deck.mode].live) H.ui.banner(`Watching: ${MODES[deck.mode].name}. Wait here for the next match.`); } } else if (!deck) { P.deckT = 0; if (watching) { watching = null; line.send({ t: 'step' }); } }
  }
  P.act = (it) => {
    if (it.sigil) { if (queued === it.sigil) { queued = null; line.send({ t: 'step' }); } else { queued = it.sigil; line.send({ t: 'queue', mode: it.sigil }); H.sfx('magic', 0.7); H.ui.banner(MODES[it.sigil].short); } return true; }
    if (it.say) { H.talk(life.talk(it)); return true; }
    return false;
  };

  /* ---- watching ---- */
  function watch() {
    const g = P.match, up = [...remotes.values()].filter((r) => r.seat && !r.seat.out);
    if (H.input.pressed('attack') || H.input.pressed('act')) { const i = up.findIndex((r) => r.id === g.eye); g.eye = i + 1 >= up.length ? null : up[i + 1].id; }
    if (g.eye && !up.some((r) => r.id === g.eye)) g.eye = null;
  }
  // where the camera looks (null: at my own hero)
  P.camera = () => {
    if (P.where !== 'match' || (P.match.seat && (!P.match.seat.out || now() - (P.match.fellAt = P.match.fellAt || now()) < 1300))) return null;
    const up = [...remotes.values()].filter((r) => r.seat && !r.seat.out), one = up.find((r) => r.id === P.match.eye); if (one) return { x: one.pl.x, y: one.pl.y };
    return up.length ? { x: up.reduce((a, r) => a + r.pl.x, 0) / up.length, y: up.reduce((a, r) => a + r.pl.y, 0) / up.length } : { x: world.cx, y: world.cy };
  };

  /* ---------------------------------------------------------------- drawing */
  P.drawables = (cx, cy, w, h) => {
    const out = life && P.where === 'lobby' ? life.drawables(cx, cy, w, h) : [];
    for (const r of remotes.values()) {
      if (r.gone || (P.where === 'lobby' && !r.seen)) continue; if (!r.away) for (const q of r.crew) out.push({ y: q.y, draw: (ctx, x, y) => drawFriend(ctx, H.art, q, x, y) });
      out.push({ y: r.pl.y, draw: (ctx, x, y, t) => { ctx.save(); if (r.away) ctx.filter = 'grayscale(1) opacity(0.5)'; else if (r.pl.unseen && foe(r)) ctx.globalAlpha = 0.25; if (r.pl.unseen && foe(r)) { ghost(ctx, r, x, y, t); } else r.pl.draw(ctx, x, y, t); ctx.restore(); if (r.pl.iceT > 0) ice(ctx, r.pl, x, y, t); } });
    }
    const p = me(); if (p.iceT > 0) out.push({ y: p.y + 0.1, draw: (ctx, x, y, t) => ice(ctx, p, x, y, t) });
    return out;
  };
  // someone lying in wait: only a shimmer
  function ghost(ctx, r, cx, cy, t) { const x = round(r.pl.x - cx), y = round(r.pl.y - cy); ctx.globalAlpha = 0.16 + 0.1 * sin(t * 3); ctx.fillStyle = '#d8eeff'; for (let i = 0; i < 9; i++) ctx.fillRect(x - 8 + ((i * 7) % 17), y - 4 - ((i * 11) % 28), 2, 2); }
  function ice(ctx, p, cx, cy, t) { const x = round(p.x - cx), y = round(p.y - cy); ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#9fdcff'; for (let i = 0; i < 26; i += 2) { const w = 7 + round(5 * sin((i / 26) * PI)); ctx.fillRect(x - w, y - i - 2, w * 2, 1); } ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) ctx.fillRect(x - 9 + i * 6, y - 6 - ((i * 9 + floor(t * 6)) % 22), 1, 3); ctx.restore(); }
  const text = (ctx, s, x, y, c, align = 'center') => { ctx.textAlign = align; ctx.fillStyle = '#000000'; ctx.fillText(s, x + 1, y + 1); ctx.fillStyle = c; ctx.fillText(s, x, y); };
  // a name over a head: symbol, name and PvP level, and the title under it
  function plate(ctx, x, y, name, rank, c, bar, dim) {
    const s = `${name} ${rank.level}`, w = ctx.measureText(s).width, im = emblem(rank.rank), x0 = round(x - (w + 15) / 2);
    ctx.globalAlpha = dim ? 0.5 : 1; ctx.drawImage(im, x0, y - 10); text(ctx, name, x0 + 15, y, c, 'left'); text(ctx, String(rank.level), x0 + 15 + round(w - ctx.measureText(String(rank.level)).width), y, metal(rank.rank), 'left');
    if (bar !== null) { const q = 26; ctx.fillStyle = '#120c14'; ctx.fillRect(x - q / 2 - 1, y + 2, q + 2, 4); ctx.fillStyle = bar[1]; ctx.fillRect(x - q / 2, y + 3, max(1, round(q * clamp(bar[0], 0, 1))), 2); }
    ctx.globalAlpha = 1;
  }
  P.drawOver = (ctx, cx, cy, t) => {
    ctx.save(); ctx.font = '8px "Press Start 2P", monospace'; ctx.textBaseline = 'bottom'; const p = me(), g = P.match;
    if (P.where === 'lobby') for (const s of lobby.sigils) {
      const x = round(s.x - cx), y = round(s.y - cy), b = boards[s.mode], M = MODES[s.mode]; if (x < -160 || y < -60 || x > ctx.canvas.width + 160 || y > ctx.canvas.height + 160) continue;
      const y0 = y - 84; text(ctx, M.name, x, y0, MODE_COLOR[s.mode]); text(ctx, b.left !== null ? `Starts in ${Math.ceil(b.left / 1000)}` : b.seats.length ? `Waiting: ${b.seats.length} of ${M.min}` : M.short, x, y0 + 11, b.left !== null ? '#ffffff' : '#bcd0ec');
      const dx = round(s.deck.x - cx), dy = round(s.deck.y - cy); if (hypot(p.x - s.deck.x, p.y - s.deck.y) < 130) text(ctx, b.live ? 'A match is on: step up to watch' : b.watch ? `${b.watch} watching` : 'Step up here to watch', dx, dy - 34, '#e8d8b8');
      if (b.left !== null) { ctx.font = '24px "Press Start 2P", monospace'; ctx.globalAlpha = 0.6 + 0.4 * ((b.left / 1000) % 1); text(ctx, String(Math.ceil(b.left / 1000)), x, y - 10, '#ffffff'); ctx.globalAlpha = 1; ctx.font = '8px "Press Start 2P", monospace'; }
    }
    for (const r of remotes.values()) {
      if (r.gone || (!r.seen && P.where === 'lobby') || (P.where === 'match' && (!r.seat || r.seat.out))) continue; const bad = foe(r); if (bad && r.pl.unseen) continue;
      const x = round(r.pl.x - cx), y = round(r.pl.y - cy - (r.pl.char === 'direwolf' ? 34 : 42) - (P.where === 'lobby' ? 9 : 0) - (r.pl.z || 0)); plate(ctx, x, y, r.name, r.rank, r.away ? '#8a8a96' : P.where === 'match' ? (bad ? '#ff9a8a' : r.seat && !g.seat ? ['#8fc7f0', '#ffb08a', '#9affb0', '#ffe08a', '#d8b0ff', '#ffb0d8'][r.seat.team] : '#9affb0') : '#ffd36b', P.where === 'match' ? [r.pl.hp / (r.pl.maxHp || 1), bad || !g.seat ? '#ff6b5e' : '#7dff9a'] : null, r.away);
      if (P.where === 'lobby') text(ctx, r.rank.title, x, y + 10, metal(r.rank.rank)); if (r.away) text(ctx, 'connection lost', x, y - 11, '#ff8a7a');
      if (r.bubble) drawBubble(ctx, x, y - 10, r.bubble.text, min(1, r.bubble.t * 2));
    }
    if (P.where === 'lobby') { const k = pvpOf(P.points), x = round(p.x - cx), y = round(p.y - cy - (p.char === 'direwolf' ? 43 : 51) - (p.z || 0)); if (!p.bubble) { plate(ctx, x, y, P.name, k, '#ffffff', null); text(ctx, k.title, x, y + 10, metal(k.rank)); } }
    else if (g.seat && !g.over) { // an arrow at the edge of the screen for anyone out of sight
      const W = ctx.canvas.width, h = ctx.canvas.height; for (const r of remotes.values()) if (foe(r) && !r.pl.unseen) { const x = r.pl.x - cx, y = r.pl.y - 16 - cy; if (x > -4 && y > -4 && x < W + 4 && y < h + 4) continue; const a = atan2(y - h / 2, x - W / 2), q = min((W / 2 - 14) / max(0.01, abs(cos(a))), (h / 2 - 26) / max(0.01, abs(sin(a)))), ax = W / 2 + cos(a) * q, ay = h / 2 + sin(a) * q; for (let i = 0; i < 7; i++) { ctx.fillStyle = i < 2 ? '#ffffff' : '#ff6b5e'; for (let j = -i; j <= i; j += 1) ctx.fillRect(round(ax - cos(a) * i - sin(a) * j * 0.7), round(ay - sin(a) * i + cos(a) * j * 0.7), 1, 1); } }
    }
    ctx.restore();
  };
  // the blizzard, closing in
  P.drawStorm = (ctx, cx, cy, t) => {
    const s = stormAt(); if (s === null) return; const W = ctx.canvas.width, h = ctx.canvas.height, w = world, x = w.cx - cx, y = w.cy - cy; ctx.save();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.rect(0, 0, W, h); ctx.ellipse(x, y, w.rx * (s + i * 0.05), w.ry * (s + i * 0.05), 0, 0, PI * 2, true); ctx.fillStyle = 'rgba(222,234,248,0.24)'; ctx.fill('evenodd'); }
    for (let i = 0; i < 230; i++) { const px = (i * 131.7 - t * (260 + (i % 5) * 70) - cx) % W, X = px < 0 ? px + W : px, py = (i * 71.3 + t * (60 + (i % 7) * 22) - cy) % h, Y = py < 0 ? py + h : py; if (hypot((X - x) / w.rx, (Y - y) / w.ry) < s) continue; ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.75)' : 'rgba(190,214,240,0.8)'; ctx.fillRect(round(X), round(Y), 5 + (i % 6), 1 + (i % 3 === 0)); }
    ctx.restore();
  };
  P.drawHud = (ctx) => {
    const [W, h, l] = H.size(), p = me(), g = P.match, K = pvpOf(P.points); ctx.save(); ctx.font = '8px "Press Start 2P", monospace'; ctx.textBaseline = 'top'; const big = (s, y, c, z = 24) => { ctx.font = `${z}px "Press Start 2P", monospace`; text(ctx, s, round(W / 2), round(y), c); ctx.font = '8px "Press Start 2P", monospace'; };
    if (!g || (g.seat && !g.seat.out)) { ctx.fillStyle = '#1a1220'; ctx.fillRect(6 + l, 6, 84, 13); ctx.fillStyle = '#5a1e22'; ctx.fillRect(7 + l, 7, 82, 7); const w = round((82 * p.hp) / p.maxHp); ctx.fillStyle = '#d8433b'; ctx.fillRect(7 + l, 7, w, 7); ctx.fillStyle = '#ff8a7a'; ctx.fillRect(7 + l, 7, w, 1); if (p.shield > 0) { ctx.fillStyle = '#bfe9ff'; ctx.fillRect(7 + l, 12, round(82 * min(1, p.shield / p.maxHp)), 2); } ctx.fillStyle = '#1f2c44'; ctx.fillRect(7 + l, 15, 82, 3); ctx.fillStyle = metal(K.rank); ctx.fillRect(7 + l, 15, round((82 * K.into) / K.need), 3); }
    if (g) {
      const t = (now() - g.t0) / 1000, left = STORM_AT - t;
      if (!g.over) {
        text(ctx, t < 0 ? 'Get ready' : left > 0 ? `${floor(left / 60)}:${String(floor(left % 60)).padStart(2, '0')}` : 'The blizzard closes in', W / 2, 22, left > 20 || t < 0 ? '#ffffff' : '#bfe9ff');
        if (t < 0) { const n = Math.ceil(-t); if (n <= 3) big(String(n), h * 0.3, '#ffd36b', 32); else big(g.M.name, h * 0.3, MODE_COLOR[g.mode], 16); } else if (readyT > 0) big('Fight!', h * 0.3, '#ffffff', 24);
        if (!g.seat || g.seat.out) { const e = remotes.get(g.eye); text(ctx, g.seat ? 'You are out. Watching the rest...' : 'Watching', W / 2, h - 58, '#bcd0ec'); text(ctx, e ? `Following ${e.name}` : 'Seeing everyone', W / 2, h - 46, '#e8d8b8'); }
      } else {
        const o = g.over, u = min(1, (now() - o.at) / 500), m = o.mine, wide = min(W - 20, 300), y = round(h * 0.5 - 62), rows = g.n > 2 ? o.res.slice().sort((a, b) => a.place - b.place || b.won - a.won) : [];
        ctx.globalAlpha = 0.86 * u; ctx.fillStyle = '#0c1024'; ctx.fillRect(round(W / 2 - wide / 2), y, wide, (m ? 92 : 40) + rows.length * 12); ctx.fillStyle = m?.won ? '#f0c94e' : '#5b6f94'; ctx.fillRect(round(W / 2 - wide / 2), y, wide, 2); ctx.globalAlpha = u;
        big(m ? (m.won ? 'Victory!' : o.team === null ? 'A draw' : 'Well fought') : o.top.length ? `${o.top.map((q) => q.name).join(' and ')} win${o.top.length > 1 ? '' : 's'}!` : 'A draw', y + 12, m?.won || !m ? '#ffd36b' : '#cfe0f6', m ? 16 : o.top.length > 1 ? 8 : 12);
        if (m) {
          const f = clamp((now() - o.at - 700) / 1500, 0, 1), cur = pvpOf(m.was + m.pts * f), up = o.b.level > o.a.level && f >= 1, bw = wide - 60; text(ctx, `+${round(m.pts * f)} PvP points`, W / 2, y + 36, '#ffffff'); ctx.drawImage(emblem(cur.rank), round(W / 2 - bw / 2 - 17), y + 49); ctx.fillStyle = '#1f2c44'; ctx.fillRect(round(W / 2 - bw / 2), y + 53, bw, 5); ctx.fillStyle = metal(cur.rank); ctx.fillRect(round(W / 2 - bw / 2), y + 53, round((bw * cur.into) / cur.need), 5);
          text(ctx, up ? (o.b.rank > o.a.rank ? `New title: ${o.b.title}!` : `PvP level ${o.b.level}!`) : `Level ${cur.level}  ${cur.title}`, W / 2, y + 66, up ? '#ffd36b' : metal(cur.rank)); if (up && !o.rung) { o.rung = true; H.sfx('level', 1); if (o.b.rank > o.a.rank) say(`${P.name} is now ${/^[AEIOU]/.test(o.b.title) ? 'an' : 'a'} ${o.b.title}.`); }
        }
        rows.forEach((q, i) => text(ctx, `${g.mode === 'teams' ? (q.won ? 'Won:' : 'Lost:') : q.place + '.'} ${q.name}  +${q.pts}`, W / 2, y + (m ? 84 : 38) + i * 12, q.id === myId ? '#ffffff' : '#9fb0c8'));
      }
    }
    ctx.restore();
  };
  P.lights = (cx, cy) => [...remotes.values()].filter((r) => !r.gone).map((r) => ({ x: r.pl.x - cx, y: r.pl.y - 18 - cy }));
  P.objective = () => { if (away) return 'Reconnecting...'; if (P.where === 'match') return ''; const n = remotes.size; return queued ? `${MODES[queued].name}: ${boards[queued].left !== null ? 'get ready' : 'waiting for others'}` : (n ? `${n + 1} players here. Pick a sigil` : 'Nobody else here yet'); };
  P.song = () => { const g = P.match; if (!g) return ['lantern', 1.5]; if (g.over) return [g.over.mine?.won ? 'victory' : 'lantern', 0.6]; return [stormAt() !== null ? 'boss2' : 'boss', 0.8]; };
  P.say = (t) => line && line.send({ t: 'say', text: t });
  P.level = () => line && line.send({ t: 'level', level: me().level });
  // giving up a match, or leaving the watchers
  P.quit = () => { if (P.where === 'match') line.send({ t: 'quit' }); };
  // what may be kept from here: what was learned, chosen or put on. Nothing else about the character
  P.saveFor = (old, p) => ({ ...old, p: { ...old.p, points: p.points, flakes: p.flakes, slots: p.slots, gear: p.gear, bag: p.bag } });
  P.debug = { boards, get myId() { return myId; }, struck, rivals, get queued() { return queued; }, get world() { return world; } };
  return P;
}

/* ---------------------------------------------------------------- the practice yard */
// A straw man that counts. It shows the damage of the last few seconds, and never falls.
class Dummy {
  constructor(d) { Object.assign(this, { x: d.x, y: d.y, big: d.big, custom: true, dummy: true, type: 'dummy', T: { name: 'Practice Dummy', r: d.big ? 12 : 9, xp: 0, hp: 100, big: true }, state: 'chase', hp: 1e9, maxHp: 1e9, kx: 0, ky: 0, stunT: 0, slowT: 0, alertT: 0, cdT: 0, fl: 1, flash: 0, tauntT: 0, dead: false, log: [], wob: 0, wv: 0, hx: d.x, hy: d.y, sum: 0, best: 0 }); this.immovable = true; }
  onHit(raw, o) { this.wv += 5 + min(8, raw * 0.02); this.log.push([now(), max(1, round(raw))]); void o; return raw; }
  update() { this.stay(); }
  stay() {
    this.x = this.hx; this.y = this.hy; this.kx = this.ky = 0; this.hp = 1e9; const t = now(); this.log = this.log.filter((q) => t - q[0] < 4000);
    this.sum = this.log.reduce((a, q) => a + q[1], 0); this.dps = this.log.length > 1 ? this.sum / max(1, (t - this.log[0][0]) / 1000) : 0; if (!this.log.length) this.best = 0; this.best = max(this.best, this.dps);
  }
  draw(ctx, cx, cy, t) {
    if (this.stunT > 0) this.stay(); this.wv += -this.wob * 0.6; this.wv *= 0.86; this.wob += this.wv * 0.12; const x = round(this.x - cx), y = round(this.y - cy), k = this.big ? 1.35 : 1, lean = clamp(this.wob, -5, 5);
    ctx.fillStyle = 'rgba(20,30,60,0.25)'; ctx.fillRect(x - round(9 * k), y - 1, round(18 * k), 3); const f = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(round(x + a * k + (lean * -b) / 26), round(y + b * k), Math.ceil(w * k), Math.ceil(h * k)); }, hot = this.flash > 0, s = hot ? '#ffffff' : '#d8b25a', d = hot ? '#ffffff' : '#a8823a', o = '#2a1c14';
    f(-2, -8, 4, 9, o); f(-1, -8, 2, 8, '#6a4a34'); f(-13, -21, 26, 5, o); f(-12, -20, 24, 3, '#8a6448'); f(-7, -25, 14, 18, o); f(-6, -24, 12, 16, s); for (let i = 0; i < 4; i++) f(-6 + ((i * 5) % 9), -22 + i * 4, 3, 1, d); f(-6, -17, 12, 2, '#b8443c'); f(-6, -36, 12, 12, o); f(-5, -35, 10, 10, s); f(-3, -31, 2, 2, o); f(1, -31, 2, 2, o); f(-2, -28, 4, 1, o); f(-6, -38, 12, 3, '#b8443c'); f(-3, -41, 6, 3, '#b8443c'); f(-14, -21, 3, 5, s); f(11, -21, 3, 5, s);
    if (this.stunT > 0) { ctx.globalAlpha = 0.5; f(-8, -36, 16, 36, '#9fdcff'); ctx.globalAlpha = 1; }
    if (this.log.length) { ctx.save(); ctx.font = '8px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; const a = `${round(this.dps || this.sum)}/s`, b = String(this.sum), yy = round(y - 46 * k); for (const [q, z, c] of [[a, 0, '#ffd36b'], [b, 10, '#9fb0c8']]) { ctx.fillStyle = '#000000'; ctx.fillText(q, x + 1, yy - z + 1); ctx.fillStyle = c; ctx.fillText(q, x, yy - z); } ctx.restore(); }
    void t;
  }
}
export { TITLES };
