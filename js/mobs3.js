// The creatures of the cave (Part Two). They have never seen the sky. One family for each of the three who live down here:
// noses for the Sniffer, things with hinges for the Slammer, and wax for the Stealer. Their eyes, where they have any, are pale.
import { PixBuf, col, hash2 } from './util.js';
import { yulekit } from './grylaart.js';

export const MOB_TYPES3 = {
  // before the threshold
  snuffler: { name: 'Snuffler', role: 'chaser', hp: 46, dmg: 14, speed: 104, range: 20, windup: 0.34, recover: 0.6, xp: 11, r: 7, lunge: 270 },
  sneezer: { name: 'Sneezewort', role: 'shooter', hp: 40, dmg: 11, speed: 54, ranged: true, keep: 116, windup: 0.5, recover: 0.8, cd: 1.5, xp: 13, r: 7, shot: 'dust', shotSpeed: 135, shots: [-0.36, -0.12, 0.12, 0.36] },
  tuskmole: { name: 'Blind Digger', role: 'heavy', hp: 230, dmg: 29, speed: 48, range: 30, aoe: 46, windup: 0.72, recover: 0.95, xp: 40, r: 12, big: true, lunge: 210 },
  // before the room of doors
  knocker: { name: 'Knocker', role: 'chaser', hp: 44, dmg: 15, speed: 96, range: 20, windup: 0.32, recover: 0.6, xp: 11, r: 7, lunge: 300 },
  keyling: { name: 'Keyling', role: 'shooter', hp: 40, dmg: 12, speed: 60, ranged: true, keep: 120, windup: 0.46, recover: 0.8, cd: 1.5, xp: 13, r: 7, shot: 'key', shotSpeed: 200, shots: [-0.14, 0.14] },
  doorward: { name: 'Door That Walks', role: 'heavy', hp: 260, dmg: 30, speed: 40, range: 30, aoe: 48, windup: 0.8, recover: 1.05, xp: 42, r: 13, big: true, lunge: 150 },
  // before the last candle
  wickling: { name: 'Wickling', role: 'chaser', hp: 42, dmg: 15, speed: 108, range: 20, windup: 0.34, recover: 0.6, xp: 11, r: 6, lunge: 240 },
  tallow: { name: 'Tallow Imp', role: 'shooter', hp: 42, dmg: 11, speed: 56, ranged: true, keep: 112, windup: 0.5, recover: 0.85, cd: 1.6, xp: 13, r: 7, shot: 'wax', shotSpeed: 145, shots: [-0.26, 0, 0.26], wave: [10, 5] },
  chandler: { name: 'Old Chandler', role: 'heavy', hp: 250, dmg: 30, speed: 42, range: 28, aoe: 48, windup: 0.78, recover: 1.0, xp: 42, r: 12, big: true, lunge: 120 },
  // in the kitchen
  yulekit: { name: 'Yule Cat', role: 'chaser', hp: 44, dmg: 15, speed: 122, range: 20, windup: 0.3, recover: 0.55, xp: 12, r: 7, lunge: 330 },
};
export const FAMILIES3 = {
  gryla: { chaser: 'yulekit', shooter: 'keyling', heavy: 'chandler' },
  sniffer: { chaser: 'snuffler', shooter: 'sneezer', heavy: 'tuskmole' },
  slammer: { chaser: 'knocker', shooter: 'keyling', heavy: 'doorward' },
  candle: { chaser: 'wickling', shooter: 'tallow', heavy: 'chandler' },
};
const K = (h) => col(h), O = K('#0e0d10');
const eye = (hot) => (hot ? K('#ffffff') : K('#bfe0ff')), eyes = (pb, x0, y, x1, hot) => { for (const x of [x0, x1]) { pb.set(x, y, eye(hot)); pb.set(x + 1, y, eye(hot)); pb.set(x, y - 1, K('#ffffff')); } };
const feet = (pb, x0, x1, y, w, h, c, ph) => { pb.rect(x0, y - (ph ? 2 : 0), w, h, c); pb.rect(x1, y - (ph ? 0 : 2), w, h, c); };
const fleck = (pb, x0, y0, w, h, base, c, n, seed) => { for (let k = 0; k < n; k++) { const x = x0 + Math.floor(hash2(k, seed) * w), y = y0 + Math.floor(hash2(k, seed + 1) * h); if (pb.get(x, y) === base) pb.set(x, y, c); } };
const fire = (pb, x, y, ph) => { pb.rect(x - 1, y - 4, 3, 5, K('#ff8a3c')); pb.rect(x - 1 + ph, y - 6, 2, 4, K('#ffd36b')); pb.rect(x, y - 3, 1, 3, K('#fff6d8')); };

export const MAKERS3 = {
  yulekit, // hers, and her mother's before her
  snuffler(ph, hot) { // a long low thing that is nearly all snout
    const pb = new PixBuf(28, 22), S = K('#8a7a8e'), Sd = K('#5e5266'), P = K('#d89aa0'), Pd = K('#a8646e');
    for (const [x, l] of [[4, ph], [8, 1 - ph], [13, ph], [16, 1 - ph]]) { pb.rect(x, 15, 2, 5 - l, Sd); pb.rect(x, 19 - l, 3, 1, P); }
    pb.ellipse(10, 12, 9, 5, S); fleck(pb, 1, 7, 18, 11, S, Sd, 30, 3); for (let k = 0; k < 6; k++) pb.line(3 + k * 2, 8, 2 + k * 2, 5 - (k % 2), Sd);
    pb.ellipse(18, 10, 5, 4, S); pb.thick(20, 10, 25, 9 + (hot ? -2 : ph), 4, P); pb.circle(25, 9 + (hot ? -2 : ph), 2.6, P); pb.set(26, 8 + (hot ? -2 : ph), O); pb.set(26, 10 + (hot ? -2 : ph), O); pb.line(20, 13, 25, 13, Pd); if (hot) for (const x of [21, 23]) pb.rect(x, 12, 1, 3, K('#ffffff'));
    pb.rect(16, 8, 4, 1, Sd); pb.outline(O); return pb.toCanvas(); // (where the eyes would be there is only a crease)
  },
  sneezer(ph, hot) { // a puffball with a cold
    const pb = new PixBuf(22, 26), C = K('#b8a8c4'), Cd = K('#857494'), S = K('#d8ccd8'), P = K('#d89aa0');
    feet(pb, 7, 12, 23, 3, 3, Cd, ph); pb.ellipse(11, 18, 4.5, 5, S); pb.ellipse(11, 9 + ph, 9.5, 7.5, C); fleck(pb, 1, 1, 20, 16, C, Cd, 40, 7); for (const [x, y] of [[5, 5], [13, 3], [17, 9]]) pb.circle(x, y + ph, 1.8, K('#e6dcec'));
    pb.circle(12, 15, 3.4, P); pb.set(11, 16, O); pb.set(13, 16, O); pb.rect(8, 19, 7, hot ? 4 : 2, O); pb.line(6, 13, 9, 14, O); pb.line(18, 13, 15, 14, O); pb.outline(O); return pb.toCanvas();
  },
  tuskmole(ph, hot) { // digs with its face
    const pb = new PixBuf(42, 38), F = K('#4c4452'), Fl = K('#6c6274'), Fd = K('#332d3a'), P = K('#d89aa0'), Pd = K('#a8646e'), T = K('#e6dcc0');
    feet(pb, 11, 23, 32, 7, 5, Pd, ph); pb.ellipse(20, 21, 14, 13, F); fleck(pb, 5, 7, 30, 28, F, Fl, 110, 11); fleck(pb, 5, 18, 30, 18, F, Fd, 60, 13);
    for (const [s, x, y] of [[-1, 5, 25 + ph * 2], [1, 36, 25 - ph * 2]]) { pb.thick(20 + s * 11, 18, x, y, 6, F); pb.ellipse(x, y + 3, 4.5, 4, P); for (const q of [-3, 0, 3]) pb.thick(x + q, y + 5, x + q + s, y + 10, 1.4, T); }
    pb.ellipse(20, 14, 8, 7, Fl); for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.28, l = 6 + (hot ? 2 : 0) + (k % 2); pb.thick(20 + Math.cos(a) * 3, 16 + Math.sin(a) * 2.6, 20 + Math.cos(a) * l, 16 + Math.sin(a) * l * 0.8, 2, k % 2 ? P : Pd); } pb.circle(20, 16, 3.4, P); pb.set(19, 16, O); pb.set(21, 16, O); pb.thick(15, 22, 12, 27, 2, T); pb.thick(25, 22, 28, 27, 2, T);
    pb.outline(O); return pb.toCanvas();
  },
  knocker(ph, hot) { // a brass face off a door, and it has found itself some legs
    const pb = new PixBuf(22, 26), B = K('#b08a3e'), Bl = K('#e6c46e'), Bd = K('#7a5c26'), I = K('#8c96a8');
    for (const [x, l] of [[5, ph], [15, 1 - ph]]) { pb.line(11, 16, x, 19 - l, I); pb.line(x, 19 - l, x + (x > 10 ? 1 : -1), 24, I); pb.rect(x - 1, 23, 4, 2, I); }
    pb.circle(11, 9, 8, B); pb.circle(9, 7, 5, Bl); pb.circle(11, 10, 5.4, B); fleck(pb, 3, 1, 17, 17, B, Bd, 20, 17); for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.28; pb.circle(11 + Math.cos(a) * 8, 9 + Math.sin(a) * 8, 1.6, k % 2 ? Bl : Bd); }
    pb.rect(6, 6, 4, 3, O); pb.rect(12, 6, 4, 3, O); eyes(pb, 7, 7, 13, hot); const y = hot ? 15 : 13 + ph; for (let i = 0; i < 16; i++) { const a = i * 0.2; pb.circle(11 + Math.cos(a) * 5, y + Math.sin(a) * 5, 1.1, I); } pb.rect(6, 11, 11, 2, O); pb.outline(O); return pb.toCanvas();
  },
  keyling(ph, hot) { // a ring of keys, with somebody small in the middle of it
    const pb = new PixBuf(24, 26), S = K('#6a6480'), Sd = K('#464059'), I = K('#aeb8c8'), G = K('#d8b45a'), H = K('#3a3448');
    feet(pb, 8, 13, 23, 3, 3, Sd, ph); pb.ellipse(12, 17, 5, 6, S); pb.poly([[6, 9], [12, 1], [18, 9], [16, 13], [8, 13]], H); pb.ellipse(12, 10, 4, 3.4, S); eyes(pb, 9, 10, 13, hot); pb.rect(10, 13, 5, 1, O);
    for (let i = 0; i < 22; i++) { const a = i * 0.29; pb.set(12 + Math.cos(a) * 10, 16 + Math.sin(a) * 6, I); } for (const [x, c] of [[2, G], [6, I], [17, G], [21, I]]) { const y = 19 + ((x + ph) % 2); pb.circle(x, y, 1.6, c); pb.rect(x, y + 1, 1, 5, c); pb.set(x + 1, y + 4, c); } pb.thick(16, 15, 20, 10 - ph * 2, 1.6, S); pb.circle(21, 7 - ph * 2, 1.8, G); pb.thick(21, 8 - ph * 2, 21, 13 - ph * 2, 1, G);
    pb.outline(O); return pb.toCanvas();
  },
  doorward(ph, hot) { // it got tired of being shut
    const pb = new PixBuf(40, 44), W = K('#6b4a34'), Wl = K('#8c6546'), Wd = K('#46301f'), I = K('#5a6272'), Il = K('#9aa4b4');
    feet(pb, 9, 23, 37, 8, 6, Wd, ph); pb.rect(7, 4, 26, 33, W); pb.poly([[7, 6], [13, 1], [27, 1], [33, 6]], W); for (let x = 7; x < 33; x += 6) pb.rect(x, 3, 1, 34, Wd); fleck(pb, 7, 2, 26, 35, W, Wl, 50, 19); pb.rect(5, 9, 30, 4, I); pb.rect(5, 28, 30, 4, I); pb.rect(5, 9, 30, 1, Il); pb.rect(5, 28, 30, 1, Il); for (const x of [8, 19, 30]) { pb.circle(x, 11, 1.2, Il); pb.circle(x, 30, 1.2, Il); }
    pb.rect(11, 16, 7, 4, O); pb.rect(22, 16, 7, 4, O); eyes(pb, 13, 18, 24, hot); pb.rect(12, 23, 16, hot ? 4 : 2, O); for (let x = 13; x < 28; x += 3) pb.rect(x, 23, 1, 2, Wl);
    pb.thick(5, 14, 2, 24 + ph, 4.4, W); pb.thick(35, 14, 38, 24 - ph, 4.4, W); pb.circle(2, 27 + ph, 3.4, Il); pb.circle(37, 27 - ph, 3.4, Il); pb.outline(O); return pb.toCanvas();
  },
  wickling(ph, hot) { // a candle end that ran away. Its light is out, and it wants yours
    const pb = new PixBuf(18, 26), W = K('#e8dcb8'), Wd = K('#b9a878'), Ws = K('#8e7f58');
    feet(pb, 5, 10, 23, 3, 3, Ws, ph); pb.rect(5, 9, 9, 14, W); pb.rect(11, 9, 3, 14, Wd); for (const [x, h] of [[4, 7], [7, 4], [13, 9]]) pb.rect(x, 9, 2, h, W); pb.ellipse(9, 9, 5, 2, W); pb.line(9, 8, 9 + ph, 4, O); if (hot) fire(pb, 9 + ph, 4, ph); else { pb.set(10, 2, K('#9a94a4')); pb.set(9, 0, K('#7a7484')); }
    pb.rect(6, 12, 3, 3, O); pb.rect(10, 12, 3, 3, O); eyes(pb, 7, 13, 11, hot); pb.rect(7, 17, 5, 2, O); pb.thick(5, 15, 1, 12 + ph * 2, 1.4, W); pb.thick(13, 15, 17, 14 - ph * 2, 1.4, Wd); pb.outline(O); return pb.toCanvas();
  },
  tallow(ph, hot) { // more of a puddle, really
    const pb = new PixBuf(24, 24), W = K('#e0d0a0'), Wl = K('#f6ecc8'), Wd = K('#a8965e');
    pb.ellipse(12, 19, 11, 4, Wd); pb.ellipse(12, 17, 9, 5, W); pb.poly([[5, 17], [8, 6 + ph], [13, 3 + ph], [17, 8], [19, 17]], W); fleck(pb, 3, 4, 18, 18, W, Wl, 24, 23); for (const x of [6, 11, 17]) pb.rect(x, 14, 2, 7, Wd); pb.rect(8, 9, 3, 3, O); pb.rect(13, 9, 3, 3, O); eyes(pb, 9, 10, 14, hot); pb.ellipse(12, 14, 3, hot ? 2.4 : 1.2, O);
    pb.thick(6, 12, 2, 8 + ph * 2, 2, W); pb.thick(18, 12, 22, 9 - ph * 2, 2, W); fire(pb, 13, 4 + ph, ph); pb.outline(O); return pb.toCanvas();
  },
  chandler(ph, hot) { // he has made candles so long that he has started to run
    const pb = new PixBuf(42, 44), W = K('#d8c898'), Wl = K('#f2e6be'), Wd = K('#a08e5a'), A = K('#5e4038');
    feet(pb, 11, 24, 37, 7, 6, Wd, ph); pb.ellipse(21, 26, 13, 12, W); for (let k = 0; k < 8; k++) pb.rect(9 + k * 3, 26, 2, 8 + ((k * 5) % 5), k % 2 ? Wl : Wd); pb.rect(14, 22, 14, 14, A); fleck(pb, 7, 14, 28, 24, W, Wl, 50, 29);
    pb.thick(10, 20, 4, 30 + ph, 6, W); pb.thick(32, 20, 37, 28 - ph, 6, W); pb.rect(2, 30 + ph, 4, 6, Wd); pb.rect(36, 20 - ph, 3, 14, K('#8c96a8')); pb.rect(34, 18 - ph, 7, 3, K('#aeb8c8'));
    pb.ellipse(21, 13, 8, 7, W); pb.rect(16, 11, 4, 4, O); pb.rect(23, 11, 4, 4, O); eyes(pb, 17, 13, 24, hot); pb.rect(17, 17, 9, 2, O); for (const [x, h] of [[14, 4], [18, 7], [23, 6], [28, 4]]) { pb.rect(x - 1, 8 - h, 3, h, Wl); fire(pb, x, 8 - h, (ph + x) % 2); } pb.outline(O); return pb.toCanvas();
  },
};
