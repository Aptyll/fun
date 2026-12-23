// Butterflies, moths, dragonflies and fireflies. Their paths are pure functions of time worked out on the graphics card, so they cost the game loop nothing.
import * as THREE from 'three';
import { patch, U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import { additive } from '../world/fx';
import { edgeDist, heightAt, rng } from '../world/layout';
import type { Patch } from './plan';

const C = (h: string) => new THREE.Color(h);
/** Wing colours, edge colour, wingspan in metres, and wing shape. */
export const FLUTTER = {
  butterfly: { wings: ['#6fb4f2', '#fff3c4', '#ffffff', '#f7d24c', '#8fd3f4'].map(C), edge: C('#2b2440'), size: 0.15, slim: false },
  moth: { wings: ['#dfe6ff', '#c8d8f8', '#efe6d6'].map(C), edge: C('#8b93b8'), size: 0.14, slim: false },
  dragonfly: { wings: ['#bfeaf0', '#cfe8ff'].map(C), edge: C('#2a9aa8'), size: 0.17, slim: true },
};
export type FlutterKind = keyof typeof FLUTTER;

function wings(slim: boolean, edge: THREE.Color): THREE.BufferGeometry {
  // outline of a fore and a hind wing, on the +x side, one unit long
  const fore = slim ? [[0.05, 0.10], [0.55, 0.26], [0.98, 0.24], [1.0, 0.14], [0.5, 0.06]] : [[0.05, 0.12], [0.35, 0.56], [0.72, 0.84], [0.95, 0.86], [1.02, 0.66], [0.9, 0.36], [0.66, 0.1], [0.2, 0.0]];
  const hind = slim ? [[0.05, -0.02], [0.5, 0.0], [0.92, -0.06], [0.9, -0.16], [0.45, -0.16]] : [[0.05, 0.0], [0.5, 0.08], [0.72, -0.08], [0.76, -0.34], [0.56, -0.6], [0.34, -0.66], [0.16, -0.4]];
  const p: number[] = [], w: number[] = [], i: number[] = [];
  const point = (x: number, y: number, z: number, wing: number) => { p.push(x, y, z); w.push(wing); return p.length / 3 - 1; };
  for (const s of [1, -1]) for (const o of [fore, hind]) {
    const cx = o.reduce((a, q) => a + q[0], 0) / o.length, cz = o.reduce((a, q) => a + q[1], 0) / o.length, mid = point(cx * s, 0, cz, 1);
    const inner = o.map(([x, z]) => point((cx + (x - cx) * 0.72) * s, 0, cz + (z - cz) * 0.72, 1)), rim = o.map(([x, z]) => point(x * s, 0, z, 0.15));
    o.forEach((_, k) => { const n = (k + 1) % o.length; i.push(mid, inner[k], inner[n], inner[k], rim[k], inner[n], inner[n], rim[k], rim[n]); });
  }
  // body: a thin diamond bar
  const tail = slim ? -1.0 : -0.38, b = [[0, 0, 0.32], [0.045, 0.02, 0.1], [-0.045, 0.02, 0.1], [0, 0.07, 0.1], [0, 0, tail]].map(([x, y, z]) => point(x, y, z, 0));
  i.push(b[0], b[1], b[3], b[0], b[3], b[2], b[4], b[3], b[1], b[4], b[2], b[3]);
  const g = new THREE.BufferGeometry(), n = w.length;
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 1, 0]).flat(), 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(w, 1));
  g.userData.edge = edge;
  g.setIndex(i);
  return g;
}

/** Wandering loops around a home flower; now and then it settles. Gives way to the hero. */
const PATH = /* glsl */ `
vec3 roam(float t, vec4 r, float e, float quick){
  float a = t*(0.42 + 0.22*r.x)*quick + r.y*40.0, b = t*(1.15 + 0.4*r.z)*quick + r.w*40.0;
  return vec3(sin(a)*1.25 + sin(b)*0.38, 0.62 + 0.38*sin(a*1.7 + r.z*6.0) + 0.10*sin(b*2.6), cos(a*0.83 + r.x*6.0)*1.1 + cos(b*1.1)*0.34)*vec3(e, 1.0, e);
}
vec3 shy(vec3 w, vec3 hero){ vec2 d = w.xz - hero.xz; float l = length(d), k = 1.0 - smoothstep(0.6, 2.8, l); return vec3(d.x/max(l, 0.1)*k*1.5, k*0.9, d.y/max(l, 0.1)*k*1.5); }`;

function homes(patches: readonly Patch[], r: () => number) {
  const out: THREE.Vector3[] = [];
  for (const [x, z, rad, n] of patches) for (let k = 0, tries = 0; k < n && tries < n * 20; tries++) {
    const a = r() * 6.283, q = Math.sqrt(r()) * rad, hx = x + Math.cos(a) * q, hz = z + Math.sin(a) * q;
    if (edgeDist(hx, hz) < 0.8) continue;
    out.push(new THREE.Vector3(hx, heightAt(hx, hz), hz)); k++;
  }
  return out;
}

export function flutter(kind: FlutterKind, patches: readonly Patch[], seed: number): THREE.InstancedMesh {
  const F = FLUTTER[kind], r = rng(seed), at = homes(patches, r), g = wings(F.slim, F.edge), n = at.length;
  g.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, () => r())), 4));
  const e = F.edge, head = /* glsl */ `attribute float aWing; attribute vec4 iR; varying float vWing; uniform vec3 uEmber; ${PATH}`;
  const move = /* glsl */ `
    float awake = ${F.slim ? '1.0' : 'smoothstep(-0.75, -0.35, sin(uTime*(0.10 + 0.05*iR.z) + iR.x*50.0))'}${kind === 'moth' ? '' : '*(1.0 - smoothstep(0.3 + 0.2*iR.y, 0.5 + 0.2*iR.y, uEmber.r))'}; // settled for the night
    vec3 home = instanceMatrix[3].xyz, o = roam(uTime, iR, awake, ${F.slim ? '1.7' : '1.0'}), ahead = roam(uTime + 0.08, iR, awake, ${F.slim ? '1.7' : '1.0'});
    o.y = mix(0.42, o.y, awake); ahead.y = mix(0.42, ahead.y, awake);
    vec3 off = shy(home + o, uHero); o += off; ahead += shy(home + ahead, uHero);
    float beat = ${F.slim ? '0.35*sin(uTime*60.0 + iR.w*30.0)' : 'mix(0.95 + 0.45*sin(uTime*1.6 + iR.w*30.0), 0.35 + 1.05*sin(uTime*(17.0 + 5.0*iR.y) + iR.w*30.0), max(awake, step(0.05, dot(off, off))))'};
    vec2 f = (ahead - o).xz; f = length(f) > 0.0015 ? normalize(f) : vec2(sin(iR.w*40.0), cos(iR.w*40.0));
    vec3 q = transformed*${(F.size).toFixed(3)}*(0.85 + 0.4*iR.z), nq = vec3(-sin(beat)*sign(q.x), 0.0, 0.0);
    q = vec3(q.x*cos(beat), q.y + abs(q.x)*sin(beat), q.z); q.y += q.z*0.35 ${F.slim ? '' : '- 0.03*sin(uTime*(17.0 + 5.0*iR.y) + iR.w*30.0)*awake'};
    transformed = vec3(f.y*q.x + f.x*q.z, q.y, -f.x*q.x + f.y*q.z) + o; vWing = aWing;`;
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }), {
    translucent: 0.5, lit: 0.5, vertexHead: head, vertexBody: move + /* glsl */ `
      // thin wings let light through, so both faces are lit as if from above
      vNormal = normalize((viewMatrix*vec4(f.y*nq.x*0.35, 1.0, -f.x*nq.x*0.35, 0.0)).xyz);`,
    fragHead: 'varying float vWing;', color: `diffuseColor.rgb = mix(vec3(${e.r.toFixed(3)}, ${e.g.toFixed(3)}, ${e.b.toFixed(3)}), diffuseColor.rgb*1.25, smoothstep(0.35, 0.6, vWing));`,
  });
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, q) => { base.call(mat, sh, q); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  const mesh = new THREE.InstancedMesh(g, mat, n), m = new THREE.Matrix4();
  at.forEach((p, i) => { mesh.setMatrixAt(i, m.makeTranslation(p)); mesh.setColorAt(i, F.wings[Math.floor(r() * F.wings.length)]); });
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  return mesh;
}

export function fireflies(pipe: Pipeline, patches: readonly Patch[], strength: { value: number }, tone: [number, number, number]): THREE.Mesh {
  const r = rng(77), at = homes(patches, r), plane = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = plane.index; g.setAttribute('position', plane.getAttribute('position')); g.setAttribute('uv', plane.getAttribute('uv'));
  g.setAttribute('iHome', new THREE.InstancedBufferAttribute(new Float32Array(at.flatMap((p) => p.toArray())), 3));
  g.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: at.length * 4 }, () => r())), 4));
  g.instanceCount = at.length;
  const mesh = new THREE.Mesh(g, additive(pipe, /* glsl */ `attribute vec3 iHome; attribute vec4 iR; uniform float uTime, uStrength; uniform vec3 uHero; varying vec2 vUv; varying float vA; ${PATH}
    void main(){ vUv = uv; vec3 p = iHome + roam(uTime*0.55, iR, 1.0, 1.0); p += shy(p, uHero)*0.6;
      float s = sin(uTime*(0.7 + 0.5*iR.x) + iR.y*40.0); vA = smoothstep(-0.25, 0.8, s)*uStrength; // slow glow, then a pause in the dark
      vec4 v = viewMatrix*vec4(p, 1.0); v.xy += position.xy*0.42*step(0.001, vA); gl_Position = projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying float vA; uniform vec3 uTone; void main(){ float r = length(vUv - 0.5)*2.0;
      gl_FragColor = vec4((uTone*(exp(-r*r*26.0)*3.2 + pow(max(0.0, 1.0 - r), 2.5)*0.30) + exp(-r*r*120.0)*2.0)*vA*softDepth(0.15), 1.0); }`, { uHero: U.uHero, uStrength: strength, uTone: { value: new THREE.Vector3(...tone) } }));
  mesh.frustumCulled = false;
  return mesh;
}
