import * as THREE from 'three';
import { Marks } from '../world/marks';
import type { Enemy } from './enemy';

const MAX = 32;

/** A thin health bar over each enemy that has been hurt, gone when it falls or recovers. See docs/HUD.md. */
export class Bars {
  private geo = new THREE.InstancedBufferGeometry();
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); // top of the enemy, width
  private fill = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage); // health now, health a moment ago
  private mesh: THREE.Mesh;
  private late = new WeakMap<Enemy, number>();

  private marks: Marks;

  constructor(scene: THREE.Object3D) {
    this.marks = new Marks(scene);
    const q = new THREE.PlaneGeometry(1, 1);
    this.geo.index = q.index;
    this.geo.setAttribute('position', q.getAttribute('position'));
    this.geo.setAttribute('aAt', this.at);
    this.geo.setAttribute('aFill', this.fill);
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `attribute vec4 aAt; attribute vec2 aFill; varying vec2 vQ, vF; varying float vW; void main(){ vQ = position.xy+0.5; vF = aFill; vW = aAt.w;
        vec4 v = viewMatrix*vec4(aAt.xyz,1.0); v.xy += position.xy*vec2(aAt.w, 0.115); gl_Position = projectionMatrix*v; }`,
      fragmentShader: /* glsl */ `varying vec2 vQ, vF; varying float vW; void main(){
        vec2 e = min(vQ, 1.0-vQ)*vec2(vW, 0.115); float in_ = step(0.024, min(e.x,e.y)), x = (vQ.x*vW-0.024)/(vW-0.048);
        vec3 c = mix(vec3(0.030,0.018,0.034), x < vF.x ? vec3(1.0,0.16,0.36)*(0.75+0.5*vQ.y) : x < vF.y ? vec3(1.0,0.80,0.62) : vec3(0.075,0.045,0.075), in_);
        gl_FragColor = vec4(c, 0.55+0.40*in_); }`,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(dt: number, crowd: readonly Enemy[]) {
    let n = 0;
    this.marks.clear();
    for (const e of crowd) {
      const r = e.health.ratio, late = Math.max(r, (this.late.get(e) ?? r) - dt * 0.7);
      this.late.set(e, late);
      if (e.hunting) this.marks.add('arrow', e.pos.x, e.pos.y + e.height + (r < 1 ? 0.68 : 0.5), e.pos.z, e.elite ? 2 : 1);
      if (r >= 1 || r <= 0 || n === MAX) continue;
      this.at.setXYZW(n, e.pos.x, e.pos.y + e.height + 0.5, e.pos.z, e.elite ? 1.7 : 0.75 + e.radius * 0.45);
      this.fill.setXY(n++, r, late);
    }
    this.at.needsUpdate = this.fill.needsUpdate = n > 0;
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    this.marks.show();
  }
}
