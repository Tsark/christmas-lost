// The heroes you can play. Santa has two ability paths; the Elf and the Reindeer have one each.
// Krampus, the Yeti and the Evil Snowman are locked: Krampus after winning the game (he is the harder
// replay), the other two after beating them in their secret lairs.
import { PixBuf, col } from './util.js';
import { mirror, whiteOf } from './chars.js';
import { drawKrampus } from './finale.js';
import { buildHeroes3 } from './heroes3.js';

export const HEROES = {
  santa: { name: 'Santa', blurb: 'Two paths to choose from at level 2: Christmas Crunch (swords, up close) or Arctic Magic (wands, from afar).', stats: { maxHp: 100, power: 10, armor: 0, speed: 104 } },
  elf: { name: 'Elf', path: 'elf', blurb: 'Quick and clever. Shoots a toy bow, sets traps and builds wind-up helpers. Uses wands. Light-Footed: dash and roll recharge 20% faster.', stats: { maxHp: 88, power: 10, armor: 0, speed: 116 } },
  reindeer: { name: 'Reindeer', path: 'reindeer', blurb: 'Big, tough and fast to charge. Fights with its antlers and hooves. Uses swords. Thick Hide: takes 15% less damage.', stats: { maxHp: 125, power: 11, armor: 2, speed: 108 } },
  direwolf: { name: 'Dire Wolf', path: 'direwolf', blurb: 'Huge, scarred and moonlit. Bites, claws, drags and flings its foes, and howls for a pack of its own (up to three wolves). Uses swords. Pack Leader: hits 8% harder for each wolf at its side.', stats: { maxHp: 128, power: 12, armor: 1, speed: 114 } },
  lostboy: { name: 'The Lost Boy', path: 'lostboy', blurb: 'Small and quiet, with a lantern. Folded stars, paper birds and forgotten toys look after him, and nothing in the dark seems to mind him. Uses wands. Night Owl: whatever he lights or wakes lasts 20% longer.', stats: { maxHp: 92, power: 10, armor: 0, speed: 108 } },
  huntsman: { name: 'The Huntsman', path: 'huntsman', blurb: 'A knife up close, a bow from afar: he changes from one to the other by himself. Nets, traps and a storm of arrows. Uses swords. Quick Hands: the first hit after changing weapons lands 40% harder.', stats: { maxHp: 106, power: 10, armor: 1, speed: 108 } },
  krampus: { name: 'Krampus', path: 'krampus', locked: 'krampus', lock: 'Win the game to unlock (for a harder replay).', blurb: 'The harder replay: a Hard Winter, where every foe and guardian is tougher (and drops more cookies). Lashes with long chains, drags foes in and pounces from the dark. Uses swords.', stats: { maxHp: 120, power: 12, armor: 1, speed: 104 } },
  yeti: { name: 'Yeti', path: 'yeti', locked: 'yeti', lock: 'Find and defeat the Yeti in its secret lair.', blurb: 'Slow, huge and hard to stop. Swats with big paws, hurls boulders of snow and shakes the ground. Uses swords. Thick Fur: takes 20% less damage.', stats: { maxHp: 150, power: 12, armor: 2, speed: 96 } },
  snowman: { name: 'Evil Snowman', path: 'snowman', locked: 'snowman', lock: 'Find and defeat the Evil Snowman in its secret lair.', blurb: 'Throws burning coal and carrots from afar, builds snowlings to fight beside it and melts away from danger. Uses wands. Made of Snow: heals while standing still.', stats: { maxHp: 95, power: 11, armor: 0, speed: 100 } },
};
export const HERO_ORDER = ['santa', 'elf', 'reindeer', 'direwolf', 'lostboy', 'huntsman', 'krampus', 'yeti', 'snowman'];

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

/* ------------------------------------------------------------------ Krampus (30x38) */
const KR = {
  f: K('#3a2a26'), fd: K('#241a18'), fl: K('#56403a'), hn: K('#d8cdb8'), hd: K('#9a8e7a'), s: K('#7a3a34'), t: K('#c4342e'),
  e: K('#ffcf4a'), ch: K('#8a909c'), cd: K('#5c6270'), hf: K('#1a1210'),
};
function krHorns(pb, cx, top, side) {
  for (const s of side ? [1] : [-1, 1]) {
    const x0 = cx + s * 3;
    pb.thick(x0, top + 6, x0 + s * 4, top + 2, 2, KR.hn); pb.thick(x0 + s * 4, top + 2, x0 + s * 5, top - 2, 1.6, KR.hn); pb.set(x0 + s * 5, top - 3, KR.hd);
  }
}
function krFront(phase, back) {
  const pb = new PixBuf(30, 38), cx = 15, lift = [[1, 0], [0, 0], [0, 1], [0, 0]][phase], sw = [1, 0, -1, 0][phase];
  // goat legs and hooves
  for (const [sd, up] of [[-1, lift[0]], [1, lift[1]]]) { const x = cx + sd * 4; pb.thick(x, 26, x + sd, 31 - up, 3, KR.f); pb.thick(x + sd, 31 - up, x, 34 - up, 2.4, KR.fd); pb.rect(x - 1, 34 - up, 3, 2, KR.hf); }
  // shaggy body, hunched
  pb.ellipse(cx, 21, 8, 7.5, KR.f); for (let i = 0; i < 18; i++) pb.set(cx - 7 + ((i * 5) % 14), 15 + ((i * 7) % 13), i % 2 ? KR.fd : KR.fl);
  // long arms with claws, a chain wound round one
  for (const sd of [-1, 1]) { const y2 = 28 + (sd === 1 ? sw : -sw); pb.thick(cx + sd * 7, 16, cx + sd * 10, y2, 2.4, KR.f); pb.set(cx + sd * 10, y2 + 1, KR.hn); pb.set(cx + sd * 11, y2 + 1, KR.hn); }
  for (let y = 18; y < 28; y += 2) pb.set(cx + 8 + (y % 4 ? 1 : 0), y, KR.ch);
  if (!back) {
    pb.ellipse(cx, 10, 5, 5, KR.f); pb.ellipse(cx, 12, 3.5, 3, KR.s);
    pb.set(cx - 2, 9, KR.e); pb.set(cx + 2, 9, KR.e);
    pb.rect(cx - 1, 14, 2, 4, KR.t); pb.set(cx, 18, KR.t); // the long tongue
    for (let x = cx - 2; x <= cx + 2; x += 2) pb.set(x, 13, KR.hn);
  } else pb.ellipse(cx, 10, 5, 5, KR.fd);
  krHorns(pb, cx, 3, false);
  pb.outline(O);
  return pb.toCanvas();
}
function krSide(phase) {
  const pb = new PixBuf(30, 38), sw = [1, 0, -1, 0][phase];
  for (const [x, s, far] of [[12, -sw, true], [17, sw, false]]) { const c = far ? KR.fd : KR.f; pb.thick(x, 26, x + s * 2, 31, 3, c); pb.thick(x + s * 2, 31, x + s, 34, 2.2, c); pb.rect(x + s - 1, 34, 3, 2, KR.hf); }
  pb.ellipse(14, 21, 7.5, 7.5, KR.f); for (let i = 0; i < 14; i++) pb.set(8 + ((i * 5) % 12), 15 + ((i * 7) % 13), i % 2 ? KR.fd : KR.fl);
  pb.thick(16, 17, 20 + sw * 2, 28, 2.4, KR.f); pb.set(20 + sw * 2, 29, KR.hn); pb.set(21 + sw * 2, 29, KR.hn);
  // the head juts forward, tongue lolling
  pb.ellipse(19, 11, 5, 4.5, KR.f); pb.ellipse(23, 12.5, 3, 2.4, KR.s); pb.set(20, 10, KR.e);
  pb.rect(24, 14, 1, 4, KR.t); pb.set(25, 17, KR.t);
  krHorns(pb, 18, 3, true); pb.thick(15, 7, 12, 3, 1.6, KR.hn);
  for (let x = 6; x < 12; x += 2) pb.set(x, 25 + (x % 4 ? 1 : 0), KR.ch);
  pb.outline(O);
  return pb.toCanvas();
}
// the playable Krampus is the same shadow as the one in the study and the cave, only smaller
function krShadow(phase, dir) {
  const c = document.createElement('canvas'); c.width = 40; c.height = 44;
  const g = c.getContext('2d');
  drawKrampus(g, 20, 43, { dir, scale: 0.42, pose: 'walk', anim: phase * 1.43, moving: true, eyes: true, t: 0 });
  return c;
}
/* ------------------------------------------------------------------ the Yeti (30x38) */
const YT = { f: K('#eef3f8'), fd: K('#c9d6e6'), fs: K('#a9b8cc'), s: K('#5a6a8a'), sd: K('#3a4868'), e: K('#1a1a2a') };
function ytFront(phase, back) {
  const pb = new PixBuf(30, 38), cx = 15, lift = [[1, 0], [0, 0], [0, 1], [0, 0]][phase], sw = [1, 0, -1, 0][phase];
  for (const [sd, up] of [[-1, lift[0]], [1, lift[1]]]) { const x = cx + sd * 5; pb.ellipse(x, 31 - up, 3.5, 4, YT.f); pb.rect(x - 3, 34 - up, 6, 2, YT.s); }
  pb.ellipse(cx, 21, 10, 9, YT.f);
  for (let i = 0; i < 26; i++) { const x = cx - 9 + ((i * 7) % 18), y = 13 + ((i * 5) % 16); pb.set(x, y, i % 3 ? YT.fd : YT.fs); }
  for (const sd of [-1, 1]) { const y2 = 31 + (sd === 1 ? sw : -sw); pb.thick(cx + sd * 9, 16, cx + sd * 12, y2, 3.4, YT.f); pb.ellipse(cx + sd * 12, y2 + 1, 2.4, 2, YT.s); }
  pb.ellipse(cx, 8, 6.5, 6, YT.f); pb.poly([[cx - 5, 4], [cx - 2, -1], [cx, 3], [cx + 3, -1], [cx + 5, 4]], YT.f);
  if (!back) { pb.ellipse(cx, 10, 4.5, 3.6, YT.s); pb.set(cx - 2, 9, YT.e); pb.set(cx + 2, 9, YT.e); pb.rect(cx - 1, 12, 3, 1, YT.sd); }
  pb.outline(O);
  return pb.toCanvas();
}
function ytSide(phase) {
  const pb = new PixBuf(30, 38), sw = [1, 0, -1, 0][phase];
  for (const [x, s, far] of [[11, -sw, true], [18, sw, false]]) { pb.ellipse(x + s, 31, 3.5, 4, far ? YT.fd : YT.f); pb.rect(x + s - 3, 34, 6, 2, YT.s); }
  pb.ellipse(14, 21, 10, 9, YT.f);
  for (let i = 0; i < 22; i++) { const x = 5 + ((i * 7) % 18), y = 13 + ((i * 5) % 16); pb.set(x, y, i % 3 ? YT.fd : YT.fs); }
  pb.thick(17, 16, 21 + sw * 3, 31, 3.4, YT.f); pb.ellipse(21 + sw * 3, 32, 2.4, 2, YT.s);
  pb.ellipse(19, 9, 6, 6, YT.f); pb.poly([[14, 5], [16, 0], [19, 4], [22, 1], [24, 6]], YT.f);
  pb.ellipse(22, 11, 3.6, 3.2, YT.s); pb.set(23, 9, YT.e); pb.rect(23, 13, 2, 1, YT.sd);
  pb.outline(O);
  return pb.toCanvas();
}
/* The Yeti's two blows, drawn with room for his arms (92x84, his feet at the bottom middle, 10 above the edge).
   kind 0: one long arm swung right across him. kind 1: both arms thrown up and brought down together.
   k: 0 (drawn back) to 1 (struck home), then `slack` 0 to 1 as the arms fall back to his sides. */
const YW = 92, YH = 84, YX = 46, YY = 38; // (YX, YY: where the old sprite's (15, 0) lies)
function ytPaw(pb, x, y, r, a) {
  pb.ellipse(x, y, r, r * 0.9, YT.s); pb.ellipse(x - Math.cos(a) * r * 0.5, y - Math.sin(a) * r * 0.5, r * 0.6, r * 0.55, YT.fd);
  for (const q of [-0.6, 0, 0.6]) { const cx = x + Math.cos(a + q) * r, cy = y + Math.sin(a + q) * r; pb.thick(cx, cy, cx + Math.cos(a + q) * 2.6, cy + Math.sin(a + q) * 2.6, 1.6, K('#f7fbff')); }
}
function ytArm(pb, sx, sy, a, len, r, claw = a) {
  const x = sx + Math.cos(a) * len, y = sy + Math.sin(a) * len; pb.thick(sx, sy, x, y, 7, YT.f); pb.thick(sx + (x - sx) * 0.35, sy + (y - sy) * 0.35 + 2, x, y + 2, 2.4, YT.fd); for (const f of [0.35, 0.55, 0.75]) pb.set(sx + (x - sx) * f, sy + (y - sy) * f, YT.fs); ytPaw(pb, x, y, r, claw);
}
function ytStrike(view, kind, k, slack) {
  const pb = new PixBuf(YW, YH), D = Math.PI / 180, mix = (a, b, u) => a + (b - a) * u, hit = 1 - Math.abs(k - 0.6) / 0.6, out = 1 - slack, side = view === 'side', back = view === 'back';
  // he rears back, then throws his weight into it
  const lean = Math.round((side ? mix(-3, 4, k) : kind ? 0 : mix(-2, 2, k) * (back ? 1 : -1)) * out), drop = Math.round((kind ? mix(-3, 3, k) : mix(-1, 1, k)) * out), X = YX - 15, Y = YY, at = (x) => X + x, up = (y) => Y + y;
  const L = mix(19, 23, Math.max(0, hit)) * mix(1, 0.8, slack), r = 3.6 + 1.8 * Math.max(0, hit) * out + 0.8 * out, arms = [];
  if (side) {
    // (facing right: over the top and down in front of him)
    const a = mix(mix(-140, 38, k), 78, slack), far = kind ? mix(mix(-118, 24, k), 100, slack) : mix(mix(60, 150, k), 100, slack);
    arms.push([14 + lean, 16 + drop, far * D, L * (kind ? 1 : 0.8), kind ? r : 2.6, true], [17 + lean, 16 + drop, a * D, L, r, false]);
  } else if (!kind) {
    // (his right arm: on the left as we face him, on the right from behind. The other swings back to balance him)
    const s = back ? 1 : -1, a = back ? mix(mix(28, -165, k), 82, slack) : mix(mix(205, 28, k), 98, slack), o = back ? mix(mix(120, 165, k), 98, slack) : mix(mix(62, -12, k), 82, slack);
    arms.push([15 - s * 9 + lean, 16 + drop, o * D, L * 0.78, 2.6, back], [15 + s * 9 + lean, 16 + drop, a * D, L, r, back]);
  } else for (const s of [-1, 1]) {
    const a = back ? mix(mix(38, -76, k), 82, slack) : mix(mix(-72, 104, k), 82, slack); // (the angle of his left arm; the other mirrors it)
    arms.push([15 + s * 9, 16 + drop, (s > 0 ? a : 180 - a) * D, L, r, back]);
  }
  const arm = (q) => ytArm(pb, at(q[0]), up(q[1]), q[2], q[3], q[4]);
  for (const q of arms) if (q[5]) arm(q);
  for (const sd of side ? [-1, 1] : [-1, 1]) { const x = side ? (sd < 0 ? 10 : 19) : 15 + sd * 5.5; pb.ellipse(at(x), up(31), 3.6, 4, side && sd < 0 ? YT.fd : YT.f); pb.rect(at(Math.round(x) - 3), up(34), 6, 2, YT.s); }
  const bx = (side ? 14 : 15) + lean * 0.6, by = 21 + drop * 0.6; pb.ellipse(at(bx), up(by), 10, 9, YT.f);
  for (let i = 0; i < 26; i++) { const x = bx - 9 + ((i * 7) % 18), y = by - 8 + ((i * 5) % 16); pb.set(at(x), up(y), i % 3 ? YT.fd : YT.fs); }
  const hx = (side ? 19 : 15) + lean, hy = 8 + drop, open = out > 0.4; pb.ellipse(at(hx), up(hy), 6.5, 6, YT.f); pb.poly([[at(hx - 5), up(hy - 4)], [at(hx - 2), up(hy - 9)], [at(hx), up(hy - 5)], [at(hx + 3), up(hy - 9)], [at(hx + 5), up(hy - 4)]], YT.f);
  if (side) { pb.ellipse(at(hx + 3), up(hy + 2), 3.8, 3.6, YT.s); pb.set(at(hx + 4), up(hy), YT.e); pb.set(at(hx + 3), up(hy - 1), YT.sd); if (open) { pb.rect(at(hx + 3), up(hy + 2), 4, 3, K('#2a1a2a')); pb.set(at(hx + 4), up(hy + 2), YT.f); pb.set(at(hx + 6), up(hy + 2), YT.f); } }
  else if (!back) { pb.ellipse(at(hx), up(hy + 2), 4.6, 4, YT.s); for (const s of [-1, 1]) { pb.set(at(hx + s * 2), up(hy + 1), YT.e); pb.set(at(hx + s * 3), up(hy - 1), YT.sd); pb.set(at(hx + s * 2), up(hy), YT.sd); } if (open) { pb.rect(at(hx - 2), up(hy + 3), 5, 3, K('#2a1a2a')); pb.set(at(hx - 2), up(hy + 3), YT.f); pb.set(at(hx + 2), up(hy + 3), YT.f); } }
  for (const q of arms) if (!q[5]) arm(q);
  pb.outline(O); return pb.toCanvas();
}
// [k, slack] for each picture of a blow
const BLOW = [[-0.1, 0], [0.22, 0], [0.5, 0], [0.76, 0], [0.95, 0], [1.04, 0], [1, 0], [1, 0.25], [1, 0.6], [1, 0.9]];
let blows = null;
export const YETI_BLOW = [0.32, 0.42]; // (seconds: one arm, both arms)
// the picture for a moment `u` (0-1) of a blow, and where it goes from his feet
export function yetiBlow(dir, kind, u) {
  if (!blows) { const mk = (v) => [0, 1].map((k) => BLOW.map(([a, b]) => ytStrike(v, k, a, b))); blows = { down: mk('front'), up: mk('back'), right: mk('side') }; blows.left = blows.right.map((l) => l.map(mirror)); }
  return blows[dir][kind][Math.max(0, Math.min(BLOW.length - 1, Math.floor(u * BLOW.length)))];
}
export const YETI_AT = [YX, YY + 35];
/* ------------------------------------------------------------- the Evil Snowman (24x36) */
const SM = { s: K('#f5f8fc'), sd: K('#c9d6e6'), ss: K('#a9b8cc'), c: K('#2a2a30'), g: K('#ff3a2a'), n: K('#e8862a'), sc: K('#3f7a4a'), hb: K('#7a1e1c'), st: K('#6a4028') };
function smBody(pb, cx, bob, back, side) {
  const ball = (x, y, r) => { pb.circle(x, y, r, SM.s); for (let a = 0.4; a < 2.8; a += 0.2) pb.set(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), SM.sd); };
  ball(cx, 28, 7); ball(cx, 18 - bob, 5.5); ball(cx, 10 - bob, 4.5);
  // stick arms, waving with the hop
  pb.thick(cx - 5, 17 - bob, cx - 10, 13 - bob * 2, 1, SM.st); pb.thick(cx + 5, 17 - bob, cx + 10, 13 + bob, 1, SM.st);
  // battered top hat and a tattered scarf
  pb.rect(cx - 5, 6 - bob, 10, 2, SM.c); pb.rect(cx - 3, 0 - bob, 6, 6, SM.c); pb.rect(cx - 3, 4 - bob, 6, 1, SM.hb);
  pb.rect(cx - 4, 14 - bob, 8, 2, SM.sc); if (!side) pb.rect(cx + 1, 15 - bob, 2, 4, SM.sc);
  if (back) return;
  if (side) { pb.set(cx + 1, 9 - bob, SM.c); pb.set(cx + 1, 9 - bob, SM.g); pb.thick(cx + 3, 10 - bob, cx + 8, 11 - bob, 1, SM.n); }
  else { pb.set(cx - 2, 9 - bob, SM.g); pb.set(cx + 2, 9 - bob, SM.g); pb.set(cx, 11 - bob, SM.n); pb.set(cx + 1, 11 - bob, SM.n); for (const x of [cx - 2, cx, cx + 2]) pb.set(x, 13 - bob, SM.c); for (const y of [18, 21, 26, 29]) pb.set(cx, y - (y < 24 ? bob : 0), SM.c); }
}
function smFront(phase, back) { const pb = new PixBuf(24, 36); smBody(pb, 12, [0, 1, 2, 1][phase], back, false); pb.outline(O); return pb.toCanvas(); }
function smSide(phase) { const pb = new PixBuf(24, 36); smBody(pb, 11, [0, 1, 2, 1][phase], false, true); pb.outline(O); return pb.toCanvas(); }

// same layout as Santa: { down, up, right, left } x 4 walk frames, plus white flash copies
function pack(down, up, right) {
  const set = { down, up, right, left: right.map(mirror) }, flash = {};
  for (const d in set) flash[d] = set[d].map(whiteOf);
  return { set, flash };
}
let built = null;
const three = () => (built = built || buildHeroes3());
export const buildFriendArt = () => three().friends;
export { peterPortrait } from './heroes3.js';
export function buildHeroArt() {
  const P = [0, 1, 2, 3];
  return {
    elf: pack(P.map((p) => elfFront(p, false)), P.map((p) => elfFront(p, true)), P.map(elfSide)),
    reindeer: pack(P.map((p) => deerFront(p, false)), P.map((p) => deerFront(p, true)), P.map(deerSide)),
    krampus: pack(P.map((p) => krShadow(p, 1)), P.map((p) => krShadow(p, -1)), P.map((p) => krShadow(p, 1))),
    yeti: pack(P.map((p) => ytFront(p, false)), P.map((p) => ytFront(p, true)), P.map(ytSide)),
    snowman: pack(P.map((p) => smFront(p, false)), P.map((p) => smFront(p, true)), P.map(smSide)),
    ...three().heroes,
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
