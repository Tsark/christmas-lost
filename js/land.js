// Small worlds for PvP: the lobby (an island of forest with a river all the way round it, a village in the middle, a
// sigil in each quarter, and a bridge from each to a land of its own with a mini game) and the four arenas. The mini games'
// own grounds are in grounds.js, made with the same `land`. They speak the same language as the big world in world.js, so the
// hero, the spells, the weather and the lights work in them without knowing the difference.
import { rng, hash2, fbm, vnoise, col, makeCanvas } from './util.js';
import { MODES } from './ranks.js';
import { makeBridge } from './props.js';

const CH = 256, { hypot, cos, sin, PI, round, floor, abs, min, max, atan2 } = Math, TAU = PI * 2;
export const MODE_COLOR = { duel: '#6fd0ff', open: '#ff8f5a', teams: '#7dff9a', ffa: '#c99aff', waves: '#ff7a8f', trial: '#ffe066', sled: '#d8ecff', lamps: '#ffbe6b' };
const K = Object.fromEntries(Object.entries({
  snow: '#edf2f8', snowB: '#f2f6fa', snowS: '#e6ecf4', speck: '#dae2ec', spark: '#ffffff', trod: '#d6dee9', trodE: '#e0e7f0', forest: '#cdd7e5', forestS: '#c2cddd', needle: '#9fae9c',
  shelf: '#cfe5f4', shelf2: '#b9d7ee', wEdge: '#6d97bf', water: '#244766', water2: '#2c5477', waterH: '#3f6f96', floe: '#a9cbe6',
  lake: '#a9c9e4', lakeL: '#c2daf0', lakeS: '#e4eef8', crack: '#7ea6cc', rim: '#e1ecf6', rimD: '#7f9fc2',
  slab: '#a9b1c1', slabL: '#b9c0ce', slabD: '#979fb1', joint: '#767e92', plank: '#8a6448', plankL: '#a07a58', plankD: '#5e4033',
  ash: '#5b5666', ashL: '#6a6474', ashD: '#4b4656', coal: '#36323f', emb: '#ff7a3a', embL: '#ffc46a', moss: '#c3d6c6', mossD: '#a9c2ae',
}).map(([k, v]) => [k, col(v)]));

const snowAt = (x, y, h) => { if (h < 0.025) return K.speck; if (h > 0.9985) return K.spark; const n = vnoise(x * 0.008, y * 0.008, 2) + (h - 0.5) * 0.12; return n > 0.66 ? K.snowB : n < 0.3 ? K.snowS : K.snow; };
const FLOOR = {
  snow: snowAt,
  // flagstones with the snow blown half off them
  slabs(x, y, h) {
    if (fbm(x * 0.014, y * 0.014, 9) > 0.6 + (h - 0.5) * 0.06) return snowAt(x, y, h);
    const r = floor(y / 18), q = x + (r % 2) * 17 + floor(hash2(r, 3) * 9), c = floor(q / 34);
    if (y % 18 < 1 || q % 34 < 1) return K.joint;
    const v = hash2(c, r); return h < 0.04 ? K.joint : v > 0.7 ? K.slabL : v < 0.25 ? K.slabD : K.slab;
  },
  // a forest floor: moss and needles showing through
  moss(x, y, h) { const n = fbm(x * 0.016, y * 0.016, 21) + (h - 0.5) * 0.1; return n > 0.62 ? (h < 0.3 ? K.mossD : K.moss) : h < 0.02 ? K.needle : snowAt(x, y, h); },
  // black rock over something warm
  ember(x, y, h) {
    const a = abs(vnoise(x * 0.018, y * 0.022, 31) - 0.5), b = abs(vnoise(x * 0.04 + 9, y * 0.045, 37) - 0.5), n = fbm(x * 0.02, y * 0.02, 35);
    if (a < 0.008) return h < 0.4 ? K.embL : K.emb; if (a < 0.02) return K.coal; if (b < 0.012 && n > 0.5) return K.coal;
    return h < 0.06 ? K.coal : n > 0.6 ? K.ashL : n < 0.4 ? K.ashD : K.ash;
  },
};

export function land(o) {
  // o: { id, name, W, H, floor, edge(x,y) >0 inside, trail, river, ice, dark, song, zones }
  const { W, H } = o, R = rng(o.seed || 1), none = () => -1;
  const nz = (x, y) => fbm(x * 0.012, y * 0.012, 5) - 0.5, nz2 = (x, y) => vnoise(x * 0.05, y * 0.05, 8) - 0.5;
  const edge = o.plain ? o.edge : (x, y) => o.edge(x, y) + nz(x, y) * 0.5, trail = o.trail ? (x, y) => o.trail(x, y) + nz2(x, y) * 0.5 : none, river = o.river ? (x, y) => o.river(x, y) + nz(x, y) * 0.5 : none, ice = o.ice ? (x, y) => o.ice(x, y) + nz(x, y) * 0.5 : none;
  const spans = o.bridges || [], over = (x, y, m = 0) => { for (const b of spans) { const px = x - b.x, py = y - b.y; if (abs(px * b.dx + py * b.dy) <= b.hl + m && abs(-px * b.dy + py * b.dx) <= b.hw + m) return true; } return false; };
  const props = [], flats = [], solids = [], circles = [], grid = new Map(), cell = (x, y) => floor(x / 64) + ',' + floor(y / 64), lights = [], smokes = [], interact = [], dyn = [], kept = [];
  let arena = null, maxPropH = 60;
  const L = {
    R, trail, river, ice, edge,
    add(spr, x, y, extra) {
      const p = { ...spr, x: round(x), y: round(y), ...extra }; props.push(p);
      if (spr.light) lights.push({ x: p.x - spr.ox + spr.light.x, y: p.y - spr.oy + spr.light.y, r: spr.light.cold ? 60 : 74, cold: spr.light.cold, flicker: !spr.light.cold });
      if (spr.windows) for (const w of spr.windows) lights.push({ x: p.x - spr.ox + w.x, y: p.y - spr.oy + w.y, r: 34 });
      if (spr.smoke) smokes.push({ x: p.x - spr.ox + spr.smoke.x, y: p.y - spr.oy + spr.smoke.y, t: R() });
      return p;
    },
    // something that draws itself (flat: painted on the ground, under everyone)
    own(x, y, draw, flat) { props.push({ x, y, ox: 90, oy: 90, w: 180, h: 180, custom: true, draw, flat, kind: 'own' }); },
    circ(x, y, r) { const q = { x, y, r }; circles.push(q); for (let j = floor((y - r - 8) / 64); j <= floor((y + r + 8) / 64); j++) for (let i = floor((x - r - 8) / 64); i <= floor((x + r + 8) / 64); i++) { const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); } }, rect: (x0, y0, x1, y1) => solids.push({ x0, y0, x1, y1 }),
    solid(spr, x, y, r, dy = -3) { L.add(spr, x, y); L.circ(x, y + dy, r); L.keep(x, y, r + 14); },
    light(x, y, r, more) { const q = { x, y, r, ...more }; lights.push(q); return q; }, talk: (it) => { interact.push(it); return it; }, smoke: (x, y) => smokes.push({ x, y, t: R() }),
    keep: (x, y, r) => kept.push({ x, y, r }), free: (x, y, m = 0) => !kept.some((q) => hypot(q.x - x, q.y - y) < q.r + m),
  };
  for (const b of spans) {
    const A = makeBridge(b.hl, b.hw, b.dx, b.dy); props.push({ img: A.deck, x: b.x, y: b.y, ox: A.ox, oy: A.oy, w: A.deck.width, h: A.deck.height, flat: true, cull: max(A.deck.width, A.deck.height), kind: 'bridge' });
    for (const r of A.rails) props.push({ img: r.img, x: b.x + r.x, y: b.y + r.y, ox: r.ox, oy: r.oy, w: r.img.width, h: r.img.height, kind: 'rail' }); L.keep(b.x, b.y, b.hl + 20);
  }
  o.build(L);
  props.sort((a, b) => a.y - b.y); for (const p of props) { if (p.h) maxPropH = max(maxPropH, p.h); if (p.flat) flats.push(p); }
  const paint = typeof o.floor === 'function' ? o.floor : FLOOR[o.floor || 'snow'];
  function chunk(ci, cj) {
    const { c, g } = makeCanvas(CH, CH), id = g.createImageData(CH, CH), buf = new Uint32Array(id.data.buffer), x0 = ci * CH, y0 = cj * CH;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
      const wx = x0 + x, wy = y0 + y, h = hash2(wx, wy), rv = river(wx, wy); let q;
      if (rv > 0) { q = rv < 0.16 ? (h < 0.2 ? K.shelf2 : K.shelf) : rv < 0.24 ? K.wEdge : vnoise(wx * 0.045, wy * 0.045, 4) > 0.74 ? K.floe : hash2(wx >> 2, wy) < 0.05 ? K.waterH : ((wx + (wy >> 2)) & 15) < 8 ? K.water : K.water2; }
      else if (edge(wx, wy) <= 0) q = o.wild ? o.wild(wx, wy, h) : h < 0.08 ? K.forestS : h > 0.997 ? K.needle : K.forest;
      else {
        const lv = ice(wx, wy), tv = lv > 0 ? 0 : trail(wx, wy);
        if (lv > 0) { const n = fbm(wx * 0.02, wy * 0.02, 7); q = lv < 0.03 ? K.rimD : lv < 0.09 ? K.rim : abs(vnoise(wx * 0.011, wy * 0.011, 3) - 0.5) < 0.006 && vnoise(wx * 0.006, wy * 0.006, 12) > 0.4 ? K.crack : n > 0.68 ? K.lakeS : n > 0.55 ? K.lakeL : K.lake; }
        else if (tv > 0) q = tv < 0.12 && h < 0.5 ? K.trodE : K.trod;
        else q = paint(wx, wy, h);
      }
      buf[y * CH + x] = q;
    }
    g.putImageData(id, 0, 0); return c;
  }
  // (a long course is never kept whole: the pieces seen longest ago are let go)
  const cache = new Map(), most = o.keep || 200, get = (ci, cj) => { const k = ci + ',' + cj; let c = cache.get(k); if (c) { if (cache.size > most * 0.8) { cache.delete(k); cache.set(k, c); } return c; } c = chunk(ci, cj); cache.set(k, c); if (cache.size > most) cache.delete(cache.keys().next().value); return c; };
  const outside = (x, y) => (edge(x, y) <= 0.02 || river(x, y) > 0.14) && !(spans.length && over(x, y));
  function blockedPoint(x, y) {
    if (outside(x, y)) return true;
    for (const r of dyn) if (x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) return true;
    for (const s of solids) if (x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1) return true;
    return false;
  }
  const hitRound = (x, y, pad) => { const l = grid.get(cell(x, y)); if (l) for (const q of l) { const dx = x - q.x, dy = y - q.y, r = q.r + pad; if (dx * dx + dy * dy < r * r) return true; } return false; };
  const zones = o.zones || [];
  return {
    pvp: o.id, name: o.name, W, H, dark: o.dark ?? 0.5, song: o.song, props, fgTrees: [], maxPropH, zones, dests: [], pois: [], secrets: [], caches: [], presents: [], encounters: [], trails: [], hub: { x: o.cx, y: o.cy, r: 100 },
    cx: o.cx, cy: o.cy, rx: o.rx, ry: o.ry, sigils: o.sigils || [], yard: o.yard, homes: o.homes || [], rests: o.rests || [], lights, smokes, interact, start: o.start || { x: o.cx, y: o.cy }, outer: o.outer || [], dyn, tint: o.tint, ...o.more,
    setArena(a) { arena = a; }, getArena: () => arena, zone: () => null, bossZone: () => null, terrainAt: () => 1, isOpen: (x, y) => !outside(x, y), isIce: (x, y) => ice(x, y) > 0,
    // the ground as the map draws it (the numbers are those of terrainAt in world.js)
    mapAt: (x, y) => (spans.length && over(x, y) ? 6 : river(x, y) > 0.05 ? 3 : edge(x, y) <= 0 ? 0 : ice(x, y) > 0 ? 4 : trail(x, y) > 0 ? 2 : 1),
    zoneAt(x, y) { for (const z of zones) if (hypot(z.x - x, z.y - y) < z.r) return z; return null; },
    blocked: blockedPoint, free: L.free,
    hitBox(nx, ny, hw, hh, ox, oy) {
      if (arena && hypot(nx - arena.x, (ny - arena.y) * 1.25) > arena.r) return true;
      if (blockedPoint(nx - hw, ny - hh) || blockedPoint(nx + hw, ny - hh) || blockedPoint(nx - hw, ny + 1) || blockedPoint(nx + hw, ny + 1)) return true;
      return hitRound(nx, ny - hh / 2, hw) && (ox === undefined || !hitRound(ox, oy - hh / 2, hw));
    },
    drawGround(ctx, cx, cy, vw, vh) { for (let j = floor(cy / CH); j <= floor((cy + vh) / CH); j++) for (let i = floor(cx / CH); i <= floor((cx + vw) / CH); i++) ctx.drawImage(get(i, j), i * CH - cx, j * CH - cy); },
    prefetch(cx, cy, vw, vh) { for (let j = floor((cy - 160) / CH); j <= floor((cy + vh + 160) / CH); j++) for (let i = floor((cx - 200) / CH); i <= floor((cx + vw + 200) / CH); i++) if (i >= 0 && j >= 0 && i * CH < W && j * CH < H && !cache.has(i + ',' + j)) { get(i, j); return; } },
    visibleProps(cx, cy, vw, vh) {
      let lo = 0, hi = props.length; while (lo < hi) { const m = (lo + hi) >> 1; if (props[m].y < cy - 4) lo = m + 1; else hi = m; }
      const out = [], end = cy + vh + maxPropH;
      for (let i = lo; i < props.length && props[i].y < end; i++) { const p = props[i]; if (!(p.x - p.ox > cx + vw || p.x - p.ox + p.w < cx || p.y - p.oy > cy + vh)) out.push(p); }
      for (const p of flats) { const q = p.cull || 90; if ((p.y < cy - 4 || p.cull) && !out.includes(p) && p.y + q > cy && p.y - q < cy + vh && p.x + q > cx && p.x - q < cx + vw) out.unshift(p); }
      return out;
    },
  };
}
// a wood that closes a place in: trees wherever `where` says, thinning toward its edge
export function wood(L, W, H, where, art, { sx = 34, sy = 27, birch = 0.06, dead = 0.03 } = {}) {
  const R = L.R;
  for (let y = 30; y < H - 4; y += sy) for (let x = 14; x < W; x += sx) {
    const px = x + (R() - 0.5) * sx * 0.9, py = y + (R() - 0.5) * sy * 0.9, a = where(px, py), q = R(), pick = R(); if (a <= 0 || (a < 1 && q > a)) continue;
    const set = pick < birch ? art.birches : pick < birch + dead ? art.dead : pick < 0.2 ? art.saplings : art.pines;
    L.add(set[floor(R() * set.length)], px, py);
  }
}

/* ---------------------------------------------------------------- drawn on the ground */
const dots = (ctx, x, y, r, n, w, sq, off = 0, gap = 0) => { for (let i = 0; i < n; i++) { if (gap && i % gap === 0) continue; const a = (i / n) * TAU + off; ctx.fillRect(round(x + cos(a) * r - w / 2), round(y + sin(a) * r * sq - w / 2), w, w); } };
export { K as TINTS, FLOOR };
export const SIGIL_R = 36, DECK = { w: 92, h: 44 };
// the sigil: rings and runes in the colour of its kind of match. S.heat (0-1) is how awake it is, S.left the seconds to go
function drawSigil(ctx, x, y, t, S) {
  const c = MODE_COLOR[S.mode], h = S.heat || 0, sq = 0.62, n = MODES[S.mode].max, r = SIGIL_R;
  ctx.save(); ctx.globalAlpha = 0.24 + h * 0.2; ctx.fillStyle = '#2a3658'; for (let q = -r - 5; q <= r + 5; q++) { const w = round(Math.sqrt((r + 5) ** 2 - q * q)); if (q % 1 === 0) ctx.fillRect(x - w, y + round(q * sq), w * 2, 1); }
  ctx.fillStyle = c; ctx.globalAlpha = 0.6 + h * 0.4; dots(ctx, x, y, r + 3, 110, 2, sq); ctx.globalAlpha = 0.45 + h * 0.4; dots(ctx, x, y, r - 5, 72, 1, sq, t * 0.2, 6);
  // one star of light for each fighter it waits for, lit as they come
  for (let i = 0; i < n; i++) { const a = -PI / 2 + (i / n) * TAU + t * 0.12, px = round(x + cos(a) * (r - 14)), py = round(y + sin(a) * (r - 14) * sq), on = i < (S.n || 0); ctx.globalAlpha = on ? 1 : 0.5; ctx.fillStyle = on ? '#ffffff' : c; ctx.fillRect(px - 3, py, 7, 1); ctx.fillRect(px, py - 2, 1, 5); if (on) { ctx.fillStyle = c; ctx.fillRect(px - 1, py - 1, 3, 3); } }
  // the mark in the middle
  ctx.globalAlpha = 0.75 + h * 0.25; ctx.fillStyle = c; const m = { duel: [[-7, -5, 14, 2], [-7, 4, 14, 2], [-1, -8, 2, 16]], open: [[-8, -6, 3, 3], [-5, -3, 3, 3], [-2, 0, 4, 2], [2, -3, 3, 3], [5, -6, 3, 3], [-5, 2, 3, 3], [2, 2, 3, 3], [-8, 4, 3, 3], [5, 4, 3, 3]], teams: [[-8, -5, 5, 10], [3, -5, 5, 10], [-3, -1, 6, 2]], ffa: [[-1, -8, 2, 16], [-9, -1, 18, 2], [-5, -5, 3, 3], [3, -5, 3, 3], [-5, 3, 3, 3], [3, 3, 3, 3]],
    waves: [[-9, -5, 4, 2], [-5, -7, 4, 2], [-1, -5, 4, 2], [3, -7, 4, 2], [-9, 1, 4, 2], [-5, -1, 4, 2], [-1, 1, 4, 2], [3, -1, 4, 2], [-9, 7, 4, 2], [-5, 5, 4, 2], [-1, 7, 4, 2], [3, 5, 4, 2]],
    trial: [[-8, 3, 16, 4], [-8, -5, 3, 8], [5, -5, 3, 8], [-1, -7, 3, 10], [-5, -1, 3, 4], [3, -1, 3, 4]], sled: [[-8, 4, 14, 2], [6, 1, 2, 4], [-7, -2, 12, 3], [-5, 1, 2, 3], [2, 1, 2, 3]], lamps: [[-4, -6, 8, 2], [-5, -4, 2, 9], [3, -4, 2, 9], [-4, 5, 8, 2], [-1, -2, 3, 5], [-1, -9, 2, 3]] }[S.mode];
  for (const [a, b, w, k] of m) ctx.fillRect(x + a, y + round(b * 0.8), w, k);
  // light rising while it counts
  if (h > 0.02) { ctx.globalCompositeOperation = 'screen'; for (let i = 0; i < 34 * h; i++) { const a = i * 2.4 + t * 0.6, u = (t * 0.7 + i * 0.13) % 1, px = x + cos(a) * r * (0.4 + (i % 7) / 9), py = y + sin(a) * r * sq * (0.4 + (i % 5) / 7) - u * 44; ctx.globalAlpha = h * (1 - u); ctx.fillRect(round(px), round(py), 1, 3 + (i % 3)); } }
  ctx.restore();
}
const decks = new Map();
// the onlookers' platform: planks on posts, with a rail at the back
function deckArt(c) {
  if (decks.has(c)) return decks.get(c);
  const w = DECK.w, h = DECK.h, { c: cv, g } = makeCanvas(w + 8, h + 14), f = (x, y, a, b, q) => { g.fillStyle = q; g.fillRect(x, y, a, b); };
  f(0, 4, w + 8, h + 8, '#1f1a22'); f(1, 5, w + 6, h, '#5e4033'); for (let i = 0; i < 6; i++) { f(2, 6 + i * 7, w + 4, 6, i % 2 ? '#8a6448' : '#957052'); f(2, 6 + i * 7, w + 4, 1, '#a88463'); f(12 + ((i * 37) % 70), 7 + i * 7, 1, 5, '#5e4033'); }
  f(1, h + 5, w + 6, 6, '#47301f'); for (let x = 6; x < w + 6; x += 15) f(x, h + 6, 3, 6, '#2e2017'); for (let x = 2; x < w + 6; x += 3) if (hash2(x, 4) < 0.6) f(x, 5, 3, 2, '#f2f6fa');
  f(2, 6, w + 4, 2, c); decks.set(c, cv); return cv;
}

/* ---------------------------------------------------------------- the lobby */
const HOMES = [
  ['"Come to watch, or come to win?" A chair scrapes. "Soup either way."'], ['A sign on the door: "Mittens mended. Pride also."'],
  ['"My sister won nine in a row last winter. She still can\'t find her other boot."'], ['The door opens a crack. "The hares are not for chasing," says somebody small, and it shuts again.'],
  ['"The ground on the south side hums when it\'s going to be a good one. Go on, put your ear to it."'], ['Laughter inside, and the clack of wooden pieces. "Your move, Grandpa. It has been your move since supper."'],
];
export function buildLobby(art) {
  const W = 3900, H = 3420, cx = 1950, cy = 1690, RX = 900, RY = 760, E = (x, y) => hypot((x - cx) / RX, (y - cy) / RY);
  const D = 590, DY = 500, sig = [['duel', 0, -DY], ['open', D + 40, 0], ['teams', -D - 40, 0], ['ffa', 0, DY]].map(([mode, x, y]) => ({ mode, x: cx + x, y: cy + y, n: 0, heat: 0, deck: { x: cx + x + (x ? 0 : 128), y: cy + y + (x ? -112 : 4) } }));
  // each road runs on past its sigil, over the river, to a land of its own
  const outer = [['trial', 0, -1175], ['sled', 1385, 0], ['lamps', -1385, 0], ['waves', 0, 1175]].map(([mode, x, y]) => ({ mode, x: cx + x, y: cy + y, n: 0, heat: 0, rx: x ? 330 : 350, ry: 262 })), all = [...sig, ...outer];
  const legs = sig.map((s, i) => { const a = atan2(s.y - cy, s.x - cx), L = hypot(s.x - cx, s.y - cy), o = outer[i], M = hypot(o.x - cx, o.y - cy), bu = (abs(cos(a)) > 0.5 ? RX : RY) * 1.07; return { a, L, M, bu, s, o }; });
  const bridges = legs.map((l) => ({ x: cx + round(cos(l.a) * l.bu), y: cy + round(sin(l.a) * l.bu), dx: abs(round(cos(l.a))), dy: abs(round(sin(l.a))), hl: abs(cos(l.a)) > 0.5 ? 112 : 98, hw: 27 }));
  // beyond the river: how far from a land's middle (1 = its edge), and from the straight road that leads there
  const LE = (x, y) => min(...outer.map((o) => hypot((x - o.x) / o.rx, (y - o.y) / o.ry))), far = (x, y) => { let d = 1e9; for (const l of legs) { const dx = x - cx, dy = y - cy, u = dx * cos(l.a) + dy * sin(l.a), v = -dx * sin(l.a) + dy * cos(l.a); if (u > l.bu - 40 && u < l.M) d = min(d, abs(v)); } return d; };
  // how far a point is from a road (they wander a little)
  const off = (x, y) => { let d = 1e9; for (const l of legs) { const dx = x - cx, dy = y - cy, u = dx * cos(l.a) + dy * sin(l.a), v = -dx * sin(l.a) + dy * cos(l.a); if (u > -20 && u < l.M + 10) d = min(d, abs(v - sin(u * 0.012 + l.a) * 26 * max(0, min(1, u / 120, (l.L - u) / 120)))); } return d; };
  const zones = [
    { id: 'n', name: 'Runestone Rise  -  Duel', x: sig[0].x, y: sig[0].y, r: 190 }, { id: 'e', name: 'The Broken Gate  -  Open Duel', x: sig[1].x, y: sig[1].y, r: 190 },
    { id: 'w', name: 'Twin Camps  -  Teams', x: sig[2].x, y: sig[2].y, r: 190 }, { id: 's', name: 'Boulder Ring  -  Free-for-all', x: sig[3].x, y: sig[3].y, r: 190 }, { id: 'v', name: 'Merrymeet', x: cx, y: cy, r: 250 },
    ...[['The Giant\'s Table  -  Boss Challenge', 0], ['Halfmoon Hill  -  Sled Race', 1], ['Lampwick  -  Lamplighters', 2], ['The Last Fence  -  Endless Waves', 3]].map(([name, i]) => ({ id: 'o' + i, name, x: outer[i].x, y: outer[i].y, r: 300 })),
  ];
  const yard = [], homes = [], rests = [], pond = { x: cx + 400, y: cy - 330 };
  const spec = {
    id: 'lobby', name: 'Merrymeet', seed: 20270101, W, H, cx, cy, rx: RX, ry: RY, floor: 'snow', dark: 0.5, song: 'lantern', zones, sigils: all, outer, bridges, yard, homes, rests, start: { x: cx, y: cy + 96 },
    edge: (x, y) => max((1.1 - E(x, y)) * 7, (1 - LE(x, y)) * 6, (62 - far(x, y)) / 30), river: (x, y) => 1 - abs(E(x, y) - 1.07) * 15,
    trail: (x, y) => max((34 - off(x, y)) / 22, (118 - hypot(x - cx, (y - cy) * 1.15)) / 30, ...all.map((s) => (76 - hypot(x - s.x, (y - s.y) * 1.3)) / 26), (56 - hypot(x - cx + 330, (y - cy - 250) * 1.4)) / 26),
    ice: (x, y) => (96 - hypot(x - pond.x, (y - pond.y) * 1.35)) / 26,
    build(L) {
      const { R } = L, pick = (l) => l[floor(R() * l.length)];
      // the middle: a great tree, and a fire people keep
      L.solid(art.xmas, cx, cy - 34, 12); L.light(cx, cy - 90, 120, { c: '255,210,120' }); L.light(cx, cy - 40, 90);
      L.add(art.campfire, cx, cy + 58); L.circ(cx, cy + 53, 13); L.light(cx, cy + 46, 150, { flicker: true }); L.keep(cx, cy, 130);
      for (const [dx, dy] of [[-50, 62], [50, 62], [-32, 92], [32, 92]]) { L.add(art.log, cx + dx, cy + dy); L.circ(cx + dx, cy + dy - 4, 9); }
      // houses, in the four corners between the roads
      const at = [[-196, -118], [196, -118], [-206, 130], [206, 130], [-330, -196], [330, 206]];
      at.forEach(([dx, dy], i) => { const h = art.huts[i % 3], x = cx + dx, y = cy + dy; L.add(h, x, y); L.rect(x - h.w / 2 + 6, y - 34, x + h.w / 2 - 6, y); L.keep(x, y - 10, 74); homes.push({ x, y: y + 8 }); L.talk({ x, y: y + 8, r: 24, label: 'Knock', text: HOMES[i] }); });
      const S = (spr, dx, dy, r) => L.solid(spr, cx + dx, cy + dy, r);
      S(art.well, -112, -70, 14); S(art.stall, 122, -66, 20); S(art.board, 96, 44, 8); S(art.woodpile, -262, 150, 14); S(art.barrel, 158, -84, 7); S(art.crate, 174, -70, 8); S(art.barrel, -150, 146, 7); S(art.sled, 262, 156, 12); S(art.snowman, -96, 40, 8); S(art.snowman, 270, -96, 8); S(art.crate, -258, -98, 8);
      L.talk({ x: cx + 96, y: cy + 52, r: 24, label: 'Read', text: ['Merrymeet. The board is covered in frost, chalk and old ribbons:', '"NORTH, the runes: one on one, and the ground makes you equals. EAST, the gate: one on one, as you are."', '"WEST, the camps: two and two. SOUTH, the stones: everyone for themselves."', '"Stand on the light and say you\'re ready. The benches beside it are for watching. Nobody has ever been thrown off a bench."', '"OVER THE BRIDGES, together or alone. North: the Giant\'s Table, and whoever is sitting at it this hour. East: sleds. South: the Last Fence, and all that leans on it. West: Lampwick wants its lamps lit."', '"No titles to be had across the water. There are prizes."'] });
      L.talk({ x: cx + 122, y: cy - 54, r: 26, label: 'Look', text: ['Hot cider, honey nuts, and ribbons in every colour. A card leans on the jar: "Winners pay. Losers eat free."'] });
      L.talk({ x: cx - 112, y: cy - 58, r: 24, label: 'Look', text: ['Far down in the well, something like a star. Every so often it blinks.'] });
      // lanterns down both sides of the roads
      for (const l of legs) for (let u = l.L + 176, k = 0; u < l.M - 120; u += 96, k++) { if (abs(u - l.bu) < 104) continue; const w = k % 2 ? 44 : -44; L.solid(art.lantern, cx + cos(l.a) * u - sin(l.a) * w, cy + sin(l.a) * u + cos(l.a) * w, 4); }
      for (const b of bridges) for (const e of [-1, 1]) L.solid(art.lantern, b.x + (b.dx * (b.hl + 6) - b.dy * (b.hw + 9)) * e, b.y + (b.dy * (b.hl + 6) + b.dx * (b.hw + 9)) * e + 2, 4);
      for (const l of legs) for (let u = 150, k = 0; u < l.L - 90; u += 92, k++) { const s = k % 2 ? 1 : -1, w = sin(u * 0.012 + l.a) * 26 * min(1, u / 120, (l.L - u) / 120) + s * 46; L.solid(art.lantern, cx + cos(l.a) * u - sin(l.a) * w, cy + sin(l.a) * u + cos(l.a) * w, 4); }
      // the practice yard
      const yx = cx - 330, yy = cy + 250; for (let k = 0; k < 4; k++) { const x = yx - 87 + k * 58, y = yy + (k % 2) * 20 - 10; yard.push({ x, y, big: k === 3 }); } L.keep(yx, yy, 128);
      for (let k = 0; k < 14; k++) { const x = yx - 114 + k * 17.6; L.add(art.fence, x, yy - 46); } L.rect(yx - 122, yy - 52, yx + 122, yy - 46);
      L.solid(art.sign, yx + 112, yy + 44, 6); L.talk({ x: yx + 112, y: yy + 52, r: 24, label: 'Read', text: ['"Straw men. Hit them as hard as you like: they keep count and hold no grudge."'] }); L.solid(art.lantern, yx - 126, yy + 26, 4); L.solid(art.lantern, yx + 134, yy - 34, 4);
      // the four grounds
      for (const s of sig) {
        const c = MODE_COLOR[s.mode], rgb = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(','), d = s.deck; L.keep(s.x, s.y, 92); L.keep(d.x, d.y, 66);
        L.own(s.x, s.y, (ctx, ox, oy, t) => drawSigil(ctx, round(s.x - ox), round(s.y - oy), t, s), true); s.lamp = { x: s.x, y: s.y, r: 96, c: rgb, cold: true }; L.light(s.x, s.y, 96, { c: rgb }); L.light(d.x, d.y - 6, 60);
        L.own(d.x, d.y, (ctx, ox, oy) => { const im = deckArt(c); ctx.drawImage(im, round(d.x - ox - im.width / 2), round(d.y - oy - im.height / 2)); }, true);
        L.solid(art.lantern, d.x - 54, d.y + 6, 4); L.solid(art.lantern, d.x + 54, d.y + 6, 4);
      }
      const ring = (s, n, r, fn) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + PI / n, x = s.x + cos(a) * r, y = s.y + sin(a) * r * 0.78; if (off(x, y) > 44 && hypot(x - s.deck.x, (y - s.deck.y) * 1.5) > 78) fn(x, y, i); } };
      ring(sig[0], 10, 138, (x, y, i) => (i % 3 === 2 ? L.solid(art.crystals[i % 2], x, y, 12) : L.solid(art.runes[i % 2], x, y, 8)));
      ring(sig[1], 9, 144, (x, y, i) => (i % 3 === 0 ? (L.add(art.walls[i % 2], x, y), L.rect(x - 28, y - 10, x + 28, y), L.keep(x, y, 40)) : L.solid(art.pillars[i % 2], x, y, 9)));
      ring(sig[2], 8, 150, (x, y, i) => (i % 2 ? L.solid(art.log, x, y, 11) : (L.add(art.tent, x, y), L.rect(x - 22, y - 14, x + 22, y), L.keep(x, y, 36))));
      ring(sig[3], 9, 142, (x, y, i) => (i % 3 === 1 ? (L.add(art.campfire, x, y), L.circ(x, y - 4, 12), L.light(x, y - 8, 100, { flicker: true }), L.keep(x, y, 26)) : L.solid(art.boulder, x, y, 18, -8)));
      // the four lands over the river
      for (const s of outer) {
        const c = MODE_COLOR[s.mode], rgb = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(','); L.keep(s.x, s.y, 96); L.own(s.x, s.y, (ctx, ox, oy, t) => drawSigil(ctx, round(s.x - ox), round(s.y - oy), t, s), true); L.light(s.x, s.y, 100, { c: rgb });
      }
      const T = outer[0], G = outer[1], V = outer[2], F = outer[3], put = (o, spr, dx, dy, r, py) => L.solid(spr, o.x + dx, o.y + dy, r, py), wall = (o, spr, dx, dy) => { const x = o.x + dx, y = o.y + dy; L.add(spr, x, y); L.rect(x - spr.w / 2 + 4, y - 12, x + spr.w / 2 - 4, y); L.keep(x, y, spr.w / 2 + 12); };
      // the Giant's Table: a hall for somebody very large, long since roofless
      for (const q of [-1, 1]) { for (const [dx, dy] of [[118, -96], [196, -40], [204, 48], [128, 104]]) put(T, art.pillars[dy > 0 ? 1 : 0], dx * q, dy, 9); wall(T, art.walls[q > 0 ? 1 : 0], 244 * q, -84); wall(T, art.walls[1], 74 * q, -196); for (const [dx, dy] of [[86, -128], [150, 146]]) { L.add(art.campfire, T.x + dx * q, T.y + dy); L.circ(T.x + dx * q, T.y + dy - 4, 12); L.light(T.x + dx * q, T.y + dy - 8, 100, { flicker: true }); L.keep(T.x + dx * q, T.y + dy, 24); } }
      put(T, art.altar, 0, -138, 22); L.light(T.x, T.y - 150, 90, { c: '255,214,110' }); L.talk({ x: T.x, y: T.y - 124, r: 34, label: 'Look', text: ['A table of black stone, far too high to sit at. The chairs are gone. Somebody has laid a place at it anyway: one plate, one spoon, no dust.'] });
      put(T, art.sign, 62, 118, 6); L.talk({ x: T.x + 62, y: T.y + 126, r: 24, label: 'Read', text: ['"A new guest every hour, on the hour, and never in a good mood. Bring friends. Bring more friends than that."', 'Under it, scratched with something sharp: "We brought four. It was not enough. The prize is real, though. I saw it."'] });
      // Halfmoon Hill: where the sleds are kept
      for (const [dx, dy] of [[-96, -104], [-40, -128], [30, -124], [92, -104], [150, -60]]) put(G, art.sled, dx, dy, 13); for (const [dx, dy] of [[214, -34], [232, 22], [206, 58]]) { L.add(art.piles[2], G.x + dx, G.y + dy); L.keep(G.x + dx, G.y + dy, 30); } put(G, art.snowman, 158, 70, 8); put(G, art.snowman, 178, 104, 8); put(G, art.barrel, -132, -86, 7); put(G, art.woodpile, -150, 112, 14); put(G, art.tent, 60, 150, 20); put(G, art.lantern, 122, 108, 4); put(G, art.lantern, 150, -96, 4); put(G, art.lantern, -112, 116, 4);
      put(G, art.sign, -70, 84, 6); L.talk({ x: G.x - 70, y: G.y + 92, r: 24, label: 'Read', text: ['"The hill does the pushing. You do the rest."', '"LEAN to steer. DASH to fly. ROLL to hop whatever you should have steered round. Anything you throw will slow them down and nobody will be hurt. Nobody has been hurt since the goose."'] });
      // Lampwick: a street of dark houses and cold lamps
      for (const [dx, dy, i] of [[-190, -96, 0], [-60, -160, 1], [96, -140, 2], [-200, 104, 2], [110, 158, 0]]) { const h = art.darkHut || art.huts[i], x = V.x + dx, y = V.y + dy; L.add(h, x, y); L.rect(x - h.w / 2 + 6, y - 30, x + h.w / 2 - 6, y); L.keep(x, y - 10, 66); }
      for (const [dx, dy] of [[-112, -58], [104, -66], [-118, 66], [108, 66]]) { const x = V.x + dx, y = V.y + dy; L.add({ ...art.lantern, light: null }, x, y); L.circ(x, y - 3, 4); L.keep(x, y, 18); } put(V, art.lantern, 24, 108, 4);
      put(V, art.sign, 62, 100, 6); L.talk({ x: V.x + 62, y: V.y + 108, r: 24, label: 'Read', text: ['"LAMPWICK. Seven lamps, one hearth, one long night."', '"Stand by a lamp and it will catch. Leave it, and something will come along and pinch it out. We have never seen what. We have heard it breathing."', '"Whoever is still here at dawn gets breakfast."'] });
      // the Last Fence
      for (let k = -5; k <= 5; k++) { if (abs(k) < 2) continue; L.add(art.fence, F.x + k * 19, F.y + 118 + (k % 2) * 2); L.add(art.fence, F.x + k * 19, F.y + 126); } L.rect(F.x - 106, F.y + 108, F.x - 28, F.y + 126); L.rect(F.x + 28, F.y + 108, F.x + 106, F.y + 126);
      for (const q of [-1, 1]) { put(F, art.tent, 150 * q, -84, 20); put(F, art.log, 118 * q, -34, 11); put(F, art.boulder, 210 * q, 60, 18, -8); put(F, art.crate, 96 * q, 92, 8); L.add(art.campfire, F.x + 176 * q, F.y - 26); L.circ(F.x + 176 * q, F.y - 30, 12); L.light(F.x + 176 * q, F.y - 34, 110, { flicker: true }); L.keep(F.x + 176 * q, F.y - 26, 26); } put(F, art.strawTarget || art.stump, -60, 92, 8); put(F, art.barrel, 122, 74, 7);
      put(F, art.sign, 72, -92, 6); L.talk({ x: F.x + 72, y: F.y - 84, r: 24, label: 'Read', text: ['"They come up the hill in lots. Each lot is worse than the last lot. Between lots there is a chest."', '"Best so far: scratched out. Best so far: scratched out. Best so far: \'long enough\'."'] });
      // the rest is forest, thick at the river and open near the houses
      L.keep(pond.x, pond.y, 118); for (const o of outer) rests.push({ x: o.x - 200, y: o.y + (o.mode === 'waves' ? -120 : 130) }); rests.unshift({ x: pond.x - 130, y: pond.y + 60 }); rests.push({ x: cx - 470, y: cy - 330 }, { x: cx + 480, y: cy + 330 }, { x: cx - 520, y: cy + 380 });
      const wild = (x, y) => { const e = E(x, y); if (L.river(x, y) > -0.35) return 0; if (e > 1.07) { const q = max(0, (y - cy) / RY), o = outer.reduce((a, b) => (hypot(b.x - x, b.y - y) < hypot(a.x - x, a.y - y) ? b : a)), le = LE(x, y) - 0.3 * max(0, (y - o.y) / o.ry); if (far(x, y) < 74) return 0; if (LE(x, y) < 0.98) return L.free(x, y, 14) && L.free(x, y - 70, 4) && hypot(x - o.x, y - o.y) > 176 ? 0.1 : 0; return (e < 1.34 + 0.16 * q && e > 1.12 + 0.16 * q && le > 1.02) || (le > 1.04 && le < 1.6) ? 1 : 0; } if (off(x, y) < 58 || !L.free(x, y, 16) || !L.free(x, y - 70, 4) || !L.free(x, y - 120, -8) || hypot(x - cx, y - cy) < 250) return 0; if (sig.some((s) => hypot(x - s.x, y - s.y) < 196)) return 0; return e > 0.9 ? 0.55 : fbm(x * 0.006, y * 0.006, 77) > 0.52 ? 0.42 : 0.045; };
      const n0 = L.R, trees = []; const add = L.add; L.add = (spr, x, y, q) => { trees.push([x, y]); return add(spr, x, y, q); }; wood(L, W, H, wild, art); L.add = add;
      for (const [x, y] of trees) if (E(x, y) < 1.02 || LE(x, y) < 1) { L.circ(x, y - 3, 6); L.keep(x, y, 18); }
      for (let k = 0; k < 420; k++) { const a = n0() * TAU, d = Math.sqrt(n0()) * 0.97, x = cx + cos(a) * d * RX, y = cy + sin(a) * d * RY, q = n0(); if (off(x, y) < 48 || !L.free(x, y, 12) || L.river(x, y) > -0.4) continue; if (q < 0.34) { L.add(pick(art.bushes), x, y); L.keep(x, y, 22); } else if (q < 0.52) L.solid(pick(art.rocks), x, y, 9); else if (q < 0.62) { L.add(pick(art.piles), x, y); L.keep(x, y, 24); } else if (q < 0.7) L.solid(art.stump, x, y, 7); else if (q < 0.75) L.solid(art.log, x, y, 11); }
    },
  };
  return land(spec);
}

/* ---------------------------------------------------------------- the arenas */
export const ARENA_NAMES = { lake: 'Stillwater', ruins: 'The Old Hall', pines: 'Thornwood', ember: 'The Warm Stones' };
// where fighter number `i` of `n` starts: opposite each other, or shoulder to shoulder in teams
export function spotOf(w, i, n, mode) {
  if (mode === 'teams') { const s = i < 2 ? -1 : 1; return { x: w.cx + s * w.rx * 0.62, y: w.cy + ((i % 2) - 0.5) * 90 }; }
  const a = PI + (i / n) * TAU; return { x: w.cx + cos(a) * w.rx * 0.62, y: w.cy + sin(a) * w.ry * 0.62 };
}
// more (the mini games use these grounds too): { big, bare: no obstacles, name }
export function buildArena(kind, seed, n, art, more = {}) {
  const big = more.big || (n > 2 ? 1.32 : 1), rx = round(330 * big), ry = round(264 * big), W = rx * 2 + 620, H = ry * 2 + 560, cx = W / 2, cy = H / 2 + 20, E = (x, y) => hypot((x - cx) / rx, (y - cy) / ry), r0 = rng(seed);
  // every obstacle has its twin on the other side, so neither side has the better ground
  const pairs = (L, want, r, put) => { if (more.bare) return; let k = 0; for (let t = 0; t < 400 && k < want; t++) { const a = r0() * TAU, d = 0.24 + r0() * 0.6, dx = cos(a) * rx * d, dy = sin(a) * ry * d; if (abs(dy) < 52 && abs(dx) > rx * 0.42 || (n > 2 && abs(d - 0.62) < 0.1)) continue; if (!L.free(cx + dx, cy + dy, r) || !L.free(cx - dx, cy - dy, r)) continue; const s = r0(); for (const q of [1, -1]) { put(cx + dx * q, cy + dy * q, s); } L.keep(cx + dx, cy + dy, r); L.keep(cx - dx, cy - dy, r); k++; } };
  const pick = (l, s) => l[floor(s * l.length)], base = { id: 'arena', name: more.name || ARENA_NAMES[kind], seed: 5000 + (seed % 9973), W, H, cx, cy, rx, ry, edge: (x, y) => (1.02 - E(x, y)) * 8, zones: [], dark: 0.42, song: 'boss' };
  const around = (L, o) => wood(L, W, H, (x, y) => { const e = E(x, y) - 0.34 * max(0, (y - cy) / (ry * E(x, y))) ** 2; return e < 1.09 ? 0 : e < 1.2 ? 0.75 : e < 1.9 ? 1 : 0; }, art, o);
  if (kind === 'lake') return land({ ...base, floor: 'snow', ice: (x, y) => (0.74 - E(x, y)) * 5, build(L) {
    pairs(L, 2 + (n > 2), 40, (x, y, s) => { L.solid(pick(art.crystals, s), x, y, 13); }); pairs(L, 2, 34, (x, y, s) => L.solid(pick(art.rocks, s), x, y, 10));
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + 0.3; L.light(cx + cos(a) * rx * 0.96, cy + sin(a) * ry * 0.96, 80, { cold: true }); } around(L, { birch: 0.42, dead: 0.03 });
  } });
  if (kind === 'ruins') return land({ ...base, floor: 'slabs', build(L) {
    pairs(L, 2 + (n > 2), 52, (x, y, s) => { const w = pick(art.walls, s); L.add(w, x, y); L.rect(x - w.w / 2 + 4, y - 12, x + w.w / 2 - 4, y); }); pairs(L, 3 + (n > 2 ? 2 : 0), 30, (x, y, s) => (s < 0.7 ? L.solid(pick(art.pillars, s), x, y, 9) : L.solid(pick(art.runes, s), x, y, 8)));
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, x = cx + cos(a) * rx * 1.03, y = cy + sin(a) * ry * 1.03; L.add(k % 2 ? art.lantern : art.pillars[k % 4 >> 1], x, y); if (k % 2 === 0) L.light(x, y - 20, 60, { c: '150,190,255' }); } around(L, { dead: 0.1 });
  } });
  if (kind === 'pines') return land({ ...base, floor: 'moss', build(L) {
    pairs(L, 5 + (n > 2 ? 3 : 0), 34, (x, y, s) => { L.add(pick(art.pines, s), x, y); L.circ(x, y - 3, 7); }); pairs(L, 2, 30, (x, y, s) => (s < 0.5 ? L.solid(art.log, x, y, 11) : L.solid(art.stump, x, y, 8))); pairs(L, 4, 20, (x, y, s) => L.add(pick(art.bushes, s), x, y));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; L.add(art.lantern, cx + cos(a) * rx * 1.02, cy + sin(a) * ry * 1.02); } around(L, { sx: 30, sy: 24 });
  } });
  return land({ ...base, floor: 'ember', tint: '40,14,10', wild: (x, y, h) => (h < 0.1 ? K.ashD : h > 0.99 ? K.coal : K.ash), build(L) {
    pairs(L, 3 + (n > 2), 40, (x, y, s) => (s < 0.6 ? L.solid(art.boulder, x, y, 18, -8) : L.solid(pick(art.rocks, s), x, y, 11))); pairs(L, 2, 30, (x, y, s) => { L.add(pick(art.dead, s), x, y); L.circ(x, y - 3, 6); });
    for (let k = 0; k < 22; k++) { const a = r0() * TAU, d = Math.sqrt(r0()), x = cx + cos(a) * d * rx, y = cy + sin(a) * d * ry; L.light(x, y, 54 + r0() * 40, { c: '255,120,60', flicker: true }); if (k < 7) L.smoke(x, y); }
    for (let k = 0; k < 26; k++) { const a = (k / 26) * TAU, x = cx + cos(a) * rx * 1.05, y = cy + sin(a) * ry * 1.06; L.add(k % 3 ? art.boulder : art.rocks[2], x, y); } around(L, { dead: 0.8, birch: 0, sx: 46, sy: 36 });
  } });
}
