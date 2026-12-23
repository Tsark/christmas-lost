// Snowflakes: the shape of every ability, in the menu and as the sigil that lights up under a cast.
// A flake is a center, six stems and three forks on each stem: 25 parts, kept as one number (a bit each).
import { PixBuf, col, makeCanvas, hexRgb } from './util.js';

export const partBit = (arm, fork) => (arm < 0 ? 1 : fork < 0 ? 1 << (1 + arm) : 1 << (7 + arm * 3 + fork));
export const has = (mask, arm, fork) => (mask & partBit(arm, fork)) !== 0;
export function countBits(m) { let n = 0; while (m) { m &= m - 1; n++; } return n; }
export const FULL = (1 << 25) - 1;

const TAU = Math.PI * 2, memo = new Map();
// line segments of a flake of radius 1. passive flakes have shorter, straighter forks
export function segs(kind, v) {
  const key = kind + v;
  if (memo.has(key)) return memo.get(key);
  const out = [], a = kind === 'a';
  for (let arm = 0; arm < 6; arm++) {
    const A = -Math.PI / 2 + (arm * TAU) / 6, at = (d) => [Math.cos(A) * d, Math.sin(A) * d];
    const L = (fork, d0, d1, w) => out.push({ arm, fork, l: [...at(d0), ...at(d1)], w });
    const B = (fork, d, ang, len, w) => { const p = at(d); for (const s of [-1, 1]) out.push({ arm, fork, l: [p[0], p[1], p[0] + Math.cos(A + s * ang) * len, p[1] + Math.sin(A + s * ang) * len], w }); };
    L(-1, 0.2, 0.56, 2);
    if (a) { B(-1, 0.32, 1.05, 0.1 + 0.03 * (v % 3), 1); if (v % 2) B(-1, 0.42, 1.05, 0.08, 1); } else B(-1, 0.36, 1.9, 0.14, 1);
    L(1, 0.58, 0.98, 2); B(1, 0.76, 0.95, a ? 0.12 : 0.08, 1); if (a && v % 3 !== 1) B(1, 0.87, 0.95, 0.07, 1);
    for (const [fork, s] of [[0, -1], [2, 1]]) {
      const p = at(0.52), F = A + s * (a ? 0.92 : 1.1), len = a ? 0.36 : 0.3, c = Math.cos(F), n = Math.sin(F);
      out.push({ arm, fork, l: [...p, p[0] + c * len, p[1] + n * len], w: 2 });
      const m = [p[0] + c * len * 0.62, p[1] + n * len * 0.62];
      for (const t of [-0.9, 0.9]) out.push({ arm, fork, l: [...m, m[0] + Math.cos(F + t) * 0.09, m[1] + Math.sin(F + t) * 0.09], w: 1 });
    }
  }
  memo.set(key, out);
  return out;
}
// where each clickable part sits (radius 1)
export function nodes(kind) {
  const o = [], a = kind === 'a';
  for (let arm = 0; arm < 6; arm++) {
    const A = -Math.PI / 2 + (arm * TAU) / 6, p = [Math.cos(A) * 0.52, Math.sin(A) * 0.52], len = a ? 0.36 : 0.3;
    o.push({ arm, fork: -1, x: Math.cos(A) * 0.55, y: Math.sin(A) * 0.55 }, { arm, fork: 1, x: Math.cos(A), y: Math.sin(A) });
    for (const [fork, s] of [[0, -1], [2, 1]]) { const F = A + s * (a ? 0.92 : 1.1); o.push({ arm, fork, x: p[0] + Math.cos(F) * len, y: p[1] + Math.sin(F) * len }); }
  }
  return o;
}
export const hexPts = (x, y, r, a0 = 0) => [0, 1, 2, 3, 4, 5].map((i) => [x + Math.cos(a0 + (i * TAU) / 6) * r, y + Math.sin(a0 + (i * TAU) / 6) * r]);
export function disc(g, x, y, r, c) { g.fillStyle = c; for (let j = -Math.ceil(r); j <= r; j++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - j * j))); g.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2 + 1, 1); } }
export function stroke(g, x0, y0, x1, y1, w, c) {
  g.fillStyle = c; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.3));
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; if (w <= 3) g.fillRect(Math.round(x - (w - 1) / 2), Math.round(y - (w - 1) / 2), w, w); else disc(g, x, y, (w - 1) / 2, c); }
}
export function poly(g, pts, c) {
  g.fillStyle = c; let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const xs = [], yc = y + 0.5;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) g.fillRect(Math.round(xs[k]), y, Math.round(xs[k + 1]) - Math.round(xs[k]), 1);
  }
}
export const rgba = (h, a) => { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; };
export const mix = (a, b, t) => { const p = hexRgb(a), q = hexRgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/* ---- icons, 13 x 13: a few by hand, the rest from little drawing instructions ----
   c x,y,r color   r x,y,w,h color   l x0,y0,x1,y1 color   p x,y,x,y,... color   d x,y color */
const PAL = { k: '#1a1220', w: '#f5f1ea', r: '#d8433b', R: '#8e2b2b', g: '#3f9a4a', G: '#7dff9a', y: '#ffd36b', Y: '#c98a2a', b: '#9fdcff', B: '#5b94cd', D: '#2d5fc0', n: '#b8743a', N: '#6a4022', s: '#a8adb8', S: '#5c6270', p: '#e8a0a8', v: '#b08aff', o: '#ff8a2a', t: '#d8c08a' };
const HAND = {
  grapple: ['....ss.......', '...s..s......', '...s..s......', '....ss.......', '....ss....b..', '.....ss..bwb.', '......ss..b..', 's......ss....', 'ss......ss..s', '.ss......ss.s', '..ss......sss', '...ssssssssss', '.....sssssss.'],
  slam: ['..rrrrrrrr...', '.rRrrrrrrRr..', '.rrwwwwwwrr..', '.rRrrrrrrRr..', '..rrrrrrrr...', '.....nn......', '.....nn......', '.....nn......', '.....nn......', '.....nn......', 'y....nn....y.', '.y..yyyy..y..', '..yy....yy...'],
  twirl: ['....rrrrr....', '..rrwwwrrrr..', '.rrww..wwrrr.', '.rww.rr..wwr.', 'rrw.rwwrr.wrr', 'rw.rwrrwwr.wr', 'rw.rwrkrwr.wr', 'rw.rwwrrwr.wr', 'rrw.rrwwr.wrr', '.rww..rr.wwr.', '.rrrww..wwrr.', '..rrrrwwwrr..', '....rrrrr....'],
  charge: ['n.n.......n.n', 'n.n.n...n.n.n', 'nnn.n...n.nnn', '..nnn...nnn..', '...nn...nn...', '....nnnnn....', '...NnnnnnN...', '..NNnnnnnNN..', '...nknnnkn...', '...nnnnnnn...', '....nnnnn....', '....nrrrn....', '.....rrr.....'],
  guard: ['.nnnnnnnnnnn.', '.nwwwwwwwwwn.', '.nwnnnnnnnwn.', '.nwnrnnnrnwn.', '.nwnnnnnnnwn.', '.nwnnngnnnwn.', '.nwnnnnnnnwn.', '..nwnrnrnwn..', '..nwnnnnnwn..', '...nwnnnwn...', '....nwwwn....', '.....nnn.....', '......n......'],
  bell: ['......y......', '.....yyy.....', '....ywyyy....', '...ywyyyyy...', '...ywyyyyy...', '...yyyyyyy...', '..ywyyyyyyy..', '..ywyyyyyyy..', '..yyyyyyyyy..', '.yyyyyyyyyyy.', '.YYYYYYYYYYY.', '.....kkk.....', '......k......'],
  jaw: ['....nnnnn....', '..nnnNnnnnn..', '.nnnNnnnNnnn.', '.nnNnnnnnNnn.', 'nnnNnnNnnNnnn', 'nnnnnNNNnnnnn', 'NNNNNNNNNNNNN', 'nnnnnNNNnnnnn', 'nnnNnnNnnNnnn', '.nnNnnnnnNnn.', '.nnnNnnnNnnn.', '..nnnnnNnnn..', '....nnnnn....'],
  sugar: ['.............', 'p...rrrrr...p', 'pp.rrwwwrr.pp', 'ppprwwrrwrppp', 'ppprwrrrwrppp', '.pprwrwwwrpp.', '.pprrrrrrrpp.', '.pprwwwrwrpp.', 'ppprwrrrwrppp', 'ppprwrrwwrppp', 'pp.rrwwwrr.pp', 'p...rrrrr...p', '.............'],
  wind: ['.............', '..rrr...rrr..', '.rwwrr.rrrrr.', 'rrwrrrrrrrrrr', 'rrwrrrrrrrrrr', 'rrrrrrrrrrrrr', 'rrrrrrrrrrrrr', '.rrrrrrrrrrR.', '..rrrrrrrrR..', '...rrrrrrR...', '....rrrrR....', '.....rrR.....', '......R......'],
  boots: ['..nnnn.......', '..wwww..b....', '..nnnn.bbb...', '..nnnn..b....', '..nnnn.......', '..nnnnn......', '..nnnnnnnn...', '..nnnnnnnnn..', '..nnnnnnnnn..', '..NNNNNNNNN..', '.............', 'bb.bbbb.bbb..', '..bb..bb.....'],
  coat: ['...ww...ww...', '..rrwwwwwrr..', '.rrrrwwwrrrr.', 'rrrrrrwrrrrrr', 'rrrrrrwrrrrrr', 'rr.rrrwrrr.rr', 'rr.rrrwrrr.rr', 'ww.kkkykkk.ww', '...rrrwrrr...', '...rrrwrrr...', '...rrrwrrr...', '...rrrwrrr...', '...wwwwwww...'],
  cane: ['.....rrww....', '...wwrrwwrr..', '..rwww..wrrw.', '..rrw....rww.', '..wrr....wwr.', '..wwr....rrw.', '.........wrr.', '........rww..', '.......wrr...', '......rww....', '.....wrr.....', '....rww......', '...wrr.......'],
};
const iconCache = new Map();
export function iconArt(src) {
  if (iconCache.has(src)) return iconCache.get(src);
  const pb = new PixBuf(15, 15), K = (ch) => col(PAL[ch] || '#ffffff');
  if (HAND[src]) HAND[src].forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') pb.set(i + 1, j + 1, K(ch)); }));
  else for (const cmd of src.split(' ')) {
    const c = K(cmd.slice(-1)), n = cmd.slice(1, -1).split(',').map((v) => Number(v) + 1), raw = cmd.slice(1, -1).split(',').map(Number);
    if (cmd[0] === 'c') pb.circle(n[0], n[1], raw[2], c);
    else if (cmd[0] === 'r') pb.rect(n[0], n[1], raw[2], raw[3], c);
    else if (cmd[0] === 'l') pb.line(n[0], n[1], n[2], n[3], c);
    else if (cmd[0] === 'd') pb.set(n[0], n[1], c);
    else if (cmd[0] === 'p') { const q = []; for (let i = 0; i < n.length; i += 2) q.push([n[i], n[i + 1]]); pb.poly(q, c); }
  }
  // a dark edge around it, so it reads on anything
  const out = new PixBuf(15, 15), O = col('#120c14');
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) { const v = pb.get(x, y); if (v) out.set(x, y, v); else if (pb.get(x - 1, y) || pb.get(x + 1, y) || pb.get(x, y - 1) || pb.get(x, y + 1)) out.set(x, y, O); }
  const cv = out.toCanvas(); iconCache.set(src, cv);
  return cv;
}
const greyCache = new Map();
export function iconGrey(src) {
  if (greyCache.has(src)) return greyCache.get(src);
  const a = iconArt(src), { c, g } = makeCanvas(a.width, a.height); g.drawImage(a, 0, 0);
  const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const l = (d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1) * 0.6 + 40; d[i] = l; d[i + 1] = l; d[i + 2] = Math.min(255, l + 14); }
  g.putImageData(id, 0, 0); greyCache.set(src, c);
  return c;
}

/* Draw one flake. st: { mask, sel: [arm, fork] | null, glow: 0-1 }, pal: { c, hi, deep } */
export function drawFlake(g, x, y, r, ab, st, pal, big) {
  const mask = st.mask || 0, own = mask & 1, on = (s) => own && has(mask, s.arm, s.fork), sel = (s) => st.sel && st.sel[0] === s.arm && st.sel[1] === s.fork;
  const kind = ab.type === 'a' ? 'a' : 'p', v = ab.v, k = big ? r / 62 : 1, list = segs(kind, v), EDGE = '#0c1430', OFF = '#66759c', OFFHI = '#8f9fc6', SEL = '#ffd36b';
  if (own) for (let a = 0; a < 6; a++) { // the light behind each bought arm
    let n = has(mask, a, -1) ? 1 : 0; if (!n) continue; for (let f = 0; f < 3; f++) if (has(mask, a, f)) n++;
    const A = -Math.PI / 2 + (a * TAU) / 6, q = [[x, y]];
    for (const o of [-0.46, -0.2, 0.2, 0.46]) q.push([x + Math.cos(A + (o * TAU) / 6) * r * 1.07, y + Math.sin(A + (o * TAU) / 6) * r * 1.07]);
    poly(g, q, rgba(pal.c, (big ? 0.1 : 0.12) + 0.05 * n));
  }
  const wd = (s) => Math.max(1, Math.round(s.w * k)) + (big && on(s) ? 2 : 0);
  if (kind === 'p') { const R = r * (big ? 0.62 : 0.66); poly(g, hexPts(x, y, R + 2), EDGE); poly(g, hexPts(x, y, R + 1), own ? pal.c : OFF); poly(g, hexPts(x, y, R - (big ? 2 : 0.6)), '#1a2444'); }
  for (const s of list) stroke(g, x + s.l[0] * r, y + s.l[1] * r, x + s.l[2] * r, y + s.l[3] * r, wd(s) + 2, EDGE);
  for (const s of list) stroke(g, x + s.l[0] * r, y + s.l[1] * r, x + s.l[2] * r, y + s.l[3] * r, wd(s), sel(s) ? SEL : on(s) ? pal.c : OFF);
  if (big) for (const s of list) if (s.w === 2) stroke(g, x + s.l[0] * r, y + s.l[1] * r, x + s.l[2] * r, y + s.l[3] * r, 1, sel(s) ? '#ffffff' : on(s) ? pal.hi : OFFHI);
  const nr = big ? Math.max(4, r / 20) : 1.4;
  for (const n of nodes(kind)) {
    if (!big && n.fork !== -1 && n.fork !== 1) continue;
    const q = big && n.fork === -1 ? nr + 1.5 : nr, X = x + n.x * r, Y = y + n.y * r;
    poly(g, hexPts(X, Y, q + 1.5, Math.PI / 6), EDGE); poly(g, hexPts(X, Y, q, Math.PI / 6), sel(n) ? SEL : on(n) ? pal.c : OFF);
    if (big) disc(g, X - 2, Y - 2, 1, on(n) || sel(n) ? '#ffffff' : OFFHI);
  }
  const cr = big ? r / 4.9 : Math.max(9, r * 0.38), a0 = kind === 'a' ? Math.PI / 6 : 0, csel = st.sel && st.sel[0] < 0;
  poly(g, hexPts(x, y, cr + (big ? 3 : 2), a0), EDGE); poly(g, hexPts(x, y, cr + (big ? 1 : 0.5), a0), csel ? SEL : own ? pal.c : OFF);
  poly(g, hexPts(x, y, cr - (big ? 3 : 1.5), a0), own ? pal.deep : '#222c4c');
  const im = own ? iconArt(ab.icon) : iconGrey(ab.icon), z = big ? Math.max(2, Math.floor(r / 42)) : 1;
  g.imageSmoothingEnabled = false;
  g.drawImage(im, Math.round(x - 7.5 * z), Math.round(y - 7.5 * z), 15 * z, 15 * z);
}
