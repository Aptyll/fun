import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';
import type { Enemy } from './enemy';

// The light a Lampwright keeps its companions in. It protects and never hurts, so it is pale and soft, unlike the hot pink
// of a warning: a pool on the ground shows how far it reaches, and a thread runs from the lantern to everyone it covers.
// The thread is brightest at the lantern, the thing to put out first, and stays quieter than the pale line around the hero.

const LIGHTS = 6, THREADS = 24;

export interface Shine {
  /** Where the light comes from, and the ground below it. */
  readonly from: THREE.Vector3; ground: number;
  radius: number;
  /** 0 is out. It protects from one half upwards. */
  power: number;
  /** Takes it out of the world. */
  out(): void;
}

const POOL = /* glsl */ `attribute vec4 aFrom, aTo; varying vec3 vView, vWorld; flat varying vec4 vA; flat varying float vP;
void main(){
  vA = vec4(aFrom.x, aTo.x, aFrom.z, aTo.y); vP = aFrom.w;
  vec4 w = vec4(vA.xyz + position*2.0*vec3(aTo.y + 0.2, 1.4, aTo.y + 0.2), 1.0), v = viewMatrix*w;
  vWorld = w.xyz - cameraPosition; vView = v.xyz; gl_Position = projectionMatrix*v;
}`;
// the same trick as the warnings: a box whose pixels look up the ground behind them
const POOL_LIGHT = /* glsl */ `varying vec3 vView, vWorld; flat varying vec4 vA; flat varying float vP;
void main(){
  float n = uNF.x, f = uNF.y, z = n*f/(f - texture2D(tDepth, gl_FragCoord.xy/uRes).r*(f-n));
  vec3 p = cameraPosition + vWorld*(z/-vView.z) - vA.xyz;
  float r = length(p.xz), R = vA.w*smoothstep(0.0, 0.9, vP), low = smoothstep(-1.3,-0.9,p.y)*smoothstep(1.0,0.4,p.y), a = atan(p.x, p.z);
  float rays = 0.5 + 0.5*sin(a*9.0 + uTime*0.35), g = texture2D(uNoise, p.xz*0.12 + uTime*0.02).r;
  float in_ = smoothstep(0.0, 0.25, R - r), dash = smoothstep(0.35, 0.5, abs(fract(a*24.0/6.28318 + uTime*0.12) - 0.5)*2.0), edge = in_*smoothstep(0.30, 0.10, R - r)*dash;
  float body = in_*(0.03 + 0.07*rays*g + 0.15*smoothstep(R*0.6, R, r));
  gl_FragColor = vec4((vec3(1.0,0.62,0.80)*body + vec3(1.0,0.84,0.92)*edge*0.65)*low*vP, (body*0.5 + edge*0.3)*low*vP);
}`;
const THREAD = /* glsl */ `attribute vec4 aFrom, aTo; varying vec2 vQ; varying float vP, vL;
vec3 at(float k){ vec3 p = mix(aFrom.xyz, aTo.xyz, k); p.y += k*(1.0-k)*1.1; return p; }
void main(){
  float k = position.y + 0.5; vec3 a = (viewMatrix*vec4(at(k),1.0)).xyz, d = (viewMatrix*vec4(at(k+0.02),1.0)).xyz - a;
  vL = distance(aFrom.xyz, aTo.xyz); vP = aFrom.w; vQ = vec2(position.x*2.0, k);
  gl_Position = projectionMatrix*vec4(a + normalize(cross(d, a))*position.x*0.34, 1.0);
}`;
const THREAD_LIGHT = /* glsl */ `varying vec2 vQ; varying float vP, vL;
void main(){
  float x = vQ.x*vQ.x, bead = smoothstep(0.72, 1.0, sin((vQ.y*vL*0.8 - uTime*1.3)*6.28318)*0.5 + 0.5), near = mix(1.0, 0.45, smoothstep(0.0, 0.7, vQ.y));
  vec3 c = vec3(0.52,0.36,0.62)*(exp(-x*9.0)*0.30 + exp(-x*50.0)*0.95)*near + vec3(1.0,0.72,0.86)*exp(-x*24.0)*bead*1.15;
  gl_FragColor = vec4(c*vP*smoothstep(0.0,0.06,vQ.y)*smoothstep(1.0,0.9,vQ.y), 1.0);
}`;

export class Shelter {
  private live: Shine[] = [];
  private pools; private threads;
  private meshes: THREE.Mesh[];

  constructor(pipe: Pipeline, glow: THREE.Object3D) {
    this.pools = rows(new THREE.BoxGeometry(1, 1, 1), LIGHTS); this.threads = rows(new THREE.PlaneGeometry(1, 1, 1, 14), THREADS);
    const ground = additive(pipe, POOL, POOL_LIGHT);
    ground.side = THREE.BackSide;
    ground.blendDst = THREE.OneMinusSrcAlphaFactor; // so it also shows on bright stone
    this.meshes = [new THREE.Mesh(this.pools.geo, ground), new THREE.Mesh(this.threads.geo, additive(pipe, THREAD, THREAD_LIGHT))];
    this.meshes[0].renderOrder = -4; this.meshes[1].renderOrder = 4; // the pool lies under every warning
    for (const m of this.meshes) { m.frustumCulled = false; m.visible = false; glow.add(m); }
  }

  /** A new light, out until its `power` is raised. */
  light(radius: number): Shine {
    const s: Shine = { from: new THREE.Vector3(), ground: 0, radius, power: 0, out: () => { this.live = this.live.filter((o) => o !== s); } };
    this.live.push(s);
    return s;
  }

  /** Decides who is covered, and draws it. */
  update(dt: number, crowd: readonly Enemy[]) {
    const lit = this.live.filter((s) => s.power > 0.01).slice(0, LIGHTS), { pools, threads } = this;
    lit.forEach((s, i) => { pools.from.setXYZW(i, s.from.x, s.from.y, s.from.z, s.power); pools.to.setXYZW(i, s.ground, s.radius, 0, 0); });
    let n = 0;
    for (const e of crowd) {
      const by = e.keepsLight || !e.hunting ? undefined : lit.find((s) => s.power >= 0.5 && Math.hypot(e.pos.x - s.from.x, e.pos.z - s.from.z) < s.radius);
      e.sheltered = THREE.MathUtils.clamp(e.sheltered + (by ? dt : -dt) * 5, 0, 1);
      if (!by || n === THREADS) continue;
      threads.from.setXYZW(n, by.from.x, by.from.y, by.from.z, e.sheltered * by.power);
      threads.to.setXYZW(n++, e.pos.x, e.pos.y + e.height * 0.62, e.pos.z, 0);
    }
    for (const [m, r, count] of [[this.meshes[0], pools, lit.length], [this.meshes[1], threads, n]] as const) {
      r.geo.instanceCount = count; m.visible = count > 0;
      r.from.needsUpdate = r.to.needsUpdate = count > 0;
    }
  }
}

function rows(shape: THREE.BufferGeometry, n: number) {
  const geo = new THREE.InstancedBufferGeometry(), row = () => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute, from = row(), to = row();
  geo.index = shape.index;
  geo.setAttribute('position', shape.getAttribute('position')); geo.setAttribute('aFrom', from); geo.setAttribute('aTo', to);
  return { geo, from, to };
}
