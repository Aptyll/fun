import { Vector3 } from 'three';
import type { Actor } from '../scenes/actors';
import type { Subject } from '../scenes/camera';
import type { GestureName, Mood } from '../scenes/gestures';
import type { Gesture } from './poses';
import type { Villager } from './villager';

/** What the hero does with a whole body, in the villagers' own words. */
const AS: Partial<Record<GestureName, Gesture>> = { knock: 'beckon', raise: 'up' };

/** A villager as an actor: a scene takes them out of their day, and they go back to it when it ends. */
export class VillagerActor implements Actor {
  private left = 0;
  private held: { name: Gesture; until: number } | null = null; // a gesture asked to stay, begun again until its time is up
  private aim = new Vector3();
  private knelt = false;
  constructor(readonly who: Villager) { who.lend?.(true); who.stop(); }
  get name() { return this.who.def.name; }
  get pos() { return this.who.pos; }
  get height() { return this.who.def.height; }
  get eyes() { return this.who.eyes(this.aim).y - this.who.pos.y; }
  get root() { return this.who.root; }
  get heading() { return this.who.heading; }
  get walking() { return !this.who.arrived; }
  get acting() { return this.left > 0; }
  get talking() { return this.who.speaking; }
  set talking(on: boolean) { this.who.speaking = on; }
  walkTo(x: number, z: number, { run, then = [] }: { run?: boolean; then?: [number, number][] } = {}) {
    const way = [[x, z], ...then].map(([px, pz]) => ({ x: px, z: pz })), end = way.pop()!;
    this.who.walkTo(end.x, end.z, { run, via: way });
  }
  face(heading: number) { this.who.turnTo(heading); }
  lookAt(at: Vector3 | Subject | null) {
    const to = new Vector3();
    this.who.lookAt(!at ? undefined : 'isVector3' in at ? at : () => to.copy(at.pos).setY(at.pos.y + (at.eyes ?? at.height * 0.92)));
  }
  gesture(name: GestureName | null, { hold = 0 }: { hold?: number } = {}) {
    if (this.knelt) { this.who.be('stand'); this.knelt = false; }
    this.held = null; this.left = 0;
    if (!name) return 0;
    if (name === 'kneel') { this.who.be('kneel'); this.knelt = true; return (this.left = 1.4 + hold); }
    const g = AS[name] ?? (name as Gesture), { length } = this.who.gesture(g);
    if (hold) this.held = { name: g, until: hold };
    return (this.left = length + hold);
  }
  mood(name: Mood) { this.who.mood(name === 'calm' ? 'plain' : name); }
  place(x: number, z: number, heading: number) { this.who.be('stand'); this.knelt = false; this.held = null; this.left = 0; this.who.place(x, z, heading); }
  step(dt: number) {
    this.left = Math.max(0, this.left - dt);
    if (this.held && (this.held.until -= dt) > 0) { if (!this.who.acting) this.who.gesture(this.held.name); }
    if (this.knelt && !this.left) { this.who.be('stand'); this.knelt = false; }
    this.who.update(dt);
  }
  release() { const { who } = this; if (this.knelt) who.be('stand'); who.speaking = false; who.lookAt(); who.mood('plain'); who.lend?.(false); }
}
