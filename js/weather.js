// Snowfall that lives in the world. Every flake has a spot on the ground (x, y) and a height (z);
// it is drawn at (x, y - z), so it falls toward its own spot on the snow. Each flake is lit by the
// lanterns, fires and Santa's glow it passes through: faint in the dark, bright and tinted in the light. The weather drifts on its own between
// calm, flurries, steady snow, heavy snow and blizzards, with wind that turns and gusts.
//
// The schedule is worked out from a seed and the weather clock, so two players with the same
// seed and clock see the same sky (the host will share both in multiplayer).

export const WEATHERS = {
  calm: { dens: 0.16, wind: 6, size: 0.25, fall: 0.9, fog: 0, gust: 0.3 },
  flurries: { dens: 0.42, wind: 20, size: 0.35, fall: 1, fog: 0, gust: 0.6 },
  steady: { dens: 0.7, wind: 30, size: 0.5, fall: 1, fog: 0.025, gust: 0.7 },
  heavy: { dens: 1, wind: 22, size: 0.9, fall: 0.75, fog: 0.06, gust: 0.5 },
  blizzard: { dens: 1, wind: 155, size: 0.12, fall: 1.5, fog: 0.15, gust: 1 },
};
const NEXT = {
  calm: [['flurries', 3], ['steady', 1]],
  flurries: [['calm', 1.5], ['steady', 3], ['heavy', 1]],
  steady: [['flurries', 2], ['heavy', 2], ['blizzard', 0.7]],
  heavy: [['steady', 2], ['blizzard', 1.2], ['flurries', 1]],
  blizzard: [['heavy', 2], ['steady', 1.5]],
};
const BLEND = 14; // seconds to drift from one weather into the next

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const mix = (a, b, u) => a + (b - a) * u;

export class Weather {
  constructor(seed = 1225, mobile = false) {
    this.seed = seed; this.clock = 0; this.forced = null;
    this.N = mobile ? 520 : 1100;
    const N = this.N;
    this.x = new Float32Array(N); this.y = new Float32Array(N); this.z = new Float32Array(N);
    this.vz = new Float32Array(N); this.k = new Float32Array(N); this.ph = new Float32Array(N);
    this.near = Array.from({ length: mobile ? 14 : 26 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random(), ph: Math.random() * 6 }));
    this.ready = false;
    this.segs = []; this.R = rng(seed);
    this.p = { ...WEATHERS.flurries }; this.windX = -1; this.windY = 0; this.speed = 0;
  }
  // the weather in effect at clock time t, generated as far ahead as needed
  segAt(t) {
    if (!this.segs.length) this.segs.push({ name: 'flurries', t0: 0, t1: 55 + this.R() * 40 });
    while (this.segs[this.segs.length - 1].t1 <= t) {
      const last = this.segs[this.segs.length - 1], opts = NEXT[last.name];
      let r = this.R() * opts.reduce((s, o) => s + o[1], 0), name = opts[0][0];
      for (const [n, w] of opts) { if ((r -= w) <= 0) { name = n; break; } }
      this.segs.push({ name, t0: last.t1, t1: last.t1 + 45 + this.R() * 65, from: last.name });
      if (this.segs.length > 40) this.segs.splice(0, 20);
    }
    return this.segs.find((s) => t >= s.t0 && t < s.t1) || this.segs[this.segs.length - 1];
  }
  get name() { return this.forced ? this.forced.name : this.segAt(this.clock).name; }
  // an admin override (/weather): hold one weather for a few minutes
  force(name) { if (!WEATHERS[name]) return false; this.forced = { name, until: this.clock + 240, from: { ...this.p }, t0: this.clock }; return true; }
  sync(seed, clock) { if (seed !== this.seed) { this.seed = seed; this.segs = []; this.R = rng(seed); } this.clock = clock; }

  params() {
    let target, from, u;
    if (this.forced) {
      if (this.clock > this.forced.until) this.forced = null;
      else { target = WEATHERS[this.forced.name]; from = this.forced.from; u = Math.min(1, (this.clock - this.forced.t0) / 4); }
    }
    if (!target) {
      const s = this.segAt(this.clock);
      target = WEATHERS[s.name]; from = WEATHERS[s.from || s.name]; u = Math.min(1, (this.clock - s.t0) / BLEND);
    }
    u = u * u * (3 - 2 * u);
    const out = {};
    for (const k in target) out[k] = mix(from[k], target[k], u);
    return out;
  }

  // place one flake somewhere in the falling volume around the camera
  spawn(i, cx, cy, VW, VH, anywhere) {
    const ZM = VH * 0.95;
    this.x[i] = cx - 60 + Math.random() * (VW + 120);
    this.y[i] = cy + Math.random() * (VH + ZM);
    this.z[i] = anywhere ? Math.random() * ZM : ZM * (0.75 + Math.random() * 0.25);
    this.ph[i] = Math.random() * 6.283;
    // k: 0 fine powder .. 1 big clump (weather decides how big flakes run)
    const big = this.p.size;
    this.k[i] = Math.min(1, Math.max(0, Math.random() * 0.8 + (big - 0.4) * 0.9 + (Math.random() < big * 0.35 ? 0.35 : 0)));
    this.vz[i] = 34 - this.k[i] * 16 + Math.random() * 8;
  }

  update(dt, cx, cy, VW, VH) {
    this.clock += dt;
    const p = this.p = this.params();
    // the wind turns slowly and gusts now and then
    const c = this.clock;
    const ang = Math.PI + Math.sin(c * 0.011 + this.seed) * 0.8 + Math.sin(c * 0.047) * 0.25;
    const gust = 1 + p.gust * (Math.max(0, Math.sin(c * 0.23 + Math.sin(c * 0.07) * 2)) ** 5) * 1.6;
    this.speed = p.wind * gust;
    this.windX = Math.cos(ang) * this.speed; this.windY = Math.sin(ang) * this.speed * 0.35;
    const n = Math.round(this.N * p.dens), ZM = VH * 0.95, W = VW + 120, Hh = VH + ZM;
    if (!this.ready) { for (let i = 0; i < this.N; i++) this.spawn(i, cx, cy, VW, VH, true); this.ready = true; }
    for (let i = 0; i < n; i++) {
      const k = this.k[i], sway = Math.sin(c * (1.1 + k) + this.ph[i]) * (4 + k * 8);
      this.x[i] += (this.windX * (0.75 + 0.35 * (1 - k)) + sway) * dt;
      this.y[i] += this.windY * dt;
      this.z[i] -= this.vz[i] * p.fall * dt;
      if (this.z[i] <= 0) { this.spawn(i, cx, cy, VW, VH, false); continue; }
      // keep the volume wrapped around the camera so the snow never thins out as Santa walks
      let dx = this.x[i] - (cx - 60);
      if (dx < 0 || dx > W) { dx = ((dx % W) + W) % W; this.x[i] = cx - 60 + dx; }
      let dy = this.y[i] - cy;
      if (dy < 0 || dy > Hh) { dy = ((dy % Hh) + Hh) % Hh; this.y[i] = cy + dy; }
    }
    this.active = n;
    for (const f of this.near) {
      f.x += ((this.windX * 2.4 + Math.sin(c + f.ph) * 10) * dt) / VW;
      f.y += ((60 + f.s * 40) * p.fall * dt) / VH;
      if (f.y > 1.05) { f.y = -0.05; f.x = Math.random(); }
      if (f.x < -0.05) f.x += 1.1; else if (f.x > 1.05) f.x -= 1.1;
    }
  }

  // the falling snow, drawn over the night: each flake is as bright as the light it is falling
  // through (lanterns, fires, Santa's glow), so snow is faint in the dark and sparkles in the light.
  // lights: [{ x, y, r, cold }] in screen space; glow: { x, y, r } for Santa's own light, or null.
  draw(ctx, cx, cy, VW, VH, lights = [], glow = null) {
    if (!this.ready) return;
    const n = this.active || 0, streak = Math.min(6, this.speed / 30), sx0 = this.windX / (this.speed || 1), sy0 = this.windY / (this.speed || 1);
    const Ls = lights.filter((q) => q.x > -q.r && q.y > -q.r && q.x < VW + q.r && q.y < VH + q.r);
    const STY = ['#7d8db0', '#e9f0fb', '#ffe2b8', '#d4ecff']; // dim, lit, warm, cold
    let cur = -1;
    for (let i = 0; i < n; i++) {
      const X = Math.round(this.x[i] - cx), Y = Math.round(this.y[i] - cy - this.z[i]);
      if (X < -4 || Y < -4 || X > VW + 4 || Y > VH + 4) continue;
      // how much light reaches this flake
      let b = 0, tint = 1;
      if (glow) { const dx = X - glow.x, dy = Y - glow.y, d = Math.sqrt(dx * dx + dy * dy); if (d < glow.r) b = (1 - d / glow.r) * 0.85; }
      for (const q of Ls) {
        const dx = X - q.x, dy = Y - q.y, d2 = dx * dx + dy * dy, r = q.r * 1.05;
        if (d2 >= r * r) continue;
        const v = 1 - Math.sqrt(d2) / r;
        if (v > b) { b = v; tint = q.cold ? 3 : 2; }
      }
      const k = this.k[i], sty = b > 0.12 ? tint : 0;
      if (sty !== cur) { ctx.fillStyle = STY[sty]; cur = sty; }
      ctx.globalAlpha = Math.min(1, (0.3 + k * 0.25) + b * 0.9);
      if (streak > 2.2 && k < 0.6) {
        for (let s = 0; s < streak; s++) ctx.fillRect(Math.round(X - sx0 * s), Math.round(Y - sy0 * s), 1, 1);
      } else if (k > 0.82) {
        ctx.fillRect(X - 1, Y, 3, 1); ctx.fillRect(X, Y - 1, 1, 3); ctx.fillRect(X, Y, 2, 2);
      } else if (k > 0.62) {
        ctx.fillRect(X - 1, Y, 3, 1); ctx.fillRect(X, Y - 1, 1, 3);
      } else if (k > 0.35 || b > 0.5) ctx.fillRect(X, Y, 2, 2);
      else ctx.fillRect(X, Y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  // big, soft flakes right in front of the camera, and the haze of heavy snow (after the darkness)
  drawNear(ctx, VW, VH) {
    const p = this.p;
    const m = Math.round(this.near.length * Math.min(1, p.dens * (0.4 + p.size)));
    for (let i = 0; i < m; i++) {
      const f = this.near[i], X = Math.round(f.x * VW), Y = Math.round(f.y * VH), s = 2 + Math.round(f.s * 2);
      ctx.fillStyle = `rgba(235,242,255,${0.1 + f.s * 0.14})`;
      ctx.fillRect(X - s, Y - s + 1, s * 2, s * 2 - 2); ctx.fillRect(X - s + 1, Y - s, s * 2 - 2, s * 2);
    }
    if (p.fog > 0.005) {
      ctx.fillStyle = `rgba(150,164,190,${p.fog})`; ctx.fillRect(0, 0, VW, VH);
      // drifting sheets of blown snow in a blizzard
      if (p.fog > 0.08) for (let k = 0; k < 4; k++) {
        const ph = ((this.clock * (0.06 + k * 0.025) * Math.sign(-this.windX || 1)) + k * 0.31) % 1, yy = ((k * 0.29 + Math.sin(this.clock * 0.1 + k) * 0.08) % 1) * VH;
        const g = ctx.createLinearGradient(0, yy - 40, 0, yy + 40);
        g.addColorStop(0, 'rgba(190,202,224,0)'); g.addColorStop(0.5, `rgba(190,202,224,${(p.fog - 0.08) * 1.6 * (0.6 + 0.4 * Math.sin(ph * 6.283))})`); g.addColorStop(1, 'rgba(190,202,224,0)');
        ctx.fillStyle = g; ctx.fillRect(0, yy - 40, VW, 80);
      }
    }
  }
}
