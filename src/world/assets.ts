import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { patch, type PatchOptions } from '../render/material';
import type { RigData } from '../hero/rig';
import { DUSTY } from './paving';
import { track } from '../ui/loading';

export type Pads = Record<string, [number, number, number, number, number][]>;

export interface Kit { geo: Record<string, THREE.BufferGeometry>; mat: THREE.MeshStandardMaterial }
export interface Assets {
  stone: Kit; paving: Kit; cliffs: Kit; canyon: Kit; trees: Kit; machines: Kit; hero: Kit;
  pads: Pads; rig: RigData; ground: THREE.Texture; groundN: THREE.Texture; noise: THREE.Texture; leaves: THREE.Texture;
}

const base = import.meta.env.BASE_URL;

async function kit(name: string, opts: PatchOptions, tweak: (m: THREE.MeshStandardMaterial) => void = () => {}): Promise<Kit> {
  const loader = new GLTFLoader(), progress = track(name);
  // decode embedded textures through <img>: strict hosts forbid fetching blob: URLs
  loader.register((p) => {
    p.textureLoader = new THREE.TextureLoader(p.options.manager);
    return { name: 'image-element-textures' };
  });
  const g = await loader.loadAsync(`${base}models/${name}.glb`, (e) => progress(e.loaded));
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
  const [stone, paving, cliffs, canyon, trees, machines, hero, pads, rig, ground, groundN, noise, leaves] = await Promise.all([
    kit('stone', { ground: 0.55, rim: 0.35 }),
    kit('paving', DUSTY),
    kit('cliffs', { ground: 0.3, rim: 0.4 }),
    kit('canyon', {
      rim: 0.22, open: true,
      // fine break-up for faces the bake is too coarse for, and less sun the deeper the rock goes
      color: `{
        vec2 q = vec2(vWPos.x + vWPos.z*0.8, vWPos.y*0.55 + (vWPos.z - vWPos.x)*0.5);
        float d1 = texture2D(uNoise, q*0.11).r, d2 = texture2D(uNoise, q.yx*0.27).g, d3 = texture2D(uNoise, q*0.75).r;
        diffuseColor.rgb *= 0.50 + 0.34*d1 + 0.30*d2 + 0.44*d3;
        diffuseColor.rgb *= 1.0 - 0.45*smoothstep(0.06, 0.0, abs(d2 - 0.5))*smoothstep(0.45, 0.7, d1); // hairline cracks
        diffuseColor.rgb *= mix(vec3(0.62,0.58,0.70), vec3(1.0), smoothstep(-48.0, -8.0, vWPos.y));
      }`,
    }),
    kit('trees', { ground: 0.8, rim: 0.4, branch: true }),
    kit('machines', { ground: 0.25, rim: 0.5 }, (m) => { m.emissiveIntensity = 1.25; }),
    kit('hero', { abyss: true, hero: true }, (m) => { m.emissiveIntensity = 4; }),
    json('trees.json'), json('hero.json'), tex('ground.webp', true), tex('ground_n.webp', false), tex('noise.png', false), tex('leaves.webp', false),
  ]);
  return { stone, paving, cliffs, canyon, trees, machines, hero, pads, rig, ground, groundN, noise, leaves };
}
