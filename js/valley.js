// The places of Part Two, made with land() like the lobby (land.js): the inside of Santa's workshop on the night he packs,
// and the valley between the two highest peaks, where the sun has never shone. The valley has a camp where the sleigh came
// down, a crossroads, three grounds that belong to three brothers, and at the far end of it a tree.
import { rng, hash2, fbm, vnoise, col, clamp } from './util.js';
import { land, wood } from './land.js';
import { valleyArt } from './valleyart.js';
import { POSTS, CRACKS } from './yule.js';
import { familyType } from './mobs.js';

const { hypot, cos, sin, PI, round, floor, abs, min, max, atan2 } = Math, TAU = PI * 2;
const tint = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, col(v)]));

/* ================================================================ the workshop */
// where things stand, from the middle of the floor
export const HALL = { sleigh: [58, 30], team: [[112, 14], [112, 46], [146, 14], [146, 46], [180, 14], [180, 46], [214, 14], [214, 46]], pens: [[-222, 146], [-102, 146], [18, 146], [138, 146]], racks: [[-236, -76], [-160, -92], [-84, -76], [-250, 6]] };
export function buildHall(art) {
  const V = valleyArt(), W = 1240, H = 1020, cx = 620, cy = 520, RX = 318, RY = 168, WALL = 84;
  const P = tint({ a: '#6b4428', b: '#62402a', c: '#734a2c', g: '#3a2416', w: '#5a2626', w2: '#4e2121', wd: '#7a4a2e', wain: '#4c301c', wl: '#6e4a2c', beam: '#2e1c10', out: '#0b0a12', rug: '#7a2a2a', rug2: '#8a3a34', rugG: '#c9a54a', hay: '#c9a558', hayD: '#9c7c3c' });
  const inside = (x, y) => min(RX - abs(x - cx), RY - abs(y - cy)) / 10;
  return land({
    id: 'hall', name: "Santa's Workshop", seed: 1224, W, H, cx, cy, rx: RX, ry: RY, dark: 0.36, tint: '30,14,8', song: 'overworld', start: { x: cx - 20, y: cy + 92 }, flat: true,
    edge: inside, zones: [{ id: 'hall', name: "Santa's Workshop", x: cx, y: cy, r: 600 }],
    floor(x, y, h) {
      const X = x - cx, Y = y - cy, r = hypot(X + 150, (Y - 30) * 1.7);
      if (r < 74) return r > 68 || (r > 58 && r < 61) ? P.rugG : (floor(r / 5) % 2 ? P.rug : P.rug2);
      if (Y > 96 && (vnoise(x * 0.09, y * 0.16, 4) > 0.42 + (Y > 128 ? -0.2 : 0.16))) return h < 0.4 ? P.hayD : P.hay;
      const row = floor(y / 10), s = floor(hash2(row, 3) * 40), k = floor((x + s) / 46); return y % 10 < 1 || (x + s) % 46 < 1 ? P.g : h < 0.05 ? P.c : hash2(k, row) < 0.5 ? P.a : P.b;
    },
    wild(x, y, h) { // the back wall, papered and panelled; everything else is the dark behind the lamps
      const up = cy - RY - y; if (abs(x - cx) > RX || up < 0 || up > WALL) return P.out;
      if (up > WALL - 6 || up < 3) return P.beam; if (up < 34) return up > 31 ? P.beam : (x + 4) % 34 < 5 || up < 7 || up > 28 ? P.wl : P.wain;
      return (x + floor(up / 8) * 9) % 27 < 2 && up % 8 < 3 ? P.wd : floor(x / 6) % 2 ? P.w : P.w2;
    },
    build(L) {
      const at = (spr, dx, dy, hw) => { L.add(spr, cx + dx, cy + dy); if (hw) L.rect(cx + dx - hw, cy + dy - 12, cx + dx + hw, cy + dy); };
      at(V.shelf, -120, -RY + 20, 38); at(V.shelf, 20, -RY + 20, 38); at(V.bench, 116, -RY + 34, 42); at(V.shelf, 214, -RY + 20, 38); at(V.bench, -200, -RY + 30, 42);
      at(art.xmas, 284, -RY + 44, 12); L.light(cx + 284, cy - RY - 20, 120, { c: '255,210,120' });
      // the doors to the yard: big, red, and barred until the team is ready
      const door = { x: cx + RX - 6, y: cy + 40 }; L.own(door.x, cy + 78, (g, ox, oy) => { const X = round(door.x - ox), Y = round(cy - oy); g.fillStyle = '#14121c'; g.fillRect(X - 5, Y - 46, 14, 126); for (const s of [0, 1]) { g.fillStyle = '#7c1f1e'; g.fillRect(X - 4, Y - 44 + s * 62, 12, 60); g.fillStyle = '#b8322c'; g.fillRect(X - 4, Y - 44 + s * 62, 4, 60); g.fillStyle = '#e0b04a'; for (const q of [8, 48]) g.fillRect(X - 4, Y - 44 + s * 62 + q, 12, 3); } });
      for (const [dx, dy] of [[-70, -118], [160, -112], [-286, -20], [286, -60], [-286, 120], [250, 128]]) L.light(cx + dx, cy + dy, 128, { flicker: true });
      HALL.pens.forEach(([dx, dy]) => { at(V.pen, dx, dy, 50); });
    },
  });
}

/* ================================================================== the valley */
const W = 6000, H = 5700;
export const SPOT = { camp: [3000, 5120], cross: [3000, 3680], fork: [3000, 2420], tree: [3000, 980], fold: [900, 3120], gully: [5100, 3020], smoke: [4520, 1700], farm: [1500, 1920] };
const S = SPOT;
const ROADS = [
  { id: 'camp', hw: 128, pts: [S.camp, [2850, 4760], [3130, 4400], [2950, 4040], S.cross] },
  { id: 'clod', hw: 122, boss: 1, pts: [S.cross, [2600, 3800], [2230, 3520], [1950, 3730], [1560, 3580], [1290, 3300], S.fold] },
  { id: 'gawk', hw: 82, boss: 1, rock: 1, pts: [S.cross, [3420, 3800], [3760, 3500], [4080, 3680], [4420, 3400], [4650, 3120], S.gully] },
  { id: 'north', hw: 116, pts: [S.cross, [3150, 3330], [2870, 3010], [3070, 2700], S.fork] },
  { id: 'meathook', hw: 112, boss: 1, pts: [S.fork, [3400, 2510], [3730, 2220], [4060, 2290], [4290, 1980], S.smoke] },
  { id: 'tree', hw: 110, pts: [S.fork, [2850, 2090], [3130, 1780], [2950, 1470], [3000, 1230], S.tree] },
  { id: 'farm', hw: 104, pts: [S.fold, [810, 2720], [1090, 2400], [1240, 2080], S.farm, [1900, 2080], [2240, 1920], [2600, 2260], S.fork] },
  { id: 'rim', hw: 76, rock: 1, pts: [S.gully, [5250, 2620], [4970, 2320], [5010, 1980], S.smoke] },
];
const PLACES = [[S.camp, 200], [S.cross, 190], [S.fork, 150], [S.tree, 270], [S.fold, 330], [S.gully, 322], [S.smoke, 330], [S.farm, 220]];
// short ways off the road, with something at the end of each: [road, how far along, which side, how long]
const SPURS = [['camp', 0.45, 1, 330], ['clod', 0.4, -1, 340], ['clod', 0.72, 1, 300], ['gawk', 0.42, 1, 300], ['north', 0.5, -1, 330], ['meathook', 0.5, 1, 320], ['tree', 0.42, 1, 330], ['farm', 0.28, 1, 320], ['farm', 0.78, -1, 310], ['rim', 0.5, 1, 290]];
export const VALLEY_BOSSES = ['clod', 'gawk', 'meathook'];

// a smooth way through a list of places
function curve(pts, step = 11) {
  const out = []; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(pts.length - 1, i + 2)], n = Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / step); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); out.push([f(0), f(1)]); } }
  out.push(pts[pts.length - 1]); return out;
}
// a number for every spot in the valley, kept every 16 px and read smoothly in between
class Field {
  constructor(v) { this.w = Math.ceil(W / 16) + 2; this.h = Math.ceil(H / 16) + 2; this.d = new Float32Array(this.w * this.h).fill(v); }
  dab(x, y, r, f) { for (let j = max(0, floor((y - r) / 16)); j <= min(this.h - 1, Math.ceil((y + r) / 16)); j++) for (let i = max(0, floor((x - r) / 16)); i <= min(this.w - 1, Math.ceil((x + r) / 16)); i++) { const k = j * this.w + i, q = f(hypot(i * 16 - x, j * 16 - y)); if (q > this.d[k]) this.d[k] = q; } }
  at(x, y) { const X = clamp(x / 16, 0, this.w - 1.001), Y = clamp(y / 16, 0, this.h - 1.001), i = floor(X), j = floor(Y), u = X - i, v = Y - j, k = j * this.w + i, d = this.d; return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + this.w] * (1 - u) + d[k + this.w + 1] * u) * v; }
}
const SIGNS = {
  cross: ['Three boards, nailed up by somebody with a very heavy hand:', '"LEFT: the fold. RIGHT: the gully. UP: supper."', 'Underneath, in small careful letters: "Mother says wipe your feet."'],
  farm: ['A long table, laid in the snow. Thirteen plates, thirteen spoons, and a black pot big enough to stand up in.', 'The chair at the head of it is the size of a shed. Nobody has sat down yet.'],
  shoes: ['A shelf of small shoes. Not left here by the children they belong to.', 'Some have a potato in them. Every potato is black.'],
};
const CAUTION = [
  [['camp', 0.62], 'Look', ['A hoofprint, pressed deep into the ice. Santa could lie down in it.']],
  [['clod', 0.55], 'Look', ['A tuft of wool on a thorn. Then another, and another, as high up as a chimney.']],
  [['gawk', 0.6], 'Look', ['A crack in the canyon wall, with an empty milk pail pushed into it. It is still wet.']],
  [['meathook', 0.6], 'Look', ['The snow is black here. It smells of a very good kitchen, and of something else.']],
  [['tree', 0.5], 'Look', ['Tracks. One huge pair of hooves, coming and going, for more winters than anybody could count.', 'Beside the newest of them the snow is smooth, as if something had been dragged. Something in a sack.']],
];

export function buildValley(art) {
  const V = valleyArt(), open = new Field(-420), way = new Field(-400), rock = new Field(0), R0 = rng(908), trails = [];
  for (const r of ROADS) { const pts = curve(r.pts); trails.push({ ...r, pts, dest: { id: r.id, boss: !!r.boss } }); pts.forEach(([x, y], i) => { if (i % 2) return; open.dab(x, y, 440, (d) => r.hw - d); way.dab(x, y, 90, (d) => 30 - d); if (r.rock && i > 60) rock.dab(x, y, 440, (d) => clamp(1.6 - d / 260, 0, 1)); }); }
  for (const [[x, y], r] of PLACES) open.dab(x, y, r + 420, (d) => r - d); rock.dab(...S.gully, 640, (d) => clamp(2 - d / 330, 0, 1)); rock.dab(...S.tree, 640, (d) => clamp(1.8 - d / 330, 0, 1));
  for (const [x, y] of [S.camp, S.cross, S.fork, S.farm]) way.dab(x, y, 110, (d) => 74 - d);
  const T = Object.fromEntries(trails.map((t) => [t.id, t]));
  const glades = SPURS.map(([id, f, s, len], n) => { const p = T[id].pts, i = floor(p.length * f), a = p[max(0, i - 6)], b = p[min(p.length - 1, i + 6)], t = atan2(b[1] - a[1], b[0] - a[0]) + s * PI / 2; let x = p[i][0], y = p[i][1], q = t; for (let k = 0; k < len; k += 14) { q = t + sin(k * 0.018 + n) * 0.5; x += cos(q) * 14; y += sin(q) * 14; open.dab(x, y, 400, (d) => 50 - d); } open.dab(x, y, 440, (d) => 92 - d); return { x: round(x), y: round(y), id, n }; });
  const ragged = (x, y) => (fbm(x * 0.011, y * 0.011, 71) - 0.5) * 74, O = (x, y) => open.at(x, y) + ragged(x, y), edge = (x, y) => O(x, y) / 34;
  const C = tint({ s: '#dbe5f2', s2: '#e6eef8', s3: '#cbd7e8', sp: '#b9c8de', wh: '#ffffff', st: '#c4b48c', st2: '#a8966a', wool: '#f2f0e6', ice: '#a8c8e4', ice2: '#94b7d8', ice3: '#c2dcf0', cr: '#6f9cc4', soot: '#b4b2bc', soot2: '#9a96a2', ash: '#7c7580', f0: '#2c3448', f1: '#3b4560', f2: '#4d5978', f3: '#64728f', f4: '#8292ae', rim: '#eef4fb', t0: '#7f92b4', t1: '#93a6c6', t2: '#a8b9d5', t3: '#bccbe2', r0: '#4a556e' });
  const near = (p, x, y, r) => hypot(x - p[0], y - p[1]) < r;
  const snow = (x, y, h) => { if (h < 0.02) return C.sp; if (h > 0.9985) return C.wh; const n = vnoise(x * 0.008, y * 0.008, 2) + (h - 0.5) * 0.12; return n > 0.66 ? C.s2 : n < 0.32 ? C.s3 : C.s; };
  // where every group makes its home: never beside a fire, never in a brother's own ground
  const fires = [[S.camp[0], S.camp[1] - 6], [S.cross[0] + 66, S.cross[1] - 66], [S.fork[0] - 58, S.fork[1] - 46], [S.farm[0] + 120, S.farm[1] + 60], [S.tree[0] - 168, S.tree[1] + 176]];
  const encounters = [], safe = (x, y) => !fires.some((f) => hypot(f[0] - x, f[1] - y) < 330) && !VALLEY_BOSSES.some((b, i) => hypot([S.fold, S.gully, S.smoke][i][0] - x, [S.fold, S.gully, S.smoke][i][1] - y) < 400) && hypot(S.camp[0] - x, S.camp[1] - y) > 460;
  const FAM = { camp: ['clod', 'gawk', 'meathook'], north: ['clod', 'gawk', 'meathook'], tree: ['meathook', 'gawk', 'clod'], farm: ['clod', 'clod', 'meathook'], rim: ['gawk', 'gawk', 'meathook'], clod: ['clod'], gawk: ['gawk'], meathook: ['meathook'] };
  for (const t of trails) { let last = -999; t.pts.forEach(([x, y], i) => { const at = i * 11; if (at - last < 300 || at < 200 || !safe(x, y) || encounters.some((e) => hypot(e.x - x, e.y - y) < 290)) return; last = at; const k = encounters.length, fam = FAM[t.id][k % FAM[t.id].length], n = 3 + floor(R0() * 2) + (i > t.pts.length * 0.55 ? 1 : 0), members = []; for (let q = 0; q < n; q++) members.push({ type: familyType(fam, q === 0 && R0() < 0.62 ? 'brute' : R0() < 0.34 ? 'ember' : 'coal'), dx: round((R0() - 0.5) * 78), dy: round((R0() - 0.5) * 50) }); encounters.push({ id: 'v' + k, x: round(x), y: round(y), members, fam, road: t.id }); }); }
  const glowed = [], roots = [0, 1, 2].map((k) => ({ k, id: VALLEY_BOSSES[k], grow: 1 })), presents = [], caches = [], mouth = { x: S.tree[0], y: S.tree[1] };
  const dests = [['clod', 'The Fold', S.fold], ['gawk', 'The Gully', S.gully], ['meathook', 'The Smokehouse', S.smoke]].map(([id, name, [x, y]]) => ({ id, name, x, y, r: 300, boss: true }));
  const zones = [{ id: 'camp', name: 'The Landing', x: S.camp[0], y: S.camp[1], r: 230 }, { id: 'cross', name: 'Three Boards', x: S.cross[0], y: S.cross[1], r: 200 }, { id: 'farm', name: 'The Long Table', x: S.farm[0], y: S.farm[1], r: 230 }, { id: 'tree', name: 'The Tree', x: S.tree[0], y: S.tree[1] + 60, r: 320 }, ...dests];
  const w = land({
    id: 'valley', name: 'The Valley', seed: 20261224, W, H, cx: S.camp[0], cy: S.camp[1], rx: 100, ry: 100, dark: 0.64, tint: '7,10,38', song: 'valley', zones, start: { x: S.camp[0] - 20, y: S.camp[1] + 66 }, edge, keep: 260,
    trail: (x, y) => way.at(x, y) / 22 + (vnoise(x * 0.03, y * 0.03, 44) - 0.5) * 0.5,
    ice: (x, y) => (near(S.gully, x, y, 420) ? (fbm(x * 0.016, y * 0.016, 7) - 0.6) * 3 : -1),
    floor(x, y, h) {
      if (near(S.fold, x, y, 340)) { const n = fbm(x * 0.02, y * 0.02, 17); if (n > 0.6) return h < 0.3 ? C.st2 : C.st; if (h < 0.012) return C.wool; }
      else if (near(S.smoke, x, y, 400)) { const n = fbm(x * 0.016, y * 0.016, 23) + (1 - hypot(x - S.smoke[0], y - S.smoke[1]) / 400) * 0.22; if (n > 0.66) return h < 0.18 ? C.ash : C.soot2; if (n > 0.52) return h < 0.2 ? C.soot2 : C.soot; }
      else if (rock.at(x, y) > 0.5) { const n = abs(vnoise(x * 0.013, y * 0.013, 33) - 0.5); if (n < 0.012) return C.cr; const m = fbm(x * 0.014, y * 0.02, 9); if (m > 0.55) return h < 0.1 ? C.ice3 : m > 0.64 ? C.ice2 : C.ice; }
      return snow(x, y, h);
    },
    // past the edge: rock. Where the ground below it can be seen there is a face to it, taller in the canyon
    wild(x, y, h) {
      const q = rock.at(x, y), tall = 26 + 34 * q; for (let k = 7; k <= tall; k += 7) if (O(x, y + k) > 0) { const u = (k - 7 * h) / tall, n = vnoise(x * 0.07, y * 0.022, 5) * 0.55 + vnoise(x * 0.22, y * 0.05, 8) * 0.3 + u * 0.32; return u > 0.86 ? (h < 0.2 ? C.sp : C.rim) : abs(vnoise(x * 0.05, 3, 12) - 0.5) < 0.02 ? C.f0 : n > 0.74 ? C.f4 : n > 0.58 ? C.f3 : n > 0.42 ? C.f2 : n > 0.28 ? C.f1 : C.f0; }
      const l = (fbm(x * 0.008, y * 0.01, 61) - fbm(x * 0.008 + 0.11, y * 0.01 + 0.13, 61)) * 3 + (h - 0.5) * 0.16; return l > 0.42 ? C.t3 : l > 0.1 ? C.t2 : l > -0.22 ? C.t1 : l > -0.5 ? C.t0 : C.r0;
    },
    more: { presents, caches, secrets: [], dests, trails, encounters, roots, mouth, fires, glades, place: 'valley' },
    build(L) {
      const R = L.R, pick = (l) => l[floor(R() * l.length)], put = (p, spr, dx, dy, r, py) => L.solid(spr, p[0] + dx, p[1] + dy, r, py), fire = (x, y, text) => { L.add(art.campfire, x, y); L.circ(x, y - 5, 13); L.light(x, y - 10, 150, { flicker: true }); L.keep(x, y, 34); if (text) L.talk({ x, y: y + 8, r: 34, label: 'Rest', rest: true, text: [text, '(Resting here will heal you and save your progress.)'] }); };
      const wall = (spr, x, y) => { L.add(spr, x, y); L.rect(x - spr.w / 2 + 2, y - 11, x + spr.w / 2 - 2, y); L.keep(x, y, spr.w / 2 + 8); };
      /* the landing: the sleigh, the team, and Tinsel, who came along in the sack and says he did not */
      const c = S.camp; fire(...fires[0], 'The first fire this valley has ever had. The reindeer have moved in close to it.');
      put(c, V.empty, -96, -52, 22); L.circ(c[0] - 128, c[1] - 56, 14); L.circ(c[0] - 66, c[1] - 56, 14); L.talk({ x: c[0] - 96, y: c[1] - 40, r: 40, label: 'Fly back to the cave', fly: true, text: [] });
      put(c, art.stall, 118, -46, 22); L.talk({ x: c[0] + 118, y: c[1] - 34, r: 32, label: 'Trade', shop: true }); for (const [dx, dy] of [[-48, 50], [52, 46]]) put(c, art.log, dx, dy, 9, -4); put(c, art.lantern, 176, 40, 4); put(c, art.lantern, -178, 30, 4); L.own(c[0], c[1] + 150, (g, ox, oy) => { const X = round(c[0] - ox), Y = round(c[1] + 150 - oy); g.fillStyle = '#b4c4dc'; for (const q of [-14, 14]) for (let k = 0; k < 70; k++) g.fillRect(X - 96 + q * 0.3 + k * 2.2 - 60, Y - 20 + q * 0.5 - k * 0.2, 3, 2); }, true);
      /* three boards */
      const x3 = S.cross; fire(...fires[1], 'Somebody keeps this fire going. From the size of the logs, not somebody you would want to thank.'); put(x3, art.sign, -44, -40, 6); L.talk({ x: x3[0] - 44, y: x3[1] - 30, r: 28, label: 'Read', text: SIGNS.cross }); put(x3, art.log, 100, -34, 11); fire(...fires[2], 'A cold ring of stones, and dry wood under the snow. It catches at the first spark.');
      /* the long table */
      const f = S.farm; L.add(V.table, f[0], f[1] - 20); L.rect(f[0] - 72, f[1] - 34, f[0] + 72, f[1] - 20); L.keep(f[0], f[1] - 26, 90); L.add(V.chair, f[0] - 108, f[1] - 14); L.rect(f[0] - 134, f[1] - 30, f[0] - 82, f[1] - 14); L.keep(f[0] - 108, f[1] - 14, 40); L.talk({ x: f[0] + 6, y: f[1] - 8, r: 44, label: 'Look', text: SIGNS.farm }); put(f, V.shoes, 40, -120, 14); L.talk({ x: f[0] + 40, y: f[1] - 108, r: 30, label: 'Look', text: SIGNS.shoes }); fire(...fires[3], 'The only warm thing at the whole table.');
      for (const [dx, dy] of [[-150, -110], [150, -120]]) { L.add(art.darkHut, f[0] + dx, f[1] + dy); L.rect(f[0] + dx - 46, f[1] + dy - 30, f[0] + dx + 46, f[1] + dy); L.keep(f[0] + dx, f[1] + dy - 10, 66); }
      /* the fold: five old gateposts, and a wall round most of it */
      const p = S.fold; for (const [dx, dy] of POSTS) { L.add(V.post, p[0] + dx, p[1] + dy); L.circ(p[0] + dx, p[1] + dy - 4, 9); } L.keep(p[0], p[1], 296); for (let k = 0; k < 26; k++) { const a = (k / 26) * TAU, x = p[0] + cos(a) * 304, y = p[1] + sin(a) * 246; if (way.at(x, y) > -60 || way.at(x, y - 20) > -60) continue; wall(V.folds[k % 3], round(x), round(y)); }
      for (const [dx, dy] of [[-216, -40], [210, 30], [-30, -212], [60, 206]]) L.light(p[0] + dx, p[1] + dy, 110, { cold: true });
      /* the gully: cracks in the ice, and something warm-blooded in them */
      const q = S.gully; L.keep(q[0], q[1], 296); for (const [dx, dy] of CRACKS) L.own(q[0] + dx, q[1] + dy, (g, ox, oy) => { const X = round(q[0] + dx - ox), Y = round(q[1] + dy - oy); for (let k = -9; k <= 9; k++) { const ww = round(26 * Math.sqrt(1 - (k / 9.6) ** 2) + hash2(k + 20, dx) * 7); g.fillStyle = '#d6e8f6'; g.fillRect(X - ww - 2, Y + k, ww * 2 + 4, 1); g.fillStyle = k < -4 ? '#1a2c48' : '#070c18'; g.fillRect(X - ww, Y + k, ww * 2, 1); } g.fillStyle = '#6f9cc4'; for (const [a, l] of [[0.3, 26], [2.7, 30], [3.6, 24], [5.7, 28]]) for (let k = 0; k < l; k += 2) g.fillRect(round(X + cos(a + sin(k * 0.3) * 0.12) * (28 + k)), round(Y + sin(a) * (11 + k * 0.6)), 2, 1); }, true);
      for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + 0.35; put(q, art.crystals[k % 2], cos(a) * 292, sin(a) * 236, 12); L.light(q[0] + cos(a) * 292, q[1] + sin(a) * 236 - 14, 96, { cold: true }); }
      /* the smokehouse */
      const m = S.smoke; L.keep(m[0], m[1], 290); L.add(V.smokehouse, m[0], m[1] - 236); L.rect(m[0] - 74, m[1] - 270, m[0] + 74, m[1] - 236); L.light(m[0], m[1] - 246, 130, { c: '255,140,60', flicker: true }); L.smoke(m[0] - 44, m[1] - 380); L.smoke(m[0] + 44, m[1] - 380);
      for (const [dx, dy] of [[-236, -120], [236, -110], [-272, 40], [270, 60], [-190, 190], [196, 188]]) { L.add(V.rack, m[0] + dx, m[1] + dy); L.rect(m[0] + dx - 34, m[1] + dy - 6, m[0] + dx + 34, m[1] + dy); L.light(m[0] + dx, m[1] + dy - 20, 84, { c: '255,140,60', flicker: true }); L.keep(m[0] + dx, m[1] + dy, 44); }
      /* the tree */
      const t = S.tree; L.add(V.tree, t[0], t[1]); L.rect(t[0] - 150, t[1] - 60, t[0] - 56, t[1] - 4); L.rect(t[0] + 56, t[1] - 60, t[0] + 150, t[1] - 4); L.rect(t[0] - 60, t[1] - 70, t[0] + 60, t[1] - 18); for (const s of [-1, 1]) { L.circ(t[0] + s * 170, t[1] - 4, 18); L.circ(t[0] + s * 214, t[1] + 6, 12); } L.keep(t[0], t[1], 270); glowed.push(L.light(t[0], t[1] - 20, 90, { c: '150,120,220' })); L.light(t[0], t[1] + 60, 150, { cold: true }); fire(...fires[4], 'It takes a long time to light. Nothing here wants to burn.');
      for (const r of roots) L.own(t[0], t[1] + 3 + r.k, (g, ox, oy, now) => { if (r.grow <= 0.02) return; const im = V.roots[r.k], u = r.grow, sh = u < 1 ? round(sin(now * 40) * 2) : 0; g.drawImage(im, 0, round(im.height * (1 - u)), im.width, round(im.height * u), round(t[0] - ox - im.width / 2) + sh, round(t[1] + 14 - oy - im.height * u), im.width, round(im.height * u)); });
      const gate = { x0: t[0] - 60, x1: t[0] + 60, y0: t[1] - 20, y1: t[1] + 6 }; L.rect(gate.x0, gate.y0, gate.x1, gate.y1 - 8); L.talk({ x: t[0], y: t[1] + 16, r: 46, label: 'Look into the dark', mouth: true, text: [] });
      /* prints: she goes this way often */
      for (const id of ['tree', 'north']) T[id].pts.forEach(([x, y], i) => { if (i % 12 || i < 4) return; const s = (i / 12) % 2 ? 1 : -1; L.own(x + s * 20, y, (g, ox, oy) => { const X = round(x + s * 20 - ox), Y = round(y - oy); g.fillStyle = 'rgba(60,78,118,0.55)'; for (const k of [-1, 1]) for (let j = 0; j < 20; j++) { const w = round(8 * Math.sqrt(1 - ((j - 11) / 12) ** 2)); g.fillRect(X + k * 9 - (w >> 1) - (k > 0 ? 1 : 0), Y - 12 + j, w, 1); } g.fillStyle = 'rgba(240,246,255,0.5)'; g.fillRect(X - 14, Y + 9, 28, 1); }, true); });
      for (const [[id, u], label, text] of CAUTION) { const [x, y] = T[id].pts[floor(T[id].pts.length * u)]; const s = id === 'camp' ? 0 : 1, X = x + s * 46, Y = y + s * 12; if (id === 'camp') L.own(X, Y, (g, ox, oy) => { const a = round(X - ox), b = round(Y - oy); g.fillStyle = 'rgba(52,70,112,0.7)'; for (const k of [-1, 1]) for (let j = 0; j < 40; j++) { const ww = round(15 * Math.sqrt(1 - ((j - 20) / 21) ** 2)); g.fillRect(a + k * 20 - ww, b - 20 + j, ww * 2 - 3, 1); } }, true); else put([X, Y], id === 'gawk' ? art.barrel : id === 'meathook' ? V.rack : id === 'clod' ? art.dead[0] : art.runes[0], 0, 0, 7); L.talk({ x: X, y: Y + 10, r: 34, label, text }); }
      /* what is hidden, and what is stored */
      glades.forEach((g, i) => { const pr = { id: 'v-gift-' + i, x: g.x, y: g.y - 10, hue: i % 5, road: g.id }; presents.push(pr); L.talk({ x: pr.x, y: pr.y + 6, r: 22, label: 'Open the present', present: pr.id }); L.circ(pr.x, pr.y - 3, 6); L.light(pr.x, pr.y - 6, 54, { c: '255,220,140' }); L.keep(pr.x, pr.y, 30); });
      for (const [id, u, k] of [['camp', 0.55, 'sled'], ['clod', 0.3, 'crate'], ['clod', 0.62, 'gifts'], ['gawk', 0.3, 'crate'], ['gawk', 0.68, 'sled'], ['north', 0.7, 'gifts'], ['meathook', 0.34, 'sled'], ['meathook', 0.7, 'crate'], ['tree', 0.36, 'gifts'], ['farm', 0.2, 'crate'], ['farm', 0.66, 'sled'], ['rim', 0.4, 'gifts']]) { const P = T[id].pts, i = floor(P.length * u); for (let n = 0; n < 40; n++) { const a = R() * TAU, d = 48 + R() * 44, x = round(P[i][0] + cos(a) * d), y = round(P[i][1] + sin(a) * d); if (O(x, y) < 26 || !L.free(x, y, 22) || way.at(x, y) > -2) continue; caches.push({ id: `v-cache-${id}-${k}`, kind: k, x, y, road: id }); L.keep(x, y, 30); break; } }
      /* lanterns, few of them, all somebody else's */
      for (const tr of trails) tr.pts.forEach(([x, y], i) => { if (i % 46 !== 23) return; const s = (i % 92 < 46 ? 1 : -1) * 46; const X = round(x + s), Y = round(y - 10); if (O(X, Y) < 16 || !L.free(X, Y, 8) || way.at(X, Y) > -4) return; if (rock.at(X, Y) > 0.5) { put([X, Y], art.crystals[i % 2], 0, 0, 12); L.light(X, Y - 14, 90, { cold: true }); } else L.solid(art.lantern, X, Y, 4); });
      /* the woods, thin and black; none in the canyon */
      wood(L, W, H, (x, y) => { const o = O(x, y); if (o > -14 || o < -400) return 0; for (const [[px, py], r] of PLACES) if (y > py && hypot(x - px, y - py) < r + 165) return 0; const k = rock.at(x, y); if (k > 0.45) return 0; return (o < -60 ? 0.86 : 0.55) * (vnoise(x * 0.006, y * 0.006, 91) > 0.24 ? 1 : 0.25); }, art, { sx: 40, sy: 31, birch: 0.02, dead: 0.24 });
      for (let k = 0; k < 1500; k++) { const x = R() * W, y = R() * H, o = O(x, y); if (o < 6 || o > 74 || way.at(x, y) > -14 || !L.free(x, y, 14)) continue; const v = R(), rk = rock.at(x, y) > 0.45; if (rk) (v < 0.4 ? L.solid(pick(art.rocks), x, y, 9) : v < 0.52 ? L.solid(pick(art.crystals), x, y, 11) : v < 0.62 ? L.solid(art.boulder, x, y, 17, -8) : 0); else if (v < 0.2) L.add(pick(art.piles), x, y); else if (v < 0.34) L.solid(pick(art.rocks), x, y, 9); else if (v < 0.5) L.add(pick(art.bushes), x, y); else if (v < 0.58) L.solid(art.stump, x, y, 7); else if (v < 0.7) { L.add(pick(art.dead), x, y); L.circ(x, y - 3, 5); } }
    },
  });
  // (presents are drawn by the game, which knows which are open)
  w.presents = presents; w.bossZone = (id) => dests.find((d) => d.id === id) || null; w.zone = (id) => zones.find((z) => z.id === id) || null; w.hub = { x: S.camp[0], y: S.camp[1], r: 130 }; w.xpMul = 2; w.glow = glowed[0];
  return w;
}
export function addPresents(w, draw) { for (const pr of w.presents) w.props.push({ custom: true, present: pr, x: pr.x, y: pr.y, ox: 8, oy: 18, w: 16, h: 18, draw: (g, cx, cy, t) => draw(g, pr, cx, cy, t) }); w.props.sort((a, b) => a.y - b.y); }
