import type * as THREE from 'three';
import type { Pipeline } from '../../render/pipeline';
import { CardBatch } from '../../world/cards';
import { additive } from '../../world/fx';

// Everything of the caravan that shines: halos in the air, light on the road below, and the circle to stand in while its lamps are out.
// It is all one draw call and no real light, so it costs a weak graphics card next to nothing.

const enum Shine { Halo, Pool, Circle }
const MOST = 64;

export class CaravanLights extends CardBatch {
  constructor(pipe: Pipeline) { super(MOST, additive(pipe, VERT, FRAG)); }

  /** Around a flame. */
  halo(at: THREE.Vector3, size: number, strength: number, seed: number) { if (strength > 0.01) this.row(Shine.Halo, at, size, 0, 0, 0, strength, 0, seed, 0); }
  /** What it throws on the ground. */
  pool(at: THREE.Vector3, size: number, strength: number, seed: number) { if (strength > 0.01) this.row(Shine.Pool, at, size, 0, 0, 0, strength, 0, seed, 0); }
  /** Stand in here. `part`: 0 to 1 as the lamps catch again. */
  circle(at: THREE.Vector3, size: number, strength: number, part: number) { if (strength > 0.01) this.row(Shine.Circle, at, size, 0, 0, 0, strength, part, 0, 0); }
}

const VERT = /* glsl */ `
attribute vec4 aAt, aTo, aK; varying vec2 vQ; varying vec4 vK; flat varying int vKind; varying vec3 vW;
void main(){
  vKind = int(aTo.w+0.5); vK = aK; vQ = position.xy*2.0; vec4 v; vW = aAt.xyz;
  if (vKind == ${Shine.Halo}) { v = viewMatrix*vec4(vW,1.0); v.xyz += normalize(-v.xyz)*0.45; v.xy += vQ*aAt.w; }
  else { vW += vec3(vQ.x,0.0,-vQ.y)*aAt.w; v = viewMatrix*vec4(vW,1.0); }
  gl_Position = projectionMatrix*v;
}`;

const FRAG = /* glsl */ `
varying vec2 vQ; varying vec4 vK; flat varying int vKind; varying vec3 vW;
void main(){
  float r = length(vQ), f = 0.93+0.07*sin(uTime*8.0+vK.z*5.0+sin(uTime*5.3+vK.z)*2.0), a = 0.0; vec3 c = vec3(1.0,0.48,0.15);
  if (r > 1.0) discard;
  if (vKind == ${Shine.Halo}) a = (exp(-r*r*20.0)*0.85+pow(1.0-r,2.6)*0.24)*softDepth(0.35);
  else if (vKind == ${Shine.Pool}) {
    float n = texture2D(uNoise, vW.xz*0.13).r; // light on rough ground is never even
    a = pow(1.0-r*r,2.2)*(0.7+0.6*n)*softDepth(0.10); c = vec3(1.0,0.42,0.12);
  } else {
    float R = vK.y, turn = atan(vQ.x,vQ.y)/6.28318+0.5, d = abs(r-0.955), w = fwidth(r)*1.2;
    float line = smoothstep(0.013+w,0.006,d), beads = smoothstep(0.35,0.5,abs(fract(turn*36.0+uTime*0.10)-0.5)*2.0);
    float full = step(turn,R), glow = exp(-d*26.0)*0.35;
    a = (line*mix(0.55*beads,1.6,full)+glow*mix(0.5,1.5,full)+smoothstep(0.96,0.0,r)*0.05*(1.0+2.0*R))*softDepth(0.10); f = 1.0; c = mix(vec3(1.0,0.62,0.28),vec3(1.0,0.56,0.18),full);
  }
  gl_FragColor = vec4(c*a*f*vK.x,1.0);
}`;
