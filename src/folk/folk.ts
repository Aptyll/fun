import * as THREE from 'three';
import { twin } from '../render/material';
import { damp, wrap } from '../game/ease';
import { block } from '../world/layout';
import { part, type Light } from './lights';
import type { Gesture } from '../villagers/poses';
import { Villager, type VillagerLook } from '../villagers/villager';

type At = [number, number, number];
/** What a friendly character looks like and has with them. Metres, facing +z, feet at 0; `height` is the top of the head, where speech bubbles point. */
export interface FolkLook extends VillagerLook {
  /** Room kept clear around it. */
  radius: number;
  /** Their lamp: what it is, where it hangs or is held, and which joint takes it along. Left out, it stays where it is, as on a pole that stands on the ground. */
  lamp: { is: 'lamp' | 'pipe'; at: At; on?: string };
  /** Something long that stands on the ground beside them, or hangs from a joint. */
  props?: { is: Light; at: At; on?: string; turn?: number }[];
  /** How they greet from afar: a wave, unless told otherwise. */
  greets?: Gesture;
  /** Where the left hand holds on: a place beside them, for as long as they stand there. */
  grip?: At;
  /** What they do of their own accord. Called each frame, after everybody's ordinary movements were chosen. */
  habit?(who: Villager, s: Bearing): void;
}

/** What a character is doing, for `habit`. */
export interface Bearing {
  t: number; dt: number;
  /** Nobody talks to them and no scene leads them. */
  idle: boolean;
  /** Their quest is done and their lamp burns: 0 to 1. */
  glad: number;
  /** Things they have with them, by name. */
  has: Partial<Record<Light, THREE.Object3D>>;
  /** True once every `every` seconds, `from` seconds in. */
  once(every: number, from: number): boolean;
}

/** What a scene tells a character to do, instead of what they do by themselves. */
export interface Led { heading: number; look: (() => THREE.Vector3) | null; talking: boolean; /** Each 0 to 1, or radians for the head. */ wave: number; nod: number; shake: number }

const MIDDLE = { lamp: [0, -0.235, 0], pipe: [0.09, 0.68, 0.317] } satisfies Record<string, At>; // of the glass, from where each is held
const SETTLE = 0.5; // seconds of play before the model is fetched
const GREETS = 5; // seconds between two waves

const clamp = THREE.MathUtils.clamp, T = new THREE.Vector3(), M = new THREE.Matrix4();

/**
 * A friendly character who stands somewhere, notices the hero, waves and talks: a villager with a lamp of their own and a place they keep.
 * The model is fetched a moment after the game is on screen, so it adds nothing to the loading screen or to the first frames.
 */
export class Folk {
  readonly body: Villager;
  readonly root: THREE.Group;
  readonly pos: THREE.Vector3;
  /** Set each frame by whoever gives the character something to do. */
  hail = false;
  speaking = false;
  /** 0 to 1: how brightly their lamp burns. */
  flame = 0;
  /** Set while a scene leads them. */
  led: Led | null = null;
  /** Their light. It is in the world from the start, dark, because a lamp more or less makes every shader start over. */
  readonly lamp = new THREE.PointLight(new THREE.Color(1.0, 0.5, 0.18), 0, 7, 1.8);
  private glass?: THREE.MeshStandardMaterial;
  private hung: THREE.Object3D[] = [];
  private has: Bearing['has'] = {};
  private coming?: Promise<void>;
  private gone = false; private hidden = false; private ready = false;
  private waited = 0; private clock = 0;
  private told = 0;
  private cheering = 0; private hailed = -99; private was = { wave: false, nod: false, shake: false };
  private burn = 0;

  constructor(readonly def: FolkLook, x: number, z: number, private home: number) {
    this.body = new Villager(def, x, z, home);
    this.body.hushed = true; // they greet in their own way: see `greet`
    this.root = this.body.root; this.pos = this.body.pos;
    this.lamp.position.set(...def.lamp.at);
    this.root.add(this.lamp);
    block(x, z, def.radius);
  }

  get likeness() { return this.body.likeness; }
  /** True once the model stands in the world. */
  get here() { return this.ready; }
  /** Fetches the model, trying again after a dropped connection. Safe to call often. */
  arrive() { return (this.coming ??= this.fetch()); }

  private async fetch() {
    const { def, body } = this;
    while (!this.gone && !this.ready) {
      try {
        const [lamp, lit, ...props] = await Promise.all([part(def.lamp.is), part(`${def.lamp.is}_lit`), ...(def.props ?? []).map((p) => part(p.is))]);
        if (this.gone) return;
        this.glass = lit.material = twin(lit.material as THREE.MeshStandardMaterial);
        this.glass.emissiveIntensity = 0;
        lamp.add(lit);
        this.put(def.lamp.is, lamp, def.lamp);
        def.props?.forEach((p, i) => this.put(p.is, props[i], p));
        await body.arrive();
        this.ready = !this.gone;
      } catch { await new Promise((r) => setTimeout(r, 5000)); }
    }
  }
  private put(name: Light, o: THREE.Object3D, { at, on, turn = 0 }: { at: At; on?: string; turn?: number }) {
    this.has[name] = o;
    if (on) { this.hung.push(o); o.userData.on = on; o.userData.at = at; } else { o.position.set(...at); o.rotation.y = turn; }
    this.root.add(o);
  }

  /** Which way they stand now. */
  get facing() { return this.body.heading; }
  /** Moves them, for a scene. What they block stays where it was. */
  stand(x: number, z: number, heading: number) { this.body.place(x, z, heading); }

  /** Middle of their lamp's glass. */
  lanternAt(out = new THREE.Vector3()) {
    const { is, at } = this.def.lamp, o = this.has[is];
    this.root.updateMatrixWorld(true);
    return o ? out.set(...MIDDLE[is]).applyMatrix4(o.matrixWorld) : out.set(...at).applyMatrix4(this.root.matrixWorld);
  }

  /** A moment of joy, for when a quest ends well. */
  cheer(seconds = 3) { this.cheering = seconds; }

  /** Small talk: the next of several things to say, from the first again after the last. */
  next(talks: string[][]) { return talks[this.told++ % talks.length]; }

  update(dt: number, t: number, hero: THREE.Vector3) {
    if (!this.here) { if ((this.waited += dt) > SETTLE) void this.arrive(); return; }
    const { led, body, def, has } = this, speaking = led ? led.talking : this.speaking, before = this.clock;
    this.clock += dt;
    const d = Math.hypot(hero.x - this.pos.x, hero.z - this.pos.z), to = Math.atan2(hero.x - this.pos.x, hero.z - this.pos.z);
    // they turn to whoever talks to them, but keep their place: what stands beside them would not come along
    body.turnTo(led ? led.heading : speaking ? this.home + clamp(wrap(to - this.home), -0.45, 0.45) : this.home);
    body.speaking = speaking;
    body.lookAt(led?.look ?? undefined);

    if ((this.cheering -= dt) > 0 && !body.acting) body.gesture('cheer');
    body.mood(this.cheering > 0 ? 'glad' : this.flame > 0.5 ? 'warm' : 'plain');
    if (led) {
      const now = { wave: led.wave > 0.1, nod: Math.abs(led.nod) > 0.05, shake: Math.abs(led.shake) > 0.05 };
      for (const k of ['wave', 'nod', 'shake'] as const) if (now[k] && !this.was[k]) body.gesture(k === 'wave' ? this.greeting : k);
      this.was = { wave: now.wave, nod: now.nod || (this.was.nod && led.nod !== 0), shake: now.shake || (this.was.shake && led.shake !== 0) };
    } else if (this.hail && !speaking && d > 3 && d < 15 && !body.acting && this.clock > this.hailed + GREETS) { body.gesture(this.greeting); this.hailed = this.clock; }
    const once = (every: number, from: number) => Math.floor((this.clock - from) / every) > Math.floor((before - from) / every);
    def.habit?.(body, { t: this.clock, dt, idle: !led && !speaking && !this.hail && this.cheering <= 0, glad: this.flame, has, once });

    if (def.grip) body.touch('L', T.set(...def.grip).applyMatrix4(this.root.matrixWorld));
    if (body.body) body.body.grip.L = def.grip ? 1 : 0;
    body.update(dt, led ? undefined : hero);

    // what hangs on them hangs straight down, and swings a little
    for (const o of this.hung) {
      const { on, at } = o.userData as { on: string; at: At };
      const { rest } = body.body!.joints[on]; // `at` is where it hangs while they stand straight
      body.at(on, T, at[0] - rest.x, at[1] - rest.y, at[2] - rest.z);
      o.position.copy(this.root.worldToLocal(T));
      o.rotation.x = 0.05 * Math.sin(t * 2.1); o.rotation.z = 0.06 * Math.sin(t * 1.7 + 1);
    }
    this.burn = damp(this.burn, this.flame, 12, dt);
    const f = this.burn * (0.93 + 0.07 * Math.sin(t * 9 + Math.sin(t * 5.3) * 2)), o = has[def.lamp.is]!;
    this.glass!.emissiveIntensity = 1.6 * f;
    if (this.lamp.parent === this.root) { o.updateMatrix(); this.lamp.position.set(...MIDDLE[def.lamp.is]).applyMatrix4(M.copy(o.matrix)); }
    this.lamp.intensity = this.hidden ? 0 : 13 * f;
  }
  private get greeting() { return this.def.greets ?? 'wave'; }

  /** Scenes hide everyone for a while. The lamp stays in the world, dark, for the same reason it was there from the start. */
  show(on: boolean) {
    this.hidden = !on;
    this.root.visible = on;
    this.lamp.intensity = 0; // until the next update
    if (this.lamp.parent) (on ? this.root : this.root.parent ?? this.root).add(this.lamp);
  }

  /** Frees what is only this character's; the model itself stays loaded. */
  dispose() { this.gone = true; this.body.dispose(); this.lamp.removeFromParent(); this.glass?.dispose(); }
}
