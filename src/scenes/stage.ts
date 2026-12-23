import { Vector3 } from 'three';
import type * as THREE from 'three';
import type { Hero } from '../hero/hero';
import type { Pipeline } from '../render/pipeline';
import type { World } from '../world/world';
import type { Assets } from '../world/assets';
import { Curtain } from './curtain';
import { glide, type Key } from './track';

/** Where the camera looks (x, y, z), how close it is (1 is the game's own distance), and its tilt and turn in degrees. */
export type Shot = Key<'x' | 'y' | 'z' | 'zoom' | 'pitch' | 'yaw'>;
export interface View { x: number; y: number; z: number; zoom: number; pitch: number; yaw?: number }

/** What a scene may touch. */
export interface Set {
  world: World; hero: Hero; A: Assets; pipe: Pipeline;
  /** Everything solid, and the layer of light over it. What a scene adds here it also takes away. */
  scene: THREE.Scene; fx: THREE.Scene;
  /** Shows or hides enemies, and friendly characters. */
  company(enemies: boolean, folk: boolean): void;
}

/** A short piece of story played with the game's own world. docs/SCENES.md shows how to make one. */
export interface Scene {
  /** Seconds. */
  length: number;
  /** What is written on screen: from when, for how long. */
  lines: { t: number; for: number; text: string; /** Whose words these are. Left out, it is the story speaking. */ who?: string }[];
  /** A name shown large, for somebody who matters. */
  card?: { t: number; for: number; name: string; under: string };
  shots: Shot[];
  /** While this lasts the camera leaves the game's own view for the first shot. Left out, the scene begins with a cut. */
  away?: [number, number];
  /** While this lasts the camera drifts from the last shot to the game's own view. */
  home: [number, number];
  /** Black over the picture, 0 to 1. */
  dark?(t: number): number;
  /** Things that happen at one moment. They do not happen when the scene is skipped. */
  cues?: [number, () => void][];
  /** Every frame, before the world is drawn. `t` is seconds into the scene, `clock` the game's own time. */
  frame(t: number, dt: number, clock: number): void;
  /** Which way the hero walks, length up to 1. Left out, they stay. */
  steer?: THREE.Vector3;
  /** Leaves everything as play goes on from here. Always runs, also when the scene is `skipped` at its first second. */
  end(skipped: boolean): void;
  /** Seconds at the start in which nothing skips, so a button meant for the fight before does not. */
  quiet?: number;
}
export type Script = (set: Set) => Scene;

const STAY = new Vector3();
const SLIP = 0.1, STEP = 1 / 30; // seconds a scene may lag behind its music, and how finely it catches up
const QUIET = 0.8, AGAIN = 350; // seconds at the start in which nothing skips, and ms between the press that asks and the one that skips

/** Plays scenes: moves the camera, shows the lines, keeps the controls away from the hero, and lets the player skip. */
export class Stage {
  private now: Scene | null = null;
  private t = 0;
  private cue = 0;
  private leaving = false;
  private began = 0; // by the clock on the wall, so a slow computer does not take longer to let the player skip
  private closing = false; // black is falling, and the scene follows
  private last = 0; // when a key was last heard, since a controller's Start button arrives twice
  private done: (() => void) | null = null;
  private curtain = new Curtain(() => this.leave());
  private seen: View = { x: 0, y: 0, z: 0, zoom: 1, pitch: 47, yaw: 0 };
  /** Runs when a scene starts or ends. */
  changed = () => {};
  /** Runs when the picture has to jump to the game's own view, under black. */
  jumped = () => {};

  constructor(private set: () => Set) {
    addEventListener('keydown', (e) => {
      if (!this.on || e.repeat || e.code === 'Escape' || e.metaKey || e.ctrlKey || e.altKey) return; // Escape arrives through nudge
      this.nudge();
    });
    addEventListener('pointerdown', () => this.nudge());
  }

  /** Where the scene sends the hero, or null while the player decides. */
  get steer() { return this.on ? this.now?.steer ?? STAY : null; }
  get on() { return this.now !== null || this.closing; }

  /** Lets the picture go black before a scene that starts in the dark. `play` has to follow. */
  close() {
    this.closing = true;
    this.changed();
    return this.curtain.fall();
  }

  /** Plays a scene and resolves once the player is back in the game. */
  play(script: Script): Promise<void> {
    this.now?.end(true);
    this.done?.();
    this.t = this.cue = 0;
    this.began = performance.now();
    this.leaving = this.closing = false;
    this.now = script(this.set());
    this.curtain.raise();
    this.changed();
    return new Promise((r) => { this.done = r; });
  }

  /** Any key, click or button while a scene plays: the first one shows how to skip, the next one skips. */
  nudge() {
    const now = performance.now();
    if (!this.now || this.leaving || now - this.began < (this.now.quiet ?? QUIET) * 1000 || now - this.last < AGAIN) return;
    this.last = now;
    if (this.curtain.asking) this.leave(); else this.curtain.ask();
  }

  private leave() {
    if (!this.now || this.leaving) return;
    this.leaving = true;
    void this.curtain.blackout().then(() => { this.finish(true); this.jumped(); });
  }

  private finish(skipped = false) {
    const s = this.now, d = this.done;
    if (!s) return;
    this.now = this.done = null;
    s.end(skipped);
    this.curtain.drop();
    this.changed();
    d?.();
  }

  /** Every frame, after everything else has decided how it looks. */
  update(dt: number, clock: number) {
    const s = this.now;
    if (!s) return;
    this.t += dt;
    const { t } = this;
    if (!this.leaving) while (s.cues && this.cue < s.cues.length && t >= s.cues[this.cue][0]) s.cues[this.cue++][1]();
    s.frame(t, dt, clock);
    glide(s.shots, t, this.seen as Shot['v']);
    const said = s.lines.find((l) => t >= l.t && t < l.t + l.for);
    this.curtain.show(said?.text ?? '', said?.who ?? '', s.dark?.(t) ?? 0, t > s.home[0]);
    this.curtain.name(s.card && t >= s.card.t && t < s.card.t + s.card.for ? s.card : null);
    if (t >= s.length && !this.leaving) this.finish();
  }

  /**
   * Brings a scene that fell behind its music up to `time`, in small steps, so that the hero still walks every metre. Game time runs slower
   * than real time below 20 frames a second and stops when the computer stalls; music does neither. `walk` moves the hero by one step.
   */
  catchUp(time: number | null, clock: number, walk: (dt: number) => void) {
    if (time === null) return;
    for (let n = 0; this.now && !this.leaving && time - this.t > SLIP && n < 90; n++) { // at most three seconds a frame
      walk(STEP);
      this.update(STEP, clock);
    }
  }

  /** The camera for this moment and how much of it to use; null outside scenes. */
  view(): { view: View; share: number } | null {
    if (!this.now) return null;
    const [a, b] = this.now.home, k = 1 - Math.min(1, Math.max(0, (this.t - a) / (b - a))), { x, y, z, zoom, pitch, yaw = 0 } = this.seen, rad = Math.PI / 180;
    const soft = (n: number) => n * n * n * (n * (6 * n - 15) + 10), left = this.now.away ? Math.min(1, Math.max(0, (this.t - this.now.away[0]) / (this.now.away[1] - this.now.away[0]))) : 1;
    return { view: { x, y, z, zoom, pitch: pitch * rad, yaw: yaw * rad }, share: soft(k) * soft(left) };
  }
}
