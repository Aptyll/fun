import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';

const MAX = 4, LIFE = 0.6;

/** Wind you can see: pale streaks that race outward through a fan just above the ground. */
export class Gusts {
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4) as THREE.InstancedBufferAttribute; // place, heading
  private size = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4).fill(-99), 4) as THREE.InstancedBufferAttribute; // start, reach, half the opening
  private geo = new THREE.InstancedBufferGeometry();
  private mesh: THREE.Mesh;
  private next = 0; private until = -1;

  constructor(pipe: Pipeline, glow: THREE.Object3D) {
    const g = new THREE.PlaneGeometry(1, 1, 16, 12); // x: across the fan, y: outward
    this.geo.index = g.index;
    this.geo.setAttribute('position', g.getAttribute('position'));
    this.geo.setAttribute('aAt', this.at); this.geo.setAttribute('aSize', this.size);
    this.geo.instanceCount = MAX;
    const m = additive(pipe, /* glsl */ `attribute vec4 aAt, aSize; uniform float uTime; varying vec2 vQ; varying float vK;
      void main(){ vK = (uTime-aSize.x)/${LIFE.toFixed(2)}; vQ = vec2(position.x*2.0, position.y+0.5); float a = aAt.w + vQ.x*aSize.z, r = vQ.y*aSize.y;
        vec3 p = aAt.xyz + vec3(sin(a)*r, 0.35 + 0.55*vQ.y*(1.0-vQ.x*vQ.x), cos(a)*r); gl_Position = vK < 0.0 || vK > 1.0 ? vec4(2.0,2.0,2.0,1.0) : projectionMatrix*viewMatrix*vec4(p,1.0); }`,
      /* glsl */ `varying vec2 vQ; varying float vK; void main(){ float front = smoothstep(0.0,0.55,vK)*1.25, tail = smoothstep(0.25,1.0,vK);
        float n = texture2D(uNoise, vec2(vQ.x*0.55, vQ.y*0.10-uTime*0.75)).r, f = texture2D(uNoise, vec2(vQ.x*1.7+0.3, vQ.y*0.16-uTime*1.1)).g;
        float a = smoothstep(0.46,0.72,n*0.6+f*0.4)*smoothstep(front, front-0.22, vQ.y)*smoothstep(tail-0.15, tail+0.25, vQ.y)*smoothstep(1.0,0.75,abs(vQ.x))*smoothstep(1.0,0.85,vQ.y)*smoothstep(0.0,0.12,vQ.y)*softDepth(0.2);
        gl_FragColor = vec4(vec3(1.0,0.93,0.82)*a*0.75, a*0.55); }`);
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2;
    glow.add(this.mesh);
  }

  blow(at: THREE.Vector3, heading: number, reach: number, arc: number) {
    const i = this.next++ % MAX, t = U.uTime.value;
    this.at.setXYZW(i, at.x, at.y, at.z, heading); this.size.setXYZW(i, t, reach, arc, 0);
    this.at.needsUpdate = this.size.needsUpdate = true;
    this.until = t + LIFE;
  }

  update(t: number) { this.mesh.visible = t < this.until; }
}
