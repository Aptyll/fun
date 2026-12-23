import * as THREE from 'three';
import type { Eye } from '../game/eye';
import type { Ability, FormId, Role } from '../hero/forms';
import type { Hero } from '../hero/hero';
import { U } from '../render/material';
import type { Pipeline } from '../render/pipeline';
import type { Assets } from '../world/assets';
import type { World } from '../world/world';
import { showOf } from './shows';
import { clearing, Yard } from './yard';

/** What the ability screen asks of the practice yard. */
export interface Demonstration {
  enter(): void;
  /** The hero shows this ability with everything in `picked`. `choice` is the one being looked at. */
  show(ability: { move: Ability; role: Role }, picked: Partial<Record<Ability, FormId>>, choice?: string): void;
  leave(): void;
  /** What using it costs and how long it takes to come back, in seconds. */
  facts(move: Ability): { cost: number; wait: number };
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
    this.yard.enter(this.spots.get(map.id)!, map.id);
    dress(this.yard.hero);
    hero.root.visible = hero.effects.visible = false;
    company(false);
  }

  show(a: { move: Ability; role: Role }, picked: Partial<Record<Ability, FormId>>, choice?: string) {
    this.yard?.play(showOf(a.role, choice ?? picked[a.move]), { version: 1, earned: 1e12, picked: picked as Record<string, string> });
  }

  facts(move: Ability) { const { hero } = this.p; return { cost: hero.energy.cost(move), wait: hero.lasts(move) }; }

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
