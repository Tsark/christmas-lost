// Things to find along the roads:
//  - caches: supplies that were frozen, wrecked or abandoned the night the creatures came out.
//    Smash one (any attack) for healing potions, cookies and sometimes a skill point.
//  - presents: tucked away in the woods off the trails. Walk up and open them.
// Each one is found once; the save remembers which (flags.broken / flags.presents).
import { PixBuf, col, hash2 } from './util.js';
import { sfx } from './audio.js';
import { rollItem } from './gear.js';
import { lootBand } from './difficulty.js';

const K = (h) => col(h);
const O = K('#0e0d10'), ICE = K('#a9d4f0'), ICEL = K('#e3f3ff'), ICED = K('#5b94cd'), SNOW = K('#f1f5fa');

export const CACHE_KINDS = {
  crate: { name: 'Frozen supply crate', hp: 70, w: 30, h: 28 },
  sled: { name: 'Abandoned sled', hp: 90, w: 44, h: 24 },
  gifts: { name: 'Gifts frozen in ice', hp: 80, w: 34, h: 30 },
};

// three looks for each: whole, cracking, nearly broken
function crate(stage) {
  const pb = new PixBuf(34, 34), W = K('#8a5a3a'), Wd = K('#5c3a27'), Wl = K('#a87048'), R = K('#c4342e');
  pb.rect(3, 8, 28, 24, W);
  for (let y = 10; y < 32; y += 6) pb.rect(3, y, 28, 1, Wd);
  pb.rect(3, 8, 28, 2, Wl); pb.rect(3, 8, 2, 24, Wd); pb.rect(29, 8, 2, 24, Wd);
  pb.line(5, 10, 28, 30, Wd); // cross brace
  pb.rect(15, 8, 4, 24, R); pb.rect(3, 18, 28, 3, R); // Mrs. Claus' red ribbon
  pb.circle(17, 7, 3, R); pb.set(17, 7, K('#ff8a7a'));
  // a shell of ice over everything
  for (let y = 4; y < 33; y++) for (let x = 1; x < 33; x++) {
    const inside = pb.get(x, y) || (x > 1 && x < 32 && y > 5);
    if (!inside) continue;
    const h = hash2(x * 3 + 1, y * 5 + 2);
    if (stage < 2 && (x < 4 || x > 29 || y < 9 || h < 0.08)) pb.set(x, y, h < 0.5 ? ICE : ICEL);
  }
  pb.rect(1, 3, 32, 3, SNOW); pb.rect(4, 2, 20, 1, SNOW);
  cracks(pb, 34, 34, stage, 11);
  pb.outline(O);
  return pb.toCanvas();
}
function sled(stage) {
  const pb = new PixBuf(48, 30), R = K('#b52a2a'), Rd = K('#741a1c'), G = K('#d4a84a'), S = K('#8a6a4a'), Sk = K('#7a5a3a');
  // runners
  pb.rect(4, 26, 38, 2, G); pb.thick(42, 27, 46, 22, 2, G);
  pb.rect(10, 22, 2, 5, G); pb.rect(32, 22, 2, 5, G);
  // body
  pb.rect(5, 14, 36, 9, R); pb.rect(5, 21, 36, 2, Rd); pb.thick(41, 14, 45, 8, 3, R);
  for (let x = 8; x < 40; x += 6) pb.set(x, 17, G);
  // sacks piled on top, one split open
  pb.ellipse(15, 10, 8, 6, S); pb.ellipse(28, 9, 7, 6, Sk); pb.ellipse(22, 6, 5, 4, S);
  pb.rect(14, 4, 3, 2, K('#c9a54a')); pb.circle(31, 6, 2, K('#3f7a4a')); pb.circle(34, 9, 1.5, K('#c4342e'));
  if (stage < 2) for (let k = 0; k < 40; k++) { const x = Math.floor(hash2(k, 7) * 44) + 2, y = Math.floor(hash2(k, 9) * 8) + 3; if (pb.get(x, y)) pb.set(x, y, SNOW); }
  pb.rect(6, 12, 34, 2, SNOW);
  cracks(pb, 48, 30, stage, 5);
  pb.outline(O);
  return pb.toCanvas();
}
function gifts(stage) {
  const pb = new PixBuf(36, 36);
  const box = (x, y, w, h, c, r) => { pb.rect(x, y, w, h, c); pb.rect(x + Math.floor(w / 2) - 1, y, 2, h, r); pb.rect(x, y + Math.floor(h / 2) - 1, w, 2, r); };
  box(4, 18, 14, 14, K('#3f7a4a'), K('#f0c94e'));
  box(17, 16, 14, 16, K('#c4342e'), K('#f5f1ea'));
  box(10, 6, 13, 12, K('#2d5fc0'), K('#e8a0a8'));
  pb.circle(16, 5, 2.5, K('#e8a0a8'));
  // a block of ice around the pile
  for (let y = 2; y < 34; y++) for (let x = 1; x < 35; x++) {
    const h = hash2(x * 5 + 2, y * 3 + 7), edge = x < 3 || x > 32 || y < 4 || y > 31;
    if (stage === 0 && (edge || h < 0.22)) pb.set(x, y, h < 0.55 ? ICE : ICEL);
    else if (stage === 1 && (edge && h < 0.6)) pb.set(x, y, ICE);
  }
  pb.rect(1, 31, 34, 3, SNOW);
  cracks(pb, 36, 36, stage, 3);
  pb.outline(O);
  return pb.toCanvas();
}
function cracks(pb, w, h, stage, seed) {
  if (!stage) return;
  for (let k = 0; k < stage * 3; k++) {
    let x = Math.floor(hash2(seed + k, 1) * (w - 8)) + 4, y = Math.floor(hash2(seed + k, 2) * (h - 10)) + 5;
    for (let s = 0; s < 6; s++) { if (pb.get(x, y)) pb.set(x, y, stage > 1 ? O : ICED); x += hash2(seed + k, s) < 0.5 ? 1 : -1; y += 1; }
  }
}
function present(open, hue) {
  const pb = new PixBuf(16, 18), C = K(hue[0]), Cd = K(hue[1]), R = K(hue[2]);
  pb.rect(2, 8, 12, 9, C); pb.rect(2, 15, 12, 2, Cd); pb.rect(7, 8, 2, 9, R);
  if (!open) { pb.rect(1, 5, 14, 4, C); pb.rect(1, 8, 14, 1, Cd); pb.rect(7, 5, 2, 4, R); pb.circle(5.5, 3, 2, R); pb.circle(10.5, 3, 2, R); pb.rect(1, 4, 14, 1, SNOW); }
  else { pb.rect(9, 1, 10, 3, C); pb.rect(2, 8, 12, 2, K('#1a1220')); }
  pb.outline(O);
  return pb.toCanvas();
}
export const PRESENT_HUES = [['#c4342e', '#7a1e1c', '#f0c94e'], ['#3f7a4a', '#24602c', '#f5f1ea'], ['#2d5fc0', '#1d3f8a', '#e8a0a8'], ['#d4a84a', '#8a6a22', '#c4342e'], ['#8a4ac0', '#5a2a8a', '#f0c94e']];

export function buildCacheArt() {
  const out = {};
  for (const [k, fn] of [['crate', crate], ['sled', sled], ['gifts', gifts]]) out[k] = [0, 1, 2].map(fn);
  out.present = PRESENT_HUES.map((h) => ({ shut: present(false, h), open: present(true, h) }));
  out.star = (() => { const pb = new PixBuf(11, 11), Y = K('#ffe066'); pb.poly([[5.5, 0], [7, 4], [11, 4], [8, 6.5], [9, 11], [5.5, 8], [2, 11], [3, 6.5], [0, 4], [4, 4]], Y); pb.set(5, 4, K('#ffffff')); pb.set(4, 5, K('#ffffff')); pb.outline(K('#8a6a22')); return pb.toCanvas(); })();
  return out;
}

// A cache in the world: hit it until it breaks. It never fights back, and auto-aim ignores it.
export class Cache {
  constructor(def, art, world) {
    const K2 = CACHE_KINDS[def.kind];
    Object.assign(this, { id: def.id, kind: def.kind, x: def.x, y: def.y, art, world, custom: true, object: true, state: 'idle', dir: 'left' });
    this.maxHp = this.hp = K2.hp; this.T = { name: K2.name, r: 14, big: true, xp: 0 }; this.xpValue = 0;
    this.hitRect = { w: K2.w, h: K2.h };
    this.flash = 0; this.slowT = 0; this.stunT = 0; this.kx = 0; this.ky = 0; this.anim = 0; this.alertT = 0; this.cdT = 0; this.fl = 0; this.hot = 0;
    this.rect = { x0: this.x - K2.w / 2 + 2, x1: this.x + K2.w / 2 - 2, y0: this.y - 8, y1: this.y };
    world.dyn.push(this.rect);
  }
  onHit(raw) { sfx('hit', 0.6); this.shakeT = 0.18; return raw; }
  update(dt) { this.kx = this.ky = 0; this.shakeT = Math.max(0, (this.shakeT || 0) - dt); }
  onRemove() { const i = this.world.dyn.indexOf(this.rect); if (i >= 0) this.world.dyn.splice(i, 1); }
  onDeath(c) {
    this.onRemove();
    sfx('shatter', 0.9); sfx('crash', 0.5); c.shake(4);
    c.burst(this.x, this.y - 14, ['#e3f3ff', '#a9d4f0', '#8a5a3a', '#c4342e', '#ffffff'], 36, 120, 200, 1);
    // the loot: a healing potion, a handful of cookies, and sometimes a skill point
    const drop = (kind, k, n) => { const a = (k / n) * Math.PI * 2 + Math.random(); c.pickups.push({ kind, x: this.x + Math.cos(a) * 18, y: this.y + 6 + Math.sin(a) * 8, z: 14, vz: 90 + Math.random() * 60, t: 0 }); };
    const cookies = 6 + Math.floor(Math.random() * 5);
    const loot = ['potion', ...Array(cookies).fill('cookie')];
    if (Math.random() < 0.35) loot.push('star');
    loot.forEach((k, i) => drop(k === 'cookie' ? undefined : k, i, loot.length));
    // and always a piece of gear
    c.dropItem(this.x, this.y + 10, rollItem(...lootBand(c.ctier || 0, 'cache')));
    c.events.push({ type: 'cache', id: this.id });
  }
  draw(ctx, cx, cy) {
    const f = this.hp / this.maxHp, stage = f > 0.66 ? 0 : f > 0.33 ? 1 : 2, img = this.art[this.kind][stage];
    const sh = this.shakeT > 0 ? Math.round(Math.sin(this.shakeT * 90) * 2) : 0;
    ctx.fillStyle = 'rgba(20,30,70,0.32)'; ctx.fillRect(Math.round(this.x - cx - img.width / 2 + 3), Math.round(this.y - cy - 2), img.width - 6, 4);
    if (this.flash > 0) ctx.globalAlpha = 0.7;
    ctx.drawImage(img, Math.round(this.x - cx - img.width / 2 + sh), Math.round(this.y - cy - img.height + 2));
    ctx.globalAlpha = 1;
  }
}
