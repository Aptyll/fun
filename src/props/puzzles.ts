import * as THREE from 'three';
import type { Combat, Fighter, Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { Health } from '../game/health';
import type { CombatFx } from '../world/combatfx';
import { block } from '../world/layout';
import { place } from '../world/scatter';
import type { Batch } from './batch';
import { BLUE, type Chest, UNBREAKABLE } from './chest';
import { type Light, type PropGlow, Shine } from './glow';
import type { Puzzle } from './plan';

const FLAME = new THREE.Color(1.0, 0.46, 0.13);
export type PuzzleTell = (what: 'bell' | 'wrong' | 'lantern' | 'out' | 'solved' | 'bloom' | 'turn' | 'whirl', at: THREE.Vector3, note?: number) => void;
export interface Rig { batch: Batch; glow: PropGlow; fight: Combat; fx: CombatFx; tell: PuzzleTell }

export const target = (kind: string, pos: THREE.Vector3, height: number, hurt: (h: Hit) => void): Fighter =>
  ({ side: 'prop', kind, pos, radius: 0.35, height, health: new Health(UNBREAKABLE), surface: 'metal', weight: Infinity, hurt });

/** Bells of three sizes. The dots on each post give the order; low to high is the first call of Amber Road. */
export class Bells {
  private bells: { pos: THREE.Vector3; ry: number; s: number; bell: number; mark: Light; t: number; swing: number }[] = [];
  private next = 0;
  private solved: boolean;

  constructor(p: Extract<Puzzle, { kind: 'bells' }>, private chest: Chest, private rig: Rig) {
    this.solved = chest.opened;
    p.at.forEach(([x, z, ry], n) => {
      const s = 1.12 - n * 0.16, pos = new THREE.Vector3(x, floorAt(x, z) - 0.03, z), { batch, glow } = rig;
      batch.add('bell_post', place(x, pos.y, z, ry, s));
      for (let k = 0; k <= n; k++) // dots stand on the foot, on the side the camera sees
        batch.add('pip', new THREE.Matrix4().makeTranslation(x + (k - n / 2) * 0.13, pos.y + 0.14 * s, z + 0.27 * s).multiply(new THREE.Matrix4().makeRotationX(0.9)).multiply(new THREE.Matrix4().makeScale(1.1, 1.1, 1.1)));
      const b = { pos, ry, s, bell: batch.add('bell', new THREE.Matrix4()), mark: glow.add(Shine.Seal, pos.clone().setY(pos.y + 0.1), BLUE, 0.8), t: 99, swing: 0 };
      this.bells.push(b);
      this.pose(b);
      block(x, z, 0.3 * s);
      rig.fight.add(target('bell', pos, 2 * s, () => this.ring(n)));
    });
  }

  private ring(n: number) {
    const b = this.bells[n], { tell, fx } = this.rig;
    b.t = 0; b.swing = 0.75;
    tell('bell', b.pos, n);
    if (this.solved) return;
    if (n === this.next) this.next++;
    else {
      if (this.next > 0) tell('wrong', b.pos);
      this.next = n === 0 ? 1 : 0;
    }
    if (this.next < this.bells.length) return;
    this.solved = true;
    this.bells.forEach((o) => fx.stream(o.pos.clone().setY(o.pos.y + 1.6), this.chest.pos.clone().setY(this.chest.pos.y + 0.5), BLUE));
    tell('solved', this.chest.pos);
    this.chest.unseal();
  }

  private pose(b: Bells['bells'][number]) {
    const a = b.swing * Math.exp(-0.9 * b.t) * Math.sin(b.t * 6.5 / Math.sqrt(b.s));
    this.rig.batch.move(b.bell, place(b.pos.x, b.pos.y, b.pos.z, b.ry, b.s).multiply(new THREE.Matrix4().makeTranslation(0.52, 1.84, 0)).multiply(new THREE.Matrix4().makeRotationX(a)));
  }

  update(dt: number) {
    this.bells.forEach((b, n) => {
      const lit = !this.solved && n < this.next ? 0.75 : 0;
      b.mark.power += (lit - b.mark.power) * (1 - Math.exp(-7 * dt));
      if (b.t < 6) { b.t += dt; this.pose(b); }
    });
  }
}

/** Lanterns that burn down. Light them all before the first goes out. */
export class Lanterns {
  private lamps: { pos: THREE.Vector3; flame: number; halo: Light; pool: Light; left: number; full: number }[] = [];
  private solved: boolean;

  constructor(private p: Extract<Puzzle, { kind: 'lanterns' }>, private chest: Chest, private rig: Rig) {
    this.solved = chest.opened;
    p.at.forEach(([x, z], n) => {
      const pos = new THREE.Vector3(x, floorAt(x, z) - 0.03, z), { batch, glow } = rig;
      batch.add('signal', place(x, pos.y, z, n * 0.7));
      this.lamps.push({
        pos, flame: batch.add('signal_flame', place(x, pos.y, z)), left: 0, full: this.solved ? 1 : 0,
        halo: glow.add(Shine.Halo, pos.clone().setY(pos.y + 1.12), FLAME, 1.3), pool: glow.add(Shine.Pool, pos.clone().setY(pos.y + 0.12), FLAME, 2.6),
      });
      block(x, z, 0.32);
      rig.fight.add(target('lantern', pos, 1.5, () => this.light(n)));
    });
  }

  private light(n: number) {
    const l = this.lamps[n], { tell, fx } = this.rig;
    if (this.solved) return;
    if (l.left <= 0) tell('lantern', l.pos, this.lamps.filter((o) => o.left > 0).length);
    l.left = this.p.seconds;
    if (this.lamps.some((o) => o.left <= 0)) return;
    this.solved = true;
    this.lamps.forEach((o) => fx.stream(o.pos.clone().setY(o.pos.y + 1.1), this.chest.pos.clone().setY(this.chest.pos.y + 0.5), FLAME));
    tell('solved', this.chest.pos);
    this.chest.unseal();
  }

  update(dt: number, t: number) {
    this.lamps.forEach((l, n) => {
      if (l.left > 0 && !this.solved) { l.left -= dt; if (l.left <= 0) this.rig.tell('out', l.pos); }
      // the flame shrinks as it burns down and gutters at the end
      const want = this.solved ? 1 : l.left > 0 ? 0.45 + 0.55 * Math.min(1, l.left / this.p.seconds) : 0;
      l.full += (want - l.full) * (1 - Math.exp(-10 * dt));
      const low = !this.solved && l.left > 0 && l.left < 3 ? 0.35 : 0.08, f = l.full * (1 - low + low * Math.sin(t * 17 + n * 2) * Math.sin(t * 11.3 + n));
      l.halo.power = f * 0.95; l.pool.power = f * 0.5;
      this.rig.batch.show(l.flame, l.full > 0.02);
      if (l.full > 0.02) this.rig.batch.move(l.flame, new THREE.Matrix4().makeTranslation(l.pos.x, l.pos.y + 0.96 * (1 - f), l.pos.z).multiply(new THREE.Matrix4().makeScale(0.6 + 0.4 * f, f, 0.6 + 0.4 * f)));
    });
  }
}
