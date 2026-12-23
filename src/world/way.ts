import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { additive } from './fx';
import { heightAt } from './layout';
import type { World } from './world';

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
/** Inside of the Gatewarden's arch: half its width, and how high the straight sides go. */
const HALF = 1.12, SIDES = 2.1;

/** A second way on to the next place, at the far end of a map: blue light like the teleporter's, on open ground or in a doorway. It is never locked. */
export class WayOn {
  /** 0 to 1 while the hero stands in it. At 1 the travel map opens. */
  charge = 0;
  private glow: { value: number };
  private flare = { value: 0 };
  private ahead = -1; // metres the hero stood in front of the doorway a frame ago
  private ready = true; // the hero has been away from it since it last asked

  /** `gate` is the heading of the doorway it fills, if it stands in one. The world frees what this draws. */
  constructor(world: World, pipe: Pipeline, private at: { x: number; z: number; gate?: number; /** Whoever walks through the doorway is on their way at once, without standing in it. */ onFoot?: boolean }) {
    this.glow = { value: at.gate === undefined ? 1 : 0 }; // a doorway fills with light once it stands
    const { x, z, gate } = at, y = heightAt(x, z), uniforms = { uGlow: this.glow, uFlare: this.flare };
    const add = (g: THREE.BufferGeometry, up: number, turn: number, frag: string) => {
      const m = new THREE.Mesh(g, additive(pipe, VERT, `varying vec2 vUv; uniform float uGlow, uFlare;\n${frag}`, uniforms));
      m.position.set(x, y + up, z); m.rotation.y = turn; m.frustumCulled = false;
      world.glow.add(m);
    };
    // light pooled on the ground, with slow rings running outward
    add(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), 0.16, 0, /* glsl */ `
      float ring(float r,float c,float w){ return smoothstep(w,0.0,abs(r-c)); }
      void main(){
        vec2 p=(vUv-0.5)*6.0; float r=length(p), a=atan(p.y,p.x), wave=fract(uTime*0.22+uFlare);
        float v = ring(r,1.55,0.05)*step(fract(a/6.28318*5.0+uTime*0.03),0.8) + ring(r,1.72,0.02)*0.6 + ring(r,0.4+wave*1.9,0.12)*(1.0-wave)*0.8;
        vec3 c = vec3(0.30,0.55,1.0)*v*${gate === undefined ? '2.2' : '0.4'} + vec3(0.20,0.40,1.0)*exp(-r*r*0.8)*0.95;
        gl_FragColor = vec4(c*uGlow*(1.0+uFlare*uFlare*3.0)*softDepth(0.35)*smoothstep(3.0,2.0,r), 1.0);
      }`);
    const noise = /* glsl */ `
      float veil(vec2 q){ float a=texture2D(uNoise, q*vec2(0.11,0.05)+vec2(0.0,-uTime*0.022)).g, b=texture2D(uNoise, q*vec2(0.27,0.12)+vec2(uTime*0.012,-uTime*0.05)).r;
        return smoothstep(0.3,0.9,a)*0.9 + pow(smoothstep(0.45,1.0,b),2.0)*1.3; }`;
    if (gate !== undefined) {
      // a curtain that fills the doorway, brightest along the stone
      const w = HALF * 2, h = SIDES + HALF;
      add(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), 0, gate, noise + /* glsl */ `
        void main(){
          vec2 q=vec2((vUv.x-0.5)*${w.toFixed(3)}, vUv.y*${h.toFixed(3)});
          float inside = q.y<${SIDES.toFixed(3)} ? ${HALF.toFixed(3)}-abs(q.x) : ${HALF.toFixed(3)}-length(vec2(q.x,q.y-${SIDES.toFixed(3)}));
          float rim=exp(-max(inside,0.0)*5.0), v=0.20+veil(q)*0.55+rim*0.9;
          vec3 c=mix(vec3(0.20,0.36,1.0), vec3(0.42,0.80,1.0), clamp(veil(q)*0.6+rim*0.5,0.0,1.0));
          gl_FragColor=vec4(c*v*1.7*uGlow*(1.0+uFlare*uFlare*3.0)*smoothstep(0.0,0.06,inside)*softDepth(0.12), 1.0);
        }`);
    } else {
      // open ground: a low curtain, well under the teleporter's beam
      add(new THREE.CylinderGeometry(1.7, 1.55, 3.4, 40, 1, true).translate(0, 1.7, 0), 0.1, 0, noise + /* glsl */ `
        void main(){
          float fall=pow(1.0-vUv.y,2.4)*smoothstep(0.0,0.03,vUv.y);
          vec3 c=mix(vec3(0.24,0.36,1.0), vec3(0.40,0.78,1.0), fall);
          gl_FragColor=vec4(c*(veil(vec2(sin(vUv.x*6.28318)*3.0,vUv.y*3.4))*0.9+0.12)*fall*uGlow*2.0*(1.0+uFlare*uFlare*4.0)*softDepth(0.3), 1.0);
        }`);
    }
  }

  /** Call every frame. True once each time the hero has stood in it for a moment; `held` keeps the light gathered but asks nothing. `fight`: a boss is fighting, so it takes longer and a dodge does not set it off; it still lets a hero flee. `calm`, 0 to 1, or up to 1.5 to all but put it out: how much a boss nearby should be looked at instead, so the light burns low but stays plain to see. */
  update(dt: number, hero: THREE.Vector3, up: boolean, held: boolean, fight = false, calm = 0) {
    const full = 1 - 0.6 * calm * (1 - this.charge);
    this.glow.value += THREE.MathUtils.clamp(full - this.glow.value, -dt / 1.6, dt / 1.6);
    const { x, z, gate, onFoot } = this.at, dx = hero.x - x, dz = hero.z - z, d = Math.hypot(dx, dz);
    if (d > 3) this.ready = true;
    let through = false;
    if (onFoot && gate !== undefined) {
      const before = this.ahead, side = dx * Math.cos(gate) - dz * Math.sin(gate);
      this.ahead = dx * Math.sin(gate) + dz * Math.cos(gate);
      through = this.ready && up && !held && before > 0 && before < 2 && this.ahead <= 0 && Math.abs(side) < HALF;
    }
    this.charge = through ? 1 : THREE.MathUtils.clamp(this.charge + (this.ready && up && d < 1.3 ? dt / (fight ? 2.5 : 0.9) : -dt * 2), 0, 1);
    this.flare.value = this.charge;
    if (this.charge < 1 || held) return false;
    this.ready = false; // whoever stays has to step away before it asks again
    return true;
  }
}
