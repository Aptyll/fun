import * as THREE from 'three';
import { CLASS } from '../classes/classes';
import { usePaint } from './paint';
import { patch, type PatchOptions } from '../render/material';
import type { RigData } from '../hero/rig';
import { DUSTY } from './paving';
import { track } from '../ui/loading';
import { facing } from './closed';
import { size, url } from './files';
import { openModel } from './model';
import { drop, ready } from './refine';

export type Pads = Record<string, [number, number, number, number, number][]>;

export interface Kit { geo: Record<string, THREE.BufferGeometry>; mat: THREE.MeshStandardMaterial }
export interface Assets {
  stone: Kit; paving: Kit; cliffs: Kit; canyon: Kit; /** The canyon's causeways, dressed as masonry to walk on. */ bridge: Kit; trees: Kit; machines: Kit; props: Kit; hero: Kit;
  /** Kits only the current map uses, by name. */
  own: Record<string, Kit>;
  /** Data textures only the current map uses, by file name. */
  tex: Record<string, THREE.Texture>;
  pads: Pads; rig: RigData; ground: THREE.Texture; groundN: THREE.Texture; noise: THREE.Texture; leaves: THREE.Texture;
}

/**
 * How a map changes the shared kits: extra material options for each and for the ground, kits of its own,
 * its own ground texture and normal map (`groundFiles`), and other data textures (`textures`, read back from Assets.tex).
 */
export interface Skin {
  dress?: Partial<Record<Shared | 'ground', PatchOptions>>; own?: Record<string, PatchOptions>;
  groundFiles?: [string, string]; textures?: string[];
}

const files = new Map<string, Promise<Kit>>();
const shared = new Set<THREE.BufferGeometry>();
export const ownedByKits = (g: THREE.BufferGeometry) => shared.has(g);

/** Downloads a model file once and keeps it, so going back to a map is quick. */
function file(name: string, quiet = false): Promise<Kit> {
  let p = files.get(name);
  if (!p) files.set(name, (p = download(name, quiet)));
  else ready(name); // it may have been let go since
  p.catch(() => files.delete(name)); // a dropped connection should not stick
  return p;
}

/** Fetches what only another map uses, without showing progress, so that travelling there is quick. */
export async function prefetch(skin: Skin = {}) {
  const [ground, bumps] = skin.groundFiles ?? [];
  const jobs = [...Object.keys(skin.own ?? {}).map((n) => () => file(n, true)), ...(ground ? [() => texture(ground, true, true)] : []), ...[bumps, ...(skin.textures ?? [])].flatMap((f) => (f ? [() => texture(f, false, true)] : []))];
  for (const job of jobs) await job().catch(() => {}); // one at a time; travelling tries again and reports it
}

async function download(name: string, quiet: boolean): Promise<Kit> {
  const g = await openModel(name, quiet);
  const geo: Kit['geo'] = {};
  let mat: THREE.MeshStandardMaterial | undefined;
  g.scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      geo[o.name] = o.geometry;
      shared.add(o.geometry);
      mat ??= o.material as THREE.MeshStandardMaterial;
    }
  });
  if (!mat) throw new Error(`${name}.glb has no mesh`);
  for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.emissiveMap]) if (t) t.anisotropy = 8;
  return { geo, mat };
}

/** Frees a model that is no longer on screen. Asking for it again reads it from the browser's cache. */
export function forget(name: string) {
  const p = files.get(name);
  files.delete(name);
  p?.then(({ geo, mat }) => {
    for (const g of Object.values(geo)) { g.dispose(); shared.delete(g); }
    for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.emissiveMap]) { drop(t); t?.dispose(); }
    mat.dispose();
  }, () => {});
}

/** A kit with its own copy of the material, so each map can dress it differently. */
export async function kit(name: string, opts: PatchOptions, glow = 1, quiet = false): Promise<Kit> {
  const { geo, mat } = await file(name, quiet), m = mat.clone();
  m.emissiveIntensity = glow;
  return { geo, mat: patch(facing(name, m), opts) };
}

/** Fine break-up for canyon faces the bake is too coarse for, and less sun the deeper the rock goes. */
export const CANYON_COLOR = `{
  vec2 q = vec2(vWPos.x + vWPos.z*0.8, vWPos.y*0.55 + (vWPos.z - vWPos.x)*0.5);
  float d1 = texture2D(uNoise, q*0.11).r, d2 = texture2D(uNoise, q.yx*0.27).g, d3 = texture2D(uNoise, q*0.75).r;
  diffuseColor.rgb *= 0.50 + 0.34*d1 + 0.30*d2 + 0.44*d3;
  diffuseColor.rgb *= 1.0 - 0.45*smoothstep(0.06, 0.0, abs(d2 - 0.5))*smoothstep(0.45, 0.7, d1); // hairline cracks
  diffuseColor.rgb *= mix(vec3(0.62,0.58,0.70), vec3(1.0), smoothstep(-48.0, -8.0, vWPos.y));
}`;
/** Large flags seen close: each a little different, dusty in broad patches. */
const BRIDGE_COLOR = `{
  vec3 n1 = texture2D(uNoise, vWPos.xz*0.13).rgb, n2 = texture2D(uNoise, vWPos.zx*0.61 + vWPos.y*0.3).rgb;
  diffuseColor.rgb *= mix(vec3(0.70,0.66,0.70), vec3(1.10,1.02,0.94), smoothstep(0.32, 0.68, n1.r*0.7 + n2.g*0.3))*(0.84 + 0.32*n2.r);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30,0.20,0.13), 0.45*smoothstep(0.52, 0.72, n1.g*0.65 + n2.b*0.35));
}`;
/** Turns the hero's slanted eyes level and rounds them, as far as `uEyes.w` says. */
const GENTLE = /* glsl */ `{
  vec3 eye = vec3(sign(transformed.x)*uEyes.x, uEyes.yz); vec2 q = transformed.xy - eye.xy;
  if (uEyes.w > 0.0 && dot(q, q) < 0.0121 && transformed.z > eye.z - 0.08) {
    float a = -0.62*uEyes.w*sign(transformed.x), c = cos(a), s = sin(a);
    q = vec2(c*q.x - s*q.y, s*q.x + c*q.y)*vec2(1.0 - 0.14*uEyes.w, 1.0 + 0.38*uEyes.w);
    transformed.xy = eye.xy + q;
  }
}`;
/** The middle of the teleporter burns lower than its rings: with all its lights on one spot it was a white hole, brighter than the hero stepping out of it. */
const PAD = /* glsl */ `{
  float mid = 1.0 - smoothstep(0.5, 2.0, length(vWPos.xz - uPad.xz));
  totalEmissiveRadiance *= mix(vec3(1.0), vec3(0.10, 0.20, 0.34), mid); diffuseColor.rgb *= 1.0 - 0.72*mid;
}`;
const DRESS = {
  stone: { ground: 0.55, rim: 0.35, tall: true }, paving: DUSTY, cliffs: { ground: 0.3, rim: 0.4, sunk: true }, canyon: { rim: 0.22, open: true, color: CANYON_COLOR },
  trees: { ground: 0.8, rim: 0.4, branch: true }, machines: { ground: 0.25, rim: 0.5, surface: PAD }, props: { ground: 0.16, rim: 0.5 },
} satisfies Record<string, PatchOptions>;
type Shared = keyof typeof DRESS;

const textures = new Map<string, Promise<THREE.Texture>>();
function texture(f: string, srgb: boolean, quiet = false) {
  let p = textures.get(f);
  if (!p) {
    const progress = quiet ? () => {} : track(`textures/${f}`);
    textures.set(f, (p = new THREE.TextureLoader().loadAsync(url(`textures/${f}`)).then((t) => {
      progress(size(`textures/${f}`)); // images only report when they are complete
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 8;
      return t;
    })));
    p.catch(() => textures.delete(f));
  }
  return p;
}

const ALWAYS = ['noise.webp', 'leaves.webp', 'fx.webp'];
/** Takes data textures off the card that a map does not use. They stay in ordinary memory and are sent again when needed. */
export function spare(skin: Skin = {}) {
  const used = [...ALWAYS, ...(skin.groundFiles ?? ['ground.webp', 'ground_n.webp']), ...(skin.textures ?? [])];
  for (const [f, p] of textures) if (!used.includes(f)) void p.then((t) => t.dispose(), () => {});
}

const json = async (f: string) => (await fetch(url(`models/${f}`))).json();
let hero: Promise<Kit> | undefined; // the hero walks through every map, so their material is made once

export async function loadAssets(skin: Skin = {}): Promise<Assets> {
  const worn = (n: Shared, glow = 1) => kit(n, { ...DRESS[n], ...skin.dress?.[n] }, glow);
  const own = Promise.all(Object.entries(skin.own ?? {}).map(async ([n, o]) => [n, await kit(n, o, 1.6)] as const));
  const [stone, paving, cliffs, canyon, bridge, trees, machines, props, heroKit, mine, pads, rig, ground, groundN, noise, leaves, , tex] = await Promise.all([
    worn('stone'), worn('paving'), worn('cliffs'), worn('canyon'), kit('canyon', { rim: 0.35, color: BRIDGE_COLOR, ...skin.dress?.stone, open: true }), worn('trees'), worn('machines', 1.25), worn('props', 1.6),
    (hero ??= kit(CLASS.model, { abyss: true, hero: true, vertexHead: 'uniform vec4 uEyes;', vertexBody: GENTLE }, 4)), own,
    json('trees.json'), json(`${CLASS.model}.json`), texture(skin.groundFiles?.[0] ?? 'ground.webp', true), texture(skin.groundFiles?.[1] ?? 'ground_n.webp', false), texture('noise.webp', false), texture('leaves.webp', false),
    texture('fx.webp', false).then(usePaint),
    Promise.all((skin.textures ?? []).map(async (f) => [f, await texture(f, false)] as const)),
  ]);
  return { stone, paving, cliffs, canyon, bridge, trees, machines, props, hero: heroKit, own: Object.fromEntries(mine), pads, rig, ground, groundN, noise, leaves, tex: Object.fromEntries(tex) };
}
