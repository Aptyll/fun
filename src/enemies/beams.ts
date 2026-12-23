import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';
import { BLOCKERS } from '../world/layout';
import { HOSTILE } from '../world/telegraph';

// Light that stays on and hurts for as long as it touches. The ray hangs in the air; the strip below it burns on the ground,
// because seen from above that is the only honest place to show where it reaches.

const MAX = 8;

export interface Beam {
  readonly from: THREE.Vector3; readonly to: THREE.Vector3;
  /** Width of the strip on the ground, in metres. */ width: number;
  /** 0 is off. */ power: number;
  /** Takes it out of the world. */
  out(): void;
}

/** How far light gets from a point before scenery stops it, up to `max` metres. */
export function lightReach(x: number, z: number, heading: number, max: number) {
  const s = Math.sin(heading), c = Math.cos(heading);
  let reach = max;
  for (const b of BLOCKERS) {
    if (b.r < 0.4) continue; // too thin to hide behind
    const ex = b.x - x, ez = b.z - z, ahead = ex * s + ez * c, side = ex * c - ez * s, half = b.r * b.r - side * side;
    if (half <= 0 || ahead <= 0) continue;
    const at = ahead - Math.sqrt(half);
    if (at > 0.3) reach = Math.min(reach, at + 0.1);
  }
  return reach;
}

const RAY = /* glsl */ `attribute vec4 aFrom, aTo; varying vec2 vQ; varying float vL, vP;
void main(){
  vec3 a = (viewMatrix*vec4(aFrom.xyz,1.0)).xyz, b = (viewMatrix*vec4(aTo.xyz,1.0)).xyz, d = normalize(b-a), side = normalize(cross(d, a));
  vL = distance(a,b); vP = aFrom.w; vQ = vec2(position.x*1.8, (position.y+0.5)*(vL+1.8)-0.9);
  gl_Position = projectionMatrix*vec4(a + d*vQ.y + side*vQ.x, 1.0);
}`;
const RAY_LIGHT = /* glsl */ `uniform vec3 uColor; varying vec2 vQ; varying float vL, vP;
void main(){
  float r = length(vec2(vQ.x, max(max(-vQ.y, vQ.y-vL), 0.0))), n = texture2D(uNoise, vec2(vQ.y*0.10-uTime*1.7, vQ.x*0.3)).r;
  float ends = exp(-pow(min(abs(vQ.y), abs(vQ.y-vL))*2.6, 2.0)), thin = 1.0/(0.35+0.65*vP);
  vec3 c = uColor*(exp(-r*r*16.0*thin)*1.5*(0.7+0.6*n) + exp(-r*r*7.0)*ends*1.2) + vec3(1.0,0.80,0.88)*exp(-r*r*130.0*thin)*3.6;
  gl_FragColor = vec4(c*vP*smoothstep(0.9,0.6,r)*softDepth(0.15), 1.0);
}`;
// the same trick as the warnings: a box whose pixels look up the ground behind them
const STRIP = /* glsl */ `attribute vec4 aFrom, aTo; varying vec3 vView, vWorld; flat varying vec4 vA, vD; flat varying float vL;
void main(){
  vec2 l = aTo.xz-aFrom.xz; vL = max(length(l), 0.01); vec2 d = l/vL; vA = aFrom; vA.y = aTo.y; vD = vec4(d, aTo.w, 0.0);
  vec3 p = position*2.0*vec3(aTo.w+0.4, 1.5, vL*0.5+0.4) + vec3(0.0, 0.0, vL*0.5);
  vec4 w = vec4(vec3(aFrom.x, aTo.y, aFrom.z) + vec3(d.y*p.x + d.x*p.z, p.y, -d.x*p.x + d.y*p.z), 1.0), v = viewMatrix*w;
  vWorld = w.xyz-cameraPosition; vView = v.xyz; gl_Position = projectionMatrix*v;
}`;
const STRIP_LIGHT = /* glsl */ `uniform vec3 uColor; varying vec3 vView, vWorld; flat varying vec4 vA, vD; flat varying float vL;
void main(){
  float n = uNF.x, f = uNF.y, z = n*f/(f - texture2D(tDepth, gl_FragCoord.xy/uRes).r*(f-n));
  vec3 p = cameraPosition + vWorld*(z/-vView.z) - vA.xyz;
  float x = p.x*vD.y - p.z*vD.x, y = p.x*vD.x + p.z*vD.y, low = smoothstep(-1.4,-1.0,p.y)*smoothstep(0.95,0.45,p.y);
  float d = min(vD.z*0.5-abs(x), min(y-0.5, vL-y)), g = texture2D(uNoise, vec2(x*0.5, y*0.18-uTime*0.5)).r;
  float in_ = smoothstep(-0.03,0.05,d), edge = in_*smoothstep(0.14,0.05,d), core = exp(-x*x*22.0)*in_;
  vec3 c = uColor*(in_*(0.55+0.8*g) + edge*1.6 + exp(-max(-d,0.0)*5.0)*(1.0-in_)*0.35) + vec3(1.0,0.72,0.82)*core*0.9;
  float a = (in_*0.45 + edge*0.3)*low*vA.w;
  gl_FragColor = vec4(c*low*vA.w, a);
}`;

export class Beams {
  private live: Beam[] = [];
  private rows: THREE.InstancedBufferAttribute[] = [];
  private geo = new THREE.InstancedBufferGeometry();
  private meshes: THREE.Mesh[];

  constructor(pipe: Pipeline, glow: THREE.Object3D) {
    const uColor = { uColor: { value: HOSTILE } }, box = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1), cube = new THREE.BoxGeometry(1, 1, 1);
    for (const [g, from] of [[this.geo, quad], [box, cube]] as const) { g.index = from.index; g.setAttribute('position', from.getAttribute('position')); }
    for (const name of ['aFrom', 'aTo']) {
      const row = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      this.rows.push(row);
      this.geo.setAttribute(name, row); box.setAttribute(name, row);
    }
    const ground = additive(pipe, STRIP, STRIP_LIGHT, uColor);
    ground.side = THREE.BackSide;
    ground.blendDst = THREE.OneMinusSrcAlphaFactor; // so it also shows on bright stone
    this.meshes = [new THREE.Mesh(this.geo, additive(pipe, RAY, RAY_LIGHT, uColor)), new THREE.Mesh(box, ground)];
    this.meshes[0].renderOrder = 4; this.meshes[1].renderOrder = -2;
    for (const m of this.meshes) { m.frustumCulled = false; m.visible = false; glow.add(m); }
  }

  /** A new beam, dark until its `power` is raised. */
  light(width: number): Beam {
    const b: Beam = { from: new THREE.Vector3(), to: new THREE.Vector3(), width, power: 0, out: () => { this.live = this.live.filter((o) => o !== b); } };
    this.live.push(b);
    return b;
  }

  update() {
    const lit = this.live.filter((b) => b.power > 0.01).slice(0, MAX), [from, to] = this.rows;
    lit.forEach((b, i) => { from.setXYZW(i, b.from.x, b.from.y, b.from.z, b.power); to.setXYZW(i, b.to.x, b.to.y, b.to.z, b.width); });
    from.needsUpdate = to.needsUpdate = lit.length > 0;
    for (const m of this.meshes) { (m.geometry as THREE.InstancedBufferGeometry).instanceCount = lit.length; m.visible = lit.length > 0; }
  }
}
