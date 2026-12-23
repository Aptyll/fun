import * as THREE from 'three';
import type { CombatFx, Surface } from '../world/combatfx';
import { HOSTILE } from '../world/telegraph';
import type { Balance } from './balance';
import { wrap } from './ease';
import type { Health } from './health';

// Who can be hit, what a blow does, and who hears about it. The hero, enemies and loot only meet here.

/**
 * Allies fight on the hero's side and can be hurt like the hero, but what is said to the player alone (red edges, vibration, held action) leaves them out.
 * Props are breakable scenery: the hero's blows break them, but nothing aims at them and they count as nobody beaten.
 */
export type Side = 'hero' | 'ally' | 'enemy' | 'prop';

/** Anything that can be hurt. Add it to the fight with `combat.add`. */
export interface Fighter {
  readonly side: Side;
  /** What it is, such as 'rustling'. Loot and others decide by it. */
  readonly kind: string;
  /** Where it stands: the point between its feet. */
  readonly pos: THREE.Vector3;
  /** Width and height of the part that can be hit, in metres. */
  readonly radius: number; readonly height: number;
  readonly health: Health;
  /** Decides sparks, leaves or chips when struck. */
  readonly surface: Surface;
  /** 1 is a person; pushes are divided by it. Infinity never moves. */
  readonly weight: number;
  readonly armour?: number;
  /** True while blows pass through, such as in a dodge. */
  readonly safe?: boolean;
  /**
   * Asked before a blow takes health: the share of its damage that gets through. `way` is the direction it travels on the ground, `power` how heavy it is.
   * Below a half the blow counts as turned aside: it clangs, and `hit.turned` is true.
   */
  lets?(blow: Blow, way: THREE.Vector3, power: number): number;
  /** What its attackers wear down, see balance.ts. Without it, it can't be broken open. */
  readonly balance?: Balance;
  /** True while it winds up or strikes: blows wear its balance down faster then. */
  readonly winding?: boolean;
  /** 0 to 1: how much slower it walks for now. Whoever sets it also takes it back. */
  slowed?: number;
  /** Runs after a blow took health, also for the last one. React here: flinch, slide along `hit.push`, fall apart when `hit.fatal`. */
  hurt?(hit: Hit): void;
}

/** Someone enemies can turn on: the hero, or an ally in the fight. */
export interface Prey extends Fighter {
  readonly side: 'hero' | 'ally';
  /** How it moves, so that enemies can lead their shots. */
  readonly vel: THREE.Vector3;
  /** Fallen, or for another reason nobody to go for. Blows around it do it no harm either. */
  readonly down: boolean;
  /** It belongs to the player's party. */
  readonly company?: boolean;
}

/** An attack about to land. */
export interface Blow {
  from: Fighter | null;
  /** Before armour. */
  damage: number;
  /** Name of the attack, such as 'slash', 'mortar' or 'spark'. */
  kind: string;
  /** True when another blow caused this one, such as a spark jumping on. Effects that answer to blows must ignore echoes, or they never end. */
  echo?: boolean;
  /** Fire and the like that keeps burning: it hurts, but nobody flinches or loses their footing. */
  lingering?: boolean;
  crit?: boolean;
  /** How much it wears the target's balance down, times what its power says (1 unless given). */
  wear?: number;
  /** Shows no flash, sparks and light of its own, because whoever deals it draws the whole effect. */
  quiet?: boolean;
  /** Way the blow travels. Left out: from attacker to target. */
  dir?: THREE.Vector3;
  /** Middle of a blast. The target is pushed away from here instead of from the attacker. */
  origin?: THREE.Vector3;
  /** Speed in m/s given to a target of weight 1. */
  push?: number;
  /** 1 is a light hit, 1.5 and up a heavy one, below 0.5 a burn or spark that does not pause the action. Sets the size of the effect and the pause. */
  power?: number;
}

/** A blow that landed. */
export interface Hit extends Blow {
  target: Fighter;
  /** Health really lost. */
  lost: number;
  fatal: boolean;
  at: THREE.Vector3;
  dir: THREE.Vector3;
  power: number;
  /** A shield or shell took most of it. */
  turned: boolean;
  /** This blow broke its balance. */
  broke: boolean;
  /** Velocity to start sliding at, on the ground plane, weight already counted. */
  shove: THREE.Vector3;
}

interface Events {
  /** A blow is about to land. Listeners may change it, for example raise `damage`. */
  before: { target: Fighter; blow: Blow };
  /** Every blow that landed, also the fatal one. */
  hit: Hit;
  /** Health reached zero. `target.side` tells whether an enemy was beaten or the hero fell. */
  death: Hit;
  /** A blow broke a fighter's balance: it stands open now. Follows its `hit`. */
  break: Hit;
  /** A blow met a target that was `safe`. */
  evade: { target: Fighter; blow: Blow };
  /** A fighter dodged a blow at the last moment. */
  narrow: Fighter;
  /** The hero begins a move: 'slash', 'backslash', 'slam', 'whirl', 'roll' and so on. */
  act: { hero: Fighter; move: string };
  /** The moment a hero's attack lands, hit or miss. `at` is the middle of the area it covers. */
  swing: { hero: Fighter; move: string; at: THREE.Vector3; heading: number };
  /** The hero is back on their feet after falling. Enemies should be calm and at home again. */
  revive: Fighter;
}

export class Combat {
  readonly fighters = new Set<Fighter>();
  private heard: { [K in keyof Events]?: ((e: Events[K]) => void)[] } = {};
  private hold = 0;
  private slow = 0;
  private felled = 0; // seconds in which another kill counts as part of the same crowd

  constructor(readonly fx: CombatFx) {}

  add(f: Fighter) { this.fighters.add(f); }
  remove(f: Fighter) { this.fighters.delete(f); }

  on<K extends keyof Events>(what: K, run: (e: Events[K]) => void) { ((this.heard[what] ??= []) as ((e: Events[K]) => void)[]).push(run); }
  tell<K extends keyof Events>(what: K, e: Events[K]) { for (const run of this.heard[what] ?? []) (run as (e: Events[K]) => void)(e); }

  /** Living fighters of one side whose body is within `reach` of a point, nearest first. `arc` is half the opening in radians, around `heading`. */
  within(side: Side, at: THREE.Vector3, reach: number, heading = 0, arc = Math.PI): Fighter[] {
    const found: { f: Fighter; d: number }[] = [];
    for (const f of this.fighters) {
      if (f.side !== side || f.health.dead) continue;
      const x = f.pos.x - at.x, z = f.pos.z - at.z, d = Math.hypot(x, z);
      if (d - f.radius > reach) continue;
      const off = Math.abs(wrap(Math.atan2(x, z) - heading)), wide = Math.asin(Math.min(1, f.radius / Math.max(d, 1e-3))); // a body counts as soon as its side is in the arc
      if (off - wide <= arc) found.push({ f, d });
    }
    return found.sort((a, b) => a.d - b.d).map((o) => o.f);
  }

  /** Lands a blow: takes health, plays the effect, pauses the action briefly, and tells everyone. Null when nothing was hit. */
  strike(target: Fighter, blow: Blow): Hit | null {
    if (target.health.dead || !this.fighters.has(target)) return null;
    if (target.safe) { this.tell('evade', { target, blow }); return null; }
    blow = { ...blow };
    this.tell('before', { target, blow });
    const away = new THREE.Vector3();
    const source = blow.origin ?? blow.from?.pos;
    if (source) away.subVectors(target.pos, source).setY(0);
    else if (blow.dir) away.copy(blow.dir).setY(0);
    if (away.lengthSq() < 1e-6) away.set(0, 0, 1);
    away.normalize();
    const power = (blow.power ?? 1) * (blow.crit ? 1.35 : 1), share = target.lets?.(blow, away, power) ?? 1, turned = share < 0.5;
    const lost = target.health.hit((share * (target.balance?.gain ?? 1) * blow.damage * 100) / (100 + (target.armour ?? 0)));
    if (target.side === 'hero' && lost > 0 && !blow.lingering) blow.from?.balance?.steady();
    const fatal = target.health.dead, broke = !fatal && !!target.balance?.bear(blow, power * Math.sqrt(power > 1.4 ? 1 : Math.min(1, share)), !!target.winding); // a guard softens light blows, and none of a heavy one
    const at = target.pos.clone().addScaledVector(away, -target.radius * 0.8).setY(target.pos.y + Math.min(1.1, target.height * 0.6));
    const hit: Hit = {
      ...blow, target, lost, power, turned, broke, at, fatal, dir: (blow.dir ?? away).clone().normalize(),
      shove: away.multiplyScalar((blow.push ?? 0) / target.weight),
    };
    const apart = target.side === 'ally' || blow.from?.side === 'ally'; // the camera and the held action answer to the player's own blows only
    if (!blow.quiet || turned) this.fx.impact(at, { dir: hit.dir, surface: turned ? 'metal' : target.surface, tint: target.side === 'hero' ? HOSTILE : undefined, power: turned ? 0.7 : power, floor: target.pos.y, apart });
    if (target.side === 'prop') this.pause(0.015);
    else if (!apart && (hit.fatal || power >= 0.5)) { this.pause(hit.fatal ? (this.felled > 0 ? 0.04 : 0.085) : power > 1.4 ? 0.085 : 0.02 * power); if (hit.fatal) this.felled = 0.6; } // quick blows barely hold the action and small burns not at all, or fights stutter
    if (broke) this.crack(hit, apart);
    target.hurt?.(hit);
    this.tell('hit', hit);
    if (broke) this.tell('break', hit);
    if (hit.fatal) this.tell('death', hit);
    return hit;
  }

  /** The moment a balance breaks: time hangs, then the blow goes through. Time does not hang for blows that are not the player's own. */
  private crack({ target, dir }: Hit, apart: boolean) {
    if (!apart) { this.pause(0.12); this.linger(target.weight === Infinity ? 0.5 : 0.28); }
    this.fx.sunder(target.pos.clone().setY(target.pos.y + target.height * 0.55), dir, Math.max(0.8, Math.min(2.4, target.height * 0.7)), target.pos.y);
  }

  /** `f` dodged at the last moment: the world hangs for a breath. */
  narrow(f: Fighter) { this.linger(0.22); this.fx.narrow(f.pos.clone().setY(f.pos.y + f.height * 0.5), f.pos.y); this.tell('narrow', f); }

  /** Shows that a blow slipped past `f`. */
  slip(f: Fighter) { this.fx.slip(f.pos.clone().setY(f.pos.y + f.height * 0.5), f.pos.y); }

  /** Holds the action almost still for a moment, so a blow has weight. Several at once do not add up. */
  pause(seconds: number) { this.hold = Math.max(this.hold, seconds); }

  /** Slow motion that eases back to normal speed over its last moments. */
  linger(seconds: number) { this.slow = Math.max(this.slow, seconds); }

  /** Turns real time into game time. Call once a frame and give the result to everything that moves. */
  pace(dt: number) {
    const held = Math.min(this.hold, dt), drag = 1 - 0.7 * Math.min(1, this.slow / 0.4);
    this.hold -= held;
    this.slow = Math.max(0, this.slow - dt);
    this.felled = Math.max(0, this.felled - dt);
    return (dt - held * 0.94) * drag;
  }
}

