// The finished cars. Every body shares the hard points of spec.js, so wheels, cabin and driver from fittings/ fit all of them.
import * as a from './a/build.js';
import * as b from './b/build.js';
import * as c from './c/build.js';
import { buildKit } from './kit.js';
import { buildWheels, buildInterior, buildDriver, buildSteeringWheel } from './fittings/build.js';

const BODIES = { a: () => a.buildCar().parts, b: b.buildBody, c: () => c.buildCar().parts };

/** Bodywork with its bolt-on parts. kind: a, b or c, kit: wing, rally or nothing. */
export function buildSkin(kind = 'b', kit = null) { const body = (BODIES[kind] || BODIES.b)(); return [...body, ...buildKit(kit, body)]; }

/** For the game: groups that move on their own stay separate. */
export function buildCarSet(kind = 'b', kit = null) {
  return { skin: kind + (kit || ''), body: buildSkin(kind, kit), interior: buildInterior(), driver: buildDriver(), steeringWheel: buildSteeringWheel(), wheels: buildWheels() };
}
/** For the viewer: everything in its rest position. */
export function buildCar(kind, kit) {
  const s = buildCarSet(kind, kit), [x, y, z] = s.steeringWheel.pivot;
  const steering = s.steeringWheel.parts.map(p => ({ ...p, geometry: p.geometry.clone().translate(x, y, z) }));
  return { parts: [...s.body, ...s.interior, ...s.driver, ...steering], wheels: s.wheels.map(w => ({ position: w.position, parts: [...w.spin, ...w.fixed] })) };
}
