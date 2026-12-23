import * as THREE from 'three';
import { twin } from '../render/material';
import { settled } from '../render/shadow';
import { prepare } from '../render/usher';
import { type Kit, kit } from '../world/assets';

const SETTLE = 0.5; // seconds of play before the models are fetched

const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0), was = new THREE.Matrix4();

/** Something that glows, from 0 to about 3. */
export interface Lit { value: number }

/**
 * The models quests add to a map, from public/models/errands.glb (tools/blender/errands.py). Pieces hang on groups that exist from the start,
 * so a quest can place and move them at once; the shapes appear when the file has arrived, a moment after play begins.
 */
export class Parts {
  private wanted: { on: THREE.Object3D; name: string; lit?: Lit; tint?: THREE.Color; ghost?: Lit; shadow?: boolean; fixed?: boolean }[] = [];
  private lights: { m: THREE.MeshStandardMaterial; lit: Lit }[] = [];
  private ghosts: { m: THREE.MeshStandardMaterial; mesh: THREE.Mesh; ghost: Lit; shadow: boolean }[] = [];
  /** Pieces that stand in several places, drawn in one go. */
  private rows: { mesh: THREE.InstancedMesh; on: THREE.Object3D[] }[] = [];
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

  /**
   * Hangs a piece on `on`. `lit` sets how brightly it glows, `ghost` how solid it is (0 to 1), and `tint` multiplies its paint. Leave the shadow off what is small or inside something else.
   * `fixed` is for what never moves: its shadow is drawn once. */
  put(on: THREE.Object3D, name: string, o: { lit?: Lit; tint?: THREE.Color; ghost?: Lit; shadow?: boolean; fixed?: boolean } = {}) { this.wanted.push({ on, name, ...o }); if (this.model) this.show(this.make()); }

  /** Fetches the models, trying again after a dropped connection. Safe to call often. */
  arrive() { return (this.coming ??= this.fetch()); }

  private async fetch() {
    while (!this.gone && !this.model) {
      try {
        const m = await kit('errands', { ground: 0.12, rim: 0.5, lit: 0.45 }, 0);
        if (this.gone) { m.mat.dispose(); return; }
        this.model = m;
        this.mats.push(m.mat);
        const add = this.make();
        await prepare(add.map((a) => a.mesh));
        if (!this.gone) this.show(add);
      } catch { await new Promise((r) => setTimeout(r, 5000)); }
    }
  }

  /** Turns everything asked for so far into meshes, and says where they belong. */
  private make() {
    const add: { to: THREE.Object3D; mesh: THREE.Mesh }[] = [];
    const { geo, mat } = this.model!;
    const plain = this.wanted.filter((w) => !w.lit && !w.tint && !w.ghost);
    for (const { on, name, lit, tint, ghost, fixed, shadow = !lit } of this.wanted) {
      if (!geo[name]) throw new Error(`errands.glb has no "${name}"`);
      const same = plain.filter((w) => w.name === name).map((w) => w.on);
      if (same.length > 1 && same.includes(on)) {
        if (same[0] !== on) continue;
        const mesh = new THREE.InstancedMesh(geo[name], mat, same.length);
        mesh.castShadow = shadow; mesh.receiveShadow = true;
        if (fixed) settled(mesh);
        mesh.frustumCulled = false; // they move, and stand far apart
        let top = on;
        while (top.parent && !(top.parent as THREE.Scene).isScene) top = top.parent;
        add.push({ to: top, mesh });
        this.rows.push({ mesh, on: same });
        continue;
      }
      let m = mat;
      if (lit || tint || ghost) {
        this.mats.push((m = twin(mat)));
        if (tint) m.color.copy(tint);
        if (lit) this.lights.push({ m, lit });
      }
      const o = new THREE.Mesh(geo[name], m);
      o.castShadow = shadow; o.receiveShadow = true;
      add.push({ to: on, mesh: o });
      if (ghost) { m.alphaHash = true; this.ghosts.push({ m, mesh: o, ghost, shadow }); }
    }
    this.wanted = [];
    return add;
  }

  private show(add: { to: THREE.Object3D; mesh: THREE.Mesh }[]) {
    for (const { to, mesh } of add) to.add(mesh);
    this.settle();
  }

  private settle() {
    for (const { mesh, on } of this.rows) {
      on.forEach((g, i) => {
        let seen = true;
        for (let o: THREE.Object3D | null = g; o; o = o.parent) seen &&= o.visible;
        if (seen) g.updateWorldMatrix(true, false);
        const now = seen ? g.matrixWorld : NOWHERE;
        mesh.getMatrixAt(i, was);
        for (let k = 0; k < 16; k++) if (Math.fround(now.elements[k]) !== was.elements[k]) { mesh.setMatrixAt(i, now); mesh.instanceMatrix.needsUpdate = true; break; } // what stands still keeps its shadow
      });
    }
  }

  update(dt: number) {
    if (!this.model) { if ((this.waited += dt) > SETTLE) void this.arrive(); return; }
    this.settle();
    for (const { m, lit } of this.lights) m.emissiveIntensity = lit.value;
    for (const { m, mesh, ghost, shadow } of this.ghosts) {
      m.opacity = ghost.value;
      mesh.visible = ghost.value > 0.01; mesh.castShadow = shadow && ghost.value > 0.6;
    }
  }

  /** Frees the materials. The model itself stays loaded, and the groups belong to the world. */
  dispose() { this.gone = true; this.rows.forEach((r) => r.mesh.dispose()); this.mats.forEach((m) => m.dispose()); }
}
