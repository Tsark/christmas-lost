// What the Dire Wolf's, the Lost Boy's and the Huntsman's own passives do from moment to moment. The numbers
// come from abilities.js (P.pas); player.js calls in here every frame, for every blow, every hurt, every kill.
import { PALS } from './abilities.js';
import { bodyY } from './combat.js';
import { wolves } from './friends.js';
import { sfx } from './audio.js';
const { min, max, hypot, round, sin, cos, abs, atan2, PI } = Math, R = Math.random;
const near = (C, x, y, r, but) => C.enemies.filter((e) => e !== but && !e.dead && !e.object && !e.untargetable && hypot(e.x - x, e.y - y) < r);
const pop = (C, P, v, c = '#7dff9a') => { const got = min(P.maxHp - P.hp, v); P.hp += got; if (got >= 1) C.number(P.x, P.y - 42, got, c); };

export function traitsUpdate(P, dt, C, frozen) {
  const k = (n) => P.pas(n), busy = P.attackT > 0 || P.castT > 0 || P.beamT > 0, sp = hypot(P.vx, P.vy);
  for (const t of ['howlT', 'angelT', 'ambushT', 'breathCd', 'quarryCd', 'trailT', 'poseT', 'slipT']) if (P[t] > 0) P[t] -= dt;
  if (!(P.poseT > 0)) P.pose = null;
  const pack = wolves(C); P.packN = pack.length;
  P.stillT = P.moving || sp > 14 || P.rollT > 0 || P.dashT > 0 || frozen ? 0 : (P.stillT || 0) + dt;
  let fast = 1;
  // Downhill
  if (k('hill')) {
    P.hillV = busy ? max(0, (P.hillV || 0) - dt * 0.7) : P.moving ? min(1, (P.hillV || 0) + dt / 2.6) : max(0, (P.hillV || 0) - dt * 4);
    fast += k('hill') * P.hillV; if (P.hillV > 0.5) C.fx.sparks(P.x - P.vx * 0.05, P.y - 3 - R() * 16, 1, 16, PALS.lamp.x, { life: 0.5, g: 0 });
    P.slipping = !!k('nohands') && P.hillV >= 1;
  } else P.slipping = false;
  // Lone Wolf, On the Scent
  if (k('lone') && !pack.length) fast += k('lone') * 0.5;
  if (k('scent') && C.enemies.some((e) => !e.dead && !e.object && e.hp < e.maxHp * 0.6 && hypot(e.x - P.x, e.y - P.y) < 220)) fast += 0.18;
  P.traitSpeed = fast;
  // Blanket Fort
  P.sheltering = false;
  if (k('fort') && P.stillT > 0.5) {
    const top = P.maxHp * k('fort'); if ((P.shield || 0) < top) P.shield = min(top, (P.shield || 0) + (top * dt) / 2.2); P.shieldT = max(P.shieldT, 1.6); P.shieldPal = PALS.toy; P.sheltering = !!k('room');
    if (k('room') && (P.roomT = (P.roomT || 0) - dt) <= 0) { P.roomT = 1.2; if (C.aid) C.aid({ x: round(P.x), y: round(P.y), r: 90, sh: 0.06 * k('room') }); C.fx.wave(P.x, P.y, 60, PALS.toy, { w: 2, max: 0.6 }); }
  }
  // Lying in Wait
  if (k('wait')) {
    if (busy) { if (P.unseen) { P.ambush = P.waitM; P.ambushT = 1.6; } P.unseen = false; P.stillT = 0; }
    else if (P.stillT > 0.9) { if (!P.unseen) { C.fx.motes(P.x, P.y - 6, 10, 14, PALS.leaf.x); sfx('step', 0.4); } P.unseen = true; P.waitM = k('wait') * (1 + (k('patience') ? min(2, ((P.stillT - 0.9) / 1.6) * min(1.5, k('patience'))) : 0)); if (R() < dt * 5 * P.waitM) C.fx.motes(P.x, P.y - 8, 1, 12, PALS.leaf.x); }
    else P.unseen = false;
  } else P.unseen = false;
  // Pack Bond
  if (k('bond')) {
    let close = 0; for (const s of pack) if (hypot(s.x - P.x, s.y - P.y) < 150) { close++; s.hp = min(s.maxHp, s.hp + s.maxHp * 0.03 * k('bond') * dt); }
    if (close && !P.dead) { P.hp = min(P.maxHp, P.hp + (k('bond') * (0.6 + close * 0.6) + P.maxHp * 0.002 * close) * dt); if (R() < dt * 3 * close) C.fx.motes(P.x, P.y - 8, 1, 12, PALS.moon.x); }
    if (k('neverleave')) { for (const f of P.fallen || []) f.t -= dt * k('neverleave'); const up = (P.fallen || []).filter((f) => f.t <= 0); if (up.length) { P.fallen = P.fallen.filter((f) => f.t > 0); for (const { s } of up) if (wolves(C).length < 3) { s.hp = round(s.maxHp * 0.6); s.x = P.x + (R() - 0.5) * 40; s.y = P.y + 10; s.jump = null; s.born = 0.4; s.k = C.sentries.length; C.sentries.push(s); C.fx.pillar(s.x, s.y, 12, 110, PALS.moon, 0.6); C.fx.motes(s.x, s.y, 16, 16, PALS.moon.x); sfx('howl', 0.3); } } }
  }
  // the mark on Marked Quarry
  if (P.quarry && (P.quarry.dead || !k('quarry') || hypot(P.quarry.x - P.x, P.quarry.y - P.y) > 420)) {
    const e = P.quarry; P.quarry = null;
    if (e.dead) { P.quarryCd = 7; if (k('hunt')) { P.quarryCd = 0; const n = near(C, e.x, e.y, 280, e).sort((a, b) => hypot(a.x - e.x, a.y - e.y) - hypot(b.x - e.x, b.y - e.y))[0]; if (n) { C.fx.streak(e.x, bodyY(e), n.x, bodyY(n), 6, PALS.ember, 0.3); mark(P, C, n); } } }
  }
  // what bites leave behind
  for (const e of C.enemies) if (e.bleedT > 0 && !e.dead) { e.bleedT -= dt; if ((e.bleedK = (e.bleedK || 0) - dt) <= 0) { e.bleedK = 0.5; C.damage(e, e.bleedV * 0.5, 0, 0, { plain: true }); C.fx.sparks(e.x, bodyY(e), 3, 30, PALS.blood.x, { g: 160, life: 0.4 }); } }
}

const mark = (P, C, e) => {
  P.quarry = e; sfx('zing', 0.4);
  C.fx.add({ max: 600, draw: (ctx, cx, cy, u, q) => { if (P.quarry !== e || e.dead) { q.t = q.max; return; } const x = round(e.x - cx), y = round(bodyY(e) - cy), r = (e.boss ? 24 : e.T.big ? 16 : 11) + round(sin(q.t * 5)); ctx.fillStyle = '#ff5a4a'; ctx.globalAlpha = 0.95; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillRect(x + a * r - (a > 0 ? 4 : 0), y + b * r, 5, 1); ctx.fillRect(x + a * r, y + b * r - (b > 0 ? 4 : 0), 1, 5); } ctx.globalAlpha = 1; } });
};
// how much harder this blow lands
export function traitsStrike(P, e, raw, o, C) {
  let m = 1; const k = (n) => P.pas(n), own = !o.by, real = own && !e.object;
  if (P.char === 'direwolf') m += 0.08 * (P.packN || 0);
  if (k('lone') && !P.packN) { m += k('lone'); if (k('corner') && near(C, P.x, P.y, 100).length >= 3) m += k('corner'); }
  if (k('scent') && e.hp < e.maxHp * 0.6) m += k('scent');
  if (k('brave')) m += k('brave') * (1 - P.hp / P.maxHp);
  if (k('draw')) m += k('draw') * max(0, min(1, (hypot(e.x - P.x, e.y - P.y) - 60) / 130));
  if (o.arrow && k('pin') && hypot(e.x - P.x, e.y - P.y) > 130) o.stun = max(o.stun || 0, 0.35 * k('pin'));
  if (k('quarry')) {
    if (own && !P.quarry && !(P.quarryCd > 0) && !e.object) mark(P, C, e);
    if (P.quarry === e) m += k('quarry');
  }
  if (own && P.ambushT > 0 && raw > P.power * 0.5) { m += P.ambush; P.ambushT = 0; C.fx.blast(e.x, e.y, 30, PALS.leaf, 0.6, 1, { small: true }); C.stop(0.05); sfx('bigHit', 0.7); }
  if (own && P.trailT > 0 && raw > P.power * 0.5) { m += k('trail'); P.trailT = 0; C.fx.wave(e.x, e.y, 22, PALS.blood, { w: 3 }); }
  if (real && o.melee && k('teeth')) { const v = (raw * m * k('teeth')) / 3; e.bleedV = max(e.bleedT > 0 ? e.bleedV : 0, v); e.bleedT = 3; }
  return m;
}
// returns the damage left, or -1 for a miss
export function traitsHurt(P, dmg, sx, sy, C) {
  const k = (n) => P.pas(n), foe = () => C.enemies.filter((e) => !e.dead && !e.object && hypot(e.x - P.x, e.y - P.y) < 75).sort((a, b) => hypot(a.x - sx, a.y - sy) - hypot(b.x - sx, b.y - sy))[0];
  P.unseen = false; P.stillT = 0;
  if (P.slipping) { if (!C.enemies.some((e) => e.boss)) { P.invuln = 0.25; C.fx.streak(P.x - P.vx * 0.12, P.y - 12, P.x, P.y - 12, 12, PALS.lamp, 0.25); return -1; } dmg *= 1 - min(0.5, 0.3 * k('nohands')); }
  if (P.byShot && k('cloak')) { dmg *= 1 - min(0.6, k('cloak')); if (k('miss') && R() < k('miss')) { P.invuln = 0.2; C.fx.slash(P.x, P.y - 12, atan2(sy - P.y, sx - P.x), 1.2, 18, PALS.leaf, 0.3); sfx('swing', 0.5); return -1; } }
  if (k('ruff')) dmg *= 1 - min(0.5, k('ruff') * near(C, P.x, P.y, 100).length);
  if (P.angelT > 0 && P.angelN > 0) { // someone else takes this one
    P.angelN--; P.invuln = 0.7; const X = P.angelX, r = 58 * X.S.sig.wide; X.circle(P.x, P.y, r, X.S.dmg * 0.8 * X.S.sig.mul, { hold: 0.5, kb: 260, noheal: true }); X.blast(P.x, P.y, r); C.fx.motes(P.x, P.y - 10, 26, 30, PALS.lamp.x, { up: 60 }); sfx('spell', 0.9); sfx('bell', 0.5);
    return -1;
  }
  if (k('bristle') && !P.noThorns) { const e = foe(); if (e && !P.byShot) { const a = atan2(e.y - P.y, e.x - P.x); C.damage(e, P.power * 0.6 * k('bristle'), a, 260, { stun: 0.35, by: 'fur' }); C.fx.slash(P.x, P.y - 12, a, 1, 22, PALS.moon, 0.22); } }
  return dmg;
}
// a blow that would be the last. True if it isn't
export function traitsLast(P, C) {
  if (!P.pas('breath') || P.breathCd > 0) return false;
  P.breathCd = 75 / P.pas('breath'); P.hp = round(P.maxHp * 0.18); P.invuln = 2; C.fx.blast(P.x, P.y, 70, PALS.lamp, 1, 3, { cold: false }); C.fx.motes(P.x, P.y - 8, 40, 50, PALS.lamp.x, { up: 50 }); C.hitCircle(P.x, P.y - 6, 70, 1, 260, { stun: 1.2 }); sfx('finale', 0.8);
  return true;
}
export function traitsKill(P, e, C) {
  const k = (n) => P.pas(n); if (e.object) return;
  P.setKill(C);
  if (k('trail')) P.trailT = 6;
  if (k('wound') && e.bleedT > 0) { const n = near(C, e.x, e.y, 130, e).sort((a, b) => hypot(a.x - e.x, a.y - e.y) - hypot(b.x - e.x, b.y - e.y))[0]; if (n) { n.bleedV = max(n.bleedT > 0 ? n.bleedV : 0, e.bleedV * min(1.6, 0.9 * k('wound'))); n.bleedT = 3; C.fx.zap(e.x, bodyY(e), n.x, bodyY(n), PALS.blood, 0.25, 2); } }
  if (k('keep')) { // Keepsakes: a little light where they fell
    let x = e.x, y = e.y - 4; const v = P.maxHp * k('keep'), drift = k('drift'), pal = PALS.lamp;
    C.fx.add({ max: 14, tick: (dt, q) => { const d = hypot(P.x - x, P.y - 8 - y); if (drift && q.t > 0.5 && d < 260) { const s = min(d, (60 + q.t * 90) * dt * drift); x += ((P.x - x) / (d || 1)) * s; y += ((P.y - 8 - y) / (d || 1)) * s; } if (d < 15 && q.t > 0.3 && !P.dead) { q.t = q.max; pop(C, P, v); C.fx.sparks(x, y, 8, 50, pal.x); sfx('coin', 0.3); } },
      draw: (ctx, cx, cy, u, q) => { const X = round(x - cx), Y = round(y - cy - 5 + sin(q.t * 3) * 2), a = min(1, q.t * 4, (1 - u) * 6); ctx.globalAlpha = a * 0.25; ctx.fillStyle = pal.c; for (let i = 5; i > 2; i--) ctx.fillRect(X - i, Y - i, i * 2 + 1, i * 2 + 1); ctx.globalAlpha = a; ctx.fillRect(X - 3, Y, 7, 1); ctx.fillRect(X, Y - 3, 1, 7); ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 1, Y - 1, 3, 3); ctx.globalAlpha = 1; } });
  }
}
// a companion went down
export function friendFell(P, s, C) {
  if (s.wolf && P.pas('neverleave')) (P.fallen = P.fallen || []).push({ s, t: 7 });
  if (P.pas('mended') && !s.mended && !(s.life <= 0) && !s.wolf) { s.mended = true; s.hp = round(s.maxHp * min(1, 0.45 * P.pas('mended'))); s.flash = 0.3; C.fx.blast(s.x, s.y, 22, PALS.lamp, 0.4, 1, { small: true, cold: false }); sfx('bell', 0.5); return true; }
  return false;
}
