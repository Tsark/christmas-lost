// Companions with a mind of their own: the Dire Wolf's pack and the Lost Boy's toys. They live in
// combat.sentries beside the snowmen and soldiers (so foes can hurt them and they follow the hero through
// doors), but each has a think() instead of standing guard. Also: how any companion is drawn, so that
// friends' companions can be shown on your screen too (mp.js sends where they are).
import { bodyDist, bodyY } from './combat.js';
import { PALS } from './abilities.js';
import { sfx } from './audio.js';
const { cos, sin, atan2, hypot, min, max, round, abs, PI } = Math, R = Math.random, TAU = PI * 2;

/* ---- drawing ---- */
export const LOOKS = ['snowman', 'soldier', 'snowling', 'wolf0', 'wolf1', 'wolf2', 'oldgrey', 'bear', 'tin', 'mitten', 'music'];
// q: { look, x, y, left, moving, anim, z, big, sit, flash, glow }
export function drawFriend(ctx, art, q, cx, cy) {
  const F = art.friends[q.look], sx = round(q.x - cx), sy = round(q.y - cy), sh = art.shadowS;
  if (!F) { // a snowman, a snowling or a toy soldier
    const img = art[q.look === 'soldier' ? 'soldier' : 'snowman'], hop = q.moving ? round(abs(sin(q.anim)) * 3) : 0;
    ctx.drawImage(sh, sx - 8, sy - 3); if (q.flash > 0) ctx.globalAlpha = 0.5; ctx.drawImage(img, sx - (img.width >> 1), sy - img.height + 1 - hop); ctx.globalAlpha = 1;
    return img.height;
  }
  const dir = q.left ? 'left' : 'right', wolf = !!F.sit, img = q.sit && wolf && !q.moving ? F.sit[dir][0] : F[dir][wolf ? (q.moving ? Math.floor(q.anim) % 4 : 1) : Math.floor(q.anim) % 2], k = q.big || 1, w = round(img.width * k), h = round(img.height * k), z = round(q.z || 0);
  ctx.drawImage(sh, sx - (wolf ? 12 : 7), sy - 3, wolf ? 24 : 14, sh.height);
  if (q.flash > 0) ctx.globalAlpha = 0.5;
  ctx.drawImage(img, sx - (w >> 1), sy - h + 2 - z, w, h); ctx.globalAlpha = 1;
  if (q.glow) { ctx.fillStyle = q.glow; for (let i = 0; i < 4; i++) { const a = q.anim * 0.9 + i * 1.57; ctx.fillRect(round(sx + cos(a) * 11), round(sy - 9 - z + sin(a) * 5), 2, 2); } }
  return h + z;
}
// how a friend's plain shots look (their game only sends the kind)
export const starShot = (big) => (ctx, x, y, p) => {
  const t = p.age * 7, s = big ? 5 : 3; ctx.fillStyle = '#ffe9b8';
  ctx.fillRect(x - s, y, s * 2 + 1, 1); ctx.fillRect(x, y - s, 1, s * 2 + 1); const q = 1 + (sin(t) > 0); ctx.fillRect(x - q, y - q, 1, 1); ctx.fillRect(x + q, y + q, 1, 1); ctx.fillRect(x - q, y + q, 1, 1); ctx.fillRect(x + q, y - q, 1, 1);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 3, 3);
};
export const arrowShot = (glow) => (ctx, x, y, p) => {
  const a = atan2(p.vy, p.vx), c = cos(a), s = sin(a), dot = (i, col, w = 1) => { ctx.fillStyle = col; ctx.fillRect(round(x + c * i) - (w >> 1), round(y + s * i) - (w >> 1), w, w); };
  for (let i = -8; i <= 4; i++) dot(i, '#a87a4c'); dot(5, glow || '#e8eef6', 2); dot(7, '#ffffff'); for (const i of [-8, -7, -9]) { ctx.fillStyle = i === -8 ? '#b8443c' : '#f5f1ea'; ctx.fillRect(round(x + c * i - s), round(y + s * i + c), 1, 1); ctx.fillRect(round(x + c * i + s), round(y + s * i - c), 1, 1); }
};
export const SHOTS = { star: starShot(false), wish: starShot(true), shaft: arrowShot(null) };

/* ---- getting about ---- */
function walk(s, gx, gy, sp, dt, C) {
  const dx = gx - s.x, dy = gy - s.y, L = hypot(dx, dy);
  if (L < 2) { s.moving = false; return L; }
  const v = min(sp, L * 8) * dt, nx = s.x + (dx / L) * v, ny = s.y + (dy / L) * v, w = C.world, x0 = s.x, y0 = s.y;
  if (!w.blocked(nx, s.y)) s.x = nx; if (!w.blocked(s.x, ny)) s.y = ny;
  if (s.x === x0 && s.y === y0) { const q = s.side || 1; if (!w.blocked(s.x - (dy / L) * v * q, s.y + (dx / L) * v * q)) { s.x -= (dy / L) * v * q; s.y += (dx / L) * v * q; } else s.side = -q; } // round whatever is in the way
  s.moving = v / dt > 14; if (s.moving) { s.anim += dt * min(16, sp / 13); if (abs(dx) > 3) s.left = dx < 0; }
  return L;
}
function follow(s, dt, P, C, sp, gap) {
  const back = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] }[P.dir] || [0, 1], n = s.k, side = (n % 2 ? -1 : 1) * (12 + (n >> 1) * 16) * (n ? 1 : 0.9);
  const gx = P.x + back[0] * (gap + (n >> 1) * 12) + (back[0] ? 0 : side), gy = P.y + back[1] * gap * 0.7 + (back[0] ? side * 0.8 : 0) + 4, L = hypot(gx - s.x, gy - s.y);
  if (L > 330) { C.fx.motes(s.x, s.y, 8, 12, s.X.pal.x); s.x = gx; s.y = gy; C.fx.motes(gx, gy, 10, 14, s.X.pal.x); }
  else if (L > (s.moving ? 6 : 16)) walk(s, gx, gy, L > 70 ? sp * 1.35 : max(70, min(sp, hypot(P.vx, P.vy) + 30)), dt, C); else s.moving = false;
  s.rest = s.moving || P.moving ? 0 : (s.rest || 0) + dt; s.sit = s.rest > 1.6; if (s.sit) s.left = P.x < s.x;
}
// the foe this one should go for: near the hero, and not already someone else's
function quarry(s, P, C, reach) {
  let best = null, bd = 1e9;
  for (const e of C.enemies) {
    if (e.dead || e.object || e.untargetable) continue;
    if (hypot(e.x - P.x, e.y - P.y) > reach + (e.boss ? 60 : 0)) continue;
    if (e.enc && (e.state === 'idle' || e.state === 'return') && hypot(e.x - P.x, e.y - P.y) > 130) continue; // (they don't start fights for you)
    const d = hypot(e.x - s.x, e.y - s.y) + (C.sentries.some((o) => o !== s && o.aim === e) ? 70 : 0) - (P.quarry === e ? 60 : 0);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
const add = (C, P, X, o) => { const S = X.S, hp = round((S.hhp + P.maxHp * 0.25) * (o.hpM || 1) * (1 + P.pas('hhp')) * (1 + 0.05 * (P.level || 1))); const s = { hp, maxHp: hp, cd: 0.2 + R() * 0.4, f: (o.f || 1) * (1 + P.pas('hdmg')), X, tier: X.tier, shots: 0, anim: R() * 4, flash: 0, moving: false, z: 0, k: C.sentries.length, side: R() < 0.5 ? 1 : -1, ...o }; C.sentries.push(s); return s; };

const taunt = (s, e, t) => { if (e.boss || e.object || e.tauntT > 0.2) return; e.taunt = s; e.tauntT = t; };

/* ---- the pack ---- */
export const wolves = (C) => C.sentries.filter((s) => s.wolf && s.hp > 0);
export function addPack(X, C) {
  const { P, S } = X, sg = S.sig; C.sentries = C.sentries.filter((s) => !s.wolf); P.fallen = [];
  for (let i = 0; i < min(3, S.n); i++) {
    const grey = !!sg && i < (sg.twice ? 2 : 1), a = PI * (0.25 + i * 0.75);
    add(C, P, X, { wolf: true, look: grey ? 'oldgrey' : 'wolf' + (i % 3), grey, x: X.x + cos(a) * 26, y: X.y + sin(a) * 16, f: grey ? 1 + 0.6 * sg.mul : 1, hpM: grey ? 1.5 * sg.wide : 1, born: 0.55 + i * 0.12, think: wolfThink });
  }
  C.sentries.forEach((s, i) => { s.k = i; });
}
function bite(s, e, P, C, m = 1) {
  const X = s.X, S = X.S, a = atan2(bodyY(e) - (s.y - 8), e.x - s.x), pal = X.pal;
  X.strike(e, S.dmg * s.f * m, a, { hold: 0, kb: s.grey ? 90 : 40, slow: S.pierce ? 1.2 : 0, by: 'wolf' });
  taunt(s, e, 1.5);
  C.fx.slash(e.x, bodyY(e) + 2, a, 0.7, s.grey ? 17 : 12, pal, 0.2); C.fx.sparks(e.x, bodyY(e), 4 + s.tier, 60, pal.x);
  if (s.grey) { const w = 24 * X.S.sig.wide; for (const o of C.enemies) if (o !== e && !o.dead && !o.object && bodyDist(o, e.x, e.y - 8) < w) X.strike(o, S.dmg * s.f * 0.5, a, { hold: 0, kb: 40, by: 'wolf' }); }
  if (S.heal && !e.object) { X.healed = true; P.hp = min(P.maxHp, P.hp + P.maxHp * S.heal * 0.06); s.hp = min(s.maxHp, s.hp + s.maxHp * S.heal * 0.5); if (S.share && (s.gave = (s.gave || 0) + 1) % 8 === 0) X.aid(110, { heal: S.heal * 0.3 }); }
  sfx('hit', 0.25);
}
function wolfThink(s, dt, P, C) {
  if (s.born > 0) { s.born -= dt; if (s.born <= 0) C.fx.sparks(s.x, s.y - 8, 12, 70, s.X.pal.x, { up: 40, flake: 0.5 }); return; }
  const S = s.X.S, wild = P.howlT > 0, sp = (wild ? 230 : 180) * (s.grey ? 0.92 : 1), reach = (S.len || 190) * (S.homing ? 1.35 : 1);
  s.big = (s.big || 1) + ((wild ? 1.28 : 1) - (s.big || 1)) * min(1, dt * 6); s.glow = wild ? s.X.pal.hi : s.tier > 2 ? s.X.pal.c : null;
  // in the air, on the way to a throat
  if (s.jump) { const j = s.jump, u = min(1, (j.t += dt) / j.d); if (!j.e.dead) { j.tx = j.e.x - cos(j.a) * 11; j.ty = j.e.y - sin(j.a) * 7; } s.x = j.x + (j.tx - j.x) * u; s.y = j.y + (j.ty - j.y) * u; s.z = sin(u * PI) * 11; s.moving = true; if (u >= 1) { s.z = 0; s.jump = null; if (!j.e.dead) bite(s, j.e, P, C, (wild ? 1 + 0.35 * (P.howlM || 1) : 1) * (j.m || 1)); s.back = 0.22 + R() * 0.2; s.side = R() < 0.5 ? 1 : -1; } return; }
  s.cd -= dt * (wild ? 1.25 : 1); if ((s.look2 = (s.look2 || 0) - dt) <= 0 || (s.aim && s.aim.dead)) { s.look2 = 0.35; s.aim = quarry(s, P, C, reach); }
  const e = s.aim;
  if (!e || hypot(s.x - P.x, s.y - P.y) > 330) { follow(s, dt, P, C, 165, 26); return; }
  s.sit = false; s.rest = 0;
  const d = bodyDist(e, s.x, s.y - 8), a = atan2(e.y - s.y, e.x - s.x), wide = e.boss || e.object || e.T.big ? 26 : 14;
  if (s.back > 0) { s.back -= dt; const g = a + PI + s.side * 0.9; walk(s, s.x + cos(g) * 40, s.y + sin(g) * 30, sp * 0.7, dt, C); s.left = e.x < s.x; return; } // away, and round
  if (d < 44 && s.cd <= 0) { s.cd = 0.85 * (S.eager || 1); s.left = e.x < s.x; s.jump = { x: s.x, y: s.y, tx: e.x, ty: e.y, a, e, t: 0, d: 0.17 }; return; }
  if (d > wide + 8) walk(s, e.x - cos(a) * wide, e.y - sin(a) * wide * 0.7, sp, dt, C); else { const g = a + s.side * 1.4; walk(s, s.x + cos(g) * 20, s.y + sin(g) * 14, 60, dt, C); s.left = e.x < s.x; }
}
// every wolf springs at once (Upheaval's Snapped Up, Rag Doll's Fetch)
export function pounceOn(s, e, m = 1) { if (s.jump || s.born > 0) return; s.jump = { x: s.x, y: s.y, tx: e.x, ty: e.y, a: atan2(e.y - s.y, e.x - s.x), e, t: 0, d: 0.2, m }; }

/* ---- the lost toys ---- */
export function addToys(X, C) {
  const { P, S } = X, sg = S.sig; C.sentries = C.sentries.filter((s) => !s.toy);
  const kinds = ['bear', 'tin', 'mitten', ...(S.twin ? ['bear'] : []), ...(sg ? ['music'] : [])];
  kinds.forEach((look, i) => { const a = -PI / 2 + (i / kinds.length) * TAU; add(C, P, X, { toy: true, look, x: X.x + cos(a) * 30, y: X.y + sin(a) * 20, f: i === 3 && S.twin ? S.twin : 1, hpM: look === 'bear' ? 1.5 : 0.9, born: 0.3 + i * 0.16, life: S.dur, think: toyThink }); });
  C.sentries.forEach((s, i) => { s.k = i; });
}
function toyThink(s, dt, P, C) {
  const X = s.X, S = X.S, pal = X.pal;
  if (s.born > 0) { s.born -= dt; if (s.born <= 0) { C.fx.blast(s.x, s.y, 20, pal, 0.3, 1, { small: true, cold: false }); sfx('bell', 0.4); } return; }
  s.life -= dt; if (s.life <= 0) { s.hp = 0; C.fx.motes(s.x, s.y - 6, 14, 12, pal.x, { up: 40 }); return; } // back to sleep
  s.glow = s.tier > 2 ? pal.x[s.k % pal.x.length] : null; s.cd -= dt;
  if (s.look === 'music') { // stays close and plays
    follow(s, dt, P, C, 130, 18); s.anim += dt * 4;
    if (s.cd <= 0) { s.cd = 1.1; const r = 74 * S.sig.wide, m = S.sig.mul * (S.sig.twice ? 1.6 : 1); X.circle(s.x, s.y, r, S.dmg * 0.5 * m, { kb: 0, hold: 0, slow: 1.4, noheal: true, by: 'toy' }); C.fx.wave(s.x, s.y, r, pal, { w: 2, max: 0.7 }); for (let i = 0; i < 3; i++) C.fx.spark({ x: s.x + (R() - 0.5) * 16, y: s.y - 16, vx: (R() - 0.5) * 20, vy: -24, life: 1, max: 1, c: pal.x[i], s: 2, g: -6, drag: 0.6, flake: false, tr: 0, sway: 3 }); sfx('bell', 0.18); }
    return;
  }
  if ((s.look2 = (s.look2 || 0) - dt) <= 0 || (s.aim && s.aim.dead)) { s.look2 = 0.4; s.aim = quarry(s, P, C, S.len || 170); }
  const e = s.aim; if (!e || hypot(s.x - P.x, s.y - P.y) > 300) { follow(s, dt, P, C, 130, 22); s.z = s.moving && s.look === 'mitten' ? abs(sin(s.anim)) * 5 : 0; return; }
  const d = bodyDist(e, s.x, s.y - 8), a = atan2(bodyY(e) - (s.y - 10), e.x - s.x); s.left = e.x < s.x;
  if (s.look === 'tin') { // a steady shot
    if (d > 130) walk(s, e.x, e.y, 105, dt, C); else if (d < 60) walk(s, s.x - cos(a) * 40, s.y - sin(a) * 30, 80, dt, C); else s.moving = false;
    s.left = e.x < s.x; if (s.cd <= 0 && d < 170) { s.cd = 0.8 * (S.eager || 1); X.shoot({ x: s.x + (s.left ? -6 : 6), y: s.y - 10, ang: a, speed: 300, m: S.dmg * s.f * 1.2, life: 0.8, size: 3, hold: 0, kb: 50, trail: 0.4, glowR: 6, by: 'toy' }); sfx('pop', 0.3); }
    return;
  }
  const bear = s.look === 'bear'; if (d > 17) walk(s, e.x, e.y, bear ? 105 : 135, dt, C); else s.moving = false;
  s.z = s.moving ? abs(sin(s.anim)) * (bear ? 2 : 6) : max(0, s.z - dt * 40);
  if (d <= 20 && s.cd <= 0) {
    if (bear) { s.cd = 0.95 * (S.eager || 1); X.strike(e, S.dmg * s.f * 1.8, a, { hold: 0.25, kb: 130, by: 'toy' }); taunt(s, e, 2); C.fx.wave(e.x, e.y, 18, pal, { w: 3, max: 0.25 }); s.z = 6; sfx('hit', 0.4); }
    else { s.cd = 1.7 * (S.eager || 1); X.strike(e, S.dmg * s.f * 0.8, a, { hold: 0.9, kb: 0, by: 'toy' }); s.z = 10; C.fx.motes(e.x, e.y - 8, 8, 10, pal.x); sfx('land', 0.4); } // holds on tight
  }
}
