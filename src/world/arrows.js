// Arrows of light on the lane that show the way. They stand still on the ground, a wave of light runs through them in the driving direction.
// Colour: warm white = keep going, amber to red = too fast for what comes next, blue = room for nitro.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { airMesh, v } from './fx/common.js';

const MAX = 16, SPACING = 9, FIRST = 8, LAST = 88, OPEN = 31, UP = 0.11; // m, OPEN = m/s from which a stretch counts as open

const VERTEX = /* glsl */`
in vec3 position; in vec4 aPos, aLook; // x y z yaw | slope along, slope to the left, heat -1..1, visibility
void main(){
  float s=sin(aPos.w), c=cos(aPos.w); vec2 p=position.xy*vec2(1.36,3.0); // x to the left, y forward
  vec3 wp=aPos.xyz+vec3(c*p.x+s*p.y,p.x*aLook.y+p.y*aLook.x,-s*p.x+c*p.y); vP=position.xy*vec2(1.12,1.); vHeat=aLook.z; vShow=aLook.w;
  vMist=mistTo(aPos.xyz,airAt(aPos.xyz)); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const FRAGMENT = /* glsl */`
void main(){
  if(vShow<=.003) discard; float y=vP.y*1.0+abs(vP.x)*.72-.34, w=max(fwidth(y),.004), side=smoothstep(.98,.90,abs(vP.x));
  float core=smoothstep(.17+w,.17-w,abs(y))*side, halo=exp(-sq(max(abs(y)-.13,0.)/.20))*smoothstep(1.12,.55,abs(vP.x))*.22;
  float free=sceneMetres(ivec2(scenePixel()))-metres(gl_FragCoord.z)*.985+.16; float a=(core+halo*(1.-core))*vShow*smoothstep(0.,.14,free); if(a<.003) discard;
  vec3 col=vHeat<0.?mix(vec3(1.,.94,.80),vec3(.10,.50,1.),-vHeat):vHeat<.5?mix(vec3(1.,.94,.80),vec3(1.,.42,.04),vHeat*2.):mix(vec3(1.,.42,.04),vec3(1.,.055,.02),vHeat*2.-1.);
  o=throughMist(vec4(col*a*uGain,a*.55));
}`;

export function createArrows(late, layout) {
  const place = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); place.setUsage(THREE.DynamicDrawUsage); look.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.InstancedBufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.setAttribute('aPos', place); geometry.setAttribute('aLook', look); geometry.instanceCount = 0;
  const gain = v(1), mesh = airMesh(late, geometry, { name: 'fx:arrows', order: -1, vertex: VERTEX, fragment: FRAGMENT, varyings: 'vec2 vP\nflat float vHeat\nflat float vShow', uniformsGLSL: 'uniform float uGain;', uniforms: { uGain: gain } });
  mesh.visible = false; let shown = 0; const heat = new Map();
  return {
    mesh,
    /** guide: see game/guide.js. on = false fades out. */
    update(dt, time, guide, speed, on) {
      shown += ((on && guide.path ? 1 : 0) - shown) * (1 - Math.exp(-6 * dt)); mesh.visible = shown > 0.01 && !!guide.path; if (!mesh.visible) { heat.clear(); return; }
      const p = guide.path, step = p.step, every = Math.max(1, Math.round(SPACING / step)), from = Math.ceil((guide.index + FIRST / step) / every), to = Math.floor((guide.index + LAST / step) / every); let n = 0;
      gain.value = 3.6 * Math.sqrt(0.28 * G.uSkySH.value[0].y);
      for (const k of heat.keys()) if (k < from) heat.delete(k);
      for (let k = from; k <= to && n < MAX; k++) {
        let i = k * every; if (p.closed) i %= p.n; else if (i >= p.n - 2) break;
        const j = p.closed ? (i + 2) % p.n : Math.min(p.n - 1, i + 2), x = p.x[i], z = p.z[i], h = Math.atan2(p.x[j] - x, p.z[j] - z), s = Math.sin(h), c = Math.cos(h), e = 0.8, f = 2.2, H = layout.heightAt;
        const front = H(x + s * f, z + c * f), rear = H(x - s * f, z - c * f), left = H(x + c * e, z - s * e), right = H(x - c * e, z + s * e), d = (k * every - guide.index) * step, limit = p.limit[i];
        const over = Math.max(0, Math.min(1, (speed / limit - 0.98) / 0.32)), goal = over > 0 ? over : limit > OPEN && speed < limit - 2 ? -1 : 0, was = heat.get(k) ?? goal, now = was + (goal - was) * (1 - Math.exp(-7 * dt)); heat.set(k, now); // no flicker between colours
        const wave = 0.62 + 0.38 * Math.max(0, Math.sin(k * 1.1 - time * 7)) ** 2, ends = Math.min(1, (d - FIRST + 3) / 6) * Math.min(1, (LAST - d) / 34);
        place.setXYZW(n, x, Math.max(H(x, z), (front + rear) / 2, (left + right) / 2) + UP, z, h); look.setXYZW(n, (front - rear) / (2 * f), (left - right) / (2 * e), now, shown * wave * Math.max(0, ends)); n++;
      }
      geometry.instanceCount = n; place.needsUpdate = look.needsUpdate = true;
    },
  };
}
