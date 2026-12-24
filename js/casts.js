// Casting. Every ability is a small function given a Cast (X): the caster, the numbers bought on its
// snowflake (S), its colors, and helpers for hitting, moving and lighting things up. A friend's cast is
// run on your screen too, as a ghost: all of the light, none of the damage.
import { build, AB } from './abilities.js';
import { bodyDist, bodyY } from './combat.js';
import { sfx } from './audio.js';
import { FULL } from './flake.js';

const TAU = Math.PI * 2, R = Math.random, { cos, sin, atan2, hypot, min, max, round, abs, PI } = Math;
const DIR = { right: 0, down: PI / 2, left: PI, up: -PI / 2 };
const diff = (a, b) => atan2(sin(a - b), cos(a - b));

export class Cast {
  constructor(P, C, world, id, mask, aimAt, slot = null, ghost = null) {
    const ab = AB[id], S = build(ab, mask);
    Object.assign(this, { P, C, world, ab, S, mask, slot, ghost: !!ghost, fx: ghost ? (ghost.foe ? C.fx.foe() : C.fx.quiet()) : C.fx, pal: ab.pal, p: S.p, tier: S.tier });
    // a friend's spell never shakes your screen, flashes it or makes time catch
    if (ghost) this.C = Object.assign(Object.create(C), { shake() {}, flash() {}, stop() {} });
    this.x = P.x; this.y = P.y;
    if (P.char === 'lostboy' && S.dur) S.dur *= 1.2; // Night Owl
    this.base = ghost ? 0 : P.power * P.kindMult(ab.kind);
    const reach = S.len || S.r || 120;
    if (ghost) { this.ang = ghost.ang; this.tx = ghost.tx; this.ty = ghost.ty; }
    else {
      this.ang = aimAt ? atan2(aimAt.y - (P.y - 14), aimAt.x - P.x) : P.aimAngle(C, reach + 40, null);
      const near = aimAt ? null : C.nearest(P.x, P.y - 12, reach + 40);
      let tx = aimAt ? aimAt.x : near ? near.x : P.x + cos(this.ang) * min(90, reach), ty = aimAt ? aimAt.y + 12 : near ? near.y : P.y + sin(this.ang) * min(70, reach);
      this.tx = tx; this.ty = ty;
    }
    this.moveAng = ghost ? ghost.mv : P.moveDir ?? (aimAt ? this.ang : DIR[P.dir]);
  }
  after(t, fn) { this.C.later(t, () => { if (this.ghost || !this.P.dead) fn(); }); }
  near(dist) { const d = hypot(this.tx - this.x, this.ty - this.y); return d <= dist ? [this.tx, this.ty] : [this.x + ((this.tx - this.x) / d) * dist, this.y + ((this.ty - this.y) / d) * dist]; }

  /* ---- hitting ---- */
  strike(e, m, ang, o = {}) {
    if (this.ghost || e.dead) return;
    const S = this.S, P = this.P;
    let d = this.base * m;
    if (S.exec && e.hp < e.maxHp * 0.33) d *= 1 + S.exec;
    if (S.edge && o.edge) d *= 1 + S.edge;
    if (S.bossMul && e.boss) d *= 1 + S.bossMul;
    if (S.heldMul && e.stunT > 0) d *= 1 + S.heldMul;
    const hold = o.hold ?? S.hold ?? 0, opts = { stun: hold || undefined, frost: o.frost ?? this.cold, slow: max(o.slow || 0, S.linger || 0) || undefined, ability: true, by: o.by };
    const kb = o.kb ?? S.kb;
    if (S.brittle && !e.object) { e.brittleT = 3; e.brittleV = S.brittle; }
    if (!e.boss && !e.object && kb > 0) { if (S.wall) e.wallD = d * S.wall; if (S.domino) { e.domD = d * S.domino; e.domSet = new Set([e]); } }
    this.C.damage(e, d, ang, kb, this.ab.kind === 'm' && !o.by ? P.mOpts({ ...opts, melee: true }) : opts);
    if (S.spread && hold > 0) for (const q of this.C.enemies) if (q !== e && !q.dead && !q.object && !(q.stunT > 0) && hypot(q.x - e.x, q.y - e.y) < 40) { q.stunT = max(q.stunT, hold * 0.6 * (q.boss ? 0.25 : 1)); q.frost = !!opts.frost; }
    if (e.dead && S.refund && this.slot) P.cd[this.slot] = max(0, P.cd[this.slot] - 1);
  }
  foes(test) { return this.ghost ? [] : this.C.enemies.filter((e) => !e.dead && !e.untargetable && test(e)); }
  circle(x, y, r, m, o = {}) {
    const l = this.foes((e) => !(o.once && o.once.has(e)) && bodyDist(e, x, y - 6) <= r);
    for (const e of l) { if (o.once) o.once.add(e); this.strike(e, m, o.ang ?? atan2(bodyY(e) - y, e.x - x) + (o.pull ? PI : 0), { ...o, edge: bodyDist(e, x, y - 6) > r * 0.65 }); }
    return this.landed(l.length, o);
  }
  arc(x, y, ang, r, half, m, o = {}) {
    const l = this.foes((e) => { const d = bodyDist(e, x, y); return d <= r && (d < 6 || abs(diff(atan2(bodyY(e) - y, e.x - x), ang)) <= half); });
    for (const e of l) this.strike(e, m, atan2(bodyY(e) - y, e.x - x), { ...o, edge: bodyDist(e, x, y) > r * 0.65 });
    return this.landed(l.length, o);
  }
  line(x, y, ang, len, w, m, o = {}) {
    const c = cos(ang), s = sin(ang), l = this.foes((e) => { if (o.once && o.once.has(e)) return false; for (let i = 0; i <= len; i += 7) if (bodyDist(e, x + c * i, y + s * i) <= w) return true; return false; });
    for (const e of l) { if (o.once) o.once.add(e); this.strike(e, m, ang + (o.pull ? PI : 0), { ...o, edge: hypot(e.x - x, e.y - y) > len * 0.7 }); }
    this.landed(l.length, o);
    return l;
  }
  // what happens to the caster when a blow lands
  landed(n, o = {}) {
    if (!n || this.ghost) return n;
    this.P.warm(n);
    if (this.S.heal && !o.noheal && !this.healed) { this.healed = true; this.heal(this.S.heal); this.after(0.5, () => { this.healed = false; }); }
    return n;
  }
  heal(f, P = this.P) {
    if (this.ghost) return;
    f *= 1 + this.P.pas('healed');
    const v = P.maxHp * f, room = P.maxHp - P.hp, got = min(room, v);
    P.hp += got;
    if (got >= 1) this.C.number(P.x, P.y - 42, got, '#7dff9a');
    if (this.S.over && v > got) { P.shield = min(P.maxHp * 0.35, (P.shield || 0) + v - got); P.shieldT = max(P.shieldT, 4); }
    if (this.S.share) this.aid(110, { heal: f * 0.7 });
    this.fx.motes(P.x, P.y, 6 + this.tier * 2, 14, ['#7dff9a', '#ffffff'], { up: 40, flake: 0 });
  }
  aid(r, what) { if (this.C.aid && !this.ghost) this.C.aid({ x: round(this.P.x), y: round(this.P.y), r, ...what }); }
  // leap from foe to foe
  leap(e, m, n = this.S.chain, seen = new Set([e]), first = e) {
    if (n <= 0 || this.ghost) return;
    this.after(0.08, () => {
      const S = this.S, l = this.C.enemies.filter((o) => !o.dead && !o.object && !o.untargetable && !seen.has(o) && hypot(o.x - e.x, o.y - e.y) < 135).sort((a, b) => hypot(a.x - e.x, a.y - e.y) - hypot(b.x - e.x, b.y - e.y));
      const t = l[0] || (S.ret && !first.dead && first !== e ? first : null);
      if (!t) return;
      const next = S.nofade ? m : m * 0.75, y0 = bodyY(e), y1 = bodyY(t);
      this.fx.zap(e.x, y0, t.x, y1, this.pal, 0.28, 2 + (this.tier > 2)); this.fx.sparks(t.x, y1, 10 + this.tier * 3, 90, this.pal.x, { flake: 0.4 });
      this.strike(t, next, atan2(y1 - y0, t.x - e.x)); seen.add(t); sfx('zing', 0.5);
      if (t === first) return;
      this.leap(t, next, n === 1 && S.ret ? 1 : n - 1, seen, first);
    });
  }
  // a shot made of light. o: ang, speed, m (damage), life, size, look(ctx,x,y,p), hit(e,p), end(p)
  shoot(o) {
    const S = this.S, X = this;
    this.C.shoot({
      x: o.x ?? this.P.x + cos(o.ang) * 10, y: o.y ?? this.P.y - 16 + sin(o.ang) * 6, ang: o.ang, speed: o.speed || 300, life: o.life || 1, size: o.size || 4, kind: 'spell', team: this.ghost ? 'fx' : 'player', noNet: true, dmg: this.base * (o.m || 0),
      pierce: o.pierce ?? S.pierce, seek: o.seek ?? (S.homing && !o.straight ? 3 : 0), pal: o.pal || this.pal, glowR: o.glowR || 7 + this.tier * 2, trail: o.trail ?? 0.55 + this.tier * 0.12, draw: o.look, hr: o.hr, rad: o.rad, ghostly: o.ghostly, turn: o.turn, accel: o.accel, maxSpeed: o.maxSpeed, spin: R() * 6, dmgM: o.m,
      hitFn: (e, p) => { X.strike(e, p.dmgM, atan2(p.vy, p.vx), { hold: o.hold ?? S.hold, slow: o.slow, frost: o.frost, kb: o.kb ?? max(60, S.kb), edge: p.age > (o.life || 1) * 0.6, by: o.by }); X.landed(1); X.fx.sparks(p.x, p.y, 7 + X.tier * 3, 80, X.pal.x, { flake: 0.25 }); if (o.hit) o.hit(e, p); else if (S.chain && !p.leapt && (X.leaps = (X.leaps || 0) + 1) < 4) { p.leapt = true; X.leap(e, p.dmgM); } },
      onEnd: o.end,
    });
  }
  /* ---- moving ---- */
  // carried along the ground for t seconds
  ride(t, speed, tick, end, o = {}) {
    const P = this.P, S = this.S, a = this.moveAng;
    if (this.ghost) { this.fx.add({ max: t, draw() {}, tick }); this.C.later(t, end); return; }
    P.run = { t, a, speed, steer: S.steer || o.steer, tick, end: () => { end(); if (S.burst) P.burstT = S.burst; }, look: o.look };
    P.invuln = max(P.invuln, (o.safe ?? t) + (S.iframe || 0.06)); P.attackT = 0; P.beamT = 0; P.twirlT = 0;
  }
  // up into the air and down on a spot
  jump(t, height, end, o = {}) {
    const P = this.P, S = this.S;
    let [tx, ty] = this.near(S.len * S.move);
    if (!this.ghost) {
      for (let k = 0; k < 12 && this.world.hitBox(tx, ty, 5, 3); k++) { tx += (P.x - tx) * 0.2; ty += (P.y - ty) * 0.2; }
      P.leapFrom = [P.x, P.y]; P.leapTo = [tx, ty]; P.leapT = P.leapMax = t; P.leapH = height; P.leapSteer = S.steer; P.vx = P.vy = 0;
      P.leapEnd = () => { if (S.burst) P.burstT = S.burst; end(P.x, P.y); };
      P.invuln = max(P.invuln, t + 0.12 + (S.iframe || 0));
    } else this.C.later(t, () => end(tx, ty));
    this.fx.sparks(this.x, this.y, 16 + this.tier * 6, 90, this.pal.x, { up: 60 }); this.fx.wave(this.x, this.y, 30, this.pal);
    this.fx.add({ max: t, draw: () => {}, tick: () => this.fx.sparks(P.x, P.y - 12 - (P.z || 0), 1 + this.tier, 26, this.pal.x, { g: 20, flake: 0.4, life: 0.5 }) });
    // where it will come down
    this.fx.add({ max: t, g: true, draw: (ctx, cx, cy, u) => { ctx.fillStyle = this.pal.c; for (let i = 0; i < 40; i++) { const g = (i / 40) * TAU + u * 4, r = (S.r || 50) * (1.3 - 0.3 * u); ctx.globalAlpha = 0.4 + u * 0.6; ctx.fillRect(round(tx - cx + cos(g) * r), round(ty - cy + sin(g) * r * 0.6), 2, 2); } ctx.globalAlpha = 1; } });
    sfx('dash', 1.2);
  }
  shake(a) { this.C.shake(a * (1 + this.p * 0.8)); }
  blast(x, y, r, o) { this.fx.blast(x, y, r, this.pal, this.p, this.tier, o); }
  // run the signature branch, if it is bought: fn(strength, size, turn)
  sig(fn, gap = 0.28) { const s = this.S.sig; if (!s) return; fn(s.mul, s.wide, 0); if (s.twice) this.after(gap, () => fn(s.mul, s.wide, 1)); }
  spirit(...a) { this.fx.spirit(this.ab.icon, ...a); }
}

/* ================================================================ the spells */
export const CAST = {};
const ring = (n, fn, a0 = 0) => { for (let i = 0; i < n; i++) fn(a0 + (i / n) * TAU, i); };
const orbLook = (c, hi) => (ctx, x, y, p) => { const s = p.size; ctx.fillStyle = c; ctx.fillRect(x - s / 2 - 1, y - s / 2, s + 2, s); ctx.fillRect(x - s / 2, y - s / 2 - 1, s, s + 2); ctx.fillStyle = hi; ctx.fillRect(x - s / 2 + 1, y - s / 2 + 1, max(1, s - 3), max(1, s - 3)); };
const turnLook = (img, s = 1, sp = 14) => (ctx, x, y, p) => { ctx.save(); ctx.translate(x, y); ctx.rotate(p.age * sp + p.spin); ctx.scale(s, s); ctx.drawImage(img(), -7.5, -7.5); ctx.restore(); };
import { iconArt } from './flake.js';

/* ---- Christmas Crunch ---- */
CAST.grapple = (X) => {
  const { P, S, fx, pal, C } = X, a = X.ang, n = 1 + 2 * (X.tier > 2);
  P.castT = 0.3; sfx('chain', 1); X.cold = true;
  const x0 = X.x, y0 = X.y - 13, c = cos(a), s = sin(a), once = new Set();
  // chains of ice whip out, light running along them
  fx.add({ max: 0.5, draw: (ctx, cx, cy, u) => {
    const L = S.len * min(1, u * 4) * (u > 0.55 ? 1 - (u - 0.55) * 1.6 : 1);
    for (let k = 0; k < n; k++) { const off = (k - (n - 1) / 2) * 9; for (let i = 6; i < L; i += 5) { const w = sin(i * 0.12 + u * 26 + k * 2) * (3 + S.w * 0.18) * (1 - i / (S.len * 1.3)) + off * min(1, i / 60); const px = x0 - cx + c * i - s * w, py = y0 - cy + s * i + c * w; ctx.globalAlpha = (1 - u) * 0.95; ctx.fillStyle = (i / 5) % 2 ? pal.c : '#ffffff'; ctx.fillRect(round(px) - 2, round(py) - 1, 4, 3); ctx.globalAlpha = (1 - u) * 0.35; ctx.fillStyle = pal.c; ctx.fillRect(round(px) - 4, round(py) - 3, 8, 7); } }
    ctx.globalAlpha = 1;
  } });
  fx.spirit(X.ab.icon, x0, y0, pal, 0.42, (u) => [c * S.len * min(1, u * 3), s * S.len * min(1, u * 3), 1.6 + X.tier * 0.35, a + 0.8]);
  X.after(0.09, () => {
    const l = X.line(x0, y0, a, S.len, S.w, S.dmg, { hold: 0, once, frost: true });
    if (l.length) { X.shake(3); C.stop(0.05); }
    // thrown back first, then the frost closes over them
    for (const e of l) X.after(0.22, () => { if (e.dead) return; e.stunT = max(e.stunT, S.dur * (e.boss ? 0.25 : 1)); e.frost = true; fx.spikes(Array.from({ length: 5 + X.tier * 2 }, (_, i) => [e.x + cos(i * 2.4) * 11, e.y + sin(i * 2.4) * 6, 12 + R() * 14 + X.tier * 3]), pal, 0.5 + S.dur * 0.5); fx.wave(e.x, e.y, 24 + X.tier * 5, pal); fx.sparks(e.x, e.y - 8, 12 + X.tier * 5, 80, pal.x, { flake: 0.6 }); sfx('freeze', 0.7); });
    if (l[0]) X.leap(l[0], S.dmg);
    X.blast(x0 + c * S.len, y0 + s * S.len + 12, 26 + X.tier * 6, { small: true });
  });
};
CAST.slam = (X) => {
  const { P, S, fx, pal, C } = X;
  P.attackT = 0.3; P.attackAng = DIR[P.dir]; P.sqx = 0.8; P.sqy = 1.25; sfx('charge', 0.5);
  // the mallet comes down out of the sky
  X.spirit(X.x, X.y, pal, 0.42, (u) => { const f = min(1, u / 0.42); return [0, -16 - (1 - f * f) * 120, 3.4 + X.tier * 0.9, (1 - f) * -0.9]; });
  X.after(0.17, () => {
    const x = P.x, y = P.y;
    X.circle(x, y, S.r, S.dmg);
    X.blast(x, y, S.r); fx.cracks(x, y, S.r * 1.15, 6 + X.tier * 3, pal); P.sqx = 1.35; P.sqy = 0.7;
    X.shake(6); C.stop(0.06 + X.p * 0.03); sfx('boom', 1.2); sfx('spell', 0.6 + X.p * 0.6);
    X.sig((m, w, k) => X.after(0.32, () => { const r = S.r * 1.45 * w; X.circle(x, y, r, S.dmg * 0.55 * m, { hold: 0.4 }); fx.wave(x, y, r, pal, { w: 8, max: 0.6 }); ring(8 + X.tier * 3, (g) => fx.pillar(x + cos(g + k) * r * 0.8, y + sin(g + k) * r * 0.48, 5, 46 + X.tier * 8, pal, 0.4)); X.shake(5); sfx('boom', 0.9); }));
  });
};
CAST.twirl = (X) => {
  const { P, S, fx, pal, C } = X, r = S.r;
  if (!X.ghost) { P.twirlT = S.dur; P.twirlR = r; }
  sfx('swing', 1.4); sfx('spell', 0.7);
  let tick = 0, a = 0;
  // ribbons of peppermint, wound into a whirlwind
  fx.add({ max: S.dur, draw: (ctx, cx, cy, u, e) => {
    const x = P.x - cx, y = P.y - cy, fade = min(1, u * 8, (1 - u) * 6), arms = 2 + X.tier, H = 34 + X.tier * 13;
    for (let k = 0; k < arms; k++) for (let i = 0; i < 46; i++) { const h = i / 46, g = e.t * 15 + (k / arms) * TAU - h * 5.2, rr = r * (0.35 + 0.75 * h) * (0.94 + 0.06 * sin(e.t * 9)); ctx.globalAlpha = fade * (0.9 - h * 0.6); ctx.fillStyle = (i + k) % 6 < 3 ? '#ffffff' : pal.c; const w = 3 + (X.tier > 1) + (h > 0.6); ctx.fillRect(round(x + cos(g) * rr), round(y - 4 - h * H + sin(g) * rr * 0.42), w, 2); }
    ctx.globalAlpha = 1;
  }, tick: (dt) => { tick -= dt; a += dt; if (R() < 0.6 + X.p) fx.sparks(P.x + cos(a * 15) * r, P.y - 8 + sin(a * 15) * r * 0.5, 1 + X.tier, 70, pal.x, { flake: 0.3, life: 0.5 }); } });
  const n = round(S.dur / 0.2);
  for (let i = 0; i < n; i++) X.after(0.04 + i * 0.2, () => {
    if (!X.ghost && !(P.twirlT > 0)) return;
    if (X.S.sig) X.circle(P.x, P.y, r * 1.7 * X.S.sig.wide, 0.12 * X.S.sig.mul * (X.S.sig.twice ? 2 : 1), { pull: true, kb: 130, noheal: true });
    if (X.circle(P.x, P.y, r, S.dmg, { kb: X.S.sig ? 20 : 90 })) X.shake(1.5);
    fx.wave(P.x, P.y, r * 1.05, pal, { w: 3, max: 0.25 }); sfx('swing', 0.6);
  });
  X.after(S.dur, () => { X.blast(P.x, P.y, r * (0.8 + X.p * 0.6)); if (X.tier > 1) X.circle(P.x, P.y, r * 1.2, S.dmg * 1.4, { kb: 260 }); X.shake(3); sfx('boom', 0.5); });
};
// a herd of light running beside whoever is charging
const herd = (X, n, t) => { for (let k = 0; k < n; k++) { const off = (k - (n - 1) / 2) * 20, back = abs(k - (n - 1) / 2) * 12; X.fx.spirit(AB.charge.icon, 0, 0, X.pal, t + 0.15, (u) => { const a = X.P.run?.a ?? X.moveAng, hop = abs(sin(u * 20 + k)) * 7; return [cos(a) * (14 - back) - sin(a) * off, sin(a) * (14 - back) * 0.8 + cos(a) * off * 0.7 - 16 - hop, 1.7 + X.tier * 0.25, 0]; }, { follow: X.P, a: 0.7, fade: 6 }); } };
const stampede = (X, end) => {
  const { P, S, fx, pal, C } = X, t = 0.27 * S.move, once = new Set(); let d = 0;
  sfx('dash', 1.5); sfx('spell', 0.7); herd(X, 1 + X.tier, t);
  X.ride(t, 440, (dt) => {
    d += dt; const a = P.run?.a ?? X.moveAng;
    const n = X.circle(P.x, P.y, 22 + X.tier * 3, S.dmg, { once, ang: a }); if (n) { X.shake(2.5); C.stop(0.03); fx.wave(P.x, P.y, 26, pal); if (S.chain) X.leap([...once].pop(), S.dmg); }
    fx.sparks(P.x, P.y - 6, 3 + X.tier * 2, 60, pal.x, { ang: a + PI, arc: 1.4, flake: 0.25, up: 20 }); fx.light(P.x, P.y - 8, 40, 0.3, pal.c[1] === '6', X.pal.c);
    fx.scorch(P.x, P.y, 9, pal, 0.8);
  }, () => { fx.wave(P.x, P.y, 34 + X.tier * 6, pal); if (end) end(); });
};
CAST.charge = (X) => stampede(X, () => X.sig((m, w) => { const { P, S } = X, r = 52 * w; X.circle(P.x, P.y, r, S.dmg * 0.7 * m, { hold: 0.5 }); X.blast(P.x, P.y, r); X.shake(5); X.C.stop(0.05); sfx('boom', 1); }));
// walls of something around the caster: gingerbread, or snow
const ward = (X, src, end) => {
  const { P, S, fx, pal } = X, max0 = S.absorb * (1 + 0.04 * (P.level || 1));
  if (!X.ghost) { P.shield = Math.max(P.shield, max0); P.shieldT = S.dur; P.shieldPal = pal; P.shieldOn = X; }
  X.fx.add({ max: S.dur, draw: (ctx, cx, cy, u, e) => {
    if (!X.ghost && P.shield <= 0) { e.t = e.max; return; }
    const n = 6 + X.tier * 2, a = min(1, u * 14, (1 - u) * 8);
    for (let i = 0; i < n; i++) { const g = (i / n) * TAU + e.t * 1.6, x = P.x - cx + cos(g) * 19, y = P.y - 13 - cy + sin(g) * 10, up = sin(e.t * 3 + i * 2) * 4 - 2; ctx.globalAlpha = a * (sin(g) < 0 ? 0.55 : 0.95); ctx.fillStyle = pal.c; ctx.fillRect(round(x) - 4, round(y + up) - 8, 8, 15); ctx.fillStyle = pal.hi; ctx.fillRect(round(x) - 4, round(y + up) - 8, 8, 2); ctx.fillRect(round(x) - 4, round(y + up) - 8, 1, 15); ctx.fillRect(round(x) + 3, round(y + up) - 8, 1, 15); if (X.tier > 1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(round(x) - 1, round(y + up) - 3, 2, 2); ctx.fillRect(round(x) - 1, round(y + up) + 2, 2, 2); } }
    ctx.globalAlpha = 1;
  } });
  X.after(S.dur, () => { if (X.ghost || P.shieldOn === X) end && end(); });
};
CAST.guard = (X) => {
  const { P, S, fx, pal } = X; sfx('coin'); sfx('spell', 0.6);
  fx.wave(P.x, P.y, S.r, pal); X.circle(P.x, P.y, S.r * 0.7, 0.5, { kb: 260 }); fx.motes(P.x, P.y, 12 + X.tier * 8, 30, pal.x);
  X.spirit(0, -14, pal, 0.5, (u) => [0, 0, 1 + u * (3 + X.tier), 0], { follow: P, a: 0.7 });
  if (S.heal) X.heal(S.heal);
  const burst = () => X.sig((m, w) => { const r = S.r * w; X.circle(P.x, P.y, r, 2.2 * m, { hold: 0.5, kb: 280, noheal: true }); X.blast(P.x, P.y, r); X.shake(5); sfx('crash', 0.7); });
  X.shieldEnd = burst; ward(X, 'ginger', burst);
};
CAST.bell = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.25; sfx('swing', 1.2); sfx('bell', 0.8);
  const toll = (e, m) => { fx.wave(e.x, e.y, 30 + X.tier * 6, pal, { w: 4 }); fx.sparks(e.x, bodyY(e), 10 + X.tier * 4, 90, pal.x); sfx('bell', 0.7); X.shake(2); X.sig((q, w) => { const r = 38 * w; X.circle(e.x, e.y, r, S.dmg * 0.4 * q, { hold: 0.2 }); fx.wave(e.x, e.y, r, pal, { w: 7, max: 0.5 }); }, 0.2); };
  const seen = new Set(), go = (x, y, a, left, m) => X.shoot({ x, y, ang: a, speed: 330, m, size: 8, life: S.len / 330, pierce: true, straight: true, glowR: 16 + X.tier * 3, trail: 1, look: turnLook(() => iconArt(X.ab.icon), 1.1 + X.tier * 0.12), hit: (e, p) => {
    seen.add(e); toll(e, m); C.stop(0.03);
    const next = left > 0 && C.enemies.filter((o) => !o.dead && !o.object && !seen.has(o) && hypot(o.x - e.x, o.y - e.y) < 150).sort((q, r) => hypot(q.x - e.x, q.y - e.y) - hypot(r.x - e.x, r.y - e.y))[0] || (left > 0 && S.ret && !seen.back ? (seen.back = 1, [...seen][0]) : null);
    p.life = 0; p.used = true;
    if (next && !next.dead) go(p.x, p.y, atan2(bodyY(next) - p.y, next.x - p.x), left - 1, S.nofade ? m : m * 0.85); else home(p.x, p.y);
  }, end: (p) => { if (!p.used) home(p.x, p.y); } });
  const home = (x, y) => fx.spirit(X.ab.icon, 0, 0, pal, 0.35, (u) => [(x - P.x) * (1 - u), (y - P.y) * (1 - u) - 14 * u, 1.4, u * 9], { follow: P, fade: 9 });
  go(undefined, undefined, X.ang, S.chain, S.dmg);
};

/* ---- Arctic Magic ---- */
// ground that keeps hurting. every: seconds between bites
const field = (X, x, y, r, t, m, o = {}) => {
  const { fx, C } = X, pal = o.pal || X.pal, n = round(t / (o.every || 0.4));
  for (let i = 0; i < n; i++) X.after(i * (o.every || 0.4) + 0.1, () => X.circle(x, y, r, m, { kb: 0, hold: 0, slow: 0.8, noheal: true, ...o.hit }));
  const q = Array.from({ length: round(r * 1.4) }, () => [R() * TAU, Math.sqrt(R()) * r, R() * 6]);
  fx.add({ max: t, g: true, draw: (ctx, cx, cy, u, e) => { const f = min(1, u * 8, (1 - u) * 5); ctx.fillStyle = pal.c; ctx.globalAlpha = f * 0.16; for (let k = -r; k <= r; k += 2) { const w = Math.sqrt(max(0, r * r - k * k)); ctx.fillRect(round(x - cx - w), round(y - cy + k * 0.6), round(w * 2), 1); } for (const [a, d, h] of q) { ctx.globalAlpha = f * (0.35 + 0.6 * abs(sin(e.t * 3 + h))); ctx.fillStyle = h > 4 ? pal.hi : pal.c; ctx.fillRect(round(x - cx + cos(a) * d), round(y - cy + sin(a) * d * 0.6), h > 3 ? 3 : 2, 1); } ctx.globalAlpha = 1; }, tick: () => { if (R() < 0.25 + X.p * 0.4) fx.motes(x, y, 1, r, pal.x); } });
  fx.light(x, y, r * 1.5, t, true, X.pal.c);
};
const spikeRing = (x, y, r, n, h) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + R() * 0.2, q = r * (0.55 + R() * 0.5); return [x + cos(a) * q, y + sin(a) * q * 0.6, h * (0.6 + R() * 0.8), R() * 0.07]; });
CAST.blizzard = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.4; X.cold = true; sfx('freeze', 1);
  X.after(0.12, () => {
    const x = P.x, y = P.y; X.circle(x, y, S.r, S.dmg); X.blast(x, y, S.r);
    fx.spikes(spikeRing(x, y, S.r, 10 + X.tier * 7, 20 + X.tier * 6), pal, 0.9 + S.hold * 0.25); ring(3 + X.tier * 2, (a) => fx.sparks(x, y - 8, 8, 190, pal.x, { ang: a, arc: 0.3, flake: 0.8, g: 10 }));
    C.flash(0.05 + X.p * 0.06, '190,230,255'); X.shake(4); C.stop(0.05); sfx('spell', 0.7 + X.p * 0.6); sfx('shatter', 0.6);
    X.sig((m, w, k) => { if (!k) field(X, x, y, S.r * w, X.S.sig.twice ? 6 : 3, 0.3 * m); }, 0);
  });
};
CAST.beam = (X) => {
  const { P, S, fx, pal, C } = X; X.cold = true; sfx('charge'); sfx('spell', 0.8);
  if (!X.ghost) { P.beamT = S.dur; P.beamAng = X.ang; }
  const sg = S.sig, rays = [0, ...(sg ? (sg.twice ? [-0.42, 0.42, -0.8, 0.8] : [-0.42, 0.42]) : [])], cols = pal.x;
  let t = 0;
  fx.add({ max: S.dur, draw: (ctx, cx, cy, u, e) => {
    if (!X.ghost && !(P.beamT > 0)) { e.t = e.max; return; }
    const a0 = X.ghost ? X.ang : P.beamAng, f = min(1, u * 10, (1 - u) * 7), x0 = P.x - cx + cos(a0) * 9, y0 = P.y - 16 - cy + sin(a0) * 5;
    rays.forEach((o, k) => { const a = a0 + o, L = (k ? 0.65 : 1) * S.len * (k && sg ? sg.wide : 1), W = (k ? 0.5 : 1) * S.w * (0.6 + X.p * 0.2), c = cos(a), s = sin(a);
      for (let i = 0; i < L; i += 2) { const h = i / L, wob = sin(i * 0.07 - e.t * 16) * W * 0.4, w = W * (0.55 + 0.45 * sin(i * 0.11 + e.t * 21)) + 2, x = x0 + c * i, y = y0 + s * i;
        for (let b = 0; b < 3; b++) { ctx.globalAlpha = f * (rays.length > 1 ? 0.34 : 0.42) * (1 - h * 0.5); ctx.fillStyle = cols[b]; const q = wob + (b - 1) * W * 0.55; ctx.fillRect(round(x - s * q - w / 2), round(y + c * q - w / 2), round(w), round(w)); }
        ctx.globalAlpha = f * (1 - h * 0.3); ctx.fillStyle = '#ffffff'; const q = max(1, round(W * (k ? 0.1 : 0.17))); ctx.fillRect(round(x - q / 2), round(y - q / 2), q, q); } });
    ctx.globalAlpha = 1;
  }, tick: (dt) => { t -= dt; const a = X.ghost ? X.ang : P.beamAng; if (R() < 0.7) fx.sparks(P.x + cos(a) * S.len, P.y - 16 + sin(a) * S.len, 2 + X.tier, 80, cols, { flake: 0.4 }); if (R() < 0.3 + X.p) { const d = R() * S.len; fx.motes(P.x + cos(a) * d, P.y - 12 + sin(a) * d, 1, 8, cols); } if (t <= 0) { t = 0.2; fx.light(P.x + cos(a) * S.len * 0.5, P.y - 16 + sin(a) * S.len * 0.5, S.len * 0.7, 0.35, true, X.pal.c); } } });
  const n = round(S.dur / 0.12);
  for (let i = 0; i < n; i++) X.after(0.03 + i * 0.12, () => { if (X.ghost || !(P.beamT > 0)) return; rays.forEach((o, k) => { const l = X.line(P.x, P.y - 16, P.beamAng + o, (k ? 0.65 * sg.wide : 1) * S.len, S.w * (k ? 0.6 : 1), S.dmg * (k ? 0.5 * sg.mul : 1), { kb: 20 }); if (!k && l[0] && S.chain && i % 3 === 0) X.leap(l[0], S.dmg * 1.5); }); });
  X.after(S.dur, () => { if (X.tier > 1) { const a = X.ghost ? X.ang : P.beamAng; X.blast(P.x + cos(a) * S.len * 0.8, P.y + sin(a) * S.len * 0.8, 30 + X.tier * 6); X.circle(P.x + cos(a) * S.len * 0.8, P.y + sin(a) * S.len * 0.8, 34 + X.tier * 6, S.dmg * 4); } });
};
// things falling out of the sky. each(x, y) when one lands
const rain = (X, x, y, r, t, n, each, look = 'ice') => {
  const { fx, C } = X, pal = X.pal;
  for (let i = 0; i < n; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r, gx = x + cos(a) * d, gy = y + sin(a) * d * 0.62, t0 = (i / n) * t, big = R() < 0.18 + X.p * 0.2, s = big ? 5 : 3;
    X.C.later(t0, () => fx.add({ max: 0.3, draw: (ctx, cx, cy, u) => { const h = (1 - u) * 130; ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 1; ctx.fillRect(round(gx - cx - h * 0.25), round(gy - cy - h), s, s + 1); ctx.fillStyle = pal.c; for (let k = 1; k < 8; k++) { ctx.globalAlpha = 0.6 * (1 - k / 8); ctx.fillRect(round(gx - cx - h * 0.25 - k * 1.2), round(gy - cy - h - k * 5), s, 5); } ctx.globalAlpha = 1; } }));
    X.C.later(t0 + 0.3, () => { fx.sparks(gx, gy, big ? 9 : 4, big ? 90 : 55, pal.x, { up: 40, flake: 0.3, life: 0.4 }); if (big) fx.wave(gx, gy, 18, pal, { w: 3, max: 0.25 }); if (look === 'ice' && X.tier > 1 && big) fx.spikes([[gx, gy, 16], [gx - 5, gy + 2, 10], [gx + 5, gy + 2, 10]], pal, 0.5); each(gx, gy, big); }); }
};
// a bolt out of the clouds
const bolt = (X, x, y, r, m) => { const { fx, pal, C } = X; fx.zap(x + 20, y - 190, x, y, pal, 0.4, 5); fx.zap(x - 26, y - 190, x, y, pal, 0.3, 2); X.blast(x, y, r); X.circle(x, y, r, m, { hold: 0.8, kb: 200 }); C.flash(0.05 + X.p * 0.06, '210,235,255'); X.shake(7); C.stop(0.06); sfx('thunder', 1.1); };
CAST.hail = (X) => {
  const { P, S, fx, pal, C } = X, [x, y] = X.near(230); P.castT = 0.35; X.cold = true; sfx('thunder', 0.6); sfx('spell', 0.6);
  const puffs = Array.from({ length: 10 + X.tier * 3 }, () => [R() * TAU, R(), 9 + R() * 12]);
  fx.add({ max: S.dur + 0.4, draw: (ctx, cx, cy, u, e) => { const f = min(1, u * 5, (1 - u) * 5); for (const [a, d, q] of puffs) { const px = x - cx + cos(a + e.t * 0.7) * S.r * d, py = y - cy - 118 + sin(a) * 9; ctx.fillStyle = pal.c; ctx.globalAlpha = f * 0.16; for (let k = -q; k <= q; k += 2) { const w = Math.sqrt(q * q - k * k) * 1.5; ctx.fillRect(round(px - w), round(py + k * 0.6), round(w * 2), 2); } } ctx.globalAlpha = 1; } });
  fx.sigil(x, y, S.r, X.ab, X.mask, S.dur, { spin: 2.2 });
  rain(X, x, y, S.r, S.dur, round(S.dur * (11 + X.tier * 3)), (gx, gy, big) => { X.circle(gx, gy, big ? 17 : 13, S.dmg * (big ? 1.7 : 1), { kb: 20 }); if (R() < 0.5) sfx('hail', 0.6); });
  X.after(S.dur + 0.3, () => { if (X.S.sig) X.sig((m, w) => bolt(X, x + (R() - 0.5) * 24, y, S.r * 0.8 * w, S.dmg * 5 * m)); else X.blast(x, y, S.r * 0.8); });
};
const helper = (X, look, trick) => {
  const { P, S, fx, pal, C } = X; sfx('spell', 0.7); sfx('magic', 0.6);
  const a = DIR[P.dir], x = X.x + cos(a) * 20, y = X.y + sin(a) * 12 + 4;
  fx.sigil(x, y, 18 + X.tier * 3, X.ab, X.mask, 1.1); fx.pillar(x, y, 12 + X.tier * 3, 110, pal, 0.7); fx.motes(x, y, 16 + X.tier * 8, 20, pal.x); X.blast(x, y, 24, { small: true });
  if (!X.ghost) C.addHelper({ look, trick, X, x, y });
};
CAST.sentry = (X) => helper(X, 'snowman', (h, X) => X.sig((m, w) => { const r = 58 * w; X.circle(h.x, h.y, r, X.S.dmg * 1.2 * m, { hold: 0.8, frost: true, kb: 30 }); X.blast(h.x, h.y, r, { small: true }); X.fx.spikes(spikeRing(h.x, h.y, r, 12, 16), X.pal, 0.7); sfx('freeze', 0.6); }));
CAST.icewall = (X) => {
  const { P, S, fx, pal, C } = X, a = X.ang, [x, y] = [X.x + cos(a) * 52, X.y + sin(a) * 38], n = max(4, round(S.len / 12)), pts = []; P.castT = 0.3; X.cold = true;
  for (let i = 0; i < n; i++) { const f = i / (n - 1) - 0.5, o = f * S.len, b = -abs(f) * abs(f) * 40; pts.push([x - sin(a) * o + cos(a) * b, y + (cos(a) * o + sin(a) * b) * 0.75, 30 + X.tier * 7 - abs(f) * 14 + R() * 8, abs(f) * 0.14]); }
  sfx('freeze', 1.2); sfx('spell', 0.7); X.shake(3); fx.spikes(pts, pal, S.dur); fx.spikes(pts.map(([px, py, h, d]) => [px + (R() - 0.5) * 8, py + 4, h * 0.6, d]), pal, S.dur);
  for (const [px, py] of pts) { fx.sparks(px, py, 3 + X.tier, 60, pal.x, { up: 50, flake: 0.4 }); fx.light(px, py, 34, S.dur, true, X.pal.c); }
  if (!X.ghost) { X.circle(x, y, S.len * 0.45, 0.6, { kb: 200, ang: a }); C.walls.push({ pts, r: 11, t: S.dur, split: S.sig ? X : null }); }
  X.after(S.dur, () => { for (const [px, py] of pts) { X.fx.sparks(px, py - 10, 6 + X.tier * 2, 170, pal.x, { ang: a, arc: 0.8, flake: 0.3 }); } X.line(x - cos(a) * 10, y - 8 - sin(a) * 10, a, 90, S.len * 0.5, S.dmg); fx.wave(x, y, S.len * 0.7, pal, { w: 6 }); X.shake(4); sfx('shatter', 1); });
};
CAST.globe = (X) => {
  const { P, S, fx, pal, C } = X, [x, y] = X.near(220), r = S.r; P.castT = 0.35; X.cold = true; sfx('spell', 0.9); sfx('bell', 0.4);
  const fl = Array.from({ length: 34 + X.tier * 14 }, () => [R() * TAU, Math.sqrt(R()), R(), 0.5 + R()]);
  fx.sigil(x, y, r, X.ab, X.mask, S.dur, { spin: 1.6 }); if (!X.ghost) C.walls.push({ dome: [x, y, r], t: S.dur });
  let shaken = 0;
  fx.add({ max: S.dur, draw: (ctx, cx, cy, u, e) => {
    const f = min(1, u * 7), X0 = x - cx + (shaken > 0 ? sin(e.t * 60) * 3 : 0), Y = y - cy, H = r * 1.15 * f;
    ctx.fillStyle = pal.x[2]; for (let k = 0; k < H; k += 3) { const w = r * Math.sqrt(max(0, 1 - (k / H) ** 2)); ctx.globalAlpha = 0.07; ctx.fillRect(round(X0 - w), round(Y - k), round(w * 2), 3); ctx.globalAlpha = 0.75; ctx.fillStyle = '#ffffff'; ctx.fillRect(round(X0 - w), round(Y - k), 2, 3); ctx.fillStyle = pal.x[2]; ctx.fillRect(round(X0 + w) - 2, round(Y - k), 2, 3); }
    ctx.globalAlpha = 0.8; ctx.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) ctx.fillRect(round(X0 - r * 0.55 + i), round(Y - H * 0.72 + i * i * 0.35), 3, 2);
    for (const [a, d, h, s] of fl) { const v = (h + e.t * 0.22 * s * (shaken > 0 ? 5 : 1)) % 1, q = a + e.t * (0.5 + s) * (shaken > 0 ? 5 : 1), yy = (1 - v) * H * 0.95, w = r * 0.92 * Math.sqrt(max(0, 1 - ((1 - v) * 0.95) ** 2)); ctx.globalAlpha = f * 0.9; ctx.fillStyle = s > 1 ? '#ffffff' : pal.c; ctx.fillRect(round(X0 + cos(q) * d * w), round(Y - yy + sin(q) * d * 5), s > 1.1 ? 2 : 1, s > 1.1 ? 2 : 1); }
    ctx.globalAlpha = 1;
  }, tick: (dt) => { shaken -= dt; } });
  fx.light(x, y - 20, r * 1.7, S.dur, true, X.pal.c);
  for (let i = 0; i < S.dur / 0.35; i++) X.after(0.15 + i * 0.35, () => X.circle(x, y, r, S.dmg, { kb: 0, slow: 0.9, noheal: i % 4 > 0 }));
  X.after(S.dur, () => { X.blast(x, y, r * 0.9); sfx('shatter', 1); X.circle(x, y, r, S.dmg * 2.5, { hold: 0.4 }); });
  X.after(S.dur - 0.55, () => X.sig((m, w) => { shaken = 0.5; X.circle(x, y, r * w, 1.6 * m, { hold: 0.7, kb: 220 }); X.shake(6); fx.sparks(x, y - 20, 40, 150, pal.x, { flake: 0.6 }); sfx('boom', 0.8); }));
};
export { ring, orbLook, turnLook, herd, stampede, ward, field, spikeRing, rain, bolt, helper, FULL };
