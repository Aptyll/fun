import * as THREE from 'three';
import type { Combat } from '../game/combat';
import type { Hero } from '../hero/hero';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';
import { HOSTILE } from '../world/telegraph';
import { POWER } from './powers';

// The light around elites: hoops that circle a body, a bubble that swells, and ground that burns. Each is one draw call for everyone.

const HOOPS = 24, BUBBLES = 6, SCORCHES = 96;

export interface Hoop { readonly at: THREE.Vector3; radius: number; /** Slope toward x and z. */ readonly tilt: THREE.Vector2; /** 0 is off. */ power: number; out(): void }
export interface Bubble { readonly at: THREE.Vector3; radius: number; /** 0 is off. */ power: number; out(): void }
interface Scorch { a: THREE.Vector3; b: THREE.Vector3; wide: number; from: number; until: number; damage: number }

const HOOP = /* glsl */ `attribute vec4 aAt, aTint; attribute vec2 aTilt; varying vec2 vQ; varying vec4 vTint; varying float vFar;
void main(){
  vec2 c = position.xz; float r = aAt.w; vQ = vec2(atan(c.y, c.x), position.y*2.0); vTint = aTint;
  vec3 p = aAt.xyz + vec3(c.x*r, dot(c, aTilt)*r + position.y*0.26, c.y*r);
  vec4 v = viewMatrix*vec4(p, 1.0); vFar = r; gl_Position = projectionMatrix*v;
}`;
const HOOP_LIGHT = /* glsl */ `varying vec2 vQ; varying vec4 vTint; varying float vFar;
void main(){
  float n = texture2D(uNoise, vec2(vQ.x*0.32 + uTime*0.55, vQ.y*0.1)).r, run = 0.55 + 0.45*sin(vQ.x*2.0 - uTime*5.0), core = exp(-vQ.y*vQ.y*22.0), halo = exp(-vQ.y*vQ.y*5.0)*smoothstep(1.0, 0.7, abs(vQ.y));
  float k = vTint.a*softDepth(0.12);
  vec3 c = vTint.rgb*(halo*0.75 + core*1.3)*(0.45 + 0.9*n)*(0.55 + 0.75*run) + mix(vTint.rgb, vec3(1.0), 0.75)*core*run*1.1;
  gl_FragColor = vec4(c*k, (halo*0.35 + core*0.35)*k);
}`;
const BUBBLE = /* glsl */ `attribute vec4 aAt, aTint; varying vec3 vN, vV, vP; varying vec4 vTint;
void main(){ vec4 v = viewMatrix*vec4(aAt.xyz + position*aAt.w, 1.0); vN = (viewMatrix*vec4(position, 0.0)).xyz; vV = v.xyz; vP = position; vTint = aTint; gl_Position = projectionMatrix*v; }`;
const BUBBLE_LIGHT = /* glsl */ `varying vec3 vN, vV, vP; varying vec4 vTint;
void main(){
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV))), rim = f*f*f, n = texture2D(uNoise, vP.xz*0.35 + vec2(vP.y*0.3 - uTime*0.12, uTime*0.07)).r;
  float swirl = smoothstep(0.52, 0.70, n), k = vTint.a*softDepth(0.3);
  vec3 c = vTint.rgb*(rim*1.7 + swirl*0.28 + 0.05) + vec3(1.0, 0.86, 0.94)*pow(f, 9.0)*0.9;
  gl_FragColor = vec4(c*k, (rim*0.4 + swirl*0.08)*k);
}`;
// a box over the burning strip whose pixels look up the ground behind them, as the warnings do
const SCORCH = /* glsl */ `attribute vec4 aFrom, aTo, aTime; varying vec3 vView, vWorld; flat varying vec4 vA, vD, vTime;
void main(){
  vec2 l = aTo.xz - aFrom.xz; float L = max(length(l), 0.01); vec2 d = l/L; vA = aFrom; vD = vec4(d, L, aTo.w); vTime = aTime;
  vec3 p = position*2.0*vec3(aTo.w + 0.4, 1.2, L*0.5 + aTo.w + 0.4) + vec3(0.0, 0.1, L*0.5);
  vec4 w = vec4(aFrom.xyz + vec3(d.y*p.x + d.x*p.z, p.y, -d.x*p.x + d.y*p.z), 1.0), v = viewMatrix*w;
  vWorld = w.xyz - cameraPosition; vView = v.xyz; gl_Position = projectionMatrix*v;
}`;
const SCORCH_LIGHT = /* glsl */ `uniform vec3 uColor; varying vec3 vView, vWorld; flat varying vec4 vA, vD, vTime;
void main(){
  float n = uNF.x, f = uNF.y, z = n*f/(f - texture2D(tDepth, gl_FragCoord.xy/uRes).r*(f-n));
  vec3 g = cameraPosition + vWorld*(z/-vView.z), p = g - vA.xyz;
  float y = p.x*vD.x + p.z*vD.y, x = p.x*vD.y - p.z*vD.x, low = smoothstep(-1.0, -0.7, p.y)*smoothstep(0.8, 0.35, p.y);
  float r = length(vec2(x, y - clamp(y, 0.0, vD.z))), d = vD.w - r; // metres inside
  if (low <= 0.0 || d < -0.35) discard;
  float on = smoothstep(vTime.x, vTime.y, uTime), off = 1.0 - smoothstep(vTime.z - 0.5, vTime.z, uTime), live = step(vTime.y, uTime);
  float a = texture2D(uNoise, g.xz*0.33 + vec2(uTime*0.05, -uTime*0.11)).r, b = texture2D(uNoise, g.xz*0.9 - vec2(uTime*0.10, uTime*0.04)).g, flame = smoothstep(0.38, 0.66, a*0.6 + b*0.4);
  float in_ = smoothstep(-0.02, 0.06, d), body = in_*smoothstep(0.0, 0.30, d + flame*0.16);
  vec3 c = uColor*(in_*0.45 + body*flame*1.7 + exp(-max(-d, 0.0)*7.0)*(1.0 - in_)*0.25) + vec3(1.0, 0.70, 0.78)*body*flame*flame*0.55;
  float k = low*off*mix(on*0.38, 1.0, live);
  gl_FragColor = vec4(c*k, (in_*0.42 + body*flame*0.2)*k);
}`;

function batch(shape: THREE.BufferGeometry, n: number, sizes: Record<string, number>) {
  const geo = new THREE.InstancedBufferGeometry(), rows: Record<string, THREE.InstancedBufferAttribute> = {};
  geo.index = shape.index;
  geo.setAttribute('position', shape.getAttribute('position'));
  for (const [name, size] of Object.entries(sizes)) geo.setAttribute(name, (rows[name] = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute));
  return { geo, rows };
}

export class EliteFx {
  private hoops: (Hoop & { tint: THREE.Color })[] = [];
  private bubbles: (Bubble & { tint: THREE.Color })[] = [];
  private scorches: Scorch[] = [];
  private burnt = 0; private time = 0; private now = { value: 0 }; // `now` hands the fight's clock to the ground that burns; the world's runs on behind the gear screen
  private sets;

  constructor(pipe: Pipeline, glow: THREE.Object3D, private fight: Combat, private hero: Hero) {
    const hoop = batch(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true), HOOPS, { aAt: 4, aTint: 4, aTilt: 2 });
    const bubble = batch(new THREE.IcosahedronGeometry(1, 4), BUBBLES, { aAt: 4, aTint: 4 });
    const scorch = batch(new THREE.BoxGeometry(1, 1, 1), SCORCHES, { aFrom: 4, aTo: 4, aTime: 4 });
    this.sets = [
      { ...hoop, mesh: new THREE.Mesh(hoop.geo, additive(pipe, HOOP, HOOP_LIGHT)) },
      { ...bubble, mesh: new THREE.Mesh(bubble.geo, additive(pipe, BUBBLE, BUBBLE_LIGHT)) },
      { ...scorch, mesh: new THREE.Mesh(scorch.geo, additive(pipe, SCORCH, SCORCH_LIGHT, { uTime: this.now, uColor: { value: HOSTILE } })) },
    ];
    this.sets.forEach(({ mesh }, i) => {
      mesh.material.blendDst = THREE.OneMinusSrcAlphaFactor; // so it also shows on bright stone and snow
      mesh.renderOrder = i === 2 ? -4 : 3; // burning ground lies under the warnings
      mesh.frustumCulled = false; mesh.visible = false;
      glow.add(mesh);
    });
    this.sets[1].mesh.material.side = THREE.FrontSide;
    this.sets[2].mesh.material.side = THREE.BackSide; // still drawn with the camera inside the box
  }

  hoop(tint: THREE.Color): Hoop {
    const h = { at: new THREE.Vector3(), radius: 1, tilt: new THREE.Vector2(), power: 0, tint, out: () => { this.hoops = this.hoops.filter((o) => o !== h); } };
    this.hoops.push(h);
    return h;
  }

  bubble(tint: THREE.Color): Bubble {
    const b = { at: new THREE.Vector3(), radius: 1, power: 0, tint, out: () => { this.bubbles = this.bubbles.filter((o) => o !== b); } };
    this.bubbles.push(b);
    return b;
  }

  /** Sets the ground alight from a to b. It glows for `waits` seconds before it hurts. */
  scorch(a: THREE.Vector3, b: THREE.Vector3, wide: number, waits: number, lasts: number, damage: number) {
    if (this.scorches.length === SCORCHES) this.scorches.shift();
    this.scorches.push({ a: a.clone(), b: b.clone(), wide, from: this.time + waits, until: this.time + waits + lasts, damage });
  }

  /** True where standing hurts, or will in a moment. */
  hot(p: { x: number; z: number }, radius = 0) {
    return this.scorches.find((s) => {
      const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, k = THREE.MathUtils.clamp(((p.x - s.a.x) * dx + (p.z - s.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      return this.time < s.until - 0.3 && Math.hypot(p.x - s.a.x - dx * k, p.z - s.a.z - dz * k) < s.wide + radius;
    });
  }

  update(t: number) {
    this.time = this.now.value = t;
    const { hero } = this;
    this.scorches = this.scorches.filter((s) => t < s.until);
    if (this.scorches.length && t > this.burnt && !hero.down && !hero.safe) {
      const s = this.hot(hero.pos, 0.05);
      if (s && t >= s.from) { this.burnt = t + POWER.smouldering.again; this.fight.strike(hero, { from: null, kind: 'scorch', damage: s.damage, power: 0.45, dir: new THREE.Vector3(0, 1, 0) }); }
    }
    const [hoops, bubbles, scorches] = this.sets;
    const lit = this.hoops.filter((h) => h.power > 0.02).slice(0, HOOPS), full = this.bubbles.filter((b) => b.power > 0.02).slice(0, BUBBLES);
    lit.forEach((h, i) => { hoops.rows.aAt.setXYZW(i, h.at.x, h.at.y, h.at.z, h.radius); hoops.rows.aTint.setXYZW(i, h.tint.r, h.tint.g, h.tint.b, h.power); hoops.rows.aTilt.setXY(i, h.tilt.x, h.tilt.y); });
    full.forEach((b, i) => { bubbles.rows.aAt.setXYZW(i, b.at.x, b.at.y, b.at.z, b.radius); bubbles.rows.aTint.setXYZW(i, b.tint.r, b.tint.g, b.tint.b, b.power); });
    this.scorches.forEach((s, i) => { scorches.rows.aFrom.setXYZW(i, s.a.x, s.a.y, s.a.z, 0); scorches.rows.aTo.setXYZW(i, s.b.x, s.b.y, s.b.z, s.wide); scorches.rows.aTime.setXYZW(i, s.from - POWER.smouldering.waits, s.from, s.until, 0); });
    for (const [set, n] of [[hoops, lit.length], [bubbles, full.length], [scorches, this.scorches.length]] as const) {
      set.geo.instanceCount = n;
      set.mesh.visible = n > 0;
      if (n) for (const row of Object.values(set.rows)) row.needsUpdate = true;
    }
  }

  clear() { this.scorches.length = 0; }
}
