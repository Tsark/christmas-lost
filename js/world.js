// The overworld. A central clearing (hub) with winding trails out to the workshop,
// the ice cave and six boss arenas. Each trail passes a place of interest; rivers
// ring the hub (crossed by bridges), lakes freeze over, and raised ground forms cliffs.
import { rng, hash2, fbm, vnoise, col } from './util.js';
import * as P from './props.js';
import { familyType } from './mobs.js';

// the six guardian roads were tripled in length (2026-12-21), so the world is about four times the area
export const WW = 13840, WH = 11920, C = 8, CHUNK = 256, FACE = 34;
const EDGE = 220; // the wall of thick forest at the edge of the world
const AREA = (WW * WH) / (7040 * 5632); // how much bigger than the original world
const GW = WW / C + 1, GH = WH / C + 1;

class Field {
  constructor() { this.a = new Int8Array(GW * GH).fill(-127); } // values -1..1 stored as -127..127
  stamp(x, y, r, soft) {
    const R2 = r + soft, a = this.a;
    const gx0 = Math.max(0, Math.floor((x - R2) / C)), gx1 = Math.min(GW - 1, Math.ceil((x + R2) / C));
    const gy0 = Math.max(0, Math.floor((y - R2) / C)), gy1 = Math.min(GH - 1, Math.ceil((y + R2) / C));
    for (let gy = gy0; gy <= gy1; gy++)
      for (let gx = gx0; gx <= gx1; gx++) {
        const dx = gx * C - x, dy = gy * C - y;
        let v = (r - Math.sqrt(dx * dx + dy * dy)) / soft;
        if (v > 1) v = 1;
        if (v <= -1) continue;
        const q = Math.round(v * 127), i = gy * GW + gx;
        if (q > a[i]) a[i] = q;
      }
  }
  path(pts, rf, soft) { pts.forEach((p, i) => this.stamp(p[0], p[1], typeof rf === 'function' ? rf(i) : rf, soft)); }
  sample(x, y) {
    const fx = x / C, fy = y / C, gx = Math.floor(fx), gy = Math.floor(fy);
    if (gx < 0 || gy < 0 || gx >= GW - 1 || gy >= GH - 1) return -1;
    const tx = fx - gx, ty = fy - gy, i = gy * GW + gx, a = this.a;
    const top = a[i] + (a[i + 1] - a[i]) * tx, bot = a[i + GW] + (a[i + GW + 1] - a[i + GW]) * tx;
    return (top + (bot - top) * ty) / 127;
  }
}

function smooth(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const clamp01 = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
const DESTS = [
  { id: 'laptop', name: 'The Laptop', ang: -90, dist: 5250, r: 230, boss: true, pois: [['tower', "Watchman's Tower"], ['ruins', 'Frostfall Ruins'], ['runes', 'The Whispering Stones']] },
  { id: 'cave', name: 'The Ice Cave', ang: -42, dist: 2050, r: 250, pois: [['runes', 'The Old Stones']] },
  { id: 'mirror', name: 'The Mirror', ang: -130, dist: 5400, r: 230, boss: true, pois: [['igloos', 'Igloo Hamlet'], ['lake', 'Mirror Lake'], ['cavern', 'The Glittering Cavern']] },
  { id: 'phone', name: 'The Smart Phone', ang: -172, dist: 5850, r: 230, boss: true, pois: [['fallen', 'The Fallen Giants'], ['village', 'Pinecone Hollow'], ['shrine', 'Shrine of the North Wind']] },
  { id: 'workshop', name: "Santa's Workshop", ang: 142, dist: 1900, r: 230, pois: [['village', 'Hollyberry Village']] },
  { id: 'chocolate', name: 'The Chocolate', ang: 95, dist: 5250, r: 230, boss: true, pois: [['chapel', 'Bellhollow Chapel'], ['camp', 'Timberline Camp'], ['runes', 'The Ember Ring']] },
  { id: 'money', name: 'The Money', ang: 45, dist: 5700, r: 230, boss: true, pois: [['falls', 'The Frozen Falls'], ['mine', 'Glimmer Mine'], ['shrine', 'The Aurora Altar']] },
  { id: 'sportscar', name: 'The Sportscar', ang: 5, dist: 6150, r: 290, boss: true, pois: [['cavern', 'The Howling Cavern'], ['sleigh', 'The Crashed Sleigh'], ['village', 'Lantern Row']] },
];
// Lore. None of it explains anything: it is what the people who live here leave lying about.
// Threads that come back from place to place: distances counted in songs; the lantern-keepers
// ("light one, leave one", and little Marit, who lights the first lantern); the Long Table at
// Bellhollow, where one chair always waits with a ribbon on it; the Quiet Hour, when grandmothers
// tell stories; the Post-owls; Comet's line of reindeer; the Thaw Feast; the northern lights called
// the Grandmothers' road; prices in cookies; and children's names scratched into everything.

// what is carved into the waystones along the long roads
const VERSES = [
  ['Runes glow on a weathered waystone:', '"Bellhollow, four songs\' walk. Hollyberry, nine. Sing slowly if the snow is deep."'],
  ['A road-blessing is carved deep into the stone, worn smooth by mittened hands:', '"Light one, leave one."'],
  ['Old runes, and below them, scratched small and crooked:', '"I CAN REACH THE TOP ONE NOW. - Wim, 7 winters"'],
  ['Runes glow on a weathered waystone:', '"Road of the Grandmothers. If you are lost, look up."'],
  ['A herder\'s mark is cut into the stone:', '"Comet\'s line rests here. Moss for the reindeer. Leave the lichen for spring."'],
  ['Tally marks cover the stone, hundreds of them, four lines and a slash, crossing and re-crossing.', 'Someone has been counting their journeys home for a very long time.'],
  ['Runes glow on a weathered waystone:', '"The Post-owls rest here. Leave a crust. They carry what we cannot."'],
  ['Two sets of initials are carved into the stone inside a lopsided heart.', 'Someone has cut it fresh again this winter.'],
  ['Runes glow on a weathered waystone:', '"Mind the river ice after the Thaw Feast. Mind your grandmother always."'],
  ['A lantern-keeper\'s mark: three lines and a little flame.', 'Beneath it, in fresh charcoal: "Lit. - M."'],
  ['Runes glow on a weathered waystone:', '"Walk the last mile together, or wait for the one behind you."'],
  ['Runes glow on a weathered waystone:', '"Turn your mittens inside out on this road." Nobody remembers why. Everybody does it.'],
  ['An old warning, carved deep and worn almost smooth:', '"If you hear it at the gate, do not shout, and do not bar the door. Leave a lamp in the window."'],
];

const IGLOO_KNOCKS = [
  ['A voice from inside: "We saw a big silver thing stomp past. It never even looked at us. It just kept staring at itself in the ice."'],
  ['"Igloos are warmer than they look, Santa. It\'s all the people packed inside."'],
  ['A little girl peeks out of the tunnel, sees who it is, and gasps so hard her mittens fall off.'],
  ['The tunnel is blocked with a wall of snow and a sign: "Gone ice fishing. Back by Christmas."'],
  ['"If you fish the lake you have to throw one back. Those are the rules." A pause. "Ilse made them."'],
];
const PLACE_TEXT = {
  "Watchman's Tower": ["Watchman's Tower. A logbook hangs by the door. Most of it is in the same patient hand:", '"Post-owls in: 41. All letters dry." "Three children climbed up to wave at the sleigh trials. Let them."', '"Midnight. A strange light on the north road: blue, like a screen left on in a dark room. It hums."'],
  'The Glittering Cavern': ['The Glittering Cavern. The ice inside is so clear that a hundred Santas stare back from the walls.', 'Something tall and silver passed through here, admiring every one of them.'],
  'The Howling Cavern': ['The Howling Cavern. The wind roars through it like an engine revving.', 'Deep scratches in the ice... and the smell of burnt rubber.'],
  'The Fallen Giants': ['Giant pines, torn up by the roots. Something tore through here without slowing down.', 'Somewhere far ahead, a sound echoes through the trees: ding. Ding. Ding.'],
  'Shrine of the North Wind': ['The Shrine of the North Wind. Ribbons are tied to every rune, each with a name written on it, very small.', 'Runes spiral around the altar stone: "Ask the wind what it carries. Then hush, and let it answer."'],
  'The Aurora Altar': ['The Aurora Altar. Mittens and scarves are folded neatly on the stone. A card is tucked beneath them:', '"For the Grandmothers. It is a long walk home."'],
  'The Frozen Falls': ['The Frozen Falls. The water stopped mid-tumble, every drop locked in place.', 'Gold coins are frozen inside the ice, glittering. Not one of them is going anywhere.', 'Lower down, names are scratched into the ice wall, each as high as a child could reach. Some of them climb, winter after winter.'],
  'Bellhollow Chapel': ['Bellhollow Chapel. The door is unlocked and a fire burns low in the hearth.', 'A note on the pew: "Took the children sledding. Soup is on the stove. Help yourself, traveler."', 'Chairs of every kind crowd the long table, carried here from every house in the valley. One has a ribbon tied to it. Nobody sits in that one.', 'Carved over the hearth, very old: a tall horned shape kneeling in the snow, and a man kneeling beside it. They are the same height.'],
  'The Old Stones': ['Ancient runes glow faintly on the stones. Most are worn away, but a few lines remain:', '"...and it knocked at every door in the valley, and at every door they gave it something, and it was never the thing."'],
  'The Whispering Stones': ['The stones whisper when the wind blows through them. Runes ring the circle:', '"Put out the lamp. There. Now see who is sitting beside you."'],
  'The Ember Ring': ['A ring of warm stones. The snow melts wherever it touches them. The runes read:', '"Bring what you have. Somebody will bring a spoon."'],
};
// the last fire before each guardian's ring, and before the two that no road leads to
const LAST_FIRES = {
  laptop: 'The last fire on this road. The logs have been dragged around so that nobody has to sit with their back to the trees.',
  mirror: 'The last fire on this road. A hand mirror lies beside it in the snow, face down.',
  phone: 'The last fire on this road. It is very quiet here. Then, not far off: ding.',
  chocolate: 'The last fire on this road. The snow around it is sticky, and smells wonderful.',
  money: 'The last fire on this road. A single coin lies at the edge of the light. Nobody has picked it up.',
  sportscar: 'The last fire on this road. The flames are still leaning over from whatever went past.',
  yeti: 'A small fire, banked with great care. The footprints around it are as long as a sled.',
  snowman: 'A small fire, a good way back from the garden. Nobody in there wants it any closer.',
};
const KNOCKS = [
  ['A voice behind the door: "Santa?! Thank goodness. Monsters came out of the woods tonight... a giant glowing thing buzzing like a hornet\'s nest."'],
  ['"Something huge went by on all fours, just after midnight. It stopped at our gate. It looked at the little sled for the longest time." The door stays shut.'],
  ['"Keep your coal elves away from my woodpile!" ...Oh. Sorry, Santa. Merry Christmas.'],
  ['The smell of cinnamon and woodsmoke drifts under the door. Someone inside is humming a carol, very quietly.'],
  ['"Mama says don\'t open the door for anyone tonight. Not even you, Santa. Sorry!"'],
  ['A note is pinned to the door: "Gone to Grandma\'s. Feed the cat if you find her."'],
  ['"Shh. We\'re keeping the Quiet Hour, Santa. Grandma\'s halfway through the one about the bear who learned to whistle. Come back after the bells?"'],
  ['"Is it time for the Long Table already? Oh! It\'s you. Tell Mrs. Claus we\'re bringing the good chairs this year."'],
  ['A sleepy voice: "If it\'s about the lantern, Marit already lit it. Twice."'],
  ['An old woman\'s voice, through the door: "My grandmother saw one, the winter her brother was lost. Tall as a tree, with horns like a stag." A pause. "She used to leave soup out for it."'],
];

// noticeboards in the villages and the mine, carved posts at camps and landmarks
const BOARDS = {
  'Hollyberry Village': ['Notices, pinned under a little roof of bark:', '"LOST: one sled dog\'s patience. Last seen during the snowball war. - Gus"', '"The Long Table is at Bellhollow this year. Bring a chair. Bring two if you can carry them."', '"Will trade a tin of gingersnaps for an afternoon re-tarring sled runners."'],
  'Pinecone Hollow': ['Notices, pinned under a little roof of bark:', '"The Quiet Hour is kept from the first star until the bells. No hammering. No sawing. The grandmothers are talking."', '"Choir practice for the Long Night: everyone who can carry a tune, and everyone who can\'t."', '"FOUND: a mitten. Small, red, a P stitched on the cuff. Ask at the third house."'],
  'Lantern Row': ['The keepers\' board, in tidy handwriting:', '"Rota. Odile: the north posts. Fen: the bridge. Little Marit: the first lantern only (she insists)."', '"Light one, leave one. A lantern you find out is a lantern you light."', '"At the Row: lamp oil, 2 cookies. Wicks, 1 cookie. Directions, free. Company, also free."', '"On the longest nights, if you hear something in the woods: leave a lantern lit, and let it pass."'],
  'Glimmer Mine': ['A board nailed beside the mine mouth:', '"GLIMMERSTONE ONLY. Lanterns run on light, not gold." Someone has underlined it twice, recently.', '"Shift ends when the song ends. Nobody leaves a song half-sung."'],
};
const POSTS = {
  'Timberline Camp': ['A post carved with two columns of notches.', 'One side is marked "TAKEN". The other is marked "PLANTED". The planted side is longer.'],
  'Igloo Hamlet': ['A slab of ice stands upright, scratched with a fishing tally:', '"Ilse: 14. Ilse\'s grandpa: 2 (but \'the big one\' every time). Rule of the lake: one back for the lake."'],
  'Mirror Lake': ['A post at the edge of the ice, carved with arrows:', '"Skating lanes. Left for the swift. Right for the wobbly. The middle for anyone holding hands."'],
  'The Fallen Giants': ['The stump of the biggest pine is carved all over, low down, at a child\'s height: little marks, one for each family.', 'A fresh one has been added this winter: a tiny reindeer.'],
  'Bellhollow Chapel': ['The bell-rope hangs by the door, knotted all along its length.', 'A knot for every child born in the valley this year. Eleven knots. A twelfth is half-tied, waiting for spring.'],
};
// small things dropped along the roads
const KEEPSAKES = [
  { kind: 'mitten', text: ['A small red mitten, frozen stiff. A name was stitched inside the cuff, but the snow has worn it away.'] },
  { kind: 'reindeer', text: ['A little wooden reindeer, carved by someone patient. One antler has been glued back on. Twice.'] },
  { kind: 'tin', text: ['An old cookie tin stamped with Mrs. Claus\' seal. Inside: buttons, string, a pinecone, and a note.', '"For trading. Do not eat (again). - T."'] },
  { kind: 'runner', text: ['A broken sled runner, notched along its whole length: one notch for every run down the hill.', 'There are a great many notches.'] },
  { kind: 'drawing', text: ['A child\'s drawing, pinned to a stick with a twig: a big figure and a small one, holding hands under a green sky.'] },
  { kind: 'skate', text: ['A single ice skate, its laces tied in a careful double bow. Someone was taught to do that.'] },
  { kind: 'tin', text: ['A cookie tin, empty except for crumbs and a scrap of paper:', '"IOU 3 cookies. Will pay at the Thaw Feast. - your brother"'] },
  { kind: 'drawing', text: ['A paper star with a wish written on it, the way children write them, all capitals:', '"I WISH WE COULD STAY UP FOR THE BELLS."'] },
];

export function buildWorld() {
  const R = rng(20261225);
  const hub = { id: 'hub', name: 'The Clearing', x: WW / 2, y: WH / 2, r: 330 };
  const F = { trail: new Field(), river: new Field(), lake: new Field(), open: new Field(), high: new Field(), road: new Field() };
  const nz = (x, y) => fbm(x * 0.012, y * 0.012, 5) - 0.5;
  const nz2 = (x, y) => vnoise(x * 0.06, y * 0.06, 9) - 0.5;
  const trailV = (x, y) => F.trail.sample(x, y) + nz2(x, y) * 0.5;
  const riverV = (x, y) => F.river.sample(x, y) + nz(x, y) * 0.6;
  const lakeV = (x, y) => F.lake.sample(x, y) + nz(x, y) * 0.6;
  const openV = (x, y) => F.open.sample(x, y) + nz(x, y) * 0.9;
  const highV = (x, y) => F.high.sample(x, y) + nz(x + 300, y) * 0.8;

  const polar = (a, d) => [hub.x + Math.cos((a * Math.PI) / 180) * d, hub.y + Math.sin((a * Math.PI) / 180) * d * 0.92];

  /* ---------- places ---------- */
  const zones = [hub];
  const dests = DESTS.map((d) => {
    const [x, y] = polar(d.ang, d.dist);
    const z = { ...d, x: Math.round(x), y: Math.round(y) };
    zones.push(z);
    return z;
  });
  const pois = [];
  const POI_R = { village: 235, lake: 265, runes: 175, ruins: 205, camp: 195, mine: 205, sleigh: 200, igloos: 205, cavern: 215, fallen: 220, tower: 190, shrine: 190, falls: 225, chapel: 200 };
  for (const d of dests) {
    const L = Math.hypot(d.x - hub.x, d.y - hub.y);
    const fracs = d.pois.length === 1 ? [0.54] : [0.36, 0.6, 0.83];
    d.poiRefs = [];
    d.pois.forEach(([type, name], k) => {
      const t = fracs[k], off = (R() - 0.5) * 320;
      const bx = hub.x + (d.x - hub.x) * t, by = hub.y + (d.y - hub.y) * t;
      const p = {
        id: 'poi-' + d.id + (k ? '-' + k : ''), type, name, road: d.id,
        x: Math.round(bx - ((d.y - hub.y) / L) * off), y: Math.round(by + ((d.x - hub.x) / L) * off),
        r: POI_R[type],
      };
      d.poiRefs.push(p);
      pois.push(p);
      zones.push(p);
    });
  }

  /* ---------- roads ----------
     Each road runs straight from the clearing through its three places to its guardian, with only a
     slow, gentle sway. (Own random streams for the roads and rivers.) */
  const trails = [];
  {
    const Rr = rng(909);
    for (const d of dests) {
      const via = [[hub.x, hub.y], ...d.poiRefs.map((p) => [p.x, p.y]), [d.x, d.y]], ctrl = [];
      for (let i = 0; i < via.length - 1; i++) {
        const a = via[i], b = via[i + 1], sway = (Rr() - 0.5) * 0.07;
        ctrl.push(a, [(a[0] + b[0]) / 2 - (b[1] - a[1]) * sway, (a[1] + b[1]) / 2 + (b[0] - a[0]) * sway]);
      }
      ctrl.push(via[via.length - 1]);
      trails.push({ dest: d, pts: smooth(ctrl, 6) });
    }
  }

  /* ---------- where the roads cross the rivers ----------
     Every road meets each river once, squarely. A crossing is chosen first; the river and the road are
     then both laid through it, and the bridge follows the line of the road. */
  const crossings = [];
  {
    // bridges only use angles that draw cleanly in pixels: level, 1 in 2, diagonal, 2 in 1, upright
    const CLEAN = [0, 0.5, 1, 2].flatMap((m) => [Math.atan(m), -Math.atan(m)]).concat(Math.PI / 2);
    const cross = (t, dist, ring) => {
      const i = t.pts.findIndex((q) => Math.hypot(q[0] - hub.x, (q[1] - hub.y) / 0.92) >= dist);
      const a = t.pts[i - 10], b = t.pts[i + 10], [x, y] = t.pts[i], real = Math.atan2(b[1] - a[1], b[0] - a[0]);
      let ang = 0, off = 9;
      for (const c of CLEAN) { const o = Math.abs(Math.atan2(Math.sin(2 * (real - c)), Math.cos(2 * (real - c)))) / 2; if (o < off) { off = o; ang = c; } }
      // point it outward, away from the clearing
      if (Math.cos(ang) * Math.cos(real) + Math.sin(ang) * Math.sin(real) < 0) ang += Math.PI;
      const c = { t, ring, x, y, dx: Math.cos(ang), dy: Math.sin(ang), dist, ang: (Math.atan2((y - hub.y) / 0.92, x - hub.x) * 180) / Math.PI };
      crossings.push(c);
      // ease the road onto the line of the bridge
      for (const q of t.pts) {
        const u = (q[0] - x) * c.dx + (q[1] - y) * c.dy, v = -(q[0] - x) * c.dy + (q[1] - y) * c.dx;
        if (Math.abs(u) > 330 || Math.abs(v) > 200) continue;
        const e = clamp01((Math.abs(u) - 80) / 250), k = 1 - e * e * (3 - 2 * e);
        q[0] += c.dy * v * k; q[1] -= c.dx * v * k;
      }
      return c;
    };
    const INNER = { laptop: 720, cave: 740, sportscar: 1330, money: 1290, chocolate: 1250, workshop: 1440, phone: 1400, mirror: 800 };
    for (const t of trails) cross(t, INNER[t.dest.id], 'inner');
    for (const t of trails) if (t.dest.boss) cross(t, t.dest.dist * 0.715, 'outer');
  }

  /* ---------- clearings ---------- */
  const blob = (field, x, y, r, soft, n = 5) => {
    field.stamp(x, y, r * 0.8, soft);
    for (let k = 0; k < n; k++) {
      const a = R() * Math.PI * 2, d = r * (0.25 + R() * 0.3);
      field.stamp(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, r * (0.5 + R() * 0.3), soft);
    }
  };
  blob(F.open, hub.x, hub.y, hub.r, 40, 7);
  for (const z of dests) blob(F.open, z.x, z.y, z.r, 40);
  for (const p of pois) blob(F.open, p.x, p.y, p.r, 40);
  for (const t of trails) F.open.path(t.pts.filter((_, i) => i % 3 === 0), 64, 40);

  /* ---------- rivers ----------
     One river comes in from the west, parts around the clearing and leaves in the east. Two long arms
     branch from it, one through the north-western woods and one through the south-east, and each ends
     in a frozen tarn. They run square to every road they meet. */
  const tarns = [];
  {
    const Rv = rng(777);
    const turn = (a, from) => { while (a < from) a += 360; while (a >= from + 360) a -= 360; return a; };
    // a river through a list of crossings, given as angles and distances; `ends` are plain [angle, distance]
    const course = (marks, ring) => {
      const pts = [];
      marks.forEach((m, i) => {
        if (m.c) { const n = [-m.c.dy, m.c.dx]; for (const k of [-70, 0, 70]) pts.push([m.c.x + n[0] * k, m.c.y + n[1] * k]); }
        else pts.push(polar(m.a, m.r));
        const nx = marks[i + 1];
        if (!nx) return;
        const steps = Math.max(1, Math.round((nx.a - m.a) / 13));
        for (let k = 1; k < steps; k++) {
          const u = k / steps, e = u * u * (3 - 2 * u), far = Math.min(1, Math.min(k, steps - k) * 0.7);
          const q = polar(m.a + (nx.a - m.a) * u, m.r + (nx.r - m.r) * e + (Rv() - 0.5) * m.r * 0.075 * far);
          // (leave room to swing round gently before each bridge)
          if (!crossings.some((c) => c.ring === ring && Math.hypot(c.x - q[0], c.y - q[1]) < 250)) pts.push(q);
        }
      });
      return smooth(pts, 8);
    };
    const marks = (ring, from, list) => crossings.filter((c) => c.ring === ring && (!list || list.includes(c.t.dest.id))).map((c) => ({ c, a: turn(c.ang, from), r: c.dist })).sort((a, b) => a.a - b.a);
    const lay = (pts, taper = 0) => {
      const n = pts.length;
      F.river.path(pts, (i) => {
        // narrow where a road crosses, broader in between
        let near = 1e9;
        for (const c of crossings) near = Math.min(near, Math.hypot(pts[i][0] - c.x, pts[i][1] - c.y));
        const w = 27 + clamp01((near - 60) / 240) * (10 + 6 * Math.sin(i * 0.05));
        return taper ? Math.max(9, w * clamp01((n - i) / taper + 0.25)) : w;
      }, 14);
      F.open.path(pts.filter((_, i) => i % 2 === 0), 54, 30);
    };
    // around the clearing
    const inner = marks('inner', -100);
    const loop = course([...inner, { ...inner[0], a: inner[0].a + 360 }], 'inner');
    lay(loop);
    const nearest = (pts, a) => { let b = pts[0], bd = 1e9; for (const p of pts) { const d = Math.abs(Math.atan2(Math.sin(Math.atan2((p[1] - hub.y) / 0.92, p[0] - hub.x) - (a * Math.PI) / 180), Math.cos(Math.atan2((p[1] - hub.y) / 0.92, p[0] - hub.x) - (a * Math.PI) / 180))); if (d < bd) { bd = d; b = p; } } return b; };
    lay(smooth([polar(166, 9500), polar(166, 6200), polar(163, 4150), polar(166, 2800), polar(163, 2000), nearest(loop, 165)], 8));
    lay(smooth([nearest(loop, -17), polar(-20, 2200), polar(-17, 3100), polar(-19.5, 4450), polar(-18, 6200), polar(-19, 9500)], 8));
    // the two long arms, from the river to their tarns
    const west = course([{ a: 163, r: 4150 }, ...marks('outer', 150, ['phone', 'mirror', 'laptop']), { a: 285, r: 3760 }], 'outer');
    const east = course([{ a: -19.5, r: 4450 }, ...marks('outer', -30, ['sportscar', 'money', 'chocolate']), { a: 109, r: 3780 }], 'outer');
    for (const arm of [west, east]) { lay(arm, 70); const [x, y] = arm[arm.length - 1]; tarns.push({ x, y, r: 95 }); }
  }

  /* ---------- lakes ---------- */
  const lakes = [];
  // beside the road, never across it: walking on ice is slippery, and that should be a choice
  const beside = (type, off) => {
    const p = pois.find((q) => q.type === type), t = trails.find((q) => q.dest.poiRefs.includes(p)).pts;
    let i = 0, bd = 1e9;
    t.forEach((q, k) => { const d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d < bd) { bd = d; i = k; } });
    const a = t[Math.max(0, i - 12)], b = t[Math.min(t.length - 1, i + 12)], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [t[i][0] - ((b[1] - a[1]) / L) * off, t[i][1] + ((b[0] - a[0]) / L) * off];
  };
  { const [x, y] = beside('lake', 275); lakes.push({ x, y, r: 165 }); }
  { const [x, y] = beside('sleigh', 240); lakes.push({ x, y, r: 120 }); }
  { const [x, y] = polar(118, 880); lakes.push({ x, y, r: 140 }); }
  { const [x, y] = polar(300, 1500); lakes.push({ x, y, r: 130 }); }
  lakes.push(...tarns);
  for (const l of lakes) { blob(F.lake, l.x, l.y, l.r, 20, 4); blob(F.open, l.x, l.y, l.r + 50, 40, 4); }

  /* ---------- raised ground (cliffs) ---------- */
  const keepFlat = [{ x: hub.x, y: hub.y, r: hub.r + 220 }, ...dests.map((z) => ({ x: z.x, y: z.y, r: z.r + 200 })), ...pois.map((p) => ({ x: p.x, y: p.y, r: p.r + 140 })), ...lakes.map((l) => ({ x: l.x, y: l.y, r: l.r + 160 }))];
  const dry = (x, y, r) => {
    if (F.river.sample(x, y) > -1 || F.lake.sample(x, y) > -1) return false;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      if (F.river.sample(x + Math.cos(a) * (r + 70), y + Math.sin(a) * (r + 70)) > -1) return false;
      if (F.lake.sample(x + Math.cos(a) * (r + 40), y + Math.sin(a) * (r + 40)) > -1) return false;
    }
    return true;
  };
  const plateauList = [];
  const addPlateau = (x, y, r) => { blob(F.high, x, y, r, 24, 4); plateauList.push({ x, y, r }); };
  // hills that the trails climb over (stone stairs appear where a trail meets a cliff)
  for (const t of trails) {
    let made = 0;
    for (let i = Math.floor(t.pts.length * 0.12); i < t.pts.length * 0.92 && made < (t.dest.boss ? 3 : 1); i += 9) {
      const q = t.pts[i];
      const r = 140 + R() * 60, x = q[0] + (R() - 0.5) * 80, y = q[1] + (R() - 0.5) * 80;
      if (keepFlat.some((k) => Math.hypot(k.x - x, k.y - y) < k.r * 0.55 + r * 0.8)) continue;
      if (!dry(x, y, r) || plateauList.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 200)) continue;
      addPlateau(x, y, r);
      F.open.stamp(x, y, r * 0.75, 40);
      made++;
      i += 60;
    }
  }
  // cliffs rising behind some of the boss arenas
  for (const z of dests) {
    if (!z.boss || R() < 0.35) continue;
    const x = z.x + (R() - 0.5) * 80, y = z.y - z.r - 150, r = 200;
    if (dry(x, y, r) && !plateauList.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 40)) addPlateau(x, y, r);
  }

  /* ---------- point queries ---------- */
  const bridges = [];
  // (u runs along a bridge, v across it)
  const onBridge = (b, x, y, m = 0) => {
    const px = x - b.x, py = y - b.y;
    return Math.abs(px * b.dx + py * b.dy) <= b.hl + m && Math.abs(-px * b.dy + py * b.dx) <= b.hw + m;
  };
  // the trodden bank just off each end, a little wider than the deck, so nobody snags on the corner posts
  const atMouth = (b, x, y) => {
    const px = x - b.x, py = y - b.y, u = Math.abs(px * b.dx + py * b.dy), v = Math.abs(-px * b.dy + py * b.dx);
    return u > b.hl - 16 && u < b.hl + 34 && v < b.hw + 6 + Math.min(12, (u - b.hl + 16) * 0.7);
  };
  const bridgeAt = (x, y) => {
    for (const b of bridges) if (onBridge(b, x, y)) return b;
    return null;
  };
  const isHigh = (x, y) => highV(x, y) > 0;
  const faceDepth = (x, y) => {
    if (isHigh(x, y)) return 0;
    for (let k = 2; k <= FACE; k += 3) if (isHigh(x, y - k)) return k;
    return 0;
  };
  const isOpen = (x, y) => openV(x, y) > 0 || trailV(x, y) > 0 || lakeV(x, y) > 0;

  // one bridge at each crossing, long enough for both ends to rest on dry snow
  for (const c of crossings) {
    const HW = 30, wet = (u) => [-28, -14, 0, 14, 28].some((v) => riverV(c.x + c.dx * u - c.dy * v, c.y + c.dy * u + c.dx * v) > -0.4);
    let u0 = 0, u1 = 0;
    while (wet(u0) && u0 > -140) u0 -= 2;
    while (wet(u1) && u1 < 140) u1 += 2;
    u0 -= 14; u1 += 14;
    const mid = (u0 + u1) / 2;
    bridges.push({ x: Math.round(c.x + c.dx * mid), y: Math.round(c.y + c.dy * mid), dx: c.dx, dy: c.dy, hl: Math.round((u1 - u0) / 2), hw: HW, trail: c.t });
  }
  // the roads themselves: broad stairs wherever one climbs a cliff, a little wider at each bridge
  for (const t of trails) {
    const n = t.pts.length, rad = new Float32Array(n).fill(23);
    t.pts.forEach((q, i) => {
      let want = 0;
      for (let a = 0; a < 8 && !want; a++) if (faceDepth(q[0] + Math.cos(a * 0.785) * 46, q[1] + Math.sin(a * 0.785) * 46)) want = 54;
      if (bridges.some((b) => Math.hypot(b.x - q[0], b.y - q[1]) < b.hl + 34)) want = Math.max(want, 30);
      for (let k = -9; want && k <= 9; k++) if (rad[i + k] !== undefined) rad[i + k] = Math.max(rad[i + k], want - Math.abs(k) * 1.5);
    });
    F.trail.path(t.pts, (i) => rad[i], 10);
    // the shoulder: nothing that blocks the way may stand on it
    F.road.path(t.pts.map((q, i) => (Math.hypot(q[0] - hub.x, q[1] - hub.y) < 130 ? [q[0], q[1], 0] : [q[0], q[1], rad[i]])).filter((q) => q[2]), 44, 14);
    F.open.path(t.pts.filter((_, i) => i % 3 === 0), 72, 40);
  }

  /* ---------- explorable forest: deer paths that wander off the trails into hidden glades ---------- */
  // (own random stream, so the rest of the world is laid out exactly as before)
  const glades = [];
  {
    const R2 = rng(1225);
    const farFrom = (x, y) => Math.hypot(x - hub.x, y - hub.y) > hub.r + 120 && dests.every((z) => Math.hypot(x - z.x, y - z.y) > z.r + 80);
    for (const t of trails) {
      for (let i = 30; i < t.pts.length - 30; i += 26) {
        if (R2() < 0.35) continue;
        const q = t.pts[i], n = t.pts[i + 1];
        if (!farFrom(q[0], q[1])) continue;
        const side = R2() < 0.5 ? 1 : -1;
        let a = Math.atan2(n[1] - q[1], n[0] - q[0]) + side * (Math.PI / 2 + (R2() - 0.5) * 0.9);
        let x = q[0], y = q[1];
        const len = 18 + Math.floor(R2() * 22);
        let ok = true;
        for (let s = 0; s < len; s++) {
          a += (R2() - 0.5) * 0.55;
          const nx = x + Math.cos(a) * 20, ny = y + Math.sin(a) * 20;
          if (nx < 120 || ny < 120 || nx > WW - 120 || ny > WH - 120 || riverV(nx, ny) > -0.5 || lakeV(nx, ny) > -0.5) { ok = s > 6; break; }
          x = nx; y = ny;
          F.open.stamp(x, y, 26 + R2() * 8, 30);
        }
        // a quiet glade at the end of the path
        if (ok) {
          const r = 70 + R2() * 60;
          glades.push({ x, y, r, trail: t });
          F.open.stamp(x, y, r * 0.6, 40);
          for (let k = 0; k < 4; k++) { const g = R2() * Math.PI * 2, d = r * (0.25 + R2() * 0.3); F.open.stamp(x + Math.cos(g) * d, y + Math.sin(g) * d * 0.85, r * (0.5 + R2() * 0.3), 40); }
        }
      }
    }
  }
  for (const b of bridges) for (const e of [-1, 1]) F.open.stamp(b.x + b.dx * (b.hl + 10) * e, b.y + b.dy * (b.hl + 10) * e, 46, 24); // open snow at both ends

  /* ---------- props ---------- */
  const art = makeArt();
  const props = [], solids = [], circles = [], lights = [], smokes = [], interact = [], reserved = [], fgTrees = [];
  const add = (spr, x, y, extra = {}) => {
    const p = { ...spr, x: Math.round(x), y: Math.round(y), ...extra };
    props.push(p);
    if (spr.light) lights.push({ x: p.x - spr.ox + spr.light.x, y: p.y - spr.oy + spr.light.y, r: spr.light.cold ? 60 : 70, cold: spr.light.cold, flicker: !spr.light.cold });
    if (spr.windows) for (const w of spr.windows) lights.push({ x: p.x - spr.ox + w.x, y: p.y - spr.oy + w.y, r: 34 });
    if (spr.smoke) smokes.push({ x: p.x - spr.ox + spr.smoke.x, y: p.y - spr.oy + spr.smoke.y, t: R() });
    return p;
  };
  const rect = (x0, y0, x1, y1) => solids.push({ x0, y0, x1, y1 });
  const circ = (x, y, r) => circles.push({ x, y, r });
  const reserve = (x, y, r) => reserved.push({ x, y, r });
  const isReserved = (x, y, m = 0) => reserved.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + m);
  const clearOfTrail = (x, y, m = 0.5) => trailV(x, y) < -m && F.road.sample(x, y) <= 0;
  const spot = (x, y, rClear = 20) => isOpen(x, y) && isOpen(x, y - rClear * 0.5) && clearOfTrail(x, y) && clearOfTrail(x - rClear * 0.9, y, 0.3) && clearOfTrail(x + rClear * 0.9, y, 0.3) && clearOfTrail(x, y - rClear * 0.5, 0.3) && riverV(x, y) < -0.3 && lakeV(x, y) < -0.2 && !faceDepth(x, y) && !isReserved(x, y, rClear) && !bridgeAt(x, y);
  const findSpot = (cx, cy, r0, r1, rClear, tries = 40) => {
    for (let k = 0; k < tries; k++) {
      const a = R() * Math.PI * 2, d = r0 + R() * (r1 - r0);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.85;
      if (spot(x, y, rClear)) return [x, y];
    }
    return null;
  };
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  // big set-pieces: the whole footprint (plus a margin) must stay off the road and out of the water
  const clearFootprint = (x, y, hw, hh) => {
    for (let yy = y - hh - 14; yy <= y + 16; yy += 10)
      for (let xx = x - hw - 18; xx <= x + hw + 18; xx += 10)
        if (F.road.sample(xx, yy) > 0 || riverV(xx, yy) > -0.3 || bridgeAt(xx, yy)) return false;
    return true;
  };
  const findBig = (cx, cy, r0, r1, hw, hh, tries = 160) => {
    for (let k = 0; k < tries; k++) {
      const a = R() * Math.PI * 2, d = r0 + R() * (r1 - r0) * (0.5 + 0.5 * k / tries);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.85;
      if (spot(x, y, Math.min(40, hw)) && clearFootprint(x, y, hw, hh) && !isReserved(x, y, hw)) return [x, y];
    }
    return tries === 160 ? findBig(cx, cy, r0, r1 * 1.45, hw, hh, 600) : null; // crowded? look further out
  };

  for (const b of bridges) {
    const art1 = P.makeBridge(b.hl, b.hw, b.dx, b.dy);
    props.push({ img: art1.deck, x: b.x - art1.ox, y: b.y - art1.oy, ox: 0, oy: 0, w: art1.deck.width, h: art1.deck.height, kind: 'bridge', flat: true });
    // the railings stand up from the deck, so whoever crosses walks between them
    for (const r of art1.rails) props.push({ img: r.img, x: b.x + r.x, y: b.y + r.y, ox: r.ox, oy: r.oy, w: r.img.width, h: r.img.height, kind: 'rail' });
    // a lantern at opposite corners, so a bridge can be found in the dark
    for (const e of [-1, 1]) add(art.lantern, b.x + (b.dx * (b.hl - 1) - b.dy * (b.hw + 7)) * e, b.y + (b.dy * (b.hl - 1) + b.dx * (b.hw + 7)) * e + 2);
    // keep both landings clear of rocks and trees
    for (const e of [-1, 1]) reserve(b.x + b.dx * (b.hl + 22) * e, b.y + b.dy * (b.hl + 22) * e, 58);
  }

  // hub: the neutral clearing
  add(art.campfire, hub.x, hub.y + 10);
  circ(hub.x, hub.y + 4, 14);
  lights.push({ x: hub.x, y: hub.y - 4, r: 150, flicker: true });
  reserve(hub.x, hub.y, 70);
  interact.push({ x: hub.x, y: hub.y + 8, r: 34, label: 'Rest', rest: true, text: ['The fire crackles. For a moment it feels like the Hearth of Christmas back home.', '(Resting here will heal Santa and save your progress.)'] });
  for (const [dx, dy] of [[-48, 16], [48, 16], [0, 54], [-34, -30], [34, -30]]) {
    const x = hub.x + dx, y = hub.y + dy;
    if (!clearOfTrail(x - 20, y, 0.2) || !clearOfTrail(x + 20, y, 0.2) || !clearOfTrail(x, y, 0.2)) continue;
    add(art.log, x, y); circ(x, y - 4, 10);
  }
  const hubSign = findSpot(hub.x, hub.y, 80, 130, 18);
  if (hubSign) {
    add(art.sign, ...hubSign); circ(hubSign[0], hubSign[1] - 2, 6); reserve(...hubSign, 20);
    interact.push({ x: hubSign[0], y: hubSign[1] + 6, r: 24, label: 'Read', text: ["North: the long road past Watchman's Tower.  North-east: the claw tracks lead toward the mountains.", 'North-west: Igloo Hamlet and Mirror Lake.  West: the Fallen Giants.', 'East: the old sleigh road.  South-east: the Frozen Falls.  South: Bellhollow Chapel.', "South-west: home. Santa's Workshop."] });
  }
  for (let k = 0; k < 6; k++) { const s = findSpot(hub.x, hub.y, 150, 260, 30); if (s) { add(art.lantern, ...s); circ(s[0], s[1] - 2, 4); reserve(...s, 26); } }
  { const s = findSpot(hub.x, hub.y, 110, 220, 40); if (s) { add(art.tent, ...s); rect(s[0] - 22, s[1] - 14, s[0] + 22, s[1]); reserve(...s, 40); } }

  // destinations
  for (const z of dests) {
    if (z.id === 'workshop') {
      const x = z.x - 40, y = z.y - 40;
      add(art.workshop, x, y);
      rect(x - 76, y - 50, x + 76, y);
      reserve(x, y - 40, 110);
      interact.push({ x, y: y + 8, r: 26, label: 'Read', text: ["Santa's Workshop. High above, the curtain still flaps through the open window.", 'No time to go back now. The letters are out there.'] });
      z.start = { x: x + 30, y: y + 56 };
      for (const [dx, dy, a] of [[-80, 14, art.barrel], [-64, 20, art.crate], [92, 12, art.woodpile], [70, 30, art.sled]]) { if (!clearOfTrail(x + dx - 16, y + dy, 0.2) || !clearOfTrail(x + dx + 16, y + dy, 0.2)) continue; add(a, x + dx, y + dy); circ(x + dx, y + dy - 4, 7); }
    } else if (z.id === 'cave') {
      const x = z.x, y = z.y - 40;
      add(art.cave, x, y);
      rect(x - 180, y - 90, x + 180, y);
      reserve(x, y - 60, 220);
      lights.push({ x, y: y - 50, r: 70, cold: true });
      interact.push({ x, y: y + 10, r: 40, label: 'Inspect', door: true, text: ['A colossal door of ice seals the cave. The claw tracks end here.', 'Six empty keyholes glitter in the frost.'] });
      z.door = { x, y };
      for (const dx of [-120, 120]) { add(art.runes[0], x + dx, y + 40); circ(x + dx, y + 38, 7); }
    } else {
      // boss arena entrance sign
      const t = trails.find((tr) => tr.dest === z);
      let ep = t.pts[0];
      for (const p of t.pts) if (Math.hypot(p[0] - z.x, p[1] - z.y) < z.r * 0.9) { ep = p; break; }
      const s = findSpot(ep[0], ep[1], 56, 96, 16, 90);
      if (s) {
        add(art.sign, ...s); circ(s[0], s[1] - 2, 6); reserve(...s, 20);
        interact.push({ x: s[0], y: s[1] + 6, r: 24, label: 'Read', text: [`${z.name}.`, 'The snow is trampled flat in a wide ring. No other tracks go in.'] });
      }
      reserve(z.x, z.y, z.r * 0.7);
    }
  }

  // points of interest
  for (const p of pois) {
    const zs = trails.find((t) => t.dest.poiRefs.includes(p)).pts;
    const inside = zs.filter((q) => Math.hypot(q[0] - p.x, q[1] - p.y) < p.r * 0.9);
    // the first place on every long road keeps a fire burning for travelers (a place to rest and save)
    const roadDest = dests.find((d) => d.poiRefs.includes(p));
    if (roadDest.boss && roadDest.poiRefs[0] === p && p.type !== 'chapel') {
      const f = findSpot(p.x, p.y, 20, p.r * 0.6, 40, 80) || findSpot(p.x, p.y, 20, p.r * 0.9, 28, 120);
      if (f) {
        add(art.campfire, ...f); circ(f[0], f[1] - 6, 14); reserve(...f, 46);
        lights.push({ x: f[0], y: f[1] - 14, r: 110, flicker: true });
        interact.push({ x: f[0], y: f[1] + 8, r: 30, label: 'Rest', rest: true, text: ['A fire somebody left burning for travelers. There is even a kettle on.', '(Resting here will heal Santa and save your progress.)'] });
      }
    }
    if (p.type === 'village') {
      const c = findSpot(p.x, p.y, 0, 90, 46, 80) || findSpot(p.x, p.y, 60, 130, 40, 200);
      if (c) {
        const xt = add(art.xmas, ...c); circ(c[0], c[1] - 3, 8); reserve(...c, 46);
        lights.push({ x: c[0], y: c[1] - 60, r: 70, warm: true });
        interact.push({ x: c[0], y: c[1] + 8, r: 30, label: 'Admire', text: ['Someone decorated the village tree. Paper stars, popcorn strings, a lopsided angel. It is perfect.'] });
        void xt;
      }
      let huts = 0;
      for (let k = 0; k < 260 && huts < 6; k++) {
        const s = findSpot(p.x, p.y, 110, p.r * (k < 90 ? 0.85 : 1.05), k < 160 ? 62 : 54);
        if (!s) continue;
        const [x, y] = s;
        if (!isOpen(x - 48, y) || !isOpen(x + 48, y) || !isOpen(x, y - 60) || !clearOfTrail(x - 48, y) || !clearOfTrail(x + 48, y)) continue;
        const hut = pick(art.huts);
        add(hut, x, y);
        rect(x - hut.w / 2 + 6, y - 40, x + hut.w / 2 - 6, y);
        reserve(x, y - 20, 66);
        interact.push({ x: x - hut.ox + hut.door.x, y: y + 6, r: 18, label: 'Knock', text: KNOCKS[(huts + p.x) % KNOCKS.length] });
        const side = R() < 0.5 ? -1 : 1, wx = x + side * (hut.w / 2 + 16);
        if (spot(wx, y - 4, 10)) { add(pick([art.woodpile, art.barrel, art.crate]), wx, y - 4); circ(wx, y - 8, 9); reserve(wx, y, 14); }
        huts++;
      }
      for (const deco of [art.snowman, art.well, art.sled, art.snowman]) {
        const s = findSpot(p.x, p.y, 40, p.r * 0.8, 24);
        if (s) { add(deco, ...s); circ(s[0], s[1] - 4, deco === art.well ? 15 : 8); reserve(...s, 24); }
      }
      for (let k = 0; k < 3; k++) {
        const s = findSpot(p.x, p.y, 80, p.r * 0.9, 30);
        if (!s) continue;
        for (let j = 0; j < 3; j++) { const fx = s[0] + j * 44; if (spot(fx, s[1], 4)) { add(art.fence, fx, s[1]); rect(fx - 22, s[1] - 4, fx + 22, s[1]); } }
        reserve(s[0] + 44, s[1], 70);
      }
    } else if (p.type === 'lake') {
      const l = lakes[0];
      const hx = l.x + 40, hy = l.y - 20;
      add(art.fishHut, hx, hy); rect(hx - 22, hy - 20, hx + 22, hy); reserve(hx, hy, 40);
      interact.push({ x: hx, y: hy + 6, r: 22, label: 'Knock', text: ['An old fisherman peeks out. "Mirror Lake freezes so clear you can see yourself in it. Lately... something in there looks back."'] });
    } else if (p.type === 'runes') {
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2, x = p.x + Math.cos(a) * 92, y = p.y + Math.sin(a) * 74;
        if (!spot(x, y, 4)) continue;
        add(art.runes[k % 2], x, y); circ(x, y - 3, 8);
      }
      { const s = findSpot(p.x, p.y, 0, 60, 30, 60); if (s) { add(art.boulder, ...s); circ(s[0], s[1] - 6, 18); } } reserve(p.x, p.y, 120);
      interact.push({ x: p.x, y: p.y + 10, r: 30, label: 'Read', text: PLACE_TEXT[p.name] || PLACE_TEXT['The Old Stones'] });
    } else if (p.type === 'ruins') {
      for (let k = 0; k < 6; k++) { const s = findSpot(p.x, p.y, 30, p.r * 0.8, 40); if (s) { const w = pick(art.walls); add(w, ...s); rect(s[0] - w.w / 2 + 2, s[1] - 10, s[0] + w.w / 2 - 2, s[1]); reserve(...s, 40); } }
      for (let k = 0; k < 6; k++) { const s = findSpot(p.x, p.y, 30, p.r * 0.85, 18); if (s) { add(pick(art.pillars), ...s); circ(s[0], s[1] - 3, 9); reserve(...s, 18); } }
    } else if (p.type === 'camp') {
      const f = findSpot(p.x, p.y, 0, 80, 50) || findSpot(p.x, p.y, 70, p.r * 0.8, 40, 200) || findSpot(p.x, p.y, 60, p.r, 28, 200);
      if (f) {
        add(art.campfire, ...f); circ(f[0], f[1] - 6, 14); reserve(...f, 50);
        lights.push({ x: f[0], y: f[1] - 14, r: 110, flicker: true });
        interact.push({ x: f[0], y: f[1] + 8, r: 30, label: 'Rest', rest: true, text: ['A lumberjack\'s fire, still warm. Whoever was here left in a hurry.', '(Resting here will heal Santa and save your progress.)'] });
      }
      for (const deco of [art.tent, art.tent, art.woodpile, art.woodpile, art.sled]) { const s = findSpot(p.x, p.y, 60, p.r * 0.85, 34); if (s) { add(deco, ...s); circ(s[0], s[1] - 6, deco === art.tent ? 22 : 12); reserve(...s, 34); } }
      for (let k = 0; k < 9; k++) { const s = findSpot(p.x, p.y, 30, p.r, 12); if (s) { add(art.stump, ...s); circ(s[0], s[1] - 3, 7); reserve(...s, 12); } }
    } else if (p.type === 'mine') {
      const s = findSpot(p.x, p.y - 60, 0, 80, 70, 80) || findSpot(p.x, p.y, 40, 150, 70, 80);
      if (s) {
        add(art.mine, ...s); rect(s[0] - 52, s[1] - 50, s[0] + 52, s[1]); reserve(...s, 80);
        interact.push({ x: s[0], y: s[1] + 8, r: 30, label: 'Inspect', text: ['Glimmer Mine. Gold coins are scattered in the snow around the entrance, far more than any miner ever dug up.', 'They are warm to the touch.'] });
      }
      for (const deco of [art.crate, art.crate, art.barrel, art.lantern, art.lantern]) { const q = findSpot(p.x, p.y, 40, p.r * 0.85, 16); if (q) { add(deco, ...q); circ(q[0], q[1] - 4, 7); reserve(...q, 16); } }
    } else if (p.type === 'sleigh') {
      const s = findSpot(p.x, p.y, 0, 90, 60, 80);
      if (s) {
        add(art.sleigh, ...s); rect(s[0] - 38, s[1] - 20, s[0] + 38, s[1]); reserve(...s, 70);
        interact.push({ x: s[0], y: s[1] + 8, r: 34, label: 'Inspect', text: ['A sleigh, smashed against the rocks. Not one of Santa\'s... a rich family\'s, gold paint and all.', 'The tracks of something low, fast and roaring lead away east.'] });
      }
    } else if (p.type === 'igloos') {
      let n = 0;
      for (let k = 0; k < 240 && n < 6; k++) {
        const s = findBig(p.x, p.y, 70, p.r * (k < 90 ? 0.9 : 1.1), 34, 30, 12);
        if (!s) continue;
        add(art.igloo, ...s); rect(s[0] - 28, s[1] - 26, s[0] + 28, s[1]); reserve(...s, 48);
        interact.push({ x: s[0] - 19, y: s[1] + 6, r: 18, label: 'Knock', text: IGLOO_KNOCKS[n % IGLOO_KNOCKS.length] });
        n++;
      }
      for (const deco of [art.snowman, art.sled, art.snowman, art.woodpile]) { const q = findSpot(p.x, p.y, 40, p.r * 0.8, 22); if (q) { add(deco, ...q); circ(q[0], q[1] - 4, 8); reserve(...q, 22); } }
    } else if (p.type === 'cavern') {
      const s = findBig(p.x, p.y, 40, p.r * 1.1, 76, 64);
      if (s) {
        add(art.cavern, ...s); rect(s[0] - 70, s[1] - 60, s[0] + 70, s[1]); reserve(...s, 100);
        interact.push({ x: s[0] - 3, y: s[1] + 8, r: 30, label: 'Inspect', text: PLACE_TEXT[p.name] });
      }
      for (let k = 0; k < 7; k++) { const q = findSpot(p.x, p.y, 40, p.r * 0.9, 18); if (q) { add(pick(art.crystals), ...q); circ(q[0], q[1] - 4, 9); reserve(...q, 18); } }
    } else if (p.type === 'fallen') {
      let n = 0;
      for (let k = 0; k < 160 && n < 4; k++) {
        const s = findBig(p.x, p.y, 40, p.r * 1.05, 86, 28, 20);
        if (!s || !spot(s[0] - 80, s[1], 6) || !spot(s[0] + 80, s[1], 6)) continue;
        add(art.fallen, ...s); rect(s[0] - 70, s[1] - 22, s[0] + 80, s[1]); reserve(...s, 95);
        if (n === 0) interact.push({ x: s[0], y: s[1] + 8, r: 30, label: 'Inspect', text: PLACE_TEXT[p.name] });
        n++;
      }
      for (let k = 0; k < 8; k++) { const q = findSpot(p.x, p.y, 30, p.r, 14); if (q) { add(art.stump, ...q); circ(q[0], q[1] - 3, 7); reserve(...q, 14); } }
    } else if (p.type === 'tower') {
      const s = findBig(p.x, p.y, 20, p.r * 0.9, 28, 34);
      if (s) {
        add(art.tower, ...s); rect(s[0] - 20, s[1] - 24, s[0] + 20, s[1]); reserve(...s, 52);
        interact.push({ x: s[0], y: s[1] + 8, r: 26, label: 'Read', text: PLACE_TEXT[p.name] });
      }
      for (let k = 0; k < 4; k++) { const q = findSpot(p.x, p.y, 60, p.r * 0.85, 40); if (q) { const w = pick(art.walls); add(w, ...q); rect(q[0] - w.w / 2 + 2, q[1] - 10, q[0] + w.w / 2 - 2, q[1]); reserve(...q, 40); } }
      for (let k = 0; k < 3; k++) { const q = findSpot(p.x, p.y, 40, p.r * 0.85, 16); if (q) { add(pick([art.crate, art.barrel]), ...q); circ(q[0], q[1] - 4, 7); reserve(...q, 16); } }
    } else if (p.type === 'shrine') {
      const s = findBig(p.x, p.y, 40, p.r * 0.9, 74, 60) || findBig(p.x, p.y, 40, p.r * 1.2, 34, 18) || [p.x, p.y + 90];
      add(art.altar, ...s); rect(s[0] - 28, s[1] - 14, s[0] + 28, s[1]); reserve(...s, 60);
      interact.push({ x: s[0], y: s[1] + 8, r: 30, label: 'Read', text: PLACE_TEXT[p.name] });
      for (let k = 0; k < 6; k++) {
        const side = k % 2 ? 1 : -1, row = Math.floor(k / 2);
        const x = s[0] + side * (58 + row * 10), y = s[1] - 50 + row * 50;
        if (!spot(x, y, 6) || !clearFootprint(x, y, 10, 10)) continue;
        add(art.obelisk, x, y); circ(x, y - 3, 9); reserve(x, y, 16);
      }
    } else if (p.type === 'falls') {
      const s = findBig(p.x, p.y, 40, p.r * 1.1, 86, 74);
      if (s) {
        add(art.falls, ...s); rect(s[0] - 82, s[1] - 70, s[0] + 82, s[1]); reserve(...s, 110);
        interact.push({ x: s[0], y: s[1] + 8, r: 30, label: 'Inspect', text: PLACE_TEXT[p.name] });
      }
      for (let k = 0; k < 5; k++) { const q = findSpot(p.x, p.y, 40, p.r * 0.9, 18); if (q) { add(pick(art.crystals), ...q); circ(q[0], q[1] - 4, 9); reserve(...q, 18); } }
      for (let k = 0; k < 4; k++) { const q = findSpot(p.x, p.y, 40, p.r, 24); if (q) { add(art.boulder, ...q); circ(q[0], q[1] - 6, 18); reserve(...q, 26); } }
    } else if (p.type === 'chapel') {
      const s = findBig(p.x, p.y, 30, p.r * 0.95, 54, 56);
      if (s) {
        add(art.chapel, ...s); rect(s[0] - 48, s[1] - 50, s[0] + 48, s[1]); reserve(...s, 70);
        interact.push({ x: s[0] - 8, y: s[1] + 8, r: 26, label: 'Rest', rest: true, text: [...PLACE_TEXT[p.name], '(Resting here will heal Santa and save your progress.)'] });
      }
      for (let k = 0; k < 2; k++) {
        const q = findSpot(p.x, p.y, 90, p.r * 0.9, 30);
        if (!q) continue;
        for (let j = 0; j < 3; j++) { const fx = q[0] + j * 44; if (spot(fx, q[1], 4)) { add(art.fence, fx, q[1]); rect(fx - 22, q[1] - 4, fx + 22, q[1]); } }
        reserve(q[0] + 44, q[1], 70);
      }
      for (const deco of [art.sled, art.snowman, art.well]) { const q = findSpot(p.x, p.y, 40, p.r * 0.8, 24); if (q) { add(deco, ...q); circ(q[0], q[1] - 4, deco === art.well ? 15 : 8); reserve(...q, 24); } }
    }
    // lanterns along the trail through every place
    for (let i = 0; i < inside.length; i += 14) {
      const q = inside[i], n = inside[Math.min(inside.length - 1, i + 1)];
      const dx = n[0] - q[0], dy = n[1] - q[1], L = Math.hypot(dx, dy) || 1, side = (i / 14) % 2 ? 1 : -1;
      const x = q[0] - (dy / L) * 56 * side, y = q[1] + (dx / L) * 56 * side;
      if (spot(x, y, 10)) { add(art.lantern, x, y); circ(x, y - 2, 4); reserve(x, y, 16); }
    }
  }

  // forest
  const grid = new Map();
  const near = (x, y, d) => {
    const gx = Math.floor(x / 200), gy = Math.floor(y / 200);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const q of grid.get(gx + i + ',' + (gy + j)) || []) if (Math.hypot(q[0] - x, q[1] - y) < d) return true;
    return false;
  };
  for (let gy = -20, row = 0; gy < WH + 80; gy += 36, row++)
    for (let gx = (row % 2) * 21 - 20; gx < WW + 30; gx += 43) {
      const x = gx + (R() - 0.5) * 22, y = gy + (R() - 0.5) * 14;
      if (R() < 0.09) continue;
      // the woods are walkable now, so leave a few more gaps between the trees
      // (its own hash, so everything placed after the forest stays where it was)
      const thin0 = hash2(Math.round(x) * 7 + 3, Math.round(y) * 13 + 1) < 0.09 && !(x < EDGE || y < EDGE || x > WW - EDGE || y > WH - EDGE);
      if (isOpen(x, y) || isOpen(x, y - 8) || riverV(x, y) > -0.2 || bridgeAt(x, y)) continue;
      if (isReserved(x, y, 10)) continue;
      let free = 0;
      while (free < 210 && !isOpen(x, y - free - 10) && !isOpen(x - 10, y - free - 10) && !isOpen(x + 10, y - free - 10)) free += 8;
      if (free >= 40 && free <= 200 && R() < 0.16 && !near(x, y, 230)) {
        fgTrees.push({ ...pick(art.fg), x: Math.round(x), y: Math.round(y) });
        const k = Math.floor(x / 200) + ',' + Math.floor(y / 200);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push([x, y]);
      }
      // deep in the woods (far from any clearing) the trees stand further apart, so there is room to roam
      const thin = thin0 || (free >= 210 && hash2(Math.round(x) * 5 + 11, Math.round(y) * 3 + 7) < 0.33 && !(x < EDGE || y < EDGE || x > WW - EDGE || y > WH - EDGE));
      const roll = R();
      const pool = roll < 0.11 ? art.birches : roll < 0.15 ? art.dead : art.pines;
      const fits = pool.filter((t) => t.h <= free + 34);
      if (!fits.length) { const b = free < 16 ? pick(art.bushes) : pick(art.saplings); if (!thin) add(b, x, y); continue; }
      const tr = pick(fits);
      if (!thin) { add(tr, x, y); circ(x, y - 2, 5); } // a trunk to walk around
    }

  // rune waystones beside the long roads, each carved with a verse
  {
    let v = 0;
    for (const t of trails) {
      if (!t.dest.boss) continue;
      let last = -999;
      for (let i = 60; i < t.pts.length - 60; i += 10) {
        if (i - last < 105) continue;
        const q = t.pts[i], n = t.pts[i + 1];
        if (pois.some((p) => Math.hypot(p.x - q[0], p.y - q[1]) < p.r + 60) || Math.hypot(t.dest.x - q[0], t.dest.y - q[1]) < t.dest.r + 120 || Math.hypot(hub.x - q[0], hub.y - q[1]) < hub.r + 90) continue;
        const dx = n[0] - q[0], dy = n[1] - q[1], L = Math.hypot(dx, dy) || 1, side = v % 2 ? 1 : -1;
        const x = q[0] - (dy / L) * 57 * side, y = q[1] + (dx / L) * 57 * side;
        if (!spot(x, y, 12)) continue;
        add(art.runes[v % 2], x, y); circ(x, y - 3, 8); reserve(x, y, 24);
        interact.push({ x, y: y + 8, r: 22, label: 'Read', text: VERSES[v % VERSES.length].filter(Boolean) });
        v++; last = i;
      }
    }
  }

  // open-ground clutter
  for (let k = 0; k < 5200 * AREA; k++) {
    const x = 60 + R() * (WW - 120), y = 60 + R() * (WH - 120);
    if (!spot(x, y, 16)) continue;
    const r = R();
    let spr, cr = 0;
    if (r < 0.3) spr = pick(art.piles);
    else if (r < 0.48) { spr = pick(art.rocks); cr = spr.w * 0.32; }
    else if (r < 0.7) spr = pick(art.bushes);
    else if (r < 0.8) spr = pick(art.saplings);
    else if (r < 0.88) { spr = art.stump; cr = 7; }
    else if (r < 0.92) { spr = art.log; cr = 9; }
    else if (r < 0.95) { spr = art.boulder; cr = 18; }
    else { spr = pick(art.dead); cr = 4; }
    add(spr, x, y);
    if (cr) circ(x, y - 3, cr);
    reserve(x, y, 12);
  }

  // the lore: noticeboards, carved posts and things dropped along the roads (own random stream)
  {
    const R4 = rng(3141);
    const spotR = (cx, cy, r0, r1, rc, tries = 80) => {
      for (let k = 0; k < tries; k++) {
        const a = R4() * Math.PI * 2, d = r0 + R4() * (r1 - r0), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.85;
        if (spot(x, y, rc) && !circles.some((q) => Math.abs(q.x - x) < 50 && Math.abs(q.y - y) < 50 && Math.hypot(q.x - x, q.y - y) < q.r + rc * 0.7)) return [x, y];
      }
      // crowded? look a little further out, and squeeze in a little closer
      return rc > 8 ? spotR(cx, cy, r0 * 0.5, r1 * 1.5, rc * 0.7, 200) : null;
    };
    for (const p of pois) {
      if (BOARDS[p.name]) {
        const s = spotR(p.x, p.y, 40, p.r * 0.65, 24);
        if (s) { add(art.board, ...s); rect(s[0] - 15, s[1] - 6, s[0] + 15, s[1]); reserve(...s, 26); interact.push({ x: s[0], y: s[1] + 8, r: 26, label: 'Read', text: BOARDS[p.name] }); }
      }
      if (POSTS[p.name]) {
        const s = spotR(p.x, p.y, 40, p.r * 0.7, 14);
        if (s) { add(art.post, ...s); circ(s[0], s[1] - 3, 5); reserve(...s, 18); interact.push({ x: s[0], y: s[1] + 8, r: 22, label: 'Read', text: POSTS[p.name] }); }
      }
    }
    let kk = 0;
    for (const t of trails) {
      const q = t.pts[Math.floor(t.pts.length * (0.25 + R4() * 0.5))];
      const s = spotR(q[0], q[1], 50, 90, 10);
      if (!s) continue;
      const ks = KEEPSAKES[kk++ % KEEPSAKES.length];
      add(art.keepsakes[ks.kind], ...s); reserve(...s, 14);
      interact.push({ x: s[0], y: s[1] + 4, r: 20, label: 'Look', text: ks.text });
    }
    // Tinsel's trading post, beside the campfire in the clearing
    {
      const s = spotR(hub.x, hub.y, 110, 230, 36);
      if (s) { add(art.stall, ...s); rect(s[0] - 31, s[1] - 10, s[0] + 31, s[1]); reserve(...s, 44); interact.push({ x: s[0], y: s[1] + 12, r: 30, label: 'Trade', shop: true }); }
    }
  }

  props.sort((a, b) => a.y - b.y);
  const flats = props.filter((p) => p.flat);
  let maxPropH = 0;
  for (const p of props) if (p.h > maxPropH) maxPropH = p.h;

  // coal elf ambushes along the trails, tougher the further out they are
  const encounters = [];
  const places = [hub, ...dests, ...pois];
  const inPlace = (x, y, m) => places.some((z) => Math.hypot(z.x - x, z.y - y) < z.r + m);
  for (const t of trails) {
    const n = t.pts.length;
    for (const f of t.dest.boss ? [0.12, 0.2, 0.27, 0.34, 0.42, 0.5, 0.57, 0.65, 0.72, 0.79, 0.87, 0.93] : [0.2, 0.33, 0.46, 0.6, 0.72, 0.86]) {
      const q = t.pts[Math.floor(n * f)];
      if (inPlace(q[0], q[1], 50) || bridgeAt(q[0], q[1]) || riverV(q[0], q[1]) > -0.3 || faceDepth(q[0], q[1])) continue;
      if (encounters.some((e) => Math.hypot(e.x - q[0], e.y - q[1]) < 280)) continue;
      const count = 3 + Math.floor(R() * 2) + (f > 0.6 ? 1 : 0);
      const members = [];
      // a guardian's road is overrun by its own creatures; coal elves still lurk near the clearing
      const fam = t.dest.boss && f > 0.16 ? t.dest.id : 'coal';
      for (let k = 0; k < count; k++) {
        const type = f > 0.55 && k === 0 && R() < 0.7 ? 'brute' : R() < 0.32 ? 'ember' : 'coal';
        members.push({ type: familyType(fam, type), dx: Math.round((R() - 0.5) * 70), dy: Math.round((R() - 0.5) * 46) });
      }
      encounters.push({ id: 'e' + encounters.length, x: Math.round(q[0]), y: Math.round(q[1]), members, fam, road: t.dest.id });
    }
  }
  // the very first foe: a lone coal elf on the claw-track trail, just before the ice cave
  {
    const cz = dests.find((d) => d.id === 'cave'), ct = trails.find((t) => t.dest === cz).pts;
    let q = ct[Math.floor(ct.length * 0.8)];
    for (let i = ct.length - 1; i >= 0; i--) if (Math.hypot(ct[i][0] - cz.x, ct[i][1] - cz.y) > cz.r + 150) { q = ct[i]; break; }
    encounters.push({ id: 'first', first: true, x: Math.round(q[0]), y: Math.round(q[1]), members: [{ type: 'coal', dx: 0, dy: 0 }] });
  }
  // every village, camp and landmark is overrun: two guaranteed groups in each
  for (const p of pois) {
    for (let g = 0; g < 2; g++) {
      const s = findSpot(p.x, p.y, 50, p.r * 0.75, 22, 80) || [p.x + (g ? 60 : -60), p.y + 40];
      const members = [];
      const count = 3 + Math.floor(R() * 2);
      const fam = dests.find((d) => d.id === p.road)?.boss ? p.road : 'coal';
      for (let k = 0; k < count; k++) {
        const type = g === 1 && k === 0 ? 'brute' : R() < 0.35 ? 'ember' : 'coal';
        members.push({ type: familyType(fam, type), dx: Math.round((R() - 0.5) * 60), dy: Math.round((R() - 0.5) * 40) });
      }
      encounters.push({ id: 'p' + p.id + g, poi: p.id, x: Math.round(s[0]), y: Math.round(s[1]), members, fam, road: p.road });
    }
  }

  // a fire is a safe place: no group makes its home within sight of one (taken out last, so nothing else moves)
  const FIRE_SAFE = 330;
  const quietFires = () => { const fires = interact.filter((i) => i.rest); for (let i = encounters.length - 1; i >= 0; i--) if (!encounters[i].first && fires.some((f) => Math.hypot(f.x - encounters[i].x, f.y - encounters[i].y) < FIRE_SAFE)) encounters.splice(i, 1); };
  quietFires();

  /* ---------- caches and hidden presents (own random stream: nothing else moves) ---------- */
  const caches = [], presents = [];
  {
    const R3 = rng(2412), KINDS = ['crate', 'sled', 'gifts'];
    const clearHere = (x, y, r) => !circles.some((q) => Math.abs(q.x - x) < 40 && Math.abs(q.y - y) < 40 && Math.hypot(q.x - x, q.y - y) < q.r + r)
      && !solids.some((q) => x > q.x0 - r && x < q.x1 + r && y > q.y0 - r && y < q.y1 + r);
    // one or two supply caches beside each guardian's road
    let ck = 0;
    for (const t of trails) {
      if (!t.dest.boss) continue;
      for (const f of [0.3, 0.66]) {
        if (f > 0.5 && R3() < 0.35) continue; // some roads have just one
        const q = t.pts[Math.floor(t.pts.length * f)];
        let at = null;
        for (let k = 0; k < 60 && !at; k++) {
          const a = R3() * Math.PI * 2, d = 66 + R3() * 60, x = q[0] + Math.cos(a) * d, y = q[1] + Math.sin(a) * d * 0.8;
          if (spot(x, y, 22) && clearHere(x, y, 22) && !inPlace(x, y, 30)) at = [x, y];
        }
        if (!at) continue;
        caches.push({ id: 'cache-' + t.dest.id + '-' + (f < 0.5 ? 'a' : 'b'), kind: KINDS[ck++ % 3], x: Math.round(at[0]), y: Math.round(at[1]), road: t.dest.id });
      }
    }
    // presents hidden in the glades at the ends of deer paths: two near each guardian's road, one on each other road
    for (const t of trails) {
      const gl = glades.filter((g) => g.trail === t);
      for (let i = gl.length - 1; i > 0; i--) { const j = Math.floor(R3() * (i + 1)); [gl[i], gl[j]] = [gl[j], gl[i]]; }
      let want = t.dest.boss ? 2 : 1;
      for (const g of gl) {
        if (!want) break;
        let at = null;
        for (let k = 0; k < 30 && !at; k++) {
          const a = R3() * Math.PI * 2, d = R3() * g.r * 0.5, x = g.x + Math.cos(a) * d, y = g.y + Math.sin(a) * d * 0.8;
          if (riverV(x, y) < -0.4 && lakeV(x, y) < -0.2 && !faceDepth(x, y) && clearHere(x, y, 12) && !presents.some((o) => Math.hypot(o.x - x, o.y - y) < 400)) at = [x, y];
        }
        if (!at) continue;
        const id = 'gift-' + t.dest.id + '-' + want, hue = Math.floor(R3() * 5);
        const pr = { id, x: Math.round(at[0]), y: Math.round(at[1]), hue, road: t.dest.id };
        presents.push(pr);
        interact.push({ x: pr.x, y: pr.y + 6, r: 22, label: 'Open the present', present: id });
        circ(pr.x, pr.y - 3, 6);
        want--;
      }
    }
    // presents are drawn by the game (they open), so slot them into the y-sorted props
    for (const pr of presents) {
      const prop = { custom: true, present: pr, x: pr.x, y: pr.y, ox: 8, oy: 18, w: 16, h: 18, draw: null };
      let lo = 0, hi = props.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (props[m].y < prop.y) lo = m + 1; else hi = m; }
      props.splice(lo, 0, prop);
    }
  }

  /* ---------- ground decals ---------- */
  const decals = new Map();
  const decal = (x0, y0, x1, y1, fn) => {
    for (let cj = Math.floor(y0 / CHUNK); cj <= Math.floor(y1 / CHUNK); cj++)
      for (let ci = Math.floor(x0 / CHUNK); ci <= Math.floor(x1 / CHUNK); ci++) {
        const k = ci + ',' + cj;
        if (!decals.has(k)) decals.set(k, []);
        decals.get(k).push(fn);
      }
  };
  const PRINT = col('#c3cfde'), CLAW = col('#9aaac2'), TRACK = col('#c7d2e1'), SCR = col('#8693a8');
  const DR_HI = col('#f9fbfe'), DR_SH = col('#c0cddf'), DR_SH2 = col('#d2dcea'), COAL = col('#3b3a40');
  for (const t of trails) {
    const pts = t.pts;
    const id = t.dest.id;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i], [nx, ny] = pts[i + 1];
      const dx = nx - x, dy = ny - y, L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L;
      if (i % 2 === 0 && hash2(i, id.length) < 0.75) {
        const s = i % 4 === 0 ? 4 : -4, fx = x + px * s, fy = y + py * s;
        decal(fx - 2, fy - 2, fx + 2, fy + 2, (put) => { put(fx, fy, PRINT); put(fx + 1, fy, PRINT); put(fx, fy + 1, PRINT); });
      }
      if ((id === 'workshop' || id === 'cave') && i % 5 === 0) {
        const s = i % 10 === 0 ? 10 : -10, bx = x + px * s, by = y + py * s;
        let a = Math.atan2(dy, dx); if (id === 'workshop') a += Math.PI;
        decal(bx - 8, by - 8, bx + 8, by + 8, (put) => {
          for (let k = -1; k <= 1; k++) { const aa = a + k * 0.45; for (let r = 0; r < 7; r++) put(bx + Math.cos(aa) * r, by + Math.sin(aa) * r, CLAW); }
        });
      }
      if ((id === 'chocolate' || id === 'phone' || id === 'sportscar') && hash2(i, 77) < 0.97) {
        for (const s of [-9, 9]) { const tx = x + px * s, ty = y + py * s; decal(tx - 1, ty - 1, tx + 1, ty + 1, (put) => { put(tx, ty, TRACK); put(tx + 1, ty, TRACK); }); }
      }
    }
  }
  // wind-carved drifts
  for (let k = 0; k < 1300 * AREA; k++) {
    const x = R() * WW, y = R() * WH;
    if (!isOpen(x, y) || trailV(x, y) > -0.3 || lakeV(x, y) > 0 || riverV(x, y) > -0.2) continue;
    const rx = 18 + R() * 34, ry = 5 + R() * 5;
    decal(x - rx, y - ry * 2, x + rx, y + ry, (put, get) => {
      for (let yy = Math.floor(y - ry * 1.8); yy <= y + ry; yy++)
        for (let xx = Math.floor(x - rx); xx <= x + rx; xx++) {
          const e1 = ((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2;
          const e2 = ((xx - x) / (rx * 0.94)) ** 2 + ((yy - y + ry * 0.75) / ry) ** 2;
          if (e1 > 1 || e2 <= 1 || !get(xx, yy)) continue;
          put(xx, yy, e1 > 0.72 && yy > y ? DR_SH : e1 > 0.6 && yy > y ? DR_SH2 : DR_HI);
        }
    });
  }
  // the sketch's scribbly wind lines
  for (let k = 0; k < 420 * AREA; k++) {
    let x = R() * WW, y = R() * WH;
    if (!isOpen(x, y) || trailV(x, y) > -0.2 || lakeV(x, y) > 0) continue;
    const strokes = 3 + Math.floor(R() * 4), len = 16 + R() * 24, segs = [];
    let dir = 1;
    for (let s = 0; s < strokes; s++) { const nx = x + dir * len * (0.7 + R() * 0.3), ny = y + 2 + R() * 2; segs.push([x, y, nx, ny - 3]); x = nx; y = ny; dir = -dir; }
    const xs = segs.flatMap((s) => [s[0], s[2]]), ys = segs.flatMap((s) => [s[1], s[3]]);
    decal(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (put) => {
      for (const [a, b, c, d] of segs) { const n = Math.ceil(Math.hypot(c - a, d - b)); for (let i = 0; i <= n; i++) put(a + ((c - a) * i) / n, b + ((d - b) * i) / n, SCR); }
    });
  }
  // rabbit tracks
  for (let k = 0; k < 220 * AREA; k++) {
    let x = R() * WW, y = R() * WH;
    if (!isOpen(x, y) || trailV(x, y) > -0.2) continue;
    const a = R() * Math.PI * 2, hops = 6 + Math.floor(R() * 10), pts = [];
    for (let h = 0; h < hops; h++) { pts.push([x, y]); x += Math.cos(a + (R() - 0.5) * 0.6) * 14; y += Math.sin(a + (R() - 0.5) * 0.6) * 14; }
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    decal(Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3, (put, get) => {
      for (const [px, py] of pts) { if (!get(px, py)) continue; put(px, py, PRINT); put(px + 2, py + 1, PRINT); put(px + 1, py + 4, PRINT); put(px - 1, py + 4, PRINT); }
    });
  }
  // boss arena rings of coal
  for (const z of dests) {
    if (!z.boss) continue;
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2, x = z.x + Math.cos(a) * z.r * 0.7, y = z.y + Math.sin(a) * z.r * 0.6;
      if (trailV(x, y) > -0.2) continue;
      decal(x - 2, y - 2, x + 3, y + 3, (put) => { put(x, y, COAL); put(x + 1, y, COAL); put(x, y + 1, COAL); put(x + 1, y + 1, col('#55545c')); });
    }
  }
  // fishing holes on Mirror Lake
  for (let k = 0; k < 5; k++) {
    const l = lakes[0], a = R() * Math.PI * 2, x = l.x + Math.cos(a) * l.r * 0.5, y = l.y + Math.sin(a) * l.r * 0.4;
    decal(x - 6, y - 4, x + 6, y + 4, (put) => { for (let yy = -3; yy <= 3; yy++) for (let xx = -5; xx <= 5; xx++) { const e = (xx / 5) ** 2 + (yy / 3) ** 2; if (e <= 1) put(x + xx, y + yy, e > 0.6 ? col('#e4eef8') : col('#1d3a57')); } });
  }

  /* ---------- secret places (own random stream; laid in last so nothing else moves) ----------
     No road leads to them and no signpost names them. Each has its own faint clue:
     the Yeti's huge footprints, a line of lonely snowmen, old sleigh-runner tracks, and for the
     Wishing Pond only a verse on a waystone. */
  const secrets = [];
  {
    const R5 = rng(4242);
    const pick2 = (arr, r) => arr[Math.floor(r() * arr.length)];
    const SECRET_DEFS = [
      { id: 'yeti', name: "Yeti's Hollow", ang: 118, dist: 4300, r: 230, boss: true, clue: 'prints' },
      { id: 'snowman', name: "The Snowmen's Garden", ang: -66, dist: 4100, r: 230, boss: true, clue: 'snowmen' },
      { id: 'firstsleigh', name: 'The First Sleigh', ang: 25, dist: 3600, r: 120, clue: 'runners' },
      { id: 'pond', name: 'The Wishing Pond', ang: -151, dist: 3250, r: 130, clue: 'verse' },
    ];
    const dryArea = (x, y, r) => {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        for (const f of [0, 0.5, 1, 1.25]) {
          const px = x + Math.cos(a) * r * f, py = y + Math.sin(a) * r * f * 0.85;
          if (px < EDGE + 60 || py < EDGE + 60 || px > WW - EDGE - 60 || py > WH - EDGE - 60) return false;
          if (riverV(px, py) > -0.6 || lakeV(px, py) > -0.5 || isHigh(px, py) || faceDepth(px, py) || trailV(px, py) > -0.8 || bridgeAt(px, py)) return false;
        }
      }
      return !inPlace(x, y, r + 120);
    };
    const insertProp = (spr, x, y, extra = {}) => {
      const p = add(spr, x, y, extra);
      props.pop();
      let lo = 0, hi = props.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (props[m].y < p.y) lo = m + 1; else hi = m; }
      props.splice(lo, 0, p);
      return p;
    };
    // clear the woods out of a circle (trees, bushes, trunks and their collision)
    const clearCircle = (x, y, r) => {
      for (let i = props.length - 1; i >= 0; i--) { const p = props[i]; if (!p.present && Math.hypot(p.x - x, (p.y - y) * 1.15) < r) props.splice(i, 1); }
      for (let i = circles.length - 1; i >= 0; i--) { const q = circles[i]; if (Math.hypot(q.x - x, (q.y - y) * 1.15) < r) circles.splice(i, 1); }
    };
    // the same along a whole path, in one pass
    const clearAlong = (pts, r) => {
      const x0 = Math.min(...pts.map((q) => q[0])) - r, x1 = Math.max(...pts.map((q) => q[0])) + r, y0 = Math.min(...pts.map((q) => q[1])) - r, y1 = Math.max(...pts.map((q) => q[1])) + r;
      const on = (x, y) => x > x0 && x < x1 && y > y0 && y < y1 && pts.some((q) => Math.hypot(x - q[0], (y - q[1]) * 1.15) < r);
      const keep = (list, f) => { let n = 0; for (const v of list) if (f(v)) list[n++] = v; list.length = n; };
      keep(props, (p) => p.present || !on(p.x, p.y)); keep(circles, (q) => !on(q.x, q.y));
    };
    // trees just south of a clearing would stand in front of it: take out any whose crown reaches in
    const clearView = (x, y, r) => {
      const gone = [];
      for (let i = props.length - 1; i >= 0; i--) {
        const p = props[i];
        if (p.kind !== 'tree' || p.y < y || p.y > y + r + 200 || Math.abs(p.x - x) > r + 30) continue;
        let hit = false;
        for (let k = 20; k < p.h - 10 && !hit; k += 10) hit = Math.hypot(p.x - x, (p.y - k - y) * 1.15) < r;
        if (hit) { gone.push(p); props.splice(i, 1); }
      }
      for (const p of gone) for (let i = circles.length - 1; i >= 0; i--) { const q = circles[i]; if (Math.abs(q.x - p.x) < 2 && Math.abs(q.y - p.y + 2) < 2) circles.splice(i, 1); }
    };
    for (const d of SECRET_DEFS) {
      // find dry, flat, roadless ground near the planned spot
      let at = null;
      for (let k = 0; k < 400 && !at; k++) {
        const a = d.ang + (k ? (R5() - 0.5) * Math.min(30, 4 + k * 0.2) : 0), dd = d.dist + (k ? (R5() - 0.5) * Math.min(1200, 60 + k * 6) : 0);
        const [x, y] = polar(a, dd);
        if (dryArea(x, y, d.r + 30)) at = [Math.round(x), Math.round(y)];
      }
      if (!at) continue;
      const z = { id: d.id, name: d.name, x: at[0], y: at[1], r: d.r, boss: !!d.boss, secret: true };
      secrets.push(z); zones.push(z);
      // open snow in the clearing
      F.open.stamp(z.x, z.y, z.r * 0.85, 40);
      for (let k = 0; k < 5; k++) { const a = R5() * Math.PI * 2, dd = z.r * (0.25 + R5() * 0.3); F.open.stamp(z.x + Math.cos(a) * dd, z.y + Math.sin(a) * dd * 0.85, z.r * (0.5 + R5() * 0.3), 40); }
      clearCircle(z.x, z.y, z.r * 1.05);
      clearView(z.x, z.y, z.r * 0.95);

      // the clue: from the nearest road, a winding way in
      let best = null, bd = 1e9;
      const dryWay = (q) => { const L = Math.hypot(q[0] - z.x, q[1] - z.y); for (let k = 0; k < L; k += 14) if (riverV(q[0] + ((z.x - q[0]) * k) / L, q[1] + ((z.y - q[1]) * k) / L) > -0.6) return false; return true; };
      for (const t of trails) for (let i = 0; i < t.pts.length; i += 4) {
        const q = t.pts[i], dd = Math.hypot(q[0] - z.x, q[1] - z.y);
        if (dd < bd && !inPlace(q[0], q[1], 60) && !bridgeAt(q[0], q[1]) && dryWay(q)) { bd = dd; best = { q, t }; }
      }
      z.road = best ? best.t.dest.id : null;
      const way = [];
      if (best) {
        let x = best.q[0], y = best.q[1];
        for (let s = 0; s < 400; s++) {
          const toA = Math.atan2(z.y - y, z.x - x), L = Math.hypot(z.x - x, z.y - y);
          if (L < z.r * 0.8) break;
          const a = toA + Math.sin(s * 0.21 + d.ang) * 0.5 + (R5() - 0.5) * 0.3;
          const nx = x + Math.cos(a) * 18, ny = y + Math.sin(a) * 18;
          if (riverV(nx, ny) > -0.5 || lakeV(nx, ny) > -0.4) { x += Math.cos(toA) * 18; y += Math.sin(toA) * 18; } else { x = nx; y = ny; }
          way.push([x, y]);
        }
      }
      z.way = way;
      // no road leads here, but whoever follows the clue should be able to walk it
      if (d.boss || d.clue === 'runners') clearAlong(way.filter(([x, y]) => Math.hypot(x - best.q[0], y - best.q[1]) > 90), 26);
      if (d.clue === 'prints') {
        // huge three-toed footprints, a long stride apart
        const BIG = col('#b3c0d4'), BIGD = col('#9aaac2');
        way.forEach(([x, y], i) => {
          if (i % 3 || i < 2) return;
          const n = way[Math.min(way.length - 1, i + 1)], a = Math.atan2(n[1] - y, n[0] - x), side = (i / 3) % 2 ? 7 : -7;
          const px = x - Math.sin(a) * side, py = y + Math.cos(a) * side;
          decal(px - 9, py - 9, px + 9, py + 9, (put) => {
            for (let yy = -3; yy <= 3; yy++) for (let xx = -4; xx <= 4; xx++) if ((xx / 4.5) ** 2 + (yy / 3.5) ** 2 <= 1) put(px + Math.cos(a) * xx - Math.sin(a) * yy * 0.8, py + Math.sin(a) * xx + Math.cos(a) * yy * 0.8, BIG);
            for (const o of [-0.6, 0, 0.6]) { const ta = a + o; for (let r = 5; r < 8; r++) put(px + Math.cos(ta) * r, py + Math.sin(ta) * r, BIGD); }
          });
        });
        for (const [x, y] of way.filter((_, i) => i % 2 === 0)) F.open.stamp(x, y, 22, 26);
      } else if (d.clue === 'runners') {
        // two faint old runner tracks, half drifted over
        const OLD = col('#cad4e2');
        way.forEach(([x, y], i) => {
          if (i % 2 || hash2(i, 31) < 0.3) return;
          const n = way[Math.min(way.length - 1, i + 1)], a = Math.atan2(n[1] - y, n[0] - x);
          for (const s of [-7, 7]) {
            const tx = x - Math.sin(a) * s, ty = y + Math.cos(a) * s;
            decal(tx - 10, ty - 10, tx + 10, ty + 10, (put) => { for (let r = -9; r <= 9; r++) put(tx + Math.cos(a) * r, ty + Math.sin(a) * r, OLD); });
          }
        });
        for (const [x, y] of way.filter((_, i) => i % 2 === 0)) F.open.stamp(x, y, 22, 26);
      } else if (d.clue === 'snowmen') {
        // a line of lonely snowmen, far from any house, each a little further into the trees
        let n = 0;
        for (let i = 6; i < way.length; i += 9) {
          const [x, y] = way[i], ox = x + (R5() - 0.5) * 30, oy = y + (R5() - 0.5) * 20;
          if (riverV(ox, oy) > -0.5 || isHigh(ox, oy) || faceDepth(ox, oy)) continue;
          clearCircle(ox, oy, 26);
          insertProp(art.snowman, ox, oy); circ(ox, oy - 2, 8);
          if (n === 0) interact.push({ x: ox, y: oy + 8, r: 24, label: 'Look', text: ['A snowman, all alone, a long way from any house.', 'Its stick arm points off into the trees. Someone has given it a scarf.'] });
          n++;
        }
      } else if (d.clue === 'verse') {
        // a waystone beside the nearest road, carved with a verse that points the way
        if (best) {
          const t = best.t, i0 = t.pts.indexOf(best.q), n = t.pts[Math.min(t.pts.length - 1, i0 + 1)];
          const dx = n[0] - best.q[0], dy = n[1] - best.q[1], L = Math.hypot(dx, dy) || 1;
          for (const side of [1, -1]) {
            const x = best.q[0] - (dy / L) * 57 * side, y = best.q[1] + (dx / L) * 57 * side;
            if (!spot(x, y, 12)) continue;
            insertProp(art.runes[1], x, y); circ(x, y - 3, 8);
            interact.push({ x, y: y + 8, r: 22, label: 'Read', text: ['This stone is older than the others. Its verse is nearly worn away:', '"Where the giants fell and the mirror shines, between them, a star sleeps under the ice. Go quietly. Bring something sweet."'] });
            break;
          }
        }
      }
      // the places themselves
      if (d.id === 'yeti') {
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2 + R5() * 0.3, rr = z.r * (1.0 + R5() * 0.12), x = z.x + Math.cos(a) * rr, y = z.y + Math.sin(a) * rr * 0.8;
          const big = R5() < 0.45, spr = big ? art.boulder : pick2(art.rocks, R5);
          insertProp(spr, x, y); circ(x, y - 3, big ? 18 : spr.w * 0.32);
        }
        const hx = z.x, hy = z.y - z.r * 0.85;
        insertProp(art.mittenHeap, hx, hy); circ(hx, hy - 6, 26);
        interact.push({ x: hx, y: hy + 10, r: 34, label: 'Look', text: ['A great heap of mittens: red, blue, striped, some tiny, some with names stitched inside.', 'Every one of them lost, somewhere in the snow, over a great many winters.', 'Someone has sorted them by size.'] });
        for (let k = 0; k < 3; k++) { const x = z.x + (R5() - 0.5) * z.r, y = z.y + (R5() - 0.5) * z.r * 0.7; insertProp(art.keepsakes.mitten, x, y); }
      } else if (d.id === 'snowman') {
        for (let k = 0; k < 22; k++) {
          const a = (k / 22) * Math.PI * 2 + R5() * 0.15, rr = z.r * (1.0 + R5() * 0.15), x = z.x + Math.cos(a) * rr, y = z.y + Math.sin(a) * rr * 0.8;
          insertProp(art.snowman, x, y); circ(x, y - 2, 8);
        }
        interact.push({ x: z.x + z.r * 0.95, y: z.y + 8, r: 26, label: 'Look', text: ['Rows and rows of snowmen, built by many small hands, a long time ago.', 'Their scarves are faded. Some have lost their noses. All of them face the way the children went home.'] });
      } else if (d.id === 'firstsleigh') {
        const x = z.x, y = z.y;
        insertProp(art.firstSleigh, x, y); rect(x - 26, y - 14, x + 26, y);
        z.spot = { x, y: y + 14 };
        interact.push({ x, y: y + 16, r: 36, label: 'Look', secret: 'firstsleigh', text: ['A tiny sleigh, older than anything Santa has ever seen, frozen into a block of ice.', 'There is a star carved on its side: the very same star that hangs over the Workshop door.', 'Its runners have worked loose from the ice, as if waiting.'] });
        for (let k = 0; k < 6; k++) { const a = R5() * Math.PI * 2, rr = z.r * (0.75 + R5() * 0.3), px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8; insertProp(pick2(art.piles, R5), px, py); }
      } else if (d.id === 'pond') {
        const x = z.x, y = z.y, pr = 58;
        const ICE = col('#cfe7f7'), ICE2 = col('#b4d6ee'), RIM = col('#e9f3fb'), STAR = col('#ffe9a0');
        decal(x - pr - 4, y - pr - 4, x + pr + 4, y + pr + 4, (put) => {
          for (let yy = -Math.round(pr * 0.62); yy <= Math.round(pr * 0.62); yy++) for (let xx = -pr; xx <= pr; xx++) {
            const e = (xx / pr) ** 2 + (yy / (pr * 0.62)) ** 2;
            if (e > 1) continue;
            put(x + xx, y + yy, e > 0.82 ? RIM : hash2(x + xx, y + yy) < 0.08 ? ICE2 : ICE);
          }
          // a star asleep under the ice
          for (let k = -4; k <= 4; k++) { put(x + k, y, STAR); put(x, y + k * 0.6, STAR); }
          for (let k = -2; k <= 2; k++) { put(x + k, y + k * 0.6, STAR); put(x + k, y - k * 0.6, STAR); }
        });
        lights.push({ x, y, r: 60, cold: true });
        const sx = x + pr + 14, sy = y + 6;
        insertProp(art.wishStone, sx, sy); circ(sx, sy - 3, 8);
        z.spot = { x: sx, y: sy };
        interact.push({ x: sx, y: sy + 8, r: 30, label: 'Toss a cookie in', secret: 'pond' });
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, px = x + Math.cos(a) * (pr + 40), py = y + Math.sin(a) * (pr + 40) * 0.7; if (Math.hypot(px - sx, py - sy) > 40) insertProp(pick2(art.bushes, R5), px, py); }
      }
      // boss clearings: a ring of coal like the guardians' arenas, but blue-black and old
      if (z.boss) for (let k = 0; k < 64; k++) {
        const a = (k / 64) * Math.PI * 2, x = z.x + Math.cos(a) * z.r * 0.7, y = z.y + Math.sin(a) * z.r * 0.6;
        decal(x - 2, y - 2, x + 3, y + 3, (put) => { put(x, y, col('#3a4868')); put(x + 1, y, col('#3a4868')); put(x, y + 1, col('#5a6a8a')); });
      }
    }
  }

  /* ---------- the last fires: one beside the way, a few steps before each ring (laid in late, no random numbers:
     nothing else moves) ---------- */
  {
    const places2 = [...trails.filter((t) => t.dest.boss).map((t) => ({ z: t.dest, way: t.pts, off: 64 })), ...secrets.filter((z) => z.boss && z.way.length).map((z) => ({ z, way: z.way, off: 48 }))];
    const ok = (x, y) => {
      for (let k = 0; k < 16; k++) for (const r of [0, 20, 40]) {
        const px = x + Math.cos((k / 8) * Math.PI) * r, py = y + Math.sin((k / 8) * Math.PI) * r;
        if (riverV(px, py) > -0.4 || lakeV(px, py) > -0.3 || faceDepth(px, py) || bridgeAt(px, py)) return false;
      }
      return clearOfTrail(x, y, 0.3) && clearOfTrail(x - 16, y, 0.1) && clearOfTrail(x + 16, y, 0.1) && !solids.some((q) => x > q.x0 - 40 && x < q.x1 + 40 && y > q.y0 - 40 && y < q.y1 + 50)
        && !interact.some((q) => Math.hypot(q.x - x, q.y - y) < 76) && !caches.some((q) => Math.hypot(q.x - x, q.y - y) < 76);
    };
    for (const { z, way, off } of places2) {
      let best = null, bs = 1e9;
      for (let i = 1; i < way.length - 1; i++) {
        const q = way[i], d = Math.hypot(q[0] - z.x, q[1] - z.y); if (d < z.r + 70 || d > z.r + 420) continue;
        const dx = way[i + 1][0] - way[i - 1][0], dy = way[i + 1][1] - way[i - 1][1], l = Math.hypot(dx, dy) || 1;
        for (const s of [1, -1]) for (const more of [0, 14, 28]) {
          const x = Math.round(q[0] - (dy / l) * (off + more) * s), y = Math.round(q[1] + (dx / l) * (off + more) * s), far = Math.hypot(x - z.x, y - z.y), score = Math.abs(far - z.r - 110) + more;
          if (far > z.r + 60 && score < bs && ok(x, y)) { bs = score; best = [x, y, q]; }
        }
      }
      if (!best) continue; // (tools/check: there is one for each of them)
      const [x, y, q] = best, on = (px, py, r) => Math.hypot(px - x, (py - y) * 1.15) < r || Math.hypot(px - (x + q[0]) / 2, (py - (y + q[1]) / 2) * 1.15) < 30;
      for (let i = props.length - 1; i >= 0; i--) {
        const p = props[i]; if (p.present || p.flat) continue; let hit = on(p.x, p.y, 44);
        if (!hit && p.kind === 'tree' && p.y > y && p.y < y + 240 && Math.abs(p.x - x) < 80) for (let k = 20; k < p.h - 10 && !hit; k += 10) hit = Math.hypot(p.x - x, (p.y - k - (y - 12)) * 1.15) < 66; // (its crown would hide the flames)
        if (!hit) continue; props.splice(i, 1); for (let j = circles.length - 1; j >= 0; j--) if (Math.abs(circles[j].x - p.x) < 2 && Math.abs(circles[j].y - p.y) < 9) circles.splice(j, 1);
      }
      for (let i = circles.length - 1; i >= 0; i--) if (on(circles[i].x, circles[i].y, 40)) circles.splice(i, 1);
      F.open.stamp(x, y, 46, 30); F.open.stamp((x + q[0]) / 2, (y + q[1]) / 2, 34, 24);
      const p = add(art.campfire, x, y); props.pop(); let lo = 0, hi = props.length; while (lo < hi) { const m = (lo + hi) >> 1; if (props[m].y < p.y) lo = m + 1; else hi = m; } props.splice(lo, 0, p);
      circ(x, y - 6, 14); lights.push({ x, y: y - 14, r: 120, flicker: true }); z.fire = { x, y };
      interact.push({ x, y: y + 8, r: 30, label: 'Rest', rest: true, text: [LAST_FIRES[z.id], '(Resting here will heal Santa and save your progress.)'] });
    }
    quietFires();
  }

  /* ---------- Peter's house (own random stream; laid in last so nothing else moves) ----------
     A dark house a little way off the road to the ice cave. Nothing here explains itself: the
     player only understands it after the ending. */
  let peterHouse = null;
  {
    const R7 = rng(1224), t = trails.find((tr) => tr.dest.id === 'cave');
    const fits = (x, y, r) => {
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * Math.PI * 2;
        for (const f of [0, 0.6, 1]) {
          const px = x + Math.cos(a) * r * f, py = y + Math.sin(a) * r * f * 0.85;
          if (riverV(px, py) > -0.6 || lakeV(px, py) > -0.5 || isHigh(px, py) || faceDepth(px, py) || trailV(px, py) > -0.6 || bridgeAt(px, py)) return false;
        }
      }
      return !inPlace(x, y, r + 40) && secrets.every((z) => Math.hypot(z.x - x, z.y - y) > z.r + r + 60);
    };
    for (let k = 0; k < 3000 && !peterHouse; k++) {
      const i = Math.floor(t.pts.length * ((k < 1000 ? 0.35 : 0.24) + R7() * (k < 1000 ? 0.4 : 0.62))), q = t.pts[i], n = t.pts[Math.min(t.pts.length - 1, i + 1)];
      const dx = n[0] - q[0], dy = n[1] - q[1], L = Math.hypot(dx, dy) || 1, side = R7() < 0.5 ? 1 : -1, off = 165 + R7() * (k < 1000 ? 60 : 160);
      const x = q[0] - (dy / L) * off * side, y = q[1] + (dx / L) * off * side;
      if (fits(x, y, 120)) peterHouse = { x: Math.round(x), y: Math.round(y) };
    }
    if (peterHouse) {
      const { x, y } = peterHouse, ins = (spr, px, py) => {
        const p = add(spr, px, py); props.pop();
        let lo = 0, hi = props.length;
        while (lo < hi) { const m = (lo + hi) >> 1; if (props[m].y < p.y) lo = m + 1; else hi = m; }
        props.splice(lo, 0, p); return p;
      };
      for (let i = props.length - 1; i >= 0; i--) { const p = props[i]; if (!p.present && Math.hypot(p.x - x, (p.y - y) * 1.15) < 130) props.splice(i, 1); }
      for (let i = circles.length - 1; i >= 0; i--) { const q = circles[i]; if (Math.hypot(q.x - x, (q.y - y) * 1.15) < 130) circles.splice(i, 1); }
      F.open.stamp(x, y, 110, 40);
      const hut = art.darkHut;
      ins(hut, x, y - 20); rect(x - hut.w / 2 + 6, y - 20 - 34, x + hut.w / 2 - 6, y - 20);
      interact.push({ x, y: y - 8, r: 30, label: 'Look', text: ['A small house a little way off the road. No smoke from the chimney. No light in any window.', 'Snow has drifted against the door. Nobody has shovelled the step.'] });
      ins(art.gloves, x + 22, y - 12);
      interact.push({ x: x + 22, y: y - 6, r: 16, label: 'Look', text: ['Two baseball gloves on the porch step, stiff with frost: a big one, and a small one tucked inside it.', 'The small one is worn almost through. Its stitching is coming loose.'] });
      ins(art.oldBike, x - 70, y + 14); circ(x - 70, y + 12, 8);
      interact.push({ x: x - 70, y: y + 20, r: 22, label: 'Look', text: ["A boy's bicycle leans against the fence, a crooked gold P painted on the frame.", 'There are no pedals on it, only two bare pins, worn bright.'] });
      ins(art.strawTarget, x + 74, y + 26); circ(x + 74, y + 24, 7);
      interact.push({ x: x + 74, y: y + 32, r: 22, label: 'Look', text: ['A straw target, stuck all over with arrows.', 'One of them is right in the middle. Most of them are not.'] });
      for (let k = 0; k < 7; k++) { const fx = x - 100 + k * 16; ins(art.fence, fx, y + 40); }
    }
  }

  /* ---------- ground chunk renderer ---------- */
  const PAL = {
    snow: col('#edf2f8'), snowB: col('#f2f6fa'), snowS: col('#e6ecf4'), speck: col('#dae2ec'), spark: col('#ffffff'),
    trod: col('#d6dee9'), trodE: col('#e0e7f0'),
    forest: col('#cdd7e5'), forestS: col('#c2cddd'), needle: col('#9fae9c'),
    lip: col('#c3cfdf'), side: col('#a9b5c8'),
    rock: col('#6b7386'), rockD: col('#565d70'), rockL: col('#868da0'), rockB: col('#3c4152'), ledge: col('#e6edf5'), ice: col('#cfe6f6'),
    step: col('#e6edf5'), riser: col('#a7b0c0'), riserD: col('#8f99ab'), stepE: col('#6d7587'),
    shelf: col('#cfe5f4'), shelf2: col('#b9d7ee'), wEdge: col('#6d97bf'), water: col('#244766'), water2: col('#2c5477'), waterH: col('#3f6f96'), floe: col('#a9cbe6'),
    lake: col('#a9c9e4'), lakeL: col('#c2daf0'), lakeS: col('#e4eef8'), crack: col('#7ea6cc'), rim: col('#e1ecf6'), rimD: col('#7f9fc2'),
  };
  const shade = new Map();
  const shadowOf = (c) => {
    let s = shade.get(c);
    if (s === undefined) {
      const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
      s = ((255 << 24) | (Math.round(b * 0.86) << 16) | (Math.round(g * 0.84) << 8) | Math.round(r * 0.8)) >>> 0;
      shade.set(c, s);
    }
    return s;
  };

  function renderChunk(ci, cj) {
    const S = CHUNK, x0 = ci * S, y0 = cj * S, EXT = FACE + 8, SW = S + 4;
    const buf = new Uint32Array(S * S);
    const hi = new Uint8Array(SW * (S + EXT));
    for (let yy = 0; yy < S + EXT; yy++) for (let xx = 0; xx < SW; xx++) hi[yy * SW + xx] = isHigh(x0 + xx - 2, y0 + yy - EXT) ? 1 : 0;
    for (let x = 0; x < S; x++) {
      const wx = x0 + x;
      let lastHigh = -9999;
      for (let yy = 0; yy < S + EXT; yy++) {
        const h = hi[yy * SW + x + 2];
        if (h) lastHigh = yy;
        if (yy < EXT) continue;
        const y = yy - EXT, wy = y0 + y;
        const dist = h ? 0 : yy - lastHigh;
        const tv = trailV(wx, wy);
        let c;
        if (!h && dist >= 1 && dist <= FACE) {
          if (tv > 0) {
            const k = dist % 7;
            c = tv < 0.14 ? PAL.stepE : k < 2 ? PAL.step : k === 2 ? PAL.riserD : PAL.riser;
          } else {
            const hc = hash2(wx >> 1, 17), icic = 3 + Math.floor(hash2(wx, 5) * 9);
            if (dist <= 2) c = PAL.snow;
            else if (dist <= 4) c = PAL.lip;
            else if (dist <= icic && wx % 3 === 0) c = PAL.ice;
            else if (dist >= FACE - 1) c = PAL.rockB;
            else if ((dist + Math.floor(hash2(wx >> 3, 3) * 9)) % 12 === 0) c = PAL.ledge;
            else c = hc < 0.3 ? PAL.rockD : hc > 0.8 ? PAL.rockL : PAL.rock;
          }
          buf[y * S + x] = c;
          continue;
        }
        const rv = riverV(wx, wy);
        if (rv > 0) {
          if (rv < 0.16) c = hash2(wx, wy) < 0.2 ? PAL.shelf2 : PAL.shelf;
          else if (rv < 0.24) c = PAL.wEdge;
          else {
            c = ((wx + (wy >> 2)) & 15) < 8 ? PAL.water : PAL.water2;
            if (hash2(wx >> 2, wy) < 0.05) c = PAL.waterH;
            if (vnoise(wx * 0.045, wy * 0.045, 4) > 0.74) c = PAL.floe;
          }
          buf[y * S + x] = c;
          continue;
        }
        const lv = lakeV(wx, wy);
        if (lv > 0) {
          if (lv < 0.03) c = PAL.rimD;
          else if (lv < 0.09) c = PAL.rim;
          else {
            const n = fbm(wx * 0.02, wy * 0.02, 7);
            c = n > 0.68 ? PAL.lakeS : n > 0.55 ? PAL.lakeL : PAL.lake;
            if (Math.abs(vnoise(wx * 0.011, wy * 0.011, 3) - 0.5) < 0.006 && vnoise(wx * 0.004, wy * 0.004, 12) > 0.45) c = PAL.crack;
          }
          buf[y * S + x] = c;
          continue;
        }
        // snow ground
        const hsh = hash2(wx, wy);
        if (tv > 0) c = tv < 0.12 && hsh < 0.5 ? PAL.trodE : PAL.trod;
        else if (openV(wx, wy) > 0) {
          const n = vnoise(wx * 0.008, wy * 0.008, 2) + (hsh - 0.5) * 0.12;
          c = n > 0.66 ? PAL.snowB : n < 0.3 ? PAL.snowS : PAL.snow;
          if (hsh < 0.025) c = PAL.speck; else if (hsh > 0.9985) c = PAL.spark;
        } else {
          c = hsh < 0.08 ? PAL.forestS : PAL.forest;
          if (hsh > 0.997) c = PAL.needle;
        }
        if (h) {
          if (!hi[(yy - 1) * SW + x + 2] || !hi[(yy - 2) * SW + x + 2]) c = PAL.lip;
          else if (!hi[yy * SW + x] || !hi[yy * SW + x + 4]) c = PAL.side;
        } else if (dist > FACE && dist <= FACE + 7) c = shadowOf(c);
        buf[y * S + x] = c;
      }
    }
    const put = (wx, wy, c) => {
      const x = Math.round(wx) - x0, y = Math.round(wy) - y0;
      if (x >= 0 && y >= 0 && x < S && y < S) buf[y * S + x] = c;
    };
    const get = (wx, wy) => isOpen(wx, wy) && riverV(wx, wy) < 0 && !faceDepth(wx, wy);
    for (const fn of decals.get(ci + ',' + cj) || []) fn(put, get);
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    const id = g.createImageData(S, S);
    new Uint32Array(id.data.buffer).set(buf);
    g.putImageData(id, 0, 0);
    return cv;
  }

  const cache = new Map();
  const getChunk = (ci, cj) => {
    const k = ci + ',' + cj;
    let c = cache.get(k);
    if (c) { cache.delete(k); cache.set(k, c); return c; }
    c = renderChunk(ci, cj);
    cache.set(k, c);
    if (cache.size > 48) cache.delete(cache.keys().next().value);
    return c;
  };

  /* ---------- gameplay queries ---------- */
  // things that come and go during play: boss pop-up windows, and the wall around an active boss arena
  const dyn = [];
  let arena = null;
  function blockedPoint(x, y) {
    // the edge of the world is a wall of old, close-grown forest
    if (x < EDGE || y < EDGE || x > WW - EDGE || y > WH - EDGE) return true;
    for (const r of dyn) if (x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) return true;
    // the whole deck is walkable, right up to the rails, and so is the snow at each end
    for (const b of bridges) if (onBridge(b, x, y) || atMouth(b, x, y)) return false;
    // the icy shelf along the banks is walkable (and slippery); only open water blocks
    if (riverV(x, y) > 0.2) return true;
    if (trailV(x, y) <= 0 && faceDepth(x, y)) return true;
    for (const s of solids) if (x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1) return true;
    return false;
  }
  // Round obstacles test the body's centre against a padded radius, so Santa slides around them.
  const circleGrid = new Map();
  for (const q of circles) {
    const k = Math.floor(q.x / 128) + ',' + Math.floor(q.y / 128);
    if (!circleGrid.has(k)) circleGrid.set(k, []);
    circleGrid.get(k).push(q);
  }
  function hitCircle(x, y, pad) {
    const gx = Math.floor(x / 128), gy = Math.floor(y / 128);
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++)
        for (const q of circleGrid.get(gx + i + ',' + (gy + j)) || []) {
          const dx = x - q.x, dy = y - q.y, r = q.r + pad;
          if (dx * dx + dy * dy < r * r) return true;
        }
    return false;
  }
  // (hills can be walked up from behind and from the sides; only the rock face you can see blocks the way)

  const start = dests.find((d) => d.id === 'workshop').start;
  return {
    W: WW, H: WH, art, props, fgTrees: [], maxPropH, zones, hub, lights, smokes, interact, dests, pois, caches, presents, secrets, peterHouse,
    zone: (id) => zones.find((z) => z.id === id),
    // a guardian's arena or a secret boss's clearing
    bossZone: (id) => dests.find((d) => d.id === id && d.boss) || secrets.find((z) => z.id === id && z.boss),
    start,
    // cheap terrain lookup for the map: 0 forest, 1 snow, 2 trail, 3 river, 4 lake, 5 high ground
    terrainAt(x, y) {
      if (bridgeAt(x, y)) return 6;
      if (F.river.sample(x, y) > 0.15) return 3;
      if (F.lake.sample(x, y) > 0) return 4;
      if (F.trail.sample(x, y) > 0) return 2;
      if (F.open.sample(x, y) <= 0) return 0;
      return F.high.sample(x, y) > 0 ? 5 : 1;
    },
    debug: { trails, bridges, crossings, lakeV, isHigh, faceDepth, trailV, riverV, isOpen, blockedPoint: (x, y) => blockedPoint(x, y), hitCircle: (x, y, p) => hitCircle(x, y, p) },
    encounters,
    trails,
    isIce: (x, y) => (lakeV(x, y) > 0 || riverV(x, y) > 0) && !bridgeAt(x, y),
    blocked: (x, y) => blockedPoint(x, y),
    isOpen,
    // from a spot on or beside a road, the way back to the middle of it (null out in the woods)
    toRoad(x, y) {
      if (F.open.sample(x, y) <= -1) return null;
      let bd = 95 * 95, to = null;
      for (const t of trails) for (let i = 0; i < t.pts.length; i += 2) {
        const ax = t.pts[i][0] - x, ay = t.pts[i][1] - y, d = ax * ax + ay * ay;
        if (d < bd) { bd = d; to = [ax, ay]; }
      }
      return to;
    },
    dyn,
    setArena(a) { arena = a; },
    getArena() { return arena; },
    hitBox(nx, ny, hw, hh, ox, oy) {
      if (arena && Math.hypot(nx - arena.x, (ny - arena.y) * 1.25) > arena.r) return true;
      if (blockedPoint(nx - hw, ny - hh) || blockedPoint(nx + hw, ny - hh) || blockedPoint(nx - hw, ny + 1) || blockedPoint(nx + hw, ny + 1)) return true;
      if (hitCircle(nx, ny - hh / 2, hw)) {
        // allow moves that get further from whatever we're touching (never stuck)
        if (ox === undefined || !hitCircle(ox, oy - hh / 2, hw)) return true;
      }
      return false;
    },
    zoneAt(x, y) {
      for (const z of zones) if (z !== hub && Math.hypot(z.x - x, z.y - y) < z.r * 0.85) return z;
      if (Math.hypot(hub.x - x, hub.y - y) < hub.r) return hub;
      return null;
    },
    drawGround(ctx, cx, cy, vw, vh) {
      for (let cj = Math.floor(cy / CHUNK); cj <= Math.floor((cy + vh) / CHUNK); cj++)
        for (let ci = Math.floor(cx / CHUNK); ci <= Math.floor((cx + vw) / CHUNK); ci++)
          ctx.drawImage(getChunk(ci, cj), ci * CHUNK - cx, cj * CHUNK - cy);
    },
    // render one not-yet-cached chunk near the view, to avoid hitches when walking
    prefetch(cx, cy, vw, vh) {
      for (let cj = Math.floor((cy - 160) / CHUNK); cj <= Math.floor((cy + vh + 160) / CHUNK); cj++)
        for (let ci = Math.floor((cx - 200) / CHUNK); ci <= Math.floor((cx + vw + 200) / CHUNK); ci++) {
          if (ci < 0 || cj < 0 || ci * CHUNK >= WW || cj * CHUNK >= WH) continue;
          if (!cache.has(ci + ',' + cj)) { getChunk(ci, cj); return; }
        }
    },
    visibleProps(cx, cy, vw, vh) {
      let lo = 0, hi = props.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (props[m].y < cy - 4) lo = m + 1; else hi = m; }
      const out = [];
      const yMax = cy + vh + maxPropH;
      for (let i = lo; i < props.length && props[i].y < yMax; i++) {
        const p = props[i];
        if (p.x - p.ox > cx + vw || p.x - p.ox + p.w < cx || p.y - p.oy > cy + vh) continue;
        out.push(p);
      }
      // bridges are flat: include ones whose top is above the view but which still overlap it
      for (const p of flats) if (p.y < cy - 4 && p.y + p.h > cy && p.x < cx + vw && p.x + p.w > cx) out.unshift(p);
      return out;
    },
  };
}

function makeArt() {
  const R = rng(4242);
  const pines = [];
  for (let k = 0; k < 16; k++) pines.push(P.makePine(R, 96 + Math.round(R() * 94), 0.25 + R() * 0.6));
  return {
    pines,
    saplings: [0, 1, 2, 3].map(() => P.makePine(R, 36 + Math.round(R() * 30), 0.6)),
    birches: [0, 1, 2, 3].map(() => P.makeBirch(R, 110 + Math.round(R() * 60))),
    dead: [0, 1, 2].map(() => P.makeDeadTree(R, 60 + Math.round(R() * 50))),
    fg: [0, 1, 2, 3].map(() => P.makePine(R, 220 + Math.round(R() * 60), 0.35, true)),
    bushes: [28, 34, 40].map((w) => P.makeBush(R, w)),
    rocks: [18, 24, 30].map((w) => P.makeRock(R, w)),
    boulder: P.makeRock(R, 46),
    piles: [30, 40, 54].map((w) => P.makeSnowPile(R, w)),
    stump: P.makeStump(R),
    log: P.makeLog(R),
    huts: [96, 104, 112].map((w) => P.makeHut(R, w)),
    fishHut: P.makeFishHut(R),
    tent: P.makeTent(R),
    fence: P.makeFence(R),
    lantern: P.makeLantern(R),
    snowman: P.makeSnowman(R),
    well: P.makeWell(R),
    woodpile: P.makeWoodpile(R),
    barrel: P.makeBarrel(),
    crate: P.makeCrate(),
    sled: P.makeSled(),
    xmas: P.makeXmasTree(R),
    runes: [P.makeRuneStone(R), P.makeRuneStone(R)],
    walls: [P.makeRuinWall(R, 56), P.makeRuinWall(R, 72)],
    pillars: [P.makePillar(R), P.makePillar(R)],
    sleigh: P.makeSleighWreck(R),
    mine: P.makeMine(R),
    sign: P.makeSign(R),
    board: P.makeNoticeboard(), post: P.makeCarvedPost(), stall: P.makeStall(),
    keepsakes: Object.fromEntries(['mitten', 'reindeer', 'tin', 'runner', 'drawing', 'skate'].map((k) => [k, P.makeKeepsake(k)])),
    mittenHeap: P.makeMittenHeap(), firstSleigh: P.makeFirstSleigh(), wishStone: P.makeWishStone(),
    darkHut: P.makeDarkHut(rng(1203), 104), oldBike: P.makeOldBike(), strawTarget: P.makeStrawTarget(), gloves: P.makeGloves(),
    campfire: P.makeCampfire(),
    workshop: P.makeWorkshop(R),
    cave: P.makeCave(rng(66)),
    igloo: P.makeIgloo(R),
    cavern: P.makeCavern(R),
    crystals: [P.makeCrystals(R), P.makeCrystals(R)],
    fallen: P.makeFallenTree(R),
    tower: P.makeTower(R),
    obelisk: P.makeObelisk(R),
    altar: P.makeAltar(R),
    falls: P.makeFrozenFalls(R),
    chapel: P.makeChapel(R),
  };
}
