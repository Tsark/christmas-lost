// The six guardians. Each one is Krampus' grief-twisted idea of what a child wants.
// Design rules for every fight:
//  - every attack has a visible tell and a warning sound before it lands
//  - two phases: at half health the boss roars, the music speeds up and the arena changes
//  - heavy attacks leave the boss open for a moment (it takes extra damage, shown with gold sparkles)
//  - hitboxes match the sprites; nothing covers the whole arena, so every hit is avoidable
import { sfx } from './audio.js';
import { LOOK, echo } from './shots.js';
import { familyType } from './mobs.js';
import { makeElite, AFFIXES } from './combat.js';
import { bossRage, TELL_PACE } from './difficulty.js';

export const BOSS_INFO = {
  phone: {
    name: 'The Smart Phone',
    intro: 'A giant smart phone lurches upright, buzzing with a thousand notifications. Its screen turns toward Santa.',
    outro: 'There. Now I can hear the snow again.',
    scrap: ['Dear Santa, can you bring a sled big enough for two? Mom says she\'s too big for mine.', 'Lily, age 7'],
    reply: 'A sled for two. Simple enough. ...She never says what color.',
    reward: '{N} feels light on {his} feet: 10% faster.',
  },
  mirror: {
    name: 'The Mirror',
    intro: 'A towering mirror steps out of the snow on clawed golden feet. Santa sees himself in the glass... and the reflection grins.',
    outro: 'Odd. I could have sworn there was someone standing behind me.',
    scrap: ['Dear Santa, Grandpa lost the book with the bear story in it. Can you find it so he can do the voices again?', 'Sam, age 6'],
    reply: 'I could send him a newer book, with better pictures. ...No. He was very particular about the voices.',
    reward: '{N} stands a little steadier: +3 armor.',
  },
  laptop: {
    name: 'The Laptop',
    intro: 'A laptop the size of a sleigh flips open with a chime. Error windows flicker into the air around it.',
    outro: 'So many windows, and not a breath of air from any of them.',
    scrap: ['Dear Santa, the biggest box of crayons please. Dad says he can draw a dragon. I don\'t believe him.', 'Theo, age 8'],
    reply: 'The biggest box of crayons. That one I can manage. I had better put in extra green.',
    reward: "{N}'s mind clears: abilities recharge 10% faster.",
  },
  sportscar: {
    name: 'The Sportscar',
    intro: 'Headlights blaze in the dark. A gleaming red sports car revs its engine and turns toward Santa.',
    outro: 'All that hurry, and the tracks only go round in circles.',
    scrap: ['Dear Santa, please make the snow go easy on the roads. My big brother is driving home for Christmas.', 'Ava, age 9'],
    reply: 'That isn\'t a present at all. Where would I put it in the sleigh?',
    reward: '{N} catches a second wind: dash and roll recharge 25% faster.',
  },
  chocolate: {
    name: 'The Chocolate',
    intro: 'A colossal, half-unwrapped chocolate bar oozes toward Santa, leaving sticky puddles in its wake.',
    outro: "Hm. I was hungry when I got here, and I'm hungry still.",
    scrap: ['Dear Santa, can you find Nana\'s cookie recipe? Mom and me want to make them the way she did.', 'Mia, age 7'],
    reply: 'A recipe. No box, no ribbon... How does anyone wrap a recipe?',
    reward: "The warmth of Nana's kitchen fills {N}: +30 max health.",
  },
  money: {
    name: 'The Money',
    intro: 'A bulging sack of gold floats up out of the snow, coins spilling everywhere. It is already hiring help.',
    outro: 'I\'ve carried a great many sacks. Never one so heavy with so little in it.',
    scrap: ['Dear Santa, can you make tomorrow a snow day? Mom doesn\'t have to go to work on snow days.', 'Leo, age 8'],
    reply: 'Not one toy on the whole page. The rest of it must have torn away.',
    reward: '{N}\'s own sack feels lighter to carry: +15% damage.',
  },
  // the secret bosses (no keys: they are not Krampus' doing)
  yeti: {
    name: 'The Yeti',
    intro: 'Something huge shifts in the hollow. A great white beast rises from a nest of lost mittens, hugs one to its chest... and roars.',
    outro: 'All those mittens, and no one to give them back to. Come down to the clearing sometime, old friend. There is always room by the fire.',
    outro2: 'Some of these have been waiting a long while. You kept them dry. That was kind.',
  },
  snowman: {
    name: 'The Evil Snowman',
    intro: 'The biggest snowman in the garden turns its head with a sound like cracking ice. Its coal eyes begin to glow.',
    outro: "They meant to come back for you. Children always mean to. Next winter, I'll see that they do.",
    outro2: 'Look here, at the thumbprints. Big ones on this side. Small ones on that.',
  },
};

const BASE = {
  // (doubled health and damage, 2026-12-21; damage +25% again with the bullet patterns)
  phone: { hp: 2640, dmg: 35, color: '127,233,255' }, mirror: { hp: 2860, dmg: 40, color: '255,255,255' }, laptop: { hp: 2860, dmg: 40, color: '255,90,90' },
  sportscar: { hp: 3080, dmg: 45, color: '255,138,42' }, chocolate: { hp: 3160, dmg: 40, color: '201,122,58' }, money: { hp: 3340, dmg: 38, color: '240,201,78' },
  // the secret bosses: as tough as a late guardian from the start
  yeti: { hp: 5600, dmg: 44, color: '220,235,255', secret: true }, snowman: { hp: 5200, dmg: 40, color: '200,230,255', secret: true },
};

/* ----------------------------------------------------------------- drawing helpers */
function ellipseFill(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  const n = Math.max(1, Math.round(ry));
  for (let k = -n; k <= n; k++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (k / (ry + 0.5)) ** 2)));
    ctx.fillRect(Math.round(x - w), Math.round(y + k), w * 2, 1);
  }
}
const shadow = (ctx, x, y, rx) => ellipseFill(ctx, x, y, rx, 3, 'rgba(20,30,70,0.32)');
// Where it is too dark to see the ground (world.torch), every warning is drawn a second time, above the dark (combat.drawDark)
const again = (fn, a) => { if (echo.on && echo.list.length < 400) echo.list.push([fn, a]); };
function mark(ctx, x, y, w, h, color) { again(mark, [ctx, x, y, w, h, color]); ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function ringDots(ctx, x, y, r, color, n = 40, sz = 2, squash = 0.6) {
  again(ringDots, [ctx, x, y, r, color, n, sz, squash]);
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * squash), sz, sz); }
}
function dashLine(ctx, x, y, ang, len, color, gap = 6, sz = 2) {
  again(dashLine, [ctx, x, y, ang, len, color, gap, sz]);
  ctx.fillStyle = color;
  for (let i = 10; i < len; i += gap) ctx.fillRect(Math.round(x + Math.cos(ang) * i), Math.round(y + Math.sin(ang) * i), sz, sz);
}

const coinLook = (art) => (ctx, x, y) => ctx.drawImage(art.coin, x - 4, y - 4);
const bubbleLook = (art) => (ctx, x, y) => ctx.drawImage(art.bubble, x - 7, y - 6);

/* --------------------------------------------------------------------- base units */
// the states in which a boss is warning of what comes next
const TELLS = new Set(['windup', 'buzz', 'spiralTell', 'slamUp', 'tele', 'aim', 'flare', 'crouch', 'fountTell', 'inflate', 'jackTell', 'vacuum',
  'poundUp', 'roarUp', 'coalAim', 'swipe1', 'swipe2', 'swipe3', 'tail', 'gather', 'howl']);

class Unit {
  constructor(o) {
    Object.assign(this, {
      custom: true, dir: 'left', flash: 0, slowT: 0, stunT: 0, kx: 0, ky: 0, anim: 0, age: 0, state: 'move', st: 0, t: 0, vulnerable: 0,
    }, o);
    this.maxHp = this.hp;
  }
  distTo(p) { return Math.hypot(p.x - this.x, p.y - this.y); }
  angTo(p, oy = 14) { return Math.atan2(p.y - oy - this.originY(), p.x - this.x); }
  originY() { return this.y - (this.hitRect ? this.hitRect.h * 0.55 + (this.hitRect.lift || 0) : 10); }
  move(vx, vy, dt, c) {
    const ox = this.x, oy = this.y, sp = this.slowT > 0 ? 0.5 : 1;
    c.moveE(this, vx * sp, vy * sp, dt);
    this.moving = Math.hypot(this.x - ox, this.y - oy) > 0.2;
    if (Math.abs(vx) > 3) this.dir = vx > 0 ? 'right' : 'left';
    if (this.moving) this.anim += dt * 6;
    return this.moving;
  }
  toward(tx, ty, spd, dt, c) {
    const dx = tx - this.x, dy = ty - this.y, L = Math.hypot(dx, dy);
    if (L < 3) { this.moving = false; return; }
    this.move((dx / L) * spd, (dy / L) * spd, dt, c);
  }
  sprite(set, i) {
    const f = this.flash > 0 || (this.transT > 0 && Math.floor(this.age * 12) % 2 === 0), r = this.dir === 'right';
    const arr = f ? (r ? set.flashR : set.flashL) : r ? set.right : set.left;
    return arr[i % arr.length];
  }
  blit(ctx, img, cx, cy, yoff = 0, xoff = 0) {
    const lift = this.lift3 || 0, shake = this.trans3 > 0 ? Math.round(Math.sin(this.age * 70) * 2) : 0;
    const sc = this.scale3 || 1, w = Math.round(img.width * sc), h = Math.round(img.height * sc);
    ctx.drawImage(img, Math.round(this.x - cx - w / 2 + xoff + shake), Math.round(this.y - cy - h + 1 + yoff - lift), w, h);
  }
  hpBar(ctx, cx, cy, top) {
    if (this.hp >= this.maxHp || this.boss) return;
    const w = 18, sx = Math.round(this.x - cx), sy = Math.round(top - cy);
    ctx.fillStyle = '#120c14'; ctx.fillRect(sx - w / 2 - 1, sy - 1, w + 2, 4);
    ctx.fillStyle = '#ff8a2a'; ctx.fillRect(sx - w / 2, sy, Math.max(1, Math.round((w * this.hp) / this.maxHp)), 2);
  }
}

class Boss extends Unit {
  constructor(o) {
    super(o);
    this.rage = o.rage || bossRage(0); this.party = o.party || {};
    this.boss = true; this.steady = !!o.steady; this.songs = o.songs || ['boss', 'boss2', 'boss3']; this.phase = 1; this.cuts = [0.66, 0.33]; this.transT = 0; this.props = [];
    this.T = { name: o.name, r: o.r || 16, big: true, xp: o.xp };
    this.xpValue = o.xp;
  }
  inArena(x, y, m = 0) { return Math.hypot(x - this.arena.x, (y - this.arena.y) * 1.25) < this.arena.r - m; }
  arenaAt(ang, frac) { return [this.arena.x + Math.cos(ang) * this.arena.r * frac, this.arena.y + (Math.sin(ang) * this.arena.r * frac) / 1.25]; }
  arenaPoint(m = 40) {
    for (let k = 0; k < 30; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * (this.arena.r - m);
      const x = this.arena.x + Math.cos(a) * d, y = this.arena.y + (Math.sin(a) * d) / 1.25;
      if (this.inArena(x, y, m)) return [x, y];
    }
    return [this.arena.x, this.arena.y];
  }
  minions(c) { return c.enemies.filter((e) => e.summoner === this && !e.dead); }
  /* Corruption drives every boss (bossRage in difficulty.js). It runs on a quicker clock, except that its
     warnings only quicken a little, and while it is open to attack, or transforming, time runs as normal. */
  pace() {
    if (this.vulnerable > 0 || this.transT > 0) return 1;
    return TELLS.has(this.state) || this.mode === 'charge' ? Math.min(this.rage.tell || TELL_PACE, this.rage.pace) : this.rage.pace;
  }
  frame(dt, p, c) {
    this.rally(dt, p, c);
    this.update(dt * this.pace(), p, c);
  }
  // It calls creatures from its own road: marks glow on the snow, and a moment later they climb out.
  rally(dt, p, c) {
    if (p.dead || this.transT > 0 || this.bound || this.downed || this.state === 'read') return;
    const R = this.rage;
    this.rallyT = (this.rallyT ?? 5) - dt;
    if (this.rallyT > 0) return;
    this.rallyT = R.every;
    const here = this.minions(c).filter((e) => e.T.name !== 'Pop-up' && e.T.name !== 'Charger' && !e.untargetable).length;
    const n = Math.min(this.callCount(), R.cap - here);
    if (n <= 0) { this.rallyT = 4; return; }
    const brute = R.heavy && !c.enemies.some((e) => e.summoner === this && !e.dead && e.called && e.T.big);
    sfx('warn', 0.6);
    for (let k = 0; k < n; k++) {
      let pt = this.arenaPoint(34);
      for (let q = 0; q < 24 && (Math.hypot(pt[0] - p.x, pt[1] - p.y) < 80 || Math.hypot(pt[0] - this.x, pt[1] - this.y) < 40 || c.world.hitBox(pt[0], pt[1], 9, 5)); q++) pt = this.arenaPoint(34);
      if (c.world.hitBox(pt[0], pt[1], 9, 5)) continue;
      const [x, y] = pt, role = k === 0 && brute ? 'brute' : k % 2 ? 'ember' : 'coal', fam = this.callFamily(k);
      c.groundFx.push({ x, y, t: 0.95, max: 0.95, draw(ctx, cx, cy, t, g) {
        const u = 1 - g.t / g.max;
        ellipseFill(ctx, x - cx, y - cy, 4 + 9 * u, 2 + 4 * u, `rgba(20,8,14,${0.3 + 0.5 * u})`);
        ringDots(ctx, x - cx, y - cy, 14, `rgba(255,122,42,${0.55 + 0.45 * u})`, 16, 2, 0.45);
        for (let i = 0; i < 5; i++) { // embers drifting up out of it
          const f = (u * 2 + i * 0.37) % 1;
          ctx.fillStyle = `rgba(255,211,107,${1 - f})`; ctx.fillRect(Math.round(x - cx - 8 + i * 4), Math.round(y - cy - f * 16), 2, 2);
        }
      } });
      c.later(0.9, () => { if (!this.dead && !this.bound && !this.downed) this.arrive(c, fam, role, x, y); });
    }
  }
  callCount() { return this.rage.count; }
  callFamily() { return this.family || 'coal'; }
  arrive(c, fam, role, x, y) {
    const R = this.rage, e = c.spawnMinion(familyType(fam, role), x, y, { hp: R.minHp * (this.party.enemyHp || 1), dmg: R.minDmg * (this.party.enemyDmg || 1), xp: 0.4 });
    e.summoner = this; e.called = true;
    if (Math.random() < R.elite) makeElite(e, AFFIXES[Math.floor(Math.random() * AFFIXES.length)]);
    sfx('land', 0.5);
  }
  // shared per-frame work: timers, and the roar into phase two at half health
  common(dt, c, p) {
    this.age += dt;
    this.vulnerable = Math.max(0, this.vulnerable - dt);
    const f = this.hp / this.maxHp;
    // (cuts: the health at which each phase after the first begins. The last of them is the great transformation)
    if (this.phase < this.cuts.length && f <= this.cuts[this.phase - 1]) {
      this.phase++; this.transT = 1.4; this.state = 'move';
      sfx('roar'); sfx('phase');
      c.shake(8);
      c.ring(this.x, this.originY(), 90, '#ffffff', '#ff5a3a');
      if (this.phase === 2) { if (this.onPhase2) this.onPhase2(c); } else if (this.onPhase) this.onPhase(c);
    } else if (this.phase === this.cuts.length && f <= this.cuts[this.phase - 1]) {
      // the final transformation: rise, gather power (untouchable), then explode into phase 3
      this.phase++; this.transT = this.trans3 = 4.6; this.pending3 = true; this.state = 'move'; this.vulnerable = 0;
      sfx('roar'); sfx('charge', 1.5);
      c.groundFx = c.groundFx.filter((g) => g.t > 1e8);
      this.clearShots(c);
    }
    if (this.trans3 > 0) {
      this.trans3 -= dt;
      const u = 1 - this.trans3 / 4.6;
      this.lift3 = Math.min(this.lift3Max ?? 18, (4.6 - this.trans3) * 8);
      if (this.pending3) this.trans3Fx(c, dt, u);
      if (this.pending3 && this.trans3 <= 1.4) {
        this.pending3 = false; this.blastT = 0;
        sfx('boom', 1.8); sfx('roar'); c.shake(14); c.flash(0.85, this.color3);
        c.ring(this.x, this.y, 150, '#ffffff', `rgb(${this.color3})`);
        c.burst(this.x, this.originY(), ['#ffffff', `rgb(${this.color3})`], 70, 220, 60, 1.2);
        if (p && !p.dead) { const a = Math.atan2(p.y - this.y, p.x - this.x); p.vx += Math.cos(a) * 340; p.vy += Math.sin(a) * 340; }
        if (this.onPhase3) this.onPhase3(c);
      }
      if (this.trans3 <= 0) this.lift3 = 0;
    }
    if (this.blastT !== undefined) this.blastT += dt;
    if (this.transT > 0) { this.transT -= dt; return true; }
    return false;
  }
  // particles and sound while the final transformation builds (each guardian has its own)
  trans3Fx(c, dt) {
    if (Math.random() < dt * 50) {
      const a = Math.random() * Math.PI * 2, d = 140 + Math.random() * 60, ox = this.x + Math.cos(a) * d, oy = this.originY() + Math.sin(a) * d * 0.7;
      c.parts.push({ x: ox, y: oy, vx: (this.x - ox) * 1.6, vy: (this.originY() - oy) * 1.6, life: 0.6, max: 0.6, c: `rgb(${this.color3})`, size: 2, grav: 0 });
    }
    if (Math.random() < dt * 6) sfx('beep', 0.3);
  }
  // the big transformation, drawn above the night so it dominates the screen
  drawOver(ctx, cx, cy, t) {
    const x = this.x - cx, y = this.y - cy, oy = this.originY() - cy - (this.lift3 || 0), col = this.color3;
    if (this.trans3 > 0) {
      const u = 1 - this.trans3 / 4.6, build = Math.min(1, u * 1.6), post = this.pending3 ? 0 : (1.4 - this.trans3) / 1.4;
      // darkness closing in, with the boss at the centre (tinted by each guardian)
      const tint = this.tint3 || '5,5,15';
      const g = ctx.createRadialGradient(x, oy, 30, x, oy, Math.max(ctx.canvas.width, ctx.canvas.height));
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.25, `rgba(${tint},${0.35 * build * (1 - post)})`);
      g.addColorStop(1, `rgba(${tint},${0.75 * build * (1 - post)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      if (this.drawTrans3) this.drawTrans3(ctx, x, y, oy, u, build, 1 - post, t);
      else this.drawTrans3Generic(ctx, x, y, oy, u, build, post, t, col);
      // untouchable: a crackling barrier
      ctx.fillStyle = Math.floor(t * 20) % 2 ? '#ffffff' : `rgb(${col})`;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + t * 2; const a2 = a + Math.PI / 3; for (let k = 0; k <= 8; k++) ctx.fillRect(Math.round(x + (Math.cos(a) + (Math.cos(a2) - Math.cos(a)) * k / 8) * 34), Math.round(oy + (Math.sin(a) + (Math.sin(a2) - Math.sin(a)) * k / 8) * 40), 1, 1); }
    }
    if (this.blastT !== undefined && this.blastT < 0.9) {
      const rr = 30 + this.blastT * 320;
      ctx.fillStyle = `rgba(${this.blastCol || '255,255,255'},${0.9 - this.blastT})`;
      for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; ctx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr * 0.7), 3, 3); }
    }
  }
  // the original transformation (Krampus still uses it)
  drawTrans3Generic(ctx, x, y, oy, u, build, post, t, col) {
    {
      // a turning circle of power on the ground
      const R = 30 + 50 * build, spin = t * (1 + u * 3);
      ctx.fillStyle = `rgba(${col},${0.85 * (1 - post)})`;
      for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2 + spin; ctx.fillRect(Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R * 0.5), 2, 2); }
      for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2 - spin * 1.5; ctx.fillRect(Math.round(x + Math.cos(a) * R * 0.7), Math.round(y + Math.sin(a) * R * 0.35), 2, 1); }
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + spin * 0.5; for (let i = 0; i < R * 0.7; i += 3) ctx.fillRect(Math.round(x + Math.cos(a) * i), Math.round(y + Math.sin(a) * i * 0.5), 1, 1); }
      // a pillar of light climbing into the sky
      const pw = Math.round(6 + 14 * build + Math.sin(t * 30) * 2);
      ctx.fillStyle = `rgba(${col},${0.25 * build * (1 - post)})`; ctx.fillRect(Math.round(x - pw), 0, pw * 2, Math.round(y));
      ctx.fillStyle = `rgba(255,255,255,${0.35 * build * (1 - post)})`; ctx.fillRect(Math.round(x - pw / 3), 0, Math.round((pw * 2) / 3), Math.round(y));
      // pulses rolling outward
      for (let k = 0; k < 3; k++) {
        const ph = ((u * 6 + k / 3) % 1), rr = 20 + ph * 110;
        ctx.fillStyle = `rgba(${col},${(1 - ph) * 0.7 * (1 - post)})`;
        for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; ctx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(oy + Math.sin(a) * rr * 0.75), 2, 2); }
      }
    }
  }
  onHit(raw) {
    if (this.transT > 0) { sfx('beep', 0.3); return 0; }
    return raw * (this.vulnerable > 0 ? 1.6 : 1);
  }
  expose(c, secs) {
    this.vulnerable = secs;
    c.burst(this.x, this.originY(), ['#ffe066', '#ffffff'], 14, 60);
  }

  /* ------------------------------------------------------------ bullet patterns
     Every boss bullet goes through shot(). Bullets hit a small core (hr 7, smaller than they
     look), and o.delay makes them hang in the air flickering red before they fly. */
  shot(c, x, y, ang, speed, mul, look, o = {}) {
    c.shoot({ x, y, ang, speed: speed * this.rage.shot, dmg: this.dmg * mul, team: 'enemy', kind: 'boss', life: 3.4, hr: 7, cold: this.coldShots, draw: look, ...o });
  }
  // n bullets spread across `spread` radians, centred on `aim`
  fan(c, x, y, aim, n, spread, speed, mul, look, o = {}) {
    for (let i = 0; i < n; i++) this.shot(c, x, y, aim + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), speed, mul, look, o);
  }
  // a full ring of n bullets; o.gap/o.gapW leave a hole to slip through, o.off turns the ring
  ring(c, x, y, n, speed, mul, look, o = {}) {
    for (let i = 0; i < n; i++) {
      if (o.gapW && (i - o.gap + n) % n < o.gapW) continue;
      const a = (i / n) * Math.PI * 2 + (o.off || 0);
      this.shot(c, x + Math.cos(a) * (o.r0 || 0), y + Math.sin(a) * (o.r0 || 0), a, speed, mul, look, o);
    }
  }
  // a straight wall of bullets marching across the arena, with a gap
  wall(c, ang, n, gapAt, gapW, speed, mul, look, o = {}) {
    const R = this.arena.r, nx = Math.cos(ang), ny = Math.sin(ang), px = -ny, py = nx;
    const sx = this.arena.x - nx * R, sy = this.arena.y - (ny * R) / 1.25;
    for (let i = 0; i < n; i++) {
      if (Math.abs(i - gapAt) < gapW / 2) continue;
      const s = (i / (n - 1) - 0.5) * 2 * R;
      this.shot(c, sx + px * s, sy + (py * s) / 1.25, ang, speed, mul, look, { ghostly: true, life: (2 * R) / speed + 0.6, ...o });
    }
  }
  // things falling from the sky: a growing shadow marks each landing spot first
  skyDrop(c, spots, { r = 15, t = 1.15, mul = 0.7, img, color = '255,90,60', bits = ['#ffffff'], snd = 'coin', after } = {}) {
    const dmg = Math.round(this.dmg * mul);
    for (const [x, y] of spots) c.groundFx.push({
      x, y, r, t, max: t,
      update(dt2, pl, cc, g) {
        if (!g.done && g.t < 0.08) {
          g.done = true;
          cc.burst(g.x, g.y - 4, bits, 8, 60);
          sfx(snd, 0.5);
          if (Math.hypot(pl.x - g.x, (pl.y - g.y) * 1.3) < g.r + 3) pl.hurt(dmg, g.x, g.y - 20, cc);
          if (after) after(g.x, g.y);
        }
      },
      draw(ctx, cx, cy, tt, g) {
        const u = 1 - g.t / g.max;
        ellipseFill(ctx, g.x - cx, g.y - cy, g.r * (0.4 + 0.6 * u), 3.5 * (0.4 + 0.6 * u), `rgba(30,20,0,${0.2 + 0.4 * u})`);
        ringDots(ctx, g.x - cx, g.y - cy, g.r, `rgba(${color},${0.3 + 0.5 * u})`, 16, 1, 0.35);
        if (img) img(ctx, Math.round(g.x - cx), Math.round(g.y - cy - (1 - u) * 140));
      },
    });
  }
  clearShots(c) { c.proj = c.proj.filter((q) => q.team !== 'enemy'); }
  // chime first, then the pattern: every volley has a warning
  volley(c, warn, fn, snd = 'warn') { sfx(snd, 0.6); this.telling = warn; c.later(warn, () => { this.telling = 0; if (!this.dead && !(this.trans3 > 0)) fn(); }); }
  addProp(c, prop) {
    c.arenaProps.push(prop); this.props.push(prop);
    if (prop.rect) this.world.dyn.push(prop.rect);
    prop.onRemove = () => { const i = this.world.dyn.indexOf(prop.rect); if (i >= 0) this.world.dyn.splice(i, 1); };
  }
  removeProp(c, prop) {
    prop.onRemove();
    c.arenaProps = c.arenaProps.filter((a) => a !== prop);
    this.props = this.props.filter((a) => a !== prop);
  }
  onRemove(c) { for (const p of [...this.props]) this.removeProp(c, p); }
  onDeath(c) {
    for (const e of this.minions(c)) { e.dead = true; if (e.onRemove) e.onRemove(c); c.burst(e.x, e.y - 8, ['#2e2c33', '#ff8a2a'], 10, 60); }
    this.onRemove(c);
    this.clearShots(c);
    c.groundFx = [];
    c.burst(this.x, this.originY(), ['#ffffff', '#f0c94e', '#ff8a2a', '#7fe9ff'], 70, 170, 160, 1.3);
    c.shake(9);
  }
  // a melee swing with a wind-up you can see and hear coming
  melee(dt, p, c, range, windup, recover, dmgMul, aoe) {
    if (this.state === 'move' && this.distTo(p) < range) { this.state = 'windup'; this.st = windup; this.stMax = windup; sfx('warn', 0.6); }
    if (this.state === 'windup') {
      this.st -= dt;
      if (this.st <= 0) {
        if (aoe) { c.ring(this.x, this.y, aoe, '#ff8a2a', '#2e2c33'); c.shake(4); sfx('boom', 0.6); if (this.distTo(p) < aoe + 6) p.hurt(this.dmg * dmgMul, this.x, this.y, c); }
        else { sfx('swing'); if (this.distTo(p) < range + 10) p.hurt(this.dmg * dmgMul, this.x, this.y, c); }
        this.state = 'recover'; this.st = recover;
      }
      return true;
    }
    if (this.state === 'recover') { this.st -= dt; if (this.st <= 0) this.state = 'move'; return true; }
    return false;
  }
  meleeTell(ctx, cx, cy, r) {
    if (this.state !== 'windup') return;
    const p = 1 - this.st / (this.stMax || 0.5);
    ringDots(ctx, this.x - cx, this.y - cy, r * (0.5 + 0.5 * p), `rgba(255,80,40,${0.4 + 0.5 * p})`);
  }
  // gold sparkles while the boss is open to big damage
  drawOpen(ctx, cx, cy, t) {
    if (this.vulnerable <= 0) return;
    const top = this.y - cy - (this.hitRect ? this.hitRect.h + (this.hitRect.lift || 0) : 30) - 6;
    for (let i = 0; i < 5; i++) {
      const a = t * 5 + i * 1.26;
      ctx.fillStyle = i % 2 ? '#ffe066' : '#ffffff';
      ctx.fillRect(Math.round(this.x - cx + Math.cos(a) * 16), Math.round(top + Math.sin(a) * 3), 2, 2);
    }
    ringDots(ctx, this.x - cx, this.y - cy, 26, 'rgba(255,224,102,0.55)', 28);
  }
}

/* --------------------------------------------------------------------- minions */
class Chaser extends Unit {
  constructor(o) { super(o); this.T = { name: o.name, r: 8, xp: o.xp }; this.xpValue = o.xp; }
  update(dt, p, c) {
    this.age += dt;
    if (p.dead) return;
    const d = this.distTo(p);
    if (this.state === 'move') { if (d < 20) { this.state = 'windup'; this.st = 0.4; } else this.toward(p.x, p.y, this.speed, dt, c); }
    else if (this.state === 'windup') { this.st -= dt; if (this.st <= 0) { if (d < 30) p.hurt(this.dmg, this.x, this.y, c); this.state = 'recover'; this.st = 0.6; } }
    else { this.st -= dt; if (this.st <= 0) this.state = 'move'; }
  }
  draw(ctx, cx, cy, t) {
    shadow(ctx, this.x - cx, this.y - cy, 8);
    const set = this.look;
    const img = set.flashR ? this.sprite(set, Math.floor(this.anim) % 2) : (this.dir === 'right' ? set.right : set.left)[this.moving ? Math.floor(this.anim) % 4 : 1];
    if (this.ghost) ctx.globalAlpha = 0.75 + 0.2 * Math.sin(t * 12);
    this.blit(ctx, img, cx, cy, 0, this.state === 'windup' ? Math.round(Math.sin(t * 60)) : 0);
    ctx.globalAlpha = 1;
    if (this.state === 'windup') { ctx.fillStyle = '#ff5a3a'; ctx.fillRect(Math.round(this.x - cx) - 1, Math.round(this.y - cy - img.height - 10), 2, 5); }
    this.hpBar(ctx, cx, cy, this.y - img.height - 5);
  }
}

class PopUp extends Unit {
  constructor(o) {
    super(o);
    this.T = { name: 'Pop-up', r: 16, xp: 2 }; this.xpValue = 2;
    this.hitRect = { w: 40, h: 30 };
    this.rect = { x0: this.x - 20, x1: this.x + 20, y0: this.y - 10, y1: this.y };
    o.world.dyn.push(this.rect);
  }
  update(dt, p, c) {
    this.age += dt;
    if (!this.virus || !p || p.dead) return;
    this.vt = (this.vt ?? 1.5 + Math.random() * 2) - dt;
    if (this.vt < 0.6 && !this.told) { this.told = true; sfx('beep', 0.5); }
    if (this.vt <= 0) {
      this.vt = 4; this.told = false;
      const a = Math.atan2(p.y - 14 - (this.y - 16), p.x - this.x);
      c.shoot({ x: this.x, y: this.y - 16, ang: a, speed: 115, dmg: this.virus.dmg * 0.5, team: 'enemy', kind: 'spark', life: 2.5, draw: (ctx, x, y) => { ctx.fillStyle = '#ff3a3a'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = '#ffe066'; ctx.fillRect(x - 1, y - 1, 2, 2); } });
    }
  }
  onRemove() { const i = this.world.dyn.indexOf(this.rect); if (i >= 0) this.world.dyn.splice(i, 1); }
  onDeath(c) { this.onRemove(); c.burst(this.x, this.y - 14, ['#d7dbe4', '#2d5fc0', '#d8433b'], 16, 70); }
  contains(x, y) { return x > this.x - 21 && x < this.x + 21 && y > this.y - 30 && y < this.y + 2; }
  draw(ctx, cx, cy) {
    shadow(ctx, this.x - cx, this.y - cy, 18);
    ctx.globalAlpha = Math.min(1, this.age * 5);
    this.blit(ctx, this.flash > 0 ? this.art.popupFlash : this.art.popup, cx, cy);
    ctx.globalAlpha = 1;
    if (this.virus) { ctx.fillStyle = this.vt < 0.6 && Math.floor(this.age * 14) % 2 ? 'rgba(255,40,40,0.6)' : 'rgba(255,40,40,0.2)'; ctx.fillRect(Math.round(this.x - cx - 20), Math.round(this.y - cy - 29), 40, 29); }
    this.hpBar(ctx, cx, cy, this.y - 36);
  }
}

// A charging tower the Smart Phone plugs into. Smash it to cut the power.
class Charger extends Unit {
  constructor(o) {
    super(o);
    this.T = { name: 'Charger', r: 10, xp: 5 }; this.xpValue = 5;
    this.hitRect = { w: 16, h: 38 };
    this.rect = { x0: this.x - 7, x1: this.x + 7, y0: this.y - 6, y1: this.y };
    o.world.dyn.push(this.rect);
  }
  update(dt) { this.age += dt; }
  onRemove() { const i = this.world.dyn.indexOf(this.rect); if (i >= 0) this.world.dyn.splice(i, 1); }
  onDeath(c) { this.onRemove(); c.burst(this.x, this.y - 20, ['#7fe9ff', '#ffffff', '#3a3a46'], 22, 90); sfx('crash', 0.6); }
  draw(ctx, cx, cy, t) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    shadow(ctx, x, y, 9);
    ctx.fillStyle = this.flash > 0 ? '#ffffff' : '#3a3a46'; ctx.fillRect(x - 3, y - 34, 6, 34);
    ctx.fillStyle = '#55555f'; ctx.fillRect(x - 7, y - 6, 14, 6);
    ctx.fillStyle = '#120c14'; ctx.fillRect(x - 6, y - 40, 12, 7);
    ctx.fillStyle = Math.floor(t * 4 + this.x) % 2 ? '#7fe9ff' : '#2d5fc0'; ctx.fillRect(x - 4, y - 38, 8, 3);
    ctx.fillStyle = '#f0c94e'; ctx.fillRect(x - 1, y - 30, 2, 6); ctx.fillRect(x - 2, y - 27, 4, 1);
    this.hpBar(ctx, cx, cy, this.y - 46);
  }
}

/* ===================================================================== Smart Phone
   Phase 1: hovers at range, fires homing notifications (a chime first), glares at a Santa who
   stands still (the screen brightens first), and buzzes him away if he crowds it (it shakes first).
   Phase 2: "Low battery!" Charging towers rise. It plugs in to heal and fires rings of notifications
   with a gap to slip through. Smash the tower it is using and it drains, wide open. */
class Phone extends Boss {
  constructor(o) {
    super({ ...o, name: BOSS_INFO.phone.name, r: 16 });
    this.hitRect = { w: 30, h: 54, lift: 6 };
    this.burstT = 2.2; this.buzzT = 1; this.still = 0; this.glareTick = 0; this.light = { h: 34, r: 80, cold: true }; this.side = 1; this.plugCd = 2;
    this.spamT = 3.2; this.chatT = 5; this.floodT = 3; this.coldShots = true; this.tint3 = '2,16,40'; this.blastCol = '127,233,255';
  }
  // Message Storm: three quick fans of pings, one after another
  spam(c, p) {
    this.volley(c, 0.45, () => {
      for (let k = 0; k < 3; k++) c.later(k * 0.2, () => {
        if (this.dead || this.trans3 > 0) return;
        const n = this.phase === 3 ? 7 : 5;
        this.fan(c, this.x, this.y - 34, this.angTo(p) + (k - 1) * 0.12, n, 0.9, 150, 0.5, LOOK.ping);
        sfx('beep', 0.35);
      });
    }, 'beep');
  }
  onPhase2(c) {
    for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
      const [x, y] = this.arenaAt(a, 0.62);
      const ch = new Charger({ x, y, hp: Math.round(70 * this.minionScale), world: this.world, summoner: this });
      c.enemies.push(ch);
      c.burst(x, y - 20, ['#7fe9ff', '#ffffff'], 16, 60);
    }
  }
  chargers(c) { return c.enemies.filter((e) => e instanceof Charger && e.summoner === this && !e.dead); }
  // phase 3, Overcharged: it drinks every charger dry, then spins out spirals of notifications
  onPhase3(c) {
    for (const ch of this.chargers(c)) c.damage(ch, 99999, 0, 0);
    this.plugged = null; this.state = 'move'; this.spiralCd = 2.5; this.floodT = 5;
  }
  // System Update: lightning, orbiting notifications and a progress bar that fills to 100%
  trans3Fx(c, dt, u) {
    if (Math.random() < dt * 30) { const a = Math.random() * Math.PI * 2; c.parts.push({ x: this.x, y: this.originY() - 10, vx: Math.cos(a) * 160, vy: Math.sin(a) * 120, life: 0.4, max: 0.4, c: Math.random() < 0.5 ? '#7fe9ff' : '#ffffff', size: 2, grav: 0 }); }
    this.tickS = (this.tickS || 0) - dt;
    if (this.tickS <= 0) { this.tickS = 0.32 - u * 0.24; sfx('beep', 0.25 + u * 0.4); }
    if (Math.random() < dt * 1.2) sfx('thunder', 0.4);
  }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    // lightning arcing out to the edges of the arena
    for (let k = 0; k < 7; k++) {
      if ((Math.floor(t * 14) + k) % 3 === 0) continue;
      const a = (k / 7) * Math.PI * 2 + t * 0.6, R = 60 + 150 * build;
      let px = x, py = oy;
      ctx.fillStyle = k % 2 ? `rgba(255,255,255,${0.9 * vis})` : `rgba(127,233,255,${0.9 * vis})`;
      for (let i = 1; i <= 9; i++) {
        const f = i / 9, nx = x + Math.cos(a) * R * f + (Math.random() - 0.5) * 14, ny = oy + Math.sin(a) * R * f * 0.7 + (Math.random() - 0.5) * 14;
        for (let s = 0; s <= 6; s++) ctx.fillRect(Math.round(px + (nx - px) * s / 6), Math.round(py + (ny - py) * s / 6), 2, 2);
        px = nx; py = ny;
      }
    }
    // a whirl of notifications
    ctx.globalAlpha = vis;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + t * (1.5 + u * 3), R = 30 + 70 * build + Math.sin(t * 3 + i) * 6; ctx.drawImage(this.art.bubble, Math.round(x + Math.cos(a) * R - 7), Math.round(oy + Math.sin(a) * R * 0.75 - 6)); }
    ctx.globalAlpha = 1;
    // signal bars over its head
    for (let i = 0; i < 4; i++) { const on = build * 4 > i; ctx.fillStyle = on ? `rgba(127,233,255,${vis})` : `rgba(60,70,90,${0.6 * vis})`; ctx.fillRect(Math.round(x - 10 + i * 6), Math.round(oy - 44 - i * 4), 4, 4 + i * 4); }
    // the progress bar
    const bw = Math.min(220, W - 40), bx = Math.round(W / 2 - bw / 2), by = Math.round(H - 46), f = Math.min(1, u / 0.69);
    ctx.fillStyle = `rgba(8,12,24,${0.85 * vis})`; ctx.fillRect(bx - 3, by - 16, bw + 6, 30);
    ctx.fillStyle = `rgba(127,233,255,${vis})`; ctx.fillRect(bx - 1, by - 1, bw + 2, 1); ctx.fillRect(bx - 1, by + 9, bw + 2, 1); ctx.fillRect(bx - 1, by, 1, 9); ctx.fillRect(bx + bw, by, 1, 9);
    for (let i = 0; i < Math.floor(bw * f / 6); i++) { ctx.fillStyle = i % 2 ? `rgba(127,233,255,${vis})` : `rgba(232,246,255,${vis})`; ctx.fillRect(bx + 1 + i * 6, by + 1, 5, 7); }
    ctx.font = '8px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(232,246,255,${vis})`;
    ctx.fillText(f >= 1 ? 'UPDATE COMPLETE' : `UPDATING... ${Math.floor(f * 100)}%`, Math.round(W / 2), by - 8);
  }
  update(dt, p, c) {
    if (this.common(dt, c, p)) return;
    this.anim += dt * 3;
    if (p.dead) return;
    const d = this.distTo(p), a = Math.atan2(p.y - this.y, p.x - this.x);
    this.target = { x: p.x, y: p.y };
    if (this.state === 'buzz') {
      this.st -= dt;
      if (this.st <= 0) {
        this.state = 'move'; this.buzzT = 3.2;
        c.ring(this.x, this.y - 10, 66, '#7fe9ff', '#ffffff'); c.shake(4); sfx('boom', 0.7);
        if (this.distTo(p) < 66) { p.hurt(this.dmg * 0.9, this.x, this.y, c); p.vx += Math.cos(a) * 260; p.vy += Math.sin(a) * 260; }
        this.expose(c, 1.2);
      }
      return;
    }
    if (this.state === 'drained') { this.st -= dt; if (this.st <= 0) this.state = 'move'; return; }
    if (this.state === 'plug') {
      const ch = this.plugged;
      if (!ch || ch.dead) {
        this.state = 'drained'; this.st = 3.4; this.plugged = null; this.ringT = 0;
        sfx('crash'); c.shake(5); this.expose(c, 3.4);
        return;
      }
      if (Math.hypot(ch.x - this.x, ch.y + 18 - this.y) > 6) this.toward(ch.x, ch.y + 18, 90, dt, c);
      else this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.025 * dt);
      // a ring of notifications with a gap to slip through; the dots appear first
      this.ringT -= dt;
      if (this.ringT <= 0 && !this.ringTell) { this.ringTell = 0.8; this.gap = Math.floor(Math.random() * 16); sfx('warn', 0.7); }
      if (this.ringTell) {
        this.ringTell -= dt;
        if (this.ringTell <= 0) {
          this.ringTell = 0; this.ringT = 1.9;
          this.ring(c, this.x, this.y - 30, 16, 95, 0.6, bubbleLook(this.art), { kind: 'notif', life: 3, gap: this.gap, gapW: 3 });
          sfx('beep');
        }
      }
      return;
    }
    // phase 2: periodically plug into the nearest working charger
    if (this.phase === 2) {
      this.plugCd -= dt;
      const chs = this.chargers(c);
      if (this.plugCd <= 0 && chs.length) {
        chs.sort((u, v) => Math.hypot(u.x - this.x, u.y - this.y) - Math.hypot(v.x - this.x, v.y - this.y));
        this.plugged = chs[0]; this.state = 'plug'; this.ringT = 0.6; this.plugCd = 11;
        sfx('charge');
        return;
      }
    }
    if (this.phase === 3) {
      if (this.state === 'spiralTell') { this.st -= dt; if (this.st <= 0) { this.state = 'spiral'; this.st = 3.2; this.spinA = this.angTo(p); this.spTick = 0; } return; }
      if (this.state === 'spiral') {
        // two pairs of arms turning opposite ways: weave between them
        this.st -= dt; this.spinA += dt * 2.2; this.spTick -= dt;
        if (this.spTick <= 0) {
          this.spTick = 0.11;
          const bl = bubbleLook(this.art);
          for (const o of [0, Math.PI]) {
            this.shot(c, this.x, this.y - 34, this.spinA + o, 85, 0.55, bl, { kind: 'notif', life: 3.6 });
            this.shot(c, this.x, this.y - 34, -this.spinA + o + Math.PI / 2, 85, 0.55, LOOK.ping, { life: 3.6 });
          }
          sfx('beep', 0.2);
        }
        if (this.st <= 0) { this.state = 'drained'; this.st = 2.8; this.expose(c, 2.8); sfx('crash', 0.6); }
        return;
      }
      this.spiralCd -= dt;
      if (this.spiralCd <= 0 && this.state === 'move') { this.state = 'spiralTell'; this.st = 0.9; this.spiralCd = 9; sfx('warn'); return; }
      // Notification Flood: a wall of alerts sweeps across the arena; find the gap
      this.floodT -= dt;
      if (this.floodT <= 0) {
        this.floodT = 5.5;
        const ang = [0, Math.PI, Math.PI / 2, -Math.PI / 2][Math.floor(Math.random() * 4)];
        this.wall(c, ang, 17, 2 + Math.floor(Math.random() * 13), 3.5, 105, 0.6, LOOK.alert, { delay: 0.7 });
        sfx('warn');
      }
    }
    // phases 2 and 3: Group Chat, a ring of pings that hangs around the phone, then flies
    if (this.phase >= 2) {
      this.chatT -= dt;
      if (this.chatT <= 0) {
        this.chatT = this.phase === 3 ? 4.2 : 5.5;
        this.ring(c, this.x, this.y - 30, this.phase === 3 ? 24 : 18, 105, 0.5, LOOK.ping, { r0: 22, delay: 0.55, gap: Math.floor(Math.random() * 24), gapW: 3, off: Math.random() });
        sfx('beep', 0.6);
      }
    }
    this.spamT -= dt;
    if (this.spamT <= 0) { this.spamT = this.phase === 3 ? 2.6 : this.phase === 2 ? 3.0 : 3.4; this.spam(c, p); }
    // hover at range, circling Santa
    if (Math.random() < dt * 0.3) this.side = -this.side;
    const sp = this.phase === 3 ? 120 : this.phase === 2 ? 105 : 90;
    let vx, vy;
    if (d < 110) { vx = -Math.cos(a); vy = -Math.sin(a); } else if (d > 175) { vx = Math.cos(a); vy = Math.sin(a); } else { vx = -Math.sin(a) * this.side; vy = Math.cos(a) * this.side; }
    this.move(vx * sp, vy * sp, dt, c);
    this.dir = p.x > this.x ? 'right' : 'left';
    // homing notifications, after a chime and a flash of the screen
    this.burstT -= dt;
    if (this.burstT <= 0.35 && !this.chimed) { this.chimed = true; sfx('beep'); }
    if (this.burstT <= 0) {
      this.chimed = false;
      const n = this.phase === 3 ? 7 : this.phase === 2 ? 6 : 4, aim = this.angTo(p);
      this.fan(c, this.x, this.y - 36, aim, n, 0.4 * (n - 1), 100, 0.6, bubbleLook(this.art), { kind: 'notif', homing: 1.5, life: 3.2 });
      this.burstT = this.phase === 3 ? 2.0 : this.phase === 2 ? 2.3 : 2.6;
    }
    // the glare: if Santa stands still, the screen brightens (warning), then it burns
    const moving = Math.hypot(p.vx, p.vy) > 25 || p.rollT > 0 || p.dashT > 0;
    this.still = moving ? 0 : this.still + dt;
    const gw = this.phase === 3 ? 0.5 : 0.8, gb = this.phase === 3 ? 1.0 : 1.4;
    const warn = this.still > gw && this.still <= gb;
    if (warn && !this.glareWarned) { this.glareWarned = true; sfx('warn', 0.6); }
    if (!warn && this.still <= gw) this.glareWarned = false;
    this.glareWarn = warn;
    this.glare = this.still > gb;
    if (this.glare) { this.glareTick -= dt; if (this.glareTick <= 0) { this.glareTick = 0.3; p.hurt(this.dmg * 0.4, this.x, this.y, c); } }
    // crowd it and it buzzes (it shakes first)
    this.buzzT -= dt;
    if (d < 55 && this.buzzT <= 0) { this.state = 'buzz'; this.st = 0.6; sfx('warn'); }
  }
  draw(ctx, cx, cy, t) {
    const bob = Math.round(Math.sin(t * 3) * 3);
    shadow(ctx, this.x - cx, this.y - cy, 16);
    this.drawOpen(ctx, cx, cy, t);
    if (this.state === 'buzz') ringDots(ctx, this.x - cx, this.y - cy - 10, 66 * (1 - this.st / 0.6), 'rgba(127,233,255,0.7)');
    if (this.ringTell > 0) {
      for (let i = 0; i < 16; i++) {
        if ((i - this.gap + 16) % 16 < 3) continue;
        const aa = (i / 16) * Math.PI * 2, rr = 22 + (0.8 - this.ringTell) * 30;
        ctx.fillStyle = 'rgba(255,90,90,0.8)';
        ctx.fillRect(Math.round(this.x - cx + Math.cos(aa) * rr), Math.round(this.y - cy - 30 + Math.sin(aa) * rr), 3, 3);
      }
    }
    if (this.plugged && !this.plugged.dead) {
      ctx.fillStyle = '#120c14';
      const x0 = this.x - cx, y0 = this.y - cy - 4, x1 = this.plugged.x - cx, y1 = this.plugged.y - cy - 12;
      for (let i = 0; i <= 20; i++) { const u = i / 20; ctx.fillRect(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 8), 2, 2); }
    }
    if (this.glare && this.target) {
      const x0 = this.x - cx, y0 = this.y - cy - 34 + bob, x1 = this.target.x - cx, y1 = this.target.y - cy - 16;
      for (let i = 0; i <= 30; i++) { const u = i / 30, w = 2 + Math.round(Math.sin(t * 40 + i)); ctx.fillStyle = i % 2 ? 'rgba(232,246,255,0.85)' : 'rgba(127,233,255,0.6)'; ctx.fillRect(Math.round(x0 + (x1 - x0) * u) - 1, Math.round(y0 + (y1 - y0) * u) - 1, w, w); }
    }
    if (this.state === 'spiralTell') {
      for (const o of [0, Math.PI * 2 / 3, Math.PI * 4 / 3]) {
        const a = this.angTo({ x: this.x + 1, y: this.y }) + o + t * 4;
        ctx.fillStyle = 'rgba(255,70,60,0.85)';
        for (let i = 14; i < 70; i += 4) ctx.fillRect(Math.round(this.x - cx + Math.cos(a) * i), Math.round(this.y - cy - 34 + Math.sin(a) * i), 2, 2);
      }
    }
    if (this.phase === 3 && !this.trans3) for (let k = 0; k < 3; k++) { const a = t * 9 + k * 2.1; ctx.fillStyle = Math.floor(t * 20 + k) % 2 ? '#ffe066' : '#7fe9ff'; ctx.fillRect(Math.round(this.x - cx + Math.cos(a) * 18), Math.round(this.y - cy - 36 + Math.sin(a) * 26), 2, 2); }
    const bright = this.glare || this.state === 'spiral' || (this.telling > 0 && Math.floor(t * 14) % 2) || (this.glareWarn && Math.floor(t * 10) % 2) || (this.burstT < 0.35 && Math.floor(t * 12) % 2);
    const img = bright && this.flash <= 0 ? this.art.phone.glare : this.sprite(this.art.phone, Math.floor(this.anim));
    if (this.state === 'drained') ctx.globalAlpha = 0.55;
    this.blit(ctx, img, cx, cy, bob - 6, this.state === 'buzz' ? Math.round(Math.sin(t * 80) * 2) : 0);
    ctx.globalAlpha = 1;
  }
}

/* ========================================================================= Mirror
   Phase 1: stalks Santa and claws (red ring first). Every few seconds it glints with a chime:
   while glinting, spells bounce back and swings barely scratch it. Its heavy Shatter Slam (it rises,
   red circle) cracks its own glass, leaving it wide open.
   Phase 2: mirror shards rise around the arena. It shimmers into one shard and steps out of
   another, near Santa, and sends out reflections of Santa to fight him. */
class Mirror extends Boss {
  constructor(o) {
    super({ ...o, name: BOSS_INFO.mirror.name, r: 18 });
    this.hitRect = { w: 38, h: 62 };
    this.cycle = 4; this.glinting = 0; this.slamCd = 5; this.teleCd = 4; this.split25 = false; this.light = { h: 34, r: 60, cold: true };
    this.sprayT = 2.5; this.glintShot = 0; this.shardT = 3; this.kalT = 3; this.coldShots = true; this.tint3 = '14,20,42'; this.blastCol = '216,238,255';
  }
  // Shattering: cracks run across the whole screen while reflections of it wheel around
  trans3Fx(c, dt, u) {
    this.tickS = (this.tickS || 0) - dt;
    if (this.tickS <= 0) { this.tickS = 0.7 - u * 0.4; sfx('shatter', 0.25 + u * 0.4); }
    if (Math.random() < dt * 25) c.parts.push({ x: this.x + (Math.random() - 0.5) * 60, y: this.originY() + (Math.random() - 0.5) * 50, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 40, life: 0.8, max: 0.8, c: Math.random() < 0.5 ? '#ffffff' : '#bfe9ff', size: 1, grav: 0 });
  }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    if (!this.cracks) {
      // jagged cracks, worked out once, that race outward from the mirror to the screen edges
      this.cracks = [];
      for (let k = 0; k < 11; k++) {
        let a = (k / 11) * Math.PI * 2 + Math.random() * 0.4, px = 0, py = 0; const pts = [[0, 0]];
        for (let i = 0; i < 18; i++) { a += (Math.random() - 0.5) * 0.9; const st = 14 + Math.random() * 12; px += Math.cos(a) * st; py += Math.sin(a) * st * 0.8; pts.push([px, py]); }
        this.cracks.push(pts);
      }
    }
    const grow = Math.min(1, u * 1.5);
    for (const pts of this.cracks) {
      const n = Math.floor(grow * (pts.length - 1));
      for (let i = 0; i < n; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        for (let s = 0; s <= 8; s++) {
          const qx = Math.round(x + ax + (bx - ax) * s / 8), qy = Math.round(oy + ay + (by - ay) * s / 8);
          ctx.fillStyle = `rgba(42,74,122,${0.8 * vis})`; ctx.fillRect(qx + 1, qy + 1, 1, 1);
          ctx.fillStyle = `rgba(255,255,255,${0.9 * vis})`; ctx.fillRect(qx, qy, 1, 1);
        }
      }
    }
    // the screen itself seems to crack: pale panes along the crack lines
    ctx.fillStyle = `rgba(191,233,255,${0.06 * grow * vis})`;
    for (let k = 0; k < this.cracks.length; k += 2) { const e = this.cracks[k][Math.floor(grow * 17)]; ctx.beginPath(); ctx.moveTo(x, oy); ctx.lineTo(x + e[0], oy + e[1]); const e2 = this.cracks[(k + 1) % this.cracks.length][Math.floor(grow * 17)]; ctx.lineTo(x + e2[0], oy + e2[1]); ctx.fill(); }
    // a kaleidoscope: reflections of the mirror wheel around it
    const img = this.art.mirror.glint[Math.floor(t * 6) % 2];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + t * (0.6 + u), R = 30 + 80 * build;
      ctx.globalAlpha = (0.25 + 0.2 * Math.sin(t * 5 + i)) * vis;
      ctx.drawImage(img, Math.round(x + Math.cos(a) * R - img.width / 2), Math.round(oy + Math.sin(a) * R * 0.6 - img.height / 2));
    }
    ctx.globalAlpha = 1;
    // glints flashing across the panes
    for (let i = 0; i < 18; i++) { const gx = (i * 97 + Math.floor(t * 3) * 41) % W, gy = (i * 61 + Math.floor(t * 3) * 23) % H; if ((i + Math.floor(t * 9)) % 4) continue; ctx.fillStyle = `rgba(255,255,255,${vis})`; ctx.fillRect(gx - 3, gy, 7, 1); ctx.fillRect(gx, gy - 3, 1, 7); }
  }
  onHit(raw, opts, c) {
    raw = super.onHit(raw);
    if (this.reflecting && raw > 0) { sfx('beep', 0.6); return raw * 0.2; }
    return raw;
  }
  spawnReflections(c) {
    for (const s of [-1, 1]) {
      const e = new Chaser({ x: this.x + s * 30, y: this.y + 10, hp: Math.round(34 * this.minionScale), dmg: Math.round(this.dmg * 0.5), speed: 78, name: 'Reflection', xp: 5, look: this.art.reflections, ghost: true, summoner: this });
      c.enemies.push(e);
      c.burst(e.x, e.y - 14, ['#ffffff', '#bfe9ff'], 16, 70);
    }
    sfx('shatter', 0.7);
  }
  onPhase2(c) {
    this.shards = [];
    for (let k = 0; k < 4; k++) {
      const [x, y] = this.arenaAt((k / 4) * Math.PI * 2 + Math.PI / 4, 0.72);
      const shard = { x, y, rect: { x0: x - 6, x1: x + 6, y0: y - 6, y1: y }, glow: 0, draw: (ctx, cx, cy, t) => {
        const sx = Math.round(x - cx), sy = Math.round(y - cy);
        shadow(ctx, sx, sy, 8);
        ctx.fillStyle = '#8a6a22'; ctx.fillRect(sx - 7, sy - 5, 14, 5);
        ctx.fillStyle = shard.glow > 0 && Math.floor(t * 16) % 2 ? '#ffffff' : '#a9c4d8'; ctx.fillRect(sx - 5, sy - 34, 10, 30);
        ctx.fillStyle = '#d4a84a'; ctx.fillRect(sx - 6, sy - 36, 12, 2); ctx.fillRect(sx - 6, sy - 34, 1, 30); ctx.fillRect(sx + 5, sy - 34, 1, 30);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 3, sy - 30, 1, 8);
      } };
      this.addProp(c, shard);
      this.shards.push(shard);
    }
    this.spawnReflections(c);
  }
  // phase 3, Shattered: broken glass whirls around it, and its slam throws shards
  onPhase3(c) { this.orbit = 0; this.reflCd = 10; this.cycle = 3; this.kalT = 2.5; }
  // Kaleidoscope: images of the mirror appear around Santa, glint, and all fire inward
  kaleido(c, p) {
    const n = 6, R = 120, base = Math.random() * Math.PI;
    this.kal = { t: 0.8, pts: [] };
    for (let i = 0; i < n; i++) {
      const a = base + (i / n) * Math.PI * 2, x = p.x + Math.cos(a) * R, y = p.y - 14 + Math.sin(a) * R * 0.8;
      this.kal.pts.push([x, y]);
      const aim = Math.atan2(p.y - 14 - y, p.x - x);
      this.fan(c, x, y, aim, 3, 0.35, 125, 0.6, LOOK.light, { delay: 0.8, ghostly: true, life: 2.6 });
    }
    sfx('freeze');
  }
  update(dt, p, c) {
    for (const s of this.shards || []) s.glow = Math.max(0, s.glow - dt);
    if (this.phase === 3 && this.orbit !== undefined && !this.trans3) {
      this.orbit += dt * 2.2;
      this.orbitHit = Math.max(0, (this.orbitHit || 0) - dt);
      for (let i = 0; i < 6; i++) {
        const a = this.orbit + (i / 6) * Math.PI * 2, sx = this.x + Math.cos(a) * 46, sy = this.originY() + Math.sin(a) * 32;
        if (!this.orbitHit && Math.hypot(p.x - sx, p.y - 14 - sy) < 10) { if (p.hurt(this.dmg * 0.55, sx, sy, c)) this.orbitHit = 0.5; }
      }
      this.reflCd -= dt;
      if (this.reflCd <= 0) { this.reflCd = 14; this.spawnReflections(c); }
    }
    if (this.common(dt, c, p)) return;
    this.cycle -= dt;
    if (this.glinting > 0) this.glinting -= dt;
    else if (this.cycle <= 0 && this.state === 'move') { this.glinting = 2.2; this.cycle = this.phase === 3 ? 5.5 : 7; sfx('freeze', 0.9); }
    this.reflecting = this.glinting > 0;
    // while it glints it throws off rings of light
    if (this.reflecting && !p.dead) {
      this.glintShot -= dt;
      if (this.glintShot <= 0) { this.glintShot = this.phase === 3 ? 0.55 : 0.75; this.ring(c, this.x, this.originY(), this.phase === 1 ? 10 : 14, 85, 0.45, LOOK.light, { off: this.age }); sfx('freeze', 0.3); }
    } else this.glintShot = 0.3;
    if (this.kal) { this.kal.t -= dt; if (this.kal.t <= -0.3) this.kal = null; }
    if (!p.dead && this.phase >= 2 && this.shards) {
      // the standing shards glow, then each fires a short fan at Santa
      this.shardT -= dt;
      if (this.shardT <= 0) {
        this.shardT = this.phase === 3 ? 3.2 : 3.8;
        for (const sh of this.shards) { sh.glow = 0.6; this.fan(c, sh.x, sh.y - 20, Math.atan2(p.y - 14 - (sh.y - 20), p.x - sh.x), 3, 0.4, 130, 0.5, LOOK.glass, { delay: 0.6 }); }
        sfx('freeze', 0.6);
      }
    }
    if (!p.dead && this.phase === 3) { this.kalT -= dt; if (this.kalT <= 0 && this.state === 'move') { this.kalT = 6; this.kaleido(c, p); } }
    if (this.phase === 2 && !this.split25 && this.hp / this.maxHp < 0.25) { this.split25 = true; this.spawnReflections(c); }
    if (p.dead) return;
    const d = this.distTo(p);
    if (this.state === 'slamUp') {
      this.st -= dt;
      if (this.st <= 0) {
        sfx('boom'); c.shake(6);
        c.ring(this.x, this.y, 56, '#ffffff', '#a9c4d8');
        c.burst(this.x, this.y - 30, ['#ffffff', '#a9c4d8', '#d4a84a'], 30, 120);
        if (d < 60) p.hurt(this.dmg * 1.4, this.x, this.y, c);
        // the slam throws glass: one ring, two in the final phase (they're offset, so weave)
        this.ring(c, this.x, this.y - 20, this.phase === 1 ? 10 : 16, 120, 0.55, LOOK.glass, { life: 2 });
        if (this.phase === 3) c.later(0.35, () => { if (!this.dead) this.ring(c, this.x, this.y - 20, 16, 95, 0.55, LOOK.glass, { life: 2.4, off: Math.PI / 16 }); });
        this.state = 'cracked'; this.st = 1.9; this.expose(c, 1.9); this.glinting = 0;
      }
      return;
    }
    if (this.state === 'cracked') { this.st -= dt; if (this.st <= 0) this.state = 'move'; return; }
    if (this.state === 'tele') {
      this.st -= dt;
      if (this.st <= 0) {
        const to = this.teleTo;
        c.burst(this.x, this.y - 30, ['#ffffff', '#bfe9ff'], 20, 80);
        this.x = to.x; this.y = to.y + 18;
        c.burst(this.x, this.y - 30, ['#ffffff', '#bfe9ff'], 20, 80);
        sfx('shatter', 0.5);
        // stepping out of the glass sprays shards (they hang a moment first)
        this.ring(c, this.x, this.y - 30, 14, 110, 0.5, LOOK.glass, { delay: 0.45, r0: 16, gap: Math.floor(Math.random() * 14), gapW: 3 });
        this.state = 'move';
      }
      return;
    }
    if (this.phase === 2) this.teleCd -= dt;
    if (this.phase === 2 && (this.state === 'move' || this.state === 'recover')) {
      if (this.teleCd <= 0 && this.shards.length) {
        const opts = this.shards.slice().sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y));
        this.teleTo = opts[0]; this.teleTo.glow = 0.9;
        this.state = 'tele'; this.st = 0.9; this.teleCd = this.phase === 3 ? 4.5 : 7; sfx('freeze');
        return;
      }
    }
    this.slamCd -= dt;
    if (this.slamCd <= 0 && d < 110 && this.state === 'move') { this.state = 'slamUp'; this.st = 0.9; this.slamCd = this.phase === 1 ? 7 : 5.5; sfx('warn'); return; }
    // Glass Spray: a fan of shards thrown at Santa from range
    this.sprayT -= dt;
    if (this.sprayT <= 0 && this.state === 'move') {
      this.sprayT = this.phase === 3 ? 2.2 : this.phase === 2 ? 2.6 : 3.0;
      this.volley(c, 0.4, () => { this.fan(c, this.x, this.originY(), this.angTo(p), this.phase === 1 ? 7 : 9, 1.0, 150, 0.55, LOOK.glass); sfx('shatter', 0.4); }, 'freeze');
    }
    if (this.melee(dt, p, c, 34, 0.5, 0.7, 1.0)) return;
    this.toward(p.x, p.y, this.phase === 3 ? 95 : this.phase === 2 ? 82 : 70, dt, c);
  }
  draw(ctx, cx, cy, t) {
    shadow(ctx, this.x - cx, this.y - cy, 18);
    this.drawOpen(ctx, cx, cy, t);
    this.meleeTell(ctx, cx, cy, 30);
    let yoff = 0;
    if (this.state === 'slamUp') {
      const p = 1 - this.st / 0.9;
      ringDots(ctx, this.x - cx, this.y - cy, 56 * (0.4 + 0.6 * p), `rgba(255,70,50,${0.35 + 0.55 * p})`, 48);
      yoff = -Math.round(p * 14);
    }
    if (this.state === 'tele') ctx.globalAlpha = Math.max(0.15, this.st / 0.9);
    const i = Math.floor(this.anim) % 2;
    const img = this.reflecting && this.flash <= 0 ? this.art.mirror.glint[i] : this.sprite(this.art.mirror, i);
    this.blit(ctx, img, cx, cy, yoff, this.state === 'windup' ? Math.round(Math.sin(t * 60)) : 0);
    ctx.globalAlpha = 1;
    if (this.state === 'cracked') {
      ctx.fillStyle = '#120c14';
      const x0 = Math.round(this.x - cx), y0 = Math.round(this.y - cy - 40);
      for (const [dx, dy] of [[-8, -10], [9, -6], [-4, 12], [10, 10], [0, -16]]) for (let k = 0; k <= 6; k++) ctx.fillRect(x0 + Math.round((dx * k) / 6), y0 + Math.round((dy * k) / 6), 1, 1);
    }
    if (this.reflecting) for (let k = 0; k < 4; k++) { const a = t * 3 + k * 1.57; ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(this.x - cx + Math.cos(a) * 26), Math.round(this.y - cy - 34 + Math.sin(a) * 30), 2, 2); }
    if (this.kal) {
      const img = this.art.mirror.glint[Math.floor(t * 8) % 2];
      ctx.globalAlpha = Math.max(0, Math.min(0.7, this.kal.t + 0.3));
      for (const [kx, ky] of this.kal.pts) ctx.drawImage(img, Math.round(kx - cx - img.width / 2), Math.round(ky - cy - img.height / 2));
      ctx.globalAlpha = 1;
    }
    if (this.telling > 0) for (let k = 0; k < 6; k++) { const a = t * 8 + k * 1.05; ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(this.x - cx + Math.cos(a) * 14), Math.round(this.originY() - cy + Math.sin(a) * 18), 2, 2); }
    if (this.phase === 3 && this.orbit !== undefined && !this.trans3) for (let i = 0; i < 6; i++) {
      const a = this.orbit + (i / 6) * Math.PI * 2, sx = Math.round(this.x - cx + Math.cos(a) * 46), sy = Math.round(this.originY() - cy + Math.sin(a) * 32);
      ctx.fillStyle = '#2a4a7a'; ctx.fillRect(sx - 3, sy - 4, 7, 9);
      ctx.fillStyle = '#a9c4d8'; ctx.fillRect(sx - 2, sy - 3, 5, 7);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 1, sy - 2, 1, 4);
    }
  }
}

/* ========================================================================= Laptop
   Phase 1: throws up pop-up windows (solid walls), and charges a beam: a red aiming line and a
   filling loading bar, then fire. Pop-ups block the beam, so they double as cover. After firing it
   overheats and vents steam: open to attack.
   Phase 2: blue screen. More pop-ups and cables, and a sweeping beam that rakes across the arena
   (its whole path is drawn first). Hide behind a window. */
class Laptop extends Boss {
  constructor(o) {
    super({ ...o, name: BOSS_INFO.laptop.name, r: 22 });
    this.hitRect = { w: 60, h: 50 };
    this.popT = 1.5; this.beamT = 3.5; this.mode = 'idle'; this.light = { h: 30, r: 80, cold: true }; this.wander = 0; this.beamLen = 420;
    this.spamT = 1.8; this.dlT = 2.5; this.coldShots = true; this.tint3 = '0,8,60'; this.blastCol = '90,140,255'; this.lift3Max = 10;
  }
  // Fatal Error: the whole screen glitches, code pours down it, and an error window swells open
  trans3Fx(c, dt, u) {
    this.tickS = (this.tickS || 0) - dt;
    if (this.tickS <= 0) { this.tickS = 0.08 + Math.random() * 0.2; sfx('beep', 0.15 + Math.random() * 0.4); }
    if (Math.random() < dt * 1.5) { sfx('crash', 0.3); c.shake(3); }
    if (Math.random() < dt * 30) c.parts.push({ x: this.x + (Math.random() - 0.5) * 60, y: this.y - 30, vx: (Math.random() - 0.5) * 80, vy: -60 - Math.random() * 60, life: 0.5, max: 0.5, c: Math.random() < 0.5 ? '#6dff8a' : '#ff5a5a', size: 2, grav: 120 });
  }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height, fr = Math.floor(t * 12);
    // pouring code
    for (let col = 0; col < Math.ceil(W / 12); col++) {
      const sp = 70 + ((col * 37) % 60), ph = (col * 53) % 200;
      for (let k = 0; k < 4; k++) {
        const yy = ((t * sp + ph + k * 70) % (H + 60)) - 30;
        if (yy > H * build + 40) continue;
        ctx.globalAlpha = (0.35 + 0.4 * (k === 0)) * vis;
        LOOK.packet(ctx, col * 12 + 6, Math.round(yy), { bit: (col + k + fr) & 1, red: u > 0.55 && (col + k) % 3 === 0 });
      }
    }
    ctx.globalAlpha = 1;
    // glitch bands tearing across the screen
    for (let k = 0; k < 7; k++) {
      const r = Math.sin((fr + 1) * 12.9898 + k * 78.233) * 43758.5453, f = r - Math.floor(r);
      const by = Math.floor(f * H), bh = 2 + Math.floor(f * 97) % 7, sh = (Math.floor(f * 991) % 30) - 15;
      ctx.fillStyle = ['rgba(255,60,60,', 'rgba(60,255,220,', 'rgba(60,90,255,', 'rgba(255,255,255,'][k % 4] + (0.22 * build * vis) + ')';
      ctx.fillRect(sh, by, W, bh);
    }
    // the error window
    const ew = Math.round(140 * Math.min(1, build * 1.3)), eh = Math.round(56 * Math.min(1, build * 1.3));
    if (ew > 10) {
      const ex = Math.round(x - ew / 2), ey = Math.max(52, Math.round(oy - 70 - eh / 2));
      ctx.fillStyle = `rgba(20,40,170,${0.95 * vis})`; ctx.fillRect(ex, ey, ew, eh);
      ctx.fillStyle = `rgba(232,240,255,${vis})`; ctx.fillRect(ex, ey, ew, 1); ctx.fillRect(ex, ey + eh - 1, ew, 1); ctx.fillRect(ex, ey, 1, eh); ctx.fillRect(ex + ew - 1, ey, 1, eh);
      ctx.fillStyle = `rgba(200,40,40,${vis})`; ctx.fillRect(ex + 1, ey + 1, ew - 2, 9);
      ctx.fillStyle = `rgba(255,255,255,${vis})`; ctx.fillRect(ex + ew - 9, ey + 3, 5, 1); ctx.fillRect(ex + ew - 7, ey + 2, 1, 3);
      if (ew > 120) {
        ctx.font = '8px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = `rgba(255,255,255,${vis})`;
        ctx.fillText(':(', Math.round(x), ey + 24);
        ctx.fillText(fr % 6 < 4 ? 'FATAL ERROR' : 'F4TAL 3RR0R', Math.round(x), ey + 40);
      }
    }
    // scanlines
    ctx.fillStyle = `rgba(0,0,0,${0.18 * build * vis})`;
    for (let yy = (fr % 2); yy < H; yy += 3) ctx.fillRect(0, yy, W, 1);
  }
  onPhase2(c) {
    this.popT = 0.5;
    for (const pp of this.popups(c)) pp.virus = this;
    for (let k = 0; k < 5; k++) {
      const pts = [this.arenaPoint(30), this.arenaPoint(30)];
      c.groundFx.push({ t: 1e9, draw: (ctx, cx, cy) => { ctx.fillStyle = '#1a1a22'; for (let i = 0; i <= 40; i++) { const u = i / 40; ctx.fillRect(Math.round(pts[0][0] + (pts[1][0] - pts[0][0]) * u - cx), Math.round(pts[0][1] + (pts[1][1] - pts[0][1]) * u + Math.sin(u * 9) * 6 - cy), 2, 2); } } });
    }
  }
  popups(c) { return c.enemies.filter((e) => e instanceof PopUp && e.summoner === this && !e.dead); }
  // phase 3, Fatal Error: every pop-up becomes a virus that spits sparks, and it sweeps two beams at once
  onPhase3(c) { for (const pp of this.popups(c)) pp.virus = this; this.popT = 0.5; this.beamT = 2; this.dlT = 2; }
  // the beam stops at the first pop-up window in its way
  traceBeam(c, ang) {
    const ox = this.x, oy = this.originY(), pops = this.popups(c);
    for (let i = 10; i < 420; i += 4) {
      const x = ox + Math.cos(ang) * i, y = oy + Math.sin(ang) * i + 16;
      const hit = pops.find((pp) => pp.contains(x, y));
      if (hit) return { len: i, block: hit };
    }
    return { len: 420, block: null };
  }
  beamHits(p, ang, len) {
    const ox = this.x, oy = this.originY(), dx = p.x - ox, dy = p.y - 14 - oy;
    const along = dx * Math.cos(ang) + dy * Math.sin(ang), across = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
    return along > 0 && along < len && across < 14;
  }
  update(dt, p, c) {
    if (this.common(dt, c, p)) return;
    if (p.dead) return;
    this.dir = p.x > this.x ? 'right' : 'left';
    this.popT -= dt;
    if (this.popT <= 0) {
      this.popT = this.phase === 2 ? 7 : 9;
      const alive = this.popups(c).length, want = this.phase === 2 ? 4 : 3;
      for (let k = 0; k < Math.min(want, 7 - alive); k++) {
        let pt = this.arenaPoint(50);
        for (let tries = 0; tries < 12 && (Math.hypot(pt[0] - p.x, pt[1] - p.y) < 60 || Math.hypot(pt[0] - this.x, pt[1] - this.y) < 60); tries++) pt = this.arenaPoint(50);
        c.enemies.push(new PopUp({ x: pt[0], y: pt[1], hp: Math.round(32 * this.minionScale), art: this.art, world: this.world, summoner: this, virus: this.phase >= 2 ? this : null }));
      }
      sfx('beep');
    }
    // Download: columns of data pour across the arena with a gap to stand in
    if (this.phase >= 2 && this.mode !== 'vent') {
      this.dlT -= dt;
      if (this.dlT <= 0) {
        this.dlT = this.phase === 3 ? 3.4 : 4.4;
        const g = 2 + Math.floor(Math.random() * 11);
        this.wall(c, Math.PI / 2, 15, g, 3.2, 95, 0.55, LOOK.packet, { delay: 0.7 });
        // in the final phase a second wall crosses it: a grid, two gaps to line up
        if (this.phase === 3) c.later(1.1, () => { if (!this.dead) { this.wall(c, Math.random() < 0.5 ? 0 : Math.PI, 15, 2 + Math.floor(Math.random() * 11), 3.2, 95, 0.55, LOOK.packet, { delay: 0.7, red: true }); sfx('warn', 0.6); } });
        sfx('warn', 0.7);
      }
    }
    if (this.mode === 'idle') {
      this.wander -= dt;
      if (this.wander <= 0) { this.wander = 2.5; this.goal = this.arenaPoint(70); }
      if (this.goal) this.toward(this.goal[0], this.goal[1], this.phase === 3 ? 80 : this.phase === 2 ? 70 : 60, dt, c);
      // Spam: three quick waves of junk mail
      this.spamT -= dt;
      if (this.spamT <= 0 && this.beamT > 1) {
        this.spamT = this.phase === 3 ? 2.2 : 2.8;
        this.volley(c, 0.4, () => {
          for (let k = 0; k < 3; k++) c.later(k * 0.22, () => { if (!this.dead && this.mode !== 'vent') { this.fan(c, this.x, this.originY(), this.angTo(p, 10) + (k - 1) * 0.15, this.phase === 1 ? 5 : 7, 1.0, 140, 0.5, LOOK.mail); sfx('beep', 0.3); } });
        }, 'beep');
      }
      this.beamT -= dt;
      if (this.beamT <= 0) {
        this.mode = 'charge'; this.ch = this.phase === 2 ? 1.4 : 1.6; this.chMax = this.ch;
        sfx('charge');
        if (this.phase >= 2) { const a0 = this.angTo(p, 10); this.arc = this.phase === 3 ? 1.7 : 2.2; this.sweepDir = Math.random() < 0.5 ? 1 : -1; this.sweepFrom = a0 - (this.sweepDir * this.arc) / 2; this.aim = this.sweepFrom; }
      }
    } else if (this.mode === 'charge') {
      this.ch -= dt;
      if (this.phase === 1 && this.ch > 0.55) this.aim = this.angTo(p, 10);
      if (this.ch <= 0.55 && !this.locked) { this.locked = true; sfx('warn'); }
      if (this.ch <= 0) { this.mode = 'fire'; this.fire = this.phase >= 2 ? 1.6 : 0.5; this.fireMax = this.fire; this.tick = 0; this.locked = false; c.shake(5); sfx('boom', 0.8); }
    } else if (this.mode === 'fire') {
      this.fire -= dt; this.tick -= dt;
      if (this.phase >= 2) this.aim = this.sweepFrom + this.sweepDir * this.arc * (1 - this.fire / this.fireMax);
      this.beams = (this.phase === 3 ? [this.aim, this.aim + Math.PI] : [this.aim]).map((a) => ({ a, ...this.traceBeam(c, a) }));
      if (this.tick <= 0) {
        this.tick = 0.15;
        for (const b of this.beams) {
          if (b.block) c.damage(b.block, 6, b.a, 0);
          if (this.beamHits(p, b.a, b.len)) p.hurt(this.dmg * (this.phase >= 2 ? 0.9 : 1.6), this.x, this.originY(), c);
        }
      }
      if (this.fire <= 0) { this.mode = 'vent'; this.st = this.phase === 3 ? 2.8 : 2.2; this.expose(c, this.st); sfx('dash', 1.5); }
    } else if (this.mode === 'vent') {
      this.st -= dt;
      if (Math.random() < dt * 20) c.parts.push({ x: this.x + (Math.random() - 0.5) * 50, y: this.y - 40, vx: (Math.random() - 0.5) * 10, vy: -30, life: 0.8, max: 0.8, c: 'rgba(220,225,235,0.6)', size: 2, grav: -10 });
      if (this.st <= 0) { this.mode = 'idle'; this.beamT = this.phase === 2 ? 3 : 4.5; }
    }
  }
  draw(ctx, cx, cy, t) {
    shadow(ctx, this.x - cx, this.y - cy, 28);
    this.drawOpen(ctx, cx, cy, t);
    const ox = this.x - cx, oy = this.originY() - cy;
    if (this.mode === 'charge') {
      const lock = this.ch <= 0.55;
      if (this.phase >= 2) {
        for (const off of this.phase === 3 ? [0, Math.PI] : [0])
          for (let k = 0; k <= 12; k++) dashLine(ctx, ox, oy, off + this.sweepFrom + this.sweepDir * this.arc * (k / 12), 420, k === 0 ? 'rgba(255,60,60,0.85)' : 'rgba(255,90,90,0.3)', 10);
      } else dashLine(ctx, ox, oy, this.aim, 420, lock ? 'rgba(255,60,60,0.9)' : 'rgba(255,90,90,0.35)');
    }
    let img;
    if (this.mode === 'charge') img = this.art.laptop.loading[Math.min(4, Math.floor((1 - this.ch / this.chMax) * 5))];
    else img = this.sprite(this.art.laptop, this.mode === 'fire' || this.phase === 2 ? 1 : 0);
    this.blit(ctx, img, cx, cy);
    if (this.telling > 0 && Math.floor(t * 14) % 2) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(Math.round(ox - 24), Math.round(this.y - cy - 47), 48, 28); }
    if (this.phase >= 2 && this.mode !== 'charge') { ctx.fillStyle = this.phase === 3 ? 'rgba(220,40,40,0.45)' : 'rgba(40,90,220,0.35)'; ctx.fillRect(Math.round(ox - 24), Math.round(this.y - cy - 47 - (this.lift3 || 0)), 48, 28); }
    if (this.mode === 'fire') for (const b of this.beams || []) {
      for (let i = 10; i < b.len; i += 2) {
        const x = Math.round(ox + Math.cos(b.a) * i), y = Math.round(oy + Math.sin(b.a) * i), w = 6 + Math.round(Math.sin(i * 0.3 + t * 50) * 2);
        ctx.fillStyle = this.phase === 3 ? 'rgba(255,110,110,0.8)' : 'rgba(127,233,255,0.8)'; ctx.fillRect(x - (w >> 1), y - (w >> 1), w, w);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }
}

/* ====================================================================== Sportscar
   Ice pillars stand around the arena (they also block Santa, so he can hide behind them).
   Phase 1: revs, aims (red line, horn), charges. Crashing into the arena wall stuns it;
   crashing into an ice pillar shatters it and stuns it for longer. Either way: open to attack.
   Phase 2: nitro. Faster charges, a shorter aim, and a trail of fire left on the snow. */
class Car extends Boss {
  constructor(o) {
    super({ ...o, name: BOSS_INFO.sportscar.name, r: 20 });
    this.hitRect = { w: 76, h: 30 };
    this.state = 'idle'; this.st = 1.4; this.light = { h: 16, r: 70 }; this.heading = 0; this.pillars = [];
    this.tint3 = '40,10,0'; this.blastCol = '255,138,42'; this.lift3Max = 0; this.drifts = 0;
  }
  // Overdrive: a giant speedometer revs into the red, the world streaks past, flames rise
  trans3Fx(c, dt, u) {
    this.tickS = (this.tickS || 0) - dt;
    if (this.tickS <= 0) { this.tickS = 0.55 - u * 0.4; sfx('dash', 0.6 + u * 0.8); }
    if (Math.random() < dt * 2) sfx('charge', 0.5);
    if (Math.random() < dt * 40) { const s2 = this.dir === 'right' ? -1 : 1; c.parts.push({ x: this.x + s2 * 38, y: this.y - 8, vx: s2 * (60 + Math.random() * 60), vy: -20 - Math.random() * 30, life: 0.5, max: 0.5, c: Math.random() < 0.4 ? '#ffd36b' : Math.random() < 0.5 ? '#ff8a2a' : 'rgba(120,120,130,0.8)', size: 2, grav: -30 }); }
    if (Math.random() < dt * 4) c.shake(2);
  }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    // the world streaking past
    for (let i = 0; i < 34; i++) {
      const yy = (i * 53) % H, len = 20 + (i * 31) % 40, xx = W - ((t * (500 + (i % 5) * 120) + i * 97) % (W + len + 40));
      ctx.fillStyle = `rgba(255,${200 - (i % 3) * 50},${120 - (i % 3) * 40},${0.45 * build * vis})`;
      ctx.fillRect(Math.round(xx), yy, len, 1);
    }
    // flames rising in a ring around the car
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, fx = Math.round(x + Math.cos(a) * 58), fy = Math.round(y + Math.sin(a) * 26);
      const h = Math.round((8 + 18 * build) * (0.6 + 0.4 * Math.sin(t * 18 + i * 1.7)));
      ctx.fillStyle = `rgba(216,67,43,${0.85 * vis})`; ctx.fillRect(fx - 3, fy - h, 6, h);
      ctx.fillStyle = `rgba(255,138,42,${0.9 * vis})`; ctx.fillRect(fx - 2, fy - h + 2, 4, h - 2);
      ctx.fillStyle = `rgba(255,211,107,${vis})`; ctx.fillRect(fx - 1, fy - Math.round(h * 0.5), 2, Math.round(h * 0.5));
    }
    // the speedometer, revving into the red
    const gx = Math.round(x), gy = Math.max(96, Math.round(oy - 54)), R = 40;
    ctx.fillStyle = `rgba(12,8,10,${0.85 * vis})`;
    for (let k = -R - 4; k <= 0; k++) { const w = Math.round(Math.sqrt(Math.max(0, (R + 4) ** 2 - k * k))); ctx.fillRect(gx - w, gy + k, w * 2, 1); }
    for (let i = 0; i <= 40; i++) {
      const a = Math.PI + (i / 40) * Math.PI, red = i > 30;
      ctx.fillStyle = red ? `rgba(255,60,40,${vis})` : `rgba(240,230,210,${vis})`;
      const tick = i % 5 === 0 ? 6 : 2;
      for (let r = R - tick; r <= R; r++) ctx.fillRect(Math.round(gx + Math.cos(a) * r), Math.round(gy + Math.sin(a) * r), 1, 1);
    }
    const ease = Math.min(1, u / 0.66), needle = Math.PI + Math.PI * (ease * ease * (3 - 2 * ease)) * 0.97 + (ease >= 1 ? Math.sin(t * 60) * 0.04 : 0);
    ctx.fillStyle = `rgba(255,90,40,${vis})`;
    for (let r = 0; r < R - 4; r++) ctx.fillRect(Math.round(gx + Math.cos(needle) * r), Math.round(gy + Math.sin(needle) * r), 2, 2);
    ctx.fillStyle = `rgba(240,230,210,${vis})`; ctx.fillRect(gx - 2, gy - 2, 5, 5);
    ctx.font = '8px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = ease >= 1 && Math.floor(t * 10) % 2 ? `rgba(255,60,40,${vis})` : `rgba(240,230,210,${vis})`;
    ctx.fillText(`${Math.floor(ease * 220)}`, gx, gy - 14);
  }
  setup(c) {
    for (let k = 0; k < 4; k++) {
      const [x, y] = this.arenaAt((k / 4) * Math.PI * 2 + Math.PI / 4, 0.55);
      const pl = { x, y, rect: { x0: x - 9, x1: x + 9, y0: y - 8, y1: y }, draw: (ctx, cx, cy) => {
        const sx = Math.round(x - cx), sy = Math.round(y - cy);
        shadow(ctx, sx, sy, 11);
        ctx.fillStyle = '#5b94cd'; ctx.fillRect(sx - 9, sy - 40, 18, 40);
        ctx.fillStyle = '#8ec5f0'; ctx.fillRect(sx - 7, sy - 40, 10, 40);
        ctx.fillStyle = '#d8eeff'; ctx.fillRect(sx - 5, sy - 38, 3, 30);
        ctx.fillStyle = '#f1f5fa'; ctx.fillRect(sx - 10, sy - 43, 20, 4);
        ctx.fillStyle = '#262a31'; ctx.fillRect(sx - 10, sy - 1, 20, 1);
      } };
      this.addProp(c, pl);
      this.pillars.push(pl);
    }
  }
  onPhase2() { this.state = 'idle'; this.st = 0.6; }
  // phase 3, Inferno: three charges back to back, and it bursts into flame when it shakes off a stun
  onPhase3() { this.state = 'idle'; this.st = 0.6; this.chain = 3; this.drifts = 1; }
  // Backfire: the exhaust coughs a fan of fire at Santa
  backfire(c, p) {
    this.volley(c, 0.35, () => {
      const n = this.phase === 1 ? 5 : 7;
      this.fan(c, this.x, this.y - 10, Math.atan2(p.y - this.y, p.x - this.x), n, 1.1, 150, 0.55, LOOK.fire);
      if (this.phase >= 2) c.later(0.25, () => { if (!this.dead) this.fan(c, this.x, this.y - 10, Math.atan2(p.y - this.y, p.x - this.x), n - 1, 1.0, 120, 0.55, LOOK.fire); });
      sfx('boom', 0.5);
    }, 'charge');
  }
  update(dt, p, c) {
    if (!this.pillars.length && !this.setupDone) { this.setupDone = true; this.setup(c); }
    if (this.common(dt, c, p)) return;
    if (p.dead) return;
    if (this.state === 'drift') {
      // Drift: it circles the arena at speed, sparks and fire spraying inward
      this.st -= dt; this.driftA += dt * 2.3 * this.driftDir;
      const R = this.arena.r * 0.62, tx = this.arena.x + Math.cos(this.driftA) * R, ty = this.arena.y + (Math.sin(this.driftA) * R) / 1.25;
      const dx = tx - this.x, dy = ty - this.y, L = Math.hypot(dx, dy) || 1;
      c.moveE(this, (dx / L) * Math.min(340, L * 8), (dy / L) * Math.min(340, L * 8), dt);
      this.dir = Math.cos(this.driftA + this.driftDir * Math.PI / 2) > 0 ? 'right' : 'left';
      this.anim += dt * 20;
      this.driftShot -= dt;
      if (this.driftShot <= 0) {
        this.driftShot = 0.26;
        this.fan(c, this.x, this.y - 10, Math.atan2(p.y - this.y, p.x - this.x), 3, 0.5, 135, 0.5, Math.random() < 0.5 ? LOOK.fire : LOOK.nut);
        sfx('dash', 0.25);
      }
      if (Math.random() < dt * 30) c.parts.push({ x: this.x, y: this.y - 2, vx: (Math.random() - 0.5) * 30, vy: -10, life: 0.6, max: 0.6, c: 'rgba(200,200,210,0.7)', size: 2, grav: -10 });
      if (!this.hitPlayer && Math.abs(p.x - this.x) < 36 && Math.abs(p.y - this.y) < 14) this.hitPlayer = p.hurt(this.dmg * 1.2, this.x, this.y, c);
      if (this.st <= 0) { this.state = 'stunned'; this.st = 2.2; this.expose(c, 2.2); sfx('crash', 0.7); c.burst(this.x, this.y - 10, ['#ffe066', '#ffffff'], 20, 90); }
      return;
    }
    if (this.state === 'idle') {
      if (!this.fired) { this.fired = true; this.backfire(c, p); }
      this.st -= dt;
      this.dir = p.x > this.x ? 'right' : 'left';
      if (Math.random() < dt * 8) c.parts.push({ x: this.x + (this.dir === 'right' ? -40 : 40), y: this.y - 6, vx: (this.dir === 'right' ? -1 : 1) * 20, vy: -10, life: 0.6, max: 0.6, c: 'rgba(160,160,170,0.6)', size: 2, grav: -10 });
      if (this.st <= 0) {
        this.fired = false;
        if (this.phase === 3 && this.drifts > 0 && Math.random() < 0.45) {
          this.drifts = 0; this.state = 'drift'; this.st = 3.2; this.driftShot = 0.6; this.hitPlayer = false;
          this.driftA = Math.atan2((this.y - this.arena.y) * 1.25, this.x - this.arena.x); this.driftDir = Math.random() < 0.5 ? 1 : -1;
          sfx('warn'); sfx('dash', 1.4);
        } else { this.state = 'aim'; this.st = this.phase === 3 ? 0.6 : this.phase === 2 ? 0.7 : 0.95; sfx('charge'); this.honked = false; }
      }
    } else if (this.state === 'aim') {
      this.st -= dt;
      if (this.st > 0.3) this.heading = Math.atan2(p.y - this.y, p.x - this.x);
      else if (!this.honked) { this.honked = true; sfx('warn'); }
      this.dir = Math.cos(this.heading) > 0 ? 'right' : 'left';
      if (this.st <= 0) { this.state = 'charge'; this.hitPlayer = false; this.chargeT = 0; this.fireT = 0; sfx('dash', 1.6); }
    } else if (this.state === 'charge') {
      this.chargeT += dt;
      const sp = this.phase === 3 ? 460 : this.phase === 2 ? 430 : 360, ox = this.x, oy = this.y;
      c.moveE(this, Math.cos(this.heading) * sp, Math.sin(this.heading) * sp, dt);
      this.anim += dt * 20;
      if (this.phase >= 2) {
        this.nutT = (this.nutT || 0) - dt;
        if (this.nutT <= 0 && this.chargeT > 0.08) {
          // bolts and nuts flung off both sides
          this.nutT = this.phase === 3 ? 0.11 : 0.15;
          for (const sd of [-1, 1]) this.shot(c, this.x, this.y - 10, this.heading + sd * (Math.PI / 2 + (Math.random() - 0.5) * 0.4), 75, 0.45, LOOK.nut, { life: 1.7, accel: -25 });
        }
        this.fireT -= dt;
        if (this.fireT <= 0) {
          this.fireT = 0.05;
          const fdmg = Math.max(2, Math.round(this.dmg * 0.3)), fx = this.x - Math.cos(this.heading) * 34, fy = this.y;
          c.groundFx.push({ x: fx, y: fy, t: this.phase === 3 ? 3.6 : 2.6, max: 2.6, tick: 0,
            update(dt2, pl, cc, g) { if (Math.hypot(pl.x - g.x, (pl.y - g.y) * 1.5) < 11) { g.tick -= dt2; if (g.tick <= 0) { g.tick = 0.6; pl.hurt(fdmg, g.x, g.y, cc); } } },
            draw(ctx, cx, cy, t, g) {
              const a = Math.min(1, g.t), h = 4 + Math.round(Math.sin(t * 20 + g.x) * 2);
              ctx.fillStyle = `rgba(40,20,10,${0.4 * a})`; ctx.fillRect(Math.round(g.x - cx - 6), Math.round(g.y - cy - 1), 12, 3);
              ctx.fillStyle = `rgba(255,138,42,${a})`; ctx.fillRect(Math.round(g.x - cx - 3), Math.round(g.y - cy - h - 2), 6, h);
              ctx.fillStyle = `rgba(255,211,107,${a})`; ctx.fillRect(Math.round(g.x - cx - 1), Math.round(g.y - cy - h), 2, h - 2);
            } });
        }
      }
      if (!this.hitPlayer && Math.abs(p.x - this.x) < 40 && Math.abs(p.y - this.y) < 16) {
        this.hitPlayer = p.hurt(this.dmg * 1.6, this.x, this.y, c);
        if (this.hitPlayer) { p.vx += Math.cos(this.heading) * 320; p.vy += Math.sin(this.heading) * 320; }
      }
      // crash into a pillar (it shatters) or into the arena wall
      const fx = this.x + Math.cos(this.heading) * 36, fy = this.y + Math.sin(this.heading) * 8;
      const pil = this.pillars.find((q) => Math.hypot(q.x - fx, (q.y - fy) * 1.3) < 20);
      const stuck = Math.hypot(this.x - ox, this.y - oy) < sp * dt * 0.3;
      const crashed = pil || (stuck && this.chargeT > 0.1) || !this.inArena(this.x, this.y, 18) || this.chargeT > 2.6;
      if (crashed && !pil && this.phase === 3 && (this.chain ?? 3) > 1) {
        // in phase 3 it skids off the wall and goes again (a pillar still stops it cold)
        this.chain = (this.chain ?? 3) - 1;
        this.state = 'aim'; this.st = 0.5; this.honked = false;
        c.burst(fx, this.y - 10, ['#ffe066', '#ff8a2a'], 16, 90); c.shake(4); sfx('crash', 0.6);
      } else if (crashed) {
        this.chain = 3;
        let stun = 2.2;
        if (pil) {
          stun = 3.6;
          this.removeProp(c, pil); this.pillars = this.pillars.filter((q) => q !== pil);
          c.burst(pil.x, pil.y - 20, ['#d8eeff', '#8ec5f0', '#ffffff'], 40, 140);
          sfx('shatter', 1.4);
        }
        this.state = 'stunned'; this.st = stun; this.expose(c, stun);
        c.burst(fx, this.y - 10, ['#ffe066', '#ffffff', '#ff8a2a'], 30, 120);
        this.ring(c, this.x, this.y - 10, this.phase === 1 ? 10 : 14, 115, 0.5, LOOK.nut, { life: 1.4, accel: -40 });
        c.shake(8); sfx('crash');
      }
    } else if (this.state === 'stunned') {
      this.st -= dt;
      if (this.st <= 0) {
        if (this.phase === 3) { this.state = 'flare'; this.st = 0.75; sfx('warn'); this.drifts = 1; }
        else { this.state = 'idle'; this.st = this.phase === 2 ? 0.7 : 1.0; }
      }
    } else if (this.state === 'flare') {
      this.st -= dt;
      if (this.st <= 0) {
        c.ring(this.x, this.y, 66, '#ff8a2a', '#ffd36b'); c.burst(this.x, this.y - 10, ['#ff8a2a', '#ffd36b', '#d8432b'], 40, 140); c.shake(6); sfx('boom');
        if (Math.hypot(p.x - this.x, (p.y - this.y) * 1.2) < 68) p.hurt(this.dmg * 1.2, this.x, this.y, c);
        this.ring(c, this.x, this.y - 10, 18, 120, 0.55, LOOK.fire, { off: Math.random() });
        this.state = 'idle'; this.st = 0.9;
      }
    }
  }
  draw(ctx, cx, cy, t, c) {
    shadow(ctx, this.x - cx, this.y - cy, 36);
    this.drawOpen(ctx, cx, cy, t);
    if (this.state === 'aim') dashLine(ctx, this.x - cx, this.y - cy - 8, this.heading, 380, this.st <= 0.3 ? 'rgba(255,50,50,0.95)' : 'rgba(255,60,60,0.45)', 7, 3);
    if (this.state === 'drift') for (let k = 0; k < 2; k++) ringDots(ctx, this.x - cx, this.y - cy, 30 + k * 6, 'rgba(255,200,120,0.25)', 24, 1, 0.4);
    if (this.state === 'flare') ringDots(ctx, this.x - cx, this.y - cy, 66 * (1 - this.st / 0.75) + 10, 'rgba(255,90,40,0.85)', 56, 3, 0.8);
    if (this.phase === 3 && !this.trans3 && Math.random() < 0.5) c.parts.push({ x: this.x + (Math.random() - 0.5) * 60, y: this.y - 20 - Math.random() * 10, vx: 0, vy: -30, life: 0.4, max: 0.4, c: Math.random() < 0.5 ? '#ff8a2a' : '#ffd36b', size: 2, grav: -20 });
    const img = this.sprite(this.art.car, this.state === 'aim' && Math.floor(t * 10) % 2 ? 2 : Math.floor(this.anim) % 2);
    this.blit(ctx, img, cx, cy, 0, this.state === 'idle' || this.state === 'aim' ? Math.round(Math.sin(t * 50)) : 0);
    if (this.state === 'charge') {
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      for (let k = 0; k < 6; k++) { const yy = this.y - cy - 4 - k * 5, xx = this.x - cx - Math.cos(this.heading) * (46 + ((k * 13 + t * 300) % 30)); ctx.fillRect(Math.round(xx), Math.round(yy), 10, 1); }
      if (this.phase === 2) { ctx.fillStyle = Math.floor(t * 20) % 2 ? '#ff8a2a' : '#7fe9ff'; ctx.fillRect(Math.round(this.x - cx - Math.cos(this.heading) * 46) - 3, Math.round(this.y - cy - 10), 6, 4); }
    }
  }
}

/* ====================================================================== Chocolate
   Phase 1: oozes after Santa leaving sticky puddles, slams up close (red ring), and every few
   seconds crouches and leaps at Santa (its shadow marks the landing). After landing it is stuck in
   the snow: wide open. Chunks break off at two-thirds and one-third health.
   Phase 2: it melts. Bigger puddles, and a Cocoa Wave: a ring that rolls outward. Roll or dash
   through it (you can't be hurt mid-roll). */
class Choco extends Boss {
  constructor(o) {
    super({ ...o, name: BOSS_INFO.chocolate.name, r: 20 });
    this.hitRect = { w: 44, h: 54 };
    this.puddleT = 1; this.splits = [0.66, 0.33]; this.leapCd = 4; this.waveCd = 3;
    this.spitT = 2.5; this.fountCd = 4; this.tint3 = '30,12,4'; this.blastCol = '201,122,58'; this.lift3Max = 0;
  }
  // Meltdown: chocolate pours down the screen, a pool spreads beneath it, and it boils and swells
  trans3Fx(c, dt, u) {
    this.scale3 = 1 + 0.25 * Math.min(1, u * 1.4);
    if (!this.pool3) {
      // a pool of molten chocolate spreading over the snow, under everything
      this.pool3 = true; const b = this;
      c.groundFx.push({ x: this.x, y: this.y, t: 4.6, max: 4.6, draw(ctx, cx, cy, t, g) {
        const u2 = 1 - g.t / g.max, build = Math.min(1, u2 * 1.6), vis = Math.min(1, g.t / 1.2), pr = 20 + 110 * build, x = g.x - cx, y = g.y - cy;
        ellipseFill(ctx, x, y, pr, pr * 0.42, `rgba(58,30,14,${0.85 * vis})`);
        ellipseFill(ctx, x, y - 1, pr * 0.8, pr * 0.32, `rgba(107,58,31,${0.85 * vis})`);
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + t * 0.4; ctx.fillStyle = `rgba(201,165,74,${0.5 * vis})`; ctx.fillRect(Math.round(x + Math.cos(a) * pr * 0.6), Math.round(y + Math.sin(a) * pr * 0.25), 4, 1); }
      } });
    }
    this.tickS = (this.tickS || 0) - dt;
    if (this.tickS <= 0) { this.tickS = 0.35 + Math.random() * 0.3; sfx('boom', 0.25 + u * 0.3); }
    if (Math.random() < dt * 40) { const a = Math.random() * Math.PI * 2, r = Math.random() * 40; c.parts.push({ x: this.x + Math.cos(a) * r, y: this.y + Math.sin(a) * r * 0.5, vx: (Math.random() - 0.5) * 50, vy: -60 - Math.random() * 80, life: 0.7, max: 0.7, c: Math.random() < 0.6 ? '#6b3a1f' : '#c9a54a', size: 2, grav: 260 }); }
  }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    // bubbles boiling up and popping
    for (let i = 0; i < 14; i++) {
      const ph = (t * 0.9 + i * 0.137) % 1, a = i * 2.4, r = (i * 17) % 60;
      const bx = Math.round(x + Math.cos(a) * r), by = Math.round(y + Math.sin(a) * r * 0.4 - ph * 10), br = Math.round(1 + ph * 5);
      ctx.fillStyle = ph > 0.85 ? `rgba(201,165,74,${vis})` : `rgba(138,80,48,${vis})`;
      for (let k = 0; k < 12; k++) { const q = (k / 12) * Math.PI * 2; ctx.fillRect(Math.round(bx + Math.cos(q) * br), Math.round(by + Math.sin(q) * br * 0.8), 1, 1); }
    }
    // chocolate pouring down from the top of the screen
    const n = Math.ceil(W / 16);
    for (let i = 0; i < n; i++) {
      const dx = i * 16 + ((i * 7) % 9), len = Math.round(build * (20 + ((i * 53) % 110))) + Math.round(Math.sin(t * 2 + i) * 3), w = 3 + (i % 3) * 2;
      if (len <= 0) continue;
      ctx.fillStyle = `rgba(58,30,14,${0.95 * vis})`; ctx.fillRect(dx - 1, 0, w + 2, len + 1);
      ctx.fillStyle = `rgba(107,58,31,${vis})`; ctx.fillRect(dx, 0, w, len);
      ctx.fillStyle = `rgba(160,100,60,${vis})`; ctx.fillRect(dx + 1, 0, 1, len - 2);
      ellipseFill(ctx, dx + w / 2, len, w / 2 + 1, w / 2 + 1, `rgba(107,58,31,${vis})`);
      // drops falling from the longest drips
      if (i % 3 === 0) { const fy = len + ((t * 120 + i * 40) % Math.max(1, H - len)); ctx.fillStyle = `rgba(107,58,31,${vis})`; ctx.fillRect(dx + 1, Math.round(fy), 2, 3); }
    }
    ctx.fillStyle = `rgba(58,30,14,${0.95 * vis})`; ctx.fillRect(0, 0, W, Math.round(4 + 6 * build));
  }
  // Spit: globs lobbed high into the air; their shadows show where they'll land
  spit(c, p, n, spread) {
    const spots = [[p.x, p.y]];
    for (let k = 1; k < n; k++) { const a = Math.random() * Math.PI * 2, r = 26 + Math.random() * spread; spots.push([p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.7]); }
    this.skyDrop(c, spots, { r: 16, t: 1.2, mul: 0.75, img: LOOK.blob, color: '255,120,60', bits: ['#6b3a1f', '#c9a54a'], snd: 'land', after: (x, y) => { const ox = this.x, oy = this.y; this.x = x; this.y = y; this.puddle(c, 14); this.x = ox; this.y = oy; } });
    sfx('swing', 0.8);
  }
  onPhase2() { this.lift = 0; this.waveCd = 1.5; }
  // phase 3, Molten: it swells, leaps three times in a row, and sends waves in pairs
  onPhase3() { this.lift = 0; this.scale3 = 1.25; this.hitRect = { w: 54, h: 66 }; this.chain = 3; this.waveCd = 2; this.leapCd = 1.5; this.fountCd = 4; }
  puddle(c, r) {
    const dmg = Math.max(2, Math.round(this.dmg * 0.18));
    c.groundFx.push({
      x: this.x, y: this.y, r, t: 7, max: 7, tick: 0,
      update(dt2, pl, cc, g) { if (Math.hypot(pl.x - g.x, (pl.y - g.y) * 1.4) < g.r) { pl.slowT = 0.3; g.tick -= dt2; if (g.tick <= 0) { g.tick = 0.8; pl.hurt(dmg, g.x, g.y - 30, cc); } } },
      draw(ctx, cx, cy, t, g) {
        const a = Math.min(1, g.t / 1.5) * 0.85;
        ellipseFill(ctx, g.x - cx, g.y - cy, g.r, g.r / 1.4, `rgba(78,41,20,${a})`);
        ctx.fillStyle = `rgba(138,80,48,${a})`; ctx.fillRect(Math.round(g.x - cx - g.r * 0.4), Math.round(g.y - cy - 3), Math.round(g.r * 0.5), 1);
      },
    });
  }
  update(dt, p, c) {
    if (this.common(dt, c, p)) return;
    this.puddleT -= dt;
    if (this.puddleT <= 0 && this.state !== 'air') { this.puddleT = this.phase === 3 ? 0.7 : this.phase === 2 ? 0.9 : 1.3; this.puddle(c, this.phase === 3 ? 34 : this.phase === 2 ? 30 : 22); }
    while (this.splits.length && this.hp / this.maxHp < this.splits[0]) {
      this.splits.shift();
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        c.enemies.push(new Chaser({ x: this.x + Math.cos(a) * 26, y: this.y + Math.sin(a) * 16, hp: Math.round(55 * this.minionScale), dmg: Math.round(this.dmg * 0.5), speed: 66, name: 'Chocolate Chunk', xp: 6, look: this.art.chocoSmall, summoner: this }));
      }
      c.burst(this.x, this.y - 24, ['#6b3a1f', '#8a5030', '#c9a54a'], 30, 110);
      sfx('crash', 0.7);
    }
    if (p.dead) return;
    const d = this.distTo(p);
    switch (this.state) {
      case 'crouch':
        this.st -= dt;
        if (this.st <= 0) { this.state = 'air'; this.st = this.airMax = this.phase === 3 ? 0.75 : 0.9; this.from = [this.x, this.y]; }
        return;
      case 'air': {
        this.st -= dt;
        const u = 1 - this.st / this.airMax;
        this.x = this.from[0] + (this.leapTo[0] - this.from[0]) * u;
        this.y = this.from[1] + (this.leapTo[1] - this.from[1]) * u;
        this.lift = Math.sin(u * Math.PI) * 70;
        if (this.st <= 0) {
          this.lift = 0; sfx('boom', 1.3); c.shake(8);
          c.ring(this.x, this.y, 50, '#8a5030', '#c9a54a');
          if (this.distTo(p) < 52) p.hurt(this.dmg * 1.5, this.x, this.y, c);
          this.puddle(c, 34);
          // the splash: globs burst outward from the landing
          this.ring(c, this.x, this.y - 12, this.phase === 1 ? 12 : 16, 125, 0.5, LOOK.blob, { life: 1.6, accel: -45, off: Math.random() });
          if (this.phase === 3 && (this.chain ?? 3) > 1) { this.chain = (this.chain ?? 3) - 1; this.state = 'crouch'; this.st = 0.45; this.leapTo = [p.x, p.y]; sfx('warn'); }
          else { this.chain = 3; const stuck = this.phase === 3 ? 2.4 : 1.7; this.state = 'stuck'; this.st = stuck; this.expose(c, stuck); }
        }
        return;
      }
      case 'stuck': this.st -= dt; if (this.st <= 0) this.state = 'move'; return;
      case 'fountTell': this.st -= dt; if (this.st <= 0) { this.state = 'fountain'; this.st = this.phase === 3 ? 3 : 2.4; this.fA = Math.random() * 6; this.fTick = 0; } return;
      case 'fountain': {
        // Fudge Fountain: it spins out arms of chocolate; walk around with the gaps
        this.st -= dt; this.fA += dt * (this.phase === 3 ? 1.9 : 1.6); this.fTick -= dt;
        if (this.fTick <= 0) {
          this.fTick = 0.13;
          const arms = this.phase === 3 ? 4 : 3;
          for (let k = 0; k < arms; k++) this.shot(c, this.x, this.y - 30, this.fA + (k / arms) * Math.PI * 2, 90, 0.5, LOOK.blob, { life: 3 });
          sfx('swing', 0.2);
        }
        if (this.st <= 0) { this.state = 'stuck'; this.st = 1.8; this.expose(c, 1.8); }
        return;
      }
      case 'inflate':
        this.st -= dt;
        if (this.st <= 0) {
          this.state = 'recover'; this.st = 1.2; this.waves = this.waves || []; this.waves.push({ r: 12, hit: false }); sfx('boom', 0.8); this.expose(c, 1.2);
          if (this.phase === 3) c.later(0.6, () => { if (!this.dead) { this.waves.push({ r: 12, hit: false }); sfx('boom', 0.6); } });
        }
        return;
      default: break;
    }
    for (const w of this.waves || []) {
      w.r += 140 * dt;
      if (!w.hit && Math.abs(Math.hypot(p.x - this.x, (p.y - this.y) * 1.25) - w.r) < 9) w.hit = p.hurt(this.dmg * 0.9, this.x, this.y, c);
    }
    this.waves = (this.waves || []).filter((w) => w.r < 230);
    this.leapCd -= dt; this.waveCd -= dt; this.spitT -= dt; this.fountCd -= dt;
    if (this.spitT <= 0) {
      this.spitT = this.phase === 3 ? 2.6 : this.phase === 2 ? 3.4 : 4.2;
      this.spit(c, p, this.phase === 3 ? 10 : this.phase === 2 ? 6 : 4, this.phase === 3 ? 110 : 70);
    }
    if (this.phase >= 2 && this.fountCd <= 0 && this.state === 'move' && this.leapCd > 1) { this.state = 'fountTell'; this.st = 0.7; this.fountCd = this.phase === 3 ? 8 : 10; sfx('warn'); return; }
    if (this.state === 'move' || this.state === 'recover') {
      if (this.leapCd <= 0) { this.state = 'crouch'; this.st = this.phase === 3 ? 0.45 : 0.6; this.leapTo = [p.x, p.y]; this.leapCd = this.phase === 3 ? 7 : this.phase === 2 ? 5 : 6.5; sfx('warn'); return; }
      if (this.phase >= 2 && this.waveCd <= 0) { this.state = 'inflate'; this.st = 0.7; this.waveCd = this.phase === 3 ? 5.5 : 7; sfx('warn'); return; }
    }
    if (this.melee(dt, p, c, 36, 0.6, 0.9, 1.2, 42)) return;
    this.toward(p.x, p.y, this.phase === 3 ? 88 : this.phase === 2 ? 76 : 66, dt, c);
  }
  draw(ctx, cx, cy, t) {
    if (this.state === 'air' || this.state === 'crouch') {
      const tx = this.leapTo[0] - cx, ty = this.leapTo[1] - cy, u = this.state === 'air' ? 1 - this.st / this.airMax : 0;
      ellipseFill(ctx, tx, ty, 14 + 34 * u, (14 + 34 * u) * 0.5, `rgba(120,20,20,${0.25 + 0.35 * u})`);
      ringDots(ctx, tx, ty, 50, 'rgba(255,70,50,0.7)', 40, 2, 0.5);
    }
    for (const w of this.waves || []) ringDots(ctx, this.x - cx, this.y - cy, w.r, 'rgba(110,58,30,0.95)', 80, 3, 0.8);
    shadow(ctx, this.x - cx, this.y - cy, 22);
    this.drawOpen(ctx, cx, cy, t);
    this.meleeTell(ctx, cx, cy, 42);
    const squash = this.state === 'crouch' || this.state === 'inflate' || this.state === 'fountTell' ? Math.round(Math.sin(t * 40) * 2) : 0;
    this.blit(ctx, this.sprite(this.art.choco, Math.floor(this.anim) % 2), cx, cy, -Math.round(this.lift || 0) + (this.state === 'crouch' ? 3 : 0), squash);
  }
}

/* ========================================================================== Money
   Gold coin piles are heaped around the arena.
   Phase 1: coin rain (shadows mark every landing spot), a fan of coins (the sack glows and jingles
   first), and hired coal elves.
   Phase 2: Gold Rush. It sucks Santa toward it (swirling lines, dash away!), then bursts a ring of
   coins with a gap in it, and slumps empty and open to attack. */
class Money extends Boss {
  constructor(o) {
    super({ ...o, name: BOSS_INFO.money.name, r: 20 });
    this.hitRect = { w: 46, h: 54, lift: 8 };
    this.rainT = 2; this.fanT = 3; this.rushT = 4; this.light = { h: 30, r: 70 };
    this.billT = 2; this.jackT = 4; this.tint3 = '36,26,0'; this.blastCol = '240,201,78'; this.lift3Max = 26;
  }
  // phase 3, Gold Fever: gold everywhere, a stronger pull, two coin rings, and more hired help
  callCount() { return this.rage.count + (this.phase === 3 ? 1 : 0); }
  onPhase3() { this.rushT = 2.5; this.rallyT = 1.5; this.rainT = 1.5; this.jackT = 3; }
  // Jackpot: a slot machine spins above it, coins shower down the screen, gold rays turn behind it
  trans3Fx(c, dt, u) {
    this.tickS = (this.tickS || 0) - dt;
    if (this.tickS <= 0) { this.tickS = 0.09; if (u < 0.72) sfx('click', 0.3); }
    for (const [k, at] of [[0, 0.45], [1, 0.58], [2, 0.71]]) if (u >= at && !(this.reelStop & (1 << k))) { this.reelStop = (this.reelStop || 0) | (1 << k); sfx('coin', 1); c.shake(2); }
    if (Math.random() < dt * 30) c.parts.push({ x: this.x + (Math.random() - 0.5) * 30, y: this.originY() - 20, vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 80, life: 0.9, max: 0.9, c: Math.random() < 0.6 ? '#f0c94e' : '#ffffff', size: 2, grav: 240 });
  }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    // golden rays turning behind it
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t * 0.5, a2 = a + 0.1, L = 60 + 300 * build;
      ctx.fillStyle = `rgba(240,201,78,${0.07 * build * vis})`;
      ctx.beginPath(); ctx.moveTo(x, oy); ctx.lineTo(x + Math.cos(a) * L, oy + Math.sin(a) * L); ctx.lineTo(x + Math.cos(a2) * L, oy + Math.sin(a2) * L); ctx.fill();
    }
    // a shower of coins from the top of the screen
    for (let i = 0; i < 46; i++) {
      const cx2 = (i * 71) % W, sp = 90 + (i * 13) % 80, yy = ((t * sp + i * 57) % (H + 20)) - 10;
      if (yy > H * Math.min(1, build * 1.4)) continue;
      ctx.globalAlpha = vis;
      if (Math.floor(t * 8 + i) % 3) ctx.drawImage(this.art.coin, cx2 - 4, Math.round(yy) - 4);
      else { ctx.fillStyle = '#c9a54a'; ctx.fillRect(cx2 - 1, Math.round(yy) - 4, 2, 8); }
    }
    ctx.globalAlpha = 1;
    // the slot machine
    const bw = 78, bh = 30, bx = Math.round(W / 2 - bw / 2), by = Math.round(H - 64);
    ctx.fillStyle = `rgba(120,20,20,${vis})`; ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
    ctx.fillStyle = `rgba(240,201,78,${vis})`; ctx.fillRect(bx - 3, by - 3, bw + 6, 1); ctx.fillRect(bx - 3, by + bh + 2, bw + 6, 1);
    for (let i = 0; i < 10; i++) { const on = (Math.floor(t * 10) + i) % 2; ctx.fillStyle = on ? `rgba(255,240,170,${vis})` : `rgba(200,120,40,${vis})`; ctx.fillRect(bx - 2 + i * 9, by - 7, 3, 3); ctx.fillRect(bx - 2 + i * 9, by + bh + 4, 3, 3); }
    const syms = ['$', '7', '$', 'X', '7', '$'];
    ctx.font = '8px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let k = 0; k < 3; k++) {
      const rx = bx + 4 + k * 25, stopped = (this.reelStop || 0) & (1 << k);
      ctx.fillStyle = `rgba(248,244,232,${vis})`; ctx.fillRect(rx, by + 2, 20, bh - 4);
      if (stopped) { ctx.fillStyle = `rgba(30,120,40,${vis})`; ctx.fillText('$', rx + 10, by + bh / 2 + 1); }
      else for (let j = -1; j <= 1; j++) {
        const off = ((t * 140 + k * 13) % 12), sy = by + bh / 2 + j * 12 + off - 6;
        if (sy < by + 4 || sy > by + bh - 4) continue;
        ctx.fillStyle = `rgba(${j ? '120,40,40' : '30,30,30'},${vis})`;
        ctx.fillText(syms[(Math.floor(t * 12) + j + k * 2 + 6) % syms.length], rx + 10, Math.round(sy));
      }
    }
    if ((this.reelStop || 0) === 7) {
      ctx.fillStyle = Math.floor(t * 12) % 2 ? `rgba(255,240,170,${vis})` : `rgba(240,201,78,${vis})`;
      ctx.fillText('JACKPOT', Math.round(W / 2), by - 16);
    }
  }
  // Paper bills that flutter side to side as they fly
  bills(c, p) {
    const n = this.phase === 1 ? 4 : 6, aim = this.angTo(p);
    for (let i = 0; i < n; i++) this.shot(c, this.x, this.originY(), aim + (i / (n - 1) - 0.5) * 1.3, 95, 0.5, LOOK.bill, { wave: [16, 5, i * 1.3], life: 3.6 });
    sfx('swing', 0.6);
  }
  setup(c) {
    for (let k = 0; k < 5; k++) {
      const [x, y] = this.arenaAt((k / 5) * Math.PI * 2 + 0.3, 0.8);
      this.addProp(c, { x, y, draw: (ctx, cx, cy) => {
        const sx = Math.round(x - cx), sy = Math.round(y - cy);
        ellipseFill(ctx, sx, sy - 3, 13, 5, '#c9a54a');
        ellipseFill(ctx, sx, sy - 6, 9, 4, '#f0c94e');
        ellipseFill(ctx, sx, sy - 9, 5, 3, '#f0dc8a');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 3, sy - 10, 2, 1);
      } });
    }
  }
  update(dt, p, c) {
    if (!this.setupDone) { this.setupDone = true; this.setup(c); }
    if (this.common(dt, c, p)) return;
    this.anim += dt * 3;
    if (p.dead) return;
    const d = this.distTo(p), a = Math.atan2(p.y - this.y, p.x - this.x);
    if (this.state === 'vacuum') {
      this.st -= dt;
      const pull = this.phase === 3 ? 175 : 130;
      p.vx -= Math.cos(a) * pull * dt * 4; p.vy -= Math.sin(a) * pull * dt * 4;
      if (this.st <= 0.6 && !this.novaTold) { this.novaTold = true; this.gap = Math.floor(Math.random() * 20); this.gap2 = (this.gap + 10) % 20; sfx('warn'); }
      if (this.st <= 0) {
        const ring = (gap, speed) => {
          this.ring(c, this.x, this.originY(), 24, speed, 0.7, coinLook(this.art), { kind: 'coin', life: 2.6, gap: Math.round(gap * 1.2), gapW: 4 });
        };
        ring(this.gap, 140);
        if (this.phase === 3) { const g2 = this.gap2; c.later(0.5, () => { if (!this.dead) { ring(g2, 115); sfx('coin'); } }); }
        sfx('boom', 0.8); c.shake(5);
        this.state = 'empty'; this.st = 2.6; this.expose(c, 2.6); this.novaTold = false;
      }
      return;
    }
    if (this.state === 'empty') { this.st -= dt; if (this.st <= 0) this.state = 'move'; return; }
    if (this.state === 'jackTell') { this.st -= dt; if (this.st <= 0) { this.state = 'jackpot'; this.st = 2.8; this.jA = this.angTo(p); this.jTick = 0; } return; }
    if (this.state === 'jackpot') {
      // Jackpot: five arms of coins spiralling out, curving as they go
      this.st -= dt; this.jA += dt * 1.7; this.jTick -= dt;
      if (this.jTick <= 0) {
        this.jTick = 0.14;
        for (let k = 0; k < 5; k++) this.shot(c, this.x, this.originY(), this.jA + (k / 5) * Math.PI * 2, 100, 0.5, coinLook(this.art), { kind: 'coin', life: 3.2, turn: 0.35 });
        sfx('coin', 0.3);
      }
      if (this.st <= 0) { this.state = 'empty'; this.st = 2.4; this.expose(c, 2.4); }
      return;
    }
    const msp = this.phase === 3 ? 92 : this.phase === 2 ? 82 : 72;
    if (d < 100) this.move(-Math.cos(a) * msp, -Math.sin(a) * msp, dt, c);
    else if (d > 160) this.move(Math.cos(a) * msp, Math.sin(a) * msp, dt, c);
    else this.move(-Math.sin(a) * msp * 0.6, Math.cos(a) * msp * 0.6, dt, c);
    if (this.phase === 3) {
      this.jackT -= dt;
      if (this.jackT <= 0) { this.jackT = 8; this.state = 'jackTell'; this.st = 0.8; sfx('warn'); sfx('coin'); return; }
    }
    this.billT -= dt;
    if (this.billT <= 0) { this.billT = this.phase === 3 ? 2.4 : this.phase === 2 ? 2.9 : 3.4; this.bills(c, p); }
    this.dir = p.x > this.x ? 'right' : 'left';
    if (this.phase >= 2) {
      this.rushT -= dt;
      if (this.rushT <= 0) { this.state = 'vacuum'; this.st = 1.8; this.rushT = this.phase === 3 ? 7 : 10; sfx('charge'); return; }
    }
    // coin rain: a shadow marks every landing spot
    this.rainT -= dt;
    if (this.rainT <= 0) {
      this.rainT = this.phase === 3 ? 2.3 : this.phase === 2 ? 2.8 : 3.8;
      const spots = [[p.x, p.y]], many = this.phase === 3 ? 16 : this.phase === 2 ? 11 : 8, spread = this.phase === 3 ? 110 : 75;
      for (let k = 0; k < many; k++) { const aa = Math.random() * Math.PI * 2, rr = 22 + Math.random() * spread; spots.push([p.x + Math.cos(aa) * rr, p.y + Math.sin(aa) * rr * 0.7]); }
      const dmg = Math.round(this.dmg * 0.75), art = this.art;
      sfx('coin');
      for (const [x, y] of spots) c.groundFx.push({
        x, y, r: 15, t: 1.15, max: 1.15,
        update(dt2, pl, cc, g) {
          if (!g.done && g.t < 0.08) {
            g.done = true;
            cc.burst(g.x, g.y - 4, ['#f0c94e', '#c9a54a', '#ffffff'], 8, 60);
            sfx('coin', 0.5);
            if (Math.hypot(pl.x - g.x, (pl.y - g.y) * 1.3) < g.r + 3) pl.hurt(dmg, g.x, g.y - 20, cc);
          }
        },
        draw(ctx, cx, cy, t, g) {
          const u = 1 - g.t / g.max;
          ellipseFill(ctx, g.x - cx, g.y - cy, g.r * (0.4 + 0.6 * u), 3.5 * (0.4 + 0.6 * u), `rgba(30,20,0,${0.2 + 0.4 * u})`);
          ringDots(ctx, g.x - cx, g.y - cy, g.r, `rgba(255,90,60,${0.3 + 0.5 * u})`, 16, 1, 0.35);
          ctx.drawImage(art.coin, Math.round(g.x - cx - 4), Math.round(g.y - cy - 4 - (1 - u) * 120));
        },
      });
    }
    // a fan of coins: the sack glows and jingles first
    this.fanT -= dt;
    if (this.fanT <= 0.45 && !this.fanTold) { this.fanTold = true; sfx('coin', 0.8); }
    if (this.fanT <= 0) {
      this.fanT = this.phase === 3 ? 2.0 : 2.4; this.fanTold = false;
      const nf = this.phase === 3 ? 9 : this.phase === 2 ? 7 : 6;
      // two quick fans, the second offset, so the gaps of the first are closed
      this.fan(c, this.x, this.originY(), this.angTo(p), nf, 0.22 * (nf - 1), 150, 0.5, coinLook(this.art), { kind: 'coin' });
      c.later(0.22, () => { if (!this.dead && this.state === 'move') this.fan(c, this.x, this.originY(), this.angTo(p), nf - 1, 0.22 * (nf - 2), 150, 0.5, coinLook(this.art), { kind: 'coin' }); });
    }
  }
  draw(ctx, cx, cy, t) {
    const bob = Math.round(Math.sin(t * 2.4) * 4);
    shadow(ctx, this.x - cx, this.y - cy, 20);
    this.drawOpen(ctx, cx, cy, t);
    if (this.state === 'vacuum') {
      for (let k = 0; k < 10; k++) {
        const aa = k * 0.63 + t * 4, rr = 120 - ((t * 140 + k * 23) % 110);
        ctx.fillStyle = 'rgba(240,201,78,0.7)';
        ctx.fillRect(Math.round(this.x - cx + Math.cos(aa) * rr), Math.round(this.originY() - cy + Math.sin(aa) * rr * 0.7), 3, 1);
      }
      if (this.novaTold) for (const [gap, rr, colr] of this.phase === 3 ? [[this.gap, 30, 'rgba(255,80,60,0.85)'], [this.gap2, 42, 'rgba(255,170,60,0.85)']] : [[this.gap, 30, 'rgba(255,80,60,0.85)']]) for (let i = 0; i < 20; i++) {
        if ((i - gap + 20) % 20 < 4) continue;
        const aa = (i / 20) * Math.PI * 2;
        ctx.fillStyle = colr;
        ctx.fillRect(Math.round(this.x - cx + Math.cos(aa) * rr), Math.round(this.originY() - cy + Math.sin(aa) * rr), 3, 3);
      }
    }
    const glow = this.fanT < 0.45 && Math.floor(t * 12) % 2;
    const img = this.sprite(this.art.money, Math.floor(this.anim) % 2);
    if (this.state === 'empty') ctx.drawImage(img, Math.round(this.x - cx - img.width / 2), Math.round(this.y - cy - img.height * 0.7 + 1 + bob - 4), img.width, Math.round(img.height * 0.7));
    else this.blit(ctx, glow ? this.art.money.flashR[0] : img, cx, cy, bob - 8);
  }
}


/* ========================================================================== The Yeti (secret)
   A lonely giant in a hidden hollow, guarding a heap of lost mittens it has collected for years.
   Phase 1: lumbers after Santa, swipes, lobs snowballs (their shadows show where they land), pounds
   the ground (it rears up first: a red ring) sending out a ring of icicles with a gap, and leaps (its
   shadow grows on the landing spot). After a pound or a leap it is stuck in the snow: open.
   Phase 2: Blizzard Roar. It throws its arms up and roars: the wind shoves Santa back while walls of
   icicles blow across with a gap to slip through; then it is winded and open. Icicles fall too.
   Phase 3: Avalanche. Giant snowballs come rolling through in lanes (each lane hangs, flickering,
   before it rolls), its leaps come in pairs, and every pound sends out two rings. */
class Yeti extends Boss {
  constructor(o) {
    super({ ...o, name: BOSS_INFO.yeti.name, r: 24 });
    this.hitRect = { w: 56, h: 66 };
    this.cdn = { pound: 3, balls: 2, leap: 5, roar: 2, rain: 4, roll: 2 };
    this.tint3 = '16,30,64'; this.blastCol = '238,243,248'; this.lift3Max = 0; this.chain = 1;
  }
  onPhase2() { this.cdn.roar = 1.5; }
  onPhase3() { this.cdn.roll = 1.5; this.chain = 2; }
  // Avalanche: sheets of snow pour down the screen and huge snowballs thunder past
  trans3Fx(c, dt, u) {
    this.tickS = (this.tickS || 0) - dt;
    if (this.tickS <= 0) { this.tickS = 0.4 - u * 0.25; sfx('boom', 0.3 + u * 0.4); c.shake(2 + u * 3); }
    if (Math.random() < dt * 40) c.parts.push({ x: this.x + (Math.random() - 0.5) * 200, y: this.y - 120, vx: (Math.random() - 0.5) * 30, vy: 80 + Math.random() * 80, life: 1, max: 1, c: '#ffffff', size: 2, grav: 60 });
  }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    for (let i = 0; i < Math.ceil(W / 10); i++) {
      const len = Math.round(build * (30 + ((i * 47) % 120))) + Math.round(Math.sin(t * 3 + i) * 6), off = (t * (90 + (i % 5) * 20) + i * 31) % 40;
      ctx.fillStyle = `rgba(240,246,255,${0.55 * vis})`; ctx.fillRect(i * 10, 0, 8, Math.max(0, len));
      ctx.fillStyle = `rgba(255,255,255,${0.8 * vis})`; ctx.fillRect(i * 10 + 2, Math.round(off * build), 2, 6);
    }
    for (let k = 0; k < 3; k++) {
      const bx = ((t * (140 + k * 40) + k * 260) % (W + 120)) - 60, by = H - 40 - k * 34;
      ctx.globalAlpha = vis; LOOK.boulder(ctx, Math.round(bx), Math.round(by)); ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(255,255,255,${0.5 * vis})`; for (let s = 1; s < 6; s++) ctx.fillRect(Math.round(bx - 14 - s * 6), Math.round(by + 6), 4, 1);
    }
    for (let k = 0; k < 3; k++) { const ph = (u * 4 + k / 3) % 1; ringDots(ctx, x, oy, 20 + ph * 120, `rgba(220,235,255,${(1 - ph) * 0.7 * vis})`, 48, 2, 0.75); }
  }
  // lanes of rolling snowballs: two lanes are always left open
  rollingBoulders(c) {
    const lanes = 5, open = Math.floor(Math.random() * lanes), fromLeft = Math.random() < 0.5, R = this.arena.r;
    for (let i = 0; i < lanes; i++) {
      if (i === open || i === (open + 2) % lanes) continue;
      const ly = this.arena.y + ((i / (lanes - 1)) - 0.5) * 1.3 * R / 1.25;
      const sx = this.arena.x + (fromLeft ? -R : R);
      this.shot(c, sx, ly, fromLeft ? 0 : Math.PI, 150, 0.9, LOOK.boulder, { hr: 14, delay: 0.9, ghostly: true, life: (2 * R) / 150 + 1.4 });
    }
    sfx('warn'); sfx('boom', 0.4);
  }
  update(dt, p, c) {
    if (this.common(dt, c, p)) return;
    if (p.dead) return;
    for (const k in this.cdn) this.cdn[k] -= dt;
    const d = this.distTo(p), a = Math.atan2(p.y - this.y, p.x - this.x);
    switch (this.state) {
      case 'poundUp':
        this.st -= dt;
        if (this.st <= 0) {
          sfx('boom', 1.3); c.shake(7); c.ring(this.x, this.y, 72, '#ffffff', '#9fdcff');
          if (Math.hypot(p.x - this.x, (p.y - this.y) * 1.2) < 74) p.hurt(this.dmg * 1.3, this.x, this.y, c);
          const gap = Math.floor(Math.random() * 18);
          this.ring(c, this.x, this.y - 10, 18, 125, 0.55, LOOK.icicle, { gap, gapW: 3, life: 2.4 });
          if (this.phase === 3) c.later(0.35, () => { if (!this.dead) this.ring(c, this.x, this.y - 10, 18, 100, 0.55, LOOK.icicle, { gap: (gap + 9) % 18, gapW: 3, life: 2.8 }); });
          this.state = 'stuck'; this.st = 1.5; this.expose(c, 1.5);
        }
        return;
      case 'crouch':
        this.st -= dt;
        if (this.st <= 0) { this.state = 'air'; this.st = this.airMax = 0.8; this.from = [this.x, this.y]; }
        return;
      case 'air': {
        this.st -= dt;
        const u = Math.min(1, 1 - this.st / this.airMax);
        this.x = this.from[0] + (this.leapTo[0] - this.from[0]) * u; this.y = this.from[1] + (this.leapTo[1] - this.from[1]) * u;
        this.lift = Math.sin(u * Math.PI) * 80;
        if (this.st <= 0) {
          this.lift = 0; sfx('boom', 1.4); c.shake(9); c.ring(this.x, this.y, 62, '#ffffff', '#c9d6e6');
          if (this.distTo(p) < 64) p.hurt(this.dmg * 1.5, this.x, this.y, c);
          this.ring(c, this.x, this.y - 10, 12, 115, 0.5, LOOK.snowball, { life: 1.8, off: Math.random() });
          const left = this.chainLeft ?? this.chain;
          if (this.phase === 3 && left > 1) { this.chainLeft = left - 1; this.state = 'crouch'; this.st = 0.45; this.leapTo = this.clampTo(p.x, p.y); sfx('warn'); }
          else { this.chainLeft = undefined; this.state = 'stuck'; this.st = 1.6; this.expose(c, 1.6); }
        }
        return;
      }
      case 'roarUp':
        this.st -= dt;
        if (this.st <= 0) { this.state = 'roar'; this.st = 2.4; this.wallT = 0; sfx('roar', 1.2); c.shake(6); }
        return;
      case 'roar':
        // the gale shoves Santa away, and walls of icicles ride it
        this.st -= dt; this.wallT -= dt;
        p.vx += Math.cos(a) * 520 * dt; p.vy += Math.sin(a) * 420 * dt;
        if (Math.random() < dt * 40) c.parts.push({ x: this.x + Math.cos(a) * 30, y: this.y - 30 + (Math.random() - 0.5) * 40, vx: Math.cos(a) * 260, vy: Math.sin(a) * 200, life: 0.6, max: 0.6, c: '#e3f3ff', size: 2, grav: 0 });
        if (this.wallT <= 0) { this.wallT = 0.85; this.wall(c, a, 15, 2 + Math.floor(Math.random() * 11), 3.2, 120, 0.55, LOOK.icicle, { delay: 0.35 }); }
        if (this.st <= 0) { this.state = 'winded'; this.st = 2.0; this.expose(c, 2.0); }
        return;
      case 'stuck': case 'winded':
        this.st -= dt; if (this.st <= 0) this.state = 'move'; return;
      default: break;
    }
    if (this.phase === 3 && this.cdn.roll <= 0) { this.cdn.roll = 4.2; this.rollingBoulders(c); }
    if (this.phase >= 2 && this.cdn.rain <= 0) {
      this.cdn.rain = 5;
      const spots = []; for (let k = 0; k < 9; k++) spots.push(this.arenaPoint(30));
      this.skyDrop(c, spots, { r: 14, t: 1.2, mul: 0.6, img: LOOK.icicle, color: '120,200,255', bits: ['#bfe9ff', '#ffffff'], snd: 'shatter' });
    }
    if (this.state === 'move') {
      if (this.phase >= 2 && this.cdn.roar <= 0) { this.state = 'roarUp'; this.st = 0.8; this.cdn.roar = 11; sfx('warn'); return; }
      if (this.cdn.leap <= 0 && d > 90) { this.state = 'crouch'; this.st = 0.6; this.leapTo = this.clampTo(p.x, p.y); this.cdn.leap = this.phase === 3 ? 5 : 7; sfx('warn'); return; }
      if (this.cdn.pound <= 0 && d < 110) { this.state = 'poundUp'; this.st = 0.85; this.cdn.pound = this.phase === 1 ? 6 : 5; sfx('warn'); return; }
      if (this.cdn.balls <= 0) {
        this.cdn.balls = this.phase === 3 ? 2.8 : this.phase === 2 ? 3.4 : 4;
        const n = this.phase === 3 ? 8 : this.phase === 2 ? 6 : 4, spots = [[p.x, p.y]];
        for (let k = 1; k < n; k++) { const aa = Math.random() * Math.PI * 2, rr = 30 + Math.random() * 80; spots.push([p.x + Math.cos(aa) * rr, p.y + Math.sin(aa) * rr * 0.7]); }
        this.skyDrop(c, spots, { r: 16, t: 1.15, mul: 0.7, img: LOOK.snowball, color: '255,120,90', bits: ['#ffffff', '#c9d6e6'], snd: 'land' });
        sfx('swing', 0.8);
      }
    }
    if (this.melee(dt, p, c, 40, 0.55, 0.8, 1.1)) return;
    this.toward(p.x, p.y, this.phase === 3 ? 100 : this.phase === 2 ? 85 : 70, dt, c);
  }
  // the air its paws tear down through, on both sides
  blowMarks(ctx, x, y, u) {
    if (u >= 1) return; const head = Math.min(1, u * 3.5), tail = Math.max(0, u * 1.5 - 0.5);
    for (const s of [-1, 1]) for (let c = 0; c < 3; c++) for (const [w, col, al] of [[1, '#2f7fd0', 0.85], [0.6, '#a9dcff', 1], [0.32, '#ffffff', 1]]) {
      const r = 62 - c * 11, P = (f, q) => { const a = -1.3 + 2.75 * (tail + (head - tail) * f); return [x + s * Math.cos(a) * (r + q), y + Math.sin(a) * (r + q) * 0.8]; };
      ctx.globalAlpha = al * (1 - tail); ctx.fillStyle = col; ctx.beginPath();
      for (let i = 0; i <= 18; i++) ctx.lineTo(...P(i / 18, 5 * w * (i / 18) ** 1.3)); for (let i = 18; i >= 0; i--) ctx.lineTo(...P(i / 18, -5 * w * (i / 18) ** 1.3)); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  clampTo(x, y) { return this.inArena(x, y, 30) ? [x, y] : this.arenaAt(Math.atan2((y - this.arena.y) * 1.25, x - this.arena.x), 0.75); }
  draw(ctx, cx, cy, t) {
    if (this.state === 'air' || this.state === 'crouch') {
      const tx = this.leapTo[0] - cx, ty = this.leapTo[1] - cy, u = this.state === 'air' ? 1 - this.st / this.airMax : 0;
      ellipseFill(ctx, tx, ty, 16 + 46 * u, (16 + 46 * u) * 0.5, `rgba(120,20,20,${0.25 + 0.35 * u})`);
      ringDots(ctx, tx, ty, 62, 'rgba(255,70,50,0.7)', 44, 2, 0.5);
    }
    if (this.state === 'poundUp') { const pr = 1 - this.st / 0.85; ringDots(ctx, this.x - cx, this.y - cy, 72 * (0.4 + 0.6 * pr), `rgba(255,70,50,${0.35 + 0.55 * pr})`, 52); }
    shadow(ctx, this.x - cx, this.y - cy, 30);
    this.drawOpen(ctx, cx, cy, t);
    this.meleeTell(ctx, cx, cy, 40);
    const roaring = this.state === 'roarUp' || this.state === 'roar' || this.state === 'poundUp';
    const img = roaring && this.flash <= 0 ? (this.dir === 'right' ? this.art.yeti.roar.right[0] : this.art.yeti.roar.left[0]) : this.sprite(this.art.yeti, Math.floor(this.anim) % 2);
    // its plain blow: both arms go up as it winds up, and come down together
    const blow = this.flash > 0 ? -1 : this.state === 'windup' ? Math.min(3, Math.floor((1 - this.st / (this.stMax || 0.55)) * 5)) : this.state === 'recover' && this.st > 0.35 ? (this.st > 0.75 ? 4 : this.st > 0.7 ? 5 : 6) : this.state === 'recover' && this.st > 0.2 ? 0 : -1;
    if (blow >= 0) {
      if (blow > 3) this.blowMarks(ctx, this.x - cx, this.y - cy - 30, (0.8 - this.st) / 0.4);
      this.blit(ctx, (this.dir === 'right' ? this.art.yeti.blow.right : this.art.yeti.blow.left)[blow], cx, cy, blow === 3 ? -3 : blow > 4 ? 2 : 0, blow === 3 ? Math.round(Math.sin(t * 60)) : 0);
      return;
    }
    const shake = this.state === 'roar' || this.state === 'crouch' ? Math.round(Math.sin(t * 50) * 2) : 0;
    this.blit(ctx, img, cx, cy, -Math.round(this.lift || 0) - (this.state === 'poundUp' ? Math.round((1 - this.st / 0.85) * 12) : 0), shake);
  }
}

/* ===================================================================== The Evil Snowman (secret)
   The biggest snowman in a garden the children built and forgot when the thaw came.
   Phase 1: fans of carrot darts (its stick arms shake first), coal-eye streams (a dotted line shows
   the aim and turns solid red just before it fires; afterwards it is spent: open), snowlings that
   waddle after Santa, and a belly-bump up close (red ring).
   Phase 2: it splits. Its bottom ball breaks away and rolls around the arena, bouncing off the walls
   (an arrow on the snow shows where it is headed); the rest hops after Santa, faster.
   Phase 3: Blizzard Crown. It grows huge and spins out arms of icicles (red lines show the arms first),
   then slumps for a moment: open. */
class RollingBase extends Unit {
  constructor(o) {
    super(o);
    this.T = { name: 'Snowball', r: 14, xp: 0 }; this.xpValue = 0; this.untargetable = true;
    this.hitRect = { w: 30, h: 30 };
    const a = Math.random() * Math.PI * 2; this.vx = Math.cos(a) * 130; this.vy = Math.sin(a) * 105; this.hitCd = 0; this.spin = 0;
  }
  onHit() { return 0; }
  update(dt, p, c) {
    this.age += dt; this.hitCd -= dt; this.spin += dt * 8;
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt, A = this.arena;
    if (Math.hypot(nx - A.x, (ny - A.y) * 1.25) > A.r - 18) {
      // bounce off the arena wall (reflect off its normal), with a little random kick
      const ex = nx - A.x, ey = (ny - A.y) * 1.25, L = Math.hypot(ex, ey) || 1, ux = ex / L, uy = ey / L;
      const vy2 = this.vy * 1.25, dot = this.vx * ux + vy2 * uy;
      const rx = this.vx - 2 * dot * ux, ry = vy2 - 2 * dot * uy, turn = (Math.random() - 0.5) * 0.5, sp = Math.hypot(rx, ry) || 1;
      const ang = Math.atan2(ry, rx) + turn; this.vx = Math.cos(ang) * sp; this.vy = (Math.sin(ang) * sp) / 1.25;
      sfx('land', 0.5); c.shake(2);
    } else { this.x = nx; this.y = ny; }
    if (!p.dead && this.hitCd <= 0 && Math.hypot(p.x - this.x, (p.y - this.y) * 1.2) < 22) {
      if (p.hurt(this.boss.dmg * 1.0, this.x, this.y, c)) { this.hitCd = 0.8; p.vx += this.vx; p.vy += this.vy; } else this.hitCd = 0.2;
    }
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy), img = this.art.snowman.base;
    shadow(ctx, x, y, 16);
    dashLine(ctx, x, y - 4, Math.atan2(this.vy, this.vx), 46, 'rgba(255,90,60,0.6)', 6, 2);
    ctx.drawImage(img, 0, 46, 56, 34, x - 28, y - 32 - Math.round(Math.abs(Math.sin(this.spin)) * 2), 56, 34);
  }
}
class EvilSnowman extends Boss {
  constructor(o) {
    super({ ...o, name: BOSS_INFO.snowman.name, r: 20 });
    this.hitRect = { w: 40, h: 74 };
    this.cdn = { carrot: 2, coal: 4, spiral: 3 };
    this.tint3 = '10,22,56'; this.blastCol = '220,235,255'; this.lift3Max = 10;
  }
  onPhase2(c) {
    this.split = true; this.hitRect = { w: 34, h: 52 };
    c.enemies.push(new RollingBase({ x: this.x + 20, y: this.y + 10, hp: 1, art: this.art, arena: this.arena, boss: this, summoner: this }));
    c.burst(this.x, this.y - 10, ['#ffffff', '#c9d6e6'], 30, 120); sfx('crash'); c.shake(5);
  }
  // it calls snowlings, with a coal elf or two among them
  callCount() { return this.rage.count + (this.phase === 3 ? 2 : 1); }
  arrive(c, fam, role, x, y) {
    if (role !== 'coal') { super.arrive(c, fam, role, x, y); return; }
    c.enemies.push(new Chaser({ x, y, hp: Math.round(40 * this.rage.minHp * (this.party.enemyHp || 1)), dmg: Math.round(this.dmg * 0.4), speed: 88, name: 'Snowling', xp: 4, look: this.art.snowling, summoner: this, called: true }));
    c.burst(x, y - 10, ['#ffffff', '#c9d6e6'], 12, 60); sfx('freeze', 0.4);
  }
  onPhase3() { this.cdn.spiral = 2; this.scale3 = 1.3; this.hitRect = { w: 44, h: 68 }; }
  // Blizzard Crown: frost creeps in from the edges of the screen; a whirl of snow crowns the snowman
  trans3Fx(c, dt, u) {
    this.tickS = (this.tickS || 0) - dt;
    if (this.tickS <= 0) { this.tickS = 0.35 - u * 0.2; sfx('freeze', 0.3 + u * 0.4); }
    if (Math.random() < dt * 30) { const a = Math.random() * Math.PI * 2; c.parts.push({ x: this.x + Math.cos(a) * 70, y: this.originY() + Math.sin(a) * 50, vx: -Math.sin(a) * 120, vy: Math.cos(a) * 90, life: 0.6, max: 0.6, c: '#ffffff', size: 2, grav: 0 }); }
  }
  drawTrans3(ctx, x, y, oy, u, build, vis, t) {
    const W = ctx.canvas.width, H = ctx.canvas.height, depth = 10 + build * 70;
    for (let i = 0; i < 80; i++) {
      const side = i % 4, f = ((i * 53) % 100) / 100, len = depth * (0.4 + ((i * 29) % 60) / 100);
      const sx = side === 0 ? f * W : side === 1 ? W : side === 2 ? f * W : 0, sy = side === 0 ? 0 : side === 1 ? f * H : side === 2 ? H : f * H;
      const a = side === 0 ? Math.PI / 2 : side === 1 ? Math.PI : side === 2 ? -Math.PI / 2 : 0;
      for (let k = 0; k < len; k += 2) {
        const px = sx + Math.cos(a) * k, py = sy + Math.sin(a) * k;
        ctx.fillStyle = `rgba(220,240,255,${(0.75 - (k / len) * 0.5) * vis})`; ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
        if (k % 8 === 0) { ctx.fillRect(Math.round(px + Math.cos(a + 0.8) * 5), Math.round(py + Math.sin(a + 0.8) * 5), 2, 2); ctx.fillRect(Math.round(px + Math.cos(a - 0.8) * 5), Math.round(py + Math.sin(a - 0.8) * 5), 2, 2); }
      }
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + t * (2 + u * 4), r = 30 + 30 * build + Math.sin(t * 4 + i) * 6, fx = Math.round(x + Math.cos(a) * r), fy = Math.round(oy - 20 + Math.sin(a) * r * 0.5);
      ctx.fillStyle = `rgba(255,255,255,${vis})`; ctx.fillRect(fx - 2, fy, 5, 1); ctx.fillRect(fx, fy - 2, 1, 5);
    }
    ctx.fillStyle = `rgba(255,60,40,${0.6 * vis})`; ctx.fillRect(Math.round(x - 6), Math.round(oy - 30), 3, 2); ctx.fillRect(Math.round(x + 3), Math.round(oy - 30), 3, 2);
  }
  update(dt, p, c) {
    if (this.common(dt, c, p)) return;
    if (p.dead) return;
    for (const k in this.cdn) this.cdn[k] -= dt;
    const d = this.distTo(p);
    switch (this.state) {
      case 'coalAim':
        this.st -= dt; if (this.st > 0.25) this.aim = this.angTo(p);
        if (this.st <= 0) { this.state = 'coalFire'; this.st = 0.7; this.tick = 0; sfx('boom', 0.6); }
        return;
      case 'coalFire':
        this.st -= dt; this.tick -= dt;
        if (this.tick <= 0) { this.tick = 0.05; this.shot(c, this.x, this.originY() - 14, this.aim + (Math.random() - 0.5) * 0.05, 230, 0.5, LOOK.coal, { life: 2 }); }
        if (this.st <= 0) { this.state = 'spent'; this.st = 1.6; this.expose(c, 1.6); }
        return;
      case 'spiralTell':
        this.st -= dt; if (this.st <= 0) { this.state = 'spiral'; this.st = 3.2; this.tick = 0; }
        return;
      case 'spiral':
        this.st -= dt; this.spinA += dt * 1.9; this.tick -= dt;
        if (this.tick <= 0) { this.tick = 0.12; for (let k = 0; k < 4; k++) this.shot(c, this.x, this.originY(), this.spinA + (k / 4) * Math.PI * 2, 95, 0.5, LOOK.icicle, { life: 3.2 }); sfx('freeze', 0.2); }
        if (this.st <= 0) { this.state = 'spent'; this.st = 2.4; this.expose(c, 2.4); }
        return;
      case 'spent': this.st -= dt; if (this.st <= 0) this.state = 'move'; return;
      default: break;
    }
    if (this.state === 'move') {
      if (this.phase === 3 && this.cdn.spiral <= 0) { this.state = 'spiralTell'; this.st = 0.9; this.spinA = Math.random() * 6; this.cdn.spiral = 9; sfx('warn'); return; }
      if (this.cdn.coal <= 0 && d < 260) { this.state = 'coalAim'; this.st = 0.9; this.aim = this.angTo(p); this.cdn.coal = this.phase === 1 ? 6 : 5; sfx('charge'); return; }
      if (this.cdn.carrot <= 0) {
        this.cdn.carrot = this.phase === 3 ? 2.2 : this.phase === 2 ? 2.6 : 3.2;
        const n = this.phase === 1 ? 7 : 9;
        this.volley(c, 0.45, () => {
          this.fan(c, this.x, this.originY(), this.angTo(p), n, 1.1, 150, 0.55, LOOK.carrot);
          if (this.phase === 3) c.later(0.3, () => { if (!this.dead) this.fan(c, this.x, this.originY(), this.angTo(p), n - 1, 1.0, 130, 0.55, LOOK.carrot); });
          sfx('swing', 0.8);
        }, 'warn');
      }
    }
    if (this.melee(dt, p, c, 36, 0.6, 0.9, 1.2, 46)) return;
    // it keeps a little distance to throw, and hops along when split
    const sp = this.split ? 95 : 62;
    if (d > 120) this.toward(p.x, p.y, sp, dt, c); else if (d < 70 && d > 1) this.move(-(p.x - this.x) / d * sp, -(p.y - this.y) / d * sp, dt, c); else this.moving = false;
  }
  draw(ctx, cx, cy, t) {
    if (this.state === 'coalAim') dashLine(ctx, this.x - cx, this.originY() - cy - 14, this.aim, 280, this.st <= 0.25 ? 'rgba(255,50,40,0.95)' : 'rgba(255,60,40,0.45)', this.st <= 0.25 ? 3 : 7, 2);
    if (this.state === 'spiralTell') for (let k = 0; k < 4; k++) dashLine(ctx, this.x - cx, this.originY() - cy, this.spinA + (k / 4) * Math.PI * 2, 90, 'rgba(255,70,60,0.8)', 5, 2);
    shadow(ctx, this.x - cx, this.y - cy, this.split ? 16 : 22);
    this.drawOpen(ctx, cx, cy, t);
    this.meleeTell(ctx, cx, cy, 46);
    const set = this.split ? this.art.snowman.top : this.art.snowman;
    const hop = this.split && this.moving ? -Math.round(Math.abs(Math.sin(this.age * 9)) * 5) : 0;
    const shake = this.telling > 0 || this.state === 'coalAim' ? Math.round(Math.sin(t * 60)) : 0;
    if (this.state === 'spent') ctx.globalAlpha = 0.8;
    this.blit(ctx, this.sprite(set, Math.floor(this.anim) % 2), cx, cy, hop + (this.split ? 24 : 0), shake);
    ctx.globalAlpha = 1;
  }
}

const CLASSES = { phone: Phone, mirror: Mirror, laptop: Laptop, sportscar: Car, chocolate: Choco, money: Money, yeti: Yeti, snowman: EvilSnowman };

// keys = keys collected so far (guardians grow tougher as you go), party = partyScale(...)
export function createBoss(id, zone, art, world, keys, level, party) {
  const b = BASE[id];
  const kk = b.flat ? 6 : b.secret ? Math.max(keys, 3) : keys;
  const rage = { ...bossRage(Math.min(5, kk)), ...(b.rage || {}) }; // (b.rage: a boss with a clock of its own)
  const hp = Math.round((b.flat ? b.hp : b.hp * (1 + 0.33 * kk) * rage.hp) * party.bossHp);
  const dmg = Math.round((b.flat ? b.dmg : b.dmg * (1 + 0.15 * kk) * rage.dmg) * party.bossDmg);
  const arena = { x: zone.x, y: zone.y, r: zone.r * 0.9 };
  return new CLASSES[id]({ songs: b.songs, steady: b.flat,
    id, x: zone.x, y: zone.y - 30, hp, dmg, xp: b.xp ?? (b.secret ? 300 : 150) + 30 * keys, art, world, arena, color3: b.color, rage, party, family: b.secret ? 'coal' : id,
    minionScale: party.minion ? party.minion.hp : 1 + 0.15 * (level - 1) + 0.3 * keys,
  });
}

// bosses kept in files of their own (yule.js) join the list here. b.flat: their numbers already are what they should be
export function enlist(id, cls, base, info, tells = []) { CLASSES[id] = cls; BASE[id] = { ...base, flat: true }; BOSS_INFO[id] = info; for (const t of tells) TELLS.add(t); }

export { Boss, Unit, ellipseFill, ringDots, shadow, dashLine, mark };
