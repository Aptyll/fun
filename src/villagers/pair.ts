import * as THREE from 'three';
import type { Villager } from './villager';

const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4();

/**
 * Two people with one long thing between them. The first is sent somewhere as usual; the second walks exactly where the first one walked, `apart`
 * metres behind, so they get round corners. Update this instead of the two.
 */
export class Pair {
  private trail: { x: number; z: number }[] = [];
  private last: { x: number; z: number };

  constructor(readonly first: Villager, readonly second: Villager, readonly load: THREE.Object3D, readonly apart = 2.5) {
    const { x, z } = first.pos, s = Math.sin(first.heading), c = Math.cos(first.heading);
    for (let d = apart + 0.5; d > 0; d -= 0.1) this.trail.push({ x: x - s * d, z: z - c * d });
    this.trail.push({ x, z });
    this.last = { x, z };
    first.work('shoulder'); second.work(second.def.height < first.def.height * 0.7 ? 'overhead' : 'shoulder');
    second.place(x - s * apart, z - c * apart, first.heading);
    first.root.parent?.add(load);
    load.matrixAutoUpdate = false;
  }

  update(dt: number, eye?: THREE.Vector3) {
    const { first, second, trail, last } = this;
    first.update(dt, eye);
    if (Math.hypot(first.pos.x - last.x, first.pos.z - last.z) > 0.05) { this.last = { x: first.pos.x, z: first.pos.z }; trail.push(this.last); }
    // back along the trail, a straight line from one to the other long
    let i = trail.length - 1;
    while (i > 0 && Math.hypot(trail[i].x - first.pos.x, trail[i].z - first.pos.z) < this.apart) i--;
    const far = trail[i], near = trail[Math.min(trail.length - 1, i + 1)], df = Math.hypot(far.x - first.pos.x, far.z - first.pos.z), dn = Math.hypot(near.x - first.pos.x, near.z - first.pos.z);
    const k = df - dn > 1e-4 ? Math.min(1, Math.max(0, (df - this.apart) / (df - dn))) : 0, x = far.x + (near.x - far.x) * k, z = far.z + (near.z - far.z) * k;
    if (i > 1) trail.splice(0, i - 1);
    const moved = Math.hypot(x - second.pos.x, z - second.pos.z);
    second.follow({ x, z, heading: moved > 1e-4 ? Math.atan2(near.x - far.x, near.z - far.z) : second.heading, pace: dt ? moved / dt : 0 });
    second.update(dt, eye);
    // the load lies on both
    first.rest(a); second.rest(b);
    mid.copy(a).add(b).multiplyScalar(0.5);
    m.lookAt(a, b, UP).setPosition(mid);
    this.load.matrix.copy(m);
    this.load.matrixWorldNeedsUpdate = true;
  }

  /** Puts it down: both are free again. The load stays where it is until somebody takes it away. */
  end() { this.first.work(); this.second.work(); this.second.stop(); }
}
