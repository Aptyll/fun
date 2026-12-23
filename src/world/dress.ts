import * as THREE from 'three';
import { sounds } from '../audio/ambience/sources';
import type { Assets, Kit } from './assets';
import { block, BLOCKERS, edgeDist, heightAt, ledgeAt, OUTLINE, type P2, pathDist, rimDist, rng, TELEPORTER } from './layout';
import { twin } from '../render/material';
import { instanced, place, type Placement, welded } from './scatter';

/** x, z, facing */
export type Lamp = [number, number, number];
export const lampHead = ([x, z, ry]: Lamp, [out, up]: [number, number] = [0.76, 2.4]) => new THREE.Vector3(x + Math.cos(ry) * out, heightAt(x, z) + up, z - Math.sin(ry) * out);

const STEP = 0.4; // metres: lower stones only brush the shins

/** Places hard props on a map: collects them by model, then draws each model in one go. */
export class Dresser {
  readonly r: () => number;
  private single: THREE.Mesh[] = [];
  private bag = new Map<Kit, Record<string, Placement[]>>();

  /** `caps` holds a cover of snow for some models, named cap_<model>, laid on wherever that model stands. */
  constructor(private A: Assets, seed: number, private caps?: Kit) { this.r = rng(seed); }

  put(k: Kit, name: string, m: THREE.Matrix4, tint = 1) {
    if (!k.geo[name]) throw new Error(`missing model ${name}`);
    let b = this.bag.get(k);
    if (!b) this.bag.set(k, (b = {}));
    (b[name] ??= []).push({ m, c: new THREE.Color(tint, tint, tint) });
    const x = m.elements[12] - TELEPORTER[0], z = m.elements[14] - TELEPORTER[1];
    if (this.caps?.geo[`cap_${name}`] && x * x + z * z > 20) this.put(this.caps, `cap_${name}`, m); // the warm pad stays clear
  }

  pick(p: string, n: number) { return p + Math.floor(this.r() * n); }

  /** Cliff faces all the way round the outline, each facing outward, with boulders and tumbled blocks on the lip.
   *  `clear` keeps the lip free of loose stone, for example where water runs over it; `bare` leaves out the cliff face too. `ring` is another outline than the map's own, such as a ledge's. */
  skirt(clear?: (x: number, z: number) => boolean, bare?: (x: number, z: number) => boolean, ring: P2[] = OUTLINE) {
    const { A } = this;
    const inside = (x: number, z: number) => ring === OUTLINE ? rimDist(x, z) > 0 : (ledgeAt(x, z)?.d ?? -1) > 0;
    let carry = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      let t = carry;
      for (; t < L; t += 3.5) {
        const x = a[0] + (dx * t) / L, z = a[1] + (dz * t) / L;
        let nx = dz / L, nz = -dx / L;
        if (inside(x + nx, z + nz)) { nx = -nx; nz = -nz; }
        const ry = Math.atan2(nx, nz) + (this.r() - 0.5) * 0.3, s = 0.95 + this.r() * 0.25;
        const face = this.pick('cliff', 3), sink = this.r() * 0.35, tint = 0.86 + this.r() * 0.2, way = ring === OUTLINE ? ledgeAt(x, z) : null, gap = (way?.d ?? -9) > -0.8, open = bare?.(x, z) || (gap && !way!.ledge.built);
        if (!open) this.put(A.cliffs, face, place(x - nx * 1.35, heightAt(x, z) - 0.05 - sink, z - nz * 1.35, ry, [s, 1, s]), tint);
        const put: Dresser['put'] = (...a) => { if (!open && !gap) this.put(...a); };
        // rim dressing: boulders and tumbled blocks right on the lip
        if (Math.hypot(x - TELEPORTER[0], z - TELEPORTER[1]) > 5.6 && !clear?.(x, z)) { // `open` still draws its random numbers, so the rest of the rim stays as it was
          if (this.r() < 0.55) put(A.stone, this.pick('rock', 5), place(x - nx * (0.4 + this.r()), heightAt(x, z) - 0.25, z - nz * (0.4 + this.r()), this.r() * 6.28, 0.8 + this.r() * 0.6), 0.95);
          if (this.r() < 0.3) put(A.stone, this.pick('block', 5), place(x - nx * (0.7 + this.r()), heightAt(x, z) - 0.2, z - nz * (0.7 + this.r()), this.r() * 6.28, 0.8 + this.r() * 0.3, (this.r() - 0.5) * 0.4, (this.r() - 0.5) * 0.4), 0.95);
        }
      }
      carry = t - L;
    }
  }

  /** The teleporter on its terrace of stepped blocks that jut out over the drop, to the right or (-1) to the left. Returns the pad's height. */
  terrace(side: 1 | -1 = 1) {
    const { A } = this;
    const [tx, tz] = TELEPORTER, ty = heightAt(tx, tz) + 0.12;
    this.put(A.machines, 'teleporter', place(tx, ty, tz, side > 0 ? 0 : 2.37));
    block(tx + 3.2 * side, tz - 1.2, 1.2);
    for (let i = 0; i < 46; i++) {
      const a = -0.9 + (i / 46) * 4.1, q = 3.5 + (i % 3) * 0.85 + this.r() * 0.3, x = tx + Math.cos(a) * q * side, z = tz + Math.sin(a) * q * 0.96;
      if (a > 2.0 && pathDist(x, z) > 0.2) continue;
      this.put(A.stone, this.pick('block', 5), place(x, ty - 1.05 - (i % 3) * 0.32 - this.r() * 0.25, z, Math.round(this.r() * 3) * 1.57 + 0.3 + (this.r() - 0.5) * 0.12, 1 + this.r() * 0.15), 0.78 + this.r() * 0.2);
    }
    // a second, lower ledge under it
    for (let i = 0; i < 20; i++) {
      const a = -0.5 + (i / 20) * 2.0, q = 5.2 + this.r() * 0.9;
      this.put(A.stone, this.pick('block', 5), place(tx + Math.cos(a) * q * side, ty - 2.4 - this.r() * 0.9, tz + Math.sin(a) * q, this.r() * 0.4 + 0.3, 1.25 + this.r() * 0.3), 0.75 + this.r() * 0.2);
    }
    return ty;
  }

  /** One stone model standing on the ground, with a round collision area. */
  ruin(n: string, x: number, z: number, ry: number, s = 1, dy = -0.12, rad = 1.1) {
    this.put(this.A.stone, n, place(x, heightAt(x, z) + dy, z, ry, s), 0.95);
    if (rad) block(x, z, rad);
  }

  wall(n: string, x: number, z: number, ry: number, s = 1) {
    this.ruin(n, x, z, ry, s, -0.15, 0);
    for (let k = -2; k <= 2; k++) block(x + Math.cos(ry) * k * 1.05 * s, z - Math.sin(ry) * k * 1.05 * s, 0.75);
  }

  machine(n: string, x: number, z: number, ry: number, s = 1, dy = 0, rad = 1) {
    this.put(this.A.machines, n, place(x, heightAt(x, z) + dy, z, ry, s));
    sounds(n, x, z);
    if (rad) block(x, z, rad);
  }

  /** Stones too tall to step over stop whoever walks into them, even where nobody gave them a collision area by hand. */
  private stop(stones: Record<string, Placement[]>) {
    const v = new THREE.Vector3(), g = this.A.stone.geo;
    for (const [n, list] of Object.entries(stones)) if (/^(rock|block)\d/.test(n)) for (const { m } of list) {
      const p = g[n].getAttribute('position'), x = m.elements[12], z = m.elements[14];
      if (edgeDist(x, z) < -1) continue; // out of reach
      const floor = heightAt(x, z), box = new THREE.Box2();
      for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p, i).applyMatrix4(m).y > floor + STEP) box.expandByPoint(new THREE.Vector2(v.x, v.z));
      if (box.isEmpty()) continue;
      const at = box.getCenter(new THREE.Vector2()), size = box.getSize(new THREE.Vector2()), r = (size.x + size.y) * 0.25 * 0.92; // stones are rounded, so a little less than the box
      if (r > 0.12 && !BLOCKERS.some((b) => Math.hypot(b.x - at.x, b.z - at.y) + r < b.r + 0.1)) block(at.x, at.y, r);
    }
  }

  /** Road lamps, one mesh each, because every lamp can be lit or dark by itself: see `lit` in world.ts. */
  lamps(lamps: Lamp[]) {
    const { geo, mat } = this.A.machines;
    lamps.forEach(([x, z, ry], i) => {
      const m = new THREE.Mesh(geo.lamp, twin(mat));
      m.applyMatrix4(place(x, heightAt(x, z) - 0.05, z, ry, 1.05));
      m.castShadow = m.receiveShadow = true;
      m.userData.lamp = i;
      this.single.push(m);
      sounds('lamp', x, z);
      block(x, z, 0.45);
    });
  }

  /** `weld`: kits whose models stand here only once or a few times. They become one mesh for each half of the map. */
  build(weld: Kit[] = []): THREE.Group {
    this.stop(this.bag.get(this.A.stone) ?? {});
    const root = new THREE.Group();
    for (const k of weld) {
      const all = Object.entries(this.bag.get(k) ?? {}).flatMap(([n, list]) => list.map(({ m }) => ({ geo: k.geo[n], m })));
      this.bag.delete(k);
      for (const half of [all.filter((p) => p.m.elements[12] < 0), all.filter((p) => p.m.elements[12] >= 0)]) if (half.length) root.add(welded(half, k.mat));
    }
    for (const [k, b] of this.bag) for (const [n, list] of Object.entries(b)) { const g = instanced(k.geo[n], k.mat, list, { cell: k === this.caps ? 50 : 22 }); g.name = n; root.add(g); }
    if (this.single.length) root.add(...this.single);
    return root;
  }
}
