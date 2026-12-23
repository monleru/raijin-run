// Bolt-on parts that tell the cars apart: a big wing for one, rally gear for the other. Heights are measured on the body, so the parts sit on it.
import * as THREE from 'three';
import { buildWheel } from './fittings/wheel.js';
import { CAR } from './spec.js';

const part = (name, material, geometry) => ({ name, material, geometry });
const box = (w, h, d, x, y, z, tilt = 0) => new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z);
/** A rod between two points. */
function rod(a, b, r, n = 14) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p);
  return new THREE.CylinderGeometry(r, r, d.length(), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(...p.add(q).multiplyScalar(0.5).toArray());
}
/** Highest point of the body around x, z. */
function topOf(body) {
  const skins = body.filter(p => p.material === 'paint' || p.material === 'carbon').map(p => p.geometry.attributes.position);
  return (x, z, r = 0.07) => { let y = 0; for (const a of skins) for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - x) < r && Math.abs(a.getZ(i) - z) < r) y = Math.max(y, a.getY(i)); return y; };
}

// Section of the wing in z (forward) and y, from the nose round the top to the tail and back below.
const FOIL = [[0.17, 0], [0.155, 0.018], [0.10, 0.030], [0.02, 0.034], [-0.07, 0.031], [-0.17, 0.040], [-0.17, 0.034], [-0.07, 0.010], [0.02, -0.004], [0.10, -0.012], [0.155, -0.010]];
function foil(width, scale, x, y, z, tilt) {
  const s = new THREE.Shape(FOIL.map(([a, b]) => new THREE.Vector2(a * scale, b * scale)));
  return new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -width / 2).rotateY(-Math.PI / 2).rotateX(tilt).translate(x, y, z);
}
function wing(body) {
  const top = topOf(body), z = -2.08, y = 1.17, half = 0.86, out = [];
  out.push(part('wing', 'carbon', foil(half * 2, 1.15, 0, y, z, 0.12)), part('wing flap', 'paint', foil(half * 2, 0.5, 0, y + 0.085, z - 0.20, 0.42)));
  for (const s of [1, -1]) {
    const plate = new THREE.Shape([[0.23, -0.02], [0.20, 0.05], [-0.20, 0.13], [-0.33, 0.13], [-0.33, -0.02], [-0.10, -0.07], [0.17, -0.06]].map(p => new THREE.Vector2(...p)));
    out.push(part('wing end', 'paint', new THREE.ExtrudeGeometry(plate, { depth: 0.014, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(s * half + 0.007, y, z)));
    const x = s * 0.46, foot = top(x, z + 0.10) - 0.02, neck = new THREE.Shape([[0.20, foot - y], [0.02, foot - y], [-0.10, -0.01], [0.04, -0.005]].map(p => new THREE.Vector2(...p)));
    out.push(part('wing neck', 'blackPlastic', new THREE.ExtrudeGeometry(neck, { depth: 0.022, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + 0.011, y, z)));
    out.push(part('canard', 'carbon', box(0.17, 0.010, 0.24, 0, 0, 0, -0.24).rotateY(s * 0.28).translate(s * 0.86, 0.36, 1.98)));
  }
  return out;
}

function rally(body) {
  const top = topOf(body), out = [], z = 2.02, R = 0.105;
  // four round lamps on a bar across the nose
  const deck = Math.max(...[-0.45, -0.15, 0.15, 0.45].map(x => top(x, z))), y = deck + R + 0.012;
  out.push(part('lamp bar', 'steel', rod([-0.62, y - 0.075, z - 0.07], [0.62, y - 0.075, z - 0.07], 0.014)));
  for (const s of [1, -1]) out.push(part('lamp leg', 'steel', rod([s * 0.60, y - 0.075, z - 0.07], [s * 0.60, top(s * 0.60, z - 0.1) - 0.02, z - 0.10], 0.012)));
  for (const x of [-0.45, -0.15, 0.15, 0.45]) {
    const turn = g => g.rotateX(Math.PI / 2).translate(x, y, z);
    out.push(part('lamp can', 'blackPlastic', turn(new THREE.CylinderGeometry(R, R * 0.62, 0.11, 32))), part('lamp ring', 'chrome', new THREE.TorusGeometry(R, 0.009, 10, 40).translate(x, y, z + 0.056)));
    out.push(part('lamp glass', 'lens', new THREE.SphereGeometry(R * 1.55, 28, 10, 0, Math.PI * 2, 0, 0.68).rotateX(Math.PI / 2).translate(x, y, z + 0.056 - R * 1.55 * Math.cos(0.68))));
    out.push(part('lamp light', 'lightWhite', new THREE.CircleGeometry(R * 0.55, 28).translate(x, y, z + 0.0575)));
  }
  // mud flaps
  for (const s of [1, -1]) for (const [zz, w] of [[CAR.zFront - 0.44, 0.27], [CAR.zRear - 0.46, 0.32]]) out.push(part('mud flap', 'paint', box(w, 0.27, 0.012, s * (0.83 + (zz < 0 ? 0 : 0.01)), 0.215, zz, 0.10)));
  // spare wheel, strapped flat onto the tail
  const w = buildWheel(1, 'front'), zs = -1.80, ys = Math.max(top(0, zs), top(0.2, zs), top(-0.2, zs)) + 0.135;
  for (const p of w.spin) out.push(part('spare', p.material, p.geometry.clone().rotateZ(Math.PI / 2).scale(0.86, 0.86, 0.86).rotateX(-0.06).translate(0, ys, zs)));
  for (const a of [0.6, -0.6]) out.push(part('strap', 'leatherRed', box(0.045, 0.012, 0.70, 0, 0, 0).rotateY(a).rotateX(-0.06).translate(0, ys + 0.125, zs)));
  return out;
}

const KITS = { wing, rally };
export const buildKit = (kind, body) => (KITS[kind] ? KITS[kind](body) : []);
