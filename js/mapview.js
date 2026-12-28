// The M map. MapView is what a map knows: its ground, and (in the campaign) which of it Santa has explored.
// MapScreen is the window onto it: it fits the screen, and can be zoomed and dragged about.
const CELL = 64, PX = 16; // fog cells in world px; world px per map pixel
const NEAR = 4, TILE = 512; // the closer look: world px per pixel, and world px along the side of one piece
const COLORS = ['#2e4a39', '#e3e9f1', '#b7a58c', '#3b6a94', '#9cc4e6', '#c9d3e0', '#8a5a3a'];

export class MapView {
  constructor(world, open = false) {
    this.world = world; this.open = open; // (open: nothing is hidden, as in the lobby)
    this.look = world.mapAt || world.terrainAt; this.tiles = new Map(); this.fog = null; this.fresh = true;
    this.gw = Math.ceil(world.W / CELL); this.gh = Math.ceil(world.H / CELL);
    this.seen = new Uint8Array(this.gw * this.gh);
    this.img = null;
  }

  reveal(x, y, r = 300) {
    const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
    const r0 = Math.floor((y - r) / CELL), r1 = Math.floor((y + r) / CELL);
    for (let gy = Math.max(0, r0); gy <= Math.min(this.gh - 1, r1); gy++)
      for (let gx = Math.max(0, c0); gx <= Math.min(this.gw - 1, c1); gx++)
        if (Math.hypot(gx * CELL + CELL / 2 - x, gy * CELL + CELL / 2 - y) < r && !this.seen[gy * this.gw + gx]) { this.seen[gy * this.gw + gx] = 1; this.fresh = true; }
  }
  isSeen(x, y) {
    if (this.open) return true;
    const gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
    return gx >= 0 && gy >= 0 && gx < this.gw && gy < this.gh && this.seen[gy * this.gw + gx] === 1;
  }
  serialize() {
    let s = '';
    for (let i = 0; i < this.seen.length; i += 8) {
      let b = 0;
      for (let k = 0; k < 8; k++) if (this.seen[i + k]) b |= 1 << k;
      s += String.fromCharCode(b);
    }
    return btoa(s);
  }
  load(str) {
    this.fresh = true; if (!str) return;
    try {
      const s = atob(str);
      for (let i = 0; i < s.length; i++) for (let k = 0; k < 8; k++) if (i * 8 + k < this.seen.length) this.seen[i * 8 + k] = (s.charCodeAt(i) >> k) & 1;
    } catch { /* ignore a damaged map */ }
  }

  // w x h pixels of ground from (x0, y0), `px` world px to a pixel
  ground(x0, y0, w, h, px) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const id = g.createImageData(w, h), d = id.data;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const wx = x0 + (x + 0.25) * px, wy = y0 + (y + 0.25) * px, t = this.look(wx, wy), i = (y * w + x) * 4;
        let [r, gg, b] = this.world.place === 'valley' && t === 0 ? [96, 108, 138] : this.world.place === 'deep' ? (t === 0 ? [38, 33, 48] : t === 2 ? [150, 126, 116] : [122, 110, 136]) : RGB[t];
        if (t === 0 && (x + y) % 3 === 0) { r -= 10; gg -= 12; b -= 10; } // a little tree texture
        d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
      }
    g.putImageData(id, 0, 0);
    return c;
  }
  build() { this.img = this.ground(0, 0, Math.ceil(this.world.W / PX), Math.ceil(this.world.H / PX), PX); }
  // one piece of the closer look: the same ground, with the trees and houses standing on it
  tile(i, j) {
    const n = TILE / NEAR, x0 = i * TILE, y0 = j * TILE, c = this.ground(x0, y0, n, n, NEAR), g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.scale(1 / NEAR, 1 / NEAR); g.translate(-x0, -y0);
    for (const p of this.world.visibleProps(x0, y0, TILE, TILE)) if (p.img && !p.custom) g.drawImage(p.img, p.x - p.ox, p.y - p.oy, p.w, p.h);
    return c;
  }
  // the dark over everything not yet explored, one pixel to a cell
  shade() {
    if (!this.fog) { this.fog = document.createElement('canvas'); this.fog.width = this.gw; this.fog.height = this.gh; }
    if (this.fresh) {
      const g = this.fog.getContext('2d'), id = g.createImageData(this.gw, this.gh);
      for (let i = 0; i < this.seen.length; i++) { const k = i * 4; id.data[k] = 13; id.data[k + 1] = 18; id.data[k + 2] = 36; id.data[k + 3] = this.seen[i] ? 0 : 255; }
      g.putImageData(id, 0, 0); this.fresh = false;
    }
    return this.fog;
  }
  // the box around all that is explored: [x0, y0, x1, y1]
  extent() {
    if (this.open) return [0, 0, this.world.W, this.world.H];
    let a = 1e9, b = 1e9, c = -1, d = -1;
    for (let y = 0; y < this.gh; y++) for (let x = 0; x < this.gw; x++) if (this.seen[y * this.gw + x]) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x + 1); d = Math.max(d, y + 1); }
    return c < 0 ? null : [a * CELL, b * CELL, c * CELL, d * CELL];
  }
  // is any of this piece explored?
  known(i, j) {
    if (this.open) return true;
    const k = TILE / CELL;
    for (let y = j * k; y < Math.min(this.gh, (j + 1) * k); y++) for (let x = i * k; x < Math.min(this.gw, (i + 1) * k); x++) if (this.seen[y * this.gw + x]) return true;
    return false;
  }
}

const RGB = COLORS.map((hx) => [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16)));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MOST = 0.62; // (CSS px to a world px, at the closest)

export class MapScreen {
  constructor(cv) {
    this.cv = cv; this.view = null; this.x = this.y = 0; this.zoom = 1; this.follow = true; this.dirty = true; this.held = new Map(); this.last = 0;
    const at = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = at(e); this.zoomBy(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * (e.ctrlKey ? 0.01 : 0.0022)), x, y); }, { passive: false });
    // (a finger here belongs to the map alone: otherwise a phone may take the end of a swipe for a scroll, and swallow the next tap)
    for (const k of ['touchstart', 'touchmove', 'touchend']) cv.addEventListener(k, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    cv.addEventListener('dblclick', (e) => { const [x, y] = at(e); this.zoomBy(2, x, y); });
    cv.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* (already gone) */ } this.held.set(e.pointerId, at(e)); });
    cv.addEventListener('pointermove', (e) => {
      const was = this.held.get(e.pointerId); if (!was) return;
      const now = at(e), other = [...this.held].find(([id]) => id !== e.pointerId)?.[1];
      this.held.set(e.pointerId, now);
      if (!other) { this.pan(was[0] - now[0], was[1] - now[1]); return; }
      // two fingers: the spot between them stays between them
      const d0 = Math.hypot(was[0] - other[0], was[1] - other[1]), d1 = Math.hypot(now[0] - other[0], now[1] - other[1]);
      this.pan((was[0] - now[0]) / 2, (was[1] - now[1]) / 2);
      if (d0 > 8 && d1 > 8) this.zoomBy(d1 / d0, (now[0] + other[0]) / 2, (now[1] + other[1]) / 2);
    });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, (e) => this.held.delete(e.pointerId));
  }
  // CSS px to a world px with the whole map in sight, and now
  get fit() { return Math.min(this.w / this.view.world.W, this.h / this.view.world.H); }
  get scale() { return this.fit * this.zoom; }
  get most() { return Math.max(1, MOST / this.fit); }
  // it opens on all that is explored; once somebody has chosen how close to look, it opens that close, on the hero
  open(view, me) {
    if (this.view !== view) { this.view = view; this.chosen = false; }
    this.held.clear(); this.size(); this.last = 0; const b = !this.chosen && view.extent();
    if (b) { const w = Math.max(1700, b[2] - b[0] + 400), h = Math.max(1100, b[3] - b[1] + 400); this.zoom = clamp(Math.min(this.w / w, this.h / h) / this.fit, 1, this.most); this.x = (b[0] + b[2]) / 2; this.y = (b[1] + b[3]) / 2; this.follow = false; this.dirty = true; this.keep(); }
    else { this.zoom = clamp(this.zoom, 1, this.most); this.find(me); }
  }
  size() {
    const w = this.cv.clientWidth || 1, h = this.cv.clientHeight || 1, q = Math.min(2, devicePixelRatio || 1);
    if (w === this.w && h === this.h && q === this.q) return;
    this.w = w; this.h = h; this.q = q; this.cv.width = Math.round(w * q); this.cv.height = Math.round(h * q); this.dirty = true;
  }
  find(me) { this.follow = true; this.x = me.x; this.y = me.y; this.dirty = true; }
  pan(dx, dy) { if (!dx && !dy) return; this.keep(); this.x += dx / this.scale; this.y += dy / this.scale; this.follow = false; this.dirty = true; this.keep(); }
  // zoom, holding still whatever is under (px, py); without them, the middle
  zoomBy(f, px = this.w / 2, py = this.h / 2) {
    const z = clamp(this.zoom * f, 1, this.most); if (z === this.zoom) return;
    this.chosen = true;    this.keep(); const s0 = this.scale, mid = px === this.w / 2 && py === this.h / 2; this.zoom = z; const s1 = this.scale;
    if (!mid || !this.follow) { this.x += (px - this.w / 2) * (1 / s0 - 1 / s1); this.y += (py - this.h / 2) * (1 / s0 - 1 / s1); this.follow = this.follow && mid; }
    this.dirty = true; this.keep();
  }
  // never drag the map off its own edge
  keep() {
    const { W, H } = this.view.world, hw = this.w / 2 / this.scale, hh = this.h / 2 / this.scale;
    this.x = hw * 2 >= W ? W / 2 : clamp(this.x, hw, W - hw); this.y = hh * 2 >= H ? H / 2 : clamp(this.y, hh, H - hh);
  }
  // o: { me: {x, y}, marks: [{x, y, c, name, sub, first}], people: [{x, y, name, c}] }. Called every frame while it is up
  draw(o, t) {
    const v = this.view; this.size();
    if (this.follow && this.zoom > 1.01 && (Math.abs(o.me.x - this.x) > 2 || Math.abs(o.me.y - this.y) > 2)) { const x = this.x, y = this.y; this.x = o.me.x; this.y = o.me.y; this.keep(); if (x !== this.x || y !== this.y) this.dirty = true; }
    if (!this.dirty && Math.floor(t * 6) === this.last) return;
    this.last = Math.floor(t * 6); this.dirty = false; this.keep();
    const g = this.cv.getContext('2d'), q = this.q, s = this.scale, x0 = this.x - this.w / 2 / s, y0 = this.y - this.h / 2 / s, { W, H } = v.world;
    const X = (x) => (x - x0) * s, Y = (y) => (y - y0) * s;
    g.setTransform(q, 0, 0, q, 0, 0); g.fillStyle = v.open ? '#2b4636' : '#0d1224'; g.fillRect(0, 0, this.w, this.h);
    g.save(); g.beginPath(); g.rect(X(0), Y(0), W * s, H * s); g.clip();
    if (!v.img) v.build();
    g.imageSmoothingEnabled = s * q < 1 / PX; g.drawImage(v.img, X(0), Y(0), v.img.width * PX * s, v.img.height * PX * s);
    if (s * q > 0.15) {
      // close enough for the finer pieces: drawn as they are needed, a few at a time, from the middle outward
      const want = [], till = performance.now() + 9, i0 = Math.max(0, Math.floor(x0 / TILE)), j0 = Math.max(0, Math.floor(y0 / TILE)), i1 = Math.min(Math.ceil(W / TILE) - 1, Math.floor((x0 + this.w / s) / TILE)), j1 = Math.min(Math.ceil(H / TILE) - 1, Math.floor((y0 + this.h / s) / TILE));
      g.imageSmoothingEnabled = s * q < 1 / NEAR; g.imageSmoothingQuality = 'high';
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (v.known(i, j)) want.push([i, j, Math.hypot((i + 0.5) * TILE - this.x, (j + 0.5) * TILE - this.y)]);
      want.sort((a, b) => a[2] - b[2]);
      for (const [i, j] of want) {
        const k = i + ',' + j; let c = v.tiles.get(k);
        if (!c) { if (performance.now() > till) { this.dirty = true; continue; } c = v.tile(i, j); } else v.tiles.delete(k);
        v.tiles.set(k, c); const a = Math.round(X(i * TILE) * q) / q, b = Math.round(Y(j * TILE) * q) / q; g.drawImage(c, a, b, Math.round(X((i + 1) * TILE) * q) / q - a, Math.round(Y((j + 1) * TILE) * q) / q - b);
      }
      for (const k of v.tiles.keys()) { if (v.tiles.size <= want.length + 60) break; v.tiles.delete(k); }
    }
    if (!v.open) { g.imageSmoothingEnabled = true; g.drawImage(v.shade(), X(0), Y(0), v.gw * CELL * s, v.gh * CELL * s); }
    g.restore();
    // what stands on it keeps its size, however close the map is. A name that would lie on another one waits for more room
    const f = Math.round(clamp(this.w / 100, 8, 12)), r = f > 9 ? 6 : 5, taken = [[this.w - 62, this.h - 168, this.w, this.h]]; // (the buttons' corner)
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const write = (lines, x, y, up) => {
      const w = Math.max(...lines.map(([a, , z]) => { g.font = `${z}px "Press Start 2P", monospace`; return g.measureText(a).width; })), h = lines.reduce((a, l) => a + l[2] + 3, 0);
      const cx = clamp(x, w / 2 + 4, Math.max(w / 2 + 4, this.w - w / 2 - 4));
      for (const top of up ? [y - r - 4 - h, y + r + 5] : [y + r + 5, y - r - 4 - h]) {
        const b = [cx - w / 2 - 3, top - 2, cx + w / 2 + 3, top + h]; if (top < 2 || top + h > this.h || taken.some((k) => b[0] < k[2] && b[2] > k[0] && b[1] < k[3] && b[3] > k[1])) continue;
        taken.push(b); let ty = top; for (const [a, c, z] of lines) { ty += z; g.font = `${z}px "Press Start 2P", monospace`; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#120c14'; g.strokeText(a, cx, ty); g.fillStyle = c; g.fillText(a, cx, ty); ty += 3; } return;
      }
    };
    const on = (p) => { const x = X(p.x), y = Y(p.y); return x > -r && y > -r && x < this.w + r && y < this.h + r; }, box = (x, y, k, c, e = '#120c14') => { x = Math.round(x); y = Math.round(y); g.fillStyle = e; g.fillRect(x - k, y - k, k * 2, k * 2); g.fillStyle = c; g.fillRect(x - k + 2, y - k + 2, k * 2 - 4, k * 2 - 4); };
    const marks = o.marks.filter((m) => on(m) && v.isSeen(m.x, m.y)), people = o.people.filter(on), mx = X(o.me.x), my = Y(o.me.y);
    for (const m of marks) { box(X(m.x), Y(m.y), r + (m.big ? 2 : 0), m.c); taken.push([X(m.x) - r, Y(m.y) - r, X(m.x) + r, Y(m.y) + r]); }
    for (const p of people) box(X(p.x), Y(p.y), r - 1, p.c);
    box(mx, my, r + 1, Math.floor(t * 3) % 2 ? '#d8433b' : '#ff8a7a', '#ffffff'); taken.push([mx - r, my - r, mx + r, my + r]);
    for (const m of [...marks].sort((a, b) => (b.big || 0) - (a.big || 0))) write([[m.name, m.sub ? m.c : '#f5f1ea', f], ...(m.sub ? [[m.sub, '#c9d3e0', Math.max(7, f - 3)]] : []), ...(m.note ? [[m.note, '#ffffff', Math.max(7, f - 3)]] : [])], X(m.x), Y(m.y), true);
    for (const p of people) write([[p.name, p.c, Math.max(7, f - 2)]], X(p.x), Y(p.y), false);
  }
}
