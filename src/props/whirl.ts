import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';

const HIGH = 2.5;

/** A small whirlwind: two nested funnels of streaming sand, wide at the top, swaying as it goes. One draw call, hidden when it is still. */
export class Funnel {
  readonly mesh: THREE.Mesh;
  private at = { value: new THREE.Vector3() }; private power = { value: 0 }; private lean = { value: new THREE.Vector2() };

  constructor(pipe: Pipeline) {
    const parts = [1, 0.62].map((k) => new THREE.CylinderGeometry(1, 1, 1, 28, 12, true).translate(0, 0.5, 0).scale(k, 1, k));
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    for (const g of parts) {
      const n = pos.length / 3;
      pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); index.push(...[...g.index!.array].map((i) => i + n));
    }
    const geo = new THREE.BufferGeometry().setIndex(index).setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = additive(pipe, /* glsl */ `uniform float uTime, uPower; uniform vec3 uAt; uniform vec2 uLean; varying vec2 vQ; varying float vIn, vSide;
      void main(){ float y = position.y; vQ = uv; vIn = step(length(position.xz), 0.8);
        float r = (0.16 + 0.62*pow(y, 1.4))*(0.35 + 0.65*uPower);
        vec2 sway = vec2(sin(uTime*2.3 + y*3.1), cos(uTime*1.9 + y*2.7))*0.13*y - uLean*y*y*0.5;
        vec3 p = uAt + vec3(position.x*r + sway.x, y*${HIGH.toFixed(1)}*(0.3 + 0.7*uPower), position.z*r + sway.y);
        vec3 n = normalize(vec3(position.x, 0.0, position.z)); vSide = abs(dot(n, normalize(cameraPosition - p)));
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0); }`,
      /* glsl */ `uniform float uPower; varying vec2 vQ; varying float vIn, vSide;
      void main(){ float turn = vQ.x*2.0 + uTime*(1.3 + vIn*0.7), y = vQ.y;
        float n = texture2D(uNoise, vec2(turn - y*0.9, y*0.35 - uTime*0.12)).r, f = texture2D(uNoise, vec2(turn*2.0 - y*2.2, y*0.8 - uTime*0.3)).g;
        float streak = smoothstep(0.42, 0.72, n*0.6 + f*0.4), a = (0.16 + 0.84*streak)*smoothstep(0.0, 0.06, y)*smoothstep(1.0, 0.55, y)*(0.45 + 0.55*(1.0 - vSide))*uPower*softDepth(0.25);
        vec3 c = mix(vec3(0.52,0.33,0.20), vec3(1.0,0.86,0.62), streak);
        gl_FragColor = vec4(c*a*0.8, a*0.72); }`, { uAt: this.at, uPower: this.power, uLean: this.lean });
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    this.mesh = new THREE.Mesh(geo, m);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2;
  }

  set(at: THREE.Vector3, power: number, vx: number, vz: number) {
    this.mesh.visible = power > 0.01;
    this.at.value.copy(at); this.power.value = power;
    this.lean.value.set(vx * 0.12, vz * 0.12);
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
