// Enemies, projectiles, hit detection, ability effects (hail, snowman sentries) and combat juice.
import { drawFriend } from './friends.js';
import { friendFell } from './traits.js';
import { drawNumber } from './chars.js';
import { sfx } from './audio.js';
import { MOB_TYPES, familyType } from './mobs.js';
import { LOOK, echo } from './shots.js';
import { rollItem, RARITY, GEAR } from './gear.js';
import { hash2 } from './util.js';
import { lootBand } from './difficulty.js';
import { Fx, glow, pure } from './fx.js';

const orb = (ctx, x, y, p) => { const s = p.size; ctx.fillStyle = '#9fdcff'; ctx.fillRect(x - s / 2 - 1, y - s / 2, s + 2, s); ctx.fillRect(x - s / 2, y - s / 2 - 1, s, s + 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - s / 2 + 1, y - s / 2 + 1, s - 2, s - 2); };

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
    this.timers = []; this.sentries = []; this.walls = []; this.decoys = []; this.fx = new Fx(this); this.groundFx = []; this.arenaProps = [];
    this.now = 0;
    this.shakeA = 0; this.events = [];
  }

  shake(a) { this.shakeA = Math.max(this.shakeA, a); }
  number(x, y, v, color) { const n = { x: x + (Math.random() - 0.5) * 6, y, v: Math.round(v), color, t: 0 }; this.nums.push(n); return n; }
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
      if (e.untargetable || e.object || e.cloaked) continue; // auto-aim never picks a cache
      const d = bodyDist(e, x, y) + (e.pet ? 45 : 0); // (in PvP: the player rather than their wolf)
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
    if (this.hero) { opts = { ...opts }; raw = this.hero.striking(e, raw, opts, this); } // passives, luck and cold
    if (e.brittleT > 0) raw *= 1 + (e.brittleV || 0.15);
    if (e.onHit) { raw = e.onHit(raw, opts, this); if (raw <= 0) return; }
    if (e.affix === 'shield' && !opts.deep && e.state !== 'recover' && !(e.stunT > 0)) {
      // its shield is up: most of the blow glances off (catch it just after it strikes, or stun it)
      raw *= 0.25; this.burst(e.x, e.y - 14, ['#7fd0ff', '#ffffff'], 4, 50); sfx('freeze', 0.25);
    }
    const d = Math.max(1, Math.round(raw));
    e.hp -= d; e.flash = 0.1;
    if (opts.leech) this.leeched = (this.leeched || 0) + d * opts.leech; // melee Santa heals from his hits
    sfx(e.vulnerable > 0 || d > 40 ? 'bigHit' : 'hit', 0.8);
    const k = e.boss || e.object ? 0 : e.T.big ? kb * 0.35 : kb || 0;
    e.kx += Math.cos(ang) * k; e.ky += Math.sin(ang) * k * 0.8;
    // (e.steady: the bosses of Part Two shake a stun off, and cannot be stunned again for a few seconds, however much ice there is)
    if (opts.stun && !(e.steady && e.stunImm > 0)) { e.stunT = Math.max(e.stunT, opts.stun * (e.boss ? 0.25 : e.T.big ? 0.7 : 1) * (!e.boss && e.stunImm > 0 ? 0.4 : 1)); e.frost = !!opts.frost; if (e.state === 'windup' && !e.boss) e.state = 'chase'; }
    if (opts.slow) e.slowT = Math.max(e.slowT, opts.slow);
    const N = e.num; // blows in quick succession add up to one number
    if (N && N.t < 0.2 && this.nums.includes(N) && !opts.lucky) { N.v = +N.v + d; N.t = Math.min(N.t, 0.06); } else e.num = this.number(e.x, (e.hitRect ? e.y - e.hitRect.h - (e.hitRect.lift || 0) : e.y - (e.T.big ? 40 : 30)), d, opts.lucky ? '#ffe066' : e.vulnerable > 0 ? '#ffb84d' : opts.frost ? '#bfe9ff' : '#fff1b0');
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

  flash(a, rgb = '255,255,255') { this.flashA = Math.max(this.flashA || 0, a); this.flashRGB = rgb; }
  // time catches for an instant on a heavy blow (hit-stop)
  stop(t) { this.stopT = Math.min(0.12, Math.max(this.stopT || 0, t)); }
  // companions that follow the hero until they are knocked down. Casting again rebuilds them.
  addHelper({ look, trick, X, x, y }) {
    const S = X.S, P = X.P, hp = Math.round((S.hhp + P.maxHp * 0.25) * (1 + P.pas('hhp')));
    this.sentries = this.sentries.filter((s) => s.look !== look);
    for (let k = 0; k < (S.twin ? 2 : 1); k++) {
      const f = k ? S.twin : 1;
      this.sentries.push({ x: x + k * 16, y: y + k * 6, k: this.sentries.length, hp: Math.round(hp * f), maxHp: Math.round(hp * f), cd: 0.3 + k * 0.3, f: f * (1 + P.pas('hdmg')), look, trick, X, tier: X.tier, shots: 0, anim: 0, flash: 0, moving: false });
    }
  }
  hurtSentry(s, dmg) {
    if (s.hp <= 0 || s.born > 0) return;
    if (s.wolf && s.X.S.twin) dmg *= 0.6;
    if (this.hero && this.hero.sheltering && Math.hypot(this.hero.x - s.x, this.hero.y - s.y) < 90) dmg *= 0.4;
    s.hp -= dmg; s.flash = 0.12;
    this.number(s.x, s.y - 30, Math.round(dmg), '#bfd2e6');
    if (s.hp <= 0 && this.hero && friendFell(this.hero, s, this)) return;
    if (s.hp <= 0) {
      this.burst(s.x, s.y - 12, ['#ffffff', '#d8eeff', '#2a4a7a'], 26, 90); sfx('shatter', 0.6);
      if (s.X && s.X.S.hburst) { s.X.blast(s.x, s.y, 50); s.X.circle(s.x, s.y, 54, s.X.S.dmg * 4, { kb: 220 }); this.shake(4); sfx('boom', 0.8); }
    }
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
    this.enemies = []; this.proj = []; this.walls = []; this.decoys = []; this.timers = []; this.groundFx = []; this.fx.clear(); // the snowman friend stays
  }

  moveE(e, vx, vy, dt) {
    const w = this.world, hw = e.T.big ? 7 : 4;
    const nx = e.x + vx * dt;
    if (!w.hitBox(nx, e.y, hw, 3, e.x, e.y) && !this.walled(nx, e.y, e)) e.x = nx; else { this.crash(e, vx, vy); e.kx = 0; e.t = Math.min(e.t, 0.2); }
    const ny = e.y + vy * dt;
    if (!w.hitBox(e.x, ny, hw, 3, e.x, e.y) && !this.walled(e.x, ny, e)) e.y = ny; else { this.crash(e, vx, vy); e.ky = 0; e.t = Math.min(e.t, 0.2); }
  }

  // walls of ice stand in a foe's way (guardians walk straight through)
  walled(x, y, e) {
    if (!this.walls.length || e.boss) return false;
    for (const w of this.walls) if (w.pts) for (const p of w.pts) if (Math.abs(p[0] - x) < w.r && Math.abs(p[1] - y) < w.r * 0.8 && Math.hypot(p[0] - x, p[1] - y) < Math.hypot(p[0] - e.x, p[1] - e.y)) return true;
    return false;
  }
  // thrown into something solid
  crash(e, vx, vy) {
    if (!e.wallD || Math.abs(vx) + Math.abs(vy) < 70 || e.dead) return;
    const d = e.wallD; e.wallD = 0;
    this.fx.wave(e.x, e.y, 22, { c: '#ffd36b', hi: '#ffffff' }); this.shake(3); this.damage(e, d, 0, 0, { stun: 0.4 }); sfx('crash', 0.4);
  }
  // a decoy draws foes to it
  lure(e) {
    if (e.boss) return null;
    // a foe with a wolf (or a bear) at its heels turns on it for a moment
    if (e.tauntT > 0) { const s = e.taunt; if (s && s.hp > 0) return (s.me = Object.assign(s.me || { dead: false, slowT: 0, hurt: () => false }, { x: s.x, y: s.y })); e.tauntT = 0; }
    if (!this.decoys.length || e.boss) return null;
    const d = this.decoys.find((q) => Math.hypot(q.x - e.x, q.y - e.y) < 230);
    return d ? (d.me = d.me || { x: d.x, y: d.y, dead: false, slowT: 0, hurt: () => false }) : null;
  }

  update(dt, player) {
    this.fx.update(dt);
    for (const w of this.walls) w.t -= dt; this.walls = this.walls.filter((w) => w.t > 0);
    for (const q of this.decoys) q.t -= dt; this.decoys = this.decoys.filter((q) => q.t > 0);
    this.shakeA = Math.max(0, this.shakeA - dt * 12);
    this.flashA = Math.max(0, (this.flashA || 0) - dt * 1.5);
    for (const tm of this.timers) { tm.t -= dt; if (tm.t <= 0) tm.fn(); }
    this.timers = this.timers.filter((tm) => tm.t > 0);

    for (const e of this.enemies) {
      if (e.dead) continue;
      // in multiplayer every foe goes after the nearest Santa (remote Santas can't be hurt here: their own game does that)
      const pl = this.lure(e) || (this.pickTarget ? this.pickTarget(e, player) : player);
      if (e.brittleT > 0) e.brittleT -= dt;
      if (e.tauntT > 0) e.tauntT -= dt;
      if (e.air && (e.air.t += dt) >= e.air.max) { const f = e.air.land; e.air = null; if (f) f(e); if (e.dead) continue; } // tossed up, and down again
      e.flash = Math.max(0, e.flash - dt); e.slowT = Math.max(0, e.slowT - dt); e.alertT = Math.max(0, e.alertT - dt);
      e.cdT = Math.max(0, e.cdT - dt);
      e.fl -= dt; if (e.fl <= 0) { e.fl = 0.08 + Math.random() * 0.25; e.hot = e.hot ? 0 : 1; }
      if (Math.abs(e.kx) + Math.abs(e.ky) > 2) { this.moveE(e, e.kx, e.ky, dt); const f = Math.exp(-9 * dt); e.kx *= f; e.ky *= f;
        if (e.domD && Math.abs(e.kx) + Math.abs(e.ky) > 40) for (const o of this.enemies) if (!o.dead && !e.domSet.has(o) && Math.hypot(o.x - e.x, o.y - e.y) < 16 + o.T.r) { e.domSet.add(o); this.damage(o, e.domD, Math.atan2(e.ky, e.kx), 140, { stun: 0.2 }); this.fx.wave(o.x, o.y, 18, { c: '#ffd36b', hi: '#ffffff' }); }
      } else { e.wallD = 0; e.domD = 0; }
      if (e.stunImm > 0) e.stunImm -= dt;
      // a foe that has just shaken off a stun is only briefly stunned again (no stun-locking whole groups)
      if (e.stunT > 0) { e.stunT -= dt; e.moving = false; if (e.stunT <= 0) { e.frost = false; e.stunImm = e.steady ? 5 : 2.5; } continue; }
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
        if (!pl.dead && !pl.unseen && !(pl.graceT > 0) && d < AGGRO) this.aggro(e.enc);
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
        if (!pl.dead && !(pl.graceT > 0) && d < 120) this.aggro(e.enc);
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

    // snowman sentries throw snowballs at the nearest foe
    for (const s of this.sentries) {
      if (s.think) { s.flash = Math.max(0, s.flash - dt); s.think(s, dt, player, this); continue; }
      s.cd -= dt; s.flash = Math.max(0, s.flash - dt);
      // follow a step behind Santa; puff back to his side if it falls far behind
      const back = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] }[player.dir] || [0, 1], side = (s.k % 2 ? -1 : 1) * (14 + (s.k >> 1) * 14);
      const gx = player.x + back[0] * 26 + (back[0] ? 0 : side), gy = player.y + back[1] * 16 + (back[0] ? side * 0.6 : 0) + 6;
      const dx = gx - s.x, dy = gy - s.y, L = Math.hypot(dx, dy);
      if (L > 320) { this.burst(s.x, s.y - 10, ['#ffffff'], 10, 50); s.x = gx; s.y = gy; this.burst(s.x, s.y - 10, ['#ffffff'], 10, 50); }
      else if (L > 8) {
        const sp = Math.min(L > 90 ? 150 : 112, L * 6) * dt, nx = s.x + (dx / L) * sp, ny = s.y + (dy / L) * sp;
        if (!this.world.blocked(nx, s.y)) s.x = nx;
        if (!this.world.blocked(s.x, ny)) s.y = ny;
        s.moving = true; s.anim += dt * 7;
      } else s.moving = false;
      if (s.cd <= 0) {
        const S = s.X.S, tg = this.nearest(s.x, s.y - 12, S.len);
        if (tg) {
          s.cd = 0.72 * (S.eager || 1) * (player.songT > 0 ? 0.8 : 1);
          const a = Math.atan2(tg.y - 10 - (s.y - 18), tg.x - s.x), toy = s.look === 'soldier';
          for (let i = 0; i < S.n; i++) s.X.shoot({ x: s.x, y: s.y - 18, ang: a + (i - (S.n - 1) / 2) * 0.2, speed: toy ? 300 : 260, m: S.dmg * s.f * (i ? 0.5 : 1), life: S.len / 260, size: 5 + (s.tier > 2), slow: toy ? 0 : 0.8, hold: 0, kb: 60, trail: 0.4 + s.tier * 0.12, look: toy ? undefined : orb });
          sfx(toy ? 'pop' : 'swing', 0.35);
          if (++s.shots % 4 === 0 && s.trick) s.trick(s, s.X);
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
      if (p.seek) { // the hero's own seeking shots
        let best = null, bd = 130; for (const o of this.enemies) if (!o.dead && !o.object && !o.untargetable && !(p.hitSet && p.hitSet.has(o))) { const d = Math.hypot(o.x - p.x, bodyY(o) - p.y); if (d < bd) { bd = d; best = o; } }
        if (best) { const s = Math.hypot(p.vx, p.vy), cur = Math.atan2(p.vy, p.vx), na = cur + Math.max(-p.seek * dt, Math.min(p.seek * dt, angDiff(Math.atan2(bodyY(best) - p.y, best.x - p.x), cur))); p.vx = Math.cos(na) * s; p.vy = Math.sin(na) * s; }
      }
      if (p.trail && Math.random() < p.trail * 0.6) (p.team === 'fx' ? this.fx.quiet() : this.fx).sparks(p.x, p.y, 1 + (p.trail > 0.9), 22, p.pal.x, { g: 10, life: 0.45, flake: 0.12, trail: 0 });
      if (this.walls.length) for (const w of this.walls) {
        if (p.team === 'enemy' && (w.dome ? Math.abs(Math.hypot(p.x - w.dome[0], (p.y + 14 - w.dome[1]) / 0.8) - w.dome[2]) < 9 : w.pts.some((q) => Math.hypot(q[0] - p.x, q[1] - 12 - p.y) < w.r + 5))) { p.life = 0; this.fx.sparks(p.x, p.y, 7, 70, ['#ffffff', '#9fdcff'], { flake: 0.4 }); }
        else if (w.split && p.team === 'player' && !p.split && !w.split.ghost && w.pts.some((q) => Math.hypot(q[0] - p.x, q[1] - 14 - p.y) < 13)) { p.split = true; const a = Math.atan2(p.vy, p.vx), s = Math.hypot(p.vx, p.vy), k = w.split.S.sig; for (const o of k.twice ? [-0.36, -0.18, 0.18, 0.36] : [-0.22, 0.22]) this.proj.push({ ...p, vx: Math.cos(a + o) * s, vy: Math.sin(a + o) * s, dmg: p.dmg * 0.6 * k.mul, dmgM: (p.dmgM || 0) * 0.6 * k.mul, hitSet: null }); w.split.fx.sparks(p.x, p.y, 10, 90, w.split.pal.x, { flake: 0.6 }); }
      }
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
          if (!e.dead && !e.untargetable && bodyDist(e, p.x, p.y) < (p.rad || 5)) {
            if (e.reflecting) {
              // the Mirror bounces spells straight back at Santa
              p.vx = -p.vx; p.vy = -p.vy; p.team = 'enemy'; p.dmg = Math.round(p.dmg * 0.8); p.life = 1.2;
              this.burst(p.x, p.y, ['#ffffff', '#d8eeff'], 8, 50);
              break;
            }
            if (p.hitSet && p.hitSet.has(e)) continue; // already struck by this bolt (piercing or chained)
            if (p.pierce) { p.hitSet = p.hitSet || new Set(); p.hitSet.add(e); }
            if (p.hitFn) { p.hitFn(e, p); if (!p.pierce) p.life = 0; if (!p.pierce || p.life <= 0) break; continue; }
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
        player.byShot = true; const hit = player.hurt(p.dmg, p.x, p.y, this); player.byShot = false;
        if (hit) { p.life = 0; this.burst(p.x, p.y, ['#ff8a2a', '#ffd36b'], 10, 70); }
      }
    }
    for (const p of this.proj) if (p.life <= 0 && p.onEnd) { const f = p.onEnd; p.onEnd = null; f(p); }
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
      const kd = Math.hypot(player.x - k.x, player.y - k.y); if (kd > 34) k.hold = k.told = false; // (hold: just put down here; told: no room for it, and that has been said)
      if (k.asked > 0) k.asked -= dt;
      if (!player.dead && kd < 16 && k.t > 0.3 && !k.hold && !(k.asked > 0)) {
        if (k.kind === 'item' && this.bagFull?.()) { if (!k.told) { k.told = true; this.events.push({ type: 'full', id: k.id }); } continue; } // it stays where it lies
        if (k.u && this.askItem?.(k)) { k.asked = 1.5; continue; }
        k.taken = true;
        if (k.kind === 'key') { sfx('key'); this.events.push({ type: 'key', id: k.id }); this.burst(k.x, k.y - 8, ['#f0c94e', '#ffffff'], 24, 80); continue; }
        if (k.kind === 'potion') { sfx('pickup'); this.events.push({ type: 'item', id: 'potion' }); this.burst(k.x, k.y - 8, ['#d8433b', '#ffffff'], 12, 60); continue; }
        if (k.kind === 'gift') { sfx('pickup'); sfx('chain', 0.4); this.events.push({ type: 'item', id: 'gift' }); this.burst(k.x, k.y - 8, ['#c4342e', '#f0c94e'], 12, 60); continue; }
        if (k.kind === 'star') { sfx('level', 0.7); this.events.push({ type: 'point' }); this.burst(k.x, k.y - 8, ['#ffe066', '#ffffff'], 20, 80); continue; }
        if (k.kind === 'item') { this.events.push({ type: 'gear', id: k.id, k }); continue; }
        // a cookie: a bite of health, and one more cookie for the wallet (to spend at the clearing)
        const heal = Math.min(player.maxHp - player.hp, (12 - (this.ctier || 0)) * (1 + (player.pas ? player.pas('cookie') : 0)) * (player.has?.('feast') ? 3 : 1)); // a corrupted world is less kind
        if (player.has?.('feast')) player.feastT = 6;
        player.hp += heal;
        const got = player.cookieBonus && Math.random() < player.cookieBonus() ? 2 : 1;
        player.cookies = (player.cookies || 0) + got;
        if (heal > 0) this.number(player.x, player.y - 42, heal, '#7dff9a');
        this.number(player.x + 10, player.y - 30, got, '#ffd36b');
        this.burst(k.x, k.y - 4, ['#cf8c4a', '#ffffff'], 8, 40);
      }
    }
    this.pickups = this.pickups.filter((k) => !k.taken && (k.kind === 'key' || k.kind === 'potion' || k.kind === 'gift' || k.kind === 'star' || k.kind === 'item' || k.t < 40));
  }

  drawables() {
    const out = [];
    for (const e of this.enemies) out.push({ y: e.y, draw: (ctx, cx, cy, t) => this.drawEnemy(ctx, e, cx, cy, t) });
    for (const k of this.pickups) out.push({ y: k.y, draw: (ctx, cx, cy) => {
      const sx = Math.round(k.x - cx), sy = Math.round(k.y - cy);
      ctx.drawImage(this.art.shadowS, sx - 8, sy - 3);
      if (k.kind === 'key') { ctx.drawImage(this.art.key, sx - 7, sy - 30 + Math.round(Math.sin(k.t * 3) * 2), 14, 24); return; }
      if (k.kind === 'potion') { ctx.drawImage(this.art.potion, sx - 6, sy - 18 - Math.round(k.z) + Math.round(Math.sin(k.t * 3 + k.x) * 1.5)); return; }
      if (k.kind === 'gift') { ctx.drawImage(this.art.gift, sx - 7, sy - 18 - Math.round(k.z) + Math.round(Math.sin(k.t * 3 + k.x) * 1.5)); return; }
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
      if (s.born > 0) return; // (on its way)
      const sx = Math.round(s.x - cx), sy = Math.round(s.y - cy), tall = drawFriend(ctx, this.art, s, cx, cy);
      if (s.hp < s.maxHp) {
        const w = 16, f = Math.max(0, s.hp / s.maxHp);
        ctx.fillStyle = '#120c14'; ctx.fillRect(sx - w / 2 - 1, sy - tall - 6, w + 2, 4);
        ctx.fillStyle = '#bfe9ff'; ctx.fillRect(sx - w / 2, sy - tall - 5, Math.max(1, Math.round(w * f)), 2);
      }
    } });
    return out;
  }

  drawGround(ctx, cx, cy, t) {
    for (const g of this.groundFx) g.draw(ctx, cx, cy, t, g);
    this.fx.drawGround(ctx, cx, cy);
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
    const lift = (e.T.float ? 5 + Math.round(Math.sin(t * 4 + e.x) * 2) : 0) + (e.air ? Math.round(Math.sin(Math.min(1, e.air.t / e.air.max) * Math.PI) * e.air.h) : 0);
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

  // over the dark: whatever is about to hurt somebody. A light is for looking about with, not for finding out what hit you
  drawDark(ctx, cx, cy) {
    echo.on = false; for (const [fn, a] of echo.list) fn(...a); echo.list.length = 0;
    for (const p of this.proj) if (p.team === 'enemy') { const x = Math.round(p.x - cx), y = Math.round(p.y - cy); if (x < -20 || y < -20 || x > ctx.canvas.width + 20 || y > ctx.canvas.height + 20) continue; if (p.draw) p.draw(ctx, x, y, p); }
    for (const e of this.enemies) if (e.state === 'windup' && !e.boss && !e.dead && !e.custom) { const x = Math.round(e.x - cx), y = Math.round(e.y - cy); if (e.T.aoe) { const u = 1 - e.t / e.T.windup, ax = x + (e.dir === 'right' ? 14 : -14); ctx.fillStyle = `rgba(255,80,40,${0.2 + 0.4 * u})`; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; ctx.fillRect(Math.round(ax + Math.cos(a) * e.T.aoe), Math.round(y + Math.sin(a) * e.T.aoe * 0.6), 2, 2); } } else { ctx.fillStyle = '#ff5a3a'; ctx.fillRect(x - 1, y - 38, 2, 5); ctx.fillRect(x - 1, y - 32, 2, 2); } }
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
      if (p.draw) { if (p.team === 'fx') ctx.globalAlpha = 0.5; p.draw(ctx, Math.round(p.x - cx), Math.round(p.y - cy), p); ctx.globalAlpha = 1; continue; }
      if (p.kind === 'spell') { orb(ctx, Math.round(p.x - cx), Math.round(p.y - cy), p); continue; }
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
    // shots made of light glow in the dark
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of this.proj) if (p.glowR && !(p.delay > 0)) { const q = p.team === 'fx' ? 0.4 : 1; glow(ctx, p.x - cx, p.y - cy, p.glowR * 0.9, p.pal.c, 0.7 * q); glow(ctx, p.x - cx, p.y - cy, p.glowR * 0.4, p.pal.hi, 0.9 * q); }
    ctx.restore();
    this.fx.drawOver(ctx, cx, cy);
    for (const e of this.enemies) if (e.drawOver && !e.dead) e.drawOver(ctx, cx, cy, t);
  }

  drawNumbers(ctx, cx, cy) {
    for (const n of this.nums) {
      ctx.globalAlpha = n.t > 0.6 ? 1 - (n.t - 0.6) / 0.3 : 1;
      drawNumber(ctx, n.v, n.x - cx, n.y - cy - n.t * 22, n.color);
    }
    ctx.globalAlpha = 1;
  }

  lights() {
    const out = this.proj.filter((p) => p.kind !== 'snowball').slice(0, 26).map((p) => ({ x: p.x, y: p.y, c: p.pal && pure(p.pal.c), r: p.team === 'fx' ? 9 : p.pal ? 18 : p.team === 'enemy' && p.hr ? 11 : 26, cold: p.kind === 'bolt' || p.cold }));
    out.push(...this.fx.lights());
    for (const e of this.enemies) if (e.light) out.push({ x: e.x, y: e.y - e.light.h, r: e.light.r, cold: e.light.cold, c: e.light.c, full: e.light.full });
    for (const k of this.pickups) if (k.kind === 'key') out.push({ x: k.x, y: k.y - 20, r: 50 });
    for (const k of this.pickups) if (k.kind === 'potion' || k.kind === 'gift' || k.kind === 'star' || k.kind === 'item') out.push({ x: k.x, y: k.y - 10, r: 22, cold: k.kind !== 'potion' });
    return out;
  }
}
