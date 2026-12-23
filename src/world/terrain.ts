import * as THREE from 'three';
import { U, patch } from '../render/material';
import type { Assets } from './assets';
import { edgeDist, fbm2, heightAt, pathDist, smooth } from './layout';
import { buildPaving } from './paving';

const MIN: [number, number] = [-66, -30], SIZE: [number, number] = [84, 58];
const C = (h: string) => new THREE.Color(h);
const STRAW = C('#9c7a4a'), RUST = C('#8a5a3a'), SOIL = C('#5a463f'), PATH = C('#76655c'), GOLD = C('#b3935a');

/** Broad painted colour of the ground; grass roots and prop bases sample the same map. */
export function groundColor(x: number, z: number, out = new THREE.Color()): THREE.Color {
  const a = fbm2(x * 0.16, z * 0.16, 21), b = fbm2(x * 0.42, z * 0.42, 31), p = pathDist(x, z), e = edgeDist(x, z);
  out.copy(STRAW).lerp(RUST, smooth(0.42, 0.66, a)).lerp(GOLD, smooth(0.55, 0.75, b) * 0.55).lerp(SOIL, smooth(0.52, 0.28, b) * 0.65);
  out.lerp(PATH, smooth(0.9, -0.5, p + (b - 0.5) * 1.6) * 0.85);
  out.lerp(SOIL, smooth(1.6, 0.0, e) * 0.5);
  return out;
}

function buildGroundMap() {
  const W = 336, H = 232, d = new Uint16Array(W * H * 4), pd = new Uint16Array(W * H), c = new THREE.Color(), hf = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = MIN[0] + ((i + 0.5) / W) * SIZE[0], z = MIN[1] + ((j + 0.5) / H) * SIZE[1], o = (j * W + i) * 4;
    groundColor(x, z, c);
    d[o] = hf(c.r); d[o + 1] = hf(c.g); d[o + 2] = hf(c.b); d[o + 3] = hf((heightAt(x, z) + 2) / 4);
    pd[j * W + i] = hf(pathDist(x, z));
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  U.uGroundMap.value = t;
  const p = new THREE.DataTexture(pd, W, H, THREE.RedFormat, THREE.HalfFloatType);
  p.minFilter = p.magFilter = THREE.LinearFilter;
  p.needsUpdate = true;
  U.uPathMap.value = p;
  U.uGroundRect.value.set(MIN[0], MIN[1], 1 / SIZE[0], 1 / SIZE[1]);
}

export function buildTerrain(A: Assets): THREE.Group {
  const root = new THREE.Group();
  buildGroundMap();
  U.uGroundTex.value = A.ground;

  const step = 0.4, nx = Math.round(SIZE[0] / step), nz = Math.round(SIZE[1] / step);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = MIN[0] + i * step, z = MIN[1] + j * step, e = edgeDist(x, z);
    if (e < -1.4) continue;
    id[j * (nx + 1) + i] = pos.length / 3;
    pos.push(x, heightAt(x, z) - smooth(0.5, -1.4, e) * 5, z);
    uv.push(x / 7, -z / 7);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = id[j * (nx + 1) + i], b = id[j * (nx + 1) + i + 1], c = id[(j + 1) * (nx + 1) + i], d = id[(j + 1) * (nx + 1) + i + 1];
    if (a < 0 || b < 0 || c < 0 || d < 0) continue;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = patch(new THREE.MeshStandardMaterial({ map: A.ground, normalMap: A.groundN, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.95 }), {
    color: /* glsl */ `{
      vec3 t = diffuseColor.rgb;
      vec3 t2 = texture2D(map, vMapUv*0.37 + 0.31).rgb;
      float mx = max(t.r,max(t.g,t.b)), mn = min(t.r,min(t.g,t.b));
      float leaf = smoothstep(0.35, 0.6, (mx-mn)/max(mx,0.01));
      vec4 gm = texture2D(uGroundMap, (vWPos.xz - uGroundRect.xy)*uGroundRect.zw);
      float lum = dot(t, vec3(0.333))/0.19, lum2 = dot(t2, vec3(0.333))/0.19;
      vec3 c = gm.rgb * mix(lum, lum2, 0.35);
      diffuseColor.rgb = mix(c, t*0.95, leaf);
    }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  root.add(mesh);
  root.add(buildPaving(A.paving));
  return root;
}
