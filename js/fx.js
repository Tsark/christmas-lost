// The look of magic. Everything here is drawn as light, over the night (additive), except the sigils and
// scorch marks, which lie on the ground beneath everyone. Effects are small objects with a clock:
//   { t, max, g: true if on the ground, draw(ctx, cx, cy, u, e) } where u runs from 0 to 1.
// `p` (0-1) is how much of an ability's snowflake has been filled in; `tier` 0-4 is the same in steps.
import { hexRgb, makeCanvas } from './util.js';
// How big the show is (blasts, columns, figures, sparks). Rings and fields that show how far a spell truly
// reaches are never scaled, only drawn finer. SOFT is how strongly a friend's spells show on your screen.
const SIZE = 0.5, SOFT = 0.45;
import { drawFlake, segs, has, iconArt, rgba } from './flake.js';

const TAU = Math.PI * 2, R = Math.random;
const glowArt = new Map();
// a soft ball of light, in steps so it still looks like pixels
// a purer version of a color: halos stay the ability's own color however many of them overlap
const pureC = new Map();
export function pure(c) {
  if (!pureC.has(c)) { const v = hexRgb(c), lo = Math.min(...v), hi = Math.max(...v); if (lo > 190) pureC.set(c, v); else { const w = v.map((q) => q - lo * 0.8), k = hi / Math.max(...w); pureC.set(c, w.map((q) => Math.round(q * k))); } }
  return pureC.get(c);
}
function glowOf(c) {
  if (glowArt.has(c)) return glowArt.get(c);
  const { c: cv, g } = makeCanvas(48, 48), [r, gg, b] = pure(c), id = g.createImageData(48, 48);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
    const d = Math.hypot(x - 23.5, y - 23.5) / 24, a = d >= 1 ? 0 : Math.floor((1 - d) * (1 - d) * 9 + ((x + y) % 2) * 0.35) / 9, i = (y * 48 + x) * 4;
    id.data[i] = r; id.data[i + 1] = gg; id.data[i + 2] = b; id.data[i + 3] = a * 255;
  }
  g.putImageData(id, 0, 0); glowArt.set(c, cv);
  return cv;
}
export function glow(ctx, x, y, r, c, a = 1) {
  if (a <= 0 || r <= 0) return;
  ctx.globalAlpha = Math.min(1, a); ctx.drawImage(glowOf(c), Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2)); ctx.globalAlpha = 1;
}
const ghosts = new Map();
// an ability's icon as a figure of light
function ghostOf(src, c) {
  const k = src + c;
  if (ghosts.has(k)) return ghosts.get(k);
  const a = iconArt(src), { c: cv, g } = makeCanvas(a.width, a.height); g.drawImage(a, 0, 0);
  const id = g.getImageData(0, 0, cv.width, cv.height), d = id.data, [r, gg, b] = hexRgb(c);
  for (let i = 0; i < d.length; i += 4) { const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, k2 = 0.25 + l * 0.9; d[i] = Math.min(255, r * k2 + l * 60); d[i + 1] = Math.min(255, gg * k2 + l * 60); d[i + 2] = Math.min(255, b * k2 + l * 60); if (l < 0.12) d[i + 3] *= 0.25; }
  g.putImageData(id, 0, 0); ghosts.set(k, cv);
  return cv;
}
const sigilArt = new Map();
function sigilOf(ab, mask) {
  const k = ab.id + ':' + mask;
  if (sigilArt.has(k)) return sigilArt.get(k);
  // the caster's own snowflake: what they have bought burns bright, the rest is only an outline of frost
  const { c, g } = makeCanvas(132, 132), r = 58;
  for (const s of segs(ab.type === 'a' ? 'a' : 'p', ab.v)) {
    const on = has(mask, s.arm, s.fork), n = Math.ceil(Math.hypot(s.l[2] - s.l[0], s.l[3] - s.l[1]) * r * 1.3);
    for (const [w, col] of on ? [[s.w + 3, rgba(ab.pal.c, 0.5)], [s.w + 1, ab.pal.c], [1, ab.pal.hi]] : [[1, rgba(ab.pal.c, 0.45)]]) {
      g.fillStyle = col;
      for (let i = 0; i <= n; i++) g.fillRect(Math.round(66 + (s.l[0] + ((s.l[2] - s.l[0]) * i) / n) * r - w / 2), Math.round(66 + (s.l[1] + ((s.l[3] - s.l[1]) * i) / n) * r - w / 2), w, w);
    }
  }
  if (sigilArt.size > 60) sigilArt.clear();
  sigilArt.set(k, c);
  return c;
}
const ell = (ctx, x, y, r, n, w, sq = 0.6) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; ctx.fillRect(Math.round(x + Math.cos(a) * r - w / 2), Math.round(y + Math.sin(a) * r * sq - w / 2), w, w); } };
const ease = (u) => 1 - (1 - u) * (1 - u) * (1 - u);

export class Fx {
  constructor(c) { this.c = c; this.list = []; this.sp = []; this.lamps = []; this.quality = 1; this.hushA = 0; this.hushTo = 0; }
  add(e) { e.t = 0; e.soft = this.soft; if (this.list.length < 260) this.list.push(e); return e; }
  // the same effects engine for a friend's spells: fainter, fewer sparks, no darkened night, nothing in the sky
  quiet() {
    if (!this.hushed) this.hushed = Object.assign(Object.create(this), { soft: true, hush() {}, finale() {}, aurora() {}, pillar() {}, light() {} });
    return this.hushed;
  }
  // an opponent's spells (PvP) must be seen to be dodged: full strength, only the darkened night and the sky stay out of it
  foe() {
    if (!this.foes) this.foes = Object.assign(Object.create(this), { hush() {}, finale() {}, aurora() {} });
    return this.foes;
  }
  clear() { this.list = []; this.sp = []; this.lamps = []; this.hushA = this.hushTo = 0; }
  // the night draws in around a spell, so that its light has something to shine against
  hush(x, y, r, a, c, t) { r *= 0.65; a *= 0.8; if (a >= this.hushTo - 0.12) { this.hx = x; this.hy = y; this.hr = r; this.hc = c; this.hushTo = a; this.hushT = t; } }
  spark(o) { if (this.soft && R() > 0.4) return; o.soft = this.soft; if (this.sp.length < 420 * this.quality) this.sp.push(o); }
  light(x, y, r, max, cold = true, c = null) { r *= 0.65; this.lamps.push({ x, y, r, t: max, max, cold, c }); }

  /* ---- sparks ---- */
  sparks(x, y, n, sp, cols, o = {}) {
    n = Math.round(n * this.quality * (n > 3 ? SIZE : 1)); if (n > 1) sp *= 0.65;
    for (let i = 0; i < n; i++) {
      const a = o.ang === undefined ? R() * TAU : o.ang + (R() - 0.5) * (o.arc || 0.6), v = sp * (0.35 + R() * 0.75), life = (o.life || 0.6) * (0.6 + R() * 0.7);
      this.spark({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (o.flat ? 0.6 : 1) - (o.up || 0), life, max: life, c: cols[i % cols.length], s: R() < 0.35 ? 2 : 1, g: o.g ?? 120, drag: o.drag ?? 2.4, flake: o.flake && R() < o.flake, tr: o.trail ?? 0.03 });
    }
  }
  // snow and light drifting upward
  motes(x, y, n, r, cols, o = {}) {
    n = Math.round(n * this.quality * (n > 3 ? SIZE : 1)); r *= 0.7;
    for (let i = 0; i < n; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r, life = (o.life || 1.1) * (0.6 + R() * 0.7); this.spark({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6, vx: (R() - 0.5) * 14, vy: -(o.up || 30) * (0.5 + R()), life, max: life, c: cols[i % cols.length], s: R() < 0.4 ? 2 : 1, g: -8, drag: 0.6, flake: R() < (o.flake ?? 0.35), tr: 0, sway: 1 + R() * 3 }); }
  }
  // light streaming in to whoever is about to cast
  gather(P, n, r, cols, max = 0.26) {
    n = Math.round(n * this.quality * SIZE); r *= 0.6;
    const q = Array.from({ length: n }, (_, i) => ({ a: R() * TAU, d: r * (0.6 + R() * 0.6), c: cols[i % cols.length], o: R() * 0.35 }));
    this.add({ max, draw: (ctx, cx, cy, u) => {
      for (const k of q) { const v = Math.max(0, Math.min(1, (u - k.o) / (1 - k.o))); if (!v) continue; const d = k.d * (1 - v * v), a = k.a + v * 1.6; ctx.fillStyle = k.c; const x = P.x - cx + Math.cos(a) * d, y = P.y - 14 - cy + Math.sin(a) * d * 0.8; ctx.fillRect(Math.round(x), Math.round(y), 2, 2); ctx.globalAlpha = 0.5; ctx.fillRect(Math.round(x + Math.cos(a) * 4 * v), Math.round(y + Math.sin(a) * 3 * v), 1, 1); ctx.globalAlpha = 1; }
      glow(ctx, P.x - cx, P.y - 14 - cy, 10 + 16 * u, cols[1] || cols[0], 0.7 * u);
    } });
  }

  /* ---- shapes of light ---- */
  // the caster's snowflake, blazing on the ground
  sigil(x, y, r, ab, mask, max = 0.9, o = {}) {
    const art = sigilOf(ab, mask), spin = o.spin ?? 0.7, P = o.follow;
    this.add({ max, g: true, draw: (ctx, cx, cy, u) => {
      const k = ease(Math.min(1, u * 3)), a = (u < 0.1 ? u * 10 : Math.min(1, (1 - u) * 2)) * (P ? 1 : 0.7), X = (P ? P.x : x) - cx, Y = (P ? P.y : y) - cy, q = r * (0.35 + 0.65 * k) / 58;
      ctx.save(); ctx.fillStyle = ab.pal.deep; for (let j = 0; j < 3; j++) { ctx.globalAlpha = a * 0.3; ctx.beginPath(); ctx.ellipse(Math.round(X), Math.round(Y), q * 58 * (1.12 - j * 0.16), q * 35 * (1.12 - j * 0.16), 0, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = a; ctx.translate(Math.round(X), Math.round(Y)); ctx.scale(q, q * 0.6); ctx.rotate(u * spin + (o.a0 || 0)); ctx.imageSmoothingEnabled = false; ctx.drawImage(art, -66, -66); ctx.restore();
    } });
    this.add({ max: max * 0.8, draw: (ctx, cx, cy, u) => { const X = (P ? P.x : x) - cx, Y = (P ? P.y : y) - cy; ctx.save(); ctx.scale(1, 0.6); glow(ctx, X, Y / 0.6, r * 1.15, ab.pal.c, 0.4 * (1 - u)); ctx.restore();
      const v = Math.min(1, u * 0.8 * 3), q = r * (0.35 + 0.65 * ease(v)) / 58; ctx.save(); ctx.globalAlpha = 0.42 * Math.min(1, u * 9, (1 - u) * 2.5); ctx.translate(Math.round(X), Math.round(Y)); ctx.scale(q, q * 0.6); ctx.rotate(u * 0.8 * spin + (o.a0 || 0)); ctx.imageSmoothingEnabled = false; ctx.drawImage(art, -66, -66); ctx.restore(); } });
    this.light(x, y, r * 1.6, max, true, ab.pal.c);
  }
  // a ring of force rolling outward
  wave(x, y, r, pal, o = {}) {
    const w = Math.min(Math.ceil((o.w || 5) * SIZE), 1 + r / 14), max = o.max || 0.42, col = `rgb(${pure(pal.c)})`;
    this.add({ max, draw: (ctx, cx, cy, u) => {
      const rad = r * ease(u), a = (1 - u) * 0.85;
      for (let k = 0; k < w; k++) { const q = rad - k * (1.5 + u * 2.5); if (q <= 0) continue; ctx.globalAlpha = a * (k ? 0.75 * (1 - k / w) : 1); ctx.fillStyle = k ? col : pal.hi; ell(ctx, x - cx, y - cy, q, Math.max(10, Math.round(q * (k ? 1.7 : 2.4))), k ? 3 : 2, o.sq || 0.6); }
      ctx.globalAlpha = 1;
    } });
  }
  // a blast: a white heart, a ball of light, rings, sparks, and at full strength a pillar into the sky
  blast(x, y, r, pal, p = 0, tier = 0, o = {}) {
    const Y = y - (o.lift ?? 8), R0 = r; r *= SIZE; // (the ring still rolls out as far as the blow lands)
    this.add({ max: 0.3 + p * 0.12, draw: (ctx, cx, cy, u) => {
      const a = 1 - u; glow(ctx, x - cx, Y - cy, r * (0.7 + ease(u) * 0.75), pal.c, a); glow(ctx, x - cx, Y - cy, r * (0.4 + u * 0.4), pal.hi, a);
      if (u < 0.3) { ctx.fillStyle = pal.hi; const q = Math.min(24, r * 0.34) * (1 - u * 3.2); for (let k = -q; k <= q; k++) { const w = Math.round(Math.sqrt(Math.max(0, q * q - k * k))); ctx.fillRect(Math.round(x - cx - w), Math.round(Y - cy + k * 0.8), w * 2, 1); } }
      const n = 6 + tier * 3; ctx.fillStyle = pal.hi; ctx.globalAlpha = a; // spikes of light
      for (let i = 0; i < n; i++) { const g = (i / n) * TAU + x, l0 = r * 0.35 + r * ease(u) * 0.5, l1 = l0 + r * (0.2 + 0.35 * a); for (let q = l0; q < l1; q += 2) ctx.fillRect(Math.round(x - cx + Math.cos(g) * q), Math.round(Y - cy + Math.sin(g) * q * 0.7), 1, 1); }
      ctx.globalAlpha = 1;
    } });
    this.wave(x, y, R0, pal, { w: 4 + tier }); if (tier >= 2) this.c.later(0.07, () => this.wave(x, y, R0 * 0.6, pal, { w: 3 + tier, max: 0.5 }));
    this.sparks(x, Y, 12 + p * 46, 70 + r * 1.3, pal.x, { up: 40, flake: 0.2 + p * 0.3, life: 0.6 + p * 0.5 });
    this.motes(x, y, 4 + p * 22, r * 0.9, pal.x, { up: 26 + p * 26 });
    if (tier >= 3 && !o.small) this.pillar(x, y, r * 0.42, 150 + p * 60, pal, 0.5 + p * 0.3);
    this.light(x, y, r * 2, 0.5 + p * 0.3, o.cold ?? true, pal.c);
    this.scorch(x, y, r * 0.75, pal, 1 + p);
  }
  // a column of light
  pillar(x, y, w, h, pal, max = 0.6) {
    w *= SIZE * 1.2; h *= SIZE;
    this.add({ max, draw: (ctx, cx, cy, u) => {
      const a = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85, q = w * (1 - u * 0.6), X = x - cx, Y = y - cy, rise = Math.min(1, u * 5);
      for (const [f, c, al] of [[1, `rgb(${pure(pal.c)})`, 0.28], [0.62, `rgb(${pure(pal.c)})`, 0.4], [0.26, pal.hi, 0.32], [0.07, '#ffffff', 0.7]]) { ctx.fillStyle = c; for (let k = 0; k < h * rise; k += 6) { ctx.globalAlpha = a * al * (1 - k / h); const ww = Math.max(1, Math.round(q * f * (1 + 0.16 * Math.sin(k * 0.11 + u * 20)) * (k < 18 ? 1.5 - k / 36 : 1))); ctx.fillRect(Math.round(X - ww), Math.round(Y - k - 6), ww * 2, 6); } }
      ctx.globalAlpha = 1;
    } });
  }
  // a beam or streak between two points
  streak(x0, y0, x1, y1, w, pal, max = 0.3) {
    w = Math.max(2, w * 0.55);
    const L = Math.hypot(x1 - x0, y1 - y0) || 1, c = (x1 - x0) / L, s = (y1 - y0) / L;
    this.add({ max, draw: (ctx, cx, cy, u) => { const a = 1 - u; for (const [f, col, al] of [[1, `rgb(${pure(pal.c)})`, 0.3], [0.55, pal.c, 0.6], [0.16, '#ffffff', 1]]) { const ww = Math.max(1, Math.round(w * f * a)); ctx.fillStyle = col; ctx.globalAlpha = a * al; for (let i = 0; i < L; i += 2) { const q = Math.max(1, Math.round(ww * Math.min(1, (i + 4) / (w * 1.6), (L - i + 2) / (w * 1.6)))); ctx.fillRect(Math.round(x0 - cx + c * i - q / 2), Math.round(y0 - cy + s * i - q / 2), q, q); } } ctx.globalAlpha = 1; } });
  }
  // jagged light from one point to another
  zap(x0, y0, x1, y1, pal, max = 0.25, w = 2) {
    w = Math.max(1, w * 0.6);
    this.add({ max, draw: (ctx, cx, cy, u, e) => {
      if (!e.pts || Math.floor(e.t * 30) !== e.k) { e.k = Math.floor(e.t * 30); const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 13)); e.pts = Array.from({ length: n + 1 }, (_, i) => { const j = i && i < n ? 9 : 0; return [x0 + ((x1 - x0) * i) / n + (R() - 0.5) * j, y0 + ((y1 - y0) * i) / n + (R() - 0.5) * j]; }); }
      for (const [ww, col, al] of [[w + 4, `rgb(${pure(pal.c)})`, 0.3], [w + 1, pal.c, 0.6], [Math.max(1, w - 1), '#ffffff', 1]]) { ctx.fillStyle = col; ctx.globalAlpha = al * (1 - u); for (let i = 0; i + 1 < e.pts.length; i++) { const [a, b] = e.pts[i], [c, d] = e.pts[i + 1], n = Math.ceil(Math.hypot(c - a, d - b) / 2); for (let k = 0; k <= n; k++) ctx.fillRect(Math.round(a + ((c - a) * k) / n - cx - ww / 2), Math.round(b + ((d - b) * k) / n - cy - ww / 2), ww, ww); } }
      ctx.globalAlpha = 1;
    } });
  }
  // a sweeping crescent
  slash(x, y, ang, half, r, pal, max = 0.28, P = null) {
    this.add({ max, draw: (ctx, cx, cy, u) => {
      const X = (P ? P.x : x) - cx, Y = (P ? P.y - 13 : y) - cy, head = ang - half + 2 * half * Math.min(1, u * 1.8), n = 26;
      for (let i = 0; i < n; i++) { const f = i / n, a = head - f * half * 1.3; if (a < ang - half) break; const th = (1 - f) * r * 0.19 * (1 - u * 0.7); for (let k = 0; k < th; k += 2) { ctx.globalAlpha = (1 - f) * (1 - u) * (1 - k / (th + 3)); ctx.fillStyle = k < 2 ? '#ffffff' : k < th * 0.5 ? pal.hi : pal.c; ctx.fillRect(Math.round(X + Math.cos(a) * (r - k)), Math.round(Y + Math.sin(a) * (r - k) * 0.8), 3, 3); } }
      ctx.globalAlpha = 1;
    } });
  }
  // three claws raking through the air
  claws(x, y, ang, r, pal, max = 0.28, n = 3) {
    this.add({ max, draw: (ctx, cx, cy, u) => {
      const c = Math.cos(ang), s = Math.sin(ang), head = Math.min(1, u * 3);
      for (let k = 0; k < n; k++) { const off = (k - (n - 1) / 2) * r * 0.24; for (let i = 0; i < 22 * head; i++) { const f = i / 22, side = (f - 0.5) * r * 1.15, d = r * (0.52 + 0.3 * Math.sin(f * Math.PI)) + off * 0.75, w = Math.max(1, Math.round(Math.sin(f * Math.PI) * r * 0.075 * (1 - u))), px = Math.round(x - cx + c * d - s * side), py = Math.round(y - cy + (s * d + c * side) * 0.85); ctx.globalAlpha = (1 - u) * 0.5; ctx.fillStyle = pal.c; ctx.fillRect(px - w - 1, py - w - 1, w * 2 + 3, w * 2 + 3); ctx.globalAlpha = 1 - u; ctx.fillStyle = k === 1 ? '#ffffff' : pal.hi; ctx.fillRect(px - (w >> 1), py - (w >> 1), w + 1, w + 1); } }
      ctx.globalAlpha = 1;
    } });
  }
  // jaws snapping shut
  jaws(x, y, ang, r, pal, max = 0.22) {
    this.add({ max, draw: (ctx, cx, cy, u) => {
      const c = Math.cos(ang), s = Math.sin(ang), gap = r * 0.75 * Math.max(0, 1 - u * 3.2), a = Math.min(1, (1 - u) * 2.4), n = Math.min(8, Math.max(5, Math.round(r / 3))), P = (f, h) => [Math.round(x - cx + c * f - s * h), Math.round(y - cy + (s * f + c * h) * 0.9)];
      for (const q of [-1, 1]) {
        for (let i = 0; i <= n * 4; i++) { const f = (i / (n * 4) - 0.5) * 2 * r, h = q * (gap + r * 0.5 * (1 - (f / r) ** 2) + 2), [px, py] = P(f, h); ctx.globalAlpha = a * 0.4; ctx.fillStyle = pal.c; ctx.fillRect(px - 2, py - 2, 5, 5); ctx.globalAlpha = a; ctx.fillStyle = pal.hi; ctx.fillRect(px, py, 2, 2); }
        for (let i = 0; i < n; i++) { const f = ((i + 0.5) / n - 0.5) * 1.8 * r, top = gap + r * 0.5 * (1 - (f / r) ** 2) + 1, L = r * (i % 3 === 1 ? 0.62 : 0.4); for (let k = 0; k < L; k++) { const [px, py] = P(f, q * (top - k)), w = Math.max(1, Math.round((1 - k / L) * Math.min(3, r / 9))); ctx.globalAlpha = a; ctx.fillStyle = k < 2 ? pal.c : '#ffffff'; ctx.fillRect(px - (w >> 1), py - (w >> 1), w, w); } }
      }
      glow(ctx, x - cx, y - cy, r * 1.2, pal.c, a * 0.5);
      ctx.globalAlpha = 1;
    } });
  }
  // the ability's own shape, huge and made of light. move(u) -> [dx, dy, scale, turn]
  spirit(src, x, y, pal, max, move, o = {}) {
    const art = ghostOf(src, pal.c), P = o.follow;
    this.add({ max, draw: (ctx, cx, cy, u) => {
      const [dx, dy, s0, rot] = move(u), s = s0 * 0.6, a = Math.min(1, u * 8, (1 - u) * (o.fade || 3)) * (o.a ?? 0.9), X = Math.round((P ? P.x : x) - cx + dx), Y = Math.round((P ? P.y : y) - cy + dy);
      glow(ctx, X, Y, 9 * s, pal.c, a * 0.45);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(X, Y); if (rot) ctx.rotate(rot); ctx.scale(s * (o.flip ? -1 : 1), s); ctx.imageSmoothingEnabled = false; ctx.drawImage(art, -7.5, -7.5); ctx.restore(); ctx.globalAlpha = 1;
    } });
  }
  // motes circling someone; stays while alive() says so
  orbit(P, n, r, pal, max, o = {}) {
    n = Math.max(3, Math.round(n * 0.6)); r *= 0.75;
    this.add({ max, draw: (ctx, cx, cy, u, e) => {
      const a = Math.min(1, u * 8, (1 - u) * 5), X = P.x - cx, Y = P.y - 13 - cy;
      for (let i = 0; i < n; i++) for (let k = 0; k < 7; k++) { const g = (i / n) * TAU + e.t * (o.sp || 4) - k * 0.13, rr = r * (1 + 0.08 * Math.sin(e.t * 5 + i)); ctx.globalAlpha = a * (1 - k / 7); ctx.fillStyle = k ? pal.x[i % pal.x.length] : '#ffffff'; const w = k < 2 ? 3 : 2; ctx.fillRect(Math.round(X + Math.cos(g) * rr - 1), Math.round(Y + Math.sin(g) * rr * (o.sq || 0.55) - 1 + (o.dy || 0)), w, w); }
      ctx.globalAlpha = 1;
    } });
  }
  // northern lights hanging over the place where something mighty was cast
  aurora(x, y, w, pal, max = 1.8) {
    w *= SIZE;
    const ph = R() * 9;
    this.add({ max, draw: (ctx, cx, cy, u, e) => {
      const a = Math.min(1, u * 4, (1 - u) * 2) * 0.55, cols = [pal.c, pal.x[1] || pal.c, pal.x[2] || pal.hi];
      for (let b = 0; b < 3; b++) { ctx.fillStyle = cols[b]; for (let i = -w; i <= w; i += 3) { const f = 1 - Math.abs(i) / w, wob = Math.sin(i * 0.045 + ph + b * 1.7 + e.t * 1.6) * 13, h = SIZE * 1.3 * (34 + 20 * Math.sin(i * 0.09 + b + e.t * 2.2)) * f, X = Math.round(x - cx + i), Y = Math.round(y - cy - 70 - b * 9 + wob * 0.6); for (let k = 0; k < h; k += 5) { ctx.globalAlpha = a * f * (1 - k / h) * 0.7; ctx.fillRect(X, Y - k, 3, 5); } } }
      ctx.globalAlpha = 1;
    } });
  }
  // light left on the ground
  scorch(x, y, r, pal, max = 1.4) {
    r = Math.max(4, r * 0.8);
    const q = Array.from({ length: Math.round(r * 0.7) }, () => ({ a: R() * TAU, d: Math.sqrt(R()) * r }));
    this.add({ max, g: true, draw: (ctx, cx, cy, u, e) => { ctx.fillStyle = pal.c; for (const k of q) { ctx.globalAlpha = (1 - u) * (0.4 + 0.5 * Math.abs(Math.sin(e.t * 9 + k.a * 5))); ctx.fillRect(Math.round(x - cx + Math.cos(k.a) * k.d), Math.round(y - cy + Math.sin(k.a) * k.d * 0.6), 2, 1); } ctx.globalAlpha = 1; } });
  }
  // glowing cracks
  cracks(x, y, r, n, pal, max = 1.2) {
    r *= 0.65;
    const L = Array.from({ length: n }, (_, i) => ({ a: (i / n) * TAU + R() * 0.5, len: r * (0.6 + R() * 0.55), k: (R() - 0.5) * 0.9 }));
    this.add({ max, g: true, draw: (ctx, cx, cy, u) => { const grow = Math.min(1, u * 8); for (const l of L) for (let i = 4; i < l.len * grow; i += 2) { const a = l.a + (i > l.len * 0.45 ? l.k * 0.5 : 0); ctx.globalAlpha = (1 - u) * (1 - (i / l.len) * 0.5); ctx.fillStyle = u < 0.2 ? '#ffffff' : pal.c; ctx.fillRect(Math.round(x - cx + Math.cos(a) * i), Math.round(y - cy + Math.sin(a) * i * 0.6), 3, 2); } ctx.globalAlpha = 1; } });
  }
  // blades of ice (or anything) bursting up in a ring or along a line. pts: [x, y, height]
  spikes(pts, pal, max = 0.9) {
    const col = `rgb(${pure(pal.c)})`;
    this.add({ max, draw: (ctx, cx, cy, u) => {
      const a = Math.min(1, (1 - u) * 3);
      pts.forEach(([x, y, h, d = 0], i) => { const g = Math.max(0, Math.min(1, (u * max - d) * 11)); if (!g) return; const H = Math.round(h * g * 0.6); for (let k = 0; k < H; k++) { const w = Math.max(1, Math.round((1 - k / H) * (2 + h / 9))); ctx.globalAlpha = a * (0.5 + 0.35 * (k / H)); ctx.fillStyle = k > H - 3 ? '#ffffff' : k % 7 === i % 7 ? pal.hi : i % 2 ? col : pal.c; ctx.fillRect(Math.round(x - cx - w), Math.round(y - cy - k), w * 2, 1); } });
      ctx.globalAlpha = 1;
    } });
  }
  // the whole sky answers: only for a finished snowflake
  finale(x, y, ab, r) {
    const pal = ab.pal, art = sigilOf(ab, (1 << 25) - 1);
    this.aurora(x, y, r * 1.9, pal, 1.7); r *= SIZE;
    this.add({ max: 1.1, draw: (ctx, cx, cy, u) => { const a = Math.min(1, u * 5, (1 - u) * 2) * 0.75, s = (r * 0.8 / 58) * (0.6 + 0.5 * ease(u)); glow(ctx, x - cx, y - cy - 66, r, pal.c, a * 0.3); ctx.save(); ctx.globalAlpha = a; ctx.translate(Math.round(x - cx), Math.round(y - cy - 66)); ctx.scale(s, s); ctx.rotate(-u * 0.8); ctx.imageSmoothingEnabled = false; ctx.drawImage(art, -66, -66); ctx.restore(); ctx.globalAlpha = 1; } });
    for (let i = 0; i < 13 * this.quality; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * 1.3, life = 1.2 + R() * 1.2; this.spark({ x: x + Math.cos(a) * d, y: y - 66 + Math.sin(a) * d * 0.4, vx: (R() - 0.5) * 10, vy: 22 + R() * 30, life, max: life, c: pal.x[i % pal.x.length], s: 2, g: 12, drag: 0.5, flake: true, tr: 0, sway: 3 }); }
  }

  update(dt) {
    if (this.hushT > 0) this.hushT -= dt; else this.hushTo = 0;
    this.hushA += (this.hushTo - this.hushA) * Math.min(1, dt * (this.hushTo > this.hushA ? 16 : 2.6)); if (this.hushA < 0.01) this.hushA = 0;
    for (const e of this.list) { e.t += dt; if (e.tick) e.tick(dt, e); }
    this.list = this.list.filter((e) => e.t < e.max);
    for (const s of this.sp) { s.life -= dt; if (s.sway) s.x += Math.sin(s.life * 5 + s.sway * 9) * 9 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += s.g * dt; const f = Math.exp(-s.drag * dt); s.vx *= f; s.vy *= f; }
    this.sp = this.sp.filter((s) => s.life > 0);
    for (const l of this.lamps) l.t -= dt;
    this.lamps = this.lamps.filter((l) => l.t > 0);
  }
  drawHush(ctx, cx, cy) {
    if (!this.hushA) return;
    const x = this.hx - cx, y = this.hy - cy, r = this.hr, g = ctx.createRadialGradient(x, y, 0, x, y, r), k = `rgba(${hexRgb(this.hc).map((v) => Math.round(v * 0.55))},`;
    g.addColorStop(0, k + this.hushA + ')'); g.addColorStop(0.55, k + this.hushA * 0.85 + ')'); g.addColorStop(1, k + '0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // friends' effects are painted on a sheet of their own, then laid over the picture faintly
  sheet(ctx, op, paint) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    if (!this.pad || this.pad.c.width !== w || this.pad.c.height !== h) this.pad = makeCanvas(w, h);
    const g = this.pad.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.globalCompositeOperation = op; paint(g);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = SOFT; ctx.globalCompositeOperation = op; ctx.drawImage(this.pad.c, 0, 0); ctx.restore();
  }
  drawGround(ctx, cx, cy) {
    const run = (g, soft) => { for (const e of this.list) if (e.g && !!e.soft === soft) e.draw(g, cx, cy, e.t / e.max, e); };
    if (this.list.some((e) => e.g && e.soft)) this.sheet(ctx, 'source-over', (g) => run(g, true));
    run(ctx, false);
  }
  drawOver(ctx, cx, cy) {
    if (!this.list.length && !this.sp.length) return;
    if (this.list.some((e) => !e.g && e.soft) || this.sp.some((s) => s.soft)) this.sheet(ctx, 'screen', (g) => this.paint(g, cx, cy, true));
    ctx.save(); ctx.globalCompositeOperation = 'screen'; // light, but never quite white
    this.paint(ctx, cx, cy, false);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  paint(ctx, cx, cy, soft) {
    for (const e of this.list) if (!e.g && !!e.soft === soft) e.draw(ctx, cx, cy, e.t / e.max, e);
    for (const s of this.sp) {
      if (!!s.soft !== soft) continue;
      const a = Math.min(1, (s.life / s.max) * 1.6), x = Math.round(s.x - cx), y = Math.round(s.y - cy);
      if (x < -9 || y < -9 || x > ctx.canvas.width + 9 || y > ctx.canvas.height + 9) continue;
      ctx.globalAlpha = a; ctx.fillStyle = s.c; ctx.fillRect(x, y, s.s, s.s);
      if (s.flake) { ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5); ctx.globalAlpha = a * 0.6; ctx.fillRect(x - 1, y - 1, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); }
      else if (s.tr) { ctx.globalAlpha = a * 0.5; ctx.fillRect(Math.round(x - s.vx * s.tr * 0.5), Math.round(y - s.vy * s.tr * 0.5), 1, 1); ctx.globalAlpha = a * 0.25; ctx.fillRect(Math.round(x - s.vx * s.tr), Math.round(y - s.vy * s.tr), 1, 1); }
    }
  }
  lights() { return this.lamps.map((l) => ({ x: l.x, y: l.y, r: l.r * Math.min(1, (l.t / l.max) * 1.5), cold: l.cold, c: l.c && pure(l.c) })); }
}
