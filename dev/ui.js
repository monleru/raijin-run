// The interface alone over a still picture: dev/ui.html?s=menu&data={"mode":"time"} or ?hud=time&state={...}. Starts at once, because no graphics are built.
import { createUI } from '../src/ui/index.js';
import { createLayout } from '../src/world/layout.js';
import { loadBaked } from '../src/world/baked.js';
const q = new URLSearchParams(location.search), db = { bests: { waldrunde: { time: 81.2, drift: 21000 } }, starts: 1, ...JSON.parse(q.get('store') || '{}') };
if (q.has('bg')) document.body.style.backgroundImage = `url(${q.get('bg')})`;
const actions = window.__actions = [], ui = window.__ui = createUI(document.getElementById('ui'), { store: { get: k => db[k], set: (k, v) => { db[k] = v; } }, onAction: (n, p) => actions.push([n, p]) });
const L = createLayout(7, await loadBaked()), line = r => Array.from({ length: Math.floor(r.line.x.length / 4) }, (_, i) => [r.line.x[i * 4], r.line.y[i * 4], r.line.z[i * 4]]);
ui.setMap({ size: L.size, roads: L.roads.map(r => ({ id: r.id, width: 6, points: Array.from({ length: Math.ceil(r.n / 4) + 1 }, (_, i) => { const k = Math.min(r.n - 1, i * 4); return [r.x[k], r.z[k]]; }) })),
  routes: L.routes.map(r => ({ id: r.id, name: r.name, length: r.lengthM, closed: true, points: line(r), checkpoints: r.checkpoints, medals: { gold: 80, silver: 90, bronze: 110 }, driftMedals: { gold: 33000, silver: 19000, bronze: 9000 } })),
  lanterns: L.lanterns.map((l, i) => ({ id: i, x: l.x, z: l.z, found: i % 4 === 1, hint: l.hint })) });
if (q.has('hud')) {
  ui.showHud(q.get('hud'), { route: 'waldrunde' }); if (q.has('help')) ui.toast('', { kind: 'keys' });
  const s = { speed: 38, rpm: 7000, rpmMax: 9000, redline: 8500, gear: 4, x: 6, z: 40, heading: Math.PI, time: 34.5, delta: null, progress: 0.4, checkpoint: 4, countdown: null, wrongWay: false, nitro: 0.7, health: 0.52, burning: false, bend: { dist: 84, angle: 1.4, tight: 1 / 30 }, against: false, goal: null, left: 0, drift: { score: 0, chain: 0, multiplier: 1, hold: 0 }, ...JSON.parse(q.get('state') || '{}') };
  for (let i = 0; i < 8; i++) { ui.update(s); await new Promise(r => setTimeout(r, 30)); }
} else ui.setScreen(q.get('s') || 'menu', JSON.parse(q.get('data') || '{}'));
await new Promise(r => setTimeout(r, 700)); window.__ready = true;
