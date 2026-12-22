// A bot that walks every road with the game's own movement code and reports where it gets stuck.
// In the browser console, on the title screen:
//   (await import('/tools/walk-roads.js')).walkRoads()            everything (takes a few seconds)
//   (await import('/tools/walk-roads.js')).walkRoads({ only: ['mirror'], lanes: [0] })
// lanes: how far beside the middle of the road to walk. It moves the hero about, so reload afterwards.
export function walkRoads({ lanes = [0, -22, 22, -45, 45], only = null } = {}) {
  const G = window.__game, w = G.world, p = G.player, report = [];
  if (G.game.state !== 'title') return 'Run this on the title screen, so no game is disturbed.';
  p.god = true;
  for (const t of w.trails) {
    if (only && !only.includes(t.dest.id)) continue;
    for (const back of [false, true]) for (const keys of [false, true]) for (const lane of lanes) {
      const P = t.pts.filter((q) => Math.hypot(q[0] - w.hub.x, q[1] - w.hub.y) > 70 && Math.hypot(q[0] - t.dest.x, q[1] - t.dest.y) > t.dest.r * 0.5);
      if (back) P.reverse();
      p.x = P[0][0]; p.y = P[0][1]; p.vx = p.vy = 0;
      let at = 0, still = 0, middle = 0;
      const input = { m: { x: 0, y: 0 }, move: () => input.m, pressed: () => false, held: () => false, aimAt: null };
      for (let f = 0; f < 60 * 400 && at < P.length - 12; f++) {
        let near = at, d0 = 1e9;
        for (let k = Math.max(0, at - 12); k < Math.min(P.length, at + 26); k++) { const d = Math.hypot(P[k][0] - p.x, P[k][1] - p.y); if (d < d0) { d0 = d; near = k; } }
        if (near > at) { at = near; still = 0; } else still++;
        if (still === 60) middle = 120; // someone who gets nowhere for a second steers back to the road
        const k = Math.min(P.length - 1, at + 11), a0 = P[Math.max(0, k - 4)], b0 = P[Math.min(P.length - 1, k + 4)], L = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) || 1, off = middle-- > 0 ? 0 : lane;
        let a = Math.atan2(P[k][1] + ((b0[0] - a0[0]) / L) * off - p.y, P[k][0] - ((b0[1] - a0[1]) / L) * off - p.x);
        if (keys) a = Math.round(a / (Math.PI / 4)) * (Math.PI / 4); // a keyboard has eight directions
        input.m = { x: Math.cos(a), y: Math.sin(a) };
        p.update(1 / 60, input, w, false, G.combat);
        if (still > 180) { report.push({ road: t.dest.id, back, keys, lane, x: Math.round(p.x), y: Math.round(p.y) }); at = Math.min(P.length - 1, at + 14); p.x = P[at][0]; p.y = P[at][1]; still = 0; }
      }
    }
  }
  p.god = false; p.x = w.start.x; p.y = w.start.y; p.vx = p.vy = 0;
  return report;
}
