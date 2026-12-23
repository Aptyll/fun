import * as THREE from 'three';
import type { Pipeline } from '../render/pipeline';
import type { Assets } from './assets';
import { painted } from './fx';
import { block, heightAt, type Ledge, type P2, rng, smooth } from './layout';
import type { SunPool } from './light';
import { instanced, place, type Placement } from './scatter';

/**
 * A long stone bridge from one land to the next. It leaves the main ground at (x, z), on the cliff edge, and runs out over the drop along
 * `heading` until thick mist hides it. Whoever walks into the mist comes out of it on the next land's bridge: src/game/crossing.ts.
 */
export interface Causeway { x: number; z: number; heading: number }

/** Length of one piece of the bridge, and how many there are. */
const PIECE = 12, PIECES = 3;
/** Metres along the bridge: where the mist takes over from the player, where nothing can be seen any more, and where a newcomer appears. */
export const MIST = { turn: 15, deep: 21, from: 18.5, free: 13 };
/** The deck is 4 m wide between its parapets as modelled; a little more leaves room to fight. At this height its stone lies where feet are put (`floorAt`) and runs on from the paving. */
const WIDE = 1.25, HALF = 2.75, DECK = 0.13;

/** The point `along` metres out on the bridge and `side` metres to its right. */
export const onDeck = (c: Causeway, along: number, side = 0): P2 => [c.x + Math.sin(c.heading) * along - Math.cos(c.heading) * side, c.z + Math.cos(c.heading) * along + Math.sin(c.heading) * side];
/** How far out on the bridge someone is, and how far off its middle. */
export const deckAt = (c: Causeway, x: number, z: number) => {
  const dx = x - c.x, dz = z - c.z, s = Math.sin(c.heading), k = Math.cos(c.heading);
  return { along: dx * s + dz * k, side: -dx * k + dz * s };
};

/** The ground to walk on. Add it to the `ledges` of a map's layout, and bring a path to it. */
export function deck(c: Causeway): Ledge {
  const out: P2[] = [];
  for (const a of [-3, 0.5, 6, 12, 18, 24, 29]) out.push(onDeck(c, a, HALF));
  for (const a of [29, 24, 18, 12, 6, 0.5, -3]) out.push(onDeck(c, a, -HALF));
  return { outline: out, built: true, floor: (x, z, h) => h * smooth(1.5, -1, deckAt(c, x, z).along) };
}

/** Sunlight on the bridge, fading as the mist thickens. */
export const deckPools = (c: Causeway): SunPool[] => [[...onDeck(c, -1.5), 3.4, 0.95], [...onDeck(c, 4), 3.4, 0.95], [...onDeck(c, 8.5), 3.4, 0.95], [...onDeck(c, 13), 3.4, 0.9], [...onDeck(c, 18), 4, 0.8]];

/** The bridge itself: the canyon's own causeway at full size, between two pillars that mark the way from afar. */
export function buildCauseway(A: Assets, c: Causeway): THREE.Group {
  const root = new THREE.Group(), r = rng(Math.round(c.x * 31 + c.z * 17) + 5000), ry = c.heading - Math.PI / 2, bag: Record<string, Placement[]> = {};
  for (let i = 0; i < PIECES; i++) {
    const [x, z] = onDeck(c, PIECE * (i + 0.5) - 1.2);
    (bag[`causeway${i % 2}`] ??= []).push({ m: place(x, DECK - 0.03 * i, z, ry, [1, 1, WIDE]), c: new THREE.Color(0.8, 0.8, 0.8) });
  }
  for (const [n, list] of Object.entries(bag)) root.add(instanced(A.bridge.geo[n], A.bridge.mat, list, { cell: 45, order: 2 }));
  const pillars = [1, -1].map((s) => onDeck(c, -1.6, s * 3.5));
  pillars.forEach(([x, z], i) => {
    root.add(instanced(A.stone.geo[i ? 'pillar_broken' : 'pillar'], A.stone.mat, [{ m: place(x, heightAt(x, z) - 0.1, z, r() * 6.28, 0.95) }]));
    block(x, z, 0.9);
  });
  return root;
}

/** Slow banks of mist standing across the bridge, thicker the further out: they hide where it ends. */
export function causewayMist(pipe: Pipeline, c: Causeway, tone: THREE.Color): THREE.Mesh {
  const r = rng(Math.round(c.x * 13 + c.z * 7) + 77), n = 46, at: number[] = [], rnd: number[] = [], g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
  for (let i = 0; i < n; i++) {
    const far = i / (n - 1), a = 12 + 26 * far, wide = 2.5 + 8 * far, [x, z] = onDeck(c, a + (r() - 0.5) * 2, (r() - 0.5) * 2 * wide);
    at.push(x, 1.0 + far * 0.8 + (r() - 0.5) * 2.6, z, 6.5 + 6 * far + r() * 2.5);
    rnd.push(r(), r(), 0.30 + 0.62 * smooth(0, 0.45, far), r());
  }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(rnd), 4));
  g.instanceCount = n;
  const m = new THREE.Mesh(g, painted(pipe, /* glsl */ `attribute vec4 aAt, aR; varying vec2 vUv; varying vec4 vR; uniform float uTime;
    void main(){ vUv=uv; vR=aR; vec3 p=aAt.xyz + vec3(sin(uTime*0.11+aR.x*40.0)*0.9, sin(uTime*0.17+aR.y*30.0)*0.25, cos(uTime*0.09+aR.y*50.0)*0.5);
      vec4 v=viewMatrix*vec4(p,1.0); v.xy+=position.xy*aAt.w*vec2(1.5,0.8); gl_Position=projectionMatrix*v; }`,
  /* glsl */ `varying vec2 vUv; varying vec4 vR; uniform vec3 uTone;
    void main(){ vec2 q=vUv-0.5; float r=length(q)*2.0;
      float n=texture2D(uNoise, vUv*vec2(0.30,0.17)+vR.xy*7.0+vec2(uTime*0.006,uTime*0.002)).r*0.65+texture2D(uNoise, vUv*vec2(0.62,0.36)+vR.yx*5.0-vec2(uTime*0.009,0.0)).g*0.35;
      float a=smoothstep(1.0,0.2,r)*smoothstep(0.10,0.55,n+0.12*(1.0-r))*vR.z*softDepth(1.6);
      gl_FragColor=vec4(uTone*(0.62+0.36*n)*a, a); }`, { uTone: { value: tone } }));
  m.frustumCulled = false;
  return m;
}
