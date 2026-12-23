import type { Mood } from './moods';
import type { Gesture, Job, Stance } from './poses';
import type { Villager } from './villager';

/** One thing somebody does in their day, and where. A day is a short round of these, told by what the hands do instead of by words. */
export interface Chore {
  at: { x: number; z: number; heading: number };
  /** Seconds it takes, about. */
  long: number;
  be?: Stance;
  work?: Job;
  /** How high the seat is, in metres. */
  seat?: number;
  /** Now and then while they are at it. */
  does?: Gesture[];
  mood?: Mood;
  /** Something to look at the whole time, such as the road somebody should come home by. */
  watch?: { x: number; y: number; z: number };
  /** Only while this holds: the oven of a dark village is cold. */
  when?(): boolean;
  /** Runs as it begins and as it ends, to put a loaf in a hand or on a sill. */
  start?(): void; end?(): void;
}
/** Finds the way between two places, without its first point. Left out, people walk straight. */
export type Ways = (from: { x: number; z: number }, to: { x: number; z: number }) => { x: number; z: number }[];

const TALKS = 2.9, NOTICES = 5; // metres
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Somebody's day: from one chore to the next, for ever. They stop for the hero who talks to them, nod to one who comes by, and go on where
 * they were. Everything comes from `update`, so a scene can take a person out of their day with `pause` and give them back.
 */
export class Life {
  private i = -1;
  private left = 0;
  private busy = false; private paused = false;
  private next = 3;
  private met = false; private held = false;
  private hark = 0; private still = false;
  private rolls: number;

  constructor(readonly who: Villager, private day: Chore[], private ways: Ways = (_, to) => [to]) {
    this.rolls = who.def.name.length * 7.3;
  }

  /** A number from 0 to 1 that is the same in every run, so pictures and tests repeat. */
  private roll() { this.rolls = (this.rolls * 16.807 + 0.618) % 1000; return this.rolls % 1; }

  /** What they are at, or on their way to. */
  get chore(): Chore | undefined { return this.day[this.i]; }
  /** True while they are at it, false on the way. */
  get working() { return this.busy; }

  /** A different day, for instance once the village is awake. */
  change(day: Chore[]) { this.leave(); this.day = day; this.i = -1; }

  /** A scene takes over: they stop, and nothing here moves them until `resume`, which goes on where they were, or with chore `i`. */
  pause() { if (this.paused) return; this.leave(); this.paused = true; this.who.stop(); }
  resume(i = this.i) { if (!this.paused) return; this.paused = false; if (this.who.being !== 'stand') this.who.be('stand'); this.i = Math.max(-1, i - 1); this.go(); }

  /** They heard something: the hands stop, the head comes up, and after so many seconds they go on where they were. */
  listen(seconds: number) { if (!this.paused) this.hark = Math.max(this.hark, seconds); }
  /** Still listening. */
  get listening() { return this.hark > 0; }

  /** Puts them straight at a chore, for a village that was already awake when the hero came. */
  settle(i = Math.floor(this.roll() * this.day.length)) {
    const c = this.day[i];
    if (!c || c.when?.() === false) return;
    this.i = i;
    this.who.place(c.at.x, c.at.z, c.at.heading);
    this.begin(c);
    this.left *= this.roll();
  }

  /** The next chore whose time it is. */
  private after() { for (let k = 1; k <= this.day.length; k++) { const i = (this.i + k) % this.day.length; if (this.day[i].when?.() !== false) return i; } return -1; }
  /** Done with this one. Whoever stays in the same seat for the next doesn't get up in between. */
  private turnOver() {
    const c = this.chore, next = this.day[this.after()], stays = c && next && next.be === c.be && near(next.at, c.at) < 0.05;
    this.leave(!!stays);
    this.go();
    if (stays) this.begin(this.chore!);
  }

  private leave(stays = false) {
    if (!this.busy) return;
    this.busy = false; this.still = false; this.hark = 0;
    this.chore?.end?.();
    if (!stays) this.who.be('stand');
    this.who.work(); this.who.mood('plain'); this.who.lookAt();
  }

  private begin(c: Chore) {
    const { who } = this;
    this.busy = true;
    this.left = c.long * (0.75 + 0.5 * this.roll());
    this.next = 2 + 3 * this.roll();
    who.turnTo(c.at.heading);
    if (c.be) who.be(c.be, c.seat);
    this.tend(c);
    c.start?.();
  }
  /** Hands, face and eyes at what they are doing. */
  private tend(c: Chore) {
    const { who } = this;
    who.work(c.work);
    who.mood(c.mood ?? 'plain');
    who.lookAt(c.watch && who.pos.clone().set(c.watch.x, c.watch.y, c.watch.z));
  }

  private go() {
    const i = this.after();
    if (i < 0) return;
    this.i = i;
    const c = this.day[i];
    if (near(this.who.pos, c.at) < 0.05) { this.who.turnTo(c.at.heading); return; }
    const way = this.ways(this.who.pos, c.at), end = way.pop() ?? c.at;
    this.who.walkTo(end.x, end.z, { via: way, heading: c.at.heading });
  }

  update(dt: number, hero?: { x: number; z: number }) {
    const { who } = this;
    if (this.paused || !this.day.length) return;
    // talking comes before everything: the hands stop, the face turns, and afterwards the work goes on
    if (who.speaking && hero) {
      if (!this.held) { this.held = true; if (!this.busy) who.stop(); if (who.being !== 'sit') who.be('stand'); }
      if (who.being !== 'sit') who.turnTowards(hero);
      return;
    }
    if (this.held) {
      this.held = false;
      const c = this.chore;
      if (this.busy && c) { who.turnTo(c.at.heading); if (c.be) who.be(c.be, c.seat); } else this.i--;
      if (!this.busy) this.go();
    }
    if (this.hark > 0) {
      this.hark -= dt;
      if (!this.still) {
        this.still = true;
        if (!this.busy) who.stop();
        who.work(); who.mood('listening');
        if (hero) who.lookAt(who.pos.clone().set(hero.x, who.pos.y + 1.3, hero.z)); // where it came from, not after whoever walks on
      }
      if (this.hark > 0) return;
    }
    if (this.still) {
      this.still = false;
      const c = this.chore;
      if (this.busy && c) this.tend(c); else { who.mood('plain'); who.lookAt(); this.i--; this.go(); }
    }
    const d = hero ? near(hero, who.pos) : Infinity;
    if (d < NOTICES && !this.met) { this.met = true; if (!who.acting && !who.hushed && this.busy) who.gesture(d < TALKS ? 'nod' : 'wave'); }
    if (d > NOTICES * 2.5) this.met = false;

    if (!this.busy) {
      const c = this.chore;
      if (!c) this.go();
      else if (who.arrived) this.begin(c);
      return;
    }
    const c = this.chore!;
    if ((this.next -= dt) < 0) { this.next = 4 + 6 * this.roll(); if (c.does?.length && !who.acting) who.gesture(c.does[Math.floor(this.roll() * c.does.length)]); }
    if ((this.left -= dt) < 0 || c.when?.() === false) this.turnOver();
  }
}
