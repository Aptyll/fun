import * as THREE from 'three';
import { U, patch, type PatchOptions } from '../render/material';
import { asFirst, firstOf } from '../render/first';
import type { Assets } from './assets';
import type { Pieces } from './land';
import { heightAt, pathDist, smooth, soilDepth, soilDist } from './layout';
import { buildPaving } from './paving';

/** minX, minZ, width, depth in metres */
export type Rect = readonly [number, number, number, number];
/** Broad painted colour of the ground; grass roots and prop bases sample the same map. */
export type GroundPaint = (x: number, z: number, out: THREE.Color) => THREE.Color;
function* buildGroundMap([minX, minZ, sx, sz]: Rect, groundColor: GroundPaint): Pieces<void> {
  const W = sx * 4, H = sz * 4, d = new Uint16Array(W * H * 4), pd = new Uint16Array(W * H), c = new THREE.Color(), hf = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < H; j++, yield) for (let i = 0; i < W; i++) {
    const x = minX + ((i + 0.5) / W) * sx, z = minZ + ((j + 0.5) / H) * sz, o = (j * W + i) * 4;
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
  U.uGroundRect.value.set(minX, minZ, 1 / sx, 1 / sz);
}

/** Paints the ground texture's light and dark onto the map's broad colours. A map that replaces `color` can start with this. */
export const GROUND_COLOR = /* glsl */ `{
  vec3 t = diffuseColor.rgb;
  vec3 t2 = texture2D(map, vMapUv*0.37 + 0.31).rgb;
  float mx = max(t.r,max(t.g,t.b)), mn = min(t.r,min(t.g,t.b));
  float leaf = smoothstep(0.35, 0.6, (mx-mn)/max(mx,0.01));
  vec4 gm = texture2D(uGroundMap, (vWPos.xz - uGroundRect.xy)*uGroundRect.zw);
  float lum = dot(t, vec3(0.333))/uSoilMean, lum2 = dot(t2, vec3(0.333))/uSoilMean;
  vec3 c = gm.rgb * mix(lum, lum2, 0.35);
  diffuseColor.rgb = mix(c, t*0.95, leaf);
}`;

/** What `computeVertexNormals` would answer, to the last bit, but in pieces. */
function* normals(pos: number[], idx: number[]): Pieces<THREE.BufferAttribute> {
  const n = new THREE.BufferAttribute(new Float32Array(pos.length), 3), [a, b, c, na] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const p = Float32Array.from(pos);
  for (let i = 0; i < idx.length; i += 3) {
    if (i % 9000 === 0) yield;
    c.fromArray(p, idx[i + 2] * 3).sub(b.fromArray(p, idx[i + 1] * 3)).cross(a.fromArray(p, idx[i] * 3).sub(b));
    for (let k = 0; k < 3; k++) { const v = idx[i + k]; na.fromBufferAttribute(n, v).add(c); n.setXYZ(v, na.x, na.y, na.z); }
  }
  yield;
  for (let i = 0; i < n.count; i++) { na.fromBufferAttribute(n, i).normalize(); n.setXYZ(i, na.x, na.y, na.z); }
  return n;
}

/** Metres along one side of a piece of ground. A view shows two to four of them. Smaller ones save few triangles more and cost draws, which Moonwater has none to spare. */
const TILE = 40;
/** Cuts the ground into pieces that are left out when they are off screen. They share their points, so nothing shows where they meet. */
function tiles(g: THREE.BufferGeometry) {
  const at = g.getAttribute('position'), index = g.index!, piles = new Map<string, number[]>();
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), key = `${Math.floor(at.getX(a) / TILE)},${Math.floor(at.getZ(a) / TILE)}`;
    let pile = piles.get(key);
    if (!pile) piles.set(key, (pile = []));
    pile.push(a, index.getX(i + 1), index.getX(i + 2));
  }
  const box = new THREE.Box3(), v = new THREE.Vector3();
  return [...piles.values()].map((pile) => {
    const part = new THREE.BufferGeometry();
    part.attributes = g.attributes;
    part.setIndex(pile);
    box.makeEmpty();
    for (const i of pile) box.expandByPoint(v.fromBufferAttribute(at, i));
    part.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); // three would measure the whole ground
    return part;
  });
}

export function* buildTerrain(A: Assets, bounds: Rect, paint: GroundPaint, dress?: PatchOptions): Pieces<THREE.Group> {
  const root = new THREE.Group(), [minX, minZ, sx, sz] = bounds;
  yield* buildGroundMap(bounds, paint);
  U.uGroundTex.value = A.ground;

  const step = 0.4, nx = Math.round(sx / step), nz = Math.round(sz / step);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  for (let j = 0; j <= nz; j++, yield) for (let i = 0; i <= nx; i++) {
    const x = minX + i * step, z = minZ + j * step, e = soilDist(x, z);
    if (e < -1.4) continue;
    id[j * (nx + 1) + i] = pos.length / 3;
    pos.push(x, heightAt(x, z) - soilDepth(x, z) - smooth(0.5, -1.4, e) * 5, z);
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
  yield;
  g.setAttribute('normal', yield* normals(pos, idx));
  yield;
  const mat = patch(new THREE.MeshStandardMaterial({ map: A.ground, normalMap: A.groundN, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.95 }), {
    color: GROUND_COLOR,
    ...dress,
  });
  const depth = firstOf(mat, true);
  for (const part of tiles(g)) {
    const mesh = new THREE.Mesh(part, mat);
    mesh.receiveShadow = true;
    mesh.renderOrder = 3; // mostly hidden under everything else
    root.add(mesh);
    if (depth) root.add(asFirst(new THREE.Mesh(part, depth)));
  }
  root.add(yield* buildPaving(A.paving));
  return root;
}
