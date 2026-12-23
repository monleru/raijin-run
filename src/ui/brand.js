import { HAYATE } from '../assets/car/fittings/mark.js';
// Own marks and icons, all drawn as paths. One idea runs through them: the leaf-shaped gap that lets light through the canopy.

/** Lens with two pointed ends, the leaf gap. (cx, cy) centre, len tip to tip, sag half width, deg tilt. */
export function leafPath(cx, cy, len, sag, deg, reverse = false) {
  const a = deg * Math.PI / 180, dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2;
  const r = +((len * len / 4 + sag * sag) / (2 * sag)).toFixed(3), f = n => +n.toFixed(3), s = reverse ? 0 : 1;
  return `M${f(cx - dx)} ${f(cy - dy)}A${r} ${r} 0 0 ${s} ${f(cx + dx)} ${f(cy + dy)}A${r} ${r} 0 0 ${s} ${f(cx - dx)} ${f(cy - dy)}Z`;
}
const disc = (cx, cy, r) => `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`;

// Capitals on a 100 unit cap height. Solid masses, every counter is a leaf gap with the same tilt.
const TILT = -58;
const GLYPHS = {
  K: { w: 88, d: 'M0 0H25V100H0ZM30 50 62 0H91L58 50 93 100H63Z' },
  O: { w: 106, d: disc(53, 50, 53) + leafPath(53, 50, 74, 13, TILT) },
  M: { w: 116, d: 'M0 100V0H30L58 52 86 0H116V100H92V38L64 92H52L24 38V100Z' },
  R: { w: 86, d: 'M0 0H50A34 34 0 0 1 60 66.5L88 100H57L34 70H25V100H0Z' + leafPath(46, 35, 40, 8, TILT) },
  E: { w: 66, d: 'M0 0H66V21H25V39.5H60V60.5H25V79H66V100H0Z' },
  B: { w: 82, d: 'M0 0H48A27 27 0 0 1 66 47A28 28 0 0 1 54 100H0Z' + leafPath(41, 27, 30, 6.5, TILT) + leafPath(44, 73, 34, 7.5, TILT) },
  I: { w: 25, d: 'M0 0H25V100H0Z' },
  N: { w: 94, d: 'M0 100V0H28L69 60V0H94V100H67L25 39V100Z' },
  A: { w: 104, d: 'M36 0H68L104 100H76L70 81H34L28 100H0Z' + leafPath(52, 45, 38, 7.5, TILT) },
  J: { w: 64, d: 'M39 0H64V67A32 34 0 0 1 0 67V60H25V67A7 10 0 0 0 39 67Z' },
  U: { w: 88, d: 'M0 0H25V57A19 20 0 0 0 63 57V0H88V57A44 44 0 0 1 0 57Z' },
  T: { w: 80, d: 'M0 0H80V22H52.5V100H27.5V22H0Z' },
};
const KERN = { RA: 2, AI: 7, IJ: 9, JI: 13, IN: 13, RU: 9, UN: 13, KO: 2, OM: 13, MO: 13, OR: 13, RE: 9, EB: 14, BI: 13, NI: 13, IT: 8, TR: 8, RO: 4 };

const svg = (w, h, body, cls = '', label = '') =>
  `<svg class="${cls}" viewBox="0 0 ${w} ${h}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} focusable="false">${body}</svg>`;

/** Wordmark RAIJIN with the slanted RUN plate. */
export const wordmark = () => lettering('RAIJIN', 'wordmark', 'Raijin') + `<span class="plate">${lettering('RUN', 'nitromark', 'Run')}</span>`;

function lettering(word, cls, label) {
  let x = 0, body = '';
  for (let i = 0; i < word.length; i++) {
    const g = GLYPHS[word[i]];
    body += `<path fill-rule="evenodd" transform="translate(${x} 0)" d="${g.d}"/>`;
    x += g.w + (KERN[word[i] + word[i + 1]] ?? 0);
  }
  return `<svg class="${cls}" viewBox="0 -3 ${x} 106" role="img" aria-label="${label}" focusable="false">${body}</svg>`;
}

/** The O of the wordmark on its own, used as app mark. */
export const mark = (cls = 'mark') => svg(106, 106, `<path fill-rule="evenodd" d="${disc(53, 53, 53) + leafPath(53, 53, 74, 13, TILT)}"/>`, cls);

/** Hayate, the car brand: a leaf cut by a gust of wind, the same outline as on the car. */
export const hayate = (cls = 'hayate') => svg(60, 60,
  HAYATE.map(s => `<path d="M${s.map(([x, y]) => `${(30 + x * 30).toFixed(2)} ${(30 - y * 30).toFixed(2)}`).join('L')}Z"/>`).join(''), cls, 'Hayate');

/** Medal: the mark as a struck disc, split along the leaf into a light and a shaded half. */
export const medal = (kind, cls = 'medal') => svg(120, 120,
  `<circle class="m-ring" cx="60" cy="60" r="58.5" fill="none" stroke-width="1.5"/><path class="m-lit" fill-rule="evenodd" d="${disc(60, 60, 50) + leafPath(60, 60, 70, 12, TILT)}"/>` +
  `<path class="m-shade" d="${halfDisc(60, 60, 50, TILT)}"/>`, `${cls} is-${kind || 'none'}`);

// Right half of a disc along a tilted axis, minus the leaf gap on that side.
function halfDisc(cx, cy, r, deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), f = n => +n.toFixed(2);
  const L = 70, g = 12, lr = f((L * L / 4 + g * g) / (2 * g)), at = d => `${f(cx + c * d)} ${f(cy + s * d)}`;
  return `M${at(-r)}A${r} ${r} 0 0 0 ${at(r)}L${at(L / 2)}A${lr} ${lr} 0 0 1 ${at(-L / 2)}Z`;
}

// Line icons on a 24 grid. Straight ends, one stroke weight, colour comes from the text.
const line = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false"><path d="${d}"/>${extra}</svg>`;
export const ICONS = {
  arrow: line('M3 12H20M14 6 20 12 14 18'),
  chevronLeft: line('M15 4 7 12 15 20'),
  chevronRight: line('M9 4 17 12 9 20'),
  pause: line('M8.5 5V19M15.5 5V19'),
  camera: line('M3 7.5H7.5L9 5H15L16.5 7.5H21V18.5H3Z', '<circle cx="12" cy="12.75" r="3.25"/>'),
  lantern: line('M12 2.5V5M4.5 8.5 12 5 19.5 8.5H4.5M7.5 8.5V14.5H16.5V8.5M5.5 14.5H18.5M10 14.5V20.5M14 14.5V20.5M7 20.5H17'),
  turn: line('M5 21V9.5A5.5 5.5 0 0 1 16 9.5V19M11 14.5 16 19.5 21 14.5'),
  handbrake: line('M10 16.5V7.5H12.8A2.6 2.6 0 0 1 12.8 12.7H10M4.6 5.5A9.6 9.6 0 0 0 4.6 18.5M19.4 5.5A9.6 9.6 0 0 1 19.4 18.5', '<circle cx="12" cy="12" r="7"/>'),
  rotate: line('M3.5 6.5H12V22H3.5ZM6.5 19.5H9M11 2.5H13.5A6 6 0 0 1 19.5 8.5V13M16.5 10.5 19.5 13.5 22.5 10.5'),
  nitro: line('M13.5 2.5 5.5 13.5H11L9.5 21.5 18.5 9.5H12.5Z'),
  arrow0: line('M12 21V4M6 10 12 4 18 10'),
  bend1: line('M8 21V14Q8 10 11 7.5L17 3M10.5 3H17V9.5'),
  bend2: line('M6 21V11Q6 8 9 8H19M14 3 19 8 14 13'),
  bend3: line('M5 21V9A5.5 5.5 0 0 1 16 9V18M11 13.5 16 18.5 21 13.5'),
  share: line('M4 4 20 20M20 4 4 20'),
  reset: line('M5 12A7 7 0 1 0 8 6.3M8 2.5V6.7H12.2'),
};
