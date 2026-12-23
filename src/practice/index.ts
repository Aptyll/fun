import * as THREE from 'three';
import type { Eye } from '../game/eye';
import type { AbilityInfo, SavedForms } from '../hero/forms';
import type { Hero } from '../hero/hero';
import type { Move } from '../hero/moves';
import type { Place } from '../hero/paths';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import type { Assets } from '../world/assets';
import type { World } from '../world/world';
import { showOf } from './shows';
import { clearing, Yard } from './yard';

/** What the ability screen asks of the practice yard. */
export interface Demonstration {
  enter(): void;
  /** The hero shows the ability on this key, or his passives, with everything the player has chosen. `choice` is the one being looked at. */
  show(place: Place, ability: AbilityInfo | undefined, own: SavedForms, choice?: string): void;
  leave(): void;
  /** Runs each time he has shown it once and is about to start over. */
  round: () => void;
  /** What using it costs and how long it takes to come back, in seconds. */
  facts(move: Move): { cost: number; wait: number };
}

interface Parts {
  A: Assets; pipe: Pipeline; scene: THREE.Scene; fx: THREE.Scene; camera: THREE.PerspectiveCamera; eye: Eye; hero: Hero;
  world(): World;
  /** Colours sun and sky for this moment. */
  shine(): void;
  /** Puts the player's gear on the hero in the yard. */
  dress(hero: Hero): void;
  /** Shows or hides everyone else. */
  company(on: boolean): void;
}

const TILT = THREE.MathUtils.degToRad(38), NEAR = 0.4;

/** Draws the ability screen's picture: the same map at a quiet spot, with a hero of its own, while the game waits. */
export class Practice implements Demonstration {
  on = false;
  yard: Yard | null = null;
  round = () => {};
  private before = 0;
  private spots = new Map<string, ReturnType<typeof clearing>>(); // the search takes a moment, and a map does not change

  constructor(private p: Parts) {}

  enter() {
    const { A, pipe, scene, fx, hero, world, dress, company } = this.p, { map } = world();
    if (this.on) return;
    this.on = true;
    this.before = U.uTime.value;
    this.yard ??= new Yard(A, pipe, scene, fx); // made when first needed, so nobody waits for it at the start
    if (!this.spots.has(map.id)) this.spots.set(map.id, clearing(map.arrive));
    this.yard.round = () => this.round();
    this.yard.enter(this.spots.get(map.id)!, map.id);
    dress(this.yard.hero);
    hero.root.visible = hero.effects.visible = false;
    company(false);
  }

  show(place: Place, a: AbilityInfo | undefined, own: SavedForms, choice?: string) {
    const lit = own.lit?.[place] ?? [], had = a && lit.includes('shape') ? own.picked[a.move] : undefined, shape = had ?? (choice === 'mastery.both' ? a?.forms[0].id : undefined); // both at once needs one to begin with
    const all: SavedForms = { ...own, earned: 1e12, keys: { ...own.keys, ...(a && { [a.role]: a.move }) }, ...(a && shape && !had && { picked: { ...own.picked, [a.move]: shape }, lit: { ...own.lit, [place]: ['shape', ...lit] } }) }; // he can do everything, also what is still to come
    this.yard?.play(showOf(place, a, shape, choice), a?.move ?? 'attack', all, choice ? { place, id: choice } : undefined);
  }

  facts(move: Move) { const { hero } = this.p; return { cost: hero.energy.cost(move), wait: hero.lasts(move) }; }

  leave() {
    const { hero, company } = this.p;
    if (!this.on) return;
    this.on = false;
    this.yard?.leave();
    hero.root.visible = hero.effects.visible = true;
    company(true);
    U.uTime.value = this.before;
  }

  /** Draws the next picture, `real` seconds after the last. */
  frame(real: number) {
    const { pipe, scene, fx, camera, eye, world, shine } = this.p, { yard } = this, dt = Math.min(0.05, real);
    if (!yard) return;
    const t = (U.uTime.value += dt);
    yard.update(dt);
    const { at, wide, kick } = yard.view, zoom = NEAR * wide, half = eye.reach(zoom);
    U.uHero.value.copy(yard.hero.pos);
    for (const f of U.uFoes.value) f.w = 0;
    world().update(dt, t, yard.hero.pos);
    shine();
    eye.kick.copy(kick);
    // the hero belongs in the part of the picture that the words leave free: left of the middle and a little up
    eye.intro = { view: { x: at.x + half * camera.aspect * 0.36, y: at.y + 0.6, z: at.z + half * 0.22, zoom, pitch: TILT }, share: 1 };
    eye.aim();
    eye.intro = null;
    pipe.render(scene, fx, camera, eye.look);
  }
}
