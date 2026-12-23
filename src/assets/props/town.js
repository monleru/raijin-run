// The Japanese town: old wooden houses, shops with lit signs, narrow towers, flats, vending machines, poles and wires.
// Origin on the ground in the middle of the footprint, front is +z. Footprints are listed in world/layout/town.js.
import { L, PART } from './layers.js';

const DARK = { layer: L.board, tint: [0.30, 0.25, 0.21], age: 0.55, moss: 0.03 }, BROWN = { layer: L.board, tint: [0.52, 0.40, 0.29], age: 0.35, moss: 0.03 };
const WALL = { layer: L.cloth, tint: [1.42, 1.38, 1.28], age: 1, moss: 0, part: PART.paint }, PLAIN = { ...WALL, part: PART.plain }, CONCRETE = { ...PLAIN, tint: [0.74, 0.73, 0.70] }, GREY = { ...PLAIN, tint: [0.36, 0.37, 0.39] }, ALU = { ...PLAIN, tint: [0.95, 0.96, 0.97] }, BLACK = { ...PLAIN, tint: [0.07, 0.07, 0.08] };
const TILE = { layer: L.granite, tint: [0.40, 0.44, 0.50], age: 0, moss: 0.08 }, PAPER = { layer: L.cloth, tint: [1.12, 1.06, 0.92], moss: 0, age: 0.7, part: PART.window }, NEON = { ...PLAIN, part: PART.neon };
const RED = [1.5, 0.12, 0.05], PINK = [1.6, 0.16, 0.75], CYAN = [0.12, 1.1, 1.6], AMBER = [1.6, 0.75, 0.15];
/** Sign faces: lit picture number `n` of this house, taken from the atlas in signs of text.js. */
export const WIDE = 200, TALL = 210;

const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const box = (k, b, x, y, z, w, h, d, yaw = 0) => k.with(b, () => k.at(x, y, z, 0, yaw, 0, () => k.plate(rect(w, h), d, { bevel: 0 })));
const sign = (k, code, x, y, z, w, h, yaw = 0, both = false, d = 0.14) => k.with({ ...PLAIN, part: PART.sign }, () => k.at(x, y, z, 0, yaw, 0, () => { const a = [-w / 2, -h / 2, w / 2, h / 2]; k.plate(rect(w, h), d, { bevel: 0, code, label: a, labelBack: both ? a : null }); }));
/** Lit window. nx, ny: panes, drawn by the shader; the frame is real near the camera. */
function pane(k, x, y, z, w, h, nx, ny, yaw = 0, frame = DARK) {
  const glass = frame !== DARK && frame !== BROWN; k.with(glass ? { ...PLAIN, part: PART.glass, age: k.r() } : PAPER, () => k.at(x, y, z, 0, yaw, 0, () => k.plate(rect(w, h), 0.02, { bevel: 0, code: nx + ny * 16, label: [-w * 0.8, -h * 0.8, w * 0.8, h * 0.8] })));
  if (k.lod < 2) k.at(x, y, z, 0, yaw, 0, () => { for (const s of [-1, 1]) { box(k, frame, s * w / 2, 0, 0.02, 0.06, h + 0.06, 0.07); box(k, frame, 0, s * h / 2, 0.02, w + 0.06, 0.06, 0.07); } });
}
/** Upright bars in front of a window or a wall. */
function bars(k, x, y, z, w, h, every = 0.17, b = DARK) {
  if (k.lod > 1) return; const n = Math.round(w / every / (k.lod ? 2 : 1));
  for (let i = 0; i <= n; i++) box(k, b, x - w / 2 + w * i / n, y, z, k.lod ? 0.085 : 0.06, h, 0.05); for (const s of k.lod ? [] : [-1, 0.2, 1]) box(k, b, x, y + s * h / 2, z - 0.01, w, 0.05, 0.04);
}
/** One slope of round tiles from the eave up to the ridge. dir 1 = falls towards +z. */
function slope(k, w, zEave, yEave, zTop, yTop, { soffit = DARK, x = 0 } = {}) {
  const dir = Math.sign(zEave - zTop), ribs = Math.round(w / 0.29), n = k.lod === 0 ? ribs * 4 : k.lod === 1 ? ribs * 2 : 1, rows = k.lod === 0 ? Math.round(Math.abs(zEave - zTop) / 0.3) : 1, th = 0.13, vs = [];
  for (let i = 0; i <= rows; i++) { if (i && i < rows) vs.push(i / rows - 0.004); vs.push(i / rows); }
  const at = (u, v, lift) => [x + dir * (u - 0.5) * w, yEave + (yTop - yEave) * v + lift, zEave + (zTop - zEave) * v], bump = (u, v) => (k.lod > 1 ? 0.03 : 0.052 * Math.abs(Math.sin(u * ribs * Math.PI))) + (k.lod === 0 ? 0.022 * (1 - (v * rows - Math.floor(v * rows + 1e-6))) : 0);
  k.with(TILE, () => k.grid(n, vs, (u, v) => at(u, v, bump(u, v)), (u, v) => [u * w / 0.8, v * Math.abs(zEave - zTop) / 0.8], { crease: 62 }));
  k.with(soffit, () => k.grid(1, 1, (u, v) => at(1 - u, v, -th), (u, v) => [u * w / 1.6, v], {}));
  const l = Math.hypot(zEave - zTop, yEave - yTop); for (const s of [-1, 1]) k.with(DARK, () => k.timber([x + s * (w / 2 - 0.03), yEave - th * 0.55, zEave], [x + s * (w / 2 - 0.03), yTop - th * 0.55, zTop], 0.06, 0.2, { bevel: 0, bend: 0, twist: 0, seg: 1, extra: 0.01 * l }));
  box(k, DARK, x, yEave - 0.045, zEave - dir * 0.02, w, 0.15, 0.05);
  if (k.lod === 0) for (let i = 0; i < ribs; i++) k.with(TILE, () => k.at(x - w / 2 + (i + 0.5) * w / ribs, yEave + 0.02, zEave, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0, () => k.lathe([[0.062, -0.03], [0.062, 0.03, 1], [0, 0.034]], 7)));
}
/** Gable roof with the ridge along x, gable walls and ridge tiles. */
function gable(k, w, d, y, rise, { over = 0.75, side = 0.45, wall = WALL } = {}) {
  const W = w + side * 2, e = d / 2 + over, drop = rise * over / (d / 2); slope(k, W, e, y - drop, 0, y + rise); slope(k, W, -e, y - drop, 0, y + rise);
  for (const s of [-1, 1]) k.with(wall, () => k.at(s * (w / 2 - 0.05), y, 0, 0, s * Math.PI / 2, 0, () => k.plate([[-d / 2, -0.02], [d / 2, -0.02], [0, rise - 0.12]], 0.1, { bevel: 0 })));
  box(k, TILE, 0, y + rise + 0.10, 0, W - 0.05, 0.26, 0.24); if (k.lod < 2) { box(k, TILE, 0, y + rise + 0.25, 0, W - 0.02, 0.07, 0.34); for (const s of [-1, 1]) box(k, TILE, s * (W / 2), y + rise + 0.18, 0, 0.12, 0.5, 0.42); }
}
/** Split curtain over a door. */
function noren(k, x, y, z, w, h, tint, parts = 4) {
  const fine = k.lod === 0; k.with({ layer: L.cloth, tint, moss: 0, age: 0, part: PART.cloth }, () => { for (let i = 0; i < parts; i++) { const ww = w / parts, x0 = x - w / 2 + i * ww, ph = k.r() * 6; for (const s of [1, -1]) k.grid(fine ? 5 : 1, fine ? 4 : 1, (u, v) => { const a = s > 0 ? u : 1 - u; return [x0 + 0.01 + a * (ww - 0.02), y - (1 - v) * h, z + (1 - v) * 0.04 * Math.sin(a * 5 + ph) + s * 0.002]; }, (u, v) => [u * ww * 5, v * 3], { crease: 80, wear: (u, v) => (1 - v) * 0.9 }); } });
  box(k, BROWN, x, y, z, w + 0.2, 0.035, 0.035);
}
/** Paper lantern, lit at night. */
function chochin(k, x, y, z, r = 0.2, h = 0.5, tint = RED) {
  k.at(x, y, z, 0, 0, 0, () => { k.with({ ...NEON, tint }, () => { const n = k.lod === 0 ? 8 : 4; k.lathe(Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1; return [r * (0.55 + 0.45 * Math.sqrt(1 - t * t * 0.96)) * (k.lod === 0 && i % 2 ? 0.955 : 1), t * h / 2]; }), 12, { wear: () => 0.55 }); }); for (const s of [-1, 1]) k.with(BLACK, () => k.at(0, s * (h / 2 + 0.02), 0, 0, 0, 0, () => k.lathe([[0.001, -0.03], [r * 0.62, -0.03, 1], [r * 0.62, 0.03, 1], [0.001, 0.03]], 10))); });
}
/** Outdoor unit of an air conditioner with its fan. */
function aircon(k, x, y, z, yaw = 0) { if (k.lod > 1) return; k.at(x, y, z, 0, yaw, 0, () => { box(k, ALU, 0, 0.3, 0, 0.8, 0.58, 0.3); box(k, GREY, -0.12, 0.3, 0.153, 0.46, 0.46, 0.01); if (k.lod === 0) for (let i = 0; i < 5; i++) box(k, ALU, -0.12, 0.12 + i * 0.09, 0.162, 0.46, 0.014, 0.012); }); }
const pot = (k, x, z, s = 1) => { if (k.lod > 1) return; k.with({ ...PLAIN, tint: [0.62, 0.30, 0.18] }, () => k.at(x, 0.05, z, 0, 0, 0, () => k.lathe([[0.12 * s, 0], [0.17 * s, 0.26 * s, 1], [0.13 * s, 0.26 * s, 1], [0, 0.22 * s]], 10))); k.with({ layer: L.moss, tint: [0.7, 0.95, 0.5], moss: 0, age: 0 }, () => k.at(x, 0.05 + 0.42 * s, z, 0, 0, 0, () => k.lathe([[0.05, -0.2 * s], [0.24 * s, -0.05 * s], [0.26 * s, 0.1 * s], [0.12 * s, 0.28 * s], [0, 0.32 * s]], 9, { shape: a => 1 + 0.2 * Math.sin(a * 3 + s * 9) }))); };
const base = (k, w, d) => box(k, CONCRETE, 0, -0.35, 0, w - 0.06, 1.0, d - 0.06);

/** Two-storey town house of dark timber, plaster and tiles. */
export function machiya(k, { w = 7.4, d = 8.4 } = {}) {
  k.coarse = true; w -= 0.5; d -= 1.3; k.at(0, 0, -0.35, 0, 0, 0, () => {
    const f = d / 2, H1 = 2.95, H2 = 5.15; base(k, w, d);
    box(k, WALL, 0, (H2 + 0.1) / 2, -0.12, w, H2 - 0.1, d - 0.3); for (const s of [-1, 1]) box(k, DARK, s * (w / 2 + 0.01), 1.05, -0.12, 0.05, 1.9, d - 0.28);
    // ground floor: lattice left and right, sliding doors behind a curtain in the middle
    box(k, DARK, 0, 1.5, f - 0.2, w - 0.02, 2.8, 0.06); for (const x of [-w / 2 + 0.08, -0.95, 0.95, w / 2 - 0.08]) box(k, DARK, x, 1.5, f - 0.06, 0.15, 2.75, 0.17); box(k, DARK, 0, 2.52, f - 0.05, w, 0.2, 0.16); box(k, DARK, 0, 0.2, f - 0.05, w, 0.16, 0.16);
    const lw = w / 2 - 1.12; for (const s of [-1, 1]) { const x = s * (0.95 + lw / 2 + 0.05); pane(k, x, 1.45, f - 0.15, lw - 0.1, 2.0, 0, 0); bars(k, x, 1.38, f - 0.03, lw - 0.06, 2.24, 0.165); if (k.lod < 2) box(k, BROWN, x, 0.36, f + 0.12, lw, 0.05, 0.34); }
    for (const s of [-1, 1]) pane(k, s * 0.44, 1.32, f - 0.14 + s * 0.02, 0.86, 2.1, 3, 6); noren(k, 0, 2.38, f + 0.06, 1.74, 0.8, [0.045, 0.065, 0.13]);
    // pent roof, upper floor with a band of low latticed windows
    slope(k, w + 0.5, f + 0.95, H1 - 0.22, f - 0.28, H1 + 0.24); for (const x of [-w * 0.27, w * 0.27]) { box(k, DARK, x, 4.12, f - 0.26, w * 0.4, 1.12, 0.05); pane(k, x, 4.12, f - 0.22, w * 0.37, 0.98, 6, 3); bars(k, x, 4.12, f - 0.14, w * 0.39, 1.06, 0.15); }
    for (const x of [-w / 2 + 0.07, 0, w / 2 - 0.07]) box(k, DARK, x, 4.15, f - 0.22, 0.13, 1.9, 0.1); box(k, DARK, 0, H2 - 0.08, f - 0.2, w, 0.16, 0.14);
    gable(k, w, d - 0.3, H2, 1.55, { over: 0.85, side: 0.3 }); chochin(k, 1.32, 1.98, f + 0.24, 0.15, 0.4, [1.6, 1.0, 0.42]); aircon(k, w / 2 + 0.22, 0.1, -1.4, Math.PI / 2); pot(k, -w / 2 + 0.5, f + 0.2); pot(k, -w / 2 + 0.95, f + 0.22, 0.75);
  });
}
/** Pub: one storey and a half, a long lit sign, red lanterns in a row. */
export function izakaya(k, { w = 6.4, d = 7.2 } = {}) {
  k.coarse = true; w -= 0.4; d -= 1.1; k.at(0, 0, -0.35, 0, 0, 0, () => {
    const f = d / 2, H = 4.0; base(k, w, d); box(k, BROWN, 0, H / 2, -0.1, w, H, d - 0.25);
    const n = k.lod === 0 ? 26 : k.lod === 1 ? 12 : 0; for (let i = 0; i < n; i++) box(k, DARK, -w / 2 + (i + 0.5) * w / n, 3.28, f - 0.2, w / n * 0.42, 1.3, 0.06);
    box(k, DARK, 0, 1.25, f - 0.2, w, 2.4, 0.07); for (const [x, ww] of [[-w * 0.32, w * 0.3], [w * 0.02, w * 0.3], [w * 0.35, w * 0.27]]) pane(k, x, 1.42, f - 0.13, ww, 1.75, 4, 3, 0, BROWN);
    for (const x of [-w / 2 + 0.08, w / 2 - 0.08, w * 0.19, -w * 0.15]) box(k, DARK, x, 1.3, f - 0.08, 0.14, 2.6, 0.16); noren(k, w * 0.02, 2.3, f + 0.02, w * 0.3, 0.62, [0.62, 0.05, 0.035], 5);
    slope(k, w + 0.6, f + 1.0, 2.56, f - 0.22, 2.98); sign(k, WIDE, 0, 3.52, f - 0.05, 3.0, 1.0); for (const s of [-1, 1]) if (k.lod < 2) box(k, DARK, s * 1.56, 3.52, f - 0.02, 0.1, 1.16, 0.2);
    const m = 6; for (let i = 0; i < m; i++) chochin(k, -w / 2 + 0.35 + i * (w - 0.7) / (m - 1), 2.12, f + 0.82, 0.17, 0.44, i % 3 === 2 ? [1.6, 1.05, 0.5] : RED);
    gable(k, w, d - 0.25, H, 1.25, { over: 0.7, side: 0.25, wall: BROWN });
    if (k.lod < 2) { for (const [x, y] of [[w / 2 - 0.4, 0.2], [w / 2 - 0.4, 0.52], [w / 2 - 0.85, 0.2]]) box(k, { ...PLAIN, tint: x > w / 2 - 0.6 ? [1.2, 0.75, 0.1] : [0.7, 0.08, 0.05] }, x, y, f + 0.25, 0.42, 0.3, 0.32); box(k, BLACK, -w / 2 + 0.5, 0.45, f + 0.4, 0.55, 0.85, 0.05); }
  });
}
/** White store house with thick walls and a dark foot. */
export function kura(k, { w = 5.4, d = 6.6 } = {}) {
  k.coarse = true; w -= 0.6; d -= 1.0; k.at(0, 0, -0.2, 0, 0, 0, () => {
    const f = d / 2, H = 4.9; base(k, w, d); box(k, { ...PLAIN, tint: [1.6, 1.58, 1.5] }, 0, H / 2 + 0.05, 0, w, H - 0.1, d); box(k, GREY, 0, 0.75, 0, w + 0.08, 1.5, d + 0.08);
    if (k.lod === 0) for (const [z, y, W] of [[f + 0.05, 0, w], [-f - 0.05, 0, w]]) for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) { const x0 = i * 0.55, a = 0.66; if (Math.abs(x0) + a * 0.75 > W / 2) continue; k.with({ ...PLAIN, tint: [1.45, 1.43, 1.36] }, () => k.at(x0, 0.76 + y, z, 0, 0, s * Math.PI / 4, () => k.plate(rect(1.9, 0.045), 0.03, { bevel: 0 }))); }
    box(k, { ...PLAIN, tint: [1.6, 1.58, 1.5] }, 0, 1.3, f + 0.08, 1.9, 2.5, 0.12); box(k, BLACK, 0, 1.2, f + 0.12, 1.5, 2.2, 0.08); pane(k, 0, 1.2, f + 0.15, 1.2, 1.9, 4, 5); bars(k, 0, 1.2, f + 0.2, 1.24, 1.95, 0.14);
    slope(k, 2.5, f + 0.85, 2.72, f - 0.02, 3.02); for (const z of [f + 0.02]) { box(k, { ...PLAIN, tint: [1.6, 1.58, 1.5] }, 0, 3.95, z, 1.3, 1.2, 0.14); box(k, BLACK, 0, 3.95, z + 0.05, 0.86, 0.8, 0.1); pane(k, 0, 3.95, z + 0.1, 0.8, 0.74, 3, 3); }
    box(k, { ...PLAIN, tint: [1.6, 1.58, 1.5] }, 0, H - 0.12, 0, w + 0.3, 0.3, d + 0.3); gable(k, w, d, H, 1.7, { over: 0.6, side: 0.4, wall: { ...PLAIN, tint: [1.6, 1.58, 1.5] } }); chochin(k, 1.2, 2.35, f + 0.6, 0.16, 0.42, RED);
  });
}
/** Shop of the sixties: flat front, striped awning, big sign, flats above. */
export function shop(k, { w = 6.8, d = 8 } = {}) {
  k.coarse = true; w -= 0.3; d -= 0.9; k.at(0, 0, -0.35, 0, 0, 0, () => {
    const f = d / 2, H = 7.1; base(k, w, d); box(k, WALL, 0, H / 2, -0.08, w, H, d - 0.16); box(k, CONCRETE, 0, H + 0.12, -0.08, w + 0.14, 0.26, d); box(k, GREY, 0, 1.35, f - 0.14, w - 0.3, 2.5, 0.06);
    for (let i = 0; i < 4; i++) pane(k, -w / 2 + 0.3 + (i + 0.5) * (w - 0.6) / 4, 1.32, f - 0.09, (w - 0.6) / 4 - 0.05, 2.3, i === 1 || i === 2 ? 1 : 2, i === 1 || i === 2 ? 2 : 3, 0, ALU);
    // awning in stripes
    const m = k.lod > 1 ? 1 : 14; for (let i = 0; i < m; i++) { const x0 = -w / 2 + i * w / m, x1 = x0 + w / m, t = m === 1 ? [1.1, 0.5, 0.42] : i % 2 ? [1.55, 1.5, 1.4] : [0.95, 0.09, 0.07]; k.with({ ...PLAIN, tint: t }, () => { for (const s of [1, -1]) k.grid(1, [0, 0.2, 1], (u, v) => { const x = s > 0 ? x0 + (x1 - x0) * u : x1 - (x1 - x0) * u; return v < 0.1 ? [x, 2.38, f + 1.12] : v < 0.5 ? [x, 2.6, f + 1.1] : [x, 3.02, f - 0.06]; }, (u, v) => [u, v], { crease: 30 }); }); }
    sign(k, WIDE, 0, 3.62, f + 0.1, w - 0.5, 1.02, 0, false, 0.24); if (k.lod < 2) for (const s of [-1, 1]) k.with({ ...NEON, tint: s > 0 ? AMBER : AMBER }, () => k.at(0, 3.62 + s * 0.56, f + 0.24, 0, 0, 0, () => k.plate(rect(w - 0.4, 0.045), 0.045, { bevel: 0 })));
    for (const x of [-w * 0.25, w * 0.25]) { pane(k, x, 5.55, f - 0.0, w * 0.34, 1.35, 2, 1, 0, ALU); box(k, CONCRETE, x, 4.8, f + 0.06, w * 0.38, 0.08, 0.2); if (k.lod < 2) { bars(k, x, 5.12, f + 0.2, w * 0.36, 0.5, 0.16, GREY); } }
    sign(k, TALL + 1, w / 2 - 0.12, 5.45, f + 0.52, 0.72, 2.5, Math.PI / 2, true, 0.2); for (const y of [4.5, 6.4]) box(k, GREY, w / 2 - 0.12, y, f + 0.05, 0.06, 0.06, 0.5);
    aircon(k, -w / 2 + 0.7, H + 0.25, 0.5); aircon(k, 0, 4.86, f + 0.16); pot(k, -w / 2 + 0.35, f + 0.3, 1.1); if (k.lod < 2) { box(k, GREY, -w / 2 - 0.02, 3.5, f - 0.4, 0.09, 7, 0.09); box(k, ALU, w / 2 - 0.55, 0.62, f + 0.35, 0.6, 1.1, 0.06); }
  });
}
/** Narrow tower on a plot no wider than a car: a bar on every floor. */
export function pencil(k, { w = 4.8, d = 8.4 } = {}) {
  k.coarse = true; w -= 0.2; d -= 1.0; k.at(0, 0, -0.4, 0, 0, 0, () => {
    const f = d / 2, F = 2.95, N = 4, H = F * N + 0.3; base(k, w, d); box(k, WALL, 0, H / 2, -0.1, w, H, d - 0.2); box(k, GREY, 0, H + 0.45, -0.1, w + 0.04, 0.9, d - 0.16);
    for (let i = 0; i < N; i++) { const y = i * F; box(k, CONCRETE, 0, y + F - 0.05, f - 0.04, w, 0.26, 0.2); if (i) { pane(k, -0.35, y + 1.42, f + 0.0, w - 1.3, 1.65, 3, 1, 0, GREY); } else { box(k, BLACK, 0, 1.35, f + 0.0, w - 0.2, 2.6, 0.06); pane(k, -0.75, 1.3, f + 0.05, w * 0.55, 2.2, 2, 1, 0, BLACK); pane(k, w / 2 - 0.85, 1.25, f + 0.05, 0.95, 2.15, 1, 3, 0, BROWN); } }
    sign(k, WIDE, -0.02, F + 0.16, f + 0.16, w - 0.3, 0.92, 0, false, 0.26); // a stack of signs up the corner, seen from both ways
    for (let i = 0; i < 3; i++) sign(k, TALL + (i % 3), w / 2 - 0.16, F + 1.95 + i * 2.72, f + 0.62, 0.95, 2.58, Math.PI / 2, true, 0.24); for (let i = 0; i < 4; i++) box(k, GREY, w / 2 - 0.16, F + 0.75 + i * 2.5, f + 0.08, 0.07, 0.07, 0.34);
    k.with({ ...NEON, tint: PINK }, () => { k.at(-w / 2 + 0.04, H / 2 + 1.5, f + 0.06, 0, 0, 0, () => k.plate(rect(0.07, H - 3.4), 0.07, { bevel: 0 })); k.at(0, H + 0.06, f + 0.06, 0, 0, 0, () => k.plate(rect(w - 0.02, 0.07), 0.07, { bevel: 0 })); }); k.with({ ...NEON, tint: CYAN }, () => k.at(-w / 2 + 0.2, H / 2 + 1.5, f + 0.06, 0, 0, 0, () => k.plate(rect(0.05, H - 3.4), 0.05, { bevel: 0 })));
    if (k.lod < 2) { box(k, ALU, 0.9, H + 1.5, -1.6, 1.4, 1.2, 1.4); aircon(k, -1.2, H + 0.9, 0.6); for (let i = 1; i < N; i++) aircon(k, -w / 2 - 0.05, i * F + 0.3, -1.2, -Math.PI / 2); }
  });
}
/** Block of flats with balconies, bedding over the rail and a shop below. */
export function flats(k, { w = 10.6, d = 9 } = {}) {
  k.coarse = true; w -= 0.3; d -= 1.5; k.at(0, 0, -0.65, 0, 0, 0, () => {
    const f = d / 2, F = 2.85, N = 4, H = F * N; base(k, w, d); box(k, WALL, 0, H / 2, -0.1, w, H, d - 0.2); box(k, CONCRETE, 0, H + 0.2, 0, w + 0.1, 0.42, d + 0.1); const bays = 3, bw = (w - 1.6) / bays, x0 = -w / 2;
    for (let i = 1; i < N; i++) { const y = i * F; box(k, CONCRETE, -0.75, y + 0.0, f + 0.45, w - 1.6, 0.16, 1.15); if (k.lod > 1) box(k, CONCRETE, -0.75, y + 0.55, f + 0.98, w - 1.6, 1.0, 0.07);
      else { box(k, CONCRETE, -0.75, y + 0.36, f + 0.98, w - 1.6, 0.6, 0.07); bars(k, -0.75, y + 0.86, f + 0.98, w - 1.65, 0.4, 0.15, GREY); box(k, ALU, -0.75, y + 1.1, f + 0.98, w - 1.6, 0.06, 0.08); }
      for (let b = 0; b < bays; b++) { const x = x0 + (b + 0.5) * bw + 0.05; pane(k, x, y + 1.18, f + 0.01, bw * 0.62, 2.0, 2, 1, 0, ALU); box(k, CONCRETE, x + bw / 2 - 0.05, y + 1.4, f + 0.42, 0.1, 2.7, 1.0); aircon(k, x - bw * 0.3, y + 0.1, f + 0.7); if (k.lod < 2 && (i * 3 + b * 5) % 4 === 1) box(k, { ...PLAIN, tint: [[1.4, 1.35, 1.3], [0.5, 0.75, 1.2], [1.3, 0.7, 0.75]][(i + b) % 3] }, x, y + 0.82, f + 1.04, bw * 0.42, 0.75, 0.07); } }
    box(k, GREY, -0.75, 1.3, f, w - 1.8, 2.5, 0.05); for (let b = 0; b < 4; b++) pane(k, x0 + 0.2 + (b + 0.5) * (w - 2.0) / 4, 1.28, f + 0.05, (w - 2.0) / 4 - 0.1, 2.3, 1, 2, 0, ALU); sign(k, WIDE, -0.75, 2.62, f + 0.2, 4.6, 0.9, 0, false, 0.24);
    // stairwell on the right with one lit strip per floor
    box(k, CONCRETE, w / 2 - 0.75, H / 2 + 0.6, f - 0.1, 1.5, H + 1.2, 0.6); for (let i = 0; i < N; i++) pane(k, w / 2 - 0.75, i * F + 1.5, f + 0.22, 0.7, 1.7, 1, 4, 0, GREY); if (k.lod < 2) { box(k, ALU, -2, H + 1.2, -1.2, 1.9, 1.6, 1.9); box(k, GREY, w / 2 - 0.02, 5, f - 0.7, 0.1, 10, 0.1); }
  });
}
/** Vending machine. Its lit front is picture `tone` of the atlas. */
export function vending(k) { box(k, { ...PLAIN, part: PART.can, tint: [1.3, 1.3, 1.3] }, 0, 0.98, 0, 1.0, 1.84, 0.7); k.with({ ...PLAIN, part: PART.sign }, () => k.at(0, 0.98, 0.36, 0, 0, 0, () => k.plate(rect(0.92, 1.76), 0.03, { bevel: 0, code: 220, label: [-0.46, -0.88, 0.46, 0.88] }))); }
/** Concrete pole with transformer and street lamp. The lamp hangs over the street (+z). */
export function utilityPole(k) {
  k.with(CONCRETE, () => k.lathe([[0.17, -0.8], [0.165, 0.2], [0.115, 9.2, 1], [0, 9.22]], 12)); const y = 8.6; for (const [h, l] of [[y, 1.9], [y - 0.8, 1.5]]) box(k, GREY, 0, h, 0, l, 0.09, 0.09); if (k.lod < 2) for (const x of [-0.85, -0.45, 0.45, 0.85]) k.with(ALU, () => k.at(x, y + 0.05, 0, 0, 0, 0, () => k.lathe([[0.03, 0], [0.055, 0.05], [0.03, 0.09], [0.05, 0.14], [0, 0.19]], 8)));
  k.with({ ...PLAIN, tint: [0.62, 0.65, 0.66] }, () => k.at(0.42, 6.6, -0.05, 0, 0, 0, () => k.lathe([[0, 0], [0.25, 0.01, 1], [0.26, 0.75, 1], [0.2, 0.84], [0, 0.86]], 14))); k.with(GREY, () => k.tube([[0, 5.2, 0.05], [0, 5.75, 0.5], [0, 5.9, 1.3]], () => 0.035, 7)); box(k, GREY, 0, 5.92, 1.5, 0.28, 0.1, 0.7); k.with({ ...NEON, tint: [1.5, 1.35, 1.05] }, () => k.at(0, 5.86, 1.5, 0, 0, 0, () => k.plate(rect(0.2, 0.03), 0.56, { bevel: 0, code: 200 })));
  box(k, { ...PLAIN, tint: [1.2, 0.85, 0.08] }, 0, 0.75, 0, 0.3, 0.7, 0.3); if (k.lod < 2) { box(k, BLACK, 0, 0.75, 0, 0.306, 0.12, 0.306); box(k, BLACK, 0, 0.98, 0, 0.306, 0.06, 0.306); }
}
/** Wires from pole to pole along z, 3 m long, stretched per instance. */
export function wires(k) { const n = k.lod ? 6 : 12; k.with(BLACK, () => { for (const [x, y, sag] of [[-0.85, 8.78, 0.55], [-0.45, 8.78, 0.5], [0.45, 8.78, 0.6], [0.85, 8.78, 0.5], [0.6, 7.9, 0.8], [-0.6, 7.9, 0.75], [0.1, 6.9, 0.9]]) k.tube(Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1; return [x, y - sag * (1 - t * t), t * 1.5]; }), () => 0.016, 4, { ends: [false, false] }); }); }
/** Paper lanterns on a rope across the street, 10 m wide, stretched per instance. */
export function lanternString(k) {
  for (const s of [-1, 1]) { k.with(DARK, () => k.at(s * 5, 2.3, 0, -Math.PI / 2, 0, 0, () => k.beam(0.11, 0.11, 5.4, { bevel: 0.01, bend: 0, twist: 0 }))); box(k, TILE, s * 5, 5.02, 0, 0.3, 0.06, 0.3); }
  const rope = x => 4.85 - 0.62 * (1 - (x / 5) ** 2), n = 8; k.with(BLACK, () => k.tube(Array.from({ length: 13 }, (_, i) => { const x = -5 + i / 12 * 10; return [x, rope(x), 0]; }), () => 0.014, 5, { ends: [false, false] })); for (let i = 0; i < n; i++) { const x = -4.1 + i * 8.2 / (n - 1); chochin(k, x, rope(x) - 0.36, 0, 0.21, 0.52, i % 2 ? RED : [1.6, 1.05, 0.5]); }
}
