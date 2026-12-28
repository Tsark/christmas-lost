// The wrapped weapons (Part Two): presents to throw. What is in one is anybody's guess until it lands.
import { sfx } from './audio.js';
import { valleyArt } from './valleyart.js';
export const GIFT_FULL = 4, GIFT_MOST = 9;
export const flying = [];
const { hypot, atan2, cos, sin, min, max, round, PI } = Math;
const out = (c) => c.world.place === 'valley' || c.world.place === 'deep' || c.world.place === 'den'; // (nowhere else)
let bag = [];
const next = () => { if (!bag.length) bag = [0, 1, 2, 3].sort(() => Math.random() - 0.5); return bag.pop(); };
const PAL = [{ c: '#ffd36b', hi: '#fff6d8', deep: '#4a3410', x: ['#ffffff', '#ffd36b', '#ff9a3c'] }, { c: '#6fe0ff', hi: '#e3f8ff', deep: '#12365a', x: ['#ffffff', '#6fe0ff', '#9fb8ff'] }, { c: '#c98aff', hi: '#f2e3ff', deep: '#2c1450', x: ['#ffffff', '#c98aff', '#ffd36b'] }, { c: '#ff6a5e', hi: '#ffe0d8', deep: '#4a1420', x: ['#ffffff', '#ff6a5e', '#d8eeff'] }];

// thrown at `aim`, or at the nearest foe, or straight ahead
export function throwGift(p, c, aim, ang) {
  if (!out(c)) return 'Better saved for the valley'; if (flying.length > 2) return '';
  let tx, ty; const near = c.nearest(p.x, p.y - 12, 190); if (aim) { const a = atan2(aim.y - p.y, aim.x - p.x), d = min(180, hypot(aim.x - p.x, aim.y - p.y)); tx = p.x + cos(a) * d; ty = p.y + sin(a) * d; } else if (near) { tx = near.x; ty = near.y; } else { tx = p.x + cos(ang) * 110; ty = p.y + sin(ang) * 110; }
  flying.push({ k: next(), x: p.x, y: p.y, x0: p.x, y0: p.y, tx, ty, t: 0, T: 0.42 + hypot(tx - p.x, ty - p.y) / 700, z: 20, P: p.power }); p.castT = 0.25; sfx('swing', 0.9); return null;
}
function open(f, c) {
  const p = PAL[f.k], pow = f.P, x = f.x, y = f.y; c.burst(x, y - 8, ['#c4342e', '#2d5fc0', '#f0c94e', '#3f7a4a', '#ffffff'], 26, 120, 160, 0.9); sfx('pop', 1);
  if (f.k === 0) { sfx('boom', 1.4); c.shake(8); c.fx.blast(x, y, 66, p, 0.8, 2); c.ring(x, y, 66, '#ffffff', '#ffd36b'); c.hitCircle(x, y - 6, 66, pow * 9, 280, { stun: 0.6 }); } // the hammer
  else if (f.k === 1) { sfx('freeze', 1.4); sfx('shatter', 0.8); c.shake(4); c.fx.blast(x, y, 84, p, 0.8, 2); c.hitCircle(x, y - 6, 84, pow * 5.5, 60, { stun: 1.5, frost: true, slow: 4 }); } // a winter, let out
  else if (f.k === 2) { for (const [i, r] of [[0, 58], [1, 84], [2, 108]]) c.later(0.02 + i * 0.32, () => { sfx('thunder', 0.5); sfx('boom', 1); c.shake(5); c.fx.wave(x, y, r, p, { w: 5 }); c.ring(x, y, r, '#ffffff', '#c98aff'); c.hitCircle(x, y - 6, r, pow * 3, 240, { stun: 0.35 }); }); } // the drum
  else { f.spin = 3.4; f.tick = 0; f.z = 0; sfx('zing', 1); return true; } // the top: it goes looking
  return false;
}
export function flyGifts(dt, c, p) {
  for (const f of flying) {
    if (f.spin === undefined) { f.t += dt; const u = min(1, f.t / f.T); f.x = f.x0 + (f.tx - f.x0) * u; f.y = f.y0 + (f.ty - f.y0) * u; f.z = 18 + sin(u * PI) * 46; if (u >= 1) { f.z = 0; f.gone = !open(f, c); } continue; }
    f.spin -= dt; f.tick -= dt; const e = c.nearest(f.x, f.y - 8, 240); if (e) { const d = hypot(e.x - f.x, e.y - f.y); if (d > 6) { const v = min(d * 5, 190) * dt; f.x += ((e.x - f.x) / d) * v; f.y += ((e.y - f.y) / d) * v; } } if (f.tick <= 0) { f.tick = 0.2; if (c.hitCircle(f.x, f.y - 6, 36, f.P * 1.05, 60, { slow: 0.4 })) sfx('zing', 0.3); c.fx.sparks(f.x, f.y - 8, 5, 80, PAL[3].x, { flake: 0, life: 0.3 }); } if (f.spin <= 0) { f.gone = true; c.burst(f.x, f.y - 6, ['#c4342e', '#d8eeff'], 16, 90); }
  }
  for (let i = flying.length - 1; i >= 0; i--) if (flying[i].gone || !p || !out(c)) flying.splice(i, 1);
}
export function drawGift(g, f, cx, cy, t) {
  const W = valleyArt().wrapped[f.k], X = round(f.x - cx), Y = round(f.y - cy); g.fillStyle = 'rgba(20,30,70,0.35)'; g.fillRect(X - 7, Y - 1, 14, 3);
  if (f.spin !== undefined) { const w = max(3, round(Math.abs(cos(t * 26)) * 26)); g.drawImage(W.img, X - w / 2, Y - 34, w, 34); g.fillStyle = '#ffffff'; for (let k = 0; k < 10; k++) { const a = t * 22 + k * 0.62; g.globalAlpha = k / 11; g.fillRect(round(X + cos(a) * 30), round(Y - 8 + sin(a) * 13), 4, 2); } g.globalAlpha = 1; return; }
  g.save(); g.translate(X, Y - round(f.z)); g.rotate(f.t * 11); g.scale(0.62, 0.62); g.drawImage(W.img, -20, -22); g.restore();
}
// a small present with a bow, for the bag and the snow
export function giftIcon() { const c = document.createElement('canvas'); c.width = 14; c.height = 16; const g = c.getContext('2d'), r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); }; r(0, 5, 14, 11, '#1a1218'); r(1, 6, 12, 9, '#c4342e'); r(1, 6, 12, 1, '#ff8a7a'); r(6, 5, 2, 11, '#f0c94e'); r(1, 10, 12, 1, '#f0c94e'); r(3, 1, 4, 4, '#1a1218'); r(7, 1, 4, 4, '#1a1218'); r(4, 2, 2, 2, '#f0c94e'); r(8, 2, 2, 2, '#f0c94e'); r(12, 1, 1, 6, '#c9d2de'); r(11, 0, 3, 1, '#c9d2de'); return c; }
