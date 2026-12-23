import * as THREE from 'three';
import { Marks } from '../world/marks';
import type { Enemy } from './enemy';

const MAX = 32;

/** A thin health bar over each enemy that has been hurt, gone when it falls or recovers. Below it, for the big ones, a gold line: how close their balance is to breaking. See docs/HUD.md. */
export class Bars {
  private geo = new THREE.InstancedBufferGeometry();
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); // top of the enemy, width
  private fill = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); // health now, health a moment ago, balance worn off (below 0: none), whether it stands open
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
      vertexShader: /* glsl */ `attribute vec4 aAt; attribute vec4 aFill; varying vec2 vQ; varying vec4 vF; varying float vW; void main(){ vQ = vec2(position.x+0.5, 0.115-(0.5-position.y)*0.177); vF = aFill; vW = aAt.w;
        vec4 v = viewMatrix*vec4(aAt.xyz,1.0); v.xy += vec2(position.x*aAt.w, vQ.y-0.0575); gl_Position = projectionMatrix*v; }`,
      fragmentShader: /* glsl */ `varying vec2 vQ; varying vec4 vF; varying float vW; void main(){
        if (vQ.y < 0.0) { // the gold line, a little shorter than the bar
          float y = -vQ.y-0.008, x = (vQ.x*vW-0.05)/(vW-0.1);
          if (vF.z < 0.0 || y < 0.0 || x < 0.0 || x > 1.0) discard;
          vec3 g = x < vF.z ? mix(mix(vec3(0.80,0.40,0.06), vec3(1.0,0.62,0.12), smoothstep(0.5, 0.9, vF.z)), vec3(1.0,0.84,0.42), vF.w) : vec3(0.050,0.032,0.045);
          gl_FragColor = vec4(g, x < vF.z ? 0.98 : 0.6); return;
        }
        vec2 e = vec2(min(vQ.x, 1.0-vQ.x)*vW, min(vQ.y, 0.115-vQ.y)); float in_ = step(0.024, min(e.x,e.y)), x = (vQ.x*vW-0.024)/(vW-0.048);
        vec3 c = mix(vec3(0.030,0.018,0.034), x < vF.x ? vec3(1.0,0.16,0.36)*(0.75+0.5*vQ.y/0.115) : x < vF.y ? vec3(1.0,0.80,0.62) : vec3(0.075,0.045,0.075), in_);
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
      const b = e.balance;
      this.fill.setXYZW(n++, r, late, b && b.ratio > 0.01 ? b.ratio : -1, b?.open ? 1 : 0);
    }
    this.at.needsUpdate = this.fill.needsUpdate = n > 0;
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    this.marks.show();
  }
}
