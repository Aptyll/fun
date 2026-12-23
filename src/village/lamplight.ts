import * as THREE from 'three';
import { U } from '../render/material';
import { heightAt } from '../world/layout';
import { footOf, type Home, SIGN } from './plan';

const REACH = 34, PER_M = 8, SIZE = REACH * 2 * PER_M; // metres from the lamp, and how finely
const LOW = -4, HIGH = 12; // heights told apart, in world metres. The shader in material.ts reads them back
const TURNS = 1440, OWN = 1.2; // directions looked in, and how far in front of a wall its own eaves no longer shade it
const SOFT = 0.022; // half the angle over which a shadow's edge fades, so it is crisp at the foot and soft far out

/** What the great lamp's light meets on its way out over a village, in one small map: red how much of it reaches the ground, green the light that comes through houses, alpha up to which height it is shaded. */
export interface Lamplight {
  /** Lets light through these homes, and through no others. */
  draw(homes: readonly Home[]): void;
  dispose(): void;
}

/** Looks at the finished scenery once from above, then follows the light outward from the lamp in every direction. No shadow map is drawn in play. */
export function buildLamplight(renderer: THREE.WebGLRenderer, solid: THREE.Object3D, lamp: THREE.Vector3): Lamplight {
  const tops = fromAbove(renderer, solid, lamp), px = new Uint8Array(SIZE * SIZE * 4), steps = REACH * PER_M;
  // the shade behind something grows along a straight line from the flame, so the steepest line so far is all there is to remember
  const shade = new Float32Array(TURNS * steps), late = Math.round(OWN * PER_M), from = Math.round(2.4 * PER_M);
  for (let a = 0; a < TURNS; a++) {
    const c = Math.cos((a / TURNS) * Math.PI * 2), s = Math.sin((a / TURNS) * Math.PI * 2);
    let steepest = -Infinity;
    for (let k = 0; k < steps; k++) {
      const q = k - late;
      if (q >= from) { const top = tops[(steps + Math.floor(s * q)) * SIZE + steps + Math.floor(c * q)]; steepest = Math.max(steepest, (top - lamp.y) / q); }
      shade[a * steps + k] = lamp.y + steepest * k;
    }
  }
  const ground = heightAt(lamp.x, lamp.z);
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const x = i + 0.5 - steps, z = j + 0.5 - steps, k = Math.min(steps - 1, Math.round(Math.hypot(x, z))), turn = Math.atan2(z, x), o = (j * SIZE + i) * 4;
    let free = 0, high = LOW;
    for (let n = -5; n <= 5; n++) {
      const a = ((Math.round(((turn + (n / 5) * SOFT) / (Math.PI * 2)) * TURNS) % TURNS) + TURNS) % TURNS, h = shade[a * steps + k];
      free += THREE.MathUtils.smoothstep(ground + 0.9 - h, 0, 0.6) / 11;
      high = Math.max(high, h);
    }
    px[o] = free * 255;
    px[o + 3] = THREE.MathUtils.clamp((high - LOW) / (HIGH - LOW), 0, 1) * 255;
  }
  const map = new THREE.DataTexture(px, SIZE, SIZE, THREE.RGBAFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  U.uLampMap.value = map;
  U.uLampRect.value.set(lamp.x - REACH, lamp.z - REACH, 1 / (REACH * 2), ground);
  return {
    draw(homes) {
      const drawn = ways(homes, lamp);
      for (let i = 0; i < SIZE * SIZE; i++) px[i * 4 + 1] = drawn[i * 4];
      map.needsUpdate = true;
    },
    dispose() { map.dispose(); U.uLampMap.value = null; },
  };
}

/** The light that comes out behind each house on its way to the sign, and the pool in which the sign stands. */
function ways(homes: readonly Home[], lamp: THREE.Vector3): Uint8ClampedArray {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { willReadFrequently: true })!;
  canvas.width = canvas.height = SIZE;
  g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE);
  g.setTransform(PER_M, 0, 0, PER_M, (REACH - lamp.x) * PER_M, (REACH - lamp.z) * PER_M);
  g.globalCompositeOperation = 'lighter';
  for (const h of homes) {
    if (!h.mark) continue;
    const { x, z } = h, size = h.mark.size ?? SIGN, [mx, mz] = footOf(h, lamp), d = Math.hypot(mx - x, mz - z) || 1, ux = (mx - x) / d, uz = (mz - z) / d, wide = size * 0.4;
    const way = g.createLinearGradient(x, z, mx, mz);
    way.addColorStop(0, 'rgba(255,255,255,.7)'); way.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = way;
    g.beginPath(); g.moveTo(x - uz * 0.6, z + ux * 0.6); g.lineTo(x + uz * 0.6, z - ux * 0.6); g.lineTo(mx + uz * wide, mz - ux * wide); g.lineTo(mx - uz * wide, mz + ux * wide); g.fill();
    const pool = g.createRadialGradient(mx, mz, 0, mx, mz, size * 0.75);
    pool.addColorStop(0, 'rgba(255,255,255,.75)'); pool.addColorStop(0.4, 'rgba(255,255,255,.3)'); pool.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = pool; g.fillRect(mx - size, mz - size, size * 2, size * 2);
  }
  return g.getImageData(0, 0, SIZE, SIZE).data;
}

/** The height of whatever is highest at each spot around the lamp. Leaves are left out: light finds its way through a crown. */
function fromAbove(renderer: THREE.WebGLRenderer, solid: THREE.Object3D, lamp: THREE.Vector3): Float32Array {
  const scene = new THREE.Scene(), hidden: THREE.Object3D[] = [], bytes = new Uint8Array(SIZE * SIZE * 4), out = new Float32Array(SIZE * SIZE);
  const camera = new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 120), target = new THREE.WebGLRenderTarget(SIZE, SIZE);
  camera.position.set(lamp.x, 60, lamp.z); camera.up.set(0, 0, -1); camera.lookAt(lamp.x, 0, lamp.z);
  scene.background = new THREE.Color(0, 0, 0);
  scene.overrideMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying float vH; void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix*p;\n#endif\np = modelMatrix*p; vH = p.y; gl_Position = projectionMatrix*viewMatrix*p; }',
    fragmentShader: 'varying float vH; void main(){ float h = clamp((vH + 16.0)/48.0, 0.0, 1.0)*255.0; gl_FragColor = vec4(floor(h)/255.0, fract(h), 0.0, 1.0); }',
  });
  solid.traverse((o) => {
    if (o instanceof THREE.Mesh && o.visible && (!o.castShadow && !o.receiveShadow || [o.material].flat().some((m: THREE.Material) => m.transparent || m.customProgramCacheKey().includes('"wind"')))) { o.visible = false; hidden.push(o); }
  });
  const parent = solid.parent, before = renderer.getRenderTarget(), shadows = renderer.shadowMap.enabled;
  scene.add(solid);
  renderer.shadowMap.enabled = false;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, bytes);
  renderer.setRenderTarget(before);
  renderer.shadowMap.enabled = shadows;
  if (parent) parent.add(solid); else scene.remove(solid);
  for (const o of hidden) o.visible = true;
  // the picture comes back bottom row first, which is south
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) { const o = ((SIZE - 1 - j) * SIZE + i) * 4; out[j * SIZE + i] = ((bytes[o] + bytes[o + 1] / 255) / 255) * 48 - 16; }
  target.dispose(); scene.overrideMaterial.dispose();
  return out;
}
