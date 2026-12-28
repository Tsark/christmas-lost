// Scenery for Part Two, drawn in code like the rest: the tree with no leaves, what lies about the valley, and the inside of
// Santa's workshop on the one night it packed for something else.
import { PixBuf, col, rng, hash2 } from './util.js';

const K = (h, a) => col(h, a), INK = K('#14121c'), SN = K('#e6eef8'), SND = K('#b9c9de');
const done = (pb, ox, oy, kind, extra = {}) => ({ img: pb.toCanvas(), ox, oy, w: pb.w, h: pb.h, kind, ...extra });
const fleck = (pb, x0, y0, w, h, base, c, n, seed) => { for (let k = 0; k < n; k++) { const x = x0 + Math.floor(hash2(k, seed) * w), y = y0 + Math.floor(hash2(k, seed + 1) * h); if (pb.get(x, y) === base) pb.set(x, y, c); } };

/* ---------------------------------------------------------------- the tree */
export const TREE = { W: 760, H: 640, ox: 360, oy: 612, mouth: { w: 58, h: 66 } };
function makeTree() {
  const { W, H } = TREE, pb = new PixBuf(W, H), R = rng(1310), B = K('#2b2633'), Bl = K('#463f54'), Bh = K('#6a6180'), Bd = K('#17141f'), cx = TREE.ox, by = TREE.oy;
  // a limb: thick at the root, thinner at every fork, and never a leaf on it
  const limb = (x, y, a, len, w, n) => {
    let px = x, py = y; const steps = Math.max(3, Math.round(len / 7));
    for (let i = 0; i < steps; i++) { a += (R() - 0.5) * 0.34; const nx = px + Math.cos(a) * (len / steps), ny = py + Math.sin(a) * (len / steps), ww = w * (1 - (i / steps) * 0.42); pb.thick(px, py, nx, ny, ww, B); if (ww > 3) { pb.thick(px - ww * 0.3, py - ww * 0.18, nx - ww * 0.3, ny - ww * 0.18, Math.max(1, ww * 0.26), Bl); if (R() < 0.35) pb.line(px + ww * 0.24, py, nx + ww * 0.24, ny, Bd); } px = nx; py = ny; if (n > 0 && i > 1 && R() < 0.3) limb(px, py, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), len * 0.42, ww * 0.46, n - 2); }
    if (n > 0) { const s = 0.3 + R() * 0.3; limb(px, py, a - s, len * 0.72, w * 0.56, n - 1); limb(px, py, a + s * (0.8 + R() * 0.5), len * 0.7, w * 0.54, n - 1); if (R() < 0.4) limb(px, py, a + (R() - 0.5) * 0.4, len * 0.6, w * 0.4, n - 1); }
  };
  for (const [a, l, w, n] of [[-2.6, 120, 34, 5], [-2.05, 130, 40, 5], [-1.5, 138, 44, 5], [-1.0, 128, 38, 5], [-0.5, 118, 32, 5]]) limb(cx + Math.cos(a) * 20, by - 214, a, l, w, n);
  // the trunk: wider than a house, twisted as if something once wrung it out
  for (let y = 0; y < 230; y++) { const u = y / 230, w = 62 + 92 * Math.pow(1 - u, 2.6) + Math.sin(u * 9) * 4, off = Math.sin(u * 4.2) * 9; for (let x = -w; x <= w; x++) { const q = x / w, n = Math.sin(q * 9 + u * 7 + Math.sin(u * 13) * 0.6) + (hash2(Math.round(x + 400) >> 1, y >> 2) - 0.5) * 0.9; pb.set(cx + off + x, by - y, q < -0.86 ? Bh : n > 0.82 ? Bl : n < -0.84 ? Bd : q > 0.62 ? (n > 0 ? B : Bd) : B); } }
  // roots running out over the snow
  for (const [a, l, w] of [[2.95, 190, 34], [2.62, 160, 26], [0.2, 190, 34], [0.5, 156, 26], [2.2, 96, 20], [0.95, 96, 20]]) { let px = cx + Math.cos(a) * 82, py = by - 26, q = a; for (let i = 0; i < 16; i++) { q += (R() - 0.5) * 0.3; const nx = px + Math.cos(q) * (l / 16), ny = Math.min(by + 24, py + Math.sin(q) * (l / 16) * 0.42 + (i < 5 ? 3 : 0)), ww = w * (1 - i / 17); pb.thick(px, py, nx, ny, ww, B); pb.thick(px, py - ww * 0.32, nx, ny - ww * 0.32, Math.max(1, ww * 0.24), i % 3 ? Bl : Bh); px = nx; py = ny; } }
  // the cave at its foot
  const M = TREE.mouth; for (let y = 0; y < M.h; y++) { const u = y / M.h, w = M.w * Math.sqrt(1 - u * u) * (0.92 + 0.08 * Math.sin(y * 0.6)); for (let x = -w - 5; x <= w + 5; x++) pb.set(cx + x, by - y, Math.abs(x) > w ? Bh : K(Math.abs(x) > w - 6 ? '#0d0b14' : '#050409')); }
  for (let k = 0; k < 9; k++) { const x = cx - 46 + k * 11, y0 = by - Math.sqrt(Math.max(0, 1 - ((x - cx) / M.w) ** 2)) * M.h; pb.thick(x, y0 - 2, x + (R() - 0.5) * 8, y0 + 7 + R() * 9, 2.4, B); }
  // snow, caught on the west side of everything
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) if (pb.get(x, y) && !pb.get(x, y - 1) && hash2(x >> 3, 5) < 0.62) { pb.set(x, y, SN); if (hash2(x, y) < 0.5) pb.set(x, y + 1, SND); }
  pb.outline(INK); return done(pb, TREE.ox, TREE.oy, 'building');
}
// one of the three great roots that lie across the mouth. k: which
function makeRoot(k) {
  const W = 150, H = 104, pb = new PixBuf(W, H), B = K('#3a3346'), Bl = K('#5a5070'), Bh = K('#8478a0'), Bd = K('#1d1928'), R = rng(77 + k);
  const path = [[[8, 100], [28, 60], [66, 44], [104, 58], [140, 100]], [[2, 62], [40, 34], [82, 62], [118, 40], [148, 70]], [[24, 6], [50, 40], [62, 74], [96, 82], [132, 98]]][k], w = [21, 18, 19][k];
  const at = (u) => { const q = u * (path.length - 1), i = Math.min(path.length - 2, Math.floor(q)), f = q - i, s = f * f * (3 - 2 * f); return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * s]; };
  for (let i = 0; i <= 90; i++) { const u = i / 90, [x, y] = at(u), ww = w * (0.72 + 0.28 * Math.sin(u * Math.PI)); pb.circle(x, y, ww / 2, B); } for (let i = 0; i <= 90; i++) { const [x, y] = at(i / 90); pb.circle(x - 2, y - w * 0.24, 2.2, i % 13 < 3 ? Bh : Bl); pb.circle(x + 1, y + w * 0.3, 1.4, Bd); }
  for (let i = 0; i < 9; i++) { const [x, y] = at(0.08 + i * 0.1), a = (R() < 0.5 ? -1 : 1) * (1.2 + R() * 0.6); pb.thick(x, y, x + Math.cos(a) * 16, y + Math.sin(a) * 15, 2, B); }
  pb.outline(INK); return pb.toCanvas();
}

/* ---------------------------------------------------------------- the valley */
function makePost() { const pb = new PixBuf(26, 52), S = K('#7a849a'), Sl = K('#a3aec4'), Sd = K('#525b70'); pb.poly([[5, 50], [7, 8], [18, 5], [21, 50]], S); pb.poly([[5, 50], [7, 8], [11, 7], [11, 50]], Sl); for (const y of [18, 30, 41]) pb.line(6, y, 20, y + 1, Sd); fleck(pb, 4, 4, 18, 46, S, Sd, 30, 3); pb.rect(3, 48, 20, 3, Sd); pb.ellipse(12.5, 6, 8, 3, SN); pb.ellipse(13, 50, 12, 2, SND); pb.rect(18, 24, 3, 3, K('#d9d3c0')); pb.rect(19, 27, 2, 3, K('#a39b82')); pb.outline(INK); return done(pb, 13, 50, 'rock'); }
function makeFold(w, seed) { const R = rng(seed), pb = new PixBuf(w, 30), T = [K('#7a849a'), K('#98a3b8'), K('#5e677c')]; for (let r = 0; r < 3; r++) for (let x = -(r % 2) * 5; x < w; ) { const q = 8 + Math.floor(R() * 7); pb.ellipse(x + q / 2, 24 - r * 7, q / 2, 4, T[Math.floor(R() * 3)]); x += q; } for (let x = 0; x < w; x++) { const h = 1 + Math.round(hash2(x >> 2, seed) * 2); pb.rect(x, 7 - h + Math.round(Math.sin(x * 0.2)), 1, h + 1, SN); } pb.outline(INK); return done(pb, w >> 1, 28, 'fence'); }
function makeHamRack() { const pb = new PixBuf(74, 58), W = K('#6a4a34'), Wl = K('#8d6848'), M = [K('#a84a3a'), K('#8e3a30'), K('#c46a50')], F = K('#e8cbb0'); for (const x of [5, 67]) { pb.rect(x, 6, 4, 50, W); pb.rect(x, 6, 1, 50, Wl); } pb.rect(1, 5, 72, 4, W); pb.rect(1, 5, 72, 1, Wl); [[17, 11, 0], [33, 14, 1], [50, 10, 2]].forEach(([x, y, i]) => { pb.rect(x, 9, 1, y - 5, K('#b4becc')); pb.ellipse(x, y + 13, 6, 10, M[i]); pb.ellipse(x - 2, y + 11, 2, 5, F); pb.rect(x - 1, y + 21, 3, 6, K('#efe6d2')); }); pb.ellipse(37, 4, 35, 2, SN); pb.outline(INK); return done(pb, 37, 56, 'big'); }
function makeSmokehouse() {
  const W = 190, H = 150, pb = new PixBuf(W, H), L = K('#4a3c38'), Ll = K('#66544c'), Ld = K('#302624'), S = K('#6d7688');
  pb.rect(22, 72, 146, 70, L); for (let y = 72; y < 142; y += 8) { pb.rect(22, y, 146, 1, Ll); pb.rect(22, y + 7, 146, 1, Ld); } fleck(pb, 22, 72, 146, 70, L, Ld, 160, 5);
  for (let y = 0; y < 48; y++) { const w = 26 + y * 1.36; pb.rect(Math.round(95 - w), 30 + y, Math.round(w * 2), 1, y % 7 < 1 ? K('#8fa2be') : y > 42 ? SND : SN); } pb.poly([[60, 30], [130, 30], [95, 72]], 0);
  for (let y = 0; y < 48; y++) { const w = 26 + y * 1.36; pb.rect(Math.round(95 - w), 30 + y, Math.round(w * 2), 1, y % 9 < 1 ? K('#a7b9d2') : y > 43 ? SND : SN); }
  for (const x of [40, 128]) { pb.rect(x, 4, 22, 40, S); for (let y = 6; y < 44; y += 7) for (let q = 0; q < 22; q += 8) pb.rect(x + q + ((y / 7) % 2 ? 3 : 0), y, 1, 6, K('#474e60')); pb.rect(x - 2, 2, 26, 5, K('#98a3b6')); pb.rect(x + 4, 0, 14, 3, K('#1a1418')); }
  pb.rect(74, 96, 42, 46, K('#120c0c')); pb.rect(70, 92, 50, 5, Ll); for (let k = 0; k < 5; k++) { pb.rect(78 + k * 8, 97, 1, 7 + (k % 3) * 4, K('#b4becc')); pb.ellipse(78 + k * 8, 109 + (k % 3) * 4, 2.6, 5, K('#8e3a30')); } pb.ellipse(95, 138, 16, 4, K('#7a2c14')); pb.ellipse(95, 139, 10, 2.4, K('#ff8a3c'));
  for (const x of [34, 134]) { pb.rect(x, 100, 22, 18, K('#1c1414')); pb.rect(x + 2, 102, 18, 14, K('#d8702a')); pb.rect(x + 10, 100, 2, 18, Ld); pb.rect(x, 108, 22, 2, Ld); }
  pb.outline(INK); return done(pb, 95, 142, 'building', { windows: [{ x: 45, y: 108 }, { x: 145, y: 108 }, { x: 95, y: 128 }], smoke: { x: 51, y: 0 } });
}
function makeTable() { const pb = new PixBuf(150, 58), W = K('#5e4634'), Wl = K('#86664a'), Wd = K('#3a2a20'); for (const x of [10, 44, 104, 136]) pb.rect(x, 34, 5, 20, Wd); pb.rect(3, 26, 144, 9, W); pb.rect(3, 26, 144, 2, Wl); pb.rect(3, 34, 144, 1, Wd); for (let k = 0; k < 13; k++) { const x = 9 + k * 10.6; pb.ellipse(x, 25, 4, 1.8, K('#b9c4d4')); pb.ellipse(x, 24.6, 2.6, 1, K('#7f8ca2')); pb.rect(Math.round(x + 5), 20, 1, 5, K('#aab4c4')); } pb.poly([[60, 24], [94, 24], [90, 8], [64, 8]], K('#3c4252')); pb.ellipse(77, 8, 14, 3, K('#23283a')); pb.ellipse(75, 3, 22, 2, 0); pb.ellipse(20, 26, 12, 1.4, SN); pb.ellipse(118, 26, 16, 1.6, SN); pb.outline(INK); return done(pb, 75, 54, 'big'); }
function makeBigChair() { const pb = new PixBuf(64, 92), W = K('#4e3a2e'), Wl = K('#7a5e48'), Wd = K('#30231c'); pb.rect(8, 4, 48, 56, W); for (let x = 12; x < 54; x += 9) pb.rect(x, 8, 5, 48, Wd); pb.rect(6, 2, 52, 5, Wl); for (const x of [6, 53]) pb.rect(x, 2, 5, 88, W); pb.rect(3, 56, 58, 9, Wl); pb.rect(3, 63, 58, 3, Wd); for (const x of [4, 55]) pb.rect(x, 64, 5, 26, Wd); pb.ellipse(32, 56, 24, 3, SN); pb.ellipse(32, 3, 22, 2, SN); pb.outline(INK); return done(pb, 32, 90, 'big'); }
function makeShoes() { const pb = new PixBuf(60, 34), W = K('#6a4a34'); pb.rect(2, 18, 56, 5, W); pb.rect(2, 18, 56, 1, K('#94704e')); for (const x of [6, 50]) pb.rect(x, 23, 4, 10, K('#4a3224')); [['#9a3a34', 0], ['#3f6a8a', 1], ['#6a7a3a', 0], ['#8a5a9a', 1]].forEach(([c, p], i) => { const x = 6 + i * 13; pb.rect(x, 11, 5, 7, K(c)); pb.rect(x, 15, 10, 3, K(c)); pb.rect(x, 17, 10, 1, K('#231a1a')); if (p || i === 2) { pb.circle(x + 2, 9, 2.6, K('#2a2420')); pb.set(x + 3, 8, K('#4a4438')); pb.set(x + 2, 6, K('#8ab86a')); } else pb.ellipse(x + 2, 10, 2, 1, SN); }); pb.outline(INK); return done(pb, 30, 32, 'deco'); }

/* ---------------------------------------------------------------- the sleigh */
export function makeSleigh(loaded = true, W = 96) {
  const pb = new PixBuf(W, 62), R = K('#b8322c'), Rl = K('#dd5a4c'), Rd = K('#7c1f1e'), G = K('#e0b04a'), Gl = K('#fff0b0'), Gd = K('#96702a');
  pb.thick(10, 56, 80, 56, 2.4, G); pb.thick(80, 56, 90, 48, 2.4, G); pb.circle(89, 45, 3, G); pb.circle(89, 45, 1, Rd); for (const x of [22, 44, 66]) { pb.thick(x, 44, x + 2, 55, 2, Gd); }
  if (loaded) { // the sack, with corners in it that sacks do not usually have
    pb.ellipse(25, 18, 17, 17, K('#8a6a44')); fleck(pb, 8, 0, 36, 36, K('#8a6a44'), K('#6c5032'), 70, 5); pb.poly([[14, 8], [8, 0], [20, 4]], K('#8a6a44')); pb.poly([[30, 4], [42, 2], [38, 14]], K('#8a6a44')); pb.rect(20, 0, 8, 3, K('#c4342e'));
    for (const [x, y, w, h, c, r] of [[34, 8, 11, 10, '#2d5fc0', '#f0c94e'], [10, 4, 9, 9, '#3f7a4a', '#f5f1ea']]) { pb.rect(x, y, w, h, K(c)); pb.rect(x + (w >> 1), y, 2, h, K(r)); pb.rect(x, y + (h >> 1), w, 1, K(r)); } pb.line(40, 6, 48, 0, K('#c9d2de')); pb.line(41, 6, 49, 0, K('#8c96a8'));
  }
  pb.poly([[4, 14], [12, 12], [18, 30], [50, 32], [62, 24], [74, 14], [84, 14], [78, 40], [64, 48], [14, 48], [6, 38]], R); pb.poly([[14, 40], [66, 40], [64, 48], [14, 48]], Rd); pb.poly([[18, 31], [50, 33], [52, 36], [18, 35]], Rl);
  pb.line(4, 13, 12, 11, Gl); pb.line(12, 11, 18, 30, G); pb.line(18, 30, 50, 32, G); pb.line(50, 32, 62, 24, G); pb.line(62, 24, 74, 13, G); pb.line(74, 13, 84, 13, Gl); pb.line(5, 14, 7, 38, Gd); for (let k = 0; k < 5; k++) { pb.set(20 + k * 9, 42, Gl); pb.set(21 + k * 9, 43, G); pb.set(19 + k * 9, 43, G); }
  pb.outline(INK); return done(pb, 48, 58, 'big');
}

/* ---------------------------------------------------------------- inside the workshop */
function makeBench() { const pb = new PixBuf(92, 54), W = K('#8a5e38'), Wl = K('#b08050'), Wd = K('#5b3a22'); pb.rect(4, 22, 84, 8, W); pb.rect(4, 22, 84, 2, Wl); pb.rect(8, 30, 6, 22, Wd); pb.rect(78, 30, 6, 22, Wd); pb.rect(14, 40, 64, 4, Wd); pb.rect(12, 12, 16, 10, K('#c4342e')); pb.rect(19, 12, 2, 10, K('#f0c94e')); pb.rect(34, 17, 12, 5, K('#c9d2de')); pb.rect(38, 8, 4, 9, K('#6a4028')); pb.circle(58, 17, 5, K('#3f7a4a')); pb.circle(57, 16, 1.6, K('#f5f1ea')); pb.rect(68, 14, 14, 8, K('#f5f1ea')); pb.rect(70, 16, 10, 1, K('#8c96a8')); pb.rect(70, 18, 7, 1, K('#8c96a8')); pb.outline(INK); return done(pb, 46, 52, 'big'); }
function makeShelf() { const pb = new PixBuf(84, 82), W = K('#6e4a2c'), Wd = K('#4a2e1a'), C = ['#c4342e', '#3f7a4a', '#2d5fc0', '#d4a84a', '#e8a0a8', '#8a4ac0', '#efe6d2']; pb.rect(2, 2, 80, 78, Wd); for (let r = 0; r < 4; r++) { pb.rect(2, 18 + r * 19, 80, 3, W); let x = 5; while (x < 74) { const w = 5 + Math.floor(hash2(x, r) * 7), h = 6 + Math.floor(hash2(x, r + 9) * 9), c = K(C[Math.floor(hash2(x, r + 5) * C.length)]); if (hash2(x, r + 3) < 0.25) pb.circle(x + w / 2, 18 + r * 19 - w / 2, w / 2, c); else { pb.rect(x, 18 + r * 19 - h, w, h, c); pb.rect(x + (w >> 1), 18 + r * 19 - h, 1, h, K('#fff0c0')); } x += w + 2; } } pb.rect(0, 0, 3, 82, W); pb.rect(81, 0, 3, 82, W); pb.outline(INK); return done(pb, 42, 80, 'building'); }
function makeStallPen() { const pb = new PixBuf(104, 40), W = K('#7a5234'), Wl = K('#a0714a'), Wd = K('#523420'); for (const x of [2, 34, 66, 97]) { pb.rect(x, 4, 5, 34, W); pb.rect(x, 4, 1, 34, Wl); pb.rect(x - 1, 2, 7, 3, Wl); } for (const y of [12, 24]) { pb.rect(2, y, 100, 5, W); pb.rect(2, y, 100, 1, Wl); pb.rect(2, y + 4, 100, 1, Wd); } pb.outline(INK); return done(pb, 52, 38, 'fence'); }
// the four presents that are not for children: k 0-3
export function makeWrapped(k) {
  const pb = new PixBuf(40, 44), P = [['#2d5fc0', '#f0c94e'], ['#3f7a4a', '#f5f1ea'], ['#8a2a6a', '#ffd36b'], ['#c4342e', '#d8eeff']][k], C = K(P[0]), B = K(P[1]);
  if (k === 0) { pb.thick(20, 42, 20, 14, 5, C); pb.rect(6, 4, 28, 13, C); pb.rect(6, 9, 28, 2, B); for (const y of [22, 30, 38]) pb.rect(17, y, 7, 2, B); } // a hammer, unmistakably
  if (k === 1) { pb.circle(20, 27, 13, C); pb.rect(7, 26, 27, 2, B); pb.rect(19, 14, 2, 26, B); } // a globe
  if (k === 2) { pb.ellipse(20, 20, 16, 6, C); pb.rect(4, 20, 33, 14, C); pb.ellipse(20, 34, 16, 6, C); for (let x = 6; x < 36; x += 6) pb.line(x, 21, x + 4, 36, B); } // a drum
  if (k === 3) { pb.poly([[20, 42], [4, 22], [10, 14], [30, 14], [36, 22]], C); pb.rect(18, 4, 4, 11, C); pb.line(5, 22, 35, 22, B); pb.line(20, 14, 20, 41, B); } // a top
  pb.circle(16, k ? 12 : 3, 3, B); pb.circle(24, k ? 12 : 3, 3, B); pb.circle(20, k ? 13 : 5, 1.6, K('#ffffff')); pb.outline(INK); return done(pb, 20, 42, 'deco');
}
function makePedestal() { const pb = new PixBuf(40, 24), W = K('#6e4a2c'), Wl = K('#9a6e44'); pb.rect(3, 4, 34, 18, W); pb.rect(1, 2, 38, 4, Wl); pb.rect(3, 20, 34, 2, K('#3e2716')); pb.rect(8, 10, 24, 1, K('#4a2e1a')); pb.outline(INK); return done(pb, 20, 22, 'deco'); }

/* ---------------------------------------------------------------- the woods of the valley */
// a tree that has been dead a long time and has not stopped moving about: twisted, bent over, all fingers. face: a hollow that looks back
function makeGnarl(seed, H, face) {
  const R = rng(seed), W = Math.round(H * 1.5), pb = new PixBuf(W, Math.round(H * 1.22)), B = K('#2a2530'), Bl = K('#4b4455'), Bh = K('#726a80'), Bd = K('#15121b'), lean = (R() - 0.5) * 0.7, cx = W / 2 - lean * H * 0.22, by = Math.round(H * 1.22) - 6;
  const limb = (x, y, a, len, w, n) => { const st = Math.max(3, Math.round(len / 5)); let px = x, py = y, turn = (R() - 0.5) * 0.3; for (let i = 0; i < st; i++) { a += turn + (R() - 0.5) * 0.42; const nx = px + Math.cos(a) * (len / st), ny = py + Math.sin(a) * (len / st), ww = w * (1 - (i / st) * 0.5); pb.thick(px, py, nx, ny, ww, B); if (ww > 2.4) pb.thick(px - ww * 0.28, py, nx - ww * 0.28, ny, Math.max(1, ww * 0.24), i % 3 ? Bl : Bh); px = nx; py = ny; } if (n <= 0) { for (const q of [-0.7, 0, 0.6]) pb.line(px, py, px + Math.cos(a + q) * (4 + R() * 5), py + Math.sin(a + q) * (4 + R() * 5), B); return; } const k = 2 + (R() < 0.45 ? 1 : 0); for (let i = 0; i < k; i++) limb(px, py, a + (i - (k - 1) / 2) * (0.75 + R() * 0.6), len * (0.55 + R() * 0.22), w * 0.55, n - 1); };
  // the trunk, wrung like a cloth
  const th = H * (0.4 + R() * 0.1), w0 = H * (face ? 0.105 : 0.07); let tx = cx, ty = by; for (let i = 0; i <= th; i++) { const u = i / th, w = w0 * (1.5 - u * 0.75) + (1 - u) ** 5 * w0 * 1.6, X = cx + lean * i * 0.9 + Math.sin(u * 5 + seed) * w0 * 0.5; for (let q = -w; q <= w; q++) { const n = Math.sin((q / w) * 6 + u * 11 + seed); pb.set(X + q, by - i, q < -w * 0.72 ? Bh : n > 0.7 ? Bl : n < -0.75 || q > w * 0.7 ? Bd : B); } tx = X; ty = by - i; }
  for (const [s, q] of [[-1, 2.6], [1, 2.9], [-1, 1.8], [1, 1.7]]) for (let i = 0; i <= 12; i++) { const u = i / 12; pb.circle(cx + s * w0 * (1 + (q - 0.4) * u), by - 3 + (q < 2 ? 4 : -1) * u + Math.sin(u * 5 + seed) * 1.2, Math.max(0.6, w0 * 0.42 * (1 - u)), B); }
  limb(tx, ty, -1.57 + lean * 0.8 - 0.55, H * 0.27, w0 * 1.15, 3); limb(tx, ty, -1.57 + lean * 0.8 + 0.5, H * 0.25, w0, 3); limb(tx, ty + H * 0.08, lean > 0 ? -2.7 : -0.4, H * 0.24, w0 * 0.7, 2);
  if (face) { const fx = Math.round(cx + lean * th * 0.5), fy = Math.round(by - th * 0.56), D = K('#050408'); for (const s of [-1, 1]) { pb.ellipse(fx + s * w0 * 0.55, fy, w0 * 0.34, w0 * 0.5, D); pb.line(fx + s * w0 * 0.2, fy - w0 * 0.75, fx + s * w0, fy - w0 * 0.4 - (seed % 2) * 2, Bh); } pb.ellipse(fx, fy + w0 * 1.45, w0 * 0.5, w0 * 0.8, D); for (let k = -2; k <= 2; k++) if ((k + seed) % 2) pb.rect(Math.round(fx + k * w0 * 0.2), Math.round(fy + w0 * 0.85), 1, 3, Bl); }
  for (let y = 1; y < pb.h; y++) for (let x = 0; x < W; x++) if (pb.get(x, y) && !pb.get(x, y - 1) && hash2(x >> 2, seed) < 0.34) pb.set(x, y, SND);
  pb.outline(INK); return done(pb, Math.round(cx), by, 'tree');
}
// what is left of a pine: a bare pole, broken arms hanging down, and grey beards of moss
function makeHusk(seed, H) {
  const R = rng(seed), W = 64, pb = new PixBuf(W, H + 4), B = K('#332c36'), Bl = K('#5a5160'), M = K('#5d6a6a'), Md = K('#414b4e'), cx = 32, by = H, lean = (R() - 0.5) * 10; const at = (u) => cx + lean * u + Math.sin(u * 4 + seed) * 2;
  for (let i = 0; i < H - 4; i++) { const u = i / H, w = 3.4 * (1 - u * 0.8); for (let q = -w; q <= w; q++) pb.set(at(u) + q, by - i, q < -w * 0.4 ? Bl : B); }
  for (let y = H * 0.24; y < H - 8; y += 5 + R() * 5) { const u = y / H; for (const s of [-1, 1]) { if (R() < 0.34) continue; const l = (1 - u) * 25 * (0.55 + R() * 0.7) + 4, x0 = at(u), y0 = by - y, x1 = x0 + s * l, y1 = y0 + l * (0.28 + R() * 0.5); pb.thick(x0, y0, x1, y1, 1.7, B); if (R() < 0.5) pb.line(x1, y1, x1 + s * 3, y1 + 6 + R() * 5, B); if (R() < 0.36) for (let k = 0; k < 4; k++) { const v = 0.35 + k * 0.18, L = 4 + R() * 9; pb.rect(Math.round(x0 + (x1 - x0) * v), Math.round(y0 + (y1 - y0) * v), 1, Math.round(L), k % 2 ? M : Md); } if (R() < 0.4) pb.line(x0, y0 - 1, x1, y1 - 1, SND); } }
  pb.outline(INK); return done(pb, cx, by, 'tree');
}
// the few that still have needles have gone black
function makeBlackPine(seed, H) { const R = rng(seed), W = Math.round(H * 0.6), pb = new PixBuf(W, H + 4), N = K('#1d2a2a'), Nl = K('#2f4140'), Nd = K('#10191a'), cx = W >> 1; pb.rect(cx - 2, H - 16, 5, 16, K('#2a2228')); for (let y = 0; y < H - 10; y++) { const u = y / (H - 10), t = (y % 13) / 13, w = u * W * 0.44 * (0.5 + t * 0.6) * (0.8 + hash2(y >> 3, seed) * 0.35); if (hash2(y >> 2, seed + 3) < 0.16) continue; for (let q = -w; q <= w; q++) { const h = hash2(q | 0, y + seed); if (h < 0.12) continue; pb.set(cx + q, y, t > 0.86 ? Nd : q < -w * 0.4 && h > 0.6 ? Nl : N); } if (t > 0.9) for (let k = 0; k < 5; k++) pb.rect(Math.round(cx + (R() - 0.5) * 2 * w), y, 1, 3 + Math.floor(R() * 4), Nd); } for (let k = 0; k < H * 0.5; k++) { const y = Math.floor(R() * (H - 14)), x = Math.floor(R() * W); if (pb.get(x, y) && !pb.get(x, y - 1)) { pb.set(x, y, SND); } } pb.outline(INK); return done(pb, cx, H, 'tree'); }

// what is left of the tree, once it has come down
export function stumpOf(tree) { const c = document.createElement('canvas'); c.width = tree.img.width; c.height = tree.img.height; const g = c.getContext('2d'), top = tree.oy - 104; for (let x = 0; x < c.width; x++) { const y = top + Math.round(Math.sin(x * 0.11) * 9 + hash2(x >> 2, 5) * 22 - Math.max(0, 40 - Math.abs(x - tree.ox - 30)) * 0.7); g.drawImage(tree.img, x, y, 1, c.height - y, x, y, 1, c.height - y); if (Math.abs(x - tree.ox) < 92) { g.fillStyle = x % 3 ? '#8a7a68' : '#6a5a4c'; g.fillRect(x, y, 1, 7); g.fillStyle = '#c9b48a'; g.fillRect(x, y, 1, 2); } } return { ...tree, img: c }; }

let kept = null;
export function valleyArt() {
  return kept || (kept = { tree: makeTree(), roots: [0, 1, 2].map(makeRoot), post: makePost(), folds: [makeFold(70, 3), makeFold(96, 8), makeFold(52, 5)], rack: makeHamRack(), smokehouse: makeSmokehouse(), table: makeTable(), chair: makeBigChair(), shoes: makeShoes(), sleigh: makeSleigh(true), empty: makeSleigh(false), bench: makeBench(), shelf: makeShelf(), pen: makeStallPen(), wrapped: [0, 1, 2, 3].map(makeWrapped), pedestal: makePedestal(),
    gnarl: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => makeGnarl(411 + k * 17, 104 + (k * 37) % 78, false)), faces: [0, 1, 2].map((k) => makeGnarl(903 + k * 29, 138 + k * 18, true)), husks: [0, 1, 2, 3, 4, 5].map((k) => makeHusk(77 + k * 13, 96 + (k * 31) % 74)), blackPines: [0, 1, 2].map((k) => makeBlackPine(55 + k * 7, 112 + k * 24)) });
}
