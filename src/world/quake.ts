import type * as THREE from 'three';
import { draft } from '../render/draft';
import { U } from '../render/material';

/** Seconds until the road lies flat again. */
export const LASTS = 16;
let next = 0;

/** A blow that the road feels for `reach` metres: its stones jump, one ring after the other, and come down crooked around a dent. */
export function shakeRoad(time: number, at: THREE.Vector3, reach: number) {
  U.uQuakes.value[next].set(at.x, at.z, reach, time);
  next = (next + 1) % U.uQuakes.value.length;
  draft(time, at, reach * 1.6);
}

export const calmRoad = () => { for (const q of U.uQuakes.value) q.w = -999; };

/** For the vertices of a stone in the road. `aStone` holds the middle of its stone in centimetres and a number of its own; anything else drawn with the same material has none and lies still. */
export const QUAKE = {
  head: /* glsl */ `attribute vec3 aStone; uniform vec4 uQuakes[4];`,
  body: /* glsl */ `if (aStone.z > 0.0) for (int i = 0; i < 4; i++) {
    float since = uTime - uQuakes[i].w; if (since < 0.0 || since > ${LASTS.toFixed(1)}) continue;
    vec2 mid = aStone.xy*0.01, out_ = mid - uQuakes[i].xy; float d = length(out_), R = uQuakes[i].z, own = fract(aStone.z*0.618);
    float hit = 1.0 - smoothstep(0.5*R, 1.5*R, d); if (hit <= 0.0) continue;
    float a = since - d*0.035; if (a < 0.0) continue; // the shock travels
    vec2 way = out_/max(d, 0.05);
    // up and down once, then a small second hop
    float t1 = a/(0.30 + 0.12*own), t2 = (t1 - 1.0)/0.5, hop = max(0.0, t1*(1.0 - t1))*4.0 + (t2 > 0.0 ? max(0.0, t2*(1.0 - t2))*0.8 : 0.0);
    // it stays crooked: dipped towards the dent and a little to one side, and settles at the very end
    float set = smoothstep(0.0, 0.8, t1)*(1.0 - smoothstep(${(LASTS - 3).toFixed(1)}, ${LASTS.toFixed(1)}, since));
    vec2 lean = (way*(0.13 + 0.10*own) + vec2(-way.y, way.x)*(own - 0.5)*0.24)*hit*(set + hop*0.9);
    transformed.y += hit*(hop*(0.15 + 0.25*own) + set*(0.02 + 0.09*own - 0.12*(1.0 - smoothstep(0.0, 0.7*R, d)))) + dot(transformed.xz - mid, lean);
    #ifndef FLAT_SHADED
      vNormal = normalize(vNormal - normalMatrix*vec3(lean.x, 0.0, lean.y));
    #endif
  }`,
};
