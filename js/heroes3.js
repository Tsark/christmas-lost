// The Dire Wolf, the Lost Boy and the Huntsman, and the friends they call: the pack, and the lost toys.
import { PixBuf, col } from './util.js';
import { mirror, whiteOf } from './chars.js';
const K = (h) => col(h), O = K('#151320');
// moonlight: the topmost pixel of each column (of the given colors) catches it
function rim(pb, w, h, from, to, x0 = 0, x1 = w) { for (let x = x0; x < x1; x++) for (let y = 0; y < h; y++) { const v = pb.get(x, y); if (!v || v === O) continue; if (from.includes(v)) pb.set(x, y, to); break; } }

/* ------------------------------------------------------------------ the Dire Wolf (50x36) */
const W = { b: K('#46506a'), d: K('#2f374d'), l: K('#66738f'), r: K('#93a3bf'), m: K('#d3e2f7'), be: K('#8792a8'), n: K('#12101a'), e: K('#8fefff'), s: K('#d59a9a'), f: K('#ffffff'), g: K('#8e2b38'), c: K('#d8d2c0') };
const STRIDE = [[-4, 3], [-1, 1], [4, -3], [1, -1]];
function leg(pb, x, top, dx, c, far, hind) {
  const y1 = 33, kx = x + dx * 0.5 + (hind ? -2 : 1);
  pb.thick(x, top, kx, 27, far ? 3.4 : 4.4, c); pb.thick(kx, 27, x + dx, 31, far ? 2.4 : 3, c);
  pb.rect(Math.round(x + dx) - 2, y1 - 1, 5, 2, c); pb.set(Math.round(x + dx) + 3, y1, W.c); pb.set(Math.round(x + dx) + 1, y1, W.c);
}
function wolfSide(phase, pose) {
  const pb = new PixBuf(50, 36), [a, b] = STRIDE[phase], bob = pose ? 0 : phase % 2, y = bob;
  const bite = pose === 'act', howl = pose === 'howl';
  leg(pb, 13, 22, a, W.d, true, true); leg(pb, 33, 22, b, W.d, true, false);
  // tail, haunch, belly, back, and a chest like a barrel
  pb.thick(7, 17 + y, 2, 21 + y, 4.6, W.b); pb.thick(2, 21 + y, 0, 26 + y, 3.6, W.d); pb.set(0, 28 + y, W.l);
  pb.ellipse(20, 19 + y, 14, 6, W.b); pb.ellipse(12, 19 + y, 7, 7, W.b); pb.ellipse(22, 23 + y, 9, 2.6, W.d);
  pb.ellipse(31, 18 + y, 8.5, 8.5, W.b);
  // the mane, in ragged tufts
  for (const [x, yy, h] of [[21, 13, 4], [25, 11, 5], [29, 9, 6], [33, 8, 5]]) pb.poly([[x - 3, yy + 5 + y], [x - 2, yy - h * 0.5 + y], [x + 3, yy + 4 + y]], W.l);
  pb.ellipse(33, 17 + y, 6, 8, W.l); for (const [x, yy] of [[30, 20], [33, 23], [36, 22], [31, 15], [34, 26]]) { pb.set(x, yy + y, W.r); pb.set(x, yy + 1 + y, W.r); pb.set(x - 1, yy + 2 + y, W.r); }
  leg(pb, 14, 22, b, W.b, false, true); leg(pb, 32, 23, a, W.b, false, false);
  // old wounds
  for (let i = 0; i < 3; i++) pb.line(14 + i * 3, 15 + y, 17 + i * 3, 21 + y, W.s);
  if (howl) {
    pb.thick(34, 14, 39, 7, 7, W.l); pb.ellipse(40, 7, 4.6, 4.4, W.b); pb.poly([[41, 4], [47, -1], [49, 1], [44, 9]], W.be); pb.poly([[42, 9], [47, 5], [44, 10]], W.g); pb.set(48, 0, W.n); pb.set(49, 0, W.n); pb.set(42, 5, W.n); pb.set(43, 5, W.n);
    pb.poly([[36, 7], [31, 4], [37, 11]], W.d);
  } else {
    const hx = bite ? 3 : 0, hy = (bite ? 2 : 0) + y;
    pb.ellipse(39 + hx, 13 + hy, 5.4, 4.8, W.b); pb.ellipse(38 + hx, 16 + hy, 4, 3, W.l);
    if (bite) { // jaws wide
      pb.poly([[41 + hx, 9 + hy], [47, 11 + hy], [46, 14 + hy], [41 + hx, 14 + hy]], W.be); pb.poly([[40 + hx, 17 + hy], [46, 20 + hy], [41 + hx, 20 + hy]], W.be); pb.poly([[42 + hx, 14 + hy], [46, 14 + hy], [45, 19 + hy], [41 + hx, 17 + hy]], W.g);
      for (const x of [43, 45, 47]) pb.set(x, 15 + hy, W.f); for (const x of [43, 45]) pb.set(x, 18 + hy, W.f); pb.rect(47, 10 + hy, 2, 2, W.n);
    } else { pb.poly([[42, 12 + hy], [48, 14 + hy], [48, 17 + hy], [41, 18 + hy]], W.be); pb.rect(47, 13 + hy, 2, 2, W.n); pb.line(43, 17 + hy, 47, 17 + hy, W.n); pb.set(45, 18 + hy, W.f); pb.set(46, 18 + hy, W.f); }
    // ears: one of them torn
    pb.poly([[34 + hx, 11 + hy], [33 + hx, 3 + hy], [38 + hx, 8 + hy]], W.d); pb.poly([[38 + hx, 9 + hy], [38 + hx, 3 + hy], [42 + hx, 9 + hy]], W.b); pb.set(38 + hx, 5 + hy, W.be);
    pb.set(42 + hx, 12 + hy, W.e); pb.set(41 + hx, 12 + hy, W.e); pb.line(40 + hx, 8 + hy, 43 + hx, 15 + hy, W.s); pb.set(42 + hx, 12 + hy, W.e);
  }
  pb.outline(O); rim(pb, 50, 36, [W.b, W.l], W.m, 6, 46);
  return pb.toCanvas();
}
function wolfFront(phase, back, pose) {
  const pb = new PixBuf(50, 36), cx = 25, lift = [[2, 0], [0, 0], [0, 2], [0, 0]][phase], y = phase % 2, bite = pose === 'act', howl = pose === 'howl';
  if (!back) { pb.thick(cx + 9, 20, cx + 14, 14 + y, 3.6, W.d); pb.set(cx + 15, 12 + y, W.l); } // the tail behind
  pb.ellipse(cx, 20 + y, 11, 8, W.b);
  for (const [s, up] of [[-1, lift[0]], [1, lift[1]]]) { const x = cx + s * 7; pb.thick(x, 22, x, 31 - up, 5, back ? W.d : W.b); pb.rect(x - 3, 32 - up, 6, 2, W.l); for (const q of [-2, 0, 2]) pb.set(x + q, 33 - up, W.c); }
  if (back) {
    pb.ellipse(cx, 16 + y, 9, 8, W.l); for (const q of [-6, -2, 3, 6]) pb.poly([[cx + q - 2, 14 + y], [cx + q, 21 + y], [cx + q + 2, 14 + y]], W.b);
    pb.poly([[cx - 7, 9 + y], [cx - 8, 1 + y], [cx - 3, 6 + y]], W.d); pb.poly([[cx + 7, 9 + y], [cx + 8, 1 + y], [cx + 3, 6 + y]], W.d);
    pb.ellipse(cx, 9 + y, 6.5, 5, W.b); pb.thick(cx, 20 + y, cx + (phase - 1), 29, 4.6, W.l); pb.set(cx + phase - 1, 32, W.r);
    for (let i = 0; i < 3; i++) pb.line(cx - 8 + i * 3, 17 + y, cx - 6 + i * 3, 23 + y, W.s);
  } else {
    // shoulders higher than the head, the ruff, the wide low head, the eyes
    pb.ellipse(cx, 14 + y, 11.5, 8, W.b); for (const [q, t] of [[-8, 5], [-4, 2], [0, 1], [4, 2], [8, 5]]) pb.poly([[cx + q - 3, 11 + y], [cx + q, t + y], [cx + q + 3, 11 + y]], W.b);
    pb.ellipse(cx, 18 + y, 11, 9, W.l); for (const [q, t] of [[-9, 25], [-6, 28], [-3, 30], [0, 32], [3, 30], [6, 28], [9, 25]]) { pb.poly([[cx + q - 2, 18 + y], [cx + q, t + y], [cx + q + 2, 18 + y]], W.l); pb.line(cx + q, 21 + y, cx + q, t - 2 + y, W.r); }
    const hy = howl ? -4 : (bite ? 7 : 4) + y;
    if (howl) {
      pb.poly([[cx - 6, 14], [cx - 11, 9], [cx - 4, 10]], W.d); pb.poly([[cx + 6, 14], [cx + 11, 9], [cx + 4, 10]], W.d);
      pb.ellipse(cx, 11, 6.5, 5.6, W.b); pb.ellipse(cx, 7, 3.4, 5, W.be); pb.ellipse(cx + 0.5, 7, 1.8, 3.4, W.g); pb.rect(cx - 1, 2, 3, 2, W.n); pb.set(cx - 2, 5, W.f); pb.set(cx + 3, 5, W.f); pb.line(cx - 6, 12, cx - 4, 11, W.n); pb.line(cx + 4, 11, cx + 6, 12, W.n);
    } else {
      pb.poly([[cx - 5, 9 + hy], [cx - 9, 1 + hy], [cx - 1, 6 + hy]], W.d); pb.poly([[cx + 5, 9 + hy], [cx + 9, 1 + hy], [cx + 1, 6 + hy]], W.d); pb.set(cx - 6, 5 + hy, W.be); pb.set(cx + 6, 5 + hy, W.be); pb.set(cx + 8, 2 + hy, 0); pb.set(cx + 7, 3 + hy, 0);
      pb.ellipse(cx, 10 + hy, 7.4, 5, W.b); pb.poly([[cx - 8, 9 + hy], [cx - 10, 14 + hy], [cx - 4, 14 + hy]], W.l); pb.poly([[cx + 8, 9 + hy], [cx + 10, 14 + hy], [cx + 4, 14 + hy]], W.l);
      pb.poly([[cx - 3, 10 + hy], [cx + 4, 10 + hy], [cx + 4, 17 + hy], [cx - 3, 17 + hy]], W.be); pb.rect(cx - 1, 13 + hy, 3, 2, W.n); pb.line(cx, 6 + hy, cx, 11 + hy, W.r);
      // narrowed eyes under a heavy brow
      pb.line(cx - 7, 8 + hy, cx - 2, 10 + hy, W.d); pb.line(cx + 7, 8 + hy, cx + 2, 10 + hy, W.d); pb.rect(cx - 5, 10 + hy, 2, 1, W.e); pb.set(cx - 6, 9 + hy, W.e); pb.rect(cx + 4, 10 + hy, 2, 1, W.e); pb.set(cx + 6, 9 + hy, W.e); pb.line(cx + 5, 6 + hy, cx + 3, 8 + hy, W.s); pb.line(cx + 5, 11 + hy, cx + 6, 13 + hy, W.s);
      if (bite) { pb.rect(cx - 3, 15 + hy, 7, 4, W.g); for (const q of [-3, -1, 1, 3]) pb.set(cx + q, 15 + hy, W.f); pb.set(cx - 3, 16 + hy, W.f); pb.set(cx + 3, 16 + hy, W.f); pb.set(cx - 2, 18 + hy, W.f); pb.set(cx + 2, 18 + hy, W.f); pb.rect(cx - 3, 19 + hy, 7, 1, W.be); }
      else { pb.line(cx - 3, 16 + hy, cx + 3, 16 + hy, W.n); pb.set(cx - 2, 17 + hy, W.f); pb.set(cx + 2, 17 + hy, W.f); }
    }
  }
  pb.outline(O); rim(pb, 50, 36, [W.b, W.l], W.m, 12, 38);
  return pb.toCanvas();
}

/* ------------------------------------------------------------------ the pack (34x26; Old Grey is larger) */
export const COATS = [
  { b: '#5b6680', d: '#3b4459', l: '#8593ad', m: '#dbe8fb', e: '#ffe27a' }, { b: '#6e5f58', d: '#463b38', l: '#9d8a7d', m: '#f0e2d0', e: '#ffe27a' }, { b: '#3a3f52', d: '#252938', l: '#5c647d', m: '#b9c9e6', e: '#8fefff' }, { b: '#a7b0bf', d: '#747e92', l: '#d3dae6', m: '#ffffff', e: '#8fefff' },
];
function packWolf(phase, coat, s = 1, mode = 'run') {
  const c = Object.fromEntries(Object.entries(COATS[coat]).map(([k, v]) => [k, K(v)])), w = Math.round(36 * s), h = Math.round(24 * s), pb = new PixBuf(w, h), q = (v) => v * s, [a, b] = STRIDE[phase], y = phase % 2, bot = h - 2;
  const lg = (x, dx, cl) => { pb.thick(q(x), q(13), q(x + dx * 0.4), q(18), 2.2 * s, cl); pb.thick(q(x + dx * 0.4), q(18), q(x + dx * 0.9), bot, 1.6 * s, cl); pb.set(Math.round(q(x + dx * 0.9)) + 1, bot, cl); };
  const sit = mode === 'sit';
  if (sit) { // sitting, waiting
    pb.ellipse(q(12), q(17), q(5.5), q(5), c.b); pb.thick(q(8), q(20), q(3), q(21), 2.6 * s, c.d); pb.thick(q(13), q(15), q(19), q(10), 6 * s, c.b); pb.thick(q(20), q(12), q(20), bot, 2 * s, c.b); pb.thick(q(17), q(14), q(18), bot, 1.8 * s, c.d); pb.rect(Math.round(q(9)), bot, Math.round(q(5)), 1, c.d);
  } else {
    lg(8, a, c.d); lg(22, b, c.d); pb.thick(q(5), q(10) + y, q(0.5), q(12) + y, 2.6 * s, c.b); pb.set(0, Math.round(q(13)) + y, c.l);
    pb.ellipse(q(13), q(11) + y, q(9), q(4), c.b); pb.ellipse(q(21), q(10.5) + y, q(5.4), q(5), c.b); pb.ellipse(q(22), q(11) + y, q(3.6), q(4), c.l); pb.ellipse(q(14), q(14) + y, q(6), q(1.4), c.d); lg(9, b, c.b); lg(21, a, c.b);
  }
  const hx = q(sit ? 21 : 27), hy = q(sit ? 6 : 7.5) + (sit ? 0 : y);
  pb.ellipse(hx, hy, q(3.6), q(3.2), c.b); pb.poly([[hx + q(1.5), hy - q(1)], [hx + q(7), hy + q(1)], [hx + q(6.5), hy + q(2.8)], [hx + q(1), hy + q(3)]], c.l); pb.rect(Math.round(hx + q(6)), Math.round(hy + q(0.4)), Math.ceil(s), Math.ceil(s), K('#12101a'));
  pb.poly([[hx - q(3), hy - q(1)], [hx - q(2.5), hy - q(6)], [hx + q(0.5), hy - q(2)]], c.d); pb.poly([[hx - q(0.5), hy - q(2)], [hx + q(0.6), hy - q(6)], [hx + q(2.5), hy - q(1.5)]], c.b); pb.set(Math.round(hx + q(2)), Math.round(hy - q(0.6)), c.e);
  if (coat === 3) { pb.line(q(11), q(8), q(13), q(12), W.s); pb.line(q(13), q(8), q(15), q(12), W.s); }
  pb.outline(O); rim(pb, w, h, [c.b, c.l], c.m, 3, w - 6);
  return pb.toCanvas();
}

/* ------------------------------------------------------------------ the Lost Boy (26x36) */
const B = { s: K('#e8eefc'), sd: K('#bccbe8'), c: K('#7f95c4'), cd: K('#5a6ea0'), cl: K('#a9bde4'), h: K('#c9d8f4'), hd: K('#93a6d0'), r: K('#c9737d'), rd: K('#96505f'), e: K('#26304f'), b: K('#48547a'), hr: K('#8a95b8'), y: K('#ffd98a'), yl: K('#fff4d0'), k: K('#4a4438'), g: K('#a5673a'), gd: K('#74421f'), gl: K('#c98a55') };
const BO = K('#2a355c');
const fade = (c) => { // light at the hem: he never quite stands in the snow
  const g = c.getContext('2d'), id = g.getImageData(0, 0, c.width, c.height), d = id.data;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i + 3]) d[i + 3] = y > 30 ? 255 * Math.max(0.12, 1 - (y - 30) * 0.24) : 236; }
  g.putImageData(id, 0, 0); return c;
};
const lantern = (pb, x, y) => { pb.set(x + 1, y - 1, B.k); pb.rect(x, y, 4, 1, B.k); pb.rect(x, y + 1, 4, 4, B.y); pb.rect(x + 1, y + 2, 2, 2, B.yl); pb.rect(x, y + 5, 4, 1, B.k); };
const mitt = (pb, x, y) => { pb.ellipse(x, y, 3.4, 3.6, B.g); pb.ellipse(x, y, 1.6, 1.8, B.gd); for (const q of [-2, 0, 2]) pb.line(x + q, y - 5, x + q, y - 2, B.g); pb.line(x + 4, y - 1, x + 3, y + 2, B.gl); pb.line(x - 1, y - 4, x + 1, y - 3, B.gl); };
function boyFront(phase, back, pose, peter) {
  const pb = new PixBuf(26, 36), cx = 13, sw = [1, 0, -1, 0][phase], y = phase % 2, up = pose === 'cast';
  for (const [s, k] of [[-1, sw], [1, -sw]]) { pb.rect(cx + s * 3 - 1, 28, 3, 4 + (k > 0 ? 0 : 1), B.b); pb.rect(cx + s * 3 - 2, 32 + (k > 0 ? -1 : 0), 4, 2, B.b); }
  // a coat meant for someone bigger, buttoned wrong
  pb.poly([[cx - 4, 18 + y], [cx + 3, 18 + y], [cx + 7, 30], [cx - 7, 30]], B.c); pb.poly([[cx + 1, 18 + y], [cx + 3, 18 + y], [cx + 7, 30], [cx + 3, 30]], B.cd); pb.line(cx - 4, 19 + y, cx - 6, 29, B.cl);
  if (!back) for (const [q, w] of [[21, 0], [24, 0], [27, 1]]) pb.set(cx - 1 + w, q, B.yl);
  // sleeves over his hands; the lantern
  pb.thick(cx - 5, 20 + y, cx - 7, 25 + sw, 2.6, B.c); pb.rect(cx - 9, 25 + sw, 3, 2, B.cl);
  if (up) { pb.thick(cx + 5, 20 + y, cx + 8, 13, 2.6, B.c); lantern(pb, cx + 7, 7); }
  else { pb.thick(cx + 5, 20 + y, cx + 7, 24 - sw, 2.6, B.c); if (peter) mitt(pb, cx + 7, 27); else lantern(pb, cx + 6, 26 - sw); }
  // head: hair out from under a knitted hat
  pb.ellipse(cx - 0.5, 13 + y, 5.4, 5, back ? B.hr : B.s); if (!back) { pb.rect(cx - 6, 11 + y, 2, 4, B.hr); pb.rect(cx + 4, 11 + y, 2, 4, B.hr); pb.rect(cx - 3, 13 + y, 1, 2, B.e); pb.rect(cx + 2, 13 + y, 1, 2, B.e); pb.set(cx - 4, 15 + y, B.r); pb.set(cx + 3, 15 + y, B.r); pb.set(cx - 1, 16 + y, B.sd); pb.set(cx, 16 + y, B.sd); pb.line(cx - 3, 10 + y, cx + 1, 10 + y, B.hr); }
  pb.poly([[cx - 6, 10 + y], [cx - 5, 5 + y], [cx - 1, 3 + y], [cx + 4, 5 + y], [cx + 5, 10 + y]], B.h); pb.rect(cx - 6, 9 + y, 11, 2, B.hd); for (let i = 0; i < 5; i++) pb.set(cx - 5 + i * 2, 7 + y, B.hd); pb.circle(cx - 0.5, 2.5 + y, 1.9, B.yl);
  // the scarf somebody knitted, much too long
  pb.rect(cx - 5, 18 + y, 10, 3, B.r); pb.line(cx - 5, 20 + y, cx + 4, 20 + y, B.rd); if (!back) { pb.rect(cx - 5, 20 + y, 3, 8, B.r); pb.rect(cx - 5, 23 + y, 3, 1, B.yl); pb.rect(cx - 5, 26 + y, 3, 1, B.yl); } else { pb.rect(cx + 1, 20 + y, 3, 9 - (sw > 0), B.r); pb.rect(cx + 1, 24 + y, 3, 1, B.yl); }
  pb.outline(BO);
  return fade(pb.toCanvas());
}
function boySide(phase, pose) {
  const pb = new PixBuf(26, 36), cx = 12, sw = [2, 0, -2, 0][phase], y = phase % 2, up = pose === 'cast';
  pb.rect(cx - 2 - sw, 28, 3, 5, B.b); pb.rect(cx - 2 - sw, 32, 5, 2, B.b); pb.rect(cx + sw, 28, 3, 5, B.b); pb.rect(cx + sw, 32, 5, 2, B.b);
  // the scarf streams behind him
  const f = phase % 2 ? 1 : 0; pb.rect(cx - 9, 19 + f, 6, 3, B.r); pb.rect(cx - 12, 20 - f, 4, 3, B.r); pb.rect(cx - 10, 19 + f, 1, 3, B.yl); pb.rect(cx - 12, 20 - f, 1, 3, B.yl);
  pb.poly([[cx - 3, 18 + y], [cx + 3, 18 + y], [cx + 5, 30], [cx - 6, 30]], B.c); pb.poly([[cx - 3, 18 + y], [cx - 1, 18 + y], [cx - 3, 30], [cx - 6, 30]], B.cd); pb.line(cx + 3, 20 + y, cx + 5, 29, B.cl);
  if (up) { pb.thick(cx + 1, 20 + y, cx + 7, 15, 2.6, B.c); lantern(pb, cx + 7, 9); } else { pb.thick(cx + 1, 20 + y, cx + 4 + sw * 0.5, 25, 2.6, B.cl); lantern(pb, Math.round(cx + 4 + sw * 0.5), 26); }
  pb.ellipse(cx + 0.5, 13 + y, 5, 5, B.s); pb.rect(cx - 5, 11 + y, 4, 5, B.hr); pb.rect(cx + 3, 13 + y, 1, 2, B.e); pb.set(cx + 2, 15 + y, B.r); pb.set(cx + 6, 14 + y, B.sd); pb.line(cx, 10 + y, cx + 4, 10 + y, B.hr);
  pb.poly([[cx - 5, 10 + y], [cx - 5, 5 + y], [cx - 1, 3 + y], [cx + 4, 5 + y], [cx + 5, 10 + y]], B.h); pb.rect(cx - 5, 9 + y, 11, 2, B.hd); for (let i = 0; i < 5; i++) pb.set(cx - 4 + i * 2, 7 + y, B.hd); pb.circle(cx - 1.5, 2.5 + y, 1.9, B.yl);
  pb.rect(cx - 4, 18 + y, 8, 3, B.r); pb.line(cx - 4, 20 + y, cx + 3, 20 + y, B.rd);
  pb.outline(BO);
  return fade(pb.toCanvas());
}
export const peterPortrait = () => boyFront(1, false, null, true);

/* ------------------------------------------------------------------ the Huntsman (30x36) */
const H = { c: K('#3f6b45'), cd: K('#28472f'), cl: K('#5f9160'), l: K('#7a5232'), ld: K('#4f3320'), ll: K('#a87a4c'), s: K('#d9a57c'), sd: K('#a87652'), k: K('#16181c'), bd: K('#5a3c28'), y: K('#e2b657'), st: K('#c8d4e2'), sw: K('#f2f8ff'), w: K('#8a5c34'), wl: K('#b98650'), f: K('#e8ede6'), r: K('#b8443c') };
const bow = (pb, x, y, flip) => { const s = flip ? -1 : 1; for (let i = -8; i <= 8; i++) { const o = Math.round((1 - (i / 8) ** 2) * 5); pb.set(x + s * o, y + i, i % 5 ? H.w : H.wl); pb.set(x + s * o + s, y + i, H.w); pb.set(x, y + i, H.f); } };
const knife = (pb, x, y, dx) => { pb.rect(x, y, 2, 2, H.ld); for (let i = 1; i <= 6; i++) { pb.set(x + dx * i, y - 1, H.sw); pb.set(x + dx * i, y, H.st); } };
function huntFront(phase, back, pose) {
  const pb = new PixBuf(30, 36), late = [], cx = 15, lift = [[2, 0], [0, 0], [0, 2], [0, 0]][phase], sw = [1, 0, -1, 0][phase], y = phase % 2;
  for (const [s, up] of [[-1, lift[0]], [1, lift[1]]]) { const x = cx + s * 3; pb.rect(x - 1, 27, 3, 5 - up, H.ld); pb.rect(x - 2, 30 - up, 4, 4, H.l); pb.rect(x - 2, 30 - up, 4, 1, H.ll); }
  // cloak, ragged at the hem, over a leather jerkin
  pb.poly([[cx - 5, 16 + y], [cx + 5, 16 + y], [cx + 9, 29], [cx - 9, 29]], back ? H.c : H.cd); for (let i = 0; i < 6; i++) pb.set(cx - 8 + i * 3, 30, back ? H.c : H.cd);
  if (!back) { pb.poly([[cx - 4, 16 + y], [cx + 4, 16 + y], [cx + 4, 28], [cx - 4, 28]], H.l); pb.line(cx - 4, 17 + y, cx + 4, 25, H.ld); pb.rect(cx - 4, 24, 9, 2, H.ld); pb.rect(cx - 1, 24, 2, 2, H.y); pb.poly([[cx - 6, 16 + y], [cx - 4, 16 + y], [cx - 6, 29], [cx - 9, 29]], H.c); pb.poly([[cx + 6, 16 + y], [cx + 4, 16 + y], [cx + 6, 29], [cx + 9, 29]], H.c); pb.line(cx - 6, 18 + y, cx - 8, 28, H.cl); }
  else { pb.line(cx - 5, 18 + y, cx - 8, 28, H.cl); pb.line(cx + 2, 18 + y, cx + 3, 28, H.cd); pb.thick(cx + 5, 15 + y, cx - 3, 26, 3.6, H.l); pb.line(cx + 6, 15 + y, cx - 2, 26, H.ll); late.push(() => { for (const q of [4, 6, 8]) { pb.line(cx + q, 12 + y, cx + q + 1, 8 + y, H.f); pb.set(cx + q + 1, 7 + y, H.r); } }); }
  // arms
  if (pose === 'bow') { pb.thick(cx + 5, 18 + y, cx + 9, 19, 2.8, H.c); late.push(() => bow(pb, cx + 9, 19, false)); pb.thick(cx - 5, 18 + y, cx + 2, 19, 2.6, H.cl); pb.rect(cx + 2, 18, 2, 2, H.s); }
  else if (pose === 'act') { pb.thick(cx + 5, 18 + y, cx + 9, 23, 2.8, H.c); late.push(() => knife(pb, cx + 9, 23, 0.8)); pb.thick(cx - 5, 18 + y, cx - 7, 23, 2.8, H.c); }
  else { pb.thick(cx - 6, 18 + y, cx - 8, 23 + sw, 2.8, H.c); pb.rect(cx - 9, 24 + sw, 2, 2, H.s); pb.thick(cx + 6, 18 + y, cx + 8, 23 - sw, 2.8, H.c); if (!back) { pb.rect(cx + 7, 24 - sw, 2, 2, H.s); late.push(() => { for (let i = 0; i < 6; i++) { pb.set(cx + 8, 26 - sw + i, H.st); if (i < 5) pb.set(cx + 9, 26 - sw + i, H.sw); } }); } }
  // a deep hood; the bow across his back
  if (!back && pose !== 'bow') { late.push(() => { pb.line(cx - 8, 4 + y, cx - 11, 8 + y, H.wl); pb.line(cx - 11, 8 + y, cx - 11, 15 + y, H.w); pb.line(cx - 7, 4 + y, cx - 9, 17 + y, H.f); }); }
  pb.poly([[cx, 2 + y], [cx + 6, 8 + y], [cx + 6, 16 + y], [cx - 6, 16 + y], [cx - 6, 8 + y]], H.c); pb.ellipse(cx, 10 + y, 6.4, 6.4, H.c); pb.poly([[cx - 1, 2 + y], [cx + 2, 0 + y], [cx + 3, 5 + y]], H.cl); pb.line(cx - 6, 9 + y, cx - 3, 4 + y, H.cl);
  if (!back) { pb.ellipse(cx, 11.5 + y, 4.2, 4.4, H.k); pb.ellipse(cx, 12.5 + y, 3.4, 3, H.s); pb.rect(cx - 3, 10 + y, 7, 1, H.sd); pb.set(cx - 2, 11 + y, H.k); pb.set(cx + 2, 11 + y, H.k); pb.rect(cx - 3, 13 + y, 7, 3, H.bd); pb.rect(cx - 1, 14 + y, 3, 1, H.sd); } else pb.line(cx, 4 + y, cx, 14 + y, H.cd);
  pb.outline(O); for (const f of late) f();
  return pb.toCanvas();
}
function huntSide(phase, pose) {
  const pb = new PixBuf(30, 36), late = [], cx = 13, sw = [3, 0, -3, 0][phase], y = phase % 2;
  for (const [d, far] of [[-sw, true], [sw, false]]) { pb.thick(cx, 26, cx + d, 31, 3, H.ld); pb.rect(cx + d - 2, 30, 4, 4, far ? H.ld : H.l); pb.rect(cx + d + 1, 32, 3, 2, far ? H.ld : H.l); }
  pb.poly([[cx - 3, 16 + y], [cx + 4, 16 + y], [cx + 5, 27], [cx - 3, 28]], H.l); pb.rect(cx - 3, 24, 8, 2, H.ld); pb.rect(cx + 3, 24, 2, 2, H.y);
  // cloak streaming, quiver under it
  pb.thick(cx - 7, 12 + y, cx - 3, 23, 3.4, H.l); late.push(() => { for (const q of [-9, -7]) { pb.line(cx + q, 10 + y, cx + q - 1, 6 + y, H.f); pb.set(cx + q - 1, 5 + y, H.r); } });
  pb.poly([[cx - 4, 15 + y], [cx + 3, 15 + y], [cx + 1, 21 + y], [cx - 4, 29], [cx - 10 - (phase % 2), 28 - (phase % 2)]], H.c); pb.line(cx - 5, 18 + y, cx - 9, 27, H.cd); pb.line(cx - 1, 17 + y, cx - 4, 28, H.cl);
  if (pose === 'bow') { pb.thick(cx + 1, 18 + y, cx + 9, 18, 2.6, H.cl); late.push(() => { bow(pb, cx + 9, 18, false); }); pb.thick(cx, 18 + y, cx + 3, 17, 2.6, H.c); pb.line(cx + 3, 18, cx + 15, 18, H.wl); pb.set(cx + 16, 18, H.sw); }
  else if (pose === 'act') { pb.thick(cx + 1, 18 + y, cx + 8, 20, 2.8, H.cl); pb.rect(cx + 8, 19, 2, 2, H.s); late.push(() => knife(pb, cx + 9, 20, 1)); }
  else { pb.thick(cx, 18 + y, cx + 3 + sw * 0.6, 23, 2.8, H.cl); const hx = Math.round(cx + 3 + sw * 0.6); pb.rect(hx, 24, 2, 2, H.s); late.push(() => { for (let i = 0; i < 6; i++) { pb.set(hx + 1 + (i >> 1), 25 + i, H.st); pb.set(hx + 2 + (i >> 1), 25 + i, H.sw); } }); }
  pb.ellipse(cx + 1, 10 + y, 6, 6.4, H.c); pb.poly([[cx - 4, 7 + y], [cx - 7, 3 + y], [cx + 2, 4 + y]], H.c); pb.line(cx - 6, 4 + y, cx + 1, 4 + y, H.cl); pb.ellipse(cx + 4, 11.5 + y, 3, 4.2, H.k); pb.ellipse(cx + 4.5, 12 + y, 2.6, 3, H.s); pb.set(cx + 5, 11 + y, H.k); pb.set(cx + 8, 12 + y, H.s); pb.rect(cx + 3, 14 + y, 5, 2, H.bd); pb.line(cx + 2, 6 + y, cx + 6, 7 + y, H.cl);
  pb.outline(O); for (const f of late) f();
  return pb.toCanvas();
}

/* ------------------------------------------------------------------ the lost toys */
function toy(kind, f) {
  const pb = new PixBuf(18, 22), up = f ? 1 : 0, k = K('#241a20');
  if (kind === 'bear') { // worn smooth, one eye a button, one ear sewn back on
    const b = K('#a8784a'), d = K('#7a5230'), l = K('#d6ad7a'); pb.ellipse(9, 15 - up, 5, 5, b); pb.ellipse(9, 16 - up, 3, 3, l); pb.circle(5, 4 - up, 2.2, b); pb.circle(13, 4 - up, 2.2, d); pb.ellipse(9, 7 - up, 5.2, 4.6, b); pb.ellipse(9, 9 - up, 2.4, 1.8, l); pb.set(9, 8 - up, k); pb.set(6, 6 - up, k); pb.rect(11, 5 - up, 2, 2, K('#5b9cff')); pb.rect(3 - up, 12, 2, 4, b); pb.rect(14 + up, 12, 2, 4, b); pb.rect(5, 19, 3, 2, d); pb.rect(11, 19 - up, 3, 2, d); pb.rect(6, 11 - up, 7, 1, K('#c4342e')); pb.line(13, 14 - up, 11, 17 - up, K('#5bd06a'));
  } else if (kind === 'mitten') { // red, one white snowflake, no partner
    const r = K('#d14f55'), d = K('#96303c'), w = K('#f5f1ea'); pb.rect(5, 6 - up * 2, 8, 10, r); pb.ellipse(9, 6 - up * 2, 4, 3, r); pb.ellipse(14, 10 - up * 2, 2, 3, r); pb.rect(5, 16 - up * 2, 8, 3, w); pb.line(5, 17 - up * 2, 12, 17 - up * 2, K('#cbbfae')); pb.set(9, 8 - up * 2, w); pb.set(8, 9 - up * 2, w); pb.set(10, 9 - up * 2, w); pb.set(9, 10 - up * 2, w); pb.set(9, 9 - up * 2, w); pb.line(5, 7 - up * 2, 5, 15 - up * 2, d); pb.set(7, 12 - up * 2, k); pb.set(11, 12 - up * 2, k);
  } else if (kind === 'tin') { // a tin soldier, his paint rubbed off at the elbows
    const r = K('#5b7fc4'), s = K('#a8b4c4'), w = K('#e8edf4'); pb.rect(6, 1, 6, 5, k); pb.rect(8, 0, 2, 1, K('#d8433b')); pb.rect(5, 5, 8, 1, K('#d4a84a')); pb.rect(6, 6, 6, 4, K('#e8c4a4')); pb.set(7, 7, k); pb.set(10, 7, k); pb.rect(5, 10, 8, 6, r); pb.rect(8, 10, 2, 6, w); pb.rect(4, 11, 1, 4, s); pb.rect(13, 10, 2, 1, s); pb.rect(14, 3, 1, 9, s); pb.rect(6, 16, 2, 4 - up, w); pb.rect(10, 16, 2, 3 + up, w); pb.rect(5, 20 - up, 3, 1, k); pb.rect(10, 19 + up, 3, 1, k); pb.set(5, 14, s); pb.set(12, 12, s);
  } else { // the music box
    const b = K('#7a4a8a'), l = K('#a86fb8'), y = K('#ffd36b'); pb.rect(3, 12, 12, 8, b); pb.rect(3, 12, 12, 1, l); pb.rect(4, 14, 10, 1, y); pb.rect(4, 18, 10, 1, y); pb.poly([[3, 11], [5, 5], [15, 5], [14, 11]], l); pb.rect(8, 7 + up, 2, 4, K('#f5f1ea')); pb.set(8 + up, 5 + up, K('#e8c4a4')); pb.poly([[6, 11], [9, 8 + up], [12, 11]], K('#ffb0b8')); pb.rect(15, 15, 2, 1, y); pb.rect(16, 14 + up * 2, 1, 2, y);
  }
  pb.outline(O);
  return pb.toCanvas();
}

const flashOf = (set) => { const f = {}; for (const d in set) f[d] = set[d].map(whiteOf); return f; };
const facing = (down, up, right) => ({ down, up, right, left: right.map(mirror) });
export function buildHeroes3() {
  const P = [0, 1, 2, 3], one = (d, u, r) => facing([d], [u], [r]);
  const mk = (set, poses) => ({ set, flash: flashOf(set), poses });
  const both = (imgs) => ({ right: imgs, left: imgs.map(mirror) });
  return {
    heroes: {
      direwolf: mk(facing(P.map((p) => wolfFront(p)), P.map((p) => wolfFront(p, true)), P.map((p) => wolfSide(p))), { act: one(wolfFront(1, false, 'act'), wolfFront(1, true), wolfSide(1, 'act')), howl: one(wolfFront(1, false, 'howl'), wolfFront(1, true), wolfSide(1, 'howl')) }),
      lostboy: mk(facing(P.map((p) => boyFront(p)), P.map((p) => boyFront(p, true)), P.map((p) => boySide(p))), { cast: one(boyFront(1, false, 'cast'), boyFront(1, true, 'cast'), boySide(1, 'cast')) }),
      huntsman: mk(facing(P.map((p) => huntFront(p)), P.map((p) => huntFront(p, true)), P.map((p) => huntSide(p))), { act: one(huntFront(1, false, 'act'), huntFront(1, true, 'act'), huntSide(1, 'act')), cast: one(huntFront(1, false, 'bow'), huntFront(1, true, 'bow'), huntSide(1, 'bow')) }),
    },
    // friends, by look: { right: [frames], left: [frames], sit?: { right, left } }
    friends: {
      ...Object.fromEntries([0, 1, 2].map((c) => ['wolf' + c, { ...both(P.map((p) => packWolf(p, c))), sit: both([packWolf(1, c, 1, 'sit')]) }])),
      oldgrey: { ...both(P.map((p) => packWolf(p, 3, 1.35))), sit: both([packWolf(1, 3, 1.35, 'sit')]) },
      ...Object.fromEntries(['bear', 'tin', 'mitten', 'music'].map((k) => [k, both([toy(k, 0), toy(k, 1)])])),
    },
  };
}
