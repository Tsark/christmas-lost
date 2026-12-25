// The opening cutscene: Santa's study, the night the letters were stolen.
// Everything is worked out from the scene clock `t`, so skipping is instant and nothing drifts.
import { sfx, music } from './audio.js';

// ---- the words on screen (also listed in the game script PDF) ----
export const INTRO_LINES = [
  { t0: 0.8, t1: 6.5, text: 'Two days before Christmas, Santa sways in his maple rocking chair by the Hearth of Christmas, listening to the snow.' },
  { t0: 6.5, t1: 11.5, who: 'Santa', text: 'The last letters of the day... I\'ll get to them tomorrow. Ho... ho...' },
  { t0: 11.5, t1: 15, text: 'He dozes. The fire crackles and snaps as the embers burn low.' },
  { t0: 15.2, t1: 19, text: 'A loud SNAP wakes him. Only a few coals still glow, and the room is washed in deep red.' },
  { t0: 19, t1: 23, text: 'The clock on the wall reads midnight. It is Christmas Eve.' },
  { t0: 23, t1: 28.5, text: 'Beneath the clock, a shadow moves: enormous and jagged, its limbs bent in ways no limbs should bend.' },
  { t0: 28.5, t1: 34.5, text: 'It stoops over the desk and sifts through the letters, one by one.' },
  { t0: 34.5, t1: 37.2, text: 'Quietly, Santa lifts one stockinged foot off the stool and lowers it to the floor...' },
  { t0: 37.2, t1: 39, text: 'The creature whips its head around and SHRIEKS.' },
  { t0: 39, t1: 42.5, text: 'It snatches the rest of the letters and flings itself out of the fifth-story window.' },
  { t0: 42.5, t1: 46.5, text: '12:01. Far below, the creature barrels through the snow with the last letters of Christmas.' },
  { t0: 46.5, t1: 51, text: 'Only a few letters lie scattered where it dropped them. Santa pictures children waking on Christmas morning to nothing at all.' },
  { t0: 51, t1: 55.5, text: 'That thought is colder than any winter wind. He tightens his fists... and jumps.' },
];
const END = 57.5, HOLD = 0.34; // HOLD: pause just before a caption starts to fade
export const RW = 400, RH = 225;
const FLOOR = 150;

// ---------------------------------------------------------------- tiny pixel helpers
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export const lerp = (a, b, u) => a + (b - a) * u;
export const clamp01 = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
export const ease = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
export const seg = (u, a, b) => clamp01((u - a) / (b - a));
export function line(g, x0, y0, x1, y1, w, c) {
  g.fillStyle = c;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= n; i++) { const u = i / n; g.fillRect(Math.round(x0 + (x1 - x0) * u - w / 2), Math.round(y0 + (y1 - y0) * u - w / 2), w, w); }
}
export function disc(g, x, y, r, c) { g.fillStyle = c; for (let k = -r; k <= r; k++) { const w = Math.round(Math.sqrt(r * r - k * k)); g.fillRect(Math.round(x - w), Math.round(y + k), w * 2 + 1, 1); } }

// ---------------------------------------------------------------- the room (drawn once)
function buildRoom() {
  const cv = document.createElement('canvas'); cv.width = RW; cv.height = RH;
  const g = cv.getContext('2d'), R = rng(1224);
  // wallpaper: deep red with faint stripes and little gold diamonds
  g.fillStyle = '#5a2626'; g.fillRect(0, 0, RW, FLOOR);
  for (let x = 0; x < RW; x += 10) { g.fillStyle = '#4e2121'; g.fillRect(x, 0, 3, FLOOR); }
  for (let y = 16; y < 100; y += 16) for (let x = (y / 16) % 2 ? 5 : 0; x < RW; x += 20) { g.fillStyle = '#7a4a2e'; g.fillRect(x + 4, y, 1, 1); g.fillRect(x + 3, y + 1, 3, 1); g.fillRect(x + 4, y + 2, 1, 1); }
  // ceiling beam and picture rail
  g.fillStyle = '#2e1c10'; g.fillRect(0, 0, RW, 9); g.fillStyle = '#4a2e1a'; g.fillRect(0, 9, RW, 2);
  // wainscot panels
  g.fillStyle = '#5b3a22'; g.fillRect(0, 104, RW, FLOOR - 104);
  g.fillStyle = '#3e2716'; g.fillRect(0, 103, RW, 2);
  for (let x = 4; x < RW; x += 34) { g.fillStyle = '#4c301c'; g.fillRect(x, 110, 28, 34); g.fillStyle = '#6e4a2c'; g.fillRect(x, 110, 28, 1); g.fillRect(x, 110, 1, 34); }
  g.fillStyle = '#2e1c10'; g.fillRect(0, FLOOR - 3, RW, 3);
  // floor planks
  for (let y = FLOOR; y < RH; y += 9) {
    let x = -Math.floor(R() * 40);
    while (x < RW) { const w = 40 + Math.floor(R() * 50); g.fillStyle = R() < 0.5 ? '#6b4428' : '#62402a'; g.fillRect(x, y, w, 9); g.fillStyle = '#3a2416'; g.fillRect(x, y, 1, 9); for (let k = 0; k < 3; k++) { g.fillStyle = '#734a2c'; g.fillRect(x + 3 + Math.floor(R() * (w - 6)), y + 2 + Math.floor(R() * 5), 4, 1); } x += w; }
    g.fillStyle = '#3a2416'; g.fillRect(0, y, RW, 1);
  }
  // a round rug under the chair
  for (let k = -16; k <= 16; k++) { const w = Math.round(64 * Math.sqrt(1 - (k / 17) ** 2)); g.fillStyle = Math.abs(k) > 12 || w > 58 ? '#c9a54a' : (k + 40) % 6 < 3 ? '#7a2a2a' : '#6a2424'; g.fillRect(170 - w, 186 + k, w * 2, 1); }
  for (let k = -11; k <= 11; k++) { const w = Math.round(44 * Math.sqrt(1 - (k / 12) ** 2)); g.fillStyle = '#2f5a3a'; g.fillRect(170 - w, 186 + k, 2, 1); g.fillRect(170 + w - 2, 186 + k, 2, 1); }
  // fireplace: stone, mantel, stockings
  g.fillStyle = '#3e3c44'; g.fillRect(16, 60, 104, FLOOR - 60);
  for (let y = 62; y < FLOOR; y += 9) for (let x = 18 + ((y / 9) % 2) * 7; x < 118; x += 14) { g.fillStyle = R() < 0.5 ? '#6d6a72' : '#5f5c66'; g.fillRect(x, y, 12, 7); g.fillStyle = '#7c7983'; g.fillRect(x, y, 12, 1); }
  g.fillStyle = '#120a08'; g.fillRect(38, 92, 60, FLOOR - 92);
  g.fillStyle = '#241612'; for (let y = 92; y < FLOOR; y += 6) g.fillRect(38, y, 60, 1);
  g.fillStyle = '#3e3c44'; g.fillRect(36, 88, 64, 4);
  g.fillStyle = '#4a2e1a'; g.fillRect(8, 54, 120, 8); g.fillStyle = '#6e4a2c'; g.fillRect(8, 54, 120, 2); g.fillStyle = '#2e1c10'; g.fillRect(8, 61, 120, 1);
  g.fillStyle = '#5a5760'; g.fillRect(12, FLOOR, 112, 7); g.fillStyle = '#76737d'; g.fillRect(12, FLOOR, 112, 1);
  for (const [x, c] of [[30, '#c4524a'], [62, '#3f7a4a'], [94, '#c4524a']]) {
    g.fillStyle = '#f5f1ea'; g.fillRect(x, 62, 10, 4);
    g.fillStyle = c; g.fillRect(x + 1, 66, 8, 13); g.fillRect(x + 1, 76, 13, 6);
    g.fillStyle = '#f5f1ea'; g.fillRect(x + 10, 79, 4, 3);
  }
  // candles on the mantel
  for (const x of [20, 112]) { g.fillStyle = '#efe6d2'; g.fillRect(x, 44, 4, 10); g.fillStyle = '#c9a54a'; g.fillRect(x - 1, 53, 6, 1); }
  // a framed picture: a sleigh against the moon
  g.fillStyle = '#c9a54a'; g.fillRect(144, 32, 42, 30); g.fillStyle = '#1a2648'; g.fillRect(147, 35, 36, 24);
  disc(g, 174, 42, 5, '#e8e2c8'); g.fillStyle = '#0d1426'; g.fillRect(150, 50, 20, 2); g.fillRect(152, 48, 3, 2); g.fillRect(158, 48, 3, 2); g.fillRect(166, 47, 5, 3);
  // the clock case (face and hands are drawn live)
  g.fillStyle = '#3a2416'; g.fillRect(222, 60, 20, 36); g.fillStyle = '#4a2e1a'; g.fillRect(224, 62, 16, 32); g.fillStyle = '#120a08'; g.fillRect(227, 66, 10, 24);
  g.fillStyle = '#3a2416'; g.fillRect(220, 95, 24, 3);
  disc(g, 232, 46, 15, '#3a2416'); disc(g, 232, 46, 13, '#c9a54a'); disc(g, 232, 46, 11, '#efe6d2');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillStyle = '#3a2416'; g.fillRect(Math.round(232 + Math.sin(a) * 9), Math.round(46 - Math.cos(a) * 9), 1, 1); }
  // the desk
  g.fillStyle = '#2e1c10'; g.fillRect(262, 120, 6, 32); g.fillRect(334, 120, 6, 32);
  g.fillStyle = '#4a2e1a'; g.fillRect(268, 120, 66, 18); g.fillStyle = '#5b3a22'; g.fillRect(270, 122, 30, 14); g.fillRect(302, 122, 30, 14);
  g.fillStyle = '#c9a54a'; g.fillRect(284, 128, 2, 2); g.fillRect(316, 128, 2, 2);
  g.fillStyle = '#6e4a2c'; g.fillRect(258, 112, 86, 8); g.fillStyle = '#8a5e38'; g.fillRect(258, 112, 86, 1); g.fillStyle = '#2e1c10'; g.fillRect(258, 119, 86, 1);
  // inkwell and quill, and a little brass lamp (unlit)
  g.fillStyle = '#1a1a22'; g.fillRect(266, 107, 5, 5); g.fillStyle = '#f5f1ea'; g.fillRect(269, 99, 1, 8); g.fillRect(270, 98, 1, 3);
  g.fillStyle = '#c9a54a'; g.fillRect(332, 108, 6, 4); g.fillRect(334, 98, 2, 10); g.fillStyle = '#7a2a2a'; g.fillRect(329, 93, 12, 6);
  // window frame (panes, sky and curtains are live)
  g.fillStyle = '#2e1c10'; g.fillRect(348, 26, 48, 88); g.fillStyle = '#4a2e1a'; g.fillRect(346, 112, 52, 5);
  return cv;
}

// ---------------------------------------------------------------- the shadow creature
// (also used by the scenes at the ice cave) x,y = between its feet on the floor. o: { arms: [[near upper, near lower], [far...]] angles
// to use instead of swinging or reaching, tilt 0..1 head thrown back, back 0..1 spine arched, ph walk phase, stride, stoop 0..1, look -1 back/1 forward, reach 0..1, run, alpha, eyes }
export function drawShadow(g, x, y, o) {
  const C = '#06050b', RIM = '#2a2040', s = o.stride ?? 1;
  g.globalAlpha = o.alpha ?? 1;
  const hipX = x - 4 + (o.lunge || 0), hipY = y - 40 + (o.run ? 4 : 0) + Math.abs(Math.sin(o.ph)) * -2;
  const lean = lerp(-1.25, -0.25, o.stoop || 0) + (o.run ? 0.45 : 0) - (o.back || 0) * 0.45;
  const shX = hipX + Math.cos(lean) * 30, shY = hipY + Math.sin(lean) * 30;
  const limb = (ax, ay, a1, l1, a2, l2, w1, w2, claws) => {
    const kx = ax + Math.cos(a1) * l1, ky = ay + Math.sin(a1) * l1, fx = kx + Math.cos(a2) * l2, fy = ky + Math.sin(a2) * l2;
    line(g, ax - 1, ay - 1, kx - 1, ky - 1, w1, RIM); line(g, kx - 1, ky - 1, fx - 1, fy - 1, w2, RIM);
    line(g, ax, ay, kx, ky, w1, C); line(g, kx, ky, fx, fy, w2, C);
    if (claws) for (const d of [-0.5, 0, 0.5]) line(g, fx, fy, fx + Math.cos(a2 + d) * 7, fy + Math.sin(a2 + d) * 7, 1, C);
    return [fx, fy];
  };
  // far leg and arm first
  for (const side of [1, -1]) {
    const p = o.ph + (side > 0 ? 0 : Math.PI), sw = Math.sin(p) * 0.55 * s;
    limb(hipX, hipY, Math.PI / 2 - 0.25 + sw, 22, Math.PI / 2 + 0.55 + sw * 0.6, 24, side > 0 ? 5 : 4, 3, false);
  }
  // body: a hunched, ribbed torso
  line(g, hipX, hipY, shX, shY, 11, C);
  for (let k = 0; k < 5; k++) { const u = 0.2 + k * 0.15; line(g, lerp(hipX, shX, u) - 6, lerp(hipY, shY, u) - 2, lerp(hipX, shX, u) - 9, lerp(hipY, shY, u) + 3, 2, C); }
  // jagged spines down the back
  for (let k = 0; k < 6; k++) { const u = 0.1 + k * 0.16, bx = lerp(hipX, shX, u) - 4, by = lerp(hipY, shY, u) - 5; line(g, bx, by, bx - 4 - (k % 2) * 3, by - 6 - (k % 2) * 3, 2, C); }
  // head (turns to look back) with curling horns
  const look = o.look ?? 1, hx = shX + look * 9, hy = shY - 5 + (o.stoop || 0) * 6, tilt = o.tilt || 0;
  disc(g, hx, hy, 6, C); line(g, hx, hy + 2, hx + look * (9 - tilt * 2), hy + 5 - tilt * 14, 6, C);
  line(g, hx - look * 2, hy - 4, hx - look * 7, hy - 13, 3, C); line(g, hx - look * 7, hy - 13, hx - look * 3, hy - 19, 2, C);
  line(g, hx + look * 2, hy - 5, hx + look * 1, hy - 15, 2, C); line(g, hx + look * 1, hy - 15, hx + look * 5, hy - 20, 1, C);
  if (o.eyes) { g.fillStyle = `rgba(255,${o.eyes > 0.5 ? 60 : 120},40,${Math.min(1, o.eyes)})`; g.fillRect(Math.round(hx + look * 4), Math.round(hy - 1 - tilt * 3), 2, 1); g.fillRect(Math.round(hx + look * 7), Math.round(hy - tilt * 6), 1, 1); }
  // arms: long, two-jointed, reaching
  const reach = o.reach || 0, hold = [];
  for (const side of [1, -1]) {
    const p = o.ph + (side > 0 ? Math.PI : 0), sw = Math.sin(p) * 0.6 * s;
    const a1 = lerp(Math.PI / 2 + 0.3 + sw, 0.15, reach), a2 = lerp(Math.PI / 2 - 0.2 + sw * 0.5, 0.75, reach), set = o.arms && o.arms[side > 0 ? 0 : 1];
    hold.push(limb(shX, shY + 2, set ? set[0] : a1, 22, set ? set[1] : a2, 24, 3, 2, true));
  }
  // near leg last
  { const p = o.ph, sw = Math.sin(p) * 0.55 * s; limb(hipX, hipY, Math.PI / 2 - 0.25 + sw, 22, Math.PI / 2 + 0.55 + sw * 0.6, 24, 5, 3, false); }
  g.globalAlpha = 1;
  return hold[0];
}

// ---------------------------------------------------------------- letters
const PILE = 9, SIFT = [29.2, 30.2, 31.2, 32.2, 33.2], LAND = [[276, 176], [314, 182], [290, 192], [332, 188], [262, 186]];
export function letter(g, x, y, k) {
  g.fillStyle = '#3a2a1a'; g.fillRect(Math.round(x) - 6, Math.round(y) - 4, 12, 8);
  g.fillStyle = '#efe6d2'; g.fillRect(Math.round(x) - 5, Math.round(y) - 3, 10, 6);
  g.fillStyle = '#c9b89a'; g.fillRect(Math.round(x) - 4, Math.round(y) - 2, 4, 1); g.fillRect(Math.round(x) - 4, Math.round(y), 6, 1);
  g.fillStyle = k % 2 ? '#c4524a' : '#3f7a4a'; g.fillRect(Math.round(x) + 2, Math.round(y) - 2, 2, 2);
}

// ---------------------------------------------------------------- the cutscene
export class Intro {
  constructor(art) {
    this.art = art; this.t = 0; this.done = false; this.room = buildRoom();
    this.frame = document.createElement('canvas'); this.frame.width = RW; this.frame.height = RH; this.g = this.frame.getContext('2d');
    this.cues = [
      [0.1, () => music('overworld', 2)],
      [15, () => { sfx('crash', 0.55); this.shake = 0.35; music(null, 1.5); }],
      [19, () => sfx('key', 0.6)], [19.7, () => sfx('key', 0.6)], [20.4, () => sfx('key', 0.6)],
      ...SIFT.map((ts) => [ts, () => sfx('swing', 0.25)]),
      [37.2, () => { sfx('roar', 1.2); this.shake = 0.8; }],
      [38.4, () => sfx('warn', 0.9)],
      [40.3, () => { sfx('shatter', 0.7); sfx('dash', 1.2); }],
      [41.4, () => sfx('land', 1)],
      [51.5, () => { this.shake = 0.3; }],
      [54, () => sfx('dash', 1.3)],
    ];
    this.ci = 0; this.at = 0; this.held = new Set(); this.waiting = null;
  }
  // the epilogue: the same study, the fire built up again, a quarter to four, Santa at his desk
  static epilogue(art) { const e = new Intro(art); e.epi = true; e.t = 5; return e; }
  skip() { if (!this.done) { this.done = true; this.t = END; this.waiting = null; } }
  // the story pauses at the end of each caption until the player presses Next
  next() { if (this.waiting) { this.waiting = null; this.at0 = this.at; } }
  update(dt) {
    if (this.done) return;
    this.at += dt;
    this.shake = Math.max(0, (this.shake || 0) - dt);
    if (this.waiting) return;
    const nt = this.t + dt;
    const hold = INTRO_LINES.find((l, i) => i < INTRO_LINES.length - 1 && !this.held.has(i) && this.t < l.t1 - HOLD && nt >= l.t1 - HOLD);
    if (hold) { this.t = hold.t1 - HOLD; this.held.add(INTRO_LINES.indexOf(hold)); this.waiting = hold; }
    else this.t = nt;
    while (this.ci < this.cues.length && this.cues[this.ci][0] <= this.t) { this.cues[this.ci][1](); this.ci++; }
    if (this.t >= END) this.done = true;
  }
  // where Santa is and what he is doing, from the clock
  santa(t) {
    if (this.epi) return { mode: 'stand', x: 282, y: 166, dir: 'right' };
    if (t < 37.2) return { mode: 'sit' };
    if (t < 38.6) return { mode: 'stand', x: 186, y: 178, dir: 'right' };
    if (t < 40.4) { const u = ease(seg(t, 38.6, 40.4)); return { mode: 'run', x: lerp(186, 300, u), y: lerp(178, 170, u), dir: 'right' }; }
    if (t < 42) { const u = ease(seg(t, 40.4, 42)); return { mode: 'run', x: lerp(300, 342, u), y: lerp(170, 162, u), dir: 'right' }; }
    if (t < 46.5) return { mode: 'stand', x: 342, y: 162, dir: 'right' };
    if (t < 51) return { mode: 'stand', x: 342, y: 162, dir: 'left' };
    if (t < 54) return { mode: 'stand', x: 342, y: 162, dir: 'right', fists: true };
    if (t < 55.3) { const u = seg(t, 54, 55.3); return { mode: 'jump', x: lerp(342, 374, u), y: lerp(162, 92, u) - Math.sin(u * Math.PI) * 22, dir: 'right', alpha: 1 - seg(t, 54.9, 55.3) }; }
    return null;
  }
  creature(t) {
    if (this.epi || t < 22.5) return null;
    const a = clamp01((t - 22.5) / 1.5);
    if (t < 24) return { x: 232, y: 166, o: { ph: 0, alpha: a, stoop: 0.1 } };
    if (t < 28.5) { const u = seg(t, 24, 28.5); return { x: lerp(232, 292, u), y: lerp(166, 168, u), o: { ph: t * 4.2, stride: 0.9, stoop: 0.15 } }; }
    if (t < 37.2) { const st = ease(seg(t, 28.5, 29.2)); const k = SIFT.findIndex((s) => t >= s && t < s + 0.5); return { x: 292, y: 168, o: { ph: 0, stride: 0, stoop: 0.85 * st, reach: k >= 0 ? Math.sin(((t - SIFT[k]) / 0.5) * Math.PI) * 0.9 + 0.1 : 0.3 * st } }; }
    if (t < 38.6) { const sh = seg(t, 37.2, 37.5); return { x: 292, y: 168, o: { ph: 0, stride: 0, stoop: lerp(0.85, 0.3, sh), look: sh > 0.5 ? -1 : 1, eyes: 1, reach: 0.2, lunge: Math.sin(t * 50) * (t < 38 ? 2 : 0) } }; }
    if (t < 40.4) { const u = ease(seg(t, 38.6, 40.4)); return { x: lerp(292, 362, u), y: lerp(168, 156, u), o: { ph: t * 11, stride: 1.4, run: 1, look: 1, reach: 0.6, holding: true } }; }
    if (t < 41.3) { const u = seg(t, 40.4, 41.3); return { x: lerp(362, 384, u), y: lerp(156, 98, u) - Math.sin(u * Math.PI) * 30, o: { ph: 1, stride: 0.4, run: 1, reach: 0.8, holding: true, alpha: 1 - seg(t, 41, 41.3) } }; }
    return null;
  }
  draw(ctx, VW, VH) {
    const t = this.t, at = this.at, g = this.g, art = this.art;
    g.imageSmoothingEnabled = false;
    g.drawImage(this.room, 0, 0);
    // ---- clock hands: 11:58, midnight at 18.5-19s, then 12:01 at 41.5s
    const mins = this.epi ? -495 : t < 18.5 ? -2 : t < 19 ? lerp(-2, 0, seg(t, 18.5, 19)) : t < 41.5 ? 0 : 1; // (-495: a quarter to four)
    const ma = (mins / 60) * Math.PI * 2, ha = ((12 * 60 + mins) / 720) * Math.PI * 2;
    line(g, 232, 46, 232 + Math.sin(ha) * 6, 46 - Math.cos(ha) * 6, 2, '#2b1d1d');
    line(g, 232, 46, 232 + Math.sin(ma) * 9, 46 - Math.cos(ma) * 9, 1, '#2b1d1d');
    g.fillStyle = '#c4524a'; g.fillRect(231, 45, 2, 2);
    const pend = Math.sin(at * 3.1) * 3; line(g, 232, 67, 232 + pend, 84, 1, '#c9a54a'); disc(g, 232 + pend, 85, 2, '#c9a54a');
    // ---- the window: night sky, snow, and (after 40.3s) flung open
    const open = t >= 40.3, sw = open ? ease(seg(t, 40.3, 40.6)) : 0;
    g.fillStyle = '#0b1530'; g.fillRect(352, 30, 40, 80);
    for (let i = 0; i < 26; i++) { const sx = 352 + ((i * 37 + at * (8 + (i % 3) * 4)) % 40), sy = 30 + ((i * 53 + at * (14 + (i % 4) * 5)) % 80); g.fillStyle = i % 3 ? '#c9d6ec' : '#ffffff'; g.fillRect(Math.round(sx), Math.round(sy), 1, 1); }
    g.fillStyle = '#e3e9f1'; g.fillRect(352, 104, 40, 6); // snow on the sill outside
    if (!open) { g.fillStyle = 'rgba(160,190,230,0.12)'; g.fillRect(352, 30, 40, 80); g.fillStyle = '#2e1c10'; g.fillRect(371, 30, 2, 80); g.fillRect(352, 69, 40, 2); }
    else { const pw = Math.round(lerp(19, 5, sw)); g.fillStyle = '#2e1c10'; g.fillRect(352, 30, pw, 2); g.fillRect(352, 108, pw, 2); g.fillRect(352 + pw - 2, 30, 2, 80); g.fillStyle = 'rgba(160,190,230,0.2)'; g.fillRect(352, 30, pw, 80); g.fillStyle = '#2e1c10'; g.fillRect(392 - pw, 30, pw, 2); g.fillRect(392 - pw, 108, pw, 2); g.fillRect(392 - pw, 30, 2, 80); }
    // curtains (they billow once the cold gets in)
    const blow = open ? 4 + Math.sin(at * 6) * 3 : Math.sin(at * 0.8) * 0.6;
    for (const [cx0, dir] of [[340, -1], [396, 1]]) for (let y = 22; y < 118; y++) { const u = (y - 22) / 96, w = 9 + Math.round(Math.sin(y * 0.3 + at * (open ? 5 : 1)) * 1.5 + blow * u * -dir * (dir < 0 ? 1 : 0.4)); g.fillStyle = y % 6 < 3 ? '#8a2a2a' : '#7a2424'; g.fillRect(dir < 0 ? cx0 : cx0 - w, y, w, 1); }
    g.fillStyle = '#c9a54a'; g.fillRect(336, 20, 64, 3);
    // ---- the fire, dying down to embers
    const fire = t < 10 ? 0.95 : t < 15 ? lerp(0.95, 0.45, seg(t, 10, 15)) : 0.14 + Math.sin(at * 3) * 0.02;
    for (let i = 0; i < 9; i++) {
      const fx = 44 + i * 6, fh = Math.max(1, Math.round((10 + ((i * 7) % 11)) * fire * (0.75 + 0.25 * Math.sin(at * (9 + i) + i * 2))));
      g.fillStyle = '#d8432b'; g.fillRect(fx, FLOOR - 8 - fh, 5, fh);
      if (fh > 4) { g.fillStyle = '#ff8a2a'; g.fillRect(fx + 1, FLOOR - 8 - fh + 2, 3, fh - 2); }
      if (fh > 9) { g.fillStyle = '#ffd36b'; g.fillRect(fx + 2, FLOOR - 8 - Math.round(fh * 0.6), 1, Math.round(fh * 0.5)); }
    }
    g.fillStyle = '#3a1c10'; g.fillRect(46, FLOOR - 9, 44, 5); // logs
    for (let i = 0; i < 12; i++) { const on = Math.sin(at * 4 + i * 1.7) > -0.2; g.fillStyle = on ? '#ff6a2a' : '#a8301c'; g.fillRect(46 + i * 4, FLOOR - 6 + (i % 2), 3, 2); }
    if (t < 15 && Math.sin(at * 13) > 0.92) { g.fillStyle = '#ffd36b'; g.fillRect(60 + Math.round(Math.sin(at * 7) * 14), FLOOR - 26 - Math.round((at * 30) % 18), 1, 1); }
    // ---- letters on the desk, then flying off as it sifts them
    let left = PILE;
    for (const ts of SIFT) if (t >= ts) left--;
    if (t >= 38.6) left = 0;
    for (let k = 0; k < left; k++) letter(g, 300 + ((k * 5) % 3) - 1, 110 - k * 2, k);
    SIFT.forEach((ts, k) => {
      if (t < ts) return;
      const u = clamp01((t - ts) / 0.7), [lx, ly] = LAND[k];
      letter(g, lerp(300, lx, u), lerp(110 - (PILE - k) * 2, ly, u) - Math.sin(u * Math.PI) * 30, k + 1);
    });
    // ---- the footstool, the rocking chair and Santa
    const sa = this.santa(t), seated = sa && sa.mode === 'sit';
    g.fillStyle = '#4a2e1a'; g.fillRect(206, 168, 20, 5); g.fillStyle = '#6e4a2c'; g.fillRect(206, 168, 20, 1); g.fillStyle = '#2e1c10'; g.fillRect(208, 173, 2, 7); g.fillRect(222, 173, 2, 7);
    g.fillStyle = '#7a2a2a'; g.fillRect(207, 166, 18, 2);
    const rock = seated && t < 15 ? Math.sin(at * 1.7) : 0, rx = Math.round(rock * 2), ry = Math.round(Math.abs(rock));
    // rockers
    for (let x = 0; x <= 44; x++) { const y = 181 - Math.round(Math.sin((x / 44) * Math.PI) * 3) + Math.round(rock * (x - 22) / 22); g.fillStyle = '#4a2e1a'; g.fillRect(150 + x, y, 1, 2); }
    g.fillStyle = '#5b3a22'; g.fillRect(156, 170 + ry, 3, 11); g.fillRect(186, 170 + ry, 3, 11);
    // chair back (behind Santa)
    g.fillStyle = '#4a2e1a'; g.fillRect(150 + rx, 120 + ry, 4, 52); for (let k = 0; k < 4; k++) { g.fillStyle = '#6e4a2c'; g.fillRect(154 + rx + k * 3, 124 + ry, 2, 44); }
    g.fillStyle = '#4a2e1a'; g.fillRect(148 + rx, 118 + ry, 16, 4);
    const suit = art.suits ? art.suits.classic.set : art.santa;
    if (seated) {
      // Santa leans back in the chair, feet up on the stool (one foot lowers before he rises)
      const sp = suit.right[1], bx = 160 + rx, by = 140 + ry + (t >= 15 && t < 15.4 ? -2 : 0);
      g.drawImage(sp, 0, 0, 24, 25, bx - 2, by, 24, 25);
      const lower = ease(seg(t, 34.5, 36.8));
      g.fillStyle = '#963a35'; g.fillRect(bx + 12, by + 20, 18, 6);
      g.fillStyle = '#c4524a'; g.fillRect(bx + 12, by + 20, 18, 4);
      // far leg stays on the stool; the near one swings down
      g.fillStyle = '#25232a'; g.fillRect(bx + 30, by + 21, 5, 6); g.fillStyle = '#f5f1ea'; g.fillRect(bx + 28, by + 20, 2, 6);
      const kx = bx + 26, ky = by + 24, ang = lerp(0, Math.PI / 2 - 0.2, lower), fx = kx + Math.cos(ang) * 12, fy = ky + Math.sin(ang) * 12;
      line(g, kx, ky, fx, fy, 4, '#c4524a'); g.fillStyle = '#25232a'; g.fillRect(Math.round(fx) - 1, Math.round(fy) - 2, 6, 4);
      // seat cushion over the hips
      g.fillStyle = '#5b3a22'; g.fillRect(154 + rx, 166 + ry, 36, 4); g.fillStyle = '#7a2a2a'; g.fillRect(156 + rx, 163 + ry, 30, 3);
      // arm rest
      g.fillStyle = '#6e4a2c'; g.fillRect(156 + rx, 152 + ry, 26, 3); g.fillStyle = '#4a2e1a'; g.fillRect(180 + rx, 155 + ry, 3, 12);
      // dozing
      if (t > 1.5 && t < 15) for (let k = 0; k < 3; k++) { const ph = ((at * 0.5 + k / 3) % 1); g.globalAlpha = 1 - ph; g.fillStyle = '#e3e9f1'; const zx = Math.round(bx + 14 + ph * 10), zy = Math.round(by - 4 - ph * 20), zs = 2 + k; g.fillRect(zx, zy, zs + 1, 1); g.fillRect(zx + zs, zy + 1, 1, 1); g.fillRect(zx + 1, zy + zs, zs + 1, 1); g.fillRect(zx + Math.floor(zs / 2), zy + Math.floor(zs / 2), 1, 1); g.globalAlpha = 1; }
    } else {
      g.fillStyle = '#5b3a22'; g.fillRect(154 + rx, 166 + ry, 36, 4); g.fillStyle = '#7a2a2a'; g.fillRect(156 + rx, 163 + ry, 30, 3);
      g.fillStyle = '#6e4a2c'; g.fillRect(156 + rx, 152 + ry, 26, 3); g.fillStyle = '#4a2e1a'; g.fillRect(180 + rx, 155 + ry, 3, 12);
    }
    // ---- the creature
    const cr = this.creature(t);
    let hand = null;
    if (cr) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; for (let k = -2; k <= 2; k++) g.fillRect(Math.round(cr.x - 20 + Math.abs(k) * 4), Math.round(cr.y + k), 40 - Math.abs(k) * 8, 1);
      hand = drawShadow(g, cr.x, cr.y, cr.o);
      if (cr.o.holding && hand) { g.globalAlpha = cr.o.alpha ?? 1; for (let k = 0; k < 4; k++) letter(g, hand[0] + k, hand[1] - 2 - k * 2, k); g.globalAlpha = 1; }
    }
    // ---- Santa on his feet
    if (sa && !seated) {
      const set = sa.mode === 'run' ? suit[sa.dir] : suit[sa.dir];
      const fr = sa.mode === 'run' ? set[Math.floor(t * 12) % 4] : sa.mode === 'jump' ? set[2] : set[1];
      const bob = sa.fists ? Math.round(Math.sin(at * 30) * 0.8) : sa.mode === 'stand' && t < 37.6 ? -2 : 0;
      g.globalAlpha = sa.alpha ?? 1;
      g.fillStyle = 'rgba(0,0,0,0.3)'; if (sa.mode !== 'jump') g.fillRect(Math.round(sa.x) - 8, Math.round(sa.y) - 1, 16, 3);
      g.drawImage(fr, Math.round(sa.x) - 12, Math.round(sa.y) - 35 + bob);
      g.globalAlpha = 1;
      if (t >= 38.4 && t < 39.6 && !this.epi) bubble(g, sa.x, sa.y - 40, 'HEY!');
      if (this.epi) { letter(g, sa.x + 11, sa.y - 19 + Math.round(Math.sin(at * 1.3)), 2); }
    }
    // ---- snow blowing in once the window is open
    if (open) for (let i = 0; i < 40; i++) { const life = (at * 0.9 + i * 0.137) % 1, sx = 370 - life * (120 + (i % 7) * 25), sy = 60 + ((i * 29) % 50) + life * (40 + (i % 5) * 12) + Math.sin(at * 3 + i) * 3; g.fillStyle = `rgba(240,246,255,${(1 - life) * sw})`; g.fillRect(Math.round(sx), Math.round(sy), 1, 1); }
    // ---- light: warm firelight that dies to a deep red, then cold air from the window
    const dark = t < 10 ? 0.18 : t < 15 ? lerp(0.18, 0.34, seg(t, 10, 15)) : 0.56;
    g.fillStyle = `rgba(14,6,18,${dark})`; g.fillRect(0, 0, RW, RH);
    g.globalCompositeOperation = 'lighter';
    const fg = g.createRadialGradient(68, 130, 6, 68, 130, lerp(120, 300, fire));
    fg.addColorStop(0, t < 15 ? `rgba(255,150,60,${0.5 * fire})` : 'rgba(200,40,20,0.34)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fg; g.fillRect(0, 0, RW, RH);
    if (t >= 15) { g.fillStyle = 'rgba(90,10,10,0.16)'; g.fillRect(0, 0, RW, RH); }
    if (open) { const wg = g.createRadialGradient(372, 70, 4, 372, 70, 150); wg.addColorStop(0, 'rgba(120,160,230,0.32)'); wg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = wg; g.fillRect(0, 0, RW, RH); }
    g.globalCompositeOperation = 'source-over';
    // ---- put it on screen, as big as it fits, with the caption below
    ctx.fillStyle = '#05040a'; ctx.fillRect(0, 0, VW, VH);
    const capH = 44, fit = Math.min(VW / RW, (VH - capH) / RH), sc = fit >= 1 ? Math.floor(fit) : fit, w = Math.round(RW * sc), h = Math.round(RH * sc);
    const sh = this.shake > 0 ? Math.round((Math.random() - 0.5) * 6) : 0;
    const ox = Math.round((VW - w) / 2) + sh, oy = Math.max(0, Math.round((VH - capH - h) / 2)) + (this.shake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(g.canvas, ox, oy, w, h);
    // fade in at the start and to white at the end
    const fin = this.epi ? 1 - clamp01(at / 2.2) : 1 - clamp01(t / 2.2), fout = this.epi ? 0 : clamp01((t - 55.2) / 1.2);
    if (fin > 0) { ctx.fillStyle = `rgba(5,4,10,${fin})`; ctx.fillRect(0, 0, VW, VH); }
    if (fout > 0) { ctx.fillStyle = `rgba(240,246,255,${fout})`; ctx.fillRect(0, 0, VW, VH); }
    // the caption
    const cap = this.epi ? null : INTRO_LINES.find((l) => t >= l.t0 && t < l.t1);
    if (cap && fout < 0.5) {
      const a = this.waiting === cap ? 1 : Math.min(1, (t - cap.t0) * 3, (cap.t1 - t) * 3);
      caption(ctx, VW, Math.min(VH - 8, oy + h + 6), cap, a);
    }
  }
}

function bubble(g, x, y, text) {
  g.font = '8px "Press Start 2P", monospace'; g.textBaseline = 'top'; g.textAlign = 'center';
  const w = Math.ceil(g.measureText(text).width) + 8;
  g.fillStyle = '#120c14'; g.fillRect(Math.round(x - w / 2) - 1, Math.round(y) - 13, w + 2, 14);
  g.fillStyle = '#f5f1ea'; g.fillRect(Math.round(x - w / 2), Math.round(y) - 12, w, 12);
  g.fillStyle = '#c4524a'; g.fillText(text, Math.round(x), Math.round(y) - 10);
}
export function caption(ctx, VW, y, cap, alpha) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.font = '8px "Press Start 2P", monospace'; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
  const maxW = Math.min(VW - 24, 460), words = (cap.who ? cap.who + ': ' + (cap.text.startsWith('"') ? cap.text : '"' + cap.text + '"') : cap.text).split(' '), lines = [];
  let cur = '';
  for (const wd of words) { const tt = cur ? cur + ' ' + wd : wd; if (ctx.measureText(tt).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = tt; }
  if (cur) lines.push(cur);
  const top = Math.min(y, ctx.canvas.height - lines.length * 12 - 4);
  lines.forEach((l, i) => {
    ctx.fillStyle = '#000000'; ctx.fillText(l, Math.round(VW / 2) + 1, top + i * 12 + 1);
    ctx.fillStyle = cap.who ? '#ffd36b' : '#f5f1ea'; ctx.fillText(l, Math.round(VW / 2), top + i * 12);
  });
  ctx.restore();
}
