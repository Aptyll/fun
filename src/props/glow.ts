import * as THREE from 'three';
import { additive } from '../world/fx';
import type { Pipeline } from '../render/pipeline';

export const enum Shine { Halo, Shaft, Seal, Pool, Beam }
export interface Light { kind: Shine; at: THREE.Vector3; color: THREE.Color; size: number; power: number; /** Where a beam ends. */ to?: THREE.Vector3 }

const ROOM = 48;

/** Light that props give off: halos, the fan out of an opening chest, seals on the ground, warm pools under lanterns. One draw call. */
export class PropGlow {
  readonly mesh: THREE.Mesh;
  private lights: Light[] = [];
  private geo = new THREE.InstancedBufferGeometry();
  private at = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private col = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private to = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;

  constructor(pipe: Pipeline) {
    const q = new THREE.PlaneGeometry(2, 2);
    this.geo.index = q.index;
    this.geo.setAttribute('position', q.getAttribute('position'));
    this.geo.setAttribute('aAt', this.at);
    this.geo.setAttribute('aCol', this.col);
    this.geo.setAttribute('aTo', this.to);
    this.mesh = new THREE.Mesh(this.geo, additive(pipe, /* glsl */ `
      attribute vec4 aAt, aCol; attribute vec3 aTo; varying vec2 vUv; varying vec3 vC; flat varying int vK; varying float vSeed;
      void main(){
        vK = int(aCol.w + 0.5); vUv = position.xy; vC = aCol.rgb; float s = aAt.w; vSeed = fract(aAt.x*0.37 + aAt.z*0.71);
        if (vK == ${Shine.Beam}) { // a ribbon along the line that turns to face the camera
          vec3 a = aAt.xyz, d = aTo - a, c = mix(a, aTo, position.y*0.5+0.5); vec3 side = normalize(cross(d, cameraPosition - c));
          vSeed = length(d); gl_Position = projectionMatrix*viewMatrix*vec4(c + side*position.x*s, 1.0); return;
        }
        if (vK >= ${Shine.Seal}) { gl_Position = projectionMatrix*viewMatrix*vec4(aAt.xyz + vec3(position.x, 0.0, -position.y)*s, 1.0); return; }
        vec4 p = viewMatrix*vec4(aAt.xyz, 1.0);
        if (vK == ${Shine.Shaft}) { p = viewMatrix*vec4(aAt.xyz + vec3(position.x*s*0.8, (position.y*0.5+0.5)*s*1.5, 0.0), 1.0); }
        else p.xy += position.xy*s;
        p.xyz += normalize(-p.xyz)*0.35;
        gl_Position = projectionMatrix*p;
      }`, /* glsl */ `
      varying vec2 vUv; varying vec3 vC; flat varying int vK; varying float vSeed;
      float ring(float r, float c, float w){ return smoothstep(w, 0.0, abs(r-c)); }
      void main(){
        float r = length(vUv), v = 0.0;
        if (vK == ${Shine.Halo}) v = pow(max(0.0, 1.0-r), 2.4)*1.1 + exp(-r*r*40.0)*0.6;
        else if (vK == ${Shine.Beam}) {
          float x = abs(vUv.x), y = (vUv.y*0.5+0.5)*vSeed, dust = texture2D(uNoise, vec2(y*0.11 - uTime*0.05, vUv.x*0.12 + uTime*0.02)).r;
          v = exp(-x*x*70.0)*1.5 + pow(1.0-x, 2.5)*(0.25 + 0.75*smoothstep(0.35, 0.75, dust))*0.7;
        }
        else if (vK == ${Shine.Pool}) v = pow(max(0.0, 1.0-r*r), 2.0)*0.55;
        else if (vK == ${Shine.Shaft}) {
          float y = vUv.y*0.5+0.5, wide = mix(0.42, 0.95, y), x = vUv.x/wide;
          float rays = 0.55 + 0.75*smoothstep(0.35, 0.75, texture2D(uNoise, vec2(x*0.22 + vSeed, uTime*0.05)).r);
          v = smoothstep(1.0, 0.1, abs(x))*pow(1.0-y, 1.5)*smoothstep(0.0, 0.05, y)*rays*1.3;
        } else {
          float a = atan(vUv.y, vUv.x)/6.28318;
          v = ring(r, 0.90, 0.03)*step(fract(a*6.0 + uTime*0.05), 0.72) + ring(r, 0.80, 0.015)*0.7 + ring(r, 0.70, 0.03)*step(fract(a*12.0 - uTime*0.07), 0.5)*0.8 + pow(max(0.0, 1.0-r), 1.5)*0.35;
          v *= 0.8 + 0.2*sin(uTime*2.4 + vSeed*6.0);
        }
        gl_FragColor = vec4(vC*v*softDepth(vK >= ${Shine.Seal} ? 0.10 : 0.3), 1.0);
      }`));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  add(kind: Shine, at: THREE.Vector3, color: THREE.Color, size: number, power = 0): Light {
    const l = { kind, at: at.clone(), color, size, power };
    this.lights.push(l);
    return l;
  }

  /** Takes a light away again. */
  drop(l: Light) { const i = this.lights.indexOf(l); if (i >= 0) this.lights.splice(i, 1); }

  update() {
    let n = 0;
    for (const l of this.lights) {
      if (l.power < 0.004 || n >= ROOM) continue;
      this.at.setXYZW(n, l.at.x, l.at.y, l.at.z, l.size);
      if (l.to) this.to.setXYZ(n, l.to.x, l.to.y, l.to.z);
      this.col.setXYZW(n++, l.color.r * l.power, l.color.g * l.power, l.color.b * l.power, l.kind);
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    this.at.needsUpdate = this.col.needsUpdate = this.to.needsUpdate = n > 0;
  }

  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
