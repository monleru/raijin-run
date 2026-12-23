// Garage: car, paint and rims. Every step is applied to the live car at once.
import { h } from '../dom.js';
import { t } from '../lang.js';
import { hayate } from '../brand.js';
import { CARS, PAINTS, RIMS, carOf } from '../data.js';
import { hints } from '../widgets.js';

export function garage(ctx) {
  const now = ctx.garage(), looks = { ...now.looks };
  const say = changed => { ctx.store.set('garage', { ...now, looks }); ctx.emit('garage', { car: now.car, paint: now.paint, rim: now.rim, changed }); };
  function shelf(title, all, key, { chip = colour, onPick = () => {} } = {}) {
    const name = h('b'), line = h('span.line');
    const chips = all.map(c => {
      const el = chip(c, { type: 'button', role: 'radio', 'data-f': true, 'data-noh': true, 'data-group': key, 'data-id': c.id, 'aria-label': c.name, onclick: () => pick(c) });
      el._focus = () => pick(c);
      return el;
    });
    function show(c) {
      name.textContent = t(c.name); line.textContent = t(c.text || '');
      chips.forEach(e => e.setAttribute('aria-checked', e.dataset.id === c.id));
    }
    function pick(c) { show(c); if (now[key] === c.id) return; now[key] = c.id; onPick(c); say(key); }
    show(all.find(c => c.id === now[key]) || all[0]);
    return { el: h('div.shelf.of-' + key, { role: 'radiogroup', 'aria-label': title }, h('p.pick', {}, h('span', {}, title), name, line), h('div.chips', { 'data-n': all.length }, chips)), show };
  }
  const colour = (c, attrs) => h('button.chip', { ...attrs, style: `--c:${c.srgb};--f:${c.flake || c.srgb}` }, h('i'));
  const plate = (c, attrs) => h('button.chip.model', attrs, h('i'), h('span', {}, c.name));

  const title = h('h1'), about = h('p.about'), bars = h('dl.bars');
  function card(c) {
    title.textContent = c.full; about.textContent = t(c.text);
    bars.replaceChildren(...Object.entries(c.bars).map(([k, v]) => h('div', {}, h('dt', {}, t(k)), h('dd', { style: `--v:${v / 5}`, 'aria-label': `${v} / 5` }, h('i')))));
  }
  const paint = shelf('Paint', PAINTS, 'paint'), rim = shelf('Rims', RIMS, 'rim');
  let last = now.car;
  const car = shelf('Car', CARS, 'car', { chip: plate, onPick(c) { // every car keeps its own colours
    looks[last] = { paint: now.paint, rim: now.rim }; last = c.id; Object.assign(now, { paint: c.paint, rim: c.rim }, looks[c.id]);
    card(c); paint.show(PAINTS.find(p => p.id === now.paint)); rim.show(RIMS.find(r => r.id === now.rim));
  } });
  card(carOf(now.car));
  const el = h('section.screen.s-garage', { 'aria-label': 'Garage' },
    h('header', {}, h('div.badge', { html: hayate() }), title, about, bars),
    h('div.shelves', {}, car.el, paint.el, rim.el), hints(['change', 'Change'], ['back', 'Done']));
  return { el, first: car.el.querySelector('[aria-checked=true]'), back: () => { now.looks = looks; ctx.go('menu', { focus: 4 }); } };
}
