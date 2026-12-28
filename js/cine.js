// The scenes at the ice cave, drawn and paced like the opening (intro.js): a small framed stage, captions
// underneath, a pause at the end of each caption until the player presses Next.
//   visionScene  - Santa lays a hand on the door, and the ice shows him the cave
//   lairScene    - inside at last, just before the fight
//   endingScene  - after the fight: the binding, the letter, the father, and Santa back at his desk
//   paintMemory  - three summers: seen through the ice without understanding, and again with Peter's letter
import { RW, RH, lerp, clamp01, ease, seg, line, disc, drawShadow, letter, caption, Intro } from './intro.js';
import { drawFather, drawGifts, PETER_LETTER } from './finale.js';
import { hash2, vnoise } from './util.js';
import { sfx, music } from './audio.js';

const HOLD = 0.34;

// ---- the words on screen (also listed in the game script PDF) ----
export const VISION_LINES = [
  { shot: 'door', dur: 5, text: 'Santa presses a gloved hand to the frost... and the ice shows him the cave beyond.' },
  { shot: 'cave', dur: 5, text: 'The creature crouches over a heap of letters, ripping them open one after another. It barely glances at each before flinging it away.' },
  { shot: 'cave', dur: 3.2, who: 'The creature', text: 'Want, want, WANT! Every one of them! And what is it a child WANTS?', roar: 0.7 },
  { shot: 'cave', dur: 3.4, who: 'The creature', text: 'A PHONE! A bright little window, so they need never look up!', born: 0 },
  { shot: 'cave', dur: 3.4, who: 'The creature', text: 'Fine new clothes! And a MIRROR, to see how fine they look!', born: 1 },
  { shot: 'cave', dur: 3.4, who: 'The creature', text: 'A LAPTOP! All the others have one! ALL the others!', born: 2 },
  { shot: 'cave', dur: 3.4, who: 'The creature', text: 'A CAR! Red, and shining, and faster than anybody\'s!', born: 3 },
  { shot: 'cave', dur: 3.4, who: 'The creature', text: 'Sweets! CHOCOLATE! Mountains of it, until they are sick!', born: 4 },
  { shot: 'cave', dur: 3.8, who: 'The creature', text: 'And GOLD! It is always gold, at the bottom! Is it not? IS IT NOT?', born: 5 },
  { shot: 'seal', dur: 5.5, text: 'One by one, the things it screamed for lumber out into the night. Behind the last of them, a wall of ice grinds shut.' },
  { shot: 'bike', dur: 4.2, text: 'The ice clouds over. For a moment it shows something else: a long hill in summer, and a bicycle flying down it.' },
  { shot: 'bow', dur: 4.2, text: 'A straw target. A small bow, drawn back with both arms shaking.' },
  { shot: 'catch', dur: 4.2, text: 'A ball, going back and forth, until it is too dark to see.' },
  { shot: 'howl', dur: 4.2, text: 'Then the creature throws back its head and howls, until the whole mountain trembles.' },
  { shot: 'after', dur: 3.4, text: 'The frost creeps back. Six empty keyholes glitter in the ice.' },
  { shot: 'after', dur: 4.6, who: 'Santa', text: 'The legend of old... that pernicious Krampus, sent to disrupt the joy of Christmas gifts.' },
  { shot: 'after', dur: 3.8, who: 'Santa', text: 'Six keys, then. The sooner I have them, the sooner the children have their presents.' },
];
export const LAIR_LINES = [
  { shot: 'enter', dur: 4.6, text: 'The cave floor is a sea of torn paper: hundreds of Christmas letters, ripped open and thrown aside.' },
  { shot: 'heap', dur: 4.4, text: 'In the middle of it all, the creature crouches over one last letter. Its claws are shaking.' },
  { shot: 'hands', dur: 4.4, text: 'Slowly, carefully, it begins to unfold it...' },
  { shot: 'stand', dur: 2.6, who: 'Santa', text: 'Put it down.' },
  { shot: 'turn', dur: 4.2, text: 'The creature whips around, horns scraping the ice. Its eyes blaze red, and it shrieks so loudly that icicles rain from the ceiling.' },
  { shot: 'face', dur: 2.8, who: 'Krampus', text: 'MINE! THIS ONE IS MINE!' },
];

export const ENDING_LINES = [
  { shot: 'bind', dur: 5, text: 'Golden ribbons of Christmas light coil around the creature and pin it to the ice. It thrashes once... then lies still.' },
  { shot: 'fly', dur: 4.6, text: 'A single letter slips from its claws, the only one in the cave left whole. It spins up into the air...' },
  { shot: 'santa', dur: 4.2, text: '...and Santa catches it. He unfolds it, and reads it quietly to himself.' },
  { shot: 'mine', dur: 3, who: 'Krampus', text: 'GIVE IT BACK! THAT ONE IS MINE!', roar: 1.5 },
  { shot: 'santa', dur: 3.6, who: 'Santa', text: 'This was written to me, by a child. What could you want with it?' },
  { shot: 'close', dur: 3, who: 'Krampus', text: '...It is my son\'s.' },
  { shot: 'slack', dur: 4.2, text: 'The ribbons go slack. The creature does not try to stand.' },
  { shot: 'close', dur: 4.6, who: 'Krampus', text: 'Peter. He walked it to the post himself. He would not let me look. He said it was a secret, between him and you.' },
  { shot: 'close', dur: 4.4, who: 'Krampus', text: 'That was last week. It is the last thing he wrote. The house is... it is very quiet now.' },
  { shot: 'close', dur: 4.8, who: 'Krampus', text: 'I only wanted to know what it was. I went through every letter on your desk, and all I could think of was everything the other children have.' },
  { shot: 'close', dur: 3.4, who: 'Krampus', text: 'There was always something I was going to get him.' },
  { shot: 'keys', dur: 4.4, text: 'Santa looks back at the door of ice, and the six keys standing in it.' },
  { shot: 'plead', dur: 4.6, who: 'Krampus', text: 'I found it, and I cannot read it. The words will not hold still. Please. You read it.' },
  { shot: 'santa', dur: 3.2, text: 'Santa unfolds the letter, and reads it aloud.', song: 'peter' },
  { shot: 'letter', dur: 11, who: "Peter's letter", text: PETER_LETTER },
  { shot: 'hush', dur: 3.6, text: 'For a long moment, the cave is silent.' },
  { shot: 'change', dur: 6, text: 'Then the creature falls to its knees. The black fur crumbles away like ash, the claws soften into hands...' },
  { shot: 'man', dur: 3, text: 'Kneeling on the ice is only a man.' },
  { shot: 'man', dur: 4.4, who: "Peter's father", text: 'Pedals... He wore the last ones out on the hill. I could never keep up with him.' },
  { shot: 'man', dur: 3.6, who: "Peter's father", text: 'And three arrows. We lost three in the hedge.' },
  { shot: 'man', dur: 4, who: "Peter's father", text: "But that's not... That's only what we did on Saturdays." },
  { shot: 'santa', dur: 3.6, text: 'Santa reads the letter again, all the way to the end.' },
  { shot: 'santa', dur: 3.8, who: 'Santa', text: 'I have read these all my life. I thought they were lists.' },
  { shot: 'gifts', dur: 5.4, text: 'Santa reaches into his sack, and draws out a set of bicycle pedals, a brand-new baseball glove, and three arrows fletched in red and green.' },
  { shot: 'gifts', dur: 4, who: 'Santa', text: 'These were always going to your house. Don\'t put them on a shelf.' },
  { shot: 'glove', dur: 5, text: 'The man picks up the glove. It is much too small for him. He puts his hand in it anyway.' },
  { shot: 'glove', dur: 3, who: "Peter's father", text: '...Thank you.' },
  { shot: 'snow', dur: 4.2, text: 'Outside, the snow keeps falling.' },
];
// (left out for now, at the owner's wish: the story goes straight on from the cave in Part Two. EndingScene still knows how to draw it)
export const STUDY_LINES = [
  { shot: 'study', dur: 5, text: 'Back at the workshop, the fire has been built up again. The clock above the desk reads a quarter to four.' },
  { shot: 'study', dur: 4.6, text: 'The letters the creature left behind are stacked on the desk, a little crumpled. Santa picks up the first one.' },
  { shot: 'study', dur: 3.4, who: 'Santa', text: '"I\'ll get to them tomorrow"...' },
  { shot: 'study', dur: 4.4, who: 'Santa', text: 'No. Not tomorrow. Tonight. Every last one of them.' },
];

// ---------------------------------------------------------------- shared drawing
const canvas = (w = RW, h = RH) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const glow = (g, x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
const lit = (g, fn) => { g.globalCompositeOperation = 'lighter'; fn(); g.globalCompositeOperation = 'source-over'; };
function poly(g, pts, c) {
  let y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  g.fillStyle = c;
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const xs = [], yc = y + 0.5;
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); });
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) g.fillRect(Math.round(xs[k]), y, Math.max(1, Math.round(xs[k + 1]) - Math.round(xs[k])), 1);
  }
}
const icicle = (g, x, y, h, w) => { for (let i = 0; i < h; i++) { const ww = Math.max(1, Math.round((1 - i / h) * w)); px(g, x - ww / 2, y + i, ww, 1, i % 7 === 0 ? '#5b94cd' : '#86b9e4'); if (ww > 2) px(g, x - ww / 2, y + i, 1, 1, '#d8eeff'); } };
const spike = (g, x, y, h, w, c, hi) => { for (let i = 0; i < h; i++) { const ww = Math.max(1, Math.round((1 - i / h) * w)); px(g, x - ww / 2, y - i, ww, 1, c); if (hi) px(g, x - ww / 2, y - i, Math.max(1, ww >> 2), 1, hi); } };
// a facetted sheet of ice or rock: each pixel takes the tone of its nearest seed, with a paler seam between
function facets(g, x0, y0, w, h, n, seed, tones, seam, lightAt) {
  const S = []; for (let k = 0; k < n; k++) S.push([x0 + hash2(k, seed) * w, y0 + hash2(k, seed + 1) * h, hash2(k, seed + 2)]);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    let a = 1e9, b = 1e9, q = null;
    for (const s of S) { const dx = s[0] - x, dy = (s[1] - y) * 0.72, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; q = s; } else if (d < b) b = d; }
    const L = q[2] * 0.55 + lightAt(q[0], q[1]) * 0.75 + (hash2(x, y) - 0.5) * 0.05;
    g.fillStyle = Math.sqrt(b) - Math.sqrt(a) < 0.9 ? seam : tones[Math.max(0, Math.min(tones.length - 1, Math.floor(L * tones.length)))];
    g.fillRect(x, y, 1, 1);
  }
}

// ---------------------------------------------------------------- the inside of the cave (drawn once)
const GROUND = 156, HEAP = { x: 128, y: 184 }, ARCH = { x: 344, y: 168, w: 26, h: 74 };
let caveSet = null;
function buildCaveSet() {
  const cv = canvas(), g = cv.getContext('2d');
  facets(g, 0, 0, RW, GROUND, 95, 5, ['#0c1424', '#101b31', '#16243f', '#1d2f50', '#263c62', '#324b76'], '#3a5684', (x, y) => clamp01(1 - Math.hypot((x - 150) / 210, (y - 40) / 150)) * 0.9);
  // the floor: plates of old ice, paler under the crack in the roof
  for (let y = GROUND; y < RH; y++) for (let x = 0; x < RW; x++) {
    const u = (y - GROUND) / (RH - GROUND), n = vnoise(x * 0.028 / (0.6 + u), y * 0.09, 3), near = clamp01(1 - Math.hypot((x - 150) / 190, (y - 186) / 46));
    const L = n * 0.55 + near * 0.6;
    let c = L > 0.8 ? '#4a6890' : L > 0.62 ? '#3a5478' : L > 0.42 ? '#2d4261' : L > 0.25 ? '#22334e' : '#192740';
    if (Math.abs(vnoise(x * 0.02, y * 0.07, 41) - 0.5) < 0.012) c = '#6f9fc8';
    if (hash2(x, y) < 0.012) c = '#9fc4e4';
    g.fillStyle = c; g.fillRect(x, y, 1, 1);
  }
  for (let x = 0; x < RW; x++) { const h = 2 + Math.floor(vnoise(x * 0.09, 3, 8) * 5); px(g, x, GROUND - h, 1, h + 1, '#0e1728'); if (hash2(x, 2) < 0.4) px(g, x, GROUND - h - 1, 1, 1, '#4a6890'); }
  // the way out: a rough arch, and the night beyond it
  const A = ARCH;
  for (let y = A.y - A.h - 7; y <= A.y; y++) for (let x = A.x - A.w - 8; x <= A.x + A.w + 8; x++) {
    const e = Math.hypot((x - A.x) / (A.w + 5 + vnoise(y * 0.2, 1, 6) * 4), Math.max(0, A.y - A.h * 0.62 - y) / (A.h * 0.42));
    if (e < 1.12 && Math.abs(x - A.x) < A.w + 7) px(g, x, y, 1, 1, e > 1.03 && hash2(x >> 1, y >> 1) < 0.5 ? '#3a5684' : hash2(x >> 2, y >> 2) < 0.4 ? '#1c2b49' : '#263a5e');
  }
  for (let y = A.y - 3; y < A.y + 15; y++) for (let x = A.x - 58; x < A.x + 50; x++) { const v = Math.hypot((x - A.x + (y - A.y) * 1.4) / 46, (y - A.y + 2) / 15) + vnoise(x * 0.12, y * 0.3, 17) * 0.35; if (v < 1) px(g, x, y, 1, 1, v < 0.55 ? '#a9bbd6' : v < 0.8 ? '#8398ba' : '#5f7699'); }
  // the crack in the roof the light falls through
  poly(g, [[136, 0], [166, 0], [158, 9], [161, 17], [150, 26], [146, 15], [139, 10]], '#9cc8ee'); poly(g, [[142, 0], [160, 0], [153, 10], [152, 18], [148, 12]], '#e6f4ff');
  // roof and hanging ice
  for (let x = 0; x < RW; x++) { if (x > 134 && x < 168) continue; const h = 7 + Math.floor(vnoise(x * 0.05, 9, 2) * 15); px(g, x, 0, 1, h, '#080d18'); px(g, x, h, 1, 1, '#22334e'); }
  for (let k = 0; k < 34; k++) { const x = 5 + k * 12 + hash2(k, 4) * 7; if (x > 132 && x < 170) continue; icicle(g, x, 8 + vnoise(x * 0.05, 9, 2) * 13, 8 + Math.floor(hash2(k, 6) * 26), 3 + Math.floor(hash2(k, 7) * 4)); }
  // standing ice along the back wall
  for (const [x, h, w] of [[18, 40, 15], [36, 24, 10], [60, 15, 7], [206, 20, 9], [222, 34, 12], [240, 17, 8], [292, 26, 10], [386, 46, 16]]) spike(g, x, GROUND + 7, h, w, '#3f6a9c', '#8ec5f0');
  return cv;
}
// torn paper: n pieces, a deep heap in the middle and a scatter around it
function paper(g, n, spread, seed) {
  for (let k = 0; k < n; k++) {
    const a = hash2(k, seed) * Math.PI * 2, r = Math.pow(hash2(k, seed + 1), 0.7) * spread, x = HEAP.x + 20 + Math.cos(a) * r * 1.5, y = 188 + Math.sin(a) * r * 0.3;
    if (y < GROUND + 5 || y > RH - 3) continue;
    const w = 3 + Math.floor(hash2(k, seed + 2) * 5), c = hash2(k, seed + 3);
    px(g, x, y + 1, w, 2, '#15203a'); px(g, x, y, w, 2, c < 0.5 ? '#efe6d2' : c < 0.85 ? '#d8cdb4' : '#b9ae96'); if (w > 5) px(g, x + 1, y, w - 3, 1, '#7a8aa8');
  }
}
function heap(g, x, y, n, w, h) {
  for (let k = 0; k < n; k++) {
    const u = k / n, a = hash2(k, 61) * 2 - 1, yy = y - u * h, ww = w * (1 - u * 0.85);
    letter(g, x + a * ww, yy + hash2(k, 62) * 3, k);
  }
}
const kit = () => caveSet || (caveSet = (() => {
  const few = canvas(), many = canvas(); let g = few.getContext('2d'); paper(g, 110, 70, 71); heap(g, HEAP.x + 34, 188, 46, 30, 13);
  g = many.getContext('2d'); paper(g, 620, 150, 81); heap(g, HEAP.x + 26, 190, 60, 34, 15);
  // frost at the edges of what the ice shows
  const frost = canvas(), f = frost.getContext('2d');
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const e = Math.hypot((x - RW / 2) / (RW * 0.52), (y - RH / 2) / (RH * 0.56)), n = vnoise(x * 0.05, y * 0.05, 7) * 0.5 + vnoise(x * 0.17 + y * 0.1, y * 0.17 - x * 0.08, 12) * 0.32, v = e + n * 0.42 - 1.05;
    if (v <= 0) continue;
    const q = Math.min(1, v * 2.6), step = Math.floor(q * 5) / 5;
    f.fillStyle = `rgba(${hash2(x, y) < 0.06 ? '255,255,255' : '176,212,242'},${0.12 + step * 0.72})`; f.fillRect(x, y, 1, 1);
  }
  f.fillStyle = 'rgba(220,240,255,0.10)'; for (let k = 0; k < 70; k++) { f.fillRect(70 + k, 190 - k * 2, 9, 2); f.fillRect(94 + k, 190 - k * 2, 3, 2); } // a slanting glint
  return { cave: buildCaveSet(), few, many, frost };
})());

// ---------------------------------------------------------------- the door of ice, from outside (drawn once)
const LOCKS = [[286, 78], [306, 64], [328, 64], [348, 78], [302, 98], [332, 98]];
let doorSet = null;
function buildDoorSet() {
  const cv = canvas(), g = cv.getContext('2d');
  for (let y = 0; y < 182; y++) px(g, 0, y, RW, 1, y < 40 ? '#0a1126' : y < 80 ? '#0e1833' : y < 120 ? '#132040' : '#1a2a4e');
  for (let k = 0; k < 60; k++) px(g, hash2(k, 1) * 220, hash2(k, 2) * 110, 1, 1, hash2(k, 3) < 0.3 ? '#ffffff' : '#7f93b8');
  // far pines
  for (let k = 0; k < 26; k++) { const x = -6 + k * 9 + hash2(k, 5) * 6, h = 48 + hash2(k, 6) * 44; for (let i = 0; i < h; i++) { const w = Math.max(1, Math.round((i / h) * h * 0.24 * (0.7 + (i % 9) / 18))); px(g, x - w, 181 - h + i, w * 2, 1, k % 3 ? '#0d1628' : '#111d33'); } }
  // the mountain, and the wall of ice set in it
  facets(g, 196, 0, 204, 182, 48, 25, ['#1c2233', '#242b3f', '#2d354b', '#384158'], '#161b29', (x, y) => 0.55 - (x - 196) / 700);
  for (let y = 0; y < 182; y++) { const cut = Math.max(0, 46 - y * 0.24 + vnoise(y * 0.08, 2, 4) * 16); px(g, 196, y, Math.round(cut), 1, y < 40 ? '#0a1126' : y < 80 ? '#0e1833' : y < 120 ? '#132040' : '#1a2a4e'); }
  for (let y = 12; y < 182; y++) for (let x = 232; x < 400; x++) {
    const top = Math.hypot((x - 317) / 80, Math.max(0, 92 - y) / 74); if (top > 1 || Math.abs(x - 317) > 80) continue;
    const slab = Math.floor((x + vnoise(y * 0.03, 1, 3) * 9) / 13), e = top > 0.95 || Math.abs(x - 317) > 77, v = vnoise(x * 0.16, y * 0.022, 21) * 0.6 + hash2(slab, 4) * 0.35 + clamp01(1 - Math.hypot(x - 300, y - 80) / 130) * 0.3;
    px(g, x, y, 1, 1, e ? '#12304f' : v > 0.86 ? '#b9def6' : v > 0.7 ? '#8ec5f0' : v > 0.52 ? '#6fa9da' : v > 0.36 ? '#528cc2' : '#3f74a8');
    if (!e && hash2(x, y) < 0.01) px(g, x, y, 1, 1, '#ffffff');
  }
  // claw marks across it
  for (const [x, y] of [[252, 118], [354, 128]]) for (let k = 0; k < 3; k++) { line(g, x + k * 5, y, x - 8 + k * 5, y + 24, 1, '#24507e'); line(g, x + 1 + k * 5, y, x - 7 + k * 5, y + 24, 1, '#d8eeff'); }
  for (const [x, y] of LOCKS) { disc(g, x, y, 5, '#2b5c8c'); disc(g, x, y, 4, '#0c1a30'); px(g, x - 1, y - 2, 3, 3, '#04070f'); px(g, x, y, 1, 4, '#04070f'); }
  // snow, with the tracks leading in
  for (let y = 164; y < RH; y++) for (let x = 0; x < RW; x++) { const top = 168 + Math.sin(x * 0.03) * 2.5 + vnoise(x * 0.06, 5, 9) * 4; if (y < top) continue; const n = vnoise(x * 0.02, y * 0.09, 14) + (y - top) * 0.004; px(g, x, y, 1, 1, y < top + 2 ? '#dfe9f6' : n > 0.66 ? '#b9c8df' : n > 0.4 ? '#a6b6d0' : '#93a5c2'); }
  for (let k = 0; k < 9; k++) for (const d of [-0.4, 0, 0.4]) { const x = 20 + k * 31, y = 197 + (k % 2) * 9 - k * 1.6; line(g, x, y, x + Math.cos(d) * 7, y + Math.sin(d) * 5, 1, '#6f82a4'); }
  return cv;
}

// ---------------------------------------------------------------- the player
class Scene {
  constructor(lines, art) {
    let t = 0;
    this.lines = lines.map((l) => { const q = { ...l, t0: t, t1: t + l.dur }; t += l.dur; return q; });
    this.end = t; this.art = art; this.t = 0; this.at = 0; this.done = false; this.waiting = null; this.shake = 0;
    this.i = -1; this.shotAt = 0; this.shot = null; this.frame = canvas(); this.g = this.frame.getContext('2d'); this.held = -1;
  }
  skip() { if (!this.done) { this.done = true; this.skipped = true; this.waiting = null; } }
  // Next: go on if the scene is waiting; otherwise hurry to the end of this caption
  next() { if (this.waiting) this.waiting = null; else this.hurry = true; }
  update(dt) {
    if (this.done) return;
    this.at += dt; this.shake = Math.max(0, this.shake - dt);
    if (this.i < 0) this.enter(0);
    if (this.waiting) return;
    const l = this.lines[this.i];
    let nt = this.t + dt * (this.hurry ? 5 : 1);
    if (this.held !== this.i && nt >= l.t1 - HOLD) { this.t = l.t1 - HOLD; this.held = this.i; this.waiting = l; this.hurry = false; return; }
    this.t = nt;
    if (this.t >= l.t1) { if (this.i + 1 >= this.lines.length) { this.done = true; return; } this.enter(this.i + 1); }
  }
  enter(i) {
    this.i = i; const l = this.lines[i];
    if (l.shot !== this.shot) { this.shot = l.shot; this.shotAt = this.at; this.prevShot = this.at; }
    this.lineAt = this.at; if (this.cue) this.cue(l, i);
  }
  draw(ctx, VW, VH) {
    const g = this.g; g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const s = this.at - this.shotAt, l = this.lines[Math.max(0, this.i)];
    this.paint(g, s, this.at, l);
    // cut between shots through a breath of dark
    const cut = this.shotAt > 0.05 && !(this.soft && this.soft(this.shot)) ? 1 - clamp01(s / 0.35) : 0;
    if (cut > 0) { g.fillStyle = `rgba(5,4,10,${cut})`; g.fillRect(0, 0, RW, RH); }
    stage(ctx, VW, VH, this.frame, this.shake, 1 - clamp01(this.at / 0.7), this.white ? this.white(l) : 0, l, this.waiting === l ? 1 : Math.min(1, (this.at - (this.lineAt || 0)) * 3, (l.t1 - this.t) * 3));
  }
}
// put a frame on screen the way the opening does: as big as it fits, caption below
function stage(ctx, VW, VH, frame, shake, black, white, cap, alpha) {
  ctx.fillStyle = '#05040a'; ctx.fillRect(0, 0, VW, VH);
  const capH = 44, fit = Math.min(VW / RW, (VH - capH) / RH), sc = fit >= 1 ? Math.floor(fit) : fit, w = Math.round(RW * sc), h = Math.round(RH * sc);
  const j = (n) => (shake > 0 ? Math.round((Math.random() - 0.5) * n) : 0), oy = Math.max(0, Math.round((VH - capH - h) / 2));
  ctx.imageSmoothingEnabled = false; ctx.drawImage(frame, Math.round((VW - w) / 2) + j(6), oy + j(4), w, h);
  if (black > 0) { ctx.fillStyle = `rgba(5,4,10,${black})`; ctx.fillRect(0, 0, VW, VH); }
  if (white > 0) { ctx.fillStyle = `rgba(240,246,255,${white})`; ctx.fillRect(0, 0, VW, VH); }
  if (cap && white < 0.5) caption(ctx, VW, Math.min(VH - 8, oy + h + 6), cap, alpha);
}

// ---------------------------------------------------------------- pieces of the cave that move
function caveBack(g, at) {
  const A = ARCH;
  // night, moonlit snow and falling flakes, seen through the arch
  px(g, A.x - 36, A.y - 80, 72, 84, '#1a2a52'); px(g, A.x - 36, A.y - 44, 72, 34, '#2a4070'); px(g, A.x - 36, A.y - 16, 72, 24, '#9fb3d0'); px(g, A.x - 36, A.y - 17, 72, 1, '#dfe9f6');
  for (const [x, h] of [[-26, 34], [-14, 26], [8, 38], [22, 28]]) spike(g, A.x + x, A.y - 15, h, 11, '#0f1a32');
  for (let i = 0; i < 22; i++) px(g, A.x - 34 + ((i * 37 + at * (9 + (i % 3) * 5)) % 68), A.y - 76 + ((i * 53 + at * (15 + (i % 4) * 6)) % 74), 1, 1, '#ffffff');
  cutArch(g, kit().cave);
}
// the cave with the arch cut out of it, so the night shows through
let caveHoled = null;
function cutArch(g, cave) {
  if (!caveHoled) {
    caveHoled = canvas(); const q = caveHoled.getContext('2d'), A = ARCH; q.drawImage(cave, 0, 0); q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000';
    for (let y = A.y - A.h; y <= A.y - 2; y++) { const u = Math.max(0, (A.y - A.h * 0.6 - y) / (A.h * 0.4)), w = Math.round((A.w - 3 + vnoise(y * 0.25, 4, 2) * 5) * Math.sqrt(Math.max(0, 1 - u * u))); q.fillRect(A.x - w, y, w * 2, 1); }
  }
  g.drawImage(caveHoled, 0, 0);
}
function shaft(g, at, a = 1) {
  lit(g, () => {
    for (const [w, al] of [[0, 0.10], [8, 0.07], [18, 0.05]]) poly(g, [[146 - w * 0.2, 8], [156 + w * 0.2, 8], [214 + w, 200], [104 - w, 200]], `rgba(120,175,235,${al * a})`);
    for (let k = 0; k < 26; k++) { const u = (at * 0.05 + hash2(k, 31)) % 1, y = 14 + u * 170, x = 151 + (hash2(k, 32) - 0.5) * (16 + u * 84) + Math.sin(at + k) * 3; px(g, x, y, 1, 1, `rgba(220,238,255,${0.55 * a * Math.sin(u * Math.PI)})`); }
    glow(g, 158, 188, 84, '110,165,225', 0.20 * a);
  });
}
function grade(g, dark = 0.24) {
  g.fillStyle = `rgba(4,6,20,${dark})`; g.fillRect(0, 0, RW, RH);
  const v = g.createRadialGradient(170, 120, 70, 190, 115, 250); v.addColorStop(0, 'rgba(3,5,14,0)'); v.addColorStop(1, 'rgba(3,5,14,0.72)'); g.fillStyle = v; g.fillRect(0, 0, RW, RH);
}
const front = (g) => { for (const [x, h, w] of [[4, 66, 34], [30, 36, 20], [392, 78, 40], [368, 40, 18]]) spike(g, x, RH, h, w, '#070c17', '#14213a'); };
const floorShadow = (g, x, y, w) => { for (let k = -2; k <= 2; k++) px(g, x - w + Math.abs(k) * 5, y + k, (w - Math.abs(k) * 5) * 2, 1, 'rgba(0,0,0,0.38)'); };
// pages it has ripped in two, tumbling away to land somewhere on the floor
function flung(g, at, rate, x0, y0) {
  for (let k = 0; k < 16; k++) {
    const n = Math.floor(at / rate) - k, t = at - n * rate; if (n < 0 || t > 2.6) continue;
    for (const s of [0, 1]) {
      const vx = (hash2(n, 41 + s) - 0.42) * 190, up = 60 + hash2(n, 43 + s) * 60, fy = 178 + hash2(n, 45 + s) * 32, T = 1.0 + hash2(n, 46) * 0.4, u = Math.min(1, t / T);
      const x = x0 + vx * u, y = lerp(y0, fy, u) - Math.sin(u * Math.PI) * up * 0.8, w = u < 1 ? 2 + Math.round(Math.abs(Math.cos(t * 11 + s)) * 5) : 6;
      g.globalAlpha = t > 2 ? 1 - (t - 2) / 0.6 : 1; px(g, x - w / 2, y, w, u < 1 ? 4 : 2, s ? '#efe6d2' : '#d8cdb4'); if (w > 4) px(g, x - w / 2 + 1, y + 1, w - 3, 1, '#7a8aa8');
    }
  }
  g.globalAlpha = 1;
}
function rubble(g, at, rate, n) { // chips of ice shaken loose
  for (let k = 0; k < n; k++) { const t = (at * rate + hash2(k, 51)) % 1, x = hash2(k + Math.floor(at * rate + hash2(k, 51)) * 7, 52) * RW; px(g, x, 10 + t * t * 190, 1 + (k % 3), 2 + (k % 3), k % 2 ? '#8ec5f0' : '#d8eeff'); }
}

/* ======================================================================== the vision in the ice */
const TINT = ['127,233,255', '220,236,255', '255,90,90', '255,138,42', '201,122,58', '240,201,78'];
export class VisionScene extends Scene {
  constructor(art) { super(VISION_LINES, art); this.born = []; }
  soft(shot) { return shot === 'cave' || shot === 'seal' || shot === 'after'; }
  cue(l) {
    if (l.shot === 'door') { music('lair', 1); this.touchAt = this.at + 2.2; }
    if (l.roar) { sfx('roar', l.roar); this.shake = 0.35; this.rageAt = this.at; }
    if (l.born !== undefined) { this.born.push({ i: l.born, at: this.at }); this.rageAt = this.at; sfx('roar', 0.6 + l.born * 0.1); sfx('charge', 0.5); this.shake = 0.45; }
    if (l.shot === 'seal') { sfx('crash', 1.1); this.shake = 0.9; }
    if (l.shot === 'bike') { music('peter', 1.2); sfx('freeze', 0.4); }
    if (l.shot === 'howl') { music('lair', 0.4); sfx('roar', 1.4); this.shake = 1.4; }
    if (l.shot === 'after' && !this.back) { this.back = this.at; sfx('freeze', 0.6); }
  }
  paint(g, s, at, l) {
    if (l.shot === 'door' || l.shot === 'after') return this.door(g, s, at, l);
    if (l.shot === 'bike' || l.shot === 'bow' || l.shot === 'catch') { paintMemory(g, l.shot, s, at, false); this.throughIce(g, at, s, 0.34); return; }
    this.cave(g, s, at, l); this.throughIce(g, at, s, 0.1);
    // the first look: the frost melts away from under his hand
    if (this.i === 1 && s < 1.6) { const r = ease(s / 1.6) * 300; g.save(); g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.arc(214, 128, Math.max(1, r), 0, 7); g.fill(); g.restore(); g.save(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#8fbfe6'; g.fillRect(0, 0, RW, RH); g.restore(); }
  }
  throughIce(g, at, s, tint) {
    g.fillStyle = `rgba(150,195,235,${tint})`; g.fillRect(0, 0, RW, RH); g.drawImage(kit().frost, 0, 0);
    const cloud = this.shot !== 'cave' && this.shot !== 'seal' ? 1 - clamp01(s / 0.9) : 0; // it clouds over between one sight and the next
    if (cloud > 0) { g.fillStyle = `rgba(196,222,245,${cloud})`; g.fillRect(0, 0, RW, RH); }
  }
  door(g, s, at, l) {
    if (!doorSet) doorSet = buildDoorSet();
    g.drawImage(doorSet, 0, 0);
    const after = l.shot === 'after', u = after ? 1 : ease(seg(s, 0.2, 2.0)), sx = lerp(112, 214, u), sy = lerp(196, 190, u), walking = !after && s > 0.2 && s < 2.0;
    const hand = after ? 1 - ease(seg(s, 0.3, 1.1)) : ease(seg(s, 2.0, 2.6)), warm = after ? 1 - clamp01(s / 1.2) : ease(seg(s, 2.5, 4.4));
    // the keyholes catch the light, one after another
    LOCKS.forEach(([x, y], k) => { const tw = Math.max(0, Math.sin(at * 1.6 - k * 1.05)); lit(g, () => glow(g, x, y, 11, '150,215,255', (after ? 0.75 : 0.35) * tw)); if (tw > 0.93) { px(g, x - 2, y - 4, 5, 1, '#ffffff'); px(g, x, y - 6, 1, 5, '#ffffff'); } });
    // Santa, small against it
    floorShadow(g, sx, sy, 10);
    const suit = this.art.suits.classic.set.right, fr = walking ? suit[Math.floor(at * 8) % 4] : suit[1], breathe = !walking && Math.sin(at * 2.2) > 0.6 ? -1 : 0;
    g.drawImage(fr, Math.round(sx) - 12, Math.round(sy) - 35 + breathe);
    if (hand > 0) { const x0 = sx + 3, y0 = sy - 17 + breathe, x1 = lerp(x0 + 2, 238, hand), y1 = lerp(y0 + 6, y0 - 5, hand); line(g, x0, y0, x1, y1, 4, '#963a35'); line(g, x0, y0 - 1, x1, y1 - 1, 3, '#c4524a'); px(g, x1 - 2, y1 - 3, 3, 5, '#f5f1ea'); px(g, x1 + 1, y1 - 3, 5, 5, '#25232a'); }
    if (at > 2.4 && hand > 0.5) { // breath, and frost melting outward from the glove
      lit(g, () => { glow(g, 246, 164, 14 + warm * 80, '150,205,250', 0.2 + warm * 0.38); });
      for (let k = 0; k < 18; k++) { const a = hash2(k, 81) * 6.28, r = (8 + hash2(k, 82) * 46) * warm; px(g, 246 + Math.cos(a) * r, 168 - Math.abs(Math.sin(a)) * r, 1, 1, '#ffffff'); }
    }
    { const b = (at * 0.4) % 1; g.globalAlpha = (1 - b) * 0.5; disc(g, sx + 12 + b * 10, sy - 27 - b * 6, 1 + Math.round(b * 2), '#cfe0f4'); g.globalAlpha = 1; }
    for (let i = 0; i < 80; i++) { const x = (i * 53 + at * -(8 + (i % 5) * 5) + 4000) % RW, y = (i * 91 + at * (16 + (i % 4) * 9)) % RH; px(g, x, y, i % 9 ? 1 : 2, i % 9 ? 1 : 2, i % 3 ? '#c9d6ec' : '#ffffff'); }
    const v = g.createRadialGradient(240, 130, 80, 220, 120, 260); v.addColorStop(0, 'rgba(4,6,20,0)'); v.addColorStop(1, 'rgba(4,6,20,0.6)'); g.fillStyle = v; g.fillRect(0, 0, RW, RH);
    if (!after && warm > 0.75) { g.fillStyle = `rgba(190,222,248,${(warm - 0.75) * 2.4})`; g.fillRect(0, 0, RW, RH); }
    if (after && s < 0.8) { g.fillStyle = `rgba(190,222,248,${1 - s / 0.8})`; g.fillRect(0, 0, RW, RH); }
  }
  cave(g, s, at, l) {
    const K = kit(), howl = l.shot === 'howl', shut = l.shot === 'seal' ? ease(seg(s, 2.6, 4.6)) : howl ? 1 : 0;
    caveBack(g, at);
    // the wall of ice that seals the way out
    if (shut > 0) this.iceWall(g, shut);
    g.drawImage(K.few, 0, 0);
    const rage = this.rageAt !== undefined ? clamp01(1 - (at - this.rageAt - 1.3) / 0.6) : 0, r = ease(clamp01((at - (this.rageAt || 0)) / 0.18)) * rage, still = l.shot === 'seal' || howl;
    const x = HEAP.x - 22 + (r > 0.5 ? Math.sin(at * 55) * 1.5 : 0), y = HEAP.y;
    shaft(g, at, howl ? 0.7 : 1);
    lit(g, () => { glow(g, x + 14, y - 46, 62, '96,140,205', 0.34); if (r > 0) glow(g, x + 20, y - 50, 90, '255,50,30', 0.30 * r); if (howl) glow(g, x + 6, y - 52, 120, '255,40,30', 0.26 + 0.08 * Math.sin(at * 9)); });
    // the things it screamed for
    const S = this.art.boss, set = [S.phone, S.mirror, S.laptop, S.car, S.choco, S.money];
    for (const b of this.born) this.thing(g, set[b.i], b.i, at - b.at);
    // the creature
    floorShadow(g, x, y, 24);
    const rip = (at / 0.62) % 1, pull = Math.sin(rip * Math.PI);
    let o;
    if (howl) { const q = Math.sin(at * 38) * 0.03; o = { ph: 0, stride: 0, stoop: 0, back: 1, tilt: 1, eyes: 1, arms: [[-0.1 + q, -0.75 + q], [Math.PI + 0.15 - q, Math.PI + 0.8 - q]] }; }
    else if (l.shot === 'seal') { const d = ease(seg(s, 1.4, 3.4)); o = { ph: 0, stride: 0, stoop: 0.35 + d * 0.5, eyes: 0.9 - d * 0.6, arms: [[lerp(1.1, 1.45, d), lerp(0.7, 1.75, d)], [lerp(1.3, 1.7, d), lerp(0.9, 1.9, d)]] }; }
    else o = { ph: 0, stride: 0, stoop: lerp(0.86, 0.02, r), back: r * 0.7, tilt: r * 0.55, eyes: Math.max(0.45, r), arms: [[lerp(0.95 - pull * 0.35, -0.9 + Math.sin(at * 30) * 0.05, r), lerp(0.2 + pull * 0.5, -1.3, r)], [lerp(1.15 + pull * 0.3, -2.0, r), lerp(0.35 - pull * 0.5, -2.4, r)]] };
    const h = drawShadow(g, x, y, o);
    if (!still && r < 0.4 && h) { letter(g, h[0] + 3 - pull * 3, h[1] - 3, Math.floor(at / 0.62)); if (pull > 0.5) line(g, h[0] + 3, h[1] - 7, h[0] + 3, h[1], 1, '#3a2a1a'); }
    if (!still) flung(g, at, 0.62, x + 38, y - 40);
    if (howl) { // the howl itself, rolling out in rings, and ice coming down
      const mx = x + 14, my = y - 88; for (let k = 0; k < 4; k++) { const u = (at * 0.8 + k / 4) % 1; g.strokeStyle = `rgba(255,190,190,${(1 - u) * 0.5})`; g.lineWidth = 1; g.beginPath(); g.ellipse(mx, my, 10 + u * 210, 7 + u * 130, 0, 0, 7); g.stroke(); }
      rubble(g, at, 0.8, 26); g.fillStyle = `rgba(150,16,24,${0.14 + 0.06 * Math.sin(at * 8)})`; g.fillRect(0, 0, RW, RH);
    } else if (r > 0.2 || (l.shot === 'seal' && s > 2.4 && s < 4.8)) rubble(g, at, 1.1, 8);
    front(g); grade(g, howl ? 0.3 : 0.2);
  }
  iceWall(g, u) {
    const A = ARCH, W = A.w * 2 + 14, H = A.h + 12;
    if (!this.wall) {
      this.wall = canvas(W, H); const q = this.wall.getContext('2d');
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const dx = (x - W / 2 + 0.5) / (W / 2), dy = Math.max(0, H * 0.42 - y) / (H * 0.42); if (dx * dx + dy * dy > 1 + (vnoise(y * 0.3, x > W / 2 ? 1 : 5, 3) - 0.6) * 0.12) continue;
        const v = vnoise(x * 0.2, y * 0.035, 21) * 0.62 + hash2(Math.floor((x + vnoise(y * 0.05, 1, 3) * 7) / 9), 4) * 0.42;
        px(q, x, y, 1, 1, v > 0.84 ? '#d8eeff' : v > 0.66 ? '#8ec5f0' : v > 0.48 ? '#6fa9da' : v > 0.32 ? '#528cc2' : '#3f74a8');
      }
    }
    const h = Math.round(H * u), y0 = A.y + 4 - h; // it grinds up out of the floor, jagged edge first
    if (u < 1) for (let x = 0; x < W; x++) { const cut = Math.round(Math.abs(((x * 0.13) % 2) - 1) * 9 * (1 - u) + 1); g.drawImage(this.wall, x, H - h, 1, Math.max(1, h - cut), Math.round(A.x - W / 2) + x, y0 + cut, 1, Math.max(1, h - cut)); }
    else g.drawImage(this.wall, Math.round(A.x - W / 2), y0);
    lit(g, () => glow(g, A.x, A.y - h * 0.5, 50, '110,180,255', 0.22 * u));
  }
  // one of them: torn paper whirls up, it climbs out of the whirl, then walks away into the night
  thing(g, spr, i, dt) {
    const x0 = 214, y0 = 192, rise = ease(clamp01((dt - 0.35) / 1.1)), w = Math.max(0, dt - 1.7), u = clamp01(w / 2.9), x = lerp(x0, ARCH.x, u), y = lerp(y0, ARCH.y + 1, u), gone = clamp01((w - 2.6) / 0.6);
    if (gone >= 1) return;
    const F = spr.right, img = F[Math.floor(dt * 6) % F.length], k = lerp(1, 0.78, u), iw = Math.round(img.width * k), ih = Math.round(img.height * k), hop = u > 0 && u < 1 ? Math.abs(Math.sin(dt * 9)) * 2 : 0;
    lit(g, () => glow(g, x, y - ih * 0.45, 58, TINT[i], 0.42 * rise * (1 - gone)));
    if (rise > 0) {
      g.globalAlpha = 1 - gone; floorShadow(g, x, y, Math.round(iw * 0.45));
      const show = Math.max(1, Math.round(img.height * rise)); g.drawImage(img, 0, 0, img.width, show, Math.round(x - iw / 2), Math.round(y - ih * rise - hop), iw, Math.max(1, Math.round(ih * rise)));
      g.globalAlpha = 1;
    }
    if (dt < 2) for (let q = 0; q < 34; q++) { const a = dt * (5 + (q % 4)) + q * 0.7, hgt = ((q * 0.31 + dt * 0.9) % 1), rad = (12 + hgt * 26) * Math.sin(Math.min(1, dt / 0.4) * 1.57), fade = clamp01((2 - dt) / 0.5); g.globalAlpha = fade; px(g, x0 + Math.cos(a) * rad, y0 - hgt * 72 + Math.sin(a) * rad * 0.25, 4 + (q % 2) * 2, 2, q % 3 ? '#efe6d2' : '#cfc3a8'); g.globalAlpha = 1; }
  }
}

/* ======================================================================== inside, before the fight */
export class LairScene extends Scene {
  constructor(art) { super(LAIR_LINES, art); this.big = canvas(); }
  cue(l) {
    if (l.shot === 'enter') music('lair', 1);
    if (l.shot === 'turn') { sfx('roar', 1.6); sfx('shatter', 0.8); this.shake = 1.6; }
    if (l.shot === 'face') { sfx('roar', 1.2); this.shake = 0.6; }
  }
  white(l) { return l.shot === 'face' && this.waiting !== l && this.held === this.i ? clamp01((this.t - (l.t1 - HOLD)) / (HOLD * 0.8)) : 0; }
  paint(g, s, at, l) {
    if (l.shot === 'hands') return this.hands(g, s, at);
    if (l.shot === 'face') return this.face(g, s, at);
    // the camera: wide as Santa comes in, slowly closing on the heap, then wide again for the turn
    const cam = l.shot === 'enter' ? [lerp(236, 200, ease(s / 6)), 112, 1.0] : l.shot === 'heap' ? [lerp(168, 146, ease(s / 5)), lerp(128, 140, ease(s / 5)), lerp(1.25, 1.75, ease(s / 5))] : l.shot === 'stand' ? [262, 142, 1.75] : [lerp(196, 188, clamp01(s / 3)), 118, 1.12];
    const b = this.big.getContext('2d'); b.imageSmoothingEnabled = false; b.globalAlpha = 1; this.wide(b, s, at, l);
    const z = cam[2], w = RW / z, h = RH / z, x = Math.max(0, Math.min(RW - w, cam[0] - w / 2)), y = Math.max(0, Math.min(RH - h, cam[1] - h / 2));
    g.fillStyle = '#05040a'; g.fillRect(0, 0, RW, RH); g.drawImage(this.big, x, y, w, h, 0, 0, RW, RH);
  }
  wide(g, s, at, l) {
    const K = kit(), turned = l.shot === 'turn' ? ease(seg(s, 0, 0.25)) : 0;
    caveBack(g, at); g.drawImage(K.many, 0, 0); shaft(g, at, 1.1);
    // now and then a draught lifts a scrap or two
    for (let k = 0; k < 7; k++) { const u = (at * 0.11 + hash2(k, 91)) % 1; px(g, 380 - u * 360, 205 - Math.sin(u * 9 + k) * 5 - hash2(k, 92) * 26 - Math.sin(u * 3.1) * 16, 4, 2, k % 2 ? '#efe6d2' : '#cfc3a8'); }
    const x = HEAP.x + 4, y = HEAP.y, tr = Math.sin(at * 31) * 0.035;
    lit(g, () => { glow(g, x + 14, y - 44, 66, '96,140,205', 0.36); if (turned) glow(g, x + 26, y - 56, 110, '255,45,30', 0.36 * turned); });
    floorShadow(g, x, y, 24);
    // it has its back to the way in, bent over the one letter it has not torn
    const o = turned ? { ph: 0, stride: 0, stoop: lerp(0.8, 0.05, turned), back: 0.3 * turned, tilt: 0.25 * turned, eyes: 1, lunge: Math.sin(at * 50) * (s < 1.8 ? 2 : 0.4), arms: [[lerp(1, -0.35, turned) + tr, lerp(0.4, -0.95, turned) + tr], [lerp(1.2, 1.9, turned), lerp(0.4, -0.2, turned)]] } : { ph: 0, stride: 0, stoop: 0.86, eyes: 0.28, arms: [[1.05 + tr, 0.15 + tr * 2], [1.35 - tr, 0.3 - tr * 2]] };
    if (!turned) { g.save(); g.translate(x * 2, 0); g.scale(-1, 1); }
    const h = drawShadow(g, x, y, o); if (h) letter(g, turned ? x + 6 : h[0] + 2, turned ? y - 44 : h[1] - 3, 1); // (once it turns, clutched to its chest)
    if (turned) for (const d of [-2, 1, 4]) line(g, x + 2 + d, y - 40, x + 6 + d, y - 46, 1, '#06050b');
    if (!turned) g.restore();
    // Santa in the way in, the night behind him
    const st = this.art.suits.classic.set, u = l.shot === 'enter' ? ease(seg(s, 0.6, 3.8)) : 1, near = l.shot === 'stand' ? ease(seg(s, 0, 1.1)) : l.shot === 'turn' ? 1 : 0;
    const sx = lerp(ARCH.x, 308, u) - near * 34, sy = lerp(ARCH.y, 184, u) + near * 2, walk = (l.shot === 'enter' && s > 0.6 && s < 3.8) || (l.shot === 'stand' && s < 1.1), back = l.shot === 'turn' ? ease(seg(s, 0.05, 0.4)) * 7 : 0;
    floorShadow(g, sx + back, sy, 9); g.drawImage(walk ? st.left[Math.floor(at * 7) % 4] : st.left[1], Math.round(sx + back) - 12, Math.round(sy) - 35 + (!walk && Math.sin(at * 2.2) > 0.6 ? -1 : 0));
    if (turned) { for (let k = 0; k < 16; k++) { const t = s - 0.25 - hash2(k, 95) * 2.6; if (t < 0) continue; const ix = 24 + hash2(k, 96) * 350, fy = 172 + hash2(k, 97) * 42, yy = 16 + 260 * t * t; if (yy < fy) icicle(g, ix, yy - 18, 18, 5); else { const q = t - Math.sqrt((fy - 16) / 260); if (q < 0.5) for (let c = 0; c < 6; c++) px(g, ix + Math.cos(c * 1.05) * q * 46, fy - Math.abs(Math.sin(c * 1.05)) * q * 40 + q * q * 70, 2, 2, c % 2 ? '#ffffff' : '#8ec5f0'); } } g.fillStyle = `rgba(150,16,24,${0.12 * turned})`; g.fillRect(0, 0, RW, RH); }
    front(g); grade(g, 0.18);
  }
  // close: two great claws, and one small letter being opened as if it might break
  hands(g, s, at) {
    const q = g.createRadialGradient(200, 104, 20, 200, 110, 230); q.addColorStop(0, '#2c4263'); q.addColorStop(0.5, '#16233c'); q.addColorStop(1, '#070b16'); g.fillStyle = q; g.fillRect(0, 0, RW, RH);
    for (let k = 0; k < 90; k++) px(g, hash2(k, 101) * RW, 150 + hash2(k, 102) * 75, 7 + hash2(k, 103) * 12, 4, ['#5d6680', '#6d7590', '#4b5570'][k % 3]);
    lit(g, () => glow(g, 200, 100, 150, '120,170,230', 0.28));
    const tx = Math.round(Math.sin(at * 27) * 1.2), ty = Math.round(Math.cos(at * 33) * 0.9), open = ease(seg(s, 1.0, 3.6)), X = 144 + tx, Y = 78 + ty, W = 112, H = 40;
    const lines = (y0, n, k0) => { for (let r = 0; r < n; r++) { let x = X + 12; for (let w = 0; w < 5; w++) { const len = 8 + Math.floor(hash2(r * 7 + w + k0, 111) * 13); if (x + len > X + W - 10) break; for (let i = 0; i < len; i += 2) px(g, x + i, y0 + r * 9 + Math.sin(at * 5 + i * 0.7 + r) * 1.3 + (hash2(i + w * 9, r + k0) - 0.5) * 3, 2, 2, ['#3f5f9c', '#3f5f9c', '#a8433b'][(r + k0) % 3]); x += len + 6; } } }; // the words will not hold still
    // lower half, then the upper half folding up out of the way
    px(g, X - 1, Y + H - 1, W + 2, H + 3, '#3a2a1a'); px(g, X, Y + H, W, H, '#efe6d2'); if (open > 0.35) lines(Y + H + 8, 3, 3);
    const fold = Math.cos(open * Math.PI), top = Math.abs(fold) * H;
    if (fold > 0) { px(g, X - 1, Y + H - 1, W + 2, top + 2, '#3a2a1a'); px(g, X, Y + H, W, top, '#d8cdb4'); if (top > 26) { disc(g, X + W / 2, Y + H + top / 2, 5, '#a8433b'); disc(g, X + W / 2 - 1, Y + H + top / 2 - 1, 2, '#c94a3a'); } }
    else { px(g, X - 1, Y + H - top - 1, W + 2, top + 1, '#3a2a1a'); px(g, X, Y + H - top, W, top, '#f5eedd'); if (top > 30) lines(Y + H - top + 9, 3, 0); }
    px(g, X, Y + H, W, 1, '#b9ae96');
    // the claws, black against the paper
    for (const sd of [-1, 1]) {
      const cx = 200 + tx + sd * 64, cy = 122 + ty + (sd > 0 ? -open * 5 : 3), arm = [[cx + sd * 96, 225], [cx + sd * 150, 225], [cx + sd * 30, cy - 4], [cx + sd * 8, cy + 14]];
      poly(g, arm.map(([a, b]) => [a - sd * 2, b - 3]), '#3e3060'); poly(g, arm, '#06050b'); disc(g, cx + sd * 14, cy + 8, 14, '#3e3060'); disc(g, cx + sd * 15, cy + 9, 14, '#06050b');
      for (let k = 0; k < 4; k++) { const a = -0.75 + k * 0.42, x1 = cx + sd * 10, y1 = cy + 6 + (a > 0 ? 3 : -3), x2 = x1 - sd * Math.cos(a) * 17, y2 = y1 + Math.sin(a) * 19, x3 = x2 - sd * 13, y3 = y2 + 5 + k * 1.2; line(g, x1, y1 - 1, x2, y2 - 1, 7, '#3e3060'); line(g, x1, y1, x2, y2, 6, '#06050b'); poly(g, [[x2, y2 - 3], [x2, y2 + 4], [x3, y3]], '#06050b'); line(g, x2, y2 - 3, x3, y3, 1, '#6a5a90'); }
    }
    const v = g.createRadialGradient(200, 108, 80, 200, 112, 240); v.addColorStop(0, 'rgba(3,5,14,0)'); v.addColorStop(1, 'rgba(3,5,14,0.85)'); g.fillStyle = v; g.fillRect(0, 0, RW, RH);
  }
  // closer than anyone should be
  face(g, s, at) {
    const j = Math.sin(at * 47) * 1.6, z = 1 + clamp01(s / 0.18) * 0.12, X = (x) => 200 + (x - 200) * z + j, Y = (y) => 118 + (y - 118) * z, P = (a) => a.map(([x, y]) => [X(x), Y(y)]);
    const q = g.createRadialGradient(200, 96, 10, 200, 110, 240); q.addColorStop(0, '#7a1c1c'); q.addColorStop(0.45, '#33101c'); q.addColorStop(1, '#08060e'); g.fillStyle = q; g.fillRect(0, 0, RW, RH);
    for (let k = 0; k < 40; k++) { const u = (at * 0.7 + hash2(k, 121)) % 1, a = hash2(k, 122) * 6.28; px(g, 200 + Math.cos(a) * u * 260, 110 + Math.sin(a) * u * 160, 5, 3, k % 3 ? '#cfc3a8' : '#8ec5f0'); }
    const body = (dx, dy, c) => {
      const o = (a) => P(a).map(([x, y]) => [x + dx, y + dy]);
      poly(g, o([[60, 225], [92, 170], [140, 146], [260, 146], [308, 170], [340, 225]]), c); // shoulders
      for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) poly(g, o([[200 + sd * (66 + k * 14), 150 + k * 11], [200 + sd * (84 + k * 14), 162 + k * 12], [200 + sd * (94 + k * 15), 126 + k * 14]]), c); // spines
      for (const sd of [-1, 1]) { const h = (a) => a.map(([x, y]) => [200 + sd * x, y]); poly(g, o(h([[20, 62], [44, 74], [72, 50], [82, 22], [72, -2], [52, -8], [62, 10], [62, 28], [48, 46]])), c); poly(g, o(h([[44, 82], [74, 76], [54, 94]])), c); } // horns and ears
      poly(g, o([[156, 66], [178, 52], [222, 52], [244, 66], [250, 96], [240, 126], [222, 160], [200, 172], [178, 160], [160, 126], [150, 96]]), c); // skull and long muzzle
    };
    body(-2, -2, '#4a2a50'); body(0, 0, '#06050b');
    const f = 0.8 + 0.2 * Math.sin(at * 21);
    lit(g, () => { for (const sd of [-1, 1]) glow(g, X(200 + sd * 24), Y(94), 34, '255,50,30', 0.75 * f); });
    for (const sd of [-1, 1]) { const e = (a) => P(a.map(([x, y]) => [200 + sd * x, y])); poly(g, e([[10, 100], [24, 90], [40, 84], [36, 96], [24, 103]]), '#ff3c28'); poly(g, e([[15, 99], [25, 93], [35, 89], [31, 96], [24, 100]]), '#ffb04a'); px(g, X(200 + sd * 25) - 1, Y(96) - 3, 2, 6, '#2a0608'); }
    // the jaw, wide open
    poly(g, P([[174, 134], [226, 134], [220, 156], [200, 166], [180, 156]]), '#3a0c10');
    for (let k = 0; k < 6; k++) { poly(g, P([[176 + k * 8.4, 133], [183 + k * 8.4, 133], [179.5 + k * 8.4, 143 + (k % 2) * 3]]), '#e6dcc4'); if (k < 5) poly(g, P([[181 + k * 8, 160], [187 + k * 8, 160], [184 + k * 8, 151 - (k % 2) * 2]]), '#cfc3a8'); }
    // the letter, held where no one could take it
    const lx = X(200), ly = Y(196); g.save(); g.translate(Math.round(lx), Math.round(ly)); px(g, -39, -19, 78, 48, '#3a2a1a'); px(g, -38, -18, 76, 46, '#efe6d2'); for (let r = 0; r < 4; r++) for (let q = 0; q < 34 - r * 4; q += 2) px(g, -20 + q, -11 + r * 8 + (hash2(q, r + 5) - 0.5) * 3, 2, 2, r === 1 ? '#a8433b' : '#3f5f9c'); g.restore();
    for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const x0 = lx + sd * 58, y0 = ly - 10 + k * 15, x1 = lx + sd * 33; line(g, x0, y0 - 1, x1, y0 + 1, 7, '#4a2a50'); line(g, x0, y0 + 1, x1, y0 + 3, 7, '#06050b'); poly(g, [[x1, y0 - 2], [x1, y0 + 6], [x1 - sd * 12, y0 + 5]], '#06050b'); line(g, x1, y0 - 2, x1 - sd * 11, y0 + 4, 1, '#6a5a90'); }
    const v = g.createRadialGradient(200, 112, 90, 200, 112, 250); v.addColorStop(0, 'rgba(3,3,10,0)'); v.addColorStop(1, 'rgba(3,3,10,0.85)'); g.fillStyle = v; g.fillRect(0, 0, RW, RH);
  }
}

/* ======================================================================== three summers
   Seen twice. In the ice there is only the boy, and somebody's long shadow on the grass; when the
   letter is read aloud, the man it belongs to is there too. */
const MAN = { h: 46, shirt: '#8a6a50', shirtD: '#6a4e3a', legs: '#3a3a46', hair: '#3a2a20', skin: '#e8b892' }, BOY = { h: 28, shirt: '#c4524a', shirtD: '#963a35', legs: '#3f5f8c', hair: '#4a3020', skin: '#f0c8a0' };
// arms and legs are pairs of [upper, lower] angles; lean tips the body
function body(g, x, y, P, o) {
  const k = P.h / 46, L = (n) => n * k, d = o.dir || 1, A = (a) => (d > 0 ? a : Math.PI - a), hipX = x, hipY = y - L(o.hip ?? 19), sx = hipX + d * L(o.lean || 0), sy = hipY - L(15);
  const limb = (ax, ay, a, l1, l2, w, c, end, ec) => { const kx = ax + Math.cos(A(a[0])) * L(l1), ky = ay + Math.sin(A(a[0])) * L(l1), fx = kx + Math.cos(A(a[1])) * L(l2), fy = ky + Math.sin(A(a[1])) * L(l2); line(g, ax, ay, kx, ky, w, c); line(g, kx, ky, fx, fy, w, end === 'arm' ? P.skin : c); if (ec) px(g, fx - (d > 0 ? 1 : 2) * Math.max(1, Math.round(k)), fy - Math.max(1, Math.round(k)), 4 * Math.max(1, Math.round(k)), 2 * Math.max(1, Math.round(k)), ec); return [fx, fy]; };
  const w = Math.max(2, Math.round(L(4))), out = {}, big = Math.max(1, Math.round(k)); // (big: drawn close up, so the small things grow too)
  if (o.arms) out.far = limb(sx, sy + L(2), o.arms[1], 9, 9, w, P.shirtD, 'arm');
  if (o.legs) { limb(hipX, hipY, o.legs[1], 10, 10, w + 1, '#2c2c38', 'leg', '#2a2018'); }
  poly(g, [[hipX - L(5), hipY + 1], [hipX + L(5), hipY + 1], [sx + L(6), sy], [sx - L(6), sy]], P.shirt); line(g, hipX - d * L(4), hipY, sx - d * L(4), sy + 1, Math.max(1, Math.round(L(2))), P.shirtD);
  if (o.legs) limb(hipX, hipY, o.legs[0], 10, 10, w + 1, P.legs, 'leg', '#2a2018');
  const hx = sx + d * L(1 + (o.nod || 0)), hy = sy - L(6), r = Math.max(3, Math.round(L(5.4)));
  disc(g, hx, hy, r, P.skin); for (let q = -r; q <= 0; q++) { const ww = Math.round(Math.sqrt(r * r - q * q)); px(g, hx - ww, hy + q, q < -r * 0.45 ? ww * 2 + 1 : Math.round(ww * (d > 0 ? 0.9 : 0.4)) + (d > 0 ? 0 : 1), 1, P.hair); if (d < 0 && q >= -r * 0.45) px(g, hx + ww * 0.2, hy + q, Math.round(ww * 0.8) + 1, 1, P.hair); }
  px(g, hx + d * Math.round(r * 0.55), hy + 1, big, big, '#2a1a1a');
  if (o.arms) out.near = limb(sx, sy + L(2), o.arms[0], 9, 9, w, P.shirt, 'arm');
  out.head = [hx, hy]; out.sh = [sx, sy]; return out;
}
// a man's long evening shadow, lying across the grass from someone out of sight
function longShadow(g, x, y, dir, len, wave = 0) {
  g.save(); g.globalAlpha = 0.34; const c = '#1c2a1c', X = (u) => x + dir * u * len, H = (u) => y + u * 5;
  line(g, X(0), H(0) - 4, X(0.42), H(0.42) - 1, 4, c); line(g, X(0), H(0) + 5, X(0.42), H(0.42) + 1, 4, c); line(g, X(0.38), H(0.38), X(0.8), H(0.8), 10, c); line(g, X(0.74), H(0.74) - 3, X(0.5), H(0.5) - 11 - wave * 6, 3, c); line(g, X(0.74), H(0.74) + 3, X(0.55), H(0.55) + 10, 3, c); disc(g, X(0.92), H(0.92), 6, c); g.restore();
}
const back = {};
function backdrop(kind) {
  if (back[kind]) return back[kind];
  const cv = canvas(), g = cv.getContext('2d'), sky = kind === 'catch' ? ['#2c2f5c', '#4a3d70', '#7a4d78', '#b0647a', '#e08a6c', '#f6b56c'] : kind === 'bow' ? ['#7fb4d8', '#96c4de', '#b2d4e0', '#d2e2d8', '#f0e6c4', '#f8dea4'] : ['#6fb0dc', '#86bfe2', '#a2cfe6', '#c4dfe4', '#e6e6cc', '#f6dfa8'];
  for (let y = 0; y < 160; y++) for (let x = 0; x < RW; x += 2) { const v = (y / 160) * (sky.length - 1), i = Math.floor(v), dith = v - i > ((x / 2 + y) % 2 ? 0.62 : 0.38) ? 1 : 0; px(g, x, y, 2, 1, sky[Math.min(sky.length - 1, i + dith)]); }
  const sun = kind === 'catch' ? [304, 142, 22, '#ffd27a'] : kind === 'bow' ? [70, 34, 11, '#fff3c4'] : [330, 40, 14, '#fff3c4']; lit(g, () => glow(g, sun[0], sun[1], sun[2] * 5, '255,214,130', 0.5)); disc(g, ...sun);
  if (kind !== 'catch') for (const [x, y, w] of [[60, 30, 30], [190, 52, 40], [262, 24, 22]]) for (let k = 0; k < 5; k++) disc(g, x + k * w * 0.24, y - Math.sin(k * 0.8) * 5, 5 + (k % 3) * 2, '#f6f8f4');
  const hills = (y0, amp, f, seed, c, tree) => { for (let x = 0; x < RW; x++) { const y = y0 - Math.sin(x * f + seed) * amp - vnoise(x * 0.03, seed, 5) * amp; px(g, x, y, 1, RH - y, c); if (tree && hash2(x, seed) < 0.16) disc(g, x, y - 2, 3 + Math.floor(hash2(x, seed + 1) * 4), tree); } };
  const D = kind === 'catch'; hills(134, 10, 0.014, 1, D ? '#4c4668' : '#8fb0a0', D ? '#443e60' : '#80a392'); hills(150, 8, 0.022, 4, D ? '#3b3f58' : '#74a070', D ? '#333850' : '#5f8d5e');
  if (kind !== 'bike') {
    const G = D ? ['#2f4840', '#35523f', '#3c5c44'] : ['#6f9f52', '#7cad5a', '#8aba64'];
    for (let y = 164; y < RH; y++) for (let x = 0; x < RW; x++) px(g, x, y, 1, 1, hash2(x, y) < 0.05 ? (D ? '#4c7050' : '#a8d07a') : G[Math.floor(vnoise(x * 0.03, y * 0.11, 6) * 2.99)]);
    // the house, and the hedge things get lost in
    if (kind === 'bow') { px(g, 0, 78, 62, 90, '#7b5238'); for (let y = 82; y < 168; y += 7) px(g, 0, y, 62, 1, '#5e3c28'); poly(g, [[-20, 80], [30, 34], [82, 80]], '#5c4a48'); line(g, 30, 34, 78, 79, 2, '#7a6660'); px(g, 24, 104, 24, 24, '#efe0c4'); px(g, 27, 107, 18, 18, '#ffd98a'); px(g, 35, 107, 2, 18, '#efe0c4'); px(g, 27, 115, 18, 2, '#efe0c4'); }
    for (let x = kind === 'bow' ? 78 : 0; x < RW; x += 3) { const h = 15 + Math.floor(vnoise(x * 0.07, 2, 9) * 9); disc(g, x, 167 - h * 0.5, Math.round(h * 0.5), D ? '#26392f' : '#4a7a44'); if (hash2(x, 8) < 0.4) px(g, x, 166 - h * 0.8, 2, 2, D ? '#33503f' : '#6d9f5c'); }
  }
  return (back[kind] = cv);
}
export function paintMemory(g, kind, s, at, whole) {
  g.drawImage(backdrop(kind), 0, 0);
  if (kind === 'bike') {
    // the hill runs away beneath them
    const run = at * 120, top = (x) => 118 + x * 0.17, G = ['#6f9f52', '#7cad5a', '#8aba64'];
    for (let x = 0; x < RW; x += 2) { const y = Math.round(top(x)), n = vnoise((x + run) * 0.03, 1, 6); px(g, x, y, 2, RH - y, G[1]); px(g, x, y, 2, 2, '#b4da84'); px(g, x, y + 11, 2, 15, n > 0.5 ? '#c9a676' : '#bf9a6a'); px(g, x, y + 11, 2, 1, '#a57f52'); }
    { const ox = run % 5; for (let x = -ox; x < RW; x += 5) for (let y = 30; y < 110; y += 4) { const n = vnoise((x + run) * 0.022, y * 0.09, 6); if (n < 0.36 || n > 0.64) px(g, x, top(x) + y, 5, 4, n < 0.5 ? G[0] : G[2]); } }
    for (let k = 0; k < 60; k++) { const x = (((hash2(k, 11) * 520 - run * (0.92 + hash2(k, 12) * 0.16)) % 520) + 520) % 520 - 60, dy = hash2(k, 13) < 0.45 ? hash2(k, 14) * 8 : 32 + hash2(k, 14) * 60, y = top(x) + dy, fl = hash2(k, 15); if (fl < 0.4) { px(g, x, y - 3, 1, 4, '#4f7f3c'); px(g, x - 1, y - 5, 3, 2, fl < 0.15 ? '#ffe28a' : fl < 0.28 ? '#ffffff' : '#e8877c'); } else for (const q of [-2, 0, 2]) line(g, x, y, x + q, y - 5, 1, '#5b8c46'); }
    const bx = 236 + Math.sin(at * 1.3) * 7, by = top(bx) + 15 - (Math.sin(at * 9) > 0.8 ? 1 : 0), fx = 104 + Math.sin(at * 0.8) * 5, fy = top(fx) + 16;
    if (!whole) longShadow(g, 66, top(66) + 20, 1, 96, Math.sin(at * 9));
    else { // the man, running, one arm up, laughing
      const p = at * 10, w = Math.sin(p); g.save(); g.globalAlpha = 0.25; for (let k = -2; k <= 2; k++) px(g, fx - 14 + Math.abs(k) * 3, fy + k, 28 - Math.abs(k) * 6, 1, '#1c2a1c'); g.restore();
      body(g, fx, fy - Math.abs(Math.cos(p)) * 3, MAN, { lean: 6, nod: 1, legs: [[1.57 - w * 0.85, 1.57 - w * 0.5 + Math.max(0, -w) * 1.1], [1.57 + w * 0.85, 1.57 + w * 0.5 + Math.max(0, w) * 1.1]], arms: [[-0.75 + Math.sin(at * 6) * 0.15, -1.15], [1.9 + w * 0.7, 1.0 + w * 0.5]] });
    }
    // the bicycle
    const a = 0.17, W = 9, R = (dx, dy) => [bx + dx * Math.cos(a) - dy * Math.sin(a), by + dx * Math.sin(a) + dy * Math.cos(a)], sp = at * 13;
    g.save(); g.globalAlpha = 0.25; for (let k = -1; k <= 1; k++) line(g, ...R(-22, k), ...R(22, k), 1, '#1c2a1c'); g.restore();
    const ring = (c, r, col) => { g.fillStyle = col; for (let i = 0; i < 40; i++) g.fillRect(Math.round(c[0] + Math.cos(i * 0.157) * r), Math.round(c[1] + Math.sin(i * 0.157) * r), 1, 1); };
    const rw = R(-14, -W), fw = R(14, -W), cr = R(-1, -W), seat = R(-5, -22), bar = R(10, -23);
    for (const w of [rw, fw]) { ring(w, W, '#26222c'); ring(w, W - 1, '#26222c'); for (let k = 0; k < 4; k++) line(g, w[0], w[1], w[0] + Math.cos(sp + k * 1.57) * (W - 2), w[1] + Math.sin(sp + k * 1.57) * (W - 2), 1, '#d8dde6'); }
    line(g, ...rw, ...cr, 2, '#b8433b'); line(g, ...cr, ...seat, 2, '#b8433b'); line(g, ...rw, ...seat, 2, '#b8433b'); line(g, ...cr, ...bar, 2, '#c4524a'); line(g, ...seat, ...bar, 2, '#c4524a'); line(g, ...fw, ...bar, 2, '#b8433b'); line(g, bar[0] - 3, bar[1] - 2, bar[0] + 3, bar[1] - 1, 2, '#26222c'); px(g, seat[0] - 4, seat[1] - 1, 8, 2, '#26222c');
    const ped = [0, Math.PI].map((o) => [cr[0] + Math.cos(sp * 0.55 + o) * 4, cr[1] + Math.sin(sp * 0.55 + o) * 4]);
    const leg = (p, c) => { const hx = seat[0], hy = seat[1] - 2, mx = (hx + p[0]) / 2 + 5, my = (hy + p[1]) / 2 - 2; line(g, hx, hy, mx, my, 3, c); line(g, mx, my, p[0], p[1], 3, c); px(g, p[0] - 2, p[1], 5, 2, '#f5f1ea'); };
    leg(ped[1], '#2f4a70'); const b = body(g, seat[0], seat[1] + 11, BOY, { lean: 8, nod: 1 }); leg(ped[0], BOY.legs); line(g, b.sh[0] + 1, b.sh[1] + 2, bar[0], bar[1] - 2, 2, BOY.skin);
    for (let k = 0; k < 2; k++) px(g, b.head[0] - 4 - k * 2, b.head[1] - 3 + Math.sin(at * 14 + k) * 1.2, 2, 2, BOY.hair); // hair streaming
    for (let k = 0; k < 9; k++) { const u = (at * 2.2 + k / 9) % 1; g.globalAlpha = (1 - u) * 0.6; disc(g, rw[0] - 8 - u * 34, rw[1] + W - 1 - u * 9, 1 + Math.round(u * 2), '#e0c49a'); } g.globalAlpha = 1;
  } else if (kind === 'bow') {
    const y0 = 196, tx = 322, P = 3.4, c = Math.floor(at / P), u = at % P, draw = ease(seg(u, 0.3, 1.7)), off = u > 2.0, sh = !off && draw > 0.6 ? Math.sin(at * 44) * 1 : 0;
    // the target, already full of near misses
    line(g, tx - 4, 176, tx - 13, 204, 2, '#7f5338'); line(g, tx + 4, 176, tx + 13, 204, 2, '#7f5338');
    for (const [r, cc] of [[22, '#c79a4a'], [20, '#e4c274'], [15, '#c4524a'], [10, '#f5f1ea'], [5, '#c4524a']]) disc(g, tx, 166, r, cc);
    const arrow = (x, y, a, len = 17, f = 0) => { const dx = Math.cos(a), dy = Math.sin(a); line(g, x, y, x - dx * len, y - dy * len, 1, '#7a5a3a'); px(g, x - 1, y - 1, 2, 2, '#d8dde6'); px(g, x - dx * len - 1, y - dy * len - 2, 3, 4, f % 2 ? '#2f8f5f' : '#d8433b'); };
    [[-15, -11], [12, 12], [-7, 16], [17, -4]].forEach(([dx, dy], k) => arrow(tx + dx, 166 + dy, 0.05 * (k - 1), 12, k));
    const bx = 178; if (whole) body(g, bx - 27, y0 + 2, MAN, { hip: 12, lean: 5, nod: 1, legs: [[0.35, 1.7], [2.5, 3.1]], arms: [[-0.15, 0.1 + sh * 0.02], [0.1, 0.2]] });
    else longShadow(g, 92, 202, 1, 80);
    g.save(); g.globalAlpha = 0.25; px(g, bx - 11, y0, 22, 3, '#1c2a1c'); g.restore();
    const hy = y0 - 18 + sh, pull = off ? 0 : draw * 9, b = body(g, bx, y0, BOY, { lean: -1, legs: [[1.25, 1.5], [1.95, 1.65]] });
    const gx = b.sh[0] + 13, sx = gx - 2 - pull; for (let k = -11; k <= 11; k++) px(g, gx + 4 - (k * k) / 26, hy + k, 2, 1, '#6a4326'); line(g, gx, hy - 11, sx, hy, 1, '#f5f1ea'); line(g, gx, hy + 11, sx, hy, 1, '#f5f1ea');
    if (!off) arrow(gx + 9, hy, 0, 18, c);
    else { const v = clamp01((u - 2.0) / 0.42), hit = c % 3 !== 0; if (hit) arrow(lerp(gx + 10, tx - 4 + (c % 2) * 9, v), hy + (166 - hy + (c % 2 ? 9 : -14)) * v - Math.sin(v * 3.14) * 9, 0.02, 17, c); else if (v < 1) arrow(lerp(gx + 10, tx + 60, v), hy - v * 44, -0.35, 17, c); } // (every third one goes over the hedge)
    line(g, b.sh[0], b.sh[1] + 2, gx + 3, hy, 2, BOY.skin); line(g, b.sh[0] - 1, b.sh[1] + 2, sx - 3, hy + 3, 2, BOY.shirt); px(g, sx - 2, hy - 1, 3, 3, BOY.skin);
    for (let k = 0; k < 14; k++) px(g, (hash2(k, 21) * RW + at * 9 * (1 + (k % 3))) % RW, 90 + hash2(k, 22) * 100 + Math.sin(at + k) * 5, 1, 1, '#fff6cf');
  } else {
    const y0 = 200, P = 1.5, u = (at / P) % 2, out = u < 1, v = out ? u : u - 1, Lx = whole ? 104 : -30, Rx = 280, e = v; // the ball: boy to man, man to boy
    line(g, 356, 168, 352, 60, 9, '#2b2433'); line(g, 354, 96, 384, 62, 5, '#2b2433'); for (const [x, y, r] of [[340, 52, 24], [372, 44, 28], [396, 66, 22], [352, 30, 20]]) disc(g, x, y, r, '#2a3340'); line(g, 372, 74, 372, 138, 1, '#4a4050'); { const q = Math.sin(at * 0.9) * 3; line(g, 372, 74, 372 + q, 138, 1, '#5a4e60'); disc(g, 372 + q, 144, 7, '#1d1a26'); disc(g, 372 + q, 144, 3, '#7a4d78'); } // the old tree, and its tire swing
    for (let k = 0; k < 18; k++) px(g, hash2(k, 24) * RW, hash2(k, 25) * 60, 1, 1, Math.sin(at * 2 + k) > -0.4 ? '#f5f1ea' : '#8a84a8');
    const wind = ease(seg(v, 0, 0.22)), bc = !out ? seg(v, 0.7, 1) : 0, mc = out ? seg(v, 0.7, 1) : 0;
    const bt = out ? wind : 0, mt = !out ? wind : 0;
    g.save(); g.globalAlpha = 0.3; px(g, Rx - 10, y0, 20, 3, '#10141c'); if (whole) px(g, Lx - 14, y0 + 2, 28, 3, '#10141c'); g.restore();
    if (whole) { const m = body(g, Lx, y0 + 2, MAN, { lean: 1, legs: [[1.35, 1.5], [1.85, 1.7]], arms: [[lerp(0.9, -0.6, mc) + (out ? 0 : 0.2), lerp(0.4, -0.5, mc)], [mt > 0 && mt < 1 ? lerp(-2.4, 0.2, mt) : 1.5, mt > 0 && mt < 1 ? lerp(-1.8, 0.4, mt) : 1.0]] }); disc(g, m.near[0], m.near[1], 4, '#5a3820'); }
    else longShadow(g, -18, 206, 1, 118, Math.sin(at * 2.1));
    const b = body(g, Rx, y0, BOY, { dir: -1, lean: 1, legs: [[1.3, 1.5], [1.85, 1.7]], arms: [[lerp(0.9, -0.7, bc), lerp(0.4, -0.7, bc)], [bt > 0 && bt < 1 ? lerp(-2.4, 0.2, bt) : 1.5, bt > 0 && bt < 1 ? lerp(-1.8, 0.4, bt) : 1.0]] }); disc(g, b.near[0], b.near[1], 4, '#7a4c2a'); px(g, b.near[0] - 3, b.near[1] - 2, 2, 1, '#a87048');
    const xa = Rx - 12, xb = Lx + 14, x = out ? lerp(xa, xb, e) : lerp(xb, xa, e), y = lerp(out ? 180 : 168, out ? 168 : 180, e) - Math.sin(e * Math.PI) * 62; disc(g, x, y, 2, '#f5f1ea'); px(g, x - 1, y, 2, 1, '#c4524a');
    for (let k = 0; k < 16; k++) { const on = Math.sin(at * 1.7 + k * 2.1); if (on > 0.2) { const x1 = 30 + hash2(k, 27) * 340 + Math.sin(at * 0.7 + k) * 12, y1 = 150 + hash2(k, 28) * 60 + Math.cos(at * 0.9 + k) * 8; lit(g, () => glow(g, x1, y1, 5, '220,255,120', 0.5 * on)); px(g, x1, y1, 1, 1, '#f4ffb0'); } } // fireflies
    g.fillStyle = 'rgba(30,20,60,0.16)'; g.fillRect(0, 0, RW, RH);
  }
}

/* ======================================================================== the ending
   The same cave, the same two of them, after the fight. The creature is on the left and Santa on the right; the ribbons,
   the letter, the creature's change and the gifts all follow from which caption the scene has reached. */
const CR = { x: HEAP.x + 6, y: HEAP.y + 2 }, ST = { x: 226, y: HEAP.y + 4 };
export class EndingScene extends Scene {
  constructor(art) {
    super(ENDING_LINES, art); this.big = canvas(); this.study = null;
    const at = (shot) => ENDING_LINES.findIndex((l) => l.shot === shot);
    this.N = { fly: at('fly'), slack: at('slack'), change: at('change'), man: at('man'), gifts: at('gifts'), glove: at('glove') };
  }
  soft(shot) { return shot === 'hush' || shot === 'change' || shot === 'man'; }
  cue(l, i) {
    if (i === 0) { music('lair', 1); sfx('boom', 0.8); sfx('freeze', 1); this.shake = 0.5; }
    if (l.song) music(l.song, 2);
    if (l.roar) { sfx('roar', l.roar); this.shake = 1; }
    if (l.shot === 'fly') sfx('magic');
    if (l.shot === 'slack') sfx('bell', 0.4);
    if (l.shot === 'keys') sfx('key', 0.5);
    if (l.shot === 'change') { sfx('magic', 1.4); sfx('freeze', 1.2); }
    if (l.shot === 'gifts' && i === this.N.gifts) sfx('key', 0.9);
  }
  paint(g, s, at, l) {
    const lineS = at - this.lineAt; // seconds since this caption began (s counts from the start of the shot)
    if (l.shot === 'letter') return this.letterRead(g, s, at);
    if (l.shot === 'keys') return this.keys(g, s, at);
    if (l.shot === 'snow') return this.snow(g, s, at);
    if (l.shot === 'study') return this.desk(g, s);
    // where the camera stands: [x, y, closeness], drifting slowly in
    const slow = ease(s / 9), cam = {
      bind: [lerp(190, 172, slow), 122, lerp(1.1, 1.3, slow)], fly: [184, 116, 1.15], santa: [ST.x - 6, 158, lerp(2.3, 2.6, slow)], mine: [158, 128, 1.7],
      close: [CR.x + 16, 148, lerp(1.9, 2.4, slow)], slack: [CR.x + 14, 146, 1.7], plead: [176, 140, lerp(1.5, 1.65, slow)], hush: [180, 126, lerp(1.2, 1.3, slow)],
      change: [lerp(172, CR.x + 18, ease(s / 5)), lerp(132, 156, ease(s / 5)), lerp(1.3, 2.4, ease(s / 5))], man: [CR.x + 18, 160, lerp(2.4, 2.8, slow)],
      gifts: [182, 152, lerp(1.9, 2.1, slow)], glove: [CR.x + 22, 166, lerp(2.7, 3, slow)],
    }[l.shot];
    const b = this.big.getContext('2d'); b.imageSmoothingEnabled = false; b.globalAlpha = 1; this.wide(b, s, at, l, lineS);
    const z = cam[2], w = RW / z, h = RH / z, x = Math.max(0, Math.min(RW - w, cam[0] - w / 2)), y = Math.max(0, Math.min(RH - h, cam[1] - h / 2));
    g.fillStyle = '#05040a'; g.fillRect(0, 0, RW, RH); g.drawImage(this.big, x, y, w, h, 0, 0, RW, RH);
  }
  wide(g, s, at, l, lineS) {
    const N = this.N, K = kit(), i = this.i, warm = i > N.change ? 1 : i === N.change ? ease(s / 5) : 0, man = i > N.change ? 1 : i === N.change ? ease(seg(s, 1.2, 4.6)) : 0;
    caveBack(g, at); g.drawImage(K.many, 0, 0); shaft(g, at, 1.1 + warm * 0.3);
    for (let k = 0; k < 7; k++) { const u = (at * 0.05 + hash2(k, 91)) % 1; px(g, 380 - u * 360, 205 - Math.sin(u * 9 + k) * 5 - hash2(k, 92) * 26 - Math.sin(u * 3.1) * 16, 4, 2, k % 2 ? '#efe6d2' : '#cfc3a8'); }
    lit(g, () => { glow(g, CR.x + 10, CR.y - 34, 66, '96,140,205', 0.32 * (1 - warm)); glow(g, 178, CR.y - 24, 130, '255,196,120', 0.3 * warm); });
    // the creature: fighting the ribbons, then too tired to, then not a creature at all
    if (man < 1) {
      const bind = i === 0 ? ease(s / 2.4) : 1, fight = i === 0 ? 1 - ease(seg(s, 2.2, 3.4)) : l.shot === 'mine' ? 1 : 0, sag = l.shot === 'mine' ? 0.4 : i === 0 ? ease(seg(s, 2.2, 3.6)) : 1, tr = Math.sin(at * 31) * 0.02 + Math.sin(at * 44) * 0.09 * fight;
      const reach = l.shot === 'plead' ? ease(s / 1.6) : 0, eyes = l.shot === 'mine' ? 1 : i >= N.slack ? lerp(0.45, 0.2, clamp01((i - N.slack) / 6)) : i > 0 ? 0.6 : 1;
      const o = { ph: 0, stride: 0, alpha: 1 - man, stoop: lerp(0.15, 0.98, sag), tilt: fight * 0.5, eyes: eyes * (1 - man), lunge: fight * Math.sin(at * 48) * 1.6, arms: [[lerp(-0.5, 0.75, sag) + tr - reach * 0.6, lerp(-1.1, 1.2, sag) + tr - reach * 1.1], [lerp(0.4, 1.0, sag) - tr, lerp(-0.3, 1.5, sag) - tr]] };
      floorShadow(g, CR.x, CR.y, 24 + 6 * sag); const drop = 21 * sag;
      const loose = i > N.slack ? 1 : i === N.slack ? ease(s / 2.6) : 0; // (down on its knees: the lower legs are folded under it, out of sight)
      if (loose < 1) this.ribbon(g, at, bind, loose, drop, false);
      g.save(); g.beginPath(); g.rect(0, 0, RW, CR.y + 4); g.clip(); const h = drawShadow(g, CR.x, CR.y + drop, o); g.restore();
      if (i < N.fly && h) letter(g, h[0] + 2, h[1] - 2, 1);
      if (loose < 1) this.ribbon(g, at, bind, loose, drop, true);
      if (loose > 0 && loose < 1) for (let k = 0; k < 40; k++) { const u = clamp01(loose * 1.6 - hash2(k, 141) * 0.6); px(g, CR.x + (hash2(k, 142) - 0.5) * 60, lerp(CR.y - 10 - hash2(k, 143) * 46, CR.y + 2 + hash2(k, 144) * 8, u * u), 2, 1, k % 3 ? '#f0c94e' : '#fff1b0'); }
    }
    if (man > 0) {
      floorShadow(g, CR.x + 4, CR.y + 2, 16); drawFather(g, CR.x + 4, CR.y + 3, at, man, 1);
      if (i === N.change) for (let k = 0; k < 70; k++) { const u = (at * (0.35 + hash2(k, 151) * 0.3) + hash2(k, 152)) % 1, q = Math.sin(clamp01(s / 5) * Math.PI); g.globalAlpha = (1 - u) * q; px(g, CR.x + (hash2(k, 153) - 0.5) * 56 + Math.sin(at * 2 + k) * 5, CR.y - 4 - u * 92, 2, 2, k % 4 ? '#1d1820' : '#ffd98a'); } g.globalAlpha = 1;
    }
    // the gifts, one after another, on the ice between them
    if (i >= N.gifts) {
      const n = i > N.gifts ? 3 : s < 0.9 ? 0 : s < 2 ? 1 : s < 3.1 ? 2 : 3, hand = i >= N.glove ? ease((at - (this.gloveAt ??= at)) / 1.6) : 0;
      lit(g, () => glow(g, CR.x + 44, CR.y - 2, 34, '255,214,130', 0.45 * clamp01(n / 2)));
      if (n) this.gifts(g, CR.x + 46, CR.y + 6, at, n, hand);
    } else this.gloveAt = undefined;
    // Santa
    const st = this.art.suits.classic.set, look = l.shot === 'fly' && s > 1.4 ? -2 : 0, br = Math.sin(at * 2.2) > 0.6 ? -1 : 0, sx = ST.x, sy = ST.y;
    floorShadow(g, sx, sy, 9); g.drawImage(st.left[1], sx - 12, sy - 35 + br);
    const has = i > N.fly && i !== N.gifts && i !== N.gifts + 1, up = has ? 1 : i === N.fly ? ease(seg(s, 1.6, 2.4)) : i === N.gifts || i === N.gifts + 1 ? 0.35 : 0;
    if (up > 0) { const hx = sx - 11 - up * 2, hy = sy - 14 - up * 5 + br + look; line(g, sx - 4, sy - 17 + br, hx, hy, 4, '#963a35'); line(g, sx - 4, sy - 18 + br, hx, hy - 1, 3, '#c4524a'); px(g, hx - 3, hy - 2, 4, 4, '#25232a'); if (has) { this.page(g, hx - 5, hy - 5, at, i === N.fly + 1 ? ease(seg(s, 0.4, 1.6)) : 1); } }
    // the letter on its way: out of the claws, over and over, into his hand
    if (i === N.fly) { const u = ease(seg(s, 0.3, 2.6)), x = lerp(CR.x + 26, sx - 16, u), y = lerp(CR.y - 14, sy - 22, u) - Math.sin(u * Math.PI) * 66, w = u < 1 ? Math.max(1, Math.round(Math.abs(Math.cos(at * 8)) * 11)) : 11; lit(g, () => glow(g, x, y, 26, '255,230,160', 0.5)); px(g, x - w / 2 - 1, y - 5, w + 2, 9, '#3a2a1a'); px(g, x - w / 2, y - 4, w, 7, '#efe6d2'); if (w > 6) px(g, x - w / 2 + 1, y - 2, w - 3, 1, '#7a8aa8'); }
    front(g); grade(g, lerp(0.18, 0.06, warm)); if (warm > 0) { g.fillStyle = `rgba(255,190,120,${0.07 * warm})`; g.fillRect(0, 0, RW, RH); }
  }
  // the golden ribbons, half of each turn behind it and half in front
  ribbon(g, at, bind, loose, drop, infront) {
    for (let k = 0; k < 130 * bind; k++) { const a = k * 0.24 + at * 1.5 * (1 - loose), f = Math.sin(a) > 0; if (f !== infront) continue; const y = CR.y + 2 - (k / 130) * (58 - drop) + loose * 14, r = 25 - (k / 130) * 7 + loose * 9; g.globalAlpha = 1 - loose; px(g, CR.x + 2 + Math.cos(a) * r, y + Math.sin(a) * 6, 3, 2, k % 3 ? '#f0c94e' : '#fff1b0'); }
    g.globalAlpha = 1; if (infront) lit(g, () => glow(g, CR.x + 2, CR.y - 24, 48, '255,206,100', 0.26 * bind * (1 - loose)));
  }
  // the letter opened in Santa's hand
  page(g, x, y, at, open) { const h = 5 + Math.round(open * 5); px(g, x - 6, y - h, 11, h + 5, '#3a2a1a'); px(g, x - 5, y - h + 1, 9, h + 3, '#f5eedd'); for (let k = 0; k < 2 + open * 2; k++) px(g, x - 4, y - h + 3 + k * 2, 7 - (k % 2) * 2, 1, k === 1 ? '#c97a6a' : '#7f93b8'); }
  // pedals, glove, arrows. hand: how far the glove has been lifted onto the man's hand
  gifts(g, x, y, at, n, hand) {
    if (!hand) { drawGifts(g, x, y, at, n); return; }
    g.save(); g.beginPath(); g.rect(0, 0, x - 8, RH); g.rect(x + 9, 0, RW, RH); g.clip(); drawGifts(g, x, y, at, 3); g.restore(); // (all but the glove, which he has)
    const hx = lerp(x, CR.x + 18, hand), hy = lerp(y - 4, CR.y - 10, hand) - Math.sin(hand * Math.PI) * 6; disc(g, hx, hy, 5, '#3a2014'); disc(g, hx, hy, 4, '#8a5a30'); px(g, hx - 3, hy - 5, 2, 4, '#c99a5a'); px(g, hx + 1, hy - 5, 2, 4, '#c99a5a'); px(g, hx - 3, hy + 1, 7, 1, '#f0e6d0');
  }
  // the three summers go by while it is read, and this time the man is in them
  letterRead(g, s, at) {
    const kinds = ['bike', 'catch', 'bow'], T = 3.6, k = Math.floor(s / T) % 3, f = s % T; paintMemory(g, kinds[k], f, at, true);
    g.fillStyle = 'rgba(255,214,150,0.12)'; g.fillRect(0, 0, RW, RH); const q = g.createRadialGradient(RW / 2, RH / 2, 90, RW / 2, RH / 2, 250); q.addColorStop(0, 'rgba(255,236,200,0)'); q.addColorStop(1, 'rgba(70,40,20,0.7)'); g.fillStyle = q; g.fillRect(0, 0, RW, RH);
    const dark = f < 0.5 ? 1 - f / 0.5 : f > T - 0.5 ? (f - (T - 0.5)) / 0.5 : 0; if (dark > 0) { g.fillStyle = `rgba(30,18,8,${dark})`; g.fillRect(0, 0, RW, RH); }
  }
  // six keys, standing in the ice
  keys(g, s, at) {
    if (!doorSet) doorSet = buildDoorSet();
    const z = lerp(1.7, 2, ease(s / 8)), w = RW / z, h = RH / z, b = this.big.getContext('2d'); b.globalAlpha = 1; b.drawImage(doorSet, 0, 0);
    LOCKS.forEach(([x, y], k) => { lit(b, () => glow(b, x, y, 15, '255,206,110', 0.5 + 0.2 * Math.sin(at * 1.6 - k))); disc(b, x, y - 1, 3, '#f0c94e'); px(b, x - 1, y - 2, 3, 3, '#7a5a1a'); px(b, x, y + 1, 1, 7, '#f0c94e'); px(b, x + 1, y + 5, 2, 1, '#f0c94e'); px(b, x + 1, y + 7, 2, 1, '#fff1b0'); });
    g.drawImage(this.big, 317 - w / 2 > RW - w ? RW - w : 317 - w / 2, 84 - h / 2 < 0 ? 0 : 84 - h / 2, w, h, 0, 0, RW, RH); grade(g, 0.16);
  }
  // the way out, the mountain, and the night
  snow(g, s, at) {
    if (!doorSet) doorSet = buildDoorSet();
    g.drawImage(doorSet, 0, 0); lit(g, () => glow(g, 317, 130, 120, '255,190,110', 0.3));
    for (let i = 0; i < 170; i++) { const x = (i * 53 + at * -(6 + (i % 5) * 4) + 8000) % RW, y = (i * 91 + at * (13 + (i % 4) * 8)) % RH; px(g, x, y, i % 7 ? 1 : 2, i % 7 ? 1 : 2, i % 3 ? '#c9d6ec' : '#ffffff'); }
    const v = g.createRadialGradient(220, 120, 80, 210, 120, 260); v.addColorStop(0, 'rgba(4,6,20,0)'); v.addColorStop(1, 'rgba(4,6,20,0.6)'); g.fillStyle = v; g.fillRect(0, 0, RW, RH);
  }
  // Santa's study again, as it was in the opening, with the fire built up
  desk(g, s) {
    if (!this.study) { this.study = Intro.epilogue(this.art); this.off = canvas(RW, RH + 44).getContext('2d'); }
    this.study.at = s; this.study.draw(this.off, RW, RH + 44);
    const z = lerp(1, 2.1, ease(s / 16)), w = RW / z, h = RH / z, x = Math.min(RW - w, Math.max(0, 292 - w / 2)), y = Math.min(RH - h, Math.max(0, 136 - h / 2)); g.drawImage(this.study.frame, x, y, w, h, 0, 0, RW, RH); // (closing in on the desk)
    const a = 1 - clamp01(s / 1.6); if (a > 0) { g.fillStyle = `rgba(5,4,10,${a})`; g.fillRect(0, 0, RW, RH); }
  }
}

// what the scenes of Part Two (cine2.js) are drawn with
export { Scene, canvas, px, glow, lit, poly, spike, facets, kit, caveBack, shaft, grade, front, floorShadow, CR, ST, body, MAN, BOY };
