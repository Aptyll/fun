import type * as THREE from 'three';
import { Color, PlaneGeometry } from 'three';
import type { Pipeline } from '../render/pipeline';
import { copies, roaming, strewn } from '../world/cards';
import { additive, painted } from '../world/fx';
import { heightAt, rng } from '../world/layout';
import type { Home } from './plan';

export interface Dawn { parts: THREE.Object3D[]; set(radius: number, crest: number, sinceDoors: number): void }

const EMBERS = 420, PUFFS = 7, SMOKE = new Color(0.62, 0.52, 0.50);

/** What rises when a village wakes: embers off the ground where the light's edge passes, and smoke from every chimney. Drawn in two calls. */
export function buildDawn(pipe: Pipeline, lamp: THREE.Vector3, homes: Home[], far: number): Dawn {
  const r = rng(77), uRadius = { value: 0 }, uCrest = { value: 0 }, uSince = { value: -1 };
  // each ember has a spot on the ground and lives while the edge is just past it, so it needs no clock of its own
  const embers = roaming(strewn(EMBERS, r), additive(pipe, /* glsl */ `attribute vec4 aR; uniform float uTime, uRadius, uCrest; varying vec2 vQ; varying float vA;
    void main(){ vQ=position.xy*2.0; float d=sqrt(aR.x)*${far.toFixed(1)}*0.75+1.2, a=aR.y*6.2832, k=(uRadius-d)/(5.0+5.0*aR.z);
      vA=smoothstep(0.0,0.12,k)*smoothstep(1.0,0.4,k)*uCrest*(0.7+0.3*sin(uTime*(5.0+aR.w*6.0)+aR.x*40.0));
      vec3 p=(modelMatrix*vec4(0.,0.,0.,1.)).xyz+vec3(cos(a)*d+0.35*sin(uTime*0.9+aR.w*20.0), 0.15+k*(1.2+3.0*aR.w), sin(a)*d+0.35*cos(uTime*0.7+aR.z*20.0));
      vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*(vA>0.002?0.09+0.14*aR.w*aR.w:0.0); gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vQ; varying float vA; void main(){ float r=length(vQ); gl_FragColor=vec4(vec3(1.0,0.50,0.13)*(exp(-r*r*9.0)*2.6+pow(max(0.,1.-r),2.0)*0.4)*vA*softDepth(0.08),1.0); }`, { uRadius, uCrest }));
  embers.position.set(lamp.x, heightAt(lamp.x, lamp.z), lamp.z);

  const at: number[] = [], own: number[] = [];
  for (const h of homes) if (h.chimney && !h.waits) for (let i = 0; i < PUFFS; i++) {
    at.push(h.chimney[0], heightAt(h.x, h.z) + h.chimney[1], h.chimney[2], i / PUFFS);
    own.push(r(), Math.hypot(h.x - lamp.x, h.z - lamp.z) * 0.22 + 0.6);
  }
  const parts: THREE.Object3D[] = [embers];
  if (at.length) {
    const smoke = roaming(copies(new PlaneGeometry(1, 1), { aAt: [at, 4], aOwn: [own, 2] }), painted(pipe, /* glsl */ `attribute vec4 aAt; attribute vec2 aOwn; uniform float uTime, uSince; varying vec2 vQ; varying vec3 vK;
      void main(){ vQ=position.xy; float k=fract(aAt.w+uTime*0.085+aOwn.x), young=clamp((uSince-aOwn.y)/9.0,0.0,1.0);
        vec3 p=aAt.xyz+vec3(-1.0,0.0,0.25)*(k*k*2.6)+vec3(0.22*sin(uTime*0.6+aOwn.x*30.0+k*4.0)*k, k*3.4, 0.0);
        vK=vec3(k, aOwn.x*7.0+aAt.w*3.0, smoothstep(0.0,0.10,k)*pow(1.0-k,1.4)*smoothstep(k-0.05,k+0.1,young*1.15)*step(0.001,young));
        vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*(vK.z>0.002?0.55+1.7*k:0.0); gl_Position=projectionMatrix*v; }`,
    /* glsl */ `varying vec2 vQ; varying vec3 vK; uniform vec3 uTone; void main(){ float r=length(vQ)*2.0, n=texture2D(uNoise, vQ*0.32+vec2(vK.y, vK.y*0.7-uTime*0.02)).r;
        float a=smoothstep(1.0,0.15,r+(n-0.5)*0.9)*vK.z*0.42*softDepth(0.4); gl_FragColor=vec4(uTone*mix(1.0,0.72,smoothstep(-0.3,0.4,-vQ.y+vQ.x*0.4))*a, a); }`, { uSince, uTone: { value: SMOKE } }));
    parts.push(smoke);
  }
  return { parts, set(radius, crest, sinceDoors) { uRadius.value = radius; uCrest.value = crest; uSince.value = sinceDoors; embers.visible = crest > 0.01; if (parts[1]) parts[1].visible = sinceDoors > 0; } };
}

