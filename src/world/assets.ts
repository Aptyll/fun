import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshopt-decoder';
import { patch, type PatchOptions } from '../render/material';
import type { RigData } from '../hero/rig';
import { DUSTY } from './paving';
import { track } from '../ui/loading';
import { size, url } from './files';
import { later } from './refine';

export type Pads = Record<string, [number, number, number, number, number][]>;

export interface Kit { geo: Record<string, THREE.BufferGeometry>; mat: THREE.MeshStandardMaterial }
export interface Assets {
  stone: Kit; paving: Kit; cliffs: Kit; canyon: Kit; trees: Kit; machines: Kit; props: Kit; hero: Kit;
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
  const loader = new GLTFLoader(), progress = quiet ? () => {} : track(`models/${name}.glb`);
  loader.setMeshoptDecoder(MeshoptDecoder);
  // decode embedded textures through <img>: strict hosts forbid fetching blob: URLs
  loader.register((p) => {
    p.textureLoader = new THREE.TextureLoader(p.options.manager);
    return { name: 'image-element-textures' };
  });
  const g = await loader.loadAsync(url(`models/${name}.glb`), (e) => progress(e.loaded));
  const geo: Kit['geo'] = {};
  let mat: THREE.MeshStandardMaterial | undefined;
  g.scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      geo[o.name] = plain(o.geometry);
      shared.add(o.geometry);
      mat ??= o.material as THREE.MeshStandardMaterial;
    }
  });
  if (!mat) throw new Error(`${name}.glb has no mesh`);
  const { textures = [], images = [] } = g.parser.json as { textures?: { source?: number; extensions?: { EXT_texture_webp?: { source: number } } }[]; images?: { extras?: { full?: string } }[] };
  for (const [slot, t] of [['map', mat.map], ['normalMap', mat.normalMap], ['other', mat.roughnessMap], ['other', mat.emissiveMap]] as const) {
    if (!t) continue;
    t.anisotropy = 8;
    const x = textures[g.parser.associations.get(t)?.textures ?? -1], full = images[x?.extensions?.EXT_texture_webp?.source ?? x?.source ?? -1]?.extras?.full;
    if (full) later(name, slot, t, new URL(full, new URL(url(`models/${name}.glb`), document.baseURI)).href);
  }
  return { geo, mat };
}

/** Packed normals arrive as small integers. Turned back into floats, a published model is the same to the rest of the game as one from Blender. */
function plain(g: THREE.BufferGeometry) {
  const n = g.getAttribute('normal');
  if (n?.normalized) {
    const f = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) f.set([n.getX(i), n.getY(i), n.getZ(i)], i * 3);
    g.setAttribute('normal', new THREE.BufferAttribute(f, 3));
  }
  return g;
}

/** A kit with its own copy of the material, so each map can dress it differently. */
export async function kit(name: string, opts: PatchOptions, glow = 1): Promise<Kit> {
  const { geo, mat } = await file(name), m = mat.clone();
  m.emissiveIntensity = glow;
  return { geo, mat: patch(m, opts) };
}

/** Fine break-up for canyon faces the bake is too coarse for, and less sun the deeper the rock goes. */
const CANYON_COLOR = `{
  vec2 q = vec2(vWPos.x + vWPos.z*0.8, vWPos.y*0.55 + (vWPos.z - vWPos.x)*0.5);
  float d1 = texture2D(uNoise, q*0.11).r, d2 = texture2D(uNoise, q.yx*0.27).g, d3 = texture2D(uNoise, q*0.75).r;
  diffuseColor.rgb *= 0.50 + 0.34*d1 + 0.30*d2 + 0.44*d3;
  diffuseColor.rgb *= 1.0 - 0.45*smoothstep(0.06, 0.0, abs(d2 - 0.5))*smoothstep(0.45, 0.7, d1); // hairline cracks
  diffuseColor.rgb *= mix(vec3(0.62,0.58,0.70), vec3(1.0), smoothstep(-48.0, -8.0, vWPos.y));
}`;
const DRESS = {
  stone: { ground: 0.55, rim: 0.35 }, paving: DUSTY, cliffs: { ground: 0.3, rim: 0.4 }, canyon: { rim: 0.22, open: true, color: CANYON_COLOR },
  trees: { ground: 0.8, rim: 0.4, branch: true }, machines: { ground: 0.25, rim: 0.5 }, props: { ground: 0.16, rim: 0.5 },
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

const json = async (f: string) => (await fetch(url(`models/${f}`))).json();
let hero: Promise<Kit> | undefined; // the hero walks through every map, so their material is made once

export async function loadAssets(skin: Skin = {}): Promise<Assets> {
  const worn = (n: Shared, glow = 1) => kit(n, { ...DRESS[n], ...skin.dress?.[n] }, glow);
  const own = Promise.all(Object.entries(skin.own ?? {}).map(async ([n, o]) => [n, await kit(n, o, 1.6)] as const));
  const [stone, paving, cliffs, canyon, trees, machines, props, heroKit, mine, pads, rig, ground, groundN, noise, leaves, tex] = await Promise.all([
    worn('stone'), worn('paving'), worn('cliffs'), worn('canyon'), worn('trees'), worn('machines', 1.25), worn('props', 1.6),
    (hero ??= kit('hero', { abyss: true, hero: true }, 4)), own,
    json('trees.json'), json('hero.json'), texture(skin.groundFiles?.[0] ?? 'ground.webp', true), texture(skin.groundFiles?.[1] ?? 'ground_n.webp', false), texture('noise.png', false), texture('leaves.webp', false),
    Promise.all((skin.textures ?? []).map(async (f) => [f, await texture(f, false)] as const)),
  ]);
  return { stone, paving, cliffs, canyon, trees, machines, props, hero: heroKit, own: Object.fromEntries(mine), pads, rig, ground, groundN, noise, leaves, tex: Object.fromEntries(tex) };
}
