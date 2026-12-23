// Puts the name of car body "a" (NAME in design/trim.js) into the finished body.bin, everything else stays as it was baked: node tools/letters-car-a.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './server.mjs';
import { script } from '../src/assets/car/a/design/trim.js';
const file = path.join(ROOT, 'src/assets/car/a/body.bin'), bin = fs.readFileSync(file), len = bin.readUInt32LE(0), head = JSON.parse(bin.subarray(4, 4 + len).toString()), data = bin.subarray(4 + len), m = script().emblem;
const n = m.pos.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; m.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
const P = Uint16Array.from({ length: n * 3 }, (_, i) => Math.round((m.pos[i] - lo[i % 3]) / Math.max(hi[i % 3] - lo[i % 3], 1e-9) * 65535)), N = new Int16Array(n * 2), I = Uint16Array.from(m.idx);
for (let i = 0; i < n; i++) { let [x, y, z] = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]]; const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; z /= s; N[i * 2] = Math.round((z >= 0 ? x : (1 - Math.abs(y)) * (x >= 0 ? 1 : -1)) * 32767); N[i * 2 + 1] = Math.round((z >= 0 ? y : (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)) * 32767); }
const at = head.findIndex(h => h.name === 'script.emblem'), old = head[at], chunks = []; let size = 0; // the old lettering is dropped, all other pieces are copied one by one
const put = b => { const pad = (4 - b.length % 4) % 4, o = size; chunks.push(b, Buffer.alloc(pad)); size += b.length + pad; return o; }, raw = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const out = head.map((h, i) => i === at ? { ...old, n, t: I.length, lo: lo.map(v => +v.toFixed(6)), hi: hi.map(v => +v.toFixed(6)), p: put(raw(P)), o: put(raw(N)), i: put(raw(I)), wide: false } : { ...h, p: put(data.subarray(h.p, h.p + h.n * 6)), o: put(data.subarray(h.o, h.o + h.n * 4)), i: put(data.subarray(h.i, h.i + h.t * (h.wide ? 4 : 2))) });
let json = JSON.stringify(out); while (Buffer.byteLength(json) % 4) json += ' '; const l = Buffer.alloc(4); l.writeUInt32LE(Buffer.byteLength(json)); fs.writeFileSync(file, Buffer.concat([l, Buffer.from(json), ...chunks]));
console.log(`body.bin ${(fs.statSync(file).size / 1e6).toFixed(2)} MB, lettering ${old.n} -> ${n} points`);
