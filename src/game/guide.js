// Where to go: the way ahead as a line of points, how fast each point can be taken, and the next bend.
//   Race: the route itself. Free drive: the shortest way over the lanes to the next stone lantern, planned again when the player leaves it.
const GRIP = 7.4, BRAKE = 5.6, FAST = 72; // m/s2 in bends, m/s2 on the brakes, m/s on a straight
const BEND = 1 / 85, LEAST = 0.42;         // curvature where a bend begins, and the turn in rad that is worth a hint
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Adds speed limits (corner speed, then backwards along the brakes) and the list of bends to a line { n, step, x, z, k, closed }. */
function study(p) {
  const { n, step, k, closed } = p, limit = p.limit = new Float32Array(n), at = i => (closed ? (i + n) % n : i);
  for (let i = 0; i < n; i++) limit[i] = Math.min(FAST, Math.sqrt(GRIP / Math.max(1e-4, Math.abs(k[i]))));
  if (!closed) limit[n - 1] = 5;
  for (let i = (closed ? 2 * n : n - 1) - 1; i >= 0; i--) { const a = at(i), b = at(i + 1); limit[a] = Math.min(limit[a], Math.sqrt(limit[b] ** 2 + 2 * BRAKE * step)); }
  p.bends = []; let cur = null, gap = 0;
  const close = () => { if (cur && Math.abs(cur.angle) > LEAST) p.bends.push(cur); cur = null; };
  let first = 0; if (closed) while (first < n - 1 && Math.abs(k[first]) > BEND) first++; // begin on a straight, so no bend is cut in two
  for (let q = 0; q < n; q++) {
    const i = at(first + q), side = Math.abs(k[i]) > BEND ? Math.sign(k[i]) : 0;
    if (cur && (side ? side !== cur.side : ++gap * step > 9)) close();
    if (!side) continue; gap = 0;
    cur ||= { from: i, side, angle: 0, tight: 0 }; cur.to = i; cur.angle += k[i] * step; cur.tight = Math.max(cur.tight, Math.abs(k[i]));
  }
  close(); return p;
}

export function createGuide(layout) {
  const { roads } = layout, near = {}, lines = new Map();
  const g = { path: null, index: 0, goal: null, off: 0, left: 0 }; let lost = 0, turned = 0;

  const endOf = (r, dir) => (dir > 0 ? r.n - 1 : 0);
  const node = (r, dir) => (dir > 0 ? r.to : r.from);
  // Lanes meet like railway switches: a car may only pass on to a lane that goes on in its direction.
  const follows = (a, da, b, db) => { const i = endOf(a, da), j = endOf(b, -db); return (a.tx[i] * b.tx[j] + a.tz[i] * b.tz[j]) * da * db > 0.3; };
  const states = roads.flatMap(road => [1, -1].map(dir => ({ road, dir, next: [] })));
  for (const s of states) for (const q of states) if (node(s.road, s.dir) === node(q.road, -q.dir) && follows(s.road, s.dir, q.road, q.dir)) s.next.push(q);

  /** Length of the shortest way from the car to the start of every lane in both directions. The two ways to leave the own lane are states of their own. */
  function search(x, z, heading) {
    const n = layout.nearestRoad(x, z, near), cost = new Map(), from = new Map(), open = [];
    const reach = (q, c, s) => { if (c < (cost.get(q) ?? Infinity)) { cost.set(q, c); from.set(q, s); open.push(q); } };
    const start = states.filter(s => s.road === n.road).map(s => {
      const back = Math.cos(wrap(Math.atan2(n.road.tx[n.index] * s.dir, n.road.tz[n.index] * s.dir) - heading)) < -0.2; // turning round costs as much as 220 m
      return { ...s, here: true, extra: back ? 220 : 0 };
    });
    for (const s of start) for (const q of s.next) reach(q, s.extra + (s.dir > 0 ? n.road.length - n.s : n.s), s);
    while (open.length) { open.sort((a, b) => cost.get(b) - cost.get(a)); const s = open.pop(), c = cost.get(s) + s.road.length; for (const q of s.next) reach(q, c, s); }
    return { road: n.road, index: n.index, s: n.s, start, cost, from };
  }
  /** Best way of a finished search to one spot beside a lane. */
  function best(f, spot) {
    const e = layout.nearestRoad(spot.x, spot.z, {}); let out = null;
    const offer = (length, state) => { if (!out || length < out.length) out = { length, state, index: e.index }; };
    if (e.road === f.road) for (const s of f.start) { const d = (e.s - f.s) * s.dir; if (d >= 0) offer(d + s.extra, s); }
    for (const [s, c] of f.cost) if (s.road === e.road) offer(c + (s.dir > 0 ? e.s : e.road.length - e.s), s);
    return out;
  }
  function build(f, way, spot) {
    const x = [], z = [], k = [], add = (r, dir, a, b) => { for (let i = a; dir > 0 ? i <= b : i >= b; i += dir) { x.push(r.x[i]); z.push(r.z[i]); k.push(r.curvature[i] * dir); } };
    const legs = [way.state]; while (!legs[0].here) legs.unshift(f.from.get(legs[0]));
    legs.forEach((s, i) => add(s.road, s.dir, i ? endOf(s.road, -s.dir) : f.index, i === legs.length - 1 ? way.index : endOf(s.road, s.dir)));
    // The last metres leave the lane.
    const ex = x[x.length - 1], ez = z[z.length - 1], d = Math.hypot(spot.x - ex, spot.z - ez), m = Math.floor(d - 2.5); for (let i = 1; i <= m; i++) { x.push(ex + (spot.x - ex) * i / d); z.push(ez + (spot.z - ez) * i / d); k.push(0); }
    return study({ n: x.length, step: 1, x: Float32Array.from(x), z: Float32Array.from(z), k: Float32Array.from(k), closed: false });
  }
  function locate(x, z, wide) {
    const p = g.path, a = wide ? 0 : g.index - 20, b = wide ? p.n : g.index + 50; let bd = Infinity, bi = g.index;
    for (let i = a; i < b; i++) { const j = p.closed ? (i + p.n) % p.n : i; if (j < 0 || j >= p.n) continue; const d = (p.x[j] - x) ** 2 + (p.z[j] - z) ** 2; if (d < bd) { bd = d; bi = j; } }
    g.index = bi; g.off = Math.sqrt(bd); g.left = p.closed ? 0 : (p.n - 1 - bi) * p.step;
  }

  return Object.assign(g, {
    /** Angle from the nose to a point of the way `reach` metres ahead, positive = left. null when the car is not on its way. */
    aim(x, z, heading, reach) {
      const p = g.path; if (!p || g.off > 7) return null; let i = g.index + Math.round(reach / p.step); if (p.closed) i %= p.n; else if (i >= p.n) return null;
      const a = wrap(Math.atan2(p.x[i] - x, p.z[i] - z) - heading); return Math.abs(a) < 0.7 ? a : null;
    },
    clear() { g.path = g.goal = null; g.index = 0; g.off = 0; },
    route(r) { if (!lines.has(r.id)) lines.set(r.id, study({ n: r.line.n, step: r.line.step, x: r.line.x, z: r.line.z, k: r.line.curvature, closed: true })); g.path = lines.get(r.id); g.goal = null; g.index = 0; g.off = 0; },
    /** spots: [{ id, x, z, name }] that can be the goal, keep = id to stay with, skip = id to leave out if there is another one. */
    plan(spots, x, z, heading, { keep, skip } = {}) {
      const f = search(x, z, heading), pool = spots.some(s => s.id === keep) ? spots.filter(s => s.id === keep) : spots.length > 1 ? spots.filter(s => s.id !== skip) : spots; let way = null, goal = null;
      for (const s of pool) { const w = best(f, s); if (w && (!way || w.length < way.length)) { way = w; goal = s; } }
      lost = turned = 0; if (!way) return this.clear(); g.goal = goal; g.path = build(f, way, goal); g.index = 0; locate(x, z, true);
    },
    /** Follows the car. True when a new plan is due: the car has left the way or drives against it. */
    update(dt, x, z, heading, speed) {
      if (!g.path) return false; locate(x, z, false); const p = g.path, a = g.index, b = p.closed ? (a + 1) % p.n : Math.min(p.n - 1, a + 1), h = b === a ? heading : Math.atan2(p.x[b] - p.x[a], p.z[b] - p.z[a]);
      g.against = Math.cos(h - heading) < -0.35; lost = g.off > 15 ? lost + dt : 0; turned = g.against && speed > 4 ? turned + dt : 0; return lost > 0.7 || turned > 1.6;
    },
    /** The next bend within `reach` metres: { dist, angle (+ = left), tight } or null. */
    bend(reach = 170) {
      const p = g.path; if (!p) return null; let out = null, bd = Infinity;
      for (const b of p.bends) { let d = b.from - g.index, e = b.to - g.index; if (p.closed) { if (e < 0) { d += p.n; e += p.n; } if (d > p.n / 2 && e > p.n) { d -= p.n; e -= p.n; } } if (e * p.step < 6 || d * p.step > reach || d >= bd) continue; bd = d; out = b; }
      return out && { dist: Math.max(0, bd * p.step), angle: out.angle, tight: out.tight };
    },
  });
}
