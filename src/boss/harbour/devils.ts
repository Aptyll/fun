import type { Prey } from '../../game/combat';
import * as THREE from 'three';
import type { Pipeline } from '../../render/pipeline';
import { additive } from '../../world/fx';

/** A small whirlwind of sand that wanders outward. */
export interface Devil { at: THREE.Vector3; from: THREE.Vector3; angle: number; turn: number; age: number; life: number; /** Until what age it spares whom it has just struck. */ hit: Map<Prey, number>; /** 0 to 1, how grown it is. It only hurts when grown. */ k: number }
const MOST = 8;

/** Draws the whirlwinds: one draw call, only while there are any. */
export class Devils {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;

  constructor(pipe: Pipeline) {
    const tube = new THREE.CylinderGeometry(1, 1, 1, 26, 9, true).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry();
    g.index = tube.index;
    g.setAttribute('position', tube.getAttribute('position')); g.setAttribute('uv', tube.getAttribute('uv'));
    g.setAttribute('aAt', this.at);
    const m = additive(pipe, /* glsl */ `attribute vec4 aAt; uniform float uTime; varying vec2 vUv; varying float vK, vEdge, vLit;
      void main(){
        float y = position.y, k = aAt.w, s = aAt.x*3.1 + aAt.z*1.7; vUv = uv; vK = k;
        float r = (0.20 + 0.80*pow(y, 1.6) + 0.10*exp(-y*14.0)*4.0)*mix(0.5, 1.0, k)*(1.0 + 0.10*sin(y*9.0 - uTime*7.0 + s));
        vec3 n = vec3(position.x, 0.0, position.z), p = aAt.xyz + n*r + vec3(sin(y*3.2 + uTime*2.6 + s)*0.26*y, y*2.7*k, cos(y*2.7 + uTime*2.1 + s)*0.26*y);
        vEdge = abs(dot(n, normalize(cameraPosition - p))); vLit = 0.72 + 0.28*n.x;
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
      }`, /* glsl */ `varying vec2 vUv; varying float vK, vEdge, vLit;
      void main(){
        float y = vUv.y, a = vUv.x;
        float n = texture2D(uNoise, vec2(a*2.0 + y*0.9 - uTime*0.9, y*0.16 - uTime*0.10)).r, f = texture2D(uNoise, vec2(a*4.0 + y*1.6 - uTime*1.7, y*0.4)).g;
        float band = 0.5 + 0.5*sin((a + y*1.7 - uTime*1.5)*6.2832*2.0), swirl = smoothstep(0.35, 0.75, n*0.60 + f*0.30 + band*0.22);
        float v = (0.74 + 0.26*swirl)*smoothstep(0.0, 0.30, vEdge)*smoothstep(1.0, 0.72, y + 0.25*(f - 0.5))*smoothstep(0.0, 0.03, y);
        v = clamp(v + exp(-y*8.0)*0.4*vEdge, 0.0, 0.96)*smoothstep(0.0, 0.8, vK)*softDepth(0.25);
        vec3 c = mix(vec3(0.50, 0.19, 0.10), vec3(1.45, 0.86, 0.50), swirl)*vLit + vec3(1.0, 0.10, 0.45)*exp(-y*4.5)*0.7; // red desert sand, pink where it touches the ground
        gl_FragColor = vec4(c*v, v);
      }`);
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false;
    g.instanceCount = 0;
  }

  update(list: Devil[]) {
    const n = Math.min(MOST, list.length);
    this.mesh.visible = n > 0;
    for (let i = 0; i < n; i++) { const d = list[i]; this.at.setXYZW(i, d.at.x, d.at.y, d.at.z, d.k); }
    if (n) { this.mesh.geometry.instanceCount = n; this.at.needsUpdate = true; }
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
