import { BLOCKERS, edgeDist, heightAt, pathDist, SHEET, TELEPORTER } from '../world/layout';

/** Height to stand at, paving and the teleporter's steps included. */
export function floorAt(x: number, z: number) {
  const d = Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]);
  if (d < 2.7) return heightAt(...TELEPORTER) + 0.12 + (d < 1.1 ? 0.38 : 0.5);
  return Math.max(SHEET, heightAt(x, z) + (pathDist(x, z) < 0 ? 0.08 : 0.02));
}

/** Moves a body over the ground: around props and `bodies`, and along the cliff edge instead of over it. */
export function glide(pos: { x: number; z: number }, dx: number, dz: number, radius = 0.35, bodies: Iterable<{ x: number; z: number; r: number }> = []) {
  let x = pos.x + dx, z = pos.z + dz;
  const clear = (b: { x: number; z: number; r: number }) => {
    const ex = x - b.x, ez = z - b.z, d = Math.hypot(ex, ez), m = b.r + radius;
    if (d < m && d > 1e-4) { x = b.x + (ex / d) * m; z = b.z + (ez / d) * m; }
  };
  for (const b of bodies) clear(b);
  for (const b of BLOCKERS) clear(b);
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
