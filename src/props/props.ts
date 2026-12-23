import * as THREE from 'three';
import type { Combat, Fighter, Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { Health } from '../game/health';
import type { Hero } from '../hero/hero';
import type { Pipeline } from '../render/pipeline';
import type { Assets } from '../world/assets';
import type { CombatFx, Surface } from '../world/combatfx';
import { BLOCKERS, edgeDist, pathDist, rng } from '../world/layout';
import { place } from '../world/scatter';
import { Batch } from './batch';
import { Chest } from './chest';
import { Debris } from './debris';
import { found } from './found';
import { Frozen } from './frozen';
import { PropGlow } from './glow';
import type { Clutter, PropPlan } from './plan';
import { Bells, Lanterns } from './puzzles';
import { Beam, Moonflowers, Whirl } from './wonders';

interface Make { kind: string; surface: Surface; radius: number; height: number; health: number; models: string[]; bits: string[] }
const WOOD = ['bit_plank0', 'bit_plank1', 'bit_plank0', 'bit_plank1', 'bit_plank0'], CLAY = ['bit_shard0', 'bit_shard1', 'bit_shard0', 'bit_shard1', 'bit_shard0', 'bit_shard1'];
const MAKE: Record<Clutter | 'rubble', Make> = {
  crate: { kind: 'crate', surface: 'wood', radius: 0.52, height: 0.95, health: 8, models: ['crate'], bits: [...WOOD, 'bit_plank1'] },
  stack: { kind: 'crate', surface: 'wood', radius: 0.55, height: 1.6, health: 14, models: ['crate', 'crate'], bits: [...WOOD, ...WOOD] },
  barrel: { kind: 'barrel', surface: 'wood', radius: 0.42, height: 1.0, health: 8, models: ['barrel'], bits: [...WOOD, 'bit_hoop', 'bit_hoop'] },
  jar: { kind: 'pot', surface: 'clay', radius: 0.32, height: 0.88, health: 1, models: ['pot0'], bits: CLAY },
  bowl: { kind: 'pot', surface: 'clay', radius: 0.4, height: 0.6, health: 1, models: ['pot1'], bits: CLAY },
  rubble: { kind: 'rubble', surface: 'stone', radius: 0.8, height: 1.1, health: 30, models: ['rubble'], bits: ['bit_stone0', 'bit_stone1', 'bit_stone0', 'bit_stone1', 'bit_stone0', 'bit_stone1', 'bit_stone0', 'bit_stone1'] },
};

/** What a broken or opened prop asks for. The loot system decides what it becomes. */
export interface Find { from: THREE.Vector3; to: THREE.Vector3; chance: number; best?: 'magic' | 'rare' | 'legendary' }
/** Asks for everything in a chest at once, before the first piece flies, and gets one throw for each. */
export type Owe = (best: Find['best'][]) => ((from: THREE.Vector3, to: THREE.Vector3) => void)[];
export type PropEvent = 'break' | 'creak' | 'open' | 'shut' | 'bell' | 'wrong' | 'lantern' | 'out' | 'solved' | 'bloom' | 'turn' | 'whirl';
/** Tells sound and others what happened. `kind` is set for 'break', `note` counts up for bells, lanterns and flowers. */
export type PropTell = (what: PropEvent, at: THREE.Vector3, more: { kind?: string; note?: number }) => void;

interface Breakable extends Fighter { make: Make; size: number; ry: number; ids: number[]; stop: { x: number; z: number; r: number }; shake: number }

/** Everything on one map that breaks, opens or can be solved. Built after the world, disposed with it. */
export class Props {
  readonly chests: Chest[] = [];
  readonly breakables: Breakable[] = [];
  private batch: Batch; private debris: Debris; private glow: PropGlow;
  private puzzles: (Bells | Lanterns | Moonflowers | Beam | Whirl | Frozen)[] = [];
  private mine: Fighter[];

  constructor(plan: PropPlan, map: string, A: Assets, pipe: Pipeline, solid: THREE.Object3D, shine: THREE.Object3D, private fight: Combat, private fx: CombatFx, private find: (f: Find) => void, owe: Owe, private tell: PropTell = () => {}) {
    const before = new Set(fight.fighters);
    const words = plan.clutter.reduce((n, c) => n + c[3].split(' ').length, 0);
    this.batch = new Batch(A.props, Debris.ROOM + words * 2 + plan.rubble.length + plan.chests.length * 3 + plan.puzzles.length * 40);
    this.debris = new Debris(this.batch, 'bit_plank0');
    this.glow = new PropGlow(pipe);
    for (const spot of plan.chests) {
      const id = `${map}/${spot.id}`;
      let finds: ReturnType<Owe> = [];
      this.chests.push(new Chest(spot, this.batch, this.glow, fight, fx, found.has(id), (r) => { if (r.of) { finds = owe(Array.from({ length: r.of }, (_, k) => (k ? undefined : r.best))); found.add(id); } finds.shift()?.(r.from, r.to); }, (what, at) => tell(what, at, {})));
    }
    const rig = { batch: this.batch, glow: this.glow, fight, fx, tell: (what: PropEvent, at: THREE.Vector3, note?: number) => tell(what, at, { note }) };
    for (const p of plan.puzzles) {
      const chest = this.chests.find((c) => c.spot.id === p.opens);
      if (!chest) throw new Error(`no chest ${p.opens} on ${map}`);
      if (p.kind === 'ice') {
        const ice = new Frozen(p, chest, { pipe, fight, fx, tell: (what, at) => tell(what, at, { kind: 'pot' }) });
        this.puzzles.push(ice); solid.add(ice.solid); shine.add(ice.group);
      } else this.puzzles.push(p.kind === 'bells' ? new Bells(p, chest, rig) : p.kind === 'lanterns' ? new Lanterns(p, chest, rig)
        : p.kind === 'moonflowers' ? new Moonflowers(p, chest, rig) : p.kind === 'beam' ? new Beam(p, chest, rig) : new Whirl(p, chest, rig, pipe, shine));
    }
    for (const [x, z, ry, size] of plan.rubble) this.put('rubble', x, z, ry, size);
    // groups huddle around their middle; anything that would stand on the road, in a prop or at the brink tries again
    const r = rng(4711);
    for (const [cx, cz, spread, what] of plan.clutter) for (const w of what.split(' ') as Clutter[]) {
      for (let k = 0; k < 40; k++) {
        const a = r() * 6.283, q = Math.sqrt(r()) * spread * (0.35 + 0.65 * (k / 40)), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q, rad = MAKE[w].radius;
        if (plan.dry?.(x, z) === false || pathDist(x, z) < rad || edgeDist(x, z) < rad + 0.7 || BLOCKERS.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + rad * 0.92)) continue;
        this.put(w, x, z, r() * 6.283, 0.9 + r() * 0.2, 0.86 + r() * 0.22);
        break;
      }
    }
    this.mine = [...fight.fighters].filter((f) => !before.has(f));
    solid.add(this.batch.mesh);
    shine.add(this.glow.mesh);
  }

  private put(what: Clutter | 'rubble', x: number, z: number, ry: number, size: number, tint = 1) {
    const make = MAKE[what], pos = new THREE.Vector3(x, floorAt(x, z) - 0.04, z), radius = make.radius * size;
    const stop = { x, z, r: radius * 0.9 };
    BLOCKERS.push(stop);
    const p: Breakable = {
      side: 'prop', kind: make.kind, pos, radius, height: make.height * size, health: new Health(make.health), surface: make.surface, weight: Infinity,
      make, size, ry, stop, shake: 0, ids: make.models.map((m) => this.batch.add(m, new THREE.Matrix4(), tint)),
      hurt: (hit) => { p.shake = 1; if (hit.fatal) this.shatter(p, hit); },
    };
    this.pose(p, 0);
    this.breakables.push(p);
    this.fight.add(p);
  }

  private pose(p: Breakable, t: number) {
    const lean = Math.sin(t * 48) * 0.05 * p.shake;
    p.ids.forEach((id, k) => this.batch.move(id, k ? place(p.pos.x + 0.05, p.pos.y + 0.94 * p.size, p.pos.z - 0.04, p.ry + 0.5, p.size * 0.72, lean, lean) : place(p.pos.x, p.pos.y, p.pos.z, p.ry, p.size, lean, 0)));
  }

  private shatter(p: Breakable, hit: Hit) {
    const { make, size } = p, mid = p.pos.clone().setY(p.pos.y + p.height * 0.5), flat = hit.dir.clone().setY(0).normalize();
    p.ids.forEach((id) => this.batch.show(id, false));
    const at = BLOCKERS.indexOf(p.stop);
    if (at >= 0) BLOCKERS.splice(at, 1);
    this.fight.remove(p);
    this.debris.scatter(make.bits, p.pos, p.radius, p.height, flat, 2.2 + hit.power * 1.6);
    this.fx.dust(mid, make.surface, make.kind === 'rubble' ? 9 : 4, p.pos.y);
    this.tell('break', p.pos, { kind: make.kind });
    const to = p.pos.clone().addScaledVector(flat, 0.7 * size);
    this.find({ from: mid, to: edgeDist(to.x, to.z) > 1 ? to.setY(floorAt(to.x, to.z)) : p.pos, chance: 0.03 });
  }

  /** Opens the way to a sealed chest, for bosses and quests. */
  unseal(id: string) { this.chests.find((c) => c.spot.id === id)?.unseal(); }

  update(dt: number, t: number, hero: Hero) {
    // a dodge roll goes straight through anything light
    if (hero.doing === 'roll') for (const p of this.breakables) {
      if (!p.health.dead && p.kind !== 'rubble' && Math.hypot(p.pos.x - hero.pos.x, p.pos.z - hero.pos.z) < p.radius + 0.6) this.fight.strike(p, { from: hero, damage: 99, kind: 'tumble', power: 0.7 });
    }
    for (const p of this.breakables) if (p.shake > 0 && !p.health.dead) { p.shake = p.shake < 0.02 ? 0 : p.shake * Math.exp(-9 * dt); this.pose(p, t); }
    for (const c of this.chests) c.update(dt, t, hero.pos);
    for (const p of this.puzzles) p.update(dt, t, hero);
    this.debris.update(dt);
    this.glow.update();
  }

  dispose() {
    for (const f of this.mine) this.fight.remove(f);
    for (const p of this.puzzles) if (p instanceof Whirl) p.dispose();
    this.batch.dispose();
    this.glow.dispose();
  }
}
