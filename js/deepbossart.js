// Pixel art for the three who live under the tree (Part Two): the ogress's boys who never cared for the outdoors.
import { PixBuf, col, hash2, makeCanvas } from './util.js';
import { mirror, whiteOf } from './chars.js';

const K = (h) => col(h), INK = K('#100b14'), { cos, sin, round, floor, abs } = Math;
const set = (frames) => ({ right: frames, left: frames.map(mirror), flashR: frames.map(whiteOf), flashL: frames.map(mirror).map(whiteOf) });
const fleck = (pb, x0, y0, w, h, base, c, n, seed) => { for (let k = 0; k < n; k++) { const x = x0 + floor(hash2(k, seed) * w), y = y0 + floor(hash2(k, seed + 1) * h); if (pb.get(x, y) === base) { pb.set(x, y, c); if (k % 3 === 0 && pb.get(x + 1, y) === base) pb.set(x + 1, y, c); } } };
const patch = (pb, x, y, w, h, c, th) => { pb.rect(x, y, w, h, K(c)); for (let k = 0; k < w; k += 3) { pb.rect(x + k, y - 1, 1, 2, K(th)); pb.rect(x + k, y + h - 1, 1, 2, K(th)); } };

/* ------------------------------------------------------------ Doorway-Sniffer
   A nose with a troll behind it. No eyes at all: smooth skin, and he has never missed them. */
function sniffer(f, mode) {
  const low = mode === 'run', W = low ? 118 : 100, H = low ? 62 : 92, pb = new PixBuf(W, H), S = K('#93806e'), Sd = K('#6a5a4c'), Sl = K('#b8a48e'), N = K('#d08a80'), Nd = K('#a05f58'), Nl = K('#f0b8aa'), C = K('#4a5a58'), Cd = K('#323f3f'), Cl = K('#677a76'), P = K('#5a4636'), HR = K('#c8bca8');
  // the nose, from its root to its tip
  const nose = (x, y, tx, ty, r, wide) => { r += 2; for (let i = 0; i <= 22; i++) { const u = i / 22, px = x + (tx - x) * u, py = y + (ty - y) * u - sin(u * 3.1) * 3, q = 7 + u * (r - 7); pb.circle(px, py, q, N); if (i % 5 === 4 && i < 16) for (let k = -q * 0.8; k < q * 0.7; k++) pb.set(px + abs(k) * 0.24, py + k, Nd); } pb.ellipse(tx, ty, r + 1, r - 1, N); pb.ellipse(tx - r * 0.62, ty + r * 0.44, r * 0.42, r * 0.4, N); pb.ellipse(tx + r * 0.72, ty + r * 0.36, r * 0.42, r * 0.4, N); pb.ellipse(tx - 1, ty - r * 0.46, r * 0.5, r * 0.22, Nl); fleck(pb, tx - r, ty - r, r * 2, r * 2, N, Nd, 7, 71); const w = wide ? 3 : 2, D = K('#4a1e22'); pb.ellipse(tx - r * 0.5, ty + r * 0.6, w, w * 0.62, D); pb.ellipse(tx + r * 0.52, ty + r * 0.56, w, w * 0.62, D); pb.circle(tx + r * 0.3, ty - r * 0.1, 1.4, Nd); for (const q of [-0.5, 0.52]) pb.line(tx + r * q, ty + r * 0.8, tx + r * q - 1, ty + r + 3, HR); };
  const ear = (x, y) => { pb.poly([[x, y], [x - 13, y - 7], [x - 4, y + 7]], S); pb.poly([[x - 1, y], [x - 9, y - 4], [x - 4, y + 4]], Sd); };
  if (low) { // on all fours, with his face along the floor
    const a = f ? 5 : -5; for (const [x, s] of [[18, a], [34, -a]]) { pb.thick(x, 38, x + s, 57, 6, P); pb.rect(x + s - 4, 56, 11, 4, Sd); } for (const [x, s] of [[66, -a], [76, a]]) { pb.thick(x, 34, x + s, 56, 5, x === 66 ? Cd : C); pb.ellipse(x + s + 2, 57, 6, 3, S); }
    pb.ellipse(40, 28, 32, 15, C); fleck(pb, 8, 12, 66, 32, C, Cl, 90, 5); fleck(pb, 8, 26, 66, 18, C, Cd, 70, 9); patch(pb, 28, 20, 13, 10, '#7a5a42', '#d8c8a8'); for (let k = 0; k < 6; k++) pb.thick(12 + k * 9, 15 - (k % 2) * 2, 9 + k * 9, 8, 1.4, HR);
    pb.circle(78, 28, 11, S); fleck(pb, 67, 17, 22, 22, S, Sd, 20, 3); ear(72, 20); pb.line(74, 26, 82, 24, Sd); pb.rect(76, 36, 14, 3, INK); for (const x of [79, 85]) pb.rect(x, 36, 2, 2, K('#efe2c4')); nose(84, 28, 104, 38 + f * 2, 10, true);
    pb.outline(INK); return pb.toCanvas();
  }
  const up = mode === 'inhale', out = mode === 'sneeze', b = up ? 5 : 0; for (const [x, s] of [[36, f * 3], [52, -f * 3]]) { pb.thick(x, 62, x + s, 84, 7, P); pb.rect(x + s - 4, 84, 13, 5, Sd); }
  pb.ellipse(43, 50, 20 + b, 23 + b * 0.4, C); fleck(pb, 18, 26, 54, 50, C, Cl, 130, 15); fleck(pb, 18, 50, 54, 26, C, Cd, 80, 19); patch(pb, 31, 52, 12, 11, '#7a5a42', '#d8c8a8'); patch(pb, 47, 63, 9, 8, '#5c6b7a', '#d8c8a8'); pb.rect(24, 59, 40, 3, K('#8a6a46')); pb.poly([[26, 32], [43, 24], [62, 32], [56, 40], [30, 40]], Cd);
  // long arms, that reach the ground: one feeling its way in front
  pb.thick(27, 38, up ? 10 : 17, up ? 52 : 72 + f * 2, 6, Cd); pb.circle(up ? 9 : 17, up ? 55 : 75 + f * 2, 4.5, S); pb.thick(58, 38, out ? 66 : up ? 78 : 73, out ? 66 : up ? 50 : 66 - f * 3, 6, C); const hx = out ? 66 : up ? 80 : 75, hy = out ? 69 : up ? 48 : 69 - f * 3; pb.circle(hx, hy, 4.5, S); for (const q of [-3, 0, 3]) pb.thick(hx + q, hy + 3, hx + q + 1, hy + 9, 1.4, S);
  const x = up ? 41 : out ? 54 : 48, y = up ? 21 : out ? 33 : 24; pb.circle(x, y, 12, S); fleck(pb, x - 12, y - 12, 24, 24, S, Sd, 26, 23); ear(x - 7, y - 5); for (let k = 0; k < 7; k++) pb.line(x - 9 + k * 2.4, y - 10, x - 13 + k * 2.6, y - 17 - (k % 3), HR); pb.line(x - 1, y - 3, x + 7, y - 5, Sd);
  if (out) { pb.ellipse(x + 4, y + 10, 8, 6, INK); for (const q of [0, 5]) pb.rect(x + q, y + 5, 3, 3, K('#efe2c4')); nose(x + 6, y, x + 26, y - 4, 11, true); } else if (up) { pb.rect(x + 1, y + 9, 9, 2, INK); nose(x + 5, y - 2, x + 27, y - 7, 13, true); } else { pb.rect(x, y + 8, 13, 3, INK); for (const q of [2, 8]) pb.rect(x + q, y + 8, 2, 2, K('#efe2c4')); nose(x + 6, y, x + 27, y + 9 + f, 10, false); }
  pb.outline(INK); return pb.toCanvas();
}

/* ------------------------------------------------------------ Door-Slammer
   Broad, delighted, and up all night. He has brought his favourite door with him. */
function doorArt(w, h, seed = 0) { const pb = new PixBuf(w, h), A = K('#6b4a34'), L = K('#8c6546'), D = K('#46301f'), I = K('#5a6272'), IL = K('#a4aebe'); pb.rect(0, 2, w, h - 2, A); pb.rect(2, 0, w - 4, 3, A); for (let x = 0; x < w; x += 8) pb.rect(x, 1, 1, h, D); fleck(pb, 0, 0, w, h, A, L, w * h >> 4, 31 + seed); fleck(pb, 0, 0, w, h, A, D, w * h >> 5, 37 + seed); for (const y of [round(h * 0.2), round(h * 0.74)]) { pb.rect(0, y, w, 4, I); pb.rect(0, y, w, 1, IL); for (let x = 3; x < w; x += 9) pb.set(x, y + 2, IL); } pb.circle(w - 8, h * 0.52, 2.6, K('#d8b45a')); pb.set(w - 9, h * 0.52 - 1, K('#fff0c0')); return pb; }
function slammer(f, mode) {
  const W = 112, H = 98, pb = new PixBuf(W, H), S = K('#9a7f86'), Sd = K('#6e5760'), Sl = K('#c2a6aa'), C = K('#7a3f44'), Cd = K('#54282e'), Cl = K('#9c5a5c'), P = K('#3e4252'), Y = K('#ffe9a0'), T = K('#f2e8cc');
  const wide = mode === 'open', shove = mode === 'slam', D = doorArt(26, 62);
  for (const [x, s] of [[42, f * 3], [60, -f * 3]]) { pb.thick(x, 70, x + s, 90, 9, P); pb.rect(x + s - 6, 89, 16, 6, K('#2c2620')); }
  const blitDoor = (x, y) => { for (let j = 0; j < D.h; j++) for (let i = 0; i < D.w; i++) { const v = D.get(i, j); if (v) pb.set(x + i, y + j, v); } };
  if (wide) blitDoor(1, 24); // (held out behind him)
  pb.thick(34, 44, wide ? 17 : 22, wide ? 50 : 66 + f * 2, 9, Cd); pb.circle(wide ? 18 : 22, wide ? 52 : 70 + f * 2, 6, S);
  pb.ellipse(52, 56, 25, 24, C); fleck(pb, 24, 30, 58, 52, C, Cl, 120, 41); fleck(pb, 24, 56, 58, 26, C, Cd, 80, 43); pb.rect(29, 68, 47, 4, K('#3a2a20')); pb.rect(48, 66, 8, 8, K('#c9a54a')); for (const [x, c] of [[34, '#d8b45a'], [38, '#aeb8c8'], [66, '#d8b45a'], [70, '#aeb8c8']]) { pb.circle(x, 74, 1.8, K(c)); pb.rect(x, 75, 1, 7, K(c)); pb.set(x + 1, 80, K(c)); } patch(pb, 60, 48, 11, 9, '#5c6b7a', '#d8c8a8');
  // a head like a loaf, and the widest grin in the family
  pb.ellipse(53, 26, 18, 16, S); fleck(pb, 35, 10, 36, 32, S, Sd, 40, 47); pb.ellipse(35, 27, 4, 6, S); pb.ellipse(71, 27, 4, 6, S); pb.ellipse(53, 13, 17, 6, K('#4a3a36')); for (let k = 0; k < 15; k++) { const q = 37 + k * 2.3; pb.thick(q, 14, q - 3 + ((k * 7) % 7), 4 + ((k * 5) % 6), 2, K(k % 3 ? '#4a3a36' : '#665048')); } pb.ellipse(58, 27, 5, 4, Sl);
  pb.rect(43, 20, 6, 5, INK); pb.rect(60, 20, 6, 5, INK); pb.rect(45, 21, 3, 3, Y); pb.rect(62, 21, 3, 3, Y); pb.line(41, 15, 50, 18, K('#4a3a36')); pb.line(68, 15, 59, 18, K('#4a3a36'));
  const mh = shove || wide ? 9 : 6; pb.ellipse(55, 34, 13, mh * 0.8, INK); for (let x = 44; x < 67; x += 4) { pb.rect(x, 32 - (abs(x - 55) > 8 ? 0 : 1), 3, 3, T); if (mh > 6) pb.rect(x, 37, 3, 2, T); }
  if (shove) { blitDoor(84, 22); pb.thick(72, 44, 86, 40, 9, C); pb.thick(70, 54, 86, 62, 8, Cd); pb.circle(86, 40, 5, S); pb.circle(86, 62, 5, S); }
  else if (wide) { pb.thick(72, 46, 92, 30, 9, C); pb.circle(95, 27, 6.5, S); for (const q of [-4, 0, 4]) pb.thick(95 + q, 22, 96 + q * 1.4, 15, 2, S); }
  else { blitDoor(76, 32); pb.thick(72, 46, 82, 62 - f * 2, 9, C); pb.circle(83, 64 - f * 2, 6, S); }
  pb.outline(INK); return pb.toCanvas();
}

/* ------------------------------------------------------------ Candle-Stealer
   The thinnest. Every pocket full of other people's candles, and wax up to the elbows. */
function candle(f, mode) {
  const W = 88, H = 116, pb = new PixBuf(W, H), S = K('#b8b6a2'), Sd = K('#85846e'), Sl = K('#d8d6c2'), C = K('#38406a'), Cd = K('#242a48'), Cl = K('#535d90'), X = K('#ece0b8'), Xd = K('#b9a878'), F = K('#ffd36b'), Fo = K('#ff8a3c'), Fl = K('#fffbe0');
  const fire = (x, y, s = 1) => { pb.rect(x - 1, y - 4 * s, 3, 5 * s, Fo); pb.rect(x - 1 + (f ? 1 : 0), y - 6 * s, 2, 5 * s, F); pb.rect(x, y - 3 * s, 1, 3 * s, Fl); };
  const blow = mode === 'blow', hold = mode === 'hold', reach = mode === 'reach', bend = blow ? 6 : 0;
  for (const [x, s] of [[36, f * 4], [46, -f * 4]]) { pb.thick(x, 78, x + s, 108, 4, Cd); pb.rect(x + s - 3, 107, 12, 4, K('#2a2028')); }
  // a coat to the knees, bulging with candles
  pb.poly([[32, 42], [50, 42], [58, 88], [52, 94], [30, 94], [24, 88]], C); fleck(pb, 22, 40, 38, 56, C, Cl, 90, 53); fleck(pb, 22, 66, 38, 30, C, Cd, 60, 57); pb.rect(40, 44, 1, 48, Cd); for (let y = 50; y < 90; y += 10) pb.circle(43, y, 1.4, K('#c9a54a'));
  for (const [x, y, n] of [[27, 72, 3], [47, 74, 3], [45, 56, 2]]) { pb.rect(x - 1, y, n * 4 + 1, 11, Cd); for (let k = 0; k < n; k++) { pb.rect(x + k * 4, y - 6 - ((k * 3 + x) % 4), 3, 8 + ((k * 3 + x) % 4), k % 2 ? Xd : X); pb.set(x + k * 4 + 1, y - 8 - ((k * 3 + x) % 4), INK); } }
  pb.thick(34, 46, 20, 62 + f * 2, 4, Cd); pb.thick(20, 62 + f * 2, 22, 78, 3.6, S); for (const q of [-3, 0, 3]) pb.thick(22 + q, 79, 21 + q, 88, 1.5, X);
  const x = 43 + bend, y = 26 + bend; // the head: long, and all chin
  pb.ellipse(x, y, 9.5, 12, S); pb.poly([[x - 4, y + 8], [x + 9, y + 6], [x + 13, y + 17], [x + 4, y + 15]], S); fleck(pb, x - 10, y - 12, 22, 28, S, Sd, 26, 61); pb.poly([[x - 7, y - 3], [x - 18, y - 9], [x - 8, y + 5]], S); pb.poly([[x - 8, y - 2], [x - 14, y - 5], [x - 8, y + 2]], Sd); pb.poly([[x + 7, y - 1], [x + 19, y + 3], [x + 7, y + 5]], S); pb.set(x + 16, y + 3, Sd);
  pb.rect(x - 1, y - 5, 6, 5, INK); pb.rect(x + 7, y - 5, 4, 5, INK); pb.rect(x + 1, y - 4, 3, 3, F); pb.rect(x + 8, y - 4, 2, 3, F); pb.set(x + 2, y - 3, Fl); pb.set(x + 9, y - 3, Fl);
  if (blow) { pb.circle(x + 9, y + 9, 5, Sl); pb.circle(x + 15, y + 10, 2.4, INK); } else pb.line(x + 3, y + 10, x + 11, y + 9, INK);
  // a hat with a brim full of drips, and one candle that is really his
  pb.ellipse(x, y - 10, 15, 3, Cd); pb.poly([[x - 9, y - 11], [x - 6, y - 21], [x + 7, y - 21], [x + 9, y - 11]], C); pb.rect(x - 9, y - 13, 18, 3, K('#8a3a3a')); for (const q of [-12, -5, 3, 10]) pb.rect(x + q, y - 9, 2, 3 + ((q + 13) % 3), X); pb.rect(x - 2, y - 27 + bend * 0, 5, 7, X); if (y - 29 > 5) fire(x, y - 28); else fire(x, y - 25);
  if (hold) { pb.thick(50, 46, 64, 36, 4, C); pb.thick(64, 36, 74, 26, 3.6, S); pb.rect(72, 20, 12, 7, K('#c4342e')); pb.rect(82, 18, 5, 11, K('#d8dce4')); pb.rect(86, 19, 1, 9, Fl); } // (that is not his)
  else if (reach) { pb.thick(50, 46, 68, 52, 4, C); pb.thick(68, 52, 80, 48, 3.6, S); for (const q of [-4, -1, 2]) pb.thick(80, 48 + q, 86, 46 + q * 1.8, 1.5, X); }
  else { pb.thick(50, 46, 61, 60 - f * 2, 4, C); pb.thick(61, 60 - f * 2, 66, 48 - f * 2, 3.6, S); pb.rect(64, 34 - f * 2, 5, 13, X); pb.rect(67, 34 - f * 2, 2, 13, Xd); fire(66, 33 - f * 2, 1); }
  pb.outline(INK); return pb.toCanvas();
}
// a door by itself, seen from the front: [w, h]
export function plainDoor(w, h, seed) { const pb = doorArt(w, h, seed); pb.outline(INK); return pb.toCanvas(); }

export function buildDeepBossArt() {
  const both = (im) => set([im]);
  return {
    sniffer: { ...set([sniffer(0), sniffer(1)]), run: set([sniffer(0, 'run'), sniffer(1, 'run')]), inhale: both(sniffer(0, 'inhale')), sneeze: both(sniffer(0, 'sneeze')) },
    slammer: { ...set([slammer(0), slammer(1)]), slam: both(slammer(0, 'slam')), open: both(slammer(0, 'open')) },
    candle: { ...set([candle(0), candle(1)]), blow: both(candle(0, 'blow')), hold: set([candle(0, 'hold'), candle(1, 'hold')]), reach: both(candle(0, 'reach')) },
    doors: [plainDoor(58, 74, 1), plainDoor(58, 74, 5)], doorThin: plainDoor(16, 74, 3),
  };
}
