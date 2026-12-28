// The three in the valley (Part Two). They follow the same rules as the guardians (bosses.js): every blow is marked before
// it lands, every heavy one leaves them open, and each fight has three phases with something new in each.
//   Sheep-Cote Clod  two stiff legs. He strides in a straight line and cannot turn: something solid in his way brings him down
//   Gully Gawk       goes down one crack in the ice and comes out of another
//   Meat-Hook        a hook on a chain. If it finds you it reels you in; if it doesn't, it is stuck fast and so is he
import { Boss, enlist, ellipseFill, ringDots, shadow, dashLine } from './bosses.js';
import { sfx } from './audio.js';
import { LOOK } from './shots.js';

const { hypot, cos, sin, PI, atan2, min, max, round, floor, abs, random } = Math, TAU = PI * 2;
export const YULE_IDS = ['clod', 'gawk', 'meathook'];
// what stands in their grounds, from the middle of each (the valley builds these; the fights use them)
export const POSTS = [[-120, -66], [126, -58], [-104, 84], [118, 90], [6, -128]];
export const CRACKS = [[0, -112], [-138, -52], [140, -46], [-92, 40], [96, 52], [-10, 122], [10, 4]];

const INFO = {
  clod: {
    name: 'Sheep-Cote Clod',
    intro: 'What looked like two gateposts takes a step. Something very tall, in a coat made of sheep, bends down as far as it is able, which is not far. "Whose lamb are YOU?"',
    outro: 'Count them again in the morning. All of them. And then give them back.',
  },
  gawk: {
    name: 'Gully Gawk',
    intro: 'The ice ticks. Down in the nearest crack a pair of green eyes opens, and shuts. They open again in a different crack. Somebody down there is licking his lips.',
    outro: 'You might simply have asked for a glass of milk. People are kinder than you think, on this night of all nights.',
  },
  meathook: {
    name: 'Meat-Hook',
    intro: 'A chain rattles on the smokehouse roof. A hook as long as an arm comes down out of the smoke, feels about, and finds the ground. Its owner comes down after it. "Mother said there\'d be a FAT one."',
    outro: 'This is from years of good suppers, each of them freely given. You would not know the difference by the taste.',
  },
};
const clampTo = (b, x, y, m = 30) => { const dx = x - b.arena.x, dy = (y - b.arena.y) * 1.25, d = hypot(dx, dy), R = b.arena.r - m; return d > R ? [b.arena.x + (dx / d) * R, b.arena.y + (dy / d) * R / 1.25] : [x, y]; };
const waves = (b, dt, p, c, sp, mul) => { for (const w of b.waves) { w.r += sp * dt; if (!w.hit && abs(hypot(p.x - w.x, (p.y - w.y) * 1.25) - w.r) < 9) w.hit = p.hurt(b.dmg * mul, w.x, w.y, c); } b.waves = b.waves.filter((w) => w.r < 260); };
const drawWaves = (b, ctx, cx, cy, col) => { for (const w of b.waves) ringDots(ctx, w.x - cx, w.y - cy, w.r, col, 84, 3, 0.8); };

/* ================================================================== Sheep-Cote Clod */
class Clod extends Boss {
  constructor(o) {
    super({ ...o, name: INFO.clod.name, r: 20 });
    this.hitRect = { w: 38, h: 96 }; this.cdn = { stride: 1.4, stomp: 1, sweep: 3, flock: 5, hop: 3, kick: 2 }; this.runs = 0; this.waves = []; this.light = { h: 40, r: 120, c: '200,215,240' };
    this.tint3 = '26,32,54'; this.blastCol = '232,240,250'; this.lift3Max = 0;
  }
  onPhase2() { this.cdn.flock = 1; }
  onPhase3() { this.cdn.hop = 1.2; this.cdn.flock = 5; }
  // the third phase begins with every sheep he ever took
  trans3Fx(c, dt, u) { if (random() < dt * (4 + u * 10)) sfx('step', 0.6); if (random() < dt * 40) c.parts.push({ x: this.x + (random() - 0.5) * 220, y: this.y + (random() - 0.5) * 60, vx: 120 + random() * 80, vy: -20, life: 0.8, max: 0.8, c: '#e8f0fa', size: 2, grav: 20 }); }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height, S = this.art.sheep;
    for (let k = 0; k < 26 * build; k++) { const lane = (k * 37) % 9, sp = 150 + (k % 5) * 34, dir = lane % 2 ? 1 : -1, px = ((t * sp + k * 97) % (W + 80)) - 40, py = 24 + (lane / 9) * (H - 40); ctx.globalAlpha = vis * (0.35 + 0.4 * build); ctx.drawImage((dir > 0 ? S.right : S.left)[floor(t * 9 + k) % 2], round(dir > 0 ? px : W - px), round(py - abs(sin(t * 9 + k)) * 5)); }
    ctx.globalAlpha = 1; for (let k = 0; k < 2; k++) { const q = (u * 4 + k / 2) % 1; ringDots(ctx, x, y, 24 + q * 130, `rgba(232,240,250,${(1 - q) * 0.7 * vis})`, 60, 2, 0.6); }
  }
  // lanes of ghostly sheep, with room between them
  flock(c) {
    const lanes = 6, open = floor(random() * lanes), left = random() < 0.5, R = this.arena.r, S = this.art.sheep, b = this; sfx('warn'); sfx('howl', 0.4);
    const look = (ctx, x, y, q) => ctx.drawImage((left ? S.right : S.left)[floor((q?.age || b.age) * 9) % 2], round(x - 15), round(y - 14 - abs(sin((q?.age || 0) * 9)) * 4));
    for (let i = 0; i < lanes; i++) { if (i === open || i === (open + 3) % lanes) continue; const ly = this.arena.y + (i / (lanes - 1) - 0.5) * 1.35 * R / 1.25; for (let k = 0; k < this.phase + 1; k++) this.shot(c, this.arena.x + (left ? -R - k * 44 : R + k * 44), ly, left ? 0 : PI, 150, 0.7, look, { hr: 12, delay: 1, ghostly: true, life: (2 * R + 100) / 130 + 1 }); }
  }
  topple(c, secs) { this.state = 'down'; this.st = secs; this.expose(c, secs); sfx('crash', 1.4); sfx('boom', 1); c.shake(9); c.burst(this.x, this.y - 6, ['#ffffff', '#d9d3c0', '#a0714a'], 40, 130); this.fell = this.dir; }
  update(dt, p, c) {
    const busy = this.common(dt, c, p); if (!p.dead) waves(this, dt, p, c, 150, 0.8); if (busy || p.dead) return;
    for (const k in this.cdn) this.cdn[k] -= dt;
    const d = this.distTo(p), P = this.phase;
    switch (this.state) {
      case 'stompTell': this.st -= dt; if (this.st <= 0) {
        const [x, y] = this.mark; sfx('boom', 1.1); c.shake(6); c.ring(x, y, 48, '#ffffff', '#a0714a'); if (hypot(p.x - x, (p.y - y) * 1.25) < 50) p.hurt(this.dmg * 1.1, x, y, c);
        this.ring(c, x, y - 8, [16, 20, 24][P - 1], 135, 0.45, LOOK.wool, { life: 2, off: random() }); if (P >= 2) c.later(0.28, () => { if (!this.dead) this.ring(c, x, y - 8, 16, 105, 0.45, LOOK.wool, { life: 2.2, off: random() }); }); this.state = 'planted'; this.st = 0.5; this.expose(c, 0.5); } return;
      case 'sweepTell': this.st -= dt; if (this.st <= 0) { // the leg goes all the way round: close in under him, or well away
        sfx('swing', 1.4); sfx('dash', 1); c.shake(4); const q = hypot(p.x - this.x, (p.y - this.y) * 1.25); if (q > 34 && q < 96) p.hurt(this.dmg * 1.2, this.x, this.y, c); this.spin = 0.35; this.fan(c, this.x, this.y - 30, this.angTo(p), 7 + P * 2, 2.2, 165, 0.45, LOOK.wool, { life: 2.4 }); this.state = 'planted'; this.st = 0.6; this.expose(c, 0.6); } return;
      case 'strideTell': this.st -= dt; if (this.st > 0.28) this.ang = atan2(p.y - this.y, p.x - this.x); this.dir = cos(this.ang) > 0 ? 'right' : 'left'; if (this.st <= 0) { this.state = 'stride'; this.st = 2.2; this.gone = 0; this.hitP = false; sfx('roar', 0.7); } return;
      case 'stride': {
        this.st -= dt; const v = 390, nx = this.x + cos(this.ang) * v * dt, ny = this.y + sin(this.ang) * v * dt; this.anim += dt * 16; this.stepT = (this.stepT || 0) - dt; if (this.stepT <= 0) { this.stepT = 0.12; sfx('land', 0.7); c.shake(2); for (const o of [-1, 1]) this.shot(c, this.x, this.y - 12, this.ang + o * (PI / 2 + 0.25), 105, 0.4, LOOK.wool, { life: 1.9 }); }
        if (!this.hitP && this.distTo(p) < 34) { this.hitP = p.hurt(this.dmg * 1.3, this.x, this.y, c); if (this.hitP) { p.vx += cos(this.ang) * 260; p.vy += sin(this.ang) * 260; } }
        const post = this.gone > 40 && POSTS.find(([dx, dy]) => hypot(nx - this.arena.x - dx, (ny - this.arena.y - dy) * 1.2) < 24);
        if (post) { this.runs = 0; this.topple(c, P === 3 ? 2.6 : 3); this.cdn.stride = 2.2; return; }
        if (!this.inArena(nx, ny, 22) || this.st <= 0) { sfx('land', 1); // (he cannot stop, so he turns, and comes again)
          if (--this.runs > 0) { this.state = 'strideTell'; this.st = this.stMax = 0.55; sfx('warn'); return; } this.state = 'planted'; this.st = 0.55; this.expose(c, 0.55); this.cdn.stride = P === 3 ? 1.8 : 2.4; return; }
        this.x = nx; this.y = ny; this.gone += v * dt; return;
      }
      case 'hopTell': this.st -= dt; if (this.st <= 0) { this.state = 'air'; this.st = this.airMax = 0.66; this.from = [this.x, this.y]; } return;
      case 'air': { this.st -= dt; const u = min(1, 1 - this.st / this.airMax); this.x = this.from[0] + (this.leapTo[0] - this.from[0]) * u; this.y = this.from[1] + (this.leapTo[1] - this.from[1]) * u; this.lift = sin(u * PI) * 86;
        if (this.st <= 0) { this.lift = 0; sfx('boom', 1.3); c.shake(8); c.ring(this.x, this.y, 46, '#ffffff', '#a0714a'); if (d < 48) p.hurt(this.dmg * 1.3, this.x, this.y, c); this.waves.push({ x: this.x, y: this.y, r: 14, hit: false }); this.ring(c, this.x, this.y - 8, 14, 120, 0.45, LOOK.wool, { life: 2, off: random() });
          if (--this.hops > 0) { this.state = 'hopTell'; this.st = 0.38; this.leapTo = clampTo(this, p.x, p.y); sfx('warn'); } else this.topple(c, 2.6); } return; }
      case 'down': case 'planted': this.st -= dt; if (this.st <= 0) { if (this.state === 'down') { sfx('roar', 0.6); c.burst(this.x, this.y, ['#ffffff'], 16, 70); } this.state = 'move'; } return;
      default: break;
    }
    if (this.spin > 0) this.spin -= dt;
    if (this.cdn.flock <= 0) { this.cdn.flock = [9, 7, 5.5][P - 1]; this.flock(c); }
    if (this.cdn.kick <= 0 && d > 90) { this.cdn.kick = [2.6, 2, 1.6][P - 1]; sfx('swing', 0.8); this.fan(c, this.x, this.y - 20, this.angTo(p), 3 + P * 2, 0.5 + P * 0.22, 185, 0.5, LOOK.rock, { life: 2.6, delay: 0.32 }); }
    if (P === 3 && this.cdn.hop <= 0) { this.cdn.hop = 7; this.hops = 5; this.state = 'hopTell'; this.st = 0.7; this.leapTo = clampTo(this, p.x, p.y); sfx('warn'); return; }
    if (this.cdn.stride <= 0 && d > 70) { this.runs = P + 1; this.state = 'strideTell'; this.st = this.stMax = P === 1 ? 0.85 : 0.72; sfx('warn'); sfx('charge', 0.6); return; }
    if (this.cdn.sweep <= 0 && d < 92) { this.state = 'sweepTell'; this.st = this.stMax = 0.8; this.cdn.sweep = P === 1 ? 3.8 : 3; sfx('warn'); return; }
    if (this.cdn.stomp <= 0 && d < 120) { this.state = 'stompTell'; this.st = this.stMax = 0.62; this.mark = [p.x + p.vx * 0.2, p.y + p.vy * 0.2]; this.cdn.stomp = P === 1 ? 2.2 : 1.7; sfx('warn', 0.8); return; }
    if (d > 44) this.toward(p.x, p.y, P === 3 ? 138 : P === 2 ? 124 : 112, dt, c); else this.moving = false;
  }
  draw(ctx, cx, cy, t) {
    const x = this.x - cx, y = this.y - cy, A = this.art.clod, u = this.stMax ? 1 - this.st / this.stMax : 0; let img = this.sprite(A, floor(this.anim) % 2), lift = -round(this.lift || 0), xo = 0;
    drawWaves(this, ctx, cx, cy, 'rgba(232,240,250,0.9)');
    if (this.state === 'stompTell') { const [mx, my] = this.mark; ellipseFill(ctx, mx - cx, my - cy, 50 * u, 40 * u, 'rgba(120,20,20,0.3)'); ringDots(ctx, mx - cx, my - cy, 50, 'rgba(255,80,40,0.8)', 40, 2, 0.8); img = this.sprite(A.lift, 0); xo = round(sin(t * 50)); }
    if (this.state === 'sweepTell') { ringDots(ctx, x, y, 96, `rgba(255,80,40,${0.4 + 0.5 * u})`, 64, 2, 0.8); ringDots(ctx, x, y, 34, 'rgba(255,224,102,0.8)', 26, 2, 0.8); for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU * u; ctx.fillStyle = 'rgba(255,80,40,0.35)'; ctx.fillRect(round(x + cos(a) * 65), round(y + sin(a) * 52), 5, 3); } img = this.sprite(A.sweep, 0); }
    if (this.spin > 0) { const a0 = this.spin * 20; for (let k = 0; k < 30; k++) { const a = a0 + k * 0.1; ctx.fillStyle = `rgba(255,255,255,${k / 34})`; ctx.fillRect(round(x + cos(a) * (58 + (k % 4) * 9)), round(y + sin(a) * (46 + (k % 4) * 7)), 4, 3); } img = this.sprite(A.sweep, 0); }
    if (this.state === 'strideTell') { for (const o of [-13, 13]) dashLine(ctx, x - sin(this.ang) * o, y + cos(this.ang) * o * 0.8, this.ang, 420, `rgba(255,70,50,${0.35 + 0.5 * u})`, 9, 3); img = this.sprite(A.lift, 0); xo = round(sin(t * 60) * 2); }
    if (this.state === 'hopTell' || this.state === 'air') { const tx = this.leapTo[0] - cx, ty = this.leapTo[1] - cy; ellipseFill(ctx, tx, ty, 30, 18, 'rgba(120,20,20,0.35)'); ringDots(ctx, tx, ty, 46, 'rgba(255,70,50,0.8)', 40, 2, 0.6); }
    shadow(ctx, x, y, this.state === 'down' ? 44 : 18); this.drawOpen(ctx, cx, cy, t);
    if (this.state === 'down') { img = this.sprite(A.down, 0); lift = this.st < 0.5 ? round(sin(t * 40) * 1.5) : 0; for (let k = 0; k < 4; k++) { const a = t * 5 + k * 1.57; ctx.fillStyle = '#ffe066'; ctx.fillRect(round(x + (this.dir === 'right' ? -34 : 34) + cos(a) * 11), round(y - 46 + sin(a) * 4), 3, 3); } }
    this.blit(ctx, img, cx, cy, lift, xo);
  }
}

/* ======================================================================== Gully Gawk */
class Gawk extends Boss {
  constructor(o) {
    super({ ...o, name: INFO.gawk.name, r: 18 });
    this.hitRect = { w: 36, h: 62 }; this.cdn = { dive: 1.6, pail: 1.2, hands: 6, froth: 4 }; this.dives = 0; this.light = { h: 30, r: 120, c: '170,220,255' }; this.tint3 = '8,20,38'; this.blastCol = '191,233,255'; this.lift3Max = 0; this.eyes = [];
  }
  holes() { return CRACKS.map(([dx, dy]) => [this.arena.x + dx, this.arena.y + dy]); }
  onPhase2() { this.up(); this.cdn.hands = 1.2; this.cdn.dive = 3; }
  onPhase3() { this.up(); this.cdn.dive = 1.4; this.cdn.froth = 3; }
  up() { this.untargetable = false; this.eyes = []; this.low = 0; }
  // the last phase: the ice cracks from one side of the screen to the other, and he looks out of all of it
  trans3Fx(c, dt, u) { this.tick3 = (this.tick3 || 0) - dt; if (this.tick3 <= 0) { this.tick3 = 0.32 - u * 0.16; sfx('shatter', 0.4 + u * 0.4); c.shake(2 + u * 3); } }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    for (let k = 0; k < 11; k++) { let a = (k / 11) * TAU + 0.3, px = x, py = y; const n = floor(build * 34); for (let i = 0; i < n; i++) { a += sin(i * 2.3 + k * 5) * 0.8; px += cos(a) * 9; py += sin(a) * 6; ctx.fillStyle = `rgba(8,16,34,${0.9 * vis})`; ctx.fillRect(round(px) - 3, round(py) - 2, 9, 4); ctx.fillStyle = `rgba(191,233,255,${0.8 * vis})`; ctx.fillRect(round(px) - 3, round(py) - 3, 8, 1); } }
    for (let k = 0; k < 16 * build; k++) { const ex = (k * 149 + 40) % W, ey = (k * 83 + 26) % H, o = sin(t * 3 + k * 1.9) > -0.3; if (!o) continue; ctx.fillStyle = `rgba(182,240,106,${vis})`; ctx.fillRect(ex, ey, 4, 3); ctx.fillRect(ex + 8, ey, 4, 3); ctx.fillStyle = `rgba(255,255,255,${vis})`; ctx.fillRect(ex + 1, ey, 1, 1); ctx.fillRect(ex + 9, ey, 1, 1); }
  }
  // pails of milk, thrown high; what spills is slippery and slow to walk in
  pails(c, p, n) {
    const spots = [[p.x, p.y]]; for (let k = 1; k < n; k++) { const a = random() * TAU, r = 30 + random() * 80; spots.push(clampTo(this, p.x + cos(a) * r, p.y + sin(a) * r * 0.7, 20)); }
    this.skyDrop(c, spots, { r: 17, t: 1.15, mul: 0.65, img: (ctx, x, y) => { ctx.fillStyle = '#3a4252'; ctx.fillRect(x - 5, y - 6, 10, 11); ctx.fillStyle = '#8c96a8'; ctx.fillRect(x - 4, y - 5, 8, 9); ctx.fillStyle = '#f7f5ec'; ctx.fillRect(x - 4, y - 6, 8, 2); }, color: '255,90,60', bits: ['#f7f5ec', '#8c96a8'], snd: 'land', after: (x, y) => c.groundFx.push({ x, y, r: 22, t: 5, max: 5, update(d2, pl, cc, g) { if (hypot(pl.x - g.x, (pl.y - g.y) * 1.4) < g.r) pl.slowT = max(pl.slowT || 0, 0.25); }, draw(ctx, cx, cy, t, g) { const a = min(1, g.t) * 0.8; ellipseFill(ctx, g.x - cx, g.y - cy, g.r, g.r / 1.6, `rgba(247,245,236,${a})`); ellipseFill(ctx, g.x - cx - 4, g.y - cy - 2, g.r * 0.4, 3, `rgba(255,255,255,${a})`); } }) });
    sfx('swing', 0.7);
  }
  // hands come up out of the cracks
  hands(c, but) {
    const dmg = round(this.dmg * 0.8), A = this.art; sfx('warn');
    for (const [x, y] of this.holes()) { if (but && hypot(but[0] - x, but[1] - y) < 5) continue; c.groundFx.push({ x, y, t: 1.7, max: 1.7, update(d2, pl, cc, g) { if (!g.done && g.t < 0.7) { g.done = true; sfx('shatter', 0.4); cc.burst(g.x, g.y - 6, ['#bfe9ff', '#ffffff'], 10, 80); if (hypot(pl.x - g.x, (pl.y - g.y) * 1.3) < 38) { pl.hurt(dmg, g.x, g.y, cc); pl.slowT = max(pl.slowT || 0, 0.8); } } }, draw(ctx, cx, cy, t, g) {
      const X = round(g.x - cx), Y = round(g.y - cy), u = min(1, (g.max - g.t) / 1); if (g.t > 0.7) { ringDots(ctx, X, Y, 38 * (0.5 + 0.5 * u), `rgba(255,80,40,${0.35 + 0.55 * u})`, 32, 2, 0.75); return; }
      const h = round(sin(min(1, (0.7 - g.t) / 0.7) * PI) * 34); for (const s of [-1, 1]) { ctx.fillStyle = '#120c14'; ctx.fillRect(X + s * 13 - 4, Y - h, 8, h + 2); ctx.fillStyle = '#9fb0ba'; ctx.fillRect(X + s * 13 - 3, Y - h + 1, 6, h); ctx.fillStyle = '#c6d4da'; for (const q of [-4, -1, 2]) ctx.fillRect(X + s * 13 + q, Y - h - 6, 2, 8); } } }); }
  }
  update(dt, p, c) {
    if (this.common(dt, c, p)) return; if (p.dead) { if (this.untargetable) this.up(); return; }
    for (const k in this.cdn) this.cdn[k] -= dt;
    const d = this.distTo(p), P = this.phase;
    switch (this.state) {
      case 'diveTell': this.toward(this.hole[0], this.hole[1], 210, dt, c); if (hypot(this.hole[0] - this.x, this.hole[1] - this.y) < 6 || (this.st -= dt) <= 0) { [this.x, this.y] = this.hole; this.state = 'under'; this.st = P === 3 ? 0.6 : 0.85; this.untargetable = true; sfx('dash', 1); sfx('freeze', 0.5); c.burst(this.x, this.y - 4, ['#bfe9ff', '#ffffff', '#4a5a72'], 26, 90); } return;
      case 'under': this.st -= dt; if (this.st <= 0) {
        // where next: not on top of the hero, and never the same crack twice running
        const l = this.holes().filter((h) => hypot(h[0] - p.x, h[1] - p.y) > 62 && hypot(h[0] - this.x, h[1] - this.y) > 5).sort(() => random() - 0.5), n = P === 1 ? 2 : P === 2 ? 3 : 4; this.eyes = l.slice(0, n).map((h, i) => ({ x: h[0], y: h[1], real: i === 0, a: 0 })); [this.x, this.y] = l[0]; this.state = 'peekTell'; this.st = this.stMax = P === 1 ? 0.9 : 0.78; sfx('warn'); } return;
      case 'peekTell': this.st -= dt; for (const e of this.eyes) if (this.st > 0.26) e.a = atan2(p.y - e.y, p.x - e.x); if (this.st <= 0) {
        this.untargetable = false; this.state = 'lunge'; this.st = this.stMax = 0.62; this.ang = this.eyes[0].a; this.dir = cos(this.ang) > 0 ? 'right' : 'left'; this.hitP = false; this.low = 1; sfx('roar', 0.8); c.burst(this.x, this.y - 6, ['#bfe9ff', '#ffffff'], 24, 120);
        // the others: in the second phase only eyes; in the third, shadows of him that lunge too
        this.ring(c, this.x, this.y - 10, 10 + P * 3, 130, 0.45, LOOK.icicle, { life: 2, off: random() }); for (const e of this.eyes.slice(1)) if (P >= 2) this.shade(c, e); else c.burst(e.x, e.y - 6, ['#bfe9ff', '#5b7aa8'], 14, 60); this.eyes = []; } return;
      case 'lunge': { this.st -= dt; const v = 480, nx = this.x + cos(this.ang) * v * dt, ny = this.y + sin(this.ang) * v * dt; if (this.inArena(nx, ny, 14)) { this.x = nx; this.y = ny; } else this.st = 0; if (!this.hitP && this.distTo(p) < 34) this.hitP = p.hurt(this.dmg * 1.25, this.x, this.y, c);
        if (random() < dt * 40) c.parts.push({ x: this.x, y: this.y - 10, vx: 0, vy: -10, life: 0.4, max: 0.4, c: '#f7f5ec', size: 2, grav: 40 });
        this.sprT = (this.sprT || 0) - dt; if (this.sprT <= 0) { this.sprT = 0.09; for (const o of [-1, 1]) this.shot(c, this.x, this.y - 12, this.ang + o * PI / 2, 95, 0.4, LOOK.froth, { life: 1.8 }); }
        if (this.st <= 0 && --this.dives > 0) { this.low = 0; this.hole = this.holes().sort((a, b) => hypot(a[0] - this.x, a[1] - this.y) - hypot(b[0] - this.x, b[1] - this.y))[0]; this.state = 'diveTell'; this.st = 0.7; sfx('dash', 0.8); return; } // (straight down the next one)
        if (this.st <= 0) { this.state = 'splat'; this.st = P === 3 ? 1.35 : 1.6; this.expose(c, this.st); sfx('land', 1.2); c.shake(4); c.burst(this.x, this.y, ['#ffffff'], 18, 80); this.cdn.dive = P === 3 ? 1.6 : 2.4; } return; }
      case 'splat': this.st -= dt; if (this.st <= 0) { this.state = 'move'; this.low = 0; } return;
      case 'frothTell': this.st -= dt; if (this.st <= 0) { this.state = 'froth'; this.st = 2.4; this.fA = random() * 6; this.fT = 0; } return;
      case 'froth': this.st -= dt; this.fA += dt * 1.5; this.fT -= dt; if (this.fT <= 0) { this.fT = 0.15; for (let k = 0; k < 5; k++) this.shot(c, this.x, this.y - 30, this.fA + (k / 5) * TAU, 105, 0.45, LOOK.froth, { life: 3 }); for (let k = 0; k < 3; k++) this.shot(c, this.x, this.y - 30, -this.fA * 0.7 + (k / 3) * TAU, 78, 0.45, LOOK.icicle, { life: 3.4 }); sfx('pop', 0.2); } if (this.st <= 0) { this.state = 'splat'; this.st = 1.5; this.expose(c, 1.5); } return;
      default: break;
    }
    if (this.cdn.pail <= 0) { this.cdn.pail = P === 3 ? 2.2 : P === 2 ? 2.8 : 3.4; this.pails(c, p, P === 3 ? 10 : P === 2 ? 8 : 5); if (this.state === 'move') this.fan(c, this.x, this.y - 30, this.angTo(p), 5 + P * 2, 1.1, 160, 0.45, LOOK.froth, { life: 2.6 }); }
    if (this.cdn.hands <= 0) { this.cdn.hands = P === 3 ? 5 : P === 2 ? 6 : 8; this.hands(c); }
    if (P === 3 && this.cdn.froth <= 0) { this.cdn.froth = 8; this.state = 'frothTell'; this.st = 0.6; sfx('warn'); return; }
    if (this.cdn.dive <= 0 && this.state === 'move') { this.hole = this.holes().sort((a, b) => hypot(a[0] - this.x, a[1] - this.y) - hypot(b[0] - this.x, b[1] - this.y))[0]; this.dives = P; this.state = 'diveTell'; this.st = 1.4; sfx('charge', 0.5); return; }
    if (this.melee(dt, p, c, 36, 0.42, 0.45, 1.0, 42)) return;
    this.toward(p.x, p.y, P === 3 ? 132 : P === 2 ? 120 : 108, dt, c);
  }
  // a shape of him made of cold air: it hurts like him, once, and is gone
  shade(c, e) {
    const b = this, dmg = round(this.dmg * 0.9), im = cos(e.a) > 0 ? this.art.gawk.lunge.right[0] : this.art.gawk.lunge.left[0];
    c.groundFx.push({ x: e.x, y: e.y, t: 0.62, max: 0.62, update(d2, pl, cc, g) { const q = d2 * b.rage.pace, nx = g.x + cos(e.a) * 430 * q, ny = g.y + sin(e.a) * 430 * q; if (b.inArena(nx, ny, 10)) { g.x = nx; g.y = ny; } if (!g.hit && hypot(pl.x - g.x, pl.y - g.y) < 30) g.hit = pl.hurt(dmg, g.x, g.y, cc); }, draw(ctx, cx, cy, t, g) { ctx.globalAlpha = min(1, g.t * 3) * 0.6; ctx.drawImage(im, round(g.x - cx - im.width / 2), round(g.y - cy - im.height)); ctx.globalAlpha = 1; } });
  }
  draw(ctx, cx, cy, t) {
    const x = this.x - cx, y = this.y - cy, A = this.art.gawk;
    if (this.state === 'under') return;
    if (this.state === 'peekTell') {
      const u = 1 - this.st / this.stMax; for (const e of this.eyes) {
        const X = round(e.x - cx), Y = round(e.y - cy); dashLine(ctx, X, Y - 6, e.a, 250, `rgba(255,70,50,${0.3 + 0.55 * u})`, 9, 3);
        const im = (cos(e.a) > 0 ? A.peek.right : A.peek.left)[0], h = round(im.height * min(1, u * 1.7) * 0.42); ctx.globalAlpha = e.real ? 1 : 0.55; ctx.drawImage(im, 0, im.height - 38, im.width, h, X - im.width / 2, Y - h + 3, im.width, h); ctx.globalAlpha = 1;
        // (only the one who is really there breathes)
        if (e.real) for (let k = 0; k < 4; k++) { const f = (t * 0.9 + k / 4) % 1; ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - f)})`; ctx.fillRect(X + (cos(e.a) > 0 ? 14 + f * 14 : -16 - f * 14), Y - 12 - round(f * 9), 3, 2); }
      } return;
    }
    const low = this.low || this.state === 'lunge' || this.state === 'splat'; shadow(ctx, x, y, low ? 34 : 18); this.drawOpen(ctx, cx, cy, t); this.meleeTell(ctx, cx, cy, 40);
    const img = low && this.state !== 'froth' ? this.sprite(A.lunge, 0) : this.state === 'frothTell' || this.state === 'froth' ? this.sprite(A.laugh, 0) : this.sprite(A, floor(this.anim) % 2);
    this.blit(ctx, img, cx, cy, this.state === 'splat' && low ? 4 : 0, this.state === 'frothTell' || this.state === 'windup' ? round(sin(t * 55) * 1.5) : 0);
  }
  onDeath(c) { this.up(); super.onDeath(c); }
}

/* ========================================================================= Meat-Hook */
class MeatHook extends Boss {
  constructor(o) {
    super({ ...o, name: INFO.meathook.name, r: 24 });
    this.hitRect = { w: 54, h: 82 }; this.cdn = { hook: 1.2, ham: 3, whirl: 5, chains: 3, spit: 2 }; this.hooks = []; this.light = { h: 40, r: 125, c: '255,190,140' }; this.tint3 = '34,10,6'; this.blastCol = '255,150,80'; this.lift3Max = 0;
  }
  onPhase2() { this.hooks = []; this.cdn.whirl = 1; }
  onPhase3() { this.hooks = []; this.cdn.chains = 1; }
  // the smokehouse empties: chains come down out of the dark, all of them with something on the end
  trans3Fx(c, dt, u) { if (random() < dt * (5 + u * 14)) sfx('chain', 0.5); if (random() < dt * 34) c.parts.push({ x: this.x + (random() - 0.5) * 200, y: this.y - random() * 20, vx: 0, vy: -50 - random() * 40, life: 1.1, max: 1.1, c: random() < 0.5 ? '#ff8a3c' : '#5a4e54', size: 2, grav: -10 }); }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height, im = this.art.hook; ctx.globalAlpha = vis;
    for (let k = 0; k * 34 < W; k++) { const X = 14 + k * 34 + round(sin(t * 1.6 + k) * 4), L = round(build * (50 + ((k * 61) % 120))); for (let j = 0; j < L; j += 5) { ctx.fillStyle = (j / 5) % 2 ? '#69748a' : '#b4becc'; ctx.fillRect(X - ((j / 5) % 2 ? 1 : 2), j, (j / 5) % 2 ? 2 : 4, 4); } ctx.save(); ctx.translate(X, L); ctx.rotate(PI / 2); ctx.drawImage(im, -2, -11); ctx.restore(); if (k % 3 === 0) LOOK.ham(ctx, X + 2, L + 26); }
    ctx.globalAlpha = 1; for (let k = 0; k < 2; k++) { const q = (u * 4 + k / 2) % 1; ringDots(ctx, x, y, 24 + q * 120, `rgba(255,150,80,${(1 - q) * 0.7 * vis})`, 56, 2, 0.6); }
  }
  cast(c, a) { this.hooks.push({ x: this.x + cos(a) * 34, y: this.y - 34 + sin(a) * 20, a, go: 0, len: min(320, this.arena.r * 1.2), v: 560 }); sfx('chain', 1); sfx('swing', 1); }
  reach(h) { return [this.x + cos(h.a) * h.go, this.y + sin(h.a) * h.go]; }
  hams(c, p, n) { const l = [[p.x, p.y]]; for (let k = 1; k < n; k++) l.push(this.arenaPoint(26)); this.skyDrop(c, l, { r: 17, t: 1.2, mul: 0.7, img: (ctx, x, y) => { ctx.fillStyle = '#69748a'; for (let j = 0; j < 40; j += 4) ctx.fillRect(x, y - 8 - j, 1, 3); LOOK.ham(ctx, x, y); }, bits: ['#a84a3a', '#efe6d2'], snd: 'land' }); }
  // chains pulled tight from one side of the yard to the other
  chains(c, up) {
    const R = this.arena.r, A = this.arena, n = up ? 6 : 5, off = random() * 0.8, dmg = round(this.dmg * 0.95), b = this; sfx('warn'); sfx('chain', 0.8);
    for (let i = 0; i < n; i++) { const q = ((i + off) / n - 0.5) * 1.8 * R, half = Math.sqrt(max(0, R * R - q * q)); if (half < 30) continue; const at = up ? { x: A.x + q, y: A.y } : { x: A.x, y: A.y + q / 1.25 };
      c.groundFx.push({ ...at, t: 1.35, max: 1.35, update(d2, pl, cc, g) { if (g.t > 0.4 || b.dead) return; if (!g.on) { g.on = true; if (i === 0) { sfx('chain', 1.2); sfx('zing', 1); cc.shake(4); } } if (g.hit) return; const o = up ? abs(pl.x - g.x) : abs(pl.y - 4 - g.y), al = up ? abs(pl.y - g.y) * 1.25 : abs(pl.x - g.x); if (o < 9 && al < half) g.hit = pl.hurt(dmg, g.x, g.y, cc); },
        draw(ctx, cx, cy, t, g) { const X = g.x - cx, Y = g.y - cy, u = 1 - (g.t - 0.4) / 0.95, h2 = up ? half / 1.25 : half; if (g.t > 0.4) { ctx.fillStyle = `rgba(255,70,50,${0.25 + 0.55 * u})`; for (let s = -h2; s < h2; s += 9) ctx.fillRect(round(up ? X - 1 : X + s), round(up ? Y + s : Y - 1), up ? 3 : 5, up ? 5 : 3); return; } const w = round(sin(g.t * 90) * 1.5); for (let s = -h2, k = 0; s < h2; s += 5, k++) { ctx.fillStyle = '#1a1420'; ctx.fillRect(round(up ? X - 3 + w : X + s), round(up ? Y + s : Y - 3 + w), up ? 6 : 6, up ? 6 : 6); ctx.fillStyle = k % 2 ? '#69748a' : '#e3eaf4'; ctx.fillRect(round(up ? X - (k % 2 ? 1 : 2) + w : X + s), round(up ? Y + s : Y - (k % 2 ? 1 : 2) + w), up ? (k % 2 ? 2 : 4) : 4, up ? 4 : k % 2 ? 2 : 4); } } }); }
  }
  update(dt, p, c) {
    if (this.common(dt, c, p)) { this.hooks = []; return; } if (p.dead) { this.hooks = []; return; }
    for (const k in this.cdn) this.cdn[k] -= dt;
    const d = this.distTo(p), P = this.phase;
    switch (this.state) {
      case 'hookTell': this.st -= dt; if (this.st > 0.24) this.ang = atan2(p.y - this.y, p.x - this.x); this.dir = cos(this.ang) > 0 ? 'right' : 'left'; if (this.st <= 0) { this.state = 'hookOut'; this.st = 1; for (const o of this.aims()) this.cast(c, this.ang + o); } return;
      case 'hookOut': {
        let far = true; for (const h of this.hooks) { if (h.stop) continue; h.go += h.v * dt; const [x, y] = this.reach(h); if (hypot(p.x - x, (p.y - y) * 1.1) < 19 && p.hurt(this.dmg * 0.55, x, y, c)) { this.state = 'reel'; this.st = 0.55; this.hooks = [h]; h.stop = true; sfx('chain', 1.3); c.shake(5); return; } if (h.go >= h.len || !this.inArena(x, y, 6)) h.stop = true; else far = false; }
        if (far) { // it bites into the ground, and he has to pull it out
          this.state = 'stuck'; this.st = P === 3 ? 1.15 : 1.4; this.expose(c, this.st); sfx('crash', 0.7); c.shake(4); for (const h of this.hooks) { const [x, y] = this.reach(h); c.burst(x, y, ['#ffffff', '#c9d6e6'], 14, 80); this.ring(c, x, y - 6, P === 1 ? 10 : 8, 125, 0.45, LOOK.spit, { life: 2, off: random() }); } this.cdn.hook = P === 1 ? 2 : 1.6; } return; }
      case 'reel': { // in you come. (He takes his time over the swing: there is time to roll)
        this.st -= dt; const h = this.hooks[0], a = atan2(p.y - this.y, p.x - this.x); if (d > 44) { const v = 420 * dt, nx = p.x - cos(a) * v, ny = p.y - sin(a) * v; if (!c.world.hitBox(nx, ny, 5, 4, p.x, p.y)) { p.x = nx; p.y = ny; } p.slowT = max(p.slowT || 0, 0.1); if (h) { h.go = this.distTo(p); h.a = a; } } if (this.st <= 0 || d <= 44) { this.hooks = []; this.state = 'chopTell'; this.st = this.stMax = 0.72; this.mark = [this.x + cos(a) * 34, this.y + sin(a) * 26]; sfx('warn'); this.cdn.hook = P === 1 ? 2.4 : 2; } return; }
      case 'chopTell': this.st -= dt; if (this.st <= 0) { const [x, y] = this.mark; sfx('boom', 1.2); c.shake(7); c.ring(x, y, 50, '#ffffff', '#ff8a2a'); if (hypot(p.x - x, (p.y - y) * 1.2) < 52) p.hurt(this.dmg * 1.35, x, y, c); this.fan(c, x, y - 8, atan2(p.y - y, p.x - x), 5 + P * 2, 1.8, 170, 0.45, LOOK.spit, { life: 1.9 }); this.state = 'stuck'; this.st = 0.75; this.expose(c, 0.75); } return;
      case 'whirlTell': this.st -= dt; if (this.st <= 0) { this.state = 'whirl'; this.st = P === 3 ? 3.2 : 2.7; this.wA = atan2(p.y - this.y, p.x - this.x) + PI; this.wHit = 0; sfx('chain', 1.2); } return;
      case 'whirl': { // the hook goes round him at the end of its chain: get inside it, or stay out of reach
        this.st -= dt; this.wA += dt * 4.8; this.wHit -= dt; this.wS = (this.wS || 0) - dt; if (this.wS <= 0) { this.wS = P === 3 ? 0.42 : 0.55; this.ring(c, this.x, this.y - 34, 8, 125, 0.45, LOOK.spit, { life: 3, off: this.wA }); } this.sn = (this.sn || 0) - dt; if (this.sn <= 0) { this.sn = 0.34; sfx('swing', 0.9); } this.toward(p.x, p.y, 74, dt, c);
        const q = hypot(p.x - this.x, (p.y - this.y) * 1.25), pa = atan2((p.y - this.y) * 1.25, p.x - this.x), n = P === 3 ? 3 : P === 2 ? 2 : 1; for (let k = 0; k < n && this.wHit <= 0; k++) { const o = this.wA + (k / n) * TAU, da = atan2(sin(pa - o), cos(pa - o)); if (q > 50 && q < 124 && abs(da) * q < 17 && p.hurt(this.dmg * 0.95, this.x, this.y, c)) this.wHit = 0.6; }
        if (this.st <= 0) { this.state = 'stuck'; this.st = 1.6; this.expose(c, 1.6); this.dizzy = true; } return; }
      case 'stuck': this.st -= dt; if (this.st <= 0) { this.hooks = []; this.dizzy = false; this.state = 'move'; } return;
      default: break;
    }
    if (this.cdn.ham <= 0) { this.cdn.ham = P === 3 ? 3 : 3.8; this.hams(c, p, P === 3 ? 14 : P === 2 ? 10 : 7); }
    if (this.cdn.spit <= 0) { this.cdn.spit = [2.3, 1.9, 1.5][P - 1]; sfx('swing', 0.7); this.fan(c, this.x, this.y - 40, this.angTo(p), 3 + P * 2, 0.9, 205, 0.5, LOOK.spit, { life: 2.4, delay: 0.3 }); }
    if (P >= 2 && this.cdn.chains <= 0) { this.cdn.chains = P === 3 ? 5.5 : 7; const up = random() < 0.5; this.chains(c, up); if (P === 3) c.later(1.1, () => { if (!this.dead) this.chains(c, !up); }); }
    if (this.cdn.whirl <= 0 && d < 190) { this.cdn.whirl = P === 3 ? 6 : 7.5; this.state = 'whirlTell'; this.st = this.stMax = 0.8; sfx('warn'); sfx('chain', 0.6); return; }
    if (this.cdn.hook <= 0 && d > 64) { this.state = 'hookTell'; this.st = this.stMax = P === 1 ? 0.72 : 0.62; this.ang = atan2(p.y - this.y, p.x - this.x); sfx('warn'); return; }
    if (d < 46) { this.state = 'chopTell'; this.st = this.stMax = 0.55; const a = atan2(p.y - this.y, p.x - this.x); this.dir = cos(a) > 0 ? 'right' : 'left'; this.mark = [this.x + cos(a) * 34, this.y + sin(a) * 26]; sfx('warn', 0.8); return; }
    this.toward(p.x, p.y, P === 3 ? 128 : P === 2 ? 116 : 104, dt, c);
  }
  aims() { return this.phase === 3 ? [-0.5, -0.17, 0.17, 0.5] : this.phase === 2 ? [-0.3, 0, 0.3] : [0]; }
  chain(ctx, x0, y0, x1, y1) { const L = hypot(x1 - x0, y1 - y0), n = floor(L / 5); for (let k = 0; k < n; k++) { const u = k / n, X = round(x0 + (x1 - x0) * u), Y = round(y0 + (y1 - y0) * u); ctx.fillStyle = '#1a1420'; ctx.fillRect(X - 2, Y - 2, 5, 5); ctx.fillStyle = k % 2 ? '#69748a' : '#c9d2de'; ctx.fillRect(X - 1, Y - 1, 3, 3); } }
  hookAt(ctx, x, y, a) { ctx.save(); ctx.translate(round(x), round(y)); ctx.rotate(round(a / (PI / 8)) * (PI / 8)); ctx.drawImage(this.art.hook, -4, -11); ctx.restore(); }
  draw(ctx, cx, cy, t) {
    const x = this.x - cx, y = this.y - cy, A = this.art.meathook, u = this.stMax ? 1 - this.st / this.stMax : 0, s = this.dir === 'right' ? 1 : -1; let img = this.sprite(A, floor(this.anim) % 2), xo = 0;
    if (this.state === 'hookTell') { for (const o of this.aims()) dashLine(ctx, x, y, this.ang + o, 300, `rgba(255,70,50,${0.35 + 0.55 * u})`, 9, 3); img = this.sprite(A.pull, 0); xo = round(sin(t * 50)); }
    if (this.state === 'chopTell') { const [mx, my] = this.mark; ellipseFill(ctx, mx - cx, my - cy, 50 * u, 41 * u, 'rgba(120,20,20,0.3)'); ringDots(ctx, mx - cx, my - cy, 50, 'rgba(255,80,40,0.85)', 40, 2, 0.83); img = this.sprite(A.chop, 0); xo = round(sin(t * 55)); }
    if (this.state === 'whirlTell') { ringDots(ctx, x, y, 122, `rgba(255,80,40,${0.4 + 0.5 * u})`, 76, 2, 0.8); ringDots(ctx, x, y, 50, 'rgba(255,224,102,0.8)', 32, 2, 0.8); img = this.sprite(A.throw, 0); }
    if (this.state === 'hookOut' || this.state === 'reel') img = this.sprite(A.throw, 0); if (this.state === 'stuck' && !this.dizzy) { img = this.sprite(A.pull, 0); xo = round(sin(t * 34) * 2); }
    const ring = this.state === 'whirl' ? Array.from({ length: this.phase }, (_, k) => (k / this.phase) * TAU) : [], one = (k) => { const a = this.wA + k, hx = x + cos(a) * 108, hy = y - 8 + sin(a) * 86; this.chain(ctx, x + cos(a) * 22, y - 34 + sin(a) * 12, hx, hy); this.hookAt(ctx, hx, hy, a + 0.7); };
    if (this.state === 'whirl') { ringDots(ctx, x, y, 122, 'rgba(255,80,40,0.35)', 60, 2, 0.8); img = this.sprite(A.throw, 0); this.dir = floor(this.wA / PI) % 2 ? 'left' : 'right'; for (const k of ring) if (sin(this.wA + k) <= 0) one(k); }
    shadow(ctx, x, y, 28); this.drawOpen(ctx, cx, cy, t); this.blit(ctx, img, cx, cy, 0, xo);
    for (const k of ring) if (sin(this.wA + k) > 0) one(k);
    for (const h of this.hooks) { const [hx, hy] = this.reach(h); this.chain(ctx, x + s * 38, y - 48, hx - cx, hy - cy - 4); this.hookAt(ctx, hx - cx, hy - cy - 4, h.a); }
    if (this.dizzy) for (let k = 0; k < 4; k++) { const a = t * 5 + k * 1.57; ctx.fillStyle = '#ffe066'; ctx.fillRect(round(x + cos(a) * 15), round(y - 100 + sin(a) * 4), 3, 3); }
  }
}

// (as tough as each other: they can be met in any order. The story has already been through Krampus once by now)
const SONGS = ['brothers', 'brothers2', 'brothers3'];
// (rage: their own clock. Quicker than anything in Part One, Krampus included)
const RAGE = { pace: 1.55, tell: 1.32, shot: 1.32, every: 10, count: 4, cap: 8, elite: 0.35 };
enlist('clod', Clod, { rage: RAGE, hp: 60000, dmg: 240, xp: 2600, color: '232,240,250', songs: SONGS }, INFO.clod, ['stompTell', 'sweepTell', 'strideTell', 'hopTell']);
enlist('gawk', Gawk, { rage: RAGE, hp: 51000, dmg: 236, xp: 2600, color: '191,233,255', songs: SONGS }, INFO.gawk, ['peekTell', 'frothTell', 'diveTell']);
enlist('meathook', MeatHook, { rage: RAGE, hp: 68000, dmg: 244, xp: 2600, color: '255,150,80', songs: SONGS }, INFO.meathook, ['hookTell', 'chopTell', 'whirlTell']);
