// Pixel art for the six guardians (each one is Krampus' idea of what a child wants)
// and their minions. Everything is drawn in code.
import { buildGrylaArt } from './grylaart.js';
import { buildDeepBossArt } from './deepbossart.js';
import { PixBuf, col, makeCanvas, hash2 } from './util.js';
import { mirror, whiteOf } from './chars.js';
import { buildYuleArt } from './yuleart.js';

const K = (h, a) => col(h, a);
const INK = K('#120c14');
const set = (frames) => ({ right: frames, left: frames.map(mirror), flashR: frames.map(whiteOf), flashL: frames.map(mirror).map(whiteOf) });

function angryEyes(pb, x0, x1, y, eye, pupil) {
  for (const x of [x0, x1]) { pb.rect(x, y, 5, 4, eye); pb.rect(x + 2, y + 1, 2, 2, pupil); }
  pb.line(x0 - 1, y - 2, x0 + 5, y, INK); pb.line(x1 + 5, y - 2, x1 - 1, y, INK);
  pb.line(x0 - 1, y - 3, x0 + 5, y - 1, INK); pb.line(x1 + 5, y - 3, x1 - 1, y - 1, INK);
}

/* --------------------------------------------------------------- Smart Phone */
function phone(f, glare) {
  const W = 40, H = 64, pb = new PixBuf(W, H);
  pb.rect(3, 2, 34, 58, K('#1b1b22'));
  pb.rect(3, 2, 2, 58, K('#33333d'));
  const scr = glare ? K('#e8f6ff') : f ? K('#3f86e0') : K('#3576cc');
  pb.rect(6, 7, 28, 46, scr);
  for (let y = 7; y < 53; y += 3) for (let x = 6; x < 34; x++) if (!glare && (x + y) % 7 === 0) pb.set(x, y, K('#5aa0f0'));
  pb.rect(16, 4, 8, 2, K('#000000'));
  pb.rect(15, 55, 10, 2, K('#55555f'));
  angryEyes(pb, 10, 25, 18, K('#ffffff'), glare ? K('#ff3030') : K('#0b1630'));
  for (let x = 11; x < 30; x++) pb.set(x, 34 + (x % 4 < 2 ? 0 : 2), INK);
  for (let x = 12; x < 29; x += 3) pb.rect(x, 35, 2, 2, K('#ffffff'));
  pb.circle(33, 7, 4.5, K('#e8433b')); pb.rect(32, 5, 2, 4, K('#ffffff'));
  // little legs and arms
  pb.thick(10, 60, 8, 63, 2, K('#1b1b22')); pb.thick(30, 60, 32, 63, 2, K('#1b1b22'));
  pb.thick(3, 30, 0, 38 + f, 2, K('#1b1b22')); pb.thick(37, 30, 39, 38 - f, 2, K('#1b1b22'));
  pb.outline(INK);
  return pb.toCanvas();
}

/* -------------------------------------------------------------------- Mirror */
function mirrorBoss(f, glint) {
  const W = 50, H = 70, pb = new PixBuf(W, H), cx = 25;
  pb.ellipse(cx, 30, 22, 28, K('#d4a84a'));
  pb.ellipse(cx, 30, 18.5, 24.5, K('#8a6a22'));
  pb.ellipse(cx, 30, 17, 23, glint ? K('#f2fbff') : K('#a9c4d8'));
  if (!glint) {
    for (let y = 8; y < 54; y++) for (let x = 8; x < 42; x++) if (pb.get(x, y) === K('#a9c4d8') && (x - y + 60) % 11 < 2) pb.set(x, y, K('#c6dbe9'));
    pb.ellipse(cx, 30, 8, 6, K('#f5f1ea')); pb.circle(cx, 30, 4, K('#c4243b')); pb.circle(cx, 30, 2, INK); pb.set(cx - 2, 28, K('#ffffff'));
  } else {
    for (let k = 0; k < 30; k++) pb.set(cx - 10 + k, 44 - k, K('#ffffff'));
  }
  // ornate crest and feet
  pb.poly([[cx - 8, 3], [cx, -2], [cx + 8, 3], [cx, 6]], K('#f0c94e'));
  pb.circle(cx - 11, 4, 2.5, K('#f0c94e')); pb.circle(cx + 11, 4, 2.5, K('#f0c94e'));
  for (const s of [-1, 1]) {
    const fx = cx + s * 12;
    pb.thick(fx, 56, fx + s * (2 + f), 64, 3, K('#8a6a22'));
    pb.thick(fx + s * (2 + f), 64, fx + s * (7 + f), 67, 2, K('#d4a84a'));
    pb.thick(fx + s * (2 + f), 64, fx + s * (-2 + f), 68, 2, K('#d4a84a'));
  }
  pb.outline(INK);
  return pb.toCanvas();
}

/* -------------------------------------------------------------------- Laptop */
function laptop(f, mode) {
  const W = 66, H = 54, pb = new PixBuf(W, H);
  pb.rect(5, 2, 56, 36, K('#5a5f6b'));
  pb.rect(5, 2, 56, 2, K('#7a808e'));
  const disp = mode === 'angry' ? K('#5a1a24') : K('#1e2a44');
  pb.rect(9, 6, 48, 28, disp);
  if (mode === 'loading') {
    pb.rect(15, 18, 36, 6, K('#0b1020'));
    pb.rect(16, 19, Math.round(34 * f), 4, K('#4fd16a'));
    for (let x = 18; x < 48; x += 4) pb.set(x, 13, K('#cfe6f6'));
  } else {
    angryEyes(pb, 18, 40, 13, K('#7fe9ff'), INK);
    for (let x = 20; x < 46; x++) pb.set(x, 26 + ((x >> 2) % 2), K('#7fe9ff'));
    if (mode === 'angry') { pb.rect(14, 12, 4, 4, K('#ff5a5a')); pb.rect(48, 12, 4, 4, K('#ff5a5a')); }
  }
  // keyboard base
  pb.poly([[1, 52], [65, 52], [60, 38], [6, 38]], K('#7d8496'));
  for (let y = 41; y < 50; y += 3) for (let x = 9 + (52 - y) * 0.3; x < 57 - (52 - y) * 0.3; x += 4) pb.rect(Math.round(x), y, 3, 2, K('#4a5060'));
  pb.rect(27, 48, 12, 3, K('#9aa1b1'));
  pb.outline(INK);
  return pb.toCanvas();
}
function popup() {
  const pb = new PixBuf(42, 30);
  pb.rect(0, 0, 42, 30, K('#d7dbe4'));
  pb.rect(0, 0, 42, 7, K('#2d5fc0'));
  pb.rect(33, 1, 7, 5, K('#d8433b')); pb.line(34, 2, 38, 5, K('#ffffff')); pb.line(38, 2, 34, 5, K('#ffffff'));
  pb.rect(4, 11, 6, 6, K('#f0c94e')); pb.rect(6, 12, 2, 3, INK); pb.set(6, 16, INK);
  for (let k = 0; k < 3; k++) pb.rect(13, 11 + k * 4, 22 - k * 5, 2, K('#5a5f6b'));
  pb.rect(14, 24, 14, 4, K('#9aa1b1'));
  pb.outline(INK);
  return pb.toCanvas();
}

/* ----------------------------------------------------------------- Sportscar */
function car(f, lights) {
  const W = 88, H = 42, pb = new PixBuf(W, H);
  const red = K('#d8433b'), redD = K('#9a2a24'), redL = K('#f06a5a');
  pb.poly([[4, 28], [10, 20], [30, 18], [42, 8], [62, 8], [74, 18], [86, 22], [86, 32], [4, 32]], red);
  pb.poly([[4, 28], [86, 28], [86, 32], [4, 32]], redD);
  pb.line(12, 21, 72, 19, redL);
  pb.poly([[44, 10], [60, 10], [70, 18], [36, 18]], K('#1e2a44'));
  pb.line(46, 11, 40, 17, K('#5a78a8'));
  pb.rect(2, 14, 8, 3, K('#2a2a2a')); pb.rect(4, 17, 2, 6, K('#2a2a2a')); // spoiler
  pb.rect(80, 22, 6, 4, lights ? K('#fff6c0') : K('#e7c14a'));
  pb.rect(2, 24, 4, 3, K('#ff3a3a'));
  // angry brows on the windshield
  pb.line(48, 12, 54, 14, INK); pb.line(58, 14, 64, 12, INK);
  for (const wx of [22, 68]) {
    pb.circle(wx, 32, 8, K('#1a1a1a'));
    pb.circle(wx, 32, 4, K('#9aa1b1'));
    const a = f * 1.6;
    pb.line(Math.round(wx + Math.cos(a) * 3), Math.round(32 + Math.sin(a) * 3), Math.round(wx - Math.cos(a) * 3), Math.round(32 - Math.sin(a) * 3), K('#5a5f6b'));
  }
  pb.outline(INK);
  return pb.toCanvas();
}

/* ----------------------------------------------------------------- Chocolate */
function choco(f, small) {
  const W = small ? 26 : 52, H = small ? 30 : 60, s = small ? 0.5 : 1;
  const pb = new PixBuf(W, H);
  const br = K('#6b3a1f'), brD = K('#4e2914'), brL = K('#8a5030');
  pb.rect(Math.round(4 * s), Math.round(4 * s), Math.round(44 * s), Math.round(48 * s), br);
  for (let y = Math.round(4 * s); y < 52 * s; y++) for (let x = Math.round(4 * s); x < 48 * s; x++) {
    if ((x - 4 * s) % Math.round(11 * s) === 0 || (y - 4 * s) % Math.round(12 * s) === 0) pb.set(x, y, brD);
    else if ((x - 4 * s) % Math.round(11 * s) === 1 || (y - 4 * s) % Math.round(12 * s) === 1) pb.set(x, y, brL);
  }
  pb.circle(46 * s, 5 * s, 9 * s, 0); // a bite out of the corner
  if (!small) {
    pb.rect(4, 36, 44, 16, K('#c9a54a'));
    for (let x = 4; x < 48; x += 3) pb.line(x, 36, x + 2, 51, K('#e7c14a'));
    pb.rect(4, 36, 44, 2, K('#f0dc8a'));
  }
  angryEyes(pb, Math.round(12 * s), Math.round(31 * s), Math.round(14 * s), K('#ffffff'), K('#c4243b'));
  const my = Math.round(26 * s);
  pb.rect(Math.round(12 * s), my, Math.round(26 * s), Math.max(2, Math.round(6 * s)), INK);
  for (let x = Math.round(13 * s); x < 37 * s; x += 3) pb.rect(x, my, 2, 2, K('#ffffff'));
  pb.thick(4 * s, 28 * s, 0, (40 + f * 2) * s, 3 * s, br); pb.thick(48 * s, 28 * s, 51 * s, (40 - f * 2) * s, 3 * s, br);
  pb.thick(14 * s, 52 * s, (12 - f) * s, H - 1, 4 * s, brD); pb.thick(38 * s, 52 * s, (40 + f) * s, H - 1, 4 * s, brD);
  pb.outline(INK);
  return pb.toCanvas();
}

/* --------------------------------------------------------------------- Money */
function money(f) {
  const W = 58, H = 64, pb = new PixBuf(W, H), cx = 29;
  const bag = K('#b89a5a'), bagD = K('#8f7440'), bagL = K('#d4b878');
  pb.ellipse(cx, 40, 24, 21, bag);
  pb.poly([[cx - 10, 22], [cx + 10, 22], [cx + 6, 12], [cx - 6, 12]], bag);
  pb.poly([[cx - 6, 12], [cx + 6, 12], [cx + 11, 4], [cx - 11, 4]], bagL);
  for (let y = 20; y < 62; y++) for (let x = 5; x < 54; x++) if (pb.get(x, y) === bag) { if (x > cx + 12) pb.set(x, y, bagD); else if (x < cx - 14 && hash2(x, y) < 0.5) pb.set(x, y, bagL); }
  pb.rect(cx - 9, 11, 18, 3, K('#5e4033'));
  // big gold $ on the front
  const g = K('#f0c94e');
  pb.rect(cx - 6, 36, 12, 3, g); pb.rect(cx - 6, 36, 3, 8, g); pb.rect(cx - 6, 42, 12, 3, g); pb.rect(cx + 3, 42, 3, 8, g); pb.rect(cx - 6, 48, 12, 3, g); pb.rect(cx - 1, 33, 2, 21, g);
  angryEyes(pb, cx - 13, cx + 6, 25, K('#ffffff'), K('#2f8f5f'));
  // coins spilling from the top
  for (let k = 0; k < 3; k++) { const x = cx - 8 + k * 8, y = 2 + ((k + f) % 2); pb.circle(x, y, 3, g); pb.set(x, y, K('#c9a54a')); }
  pb.outline(INK);
  return pb.toCanvas();
}
function coin() {
  const pb = new PixBuf(8, 8);
  pb.circle(4, 4, 3.5, K('#c9a54a')); pb.circle(4, 4, 2.4, K('#f0c94e')); pb.rect(4, 2, 1, 4, K('#c9a54a'));
  return pb.toCanvas();
}
function bubble(n) {
  const pb = new PixBuf(14, 12);
  pb.rect(1, 1, 12, 8, K('#ffffff')); pb.rect(2, 9, 3, 2, K('#ffffff'));
  pb.circle(11, 2, 2.4, K('#e8433b'));
  for (let k = 0; k < 3; k++) pb.rect(3, 3 + k * 2, 6 - k * 2, 1, K('#3576cc'));
  pb.outline(INK);
  return pb.toCanvas();
}

// A Santa-shaped reflection for the Mirror's clones.
function reflections(santa) {
  const tint = (cv) => {
    const { c, g } = makeCanvas(cv.width, cv.height);
    g.drawImage(cv, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(140,200,255,0.65)';
    g.fillRect(0, 0, cv.width, cv.height);
    return c;
  };
  return { left: santa.left.map(tint), right: santa.right.map(tint) };
}

/* --------------------------------------------------------------- the Yeti (secret) */
// A huge, shaggy white beast with a slate-blue face, long arms and small, sad eyes.
// blow: null, or 0 (arms at its sides) to 1 (thrown up) to 2 (brought down in front of it), with more room to swing them
function yeti(f, roar, blow = null) {
  const W = 72, H = 76, big = blow !== null, buf = new PixBuf(big ? W + 72 : W, big ? H + 24 : H), pb = big ? shifted(buf, 36, 24) : buf;
  const F = K('#eef3f8'), Fd = K('#c9d6e6'), Fs = K('#a9b8cc'), S = K('#5a6a8a'), Sd = K('#3a4868'), E = roar ? K('#ff6a5a') : K('#1a1a2a');
  // legs
  const lift = f ? 2 : 0;
  pb.ellipse(24, 66 - lift, 9, 8, F); pb.ellipse(48, 66 - (2 - lift), 9, 8, F);
  pb.rect(16, 70 - lift, 16, 4, S); pb.rect(40, 70 - (2 - lift), 16, 4, S);
  // body: a shaggy mound of fur
  pb.ellipse(36, 44, 25, 22, F);
  for (let i = 0; i < 70; i++) { const x = 12 + ((i * 37) % 48), y = 26 + ((i * 23) % 36); pb.set(x, y, (x + y) % 3 ? Fd : Fs); pb.set(x, y + 1, Fd); }
  // long arms hanging to the ground (raised when it roars)
  if (big) { /* (the arms go on last, over all of it) */ }
  else if (roar) { pb.thick(14, 34, 4, 12, 8, F); pb.thick(58, 34, 68, 12, 8, F); pb.ellipse(4, 10, 5, 5, S); pb.ellipse(68, 10, 5, 5, S); }
  else { pb.thick(13, 34, 8, 60 + lift, 8, F); pb.thick(59, 34, 64, 60 - lift, 8, F); pb.ellipse(8, 63 + lift, 5, 4, S); pb.ellipse(64, 63 - lift, 5, 4, S); }
  // head with a blue face and a crest of fur
  pb.ellipse(36, 20, 15, 13, F);
  pb.poly([[24, 12], [30, 3], [36, 9], [42, 2], [48, 12]], F);
  pb.ellipse(36, 23, 10, 8, S); pb.ellipse(36, 26, 7, 4, Sd);
  pb.rect(30, 19, 3, 3, E); pb.rect(39, 19, 3, 3, E); pb.set(31, 19, roar ? K('#ffd36b') : K('#8090b0')); pb.set(40, 19, roar ? K('#ffd36b') : K('#8090b0'));
  pb.line(28, 17, 33, 18, Sd); pb.line(44, 17, 39, 18, Sd); // worried brows
  if (roar) { pb.rect(31, 25, 10, 6, K('#2a1a2a')); pb.rect(32, 25, 2, 2, F); pb.rect(38, 25, 2, 2, F); }
  else pb.rect(33, 28, 6, 1, Sd);
  if (big) for (const s of [-1, 1]) {
    const up = Math.min(1, blow), dn = Math.max(0, blow - 1), a = ((up < 1 ? 80 - 150 * up : -70 + 172 * dn) * Math.PI) / 180, len = 29 + 5 * Math.sin(Math.PI * Math.min(1, dn)), r = 6 + 2 * up, sx = 36 + s * 21, sy = 34, x = sx + s * Math.cos(a) * len, y = sy + Math.sin(a) * len, c = s > 0 ? a : Math.PI - a;
    pb.thick(sx, sy, x, y, 11, F); pb.thick(sx + (x - sx) * 0.3, sy + (y - sy) * 0.3 + 3, x, y + 3, 4, Fd); for (const k of [0.3, 0.5, 0.7]) pb.rect(Math.round(sx + (x - sx) * k), Math.round(sy + (y - sy) * k), 2, 2, Fs);
    pb.ellipse(x, y, r, r * 0.9, S); pb.ellipse(x - Math.cos(c) * r * 0.5, y - Math.sin(c) * r * 0.5, r * 0.6, r * 0.55, Fd);
    for (const q of [-0.65, -0.05, 0.55]) pb.thick(x + Math.cos(c + q) * r, y + Math.sin(c + q) * r, x + Math.cos(c + q) * (r + 5), y + Math.sin(c + q) * (r + 5), 2.4, F);
  }
  buf.outline(INK);
  return buf.toCanvas();
}
// a view of a PixBuf that draws (dx, dy) further on
function shifted(pb, dx, dy) {
  const o = { set: (x, y, c) => pb.set(Math.floor(x) + dx, Math.floor(y) + dy, c), rect: (x, y, w, h, c) => pb.rect(x + dx, y + dy, w, h, c), ellipse: (x, y, a, b, c) => pb.ellipse(x + dx, y + dy, a, b, c), poly: (p, c) => pb.poly(p.map(([x, y]) => [x + dx, y + dy]), c), line: (a, b, c, d, q) => pb.line(a + dx, b + dy, c + dx, d + dy, q), thick: (a, b, c, d, w, q) => pb.thick(a + dx, b + dy, c + dx, d + dy, w, q) };
  return o;
}
/* --------------------------------------------------------------- the Evil Snowman (secret) */
// Three snowballs, a battered top hat, a long carrot nose and coal eyes that glow.
function snowman(f, part) {
  const W = 56, H = 80, pb = new PixBuf(W, H);
  const S = K('#f5f8fc'), Sd = K('#c9d6e6'), Ss = K('#a9b8cc'), C = K('#2a2a30'), G = f ? K('#ff6a3a') : K('#ff3a2a');
  const ball = (cx, cy, r) => { pb.circle(cx, cy, r, S); for (let i = 0; i < r * 3; i++) { const a = i * 2.4, rr = (i * 7) % r; pb.set(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), (i % 3) ? Sd : S); } pb.circle(cx + r * 0.25, cy + r * 0.3, r * 0.7, S); for (let a = 0; a < 6.28; a += 0.15) pb.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), a > 0.3 && a < 2.8 ? Ss : Sd); };
  if (part !== 'top') ball(28, 64, 15);
  if (part !== 'base') ball(28, 40, 12);
  if (part !== 'base') {
    ball(28, 20, 10);
    // hat
    pb.rect(17, 10, 22, 3, C); pb.rect(20, -1, 16, 12, C); pb.rect(20, 7, 16, 2, K('#7a1e1c')); pb.set(33, 2, K('#4a4a52'));
    // eyes, nose, a coal grin
    pb.rect(23, 17, 3, 3, C); pb.rect(30, 17, 3, 3, C); pb.set(24, 18, G); pb.set(31, 18, G);
    pb.line(22, 15, 26, 16, C); pb.line(34, 15, 30, 16, C);
    pb.poly([[28, 20], [41 + f, 22], [28, 23]], K('#e8862a')); pb.set(30, 21, K('#c4621a'));
    for (const [x, y] of [[22, 25], [25, 26], [28, 26], [31, 26], [34, 25]]) pb.set(x, y, C);
    // a scarf, tattered
    pb.rect(18, 29, 20, 3, K('#3f7a4a')); pb.rect(33, 31, 4, 8, K('#3f7a4a')); pb.set(34, 39, K('#24602c'));
    // stick arms
    pb.thick(17, 38, 5, 30 - f * 2, 1.5, K('#6a4028')); pb.thick(7, 32 - f * 2, 3, 27, 1, K('#6a4028'));
    pb.thick(39, 38, 51, 30 + f * 2, 1.5, K('#6a4028')); pb.thick(48, 32 + f * 2, 53, 28, 1, K('#6a4028'));
    for (const y of [36, 41, 46]) pb.rect(27, y, 2, 2, C);
  }
  pb.outline(INK);
  return pb.toCanvas();
}
function snowling(f) {
  const pb = new PixBuf(18, 24), S = K('#f5f8fc'), Sd = K('#c9d6e6'), C = K('#2a2a30');
  pb.circle(9, 17, 6, S); pb.circle(9, 8, 5, S); pb.set(6, 19, Sd); pb.set(12, 15, Sd);
  pb.rect(7, 7, 1, 2, C); pb.rect(10, 7, 1, 2, C); pb.set(7, 7, K('#ff3a2a')); pb.set(10, 7, K('#ff3a2a'));
  pb.poly([[9, 9], [14, 10], [9, 11]], K('#e8862a'));
  pb.thick(4, 15, 1, 12 - f, 1, K('#6a4028')); pb.thick(14, 15, 17, 12 + f, 1, K('#6a4028'));
  pb.rect(6, 22, 2, 2, Sd); pb.rect(11, 22 - f, 2, 2, Sd);
  pb.outline(INK);
  return pb.toCanvas();
}

export function buildBossArt(santa) {
  return {
    phone: { ...set([phone(0, false), phone(1, false)]), glare: phone(0, true) },
    mirror: { ...set([mirrorBoss(0, false), mirrorBoss(1, false)]), glint: [mirrorBoss(0, true), mirrorBoss(1, true)] },
    laptop: { ...set([laptop(0, 'idle'), laptop(0, 'angry')]), loading: [0, 0.25, 0.5, 0.75, 1].map((f) => laptop(f, 'loading')) },
    car: { ...set([car(0, false), car(1, false), car(2, true)]) },
    choco: set([choco(0, false), choco(1, false)]),
    chocoSmall: set([choco(0, true), choco(1, true)]),
    money: set([money(0), money(1)]),
    popup: popup(), popupFlash: whiteOf(popup()), coin: coin(), bubble: bubble(), reflections: reflections(santa),
    yeti: { ...set([yeti(0, false), yeti(1, false)]), roar: set([yeti(0, true)]), blow: set([0.25, 0.5, 0.75, 1, 1.35, 1.7, 2, 1.9].map((b) => yeti(0, b >= 1, b))) },
    snowman: { ...set([snowman(0), snowman(1)]), top: set([snowman(0, 'top'), snowman(1, 'top')]), base: snowman(0, 'base') },
    snowling: set([snowling(0), snowling(1)]),
    ...buildYuleArt(), ...buildDeepBossArt(), ...buildGrylaArt(), // the valley, and the cave under it (Part Two)
  };
}
