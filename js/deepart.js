// Scenery for the cave under the tree (Part Two): a hole in the ground that somebody very large keeps house in.
import { PixBuf, col, rng, hash2 } from './util.js';

const K = (h) => col(h), INK = K('#0d0b12'), { sin, cos, PI, round, floor, abs, min, max, sqrt } = Math;
const done = (pb, ox, oy, kind = 'prop', extra = {}) => ({ img: pb.toCanvas(), ox, oy, w: pb.w, h: pb.h, kind, ...extra });
const fleck = (pb, x0, y0, w, h, base, c, n, seed) => { for (let k = 0; k < n; k++) { const x = x0 + floor(hash2(k, seed) * w), y = y0 + floor(hash2(k, seed + 1) * h); if (pb.get(x, y) === base) pb.set(x, y, c); } };
const WOOD = K('#6b4a34'), WOODL = K('#8c6546'), WOODD = K('#46301f'), IRON = K('#7d8596'), IRONL = K('#b7bfcd'), IROND = K('#4b515f'), WAX = K('#e8dcb8'), WAXD = K('#b9a878'), FLAME = K('#ffd36b'), FLAMEL = K('#fff6d8'), FLAMED = K('#ff8a3c');

/* ------------------------------------------------------------ the coat room */
// thirteen hooks in a row. Six have coats on them
export const HOOKS = { n: 13, step: 22, w: 304, h: 118 };
function makeHooks() {
  const { w: W, h: H } = HOOKS, pb = new PixBuf(W, H), COATS = { 0: ['#7a6a4c', '#5a4d36', 88], 2: ['#5c6b7a', '#43505d', 80], 3: ['#7a4238', '#592e27', 84], 6: ['#4f5a3c', '#39422b', 74], 8: ['#6a5478', '#4c3b57', 70], 11: ['#8a7350', '#665538', 66] };
  for (let y = 8; y < H; y++) for (let x = 0; x < W; x++) { const b = floor(x / 19), n = hash2(x, (y >> 3) + b * 7); pb.set(x, y, x % 19 === 0 ? WOODD : x % 19 === 1 ? K('#5f412d') : n > 0.93 ? WOODD : n < 0.06 ? K('#5a3d2a') : K('#4e3626')); }
  pb.rect(0, 14, W, 9, WOOD); pb.rect(0, 14, W, 2, WOODL); pb.rect(0, 22, W, 1, WOODD); pb.rect(0, 4, W, 5, WOODL); pb.rect(0, 8, W, 1, WOODD);
  for (let k = 0; k < HOOKS.n; k++) {
    const x = 20 + k * HOOKS.step, c = COATS[k];
    pb.rect(x - 2, 15, 5, 7, IROND); for (let i = 0; i < 15; i++) { const a = -0.2 + i * 0.24; pb.circle(x + 4 - cos(a) * 4 - 3, 25 + sin(a) * 5, 1.2, i % 4 ? IRON : IRONL); }
    if (!c) { pb.rect(x - 1, 16, 1, 3, IRONL); continue; } // (bare, and clean)
    const A = K(c[0]), D = K(c[1]), h = c[2]; for (let i = 0; i < h; i++) { const u = i / h, w = 7 + u * 7 + sin(u * 9 + k) * 1.2 + (u < 0.12 ? u * 20 - 2.4 : 0); for (let q = -w; q <= w; q++) pb.set(x + q, 24 + i, sin((q / w) * 7 + u * 3 + k) > 0.72 || q > w * 0.75 ? D : A); } fleck(pb, x - 14, 24, 28, h, A, D, 26, k); pb.thick(x - 8, 32, x - 12, 32 + h * 0.62, 5, A); pb.thick(x + 8, 32, x + 12, 32 + h * 0.62, 5, D); pb.rect(x - 4, 23, 9, 4, D); if (k % 3 === 0) pb.rect(x - 8, 60, 8, 9, D); // (one with a patch)
  }
  pb.outline(INK); return done(pb, W / 2, H - 1, 'building');
}
// boots, each big enough to bathe in
function makeBoots(n, seed) { const W = 30 * n + 14, pb = new PixBuf(W, 48), P = ['#5a4030', '#46505e', '#6a4a3a', '#4e4a38']; for (let k = 0; k < n; k++) { const x = 6 + k * 30, A = K(P[(k + seed) % 4]), D = K('#2c2028'), t = 8 + ((k * 5 + seed) % 7); pb.poly([[x + 2, t], [x + 15, t], [x + 16, 32], [x + 26, 36], [x + 27, 44], [x, 44]], A); pb.rect(x + 1, t, 15, 4, D); pb.rect(x, 42, 28, 3, D); pb.line(x + 13, t + 5, x + 14, 32, D); for (let i = 0; i < 4; i++) pb.rect(x + 9, t + 9 + i * 5, 6, 1, K('#b9a27a')); fleck(pb, x, 34, 28, 10, A, K('#8d8478'), 16, k + seed); } pb.outline(INK); return done(pb, W / 2, 45); }
function makeRug() { const W = 190, H = 66, pb = new PixBuf(W, H), C = ['#7a3a34', '#8c6a42', '#44566a', '#5c5a44'].map(K); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = sqrt(((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2); if (q > 1 + (hash2(x, y) - 0.5) * 0.04) continue; pb.set(x, y, hash2(x, y) < 0.12 ? K('#3a2c30') : C[floor(q * 7) % 4]); } return done(pb, W / 2, H / 2, 'rug', { flat: true }); }

/* ------------------------------------------------------------ the rock */
function makeSpike(seed, H) { const R = rng(seed), W = round(H * 0.62) + 8, pb = new PixBuf(W, H + 4), A = K('#5a5468'), L = K('#857d96'), D = K('#38334a'), cx = W >> 1; const horn = (x, h, w) => { for (let i = 0; i < h; i++) { const u = i / h, q = w * (1 - u) ** 0.8 + sin(i * 0.5 + seed) * 0.6 + (i % 7 < 2 ? 0.8 : 0); for (let s = -q; s <= q; s++) pb.set(x + s, H - i, s < -q * 0.4 ? L : s > q * 0.45 ? D : A); } }; horn(cx - W * 0.24, H * (0.4 + R() * 0.2), W * 0.16); horn(cx + W * 0.25, H * (0.34 + R() * 0.26), W * 0.15); horn(cx, H - 2, W * 0.24); pb.outline(INK); return done(pb, cx, H); }
function makeLump(seed) { const R = rng(seed), W = 40 + floor(R() * 26), H = 24 + floor(R() * 12), pb = new PixBuf(W, H + 2), A = K('#545064'), L = K('#7c7690'), D = K('#353146'); const p = []; for (let i = 0; i <= 8; i++) { const a = PI + (i / 8) * PI; p.push([W / 2 + cos(a) * W * (0.42 + R() * 0.07), H + sin(a) * H * (0.72 + R() * 0.22)]); } pb.poly(p, A); pb.poly([p[1], p[2], p[3], p[4], [W * 0.42, H * 0.6], [W * 0.2, H]], L); pb.poly([[W * 0.55, H * 0.55], p[5], p[6], p[7], p[8], [W * 0.6, H]], D); fleck(pb, 0, 0, W, H, A, L, 16, seed); pb.outline(INK); return done(pb, W >> 1, H); }
// roots that have come down through the roof, feeling about
function makeRoots(seed, H) { const R = rng(seed), W = 74, pb = new PixBuf(W, H), B = K('#3b3340'), L = K('#61566a'); for (let k = 0; k < 5; k++) { let x = 10 + k * 13 + R() * 6, y = 0, a = PI / 2, w = 4.2 - R() * 1.6; const n = floor(H * (0.45 + R() * 0.5) / 5); for (let i = 0; i < n; i++) { a += (R() - 0.5) * 0.5; a = PI / 2 + (a - PI / 2) * 0.85; const nx = x + cos(a) * 5, ny = y + sin(a) * 5, ww = max(1, w * (1 - i / n)); pb.thick(x, y, nx, ny, ww, B); if (ww > 1.8) pb.line(x - 1, y, nx - 1, ny, L); if (R() < 0.24) pb.line(nx, ny, nx + (R() - 0.5) * 16, ny + 6 + R() * 8, B); x = nx; y = ny; } } pb.outline(INK); return done(pb, W >> 1, H, 'tree'); }
// something that grows without any sun
function makeShrooms(seed, tint) { const R = rng(seed), W = 34, H = 30, pb = new PixBuf(W, H), C = K(tint[0]), L = K(tint[1]), S = K('#b8b4c8'); for (let k = 0; k < 5; k++) { const x = 6 + k * 5.5 + R() * 2, h = 7 + R() * 14, r = 3 + R() * 2.6; pb.thick(x, H - 2, x + (R() - 0.5) * 3, H - h, 1.6, S); pb.ellipse(x, H - h, r, r * 0.6, C); pb.ellipse(x - 1, H - h - 1, r * 0.5, r * 0.25, L); } pb.outline(INK); return done(pb, W >> 1, H - 2, 'prop', { glow: tint[2] }); }
function makeCandles(seed, n) { const R = rng(seed), W = 12 + n * 7, H = 34, pb = new PixBuf(W, H), tops = []; pb.ellipse(W / 2, H - 4, W * 0.44, 3, WAXD); for (let k = 0; k < n; k++) { const x = 7 + k * 7, h = 8 + floor(R() * 13); pb.rect(x - 2, H - 4 - h, 5, h, WAX); pb.rect(x + 1, H - 4 - h, 2, h, WAXD); pb.rect(x - 2, H - 4 - h + floor(R() * 4), 1, 4, FLAMEL); tops.push([x, H - 5 - h]); } pb.outline(INK); return done(pb, W >> 1, H - 3, 'prop', { tops }); }
// a tall iron stand with a candle as thick as an arm
function makeStand() { const pb = new PixBuf(24, 60), c = 12; pb.rect(c - 1, 20, 3, 36, IRON); pb.rect(c - 1, 20, 1, 36, IRONL); pb.line(c, 54, c - 8, 58, IRON); pb.line(c, 54, c + 9, 58, IRON); pb.rect(c - 7, 18, 15, 3, IRON); pb.rect(c - 7, 18, 15, 1, IRONL); pb.rect(c - 3, 6, 7, 12, WAX); pb.rect(c + 1, 6, 3, 12, WAXD); pb.rect(c - 3, 11, 1, 6, FLAMEL); pb.rect(c - 5, 16, 2, 4, WAX); pb.outline(INK); return done(pb, c, 57, 'prop', { tops: [[c, 5]] }); }
function makeBones(seed) { const R = rng(seed), pb = new PixBuf(44, 20), B = K('#d8cfb6'), D = K('#948868'); for (let k = 0; k < 6; k++) { const x = 6 + R() * 30, y = 7 + R() * 9, a = R() * PI, l = 5 + R() * 6; pb.thick(x - cos(a) * l, y - sin(a) * l * 0.5, x + cos(a) * l, y + sin(a) * l * 0.5, 1.6, k % 2 ? B : D); pb.circle(x - cos(a) * l, y - sin(a) * l * 0.5, 1.8, B); pb.circle(x + cos(a) * l, y + sin(a) * l * 0.5, 1.8, B); } pb.outline(INK); return done(pb, 22, 17); }

/* ------------------------------------------------------------ what she keeps down here */
function makePot() { const pb = new PixBuf(108, 92), I = K('#3c3f4c'), L = K('#626878'), D = K('#25262f'); for (const [x, y] of [[20, 84], [88, 84]]) pb.thick(x < 50 ? 26 : 82, 70, x, y, 5, I); pb.ellipse(54, 54, 44, 32, I); pb.ellipse(40, 50, 14, 20, L); pb.ellipse(41, 52, 12, 20, I); pb.ellipse(54, 28, 40, 9, D); pb.ellipse(54, 27, 40, 8, L); pb.ellipse(54, 28, 36, 6, K('#6a4a2a')); for (const [x, y, c] of [[38, 27, '#d8783a'], [52, 30, '#e8dcb8'], [66, 27, '#8a9a4a'], [74, 29, '#d8783a']]) pb.circle(x, y, 2.4, K(c)); pb.thick(72, 26, 96, 2, 4, WOODL); pb.thick(73, 26, 97, 2, 1.4, K('#b08a60')); pb.outline(INK); return done(pb, 54, 86); }
function makeShelf() { const pb = new PixBuf(92, 74), J = ['#a8433a', '#c98a3a', '#6a8a4a', '#7a4a7a', '#d8c07a']; pb.rect(2, 2, 88, 70, WOODD); for (let r = 0; r < 3; r++) { const y = 4 + r * 22; pb.rect(5, y, 82, 19, K('#2a1d18')); pb.rect(2, y + 19, 88, 3, WOODL); for (let k = 0; k < 7; k++) { if (hash2(k, r + 3) < 0.16) continue; const x = 8 + k * 11, h = 10 + floor(hash2(k, r) * 6); pb.rect(x, y + 19 - h, 8, h, K(J[(k * 3 + r) % 5])); pb.rect(x + 1, y + 21 - h, 1, h - 4, K('#ffffff')); pb.rect(x, y + 17 - h, 8, 3, K('#d8d0c0')); } } pb.outline(INK); return done(pb, 46, 72, 'building'); }
// the washing: long, patched and still dripping
function makeLine() { const W = 236, H = 84, pb = new PixBuf(W, H), y = (x) => 10 + sin((x / W) * PI) * 9; for (const x of [4, W - 6]) { pb.rect(x, 2, 4, H - 6, WOOD); pb.rect(x, 2, 1, H - 6, WOODL); } for (let x = 6; x < W - 4; x++) pb.set(x, y(x), K('#c9bda0')); const cloth = (x, w, h, c, d, legs) => { const A = K(c), D = K(d); for (let i = 0; i < h; i++) for (let q = 0; q < w; q++) { if (legs && i > h * 0.42 && abs(q - w / 2) < 2.2) continue; const u = i / h; pb.set(x + q + sin(u * 4 + x) * 2 * u, y(x + q) + i, sin(q * 0.8 + u * 5) > 0.75 || q > w - 3 ? D : A); } pb.rect(x + 2, y(x) - 2, 2, 5, WOODL); pb.rect(x + w - 4, y(x + w) - 2, 2, 5, WOODL); }; cloth(18, 34, 54, '#b8ac98', '#8c8070', true); cloth(62, 13, 40, '#a8433a', '#7c2e28'); cloth(80, 13, 38, '#a8433a', '#7c2e28'); cloth(102, 42, 46, '#7c8ca4', '#5c6a80'); cloth(154, 14, 44, '#7a8a5a', '#58653f'); cloth(173, 14, 42, '#7a8a5a', '#58653f'); cloth(195, 28, 50, '#c8b48a', '#94835f', true); pb.outline(INK); return done(pb, W / 2, H - 4); }
// a frame of old timber the passage goes through
function makeFrame(W = 250) { const H = 150, pb = new PixBuf(W, H); for (const x of [6, W - 24]) { pb.rect(x, 20, 18, H - 22, WOOD); pb.rect(x, 20, 4, H - 22, WOODL); pb.rect(x + 14, 20, 4, H - 22, WOODD); for (let k = 0; k < 9; k++) pb.rect(x + 5 + (k % 3) * 3, 30 + k * 12, 1, 8, WOODD); } pb.rect(0, 6, W, 18, WOOD); pb.rect(0, 6, W, 4, WOODL); pb.rect(0, 20, W, 4, WOODD); for (let x = 14; x < W; x += 31) pb.rect(x, 12, 14, 1, WOODD); for (const x of [15, W - 15]) { pb.circle(x, 15, 3, IRON); pb.set(x - 1, 14, IRONL); } pb.outline(INK); return done(pb, W / 2, H - 3, 'tree'); }
// a door big enough for them, in the rock. shut, and standing open
export const GATE = { w: 132, h: 118 };
function makeGate(open) {
  const { w: W, h: H } = GATE, pb = new PixBuf(W, H), arch = (x) => { const q = (x - W / 2) / (W / 2 - 8); return 10 + 18 * q * q; };
  for (let x = 0; x < W; x++) for (let y = round(arch(x)) - 8; y < H; y++) if (y >= 0) pb.set(x, y, abs(x - W / 2) > W / 2 - 11 || y < arch(x) + 4 ? (hash2(x >> 3, y >> 3) > 0.5 ? K('#6b6478') : K('#57516a')) : open ? 0 : K('#07060a'));
  const board = (x0, x1) => { for (let x = x0; x < x1; x++) for (let y = round(arch(x)) + 4; y < H - 1; y++) { const n = hash2(x, y >> 4); pb.set(x, y, (x - x0) % 13 === 0 ? WOODD : n > 0.9 ? WOODD : n < 0.1 ? WOODL : WOOD); } };
  if (!open) { board(11, W - 11); for (const y of [44, 92]) { pb.rect(11, y, W - 22, 6, IROND); pb.rect(11, y, W - 22, 1, IRONL); for (let x = 18; x < W - 14; x += 14) pb.circle(x, y + 3, 1.6, IRONL); } for (let i = 0; i < 26; i++) { const a = i * 0.25; pb.circle(W / 2 + 28 + cos(a) * 7, 72 + sin(a) * 7, 1.6, i % 5 ? IRON : IRONL); } }
  else for (const s of [0, 1]) { const x0 = s ? W - 22 : 10; for (let x = 0; x < 12; x++) for (let y = round(arch(x0 + x)) + 2 + (s ? 11 - x : x); y < H - 1 + 0; y++) pb.set(x0 + x, y, x % 5 === 0 ? WOODD : WOOD); }
  pb.outline(INK); return done(pb, W / 2, H - 2, 'building');
}
// the last door. Everything else down here was built for giants
export const SMALL = { w: 70, h: 88 };
function makeSmallDoor() {
  const { w: W, h: H } = SMALL, pb = new PixBuf(W, H), D = K('#5f7f9a'), Dl = K('#7f9fb8'), Dd = K('#42607a'), P = K('#efe8d2');
  pb.rect(0, 0, W, H, WOODD); pb.rect(3, 3, W - 6, H - 3, WOOD); for (let y = 9; y < H - 1; y++) for (let x = 9; x < W - 9; x++) pb.set(x, y, (x - 9) % 13 === 0 ? Dd : hash2(x, y >> 3) > 0.93 ? Dl : D);
  // drawings, pinned up with thorns: three stick people (two small, one smaller), a house with smoke, a sled, a sun
  const page = (x, y, w, h, fn) => { pb.rect(x, y, w, h, P); pb.rect(x, y + h - 1, w, 1, K('#c9bf9f')); pb.rect(x + (w >> 1), y - 1, 1, 2, INK); fn(x, y); }, stick = (x, y, h, c) => { pb.circle(x, y, 1.4, K(c)); pb.line(x, y + 1, x, y + h, K(c)); pb.line(x - 2, y + 3, x + 2, y + 3, K(c)); pb.line(x, y + h, x - 2, y + h + 3, K(c)); pb.line(x, y + h, x + 2, y + h + 3, K(c)); };
  page(13, 15, 20, 17, (x, y) => { stick(x + 5, y + 4, 6, '#3a6ac0'); stick(x + 12, y + 7, 4, '#c4342e'); pb.rect(x + 16, y + 2, 2, 2, K('#f0b030')); });
  page(37, 19, 20, 16, (x, y) => { pb.rect(x + 5, y + 8, 8, 6, K('#a86a3a')); pb.poly([[x + 3, y + 8], [x + 9, y + 3], [x + 15, y + 8]], K('#c4342e')); pb.line(x + 12, y + 4, x + 14, y + 1, K('#8a8a96')); pb.rect(x + 8, y + 10, 2, 4, K('#f0b030')); });
  page(15, 37, 17, 14, (x, y) => { pb.line(x + 3, y + 10, x + 13, y + 10, K('#a86a3a')); pb.line(x + 13, y + 10, x + 14, y + 7, K('#a86a3a')); stick(x + 7, y + 3, 3, '#3f7a4a'); });
  // crayon straight on the wood, where the paper ran out
  for (let k = 0; k < 9; k++) { const a = k * 0.7; pb.line(47, 48, 47 + cos(a) * 6, 48 + sin(a) * 6, K('#f0c94e')); } pb.circle(47, 48, 2.5, K('#f0b030')); pb.line(36, 58, 58, 60, K('#c4342e')); pb.line(37, 61, 57, 63, K('#3f7a4a'));
  // the handle is low, and all round it the paint has gone brown from small hands
  for (let k = 0; k < 46; k++) { const x = 46 + floor(hash2(k, 1) * 14), y = 64 + floor(hash2(k, 2) * 15); pb.set(x, y, K(k % 3 ? '#6a5a4a' : '#57483a')); } for (const [x, y] of [[20, 70], [27, 76]]) { pb.circle(x, y, 2, K('#6a5a4a')); for (const q of [-2, 0, 2]) pb.rect(x + q, y - 4, 1, 3, K('#6a5a4a')); } pb.circle(54, 68, 2.4, K('#d8b45a')); pb.set(53, 67, FLAMEL);
  pb.rect(9, H - 3, W - 18, 2, K('#ffcf7a')); // (a light on inside)
  pb.outline(INK); return done(pb, W / 2, H - 2, 'building');
}
function makeMitten() { const pb = new PixBuf(14, 12), R = K('#b8433a'); pb.ellipse(7, 6, 4.5, 3.6, R); pb.circle(5, 2.6, 1.6, R); pb.rect(10, 4, 3, 5, K('#e8e0d0')); pb.outline(INK); return done(pb, 7, 10); }

let kept = null;
export function deepArt() {
  return kept || (kept = {
    hooks: makeHooks(), boots: [makeBoots(3, 1), makeBoots(2, 2)], rug: makeRug(), spikes: [0, 1, 2, 3, 4].map((k) => makeSpike(31 + k * 7, 34 + k * 13)), lumps: [0, 1, 2, 3].map((k) => makeLump(71 + k * 5)), roots: [0, 1, 2, 3].map((k) => makeRoots(13 + k * 9, 70 + k * 16)),
    shrooms: [makeShrooms(3, ['#3f9a90', '#9ff0dc', '90,230,210']), makeShrooms(8, ['#5a72c0', '#b8ccff', '120,160,255']), makeShrooms(14, ['#8a5ab0', '#dcb8ff', '190,130,255'])], candles: [makeCandles(2, 2), makeCandles(5, 3), makeCandles(9, 4)], stand: makeStand(), bones: [makeBones(4), makeBones(11)],
    pot: makePot(), shelf: makeShelf(), line: makeLine(), frame: makeFrame(), gate: [makeGate(false), makeGate(true)], small: makeSmallDoor(), mitten: makeMitten(),
  });
}
// a candle flame, alive (drawn over the wax at (x, y))
export function flame(g, x, y, t, s = 1) { const f = round(sin(t * 11 + x * 0.7) * 1.2), h = round(5 * s + sin(t * 17 + x)); g.fillStyle = '#ff8a3c'; g.fillRect(x - 1, y - h, 3, h); g.fillStyle = '#ffd36b'; g.fillRect(x + (f > 0 ? 1 : 0) - 1, y - h - 1, 2, h); g.fillStyle = '#fff6d8'; g.fillRect(x, y - round(h * 0.6), 1, round(h * 0.5)); }
