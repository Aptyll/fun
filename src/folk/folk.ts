import * as THREE from 'three';
import { type Kit, kit } from '../world/assets';
import { twin } from '../render/material';
import { casts } from '../render/shade';
import { prepare } from '../render/usher';
import { damp, wrap } from '../game/ease';
import { floorAt } from '../game/ground';
import { block } from '../world/layout';

/** What a friendly character looks like and how it is jointed. Metres, facing +z, feet at 0. */
export interface FolkLook {
  name: string;
  /** Where people know them from, such as "at the Loaf": stands beside the name in the talk window. */
  from?: string;
  /** File in public/models, without the ending. */
  model: string;
  /** Where each part of the model turns: the same numbers as JOINTS in the Blender script, as [x, z, -y] there. */
  joints: Record<'head' | 'lids' | 'arm' | 'lantern', [number, number, number]>;
  scale: number;
  /** Top of the head, where speech bubbles point. */
  height: number;
  /** Where their face is in the talk window: see src/talk/portrait.ts. */
  portrait?: { up?: number; show?: number; turn?: number };
  /** Room kept clear around it. */
  radius: number;
  /** Parts only this character has, such as ears or a tail: where they turn, and whether they ride on the head. */
  more?: Record<string, { at: [number, number, number]; head?: boolean }>;
  /** Middle of their light, from the lantern's joint. Left out, it is the glass of a hanging lantern. */
  glass?: [number, number, number];
  /** Their own way of moving. Runs last each frame, after the movements everyone shares, and may change any of them. */
  manner?(p: Record<string, THREE.Mesh>, s: Bearing): void;
}

/** What a character is doing, for `manner`. The levels run from 0 to 1 and are already eased. */
export interface Bearing {
  t: number;
  /** Stands and turns the whole figure. Set it with +=, because it already holds the turn towards the hero. */
  root: THREE.Object3D;
  /** Waving to the hero from afar, talking, celebrating. */
  wave: number; talk: number; joy: number;
  /** Free to do something of their own: not waving, talking or celebrating. */
  idle: number;
  /** Their quest is done and their lantern burns. */
  glad: number;
  breath: number;
}

/** What a scene tells a character to do, instead of what they do by themselves. */
export interface Led { heading: number; look: (() => THREE.Vector3) | null; talking: boolean; /** Each 0 to 1, or radians for the head. */ wave: number; nod: number; shake: number }

/** 0 to 1 and back, `long` seconds in all, starting `from` seconds into every `every` seconds. For habits. */
export const habit = (t: number, every: number, from: number, long: number) => { const k = ((((t - from) % every) + every) % every) / long; return k < 1 ? Math.min(1, Math.sin(k * Math.PI) * 1.8) ** 2 : 0; };

const HANGING: [number, number, number] = [0, -0.24, 0]; // the glass of a lantern, from its hook
const SETTLE = 0.5; // seconds of play before the model is fetched

const clamp = THREE.MathUtils.clamp, T = new THREE.Vector3();

/**
 * A friendly character who stands somewhere, notices the hero, waves and talks. Built from rigid parts, moved in code.
 * The model is fetched a moment after the game is on screen, so it adds nothing to the loading screen or to the first frames.
 */
export class Folk {
  readonly root = new THREE.Group();
  readonly pos: THREE.Vector3;
  /** Set each frame by whoever gives the character something to do. */
  hail = false;
  speaking = false;
  /** 0 to 1: how brightly their lantern burns. */
  flame = 0;
  /** Set while a scene leads them. */
  led: Led | null = null;
  /** Their light. It is in the world from the start, dark, because a lamp more or less makes every shader start over. */
  readonly lamp = new THREE.PointLight(new THREE.Color(1.0, 0.5, 0.18), 0, 7, 1.8);
  private parts: Record<string, THREE.Mesh> = {};
  private mats: THREE.MeshStandardMaterial[] = [];
  private coming?: Promise<void>;
  private gone = false; private hidden = false;
  private waited = 0;
  private heading: number;
  private told = 0;
  private cheering = 0; private joy = 0;
  private look = 0; private nod = 0; private lift = 0; private talk = 0; private turning = 0;

  constructor(readonly def: FolkLook, x: number, z: number, private home: number) {
    this.pos = new THREE.Vector3(x, floorAt(x, z), z);
    this.heading = home;
    this.root.position.copy(this.pos);
    this.root.scale.setScalar(def.scale);
    this.root.userData.folk = def.name;
    this.root.rotation.y = home;
    this.root.add(this.lamp);
    block(x, z, def.radius);
  }

  /** True once the model stands in the world. */
  get here() { return this.mats.length > 0; }

  /** Fetches the model, trying again after a dropped connection. Safe to call often. */
  arrive() { return (this.coming ??= this.fetch()); }

  private async fetch() {
    while (!this.gone && !this.here) {
      try {
        const model = await kit(this.def.model, { hero: true }, 0);
        if (!this.gone) await this.build(model);
      } catch { await new Promise((r) => setTimeout(r, 5000)); }
    }
  }

  private async build({ geo, mat }: Kit) {
    const { def } = this, glass = twin(mat), parts: Record<string, THREE.Mesh> = {};
    for (const [n, g] of Object.entries(geo)) {
      const m = (parts[n] = new THREE.Mesh(g, n === 'lantern' ? glass : mat));
      casts(m).receiveShadow = true;
      m.position.set(...(def.joints[n as keyof FolkLook['joints']] ?? def.more?.[n]?.at ?? [0, 0, 0]));
      m.rotation.order = n === 'arm' ? 'ZYX' : 'YXZ'; // the arm lifts first, then swings sideways
    }
    await prepare(Object.values(parts));
    if (this.gone) { mat.dispose(); glass.dispose(); return; }
    this.parts = parts;
    this.root.add(...Object.values(parts));
    // eyelids ride on the head
    const { head, lids, lantern } = parts;
    lids.position.set(0, 0, 0);
    lids.castShadow = false;
    head.add(lids);
    for (const [n, m] of Object.entries(def.more ?? {})) if (m.head) { parts[n].position.sub(head.position); head.add(parts[n]); }
    this.lamp.position.set(...(def.glass ?? HANGING));
    if (this.lamp.parent) lantern.add(this.lamp); // a quest that lights them its own way has taken it out
    this.mats = [mat, glass];
  }

  /** Which way they stand now. */
  get facing() { return this.heading; }
  /** Moves them, for a scene. What they block stays where it was. */
  stand(x: number, z: number, heading: number) { this.pos.set(x, floorAt(x, z), z); this.root.position.copy(this.pos); this.heading = heading; }

  /** Middle of the lantern's glass. */
  lanternAt(out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return out.set(...(this.def.glass ?? HANGING)).applyMatrix4(this.parts.lantern.matrixWorld); }

  /** A moment of joy, for when a quest ends well. */
  cheer(seconds = 3) { this.cheering = seconds; }

  /** Small talk: the next of several things to say, from the first again after the last. */
  next(talks: string[][]) { return talks[this.told++ % talks.length]; }

  update(dt: number, t: number, hero: THREE.Vector3) {
    if (!this.here) { if ((this.waited += dt) > SETTLE) void this.arrive(); return; }
    const { led } = this, speaking = led ? led.talking : this.speaking;
    if (led) hero = led.look?.() ?? T.set(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(4).add(this.pos);
    const { head, lids, arm, lantern, body } = this.parts, dx = hero.x - this.pos.x, dz = hero.z - this.pos.z, d = Math.hypot(dx, dz);
    const to = Math.atan2(dx, dz);

    // an old body turns slowly, rocking from foot to foot, and never so far that the camera only sees the shell
    const off = wrap(to - this.home), goal = led ? led.heading : speaking ? this.home + clamp(off, -0.6, 0.6) : this.home, turn = wrap(goal - this.heading);
    this.turning = damp(this.turning, Math.min(1, Math.abs(turn) * 4), 8, dt);
    this.heading += clamp(turn, -1, 1) * (1 - Math.exp(-3 * dt));
    const step = Math.sin(t * 9) * this.turning;
    this.root.rotation.set(0, this.heading, step * 0.035);
    this.root.position.y = this.pos.y + Math.abs(step) * 0.018;

    this.talk = damp(this.talk, speaking ? 1 : 0, 6, dt);
    const breath = Math.sin(t * 1.5);
    body.scale.set(1 + 0.006 * breath, 1 + 0.004 * breath, 1 + 0.010 * breath);

    const near = d < 10, idle = Math.sin(t * 0.31) * Math.sin(t * 0.17 + 2) * 0.7;
    this.look = damp(this.look, near ? clamp(wrap(to - this.heading), -0.95, 0.95) : idle, near ? 5 : 1.5, dt);
    this.nod = damp(this.nod, near ? clamp(0.16 - d * 0.02, -0.04, 0.12) : 0.10, 4, dt);
    const chat = this.talk * (Math.sin(t * 6.3) * 0.045 + Math.sin(t * 3.7) * 0.05);
    head.rotation.set(-0.06 - this.nod + chat + 0.012 * breath + (led?.nod ?? 0), this.look + (led?.shake ?? 0), this.talk * Math.sin(t * 2.3) * 0.05);
    head.position.y = this.def.joints.head[1] + 0.005 * breath;

    const b = (t * 0.29) % 1, wink = (at: number) => b > at && b < at + 0.035;
    lids.visible = wink(0.1) || wink(0.62) || wink(0.68);

    // the arm lifts high to wave, and stirs a little while talking
    this.lift = damp(this.lift, (led ? led.wave > 0.1 : this.hail && !speaking && d > 3 && d < 15 && Math.sin(t * 0.9) > -0.5) ? 1 : 0, 5, dt);
    const w = this.lift;
    arm.rotation.set(-2.1 * w + (1 - w) * (0.03 * breath - this.talk * (0.22 + 0.16 * Math.sin(t * 2.9))), this.talk * 0.12 * Math.sin(t * 2.1), w * (0.6 + 0.35 * Math.sin(t * 8)));

    lantern.rotation.set(0.05 * Math.sin(t * 2.1) + step * 0.1, 0.1 * Math.sin(t * 0.7), 0.06 * Math.sin(t * 1.7 + 1) - step * 0.12);
    const f = this.flame * (0.93 + 0.07 * Math.sin(t * 9 + Math.sin(t * 5.3) * 2));
    this.cheering -= dt;
    this.joy = damp(this.joy, this.cheering > 0 ? 1 : 0, 7, dt);
    this.def.manner?.(this.parts, { t, root: this.root, wave: w, talk: this.talk, joy: this.joy, idle: (1 - w) * (1 - this.talk) * (1 - this.joy), glad: this.flame, breath });
    this.mats[1].emissiveIntensity = 1.6 * f;
    this.lamp.intensity = this.hidden ? 0 : 13 * f;
  }

  /** Scenes hide everyone for a while. The lamp stays in the world, dark, for the same reason it was there from the start. */
  show(on: boolean) {
    this.hidden = !on;
    this.root.visible = on;
    this.lamp.intensity = 0; // until the next update
    if (this.lamp.parent) (on ? this.parts.lantern ?? this.root : this.root.parent ?? this.root).add(this.lamp);
  }

  /** Frees what is only this character's; the model itself stays loaded. */
  dispose() { this.gone = true; this.root.removeFromParent(); this.lamp.removeFromParent(); this.mats.forEach((m) => m.dispose()); }
}
