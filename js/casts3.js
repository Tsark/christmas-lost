// The spells of the Dire Wolf, the Lost Boy and the Huntsman.
import { CAST, ring, rain, field, spikeRing } from './casts.js';
import { AB, PALS } from './abilities.js';
import { bodyY, bodyDist } from './combat.js';
import { glow } from './fx.js';
import { addPack, addToys, wolves, pounceOn, arrowShot } from './friends.js';
import { sfx } from './audio.js';
const TAU = Math.PI * 2, R = Math.random, { cos, sin, atan2, hypot, min, max, round, abs, PI } = Math;
const light = (f) => (ctx, cx, cy, u, e) => { f(ctx, cx, cy, u, e); ctx.globalAlpha = 1; };
const small = (e) => !e.boss && !e.object && !e.T.big;

/* ---- the Dire Wolf ---- */
// a wolf made of light: a real one's shape, washed in the color of the spell
const lit = new Map();
const lightOf = (img, c) => { const k = c + img.width; let m = lit.get(img); if (!m) lit.set(img, (m = {})); if (m[k]) return m[k]; const o = document.createElement('canvas'); o.width = img.width; o.height = img.height; const g = o.getContext('2d'); g.drawImage(img, 0, 0); const id = g.getImageData(0, 0, o.width, o.height), d = id.data, q = [1, 3, 5].map((n) => parseInt(c.slice(n, n + 2), 16)); for (let n = 0; n < d.length; n += 4) { const l = (d[n] * 0.3 + d[n + 1] * 0.6 + d[n + 2] * 0.1) / 255, v = 0.35 + l * 1.1; for (let b = 0; b < 3; b++) d[n + b] = min(255, q[b] * v + l * 90); } g.putImageData(id, 0, 0); return (m[k] = o); };
// it runs from one point to another
const spiritWolf = (fx, pal, x0, y0, x1, y1, max, z = 1.4, delay = 0) => {
  const F = fx.c.art.friends.wolf0[x1 < x0 ? 'left' : 'right'];
  fx.add({ max: max + delay, draw: light((ctx, cx, cy, u, e) => {
    const t = (e.t - delay) / max; if (t < 0) return; const v = min(1, t), x = x0 + (x1 - x0) * v - cx, y = y0 + (y1 - y0) * v - cy, a = min(1, t * 6, (1 - t) * 4), k = Math.floor(e.t * 18) % 4;
    for (let q = 3; q >= 0; q--) { const w = max2(0, v - q * 0.05), im = lightOf(F[(k + q) % 4], pal.c), W = round(im.width * z), H = round(im.height * z); ctx.globalAlpha = a * (q ? 0.22 : 0.95); ctx.drawImage(im, round(x0 + (x1 - x0) * w - cx - W / 2), round(y0 + (y1 - y0) * w - cy - H + 2), W, H); }
    glow(ctx, x, y - 10 * z, 15 * z, pal.c, a * 0.4);
  }), tick: () => { if (R() < 0.5) { const v = R(); fx.motes(x0 + (x1 - x0) * v, y0 + (y1 - y0) * v, 1, 8, pal.x); } } });
};
const max2 = max;
CAST.pack = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.5; if (P.strikePose) P.strikePose('howl', 0.75); sfx('howl', 1); sfx('spell', 0.4);
  for (let k = 0; k < 3 + X.tier; k++) C.later(k * 0.09, () => fx.wave(P.x, P.y - 6, 50 + X.tier * 12 + k * 6, pal, { w: 3, max: 0.6 }));
  // they come down out of the lights and into the snow at its side
  const n = X.tier > 2 ? 3 : S.n; for (let i = 0; i < n; i++) { const a = PI * (0.25 + i * 0.75), x = X.x + cos(a) * 26, y = X.y + sin(a) * 16, w = X.tier > 3 ? 150 : 90; spiritWolf(fx, pal, x + (i % 2 ? w : -w), y - (X.tier > 3 ? 130 : 50) - i * 12, x, y, 0.5, 1 + X.tier * 0.1, i * 0.1); X.after(0.55 + i * 0.1, () => { fx.wave(x, y, 22, pal, { w: 3 }); fx.motes(x, y, 8 + X.tier * 4, 14, pal.x); }); }
  if (X.tier > 1) fx.aurora(X.x, X.y - 10, 90 + X.tier * 26, PALS.aurora, 1.7);
  if (!X.ghost) addPack(X, C);
};
CAST.lockjaw = (X) => {
  const { P, S, fx, pal, C } = X, n = 4; sfx('dash', 1.1); if (P.strikePose) P.strikePose('act', 0.5 + S.hold);
  const near = X.ghost ? null : X.foes((e) => !e.object && bodyDist(e, P.x, P.y - 12) < S.len + 20 && abs(atan2(sin(atan2(e.y - P.y, e.x - P.x) - X.ang), cos(atan2(e.y - P.y, e.x - P.x) - X.ang))) < 1).sort((a, b) => bodyDist(a, P.x, P.y - 12) - bodyDist(b, P.x, P.y - 12))[0];
  X.moveAng = near ? atan2(near.y - P.y, near.x - P.x) : X.ang; let got = null;
  const D = near ? max(20, bodyDist(near, P.x, P.y - 12)) : S.len * 0.8, t = min(0.3, D / 430);
  X.ride(t, 430, () => { fx.sparks(P.x, P.y - 12, 2 + X.tier, 50, pal.x, { life: 0.5 }); }, () => {
    const a = X.moveAng, x = P.x + cos(a) * 18, y = P.y - 12 + sin(a) * 14, big = 15 + X.tier * 4;
    fx.jaws(x, y, a, big, pal, 0.34 + X.tier * 0.04); if (X.tier > 3) { C.later(0.1, () => fx.jaws(x, y, a + 0.5, big * 1.2, PALS.moon, 0.36)); }
    X.shake(4); C.stop(0.05); sfx('bigHit', 1); sfx('crash', 0.5); fx.blast(x, y + 12, 24 + X.tier * 5, pal, X.p, X.tier, { small: true, cold: false });
    got = near && !near.dead && bodyDist(near, x, y) < 40 ? near : null;
    if (!got) { X.arc(P.x, P.y - 12, a, 46, 0.9, S.dmg * 0.7); return; }
    const e = got, hang = !small(e), bites = n + (S.hold > 1.5 ? 1 : 0), gap = S.hold / bites; X.strike(e, S.dmg * 0.4, a, { hold: hang ? 0.3 : S.hold, kb: 0 }); X.landed(1); X.leap(e, S.dmg * 0.5);
    if (!hang && !X.ghost) { e.held = true; let T = S.hold; fx.add({ max: S.hold, draw() {}, tick: (dt, q) => { T -= dt; if (e.dead || P.dead || hypot(e.x - P.x, e.y - P.y) > 90) { q.t = q.max; e.held = false; return; } const g = { right: 0, down: PI / 2, left: PI, up: -PI / 2 }[P.dir], w = S.sig ? sin(T * 22) * 9 : sin(T * 26) * 3, nx = P.x + cos(g) * 22 - sin(g) * w, ny = P.y + sin(g) * 15 + cos(g) * w; if (!X.world.hitBox(nx, ny, 4, 3)) { e.x = nx; e.y = ny; } e.stunT = max(e.stunT, 0.15); P.strikePose('act', 0.1); } }); X.after(S.hold, () => { e.held = false; if (!e.dead) { e.kx += cos(a) * 160; e.ky += sin(a) * 120; } }); }
    for (let i = 1; i <= bites; i++) X.after(i * gap * 0.95, () => {
      if (e.dead || (hang && bodyDist(e, P.x, P.y - 12) > 95)) return;
      X.strike(e, (S.dmg * 0.6) / bites * (hang ? 1.35 : 1), a, { hold: 0, kb: 0 }); X.landed(1); fx.jaws(e.x, bodyY(e), a + (i % 2 ? 0.4 : -0.4), 11 + X.tier * 2, pal, 0.2); fx.sparks(e.x, bodyY(e), 8 + X.tier * 2, 80, pal.x, { g: 160 }); sfx('hit', 0.6);
      X.sig((m, w, k) => { const r = 42 * w; X.circle(e.x, e.y, r, S.dmg * 0.16 * m, { hold: 0.2, kb: 150, once: new Set([e]), noheal: true }); fx.slash(e.x, e.y - 12, i * 3 + k, 1.6, r, pal, 0.22); X.shake(2); sfx('swing', 0.7); }, 0.1);
    });
  }, { safe: t + 0.25 });
};
const throwArc = (X, e, x0, y0, tx, ty, t, look, end) => { // something flung through the air
  const { fx, pal } = X; let u = 0; if (e) { e.held = true; e.air = { t: 0, max: t, h: 40, land: null }; }
  fx.add({ max: t, draw: light((ctx, cx, cy, v) => {
    const at = (q) => [x0 + (tx - x0) * q - cx, y0 + (ty - y0) * q - 12 - sin(q * PI) * 40 - cy];
    for (let i = 0; i < 9 + X.tier * 5; i++) { const q = v - i * 0.03; if (q < 0) break; const [x, y] = at(q), w = max(1, (4 + X.tier) * (1 - i / (9 + X.tier * 5))); ctx.globalAlpha = 0.7 * (1 - i / (9 + X.tier * 5)); ctx.fillStyle = i < 3 ? '#ffffff' : pal.x[i % 3]; ctx.fillRect(round(x - w / 2), round(y - w / 2), round(w), round(w)); }
    const [x, y] = at(v); glow(ctx, x, y, 14 + X.tier * 5, pal.c, 0.8); if (look) look(ctx, round(x), round(y), v);
  }), tick: (dt) => { u = min(1, u + dt / t); if (e && !e.dead) { const nx = x0 + (tx - x0) * u, ny = y0 + (ty - y0) * u; if (!X.world.hitBox(nx, ny, 5, 3)) { e.x = nx; e.y = ny; } e.stunT = max(e.stunT, 0.2); } fx.sparks(x0 + (tx - x0) * u, y0 + (ty - y0) * u - 12 - sin(u * PI) * 40, 1 + X.tier, 40, pal.x); } });
  X.after(t, () => { if (e) e.held = false; end(); });
};
const iceLump = (ctx, x, y, u) => { const r = 9; for (let k = -r; k <= r; k++) { const w = Math.sqrt(r * r - k * k); ctx.fillStyle = k < -3 ? '#ffffff' : k > 4 ? '#6fa4d6' : '#bfe0fa'; ctx.globalAlpha = 1; ctx.fillRect(round(x - w), y + k, round(w * 2), 1); } ctx.fillStyle = '#4a7cb0'; for (let i = 0; i < 3; i++) ctx.fillRect(round(x + cos(u * 12 + i * 2) * 5), round(y + sin(u * 12 + i * 2) * 5), 3, 2); };
CAST.ragdoll = (X) => {
  const { P, S, fx, pal, C } = X; if (P.strikePose) P.strikePose('act', 0.6); sfx('swing', 1.1); sfx('spell', 0.4);
  const e = X.ghost ? null : X.foes((q) => small(q) && hypot(q.x - P.x, q.y - P.y) < S.len + 14).sort((a, b) => hypot(a.x - P.x, a.y - P.y) - hypot(b.x - P.x, b.y - P.y))[0];
  const spin = 0.42, a0 = e ? atan2(e.y - P.y, e.x - P.x) : X.ang; let t = 0;
  if (e) { fx.jaws(e.x, bodyY(e), a0, 14 + X.tier * 2, pal, 0.2); X.strike(e, S.dmg * 0.2, a0, { hold: 0.9, kb: 0 }); e.held = true; }
  const swept = new Set(e ? [e] : []);
  fx.add({ max: spin, draw: light((ctx, cx, cy, u) => { const n = 20 + X.tier * 6; for (let i = 0; i < n; i++) { const g = a0 + u * 13 - i * 0.09, r = 30; ctx.globalAlpha = 0.8 * (1 - i / n); ctx.fillStyle = i < 4 ? '#ffffff' : pal.x[i % 3]; const w = i < 6 ? 4 : 3; ctx.fillRect(round(P.x - cx + cos(g) * r), round(P.y - 12 - cy + sin(g) * r * 0.6), w, w); } if (!e) iceLump(ctx, round(P.x - cx + cos(a0 + u * 13) * 30), round(P.y - 12 - cy + sin(a0 + u * 13) * 18), u); }),
    tick: (dt) => { t += dt; const g = a0 + (t / spin) * 13; if (!X.ghost) P.dir = ['right', 'down', 'left', 'up'][((round(g / (PI / 2)) % 4) + 4) % 4]; if (e && !e.dead) { const nx = P.x + cos(g) * 30, ny = P.y + sin(g) * 18; if (!X.world.hitBox(nx, ny, 4, 3)) { e.x = nx; e.y = ny; } e.stunT = max(e.stunT, 0.2); } X.circle(P.x, P.y, 38, S.dmg * 0.2, { once: swept, kb: 120, hold: 0.2, noheal: true }); } });
  X.after(spin, () => {
    const others = X.ghost ? [] : X.foes((q) => q !== e && !q.object && hypot(q.x - P.x, q.y - P.y) < 230).sort((a, b) => hypot(a.x - X.tx, a.y - X.ty) - hypot(b.x - X.tx, b.y - X.ty)), to = others[0], g = to ? atan2(to.y - P.y, to.x - P.x) : X.ang, d = to ? min(230, hypot(to.x - P.x, to.y - P.y)) : 130, tx = P.x + cos(g) * d, ty = P.y + sin(g) * d;
    sfx('swing', 1.4); X.shake(2);
    const land = (x, y, m, k = 1) => { const r = S.r * k; X.circle(x, y, r, S.dmg * m, { kb: S.kb * 0.8 }); if (e && !e.dead && hypot(e.x - x, e.y - y) > r) X.strike(e, S.dmg * m, 0, { kb: 40 }); X.blast(x, y, r, { cold: false }); fx.cracks(x, y, r, 5 + X.tier * 3, pal); X.shake(5); C.stop(0.05); sfx('boom', 1); if (X.tier > 3) ring(8, (q) => fx.streak(x, y - 8, x + cos(q) * r * 1.1, y - 8 + sin(q) * r * 0.7, 6, PALS.star, 0.35)); };
    throwArc(X, e && !e.dead ? e : null, P.x, P.y, tx, ty, 0.3, e ? null : iceLump, () => { land(tx, ty, 0.8);
      const again = (x, y, left, m, w) => { if (!left) return; const nx = X.ghost ? null : X.foes((q) => q !== e && !q.object && hypot(q.x - x, q.y - y) < 170 && hypot(q.x - x, q.y - y) > 20).sort((a, b) => hypot(b.x - x, b.y - y) - hypot(a.x - x, a.y - y))[0], h = nx ? atan2(nx.y - y, nx.x - x) : g + 2.2, dd = nx ? hypot(nx.x - x, nx.y - y) : 80, x2 = x + cos(h) * dd, y2 = y + sin(h) * dd;
        spiritWolf(fx, PALS.moon, x - cos(h) * 60, y - sin(h) * 40, x, y, 0.18, 1.2); X.after(0.18, () => { fx.jaws(x, y - 12, h, 16, PALS.moon, 0.22); sfx('howl', 0.25); throwArc(X, e && !e.dead ? e : null, x, y, x2, y2, 0.28, e ? null : iceLump, () => { land(x2, y2, 0.6 * m, w); again(x2, y2, left - 1, m, w); }); }); };
      if (S.sig) again(tx, ty, S.sig.twice ? 2 : 1, S.sig.mul, S.sig.wide); });
  });
};
let moonCv = null;
const moonArt = () => { // cratered, with a darker sea or two
  if (moonCv) return moonCv; const n = 48, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), id = g.createImageData(n, n), pits = [[-7, -5, 6], [6, 3, 7], [-3, 10, 4], [10, -9, 4], [-13, 5, 3.5], [1, -14, 3], [14, 8, 3]], sea = [[-6, 2, 11], [9, -4, 9]];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x - n / 2 + 0.5, b = y - n / 2 + 0.5, d = hypot(a, b); if (d > n / 2 - 0.5) continue; let v = 1 - 0.32 * max(0, (a * 0.7 + b * 0.7) / (n / 2)); for (const [p, q, r] of sea) if (hypot(a - p, b - q) < r) v *= 0.8; for (const [p, q, r] of pits) { const k = hypot(a - p, b - q); if (k < r) v *= k > r - 1.4 ? 1.12 : 0.66; } v = min(1, round(v * 9) / 9); const i = (y * n + x) * 4; id.data[i] = 214 * v; id.data[i + 1] = 226 * v; id.data[i + 2] = 255 * v; id.data[i + 3] = 255; }
  g.putImageData(id, 0, 0); return (moonCv = c);
};
CAST.moonhowl = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.5; if (P.strikePose) P.strikePose('howl', 0.9); sfx('howl', 1.3); sfx('roar', 0.4);
  // the moon comes up behind it
  const im = moonArt(), R0 = 13 + X.tier * 6;
  fx.add({ max: 1.5 + X.tier * 0.15, draw: light((ctx, cx, cy, u) => { const a = min(1, u * 5, (1 - u) * 3), x = P.x - cx, y = P.y - 24 - cy - 24 * min(1, u * 3) - R0 * 0.6; glow(ctx, x, y, R0 * 1.9, pal.c, a * 0.5); ctx.globalAlpha = a * 0.85; ctx.imageSmoothingEnabled = false; ctx.drawImage(im, round(x - R0), round(y - R0), R0 * 2, R0 * 2); }) });
  const go = (x, y, r, m, h) => { X.circle(x, y, r, m, { hold: h, kb: 40 }); for (let k = 0; k < 3 + X.tier; k++) C.later(k * 0.08, () => fx.wave(x, y, r * (1 + k * 0.03), pal, { w: 4, max: 0.6 })); };
  X.after(0.18, () => {
    go(P.x, P.y, S.r, S.dmg, S.hold); X.blast(P.x, P.y, S.r * 0.6); C.flash(0.04 + X.p * 0.05, '170,190,255'); X.shake(5); fx.motes(P.x, P.y, 14 + X.tier * 10, S.r, pal.x, { up: 40 });
    if (!X.ghost) { P.howlT = S.dur; P.howlM = 1 + X.p * 0.6; for (const w of wolves(C)) { w.hp = min(w.maxHp, w.hp + w.maxHp * 0.3); fx.pillar(w.x, w.y, 9, 90, pal, 0.5); } }
    X.sig((m, w) => { const l = X.ghost ? [] : wolves(C), at = l.length ? l : [{ x: P.x + 60, y: P.y - 20 }]; at.forEach((s, i) => X.after(0.45 + i * 0.2, () => { if (!l.length) spiritWolf(fx, pal, s.x + 30, s.y, s.x, s.y, 0.6, 1.2); go(s.x, s.y, S.r * 0.75 * w, (S.dmg * 0.6 * m) / Math.sqrt(at.length), 0.4); sfx('howl', 0.5); })); }, 0.5);
  });
};
CAST.rush = (X) => {
  const { P, S, fx, pal, C } = X, a = X.moveAng; let x0 = X.x, y0 = X.y; sfx('dash', 1.5); sfx('spell', 0.4);
  const marks = (xa, ya, xb, yb) => { // three long claw marks hang in the air along the way, and burst
    const L = hypot(xb - xa, yb - ya) || 1, c = (xb - xa) / L, s = (yb - ya) / L, max0 = 0.5 + X.tier * 0.1;
    fx.add({ max: max0, draw: light((ctx, cx, cy, u) => { for (const o of [-9, 0, 9]) for (let i = 0; i < L; i += 3) { const f = i / L, w = max(1, round(sin(f * PI) * (3 + X.tier * 0.6) * (1 - u * 0.6))), wob = sin(f * 7 + o) * 3; const px = round(xa - cx + c * i - s * (o + wob)), py = round(ya - 12 - cy + s * i + c * (o + wob) * 0.8); ctx.globalAlpha = (1 - u) * 0.45; ctx.fillStyle = pal.c; ctx.fillRect(px - w, py - w, w * 2 + 1, w * 2 + 1); ctx.globalAlpha = 1 - u; ctx.fillStyle = '#ffffff'; ctx.fillRect(px, py, max(1, w >> 1), max(1, w >> 1)); } }) });
    if (X.tier > 2) X.after(0.28, () => { for (let i = 0; i <= 4; i++) fx.blast(xa + ((xb - xa) * i) / 4, ya + ((yb - ya) * i) / 4, 24, pal, 0.4, 1, { small: true, cold: false }); X.line(xa, ya - 12, atan2(yb - ya, xb - xa), L, 24, S.dmg * 0.25, { hold: 0, kb: 60, noheal: true }); X.shake(3); sfx('shatter', 0.5); });
  };
  const go = (ang, m, end) => { const once = new Set(); let d = 0; X.moveAng = ang; x0 = P.x; y0 = P.y; if (P.strikePose) P.strikePose('act', 0.35);
    X.ride(0.24 * S.move, 500, (dt) => { if ((d += dt) > 0.05) { d = 0; fx.claws(P.x, P.y - 12, ang, 26 + X.tier * 3, pal, 0.2); } const n = X.circle(P.x, P.y, 25 + X.tier * 2, S.dmg * m, { once, ang }); if (n) { X.shake(2.5); C.stop(0.03); sfx('hit', 0.8); if (S.chain && !once.leapt) { once.leapt = true; X.leap([...once].pop(), S.dmg * m); } } fx.sparks(P.x, P.y - 8, 2 + X.tier, 60, pal.x, { ang: ang + PI, arc: 1.3 }); fx.scorch(P.x, P.y, 7, pal, 0.7); }, () => { if (!X.ghost) marks(x0, y0, P.x, P.y); else marks(x0, y0, x0 + cos(ang) * 120 * S.move, y0 + sin(ang) * 120 * S.move); fx.wave(P.x, P.y, 26, pal, { w: 3 }); if (end) end(); }); };
  go(a, 1, () => { if (!S.sig) return; const s = S.sig; X.S = { ...S, w: S.w }; X.after(0.08, () => { sfx('dash', 1.2); go(a + PI, 0.75 * s.mul * (s.wide > 1 ? 1.15 : 1), s.twice ? () => X.after(0.08, () => { sfx('dash', 1.2); go(a, 0.75 * s.mul); }) : null); }); });
};
CAST.upheaval = (X) => {
  const { P, S, fx, pal, C } = X; P.sqx = 0.8; P.sqy = 1.2; if (P.strikePose) P.strikePose('act', 0.4); sfx('charge', 0.4); X.cold = false;
  X.after(0.13, () => {
    const x = P.x, y = P.y, l = X.foes((e) => bodyDist(e, x, y - 6) <= S.r && !e.object); P.sqx = 1.3; P.sqy = 0.75;
    X.circle(x, y, S.r, S.dmg, { kb: S.kb * 0.7 }); for (const e of l) if (small(e) && !e.dead) e.air = { t: 0, max: 0.6, h: 34 + X.tier * 4, land: (q) => { if (!X.ghost) X.strike(q, S.dmg * 0.25, 0, { hold: 0.3, kb: 0 }); fx.wave(q.x, q.y, 18, pal, { w: 3 }); } };
    // the ground stands up in rings and falls away again
    for (let q = 1; q <= 2 + (X.tier > 2); q++) { const r = (S.r * q) / (2.3 + (X.tier > 2)); fx.spikes(Array.from({ length: 5 + q * 3 }, (_, i) => { const g = (i / (5 + q * 3)) * TAU + q; return [x + cos(g) * r, y + sin(g) * r * 0.6, 12 + X.tier * 3 + R() * 9, q * 0.07]; }), pal, 0.7); }
    const lumps = Array.from({ length: 26 + X.tier * 8 }, (_, i) => [(i / (26 + X.tier * 8)) * TAU + R() * 0.1, 0.9 + R() * 0.2, 3 + R() * (3 + X.tier * 0.7), R()]);
    fx.add({ max: 0.6, draw: light((ctx, cx, cy, u) => { const e = 1 - (1 - u) ** 2, f = min(1, (1 - u) * 2.4); for (const [g, d, w, h] of lumps) { const px = x - cx + cos(g) * S.r * e * d, py = y - cy + sin(g) * S.r * 0.6 * e * d - sin(u * PI) * (12 + X.tier * 4) * (0.6 + h * 0.6); for (let k = -w; k <= w; k++) { const ww = Math.sqrt(w * w - k * k); ctx.globalAlpha = f * 0.75; ctx.fillStyle = k < -w * 0.2 ? '#f4faff' : k > w * 0.4 ? '#6f9ccb' : '#bcd9f2'; ctx.fillRect(round(px - ww), round(py + k), round(ww * 2), 1); } } }) }); // a wave of snow, rolling out
    X.blast(x, y, S.r * 0.9); fx.cracks(x, y, S.r * 1.1, 7 + X.tier * 3, pal); ring(10 + X.tier * 5, (g) => fx.sparks(x + cos(g) * S.r * 0.4, y + sin(g) * S.r * 0.25, 3, 130, ['#ffffff', '#dfeefb', pal.c], { ang: g, arc: 0.6, up: 90, g: 260, flake: 0.3 })); X.shake(7); C.stop(0.05); sfx('boom', 1.2); sfx('shatter', 0.5);
    X.sig((m, w, k) => X.after(0.24, () => { // caught in the air
      const pk = X.ghost ? [] : wolves(C), t = l.filter((e) => !e.dead).slice(0, 7); if (t.length || k === 0) sfx('howl', 0.3);
      t.forEach((e, i) => X.after(i * 0.05, () => { const s = pk[i % max(1, pk.length)], from = s ? [s.x, s.y] : [e.x + (i % 2 ? 60 : -60), e.y + 20]; if (s && i < pk.length && !k) pounceOn(s, e, 0.2); spiritWolf(fx, PALS.moon, from[0], from[1], e.x, e.y - 18, 0.16, 1); X.after(0.15, () => { if (e.dead) return; X.strike(e, S.dmg * 0.4 * m, 0, { hold: 0.2, kb: 60 }); fx.jaws(e.x, bodyY(e) - 14, i, 14 * w, PALS.moon, 0.24); X.shake(1.5); }); }));
    }), 0.22);
  });
};

/* ---- the Lost Boy ---- */
const STARS = [[0, -9], [6, -4], [9, 4], [2, 7], [-6, 6], [-9, -1], [-4, -6]];
const lamplight = (X, at, t, m, w) => { // a pool of light, full of small stars
  const { S, fx, pal, C } = X, r = S.r * w, sleepy = new Map(), st = Array.from({ length: 12 + X.tier * 7 }, () => [R() * TAU, 0.25 + Math.sqrt(R()) * 0.75, R() * 6, 0.3 + R() * 0.7]);
  fx.add({ max: t, g: true, draw: light((ctx, cx, cy, u) => { const [x, y] = at(), f = min(1, u * 8, (1 - u) * 6); ctx.fillStyle = pal.c; for (const [k, al] of [[1, 0.08], [0.72, 0.09], [0.42, 0.12]]) { ctx.globalAlpha = f * al; const q = r * k; for (let j = -q; j <= q; j += 2) { const ww = Math.sqrt(max(0, q * q - j * j)); ctx.fillRect(round(x - cx - ww), round(y - cy + j * 0.6), round(ww * 2), 2); } } ctx.globalAlpha = f * 0.6; for (let i = 0; i < 44; i++) { const g = (i / 44) * TAU; ctx.fillRect(round(x - cx + cos(g) * r), round(y - cy + sin(g) * r * 0.6), 2, 1); } }) });
  fx.add({ max: t, draw: light((ctx, cx, cy, u, e) => {
    const [x, y] = at(), f = min(1, u * 8, (1 - u) * 6), pos = st.map(([a, d, h, v]) => [x - cx + cos(a + e.t * 0.25 * v) * r * d, y - cy - 14 - 10 * v * 2 + sin(a + e.t * 0.25 * v) * r * d * 0.55 + sin(e.t * 2 + h) * 3, h]);
    glow(ctx, x - cx, y - cy - 14, r * 0.55, pal.c, f * 0.28);
    if (X.tier > 2) { ctx.fillStyle = pal.x[2]; for (let i = 0; i + 1 < pos.length; i++) { if (i % 6 === 5) continue; const [ax, ay] = pos[i], [bx, by] = pos[i + 1], L = hypot(bx - ax, by - ay); if (L > r * 0.95) continue; ctx.globalAlpha = f * (X.tier > 3 ? 0.55 : 0.3); for (let k = 0; k < L; k += 3) ctx.fillRect(round(ax + ((bx - ax) * k) / L), round(ay + ((by - ay) * k) / L), 1, 1); } }
    pos.forEach(([px, py, h], i) => { const tw = 0.5 + 0.5 * sin(e.t * 4 + h * 3); ctx.globalAlpha = f * (0.4 + 0.6 * tw); ctx.fillStyle = i % 3 ? '#fff6dc' : pal.x[i % 3 ? 1 : 2]; const s = tw > 0.7 ? 2 : 1; ctx.fillRect(round(px) - s, round(py), s * 2 + 1, 1); ctx.fillRect(round(px), round(py) - s, 1, s * 2 + 1); });
  }) });
  for (let i = 0, n = round(t / 0.4); i < n; i++) X.after(0.1 + i * 0.4, () => { const [x, y] = at(); fx.light(x, y - 10, r * 1.6, 0.6, false, pal.c);
    for (const e of X.foes((q) => bodyDist(q, x, y - 6) <= r)) { X.strike(e, S.dmg * m, atan2(e.y - y, e.x - x), { hold: 0, kb: 0, slow: 1.2 }); if (e.object || e.dead) continue; const z = (sleepy.get(e) || 0) + 1; sleepy.set(e, z); if (z === 4) { sleepy.set(e, -4); e.stunT = max(e.stunT, (0.7 + S.hold) * (e.boss ? 0.25 : 1)); if (S.spread) for (const o of C.enemies) if (o !== e && !o.dead && hypot(o.x - e.x, o.y - e.y) < 40) o.stunT = max(o.stunT, 0.6); fx.motes(e.x, e.y - 16, 8, 8, ['#ffffff', pal.x[2]], { up: 16, flake: 0 }); } X.landed(1); } });
};
CAST.nightlight = (X) => {
  const { P, S, fx, pal } = X; P.castT = 0.35; if (P.strikePose) P.strikePose('cast', S.dur > 1 ? 0.8 : 0.5); sfx('spell', 0.6); sfx('bell', 0.3);
  const x0 = X.x, y0 = X.y; fx.blast(P.x, P.y - 8, 26 + X.tier * 5, pal, X.p, min(2, X.tier), { small: true, cold: false }); lamplight(X, () => [P.x, P.y], S.dur, 1, 1);
  if (S.sig) { const s = S.sig, stay = (x, y) => { lamplight(X, () => [x, y], S.dur * 1.1, s.mul, 0.9 * s.wide); fx.add({ max: S.dur * 1.1, draw: light((ctx, cx, cy, u, e) => { const a = min(1, u * 9, (1 - u) * 7), X0 = round(x - cx), Y = round(y - cy - 9 + sin(e.t * 2) * 1.5); glow(ctx, X0, Y, 16, pal.c, a); ctx.globalAlpha = a; ctx.fillStyle = '#4a4438'; ctx.fillRect(X0 - 3, Y - 5, 7, 1); ctx.fillRect(X0 - 3, Y + 4, 7, 1); ctx.fillStyle = pal.c; ctx.fillRect(X0 - 2, Y - 4, 5, 8); ctx.fillStyle = '#ffffff'; ctx.fillRect(X0 - 1, Y - 2, 3, 4); }) }); }; stay(x0, y0); if (s.twice) X.after(S.dur * 0.5, () => { stay(P.x, P.y); sfx('bell', 0.2); }); }
};
// a figure with wings of light. n pairs of wings
const angelFigure = (ctx, x, y, s, n, flap, a, pal) => {
  const top = y - 13 * s;
  for (let k = n - 1; k >= 0; k--) { // an arch of light, with feathers hanging from it
    const L = (21 - k * 5) * s, up = (12 - k * 7 + flap * 4) * s, hang = (13 - k * 2) * s, y0 = top + 1 + k * 5 * s;
    for (let i = 1; i < L; i++) { const u = i / L, arch = y0 - sin(min(1, u * 1.25) * PI * 0.62) * up, len = hang * (1 - u * 0.55) * (0.55 + 0.45 * min(1, u * 3)) * ((i >> 1) % 2 ? 1 : 0.8);
      for (const q of [-1, 1]) for (let h = 0; h < len; h++) { const v = h / len; ctx.globalAlpha = a * (v < 0.14 ? 0.95 : 0.62 * (1 - v * 0.75)); ctx.fillStyle = v < 0.14 || (i >> 1) % 2 ? '#ffffff' : pal.c; ctx.fillRect(round(x + q * (i + h * 0.28)), round(arch + h), 1, 1); } }
  }
  ctx.fillStyle = '#ffffff'; const H = round(15 * s); for (let i = 0; i < H; i++) { const w = max(1, round(1 + (i / H) * 3.2 * s)); ctx.globalAlpha = a * (1 - (i / H) * 0.55); ctx.fillRect(round(x) - w, round(top) + i, w * 2, 1); }
  const h = max(2, round(2.2 * s)); ctx.globalAlpha = a; ctx.fillRect(round(x) - h, round(top) - h * 2, h * 2, h * 2); ctx.fillStyle = '#ffd98a'; for (let i = 0; i < 16; i++) { const g = (i / 16) * TAU; ctx.fillRect(round(x + cos(g) * h * 1.9), round(top - h * 2.9 + sin(g) * h * 0.7), 1, 1); }
};
CAST.angel = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.45; P.sqx = 1.4; P.sqy = 0.55; P.invuln = max(P.invuln || 0, X.ghost ? 0 : 0.35); sfx('land', 0.8); sfx('spell', 0.7); const x = X.x, y = X.y;
  fx.add({ max: 2.4, g: true, draw: light((ctx, cx, cy, u) => { const a = min(1, u * 10, (1 - u) * 3); ctx.fillStyle = '#9db8dc'; ctx.globalAlpha = a * 0.7; for (const q of [-1, 1]) for (let f = 0; f < 9; f++) { const g = -0.5 + f * 0.13; for (let i = 3; i < 17; i += 1) ctx.fillRect(round(x - cx + q * cos(g) * i), round(y - cy + sin(g) * i * 0.7), 1, 1); } ctx.fillRect(round(x - cx) - 3, round(y - cy) - 5, 6, 12); }) });
  X.after(0.2, () => {
    X.healed = true; X.circle(x, y, S.r, S.dmg, {}); X.heal(S.heal); X.aid(120, { heal: S.heal * 0.6 }); X.blast(x, y, S.r); X.shake(3); C.stop(0.03); sfx('bell', 0.7);
    const n = X.tier > 3 ? 3 : X.tier > 1 ? 2 : 1, z = 1 + X.tier * 0.28, m0 = 1.0 + X.tier * 0.12;
    fx.add({ max: m0, draw: light((ctx, cx, cy, u, e) => { const a = min(1, u * 6, (1 - u) * 3); glow(ctx, x - cx, y - cy - 20 - u * 26, 24 * z, pal.c, a * 0.6); angelFigure(ctx, x - cx, y - cy - 4 - u * 30, z, n, sin(e.t * 9), a, pal); }), tick: () => { if (R() < 0.7) fx.motes(x + (R() - 0.5) * 40, y - 24, 1, 12, ['#ffffff', '#ffffff', pal.c], { up: -14, life: 1.4 }); } });
    ring(10 + X.tier * 5, (g) => fx.sparks(x + cos(g) * 10, y - 10, 2, 150, pal.x, { ang: g, arc: 0.4, flake: 0.8, g: 20 }));
    if (S.sig && !X.ghost) { P.angelX = X; P.angelN = S.sig.twice ? 2 : 1; P.angelT = 12; }
    if (S.sig) fx.add({ max: 12, draw: light((ctx, cx, cy, u, e) => { if (!X.ghost && !(P.angelN > 0 && P.angelT > 0 && P.angelX === X)) { e.t = e.max; return; } const a = min(1, e.t, (1 - u) * 6) * 0.6; angelFigure(ctx, P.x - cx, P.y - cy - 30 + sin(e.t * 2) * 2, 0.62, 1, sin(e.t * 5), a, pal); }) });
  });
};
const FOLD = ['#ff8a8e', '#ffd36b', '#8fe08a', '#7fc8ff', '#c9a0ff', '#ffb0d0', '#ffffff'];
const birdLook = (c) => (ctx, x, y, p) => { const f = sin(p.age * 24 + (p.spin || 0)) > 0, s = p.vx < 0 ? -1 : 1; ctx.fillStyle = c; ctx.fillRect(x - 3, y - 1, 7, 2); ctx.fillRect(x + s * 3, y - 2, 2, 2); ctx.fillStyle = '#ffffff'; if (f) { ctx.fillRect(x - 2, y - 5, 2, 4); ctx.fillRect(x + 1, y - 4, 1, 3); } else { ctx.fillRect(x - 2, y + 1, 2, 3); ctx.fillRect(x + 1, y + 1, 1, 2); } ctx.fillStyle = c; ctx.fillRect(x - s * 5, y - 1, 2, 1); };
CAST.birds = (X) => {
  const { P, S, fx, pal, C } = X, n = S.n, wait = 0.42; P.castT = 0.35; if (P.strikePose) P.strikePose('cast', 0.7); sfx('spell', 0.5); sfx('swing', 0.5); const flown = new Set(), aimed = [];
  const at = (i, t) => { const g = (i / n) * TAU + t * 5.5, r = 24 + (i % 3) * 6; return [P.x + cos(g) * r, P.y - 20 + sin(g) * r * 0.55 - (i % 2) * 5, g]; };
  fx.add({ max: wait + n * 0.09 + 0.1, draw: light((ctx, cx, cy, u, e) => { const a = min(1, e.t * 5); for (let i = 0; i < n; i++) if (!flown.has(i)) { const [x, y, g] = at(i, e.t); glow(ctx, x - cx, y - cy, 7, FOLD[i % 7], a * 0.5); ctx.globalAlpha = a; birdLook(FOLD[X.tier > 1 ? i % 7 : 6 - (i % 2) * 3])(ctx, round(x - cx), round(y - cy), { age: e.t + i, vx: -sin(g) }); } }) });
  // the finished flock fills the sky
  if (X.tier > 3) fx.add({ max: 1.9, draw: light((ctx, cx, cy, u, e) => { for (let i = 0; i < 34; i++) { const k = (i * 0.618) % 1, x = X.x - cx - 150 + ((k * 300 + e.t * (120 + (i % 5) * 18)) % 330), y = X.y - cy - 60 - ((i * 37) % 80) + sin(e.t * 3 + i) * 6; ctx.globalAlpha = min(1, u * 5, (1 - u) * 3) * 0.75; birdLook(FOLD[i % 7])(ctx, round(x), round(y), { age: e.t + i * 0.3, vx: 1 }); } }) });
  for (let i = 0; i < n; i++) X.after(wait + i * 0.09, () => {
    flown.add(i); const [x, y] = at(i, wait + i * 0.09); let t = null;
    if (!X.ghost) { const l = X.foes((e) => !e.object && hypot(e.x - P.x, e.y - P.y) < S.len + 40); l.sort((a, b) => aimed.filter((q) => q === a).length - aimed.filter((q) => q === b).length || hypot(a.x - P.x, a.y - P.y) - hypot(b.x - P.x, b.y - P.y)); t = l[0]; if (t) aimed.push(t); }
    const g = t ? atan2(bodyY(t) - y, t.x - x) : X.ang + (i - n / 2) * 0.14, c = FOLD[X.tier > 1 ? i % 7 : 6]; sfx('swing', 0.3);
    X.shoot({ x, y, ang: g, speed: 310, m: S.dmg, life: S.len / 260, seek: S.homing ? 9 : 5, size: 6, rad: 7, glowR: 9 + X.tier * 2, trail: 0.7, pal: { ...pal, c: c === '#ffffff' ? pal.c : c }, look: birdLook(c), kb: 40, hit: (e, p) => { fx.wave(p.x, p.y + 10, 14 + X.tier * 2, pal, { w: 2, max: 0.25 }); if (S.chain && !p.leapt && (X.leaps = (X.leaps || 0) + 1) < 5) { p.leapt = true; X.leap(e, p.dmgM); }
      X.sig((m, w, k) => { const bx = p.x, by = p.y; fx.add({ max: 0.4, draw: light((ctx, cx, cy, u) => { const xx = bx + (P.x - bx) * u, yy = by + (P.y - 16 - by) * u - sin(u * PI) * 20; glow(ctx, xx - cx, yy - cy, 8, '#7dff9a', 0.6); birdLook(c)(ctx, round(xx - cx), round(yy - cy), { age: u, vx: P.x - bx }); }) }); if (!X.ghost) X.after(0.4, () => { P.hp = min(P.maxHp, P.hp + P.maxHp * 0.008 * m * (w > 1 ? 1.3 : 1) * (1 + P.pas('healed'))); fx.motes(P.x, P.y - 8, 2, 10, ['#7dff9a', '#ffffff'], { flake: 0 }); }); }, 0.12); } });
  });
};
CAST.toys = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.4; if (P.strikePose) P.strikePose('cast', 0.6); sfx('spell', 0.6); sfx('bell', 0.6); C.later(0.2, () => sfx('bell', 0.4));
  fx.sigil(X.x, X.y, 34 + X.tier * 5, X.ab, X.mask, 1.3); const n = 3 + (S.twin ? 1 : 0) + (S.sig ? 1 : 0); for (let i = 0; i < n; i++) { const a = -PI / 2 + (i / n) * TAU, x = X.x + cos(a) * 30, y = X.y + sin(a) * 20; X.after(0.3 + i * 0.16, () => { fx.pillar(x, y, 9 + X.tier * 2, 90, { ...pal, c: pal.x[i % 4] }, 0.6); fx.motes(x, y, 8 + X.tier * 4, 14, pal.x); }); }
  if (!X.ghost) addToys(X, C);
};
CAST.hushfall = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.5; if (P.strikePose) P.strikePose('cast', 0.7); X.cold = true; sfx('freeze', 0.5); const x = X.x, y = X.y, r = S.r, T = S.hold + 0.5;
  fx.hush(x, y, r * 3.4, 0.75, pal.deep, T); fx.wave(x, y, r, pal, { w: 5, max: 0.9 });
  const fl = Array.from({ length: 40 + X.tier * 26 }, () => { const a = R() * TAU, d = Math.sqrt(R()) * r * 1.05; return [cos(a) * d, sin(a) * d * 0.6, 4 + R() * 60, R() * 6, R() < 0.25 + X.p * 0.4]; });
  // every flake stops where it is
  fx.add({ max: T, draw: light((ctx, cx, cy, u, e) => { const f = min(1, u * 5, (1 - u) * 5), fall = max(0, 0.35 - e.t) * 90 + max(0, e.t - T + 0.3) * 160; for (const [a, b, h, p, big] of fl) { const px = round(x - cx + a), py = round(y - cy + b - h + 30 - 30 - fall * (e.t < 1 ? 1 : -1)), tw = X.tier > 2 ? 0.55 + 0.45 * sin(e.t * 5 + p) : 0.8; ctx.globalAlpha = f * tw; ctx.fillStyle = big ? '#ffffff' : pal.hi; ctx.fillRect(px, py, 1, 1); if (big) { ctx.fillRect(px - 2, py, 5, 1); ctx.fillRect(px, py - 2, 1, 5); ctx.globalAlpha = f * tw * 0.6; ctx.fillRect(px - 1, py - 1, 1, 1); ctx.fillRect(px + 1, py + 1, 1, 1); ctx.fillRect(px + 1, py - 1, 1, 1); ctx.fillRect(px - 1, py + 1, 1, 1); if (X.tier > 3) glow(ctx, px, py, 7, pal.c, f * tw * 0.5); } } }) });
  fx.add({ max: T, g: true, draw: light((ctx, cx, cy, u) => { ctx.fillStyle = pal.c; const f = min(1, u * 6, (1 - u) * 6); ctx.globalAlpha = f * 0.8; for (let i = 0; i < 60; i++) { const g = (i / 60) * TAU; ctx.fillRect(round(x - cx + cos(g) * r), round(y - cy + sin(g) * r * 0.6), 2, 1); } }) });
  X.after(0.15, () => {
    const l = X.foes((e) => bodyDist(e, x, y - 6) <= r), was = new Map(l.map((e) => [e, e.hp])); X.circle(x, y, r, S.dmg * 0.5, { kb: 0, hold: S.hold });
    for (let i = 0; i < 6; i++) X.after(i * (S.hold / 6), () => { if (X.ghost) return; for (const q of C.proj) if (q.team === 'enemy' && hypot(q.x - x, (q.y + 12 - y) / 0.8) < r) { q.life = 0; fx.sparks(q.x, q.y, 5, 14, pal.x, { g: 14, flake: 1, life: 1 }); } });
    X.after(S.hold, () => { // and the sound comes back
      X.circle(x, y, r, S.dmg * 0.5, { kb: 120, hold: 0 }); X.blast(x, y, r * 0.8); C.flash(0.04 + X.p * 0.05, '220,232,255'); X.shake(4); sfx('shatter', 0.6); sfx('bell', 0.8); sfx('spell', 0.5);
      X.sig((m, w, k) => X.after(k * 0.05 + 0.12, () => { for (const [e, hp] of was) { if (e.dead) continue; const d = min((hp - e.hp) * 0.35 * m, X.base * S.dmg * 3); if (d > 1) { C.damage(e, d, 0, 0, { plain: true, frost: true }); fx.wave(e.x, e.y, 22 * w, pal, { w: 3 }); fx.spikes([[e.x - 6, e.y, 14], [e.x, e.y + 2, 24], [e.x + 6, e.y, 15]], pal, 0.5); } } }));
    });
  });
};
CAST.catchball = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.2; if (P.strikePose) P.strikePose('cast', 0.25); sfx('swing', 0.8);
  const near = X.ghost ? null : C.nearest(X.x, X.y - 12, S.len + 30); let side = R() < 0.5 ? 1 : -1;
  const go = (ang, m, left) => { const t = max(0.5, S.len / 270), x0 = P.x, y0 = P.y - 14, out = new Set(), back = new Set(), L = S.len, q = side; side = -side; let u = 0, x = x0, y = y0, turned = false; const tr = [];
    fx.add({ max: t + 0.02, draw: light((ctx, cx, cy, v, e) => { const w = X.tier > 3 ? 3 : 2; tr.forEach(([a, b], i) => { const f = i / tr.length; ctx.globalAlpha = f * 0.8; ctx.fillStyle = f > 0.7 ? '#ffffff' : pal.c; const s = max(1, round(w * f + (X.tier > 2 ? 1 : 0))); ctx.fillRect(round(a - cx - s / 2), round(b - cy - s / 2), s, s); }); glow(ctx, x - cx, y - cy, 12 + X.tier * 4, pal.c, 0.9); ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; const s = 3 + (X.tier > 1); for (let k = -s; k <= s; k++) { const ww = Math.sqrt(s * s - k * k); ctx.fillRect(round(x - cx - ww), round(y - cy + k), round(ww * 2) + 1, 1); } ctx.fillStyle = '#d8433b'; ctx.fillRect(round(x - cx - 2), round(y - cy - 1 + sin(e.t * 30) * 2), 1, 2); ctx.fillRect(round(x - cx + 2), round(y - cy - 1 - sin(e.t * 30) * 2), 1, 2); }),
      tick: (dt) => { u = min(1, u + dt / t); const f = u < 0.5 ? 1 - (1 - u * 2) ** 2 : 1 - (u * 2 - 1) ** 2, bend = sin(u * TAU) * 22 * q, hx = u < 0.5 ? x0 : P.x, hy = u < 0.5 ? y0 : P.y - 14, ex = x0 + cos(ang) * L, ey = y0 + sin(ang) * L; x = hx + (ex - hx) * f - sin(ang) * bend; y = hy + (ey - hy) * f + cos(ang) * bend; tr.push([x, y]); if (tr.length > 22 + X.tier * 8) tr.shift(); if (R() < 0.5 + X.p) fx.sparks(x, y, 1, 26, pal.x, { life: 0.7, g: 30, flake: 0.3 });
        const set = u < 0.5 ? out : back, l = X.foes((e) => !set.has(e) && bodyDist(e, x, y) < 13 + X.tier); for (const e of l) { set.add(e); X.strike(e, S.dmg * m, ang + (u < 0.5 ? 0 : PI), { kb: u < 0.5 ? S.kb : S.kb * 0.4 }); X.landed(1); fx.wave(e.x, e.y, 18 + X.tier * 3, pal, { w: 3, max: 0.3 }); fx.sparks(x, y, 8, 90, pal.x); X.shake(1.5); C.stop(0.02); if (u < 0.5 && S.chain && set.size === 1) X.leap(e, S.dmg * m * 0.8); }
        if (!turned && u >= 0.5) { turned = true; if (X.tier > 1) fx.wave(x, y + 10, 20 + X.tier * 5, pal, { w: 3 }); } } });
    X.after(t, () => { fx.sparks(P.x, P.y - 14, 8, 50, pal.x); sfx('land', 0.6); if (P.dead) return; if (left > 0) { const nx = X.ghost ? null : C.nearest(P.x, P.y - 12, S.len + 30), a = nx ? atan2(nx.y - 10 - (P.y - 14), nx.x - P.x) : ang; X.after(0.05, () => { if (P.strikePose) P.strikePose('cast', 0.2); sfx('swing', 0.9); go(a, m * (S.sig ? 1 + 0.25 * min(1.5, S.sig.mul) : 1) * (first ? (first = false, S.sig.mul) : 1), left - 1); }); } });
  };
  let first = true; go(near ? atan2(near.y - 10 - (X.y - 14), near.x - X.x) : X.ang, 1, S.sig ? (S.sig.twice ? 3 : 1) : 0);
};

/* ---- the Huntsman ---- */
const fall = (X, x, y, burn) => { // an arrow out of the sky, that stands in the snow for a moment
  const { fx } = X, c = burn ? PALS.ember : X.pal, lean = (R() - 0.5) * 0.2 + 0.28; let hit = false;
  fx.add({ max: 1.1, draw: light((ctx, cx, cy, u, e) => { const v = min(1, e.t / 0.22), h = (1 - v) * 170, a = e.t > 0.22 ? max(0, 1 - (e.t - 0.22) / 0.85) : 1; for (let i = 0; i < 13; i++) { ctx.globalAlpha = a; ctx.fillStyle = i < 2 ? '#ffffff' : i > 10 ? (burn ? '#ff9a3c' : '#f5f1ea') : '#c99a64'; ctx.fillRect(round(x - cx - (h + i) * lean), round(y - cy - h - i), 1 + (i > 10), 1); } if (v < 1) for (let i = 0; i < 9 + X.tier * 5; i++) { ctx.globalAlpha = 0.65 * (1 - i / (9 + X.tier * 5)); ctx.fillStyle = i % 2 ? c.c : '#ffffff'; ctx.fillRect(round(x - cx - (h + 13 + i * 5) * lean), round(y - cy - h - 13 - i * 5), 1 + (X.tier > 2), 5); } else if (burn) glow(ctx, x - cx, y - cy - 4, 9, c.c, a * 0.8); }), tick: (dt, e) => { if (!hit && e.t > 0.22) { hit = true; fx.sparks(x, y, 4 + X.tier, 60, c.x, { up: 40, life: 0.4 }); } } });
};
CAST.storm = (X) => {
  const { P, S, fx, pal, C } = X, [x, y] = X.near(230), n = round(S.dur * (12 + X.tier * 3)), burn = S.sig; P.castT = 0.4; if (P.strikePose) P.strikePose('cast', 0.5); sfx('swing', 1); sfx('spell', 0.4);
  for (let i = 0; i < 4; i++) fx.streak(P.x, P.y - 20, P.x + (x - P.x) * 0.25 + i * 7 - 10, P.y - 170, 5, pal, 0.3 + i * 0.05); fx.sigil(x, y, S.r, X.ab, X.mask, S.dur + 0.3, { spin: 0.8 });
  let fires = burn ? (burn.twice ? 8 : 5) : 0;
  for (let i = 0; i < n; i++) { const t = 0.25 + (i / n) * S.dur, a = R() * TAU, d = Math.sqrt(R()) * S.r, gx = x + cos(a) * d, gy = y + sin(a) * d * 0.62, late = burn && i > n * 0.45 && fires > 0 && (i % 2 === 0) && fires--; C.later(t, () => fall(X, gx, gy, !!late)); X.after(t + 0.22, () => { X.circle(gx, gy, 17, S.dmg, { kb: 15 }); if (i % 3 === 0) sfx('hit', 0.25); if (late) field(X, gx, gy, 20 * burn.wide, 2.4, 0.2 * burn.mul, { pal: PALS.ember }); }); }
  if (X.tier > 3) X.after(S.dur + 0.3, () => { ring(10, (g) => fall(X, x + cos(g) * S.r * 0.8, y + sin(g) * S.r * 0.5, false)); X.after(0.24, () => { X.circle(x, y, S.r, S.dmg * 2.5, { kb: 120 }); X.blast(x, y, S.r, { cold: false }); X.shake(4); sfx('boom', 0.8); }); });
};
const blade = (c, z = 1) => (ctx, x, y, p) => { const g = p.age * 24 + (p.spin || 0), a = cos(g), b = sin(g); for (let i = -5 * z; i <= 5 * z; i++) { ctx.fillStyle = i < -1 ? '#6a4022' : i > 3 * z ? '#ffffff' : c; ctx.fillRect(round(x + a * i), round(y + b * i), 2, 2); } };
CAST.knives = (X) => {
  const { P, S, fx, pal, C } = X, sg = S.sig; P.castT = 0.25; if (P.strikePose) P.strikePose('act', 0.3);
  const go = () => { sfx('swing', 1.2); sfx('zing', 0.5); fx.slash(P.x, P.y - 14, X.ang, min(1.5, 0.5 + S.n * 0.08), 24 + X.tier * 4, pal, 0.24);
    for (let i = 0; i < S.n; i++) { const a = X.ang + (i - (S.n - 1) / 2) * (1.5 / S.n); X.shoot({ ang: a, speed: 330, m: S.dmg, life: S.len / 330, size: 4, rad: 7, glowR: 6 + X.tier * 2, trail: 0.4 + X.tier * 0.12, look: blade(pal.c, 1), pierce: true, end: (p) => { if (!sg) { fx.sparks(p.x, p.y, 4, 40, pal.x); return; }
      const back = (x, y, m) => X.after(0.1 + i * 0.012, () => { const g = atan2(P.y - 14 - y, P.x - x), L = hypot(P.x - x, P.y - 14 - y); X.shoot({ x, y, ang: g, speed: 400, m, life: L / 400, rad: 8 * sg.wide, glowR: 9 + X.tier * 2, trail: 0.9, look: blade('#ffffff', 1), pierce: true, straight: true, hold: 0, kb: 30, end: () => fx.sparks(P.x, P.y - 14, 2, 40, pal.x) }); });
      back(p.x, p.y, S.dmg * 0.7 * sg.mul); if (sg.twice) X.after(0.45, () => back(P.x + cos(a) * S.len * 0.8, P.y - 14 + sin(a) * S.len * 0.8, S.dmg * 0.7 * sg.mul)); if (!i) X.after(0.1, () => sfx('zing', 0.6)); } }); } };
  if (X.tier > 3) { const n = 12; fx.add({ max: 0.38, draw: light((ctx, cx, cy, u, e) => { for (let i = 0; i < n; i++) { const g = (i / n) * TAU + e.t * 13, r = 20 + u * 16, x = P.x - cx + cos(g) * r, y = P.y - 14 - cy + sin(g) * r * 0.6; glow(ctx, x, y, 8, pal.c, 0.7); ctx.globalAlpha = min(1, u * 6); for (let k = -4; k <= 5; k++) { ctx.fillStyle = k < -1 ? '#6a4022' : '#ffffff'; ctx.fillRect(round(x + cos(g) * k), round(y + sin(g) * k * 0.8), 2, 2); } } }) }); X.after(0.12, () => X.circle(P.x, P.y, 44, S.dmg * 1.2, { kb: 120 })); sfx('zing', 0.7); X.after(0.34, go); } else X.after(0.05, go);
};
const mesh = (X, x, y, r, max0) => X.fx.add({ max: max0, draw: light((ctx, cx, cy, u, e) => { // ropes, knots, weights
  const { pal } = X, a = min(1, u * 14, (1 - u) * 6), X0 = x - cx, Y = y - cy - 5, w = X.tier > 2, dome = (p, q) => { const d = min(1, hypot(p, q)); return [X0 + p * r, Y + q * r * 0.6 - (1 - d * d) * 12 + sin(e.t * 18 + p * 5) * (u < 0.15 ? 3 : 0.6)]; };
  for (let k = -3; k <= 3; k++) for (const v of [0, 1]) for (let i = -10; i <= 10; i += 0.5) { const s = i / 10, t = k / 3.5; let p = v ? s : t, q = v ? t : s; const c = 0.707, pp = (p - q) * c, qq = (p + q) * c; if (hypot(pp, qq) > 1) continue; const [px, py] = dome(pp, qq); ctx.globalAlpha = a * (w ? 0.5 : 0.8); ctx.fillStyle = w ? (abs(i * 2) % 4 < 1 ? '#ffffff' : pal.c) : abs(i * 2) % 3 ? '#d8b078' : '#a87a4c'; ctx.fillRect(round(px), round(py), 1 + (w && abs(i * 2) % 4 < 1), 1); }
  for (let i = 0; i < 12; i++) { const g = (i / 12) * TAU, [px, py] = dome(cos(g), sin(g)); ctx.globalAlpha = a; ctx.fillStyle = X.tier > 3 ? '#ffffff' : '#c8d4e2'; ctx.fillRect(round(px) - 1, round(py) - 1, 3, 3); if (X.tier > 3) { ctx.fillRect(round(px) - 3, round(py), 7, 1); ctx.fillRect(round(px), round(py) - 3, 1, 7); } }
}) });
CAST.net = (X) => {
  const { P, S, fx, pal, C } = X, sp = X.near(210); P.castT = 0.3; if (P.strikePose) P.strikePose('act', 0.35); sfx('swing', 1); X.cold = X.tier > 3;
  const l = X.ghost ? [] : X.foes((e) => !e.object && hypot(e.x - P.x, e.y - P.y) < 230).sort((a, b) => hypot(a.x - sp[0], a.y - sp[1]) - hypot(b.x - sp[0], b.y - sp[1])), spots = [];
  for (let k = 0; k < S.n; k++) { let s = null; if (k === 0) s = sp; else if (S.homing) { const e = l.find((q) => spots.every(([a, b]) => hypot(q.x - a, q.y - b) > S.r * 0.9)); if (e) s = [e.x, e.y]; } if (!s) { const a = X.ang + PI / 2, o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * S.r * 1.5; s = [sp[0] + cos(a) * o, sp[1] + sin(a) * o * 0.7]; } spots.push(s); }
  spots.forEach(([x, y], k) => { const x0 = P.x, y0 = P.y - 18, t = 0.28; fx.add({ max: t, draw: light((ctx, cx, cy, u) => { const px = x0 + (x - x0) * u - cx, py = y0 + (y - y0) * u - sin(u * PI) * 34 - cy; for (let i = 0; i < 9; i++) { const g = (i / 9) * TAU + u * 9, r = 5 + u * 17; ctx.globalAlpha = 1; ctx.fillStyle = '#d8b078'; for (let q = 2; q < r; q += 2) ctx.fillRect(round(px + cos(g) * q), round(py + sin(g) * q * 0.7), 1, 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(round(px + cos(g) * r) - 1, round(py + sin(g) * r * 0.7) - 1, 2, 2); } if (X.tier > 1) glow(ctx, px, py, 18, pal.c, 0.7); }) });
    X.after(t, () => { X.circle(x, y, S.r, S.dmg, { kb: 0, hold: S.hold, slow: S.pierce ? S.hold + 2 : 0 }); mesh(X, x, y, S.r, S.hold + 0.25); fx.wave(x, y, S.r, pal, { w: 4 }); fx.sparks(x, y - 6, 12 + X.tier * 6, 80, pal.x); if (X.tier > 1) X.blast(x, y, S.r * 0.8); X.shake(2); sfx('land', 1); sfx('crash', 0.3); if (X.tier > 3) fx.spikes(spikeRing(x, y, S.r, 14, 14), PALS.frost, 0.7);
      const caught = X.foes((e) => bodyDist(e, x, y - 6) <= S.r + 4 && !e.object);
      X.sig((m, w, q) => X.after(0.5, () => { // hand over hand
        sfx('chain', 0.8); fx.add({ max: 0.35, draw: light((ctx, cx, cy, u) => { const L = hypot(x - P.x, y - P.y); for (let i = 0; i < L * (1 - u); i += 3) { const f = i / L; ctx.globalAlpha = 1; ctx.fillStyle = i % 2 ? '#d8b078' : '#fff0c8'; ctx.fillRect(round(P.x - cx + (x - P.x) * f), round(P.y - 14 - cy + (y - P.y + 8) * f + sin(f * 9 + u * 20) * 3), 2, 2); } }) });
        for (const e of caught) { if (e.dead) continue; const d = hypot(e.x - P.x, e.y - P.y), g = atan2(P.y - e.y, P.x - e.x); if (!e.boss) { const v = min(620, max(0, d - 26) * 9.5) * (e.T.big ? 0.6 : 1); e.kx += cos(g) * v; e.ky += sin(g) * v; } X.strike(e, S.dmg * 0.7 * m, g, { hold: 0.7, kb: 0 }); } X.circle(P.x + (x - P.x) * 0.3, P.y + (y - P.y) * 0.3, 40 * w, S.dmg * 0.3 * m, { hold: 0.3, kb: 0, noheal: true }); X.shake(3); }), 0.45);
    }); });
};
const jawTrap = (X, x, y, shut, a) => (ctx, cx, cy) => { const X0 = round(x - cx), Y = round(y - cy), h = shut * 11; ctx.globalAlpha = a; ctx.fillStyle = '#2a303c'; ctx.fillRect(X0 - 10, Y - 1, 21, 3); for (const s of [-1, 1]) { const w = 10 * (1 - shut * 0.75); for (let i = 0; i <= 10; i++) { const f = i / 10, px = X0 + round((f * 2 - 1) * 10 * (1 - shut * 0.1)), py = Y - round(sin(f * PI) * (h + 2) * 0.5) + round(s * sin(f * PI) * w * 0.45); ctx.fillStyle = '#c8d4e2'; ctx.fillRect(px, py, 2, 2); if (i % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(px, py - (shut > 0.5 ? -s * 1 : 2), 1, 2); } } } ctx.fillStyle = X.pal.x[2]; ctx.fillRect(X0 - 1, Y - 1, 3, 2); };
CAST.trap = (X) => {
  const { P, S, fx, pal, C } = X, [x0, y0] = X.near(75), sg = S.sig; P.castT = 0.3; if (P.strikePose) P.strikePose('act', 0.35); sfx('chain', 0.8);
  if (!X.ghost) { for (const t of P.traps || []) t.off = true; P.traps = []; } const bitten = new Map();
  for (let k = 0; k < S.n; k++) { const g = X.ang + PI / 2, o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 44, x = x0 + cos(g) * o, y = y0 + sin(g) * o * 0.75, T = { snaps: S.pierce ? 2 : 1, off: false, shut: 0, rest: 0.35 }, life = X.ghost ? 4 : 20; if (!X.ghost) P.traps.push(T);
    fx.wave(x, y, 20, pal, { w: 3 }); const decoy = sg && !X.ghost ? { x, y, t: 7 } : null; if (decoy) C.decoys.push(decoy);
    fx.add({ max: life, g: true, draw: light((ctx, cx, cy, u, e) => { if (T.off) return; jawTrap(X, x, y, T.shut, min(1, e.t * 6, (1 - u) * 20))(ctx, cx, cy); ctx.globalAlpha = 0.35 + 0.25 * sin(e.t * 4); ctx.fillStyle = pal.c; for (let i = 0; i < 20; i++) { const q = (i / 20) * TAU + e.t; ctx.fillRect(round(x - cx + cos(q) * 15), round(y - cy + sin(q) * 8), 1, 1); } if (sg) { ctx.globalAlpha = 0.5 * (1 - ((e.t * 0.8) % 1)); const r = 46 * (1 - ((e.t * 0.8) % 1)); for (let i = 0; i < 26; i++) { const q = (i / 26) * TAU; ctx.fillRect(round(x - cx + cos(q) * r), round(y - cy + sin(q) * r * 0.6), 2, 1); } } }),
      tick: (dt, e) => { if (T.off) { e.t = e.max; if (decoy) decoy.t = 0; return; } T.rest -= dt; if (T.shut > 0) T.shut = max(0, T.shut - dt * (T.rest < 0.4 ? 1.5 : 0)); if (X.ghost || T.rest > 0) return; const near = X.foes((q) => !q.object && hypot(q.x - x, (q.y - y) * 1.3) < (S.homing ? 30 : 17) + (q.hitRect ? q.hitRect.w / 2 : q.T.r * 0.5)); if (!near.length) return;
        T.snaps--; T.shut = 1; T.rest = 1.1; const snap = (m, w) => { for (const q of X.foes((q) => bodyDist(q, x, y - 6) <= S.r * w)) { const c = bitten.get(q) || 0; bitten.set(q, c + 1); X.strike(q, (S.dmg * m) / (1 + c * 0.7), atan2(q.y - y, q.x - x), { kb: 0 }); X.landed(1); } X.blast(x, y, S.r * (1 + X.p * 0.3) * w); }; snap(1, 1); X.shake(5); C.stop(0.06); C.flash(0.03 + X.p * 0.05, '220,235,255'); fx.jaws(x, y - 8, 0, 16 + X.tier * 4, pal, 0.4); fx.cracks(x, y, S.r * 1.6, 6 + X.tier * 3, X.tier > 2 ? PALS.frost : pal); if (X.tier > 2) fx.spikes(spikeRing(x, y, S.r * 1.1, 10 + X.tier * 3, 18), PALS.frost, 0.9); sfx('bigHit', 1.2); sfx('crash', 0.8); X.sig((m, w) => X.after(0.3, () => { snap(0.45 * m, 1.3 * w); X.shake(3); sfx('boom', 0.7); }), 0.3); if (T.snaps <= 0) X.after(0.8, () => { T.off = true; fx.motes(x, y, 8, 12, pal.x); }); } }); }
};
CAST.longshot = (X) => {
  const { P, S, fx, pal, C } = X, a = X.ang, c = cos(a), s = sin(a); P.castT = 0.42; if (P.strikePose) P.strikePose('cast', 0.5); sfx('charge', 0.5);
  fx.add({ max: 0.24, draw: light((ctx, cx, cy, u) => { const x = P.x - cx + c * 14, y = P.y - 17 - cy + s * 10; glow(ctx, x, y, 8 + u * (14 + X.tier * 5), pal.c, u); ctx.fillStyle = pal.hi; ctx.globalAlpha = u * 0.7; for (let i = 0; i < 40 * u; i += 3) ctx.fillRect(round(x + c * i), round(y + s * i), 1, 1); }) });
  const loose = (m0, w) => { const x0 = P.x + c * 12, y0 = P.y - 16 + s * 8, sg = S.sig, L = S.len, W = S.w * w, l = X.foes((e) => { for (let i = 0; i <= L; i += 7) if (bodyDist(e, x0 + c * i, y0 + s * i) <= W) return true; return false; }).sort((p, q) => hypot(p.x - x0, p.y - y0) - hypot(q.x - x0, q.y - y0));
    l.forEach((e, i) => { X.strike(e, S.dmg * m0 * (sg ? 1 + 0.25 * sg.mul * min(6, i) : 1), a, { edge: hypot(e.x - x0, e.y - y0) > L * 0.6 }); fx.wave(e.x, e.y, 16 + X.tier * 3 + (sg ? i * 4 : 0), pal, { w: 3, max: 0.3 }); fx.sparks(e.x, bodyY(e), 10 + X.tier * 3, 120, pal.x, { ang: a, arc: 0.9 }); }); X.landed(l.length); if (l[0]) { X.shake(4); C.stop(0.05); X.leap(l[0], S.dmg * 0.5); sfx('bigHit', 1); }
    const far = X.tier > 3 ? 560 : L; fx.streak(x0, y0, x0 + c * far, y0 + s * far, 9 + X.tier * 4, pal, 0.35 + X.tier * 0.05); if (X.tier > 1) for (const q of [-1, 1]) fx.streak(x0 - s * q * 5, y0 + c * q * 5, x0 + c * far * 0.8 - s * q * 5, y0 + s * far * 0.8 + c * q * 5, 4, PALS.gold, 0.3);
    for (let i = 20; i < far; i += X.tier > 2 ? 16 : 28) for (const q of [-1, 1]) fx.sparks(x0 + c * i, P.y + s * i, 1 + (X.tier > 2), 70 + X.tier * 14, ['#ffffff', '#dfeefb', pal.c], { ang: a + q * 1.3, arc: 0.5, up: 30, g: 170, flake: 0.2 });
    fx.add({ max: 0.3, draw: light((ctx, cx, cy, u) => { const d = min(far, u * far * 2.2); arrowShot('#fff6d8')(ctx, round(x0 - cx + c * d), round(y0 - cy + s * d), { vx: c, vy: s }); }) }); X.blast(x0 + c * 6, y0 + s * 6 + 12, 18 + X.tier * 3, { small: true, cold: false }); P.vx -= c * 120; P.vy -= s * 90; sfx('zing', 1); sfx('boom', 0.5); };
  X.after(0.24, () => { loose(1, 1); if (S.sig?.twice) X.after(0.22, () => loose(0.5, S.sig.wide)); });
};
CAST.parting = (X) => {
  const { P, S, fx, pal, C } = X, a = X.ang; if (P.strikePose) P.strikePose('act', 0.16); P.attackT = 0.16; sfx('swing', 1.2);
  const n = X.arc(P.x, P.y - 12, a, S.r, 1.2, S.dmg); fx.slash(P.x, P.y - 13, a, 1.2, S.r, PALS.steel, 0.24); if (X.tier > 1) fx.slash(P.x, P.y - 13, a, 1.2, S.r + 8, pal, 0.3); if (n) { X.shake(3); C.stop(0.04); }
  const leaves = Array.from({ length: 10 + X.tier * 9 }, () => [R() * TAU, 6 + R() * (20 + X.tier * 6), R() * 40, R() < 0.5 ? pal.c : R() < 0.5 ? '#ffd36b' : '#d8843c', 1.5 + R() * 3]); fx.add({ max: 1.0, draw: light((ctx, cx, cy, u, e) => { for (const [g, r, h, col, v] of leaves) { const q = g + e.t * v * 2.2, rr = r * (0.5 + u); ctx.globalAlpha = (1 - u); ctx.fillStyle = col; ctx.fillRect(round(P.x - cx + cos(q) * rr), round(P.y - cy - h * 0.8 + sin(q) * rr * 0.4), 3, 2); } }) });
  X.after(0.09, () => { X.moveAng = a + PI; let shot = false, t = 0; const T = 0.28 * S.move;
    X.ride(T, 330, (dt) => { t += dt; if (!X.ghost) { P.z = sin(min(1, t / T) * PI) * 18; P.dir = ['right', 'down', 'left', 'up'][((round(a / (PI / 2)) % 4) + 4) % 4]; } if (!shot && t > T * 0.35) { shot = true; if (P.strikePose) P.strikePose('cast', 0.3); sfx('swing', 0.9); for (let i = 0; i < S.n; i++) X.shoot({ x: P.x, y: P.y - 18 - (P.z || 0) * 0.5, ang: a + (i - (S.n - 1) / 2) * 0.16, speed: 360, m: S.dmg * 0.75, life: 0.8, rad: 7, glowR: 8 + X.tier * 2, trail: 0.8, kb: 70, look: arrowShot(pal.c) }); } },
      () => { P.z = 0; fx.wave(P.x, P.y, 24, pal, { w: 3 }); if (!X.ghost && P.land) P.land(C, true); X.sig((m, w, k) => { if (k) return; if (!X.ghost) { P.invuln = max(P.invuln, 0.5); X.after(0.3, () => { P.hideT = 2.2 * w; P.hideMul = 1 + 0.8 * m * (S.sig.twice ? 1.5 : 1); }); } fx.motes(P.x, P.y - 6, 24, 20, ['#dfe6f2', '#aab8cc', pal.c], { up: 26 }); fx.blast(P.x, P.y, 34 * w, PALS.steel, 0.3, 1, { small: true }); X.circle(P.x, P.y, 40 * w, 0.4, { slow: 2, hold: 0, kb: 40 }); sfx('roll', 1); }); }); });
};
