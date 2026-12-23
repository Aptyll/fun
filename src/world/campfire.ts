import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { painted } from './fx';
import { heightAt } from './layout';

const TONGUES = 12, SPARKS = 9;

export interface CampfireLook { /** Height of the tallest flame in metres. */ tall?: number; /** Metres from the middle to the outermost flame. */ wide?: number; tint?: THREE.Color }

/**
 * A small open fire that keeps burning: painted flames, tall in the middle and low around the rim, with a few sparks over them. One draw call, and no light of its
 * own (`fires` on the map gives that). It belongs in the map's `air`, since it is drawn after the world.
 */
export function campfire(pipe: Pipeline, x: number, z: number, { tall = 1.05, wide = 0.42, tint = new THREE.Color(1.0, 0.25, 0.03) }: CampfireLook = {}): THREE.Mesh {
  const q = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = q.index;
  geo.setAttribute('position', q.getAttribute('position'));
  geo.instanceCount = TONGUES + SPARKS;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, tall, 0), tall * 1.8);
  const fire = new THREE.Mesh(geo, painted(pipe,
    /* glsl */ `uniform vec3 uShape; uniform float uTime; varying vec2 vQ; varying float vS, vK; void main(){
      float i=float(gl_InstanceID); vQ=position.xy+0.5; vS=fract(i*0.618+0.21); vec3 foot; float s; vec2 lean=vec2(0.0);
      if(i<${TONGUES}.0){ // back to front, so that near flames cover far ones
        float d=1.0-2.0*(i+0.5)/${TONGUES}.0, side=(fract(i*0.618)*2.0-1.0)*sqrt(1.0-d*d), r=length(vec2(d,side)); vK=1.0;
        s=uShape.x*(1.08-0.62*r)*(0.86+0.14*sin(uTime*(5.0+vS*4.0)+vS*40.0)); foot=vec3(side*uShape.y,0.0,-d*uShape.y);
        lean=vec2(-side*0.22+0.10*sin(uTime*1.7+vS*6.0),0.0)*vQ.y*vQ.y*s; // the rim is drawn in towards the middle
      } else { float t=fract(uTime*(0.32+0.2*vS)+vS*7.0), a=vS*40.0+t*2.4; vK=-(1.0-t)*smoothstep(0.0,0.12,t); s=0.075*(1.0-0.5*t); foot=vec3(cos(a)*uShape.y*(0.3+0.7*t),uShape.x*(0.45+1.5*t),sin(a)*uShape.y*(0.3+0.7*t)); }
      vec4 v=viewMatrix*modelMatrix*vec4(foot,1.0); v.xy+=vK>0.0?vec2(position.x*0.86,position.y+0.40)*s+lean:position.xy*s; gl_Position=projectionMatrix*v; }`,
    /* glsl */ `varying vec2 vQ; varying float vS, vK; uniform vec3 uTint; void main(){
      if(vK<0.0){ float r=length(vQ-0.5)*2.0; gl_FragColor=vec4(uTint*3.2+vec3(0.5,0.3,0.05),0.2)*pow(max(0.0,1.0-r),1.6)*-vK*softDepth(0.1); return; }
      vec3 d=tongue(uTime*(1.0+0.5*vS)+vS*9.0, vS>0.5?vQ:vec2(1.0-vQ.x,vQ.y));
      float a=smoothstep(0.08,0.34,d.g); gl_FragColor=vec4(burn(d.r+0.06*a,uTint)*(0.75+0.5*d.b),0.85)*a*softDepth(0.10); }`,
    { uShape: { value: new THREE.Vector3(tall, wide, 0) }, uTint: { value: tint } }));
  fire.position.set(x, heightAt(x, z) + 0.12, z);
  fire.renderOrder = 2;
  return fire;
}
