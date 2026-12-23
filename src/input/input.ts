import { Vector3 } from 'three';
import { onSetting, settings } from '../game/settings';

/** Things a player can ask for. Skills are slots: whoever binds one decides what it does. */
export type Action = 'attack' | 'dodge' | 'skill1' | 'skill2' | 'skill3' | 'skill4' | 'skill5' | 'interact' | 'welcome' | 'decline' | 'inventory' | 'map' | 'forms' | 'book' | 'chat' | 'emotes' | 'pet' | 'pause';
export type Device = 'desktop' | 'gamepad';

/** One way to play. Directions are on the ground: x to the right of the screen, z towards the player, length 0 to 1. */
export interface Source {
  readonly device: Device;
  /** Runs once a frame, before anything reads the input. For devices that have to be asked, such as gamepads. */
  poll?(): void;
  /** Writes the wanted walking direction and returns true, or returns false while this device is not steering. */
  steer(out: Vector3, hero: Vector3): boolean;
  /** Writes which way to face and returns true, or returns false while this device is not aiming. */
  aim?(out: Vector3): boolean;
  /** Writes the point on the ground attacks should go to and returns true, for devices that point at things. `a` is what it is for: an attack may already have a target. Unlike `aim` it does not turn a walking hero. */
  spot?(out: Vector3, a?: Action): boolean;
  /** Lets go of everything: the hero travelled, a menu opened or the window lost focus. */
  reset(): void;
}

const MENU: ReadonlySet<Action> = new Set<Action>(['inventory', 'map', 'forms', 'book', 'pet', 'pause']); // these still work while a menu is open

/** What the player wants, whichever device it came from. Devices report here and the game reads from here. */
export class Input {
  /** Wanted walking direction. */
  readonly move = new Vector3();
  /** Wanted facing, or null when the device leaves it to the game. */
  aim: Vector3 | null = null;
  /** The device used last. */
  device: Device = 'desktop';
  /** Each says whether the mouse is over someone to talk to, so that a click there is no attack. */
  readonly people: ((e: PointerEvent) => boolean)[] = [];
  private sources: Source[] = [];
  private bound = new Map<Action, Set<() => void>>();
  private down = new Map<Action, number>(); // and when each was pressed
  private watchers = new Set<(d: Device) => void>();
  private aimed = new Vector3(); private pointed = new Vector3();
  /** One action that still gets through while the game is paused: talking goes on with the key that began it. */
  open: Action | null = null;
  private stopped = false;

  private going = false; // attacks go on by themselves until the next press

  constructor() {
    addEventListener('blur', () => this.reset());
    onSetting('pressToAttack', () => this.release('attack', true));
  }

  /** The first source that steers wins, so add the most deliberate one first. */
  add(s: Source) { this.sources.push(s); }

  /** Runs `fn` on every press of an action. Returns a function that undoes it. */
  on(a: Action, fn: () => void) {
    const fns = this.bound.get(a) ?? new Set();
    this.bound.set(a, fns.add(fn));
    return () => { fns.delete(fn); };
  }

  /** Where the device in use points, or null when it cannot. */
  spot(a?: Action): Vector3 | null { return this.sources.some((s) => s.device === this.device && s.spot?.(this.pointed, a)) ? this.pointed : null; }

  /** Whether anything answers to this action, so on-screen buttons and hints can leave out empty slots. */
  has(a: Action) { return !!this.bound.get(a)?.size; }
  /** Whether an action is held, and has been for at least `ms`: a short press is one request, not the start of a run of them. */
  isHeld(a: Action, ms = 0) { return performance.now() - (this.down.get(a) ?? Infinity) >= ms; }

  /** `held`: whoever presses also decides when it ends, so it never starts attacks that go on by themselves. */
  press(a: Action, from: Device, held = false) {
    this.use(from);
    if (this.stopped && !MENU.has(a) && a !== this.open) return;
    if (a === 'attack' && settings.pressToAttack && !held) {
      if (this.going) { this.release(a, true); return; }
      this.going = true;
    }
    this.down.set(a, performance.now());
    for (const fn of [...this.bound.get(a) ?? []]) fn();
  }

  /** `stop` also ends attacks that go on by themselves. */
  release(a: Action, stop = false) {
    if (a === 'attack') { if (this.going && !stop) return; this.going = false; }
    this.down.delete(a);
  }

  /** Tells the game which device is in use. Sources call this for steering too, not only for buttons. */
  use(d: Device) {
    if (d === this.device) return;
    this.device = d;
    for (const fn of this.watchers) fn(d);
  }

  /** Runs `fn` whenever the player switches device. Returns a function that undoes it. */
  onDevice(fn: (d: Device) => void) { this.watchers.add(fn); return () => { this.watchers.delete(fn); }; }

  /** Set while a menu is open: the hero stands still and only menu actions get through. */
  get paused() { return this.stopped; }
  set paused(p: boolean) { if (p !== this.stopped) { this.stopped = p; this.reset(); } }

  reset() {
    this.down.clear();
    this.going = false;
    this.move.set(0, 0, 0);
    this.aim = null;
    for (const s of this.sources) s.reset();
  }

  /** Once a frame, before the hero moves. */
  update(hero: Vector3) {
    for (const s of this.sources) s.poll?.();
    this.move.set(0, 0, 0);
    this.aim = null;
    if (this.stopped) return;
    if (!this.sources.some((s) => s.steer(this.move, hero))) this.move.set(0, 0, 0);
    if (this.sources.some((s) => s.aim?.(this.aimed))) this.aim = this.aimed;
  }
}
