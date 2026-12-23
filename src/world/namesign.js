// The name of the game as a neon sign across Neon Street. The town routes lead below it, on a wet night it stands in the road as well.
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMaterial } from '../core/material.js';
import { wordmark } from '../ui/brand.js';

const WIDTH = 9.4, CLEAR = 4.3, GAP = 0.42, BAR = 12.4; // m: upper line, room for cars and cameras below the sign, between the lines, holders from wall to wall
const FACE = 0, TUBE = 1, STEEL = 4; // part of the sign, the lower line adds 2

const SURFACE = /* glsl */`void surface(inout Surface s){
  int part=int(vUV.x+.5); if(part==${STEEL}){ s.albedo=vec3(.03); s.roughness=.45; s.metallic=.8; return; }
  bool blue=part>1, tube=(part&1)==1; vec3 tint=blue?(tube?vec3(.25,.62,1.):vec3(.10,.42,1.)):(tube?vec3(1.,.30,.16):vec3(1.,.17,.06));
  float power=tube?1.65:.22*mix(.10,1.,smoothstep(.5,.9,vFace)); // the letters shine to the front and the back, the tube around them to all sides
  s.albedo=mix(tint*.45,vec3(.018),uNight); s.roughness=.4; s.emissive=tint*power*mix(.3,1.,uNight);
}`;

/** at: { x, z, heading } the way the sign looks. Returns the mesh and light(night 0..1). */
export function createNameSign(engine, layout, at) {
  const doc = new DOMParser().parseFromString(`<div>${wordmark()}</div>`, 'text/html'), parts = [];
  const add = (geometry, part) => { const g = geometry.index ? geometry.toNonIndexed() : geometry, n = g.attributes.position.count, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) uv[i * 2] = part; g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); parts.push(g); };
  const lines = ['nitromark', 'wordmark'].map((name, i) => { const svg = doc.querySelector('svg.' + name), [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number), width = i ? WIDTH : WIDTH * 0.6; return { svg, width, k: width / w, height: h * width / w, part: i ? 0 : 2 }; });
  let base = CLEAR;
  for (const { svg, width, k, height, part } of lines) {
    const flip = new THREE.Matrix4().makeScale(k, -k, -k), top = base + height; // drawings have y downwards
    for (const path of new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${svg.innerHTML}</svg>`).paths) {
      for (const shape of path.toShapes()) add(new THREE.ExtrudeGeometry(shape, { depth: 9, bevelEnabled: false, curveSegments: 14 }).applyMatrix4(flip).translate(-width / 2, top, 0), part + FACE);
      for (const outline of path.subPaths) { const g = SVGLoader.pointsToStroke(outline.getPoints(16), SVGLoader.getStrokeStyle(5.2, '#fff', 'round', 'round')); if (g) { g.applyMatrix4(flip).translate(-width / 2, top, 0.05); g.computeVertexNormals(); add(g, part + TUBE); } }
    }
    for (const v of [0.22, 0.78]) add(new THREE.BoxGeometry(BAR, 0.07, 0.07).translate(0, base + height * v, -9 * k - 0.06), STEEL);
    base = top + GAP;
  }
  for (const side of [-1, 1]) add(new THREE.BoxGeometry(0.05, GAP + 0.5, 0.05).translate(side * WIDTH * 0.27, lines[0].height + CLEAR + GAP / 2, -0.25), STEEL);
  const uNight = { value: 1 }, set = createMaterial({ name: 'nameSign', side: 'double', attrs: ['uv'], uniforms: { uNight }, uniformsGLSL: 'uniform float uNight;', varyings: 'float vFace;', vertex: 'void vertexObject(inout Vertex v){ vFace=abs(v.nrm.z); }', surface: SURFACE });
  const mesh = engine.add(mergeGeometries(parts), set); mesh.name = 'nameSign'; mesh.position.set(at.x, layout.heightAt(at.x, at.z), at.z); mesh.rotation.y = at.heading; mesh.updateMatrixWorld(true);
  return { mesh, light(night) { uNight.value = night; } };
}
