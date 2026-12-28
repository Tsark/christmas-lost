// The corrupted creatures on each guardian's road. Each road has three, one per role:
//   chaser (runs in and swipes), shooter (keeps its distance and fires), heavy (slow, slams the ground).
// They fight like the coal elves (same brains, combat.js), but each family looks and hits like
// the guardian it serves. All of them share the ember-red eyes of Krampus' grief.
import { PixBuf, col, hash2 } from './util.js';
import { mirror, whiteOf } from './chars.js';
import { MOB_TYPES2, FAMILIES2, MAKERS2 } from './mobs2.js';
import { MOB_TYPES3, FAMILIES3, MAKERS3 } from './mobs3.js';

// stats; role decides the brain. shot = bullet look (shots.js), shots = spread of angles
export const MOB_TYPES = {
  // Smart Phone road
  buzzer: { name: 'Buzz Bug', role: 'chaser', hp: 34, dmg: 10, speed: 86, range: 18, windup: 0.3, recover: 0.5, xp: 8, r: 7, lunge: 190 },
  pinger: { name: 'Ping Drone', role: 'shooter', hp: 26, dmg: 8, speed: 62, ranged: true, keep: 120, windup: 0.45, recover: 0.8, cd: 1.6, xp: 10, r: 7, shot: 'ping', shotSpeed: 120, homing: 1.3, shots: [-0.25, 0.25], float: true },
  battery: { name: 'Battery Brute', role: 'heavy', hp: 140, dmg: 22, speed: 46, range: 28, aoe: 44, windup: 0.7, recover: 0.9, xp: 28, r: 12, big: true, lunge: 90 },
  // Mirror road
  shardling: { name: 'Glass Imp', role: 'chaser', hp: 30, dmg: 13, speed: 74, range: 20, windup: 0.34, recover: 0.6, xp: 8, r: 7, lunge: 170 },
  glinter: { name: 'Shard Thrower', role: 'shooter', hp: 30, dmg: 8, speed: 54, ranged: true, keep: 110, windup: 0.55, recover: 0.9, cd: 1.8, xp: 10, r: 7, shot: 'glass', shotSpeed: 165, shots: [-0.3, 0, 0.3] },
  golem: { name: 'Mirror Golem', role: 'heavy', hp: 170, dmg: 25, speed: 38, range: 28, aoe: 40, windup: 0.8, recover: 1.1, xp: 30, r: 12, big: true, lunge: 80 },
  // Laptop road
  glitch: { name: 'Glitch Bug', role: 'chaser', hp: 36, dmg: 11, speed: 70, range: 20, windup: 0.36, recover: 0.6, xp: 8, r: 7, lunge: 160, jitter: true },
  cursor: { name: 'Cursor Sprite', role: 'shooter', hp: 28, dmg: 9, speed: 58, ranged: true, keep: 115, windup: 0.5, recover: 0.8, cd: 1.4, xp: 10, r: 7, shot: 'mail', shotSpeed: 145, shots: [0], double: true, float: true },
  popbrute: { name: 'Pop-up Brute', role: 'heavy', hp: 160, dmg: 24, speed: 40, range: 28, aoe: 42, windup: 0.75, recover: 1.0, xp: 28, r: 12, big: true, lunge: 90 },
  // Sportscar road
  toycar: { name: 'Wind-up Racer', role: 'chaser', hp: 32, dmg: 12, speed: 104, range: 20, windup: 0.42, recover: 0.8, xp: 8, r: 7, lunge: 320 },
  hubcap: { name: 'Hubcap Hurler', role: 'shooter', hp: 34, dmg: 10, speed: 56, ranged: true, keep: 105, windup: 0.5, recover: 0.9, cd: 1.6, xp: 10, r: 7, shot: 'nut', shotSpeed: 175, shots: [0] },
  tow: { name: 'Tow-Truck Brute', role: 'heavy', hp: 165, dmg: 26, speed: 48, range: 30, aoe: 40, windup: 0.7, recover: 1.0, xp: 30, r: 12, big: true, lunge: 150 },
  // Chocolate road
  fudge: { name: 'Fudge Blob', role: 'chaser', hp: 52, dmg: 10, speed: 52, range: 20, windup: 0.45, recover: 0.7, xp: 8, r: 8, lunge: 120, sticky: 0.6 },
  gumdrop: { name: 'Gumdrop Spitter', role: 'shooter', hp: 32, dmg: 9, speed: 48, ranged: true, keep: 100, windup: 0.55, recover: 0.9, cd: 1.7, xp: 10, r: 7, shot: 'blob', shotSpeed: 125, shots: [-0.18, 0.18] },
  ginger: { name: 'Gingerbread Hulk', role: 'heavy', hp: 185, dmg: 24, speed: 40, range: 28, aoe: 44, windup: 0.8, recover: 1.0, xp: 30, r: 12, big: true, lunge: 90 },
  // Money road
  goblin: { name: 'Coin Goblin', role: 'chaser', hp: 34, dmg: 11, speed: 80, range: 20, windup: 0.32, recover: 0.55, xp: 8, r: 7, lunge: 180 },
  billfly: { name: 'Bill Flier', role: 'shooter', hp: 26, dmg: 9, speed: 66, ranged: true, keep: 115, windup: 0.5, recover: 0.8, cd: 1.5, xp: 10, r: 7, shot: 'bill', shotSpeed: 110, shots: [-0.3, 0, 0.3], wave: [14, 5], float: true },
  // Lampwick (the Lamplighters, lamps.js): what comes for the light
  shade: { name: 'Shade', role: 'chaser', hp: 34, dmg: 10, speed: 60, range: 20, windup: 0.5, recover: 0.8, xp: 0, r: 7, lunge: 120 },
  wisp: { name: 'Cold Wisp', role: 'shooter', hp: 26, dmg: 9, speed: 56, ranged: true, keep: 110, windup: 0.6, recover: 0.9, cd: 1.9, xp: 0, r: 7, shot: 'icicle', shotSpeed: 130, shots: [0], float: true },
  gloom: { name: 'Gloom', role: 'heavy', hp: 190, dmg: 24, speed: 38, range: 28, aoe: 42, windup: 0.85, recover: 1.1, xp: 0, r: 12, big: true, lunge: 80 },
  piggy: { name: 'Piggy-Bank Brute', role: 'heavy', hp: 175, dmg: 25, speed: 40, range: 28, aoe: 44, windup: 0.8, recover: 1.0, xp: 30, r: 12, big: true, lunge: 90 },
  ...MOB_TYPES2, ...MOB_TYPES3, // the valley, and the cave under it (Part Two)
};

// which creature fills each role on each road (the cave road and the home road keep coal elves)
export const FAMILIES = {
  coal: { chaser: 'coal', shooter: 'ember', heavy: 'brute' },
  phone: { chaser: 'buzzer', shooter: 'pinger', heavy: 'battery' },
  mirror: { chaser: 'shardling', shooter: 'glinter', heavy: 'golem' },
  laptop: { chaser: 'glitch', shooter: 'cursor', heavy: 'popbrute' },
  sportscar: { chaser: 'toycar', shooter: 'hubcap', heavy: 'tow' },
  chocolate: { chaser: 'fudge', shooter: 'gumdrop', heavy: 'ginger' },
  money: { chaser: 'goblin', shooter: 'billfly', heavy: 'piggy' },
  ...FAMILIES2, ...FAMILIES3,
};
export const ROLE_OF = { coal: 'chaser', ember: 'shooter', brute: 'heavy' };
// the creature that fills an elf's role in a road's family (e.g. 'ember' on the Money road -> Bill Flier)
export const familyType = (fam, type) => (FAMILIES[fam] && ROLE_OF[type] ? FAMILIES[fam][ROLE_OF[type]] : type);

// ------------------------------------------------------------------ drawing
const K = (h) => col(h);
const O = K('#0e0d10');
const EYE = (hot) => (hot ? K('#ffd36b') : K('#ff6a2a'));
const eyes = (pb, x0, y, x1, hot) => { for (const x of [x0, x1]) { pb.set(x, y, EYE(hot)); pb.set(x + 1, y, EYE(hot)); pb.set(x, y - 1, K('#fff1b0')); } };
const speckle = (pb, w, h, base, lite, dark, seed) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (pb.get(x, y) !== base) continue;
    const r = hash2(x * 7 + seed, y * 5 + seed * 3);
    if (x + y < (w + h) * 0.4 && r < 0.3) pb.set(x, y, lite); else if (x + y > (w + h) * 0.62 && r < 0.35) pb.set(x, y, dark);
  }
};
const feet = (pb, x0, x1, y, w, h, c, phase) => { pb.rect(x0, y - (phase ? 1 : 0), w, h, c); pb.rect(x1, y - (phase ? 0 : 1), w, h, c); };

// each maker: (phase 0/1, hot 0/1) -> canvas
const MAKERS = {
  shade(ph, hot) { // a scrap of the dark, with a hood to it
    const pb = new PixBuf(18, 24), A = K('#1a2038'), B = K('#2c3660'), D = K('#0c0f1e');
    pb.ellipse(9, 9, 5, 6, A); pb.poly([[4, 8], [14, 8], [16, 22], [2, 22]], A); pb.poly([[9, 1], [5, 7], [13, 7]], B); pb.ellipse(9, 10, 3, 3.5, D);
    for (let x = 2; x < 17; x += 3) pb.rect(x, 21 + ((x + ph) % 2), 2, 2, A); pb.thick(4, 12, 1, 16 + ph * 2, 2, B); pb.thick(14, 12, 17, 16 - ph * 2, 2, B);
    const e = hot ? K('#ffffff') : K('#8fd8ff'); pb.set(7, 10, e); pb.set(8, 10, e); pb.set(10, 10, e); pb.set(11, 10, e); pb.outline(O); return pb.toCanvas();
  },
  wisp(ph, hot) { // a cold little light that isn't one
    const pb = new PixBuf(18, 24), A = K('#5f86c8'), B = K('#a8d4ff'), W = K('#ffffff');
    pb.poly([[9, 1 + ph], [14, 11], [9, 20], [4, 11]], A); pb.circle(9, 12, 4.5, A); pb.circle(9, 12, 3, hot ? W : B); pb.set(8, 11, O); pb.set(10, 11, O); pb.set(9, 14, O); pb.rect(8, 20, 2, 2 - ph, A); pb.set(5, 5 + ph * 2, B); pb.set(13, 4 + ph, B);
    pb.outline(O); return pb.toCanvas();
  },
  gloom(ph, hot) { // a great deal of the dark at once
    const pb = new PixBuf(32, 36), A = K('#141a30'), B = K('#28335c'), D = K('#080a14');
    pb.ellipse(16, 20, 12, 13, A); pb.poly([[16, 0], [8, 12], [24, 12]], A); pb.thick(6, 18, 2, 28 + ph, 5, B); pb.thick(26, 18, 30, 28 - ph, 5, B); for (let x = 4; x < 28; x += 4) pb.rect(x, 32 + ((x / 4 + ph) % 2), 3, 3, A);
    speckle(pb, 32, 36, A, B, D, 9); pb.ellipse(16, 14, 6, 5, D); const e = hot ? K('#ffffff') : K('#8fd8ff'); pb.rect(12, 13, 3, 2, e); pb.rect(18, 13, 3, 2, e); pb.outline(O); return pb.toCanvas();
  },
  buzzer(ph, hot) { // a tiny cracked phone on spindly legs
    const pb = new PixBuf(18, 24), B = K('#26262e'), S = hot ? K('#7fe9ff') : K('#2d5fc0'), L = K('#4a4a56');
    feet(pb, 6, 11, 21, 2, 3, B, ph);
    pb.thick(7, 19, 6, 22, 1, B); pb.thick(11, 19, 12, 22, 1, B);
    pb.rect(5, 5, 9, 15, B); pb.rect(6, 6, 7, 12, S); pb.rect(5, 5, 9, 1, L);
    pb.line(7, 8, 11, 14, K('#d8eeff')); // the crack
    pb.thick(4, 11, 2, 14 + ph, 1, B); pb.thick(14, 11, 16, 13 - ph, 1, B);
    eyes(pb, 7, 10, 11, hot); pb.set(8, 9, O); pb.set(10, 9, O);
    pb.rect(8, 15, 3, 1, O);
    pb.set(9, 3 - ph, K('#d8433b')); pb.set(9, 4, B);
    pb.outline(O); return pb.toCanvas();
  },
  pinger(ph, hot) { // a hovering drone with a glowing lens
    const pb = new PixBuf(18, 24), B = K('#3a3a46'), L = K('#6a6a78');
    pb.ellipse(9, 13 + ph, 6, 4.5, B); pb.ellipse(8, 12 + ph, 3, 2, L);
    pb.circle(9, 14 + ph, 2.2, hot ? K('#ffd36b') : K('#ff6a2a')); pb.set(9, 13 + ph, K('#fff1b0'));
    pb.rect(8, 6 + ph, 2, 3, B);
    pb.rect(ph ? 2 : 4, 5 + ph, ph ? 14 : 10, 1, K('#a8adb8'));
    pb.circle(14, 9 + ph, 1.5, K('#d8433b'));
    pb.thick(5, 17 + ph, 4, 20 + ph, 1, B); pb.thick(13, 17 + ph, 14, 20 + ph, 1, B);
    pb.outline(O); return pb.toCanvas();
  },
  battery(ph, hot) { // a hulking battery with plug fists
    const pb = new PixBuf(32, 36), B = K('#2a2a33'), L = K('#4a4a56'), G = hot ? K('#ffe066') : K('#7bd85a');
    feet(pb, 9, 18, 32, 5, 4, B, ph);
    pb.rect(9, 8, 14, 25, B); pb.rect(9, 8, 14, 2, L); pb.rect(13, 5, 6, 3, K('#a8adb8'));
    for (let k = 0; k < 4; k++) pb.rect(11, 25 - k * 4, 10, 3, k < 3 ? G : K('#3a3a46'));
    pb.thick(8, 14, 3, 24 + ph, 4, B); pb.thick(24, 14, 29, 24 - ph, 4, B);
    pb.rect(1, 24 + ph, 4, 5, K('#a8adb8')); pb.rect(27, 24 - ph, 4, 5, K('#a8adb8'));
    pb.set(2, 29 + ph, K('#d8b04a')); pb.set(4, 29 + ph, K('#d8b04a'));
    pb.rect(12, 11, 3, 2, O); pb.rect(17, 11, 3, 2, O); eyes(pb, 13, 12, 18, hot);
    pb.rect(15, 5, 2, 1, K('#d8433b')); pb.rect(15.5, 4, 1, 3, K('#d8433b'));
    pb.outline(O); return pb.toCanvas();
  },
  shardling(ph, hot) { // a jagged imp of broken glass
    const pb = new PixBuf(18, 24), G = K('#a9c4d8'), D = K('#2a4a7a'), W = K('#ffffff');
    feet(pb, 5, 11, 21, 3, 3, D, ph);
    pb.poly([[9, 3], [15, 10], [13, 20], [5, 20], [3, 10]], G);
    pb.poly([[3, 10], [0, 7], [4, 13]], G); pb.poly([[15, 10], [18, 6], [14, 13]], G);
    pb.line(9, 4, 9, 19, D); pb.line(4, 11, 14, 15, D);
    pb.line(6, 7, 7, 10, W); if (hot) { pb.set(12, 8, W); pb.set(11, 9, W); }
    eyes(pb, 7, 12, 11, hot);
    pb.outline(K('#1a2a48')); return pb.toCanvas();
  },
  glinter(ph, hot) { // a hand-mirror that throws its own shards
    const pb = new PixBuf(18, 24), F = K('#d4a84a'), Fd = K('#8a6a22'), G = hot ? K('#ffffff') : K('#a9c4d8');
    feet(pb, 6, 10, 21, 2, 3, Fd, ph);
    pb.rect(8, 14, 2, 8, F);
    pb.ellipse(9, 8, 6, 7, F); pb.ellipse(9, 8, 4.5, 5.5, G);
    pb.line(6, 5, 8, 9, K('#ffffff')); pb.line(10, 4, 13, 9, K('#5a7a9a'));
    pb.thick(8, 16, 3, 13 - ph, 1, F); pb.thick(10, 16, 15, 18 + ph, 1, F);
    eyes(pb, 7, 8, 11, hot);
    pb.outline(O); return pb.toCanvas();
  },
  golem(ph, hot) { // a towering gilded mirror on stone legs
    const pb = new PixBuf(32, 36), F = K('#d4a84a'), Fd = K('#8a6a22'), S = K('#6d6a72'), G = K('#a9c4d8');
    feet(pb, 8, 18, 31, 6, 5, S, ph);
    pb.rect(8, 3, 16, 29, F); pb.rect(10, 5, 12, 24, hot ? K('#d8eeff') : G);
    pb.line(12, 6, 18, 22, K('#2a4a7a')); pb.line(20, 8, 13, 15, K('#2a4a7a')); pb.line(11, 7, 12, 12, K('#ffffff'));
    pb.circle(16, 2, 2, F);
    pb.thick(7, 10, 2, 24 + ph, 5, S); pb.thick(25, 10, 30, 24 - ph, 5, S);
    pb.circle(2, 26 + ph, 3, K('#8a8790')); pb.circle(30, 26 - ph, 3, K('#8a8790'));
    pb.rect(13, 12, 2, 2, O); pb.rect(18, 12, 2, 2, O); eyes(pb, 13, 13, 19, hot);
    for (let y = 5; y < 30; y += 6) { pb.set(8, y, Fd); pb.set(23, y + 3, Fd); }
    pb.outline(O); return pb.toCanvas();
  },
  glitch(ph, hot) { // a beetle made of broken pixels
    const pb = new PixBuf(18, 24), B = K('#1a2a1e'), G = K('#3aa85a'), L = K('#6dff8a');
    for (const [x, d] of [[4, -1], [9, 0], [14, 1]]) { pb.thick(x, 15, x + d * 3, 21 - (ph ^ (x > 8 ? 1 : 0)), 1, B); }
    pb.ellipse(9, 13, 6, 6, G); pb.rect(9, 7, 1, 12, B);
    for (let k = 0; k < 4; k++) pb.rect(4 + k * 3, 10 + (k % 2) * 3, 2, 2, hot ? K('#ff5a5a') : L);
    pb.ellipse(9, 6, 3.5, 2.5, B); eyes(pb, 7, 6, 11, hot);
    pb.line(7, 4, 5, 1, B); pb.line(11, 4, 13, 1, B);
    if (hot) { pb.rect(2, 9, 2, 1, K('#7fe9ff')); pb.rect(14, 15, 2, 1, K('#ff5a5a')); }
    pb.outline(O); return pb.toCanvas();
  },
  cursor(ph, hot) { // a floating arrow pointer
    const pb = new PixBuf(18, 24), W = K('#f5f1ea'), D = K('#b8bcc6');
    const y0 = 3 + ph;
    pb.poly([[5, y0], [5, y0 + 15], [8.5, y0 + 11.5], [11, y0 + 17], [13, y0 + 16], [10.5, y0 + 10.5], [15, y0 + 10.5]], W);
    pb.line(6, y0 + 3, 6, y0 + 12, D);
    eyes(pb, 7, y0 + 6, 9, hot);
    if (hot) pb.rect(3, y0 + 19, 12, 1, K('#2d5fc0'));
    pb.outline(O); return pb.toCanvas();
  },
  popbrute(ph, hot) { // a hulking pop-up window
    const pb = new PixBuf(32, 36), F = K('#d7dbe4'), Fd = K('#8a909c'), T = K('#2d5fc0'), B = K('#2a2a33');
    feet(pb, 9, 18, 32, 5, 4, B, ph);
    pb.rect(5, 6, 22, 26, F); pb.rect(5, 6, 22, 5, T); pb.rect(22, 7, 4, 3, K('#d8433b'));
    pb.set(23, 8, K('#ffffff')); pb.set(24, 8, K('#ffffff'));
    pb.rect(7, 13, 18, 17, hot ? K('#ffe8e8') : K('#f5f1ea'));
    pb.rect(10, 16, 4, 2, O); pb.rect(18, 16, 4, 2, O); eyes(pb, 11, 17, 19, hot);
    pb.rect(12, 23, 8, 2, O); pb.rect(13, 25, 6, 1, K('#d8433b'));
    pb.rect(10, 27, 12, 2, Fd);
    pb.thick(4, 14, 1, 25 + ph, 4, Fd); pb.thick(27, 14, 30, 25 - ph, 4, Fd);
    pb.outline(O); return pb.toCanvas();
  },
  toycar(ph, hot) { // a wind-up toy racer with headlight eyes
    const pb = new PixBuf(18, 24), R = K('#c4342e'), Rd = K('#7a1e1c'), W = K('#1a1a22');
    pb.circle(5, 20, 2.5, W); pb.circle(13, 20, 2.5, W); pb.set(5, 20 - ph, K('#a8adb8')); pb.set(13, 20 - ph, K('#a8adb8'));
    pb.rect(1, 13, 16, 6, R); pb.rect(4, 9, 9, 5, R); pb.rect(5, 10, 7, 3, K('#9fdcff'));
    pb.rect(1, 17, 16, 2, Rd);
    pb.rect(15, 14, 2, 2, hot ? K('#ffd36b') : K('#ff6a2a'));
    pb.rect(8, 5, 1, 4, K('#a8adb8')); pb.rect(5 + ph * 2, 4, 3, 2, K('#d4a84a')); pb.rect(9 - ph * 2, 4, 3, 2, K('#d4a84a'));
    eyes(pb, 7, 11, 10, hot);
    pb.outline(O); return pb.toCanvas();
  },
  hubcap(ph, hot) { // a tyre gremlin with a chrome face
    const pb = new PixBuf(18, 24), T = K('#1a1a22'), C = K('#a8adb8'), Cl = K('#e3e6ec');
    feet(pb, 5, 11, 21, 3, 3, T, ph);
    pb.circle(9, 12, 7.5, T); pb.circle(9, 12, 4.5, C); pb.circle(8, 11, 1.5, Cl);
    for (let a = 0; a < 6; a++) pb.set(Math.round(9 + Math.cos(a + ph) * 6), Math.round(12 + Math.sin(a + ph) * 6), K('#3a3a46'));
    eyes(pb, 7, 12, 11, hot); pb.rect(8, 14, 3, 1, O);
    pb.thick(2, 13, 0, 16 - ph, 1, T); pb.thick(16, 13, 17, 9 + ph, 1, T); pb.circle(17, 8 + ph, 1.5, C);
    pb.outline(O); return pb.toCanvas();
  },
  tow(ph, hot) { // a tow truck walking on its wheels, swinging its hook
    const pb = new PixBuf(32, 36), Y = K('#e7b23a'), Yd = K('#9c7a22'), W = K('#1a1a22');
    pb.circle(9, 31, 4, W); pb.circle(23, 31, 4, W); pb.set(9, 31 - ph, K('#a8adb8')); pb.set(23, 31 - ph, K('#a8adb8'));
    pb.rect(4, 15, 24, 14, Y); pb.rect(8, 7, 14, 9, Y); pb.rect(10, 9, 10, 5, K('#9fdcff'));
    pb.rect(4, 26, 24, 3, Yd); pb.rect(12, 5, 6, 2, hot ? K('#ffd36b') : K('#ff8a2a'));
    pb.rect(11, 10, 2, 2, O); pb.rect(17, 10, 2, 2, O); eyes(pb, 11, 11, 18, hot);
    pb.thick(26, 14, 30, 8 + ph, 2, K('#5a5a64')); pb.line(30, 8 + ph, 30, 20 + ph * 2, K('#3a3a46')); pb.rect(28, 20 + ph * 2, 3, 3, K('#a8adb8'));
    pb.thick(5, 17, 1, 25 - ph, 3, Yd);
    pb.outline(O); return pb.toCanvas();
  },
  fudge(ph, hot) { // a creeping blob of fudge
    const pb = new PixBuf(18, 24), F = K('#5a2f18'), Fl = K('#8a5030'), Fd = K('#3a1d10');
    pb.ellipse(9, 16 + ph * 0.5, 7.5 - ph * 0.5, 6 + ph * 0.5, F);
    pb.ellipse(9, 11, 5, 4.5, F);
    for (const x of [3, 8, 14]) pb.rect(x, 19, 2, 3 + ((x + ph) % 2), F);
    pb.rect(5, 9, 5, 1, Fl); pb.rect(4, 13, 2, 3, Fl);
    pb.rect(6, 7, 7, 2, K('#efe6d2')); pb.set(8, 9, K('#efe6d2')); // a dollop of cream
    eyes(pb, 7, 12, 11, hot); pb.rect(8, 15, 3, 1, Fd);
    pb.outline(O); return pb.toCanvas();
  },
  gumdrop(ph, hot) { // a sugared gumdrop that spits
    const pb = new PixBuf(18, 24), G = K('#3f9a4a'), Gl = K('#7ad07a'), Gd = K('#24602c');
    feet(pb, 5, 11, 21, 3, 3, Gd, ph);
    pb.poly([[9, 4], [15, 12], [16, 21], [2, 21], [3, 12]], G);
    pb.rect(5, 9, 2, 5, Gl);
    for (let k = 0; k < 9; k++) pb.set(4 + ((k * 5) % 11), 8 + ((k * 7) % 12), K('#f5f1ea'));
    eyes(pb, 7, 12, 11, hot); pb.rect(8, 15, 3, 2 + ph, Gd);
    pb.outline(O); return pb.toCanvas();
  },
  ginger(ph, hot) { // a towering gingerbread man with angry icing
    const pb = new PixBuf(32, 36), G = K('#b8743a'), Gd = K('#7a4a22'), I = K('#f5f1ea');
    feet(pb, 9, 18, 31, 6, 5, G, ph);
    pb.ellipse(16, 22, 9, 10, G); pb.circle(16, 9, 7, G);
    pb.thick(8, 17, 2, 25 + ph, 5, G); pb.thick(24, 17, 30, 25 - ph, 5, G);
    for (let x = 9; x <= 23; x += 2) { pb.set(x, 13 + ((x / 2) % 2), I); }
    pb.line(3, 24 + ph, 6, 22 + ph, I); pb.line(26, 22 - ph, 29, 24 - ph, I);
    for (const [y, c] of [[19, K('#d8433b')], [23, K('#3f9a4a')], [27, K('#d8433b')]]) pb.circle(16, y, 1.5, c);
    pb.line(12, 6, 14, 7, Gd); pb.line(20, 6, 18, 7, Gd);
    pb.rect(12, 8, 2, 2, O); pb.rect(18, 8, 2, 2, O); eyes(pb, 12, 9, 19, hot);
    speckle(pb, 32, 36, G, K('#cf8c4a'), Gd, 4);
    pb.outline(K('#3a1d10')); return pb.toCanvas();
  },
  goblin(ph, hot) { // a grinning gold coin with goblin ears
    const pb = new PixBuf(18, 24), Y = K('#f0c94e'), Yd = K('#9c7a22'), Yl = K('#fff1b0'), Gr = K('#5a9a3a');
    feet(pb, 5, 11, 21, 3, 3, Yd, ph);
    pb.poly([[3, 9], [0, 4], [5, 7]], Gr); pb.poly([[15, 9], [18, 4], [13, 7]], Gr);
    pb.circle(9, 12, 7.5, Y); pb.circle(9, 12, 6, K('#e0b23e'));
    pb.line(4, 7, 6, 5, Yl);
    eyes(pb, 5, 10, 11, hot);
    // a wide, toothy grin
    pb.rect(5, 14, 9, 2, O); pb.set(6, 14, Yl); pb.set(8, 14, Yl); pb.set(10, 14, Yl); pb.set(12, 14, Yl);
    // a little $ stamped on its brow
    pb.set(9, 6, Yd); pb.set(8, 7, Yd); pb.set(9, 8, Yd); pb.set(10, 9, Yd); pb.set(9, 10, Yd); pb.set(9, 5, Yd);
    pb.thick(2, 12, 0, 15 + ph, 1, Yd); pb.thick(16, 12, 17, 9 - ph, 1, Yd); pb.circle(17, 8 - ph, 1.5, Yl);
    pb.outline(O); return pb.toCanvas();
  },
  billfly(ph, hot) { // a dollar bill folded into a flapping bat
    const pb = new PixBuf(18, 24), G = K('#7fbf6a'), Gd = K('#1f4a26'), Gl = K('#b5e3a0');
    const wy = ph ? 6 : 13;
    pb.poly([[9, 11], [1, wy], [3, 15], [9, 15]], G); pb.poly([[9, 11], [17, wy], [15, 15], [9, 15]], G);
    pb.line(2, wy + 1, 8, 13, Gd); pb.line(16, wy + 1, 10, 13, Gd);
    pb.rect(6, 9, 6, 8, G); pb.rect(7, 10, 4, 6, Gl); pb.circle(9, 13, 1.5, Gd);
    eyes(pb, 7, 11, 10, hot);
    pb.outline(O); return pb.toCanvas();
  },
  piggy(ph, hot) { // a porcelain piggy bank, cracked and furious
    const pb = new PixBuf(32, 36), P = K('#e8a0a8'), Pd = K('#b86a78'), Pl = K('#f6cdd2');
    feet(pb, 8, 19, 31, 5, 5, Pd, ph);
    pb.ellipse(16, 21, 12, 10, P); pb.circle(16, 10, 7, P);
    pb.ellipse(16, 13, 3.5, 2.5, Pd); pb.set(15, 13, O); pb.set(17, 13, O);
    pb.poly([[10, 5], [9, 0], [13, 4]], Pd); pb.poly([[22, 5], [23, 0], [19, 4]], Pd);
    pb.rect(12, 17, 8, 2, K('#3a2a2a')); // the coin slot
    pb.line(20, 20, 24, 27, K('#7a3a48')); pb.line(24, 27, 22, 30, K('#7a3a48'));
    pb.rect(11, 8, 2, 2, O); pb.rect(19, 8, 2, 2, O); eyes(pb, 11, 9, 20, hot);
    pb.thick(5, 18, 1, 26 + ph, 4, P); pb.thick(27, 18, 31, 26 - ph, 4, P);
    pb.line(8, 15, 10, 13, Pl);
    if (hot) pb.circle(16, 15, 1, K('#f0c94e'));
    pb.outline(K('#5a2a34')); return pb.toCanvas();
  },
};

// same layout as the coal elves: right/left x [walk0, walk1, hot0, hot1], plus white flash copies
export function buildMobArt() {
  const out = {};
  for (const [id, make] of Object.entries({ ...MAKERS, ...MAKERS2, ...MAKERS3 })) {
    const right = [make(0, 0), make(1, 0), make(0, 1), make(1, 1)];
    const left = right.map(mirror);
    out[id] = { right, left, flashR: right.map(whiteOf), flashL: left.map(whiteOf) };
  }
  return out;
}
