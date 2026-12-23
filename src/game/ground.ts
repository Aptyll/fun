import * as THREE from 'three';
import { BLOCKERS, edgeDist, heightAt, LEDGES, pathDist, SHEET, TELEPORTER } from '../world/layout';

const LEVEL = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
/** The ground a ray points at, such as the mouse's. Maps with ledges are searched from the top down, so the shelf below a rim can be pointed at; elsewhere the ground counts as level. */
export function underRay(ray: THREE.Ray, out: THREE.Vector3): boolean {
  if (LEDGES.length && ray.direction.y < -0.1) {
    for (let y = 1; y > -9; y -= 0.25) {
      ray.at((y - ray.origin.y) / ray.direction.y, out);
      if (edgeDist(out.x, out.z) > 0 && heightAt(out.x, out.z) > y - 0.25) return true;
    }
  }
  return ray.intersectPlane(LEVEL, out) !== null;
}

/** Height to stand at, paving and the teleporter's steps included. */
export function floorAt(x: number, z: number) {
  const d = Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]);
  if (d < 2.7) return heightAt(...TELEPORTER) + 0.12 + (d < 1.1 ? 0.38 : 0.5);
  return Math.max(SHEET, heightAt(x, z) + (pathDist(x, z) < 0 ? 0.08 : 0.02));
}

/** Moves a body over the ground: around props and `bodies`, and along the cliff edge instead of over it. */
export function glide(pos: { x: number; z: number }, dx: number, dz: number, radius = 0.35, bodies: Iterable<{ x: number; z: number; r: number }> = []) {
  let x = pos.x + dx, z = pos.z + dz;
  for (const all of [bodies, BLOCKERS]) for (const b of all) {
    const ex = x - b.x, ez = z - b.z, d2 = ex * ex + ez * ez, m = b.r + radius;
    if (m <= 0 || d2 >= m * m || d2 <= 1e-8) continue; // a negative size switches a blocker off
    const d = Math.sqrt(d2);
    x = b.x + (ex / d) * m; z = b.z + (ez / d) * m;
  }
  let edge = radius + 0.6;
  const next = edgeDist(x, z);
  if (next < edge) edge = Math.min(edge, edgeDist(pos.x, pos.z)); // a leap or a blow can end too far out: from there every step inland counts
  if (next < edge) {
    if (edgeDist(x, pos.z) >= edge) z = pos.z;
    else if (edgeDist(pos.x, z) >= edge) x = pos.x;
    else { x = pos.x; z = pos.z; }
  }
  pos.x = x; pos.z = z;
}
