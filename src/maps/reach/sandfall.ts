import * as THREE from 'three';
import { pebbles } from '../../world/probe';
import { U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import type { Assets } from '../../world/assets';
import { type Pieces } from '../../world/land';
import { heightAt } from '../../world/layout';
import { place } from '../../world/scatter';
import { CRAGS, SPILLS } from './plan';

const HEAD = /* glsl */ `uniform sampler2D tDepth, uNoise; uniform vec2 uRes, uNF; uniform float uTime; uniform vec3 uAirlit;
float viewZ(float d){ return uNF.x*uNF.y/(uNF.y - d*(uNF.y-uNF.x)); }
`;
interface Spill { x: number; y: number; z: number; heading: number; w: number; drop: number; out: number }

/** Finds the front lip of a far crag at `side` metres from its middle, by feeling for its top from the camera's side. */
function lip(A: Assets, i: number, side: number): THREE.Vector3 | null {
  const c = CRAGS[i], m = new THREE.Mesh(A.canyon.geo[c.k], new THREE.MeshBasicMaterial());
  m.applyMatrix4(place(c.x, c.y, c.z, c.ry, c.s ?? 1)); m.updateMatrixWorld();
  const box = new THREE.Box3().setFromObject(m), drop = pebbles(m.geometry, m.matrixWorld);
  for (let z = box.max.z; z > c.z - 2; z -= 0.5) {
    const h = drop(c.x + side, box.max.y + 1, z);
    if (h && h.point.y > box.max.y - 7) return h.point;
  }
  return null;
}

/** Sand running off the rim and the far rocks in thin bright streams that never stop. */
export function* buildSandfalls(A: Assets, pipe: Pipeline): Pieces<THREE.Mesh> {
  const list: Spill[] = SPILLS.rim.map(([x, z, heading, w]) => ({ x, y: heightAt(x, z) - 0.25, z, heading, w: w * 1.5, drop: 34, out: 2.6 }));
  for (const [i, side, w] of SPILLS.crags) { yield; const p = lip(A, i, side); if (p) list.push({ x: p.x, y: p.y + 0.1, z: p.z + 0.2, heading: 0, w: w * 2.2, drop: 44, out: 1.5 }); }
  const pos: number[] = [], q: number[] = [], idx: number[] = [], N = 20;
  list.forEach((f, k) => {
    for (const layer of [0, 1]) {
      const fx = Math.sin(f.heading), fz = Math.cos(f.heading), base = pos.length / 3, w = f.w * (1 - layer * 0.35);
      for (let i = 0; i <= N; i++) {
        const t = i / N, o = -0.5 + Math.min(1, t * 3.2) * f.out * (1 + layer * 0.22), y = f.y - f.drop * Math.max(0, t - 0.07) ** 1.7 / 0.93 ** 1.7, wide = w * (0.75 + 0.7 * t) * 0.5;
        for (const s of [-1, 1]) { pos.push(f.x + fx * o + fz * s * wide, y, f.z + fz * o - fx * s * wide); q.push((s + 1) / 2, f.y - y + o * 0.5, f.w, k * 3.71 + layer * 1.3); }
        if (i < N) { const v = base + i * 2; idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aFall', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(idx);
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise, uAirlit: U.uAirlit },
    vertexShader: 'attribute vec4 aFall; varying vec4 vF; void main(){ vF=aFall; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: HEAD + /* glsl */ `varying vec4 vF;
      void main(){
        float soft=clamp((viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r)-viewZ(gl_FragCoord.z)+0.06)/0.25,0.,1.); if (soft<=0.0) discard;
        float drop=vF.y, x=(vF.x-0.5)*vF.z, along=sqrt(drop+0.3)*1.5+drop*0.10-uTime*0.95;
        float sway=(texture2D(uNoise,vec2(vF.w*0.17,along*0.05)).b-0.5)*0.9*smoothstep(0.0,14.0,drop);
        float a=texture2D(uNoise,vec2((x+sway)*0.33+vF.w,along*0.055)).g, b=texture2D(uNoise,vec2((x+sway*0.5)*0.95+vF.w,along*0.07)).r;
        float strand=smoothstep(0.22,0.84,a*0.62+b*0.42), torn=smoothstep(1.0,20.0,drop);
        float edge=1.0-abs(vF.x*2.0-1.0), al=smoothstep(0.0,0.45+0.35*torn,edge+(a-0.5)*0.9+(b-0.5)*0.5)*mix(0.45+0.5*strand,0.62*strand+0.12,torn);
        al*=soft*smoothstep(34.0,10.0,drop)*smoothstep(-0.1,0.5,drop)*0.92;
        vec3 c=mix(vec3(0.60,0.30,0.17),vec3(1.10,0.64,0.37),strand)*uAirlit;
        gl_FragColor=vec4(c*al,al);
      }`,
  }));
  o.renderOrder = -9;
  o.frustumCulled = false;
  return o;
}
