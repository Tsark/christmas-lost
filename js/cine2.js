// The scenes that open Part Two, played the same way as the ones at the ice cave (cine.js):
//   FatherScene  what happened to Peter, and what Santa says about it
//   SleighScene  the snow globe, the way north, and the place where the sun has never shone
import { RW, RH, lerp, clamp01, ease, seg, line, disc } from './intro.js';
import { Scene, canvas, px, glow, lit, poly, spike, facets, kit, caveBack, shaft, grade, front, floorShadow, CR, ST } from './cine.js';
import { drawFather, drawGifts } from './finale.js';
import { valleyArt } from './valleyart.js';
import { hash2, vnoise } from './util.js';
import { sfx, music } from './audio.js';

// ---- the words on screen (also listed in the game script PDF) ----
export const FATHER_LINES = [
  { shot: 'wide', dur: 4.6, text: 'The snow blows in over the torn paper. The man on the ice has not let go of the glove.' },
  { shot: 'santa', dur: 2.6, who: 'Santa', text: 'How did you lose him?' },
  { shot: 'man', dur: 5, text: 'The man looks up. His eyes are red from days without sleep. He shakes his head, and coughs, and when it comes it is only a whisper.' },
  { shot: 'man', dur: 3, who: "Peter's father", text: 'He was taken from me.' },
  { shot: 'santa', dur: 2.2, who: 'Santa', text: 'Who took him?' },
  { shot: 'man', dur: 5.4, who: "Peter's father", text: "I... I don't know. I heard a noise in the night. He often made little sounds in his sleep. But this one was different. Darker. Louder." },
  { shot: 'santa', dur: 3.4, who: 'Santa', text: 'And so you went to check on him. What did you see?' },
  { shot: 'room', dur: 5, who: "Peter's father", text: 'His room was torn to pieces. His books, his blankets, all of it. And the window was wide open.' },
  { shot: 'prints', dur: 4.8, who: "Peter's father", text: 'There were prints under it, in the snow. Not boots. Hooves. Longer than my arm.' },
  { shot: 'shoe', dur: 5.4, who: "Peter's father", text: 'He had put his shoe on the sill that night. He read somewhere that you could. In the morning there was a potato in it, rotten right through.' },
  { shot: 'santa', dur: 2.6, who: 'Santa', text: 'Did you call the police?' },
  { shot: 'man', dur: 6.4, who: "Peter's father", text: "Of course I did! But all they did was take pictures of his room, take some notes, and ask us some questions. Then they said, 'We'll get back to you when we have more information.'" },
  { shot: 'watch', dur: 4.6, text: 'Santa looks at his watch. It is four in the morning, on Christmas Eve.' },
  { shot: 'santa', dur: 2.6, who: 'Santa', text: "I'll find your son." },
  { shot: 'man', dur: 3, who: "Peter's father", text: "How do you know he's still alive?" },
  { shot: 'santa', dur: 5, who: 'Santa', text: "Being Santa has its perks. I know that your son is still alive, and I'll find him." },
  { shot: 'run', dur: 4.2, text: 'And with that he is off, at a dead run, through the snow toward the workshop.' },
  { shot: 'run', dur: 5.6, text: 'He will need the sleigh. He will need all eight reindeer. And he will need a sack full of presents, though not the usual kind.' },
];
export const SLEIGH_LINES = [
  { shot: 'yard', dur: 4.4, text: 'The big red doors roll back. Eight reindeer stamp in the snow, and something in the sack goes CLANG.' },
  { shot: 'hold', dur: 5, text: 'From under the seat Santa takes an old snow globe. He closes his eyes, and thinks about Peter.' },
  { shot: 'swirl', dur: 4.2, text: 'Behind the glass the snow begins to swirl, and to whip itself into a shape.' },
  { shot: 'gtree', dur: 4, text: 'It is a tree, a huge one, with no leaves.' },
  { shot: 'gcave', dur: 4.4, text: 'At the foot of the tree there is a cave. And in the cave, two glowing red eyes.' },
  { shot: 'geyes', dur: 4.2, text: 'Santa leans in for a closer look. So do they.' },
  { shot: 'gpeaks', dur: 5, text: 'Then the snow opens out into mountains, and he knows them at once: the Arctic Cordillera.' },
  { shot: 'north', dur: 2.6, who: 'Santa', text: 'Northward!' },
  { shot: 'climb', dur: 4.6, text: 'Up they go. CLANG goes the sack on every turn, and BONK, and once, for no clear reason, a small tune.' },
  { shot: 'loop', dur: 4.6, text: 'Blitzen has been waiting all year for somebody to say hurry. He takes it very much to heart.' },
  { shot: 'loop', dur: 2.6, who: 'Santa', text: 'Mind the hammers! MIND THE HAMMERS!' },
  { shot: 'aurora', dur: 5, text: 'They go up through the bottom of the northern lights, and come out of the top with their antlers still green.' },
  { shot: 'peaks', dur: 5.4, text: 'Two peaks stand higher than all the rest. Between them the ground goes down, and down, to a place where the sun has never shone.' },
  { shot: 'land', dur: 4.6, text: 'Santa slows the team, and brings them in as gently as he knows how.' },
  { shot: 'landed', dur: 3.6, text: 'Fwump.' },
];

/* ---------------------------------------------------------------- the boy's room, the morning after (drawn once) */
let roomSet = null;
function buildRoom() {
  const cv = canvas(), g = cv.getContext('2d'), F = 152;
  for (let y = 0; y < F; y++) for (let x = 0; x < RW; x += 2) px(g, x, y, 2, 1, (Math.floor(x / 14) % 2 ? '#33466c' : '#2e4064')); for (let y = 14; y < 118; y += 20) for (let x = (y / 20) % 2 ? 7 : 21; x < RW; x += 28) { px(g, x + 1, y, 1, 3, '#7f93b8'); px(g, x, y + 1, 3, 1, '#7f93b8'); }
  px(g, 0, 118, RW, 2, '#56688e'); for (let y = 120; y < F; y++) px(g, 0, y, RW, 1, y % 32 === 0 ? '#1f2c4a' : '#27375a'); px(g, 0, F - 4, RW, 4, '#4a5a80');
  for (let y = F; y < RH; y += 9) { px(g, 0, y, RW, 9, '#4c3a3a'); px(g, 0, y, RW, 1, '#33262a'); for (let x = (y % 2) * 31; x < RW; x += 62) px(g, x, y, 1, 9, '#33262a'); }
  // the bed, dragged half round, its blankets pulled away toward the window
  poly(g, [[40, 178], [150, 166], [168, 196], [52, 212]], '#5e4434'); poly(g, [[42, 172], [148, 160], [164, 186], [52, 202]], '#c9d2e2'); poly(g, [[96, 165], [148, 160], [164, 186], [250, 176], [262, 190], [178, 204], [112, 196]], '#9a3a34'); poly(g, [[112, 172], [150, 167], [160, 182], [120, 190]], '#b4504a'); px(g, 36, 140, 5, 62, '#7a5a44'); px(g, 36, 138, 9, 4, '#94705a'); poly(g, [[50, 170], [82, 165], [86, 178], [54, 184]], '#eef3f8');
  // a bookcase on its face, the books where they landed; toys
  poly(g, [[270, 206], [392, 192], [396, 206], [276, 222]], '#5e4434'); poly(g, [[270, 206], [392, 192], [390, 188], [270, 201]], '#7a5a44'); for (let k = 0; k < 24; k++) { const x = 190 + hash2(k, 4) * 200, y = 178 + hash2(k, 5) * 38, c = ['#c4524a', '#3f7a4a', '#d4a84a', '#5b7ac0', '#8a5a9a'][k % 5]; if (k % 3) { px(g, x, y, 12, 4, c); px(g, x, y + 4, 12, 1, '#efe6d2'); } else poly(g, [[x, y + 5], [x + 7, y], [x + 14, y + 5], [x + 7, y + 3]], '#efe6d2'); }
  disc(g, 206, 212, 5, '#c4524a'); px(g, 202, 211, 9, 1, '#f5f1ea'); px(g, 226, 196, 14, 6, '#4a7ac0'); disc(g, 229, 203, 2, '#231a1a'); disc(g, 237, 203, 2, '#231a1a');
  // drawings on the wall, hanging by a corner, and four long scratches
  for (const [x, y, t] of [[70, 40, 0.2], [112, 52, -0.1], [92, 82, 0.5]]) { g.save(); g.translate(x, y); g.rotate(t); px(g, 0, 0, 26, 20, '#efe6d2'); line(g, 4, 15, 12, 6, 1, '#4a7ac0'); line(g, 12, 6, 21, 15, 1, '#4a7ac0'); disc(g, 20, 5, 2, '#e8a23a'); g.restore(); } for (let k = 0; k < 4; k++) line(g, 164 + k * 9, 46 + k * 3, 142 + k * 9, 112 + k * 2, 2, '#1c2742');
  // the window: broken open from the outside
  px(g, 236, 22, 112, 92, '#efe6d2'); px(g, 242, 28, 100, 80, '#0f1a38'); return cv;
}
function room(g, s, at) {
  if (!roomSet) roomSet = buildRoom(); g.drawImage(roomSet, 0, 0);
  for (let y = 28; y < 108; y++) px(g, 242, y, 100, 1, y < 60 ? '#14224a' : y < 84 ? '#1d3060' : '#2c4478'); for (let k = 0; k < 4; k++) spike(g, 252 + k * 26, 108, 30 + (k * 17) % 22, 18, '#0c152c');
  for (let i = 0; i < 40; i++) px(g, 242 + ((i * 37 + at * (12 + (i % 3) * 6)) % 100), 28 + ((i * 53 + at * (18 + (i % 4) * 7)) % 80), 1, 1, '#ffffff');
  // one side hangs off its hinge, the other is only teeth of glass
  poly(g, [[242, 28], [258, 34], [262, 112], [242, 108]], '#d8ccb0'); poly(g, [[246, 36], [255, 40], [258, 70], [246, 66]], '#7fa4cc'); for (const [x, h] of [[300, 9], [312, 16], [326, 7], [336, 13]]) spike(g, x, 108, h, 7, '#a9c4e4', '#ffffff');
  px(g, 232, 110, 120, 5, '#efe6d2'); px(g, 232, 115, 120, 2, '#a89878'); const top = 107; for (let x = 262; x < 348; x++) px(g, x, top + (hash2(x >> 2, 2) < 0.5 ? 0 : 1), 1, 4, '#f5f8fc');
  for (const [x0, d] of [[238, 1], [346, -1]]) for (let y = 18; y < 128; y++) { const u = (y - 18) / 110, w = 10 + Math.sin(y * 0.22 + at * 4) * 2.4 + u * u * (14 + Math.sin(at * 2.6) * 8); px(g, d > 0 ? x0 - 8 : x0 - w + 8, y, w, 1, y % 7 < 3 ? '#4f6aa6' : '#435c94'); } px(g, 224, 15, 136, 3, '#94705a');
  lit(g, () => { poly(g, [[250, 108], [340, 108], [300, RH], [150, RH]], 'rgba(120,160,230,0.10)'); glow(g, 292, 70, 90, '110,150,230', 0.24); });
  for (let k = 0; k < 30; k++) { const u = (at * 0.35 + hash2(k, 7)) % 1; px(g, 300 - u * 170 - hash2(k, 8) * 40, 74 + u * 110 + Math.sin(at * 2 + k) * 4, 1 + (k % 2), 1, `rgba(240,246,255,${0.9 * (1 - u)})`); } // the snow has been coming in for days
  grade(g, 0.18);
}
function prints(g, s, at) { // outside, below the window, by the light from it
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x += 2) { const n = vnoise(x * 0.012, y * 0.03, 4) + y * 0.0016; px(g, x, y, 2, 1, n > 0.86 ? '#a9bbd6' : n > 0.6 ? '#93a7c6' : n > 0.4 ? '#7e93b4' : '#6a7fa2'); }
  poly(g, [[120, 0], [262, 0], [330, 120], [90, 120]], 'rgba(255,226,170,0.20)'); poly(g, [[120, 0], [262, 0], [250, 14], [130, 14]], '#4a3a34');
  const hoof = (x, y, z) => { for (const d of [-1, 1]) for (let j = 0; j < 30 * z; j++) { const u = j / (30 * z), w = 9 * z * Math.sqrt(Math.max(0.05, 1 - (u * 1.5 - 0.72) ** 2)), X = x + d * 8 * z + d * u * 2; px(g, X - w / 2, y + j, w, 1, u < 0.12 ? '#2b3856' : '#3d4c6e'); px(g, X + w / 2, y + j, 1, 1, '#c3d2e8'); } px(g, x - 15 * z, y + 30 * z, 30 * z, 1, '#c3d2e8'); };
  hoof(150, 26, 0.7); hoof(212, 48, 0.86); hoof(138, 86, 1.1); hoof(236, 124, 1.5); // coming this way, nearer and nearer the glass
  // a father's boot beside the last of them, for size
  px(g, 296, 144, 11, 20, '#4a5a7c'); px(g, 297, 168, 9, 9, '#4a5a7c'); px(g, 307, 144, 1, 33, '#c3d2e8');
  for (let i = 0; i < 90; i++) px(g, (i * 53 + at * 8) % RW, (i * 91 + at * (20 + (i % 4) * 8)) % RH, 1 + (i % 9 === 0), 1 + (i % 9 === 0), '#ffffff'); grade(g, 0.2);
}
function shoe(g, s, at) {
  for (let y = 0; y < RH; y++) px(g, 0, y, RW, 1, y < 60 ? '#111d40' : y < 110 ? '#182a56' : '#223a6c'); for (let i = 0; i < 60; i++) px(g, (i * 37 + at * (9 + (i % 3) * 6)) % RW, (i * 53 + at * (16 + (i % 4) * 7)) % 150, 1, 1, '#c9d6ec');
  px(g, 0, 150, RW, 10, '#efe6d2'); px(g, 0, 160, RW, 4, '#b8a888'); px(g, 0, 164, RW, 61, '#27375a'); for (let x = 0; x < RW; x++) { const h = 3 + vnoise(x * 0.05, 2, 6) * 9; px(g, x, 151 - h, 1, h, x % 5 ? '#eef3f8' : '#dfe8f4'); }
  // one small shoe, laces and all
  poly(g, [[134, 150], [134, 92], [184, 90], [192, 112], [244, 122], [262, 136], [262, 150]], '#8e3530'); poly(g, [[134, 150], [134, 142], [262, 142], [262, 150]], '#2a2022'); poly(g, [[140, 100], [178, 98], [186, 116], [224, 124], [190, 132], [140, 132]], '#a8443c'); poly(g, [[138, 96], [180, 94], [180, 88], [138, 90]], '#5e211e'); for (let k = 0; k < 4; k++) line(g, 186 + k * 11, 112 + k * 3, 194 + k * 11, 124 + k * 2, 2, '#f5f1ea'); disc(g, 190, 108, 4, '#f5f1ea'); disc(g, 190, 108, 2, '#8e3530');
  // and what was left in it
  const w = Math.sin(at * 1.2) * 0.6; for (let k = 26; k > 0; k--) disc(g, 158 + (26 - k) * 0.12, 76, k, k > 24 ? '#0f0c0c' : k > 18 ? '#241c1a' : k > 9 ? '#30261f' : '#3b2f25'); disc(g, 146, 72, 6, '#17110f'); disc(g, 170, 84, 5, '#17110f'); disc(g, 162, 62, 3, '#52402e'); for (const [x, y, a] of [[140, 58, -2], [166, 51, -1.4], [180, 66, -0.6]]) { line(g, x, y, x + Math.cos(a) * 13 + w, y + Math.sin(a) * 13, 2, '#8a9a5a'); disc(g, x + Math.cos(a) * 14 + w, y + Math.sin(a) * 14, 2, '#c0cc8a'); }
  px(g, 146, 90, 38, 6, '#8e3530'); lit(g, () => glow(g, 90, 60, 150, '120,160,240', 0.2)); grade(g, 0.1);
}
function watch(g, s, at) {
  const z = lerp(1, 1.12, ease(s / 5)); px(g, 0, 0, RW, RH, '#15111c'); g.save(); g.translate(200, 112); g.scale(z, z);
  poly(g, [[-200, 60], [-70, -36], [70, -36], [200, 60], [200, 120], [-200, 120]], '#8e2f2a'); poly(g, [[-84, -46], [84, -46], [96, 44], [-96, 44]], '#f5f1ea'); for (let k = 0; k < 90; k++) disc(g, -90 + hash2(k, 1) * 180, -46 + hash2(k, 2) * 90, 3 + (k % 4), k % 3 ? '#e6e0d4' : '#ffffff');
  px(g, -112, -20, 224, 38, '#3a2416'); px(g, -112, -20, 224, 3, '#5a3a24'); disc(g, 0, 0, 62, '#6e4f1c'); disc(g, 0, 0, 59, '#d4a84a'); disc(g, 0, 0, 53, '#8a6a22'); disc(g, 0, 0, 51, '#f7f1e0'); disc(g, 66, 0, 5, '#d4a84a');
  for (let k = 0; k < 60; k++) { const a = (k / 60) * Math.PI * 2, L = k % 5 ? 2 : 7; line(g, Math.sin(a) * (48 - L), -Math.cos(a) * (48 - L), Math.sin(a) * 48, -Math.cos(a) * 48, k % 5 ? 1 : 3, '#2b2433'); }
  line(g, 0, 0, Math.sin(2.094) * 27, -Math.cos(2.094) * 27, 5, '#2b2433'); line(g, 0, 0, 0, -42, 3, '#2b2433'); const sec = Math.floor(at) * 0.10472; line(g, -Math.sin(sec) * 9, Math.cos(sec) * 9, Math.sin(sec) * 44, -Math.cos(sec) * 44, 1, '#c4342e'); disc(g, 0, 0, 4, '#c4342e');
  disc(g, 0, 24, 6, '#3f7a4a'); poly(g, [[-7, 28], [0, 12], [7, 28]], '#3f7a4a'); px(g, -1, 28, 2, 4, '#6a4028'); poly(g, [[-40, -26], [-22, -40], [-4, -46], [-30, -8]], 'rgba(255,255,255,0.28)'); g.restore(); grade(g, 0.08);
}

export class FatherScene extends Scene {
  constructor(art) { super(FATHER_LINES, art); this.big = canvas(); }
  soft(shot) { return shot === 'man' || shot === 'santa'; }
  cue(l, i) { if (i === 0) music('peter', 2); if (l.shot === 'room' && this.lines[i - 1].shot !== 'room') { music('lair', 1.5); sfx('crash', 0.5); } if (l.shot === 'prints') { sfx('land', 1); this.shake = 0.2; } if (l.shot === 'watch') { sfx('click', 1); music('snowfall', 2); } if (l.shot === 'run' && this.lines[i - 1].shot !== 'run') { sfx('dash', 1); music('overworld', 1); } }
  paint(g, s, at, l) {
    if (l.shot === 'room') return room(g, s, at); if (l.shot === 'prints') return prints(g, s, at); if (l.shot === 'shoe') return shoe(g, s, at); if (l.shot === 'watch') return watch(g, s, at); if (l.shot === 'run') return this.run(g, s, at);
    const slow = ease(s / 9), cam = { wide: [lerp(196, 178, slow), 128, lerp(1.15, 1.45, slow)], santa: [ST.x - 14, 154, lerp(2.2, 2.5, slow)], man: [CR.x + 18, 160, lerp(2.4, 2.8, slow)] }[l.shot], b = this.big.getContext('2d'); b.imageSmoothingEnabled = false; b.globalAlpha = 1; this.cave(b, s, at, l);
    const z = cam[2], w = RW / z, h = RH / z, x = Math.max(0, Math.min(RW - w, cam[0] - w / 2)), y = Math.max(0, Math.min(RH - h, cam[1] - h / 2)); g.drawImage(this.big, x, y, w, h, 0, 0, RW, RH);
  }
  cave(g, s, at, l) {
    caveBack(g, at); g.drawImage(kit().many, 0, 0); shaft(g, at, 1.3); lit(g, () => glow(g, 178, CR.y - 24, 130, '255,196,120', 0.24));
    floorShadow(g, CR.x + 4, CR.y + 2, 16); const sob = l.shot === 'man' ? Math.round(Math.max(0, Math.sin(at * 5.2)) * 0.9) : 0; drawFather(g, CR.x + 4, CR.y + 3 + sob, at, 1, 1);
    g.save(); g.beginPath(); g.rect(0, 0, CR.x + 38, RH); g.rect(CR.x + 55, 0, RW, RH); g.clip(); drawGifts(g, CR.x + 46, CR.y + 6, at, 3); g.restore(); const hx = CR.x + 18, hy = CR.y - 10 + sob; disc(g, hx, hy, 5, '#3a2014'); disc(g, hx, hy, 4, '#8a5a30'); px(g, hx - 3, hy - 5, 2, 4, '#c99a5a'); px(g, hx + 1, hy - 5, 2, 4, '#c99a5a'); // the glove, on his hand
    // (Santa has come over, and put himself between him and the draught)
    const st = this.art.suits.classic.set, br = Math.sin(at * 2.2) > 0.6 ? -1 : 0, sx = ST.x - 6, sy = ST.y; floorShadow(g, sx, sy, 9); g.drawImage(st.left[1], sx - 12, sy - 35 + br);
    front(g); grade(g, 0.08); g.fillStyle = 'rgba(255,190,120,0.06)'; g.fillRect(0, 0, RW, RH);
  }
  run(g, s, at) {
    const off = at * 150; for (let y = 0; y < 150; y++) px(g, 0, y, RW, 1, y < 50 ? '#0b142e' : y < 90 ? '#13214a' : y < 124 ? '#1d3264' : '#2c4884'); for (let k = 0; k < 70; k++) px(g, hash2(k, 1) * RW, hash2(k, 2) * 120, 1, 1, Math.sin(at * 2 + k) > 0 ? '#ffffff' : '#8fa4cc');
    const trees = (sp, n, y, h, c) => { for (let k = 0; k < n; k++) { const x = (((k * (RW + 90)) / n + hash2(k, h) * 24 - off * sp) % (RW + 90) + RW + 90) % (RW + 90) - 45; for (let i = 0; i < h + (k * 13) % 26; i++) { const w = Math.max(1, i * 0.26 * (0.7 + (i % 11) / 24)); px(g, x - w, y - (h + (k * 13) % 26) + i, w * 2, 1, c); } } };
    trees(0.12, 16, 158, 44, '#152346'); trees(0.3, 12, 166, 66, '#0f1a36'); for (let y = 158; y < RH; y++) for (let x = 0; x < RW; x += 2) { const n = vnoise((x + off) * 0.02, y * 0.09, 14); px(g, x, y, 2, 1, y < 160 ? '#dfe9f6' : n > 0.62 ? '#a9bad4' : n > 0.36 ? '#97a9c6' : '#8598b8'); }
    const st = this.art.suits.classic.set, X = 178 + Math.sin(at * 1.7) * 6, Y = 200 - Math.abs(Math.sin(at * 13)) * 5; floorShadow(g, X, 200, 12); g.save(); g.translate(X, Y); g.scale(1.7, 1.7); g.drawImage(st.right[Math.floor(at * 13) % 4], -12, -35); g.restore(); for (let k = 0; k < 16; k++) { const u = (at * 2 + k / 16) % 1; disc(g, X - 14 - u * 70, 200 - Math.sin(u * 3.1) * (8 + (k % 5) * 3), 1 + Math.round((1 - u) * 2), '#e6eef8'); }
    trees(1.15, 5, RH + 30, 150, '#070d1e'); for (let i = 0; i < 130; i++) { const x = ((i * 53 - at * (150 + (i % 5) * 30)) % RW + RW) % RW; px(g, x, (i * 91 + at * (30 + (i % 4) * 12)) % RH, i % 6 ? 2 : 4, 1, '#ffffff'); } grade(g, 0.06);
  }
}

/* ================================================================== the sleigh ride */
const HIDE = ['#8a5a3a', '#9a6844', '#7c4f34', '#94603c'];
// one reindeer from the side, running on whatever is there. ph: where in the gallop; a: how it is tilted
export function deer(g, x, y, ph, a, k, z = 1, glow2) {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); g.scale(z, z); const c = HIDE[k % 4], d = '#4e3222', b = Math.sin(ph) * 1.2;
  for (const [lx, o, near] of [[-6, 0.4, 0], [6, 2.2, 0], [-5, 0, 1], [7, 1.8, 1]]) { const w = Math.sin(ph + o), kx = lx + w * 5, ky = 6 + b; line(g, lx, 1 + b, kx, ky, 2, near ? c : d); line(g, kx, ky, kx + (w > 0 ? 3 : -4), ky + 5 - Math.max(0, w) * 2, 1, near ? d : '#33211a'); }
  px(g, -9, -4 + b, 18, 7, c); px(g, -8, -5 + b, 15, 1, '#b98a62'); px(g, -6, 2 + b, 13, 1, '#d8c0a0'); px(g, -11, -5 + b, 3, 3, '#e8dcc4'); line(g, 8, -3 + b, 12, -10 + b, 4, c); px(g, 11, -14 + b, 7, 5, c); px(g, 16, -12 + b, 3, 3, d); px(g, 14, -13 + b, 1, 1, '#120c14'); px(g, 9, -10 + b, 3, 6, '#c4342e'); px(g, 10, -5 + b, 2, 2, '#ffd36b');
  const h = glow2 || '#d8c8a0'; line(g, 12, -14 + b, 8, -20 + b, 1, h); line(g, 8, -20 + b, 10, -24 + b, 1, h); line(g, 9, -18 + b, 5, -19 + b, 1, h); line(g, 14, -14 + b, 14, -21 + b, 1, h); line(g, 14, -19 + b, 18, -22 + b, 1, h); g.restore();
}
// the whole team and the sleigh, along a path: P(u) gives [x, y] for u behind the leader, in px
function team(g, art, P, at, o = {}) {
  const V = valleyArt(), z = o.z || 1, gap = 27 * z, at2 = (d) => { const a = P(d - 3), b = P(d + 3); return [...P(d), Math.atan2(a[1] - b[1], a[0] - b[0])]; };
  const [sx, sy, sa] = at2(gap * 4 + 34 * z), lead = [], F = at * (o.gallop ?? 15);
  for (let k = 0; k < 4; k++) lead.push(at2(k * gap)); let pr = [sx + Math.cos(sa) * 38 * z, sy + Math.sin(sa) * 38 * z - 8 * z]; for (const k of [3, 2, 1, 0]) { const q = lead[k]; line(g, pr[0], pr[1], q[0], q[1] - 4 * z, 1, '#e0b04a'); pr = [q[0], q[1] - 4 * z]; }
  for (let k = 3; k >= 0; k--) { const [x, y, a] = lead[k]; deer(g, x + 5 * z, y - 7 * z, F + k * 1.3 + 1, a, k * 2 + 1, z * 0.92, o.antlers); deer(g, x, y, F + k * 1.3, a, k * 2, z, o.antlers); }
  g.save(); g.translate(sx, sy); g.rotate(sa); g.scale(z, z); const j = o.rattle ? Math.sin(at * 23) * 1.2 : 0; g.drawImage(V.sleigh.img, -48, -50 + j); const st = art.suits.classic.set.right[0]; if (!o.empty) { g.drawImage(st, 0, 0, st.width, 24, -6, -62 + j * 0.6, st.width, 24); line(g, 8, -44, 34, -44, 1, '#3a2416'); } g.restore(); return [sx, sy, sa];
}
const sky = (g, tones) => { const n = tones.length - 1; for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x += 2) { const v = (y / RH) * n, i = Math.floor(v), d = v - i > ((x / 2 + y) % 2 ? 0.64 : 0.36) ? 1 : 0; px(g, x, y, 2, 1, tones[Math.min(n, i + d)]); } };
const skies = {}; const skyOf = (k, tones) => { if (!skies[k]) { const c = canvas(); sky(c.getContext('2d'), tones); skies[k] = c; } return skies[k]; };
const stars = (g, at, n, dx = 0) => { for (let k = 0; k < n; k++) { const x = ((hash2(k, 1) * RW - at * dx * (0.4 + hash2(k, 4))) % RW + RW) % RW; px(g, x, hash2(k, 2) * RH * 0.8, k % 13 ? 1 : 2, 1, Math.sin(at * 2 + k * 1.7) > -0.2 ? '#ffffff' : '#7f93c0'); } };
const flakes = (g, at, n, vx, vy) => { for (let i = 0; i < n; i++) { const x = ((i * 53 + at * vx * (0.7 + (i % 5) * 0.15)) % RW + RW) % RW, y = ((i * 91 + at * vy * (0.7 + (i % 4) * 0.2)) % RH + RH) % RH; px(g, x, y, Math.abs(vx) > 120 ? 4 : i % 8 ? 1 : 2, i % 8 ? 1 : 2, i % 3 ? '#c9d6ec' : '#ffffff'); } };
// a mountain: lit on one side, dark on the other, snow down to a ragged line
function peak(g, x, y, w, h, seed, c = ['#22305a', '#32467a', '#dfe9f6', '#a9bbdc']) { for (let i = 0; i < h; i++) { const u = i / h, l = w * u * (0.92 + vnoise(i * 0.09, seed, 3) * 0.24), r = w * u * (0.92 + vnoise(i * 0.09, seed + 9, 3) * 0.24), mid = Math.sin(i * 0.11 + seed) * 5 * u + vnoise(i * 0.3, seed, 6) * 6 * u, sn = u < 0.5 + vnoise(i * 0.7, seed, 2) * 0.12; px(g, x - l, y - h + i, l + mid, 1, sn ? c[2] : c[1]); px(g, x + mid, y - h + i, r - mid, 1, sn && hash2(i >> 1, seed) < 0.8 ? c[3] : c[0]); if (!sn) for (let k = 0; k < 5; k++) if (hash2(i >> 2, k + seed) < 0.13) px(g, x - l + (l + r) * hash2(k, (i >> 2) + seed), y - h + i, 3 + (k % 3), 1, c[3]); } }

export class SleighScene extends Scene {
  constructor(art) { super(SLEIGH_LINES, art); this.off = canvas(); }
  soft(shot) { return /^g/.test(shot) || shot === 'swirl' || shot === 'landed'; }
  cue(l, i) {
    const s = l.shot; if (i === 0) { music('overworld', 1); sfx('crash', 0.3); sfx('bell', 0.6); } if (s === 'hold') music('lair', 2); if (s === 'swirl') sfx('magic', 0.8); if (s === 'gcave') sfx('howl', 0.4); if (s === 'geyes') { sfx('roar', 0.5); this.shake = 0.25; } if (s === 'gpeaks') sfx('spell', 0.7);
    if (s === 'north') { sfx('level', 0.8); music('sleigh', 0.4); this.shake = 0.3; } if (s === 'climb' || (s === 'loop' && this.lines[i - 1].shot !== 'loop')) { sfx('bell', 0.8); sfx('chain', 0.6); sfx('dash', 1); } if (s === 'aurora') sfx('finale', 0.5); if (s === 'peaks') music('valley', 3); if (s === 'landed') { sfx('land', 1.4); sfx('bell', 0.4); this.shake = 0.2; }
  }
  paint(g, s, at, l) { this[{ yard: 'yard', hold: 'hold', north: 'yard2', climb: 'climb', loop: 'loop', aurora: 'aurora', peaks: 'peaks', land: 'land', landed: 'landed' }[l.shot] || 'globe'](g, s, at, l); }
  yard(g, s, at, l, go = 0) {
    g.drawImage(skyOf('yard', ['#0a1230', '#122050', '#1d3272', '#33508c']), 0, 0); stars(g, at, 60); peak(g, 60, 168, 90, 70, 3, ['#16224a', '#1c2b58', '#8fa4cc', '#6a80b0']); peak(g, 330, 168, 120, 92, 8, ['#16224a', '#1c2b58', '#8fa4cc', '#6a80b0']);
    for (let y = 160; y < RH; y++) for (let x = 0; x < RW; x += 2) { const n = vnoise(x * 0.02, y * 0.09, 14); px(g, x, y, 2, 1, y < 162 ? '#eef4fb' : n > 0.6 ? '#b4c4dc' : '#a0b2ce'); }
    // the workshop's end wall and its big doors, thrown open on the light
    poly(g, [[-10, 168], [-10, 40], [44, 6], [104, 44], [104, 168]], '#6a4630'); for (let y = 44; y < 168; y += 7) px(g, 0, y, 104, 1, '#523420'); poly(g, [[-20, 42], [44, 0], [116, 46], [108, 52], [44, 12], [-20, 54]], '#e6eef8'); px(g, 12, 82, 74, 86, '#ffcf80'); px(g, 12, 82, 74, 4, '#3a2416'); px(g, 88, 84, 22, 84, '#b8322c'); line(g, 90, 88, 108, 164, 2, '#e0b04a'); lit(g, () => { glow(g, 50, 130, 130, '255,180,90', 0.5); poly(g, [[12, 168], [86, 168], [190, RH], [0, RH]], 'rgba(255,190,110,0.28)'); });
    const x0 = 292 + go * 300, y0 = 190 - go * go * 160; team(g, this.art, (d) => [x0 - d, y0 + (go ? go * d * 0.35 : 0)], at, { gallop: go ? 17 : 3 + Math.sin(at * 2), z: 1.15 }); if (!go) for (let k = 0; k < 8; k++) { const u = (at * 0.5 + k / 8) % 1; disc(g, 172 + k * 17 + u * 9, 168 - u * 16, 2, `rgba(240,246,255,${0.5 * (1 - u)})`); } flakes(g, at, 90, -14, 26); grade(g, 0.04);
  }
  yard2(g, s, at, l) { this.yard(g, s, at, l, ease(s / 2.2)); }
  hold(g, s, at) { // close on the seat of the sleigh: the globe in both hands
    g.drawImage(skyOf('yard', []), 0, 0); stars(g, at, 40); flakes(g, at, 60, -10, 22); poly(g, [[0, RH], [0, 150], [60, 134], [130, 170], [300, 176], [400, 130], [400, RH]], '#7c1f1e'); poly(g, [[0, 158], [60, 142], [130, 178], [300, 184], [400, 138], [400, 146], [300, 194], [128, 188], [58, 152], [0, 168]], '#e0b04a');
    const st = this.art.suits.classic.set.down[1], z = lerp(4.2, 4.6, ease(s / 7)), br = Math.sin(at * 1.6); g.save(); g.translate(200, 206 + br); g.scale(z, z); g.drawImage(st, -st.width / 2, -36); px(g, -4.4, -25.6, 3, 1.4, '#e8b892'); px(g, 1.4, -25.6, 3, 1.4, '#e8b892'); g.restore();
    const X = 200, Y = 172 + br; poly(g, [[150, 214], [176, 176], [190, 186], [168, RH], [140, RH]], '#c4524a'); poly(g, [[250, 214], [224, 176], [210, 186], [232, RH], [260, RH]], '#963a35'); this.ball(g, X, Y, 27, at, 'snow'); px(g, X - 30, Y + 8, 12, 16, '#25232a'); px(g, X + 18, Y + 8, 12, 16, '#25232a'); lit(g, () => glow(g, X, Y, 90, '150,200,255', 0.3 + 0.08 * Math.sin(at * 3))); grade(g, 0.12);
  }
  ball(g, x, y, r, at, what, u = 0) {
    px(g, x - r * 0.8, y + r * 0.78, r * 1.6, r * 0.42, '#5a3a24'); px(g, x - r * 0.95, y + r * 1.12, r * 1.9, r * 0.22, '#7a5234'); px(g, x - r * 0.8, y + r * 0.8, r * 1.6, 2, '#e0b04a'); disc(g, x, y, r + 1, '#dcecff'); disc(g, x, y, r, '#0e1a3c');
    g.save(); g.beginPath(); g.arc(x, y, r - 0.5, 0, 7); g.clip(); this.inside(g, x, y, r, at, what, u); g.restore();
    for (let k = 0; k < 26; k++) { const a = 3.5 + k * 0.045; px(g, x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, Math.max(1, r * 0.05), Math.max(1, r * 0.05), 'rgba(255,255,255,0.8)'); } g.globalAlpha = 0.14; disc(g, x - r * 0.3, y - r * 0.3, Math.round(r * 0.4), '#ffffff'); g.globalAlpha = 1;
  }
  inside(g, x, y, r, at, what, u) {
    for (let k = -Math.ceil(r); k <= r; k++) px(g, x - r, y + k, r * 2, 1, k < -r * 0.3 ? '#101d44' : k < r * 0.3 ? '#1a2e60' : '#2a4684'); const G = y + r * 0.56;
    if (what === 'peaks') { const S = r / 100; for (const [dx, w, h, q] of [[-74, 44, 74, 1], [72, 46, 80, 2], [-100, 40, 52, 4], [104, 40, 56, 5]]) peak(g, x + dx * S, G + 6, w * S, h * S * u, q); for (const [dx, w, h, q] of [[-30, 40, 128, 11], [34, 42, 138, 14]]) peak(g, x + dx * S, G + 8, w * S, h * S * u, q); }
    if (what === 'tree' || what === 'cave') { const im = valleyArt().tree.img, h = r * 1.72 * u, w = (im.width / im.height) * h, X = x - w * (360 / 760); g.globalAlpha = Math.min(1, u * 1.4); g.drawImage(im, X, G + r * 0.12 - h * (612 / 640), w, h); g.globalAlpha = 1; if (what === 'cave') { const on = Math.sin(at * 0.9) > -0.93 ? 1 : 0, q = r * 0.02; lit(g, () => glow(g, x, G - r * 0.02, r * 0.34, '255,40,20', 0.5)); px(g, x - q * 3, G + r * 0.0, q * 1.7, q * 1.2 * on, '#ff4a2a'); px(g, x + q * 1.4, G + r * 0.0, q * 1.7, q * 1.2 * on, '#ff4a2a'); } }
    px(g, x - r, G + r * 0.12, r * 2, r, '#dfe9f6'); px(g, x - r, G + r * 0.12, r * 2, 1, '#ffffff'); const wild = what === 'swirl' ? 1 : 1 - u; for (let k = 0; k < 150; k++) { const a = at * (0.5 + wild * 3.4) + k * 2.4, d = r * (0.12 + hash2(k, 3) * 0.86), fy = (hash2(k, 5) * 2 + at * 0.24) % 2 - 1; px(g, x + Math.cos(a) * d, y + lerp(fy * r, Math.sin(a) * d * 0.8, wild), r > 60 ? 2 : 1, r > 60 ? 2 : 1, k % 4 ? '#ffffff' : '#bfe0ff'); }
  }
  globe(g, s, at, l) {
    const eyes = l.shot === 'geyes'; g.drawImage(skyOf('yard', []), 0, 0); g.fillStyle = 'rgba(4,6,20,0.62)'; g.fillRect(0, 0, RW, RH); const r = l.shot === 'swirl' ? lerp(60, 92, ease(s / 3)) : 96;
    if (eyes) { const z = lerp(1, 6.4, ease(s / 3.4)), b = this.off.getContext('2d'); b.imageSmoothingEnabled = false; b.fillStyle = '#04060e'; b.fillRect(0, 0, RW, RH); this.ball(b, 200, 104, 96, at, 'cave', 1); const w = RW / z, h = RH / z; g.drawImage(this.off, 200 - w / 2, lerp(RH / 2, 158, ease(s / 2)) - h / 2, w, h, 0, 0, RW, RH);
      const a = ease(seg(s, 2.2, 3.6)); if (a > 0) { g.globalAlpha = a; px(g, 0, 0, RW, RH, '#050308'); const k = 1 + s * 0.015, lid = Math.sin(at * 0.7) > -0.96 ? 1 : 0.1; for (const d of [-1, 1]) { const X = 200 + d * 72 * k, Y = 112; lit(g, () => glow(g, X, Y, 90, '255,50,20', 0.55)); for (let q = -15 * lid; q <= 15 * lid; q++) { const w2 = 38 * Math.sqrt(Math.max(0, 1 - (q / 16) ** 2)); px(g, X - w2, Y + q, w2 * 2, 1, Math.abs(q) > 11 ? '#8a1408' : Math.abs(q) > 6 ? '#e03a18' : '#ff7a3a'); } px(g, X - 4, Y - 13 * lid, 8, 26 * lid, '#120404'); px(g, X - 14, Y - 8 * lid, 5, 4 * lid, '#ffe0b0'); } g.globalAlpha = 1; } return; }
    this.ball(g, 200, 104, r, at, l.shot === 'swirl' ? 'swirl' : l.shot === 'gtree' ? 'tree' : l.shot === 'gcave' ? 'cave' : 'peaks', l.shot === 'gtree' || l.shot === 'gpeaks' ? ease(s / 2.4) : 1); lit(g, () => glow(g, 200, 104, 180, l.shot === 'gcave' ? '255,120,90' : '140,190,255', 0.22)); px(g, 86, 160, 26, 44, '#25232a'); px(g, 288, 160, 26, 44, '#25232a'); poly(g, [[60, RH], [86, 196], [114, 204], [104, RH]], '#c4524a'); poly(g, [[340, RH], [314, 196], [286, 204], [296, RH]], '#963a35');
  }
  spill(g, x, y, at) { for (let k = 0; k < 14; k++) { const u = (at * 0.9 + k / 14) % 1; px(g, x - 30 - u * 120, y - 10 + Math.sin(u * 5 + k) * 10 + u * 22, 2, 2, k % 3 ? '#ffe9a0' : '#ffffff'); } }
  climb(g, s, at) {
    g.drawImage(skyOf('fly', ['#050a20', '#0a1436', '#132456', '#20407c']), 0, 0); stars(g, at, 110, 40); disc(g, 330, 44, 20, '#f6f0d8'); disc(g, 324, 40, 4, '#e0d8bc'); disc(g, 338, 50, 3, '#e0d8bc'); lit(g, () => glow(g, 330, 44, 80, '255,246,214', 0.3));
    const u = s * 0.42, top = 190 + u * 40; for (let x = 0; x < RW; x += 2) { const n = vnoise((x + at * 34) * 0.02, 3, 4) * 34; px(g, x, top - n, 2, RH, '#0c1630'); px(g, x, top - n, 2, 2, '#7f93bc'); } for (let k = 0; k < 9; k++) { const x = ((k * 61 - at * 34) % 520 + 520) % 520 - 60; px(g, x, top + 4, 3, 3, '#ffcf80'); lit(g, () => glow(g, x + 1, top + 5, 12, '255,190,100', 0.5)); }
    const P = (d) => [250 + Math.sin(at * 0.7) * 16 - d * 0.94, 92 + Math.sin(at * 2.1 - d * 0.016) * 15 + d * 0.32]; const [x, y] = team(g, this.art, P, at, { rattle: 1 }); this.spill(g, x, y, at); flakes(g, at, 70, -230, 30); grade(g, 0.02);
  }
  loop(g, s, at) { // all the way over, with the presents staying where presents tend to
    g.drawImage(skyOf('fly', []), 0, 0); stars(g, at, 120, 70); for (let k = 0; k < 7; k++) { const x = ((k * 90 - at * 60) % 560 + 560) % 560 - 80, y = 190 + (k * 29) % 30; for (let q = 0; q < 5; q++) disc(g, x + q * 13, y - Math.sin(q * 0.8) * 7, 12, q % 2 ? '#3a5490' : '#46629e'); }
    const R = 62, cx = 200, cy = 108, w = -at * 2.0, P = (d) => { const a = w + d / R; return [cx + Math.cos(a) * R * 1.5, cy + Math.sin(a) * R]; }; team(g, this.art, P, at, { rattle: 1, z: 0.86 });
    for (let k = 0; k < 6; k++) { const t0 = (at * 0.55 + k / 6) % 1, a = k * 1.05 + 0.3, X = cx + Math.cos(a) * (14 + t0 * 60), Y = 24 + t0 * 200 - Math.sin(t0 * 3.1) * 40, im = valleyArt().wrapped[k % 4].img; g.save(); g.translate(X, Y); g.rotate(at * 4 + k); g.scale(0.62, 0.62); g.drawImage(im, -20, -22); g.restore(); } flakes(g, at, 60, -260, 60);
  }
  aurora(g, s, at) {
    g.drawImage(skyOf('aur', ['#040818', '#071230', '#0b2044', '#0e3050']), 0, 0); stars(g, at, 130, 26); const rise = lerp(60, -30, ease(s / 5)); lit(g, () => { for (let b = 0; b < 4; b++) for (let x = 0; x < RW; x += 3) { const n = Math.sin((x + at * 34 * (b % 2 ? 1 : -0.7)) * 0.017 + b * 2) * 24 + Math.sin((x - at * 22) * 0.041 + b) * 10, h = 52 + 26 * Math.sin(x * 0.05 + at * 1.4 + b), y = 96 + b * 26 + n + rise; const q = g.createLinearGradient(0, y - h, 0, y); const c = b === 2 ? '150,110,255' : b === 3 ? '90,220,255' : '70,255,170'; q.addColorStop(0, `rgba(${c},0)`); q.addColorStop(0.8, `rgba(${c},0.30)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x, y - h, 3, h); } });
    const P = (d) => [lerp(210, 300, ease(s / 5)) - d * 0.9, lerp(150, 58, ease(s / 5)) + d * 0.42 + Math.sin(at * 2 - d * 0.02) * 7], [x, y] = team(g, this.art, P, at, { antlers: s > 1.6 ? '#8dffc0' : undefined }); for (let k = 0; k < 40; k++) { const u = (at * 0.6 + k / 40) % 1; px(g, x + 130 - u * 260, y - 46 + u * 92 + Math.sin(u * 9 + k) * 9, 2, 2, `rgba(${k % 3 ? '125,255,190' : '200,170,255'},${1 - u})`); } this.spill(g, x, y, at);
  }
  range(g, at, dx) { g.drawImage(skyOf('dawn', ['#070d26', '#0d1a40', '#1a3062', '#3c5a8e', '#7a90b4']), 0, 0); stars(g, at, 60); for (const [x, w, h, q] of [[20, 90, 82, 3], [110, 80, 66, 4], [300, 90, 74, 5], [390, 96, 88, 6]]) peak(g, x + dx * 0.4, 176, w, h, q, ['#1c2c56', '#273a6a', '#8fa6d0', '#6a82b2']); for (const [x, w, h, q] of [[132, 104, 178, 12], [272, 110, 190, 17]]) peak(g, x + dx, 206, w, h, q, ['#141d3a', '#1e2b52', '#dfe9f6', '#9fb2d6']); }
  peaks(g, s, at) {
    this.range(g, at, 0); poly(g, [[150, 206], [200, 132], [252, 206]], '#0a1024'); for (let y = 150; y < RH; y++) { const u = (y - 150) / 75; px(g, 200 - 14 - u * 120, y, 28 + u * 240, 1, `rgba(6,8,20,${0.4 + u * 0.55})`); } for (let k = 0; k < 40; k++) { const x = (k * 47 + at * 7) % 460 - 30, y = 176 + (k * 13) % 44; g.globalAlpha = 0.07; disc(g, x, y, 15 + (k % 4) * 4, '#a9bbdc'); } g.globalAlpha = 1;
    const u = ease(s / 6), z = lerp(0.62, 0.36, u); team(g, this.art, (d) => [lerp(120, 214, u) - d * 0.86, lerp(44, 116, u) - d * 0.34 + Math.sin(at * 2 - d * 0.03) * 3], at, { z }); flakes(g, at, 80, -40, 40); grade(g, 0.06);
  }
  floor(g, at) { // the bottom of it: two dark walls, deep snow, and a strip of sky a long way up
    g.drawImage(skyOf('deep', ['#1b2c58', '#101b3c', '#0a1228', '#0c1530']), 0, 0); for (let y = 0; y < 180; y++) { const u = y / 180, l = 118 * (1 - u * 0.35) + vnoise(y * 0.05, 2, 3) * 26, r = 112 * (1 - u * 0.3) + vnoise(y * 0.05, 7, 3) * 26; px(g, 0, y, l, 1, vnoise(y * 0.12, 1, 5) > 0.5 ? '#0b1226' : '#0e1730'); px(g, RW - r, y, r, 1, vnoise(y * 0.12, 4, 5) > 0.5 ? '#0b1226' : '#0e1730'); px(g, l - 3, y, 3, 1, '#2c3d66'); px(g, RW - r, y, 3, 1, '#2c3d66'); }
    const T = valleyArt().tree.img; g.globalAlpha = 0.5; g.drawImage(T, 250, 84, 90, 76); g.globalAlpha = 1; for (let y = 158; y < RH; y++) for (let x = 0; x < RW; x += 2) { const n = vnoise(x * 0.018, y * 0.08, 14); if (y < 162 + vnoise(x * 0.03, 1, 2) * 8) continue; px(g, x, y, 2, 1, n > 0.6 ? '#7488b0' : n > 0.36 ? '#64789f' : '#566a92'); }
  }
  land(g, s, at) { this.floor(g, at); const u = ease(s / 4.4); team(g, this.art, (d) => [lerp(90, 262, u) - d, lerp(20, 184, u * u * 0.6 + u * 0.4) - d * 0.5 * (1 - u)], at, { z: 1, gallop: lerp(15, 6, u) }); flakes(g, at, 80, 0, 18); grade(g, 0.1); }
  landed(g, s, at) { // it is deeper than it looked
    this.floor(g, at); const k = ease(s / 0.5), sink = 15 * k, b = this.off.getContext('2d'); b.clearRect(0, 0, RW, RH); team(b, this.art, (d) => [262 - d, 184 + sink], at, { gallop: 0 }); g.drawImage(this.off, 0, 0, RW, 190, 0, 0, RW, 190); for (let x = 40; x < 330; x += 2) px(g, x, 187 - Math.max(0, Math.sin((x - 40) / 92)) * 5 - vnoise(x * 0.12, 2, 3) * 4, 2, 9, '#a9bbdc'); for (let i = 0; i < 70; i++) { const t = s * 1.1 - hash2(i, 6) * 0.2, a = -0.3 - hash2(i, 3) * 2.5, v = 50 + hash2(i, 4) * 90; if (t > 0 && t < 1.7) px(g, 50 + hash2(i, 5) * 270 + Math.cos(a) * v * t, 186 + Math.sin(a) * v * t + 90 * t * t, 2, 2, '#e6eef8'); } flakes(g, at, 60, 0, 16); grade(g, 0.12);
  }
}

export { team, skyOf, stars, flakes, peak };
