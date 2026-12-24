// The grounds of the mini games: the hill of the Sled Race and the dark hamlet of the Lamplighters. (Endless Waves and
// the Boss Challenge use the arenas in land.js.) Everything comes from the match's seed, so all players get the same.
import { rng, vnoise, col } from './util.js';
import { land, FLOOR, TINTS as K } from './land.js';
const { hypot, cos, sin, PI, round, floor, abs, min, max, atan2 } = Math, TAU = PI * 2;

/* ---------------------------------------------------------------- the hill
   It runs from the summit on the left down to the village on the right. A point on it is told by x and by v, how far it is
   to one side of the middle (down the screen is positive). */
export const START_X = 620;
const GROOVE = col('#dbe5f0'), GROOVE2 = col('#e8eff7');
export function buildCourse(seed, art) {
  const r = rng(seed ^ 0x51ed), LEN = 17200, FIN = LEN - 700, a = r() * 6, b = r() * 6, c = r() * 6, Y0 = 620, W = LEN + 700, H = round(Y0 + 0.33 * LEN + 620);
  const calm = (x) => max(0, min(1, (x - 700) / 900, (FIN + 100 - x) / 900));
  // (the painting asks for the same few thousand columns over and over: remember them)
  const known = (f) => { const M = new Map(); return (x) => { if (x !== floor(x)) return f(x); let v = M.get(x); if (v === undefined) M.set(x, (v = f(x))); return v; }; };
  const mid = known((x) => Y0 + 0.33 * max(0, x - 300) + (95 * sin(x / 640 + a) + 30 * sin(x / 265 + b) - 95 * sin(700 / 640 + a) - 30 * sin(700 / 265 + b)) * calm(x));
  const tilt = known((x) => atan2(mid(x + 8) - mid(x - 8), 16)), pinch = [], things = [];
  const half0 = (x) => { let w = 122 + 24 * sin(x / 420 + c); for (const p of pinch) w -= p.d * max(0, 1 - abs(x - p.x) / 190); return x < 760 || x > FIN - 60 ? max(w, 150) : w; }, half = (x) => (ready ? half1(x) : half0(x)), half1 = known(half0); let ready = false;
  const at = (x, v) => { const t = tilt(x); return [x - sin(t) * v, mid(x) + cos(t) * v]; };
  const side = (x, y) => (y - mid(x)) * cos(tilt(x));
  // what stands, lies and glows on the way down
  const put = (kind, x, v, rad, more) => { const [px, py] = at(x, v); const q = { kind, x: round(px), y: round(py), r: rad, id: things.length, ...more }; things.push(q); return q; };
  const coins = (x, v0, v1, n, gap = 30) => { for (let k = 0; k < n; k++) put('cookie', x + k * gap, v0 + ((v1 - v0) * k) / max(1, n - 1), 13); };
  const part = {
    slalom(x) { const s = r() < 0.5 ? 1 : -1; for (let k = 0; k < 4; k++) { const v = s * (k % 2 ? 1 : -1) * (24 + r() * 26); put(r() < 0.5 ? 'rock' : 'tree', x + k * 135, v, 12); put('tree', x + k * 135 + 20, v + (v > 0 ? 44 : -44), 9); put('cookie', x + k * 135, -v * 1.3, 13); } return 600; },
    field(x) { for (let k = 0; k < 8; k++) put(r() < 0.6 ? 'rock' : 'stump', x + r() * 520, (r() - 0.5) * 190, 10); coins(x + 60, -60 + r() * 120, -60 + r() * 120, 7, 46); return 620; },
    gate(x) { pinch.push({ x: x + 210, d: 44 }); for (const s of [-1, 1]) { put('boulder', x + 210, s * 86, 20); put('boulder', x + 190, s * 118, 20); } things.push({ kind: 'mobs', gate: x, x: at(x + 210, 0)[0], y: at(x + 210, 0)[1], n: 2 + floor(r() * 2) + (x > LEN * 0.5 ? 1 : 0), pick: r(), id: things.length, r: 0 }); coins(x + 270, 0, 0, 4); return 640; },
    jump(x) { const v = (r() - 0.5) * 90; put('ramp', x + 60, v, 26); put('ramp', x + 60, v > 0 ? v - 110 : v + 110, 26); for (let q = -128; q <= 128; q += 32) put('log', x + 196, q, 15); coins(x + 130, v, v, 5, 32); return 560; },
    boosts(x) { let v = (r() - 0.5) * 110; for (let k = 0; k < 3; k++) { put('boost', x + k * 190, v, 24); put('rock', x + k * 190 + 90, v + (r() < 0.5 ? 52 : -52), 11); v = max(-80, min(80, v + (r() - 0.5) * 150)); } return 620; },
    gifts(x) { for (const v of [-62, 0, 62]) put('gift', x + 40, v, 15); return 240; },
  };
  let x = 1350, last = ''; const deck = [];
  while (x < FIN - 760) { if (!deck.length) deck.push(...['slalom', 'field', 'gate', 'jump', 'boosts', 'gifts', 'gate', 'jump', 'slalom', 'boosts', 'gate'].map((k) => [r(), k]).sort((p, q) => p[0] - q[0]).map((q) => q[1])); let k = deck.pop(); if (k === last && deck.length) { deck.unshift(k); k = deck.pop(); } last = k; x += part[k](x) + 40; }
  things.sort((p, q) => p.x - q.x); ready = true;
  const spec = {
    id: 'hill', name: 'Halfmoon Hill', seed: 777, W, H, cx: START_X, cy: mid(START_X), rx: 150, ry: 150, dark: 0.36, song: 'boss', zones: [], keep: 90, start: { x: START_X, y: mid(START_X) },
    edge: (px, py) => (px < 330 ? min((half(px) - abs(side(px, py))) / 12, (px - 330) / 12) : (half(px) - abs(side(px, py))) / 12),
    floor: (px, py, h) => { const v = side(px, py), g = sin(v / 5.5 + vnoise(px * 0.006, v * 0.02, 4) * 5); if (px > FIN - 6 && px < FIN + 18 && abs(v) < half(px) - 4) return (floor((px - FIN) / 8) + floor((v + 400) / 8)) % 2 ? K.trod : K.snowB; return g > 0.9 && h < 0.75 ? GROOVE : g > 0.6 && h < 0.4 ? GROOVE2 : FLOOR.snow(px, py, h); },
    more: { course: { FIN, LEN, mid, half, tilt, at, side, things } },
    build(L) {
      const R = L.R, pick = (l) => l[floor(R() * l.length)];
      for (let px = 40; px < W; px += 30) for (const s of [-1, 1]) for (let d = 18; d < 330; d += 29) { if (R() < 0.12) continue; const X = px + (R() - 0.5) * 26, w = half(X); if (s > 0 && d < 40) continue; const [qx, qy] = at(X, s * (w + d + (R() - 0.5) * 18)); if (qx < 330 && abs(side(max(330, qx), qy)) < half(330) + 6 && qx > 250) continue; const k = R(), t = pick(s > 0 && d < 100 ? art.saplings : k < 0.05 ? art.birches : k < 0.24 ? art.saplings : art.pines); L.add(t, qx, qy + (s > 0 ? max(8, t.h * 0.85 - d * 0.75) : 0)); } // (those below the track stand low enough not to hide it)
      for (let px = 460, k = 0; px < W - 400; px += 230, k++) { const s = k % 2 ? 1 : -1, [qx, qy] = at(px, s * (half(px) + 6)); L.add(art.lantern, qx, qy); }
      for (const q of things) {
        if (q.kind === 'rock') L.solid(art.rocks[1 + (q.id % 2)], q.x, q.y, 10); else if (q.kind === 'boulder') L.solid(art.boulder, q.x, q.y, 18, -8); else if (q.kind === 'tree') { L.add(art.saplings[q.id % 4], q.x, q.y); L.circ(q.x, q.y - 3, 6); } else if (q.kind === 'stump') L.solid(art.stump, q.x, q.y, 8); else if (q.kind === 'log') L.add(art.log, q.x, q.y);
        else if (q.kind === 'boost') L.light(q.x, q.y, 46, { c: '109,255,176' }); else if (q.kind === 'gift') L.light(q.x, q.y - 8, 34, { c: '255,214,110' });
      }
      for (const px of [520, FIN]) for (const s of [-1, 1]) { const [qx, qy] = at(px, s * (half(px) - 6)); L.solid(art.pillars[0], qx, qy, 8); L.light(qx, qy - 30, 80, { flicker: true }); }
      // the village at the bottom, waiting
      for (let k = 0; k < 6; k++) { const px = FIN + 150 + (k % 3) * 150, s = k < 3 ? -1 : 1, [qx, qy] = at(px, s * 190), h = art.huts[k % 3]; L.add(h, qx, qy + (s > 0 ? 70 : 0)); }
      L.add(art.xmas, FIN + 420, mid(FIN + 420) - 60); L.light(FIN + 420, mid(FIN + 420) - 110, 130, { c: '255,210,120' }); L.add(art.snowman, FIN + 330, mid(FIN + 330) + 80); L.add(art.campfire, FIN + 360, mid(FIN + 360) + 40); L.light(FIN + 360, mid(FIN + 360) + 30, 120, { flicker: true });
    },
  };
  return land(spec);
}

/* ---------------------------------------------------------------- the hamlet */
export const LAMPS = 7;
export function buildHamlet(seed, art) {
  const r = rng(seed ^ 0x2b1d), rx = 600, ry = 452, W = rx * 2 + 700, H = ry * 2 + 620, cx = W / 2, cy = H / 2 + 20, E = (x, y) => hypot((x - cx) / rx, (y - cy) / ry), lamps = [], turn = r() * TAU;
  for (let i = 0; i < LAMPS; i++) { const a = turn + (i / LAMPS) * TAU + (r() - 0.5) * 0.3, d = i % 2 ? 0.74 : 0.52 + r() * 0.1; lamps.push({ x: round(cx + cos(a) * rx * d), y: round(cy + sin(a) * ry * d), a }); }
  const more = { lamps, hearth: { x: cx, y: cy } };
  const off = (x, y) => { let d = hypot(x - cx, y - cy) - 60; for (const l of lamps) { const dx = l.x - cx, dy = l.y - cy, M = hypot(dx, dy), u = max(0, min(1, ((x - cx) * dx + (y - cy) * dy) / (M * M))); d = min(d, hypot(x - cx - dx * u, y - cy - dy * u)); } return d; };
  return land({
    id: 'hamlet', name: 'Lampwick', seed: 4100 + (seed % 9973), W, H, cx, cy, rx, ry, floor: 'snow', dark: 0.8, song: 'hollow', zones: [], tint: '3,5,20', start: { x: cx, y: cy + 60 }, more,
    edge: (x, y) => (1.02 - E(x, y)) * 9, trail: (x, y) => (24 - off(x, y)) / 16,
    build(L) {
      const { R } = L, pick = (l) => l[floor(R() * l.length)];
      L.add(art.campfire, cx, cy); L.circ(cx, cy - 4, 13); L.keep(cx, cy, 90); more.hearth.light = L.light(cx, cy - 12, 150, { flicker: true }); L.light(cx, cy - 6, 90, { flicker: true });
      for (const [dx, dy] of [[-46, 6], [46, 6], [-26, 34], [26, 34]]) { L.add(art.log, cx + dx, cy + dy); L.circ(cx + dx, cy + dy - 4, 9); }
      for (const l of lamps) { L.add({ ...art.lantern, light: null }, l.x, l.y); L.circ(l.x, l.y - 3, 5); L.keep(l.x, l.y, 62); l.light = L.light(l.x, l.y - 36, 1, { flicker: true }); l.glow = L.light(l.x, l.y - 6, 1, { flicker: true }); }
      // dark houses between the paths
      for (let k = 0, t = 0; k < 7 && t < 300; t++) { const a = R() * TAU, d = 0.34 + R() * 0.5, x = cx + cos(a) * rx * d, y = cy + sin(a) * ry * d; if (off(x, y - 16) < 74 || !L.free(x, y - 10, 62)) continue; const h = art.darkHut; L.add(h, x, y); L.rect(x - h.w / 2 + 6, y - 32, x + h.w / 2 - 6, y); L.keep(x, y - 10, 66); k++; }
      for (let t = 0; t < 240; t++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.96, x = cx + cos(a) * rx * d, y = cy + sin(a) * ry * d, q = R(); if (off(x, y) < 40 || !L.free(x, y, 16)) continue; if (q < 0.3) { L.add(pick(art.pines), x, y); L.circ(x, y - 3, 6); L.keep(x, y, 20); } else if (q < 0.45) L.solid(pick(art.rocks), x, y, 9); else if (q < 0.6) { L.add(pick(art.bushes), x, y); L.keep(x, y, 22); } else if (q < 0.7) { L.add(pick(art.piles), x, y); L.keep(x, y, 24); } }
      for (let y = 30; y < H - 4; y += 27) for (let x = 14; x < W; x += 34) { const px = x + (R() - 0.5) * 30, py = y + (R() - 0.5) * 24, e = E(px, py) - 0.26 * max(0, (py - cy) / (ry * E(px, py) || 1)) ** 2; if (e > 1.08 && e < 1.75 && R() < 0.92) L.add(pick(R() < 0.08 ? art.dead : art.pines), px, py); }
    },
  });
}
