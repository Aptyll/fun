import * as THREE from 'three';
import { U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';
import { HEARTHS, ROADS } from './plan';

/** Somebody still tends the far road: lanterns along it and lit windows in its towers, warm points that show how deep the drop is. */
export function buildFarLights(pipe: Pipeline): THREE.Mesh {
  const at: number[] = [];
  for (const { a, b, gap } of ROADS) {
    const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 5);
    for (let i = 0; i <= n; i++) {
      const t = i / n, k = i % 2 ? 1 : -1, L = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (gap && t > gap[0] - 0.05 && t < gap[1] + 0.05) continue;
      at.push(a[0] + (b[0] - a[0]) * t - ((b[2] - a[2]) / L) * k, a[1] + (b[1] - a[1]) * t + 0.9, a[2] + (b[2] - a[2]) * t + ((b[0] - a[0]) / L) * k, 0.75);
    }
  }
  for (const h of HEARTHS) at.push(...h);
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('uv', q.getAttribute('uv'));
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  g.instanceCount = at.length / 4;
  const m = new THREE.Mesh(g, additive(pipe, /* glsl */ `attribute vec4 aAt; varying vec2 vUv; varying float vK; uniform float uTime; uniform vec3 uLantern;
    void main(){ vUv=uv; vK=(0.88+0.12*sin(uTime*7.0+aAt.x*3.0))*(0.55+0.25*sqrt(uLantern.r)); vec4 v=viewMatrix*vec4(aAt.xyz,1.); v.xyz+=normalize(-v.xyz)*1.2; v.xy+=position.xy*5.0*aAt.w; gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying float vK; void main(){ float r=length(vUv-0.5)*2.; gl_FragColor=vec4(vec3(1.0,0.47,0.15)*(exp(-r*r*160.)*5.0+exp(-r*r*14.)*0.30+pow(max(0.,1.-r),2.5)*0.10)*vK*softDepth(0.6),1.0); }`, { uLantern: U.uLantern }));
  m.frustumCulled = false;
  return m;
}
