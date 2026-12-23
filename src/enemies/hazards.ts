import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Combat, Fighter, Prey } from '../game/combat';
import { floorAt } from '../game/ground';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import type { CombatFx } from '../world/combatfx';
import { additive } from '../world/fx';
import type { Telegraph, Telegraphs } from '../world/telegraph';

// Things enemies leave in the world that hurt on their own: lobbed shells and the mist they burst into.

const SHELLS = 24, TRAIL = 14, POOLS = 16, PUFFS = 9;
const BITE = 0.8; // seconds between the sting of standing in mist

interface Shell { by: Fighter; from: THREE.Vector3; to: THREE.Vector3; start: number; time: number; damage: number; warning: Telegraph; radius: number; mist: boolean }
interface Pool { by: Fighter; at: THREE.Vector3; radius: number; start: number; life: number; damage: number }

const quads = (n: number, attrs: string[]) => {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), rows: Record<string, THREE.InstancedBufferAttribute> = {};
  g.index = q.index;
  g.setAttribute('position', q.getAttribute('position'));
  for (const a of attrs) g.setAttribute(a, (rows[a] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4, false, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute));
  return { g, rows };
};

const ARC = /* glsl */ `vec3 arc(float k){ vec3 p = mix(aFrom.xyz, aTo.xyz, k); p.y += k*(1.0-k)*4.0*(2.6 + 0.12*distance(aFrom.xz, aTo.xz)); return p; }`;

export class Hazards {
  private shells: Shell[] = []; private pools: Pool[] = [];
  private bitten = new WeakMap<Prey, number>(); // when the mist last hurt someone
  private time = 0;
  private bolt; private mist;
  private meshes: THREE.Mesh[];

  constructor(pipe: Pipeline, scene: THREE.Object3D, private fight: Combat, private fx: CombatFx, private warnings: Telegraphs, private prey: readonly Prey[]) {
    this.bolt = quads(SHELLS, ['aFrom', 'aTo']);
    for (const a of Object.values(this.bolt.rows)) a.meshPerAttribute = TRAIL;
    // the shell and its tail: the same flight, drawn a little earlier for each bead
    const bolts = new THREE.Mesh(this.bolt.g, additive(pipe, /* glsl */ `attribute vec4 aFrom, aTo; uniform float uTime; varying vec2 vQ; varying float vA, vI; ${ARC}
      void main(){ float i = float(gl_InstanceID % ${TRAIL}), k = (uTime - aFrom.w - i*0.022)/aTo.w; vQ = position.xy*2.0; vI = i/${TRAIL}.0; vA = step(0.0,k)*step((uTime-aFrom.w)/aTo.w, 1.0);
        vec4 v = viewMatrix*vec4(arc(clamp(k,0.0,1.0)),1.0); v.xy += position.xy*(i < 0.5 ? 1.5 : 0.62*(1.0-vI)+0.06)*vA; gl_Position = projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying float vA, vI; void main(){ float r = length(vQ); vec3 c = vec3(1.0,0.07,0.34);
        vec3 o = vI == 0.0 ? c*(exp(-r*r*7.0)*1.5) + vec3(1.0,0.72,0.86)*exp(-r*r*70.0)*5.0 : c*exp(-r*r*5.0)*1.5*(1.0-vI);
        gl_FragColor = vec4(o*vA*smoothstep(1.0,0.7,r)*softDepth(0.12),1.0); }`));
    // mist: slow puffs that hug the ground, with an alpha so it also shows over sunlit stone
    this.mist = quads(POOLS, ['aAt', 'aLife']);
    for (const a of Object.values(this.mist.rows)) a.meshPerAttribute = PUFFS;
    const m = additive(pipe, /* glsl */ `attribute vec4 aAt, aLife; uniform float uTime; varying vec2 vQ; varying float vA, vS;
      void main(){ int i = gl_InstanceID % ${PUFFS}; float t = uTime-aLife.x, k = t/aLife.y, s = fract(aLife.z*17.3+float(i)*0.618), a = float(i)*2.4+aLife.z*20.0+t*(0.25+0.3*s), r = i == 0 ? 0.0 : aAt.w*0.62*sqrt(float(i)/${PUFFS}.0);
        vA = smoothstep(0.0,0.10,k)*smoothstep(1.0,0.72,k); vQ = position.xy*2.0; vS = s;
        vec3 p = aAt.xyz + vec3(cos(a)*r, 0.24+0.12*sin(t*1.3+s*9.0), sin(a)*r); vec4 v = viewMatrix*vec4(p,1.0); v.xyz += normalize(-v.xyz)*0.4;
        v.xy += position.xy*aAt.w*(1.15+0.35*s)*smoothstep(-0.05,0.12,k)*vec2(1.0,0.72); gl_Position = projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying float vA, vS; void main(){ float r = length(vQ), n = texture2D(uNoise, vQ*0.17+vec2(vS*7.0,-uTime*0.035)).r*0.65+texture2D(uNoise, vQ*0.4+vec2(uTime*0.03,vS*3.0)).g*0.35;
        float a = smoothstep(1.0,0.2,r)*smoothstep(0.30,0.66,n+0.25*(1.0-r))*vA*softDepth(0.35);
        vec3 c = mix(vec3(0.42,0.03,0.24), vec3(1.0,0.20,0.50), smoothstep(0.40,0.72,n)); gl_FragColor = vec4(c*a*0.62, a*0.42); }`);
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    const clouds = new THREE.Mesh(this.mist.g, m);
    this.meshes = [bolts, clouds];
    for (const o of this.meshes) { o.frustumCulled = false; o.visible = false; scene.add(o); }
    clouds.renderOrder = 1; bolts.renderOrder = 3;
  }

  /** Throws a shell that lands `time` seconds from now, with its landing place warned from the start. Without `mist` it is a spark that is gone when it lands. */
  lob(by: Fighter, from: THREE.Vector3, to: THREE.Vector3, time: number, radius: number, damage: number, mist = true) {
    if (this.shells.length === SHELLS) return;
    to.y = floorAt(to.x, to.z);
    this.shells.push({ by, from: from.clone(), to: to.clone(), start: U.uTime.value, time, damage, radius, mist, warning: this.warnings.start({ shape: 'circle', radius }, to, 0, time) });
  }

  private land(s: Shell) {
    const { fight } = this;
    sounds.play(s.mist ? 'enemy.scrapjaw.shell' : 'enemy.lampwright.spark', { at: s.to });
    this.fx.impact(s.to.clone().setY(s.to.y + 0.3), { dir: new THREE.Vector3(0, 1, 0), surface: 'arcane', power: s.mist ? 1.3 : 0.9, floor: s.to.y });
    for (const p of this.prey) if (s.warning.covers(p.pos, p.radius * 0.5)) {
      const dir = p.pos.clone().sub(s.to).setY(0);
      fight.strike(p, { from: null, dir: dir.lengthSq() > 0.01 ? dir : undefined, damage: s.damage, kind: s.mist ? 'mortar' : 'glint', push: 4, power: 1.2 });
    }
    for (const prop of fight.within('prop', s.to, s.radius)) fight.strike(prop, { from: null, dir: prop.pos.clone().sub(s.to), damage: s.damage, kind: 'mortar', power: 1 });
    if (!s.mist) return;
    if (this.pools.length === POOLS) this.pools.shift();
    this.pools.push({ by: s.by, at: s.to, radius: s.radius * 0.95, start: this.time, life: 3.4, damage: s.damage * 0.16 });
  }

  update(t: number) {
    this.time = t;
    for (const s of this.shells) if (t >= s.start + s.time) this.land(s);
    this.shells = this.shells.filter((s) => t < s.start + s.time);
    this.pools = this.pools.filter((p) => t < p.start + p.life);
    if (this.pools.length) for (const who of this.prey) {
      const last = this.bitten.get(who) ?? -1e9; // overlapping mist does not add up
      const p = this.pools.find((p) => t > (p.start > last ? p.start + 0.45 : last + BITE) && t < p.start + p.life * 0.82 && Math.hypot(who.pos.x - p.at.x, who.pos.z - p.at.z) < p.radius);
      if (!p) continue;
      this.bitten.set(who, t);
      this.fight.strike(who, { from: null, damage: p.damage, kind: 'mist', power: 0.4, dir: new THREE.Vector3(0, 1, 0) });
    }
    const put = (rows: Record<string, THREE.InstancedBufferAttribute>, i: number, v: Record<string, number[]>) => { for (const [k, n] of Object.entries(v)) { rows[k].array.set(n, i * 4); rows[k].needsUpdate = true; } };
    this.shells.forEach((s, i) => put(this.bolt.rows, i, { aFrom: [s.from.x, s.from.y, s.from.z, s.start], aTo: [s.to.x, s.to.y, s.to.z, s.time] }));
    this.pools.forEach((p, i) => put(this.mist.rows, i, { aAt: [p.at.x, p.at.y, p.at.z, p.radius], aLife: [p.start, p.life, (p.at.x * 0.37 + p.at.z * 0.61) % 1, 0] }));
    this.bolt.g.instanceCount = this.shells.length * TRAIL;
    this.mist.g.instanceCount = this.pools.length * PUFFS;
    this.meshes[0].visible = this.shells.length > 0;
    this.meshes[1].visible = this.pools.length > 0;
  }

  clear() { for (const s of this.shells) s.warning.cancel(); this.shells.length = this.pools.length = 0; }
}
