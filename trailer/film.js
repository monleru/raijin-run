// The film set inside the running game: drives the car, moves the camera and records what the game draws. Loaded by server.mjs, used by the jobs.
(() => {
  const g = window.__game, E = window.__engine, V = g.vehicle, st = V.state, cams = g.cams, cam = cams.camera, canvas = E.renderer.domElement, S = E.post.settings; window.__manual = true;
  const O = window.__orig ||= { render: E.render.bind(E), poll: g.input.poll.bind(g.input), drive: cams.drive.bind(cams), show: cams.show.bind(cams), settings: { ...S }, wet: E.sky.apply.bind(E.sky) };
  const sleep = ms => new Promise(r => setTimeout(r, ms)), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = k => (k = clamp(k), k * k * (3 - 2 * k)), post = (path, body) => fetch(path, { method: 'POST', body }).then(async r => { if (!r.ok) throw new Error(await r.text()); });
  const heading = () => { const [x, y, z, w] = st.quat; return Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)); };
  let director = null, inputs = null, clock = 0, drawing = true;
  E.render = (c, dt) => { if (drawing) O.render(c, dt); };
  g.input.poll = dt => { const o = O.poll(dt); if (inputs) Object.assign(o, { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: 0 }, inputs(clock, st, dt) || {}); return o; };
  const direct = (c, dt) => { if (director) { director(cam, clock, dt); const y = window.__world.layout.heightAt(cam.position.x, cam.position.z) + 0.1; if (cam.position.y < y) cam.position.y = y; cam.updateMatrixWorld(); } return c; };
  cams.drive = (dt, ...a) => direct(O.drive(dt, ...a), dt); cams.show = (dt, ...a) => direct(O.show(dt, ...a), dt);

  const G = E.meshes.find(m => m.userData.mats?.main?.uniforms.uWet).userData.mats.main.uniforms; // shared by all materials
  const F = window.__film = {
    G,
    g, E, st, cam, sleep, clamp, mix, smooth, heading, post,
    card() { const e = E.gl.getExtension('WEBGL_debug_renderer_info'); return `${e ? E.gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'} | ${canvas.width}x${canvas.height} drawn at ${E.w}x${E.h} | ${E.quality.name}`; },
    size(w, h, scale = 1) { E.resize(w, h, scale); },
    /** point relative to the car: forward, left, up in metres. travel = true follows the direction of travel in place of the nose. */
    at(fwd = 0, left = 0, up = 0, h = heading()) { const s = Math.sin(h), c = Math.cos(h), p = st.pos; return [p[0] + s * fwd + c * left, p[1] + up, p[2] + c * fwd - s * left]; },
    travel() { return st.speed > 2 ? Math.atan2(st.vel[0], st.vel[2]) : heading(); },
    /** puts the camera somewhere and points it at something */
    look(from, to, fov = 40, roll = 0) { cam.position.set(...from); cam.up.set(0, 1, 0); cam.lookAt(...to); if (roll) cam.rotateZ(roll); cam.fov = fov; },
    shake(t, a, w = 9) { const n = (k, f) => Math.sin(t * w * f + k * 5.1) * 0.6 + Math.sin(t * w * f * 1.73 + k * 2.3) * 0.4; cam.rotateX(n(1, 1) * a); cam.rotateY(n(2, 0.83) * a); cam.rotateZ(n(3, 0.7) * a * 0.7); },
    /** a new drive without waiting for the menus */
    async start({ mode = 'free', cond = 'moon', route = 'laternenstadt', car, hud = false } = {}) {
      if (car) { g.applyGarage({ car }); for (let i = 0; i < 200 && window.__car.skinning; i++) await sleep(20); } director = inputs = null; drawing = true; g.state.view = 'chase'; g.play({ mode, route, conditions: cond }); for (let i = 0; i < 60; i++) { g.frame(1 / 60); await sleep(0); } g.state.hudOff = !hud; g.nitro.state.level = 1;
    },
    settings(o) { Object.assign(S, o); },
    normal() { Object.assign(S, O.settings); g.applySettings(); },
    /** Runs a scene frame by frame. each(i, t) is called right after a picture has been drawn. */
    async scene({ place, speed = 0, path, pre = 1, seconds = 2, fps = 60, drive, camera, slow = () => 1, each, log, quiet = false, prep, nitro = 1, hud = false }) {
      if (path) { const p = path(-pre); place = { x: p.x, z: p.z, heading: p.dir + (p.beta || 0) }; } clock = -pre; F.stunt(null); if (place) g.place(place, speed); F.stunt(path); g.nitro.state.level = nitro; g.damage.mend?.(1); g.state.slow = 0; g.state.hudOff = !hud; inputs = drive || null; director = camera || null; clock = -pre; prep?.(); const from = -Math.round(pre * fps), to = Math.round(seconds * fps); const notes = [];
      for (let i = from; i < to; i++) { const k = slow(i / fps), dt = k / fps; F.real = i / fps; drawing = !quiet || i >= -40; g.frame(dt); clock += dt; if (i >= 0) { if (log) notes.push(note(dt)); await each?.(i, i / fps); } if (i % 6 === 0) await sleep(0); }
      return notes;
    },
    /** One picture of many small ones, to look at a scene. */
    sheet(cols = 4, w = 480, h = 270) { const c = document.createElement('canvas'), x = c.getContext('2d'); let n = 0; const cells = []; return { add(label = '') { const s = document.createElement('canvas'); s.width = w; s.height = h; const y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(canvas, 0, 0, w, h); if (label) { y.font = '600 15px sans-serif'; y.fillStyle = '#000a'; y.fillRect(0, 0, y.measureText(label).width + 12, 21); y.fillStyle = '#fff'; y.fillText(label, 6, 16); } cells.push(s); n++; }, async save(name) { c.width = cols * w; c.height = Math.ceil(n / cols) * h; cells.forEach((s, i) => x.drawImage(s, (i % cols) * w, Math.floor(i / cols) * h)); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9)); await post(`/put?f=${name}.jpg`, b); return `${name}.jpg ${n}`; } }; },
    async still(name, w = 1920, q = 0.95) { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * canvas.height / canvas.width); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, 0, 0, c.width, c.height); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); await post(`/put?f=${name}.jpg`, b); },
    /** Records the canvas as a raw H.264 stream, on the video chip where there is one. */
    async video(name, { fps = 60, mbit = 180, w = canvas.width, h = canvas.height } = {}) {
      const parts = []; let bytes = 0, n = 0, bad = null; const enc = new VideoEncoder({ output: c => { const b = new Uint8Array(c.byteLength); c.copyTo(b); parts.push(b); bytes += b.length; }, error: e => { bad = e; } });
      const cfg = { codec: 'avc1.640034', width: w, height: h, bitrate: mbit * 1e6, framerate: fps, latencyMode: 'quality', bitrateMode: 'variable', hardwareAcceleration: 'prefer-hardware', avc: { format: 'annexb' } }; let ok = await VideoEncoder.isConfigSupported(cfg).catch(() => ({})); if (!ok.supported) { cfg.hardwareAcceleration = 'no-preference'; ok = await VideoEncoder.isConfigSupported(cfg).catch(() => ({})); } if (!ok.supported) throw new Error('this browser cannot record ' + w + 'x' + h); enc.configure(cfg);
      return { async frame() { if (bad) throw bad; const f = new VideoFrame(canvas, { timestamp: Math.round(n * 1e6 / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: n % 20 === 0 }); f.close(); n++; while (enc.encodeQueueSize > 3) await sleep(1); }, async end() { await enc.flush(); enc.close(); if (bad) throw bad; await post(`/put?f=${name}.h264`, new Blob(parts)); return { name, frames: n, MB: +(bytes / 1e6).toFixed(1), chip: cfg.hardwareAcceleration }; } };
    },
    /** Films a scene: name.h264 with every frame, name.json with what the car did, for the sound. */
    async film(name, o) { const v = await F.video(name, o.video), t = performance.now(), notes = await F.scene({ ...o, log: true, each: async (i, s) => { await v.frame(); await o.each?.(i, s); } }), r = await v.end(); await post(`/put?f=${name}.json`, JSON.stringify(notes)); r.ms = Math.round((performance.now() - t) / notes.length); return r; },
    /** Looks at a scene: only every n-th frame goes on the sheet. */
    async peek(name, o, { every = 15, cols = 4, w = 480 } = {}) { const s = F.sheet(cols, w, Math.round(w * 9 / 16)), t = performance.now(); let k = 0; await F.scene({ ...o, each: (i, x) => { k++; if (i % every === 0) s.add(`${x.toFixed(2)}  ${(st.speed * 3.6).toFixed(0)} km/h`); } }); const r = await s.save(name); return `${r}, ${Math.round((performance.now() - t) / k)} ms a frame`; },
  };
  // ---- lanes: a route as a line to measure along, in metres
  const L = window.__world.layout, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); F.wrap = wrap;
  F.lane = (id, back = false) => { const l = L.routes.find(r => r.id === id).line, n = l.n, step = l.step || 1, len = n * step; return { length: len, at(s, left = 0) { let q = (((back ? len - s : s) / step) % n + n) % n; const i = Math.floor(q) % n, j = (i + 1) % n, f = q - Math.floor(q), m = back ? -1 : 1; const tx = mix(l.tx[i], l.tx[j], f) * m, tz = mix(l.tz[i], l.tz[j], f) * m, w = Math.hypot(tx, tz), x = mix(l.x[i], l.x[j], f), z = mix(l.z[i], l.z[j], f); return { x: x + tz / w * left, z: z - tx / w * left, dir: Math.atan2(tx, tz), curve: mix(l.curvature[i], l.curvature[j], f) * m, width: l.width[i] }; } }; };
  /** Smooth curve through points [[t, value], ...] */
  F.curve = pts => t => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], smooth((t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]))); return pts[pts.length - 1][1]; };
  /** Keys of a player who follows a lane: returns a drive() for scene(). left(t) in metres, extra(t, st) can add or change inputs. */
  F.driver = (lane, { left = () => 0, near = 5, ahead = 0.25, sharp = 2.2, extra = () => ({}) } = {}) => { let s = null; return (t, c) => { const d = q => { const p = lane.at(q, left(t)); return Math.hypot(p.x - c.pos[0], p.z - c.pos[2]); }; if (s === null) { let b = 1e9; for (let q = 0; q < lane.length; q++) { const e = d(q); if (e < b) { b = e; s = q; } } } let b = 1e9, bs = s; for (let q = s - 2; q < s + 12; q += 0.5) { const e = d(q); if (e < b) { b = e; bs = q; } } s = bs;
    const p = lane.at(s + near + Math.abs(c.speed) * ahead, left(t)), e = wrap(Math.atan2(p.x - c.pos[0], p.z - c.pos[2]) - heading()); return { throttle: 1, brake: 0, steer: clamp(e * sharp, -1, 1), ...extra(t, c, s) }; }; };
  /** Films the whole page, display and menus included: pictures name-0000.jpg and so on. */
  F.pages = async (name, o, q = 93) => { let n = 0; const t = performance.now(), notes = await F.scene({ ...o, log: true, each: async (i, x) => { await o.each?.(i, x); await post(`/shot?q=${q}&f=${name}-${String(i).padStart(4, '0')}.jpg`, ''); n++; } }); await post(`/put?f=${name}.json`, JSON.stringify(notes)); return { name, frames: n, ms: Math.round((performance.now() - t) / n) }; };

  // ---- a stunt driver: the car follows a path with a chosen drift angle, wheels, springs, smoke and marks answer to it like on a normal drive
  const C = { zf: 1.36, zr: -1.36, tf: 0.84, tr: 0.83, rf: 0.352, rr: 0.36, base: 2.72 }, GEAR = [0, 3.34, 2.41, 1.85, 1.46, 1.18, 0.96, 0.79], FINAL = 4.10; O.step ||= V.step.bind(V);
  F.stunt = path => {
    if (!path) { V.step = O.step; return; }
    let t = null, roll = 0, rollV = 0, pitch = 0, pitchV = 0, gear = 3, rest = null, last = null; const e = 1e-3, wh = [[C.tf, C.zf, C.rf], [-C.tf, C.zf, C.rf], [C.tr, C.zr, C.rr], [-C.tr, C.zr, C.rr]], spin = [0, 0, 0, 0];
    V.step = (dt, inp) => {
      if (!rest) { const p = path(clock); V.reset(p.x, p.z, p.dir + (p.beta || 0), 0); for (let i = 0; i < 40; i++) O.step(1 / 60, { throttle: 0, brake: 1, steer: 0, handbrake: 1, autoGears: true }); rest = { c: st.wheels.map(w => w.compression), y: st.pos[1] - L.heightAt(st.pos[0], st.pos[2]) }; t = clock; }
      t = clock + dt; const a = path(t - e), b = path(t + e), p = path(t), vx = (b.x - a.x) / (2 * e), vz = (b.z - a.z) / (2 * e), v = Math.hypot(vx, vz), c = path(t + 0.02), d = path(t - 0.02), v1 = [(c.x - p.x) / 0.02, (c.z - p.z) / 0.02], v0 = [(p.x - d.x) / 0.02, (p.z - d.z) / 0.02], ax = (v1[0] - v0[0]) / 0.02, az = (v1[1] - v0[1]) / 0.02;
      const beta = p.beta || 0, dir = v > 0.3 ? Math.atan2(vx, vz) : p.dir, h = dir + beta, yaw = wrap((b.dir + (b.beta || 0)) - (a.dir + (a.beta || 0))) / (2 * e), sn = Math.sin(h), cs = Math.cos(h), side = ax * cs - az * sn, ahead = ax * sn + az * cs, forward = v * Math.cos(beta), across = -v * Math.sin(beta); // left is positive
      // the body leans on its springs, with a little unrest from the road
      if (dt > 0) for (let k = 0; k < 4; k++) { const q = dt / 4, buzz = Math.min(1, v / 25), rw = clamp(side, -14, 14) * 0.0038 + Math.sin(t * 31) * 0.0016 * buzz, pw = -clamp(ahead, -12, 12) * 0.0032 + Math.sin(t * 27 + 1) * 0.0013 * buzz; rollV += ((rw - roll) * 190 - rollV * 17) * q; roll += rollV * q; pitchV += ((pw - pitch) * 190 - pitchV * 17) * q; pitch += pitchV * q; }
      const at = (x, z) => L.heightAt(p.x + cs * x + sn * z, p.z - sn * x + cs * z), g = wh.map(([x, z]) => at(x, z)), sz = (g[0] + g[1] - g[2] - g[3]) / (2 * C.base), sx = (g[0] + g[2] - g[1] - g[3]) / (4 * 0.835), lift = (g[0] + g[1] + g[2] + g[3]) / 4;
      const rx = -Math.atan(sz) + pitch, rz = Math.atan(sx) + roll, q = mul(mul([0, Math.sin(h / 2), 0, Math.cos(h / 2)], [Math.sin(rx / 2), 0, 0, Math.cos(rx / 2)]), [0, 0, Math.sin(rz / 2), Math.cos(rz / 2)]); for (let i = 0; i < 4; i++) st.quat[i] = q[i];
      st.pos[0] = p.x; st.pos[1] = lift + rest.y; st.pos[2] = p.z; st.vel[0] = vx; st.vel[1] = 0; st.vel[2] = vz; st.angVel[0] = st.angVel[2] = 0; st.angVel[1] = yaw; st.speed = forward; st.accelG[0] = side / 9.81; st.accelG[1] = ahead / 9.81; st.driftAngle = -beta;
      st.throttle = p.gas ?? 1; st.brake = p.brake || 0; st.handbrake = p.hand || 0; st.boost = inp.boost || 0; st.airborne = false; st.airTime = 0; st.impact = 0; st.impactKind = st.impactWhat = ''; st.scrape = 0; V.isStuck = false;
      const loose = Math.min(1, Math.abs(beta) / 0.45), extra = p.spin ?? loose * 6.5, bend = Math.atan2(yaw * C.base, Math.max(5, v)); st.steer = clamp(p.steer ?? (-beta * 0.92 + bend * 0.55), -0.66, 0.66);
      wh.forEach(([x, z, r], i) => { const w = st.wheels[i], rear = i > 1, px = p.x + cs * x + sn * z, pz = p.z - sn * x + cs * z, vf = forward + yaw * -x * 0 + (rear ? extra * (st.throttle > 0.1 ? 1 : 0) : 0), va = across + yaw * z, turn = rear ? 0 : st.steer, roll_ = rear ? (st.handbrake > 0.5 ? 0 : vf) : forward * Math.cos(turn) + va * Math.sin(turn), lat = rear ? va : va * Math.cos(turn) - forward * Math.sin(turn);
        w.contact = true; w.surface = L.surfaceAt(px, pz, {}).type; w.contactPoint[0] = px; w.contactPoint[1] = g[i]; w.contactPoint[2] = pz; w.contactNormal[0] = 0; w.contactNormal[1] = 1; w.contactNormal[2] = 0; w.steer = turn; w.spinVel = roll_ / r; if (dt > 0) spin[i] = (spin[i] + w.spinVel * dt) % (Math.PI * 200); w.spin = spin[i];
        w.compression = clamp(rest.c[i] + (Math.tan(roll) * -x + Math.tan(pitch) * z) * 0.85, -0.10, 0.10); w.load = 3600 * (1 + clamp(-side * Math.sign(x) * 0.05 + ahead * (rear ? 0.03 : -0.03), -0.8, 0.8)); w.slideSpeed = Math.hypot(lat, rear ? roll_ - forward : 0) * (rear || Math.abs(lat) > 1.5 ? 1 : 0.2); w.slipLat = lat / Math.max(3, v); w.slipLong = rear ? extra / Math.max(5, v) : 0; w.slipping = clamp(w.slideSpeed / 5); });
      const om = Math.abs(st.wheels[2].spinVel); for (;;) { const rpm = om * GEAR[gear] * FINAL * 9.549; if (rpm > 8300 && gear < 7) gear++; else if (rpm < 4600 && gear > 1) gear--; else { st.rpm = clamp(rpm, 1100, 8500); break; } } st.gear = gear; last = p; return st;
    };
  };
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const r3 = v => Math.round(v * 1000) / 1000;
  function note(dt) { return { dt: r3(dt * 1000) / 1000, x: r3(st.pos[0]), y: r3(st.pos[1]), z: r3(st.pos[2]), h: r3(heading()), v: r3(st.speed), rpm: Math.round(st.rpm), thr: r3(st.throttle ?? 0), gear: st.gear, boost: r3(g.nitro.state.power), hit: r3(st.impact || 0), kind: st.impactKind || '', air: !!st.airborne, slip: r3(st.driftAngle || 0), cam: [r3(cam.position.x), r3(cam.position.y), r3(cam.position.z)], w: st.wheels.map(w => [w.slipping ? 1 : 0, r3(w.slideSpeed || 0), w.surface, Math.round(w.load || 0), w.contact ? 1 : 0]) }; }
})();
