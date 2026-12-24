// The Sled Race: down Halfmoon Hill from left to right, four sleds at a time (villagers take the empty ones).
// The hill does the pushing; the hero only steers. Dash is a burst of speed, roll is a hop, and every ability works, but
// against another racer it only slows, spins and shoves. Each player's game runs its own sled; the host's runs the villagers.
// Creatures block the narrow places. Each game has its own, but one that falls is gone for everybody.
import { Enemy } from './combat.js';
import { FAMILIES } from './mobs.js';
import { START_X } from './grounds.js';
import { critterArt } from './critters.js';
const { hypot, min, max, round, floor, abs, cos, sin, PI, sign } = Math, R = Math.random, TAU = PI * 2, clamp = (v, a, b) => max(a, min(b, v)), now = () => performance.now();
export const HILL = { speed: 238, steer: 182, boost: 1.5, slow: 0.58, hop: 158, ramp: 236, fall: 620 };
const COLORS = ['#d8433b', '#4f86c8', '#5aa85a', '#d49a3a'], BOTS = ['Oskar', 'Tilde', 'Bram'];

/* ---------------------------------------------------------------- one sled on the hill */
class Ride {
  constructor(course, x, v) { this.c = course; const [px, py] = course.at(x, v); Object.assign(this, { x: px, y: py, sp: 0, lat: 0, z: 0, vz: 0, spin: 0, boost: 0, slow: 0, safe: 0, imm: 0, slowImm: 0, i: 0, had: new Set(), k: 1, tracks: [] }); }
  get v() { return this.c.side(this.x, this.y); }
  crash(hard) { if (this.safe > 0) return false; this.spin = hard ? 0.8 : 0.5; this.sp *= hard ? 0.16 : 0.35; this.boost = 0; this.safe = 1.5; this.lat *= -0.4; return true; }
  hurt(o) { // what a rival's spell (or a creature's blow) does to a sled
    if (this.safe > 0 || this.z > 16) return false; let did = false;
    if ((o.s || 0) > 0.2 && this.imm <= 0) { this.spin = 0.3 + min(0.5, o.s * 0.3); this.imm = 3.4; this.boost = 0; did = true; }
    if (this.slowImm <= 0) { this.slow = max(this.slow, 0.5 + min(0.8, (o.w || 0) * 0.3)); this.slowImm = this.slow + 1.3; did = true; }
    if (did) { this.lat += clamp((o.ky || 0) * 0.5, -140, 140); this.sp = clamp(this.sp + clamp((o.kx || 0) * 0.3, -70, 70), 20, 460); } return did;
  }
  // on: { hit(thing), coin(thing), gift(thing), ramp(), zoom() }
  step(dt, m, on = {}) {
    const c = this.c, H = HILL; for (const k of ['spin', 'boost', 'slow', 'safe', 'imm', 'slowImm']) if (this[k] > 0) this[k] -= dt;
    const air = this.z > 0 || this.vz > 0, free = this.spin <= 0;
    let want = H.speed * this.k * (m.x > 0 ? 1 + 0.07 * m.x : 1 + 0.3 * m.x) * (this.boost > 0 ? H.boost : 1) * (this.slow > 0 ? H.slow : 1); if (!free) want *= 0.22; if (this.out) want *= 0.3;
    this.sp += clamp(want - this.sp, -(free ? 210 : 420) * dt, (this.boost > 0 ? 620 : 165) * dt);
    const wl = free ? m.y * H.steer * (0.55 + 0.45 * min(1, this.sp / 160)) : 0; this.lat += clamp(wl - this.lat, -(air ? 260 : 950) * dt, (air ? 260 : 950) * dt);
    const a = c.tilt(this.x), x0 = this.x; this.x += (this.sp * cos(a) - this.lat * sin(a)) * dt; this.y += (this.sp * sin(a) + this.lat * cos(a)) * dt;
    if (air) { this.vz -= H.fall * dt; this.z += this.vz * dt; if (this.z <= 0) { this.z = 0; this.vz = 0; this.landed = 0.2; } } if (this.landed > 0) this.landed -= dt;
    // the banks
    const w = c.half(this.x) - 9, v = this.v; if (abs(v) > w) { const [px, py] = c.at(this.x, sign(v) * w); this.x = max(x0, px); this.y = py + (c.mid(this.x) - c.mid(px)); this.lat *= -0.35; this.sp *= 1 - 1.4 * dt; if (on.rub) on.rub(); }
    // whatever lies here
    const T = c.things; while (this.i < T.length && T[this.i].x < this.x - 260) this.i++;
    for (let i = this.i; i < T.length && T[i].x < this.x + 300; i++) {
      const q = T[i]; if (!q.r || abs(q.x - this.x) > 50 || hypot(q.x - this.x, (q.y - this.y) * 1.1) > q.r + 7) continue;
      if (q.kind === 'cookie') { if (on.coin && !this.had.has(q.id)) { this.had.add(q.id); on.coin(q); } }
      else if (q.kind === 'gift') { if (!this.had.has(q.id)) { this.had.add(q.id); if (on.gift) on.gift(q); else this.boost = max(this.boost, 0.9); } }
      else if (q.kind === 'boost') { if (this.z < 4 && this.boost < 0.8) { this.boost = 1.15; if (on.zoom) on.zoom(q); } }
      else if (q.kind === 'ramp') { if (this.z <= 0 && free) { this.vz = H.ramp; this.z = 0.5; this.sp = max(this.sp, 262); if (on.ramp) on.ramp(q); } }
      else if (this.z < (q.kind === 'log' ? 6 : 15)) { const hard = q.kind !== 'log'; if (this.crash(hard)) { this.lat = sign((this.y - q.y) * cos(a) - (this.x - q.x) * sin(a) || 1) * 110; if (on.hit) on.hit(q); } }
    }
    if (this.z <= 0 && this.sp > 60) { this.tracks.push([this.x, this.y]); if (this.tracks.length > 34) this.tracks.shift(); }
  }
  hop() { if (this.z > 0 || this.spin > 0) return false; this.vz = HILL.hop; this.z = 0.5; return true; }
}

/* ---------------------------------------------------------------- drawing one */
const sleds = new Map();
function sledPic(c) {
  if (sleds.has(c)) return sleds.get(c); const cv = document.createElement('canvas'); cv.width = 36; cv.height = 15; const g = cv.getContext('2d'), f = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  f(1, 11, 30, 3, '#1a1218'); f(30, 8, 3, 5, '#1a1218'); f(32, 4, 3, 6, '#1a1218'); f(2, 12, 28, 1, '#cfd8e6'); f(30, 11, 2, 1, '#cfd8e6'); f(31, 9, 1, 2, '#cfd8e6'); f(33, 5, 1, 4, '#cfd8e6'); // the runner
  for (const x of [6, 22]) { f(x, 6, 3, 6, '#1a1218'); f(x + 1, 6, 1, 6, '#8a6448'); } f(0, 2, 29, 5, '#1a1218'); f(1, 3, 27, 3, c); f(1, 3, 27, 1, '#ffffff66'); f(9, 3, 1, 3, '#00000033'); f(19, 3, 1, 3, '#00000033'); f(28, 1, 3, 4, '#1a1218'); f(29, 2, 1, 2, c); sleds.set(c, cv); return cv;
}
// look: { tracks, tilt, spin, boost, slow, color, set }
function drawSled(ctx, x0, y0, z, cx, cy, t, o) {
  const x = round(x0 - cx), y = round(y0 - cy); ctx.fillStyle = 'rgba(120,145,185,0.5)'; if (o.tracks) for (const [a, b] of o.tracks) { ctx.fillRect(round(a - cx) - 8, round(b - cy) - 2, 3, 1); ctx.fillRect(round(a - cx) - 8, round(b - cy) + 3, 3, 1); }
  const sq = max(0.5, 1 - z / 60); ctx.fillStyle = 'rgba(20,30,60,0.3)'; for (let k = -4; k <= 4; k++) { const w = round(17 * sq * Math.sqrt(1 - (k / 4.6) ** 2)); ctx.fillRect(x - w, y + k, w * 2, 1); }
  ctx.save(); ctx.translate(x, y - round(z)); const spin = o.spin > 0; if (!spin) ctx.rotate(o.tilt * 0.85 - clamp(z / 90, 0, 0.3)); else ctx.scale(cos(t * 16) || 0.1, 1);
  if (o.boost > 0) for (let i = 0; i < 7; i++) { ctx.fillStyle = ['#6dffb0', '#ffffff', '#9fdcff'][(i + floor(t * 20)) % 3]; ctx.fillRect(-20 - ((i * 13 + floor(t * 260)) % 34), -9 + ((i * 5) % 11), 9 + (i % 4) * 4, 1); }
  const set = o.set, im = spin ? set[['right', 'down', 'left', 'up'][floor(t * 14) % 4]][1] : set.right[1], wide = im.width > 40; if (o.slow > 0) ctx.filter = 'hue-rotate(150deg) brightness(1.2)';
  ctx.drawImage(im, 0, 0, im.width, im.height - 5, round(-im.width / 2) - (wide ? 2 : 3), -im.height - 3 + (o.landed > 0 ? 2 : 0), im.width, im.height - 5); ctx.filter = 'none'; ctx.drawImage(sledPic(o.color), -17, -13); ctx.restore();
}
const heroSet = (art, pl) => (pl.char && pl.char !== 'santa' && art.heroes[pl.char] ? art.heroes[pl.char].set : art.suits[pl.path || 'classic'].set);

/* ---------------------------------------------------------------- the race */
export function sledGame(S) {
  const { C, H, p, w, g } = S, K = w.course, seats = g.seats, place0 = (i) => (i - 1.5) * 52, mine = seats.findIndex((s) => s.id === S.X.id()), done = new Map(), gone = new Set(), called = new Set(), colorOf = (i) => COLORS[i % 4];
  const ride = new Ride(K, START_X - 30, place0(mine)), A = critterArt(H.art); let bots = [], tBots = 0, firstIn = 0, k3 = 9, rubT = 0, sent = false, best0 = H.best('sled');
  for (let i = seats.length; i < 4; i++) { const n = i - seats.length, r = new Ride(K, START_X - 30, place0(i)); bots.push({ n, id: 'bot' + n, name: BOTS[n], ride: r, set: A.folk[(n + g.seed) % A.folk.length], color: colorOf(i), skill: 0.955 + 0.022 * n + (g.seed % 7) * 0.002, aim: 0, tThrow: 7 + n * 2, tDash: 4 + n * 2.4, tThink: 0 }); }
  p.inv = { potion: 0 };
  const remote = (r) => { const i = seats.findIndex((s) => s.id === r.id); return i < 0 ? 0 : i; }, pos = (q) => (q.ride ? q.ride.x : q.r.pl.x);
  const racers = () => [{ id: S.X.id(), name: S.P.name, ride, me: true, color: colorOf(mine) }, ...S.others().map((r) => ({ id: r.id, name: r.name, r, color: colorOf(remote(r)) })), ...bots];
  // first by time, then by how far down the hill
  const standing = () => racers().sort((a, b) => (done.has(a.id) || done.has(b.id) ? (done.get(a.id) ?? 1e9) - (done.get(b.id) ?? 1e9) : pos(b) - pos(a)));
  const lead = () => max(...racers().map(pos));

  /* ---- my own sled */

  const on = {
    coin: (q) => { p.cookies = (p.cookies || 0) + 1; H.sfx('coin', 0.5); C.burst(q.x, q.y - 6, ['#cf8c4a', '#ffffff'], 6, 50); },
    gift: (q) => { C.burst(q.x, q.y - 8, ['#ffd36b', '#ffffff', '#ff8a9a'], 22, 110); H.sfx('key', 0.6); for (const k in p.cd) p.cd[k] = 0; for (const k in p.uses) p.uses[k] = { n: 9, t: 0 }; p.uses = {}; ride.boost = max(ride.boost, 0.6); S.big('Everything is ready again', '#ffd36b', 1.1); },
    hit: (q) => { H.sfx(q.kind === 'log' ? 'land' : 'crash', 0.7); C.shake(q.kind === 'log' ? 3 : 6); C.burst(q.x, q.y - 8, ['#ffffff', '#dfe8f4', '#a9bedb'], 24, 130); },
    ramp: () => { H.sfx('whistle', 0.4); H.sfx('dash', 0.6); }, zoom: () => { H.sfx('spell', 0.6); }, rub: () => { if (rubT <= 0) { rubT = 0.12; H.sfx('step', 0.5); C.burst(p.x, p.y, ['#ffffff', '#dfe8f4'], 4, 60); } },
  };
  p.sled = {
    hurt: (o) => { const did = ride.hurt(o); if (did) { H.sfx('hurt', 0.5); C.shake(2); C.burst(p.x, p.y - 12, ['#ffffff', '#ffd9c0'], 10, 80); } return did; },
    drive(dt, input, world, frozen, combat) {
      const m = frozen || S.time() < 0 ? { x: 0, y: 0 } : input.move(), can = !frozen && S.time() >= 0 && !ride.done; if (rubT > 0) rubT -= dt;
      if (S.time() < 0) { place(); return; }
      // abilities that carry the hero along (a charge, a leap, a blink) become speed and height
      if (p.run) { const r = p.run; r.t -= dt; ride.boost = max(ride.boost, 0.12); r.a = K.tilt(ride.x); r.tick(dt); if (r.t <= 0) { p.run = null; r.end(); } }
      if (p.leapT > 0) { if (!p.leapOn) { p.leapOn = true; ride.vz = 210; ride.z = max(ride.z, 0.5); } if ((p.leapT -= dt) <= 0) { p.leapT = 0; p.leapOn = false; const f = p.leapEnd; p.leapEnd = null; if (f) f(); } }
      if (hypot(p.x - ride.x, p.y - ride.y) > 34) ride.boost = max(ride.boost, 0.7);
      if (can && p.buf.dash > 0 && p.cd.dash <= 0) { p.buf.dash = 0; p.cd.dash = p.cdMax.dash = 4.2 * p.mobilityMult(); ride.boost = 0.95; ride.spin = 0; p.dashHit = null; H.sfx('dash'); C.fx.wave(p.x, p.y, 24, { c: '#6dffb0', hi: '#ffffff' }, { w: 3 }); }
      if (can && p.buf.roll > 0 && p.cd.roll <= 0 && ride.hop()) { p.buf.roll = 0; p.cd.roll = p.cdMax.roll = 1.3 * p.mobilityMult(); H.sfx('roll'); }
      if (ride.boost > 0 && p.has('comettrail')) combat.hitCircle(p.x, p.y - 8, 26, p.power * 1.8, 150, { once: (p.dashHit = p.dashHit || new Set()), slow: 0.6 });
      ride.k = band(ride.x); const z0 = ride.z; ride.step(dt, m, on); if (z0 > 0 && ride.z <= 0) { H.sfx('land', 0.6); C.burst(ride.x, ride.y, ['#ffffff', '#dfe8f4'], 9, 70); }
      if (ride.sp > 120 && ride.z <= 0 && R() < dt * 40) C.parts.push({ x: ride.x - 16, y: ride.y + (R() - 0.5) * 8, vx: -ride.sp * 0.25, vy: -20 - R() * 40, life: 0.45, max: 0.45, c: R() < 0.5 ? '#ffffff' : '#dfe8f4', size: 1 + (R() < 0.4), grav: 90 });
      place(); if (can) { p.moveDir = K.tilt(ride.x); p.actions(combat, world, input); if (p.run) p.run.steer = false; }
      if (!ride.done && ride.x >= K.FIN) { ride.done = ride.out = true; const tm = S.time(); done.set(S.X.id(), tm); S.send({ k: 'fin', tm }); H.sfx('finale', 0.9); C.burst(p.x, p.y - 20, ['#ffd36b', '#ffffff', '#7dff9a', '#ff8a9a'], 60, 190, 60, 1.4); const n = standing().findIndex((q) => q.me) + 1; S.big(['', 'First!', 'Second!', 'Third!', 'Fourth!'][n], n === 1 ? '#ffd36b' : '#ffffff', 3); }
    },
  };
  function place() { p.x = ride.x; p.y = ride.y; p.z = ride.z; const a = K.tilt(ride.x); p.vx = ride.sp * cos(a); p.vy = ride.sp * sin(a); p.dir = 'right'; p.moving = false; p.anim = 0; p.hp = p.maxHp; p.spinT = max(0, ride.spin); p.zoomT = max(0, ride.boost); p.slowT = max(0, ride.slow); p.sqx = p.sqy = 1; p.prints = []; p.trail = []; p.dashT = p.rollT = 0; }
  // whoever is behind gets a little help from the hill
  const band = (x) => 1 + 0.11 * clamp((lead() - x) / 900, 0, 1);
  p.sledArt = (ctx, cx, cy, t) => drawSled(ctx, p.x, p.y, ride.z, cx, cy, t, { tracks: ride.tracks, tilt: K.tilt(p.x), spin: ride.spin, boost: ride.boost, slow: ride.slow, landed: ride.landed, color: colorOf(mine), set: heroSet(H.art, p) });

  /* ---- the others, as something my spells can hit */
  class Racer { constructor(q) { Object.assign(this, { q, racer: true, custom: true, x: 0, y: 0, hp: 1e6, maxHp: 1e6, T: { name: q.name, r: 11, xp: 0, hp: 100 }, type: 'racer', state: 'chase', kx: 0, ky: 0, stunT: 0, slowT: 0, alertT: 0, cdT: 0, fl: 1, flash: 0, tauntT: 0, dead: false }); } update() { /* their own game moves them */ } draw() { /* and they are drawn below */ } }
  function stand() {
    const all = racers().filter((q) => !q.me); for (const q of all) { const e = C.enemies.find((o) => o.racer && o.q.id === q.id); if (!e) C.enemies.push(new Racer(q)); else e.q = q; }
    for (const e of C.enemies) if (e.racer) {
      const at = e.q.ride || e.q.r.pl, z = e.q.ride ? e.q.ride.z : e.q.r.pl.z || 0; if (e.stunT > (e.st || 0) + 0.1) (e.acc = e.acc || { s: 0, w: 0, kx: 0, ky: 0 }).s = max(e.acc.s, e.stunT); e.x = at.x; e.y = at.y; e.kx = e.ky = 0; e.air = null; e.st = e.stunT = 0; e.slowT = 0; e.hp = 1e6; e.bleedT = 0; e.untargetable = z > 16 || done.has(e.q.id) || S.time() < 1.5 || !all.some((q) => q.id === e.q.id);
      if (e.acc && (e.tSend = (e.tSend || 0) - 1 / 60) <= 0) { const a = e.acc; e.acc = null; e.tSend = 0.1; const o = { s: a.s, w: a.w, kx: round(a.kx), ky: round(a.ky) }; if (e.q.r) S.X.line.send({ t: 'hit', to: e.q.id, ...o }); else if (S.host()) e.q.ride.hurt(o); else S.send({ k: 'hb', b: e.q.n, ...o }, g.host); }
    }
  }
  const strike = (e, dmg, ang, kb, o) => { if (S.time() < 1.5 || e.untargetable) return; const a = (e.acc = e.acc || { s: 0, w: 0, kx: 0, ky: 0 }); a.s = max(a.s, o.stun || 0); a.w = max(a.w, o.slow || 0, 0.4); a.kx += cos(ang || 0) * (kb || 0); a.ky += sin(ang || 0) * (kb || 0); e.flash = 0.1; H.sfx('hit', 0.6); C.burst(e.x, e.y - 14, ['#ffffff', '#bfe9ff', '#ffd9c0'], 8, 80); };

  /* ---- creatures in the narrow places */
  function gates() {
    for (const q of K.things) {
      if (q.kind !== 'mobs' || called.has(q.id) || q.x - ride.x > 620 || q.x < ride.x) continue; called.add(q.id); const F = Object.values(FAMILIES), f = F[floor(q.pick * F.length)];
      for (let i = 0; i < q.n; i++) { const id = `${q.id}:${i}`; if (gone.has(id)) continue; const [x, y] = K.at(q.x + (i % 2) * 26, (i - (q.n - 1) / 2) * 34), e = new Enemy(i === 2 ? f.heavy : i % 2 ? f.shooter : f.chaser, x, y, null, 0, { hp: 1, dmg: 1, xp: 0 }); e.maxHp = e.hp = round(S.p.power * (e.T.big ? 5 : 2.6)); e.gid = id; e.minion = true; e.state = 'chase'; e.hx = x; e.hy = y; C.enemies.push(e); }
    }
    for (const e of C.enemies) if (e.gid && !e.dead) {
      if (e.x < ride.x - 240) { e.dead = true; continue; }
      if (hypot(e.x - ride.x, e.y - ride.y) < 12 + e.T.r && ride.z < 16 && ride.crash(e.T.big)) { H.sfx('crash', 0.5); C.shake(4); C.damage(e, p.power * 1.6, 0, 260, { stun: 0.6 }); ride.lat = (e.y > ride.y ? -1 : 1) * 90; }
    }
  }

  /* ---- the villagers' sleds (the host's game) */
  function drive(b, dt) {
    const r = b.ride, T = K.things, v = r.v; if (r.done) { r.step(dt, { x: 0, y: 0 }); return; }
    if ((b.tThink -= dt) <= 0) {
      b.tThink = 0.12; let best = 0, bc = 1e9; const W = K.half(r.x + 110) - 16;
      for (let q = -W; q <= W; q += W / 5) { let c = abs(q - v) * 0.012 + abs(q) * 0.004 + (b.n === 1 ? 0.15 * sin(q * 0.05) : 0);
        for (let i = r.i; i < T.length && T[i].x < r.x + 330; i++) { const o = T[i]; if (!o.r || o.x < r.x + 8) continue; const d = o.x - r.x, near = abs(K.side(o.x, o.y) - q); if (['rock', 'tree', 'boulder', 'stump'].includes(o.kind)) { if (near < o.r + 15) c += 260 / (40 + d); } else if (o.kind === 'log') { if (near < 24) c += 60 / (40 + d); } else if (near < 20 && !(o.kind === 'gift' && r.had.has(o.id))) c -= (o.kind === 'boost' ? 1.6 : o.kind === 'ramp' ? 2.4 : o.kind === 'gift' ? 1 : 0.1) * 40 / (60 + d); }
        for (const e of C.enemies) if (e.gid && !e.dead && e.x > r.x && e.x < r.x + 200 && abs(K.side(e.x, e.y) - q) < 24) c += 200 / (40 + e.x - r.x);
        if (c < bc) { bc = c; best = q; } }
      b.aim = best; const log = T.slice(r.i, r.i + 60).find((o) => o.kind === 'log' && o.x > r.x && o.x - r.x < 62 && abs(o.y - r.y) < 30); if (log && r.z <= 0 && R() < 0.75) r.hop();
    }
    const ahead = racers().filter((q) => q.id !== b.id && !done.has(q.id) && pos(q) > r.x + 20 && pos(q) < r.x + 290).sort((x, y) => pos(x) - pos(y))[0];
    if ((b.tDash -= dt) <= 0) { b.tDash = 5.5 + R() * 4; r.boost = max(r.boost, 0.9); }
    if ((b.tThrow -= dt) <= 0) { b.tThrow = 1.5; if (ahead && S.time() > 6) { b.tThrow = 7 + R() * 6; const at = ahead.ride || ahead.r.pl, d = hypot(at.x - r.x, at.y - r.y); S.send({ k: 'ball', b: b.n, to2: ahead.id }); ball(b, ahead); C.later(d / 420, () => { if (g.over || R() < 0.25) return; const o = { s: R() < 0.35 ? 0.6 : 0, w: 1 }; if (ahead.me) p.sled.hurt(o); else if (ahead.ride) ahead.ride.hurt(o); else S.X.line.send({ t: 'hit', to: ahead.id, ...o }); }); } }
    // they race whoever is playing, not the clock
    const you = max(ride.x, ...S.others().map((q) => q.pl.x)), gap = r.x - you; r.k = b.skill * (gap > 0 ? 1 - 0.14 * clamp(gap / 500, 0, 1) : 1 + 0.12 * clamp(-gap / 700, 0, 1));
    r.step(dt, { x: 0, y: clamp((b.aim - v) / 22, -1, 1) }); for (const e of C.enemies) if (e.gid && !e.dead && hypot(e.x - r.x, e.y - r.y) < 10 + e.T.r && r.z < 14) r.crash(false);
    if (r.x >= K.FIN) { r.done = r.out = true; done.set(b.id, S.time()); S.send({ k: 'fin', b: b.n, tm: S.time() }); }
  }
  function ball(b, to) { const r = b.ride, at = to.ride || to.r.pl, a = Math.atan2(at.y - r.y, at.x - r.x); C.shoot({ x: r.x, y: r.y - 18, ang: a, speed: 420, kind: 'snowball', size: 5, life: hypot(at.x - r.x, at.y - r.y) / 420, team: 'fx', dmg: 0, noNet: true }); }

  const finish = () => { if (sent) return; sent = true; S.finish({ order: standing().map((q) => [q.id, q.name, done.has(q.id) ? round(done.get(q.id) * 100) / 100 : null]) }); };
  return {
    local: true, locks: true, nolift: true, free: true, strike, frozen: () => S.time() < 0,
    after(dt) {
      const t = S.time(), left = Math.ceil(-t); if (left !== k3 && left >= 0 && left <= 3) { k3 = left; H.sfx(left ? 'click' : 'bell', left ? 0.8 : 1); if (!left) S.big('Go!', '#7dff9a', 1); }
      if (t < 0) return; stand(); gates();
      if (S.host()) {
        for (const b of bots) drive(b, dt); if ((tBots -= dt) <= 0) { tBots = 0.1; if (bots.length) S.send({ k: 'bots', l: bots.map((b) => [round(b.ride.x), round(b.ride.y), round(b.ride.sp), round(b.ride.z), round(b.ride.spin * 10) / 10, round(b.ride.boost * 10) / 10, round(b.ride.slow * 10) / 10]) }); }
        const people = racers().filter((q) => !String(q.id).startsWith('bot')), inn = people.filter((q) => done.has(q.id)).length; if (inn && !firstIn) firstIn = t; if (inn && (inn === people.length ? t - max(...people.map((q) => done.get(q.id))) > 3.2 : t - firstIn > 25)) finish();
      } else for (const b of bots) { const r = b.ride, a = K.tilt(r.x); r.tx = (r.tx ?? r.x) + r.sp * cos(a) * dt; r.ty = (r.ty ?? r.y) + r.sp * sin(a) * dt; r.x += (r.tx - r.x) * min(1, dt * 10); r.y += (r.ty - r.y) * min(1, dt * 10); if (r.sp > 60 && r.z <= 0) { r.tracks.push([r.x, r.y]); if (r.tracks.length > 34) r.tracks.shift(); } }
      for (const r of S.others()) { r.tx += (r.pl.vx || 0) * dt; r.ty += (r.pl.vy || 0) * dt; r.pl.sledArt = r.pl.sledArt || ((ctx, cx, cy, tm) => drawSled(ctx, r.pl.x, r.pl.y, r.pl.z || 0, cx, cy, tm, { tilt: K.tilt(r.pl.x), spin: r.pl.spinT, boost: r.pl.zoomT, slow: r.pl.slowT, color: colorOf(remote(r)), set: heroSet(H.art, r.pl) })); }
    },
    fell(e) { gone.add(e.gid); S.send({ k: 'mob', i: e.gid }); },
    struck(m) { p.sled.hurt({ s: clamp(+m.s || 0, 0, 4), w: clamp(+m.w || 0, 0, 5), kx: clamp(+m.kx || 0, -500, 500), ky: clamp(+m.ky || 0, -500, 500) }); },
    hear(m, from) {
      if (m.k === 'mob') { gone.add(String(m.i)); const e = C.enemies.find((q) => q.gid === m.i); if (e && !e.dead) { e.gid = null; C.kill(e); } }
      else if (m.k === 'fin') { const id = m.b === undefined ? from.id : 'bot' + (m.b | 0); if (!done.has(id) && +m.tm > 20) done.set(id, +m.tm); }
      else if (m.k === 'bots' && m.id === g.host) (m.l || []).forEach((q, i) => { const r = bots[i]?.ride; if (!r) return; [r.tx, r.ty, r.sp, r.z, r.spin, r.boost, r.slow] = q.map((v) => +v || 0); if (abs(r.tx - r.x) > 300) { r.x = r.tx; r.y = r.ty; } });
      else if (m.k === 'hb' && S.host()) bots[m.b | 0]?.ride.hurt({ s: +m.s || 0, w: +m.w || 0, kx: +m.kx || 0, ky: +m.ky || 0 });
      else if (m.k === 'ball' && m.id === g.host) { const b = bots[m.b | 0], to = racers().find((q) => q.id === m.to2); if (b && to) ball(b, to); }
    },
    camera: () => ({ x: ride.x + Math.min(100 + ride.sp * 0.2, H.size()[0] / 2 - 40), y: ride.y + 14 + (K.mid(ride.x + 200) - K.mid(ride.x)) * 0.62 }),
    drawables(cx, cy, W, h) {
      const out = [], T = K.things; for (let i = max(0, ride.i - 4); i < T.length && T[i].x < cx + W + 60; i++) {
        const q = T[i]; if (q.x < cx - 60 || q.y < cy - 40 || q.y > cy + h + 40) continue; const had = ride.had.has(q.id);
        if (q.kind === 'cookie' && !had) out.push({ y: q.y, draw: (ctx, a, b, t) => { ctx.fillStyle = 'rgba(20,30,60,0.25)'; ctx.fillRect(q.x - round(a) - 4, q.y - round(b) - 1, 8, 2); ctx.drawImage(H.art.cookie, q.x - round(a) - 5, q.y - round(b) - 14 + round(sin(t * 4 + q.x) * 2)); } });
        else if (q.kind === 'gift' && !had) out.push({ y: q.y, draw: (ctx, a, b, t) => { const im = H.art.caches.present[q.id % 3]?.shut || Object.values(H.art.caches.present)[0].shut; ctx.fillStyle = 'rgba(20,30,60,0.3)'; ctx.fillRect(q.x - round(a) - 8, q.y - round(b) - 1, 16, 3); ctx.drawImage(im, q.x - round(a) - 8, q.y - round(b) - 19 + round(sin(t * 5 + q.y) * 2)); } });
        else if (q.kind === 'boost') out.push({ y: -1e8 + q.y, draw: (ctx, a, b, t) => { const x = q.x - round(a), y = q.y - round(b), n = K.tilt(q.x); for (let k = 0; k < 3; k++) { ctx.fillStyle = (floor(t * 8) + k) % 3 === 0 ? '#ffffff' : k === 1 ? '#6dffb0' : '#4fd6c0'; for (let j = -14; j <= 14; j++) { const u = -14 + k * 13 - abs(j) * 0.7, X = x + u * cos(n) - j * sin(n), Y = y + u * sin(n) + j * cos(n); ctx.fillRect(round(X), round(Y), 4, 2); } } } });
        else if (q.kind === 'ramp') out.push({ y: -1e8 + q.y, draw: (ctx, a, b) => { const x = q.x - round(a), y = q.y - round(b), n = K.tilt(q.x); for (let u = -20; u <= 18; u++) { const up = round(max(0, u + 20) * 0.32); for (const [j0, c] of [[-24, u > 15 ? '#5e4033' : u % 7 === 0 ? '#6a4a34' : '#a07a58']]) { const X = round(x + u * cos(n) - j0 * sin(n)), Y = round(y + u * sin(n) + j0 * cos(n)) - up; ctx.fillStyle = c; ctx.fillRect(X, Y, 2, 46); ctx.fillStyle = '#47301f'; ctx.fillRect(X, Y + 46, 2, up + 1); ctx.fillStyle = '#f2f6fa'; ctx.fillRect(X, Y, 2, 2); } } } });
      }
      for (const b of bots) if (b.ride.x > cx - 60 && b.ride.x < cx + W + 60) out.push({ y: b.ride.y, draw: (ctx, a, c, t) => { const r = b.ride; drawSled(ctx, r.x, r.y, r.z, a, c, t, { tracks: r.tracks, tilt: K.tilt(r.x), spin: r.spin, boost: r.boost, slow: r.slow, color: b.color, set: b.set }); } });
      return out;
    },
    drawOver(ctx, cx, cy, t, text) { for (const b of bots) text(ctx, b.name, round(b.ride.x - cx), round(b.ride.y - cy - 48 - b.ride.z), '#dfe9f8'); },
    hud(ctx, W, h, l, text, huge) {
      const t = S.time(), list = standing(), n = list.findIndex((q) => q.me) + 1; if (t < 0) { const k = Math.ceil(-t); if (k <= 3) huge(String(k), h * 0.3, '#ffd36b', 32); else huge('Sled Race', h * 0.3, '#d8ecff', 16); text(ctx, H.touch() ? 'Lean up or down to steer' : 'Up and down to steer', W / 2, h * 0.3 + 44, '#dfe9f8'); text(ctx, 'Dash is speed', W / 2, h * 0.3 + 56, '#dfe9f8'); text(ctx, 'Roll is a hop', W / 2, h * 0.3 + 68, '#dfe9f8'); }
      const x0 = round(W / 2 - 80), u = (x) => clamp((x - START_X) / (K.FIN - START_X), 0, 1); ctx.fillStyle = '#120c14'; ctx.fillRect(x0 - 1, 25, 162, 5); ctx.fillStyle = '#4a5f8a'; ctx.fillRect(x0, 26, 160, 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(x0 + 159, 22, 2, 10); for (const q of list.slice().reverse()) { ctx.fillStyle = q.me ? '#ffffff' : '#120c14'; ctx.fillRect(x0 + round(160 * u(pos(q))) - 3, 23, 7, 9); ctx.fillStyle = q.color; ctx.fillRect(x0 + round(160 * u(pos(q))) - 2, 24, 5, 7); }
      if (t >= 0) { ctx.textAlign = 'left'; ctx.font = '16px "Press Start 2P", monospace'; const s = ['', '1st', '2nd', '3rd', '4th'][n], c = ['', '#ffd36b', '#dfe9f8', '#e0a070', '#9fb0c8'][n]; ctx.fillStyle = '#000000'; ctx.fillText(s, 9 + l, h - 33); ctx.fillStyle = c; ctx.fillText(s, 8 + l, h - 34); ctx.font = '8px "Press Start 2P", monospace'; const tm = done.get(S.X.id()) ?? t; text(ctx, `${floor(tm / 60)}:${(tm % 60).toFixed(1).padStart(4, '0')}`, W / 2, 36, '#bcd0ec'); }
      if (ride.boost > 0) for (let i = 0; i < 16; i++) { const y = (i * 53 + floor(now() / 7) * 3) % h, x = W - ((i * 97 + floor(now() / 2)) % (W + 60)); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(round(x), round(y + (x - W / 2) * 0.33), 22, 1); }
      if (ride.done && !g.over) text(ctx, 'Waiting for the others', W / 2, h - 58, '#bcd0ec');
    },
    song: () => (ride.done ? ['victory', 0.8] : ['boss2', 0.8]),
    result(res) {
      const order = Array.isArray(res?.order) ? res.order.slice(0, 4) : standing().map((q) => [q.id, q.name, done.get(q.id) ?? null]), n = order.findIndex((q) => q[0] === S.X.id()) + 1 || 4, tm = done.get(S.X.id()); S.pay([0, 60, 38, 26, 16][n]); if (n === 1) S.prize(3, 5); if (tm && (!best0 || tm < best0)) H.best('sled', round(tm * 100) / 100);
      const clock = (v) => (v ? `${floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}` : 'still on the hill'); return { title: ['', 'First down the hill!', 'Second!', 'Third', 'Fourth'][n], mood: n > 2 ? 'bad' : '', rows: [...order.map((q, i) => [`${i + 1}. ${String(q[1]).slice(0, 14)}  ${clock(+q[2])}`, q[0] === S.X.id() ? '#ffffff' : '#9fb0c8']), ...(tm && (!best0 || tm < best0) ? [['Your best time!', '#ffe066']] : []), [`+${S.earned()} cookies`, '#e0b070']] };
    },
  };
}
