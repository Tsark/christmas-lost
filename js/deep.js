// The cave under the tree (Part Two). It is a long way down, it winds, and it is kept by somebody who has had thirteen boys.
// Three rooms lie across the way, one after another, and each is shut by a door that only opens when whoever is minding it
// has gone. It is dark enough here that Santa carries a light (drawTorch in main.js).
import { fbm, vnoise, hash2, col, clamp } from './util.js';
import { land } from './land.js';
import { deepArt, flame, GATE } from './deepart.js';
import { valleyArt } from './valleyart.js';
import { Field, curve, coarse } from './valley.js';
import { familyType } from './mobs.js';

const { hypot, cos, sin, PI, round, floor, abs, min, max, atan2 } = Math, TAU = PI * 2;
const tint = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, col(v)]));
const W = 4500, H = 6800;
export const DEEP_BOSSES = ['sniffer', 'slammer', 'candle'];
export const DEEP = { coats: [2600, 6240], sniffer: [1500, 4480], slammer: [3600, 2960], candle: [1640, 1420], larder: [2110, 5120], wash: [2500, 3340], jars: [2540, 1760], door: [2640, 560] };
const D = DEEP, GATES = [['sniffer', 1500, 4110], ['slammer', 3600, 2590], ['candle', 1640, 1050]];
// the way down, and three side passages that leave it and come back
const ROADS = [
  { id: 'a', hw: 92, pts: [D.coats, [2800, 5990], [2650, 5720], [2330, 5600], [1890, 5640], [1480, 5480], [1290, 5160], [1450, 4860], D.sniffer] },
  { id: 'a2', hw: 74, pts: [[2330, 5600], [2380, 5380], D.larder, [1840, 5000], [1620, 5060], [1450, 4860]] },
  { id: 'b', hw: 92, pts: [D.sniffer, [1500, 4110], [1500, 3960], [1720, 3750], [2200, 3830], [2660, 4020], [3140, 3920], [3560, 3700], [3650, 3380], D.slammer] },
  { id: 'b2', hw: 74, pts: [[1720, 3750], [1960, 3460], D.wash, [2860, 3260], [3180, 3480], [3560, 3700]] },
  { id: 'c', hw: 90, pts: [D.slammer, [3600, 2590], [3600, 2450], [3340, 2260], [2860, 2330], [2420, 2220], [2000, 2300], [1620, 2110], [1580, 1820], D.candle] },
  { id: 'c2', hw: 74, pts: [[3340, 2260], [3080, 1980], [2830, 1800], D.jars, [2240, 1860], [2060, 2080], [2000, 2300]] },
  { id: 'd', hw: 84, pts: [D.candle, [1640, 1050], [1650, 900], [1960, 760], [2340, 850], [2620, 790], D.door] },
];
const PLACES = [[D.coats, 270], [D.sniffer, 318], [D.slammer, 318], [D.candle, 318], [D.larder, 180], [D.wash, 190], [D.jars, 175], [D.door, 170]];
const SPURS = [['a', 0.33, 1, 280], ['a', 0.62, 1, 260], ['b', 0.42, -1, 260], ['b', 0.66, 1, 280], ['c', 0.42, 1, 280], ['c', 0.7, -1, 260], ['d', 0.6, -1, 230]];

/* ---- the words ---- */
const SIGNS = {
  hooks: ['Thirteen iron hooks, hammered in a row, each a little lower than the last. Six of them have coats on, as big as sails.', 'The other seven are bare. There is no dust on them. Somebody wipes them.'],
  boots: ['Boots by the door, in a line, toes to the wall. Mud on every pair. One pair has been stuffed with straw to keep its shape.'],
  larder: ['A pot you could bathe a horse in, still warm. Turnips, mostly. There is a stool beside it for reaching the spoon, and the stool is taller than {N}.'],
  wash: ['Washing day. Long johns, four socks, a nightshirt as wide as a barn door. Everything has been darned, and then the darning has been darned.'],
  jars: ['Row upon row of jars, with the lids tied down in cloth. "PEAR." "PEAR." "PLUM, SOUR." "PEAR." The writing is large, careful and very old.'],
  mitten: ['One small red mitten. It is wet through. It has not been here long.'],
  bones: ['Soup bones. {N} looks twice, to be sure. Yes. Soup bones.'],
  frame: ['Notches are cut in the post, one above another, with a mark beside each. They start at the height of a chimney, and go up from there.'],
  door: ['After all that way down, a door. It is painted blue, and it is no bigger than any door at home.', 'It has been drawn on. There are brown marks from small hands all round the handle, and a line of yellow light along the floor.'],
  shut: { sniffer: ['Oak, and iron, and no keyhole on this side. Something on the way here has been told to keep it shut.'], slammer: ['It is shut. It feels as if it was shut on purpose, and with great enjoyment.'], candle: ['There is a draught under it, and no light at all.'] },
};
const NAMES = [['coats', 'The Coat Room', 280], ['larder', 'The Larder', 200], ['wash', 'Washing Day', 210], ['jars', 'Pear, Pear, Plum', 190], ['door', 'A Small Door', 190]];

export function buildDeep(art) {
  const A = deepArt(), V = valleyArt(), open = new Field(-420), way = new Field(-400), R0 = rnd(4411), trails = [];
  for (const r of ROADS) { const pts = curve(r.pts); trails.push({ ...r, pts, dest: { id: r.id } }); pts.forEach(([x, y], i) => { if (i % 2) return; const g = GATES.find((q) => abs(q[1] - x) < 60 && abs(q[2] - y) < 46), hw = g ? 52 : r.hw; open.dab(x, y, 430, (d) => hw - d); way.dab(x, y, 90, (d) => 26 - d); }); }
  for (const [[x, y], r] of PLACES) open.dab(x, y, r + 420, (d) => r - d);
  const T = Object.fromEntries(trails.map((t) => [t.id, t]));
  const glades = SPURS.map(([id, f, s, len], n) => { const p = T[id].pts, i = floor(p.length * f), a = p[max(0, i - 6)], b = p[min(p.length - 1, i + 6)], t = atan2(b[1] - a[1], b[0] - a[0]) + s * PI / 2; let x = p[i][0], y = p[i][1], q = t; for (let k = 0; k < len; k += 14) { q = t + sin(k * 0.02 + n) * 0.5; x += cos(q) * 14; y += sin(q) * 14; open.dab(x, y, 400, (d) => 44 - d); } open.dab(x, y, 440, (d) => 84 - d); return { x: round(x), y: round(y), id, n }; });
  const nearGate = (x, y) => GATES.some((g) => abs(g[1] - x) < 130 && abs(g[2] - y) < 70), ragged = coarse((x, y) => (fbm(x * 0.012, y * 0.012, 171) - 0.5) * (nearGate(x, y) ? 10 : 66), W, H), O = (x, y) => open.at(x, y) + ragged(x, y), edge = (x, y) => O(x, y) / 34;
  const C = tint({ f0: '#4f485c', f1: '#5b5369', f2: '#685f76', f3: '#756b82', sp: '#403a4c', lt: '#9088a0', wet: '#3f4a64', wetL: '#8fa6cc', dirt: '#6e5c58', dirtL: '#80695f', w0: '#262231', w1: '#342e42', w2: '#463e56', w3: '#5c526c', w4: '#786c88', rim: '#8d809c', t0: '#15121b', t1: '#1b1723', t2: '#231e2d', wax: '#a89a78', soot: '#3a3442' });
  const near = (p, x, y, r) => hypot(x - p[0], y - p[1]) < r;
  const fires = [[D.coats[0] + 40, D.coats[1] + 20], [D.larder[0] - 96, D.larder[1] + 62], [D.wash[0] + 110, D.wash[1] + 74], [D.jars[0] - 86, D.jars[1] + 66], [D.door[0] - 104, D.door[1] + 66]];
  // and one a few steps before each of their rooms
  const lastFire = (id, [bx, by]) => { const p = T[id].pts; let i = p.length - 6; while (i > 6 && hypot(p[i][0] - bx, p[i][1] - by) < 400) i--; const t = atan2(p[i + 5][1] - p[i - 5][1], p[i + 5][0] - p[i - 5][0]), at = (s) => [round(p[i][0] + cos(t + s * PI / 2) * 52), round(p[i][1] + sin(t + s * PI / 2) * 52)]; return O(...at(1)) > O(...at(-1)) ? at(1) : at(-1); };
  const last = [lastFire('a', D.sniffer), lastFire('b', D.slammer), lastFire('c', D.candle)]; fires.push(...last);
  const encounters = [], bossAt = DEEP_BOSSES.map((id) => D[id]), safe = (x, y) => !fires.some((f) => hypot(f[0] - x, f[1] - y) < 260) && !bossAt.some((b) => hypot(b[0] - x, b[1] - y) < 390) && !GATES.some((g) => hypot(g[1] - x, g[2] - y) < 150) && hypot(D.coats[0] - x, D.coats[1] - y) > 460 && hypot(D.door[0] - x, D.door[1] - y) > 300;
  const FAM = { a: ['sniffer'], a2: ['sniffer'], b: ['slammer', 'slammer', 'sniffer'], b2: ['slammer'], c: ['candle', 'candle', 'slammer'], c2: ['candle'], d: ['candle', 'sniffer', 'slammer'] };
  for (const t of trails) { let last = -999; t.pts.forEach(([x, y], i) => { const at = i * 11; if (at - last < 280 || !safe(x, y) || encounters.some((e) => hypot(e.x - x, e.y - y) < 270)) return; last = at; const k = encounters.length, fam = FAM[t.id][k % FAM[t.id].length], n = 3 + floor(R0() * 2) + (i > t.pts.length * 0.5 ? 1 : 0), members = []; for (let q = 0; q < n; q++) members.push({ type: familyType(fam, q === 0 && R0() < 0.62 ? 'brute' : R0() < 0.36 ? 'ember' : 'coal'), dx: round((R0() - 0.5) * 70), dy: round((R0() - 0.5) * 46) }); encounters.push({ id: 'd' + k, x: round(x), y: round(y), members, fam, road: t.id }); }); }
  const presents = [], caches = [], candles = Object.fromEntries(DEEP_BOSSES.map((id) => [id, []])), gates = GATES.map(([id, x, y]) => ({ id, x, y, open: false, u: 0, rect: { x0: x - 64, x1: x + 64, y0: y - 16, y1: y + 2 } }));
  const dests = [['sniffer', 'The Threshold'], ['slammer', 'The Room of Doors'], ['candle', 'The Last Candle']].map(([id, name]) => ({ id, name, x: D[id][0], y: D[id][1], r: 292, boss: true }));
  const zones = [...NAMES.map(([id, name, r]) => ({ id, name, x: D[id][0], y: D[id][1], r })), ...dests];
  const w = land({
    id: 'deep', name: 'Under the Tree', plain: true, seed: 20261306, W, H, cx: D.coats[0], cy: D.coats[1], rx: 100, ry: 100, dark: 0.78, tint: '5,5,16', song: 'deep', zones, start: { x: D.coats[0], y: D.coats[1] + 150 }, edge, keep: 240,
    trail: () => -1,
    floor(x, y, h) {
      const n = fbm(x * 0.013, y * 0.013, 7) + (h - 0.5) * 0.1, c = abs(vnoise(x * 0.02, y * 0.026, 33) - 0.5); if (c < 0.011) return C.sp; if (h > 0.996) return C.lt;
      const v = way.at(x, y) + (vnoise(x * 0.05, y * 0.05, 4) - 0.5) * 26; if (v > 0) return h < 0.2 ? C.dirtL : h < 0.26 ? C.sp : C.dirt;
      if (near(D.candle, x, y, 330) && n > 0.56) return h < 0.1 ? C.lt : C.wax; if (near(D.larder, x, y, 200) && n > 0.6) return C.soot;
      const p = vnoise(x * 0.012, y * 0.017, 61); if (p > 0.8) return p > 0.86 && h < 0.04 ? C.wetL : C.wet; return n > 0.64 ? C.f3 : n > 0.5 ? C.f2 : n > 0.34 ? C.f1 : C.f0;
    },
    // the wall: wherever there is floor below it, its face can be seen
    wild(x, y, h) {
      const tall = 58; if (open.at(x, y) > -100) for (let k = 6; k <= tall; k += 6) if (O(x, y + k) > 0) { const u = (k - 6 * h) / tall, n = vnoise(x * 0.055, y * 0.018, 5) * 0.6 + vnoise(x * 0.2, y * 0.06, 8) * 0.34 + u * 0.24; return u > 0.93 ? C.rim : abs(vnoise(x * 0.045, 3, 12) - 0.5) < 0.018 ? C.w0 : n > 0.78 ? C.w4 : n > 0.62 ? C.w3 : n > 0.46 ? C.w2 : n > 0.3 ? C.w1 : C.w0; }
      const l = fbm(x * 0.012, y * 0.012, 61) + (h - 0.5) * 0.2; return l > 0.6 ? C.t2 : l > 0.42 ? C.t1 : C.t0;
    },
    more: { presents, caches, secrets: [], dests, trails, encounters, fires, glades, gates, candles, torch: true, place: 'deep' },
    build(L) {
      const R = L.R, pick = (l) => l[floor(R() * l.length)], put = (p, spr, dx, dy, r, py) => L.solid(spr, p[0] + dx, p[1] + dy, r, py), fire = (x, y, text) => { L.add(art.campfire, x, y); L.circ(x, y - 5, 13); L.light(x, y - 10, 165, { flicker: true }); L.keep(x, y, 34); L.talk({ x, y: y + 8, r: 34, label: 'Rest', rest: true, text: [text, '(Resting here will heal you and save your progress.)'] }); };
      const block = (spr, x, y, w2, d = 12) => { L.add(spr, x, y); L.rect(x - w2, y - d, x + w2, y); L.keep(x, y, w2 + 12); }, look = (x, y, text, r = 34) => L.talk({ x, y, r, label: 'Look', text });
      // wax and a flame. id: whose room it stands in (the last of them blows them out)
      const lit = (spr, x, y, r = 84, id = null) => { L.add(spr, x, y); L.keep(x, y, 16); const q = L.light(x, y - 24, r, { flicker: true }), on = { x, y, r, light: q, out: false }; L.own(x, y + 1, (g, ox, oy, t) => { if (!on.out) for (const [a, b] of spr.tops) flame(g, round(x - spr.ox + a - ox), round(y - spr.oy + b - oy), t); }); if (id) candles[id].push(on); return on; };
      /* the coat room */
      const c = D.coats; L.add(A.rug, c[0] + 20, c[1] + 70); block(A.hooks, c[0] - 74, c[1] - 92, 150); look(c[0] - 74, c[1] - 78, SIGNS.hooks, 74); fire(...fires[0], 'Somebody has left a fire going by the door, for whoever is out latest.');
      block(A.boots[0], c[0] - 176, c[1] + 30, 46); block(A.boots[1], c[0] - 196, c[1] + 96, 32); look(c[0] - 168, c[1] + 46, SIGNS.boots, 40); put(c, art.stall, 178, 30, 22); L.talk({ x: c[0] + 178, y: c[1] + 42, r: 34, label: 'Trade', shop: true }); for (const [dx, dy] of [[-120, 130], [132, 128], [-196, -40]]) lit(A.candles[1], c[0] + dx, c[1] + dy);
      L.talk({ x: c[0], y: c[1] + 226, r: 60, label: 'Climb back up to the valley', up: true, text: [] }); L.light(c[0], c[1] + 250, 170, { cold: true });
      /* the larder, the washing, the jars */
      const l = D.larder; block(A.pot, l[0] + 20, l[1] - 40, 44, 16); L.light(l[0] + 20, l[1] - 66, 110, { c: '255,150,70', flicker: true }); L.smoke(l[0] + 20, l[1] - 110); look(l[0] + 20, l[1] - 26, SIGNS.larder, 52); fire(...fires[1], 'Embers under the pot, and enough wood stacked beside it for the whole winter.'); put(l, A.bones[0], 110, 36, 9); look(l[0] + 110, l[1] + 46, SIGNS.bones, 26); block(A.shelf, l[0] - 92, l[1] - 66, 44);
      const s = D.wash; L.add(A.line, s[0], s[1] - 20); for (const q of [-112, 112]) L.circ(s[0] + q, s[1] - 24, 5); L.keep(s[0], s[1] - 30, 120); look(s[0], s[1] - 8, SIGNS.wash, 60); fire(...fires[2], 'A small fire, to help the washing dry. The socks closest to it are done.'); lit(A.candles[2], s[0] - 120, s[1] + 70);
      const j = D.jars; for (const q of [-98, 4, 106]) block(A.shelf, j[0] + q, j[1] - 88 - (q === 4 ? 14 : 0), 44); look(j[0] + 4, j[1] - 84, SIGNS.jars, 60); fire(...fires[3], 'There is a chair pulled up to this one, and a great deal of knitting.'); lit(A.candles[0], j[0] + 118, j[1] + 50);
      fire(...last[0], 'A handkerchief the size of a bedsheet is drying beside this one.'); fire(...last[1], 'The flames jump, all together, every time something slams further in.'); fire(...last[2], 'Somebody has built a little wall of stones around this one.');
      /* their three rooms */
      for (const id of DEEP_BOSSES) { const p = D[id]; L.keep(p[0], p[1], 288); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + 0.31, x = round(p[0] + cos(a) * 288), y = round(p[1] + sin(a) * 236); if (way.at(x, y) > -36) continue; L.circ(x, y - 3, 6); lit(A.stand, x, y, id === 'candle' ? 104 : 84, id); } }
      /* the doors between them */
      for (const g of gates) { L.keep(g.x, g.y, 80); L.own(g.x, g.y - 8, (c2, ox, oy, t) => { const im = A.gate[g.open ? 1 : 0]; c2.drawImage(im.img, round(g.x - im.ox - ox), round(g.y - im.oy - oy)); for (const q of [-56, 56]) { const X = round(g.x + q - ox), Y = round(g.y - 84 - oy); c2.fillStyle = '#0d0b12'; c2.fillRect(X - 5, Y, 11, 5); c2.fillStyle = '#7d8596'; c2.fillRect(X - 4, Y, 9, 3); c2.fillStyle = '#e8dcb8'; c2.fillRect(X - 2, Y - 6, 4, 6); flame(c2, X, Y - 6, t); } }); for (const q of [-56, 56]) L.light(g.x + q, g.y - 86, 104, { flicker: true }); L.talk({ x: g.x, y: g.y + 14, r: 44, label: 'Look', gate: g.id, gone: () => g.open, text: SIGNS.shut[g.id] }); for (const q of [-1, 1]) L.rect(g.x + q * 72 - 16, g.y - 30, g.x + q * 72 + 16, g.y + 2); }
      /* the last one */
      const d = D.door; L.add(A.small, d[0], d[1] - 92); L.rect(d[0] - 36, d[1] - 110, d[0] + 36, d[1] - 92); L.light(d[0], d[1] - 92, 96, { c: '255,205,120' }); L.keep(d[0], d[1] - 80, 60); L.talk({ x: d[0], y: d[1] - 80, r: 40, label: 'Look', child: true, text: SIGNS.door }); fire(...fires[4], 'Small sticks, laid the way a child lays a fire. It burns perfectly well.');
      /* along the way */
      const beside = (id, u, side) => { const P = T[id].pts, i = floor(P.length * u), a = P[max(0, i - 4)], b = P[min(P.length - 1, i + 4)], t = atan2(b[1] - a[1], b[0] - a[0]) + side * PI / 2; return [round(P[i][0] + cos(t) * 48), round(P[i][1] + sin(t) * 48)]; };
      { const [x, y] = beside('d', 0.44, 1); L.add(A.mitten, x, y); L.light(x, y - 4, 26, { c: '255,200,150' }); look(x, y + 8, SIGNS.mitten, 26); }
      { const [x, y] = [1490, 3990]; L.add(A.frame, x, y); for (const q of [-1, 1]) L.circ(x + q * 110, y - 6, 9); L.keep(x, y, 120); look(x - 96, y + 6, SIGNS.frame, 28); } for (const [x, y] of [[3600, 2470], [1642, 930]]) { L.add(A.frame, x, y); for (const q of [-1, 1]) L.circ(x + q * 110, y - 6, 9); L.keep(x, y, 60); }
      glades.forEach((g, i) => { const pr = { id: 'd-gift-' + i, x: g.x, y: g.y - 10, hue: i % 5, road: g.id }; presents.push(pr); L.talk({ x: pr.x, y: pr.y + 6, r: 22, label: 'Open the present', present: pr.id }); L.circ(pr.x, pr.y - 3, 6); L.light(pr.x, pr.y - 6, 54, { c: '255,220,140' }); L.keep(pr.x, pr.y, 30); });
      for (const [id, u, k] of [['a', 0.28, 'crate'], ['a', 0.68, 'sled'], ['a2', 0.7, 'gifts'], ['b', 0.36, 'crate'], ['b', 0.72, 'gifts'], ['b2', 0.26, 'crate'], ['b2', 0.8, 'sled'], ['c', 0.36, 'gifts'], ['c', 0.74, 'crate'], ['c2', 0.24, 'gifts'], ['c2', 0.82, 'crate'], ['d', 0.6, 'gifts']]) { const P = T[id].pts, i = floor(P.length * u); for (let n = 0; n < 60; n++) { const a = R() * TAU, q = 34 + R() * 44, x = round(P[i][0] + cos(a) * q), y = round(P[i][1] + sin(a) * q); if (O(x, y) < 24 || !L.free(x, y, 22) || way.at(x, y) > -4) continue; caches.push({ id: `d-cache-${id}-${u}`, kind: k, x, y, road: id }); L.keep(x, y, 30); break; } }
      /* little lights: candle ends on the ledges, and what grows where there is water */
      for (const t of trails) t.pts.forEach(([x, y], i) => { if (i % 24 !== 11) return; const sd = i % 48 < 24 ? 1 : -1; for (let q = 40; q < 120; q += 8) { const X = round(x + sd * q), Y = round(y - 6 + (R() - 0.5) * 20); if (O(X, Y) > 22 || O(X, Y) < 5) continue; if (!L.free(X, Y, 8)) return; if (i % 72 < 24) lit(pick(A.candles), X, Y, 70); else { const m = pick(A.shrooms); L.add(m, X, Y); L.light(X, Y - 10, 62, { c: m.glow }); L.keep(X, Y, 16); } break; } });
      for (let k = 0; k < 12000; k++) { const x = R() * W, y = R() * H, o = O(x, y), v = R(); if (o < 4 || o > 60 || way.at(x, y) > -12 || !L.free(x, y, 14)) continue; if (v < 0.26) L.solid(pick(A.spikes), x, y, 9); else if (v < 0.46) L.solid(pick(A.lumps), x, y, 14, -6); else if (v < 0.52) { const m = pick(A.shrooms); L.add(m, x, y); L.light(x, y - 10, 46, { c: m.glow }); L.keep(x, y, 14); } else if (v < 0.56) L.solid(pick(A.bones), x, y, 8); else if (v < 0.6) L.solid(pick([art.crate, art.barrel]), x, y, 8); }
      // roots, hanging down in front of the rock
      for (let k = 0; k < 900; k++) { const x = R() * W, y = R() * H, o = O(x, y); if (o > -14 || o < -64 || O(x, y + 70) < 8 || !L.free(x, y + 40, 6)) continue; const r = pick(A.roots); L.add(r, x, y + 34); }
    },
  });
  for (const g of gates) w.dyn.push(g.rect);
  // one of the doors, open or shut
  w.setGate = (id, on) => { const g = gates.find((q) => q.id === id); if (!g || g.open === on) return; g.open = on; const i = w.dyn.indexOf(g.rect); if (on && i >= 0) w.dyn.splice(i, 1); if (!on && i < 0) w.dyn.push(g.rect); };
  w.presents = presents; w.bossZone = (id) => dests.find((d) => d.id === id) || null; w.zone = (id) => zones.find((z) => z.id === id) || null; w.hub = { x: D.coats[0], y: D.coats[1], r: 190 }; w.xpMul = 2;
  return w;
}
function rnd(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
