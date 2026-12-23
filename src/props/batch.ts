import * as THREE from 'three';
import type { Kit } from '../world/assets';

/** Every prop and every flying splinter in one draw call: one mesh, one material, many small models. */
export class Batch {
  readonly mesh: THREE.BatchedMesh;
  private geo: Record<string, number> = {};

  constructor(kit: Kit, room: number) {
    let v = 0, i = 0;
    for (const g of Object.values(kit.geo)) { v += g.getAttribute('position').count; i += g.index!.count; }
    this.mesh = new THREE.BatchedMesh(room, v, i, kit.mat);
    for (const [n, g] of Object.entries(kit.geo)) this.geo[n] = this.mesh.addGeometry(g);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false; // each model is culled on its own
  }

  add(model: string, m: THREE.Matrix4, tint = 1): number {
    const i = this.mesh.addInstance(this.geo[model]);
    this.mesh.setMatrixAt(i, m);
    this.mesh.setColorAt(i, new THREE.Color(tint, tint, tint));
    return i;
  }

  move(i: number, m: THREE.Matrix4) { this.mesh.setMatrixAt(i, m); }
  show(i: number, on: boolean) { this.mesh.setVisibleAt(i, on); }
  become(i: number, model: string) { this.mesh.setGeometryIdAt(i, this.geo[model]); }
  dispose() { this.mesh.removeFromParent(); this.mesh.dispose(); }
}
