// Draws many animals of one kind in a single call. Each animal is a matrix plus eight numbers of pose; the graphics card bends the body.
import * as THREE from 'three';
import { patch } from '../render/material';

export const TOOLS = /* glsl */ `
varying vec3 vFur;
attribute vec3 aJoint; attribute vec2 aPivot, aShoulder; attribute vec4 iA, iB;
void tip(inout vec3 p, inout vec3 n, vec2 at, float a){ // positive leans forward and down
  float s = sin(a), c = cos(a); vec2 q = p.yz - at;
  p.yz = at + vec2(c*q.x - s*q.y, s*q.x + c*q.y); n.yz = vec2(c*n.y - s*n.z, s*n.y + c*n.z);
}
void yaw(inout vec3 p, inout vec3 n, float z, float a){
  float s = sin(a), c = cos(a); vec2 q = vec2(p.x, p.z - z);
  p.xz = vec2(c*q.x + s*q.y, z - s*q.x + c*q.y); n.xz = vec2(c*n.x + s*n.z, -s*n.x + c*n.z);
}`;

/** iA: stride angle, how much it is moving, walk to gallop, head turn. iB: head down, sitting, tail sway, breath. */
const BEAST = TOOLS + /* glsl */ `
void pose(inout vec3 p, inout vec3 n){
  float part = aJoint.x, w = aJoint.y, hind = step(1.5, aJoint.z), odd = mod(aJoint.z, 2.0), sit = iB.y;
  if (part == 1.0) {
    float ph = iA.x + mix(3.1416*abs(hind - odd), hind*2.6 + odd*0.5, iA.z);
    p.y = mix(p.y, aPivot.x - (aPivot.x - p.y)*0.22, sit*hind); p.z += sit*hind*w*aPivot.x*0.25;
    tip(p, n, aPivot, -sin(ph)*mix(0.42, 0.80, iA.z)*iA.y*min(1.0, w*2.2));
    p.y += max(0.0, cos(ph))*w*w*aPivot.x*0.24*iA.y;
  } else if (part == 2.0) {
    tip(p, n, aPivot, iB.x*w); yaw(p, n, aPivot.y, iA.w*w);
  } else if (part == 3.0) {
    tip(p, n, aPivot, (iA.y*iA.z*-0.35 + sit*0.25)*w); yaw(p, n, aPivot.y, iB.z*w);
  } else p.x *= 1.0 + 0.035*iB.w;
  if (part != 1.0 || hind > 0.5) tip(p, n, aShoulder, -0.62*sit);
  tip(p, n, vec2(aShoulder.x, 0.0), sin(iA.x + 0.6)*0.17*iA.y*iA.z);
  p.y = max(p.y, 0.012);
}`;

/** iA: wing beat angle, wings open, beat strength, head turn. iB: head down, body lean, spare, spare. */
const BIRD = TOOLS + /* glsl */ `
void pose(inout vec3 p, inout vec3 n){
  float part = aJoint.x, w = aJoint.y, open = iA.y;
  if (part == 4.0) {
    float x = abs(p.x), sh = 0.045, span = max(0.0, x - sh), back = p.z - aPivot.y;
    // folded: the wing lies along the flank, tip toward the tail
    vec3 shut = vec3(sh + 0.034 + 0.004*w - back*0.05, aPivot.x + 0.008 - 0.034*w + back*0.55, aPivot.y + 0.03 - span*0.72 + back*0.30);
    float a = sin(iA.x)*0.95*iA.z + 0.12, b = a + sin(iA.x - 0.9)*0.75*iA.z, inner = min(span, 0.13), outer = span - inner;
    vec3 wide = vec3(sh + inner*cos(a) + outer*cos(b), aPivot.x + inner*sin(a) + outer*sin(b) + (p.y - aPivot.x), p.z);
    p = mix(shut, wide, open); p.x *= aJoint.z;
    n = normalize(mix(vec3(aJoint.z*0.8, 0.6, 0.0)*sign(n.y + 0.001), vec3(-aJoint.z*sin(mix(a, b, w))*n.y, n.y*cos(a), n.z), open));
  } else if (part == 1.0) {
    p.y = mix(p.y, aPivot.x + (p.y - aPivot.x)*0.15, open); p.z -= open*0.03;
  } else if (part == 2.0) {
    tip(p, n, aPivot, iB.x*w); yaw(p, n, aPivot.y, iA.w*w);
  } else if (part == 3.0) p.x *= 1.0 + open*w*1.3;
  if (part != 1.0 || open > 0.5) tip(p, n, vec2(0.10, 0.0), iB.y);
}`;

const NEW_NORMAL = /* glsl */ `vFur = position; vec3 bent = objectNormal; pose(transformed, bent); vNormal = normalize(normalMatrix*mat3(instanceMatrix)*bent);`;

function shadowOf(rig: string) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${rig}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 bent = vec3(0.0, 1.0, 0.0); pose(transformed, bent);');
  };
  m.customProgramCacheKey = () => rig;
  return m;
}

const RIGS = { beast: BEAST, bird: BIRD };

/** All animals of one kind. Write poses between begin() and end(); only those written are drawn. */
export class Herd {
  readonly mesh: THREE.InstancedMesh;
  private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute;
  private n = 0;

  constructor(geo: THREE.BufferGeometry, rig: keyof typeof RIGS, max: number) {
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iA', this.a); geo.setAttribute('iB', this.b);
    const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), {
      rim: 0.55, lit: rig === 'bird' ? 0.5 : 0.36, vertexHead: RIGS[rig], vertexBody: NEW_NORMAL, fragHead: 'varying vec3 vFur;',
      // short brushed strokes along the body, fixed to the animal
      color: 'diffuseColor.rgb *= 0.74 + 0.30*texture2D(uNoise, vec2(vFur.x*5.0 + vFur.y*4.0, vFur.z*1.1)).r + 0.26*texture2D(uNoise, vec2(vFur.x*2.1 - vFur.y*2.4, vFur.z*0.9)).g;',
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.customDepthMaterial = shadowOf(RIGS[rig]);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false; // only near ones are written, so there is little to cull
    this.mesh.count = 0;
  }

  begin() { this.n = 0; }
  add(m: THREE.Matrix4, a: [number, number, number, number], b: [number, number, number, number]) {
    this.mesh.setMatrixAt(this.n, m);
    this.a.set(a, this.n * 4); this.b.set(b, this.n * 4);
    this.n++;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
