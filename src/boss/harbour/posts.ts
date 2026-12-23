import * as THREE from 'three';
import { floorAt } from '../../game/ground';
import { type Light, PropGlow, Shine } from '../../props/glow';
import type { Kit } from '../../world/assets';
import { BLOCKERS } from '../../world/layout';
import { PLACE } from './tuning';

const GOLD = new THREE.Color(1.0, 0.62, 0.22), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Metres across which a post keeps the wind off, measured at the post. */
const SHELTER = 0.95;

/** One mooring post. It stops the gale for whoever stands behind it, and its rope catches a flying anchor chain. */
export interface Post { at: THREE.Vector3; up: boolean; mesh: THREE.Mesh; stump: THREE.Mesh; block: { x: number; z: number; r: number }; lamp: Light; lee: Light; beam: Light; mark: Light; /** Where it is safe from a gale now. */ safe: THREE.Vector3; fall: number; way: THREE.Vector3 }

export class Posts {
  readonly all: Post[];
  /** 0 to 1: shows the sheltered ground. */
  call = 0;

  constructor(kit: Kit, glow: PropGlow, scene: THREE.Object3D) {
    kit.mat.emissive.copy(GOLD); kit.mat.emissiveIntensity = 2.4;
    this.all = PLACE.posts.map(({ x, z }, i) => {
      const at = V(x, floorAt(x, z) - 0.04, z), mesh = new THREE.Mesh(kit.geo.post, kit.mat), stump = new THREE.Mesh(kit.geo.stump, kit.mat), block = { x, z, r: 0.5 };
      for (const m of [mesh, stump]) { m.position.copy(at); m.rotation.y = i * 2.1; m.castShadow = m.receiveShadow = true; scene.add(m); }
      stump.visible = false;
      BLOCKERS.push(block);
      return { at, up: true, mesh, stump, block, safe: V(), fall: 0, way: V(), lamp: glow.add(Shine.Halo, at.clone().setY(at.y + 1.48), GOLD, 1.1, 0.5), lee: glow.add(Shine.Seal, V(), GOLD, 1.15), beam: glow.add(Shine.Shaft, V(), GOLD, 1.25), mark: glow.add(Shine.Pool, at.clone().setY(at.y + 0.1), GOLD, 2.4, 0.2) };
    });
  }

  get standing() { return this.all.filter((p) => p.up); }

  /** The post a straight throw from `a` towards `b` would catch on, if any. */
  between(a: THREE.Vector3, b: THREE.Vector3, wide = 0.85): Post | null {
    const x = b.x - a.x, z = b.z - a.z, len = Math.hypot(x, z) || 1, hits = this.standing.map((p) => {
      const px = p.at.x - a.x, pz = p.at.z - a.z;
      return { p, along: (px * x + pz * z) / len, side: Math.abs(px * z - pz * x) / len };
    }).filter((h) => h.side < wide && h.along > 1.5 && h.along < len);
    return hits.sort((p, q) => p.along - q.along)[0]?.p ?? null;
  }

  /** Ways out from `from` that a post shelters: middle, half its opening, and how far the post is. */
  lees(from: THREE.Vector3) {
    return this.standing.map((p) => {
      const x = p.at.x - from.x, z = p.at.z - from.z, far = Math.max(1.2, Math.hypot(x, z));
      p.safe.set(p.at.x + (x / far) * 1.35, p.at.y + 0.14, p.at.z + (z / far) * 1.35);
      return { heading: Math.atan2(x, z), half: Math.atan2(SHELTER, far), far, post: p };
    }).sort((a, b) => a.heading - b.heading);
  }

  /** Tears a post out of the ground, towards `way`. The last one holds. */
  uproot(p: Post, way: THREE.Vector3) {
    if (!p.up || this.standing.length < 2) return false;
    p.up = false; p.fall = 0; p.way.copy(way).setY(0).normalize();
    p.stump.visible = true;
    p.block.r = -9; // nothing to bump into any more
    return true;
  }

  /** All stand again, as when the fight starts over. */
  restore() { for (const p of this.all) { p.up = true; p.stump.visible = false; p.block.r = 0.5; p.mesh.visible = true; p.mesh.position.copy(p.at); p.mesh.quaternion.setFromAxisAngle(V(0, 1, 0), p.at.x); } }

  update(dt: number, t: number) {
    const s = this.call * (0.8 + 0.2 * Math.sin(t * 7));
    for (const p of this.all) {
      p.lamp.power = p.up ? 0.5 + 0.9 * this.call : 0; p.mark.power = p.up ? 0.18 + 0.5 * this.call : 0;
      p.lee.at.copy(p.safe); p.lee.power = p.up ? s * 4 : 0;
      p.beam.at.copy(p.safe); p.beam.power = p.up ? s * 1.3 : 0;
      if (p.up || p.fall > 2.4) continue;
      p.fall += dt; // flies out, tumbles and sinks into the sand
      const k = p.fall, y = Math.max(0.3, 2.6 * k - 5.2 * k * k + 0.5) - Math.max(0, k - 1.5) * 1.2;
      p.mesh.position.copy(p.at).addScaledVector(p.way, Math.min(1.7, k * 2.6)).setY(p.at.y + y);
      p.mesh.quaternion.setFromAxisAngle(V(p.way.z, 0, -p.way.x), Math.min(1.62, k * 3.2));
      if (k > 2.3) p.mesh.visible = false;
    }
  }

  dispose() { for (const p of this.all) { p.mesh.removeFromParent(); p.stump.removeFromParent(); const i = BLOCKERS.indexOf(p.block); if (i >= 0) BLOCKERS.splice(i, 1); } }
}
