// Game flow: menu, free drive, time trial, drift, garage, photo mode. Owns the vehicle, cameras and the frame loop.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { createVehicle, TUNE } from './vehicle.js';
import { createInput } from './input.js';
import { createCameras } from './camera.js';
import { createRace, ghostPose } from './race.js';
import { createDrift } from './drift.js';
import { createDamage, MEND } from './damage.js';
import { createNitro, GAIN } from './nitro.js';
import { createGuide } from './guide.js';
import { createArrows } from '../world/arrows.js';
import { townAt } from '../world/layout/town.js';
import { store } from './store.js';
import { CAR } from '../assets/car/spec.js';
import { PAINTS, RIMS, carOf, medalFor } from '../ui/index.js';
import { time, points } from '../ui/dom.js';
import { t as tr } from '../ui/lang.js';

export const WEATHER_OF = { sun: 'sonne', overcast: 'bedeckt', golden: 'golden', mist: 'nebel', rain: 'regen', moon: 'nacht' };
const DRY = {}; // reused surface objects per type, so that rain can lower the grip without allocation

/** On a claude.ai page only the host may hand files to the player, everywhere else a link does it. */
async function savePicture(blob) {
  const filename = `raijin-run-${Date.now()}.png`;
  if (window.claude?.use) { const downloads = await window.claude.use('downloads'); if (!downloads) throw new Error('no downloads here'); return downloads.save({ filename, data: blob }); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

export function createGame({ engine, world, car, ghostCar, audio, ui, fx, canvas, quality, buildSkin }) {
  const { layout } = world, tmpN = { x: 0, y: 1, z: 0 }, tmpS = {};
  let wetGrip = 1;
  const physWorld = {
    heightAt: layout.heightAt,
    normalAt: (x, z, out) => { layout.normalAt(x, z, tmpN); out[0] = tmpN.x; out[1] = tmpN.y; out[2] = tmpN.z; return out; },
    surfaceAt: (x, z) => { const s = layout.surfaceAt(x, z, tmpS), o = DRY[s.type] || (DRY[s.type] = {}); o.type = s.type; o.grip = s.grip * wetGrip; o.roughness = s.roughness; o.drag = s.drag; return o; },
    collide: layout.collide,
  };
  const tune = structuredClone(TUNE), vehicle = createVehicle({ spec: CAR, world: physWorld, tune }), st = vehicle.state;
  const heading = () => { const [x, y, z, w] = st.quat; return Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)); };
  const cams = createCameras({ heightAt: layout.heightAt, collideCamera: world.collideCamera });
  const g = { mode: 'menu', kind: null, screen: 'loading', paused: false, race: null, drift: createDrift(), countdown: null, cond: 'moon', lights: true, fade: 0, photo: null, time: 0, exposure: 1 };
  const damage = createDamage(CAR), nitro = createNitro(), guide = createGuide(layout), arrows = createArrows(engine.late, layout), spots = layout.lanterns.map((l, id) => ({ id, x: l.x, z: l.z, name: l.name })); engine.late.warm();
  const input = createInput(canvas, onKey);
  const home = world.home; // where the car waits in the menu
  const found = new Set(store.get('lanterns') || []);
  const bests = () => store.get('bests') || {};
  const settings = () => ui.settings;

  function place(p, speed = 0) { vehicle.reset(p.x, p.z, p.heading, speed); vehicle.clearTrail(); cams.snap(); engine.post.reset = true; engine.probe.warm = 0; engine.shadows.force = true; car.update(st); }

  // short fade to black around hard cuts
  function cut(fn) { return new Promise(r => { g.fadeTo = 0; g.onBlack = async () => { await fn(); engine.post.reset = true; g.fadeTo = 1; r(); }; }); }

  function setConditions(id) {
    g.cond = id; const name = WEATHER_OF[id] || 'bedeckt'; engine.setWeather(name); world.setWeather?.(name); fx?.setWeather(name); wetGrip = id === 'rain' ? 0.86 : id === 'mist' ? 0.96 : 1;
    const dark = id === 'moon'; car.uniforms.uLights.value = 1; car.headPower = { sun: 3, overcast: 4, golden: 4, mist: 13, rain: 12, moon: 26 }[id] ?? 5; car.tailPower = dark ? 0.3 : 1; g.lights = true; world.setNight?.(dark ? 1 : id === 'mist' || id === 'rain' ? 0.35 : 0); refreshLanterns();
  }
  function refreshLanterns() { layout.lanterns.forEach((l, i) => world.props?.setLantern?.(i, found.has(i) ? 1 : 0)); }

  /** Free drive: a new way to a lantern that is still dark. next = true picks another one. */
  function plan(next = false) {
    const dark = spots.filter(s => !found.has(s.id)), id = guide.goal?.id;
    if (!dark.length) return guide.clear(); guide.plan(dark, st.pos[0], st.pos[2], heading(), next ? { skip: id } : { keep: id });
  }

  const spot = () => {
    const r = layout.nearestRoad(st.pos[0], st.pos[2]);
    return r?.road?.name || 'Free Drive';
  };

  async function play({ mode, route, conditions }) { g.lost = g.bumped = false; g.offT = 0;
    await cut(async () => {
      setConditions(conditions || g.cond); ghostCar && (ghostCar.root.visible = false); g.drift.reset(); g.race = null; g.countdown = null; g.hudOff = false; g.missed = 0; g.kind = mode; g.sections = []; mend(1); nitro.reset(); guide.clear();
      if (mode === 'free') { place(world.freeStart || home); plan(); }
      else { const R = layout.routes.find(r => r.id === route) || layout.routes[0]; g.race = createRace(R, mode === 'time' ? store.get('ghost:' + R.id) : null); place(R.start); g.countdown = 3.4; world.gates?.show(R); guide.route(R); }
      if (mode === 'free') world.gates?.hide();
      cams.set(g.view || 'chase'); g.mode = 'drive'; g.paused = false; ui.showHud(mode, { route }); input.enable(true); g.lastCount = 4; g.rev = 0; g.music('drive'); if (!store.get('drove')) { store.set('drove', true); ui.toast('nitro-help', { kind: 'keys' }); }
    });
  }
  g.music = m => audio?.music?.play(m === 'drive' ? (g.cond === 'moon' ? 'night' : 'roam') : m);

  function finish() {
    const R = g.race.route, all = bests(), old = all[R.id] || {}; g.mode = 'result'; input.enable(false); g.resultT = 0; audio.oneShot('finish'); cams.orbit.yaw = Math.atan2(cams.camera.position.x - st.pos[0], cams.camera.position.z - st.pos[2]); Object.assign(cams.orbit, { pitch: 0.16, dist: 6.2, auto: 0.12, sway: false, shift: -1.1, drop: 0, roll: 0, lift: 0 }); g.camTo = null;
    const medals = world.medals[R.id];
    if (g.kind === 'time') {
      const t = g.race.time, best = old.time ?? null, prev = g.race.best, splits = g.race.splits, S = 4, sections = []; let last = 0;
      for (let i = 0; i < S; i++) { const k = Math.round(((i + 1) * splits.length) / S) - 1, end = splits[k], b0 = i && prev?.splits ? prev.splits[Math.round((i * splits.length) / S) - 1] : 0, b1 = prev?.splits?.[k]; sections.push({ name: ['First sector', 'Second sector', 'Third sector', 'Finish'][i], time: end - last, delta: b1 !== undefined ? end - last - (b1 - b0) : null }); last = end; }
      const medal = medalFor(medals.time, t, 'time'), next = nextGoal(t, medals.time, 'time'); if (medal) setTimeout(() => audio.oneShot('medal'), 1700);
      if (best === null || t < best) { all[R.id] = { ...old, time: t }; store.set('bests', all); store.set('ghost:' + R.id, { time: t, splits, ghost: g.race.ghost }); }
      setTimeout(() => { g.music('result'); ui.setScreen('result', { mode: 'time', route: R.id, name: R.name, time: t, best, medal, sections, next }); }, 1400);
    } else {
      g.drift.bank(); const s = { ...g.drift.state }, t = g.race.time, best = old.drift ?? null, medal = medalFor(medals.drift, s.score, 'drift'), next = nextGoal(s.score, medals.drift, 'drift'); if (medal) setTimeout(() => audio.oneShot('medal'), 1700);
      if (best === null || s.score > best) { all[R.id] = { ...old, drift: s.score }; store.set('bests', all); }
      setTimeout(() => { g.music('result'); ui.setScreen('result', { mode: 'drift', route: R.id, name: R.name, score: s.score, best, medal, next, facts: [['Longest drift', `${Math.round(s.longest)} m`], ['Widest angle', `${Math.round(s.maxAngle)}°`], ['Best chain', points(s.best)], ['Time', time(t)]] }); }, 1400);
    }
  }
  const nextGoal = (v, m, mode) => { for (const k of ['bronze', 'silver', 'gold']) if (mode === 'time' ? v > m[k] : v < m[k]) return { medal: k, value: m[k] }; return null; };

  function pause() { if (g.mode !== 'drive' || g.paused) return; g.paused = true; engine.post.reset = true; input.enable(false); ui.setScreen('pause', { mode: g.kind, name: g.race ? g.race.route.name : spot() }); }
  function resume() { g.paused = false; g.hudOff = false; g.photo = null; engine.post.settings.dof = null; engine.post.settings.exposure = 1; cams.orbit.roll = 0; ui.showHud(g.kind, { route: g.race?.route.id }); input.enable(true); engine.post.reset = true; }
  function mend(v) { const got = damage.mend(v); if (g.tune) tuneFor(g.tune); return got; }
  /** While the player lets go of the steering, the car follows the lane by itself. Sliding, braking hard turns and other ways stay the player's. */
  function follow(inp) {
    const help = { off: 0, light: 0.34, strong: 0.6 }[settings().steerHelp] ?? 0.34, v = st.speed; if (!help || Math.abs(inp.steer) > 0.04 || inp.handbrake || v < 6 || Math.abs(st.driftAngle) > 0.2 || st.airborne) return;
    const a = guide.aim(st.pos[0], st.pos[2], heading(), 6 + v * 0.55); if (a !== null) inp.steer = Math.max(-help, Math.min(help, a * 1.9));
  }
  function crashed(hit) {
    tuneFor(g.tune); fx?.crash(st.impactPos, st.vel, hit, !/rock|stone|rail|border/.test(st.impactWhat)); cams.addShake((0.35 + hit) * g.shake); g.jolt = Math.max(g.jolt || 0, hit); if (hit > 0.42) g.slow = 0.42;
  }
  function resetCar() { mend(1); g.lost = g.bumped = false; g.offT = 0; const p = g.race ? g.race.resetPose() : nearestPose(); place(p); if (g.kind === 'free') plan(); ui.toast('Back on the lane', { icon: 'reset' }); }
  /** Off the lane, stopped by a wall or on the roof: after a moment the player is offered the way back. It stays until the car rolls along the lane again. */
  function astray(dt, inp, driving) {
    const r = driving && g.countdown === null ? layout.nearestRoad(st.pos[0], st.pos[2]) : null, v = Math.abs(st.speed), off = r ? r.dist - r.width / 2 : 0;
    if (v > 6) g.bumped = false; if (st.impact > 2) g.bumped = true;
    const held = vehicle.isStuck || (v < 2 && (g.bumped || inp.throttle > 0.5));
    if (!r || (off < 1 && !held && (!g.lost || v > 4))) { g.offT = 0; g.lost = false; return; }
    if (off > 2.5 || held) g.offT = (g.offT || 0) + dt * (v < 3 || off > 14 ? 2 : 1); if (g.offT > 1.4) g.lost = true;
  }
  function nearestPose() { const r = layout.nearestRoad(st.pos[0], st.pos[2]); if (!r?.road) return home; const R = r.road, i = Math.max(0, Math.min(R.n - 1, Math.round(r.s / R.step))); const h = Math.atan2(R.tx[i], R.tz[i]), a = Math.abs(Math.atan2(Math.sin(h - heading()), Math.cos(h - heading()))); return { x: R.x[i], z: R.z[i], heading: a > Math.PI / 2 ? h + Math.PI : h }; }

  function toMenu(to = 'menu') { return cut(async () => { g.mode = 'menu'; g.countdown = null; g.rev = 0; g.race = null; g.kind = null; g.photo = null; g.paused = false; guide.clear(); nitro.reset(); mend(1); st.hurt = 0; st.boost = 0; world.gates?.hide(); ghostCar && (ghostCar.root.visible = false); engine.post.settings.dof = null; engine.post.settings.exposure = 1; atHome(to); input.enable(false); audio.oneShot('uiBack'); g.music('menu'); }); }
  // yaw is a direction of the map: both places lie on streets that run north to south, so the view goes down the street. sway: the camera swings to and fro and never ends up at a wall.
  const CAMS = {
    title: { yaw: 0.45, pitch: 0.02, dist: 6.6, fov: 52, shift: -1.2, drop: 0.4, auto: 0.03, sway: true },
    menu: { yaw: 2.86, pitch: 0.05, dist: 6.6, fov: 52, shift: -1.3, drop: 1, auto: 0.03, sway: true },
    garage: { yaw: 2.35, pitch: 0.1, dist: 5.6, fov: 44, shift: -1.05, drop: 0.1, auto: 0.09 },
    routes: { yaw: 2.3, pitch: 0.16, dist: 7.4, fov: 44, shift: -1.2, auto: 0.02, sway: true },
    conditions: { yaw: 2.75, pitch: 0.12, dist: 7.8, fov: 48, shift: -1, auto: 0.03, sway: true },
    settings: { yaw: 2.86, pitch: 0.05, dist: 6, fov: 50, shift: -1.3, drop: 0.2, auto: 0.03, sway: true },
  };
  function menuCam(name, smooth = false) { const c = CAMS[name]; if (!c) return; cams.orbit.sway = !!c.sway; cams.orbit.phase = 0; if (smooth) g.camTo = { ...c }; else { Object.assign(cams.orbit, { drop: 0 }, c); g.camTo = null; } }

  /** The title shows the car under the paper lanterns of Lantern Street, the menu shows it between the signs of Neon Street. */
  function onTitle() { place(world.front); menuCam('title'); g.titled = true; }
  function atHome(cam) { place(home); menuCam(cam); g.titled = false; }

  function onKey(name) {
    if (name === 'pause') return pause();
    if (g.mode !== 'drive' || g.paused) return;
    if (name === 'camera') { g.view = cams.next(); engine.post.reset = true; audio.oneShot('uiMove'); }
    if (name === 'reset') resetCar();
    if (name === 'lights') { g.lights = !g.lights; car.uniforms.uLights.value = g.lights ? 1 : 0; }
    if (name === 'photo') openPhoto();
    if (name === 'arrows') { const on = settings().arrows === 'off'; settings().arrows = on ? 'on' : 'off'; store.set('settings', { ...settings() }); ui.toast(on ? 'Arrows on' : 'Arrows off', { icon: 'arrow' }); }
    if (name === 'target' && g.kind === 'free') { plan(true); if (guide.goal) ui.toast(guide.goal.name, { icon: 'lantern' }); }
    if (name === 'hud') { g.hudOff = !g.hudOff; ui.showHud(g.hudOff ? null : g.kind, { route: g.race?.route.id }); }
  }
  function openPhoto() {
    g.paused = true; g.camTo = null; input.enable(false, true); const p = cams.camera.position, dx = p.x - st.pos[0], dy = p.y - st.pos[1] - 0.62, dz = p.z - st.pos[2]; Object.assign(cams.orbit, { yaw: Math.atan2(dx, dz), dist: Math.max(2.6, Math.hypot(dx, dy, dz)), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: 45, shift: 0, drop: 0, auto: 0, roll: 0, vYaw: 0, vPitch: 0 });
    g.photo = { fov: 45, focus: +cams.orbit.dist.toFixed(1), aperture: 2.8, exposure: 0, tilt: 0 }; applyPhoto(); ui.setScreen('photo', { ...g.photo });
  }
  function applyPhoto() { const p = g.photo; if (!p) return; cams.orbit.fov = p.fov; cams.orbit.roll = p.tilt * Math.PI / 180; const S = engine.post.settings; S.dof = { focus: p.focus, aperture: 2.2 / Math.max(p.aperture, 1) }; S.exposure = Math.pow(2, p.exposure); }
  async function savePhoto() { audio.oneShot('shutter'); g.saveNext = true; }

  function onAction(name, p = {}) {
    if (name === 'start') { audio.resume?.(); g.music('menu'); g.want = 'menu'; cut(() => atHome(g.want)); }
    else if (name === 'screen') { if (g.mode === 'menu') { g.want = p.name; if (p.name === 'title') cut(onTitle); else if (!g.titled) menuCam(p.name, true); } else if (p.name === 'garage') menuCam('garage'); }
    else if (name === 'play') play(p); else if (name === 'pause') pause(); else if (name === 'resume') resume();
    else if (name === 'restart') play({ mode: g.kind, route: g.race?.route.id, conditions: g.cond }); else if (name === 'reset') { resume(); resetCar(); }
    else if (name === 'target') { resume(); onKey('target'); }
    else if (name === 'quit') toMenu(p.to); else if (name === 'settings') applySettings();
    else if (name === 'garage') applyGarage(p); else if (name === 'conditions') { if (g.cond !== p.id) setConditions(p.id); }
    else if (name === 'photo') { if (p.open === true) openPhoto(); else if (p.open === false) { g.photo = null; Object.assign(cams.orbit, { roll: 0, fov: 44 }); engine.post.settings.dof = null; engine.post.settings.exposure = 1; ui.setScreen('pause', { mode: g.kind, name: g.race ? g.race.route.name : spot() }); } else if (p.photo) { Object.assign(g.photo, p.photo); applyPhoto(); } }
    else if (name === 'photoSave') savePhoto(); else if (name === 'camera') onKey('camera');
    else if (name === 'sound') audio.oneShot(p.name);
    else if (name === 'touch') { Object.assign(input.touch, p, { active: true }); }
  }
  function applySettings() {
    const s = settings(); audio.setMix({ engine: s.volumeEngine / 100, world: s.volumeForest / 100, music: s.volumeMusic / 100, ui: 0.8 }); quality.apply(s); cams.distanceScale = { near: 0.88, mid: 1, far: 1.22 }[s.cameraDistance] ?? 1; g.shake = s.cameraShake / 50;
    engine.post.settings.motionBlur = (s.motionBlur / 100) * 0.48; const help = { off: 0, none: 0, light: 0.75, strong: 1, full: 1 }[s.steerHelp] ?? 0.75; Object.assign(vehicle.aids, help ? { countersteer: help, stability: 0.5 + help * 0.5, traction: 1 } : { countersteer: 0.25, stability: 0.25, traction: 0.9 }); // "Off" keeps a rest of help, without any the car cannot be held with keys
  }
  function applyGarage(p) {
    const c = carOf(p.car), a = PAINTS.find(x => x.id === (p.paint || c.paint)) || PAINTS[0], r = RIMS.find(x => x.id === (p.rim || c.rim)) || RIMS[0]; car.setPaint(a); car.setRim(r.srgb); car.setStripes(c.stripe, a.id === 'schnee' || a.id === 'nebel' || a.id === 'ginkgo');
    if (car.setSkin(c.body + (c.kit || ''), () => buildSkin(c.body, c.kit))) { fx?.setCar(car.root); engine.post.reset = true; }
    nitro.state.seconds = c.tank; g.tune = c.tune; tuneFor(c.tune);
  }
  /** Factors of a car on the base numbers. Only values that the physics reads fresh in every step may be changed here. */
  function tuneFor({ power = 1, drag = 1, downforce = 1, gripFront = 1, gripRear = 1, boost = 1 }) {
    tune.engine.efficiency = TUNE.engine.efficiency * power * damage.power; tune.body.dragArea = TUNE.body.dragArea * drag; tune.body.downforceArea = TUNE.body.downforceArea * downforce;
    tune.tyre.mu = TUNE.tyre.mu * gripFront; tune.tyre.muRear = TUNE.tyre.muRear * gripRear / gripFront; tune.boost.accel = TUNE.boost.accel * boost;
  }

  // places and lanterns
  let zone = '', zoneT = 0;
  function explore(dt) {
    zoneT -= dt; if (zoneT <= 0) { zoneT = 0.5; const name = world.placeName?.(st.pos[0], st.pos[2]); if (name && name !== zone) { zone = name; if (g.kind === 'free') ui.toast(name, { kind: 'place' }); } }
    layout.lanterns.forEach((l, i) => { if (found.has(i)) return; const d = Math.hypot(l.x - st.pos[0], l.z - st.pos[2]); if (d < 7.5) { found.add(i); store.set('lanterns', [...found]); nitro.add(GAIN.lantern); mend(MEND.lantern); if (g.kind === 'free') plan(); g.lit = { i, t: 0 }; ui.setLantern?.(i); audio.oneShot('lantern'); ui.toast(found.size >= layout.lanterns.length ? 'Every lantern is lit' : tr('Lantern found, {0} of {1}', found.size, layout.lanterns.length), { icon: 'lantern' }); } });
    if (g.lit) { g.lit.t += dt; world.props?.setLantern?.(g.lit.i, Math.min(1, g.lit.t / 1.6)); if (g.lit.t > 1.6) g.lit = null; }
  }

  const hud = { speed: 0, rpm: 0, rpmMax: 9000, redline: 8500, gear: 1, x: 0, z: 0, heading: 0, time: 0, delta: null, progress: 0, checkpoint: 0, countdown: null, wrongWay: false, lost: false, drift: { score: 0, chain: 0, multiplier: 1, hold: 0 }, nitro: 0, burning: false, bend: null, against: false, goal: null, left: 0 };
  const snd = { rpm: 900, throttle: 0, gear: 1, speed: 0, wheels: st.wheels, impact: 0, airborne: false, cameraMode: 'chase', forest: 1, rain: 0, wind: 0.4, paused: false, boost: 0 }; const gp = { x: 0, z: 0, heading: 0 };
  let wasGear = 1; g.fade = 0; g.fadeTo = 1;

  function frame(dt) {
    dt = Math.min(dt, 0.1); if (g.slow > 0 && !g.paused) { g.slow -= dt; dt *= 0.3 + 0.7 * Math.max(0, 1 - g.slow / 0.3) ** 2; } g.time += dt; const inp = input.poll(dt); inp.autoGears = settings().gears !== 'manual' || input.device === 'touch';
    const driving = g.mode === 'drive' && !g.paused;
    if (driving || g.mode === 'result') {
      if (g.countdown !== null) { g.countdown -= dt; const c = Math.ceil(g.countdown); if (c !== g.lastCount) { g.lastCount = c; audio.oneShot(c > 0 ? 'countdown' : 'go'); } g.rev += (inp.throttle - g.rev) * Math.min(1, dt * 6); inp.throttle = 0; inp.brake = 0; inp.handbrake = 1; inp.steer = 0; if (g.countdown <= 0) { g.countdown = null; g.race.start(); } }
      if (g.mode === 'result') { inp.throttle = 0; inp.brake = 0.7; inp.steer = 0; inp.handbrake = Math.abs(st.speed) < 2 ? 1 : 0; }
      const ready = nitro.state.level >= 1, lit = nitro.update(dt, driving && g.countdown === null && inp.nitro > 0.5, st, g.drift.state); if (g.mode === 'result') nitro.state.power = 0; inp.boost = nitro.state.power; if (nitro.state.active) inp.throttle = 1;
      if (lit === 'on') { cams.addShake(0.35 * g.shake); input.rumble(0.7, 0.5, 220); } else if (lit === 'off') audio.oneShot('nitroOff'); else if (lit === 'empty') audio.oneShot('nitroEmpty'); if (!ready && nitro.state.level >= 1) audio.oneShot('nitroReady');
      if (driving && g.countdown === null) follow(inp);
      astray(dt, inp, driving);
      vehicle.step(dt, inp); const v = st; { const hit = driving ? damage.update(dt, st, settings().damage) : 0; if (hit) crashed(hit); st.hurt = Math.max(0, 1 - damage.state.health / 0.5); } g.jolt = Math.max(0, (g.jolt || 0) - dt * 2.4);
      if (st.impact > 1.2) { cams.addShake(Math.min(1, st.impact * 0.09) * g.shake); input.rumble(st.impact * 0.12, st.impact * 0.08, 140); }
      if (vehicle.isStuck && driving && (g.stuckT = (g.stuckT || 0) + dt) > 2.5) { g.stuckT = 0; resetCar(); } else if (!vehicle.isStuck) g.stuckT = 0;
      if (st.gear !== wasGear) { if (st.gear > 0 && wasGear > 0) audio.oneShot('shift'); wasGear = st.gear; }
      if (driving && g.race && g.countdown === null) { const ev = g.race.update(dt, v.pos[0], v.pos[2], heading(), v.speed); if (ev === 'checkpoint') { audio.oneShot('checkpoint'); nitro.add(GAIN.gate); mend(MEND.gate); world.gates?.next(g.race.next); } if (ev === 'finish') finish(); else if (g.race.missed && g.race.off < 8 && g.missed !== g.race.next) { g.missed = g.race.next; ui.toast(input.device === 'keyboard' ? 'Gate missed. R puts you in front of it.' : 'Gate missed. Reset puts you in front of it.', { icon: 'reset' }); } }
      if (driving && g.kind === 'drift' && g.countdown === null) { if (g.drift.update(dt, st) === 'lost') audio.oneShot('impact'); } else if (driving && g.countdown === null) g.drift.update(dt, st); // also fills the nitro tank
      if (driving) explore(dt);
      if (driving) { if (g.race) { guide.index = g.race.idx; guide.update(dt, v.pos[0], v.pos[2], heading(), v.speed); } else if (guide.update(dt, v.pos[0], v.pos[2], heading(), v.speed)) plan(); }
    } else if (g.mode === 'menu') { vehicle.step(dt, { throttle: 0, brake: 1, steer: 0, handbrake: 1, gearUp: false, gearDown: false, autoGears: true }); }
    const target = inp.brake > 0.05 && driving ? 1 : 0; car.uniforms.uBrake.value += (target - car.uniforms.uBrake.value) * Math.min(1, dt * 18); if (driving) car.uniforms.uDirt.value = Math.max(0.12, Math.min(1, car.uniforms.uDirt.value + dt * (g.cond === 'rain' ? -0.012 : 0.0016) * Math.min(1, Math.abs(st.speed) / 12)));
    if (g.dents !== damage.state.version) { g.dents = damage.state.version; car.setDents(damage.state.dents); }
    car.update(st);
    if (ghostCar) { const gh = g.race?.best?.ghost, on = driving && g.kind === 'time' && gh && g.countdown === null && ghostPose(gh, g.race.time, gp); ghostCar.root.visible = !!on; if (on) ghostCar.pose(gp, layout, dt); }

    if (g.cond === 'moon') { const p = car.root.position, k = townAt(p.x, p.z); car.headPower = 26 - 18 * k; } // full beam would wash out the signs that mirror in the wet streets

    // camera
    const back = driving && input.held('look'); if (back !== g.back) { g.back = back; engine.post.reset = engine.shadows.force = true; }
    if (driving) cams.drive(dt, st, car.root, input.look, input.held('look'));
    else { if (g.camTo) { const o = cams.orbit, k = 1 - Math.exp(-2.6 * dt); let dy = g.camTo.yaw - o.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); o.yaw += dy * k; for (const n of ['pitch', 'dist', 'fov', 'shift', 'drop']) o[n] += ((g.camTo[n] || 0) - (o[n] || 0)) * k; o.auto = g.camTo.auto; if (Math.abs(dy) < 0.01) g.camTo = null; } cams.show(dt, car.root, input.look); if (g.photo) cams.orbit.fov = g.photo.fov; }
    car.driver.visible = !(driving && cams.state.view === 'cockpit');

    arrows.update(dt, g.time, guide, Math.abs(st.speed), g.mode === 'drive' && !g.photo && !g.hudOff && settings().arrows !== 'off');
    fx?.update(g.paused ? 0 : dt, cams.camera, st); world.update(cams.camera, dt, g.time);
    const rpm = g.countdown === null ? st.rpm : 950 + g.rev * 6900; snd.rpm = rpm; snd.boost = driving ? nitro.state.power : 0; engine.post.final.u.uRush.value = g.photo ? 0 : Math.max(nitro.state.power * Math.min(1, Math.abs(st.speed) / 25), (g.jolt || 0) * 1.1) * settings().motionBlur / 100; snd.throttle = g.countdown === null ? st.throttle : g.rev; snd.gear = st.gear; snd.speed = Math.abs(st.speed); snd.impact = st.impact; snd.airborne = st.airborne; snd.cameraMode = !driving ? 'cinematic' : cams.state.view === 'cockpit' || cams.state.view === 'bonnet' ? 'cockpit' : 'chase'; snd.condition = g.cond; snd.impactKind = st.impactKind; { const w = world.creekNear(st.pos[0], st.pos[2]), m = cams.camera.matrixWorld.elements; snd.water = w.near; const dx = w.x - m[12], dz = w.z - m[14]; snd.waterPan = (dx * m[0] + dz * m[2]) / Math.max(4, Math.hypot(dx, dz)); } snd.rain = g.cond === 'rain' ? 1 : 0; snd.wind = G.uWind.value.z; snd.paused = g.paused; snd.forest = world.forestAt?.(st.pos[0], st.pos[2]) ?? 0.8; audio.update(dt, snd);
    if (g.mode === 'drive' && !g.paused) {
      hud.speed = Math.abs(st.speed); hud.rpm = rpm; hud.gear = g.countdown === null ? st.gear : 1; hud.x = st.pos[0]; hud.z = st.pos[2]; hud.heading = heading(); const r = g.race; hud.time = r ? r.time : 0; hud.delta = r ? r.delta : null; hud.progress = r ? r.progress : 0; hud.checkpoint = r ? r.next : 0; hud.countdown = g.countdown === null ? null : Math.max(0, Math.ceil(g.countdown)); hud.wrongWay = r ? r.wrongWay : false; hud.lost = !!g.lost; const d = g.drift.state; hud.drift.score = d.score; hud.drift.chain = d.chain; hud.drift.multiplier = d.multiplier; hud.drift.hold = d.hold; hud.nitro = nitro.state.level; hud.health = damage.state.health; hud.burning = nitro.state.active; hud.bend = settings().arrows === 'off' || g.countdown !== null ? null : guide.bend(); hud.against = !!guide.path && guide.against; hud.goal = guide.goal; hud.left = guide.left; ui.update(hud);
    }
    // fades run on real time
    g.fade += Math.sign(g.fadeTo - g.fade) * Math.min(Math.abs(g.fadeTo - g.fade), dt * 3.4); engine.post.final.u.uFade.value = g.fade * g.fade * (3 - 2 * g.fade); if (g.fade <= 0 && g.onBlack) { const f = g.onBlack; g.onBlack = null; f(); }
    const p = car.root.position; engine.sight(p.x, p.y + 0.75, p.z, (g.mode === 'menu' && g.titled) || (g.mode === 'drive' && !g.photo && (cams.state.view === 'cockpit' || cams.state.view === 'bonnet')) ? 0 : 1);
    engine.render(cams.camera, g.paused && !g.photo ? 1e-4 : dt);
    if (g.saveNext) { g.saveNext = false; try { canvas.toBlob(b => { if (!b) return ui.toast('Saving did not work'); savePicture(b).then(() => ui.toast('Picture saved', { icon: 'camera' }), () => ui.toast('Saving did not work')); }, 'image/png'); } catch { ui.toast('Saving did not work'); } }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  onTitle();
  return { frame, onAction, vehicle, cams, input, state: g, nitro, damage, guide, play, toMenu, setConditions, applySettings, applyGarage, place, found };
}
