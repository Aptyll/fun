// Draws one lantern owlet: a single mesh that the graphics card bends. A pet is made from three plain values (PetLook), so anybody can have one.
import * as THREE from 'three';
import { patch } from '../render/material';
import { TOOLS } from '../wildlife/rigs';
import { GROWTH, petBody } from './body';
import type { PetLook } from './plan';

/** Everything that can move. Angles in radians. */
export class Pose {
  /** Angle of the wing beat, 0 folded to 1 spread, and how hard it beats. */ beat = 0; open = 0; effort = 0;
  /** Head turned to the left, tipped down, and laid on one side. */ look = 0; nod = 0; cock = 0;
  /** Body leaning forward. Below 0 it leans back and shows its glass. */ lean = 0;
  /** Tail swept to one side by a turn, and streaming out behind at speed. */ sweep = 0; stream = 0;
  /** Eyes: 0 open, 1 closed. */ shut = 0;
  /** Taller above 0, flatter below, as it breathes, lands and swallows. */ stretch = 0;
  /** Brightness of the glass. */ glow = 1;
}

const RIG = TOOLS + /* glsl */ `
attribute vec3 aSurf; varying vec3 vSurf; uniform vec4 uPA, uPB, uPC; uniform float uPSize;
void roll(inout vec3 p, inout vec3 n, float y, float a){ float s = sin(a), c = cos(a); vec2 q = vec2(p.x, p.y - y); p.xy = vec2(c*q.x - s*q.y, y + s*q.x + c*q.y); n.xy = vec2(c*n.x - s*n.y, s*n.x + c*n.y); }
void pose(inout vec3 p, inout vec3 n){ // uPA: beat, open, effort, look. uPB: nod, lean, cock, sweep. uPC: stream, shut, stretch, glow
  float part = aJoint.x, w = aJoint.y, open = uPA.y, S = uPSize;
  vec2 hang = vec2(sin(uTime*2.3 + p.x*5.0/S - w*2.2), sin(uTime*3.1 + p.x*3.0/S - w*2.8))*aSurf.z*S*(0.012 + 0.03*uPC.x);
  if (part == 4.0) {
    float x = aJoint.z; vec3 q = vec3((p.x*x), p.y, p.z) - vec3(0.17*S, aPivot.x, aPivot.y), m = vec3(n.x*x, n.y, n.z);
    // folded, the wing hangs along the side with its tip towards the tail
    vec3 dx = normalize(vec3(0.20, -0.62, -0.62)), dy = normalize(vec3(1.0, 0.25, 0.05)); dy = normalize(dy - dx*dot(dx, dy)); vec3 dz = cross(dx, dy);
    vec3 shut = vec3(0.235*S, aPivot.x + 0.02*S, aPivot.y) + dx*q.x*0.86 + dy*q.y + dz*q.z*0.62, shutN = dx*m.x + dy*m.y + dz*m.z;
    float a = sin(uPA.x)*0.92*uPA.z + 0.20, b = sin(uPA.x - 0.95)*1.05*uPA.z*w, t = a + b*0.55, c = cos(t), s = sin(t);
    vec3 wide = vec3(0.17*S + q.x*cos(a + b*0.35) - q.y*s, aPivot.x + q.x*sin(a + b*0.35) + q.y*c, aPivot.y + q.z - q.x*0.12*max(0.0, cos(uPA.x))*uPA.z), wideN = vec3(c*m.x - s*m.y, s*m.x + c*m.y, m.z);
    p = mix(shut, wide, open); n = mix(shutN, wideN, open); p.x *= x; n.x *= x; p.y += hang.y;
  } else if (part == 1.0) {
    p.y = mix(p.y, aPivot.x + (p.y - aPivot.x)*0.35, open); p.z -= open*0.12*S;
  } else if (part == 2.0 || part == 5.0) {
    if (part == 5.0) { float k = 1.0 - 0.88*uPC.y; p.y = aPivot.x + (p.y - aPivot.x)*k - 0.02*S*uPC.y; }
    float py = 0.58*S; p.xz += hang.x*vec2(1.0, 0.6); p.y += hang.y*0.4;
    roll(p, n, py, uPB.z); tip(p, n, vec2(py, 0.0), uPB.x); yaw(p, n, 0.0, uPA.w);
  } else if (part == 3.0) {
    p.x += hang.x*1.6; p.y += hang.y*1.4;
    tip(p, n, aPivot, (0.16 - 0.40*uPC.x)*-w); yaw(p, n, aPivot.y, uPB.w*(0.4 + 0.6*w));
  } else p.xz += hang.xy*0.6;
  float up = p.y/S; p.y *= 1.0 + uPC.z; p.xz *= 1.0 - uPC.z*0.6*smoothstep(1.1, 0.3, up);
  tip(p, n, vec2(0.34*S, 0.0), uPB.y);
}`;

type Uniforms = Record<'uPA' | 'uPB' | 'uPC' | 'uPSize', THREE.IUniform>;
/** Puts a figure's own numbers into a patched material. */
function withPose<T extends THREE.Material>(m: T, own: Uniforms): T {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, own); before.call(m, s, r); };
  return m;
}

const paint = (own: Uniforms) => withPose(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), {
  rim: 0.6, lit: 0.62, vertexHead: RIG,
  vertexBody: 'vFur = position/uPSize; vSurf = aSurf; vec3 bent = objectNormal; pose(transformed, bent); vNormal = normalize(normalMatrix*bent);',
  fragHead: 'varying vec3 vSurf; varying vec3 vFur; uniform vec4 uPC;',
  // short brushed strokes, except on glass and brass
  color: 'float soft_ = (1.0 - vSurf.y)*(1.0 - min(1.0, vSurf.x*4.0)); diffuseColor.rgb *= mix(1.0, 0.76 + 0.28*texture2D(uNoise, vec2(vFur.x*1.6 + vFur.z*0.9, vFur.y*0.42)).r + 0.22*texture2D(uNoise, vec2(vFur.x*0.7 - vFur.z*0.8, vFur.y*0.3)).g, soft_); diffuseColor.rgb *= mix(1.0, 0.72 + 0.5*texture2D(uNoise, vFur.xy*0.8 + vFur.z).g, vSurf.y);',
  surface: 'metalnessFactor = vSurf.y*0.55; roughnessFactor = mix(mix(roughnessFactor, 0.34, vSurf.y), 0.16, step(0.9, vSurf.x));',
  // light inside the glass: strongest where one looks straight through, with a small flame low in the middle
  late: 'if (vSurf.x > 0.0) { float thru = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), sway = 0.92 + 0.08*sin(uTime*7.0 + sin(uTime*3.1)*2.0), high = vFur.y - 0.24; float fl = step(0.9, vSurf.x)*exp(-vFur.x*vFur.x*70.0*(1.0 + max(high, 0.0)*7.0) - high*high*(high > 0.0 ? 26.0 : 90.0)); outgoingLight = mix(outgoingLight, outgoingLight*0.45, step(0.9, vSurf.x)) + (diffuseColor.rgb*(0.16 + 0.85*thru*thru*thru) + vec3(1.0, 0.72, 0.34)*fl*0.85*thru)*vSurf.x*uPC.w*sway; }',
}), own);

function shade(own: Uniforms) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;\n${RIG}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 bent = vec3(0.0, 1.0, 0.0); pose(transformed, bent);');
    s.uniforms.uTime = { value: 0 };
  };
  m.customProgramCacheKey = () => 'pet';
  return withPose(m, own);
}

export class PetFigure {
  readonly root = new THREE.Group();
  readonly pose = new Pose();
  look: PetLook;
  private mesh: THREE.Mesh;
  private own: Uniforms = { uPA: { value: new THREE.Vector4() }, uPB: { value: new THREE.Vector4() }, uPC: { value: new THREE.Vector4() }, uPSize: { value: 1 } };

  constructor(look: PetLook, grey = false) {
    this.look = { ...look };
    const mesh = this.mesh = new THREE.Mesh(petBody(look, grey), paint(this.own));
    mesh.customDepthMaterial = shade(this.own);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false; // it is nearly always in view, and its wings reach beyond the shape as built
    this.root.add(mesh);
    this.size();
  }

  /** Metres from its feet to the top of its head. */
  tall = 0;
  private size() { this.mesh.geometry.computeBoundingBox(); this.tall = this.own.uPSize.value = GROWTH[this.look.stage].size; }

  /** Becomes another one: older, or shaped by other food. */
  become(look: PetLook) {
    if (look.stage === this.look.stage && look.shape === this.look.shape && look.tint === this.look.tint) return;
    this.look = { ...look };
    this.mesh.geometry.dispose();
    this.mesh.geometry = petBody(look);
    this.size();
  }

  /** Hands the pose to the graphics card. Call once a frame when it is in view. */
  update() {
    const { pose: p, own } = this;
    own.uPA.value.set(p.beat, p.open, p.effort, p.look);
    own.uPB.value.set(p.nod, p.lean, p.cock, p.sweep);
    own.uPC.value.set(p.stream, p.shut, p.stretch, p.glow);
  }

  dispose() { this.root.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.customDepthMaterial?.dispose(); }
}
