import type { PropPlan } from '../../props/plan';
import type { CanyonPlan } from '../../world/canyon';
import { Dresser } from '../../world/dress';
import { block, heightAt, type P2, rimDist, rng, smooth } from '../../world/layout';
import type { SunPool } from '../../world/light';
import * as THREE from 'three';
import type { Assets } from '../../world/assets';
import { patch } from '../../render/material';
import type { Pipeline } from '../../render/pipeline';
import { villageLit } from '../../quests/villages';
import { additive } from '../../world/fx';
import { canopy, col, crowns, leafMaterial, type Pad, type Palette } from '../../world/foliage';
import { instanced, place, type Placement } from '../../world/scatter';
import PADS from './orchard.json';

/**
 * The orchard east of the clearing, where the hero wakes. Nobody is here: the pickers put their baskets down and ran for home when their light went out.
 * The way leads down to the one lamp that still burns, and to Barnaby. West of it nothing moves, so the fights, the finds and old saves stay as they were.
 * Not finished. Until it is, only addresses with `?hearthwick` have it.
 */
export const ORCHARD = new URLSearchParams(location.search).has('hearthwick');
const only = <T>(list: T[]): T[] => (ORCHARD ? list : []);

/** Where it joins the old rim, and how far the ground reaches with it. */
export const EAST = ORCHARD ? 76 : 15;
export const WAKE = { x: 65.5, z: 1.6, heading: -1.5 };

/** The rim from the teleporter's terrace round the orchard and back to the south lookout. */
export const RIM: P2[] = ORCHARD
  ? [[12.8, -0.6], [11.4, 2.4], [14.2, 4.4], [20, 1.6], [25.5, -4.6], [33, -8.4], [42, -7.6], [50, -10.4], [59, -9.6], [67, -7], [72.6, -1.6], [72.4, 5.6], [66, 10.4], [57.6, 11.6], [51, 16.6], [42, 20], [32, 19.4], [24.5, 21.4], [16.6, 19], [10.5, 17], [6, 17.4]]
  : [[12.6, -0.5], [9.4, 2.4], [8.6, 6.5], [10.5, 11], [7.5, 16]];

export const LANE: { pts: P2[]; w: number }[] = only([{ w: 1.75, pts: [[-6, 1.8], [-0.6, 3.2], [4.8, 5.2], [11, 7.6], [18.6, 8.6], [26.4, 6.6], [33, 4.6], [41, 3.8], [49, 4.2], [56.6, 3.8], [64, 1.8], [67.6, 1.2]] }]);

interface AppleTree { k: 'appleA' | 'appleB' | 'appleOld'; x: number; z: number; ry: number; s: number; gold?: boolean }
const row = (z: number, from: number, to: number, gap = 5.4): AppleTree[] => Array.from({ length: Math.floor((to - from) / gap) + 1 }, (_, i) => {
  const x = from + i * gap, n = Math.round(x * 3 + z * 7);
  return { k: n % 3 ? 'appleA' : 'appleB', x: x + Math.sin(n) * 0.22, z: z + Math.cos(n * 1.7) * 0.22, ry: n * 1.3, s: 1 + 0.08 * Math.sin(n * 2.1), gold: n % 4 === 1 } as const;
});
const OLD = { x: 43.6, z: -2 };
/** Planted in lines, a few steps apart. The oldest tree breaks the front one, leaning on its pole with the ladder still in it. */
const APPLES: AppleTree[] = [
  ...row(-1.8, 27.4, 58).filter((t) => Math.abs(t.x - OLD.x - 1) > 4), ...row(-6.2, 38.2, 58), ...row(10.4, 22, 53), ...row(15, 22, 45),
  { k: 'appleOld', ...OLD, ry: 0, s: 1 },
];
const FRUIT: Palette = { gap: col('#1d1a12'), deep: col('#494a20'), mid: col('#7c7a31'), top: col('#aea54a'), accent: col('#d6c66e') };
const FRUIT_GOLD: Palette = { gap: col('#2a1f12'), deep: col('#6c5423'), mid: col('#a08433'), top: col('#cbb052'), accent: col('#ead482') };

/** How far the scythe has been here, 0 to 1: short, even grass between the rows, and only the edge runs wild. */
export const mown = (x: number, z: number) => (ORCHARD ? smooth(20, 25, x) * smooth(63, 58, x) * smooth(1.6, 3.4, rimDist(x, z)) : 0);

/** Light, half shade, light: where the hero wakes, then the old tree and the cart, then the way down to the lamp. */
export const ORCHARD_POOLS: SunPool[] = only<SunPool>([
  [66.4, 1.2, 5, 1], [60.4, 3, 4.4, 0.95], [45.4, 0.6, 5.4, 1], [39, 3, 5.2, 1], [33.4, 3.2, 3.6, 0.8], [17.4, 8.4, 4.4, 0.9], [11, 7.2, 3.2, 0.8],
]);

/** The first things to swing a sword at do not hit back. */
export const ORCHARD_CLUTTER: NonNullable<PropPlan['clutter']> = only<NonNullable<PropPlan['clutter']>[number]>([[51.4, 7.6, 1.4, 'crate crate barrel'], [30.6, 1.2, 1.3, 'crate jar']]);

/** Apples rolled from the upset basket down the lane, further and further apart, towards the lamp. They are the only guide here. */
const ROLLED: P2[] = [[62, 2.9], [59.2, 3.2], [55.6, 4.6], [30.2, 5.7], [29.4, 6.2], [28.2, 5.9], [26.8, 6.9], [25, 6.6], [22.8, 7.9], [20.2, 8.1], [17, 9], [13.4, 8], [9.4, 7.2]];

/** Hearthwick's lamp stands dark over the mist: the place the whole walk is about. */
const FAR = { x: 19.2, y: -25.6, z: -22, s: 8.4 };

/** Every few seconds a thin gleam runs over its glass, as if something in there still remembered. Once it is lit it burns steadily, even from here. */
export function farGleam(pipe: Pipeline): THREE.Object3D[] {
  if (!ORCHARD) return [];
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), additive(pipe, /* glsl */ `varying vec2 vUv; uniform float uSize; void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xyz+=normalize(-v.xyz)*2.5; v.xy+=position.xy*uSize; gl_Position=projectionMatrix*v; }`,
    /* glsl */ `varying vec2 vUv; uniform float uLit; void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p), t=fract(uTime/7.0)*7.0;
      float run=exp(-pow((p.x*0.9+p.y*0.5-(t-0.9)*0.55)*9.0,2.0))*exp(-pow(p.x*3.2,2.0)-pow(p.y*2.4,2.0))*smoothstep(0.0,0.4,t)*smoothstep(1.9,1.2,t), ember=exp(-r*r*16.0)*(0.5+0.5*sin(uTime*0.9))*0.12;
      gl_FragColor=vec4(vec3(1.0,0.62,0.26)*(mix(run*1.5+ember, exp(-r*r*14.0)*2.2+pow(max(0.,1.-r),2.5)*0.7, uLit))*softDepth(0.6),1.0); }`, { uLit: { value: villageLit('hearthwick') ? 1 : 0 }, uSize: { value: FAR.s * 0.62 } }));
  o.position.set(FAR.x, FAR.y + 7.3 * 0.12 * FAR.s, FAR.z);
  return [o];
}

export function buildOrchard(A: Assets): THREE.Group {
  const root = new THREE.Group();
  if (!ORCHARD) return root;
  const K = A.own.orchard, leaves = leafMaterial(A, { translucent: 0.4, lit: 0.22 }), at = (x: number, z: number, ry = 0, s = 1, up = -0.03) => place(x, heightAt(x, z) + up, z, ry, s);
  for (const k of ['appleA', 'appleB', 'appleOld'] as const) for (const gold of [false, true]) {
    const list = APPLES.filter((t) => t.k === k && !!t.gold === gold).map((t): Placement => ({ m: at(t.x, t.z, t.ry, t.s) }));
    if (list.length) root.add(instanced(K.geo[k], K.mat, list, { cell: 24 }), crowns(canopy(PADS[k] as Pad[], gold ? FRUIT_GOLD : FRUIT, 11, 40, 0.5), leaves, list));
  }
  for (const t of APPLES) block(t.x, t.z, t.k === 'appleOld' ? 0.9 : 0.5);
  block(OLD.x + 3, OLD.z + 0.5, 0.35); block(OLD.x + 0.1, OLD.z + 3.4, 0.35); // the pole's foot and the ladder's

  const D = new Dresser(A, 77);
  D.put(K, 'cart', at(35.4, 1.7, -0.75)); block(35.1, 1.4, 0.95); block(36, 2.4, 0.55);
  D.put(K, 'upset', at(31.6, 5.6, 2.9));
  for (const [x, z, ry] of [[45.2, 1.5, 0.4], [46.1, 1.1, 1.9], [37.6, 1.1, 2.6], [40.4, 8.2, 0.2], [55.2, 0.6, 1.1], [53.2, 5.3, 2.2], [42.2, 5.1, 0.8], [25.2, 5.1, 1.5]]) { D.put(K, 'basket', at(x, z, ry)); block(x, z, 0.32, true); }
  D.put(K, 'jacket', at(48.8, 0.9, 0.12)); for (const k of [-1.1, 0, 1.1]) block(48.8 + k, 0.9, 0.3);
  const stone = A.stone.geo.block1; stone.computeBoundingBox();
  D.ruin('block1', 57.6, 0.8, 0.4, 0.8, -0.12, 0.7); D.put(K, 'bitten', at(57.6, 0.8, 0.9, 1, stone.boundingBox!.max.y * 0.8 - 0.14));
  for (const [i, [x, z]] of ROLLED.entries()) D.put(K, 'apple', at(x, z, i * 2.1, 1.15, 0.03));
  const r = rng(40);
  for (const t of APPLES) for (let i = 0; i < 5; i++) { // windfalls, that nobody has come back for
    const a = r() * 6.28, q = 0.9 + r() * 1.3, x = t.x + Math.cos(a) * q, z = t.z + Math.sin(a) * q;
    D.put(K, 'apple', at(x, z, r() * 6.28, 0.9 + r() * 0.25, 0.04));
  }
  root.add(D.build());

  const far = new THREE.Mesh(K.geo.farlamp, patch(new THREE.MeshStandardMaterial({ map: (K.mat as THREE.MeshStandardMaterial).map, roughness: 0.9 }), { open: true })); far.applyMatrix4(place(FAR.x, FAR.y, FAR.z, 0.2, FAR.s)); root.add(far);
  return root;
}

/** Nearer walls and the ruins below make room: what stood east of the clearing now stands east of the orchard. */
export const beyond = (plan: CanyonPlan['crags']) => (ORCHARD ? plan.map((c) => (c.x > 15 && c.z > -30 ? { ...c, x: c.x + 60 } : c)) : plan);
export const roadsBeyond = (plan: CanyonPlan['roads']) => (ORCHARD ? plan.map((p) => (p.a[2] > -30 ? { ...p, a: [p.a[0] + 60, p.a[1], p.a[2]] as typeof p.a, b: [p.b[0] + 60, p.b[1], p.b[2]] as typeof p.b } : p)) : plan);

export function dressOrchard(D: Dresser) {
  if (!ORCHARD) return;
  D.wall('wall0', 67.6, -4.4, -0.06, 1.2); D.wall('wall1', 71.4, -0.6, -1.25, 1.05); // the hero wakes in the lee of a ruined wall
  for (const [x, z, s] of [[70.2, 6.4, 1], [21.4, 3.4, 0.9]] as const) D.ruin('rockpile', x, z, x * 3.1, s * 0.8, -0.1, 0.9 * s);
}
