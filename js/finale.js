// The finale: the ice cave, Krampus (drawn live so his many limbs can move),
// Peter's father, Peter's gifts, and the flashback scenes.
import { Boss, ellipseFill, ringDots, shadow } from './bosses.js';
import { hash2 } from './util.js';
import { sfx } from './audio.js';

export const PETER_LETTER = 'Dear Santa, for Christmas, I would like new pedals for my bike, a new baseball glove, and three new arrows for my bow. - sincerely, Peter';

/* ------------------------------------------------------------- pixel helpers */
function line(ctx, x0, y0, x1, y1, w, color) {
  ctx.fillStyle = color;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    ctx.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), Math.max(1, Math.round(w)), Math.max(1, Math.round(w)));
  }
}
function limb(ctx, pts, w, fur, ink) {
  for (let i = 0; i < pts.length - 1; i++) line(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w + 2, ink);
  for (let i = 0; i < pts.length - 1; i++) line(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, fur);
}
function claws(ctx, x, y, ang, color) {
  for (const o of [-0.5, 0, 0.5]) line(ctx, x, y, x + Math.cos(ang + o) * 6, y + Math.sin(ang + o) * 6, 1.4, color);
}

/* ------------------------------------------------------------------ Krampus
   The shadow from Santa's study: a hunched, ribbed silhouette, jagged spines down its back,
   curling horns, burning eyes, and very long two-jointed arms and legs that bend wrong.
   Drawn live (like the opening) so every limb can move. x,y = between its feet. */
export function drawKrampus(ctx, x, y, o) {
  const d = o.dir || 1, t = o.t || 0, K = o.scale || 1.55, white = o.flash;
  const C = white ? '#ffffff' : '#06050b', RIM = white ? '#ffffff' : '#2a2040', RIM2 = white ? '#ffffff' : '#3e3060';
  const pose = o.pose || 'walk', mv = o.moving ? 1 : 0, ph = (o.anim || 0) * 1.1;
  const L = (n) => n * K, A = (a) => (d > 0 ? a : Math.PI - a); // mirror an angle for facing left
  const crouch = pose === 'crouch' ? 12 : pose === 'bound' ? 22 : pose === 'read' ? 4 : 0;
  const hipX = x - d * L(4), hipY = y - L(40) + L(crouch) * 0.5 - (o.lift || 0) - Math.abs(Math.sin(ph)) * L(2) * mv;
  const lean = pose === 'howl' ? -1.35 : pose === 'raise' ? -1.2 : pose === 'swipe' ? -0.35 : pose === 'crouch' || pose === 'bound' ? -0.2 : pose === 'read' ? -0.55 : -0.75;
  const shX = hipX + d * Math.cos(lean) * L(30), shY = hipY + Math.sin(lean) * L(30);
  const seg = (ax, ay, bx, by, w, col) => line(ctx, ax, ay, bx, by, w, col);
  const rim = K >= 0.9; // the faint purple edge only shows at full size
  const limb2 = (ax, ay, a1, l1, a2, l2, w1, w2, claw, far) => {
    const kx = ax + Math.cos(a1) * L(l1), ky = ay + Math.sin(a1) * L(l1), fx = kx + Math.cos(a2) * L(l2), fy = ky + Math.sin(a2) * L(l2);
    if (rim) { seg(ax - 1, ay - 1, kx - 1, ky - 1, L(w1), far ? RIM : RIM2); seg(kx - 1, ky - 1, fx - 1, fy - 1, L(w2), far ? RIM : RIM2); }
    seg(ax, ay, kx, ky, L(w1), C); seg(kx, ky, fx, fy, L(w2), C);
    if (claw && K >= 0.7) for (const dd of [-0.55, 0, 0.55]) seg(fx, fy, fx + Math.cos(a2 + dd) * L(8), fy + Math.sin(a2 + dd) * L(8), 1.5, C);
    return [fx, fy];
  };
  // legs: long and backward-bending; far leg first
  const leg = (side, far) => {
    const p = ph + (side > 0 ? 0 : Math.PI), sw = Math.sin(p) * 0.55 * mv;
    if (pose === 'bound') return limb2(hipX, hipY, A(0.9), 18, A(2.6), 20, far ? 4 : 5, 3, false, far);
    if (pose === 'crouch') return limb2(hipX, hipY, A(0.6 + side * 0.1), 22, A(2.2), 22, far ? 4 : 5, 3, false, far);
    return limb2(hipX, hipY, A(Math.PI / 2 - 0.25 + sw), 22, A(Math.PI / 2 + 0.55 + sw * 0.6), 24, far ? 4 : 5, 3, false, far);
  };
  leg(-1, true);
  // arms: where they reach for each pose (angles are for facing right)
  const swing = Math.sin(ph) * 0.6 * mv;
  const armA = (side) => {
    switch (pose) {
      case 'raise': return [-1.1 - side * 0.25, -1.7 - side * 0.3];
      case 'swipe': return [0.05 + side * 0.25, 0.35 + side * 0.3];
      case 'crouch': return [0.8 + side * 0.15, 1.35];
      case 'howl': return [-2.3 - side * 0.3, -2.8 + side * 0.2];
      case 'read': return side > 0 ? [0.7, -1.9] : [1.2, 0.2];
      case 'bound': return [2.4, 1.9];
      case 'sweep': { const a = t * 18 + (side > 0 ? 0 : Math.PI); return [a, a + 0.5]; }
      default: return [Math.PI / 2 + 0.3 + swing * (side > 0 ? 1 : -1), Math.PI / 2 - 0.2 + swing * 0.5 * (side > 0 ? 1 : -1)];
    }
  };
  { const [a1, a2] = armA(-1); limb2(shX - d * 2, shY + 2, A(a1), 22, A(a2), 24, 3, 2, true, true); }
  // the body: a hunched, ribbed torso with jagged spines down the back
  if (rim) seg(hipX - 1, hipY - 1, shX - 1, shY - 1, L(11) + 2, RIM2);
  seg(hipX, hipY, shX, shY, L(11), C);
  if (rim) for (let k = 0; k < 5; k++) { const u = 0.2 + k * 0.15, bx = hipX + (shX - hipX) * u, by = hipY + (shY - hipY) * u; seg(bx + d * L(5), by - L(1), bx + d * L(8), by + L(3), 2, RIM); }
  for (let k = 0; k < 7; k++) {
    const u = 0.05 + k * 0.14, bx = hipX + (shX - hipX) * u - d * L(4), by = hipY + (shY - hipY) * u - L(5);
    const tip = [bx - d * L(4 + (k % 2) * 3), by - L(6 + (k % 2) * 3)];
    if (rim) seg(bx, by, tip[0] - 1, tip[1] - 1, 3, RIM); seg(bx, by, tip[0], tip[1], rim ? 2.4 : 1, rim ? C : '#2a2040');
  }
  // head with curling horns (looks up when it howls, down at the letter when it reads)
  const lookUp = pose === 'howl' ? -L(8) : pose === 'read' ? L(4) : 0;
  const hx = shX + d * L(9), hy = shY - L(5) + lookUp;
  if (rim) { ctx.fillStyle = RIM2; ctx.beginPath(); ctx.arc(hx, hy, L(6.5), 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = C; ctx.beginPath(); ctx.arc(hx, hy, L(6), 0, Math.PI * 2); ctx.fill();
  seg(hx, hy + L(2), hx + d * L(9), hy + L(5) + (pose === 'howl' ? -L(4) : 0), L(6), C); // the long snout
  seg(hx - d * L(2), hy - L(4), hx - d * L(7), hy - L(13), L(3), C); seg(hx - d * L(7), hy - L(13), hx - d * L(3), hy - L(19), L(2), C);
  seg(hx + d * L(2), hy - L(5), hx + d * L(1), hy - L(15), L(2), C); seg(hx + d * L(1), hy - L(15), hx + d * L(5), hy - L(20), L(1.3), C);
  if (o.eyes && !white) {
    const flick = Math.floor(t * 3) % 5 ? 1 : 0.6;
    ctx.fillStyle = `rgba(255,60,40,${flick})`; ctx.fillRect(Math.round(hx + d * L(4)), Math.round(hy - L(1)), Math.round(L(2)), Math.round(L(1)) + 1);
    ctx.fillStyle = `rgba(255,140,60,${flick})`; ctx.fillRect(Math.round(hx + d * L(7)), Math.round(hy), 2, 2);
    if (rim) { ctx.fillStyle = 'rgba(255,60,40,0.18)'; ctx.beginPath(); ctx.arc(hx + d * L(5), hy, L(6), 0, Math.PI * 2); ctx.fill(); }
  }
  // near arm, then near leg last
  const [a1, a2] = armA(1);
  const hand = limb2(shX, shY + L(2), A(a1), 22, A(a2), 24, 3.4, 2.4, true, false);
  if (o.letter) {
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(Math.round(hand[0] - 6), Math.round(hand[1] - 9), 12, 9);
    ctx.fillStyle = '#efe6d2'; ctx.fillRect(Math.round(hand[0] - 5), Math.round(hand[1] - 8), 10, 7);
    ctx.fillStyle = '#c94a3a'; ctx.fillRect(Math.round(hand[0] - 1), Math.round(hand[1] - 5), 2, 2);
  }
  leg(1, false);
}

/* ------------------------------------------------- Peter's father, and the gifts */
export function drawFather(ctx, x, y, t, alpha = 1, d = 1) {
  ctx.globalAlpha = alpha;
  x = Math.round(x); y = Math.round(y);
  ellipseFill(ctx, x, y, 16, 3, 'rgba(20,30,70,0.35)');
  // kneeling on one knee, in profile, head bowed, facing direction d
  const R = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(d > 0 ? x + dx : x - dx - w, y + dy, w, h); };
  const ink = '#1a1218', coat = '#6a4e3a', coatD = '#4e3828', coatL = '#8a6a50', pants = '#3a3a46', boot = '#2a2018';
  const skin = '#e8b892', skinD = '#c99470', hair = '#3a2a20', scarf = '#2f6f8f', scarfD = '#1f4f6a';
  const breathe = Math.round(Math.sin(t * 1.6) * 0.6);
  // back leg: knee down, shin flat along the ground
  R(-14, -5, 15, 5, ink); R(-13, -4, 13, 3, pants); R(-15, -5, 4, 5, boot);
  // front leg: thigh forward, shin straight down, foot flat
  R(-1, -13, 12, 6, ink); R(0, -12, 10, 4, pants);
  R(7, -9, 5, 9, ink); R(8, -8, 3, 8, pants); R(7, -2, 8, 2, boot);
  // coat, leaning forward a little
  R(-6, -29 + breathe, 13, 19 - breathe, ink); R(-5, -28 + breathe, 11, 17 - breathe, coat);
  R(-5, -28 + breathe, 3, 17 - breathe, coatD); R(4, -26 + breathe, 2, 14, coatL);
  R(-5, -16, 11, 2, coatD); // belt line
  R(-5, -10, 12, 3, ink); R(-4, -10, 10, 2, coat); // coat tail over the thigh
  // scarf
  R(-4, -30 + breathe, 10, 4, scarfD); R(-3, -30 + breathe, 8, 3, scarf); R(-5, -27 + breathe, 3, 7, scarf);
  // head, bowed toward the gifts
  const hy = -39 + breathe;
  R(-1, hy, 11, 11, ink); R(0, hy + 1, 9, 9, skin); R(6, hy + 6, 3, 3, skinD);
  R(0, hy, 9, 3, hair); R(0, hy + 1, 3, 7, hair); R(-1, hy + 2, 2, 5, hair);
  R(6, hy + 4, 1, 1, '#20161a'); R(8, hy + 7, 1, 1, skinD);
  // arm reaching down and forward, hand open
  R(3, -25 + breathe, 5, 12, ink); R(4, -24 + breathe, 3, 10, coat); R(5, -14, 7, 4, ink); R(6, -13, 5, 2, coat);
  R(11, -14, 4, 4, ink); R(12, -13, 3, 2, skin);
  ctx.globalAlpha = 1;
}
export function drawGifts(ctx, x, y, t, n = 3) {
  const bob = Math.round(Math.sin(t * 2) * 2);
  if (n >= 1) { // bicycle pedals
    for (const dx of [-6, 4]) { ctx.fillStyle = '#120c14'; ctx.fillRect(x - 22 + dx, y - 4 + bob, 7, 4); ctx.fillStyle = '#5a5f6b'; ctx.fillRect(x - 21 + dx, y - 3 + bob, 5, 2); }
    ctx.fillStyle = '#c0c6d0'; ctx.fillRect(x - 21, y - 2 + bob, 10, 1);
  }
  if (n >= 2) { // a baseball glove
    ellipseFill(ctx, x, y - 4 + bob, 6, 5, '#3a2014');
    ellipseFill(ctx, x, y - 4 + bob, 5, 4, '#8a5a30');
    ctx.fillStyle = '#c99a5a'; ctx.fillRect(x - 3, y - 8 + bob, 2, 4); ctx.fillRect(x + 1, y - 8 + bob, 2, 4);
    ctx.fillStyle = '#f0e6d0'; ctx.fillRect(x - 4, y - 2 + bob, 8, 1);
  }
  if (n >= 3) { // three arrows, fletched red and green
    for (let k = 0; k < 3; k++) {
      const ax = x + 12 + k * 3, ay = y - 12 + bob;
      line(ctx, ax, ay + 12, ax + 2, ay, 1, '#8a6a4a');
      ctx.fillStyle = '#d8dde6'; ctx.fillRect(ax + 1, ay - 2, 2, 2);
      ctx.fillStyle = k % 2 ? '#2f8f5f' : '#d8433b'; ctx.fillRect(ax - 1, ay + 10, 3, 3);
    }
  }
}

/* ------------------------------------------- flashbacks: warm, faded memories */
function person(ctx, x, y, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x - h * 0.09), Math.round(y - h), Math.round(h * 0.18), Math.round(h * 0.18));
  ctx.fillRect(Math.round(x - h * 0.12), Math.round(y - h * 0.8), Math.round(h * 0.24), Math.round(h * 0.42));
  line(ctx, x - h * 0.06, y - h * 0.4, x - h * 0.12, y, Math.max(1, h * 0.07), color);
  line(ctx, x + h * 0.06, y - h * 0.4, x + h * 0.12, y, Math.max(1, h * 0.07), color);
}
export function drawFlashback(ctx, W, H, kind, t, a) {
  ctx.globalAlpha = a;
  ctx.fillStyle = '#d9b98a'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.7);
  g.addColorStop(0, 'rgba(255,240,210,0)'); g.addColorStop(1, 'rgba(90,60,30,0.75)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const ink = '#5a3e26', cx = W / 2, gy = H * 0.66;
  ctx.fillStyle = '#c9a676'; ctx.fillRect(0, Math.round(gy), W, H - gy);
  if (kind === 'bike') {
    // a long hill; the boy on his bike racing ahead, his father running behind
    for (let x = 0; x < W; x += 2) { const yy = gy - (x / W) * H * 0.18; ctx.fillStyle = '#b8935f'; ctx.fillRect(x, Math.round(yy), 2, Math.round(gy - yy) + 2); }
    const bx = cx + 30 + Math.sin(t * 1.5) * 6, byy = gy - ((cx + 30) / W) * H * 0.18;
    ellipseFill(ctx, bx - 9, byy - 5, 5, 5, ink); ellipseFill(ctx, bx - 9, byy - 5, 3, 3, '#c9a676');
    ellipseFill(ctx, bx + 9, byy - 5, 5, 5, ink); ellipseFill(ctx, bx + 9, byy - 5, 3, 3, '#c9a676');
    line(ctx, bx - 9, byy - 5, bx, byy - 11, 1.5, ink); line(ctx, bx, byy - 11, bx + 9, byy - 5, 1.5, ink); line(ctx, bx, byy - 11, bx + 6, byy - 13, 1.5, ink);
    person(ctx, bx - 1, byy - 9, 16, ink);
    person(ctx, cx - 40, gy - ((cx - 40) / W) * H * 0.18, 34, ink);
  } else if (kind === 'bow') {
    // a straw target, and a boy drawing back a bow while his father watches
    for (const [r, c] of [[16, '#7a2a20'], [12, '#e8d8b0'], [8, '#7a2a20'], [4, '#e8d8b0']]) ellipseFill(ctx, cx + 70, gy - 22, r, r, c);
    line(ctx, cx + 70, gy - 6, cx + 64, gy, 2, ink); line(ctx, cx + 70, gy - 6, cx + 76, gy, 2, ink);
    person(ctx, cx - 30, gy, 20, ink);
    for (let k = -8; k <= 8; k++) ctx.fillRect(Math.round(cx - 22 + Math.cos(k / 6) * 3), Math.round(gy - 13 + k), 2, 1);
    line(ctx, cx - 22, gy - 13, cx + 2 + (Math.sin(t * 3) > 0.8 ? 30 : 0), gy - 13, 1, ink);
    person(ctx, cx - 70, gy, 38, ink);
  } else {
    // summer evening catch: a ball arcing back and forth
    person(ctx, cx - 60, gy, 38, ink);
    person(ctx, cx + 60, gy, 20, ink);
    const u = (Math.sin(t * 1.6) + 1) / 2, ballX = cx - 52 + u * 104, ballY = gy - 30 - Math.sin(u * Math.PI) * 30;
    ellipseFill(ctx, ballX, ballY, 3, 3, '#f5f1ea'); ctx.fillStyle = '#b8433b'; ctx.fillRect(Math.round(ballX) - 1, Math.round(ballY), 2, 1);
    ellipseFill(ctx, cx + 150, gy - 60, 18, 18, 'rgba(255,200,120,0.6)');
  }
  // drifting dust in the light
  for (let k = 0; k < 30; k++) { ctx.fillStyle = 'rgba(255,240,210,0.6)'; ctx.fillRect(Math.round((hash2(k, 1) * W + t * 8 * (k % 3 + 1)) % W), Math.round((hash2(k, 2) * H + Math.sin(t + k) * 6) % H), 1, 1); }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ the cave */
export function buildCave() {
  const W = 960, H = 780, CX = 480, CY = 370, RX = 360, RY = 250;
  const corridor = { x0: CX - 34, x1: CX + 34, y0: CY + RY - 40, y1: H - 24 };
  const floor = document.createElement('canvas');
  floor.width = W; floor.height = H;
  const g = floor.getContext('2d');
  const id = g.createImageData(W, H), px = new Uint32Array(id.data.buffer);
  const C = (h) => { const n = parseInt(h.slice(1), 16); return (255 << 24 | (n & 255) << 16 | ((n >> 8) & 255) << 8 | (n >> 16)) >>> 0; };
  const P = { out: C('#070a12'), wall: C('#152034'), wallL: C('#22324e'), ice: C('#8ec5f0'), floor: C('#2a3a55'), floorL: C('#354966'), floorD: C('#22304a'), crack: C('#6f9fc8'), frost: C('#9fb8d4') };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const e = Math.hypot((x - CX) / RX, (y - CY) / RY), h = hash2(x, y);
      const inCor = x > corridor.x0 && x < corridor.x1 && y > corridor.y0 && y < corridor.y1;
      let c;
      if (e < 0.9 || inCor) {
        const n = hash2(x >> 3, y >> 3);
        c = n > 0.75 ? P.floorL : n < 0.2 ? P.floorD : P.floor;
        if (h < 0.02) c = P.frost;
        if (Math.abs(Math.sin(x * 0.031 + Math.sin(y * 0.05) * 2) * Math.cos(y * 0.027)) < 0.012) c = P.crack;
      } else if (e < 1.02) {
        c = e > 0.97 ? P.wall : (x + y) % 9 === 0 ? P.ice : P.wallL;
      } else c = h < 0.01 ? P.wallL : P.out;
      px[y * W + x] = c;
    }
  g.putImageData(id, 0, 0);
  // torn letters scattered over the floor, piled thickest near the middle
  for (let k = 0; k < 260; k++) {
    const near = k < 130, a = hash2(k, 7) * Math.PI * 2, rr = near ? hash2(k, 9) * 90 : hash2(k, 9) * 300;
    const x = CX + Math.cos(a) * rr, y = CY - 60 + Math.sin(a) * rr * 0.6;
    if (Math.hypot((x - CX) / RX, (y - CY) / RY) > 0.86) continue;
    g.fillStyle = hash2(k, 3) < 0.5 ? '#efe6d2' : '#d8cdb4';
    const w = 3 + Math.floor(hash2(k, 4) * 4), h = 2 + Math.floor(hash2(k, 5) * 3);
    g.fillRect(Math.round(x), Math.round(y), w, h);
    if (w > 4) { g.fillStyle = '#7a8aa8'; g.fillRect(Math.round(x) + 1, Math.round(y) + 1, w - 2, 1); }
  }

  // ice stalagmites around the edge, and a pile of letters in the middle
  const props = [], circles = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.2;
    if (Math.abs(a - Math.PI / 2) < 0.35) continue; // keep the doorway clear
    const x = CX + Math.cos(a) * RX * 0.84, y = CY + Math.sin(a) * RY * 0.84, h = 22 + hash2(k, 11) * 26;
    props.push({ x, y, h, draw(ctx, cx, cy) {
      const sx = Math.round(x - cx), sy = Math.round(y - cy);
      for (let i = 0; i < h; i++) { const w = Math.max(1, Math.round((1 - i / h) * 7)); ctx.fillStyle = i > h - 4 ? '#ffffff' : i % 5 === 0 ? '#5b94cd' : '#8ec5f0'; ctx.fillRect(sx - w, sy - i, w * 2, 1); }
      ctx.fillStyle = '#d8eeff'; ctx.fillRect(sx - 2, sy - Math.round(h * 0.7), 1, Math.round(h * 0.5));
    } });
    circles.push({ x, y: y - 2, r: 7 });
  }
  props.push({ x: CX, y: CY - 50, h: 20, draw(ctx, cx, cy) {
    for (let k = 0; k < 90; k++) {
      const a = hash2(k, 21) * Math.PI * 2, rr = hash2(k, 22) * 30, x = Math.round(CX - cx + Math.cos(a) * rr), y = Math.round(CY - 50 - cy + Math.sin(a) * rr * 0.4 - (30 - rr) * 0.4);
      ctx.fillStyle = hash2(k, 23) < 0.5 ? '#efe6d2' : '#cfc3a8'; ctx.fillRect(x, y, 5, 3);
      ctx.fillStyle = '#7a8aa8'; ctx.fillRect(x + 1, y + 1, 3, 1);
    }
  } });
  // the ice wall that sealed the cave (it melts open once all six keys are used)
  const door = { x: CX, y: corridor.y1 - 62, h: 60, state: 'open', grow: 1, draw(ctx, cx, cy, t) {
    if (door.state === 'open' && door.grow <= 0) return;
    const sx = Math.round(CX - cx), sy = Math.round(door.y - cy), hh = Math.round(56 * door.grow);
    for (let i = 0; i < hh; i++) { ctx.fillStyle = i % 6 === 0 ? '#5b94cd' : (i + Math.floor(t * 4)) % 11 === 0 ? '#ffffff' : '#8ec5f0'; ctx.fillRect(sx - 36, sy - i, 72, 1); }
    ctx.fillStyle = '#d8eeff'; for (let k = 0; k < 6; k++) ctx.fillRect(sx - 30 + k * 12, sy - hh, 2, hh);
  } };
  props.push(door);
  props.sort((a, b) => a.y - b.y);

  const lights = [
    { x: CX, y: CY - 70, r: 90, cold: true },
    ...[0.8, 2.4, 4.0, 5.4].map((a) => ({ x: CX + Math.cos(a) * RX * 0.8, y: CY + Math.sin(a) * RY * 0.8 - 20, r: 70, cold: true })),
    { x: CX, y: corridor.y1 - 30, r: 70, cold: true },
  ];
  const dyn = [];
  let arena = null;
  const inside = (x, y) => Math.hypot((x - CX) / RX, (y - CY) / RY) < 0.86 || (x > corridor.x0 + 6 && x < corridor.x1 - 6 && y > corridor.y0 && y < corridor.y1 - (door.state === 'closed' ? 64 : 4));
  function blockedPoint(x, y) {
    if (!inside(x, y)) return true;
    for (const r of dyn) if (x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) return true;
    for (const q of circles) if (Math.hypot(x - q.x, y - q.y) < q.r) return true;
    return false;
  }
  const zone = { id: 'lair', name: "Krampus' Lair", x: CX, y: CY, r: 400 };
  return {
    cave: true, W, H, CX, CY, RX, RY, door,
    props, fgTrees: [], maxPropH: 80, zones: [zone], dests: [], pois: [], hub: { x: CX, y: CY }, lights, smokes: [], interact: [], encounters: [], trails: [],
    start: { x: CX, y: corridor.y1 - 40 }, pile: { x: CX, y: CY - 40 },
    dyn, setArena(a) { arena = a; }, getArena() { return arena; },
    zone: () => null, zoneAt: () => zone, terrainAt: () => 1, isIce: () => false, isOpen: inside,
    blocked: (x, y) => blockedPoint(x, y),
    hitBox(nx, ny, hw, hh, ox, oy) {
      if (arena && Math.hypot(nx - arena.x, (ny - arena.y) * 1.25) > arena.r) return true;
      return blockedPoint(nx - hw, ny - hh) || blockedPoint(nx + hw, ny - hh) || blockedPoint(nx - hw, ny + 1) || blockedPoint(nx + hw, ny + 1);
    },
    drawGround(ctx, cx, cy, vw, vh) { ctx.fillStyle = '#070a12'; ctx.fillRect(0, 0, vw, vh); ctx.drawImage(floor, -cx, -cy); },
    prefetch() {},
    visibleProps(cx, cy, vw, vh) { return props.filter((p) => p.x > cx - 80 && p.x < cx + vw + 80 && p.y > cy - 20 && p.y < cy + vh + 100).map((p) => ({ ...p, custom: true })); },
  };
}

/* ======================================================================== Krampus
   Phase 1, Grief: two-swipe claw combos (arm raised first), pounces (a red circle marks the
   landing; he's slow to rise after), and a sweep of both long arms all around him (red ring first).
   Phase 2, Rage: torn letters whirl into storms with gaps to slip through, and icicles drop
   from the ceiling (their shadows grow first).
   Phase 3, Despair: the cave goes dark. Pounces come three at a time and his howls send
   shockwaves you must roll through.
   He never dies: when his strength runs out, Santa binds him. */
export class Krampus extends Boss {
  constructor(o) {
    super({ ...o, name: 'Krampus', r: 24 });
    this.krampus = true;
    this.hitRect = { w: 54, h: 88 };
    this.state = 'read'; this.swipeCd = 1; this.pounceCd = 4; this.tailCd = 5; this.stormCd = 3; this.iceCd = 2; this.howlCd = 3; this.graspCd = 2;
    this.chain = 3; this.lift = 0; this.waves = [];
    this.light = { h: 80, r: 50 };
  }
  /* Five phases (the guardians have three): 2 at 80% health, 3 at 60% (a transformation),
     4 at 40%, 5 at 20% (a second transformation). Each adds something, every attack is marked
     first, and each heavy attack leaves him open. */
  common(dt, c, p) {
    this.age += dt;
    this.vulnerable = Math.max(0, this.vulnerable - dt);
    const f = this.hp / this.maxHp, TH = [0.8, 0.6, 0.4, 0.2];
    if (this.phase < 5 && f <= TH[this.phase - 1] && !(this.trans3 > 0)) {
      this.phase++; this.state = 'move'; this.chain = 3;
      if (this.phase === 3 || this.phase === 5) {
        // a transformation: he rises, gathers his grief (untouchable), then bursts
        this.transT = this.trans3 = 4.6; this.pending3 = true; this.vulnerable = 0;
        this.tint3 = this.phase === 5 ? '0,0,0' : '20,4,16';
        sfx('roar'); sfx('charge', 1.5);
        c.groundFx = c.groundFx.filter((g) => g.t > 1e8); this.clearShots(c); this.waves = [];
      } else {
        this.transT = 1.4; sfx('roar'); sfx('phase'); c.shake(8);
        c.ring(this.x, this.originY(), 90, '#ffffff', '#ff3a3a');
      }
    }
    if (this.trans3 > 0) {
      this.trans3 -= dt;
      const u = 1 - this.trans3 / 4.6;
      this.lift3 = Math.min(18, (4.6 - this.trans3) * 8);
      if (this.pending3) this.trans3Fx(c, dt, u);
      if (this.pending3 && this.trans3 <= 1.4) {
        this.pending3 = false; this.blastT = 0;
        sfx('boom', 1.8); sfx('roar'); c.shake(14); c.flash(0.85, this.color3);
        c.ring(this.x, this.y, 150, '#ffffff', `rgb(${this.color3})`);
        c.burst(this.x, this.originY(), ['#ffffff', `rgb(${this.color3})`, '#efe6d2'], 70, 220, 60, 1.2);
        if (p && !p.dead) { const a = Math.atan2(p.y - this.y, p.x - this.x); p.vx += Math.cos(a) * 340; p.vy += Math.sin(a) * 340; }
      }
      if (this.trans3 <= 0) this.lift3 = 0;
    }
    if (this.blastT !== undefined) this.blastT += dt;
    if (this.transT > 0) { this.transT -= dt; return true; }
    return false;
  }
  // torn letters whirl around him while he transforms
  trans3Fx(c, dt, u) {
    if (Math.random() < dt * 45) { const a = Math.random() * 6.28, r = 60 + Math.random() * 80; c.parts.push({ x: this.x + Math.cos(a) * r, y: this.originY() + Math.sin(a) * r * 0.6, vx: -Math.sin(a) * 160, vy: Math.cos(a) * 100, life: 0.7, max: 0.7, c: Math.random() < 0.3 ? '#c94a3a' : '#efe6d2', size: 2, grav: 0 }); }
    if (Math.random() < dt * 4) sfx('swing', 0.3 + u * 0.4);
  }
  // hands of shadow burst up from the snow (each spot is marked first)
  grasp(c, p, n, delay = 0.95) {
    const dmg = Math.round(this.dmg * 0.75);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, rr = k === 0 ? 0 : 30 + Math.random() * 80;
      c.groundFx.push({
        x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr * 0.7, r: 16, t: delay + 0.35, max: delay + 0.35, delay,
        update(dt2, pl, cc, g) {
          if (!g.done && g.t <= 0.35) {
            g.done = true; sfx('crash', 0.4); cc.burst(g.x, g.y - 6, ['#06050b', '#2a2040', '#3e3060'], 10, 80);
            if (Math.hypot(pl.x - g.x, (pl.y - g.y) * 1.3) < g.r + 3) pl.hurt(dmg, g.x, g.y - 20, cc);
          }
        },
        draw(ctx, cx, cy, t, g) {
          const x = Math.round(g.x - cx), y = Math.round(g.y - cy);
          if (!g.done) {
            const u = 1 - (g.t - 0.35) / g.delay;
            ellipseFill(ctx, x, y, g.r * (0.4 + 0.6 * u), 5 * (0.4 + 0.6 * u), `rgba(6,5,11,${0.3 + 0.5 * u})`);
            ringDots(ctx, x, y, g.r, `rgba(255,60,60,${0.35 + 0.55 * u})`, 18, 1, 0.35);
          } else {
            // the claws: up, then gone
            const u = g.t / 0.35;
            for (const o of [-6, 0, 6]) line(ctx, x + o, y, x + o * 1.4, y - 22 * u - 6, 2, '#06050b');
          }
        },
      });
    }
  }
  onHit(raw, opts, c) {
    if (this.state === 'read' || this.bound) return 0;
    raw = super.onHit(raw);
    if (raw > 0 && this.hp - raw <= 1) { this.downed = true; this.stunT = 0; return Math.max(0, this.hp - 1); }
    return raw;
  }
  icicles(c, p, n) {
    const dmg = Math.round(this.dmg * 0.8);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, rr = k === 0 ? 0 : 25 + Math.random() * 70;
      const x = p.x + Math.cos(a) * rr, y = p.y + Math.sin(a) * rr * 0.7;
      c.groundFx.push({
        x, y, r: 15, t: 1.1, max: 1.1,
        update(dt, pl, cc, g) {
          if (!g.done && g.t < 0.08) {
            g.done = true; sfx('shatter', 0.6);
            cc.burst(g.x, g.y - 4, ['#ffffff', '#8ec5f0', '#d8eeff'], 10, 70);
            if (Math.hypot(pl.x - g.x, (pl.y - g.y) * 1.3) < g.r + 3) pl.hurt(dmg, g.x, g.y - 20, cc);
          }
        },
        draw(ctx, cx, cy, t, g) {
          const u = 1 - g.t / g.max;
          ellipseFill(ctx, g.x - cx, g.y - cy, g.r * (0.3 + 0.7 * u), 4 * (0.3 + 0.7 * u), `rgba(10,20,40,${0.25 + 0.4 * u})`);
          ringDots(ctx, g.x - cx, g.y - cy, g.r, `rgba(255,90,60,${0.3 + 0.5 * u})`, 16, 1, 0.35);
          const ix = Math.round(g.x - cx), iy = Math.round(g.y - cy - (1 - u) * 150);
          for (let i = 0; i < 14; i++) { const w = Math.max(1, Math.round((1 - i / 14) * 3)); ctx.fillStyle = i < 3 ? '#ffffff' : '#8ec5f0'; ctx.fillRect(ix - w, iy - 14 + i, w * 2, 1); }
        },
      });
    }
  }
  swipeHit(c, p) {
    sfx('swing', 1.3);
    const d = this.distTo(p), a = Math.atan2(p.y - this.y, p.x - this.x);
    const diff = Math.abs(Math.atan2(Math.sin(a - this.swipeAng), Math.cos(a - this.swipeAng)));
    if (d < 62 && diff < 1.0) p.hurt(this.dmg, this.x, this.y, c);
    this.swipeFlash = 0.15;
  }
  update(dt, p, c) {
    this.swipeFlash = Math.max(0, (this.swipeFlash || 0) - dt);
    if (this.bound || this.state === 'read') { this.age += dt; this.moving = false; return; }
    if (this.downed) {
      this.bound = true; this.state = 'bound'; this.lift = 0; this.vulnerable = 0;
      c.events.push({ type: 'krampusDown' });
      return;
    }
    if (this.common(dt, c, p)) return;
    if (p.dead) return;
    const P = this.phase, d = this.distTo(p), a = Math.atan2(p.y - this.y, p.x - this.x);
    for (const k of ['swipeCd', 'pounceCd', 'tailCd', 'stormCd', 'iceCd', 'howlCd', 'graspCd']) this[k] -= dt;
    if (P >= 2 && this.iceCd <= 0) { this.iceCd = P >= 4 ? 1.8 : 2.6; this.icicles(c, p, P >= 5 ? 6 : P >= 3 ? 4 : 3); }
    if (P >= 3 && this.graspCd <= 0 && this.state !== 'air') {
      this.graspCd = P >= 5 ? 4.5 : 6;
      this.grasp(c, p, P >= 5 ? 7 : 5);
      if (P >= 5) c.later(0.8, () => { if (!this.bound && !this.dead) this.grasp(c, p, 5, 0.85); });
    }
    for (const w of this.waves) {
      w.r += 150 * dt;
      if (!w.hit && Math.abs(Math.hypot(p.x - this.x, (p.y - this.y) * 1.25) - w.r) < 9) w.hit = p.hurt(this.dmg * 0.9, this.x, this.y, c);
    }
    this.waves = this.waves.filter((w) => w.r < 360);
    switch (this.state) {
      case 'swipe1': this.st -= dt; if (this.st <= 0) { this.swipeHit(c, p); this.state = 'swipe2'; this.st = 0.32; this.swipeAng = a; sfx('warn', 0.5); } return;
      case 'swipe2': this.st -= dt; if (this.st <= 0) { this.swipeHit(c, p); if (P >= 4) { this.state = 'swipe3'; this.st = 0.3; this.swipeAng = a; sfx('warn', 0.5); } else { this.state = 'recover'; this.st = 0.75; this.expose(c, 0.75); } } return;
      case 'swipe3': this.st -= dt; if (this.st <= 0) { this.swipeHit(c, p); this.state = 'recover'; this.st = 0.9; this.expose(c, 0.9); } return;
      case 'crouch':
        this.st -= dt;
        if (this.st > 0.2) this.target = [p.x, p.y];
        if (this.st <= 0) { this.state = 'air'; this.st = this.airMax = P >= 4 ? 0.55 : 0.65; this.from = [this.x, this.y]; }
        return;
      case 'air': {
        this.st -= dt;
        const u = 1 - this.st / this.airMax;
        this.x = this.from[0] + (this.target[0] - this.from[0]) * u;
        this.y = this.from[1] + (this.target[1] - this.from[1]) * u;
        this.lift = Math.sin(u * Math.PI) * 60;
        if (this.st <= 0) {
          this.lift = 0; sfx('boom', 1.3); c.shake(8);
          c.ring(this.x, this.y, 58, '#ffffff', '#5b94cd');
          if (this.distTo(p) < 60) p.hurt(this.dmg * 1.5, this.x, this.y, c);
          if (P >= 4 && this.chain > 1) { this.chain--; this.state = 'crouch'; this.st = 0.4; sfx('warn'); }
          else { this.chain = P >= 5 ? 4 : 3; this.state = 'recover'; this.st = 1.5; this.expose(c, 1.5); }
        }
        return;
      }
      case 'tail':
        this.st -= dt;
        if (this.st <= 0) {
          sfx('swing', 1.6); c.shake(5);
          c.ring(this.x, this.y, 86, '#1d1820', '#8ec5f0');
          if (Math.hypot(p.x - this.x, (p.y - this.y) * 1.2) < 88) p.hurt(this.dmg * 1.1, this.x, this.y, c);
          this.state = 'recover'; this.st = 0.8;
        }
        return;
      case 'gather':
        this.st -= dt;
        if (Math.random() < dt * 40) { const aa = Math.random() * 6.28; c.parts.push({ x: this.x + Math.cos(aa) * 90, y: this.y - 30 + Math.sin(aa) * 60, vx: -Math.cos(aa) * 150, vy: -Math.sin(aa) * 100, life: 0.6, max: 0.6, c: '#efe6d2', size: 2, grav: 0 }); }
        if (this.st <= 0) { this.state = 'storm'; this.wavesLeft = P >= 5 ? 5 : P >= 3 ? 4 : 3; this.wt = 0; }
        return;
      case 'storm':
        this.wt -= dt;
        if (this.wt <= 0 && this.wavesLeft > 0) {
          const gap = this.gap;
          for (let i = 0; i < 18; i++) {
            if ((i - gap + 18) % 18 < 4) continue;
            c.shoot({ x: this.x, y: this.y - 34, ang: (i / 18) * Math.PI * 2, speed: 105, dmg: this.dmg * 0.6, team: 'enemy', kind: 'paper', life: 3,
              draw: (ctx, x, y) => { ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x - 3, y - 2, 7, 5); ctx.fillStyle = '#efe6d2'; ctx.fillRect(x - 2, y - 1, 5, 3); ctx.fillStyle = '#7a8aa8'; ctx.fillRect(x - 1, y, 3, 1); } });
          }
          sfx('swing', 0.6);
          this.wavesLeft--; this.wt = 0.6;
          this.gap = P >= 5 ? (this.gap + 2) % 18 : (this.gap + 4 + Math.floor(Math.random() * 6)) % 18; // the last phase spirals
          if (this.wavesLeft > 0) sfx('beep', 0.4);
        }
        if (this.wavesLeft <= 0 && this.wt <= 0) { this.state = 'recover'; this.st = 1.6; this.expose(c, 1.6); }
        return;
      case 'howl':
        this.st -= dt;
        c.shake(2);
        if (this.st <= 0) {
          sfx('roar'); c.shake(9);
          this.waves.push({ r: 14, hit: false });
          c.later(0.55, () => { if (!this.bound) this.waves.push({ r: 14, hit: false }); });
          if (P >= 5) c.later(1.1, () => { if (!this.bound) this.waves.push({ r: 14, hit: false }); });
          this.state = 'recover'; this.st = 1.2; this.expose(c, 1.2);
        }
        return;
      case 'recover': this.st -= dt; if (this.st <= 0) this.state = 'move'; return;
      default: break;
    }
    // choose what to do next
    if (P >= 2 && this.stormCd <= 0) { this.state = 'gather'; this.st = 0.9; this.stormCd = P >= 5 ? 8 : P >= 3 ? 9.5 : 11; this.gap = Math.floor(Math.random() * 18); sfx('warn'); return; }
    if (P >= 4 && this.howlCd <= 0) { this.state = 'howl'; this.st = 0.9; this.howlCd = P >= 5 ? 8 : 10; sfx('warn'); return; }
    if (this.pounceCd <= 0 && d > 70) { this.state = 'crouch'; this.st = P >= 4 ? 0.5 : 0.65; this.target = [p.x, p.y]; this.pounceCd = P >= 4 ? 6 : 5.5; sfx('warn'); return; }
    if (this.tailCd <= 0 && d < 100) { this.state = 'tail'; this.st = P >= 5 ? 0.6 : 0.7; this.tailCd = P >= 4 ? 5.5 : 7; sfx('warn'); return; }
    if (this.swipeCd <= 0 && d < 62) { this.state = 'swipe1'; this.st = 0.45; this.swipeAng = a; this.swipeCd = P >= 4 ? 1.5 : 2.2; sfx('warn'); return; }
    const sp = [0, 64, 74, 84, 92, 100][P];
    this.move(Math.cos(a) * sp, Math.sin(a) * sp, dt, c);
    this.dir = p.x > this.x ? 'right' : 'left';
  }
  draw(ctx, cx, cy, t) {
    const sx = this.x - cx, sy = this.y - cy;
    shadow(ctx, sx, sy, 30);
    this.drawOpen(ctx, cx, cy, t);
    // tells
    if (this.state === 'swipe1' || this.state === 'swipe2' || this.state === 'swipe3') {
      const p = this.state === 'swipe1' ? 1 - this.st / 0.45 : 1 - this.st / (this.state === 'swipe3' ? 0.3 : 0.32);
      for (let i = -10; i <= 10; i++) { const a = this.swipeAng + (i / 10) * 1.0; ctx.fillStyle = `rgba(255,70,50,${0.3 + 0.6 * p})`; ctx.fillRect(Math.round(sx + Math.cos(a) * 58), Math.round(sy - 10 + Math.sin(a) * 40), 3, 3); }
    }
    if (this.state === 'crouch' || this.state === 'air') {
      const [tx, ty] = this.target, u = this.state === 'air' ? 1 - this.st / this.airMax : 0;
      ellipseFill(ctx, tx - cx, ty - cy, 14 + 40 * u, (14 + 40 * u) * 0.5, `rgba(120,20,20,${0.25 + 0.35 * u})`);
      ringDots(ctx, tx - cx, ty - cy, 58, 'rgba(255,70,50,0.75)', 44, 2, 0.5);
    }
    if (this.state === 'tail') ringDots(ctx, sx, sy, 86 * (0.4 + 0.6 * (1 - this.st / 0.7)), 'rgba(255,70,50,0.8)', 64, 2, 0.8);
    if (this.state === 'gather') for (let i = 0; i < 18; i++) {
      if ((i - this.gap + 18) % 18 < 4) continue;
      const a = (i / 18) * Math.PI * 2; ctx.fillStyle = 'rgba(255,90,60,0.85)'; ctx.fillRect(Math.round(sx + Math.cos(a) * 34), Math.round(sy - 34 + Math.sin(a) * 34), 3, 3);
    }
    if (this.state === 'storm' && this.wavesLeft > 0) for (let i = 0; i < 18; i++) {
      if ((i - this.gap + 18) % 18 < 4) continue;
      const a = (i / 18) * Math.PI * 2; ctx.fillStyle = 'rgba(255,170,60,0.7)'; ctx.fillRect(Math.round(sx + Math.cos(a) * 26), Math.round(sy - 34 + Math.sin(a) * 26), 2, 2);
    }
    if (this.state === 'howl') for (let k = 0; k < 3; k++) ringDots(ctx, sx, sy - 30, 20 + ((t * 80 + k * 20) % 60), 'rgba(255,60,60,0.5)', 32);
    for (const w of this.waves) ringDots(ctx, sx, sy, w.r, 'rgba(40,20,50,0.95)', 90, 3, 0.8);
    const pose = this.manAlpha >= 1 ? null : this.bound ? 'bound' : this.state === 'read' ? 'read'
      : this.state === 'swipe1' ? 'raise' : this.swipeFlash > 0 || this.state === 'swipe2' || this.state === 'swipe3' ? 'swipe' : this.state === 'crouch' ? 'crouch'
      : this.state === 'tail' ? 'sweep' : this.state === 'gather' || this.state === 'howl' || this.trans3 > 0 ? 'howl' : 'walk';
    if (pose) {
      ctx.globalAlpha = 1 - (this.manAlpha || 0);
      drawKrampus(ctx, sx + (this.trans3 > 0 ? Math.sin(this.age * 70) * 2 : 0), sy, {
        dir: this.dir === 'right' ? 1 : -1, anim: this.anim, lift: this.lift + (this.lift3 || 0), pose, t, moving: this.moving,
        flash: this.flash > 0 || (this.transT > 0 && Math.floor(this.age * 12) % 2 === 0), eyes: true, letter: this.holdingLetter,
      });
      ctx.globalAlpha = 1;
    }
    // the binding: ribbons of golden light wrapping round and round
    if (this.bound && (this.ribbon || 0) > 0 && !(this.manAlpha >= 1)) {
      const n = Math.floor(this.ribbon * 60);
      for (let i = 0; i < n; i++) {
        const a = i * 0.45 + t * 1.5, yy = sy - 10 - (i / 60) * 40;
        ctx.fillStyle = i % 3 ? '#f0c94e' : '#fff1b0';
        ctx.fillRect(Math.round(sx + Math.cos(a) * 26), Math.round(yy + Math.sin(a) * 6), 2, 2);
      }
    }
    const fd = this.dir === 'right' ? 1 : -1;
    if (this.manAlpha > 0) drawFather(ctx, sx, sy, t, this.manAlpha, fd);
    if (this.giftsGiven) drawGifts(ctx, Math.round(sx + fd * 34), Math.round(sy + 2), t);
  }
}
