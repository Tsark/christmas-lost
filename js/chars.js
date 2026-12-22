// Character sprites, drawn in code at 24x36 (Santa) from the user's sketch.
import { PixBuf, col, makeCanvas, hash2 } from './util.js';

export function mirror(cv) {
  const { c, g } = makeCanvas(cv.width, cv.height);
  g.translate(cv.width, 0);
  g.scale(-1, 1);
  g.drawImage(cv, 0, 0);
  return c;
}

const hexes = {
  o: '#2b1d1d', r: '#c4524a', rd: '#963a35', rl: '#dc6f62', w: '#f5f1ea', wd: '#cbc3b6',
  s: '#f2c6a0', sd: '#d8a27f', ck: '#e8877c', g: '#d6eef8', gf: '#2b2b33', b: '#25232a',
  y: '#e7c14a', yd: '#9c7a22', f: '#ece6da', fd: '#b8ae9e', m: '#3a2f2c', hair: '#ebe6dc',
};
const c = {};
for (const k in hexes) c[k] = col(hexes[k]);
c.t = c.w; c.td = c.wd; // fur trim (kept apart from the beard so the suits can recolor it)
c.h = c.r; c.hd = c.rd; c.hl = c.rl; c.bw = c.w; c.bd = c.wd; // hat cone and hat band

// Santa's suit for each ability path (classic red before he chooses)
const SUITS = {
  classic: {},
  crunch: { r: '#b52a2a', rd: '#741a1c', rl: '#d94c40', h: '#b52a2a', hd: '#741a1c', hl: '#d94c40', t: '#f0c94e', td: '#a8842a', y: '#f0c94e', yd: '#8a6a22' },
  magic: { r: '#ece6da', rd: '#b9ad99', rl: '#ffffff', h: '#e7c14a', hd: '#a8842a', hl: '#f5dc84', t: '#e7c14a', td: '#a8842a', y: '#7fe9ff', yd: '#2d5fc0' },
};

function boot(pb, x, y) {
  pb.ellipse(x, y, 3.4, 2.2, c.f);
  for (let yy = Math.floor(y - 2); yy <= y + 2; yy++)
    for (let xx = Math.floor(x - 4); xx <= x + 4; xx++) {
      if (pb.get(xx, yy) !== c.f) continue;
      if (yy >= y + 0.8 || hash2(xx * 3, yy * 7) < 0.25) pb.set(xx, yy, c.fd);
    }
}

// Hat: fur band + floppy cone whose tip and pompom hang toward `side` (-1 left, +1 right).
function hat(pb, side, bandX0, bandX1, rows) {
  const flip = (x) => (side < 0 ? x : 23 - x);
  rows.forEach(([a, b], y) => {
    for (let x = a; x <= b; x++) {
      const k = x >= b - 1 ? c.hd : x === a ? c.hl : c.h;
      pb.set(flip(x), y, k);
    }
  });
  for (const [x, y] of [[8, 0], [6, 1], [5, 1], [4, 2], [3, 3]]) pb.set(flip(x), y, c.h);
  for (let x = bandX0; x <= bandX1; x++)
    for (let y = 5; y <= 7; y++) pb.set(flip(x), y, y === 7 && x % 2 ? c.bd : c.bw);
  pb.circle(flip(2.4), 5, 2.4, c.bw);
  pb.set(flip(1), 6, c.bd); pb.set(flip(2), 6, c.bd);
}

// A rounded, slightly square head (the sketch's Santa has a broad, blocky face).
function head(pb, cx, cy, rx, ry, k) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      if (Math.abs((x - cx) / rx) ** 2.6 + Math.abs((y - cy) / ry) ** 2.6 <= 1) pb.set(x, y, k);
}

function santaFront(phase, back) {
  const pb = new PixBuf(24, 36);
  const cx = 11.5;
  const lift = [[1, 0], [0, 0], [0, 1], [0, 0]][phase];
  const sw = [1, 0, -1, 0][phase];
  boot(pb, 8, 33.2 - lift[0] * 1.5);
  boot(pb, 15, 33.2 - lift[1] * 1.5);
  // arms (behind body edges)
  const arm = (x0, s, inner) => {
    for (let y = 16; y <= 25; y++) {
      const yy = y + s;
      pb.set(x0, yy, inner === 0 ? c.rd : c.rl);
      pb.set(x0 + 1, yy, c.r);
      pb.set(x0 + 2, yy, inner === 2 ? c.rd : c.r);
    }
    pb.rect(x0, 24 + s, 3, 2, c.t);
    pb.rect(x0, 26 + s, 3, 2, c.m);
  };
  arm(2, sw, 2);
  arm(19, -sw, 0);
  // coat
  for (let y = 15; y <= 31; y++) {
    const hw = (y === 15 ? 5.4 : 6.2) + (y - 15) * 0.2;
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      let k = c.r;
      if (x <= cx - hw + 1.5) k = c.rl;
      else if (x >= cx + hw - 2.5) k = c.rd;
      if (y >= 29) k = (x + y) % 3 === 0 ? c.td : c.t;
      pb.set(x, y, k);
    }
  }
  if (!back) for (let y = 18; y <= 28; y++) { pb.set(11, y, c.t); pb.set(12, y, y % 3 ? c.t : c.td); }
  else for (let y = 17; y <= 28; y++) pb.set(12, y, c.rd);
  for (let x = 4; x <= 19; x++) { pb.set(x, 24, c.b); pb.set(x, 25, c.b); }
  if (!back) { pb.rect(9, 23, 6, 4, c.y); pb.rect(10, 24, 4, 2, c.b); pb.rect(13, 23, 2, 1, c.yd); }
  // head
  if (!back) {
    head(pb, cx, 11.6, 6.7, 5.3, c.s);
    for (let y = 6; y <= 17; y++) for (let x = 16; x <= 19; x++) if (pb.get(x, y) === c.s) pb.set(x, y, c.sd);
    pb.rect(4, 9, 2, 6, c.hair); pb.rect(18, 9, 2, 6, c.hair);
    pb.rect(6, 8, 4, 1, c.w); pb.rect(14, 8, 4, 1, c.w);
    pb.rect(5, 9, 6, 4, c.gf); pb.rect(6, 10, 4, 2, c.g); pb.set(9, 11, c.gf); pb.set(6, 10, c.w);
    pb.rect(13, 9, 6, 4, c.gf); pb.rect(14, 10, 4, 2, c.g); pb.set(14, 11, c.gf); pb.set(14, 10, c.w);
    pb.rect(11, 10, 2, 1, c.gf);
    pb.set(5, 13, c.ck); pb.set(18, 13, c.ck);
    pb.rect(11, 12, 2, 1, c.sd);
    for (let y = 14; y <= 25; y++) {
      const t = (y - 14) / 11, hw = 7.3 * Math.pow(1 - t, 0.7);
      for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) pb.set(x, y, x > cx + hw - 1.8 || y > 22 ? c.wd : c.w);
    }
    pb.rect(6, 13, 12, 2, c.w);
    pb.set(5, 14, c.wd); pb.set(18, 14, c.wd);
    pb.set(11, 15, c.sd); pb.set(12, 15, c.sd);
  } else {
    head(pb, cx, 11.6, 6.8, 5.4, c.hair);
    for (let y = 6; y <= 17; y++) for (let x = 16; x <= 19; x++) if (pb.get(x, y) === c.hair) pb.set(x, y, c.wd);
    for (let y = 13; y <= 19; y++) { pb.set(4, y, c.w); pb.set(5, y, c.w); pb.set(18, y, c.wd); pb.set(19, y, c.wd); }
  }
  hat(pb, back ? 1 : -1, 3, 20, [[10, 14], [7, 16], [6, 17], [5, 18], [4, 19]]);
  pb.outline(c.o);
  return pb.toCanvas();
}

function santaSide(phase) {
  const pb = new PixBuf(24, 36);
  const off = [2.5, 0, -2.5, 0][phase];
  const sw = [3, 0, -3, 0][phase];
  boot(pb, 9.5 - off, 33.2 - (phase === 2 ? 1 : 0));
  boot(pb, 14.5 + off, 33.2 - (phase === 0 ? 1 : 0));
  for (let y = 15; y <= 31; y++) {
    const back = 6.6 - (y - 15) * 0.14 + (y === 15 ? 1 : 0);
    const front = 15.6 + 1.7 * Math.sin((Math.PI * (y - 14)) / 18) - (y === 15 ? 1 : 0);
    for (let x = Math.round(back); x <= Math.round(front); x++) {
      let k = c.r;
      if (x <= back + 1) k = c.rl;
      else if (x >= front - 1) k = c.rd;
      if (y >= 29) k = (x + y) % 3 === 0 ? c.td : c.t;
      pb.set(x, y, k);
    }
    if (y >= 17 && y <= 28) { const f = Math.round(front); pb.set(f - 2, y, c.t); pb.set(f - 3, y, y % 3 ? c.t : c.td); }
  }
  for (let x = 5; x <= 18; x++) { pb.set(x, 24, c.b); pb.set(x, 25, c.b); }
  pb.rect(14, 23, 4, 4, c.y); pb.rect(15, 24, 2, 2, c.b);
  // head
  head(pb, 12.6, 11.6, 5.8, 5.3, c.s);
  pb.ellipse(8.6, 11.6, 3, 4.6, c.hair);
  for (let y = 9; y <= 14; y++) pb.set(6, y, c.wd);
  pb.set(19, 11, c.s); pb.set(19, 12, c.sd); pb.set(18, 12, c.sd);
  pb.rect(14, 8, 4, 1, c.w);
  pb.rect(14, 9, 5, 4, c.gf); pb.rect(15, 10, 3, 2, c.g); pb.set(17, 11, c.gf); pb.set(15, 10, c.w);
  pb.rect(10, 10, 4, 1, c.gf);
  pb.set(15, 13, c.ck);
  // arm (near side) then beard over it
  pb.thick(11, 16, 11 + sw, 24, 3.2, c.r);
  pb.thick(10, 16, 10 + sw, 23, 1, c.rl);
  pb.circle(11 + sw * 0.95, 24.6, 1.6, c.t);
  pb.circle(11 + sw, 26.4, 1.5, c.m);
  for (let y = 13; y <= 24; y++) {
    const t = (y - 13) / 11, x0 = 10.5 + t * 3.5, x1 = 19 - t * 3;
    for (let x = Math.round(x0); x <= Math.round(x1); x++) pb.set(x, y, x < x0 + 1.5 || y > 22 ? c.wd : c.w);
  }
  pb.rect(15, 13, 5, 2, c.w);
  hat(pb, -1, 5, 19, [[10, 14], [8, 16], [7, 17], [6, 18], [6, 18]]);
  pb.outline(c.o);
  return pb.toCanvas();
}

export function buildSanta(suit = 'classic') {
  const keep = { ...c };
  for (const [k, h] of Object.entries(SUITS[suit] || {})) c[k] = col(h);
  const down = [0, 1, 2, 3].map((p) => santaFront(p, false));
  const up = [0, 1, 2, 3].map((p) => santaFront(p, true));
  const right = [0, 1, 2, 3].map((p) => santaSide(p));
  const left = right.map(mirror);
  Object.assign(c, keep);
  return { down, up, right, left };
}

/* ------------------------------------------------------- HUD key + shadows */
const KEY = ['..KKK..', '.KYYYK.', 'KYK.KYK', 'KYK.KYK', '.KYYYK.', '..KYK..', '..KYK..', '..KYKK.', '..KYYYK', '..KYKK.', '..KYYYK', '..KKKK.'];
function keyIcon(ink, gold) {
  const pb = new PixBuf(7, 12);
  KEY.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'K') pb.set(x, y, col(ink)); else if (ch === 'Y') pb.set(x, y, col(gold)); }));
  return pb.toCanvas();
}
function shadow(rx, ry) {
  const pb = new PixBuf(rx * 2 + 1, ry * 2 + 1);
  pb.ellipse(rx, ry, rx, ry, col('#26365e', 70));
  return pb.toCanvas();
}
export function buildHudArt() {
  return {
    key: keyIcon('#3a2a10', '#f0c94e'), keyEmpty: keyIcon('#151a26', '#3a4358'),
    shadowS: shadow(8, 3), shadowM: shadow(12, 4), shadowT: shadow(18, 5),
  };
}

/* ------------------------------------------------------------- Coal elf */
const ec = {
  o: col('#0e0d10'), c: col('#2e2c33'), cl: col('#4a4652'), cd: col('#1c1a20'),
  e: col('#ff8a2a'), e2: col('#ffd36b'), h: col('#5a2620'), hl: col('#7a3428'),
};
function elf(phase, hot, ember) {
  const pb = new PixBuf(18, 24);
  const E = hot ? ec.e2 : ec.e, E2 = hot ? col('#fff1b0') : ec.e2;
  if (ember) { ec.h = col('#a8401c'); ec.hl = col('#d0632a'); } else { ec.h = col('#5a2620'); ec.hl = col('#7a3428'); }
  pb.rect(5, 21 - (phase ? 1 : 0), 3, 3, ec.cd);
  pb.rect(10, 21 - (phase ? 0 : 1), 3, 3, ec.cd);
  pb.ellipse(9, 16, 5.5, 5.3, ec.c);
  pb.circle(5, 14.5, 2, ec.c); pb.circle(13, 17.5, 2.2, ec.c);
  pb.thick(4, 16, 2.5, 19.5 - phase, 2, ec.c);
  pb.thick(14, 15, 16, 18 + phase, 2, ec.c);
  pb.ellipse(10, 10.5, 4.6, 3.9, ec.c);
  pb.poly([[6, 9], [1.5, 7], [6, 12]], ec.c);
  pb.poly([[14, 9], [17.5, 7], [14, 12]], ec.c);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 18; x++) {
      if (pb.get(x, y) !== ec.c) continue;
      const h = hash2(x * 5 + 3, y * 9 + 1);
      if (x + y < 20 && h < 0.35) pb.set(x, y, ec.cl);
      else if (x + y > 24 && h < 0.4) pb.set(x, y, ec.cd);
    }
  for (const [x, y] of [[7, 16], [8, 17], [8, 18], [7, 19], [12, 14], [13, 15], [11, 19], [12, 20]]) pb.set(x, y, E);
  if (ember) {
    for (const [x, y] of [[5, 13], [6, 14], [9, 15], [10, 16], [10, 17], [6, 19], [5, 20], [13, 18], [14, 19]]) pb.set(x, y, E);
    pb.circle(15.5, 18.5, 1.6, E2); // a glowing ember in its hand
  }
  pb.set(10, 10, E2); pb.set(13, 10, E2); pb.set(10, 11, E); pb.set(13, 11, E);
  for (let x = 10; x <= 13; x++) pb.set(x, 13, x % 2 ? E : ec.cd);
  // soot-red elf hat flopping right with an ember pompom
  pb.rect(5, 6, 11, 2, ec.hl);
  pb.poly([[6, 6], [15, 6], [12, 2], [16, 0.5], [10, 0]], ec.h);
  pb.circle(16.2, 1.6, 1.5, E);
  pb.set(16, 1, E2);
  pb.outline(ec.o);
  return pb.toCanvas();
}
// Big coal brute: a lump of coal with huge fists.
function brute(phase, hot) {
  const pb = new PixBuf(32, 36);
  const E = hot ? ec.e2 : ec.e, E2 = hot ? col('#fff1b0') : ec.e2;
  pb.rect(8, 32 - (phase ? 1 : 0), 6, 4, ec.cd);
  pb.rect(18, 32 - (phase ? 0 : 1), 6, 4, ec.cd);
  pb.ellipse(16, 23, 11, 10, ec.c);
  pb.circle(9, 18, 4, ec.c); pb.circle(23, 18, 4, ec.c);
  pb.thick(7, 18, 3, 27 + phase, 5, ec.c);
  pb.thick(25, 18, 29, 27 - phase, 5, ec.c);
  pb.circle(3, 29 + phase, 3.5, ec.cl); pb.circle(29, 29 - phase, 3.5, ec.cl);
  pb.ellipse(16, 11, 6.5, 5.5, ec.c);
  for (let y = 0; y < 36; y++)
    for (let x = 0; x < 32; x++) {
      if (pb.get(x, y) !== ec.c) continue;
      const h = hash2(x * 7 + 1, y * 3 + 5);
      if (x + y < 26 && h < 0.35) pb.set(x, y, ec.cl);
      else if (x + y > 34 && h < 0.4) pb.set(x, y, ec.cd);
    }
  for (const [x, y] of [[11, 22], [12, 23], [12, 24], [11, 25], [19, 20], [20, 21], [21, 22], [17, 27], [18, 28], [14, 17], [15, 18]]) pb.set(x, y, E);
  pb.rect(12, 9, 3, 1, ec.o); pb.rect(18, 9, 3, 1, ec.o);
  pb.set(13, 10, E2); pb.set(19, 10, E2); pb.set(14, 10, E); pb.set(18, 10, E);
  for (let x = 13; x <= 19; x++) pb.set(x, 13, x % 2 ? E : ec.cd);
  ec.h = col('#5a2620'); ec.hl = col('#7a3428');
  pb.rect(11, 5, 11, 2, ec.hl);
  pb.poly([[12, 5], [21, 5], [18, 1], [23, 0.5], [16, 0]], ec.h);
  pb.circle(23, 1.6, 1.5, E);
  pb.outline(ec.o);
  return pb.toCanvas();
}

// A pure-white copy of a sprite, used for the hit flash.
export function whiteOf(cv) {
  const { c, g } = makeCanvas(cv.width, cv.height);
  g.drawImage(cv, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, cv.width, cv.height);
  return c;
}
const withFlash = (set) => {
  const out = { right: set.right, left: set.left };
  out.flashR = set.right.map(whiteOf); out.flashL = set.left.map(whiteOf);
  return out;
};

export function buildElf() {
  const coal = [elf(0, false), elf(1, false), elf(0, true), elf(1, true)];
  const ember = [elf(0, false, true), elf(1, false, true), elf(0, true, true), elf(1, true, true)];
  const big = [brute(0, false), brute(1, false), brute(0, true), brute(1, true)];
  return {
    coal: withFlash({ right: coal, left: coal.map(mirror) }),
    ember: withFlash({ right: ember, left: ember.map(mirror) }),
    brute: withFlash({ right: big, left: big.map(mirror) }),
  };
}

/* ------------------------------------------------------- Combat bits */
export function buildCombatArt() {
  const cane = new PixBuf(7, 22);
  for (let y = 6; y < 22; y++) for (let x = 2; x <= 4; x++) cane.set(x, y, Math.floor((y + x) / 3) % 2 ? col('#d8433b') : col('#f5f1ea'));
  for (const [x, y] of [[2, 5], [2, 4], [2, 3], [3, 2], [4, 1], [5, 1], [6, 2], [6, 3], [3, 3], [4, 2], [5, 2], [6, 4]]) cane.set(x, y, (x + y) % 3 ? col('#f5f1ea') : col('#d8433b'));
  cane.outline(col('#2b1d1d'));

  const bolt = new PixBuf(10, 10);
  bolt.poly([[0, 5], [5, 1], [10, 5], [5, 9]], col('#9fdcff'));
  bolt.poly([[3, 5], [5, 3], [8, 5], [5, 7]], col('#ffffff'));
  const ember = new PixBuf(8, 8);
  ember.circle(4, 4, 3.5, col('#d8432b')); ember.circle(4, 4, 2.3, col('#ff8a2a')); ember.circle(4, 3.5, 1.2, col('#fff1b0'));
  const cookie = new PixBuf(11, 11);
  cookie.circle(5.5, 5.5, 5, col('#b8743a')); cookie.circle(5.5, 5.5, 3.6, col('#cf8c4a'));
  for (const [x, y] of [[4, 4], [7, 5], [5, 7]]) cookie.set(x, y, col('#5a2f1a'));
  for (let a = 0; a < 12; a++) cookie.set(Math.round(5.5 + Math.cos(a / 1.9) * 4), Math.round(5.5 + Math.sin(a / 1.9) * 4), col('#ffffff'));
  cookie.outline(col('#3a1d10'));
  return { cane: cane.toCanvas(), bolt: bolt.toCanvas(), ember: ember.toCanvas(), cookie: cookie.toCanvas() };
}

// Tiny 3x5 digit font for damage numbers.
const DIGITS = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '+': '000010111010000',
};
export function drawNumber(ctx, text, x, y, color) {
  const s = String(text), w = s.length * 4 - 1;
  let cx = Math.round(x - w / 2);
  const y0 = Math.round(y);
  for (const ch of s) {
    const g = DIGITS[ch];
    if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') {
      const px = cx + (i % 3), py = y0 + Math.floor(i / 3);
      ctx.fillStyle = '#120c14'; ctx.fillRect(px + 1, py + 1, 1, 1);
      ctx.fillStyle = color; ctx.fillRect(px, py, 1, 1);
    }
    cx += 4;
  }
}
