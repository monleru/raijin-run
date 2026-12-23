// The sound of the filmed scenes: the sound program of the game, driven by what the car did in every frame. Slow motion lowers the pitch, a car that passes
// the camera gets its Doppler shift. Writes raw 32 bit stereo, one file per shot and layer.
//   node sound.mjs <folder of the game> <folder with the logs name.json> <cut.json> <out folder>
import fs from 'node:fs'; import path from 'node:path'; const [root, notes, cutFile, out] = process.argv.slice(2).map(p => path.resolve(p));
const { Host } = await import(path.join(root, 'src/audio/dsp/core.js')), { forestImpulse, hallImpulse } = await import(path.join(root, 'src/audio/impulse.js'));
const FS = 48000, FPS = 60, N = 128, PRE = 1.2, POST = 0.5, SPF = FS / FPS, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), cut = JSON.parse(fs.readFileSync(cutFile, 'utf8')); fs.mkdirSync(out, { recursive: true });
const save = (name, chans) => { const n = chans[0].length, d = new Float32Array(n * chans.length); chans.forEach((c, k) => { for (let i = 0; i < n; i++) d[i * chans.length + k] = c[i]; }); fs.writeFileSync(path.join(out, name), Buffer.from(d.buffer)); };
save('forest.f32', forestImpulse(FS)); save('hall.f32', hallImpulse(FS));

const only = process.argv[6]?.split(',');
for (const shot of cut.shots) {
  const file = path.join(notes, shot.log + '.json'); if (!shot.log || !fs.existsSync(file) || (only && !only.includes(shot.id))) continue;
  const all = JSON.parse(fs.readFileSync(file, 'utf8')), log = all.slice(shot.from, shot.from + shot.frames + 40), n = log.length, day = !!shot.day; // some frames more than needed, for the tail
  const state = a => ({ rpm: a.rpm, throttle: a.thr, gear: a.gear, speed: Math.abs(a.v), boost: a.boost, impact: a.hit, impactKind: a.kind || 'solid', airborne: a.air, cameraMode: 'cinematic', forest: day ? 0.8 : 0.3, rain: 0, wind: 0.15, water: 0, waterPan: 0, condition: day ? 'golden' : 'moon', paused: false,
    wheels: a.w.map(([, slide, surface, load, contact]) => ({ slipping: clamp(slide / 5), slideSpeed: slide, surface, load, contact: !!contact })) });
  // game time at the start of every film frame, sound runs in game time and is bent to film time afterwards
  const at = new Float64Array(n + 1); for (let i = 0; i < n; i++) at[i + 1] = at[i] + log[i].dt; const total = PRE + at[n] + POST, blocks = Math.ceil(total * FS / N), quiet = { ...log[0], hit: 0 };
  const line = []; for (let t = 0; t < PRE; t += 1 / 60) line.push([t, quiet]); for (let i = 0; i < n; i++) line.push([PRE + at[i], log[i]]);
  for (const layer of ['engine', 'world']) {
    const host = new Host(FS, layer), ch = Array.from({ length: 6 }, () => new Float32Array(N)), dry = [0, 1, 2, 3].map(() => new Float32Array(blocks * N)); let k = 0;
    for (let b = 0; b < blocks; b++) { while (k < line.length && line[k][0] <= b * N / FS) host.message({ type: 'state', s: state(line[k++][1]) }); if (k >= line.length && b % 6 === 0) host.message({ type: 'state', s: { ...state(line[line.length - 1][1]), impact: 0 } }); host.process(ch, N); for (let c = 0; c < 4; c++) dry[c].set(ch[c], b * N); }
    const len = Math.round((n) * SPF), res = [0, 1, 2, 3].map(() => new Float32Array(len)), dist = log.map(a => Math.hypot(a.x - a.cam[0], a.y + 0.6 - a.cam[1], a.z - a.cam[2]));
    const near = Math.min(...dist.slice(0, shot.frames)), still = Math.max(...dist.slice(0, shot.frames)) - near > 4; // the camera stands still or lets the car go: distance is audible
    for (let i = 0; i < len; i++) {
      const f = i / SPF, a = Math.min(n - 1, Math.floor(f)), q = f - a, d = dist[a] + ((dist[Math.min(n - 1, a + 1)] ?? dist[a]) - dist[a]) * q, rate = log[a].dt * FPS, late = still ? d / 343 * rate : 0, g = still ? 1 / (1 + Math.max(0, d - 4) / 9) : 1; // delay counts in game time
      const x = (PRE + at[a] + (at[a + 1] - at[a]) * q - late) * FS, j = Math.floor(x), r = x - j; for (let c = 0; c < 4; c++) { const s = dry[c]; res[c][i] = ((s[j] || 0) * (1 - r) + (s[j + 1] || 0) * r) * g; }
    }
    save(`${shot.id}-${layer}.f32`, res); const rms = Math.sqrt(res[0].reduce((s, v) => s + v * v, 0) / len); console.log(shot.id.padEnd(10), layer.padEnd(7), (len / FS).toFixed(2) + ' s', 'rms', (20 * Math.log10(rms + 1e-9)).toFixed(1), 'dB', still ? 'passes by' : '');
  }
}
