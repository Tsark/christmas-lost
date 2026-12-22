// Santa: movement, dash and roll, basic attacks, skill-tree abilities, taking hits.
import { activeForSlot, SLOTS, V, visualTier } from './skills.js';
import { sfx } from './audio.js';
import { ITEMS, START_INVENTORY } from './items.js';
import { gearStats, GEAR, ACTIVES } from './gear.js';

const ANG = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const dirOf = (a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return Math.abs(c) > Math.abs(s) * 0.9 ? (c > 0 ? 'right' : 'left') : s > 0 ? 'down' : 'up';
};
export const DASH_CD = 2.0, ROLL_CD = 1.5, ROLL_T = 0.28;
const BUFFERED = ['roll', 'dash', 'attack', 'a1', 'a2', 'a3', 'a4', 'potion', 'gear'];

export class Player {
  constructor(x, y, art) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.dir = 'down'; this.anim = 0; this.art = art;
    this.level = 1; this.xp = 0; this.points = 0; this.ranks = {};
    // Santa's own stats; worn gear is added on top (see the getters below), so saves keep them apart
    this._b = { power: 10, maxHp: 100, armor: 0, speed: 104 };
    this.gear = { weapon: null, hat: null, robe: null, boots: null };
    this.bag = []; this.cookies = 0; this.char = 'santa';
    this.hp = 100;
    this.path = null;
    this.cd = { basic: 0, Q: 0, R: 0, T: 0, F: 0, dash: 0, roll: 0, potion: 0, gear: 0 };
    this.cdMax = { basic: 0.4, Q: 1, R: 1, T: 1, F: 1, dash: DASH_CD, roll: ROLL_CD, potion: 1, gear: 1 };
    this.inv = START_INVENTORY();
    this.attackT = 0; this.attackAng = 0; this.combo = 0; this.comboT = 0; this.castT = 0;
    this.invuln = 0; this.flash = 0; this.dead = false;
    this.dashT = 0; this.charging = false; this.chargeHit = new Set(); this.trail = [];
    this.rollT = 0; this.rollAng = 0;
    this.twirlT = 0; this.twirlTick = 0; this.beamT = 0; this.beamTick = 0; this.beamAng = 0;
    this.shield = 0; this.shieldT = 0; this.warmCd = 0;
  }

  // ---- gear: stats from what Santa is wearing (recomputed when the gear changes)
  gs() {
    if (this._gref !== this.gear || this._gdirty || !this._gs) { this._gref = this.gear; this._gdirty = false; this._gs = gearStats(this.gear); }
    return this._gs;
  }
  has(special) { return this.gs().specials.has(special); }
  // (the Yeti's Mantle: for a moment after a roll, everything hits two and a half times as hard)
  get power() { return (this._b.power + this.gs().power) * (this.avalancheT > 0 ? 2.5 : 1); }
  set power(v) { this._b.power = v / (this.avalancheT > 0 ? 2.5 : 1) - this.gs().power; }
  get maxHp() { return this._b.maxHp + this.gs().hp + V.stamina(this.ranks?.stamina || 0); }
  set maxHp(v) { this._b.maxHp = v - this.gs().hp - V.stamina(this.ranks?.stamina || 0); }
  get armor() { return this._b.armor + this.gs().armor; }
  set armor(v) { this._b.armor = v - this.gs().armor; }
  get speed() { return this._b.speed + this.gs().speed + V.nimble(this.ranks?.nimble || 0); }
  set speed(v) { this._b.speed = v - this.gs().speed - V.nimble(this.ranks?.nimble || 0); }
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

  rank(id) { return this.ranks[id] || 0; }
  armorTotal() { return this.armor + V.coat(this.rank('coat')) + V.icearmor(this.rank('icearmor')) + V.sturdy(this.rank('sturdy')); }
  meleeMult() { return 1 + V.ironjaw(this.rank('ironjaw')) + V.sharpen(this.rank('sharpen')); }
  // extra cookies found (lucky hats, the Elf's deep pockets)
  cookieBonus() { return (this.has('luck') ? 0.5 : 0) + V.pockets(this.rank('pockets')) + (this.char === 'krampus' ? 0.5 : 0); }
  // Christmas Crunch's Jolly Grit: melee hits heal Santa a little
  mOpts(o) {
    const leech = (this.path === 'crunch' ? 0.02 : 0) + (this.has('leech') ? 0.03 : 0) + V.frenzy(this.rank('frenzy'));
    if (this.has('chill')) o = { ...o, slow: Math.max(o.slow || 0, 0.9) };
    return leech ? { ...o, leech } : o;
  }
  stunBonus() { return 1 + V.crack(this.rank('crack')) + V.shatter(this.rank('shatter')); }
  mobilityMult() { return (1 - V.bells(this.rank('bells')) - V.harness(this.rank('harness'))) * (this.boons?.sportscar ? 0.75 : 1) * (this.has('sprint') ? 0.75 : 1) * (this.char === 'elf' ? 0.8 : 1); }
  vt(id) { return visualTier(this.path, id, this.rank(id)); } // 0..3: how grand the ability looks

  xpNeeded() { return 20 + (this.level - 1) * 22; }
  addXp(n, onLevel) {
    this.xp += n;
    while (this.xp >= this.xpNeeded()) {
      this.xp -= this.xpNeeded();
      this.level++;
      this.points += 2; // every level is worth 2 skill points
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
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.comboT = Math.max(0, this.comboT - dt);
    this.warmCd = Math.max(0, this.warmCd - dt);
    if (this.attackT > 0) this.attackT -= dt;
    if (this.castT > 0) this.castT -= dt;
    if (this.shieldT > 0 && (this.shieldT -= dt) <= 0) this.shield = 0;
    this.decayTrail(dt);
    if (this.dead) return;
    // remember presses for a moment, so a button hit mid-dash or mid-roll still happens
    this.buf = this.buf || {};
    for (const a of BUFFERED) {
      if (!frozen && input.pressed(a)) this.buf[a] = 0.3;
      else if (this.buf[a] > 0) this.buf[a] -= dt;
    }
    if (this.avalancheT > 0) this.avalancheT -= dt;
    if (this.meltT > 0) this.meltT -= dt;
    // the Evil Snowman heals standing still; the Yeti's Lost Mittens keep it warm
    if (this.char === 'snowman' && !this.moving && !frozen) this.hp = Math.min(this.maxHp, this.hp + 2 * dt);
    if (this.rank('mittens')) this.hp = Math.min(this.maxHp, this.hp + V.mittens(this.rank('mittens')) * dt);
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
    if (this.rank('glow')) this.hp = Math.min(this.maxHp, this.hp + V.glow(this.rank('glow')) * dt);
    if (this.gs().regen && !this.dead) this.hp = Math.min(this.maxHp, this.hp + this.gs().regen * dt);
    if (this.rank('northstar') && this.moving && !this.dead) this.hp = Math.min(this.maxHp, this.hp + V.northstar(this.rank('northstar')) * dt);
    if (this.leapT > 0) { this.updateLeap(dt, combat, world); return; }
    if (this.rank('frostbite')) {
      const rad = V.frostbite(this.rank('frostbite'));
      for (const e of combat.enemies) if (Math.hypot(e.x - this.x, e.y - this.y) < rad) e.slowT = Math.max(e.slowT, 0.3);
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
    // dashing (and Reindeer Charge)
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.trail.push({ x: this.x, y: this.y, t: 0.25, dir: this.dir });
      for (let i = 0; i < 4; i++) this.tryMove((this.vx * dt) / 4, (this.vy * dt) / 4, world, false);
      if (Math.random() < 0.7) combat.parts.push({ x: this.x + (Math.random() - 0.5) * 8, y: this.y - 1, vx: -this.vx * 0.1, vy: -10 - Math.random() * 20, life: 0.35, max: 0.35, c: '#e8eef8', size: 2, grav: 40 });
      if (this.charging) {
        const v = this.chargeV || V.charge(this.rank('charge')), tier = this.chargeTier ?? this.vt('charge');
        const n = combat.hitCircle(this.x, this.y - 10, 20 + tier * 2, this.power * this.meleeMult() * v.dmg, 260, this.mOpts({ once: this.chargeHit, ang: Math.atan2(this.vy, this.vx), stun: v.stun, stunBonus: this.stunBonus() }));
        if (n) { this.warm(n); if (tier >= 2) combat.burst(this.x, this.y - 14, ['#f0c94e', '#ffffff'], 6 + tier * 4, 80); }
        if (tier >= 1 && Math.random() < 0.6) combat.burst(this.x, this.y - 2, ['#ffffff', '#d8eeff'], 1 + tier, 50, 80, 0.4);
        if (this.dashT <= 0 && tier === 3) { combat.ring(this.x, this.y - 4, 40, '#f0c94e', '#ffffff'); combat.hitCircle(this.x, this.y - 8, 40, this.power * this.meleeMult() * v.dmg * 0.5, 160, { stun: 0.4 }); combat.shake(4); sfx('boom', 0.7); }
      }
      // chain: roll straight out of a dash and keep its speed
      if (!this.charging && want0('roll') && this.cd.roll <= 0) { this.buf.roll = 0; this.dashT = 0; return this.roll(Math.hypot(this.vx, this.vy) - 380); }
      if (this.dashT <= 0) {
        // the Reindeer's Thunder Hooves: a gallop ends in a stomp
        if (this.charging && this.char === 'reindeer' && this.rank('shockhoof')) {
          combat.ring(this.x, this.y - 2, 46, '#d8c08a', '#ffffff'); combat.cracks(this.x, this.y, 36, 6); combat.shake(4); sfx('boom', 0.6);
          combat.hitCircle(this.x, this.y - 6, 46, this.power * this.meleeMult() * V.shockhoof(this.rank('shockhoof')), 180, this.mOpts({ stun: 0.5 }));
        }
        this.charging = false; this.chargeV = null; this.chargeTier = null; this.exitMove(input, frozen, 260);
      }
      return;
    }

    const m = frozen ? { x: 0, y: 0 } : input.move();
    const onIce = world.isIce(this.x, this.y);
    const slow = this.beamT > 0 ? 0.5 : this.twirlT > 0 ? 0.8 : this.attackT > 0 ? 0.8 : this.castT > 0 ? 0.75 : 1;
    this.slowT = Math.max(0, (this.slowT || 0) - dt);
    const debuff = this.slowT > 0 ? 0.55 : 1;
    const boon = this.boons?.phone ? 1.1 : 1;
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

    // channelled abilities
    if (this.twirlT > 0) {
      this.twirlT -= dt; this.twirlTick -= dt;
      if (this.twirlTick <= 0) {
        this.twirlTick = 0.2;
        const v = V.twirl(this.rank('twirl')), tier = this.vt('twirl');
        const n = combat.hitCircle(this.x, this.y - 12, 38 + tier * 3, this.power * this.meleeMult() * v.dmg, 90, this.mOpts({ slow: V.sticky(this.rank('sticky')), stunBonus: this.stunBonus() }));
        if (n) this.warm(n);
        if (tier === 3) combat.burst(this.x, this.y - 12, ['#ffffff', '#d8433b', '#d8eeff'], 8, 90, 20, 0.4);
      }
    }
    if (this.beamT > 0) {
      this.beamT -= dt; this.beamTick -= dt;
      const want = this.aimAngle(combat, 170, input.aimAt);
      this.beamAng += Math.atan2(Math.sin(want - this.beamAng), Math.cos(want - this.beamAng)) * Math.min(1, dt * 6);
      this.dir = dirOf(this.beamAng);
      if (this.beamTick <= 0) {
        this.beamTick = 0.12;
        const v = V.beam(this.rank('beam')), tier = this.vt('beam');
        const n = combat.hitLine(this.x, this.y - 16, this.beamAng, 140 + tier * 15, 7 + tier * 2, this.power * v.dmg, 25, { stunBonus: this.stunBonus() });
        if (n) this.warm(n * 0.25);
      }
    }

    if (frozen) return;
    const want = (a) => this.buf[a] > 0;
    const use = (a) => { this.buf[a] = 0; };
    if (want('roll') && this.cd.roll <= 0) { use('roll'); return this.roll(); }
    if (want('dash') && this.cd.dash <= 0) { use('dash'); return this.dash(); }
    if (want('potion')) { use('potion'); this.useItem('potion', combat); }
    if (want('gear')) { use('gear'); this.useGear(combat, input.aimAt); }
    if (input.aimAt) this.dir = dirOf(Math.atan2(input.aimAt.y - (this.y - 14), input.aimAt.x - this.x));
    SLOTS.forEach((s, i) => {
      const a = 'a' + (i + 1);
      if (!want(a)) return;
      const res = this.useSlot(s, combat, world, input.aimAt);
      if (res !== 'cooldown') use(a);
    });
    if ((want('attack') || input.held('attack')) && this.cd.basic <= 0 && this.beamT <= 0 && this.twirlT <= 0) { use('attack'); this.basicAttack(combat, input.aimAt); }
  }

  // drink or use an item from the inventory; a message explains when it can't be used
  useItem(id, combat) {
    const it = ITEMS[id];
    if (!it || !it.use) return;
    if (!(this.inv[id] > 0)) { this.itemMsg = `No ${it.name.toLowerCase()}s left`; return; }
    if (id === 'potion' && this.cd.potion > 0) return;
    const why = it.use(this, combat);
    if (why) { this.itemMsg = why; return; }
    this.inv[id]--;
    if (id === 'potion') this.cd.potion = this.cdMax.potion;
  }
  // a legendary weapon's own ability (the gear key)
  useGear(combat, aimAt) {
    const act = this.gs().active;
    if (!act) { this.itemMsg = 'Only legendary weapons have an ability to use'; return; }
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
      this.charge(8); this.dashT += 0.22; this.vx *= 1.25; this.vy *= 1.25; sfx('roar', 0.5);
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
    const a = activeForSlot(this.path, this.ranks, slot);
    if (!a || !a.rank) { this.lastBlocked = slot; return 'locked'; }
    if (this.cd[slot] > 0 || this.beamT > 0 || this.twirlT > 0) return 'cooldown';
    this.cd[slot] = this.cdMax[slot] = a.node.cd * (this.boons?.laptop ? 0.9 : 1) * (1 - this.gs().cdr);
    this[a.node.id](a.rank, combat, world, aimAt);
    return 'ok';
  }

  warm(n) {
    const r = this.rank('warm');
    if (!r || !n || this.warmCd > 0) return;
    this.warmCd = 0.4;
    this.hp = Math.min(this.maxHp, this.hp + V.warm(r));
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
    if (!onIce) { this.prints.push({ x: this.x + px, y: this.y + py, t: 7 }); if (this.prints.length > 80) this.prints.shift(); }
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
    if (this.rank('vanish')) this.vanishReady = true;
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
    this.dashT = 0.13; this.charging = false;
    sfx('dash');
    this.vx = Math.cos(a) * 520; this.vy = Math.sin(a) * 520;
    if (Math.abs(Math.cos(a)) > 0.6) { this.sqx = 1.35; this.sqy = 0.78; } else { this.sqx = 0.78; this.sqy = 1.3; }
    this.invuln = Math.max(this.invuln, 0.1);
    this.dir = dirOf(a);
  }

  basicAttack(combat, aimAt) {
    if (this.char === 'krampus') {
      // Chain Lash: a long, narrow lash that slows
      const ang = this.aimAngle(combat, 70, aimAt);
      this.dir = dirOf(ang); this.attackT = 0.22; this.attackAng = ang; this.combo = 0;
      this.cd.basic = this.cdMax.basic = 0.42 * (1 - V.rattle(this.rank('rattle')));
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
      this.comboT = 0.7; this.attackT = 0.22; this.attackAng = ang;
      const big = this.combo === 1;
      this.cd.basic = this.cdMax.basic = big ? 0.55 : 0.4;
      sfx('swing', big ? 1.3 : 0.9);
      combat.hitArc(this.x, this.y - 12, ang, big ? 54 : 48, 1.3, this.power * this.meleeMult() * (big ? 2.0 : 1.5), big ? 280 : 160, this.mOpts({}));
      if (big) combat.shake(2);
      return;
    }
    if (this.char === 'snowman') {
      // Coal Toss
      const ang = this.aimAngle(combat, 200, aimAt);
      this.dir = dirOf(ang);
      this.cd.basic = this.cdMax.basic = 0.36 * (1 - V.quickdraw(this.rank('quickdraw')));
      this.castT = 0.15; sfx('swing', 0.4);
      this.coalShot(combat, ang, this.power * 0.9 * (1 + V.coalfire(this.rank('coalfire'))), { freeze: V.burn(this.rank('burn')), pierce: this.has('pierce'), chain: this.has('chain') });
      return;
    }
    if (this.char === 'elf') {
      // the Toy Bow
      const ang = this.aimAngle(combat, 220, aimAt);
      this.dir = dirOf(ang);
      this.cd.basic = this.cdMax.basic = 0.32 * (1 - V.quickdraw(this.rank('quickdraw')));
      this.castT = 0.15;
      sfx('swing', 0.35);
      const sneak = this.vanishReady ? 1 + V.vanish(this.rank('vanish')) : 1; this.vanishReady = false;
      this.shootArrow(combat, ang, this.power * 0.8 * (1 + V.fletch(this.rank('fletch'))) * sneak, sneak > 1);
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
      this.cd.basic = this.cdMax.basic = (big ? 0.5 : 0.32) * (1 - V.rampage(this.rank('rampage')));
      const mult = this.meleeMult() * 1.4 * (big ? 2.1 + V.impale(this.rank('impale')) : 1) * (this.has('ember') ? 1.15 : 1);
      const cleave = this.has('cleave');
      combat.hitArc(this.x, this.y - 12, ang, (big ? 48 : 40) + (cleave ? 6 : 0), (big ? 1.4 : 1.2) + (cleave ? 0.5 : 0), this.power * mult, big ? 300 : 140, this.mOpts({}));
      if (big) combat.shake(2);
      return;
    }
    if (this.path === 'magic') {
      const ang = this.aimAngle(combat, 180, aimAt);
      this.dir = dirOf(ang);
      this.cd.basic = this.cdMax.basic = 0.34; this.castT = 0.2;
      sfx('magic', 0.5);
      const sp = this.rank('split') ? V.split(this.rank('split')) : { extra: 0, dmg: 0 };
      const n = 1 + sp.extra;
      for (let i = 0; i < n; i++) {
        const a = ang + (i - (n - 1) / 2) * 0.2;
        combat.shoot({ x: this.x + Math.cos(a) * 10, y: this.y - 16 + Math.sin(a) * 6, ang: a, speed: 240, dmg: this.power * 0.95 * (1 + V.chill(this.rank('chill')) + sp.dmg), team: 'player', kind: 'bolt', slow: this.has('frost') ? 2.8 : 1.6, stunBonus: this.stunBonus(),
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
    const speed = 1 - V.sugar(this.rank('sugar'));
    this.cd.basic = this.cdMax.basic = (crunch ? (big ? 0.48 : 0.3) : 0.38) * speed;
    const mult = this.meleeMult() * (big ? 1.7 + V.hook(this.rank('hook')) : 1) * (crunch ? 1.5 : 1) * (this.has('ember') ? 1.15 : 1);
    const cleave = this.has('cleave');
    combat.hitArc(this.x, this.y - 12, ang, (crunch ? (big ? 46 : 38) : (big ? 36 : 30)) + (cleave ? 6 : 0), (big ? 1.4 : 1.1) + (cleave ? 0.5 : 0), this.power * mult, big ? 230 : 110, this.mOpts({ slow: V.sticky(this.rank('sticky')), stunBonus: this.stunBonus() }));
    if (this.has('ember')) combat.burst(this.x + Math.cos(ang) * 22, this.y - 12 + Math.sin(ang) * 14, ['#ff8a2a', '#ffd36b'], 5, 50);
    // Bellhollow Hammer: the third blow sends out a shockwave
    if (big && this.has('quake')) {
      combat.hitCircle(this.x, this.y - 6, 48, this.power * this.meleeMult() * 0.7, 120, this.mOpts({ stun: 0.3 }));
      combat.ring(this.x, this.y - 2, 48, '#d4a84a', '#ffffff'); combat.shake(3); sfx('boom', 0.5);
    }
    if (big) combat.shake(2);
  }

  /* ---------------- Christmas Crunch actives ----------------
     Every active looks grander as it ranks up: vt(id) is 0 (just learned) to 3 (mastered). */
  slam(r, combat) {
    this.attackT = 0.3; this.attackAng = ANG[this.dir];
    const v = V.slam(r), tier = this.vt('slam');
    const dmg = this.power * this.meleeMult() * v.dmg, rad = v.rad;
    this.warm(combat.hitCircle(this.x, this.y - 6, rad, dmg, 200, this.mOpts({ stun: v.stun, stunBonus: this.stunBonus() })));
    combat.ring(this.x, this.y - 2, rad, '#f5f1ea', '#d8433b');
    if (tier >= 1) combat.cracks(this.x, this.y, rad * (0.7 + tier * 0.1), 5 + tier * 3);
    if (tier >= 2) combat.burst(this.x, this.y - 4, ['#8a909c', '#6f7583', '#ffffff'], 10 + tier * 8, 120, 260, 0.7);
    if (tier === 3) { combat.ring(this.x, this.y - 2, rad * 1.35, '#f0c94e', '#ffffff'); combat.flash(0.35); }
    combat.shake(3 + tier * 2); sfx('boom', 0.8 + tier * 0.2);
    const af = this.rank('aftershock');
    if (af) combat.later(0.35, () => {
      combat.hitCircle(this.x, this.y - 6, rad * 1.5, dmg * V.aftershock(af), 150, this.mOpts({ stun: 0.5, stunBonus: this.stunBonus() }));
      combat.ring(this.x, this.y - 2, rad * 1.5, '#e7c14a', '#d8433b');
      combat.shake(3);
    });
  }
  twirl(r) { this.twirlT = V.twirl(r).dur; this.twirlTick = 0; sfx('swing', 1.4); }

  /* ---------------- the Elf ---------------- */
  shootArrow(combat, ang, dmg, glow) {
    const trick = Math.random() < V.trickshot(this.rank('trickshot'));
    combat.shoot({ x: this.x + Math.cos(ang) * 10, y: this.y - 16 + Math.sin(ang) * 6, ang, speed: 300, dmg, team: 'player', kind: 'arrow', life: 1.1,
      pierce: this.has('pierce'), chain: this.has('chain') || trick, freeze: this.has('frost') ? 0.15 : 0, slow: this.has('frost') ? 1.5 : 0,
      draw: (ctx, x, y, p) => { const a = Math.atan2(p.vy, p.vx), c = Math.cos(a), s2 = Math.sin(a);
        ctx.fillStyle = '#8a5a30'; for (let i = -5; i <= 3; i++) ctx.fillRect(Math.round(x + c * i), Math.round(y + s2 * i), 1, 1);
        ctx.fillStyle = glow ? '#ffe066' : '#d8dce4'; ctx.fillRect(Math.round(x + c * 4) - 1, Math.round(y + s2 * 4) - 1, 2, 2);
        ctx.fillStyle = '#f5f1ea'; ctx.fillRect(Math.round(x - c * 5), Math.round(y - s2 * 5), 1, 1); ctx.fillStyle = '#d8433b'; ctx.fillRect(Math.round(x - c * 6), Math.round(y - s2 * 6), 1, 1); } });
  }
  volley(r, combat, world, aimAt) {
    const v = V.volley(r), ang = this.aimAngle(combat, 220, aimAt), dmg = this.power * v.dmg * (1 + V.fletch(this.rank('fletch')));
    this.dir = dirOf(ang); this.castT = 0.3; sfx('swing', 1.1);
    for (let i = 0; i < v.n; i++) this.shootArrow(combat, ang + (i - (v.n - 1) / 2) * 0.16, dmg, this.vt('volley') >= 2);
  }
  windup(r, combat) {
    const v = V.windup(r), a = ANG[this.dir];
    sfx('click', 1); sfx('magic', 0.5);
    combat.addSentry(this.x + Math.cos(a) * 18, this.y + Math.sin(a) * 10 + 4, Math.round(v.hp + this.maxHp * 0.2), this.power * v.dmg * (1 + V.tinker(this.rank('tinker'))), this.stunBonus(), this.vt('windup'), 'soldier');
  }
  snare(r, combat, world, aimAt) {
    const v = V.snare(r), jb = this.rank('jackbox'), P = this.power;
    const tx = aimAt ? aimAt.x : this.x + Math.cos(ANG[this.dir]) * 70, ty = aimAt ? aimAt.y + 12 : this.y + Math.sin(ANG[this.dir]) * 55;
    const rad = v.rad + (jb ? 12 : 0);
    sfx('swing', 0.7); this.castT = 0.25;
    combat.ring(tx, ty, rad, '#d8433b', '#f5f1ea');
    combat.later(0.45, () => {
      combat.hitCircle(tx, ty - 6, rad, P * v.dmg * (1 + (jb ? V.jackbox(jb) : 0)), 40, { stun: v.hold });
      combat.ring(tx, ty, rad, '#f0c94e', '#d8433b'); sfx('crash', 0.5);
      combat.burst(tx, ty - 6, jb ? ['#d8433b', '#f0c94e', '#2d5fc0', '#3f9a4a', '#ffffff'] : ['#d8433b', '#f5f1ea'], jb ? 30 : 14, jb ? 120 : 70);
      if (jb) combat.shake(3);
    });
  }
  tinsel(r, combat) {
    const a = this.moveDir ?? ANG[this.dir], len = 110;
    combat.hitLine(this.x, this.y - 10, a, len, 22, this.power * this.meleeMult() * V.tinsel(r).dmg, 120, this.mOpts({ slow: 1.2 }));
    for (let i = 0; i < 14; i++) combat.parts.push({ x: this.x + Math.cos(a) * i * 8, y: this.y - 8 + Math.sin(a) * i * 6, vx: 0, vy: -10, life: 0.7, max: 0.7, c: i % 2 ? '#f0c94e' : '#d8433b', size: 2, grav: 30 });
    this.dashT = 0.2; this.vx = Math.cos(a) * 520; this.vy = Math.sin(a) * 520; this.invuln = Math.max(this.invuln, 0.25);
    sfx('dash', 1.3);
  }

  /* ---------------- the Reindeer ---------------- */
  gore(r, combat, world, aimAt) {
    const ang = this.aimAngle(combat, 70, aimAt), tier = this.vt('gore');
    this.dir = dirOf(ang); this.attackT = 0.3; this.attackAng = ang; this.combo = 2;
    combat.hitArc(this.x, this.y - 12, ang, 52 + tier * 3, 1.7, this.power * this.meleeMult() * V.gore(r).dmg, 360, this.mOpts({ stun: 0.3 }));
    combat.shake(3 + tier); sfx('swing', 1.5); sfx('boom', 0.4);
    combat.burst(this.x + Math.cos(ang) * 26, this.y - 12 + Math.sin(ang) * 18, ['#d8c08a', '#ffffff'], 10 + tier * 5, 90);
  }
  buckstomp(r, combat) {
    const v = V.buckstomp(r), tier = this.vt('buckstomp');
    this.attackT = 0.3; this.z = 0; this.vz = 120; this.sqx = 1.25; this.sqy = 0.8;
    combat.hitCircle(this.x, this.y - 6, v.rad, this.power * this.meleeMult() * v.dmg, 200, this.mOpts({ stun: v.stun, stunBonus: this.stunBonus() }));
    combat.ring(this.x, this.y - 2, v.rad, '#d8c08a', '#6a4022');
    if (tier >= 1) combat.cracks(this.x, this.y, v.rad * 0.8, 5 + tier * 3);
    if (tier === 3) combat.ring(this.x, this.y - 2, v.rad * 1.3, '#f0c94e', '#ffffff');
    combat.shake(3 + tier * 2); sfx('boom', 0.8 + tier * 0.2);
  }
  gallop(r, combat) {
    this.chargeV = V.gallop(r); this.chargeTier = this.vt('gallop');
    const a = this.moveDir ?? ANG[this.dir];
    this.dashT = 0.26 + 0.02 * this.chargeTier; this.charging = true; this.chargeHit = new Set();
    sfx('dash', 1.5); this.vx = Math.cos(a) * 440; this.vy = Math.sin(a) * 440; this.invuln = Math.max(this.invuln, 0.3); this.dir = dirOf(a);
  }
  leap(r, combat, world, aimAt) {
    const v = V.leap(r), a = ANG[this.dir];
    let tx = aimAt ? aimAt.x : this.x + Math.cos(a) * 110, ty = aimAt ? aimAt.y + 12 : this.y + Math.sin(a) * 85;
    const d = Math.hypot(tx - this.x, ty - this.y), max = 170;
    if (d > max) { tx = this.x + ((tx - this.x) / d) * max; ty = this.y + ((ty - this.y) / d) * max; }
    // never land inside something solid: pull the landing back toward the take-off point
    for (let k = 0; k < 12 && world.hitBox(tx, ty, 5, 3); k++) { tx += (this.x - tx) * 0.2; ty += (this.y - ty) * 0.2; }
    this.leapFrom = [this.x, this.y]; this.leapTo = [tx, ty]; this.leapT = this.leapMax = 0.55; this.leapV = v; this.leapHeal = 0;
    this.invuln = Math.max(this.invuln, 0.6); this.vx = this.vy = 0;
    sfx('dash', 1.2); combat.burst(this.x, this.y - 2, ['#ffffff', '#d8eeff'], 12, 70);
  }
  updateLeap(dt, combat) {
    this.leapT -= dt;
    const u = 1 - Math.max(0, this.leapT) / this.leapMax;
    this.x = this.leapFrom[0] + (this.leapTo[0] - this.leapFrom[0]) * u;
    this.y = this.leapFrom[1] + (this.leapTo[1] - this.leapFrom[1]) * u;
    this.z = Math.sin(u * Math.PI) * 36; this.moving = true; this.anim += dt * 10;
    if (Math.random() < 0.5) combat.parts.push({ x: this.x, y: this.y - 14 - this.z, vx: 0, vy: 0, life: 0.4, max: 0.4, c: '#ffe066', size: 1, grav: 0 });
    if (this.leapT <= 0) {
      this.z = 0; this.leapT = 0; const v = this.leapV, tier = this.vt('leap');
      combat.hitCircle(this.x, this.y - 6, v.rad, this.power * this.meleeMult() * v.dmg, 240, this.mOpts({ stun: 0.6 }));
      combat.ring(this.x, this.y - 2, v.rad, '#ffffff', '#d8c08a'); if (tier >= 2) combat.ring(this.x, this.y - 2, v.rad * 0.6, '#ffe066', '#ffffff');
      combat.burst(this.x, this.y - 4, ['#ffffff', '#d8eeff', '#d8c08a'], 24 + tier * 8, 130);
      combat.shake(5 + tier); sfx('boom', 1); this.land(combat, true);
      if (this.leapHeal) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.leapHeal); this.leapHeal = 0; }
    }
  }
  /* ---------------- Krampus ---------------- */
  chainhook(r, combat, world, aimAt) {
    const v = V.chainhook(r), ang = this.aimAngle(combat, v.len, aimAt), sh = this.rank('shackle');
    const ox = this.x, oy = this.y - 10, c = Math.cos(ang), s2 = Math.sin(ang), dmg = this.power * this.meleeMult() * v.dmg;
    this.dir = dirOf(ang); this.attackT = 0.22; this.attackAng = ang;
    let n = 0;
    for (const e of combat.enemies) {
      if (e.dead || e.object || e.untargetable) continue;
      const dx = e.x - ox, dy = e.y - 8 - oy, along = dx * c + dy * s2, side = Math.abs(-dx * s2 + dy * c);
      if (along < 0 || along > v.len || side > 16 + (e.T?.r || 8)) continue;
      // dragged back toward Krampus
      combat.damage(e, dmg, ang + Math.PI, Math.min(420, along * 2.4), this.mOpts({ stun: sh ? V.shackle(sh) : 0.15 }));
      n++;
    }
    for (let i = 0; i < v.len; i += 7) combat.parts.push({ x: ox + c * i, y: oy + s2 * i, vx: -c * 60, vy: -s2 * 60, life: 0.35, max: 0.35, c: i % 14 ? '#8a909c' : '#5c6270', size: 2, grav: 0 });
    sfx('swing', 1.2); sfx('click', 0.8); if (n) combat.shake(2);
  }
  thrash(r, combat) {
    const v = V.thrash(r), tier = this.vt('thrash');
    for (let k = 0; k < 3; k++) combat.later(k * 0.17, () => {
      if (this.dead) return;
      this.attackT = 0.22; this.attackAng = ANG[this.dir] + k * 2.1;
      combat.hitCircle(this.x, this.y - 8, v.rad, this.power * this.meleeMult() * v.dmg, 150, this.mOpts({}));
      combat.ring(this.x, this.y - 4, v.rad, k === 2 && tier >= 2 ? '#d8433b' : '#8a6a4a', '#3a2a26');
      combat.burst(this.x, this.y - 10, ['#6a4a2a', '#3a2a26', '#a87048'], 6 + tier * 3, 90);
      sfx('swing', 1 + k * 0.2); combat.shake(1 + k);
    });
  }
  howl(r, combat) {
    const v = V.howl(r), tier = this.vt('howl');
    combat.hitCircle(this.x, this.y - 8, v.rad, this.power * v.dmg, 120, { stun: v.stun });
    combat.ring(this.x, this.y - 10, v.rad, '#7a1e1c', '#120c14'); if (tier >= 2) combat.ring(this.x, this.y - 10, v.rad * 0.6, '#ff5a3a', '#120c14');
    combat.flash(0.15 + tier * 0.05, '120,20,20'); combat.shake(4 + tier); sfx('roar', 1.1);
  }
  pounce(r, combat, world, aimAt) { this.leap(r, combat, world, aimAt); this.leapV = V.pounce(r); this.leapHeal = V.hunt(this.rank('hunt')); }

  /* ---------------- the Yeti ---------------- */
  boulder(r, combat, world, aimAt) {
    const v = V.boulder(r), ang = this.aimAngle(combat, 220, aimAt), extra = V.rolling(this.rank('rolling'));
    const dmg = this.power * v.dmg * (1 + V.packed(this.rank('packed')));
    this.dir = dirOf(ang); this.castT = 0.3; sfx('swing', 0.7);
    combat.shoot({ x: this.x + Math.cos(ang) * 12, y: this.y - 18, ang, speed: 210, dmg, team: 'player', kind: 'snowball', size: 9, pierce: true, life: 1.3, stunBonus: this.stunBonus() });
    for (let i = 1; i <= extra; i++) for (const sd of [-1, 1]) {
      if (i * 2 - (sd < 0 ? 1 : 0) > extra) continue;
      combat.shoot({ x: this.x, y: this.y - 18, ang: ang + sd * 0.22 * i, speed: 190, dmg: dmg * 0.6, team: 'player', kind: 'snowball', size: 6, pierce: true, life: 1.1 });
    }
  }
  roar(r, combat) {
    const v = V.roar(r), tier = this.vt('roar');
    combat.hitCircle(this.x, this.y - 8, v.rad, this.power * v.dmg, 340, { stun: v.stun });
    combat.ring(this.x, this.y - 10, v.rad, '#e3f3ff', '#5b94cd'); if (tier >= 2) combat.ring(this.x, this.y - 10, v.rad * 1.25, '#ffffff', '#9fdcff');
    combat.burst(this.x, this.y - 20, ['#ffffff', '#d8eeff'], 16 + tier * 6, 160); combat.shake(5 + tier); sfx('roar', 1.3);
  }
  pound(r, combat) {
    const v = V.pound(r), tier = this.vt('pound');
    this.attackT = 0.3; this.z = 0; this.vz = 140; this.sqx = 1.3; this.sqy = 0.75;
    combat.hitCircle(this.x, this.y - 6, 54, this.power * this.meleeMult() * v.dmg, 220, this.mOpts({ stun: 0.3 }));
    combat.ring(this.x, this.y - 2, 54, '#ffffff', '#9fdcff'); combat.cracks(this.x, this.y, 44, 6 + tier * 2);
    for (let k = 0; k < v.n; k++) combat.shoot({ x: this.x, y: this.y - 10, ang: (k / v.n) * Math.PI * 2, speed: 230, dmg: this.power * 0.5, team: 'player', kind: 'bolt', life: 0.6, pierce: true, slow: 1.2 });
    combat.shake(4 + tier); sfx('boom', 1);
  }
  yetileap(r, combat, world, aimAt) { this.leap(r, combat, world, aimAt); this.leapV = V.yetileap(r); }

  /* ---------------- the Evil Snowman ---------------- */
  coalShot(combat, ang, dmg, opts = {}) {
    combat.shoot({ x: this.x + Math.cos(ang) * 8, y: this.y - 20, ang, speed: 250, dmg, team: 'player', kind: 'ember', life: 1.1, ...opts,
      draw: opts.draw || ((ctx, x, y) => { ctx.fillStyle = '#ff5a2a'; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillStyle = '#2a2a30'; ctx.fillRect(x - 1, y - 1, 3, 3); ctx.fillStyle = '#ffb04a'; ctx.fillRect(x, y - 1, 1, 1); }) });
  }
  carrots(r, combat, world, aimAt) {
    const v = V.carrots(r), ang = this.aimAngle(combat, 220, aimAt), dmg = this.power * v.dmg * (1 + V.coalfire(this.rank('coalfire')));
    this.dir = dirOf(ang); this.castT = 0.3; sfx('swing', 1.1);
    const carrot = (ctx, x, y, p) => { const a = Math.atan2(p.vy, p.vx), c = Math.cos(a), s2 = Math.sin(a);
      ctx.fillStyle = '#e8862a'; for (let i = -4; i <= 3; i++) ctx.fillRect(Math.round(x + c * i), Math.round(y + s2 * i), 2, 2);
      ctx.fillStyle = '#3f7a4a'; ctx.fillRect(Math.round(x - c * 6), Math.round(y - s2 * 6), 2, 2); };
    for (let i = 0; i < v.n; i++) this.coalShot(combat, ang + (i - (v.n - 1) / 2) * 0.13, dmg, { pierce: true, speed: 280, life: 1.0, kind: 'arrow', draw: carrot });
  }
  snowlings(r, combat) {
    const v = V.snowlings(r), a = ANG[this.dir];
    sfx('freeze', 0.8); sfx('magic', 0.5);
    combat.addSentry(this.x + Math.cos(a) * 18, this.y + Math.sin(a) * 10 + 4, Math.round(v.hp + this.maxHp * 0.2), this.power * v.dmg * (1 + V.tinker(this.rank('tinker'))), this.stunBonus(), this.vt('snowlings'), 'snowman');
  }
  crown(r, combat) {
    const v = V.crown(r), tier = this.vt('crown'), freeze = v.freeze + V.deepcold(this.rank('deepcold'));
    combat.hitCircle(this.x, this.y - 8, v.rad, this.power * v.dmg, 60, { stun: freeze, frost: true });
    combat.ring(this.x, this.y - 10, v.rad, '#bfe9ff', '#ffffff'); if (tier >= 2) combat.ring(this.x, this.y - 10, v.rad * 0.6, '#ffffff', '#5b94cd');
    for (let k = 0; k < v.n; k++) combat.shoot({ x: this.x, y: this.y - 14, ang: (k / v.n) * Math.PI * 2 + Math.random() * 0.2, speed: 200, dmg: this.power * 0.4, team: 'player', kind: 'bolt', life: 0.8, slow: 1.6 });
    combat.burst(this.x, this.y - 24, ['#ffffff', '#bfe9ff'], 20 + tier * 6, 120); combat.shake(3 + tier); sfx('freeze', 1.2);
  }
  melt(r, combat) {
    const a = this.moveDir ?? ANG[this.dir];
    combat.hitLine(this.x, this.y - 6, a, 120, 22, this.power * V.melt(r).dmg, 60, { slow: 1.6, frost: true });
    this.dashT = 0.26; this.vx = Math.cos(a) * 460; this.vy = Math.sin(a) * 460; this.invuln = Math.max(this.invuln, 0.36); this.meltT = 0.34;
    const rf = this.rank('refreeze'); if (rf) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * V.refreeze(rf));
    combat.burst(this.x, this.y - 6, ['#bfe9ff', '#ffffff'], 14, 70); sfx('freeze', 0.7); sfx('dash', 1.1);
  }
  charge(r) {
    const a = this.moveDir ?? ANG[this.dir];
    this.dashT = 0.24 + 0.02 * this.vt('charge'); this.charging = true; this.chargeHit = new Set();
    sfx('dash', 1.5);
    this.vx = Math.cos(a) * 420; this.vy = Math.sin(a) * 420;
    this.invuln = Math.max(this.invuln, 0.3);
    this.dir = dirOf(a);
  }
  guard(r, combat) {
    const v = V.guard(r);
    this.shield = v.absorb; this.shieldT = v.dur; this.shieldTier = this.vt('guard'); sfx('coin');
    combat.ring(this.x, this.y - 14, 22 + this.shieldTier * 4, '#cf8c4a', '#ffffff');
  }

  /* ---------------- Arctic Magic actives ---------------- */
  blizzard(r, combat) {
    this.castT = 0.35;
    const v = V.blizzard(r), tier = this.vt('blizzard');
    const freeze = v.freeze + V.deepfreeze(this.rank('deepfreeze'));
    this.warm(combat.hitCircle(this.x, this.y - 10, v.rad, this.power * v.dmg, 60, { stun: freeze, frost: true, stunBonus: this.stunBonus() }));
    combat.ring(this.x, this.y - 6, v.rad, '#d8eeff', '#6fb8f0');
    combat.burst(this.x, this.y - 12, ['#ffffff', '#d8eeff', '#9fdcff'], 10 + tier * 14, 70 + tier * 30, 40, 0.6 + tier * 0.15);
    if (tier >= 2) combat.iceSpikes(this.x, this.y, v.rad * 0.85, 8 + tier * 4);
    if (tier === 3) { combat.ring(this.x, this.y - 6, v.rad * 0.6, '#ffffff', '#9fdcff'); combat.flash(0.3, '200,235,255'); }
    combat.shake(2 + tier); sfx('freeze', 1 + tier * 0.15);
  }
  beam(r, combat, world, aimAt) {
    this.beamT = V.beam(r).dur; this.beamTick = 0; this.beamTier = this.vt('beam'); sfx('charge');
    this.beamAng = this.aimAngle(combat, 170, aimAt);
  }
  hail(r, combat, world, aimAt) {
    this.castT = 0.3;
    const v = V.hail(r);
    let tx, ty;
    const t = combat.nearest(this.x, this.y, 220);
    if (aimAt) { tx = aimAt.x; ty = aimAt.y + 12; } else if (t) { tx = t.x; ty = t.y; } else { tx = this.x + Math.cos(ANG[this.dir]) * 70; ty = this.y + Math.sin(ANG[this.dir]) * 70; }
    combat.hailstorm(tx, ty, v.dur, this.power * v.dmg, this.stunBonus(), (n) => this.warm(n), this.vt('hail'), v.rad);
  }
  sentry(r, combat) {
    const a = ANG[this.dir], v = V.sentry(r);
    sfx('magic');
    combat.addSentry(this.x + Math.cos(a) * 18, this.y + Math.sin(a) * 10 + 4, Math.round(v.hp + this.maxHp * 0.25), this.power * v.dmg, this.stunBonus(), this.vt('sentry'));
  }

  // Forgiving movement. A step that would hit something turns to run along it instead. If that is no
  // use but there is a gap close by, the hero sidles over to it. Beside a road that reaches further and
  // leads back to the road, so whoever drifts wide of a bridge or a stairway is eased onto it.
  tryMove(dx, dy, world, onIce) {
    if (!dx && !dy) return;
    if (this.noclip) { this.x = Math.max(30, Math.min((world.W || 1e6) - 30, this.x + dx)); this.y = Math.max(30, Math.min((world.H || 1e6) - 30, this.y + dy)); return; } // /noclip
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
    if (this.god) { if (!(this.invuln > 0)) { combat.number(this.x, this.y - 40, 0, '#9fdcff'); this.invuln = 0.4; } return false; } // /god
    if (this.invuln > 0 || this.dead || this.dashT > 0 || this.rollT > 0) return false;
    let d = Math.max(1, Math.round(dmg * 30 / (30 + Math.max(0, this.armorTotal()))));
    // Jolly Grit: melee Santa is tougher (and tougher still mid-twirl)
    if (this.path === 'crunch') d = Math.max(1, Math.round(d * (this.twirlT > 0 ? 0.375 : 0.75)));
    if (this.char === 'reindeer') d = Math.max(1, Math.round(d * 0.85)); // Thick Hide
    if (this.char === 'yeti') d = Math.max(1, Math.round(d * 0.8)); // the Yeti's Thick Fur
    // gear: shrugging damage off, glancing blows, and thorns for whoever struck up close
    const g = this.gs();
    if (g.resist) d = Math.max(1, Math.round(d * (1 - g.resist)));
    if (g.specials.has('iceguard') && Math.random() < 1 / 7) { combat.ring(this.x, this.y - 14, 20, '#e3f3ff', '#9fdcff'); combat.number(this.x, this.y - 40, 0, '#bfe9ff'); this.invuln = 0.35; sfx('freeze', 0.5); return true; }
    if (g.specials.has('thorns')) {
      const foe = combat.enemies.find((e) => !e.dead && !e.object && Math.hypot(e.x - sx, e.y - sy) < 30 && Math.hypot(e.x - this.x, e.y - this.y) < 70);
      if (foe) combat.damage(foe, d * 0.5, Math.atan2(foe.y - this.y, foe.x - this.x), 60, {});
    }
    if (this.shield > 0) {
      const ab = Math.min(this.shield, d);
      this.shield -= ab; d -= ab;
      combat.ring(this.x, this.y - 14, 18, '#cf8c4a', '#ffffff');
      if (d <= 0) { this.invuln = 0.3; return true; }
    }
    this.hp -= d;
    this.invuln = 0.7; this.flash = 0.12;
    sfx('hurt');
    const a = Math.atan2(this.y - sy, this.x - sx);
    this.vx += Math.cos(a) * 160; this.vy += Math.sin(a) * 160;
    this.lastHit = { d, age: 0, kx: Math.cos(a) * 160, ky: Math.sin(a) * 160, combat };
    this.sqx = 1.2; this.sqy = 0.85;
    combat.number(this.x, this.y - 40, d, '#ff6b5e');
    combat.shake(3);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; }
    return true;
  }

  draw(ctx, cx, cy, t) {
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
    const f = this.moving ? frames[ph] : frames[1];
    // walking bobs on every other frame; standing still, Santa breathes slowly
    const bob = this.moving ? (ph % 2 === 1 ? -1 : 0) : Math.sin(t * 2.2) > 0.6 ? -1 : 0;
    const blink = this.invuln > 0 && this.flash <= 0 && this.dashT <= 0 && Math.floor(this.invuln * 16) % 2 === 0;
    const caneBehind = this.attackT > 0 && Math.sin(this.attackAng) < -0.3;
    if (caneBehind) this.drawSwing(ctx, sx, sy - 15);
    if (this.beamT > 0 && Math.sin(this.beamAng) < -0.3) this.drawBeam(ctx, sx, sy, t);
    ctx.globalAlpha = blink ? 0.45 : 1;
    if (Math.abs(this.sqx - 1) > 0.02 || Math.abs(this.sqy - 1) > 0.02) {
      // squash & stretch around his feet
      ctx.save(); ctx.translate(sx, sy - z); ctx.scale(this.sqx, this.sqy); ctx.drawImage(f, -hw, -35 + bob); ctx.restore();
    } else ctx.drawImage(f, sx - hw, sy - 35 + bob - z);
    ctx.globalAlpha = 1;
    if (this.attackT > 0 && !caneBehind) this.drawSwing(ctx, sx, sy - 15);
    if (this.beamT > 0 && Math.sin(this.beamAng) >= -0.3) this.drawBeam(ctx, sx, sy, t);
    if (this.twirlT > 0) {
      // the spin grows with mastery: a longer trail, then two canes, then a whirlwind
      const tier = this.vt('twirl'), a = this.age2 = (this.age2 || 0) + 0.3;
      const len = 8 + tier * 6, rad = 20 + tier * 3;
      for (let i = 0; i < len; i++) {
        const aa = a - i * 0.25, x = Math.round(sx + Math.cos(aa) * rad), y = Math.round(sy - 12 + Math.sin(aa) * rad * 0.66);
        ctx.fillStyle = i % 2 ? 'rgba(216,67,59,0.85)' : 'rgba(255,255,255,0.9)';
        ctx.fillRect(x - 1, y - 1, 2 + (tier >= 2 ? 1 : 0), 2 + (tier >= 2 ? 1 : 0));
      }
      const canes = tier >= 2 ? [0, Math.PI] : [0];
      for (const o of canes) { ctx.save(); ctx.translate(sx + Math.cos(a + o) * 8, sy - 14 + Math.sin(a + o) * 5); ctx.rotate(a + o + Math.PI / 2); ctx.drawImage(art.cane, -3, -22); ctx.restore(); }
      if (tier === 3) for (let i = 0; i < 10; i++) { const aa = a * 1.4 + i * 0.63; ctx.fillStyle = 'rgba(230,240,255,0.7)'; ctx.fillRect(Math.round(sx + Math.cos(aa) * (rad + 10)), Math.round(sy - 8 + Math.sin(aa) * (rad + 10) * 0.5), 2, 1); }
    }
    if (this.castT > 0) {
      const a = ANG[this.dir], hx = sx + Math.cos(a) * 9, hy = sy - 16 + Math.sin(a) * 5;
      ctx.fillStyle = 'rgba(190,235,255,0.9)'; ctx.fillRect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2);
    }
    if (this.shield > 0) {
      // a ring of crumbs, then a double ring, then a gingerbread dome with icing when mastered
      const tier = this.shieldTier || 0;
      if (tier >= 2) { ctx.fillStyle = tier === 3 ? 'rgba(207,140,74,0.35)' : 'rgba(207,140,74,0.22)'; for (let k = -19; k <= 19; k += 2) { const w = Math.round(15 * Math.sqrt(1 - (k / 20) ** 2)); ctx.fillRect(sx - w, sy - 16 + k, w * 2, 2); } }
      ctx.fillStyle = Math.floor(t * 8) % 2 ? '#cf8c4a' : '#f0c08a';
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + t; ctx.fillRect(Math.round(sx + Math.cos(a) * 15), Math.round(sy - 16 + Math.sin(a) * 19), 2, 2); }
      if (tier >= 1) { ctx.fillStyle = '#8a5030'; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - t; ctx.fillRect(Math.round(sx + Math.cos(a) * 18), Math.round(sy - 16 + Math.sin(a) * 22), 2, 2); } }
      if (tier === 3) { ctx.fillStyle = '#ffffff'; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; ctx.fillRect(Math.round(sx + Math.cos(a) * 12), Math.round(sy - 16 + Math.sin(a) * 15 + (i % 2 ? 1 : -1)), 1, 1); } }
    }
  }

  // a thin teal ray at first; with mastery it widens into a full shimmering aurora
  drawBeam(ctx, sx, sy, t) {
    const tier = this.beamTier || 0, a = this.beamAng, x0 = sx + Math.cos(a) * 8, y0 = sy - 16 + Math.sin(a) * 4;
    const cols = ['#7fe9ff', '#7dffb0', '#ff9ad8'].slice(0, 1 + Math.min(2, tier));
    const len = 140 + tier * 15;
    for (let i = 0; i < len; i += 2) {
      const w = 2 + tier + Math.round(Math.sin(i * 0.2 + t * 30) * (1 + tier * 0.5));
      const x = Math.round(x0 + Math.cos(a) * i), y = Math.round(y0 + Math.sin(a) * i);
      if (tier === 3) { ctx.fillStyle = 'rgba(125,255,176,0.18)'; ctx.fillRect(x - w, y - w, w * 2, w * 2); }
      ctx.fillStyle = cols[Math.floor(i / 6 + t * 20) % cols.length];
      ctx.fillRect(x - (w >> 1), y - (w >> 1), w, w);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
      if (tier >= 2 && (i + Math.floor(t * 60)) % 22 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + Math.round(Math.sin(i + t * 9) * 6), y + Math.round(Math.cos(i + t * 7) * 6), 1, 1); }
    }
  }

  drawSwing(ctx, sx, sy) {
    const p = Math.min(1, 1 - this.attackT / 0.22);
    const half = this.combo === 2 && this.path === 'crunch' ? 1.4 : 1.1;
    const a = this.attackAng - half + 2 * half * p;
    for (let i = 0; i < 10; i++) {
      const aa = this.attackAng - half + 2 * half * p * (i / 9);
      const x = Math.round(sx + Math.cos(aa) * 20), y = Math.round(sy + Math.sin(aa) * 16);
      ctx.fillStyle = this.char === 'reindeer' ? (i % 2 ? 'rgba(216,192,138,0.85)' : 'rgba(255,255,255,0.85)') : this.char === 'krampus' ? (i % 2 ? 'rgba(138,144,156,0.9)' : 'rgba(92,98,112,0.9)') : this.char === 'yeti' ? 'rgba(255,255,255,0.85)' : i % 2 ? 'rgba(216,67,59,0.8)' : 'rgba(255,255,255,0.85)';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    if (this.char === 'reindeer' || this.char === 'krampus' || this.char === 'yeti') return; // antlers, chains or paws: not a candy cane
    ctx.save();
    ctx.translate(sx + Math.cos(a) * 6, sy + Math.sin(a) * 4);
    ctx.rotate(a + Math.PI / 2);
    ctx.drawImage(this.art.cane, -3, -22);
    ctx.restore();
  }
}
