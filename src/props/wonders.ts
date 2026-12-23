import * as THREE from 'three';
import { floorAt } from '../game/ground';
import type { Hero } from '../hero/hero';
import type { Pipeline } from '../render/pipeline';
import { BLOCKERS, block, edgeDist } from '../world/layout';
import { place } from '../world/scatter';
import type { Chest } from './chest';
import { type Light, Shine } from './glow';
import type { Puzzle } from './plan';
import { type Rig, target } from './puzzles';
import { Funnel } from './whirl';

// Puzzles that belong to one place each: flowers for the moonlit garden, light for the crystal cave, wind for the desert.

const MOON = new THREE.Color(0.42, 0.62, 1.0), GLASS = new THREE.Color(0.24, 0.92, 0.86), SAND = new THREE.Color(1.0, 0.72, 0.36);
const up = (p: THREE.Vector3, y: number) => p.clone().setY(p.y + y);
const turnY = (a: number) => new THREE.Matrix4().makeRotationY(a), turnX = (a: number) => new THREE.Matrix4().makeRotationX(a);

const OPENS_IN = 2.2, NEAR = 1.9, STARTLED = 5;
/** Two rings of petals: how many, how large, how far they lean out when open, and where they start round the stem. */
const RINGS = [{ n: 6, s: 1, open: 1.32, from: 0 }, { n: 5, s: 0.72, open: 0.82, from: 0.5 }];
const SIZE = 1.35, HEART = 0.62 * SIZE; // height of the flower on its stem, as built in tools/blender/props.py

/** Moonflowers open for whoever stands still beside them. */
export class Moonflowers {
  readonly parts: { pos: THREE.Vector3; open: number; shown: number; done: boolean; ry: number; petals: number[]; halo: Light; pool: Light }[] = [];
  private solved: boolean;
  private last = new THREE.Vector3();

  constructor(p: Extract<Puzzle, { kind: 'moonflowers' }>, readonly chest: Chest, private rig: Rig) {
    this.solved = chest.opened;
    p.at.forEach(([x, z], n) => {
      const pos = new THREE.Vector3(x, floorAt(x, z) - 0.03, z), ry = n * 1.7, { batch, glow } = rig;
      batch.add('bloom_stem', place(x, pos.y, z, ry, SIZE));
      const f = { pos, ry, open: this.solved ? 1 : 0, shown: -1, done: this.solved, petals: RINGS.flatMap((r) => Array.from({ length: r.n }, () => batch.add('bloom_petal', new THREE.Matrix4()))),
        halo: glow.add(Shine.Halo, up(pos, HEART + 0.3), MOON, 1.5), pool: glow.add(Shine.Pool, up(pos, 0.12), MOON, 1.9) };
      this.parts.push(f);
      block(x, z, 0.32);
    });
  }

  /** Fighting nearby shuts every flower that is not fully open yet. */
  private startle(at: THREE.Vector3) {
    for (const f of this.parts) if (!f.done && f.open > 0.05 && Math.hypot(at.x - f.pos.x, at.z - f.pos.z) < STARTLED) { f.open = 0; this.rig.tell('out', f.pos); }
  }

  update(dt: number, t: number, hero: Hero) {
    const still = Math.hypot(hero.pos.x - this.last.x, hero.pos.z - this.last.z) < 0.4 * dt;
    this.last.copy(hero.pos);
    if (hero.doing && hero.doing !== 'roll') this.startle(hero.pos);
    this.parts.forEach((f, n) => {
      if (!f.done) {
        const near = Math.hypot(hero.pos.x - f.pos.x, hero.pos.z - f.pos.z) < NEAR;
        f.open = Math.min(1, Math.max(0, f.open + (near && still ? dt / OPENS_IN : -dt * 0.9)));
        if (f.open === 1) {
          f.done = true;
          this.rig.fx.burst(up(f.pos, HEART + 0.2), MOON, 0.6, f.pos.y);
          this.rig.tell('bloom', f.pos, this.parts.filter((o) => o.done).length - 1);
          if (this.parts.every((o) => o.done)) {
            this.solved = true;
            this.parts.forEach((o) => this.rig.fx.stream(up(o.pos, HEART + 0.2), up(this.chest.pos, 0.5), MOON));
            this.rig.tell('solved', this.chest.pos);
            this.chest.unseal();
          }
        }
      }
      const breath = 0.5 + 0.5 * Math.sin(t * 1.3 + n * 2);
      f.halo.power = 0.2 + 0.1 * breath + f.open * 0.32; f.pool.power = 0.16 + f.open * 0.5;
      const shown = f.shown + (f.open - f.shown) * (f.shown < 0 ? 1 : 1 - Math.exp(-9 * dt));
      if (Math.abs(shown - f.shown) > 0.0005) { f.shown = shown; this.pose(f); }
    });
  }

  private pose(f: Moonflowers['parts'][number]) {
    let k = 0;
    const base = place(f.pos.x, f.pos.y + HEART, f.pos.z, f.ry);
    for (const r of RINGS) for (let i = 0; i < r.n; i++) {
      const o = f.shown * f.shown * (3 - 2 * f.shown), size = SIZE * r.s * (0.8 + 0.2 * o);
      this.rig.batch.move(f.petals[k++], base.clone().multiply(turnY(((i + r.from) / r.n) * 6.2832)).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.05 * SIZE)).multiply(turnX(0.06 + r.open * o)).multiply(new THREE.Matrix4().makeScale(size, size, size)));
    }
  }

}

const STEP = Math.PI / 3, BEAM_AT = 1.22, FAR = 8;

/** Crystals that hand a beam of light on, each turned by a blow, until it falls on the chest. */
export class Beam {
  readonly parts: { pos: THREE.Vector3; goal: number; left: number; turned: number; gem: number; line: Light; halo: Light; reach: number; lit: number; /** How far the ground goes along the last heading looked at. */ rim: { a: number; d: number } }[] = [];
  private first: Light; private solved: boolean;

  constructor(p: Extract<Puzzle, { kind: 'beam' }>, readonly chest: Chest, private rig: Rig) {
    const { batch, glow, fight } = rig, [fx, fz] = p.from, from = new THREE.Vector3(fx, floorAt(fx, fz) - 0.03, fz);
    this.solved = chest.opened;
    batch.add('prism_foot', place(fx, from.y, fz, 0.4)); batch.add('prism', place(fx, from.y, fz, 0.4));
    block(fx, fz, 0.36);
    glow.add(Shine.Halo, up(from, BEAM_AT), GLASS, 1.5, 1.1); glow.add(Shine.Pool, up(from, 0.12), GLASS, 2.2, 0.5);
    const at = p.at.map(([x, z]) => new THREE.Vector3(x, floorAt(x, z) - 0.03, z));
    this.first = glow.add(Shine.Beam, up(from, BEAM_AT), GLASS, 0.3, 0.9);
    this.first.to = up(at[0], BEAM_AT);
    at.forEach((pos, n) => {
      const next = at[n + 1] ?? chest.pos, goal = Math.atan2(next.x - pos.x, next.z - pos.z), left = this.solved ? 0 : p.turns[n] % 6;
      batch.add('prism_foot', place(pos.x, pos.y, pos.z, n));
      block(pos.x, pos.z, 0.36);
      const c = { pos, goal, left, turned: left, gem: batch.add('prism', new THREE.Matrix4()), line: glow.add(Shine.Beam, up(pos, BEAM_AT), GLASS, 0.3), halo: glow.add(Shine.Halo, up(pos, BEAM_AT), GLASS, 1.2), reach: 0, lit: 0, rim: { a: NaN, d: 0 } };
      c.line.to = up(pos, BEAM_AT);
      this.parts.push(c);
      this.pose(c);
      fight.add(target('crystal', pos, 1.9, () => {
        if (this.solved) return;
        c.left = (c.left + 5) % 6; // always the same way round, so counting works
        rig.tell('turn', pos);
      }));
    });
  }

  private pose(c: Beam['parts'][number]) { this.rig.batch.move(c.gem, place(c.pos.x, c.pos.y, c.pos.z, c.goal - c.turned * STEP)); }

  /** How far light gets along a heading before something stands in its way. */
  private clear(c: Beam['parts'][number], a: number): number {
    const sx = Math.sin(a), sz = Math.cos(a);
    if (c.rim.a !== a) { // the edge of the ground stays where it is, so it is only looked for when the crystal turns
      c.rim = { a, d: FAR };
      for (let d = 0.8; d < FAR; d += 0.25) if (edgeDist(c.pos.x + sx * d, c.pos.z + sz * d) < 0) { c.rim.d = d; break; }
    }
    const near = BLOCKERS.filter((b) => { const x = b.x - c.pos.x, z = b.z - c.pos.z; return Math.abs(x * sz - z * sx) < b.r && x * sx + z * sz > -b.r; });
    for (let d = 0.8; d < c.rim.d; d += 0.25) {
      const x = c.pos.x + sx * d, z = c.pos.z + sz * d;
      if (near.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < b.r * b.r)) return d;
    }
    return c.rim.d;
  }

  update(dt: number) {
    let lit = true; // the first crystal always has light
    this.parts.forEach((c, n) => {
      const way = ((c.turned - c.left + 9) % 6) - 3; // shortest way round, in steps
      if (Math.abs(way) > 0.001) { c.turned = (c.turned - way * (1 - Math.exp(-11 * dt)) + 6) % 6; if (Math.abs(way) < 0.01) c.turned = c.left; this.pose(c); }
      const right = c.turned === 0 && c.left === 0, next = this.parts[n + 1]?.pos ?? up(this.chest.pos, 0.5 - BEAM_AT), a = c.goal - c.turned * STEP;
      c.lit += ((lit ? 1 : 0) - c.lit) * (1 - Math.exp(-8 * dt));
      c.line.power = c.lit * 0.9; c.halo.power = 0.12 + c.lit * 0.8;
      if (c.lit > 0.01) {
        const far = right ? Math.hypot(next.x - c.pos.x, next.z - c.pos.z) : this.clear(c, a);
        c.reach = right ? Math.min(far, c.reach + 22 * dt) : Math.min(far, Math.max(1, c.reach));
        const x = c.pos.x + Math.sin(a) * c.reach, z = c.pos.z + Math.cos(a) * c.reach;
        c.line.to!.set(x, right ? THREE.MathUtils.lerp(c.pos.y, next.y, c.reach / far) + BEAM_AT : Math.max(floorAt(x, z) + 0.2, c.pos.y + BEAM_AT), z);
        if (!right) c.reach = far;
        lit = lit && right && c.reach >= far;
      } else lit = false;
    });
    if (!lit || this.solved) return;
    this.solved = true;
    this.rig.tell('solved', this.chest.pos);
    this.chest.unseal();
  }
}

const PACE = 5.0, KEEP = 6.5, PATIENCE = 1.6;

/** A whirlwind to run after. It leaves when the hero steps up to it, and sinks back to where it began if the hero falls behind. */
export class Whirl {
  readonly parts: { pos: THREE.Vector3 }[]; readonly pos = new THREE.Vector3();
  private funnel: Funnel; private shine: Light; private heart: Light;
  private state: 'waits' | 'runs' | 'sinks' | 'gone'; private leg = 0; private power = 0; private alone = 0; private grit = 0;

  constructor(p: Extract<Puzzle, { kind: 'whirl' }>, readonly chest: Chest, private rig: Rig, pipe: Pipeline, air: THREE.Object3D) {
    this.parts = p.at.map(([x, z]) => ({ pos: new THREE.Vector3(x, floorAt(x, z), z) }));
    this.state = chest.opened ? 'gone' : 'waits';
    this.pos.copy(this.parts[0].pos);
    this.funnel = new Funnel(pipe);
    this.shine = rig.glow.add(Shine.Pool, this.pos, SAND, 2.2); this.heart = rig.glow.add(Shine.Halo, this.pos, SAND, 1.7);
    air.add(this.funnel.mesh);
  }

  get running() { return this.state === 'runs'; }

  update(dt: number, _t: number, hero: Hero) {
    const { pos, rig } = this, off = Math.hypot(hero.pos.x - pos.x, hero.pos.z - pos.z);
    let vx = 0, vz = 0, want = 0;
    if (this.state === 'waits') {
      want = 0.7;
      if (off < 1.5) { this.state = 'runs'; this.leg = 1; this.alone = 0; rig.tell('whirl', pos); }
    } else if (this.state === 'runs') {
      this.alone = off > KEEP ? this.alone + dt : 0;
      want = off > KEEP ? 0.45 : 1; // it sinks as the hero drops back, as a warning
      const to = this.parts[this.leg].pos, dx = to.x - pos.x, dz = to.z - pos.z, d = Math.hypot(dx, dz), go = PACE * dt;
      if (d > go) { vx = (dx / d) * PACE; vz = (dz / d) * PACE; pos.x += vx * dt; pos.z += vz * dt; pos.y += (floorAt(pos.x, pos.z) - pos.y) * Math.min(1, 12 * dt); }
      else if (++this.leg >= this.parts.length) {
        this.state = 'gone';
        rig.fx.billow(pos, 1.6, 14); rig.fx.burst(up(pos, 0.6), SAND, 0.8, pos.y);
        rig.tell('solved', this.chest.pos);
        this.chest.unseal();
      }
      if (this.alone > PATIENCE) { this.state = 'sinks'; rig.tell('out', pos); }
    } else if (this.state === 'sinks' && this.power < 0.02) { pos.copy(this.parts[0].pos); this.state = 'waits'; }
    this.power += (want - this.power) * (1 - Math.exp(-(this.state === 'gone' || this.state === 'sinks' ? 4 : 7) * dt));
    this.funnel.set(pos, this.power, vx, vz);
    this.shine.at.set(pos.x, pos.y + 0.1, pos.z); this.shine.power = this.power * 0.8;
    this.heart.at.set(pos.x, pos.y + 1.1, pos.z); this.heart.power = this.power * 0.45;
    this.grit += dt * (this.state === 'runs' ? 9 : 2) * this.power;
    if (this.grit > 1 && this.state !== 'gone') { this.grit = 0; rig.fx.dust(up(pos, 0.1), 'clay', 1, pos.y); rig.fx.embers(up(pos, 0.5), 3, { color: SAND, spread: 0.6, speed: 1.6 }); } // glints of gold in the sand
  }

  dispose() { this.funnel.dispose(); }
}
