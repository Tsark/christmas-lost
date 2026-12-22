// Pixel art for the six guardians (each one is Krampus' idea of what a child wants)
// and their minions. Everything is drawn in code.
import { PixBuf, col, makeCanvas, hash2 } from './util.js';
import { mirror, whiteOf } from './chars.js';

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
  };
}
