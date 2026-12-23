// Damage: every hard hit leaves a dent where it happened and costs a bit of the car. Gates mend a little, lanterns and a reset mend all of it.
//   health 0..1     what is left        dents[]   { x, y, z, nx, ny, nz, depth, radius } in car space, n points into the body
const MAX = 8, SOFT = 2.2, LIMP = 0.55; // dents kept, m/s a hit may have without harm, share of the engine power that always stays
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const MEND = { gate: 0.08, lantern: 1 };

export function createDamage(spec) {
  const s = { health: 1, dents: [], version: 0, last: 0 }; let quiet = 0;
  const half = spec.width / 2 - 0.55, front = spec.noseZ - 0.55, rear = spec.tailZ + 0.55, p = [0, 0, 0];
  /** world point to car space */
  function toCar(st, w) {
    const [x, y, z, k] = st.quat, dx = w[0] - st.pos[0], dy = w[1] - st.pos[1], dz = w[2] - st.pos[2], tx = 2 * (z * dy - y * dz), ty = 2 * (x * dz - z * dx), tz = 2 * (y * dx - x * dy); // turned back by the conjugate
    p[0] = dx + k * tx + (z * ty - y * tz); p[1] = dy + k * ty + (x * tz - z * tx); p[2] = dz + k * tz + (y * tx - x * ty); return p;
  }
  function dent(at, hit) {
    let nu = at[0] - clamp(at[0], -half, half), nv = at[2] - clamp(at[2], rear, front); const l = Math.hypot(nu, nv); if (l < 0.05) return; nu /= l; nv /= l;
    const x = clamp(at[0], -half, half) + nu * 0.55, z = clamp(at[2], rear, front) + nv * 0.55, y = Math.abs(nv) > 0.7 ? 0.56 : 0.58, add = clamp((hit - SOFT) * 0.024, 0.025, 0.15);
    let d = s.dents.find(q => Math.hypot(q.x - x, q.z - z) < 0.42);
    if (d) { d.depth = Math.min(0.26, d.depth + add * 0.7); d.radius = Math.min(0.66, d.radius + add * 0.5); }
    else { d = { x, y, z, nx: -nu, ny: -0.12, nz: -nv, depth: add, radius: 0.34 + add * 1.7 }; if (s.dents.length >= MAX) s.dents.sort((a, b) => b.depth - a.depth).pop(); s.dents.push(d); }
    s.version++;
  }
  return {
    state: s,
    /** Share of the engine power that is left. The first scratches cost nothing. */
    get power() { return LIMP + (1 - LIMP) * clamp(s.health / 0.7, 0, 1); },
    /** Call after every physics step. Returns 0..1, how heavy a new hit was. mode: 'full', 'look' = dents only, 'off'. */
    update(dt, st, mode = 'full') {
      quiet -= dt; if (mode === 'off' || st.impactKind !== 'solid' || st.impact <= SOFT || quiet > 0) return 0; quiet = 0.16; // one crash is one hit, not one per frame
      dent(toCar(st, st.impactPos), st.impact); s.last = clamp((st.impact - SOFT) / 11, 0.05, 1); if (mode === 'full') s.health = Math.max(0, s.health - (st.impact - SOFT) * 0.022); return s.last;
    },
    mend(v = 1) {
      const was = s.health; s.health = Math.min(1, s.health + v); if (v >= 1) { if (s.dents.length) s.version++; s.dents.length = 0; } return s.health - was;
    },
    toCar,
  };
}
