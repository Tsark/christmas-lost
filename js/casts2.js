// The rest of the spells: the Elf, the Reindeer, Krampus, the Yeti, the Evil Snowman, and the shared six.
import { CAST, ring, orbLook, turnLook, herd, stampede, ward, field, spikeRing, rain, bolt, helper } from './casts.js';
import { AB, PALS } from './abilities.js';
import { iconArt } from './flake.js';
import { bodyY } from './combat.js';
import { sfx } from './audio.js';

const TAU = Math.PI * 2, R = Math.random, { cos, sin, atan2, hypot, min, max, round, abs, PI } = Math;
const DIR = { right: 0, down: PI / 2, left: PI, up: -PI / 2 };
const streakLook = (len, c1, c2, w = 2) => (ctx, x, y, p) => { const a = atan2(p.vy, p.vx), c = cos(a), s = sin(a); for (let i = 0; i < len; i++) { ctx.globalAlpha = 1 - i / len; ctx.fillStyle = i < 3 ? '#ffffff' : i % 2 ? c1 : c2; ctx.fillRect(round(x - c * i * 1.6 - w / 2), round(y - s * i * 1.6 - w / 2), w, w); } ctx.globalAlpha = 1; };
const fan = (X, n, spread, each) => { for (let i = 0; i < n; i++) each(X.ang + (i - (n - 1) / 2) * spread, i); };

/* ---- the Elf ---- */
CAST.volley = (X) => {
  const { P, S, fx, pal } = X; P.castT = 0.3; sfx('swing', 1.2); sfx('spell', 0.6);
  const go = (m, w, k) => { if (k !== undefined) { fx.wave(P.x, P.y, 26, pal, { w: 3 }); sfx('swing', 1); } fx.slash(P.x, P.y - 14, X.ang, 0.5 + S.n * 0.06, 26 + X.tier * 5, pal);
    fan(X, S.n, 0.34 / Math.sqrt(S.n), (a) => X.shoot({ ang: a, speed: 380, m: S.dmg * m, life: (S.len / 380) * w, glowR: 9 + X.tier * 3, trail: 0.9, look: streakLook(9 + X.tier * 3, pal.c, pal.hi, 2 + (X.tier > 2)), end: (p) => { if (X.tier > 1) { fx.wave(p.x, p.y + 10, 16 + X.tier * 3, pal, { w: 3, max: 0.3 }); X.circle(p.x, p.y + 10, 18 + X.tier * 3, S.dmg * 0.25, { kb: 40 }); } } })); };
  go(1, 1); if (S.sig) X.after(0.22, () => X.sig((m, w, k) => go(0.55 * m, w, k), 0.18));
};
CAST.windup = (X) => helper(X, 'soldier', (h, X) => X.sig((m, w) => { const t = X.C.nearest(h.x, h.y - 12, 210); if (!t) return; const a = atan2(t.y - 10 - (h.y - 18), t.x - h.x); X.shoot({ x: h.x, y: h.y - 18, ang: a, speed: 260, m: X.S.dmg * 2.4 * m, size: 8, glowR: 18, trail: 1, life: 0.9, look: orbLook('#2a2a30', X.pal.c), end: (p) => { const r = 40 * w; X.blast(p.x, p.y + 12, r, { cold: false }); X.circle(p.x, p.y + 12, r, X.S.dmg * 1.8 * m); X.shake(3); sfx('boom', 0.6); } }); }));
CAST.snare = (X) => {
  const { P, S, fx, pal, C } = X, [x0, y0] = X.near(210); P.castT = 0.25; sfx('swing', 0.8); sfx('spell', 0.5);
  for (let k = 0; k < S.n; k++) { const a = X.ang + PI / 2, o = (k - (S.n - 1) / 2) * S.r * 1.5, x = x0 + cos(a) * o, y = y0 + sin(a) * o * 0.7;
    // two ribbons wind in from outside, tie, and pull tight
    fx.add({ max: 0.45 + S.hold * 0.7, draw: (ctx, cx, cy, u, e) => { const c = min(1, e.t / 0.45), f = min(1, (1 - u) * 4), r = S.r * (1.25 - 0.35 * c * c); for (let b = 0; b < 2 + (X.tier > 1); b++) for (let i = 0; i < 52 * c; i++) { const g = (i / 52) * TAU + b * 2.1 + e.t * (c < 1 ? 7 : 0.8), wv = sin(i * 0.5 + e.t * 10) * 3; ctx.globalAlpha = f; ctx.fillStyle = b ? '#ffffff' : pal.c; ctx.fillRect(round(x - cx + cos(g) * (r + wv)), round(y - cy + sin(g) * (r + wv) * 0.6 - (c >= 1 ? 7 + b * 5 : b * 2)), 3, 3); } if (c >= 1) { ctx.fillStyle = pal.hi; ctx.globalAlpha = f; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) ctx.fillRect(round(x - cx + s * (3 + i)), round(y - cy - 24 - abs(4 - i) * -1 - 4), 2, 8 - abs(4 - i)); } ctx.globalAlpha = 1; } });
    X.after(0.45, () => { X.circle(x, y, S.r, S.dmg, { kb: 30, pull: true }); X.blast(x, y, S.r); X.shake(3); C.stop(0.04); sfx('crash', 0.6);
      X.sig((m, w) => X.after(0.25, () => { fx.spirit('r2,7,9,6D r3,8,7,1y l6,6,6,3s c6,2,2r d5,2w', x, y, PALS.toy, 0.7, (u) => [sin(u * 18) * 5, -14 - 44 * min(1, u * 4), 3.6 + X.tier * 0.6, sin(u * 14) * 0.25]); X.circle(x, y, S.r * 1.3 * w, S.dmg * 0.8 * m, { hold: 0.3, kb: 240 }); fx.blast(x, y - 14, S.r * w, PALS.toy, X.p, X.tier, { cold: false }); X.shake(4); sfx('boom', 0.7); })); }); }
};
CAST.tinsel = (X) => {
  const { P, S, fx, pal, C } = X, x0 = X.x, y0 = X.y, once = new Set(), path = []; sfx('dash', 1.4); sfx('spell', 0.5);
  X.ride(0.2 * S.move, 540, () => { path.push([P.x, P.y]); const n = X.circle(P.x, P.y, 20 + X.tier * 3, S.dmg, { once, hold: S.hold }); if (n) { X.leap([...once].pop(), S.dmg); C.stop(0.02); } fx.sparks(P.x, P.y - 12, 4 + X.tier * 2, 46, pal.x, { life: 0.9, flake: 0.3 }); fx.light(P.x, P.y - 10, 30, 0.4, false, X.pal.c); }, () => {
    fx.streak(x0, y0 - 12, P.x, P.y - 12, 16 + X.tier * 5, pal, 0.5); fx.slash(P.x, P.y - 12, X.moveAng, 1.6, 30 + X.tier * 5, pal); X.blast(P.x, P.y, 24 + X.tier * 5, { small: X.tier < 4 });
    X.sig((m, w, k) => { if (k) return; const t = X.S.sig.twice ? 4 : 2.2; for (let i = 0; i < path.length; i += 3) { const [x, y] = path[i]; for (let q = 0; q < t / 0.4; q++) X.after(q * 0.4 + 0.2, () => X.circle(x, y, 17 * w, 0.22 * m, { kb: 0, noheal: true, hold: 0 })); } fx.add({ max: t, draw: (ctx, cx, cy, u, e) => { const f = min(1, (1 - u) * 4); path.forEach(([x, y], i) => { ctx.globalAlpha = f * (0.5 + 0.5 * sin(e.t * 12 + i)); ctx.fillStyle = i % 2 ? pal.c : '#ffffff'; for (let j = 0; j < 3; j++) ctx.fillRect(round(x - cx + sin(i * 2 + j * 2 + e.t * 3) * 7), round(y - cy - 6 - j * 6), 2, 4); }); ctx.globalAlpha = 1; } }); });
  });
};
CAST.train = (X) => {
  const { P, S, fx, pal, C } = X, T = PALS.toy, a = X.ang; P.castT = 0.3; sfx('whistle', 1); sfx('spell', 0.5);
  const run = (x0, y0, ang, len, m, lap) => { const t = lap ? 1.3 : len / 300, seen = new Map();
    const at = (s) => (lap ? [x0 + cos(ang + s * TAU) * lap, y0 + sin(ang + s * TAU) * lap * 0.65, ang + s * TAU + PI / 2] : [x0 + cos(ang) * len * s, y0 + sin(ang) * len * s, ang]);
    fx.add({ max: t, draw: (ctx, cx, cy, u, e) => { const f = min(1, u * 9, (1 - u) * 7); for (let k = S.n; k >= 0; k--) { const s = u - k * (lap ? 0.09 : 24 / len); if (s < 0) continue; const [x, y, q] = at(s), z = 1.7 + X.tier * 0.3, flip = cos(q) < 0; ctx.globalAlpha = f; const col = T.x[k % 4]; ctx.save(); ctx.translate(round(x - cx), round(y - cy - 9 + sin(e.t * 30 + k))); ctx.scale(flip ? -1 : 1, 1); if (!k) { ctx.drawImage(iconArt(X.ab.icon), -7.5 * z, -9 * z, 15 * z, 15 * z); ctx.globalAlpha = f * 0.35; ctx.fillStyle = '#fff6d8'; for (let i = 0; i < 26; i += 2) ctx.fillRect(9 * z + i, -2 - i * 0.35, 2, 4 + i * 0.7); } else { ctx.fillStyle = '#1a1220'; ctx.fillRect(-9, -8, 18, 13); ctx.fillStyle = col; ctx.fillRect(-8, -7, 16, 10); ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -7, 2, 10); ctx.fillStyle = '#ffd36b'; ctx.fillRect(-7, 3, 4, 3); ctx.fillRect(3, 3, 4, 3); } ctx.restore(); } ctx.globalAlpha = 1; },
      tick: (dt, e) => { const s = e.t / t; const [x, y] = at(min(1, s)); fx.sparks(x, y - 20, 1 + X.tier, 24, ['#ffffff', '#bfd2e6', pal.c], { g: -40, life: 0.9, up: 20 }); if (R() < 0.5) fx.sparks(x, y, 2, 80, T.x, { flat: true }); fx.light(x, y - 6, 44, 0.12, false, X.pal.c); if (X.ghost) return; for (let k = 0; k <= S.n; k++) { const q = s - k * (lap ? 0.09 : 24 / len); if (q < 0) continue; const [bx, by, an] = at(q); if (!seen.has(k)) seen.set(k, new Set()); if (X.circle(bx, by, S.w + 5, S.dmg * m * (k ? 0.45 : 1), { once: seen.get(k), ang: an + (R() - 0.5) * 1.2 })) { X.shake(2); fx.wave(bx, by, 24, T, { w: 3 }); } } } });
    if (!lap) X.after(t, () => { const [x, y] = at(1); fx.blast(x, y, 34 + X.tier * 7, T, X.p, X.tier, { cold: false }); X.circle(x, y, 36 + X.tier * 7, S.dmg * 0.8 * m); X.shake(4); sfx('crash', 0.6); }); };
  let wait = 0; if (S.sig) { const s = S.sig; run(X.x, X.y, a, 0, 0.6 * s.mul, 58 * s.wide); wait = s.twice ? 1.3 : 0.6; if (s.twice) X.after(0.65, () => run(P.x, P.y, a + PI, 0, 0.6 * s.mul, 58 * s.wide)); }
  X.after(wait, () => run(P.x + cos(a) * 14, P.y + sin(a) * 10, a, S.len, 1, 0));
};
CAST.decoy = (X) => {
  const { P, S, fx, pal, C } = X, [x, y] = X.near(170), T = PALS.toy; P.castT = 0.25; sfx('spell', 0.6); sfx('coin');
  fx.sigil(x, y, S.r, X.ab, X.mask, S.dur); if (!X.ghost) C.decoys.push({ x, y, t: S.dur });
  fx.add({ max: S.dur, draw: (ctx, cx, cy, u, e) => { const z = (2 + X.tier * 0.25) * (1 + 0.08 * sin(e.t * (8 + u * 40))), hop = abs(sin(e.t * 6)) * 5; ctx.drawImage(iconArt(X.ab.icon), round(x - cx - 7.5 * z), round(y - cy - 15 * z + 4 - hop), round(15 * z), round(15 * z)); ctx.globalAlpha = 0.6; for (let i = 0; i < 3; i++) { const k = (e.t * 0.9 + i / 3) % 1; ctx.globalAlpha = 0.6 * (1 - k); ctx.fillStyle = T.x[i]; const r = S.r * 1.6 * (1 - k); for (let j = 0; j < 40; j++) { const g = (j / 40) * TAU; ctx.fillRect(round(x - cx + cos(g) * r), round(y - cy + sin(g) * r * 0.6), 2, 2); } } ctx.globalAlpha = 1; }, tick: () => { if (R() < 0.3) fx.motes(x, y, 1, 16, T.x); } });
  X.sig((m, w, k) => { for (let i = 0; i < 3; i++) X.after(0.4 + i * 0.7 + k * 0.35, () => { const t = X.ghost ? null : C.nearest(x, y, 170 * w); const a = t ? atan2(t.y - 12 - y, t.x - x) : R() * TAU; X.shoot({ x, y: y - 22, ang: a, speed: 240, m: 0.6 * m, life: 0.7, trail: 1, glowR: 12, pal: { ...T, c: T.x[i % 4] }, look: streakLook(8, T.x[i % 4], '#ffffff'), end: (p) => { fx.blast(p.x, p.y + 10, 24 * w, { ...T, c: T.x[i % 4] }, X.p, 1, { small: true, cold: false }); X.circle(p.x, p.y + 10, 26 * w, 0.5 * m); sfx('pop', 0.6); } }); }); });
  X.after(S.dur, () => { fx.blast(x, y, S.r, T, X.p, max(1, X.tier), { cold: false }); ring(4 + X.tier * 2, (a, i) => { X.C.later(i * 0.04, () => fx.blast(x + cos(a) * S.r * 0.8, y + sin(a) * S.r * 0.45 - 20, 20, { ...T, c: T.x[i % 4] }, 0.3, 0, { small: true, cold: false })); }); X.circle(x, y, S.r, S.dmg, { kb: 280 }); X.shake(6); C.stop(0.06); sfx('boom', 1.2); });
};

/* ---- the Reindeer ---- */
CAST.gore = (X) => {
  const { P, S, fx, pal, C } = X, a = X.ang; P.attackT = 0.3; P.attackAng = a; P.combo = 2; sfx('swing', 1.5); sfx('spell', 0.5);
  X.spirit(X.x, X.y - 14, pal, 0.36, (u) => { const g = a - S.half + 2 * S.half * min(1, u * 2.2); return [cos(g) * S.r * 0.6, sin(g) * S.r * 0.45, 2.4 + X.tier * 0.5, g + PI / 2]; });
  for (let k = 0; k <= X.tier; k++) fx.slash(X.x, X.y - 13, a, S.half, S.r - k * 7, pal, 0.3 + k * 0.03, P);
  X.after(0.08, () => { const l = X.foes((e) => hypot(e.x - P.x, e.y - P.y) < S.r + 14); if (X.arc(P.x, P.y - 12, a, S.r, S.half, S.dmg, { hold: 0.3 })) { X.shake(4); C.stop(0.05); fx.sparks(P.x + cos(a) * S.r * 0.7, P.y - 12 + sin(a) * S.r * 0.5, 20 + X.tier * 9, 160, pal.x, { ang: a, arc: 2 }); }
    X.sig((m, w) => X.after(0.3, () => { for (const e of l) if (!e.dead) { const r = 30 * w; fx.blast(e.x, e.y, r, pal, X.p, min(2, X.tier), { small: true, cold: false }); X.circle(e.x, e.y, r, S.dmg * 0.35 * m, { hold: 0.2, kb: 60 }); } if (l.length) { X.shake(3); sfx('boom', 0.6); } })); });
};
const stomp = (X, x, y, r, m) => { const { fx, pal, C } = X; X.circle(x, y, r, m); X.blast(x, y, r, { cold: false }); fx.cracks(x, y, r * 1.2, 6 + X.tier * 3, pal); X.shake(6); C.stop(0.05); sfx('boom', 1.1); };
CAST.buckstomp = (X) => {
  const { P, S, fx, pal } = X; P.attackT = 0.3; P.sqx = 0.8; P.sqy = 1.3; sfx('charge', 0.4);
  X.spirit(X.x, X.y - 10, pal, 0.38, (u) => [0, -30 - sin(min(1, u * 2.4) * PI) * 46, 3 + X.tier * 0.8, 0]);
  X.after(0.15, () => { P.sqx = 1.35; P.sqy = 0.7; stomp(X, P.x, P.y, S.r, S.dmg); sfx('spell', 0.6); X.sig((m, w) => X.after(0.34, () => stomp(X, P.x, P.y, S.r * 1.2 * w, S.dmg * 0.7 * m)), 0.34); });
};
CAST.gallop = (X) => stampede(X, () => X.sig((m, w) => { const { P, S, fx } = X, r = 56 * w; stomp(X, P.x, P.y, r, S.dmg * 0.75 * m); ring(3 + X.tier, (a) => fx.zap(P.x, P.y - 120, P.x + cos(a) * r * 0.7, P.y + sin(a) * r * 0.4, X.pal, 0.35, 3)); sfx('thunder', 0.8); }));
const landing = (X, x, y) => { const { P, S } = X; stomp(X, x, y, S.r, S.dmg); if (!X.ghost) P.land(X.C, true); sfx('spell', 0.6 + X.p * 0.5); };
CAST.leap = (X) => X.jump(0.55, 40, (x, y) => { landing(X, x, y); X.sig((m, w) => rain(X, x, y, X.S.r * 1.3 * w, 0.7, 6 + X.tier * 3, (gx, gy) => { X.circle(gx, gy, 20, X.S.dmg * 0.3 * m, { kb: 60, hold: 0 }); X.fx.wave(gx, gy, 20, X.pal, { w: 3, max: 0.3 }); }, 'star')); });
CAST.sleigh = (X) => {
  const { P, S, fx, pal, C } = X, hits = new Map(); let d = 0, n = 0; sfx('bell', 0.9); sfx('spell', 0.8); X.S.steer = true;
  fx.spirit(X.ab.icon, 0, 0, pal, S.dur, () => { const a = P.run?.a ?? X.moveAng; return [-cos(a) * 30, -sin(a) * 22 - 12 + sin(d * 26) * 2, 2.6 + X.tier * 0.35, 0]; }, { follow: P, a: 0.85, fade: 9 }); herd(X, 2 + X.tier, S.dur);
  if (!X.ghost) { P.guardT = S.dur; P.guardV = max(P.guardV || 0, S.guard || 0); }
  X.ride(S.dur, 235 * S.move, (dt) => { d += dt; if ((n += dt) < 0.06) return; n = 0; const a = P.run?.a ?? X.moveAng, once = new Set();
    for (const e of X.foes((e) => hypot(e.x - P.x, e.y - P.y) < S.w + 10 && !((hits.get(e) || 0) > d - 0.45))) { hits.set(e, d); X.strike(e, S.dmg, atan2(e.y - P.y, e.x - P.x) * 0.5 + a * 0.5); X.landed(1); X.shake(2); fx.sparks(e.x, bodyY(e), 10, 110, pal.x); }
    fx.sparks(P.x - cos(a) * 26, P.y - 4, 3 + X.tier * 2, 60, pal.x, { up: 20, flake: 0.4 }); fx.light(P.x, P.y - 10, 60, 0.2, false, X.pal.c); fx.scorch(P.x - cos(a) * 28 - sin(a) * 8, P.y - sin(a) * 20 + cos(a) * 6, 5, pal, 0.9);
    X.sig((m, w, k) => { if (k) return; const x = P.x - cos(a) * 28, y = P.y - sin(a) * 20, t = X.S.sig.twice ? 3 : 1.6; if (R() < 0.6) { fx.add({ max: t, g: true, draw: (ctx, cx, cy, u, e) => { ctx.fillStyle = e.t % 0.2 < 0.1 ? pal.c : '#ff9a3c'; ctx.globalAlpha = 1 - u; for (const o of [-9, 9]) ctx.fillRect(round(x - cx - sin(a) * o), round(y - cy + cos(a) * o * 0.7), 6, 3); ctx.globalAlpha = 1; } }); for (let q = 0; q < t / 0.5; q++) X.after(q * 0.5 + 0.3, () => X.circle(x, y, 15 * w, 0.2 * m, { kb: 0, noheal: true })); } });
  }, () => { X.blast(P.x, P.y, 40 + X.tier * 8, { cold: false }); X.circle(P.x, P.y, 46 + X.tier * 8, S.dmg * 1.5); X.shake(4); sfx('boom', 0.7); });
};
CAST.kick = (X) => {
  const { P, S, fx, pal, C } = X, back = X.ghost ? X.ang : (C.nearest(X.x, X.y - 12, S.r + 20) ? X.ang : DIR[P.dir] + PI); P.attackT = 0.26; P.attackAng = back; sfx('swing', 1.4);
  X.spirit(X.x, X.y - 8, pal, 0.3, (u) => [cos(back) * S.r * min(1, u * 3), sin(back) * S.r * 0.7 * min(1, u * 3), 2.4 + X.tier * 0.5, 0], { flip: cos(back) < 0 });
  X.after(0.07, () => { const x = P.x + cos(back) * S.r * 0.7, y = P.y + sin(back) * S.r * 0.5; const n = X.arc(P.x, P.y - 12, back, S.r, S.half, S.dmg); fx.blast(x, y, 26 + X.tier * 7 + (n ? 8 : 0), pal, X.p, X.tier, { cold: false }); fx.streak(P.x, P.y - 12, P.x + cos(back) * S.r * 2, P.y - 12 + sin(back) * S.r * 1.6, 18 + X.tier * 4, pal, 0.25); if (n) { X.shake(5); C.stop(0.07); sfx('bigHit', 1.1); } sfx('boom', 0.6);
    X.sig((m, w, k) => { if (X.ghost || k) return; for (const q of C.proj) if (q.team === 'enemy' && hypot(q.x - P.x, q.y - P.y + 12) < 85 * w) { q.vx = -q.vx * 1.4; q.vy = -q.vy * 1.4; q.team = 'player'; q.homing = 0; q.delay = 0; q.life = max(q.life, 1.2); q.dmg = X.base * 0.9 * m * (S.sig.twice ? 1.6 : 1); q.pal = pal; q.glowR = 12; q.trail = 1; fx.sparks(q.x, q.y, 6, 70, pal.x); } fx.wave(P.x, P.y, 85 * w, pal, { w: 3 }); }); });
};

/* ---- Krampus ---- */
CAST.chainhook = (X) => {
  const { P, S, fx, pal, C } = X; P.attackT = 0.24; P.attackAng = X.ang; sfx('chain', 1.2); sfx('spell', 0.4);
  fan(X, S.n, 0.3, (a) => { const x0 = X.x, y0 = X.y - 12, c = cos(a), s = sin(a);
    fx.add({ max: 0.42, draw: (ctx, cx, cy, u) => { const L = S.len * min(1, u * 3.4) * (u > 0.45 ? max(0, 1 - (u - 0.45) * 1.9) : 1); for (let i = 5; i < L; i += 6) { const w = sin(i * 0.1 + u * 20) * 3, px = round(x0 - cx + c * i - s * w), py = round(y0 - cy + s * i + c * w); ctx.globalAlpha = 0.35; ctx.fillStyle = pal.c; ctx.fillRect(px - 5, py - 4, 10, 9); ctx.globalAlpha = 1; ctx.fillStyle = (i / 6) % 2 ? '#ffd0a0' : pal.c; ctx.fillRect(px - 2, py - 2, 5, 4); ctx.fillStyle = '#2c0a12'; ctx.fillRect(px, py, 1, 1); } ctx.globalAlpha = 1; } });
    X.after(0.1, () => { const l = X.line(x0, y0, a, S.len, S.w, S.dmg, { kb: 0 }); if (l.length) { X.shake(3); C.stop(0.05); } for (const e of l) { if (!e.boss && !e.object) { const d = hypot(e.x - P.x, e.y - P.y); e.kx -= c * min(520, d * 4.2); e.ky -= s * min(420, d * 3.4); } fx.sparks(e.x, bodyY(e), 14 + X.tier * 4, 100, pal.x); fx.wave(e.x, e.y, 20, pal, { w: 3 }); X.sig((m, w, k) => { if (k) return; e.stunT = max(e.stunT, 1.1 * m * (e.boss ? 0.25 : 1)); const t = 1.1 * m; for (let q = 1; q <= (S.sig.twice ? 6 : 3); q++) X.after(q * 0.3, () => X.strike(e, 0.3 * m, 0, { kb: 0, hold: 0 })); fx.add({ max: t, draw: (ctx, cx, cy, u, z) => { ctx.fillStyle = pal.c; for (let i = 0; i < 26; i++) { const g = (i / 26) * TAU + z.t * 3; ctx.globalAlpha = 1 - u * 0.6; ctx.fillRect(round(e.x - cx + cos(g) * 12), round(e.y - cy - 12 + sin(g) * 5 + sin(g * 2) * 6), 3, 3); } ctx.globalAlpha = 1; } }); }); } if (l[0]) X.leap(l[0], S.dmg); X.blast(x0 + c * S.len, y0 + s * S.len + 12, 20 + X.tier * 5, { small: true, cold: false }); }); });
};
CAST.thrash = (X) => {
  const { P, S, fx, pal, C } = X; sfx('spell', 0.5);
  for (let k = 0; k < S.n; k++) X.after(k * 0.15, () => { const a = DIR[P.dir] + k * 2.3, last = k === S.n - 1; P.attackT = 0.2; P.attackAng = a; for (let q = 0; q < 2 + X.tier; q++) fx.slash(P.x, P.y - 13, a + q * (TAU / (2 + X.tier)), 0.9, S.r - q * 3, pal, 0.26, P); const n = X.circle(P.x, P.y, S.r, S.dmg * (last ? 1.4 : 1)); fx.wave(P.x, P.y, S.r, pal, { w: 3, max: 0.25 }); if (n) { X.shake(2 + k); C.stop(0.025); } sfx('swing', 1 + k * 0.15); if (last) { X.blast(P.x, P.y, S.r * 1.1, { cold: false }); X.shake(5); sfx('boom', 0.8); X.sig((m, w, j) => { if (j) return; for (const e of X.foes((e) => hypot(e.x - P.x, e.y - P.y) < S.r * 1.4 * w)) for (let q = 1; q <= (S.sig.twice ? 10 : 5); q++) X.after(q * 0.4, () => { X.strike(e, 0.28 * m, 0, { kb: 0, hold: 0 }); if (!e.dead) fx.sparks(e.x, bodyY(e), 5, 40, pal.x, { g: 160 }); }); }); } });
};
CAST.howl = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.4; sfx('roar', 1.2);
  const go = (r, m, h) => { X.circle(P.x, P.y, r, m, { hold: h }); for (let k = 0; k < 3 + X.tier; k++) C.later(k * 0.06, () => fx.wave(P.x, P.y, r, pal, { w: 5, max: 0.5 })); X.blast(P.x, P.y, r * 0.8); C.flash(0.05 + X.p * 0.06, '80,40,140'); X.shake(7); };
  // a great horned shadow rises behind the voice
  fx.spirit('c6,7,5k l2,4,0,0s l3,3,1,0s l10,4,12,0s l9,3,11,0s d4,7r d8,7r r4,10,5,1r', 0, 0, pal, 0.9, (u) => [0, -34 - u * 16, 4 + X.tier * 1.1 + u * 1.5, 0], { follow: P, a: 0.75 });
  X.after(0.12, () => { go(S.r, S.dmg, S.hold); fx.motes(P.x, P.y, 14 + X.tier * 10, S.r, pal.x); X.sig((m, w) => X.after(0.5, () => { go(S.r * 1.2 * w, S.dmg * 0.8 * m, 0.7); sfx('roar', 0.9); }), 0.45); });
};
CAST.pounce = (X) => X.jump(0.5, 36, (x, y) => { const { S, fx, pal } = X; const n = X.foes((e) => hypot(e.x - x, e.y - y) < S.r).length; landing(X, x, y); for (let k = 0; k < 3; k++) fx.slash(x, y - 10, -PI / 2 + (k - 1) * 0.5, 0.8, S.r * (0.8 + k * 0.1), pal, 0.35); X.sig((m, w, k) => { if (k) return; if (n) X.heal(min(0.3, 0.05 * n * m * (S.sig.twice ? 2 : 1))); }); });
CAST.sack = (X) => {
  const { P, S, fx, pal, C } = X, a = X.ang; P.castT = 0.4; sfx('swing', 1);
  X.spirit(0, 0, pal, 0.5, (u) => [cos(a) * 22 * (1 - u), -18 - sin(min(1, u * 2) * PI / 2) * 24, 2.6 + X.tier * 0.4, sin(u * 9) * 0.5], { follow: P });
  const grab = (m, r, k) => {
    const e = X.ghost ? null : X.foes((e) => !e.boss && !e.object && !e.T.big && hypot(e.x - P.x, e.y - P.y) < S.len + 12).sort((p, q) => hypot(p.x - P.x, p.y - P.y) - hypot(q.x - P.x, q.y - P.y))[k];
    if (e) { fx.streak(e.x, bodyY(e), P.x, P.y - 26, 10, pal, 0.3); e.stunT = 0.6; e.held = true; X.C.later(0.05, () => { e.x = P.x; e.y = P.y; }); }
    X.after(0.28 + k * 0.12, () => { const [tx, ty] = X.near(200), t = 0.34, x0 = P.x, y0 = P.y - 26; sfx('swing', 1.3); let u0 = 0;
      fx.add({ max: t, draw: (ctx, cx, cy, u) => { const x = x0 + (tx - x0) * u, y = y0 + (ty - y0) * u - sin(u * PI) * 46; ctx.save(); ctx.translate(round(x - cx), round(y - cy)); ctx.rotate(u * 9); const z = 2 + X.tier * 0.25; ctx.drawImage(iconArt(X.ab.icon), -7.5 * z, -7.5 * z, 15 * z, 15 * z); ctx.restore(); }, tick: (dt) => { u0 = min(1, u0 + dt / t); if (e && !e.dead) { const nx = x0 + (tx - x0) * u0, ny = P.y + (ty - P.y) * u0; if (!X.world.hitBox(nx, ny, 5, 3)) { e.x = nx; e.y = ny; } } fx.sparks(x0 + (tx - x0) * u0, y0 + (ty - y0) * u0 - sin(u0 * PI) * 46, 2 + X.tier, 40, pal.x); } });
      X.after(t, () => { if (e) e.held = false; stomp(X, tx, ty, r, m); }); });
  };
  grab(S.dmg, S.r, 0); if (S.sig) { const s = S.sig; grab(S.dmg * 0.6 * s.mul, S.r * s.wide, 1); if (s.twice) grab(S.dmg * 0.6 * s.mul, S.r * s.wide, 2); }
};
CAST.smoke = (X) => {
  const { P, S, fx, pal, C } = X, x0 = X.x, y0 = X.y; sfx('roll', 1.3); sfx('spell', 0.6);
  const puff = (x, y, r, t, thick = 1) => { const q = Array.from({ length: round(14 + X.tier * 7) }, () => [R() * TAU, R(), 7 + R() * 11, R() * 0.3]); fx.add({ max: t, draw: () => {} }); C.groundFx.push({ t, max: t, draw: (ctx, cx, cy, tt, g) => { const u = 1 - g.t / g.max; for (const [a, d, s, o] of q) { const f = max(0, min(1, (u - o * 0.3) * 6)) * min(1, (1 - u) * 3), px = x - cx + cos(a + u * 2) * r * d * (0.6 + u * 0.5), py = y - cy - 8 - u * 20 * d + sin(a + u * 2) * r * d * 0.5; ctx.fillStyle = d > 0.5 ? '#2a2238' : '#4a3d66'; ctx.globalAlpha = f * 0.75 * thick; for (let k = -s; k <= s; k += 2) { const w = Math.sqrt(s * s - k * k); ctx.fillRect(round(px - w), round(py + k), round(w * 2), 2); } } ctx.globalAlpha = 1; } }); };
  puff(x0, y0, S.r, 0.9); X.circle(x0, y0, S.r, S.dmg); X.blast(x0, y0, S.r * 0.7); X.shake(3);
  if (!X.ghost) { P.hideT = S.dur; P.hideMul = 2; P.invuln = max(P.invuln, 0.5); }
  X.sig((m, w, k) => { if (k) return; const t = X.S.sig.twice ? 5 : 3; puff(x0, y0, S.r * w, t, 0.8); field(X, x0, y0, S.r * w, t, 0.3 * m); });
  X.ride(0.2 * S.move, 430, () => { fx.sparks(P.x, P.y - 12, 5 + X.tier * 2, 50, pal.x, { life: 0.8, flake: 0.2 }); }, () => { puff(P.x, P.y, 26, 0.6); fx.wave(P.x, P.y, 34, pal); });
};

/* ---- the Yeti ---- */
CAST.boulder = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.3; sfx('swing', 0.8); sfx('spell', 0.5); X.cold = true;
  const g0 = S.sig; X.spirit(X.x, X.y - 40, pal, 0.25, (u) => [0, -10 * u, 1 + u * (2.4 + X.tier * 0.4), u * 3]);
  X.after(0.1, () => fan(X, S.n, 0.3, (a, i) => { const main = i === (S.n >> 1), z = (15 + X.tier * 3) * (main ? 1 : 0.7);
    X.shoot({ ang: a, y: P.y - 12, speed: 235, m: S.dmg * (main ? 1 : 0.7), size: z, life: S.len / 235, pierce: true, glowR: z * 1.3, trail: 1, rad: z * 0.55, look: (ctx, x, y, p) => { const s = p.size * (g0 ? 1 + p.age * 0.7 * g0.mul : 1) / 2, r = p.age * 12; for (let k = -s; k <= s; k++) { const w = Math.sqrt(s * s - k * k); ctx.fillStyle = k > s * 0.4 ? '#9fc4e6' : k > -s * 0.3 ? '#dfeefb' : '#ffffff'; ctx.fillRect(round(x - w), round(y + k), round(w * 2), 1); } ctx.fillStyle = pal.c; for (let j = 0; j < 4; j++) ctx.fillRect(round(x + cos(r + j * 1.57) * s * 0.55) - 1, round(y + sin(r + j * 1.57) * s * 0.55) - 1, 3, 2); },
      hit: () => { X.shake(3); C.stop(0.03); }, end: (p) => { const r = (30 + X.tier * 6) * (g0 ? 1.4 * g0.wide : 1); X.blast(p.x, p.y + 10, r); X.circle(p.x, p.y + 10, r, S.dmg * (g0 ? 0.8 * g0.mul : 0.3)); fx.spikes(spikeRing(p.x, p.y + 10, r * 0.8, 6 + X.tier * 3, 14), pal, 0.6); X.shake(4); sfx('shatter', 0.8); if (g0 && g0.twice) X.after(0.3, () => { X.blast(p.x, p.y + 10, r * 1.2); X.circle(p.x, p.y + 10, r * 1.2, S.dmg * 0.6 * g0.mul); }); } }); }));
};
CAST.roar = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.4; sfx('roar', 1.4); P.sqx = 1.2; P.sqy = 0.85;
  X.after(0.1, () => { for (let k = 0; k < 3 + X.tier; k++) C.later(k * 0.07, () => fx.wave(P.x, P.y, S.r * (1 + k * 0.08), pal, { w: 5, max: 0.5 })); X.circle(P.x, P.y, S.r, S.dmg); X.blast(P.x, P.y - 4, S.r * 0.8); ring(10 + X.tier * 4, (a) => fx.sparks(P.x + cos(a) * 20, P.y - 10 + sin(a) * 12, 3, 230, pal.x, { ang: a, arc: 0.2, flake: 0.7, g: 0 })); C.flash(0.05 + X.p * 0.06, '200,235,255'); X.shake(8); C.stop(0.05);
    X.sig((m, w, k) => X.after(0.25, () => rain(X, P.x, P.y, S.r * 1.25 * w, 0.9, 8 + X.tier * 4, (x, y, big) => { X.circle(x, y, big ? 24 : 17, S.dmg * 0.45 * m, { hold: 0.2, kb: 60 }); X.shake(1.5); }))); });
};
CAST.pound = (X) => {
  const { P, S, fx, pal, C } = X; P.attackT = 0.42; P.combo = 1; P.attackAng = DIR[P.dir]; P.sqx = 0.8; P.sqy = 1.25; X.cold = true; // (both arms, up and down)
  X.after(0.12, () => { const x = P.x, y = P.y; P.sqx = 1.35; P.sqy = 0.7; stomp(X, x, y, S.r, S.dmg); sfx('spell', 0.5);
    ring(S.n, (a) => { X.shoot({ x: x + cos(a) * 14, y: y - 8, ang: a, speed: 290, m: 0.5 * (S.dmg / 1.7), life: 0.5, glowR: 8 + X.tier * 2, look: streakLook(7 + X.tier * 2, pal.c, '#ffffff', 3), pierce: true, kb: 60, hold: 0, slow: 1 }); }); for (let q = 1; q <= 2 + (X.tier > 2); q++) fx.spikes(Array.from({ length: S.n }, (_, i) => { const a = (i / S.n) * TAU; return [x + cos(a) * S.r * 0.4 * q, y + sin(a) * S.r * 0.24 * q, 16 + X.tier * 5, q * 0.05]; }), pal, 0.8);
    X.sig((m, w, k) => { if (k) return; const t = X.S.sig.twice ? 5 : 2.6, r = S.r * w; fx.spikes(spikeRing(x, y, r, 16 + X.tier * 4, 26 + X.tier * 3), pal, t); field(X, x, y, r * 1.1, t, 0.3 * m); }); });
};
CAST.yetileap = (X) => X.jump(0.6, 48, (x, y) => { landing(X, x, y); X.fx.spikes(spikeRing(x, y, X.S.r, 12 + X.tier * 5, 24 + X.tier * 5), X.pal, 0.8); X.sig((m, w) => { ring(8, (a) => slide(X, x, y, a, 90 * w, 22 * w, X.S.dmg * 0.35 * m)); }); });
// snow pouring along the ground
const slide = (X, x0, y0, a, len, w, m, o = {}) => {
  const { fx, pal, C } = X, t = len / 230, once = new Set(), lumps = Array.from({ length: round(w * (0.5 + X.tier * 0.12)) }, () => [(R() - 0.5) * 2, R() * 0.35, 4 + R() * 7]); let d = 0;
  fx.add({ max: t + 0.25, draw: (ctx, cx, cy, u, e) => { const f = min(1, (1 - u) * 4), D = min(len, e.t * 230); for (const [s, b, r] of lumps) { const q = D - b * 60; if (q < 0) continue; const x = x0 - cx + cos(a) * q - sin(a) * s * w, y = y0 - cy + (sin(a) * q + cos(a) * s * w) * 0.8 - abs(sin(e.t * 14 + s * 5)) * 8; ctx.globalAlpha = f * 0.8; for (let k = -r; k <= r; k += 2) { const ww = Math.sqrt(r * r - k * k); ctx.fillStyle = k < 0 ? '#eaf6ff' : '#7fb4dd'; ctx.fillRect(round(x - ww), round(y - 6 + k), round(ww * 2), 2); } } ctx.globalAlpha = 1; },
    tick: (dt) => { d += dt; const D = min(len, d * 230), x = x0 + cos(a) * D, y = y0 + sin(a) * D * 0.9; if (D < len) { fx.sparks(x - sin(a) * (R() - 0.5) * w * 2, y + cos(a) * (R() - 0.5) * w, 2 + X.tier, 80, pal.x, { up: 40, flake: 0.4 }); if (X.circle(x, y, w, m, { once, ang: a, ...o })) X.shake(2); } } });
};
CAST.avalanche = (X) => {
  const { P, S, fx, pal, C } = X, a = X.ang; P.castT = 0.35; X.cold = true; sfx('thunder', 0.8); sfx('spell', 0.6); X.shake(4);
  slide(X, X.x, X.y, a, S.len, S.w, S.dmg); if (X.tier > 1) slide(X, X.x - sin(a) * 12, X.y, a, S.len * 0.9, S.w * 0.7, 0);
  for (let i = 0; i < 5; i++) C.later(i * 0.16, () => X.shake(4));
  X.after(S.len / 230, () => { const x = X.x + cos(a) * S.len, y = X.y + sin(a) * S.len * 0.9; X.blast(x, y, S.w); X.shake(5); sfx('boom', 0.9); X.sig((m, w) => { const r = S.w * 1.35 * w; X.circle(x, y, r, S.dmg * 0.8 * m, { hold: 1.2, kb: 0 }); fx.spikes(spikeRing(x, y, r, 14 + X.tier * 4, 22), pal, 1.3); fx.wave(x, y, r, pal, { w: 7 }); }); });
};
CAST.breath = (X) => {
  const { P, S, fx, pal, C } = X; X.cold = true; sfx('freeze', 1); sfx('spell', 0.6); let hit = 0;
  if (!X.ghost) { P.castT = S.dur; P.breathT = S.dur; }
  const aim = () => (X.ghost ? X.ang : P.dirAim ?? X.ang);
  fx.add({ max: S.dur, draw: (ctx, cx, cy, u, e) => { const a0 = aim(), f = min(1, u * 9, (1 - u) * 6); for (let k = 0; k < 90 + X.tier * 40; k++) { const h = (k * 0.618 + e.t * 2.4) % 1, a = a0 + (((k * 0.377) % 1) - 0.5) * 2 * S.half * (0.5 + h * 0.6), d = 12 + h * S.r; ctx.globalAlpha = f * (1 - h) * 0.9; ctx.fillStyle = k % 3 ? pal.c : '#ffffff'; const w = 1 + round(h * (4 + X.tier)); ctx.fillRect(round(P.x - cx + cos(a) * d - w / 2), round(P.y - 14 - cy + sin(a) * d * 0.85 - w / 2), w, w); } ctx.globalAlpha = 1; }, tick: () => { const a = aim() + (R() - 0.5) * 2 * S.half; fx.sparks(P.x + cos(aim()) * 12, P.y - 14, 1 + X.tier, 210, pal.x, { ang: a, arc: 0.1, flake: 0.7, g: 0, drag: 1, life: 0.6 }); } });
  const n = round(S.dur / 0.15); for (let i = 0; i < n; i++) X.after(i * 0.15 + 0.05, () => { if (X.arc(P.x, P.y - 12, aim(), S.r, S.half, S.dmg, { hold: i > n * 0.45 ? S.hold : 0, slow: 1.4, kb: 20 }) && !hit++) sfx('freeze', 0.6); if (i % 3 === 0) fx.light(P.x + cos(aim()) * S.r * 0.6, P.y + sin(aim()) * S.r * 0.5, S.r, 0.5, true, X.pal.c);
    X.sig((m, w, k) => { if (k || X.ghost) return; for (const q of C.proj) if (q.team === 'enemy' && hypot(q.x - P.x, q.y - P.y) < S.r * w && abs(atan2(sin(atan2(q.y - P.y + 14, q.x - P.x) - aim()), cos(atan2(q.y - P.y + 14, q.x - P.x) - aim()))) < S.half * w + 0.2) { q.life = 0; fx.sparks(q.x, q.y, 8, 60, pal.x, { flake: 0.8 }); X.circle(q.x, q.y + 10, 24, 0.4 * m, { hold: 0, noheal: true }); } }); });
};

/* ---- the Evil Snowman ---- */
const carrotLook = (z) => (ctx, x, y, p) => { const a = atan2(p.vy, p.vx), c = cos(a), s = sin(a); for (let i = -6; i <= 6; i++) { const w = max(1, round((6 - i) * 0.35 * z)); ctx.fillStyle = i % 4 === 0 ? '#c4621a' : '#ff9a3c'; ctx.fillRect(round(x + c * i * z * 0.8 - w / 2), round(y + s * i * z * 0.8 - w / 2), w + 1, w + 1); } ctx.fillStyle = '#5bd06a'; for (const o of [-0.4, 0, 0.4]) for (let i = 0; i < 4; i++) ctx.fillRect(round(x - cos(a + o) * (6 * z * 0.8 + i)), round(y - sin(a + o) * (6 * z * 0.8 + i)), 1, 1); };
CAST.carrots = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.3; sfx('swing', 1.2); sfx('spell', 0.5); fx.slash(P.x, P.y - 14, X.ang, 0.7, 26 + X.tier * 5, pal);
  fan(X, S.n, 0.5 / Math.sqrt(S.n), (a) => X.shoot({ ang: a, speed: 340, m: S.dmg, life: S.len / 340, pierce: true, glowR: 9 + X.tier * 2, trail: 0.9, look: carrotLook(1 + X.tier * 0.15), end: (p) => X.sig((m, w, k) => { const x = p.x, y = p.y + 12; if (!k) fx.add({ max: X.S.sig.twice ? 1.3 : 0.7, draw: (ctx, cx, cy, u, e) => { const h = min(1, u * 5) * 12; ctx.fillStyle = '#5bd06a'; for (const o of [-1, 0, 1]) for (let i = 0; i < h; i++) ctx.fillRect(round(x - cx + o * i * 0.4 + sin(e.t * 9) * 1), round(y - cy - i), 2, 1); ctx.fillStyle = '#ff9a3c'; ctx.fillRect(round(x - cx) - 2, round(y - cy) - 2, 5, 3); } }); X.after(0.65, () => { const r = 32 * w; fx.blast(x, y, r, pal, X.p, min(2, X.tier), { small: true, cold: false }); X.circle(x, y, r, 0.55 * m, { kb: 90 }); X.shake(1.5); sfx('pop', 0.6); }); }, 0.6) }));
};
CAST.snowlings = (X) => helper(X, 'snowling', (h, X) => X.sig((m, w) => { const t = X.C.nearest(h.x, h.y - 10, 200); if (!t) return; X.shoot({ x: h.x, y: h.y - 16, ang: atan2(t.y - 10 - (h.y - 16), t.x - h.x), speed: 230, m: X.S.dmg * 1.5 * m, size: 9, glowR: 16, trail: 1, look: orbLook('#ffffff', '#9fdcff'), end: (p) => { const r = 40 * w; X.blast(p.x, p.y + 10, r, { small: true }); X.circle(p.x, p.y + 10, r, X.S.dmg * m, { hold: 0.9, frost: true }); sfx('freeze', 0.5); } }); }));
CAST.crown = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.4; X.cold = true; sfx('freeze', 1.2); sfx('spell', 0.7);
  fx.spirit(X.ab.icon, 0, 0, pal, 0.9, (u) => [0, -44 - 12 * min(1, u * 3), 2.6 + X.tier * 0.7, 0], { follow: P });
  X.after(0.12, () => { const x = P.x, y = P.y; X.circle(x, y, S.r, S.dmg); X.blast(x, y, S.r); fx.spikes(spikeRing(x, y, S.r * 0.7, 12 + X.tier * 5, 24 + X.tier * 5), pal, 1); X.shake(4); C.stop(0.05); C.flash(0.05 + X.p * 0.06, '200,235,255');
    ring(S.n, (a, i) => C.later((i % 3) * 0.05, () => X.shoot({ x: P.x + cos(a) * 12, y: P.y - 14 + sin(a) * 8, ang: a, speed: 270, m: 0.45 * (S.dmg / 1.4), life: 0.7, glowR: 8 + X.tier * 2, look: streakLook(8 + X.tier * 2, pal.c, '#ffffff', 3), hold: 0, slow: 1.4, kb: 50 })));
    X.sig((m, w, k) => { if (k) return; const t = X.S.sig.twice ? 8 : 4; fx.orbit(P, 6 + X.tier, 34 * w, pal, t, { sp: 5 }); for (let q = 0; q < t / 0.35; q++) X.after(q * 0.35 + 0.2, () => X.circle(P.x, P.y, 40 * w, 0.32 * m, { kb: 60, hold: 0, slow: 1, noheal: true })); }); });
};
CAST.melt = (X) => {
  const { P, S, fx, pal, C } = X, once = new Set(), path = []; X.cold = true; sfx('freeze', 0.8); sfx('dash', 1.1); if (!X.ghost) P.meltT = 0.3 * S.move + 0.08;
  X.blast(X.x, X.y, 26 + X.tier * 5, { small: true });
  X.ride(0.28 * S.move, 470, () => { path.push([P.x, P.y]); if (X.circle(P.x, P.y, S.len, S.dmg, { once, slow: 1.6, hold: S.hold, noheal: true })) X.shake(2); fx.scorch(P.x, P.y, S.len * 0.7, pal, 1.6); fx.sparks(P.x, P.y - 3, 4 + X.tier * 2, 70, pal.x, { up: 40, flake: 0.5 }); fx.light(P.x, P.y, 40, 0.4, true, X.pal.c); }, () => {
    if (S.heal) X.heal(S.heal); X.blast(P.x, P.y, 36 + X.tier * 8); X.circle(P.x, P.y, 40 + X.tier * 8, S.dmg * 0.6); fx.spikes(spikeRing(P.x, P.y, 30, 8 + X.tier * 3, 18), pal, 0.6); sfx('shatter', 0.7);
    X.sig((m, w, k) => { if (k) return; const t = X.S.sig.twice ? 5 : 2.6; for (let i = 0; i < path.length; i += 4) field(X, ...path[i], 24 * w, t, 0.26 * m, { hit: { slow: 1.6 } }); });
  });
};
CAST.hat = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.3; sfx('swing', 1); sfx('spell', 0.6);
  let [tx, ty] = X.near(S.len * S.move); const x0 = X.x, y0 = X.y, t = 0.26;
  if (!X.ghost) for (let k = 0; k < 14 && X.world.hitBox(tx, ty, 5, 3); k++) { tx += (x0 - tx) * 0.15; ty += (y0 - ty) * 0.15; }
  fx.add({ max: t, draw: (ctx, cx, cy, u, e) => { const x = x0 + (tx - x0) * u, y = y0 - 26 + (ty - 8 - y0 + 26) * u - sin(u * PI) * 22, z = 1.8 + X.tier * 0.3; ctx.save(); ctx.translate(round(x - cx), round(y - cy)); ctx.rotate(e.t * 26); ctx.drawImage(iconArt(X.ab.icon), -7.5 * z, -7.5 * z, 15 * z, 15 * z); ctx.restore(); fx.sparks(x, y, 2 + X.tier, 40, pal.x); } });
  X.line(x0, y0 - 12, atan2(ty - y0, tx - x0), hypot(tx - x0, ty - y0), 14, S.dmg * 0.6);
  X.after(t, () => {
    fx.sparks(P.x, P.y - 12, 20 + X.tier * 8, 90, pal.x, { flake: 0.4 }); fx.pillar(P.x, P.y, 12, 90, pal, 0.35); fx.streak(x0, y0 - 14, tx, ty - 14, 10 + X.tier * 3, pal, 0.35);
    if (!X.ghost) { P.x = tx; P.y = ty; P.vx = P.vy = 0; P.invuln = max(P.invuln, 0.35 + (S.iframe || 0)); if (S.burst) P.burstT = S.burst; }
    X.circle(tx, ty, S.r, S.dmg); X.blast(tx, ty, S.r); X.shake(4); C.stop(0.04); sfx('boom', 0.8); sfx('magic', 1);
    X.sig((m, w, k) => X.after(0.5, () => { const r = S.r * 1.1 * w; X.blast(x0, y0, r); X.circle(x0, y0, r, S.dmg * 0.9 * m, { hold: 0.5 }); fx.spikes(spikeRing(x0, y0, r, 10 + X.tier * 3, 18), PALS.frost, 0.7); sfx('shatter', 0.9); }), 0.4);
  });
};
CAST.fort = (X) => {
  const { P, S, fx, pal, C } = X; sfx('land', 1.2); sfx('spell', 0.6); X.cold = true; const x = X.x, y = X.y, n = 14 + X.tier * 3;
  if (S.heal) X.heal(S.heal); X.circle(x, y, S.r * 1.6, S.dmg, { kb: 260 }); fx.wave(x, y, S.r * 1.7, pal); X.shake(3);
  C.groundFx.push({ t: S.dur, max: S.dur, draw: (ctx, cx, cy, tt, g) => { const u = 1 - g.t / g.max, up = min(1, u * 14) * min(1, (1 - u) * 9); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, px = x - cx + cos(a) * S.r, py = y - cy + sin(a) * S.r * 0.62, h = round(14 * up); ctx.fillStyle = '#7f9fc4'; ctx.fillRect(round(px) - 6, round(py) - h + 2, 12, h); ctx.fillStyle = '#dfeefb'; ctx.fillRect(round(px) - 6, round(py) - h, 12, max(1, h - 3)); ctx.fillStyle = '#ffffff'; ctx.fillRect(round(px) - 6, round(py) - h, 12, 2); } } });
  fx.sigil(x, y, S.r * 1.2, X.ab, X.mask, S.dur); fx.light(x, y, S.r * 2.4, S.dur, true, X.pal.c);
  if (!X.ghost) { C.walls.push({ dome: [x, y, S.r], t: S.dur }); P.shield = max(P.shield, S.absorb * (1 + 0.04 * P.level)); P.shieldT = S.dur; P.shieldPal = pal; }
  X.sig((m, w, k) => { const s = X.S.sig, step = s.twice ? 0.35 : 0.6; if (k) return; for (let q = 0; q < S.dur / step; q++) X.after(q * step + 0.2, () => ring(6, (a) => X.shoot({ x: x + cos(a) * S.r, y: y - 12 + sin(a) * S.r * 0.6, ang: a, speed: 260, m: S.dmg * m, life: 0.6 * w, glowR: 8 + X.tier * 2, size: 5, look: orbLook('#ffffff', pal.c), hold: 0, slow: 0.8 }), q * 0.35)); });
  X.after(S.dur, () => { X.blast(x, y, S.r * 1.2); X.circle(x, y, S.r * 1.6, S.dmg * 2); sfx('shatter', 0.7); });
};

/* ---- for everyone ---- */
CAST.cocoa = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.3; sfx('drink'); sfx('spell', 0.5);
  X.spirit(0, 0, pal, 1, (u) => [0, -46 - u * 10, 2.4 + X.tier * 0.4, sin(u * 12) * 0.12], { follow: P }); fx.orbit(P, 2 + X.tier, 18, pal, S.dur, { sp: 3 }); fx.sigil(P.x, P.y, 30 + X.tier * 7, X.ab, X.mask, S.dur, { follow: P });
  const n = round(S.dur / 0.5); for (let i = 0; i < n; i++) X.after(0.25 + i * 0.5, () => { X.heal(S.heal / n); fx.motes(P.x, P.y - 8, 4 + X.tier * 3, 14, pal.x, { up: 46, flake: 0.2 }); });
  X.sig((m, w) => { const r = S.r * 1.25 * w; X.circle(P.x, P.y, r, 1.6 * m, { kb: 220, hold: 0.3, noheal: true }); X.blast(P.x, P.y, r, { cold: false }); X.shake(3); sfx('boom', 0.5); }, 1.2);
};
CAST.startop = (X) => {
  const { P, S, fx, pal, C } = X, [x, y] = X.near(170); P.castT = 0.35; sfx('spell', 1);
  fx.streak(x + 60, y - 230, x, y - 20, 12 + X.tier * 3, pal, 0.35);
  X.after(0.22, () => {
    X.blast(x, y, S.r * 0.8); sfx('bell', 0.8); X.shake(3); fx.sigil(x, y, S.r, X.ab, X.mask, S.dur, { spin: 2.4 }); fx.light(x, y - 24, S.r * 2.4, S.dur, true, X.pal.c);
    X.sig((m, w) => { X.circle(x, y, S.r * w, 2.4 * m, { hold: 0.6, kb: 240 }); X.blast(x, y, S.r * 1.1 * w); C.flash(0.08, '255,250,210'); X.shake(5); sfx('boom', 1); }, 0.5);
    fx.add({ max: S.dur, draw: (ctx, cx, cy, u, e) => { const f = min(1, u * 9, (1 - u) * 6), X0 = x - cx, Y = y - cy - 30 - sin(e.t * 2) * 4, n = 6 + X.tier; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + e.t * 0.7, L = (22 + X.tier * 7) * (0.75 + 0.25 * sin(e.t * 5 + i * 2)); for (let k = 0; k < L; k += 2) { ctx.globalAlpha = f * (1 - k / L); ctx.fillStyle = k < L * 0.4 ? '#ffffff' : pal.c; const w = k < 8 ? 3 : 2; ctx.fillRect(round(X0 + cos(a) * k), round(Y + sin(a) * k), w, w); } } ctx.drawImage(iconArt(X.ab.icon), round(X0 - 15), round(Y - 15), 30, 30); for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU - e.t; ctx.globalAlpha = f * 0.7; ctx.fillStyle = i % 3 ? pal.c : '#ffffff'; ctx.fillRect(round(X0 + cos(a) * S.r), round(y - cy + sin(a) * S.r * 0.6), 2, 2); } ctx.globalAlpha = 1; }, tick: () => { if (R() < 0.3 + X.p * 0.4) fx.motes(x, y, 1, S.r, pal.x); } });
    for (let i = 0; i < S.dur / 0.5; i++) X.after(0.3 + i * 0.5, () => { X.circle(x, y, S.r, S.dmg, { kb: 0, noheal: true, hold: 0 }); if (X.ghost) return; if (hypot(P.x - x, P.y - y) < S.r) { X.heal(S.heal); P.songT = max(P.songT || 0, 0.8); } X.C.aid && X.C.aid({ x, y, r: S.r, heal: S.heal, song: 0.8 }); });
    X.after(S.dur, () => X.blast(x, y, S.r * 0.7));
  });
};
CAST.sled = (X) => {
  const { P, S, fx, pal, C } = X, hits = new Map(); let d = 0, drop = 0; X.S.steer = true; sfx('dash', 1.4); sfx('bell', 0.7);
  fx.add({ max: S.dur, draw: (ctx, cx, cy, u, e) => { const a = P.run?.a ?? X.moveAng, z = 2.5 + X.tier * 0.2; ctx.save(); ctx.translate(round(P.x - cx), round(P.y - cy + 1)); ctx.scale(cos(a) < 0 ? -1 : 1, 1); ctx.globalAlpha = min(1, (1 - u) * 8); ctx.drawImage(iconArt(X.ab.icon), -7.5 * z, -9 * z, 15 * z, 15 * z); ctx.restore(); ctx.globalAlpha = 1; } });
  X.ride(S.dur, 300 * S.move, (dt) => { d += dt; drop += dt; const a = P.run?.a ?? X.moveAng; for (const e of X.foes((e) => hypot(e.x - P.x, e.y - P.y) < S.w + 12 && !((hits.get(e) || -9) > d - 0.5))) { hits.set(e, d); X.strike(e, S.dmg, a + (R() - 0.5)); X.landed(1); X.shake(3); C.stop(0.025); fx.wave(e.x, e.y, 26, pal); fx.sparks(e.x, bodyY(e), 14 + X.tier * 5, 130, pal.x); }
    fx.sparks(P.x - cos(a) * 14, P.y, 4 + X.tier * 2, 90, pal.x, { ang: a + PI, arc: 1.1, up: 30, flake: 0.4 }); fx.light(P.x, P.y - 6, 46, 0.2, true, X.pal.c); fx.scorch(P.x - cos(a) * 10, P.y - sin(a) * 8, 6, pal, 0.7);
    if (X.S.sig && drop > (X.S.sig.twice ? 0.16 : 0.3)) { drop = 0; const s = X.S.sig, x = P.x, y = P.y; fx.add({ max: 0.6, draw: (ctx, cx, cy, u) => { const h = sin(min(1, u * 1.6) * PI) * 16; ctx.drawImage(iconArt(AB.decoy.icon), round(x - cx - 8), round(y - cy - 14 - h), 16, 16); } }); X.after(0.6, () => { const r = 34 * s.wide; fx.blast(x, y, r, PALS.toy, X.p, min(2, X.tier), { small: true, cold: false }); X.circle(x, y, r, S.dmg * 0.5 * s.mul, { kb: 120 }); sfx('pop', 0.7); }); }
  }, () => { X.blast(P.x, P.y, 38 + X.tier * 8); X.circle(P.x, P.y, 42 + X.tier * 8, S.dmg * 0.8); X.shake(4); sfx('crash', 0.5); });
};
CAST.wrap = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.3; sfx('swing', 0.9); sfx('spell', 0.5);
  const tie = (e, m, left, seen) => { if (X.ghost || !e || e.dead) return; seen.add(e); X.strike(e, m, 0, { kb: 0 }); X.landed(1); const t = S.hold * (e.boss ? 0.25 : 1), z = (e.boss || e.T.big ? 3.4 : 2) + X.tier * 0.15; fx.wave(e.x, e.y, S.r, pal); fx.sparks(e.x, bodyY(e), 16 + X.tier * 6, 100, pal.x); sfx('coin', 0.6);
    fx.add({ max: t, draw: (ctx, cx, cy, u, q) => { if (e.dead) return; const s = z * (min(1, u * 9)), wob = u > 0.75 ? sin(q.t * 50) * 2 : 0; ctx.drawImage(iconArt(X.ab.icon), round(e.x - cx - 7.5 * s + wob), round(e.y - cy - 13.5 * s), round(15 * s), round(15 * s)); }, tick: () => { if (R() < 0.3) fx.motes(e.x, e.y, 1, 14, pal.x); } });
    X.after(t, () => { const x = e.x, y = e.y; fx.blast(x, y, S.r, pal, X.p, X.tier, { cold: false }); X.sig((q, w) => { const r = S.r * 1.7 * w; fx.blast(x, y, r, pal, X.p, max(1, X.tier), { cold: false }); X.circle(x, y, r, S.dmg * 1.2 * q, { hold: 0.2, kb: 200 }); X.shake(4); sfx('boom', 0.8); }); if (!e.boss && !e.object && R() < 0.35) C.pickups.push({ x, y: y + 2, z: 10, vz: 80, t: 0 }); });
    if (left > 0) X.after(0.14, () => { const n = C.enemies.filter((o) => !o.dead && !o.object && !seen.has(o) && hypot(o.x - e.x, o.y - e.y) < 140).sort((a, b) => hypot(a.x - e.x, a.y - e.y) - hypot(b.x - e.x, b.y - e.y))[0]; if (n) { fx.zap(e.x, bodyY(e), n.x, bodyY(n), PALS.pepper, 0.35, 3); tie(n, S.nofade ? m : m * 0.8, left - 1, seen); } }); };
  X.shoot({ ang: X.ang, speed: 380, m: 0, life: S.len / 380, size: 6, glowR: 14, trail: 1, straight: true, kb: 0, hold: 0, look: turnLook(() => iconArt(X.ab.icon), 1), hit: (e, p) => { p.life = 0; p.leapt = true; tie(e, S.dmg, S.chain, new Set()); } });
};
CAST.barrage = (X) => {
  const { P, S, fx, pal, C } = X; X.cold = true; sfx('spell', 0.6); if (!X.ghost) P.castT = 0.07 * S.n + 0.1;
  for (let i = 0; i < S.n; i++) X.after(i * max(0.035, 0.085 - i * 0.004), () => { const a = X.ang + (R() - 0.5) * 0.34; sfx('swing', 0.5); X.shoot({ ang: a, speed: 400, m: S.dmg, life: S.len / 400, size: 5 + (X.tier > 2), glowR: 9 + X.tier * 2, trail: 0.8, look: orbLook('#ffffff', '#bfe9ff'), end: (p) => { fx.wave(p.x, p.y + 10, 14 + X.tier * 3, pal, { w: 3, max: 0.25 }); fx.sparks(p.x, p.y, 5 + X.tier * 2, 70, pal.x, { flake: 0.4 }); if (X.tier > 1) X.circle(p.x, p.y + 10, 16 + X.tier * 3, S.dmg * 0.3, { kb: 30, noheal: true }); } }); });
  X.after(S.n * 0.065 + 0.12, () => X.sig((m, w) => { sfx('swing', 1.4); X.shoot({ ang: X.ang, speed: 260, m: S.dmg * 4 * m, life: S.len / 260, size: 22 * w, rad: 12, glowR: 30, trail: 1.4, pierce: true, look: orbLook('#ffffff', '#dff2ff'), hit: () => { C.stop(0.04); X.shake(3); }, end: (p) => { const r = 58 * w; X.blast(p.x, p.y + 12, r); X.circle(p.x, p.y + 12, r, S.dmg * 3 * m, { kb: 240, hold: 0.4 }); X.shake(6); sfx('boom', 1); } }); }, 0.3));
};
CAST.carol = (X) => {
  const { P, S, fx, pal, C } = X; P.castT = 0.4;
  const verse = (m, w, k) => { sfx('carol', 1); const r = S.r * w; X.circle(P.x, P.y, r, S.dmg * m, { kb: 160 }); for (let q = 0; q < 3 + (X.tier > 1); q++) C.later(q * 0.12, () => fx.wave(P.x, P.y, r * (0.7 + q * 0.15), pal, { w: 5, max: 0.6 })); X.blast(P.x, P.y, r * 0.6, { cold: false }); ring(5 + X.tier * 2, (a, i) => fx.spirit(X.ab.icon, P.x + cos(a) * 24, P.y - 16 + sin(a) * 14, { ...pal, c: PALS.toy.x[i % 4] }, 1.3, (u) => [cos(a) * r * 0.6 * u, sin(a) * r * 0.3 * u - 40 * u + sin(u * 12 + i) * 5, 1.2 + X.tier * 0.15, sin(u * 8) * 0.3])); if (S.heal) X.heal(S.heal); };
  X.after(0.1, () => verse(1, 1)); if (S.sig) { const s = S.sig; for (let i = 1; i <= (s.twice ? 4 : 2); i++) X.after((S.dur * i) / (s.twice ? 5 : 3), () => verse(0.8 * s.mul, s.wide)); }
  if (!X.ghost) { P.songT = max(P.songT || 0, S.dur); X.aid(S.r * 1.5, { song: S.dur }); } fx.orbit(P, 3 + X.tier, 24, pal, S.dur, { sp: 2.6 }); fx.sigil(P.x, P.y, 22 + X.tier * 3, X.ab, X.mask, S.dur, { follow: P, spin: 3 });
};
