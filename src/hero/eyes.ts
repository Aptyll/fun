import * as THREE from 'three';

const NEAR = 0.075; // how far from its middle an eye reaches
const BEHIND = 0.15, TURN = 0.17, NOD = 0.12; // the eyes lie on a ball of darkness: its middle is this far behind them, and they glide round it by these angles
const EVERY = 4.6, SHUT = 0.17; // seconds between blinks, about, and for one

interface Eye { at: THREE.Vector3; ids: number[]; from: Float32Array; slant: number; long: number }

/** The hero's two eyes, which are part of the head's own mesh: finds them there, and opens, closes and turns them. */
export class Eyes {
  private eyes: Eye[];
  private shown = { lids: 1, x: 0, y: 0, gentle: 0, bow: 0 };
  private turn = new THREE.Matrix4();
  private pivot = new THREE.Vector3();

  /** `rest` is where the head's joint stands in the unposed model, and `middles` are the eyes measured from it. `body` must own its positions. */
  constructor(private body: THREE.BufferGeometry, private rest: THREE.Vector3, private middles: THREE.Vector3[]) {
    const pos = body.getAttribute('position'), v = new THREE.Vector3();
    this.eyes = middles.map((m) => {
      const at = m.clone().add(rest), ids = island(body, at), from = new Float32Array(ids.length * 3);
      let xx = 0, xy = 0, yy = 0;
      ids.forEach((id, i) => {
        v.fromBufferAttribute(pos, id).toArray(from, i * 3);
        v.sub(at); xx += v.x * v.x; xy += v.x * v.y; yy += v.y * v.y;
      });
      // how long and narrow it is, 0 to 1, and which way that points; a tall one counts as level
      const slant = 0.5 * Math.atan2(2 * xy, xx - yy), tall = Math.abs(slant) > 0.9;
      return { at, ids, from, long: tall ? 0 : THREE.MathUtils.smoothstep(Math.hypot(xx - yy, 2 * xy) / (xx + yy || 1), 0.4, 0.54), slant: tall ? 0 : slant };
    });
    const [l, r] = this.eyes, long = (l.long + r.long) / 2, slant = (l.slant - r.slant) / 2; // the model's own small differences would show as a squint
    l.long = r.long = long; l.slant = slant; r.slant = -slant;
    this.pivot.set(0, (middles[0].y + middles[1].y) / 2, (middles[0].z + middles[1].z) / 2 - BEHIND);
  }

  /** How many corners of the model each eye was found to have. */
  get found() { return this.eyes.map((e) => e.ids.length); }

  /** `lids` 0 shut to 1 open; `x` and `y` -1 to 1, towards his left and up; `gentle` 1 is level and round instead of slanted for a fight.
   *  `bow` is how far the head hangs, in radians: the outer ends of the eyes lie further back, so on a bowed head they seem to rise, which looks cross. Gentle eyes make up for it. */
  set(lids: number, x: number, y: number, gentle = 0, bow = 0) {
    const { shown } = this;
    lids = THREE.MathUtils.clamp(lids, 0, 1); x = THREE.MathUtils.clamp(x, -1, 1); y = THREE.MathUtils.clamp(y, -1, 1); gentle = THREE.MathUtils.clamp(gentle, 0, 1); bow = gentle && THREE.MathUtils.clamp(bow, 0, 1.1);
    if (Math.abs(lids - shown.lids) + Math.abs(x - shown.x) + Math.abs(y - shown.y) + Math.abs(gentle - shown.gentle) + Math.abs(bow - shown.bow) < 1e-3 && (lids > 0) === (shown.lids > 0) && (lids < 1) === (shown.lids < 1) && (gentle > 0) === (shown.gentle > 0)) return;
    Object.assign(shown, { lids, x, y, gentle, bow });
    this.turn.makeRotationFromEuler(new THREE.Euler(-y * NOD, x * TURN, 0, 'YXZ'));
    const pos = this.body.getAttribute('position') as THREE.BufferAttribute, p = new THREE.Vector3(), drop = 1.35 * Math.tan(bow) * gentle, mid = this.pivot.clone().add(this.rest);
    pos.clearUpdateRanges();
    for (const { at, ids, from, slant, long } of this.eyes) {
      const level = -slant * (1 + 0.65 * long) * gentle, // the upper edge of a long eye is steeper than the eye
         c = Math.cos(level), n = Math.sin(level), wide = 1 - 0.14 * gentle * long, tall = 1 + 0.38 * gentle * long;
      const a = slant * long * (1 - gentle), ax = Math.cos(a), ay = Math.sin(a); // lids meet along the slant; the rounder the eye, the more level they close
      let low = Infinity, high = 0;
      ids.forEach((id, i) => {
        p.fromArray(from, i * 3).sub(at);
        const u = (c * p.x - n * p.y) * wide, v = (n * p.x + c * p.y) * tall, l = u * ax + v * ay; // the rest of u and v is height between the lids
        p.x = ax * l + (u - ax * l) * lids; p.y = ay * l + (v - ay * l) * lids;
        p.y += p.z * drop;
        if (lids === 0) p.set(0, 0, 0); // nothing left to draw
        p.add(at).sub(mid).applyMatrix4(this.turn).add(mid);
        pos.setXYZ(id, p.x, p.y, p.z);
        low = Math.min(low, id); high = Math.max(high, id);
      });
      if (ids.length) pos.addUpdateRange(low * 3, (high - low + 1) * 3);
    }
    pos.needsUpdate = true;
  }

  /** Where eye `i` is now, measured from the head's joint. */
  at(i: number, out: THREE.Vector3) { return out.copy(this.middles[i]).sub(this.pivot).applyMatrix4(this.turn).add(this.pivot); }
}

/** Now and then the lids fall for a moment. The same at the same time `t`, so pictures can be repeated. */
export function blink(t: number) {
  const n = Math.floor(t / EVERY), r = Math.sin(n * 91.7 + 3.1) * 4373.13, k = (t - n * EVERY - (0.3 + 0.6 * (r - Math.floor(r))) * (EVERY - SHUT)) / SHUT;
  return k <= 0 || k >= 1 ? 1 : 1 - Math.min(1, Math.sin(k * Math.PI) * 1.25);
}

/** The separate piece of a mesh whose middle is nearest to `at`. Corners in one place count as joined. */
function island(g: THREE.BufferGeometry, at: THREE.Vector3) {
  const pos = g.getAttribute('position'), index = g.index!, v = new THREE.Vector3(), root = new Map<number, number>(), places = new Map<string, number>();
  const top = (i: number): number => { let r = i; while (root.get(r) !== r) r = root.get(r)!; root.set(i, r); return r; };
  for (let i = 0; i < pos.count; i++) {
    if (v.fromBufferAttribute(pos, i).distanceTo(at) > NEAR * 1.4) continue;
    const key = `${Math.round(v.x * 2e4)},${Math.round(v.y * 2e4)},${Math.round(v.z * 2e4)}`, same = places.get(key);
    root.set(i, same ?? i);
    if (same === undefined) places.set(key, i);
  }
  const cut = new Set<number>(); // pieces that go on past the eye
  for (let i = 0; i < index.count; i += 3) {
    const all = [index.getX(i), index.getX(i + 1), index.getX(i + 2)], near = all.filter((k) => root.has(k));
    for (const k of near) { root.set(top(k), top(near[0])); if (near.length < 3) cut.add(k); }
  }
  const torn = new Set([...cut].map(top)), pieces = new Map<number, number[]>();
  for (const i of root.keys()) { const r = top(i); if (!torn.has(r)) pieces.set(r, [...(pieces.get(r) ?? []), i]); }
  let best: number[] = [], least = 0.02;
  for (const ids of pieces.values()) {
    const m = new THREE.Vector3();
    for (const i of ids) m.add(v.fromBufferAttribute(pos, i));
    const d = m.divideScalar(ids.length).distanceTo(at);
    if (d < least) { least = d; best = ids; }
  }
  return best;
}
