import * as THREE from 'three';
import type { Combat, Fighter } from '../game/combat';
import { floorAt } from '../game/ground';
import { Health } from '../game/health';
import type { CombatFx } from '../world/combatfx';
import { block } from '../world/layout';
import { place } from '../world/scatter';
import type { Batch } from './batch';
import { type Light, type PropGlow, Shine } from './glow';
import type { ChestSpot } from './plan';

export const GOLD = new THREE.Color(1.0, 0.56, 0.14), BLUE = new THREE.Color(0.22, 0.48, 1.0);
/** Struck for ever without breaking: chests, bells and lanterns answer blows but never fall. */
export const UNBREAKABLE = 1e9;

/** Hinge height and depth, and half the width, as built in tools/blender/props.py. */
const SHAPE = { chest: { h: 0.56, back: 0.45, side: 0.40, wide: 0.50, glow: 0.7 }, coffer: { h: 0.62, back: 0.475, side: 0.46, wide: 0.52, glow: 0.8 } };
const RATTLE = 0.42, OPEN = 1.95;

export interface Reward { from: THREE.Vector3; to: THREE.Vector3; best: ChestSpot['best']; /** For the first one: how many there will be. */ of?: number }

/** Opens when the hero steps up to it or strikes it: it shivers, the lid flies up, light pours out, and the finds are thrown clear. */
export class Chest {
  readonly pos: THREE.Vector3;
  sealed: boolean;
  private S; private base: number; private lid: number; private hoard: number;
  private front: THREE.Vector3; private mouth: THREE.Vector3;
  private halo: Light; private shaft: Light; private seal: Light;
  private since = -1; // seconds into the opening; below 0 while shut, Infinity when it was opened before
  private popped = false; private given = 0; private shiver = 0; private near = 0;
  private body: Fighter;

  constructor(readonly spot: ChestSpot, private batch: Batch, glow: PropGlow, private fight: Combat, private fx: CombatFx, opened: boolean, private give: (r: Reward) => void, private tell: (what: 'creak' | 'open' | 'shut', at: THREE.Vector3) => void) {
    const { x, z, ry, kind } = spot, S = (this.S = SHAPE[kind]);
    this.pos = new THREE.Vector3(x, floorAt(x, z) - 0.03, z);
    this.sealed = !!spot.sealed && !opened;
    const ahead = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    this.front = this.pos.clone().addScaledVector(ahead, 0.75);
    this.mouth = this.pos.clone().setY(this.pos.y + S.h * 0.8);
    this.base = batch.add(kind, place(x, this.pos.y, z, ry));
    this.lid = batch.add(`${kind}_lid`, new THREE.Matrix4());
    this.hoard = batch.add(`${kind}_hoard`, place(x, this.pos.y, z, ry));
    this.halo = glow.add(Shine.Halo, this.mouth, GOLD, S.glow * 1.9);
    this.shaft = glow.add(Shine.Shaft, this.mouth, GOLD, S.glow * 1.7);
    this.seal = glow.add(Shine.Seal, this.pos.clone().setY(this.pos.y + 0.12), BLUE, S.glow * 1.9, this.sealed ? 0.8 : 0);
    for (const s of [-1, 1]) block(x + Math.cos(ry) * s * S.side, z - Math.sin(ry) * s * S.side, S.wide);
    this.body = {
      side: 'prop', kind: 'chest', pos: this.pos, radius: 0.6, height: 0.9, health: new Health(UNBREAKABLE), surface: 'wood', weight: Infinity,
      hurt: () => { if (this.sealed) this.refuse(); else this.open(); },
    };
    if (opened) { this.since = Infinity; this.popped = true; this.given = 99; batch.show(this.hoard, false); } else fight.add(this.body);
    this.pose(0);
  }

  get opened() { return this.since >= 0; }

  private open() {
    if (this.opened) return;
    this.since = 0;
    this.fight.remove(this.body);
    this.tell('creak', this.pos);
  }

  private refuse() { if (this.shiver < 0.3) { this.shiver = 1; this.tell('shut', this.pos); } }

  unseal() {
    if (!this.sealed) return;
    this.sealed = false;
    this.fx.burst(this.mouth, BLUE, 1.1, this.pos.y);
  }

  update(dt: number, clock: number, hero: THREE.Vector3) {
    if (this.since === Infinity) return;
    this.seal.power += ((this.sealed ? 0.8 : 0) - this.seal.power) * (1 - Math.exp(-5 * dt));
    this.shiver *= Math.exp(-6 * dt);
    if (!this.opened) {
      const close = Math.hypot(hero.x - this.front.x, hero.z - this.front.z) < 0.85;
      if (close && this.near < 0.12 && this.near + dt >= 0.12) { if (this.sealed) this.refuse(); else this.open(); }
      this.near = close ? this.near + dt : 0;
      if (this.shiver > 0.01) this.pose(0);
      // a glint through the seam says there is something in it
      this.halo.power = this.sealed ? 0 : 0.10 + 0.05 * Math.sin(clock * 2);
      return;
    }
    this.since += dt;
    const t = this.since - RATTLE;
    if (t >= 0 && !this.popped) {
      this.popped = true;
      this.fx.burst(this.mouth, GOLD, this.spot.kind === 'coffer' ? 1.5 : 1, this.pos.y);
      this.fx.dust(this.pos, 'wood', 5);
      this.tell('open', this.pos);
    }
    const items = this.spot.items ?? (this.spot.kind === 'coffer' ? 3 : 2);
    while (this.given < items && t > 0.12 + this.given * 0.16) {
      const a = this.spot.ry + (this.given - (items - 1) / 2) * 0.75, far = 1.75 + (this.given % 2) * 0.25, k = this.given++;
      const to = new THREE.Vector3(this.pos.x + Math.sin(a) * far, 0, this.pos.z + Math.cos(a) * far);
      this.give({ from: this.mouth, to: to.setY(floorAt(to.x, to.z)), best: k === 0 ? this.spot.best : undefined, of: k === 0 ? items : undefined });
    }
    if (t < 6) this.pose(t);
    if (t < 0) { this.halo.power = 0.25 + (this.since / RATTLE) * 0.6; return; }
    const fade = Math.exp(-Math.max(0, t - 0.5) * 0.9), rise = Math.min(1, t / 0.12);
    this.halo.power = 0.75 * fade * rise;
    this.shaft.power = 1.15 * fade * rise;
    if (t > 6) { this.halo.power = this.shaft.power = 0; this.batch.show(this.hoard, false); this.since = Infinity; }
  }

  private pose(t: number) {
    const { x, z, ry } = this.spot, { h, back } = this.S;
    let lid = 0, hop = 0, rock = Math.sin(this.shiver * 38) * 0.03 * this.shiver;
    if (this.since === Infinity) lid = OPEN;
    else if (this.opened && t < 0) { const k = this.since / RATTLE; rock = Math.sin(this.since * 62) * 0.03 * (0.4 + k); lid = Math.abs(Math.sin(this.since * 31)) * 0.10 * k; }
    else if (this.opened) {
      lid = OPEN * (1 - Math.exp(-7.5 * t) * Math.cos(12 * t));
      hop = t < 0.26 ? 0.13 * 4 * (t / 0.26) * (1 - t / 0.26) : 0;
    }
    const M = place(x, this.pos.y + hop, z, ry, 1, 0, rock);
    this.batch.move(this.base, M);
    this.batch.move(this.lid, M.clone().multiply(new THREE.Matrix4().makeTranslation(0, h, -back)).multiply(new THREE.Matrix4().makeRotationX(-lid)));
    // the hoard thins out as the finds leave it
    const left = this.opened && t > 0.3 ? Math.max(0.02, 1 - (t - 0.3) / 1.6) : 1;
    this.batch.move(this.hoard, M.multiply(new THREE.Matrix4().makeScale(1, left, 1)));
  }
}
