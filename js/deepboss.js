// The three who live under the tree (Part Two), in the order they are met. The same rules as everywhere (bosses.js): nothing
// lands without a mark or a sound first, the heavy blows leave them open, and each of the three phases brings something new.
//   Doorway-Sniffer  has no eyes. He runs along the path the hero has walked, exactly as it was walked
//   Door-Slammer     puts doors up in the middle of the room, goes in at one and comes out of another
//   Candle-Stealer   takes the light, and then uses it. Whatever stands in his beam burns
import { Boss, enlist, ellipseFill, ringDots, shadow, dashLine, mark } from './bosses.js';
import { sfx } from './audio.js';
import { LOOK } from './shots.js';

const { hypot, cos, sin, PI, atan2, min, max, round, floor, abs, random } = Math, TAU = PI * 2;
const INFO = {
  sniffer: {
    name: 'Doorway-Sniffer',
    intro: 'What fills the passage is mostly nose. There are no eyes above it, and there never were. It breathes in for a very long time. "Soot," it says. "Reindeer. Peppermint. And a LETTER, in your left pocket, that a boy cried on."',
    outro: 'You found every doorway in the world with that nose, and never once tried knocking. Try it. You would be surprised who opens.',
  },
  slammer: {
    name: 'Door-Slammer',
    intro: 'Every door in the room opens at once, and every door shuts. In the last of them stands somebody very wide, holding the handle and beaming. "Oh, GOOD," he says. "You\'re awake."',
    outro: 'There is a way of closing a door so that nobody wakes. It takes longer to learn. I would be glad to show you.',
  },
  candle: {
    name: 'Candle-Stealer',
    intro: 'All the way round the room the candles lean toward him, as if there were a wind. He is thin, and careful, and his pockets are full. He is not looking at your face. He is looking at your hand. "What sort is THAT one?"',
    outro: 'I will have that back, thank you. ...No. Keep the candle. You only ever needed the one.',
  },
};
const clampTo = (b, x, y, m = 30) => { const dx = x - b.arena.x, dy = (y - b.arena.y) * 1.25, d = hypot(dx, dy), R = b.arena.r - m; return d > R ? [b.arena.x + (dx / d) * R, b.arena.y + (dy / d) * R / 1.25] : [x, y]; };
const waves = (b, dt, p, c, sp, mul) => { for (const w of b.waves) { w.r += sp * dt; if (!w.hit && abs(hypot(p.x - w.x, (p.y - w.y) * 1.25) - w.r) < 9) w.hit = p.hurt(b.dmg * mul, w.x, w.y, c); } b.waves = b.waves.filter((w) => w.r < 260); };
const drawWaves = (b, ctx, cx, cy, col) => { for (const w of b.waves) ringDots(ctx, w.x - cx, w.y - cy, w.r, col, 84, 3, 0.8); };
const candlesOf = (b) => b.world.candles?.[b.id] || [];
const stars = (ctx, x, y, t) => { for (let k = 0; k < 4; k++) { const a = t * 5 + k * 1.57; ctx.fillStyle = '#ffe066'; ctx.fillRect(round(x + cos(a) * 14), round(y + sin(a) * 4), 3, 3); } };

/* =============================================================== Doorway-Sniffer */
class Sniffer extends Boss {
  constructor(o) {
    super({ ...o, name: INFO.sniffer.name, r: 22 });
    this.hitRect = { w: 50, h: 74 }; this.cdn = { hunt: 1.6, sneeze: 3, puffs: 4, snort: 1.4, gale: 3 }; this.trail = []; this.ang = 0; this.tT = 0; this.runs = 0; this.light = { h: 34, r: 128, c: '230,170,170', full: 1 }; this.tint3 = '26,10,22'; this.blastCol = '236,216,244'; this.lift3Max = 0;
  }
  onPhase2(c) { this.dim(c, 0.5); this.cdn.puffs = 1; }
  onPhase3(c) { this.dim(c, 1); this.cdn.gale = 1.6; }
  // the lamps go out with the first good sneeze. He never needed them
  dim(c, part) { const l = candlesOf(this); l.forEach((k, i) => { if (!k.out && i < l.length * part) { k.out = true; c.burst(k.x, k.y - 44, ['#8a8494', '#ffd36b'], 8, 50); } }); }
  trans3Fx(c, dt, u) { if (random() < dt * 90) { const a = random() * TAU, d = 210; c.parts.push({ x: this.x + cos(a) * d, y: this.y - 30 + sin(a) * d * 0.7, vx: -cos(a) * d * 1.9, vy: -sin(a) * d * 1.3, life: 0.5, max: 0.5, c: random() < 0.5 ? '#d8b8e4' : '#8a7a8e', size: 3, grav: 0 }); } this.tick3 = (this.tick3 || 0) - dt; if (this.tick3 <= 0) { this.tick3 = 0.34 - u * 0.2; sfx('swing', 0.4 + u); c.shake(1 + u * 4); } }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) { // everything loose in the room goes up his nose
    const W = ctx.canvas.width; for (let k = 0; k < 90 * build; k++) { const a = k * 2.4 + t * 1.3, q = 1 - ((t * 0.9 + k * 0.137) % 1), d = q * W * 0.6, w = 2 + (k % 3) * 2; ctx.fillStyle = `rgba(${k % 2 ? '216,184,228' : '150,130,160'},${vis * (0.25 + (1 - q) * 0.6)})`; ctx.fillRect(round(x + 24 + cos(a) * d), round(oy - 14 + sin(a) * d * 0.62), w * 3, w); }
    for (let k = 0; k < 3; k++) { const q = 1 - ((u * 5 + k / 3) % 1); ringDots(ctx, x, y, 20 + q * 150, `rgba(236,216,244,${(1 - q) * 0.8 * vis})`, 64, 2, 0.6); }
  }
  scent(dt, p) { this.tT -= dt; const l = this.trail[this.trail.length - 1]; if (this.tT <= 0 && (!l || hypot(l.x - p.x, l.y - p.y) > 7)) { this.tT = 0.05; this.trail.push({ x: p.x, y: p.y, a: this.age }); if (this.trail.length > 110) { this.trail.shift(); if (this.at > 0) this.at--; } } }
  // where he has been standing around still smells of him: old places on the path burst, one after another
  puffs(c) {
    const n = 3 + this.phase * 2, T = this.trail, spots = []; for (let k = 0; k < n; k++) { const q = T[T.length - 1 - k * floor(max(4, T.length / (n + 1)))]; if (q && !spots.some((s) => hypot(s.x - q.x, s.y - q.y) < 30)) spots.push(q); } if (!spots.length) return; sfx('warn', 0.7); const dmg = round(this.dmg * 0.75), b = this;
    spots.reverse().forEach((s, i) => { const T0 = 0.85 + i * 0.14; c.groundFx.push({ x: s.x, y: s.y, t: T0, max: T0, update(d2, pl, cc, g) { if (g.done || g.t > 0.06) return; g.done = true; sfx('pop', 0.6); cc.burst(g.x, g.y - 6, ['#d8b8e4', '#8a6a9a', '#ffffff'], 16, 100); if (hypot(pl.x - g.x, (pl.y - g.y) * 1.3) < 30) pl.hurt(dmg, g.x, g.y, cc); if (!b.dead) b.ring(cc, g.x, g.y - 8, 5 + b.phase, 118, 0.45, LOOK.dust, { life: 1.9, off: random() * 6 }); }, draw(ctx, cx, cy, t, g) { const u = 1 - g.t / g.max; ellipseFill(ctx, g.x - cx, g.y - cy, 28 * u, 21 * u, 'rgba(120,40,120,0.35)'); ringDots(ctx, g.x - cx, g.y - cy, 28, `rgba(255,90,140,${0.4 + 0.55 * u})`, 24, 2, 0.75); } }); });
  }
  sneeze(c, p, k, of) { const P = this.phase, a = this.angTo(p); this.ang = a; this.dir = cos(a) > 0 ? 'right' : 'left'; sfx('roar', 0.5); sfx('boom', 0.8); c.shake(6); this.blownT = 0.22; const x = this.x + cos(a) * 26, y = this.y - 44; this.fan(c, x, y, a, 7 + P * 2 + k * 2, 1.0 + k * 0.32, 175 + k * 34, 0.55, LOOK.dust, { life: 2.6 }); if (P >= 2 && k === of - 1) this.dim(c, P === 3 ? 1 : 0.6); }
  update(dt, p, c) {
    if (this.common(dt, c, p) || p.dead) return; this.scent(dt, p); for (const k in this.cdn) this.cdn[k] -= dt; this.blownT = max(0, (this.blownT || 0) - dt);
    const d = this.distTo(p), P = this.phase, T = this.trail;
    switch (this.state) {
      case 'huntTell': this.st -= dt; if (this.st <= 0) { // he picks the path up where it is nearest to him
        let bi = 0, bd = 1e9; T.forEach((q, i) => { const e = hypot(q.x - this.x, q.y - this.y); if (e < bd && i < T.length - 6) { bd = e; bi = i; } }); this.at = bi; this.ang = atan2(T[bi].y - this.y, T[bi].x - this.x); this.state = 'hunt'; this.st = 3.2; this.hitP = false; sfx('roar', 0.7); } return;
      case 'hunt': {
        this.st -= dt; this.anim += dt * 16; const q = T[min(T.length - 1, floor(this.at))]; if (!q) { this.state = 'move'; return; } let left = [250, 285, 320][P - 1] * dt; this.stepT = (this.stepT || 0) - dt; if (this.stepT <= 0) { this.stepT = 0.13; sfx('step', 0.9); for (const o of [-1, 1]) this.shot(c, this.x, this.y - 12, this.ang + o * PI / 2, 92, 0.4, LOOK.dust, { life: 1.7 }); }
        for (let g = 0; g < 6 && left > 0; g++) { const q2 = T[min(T.length - 1, floor(this.at))], dx = q2.x - this.x, dy = q2.y - this.y, L = hypot(dx, dy); if (L < 5) { if (this.at >= T.length - 1) break; this.at++; continue; } const s = min(left, L); this.x += (dx / L) * s; this.y += (dy / L) * s; left -= s; this.ang = atan2(dy, dx); this.dir = dx > 0 ? 'right' : 'left'; }
        if (!this.hitP && this.distTo(p) < 34) { this.hitP = p.hurt(this.dmg * 1.25, this.x, this.y, c); if (this.hitP) { sfx('crash', 0.6); p.vx += cos(this.ang) * 240; p.vy += sin(this.ang) * 240; } }
        if (this.st <= 0 || this.hitP || this.at >= T.length - 2) { if (!this.hitP && --this.runs > 0) { this.state = 'lungeTell'; this.st = this.stMax = 0.5; sfx('warn'); return; } this.state = 'winded'; this.st = P === 3 ? 1.1 : 1.4; this.expose(c, this.st); this.cdn.hunt = [3.4, 2.8, 2.2][P - 1]; } return;
      }
      case 'lungeTell': this.st -= dt; if (this.st > 0.16) this.ang = atan2(p.y - this.y, p.x - this.x); this.dir = cos(this.ang) > 0 ? 'right' : 'left'; if (this.st <= 0) { this.state = 'lunge'; this.st = 0.46; this.hitP = false; sfx('dash', 1); } return;
      case 'lunge': { this.st -= dt; this.anim += dt * 20; const nx = this.x + cos(this.ang) * 460 * dt, ny = this.y + sin(this.ang) * 460 * dt; if (this.inArena(nx, ny, 16)) { this.x = nx; this.y = ny; } else this.st = 0; if (!this.hitP && this.distTo(p) < 36) this.hitP = p.hurt(this.dmg * 1.25, this.x, this.y, c); if (this.st <= 0) { this.ring(c, this.x, this.y - 14, 10 + P * 3, 125, 0.45, LOOK.dust, { life: 2, off: random() }); if (this.runs > 0) { this.state = 'huntTell'; this.st = 0.4; return; } this.state = 'winded'; this.st = 1.2; this.expose(c, 1.2); this.cdn.hunt = [3.4, 2.8, 2.2][P - 1]; } return; }
      case 'inhaleTell': this.st -= dt; { const a = atan2(this.y - p.y, this.x - p.x); this.dir = p.x > this.x ? 'right' : 'left'; if (d > 40) { p.vx += cos(a) * 620 * dt; p.vy += sin(a) * 620 * dt; } if (random() < dt * 60) { const q = random() * 1.6 - 0.8 + a + PI, R = 90 + random() * 120; c.parts.push({ x: this.x + cos(q) * R, y: this.y - 34 + sin(q) * R * 0.7, vx: -cos(q) * R * 2.6, vy: -sin(q) * R * 1.8, life: 0.38, max: 0.38, c: '#d8b8e4', size: 2, grav: 0 }); } } if (this.st <= 0) { this.state = 'sneezing'; this.n = 0; this.of = P + 1; this.st = 0; } return;
      case 'sneezing': this.st -= dt; if (this.st <= 0) { if (this.n >= this.of) { this.state = 'winded'; this.st = 1.1; this.expose(c, 1.1); return; } this.sneeze(c, p, this.n, this.of); this.n++; this.st = 0.36; } return;
      case 'galeTell': this.st -= dt; if (this.st <= 0) { this.state = 'gale'; this.st = 2.6; this.gT = 0; this.gA = random() * 6; } return;
      case 'gale': { // the whole room comes to him, and then he lets go of it
        this.st -= dt; this.gT -= dt; const a = atan2(this.y - p.y, this.x - p.x); if (d > 46) { p.vx += cos(a) * 420 * dt; p.vy += sin(a) * 420 * dt; } if (this.gT <= 0) { this.gT = 0.3; this.gA += 0.42; const n = 22, R = this.arena.r - 8, gap = floor(random() * n); sfx('swing', 0.5); for (let k = 0; k < n; k++) { if ((k - gap + n) % n < 5 || k % 2) continue; const q = (k / n) * TAU + this.gA, x = this.arena.x + cos(q) * R, y = this.arena.y + sin(q) * R / 1.25; this.shot(c, x, y, atan2(this.y - 30 - y, this.x - x), 120, 0.45, LOOK.dust, { life: 1.5, delay: 0.25, ghostly: true }); } }
        if (this.st <= 0) { this.state = 'burst'; this.n = 0; this.st = 0.55; sfx('warn'); } return; }
      case 'burst': this.st -= dt; if (this.st <= 0) { if (this.n >= 4) { this.state = 'winded'; this.st = 1.8; this.expose(c, 1.8); this.cdn.gale = 9; return; } sfx('boom', 1.1); sfx('roar', 0.4); c.shake(7); this.blownT = 0.25; this.ring(c, this.x, this.y - 30, 26, 125 + this.n * 26, 0.55, LOOK.dust, { life: 2.8, gap: floor(random() * 26), gapW: 4, off: random() }); this.n++; this.st = 0.3; } return;
      case 'winded': this.st -= dt; if (this.st <= 0) this.state = 'move'; return;
      default: break;
    }
    if (this.cdn.puffs <= 0) { this.cdn.puffs = [5.5, 4.4, 3.6][P - 1]; this.puffs(c); }
    if (this.cdn.snort <= 0 && d > 60) { this.cdn.snort = [2.2, 1.7, 1.4][P - 1]; sfx('swing', 0.7); this.fan(c, this.x, this.y - 40, this.angTo(p), 3 + P, 0.55 + P * 0.15, 200, 0.5, LOOK.dust, { life: 2.4, delay: 0.3 }); }
    if (P === 3 && this.cdn.gale <= 0) { this.state = 'galeTell'; this.st = this.stMax = 0.8; sfx('charge', 0.8); return; }
    if (this.cdn.hunt <= 0 && T.length > 12) { this.runs = P; this.state = 'huntTell'; this.st = this.stMax = P === 1 ? 0.75 : 0.6; sfx('warn'); sfx('swing', 0.6); return; }
    if (this.cdn.sneeze <= 0) { this.cdn.sneeze = [5.5, 4.6, 4][P - 1]; this.state = 'inhaleTell'; this.st = this.stMax = 0.95; sfx('charge', 0.6); return; }
    if (this.melee(dt, p, c, 40, 0.42, 0.45, 1.0, 46)) return;
    const q = T[max(0, T.length - 5)] || p; this.toward(q.x, q.y, [112, 126, 140][P - 1], dt, c); // (to where the scent is, which is just behind the hero)
  }
  draw(ctx, cx, cy, t) {
    const x = this.x - cx, y = this.y - cy, A = this.art.sniffer, u = this.stMax ? 1 - this.st / this.stMax : 0, s = this.state; let img = this.sprite(A, floor(this.anim) % 2), xo = 0;
    // the path itself, for anyone who cares to look at the floor
    const hot = s === 'huntTell' || s === 'hunt'; this.trail.forEach((q, i) => { if (i % 3) return; const k = i / this.trail.length; ctx.fillStyle = hot ? `rgba(255,110,170,${0.25 + k * 0.6})` : `rgba(200,150,220,${0.1 + k * 0.28})`; const w = sin(t * 4 + i) * 2; ctx.fillRect(round(q.x - cx + w) - 1, round(q.y - cy) - 1, 4, 2); });
    if (s === 'lungeTell') dashLine(ctx, x, y - 4, this.ang, 230, `rgba(255,70,50,${0.35 + 0.55 * u})`, 9, 4); if (s === 'galeTell' || s === 'gale') ringDots(ctx, x, y, 40 + (1 - ((t * 1.6) % 1)) * 90, 'rgba(236,216,244,0.7)', 60, 2, 0.7);
    if (hot || s === 'lunge' || s === 'lungeTell') { img = this.sprite(A.run, floor(this.anim) % 2); if (s === 'huntTell') xo = round(sin(t * 40) * 1.5); } else if (s === 'inhaleTell' || s === 'galeTell' || s === 'gale' || (s === 'burst' && !this.blownT)) { img = this.sprite(A.inhale, 0); xo = round(sin(t * 46)); } else if (s === 'sneezing' || this.blownT > 0) img = this.sprite(A.sneeze, 0);
    shadow(ctx, x, y, hot ? 40 : 24); this.drawOpen(ctx, cx, cy, t); this.meleeTell(ctx, cx, cy, 44); this.blit(ctx, img, cx, cy, 0, xo); if (s === 'winded') stars(ctx, x + (this.dir === 'right' ? 8 : -8), y - 92, t);
  }
}

/* ================================================================= Door-Slammer */
const DW = 58;
class Slammer extends Boss {
  constructor(o) {
    super({ ...o, name: INFO.slammer.name, r: 26 });
    this.hitRect = { w: 58, h: 84 }; this.cdn = { shove: 1.4, slam: 2.6, step: 4, crush: 3, rim: 5, spin: 3, keys: 2 }; this.doors = []; this.waves = []; this.light = { h: 40, r: 130, c: '255,200,160', full: 1 }; this.tint3 = '20,12,8'; this.blastCol = '255,214,150'; this.lift3Max = 0;
  }
  onPhase2() { this.out(); this.cdn.crush = 1; } onPhase3() { this.out(); this.cdn.spin = 1.4; } out() { this.untargetable = false; }
  trans3Fx(c, dt, u) { this.tick3 = (this.tick3 || 0) - dt; if (this.tick3 <= 0) { this.tick3 = 0.36 - u * 0.24; sfx('crash', 0.5 + u * 0.5); c.shake(3 + u * 5); } }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) { // a corridor of doors, every one of them banging
    const W = ctx.canvas.width, H = ctx.canvas.height, D = this.art.doors[0]; for (let k = 0; k < 22; k++) { if (k / 22 > build) break; const px = ((k * 0.7549 + 0.2) % 1) * W, py = ((k * 0.5698 + 0.3) % 1) * H, sw = abs(cos(t * (4 + (k % 4)) + k)), sc = 0.7 + (k % 3) * 0.35; ctx.globalAlpha = vis * 0.85; ctx.fillStyle = '#050308'; ctx.fillRect(round(px - DW * sc / 2), round(py - 37 * sc), round(DW * sc), round(74 * sc)); ctx.drawImage(D, round(px - DW * sc / 2), round(py - 37 * sc), max(2, round(DW * sc * sw)), round(74 * sc)); } ctx.globalAlpha = 1;
  }
  // a door comes up out of the floor, and stays a while. It stops people, and it stops whatever they throw
  raise(c, x, y, life = 11) {
    [x, y] = clampTo(this, round(x), round(y), 40); if (this.doors.some((d) => hypot(d.x - x, (d.y - y) * 1.6) < 62)) return null; const b = this, dmg = round(this.dmg * 0.8);
    c.groundFx.push({ x, y, t: 0.85, max: 0.85, update(d2, pl, cc, g) { if (g.done || g.t > 0.05) return; g.done = true; if (b.dead) return; if (abs(pl.x - x) < DW / 2 + 4 && abs(pl.y - y) < 13) { pl.hurt(dmg, x, y, cc); pl.y = y + (pl.y >= y - 4 ? 12 : -16); } b.stand(cc, x, y, life); }, draw(ctx, cx, cy, t, g) { const u = 1 - g.t / g.max; for (let k = 0; k <= DW; k += 6) for (const q of [-9, 5]) mark(ctx, round(x - cx - DW / 2 + k), round(y - cy + q), 3, 2, `rgba(255,90,50,${0.35 + 0.5 * u})`); ctx.fillStyle = `rgba(20,8,8,${0.5 * u})`; ctx.fillRect(round(x - cx - DW / 2), round(y - cy - 7), DW, 12); } });
    return [x, y];
  }
  stand(c, x, y, life) {
    const b = this, d = { x, y, up: 0, age: 0, life, ajar: 0, rect: { x0: x - DW / 2, x1: x + DW / 2, y0: y - 8, y1: y + 1 }, draw(ctx, cx, cy) { const h = round(74 * d.up), im = b.art.doors[0], X = round(x - cx), Y = round(y - cy); if (d.ajar > 0) { ctx.fillStyle = '#050308'; ctx.fillRect(X - DW / 2, Y - h, DW, h); } const w = d.ajar > 0 ? 16 : im.width; ctx.drawImage(im, 0, 0, im.width, max(1, h), X - DW / 2, Y - h + 1, w, max(1, h)); } };
    this.addProp(c, d); this.doors.push(d); sfx('crash', 0.7); c.shake(4); c.burst(x, y, ['#8c6546', '#6b6478'], 14, 80); if (this.doors.length > 4) this.drop(c, this.doors[0]);
  }
  drop(c, d) { this.removeProp(c, d); this.doors = this.doors.filter((q) => q !== d); c.burst(d.x, d.y - 24, ['#8c6546', '#46301f', '#b7bfcd'], 18, 90); }
  onRemove(c) { super.onRemove(c); this.doors = []; }
  // one great flat door, sliding across the room on its edge
  slide(c, a) {
    const b = this, dmg = round(this.dmg * 1.05), im = this.art.doors[1], v = 345 * this.rage.shot; sfx('dash', 1); sfx('crash', 0.5);
    c.groundFx.push({ x: this.x + cos(a) * 34, y: this.y + sin(a) * 26, t: 1.7, max: 1.7, n: 0, update(d2, pl, cc, g) { g.x += cos(a) * v * d2; g.y += sin(a) * v * d2; g.n -= d2; if (!b.inArena(g.x, g.y, 6)) { g.t = 0; sfx('crash', 0.9); cc.shake(4); cc.burst(g.x, g.y - 20, ['#8c6546', '#46301f'], 20, 120); if (!b.dead) b.fan(cc, g.x - cos(a) * 14, g.y - 16 - sin(a) * 14, a + PI, 5 + b.phase * 2, 2.2, 130, 0.45, LOOK.plank, { life: 2 }); return; } if (g.n <= 0) { g.n = 0.05; cc.parts.push({ x: g.x, y: g.y, vx: 0, vy: -20, life: 0.4, max: 0.4, c: '#9088a0', size: 2, grav: 60 }); } if (!g.hit && abs(pl.x - g.x) < 32 && abs(pl.y - g.y) < 20) { g.hit = pl.hurt(dmg, g.x, g.y, cc); if (g.hit) { pl.vx += cos(a) * 300; pl.vy += sin(a) * 300; } } }, draw(ctx, cx, cy, t, g) { shadow(ctx, g.x - cx, g.y - cy, 28); ctx.drawImage(im, round(g.x - cx - im.width / 2), round(g.y - cy - im.height + 2)); } });
  }
  // two of them, one each side of the hero, and they do not stop until they meet
  crush(c, x, y, wait = 0.9) {
    const b = this, dmg = round(this.dmg * 1.15), im = this.art.doorThin; [x, y] = clampTo(this, x, y, 34); sfx('warn', 0.8);
    c.groundFx.push({ x, y, t: wait + 0.2, max: wait + 0.2, update(d2, pl, cc, g) { if (g.done || g.t > 0.2) return; g.done = true; sfx('crash', 1.1); cc.shake(6); cc.burst(x, y - 20, ['#ffffff', '#8c6546'], 20, 110); if (abs(pl.x - x) < 42 && abs(pl.y - y) < 20) pl.hurt(dmg, x, y, cc); if (!b.dead) for (const s of [PI / 2, -PI / 2]) b.fan(cc, x, y - 10, s, 2 + b.phase, 1.1, 140, 0.45, LOOK.plank, { life: 2 }); }, draw(ctx, cx, cy, t, g) { const u = min(1, (g.max - g.t) / wait), X = round(x - cx), Y = round(y - cy), q = u < 0.75 ? 62 : 62 - 54 * ((u - 0.75) / 0.25); if (!g.done) { mark(ctx, X - 44, Y - 19, 88, 38, `rgba(160,20,20,${0.14 + 0.24 * u})`); for (let k = -44; k <= 44; k += 8) for (const q of [-20, 18]) mark(ctx, X + k, Y + q, 4, 2, `rgba(255,80,40,${0.5 + 0.4 * u})`); } for (const s of [-1, 1]) ctx.drawImage(im, round(X + s * (g.done ? 9 : q) - im.width / 2), Y - im.height + 14); } });
  }
  // knock, knock: doors all round the walls, and something flies out of each
  rim(c, p) {
    const n = [4, 6, 8][this.phase - 1], off = random() * 6, b = this, im = this.art.doors[0]; sfx('beep', 0.5); sfx('warn', 0.6);
    for (let k = 0; k < n; k++) { const [x, y] = this.arenaAt(off + (k / n) * TAU, 0.93), T0 = 1 + k * 0.16; c.groundFx.push({ x, y, t: T0 + 0.35, max: T0 + 0.35, update(d2, pl, cc, g) { if (g.done || g.t > 0.35) return; g.done = true; if (b.dead) return; sfx('crash', 0.4); b.fan(cc, x, y - 18, atan2(pl.y - 14 - y + 18, pl.x - x), 2 + b.phase, 0.5, 190, 0.5, LOOK.key, { life: 3 }); }, draw(ctx, cx, cy, t, g) { const u = 1 - max(0, g.t - 0.35) / T0, h = round(74 * min(1, u * 2.4) * (g.done ? min(1, g.t * 4) : 1)), X = round(x - cx), Y = round(y - cy), sh = u > 0.7 && !g.done ? round(sin(t * 60) * 1.5) : 0; ctx.fillStyle = '#050308'; ctx.fillRect(X - DW / 2, Y - h, DW, h); ctx.drawImage(im, 0, 0, im.width, max(1, h), X - DW / 2 + sh, Y - h, g.done ? 12 : im.width, max(1, h)); if (!g.done && u > 0.5) { mark(ctx, X - 2, Y - h - 9, 4, 5, `rgba(255,80,40,${u})`); mark(ctx, X - 2, Y - h - 3, 4, 2, `rgba(255,80,40,${u})`); } } }); }
  }
  update(dt, p, c) {
    const busy = this.common(dt, c, p); for (const d of [...this.doors]) { d.up = min(1, d.up + dt * 6); d.age += dt; d.ajar = max(0, d.ajar - dt); if (d.age > d.life) this.drop(c, d); } if (!p.dead) waves(this, dt, p, c, 165, 0.8); if (busy) return; if (p.dead) { this.out(); return; }
    for (const k in this.cdn) this.cdn[k] -= dt; const d = this.distTo(p), P = this.phase;
    switch (this.state) {
      case 'shoveTell': this.st -= dt; if (this.st > 0.16) this.ang = atan2(p.y - this.y, p.x - this.x); this.dir = cos(this.ang) > 0 ? 'right' : 'left'; if (this.st <= 0) { this.slide(c, this.ang); if (P === 3) for (const o of [-0.5, 0.5]) this.slide(c, this.ang + o); if (--this.runs > 0) { this.st = this.stMax = 0.46; sfx('warn', 0.7); return; } this.state = 'rest'; this.st = 1.1; this.expose(c, 1.1); this.cdn.shove = [3.2, 2.8, 2.5][P - 1]; } return;
      case 'slamTell': this.st -= dt; if (this.st <= 0) { // and every door in the room answers
        sfx('boom', 1.3); sfx('crash', 1); c.shake(10); this.waves.push({ x: this.x, y: this.y, r: 14, hit: false }); if (P === 3) c.later(0.45, () => { if (!this.dead) this.waves.push({ x: this.x, y: this.y, r: 14, hit: false }); }); this.ring(c, this.x, this.y - 12, 14 + P * 3, 130, 0.5, LOOK.plank, { life: 2.4, off: random() }); for (const q of this.doors) this.ring(c, q.x, q.y - 14, 5 + P, 115, 0.45, LOOK.key, { life: 2.2, off: random() * 6 }); this.state = 'rest'; this.st = 1; this.expose(c, 1.2); this.st = 1.2; this.cdn.slam = [5, 4.4, 3.8][P - 1]; } return;
      case 'toDoor': { const q = this.goal; if (!this.doors.includes(q) || (this.st -= dt) <= 0) { this.state = 'move'; return; } this.toward(q.x, q.y + 14, 230, dt, c); if (hypot(q.x - this.x, q.y + 14 - this.y) < 12) { q.ajar = 0.5; this.state = 'inside'; this.st = P === 3 ? 0.45 : 0.6; this.untargetable = true; sfx('crash', 0.9); const l = this.doors.filter((o) => o !== q).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y)); this.exit = l[0] || q; } return; }
      case 'inside': this.st -= dt; if (this.st <= 0) { const q = this.exit; this.x = q.x; this.y = q.y + 16; this.state = 'peekTell'; this.st = this.stMax = 0.55; sfx('warn'); } return;
      case 'peekTell': this.st -= dt; if (this.st <= 0) { const q = this.exit; q.ajar = 0.6; this.untargetable = false; sfx('crash', 1.2); sfx('roar', 0.5); c.shake(6); c.ring(this.x, this.y, 52, '#ffffff', '#ff8a2a'); if (this.distTo(p) < 56) { p.hurt(this.dmg * 1.15, this.x, this.y, c); } this.fan(c, this.x, this.y - 24, this.angTo(p), 6 + P * 2, 2.2, 165, 0.5, LOOK.key, { life: 2.6 }); if (--this.steps > 0 && this.doors.length > 1) { this.goal = q; this.state = 'rest'; this.st = 0.35; this.again = true; return; } this.state = 'rest'; this.st = 1; this.expose(c, 1.2); this.st = 1.2; this.cdn.step = [7, 6, 5.2][P - 1]; } return;
      case 'spinTell': this.st -= dt; if (this.st <= 0) { this.state = 'spin'; this.st = 3.6; this.wA = random() * 6; this.wHit = 0; this.wS = 0; } return;
      case 'spin': { // a revolving door, with him in the middle of it
        this.st -= dt; this.wA += dt * 3.3; this.wHit -= dt; this.wS -= dt; this.toward(p.x, p.y, 62, dt, c); if (this.wS <= 0) { this.wS = 0.42; this.ring(c, this.x, this.y - 24, 8, 125, 0.45, LOOK.plank, { life: 2.6, off: this.wA }); sfx('swing', 0.7); }
        const q = hypot(p.x - this.x, (p.y - this.y) * 1.25); if (this.wHit <= 0 && q > 24 && q < 132) { const pa = atan2((p.y - this.y) * 1.25, p.x - this.x); for (let k = 0; k < 3; k++) { const o = this.wA + (k / 3) * TAU; if (abs(atan2(sin(pa - o), cos(pa - o))) * q < 15) { if (p.hurt(this.dmg * 1.05, this.x, this.y, c)) this.wHit = 0.6; } } }
        if (this.st <= 0) { this.state = 'rest'; this.st = 1.8; this.expose(c, 1.8); this.dizzy = true; this.cdn.spin = 8; } return; }
      case 'rest': this.st -= dt; if (this.st <= 0) { this.dizzy = false; if (this.again) { this.again = false; if (this.doors.includes(this.goal)) { this.state = 'toDoor'; this.st = 1; return; } } this.state = 'move'; } return;
      default: break;
    }
    if (this.doors.length < min(4, 1 + P) && (this.rT = (this.rT ?? 0.6) - dt) <= 0) { this.rT = 1.5; const a = random() * TAU, r = 60 + random() * 70; this.raise(c, p.x + cos(a) * r, p.y + sin(a) * r * 0.8); }
    if (this.cdn.rim <= 0) { this.cdn.rim = [8, 7, 6][P - 1]; this.rim(c, p); }
    if (this.cdn.keys <= 0 && d > 60) { this.cdn.keys = [2.6, 2.3, 2][P - 1]; sfx('swing', 0.6); this.fan(c, this.x, this.y - 34, this.angTo(p), 3 + P, 0.6, 210, 0.5, LOOK.key, { life: 2.4, delay: 0.3 }); }
    if (P >= 2 && this.cdn.crush <= 0) { this.cdn.crush = P === 3 ? 5.4 : 6.2; const n = P === 3 ? 5 : 3; for (let k = 0; k < n; k++) c.later(k * 0.42, () => { if (!this.dead && !(this.trans3 > 0)) this.crush(c, p.x + p.vx * 0.12, p.y + p.vy * 0.12); }); }
    if (P === 3 && this.cdn.spin <= 0 && d < 200) { this.state = 'spinTell'; this.st = this.stMax = 0.9; sfx('warn'); sfx('charge', 0.7); return; }
    if (this.cdn.step <= 0 && this.doors.length > 1) { this.steps = P; this.goal = [...this.doors].sort((a, b) => hypot(a.x - this.x, a.y - this.y) - hypot(b.x - this.x, b.y - this.y))[0]; this.state = 'toDoor'; this.st = 1.6; return; }
    if (this.cdn.slam <= 0 && d < 190) { this.state = 'slamTell'; this.st = this.stMax = 0.7; sfx('warn'); return; }
    if (this.cdn.shove <= 0 && d > 60) { this.runs = P === 1 ? 2 : 3; this.state = 'shoveTell'; this.st = this.stMax = P === 1 ? 0.75 : 0.62; sfx('warn'); return; }
    if (this.melee(dt, p, c, 44, 0.42, 0.45, 1.0, 50)) return; this.toward(p.x, p.y, [104, 116, 128][P - 1], dt, c);
  }
  draw(ctx, cx, cy, t) {
    const x = this.x - cx, y = this.y - cy, A = this.art.slammer, u = this.stMax ? 1 - this.st / this.stMax : 0, s = this.state; let img = this.sprite(A, floor(this.anim) % 2), xo = 0; drawWaves(this, ctx, cx, cy, 'rgba(255,214,150,0.9)');
    if (s === 'inside') return; if (s === 'peekTell') { ellipseFill(ctx, x, y, 56 * u, 45 * u, 'rgba(120,20,20,0.35)'); ringDots(ctx, x, y, 56, `rgba(255,80,40,${0.4 + 0.5 * u})`, 44, 2, 0.8); this.exit.shake = 1; ctx.fillStyle = '#ffe9a0'; if (u > 0.3) for (const q of [-7, 5]) ctx.fillRect(round(x + q), round(y - 58), 4, 3); return; }
    if (s === 'shoveTell') { for (const k of P3(this)) for (const o of [-24, 24]) dashLine(ctx, x - sin(this.ang + k) * o, y + cos(this.ang + k) * o * 0.7, this.ang + k, 330, `rgba(255,70,50,${0.3 + 0.55 * u})`, 9, 3); img = this.sprite(A.slam, 0); xo = round(sin(t * 50)); }
    if (s === 'slamTell') { ringDots(ctx, x, y, 30 + u * 60, `rgba(255,80,40,${0.4 + 0.5 * u})`, 56, 2, 0.8); img = this.sprite(A.open, 0); xo = round(sin(t * 50) * 1.4); }
    if (s === 'spinTell') { ringDots(ctx, x, y, 132, `rgba(255,80,40,${0.4 + 0.5 * u})`, 80, 2, 0.8); img = this.sprite(A.open, 0); }
    if (s === 'rest' && !this.dizzy) img = this.sprite(A.slam, 0);
    const arm = (k) => { const a = this.wA + (k / 3) * TAU; for (const r of [52, 104]) { const hx = x + cos(a) * r, hy = y + sin(a) * r * 0.8, w = max(12, abs(cos(a)) * DW); ctx.drawImage(this.art.doors[1], round(hx - w / 2), round(hy - 66), round(w), 74); } };
    if (s === 'spin') { ringDots(ctx, x, y, 132, 'rgba(255,80,40,0.35)', 70, 2, 0.8); this.dir = floor(this.wA / PI) % 2 ? 'left' : 'right'; for (let k = 0; k < 3; k++) if (sin(this.wA + (k / 3) * TAU) <= 0) arm(k); }
    shadow(ctx, x, y, 30); this.drawOpen(ctx, cx, cy, t); this.meleeTell(ctx, cx, cy, 50); this.blit(ctx, img, cx, cy, 0, xo);
    if (s === 'spin') for (let k = 0; k < 3; k++) if (sin(this.wA + (k / 3) * TAU) > 0) arm(k); if (this.dizzy) stars(ctx, x, y - 102, t);
  }
  onDeath(c) { this.out(); super.onDeath(c); }
}
const P3 = (b) => (b.phase === 3 ? [-0.5, 0, 0.5] : [0]);

/* =============================================================== Candle-Stealer */
class Candle extends Boss {
  constructor(o) {
    super({ ...o, name: INFO.candle.name, r: 18 });
    this.hitRect = { w: 40, h: 100 }; this.cdn = { rings: 1.5, wax: 3, snuff: 5, creep: 3, sweep: 1.6, ghosts: 4, spiral: 2 }; this.light = { h: 70, r: 124, c: '255,190,90', full: 1 }; this.tint3 = '4,4,20'; this.blastCol = '255,211,107'; this.lift3Max = 0; this.sp = [];
  }
  // from here on it is his light that lights the room (main.js draws it, and puts the hero's out)
  onPhase2(c) { this.seen(); this.beam = { x: this.x, y: this.y - 80, a: PI / 2, len: 390, half: 0.3 }; sfx('shatter', 0.7); c.flash(0.5, '0,0,0'); this.cdn.sweep = 1.8; }
  onPhase3(c) { this.seen(); for (const k of candlesOf(this)) k.out = true; if (this.beam) this.beam.half = 0.26; this.cdn.spiral = 2; this.cdn.ghosts = 5; }
  seen() { this.untargetable = false; }
  trans3Fx(c, dt, u) { this.tick3 = (this.tick3 || 0) - dt; if (this.tick3 <= 0) { this.tick3 = 0.4 - u * 0.2; sfx(u < 0.6 ? 'swing' : 'charge', 0.5); const l = candlesOf(this).filter((k) => !k.out); if (l.length) { const k = l[floor(random() * l.length)]; k.out = true; c.burst(k.x, k.y - 44, ['#ffd36b', '#8a8494'], 10, 50); } } }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) { // every flame he ever took, round and round him
    const W = ctx.canvas.width, H = ctx.canvas.height; ctx.fillStyle = `rgba(2,2,12,${0.55 * vis * build})`; ctx.fillRect(0, 0, W, H); for (let k = 0; k < 64 * build; k++) { const a = k * 2.399 + t * (0.8 + u * 2.2), d = (W * 0.52) * (1 - u * 0.72) * Math.sqrt((k + 1) / 64) + 20, X = round(x + cos(a) * d), Y = round(oy + sin(a) * d * 0.62), h = 5 + round(sin(t * 14 + k) * 1.5); ctx.globalAlpha = vis; ctx.fillStyle = k % 5 ? '#ff8a3c' : '#4a8aff'; ctx.fillRect(X - 1, Y - h, 4, h + 1); ctx.fillStyle = k % 5 ? '#ffd36b' : '#b8e0ff'; ctx.fillRect(X, Y - h - 1, 2, h); ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Y - 2, 1, 2); } ctx.globalAlpha = 1;
  }
  wax(c, p, n) { const spots = [[p.x, p.y]]; for (let k = 1; k < n; k++) { const a = random() * TAU, r = 34 + random() * 90; spots.push(clampTo(this, p.x + cos(a) * r, p.y + sin(a) * r * 0.7, 20)); } sfx('swing', 0.7);
    this.skyDrop(c, spots, { r: 17, t: 1.05, mul: 0.65, img: (ctx, x, y) => LOOK.wax(ctx, round(x), round(y)), color: '255,170,60', bits: ['#ead9a4', '#fffbe6'], snd: 'land', after: (x, y) => c.groundFx.push({ x, y, r: 23, t: 5.5, max: 5.5, update(d2, pl, cc, g) { if (hypot(pl.x - g.x, (pl.y - g.y) * 1.4) < g.r) pl.slowT = max(pl.slowT || 0, 0.3); }, draw(ctx, cx, cy, t, g) { const a = min(1, g.t) * 0.85; ellipseFill(ctx, g.x - cx, g.y - cy, g.r, g.r / 1.6, `rgba(234,217,164,${a})`); ellipseFill(ctx, g.x - cx - 4, g.y - cy - 2, g.r * 0.45, 3, `rgba(255,251,230,${a})`); } }) }); }
  // he puts one out, and what was in it has to go somewhere
  snuff(c, n) { const l = candlesOf(this).filter((k) => !k.out).sort(() => random() - 0.5).slice(0, n); sfx('swing', 0.8); for (const k of l) { const b = this; c.groundFx.push({ x: k.x, y: k.y, t: 0.9, max: 0.9, update(d2, pl, cc, g) { if (g.done || g.t > 0.05) return; g.done = true; k.out = true; sfx('fire', 0.5); cc.burst(k.x, k.y - 44, ['#4a8aff', '#ffffff', '#8a8494'], 12, 70); if (!b.dead) b.fan(cc, k.x, k.y - 20, atan2(pl.y - 14 - k.y + 20, pl.x - k.x), 5 + b.phase, 1.3, 150, 0.5, LOOK.blue, { life: 3 }); }, draw(ctx, cx, cy, t, g) { const u = 1 - g.t / g.max; ringDots(ctx, k.x - cx, k.y - cy - 48, 16 * (1 - u) + 4, `rgba(120,170,255,${0.5 + 0.5 * u})`, 14, 2, 1); } }); } }
  burns(p, c, a) { const b = this.beam, dx = p.x - b.x, dy = p.y - 12 - b.y, d = hypot(dx, dy); return d < b.len * 0.94 && abs(atan2(sin(atan2(dy, dx) - a), cos(atan2(dy, dx) - a))) < b.half * 0.86 + 6 / max(20, d) && p.hurt(this.dmg * 0.95, b.x, b.y, c); }
  update(dt, p, c) {
    if (this.common(dt, c, p)) { this.hold(); return; } if (p.dead) { this.seen(); return; } for (const k in this.cdn) this.cdn[k] -= dt;
    const d = this.distTo(p), P = this.phase, B = this.beam, s = this.state; this.hold();
    // (when it is not a weapon it only follows the hero about, wide and pale. That does nobody any harm)
    if (B && s !== 'sweepTell' && s !== 'sweep' && s !== 'gone' && s !== 'spiral') { const w = atan2(p.y - 12 - B.y, p.x - B.x); B.a += atan2(sin(w - B.a), cos(w - B.a)) * min(1, dt * 3.4); B.hot = 0; }
    switch (s) {
      case 'sweepTell': this.st -= dt; B.hot = 0; B.a += atan2(sin(this.a0 - B.a), cos(this.a0 - B.a)) * min(1, dt * 12); if (this.st <= 0) { this.state = 'sweep'; this.st = this.stMax = [0, 1.25, 1.15][P - 1]; this.fT = 0; sfx('fire', 1); sfx('roar', 0.4); } return;
      case 'sweep': { this.st -= dt; B.hot = 1; B.a = this.a0 + this.turn * (1 - max(0, this.st) / this.stMax) * this.arc; this.dir = cos(B.a) > 0 ? 'right' : 'left'; this.burns(p, c, B.a); if (B.twin) this.burns(p, c, B.a + PI); this.fT -= dt; if (this.fT <= 0) { this.fT = 0.1; sfx('fire', 0.25); for (const o of B.twin ? [0, PI] : [0]) { this.shot(c, B.x + cos(B.a + o) * 40, B.y + 30 + sin(B.a + o) * 30, B.a + o - this.turn * 0.12, 150, 0.45, LOOK.flame, { life: 2.6 }); } }
        if (this.st <= 0) { B.hot = 0; if (--this.sweeps > 0) { this.turn *= -1; this.a0 = atan2(p.y - 12 - B.y, p.x - B.x) - this.turn * this.arc * 0.5; this.state = 'sweepTell'; this.st = this.stMax = 0.5; sfx('warn'); return; } B.twin = false; this.state = 'rest'; this.st = 1.3; this.expose(c, 1.3); this.cdn.sweep = P === 3 ? 3.4 : 4; } return; }
      case 'creepTell': this.st -= dt; if (this.st <= 0) { this.state = 'gone'; this.st = P === 3 ? 0.55 : 0.75; this.untargetable = true; this.light.r = 0; if (B) B.off = true; sfx('swing', 0.7); c.burst(this.x, this.y - 70, ['#8a8494', '#38406a'], 20, 60); } return;
      case 'gone': this.st -= dt; { const a = this.gA; const [x, y] = clampTo(this, p.x + cos(a) * 78, p.y + sin(a) * 62, 24); this.x += (x - this.x) * min(1, dt * 7); this.y += (y - this.y) * min(1, dt * 7); } if (this.st <= 0) { this.state = 'reachTell'; this.st = this.stMax = 0.5; sfx('warn'); } return;
      case 'reachTell': this.st -= dt; if (this.st > 0.14) this.ang = atan2(p.y - this.y, p.x - this.x); if (this.st <= 0) { this.seen(); this.light.r = 124; if (B) B.off = false; this.state = 'reach'; this.st = 0.34; this.hitP = false; this.dir = cos(this.ang) > 0 ? 'right' : 'left'; sfx('dash', 1); sfx('fire', 0.7); } return;
      case 'reach': { this.st -= dt; const nx = this.x + cos(this.ang) * 480 * dt, ny = this.y + sin(this.ang) * 480 * dt; if (this.inArena(nx, ny, 14)) { this.x = nx; this.y = ny; } if (!this.hitP && this.distTo(p) < 34) this.hitP = p.hurt(this.dmg * 1.2, this.x, this.y, c); if (this.st <= 0) { this.ring(c, this.x, this.y - 20, 12 + P * 3, 130, 0.5, LOOK.flame, { life: 2.3, off: random() }); if (--this.creeps > 0) { this.gA = random() * TAU; this.state = 'creepTell'; this.st = 0.3; return; } this.state = 'rest'; this.st = 1; this.expose(c, 1); this.cdn.creep = [5, 4.6, 4][P - 1]; } return; }
      case 'ghostTell': this.st -= dt; if (this.st <= 0) { this.state = 'ghosts'; this.n = 0; this.st = 0; } return;
      case 'ghosts': this.st -= dt; if (this.st <= 0) { if (this.n >= 4) { this.sp = []; this.seen(); this.state = 'rest'; this.st = 1.2; this.expose(c, 1.2); return; } for (const [i, q] of this.sp.entries()) this.fan(c, q[0], q[1] - 34, atan2(p.y - 14 - q[1] + 34, p.x - q[0]) + (this.n % 2 ? 0.14 : 0), 5, 0.9, 165, 0.5, i % 2 ? LOOK.blue : LOOK.flame, { life: 3 }); sfx('fire', 0.8); this.n++; this.st = 0.5; } return;
      case 'spiralTell': this.st -= dt; if (this.st <= 0) { this.state = 'spiral'; this.st = 3; this.fA = random() * 6; this.fT = 0; } return;
      case 'spiral': this.st -= dt; this.fA += dt * 1.25; this.fT -= dt; if (B) B.a = this.fA * 0.8; if (this.fT <= 0) { this.fT = 0.14; for (let k = 0; k < 5; k++) this.shot(c, this.x, this.y - 40, this.fA + (k / 5) * TAU, 112, 0.5, LOOK.flame, { life: 3 }); for (let k = 0; k < 4; k++) this.shot(c, this.x, this.y - 40, -this.fA * 0.8 + (k / 4) * TAU, 84, 0.5, LOOK.blue, { life: 3.6 }); sfx('fire', 0.2); } if (this.st <= 0) { this.state = 'rest'; this.st = 1.8; this.expose(c, 1.8); this.out3 = true; this.cdn.spiral = 9; } return;
      case 'rest': this.st -= dt; if (this.st <= 0) { this.state = 'move'; this.out3 = false; } return;
      default: break;
    }
    if (this.cdn.rings <= 0) { this.cdn.rings = [2, 1.7, 1.4][P - 1]; const blue = random() < 0.5; if (P === 1 || random() < 0.5) this.ring(c, this.x, this.y - 40, 14 + P * 2, 118, 0.5, blue ? LOOK.blue : LOOK.flame, { life: 2.8, off: random(), delay: 0.3 }); else this.fan(c, this.x, this.y - 40, this.angTo(p), 7 + P, 1.0, 210, 0.5, blue ? LOOK.blue : LOOK.flame, { life: 2.6, delay: 0.3 }); sfx('fire', 0.6); }
    if (this.cdn.wax <= 0) { this.cdn.wax = [4.6, 4.2, 3.6][P - 1]; this.wax(c, p, 5 + P * 2); }
    if (this.cdn.snuff <= 0) { this.cdn.snuff = P === 1 ? 5 : 6; this.snuff(c, P === 1 ? 2 : 3); }
    if (P === 3 && this.cdn.spiral <= 0) { this.state = 'spiralTell'; this.st = this.stMax = 0.8; sfx('charge', 0.8); return; }
    if (P === 3 && this.cdn.ghosts <= 0) { this.cdn.ghosts = 9; const o = random() * 6; this.sp = [0, 1, 2, 3].map((k) => this.arenaAt(o + (k / 4) * TAU, 0.62)); [this.x, this.y] = this.sp[floor(random() * 4)]; this.state = 'ghostTell'; this.st = this.stMax = 0.9; sfx('warn'); c.burst(this.x, this.y - 40, ['#ffd36b', '#8a8494'], 20, 80); return; }
    if (B && this.cdn.sweep <= 0) { this.turn = random() < 0.5 ? 1 : -1; this.arc = P === 3 ? 2.5 : 2.1; B.twin = P === 3; this.a0 = atan2(p.y - 12 - B.y, p.x - B.x) - this.turn * this.arc * 0.5; this.sweeps = P; this.state = 'sweepTell'; this.st = this.stMax = 0.85; sfx('warn'); sfx('charge', 0.6); return; }
    if (this.cdn.creep <= 0) { this.creeps = P === 1 ? 2 : 3; this.gA = random() * TAU; this.state = 'creepTell'; this.st = this.stMax = 0.45; return; }
    if (this.melee(dt, p, c, 38, 0.42, 0.45, 1.0, 44)) return; const far = d > 130 ? 1 : d < 80 ? -0.7 : 0; const side = sin(this.age * 0.7) > 0 ? 1 : -1, a = atan2(p.y - this.y, p.x - this.x), v = [112, 122, 134][P - 1]; const [tx, ty] = clampTo(this, this.x + cos(a) * far * 60 - sin(a) * side * 50, this.y + sin(a) * far * 60 + cos(a) * side * 50, 30); this.toward(tx, ty, v, dt, c); this.dir = p.x > this.x ? 'right' : 'left';
  }
  hold() { if (this.beam) { this.beam.x = this.x + (this.dir === 'right' ? 34 : -34); this.beam.y = this.y - 90; } }
  draw(ctx, cx, cy, t) {
    const x = this.x - cx, y = this.y - cy, A = this.art.candle, s = this.state, u = this.stMax ? 1 - this.st / this.stMax : 0, B = this.beam; let img = B ? this.sprite(A.hold, floor(this.anim) % 2) : this.sprite(A, floor(this.anim) % 2), xo = 0;
    if (s === 'gone') return; if (s === 'reachTell') { dashLine(ctx, x, y - 4, this.ang, 170, `rgba(255,70,50,${0.35 + 0.55 * u})`, 9, 4); return; }
    if (s === 'ghostTell' || s === 'ghosts') { for (const [k, q] of this.sp.entries()) { const X = round(q[0] - cx), Y = round(q[1] - cy), real = hypot(q[0] - this.x, q[1] - this.y) < 4; if (real) continue; ringDots(ctx, X, Y, 24, 'rgba(255,120,60,0.6)', 18, 2, 0.6); ctx.globalAlpha = 0.55 + 0.1 * sin(t * 9 + k); ctx.drawImage((q[0] < this.arena.x ? A.right : A.left)[0], X - 44, Y - 115); ctx.globalAlpha = 1; } }
    if (s === 'creepTell' || s === 'spiralTell' || s === 'spiral') img = this.sprite(A.blow, 0); if (s === 'reach' || s === 'windup') img = this.sprite(A.reach, 0); if (s === 'spiralTell' || s === 'sweepTell') xo = round(sin(t * 50)); if (s === 'spiralTell') ringDots(ctx, x, y, 30 + 20 * sin(t * 12), 'rgba(255,150,60,0.8)', 32, 2, 0.6);
    shadow(ctx, x, y, 17); this.drawOpen(ctx, cx, cy, t); this.meleeTell(ctx, cx, cy, 44); this.blit(ctx, img, cx, cy, 0, xo); if (this.out3) stars(ctx, x, y - 118, t);
  }
  // above the dark: his little flame when that is all there is of him, and the beam once it burns
  drawOver(ctx, cx, cy, t) {
    const s = this.state, B = this.beam; if (s === 'gone' || s === 'reachTell') { const X = round(this.x - cx), Y = round(this.y - cy - 104 + sin(t * 6) * 2); ctx.fillStyle = '#ff8a3c'; ctx.fillRect(X - 1, Y - 5, 4, 6); ctx.fillStyle = '#fff6d8'; ctx.fillRect(X, Y - 3, 2, 3); if (s === 'reachTell') { ctx.fillStyle = '#ffd36b'; ctx.fillRect(X - 6, Y + 22, 4, 3); ctx.fillRect(X + 4, Y + 22, 4, 3); } }
    if (B && (s === 'sweepTell' || s === 'sweep')) { const x = B.x - cx, y = B.y - cy, hot = s === 'sweep', from = hot ? B.a : this.a0; for (const o of B.twin ? [0, PI] : [0]) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, B.len); g.addColorStop(0, hot ? 'rgba(255,190,90,0.75)' : 'rgba(255,90,40,0.3)'); g.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, B.len, from + o - B.half, from + o + B.half); ctx.closePath(); ctx.fill(); ctx.restore(); for (const q of [-1, 1]) dashLine(ctx, x, y, from + o + q * B.half, B.len * 0.9, `rgba(255,80,40,${hot ? 0.9 : 0.5})`, 9, 3); if (!hot) { ctx.fillStyle = 'rgba(255,110,60,0.55)'; for (let k = 0; k < 26; k++) { const a = from + o + this.turn * this.arc * (k / 26); if ((k + floor(t * 14)) % 4 === 0) ctx.fillRect(round(x + cos(a) * 150), round(y + sin(a) * 150), 5, 5); } } } }
    super.drawOver(ctx, cx, cy, t);
  }
  onDeath(c) { this.seen(); this.beam = null; super.onDeath(c); }
}

const SONGS = ['dark', 'dark2', 'dark3'], RAGE = { pace: 1.6, tell: 1.32, shot: 1.32, every: 10, count: 4, cap: 8, elite: 0.35 };
enlist('sniffer', Sniffer, { rage: RAGE, hp: 94000, dmg: 270, xp: 3800, color: '216,184,228', songs: SONGS }, INFO.sniffer, ['huntTell', 'lungeTell', 'inhaleTell', 'galeTell', 'burst']);
enlist('slammer', Slammer, { rage: RAGE, hp: 96000, dmg: 246, xp: 4200, color: '255,190,120', songs: SONGS }, INFO.slammer, ['shoveTell', 'slamTell', 'peekTell', 'spinTell']);
enlist('candle', Candle, { rage: RAGE, hp: 98000, dmg: 284, xp: 4600, color: '255,211,107', songs: SONGS }, INFO.candle, ['sweepTell', 'creepTell', 'reachTell', 'ghostTell', 'spiralTell']);
