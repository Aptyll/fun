import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';

/** Water let go: a white tongue that shoots out over the ground and fans out as it slows. */
export class Rush {
  readonly mesh: THREE.Mesh;
  /** 0 is dry, 1 a steady run, more is a surge. */
  readonly flow = { value: 0 };

  /** Runs from `at` towards `heading` for `long` metres. */
  constructor(pipe: Pipeline, at: THREE.Vector3, heading: number, wide = 1.1, long = 3.4) {
    const g = new THREE.PlaneGeometry(2, 1, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5); // x across, z along
    this.mesh = new THREE.Mesh(g, additive(pipe,
      /* glsl */ `varying vec2 vQ; void main(){ vQ=vec2(position.x,position.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      /* glsl */ `varying vec2 vQ; uniform float uFlow; uniform vec2 uSize;
        void main(){
          float far=vQ.y, reach=0.55+0.45*min(uFlow,1.4), wide=mix(0.42,1.0,sqrt(far)), x=vQ.x/wide;
          vec2 p=vec2(vQ.x*uSize.x/sqrt(wide),far*uSize.y);
          float a=texture2D(uNoise,vec2(p.x*0.42,p.y*0.10-uTime*0.42)).r, b=texture2D(uNoise,vec2(p.x*0.9+0.3,p.y*0.22-uTime*0.60)).g;
          float foam=smoothstep(0.42,0.80,a*0.55+b*0.55+0.22*exp(-far*5.0)), sheet=0.16+0.10*b;
          float k=smoothstep(1.0,0.55,abs(x))*smoothstep(reach,reach*0.25,far)*smoothstep(0.0,0.03,far)*min(uFlow,1.0);
          gl_FragColor=vec4((vec3(0.75,1.05,1.20)*foam+vec3(0.10,0.34,0.42)*sheet)*k*softDepth(0.05),1.0);
        }`, { uFlow: this.flow, uSize: { value: new THREE.Vector2(wide, long) } }));
    this.mesh.position.copy(at);
    this.mesh.rotation.y = heading;
    this.mesh.scale.set(wide, 1, long);
    this.mesh.frustumCulled = false;
  }

  update() { this.mesh.visible = this.flow.value > 0.01; }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
