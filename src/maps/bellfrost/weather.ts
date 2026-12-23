import * as THREE from 'three';
import { U } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';
import { heightAt, rng } from '../../world/layout';
import { CABIN } from './plan';

const quads = (n: number, seed: number) => {
  const r = rng(seed), g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1);
  g.index = pl.index; g.setAttribute('position', pl.getAttribute('position')); g.setAttribute('uv', pl.getAttribute('uv'));
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, () => r())), 4));
  g.instanceCount = n;
  return g;
};
const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };

/** Light snowfall around the hero, powder skating along the ground, and smoke from the cabin. */
export function buildWeather(pipe: Pipeline): THREE.Object3D[] {
  const hero = { uHero: U.uHero, uWind: U.uWind, uAirlit: U.uAirlit };
  const flakes = mesh(quads(620, 5), additive(pipe, /* glsl */ `attribute vec4 aR; varying vec2 vUv; varying float vA; uniform float uTime; uniform vec3 uHero; uniform vec2 uWind;
    void main(){ vUv=uv; vec3 B=vec3(40.,13.,32.); float t=uTime;
      vec3 p=aR.xyz*B+vec3(t*(1.1+aR.w*0.8),-t*(0.85+aR.w*0.7),t*(0.25+0.3*aR.x))+vec3(1.0,-0.12,0.2)*uWind.y*(1.0+aR.w); p.x+=sin(t*0.9+aR.w*40.)*0.45; p.z+=cos(t*0.7+aR.y*40.)*0.35;
      vec3 o=vec3(uHero.x,-1.,uHero.z)-B*vec3(.5,0.,.5); p=mod(p-o,B)+o;
      vA=smoothstep(0.,1.5,p.y+1.)*(0.35+0.65*aR.z); vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*(0.045+0.075*aR.w*aR.w); gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying float vA; uniform vec3 uAirlit; void main(){ float r=length(vUv-0.5)*2.; gl_FragColor=vec4(vec3(0.62,0.72,0.95)*uAirlit*vA*smoothstep(1.,.25,r)*0.75*softDepth(0.15),1.0); }`, hero));

  const powder = mesh(new THREE.PlaneGeometry(46, 36).rotateX(-Math.PI / 2), additive(pipe, /* glsl */ `varying vec3 vP; uniform vec3 uHero;
    void main(){ vP=position+vec3(uHero.x,0.42,uHero.z); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  /* glsl */ `varying vec3 vP; uniform vec3 uHero, uAirlit; uniform vec2 uWind; void main(){
      vec2 p=vP.xz; p.y+=sin(p.x*0.25)*0.8; float t=uTime+uWind.y*0.35;
      float gust=smoothstep(0.42-0.25*uWind.x,0.75-0.2*uWind.x,texture2D(uNoise,p*0.012-vec2(t*0.020,t*0.004)).r);
      float thread=texture2D(uNoise,vec2(p.x*0.035-t*0.13,p.y*0.33)).g, thread2=texture2D(uNoise,vec2(p.x*0.06-t*0.19,p.y*0.62+0.4)).r;
      float a=smoothstep(0.52,0.95,thread*0.6+thread2*0.5)*gust*smoothstep(18.,9.,length(vP.xz-uHero.xz));
      gl_FragColor=vec4(vec3(0.50,0.58,0.78)*uAirlit*a*(0.36+0.75*uWind.x)*softDepth(0.7),1.0); }`, hero));

  const smoke = mesh(quads(16, 9), additive(pipe, /* glsl */ `attribute vec4 aR; varying vec2 vUv; varying float vA; varying float vN; uniform float uTime;
    void main(){ vUv=uv; vN=aR.w; float t=fract(aR.x+uTime*0.045); vA=smoothstep(0.,.12,t)*(1.-t)*(1.-t);
      vec3 p=(modelMatrix*vec4(t*t*3.4+sin(uTime*0.3+t*5.)*0.2*t, t*5.2, t*1.1, 1.)).xyz; vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*(0.6+t*2.9); gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying float vA; varying float vN; uniform vec3 uAirlit; void main(){ float r=length(vUv-0.5)*2.; float n=texture2D(uNoise,vUv*0.22+vN+uTime*0.01).r;
      gl_FragColor=vec4(vec3(0.44,0.40,0.46)*uAirlit*vA*smoothstep(1.,.1,r)*smoothstep(0.25,0.8,n)*0.9*softDepth(0.6),1.0); }`, { uAirlit: U.uAirlit }));
  const c = Math.cos(CABIN.ry), s = Math.sin(CABIN.ry), x = 1.7, z = -0.9;
  smoke.position.set(CABIN.x + x * c + z * s, heightAt(CABIN.x, CABIN.z) + 6.2, CABIN.z - x * s + z * c);
  return [flakes, powder, smoke];
}
