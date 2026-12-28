// Grýla (the end of Part Two). One pair of hooves, one sack, and three heads that have never agreed about anything.
//   the hungry one  bites, down the whole length of her neck, and spits out the bones
//   the cross one   stamps, swings the ladle, and charges, and does not look where she is going
//   the sly one     hexes, rotten potatoes, and boys made of ice
// They take turns. From the second phase another of them joins in; in the third the sack comes round, with somebody in it
// who kicks; in the last they all go at once, and get in each other's way.
import { Boss, enlist, ellipseFill, ringDots, shadow, dashLine } from './bosses.js';
import { drawBubble } from './chat.js';
import { roomArt } from './grylaart.js';
import { sfx } from './audio.js';
import { LOOK } from './shots.js';

const { hypot, cos, sin, PI, atan2, min, max, round, floor, abs, random } = Math, TAU = PI * 2;
export const GRYLA_INFO = {
  name: 'Grýla',
  intro: 'She has to stoop to get all of herself under the roof. The three heads look at the sack, and at each other, and then at the one who has come for it. "SUPPER," says the first. "Late," says the second. "But look," says the third, "he brought himself."',
  outro: '',
};
// what they say to each other: [which head (3: whoever is in the sack), what]
const TALK = {
  0: [[[0, 'My turn! I am HUNGRY.'], [1, 'You are ALWAYS hungry.']], [[0, 'Boiled.'], [1, 'Roasted.'], [0, 'BOILED!']], [[0, 'He has a kind face.'], [2, 'Kind is chewy.']]],
  1: [[[1, 'Let ME do it. Hold still, all of you!'], [2, 'We only have the two feet, dear.']], [[1, 'Who left that door open?'], [0, 'You did.']], [[1, 'Thirteen boys, and not one wipes his feet!'], [0, 'They get it from you.']]],
  2: [[[2, 'Quietly, now. Quietly.'], [0, 'Is it supper?']], [[2, 'You are both doing it wrong.'], [1, 'You do it, then!']], [[2, 'Come out of the cold, little saint.'], [1, 'Do not be NICE to it!']]],
  sack: [[[3, 'Let me OUT!'], [1, 'Hush in there!']], [[3, 'You smell like SOUP!'], [0, 'Thank you!']], [[3, 'I can kick ALL NIGHT!'], [2, 'We know, dear.']]],
  end: [[[1, 'This is YOUR fault!'], [0, 'MINE?']], [[0, 'Supper is getting COLD!'], [2, 'Supper is getting AWAY.']], [[2, 'That was my ear.'], [1, 'It is OUR ear!']]],
  dazed: [[[0, 'Ow.'], [2, 'Which of us was that?']], [[1, 'Stop that! STOP it!'], [3, 'NO!']]],
};
const clampTo = (b, x, y, m = 40) => { const dx = x - b.arena.x, dy = (y - b.arena.y) * 1.25, d = hypot(dx, dy), R = b.arena.r - m; return d > R ? [b.arena.x + (dx / d) * R, b.arena.y + (dy / d) * R / 1.25] : [x, y]; };
const REST = [[-60, -142], [0, -164], [58, -142]], NECK = [[-30, -104], [0, -110], [30, -104]];

class Gryla extends Boss {
  constructor(o) {
    super({ ...o, name: GRYLA_INFO.name, r: 34 });
    this.cuts = [0.75, 0.5, 0.25]; this.hitRect = { w: 104, h: 118 }; this.cdn = { main: 1.2, side: 4, sack: 5, quarrel: 3, cats: 0 }; this.lead = 0; this.leadT = 9; this.turn = 0; this.bites = []; this.waves = []; this.said = [];
    this.light = { h: 90, r: 210, c: '255,190,150', full: 1 }; this.tint3 = '40,4,8'; this.blastCol = '255,120,80'; this.lift3Max = 0; this.tall = 96; this.arm = -0.7; this.kick = 0; this.dir = 'right';
  }
  /* ---- talking */
  say(c, list, gap = 1.7) { const l = list[floor(random() * list.length)], id = this.talkId = (this.talkId || 0) + 1; this.said = []; l.forEach(([k, text], i) => c.later(0.05 + i * gap, () => { if (id === this.talkId && !this.dead && !(this.trans3 > 0)) this.said = [...this.said.filter((s) => s.k !== k), { k, text, t: 2.4 }]; })); }
  onPhase2(c) { this.calm(); this.say(c, TALK[(this.lead + 1) % 3]); }
  onPhase(c) { this.calm(); this.cdn.sack = 1; this.say(c, TALK.sack); }
  onPhase3(c) { this.calm(); this.cdn.quarrel = 1.4; this.say(c, TALK.end); }
  calm() { this.bites = []; this.state = 'move'; this.cdn.main = 0.8; this.dizzy = 0; }
  callCount() { return this.phase >= 3 ? 5 : 4; }
  trans3Fx(c, dt, u) { this.tick3 = (this.tick3 || 0) - dt; if (this.tick3 <= 0) { this.tick3 = 0.34 - u * 0.2; sfx('land', 1); c.shake(3 + u * 6); } }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) { // three shadows of three heads on every wall, and all of them shouting
    const W = ctx.canvas.width, H = ctx.canvas.height, A = this.art.gryla.heads; ctx.fillStyle = `rgba(60,4,6,${0.4 * vis * build})`; ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < 9; k++) { const s = (1.6 + (k % 3) * 0.9) * (0.5 + build * 0.7), im = A[k % 3][floor(t * 7 + k) % 2 ? 'open' : 'shut'].img, a = (k / 9) * TAU + t * (k % 2 ? 0.5 : -0.4), d = W * 0.42 * (1.15 - u * 0.35); ctx.globalAlpha = vis * build * 0.34; ctx.drawImage(im, round(x + cos(a) * d - im.width * s / 2), round(oy - 20 + sin(a) * d * 0.55 - im.height * s / 2), round(im.width * s), round(im.height * s)); } ctx.globalAlpha = 1;
    for (let k = 0; k < 3; k++) { const q = (u * 5 + k / 3) % 1; ringDots(ctx, x, y, 40 + q * 190, `rgba(255,120,80,${(1 - q) * 0.8 * vis})`, 80, 3, 0.6); }
  }
  /* ---- where each head is */
  headAt(k, t = this.age) { const b = this.bites.find((q) => q.k === k); const sway = [cos(t * 1.7 + k * 2) * 5, sin(t * 2.3 + k * 1.7) * 4], r = [this.x + REST[k][0] + sway[0], this.y + REST[k][1] + sway[1] + (k === this.lead ? 8 : 0)]; if (!b || !b.u) return r; const e = [b.x0 + cos(b.a) * b.len, b.y0 + sin(b.a) * b.len - 18]; return [r[0] + (e[0] - r[0]) * b.u, r[1] + (e[1] - r[1]) * b.u]; }
  mouth(k) { const [x, y] = this.headAt(k); return [x, y + 14]; }
  bite(p) { const P = this.phase, a = atan2(p.y - this.y, p.x - this.x), who = P === 4 ? [0, 1, 2] : [0]; this.bites = who.map((k, i) => ({ k, a: a + (i ? (i === 1 ? 0.42 : -0.42) : 0), len: 285, x0: this.x, y0: this.y - 6, u: 0 })); this.state = 'biteTell'; this.st = this.stMax = [0.72, 0.6, 0.55, 0.62][P - 1]; sfx('warn'); }
  rocks(c, p, n) { const spots = [[p.x + p.vx * 0.3, p.y + p.vy * 0.3]]; for (let k = 1; k < n; k++) spots.push(random() < 0.5 ? clampTo(this, p.x + (random() - 0.5) * 200, p.y + (random() - 0.5) * 150, 20) : this.arenaPoint(30)); this.skyDrop(c, spots, { r: 18, t: 1.05, mul: 0.65, img: (ctx, x, y) => LOOK.rock(ctx, round(x), round(y)), color: '255,90,60', bits: ['#98a3b6', '#6d7688'], snd: 'land' }); }
  taters(c, p, n) { const b = this, spots = []; for (let k = 0; k < n; k++) spots.push(k ? clampTo(this, p.x + (random() - 0.5) * 230, p.y + (random() - 0.5) * 170, 24) : [p.x, p.y]); sfx('swing', 0.8); this.skyDrop(c, spots, { r: 16, t: 1, mul: 0.6, img: (ctx, x, y) => LOOK.tater(ctx, round(x), round(y)), color: '190,120,255', bits: ['#3b2f25', '#8a9a5a'], snd: 'land', after: (x, y) => c.groundFx.push({ x, y, t: 1.1, max: 1.1, update(d2, pl, cc, g) { if (g.done || g.t > 0.1) return; g.done = true; sfx('pop', 0.6); cc.burst(x, y - 4, ['#8a9a5a', '#c0cc8a'], 12, 80); if (hypot(pl.x - x, (pl.y - y) * 1.3) < 24) pl.hurt(round(b.dmg * 0.6), x, y, cc); if (!b.dead) b.ring(cc, x, y - 6, 5 + b.phase, 122, 0.42, LOOK.sprout, { life: 2, off: random() * 6 }); }, draw(ctx, cx, cy, t, g) { const X = round(x - cx), Y = round(y - cy), u = 1 - g.t / g.max; LOOK.tater(ctx, X, Y - 3); ctx.fillStyle = '#8a9a5a'; for (const q of [-5, 0, 5]) ctx.fillRect(X + q, Y - 6 - round(u * 12), 2, round(u * 12)); ringDots(ctx, X, Y, 22, `rgba(200,120,255,${0.35 + 0.6 * u})`, 18, 2, 0.75); } }) }); }
  // she makes them out of the cold, one after another, and none of them lasts
  boys(c, p, n) { const b = this, im = roomArt().boy[1].img; sfx('freeze', 1); for (let k = 0; k < n; k++) { const [x, y] = clampTo(this, p.x + cos((k / n) * TAU + this.age) * (70 + (k % 2) * 34), p.y + sin((k / n) * TAU + this.age) * (56 + (k % 2) * 26), 26), T0 = 1.25 + k * 0.17; c.groundFx.push({ x, y, t: T0, max: T0, update(d2, pl, cc, g) { if (g.done || g.t > 0.06) return; g.done = true; sfx('shatter', 0.6); cc.burst(x, y - 14, ['#d8eeff', '#8fb8d8', '#ffffff'], 18, 120); if (hypot(pl.x - x, (pl.y - y) * 1.3) < 34) pl.hurt(round(b.dmg * 0.8), x, y, cc); if (!b.dead) b.ring(cc, x, y - 12, 6 + b.phase, 135, 0.45, LOOK.icicle, { life: 2.2, off: random() * 6 }); }, draw(ctx, cx, cy, t, g) { const u = 1 - g.t / g.max, X = round(x - cx), Y = round(y - cy), h = round(im.height * min(1, u * 3)); ringDots(ctx, X, Y, 32, `rgba(120,200,255,${0.4 + 0.6 * u})`, 26, 2, 0.75); ctx.drawImage(im, 0, im.height - h, im.width, max(1, h), X - 13 + (u > 0.75 ? round(sin(t * 70)) : 0), Y - h, im.width, max(1, h)); } }); } }
  spit(c, p, k, n, spread, v, look) { const [x, y] = this.mouth(k); this.gape = { k, t: 0.3 }; this.fan(c, x, y, atan2(p.y - 14 - y, p.x - x), n, spread, v, 0.5, look, { life: 3.2 }); sfx('swing', 0.6); }
  side(c, p) { const P = this.phase, k = (this.lead + 1 + (this.turn % 2)) % 3; if (k === 0) this.spit(c, p, 0, 4 + P, 0.8, 190, LOOK.bone); if (k === 1) { this.gape = { k: 1, t: 0.4 }; this.rocks(c, p, 3 + P * 2); sfx('roar', 0.4); } if (k === 2) { const [x, y] = this.mouth(2); this.gape = { k: 2, t: 0.4 }; const n = 14 + P * 2; this.ring(c, x, y, n, 118, 0.45, LOOK.hex, { life: 3.4, off: random(), gap: floor(random() * n), gapW: 3 }); sfx('spell', 0.6); } }
  daze(c, secs) { this.state = 'dazed'; this.st = secs; this.dizzy = 1; this.expose(c, secs); sfx('crash', 1); c.shake(6); this.bites = []; this.say(c, TALK.dazed, 1.1); }
  rest(c, secs, open = true) { this.state = 'rest'; this.st = secs; if (open) this.expose(c, secs); this.cdn.main = [0.9, 0.7, 0.6, 0.5][this.phase - 1]; }

  update(dt, p, c) {
    const busy = this.common(dt, c, p); this.kick = max(0, this.kick - dt); if (random() < dt * 0.8) { this.kick = 0.3; this.kickF = 1 + floor(random() * 3); } this.said = this.said.filter((s) => (s.t -= dt) > 0); if (this.gape && (this.gape.t -= dt) <= 0) this.gape = null;
    if (!p.dead) { for (const w of this.waves) { w.r += 175 * dt; if (!w.hit && abs(hypot(p.x - w.x, (p.y - w.y) * 1.25) - w.r) < 9) w.hit = p.hurt(this.dmg * 0.8, w.x, w.y, c); } this.waves = this.waves.filter((w) => w.r < 330); }
    if (busy && this.bites.length) this.bites = []; if (busy || p.dead) return; for (const k in this.cdn) this.cdn[k] -= dt; this.leadT -= dt; const d = this.distTo(p), P = this.phase, s = this.state; this.dir = p.x > this.x ? 'right' : 'left';
    if (P >= 2 && this.cdn.side <= 0 && s !== 'quarrel' && s !== 'dazed' && s !== 'swing') { this.cdn.side = [9, 3.6, 3.2, 2.8][P - 1]; this.turn++; this.side(c, p); }
    switch (s) {
      case 'biteTell': this.st -= dt; if (this.st > 0.2) { const a = atan2(p.y - this.y, p.x - this.x), da = atan2(sin(a - this.bites[0].a), cos(a - this.bites[0].a)); for (const b of this.bites) { b.a += da * min(1, dt * 9); b.x0 = this.x; b.y0 = this.y - 6; } } if (this.st <= 0) { this.state = 'bite'; this.st = 0.2; for (const b of this.bites) b.hit = false; sfx('roar', 0.8); sfx('dash', 0.8); } return;
      case 'bite': this.st -= dt; for (const b of this.bites) { b.u = min(1, 1 - this.st / 0.2); const L = b.len * b.u, dx = p.x - b.x0, dy = p.y - b.y0, f = dx * cos(b.a) + dy * sin(b.a), q = abs(-dx * sin(b.a) + dy * cos(b.a)); if (!b.hit && f > 10 && f < L + 22 && q < 25) b.hit = p.hurt(this.dmg * 1.2, b.x0 + cos(b.a) * L, b.y0 + sin(b.a) * L, c); } if (this.st <= 0) { this.state = 'stuck'; this.st = P === 1 ? 0.6 : 0.45; this.expose(c, this.st); sfx('crash', 0.9); c.shake(6); for (const b of this.bites) { const x = b.x0 + cos(b.a) * b.len, y = b.y0 + sin(b.a) * b.len; c.burst(x, y, ['#9088a0', '#ffffff'], 14, 90); this.ring(c, x, y - 8, 7 + P * 2, 128, 0.45, LOOK.bone, { life: 2.1, off: random() }); } } return;
      case 'stuck': this.st -= dt; for (const b of this.bites) b.u = min(1, this.st / 0.16); if (this.st <= 0) { if (--this.runs > 0) this.bite(p); else { this.bites = []; this.rest(c, 0.8); } } return;
      case 'spitting': this.st -= dt; if (this.st <= 0) { if (this.n >= 2 + P) { this.rest(c, 0.7); return; } this.spit(c, p, 0, 6 + P * 2 + (this.n % 2), 1.15, 170 + this.n * 14, LOOK.bone); this.n++; this.st = 0.36; } return;
      case 'stompTell': this.st -= dt; if (this.st <= 0) { sfx('boom', 1.4); c.shake(11); this.waves.push({ x: this.x, y: this.y, r: 20, hit: false }); this.ring(c, this.x, this.y - 10, 16 + P * 3, 128, 0.45, LOOK.rock, { life: 2.6, off: random() }); this.rocks(c, p, 3 + P); if (--this.runs > 0) { this.st = this.stMax = 0.5; sfx('warn', 0.7); } else this.rest(c, 1); } return;
      case 'sweepTell': this.st -= dt; if (d > 70 && this.st > 0.2) this.toward(p.x, p.y, 150, dt, c); if (this.st > 0.16) this.ang = atan2((p.y - this.y) * 1.25, p.x - this.x); this.arm = this.ang - 1.5; if (this.st <= 0) { sfx('swing', 1.5); sfx('dash', 1); c.shake(5); const q = hypot(p.x - this.x, (p.y - this.y) * 1.25), a = atan2((p.y - this.y) * 1.25, p.x - this.x); if (q < 158 && abs(atan2(sin(a - this.ang), cos(a - this.ang))) < 1.15) p.hurt(this.dmg * 1.25, this.x, this.y, c); this.fan(c, this.x + cos(this.ang) * 60, this.y - 20 + sin(this.ang) * 50, atan2(p.y - 14 - this.y + 20, p.x - this.x), 9 + P * 2, 1.9, 165, 0.5, LOOK.soup, { life: 2.8 }); this.state = 'swept'; this.st = 0.24; } return;
      case 'swept': this.st -= dt; this.arm = this.ang + 1.3 - (this.st / 0.24) * 2.6; if (this.st <= 0) { if (--this.runs > 0) { this.state = 'sweepTell'; this.st = this.stMax = 0.5; sfx('warn'); } else { this.arm = -0.7; this.rest(c, 0.9); } } return;
      case 'chargeTell': this.st -= dt; if (this.st > 0.22) this.ang = atan2(p.y - this.y, p.x - this.x); if (this.st <= 0) { this.state = 'charge'; this.st = 1.7; this.hitP = false; sfx('roar', 1); } return;
      case 'charge': { this.st -= dt; this.anim += dt * 18; const v = 385, nx = this.x + cos(this.ang) * v * dt, ny = this.y + sin(this.ang) * v * dt; this.stepT = (this.stepT || 0) - dt; if (this.stepT <= 0) { this.stepT = 0.13; sfx('land', 0.9); c.shake(3); for (const o of [-1, 1]) this.shot(c, this.x, this.y - 10, this.ang + o * (PI / 2 + 0.3), 110, 0.42, LOOK.rock, { life: 2 }); }
        if (!this.hitP && this.distTo(p) < 48) { this.hitP = p.hurt(this.dmg * 1.3, this.x, this.y, c); if (this.hitP) { p.vx += cos(this.ang) * 300; p.vy += sin(this.ang) * 300; } } if (!this.inArena(nx, ny, 40) || this.st <= 0) { sfx('crash', 1.4); c.shake(10); this.rocks(c, p, 5 + P * 2); if (--this.runs > 0) { this.state = 'chargeTell'; this.st = this.stMax = 0.55; sfx('warn'); } else this.rest(c, 1.5); return; } this.x = nx; this.y = ny; return; }
      case 'hexTell': this.st -= dt; if (this.st <= 0) { this.state = 'hex'; this.st = 2.2 + P * 0.2; this.fA = random() * 6; this.fT = 0; } return;
      case 'hex': { this.st -= dt; this.fA += dt * 1.1; this.fT -= dt; const [x, y] = this.mouth(2); this.gape = { k: 2, t: 0.2 }; if (this.fT <= 0) { this.fT = 0.17; const n = 3 + P; for (let k = 0; k < n; k++) this.shot(c, x, y, this.fA + (k / n) * TAU, 112, 0.45, LOOK.hex, { life: 3.4 }); this.hn = (this.hn || 0) + 1; if (this.hn % 5 === 0) this.shot(c, x, y, atan2(p.y - 14 - y, p.x - x), 105, 0.55, LOOK.wisp, { life: 4, homing: 1.1, hr: 8 }); sfx('spell', 0.15); } if (this.st <= 0) this.rest(c, 1.1); return; }
      case 'sackTell': this.st -= dt; if (this.st <= 0) { this.state = 'swing'; this.st = 2.8; this.wA = random() * 6; this.wHit = 0; this.wS = 0; } return;
      case 'swing': { this.st -= dt; this.wA += dt * 4.4; this.wHit -= dt; this.wS -= dt; this.toward(p.x, p.y, 88, dt, c); const q = hypot(p.x - this.x, (p.y - this.y) * 1.25), pa = atan2((p.y - this.y) * 1.25, p.x - this.x); if (this.wHit <= 0 && abs(q - 112) < 34 && abs(atan2(sin(pa - this.wA), cos(pa - this.wA))) < 0.42 && p.hurt(this.dmg * 1.1, this.x, this.y, c)) { this.wHit = 0.6; p.vx += cos(pa + 1) * 260; p.vy += sin(pa + 1) * 260; } if (this.wS <= 0) { this.wS = 0.5; sfx('swing', 0.9); this.ring(c, this.x, this.y - 30, 9 + P, 122, 0.45, LOOK.bone, { life: 2.8, off: this.wA }); }
        // (and whoever is in it has had enough)
        if (this.st <= 0) { this.kick = 1.2; this.kickF = 3; sfx('hit', 1); this.cdn.sack = P === 4 ? 13 : 11; this.daze(c, 2.3); } return; }
      case 'quarrelTell': this.st -= dt; if (this.st <= 0) { this.state = 'quarrel'; this.st = 3.8; this.qT = 0; this.n = 0; } return;
      case 'quarrel': this.st -= dt; this.qT -= dt; if (this.qT <= 0) { this.qT = 0.3; this.n++; const k = this.n % 3; if (k === 0) this.spit(c, p, 0, 7, 1, 180, LOOK.bone); if (k === 1) { const [x, y] = this.mouth(1); this.gape = { k: 1, t: 0.3 }; this.ring(c, x, y, 14, 126, 0.45, LOOK.soup, { life: 3, off: this.n }); } if (k === 2) { const [x, y] = this.mouth(2); this.gape = { k: 2, t: 0.3 }; this.ring(c, x, y, 12, 104, 0.45, LOOK.hex, { life: 3.4, off: -this.n * 0.7 }); } if (this.n % 5 === 0) this.rocks(c, p, 4); } if (this.st <= 0) { this.cdn.quarrel = 11; sfx('hit', 1); this.daze(c, 2.6); } return;
      case 'dazed': case 'rest': this.st -= dt; if (this.st <= 0) { this.dizzy = 0; this.state = 'move'; } return;
      default: break;
    }
    if (this.leadT <= 0) { this.lead = (this.lead + 1) % 3; this.leadT = [9, 8, 7.5, 7][P - 1]; this.say(c, TALK[random() < 0.25 && P >= 3 ? 'sack' : this.lead]); this.hop = 0; }
    if (P === 4 && this.cdn.quarrel <= 0) { this.state = 'quarrelTell'; this.st = this.stMax = 0.9; sfx('charge', 0.8); sfx('warn'); this.say(c, TALK.end); return; }
    if (P >= 3 && this.cdn.sack <= 0) { this.state = 'sackTell'; this.st = this.stMax = 0.95; sfx('warn'); sfx('charge', 0.6); this.say(c, TALK.sack); return; }
    if (this.cdn.main <= 0) {
      this.hop = (this.hop || 0) + 1; const q = this.hop % 3;
      if (this.lead === 0) { if (q !== 2) { this.runs = [2, 3, 3, 2][P - 1]; this.bite(p); } else { this.state = 'spitting'; this.n = 0; this.st = 0.45; sfx('warn'); } return; }
      if (this.lead === 1) { if (q === 0) { this.runs = P >= 2 ? 2 : 1; this.state = 'chargeTell'; this.st = this.stMax = 0.8; } else if (q === 1 || d > 260) { this.runs = P >= 3 ? 3 : 2; this.state = 'stompTell'; this.st = this.stMax = 0.72; } else { this.runs = P >= 2 ? 2 : 1; this.state = 'sweepTell'; this.st = this.stMax = 0.74; } sfx('warn'); return; }
      if (q === 0) { this.state = 'hexTell'; this.st = this.stMax = 0.7; sfx('charge', 0.6); } else if (q === 1) { this.taters(c, p, 5 + P * 2); this.gape = { k: 2, t: 0.5 }; this.rest(c, 0.8, false); } else { this.boys(c, p, 4 + P); this.gape = { k: 2, t: 0.5 }; this.rest(c, 0.9, false); } return;
    }
    if (this.melee(dt, p, c, 58, 0.42, 0.4, 1.0, 66)) return; this.toward(p.x, p.y, [104, 116, 124, 134][P - 1], dt, c);
  }
  draw(ctx, cx, cy, t) {
    const x = round(this.x - cx), y = round(this.y - cy), A = this.art.gryla, s = this.state, u = this.stMax ? 1 - this.st / this.stMax : 0, F = this.flash > 0 || (this.transT > 0 && floor(this.age * 12) % 2 === 0) ? 'flash' : 'img';
    for (const w of this.waves) ringDots(ctx, w.x - cx, w.y - cy, w.r, 'rgba(255,190,120,0.9)', 96, 3, 0.8);
    if (s === 'biteTell') for (const b of this.bites) for (const o of [-22, 22]) dashLine(ctx, x - sin(b.a) * o, y - 6 + cos(b.a) * o * 0.8, b.a, 300, `rgba(255,70,50,${0.35 + 0.55 * u})`, 9, 3);
    if (s === 'chargeTell') for (const o of [-34, 34]) dashLine(ctx, x - sin(this.ang) * o, y + cos(this.ang) * o * 0.7, this.ang, 460, `rgba(255,70,50,${0.35 + 0.55 * u})`, 10, 4);
    if (s === 'stompTell') { ringDots(ctx, x, y, 40 + u * 40, `rgba(255,80,40,${0.4 + 0.5 * u})`, 60, 3, 0.8); }
    if (s === 'sweepTell') { ctx.fillStyle = `rgba(255,70,40,${0.12 + 0.2 * u})`; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k <= 16; k++) { const a = this.ang - 1.15 + (k / 16) * 2.3; ctx.lineTo(x + cos(a) * 158, y + sin(a) * 158 * 0.8); } ctx.closePath(); ctx.fill(); for (let k = 0; k <= 26; k++) { const a = this.ang - 1.15 + (k / 26) * 2.3; ctx.fillStyle = `rgba(255,80,40,${0.5 + 0.4 * u})`; ctx.fillRect(round(x + cos(a) * 158), round(y + sin(a) * 158 * 0.8), 3, 3); } }
    if (s === 'sackTell' || s === 'swing') { ringDots(ctx, x, y, 146, `rgba(255,80,40,${s === 'swing' ? 0.45 : 0.4 + 0.5 * u})`, 90, 2, 0.8); ringDots(ctx, x, y, 76, 'rgba(255,224,102,0.7)', 48, 2, 0.8); } if (s === 'quarrelTell') ringDots(ctx, x, y - 100, 60 + sin(t * 18) * 8, `rgba(255,120,80,${0.4 + 0.5 * u})`, 48, 3, 0.8);
    shadow(ctx, x, y, 66); this.drawOpen(ctx, cx, cy, t); this.meleeTell(ctx, cx, cy, 66);
    const sway = round(sin(t * 2) * 1), shake = /Tell$/.test(s) ? round(sin(t * 50) * 1.5) : 0, sk = A.sack[this.kick > 0 ? this.kickF : 0][F], out = this.dizzy;
    const sackXY = s === 'swing' ? [x + cos(this.wA) * 112, y - 8 + sin(this.wA) * 90] : [x + 58 + (this.kick > 0 ? round(sin(t * 40) * 2) : 0), y - 40 + sway]; const drawSack = () => { if (s === 'swing') { ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + cos(this.wA) * 30, y - 70); ctx.lineTo(sackXY[0], sackXY[1] - 60); ctx.stroke(); shadow(ctx, sackXY[0], sackXY[1] + 4, 24); } ctx.drawImage(sk, round(sackXY[0] - 36), round(sackXY[1] - 72)); };
    if (s !== 'swing' || sin(this.wA) <= 0) drawSack();
    // the ladle arm, behind her when it points away from us
    const a = s === 'sweepTell' || s === 'swept' ? this.arm : s === 'swing' ? this.wA + PI : -2.5 + sin(t * 1.6) * 0.08, hx = x - 44 + cos(a) * 30, hy = y - 74 + sin(a) * 24, arm = () => { ctx.strokeStyle = '#120a12'; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(x - 42, y - 92); ctx.lineTo(hx, hy); ctx.stroke(); ctx.strokeStyle = '#3f5a54'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x - 42, y - 92); ctx.lineTo(hx, hy); ctx.stroke(); ctx.save(); ctx.translate(round(hx), round(hy)); ctx.rotate(round(a / 0.1) * 0.1); ctx.drawImage(A.ladle, -24, -20); ctx.drawImage(A.hands[0], -12, -11); ctx.restore(); };
    if (sin(a) < 0) arm(); const im = A.body[floor(this.anim) % 2][F]; ctx.drawImage(im, x - 88 + shake, y - 131 + sway); if (sin(a) >= 0) arm();
    // the necks and the heads: whichever is reaching down furthest is drawn last
    const order = [0, 1, 2].map((k) => ({ k, p: this.headAt(k, t) })).sort((p, q) => p.p[1] - q.p[1] || p.k - q.k);
    for (const { k, p } of order) {
      const X = p[0] - cx + (out ? sin(t * 5 + k * 2) * 6 : 0), Y = p[1] - cy + (this.lift3 || 0), bx = x + NECK[k][0], by = y + NECK[k][1] + sway, L = hypot(X - bx, Y - by), n = max(4, floor(L / 6)), mx = (X + bx) / 2 + (k - 1) * 10, my = (Y + by) / 2 + (L > 110 ? -L * 0.12 : 8), pt = (v) => [(1 - v) ** 2 * bx + 2 * v * (1 - v) * mx + v * v * X, (1 - v) ** 2 * by + 2 * v * (1 - v) * my + v * v * Y];
      for (const [w, c] of [[11, '#120a12'], [9, A.skinsD[k]], [5, A.skins[k]]]) { ctx.fillStyle = c; for (let i = 0; i <= n; i++) { const [q, r] = pt(i / n), ww = w * (1.25 - (i / n) * 0.35); ctx.fillRect(round(q - ww / 2 - (w === 5 ? 2 : 0)), round(r - ww / 2), round(ww), round(ww)); } }
      const lead = k === this.lead && !out, mode = out ? 'out' : (this.gape && this.gape.k === k) || this.bites.some((b) => b.k === k) || (this.said.some((q) => q.k === k) && floor(t * 8) % 2) || s === 'quarrel' || this.trans3 > 0 ? 'open' : 'shut', h = A.heads[k][mode][F]; if (lead) { ctx.globalAlpha = 0.25 + 0.1 * sin(t * 6); ctx.fillStyle = '#ff5a3a'; ctx.fillRect(round(X - 24), round(Y - 14), 48, 14); ctx.globalAlpha = 1; } ctx.drawImage(h, round(X - 34 + (lead ? shake : 0)), round(Y - 40));
    }
    if (s === 'swing' && sin(this.wA) > 0) drawSack(); if (out) for (let k = 0; k < 6; k++) { const q = t * 5 + k * 1.05; ctx.fillStyle = '#ffe066'; ctx.fillRect(round(x + cos(q) * 62), round(y - 188 + sin(q) * 10), 3, 3); } this.sackAt = [sackXY[0] + cx, sackXY[1] + cy];
  }
  drawOver(ctx, cx, cy, t) { super.drawOver(ctx, cx, cy, t); if (this.trans3 > 0) return; for (const s of this.said) { const [x, y] = s.k === 3 ? [(this.sackAt?.[0] ?? this.x) , (this.sackAt?.[1] ?? this.y) - 74] : this.headAt(s.k, t); drawBubble(ctx, max(74, min(ctx.canvas.width - 74, x - cx)), max(64, y - cy - (s.k === 3 ? 0 : 38)), s.text, min(1, s.t * 3)); } }
}
enlist('gryla', Gryla, { rage: { pace: 1.5, tell: 1.3, shot: 1.3, every: 12, count: 4, cap: 7, elite: 0.25 }, hp: 200000, dmg: 292, xp: 9000, color: '255,120,80', songs: ['mother', 'mother2', 'mother3', 'mother4'] }, GRYLA_INFO, ['biteTell', 'stompTell', 'sweepTell', 'chargeTell', 'hexTell', 'sackTell', 'quarrelTell']);
