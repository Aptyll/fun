import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { U } from '../render/material';
import { additive } from '../world/fx';

interface Wave { mesh: THREE.Mesh; at: THREE.Vector4; tone: THREE.Color; born: number; speed: number; reach: number }

/** Rings of light that run out over the ground and up whatever stands on it: the sound of a bell, or water let go. */
export class Echo {
  readonly group = new THREE.Group();
  private waves: Wave[] = [];
  private next = 0;

  constructor(pipe: Pipeline) {
    const plane = new THREE.PlaneGeometry(2, 2);
    for (let i = 0; i < 3; i++) {
      const at = new THREE.Vector4(), tone = new THREE.Color();
      const mesh = new THREE.Mesh(plane, additive(pipe,
        /* glsl */ `varying vec3 vRay; void main(){ gl_Position=vec4(position.xy,0.5,1.0); vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.0,1.0); vRay=mat3(inverse(viewMatrix))*(v.xyz/-v.z); }`,
        /* glsl */ `varying vec3 vRay; uniform vec4 uAt; uniform vec3 uTone;
          void main(){
            float z=viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r); vec3 p=cameraPosition+vRay*z;
            if (p.y<-3.0) discard;
            float r=length(p.xz-uAt.xy)+(texture2D(uNoise,p.xz*0.05).r-0.5)*1.4-p.y*0.25, d=uAt.z-r;
            float front=exp(-d*d*(d>0.0?0.9:9.0)), tail=step(0.0,d)*exp(-d*0.30)*(0.5+0.5*cos(d*1.9))*0.35;
            gl_FragColor=vec4(uTone*(front+tail)*uAt.w,1.0);
          }`, { uAt: { value: at }, uTone: { value: tone } }));
      mesh.frustumCulled = mesh.visible = false;
      this.waves.push({ mesh, at, tone, born: -99, speed: 1, reach: 1 });
      this.group.add(mesh);
    }
  }

  send(at: THREE.Vector3, tone: THREE.Color, o: { speed?: number; reach?: number } = {}) {
    const w = this.waves[this.next = (this.next + 1) % this.waves.length];
    w.at.x = at.x; w.at.y = at.z;
    w.tone.copy(tone);
    w.born = U.uTime.value; w.speed = o.speed ?? 13; w.reach = o.reach ?? 34;
  }

  update(t: number) {
    for (const w of this.waves) {
      const r = (t - w.born) * w.speed, k = r / w.reach;
      w.mesh.visible = k >= 0 && k < 1;
      w.at.z = r; w.at.w = (1 - k) ** 1.5 * Math.min(1, r / 1.5);
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.waves[0].mesh.geometry.dispose();
    for (const w of this.waves) (w.mesh.material as THREE.Material).dispose();
  }
}
