import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { additive } from './fx';

// Streaks of light behind things that fly. Each follows the path really flown, so it bends when its owner turns.
// All of them are one draw call, and none while nothing flies.

export interface RibbonLook {
  /** Light along the middle, white only near the head, and the colour it cools to. */
  core: THREE.Color; tail: THREE.Color;
  /** Metres across at the head, and seconds until a piece of it has faded. */
  width: number; life: number;
  /** Size of the glow at the head in metres. 0 or left out: none. */
  head?: number;
}
export interface Ribbon {
  readonly look: RibbonLook;
  /** Moves its head on. Call once a frame, in game time. */
  to(at: THREE.Vector3, t: number, strength?: number): void;
  /** Its owner is gone: what has been drawn fades by itself. */
  end(): void;
}
interface Knot { at: THREE.Vector3; born: number; k: number }
interface Live extends Ribbon { knots: Knot[]; done: boolean }

const MOST = 72, KNOTS = 14, GAP = 0.18; // ribbons at once, bends in each, and metres between bends

export class Ribbons {
  readonly group = new THREE.Group();
  private live: Live[] = [];
  private geo = new THREE.BufferGeometry(); private heads = new THREE.InstancedBufferGeometry();
  private strip: THREE.Mesh; private glow: THREE.Mesh;
  private rows: Record<'position' | 'aWay' | 'aCore' | 'aTail', THREE.BufferAttribute>;
  private spot: THREE.InstancedBufferAttribute; private hue: THREE.InstancedBufferAttribute;

  constructor(pipe: Pipeline) {
    const n = MOST * KNOTS * 2, row = (size: number) => new THREE.BufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
    this.rows = { position: row(3), aWay: row(4), aCore: row(4), aTail: row(4) }; // aWay: direction and half width with its side; aCore: colour and age 0 to 1; aTail: colour and strength
    for (const [k, a] of Object.entries(this.rows)) this.geo.setAttribute(k, a);
    this.geo.setIndex(new THREE.BufferAttribute(new Uint16Array(MOST * (KNOTS - 1) * 6), 1).setUsage(THREE.DynamicDrawUsage));
    this.strip = new THREE.Mesh(this.geo, additive(pipe,
      /* glsl */ `attribute vec4 aWay, aCore, aTail; varying vec4 vCore, vTail; varying float vSide, vAlong; void main(){ vCore=aCore; vTail=aTail; vSide=sign(aWay.w);
        vec4 v=viewMatrix*vec4(position,1.); vec2 d=(viewMatrix*vec4(aWay.xyz,0.)).xy; d=length(d)>1e-4?normalize(d):vec2(1.,0.); vAlong=dot(position,vec3(0.31,0.17,0.29));
        v.xy+=vec2(-d.y,d.x)*aWay.w; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec4 vCore, vTail; varying float vSide, vAlong; void main(){ float k=vCore.a, x=abs(vSide), f=1.0-k;
        float n=texture2D(uNoise, vec2(vAlong*1.3, vSide*0.12+uTime*0.3)).r, wide=pow(max(0.0,1.0-x),1.6), core=exp(-x*x*22.0);
        vec3 c=mix(vTail.rgb,vCore.rgb,f*f)*wide*smoothstep(k*0.8-0.1,k*0.8+0.25,n+0.12)*1.5+mix(vCore.rgb,vec3(1.0,0.86,0.62),0.6*f*f*f*f*f*f)*core*f*f*mix(1.15,1.9,f*f*f*f*f*f);
        gl_FragColor=vec4(c*f*vTail.a*softDepth(0.12),1.0); }`));
    const q = new THREE.PlaneGeometry(1, 1), many = () => new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.heads.index = q.index; this.heads.setAttribute('position', q.getAttribute('position'));
    this.heads.setAttribute('aSpot', (this.spot = many())); this.heads.setAttribute('aHue', (this.hue = many()));
    this.glow = new THREE.Mesh(this.heads, additive(pipe,
      /* glsl */ `attribute vec4 aSpot, aHue; varying vec2 vQ; varying vec4 vHue; void main(){ vQ=position.xy*2.0; vHue=aHue; vec4 v=viewMatrix*vec4(aSpot.xyz,1.); v.xyz-=normalize(v.xyz)*0.15; v.xy+=position.xy*aSpot.w; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying vec4 vHue; void main(){ float r=length(vQ); gl_FragColor=vec4((vHue.rgb*pow(max(0.,1.-r),2.4)*0.8+mix(vHue.rgb,vec3(1.0,0.9,0.7),0.6)*exp(-r*r*40.0)*2.2)*vHue.a*softDepth(0.1),1.0); }`));
    this.strip.frustumCulled = this.glow.frustumCulled = false;
    this.strip.renderOrder = 2; this.glow.renderOrder = 3;
    this.group.add(this.strip, this.glow);
    this.group.visible = false;
  }

  start(look: RibbonLook): Ribbon {
    const r: Live = {
      look, knots: [], done: false,
      to(at, t, strength = 1) {
        const { knots } = r, last = knots[1]; // the first knot is the head itself and moves along
        if (!last || last.at.distanceToSquared(at) > GAP * GAP) {
          if (!knots.length) knots.push({ at: at.clone(), born: t, k: strength });
          knots.unshift({ at: at.clone(), born: t, k: strength });
          if (knots.length > KNOTS) knots.pop();
        } else { knots[0].at.copy(at); knots[0].born = t; knots[0].k = strength; }
      },
      end() { r.done = true; },
    };
    if (this.live.length === MOST) this.live.shift();
    this.live.push(r);
    return r;
  }

  /** Call after everything has moved, in the time the shaders see. */
  update(t: number) {
    const { rows, geo } = this, idx = geo.index!, d = new THREE.Vector3();
    this.live = this.live.filter((r) => !(r.done && (!r.knots.length || t - r.knots[0].born >= r.look.life)));
    let v = 0, i = 0, heads = 0;
    for (const { look, knots, done } of this.live) {
      if (knots.length > 1) {
        knots.forEach((kn, j) => {
          const a = knots[Math.max(0, j - 1)].at, b = knots[Math.min(knots.length - 1, j + 1)].at, k = Math.min(1, (t - kn.born) / look.life);
          d.subVectors(a, b).normalize();
          for (const side of [-1, 1]) {
            rows.position.setXYZ(v, kn.at.x, kn.at.y, kn.at.z);
            rows.aWay.setXYZW(v, d.x, d.y, d.z, side * look.width * 0.5 * (1 - k * 0.75));
            rows.aCore.setXYZW(v, look.core.r, look.core.g, look.core.b, k);
            rows.aTail.setXYZW(v, look.tail.r, look.tail.g, look.tail.b, kn.k * (j ? 1 : 0.6));
            v++;
          }
          if (j) { idx.setXYZ(i, v - 4, v - 3, v - 2); idx.setXYZ(i + 3, v - 3, v - 1, v - 2); i += 6; }
        });
      }
      if (look.head && !done && knots.length) {
        const h = knots[0];
        this.spot.setXYZW(heads, h.at.x, h.at.y, h.at.z, look.head);
        this.hue.setXYZW(heads++, look.core.r, look.core.g, look.core.b, h.k);
      }
    }
    this.group.visible = i > 0 || heads > 0;
    this.strip.visible = i > 0; this.glow.visible = heads > 0;
    if (!this.group.visible) return;
    geo.setDrawRange(0, i);
    this.heads.instanceCount = heads;
    for (const a of [...Object.values(rows), idx, this.spot, this.hue]) a.needsUpdate = true;
  }

  clear() { this.live = []; this.group.visible = false; }
}
