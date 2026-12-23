// The scenes of the preview: where the car goes and where the camera stands. Loaded after film.js.
(() => {
  const F = window.__film, g = window.__game, E = window.__engine, st = F.st, K = window.__kit, { mix, smooth, clamp, curve, wrap } = F, rad = Math.PI / 180, S = {};
  const north = F.lane('laternenstadt', true), loop = F.lane('laternenstadt'); // north: up Neon Street, the long row of signs behind the car
  const night = (o = {}) => { F.G.uWet.value = o.wet ?? 0.45; E.post.gloss.u.uGloss.value = o.gloss ?? 1.5; F.head(o.head ?? 5); F.settings({ bloom: 0.08, saturation: 1.14, motionBlur: 0.26, ...o.post }); F.G.uFogDensity.value = o.fog ?? 0.002; };
  let begin = 0; const c0 = t => begin + t;
  F.head = v => { const c = window.__car; if (!('ownHead' in c)) { let game = c.headPower; Object.defineProperty(c, 'headPower', { get: () => c.ownHead ?? game, set: x => { game = x; }, configurable: true }); } c.ownHead = v; };
  let soft = null; const calm = (dt, k = 7) => (soft = soft === null ? F.travel() : soft + wrap(F.travel() - soft) * Math.min(1, dt * k)); // direction of travel without the jerk of a hit
  const day = (o = {}) => { F.head(null); F.settings({ bloom: 0.05, saturation: 1.12, motionBlur: 0.26, ...o.post }); };
  /** direction of the lane at a distance, for cameras that must not follow the nose of a sliding car */
  const way = () => F.travel();
  const copy = o => Object.defineProperties({}, Object.getOwnPropertyDescriptors(o)); // keeps getters, a driver starts afresh with every take

  // ---- the name of the game as a neon sign across the street
  F.sign = ({ at, y = 4.5, width = 9.6, lines = ['wordmark', 'nitromark'] }) => {
    if (window.__signs) return (F.signs = window.__signs); const T = K.THREE, U = { uPower: { value: 0 }, uTint: { value: new T.Color(1, 0.17, 0.06) } }, W = { uPower: U.uPower, uTint: { value: new T.Color(1, 0.30, 0.16) } }, R = { uPower: { value: 0 }, uTint: { value: new T.Color(0.10, 0.42, 1) } }, Q = { uPower: R.uPower, uTint: { value: new T.Color(0.25, 0.62, 1) } };
    const lamp = (u, k, face) => K.createMaterial({ name: 'film:sign', side: 'double', uniforms: u, uniformsGLSL: 'uniform float uPower; uniform vec3 uTint;', varyings: 'vec3 vOn;', vertex: 'void vertexObject(inout Vertex v){ vOn=v.nrm; }', surface: `void surface(inout Surface s){ s.albedo=vec3(.018); s.roughness=.4; s.metallic=.3; s.emissive=uTint*uPower*${k.toFixed(2)}*${face ? 'mix(.10,1.,smoothstep(.5,.9,abs(vOn.z)))' : '1.'}; }` });
    const steel = K.createMaterial({ name: 'film:steel', side: 'double', surface: 'void surface(inout Surface s){ s.albedo=vec3(.03); s.roughness=.45; s.metallic=.8; }' }), root = new T.Group(), mats = { body: [lamp(U, 0.20, true), lamp(R, 0.24, true)], tube: [lamp(W, 1.7), lamp(Q, 1.6)] }, doc = new DOMParser().parseFromString(`<div>${K.wordmark()}</div>`, 'text/html');
    const add = (geo, set) => { const m = new T.Mesh(geo, set.main); K.applyMaterial(m, set); root.add(m); return m; };
    let top = y; lines.forEach((cls, n) => { const svg = doc.querySelector('svg.' + cls), vb = svg.getAttribute('viewBox').split(' ').map(Number), w = n ? width * 0.60 : width, k = w / vb[2], data = new K.SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${svg.innerHTML}</svg>`), h = 100 * k, base = n ? y - h - 0.42 : y; if (!n) top = y + h;
      for (const p of data.paths) { for (const s of K.SVGLoader.createShapes(p)) { const e = new T.ExtrudeGeometry(s, { depth: 9, bevelEnabled: false, curveSegments: 14 }); e.applyMatrix4(new T.Matrix4().makeScale(k, -k, -k)); e.translate(-w / 2 + (n ? 0 : 0), base + h, 0); add(e, mats.body[n]); }
        for (const q of p.subPaths) { const line = K.SVGLoader.pointsToStroke(q.getPoints(16), K.SVGLoader.getStrokeStyle(5.2, '#fff', 'round', 'round')); if (!line) continue; line.applyMatrix4(new T.Matrix4().makeScale(k, -k, -k)); line.translate(-w / 2, base + h, 0.05); line.computeVertexNormals(); add(line, mats.tube[n]); } }
      for (const v of [0.22, 0.78]) { const bar = new T.BoxGeometry(n ? w + 0.8 : 12.4, 0.07, 0.07); bar.translate(0, base + h * v, -9 * k - 0.06); add(bar, steel); } });
    for (const x of [-width * 0.27, width * 0.27]) { const rod = new T.BoxGeometry(0.05, 0.6, 0.05); rod.translate(x, y - 0.2, -0.25); add(rod, steel); }
    root.position.set(at.x, F.ground(at.x, at.z), at.z); root.rotation.y = at.dir; root.updateMatrixWorld(true); E.addMesh(root); E.shadows.force = true; return (F.signs = window.__signs = { root, name: U.uPower, run: R.uPower, show(on) { root.visible = on; }, top });
  };
  F.ground = (x, z) => window.__world.layout.heightAt(x, z);

  // ---- 1  the hero slides towards the camera, the row of signs behind it
  { const beta = curve([[-1.6, 0], [-0.7, 0.50], [0.4, 0.60], [0.75, 0.40], [1.15, 0.05]]), left = curve([[-1.6, -1.5], [0.3, 0.9], [1.3, -0.4]]), v = 21;
    const T0 = 0.20; S.hero = { cond: 'moon', look: () => night({ head: 1.2 }), pre: 1.6, seconds: 100 / 60, slow: t => (t < 0 ? 1 : t < 1.08 ? 0.22 : mix(0.22, 1.2, smooth((t - 1.08) / 0.22))), path: u => { const t = u + T0, p = north.at(172 + v * t, left(t)); return { ...p, dir: p.dir + Math.atan2((left(t + 0.03) - left(t - 0.03)) / 0.06, v), beta: beta(t) + 0.02 * Math.sin(t * 9), gas: 1 }; },
      camera: (c, u) => { const t = u + T0, h = north.at(180).dir, k = clamp(t / 0.42), out = smooth((t - 0.44) / 0.34); F.look(F.at(mix(mix(7.4, 5.7, k), -2.5, out), mix(mix(1.5, 1.2, k), 2.9, out), mix(0.50, 0.40, k), h), F.at(mix(0.2, -1.6, out), mix(-0.1, 0, out), 0.60, h), mix(33, 38, k) + out * 12, 0.03 - 0.05 * k); F.shake(F.real, 0.0008 + out * 0.004); } }; }

  // ---- 2  nitro, from behind: the flames light up, the car shoots off
  function at2(p) { return { x: p.x, z: p.z, heading: p.dir }; }
  S.nitro = { cond: 'moon', look: () => night({ head: 9, post: { autoExposure: 0.25, exposure: 0.95 } }), // the black tail fills the picture, the eye must not open for it
    pre: 1, seconds: 100 / 60, place: at2(north.at(150, -0.6)), speed: 13, drive: t => ({ throttle: t > 0 ? 1 : 0.35, nitro: t > 0.12 ? 1 : 0 }),
    camera: (c, t) => { const away = Math.max(0, t - 0.18), d = 3.9 + 2.1 * (1 - Math.exp(-away * 2.2)) + 0.9 * away * away; F.look(F.at(-d, 0.95 - 0.3 * away, 0.44 + 0.22 * away), F.at(3, 0.1, 0.80), mix(38, 68, smooth((t - 0.1) / 0.45)), -0.025); F.shake(t, t > 0.12 ? 0.005 * Math.exp(-(t - 0.12) * 1.6) + 0.0018 : 0.0008, 14); } };

  // ---- 3  the name: a neon sign over the street lights up, the car shoots through below
  S.title = { cond: 'moon', look: () => { night({ gloss: 1.5, head: 6 }); F.sign({ at: north.at(268), y: 4.55, width: 9.4 }); }, pre: 1.2, seconds: 100 / 60, path: t => ({ ...north.at(236 + 24 * t + 3 * t * t, 0.5), beta: 0.03 * Math.sin(t * 3), gas: 1 }),
    each0: t => { const s = F.signs, flick = t < 0 ? 0 : t < 0.05 ? 1.7 : t < 0.09 ? 0.12 : t < 0.14 ? 1.3 : t < 0.17 ? 0.35 : 1; s.name.value = flick; const u = t - 0.4167; s.run.value = u < 0 ? 0 : u < 0.05 ? 1.7 : u < 0.08 ? 0.15 : 1; },
    camera: (c, t) => { const p = north.at(284 + 1.2 * t, -0.7), y = F.ground(p.x, p.z); F.look([p.x, y + 0.62, p.z], [north.at(262).x, y + 3.35, north.at(262).z], 47 - 2 * t, 0); F.shake(t, 0.0012 + 0.006 * Math.exp(-Math.max(0, t) * 5)); } };

  // ---- the picture for the post: a slide right below the lit sign, seen from the wet road
  S.poster = { cond: 'moon', look: () => { night({ gloss: 1.6, head: 2.2, post: { motionBlur: 0.10 } }); F.sign({ at: north.at(268), y: 4.55, width: 9.4 }); }, sign: true, pre: 1.6, seconds: 0.5, at: 276.6, side: 0.9, turn: 0.55, cam: [285.2, -0.9, 0.46], aim: [266, 0.2, 2.35], fov: 46, roll: 0,
    path: t => { const o = F.poster, p = north.at(o.at + 15 * (t - 0.25), o.side - 0.6 * (t - 0.25)); return { ...p, beta: o.turn * smooth((t + 1.3) / 0.8), gas: 1, spin: 9 }; }, each0: () => { F.signs.name.value = F.signs.run.value = 1; },
    camera: () => { const o = F.poster, p = north.at(o.cam[0], o.cam[1]), q = north.at(o.aim[0], o.aim[1]), y = F.ground(p.x, p.z); F.look([p.x, y + o.cam[2], p.z], [q.x, y + o.aim[2], q.z], o.fov, o.roll); } };

  // ---- 4  drift through the hairpin
  { const s0 = 176, v = 17.2, beta = curve([[-1.4, 0], [-0.3, -0.06], [0.35, 0.55], [1.2, 0.70], [2.6, 0.66], [3.6, 0.60], [4.6, 0.10], [5.2, -0.10], [5.8, 0]]), left = curve([[-1.4, -1.4], [0, -2.0], [1.4, 0.8], [3.4, 0.4], [5, -1.6]]), wob = t => 0.03 * Math.sin(t * 5.1) + 0.02 * Math.sin(t * 8.7);
    const path = t => { const p = loop.at(s0 + v * t, left(t)); return { ...p, beta: beta(t) + wob(t) * clamp(beta(t) * 2), gas: t < 0 ? 0.3 : 1, hand: t > -0.1 && t < 0.25 ? 1 : 0 }; };
    const base = { cond: 'moon', look: () => night({ head: 9 }), path };
    S.driftIn = { ...base, pre: 1.4, seconds: 50 / 60 + 0.4, start: 0.75, camera: (c, t) => { const p = loop.at(s0 + v * 1.55, -5.2), y = F.ground(p.x, p.z), h = way(); F.look([p.x, y + 0.5, p.z], F.at(0.4, 0, 0.55, h), 46, 0.03); F.shake(t, 0.0018); } };
    S.driftWheel = { ...base, pre: 1.6, seconds: 50 / 60 + 0.4, start: 1.5, camera: (c, t) => { F.look(F.at(-4.2 + 0.4 * t, -2.6, 0.40), F.at(-0.5, -0.4, 0.60), 50, -0.05); F.shake(t, 0.003, 15); } };
    S.driftOver = { ...base, pre: 1.6, seconds: 1.4, start: 1.3, camera: (c, t) => { const h = loop.at(s0 + v * (c0(t) - 0.35)).dir; F.look(F.at(-6.2, -2.2, 5.2, h), F.at(1.0, 0.2, 0.2, h), 56, 0.06); F.shake(t, 0.002); } };
    S.driftOut = { ...base, pre: 1.4, seconds: 100 / 60, start: 2.95, slow: t => (t < 0 ? 1 : 0.62), camera: (c, t) => { const h = way(); F.look(F.at(6.3 - t * 0.5, 1.25, 0.46, h), F.at(0, -0.1, 0.62, h), 41, 0.04); F.shake(t, 0.0016); } }; }

  // ---- 5  side by side with the front wheel, neon rushing past
  S.wheel = { cond: 'moon', look: night, pre: 1, seconds: 1.2, path: t => ({ ...north.at(170 + 36 * t, -0.8), beta: 0.015 * Math.sin(t * 4), gas: 1 }), camera: (c, t) => { F.look(F.at(2.9 - 0.8 * t, 2.35, 0.42), F.at(-0.7, 0.35, 0.60), 52, 0.03); F.shake(t, 0.003, 16); } };

  // ---- 6  Lantern Street from above the car
  S.lantern = { cond: 'moon', look: () => night({ head: 12 }), pre: 1, seconds: 1.7, path: t => ({ ...loop.at(20 + 27 * t, 0.5 * Math.sin(t * 2)), beta: 0.04 * Math.sin(t * 3), gas: 1 }), camera: (c, t) => { const h = way(); F.look(F.at(-6.2, -0.8, 1.15, h), F.at(6, 0, 1.55, h), 52, 0.01); F.shake(t, 0.002); } };

  // ---- 7  into the guard rail of the hairpin: sparks
  { const base = { cond: 'moon', look: () => night({ head: 5 }), pre: 0.10, seconds: 100 / 60, place: at2(loop.at(186, 0)), speed: 32, slow: t => (t < 0.40 ? 1 : mix(1, 0.30, smooth((t - 0.40) / 0.07))), get drive() { return F.driver(loop, { left: t => -6 * clamp((t + 0.10) / 0.5) }); } }; // the hit falls on the second beat
    const jolt = t => { if (st.impact > 1) F.hitAt ??= t; F.shake(F.real, 0.0015 + (F.hitAt === undefined ? 0 : 0.016 * Math.exp(-(t - F.hitAt) * 9)), 16); };
    S.crashA = Object.assign(copy(base), { camera: (c, t, dt) => { const h = calm(dt); F.look(F.at(4.6, 1.9, 0.50, h), F.at(0.7, -0.5, 0.52, h), 46, 0.05); jolt(t); } });
    S.crashB = Object.assign(copy(base), { camera: (c, t, dt) => { const h = calm(dt); F.look(F.at(4.2, -0.2, 1.9, h), F.at(1.0, -0.8, 0.40, h), 54, 0.07); jolt(t); } });
    S.crashC = Object.assign(copy(base), { camera: (c, t, dt) => { const h = calm(dt); F.look(F.at(-3.7, 1.3, 0.80, h), F.at(2.6, -1.0, 0.52, h), 56, -0.03); jolt(t); } }); }

  // ---- 8  by day: red maples, the tunnel of gates, the ford, the jump
  const wald = F.lane('waldrunde'), shrine = F.lane('schreinpfad'), ridge = F.lane('bergkamm');
  S.maple = { cond: 'sun', look: day, pre: 1.2, seconds: 0.9, path: t => ({ ...wald.at(196 + 31 * t, 0.4 * Math.sin(t * 2)), beta: 0.05 + 0.04 * Math.sin(t * 4), gas: 1 }), camera: (c, t) => { const h = way(); F.look(F.at(6.6 - 1.4 * t, 2.1, 0.42, h), F.at(-0.4, 0, 0.85, h), 50, 0.03); F.shake(t, 0.004, 15); } };
  S.gates = { cond: 'golden', look: day, pre: 1.2, seconds: 0.9, path: t => ({ ...shrine.at(606 + 34 * t, 0), beta: 0.03 * Math.sin(t * 5), gas: 1 }), camera: (c, t) => { const h = way(); F.look(F.at(-5.4 - 0.8 * t, 0.7, 0.62, h), F.at(6, 0, 1.5, h), 68, -0.02); F.shake(t, 0.005, 15); } };
  S.ford = { cond: 'golden', look: day, pre: 1.0, seconds: 0.9, path: t => ({ ...wald.at(1103 + 25 * t, 0), beta: 0.02 * Math.sin(t * 5), gas: 1 }), camera: (c, t) => { const p = wald.at(1120, 2.7), y = F.ground(p.x, p.z); F.look([p.x, y + 0.55, p.z], F.at(1.0, 0, 0.55), 52, 0.02); F.shake(t, 0.004, 15); } };
  S.jump = { cond: 'golden', look: day, pre: 0.95, seconds: 100 / 60, place: at2(ridge.at(1462, 0)), speed: 48, slow: t => (t < 0 ? 1 : t < 0.3 ? 0.6 : t < 1.2 ? mix(0.6, 0.2, smooth((t - 0.3) / 0.12)) : mix(0.2, 1, smooth((t - 1.2) / 0.14))), get drive() { return F.driver(ridge, { near: 6, ahead: 0.35, extra: () => ({ nitro: 1 }) }); }, camera: (c, t) => { const p = ridge.at(1531, 3.6), y = F.ground(p.x, p.z); F.look([p.x, y + 0.45, p.z], F.at(0.6, 0, 0.55), 46, -0.03); F.shake(F.real, 0.003, 15); } };

  // ---- 9  the game as a player sees it, with its display
  const real = () => { F.head(null); F.normal(); };
  S.play = { cond: 'moon', hud: true, mode: 'time', look: real, pre: 0.6, seconds: 100 / 60, place: at2(loop.at(4, -0.6)), speed: 22, get drive() { return F.driver(loop, { left: () => -0.8, near: 8, ahead: 0.48, sharp: 3 }); } };
  S.playNitro = { cond: 'moon', hud: true, look: real, pre: 0.5, seconds: 100 / 60, place: at2(loop.at(300, 0.3)), speed: 32, get drive() { return F.driver(loop, { near: 8, ahead: 0.48, sharp: 3, extra: t => ({ nitro: t > 0.2 ? 1 : 0 }) }); } };
  S.playDrift = { ...S.driftIn, hud: true, mode: 'drift', look: real, camera: null, pre: 1.9, seconds: 100 / 60, start: 1.1 };

  // ---- 10  menus: each step is a click a player would make. Needs a freshly loaded page
  F.click = async sel => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) throw new Error('not there: ' + sel); e.click(); for (let i = 0; i < 300 && window.__car.skinning; i++) await F.sleep(20); await F.sleep(30); };
  F.idle = async n => { for (let i = 0; i < n; i++) { g.frame(1 / 60); await F.sleep(4); } };
  F.enter = async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true })); await F.idle(80); };
  F.shots = S;
  /** Gets everything ready for a scene and returns what F.scene needs. */
  F.take = async (name, o = {}) => {
    const base = Object.defineProperties({}, Object.getOwnPropertyDescriptors(S[name])), s = { ...base, ...o }, from = s.start || 0, key = `${s.cond}|${s.car || 'raijin'}|${s.mode || 'free'}`; begin = from; F.hitAt = undefined; soft = null;
    if (window.__now !== key) { await F.start({ mode: s.mode || 'free', cond: s.cond, car: s.car || 'raijin', route: s.route || 'laternenstadt', hud: s.hud }); window.__now = key; } if (g.state.countdown !== null) { g.state.countdown = 0.001; g.frame(1 / 60); g.frame(1 / 60); }
    F.signs = window.__signs; F.signs?.show(false); F.poster = s; (s.look || (() => {}))(); const lit = name === 'title' || !!s.sign, own = window.__world.sign?.mesh; if (lit) F.signs.show(true); if (own) own.visible = !lit; // the game has the same sign, only higher g.state.hudOff = !s.hud;
    const shift = f => f && (from ? (t, ...a) => f(t + from, ...a) : f), cam = s.camera, each0 = s.each0; return { ...s, path: shift(s.path), drive: shift(s.drive), camera: cam || each0 ? (c, t, dt) => { each0?.(t); cam?.(c, t, dt); } : null };
  };
})();
