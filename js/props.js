// Scenery sprites, generated in code: trees, rocks, huts, village props, ruins, runes, bridges...
import { PixBuf, col, rng, hash2 } from './util.js';

const clamp01 = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
const done = (pb, ox, oy, kind, extra = {}) => ({ img: pb.toCanvas(), ox, oy, w: pb.w, h: pb.h, kind, ...extra });
const K = (h, a) => col(h, a);
const INK = K('#1f1a1c');
const SN = K('#eef3f8'), SND = K('#c9d6e6'), SNL = K('#ffffff');

/* ----------------------------------------------------------------- Pines */
const PINE = { o: '#1d2a20', f: '#87a17d', s: '#6a8963', l: '#a2ba95', d: '#5a7853', t: '#8f786a', ts: '#66534a', to: '#33271f', sn: '#eef3f8', snd: '#c9d6e6' };
const PINE_FG = { o: '#070b08', f: '#33493a', s: '#263a2c', l: '#425c47', d: '#1d2d22', t: '#3c3029', ts: '#2b221d', to: '#0c0907', sn: '#8d9db3', snd: '#6c7c93' };

export function makePine(R, H, snow = 0.5, fg = false) {
  const P = {};
  for (const k in PINE) P[k] = col((fg ? PINE_FG : PINE)[k]);
  const trunkH = Math.max(8, Math.round(H * 0.15));
  const trunkW = Math.max(4, Math.round(H * 0.07));
  const baseHW = Math.round(H * 0.29);
  const W = baseHW * 2 + 9, cx = W >> 1;
  const pb = new PixBuf(W, H);
  const tyTop = H - trunkH - 10, tx0 = cx - (trunkW >> 1), tx1 = tx0 + trunkW - 1;
  for (let y = tyTop; y < H; y++)
    for (let x = tx0; x <= tx1; x++) {
      let c = x >= tx1 - Math.floor(trunkW / 3) ? P.ts : P.t;
      if (x === tx0 || x === tx1 || y === H - 1) c = P.to;
      pb.set(x, y, c);
    }
  const crownBottom = H - trunkH;
  const n = Math.max(4, Math.min(7, Math.round(H / 26)));
  const seg = (crownBottom - 1) / n;
  for (let i = n - 1; i >= 0; i--) {
    const bot = Math.round(1 + seg * (i + 1));
    const top = Math.max(0, Math.round(bot - seg * (i === 0 ? 1 : 2.05)));
    const hwB = baseHW * (0.28 + (0.72 * (i + 1)) / n);
    const m = new Uint8Array(W * H);
    const rowHW = new Float32Array(H);
    for (let y = top; y <= bot; y++) {
      const t = (y - top) / Math.max(1, bot - top);
      let hw = 0.6 + (hwB - 0.6) * Math.pow(t, 0.9);
      if (t > 0.2 && R() < 0.35) hw += R() < 0.5 ? -1 : 1;
      rowHW[y] = hw;
      for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) if (x >= 0 && x < W) m[y * W + x] = 1;
    }
    const ph = Math.floor(R() * 6);
    const l0 = Math.round(cx - hwB), r0 = Math.round(cx + hwB);
    for (let x = l0; x <= r0; x++) {
      const edge = Math.min(x - l0, r0 - x);
      let drop = (x + ph) % 6 < 2 ? 3 : (x + ph) % 6 === 2 ? 1 : 0;
      if (edge < 4) drop += 3 - edge;
      for (let k = 1; k <= drop; k++) {
        const y = bot + k;
        if (y < H) { m[y * W + x] = 1; rowHW[y] = hwB; }
      }
    }
    const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!m[y * W + x]) continue;
        let c;
        if (!inside(x, y + 1) || !inside(x - 1, y) || !inside(x + 1, y)) c = P.o;
        else {
          const rel = (x - cx) / Math.max(1, rowHW[y]);
          if (rel > 0.3) c = P.s;
          else if (rel < -0.4 && R() < 0.7) c = P.l;
          else c = P.f;
          if (!inside(x, y + 2) && R() < 0.55) c = P.d;
          // snow resting on the branch tops
          if (!inside(x, y - 1) || (!inside(x, y - 2) && R() < 0.6)) {
            const rel2 = (x - cx) / Math.max(1, rowHW[y]);
            if (R() < snow * (rel2 < 0.4 ? 1 : 0.55)) c = rel2 > 0.35 ? P.snd : P.sn;
          }
        }
        pb.set(x, y, c);
      }
  }
  return done(pb, cx, H - 1, 'tree');
}

/* ----------------------------------------------------------------- Birch */
export function makeBirch(R, H) {
  const W = Math.round(H * 0.55), cx = W >> 1;
  const pb = new PixBuf(W, H);
  const bark = K('#e6e3da'), barkS = K('#b9b5aa'), mark = K('#2a2a2a'), br = K('#5e5650');
  const branch = (x, y, a, len, w) => {
    if (len < 4) return;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    pb.thick(x, y, x2, y2, w, br);
    if (R() < 0.8) { pb.set(Math.round((x + x2) / 2), Math.round((y + y2) / 2) - 1, SN); pb.set(Math.round(x2), Math.round(y2) - 1, SN); }
    branch(x2, y2, a - 0.35 - R() * 0.3, len * 0.66, Math.max(1, w - 0.6));
    if (R() < 0.75) branch(x2, y2, a + 0.35 + R() * 0.3, len * 0.6, Math.max(1, w - 0.6));
  };
  for (let k = 0; k < 6; k++) {
    const y = H * (0.12 + k * 0.1);
    const side = k % 2 ? 1 : -1;
    branch(cx, y, -Math.PI / 2 + side * (0.5 + R() * 0.4), H * (0.22 - k * 0.015), 2);
  }
  branch(cx, H * 0.15, -Math.PI / 2, H * 0.14, 2);
  for (let y = Math.round(H * 0.1); y < H; y++)
    for (let x = cx - 2; x <= cx + 2; x++) pb.set(x, y, x >= cx + 1 ? barkS : bark);
  for (let k = 0; k < H / 7; k++) {
    const y = Math.round(H * 0.12 + R() * H * 0.85), x = cx - 2 + Math.floor(R() * 3);
    pb.rect(x, y, 2 + Math.floor(R() * 2), 1, mark);
  }
  pb.outline(INK);
  return done(pb, cx, H - 1, 'tree');
}

export function makeDeadTree(R, H) {
  const W = Math.round(H * 0.6), cx = W >> 1;
  const pb = new PixBuf(W, H);
  const wood = K('#4e4038'), woodL = K('#65544a');
  const branch = (x, y, a, len, w) => {
    if (len < 3) return;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    pb.thick(x, y, x2, y2, w, wood);
    if (R() < 0.6) pb.set(Math.round(x2), Math.round(y2) - 1, SN);
    branch(x2, y2, a + (R() - 0.5) * 1.1 - 0.3, len * 0.7, Math.max(1, w - 1));
    if (R() < 0.6) branch(x2, y2, a + (R() - 0.5) * 1.1 + 0.4, len * 0.6, Math.max(1, w - 1));
  };
  pb.thick(cx, H - 1, cx + (R() - 0.5) * 6, H * 0.35, 5, wood);
  pb.thick(cx - 1, H - 1, cx - 1, H * 0.4, 1, woodL);
  branch(cx, H * 0.4, -Math.PI / 2 - 0.6, H * 0.3, 3);
  branch(cx, H * 0.45, -Math.PI / 2 + 0.7, H * 0.28, 3);
  branch(cx, H * 0.36, -Math.PI / 2, H * 0.25, 2);
  pb.outline(INK);
  return done(pb, cx, H - 1, 'tree');
}

/* ------------------------------------------------------- Ground clutter */
export function makeBush(R, w = 36) {
  const W = w, H = Math.round(w * 0.62), pb = new PixBuf(W, H);
  const f = K('#7d9874'), s = K('#647f5d');
  for (let k = 0; k < 4; k++) pb.ellipse(w * 0.2 + k * w * 0.17 + R() * 2, H * 0.6 - (k % 2) * 2 - R() * 2, w * 0.17 + R() * 2, H * 0.32, k > 1 ? s : f);
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (pb.get(x, y) && !pb.get(x, y - 1) && R() < 0.85) { pb.set(x, y, SN); pb.set(x, y + 1, SN); if (R() < 0.5) pb.set(x, y + 2, SND); }
  pb.outline(K('#1d2a20'));
  return done(pb, W >> 1, H - 2, 'bush');
}

export function makeRock(R, w) {
  const h = Math.round(w * 0.62);
  const pb = new PixBuf(w + 2, h + 2);
  const st = K('#7d8496'), sd = K('#5f6677'), sl = K('#9aa1b1');
  for (let k = 0; k < 4; k++) pb.ellipse(w * (0.3 + R() * 0.4), h * (0.45 + R() * 0.25), w * (0.22 + R() * 0.15), h * (0.3 + R() * 0.15), st);
  for (let y = 0; y < h + 2; y++)
    for (let x = 0; x < w + 2; x++) {
      if (!pb.get(x, y)) continue;
      if (x > w * 0.6 || y > h * 0.75) pb.set(x, y, sd);
      else if (x < w * 0.35 && hash2(x, y) < 0.4) pb.set(x, y, sl);
      if (!pb.get(x, y - 1) || (!pb.get(x, y - 3) && hash2(x * 3, y) < 0.7)) pb.set(x, y, x > w * 0.6 ? SND : SN);
    }
  pb.outline(INK);
  return done(pb, (w + 2) >> 1, h, 'rock');
}

export function makeSnowPile(R, w) {
  const h = Math.round(w * 0.45);
  const pb = new PixBuf(w + 2, h + 2);
  for (let k = 0; k < 3; k++) pb.ellipse(w * (0.3 + k * 0.2), h * 0.62, w * (0.22 + R() * 0.1), h * (0.4 + R() * 0.15), SN);
  for (let y = 0; y < h + 2; y++)
    for (let x = 0; x < w + 2; x++) {
      if (!pb.get(x, y)) continue;
      if (y > h * 0.62 + (x / w) * 3 || x > w * 0.75) pb.set(x, y, SND);
      else if (y < h * 0.4 && x < w * 0.5 && hash2(x, y * 3) < 0.3) pb.set(x, y, SNL);
    }
  pb.outline(K('#93a4bd'));
  return done(pb, (w + 2) >> 1, h, 'pile');
}

export function makeStump(R) {
  const pb = new PixBuf(20, 16);
  pb.rect(3, 5, 14, 10, K('#6e4a34'));
  pb.rect(12, 5, 5, 10, K('#573926'));
  pb.ellipse(10, 5, 7, 2.5, K('#c9a27a'));
  pb.ellipse(10, 4.5, 6, 2, SN);
  pb.outline(INK);
  return done(pb, 10, 14, 'stump');
}

export function makeLog(R, len = 44) {
  const pb = new PixBuf(len, 14);
  pb.rect(3, 4, len - 8, 9, K('#6e4a34'));
  for (let x = 4; x < len - 6; x += 5) pb.rect(x, 6 + (x % 3), 3, 1, K('#573926'));
  pb.ellipse(len - 5, 8.5, 3, 4.5, K('#c9a27a'));
  pb.set(len - 5, 8, K('#8a6a4a'));
  for (let x = 3; x < len - 6; x++) if (hash2(x, 1) < 0.8) { pb.set(x, 4, SN); pb.set(x, 3, SN); }
  pb.outline(INK);
  return done(pb, len >> 1, 12, 'log');
}

/* ---------------------------------------------------------------- Houses */
const WOOD = { hl: K('#9a6a48'), m: K('#7f5338'), d: K('#5c3a27'), end: K('#c79a6a'), board: K('#6e4630'), boardD: K('#563522') };
const GLOW = K('#ffd677'), GLOWD = K('#e9a83f'), FRAME = K('#3a2620');
const DOORS = ['#8e2b2b', '#2f5d3f', '#2d4a73', '#5b3a6b'];

export function makeHut(R, w = 100) {
  const W = w, H = 104, pb = new PixBuf(W, H), cx = W >> 1;
  const wallTop = 54, wallBot = H - 4, x0 = 9, x1 = W - 10;
  // chimney
  const chx = Math.round(W * (R() < 0.5 ? 0.68 : 0.22));
  pb.rect(chx, 10, 11, 36, K('#7d8496'));
  for (let y = 12; y < 46; y += 5) for (let x = chx; x < chx + 11; x++) if ((x + (y % 10 ? 0 : 3)) % 6 === 0) pb.set(x, y, K('#5f6677'));
  pb.rect(chx - 1, 8, 13, 4, SN);
  // log walls
  for (let y = wallTop; y <= wallBot; y++) {
    const r = (y - wallTop) % 6;
    const k = r === 0 ? WOOD.hl : r === 5 ? WOOD.d : WOOD.m;
    for (let x = x0; x <= x1; x++) pb.set(x, y, k);
  }
  for (let y = wallTop + 3; y < wallBot; y += 6) {
    pb.circle(x0 - 1, y, 3, WOOD.end); pb.set(x0 - 1, y, WOOD.d);
    pb.circle(x1 + 1, y, 3, WOOD.end); pb.set(x1 + 1, y, WOOD.d);
  }
  // gable boards + snowy roof
  const ry0 = 8, ry1 = wallTop + 2;
  pb.poly([[x0 - 6, ry1], [x1 + 6, ry1], [cx, ry0]], WOOD.board);
  for (let x = x0; x < x1; x += 5) for (let y = ry0; y < ry1; y++) if (pb.get(x, y) === WOOD.board) pb.set(x, y, WOOD.boardD);
  for (let y = ry0; y <= ry1; y++) {
    const t = (y - ry0) / (ry1 - ry0), hw = 3 + t * (cx - x0 + 9);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const e = Math.min(x - (cx - hw), cx + hw - x);
      if (e < 7 || y < ry0 + 7) pb.set(x, y, x > cx + 2 ? SND : SN);
      else if (e < 8) pb.set(x, y, SND);
    }
  }
  for (let x = x0 - 6; x <= x1 + 6; x++) { pb.set(x, ry1 + 1, SN); pb.set(x, ry1 + 2, SND); if (x % 5 === 0) { pb.set(x, ry1 + 3, K('#d8eeff')); pb.set(x, ry1 + 4, K('#a9cfee')); } }
  // round attic window
  pb.circle(cx, ry0 + 28, 5, FRAME); pb.circle(cx, ry0 + 28, 3.5, GLOWD);
  // door
  const dw = 16, dx = cx - 8 + (R() < 0.5 ? -14 : 14) * (W > 96 ? 1 : 0);
  const door = K(DOORS[Math.floor(R() * DOORS.length)]);
  pb.rect(dx - 2, wallBot - 30, dw + 4, 31, FRAME);
  pb.rect(dx, wallBot - 28, dw, 29, door);
  pb.rect(dx + 7, wallBot - 28, 1, 29, FRAME);
  pb.set(dx + 12, wallBot - 14, GLOW);
  // windows
  const windows = [];
  for (const wx of [x0 + 8, x1 - 22]) {
    if (wx + 14 > dx - 3 && wx < dx + dw + 3) continue;
    pb.rect(wx - 1, wallTop + 8, 16, 15, FRAME);
    pb.rect(wx + 1, wallTop + 10, 12, 11, GLOW);
    pb.rect(wx + 1, wallTop + 16, 12, 5, GLOWD);
    pb.rect(wx + 6, wallTop + 10, 2, 11, FRAME);
    pb.rect(wx - 2, wallTop + 23, 18, 2, SN);
    windows.push({ x: wx + 7, y: wallTop + 15 });
  }
  // snow drift at base
  for (let x = 2; x < W - 2; x++) {
    if (x >= dx - 2 && x < dx + dw + 2) continue;
    const hh = 2 + Math.round(1.5 * Math.sin(x * 0.3) + 1.5);
    for (let y = H - 1 - hh; y < H; y++) pb.set(x, y, y > H - 3 ? SND : SN);
  }
  pb.outline(INK);
  return done(pb, cx, H - 2, 'building', { windows, smoke: { x: chx + 5, y: 6 }, door: { x: dx + 8 } });
}

export function makeFishHut(R) {
  const W = 54, H = 54, pb = new PixBuf(W, H);
  pb.rect(6, 22, 42, 30, WOOD.board);
  for (let x = 6; x < 48; x += 5) pb.rect(x, 22, 1, 30, WOOD.boardD);
  pb.poly([[2, 24], [52, 24], [46, 8], [8, 8]], SN);
  for (let x = 2; x < 52; x++) { pb.set(x, 24, SND); pb.set(x, 25, SND); }
  pb.rect(10, 32, 12, 18, K('#2d4a73'));
  pb.rect(30, 30, 12, 9, FRAME); pb.rect(31, 31, 10, 7, GLOW);
  pb.rect(14, 2, 4, 8, K('#5f6677'));
  pb.outline(INK);
  return done(pb, 27, 52, 'building', { windows: [{ x: 36, y: 34 }], smoke: { x: 16, y: 1 } });
}

export function makeTent(R) {
  const pb = new PixBuf(52, 36);
  pb.poly([[2, 34], [50, 34], [26, 2]], K('#b39a72'));
  pb.poly([[26, 2], [50, 34], [36, 34]], K('#8e7856'));
  pb.poly([[18, 34], [34, 34], [26, 14]], K('#2a2026'));
  for (let y = 2; y < 20; y++) { const hw = (y - 2) * 0.75; pb.set(Math.round(26 - hw), y, SN); pb.set(Math.round(26 - hw) + 1, y, SN); }
  pb.rect(25, 0, 2, 4, K('#5e4033'));
  pb.outline(INK);
  return done(pb, 26, 34, 'building');
}

/* ------------------------------------------------------ Village dressing */
export function makeFence(R) {
  const pb = new PixBuf(46, 20);
  const w = K('#7a5a40'), wd = K('#5c4230');
  pb.rect(2, 8, 42, 3, w); pb.rect(2, 13, 42, 3, w);
  pb.rect(2, 10, 42, 1, wd); pb.rect(2, 15, 42, 1, wd);
  for (const x of [2, 21, 40]) { pb.rect(x, 3, 4, 17, w); pb.rect(x + 3, 3, 1, 17, wd); pb.rect(x, 2, 4, 2, SN); }
  for (let x = 2; x < 44; x++) if (hash2(x, 5) < 0.7) pb.set(x, 7, SN);
  pb.outline(INK);
  return done(pb, 23, 19, 'fence');
}

export function makeLantern(R) {
  const pb = new PixBuf(14, 44);
  const iron = K('#2b2b33');
  pb.rect(6, 12, 2, 31, iron); pb.rect(4, 40, 6, 3, iron);
  pb.rect(3, 4, 8, 9, iron); pb.rect(4, 5, 6, 7, GLOW); pb.rect(5, 6, 4, 5, K('#fff1b0'));
  pb.poly([[2, 5], [12, 5], [7, 0]], iron);
  pb.rect(3, 1, 8, 2, SN);
  pb.outline(INK);
  return done(pb, 7, 43, 'lamp', { light: { x: 7, y: 8 } });
}

export function makeSnowman(R) {
  const pb = new PixBuf(26, 36);
  pb.ellipse(13, 28, 9, 7, SN); pb.ellipse(13, 18, 7, 5.5, SN); pb.ellipse(13, 10, 5, 4.5, SN);
  for (let y = 0; y < 36; y++) for (let x = 15; x < 26; x++) if (pb.get(x, y) === SN && hash2(x, y) < 0.8) pb.set(x, y, SND);
  pb.set(11, 9, INK); pb.set(15, 9, INK);
  pb.rect(13, 11, 4, 1, K('#e8792a')); pb.set(17, 11, K('#c95f1a'));
  pb.rect(8, 14, 11, 2, K('#c4524a')); pb.rect(16, 16, 3, 5, K('#c4524a'));
  for (const y of [18, 21, 26, 30]) pb.set(13, y, INK);
  pb.thick(6, 17, 1, 12, 1, K('#5e4033')); pb.thick(20, 17, 25, 13, 1, K('#5e4033'));
  pb.rect(9, 4, 9, 2, INK); pb.rect(10, 0, 7, 5, INK);
  pb.outline(INK);
  return done(pb, 13, 35, 'deco');
}

export function makeWell(R) {
  const pb = new PixBuf(36, 40);
  const st = K('#7d8496'), sd = K('#5f6677');
  pb.rect(4, 24, 28, 14, st);
  for (let y = 26; y < 38; y += 4) for (let x = 4; x < 32; x++) if ((x + (y % 8 ? 0 : 4)) % 8 === 0) pb.set(x, y, sd);
  pb.ellipse(18, 24, 14, 4, sd); pb.ellipse(18, 24, 11, 2.6, K('#1a1f2c'));
  pb.rect(6, 6, 3, 18, WOOD.m); pb.rect(27, 6, 3, 18, WOOD.m);
  pb.poly([[1, 9], [35, 9], [18, 0]], SN);
  pb.rect(1, 9, 34, 2, WOOD.d);
  pb.rect(8, 12, 20, 1, WOOD.d);
  pb.rect(16, 13, 5, 5, K('#7a5a40'));
  pb.outline(INK);
  return done(pb, 18, 38, 'building');
}

export function makeWoodpile(R) {
  const pb = new PixBuf(40, 24);
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 5 - row; k++) {
      const x = 6 + k * 7 + row * 3.5, y = 19 - row * 6;
      pb.circle(x, y, 3.4, K('#6e4a34')); pb.circle(x, y, 2.2, K('#c9a27a')); pb.set(Math.round(x), Math.round(y), K('#8a6a4a'));
    }
  for (let x = 8; x < 34; x++) if (hash2(x, 2) < 0.8) { pb.set(x, 6, SN); pb.set(x, 7, SN); }
  pb.outline(INK);
  return done(pb, 20, 23, 'deco');
}

export function makeBarrel() {
  const pb = new PixBuf(16, 20);
  pb.ellipse(8, 11, 6.5, 8, WOOD.m);
  pb.rect(2, 6, 13, 1, K('#3a3a40')); pb.rect(2, 15, 13, 1, K('#3a3a40'));
  pb.ellipse(8, 4, 5.5, 2, SN);
  pb.outline(INK);
  return done(pb, 8, 19, 'deco');
}

export function makeCrate() {
  const pb = new PixBuf(18, 18);
  pb.rect(1, 3, 16, 14, K('#a27a55'));
  pb.rect(1, 3, 16, 2, SN);
  pb.line(2, 5, 16, 16, K('#7a5a40')); pb.line(16, 5, 2, 16, K('#7a5a40'));
  pb.outline(INK);
  return done(pb, 9, 17, 'deco');
}

export function makeSled() {
  const pb = new PixBuf(40, 18);
  pb.rect(4, 5, 30, 6, K('#c4524a')); pb.rect(4, 5, 30, 2, SN);
  pb.line(2, 15, 34, 15, K('#b08a3a')); pb.line(34, 15, 38, 10, K('#b08a3a'));
  for (const x of [8, 18, 28]) pb.rect(x, 11, 2, 4, K('#b08a3a'));
  pb.outline(INK);
  return done(pb, 20, 16, 'deco');
}

export function makeXmasTree(R) {
  const base = makePine(R, 140, 0.55);
  const frames = [];
  const cols = ['#e8433b', '#f0c94e', '#5fa8e8', '#ffffff'];
  for (let f = 0; f < 2; f++) {
    const pb = new PixBuf(base.w, base.h);
    const g = base.img.getContext('2d').getImageData(0, 0, base.w, base.h);
    new Uint32Array(pb.d.buffer).set(new Uint32Array(g.data.buffer));
    const rr = rng(77);
    for (let k = 0; k < 70; k++) {
      const y = Math.floor(14 + rr() * (base.h - 40)), x = Math.floor(rr() * base.w);
      const v = pb.get(x, y);
      if (!v || v === col(PINE.o)) continue;
      const c = cols[(k + f) % cols.length];
      pb.set(x, y, K(c));
      if (k % 3 === 0) pb.set(x + 1, y, K(c));
    }
    const sx = base.ox;
    for (const [dx, dy] of [[0, -2], [-2, 0], [2, 0], [0, 2], [0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) pb.set(sx + dx, 3 + dy, K(f ? '#fff1b0' : '#f0c94e'));
    frames.push(pb.toCanvas());
  }
  return { frames, ox: base.ox, oy: base.oy, w: base.w, h: base.h, kind: 'tree', fps: 2 };
}

/* ---------------------------------------------------- Runes and ruins */
export function makeRuneStone(R) {
  const frames = [];
  const shape = [[4, 43], [16, 43], [17, 12], [13, 2], [6, 3], [3, 13]];
  const strokes = [];
  let x = 10, y = 15;
  for (let k = 0; k < 5; k++) {
    const nx = 7 + Math.floor(R() * 7), ny = y + 3 + Math.floor(R() * 4);
    strokes.push([x, y, nx, ny]);
    x = nx; y = ny;
  }
  strokes.push([10, 15, 10, 34]);
  for (let f = 0; f < 2; f++) {
    const pb = new PixBuf(20, 44);
    pb.poly(shape, K('#7d8496'));
    for (let yy = 0; yy < 44; yy++) for (let xx = 12; xx < 20; xx++) if (pb.get(xx, yy)) pb.set(xx, yy, K('#646b7c'));
    for (const s of strokes) pb.line(s[0], s[1], s[2], s[3], K(f ? '#bff8ff' : '#6fe2f5'));
    for (let xx = 4; xx < 16; xx++) for (let yy = 0; yy < 14; yy++) if (pb.get(xx, yy) && !pb.get(xx, yy - 1)) { pb.set(xx, yy, SN); pb.set(xx, yy + 1, SN); }
    pb.outline(INK);
    frames.push(pb.toCanvas());
  }
  return { frames, ox: 10, oy: 43, w: 20, h: 44, kind: 'deco', fps: 1.5, light: { x: 10, y: 24, cold: true } };
}

export function makeRuinWall(R, w = 64) {
  const H = 48, pb = new PixBuf(w, H);
  const st = K('#8a8f9c'), mo = K('#5f6472'), sl = K('#a3a8b4');
  const tops = [];
  let t = 6 + Math.floor(R() * 10);
  for (let x = 0; x < w; x++) { if (x % 8 === 0) t = Math.max(2, Math.min(34, t + Math.floor((R() - 0.45) * 14))); tops.push(t); }
  for (let x = 0; x < w; x++)
    for (let y = tops[x]; y < H; y++) {
      const row = Math.floor(y / 6), off = row % 2 ? 4 : 0;
      let c = (y % 6 === 0 || (x + off) % 8 === 0) ? mo : st;
      if (c === st && hash2(x, y) < 0.15) c = sl;
      pb.set(x, y, c);
    }
  for (let x = 0; x < w; x++) { pb.set(x, tops[x], SN); pb.set(x, tops[x] + 1, SN); if (hash2(x, 7) < 0.5) pb.set(x, tops[x] + 2, SND); }
  pb.outline(INK);
  return done(pb, w >> 1, H - 1, 'building');
}

export function makePillar(R) {
  const H = 50 + Math.floor(R() * 14), pb = new PixBuf(20, H);
  const st = K('#8a8f9c'), sd = K('#6a6f7c');
  const top = 2 + Math.floor(R() * 8);
  for (let y = top; y < H; y++) for (let x = 3; x < 17; x++) pb.set(x, y, x > 12 ? sd : (x === 5 || x === 9) ? sd : st);
  pb.rect(1, H - 6, 18, 6, st);
  for (let x = 3; x < 17; x++) { const yy = top + Math.round(Math.abs(Math.sin(x * 1.3)) * 4); for (let y = top; y < yy; y++) pb.set(x, y, 0); pb.set(x, yy, SN); pb.set(x, yy + 1, SN); }
  pb.outline(INK);
  return done(pb, 10, H - 1, 'building');
}

/* ------------------------------------------------- Story set-pieces */
export function makeSleighWreck(R) {
  const pb = new PixBuf(84, 46);
  pb.poly([[10, 12], [62, 8], [70, 30], [16, 36]], K('#c4524a'));
  pb.poly([[62, 8], [72, 6], [78, 26], [70, 30]], K('#963a35'));
  pb.line(10, 12, 62, 8, K('#e7c14a')); pb.line(16, 36, 70, 30, K('#e7c14a'));
  pb.thick(8, 40, 74, 34, 2, K('#b08a3a'));
  pb.thick(74, 34, 82, 26, 2, K('#b08a3a'));
  for (let x = 12; x < 66; x++) if (hash2(x, 3) < 0.8) { pb.set(x, 10 - Math.round((x - 12) * 0.07), SN); }
  const pc = ['#2f8f5f', '#e7c14a', '#5fa8e8', '#b04ab0'];
  for (let k = 0; k < 4; k++) {
    const x = 4 + k * 17 + Math.floor(R() * 6), y = 36 + Math.floor(R() * 4);
    pb.rect(x, y, 8, 7, K(pc[k])); pb.rect(x + 3, y, 2, 7, K('#f5f1ea')); pb.rect(x, y + 3, 8, 1, K('#f5f1ea'));
  }
  pb.outline(INK);
  return done(pb, 42, 45, 'building');
}

export function makeMine(R) {
  const W = 110, H = 90, pb = new PixBuf(W, H);
  pb.poly([[0, 89], [8, 40], [30, 12], [62, 4], [90, 18], [106, 50], [109, 89]], K('#7d8496'));
  for (let y = 0; y < H; y++) for (let x = 70; x < W; x++) if (pb.get(x, y)) pb.set(x, y, K('#646b7c'));
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (pb.get(x, y) && !pb.get(x, y - 1)) { for (let k = 0; k < 4; k++) pb.set(x, y + k, k < 3 ? SN : SND); break; }
  pb.rect(36, 44, 40, 46, K('#120f14'));
  pb.rect(32, 40, 6, 50, WOOD.m); pb.rect(74, 40, 6, 50, WOOD.m); pb.rect(30, 38, 52, 6, WOOD.d);
  pb.rect(30, 36, 52, 2, SN);
  pb.outline(INK);
  return done(pb, 55, 89, 'building', { light: { x: 56, y: 60, warm: true } });
}

export function makeSign(R) {
  const pb = new PixBuf(30, 38);
  pb.rect(13, 8, 4, 30, K('#7a5a40')); pb.rect(16, 8, 1, 30, K('#5c4230'));
  pb.poly([[2, 4], [24, 4], [29, 8], [24, 12], [2, 12]], K('#a27a55'));
  pb.poly([[28, 15], [6, 15], [1, 19], [6, 23], [28, 23]], K('#a27a55'));
  for (let k = 0; k < 3; k++) { pb.rect(6 + k * 6, 8, 4, 1, K('#4a3424')); pb.rect(9 + k * 6, 19, 4, 1, K('#4a3424')); }
  pb.rect(2, 3, 23, 2, SN); pb.rect(6, 14, 22, 2, SN);
  pb.outline(INK);
  return done(pb, 15, 37, 'sign');
}

export function makeCampfire() {
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const W = 34, H = 34, cx = 17, pb = new PixBuf(W, H);
    pb.thick(5, 29, 28, 23, 3, K('#5e4033')); pb.thick(5, 23, 28, 29, 3, K('#6e4a34'));
    const fr = rng(100 + f * 7);
    const flame = (c, sc) => {
      for (let y = 0; y < 24 * sc; y++) {
        const t = y / (24 * sc), hw = (1 - t) * 8 * sc + (fr() < 0.4 ? 1 : 0);
        const sway = Math.round(Math.sin(t * 5 + f * 1.7) * 2 * t);
        for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) pb.set(x + sway, 26 - y, c);
      }
    };
    flame(K('#d8432b'), 1); flame(K('#ff8a2a'), 0.72); flame(K('#ffd36b'), 0.42);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI; pb.ellipse(cx + Math.cos(a) * 14, 28 + Math.sin(a) * 4, 3, 2.2, k % 2 ? K('#6f7583') : K('#8a909c')); }
    pb.outline(K('#241a1a'));
    frames.push(pb.toCanvas());
  }
  return { frames, ox: 17, oy: 32, w: 34, h: 34, kind: 'fire', fps: 8 };
}

/* --------------------------------------------------------------- Bridge
   A plank bridge at the angle of its road. hl, hw: half its length and width; dx, dy: the way it runs.
   Returns the deck (lies flat) and its railings in short pieces, so each sorts in front of or behind
   whoever is crossing. Positions are relative to the middle of the bridge. */
export function makeBridge(hl, hw, dx, dy) {
  const ex = Math.ceil(Math.abs(dx) * hl + Math.abs(dy) * hw) + 3, ey = Math.ceil(Math.abs(dy) * hl + Math.abs(dx) * hw) + 3, DROP = 15;
  const W = ex * 2 + 1, H = ey * 2 + 1 + DROP, pb = new PixBuf(W, H);
  const tones = [K('#8a5a3a'), K('#7e5135'), K('#93623f'), K('#74492f')], gap = K('#3e2618'), worn = K('#a5744d'), wornD = K('#966844');
  const beam = K('#5c3a27'), beamD = K('#3a2418'), beamL = K('#6e4a32'), nail = K('#2e1c12'), shade = K('#0b1a30', 120), foam = K('#cfe5f4');
  const uv = (x, y) => { const px = x - ex, py = y - ey; return [px * dx + py * dy, -px * dy + py * dx]; };
  const deckAt = (x, y) => { const [u, v] = uv(x, y); return Math.abs(u) <= hl && Math.abs(v) <= hw; };
  // underneath, along whichever edge faces us: a shadow on the water, piles, and the side beam
  for (let x = 0; x < W; x++) {
    let low = -1;
    for (let y = H - 1 - DROP; y >= 0; y--) if (deckAt(x, y)) { low = y; break; }
    if (low < 0) continue;
    const [u, v] = uv(x, low);
    if (Math.abs(v) < hw - 2.5 || Math.abs(u) > hl - 16) continue; // (the ends rest on the bank)
    if (Math.abs(u) < hl - 24) for (let k = 7; k < 13; k++) pb.set(x, low + k, shade);
    const along = ((Math.round(u) % 26) + 26) % 26;
    if (along < 5 && Math.abs(u) < hl - 22) { for (let k = 6; k < 12; k++) pb.set(x, low + k, along === 0 || along === 4 ? beamD : beam); pb.set(x, low + 12, foam); }
    for (let k = 1; k <= 6; k++) pb.set(x, low + k, k === 1 ? beamL : k > 5 ? beamD : beam);
  }
  // the deck: planks laid across, paler down the middle where everyone walks, snow caught at the edges
  for (let y = 0; y < H - DROP; y++) for (let x = 0; x < W; x++) {
    if (!deckAt(x, y)) continue;
    const [u, v] = uv(x, y), pl = Math.floor((u + 400) / 7), at = u + 400 - pl * 7, av = Math.abs(v), h = hash2(x + 31, y + 17);
    let c = tones[Math.floor(hash2(pl, 5) * 4)];
    if (av < 13 + hash2(pl, 9) * 5) c = hash2(pl, 7) < 0.5 ? worn : wornD;
    if (at < 1) c = gap;
    else if (av > hw - 3) c = av > hw - 1.2 ? beamD : beam;
    else if (Math.abs(av - (hw - 7)) < 0.6 && Math.abs(at - 3.5) < 0.6) c = nail;
    else if (h < 0.03 + clamp01((av - 14) / 12) * 0.5 * (0.4 + hash2(pl, 3))) c = h < 0.02 ? SNL : SN;
    if (Math.abs(u) > hl - 3) c = h < 0.55 ? SN : beam; // drifted snow where it meets the bank
    pb.set(x, y, c);
  }
  // railings: posts with snowy caps and two rails between them
  const rails = [], n = Math.max(2, Math.round((hl * 2 - 6) / 20)), step = (hl * 2 - 6) / n, RH = 13;
  for (const side of [-1, 1]) {
    const at = (k) => { const u = -hl + 3 + k * step, v = (hw - 1) * side; return [Math.round(u * dx - v * dy), Math.round(u * dy + v * dx)]; };
    for (let k = 0; k <= n; k++) {
      const [ax, ay] = at(k), [bx, by] = k < n ? at(k + 1) : [ax, ay];
      const x0 = Math.min(ax, bx) - 3, y0 = Math.min(ay, by) - RH - 3, r = new PixBuf(Math.abs(bx - ax) + 7, Math.abs(by - ay) + RH + 6);
      const line = (up, c, w) => { for (let q = 0; q < w; q++) r.line(ax - x0, ay - y0 - up + q, bx - x0, by - y0 - up + q, c); };
      if (k < n) {
        line(5, beamD, 2); line(10, beamD, 3); line(10, beamL, 2); line(11, SN, 1);
        if (Math.abs(bx - ax) < 3) { const top = Math.min(ay, by) - y0 - 11, low = Math.max(ay, by) - y0 - 9; r.rect(ax - x0 - 2, top, 5, low - top, INK); r.rect(ax - x0 - 1, top, 3, low - top, beamL); r.rect(ax - x0 - 1, top, 1, low - top, SN); } // seen end-on
      }
      r.rect(ax - x0 - 2, ay - y0 - RH, 5, RH + 2, INK); r.rect(ax - x0 - 1, ay - y0 - RH + 1, 3, RH, beamL); r.rect(ax - x0 + 1, ay - y0 - RH + 1, 1, RH, beam);
      r.rect(ax - x0 - 2, ay - y0 - RH - 1, 5, 2, SN); r.rect(ax - x0 - 1, ay - y0 - RH - 2, 3, 1, SNL);
      const base = Math.max(ay, k < n ? by : ay);
      rails.push({ img: r.toCanvas(), x: ax, y: base, ox: ax - x0, oy: base - y0 });
    }
  }
  return { deck: pb.toCanvas(), ox: ex, oy: ey, rails };
}

/* ------------------------------------------------------- Santa's workshop */
export function makeWorkshop(R) {
  const W = 172, H = 240, cx = W >> 1, pb = new PixBuf(W, H);
  const C = {
    w: K('#9c4a3d'), wd: K('#7b372f'), wl: K('#b55c4b'), rf: K('#3e5b49'), rfd: K('#2c4436'),
    fr: K('#eadcc3'), dk: K('#231a2a'), dr: K('#2f5d3f'), drd: K('#244832'), wr: K('#3b7a48'), rb: K('#d8433b'),
    br: K('#8a5a4a'), brd: K('#6c4337'), sh: K('#6b4a36'),
  };
  const bx0 = 18, bx1 = 153, by0 = 80, by1 = 232;
  pb.rect(122, 14, 16, 54, C.br);
  for (let y = 16; y < 68; y += 5) for (let x = 122; x < 138; x++) if ((x + (y % 10 ? 0 : 3)) % 7 === 0) pb.set(x, y, C.brd);
  pb.rect(120, 11, 20, 5, SN);
  pb.rect(bx0, by0, bx1 - bx0 + 1, by1 - by0 + 1, C.w);
  for (let y = by0 + 4; y <= by1; y += 7) for (let x = bx0; x <= bx1; x++) pb.set(x, y, C.wd);
  for (let y = by0; y <= by1; y++) { pb.set(bx0 + 1, y, C.wl); pb.set(bx0 + 2, y, C.wl); pb.set(bx1 - 1, y, C.wd); }
  const ry0 = 6, ry1 = by0 + 6;
  for (let y = ry0; y <= ry1; y++) {
    const t = (y - ry0) / (ry1 - ry0), hw = 4 + t * (cx - bx0 + 10 - 4);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const e = Math.min(x - (cx - hw), cx + hw - x);
      let c = x > cx ? C.rfd : C.rf;
      if (e < 6 || y > ry1 - 4) c = SN; else if (e < 7) c = SND;
      pb.set(x, y, c);
    }
  }
  for (let x = bx0 - 10; x < bx1 + 10; x += 6) { pb.set(x, ry1 + 1, K('#d8eeff')); pb.set(x, ry1 + 2, K('#a9cfee')); }
  // the open fifth-story window
  const gx = cx - 12, gy = 34;
  pb.rect(gx - 10, gy, 9, 24, C.sh); pb.rect(gx + 25, gy, 9, 24, C.sh);
  pb.rect(gx, gy, 24, 24, C.fr); pb.rect(gx + 3, gy + 3, 18, 18, C.dk);
  pb.rect(gx + 3, gy + 3, 5, 18, C.rb); pb.rect(gx + 8, gy + 3, 1, 12, C.rb);
  pb.rect(gx - 1, gy + 23, 26, 3, SN);
  const windows = [];
  [by0 + 8, by0 + 46, by0 + 84, by0 + 122].forEach((fy, fi) => {
    const xs = fi === 3 ? [34, 118] : [34, 76, 118];
    for (const wx of xs) {
      pb.rect(wx, fy, 21, 23, C.fr); pb.rect(wx + 3, fy + 3, 15, 17, GLOW); pb.rect(wx + 3, fy + 13, 15, 7, GLOWD);
      pb.rect(wx + 10, fy + 3, 1, 17, C.fr); pb.rect(wx + 3, fy + 10, 15, 1, C.fr);
      pb.rect(wx - 1, fy + 22, 23, 3, SN);
      windows.push({ x: wx + 10, y: fy + 11 });
    }
  });
  const dx0 = cx - 14, dy0 = by1 - 38;
  pb.rect(dx0 - 3, dy0 - 3, 34, 42, C.fr); pb.rect(dx0, dy0, 28, 39, C.dr); pb.rect(dx0 + 14, dy0, 1, 39, C.drd);
  pb.circle(cx, dy0 + 11, 7, C.wr); pb.circle(cx, dy0 + 11, 3.5, C.dr); pb.rect(cx - 2, dy0 + 17, 4, 3, C.rb);
  for (let x = 4; x < W - 4; x++) {
    if (x >= dx0 - 3 && x < dx0 + 31) continue;
    const hh = 4 + Math.round(2.5 * Math.sin(x * 0.17) + 2 * Math.sin(x * 0.05 + 1));
    for (let y = H - 1 - hh; y < H; y++) pb.set(x, y, y > H - 3 ? SND : SN);
  }
  pb.outline(INK);
  return done(pb, cx, H - 2, 'building', { windows, smoke: { x: 130, y: 8 } });
}

/* -------------------------------------------------------- Krampus' ice cave */
export function makeCave(R) {
  const W = 384, H = 262, cx = W >> 1, pb = new PixBuf(W, H);
  const C = {
    o: K('#262a31'), g: K('#a6a6ab'), gs: K('#8b8b93'), gl: K('#bcbcc2'), cr: K('#74747d'),
    i: K('#8ec5f0'), id: K('#5b94cd'), il: K('#d8eeff'), dk: K('#141c29'), dk2: K('#0a0f18'),
    fr: K('#b9e3ff'), frd: K('#7fb6e0'), au: K('#c9a54a'), au2: K('#7a5c1c'),
  };
  const topHW = 100, botHW = 184, top0 = 22;
  const topY = new Array(W).fill(H);
  for (let x = 0; x < W; x++) {
    const dx = Math.abs(x - cx);
    if (dx <= topHW) topY[x] = top0 + Math.round(12 * (dx / topHW) ** 2 + (R() < 0.25 ? 1 : 0));
    else if (dx <= botHW) topY[x] = top0 + 12 + Math.round(((dx - topHW) / (botHW - topHW)) ** 0.7 * (H - top0 - 12));
  }
  for (let x = 0; x < W; x++) for (let y = topY[x]; y < H; y++) { const dx = x - cx; pb.set(x, y, dx > botHW * 0.3 ? C.gs : dx < -botHW * 0.45 ? C.gl : C.g); }
  for (let k = 0; k < 22; k++) {
    let x = cx + Math.round((R() - 0.5) * 320), y = topY[Math.max(0, Math.min(W - 1, x))] + 8 + R() * 100;
    const len = 10 + R() * 40;
    for (let s = 0; s < len; s++) { if (pb.get(x, y)) pb.set(x, y, C.cr); y += 1; if (R() < 0.3) x += R() < 0.5 ? -1 : 1; }
  }
  for (let k = 0; k < 11; k++) {
    let x = cx + Math.round((R() - 0.5) * 300);
    if (topY[x] > H - 60) continue;
    const fromBottom = R() < 0.3, len = 40 + R() * 140, wdt = 4 + Math.floor(R() * 4);
    const y0 = fromBottom ? H - len : topY[x] + 1;
    for (let s = 0; s < len; s++) {
      const y = Math.round(y0 + s);
      if (s % 11 === 0 && R() < 0.5) x += R() < 0.5 ? -1 : 1;
      const wNow = Math.max(1, Math.round(wdt * (fromBottom ? s / len + 0.3 : 1 - (s / len) * 0.7)));
      for (let j = 0; j < wNow; j++) {
        const px = x + j - (wNow >> 1);
        if (!pb.get(px, y)) continue;
        pb.set(px, y, j === 0 || j === wNow - 1 ? C.id : C.i);
        if (j === 1 && s < len * 0.5 && R() < 0.5) pb.set(px, y, C.il);
      }
    }
  }
  for (let x = 0; x < W; x++) {
    if (topY[x] >= H) continue;
    const depth = 3 + (Math.abs(x - cx) < topHW ? 1 + (R() < 0.3 ? Math.floor(R() * 4) : 0) : 0);
    for (let y = topY[x]; y < topY[x] + depth; y++) pb.set(x, y, SN);
    if (Math.abs(x - cx) < topHW && x % 6 === 0) { const L = 3 + Math.floor(R() * 6); for (let y = 0; y < L; y++) pb.set(x, topY[x] + depth + y, y < L - 1 ? C.il : C.i); }
  }
  const aW = 50, aH = 118, ay = H - aH, acy = ay + aW;
  for (let y = ay; y < H; y++)
    for (let x = cx - aW; x <= cx + aW; x++) {
      const dx = x - cx, dy = y - acy;
      const inArch = y >= acy ? Math.abs(dx) <= aW : dx * dx + dy * dy <= aW * aW;
      if (!inArch) continue;
      const edge = y >= acy ? aW - Math.abs(dx) : aW - Math.sqrt(dx * dx + dy * dy);
      let c;
      if (edge < 1) c = C.o;
      else if (edge < 6) c = (x + y) % 5 === 0 ? C.il : C.fr;
      else if (edge < 7) c = C.frd;
      else c = y - ay < 36 || (x + y * 3) % 13 === 0 ? C.dk2 : C.dk;
      pb.set(x, y, c);
    }
  for (let y = ay + 8; y < H; y++) pb.set(cx, y, C.dk2);
  const keyholes = [];
  for (let row = 0; row < 2; row++)
    for (let k = 0; k < 3; k++) {
      const kx = cx - 26 + k * 26, ky = H - 64 + row * 28;
      pb.circle(kx, ky, 7, C.au2); pb.circle(kx, ky, 5.5, C.au);
      pb.rect(kx - 1, ky - 2, 2, 2, C.dk2); pb.rect(kx - 1, ky, 2, 4, C.dk2);
      keyholes.push({ x: kx, y: ky });
    }
  pb.outline(C.o);
  return done(pb, cx, H - 1, 'cave', { keyholes });
}

/* ------------------------------------------------- The far roads: new places (2026-12-21) */
const STONE = { m: K('#8a8f9c'), d: K('#5f6472'), l: K('#a3a8b4'), s: K('#6a6f7c') };
const ICE = { m: K('#8ec5f0'), d: K('#5b94cd'), l: K('#d8eeff'), w: K('#ffffff') };
const snowCap = (pb, depth = 3) => {
  for (let x = 0; x < pb.w; x++) for (let y = 0; y < pb.h; y++) {
    if (!pb.get(x, y) || pb.get(x, y - 1)) continue;
    for (let k = 0; k < depth; k++) if (pb.get(x, y + k)) pb.set(x, y + k, k < depth - 1 ? SN : SND);
    break;
  }
};

// a snow-block dome with a low tunnel entrance and firelight inside
export function makeIgloo(R) {
  const W = 66, H = 42, pb = new PixBuf(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - 33) / 32, dy = (y - 41) / 38;
    if (dx * dx + dy * dy <= 1) {
      const row = Math.floor((41 - y) / 6), off = row % 2 ? 5 : 0;
      let c = (41 - y) % 6 === 0 || (x + off) % 10 === 0 ? SND : SN;
      if (x > 44 && c === SN) c = K('#dde6f1');
      pb.set(x, y, c);
    }
  }
  // tunnel
  pb.rect(8, 28, 20, 14, SN); pb.rect(8, 28, 20, 1, SND);
  for (let x = 8; x < 28; x += 6) pb.rect(x, 28, 1, 14, SND);
  pb.ellipse(14, 38, 5, 6, K('#e9a83f')); pb.ellipse(14, 39, 3, 4, K('#ffd677'));
  pb.rect(8, 41, 13, 1, K('#c9d6e6'));
  pb.outline(INK);
  return done(pb, 33, 41, 'building', { light: { x: 14, y: 36 } });
}

// a rocky hill with a dark cavern mouth, icicles and glowing ice crystals
export function makeCavern(R) {
  const W = 150, H = 104, pb = new PixBuf(W, H);
  pb.poly([[0, 103], [10, 56], [34, 22], [70, 8], [104, 16], [132, 44], [149, 103]], STONE.m);
  for (let y = 0; y < H; y++) for (let x = 96; x < W; x++) if (pb.get(x, y)) pb.set(x, y, STONE.d);
  for (let k = 0; k < 40; k++) { const x = 10 + Math.floor(R() * 130), y = 30 + Math.floor(R() * 70); if (pb.get(x, y)) pb.rect(x, y, 3 + Math.floor(R() * 5), 1, STONE.s); }
  snowCap(pb, 5);
  // the mouth
  pb.ellipse(72, 103, 30, 40, K('#0b0e18'));
  pb.ellipse(72, 103, 22, 32, K('#06080f'));
  for (let x = 46; x < 98; x += 4 + Math.floor(R() * 3)) { const len = 4 + Math.floor(R() * 9); for (let k = 0; k < len; k++) { const y = 64 + Math.round(Math.abs(x - 72) * 0.5) + k; if (y < 103) pb.set(x, y, k > len - 3 ? ICE.w : ICE.m); } }
  // crystals at the feet
  for (const [cx, h] of [[34, 16], [40, 10], [108, 18], [116, 11], [101, 9]]) {
    pb.poly([[cx - 3, 103], [cx, 103 - h], [cx + 3, 103]], ICE.m);
    pb.line(cx, 102, cx, 104 - h, ICE.l);
  }
  pb.outline(INK);
  return done(pb, 75, 103, 'building', { light: { x: 72, y: 84, cold: true } });
}

export function makeCrystals(R) {
  const frames = [];
  const shards = [];
  for (let k = 0; k < 5; k++) shards.push([5 + Math.floor(R() * 16), 10 + Math.floor(R() * 18), 2 + Math.floor(R() * 2)]);
  for (let f = 0; f < 2; f++) {
    const pb = new PixBuf(26, 32);
    for (const [x, h, w] of shards) {
      pb.poly([[x - w, 31], [x - w, 31 - h + 4], [x, 31 - h], [x + w, 31 - h + 4], [x + w, 31]], ICE.m);
      for (let y = 31 - h + 3; y < 31; y++) pb.set(x + w - 1, y, ICE.d);
      pb.line(x - w + 1, 30, x - w + 1, 33 - h, f ? ICE.w : ICE.l);
    }
    pb.rect(2, 29, 22, 3, SN);
    pb.outline(INK);
    frames.push(pb.toCanvas());
  }
  return { frames, ox: 13, oy: 31, w: 26, h: 32, kind: 'deco', fps: 1.2, light: { x: 13, y: 18, cold: true } };
}

// a giant pine felled by the storm, roots in the air
export function makeFallenTree(R) {
  const L = 168, H = 46, pb = new PixBuf(L, H);
  const bark = K('#6e4a34'), barkD = K('#4f3324'), barkL = K('#8a6046');
  // roots (left end)
  pb.circle(18, 24, 17, K('#5a3e2c'));
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; pb.thick(18, 24, 18 + Math.cos(a) * 20, 24 + Math.sin(a) * 19, 2, K('#4a3020')); }
  pb.circle(18, 24, 8, K('#2a1d14'));
  // trunk
  for (let x = 28; x < L - 4; x++) {
    const r = 9 - (x - 28) * 0.035;
    for (let y = Math.round(30 - r); y <= Math.round(30 + r * 0.8); y++) pb.set(x, y, y < 26 ? barkL : y > 34 ? barkD : bark);
    if (x % 9 === 0) pb.rect(x, Math.round(28 - r * 0.4), 4, 1, barkD);
  }
  // broken branch stubs
  for (let x = 50; x < L - 20; x += 22 + Math.floor(R() * 10)) { const up = R() < 0.6; pb.thick(x, 24, x + 8, up ? 10 : 42, 2, barkD); }
  snowCap(pb, 3);
  pb.outline(INK);
  return done(pb, L >> 1, 42, 'building');
}

// a stone watchtower whose wooden lookout has half collapsed
export function makeTower(R) {
  const W = 54, H = 132, pb = new PixBuf(W, H);
  for (let y = 40; y < H; y++) {
    const inset = Math.round((H - y) * 0.06);
    for (let x = 6 + inset; x < 48 - inset; x++) {
      const row = Math.floor(y / 6), off = row % 2 ? 4 : 0;
      let c = y % 6 === 0 || (x + off) % 9 === 0 ? STONE.d : STONE.m;
      if (x > 36 - inset && c === STONE.m) c = STONE.s;
      if (c === STONE.m && hash2(x, y) < 0.12) c = STONE.l;
      pb.set(x, y, c);
    }
  }
  pb.rect(21, 108, 12, 24, K('#120f14')); pb.rect(21, 107, 12, 2, STONE.d);
  pb.rect(23, 70, 6, 8, K('#120f14')); pb.rect(24, 71, 4, 6, K('#ffd677'));
  // the broken lookout
  pb.rect(2, 34, 50, 6, WOOD.d);
  for (let x = 4; x < 50; x += 8) pb.rect(x, 14, 3, 20, WOOD.m);
  pb.rect(2, 12, 30, 4, WOOD.m);
  pb.thick(32, 12, 46, 24, 2, WOOD.d);
  pb.rect(4, 2, 4, 12, WOOD.m);
  snowCap(pb, 3);
  pb.outline(INK);
  return done(pb, 27, H - 1, 'building', { light: { x: 26, y: 74 } });
}

// a tall standing stone carved top to bottom with glowing runes
export function makeObelisk(R) {
  const frames = [], H = 72;
  const runes = [];
  for (let y = 14; y < 62; y += 7) runes.push([7 + Math.floor(R() * 4), y, Math.floor(R() * 4)]);
  for (let f = 0; f < 2; f++) {
    const pb = new PixBuf(22, H);
    pb.poly([[3, H - 1], [19, H - 1], [17, 8], [11, 1], [5, 8]], STONE.m);
    for (let y = 0; y < H; y++) for (let x = 13; x < 22; x++) if (pb.get(x, y)) pb.set(x, y, STONE.s);
    const glow = K(f ? '#bff8ff' : '#6fe2f5');
    for (const [x, y, s] of runes) {
      if (s === 0) { pb.line(x, y, x + 4, y + 4, glow); pb.line(x + 4, y, x, y + 4, glow); }
      else if (s === 1) { pb.line(x + 2, y, x + 2, y + 5, glow); pb.line(x, y + 1, x + 4, y + 1, glow); }
      else if (s === 2) { pb.line(x, y, x + 4, y + 2, glow); pb.line(x + 4, y + 2, x, y + 5, glow); }
      else { pb.rect(x, y, 4, 1, glow); pb.line(x + 2, y, x + 2, y + 5, glow); pb.rect(x, y + 5, 4, 1, glow); }
    }
    snowCap(pb, 3);
    pb.outline(INK);
    frames.push(pb.toCanvas());
  }
  return { frames, ox: 11, oy: H - 1, w: 22, h: H, kind: 'deco', fps: 1.1, light: { x: 11, y: 36, cold: true } };
}

// a flat rune altar with a glowing ring carved into it
export function makeAltar(R) {
  const frames = [];
  for (let f = 0; f < 2; f++) {
    const pb = new PixBuf(64, 34);
    pb.rect(4, 14, 56, 18, STONE.s); pb.rect(4, 10, 56, 6, STONE.m); pb.rect(8, 6, 48, 6, STONE.l);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; pb.set(32 + Math.round(Math.cos(a) * 18), 9 + Math.round(Math.sin(a) * 3), K(f ? '#bff8ff' : '#6fe2f5')); }
    for (let k = 0; k < 6; k++) { const x = 10 + k * 9; pb.rect(x, 20, 3, 1, K(f ? '#6fe2f5' : '#3f9fbf')); pb.rect(x + 1, 19, 1, 3, K(f ? '#6fe2f5' : '#3f9fbf')); }
    pb.rect(8, 6, 48, 1, SN);
    pb.outline(INK);
    frames.push(pb.toCanvas());
  }
  return { frames, ox: 32, oy: 33, w: 64, h: 34, kind: 'deco', fps: 1, light: { x: 32, y: 10, cold: true } };
}

// a cliff with a waterfall frozen mid-fall
export function makeFrozenFalls(R) {
  const W = 170, H = 140, pb = new PixBuf(W, H);
  pb.poly([[0, 139], [4, 40], [26, 14], [60, 6], [110, 4], [146, 16], [166, 44], [169, 139]], STONE.m);
  for (let y = 0; y < H; y++) for (let x = 120; x < W; x++) if (pb.get(x, y)) pb.set(x, y, STONE.d);
  for (let k = 0; k < 60; k++) { const x = 6 + Math.floor(R() * 158), y = 24 + Math.floor(R() * 112); if (pb.get(x, y)) pb.rect(x, y, 4 + Math.floor(R() * 8), 1, STONE.s); }
  snowCap(pb, 6);
  // the frozen fall: a wide ribbon of ice, streaked and bulging at the foot
  for (let y = 10; y < H; y++) {
    const w = 16 + Math.round(Math.sin(y * 0.08) * 3) + (y > 110 ? Math.round((y - 110) * 0.7) : 0);
    for (let x = 85 - w; x < 85 + w; x++) {
      const s = (x * 7 + Math.floor(y / 3)) % 11;
      pb.set(x, y, s === 0 ? ICE.w : s < 3 ? ICE.l : s < 8 ? ICE.m : ICE.d);
    }
  }
  for (let x = 60; x < 112; x += 3) { const len = 4 + ((x * 13) % 9); for (let k = 0; k < len; k++) pb.set(x, 12 + k, ICE.l); }
  pb.outline(INK);
  return done(pb, 85, H - 1, 'building', { light: { x: 85, y: 110, cold: true } });
}

// a small stone chapel with a bell tower and warm windows
export function makeChapel(R) {
  const W = 104, H = 112, pb = new PixBuf(W, H);
  const wallC = K('#b7aa98'), wallD = K('#948675'), roof = K('#5b3a3a'), roofD = K('#432a2a');
  pb.rect(10, 56, 70, 55, wallC); pb.rect(62, 56, 18, 55, wallD);
  for (let y = 58; y < 110; y += 7) for (let x = 10 + ((y / 7) % 2) * 5; x < 80; x += 10) pb.rect(x, y, 1, 6, wallD);
  pb.poly([[4, 58], [45, 30], [86, 58]], roof); pb.poly([[45, 30], [86, 58], [70, 58]], roofD);
  // bell tower
  pb.rect(78, 20, 20, 91, wallC); pb.rect(92, 20, 6, 91, wallD);
  pb.poly([[74, 22], [88, 2], [102, 22]], roof);
  pb.rect(83, 30, 10, 12, K('#1a1418')); pb.circle(88, 37, 3, K('#e7c14a'));
  // door and windows
  pb.rect(36, 84, 16, 27, K('#5c3a27')); pb.rect(43, 84, 1, 27, K('#3a2418')); pb.ellipse(44, 84, 8, 5, K('#5c3a27'));
  const wins = [];
  for (const x of [18, 60]) { pb.rect(x, 70, 8, 14, FRAME); pb.rect(x + 1, 71, 6, 12, GLOW); pb.rect(x + 1, 77, 6, 1, FRAME); wins.push({ x: x + 4, y: 77 }); }
  pb.rect(84, 60, 8, 12, FRAME); pb.rect(85, 61, 6, 10, GLOWD); wins.push({ x: 88, y: 66 });
  snowCap(pb, 4);
  pb.outline(INK);
  return done(pb, 52, H - 1, 'building', { windows: wins });
}

/* ------------------------------------------------------- lore: boards, posts and keepsakes */
// A village noticeboard under a little bark roof, papers pinned all over it.
export function makeNoticeboard() {
  const pb = new PixBuf(36, 42);
  pb.rect(4, 14, 3, 28, WOOD.d); pb.rect(29, 14, 3, 28, WOOD.d);
  pb.rect(3, 13, 30, 20, WOOD.board); pb.rect(3, 13, 30, 1, WOOD.hl); pb.rect(3, 32, 30, 1, WOOD.boardD);
  pb.poly([[0, 13], [18, 4], [36, 13]], WOOD.m); pb.rect(1, 11, 34, 2, WOOD.d); pb.poly([[2, 11], [18, 3], [34, 11]], SN);
  const paper = K('#efe6d2'), ink = K('#8a7a66');
  for (const [x, y, w, h] of [[6, 16, 8, 10], [16, 15, 7, 7], [24, 17, 7, 11], [15, 24, 8, 7]]) {
    pb.rect(x, y, w, h, paper);
    for (let k = 2; k < h - 1; k += 2) pb.rect(x + 1, y + k, w - 2 - (k % 3), 1, ink);
    pb.set(x + (w >> 1), y, K('#c4342e'));
  }
  pb.outline(INK);
  return done(pb, 18, 41, 'sign');
}
// A carved post: notches, marks and arrows cut all over it.
export function makeCarvedPost() {
  const pb = new PixBuf(14, 40);
  pb.rect(3, 4, 8, 36, WOOD.m); pb.rect(3, 4, 2, 36, WOOD.hl); pb.rect(9, 4, 2, 36, WOOD.d);
  pb.ellipse(7, 4, 4, 2, WOOD.end); pb.rect(3, 1, 8, 3, SN);
  for (let y = 8; y < 36; y += 3) pb.rect(5 + (y % 2), y, 3 + (y % 3 === 0 ? 1 : 0), 1, WOOD.d);
  pb.outline(INK);
  return done(pb, 7, 39, 'sign');
}
// Small things left behind in the snow.
export function makeKeepsake(kind) {
  const pb = new PixBuf(16, 16);
  if (kind === 'mitten') { pb.rect(4, 6, 7, 7, K('#c4342e')); pb.circle(12, 8, 2, K('#c4342e')); pb.rect(4, 12, 7, 2, K('#efe6d2')); pb.rect(5, 8, 5, 1, K('#e06a5a')); }
  else if (kind === 'reindeer') { const W = K('#a87048'); pb.rect(4, 8, 7, 3, W); pb.rect(4, 11, 1, 3, W); pb.rect(9, 11, 1, 3, W); pb.rect(10, 5, 2, 4, W); pb.rect(11, 4, 3, 2, W); pb.line(11, 3, 9, 1, WOOD.d); pb.line(12, 3, 14, 1, WOOD.d); pb.set(13, 5, INK); }
  else if (kind === 'tin') { pb.rect(3, 6, 10, 8, K('#2d5fc0')); pb.rect(3, 5, 10, 2, K('#5a8ad8')); pb.rect(3, 9, 10, 1, K('#d4a84a')); pb.circle(8, 11, 1.5, K('#d4a84a')); }
  else if (kind === 'runner') { pb.line(1, 12, 14, 10, K('#8a5a3a')); pb.line(1, 13, 14, 11, K('#5c3a27')); pb.line(14, 10, 15, 7, K('#8a5a3a')); for (let x = 2; x < 13; x += 2) pb.set(x, 11 + (x < 8 ? 1 : 0), K('#3a2416')); }
  else if (kind === 'drawing') { pb.rect(7, 6, 1, 10, WOOD.d); pb.rect(2, 1, 12, 9, K('#efe6d2')); pb.rect(3, 2, 10, 3, K('#3a8a6a')); pb.rect(5, 6, 1, 3, INK); pb.rect(10, 7, 1, 2, INK); pb.rect(6, 7, 4, 1, INK); }
  else if (kind === 'skate') { pb.rect(4, 4, 6, 7, K('#efe6d2')); pb.rect(4, 10, 9, 2, K('#efe6d2')); pb.rect(3, 13, 11, 1, K('#a8adb8')); pb.rect(5, 12, 1, 1, K('#a8adb8')); pb.rect(11, 12, 1, 1, K('#a8adb8')); pb.set(6, 6, K('#c4342e')); pb.set(8, 6, K('#c4342e')); }
  pb.rect(1, 14, 14, 2, SN);
  pb.outline(INK);
  return done(pb, 8, 15, 'keepsake');
}

// Tinsel's trading post: a market stall with a striped awning, cookie jars, and Tinsel behind the counter.
export function makeStall() {
  const W = 64, H = 58, pb = new PixBuf(W, H);
  const R = K('#c4342e'), Wt = K('#f5f1ea');
  // posts
  pb.rect(4, 16, 3, 40, WOOD.d); pb.rect(57, 16, 3, 40, WOOD.d);
  // Tinsel the elf, behind the counter
  pb.rect(28, 28, 9, 10, K('#3f7a4a')); pb.circle(32, 25, 4, K('#f2c6a0')); pb.set(31, 25, INK); pb.set(34, 25, INK); pb.set(32, 27, K('#c4342e'));
  pb.poly([[27, 22], [38, 22], [41, 15], [33, 18]], K('#3f7a4a')); pb.circle(41, 15, 1.5, Wt); pb.set(27, 24, K('#f2c6a0')); pb.set(37, 24, K('#f2c6a0'));
  // counter
  pb.rect(2, 38, 60, 6, WOOD.m); pb.rect(2, 38, 60, 1, WOOD.hl); pb.rect(4, 44, 56, 12, WOOD.board);
  for (let x = 6; x < 58; x += 8) pb.rect(x, 45, 1, 11, WOOD.boardD);
  // cookie jars and a little pile of gifts on the counter
  for (const x of [8, 18]) { pb.rect(x, 31, 7, 7, K('#bfe9ff')); pb.rect(x + 1, 29, 5, 2, K('#d4a84a')); pb.circle(x + 3.5, 35, 1.6, K('#b8743a')); }
  pb.rect(44, 33, 7, 5, K('#2d5fc0')); pb.rect(47, 33, 1, 5, K('#f0c94e')); pb.rect(50, 30, 6, 8, K('#3f7a4a')); pb.rect(52, 30, 1, 8, K('#f5f1ea'));
  // striped awning with a scalloped edge, snow on top
  for (let x = 0; x < W; x++) for (let y = 6; y < 16; y++) pb.set(x, y, Math.floor(x / 6) % 2 ? Wt : R);
  for (let x = 0; x < W; x += 6) pb.circle(x + 3, 16, 3, Math.floor(x / 6) % 2 ? Wt : R);
  pb.rect(0, 4, W, 3, SN); pb.rect(3, 3, W - 8, 1, SN);
  // a hanging sign
  pb.rect(22, 0, 20, 5, WOOD.board); pb.rect(26, 1, 12, 1, K('#ffd36b')); pb.rect(28, 3, 8, 1, K('#ffd36b'));
  pb.outline(INK);
  return done(pb, 32, 57, 'building', { light: { x: 32, y: 30 } });
}

// The Yeti's nest: a heap of lost mittens, every colour, collected over many winters.
export function makeMittenHeap() {
  const pb = new PixBuf(64, 30), R = rng(77);
  const cols = ['#c4342e', '#2d5fc0', '#3f7a4a', '#d4a84a', '#8a4ac0', '#e8a0a8', '#efe6d2', '#d8433b', '#5b94cd'];
  pb.ellipse(32, 22, 30, 8, SND); pb.ellipse(32, 20, 26, 7, SN);
  for (let k = 0; k < 46; k++) {
    const x = 6 + Math.floor(R() * 52), y = 8 + Math.floor(R() * 14) + Math.abs(x - 32) * 0.18, c = K(cols[Math.floor(R() * cols.length)]);
    pb.rect(x, y, 4, 4, c); pb.rect(x + (R() < 0.5 ? -1 : 4), y + 1, 1, 2, c);
    pb.rect(x, y + 3, 4, 1, K('#efe6d2'));
  }
  for (let k = 0; k < 20; k++) pb.set(6 + Math.floor(R() * 52), 6 + Math.floor(R() * 18), SNL);
  pb.outline(INK);
  return done(pb, 32, 28, 'deco');
}

// The First Sleigh: small, old, hand-carved, frozen into a block of ice long ago.
export function makeFirstSleigh() {
  const pb = new PixBuf(56, 40);
  const ICE = K('#bfe9ff', 0.55), IC2 = K('#e3f3ff', 0.7), WD = K('#5c3a27'), WL = K('#8a5a3a');
  // a lumpy, half-buried block of old ice
  pb.ellipse(28, 23, 26, 14, ICE); pb.ellipse(20, 17, 14, 9, ICE); pb.ellipse(38, 19, 13, 8, ICE);
  pb.line(8, 30, 26, 10, IC2); pb.line(22, 34, 44, 12, IC2);
  // the runners curl up at the front
  pb.thick(8, 31, 44, 31, 2, WD); pb.thick(44, 31, 48, 24, 2, WD); pb.circle(47, 22, 2, WD);
  for (const x of [12, 22, 32, 40]) pb.rect(x, 26, 2, 5, WD);
  // the body: plain boards, a faded red bench, a little carved star
  pb.rect(10, 16, 32, 10, WL); pb.rect(10, 16, 32, 2, K('#a87048'));
  pb.rect(8, 10, 6, 16, WL); pb.rect(14, 18, 14, 4, K('#9a3a34'));
  pb.set(34, 20, K('#ffd36b')); pb.set(33, 21, K('#ffd36b')); pb.set(35, 21, K('#ffd36b')); pb.set(34, 22, K('#ffd36b')); pb.set(34, 21, K('#fff1b0'));
  pb.ellipse(20, 9, 12, 3, SN); pb.ellipse(37, 12, 10, 3, SN); pb.ellipse(28, 36, 27, 3, SND);
  pb.outline(K('#5a7a9a'));
  return done(pb, 28, 38, 'big');
}

// A little stone at the edge of the wishing pond, worn smooth by many hands.
export function makeWishStone() {
  const pb = new PixBuf(22, 26);
  pb.ellipse(11, 16, 8, 9, K('#8a93a6')); pb.ellipse(9, 13, 5, 6, K('#a8b0c0'));
  pb.rect(4, 6, 14, 3, SN);
  pb.set(10, 15, K('#ffd36b')); pb.set(11, 14, K('#ffd36b')); pb.set(12, 15, K('#ffd36b')); pb.set(11, 16, K('#ffd36b')); pb.set(11, 15, K('#fff1b0'));
  pb.rect(3, 23, 16, 3, SND);
  pb.outline(INK);
  return done(pb, 11, 25, 'deco');
}

/* ------------------------------------------------------------ Peter's house */
// A house like the village huts, but dark: no fire, no lamps, nobody home.
export function makeDarkHut(R, w) {
  const hut = makeHut(R, w), c = document.createElement('canvas');
  c.width = hut.img.width; c.height = hut.img.height;
  const g = c.getContext('2d'); g.drawImage(hut.img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i] === 0xff && p[i + 1] === 0xd6 && p[i + 2] === 0x77) { p[i] = 0x1c; p[i + 1] = 0x24; p[i + 2] = 0x36; }
    else if (p[i] === 0xe9 && p[i + 1] === 0xa8 && p[i + 2] === 0x3f) { p[i] = 0x14; p[i + 1] = 0x1a; p[i + 2] = 0x28; }
  }
  g.putImageData(d, 0, 0);
  return { ...hut, img: c, windows: [], smoke: null, light: null };
}
// a boy's bicycle leaning on its stand, the pedals worn down to bare metal
export function makeOldBike() {
  const pb = new PixBuf(34, 22), F = K('#2d5fc0'), FD = K('#1f3f80'), T = K('#1f1a1c'), M = K('#a8adb8');
  for (const cx of [7, 26]) { for (let a = 0; a < 6.28; a += 0.1) pb.set(Math.round(cx + Math.cos(a) * 5.5), Math.round(15 + Math.sin(a) * 5.5), T); pb.set(cx, 15, M); }
  pb.line(7, 15, 15, 15, F); pb.line(15, 15, 24, 7, F); pb.line(7, 15, 12, 7, F); pb.line(12, 7, 24, 7, F); pb.line(24, 7, 26, 15, FD);
  pb.line(12, 7, 11, 4, F); pb.rect(9, 3, 5, 1, T); // the saddle
  pb.line(24, 7, 25, 3, M); pb.rect(23, 2, 5, 1, T); // handlebars
  pb.rect(14, 14, 3, 3, M); pb.set(15, 18, M); // the crank, with no pedals left on it
  pb.set(13, 9, K('#ffd36b')); pb.set(13, 10, K('#ffd36b')); // a little painted letter
  pb.rect(0, 20, 34, 2, SND);
  pb.outline(INK);
  return done(pb, 17, 21, 'deco');
}
// a straw target, stuck all over with arrows (some in the middle, most not)
export function makeStrawTarget() {
  const pb = new PixBuf(26, 34), S = K('#d8b45a'), SD = K('#b08a3a'), L = K('#6a4028');
  pb.thick(6, 33, 9, 18, 2, L); pb.thick(20, 33, 17, 18, 2, L);
  pb.circle(13, 13, 11, S); for (let k = 0; k < 30; k++) pb.set(4 + ((k * 7) % 18), 4 + ((k * 5) % 18), SD);
  pb.circle(13, 13, 7.5, K('#efe6d2')); pb.circle(13, 13, 5, K('#c4342e')); pb.circle(13, 13, 2.5, K('#ffd36b'));
  pb.rect(2, 3, 22, 2, SN);
  pb.outline(INK);
  for (const [x, y] of [[13, 13], [6, 8], [19, 18], [9, 20], [21, 7]]) { pb.line(x, y, x + 4, y - 2, L); pb.set(x + 4, y - 2, K('#d8433b')); pb.set(x + 5, y - 3, K('#3f7a4a')); }
  return done(pb, 13, 33, 'deco');
}
// two baseball gloves on the porch step: a big one, and a small worn one tucked inside it
export function makeGloves() {
  const pb = new PixBuf(18, 12);
  pb.ellipse(8, 6, 7, 5, K('#6a4022')); pb.ellipse(8, 6, 5.5, 3.6, K('#8a5a30'));
  pb.ellipse(11, 7, 4, 3, K('#a87048')); pb.set(11, 7, K('#5c3a27')); pb.set(10, 8, K('#5c3a27'));
  pb.rect(1, 10, 16, 2, SND);
  pb.outline(INK);
  return done(pb, 9, 11, 'keepsake');
}
