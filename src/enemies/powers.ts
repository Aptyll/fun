import * as THREE from 'three';
import type { Prey } from '../game/combat';
import { sounds } from '../audio/sounds';
import { floorAt, glide } from '../game/ground';
import type { Telegraph } from '../world/telegraph';
import type { Beam } from './beams';
import type { EliteFx, Hoop } from './elitefx';
import type { Arena, Enemy } from './enemy';

// What makes an elite different. A power sits on top of any enemy and adds one rule to the fight; the enemy itself goes on as always.
// Every blow is announced in the usual hot pink, and asks for a turn like any attack, so it never lands on top of another.

export type PowerName = 'ringing' | 'smouldering' | 'brimming' | 'tethered' | 'drawing';

/** `health` comes on top of what every elite gets, so that a small one also lives long enough to use its power. `damage` is times that of a plain one. */
export const TOUGH = { health: 150, damage: 1.1, size: 1.36 };
/** All numbers of the powers. `share` is damage as a part of the enemy's own. */
export const POWER = {
  /** After each of its attacks a ring runs out along the ground. Roll through it. */
  ringing: { glow: 0.55, radius: 7, width: 0.75, seconds: 1.05, share: 0.59 },
  /** The ground burns where it has walked. Don't let it draw a circle around you. */
  smouldering: { step: 0.8, wide: 0.52, waits: 0.45, lasts: 4.2, share: 0.22, again: 0.7 },
  /** Lets out a burst at these shares of its health, and a last one after it falls. Back away in time. */
  brimming: { at: [0.75, 0.5, 0.25], radius: 3.1, last: 3.6, warn: 1.05, hold: 0.45, share: 1.5 },
  /** A line of light ties it to a companion, reaches out past both, and burns whoever stands in it. Fight from the side. Beat the companion and it snaps back. */
  tethered: { reach: 11, wide: 0.55, past: 2, waits: 0.8, share: 0.8, again: 0.5, stun: 2, loses: 0.15, rest: 0.5 },
  /** Pulls the hero in, then crushes what is close. Walk against it, or roll out. */
  drawing: { first: 1.4, every: 4.2, from: 9.5, radius: 2.7, seconds: 1.55, speed: 3.5, share: 1.7 },
} as const;

/** Which powers suit whom: a trail needs someone who runs, a pull someone who stands his ground. */
const SUITS: Record<string, readonly PowerName[]> = {
  rustling: ['smouldering', 'ringing', 'tethered', 'brimming'],
  scrapjaw: ['ringing', 'drawing', 'brimming', 'tethered'],
  ruinbound: ['drawing', 'brimming', 'ringing'], // too slow for a trail
  lampwright: ['tethered', 'brimming'], // it lives by its companions
  drumlin: ['smouldering', 'tethered', 'ringing'],
  floeguard: ['drawing', 'ringing', 'brimming'],
  padcroak: ['ringing', 'brimming'],
  nightbloom: ['drawing', 'tethered'],
  prismsnail: ['brimming', 'drawing', 'tethered'],
  geodling: ['smouldering', 'drawing', 'tethered'], // its stomp has a ring already, and it has its own way of breaking
  dunedelver: ['smouldering', 'ringing', 'brimming'],
  galewing: ['smouldering', 'tethered', 'brimming'],
};
const ANYONE: readonly PowerName[] = ['ringing', 'brimming'];

/** A power for this kind of enemy. `alone`: nobody to be tied to. */
export function pickPower(kind: string, alone: boolean, rnd: () => number): PowerName {
  const list = (SUITS[kind] ?? ANYONE).filter((p) => !alone || p !== 'tethered');
  return list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
}

/** Body colour of each. Bright and unlike the plain ones; pink stays the colour of danger, gold the hero's. */
export const TINT: Record<PowerName, THREE.Color> = {
  ringing: new THREE.Color(0.46, 0.76, 1.0), smouldering: new THREE.Color(1.0, 0.03, 0.05), brimming: new THREE.Color(1.0, 0.12, 0.52),
  tethered: new THREE.Color(0.32, 0.12, 1.0), drawing: new THREE.Color(0.03, 0.74, 0.50),
};

const P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export abstract class Power {
  /** 0 to 1, how much of its light shows. */
  protected lit = 0;
  /** Nothing of it is left. */
  over = false;

  constructor(readonly name: PowerName, protected me: Enemy, protected arena: Arena, protected fx: EliteFx) { sounds.need(name); }

  /** Ends the sound of a warning whose blow will not come. */
  protected hush?: () => void;

  /** Every frame, also after its owner has fallen, until `over`. */
  update(dt: number) {
    const { me } = this, on = me.hunting && !me.hidden;
    this.lit += ((on ? 1 : 0) - this.lit) * (1 - Math.exp(-5 * dt));
    if (me.hunting) this.act(dt); else if (me.health.dead) this.fallen(dt); else this.rest();
    this.show(dt);
  }
  protected abstract act(dt: number): void;
  protected show(_dt: number) {}
  /** Its owner went home: forget what was begun. */
  protected rest() {}
  protected fallen(_dt: number) { this.over = true; }
  /** Takes its light and warnings out of the world. */
  dispose() { this.rest(); this.over = true; }

  protected hurt(hero: Prey, kind: string, share: number, from: { x: number; z: number } | null, push = 0, power = 1) {
    const { fight } = this.arena, dir = from ? new THREE.Vector3(hero.pos.x - from.x, 0, hero.pos.z - from.z) : UP.clone();
    return fight.strike(hero, { from: null, kind, damage: this.me.might * share, push, power, dir: dir.lengthSq() > 1e-4 ? dir : undefined });
  }
  protected flash(at: THREE.Vector3, power: number, height = 0.4) { this.arena.fx.impact(P.copy(at).setY(at.y + height), { dir: UP.clone(), surface: 'arcane', power, floor: at.y }); }
}

class Ringing extends Power {
  private busy = false;
  private due = 0; // seconds left in which a ring may still find its turn
  private drop: { at: THREE.Vector3; mark: Telegraph; t: number } | null = null;
  private rings: { warning: Telegraph; hit: Set<Prey> }[] = [];
  private hoop: Hoop = this.fx.hoop(TINT.ringing);

  protected act(dt: number) {
    const { me, arena } = this, { glow, radius, seconds } = POWER.ringing;
    if (this.busy && !me.attacking && !me.reeling) this.due = 2; // breaking its balance in time stops the ring as well
    this.busy = me.attacking;
    this.due -= dt;
    if (this.due > 0 && !this.drop && !me.hidden && arena.turn(me, [glow + Math.min(1, flat(me.pos, arena.hero.pos) / radius) * seconds], true)) {
      this.due = 0;
      const at = me.pos.clone();
      this.drop = { at, mark: arena.warnings.start({ shape: 'circle', radius: 1.7 }, at, 0, glow), t: 0 }; // the same glow that announces the Gatewarden's rings
      this.hush = sounds.play('warn.ringing.ring', { at });
    }
    this.run(dt);
  }

  private run(dt: number) {
    const { drop, arena } = this, { glow, radius, width, seconds } = POWER.ringing;
    if (drop && (drop.t += dt) >= glow) {
      this.rings.push({ warning: arena.warnings.start({ shape: 'wave', radius, width }, drop.at, 0, seconds), hit: new Set() });
      this.flash(drop.at, 1.1, 0.15);
      sounds.play('enemy.ringing.ring', { at: drop.at });
      this.drop = null;
    }
    for (const r of this.rings) if (r.warning.progress > 0.06) for (const p of arena.prey) if (!r.hit.has(p) && !p.down && r.warning.covers(p.pos, 0.12)) { r.hit.add(p); this.hurt(p, 'ring', POWER.ringing.share, r.warning.at, 4, 1.2); }
    this.rings = this.rings.filter((r) => r.warning.progress < 1);
  }

  private unring() { if (this.drop) { this.drop.mark.cancel(); this.hush?.(); } this.drop = null; }
  /** A ring on its way runs to its end whatever happens to the one that sent it, so the paint never lies. */
  protected override fallen(dt: number) { this.unring(); this.run(dt); if (!this.rings.length && this.lit < 0.02) this.over = true; }
  protected override rest() { this.unring(); for (const r of this.rings) r.warning.cancel(); this.rings = []; this.busy = false; this.due = 0; }

  protected override show() {
    const { me, hoop, drop } = this, t = this.arena.time, k = drop ? Math.min(1, drop.t / POWER.ringing.glow) : 0;
    hoop.at.copy(me.pos).setY(me.pos.y + me.height * 0.55 * (1 - k * k) + 0.08);
    hoop.radius = me.radius + 0.42 + k * 0.5;
    hoop.tilt.set(Math.sin(t * 1.7) * 0.22 * (1 - k), Math.cos(t * 1.7) * 0.22 * (1 - k));
    hoop.power = this.lit * (1 + k * 1.2);
  }
  override dispose() { super.dispose(); this.hoop.out(); }
}

class Smouldering extends Power {
  private last = new THREE.Vector3().copy(this.me.pos);
  private spark = 0;

  protected act(dt: number) {
    const { me, arena, fx } = this, { step, wide, waits, lasts, share } = POWER.smouldering, gone = flat(me.pos, this.last);
    if (gone > step * 3) this.last.copy(me.pos); // it was moved, not walking
    else if (gone > step) { fx.scorch(this.last, me.pos, wide, waits, lasts, me.might * share); sounds.play('enemy.smouldering.trail', { at: this.last }); this.last.copy(me.pos); }
    if ((this.spark -= dt) < 0) {
      this.spark = 0.09;
      const { rnd } = arena, a = rnd() * 6.28;
      arena.fx.puff(P.set(me.pos.x + Math.sin(a) * me.radius * 0.7, me.pos.y + 0.2 + rnd() * me.height * 0.7, me.pos.z + Math.cos(a) * me.radius * 0.7), new THREE.Vector3(Math.sin(a) * 0.3, 1.1, Math.cos(a) * 0.3), 0.28, 0.55, TINT.smouldering);
    }
  }
  protected override rest() { this.last.copy(this.me.pos); }
}

class Brimming extends Power {
  private left = [...POWER.brimming.at];
  private burst: { warning: Telegraph; seconds: number; t: number } | null = null;
  private waiting = false; private ended = false;
  private swell = 0;
  private bubble = this.fx.bubble(TINT.brimming);

  protected act(dt: number) {
    const { me } = this;
    if (me.health.ratio >= 1) this.left = [...POWER.brimming.at]; // mended at home
    if (this.left.length && me.health.ratio <= this.left[0]) { while (this.left.length && me.health.ratio <= this.left[0]) this.left.shift(); this.waiting = true; }
    this.run(dt, POWER.brimming.radius);
  }

  private run(dt: number, radius: number) {
    const { me, arena, burst } = this, { warn, hold, share } = POWER.brimming, seconds = me.health.dead ? warn + 0.2 : warn;
    if (burst) {
      burst.t += dt;
      if (burst.t < burst.seconds - hold && !me.health.dead) burst.warning.at.copy(me.pos); // follows it at first, then holds still
      if (burst.t < burst.seconds) return;
      for (const p of arena.prey) if (!p.down && burst.warning.covers(p.pos, p.radius * 0.5)) this.hurt(p, 'burst', share, burst.warning.at, 9, 1.6);
      this.flash(burst.warning.at, 1.8, 0.7);
      arena.fx.billow(burst.warning.at, 2, 16);
      sounds.play('enemy.brimming.burst', { at: burst.warning.at });
      this.burst = null;
    } else if (this.waiting && (me.health.dead || !me.hidden) && arena.turn(me, [seconds], true)) {
      this.waiting = false;
      this.burst = { warning: arena.warnings.start({ shape: 'circle', radius }, me.pos, 0, seconds), seconds, t: 0 };
      this.hush = sounds.play(me.health.dead ? 'warn.brimming.last' : 'warn.brimming.burst', { at: me.pos });
    }
  }

  protected override fallen(dt: number) {
    if (!this.ended) { this.ended = true; this.unburst(); this.waiting = true; }
    this.run(dt, POWER.brimming.last);
    if (!this.waiting && !this.burst) this.over = true;
  }
  protected override rest() { this.unburst(); this.waiting = false; }
  private unburst() { if (this.burst) { this.burst.warning.cancel(); this.hush?.(); } this.burst = null; }

  protected override show(dt: number) {
    const { me, bubble, burst } = this, fill = this.left.length ? 1 - (me.health.ratio - this.left[0]) / ((POWER.brimming.at[POWER.brimming.at.length - this.left.length - 1] ?? 1) - this.left[0]) : 1 - me.health.ratio / POWER.brimming.at.at(-1)!;
    const k = burst ? burst.t / burst.seconds : 0, goal = this.ended ? 1 : THREE.MathUtils.clamp(fill, 0, 1);
    this.swell += (goal - this.swell) * (1 - Math.exp(-8 * dt));
    bubble.at.copy(this.ended && burst ? burst.warning.at : me.pos).y += me.height * 0.5;
    bubble.radius = Math.max(me.radius, me.height * 0.5) * (1.05 + this.swell * 0.25 + k * 0.45);
    bubble.power = (this.ended ? 1 : this.lit) * (0.5 + this.swell * 0.6 + k * k * 1.8);
  }
  override dispose() { super.dispose(); this.bubble.out(); }
}

class Tethered extends Power {
  private other: Enemy | null = null;
  private line: Beam = this.arena.beams.light(POWER.tethered.wide);
  private age = 0; private wait = 0.6; private burnt = new WeakMap<Prey, number>();
  private hoops = [this.fx.hoop(TINT.tethered), this.fx.hoop(TINT.tethered)];

  protected act(dt: number) {
    const { me, arena } = this, { reach, waits, stun, loses, rest, share, again } = POWER.tethered;
    this.wait -= dt;
    if (this.other?.health.dead) { // the tie snaps back: the moment to strike
      this.other = null;
      this.wait = rest + stun;
      this.hush?.();
      sounds.play('enemy.tethered.snap', { at: me.pos });
      this.flash(me.pos, 1.6, me.height * 0.6);
      me.reel(stun);
      arena.fight.strike(me, { from: null, kind: 'snap', damage: me.health.max * loses, power: 1.5, echo: true });
      return;
    }
    if (this.other && (!this.other.hunting || flat(me.pos, this.other.pos) > reach)) { this.other = null; this.wait = 1.5; this.hush?.(); }
    if (!this.other) {
      this.age = 0;
      if (this.wait > 0 || me.hidden) return;
      const near = arena.crowd.filter((e) => e !== me && e.hunting && !e.hidden && !e.power && flat(e.pos, me.pos) < reach - 1).sort((a, b) => flat(a.pos, me.pos) - flat(b.pos, me.pos))[0];
      if (!near) return;
      this.other = near;
      this.hush = sounds.play('warn.tethered.line', { at: arena.prey[0].pos }); // it is the hero it may come to lie across
    }
    if (this.age < waits && this.age + dt >= waits) sounds.play('enemy.tethered.lit', { at: arena.prey[0].pos });
    this.age += dt;
    if (this.age < waits || me.hidden || this.other!.hidden) return;
    const { from: a, to: b } = this.line, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    for (const hero of arena.prey) {
      if (hero.down || hero.safe || arena.time < (this.burnt.get(hero) ?? 0)) continue;
      const along = ((hero.pos.x - a.x) * dx + (hero.pos.z - a.z) * dz) / l, side = ((hero.pos.x - a.x) * dz - (hero.pos.z - a.z) * dx) / l;
      if (along < 0.5 || along > l || Math.abs(side) > POWER.tethered.wide / 2 + 0.12) continue; // the painted strip begins half a metre out
      this.burnt.set(hero, arena.time + again);
      this.hurt(hero, 'tether', share, { x: hero.pos.x - (dz / l) * Math.sign(side || 1), z: hero.pos.z + (dx / l) * Math.sign(side || 1) }, 2.5, 0.8);
    }
  }
  protected override rest() { this.other = null; this.age = 0; this.wait = 0.6; this.hush?.(); this.hush = undefined; }

  protected override show(dt: number) {
    const { me, other, line, hoops } = this, t = this.arena.time, on = other && !me.hidden && !other.hidden, goal = !on ? 0 : this.age < POWER.tethered.waits ? 0.12 + 0.16 * (this.age / POWER.tethered.waits) : 0.85 + 0.1 * Math.sin(t * 13);
    line.power += (goal - line.power) * (1 - Math.exp(-(on ? 16 : 22) * dt));
    if (other) {
      const l = flat(me.pos, other.pos) || 1, x = (other.pos.x - me.pos.x) / l * POWER.tethered.past, z = (other.pos.z - me.pos.z) / l * POWER.tethered.past;
      line.from.set(me.pos.x - x, me.pos.y + me.height * 0.5, me.pos.z - z);
      line.to.set(other.pos.x + x, other.pos.y + other.height * 0.5, other.pos.z + z);
    }
    for (const [i, who] of [me, other].entries()) {
      const h = hoops[i];
      h.power += ((who ? this.lit * (i ? 0.8 : 1) : 0) - h.power) * (1 - Math.exp(-9 * dt));
      if (who) { h.at.copy(who.pos).y += who.height * 0.5; h.radius = who.radius + 0.3; h.tilt.set(0.5 * Math.sin(t * 2.6 + i * 2), 0.5 * Math.cos(t * 2.6 + i * 2)); }
    }
  }
  /** Where the hero should not stand, for tests: true while the line burns. */
  get burning() { return !!this.other && this.age > POWER.tethered.waits; }
  override dispose() { super.dispose(); this.line.out(); for (const h of this.hoops) h.out(); }
}

class Drawing extends Power {
  private wait: number = POWER.drawing.first;
  private pull: { warning: Telegraph; t: number } | null = null;
  private hoops = [0, 1, 2, 3].map(() => this.fx.hoop(TINT.drawing));
  private phase = 0; private wide = 0;

  protected act(dt: number) {
    const { me, arena } = this, { hero } = arena, { from, radius, seconds, speed, share, every } = POWER.drawing, d = flat(me.pos, hero.pos);
    this.wait -= dt;
    if (!this.pull) {
      if (this.wait > 0 || hero.down || !me.idle || d > from || !arena.turn(me, [seconds], true)) return;
      this.pull = { warning: arena.warnings.start({ shape: 'circle', radius }, me.pos, 0, seconds), t: 0 };
      me.channel(seconds + 0.3);
      this.hush = sounds.play('warn.drawing.pull', { at: me.pos });
      return;
    }
    const { pull } = this;
    pull.t += dt;
    if (me.reeling) { this.unpull(); this.wait = every * 0.6; return; } // a heavy blow breaks it off
    if (pull.t < seconds) {
      for (const p of arena.prey) {
        const away = flat(me.pos, p.pos);
        if (p.down || p.weight === Infinity || away > from + 1.5 || away < me.radius + p.radius + 0.15) continue;
        const k = speed * Math.min(1, pull.t / 0.3) * dt / away;
        glide(p.pos, (me.pos.x - p.pos.x) * k, (me.pos.z - p.pos.z) * k, p.radius);
      }
      return;
    }
    for (const p of arena.prey) if (!p.down && pull.warning.covers(p.pos, p.radius * 0.5)) this.hurt(p, 'crush', share, me.pos, 9, 1.6);
    this.flash(me.pos, 1.7, 0.3);
    arena.fx.billow(me.pos, 2, 14);
    sounds.play('enemy.drawing.crush', { at: me.pos });
    this.pull = null;
    this.wait = every;
  }
  protected override rest() { this.unpull(); this.wait = POWER.drawing.first; }
  private unpull() { if (this.pull) { this.pull.warning.cancel(); this.hush?.(); } this.pull = null; }
  protected override fallen() { this.rest(); if (this.lit < 0.02) this.over = true; }

  /** Rings that run inward: slow and small at rest, fast and wide while it pulls. */
  protected override show(dt: number) {
    const { me, hoops, pull } = this;
    this.phase += dt * (pull ? 1.5 : 0.45);
    this.wide += ((pull ? 1 : 0) - this.wide) * (1 - Math.exp(-(pull ? 9 : 5) * dt));
    const far = me.radius + 0.9 + this.wide * 5.5;
    for (const [i, h] of hoops.entries()) {
      const k = (this.phase + i / hoops.length) % 1, r = far + (me.radius * 0.8 - far) * k;
      h.at.set(me.pos.x, floorAt(me.pos.x, me.pos.z) + 0.12 + k * k * me.height * 0.5, me.pos.z);
      h.radius = r; h.tilt.set(0, 0);
      h.power = this.lit * Math.sin(Math.PI * k) * (0.7 + this.wide * 0.5);
    }
  }
  override dispose() { super.dispose(); for (const h of this.hoops) h.out(); }
}

const KINDS = { ringing: Ringing, smouldering: Smouldering, brimming: Brimming, tethered: Tethered, drawing: Drawing } satisfies Record<PowerName, new (n: PowerName, e: Enemy, a: Arena, fx: EliteFx) => Power>;

export const grant = (name: PowerName, e: Enemy, arena: Arena, fx: EliteFx): Power => new KINDS[name](name, e, arena, fx);
