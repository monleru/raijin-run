// Loading, title, main menu and pause.
import { h, icon } from '../dom.js';
import { t } from '../lang.js';
import { wordmark, ICONS } from '../brand.js';
import { MODES, TIPS, CONDITIONS } from '../data.js';
import { routeDrawing, lanternMap } from '../map.js';
import { medalFor } from './route.js';
import { entry, hints } from '../widgets.js';
import { createLeaves } from '../leaves.js';

/** data: { progress, label, tip }. A label that ends like a sentence means that loading has stopped, it is then shown as a message. */
export function loading(ctx, { progress = 0, label = '', tip } = {}) {
  const canvas = h('canvas.leaves'), bar = h('i'), text = h('span', {}, label), num = h('span.num');
  // The tip changes with every start without needing randomness.
  const tips = TIPS.filter(tip => !tip.keys || ctx.input() !== 'touch').map(tip => tip.text || tip), n = (ctx.store.get('starts') || 0) % tips.length;
  ctx.store.set('starts', n + 1);
  const track = h('div.bar', { role: 'progressbar', 'aria-label': 'Loading progress' }, bar);
  const box = h('div.load', {}, h('div.word', { html: wordmark() }), track, h('p.state', {}, text, num), h('p.tip', {}, tip || tips[n]));
  const el = h('section.screen.s-loading', { 'aria-label': 'Loading' }, canvas, box);
  const leaves = createLeaves(canvas);
  const set = (p, l) => {
    bar.style.transform = `scaleX(${p})`;
    num.textContent = Math.round(p * 100) + ' %';
    track.setAttribute('aria-valuenow', Math.round(p * 100));
    if (l != null) { text.textContent = t(l); box.classList.toggle('is-stopped', /[.!]$/.test(l)); }
    leaves.set(p);
  };
  set(progress, label);
  return { el, progress: set, jump: leaves.jump, dispose: leaves.destroy };
}

export function title(ctx) {
  const el = h('section.screen.s-title', { 'aria-label': 'Title' },
    h('div.word', { html: wordmark() }),
    h('p.press', {}, h('span.no-touch', {}, 'Press any key'), h('span.for-touch', {}, 'Tap to start')),
    h('p.credit', {}, 'Built on KOMOREBI by Leonxlnx'));
  return { el, any: key => { if (key === 'Escape' || key === 'Tab') return false; ctx.emit('start'); ctx.go('menu'); return true; } };
}

function list(items, line) {
  return h('nav.list', {}, items.map(([label, fn, text]) => entry(label, fn, { focus: () => { if (line) line.textContent = t(text); } })));
}

// Two tyre tracks that cross in a slide, for the drift card.
const TRACKS = `<svg viewBox="0 0 200 100" class="route" aria-hidden="true" focusable="false">${[0, 9, 26, 35].map((o, i) => `<path class="${i % 3 ? 'r-road' : 'r-line'}" pathLength="1" d="M${-6 + o * 0.6} ${104 - o * 0.2}C${40 + o} ${98 - o} ${58 + o * 0.7} ${22 + o * 0.6} ${112 + o * 0.2} ${24 + o * 0.7}S${168 - o * 0.4} ${62 + o * 0.5} 208 ${18 + o}"/>`).join('')}</svg>`;

/** data: { focus: 0 drive now, 1 free, 2 time, 3 drift, 4 garage, 5 settings } */
export function menu(ctx, { focus = 0 } = {}) {
  const map = ctx.map(), bests = ctx.store.get('bests') || {}, l = ctx.lanterns(), last = { mode: 'time', ...ctx.store.get('last') };
  const route = map.routes.find(r => r.id === last.route) || map.routes[0], sky = CONDITIONS.find(c => c.id === ctx.store.get('conditions')) || CONDITIONS[0];
  const goals = [['time', 'medals'], ['drift', 'driftMedals']], won = mode => map.routes.filter(r => medalFor(r[goals.find(g => g[0] === mode)[1]], bests[r.id]?.[mode], mode)).length;
  const now = h('button.now', { type: 'button', 'data-f': true, onclick: () => ctx.send('play', { mode: last.mode, route: last.mode === 'free' ? undefined : route?.id, conditions: sky.id }) },
    h('span.face', {}, h('span', {}, 'Drive now'), icon(ICONS.arrow)));
  const line = h('p.line', {}, [t(MODES[last.mode].name), last.mode !== 'free' && t(route?.name || ''), t(sky.name)].filter(Boolean).join(', '));
  const card = (mode, picture, stat, go) => h('button.card', { type: 'button', 'data-f': true, onclick: go },
    h('span.pane', {}), h('span.picture', { html: picture }), h('span.text', {}, h('span.name', {}, MODES[mode].name), h('span.about', {}, MODES[mode].text), h('span.stat', {}, stat)));
  const draw = (r, small) => (r ? routeDrawing(map, r, { w: 200, h: 100, pad: 10, small }) : ''), medals = mode => h('span', {}, t('{0} of {1} medals', won(mode), map.routes.length));
  const cards = [
    card('free', lanternMap(map), h('span', {}, t('{0} of {1} lanterns', l.found, l.total)), () => ctx.go('conditions', { mode: 'free' })),
    card('time', draw(route, true), medals('time'), () => ctx.go('routes', { mode: 'time' })),
    card('drift', TRACKS, medals('drift'), () => ctx.go('routes', { mode: 'drift' })),
  ];
  const more = [entry('Garage', () => ctx.go('garage')), entry('Settings', () => ctx.go('settings'))];
  const el = h('section.screen.s-menu', { 'aria-label': 'Main menu' }, h('div.word', { html: wordmark() }),
    h('div.start', {}, now, line), h('div.cards', {}, cards), h('nav.more', {}, more), hints(['ok', 'Select']));
  return { el, first: [now, ...cards, ...more][focus], back: () => ctx.go('title') };
}

/** data: { mode, name } name = route or place shown under the title */
export function pause(ctx, { mode = 'free', name = '' } = {}) {
  const items = [
    ['Resume', () => ctx.emit('resume')],
    mode === 'free' ? ['Weather and light', () => ctx.go('conditions', { mode, from: 'pause' })] : ['Restart', () => ctx.send('restart')],
    ['Back to the lane', () => ctx.emit('reset')],
    mode === 'free' && ctx.nextLantern() && ['Other lantern', () => ctx.emit('target')],
    ['Photo mode', () => ctx.emit('photo', { open: true })],
    ['Settings', () => ctx.go('settings', { from: 'pause' })],
    mode !== 'free' && ['Other route', () => { ctx.emit('quit', { to: 'routes' }); ctx.go('routes', { mode }); }],
    ['To the main menu', () => { ctx.emit('quit', { to: 'menu' }); ctx.go('menu'); }],
  ].filter(Boolean);
  const next = mode === 'free' && ctx.nextLantern()?.hint;
  const el = h('section.screen.s-pause', { 'aria-label': 'Pause' },
    h('header', {}, h('h1', {}, 'Pause'), h('p.sub', {}, name || MODES[mode].name), next && h('p.hint-line', {}, t('Next lantern: {0}', t(next)))), h('div.foot', {}, list(items)), hints(['ok', 'Select'], ['back', 'Resume']));
  return { el, back: () => ctx.emit('resume') };
}
