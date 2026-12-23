import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import type { CombatFx } from '../world/combatfx';
import { painted } from '../world/fx';

// Everything of the watchfire that can be seen. When and whom it strikes is in watchfire.ts, which hands in the true reach.

const TINT = { value: new THREE.Vector3(1.0, 0.36, 0.05) }, TONGUES = 9, HIGH = 0.5; // height of the coals

/** Plain forged iron like the road lamps: a hammered bowl in a ring on three splayed legs. */
let shapes: { iron: THREE.BufferGeometry; coals: THREE.BufferGeometry } | undefined;
function build() {
  const parts: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry) => { const p = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal') p.deleteAttribute(k); parts.push(p); };
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  add(new THREE.LatheGeometry([V(0, 0.27), V(0.14, 0.28), V(0.25, 0.34), V(0.31, 0.45), V(0.325, 0.53), V(0.3, 0.535), V(0.28, 0.46), V(0.22, 0.38), V(0, 0.36)], 18));
  add(new THREE.TorusGeometry(0.325, 0.026, 6, 22).rotateX(Math.PI / 2).translate(0, 0.52, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5, at = (r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0.33, 0.66), at(0.36, 0.52), at(0.27, 0.27), at(0.31, 0.12), at(0.43, 0.02), at(0.5, 0.03)]), 12, 0.027, 6));
    add(new THREE.SphereGeometry(0.045, 8, 6).translate(Math.cos(a) * 0.33, 0.68, Math.sin(a) * 0.33));
  }
  const iron = mergeGeometries(parts)!; parts.length = 0;
  for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.24 * Math.sqrt(i / 11); add(new THREE.IcosahedronGeometry(0.075 + 0.02 * (i % 3), 0).rotateY(i).rotateX(i * 1.7).translate(Math.cos(a) * r, 0.47 + 0.03 * (i % 2), Math.sin(a) * r)); }
  return { iron, coals: mergeGeometries(parts)! };
}
let mats: { iron: THREE.Material } | undefined;

/** One bowl with its fire. It can be set down again and again. */
export class Bowl {
  readonly iron = new THREE.Group(); readonly fire = new THREE.Group();
  private coals: THREE.MeshStandardMaterial;
  private on = { value: 0 }; private heat = { value: 0 }; private reach = { value: 1 }; private since = { value: 9 }; private left = { value: 1 };
  private lit = false; private seconds = 1; private grown = 0;

  constructor(pipe: Pipeline) {
    shapes ??= build();
    mats ??= { iron: patch(new THREE.MeshStandardMaterial({ color: 0x4a3f42, roughness: 0.62, metalness: 0.55 }), { lit: 0.35, rim: 0.5 }) };
    this.coals = new THREE.MeshStandardMaterial({ color: 0x1c0d08, roughness: 1, emissive: 0xff4a0c, emissiveIntensity: 1.6 });
    const body = new THREE.Mesh(shapes.iron, mats.iron), coals = new THREE.Mesh(shapes.coals, this.coals);
    body.castShadow = body.receiveShadow = true;
    this.iron.add(body, coals);
    const u = { uOn: this.on, uHeat: this.heat, uReach: this.reach, uSince: this.since, uLeft: this.left, uTint: TINT };
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.instanceCount = TONGUES;
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: TONGUES }, (_, i) => i), 1));
    // the first tongue is the tall one in the middle
    const flames = new THREE.Mesh(g, painted(pipe,
      /* glsl */ `attribute float aI; uniform float uTime, uOn, uHeat, uLeft; varying vec2 vQ; varying float vS, vMid; void main(){ vQ=position.xy+0.5; vS=fract(aI*0.618+0.1); vMid=step(aI,0.5);
        float a=aI*2.4, r=0.21*sqrt(aI/${TONGUES}.0), size=mix(0.52+0.22*vS,0.98,vMid)*(0.93+0.07*sin(uTime*(7.0+5.0*vS)+aI))*uOn*(0.55+0.45*uLeft)*(1.0+0.55*uHeat);
        vec4 v=modelViewMatrix*vec4(cos(a)*r,${HIGH.toFixed(2)}-0.05,sin(a)*r,1.); v.xy+=vec2(position.x*0.72,position.y+0.44)*size; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying float vS, vMid; uniform float uOn, uHeat; uniform vec3 uTint; void main(){ vec3 d=tongue(uTime*(0.95+0.3*vS)+vS*3.0, vS>0.5?vQ:vec2(1.0-vQ.x,vQ.y));
        float h=d.r*(0.74+0.18*uHeat); gl_FragColor=vec4(burn(h,uTint)*d.g,d.g*0.8)*min(1.0,uOn*2.0)*softDepth(0.10); }`, u));
    // on the ground: a warm pool of light, a thin line as far as it strikes, and a low wave of fire each time it wakes
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), painted(pipe,
      /* glsl */ `varying vec2 vP; uniform float uReach; void main(){ vP=position.xz*uReach*1.08; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP.x,0.13,vP.y,1.); }`,
      /* glsl */ `varying vec2 vP; uniform float uOn, uHeat, uReach, uSince, uLeft; uniform vec3 uTint; void main(){ float r=length(vP), a=atan(vP.y,vP.x)/6.28318; if(r>uReach*1.08) discard;
        float n=texture2D(uNoise, vec2(a*4.0, r*0.12-uTime*0.05)).r, m=texture2D(uNoise, vP*0.35+vec2(0.,uTime*0.12)).g;
        float pool=exp(-r*r*0.55)*(0.30+0.25*uHeat)*(0.85+0.3*m);
        float line=exp(-pow((r-uReach*0.985)/0.045,2.0))*smoothstep(0.30,0.42,n)*(0.42+0.5*uHeat);
        float k=clamp(uSince/0.34,0.0,1.0), R=uReach*(1.0-pow(1.0-k,2.4)), d=R-r, wave=smoothstep(0.0,0.06,d)*exp(-max(d,0.0)*(2.6+2.5*k))*smoothstep(0.30,0.55,n*0.6+m*0.5)*(1.0-k)*step(uSince,0.34);
        vec3 light=uTint*vec3(1.0,0.8,0.6)*pool*0.75 + burn(0.44,uTint)*line*0.7 + burn(0.40+0.35*(1.0-k),uTint)*wave;
        gl_FragColor=vec4(light*uOn, clamp(line*0.35+wave*0.6,0.0,0.7)*uOn)*softDepth(0.14); }`, u));
    flames.frustumCulled = ground.frustumCulled = false;
    flames.renderOrder = 2;
    this.fire.add(ground, flames);
    this.clear();
  }

  place(at: THREE.Vector3, reach: number, seconds: number) {
    this.iron.position.copy(at); this.fire.position.copy(at);
    this.iron.rotation.y = at.x * 7 + at.z * 3;
    this.reach.value = reach; this.seconds = seconds; this.left.value = 1; this.on.value = 0; this.grown = 0;
    this.lit = this.iron.visible = this.fire.visible = true;
    this.flare();
  }
  /** It strikes. */
  flare() { this.since.value = 0; this.heat.value = 1; }
  /** Its time is over, or the fire has left it. */
  out() { this.lit = false; }

  update(dt: number) {
    if (!this.iron.visible) return;
    this.since.value += dt;
    this.heat.value = Math.max(0, this.heat.value - dt * 4);
    this.left.value = Math.max(0, this.left.value - dt / this.seconds); // burns lower toward its end
    this.on.value = this.lit ? Math.min(1, this.on.value + dt * 7) : Math.max(0, this.on.value - dt * 5);
    this.grown = this.lit ? Math.min(1, this.grown + dt * 8) : Math.max(0, this.grown - dt * 3);
    const g = this.grown;
    this.iron.scale.setScalar(Math.max(0.001, g * (1 + 0.6 * (1 - g))));
    this.coals.emissiveIntensity = (0.9 + 0.7 * this.left.value + 1.6 * this.heat.value) * this.on.value;
    if (!this.lit && g === 0 && this.on.value === 0) this.clear();
  }

  clear() { this.lit = false; this.grown = 0; this.on.value = 0; this.iron.visible = this.fire.visible = false; }
}

/** The fire on its way back to the hero, from one frame's place to the next. */
export function streak(fx: CombatFx, from: THREE.Vector3, to: THREE.Vector3, wide: number, dt: number) {
  const drift = to.clone().sub(from).divideScalar(Math.max(dt, 1e-3)).multiplyScalar(0.35).setY(0);
  fx.flame(to.clone().setY(to.y - 0.55), wide * 1.1, 0.26, { drift });
  fx.embers(from, 200 * dt, { to, speed: 0.9, light: 0.5 });
}
