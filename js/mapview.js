// The M map: a parchment-style overview that only shows ground Santa has explored.
const CELL = 64, PX = 16; // fog cells in world px; world px per map pixel
const COLORS = ['#2e4a39', '#e3e9f1', '#b7a58c', '#3b6a94', '#9cc4e6', '#c9d3e0', '#8a5a3a'];

export class MapView {
  constructor(world) {
    this.world = world;
    this.gw = Math.ceil(world.W / CELL); this.gh = Math.ceil(world.H / CELL);
    this.seen = new Uint8Array(this.gw * this.gh);
    this.img = null;
  }

  reveal(x, y, r = 300) {
    const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
    const r0 = Math.floor((y - r) / CELL), r1 = Math.floor((y + r) / CELL);
    for (let gy = Math.max(0, r0); gy <= Math.min(this.gh - 1, r1); gy++)
      for (let gx = Math.max(0, c0); gx <= Math.min(this.gw - 1, c1); gx++)
        if (Math.hypot(gx * CELL + CELL / 2 - x, gy * CELL + CELL / 2 - y) < r) this.seen[gy * this.gw + gx] = 1;
  }
  isSeen(x, y) {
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
    if (!str) return;
    try {
      const s = atob(str);
      for (let i = 0; i < s.length; i++) for (let k = 0; k < 8; k++) if (i * 8 + k < this.seen.length) this.seen[i * 8 + k] = (s.charCodeAt(i) >> k) & 1;
    } catch { /* ignore a damaged map */ }
  }

  build() {
    const w = Math.ceil(this.world.W / PX), h = Math.ceil(this.world.H / PX);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const id = g.createImageData(w, h), d = id.data;
    const rgb = COLORS.map((hx) => [parseInt(hx.slice(1, 3), 16), parseInt(hx.slice(3, 5), 16), parseInt(hx.slice(5, 7), 16)]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const t = this.world.terrainAt(x * PX + 4, y * PX + 4), i = (y * w + x) * 4;
        let [r, gg, b] = rgb[t];
        if (t === 0 && (x + y) % 3 === 0) { r -= 10; gg -= 12; b -= 10; } // a little tree texture
        d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
      }
    g.putImageData(id, 0, 0);
    this.img = c;
  }

  render(cv, player, zones, t) {
    if (!this.img) this.build();
    const w = this.img.width, h = this.img.height;
    if (cv.width !== w) { cv.width = w; cv.height = h; }
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#0b0f1e';
    g.fillRect(0, 0, w, h);
    g.drawImage(this.img, 0, 0);
    // fog over everything not yet explored
    const cs = CELL / PX;
    g.fillStyle = '#0d1224';
    for (let gy = 0; gy < this.gh; gy++)
      for (let gx = 0; gx < this.gw; gx++)
        if (!this.seen[gy * this.gw + gx]) g.fillRect(gx * cs, gy * cs, cs, cs);
    // places Santa has found
    g.font = '14px "Press Start 2P", monospace';
    g.textAlign = 'center';
    for (const z of zones) {
      if (!this.isSeen(z.x, z.y)) continue;
      const x = z.x / PX, y = z.y / PX;
      const col = z.id === 'hub' ? '#ff9a3c' : z.id === 'workshop' ? '#d8433b' : z.id === 'cave' ? '#7fd0ff' : z.secret ? '#b48cff' : z.boss ? '#ff5a5a' : '#f0c94e';
      g.fillStyle = '#120c14'; g.fillRect(x - 6, y - 6, 12, 12);
      g.fillStyle = col; g.fillRect(x - 4, y - 4, 8, 8);
      g.fillStyle = '#120c14'; g.fillText(z.name, x + 2, y - 12);
      g.fillStyle = '#f5f1ea'; g.fillText(z.name, x, y - 14);
    }
    // Santa
    const px = player.x / PX, py = player.y / PX;
    g.fillStyle = '#ffffff'; g.fillRect(px - 6, py - 6, 12, 12);
    g.fillStyle = Math.floor(t * 3) % 2 ? '#d8433b' : '#ff8a7a'; g.fillRect(px - 4, py - 4, 8, 8);
  }
}
