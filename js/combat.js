// Enemies, projectiles, hit detection, ability effects (hail, snowman sentries) and combat juice.
import { drawNumber } from './chars.js';
import { sfx } from './audio.js';
import { MOB_TYPES, familyType } from './mobs.js';
import { LOOK } from './shots.js';
import { rollItem, RARITY, GEAR } from './gear.js';
import { hash2 } from './util.js';
import { lootBand } from './difficulty.js';

// Distance from a point to an enemy's body. Bosses use a box that matches their sprite;
// everyone else is a circle around the middle of their body.
export function bodyDist(e, x, y) {
  if (e.hitRect) {
    const r = e.hitRect, lift = r.lift || 0;
    const cx = Math.max(e.x - r.w / 2, Math.min(x, e.x + r.w / 2));
    const cy = Math.max(e.y - lift - r.h, Math.min(y, e.y - lift));
    return Math.hypot(x - cx, y - cy);
  }
  return Math.max(0, Math.hypot(e.x - x, e.y - 8 - y) - e.T.r);
}
export const bodyY = (e) => (e.hitRect ? e.y - (e.hitRect.lift || 0) - e.hitRect.h / 2 : e.y - 8);

export const TYPES = {
  coal: { name: 'Coal Elf', hp: 42, dmg: 11, speed: 64, range: 20, windup: 0.38, recover: 0.65, xp: 8, r: 7, lunge: 150 },
  ember: { name: 'Ember Elf', hp: 30, dmg: 9, speed: 54, ranged: true, keep: 105, windup: 0.5, recover: 0.9, cd: 1.5, xp: 10, r: 7 },
  brute: { name: 'Coal Brute', hp: 150, dmg: 24, speed: 42, range: 28, aoe: 38, windup: 0.75, recover: 1.0, xp: 28, r: 12, big: true, lunge: 90 },
  ...MOB_TYPES, // the creatures on each guardian's road (mobs.js)
};

const AGGRO = 175;

const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// corrupted elites: one twist each, so a stronger world brings new problems, not just bigger numbers
export const AFFIXES = ['shield', 'swift', 'split', 'burning'];
export const AFFIX_INFO = {
  shield: { name: 'Shielded', color: '#7fd0ff' },   // shrugs off most damage unless stunned or just after it strikes
  swift: { name: 'Swift', color: '#ffe066' },       // much faster, and quicker to strike
  split: { name: 'Splitting', color: '#c98aff' },   // breaks into two smaller foes when beaten
  burning: { name: 'Burning', color: '#ff6a2a' },   // leaves burning coals behind it
};
export function makeElite(e, affix) {
  e.elite = true; e.affix = affix;
  e.maxHp = e.hp = Math.round(e.hp * 1.8); e.dmg = Math.round(e.dmg * 1.2); e.xpMul = (e.xpMul || 1) * 2.5;
}

export class Enemy {
  constructor(type, x, y, enc, idx, scale) {
    const T = TYPES[type];
    Object.assign(this, { type, T, x, y, hx: x, hy: y, enc, idx });
    const sh = typeof scale === 'number' ? scale : scale.hp, sd = typeof scale === 'number' ? 1 + (scale - 1) * 0.85 : scale.dmg;
    this.maxHp = this.hp = Math.round(T.hp * sh);
    this.dmg = Math.round(T.dmg * sd * 0.85); // elves hit 15% softer
    this.xpMul = typeof scale === 'number' ? 1 : scale.xp || 1;
    scale = sh;
    this.state = 'idle'; this.t = Math.random() * 2; this.dir = Math.random() < 0.5 ? 'left' : 'right';
    this.kx = 0; this.ky = 0; this.flash = 0; this.slowT = 0; this.stunT = 0; this.frost = false;
    this.hot = 0; this.fl = 0; this.anim = Math.random() * 4; this.alertT = 0; this.wx = x; this.wy = y;
    this.side = Math.random() < 0.5 ? 1 : -1; this.cdT = Math.random(); this.scale = scale;
  }
}

export class Combat {
  constructor(world, art) {
    this.world = world; this.art = art;
    this.enemies = []; this.proj = []; this.parts = []; this.nums = []; this.pickups = []; this.rings = [];
    this.timers = []; this.hails = []; this.stones = []; this.sentries = []; this.groundFx = []; this.arenaProps = [];
    this.now = 0;
    this.shakeA = 0; this.events = [];
  }

  shake(a) { this.shakeA = Math.max(this.shakeA, a); }
  number(x, y, v, color) { this.nums.push({ x: x + (Math.random() - 0.5) * 6, y, v: Math.round(v), color, t: 0 }); }
  later(t, fn) { this.timers.push({ t, fn }); }
  burst(x, y, colors, n, sp, grav = 160, life = 0.6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = sp * (0.4 + Math.random() * 0.6);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - sp * 0.4, life: life * (0.6 + Math.random() * 0.6), max: life, c: colors[i % colors.length], size: Math.random() < 0.3 ? 2 : 1, grav });
    }
  }
  ring(x, y, r, c1, c2) {
    this.rings.push({ x, y, r, t: 0, max: 0.35, c: c1 });
    this.burst(x, y, [c1, c2], 18, r * 2.2, 40, 0.45);
  }

  nearest(x, y, range) {
    let best = null, bd = range;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.untargetable || e.object) continue; // auto-aim never picks a cache
      const d = bodyDist(e, x, y);
      if (d < bd) { bd = d; best = { x: e.x, y: bodyY(e) + 8, e }; }
    }
    return best;
  }

  aggro(enc) {
    for (const e of this.enemies) if (e.enc === enc && (e.state === 'idle' || e.state === 'return')) { e.state = 'chase'; e.alertT = 0.6; }
  }

  damage(e, dmg, ang, kb, opts = {}) {
    if (e.dead) return;
    let raw = dmg * (0.9 + Math.random() * 0.2);
    if (e.stunT > 0 && opts.stunBonus) raw *= opts.stunBonus;
    if (e.onHit) { raw = e.onHit(raw, opts, this); if (raw <= 0) return; }
    if (e.affix === 'shield' && e.state !== 'recover' && !(e.stunT > 0)) {
      // its shield is up: most of the blow glances off (catch it just after it strikes, or stun it)
      raw *= 0.25; this.burst(e.x, e.y - 14, ['#7fd0ff', '#ffffff'], 4, 50); sfx('freeze', 0.25);
    }
    const d = Math.max(1, Math.round(raw));
    e.hp -= d; e.flash = 0.1;
    if (opts.leech) this.leeched = (this.leeched || 0) + d * opts.leech; // melee Santa heals from his hits
    sfx(e.vulnerable > 0 || d > 40 ? 'bigHit' : 'hit', 0.8);
    const k = e.boss || e.object ? 0 : e.T.big ? kb * 0.35 : kb;
    e.kx += Math.cos(ang) * k; e.ky += Math.sin(ang) * k * 0.8;
    if (opts.stun) { e.stunT = Math.max(e.stunT, opts.stun * (e.boss ? 0.25 : e.T.big ? 0.7 : 1) * (!e.boss && e.stunImm > 0 ? 0.4 : 1)); e.frost = !!opts.frost; if (e.state === 'windup' && !e.boss) e.state = 'chase'; }
    if (opts.slow) e.slowT = Math.max(e.slowT, opts.slow);
    this.number(e.x, (e.hitRect ? e.y - e.hitRect.h - (e.hitRect.lift || 0) : e.y - (e.T.big ? 40 : 30)), d, e.vulnerable > 0 ? '#ffb84d' : opts.frost ? '#bfe9ff' : '#fff1b0');
    this.burst(e.x, e.y - 10, opts.frost ? ['#d8eeff', '#8ec5f0'] : ['#2e2c33', '#4a4652', '#ff8a2a'], 6, 70);
    if (e.enc && (e.state === 'idle' || e.state === 'return')) this.aggro(e.enc);
    if (e.hp <= 0) this.kill(e);
  }

  coalPatch(x, y, dmg) {
    this.groundFx.push({ x, y, t: 3, max: 3, tick: 0,
      update(dt, pl, c, g) {
        g.tick -= dt;
        if (g.t > 2.6 || g.tick > 0) return; // a moment to see it land first
        if (!pl.dead && Math.hypot(pl.x - g.x, (pl.y - g.y) * 1.4) < 13) { g.tick = 0.5; pl.hurt(dmg, g.x, g.y, c); }
      },
      draw(ctx, cx, cy, t, g) {
        const x = Math.round(g.x - cx), y = Math.round(g.y - cy), a = Math.min(1, g.t / 0.6);
        ctx.fillStyle = `rgba(40,20,20,${0.5 * a})`; ctx.fillRect(x - 8, y - 2, 16, 5);
        for (let i = 0; i < 5; i++) { ctx.fillStyle = (Math.floor(t * 8) + i) % 3 ? `rgba(255,106,42,${a})` : `rgba(255,211,107,${a})`; ctx.fillRect(x - 7 + i * 3, y - 1 + (i % 2), 2, 2); }
      },
    });
  }
  dropItem(x, y, id) { this.pickups.push({ kind: 'item', id, x, y: y + 4, z: 16, vz: 120, t: 0 }); }
  kill(e) {
    e.dead = true;
    sfx(e.boss ? 'boom' : 'shatter', e.boss ? 1.5 : 0.5);
    if (e.enc) {
      e.enc.dead = e.enc.dead || []; e.enc.deadAt = e.enc.deadAt || [];
      e.enc.dead[e.idx] = true; e.enc.deadAt[e.idx] = this.now;
    }
    if (e.onDeath) e.onDeath(this);
    this.burst(e.x, e.y - 10, ['#2e2c33', '#1c1a20', '#4a4652', '#ff8a2a', '#ffd36b'], e.T.big ? 36 : 22, e.T.big ? 120 : 90, 200, 0.9);
    this.burst(e.x, e.y - 8, ['rgba(150,150,160,0.6)'], 8, 20, -20, 1.2);
    if (e.affix === 'split') {
      for (const s of [-1, 1]) {
        const m = new Enemy(e.type, e.x + s * 12, e.y, null, 0, { hp: (e.maxHp / 1.8 / e.T.hp) * 0.45, dmg: e.dmg / e.T.dmg / 0.85 * 0.7, xp: (e.xpMul || 1) * 0.2 });
        m.state = 'chase'; m.hx = e.hx; m.hy = e.hy; m.minion = true; m.kx = s * 120; m.summoner = e.summoner; m.called = e.called;
        this.enemies.push(m);
      }
      this.burst(e.x, e.y - 10, ['#c98aff', '#ffffff'], 16, 90);
    }
    if (!e.boss && !e.object) {
      const n = (e.elite ? 3 : 0) + (e.T.big ? 2 + Math.floor(Math.random() * 2) : Math.random() < 0.55 ? (Math.random() < 0.3 ? 2 : 1) : 0);
      for (let i = 0; i < n; i++) this.pickups.push({ x: e.x + (i - (n - 1) / 2) * 10, y: e.y + 2, z: 10, vz: 60 + i * 15, t: 0 });
      // now and then a foe was carrying something worth having
      if (!e.minion && Math.random() < (e.elite ? 0.3 : e.T.big ? 0.1 : 0.03)) { const [a, b] = lootBand(this.ctier || 0); this.dropItem(e.x, e.y, rollItem(a, Math.min(5, b + (e.T.big || e.elite ? 1 : 0)))); }
    }
    this.events.push({ type: 'kill', e });
  }

  hitArc(x, y, ang, r, half, dmg, kb, opts = {}) {
    let n = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const by = bodyY(e), dx = e.x - x, dy = by - y, d = bodyDist(e, x, y);
      if (d > r) continue;
      if (Math.abs(angDiff(Math.atan2(dy, dx), ang)) > half && d > 6) continue;
      this.damage(e, dmg, Math.atan2(dy, dx), kb, opts); n++;
    }
    return n;
  }

  hitCircle(x, y, r, dmg, kb, opts = {}) {
    let n = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (opts.once && opts.once.has(e)) continue;
      const dx = e.x - x, dy = bodyY(e) - y;
      if (bodyDist(e, x, y) > r) continue;
      if (opts.once) opts.once.add(e);
      this.damage(e, dmg, opts.ang ?? Math.atan2(dy, dx), kb, opts); n++;
    }
    return n;
  }

  hitLine(x, y, ang, len, width, dmg, kb, opts = {}) {
    let n = 0;
    const c = Math.cos(ang), s = Math.sin(ang);
    for (const e of this.enemies) {
      if (e.dead) continue;
      let hit = false;
      for (let i = 0; i <= len && !hit; i += 6) hit = bodyDist(e, x + c * i, y + s * i) <= width;
      if (!hit) continue;
      this.damage(e, dmg, ang, kb, opts); n++;
    }
    return n;
  }

  shoot(p) { this.proj.push({ ...p, vx: Math.cos(p.ang) * p.speed, vy: Math.sin(p.ang) * p.speed, life: p.life || 1.4, age: 0 }); }

  // Hailstorm: a churning storm cloud rolls in, hail hammers the area, and it ends in a lightning strike.
  // tier 0: a light flurry from a small grey cloud; tier 3: the full storm with lightning
  hailstorm(x, y, dur, dmg, stunBonus, onHit, tier = 3, rad = 54) {
    const puffs = [5, 8, 11, 14][tier];
    this.hails.push({ x, y, t: dur, max: dur, tick: 0.25, dmg, stunBonus, onHit, bolt: 0, tier, rad,
      rate: [0.11, 0.08, 0.065, 0.055][tier], bigChance: [0, 0.15, 0.25, 0.3][tier],
      puffs: Array.from({ length: puffs }, () => ({ a: Math.random() * 6.28, d: Math.random(), r: (8 + Math.random() * 12) * (0.7 + tier * 0.1) })) });
    if (tier >= 2) sfx('thunder', 0.6 + tier * 0.2); else sfx('freeze', 0.8);
    this.shake(1 + tier);
  }
  // radial cracks in the ground (Nutcracker Slam)
  cracks(x, y, r, n) {
    const lines = Array.from({ length: n }, () => { const a = Math.random() * Math.PI * 2; return { a, len: r * (0.6 + Math.random() * 0.5), kink: (Math.random() - 0.5) * 0.6 }; });
    this.groundFx.push({ t: 1.3, max: 1.3, draw: (ctx, cx, cy, tt, g) => {
      ctx.fillStyle = `rgba(40,44,60,${Math.min(1, g.t) * 0.8})`;
      for (const l of lines) for (let i = 0; i < l.len; i += 2) { const aa = l.a + (i > l.len / 2 ? l.kink : 0); ctx.fillRect(Math.round(x - cx + Math.cos(aa) * i), Math.round(y - cy + Math.sin(aa) * i * 0.6), 2, 1); }
    } });
  }
  // ice spikes erupting in a ring (Blizzard Burst)
  iceSpikes(x, y, r, n) {
    const spikes = Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2 + Math.random() * 0.3, h: 8 + Math.random() * 10 }));
    this.groundFx.push({ t: 0.8, max: 0.8, draw: (ctx, cx, cy, tt, g) => {
      const grow = Math.min(1, (g.max - g.t) * 8), a = Math.min(1, g.t * 3);
      for (const s of spikes) {
        const sx = Math.round(x - cx + Math.cos(s.a) * r), sy = Math.round(y - cy + Math.sin(s.a) * r * 0.6), h = Math.round(s.h * grow);
        for (let k = 0; k < h; k++) { const w = Math.max(1, Math.round((1 - k / h) * 3)); ctx.fillStyle = k > h - 3 ? `rgba(255,255,255,${a})` : `rgba(143,197,240,${a})`; ctx.fillRect(sx - w, sy - k, w * 2, 1); }
      }
    } });
  }
  flash(a, rgb = '255,255,255') { this.flashA = Math.max(this.flashA || 0, a); this.flashRGB = rgb; }
  // the Snowman Sentry: a companion that follows Santa until it is knocked down.
  // Casting again while one stands rebuilds it to full strength (only one at a time).
  addSentry(x, y, hp, dmg, stunBonus, tier = 0, look = 'snowman') {
    const old = this.sentries[0];
    if (old) { Object.assign(old, { hp, maxHp: hp, dmg, stunBonus, tier, look }); this.burst(old.x, old.y - 10, ['#ffffff', '#d8eeff'], 16, 60); return; }
    this.sentries = [{ x, y, hp, maxHp: hp, cd: 0.3, dmg, stunBonus, tier, look, anim: 0, flash: 0, moving: false, t: 1 }];
    this.burst(x, y - 10, ['#ffffff', '#d8eeff'], 16, 60);
  }
  hurtSentry(s, dmg) {
    if (s.hp <= 0) return;
    s.hp -= dmg; s.flash = 0.12;
    this.number(s.x, s.y - 30, Math.round(dmg), '#bfd2e6');
    if (s.hp <= 0) { this.burst(s.x, s.y - 12, ['#ffffff', '#d8eeff', '#2a4a7a'], 26, 90); sfx('shatter', 0.6); }
  }

  // party = partyScale(...) from difficulty.js: extra elves and tougher stats per extra player
  membersOf(enc, party) {
    const members = enc.members.slice();
    for (let k = 0; k < (party?.extraPerGroup || 0); k++) members.push({ type: familyType(enc.fam, k % 2 ? 'ember' : 'coal'), dx: (k % 3 - 1) * 24, dy: 18 });
    return members;
  }
  spawnMember(enc, i, scale, party) {
    const m = this.membersOf(enc, party)[i];
    if (!m) return;
    let x = enc.x + m.dx, y = enc.y + m.dy;
    if (this.world.hitBox(x, y, 5, 3)) { x = enc.x; y = enc.y; }
    const e = new Enemy(m.type, x, y, enc, i, scale);
    if (party) { e.maxHp = e.hp = Math.round(e.hp * party.enemyHp); e.dmg = Math.round(e.dmg * party.enemyDmg); }
    // in a corrupted world some foes are elites: tougher, with one twist each (the same foe each time)
    const el = typeof scale === 'object' ? scale.elite || 0 : 0, roll = hash2(enc.x * 7 + i * 13, enc.y * 3 + (scale.tier || 0) * 31);
    if (el && roll < el) makeElite(e, AFFIXES[Math.floor(hash2(enc.x + i, enc.y + 5) * AFFIXES.length)]);
    this.enemies.push(e);
    this.burst(x, y - 8, ['#2e2c33', '#ff8a2a'], 10, 40);
  }
  spawnEncounter(enc, scale, party) {
    enc.spawned = true;
    enc.dead = enc.dead || [];
    this.membersOf(enc, party).forEach((m, i) => { if (!enc.dead[i]) this.spawnMember(enc, i, scale, party); });
  }
  // a single elf that hunts Santa straight away (summoned by bosses)
  spawnMinion(type, x, y, scale) {
    const e = new Enemy(type, x, y, null, 0, scale);
    e.state = 'chase'; e.hx = x; e.hy = y; e.minion = true;
    this.enemies.push(e);
    this.burst(x, y - 8, ['#2e2c33', '#ff8a2a', '#f0c94e'], 14, 60);
    return e;
  }
  despawn(enc) {
    this.enemies = this.enemies.filter((e) => e.enc !== enc);
    enc.spawned = false;
  }
  clearAll() {
    for (const e of this.enemies) if (e.onRemove) e.onRemove(this);
    for (const a of this.arenaProps) if (a.onRemove) a.onRemove(this);
    this.arenaProps = [];
    this.enemies = []; this.proj = []; this.hails = []; this.stones = []; this.timers = []; this.groundFx = []; // the snowman friend stays
  }

  moveE(e, vx, vy, dt) {
    const w = this.world, hw = e.T.big ? 7 : 4;
    const nx = e.x + vx * dt;
    if (!w.hitBox(nx, e.y, hw, 3, e.x, e.y)) e.x = nx; else { e.kx = 0; e.t = Math.min(e.t, 0.2); }
    const ny = e.y + vy * dt;
    if (!w.hitBox(e.x, ny, hw, 3, e.x, e.y)) e.y = ny; else { e.ky = 0; e.t = Math.min(e.t, 0.2); }
  }

  update(dt, player) {
    this.shakeA = Math.max(0, this.shakeA - dt * 12);
    this.flashA = Math.max(0, (this.flashA || 0) - dt * 1.5);
    for (const tm of this.timers) { tm.t -= dt; if (tm.t <= 0) tm.fn(); }
    this.timers = this.timers.filter((tm) => tm.t > 0);

    for (const e of this.enemies) {
      if (e.dead) continue;
      // in multiplayer every foe goes after the nearest Santa (remote Santas can't be hurt here: their own game does that)
      const pl = this.pickTarget ? this.pickTarget(e, player) : player;
      e.flash = Math.max(0, e.flash - dt); e.slowT = Math.max(0, e.slowT - dt); e.alertT = Math.max(0, e.alertT - dt);
      e.cdT = Math.max(0, e.cdT - dt);
      e.fl -= dt; if (e.fl <= 0) { e.fl = 0.08 + Math.random() * 0.25; e.hot = e.hot ? 0 : 1; }
      if (Math.abs(e.kx) + Math.abs(e.ky) > 2) { this.moveE(e, e.kx, e.ky, dt); const f = Math.exp(-9 * dt); e.kx *= f; e.ky *= f; }
      if (e.stunImm > 0) e.stunImm -= dt;
      // a foe that has just shaken off a stun is only briefly stunned again (no stun-locking whole groups)
      if (e.stunT > 0) { e.stunT -= dt; e.moving = false; if (e.stunT <= 0) { e.frost = false; e.stunImm = 2.5; } continue; }
      if (e.custom) { if (e.frame) e.frame(dt, pl, this); else e.update(dt, pl, this); continue; }
      const T = e.T, dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
      const spd = T.speed * (e.slowT > 0 ? 0.5 : 1) * (e.affix === 'swift' ? 1.45 : 1);
      let mvx = 0, mvy = 0;
      // burning elites leave coals behind them
      if (e.affix === 'burning' && e.state === 'chase' && (e.fireT = (e.fireT ?? 1) - dt) <= 0) { e.fireT = 1.1; this.coalPatch(e.x, e.y, e.dmg * 0.45); }
      if (e.state === 'idle') {
        e.t -= dt;
        if (e.t <= 0) { e.t = 1.5 + Math.random() * 2.5; e.wx = e.hx + (Math.random() - 0.5) * 90; e.wy = e.hy + (Math.random() - 0.5) * 60; }
        const wx = e.wx - e.x, wy = e.wy - e.y, wl = Math.hypot(wx, wy);
        if (wl > 3) { mvx = (wx / wl) * spd * 0.35; mvy = (wy / wl) * spd * 0.35; }
        if (!pl.dead && d < AGGRO) this.aggro(e.enc);
      } else if (e.state === 'chase') {
        if (pl.dead || (!e.minion && Math.hypot(e.x - e.hx, e.y - e.hy) > 560)) e.state = 'return';
        else if (T.ranged) {
          if (d < 190 && e.cdT <= 0) { e.state = 'windup'; e.t = T.windup; }
          else if (d > T.keep + 20) { mvx = (dx / d) * spd; mvy = (dy / d) * spd; }
          else if (d < T.keep - 25) { mvx = (-dx / d) * spd; mvy = (-dy / d) * spd; }
          else { mvx = (-dy / d) * spd * 0.7 * e.side; mvy = (dx / d) * spd * 0.7 * e.side; }
        } else if (d < T.range + 10) { e.state = 'windup'; e.t = T.windup * (e.affix === 'swift' ? 0.8 : 1); if (T.aoe) sfx('warn', 0.5); }
        else { mvx = (dx / d) * spd; mvy = (dy / d) * spd; }
      } else if (e.state === 'windup') {
        e.t -= dt;
        e.dir = dx > 0 ? 'right' : 'left';
        if (e.t <= 0) {
          if (T.ranged) {
            const fire = () => {
              if (e.dead) return;
              const a = Math.atan2(pl.y - 14 - (e.y - 12), pl.x - e.x);
              const spread = T.shots ? (e.scale > 1.25 ? [...T.shots, 0.5, -0.5].slice(0, T.shots.length + 1) : T.shots) : e.scale > 1.25 ? [-0.22, 0, 0.22] : [0];
              for (const o of spread) this.shoot({ x: e.x + (e.dir === 'right' ? 6 : -6), y: e.y - 12, ang: a + o, speed: T.shotSpeed || 150, dmg: e.dmg, team: 'enemy', kind: T.shot || 'ember',
                draw: T.shot ? LOOK[T.shot] : undefined, homing: T.homing, wave: T.wave ? [T.wave[0], T.wave[1], Math.random() * 6] : undefined, life: T.homing || T.wave ? 2.4 : 1.4, hr: T.shot ? 8 : undefined });
              if (T.shot) sfx(T.shot === 'ping' ? 'beep' : T.shot === 'glass' ? 'freeze' : 'swing', 0.3);
            };
            fire();
            if (T.double) this.later(0.22, fire);
            e.cdT = T.cd;
          } else {
            // lunge at Santa as the blow lands
            e.kx += (dx / d) * T.lunge; e.ky += (dy / d) * T.lunge * 0.8;
            if (T.aoe) {
              const sx = e.x + (e.dir === 'right' ? 14 : -14);
              this.ring(sx, e.y, T.aoe, '#ff8a2a', '#2e2c33');
              this.shake(4);
              if (Math.hypot(pl.x - sx, pl.y - e.y) < T.aoe + 4) pl.hurt(e.dmg, e.x, e.y, this);
              for (const sn of this.sentries) if (Math.hypot(sn.x - sx, sn.y - e.y) < T.aoe + 6) this.hurtSentry(sn, e.dmg);
            } else {
              if (d < T.range + 16 && pl.hurt(e.dmg, e.x, e.y, this) && T.sticky) pl.slowT = Math.max(pl.slowT || 0, T.sticky);
              for (const sn of this.sentries) if (Math.hypot(sn.x - e.x, sn.y - e.y) < T.range + 16) this.hurtSentry(sn, e.dmg);
            }
          }
          e.state = 'recover'; e.t = T.recover * (e.affix === 'shield' ? 1.3 : e.affix === 'swift' ? 0.7 : 1);
        }
      } else if (e.state === 'recover') {
        e.t -= dt;
        if (e.t <= 0) e.state = 'chase';
      } else if (e.state === 'return') {
        const hx = e.hx - e.x, hy = e.hy - e.y, hl = Math.hypot(hx, hy);
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * dt * 0.5);
        if (hl < 8) e.state = 'idle';
        else { mvx = (hx / hl) * spd; mvy = (hy / hl) * spd; }
        if (!pl.dead && d < 120) this.aggro(e.enc);
      }
      for (const o of this.enemies) {
        if (o === e || o.dead) continue;
        const ox = e.x - o.x, oy = e.y - o.y, ol = Math.hypot(ox, oy), min = e.T.r + o.T.r + 2;
        if (ol > 0 && ol < min) { mvx += (ox / ol) * 40; mvy += (oy / ol) * 40; }
      }
      if (mvx || mvy) { this.moveE(e, mvx, mvy, dt); if (Math.abs(mvx) > 4) e.dir = mvx > 0 ? 'right' : 'left'; }
      e.moving = Math.hypot(mvx, mvy) > 6;
      if (e.moving) e.anim += dt * 7;
    }

    for (const g of this.groundFx) { g.t -= dt; if (g.update) g.update(dt, player, this, g); }
    this.groundFx = this.groundFx.filter((g) => g.t > 0);

    // hailstorms: stones fall at random spots inside the area
    for (const h of this.hails) {
      h.t -= dt; h.tick -= dt; h.bolt = Math.max(0, h.bolt - dt);
      while (h.tick <= 0 && h.t > 0.35) {
        h.tick += h.rate;
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * h.rad;
        this.stones.push({ x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r * 0.7, z: 110 + h.tier * 10 + Math.random() * 40, big: Math.random() < h.bigChance, h });
      }
      if (h.tier >= 2 && Math.random() < dt * (h.tier === 3 ? 1.2 : 0.6) && h.t > 0.6) { h.bolt = 0.12; sfx('thunder', 0.4); }
      // the finale (once mastered enough): a lightning strike in the middle of the storm
      if (h.tier >= 2 && !h.finale && h.t <= 0.35) {
        const big = h.tier === 3;
        h.finale = true; h.bolt = 0.25;
        sfx('boom', big ? 1.2 : 0.8); this.shake(big ? 6 : 4);
        const n = this.hitCircle(h.x, h.y, big ? 44 : 32, h.dmg * (big ? 4 : 2.5), 160, { stun: 0.8, stunBonus: h.stunBonus });
        if (n && h.onHit) h.onHit(n);
        this.ring(h.x, h.y, big ? 50 : 36, '#ffffff', '#9fdcff');
        this.burst(h.x, h.y - 6, ['#ffffff', '#d8eeff', '#9fdcff'], big ? 40 : 20, big ? 140 : 100, 120, 0.7);
        if (big) this.flash(0.3, '200,230,255');
      }
    }
    this.hails = this.hails.filter((h) => h.t > 0);
    for (const s of this.stones) {
      s.z -= 340 * dt;
      if (s.z <= 0) {
        s.done = true;
        this.burst(s.x, s.y, ['#ffffff', '#d8eeff', '#9fdcff'], s.big ? 9 : 5, s.big ? 60 : 40, 160, 0.35);
        if (s.big) { this.rings.push({ x: s.x, y: s.y, r: 12, t: 0, max: 0.25, c: '#d8eeff' }); sfx('hail'); }
        const n = this.hitCircle(s.x, s.y + 6, s.big ? 14 : 10, s.h.dmg * (s.big ? 1.5 : 1), 30, { slow: 1, stunBonus: s.h.stunBonus });
        if (n && s.h.onHit) s.h.onHit(n);
      }
    }
    this.stones = this.stones.filter((s) => !s.done);

    // snowman sentries throw snowballs at the nearest foe
    for (const s of this.sentries) {
      s.cd -= dt; s.flash = Math.max(0, s.flash - dt);
      // follow a step behind Santa; puff back to his side if it falls far behind
      const back = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] }[player.dir] || [0, 1];
      const gx = player.x + back[0] * 26 + 14, gy = player.y + back[1] * 16 + 6;
      const dx = gx - s.x, dy = gy - s.y, L = Math.hypot(dx, dy);
      if (L > 320) { this.burst(s.x, s.y - 10, ['#ffffff'], 10, 50); s.x = gx; s.y = gy; this.burst(s.x, s.y - 10, ['#ffffff'], 10, 50); }
      else if (L > 8) {
        const sp = Math.min(L > 90 ? 150 : 112, L * 6) * dt, nx = s.x + (dx / L) * sp, ny = s.y + (dy / L) * sp;
        if (!this.world.blocked(nx, s.y)) s.x = nx;
        if (!this.world.blocked(s.x, ny)) s.y = ny;
        s.moving = true; s.anim += dt * 7;
      } else s.moving = false;
      if (s.cd <= 0) {
        const tg = this.nearest(s.x, s.y - 12, 170);
        if (tg) {
          s.cd = 0.8 - s.tier * 0.08;
          const a = Math.atan2(tg.y - 10 - (s.y - 20), tg.x - s.x);
          if (s.look === 'soldier') this.shoot({ x: s.x + 6, y: s.y - 16, ang: a, speed: 240 + s.tier * 20, dmg: s.dmg, team: 'player', kind: 'cork', stunBonus: s.stunBonus, draw: (ctx, x, y) => { ctx.fillStyle = '#5c3a27'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = '#c9a54a'; ctx.fillRect(x - 1, y - 1, 2, 2); } });
          else this.shoot({ x: s.x, y: s.y - 20, ang: a, speed: 210 + s.tier * 20, dmg: s.dmg, team: 'player', kind: 'snowball', slow: 0.8, stunBonus: s.stunBonus, size: 3 + s.tier });
        }
      }
    }
    this.sentries = this.sentries.filter((s) => s.hp > 0);

    for (const p of this.proj) {
      // a boss bullet can hang in the air, glowing, before it flies (its warning)
      if (p.delay > 0) { p.delay -= dt; if (p.delay <= 0 && p.go) p.go(p); continue; }
      p.age += dt; p.life -= dt;
      if (p.turn) { const a = Math.atan2(p.vy, p.vx) + p.turn * dt, s = Math.hypot(p.vx, p.vy); p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s; }
      if (p.accel) { const s = Math.hypot(p.vx, p.vy), ns = Math.min(p.maxSpeed || 400, Math.max(20, s + p.accel * dt)); p.vx *= ns / s; p.vy *= ns / s; }
      if (p.wave) { const a = Math.atan2(p.vy, p.vx), w = Math.cos(p.age * p.wave[1] + (p.wave[2] || 0)) * p.wave[0] * p.wave[1] * dt; p.x += -Math.sin(a) * w; p.y += Math.cos(a) * w; }
      if (p.homing && !player.dead) {
        const want = Math.atan2(player.y - 14 - p.y, player.x - p.x), cur = Math.atan2(p.vy, p.vx);
        const na = cur + Math.max(-p.homing * dt, Math.min(p.homing * dt, angDiff(want, cur)));
        const sp = Math.hypot(p.vx, p.vy);
        p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'ember' && Math.random() < 0.5) this.parts.push({ x: p.x, y: p.y, vx: 0, vy: -10, life: 0.3, max: 0.3, c: '#ff8a2a', size: 1, grav: 0 });
      if (p.kind === 'bolt' && Math.random() < 0.6) this.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.25, max: 0.25, c: '#d8eeff', size: 1, grav: 0 });
      if (p.age > 0.06 && !p.ghostly && this.world.blocked(p.x, p.y + 14)) {
        // a spell that reaches a cache breaks on it (and hurts it) rather than fizzling on its base
        if (p.team === 'player') { const ob = this.enemies.find((e) => e.object && !e.dead && bodyDist(e, p.x, p.y) < 12); if (ob) { this.damage(ob, p.dmg, Math.atan2(p.vy, p.vx), 0, {}); p.life = 0; continue; } } p.life = 0; this.burst(p.x, p.y, p.kind === 'ember' ? ['#ff8a2a', '#ffd36b'] : ['#d8eeff', '#8ec5f0'], 8, 60); continue; }
      if (p.team === 'fx') continue; // another player's shot, shown for looks: their own game decides what it hits
      if (p.team === 'player') {
        for (const e of this.enemies) {
          if (!e.untargetable && bodyDist(e, p.x, p.y) < 5) {
            if (e.reflecting) {
              // the Mirror bounces spells straight back at Santa
              p.vx = -p.vx; p.vy = -p.vy; p.team = 'enemy'; p.dmg = Math.round(p.dmg * 0.8); p.life = 1.2;
              this.burst(p.x, p.y, ['#ffffff', '#d8eeff'], 8, 50);
              break;
            }
            if (p.hitSet && p.hitSet.has(e)) continue; // already struck by this bolt (piercing or chained)
            if (p.pierce) { p.hitSet = p.hitSet || new Set(); p.hitSet.add(e); }
            const freeze = p.freeze && Math.random() < p.freeze ? 1.0 : 0;
            this.damage(e, p.dmg, Math.atan2(p.vy, p.vx), 70, { slow: p.slow, frost: true, stunBonus: p.stunBonus, stun: freeze });
            // Starlight bolts: leap once to another foe nearby
            if (p.chain && !p.chained) {
              const next = this.enemies.filter((o) => o !== e && !o.dead && !o.object && Math.hypot(o.x - e.x, o.y - e.y) < 130).sort((u, v) => Math.hypot(u.x - e.x, u.y - e.y) - Math.hypot(v.x - e.x, v.y - e.y))[0];
              if (next) {
                const ca = Math.atan2(bodyY(next) - p.y, next.x - p.x);
                this.shoot({ ...p, x: p.x + Math.cos(ca) * 8, y: p.y + Math.sin(ca) * 8, ang: ca, chained: true, hitSet: new Set([e]), life: 0.8, age: 0.07, dmg: p.dmg * 0.7 });
                this.burst(p.x, p.y, ['#ffe066', '#ffffff'], 6, 50);
              }
            }
            if (!p.pierce) p.life = 0;
            break;
          }
        }
      } else if (this.sentries.length && !(p.delay > 0) && this.sentries.some((sn) => Math.hypot(sn.x - p.x, sn.y - 12 - p.y) < 9)) {
        this.hurtSentry(this.sentries.find((sn) => Math.hypot(sn.x - p.x, sn.y - 12 - p.y) < 9), p.dmg);
        p.life = 0; this.burst(p.x, p.y, ['#ffffff', '#d8eeff'], 8, 60);
      } else if (Math.hypot(player.x - p.x, player.y - 14 - p.y) < (p.hr || 10)) {
        if (player.hurt(p.dmg, p.x, p.y, this)) { p.life = 0; this.burst(p.x, p.y, ['#ff8a2a', '#ffd36b'], 10, 70); }
      }
    }
    this.proj = this.proj.filter((p) => p.life > 0);
    this.enemies = this.enemies.filter((e) => !e.dead);

    for (const q of this.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.grav * dt; q.vx *= Math.exp(-2 * dt); }
    this.parts = this.parts.filter((q) => q.life > 0);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < r.max);
    for (const n of this.nums) n.t += dt;
    this.nums = this.nums.filter((n) => n.t < 0.9);
    for (const k of this.pickups) {
      k.t += dt;
      if (k.z > 0 || k.vz > 0) { k.vz -= 300 * dt; k.z = Math.max(0, k.z + k.vz * dt); if (k.z === 0) k.vz = Math.abs(k.vz) > 40 ? -k.vz * 0.4 : 0; }
      if (!player.dead && Math.hypot(player.x - k.x, player.y - k.y) < 16 && k.t > 0.3) {
        k.taken = true;
        if (k.kind === 'key') { sfx('key'); this.events.push({ type: 'key', id: k.id }); this.burst(k.x, k.y - 8, ['#f0c94e', '#ffffff'], 24, 80); continue; }
        if (k.kind === 'potion') { sfx('pickup'); this.events.push({ type: 'item', id: 'potion' }); this.burst(k.x, k.y - 8, ['#d8433b', '#ffffff'], 12, 60); continue; }
        if (k.kind === 'star') { sfx('level', 0.7); this.events.push({ type: 'point' }); this.burst(k.x, k.y - 8, ['#ffe066', '#ffffff'], 20, 80); continue; }
        if (k.kind === 'item') { this.events.push({ type: 'gear', id: k.id, k }); continue; }
        // a cookie: a bite of health, and one more cookie for the wallet (to spend at the clearing)
        const heal = Math.min(player.maxHp - player.hp, 12 - (this.ctier || 0)); // a corrupted world is less kind
        player.hp += heal;
        const got = player.cookieBonus && Math.random() < player.cookieBonus() ? 2 : 1;
        player.cookies = (player.cookies || 0) + got;
        if (heal > 0) this.number(player.x, player.y - 42, heal, '#7dff9a');
        this.number(player.x + 10, player.y - 30, got, '#ffd36b');
        this.burst(k.x, k.y - 4, ['#cf8c4a', '#ffffff'], 8, 40);
      }
    }
    this.pickups = this.pickups.filter((k) => !k.taken && (k.kind === 'key' || k.kind === 'potion' || k.kind === 'star' || k.kind === 'item' || k.t < 40));
  }

  drawables() {
    const out = [];
    for (const e of this.enemies) out.push({ y: e.y, draw: (ctx, cx, cy, t) => this.drawEnemy(ctx, e, cx, cy, t) });
    for (const k of this.pickups) out.push({ y: k.y, draw: (ctx, cx, cy) => {
      const sx = Math.round(k.x - cx), sy = Math.round(k.y - cy);
      ctx.drawImage(this.art.shadowS, sx - 8, sy - 3);
      if (k.kind === 'key') { ctx.drawImage(this.art.key, sx - 7, sy - 30 + Math.round(Math.sin(k.t * 3) * 2), 14, 24); return; }
      if (k.kind === 'potion') { ctx.drawImage(this.art.potion, sx - 6, sy - 18 - Math.round(k.z) + Math.round(Math.sin(k.t * 3 + k.x) * 1.5)); return; }
      if (k.kind === 'star') { ctx.drawImage(this.art.caches.star, sx - 5, sy - 16 - Math.round(k.z) + Math.round(Math.sin(k.t * 3 + k.x) * 2)); return; }
      if (k.kind === 'item') {
        const g = GEAR[k.id], bob = Math.round(Math.sin(k.t * 3 + k.x) * 2), iy = sy - 20 - Math.round(k.z) + bob;
        ctx.fillStyle = RARITY[g.tier].color; ctx.globalAlpha = 0.35 + 0.15 * Math.sin(k.t * 5);
        ctx.fillRect(sx - 1, iy - 30, 2, 30); ctx.globalAlpha = 1; // a beam of the item's rarity colour
        ctx.drawImage(this.art.gear[k.id], sx - 8, iy);
        return;
      }
      if (k.t < 35 || Math.floor(k.t * 8) % 2) ctx.drawImage(this.art.cookie, sx - 5, sy - 11 - Math.round(k.z) + Math.round(Math.sin(k.t * 4)));
    } });
    for (const a of this.arenaProps) out.push({ y: a.y, draw: (ctx, cx, cy, t) => a.draw(ctx, cx, cy, t, this) });
    for (const s of this.sentries) out.push({ y: s.y, draw: (ctx, cx, cy) => {
      const img = this.art[s.look === 'soldier' ? 'soldier' : 'snowman'], sx = Math.round(s.x - cx), sy = Math.round(s.y - cy);
      const hop = s.moving ? Math.round(Math.abs(Math.sin(s.anim)) * 3) : 0;
      ctx.drawImage(this.art.shadowS, sx - 8, sy - 3);
      if (s.flash > 0) ctx.globalAlpha = 0.5;
      ctx.drawImage(img, sx - (img.width >> 1), sy - img.height + 1 - hop);
      ctx.globalAlpha = 1;
      if (s.hp < s.maxHp) {
        const w = 16, f = Math.max(0, s.hp / s.maxHp);
        ctx.fillStyle = '#120c14'; ctx.fillRect(sx - w / 2 - 1, sy - img.height - 6, w + 2, 4);
        ctx.fillStyle = '#bfe9ff'; ctx.fillRect(sx - w / 2, sy - img.height - 5, Math.max(1, Math.round(w * f)), 2);
      }
    } });
    return out;
  }

  drawGround(ctx, cx, cy, t) {
    for (const g of this.groundFx) g.draw(ctx, cx, cy, t, g);
  }

  drawEnemy(ctx, e, cx, cy, t) {
    if (e.custom) { e.draw(ctx, cx, cy, t, this); return; }
    const set = (this.art.mobs && this.art.mobs[e.type]) || this.art.elf[e.type], right = e.dir === 'right';
    const frames = e.flash > 0 ? (right ? set.flashR : set.flashL) : right ? set.right : set.left;
    const img = frames[(e.moving ? Math.floor(e.anim) % 2 : 0) + (e.hot ? 2 : 0)];
    let sx = Math.round(e.x - cx), sy = Math.round(e.y - cy);
    if (e.state === 'windup') sx += Math.round(Math.sin(t * 60));
    const sh = e.T.big ? this.art.shadowM : this.art.shadowS;
    ctx.drawImage(sh, sx - (sh.width >> 1), sy - (sh.height >> 1));
    if (e.state === 'windup' && e.T.aoe) {
      const p = 1 - e.t / e.T.windup, ax = sx + (right ? 14 : -14);
      ctx.fillStyle = `rgba(255,80,40,${0.2 + 0.4 * p})`;
      for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; ctx.fillRect(Math.round(ax + Math.cos(a) * e.T.aoe), Math.round(sy + Math.sin(a) * e.T.aoe * 0.6), 2, 2); }
    }
    // fliers hover above their shadows; glitch bugs flicker sideways
    const lift = e.T.float ? 5 + Math.round(Math.sin(t * 4 + e.x) * 2) : 0;
    const jit = e.T.jitter && e.hot && Math.random() < 0.35 ? (Math.random() < 0.5 ? -2 : 2) : 0;
    if (e.elite) {
      const c = AFFIX_INFO[e.affix].color;
      ctx.fillStyle = c; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + t * 2; ctx.fillRect(Math.round(sx + Math.cos(a) * 10), Math.round(sy + Math.sin(a) * 4), 1, 1); }
    }
    ctx.drawImage(img, sx - (img.width >> 1) + jit, sy - img.height + 1 - lift);
    if (e.elite) {
      const c = AFFIX_INFO[e.affix].color, top0 = sy - img.height - 6 - lift;
      ctx.fillStyle = c; ctx.fillRect(sx - 3, top0, 7, 2); ctx.fillRect(sx - 3, top0 - 2, 1, 2); ctx.fillRect(sx, top0 - 3, 1, 3); ctx.fillRect(sx + 3, top0 - 2, 1, 2);
      if (e.affix === 'shield' && e.state !== 'recover' && !(e.stunT > 0)) { const fx = sx + (right ? 7 : -9); ctx.fillStyle = '#2a4a7a'; ctx.fillRect(fx, sy - 16, 3, 10); ctx.fillStyle = '#7fd0ff'; ctx.fillRect(fx + 1, sy - 15, 1, 8); }
    }
    if (e.stunT > 0 && e.frost) {
      ctx.globalAlpha = 0.5;
      ctx.drawImage(right ? set.flashR[0] : set.flashL[0], sx - (img.width >> 1), sy - img.height + 1);
      ctx.globalAlpha = 1;
    } else if (e.stunT > 0) {
      for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; ctx.fillStyle = '#ffe066'; ctx.fillRect(Math.round(sx + Math.cos(a) * 7), Math.round(sy - img.height - 2 + Math.sin(a) * 2), 2, 2); }
    } else if (e.slowT > 0 && Math.floor(t * 6) % 2) {
      ctx.fillStyle = '#bfe9ff'; ctx.fillRect(sx - 6, sy - 2, 2, 2); ctx.fillRect(sx + 5, sy - 6, 2, 2);
    }
    const top = sy - img.height - 4;
    if (e.state === 'windup' && !e.T.aoe) { ctx.fillStyle = '#ff5a3a'; ctx.fillRect(sx - 1, top - 8, 2, 5); ctx.fillRect(sx - 1, top - 2, 2, 2); }
    if (e.alertT > 0) { ctx.fillStyle = '#ffe066'; ctx.fillRect(sx - 1, top - 9, 2, 5); ctx.fillRect(sx - 1, top - 3, 2, 2); }
    if (e.hp < e.maxHp) {
      const w = e.T.big ? 26 : 16;
      ctx.fillStyle = '#120c14'; ctx.fillRect(sx - w / 2 - 1, top - 1, w + 2, 4);
      ctx.fillStyle = '#ff8a2a'; ctx.fillRect(sx - w / 2, top, Math.max(1, Math.round((w * e.hp) / e.maxHp)), 2);
    }
  }

  drawEffects(ctx, cx, cy) {
    for (const r of this.rings) {
      const p = r.t / r.max, rad = r.r * (0.3 + 0.7 * p);
      ctx.globalAlpha = 1 - p; ctx.fillStyle = r.c;
      for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; ctx.fillRect(Math.round(r.x - cx + Math.cos(a) * rad), Math.round(r.y - cy + Math.sin(a) * rad * 0.6), 2, 2); }
    }
    ctx.globalAlpha = 1;
    for (const q of this.parts) {
      ctx.globalAlpha = Math.min(1, (q.life / q.max) * 1.5);
      ctx.fillStyle = q.c;
      ctx.fillRect(Math.round(q.x - cx), Math.round(q.y - cy), q.size, q.size);
    }
    ctx.globalAlpha = 1;
    for (const p of this.proj) {
      if (p.delay > 0) {
        // the warning: a red-ringed bullet flickering where it hangs
        const x = Math.round(p.x - cx), y = Math.round(p.y - cy), on = Math.floor(p.delay * 18) % 2;
        ctx.fillStyle = on ? 'rgba(255,70,50,0.9)' : 'rgba(255,220,200,0.7)';
        ctx.fillRect(x - 5, y - 5, 2, 2); ctx.fillRect(x + 3, y - 5, 2, 2); ctx.fillRect(x - 5, y + 3, 2, 2); ctx.fillRect(x + 3, y + 3, 2, 2);
        ctx.globalAlpha = on ? 0.9 : 0.5;
        if (p.draw) p.draw(ctx, x, y, p);
        ctx.globalAlpha = 1;
        continue;
      }
      if (p.draw) { p.draw(ctx, Math.round(p.x - cx), Math.round(p.y - cy), p); continue; }
      if (p.kind === 'snowball') {
        const z = p.size || 4, x = Math.round(p.x - cx), y = Math.round(p.y - cy);
        if (z >= 5) { ctx.fillStyle = 'rgba(220,235,255,0.5)'; ctx.fillRect(x - Math.round(p.vx * 0.03) - 1, y - Math.round(p.vy * 0.03) - 1, 3, 3); }
        ctx.fillStyle = '#2a4a7a'; ctx.fillRect(x - (z >> 1) - 1, y - (z >> 1) - 1, z + 2, z + 2);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - (z >> 1), y - (z >> 1), z, z);
        ctx.fillStyle = '#bfd2e6'; ctx.fillRect(x, y, 2, 2);
        continue;
      }
      const img = p.kind === 'bolt' ? this.art.bolt : this.art.ember;
      ctx.save();
      ctx.translate(Math.round(p.x - cx), Math.round(p.y - cy));
      if (p.kind === 'bolt') ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.drawImage(img, -(img.width >> 1), -(img.height >> 1));
      ctx.restore();
    }
  }

  // boss transformations and other big moments, drawn above the night lighting
  drawOver(ctx, cx, cy, t) {
    for (const e of this.enemies) if (e.drawOver && !e.dead) e.drawOver(ctx, cx, cy, t);
  }

  // drawn above the night lighting so the storm reads clearly
  drawHail(ctx, cx, cy) {
    for (const h of this.hails) {
      const hx = h.x - cx, hy = h.y - cy, life = Math.min(1, (h.max - h.t) * 3, h.t * 3);
      const R = h.rad + 2, Ry = R * 0.7, tier = h.tier;
      ctx.fillStyle = `rgba(159,220,255,${(0.1 + tier * 0.04) * life})`;
      for (let k = -Ry; k <= Ry; k += 2) { const w = Math.round(R * Math.sqrt(Math.max(0, 1 - (k / (Ry + 1)) ** 2))); ctx.fillRect(Math.round(hx - w), Math.round(hy + k), w * 2, 2); }
      ctx.fillStyle = `rgba(70,130,200,${(0.45 + tier * 0.15) * life})`;
      for (let i = 0; i < 40 + tier * 6; i++) { const a = (i / (40 + tier * 6)) * Math.PI * 2 + h.t; ctx.fillRect(Math.round(hx + Math.cos(a) * R), Math.round(hy + Math.sin(a) * Ry), 2, 2); }
      const cyl = hy - 70 - tier * 9;
      ctx.fillStyle = `rgba(210,235,255,${0.35 * life})`;
      for (let k = 0; k < (tier >= 1 ? 8 + tier * 5 : 0); k++) {
        const sx = hx - 50 + ((k * 37 + (h.max - h.t) * 260) % 100), sy = cyl + 10 + ((k * 53 + (h.max - h.t) * 420) % 90);
        ctx.fillRect(Math.round(sx), Math.round(sy), 1, 7);
      }
      for (const p of h.puffs) {
        const px = hx + Math.cos(p.a + (h.max - h.t) * 0.6) * h.rad * 0.85 * p.d, py = cyl + Math.sin(p.a) * 12 * p.d;
        ctx.fillStyle = tier === 0 ? `rgba(120,130,155,${0.75 * life})` : tier === 1 ? `rgba(70,80,108,${0.85 * life})` : `rgba(28,34,56,${0.92 * life})`;
        for (let k = -p.r * 0.6; k <= p.r * 0.6; k += 2) { const w = Math.round(p.r * Math.sqrt(Math.max(0, 1 - (k / (p.r * 0.6 + 1)) ** 2))); ctx.fillRect(Math.round(px - w), Math.round(py + k), w * 2, 2); }
        ctx.fillStyle = `rgba(110,128,170,${0.8 * life})`; ctx.fillRect(Math.round(px - p.r * 0.5), Math.round(py - p.r * 0.5), Math.round(p.r * 0.7), 2);
      }
      if (h.bolt > 0) {
        let x = hx + (h.finale ? 0 : (Math.random() - 0.5) * 60), y = cyl + 8;
        while (y < hy) {
          const nx = x + (Math.random() - 0.5) * 14, ny = y + 8 + Math.random() * 8;
          for (let i = 0; i <= 6; i++) {
            const px = Math.round(x + ((nx - x) * i) / 6), py = Math.round(y + ((ny - y) * i) / 6);
            ctx.fillStyle = '#9fdcff'; ctx.fillRect(px - 2, py, h.finale ? 6 : 4, 2);
            ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1, py, h.finale ? 4 : 2, 2);
          }
          x = nx; y = ny;
        }
        ctx.fillStyle = 'rgba(200,230,255,0.22)'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      }
    }
    for (const s of this.stones) {
      const x = Math.round(s.x - cx - s.z * 0.25), y = Math.round(s.y - cy - s.z), sz = s.big ? 5 : 3;
      ctx.fillStyle = 'rgba(20,30,60,0.45)'; ctx.fillRect(Math.round(s.x - cx) - 2, Math.round(s.y - cy), 5, 2);
      ctx.fillStyle = 'rgba(210,235,255,0.7)';
      for (let k = 1; k <= 4; k++) ctx.fillRect(x + k * 2, y - k * 4, 1, 3);
      ctx.fillStyle = '#2a4a7a'; ctx.fillRect(x - 2, y - 2, sz + 2, sz + 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, sz, sz);
      ctx.fillStyle = '#9fdcff'; ctx.fillRect(x + sz - 2, y + sz - 2, 1, 1);
    }
  }

  drawNumbers(ctx, cx, cy) {
    for (const n of this.nums) {
      ctx.globalAlpha = n.t > 0.6 ? 1 - (n.t - 0.6) / 0.3 : 1;
      drawNumber(ctx, n.v, n.x - cx, n.y - cy - n.t * 22, n.color);
    }
    ctx.globalAlpha = 1;
  }

  lights() {
    const out = this.proj.filter((p) => p.kind !== 'snowball').map((p) => ({ x: p.x, y: p.y, r: p.team === 'enemy' && p.hr ? 11 : 26, cold: p.kind === 'bolt' || p.cold }));
    for (const e of this.enemies) if (e.light) out.push({ x: e.x, y: e.y - e.light.h, r: e.light.r, cold: e.light.cold });
    for (const k of this.pickups) if (k.kind === 'key') out.push({ x: k.x, y: k.y - 20, r: 50 });
    for (const k of this.pickups) if (k.kind === 'potion' || k.kind === 'star' || k.kind === 'item') out.push({ x: k.x, y: k.y - 10, r: 22, cold: k.kind !== 'potion' });
    return out;
  }
}
