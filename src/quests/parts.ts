import * as THREE from 'three';
import { twin } from '../render/material';
import { type Kit, kit } from '../world/assets';

const SETTLE = 0.5; // seconds of play before the models are fetched

/** Something that glows, from 0 to about 3. */
export interface Lit { value: number }

/**
 * The models quests add to a map, from public/models/errands.glb (tools/blender/errands.py). Pieces hang on groups that exist from the start,
 * so a quest can place and move them at once; the shapes appear when the file has arrived, a moment after play begins.
 */
export class Parts {
  private wanted: { on: THREE.Object3D; name: string; lit?: Lit; tint?: THREE.Color; ghost?: Lit }[] = [];
  private lights: { m: THREE.MeshStandardMaterial; lit: Lit }[] = [];
  private ghosts: { m: THREE.MeshStandardMaterial; meshes: THREE.Mesh[]; ghost: Lit }[] = [];
  private mats: THREE.Material[] = [];
  private coming?: Promise<void>;
  private gone = false;
  private waited = 0;
  private model?: Kit;

  /** An empty group in `root` for pieces to hang on. */
  static group(root: THREE.Object3D, x = 0, y = 0, z = 0, turn = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = turn;
    root.add(g);
    return g;
  }

  /** Hangs a piece on `on`. `lit` sets how brightly it glows, `ghost` how solid it is (0 to 1), and `tint` multiplies its paint. */
  put(on: THREE.Object3D, name: string, o: { lit?: Lit; tint?: THREE.Color; ghost?: Lit } = {}) { this.wanted.push({ on, name, ...o }); if (this.model) this.hang(); }

  /** Fetches the models, trying again after a dropped connection. Safe to call often. */
  arrive() { return (this.coming ??= this.fetch()); }

  private async fetch() {
    while (!this.gone && !this.model) {
      try {
        const m = await kit('errands', { ground: 0.12, rim: 0.5, lit: 0.45 }, 0);
        if (this.gone) { m.mat.dispose(); return; }
        this.model = m;
        this.mats.push(m.mat);
        this.hang();
      } catch { await new Promise((r) => setTimeout(r, 5000)); }
    }
  }

  private hang() {
    const { geo, mat } = this.model!;
    for (const { on, name, lit, tint, ghost } of this.wanted) {
      if (!geo[name]) throw new Error(`errands.glb has no "${name}"`);
      let m = mat;
      if (lit || tint || ghost) {
        this.mats.push((m = twin(mat)));
        if (tint) m.color.copy(tint);
        if (lit) this.lights.push({ m, lit });
      }
      const o = new THREE.Mesh(geo[name], m);
      o.castShadow = o.receiveShadow = true;
      on.add(o);
      if (ghost) { m.alphaHash = true; this.ghosts.push({ m, meshes: [o], ghost }); }
    }
    this.wanted = [];
  }

  update(dt: number) {
    if (!this.model) { if ((this.waited += dt) > SETTLE) void this.arrive(); return; }
    for (const { m, lit } of this.lights) m.emissiveIntensity = lit.value;
    for (const { m, meshes, ghost } of this.ghosts) {
      m.opacity = ghost.value;
      for (const o of meshes) { o.visible = ghost.value > 0.01; o.castShadow = ghost.value > 0.6; }
    }
  }

  /** Frees the materials. The model itself stays loaded, and the groups belong to the world. */
  dispose() { this.gone = true; this.mats.forEach((m) => m.dispose()); }
}
