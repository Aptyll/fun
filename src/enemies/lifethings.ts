import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';
import { rng } from '../world/layout';

// The few things enemies busy themselves with while nobody is near (see lives.ts). Small, made here, and shared by all who need one.

const C = (h: string) => new THREE.Color(h);
/** One colour for a whole piece, and nothing but place and normal besides, so that pieces can be welded. */
function dyed(g: THREE.BufferGeometry, c: THREE.Color) {
  const G = g.index ? g.toNonIndexed() : g, n = G.getAttribute('position').count, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(out, i * 3);
  G.setAttribute('color', new THREE.BufferAttribute(out, 3));
  G.deleteAttribute('uv');
  return G;
}
const weld = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts); g.computeVertexNormals(); return g; };

/** A cog wheel standing upright, `r` metres from its middle to the tips of its teeth. */
function cog(r: number, teeth: number, thick: number) {
  const s = new THREE.Shape(), hole = new THREE.Path();
  for (let i = 0; i < teeth; i++) for (const [k, a] of [[0.76, 0], [0.76, 0.42], [1, 0.52], [1, 0.9]]) {
    const w = ((i + a) / teeth) * Math.PI * 2, x = Math.cos(w) * r * k, y = Math.sin(w) * r * k;
    if (i || a) s.lineTo(x, y); else s.moveTo(x, y);
  }
  hole.absarc(0, 0, r * 0.3, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -thick / 2);
}

/** Leaves laid in a ring, tips outward and a little up, with a hollow to lie in. */
function nest() {
  const r = rng(77), ring = new THREE.TorusGeometry(0.86, 0.2, 5, 16).rotateX(Math.PI / 2).scale(1, 0.95, 1).translate(0, 0.1, 0), parts: THREE.BufferGeometry[] = [dyed(ring, C('#9a4a1c')), dyed(new THREE.CircleGeometry(0.8, 12).rotateX(-Math.PI / 2).translate(0, 0.07, 0), C('#7a3a18'))], tones = ['#b5541c', '#d9882a', '#8e3b1a', '#e0a63c', '#a8481c'].map(C), M = new THREE.Matrix4(), E = new THREE.Euler();
  for (let i = 0; i < 64; i++) {
    const row = i % 3, a = (i / 64) * Math.PI * 2 * 3.05 + r() * 0.3, d = [0.98, 0.8, 0.64][row] + r() * 0.1, l = 0.36 + r() * 0.14, g = new THREE.BufferGeometry();
    // one leaf: two halves folded along the middle
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, l * 0.34, 0.05, l * 0.5, 0, 0, l, 0, 0, 0, 0, 0, l, -l * 0.34, 0.05, l * 0.5]), 3));
    g.computeVertexNormals();
    parts.push(dyed(g.applyMatrix4(M.makeRotationFromEuler(E.set(-0.25 - row * 0.28 - r() * 0.3, a + (r() - 0.5) * 1.1, 0, 'YXZ')).setPosition(Math.sin(a) * d, 0.12 + row * 0.08 + r() * 0.06, Math.cos(a) * d)), tones[Math.floor(r() * tones.length)]));
  }
  return weld(parts).scale(0.76, 0.7, 0.76);
}

/** What a machine has found: plates, a pipe and a small wheel in a heap. */
function heap() {
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, ry: number, rz: number, c: string) => dyed(new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z), C(c));
  return weld([
    box(0, 0.1, 0, 0.78, 0.14, 0.52, 0.3, 0.05, '#5b6272'), box(0.26, 0.2, 0.1, 0.5, 0.07, 0.4, -0.7, 0.35, '#8a3f2c'), box(-0.3, 0.18, -0.05, 0.46, 0.08, 0.34, 1.1, -0.4, '#6d7484'),
    dyed(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 7).rotateZ(1.25).rotateY(-0.5).translate(0.02, 0.3, -0.12), C('#9a5b34')),
    dyed(cog(0.2, 7, 0.08).rotateX(-1.1).translate(-0.12, 0.3, 0.24), C('#7a6a52')),
  ]);
}

/** Snow thrown up around a hole: a few low lumps in a half ring. */
function mound() {
  const lump = (x: number, z: number, r: number) => dyed(new THREE.SphereGeometry(r, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.25, 0.55, 0.9).rotateY(x * 3).translate(x, -0.02, z), C('#dfe8f6'));
  return mergeGeometries([lump(-0.42, 0, 0.2), lump(-0.2, 0.28, 0.27), lump(0.14, 0.34, 0.22), lump(0.4, 0.1, 0.25), lump(0.62, 0.42, 0.1), lump(-0.6, 0.36, 0.12)]);
}

const MAKE = {
  mound: () => new THREE.Mesh(mound(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { lit: 0.3 })),
  nest: () => new THREE.Mesh(nest(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), { lit: 0.35 })),
  heap: () => new THREE.Mesh(heap(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, flatShading: true }), { lit: 0.3 })),
  cog: () => new THREE.Mesh(dyed(cog(0.34, 9, 0.12), C('#f0b54a')), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.45, flatShading: true }), { lit: 0.6, rim: 1 })),
};
export type Thing = keyof typeof MAKE;
const made = new Map<Thing, THREE.Mesh>();

/** A copy of one of these things, sharing its shape and paint with the others. */
export function thing(name: Thing) {
  let m = made.get(name);
  if (!m) { made.set(name, (m = MAKE[name]())); m.receiveShadow = true; }
  return m.clone();
}

/**
 * The light of a lantern held over something. It brightens what is really there, the ground as well as whoever lies in it, and leaves a ring around a step darker,
 * so the eye goes to the middle. One is enough: no two enemies carry one at a time.
 */
export class LanternLight {
  private mesh: THREE.Mesh; private at = { value: new THREE.Vector4() }; private lamp = { value: new THREE.Vector3() }; private power = { value: 0 };

  constructor(pipe: Pipeline, glow: THREE.Object3D) {
    const m = additive(pipe, /* glsl */ `uniform vec4 uAt; varying vec3 vView, vWorld;
      void main(){ vec4 w = vec4(uAt.xyz + position*uAt.w*4.4, 1.0), v = viewMatrix*w; vWorld = w.xyz - cameraPosition; vView = v.xyz; gl_Position = projectionMatrix*v; }`, /* glsl */ `
      uniform vec4 uAt; uniform vec3 uLamp; uniform float uPower; varying vec3 vView, vWorld;
      void main(){ // looks up what stands behind this pixel, as the warnings do
        float n = uNF.x, f = uNF.y, z = n*f/(f - texture2D(tDepth, gl_FragCoord.xy/uRes).r*(f-n));
        vec3 spot = cameraPosition + vWorld*(z/-vView.z), p = spot - uAt.xyz;
        float r = length(p)/uAt.w, ray = texture2D(uNoise, vec2(atan(p.x, p.z)*0.35, 0.3)).r;
        float lit = pow(max(0.0, 1.0 - r*(0.86 + 0.28*ray)), 1.5), dim = smoothstep(0.65, 1.05, r)*smoothstep(2.15, 1.2, r);
        float glass = smoothstep(0.34, 0.16, length(spot - uLamp)); // the lamp itself burns gold, so the light has a source
        gl_FragColor = vec4(mix(vec3(9.5, 5.6, 2.0)*lit, vec3(9.0, 3.4, 0.15), glass), mix(0.45*dim, 0.75, glass))*uPower;
      }`);
    Object.assign(m.uniforms, { uAt: this.at, uLamp: this.lamp, uPower: this.power });
    m.side = THREE.BackSide; m.blendSrc = THREE.DstColorFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m);
    this.mesh.renderOrder = -5; this.mesh.frustumCulled = false; this.mesh.visible = false;
    glow.add(this.mesh);
  }

  /** Shines from `lamp` on what lies around `at`, over `reach` metres. Without power it is out. */
  set(power: number, lamp?: THREE.Vector3, at?: THREE.Vector3, reach = 1.6) { if (lamp) this.lamp.value.copy(lamp); this.power.value = power; this.mesh.visible = power > 0.01; if (at) this.at.value.set(at.x, at.y, at.z, reach); }
}
