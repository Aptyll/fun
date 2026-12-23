import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { patch, type PatchOptions } from '../render/material';
import { DUSTY } from './paving';

export type Pads = Record<string, [number, number, number, number, number][]>;
export type Rig = Record<string, { parent: string | null; at: [number, number, number] }>;

export interface Kit { geo: Record<string, THREE.BufferGeometry>; mat: THREE.MeshStandardMaterial }
export interface Assets {
  stone: Kit; paving: Kit; cliffs: Kit; trees: Kit; machines: Kit; hero: Kit;
  pads: Pads; rig: Rig; ground: THREE.Texture; groundN: THREE.Texture; noise: THREE.Texture;
}

const base = import.meta.env.BASE_URL;

async function kit(name: string, opts: PatchOptions, tweak: (m: THREE.MeshStandardMaterial) => void = () => {}): Promise<Kit> {
  const loader = new GLTFLoader();
  // decode embedded textures through <img>: strict hosts forbid fetching blob: URLs
  loader.register((p) => {
    p.textureLoader = new THREE.TextureLoader(p.options.manager);
    return { name: 'image-element-textures' };
  });
  const g = await loader.loadAsync(`${base}models/${name}.glb`);
  const geo: Kit['geo'] = {};
  let mat: THREE.MeshStandardMaterial | undefined;
  g.scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      geo[o.name] = o.geometry;
      mat ??= o.material as THREE.MeshStandardMaterial;
    }
  });
  if (!mat) throw new Error(`${name}.glb has no mesh`);
  for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.emissiveMap]) if (t) t.anisotropy = 8;
  tweak(mat);
  return { geo, mat: patch(mat, opts) };
}

export async function loadAssets(): Promise<Assets> {
  const tl = new THREE.TextureLoader();
  const tex = async (f: string, srgb: boolean) => {
    const t = await tl.loadAsync(`${base}textures/${f}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const json = async (f: string) => (await fetch(`${base}models/${f}`)).json();
  const [stone, paving, cliffs, trees, machines, hero, pads, rig, ground, groundN, noise] = await Promise.all([
    kit('stone', { ground: 0.55, rim: 0.35 }),
    kit('paving', DUSTY),
    kit('cliffs', { ground: 0.3, rim: 0.4 }),
    kit('trees', { ground: 0.8, rim: 0.4 }),
    kit('machines', { ground: 0.25, rim: 0.5 }, (m) => { m.emissiveIntensity = 1.9; }),
    kit('hero', { rim: 1.1 }, (m) => { m.emissiveIntensity = 4; }),
    json('trees.json'), json('hero.json'), tex('ground.webp', true), tex('ground_n.webp', false), tex('noise.png', false),
  ]);
  return { stone, paving, cliffs, trees, machines, hero, pads, rig, ground, groundN, noise };
}
