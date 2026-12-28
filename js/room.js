// The last two places of Part Two: a small room behind a small door, and the kitchen on the other side of its wall.
import { fbm, vnoise, hash2, col } from './util.js';
import { land } from './land.js';
import { roomArt, HEARTH } from './grylaart.js';
import { deepArt, flame } from './deepart.js';
import { valleyArt } from './valleyart.js';

const { hypot, cos, sin, PI, round, floor, abs, min, max } = Math, TAU = PI * 2;
const tint = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, col(v)]));

/* ---- the words ---- */
export const ROOM_SIGNS = {
  dresser: ['Drawers full of small clothes, washed and pressed and folded in squares. The folding was done by very large hands. None of it has been worn.'],
  frame: ['There is a picture frame on top, with nothing in it.'],
  cabinet: ['Shelves of children\'s books, in order of size. {N} opens one. All the pages are the same page.'],
  toys: ['A bear, some blocks, a green train. There is not a scratch on any of them.'],
  window: ['It has a nice pair of curtains. Behind the glass is rock.'],
  pages: ['Two stick people and a sun. {N} has seen this one already, on the other side of the door. So has whoever copied it, eleven times.'],
  bed: ['The covers are still turned down. There is a wet patch, and a great deal of broken ice.'],
  hole: ['Most of one wall is gone. On the other side it smells of onions.'],
};
export const DEN_SIGNS = {
  bowls: ['Thirteen bowls on the shelf over the fire. Each has a name scratched into it. The names have been worn away by washing up.'],
  table: ['Somebody has set one place. The fork is a pitchfork.'],
  yarn: ['She is knitting something enormous, in red. It has three neck holes.'],
};

export function buildRoom(art) {
  const A = roomArt(), D = deepArt(), W = 900, H = 760, cx = 450, cy = 400, RX = 172, RY = 108, WALL = 76;
  const P = tint({ a: '#8a6a4c', b: '#7f6146', c: '#957553', g: '#5e4634', w: '#5f7aa4', w2: '#56709a', st: '#c9d6ec', wain: '#dfe6f0', wl: '#b8c4d8', beam: '#8496b4', out: '#08070c', r1: '#3f6f8f', r2: '#e8dcc0', r3: '#c4524a', crack: '#141019', rock: '#3c3648', rockL: '#5a5468' });
  // (once she has come through it, part of the back wall is a hole)
  const st = { broken: false }, gap = (x) => abs(x - cx - 104) < 44 + vnoise(x * 0.2, 3, 5) * 6;
  const w = land({
    id: 'room', name: 'A Small Room', seed: 77, W, H, cx, cy, rx: RX, ry: RY, dark: 0.46, tint: '18,12,34', song: 'cradle', start: { x: cx - 96, y: cy + 54 }, plain: true, edge: (x, y) => min(RX - abs(x - cx), RY - abs(y - cy)) / 10, zones: [{ id: 'room', name: 'A Small Room', x: cx, y: cy, r: 400 }], more: { place: 'room', st },
    floor(x, y, h) { const X = x - cx, Y = y - cy, r = hypot(X + 14, (Y - 34) * 1.6); if (r < 62) return r > 56 ? P.r2 : r > 40 ? P.r1 : r > 30 ? P.r2 : r > 14 ? P.r3 : P.r2; const row = floor(y / 11), s = floor(hash2(row, 3) * 50), k = floor((x + s) / 54); return y % 11 < 1 || (x + s) % 54 < 1 ? P.g : h < 0.05 ? P.c : hash2(k, row) < 0.5 ? P.a : P.b; },
    wild(x, y, h) { const up = cy - RY - y; if (abs(x - cx) > RX || up < 0 || up > WALL) return P.out; if (up > WALL - 4 || up < 3) return P.beam; if (up < 24) return up > 21 ? P.beam : (x + 3) % 16 < 1 ? P.wl : P.wain; const q = (x + (floor(up / 16) % 2) * 9) % 18, v = up % 16; if ((q === 8 && v > 5 && v < 10) || (v === 7 && q > 6 && q < 11)) return P.st; return floor(x / 9) % 2 ? P.w : P.w2; },
    build(L) {
      const at = (spr, dx, dy, hw, d = 12) => { L.add(spr, cx + dx, cy + dy); if (hw) L.rect(cx + dx - hw, cy + dy - d, cx + dx + hw, cy + dy); }, look = (dx, dy, r, text, more) => L.talk({ x: cx + dx, y: cy + dy, r, label: 'Look', text, ...more });
      at(A.dresser, -128, -RY + 22, 27); look(-128, -RY + 34, 32, [...ROOM_SIGNS.dresser, ...ROOM_SIGNS.frame]); at(A.cabinet, -66, -RY + 16, 24); look(-66, -RY + 28, 26, ROOM_SIGNS.cabinet); L.add(A.window, cx - 4, cy - RY - 14); look(-4, -RY + 14, 26, ROOM_SIGNS.window); at(A.toys, 92, 74, 34, 10); look(92, 86, 34, ROOM_SIGNS.toys);
      for (const [k, dx, dy] of [[0, 44, -26], [1, 72, -38], [2, 68, -20], [1, -34, -34], [0, -100, -56], [2, 40, -48]]) L.add(A.pages[k], cx + dx, cy - RY + dy); look(54, -RY + 14, 22, ROOM_SIGNS.pages);
      // the bed, and who is on it: far from the door, with his back to it
      at(A.bed, 106, -26, 42, 26); L.own(cx + 92, cy - 25, (g, ox, oy) => { if (st.broken || st.gone) return; const im = A.boy[0]; g.drawImage(im.img, round(cx + 88 - ox - im.ox), round(cy - 40 - oy - im.oy)); });
      L.talk({ x: cx + 88, y: cy - 14, r: 34, label: 'Go to him', boy: true, gone: () => st.broken, text: [] }); L.talk({ x: cx + 60, y: cy - 14, r: 34, label: 'Look', gone: () => !st.broken, text: ROOM_SIGNS.bed });
      // the hole, when there is one
      L.own(cx + 104, cy - RY + 1, (g, ox, oy) => { if (!st.broken) return; const X = round(cx - ox), Y = round(cy - RY - oy); for (let y = 0; y < WALL + 2; y += 2) { const q = y / WALL, ww = 42 * Math.sqrt(max(0, 1 - q * q * 0.8)) + hash2(y, 3) * 7; g.fillStyle = '#5a5468'; g.fillRect(X + 104 - ww - 4, Y - y, ww * 2 + 8, 2); g.fillStyle = q > 0.86 ? '#141019' : y < 26 ? '#5a2a18' : '#3a1a14'; g.fillRect(X + 104 - ww, Y - y, ww * 2, 2); } g.fillStyle = '#3c3648'; for (let k = 0; k < 13; k++) { const x = X + 52 + hash2(k, 8) * 104, y = Y + 2 + hash2(k, 9) * 20; g.fillRect(round(x), round(y), 5 + (k % 4) * 2, 4 + (k % 3)); } });
      L.talk({ x: cx + 104, y: cy - RY + 14, r: 40, label: 'Go through', den: true, gone: () => !st.broken, text: [] });
      // the way out
      L.own(cx - 96, cy + RY + 2, (g, ox, oy) => { const X = round(cx - 96 - ox), Y = round(cy + RY - oy); g.fillStyle = '#46301f'; g.fillRect(X - 34, Y - 4, 68, 8); g.fillStyle = '#5f7f9a'; g.fillRect(X - 30, Y - 2, 60, 6); g.fillStyle = '#ffcf7a'; g.fillRect(X - 26, Y - 4, 52, 1); }); L.talk({ x: cx - 96, y: cy + RY - 6, r: 30, label: 'Back into the cave', out3: true, text: [] });
      L.light(cx - 114, cy - RY - 24, 150, { flicker: false }); L.light(cx - 10, cy + 20, 160, { c: '255,210,150' }); st.night = L.light(cx + 100, cy - 60, 120, { c: '160,190,255' });
    },
  });
  w.still = [cx, cy - 26]; w.st = st; w.hub = { x: -999, y: -999, r: 1 }; return w;
}

export const DEN_R = 420;
export function buildDen(art) {
  const A = roomArt(), D = deepArt(), V = valleyArt(), W = 1500, H = 1560, cx = 750, cy = 760, R = 470;
  const P = tint({ a: '#6a4a3c', b: '#5e4236', c: '#785646', g: '#3e2a24', s: '#8a7a58', s2: '#a89468', ash: '#4a4048', w0: '#2a2028', w1: '#3a2c36', w2: '#4e3c46', w3: '#64505a', w4: '#806a72', rim: '#9c848a', t0: '#120d14', t1: '#1a131c', spill: '#7a4a2a' });
  const ragged = (x, y) => (fbm(x * 0.012, y * 0.012, 91) - 0.5) * 60, O = (x, y) => max(R - hypot(x - cx, (y - cy) * 1.16), 74 - abs(x - cx) - max(0, y - cy - 620) * 9 - max(0, cy - y) * 9) + (y > cy + 380 && abs(x - cx) < 130 ? ragged(x, y) * 0.2 : ragged(x, y));
  const dests = [{ id: 'gryla', name: 'The Kitchen', x: cx, y: cy, r: DEN_R, boss: true }];
  const w = land({
    id: 'den', name: 'The Kitchen', seed: 1300, W, H, cx, cy, rx: R, ry: R, dark: 0.5, tint: '26,8,10', song: 'deep', start: { x: cx, y: cy + 486 }, plain: true, edge: (x, y) => O(x, y) / 34, zones: dests, more: { place: 'den', dests, marks: true },
    floor(x, y, h) { const X = x - cx, Y = y - cy, n = fbm(x * 0.016, y * 0.016, 9); if (hypot(X, (Y + 330) * 1.5) < 170 + n * 40) return h < 0.3 ? P.ash : P.g; if (n > 0.62) return h < 0.4 ? P.s : h < 0.6 ? P.s2 : P.a; const row = floor(y / 30), s = floor(hash2(row, 3) * 60), k = floor((x + s) / 70); if (y % 30 < 2 || (x + s) % 70 < 2) return P.g; return h < 0.04 ? P.c : hash2(k, row) < 0.5 ? P.a : P.b; },
    wild(x, y, h) { const tall = 74; if (O(x, y) > -120) for (let k = 7; k <= tall; k += 7) if (O(x, y + k) > 0) { const u = (k - 7 * h) / tall, n = vnoise(x * 0.05, y * 0.02, 5) * 0.6 + vnoise(x * 0.2, y * 0.06, 8) * 0.34 + u * 0.24; return u > 0.94 ? P.rim : n > 0.78 ? P.w4 : n > 0.62 ? P.w3 : n > 0.46 ? P.w2 : n > 0.3 ? P.w1 : P.w0; } return fbm(x * 0.012, y * 0.012, 61) > 0.5 ? P.t1 : P.t0; },
    build(L) {
      const at = (spr, dx, dy, hw, d = 14) => { L.add(spr, cx + dx, cy + dy); if (hw) L.rect(cx + dx - hw, cy + dy - d, cx + dx + hw, cy + dy); L.keep(cx + dx, cy + dy, (hw || 10) + 10); }, look = (dx, dy, r, text) => L.talk({ x: cx + dx, y: cy + dy, r, label: 'Look', text });
      // the hearth: a fire that has not been out in four hundred years, and the pot
      const hy = -330; at(A.hearth, 0, hy, 124, 30); L.own(cx, cy + hy + 1, (g, ox, oy, t) => { const X = round(cx - ox), Y = round(cy + hy - 14 - oy); for (let k = 0; k < 26; k++) { const q = (k / 25 - 0.5) * 150, h = 26 + 34 * (1 - (q / 82) ** 2) + sin(t * 9 + k * 1.7) * 7 + sin(t * 15 + k) * 4; for (const [c, u, ww] of [['#a82a14', 1, 9], ['#ff7a2a', 0.74, 7], ['#ffd36b', 0.44, 5], ['#fff6d8', 0.2, 3]]) { g.fillStyle = c; const hh = max(1, round(h * u)); g.fillRect(round(X + q - ww / 2 + sin(t * 6 + k) * 1.5), Y - hh, ww, hh); } } const p = D.pot; g.drawImage(p.img, X - p.ox, Y - 34 - p.oy + 26); });
      L.light(cx, cy + hy - 40, 330, { flicker: true }); L.light(cx, cy + hy + 30, 260, { c: '255,140,60', flicker: true }); L.smoke(cx, cy + hy - 120); look(0, hy + 18, 60, DEN_SIGNS.bowls);
      at(A.table, -330, -190, 100, 18); look(-330, -176, 60, DEN_SIGNS.table); for (const dx of [-400, -262]) at(A.chair, dx, -236, 26); at(A.chair, 300, -236, 26); at(A.yarn, 366, -190, 22); look(350, -178, 44, DEN_SIGNS.yarn); at(D.shelf, -410, -40, 44); at(D.shelf, 416, -30, 44); at(D.boots[0], 372, 150, 46); at(D.shelf, -420, 120, 44); at(D.boots[1], -352, 230, 30);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + 0.31, x = round(cx + cos(a) * 416), y = round(cy + sin(a) * 356); if (y > cy + 300 && abs(x - cx) < 130) continue; if (y < cy - 240) continue; L.add(D.stand, x, y); L.circ(x, y - 3, 6); L.light(x, y - 24, 110, { flicker: true }); L.own(x, y + 1, (g, ox, oy, t) => { for (const [q, b] of D.stand.tops) flame(g, round(x - D.stand.ox + q - ox), round(y - D.stand.oy + b - oy), t); }); }
      L.light(cx, cy + 560, 130, { c: '255,220,170' }); L.talk({ x: cx, y: cy + 604, r: 54, label: 'Back to the small room', room: true, text: [] });
      for (let k = 0; k < 240; k++) { const x = L.R() * W, y = L.R() * H, o = O(x, y), v = L.R(); if (o < 4 || o > 44 || !L.free(x, y, 14) || (y > cy + 360 && abs(x - cx) < 130)) continue; L.solid(v < 0.4 ? D.lumps[floor(v * 9) % 4] : v < 0.6 ? D.bones[k % 2] : v < 0.8 ? art.barrel : art.crate, x, y, 10); }
    },
  });
  w.bossZone = (id) => dests.find((d) => d.id === id) || null; w.zone = (id) => dests.find((z) => z.id === id) || null; w.hub = { x: -999, y: -999, r: 1 }; w.xpMul = 2; return w;
}
