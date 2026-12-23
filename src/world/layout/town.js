// The town beside the forest: which house stands where. Streets are lanes like all others (design.js), houses line up along them with
// their fronts to the street. Facing is local +z, sizes in m. Pure data, the models are in assets/props/town.js.
import { rng } from '../../core/rng.js';

/** Footprint [width, depth] of each house, how many signs it carries (tall: which of them stand upright) and whether its windows throw light on the street. */
export const HOUSES = {
  machiya: { w: 7.4, d: 8.4 }, izakaya: { w: 6.4, d: 7.2, signs: 1 }, kura: { w: 5.4, d: 6.6 },
  shop: { w: 6.8, d: 8, signs: 2, tall: [1] }, pencil: { w: 4.8, d: 8.4, signs: 3, tall: [0, 1, 2] }, flats: { w: 10.6, d: 9, signs: 1 },
};
// What stands on which street: houses in turn, metres kept free at both ends, metres between street edge and front.
const STREETS = [
  { road: 'laternengasse', from: 4, to: 6, gap: 0.5, row: ['machiya', 'izakaya', 'machiya', 'shop', 'machiya', 'kura', 'izakaya', 'machiya'], pole: 0, strings: 19 },
  { road: 'neonstrasse', from: 26, to: 30, gap: 0.5, row: ['pencil', 'shop', 'flats', 'pencil', 'izakaya', 'shop', 'pencil', 'flats', 'shop'], pole: 25, vending: true },
  { road: 'kirschgasse', from: 26, to: 30, gap: 0.6, row: ['machiya', 'kura', 'shop', 'machiya', 'flats', 'izakaya', 'kura', 'machiya'], pole: 27, vending: true },
];

/** 1 between the houses, 0 out in the forest, blends over some 25 m at the gates of the town. */
export const TOWN = [70, 4, 182, 276], EDGE = 25; // x and z from, x and z to
export const townAt = (x, z) => { const d = Math.max(TOWN[0] - x, x - TOWN[2], TOWN[1] - z, z - TOWN[3], 0), k = Math.max(0, 1 - d / EDGE); return k * k * (3 - 2 * k); };

const beside = (r, i, side, off) => { const l = side * (r.width[i] / 2 + off); return { x: r.x[i] + r.tz[i] * l, z: r.z[i] - r.tx[i] * l }; };
/** In a bend or just behind it, where cars slide out: nothing stands in front of the houses there. */
const bend = (r, i) => { const n = Math.round(12 / r.step); for (let k = Math.max(0, i - n); k <= Math.min(r.n - 1, i + n); k++) if (Math.abs(r.curvature[k]) > 1 / 45) return true; return false; };
const corners = (h, grow = 0) => { const s = Math.sin(h.rot), c = Math.cos(h.rot), a = h.w / 2 + grow, b = h.d / 2 + grow; return [[-a, -b], [a, -b], [a, b], [-a, b], [0, b], [0, -b], [a, 0], [-a, 0]].map(([x, z]) => [h.x + x * c + z * s, h.z - x * s + z * c]); };
/** Do two houses overlap? Separating axes of both rectangles. */
function overlap(p, q) {
  if (Math.hypot(p.x - q.x, p.z - q.z) > 15) return false;
  const P = corners(p, 0.12).slice(0, 4), Q = corners(q, 0.12).slice(0, 4);
  for (const h of [p, q]) for (const a of [h.rot, h.rot + Math.PI / 2]) {
    const s = Math.sin(a), c = Math.cos(a), f = L => L.map(([x, z]) => x * s + z * c), A = f(P), B = f(Q);
    if (Math.max(...A) < Math.min(...B) || Math.max(...B) < Math.min(...A)) return false;
  }
  return true;
}

/** Pictures a house shows when its signs start at number n, as the shader works them out (props/material.js): wide boards 0 to 15, tall ones from 16. */
const pictures = (type, n) => [n * 7 % 16, ...(HOUSES[type].tall || []).map(q => 16 + ((n + q) * 7 + (210 + q) * 5) % 13)];
/** The first number whose pictures do not hang nearby already, so that no two neighbours run the same shop. */
function pickSigns(h, houses, from) {
  const near = houses.filter(q => q.signs.length && Math.hypot(q.x - h.x, q.z - h.z) < 60).map(q => ({ d: Math.hypot(q.x - h.x, q.z - h.z), p: pictures(q.type, q.signs[0]) })); let best = from, low = Infinity;
  for (let j = 0; j < 208; j++) { const n = (from + j) % 208, p = pictures(h.type, n); let cost = 0; for (const q of near) for (const k of p) if (q.p.includes(k)) cost += 1 / q.d ** 2; if (cost < low - 1e-9) { low = cost; best = n; } }
  return best;
}

/** -> { houses, extras, pads }. Runs before the terrain is finished, so heights come from the lanes. */
export function planTown(roads, seed) {
  const r = rng(seed + 4711), houses = [], extras = [], o = {}; let sign = 0;
  const free = h => corners(h).every(([x, z]) => roads.nearestRoad(x, z, o).edge > 0.3) && !houses.some(q => overlap(h, q));
  for (const S of STREETS) {
    const R = roads.byId[S.road], end = R.n - 1 - S.to / R.step;
    for (const side of [1, -1]) {
      let k = side > 0 ? 0 : 3, at = S.from / R.step;
      while (at < end) {
        const type = S.row[k % S.row.length], T = HOUSES[type], half = T.w / 2 / R.step, i = Math.round(at + half);
        if (i + half > end) break;
        // On the inside of a bend the corners of a flat front would stand in the street, so the house moves back a little.
        let done = false;
        for (let back = 0; back <= 1.6 && !done; back += 0.4) {
          const p = beside(R, i, side, S.gap + back + T.d / 2), h = { type, ...p, y: R.y[i] - 0.02, rot: Math.atan2(R.tx[i], R.tz[i]) - side * Math.PI / 2, w: T.w, d: T.d, tone: r.int(0, 5), signs: [] };
          if (!free(h)) continue;
          if (T.signs) { sign = pickSigns(h, houses, sign); for (let q = 0; q < T.signs; q++) h.signs.push(sign + q); sign += T.signs; }
          houses.push(h); done = true; at = i + half + r.range(0.25, 1.1) / R.step; k++;
        }
        if (!done) at += 1.5 / R.step;
      }
    }
    // Steel rails on the outside of the bends lead a car around and not into the corners of the houses.
    for (let i = 1; i < R.n; i++) {
      if (Math.abs(R.curvature[i]) < 1 / 45) continue;
      let j = i; while (j + 1 < R.n && Math.abs(R.curvature[j + 1]) >= 1 / 45) j++;
      const m = (i + j) >> 1, w = Math.min(m, R.n - 1 - m, Math.round(5 / R.step)), side = ((R.x[m - w] + R.x[m + w]) / 2 - R.x[m]) * R.tz[m] - ((R.z[m - w] + R.z[m + w]) / 2 - R.z[m]) * R.tx[m] > 0 ? -1 : 1;
      const a = Math.max(0, i - Math.round(7 / R.step)), b = Math.min(R.n - 1, j + Math.round(7 / R.step)), n = Math.round((b - a) * R.step / 3.1), run = []; i = j;
      const at = k => { const q = Math.round(a + (b - a) * k / n); return beside(R, q, side, k === 0 || k === n ? 0.8 : 0.35); };
      for (let k = 0; k < n; k++) {
        const p = at(k), q = at(k + 1); if (roads.nearestRoad(p.x, p.z, o).edge < 0.2 || roads.nearestRoad(q.x, q.z, o).edge < 0.2) { run.push(null); continue; }
        const l = Math.hypot(q.x - p.x, q.z - p.z); run.push({ type: 'guardrail', x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, rot: Math.atan2(q.x - p.x, q.z - p.z), length: l, side });
      }
      for (let k = 0; k < n; k++) { let c = 0; while (run[k + c]) c++; if (c > 2) for (let e = 0; e < c; e++) extras.push({ ...run[k + e], ends: (e ? 0 : 1) | (e < c - 1 ? 0 : 2) }); k += c; } // a piece or two between crossing lanes would only be in the way
    }
    // Poles with wires stand on the outer side, lanterns hang across the street.
    if (S.pole) {
      let last = null; const side = S.road === 'kirschgasse' ? 1 : -1;
      for (let at = S.from + 6; at < R.length - S.to; at += S.pole) {
        const i = Math.round(at / R.step), p = beside(R, i, side, -0.05), pole = { type: 'utilityPole', ...p, y: R.y[i] - 0.05, rot: Math.atan2(R.tx[i], R.tz[i]) - side * Math.PI / 2, lit: true };
        if (roads.nearestRoad(p.x, p.z, o).edge < -0.3 || bend(R, i)) { last = null; continue; }
        extras.push(pole);
        if (last) { const l = Math.hypot(p.x - last.x, p.z - last.z); if (l < 40) extras.push({ type: 'wires', x: (p.x + last.x) / 2, y: (pole.y + last.y) / 2, z: (p.z + last.z) / 2, rot: Math.atan2(p.x - last.x, p.z - last.z), length: l, pitch: Math.atan2(pole.y - last.y, l) }); }
        last = pole;
      }
    }
    if (S.strings) for (let at = 14; at < R.length - 8; at += S.strings) { const i = Math.round(at / R.step); extras.push({ type: 'lanternString', x: R.x[i], y: R.y[i], z: R.z[i], rot: Math.atan2(R.tx[i], R.tz[i]), w: R.width[i] + 0.5, h: 5, lit: true }); }
    if (S.vending) houses.filter(h => (h.type === 'flats' || h.type === 'kura') && h.x).forEach((h, n) => {
      const n0 = roads.nearestRoad(h.x, h.z, o); if (h.vending || n0.road !== R || bend(R, n0.index)) return; h.vending = true;
      const side = n % 2 ? 1 : -1, x = side * (h.w / 2 - 0.85), z = h.d / 2 + 0.36; extras.push({ type: 'vending', x: h.x + x * Math.cos(h.rot) + z * Math.sin(h.rot), y: h.y, z: h.z - x * Math.sin(h.rot) + z * Math.cos(h.rot), rot: h.rot, tone: n % 3, lit: true });
    });
  }
  // The red gate at the entrance.
  { const R = roads.byId.torgasse, i = R.n - 1 - Math.round(52 / R.step); extras.push({ type: 'torii', x: R.x[i], y: R.y[i], z: R.z[i], rot: Math.atan2(R.tx[i], R.tz[i]), w: R.width[i] + 1.6, h: 6.2, order: 99, rope: true }); }
  const pads = houses.map(h => ({ id: 'house', x: h.x, z: h.z, r: Math.max(h.w, h.d) / 2, soft: 4, y: h.y }));
  return { houses, extras, pads };
}
