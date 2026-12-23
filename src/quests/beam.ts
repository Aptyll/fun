import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';

/** A shaft of light between two points, with dust drifting through it. */
export class Beam {
  readonly mesh: THREE.Mesh;
  readonly from = { value: new THREE.Vector3() };
  readonly to = { value: new THREE.Vector3() };
  readonly power = { value: 0 };

  /** `fade` lets the far end dissolve instead of stopping at something. */
  constructor(pipe: Pipeline, tone: THREE.Color, wide = 0.42, fade = 0) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), additive(pipe,
      /* glsl */ `uniform vec3 uFrom, uTo; uniform float uWide; varying vec2 vQ; varying float vL;
        void main(){ vec3 a=(viewMatrix*vec4(uFrom,1.0)).xyz, b=(viewMatrix*vec4(uTo,1.0)).xyz, p=mix(a,b,position.y), side=normalize(cross(b-a,p)+vec3(1e-5));
          vQ=position.xy; vL=length(uTo-uFrom)*position.y; gl_Position=projectionMatrix*vec4(p+side*position.x*uWide,1.0); }`,
      /* glsl */ `uniform vec3 uTone; uniform float uPower, uFade; varying vec2 vQ; varying float vL;
        void main(){ float x=abs(vQ.x), dust=texture2D(uNoise,vec2(vL*0.13-uTime*0.02,vQ.x*0.18+uTime*0.011)).r;
          float v=exp(-x*x*34.0)*1.1+pow(max(0.0,1.0-x),2.5)*(0.18+0.55*smoothstep(0.40,0.80,dust));
          gl_FragColor=vec4(uTone*v*uPower*mix(1.0,1.0-vQ.y*vQ.y,uFade)*(0.94+0.06*sin(uTime*2.3))*softDepth(0.12),1.0); }`,
      { uFrom: this.from, uTo: this.to, uPower: this.power, uTone: { value: tone }, uWide: { value: wide }, uFade: { value: fade } }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  update() { this.mesh.visible = this.power.value > 0.01; }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
