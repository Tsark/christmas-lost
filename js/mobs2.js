// The creatures of the valley (Part Two). They serve somebody older than Krampus, so their eyes are not ember-red like his:
// they are the green of something that has been in the ground too long. One family for each of the three roads.
import { PixBuf, col, hash2 } from './util.js';

export const MOB_TYPES2 = {
  // the road to the fold
  ramling: { name: 'Frost Ram', role: 'chaser', hp: 38, dmg: 12, speed: 82, range: 22, windup: 0.42, recover: 0.8, xp: 9, r: 8, lunge: 300 },
  shearer: { name: 'Shearer', role: 'shooter', hp: 32, dmg: 9, speed: 56, ranged: true, keep: 112, windup: 0.5, recover: 0.9, cd: 1.6, xp: 11, r: 7, shot: 'wool', shotSpeed: 140, shots: [-0.22, 0.22] },
  oldtup: { name: 'Old Tup', role: 'heavy', hp: 180, dmg: 25, speed: 46, range: 30, aoe: 42, windup: 0.75, recover: 1.0, xp: 32, r: 12, big: true, lunge: 190 },
  // the road through the gully
  crevling: { name: 'Crack Crawler', role: 'chaser', hp: 34, dmg: 12, speed: 92, range: 20, windup: 0.34, recover: 0.6, xp: 9, r: 7, lunge: 200 },
  frother: { name: 'Froth Imp', role: 'shooter', hp: 30, dmg: 9, speed: 58, ranged: true, keep: 116, windup: 0.5, recover: 0.8, cd: 1.6, xp: 11, r: 7, shot: 'froth', shotSpeed: 120, shots: [-0.3, 0, 0.3], wave: [10, 5] },
  screeman: { name: 'Scree Troll', role: 'heavy', hp: 200, dmg: 26, speed: 38, range: 28, aoe: 46, windup: 0.85, recover: 1.1, xp: 34, r: 12, big: true, lunge: 80 },
  // the road to the smokehouse
  marrow: { name: 'Marrow Hound', role: 'chaser', hp: 34, dmg: 13, speed: 100, range: 20, windup: 0.36, recover: 0.7, xp: 9, r: 7, lunge: 260 },
  skewer: { name: 'Skewer Imp', role: 'shooter', hp: 32, dmg: 11, speed: 56, ranged: true, keep: 120, windup: 0.55, recover: 0.9, cd: 1.7, xp: 11, r: 7, shot: 'spit', shotSpeed: 190, shots: [0] },
  sooty: { name: 'Smokehouse Brute', role: 'heavy', hp: 190, dmg: 27, speed: 42, range: 28, aoe: 44, windup: 0.78, recover: 1.0, xp: 34, r: 12, big: true, lunge: 110 },
};
export const FAMILIES2 = {
  clod: { chaser: 'ramling', shooter: 'shearer', heavy: 'oldtup' },
  gawk: { chaser: 'crevling', shooter: 'frother', heavy: 'screeman' },
  meathook: { chaser: 'marrow', shooter: 'skewer', heavy: 'sooty' },
};

const K = (h) => col(h), O = K('#0e0d10');
const eye = (hot) => (hot ? K('#e6ffb0') : K('#86d84a'));
const eyes = (pb, x0, y, x1, hot) => { for (const x of [x0, x1]) { pb.set(x, y, eye(hot)); pb.set(x + 1, y, eye(hot)); pb.set(x, y - 1, K('#f4ffd8')); } };
const feet = (pb, x0, x1, y, w, h, c, ph) => { pb.rect(x0, y - (ph ? 2 : 0), w, h, c); pb.rect(x1, y - (ph ? 0 : 2), w, h, c); };
const fleck = (pb, x0, y0, w, h, base, c, n, seed) => { for (let k = 0; k < n; k++) { const x = x0 + Math.floor(hash2(k, seed) * w), y = y0 + Math.floor(hash2(k, seed + 1) * h); if (pb.get(x, y) === base) pb.set(x, y, c); } };
const curl = (pb, x, y, r, s, c, d) => { for (let i = 0; i < 22; i++) { const a = -1.9 + i * 0.26, q = r * (1 - i / 34); pb.circle(x + s * Math.cos(a) * q, y + Math.sin(a) * q, i < 10 ? 1.6 : 1.1, i % 4 ? c : d); } };

export const MAKERS2 = {
  ramling(ph, hot) { // a sheep that froze standing up, and got angry about it
    const pb = new PixBuf(22, 24), W = K('#d4dfec'), Wd = K('#9fb2cc'), F = K('#2c2a36'), H = K('#a89878'), Hd = K('#6e6048');
    for (const [x, l] of [[4, ph], [7, 1 - ph], [12, ph], [15, 1 - ph]]) pb.rect(x, 17, 2, 6 - l, F);
    pb.ellipse(9.5, 13, 8, 5.5, W); for (const [x, y] of [[3, 9], [7, 7], [11, 7], [14, 9]]) pb.circle(x, y, 2.6, W);
    fleck(pb, 1, 6, 17, 13, W, Wd, 34, 3); for (const x of [4, 8, 12]) pb.rect(x, 18, 1, 2, K('#bfe9ff'));
    pb.ellipse(17.5, 11, 3.6, 3.8, F); pb.rect(18, 13, 3, 2, K('#3c3a48')); eyes(pb, 17, 10, 19, hot); curl(pb, 15, 9, 4, 1, H, Hd);
    pb.outline(O); return pb.toCanvas();
  },
  shearer(ph, hot) { // a bent little farmhand in somebody else's fleece, with shears
    const pb = new PixBuf(20, 24), W = K('#c9c2b0'), Wd = K('#8f8872'), S = K('#6f8468'), Sd = K('#4a5a48'), I = K('#aab4c4');
    feet(pb, 6, 11, 21, 3, 3, K('#3a2c22'), ph);
    pb.ellipse(9, 15, 6.5, 6.5, W); fleck(pb, 2, 8, 15, 14, W, Wd, 30, 7); pb.poly([[2, 9], [9, 0], [16, 9], [13, 12], [5, 12]], W); fleck(pb, 2, 0, 15, 12, W, Wd, 24, 9);
    pb.ellipse(10, 8.5, 4, 3.4, S); pb.rect(13, 8, 3, 2, Sd); eyes(pb, 8, 7, 11, hot); pb.rect(9, 11, 4, 1, O);
    pb.thick(14, 14, 17, 12 - ph, 1.6, S); pb.line(17, 12 - ph, 19, 6 - ph, I); pb.line(16, 12 - ph, 16, 6 - ph, I); pb.set(17, 13 - ph, K('#c4524a'));
    pb.outline(O); return pb.toCanvas();
  },
  oldtup(ph, hot) { // the ram the others are afraid of, up on his hind legs
    const pb = new PixBuf(38, 38), W = K('#b9c8dc'), Wd = K('#8297b6'), F = K('#25232e'), Fl = K('#3e3b4a'), H = K('#c0ab80'), Hd = K('#7c6a48');
    feet(pb, 11, 21, 33, 6, 5, F, ph); pb.rect(12, 28, 4, 6, F); pb.rect(22, 28, 4, 6, F);
    pb.ellipse(19, 22, 12, 10, W); for (let k = 0; k < 11; k++) pb.circle(8 + k * 2.2, 14 + Math.abs(k - 5) * 0.8, 3, W); fleck(pb, 5, 10, 28, 24, W, Wd, 90, 13);
    pb.thick(8, 18, 3, 27 + ph, 5, F); pb.thick(30, 18, 35, 27 - ph, 5, F); pb.rect(1, 28 + ph, 5, 3, Fl); pb.rect(33, 28 - ph, 5, 3, Fl);
    pb.ellipse(19, 11, 6, 7, F); pb.ellipse(19, 15, 4, 3, Fl); pb.set(17, 15, O); pb.set(21, 15, O); eyes(pb, 15, 9, 21, hot);
    curl(pb, 11, 9, 7, -1, H, Hd); curl(pb, 27, 9, 7, 1, H, Hd); for (const x of [10, 15, 23, 27]) pb.rect(x, 30, 1, 3, K('#d8eeff'));
    pb.outline(O); return pb.toCanvas();
  },
  crevling(ph, hot) { // too many elbows, and it folds
    const pb = new PixBuf(24, 24), S = K('#5f7f98'), Sd = K('#3c566e'), L = K('#9cc0d4');
    for (const [s, a] of [[-1, ph], [1, 1 - ph]]) for (const k of [0, 1]) { const bx = 12 + s * (3 + k), ex = 12 + s * (8 + k * 2), ey = 9 + k * 3 - a * 2; pb.thick(bx, 15, ex, ey, 1.6, Sd); pb.thick(ex, ey, ex + s * (k ? 1 : -1), 22 - (k === a ? 2 : 0), 1.4, S); }
    pb.ellipse(12, 15, 5, 4, S); fleck(pb, 7, 11, 11, 9, S, L, 9, 5); pb.ellipse(13, 9, 4, 4.5, S); pb.poly([[10, 6], [9, 1], [12, 5]], Sd); pb.poly([[15, 5], [18, 1], [16, 7]], Sd);
    eyes(pb, 11, 8, 15, hot); for (let x = 11; x < 17; x += 2) pb.rect(x, 12, 1, 2, K('#eef6ff')); pb.rect(10, 11, 7, 1, O);
    pb.outline(O); return pb.toCanvas();
  },
  frother(ph, hot) { // a milk pail with somebody in it
    const pb = new PixBuf(20, 24), W = K('#8a6a4a'), Wd = K('#5e452e'), I = K('#8c96a8'), F = K('#f4f2e8'), Fd = K('#cfd0d0');
    feet(pb, 6, 11, 21, 3, 3, K('#4a5a48'), ph);
    pb.poly([[3, 10], [17, 10], [15, 21], [5, 21]], W); for (const x of [6, 9, 12]) pb.line(x, 11, x + (x > 9 ? -1 : 1) * 0.5, 20, Wd); pb.rect(3, 12, 14, 1, I); pb.rect(5, 18, 10, 1, I);
    for (const [x, y, r] of [[5, 9, 2.6], [9, 7, 3.2], [13, 7, 3], [16, 9, 2.2], [11, 4 - ph, 2.4]]) pb.circle(x, y, r, F); fleck(pb, 2, 1, 16, 11, F, Fd, 14, 15);
    pb.rect(6, 13, 8, 3, O); eyes(pb, 7, 14, 11, hot); pb.thick(3, 14, 1, 10 + ph, 1.3, K('#6f8468')); pb.thick(16, 14, 19, 10 - ph, 1.3, K('#6f8468'));
    pb.outline(O); return pb.toCanvas();
  },
  screeman(ph, hot) { // a rockfall that learned to stand
    const pb = new PixBuf(38, 38), G = K('#6d7688'), Gl = K('#98a3b6'), Gd = K('#474e60'), S = K('#e6eef8');
    feet(pb, 9, 21, 31, 8, 7, Gd, ph);
    pb.poly([[8, 14], [18, 9], [30, 13], [33, 25], [27, 33], [10, 33], [5, 24]], G); pb.poly([[8, 14], [18, 9], [16, 20], [6, 23]], Gl); pb.poly([[20, 22], [32, 20], [27, 33], [18, 33]], Gd);
    for (const [a, b, c, d] of [[16, 20, 20, 33], [20, 22, 30, 13], [6, 23, 12, 30]]) pb.line(a, b, c, d, O);
    pb.circle(4, 20 + ph, 4, G); pb.circle(3, 27 + ph, 4.5, Gl); pb.circle(34, 20 - ph, 4, Gd); pb.circle(35, 27 - ph, 4.5, G);
    pb.poly([[13, 11], [14, 3], [21, 1], [26, 5], [25, 12]], G); pb.poly([[13, 11], [14, 3], [18, 2], [17, 11]], Gl); eyes(pb, 16, 7, 21, hot); pb.rect(16, 10, 8, 1, O);
    pb.ellipse(20, 2, 6, 1.6, S); pb.ellipse(10, 13, 4, 1.4, S); pb.ellipse(29, 13, 4, 1.4, S);
    pb.outline(O); return pb.toCanvas();
  },
  marrow(ph, hot) { // what is left of a very good dog
    const pb = new PixBuf(24, 24), B = K('#e6dfc8'), Bd = K('#a89c7a');
    for (const [x, l] of [[4, ph], [7, 1 - ph], [14, ph], [17, 1 - ph]]) { pb.rect(x, 16, 1, 4, B); pb.rect(x + (l ? 1 : -1), 19, 2, 4 - l, B); }
    pb.thick(4, 13, 17, 12, 2, B); for (let x = 7; x < 16; x += 2) { pb.rect(x, 13, 1, 5, B); pb.set(x, 18, Bd); } pb.thick(4, 13, 0, 9 - ph, 1, B); pb.circle(4, 14, 2, B); pb.circle(16, 13, 2.4, B);
    pb.ellipse(19, 8, 4, 3.4, B); pb.rect(20, 9, 4, 2, B); pb.rect(20, 12, 4, 1, Bd); pb.set(21, 11, B); pb.set(23, 11, B); pb.poly([[16, 6], [15, 2], [19, 5]], Bd); pb.rect(17, 7, 3, 2, O); eyes(pb, 17, 8, 21, hot); pb.rect(14, 11, 4, 1, K('#c4524a'));
    pb.outline(O); return pb.toCanvas();
  },
  skewer(ph, hot) { // an imp with an armful of roasting spits
    const pb = new PixBuf(20, 26), S = K('#8a4a3a'), Sd = K('#5e2e26'), A = K('#cfc6b4'), I = K('#c9d2de');
    feet(pb, 6, 11, 23, 3, 3, Sd, ph);
    pb.ellipse(10, 17, 5, 6, S); pb.rect(6, 15, 8, 7, A); pb.set(8, 18, K('#9a3a30')); pb.set(11, 20, K('#9a3a30'));
    pb.ellipse(10, 9, 4.6, 4.4, S); pb.poly([[6, 7], [2, 4], [6, 11]], Sd); pb.poly([[14, 7], [18, 4], [14, 11]], Sd); eyes(pb, 8, 8, 12, hot); pb.rect(8, 11, 5, 1, O); pb.set(9, 12, A); pb.set(12, 12, A);
    for (const [x, d] of [[4, -1], [6, 0]]) { pb.line(x, 22, x + d * 3, 1 + ph, I); pb.set(x + d * 3, ph, K('#ffffff')); } pb.thick(14, 15, 17, 18 - ph, 1.6, S); pb.line(17, 22 - ph, 18, 8 - ph, I);
    pb.outline(O); return pb.toCanvas();
  },
  sooty(ph, hot) { // a smokehouse door with arms, and the smoke still in it
    const pb = new PixBuf(38, 38), S = K('#3a3238'), Sl = K('#5a4e54'), Sd = K('#231e24'), A = K('#8a7a68'), E = K('#ff8a3c');
    feet(pb, 10, 21, 32, 7, 6, Sd, ph);
    pb.ellipse(19, 22, 12.5, 11, S); pb.rect(12, 18, 14, 15, A); fleck(pb, 12, 18, 14, 15, A, K('#5e2e26'), 14, 21); pb.rect(11, 17, 16, 1, Sl);
    pb.thick(8, 17, 3, 27 + ph, 6, S); pb.thick(30, 17, 35, 25 - ph, 6, S); pb.circle(3, 29 + ph, 3.5, Sl); pb.rect(33, 23 - ph, 2, 11, K('#6a4028')); pb.rect(31, 17 - ph, 7, 8, K('#aab4c4')); pb.rect(31, 17 - ph, 1, 8, K('#ffffff'));
    pb.ellipse(19, 9, 7, 6.5, S); pb.rect(13, 0, 12, 5, Sd); pb.rect(11, 4, 16, 2, Sd); eyes(pb, 15, 9, 21, hot); pb.rect(15, 13, 9, 2, hot ? E : K('#8a3a20')); for (const x of [16, 19, 22]) pb.set(x, 13, K('#e8dcc0'));
    fleck(pb, 5, 10, 28, 20, S, Sl, 40, 23); pb.outline(O); return pb.toCanvas();
  },
};
