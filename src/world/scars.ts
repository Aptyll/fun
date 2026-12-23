import * as THREE from 'three';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { PAINT, PAINT_GLSL } from './paint';

const MAX = 20;

/**
 * Marks a fight leaves on the ground: soot, and cracks that glow and cool. Like the warnings they are projected onto whatever the depth buffer
 * holds, so they lie over grass, rubble and paving. They sit under the warnings and under every other effect.
 */
export class Scars {
  private geo = new THREE.InstancedBufferGeometry();
  private at = row(); private look = row(); private tint = row(); // place+size; birth, life, turn, heat; colour+which drawing
  private mesh: THREE.Mesh;
  private next = 0; private until = -99;

  constructor(pipe: Pipeline, fx: THREE.Object3D) {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    this.geo.index = cube.index;
    this.geo.setAttribute('position', cube.getAttribute('position'));
    for (const [n, a] of Object.entries({ aAt: this.at, aLook: this.look, aTint: this.tint })) this.geo.setAttribute(n, a);
    this.geo.instanceCount = MAX;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      uniforms: { ...pipe.soft, uTime: U.uTime, uNoise: U.uNoise, uPaint: PAINT },
      vertexShader: /* glsl */ `attribute vec4 aAt, aLook, aTint; uniform float uTime; varying vec3 vView, vWorld; flat varying vec4 vAt, vLook, vTint;
        void main(){ vAt = aAt; vLook = aLook; vTint = aTint; float a = uTime - aLook.x;
          if (a < 0.0 || a >= aLook.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec4 w = vec4(aAt.xyz + position*vec3(2.0*aAt.w, 1.1, 2.0*aAt.w), 1.0), v = viewMatrix*w; vWorld = w.xyz - cameraPosition; vView = v.xyz; gl_Position = projectionMatrix*v; }`,
      fragmentShader: /* glsl */ `uniform sampler2D tDepth, uNoise; uniform vec2 uRes, uNF; uniform float uTime; varying vec3 vView, vWorld; flat varying vec4 vAt, vLook, vTint;
        ${PAINT_GLSL}
        void main(){
          float n = uNF.x, f = uNF.y, z = n*f/(f - texture2D(tDepth, gl_FragCoord.xy/uRes).r*(f-n));
          vec3 p = cameraPosition + vWorld*(z/-vView.z) - vAt.xyz;
          float low = smoothstep(-0.55, -0.35, p.y)*smoothstep(0.42, 0.16, p.y); if (low <= 0.0) discard;
          float a = uTime - vLook.x, k = a/vLook.y, s = sin(vLook.z), c = cos(vLook.z); vec2 q = mat2(c, s, -s, c)*p.xz/vAt.w; if (max(abs(q.x), abs(q.y)) >= 1.0) discard;
          vec2 uv = q*0.5 + 0.5; vec3 d = texture2D(uPaint, vec2((vTint.w + uv.x)*0.25, (1.0 - uv.y)*0.25)).rgb; // the lowest quarter of the atlas, two drawings
          float grain = texture2D(uNoise, p.xz*0.9 + vLook.z).r, r = length(q);
          // the cracks open outward at once, then cool from their tips inward
          float heat = d.r*vLook.w*smoothstep(r - 0.15, r + 0.05, a*7.0)*exp(-a*(0.9 + 1.5*r))*(0.75 + 0.5*grain);
          float soot = d.g*smoothstep(0.0, 0.08, a)*smoothstep(1.0, 0.55, k + (grain - 0.5)*0.5);
          float cut = d.r*smoothstep(r - 0.15, r + 0.05, a*7.0)*smoothstep(1.0, 0.6, k)*mix(0.42, 0.85, step(0.01, vLook.w)); // in cold stone only a hint: the crooked paving tells the rest
          vec3 ink = vec3(0.020, 0.012, 0.016);
          float cover = max(soot*mix(0.30, 0.62, step(0.01, vLook.w)), cut); // plain broken stone is dusty, not burnt
          vec3 lit = burn(heat, vTint.rgb);
          gl_FragColor = vec4((ink*cover + lit*smoothstep(0.02, 0.25, heat))*low, cover*low);
        }`,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.BackSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -4;
    this.mesh.visible = false;
    fx.add(this.mesh);
  }

  /** `heat` 0 leaves soot only, 1 fresh glowing cracks. */
  add(time: number, at: THREE.Vector3, radius: number, color: THREE.Color, turn: number, heat = 1, life = 4.5) {
    const i = this.next;
    this.next = (i + 1) % MAX;
    this.at.setXYZW(i, at.x, at.y, at.z, radius);
    this.look.setXYZW(i, time, life, turn * 6.283, heat);
    this.tint.setXYZW(i, color.r, color.g, color.b, turn < 0.5 ? 0 : 1);
    for (const a of [this.at, this.look, this.tint]) a.needsUpdate = true;
    this.until = Math.max(this.until, time + life);
  }

  update(time: number) { this.mesh.visible = time < this.until; }

  clear() { this.look.array.fill(-99); this.look.needsUpdate = true; this.until = -99; this.mesh.visible = false; }
}

function row() { return new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; }
