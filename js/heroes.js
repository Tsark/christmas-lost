// The heroes you can play. Santa has two ability paths; the Elf and the Reindeer have one each.
// Krampus, the Yeti and the Evil Snowman are locked: Krampus after winning the game, the other two
// after beating them in their secret lairs (coming later).
import { PixBuf, col } from './util.js';
import { mirror, whiteOf } from './chars.js';

export const HEROES = {
  santa: { name: 'Santa', blurb: 'Two paths to choose from at level 2: Christmas Crunch (swords, up close) or Arctic Magic (wands, from afar).', stats: { maxHp: 100, power: 10, armor: 0, speed: 104 } },
  elf: { name: 'Elf', path: 'elf', blurb: 'Quick and clever. Shoots a toy bow, sets traps and builds wind-up helpers. Uses wands. Light-Footed: dash and roll recharge 20% faster.', stats: { maxHp: 88, power: 10, armor: 0, speed: 116 } },
  reindeer: { name: 'Reindeer', path: 'reindeer', blurb: 'Big, tough and fast to charge. Fights with its antlers and hooves. Uses swords. Thick Hide: takes 15% less damage.', stats: { maxHp: 125, power: 11, armor: 2, speed: 108 } },
  krampus: { name: 'Krampus', locked: 'krampus', lock: 'Win the game to unlock (for a harder replay).' },
  yeti: { name: 'Yeti', locked: 'yeti', lock: 'Find and defeat the Yeti in its secret lair.' },
  snowman: { name: 'Evil Snowman', locked: 'snowman', lock: 'Find and defeat the Evil Snowman in its secret lair.' },
};
export const HERO_ORDER = ['santa', 'elf', 'reindeer', 'krampus', 'yeti', 'snowman'];

const K = (h) => col(h);
const O = K('#1f1a1c');

/* ------------------------------------------------------------------ the Elf (24x36) */
const E = {
  g: K('#3f9a4a'), gd: K('#24602c'), gl: K('#6dc070'), s: K('#f2c6a0'), sd: K('#d8a27f'), ck: K('#e8877c'),
  r: K('#d8433b'), w: K('#f5f1ea'), b: K('#6a4028'), bd: K('#4a2a18'), h: K('#8a5a30'), y: K('#f0c94e'), e: K('#1f1a1c'),
};
function elfLegs(pb, cx, phase, back) {
  const lift = [[1, 0], [0, 0], [0, 1], [0, 0]][phase];
  for (const [side, up] of [[-1, lift[0]], [1, lift[1]]]) {
    const x = cx + side * 3 - 1;
    for (let y = 26; y <= 31 - up; y++) { pb.set(x, y, Math.floor(y / 2) % 2 ? E.r : E.w); pb.set(x + 1, y, Math.floor(y / 2) % 2 ? E.r : E.w); }
    // curly-toed boots
    pb.rect(x - 1, 31 - up, 4, 3, E.b); pb.set(x + (side > 0 ? 3 : -2), 31 - up, E.b); pb.set(x + (side > 0 ? 3 : -2), 30 - up, E.bd);
    if (!back) pb.set(x + 1, 32 - up, E.bd);
  }
}
function elfFront(phase, back) {
  const pb = new PixBuf(24, 36), cx = 12, sw = [1, 0, -1, 0][phase];
  elfLegs(pb, cx, phase, back);
  // tunic with a zig-zag hem and a gold-buckled belt
  for (let y = 17; y <= 26; y++) { const hw = 4 + Math.floor((y - 17) / 3); for (let x = cx - hw; x <= cx + hw - 1; x++) pb.set(x, y, x <= cx - hw + 1 ? E.gl : x >= cx + hw - 2 ? E.gd : E.g); }
  for (let x = cx - 7; x <= cx + 6; x++) if ((x + 20) % 3 === 0) pb.set(x, 27, E.g);
  pb.rect(cx - 6, 22, 12, 2, E.bd); if (!back) { pb.rect(cx - 2, 22, 3, 2, E.y); }
  if (!back) { pb.set(cx - 1, 19, E.y); pb.set(cx - 1, 25, E.y); }
  // arms, swinging
  pb.rect(cx - 8, 18 + sw, 2, 5, E.g); pb.rect(cx - 8, 23 + sw, 2, 2, E.s);
  pb.rect(cx + 6, 18 - sw, 2, 5, E.g); pb.rect(cx + 6, 23 - sw, 2, 2, E.s);
  // head, pointy ears
  pb.ellipse(cx - 0.5, 12, 4.5, 4.6, back ? E.h : E.s);
  pb.poly([[cx - 5, 11], [cx - 9, 8], [cx - 5, 14]], E.s); pb.poly([[cx + 4, 11], [cx + 8, 8], [cx + 4, 14]], E.s);
  pb.set(cx - 7, 9, E.sd); pb.set(cx + 6, 9, E.sd);
  if (!back) {
    pb.set(cx - 2, 12, E.e); pb.set(cx + 1, 12, E.e);
    pb.set(cx - 3, 14, E.ck); pb.set(cx + 2, 14, E.ck); pb.set(cx - 1, 15, E.sd); pb.set(cx, 15, E.sd);
    pb.rect(cx - 4, 8, 8, 2, E.h);
  } else pb.rect(cx - 4, 8, 8, 8, E.h);
  // a long floppy hat with a bell on the tip
  pb.rect(cx - 5, 7, 10, 2, E.r);
  pb.poly([[cx - 4, 7], [cx + 4, 7], [cx + 6, 2], [cx + 9, 0], [cx + 2, 1]], E.g);
  pb.circle(cx + 9.5, 1.5, 1.6, E.y); pb.set(cx + 9, 1, E.w);
  pb.outline(O);
  return pb.toCanvas();
}
function elfSide(phase) {
  const pb = new PixBuf(24, 36), cx = 11, sw = [1, 0, -1, 0][phase];
  const lift = [[1, 0], [0, 0], [0, 1], [0, 0]][phase];
  for (const [dx, up, far] of [[-1, lift[0], true], [2, lift[1], false]]) {
    const x = cx + dx;
    for (let y = 26; y <= 31 - up; y++) { pb.set(x, y, Math.floor(y / 2) % 2 ? (far ? K('#a8302a') : E.r) : (far ? K('#cbc3b6') : E.w)); pb.set(x + 1, y, Math.floor(y / 2) % 2 ? E.r : E.w); }
    pb.rect(x - 1, 31 - up, 5, 3, far ? E.bd : E.b); pb.set(x + 4, 30 - up, E.b);
  }
  for (let y = 17; y <= 26; y++) { const hw = 3 + Math.floor((y - 17) / 3); for (let x = cx - hw; x <= cx + hw; x++) pb.set(x, y, x <= cx - hw ? E.gd : E.g); }
  pb.rect(cx - 5, 22, 11, 2, E.bd); pb.rect(cx + 3, 22, 2, 2, E.y);
  pb.rect(cx + sw, 18, 3, 5, E.gl); pb.rect(cx + sw, 23, 3, 2, E.s);
  pb.ellipse(cx + 1, 12, 4, 4.6, E.s);
  pb.poly([[cx - 2, 11], [cx - 6, 7], [cx - 2, 14]], E.s); pb.set(cx - 4, 9, E.sd);
  pb.rect(cx - 3, 8, 5, 4, E.h); pb.set(cx + 3, 12, E.e); pb.set(cx + 4, 14, E.ck); pb.set(cx + 5, 13, E.sd);
  pb.rect(cx - 4, 7, 9, 2, E.r);
  pb.poly([[cx - 3, 7], [cx + 4, 7], [cx - 1, 2], [cx - 6, 0], [cx - 2, 3]], E.g);
  pb.circle(cx - 6.5, 1.5, 1.6, E.y);
  pb.outline(O);
  return pb.toCanvas();
}

/* ------------------------------------------------------------------ the Reindeer (32x36) */
const R = {
  b: K('#8a5a30'), bd: K('#6a4022'), bl: K('#a87048'), belly: K('#d8b48a'), h: K('#2b1d1d'), a: K('#d8c08a'), ad: K('#a8905a'),
  n: K('#1f1a1c'), w: K('#f5f1ea'), red: K('#c4342e'), y: K('#f0c94e'), e: K('#1f1a1c'),
};
function antlers(pb, cx, top, wide) {
  for (const s of [-1, 1]) {
    const x0 = cx + s * 2;
    pb.thick(x0, top + 7, x0 + s * (wide ? 6 : 4), top + 1, 1.6, R.a);
    pb.thick(x0 + s * 2, top + 5, x0 + s * (wide ? 8 : 6), top + 4, 1.4, R.a);
    pb.set(x0 + s * (wide ? 6 : 4), top, R.ad); pb.set(x0 + s * (wide ? 9 : 7), top + 3, R.ad);
  }
}
function deerSide(phase) {
  const pb = new PixBuf(32, 36), sw = [1, 0, -1, 0][phase];
  // legs: far pair darker, near pair alternating with the near-side stride
  const legs = [[9, -sw, true], [21, sw, true], [11, sw, false], [23, -sw, false]];
  for (const [x, s, far] of legs) {
    const c = far ? R.bd : R.b, kx = x + s;
    pb.thick(x, 25, kx, 30, 2, c); pb.thick(kx, 30, kx, 33, 1.6, c);
    pb.rect(kx - 1, 33, 3, 2, R.h);
  }
  // body, belly, a white tail tuft
  pb.ellipse(16, 21, 10, 5.5, R.b); pb.ellipse(16, 24, 7, 2.4, R.belly);
  pb.circle(5.5, 18, 1.8, R.w);
  // neck and head (facing right)
  pb.thick(23, 19, 26, 12, 4.5, R.b);
  pb.ellipse(27, 11, 3.6, 3, R.b); pb.ellipse(30, 12.5, 2.4, 1.8, R.bl);
  pb.set(31, 12, R.n); pb.set(31, 13, R.n);
  pb.set(27, 10, R.e); pb.poly([[24, 9], [22, 7], [25, 10]], R.bd);
  antlers(pb, 26, 0, false);
  // a red harness with gold bells
  pb.thick(22, 16, 27, 15, 1.4, R.red); pb.set(24, 17, R.y); pb.set(26, 17, R.y);
  pb.rect(12, 16, 9, 1, R.red);
  pb.outline(O);
  return pb.toCanvas();
}
function deerFront(phase, back) {
  const pb = new PixBuf(32, 36), cx = 16, sw = [1, 0, -1, 0][phase];
  const lift = [[1, 0], [0, 0], [0, 1], [0, 0]][phase];
  // two legs (front pair, or the hind pair from behind)
  for (const [s, up] of [[-1, lift[0]], [1, lift[1]]]) {
    const x = cx + s * 5;
    pb.thick(x, 23, x, 31 - up, 2.2, R.b); pb.rect(x - 1, 32 - up, 3, 2, R.h);
  }
  // body seen end-on, wide at the shoulders
  pb.ellipse(cx, 21, 8.5, 6, R.b);
  if (!back) {
    pb.ellipse(cx, 22, 4.5, 4, R.belly);
    // head and muzzle, eyes, ears, antlers spread wide
    pb.ellipse(cx, 12, 4.2, 4.6, R.b); pb.ellipse(cx, 15.5, 2.6, 2, R.bl);
    pb.set(cx - 1, 16, R.n); pb.set(cx, 16, R.n);
    pb.set(cx - 2, 11, R.e); pb.set(cx + 2, 11, R.e);
    pb.poly([[cx - 4, 9], [cx - 8, 7], [cx - 4, 11]], R.bd); pb.poly([[cx + 4, 9], [cx + 8, 7], [cx + 4, 11]], R.bd);
    antlers(pb, cx, 0, true);
    pb.rect(cx - 6, 18, 12, 2, R.red); pb.set(cx - 3, 20, R.y); pb.set(cx, 20, R.y); pb.set(cx + 3, 20, R.y);
  } else {
    pb.ellipse(cx, 23, 3, 3, R.w); // white rump patch and tail
    pb.ellipse(cx, 12, 3.6, 4, R.bd);
    antlers(pb, cx, 0, true);
    pb.rect(cx - 6, 17, 12, 1, R.red);
  }
  pb.set(cx + sw, 26, back ? R.bl : R.bd);
  pb.outline(O);
  return pb.toCanvas();
}

// same layout as Santa: { down, up, right, left } x 4 walk frames, plus white flash copies
function pack(down, up, right) {
  const set = { down, up, right, left: right.map(mirror) }, flash = {};
  for (const d in set) flash[d] = set[d].map(whiteOf);
  return { set, flash };
}
export function buildHeroArt() {
  const P = [0, 1, 2, 3];
  return {
    elf: pack(P.map((p) => elfFront(p, false)), P.map((p) => elfFront(p, true)), P.map(elfSide)),
    reindeer: pack(P.map((p) => deerFront(p, false)), P.map((p) => deerFront(p, true)), P.map(deerSide)),
  };
}

// a wind-up toy soldier (the Elf's helper)
export function makeToySoldier() {
  const pb = new PixBuf(14, 22);
  pb.rect(4, 0, 6, 5, K('#1f1a1c')); pb.rect(3, 4, 8, 1, K('#d4a84a'));
  pb.rect(4, 5, 6, 4, K('#f2c6a0')); pb.set(5, 6, K('#1f1a1c')); pb.set(8, 6, K('#1f1a1c')); pb.set(5, 7, K('#e8877c')); pb.set(8, 7, K('#e8877c'));
  pb.rect(3, 9, 8, 6, K('#c4342e')); pb.rect(6, 9, 2, 6, K('#d4a84a')); pb.rect(3, 13, 8, 1, K('#f5f1ea'));
  pb.rect(2, 10, 1, 5, K('#c4342e')); pb.rect(11, 9, 2, 1, K('#a8adb8')); pb.rect(12, 3, 1, 7, K('#a8adb8'));
  pb.rect(4, 15, 2, 5, K('#2d5fc0')); pb.rect(8, 15, 2, 5, K('#2d5fc0')); pb.rect(3, 20, 3, 2, K('#1f1a1c')); pb.rect(8, 20, 3, 2, K('#1f1a1c'));
  pb.rect(0, 11, 2, 1, K('#d4a84a')); pb.rect(0, 10, 1, 3, K('#d4a84a')); // the wind-up key
  pb.outline(O);
  return pb.toCanvas();
}
