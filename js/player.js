// Santa: movement, dash and roll, basic attacks, skill-tree abilities, taking hits.
import { AB, SLOT_KEYS, slotsAt, usable, build, PALS, POINTS_PER_LEVEL } from './abilities.js';
import { countBits, FULL } from './flake.js';
import { Cast, CAST } from './casts.js';
import './casts2.js';
import './casts3.js';
import { traitsUpdate, traitsStrike, traitsHurt, traitsLast } from './traits.js';
import { starShot, arrowShot } from './friends.js';
import { yetiBlow, YETI_BLOW, YETI_AT } from './heroes.js';
import { sfx } from './audio.js';
import { ITEMS, START_INVENTORY } from './items.js';
import { gearStats, GEAR, ACTIVES } from './gear.js';

const ANG = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const dirOf = (a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return Math.abs(c) > Math.abs(s) * 0.9 ? (c > 0 ? 'right' : 'left') : s > 0 ? 'down' : 'up';
};
export const DASH_CD = 2.0, ROLL_CD = 1.5, ROLL_T = 0.28;
const BUFFERED = ['roll', 'dash', 'attack', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'potion', 'gift', 'gear'];

export class Player {
  constructor(x, y, art) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.dir = 'down'; this.anim = 0; this.art = art;
    this.level = 1; this.xp = 0; this.points = 0; this.flakes = {}; this.slots = [null, null, null, null, null, null]; this.uses = {}; this.coldN = 0; this._hpMax = 100;
    // Santa's own stats; worn gear is added on top (see the getters below), so saves keep them apart
    this._b = { power: 10, maxHp: 100, armor: 0, speed: 104 };
    this.gear = { weapon: null, hat: null, robe: null, boots: null };
    this.bag = []; this.cookies = 0; this.char = 'santa';
    this.hp = 100;
    this.path = null;
    this.cd = { basic: 0, Q: 0, R: 0, T: 0, F: 0, Z: 0, X: 0, dash: 0, roll: 0, potion: 0, gift: 0, gear: 0 };
    this.cdMax = { basic: 0.4, Q: 1, R: 1, T: 1, F: 1, Z: 1, X: 1, dash: DASH_CD, roll: ROLL_CD, potion: 1, gift: 0.7, gear: 1 };
    this.inv = START_INVENTORY();
    this.attackT = 0; this.attackAng = 0; this.combo = 0; this.comboT = 0; this.castT = 0;
    this.invuln = 0; this.flash = 0; this.dead = false;
    this.dashT = 0; this.trail = [];
    this.rollT = 0; this.rollAng = 0;
    this.twirlT = 0; this.twirlTick = 0; this.beamT = 0; this.beamTick = 0; this.beamAng = 0;
    this.shield = 0; this.shieldT = 0; this.warmCd = 0;
  }

  // ---- gear: stats from what Santa is wearing (recomputed when the gear changes)
  gs() {
    if (this._gref !== this.gear || this._gdirty || !this._gs) { this._gref = this.gear; this._gdirty = false; this._gs = gearStats(this.gear); if (this.bless?.sp) for (const s of this.bless.sp) this._gs.specials.add(s); } // (and what a run of Endless Waves has given)
    return this._gs;
  }
  has(special) { return this.gs().specials.has(special); }
  // (the Yeti's Mantle: for a moment after a roll, everything hits two and a half times as hard)
  get power() { return (this._b.power + this.gs().power) * (this.avalancheT > 0 ? 2.5 : 1); }
  set power(v) { this._b.power = v / (this.avalancheT > 0 ? 2.5 : 1) - this.gs().power; }
  get maxHp() { return (this._hpMax = Math.round((this._b.maxHp + this.gs().hp + (this.kit().pas.hp || 0)) * (1 + (this.bless?.hp || 0)))); }
  set maxHp(v) { this._b.maxHp = v / (1 + (this.bless?.hp || 0)) - this.gs().hp - (this.kit().pas.hp || 0); }
  get armor() { return this._b.armor + this.gs().armor; }
  set armor(v) { this._b.armor = v - this.gs().armor; }
  get speed() { return this._b.speed + this.gs().speed + (this.kit().pas.speed || 0); }
  set speed(v) { this._b.speed = v - this.gs().speed - (this.kit().pas.speed || 0); }
  // put an item on (it leaves the bag; whatever was worn there goes back into the bag)
  equip(id) {
    const g = GEAR[id];
    if (!g) return false;
    const i = this.bag.indexOf(id);
    if (i < 0) return false;
    const old = this.gear[g.slot], frac = this.hp / this.maxHp;
    this.bag.splice(i, 1);
    if (old) this.bag.push(old);
    this.gear = { ...this.gear, [g.slot]: id };
    this.hp = Math.max(1, Math.min(this.maxHp, Math.round(frac * this.maxHp)));
    return true;
  }
  unequip(slot) {
    const id = this.gear[slot];
    if (!id) return false;
    const frac = this.hp / this.maxHp;
    this.bag.push(id);
    this.gear = { ...this.gear, [slot]: null };
    this.hp = Math.max(1, Math.min(this.maxHp, Math.round(frac * this.maxHp)));
    return true;
  }

  /* ---- abilities: what is bought (flakes: id -> parts, one bit each) and what is selected (slots) */
  kit() {
    if (this._kit && this._kf === this.flakes && this._ks === this.slots && this._kn === this.kitN) return this._kit;
    this._kf = this.flakes; this._ks = this.slots; this._kn = this.kitN;
    const k = { act: {}, pas: {}, low: {} };
    (this.slots || []).slice(0, slotsAt(this.level)).forEach((id, i) => {
      const mask = id && this.flakes[id];
      if (!mask || !(mask & 1) || !usable(this.path, id)) return;
      const ab = AB[id], B = build(ab, mask);
      if (ab.type === 'a') k.act[SLOT_KEYS[i]] = { ab, mask, S: B };
      else { for (const q in B.pas) k.pas[q] = (k.pas[q] || 0) + B.pas[q]; for (const q in B.low) k.low[q] = (k.low[q] || 0) + B.low[q]; }
    });
    return (this._kit = k);
  }
  // one passive number. Below half health, some passives are stronger.
  pas(k) { const K = this.kit(); return (this.hp < this._hpMax * 0.5 ? K.low : K.pas)[k] || 0; }
  touchKit() { this.kitN = (this.kitN || 0) + 1; }
  learn(id, arm, fork, bit) { this.flakes = { ...this.flakes, [id]: (this.flakes[id] || 0) | bit }; this.points--; }
  spent() { let n = 0; for (const id in this.flakes) n += countBits(this.flakes[id]); return n; }
  kindMult(kind) { return 1 + this.pas(kind === 'm' ? 'melee' : 'ranged'); }
  armorTotal() { return this.armor + this.pas('armor'); }
  meleeMult() { return this.kindMult('m'); }
  attackPace() { return 1 / ((1 + this.pas('atk') + (this.bless?.atk || 0)) * (this.songT > 0 ? 1.2 : 1)); }
  recharge() { return (this.boons?.laptop ? 0.9 : 1) * (1 - this.gs().cdr) * (1 - Math.min(0.4, this.pas('cdr'))) * (this.path === 'magic' ? 0.9 : 1) * (1 - Math.min(0.5, this.bless?.cdr || 0)); }
  // everything that makes a blow of ours land harder (called for every blow, whatever threw it)
  striking(e, raw, o, combat) {
    if (o.plain) return raw; // (a bite's afterpain, an echo: already counted)
    let m = 1 + this.pas('all') + (this.songT > 0 ? 0.15 : 0) + this.setMight(e, o, combat);
    if (e.boss) m += this.pas('bossMul');
    if (e.stunT > 0) m += this.pas('held');
    if (this.pas('company')) m += this.pas('company') * Math.min(4, combat.sentries.length + (combat.friendsNear ? combat.friendsNear(this) : 0));
    if (this.hideT > 0 && raw > this.power * 0.8) { m *= this.hideMul || 2; this.hideT = 0; combat.fx.blast(e.x, e.y, 26, AB.smoke.pal, 0.5, 1, { small: true }); }
    const crit = this.pas('crit');
    if (crit && Math.random() < crit) {
      m *= 2 + this.pas('critMul'); o.lucky = true; combat.fx.wave(e.x, e.y, 24, AB.luckybell.pal, { w: 4 }); combat.fx.sparks(e.x, e.y - 12, 10, 100, AB.luckybell.pal.x); sfx('bell', 0.35);
      if (this.pas('critHeal')) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.pas('critHeal'));
    }
    const slow = this.pas('slow'); if (slow) o.slow = Math.max(o.slow || 0, slow);
    let ice = this.pas('froze') > 0 && Math.random() < this.pas('froze');
    if (this.pas('cold') && ++this.coldN >= Math.max(4, Math.round(10 / this.pas('cold')))) { this.coldN = 0; ice = true; }
    if (ice && !e.object) { o.stun = Math.max(o.stun || 0, 0.9); o.frost = true; combat.fx.wave(e.x, e.y, 20, AB.coldsnap.pal, { w: 3 }); combat.fx.spikes([[e.x - 7, e.y, 12], [e.x, e.y + 2, 18], [e.x + 7, e.y, 13]], AB.coldsnap.pal, 0.6); sfx('freeze', 0.3); }
    return raw * m * traitsStrike(this, e, raw * m, o, combat);
  }
  // what worn sets add to a blow (gear.js, SETS)
  setMight(e, o, combat) {
    const S = this.gs().specials; let m = this.bless?.power || 0;
    if (S.has('champion')) m += 0.12;
    if (S.has('radiant') && this.hp > this._hpMax * 0.75) m += 0.2;
    if (S.has('lastember')) m += 0.3 * (1 - Math.min(1, this.hp / (this._hpMax || this.maxHp)));
    if (S.has('shadow') && e.hp < e.maxHp / 3) m += 0.35;
    if (this.dawnT > 0) m += 0.08 * this.dawnN;
    if (S.has('midnight') && (this.strokeN = (this.strokeN || 0) + 1) % 12 === 0) { m += 3; o.lucky = true; combat.fx.wave(e.x, e.y, 34, PALS.moon, { w: 5 }); combat.burst(e.x, e.y - 12, ['#c9d4ff', '#ffffff', '#9fb0ff'], 16, 120); sfx('bell', 0.8); }
    if (S.has('frostbite') && (e.slowT > 0 || e.stunT > 0)) m += 0.15;
    if (this.feastT > 0) m += 0.15;
    if (this.wakeT > 0) m += 0.05 * this.wakeN;
    if (this.heartT > 0) m += 0.06 * this.heartN;
    if (S.has('timber') && (this.timberN = (this.timberN || 0) + 1) % 5 === 0) { m += 1; o.lucky = true; combat.burst(e.x, e.y - 12, ['#e0b070', '#ffffff', '#8a5a3a'], 9, 90); sfx('bigHit', 0.4); }
    return m;
  }
  // a defeated foe (Wolfwinter, and what the shadow left)
  setKill(combat) {
    if (this.has('shadow') && !this.dead) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.04); combat.fx.motes(this.x, this.y - 6, 4, 12, ['#ff5a3c', '#ffb04a']); }
    if (!this.has('packheart')) return;
    this.heartN = Math.min(5, (this.heartT > 0 ? this.heartN : 0) + 1); this.heartT = 6; combat.fx.motes(this.x, this.y - 6, 3 + this.heartN, 12, PALS.moon.x);
  }
  // an ability has been cast (the Bell-Ringer, the Northern Lights, the Stargazer, Christmas Morning)
  setCast(slot, combat) {
    const S = this.gs().specials;
    if (S.has('aurorawake')) { this.wakeN = Math.min(5, (this.wakeT > 0 ? this.wakeN : 0) + 1); this.wakeT = 6; combat.fx.motes(this.x, this.y - 4, 4 + this.wakeN * 2, 16, ['#6dffb0', '#c98aff', '#ffffff'], { up: 40 }); }
    if (S.has('morning')) { this.dawnN = Math.min(3, (this.dawnT > 0 ? this.dawnN : 0) + 1); this.dawnT = 6; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.04); combat.fx.motes(this.x, this.y - 4, 4 + this.dawnN * 3, 16, ['#ff7ab8', '#ffe9a0', '#ffffff'], { up: 40 }); }
    if (S.has('encore') && Math.random() < 0.2) { const u = this.uses[slot]; if (u) { u.t = 0.05; this.cd[slot] = 0.05; combat.fx.wave(this.x, this.y, 24, PALS.star, { w: 3 }); sfx('coin', 0.5); } }
    if (S.has('toll') && (this.tollN = (this.tollN || 0) + 1) % 4 === 0) { sfx('bell', 1); sfx('boom', 0.5); combat.shake(3); for (const r of [44, 78, 108]) combat.ring(this.x, this.y - 4, r, '#ffe066', '#ffffff'); combat.hitCircle(this.x, this.y - 6, 108, this.power * 1.8, 160, { stun: 1 }); }
  }
  // extra cookies found (lucky hats, the Elf's deep pockets)
  cookieBonus() { return (this.has('luck') ? 0.5 : 0) + this.pas('luck') + (this.char === 'krampus' ? 0.5 : 0); }
  // Christmas Crunch's Jolly Grit: melee hits heal Santa a little
  mOpts(o) {
    const leech = (this.path === 'crunch' ? 0.02 : 0) + (this.has('leech') ? 0.03 : 0) + this.pas('leech');
    if (this.has('chill')) o = { ...o, slow: Math.max(o.slow || 0, 0.9) };
    return leech ? { ...o, leech } : o;
  }
  mobilityMult() { return (this.has('swiftwing') ? 0.7 : 1) * (1 - Math.min(0.6, this.pas('mob'))) * (this.boons?.sportscar ? 0.75 : 1) * (this.has('sprint') ? 0.75 : 1) * (this.char === 'elf' ? 0.8 : 1); }
  // every level asks for more than the one before it: 22 more each time, and from level 14 on (foes are worth more by then,
  // and the places of Part Two pay better still) by a step that itself keeps growing
  xpNeeded() { const L = this.level; return 20 + (L - 1) * 22 + Math.round(1.6 * Math.max(0, L - 14) ** 2); }
  addXp(n, onLevel) {
    this.xp += n;
    while (this.xp >= this.xpNeeded()) {
      this.xp -= this.xpNeeded();
      this.level++;
      this.points += POINTS_PER_LEVEL; this.touchKit(); // (a new level may open a slot)
      this.maxHp += 15; this.power += 3; this.hp = this.maxHp; // each level is a real step up
      onLevel && onLevel(this.level);
    }
  }

  aimAngle(combat, range, aimAt) {
    if (aimAt) return Math.atan2(aimAt.y - (this.y - 14), aimAt.x - this.x);
    const t = combat.nearest(this.x, this.y - 12, range);
    if (t) return Math.atan2(t.y - 10 - (this.y - 14), t.x - this.x);
    return ANG[this.dir];
  }

  update(dt, input, world, frozen, combat) {
    this.leechBank = Math.min(this.maxHp * 0.08, (this.leechBank ?? this.maxHp * 0.08) + this.maxHp * 0.05 * dt);
    if (combat && combat.leeched) { const h = Math.min(combat.leeched, this.leechBank); this.leechBank -= h; if (!this.dead) this.hp = Math.min(this.maxHp, this.hp + h); combat.leeched = 0; }
    for (const k in this.cd) if (!SLOT_KEYS.includes(k)) this.cd[k] = Math.max(0, this.cd[k] - dt);
    for (const k of SLOT_KEYS) { // each slot recharges one use at a time
      const u = this.uses[k], a = this.kit().act[k];
      if (!u) { this.cd[k] = Math.max(0, this.cd[k] - dt); continue; }
      const most = a ? a.S.charges : 1;
      if (this.cd[k] < u.t && u.n <= 0) u.t = this.cd[k]; // (a defeated foe took a second off)
      if (u.n < most) { u.t -= dt; if (u.t <= 0) { u.n++; u.t = u.n < most ? this.cdMax[k] : 0; } }
      this.cd[k] = u.n > 0 ? 0 : Math.max(0, u.t);
    }
    for (const k of ['guardT', 'firmT', 'songT', 'burstT', 'hideT', 'breathT', 'lastCd', 'pieceCd', 'feastT', 'wakeT', 'heartT', 'dawnT', 'lampCd']) if (this[k] > 0) this[k] -= dt;
    if (this.songT > 0 && combat && Math.random() < dt * 8) combat.fx.motes(this.x, this.y - 6, 1, 14, PALS.gold.x);
    if (this.hideT > 0 && combat && Math.random() < dt * 20) combat.fx.motes(this.x, this.y - 6, 1, 12, PALS.soot.x, { flake: 0 });
    this.invuln = Math.max(0, this.invuln - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.comboT = Math.max(0, this.comboT - dt);
    this.warmCd = Math.max(0, this.warmCd - dt);
    if (this.attackT > 0) this.attackT -= dt;
    if (this.castT > 0) this.castT -= dt;
    if (this.shieldT > 0 && (this.shieldT -= dt) <= 0) { this.shield = 0; this.shieldOn = null; }
    this.decayTrail(dt);
    if (this.dead) return;
    // remember presses for a moment, so a button hit mid-dash or mid-roll still happens
    this.buf = this.buf || {};
    for (const a of BUFFERED) {
      if (!frozen && input.pressed(a)) this.buf[a] = 0.3;
      else if (this.buf[a] > 0) this.buf[a] -= dt;
    }
    if (this.avalancheT > 0) this.avalancheT -= dt;
    if (this.graceT > 0) this.graceT -= dt;
    if (this.meltT > 0) this.meltT -= dt;
    // the Evil Snowman heals standing still; the Yeti's Lost Mittens keep it warm
    if (this.char === 'snowman' && !this.moving && !frozen) this.hp = Math.min(this.maxHp, this.hp + 2 * dt);
    // the Coal-Eyed Top Hat: a burning coal at the nearest foe every few seconds
    if (combat && !frozen && this.has('coaleyes')) {
      this.coalCd = (this.coalCd ?? 2) - dt;
      if (this.coalCd <= 0) {
        let best = null, bd = 230;
        for (const e of combat.enemies) { if (e.dead || e.object || e.untargetable) continue; const d = Math.hypot(e.x - this.x, e.y - this.y); if (d < bd) { bd = d; best = e; } }
        if (best) {
          this.coalCd = 3;
          const a = Math.atan2(best.y - 10 - (this.y - 22), best.x - this.x);
          combat.shoot({ x: this.x, y: this.y - 22, ang: a, speed: 260, dmg: this.power * 1.2, team: 'player', kind: 'ember', life: 1.4 });
          combat.burst(this.x, this.y - 24, ['#ff3a2a', '#ff8a2a'], 6, 40); sfx('magic', 0.4);
        } else this.coalCd = 0.5;
      }
    }
    this.hp = Math.min(this.maxHp, this.hp + (this.pas('regen') + (this.moving ? this.pas('moveRegen') : 0)) * dt);
    if (this.bless?.regen) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.bless.regen * dt);
    if (this.gs().regen && !this.dead) this.hp = Math.min(this.maxHp, this.hp + this.gs().regen * dt);
    if (this.has('company')) {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.01 * dt);
      if (combat && (this.tableT = (this.tableT || 0) - dt) <= 0) { this.tableT = 2.5; if (combat.aid && combat.friendsNear && combat.friendsNear(this)) { combat.aid({ x: Math.round(this.x), y: Math.round(this.y), r: 140, heal: 0.025 }); combat.fx.wave(this.x, this.y, 70, PALS.hearth, { w: 2, max: 0.7 }); } }
    }
    if (combat) traitsUpdate(this, dt, combat, frozen);
    if (this.sled) { this.sled.drive(dt, input, world, frozen, combat); return; } // (the Sled Race, sled.js)
    if (this.leapT > 0) { this.updateLeap(dt, combat, world); return; }
    const rad = this.pas('aura');
    if (rad && combat) {
      this.auraT = (this.auraT || 0) - dt; const bite = this.auraT <= 0; if (bite) this.auraT = 0.8;
      for (const e of combat.enemies) if (!e.dead && !e.object && Math.hypot(e.x - this.x, e.y - this.y) < rad) { e.slowT = Math.max(e.slowT, 0.3); if (bite) combat.damage(e, this.power * this.pas('auraDmg') * this.kindMult('r'), 0, 0, { frost: true }); }
      if (bite) combat.fx.wave(this.x, this.y, rad, PALS.frost, { w: 2, max: 0.8 });
      if (Math.random() < dt * 14) combat.fx.motes(this.x, this.y, 1, rad, PALS.frost.x, { up: 14 });
    }
    // carried along: a sled, a stampede, a slide
    if (this.run) {
      const r = this.run, steer = frozen || !r.steer ? null : input.move();
      r.t -= dt;
      if (steer && Math.hypot(steer.x, steer.y) > 0.3) { const w = Math.atan2(steer.y, steer.x); r.a += Math.atan2(Math.sin(w - r.a), Math.cos(w - r.a)) * Math.min(1, dt * 6); }
      this.vx = Math.cos(r.a) * r.speed; this.vy = Math.sin(r.a) * r.speed; this.dir = dirOf(r.a); this.moving = true; this.anim += dt * 14;
      this.trail.push({ x: this.x, y: this.y, t: 0.25, dir: this.dir });
      for (let i = 0; i < 4; i++) { this.vx = Math.cos(r.a) * r.speed; this.vy = Math.sin(r.a) * r.speed; this.tryMove((this.vx * dt) / 4, (this.vy * dt) / 4, world, false); }
      r.tick(dt);
      if (r.t <= 0) { this.run = null; r.end(); this.exitMove(input, frozen, 260); }
      return;
    }

    this.updateFeel(dt, combat);
    const want0 = (a) => !frozen && this.buf[a] > 0;
    // rolling: a hop-and-tumble you can't be hit during
    if (this.rollT > 0) {
      this.rollT -= dt;
      const steer = frozen ? null : input.move();
      if (steer && Math.hypot(steer.x, steer.y) > 0.3) {
        const want = Math.atan2(steer.y, steer.x);
        this.rollAng += Math.atan2(Math.sin(want - this.rollAng), Math.cos(want - this.rollAng)) * Math.min(1, dt * 7);
      }
      // holding the button stretches the roll into a longer leap (like holding jump)
      const elapsed = this.rollMax - this.rollT;
      if (!this.rollLong && elapsed > 0.16 && !frozen && input.held('roll')) { this.rollLong = true; this.rollT += 0.1; this.rollMax += 0.1; this.vz += 70; }
      // the hop: rises gently, falls fast, so landings feel snappy instead of floaty
      this.vz -= (this.vz > 0 ? 900 : 1900) * dt;
      this.z = Math.max(0, this.z + this.vz * dt);
      const sp = 170 + 300 * Math.max(0, this.rollT / this.rollMax) + this.rollBoost;
      this.rollBoost = Math.max(0, this.rollBoost - 900 * dt);
      this.vx = Math.cos(this.rollAng) * sp; this.vy = Math.sin(this.rollAng) * sp;
      this.tryMove(this.vx * dt, this.vy * dt, world, false);
      // chain: dash out of the back half of a roll, keeping the speed
      if (elapsed > this.rollMax * 0.5 && want0('dash') && this.cd.dash <= 0) { this.land(combat, true); this.buf.dash = 0; return this.dash(); }
      if (this.rollT <= 0) { this.land(combat); this.exitMove(input, frozen, 190); }
      return;
    }
    // dashing
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.trail.push({ x: this.x, y: this.y, t: 0.25, dir: this.dir });
      for (let i = 0; i < 4; i++) this.tryMove((this.vx * dt) / 4, (this.vy * dt) / 4, world, false);
      if (this.has('comettrail')) { combat.hitCircle(this.x, this.y - 8, 26, this.power * 1.8, 150, { once: (this.dashHit = this.dashHit || new Set()), slow: 0.6 }); combat.fx.sparks(this.x, this.y - 10, 4, 60, ['#ff8a2a', '#ffd36b', '#ffffff'], { life: 0.5 }); }
      if (Math.random() < 0.7) combat.parts.push({ x: this.x + (Math.random() - 0.5) * 8, y: this.y - 1, vx: -this.vx * 0.1, vy: -10 - Math.random() * 20, life: 0.35, max: 0.35, c: '#e8eef8', size: 2, grav: 40 });
      // chain: roll straight out of a dash and keep its speed
      if (want0('roll') && this.cd.roll <= 0) { this.buf.roll = 0; this.dashT = 0; return this.roll(Math.hypot(this.vx, this.vy) - 380); }
      if (this.dashT <= 0) {
        this.exitMove(input, frozen, 260);
      }
      return;
    }

    const m = frozen ? { x: 0, y: 0 } : input.move();
    const onIce = world.isIce(this.x, this.y) && !this.pas('steady');
    const slow = this.beamT > 0 || this.breathT > 0 ? 0.55 : this.twirlT > 0 ? 1 : this.attackT > (this.char === 'yeti' ? YETI_BLOW[this.combo === 1 ? 1 : 0] - 0.22 : 0) ? 0.8 : this.castT > 0 ? 0.75 : 1;
    this.slowT = Math.max(0, (this.slowT || 0) - dt * (1 + 5 * this.pas('steady')));
    if (this.breathT > 0) this.dirAim = this.aimAngle(combat, 170, input.aimAt);
    const debuff = this.slowT > 0 ? 0.55 : 1;
    const boon = (this.boons?.phone ? 1.1 : 1) * (this.burstT > 0 ? 1.35 : 1) * (this.traitSpeed || 1) * (this.has('champion') ? 1.1 : 1) * (this.heartT > 0 ? 1 + 0.04 * this.heartN : 1) * (1 + (this.bless?.speed || 0));
    const tx = m.x * this.speed * slow * debuff * boon, ty = m.y * this.speed * slow * debuff * boon;
    // velocity moves toward the target at a fixed rate: quick to build, a short natural slide to a stop,
    // an extra-strong pull when turning back, and leftover speed from a dash or roll bleeds off smoothly
    const sp0 = Math.hypot(this.vx, this.vy), maxSp = this.speed * boon;
    const turning = tx * this.vx + ty * this.vy < 0;
    const rate = onIce ? 150 : sp0 > maxSp * 1.05 ? 1500 : !(tx || ty) ? 950 : turning ? 2600 : 1150;
    const dvx = tx - this.vx, dvy = ty - this.vy, dl = Math.hypot(dvx, dvy), stepV = rate * dt;
    if (dl <= stepV) { this.vx = tx; this.vy = ty; } else { this.vx += (dvx / dl) * stepV; this.vy += (dvy / dl) * stepV; }
    // a hard turn at speed kicks up a spray of snow
    if (turning && sp0 > maxSp * 0.7 && !onIce) { this.skid(combat); }
    this.tryMove(this.vx * dt, this.vy * dt, world, onIce);
    const busy = this.attackT > 0 || this.castT > 0 || this.beamT > 0;
    if (Math.hypot(m.x, m.y) > 0.1 && !busy) this.dir = dirOf(Math.atan2(m.y, m.x));
    const sp = Math.hypot(this.vx, this.vy);
    const wasMoving = this.moving;
    this.moving = sp > 12 && Math.hypot(m.x, m.y) > 0.1;
    if (this.moving && !wasMoving) { this.sqx = 0.9; this.sqy = 1.1; } // a little lean into the first step
    const before = Math.floor(this.anim);
    this.anim = this.moving ? this.anim + dt * (sp / 11) : 0;
    // footsteps: a crunch, a print in the snow and a puff of powder on every step
    if (this.moving && Math.floor(this.anim) !== before && Math.floor(this.anim) % 2 === 0) this.step(combat, onIce);
    this.moveDir = Math.hypot(m.x, m.y) > 0.2 ? Math.atan2(m.y, m.x) : null;

    if (this.twirlT > 0) this.twirlT -= dt;
    if (this.beamT > 0) {
      this.beamT -= dt;
      const want = this.aimAngle(combat, 170, input.aimAt);
      this.beamAng += Math.atan2(Math.sin(want - this.beamAng), Math.cos(want - this.beamAng)) * Math.min(1, dt * 6);
      this.dir = dirOf(this.beamAng);
    }

    if (frozen) return;
    const want = (a) => this.buf[a] > 0;
    const use = (a) => { this.buf[a] = 0; };
    if (want('roll') && this.cd.roll <= 0) { use('roll'); this.breathT = 0; return this.roll(); }
    if (want('dash') && this.cd.dash <= 0) { use('dash'); return this.dash(); }
    this.actions(combat, world, input);
  }
  // whatever else was pressed: potions, the weapon's own ability, spells, plain blows
  actions(combat, world, input) {
    const want = (a) => this.buf[a] > 0, use = (a) => { this.buf[a] = 0; };
    if (want('potion')) { use('potion'); this.useItem('potion', combat); }
    if (want('gift')) { use('gift'); if (this.inv.gift !== undefined) this.useItem('gift', combat, input.aimAt); }
    if (want('gear')) { use('gear'); this.useGear(combat, input.aimAt); }
    if (input.aimAt) this.dir = dirOf(Math.atan2(input.aimAt.y - (this.y - 14), input.aimAt.x - this.x));
    SLOT_KEYS.forEach((s, i) => {
      const a = 'a' + (i + 1);
      if (!want(a)) return;
      const res = this.useSlot(s, combat, world, input.aimAt);
      if (res !== 'cooldown') use(a);
    });
    if ((want('attack') || input.held('attack')) && this.cd.basic <= 0 && this.beamT <= 0 && this.twirlT <= 0) { use('attack'); this.basicAttack(combat, input.aimAt); }
  }

  // drink or use an item from the inventory; a message explains when it can't be used
  useItem(id, combat, aim) {
    const it = ITEMS[id];
    if (!it || !it.use) return;
    if (this.noPotion && id === 'potion') { this.itemMsg = 'No potions here: win it fair'; return; }
    if (!(this.inv[id] > 0)) { this.itemMsg = `No ${it.name.toLowerCase()}s left`; return; }
    if (this.cd[id] > 0) return;
    const why = it.use(this, combat, aim, ANG[this.dir]); if (why === '') return;
    if (why) { this.itemMsg = why; return; }
    this.inv[id]--;
    this.cd[id] = this.cdMax[id] || 0;
  }
  // a legendary weapon's own ability (the gear key)
  useGear(combat, aimAt) {
    const act = this.gs().active;
    if (!act) { this.itemMsg = 'Only legendary weapons and finer have an ability to use'; return; }
    if (this.cd.gear > 0 || this.dead) return;
    const A = ACTIVES[act];
    this.cd.gear = this.cdMax.gear = A.cd * (1 - this.gs().cdr);
    const P = this.power, x = this.x, y = this.y;
    const aim = aimAt ? Math.atan2(aimAt.y - (y - 14), aimAt.x - x) : ANG[this.dir];
    this.castT = 0.3;
    if (act === 'bells') {
      sfx('coin', 1.2); sfx('boom', 0.9); combat.shake(6);
      for (const r of [40, 70, 95]) combat.ring(x, y - 4, r, '#ffe066', '#ffffff');
      combat.hitCircle(x, y - 6, 95, P * 2.6, 220, this.mOpts({ stun: 1.4 }));
    } else if (act === 'stampede') {
      this.spell('charge', FULL, combat, combat.world, aimAt); sfx('roar', 0.5);
      combat.burst(x, y - 8, ['#fff1b0', '#c4342e', '#ffffff'], 24, 120);
    } else if (act === 'hearth') {
      combat.ring(x, y - 4, 72, '#ff8a2a', '#ffd36b'); combat.burst(x, y - 10, ['#ff8a2a', '#ffd36b', '#d8432b'], 40, 140, -40, 1);
      combat.hitCircle(x, y - 6, 72, P * 2.2, 160, this.mOpts({}));
      const heal = Math.round(this.maxHp * 0.25); this.hp = Math.min(this.maxHp, this.hp + heal); combat.number(x, y - 44, heal, '#7dff9a');
      sfx('boom', 0.7);
    } else if (act === 'starfall') {
      const tx = aimAt ? aimAt.x : x + Math.cos(aim) * 90, ty = aimAt ? aimAt.y + 12 : y + Math.sin(aim) * 70;
      for (let k = 0; k < 9; k++) combat.later(0.12 * k, () => {
        const a = Math.random() * Math.PI * 2, r = Math.random() * 50, sx = tx + Math.cos(a) * r, sy = ty + Math.sin(a) * r * 0.7;
        combat.ring(sx, sy, 26, '#ffe066', '#ffffff'); combat.burst(sx, sy - 6, ['#ffe066', '#ffffff', '#6ab0ff'], 10, 80);
        combat.hitCircle(sx, sy - 6, 28, P * 1.4, 80, { frost: true }); sfx('magic', 0.4);
      });
    } else if (act === 'nova') {
      combat.ring(x, y - 4, 92, '#e3f3ff', '#5b94cd'); combat.ring(x, y - 4, 60, '#ffffff', '#9fdcff');
      combat.burst(x, y - 10, ['#e3f3ff', '#9fdcff', '#ffffff'], 40, 150);
      combat.hitCircle(x, y - 6, 92, P * 1.9, 120, { stun: 2.0, frost: true }); sfx('freeze', 1.2); combat.shake(4);
    } else if (act === 'comet') {
      combat.shoot({ x: x + Math.cos(aim) * 12, y: y - 16 + Math.sin(aim) * 8, ang: aim, speed: 300, dmg: P * 4, team: 'player', kind: 'snowball', size: 9, pierce: true, life: 1.6, slow: 1.5 });
      sfx('magic', 1.2); combat.shake(3);
    }
  }
  // returns a message when the slot can't be used, so the HUD can explain why
  useSlot(slot, combat, world, aimAt) {
    const a = this.kit().act[slot];
    if (!a) { if (SLOT_KEYS.indexOf(slot) < slotsAt(this.level)) this.lastBlocked = slot; return 'locked'; }
    if (this.cd[slot] > 0 || this.run || this.leapT > 0) return 'cooldown';
    const wait = a.S.cd * this.recharge(), u = this.uses[slot] || (this.uses[slot] = { n: a.S.charges, t: 0 });
    u.n = Math.min(u.n, a.S.charges) - 1; if (!(u.t > 0)) u.t = wait;
    this.cdMax[slot] = wait; this.cd[slot] = u.n > 0 ? 0 : u.t;
    this.spell(a.ab.id, a.mask, combat, world, aimAt, slot);
    this.setCast(slot, combat);
    return 'ok';
  }
  // cast an ability with these parts of its snowflake bought
  spell(id, mask, combat, world, aimAt, slot = null, ghost = null) {
    const X = new Cast(this, combat, world, id, mask, aimAt, slot, ghost), { S, fx, ab } = X;
    if (!ghost) {
      this.fromHiding();
      if (S.guard) { this.guardT = Math.max(this.guardT || 0, 1.6); this.guardV = S.guard; }
      if (S.firm) this.firmT = 1.8; if (S.cleanse) this.slowT = 0;
      if (ab.kind === 'r') this.dir = dirOf(X.ang);
    }
    // the snowflake they built blazes under their feet, and light runs in to meet the spell
    fx.sigil(this.x, this.y, 18 + X.tier * 4, ab, mask, 0.8 + X.p * 0.7, { follow: this });
    fx.gather(this, 8 + X.p * 30, 40 + X.p * 34, ab.pal.x); fx.light(this.x, this.y - 12, 60 + X.tier * 16, 0.5, true, ab.pal.c);
    fx.hush(this.x, this.y - 10, 210 + X.tier * 32, 0.4 + X.tier * 0.075, ab.pal.deep, 0.35 + X.tier * 0.17);
    if (X.tier === 4) { fx.finale(this.x, this.y, ab, 74); sfx('finale', ghost ? 0.35 : 1); }
    CAST[id](X);
    if (!ghost && combat.onCast) combat.onCast(X);
  }
  warm(n) {
    const r = this.pas('warm');
    if (!r || !n || this.warmCd > 0) return;
    this.warmCd = 0.4;
    this.hp = Math.min(this.maxHp, this.hp + r);
  }

  // leaving a dash or roll: carry straight on into a run in whatever direction is held
  // leaving a dash or roll: keep some of the speed (capped), steered toward whatever direction is held
  exitMove(input, frozen, cap) {
    const m = frozen ? { x: 0, y: 0 } : input.move();
    const L = Math.hypot(m.x, m.y), sp = Math.min(cap, Math.hypot(this.vx, this.vy));
    if (L > 0.1) { const s = Math.max(sp, this.speed); this.vx = (m.x / L) * s; this.vy = (m.y / L) * s; this.dir = dirOf(Math.atan2(m.y, m.x)); }
    else { const k = sp / (Math.hypot(this.vx, this.vy) || 1) * 0.5; this.vx *= k; this.vy *= k; }
  }
  // squash & stretch springs back to normal; the hop settles; the last hit ages
  updateFeel(dt, combat) {
    this.sqx ??= 1; this.sqy ??= 1; this.sqvx ??= 0; this.sqvy ??= 0;
    this.sqvx += ((1 - this.sqx) * 320 - this.sqvx * 16) * dt; this.sqx += this.sqvx * dt;
    this.sqvy += ((1 - this.sqy) * 320 - this.sqvy * 16) * dt; this.sqy += this.sqvy * dt;
    if (this.lastHit) this.lastHit.age += dt;
    this.prints = (this.prints || []).filter((p) => (p.t -= dt) > 0);
    this.skidCd = Math.max(0, (this.skidCd || 0) - dt);
    if (!(this.rollT > 0)) this.z = 0;
  }
  land(combat, quiet) {
    this.z = 0; this.vz = 0;
    this.sqx = 1.3; this.sqy = 0.72;
    if (!quiet) sfx('land', 0.8);
    for (let i = 0; i < 8; i++) combat.parts.push({ x: this.x + (Math.random() - 0.5) * 14, y: this.y, vx: (Math.random() - 0.5) * 70, vy: -15 - Math.random() * 25, life: 0.4, max: 0.4, c: i % 2 ? '#ffffff' : '#d8e2f0', size: 2, grav: 120 });
  }
  step(combat, onIce) {
    this.stepSide = -(this.stepSide || 1);
    sfx(onIce ? 'stepIce' : 'step', 0.5);
    const a = Math.atan2(this.vy, this.vx), px = -Math.sin(a) * 3 * this.stepSide, py = Math.cos(a) * 2 * this.stepSide;
    if (!onIce && this.char !== 'lostboy') { this.prints.push({ x: this.x + px, y: this.y + py, t: 7 }); if (this.prints.length > 80) this.prints.shift(); }
    combat.parts.push({ x: this.x + px, y: this.y, vx: -this.vx * 0.15 + (Math.random() - 0.5) * 12, vy: -8 - Math.random() * 10, life: 0.3, max: 0.3, c: '#eef3fa', size: 1, grav: 60 });
  }
  skid(combat) {
    if (this.skidCd > 0) return;
    this.skidCd = 0.25;
    this.sqx = 1.2; this.sqy = 0.85;
    sfx('step', 0.9);
    for (let i = 0; i < 7; i++) combat.parts.push({ x: this.x, y: this.y, vx: this.vx * 0.6 + (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, life: 0.35, max: 0.35, c: '#ffffff', size: 2, grav: 140 });
  }
  drawPrints(ctx, cx, cy) {
    for (const p of this.prints || []) {
      ctx.fillStyle = `rgba(120,140,175,${Math.min(0.45, p.t * 0.12)})`;
      ctx.fillRect(Math.round(p.x - cx) - 1, Math.round(p.y - cy), 3, 2);
    }
  }
  roll(boost = 0) {
    this.cd.roll = this.cdMax.roll = ROLL_CD * this.mobilityMult();
    this.rollT = this.rollMax = ROLL_T + (this.has('featherfall') ? 0.07 : 0); this.rollAng = this.moveDir ?? ANG[this.dir];
    if (this.pas('sneak')) this.vanishReady = true;
    if (this.has('swiftwing')) this.burstT = Math.max(this.burstT || 0, 1.2);
    this.rollBoost = Math.max(0, boost); this.rollLong = false;
    if (this.has('avalanche')) this.avalancheT = this.rollT + 0.9;
    this.z = 0; this.vz = 150;
    this.sqx = 0.8; this.sqy = 1.25;
    sfx('roll');
    this.invuln = Math.max(this.invuln, this.rollT + 0.04);
    // late dodge: rolling a split second after a hit lands takes the hit back
    if (this.lastHit && this.lastHit.age < 0.12) {
      this.hp = Math.min(this.maxHp, this.hp + this.lastHit.d);
      this.vx -= this.lastHit.kx; this.vy -= this.lastHit.ky;
      this.lastHit.combat.number(this.x, this.y - 44, this.lastHit.d, '#9fe0ff');
      this.lastHit.combat.burst(this.x, this.y - 16, ['#9fe0ff', '#ffffff'], 12, 70);
      sfx('freeze', 0.6);
      this.lastHit = null;
    }
    this.attackT = 0; this.twirlT = 0; this.beamT = 0;
  }
  dash() {
    this.cd.dash = this.cdMax.dash = DASH_CD * this.mobilityMult();
    const a = this.moveDir ?? ANG[this.dir];
    this.dashT = 0.13; this.dashHit = null;
    if (this.has('swiftwing')) this.burstT = Math.max(this.burstT || 0, 1);
    sfx('dash');
    this.vx = Math.cos(a) * 520; this.vy = Math.sin(a) * 520;
    if (Math.abs(Math.cos(a)) > 0.6) { this.sqx = 1.35; this.sqy = 0.78; } else { this.sqx = 0.78; this.sqy = 1.3; }
    this.invuln = Math.max(this.invuln, 0.1);
    this.dir = dirOf(a);
  }

  // a pose held for a moment (its own picture, where the hero has one)
  strikePose(p, t) { this.pose = p; this.poseT = t; }
  // out of hiding: the next blow is the one that was waited for
  fromHiding() { if (this.unseen) { this.ambush = this.waitM; this.ambushT = 1.6; this.unseen = false; this.stillT = 0; } }
  basicAttack(combat, aimAt) {
    this.fromHiding();
    const ember = this.has('ember') ? 1.15 : 1, cleave = this.has('cleave'); // (gear)
    if (this.char === 'direwolf') {
      // Bite, bite, and a raking claw. Each lunge carries it a little way into the foe.
      const ang = this.aimAngle(combat, 66, aimAt), pal = PALS.moon;
      this.dir = dirOf(ang); this.combo = this.comboT > 0 ? (this.combo + 1) % 3 : 0; this.comboT = 0.65; this.attackAng = ang;
      const claw = this.combo === 2, moon = this.pas('moon') && (this.moonN = (this.moonN || 0) + 1) % 5 === 0, big = claw || moon;
      this.attackT = claw ? 0.24 : 0.18; this.strikePose('act', claw ? 0.22 : 0.16); this.cd.basic = this.cdMax.basic = (claw ? 0.46 : 0.27) * this.attackPace();
      if (!this.run) { this.vx += Math.cos(ang) * (claw ? 150 : 110); this.vy += Math.sin(ang) * (claw ? 120 : 90); }
      sfx('swing', claw ? 1.2 : 0.6); if (!claw) sfx('land', 0.35);
      const r = (claw ? 52 : 42) + (cleave ? 6 : 0) + (moon ? 8 : 0), half = (claw ? 1.35 : 0.85) + (cleave ? 0.5 : 0) + (moon ? 0.4 : 0), mult = this.meleeMult() * (claw ? 2.5 + this.pas('hook') : 1.25) * (moon ? 1 + this.pas('moon') : 1) * ember;
      const n = combat.hitArc(this.x, this.y - 12, ang, r, half, this.power * mult, claw ? 210 : 70, this.mOpts({ melee: true }));
      const bx = this.x + Math.cos(ang) * 28, by = this.y - 12 + Math.sin(ang) * 20;
      if (claw) combat.fx.claws(this.x, this.y - 12, ang, r, pal, 0.26); else combat.fx.jaws(bx, by, ang, moon ? 24 : 12, moon ? PALS.gold : pal, moon ? 0.34 : 0.2);
      if (n && big) { combat.stop(0.03); combat.shake(2); combat.fx.sparks(bx, by, 14, 110, pal.x); }
      if (moon && n) { combat.fx.blast(bx, by + 12, 30, PALS.gold, 0.5, 1, { small: true, cold: false }); sfx('bigHit', 0.8); if (this.pas('feast')) { const h = Math.min(this.maxHp - this.hp, this.maxHp * this.pas('feast')); this.hp += h; if (h >= 1) combat.number(this.x, this.y - 42, h, '#7dff9a'); } }
      if (this.has('ember')) combat.burst(bx, by, ['#ff8a2a', '#ffd36b'], 5, 50);
      if (claw && this.has('quake')) { combat.hitCircle(this.x, this.y - 6, 48, this.power * this.meleeMult() * 0.7, 120, this.mOpts({ stun: 0.3 })); combat.ring(this.x, this.y - 2, 48, '#d4a84a', '#ffffff'); }
      return;
    }
    if (this.char === 'lostboy') {
      // Folded Stars: they drift toward whoever they were meant for
      const ang = this.aimAngle(combat, 200, aimAt), pal = PALS.lamp;
      this.dir = dirOf(ang); this.cd.basic = this.cdMax.basic = 0.36 * this.attackPace(); this.castT = 0.2; this.strikePose('cast', 0.24); sfx('magic', 0.35); sfx('bell', 0.1);
      const star = (a, m, wish) => combat.shoot({ x: this.x + Math.cos(a) * 10, y: this.y - 18 + Math.sin(a) * 6, ang: a, speed: wish ? 420 : 215, dmg: this.power * m * this.kindMult('r'), team: 'player', kind: wish ? 'wish' : 'star', life: wish ? 0.75 : 1.3, seek: wish ? 0 : 2.6, pal, glowR: wish ? 13 : 8, trail: wish ? 1 : 0.5, rad: wish ? 8 : 6, slow: this.has('frost') ? 2 : 0, pierce: wish || this.has('pierce'), chain: this.has('chain'), freeze: this.has('frost') ? 0.15 : 0, draw: starShot(wish) });
      star(ang + (Math.random() - 0.5) * 0.12, 1.05);
      if (this.pas('wish') && (this.wishN = (this.wishN || 0) + 1) % 10 === 0) {
        for (const o of [-0.16, 0, 0.16]) star(ang + o, 0.9 * this.pas('wish'), true);
        combat.fx.wave(this.x, this.y, 26, PALS.star, { w: 3 }); sfx('spell', 0.4); sfx('coin', 0.3);
        if (this.pas('wishcd')) { const s = SLOT_KEYS.filter((q) => this.uses[q]?.t > 0).sort((a, b) => this.uses[b].t - this.uses[a].t)[0]; if (s) { const u = this.uses[s]; u.t = Math.max(0.01, u.t - 3 * this.pas('wishcd')); this.cd[s] = u.n > 0 ? 0 : u.t; } }
      }
      return;
    }
    if (this.char === 'huntsman') {
      // Knife and Bow: whichever suits the distance
      const close = combat.enemies.some((e) => !e.dead && !e.untargetable && Math.hypot(e.x - this.x, e.y - this.y) < 54 + (e.hitRect ? e.hitRect.w / 2 : e.T?.big ? 8 : 0) && (!aimAt || Math.cos(Math.atan2(e.y - this.y, e.x - this.x) - this.aimAngle(combat, 60, aimAt)) > 0.2));
      const swap = this.arm && this.arm !== (close ? 'knife' : 'bow') ? 1.4 : 1; this.arm = close ? 'knife' : 'bow';
      const ang = this.aimAngle(combat, close ? 62 : 230, aimAt); this.dir = dirOf(ang);
      if (swap > 1) { combat.fx.sparks(this.x + Math.cos(ang) * 12, this.y - 16, 10, 70, PALS.gold.x); sfx('zing', 0.35); }
      if (close) {
        this.combo = this.comboT > 0 ? (this.combo + 1) % 3 : 0; this.comboT = 0.6; this.attackT = 0.18; this.attackAng = ang; this.strikePose('act', 0.18);
        this.cd.basic = this.cdMax.basic = (0.29 * this.attackPace()) / (1 + this.pas('katk'));
        const big = this.combo === 2, r = (big ? 46 : 40) + (cleave ? 6 : 0), half = 1.1 + (cleave ? 0.5 : 0), m = this.power * this.meleeMult() * (1.25 + (big ? 0.35 + this.pas('hook') : 0)) * swap * ember, cut = (k, o) => combat.hitArc(this.x, this.y - 12, ang, r, half, m * k, 80, this.mOpts({ melee: true, ...o }));
        sfx('swing', 0.6); cut(1); combat.fx.slash(this.x, this.y - 13, ang + (this.combo - 1) * 0.3, 1, r, PALS.steel, 0.16, this);
        if (Math.random() < this.pas('twice')) combat.later(0.09, () => { const deep = this.pas('deep'); cut(deep ? 1 + 0.4 * deep : 1, { deep: !!deep }); combat.fx.slash(this.x, this.y - 13, ang, 1.1, r + 4, deep ? PALS.gold : PALS.steel, 0.2, this); sfx('zing', 0.3); });
      } else {
        this.cd.basic = this.cdMax.basic = 0.42 * this.attackPace(); this.castT = 0.16; this.strikePose('cast', 0.22); sfx('swing', 0.45);
        this.shaft(combat, ang, 1.2 * swap, swap > 1);
      }
      return;
    }
    if (this.char === 'krampus') {
      // Chain Lash: a long, narrow lash that slows
      const ang = this.aimAngle(combat, 70, aimAt);
      this.dir = dirOf(ang); this.attackT = 0.22; this.attackAng = ang; this.combo = 0;
      this.cd.basic = this.cdMax.basic = 0.42 * this.attackPace();
      sfx('swing', 0.9);
      combat.hitArc(this.x, this.y - 12, ang, 58, 0.55, this.power * this.meleeMult() * 1.3, 120, this.mOpts({ slow: 0.8 }));
      for (let i = 14; i < 58; i += 6) combat.parts.push({ x: this.x + Math.cos(ang) * i, y: this.y - 12 + Math.sin(ang) * i * 0.8, vx: 0, vy: 0, life: 0.18, max: 0.18, c: '#8a909c', size: 2, grav: 0 });
      return;
    }
    if (this.char === 'yeti') {
      // Big Paws: two heavy swipes, the second one harder
      const ang = this.aimAngle(combat, 60, aimAt);
      this.dir = dirOf(ang);
      this.combo = this.comboT > 0 ? (this.combo + 1) % 2 : 0;
      const big = this.combo === 1;
      this.comboT = 0.7; this.attackT = YETI_BLOW[this.combo]; this.attackAng = ang; // (how he moves: yetiBlow in heroes.js)
      this.cd.basic = this.cdMax.basic = (big ? 0.55 : 0.4) * this.attackPace();
      sfx('swing', big ? 1.3 : 0.9);
      combat.hitArc(this.x, this.y - 12, ang, big ? 54 : 48, 1.3, this.power * this.meleeMult() * (big ? 2.0 : 1.5), big ? 280 : 160, this.mOpts({}));
      const px = this.x + Math.cos(ang) * 34, py = this.y - 4 + Math.sin(ang) * 26;
      if (big) combat.later(0.09, () => { if (this.dead) return; combat.shake(3); combat.fx.wave(px, py, 34, PALS.frost, { w: 4 }); combat.fx.sparks(px, py - 4, 18, 120, ['#ffffff', '#dff3ff', '#9fd8ff'], { up: 40 }); sfx('land', 0.7); });
      else combat.fx.sparks(px, py - 8, 8, 90, ['#ffffff', '#dff3ff']);
      return;
    }
    if (this.char === 'snowman') {
      // Coal Toss
      const ang = this.aimAngle(combat, 200, aimAt);
      this.dir = dirOf(ang);
      this.cd.basic = this.cdMax.basic = 0.36 * this.attackPace();
      this.castT = 0.15; sfx('swing', 0.4);
      this.coalShot(combat, ang, this.power * 1.0 * this.kindMult('r'), { pierce: this.has('pierce'), chain: this.has('chain') });
      return;
    }
    if (this.char === 'elf') {
      // the Toy Bow
      const ang = this.aimAngle(combat, 220, aimAt);
      this.dir = dirOf(ang);
      this.cd.basic = this.cdMax.basic = 0.32 * this.attackPace();
      this.castT = 0.15;
      sfx('swing', 0.35);
      const sneak = this.vanishReady ? 1 + this.pas('sneak') : 1; this.vanishReady = false;
      this.shootArrow(combat, ang, this.power * 0.95 * this.kindMult('r') * sneak, sneak > 1);
      return;
    }
    if (this.char === 'reindeer') {
      // Antler Toss: a three-blow combo, the last one a big toss
      const ang = this.aimAngle(combat, 60, aimAt);
      this.dir = dirOf(ang);
      this.combo = this.comboT > 0 ? (this.combo + 1) % 3 : 0;
      this.comboT = 0.6; this.attackT = 0.22; this.attackAng = ang;
      const big = this.combo === 2;
      sfx('swing', big ? 1.3 : 0.8);
      this.cd.basic = this.cdMax.basic = (big ? 0.5 : 0.32) * this.attackPace();
      const mult = this.meleeMult() * 1.4 * (big ? 2.1 + this.pas('hook') : 1) * (this.has('ember') ? 1.15 : 1);

      combat.hitArc(this.x, this.y - 12, ang, (big ? 48 : 40) + (cleave ? 6 : 0), (big ? 1.4 : 1.2) + (cleave ? 0.5 : 0), this.power * mult, big ? 300 : 140, this.mOpts({}));
      if (big) combat.shake(2);
      return;
    }
    if (this.path === 'magic') {
      const ang = this.aimAngle(combat, 180, aimAt);
      this.dir = dirOf(ang);
      this.cd.basic = this.cdMax.basic = 0.34 * this.attackPace(); this.castT = 0.2;
      sfx('magic', 0.5);
      const n = 1 + Math.round(this.pas('split'));
      for (let i = 0; i < n; i++) {
        const a = ang + (i - (n - 1) / 2) * 0.2;
        combat.shoot({ x: this.x + Math.cos(a) * 10, y: this.y - 16 + Math.sin(a) * 6, ang: a, speed: 240, dmg: this.power * 1.1 * this.kindMult('r') / Math.pow(n, 0.42), team: 'player', kind: 'bolt', slow: this.has('frost') ? 2.8 : 1.6,
          pierce: this.has('pierce'), chain: this.has('chain'), freeze: this.has('frost') ? 0.15 : 0 });
      }
      return;
    }
    const ang = this.aimAngle(combat, 60, aimAt);
    this.dir = dirOf(ang);
    this.combo = this.comboT > 0 ? (this.combo + 1) % 3 : 0;
    this.comboT = 0.6;
    this.attackT = 0.22; this.attackAng = ang;
    const crunch = this.path === 'crunch';
    const big = crunch && this.combo === 2;
    sfx('swing', big ? 1.3 : 0.8);
    this.cd.basic = this.cdMax.basic = (crunch ? (big ? 0.48 : 0.3) : 0.38) * this.attackPace();
    const mult = this.meleeMult() * (big ? 1.7 + this.pas('hook') : 1) * (crunch ? 1.5 : 1) * (this.has('ember') ? 1.15 : 1);
    const reach = (crunch ? (big ? 46 : 38) : (big ? 36 : 30)) + (cleave ? 6 : 0), half = (big ? 1.4 : 1.1) + (cleave ? 0.5 : 0);
    const n = combat.hitArc(this.x, this.y - 12, ang, reach, half, this.power * mult, big ? 230 : 110, this.mOpts({}));
    combat.fx.slash(this.x, this.y - 13, ang, half, reach, big ? PALS.gold : PALS.pepper, big ? 0.26 : 0.2, this);
    if (big && n) { combat.fx.wave(this.x + Math.cos(ang) * 26, this.y + Math.sin(ang) * 18, 28, PALS.gold); combat.fx.sparks(this.x + Math.cos(ang) * 28, this.y - 12 + Math.sin(ang) * 18, 14, 110, PALS.pepper.x); combat.stop(0.03); }
    if (this.has('ember')) combat.burst(this.x + Math.cos(ang) * 22, this.y - 12 + Math.sin(ang) * 14, ['#ff8a2a', '#ffd36b'], 5, 50);
    // Bellhollow Hammer: the third blow sends out a shockwave
    if (big && this.has('quake')) {
      combat.hitCircle(this.x, this.y - 6, 48, this.power * this.meleeMult() * 0.7, 120, this.mOpts({ stun: 0.3 }));
      combat.ring(this.x, this.y - 2, 48, '#d4a84a', '#ffffff'); combat.shake(3); sfx('boom', 0.5);
    }
    if (big) combat.shake(2);
  }

  /* ---------------- the Huntsman ---------------- */
  shaft(combat, ang, m, glow) {
    const dmg = this.power * m * this.kindMult('r'), split = this.pas('split3') && (this.splitN = (this.splitN || 0) + 1) % 4 === 0, P = this;
    const arrow = (x, y, a, d, o = {}) => combat.shoot({ x, y, ang: a, speed: 340, dmg: d, team: 'player', kind: 'shaft', life: 1.0, rad: 6, pal: PALS.gold, trail: glow || split ? 0.6 : 0, glowR: glow || split ? 7 : 0, pierce: this.has('pierce'), chain: this.has('chain'), draw: arrowShot(glow || split ? '#ffd36b' : null), ...o,
      hitFn: (e, p) => { combat.damage(e, d, Math.atan2(p.vy, p.vx), 80, { arrow: true, slow: P.has('frost') ? 1.5 : 0, stun: P.has('frost') && Math.random() < 0.15 ? 1 : 0, frost: P.has('frost') }); if (o.then) o.then(e, p); } });
    const then = split ? (e, p) => { const back = Math.atan2(p.vy, p.vx); for (const q of [-0.6, 0, 0.6]) arrow(p.x, p.y, back + q, dmg * 0.45 * this.pas('split3'), { life: 0.45, seek: this.pas('curve') ? 7 : 0, hitSet: new Set([e]), pierce: true, chain: false }); combat.fx.sparks(p.x, p.y, 10, 90, PALS.gold.x); } : null;
    arrow(this.x + Math.cos(ang) * 12, this.y - 16 + Math.sin(ang) * 6, ang, dmg, { then });
  }
  /* ---------------- the Elf ---------------- */
  shootArrow(combat, ang, dmg, glow) {
    const trick = Math.random() < this.pas('ricochet');
    combat.shoot({ x: this.x + Math.cos(ang) * 10, y: this.y - 16 + Math.sin(ang) * 6, ang, speed: 300, dmg, team: 'player', kind: 'arrow', life: 1.1,
      pierce: this.has('pierce'), chain: this.has('chain') || trick, freeze: this.has('frost') ? 0.15 : 0, slow: this.has('frost') ? 1.5 : 0,
      draw: (ctx, x, y, p) => { const a = Math.atan2(p.vy, p.vx), c = Math.cos(a), s2 = Math.sin(a);
        ctx.fillStyle = '#8a5a30'; for (let i = -5; i <= 3; i++) ctx.fillRect(Math.round(x + c * i), Math.round(y + s2 * i), 1, 1);
        ctx.fillStyle = glow ? '#ffe066' : '#d8dce4'; ctx.fillRect(Math.round(x + c * 4) - 1, Math.round(y + s2 * 4) - 1, 2, 2);
        ctx.fillStyle = '#f5f1ea'; ctx.fillRect(Math.round(x - c * 5), Math.round(y - s2 * 5), 1, 1); ctx.fillStyle = '#d8433b'; ctx.fillRect(Math.round(x - c * 6), Math.round(y - s2 * 6), 1, 1); } });
  }
  updateLeap(dt, combat) {
    this.leapT -= dt;
    const u = 1 - Math.max(0, this.leapT) / this.leapMax;
    this.x = this.leapFrom[0] + (this.leapTo[0] - this.leapFrom[0]) * u;
    this.y = this.leapFrom[1] + (this.leapTo[1] - this.leapFrom[1]) * u;
    this.z = Math.sin(u * Math.PI) * (this.leapH || 36); this.moving = true; this.anim += dt * 10;
    if (this.leapT <= 0) { this.z = 0; this.leapT = 0; const f = this.leapEnd; this.leapEnd = null; if (f) f(); }
  }
  /* ---------------- the Evil Snowman ---------------- */
  coalShot(combat, ang, dmg, opts = {}) {
    combat.shoot({ x: this.x + Math.cos(ang) * 8, y: this.y - 20, ang, speed: 250, dmg, team: 'player', kind: 'ember', life: 1.1, ...opts,
      draw: opts.draw || ((ctx, x, y) => { ctx.fillStyle = '#ff5a2a'; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillStyle = '#2a2a30'; ctx.fillRect(x - 1, y - 1, 3, 3); ctx.fillStyle = '#ffb04a'; ctx.fillRect(x, y - 1, 1, 1); }) });
  }
  // Forgiving movement. A step that would hit something turns to run along it instead. If that is no
  // use but there is a gap close by, the hero sidles over to it. Beside a road that reaches further and
  // leads back to the road, so whoever drifts wide of a bridge or a stairway is eased onto it.
  tryMove(dx, dy, world, onIce) {
    if (!dx && !dy) return;
    const n = Math.ceil(Math.hypot(dx, dy) / 4);
    for (let i = 0; i < n; i++) if (!this.stepBy(dx / n, dy / n, world)) {
      this.vx = onIce ? -this.vx * 0.3 : 0; this.vy = onIce ? -this.vy * 0.3 : 0;
      return;
    }
  }
  stepBy(dx, dy, world) {
    const x = this.x, y = this.y, free = (ax, ay) => !world.hitBox(ax, ay, 5, 3, x, y);
    if (free(x + dx, y + dy)) { this.x = x + dx; this.y = y + dy; return true; }
    // turn by a (positive: to the hero's right), slowing down the sharper the turn
    const turn = (a) => {
      const c = Math.cos(a), s = Math.sin(a), k = Math.max(0.6, c), ax = x + (dx * c - dy * s) * k, ay = y + (dx * s + dy * c) * k;
      if (!free(ax, ay)) return false;
      this.x = ax; this.y = ay; return true;
    };
    const L = Math.hypot(dx, dy), px = -dy / L, py = dx / L;
    const road = world.toRoad ? world.toRoad(x, y) : null, pull = road ? road[0] * px + road[1] * py : 0, home = pull < 0 ? -1 : 1;
    const GLANCE = [0.26, 0.52, 0.79, 1.05], far = road ? Math.min(64, Math.abs(pull) + 6) : 12;
    const gap = (s, reach) => {
      for (let off = 2; off <= reach; off += 2) if (free(x + dx + px * off * s, y + dy + py * off * s)) return turn(1.57 * s) || turn(1.95 * s) || turn(2.4 * s); // (the last two back out of a notch)
      return false;
    };
    // well to one side of a road: always lead back to it, never waver
    if (road && Math.abs(pull) > 8) {
      for (const a of GLANCE) if (turn(a * home)) return true;
      if (gap(home, far)) return true;
      // last resort: straight toward the road
      const R = Math.hypot(road[0], road[1]) || 1, bx = x + (road[0] / R) * L, by = y + (road[1] / R) * L;
      if (free(bx, by)) { this.x = bx; this.y = by; return true; }
      for (const a of GLANCE) if (turn(-a * home)) return true;
      return false;
    }
    for (const a of GLANCE) if (turn(a * home) || turn(-a * home)) return true;
    return gap(home, far) || gap(-home, 12);
  }

  decayTrail(dt) {
    for (const t of this.trail) t.t -= dt;
    this.trail = this.trail.filter((t) => t.t > 0);
  }

  hurt(dmg, sx, sy, combat) {
    if (this.sled) return this.sled.hurt({ w: 0.6, s: dmg > this.maxHp * 0.2 ? 0.4 : 0 });
    if (this.god) { if (!(this.invuln > 0)) { combat.number(this.x, this.y - 40, 0, '#9fdcff'); this.invuln = 0.4; } return false; } // (only the bots in tools/ set this)
    if (this.invuln > 0 || this.dead || this.dashT > 0 || this.rollT > 0) return false;
    dmg = traitsHurt(this, dmg, sx, sy, combat); if (dmg < 0) return false;
    if (this.guardT > 0) dmg *= 1 - Math.min(0.6, this.guardV || 0);
    if (this.pas('resist')) dmg *= 1 - Math.min(0.4, this.pas('resist'));
    if (this.pas('bossResist') && combat.enemies.some((e) => e.boss)) dmg *= 1 - this.pas('bossResist');
    if (this.pas('together') && combat.sentries.length) dmg *= 1 - this.pas('together');
    if (this.has('company')) dmg *= 0.85; if (this.has('champion')) dmg *= 0.88; if (this.bless?.resist) dmg *= 1 - Math.min(0.5, this.bless.resist);
    let d = Math.max(1, Math.round(dmg * 30 / (30 + Math.max(0, this.armorTotal()))));
    // Jolly Grit: melee Santa is tougher (and tougher still mid-twirl)
    if (this.path === 'crunch') d = Math.max(1, Math.round(d * (this.twirlT > 0 ? 0.375 : 0.75)));
    if (this.char === 'reindeer') d = Math.max(1, Math.round(d * 0.85)); // Thick Hide
    if (this.char === 'yeti') d = Math.max(1, Math.round(d * 0.8)); // the Yeti's Thick Fur
    // gear: shrugging damage off, glancing blows, and thorns for whoever struck up close
    const g = this.gs();
    if (g.resist) d = Math.max(1, Math.round(d * (1 - g.resist)));
    if (g.specials.has('iceguard') && Math.random() < 1 / 7) { combat.ring(this.x, this.y - 14, 20, '#e3f3ff', '#9fdcff'); combat.number(this.x, this.y - 40, 0, '#bfe9ff'); this.invuln = 0.35; sfx('freeze', 0.5); return true; }
    d = Math.min(d, Math.max(1, Math.round(this.maxHp * 0.85))); // no single blow is ever the whole story
    const prick = this.noThorns ? 0 : (g.specials.has('brambles') ? 1 : g.specials.has('thorns') ? 0.5 : 0) + this.pas('thorns'); // (two thorny players must not prick each other for ever)
    if (prick) {
      const foe = combat.enemies.find((e) => !e.dead && !e.object && Math.hypot(e.x - sx, e.y - sy) < 30 && Math.hypot(e.x - this.x, e.y - this.y) < 70);
      if (foe) combat.damage(foe, d * prick, Math.atan2(foe.y - this.y, foe.x - this.x), 60, { slow: this.pas('thornSlow') || g.specials.has('brambles') ? 1.5 : 0 });
    }
    if (this.shield > 0) {
      const ab = Math.min(this.shield, d);
      this.shield -= ab; d -= ab;
      if (this.shield <= 0 && this.shieldOn) { const X = this.shieldOn; this.shieldOn = null; if (X.shieldEnd) X.shieldEnd(); }
      combat.ring(this.x, this.y - 14, 18, '#cf8c4a', '#ffffff');
      if (d <= 0) { this.invuln = 0.3; return true; }
    }
    this.hp -= d;
    this.invuln = 0.7; this.flash = 0.12;
    sfx('hurt');
    const a = Math.atan2(this.y - sy, this.x - sx);
    if (!(this.firmT > 0)) { this.vx += Math.cos(a) * 160; this.vy += Math.sin(a) * 160; }
    this.lastHit = { d, age: 0, kx: Math.cos(a) * 160, ky: Math.sin(a) * 160, combat };
    this.sqx = 1.2; this.sqy = 0.85;
    combat.number(this.x, this.y - 40, d, '#ff6b5e');
    combat.shake(3);
    if (this.hp > 0 && this.hp < this.maxHp / 3 && g.specials.has('lastlamp') && !(this.lampCd > 0)) {
      this.lampCd = 45; const h = Math.min(this.maxHp - this.hp, Math.round(this.maxHp * 0.25)); this.hp += h; this.invuln = 1.2; combat.number(this.x, this.y - 50, h, '#7dff9a');
      combat.fx.blast(this.x, this.y, 64, PALS.hearth, 1, 2, { cold: false }); combat.hitCircle(this.x, this.y - 6, 70, this.power, 300, { stun: 0.8 }); sfx('finale', 0.7);
    }
    if (this.hp <= 0 && traitsLast(this, combat)) { /* one deep breath, and up again */ }
    else if (this.hp <= 0 && this.pas('last') && !(this.lastCd > 0)) {
      this.lastCd = 90 / this.pas('last'); this.hp = Math.round(this.maxHp * 0.12); this.invuln = 1.6; combat.fx.finale(this.x, this.y, AB.lastlight, 70); combat.fx.blast(this.x, this.y, 60, PALS.hearth, 1, 3, { cold: false }); combat.hitCircle(this.x, this.y - 6, 60, 1, 260, { stun: 1 }); sfx('finale', 1);
    } else if (this.hp <= 0 && this.pas('rebuild') && !(this.pieceCd > 0)) {
      this.pieceCd = 60; this.hp = Math.round(this.maxHp * Math.min(0.8, this.pas('rebuild'))); this.invuln = 1.8; combat.fx.blast(this.x, this.y, 60, PALS.frost, 1, 3); combat.hitCircle(this.x, this.y - 6, 60, 1, 260, { stun: 1, frost: true }); sfx('shatter', 1); sfx('finale', 0.7);
    }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; }
    return true;
  }

  draw(ctx, cx, cy, t) {
    if (this.sledArt) { this.sledArt(ctx, cx, cy, t, this); return; }
    // which hero, and for Santa which suit (it follows his ability path)
    const hero = this.char && this.char !== 'santa' && this.art.heroes ? this.art.heroes[this.char] : null;
    const suit = hero || (this.art.suits && this.art.suits[this.path || 'classic']) || null;
    const art = suit ? { ...this.art, santa: suit.set, santaFlash: suit.flash } : this.art;
    const hw = (art.santa.down[1].width >> 1); // half the sprite's width (the Reindeer is wider)
    if (this.meltT > 0) {
      // the Evil Snowman's Melt: just a puddle with a hat sliding along
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      for (let k = -4; k <= 4; k++) { const w = Math.round(14 * Math.sqrt(1 - (k / 4.5) ** 2)); ctx.fillStyle = k < -2 ? '#e3f3ff' : '#bfd8ee'; ctx.fillRect(x - w, y + k - 1, w * 2, 1); }
      ctx.fillStyle = '#2a2a30'; ctx.fillRect(x - 3, y - 7, 6, 5); ctx.fillRect(x - 5, y - 3, 10, 2); ctx.fillStyle = '#ff3a2a'; ctx.fillRect(x - 4, y + 1, 1, 1); ctx.fillRect(x + 3, y + 1, 1, 1);
      return;
    }
    if (this.avalancheT > 0) {
      // the Yeti's Mantle: a swirl of heavy snow while the avalanche is ready
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 8; i++) { const a = t * 6 + i * 0.785, r = 16 + Math.sin(t * 9 + i) * 3; ctx.fillRect(Math.round(this.x - cx + Math.cos(a) * r), Math.round(this.y - cy - 14 + Math.sin(a) * r * 0.6), 2, 2); }
    }
    for (const tr of this.trail) {
      ctx.globalAlpha = Math.max(0, tr.t) * 1.6;
      ctx.drawImage(art.santaFlash[tr.dir][1], Math.round(tr.x - cx - hw), Math.round(tr.y - cy - 35));
    }
    ctx.globalAlpha = 1;
    const sx = Math.round(this.x - cx), sy = Math.round(this.y - cy), z = Math.round(this.z || 0);
    if (z > 2) { const w = Math.round(art.shadowS.width * (1 - z / 40)); ctx.drawImage(art.shadowS, sx - w / 2, sy - 3, w, art.shadowS.height); }
    else ctx.drawImage(art.shadowS, sx - art.shadowS.width / 2, sy - 3);
    if (this.dead) { ctx.globalAlpha = 0.6; ctx.drawImage(art.santa.down[1], sx - hw, sy - 29); ctx.globalAlpha = 1; return; }
    const frames = this.flash > 0 ? art.santaFlash[this.dir] : art.santa[this.dir];
    const ph = Math.floor(this.anim) % 4;
    if (this.rollT > 0) {
      // tumble: spin the sprite once around its middle
      const p = 1 - this.rollT / (this.rollMax || ROLL_T), side = Math.cos(this.rollAng) < 0 ? -1 : 1;
      ctx.save();
      ctx.translate(sx, sy - 14 - z);
      ctx.rotate(side * p * Math.PI * 2);
      ctx.scale(this.sqx, this.sqy);
      ctx.drawImage(frames[1], -hw, -18);
      ctx.restore();
      return;
    }
    const act = this.pose && hero && hero.poses && hero.poses[this.pose];
    const f = act && !(this.flash > 0) ? act[this.dir][0] : this.moving ? frames[ph] : frames[1];
    // walking bobs on every other frame; standing still, Santa breathes slowly
    const blow = this.char === 'yeti' && this.attackT > 0 && !(this.flash > 0) ? this.blow() : null;
    const bob = this.moving ? (ph % 2 === 1 ? -1 : 0) : Math.sin(t * 2.2) > 0.6 ? -1 : 0;
    const blink = this.invuln > 0 && this.flash <= 0 && this.dashT <= 0 && Math.floor(this.invuln * 16) % 2 === 0;
    const caneBehind = this.attackT > 0 && (this.char === 'yeti' || Math.sin(this.attackAng) < -0.3);
    if (caneBehind) this.drawSwing(ctx, sx, sy - 15);
    if (this.char === 'lostboy') { ctx.globalAlpha = 0.16 + 0.03 * Math.sin(t * 2.6); ctx.fillStyle = '#ffd98a'; for (const r of [22, 15, 9]) for (let q = -r; q <= r; q += 2) { const w = Math.round(Math.sqrt(r * r - q * q)); ctx.fillRect(sx - w, sy - 1 + Math.round(q * 0.5), w * 2, 1); } } // lamplight on the snow
    ctx.globalAlpha = blink ? 0.45 : this.unseen ? 0.4 : 1;
    if (blow) ctx.drawImage(yetiBlow(this.dir, blow.kind, blow.u), sx - YETI_AT[0], sy - YETI_AT[1] - z);
    else if (Math.abs(this.sqx - 1) > 0.02 || Math.abs(this.sqy - 1) > 0.02) {
      // squash & stretch around his feet
      ctx.save(); ctx.translate(sx, sy - z); ctx.scale(this.sqx, this.sqy); ctx.drawImage(f, -hw, -35 + bob); ctx.restore();
    } else ctx.drawImage(f, sx - hw, sy - 35 + bob - z);
    ctx.globalAlpha = 1;
    if (this.attackT > 0 && !caneBehind) this.drawSwing(ctx, sx, sy - 15);
    if (this.twirlT > 0) {
      const a = this.age2 = (this.age2 || 0) + 0.3;
      for (const o of [0, Math.PI]) { ctx.save(); ctx.translate(sx + Math.cos(a + o) * 8, sy - 14 + Math.sin(a + o) * 5); ctx.rotate(a + o + Math.PI / 2); ctx.drawImage(art.cane, -3, -22); ctx.restore(); }
    }
    if (this.castT > 0 && !(hero && hero.poses)) {
      const a = ANG[this.dir], hx = sx + Math.cos(a) * 9, hy = sy - 16 + Math.sin(a) * 5;
      ctx.fillStyle = 'rgba(190,235,255,0.9)'; ctx.fillRect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2);
    }
    if (this.shield > 0) {
      ctx.fillStyle = this.shieldPal?.c || '#cf8c4a';
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + t; ctx.fillRect(Math.round(sx + Math.cos(a) * 15), Math.round(sy - 16 + Math.sin(a) * 19), 2, 2); }
    }
  }

  // how far through a blow the Yeti is, and which
  blow() { const kind = this.combo === 1 ? 1 : 0; return { kind, u: Math.max(0, Math.min(1, 1 - this.attackT / YETI_BLOW[kind])) }; }
  // the air his paws tear through: three claws' worth of white, in the way the arm went (one arm across, or both closing in)
  drawSwoosh(ctx, sx, sy) {
    const { kind, u } = this.blow(), head = Math.min(1, Math.max(0, u - 0.1) * 2.5), tail = Math.max(0, Math.min(1, (u - 0.38) * 1.9)), side = this.dir === 'left' || this.dir === 'right', half = kind && !side ? 1.75 : 1.5, R = kind ? 47 : 42;
    if (tail >= 1) return;
    // `off`: how far from the aim, on the side the paw came from. Over the top when he faces sideways; round him otherwise
    for (const s of kind && !side ? [-1, 1] : [this.dir === 'right' ? 1 : -1]) {
      const to = kind && !side ? 0 : -half, from = half + (to - half) * tail, at = half + (to - half) * head; if (from - at < 0.05) continue;
      for (let c = 0; c < 3; c++) {
        const r = R - c * 9, thick = (kind ? 8 : 7) * (c === 1 ? 1.25 : 0.9) * (1 - tail * 0.6), n = 18, P = (off, q) => [sx + Math.cos(this.attackAng - s * off) * (r + q), sy + 3 + Math.sin(this.attackAng - s * off) * (r + q) * 0.8];
        for (const [w, col, al] of [[1, '#2f7fd0', 0.85], [0.62, '#a9dcff', 1], [0.34, '#ffffff', 1]]) {
          // (a claw mark: nothing at the tail, thickest just behind the paw)
          ctx.globalAlpha = al * (1 - tail); ctx.fillStyle = col; ctx.beginPath();
          for (let i = 0; i <= n; i++) { const f = i / n, q = P(from + (at - from) * f, thick * w * f ** 1.3 * 0.6); ctx.lineTo(q[0], q[1]); }
          for (let i = n; i >= 0; i--) { const f = i / n, q = P(from + (at - from) * f, -thick * w * f ** 1.3 * 0.6); ctx.lineTo(q[0], q[1]); }
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  drawSwing(ctx, sx, sy) {
    if (this.char === 'yeti') { this.drawSwoosh(ctx, sx, sy); return; }
    if (this.char === 'direwolf' || this.char === 'huntsman' || this.char === 'lostboy') return; // (drawn as light, by fx)
    const p = Math.min(1, 1 - this.attackT / 0.22);
    const half = this.combo === 2 && this.path === 'crunch' ? 1.4 : 1.1;
    const a = this.attackAng - half + 2 * half * p;
    for (let i = 0; i < 10; i++) {
      const aa = this.attackAng - half + 2 * half * p * (i / 9);
      const x = Math.round(sx + Math.cos(aa) * 20), y = Math.round(sy + Math.sin(aa) * 16);
      ctx.fillStyle = this.char === 'reindeer' ? (i % 2 ? 'rgba(216,192,138,0.85)' : 'rgba(255,255,255,0.85)') : this.char === 'krampus' ? (i % 2 ? 'rgba(138,144,156,0.9)' : 'rgba(92,98,112,0.9)') : i % 2 ? 'rgba(216,67,59,0.8)' : 'rgba(255,255,255,0.85)';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    if (this.char === 'reindeer' || this.char === 'krampus') return; // antlers or chains: not a candy cane
    ctx.save();
    ctx.translate(sx + Math.cos(a) * 6, sy + Math.sin(a) * 4);
    ctx.rotate(a + Math.PI / 2);
    ctx.drawImage(this.art.cane, -3, -22);
    ctx.restore();
  }
}
