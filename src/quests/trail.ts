import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';
import { heightAt, type P2 } from '../world/layout';

const STEP = 0.66;

/** Old footprints that only show in the hero's light. */
export class Trail {
  readonly mesh: THREE.InstancedMesh;
  /** 0 hides them, 1 lets the light find them. */
  readonly shown = { value: 0 };

  constructor(pipe: Pipeline, route: P2[]) {
    const m: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
    let left = 0, k = 0;
    for (let i = 1; i < route.length; i++) {
      const [ax, az] = route[i - 1], [bx, bz] = route[i], long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long;
      for (; left < long; left += STEP) {
        const s = k++ % 2 ? 0.15 : -0.15, w = Math.sin(k * 0.45) * 0.18, x = ax + dx * left + dz * (s + w), z = az + dz * left - dx * (s + w), e = 0.25;
        n.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
        q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(dx, dz)));
        m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, heightAt(x, z) + 0.05, z), q, new THREE.Vector3(1, 1, 1)));
      }
      left -= long;
    }
    const dark = additive(pipe,
      /* glsl */ `uniform vec3 uHero; varying vec2 vQ; varying float vK; void main(){ vQ=uv*2.0-1.0; vec4 p=modelMatrix*instanceMatrix*vec4(position,1.0);
        vec3 c=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz; vK=smoothstep(11.0,4.0,length(c.xz-uHero.xz)); gl_Position=projectionMatrix*viewMatrix*p; }`,
      /* glsl */ `uniform float uShown; varying vec2 vQ; varying float vK; void main(){
        vec2 s=(vQ-vec2(0.0,0.28))/vec2(0.72,0.58), h=(vQ-vec2(0.0,-0.62))/vec2(0.54,0.30);
        float k=max(smoothstep(1.0,0.55,length(s)),smoothstep(1.0,0.55,length(h)));
        gl_FragColor=vec4(mix(vec3(1.0),vec3(0.24,0.13,0.09),k*vK*uShown*softDepth(0.02)),1.0); }`, { uHero: U.uHero, uShown: this.shown });
    // pressed into the sand, so they darken what is there
    dark.blendSrc = THREE.ZeroFactor; dark.blendDst = THREE.SrcColorFactor;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26, 0.50).rotateX(-Math.PI / 2), dark, m.length);
    m.forEach((v, i) => this.mesh.setMatrixAt(i, v));
    this.mesh.frustumCulled = false;
  }

  update(dt: number, on: boolean) {
    this.shown.value += ((on ? 1 : 0) - this.shown.value) * (1 - Math.exp(-2 * dt));
    this.mesh.visible = this.shown.value > 0.01;
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
