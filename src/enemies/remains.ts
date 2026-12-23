import * as THREE from 'three';
import { wrap } from '../game/ease';
import { floorAt } from '../game/ground';
import { BLOCKERS, edgeDist } from '../world/layout';
import type { Part } from './body';

// What is left of a beaten enemy. Its parts leave along the blow in a narrow fan, light ones first and the heaviest last, so they point away from
// whoever struck. They come to rest on a flat side, lie still for a moment, and sink into the ground one by one.

/** How one part leaves. Whatever is left out follows from its size. Speeds in metres a second, times in seconds. */
export interface Throw {
  /** Stays in place this long. */ wait?: number;
  /** Along the blow, and upward. */ go?: number; up?: number;
  /** Turns off the line of the blow, in radians. */ aside?: number;
  spin?: number;
  /** Slides on over the ground instead of catching on it. */ skids?: boolean;
  /** Comes to rest on other parts, this many metres up, or below 0 that deep in the ground. */ bed?: number;
  /** Keeps hold of what hangs on it: these parts stay fastened. */ holds?: readonly string[];
  /** Cloth with nobody in it: sinks into itself down to this share of its height, and spreads. */ slumps?: number;
  /** Comes to rest on its side with its top away from the player's eye, so what is in it shows. */ tips?: boolean;
  /** Sinks this much later than its turn. */ stays?: number;
}
/** How a kind of enemy ends. */
export interface Ending {
  /** Parts that lie around for a moment. All others vanish at once. Left out: all of them. */ lasting?: readonly string[];
  /** Half the opening of the fan, in radians. */ fan: number;
  /** For the heaviest part and the lightest. */ go: readonly [number, number]; up: readonly [number, number];
  /** Seconds from the blow until the first part sinks. */ lies: number;
  parts?: Readonly<Record<string, Throw>>;
}
export const ENDING: Ending = { fan: 0.42, go: [2.6, 5.4], up: [1.8, 3.4], lies: 1.9 };

const LAG = 0.11; // seconds the heaviest part leaves after the lightest
const BRIEF = 0.16; // seconds in which parts that leave nothing behind vanish
const TURN = 0.12, ALL = 0.8, SINK = 0.5; // between two parts sinking, at most for all of them together, and how long each takes
const FALL = 16;
const AWAY = Math.PI; // the way the player looks over the ground
export const HIDDEN = 1e-3; // scale of a part nobody should see; 0 would break its matrix

interface Piece {
  bone: THREE.Bone; name: string; p: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3; mid: THREE.Vector3; half: THREE.Vector3;
  wait: number; sinks: number; bed: number; skids: boolean; brief: boolean; rest: boolean; landed: boolean; depth: number; slumps: number; tips: boolean;
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), AXES = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], BOX = new THREE.Box3(), UP = new THREE.Vector3(0, 1, 0);

export class Remains {
  private pieces: Piece[] = [];
  private walls: typeof BLOCKERS;
  private last = 0;
  /** The direction of the blow. */
  readonly way: THREE.Vector3;
  /** Seconds since the blow. */
  age = 0;
  /** Runs when a part first comes down: where, how hard (metres a second), and its size across. */
  onLand?: (at: THREE.Vector3, speed: number, size: number) => void;

  /** Takes the parts of a body in the pose they have now. `way` is the direction of the blow over the ground, `force` 1 for a plain blow. */
  constructor(private root: THREE.Object3D, parts: Record<string, Part>, way: THREE.Vector3, force: number, readonly end: Ending, rnd: () => number) {
    this.way = way.clone();
    root.updateMatrixWorld(true);
    const s = root.scale.x, base = root.position, all = Object.values(parts), world = all.map((p) => p.bone.matrixWorld.clone()), held = new Map<string, string>(), line = Math.atan2(way.x, way.z);
    const stays = (n: string) => !end.lasting || end.lasting.includes(n);
    for (const [name, t] of Object.entries(end.parts ?? {})) for (const h of t.holds ?? []) held.set(h, name);
    this.walls = BLOCKERS.filter((b) => Math.hypot(b.x - base.x, b.z - base.z) < b.r + 8);
    root.rotation.set(0, 0, 0);
    root.updateMatrixWorld(true);
    all.forEach((part, i) => {
      const { bone, joint } = part, pos = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3();
      world[i].decompose(pos, q, size);
      if (held.has(joint.name)) { if (!stays(joint.name)) bone.scale.setScalar(HIDDEN); return; }
      BOX.copy(joint.box);
      for (const h of end.parts?.[joint.name]?.holds ?? []) if (parts[h] && stays(h)) BOX.union(parts[h].joint.box.clone().translate(parts[h].rest)); // they lie as one piece
      const mid = BOX.getCenter(new THREE.Vector3()), hidden = size.x < s * HIDDEN * 2;
      root.add(bone);
      bone.quaternion.copy(q);
      bone.scale.setScalar(hidden ? HIDDEN : 1);
      const p = pos.sub(base).divideScalar(s).add(A.copy(mid).applyQuaternion(q)), half = BOX.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      if (hidden) return;
      this.pieces.push({ bone, name: joint.name, p, v: new THREE.Vector3(), w: new THREE.Vector3(), mid, half, wait: 0, sinks: 0, bed: 0, skids: false, brief: !stays(joint.name), rest: false, landed: false, depth: 0, slumps: 1, tips: false });
    });
    const bulk = (c: Piece) => c.half.x * c.half.y * c.half.z, lying = this.pieces.filter((c) => !c.brief).sort((a, b) => bulk(a) - bulk(b)), most = Math.max(...lying.map(bulk), 1e-6);
    this.pieces.forEach((c) => {
      const t = end.parts?.[c.name] ?? {}, heavy = Math.cbrt(bulk(c) / most), across = c.p.x * Math.cos(line) - c.p.z * Math.sin(line); // what stood to one side leaves to that side
      const a = line + (t.aside ?? THREE.MathUtils.clamp(across * 0.7, -0.6, 0.6) * end.fan + (rnd() - 0.5) * 1.3 * end.fan);
      const go = ((t.go ?? THREE.MathUtils.lerp(end.go[1], end.go[0], heavy) * (0.85 + 0.3 * rnd())) * force) / s, up = ((t.up ?? THREE.MathUtils.lerp(end.up[1], end.up[0], heavy) * (0.8 + 0.4 * rnd())) * Math.sqrt(force)) / s;
      c.v.set(Math.sin(a) * go, up, Math.cos(a) * go);
      // it tumbles head over heels the way it flies, never evenly
      c.w.set(Math.cos(a), 0, -Math.sin(a)).multiplyScalar((t.spin ?? 9 * (1.25 - heavy * 0.8)) * force).add(A.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(4 * (1.2 - heavy)));
      c.wait = t.wait ?? LAG * heavy;
      c.skids = !!t.skids;
      c.slumps = t.slumps ?? 1; c.tips = !!t.tips;
      c.bed = (t.bed ?? 0) / s;
      c.sinks = end.lies + Math.max(0, lying.indexOf(c)) * Math.min(TURN, ALL / lying.length) + (t.stays ?? 0);
    });
    this.last = Math.max(0, ...lying.map((c) => c.sinks)) + SINK;
  }

  /** Clears the ground: whatever still lies begins to sink. */
  hasten() { const first = Math.min(...this.pieces.filter((c) => !c.brief).map((c) => c.sinks), Infinity); if (this.age < first && first < Infinity) for (const c of this.pieces) c.sinks -= first - this.age; }

  /** Where a part is by now, in the world, and how fast it moves over the ground. Null when it is gone. */
  where(name: string, out: THREE.Vector3): number | null {
    const c = this.pieces.find((c) => c.name === name);
    if (!c || c.brief || c.depth >= 1) return null;
    out.copy(c.p).multiplyScalar(this.root.scale.x).add(this.root.position);
    return this.age < c.wait || c.rest ? 0 : Math.hypot(c.v.x, c.v.z) * this.root.scale.x;
  }

  /** Moves the parts. True once nothing is left to see. */
  update(dt: number): boolean {
    this.age += dt;
    let left = false;
    for (const c of this.pieces) {
      const { bone } = c;
      if (c.brief) {
        const k = 1 - THREE.MathUtils.smoothstep(this.age, 0.02, BRIEF);
        if (bone.scale.x <= HIDDEN) continue;
        bone.scale.setScalar(Math.max(HIDDEN, k));
      } else if (c.depth >= 1) continue;
      left = true;
      if (this.age < c.wait) continue;
      if (c.slumps < 1) {
        const k = THREE.MathUtils.smoothstep(this.age - c.wait, 0, 0.42), y = 1 + (c.slumps - 1) * k;
        c.half.y *= y / bone.scale.y;
        bone.scale.set(1 + (1 - y) * 0.3, y, 1 + (1 - y) * 0.3);
      }
      if (!c.rest) this.fly(c, dt);
      if (!c.brief && this.age > c.sinks) {
        c.depth = Math.min(1, (this.age - c.sinks) / SINK);
        if (c.depth === 1) { bone.scale.setScalar(HIDDEN); continue; }
      }
      bone.position.copy(c.p).sub(A.copy(c.mid).multiply(bone.scale).applyQuaternion(bone.quaternion));
      bone.position.y -= c.depth * c.depth * (this.tall(c) * 2 + c.bed + 0.06);
    }
    return !left || this.age > this.last;
  }

  /** From its middle down to its lowest corner, the way it is turned now. */
  private tall(c: Piece) {
    AXES[0].set(1, 0, 0); AXES[1].set(0, 1, 0); AXES[2].set(0, 0, 1);
    for (const a of AXES) a.applyQuaternion(c.bone.quaternion);
    return (Math.abs(AXES[0].y) * c.half.x + Math.abs(AXES[1].y) * c.half.y + Math.abs(AXES[2].y) * c.half.z) * 0.86; // parts are rounder than their boxes
  }

  private fly(c: Piece, dt: number) {
    const base = this.root.position, s = this.root.scale.x, { bone, p, v, w } = c;
    v.y -= (FALL / s) * dt;
    p.addScaledVector(v, dt);
    let x = base.x + p.x * s, z = base.z + p.z * s;
    for (const b of this.walls) { // off a wall or a pillar, not through it
      const ex = x - b.x, ez = z - b.z, d = Math.hypot(ex, ez), m = b.r + Math.min(c.half.x, c.half.z) * s * 0.7;
      if (b.r <= 0 || d >= m || d < 1e-4 || (b.low && p.y * s > 0.8)) continue;
      const nx = ex / d, nz = ez / d, into = v.x * nx + v.z * nz;
      x = b.x + nx * m; z = b.z + nz * m; p.x = (x - base.x) / s; p.z = (z - base.z) / s;
      if (into < 0) { v.x -= nx * into * 1.3; v.z -= nz * into * 1.3; }
    }
    const spin = w.length() * dt;
    if (spin > 1e-5) bone.quaternion.premultiply(Q.setFromAxisAngle(A.copy(w).normalize(), spin));
    if (edgeDist(x, z) < 0) { if (p.y < -14) { c.depth = 1; bone.scale.setScalar(HIDDEN); } return; } // over the edge, and down into the mist
    const tall = this.tall(c), ground = (floorAt(x, z) - base.y) / s + c.bed, over = p.y - tall - ground;
    if (over > 0.02) return;
    // on the ground: it tips onto the flat side that is nearest
    let best = -9, up = AXES[1], sign = 1;
    const wide = Math.max(c.half.x, c.half.y, c.half.z);
    [c.half.x, c.half.y, c.half.z].forEach((h, i) => { const k = Math.abs(AXES[i].y) - (2 * h) / wide; if (k > best && !(c.tips && i === 1)) { best = k; up = AXES[i]; sign = Math.sign(up.y) || 1; } });
    const axis = B.copy(up).multiplyScalar(sign), off = axis.angleTo(UP);
    if (!c.brief && off > 1e-3) bone.quaternion.premultiply(Q.setFromAxisAngle(A.crossVectors(axis, UP).normalize(), off * (1 - Math.exp(-11 * dt))));
    if (over < 0) p.y -= over;
    if (c.tips) bone.quaternion.premultiply(Q.setFromAxisAngle(UP, wrap(AWAY - Math.atan2(AXES[1].x, AXES[1].z)) * (1 - Math.exp(-5 * dt)))); // a lantern rolls round before it lies still
    const hard = -v.y * s;
    if (!c.landed) { c.landed = true; if (!c.brief) this.onLand?.(A.set(x, floorAt(x, z), z).clone(), hard, wide * 2 * s); }
    const hop = hard > 1.4 && c.bed === 0;
    if (v.y < 0) v.y = hop ? -v.y * (c.skids ? 0.18 : 0.34) : 0;
    if (hop && !c.skids) { v.x *= 0.72; v.z *= 0.72; }
    const drag = Math.exp(-(c.skids ? 1.5 : 6.5) * dt), turn = Math.exp(-(c.skids ? 5 : 10) * dt);
    v.x *= drag; v.z *= drag; w.x *= turn; w.z *= turn; w.y *= c.skids ? Math.exp(-1.1 * dt) : turn;
    const go = Math.hypot(v.x, v.z) * s;
    if (c.skids && go > 0) { const k = Math.max(0, 1 - (2.6 * dt) / go); v.x *= k; v.z *= k; w.y *= k; } // friction stops it dead in the end
    if (go < 0.05 && off < 0.03 && v.y === 0 && this.age > c.wait + (c.tips ? 1.4 : 0.5)) c.rest = true;
  }
}
