import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Combat, Fighter } from '../game/combat';
import { WAIT } from '../hero/attacks';
import type { Hero } from '../hero/hero';
import type { Move } from '../hero/moves';
import type { CombatFx } from '../world/combatfx';
import { Card, type LegendFx } from '../world/legendfx';
import type { Gear } from './gear';
import { SET, wholeSet, type SetId } from './sets';

const S = new THREE.Vector3(), here = (x: number, y: number, z: number) => S.set(x, y, z); // for places that are only passed on
/** Anything with a wait of its own, so new abilities count by themselves. */
const isAbility = (kind: string) => WAIT[kind as Move] !== undefined && kind !== 'roll';

/** What a whole set does. Like powers.ts it listens to the fight, and all it strikes is an echo. Words and numbers are in sets.ts. */
export class SetPlay {
  private on: SetId | undefined;
  private time = 0;
  private lit = new Set<string>(); private litUntil = 0; private strong: { move: string; until: number } | null = null; // round
  private brave = 0; private standing = false; // watch: until when, and whether the bonus is in place
  private kept = 0; // share: health put by
  private first = -99; private quickUntil = -1; // crossing
  private caught = new Map<Fighter, { since: number; until: number }>(); private freed: { at: THREE.Vector3; when: number }[] = []; // craft

  constructor(private fight: Combat, private fx: CombatFx, private hero: Hero, private gear: Gear, private art: LegendFx) {
    gear.watch(() => this.read());
    this.read();
    hero.health.spill = (n) => { if (this.on === 'share' && !hero.down) this.kept = Math.min(hero.health.max * SET.share.most, this.kept + n); };
    fight.on('act', ({ hero: by, move }) => {
      if (by !== hero) return;
      if (this.on === 'round' && isAbility(move)) this.light(move);
      if (this.on === 'crossing' && move === 'roll') this.dodge();
    });
    fight.on('before', ({ target, blow }) => {
      if (this.on === 'round' && this.strong && blow.from === hero && !blow.echo && blow.kind === this.strong.move) { blow.damage *= 1 + SET.round.more; blow.power = Math.max(1.5, (blow.power ?? 1) * 1.3); }
      if (this.on === 'watch' && target === hero && this.time < this.brave && blow.kind !== 'mist') blow.damage *= 1 - SET.watch.guard;
    });
    fight.on('hit', (h) => {
      if (this.on !== 'craft' || h.from !== hero || h.echo || h.target.side !== 'enemy') return;
      const mark = this.caught.get(h.target);
      if (isAbility(h.kind) && mark && this.time > mark.since) { // set off on the next update, once this blow is done with
        this.caught.delete(h.target);
        this.freed.push({ at: h.target.pos.clone(), when: this.time + 0.1 });
      } else if (h.crit && !h.fatal) this.caught.set(h.target, { since: this.time, until: this.time + SET.craft.life });
    });
    fight.on('revive', () => this.clear());
  }

  private read() {
    const now = wholeSet(this.gear.worn);
    if (now === this.on) return;
    this.clear();
    this.on = now;
  }

  private light(move: string) {
    this.lit.add(move);
    this.litUntil = this.time + SET.round.seconds;
    if (this.lit.size < SET.round.abilities) { sounds.play('puzzle.lantern', { gain: -8, pitch: this.lit.size * 3 }); return; }
    this.lit.clear();
    this.strong = { move, until: this.time + 3 }; // long enough for a wave to arrive
    sounds.play('puzzle.lantern', { pitch: 9 });
    this.fx.embers(here(this.hero.pos.x, this.hero.pos.y + 1.2, this.hero.pos.z), 26, { spread: 0.5, speed: 1.6, light: 2 });
  }

  private dodge() {
    const { hero, time } = this;
    if (time - this.first > SET.crossing.within) { this.first = time; hero.renew('roll'); return; }
    this.first = -99;
    this.quickUntil = time + SET.crossing.seconds;
    hero.stats.set('set.crossing', { more: { attackSpeed: SET.crossing.quick } });
    sounds.play('wave', { pitch: 9, gain: -9 });
  }

  /** Forgets everything under way, for travel, after a fall and when the set is no longer whole. */
  clear() {
    this.lit.clear(); this.caught.clear();
    this.strong = null; this.freed = []; this.standing = false;
    this.brave = this.kept = 0; this.first = -99; this.quickUntil = -1;
    for (const id of ['watch', 'crossing']) this.hero.stats.set(`set.${id}`);
  }

  private foes(at: THREE.Vector3, range: number) { return this.fight.within('enemy', at, range).filter((f) => !(f as Fighter & { asleep?: boolean }).asleep); } // those in disguise are not given away

  /** Draws between `begin` and `end` of the shared picture. `dt` is game time: 0 while the fight is held. */
  update(dt: number) {
    this.time += dt;
    if (this.on === 'round') this.lamps();
    else if (this.on === 'watch') this.stand();
    else if (this.on === 'share') this.give(dt);
    else if (this.on === 'crossing') this.sail(dt);
    else if (this.on === 'craft') this.glass();
  }

  /** Small flames over the hero's shoulder, one for each different ability. */
  private lamps() {
    const { hero, time, art } = this;
    if (time > this.litUntil) this.lit.clear();
    if (this.strong && time > this.strong.until) this.strong = null;
    for (let i = 0; i < this.lit.size; i++) {
      const a = time * 1.5 + (i / SET.round.abilities) * 6.283;
      art.put(Card.Lamp, here(hero.pos.x + Math.sin(a) * 0.75, hero.pos.y + 1.75 + Math.sin(time * 2 + i) * 0.05, hero.pos.z + Math.cos(a) * 0.75), 0.52, { strength: Math.min(1, (this.litUntil - time) * 1.5), seed: i * 0.37 });
    }
  }

  private stand() {
    const { hero, time, art } = this;
    if (!hero.down && this.foes(hero.pos, SET.watch.range).length >= SET.watch.foes) this.brave = time + SET.watch.linger;
    const now = time < this.brave;
    if (now !== this.standing) {
      this.standing = now;
      hero.stats.set('set.watch', now ? { more: { damage: SET.watch.deal } } : undefined);
      if (now) sounds.play('puzzle.bell', { pitch: -5, gain: -8 });
    }
    if (now) art.put(Card.Pool, here(hero.pos.x, hero.pos.y + 0.1, hero.pos.z), 1.5, { strength: 1.8 * Math.min(1, (this.brave - time) * 2), seed: 0.4 });
  }

  /** What was put by circles low around the hero as golden leaves, and goes back when there is room. */
  private give(dt: number) {
    const { hero, time, art } = this, { health } = hero;
    this.kept = Math.min(this.kept, health.max * SET.share.most);
    if (this.kept > 0 && !hero.down && health.current < health.max) {
      const some = Math.min(this.kept, health.max * SET.share.back * dt, health.max - health.current);
      this.kept -= some;
      health.heal(some);
      this.fx.embers(here(hero.pos.x, hero.pos.y + 0.6, hero.pos.z), 16 * dt, { spread: 0.4, speed: 0.9 });
    }
    const n = (this.kept / (health.max * SET.share.most)) * 8;
    if (!hero.down) for (let i = 0; i < n; i++) {
      const a = time * 0.7 + (i / 8) * 6.283;
      art.put(Card.Leaf, here(hero.pos.x + Math.sin(a) * 0.8, hero.pos.y + 0.22 + Math.sin(time * 1.3 + i * 2) * 0.06, hero.pos.z + Math.cos(a) * 0.8), 0.15, { strength: Math.min(1, n - i), seed: i * 0.31, part: 1, turn: time * 0.9 + i });
    }
  }

  private sail(dt: number) {
    if (this.quickUntil < 0) return;
    if (this.time > this.quickUntil) { this.quickUntil = -1; this.hero.stats.set('set.crossing'); return; }
    const { pos } = this.hero;
    this.fx.embers(here(pos.x, pos.y + 0.9, pos.z), 22 * dt, { spread: 0.35, speed: 1.1 });
  }

  private glass() {
    const { time, art, fight, hero } = this, due = this.freed.filter((b) => time >= b.when);
    this.freed = this.freed.filter((b) => time < b.when);
    const felt = new Set<Fighter>(); // several going off together still strike each foe once
    for (const { at } of due) {
      this.fx.nova(at.clone(), SET.craft.range);
      for (const f of this.foes(at, SET.craft.range)) if (!felt.has(f)) { felt.add(f); fight.strike(f, { from: hero, kind: 'craft', echo: true, damage: hero.stats.now.damage * SET.craft.damage, power: 1.1, push: 3 }); }
    }
    if (due.length) sounds.play('break.arcane', { pitch: 7, gain: -3 });
    for (const [f, m] of this.caught) {
      if (time > m.until || f.health.dead || !fight.fighters.has(f)) { this.caught.delete(f); continue; }
      art.put(Card.Sun, here(f.pos.x, f.pos.y + f.height + 0.35, f.pos.z), 0.8, { strength: Math.min(1, (time - m.since) * 6, (m.until - time) * 2), part: 0.3 + 0.2 * Math.sin(time * 6), seed: m.since % 1 });
    }
  }
}
