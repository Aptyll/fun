import * as THREE from 'three';
import { floorAt } from '../game/ground';
import type { Pipeline } from '../render/pipeline';
import { painted } from './fx';

const RINGS = 5, TONGUES = 40;

export interface RingLook {
  /** Metres from the middle, where it starts and where it ends. */ radius: [number, number];
  /** Height of the flames in metres. */ tall: number;
  /** Turns a second around the middle, and how far the flames lean back against it. */ spin?: number; lean?: number;
  tint: THREE.Color; life: number;
}
interface Ring extends RingLook { at: THREE.Vector3; age: number; follow: boolean }

/** Flames standing in a circle: they race outward, wheel around the hero, or fence off a place. All circles together are one draw call, and none while nothing burns. */
export class FireRings {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private live: Ring[] = [];
  private put = slots(); private way = slots(); private hue = slots(); // place, radius; angle, height, lean, strength; colour, tongues

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(1, 1);
    this.geo.index = q.index;
    this.geo.setAttribute('position', q.getAttribute('position'));
    this.mesh = new THREE.Mesh(this.geo, painted(pipe,
      /* glsl */ `uniform vec4 uPut[${RINGS}], uWay[${RINGS}], uHue[${RINGS}]; uniform float uTime; varying vec2 vQ; varying float vS, vK; flat varying vec3 vTint; void main(){
        int g=gl_InstanceID/${TONGUES}; float i=float(gl_InstanceID % ${TONGUES}); vec4 put=uPut[g], way=uWay[g], hue=uHue[g]; vQ=position.xy+0.5; vTint=hue.rgb; vK=way.w; vS=fract(i*0.618+float(g)*0.37);
        if(i>=hue.w||way.w<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
        float a=(i+0.6*fract(i*0.381))/hue.w*6.28318+way.x, r=put.w*(0.96+0.08*fract(i*0.271)), s=way.y*(0.70+0.45*fract(i*0.733))*(0.85+0.15*sin(uTime*(7.0+vS*5.0)+vS*40.0))*(0.35+0.65*way.w);
        vec4 v=viewMatrix*vec4(put.xyz+vec3(cos(a)*r,0.04,sin(a)*r),1.0); vec2 back=(viewMatrix*vec4(sin(a),0.0,-cos(a),0.0)).xy*way.z;
        v.xy+=vec2(position.x*0.9,position.y+0.36)*s+back*vQ.y*vQ.y*s; gl_Position=projectionMatrix*v; }`,
      /* glsl */ `varying vec2 vQ; varying float vS, vK; flat varying vec3 vTint; void main(){ vec3 d=tongue(uTime*(1.2+0.5*vS)+vS*9.0, vS>0.5?vQ:vec2(1.0-vQ.x,vQ.y));
        float a=smoothstep(0.55-0.5*vK,0.8-0.5*vK,d.g); gl_FragColor=vec4(burn(d.r+0.08*a,vTint)*(0.75+0.5*d.b),0.85)*a*softDepth(0.10); }`,
      { uPut: { value: this.put }, uWay: { value: this.way }, uHue: { value: this.hue } }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
  }

  /** Lights a circle around `at`. With `follow` it keeps to that point as it moves. */
  raise(at: THREE.Vector3, look: RingLook, follow = false) {
    if (this.live.length === RINGS) this.live.shift();
    this.live.push({ ...look, at: follow ? at : at.clone(), age: 0, follow });
  }

  /** Lets those that go along with someone die down. */
  drop() { for (const r of this.live) if (r.follow) r.age = Math.max(r.age, r.life * 0.8); }

  update(dt: number) {
    if (!this.live.length && !this.mesh.visible) return;
    for (const r of this.live) r.age += dt;
    this.live = this.live.filter((r) => r.age < r.life);
    this.live.forEach((r, i) => {
      const k = r.age / r.life, out = 1 - (1 - k) ** 2.4, radius = r.radius[0] + (r.radius[1] - r.radius[0]) * out;
      this.put[i].set(r.at.x, floorAt(r.at.x, r.at.z), r.at.z, radius);
      this.way[i].set((r.spin ?? 0) * r.age * 6.283, r.tall, r.lean ?? 0, Math.min(1, r.age / 0.07) * Math.min(1, (1 - k) / 0.35));
      this.hue[i].set(r.tint.r, r.tint.g, r.tint.b, Math.min(TONGUES, Math.round(6 + Math.max(...r.radius) * 7 / Math.max(0.5, r.tall))));
    });
    this.geo.instanceCount = this.live.length * TONGUES;
    this.mesh.visible = this.live.length > 0;
  }

  clear() { this.live = []; this.mesh.visible = false; }
}
function slots() { return Array.from({ length: RINGS }, () => new THREE.Vector4()); }
