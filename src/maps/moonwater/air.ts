import * as THREE from 'three';
import { U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { rng } from '../../world/layout';
import { additive } from '../../world/fx';
import type { Bloom } from './plan';
import { garden } from './plants';

/** A soft halo round every flower that gives light, breathing slowly. */
export function buildHalos(pipe: Pipeline, more: Bloom[] = []): THREE.Mesh {
  const B = [...garden().blooms, ...more], g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1);
  g.index = pl.index; g.setAttribute('position', pl.getAttribute('position')); g.setAttribute('uv', pl.getAttribute('uv'));
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(B.flatMap((b) => [b.x, b.y, b.z, b.size])), 4));
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(B.flatMap((b) => b.c.toArray())), 3));
  g.instanceCount = B.length;
  const o = new THREE.Mesh(g, additive(pipe, /* glsl */ `attribute vec4 aAt; attribute vec3 aC; varying vec2 vUv; varying vec3 vC; uniform float uTime;
    void main(){ vUv=uv; vC=aC*(0.8+0.2*sin(uTime*1.3+aAt.x*2.0+aAt.z*1.7)); vec4 v=viewMatrix*vec4(aAt.xyz,1.); v.xyz+=normalize(-v.xyz)*0.4; v.xy+=position.xy*aAt.w; gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying vec3 vC; void main(){ float r=length(vUv-0.5)*2.0; gl_FragColor=vec4(vC*(exp(-r*r*14.0)*0.22+pow(max(0.,1.-r),2.2)*0.16)*softDepth(0.4),1.0); }`));
  o.frustumCulled = false;
  return o;
}

/** Fireflies: few, slow, and blinking on their own beat. They gather low over the water round the hero's view. */
export function buildFireflies(pipe: Pipeline): THREE.Mesh {
  const N = 70, r = rng(66), g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1);
  g.index = pl.index; g.setAttribute('position', pl.getAttribute('position')); g.setAttribute('uv', pl.getAttribute('uv'));
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N * 4 }, () => r())), 4));
  g.instanceCount = N;
  const o = new THREE.Mesh(g, additive(pipe, /* glsl */ `attribute vec4 aR; varying vec2 vUv; varying float vA; uniform float uTime; uniform vec3 uHero;
    void main(){ vUv=uv; vec3 B=vec3(36.,2.4,28.); float t=uTime*(0.10+0.10*aR.w);
      vec3 p=aR.xyz*B+vec3(sin(t*3.1+aR.w*40.)*1.6,sin(t*5.0+aR.x*30.)*0.35,cos(t*2.7+aR.y*50.)*1.6);
      vec3 o=vec3(uHero.x,-0.6,uHero.z)-B*vec3(.5,0.,.5); p=mod(p-o,B)+o;
      vA=pow(max(0.,sin(uTime*(0.7+aR.x*0.6)+aR.w*60.)),3.0);
      vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*0.42; gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying float vA; void main(){ float r=length(vUv-0.5)*2.; gl_FragColor=vec4(vec3(0.85,1.0,0.42)*vA*(exp(-r*r*90.)*3.0+exp(-r*r*10.)*0.16)*softDepth(0.2),1.0); }`, { uHero: U.uHero }));
  o.frustumCulled = false;
  return o;
}
