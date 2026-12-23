import * as THREE from 'three';
import type { Combat, Fighter, Hit } from '../game/combat';
import { Health } from '../game/health';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import type { CombatFx } from '../world/combatfx';
import { over, WATER_HEAD, waterUniforms } from '../world/brook';
import { rng } from '../world/layout';
import { type Chest, UNBREAKABLE } from './chest';
import type { Puzzle } from './plan';

const PALE = new THREE.Color(0.62, 0.86, 1.0), G = 13;
interface Rig { pipe: Pipeline; fight: Combat; fx: CombatFx; tell: (what: 'break' | 'solved', at: THREE.Vector3) => void }
interface Bit { pos: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; spin: THREE.Vector3; s: number; life: number }

/** A rough block of clear ice: a round-cornered box pushed in and out, with flat faces. */
function block(seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.getAttribute('position'), v = new THREE.Vector3(), r = rng(seed), cuts = Array.from({ length: 11 }, () => ({ n: new THREE.Vector3(r() - 0.5, (r() - 0.4) * 1.3, r() - 0.5).normalize(), d: 0.70 + r() * 0.2 }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const m = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
    v.multiplyScalar(1 / Math.pow(m, 0.8));
    for (const c of cuts) { const o = v.dot(c.n) - c.d; if (o > 0) v.addScaledVector(c.n, -o); }
    p.setXYZ(i, v.x * 1.34, (v.y + 0.72) * 1.12, v.z * 1.0);
  }
  g.computeVertexNormals(); // no shared corners, so every face is flat
  return g;
}

/** A chest inside a block of ice. Blows crack it, and after enough of them it bursts. A heavy blow counts twice. */
export class Frozen {
  private left: number; private shake = 0; private cracks = { value: 0 }; private hurt = { value: 0 };
  private shell: THREE.Mesh; private flying: THREE.InstancedMesh; private bits: Bit[] = []; private body: Fighter;
  readonly group = new THREE.Group();

  constructor(private p: Extract<Puzzle, { kind: 'ice' }>, private chest: Chest, private rig: Rig) {
    this.left = chest.opened ? 0 : p.blows;
    const { x, y, z } = chest.pos;
    this.shell = new THREE.Mesh(block(77), new THREE.ShaderMaterial({
      ...over, uniforms: { ...waterUniforms(rig.pipe), uCracks: this.cracks, uHurt: this.hurt },
      vertexShader: 'varying vec3 vP, vN, vL; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: WATER_HEAD + /* glsl */ `varying vec3 vP, vN, vL; uniform float uCracks, uHurt;
        float cell(vec3 p){ vec3 i=floor(p), f=fract(p); float a=9.0, b=9.0; for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z), o=fract(sin(vec3(dot(i+g,vec3(127.1,311.7,74.7)),dot(i+g,vec3(269.5,183.3,246.1)),dot(i+g,vec3(113.5,271.9,124.6))))*43758.5); float d=length(g+o-f); if(d<a){ b=a; a=d; } else b=min(b,d); } return b-a; }
        void main(){
          vec2 suv=gl_FragCoord.xy/uRes; if (viewZ(texture2D(tDepth,suv).r)<viewZ(gl_FragCoord.z)-0.01) discard;
          vec3 ray=normalize(vP-cameraPosition), N=normalize(vN); float face=max(0.0,dot(-ray,N)), sunny=day(vP);
          float haze=texture2D(uNoise,vL.xz*0.35+vL.y*0.3).r, vein=texture2D(uNoise,vec2(vL.x+vL.z,vL.y*0.3)*0.8).g;
          vec3 through=texture2D(tWorld,suv+N.xy*0.006+(vec2(haze,vein)-0.5)*0.006).rgb*vec3(0.66,0.95,1.10)*1.35+vec3(0.01,0.05,0.07)*uAirlit;
          vec3 ice=mix(vec3(0.05,0.26,0.38),vec3(0.55,0.80,0.92),smoothstep(0.42,0.75,vein*0.6+haze*0.5))*uAirlit*(0.5+0.7*sunny);
          float edge=smoothstep(0.02,0.25,length(fwidth(N)));
          float body=clamp(0.10+edge*0.5+smoothstep(0.5,0.85,haze)*0.30+pow(1.0-face,2.2)*0.8,0.0,0.94);
          vec3 col=mix(through,ice,body);
          float crack=smoothstep(0.07,0.0,cell(vL*1.7))*smoothstep(1.0-uCracks,1.25-uCracks,haze*0.7+0.45)*step(0.01,uCracks), fine=smoothstep(0.05,0.0,cell(vL*3.6+4.0))*uCracks*0.5;
          col=mix(col,vec3(0.90,0.98,1.0)*uAirlit*(0.7+0.5*sunny),clamp(crack+fine,0.0,0.9));
          float top=smoothstep(0.55,0.85,N.y+(haze-0.5)*0.5); col=mix(col,vec3(0.86,0.90,0.98)*uAirlit*(0.5+0.65*sunny),top*smoothstep(0.42,0.62,haze)*0.8);
          col+=vec3(1.4,1.2,1.0)*uAirlit*pow(max(0.0,dot(reflect(ray,N),normalize(vec3(-0.4,0.8,-0.42)))),40.0)*sunny+uHurt*vec3(0.35,0.55,0.65);
          gl_FragColor=vec4(col,1.0);
        }`,
    }));
    this.shell.position.set(x, y - 0.06, z);
    this.shell.rotation.y = chest.spot.ry;
    this.shell.visible = this.left > 0;
    this.shell.renderOrder = -5;
    this.flying = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.2).scale(1, 1.5, 0.7), new THREE.MeshStandardMaterial({ color: '#a9dcec', roughness: 0.15, emissive: '#1c5a72', emissiveIntensity: 0.5, flatShading: true }), 44);
    this.flying.count = 0; this.flying.frustumCulled = false; this.flying.castShadow = true;
    this.group.add(this.shell);
    this.body = { side: 'prop', kind: 'ice', pos: chest.pos, radius: 1.15, height: 1.6, health: new Health(UNBREAKABLE), surface: 'arcane', weight: Infinity, hurt: (h) => this.struck(h) };
    if (this.left > 0) rig.fight.add(this.body);
  }
  /** Pieces in flight are lit like everything else, so they go with the solid things. */
  get solid() { return this.flying; }
  get whole() { return this.left > 0; }

  private struck(h: Hit) {
    if (!this.left) return;
    this.left = Math.max(0, this.left - (h.power > 1.25 ? 2 : 1));
    this.shake = 1; this.hurt.value = 1;
    this.cracks.value = 1 - this.left / this.p.blows;
    const { fx, tell, fight } = this.rig, mid = this.chest.pos.clone().setY(this.chest.pos.y + 0.8);
    this.scatter(this.left ? 4 : 32, h.dir, this.left ? 0.8 : 1.25);
    tell('break', this.chest.pos);
    if (this.left) return;
    this.shell.visible = false;
    fight.remove(this.body);
    fx.burst(mid, PALE, 1.1, this.chest.pos.y);
    tell('solved', this.chest.pos);
    this.chest.unseal();
  }

  private scatter(n: number, dir: THREE.Vector3, hard: number) {
    for (let i = 0; i < n && this.bits.length < 44; i++) {
      const a = Math.random() * 6.283, o = new THREE.Vector3(Math.cos(a), 0.3 + Math.random() * 1.1, Math.sin(a));
      this.bits.push({ pos: this.chest.pos.clone().add(new THREE.Vector3(o.x, o.y, o.z * 0.8)), v: o.multiplyScalar(2.6 * hard).addScaledVector(dir, 1.6).setY(2 + Math.random() * 3.2 * hard), q: new THREE.Quaternion().random(), spin: new THREE.Vector3().randomDirection().multiplyScalar(9), s: 0.5 + Math.random() * 1.1, life: 1.5 + Math.random() * 1.3 });
    }
  }

  update(dt: number) {
    if (this.shake > 0.001) { this.shake *= Math.exp(-9 * dt); this.shell.rotation.z = Math.sin(U.uTime.value * 70) * 0.025 * this.shake; }
    this.hurt.value *= Math.exp(-10 * dt);
    if (!this.bits.length) { this.flying.count = 0; return; }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), floor = this.chest.pos.y + 0.06;
    this.bits = this.bits.filter((b) => (b.life -= dt) > 0);
    this.bits.forEach((b, i) => {
      b.v.y -= G * dt; b.pos.addScaledVector(b.v, dt);
      if (b.pos.y < floor) { b.pos.y = floor; b.v.set(b.v.x * 0.5, Math.abs(b.v.y) * 0.3, b.v.z * 0.5); b.spin.multiplyScalar(0.4); }
      b.q.premultiply(Q.setFromAxisAngle(S.copy(b.spin).normalize(), b.spin.length() * dt));
      this.flying.setMatrixAt(i, M.compose(b.pos, b.q, S.setScalar(b.s * Math.min(1, b.life * 2.5))));
    });
    this.flying.count = this.bits.length;
    this.flying.instanceMatrix.needsUpdate = true;
  }
}
