import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshopt-decoder';
import { track } from '../ui/loading';
import { url } from './files';
import { lighten, rejoin } from './herd';
import { later } from './refine';

/**
 * Opens public/models/<name>.glb. Every model comes through here, because published ones are packed (see tools/pack.ts) and a plain loader
 * cannot read them. `quiet` keeps the download off the loading bar.
 */
export async function openModel(name: string, quiet = false): Promise<GLTF> {
  const loader = new GLTFLoader(), address = url(`models/${name}.glb`), progress = quiet ? () => {} : track(`models/${name}.glb`);
  loader.setMeshoptDecoder(MeshoptDecoder);
  // decode embedded textures through <img>: strict hosts forbid fetching blob: URLs
  loader.register((p) => {
    p.textureLoader = new THREE.TextureLoader(p.options.manager);
    return { name: 'image-element-textures' };
  });
  const g = await loader.loadAsync(address, (e) => progress(e.loaded)), mats = new Set<THREE.MeshStandardMaterial>(), waits: Promise<void>[] = [];
  g.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    plain(o.geometry);
    // lighter versions of scenery, worked out by tools/lod.ts
    const { lighter } = o.userData as { lighter?: { index: number; off: number }[] };
    if (lighter) waits.push(Promise.all(lighter.map(async ({ index, off }) => ({ geo: rejoin(o.geometry, await g.parser.getDependency('accessor', index) as THREE.BufferAttribute), off }))).then((l) => lighten(o.geometry, l)));
    mats.add(o.material as THREE.MeshStandardMaterial);
  });
  await Promise.all(waits);
  const { textures = [], images = [] } = g.parser.json as { textures?: { source?: number; extensions?: { EXT_texture_webp?: { source: number } } }[]; images?: { extras?: { full?: string } }[] };
  for (const m of mats) for (const [slot, t] of [['map', m.map], ['normalMap', m.normalMap], ['other', m.roughnessMap], ['emissiveMap', m.emissiveMap]] as const) {
    if (!t) continue;
    const x = textures[g.parser.associations.get(t)?.textures ?? -1], full = images[x?.extensions?.EXT_texture_webp?.source ?? x?.source ?? -1]?.extras?.full;
    later(name, slot, t, full && new URL(full, new URL(address, document.baseURI)).href);
  }
  return g;
}

/** Packed normals arrive as small integers. Turned back into floats, a published model is the same to the rest of the game as one from Blender. */
function plain(g: THREE.BufferGeometry) {
  const n = g.getAttribute('normal');
  if (!n?.normalized) return;
  const f = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) { f[i * 3] = n.getX(i); f[i * 3 + 1] = n.getY(i); f[i * 3 + 2] = n.getZ(i); }
  g.setAttribute('normal', new THREE.BufferAttribute(f, 3));
}
