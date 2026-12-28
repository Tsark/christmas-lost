// Pixel art for the ogress's sons in the valley (Part Two): three grown trolls who still come home for supper.
import { PixBuf, col, hash2, makeCanvas } from './util.js';
import { mirror, whiteOf } from './chars.js';

const K = (h) => col(h), INK = K('#120c14'), EYE = K('#b6f06a'), EYEL = K('#f4ffd8');
const set = (frames) => ({ right: frames, left: frames.map(mirror), flashR: frames.map(whiteOf), flashL: frames.map(mirror).map(whiteOf) });
const fleck = (pb, x0, y0, w, h, base, c, n, seed) => { for (let k = 0; k < n; k++) { const x = x0 + Math.floor(hash2(k, seed) * w), y = y0 + Math.floor(hash2(k, seed + 1) * h); if (pb.get(x, y) === base) { pb.set(x, y, c); if (k % 3 === 0 && pb.get(x + 1, y) === base) pb.set(x + 1, y, c); } } };
// lying on its back (heads to the left)
export function lying(cv) { const { c, g } = makeCanvas(cv.height, cv.width); g.translate(0, cv.width); g.rotate(-Math.PI / 2); g.drawImage(cv, 0, 0); return c; }

/* ------------------------------------------------------------ Sheep-Cote Clod
   Tall as a gatepost, two stiff legs that have never bent at the knee, a coat made of other people's sheep. */
function clod(f, mode) {
  const W = 78, H = 108, pb = new PixBuf(W, H), S = K('#8d9a7a'), Sd = K('#64704f'), Sl = K('#aebb98'), C = K('#d9d3c0'), Cd = K('#a39b82'), Cs = K('#7c745e'), P = K('#7a5234'), Pl = K('#a0714a'), Pd = K('#523420'), R = K('#9a3a34'), Rd = K('#6e2622');
  const leg = (hx, fx, fy) => { pb.thick(hx, 62, fx, fy, 5, P); pb.line(hx - 1, 62, fx - 1, fy, Pl); pb.line(hx + 1, 62, fx + 1, fy, Pd); pb.rect(fx - 4, fy - 1, 9, 3, Pd); for (const u of [0.3, 0.62]) { const x = hx + (fx - hx) * u, y = 62 + (fy - 62) * u; pb.rect(Math.round(x - 3), Math.round(y), 7, 2, K('#9aa4b4')); } };
  if (mode === 'lift') { leg(33, 30, 104); leg(44, 66, 78); } else if (mode === 'sweep') { leg(33, 33, 104); leg(44, 74, 68); } else { leg(33, 30 - f * 4, 104 - f * 2); leg(45, 48 + f * 4, 104 - (1 - f) * 2); }
  // far arm and the crook
  const cy = mode === 'lift' || mode === 'sweep' ? 14 : 24; pb.thick(24, 40, 13, cy + 22, 6, Cs); pb.circle(12, cy + 23, 4, S);
  pb.thick(11, cy - 8, 11, 96, 2, Pl); for (let i = 0; i < 16; i++) { const a = Math.PI + i * 0.24; pb.circle(17 + Math.cos(a) * 6, cy - 8 + Math.sin(a) * 7, 1, Pl); }
  // the coat: three or four fleeces, not all the same colour
  pb.ellipse(39, 50, 18, 17, C); pb.ellipse(39, 40, 16, 11, C); for (let k = 0; k < 12; k++) pb.circle(21 + k * 3.3, 65 + (k % 2) * 2, 3.2, k % 4 === 1 ? Cs : C); fleck(pb, 18, 28, 42, 42, C, Cd, 170, 5);
  pb.ellipse(48, 55, 7, 6, Cd); fleck(pb, 40, 48, 16, 14, Cd, Cs, 26, 9); pb.rect(23, 55, 33, 3, Pd); pb.rect(36, 54, 6, 5, K('#c9a54a')); pb.rect(38, 56, 2, 1, INK);
  // near arm
  const ay = mode === 'lift' ? 34 : 60 - f * 3; pb.thick(53, 40, 63, ay - 4, 7, C); pb.thick(53, 40, 63, ay - 4, 3, Cd); pb.circle(64, ay, 4.5, S); for (const q of [-3, 0, 3]) pb.rect(63 + q, ay + 3, 2, 4, Sd);
  // the head: mostly nose
  pb.ellipse(40, 23, 11, 11, S); pb.ellipse(27, 24, 4, 5, S); pb.ellipse(27, 24, 2, 3, Sd); fleck(pb, 29, 12, 24, 24, S, Sd, 26, 13); pb.ellipse(50, 26, 7, 5, Sl); pb.ellipse(51, 28, 5.5, 3, S); pb.circle(47, 24, 1, Sd);
  pb.rect(38, 19, 4, 3, INK); pb.rect(46, 19, 4, 3, INK); pb.rect(39, 19, 2, 2, EYE); pb.rect(47, 19, 2, 2, EYE); pb.line(36, 16, 42, 18, Sd); pb.line(51, 16, 46, 18, Sd);
  pb.rect(38, 31, 13, mode === 'lift' ? 4 : 2, INK); for (const x of [40, 46]) pb.rect(x, 30, 2, 3, K('#e8dcb0'));
  for (let k = 0; k < 9; k++) pb.rect(31 + k * 2, 33 + (k % 3), 2, 5 + ((k * 5) % 4), k % 2 ? Cd : C); // a beard with straw in it
  pb.line(36, 38, 33, 43, K('#e4c274')); pb.line(43, 39, 46, 44, K('#e4c274'));
  // a red wool cap, pulled down
  pb.poly([[28, 15], [31, 5], [42, 2], [52, 8], [53, 15]], R); pb.rect(27, 14, 27, 4, Rd); for (let x = 28; x < 54; x += 3) pb.rect(x, 14, 1, 4, R); pb.circle(27, 6 + f, 3.4, C); pb.thick(36, 4, 28, 6 + f, 3, R);
  pb.outline(INK); return pb.toCanvas();
}
/* ------------------------------------------------------------ Gully Gawk
   Long, grey and folded up small. A milk pail for a hat, and the froth still on his lip. */
function gawk(f, mode) {
  const wide = mode === 'lunge', W = wide ? 96 : 76, H = wide ? 54 : 78, pb = new PixBuf(W, H), S = K('#9fb0ba'), Sd = K('#6d808e'), Sl = K('#c6d4da'), T = K('#4a5a72'), Td = K('#303c52'), F = K('#f7f5ec'), Fd = K('#cfd3d6'), I = K('#8c96a8'), Il = K('#c3ccd8'), Id = K('#5c6678');
  const head = (x, y, tilt = 0) => {
    pb.ellipse(x, y, 9, 9, S); pb.poly([[x - 8, y - 2], [x - 18, y - 6 + tilt], [x - 7, y + 4]], S); pb.poly([[x - 9, y], [x - 15, y - 4 + tilt], [x - 8, y + 2]], Sd); fleck(pb, x - 9, y - 9, 18, 18, S, Sd, 16, 3);
    pb.poly([[x + 4, y - 2], [x + 16, y + 4], [x + 5, y + 5]], Sl); pb.set(x + 14, y + 4, Sd);
    pb.rect(x - 2, y - 4, 5, 4, INK); pb.rect(x + 6, y - 4, 4, 4, INK); pb.rect(x - 1, y - 4, 3, 3, EYE); pb.rect(x + 7, y - 4, 2, 3, EYE); pb.set(x, y - 4, EYEL); pb.set(x + 7, y - 4, EYEL);
    // the froth
    for (const [dx, dy, r] of [[-3, 7, 3], [1, 6, 3.4], [6, 6.5, 3.2], [10, 8, 2.4], [-1, 10, 2], [4, 10, 2.4]]) pb.circle(x + dx, y + dy, r, F); fleck(pb, x - 6, y + 3, 20, 10, F, Fd, 12, 7); if (mode === 'lunge' || mode === 'laugh') { pb.rect(x, y + 8, 7, 4, INK); pb.rect(x + 1, y + 8, 2, 2, Il); pb.rect(x + 5, y + 8, 1, 2, Il); }
    // the pail
    pb.poly([[x - 10, y - 5], [x + 9, y - 7], [x + 6, y - 19], [x - 9, y - 17]], I); pb.poly([[x - 10, y - 5], [x - 5, y - 6], [x - 5, y - 18], [x - 9, y - 17]], Il); pb.line(x - 9, y - 9, x + 8, y - 11, Id); pb.line(x - 9, y - 14, x + 7, y - 16, Id); pb.line(x + 8, y - 8, x + 14, y - 2 + tilt, Id);
  };
  const hand = (x, y) => { pb.ellipse(x, y, 5, 3.6, S); for (const q of [-4, -1, 2, 5]) pb.rect(Math.round(x + q), Math.round(y + 1), 2, 5, q % 2 ? Sd : S); };
  if (wide) {
    pb.thick(8, 30, 30, 34, 5, Td); pb.thick(4, 42, 28, 36, 5, Td); pb.rect(0, 40, 7, 4, K('#2a2018')); pb.rect(3, 28, 7, 4, K('#2a2018'));
    pb.ellipse(40, 33, 17, 9, T); fleck(pb, 24, 24, 32, 18, T, Td, 40, 11); pb.thick(50, 30, 82, 26, 5, S); pb.thick(48, 38, 80, 42, 5, S); hand(86, 27); hand(84, 43); head(60, 26, 3);
  } else if (mode === 'peek') { // only what shows over the edge of the ice
    pb.thick(18, 66, 16, 74, 5, S); pb.thick(58, 66, 60, 74, 5, S); hand(15, 72); hand(61, 72); pb.ellipse(38, 74, 14, 7, T); head(38, 58);
    for (let y = 75; y < H; y++) for (let x = 0; x < W; x++) pb.set(x, y, 0);
  } else {
    pb.thick(30, 56, 25 - f * 3, 74 - f * 2, 5, Td); pb.thick(42, 56, 47 + f * 3, 74 - (1 - f) * 2, 5, Td); pb.rect(20 - f * 3, 73 - f * 2, 9, 4, K('#2a2018')); pb.rect(44 + f * 3, 73 - (1 - f) * 2, 9, 4, K('#2a2018'));
    pb.thick(26, 38, 12, 52 + f * 2, 5, Sd); pb.thick(12, 52 + f * 2, 10, 66 + f * 2, 4, Sd); hand(10, 68 + f * 2);
    pb.ellipse(35, 46, 13, 14, T); pb.poly([[24, 34], [47, 34], [50, 58], [22, 58]], T); fleck(pb, 20, 30, 32, 32, T, Td, 60, 11); for (let x = 22; x < 50; x += 4) pb.poly([[x, 56], [x + 4, 56], [x + 2, 62 + (x % 3)]], T); pb.rect(23, 50, 26, 2, K('#8a6a4a'));
    pb.thick(47, 38, 62, 48 - f * 2, 5, S); pb.thick(62, 48 - f * 2, 63, 62 - f * 2, 4, S); hand(63, 65 - f * 2); head(42, 24);
  }
  pb.outline(INK); return pb.toCanvas();
}
/* ------------------------------------------------------------ Meat-Hook
   He used to fish for the Christmas joint down people's chimneys. The chimney is still on him, mostly. */
function hooker(f, mode) {
  const W = 92, H = 96, pb = new PixBuf(W, H), S = K('#b0745c'), Sd = K('#7e4a3c'), Sl = K('#d29a7e'), C = K('#3a333c'), Cl = K('#564c58'), Cd = K('#241e28'), A = K('#d8cdb4'), Ad = K('#a89a7c'), B = K('#8e2f28'), M = K('#b4becc'), Ml = K('#ffffff'), Md = K('#69748a');
  pb.ellipse(34, 86 - f * 2, 9, 7, C); pb.ellipse(54, 86 - (1 - f) * 2, 9, 7, C); pb.rect(26, 88 - f * 2, 17, 5, Cd); pb.rect(47, 88 - (1 - f) * 2, 17, 5, Cd);
  // far arm: the cleaver
  const up = mode === 'chop', hx = up ? 14 : 13, hy = up ? 20 : 66 + f * 2; pb.thick(26, 44, hx, hy, 9, C); pb.circle(hx, hy, 5, S); if (up) { pb.rect(hx - 1, 6, 3, 14, K('#6a4028')); pb.rect(hx - 9, -2, 17, 13, M); pb.rect(hx - 9, 9, 17, 2, Ml); pb.circle(hx + 4, 2, 1.4, INK); } else { pb.rect(hx - 1, hy + 2, 3, 6, K('#6a4028')); pb.rect(hx - 7, hy + 7, 13, 13, M); pb.rect(hx - 7, hy + 7, 2, 13, Ml); pb.circle(hx + 3, hy + 10, 1.4, INK); }
  // the body, and an apron that has never been washed
  pb.ellipse(44, 60, 25, 24, C); fleck(pb, 18, 36, 52, 48, C, Cl, 70, 5); pb.poly([[31, 40], [57, 40], [63, 62], [60, 82], [28, 82], [25, 62]], A); fleck(pb, 25, 40, 38, 42, A, Ad, 60, 9); for (const [x, y, r] of [[36, 58, 3], [50, 66, 4], [41, 74, 2.4], [55, 54, 2]]) pb.circle(x, y, r, B); pb.rect(22, 60, 44, 2, Ad);
  for (let k = 0; k < 9; k++) pb.ellipse(26 + k * 4.4, 42 + Math.sin((k / 8) * Math.PI) * 9, 2.8, 2, k % 2 ? K('#a84a3a') : K('#c46a50')); // sausages, worn as a chain of office
  // near arm: the hook, its chain round the wrist
  const out = mode === 'throw' || mode === 'pull', ax = out ? (mode === 'pull' ? 78 : 86) : 74, ay = out ? 46 : 62 - f * 2; pb.thick(62, 46, ax, ay, 9, C); pb.thick(62, 44, ax, ay - 2, 3, Cl); pb.circle(ax, ay, 5.5, S); for (let k = 0; k < 4; k++) pb.rect(ax - 6 + k * 2, ay - 6 + (k % 2) * 2, 2, 9, k % 2 ? Md : M);
  if (!out) { pb.thick(ax + 1, ay + 4, ax + 1, ay + 12, 2.4, M); for (let i = 0; i < 18; i++) { const a = -0.3 + i * 0.22; pb.circle(ax - 5 + Math.cos(a) * 7, ay + 14 + Math.sin(a) * 7, 1.3, i > 14 ? Ml : M); } }
  // the head: no neck to speak of
  pb.ellipse(46, 26, 13, 12, S); fleck(pb, 33, 14, 26, 24, S, Sd, 30, 13); pb.ellipse(57, 29, 5.5, 4.5, Sl); pb.ellipse(33, 27, 3.4, 4.4, Sd); pb.ellipse(46, 36, 12, 4, S); pb.ellipse(46, 38, 10, 2.4, Sd);
  pb.rect(43, 22, 5, 3, INK); pb.rect(53, 22, 4, 3, INK); pb.rect(44, 22, 3, 2, EYE); pb.rect(54, 22, 2, 2, EYE); pb.thick(40, 19, 48, 21, 2, Cd); pb.thick(59, 19, 53, 21, 2, Cd);
  pb.rect(43, 33, 16, out || up ? 5 : 2, INK); for (const x of [45, 50, 55]) pb.poly([[x, 35], [x + 3, 35], [x + 1.5, 30]], K('#f0e6c4')); for (let k = 0; k < 7; k++) pb.rect(36 + k * 2, 36 + ((k * 3) % 3), 2, 4 + (k % 3), Cd);
  // the chimney pot, for a hat
  pb.poly([[31, 17], [59, 17], [56, 3], [35, 3]], K('#8a4a3a')); pb.rect(29, 15, 32, 4, K('#a45c48')); pb.rect(33, 1, 25, 4, K('#a45c48')); for (const [x, y] of [[36, 7], [46, 7], [41, 11], [51, 11]]) pb.rect(x, y, 8, 3, K('#74392c')); pb.ellipse(40, 1.5, 6, 1.6, K('#eef3f8'));
  pb.outline(INK); return pb.toCanvas();
}
// his hook, off the wrist: point to the right
function hookHead() { const pb = new PixBuf(24, 22), M = K('#b4becc'), L = K('#ffffff'); pb.thick(1, 9, 9, 9, 3, M); for (let i = 0; i < 24; i++) { const a = -2.2 + i * 0.19; pb.circle(12 + Math.cos(a) * 7, 12 + Math.sin(a) * 7, 1.8, i > 18 ? L : M); } pb.outline(INK); return pb.toCanvas(); }
// one sheep, or the ghost of one
function ghostSheep(f) { const pb = new PixBuf(30, 22), W = K('#e8f0fa'), Wd = K('#aebfd8'), F = K('#3a3f58'); for (const [x, l] of [[6, f], [10, 1 - f], [18, f], [22, 1 - f]]) pb.rect(x, 15, 2, 6 - l * 2, F); pb.ellipse(14, 11, 11, 7, W); for (let k = 0; k < 7; k++) pb.circle(5 + k * 3, 6 + Math.abs(k - 3) * 0.8, 3, W); fleck(pb, 3, 3, 23, 16, W, Wd, 34, 5); pb.ellipse(25, 9, 4, 4, F); pb.set(26, 8, EYE); pb.set(27, 8, EYE); pb.outline(K('#4a5a80')); return pb.toCanvas(); }

export function buildYuleArt() {
  const both = (im) => { const s = set([im]); return s; };
  const c0 = clod(0), g0 = gawk(0), h0 = hooker(0);
  return {
    clod: { ...set([c0, clod(1)]), lift: both(clod(0, 'lift')), sweep: both(clod(0, 'sweep')), down: both(lying(c0)) },
    gawk: { ...set([g0, gawk(1)]), lunge: both(gawk(0, 'lunge')), peek: both(gawk(0, 'peek')), laugh: both(gawk(0, 'laugh')) },
    meathook: { ...set([h0, hooker(1)]), throw: both(hooker(0, 'throw')), pull: both(hooker(0, 'pull')), chop: both(hooker(0, 'chop')) },
    hook: hookHead(), sheep: { right: [ghostSheep(0), ghostSheep(1)], left: [ghostSheep(0), ghostSheep(1)].map(mirror) },
  };
}
