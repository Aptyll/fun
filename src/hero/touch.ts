import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { roleOf } from '../classes/classes';
import type { Combat, Fighter } from '../game/combat';
import { hold, letGo } from '../game/slow';
import { closes } from './attacks';
import { ANSWERS, FOLLOWS, trial, type Chosen, type FollowId, type TouchId } from './choices';
import type { Hero } from './hero';
import type { Move } from './moves';

/** Every number of the touches and follow-ups. Damage is a share of the hero's plain blow, ranges are metres, times are seconds. */
export const TOUCH = {
  seconds: 4,
  alight: { damage: 0.22, every: 1 },
  /** Energy each plain attack brings on top, however many marked enemies it strikes. */
  marked: { energy: 5 },
  burst: { damage: 1.3, range: 2.8, push: 4 },
  break: { damage: 1.7, push: 11, near: 0.8, range: 2, aside: 5 },
  quicken: { sooner: 1.5, damage: 0.7, range: 5, most: 3 },
  /** Share of an ability's energy that comes back when it sets something off, once for each use. */
  refund: 0.4,
  /** How close a dodge must pass, and until when in its clip. */
  dodge: { reach: 0.9, until: 0.46 },
  /** How far a touch jumps when its bearer falls. */
  spreading: { range: 6 },
};

/** The drawing of all this belongs to the combat effects. `kind` is the part of the id after the dot. */
interface TouchArt { touch(f: Fighter, kind: string | null, seconds?: number): void; followup(kind: string, x: number, z: number, reach: number, dx?: number, dz?: number): void }

interface Mark { id: TouchId; by: Hero; move: string; since: number; until: number; next: number }
/** One use of an ability: what it gives back it gives once, and nobody feels its follow-ups twice. */
interface Use { paid: boolean; felt: Set<Fighter> }
interface Due { id: FollowId; target: Fighter; at: THREE.Vector3; use: Use }

/** Stands for all plain attacks where the name of an ability is asked for. */
const PLAIN = 'plain';

/** Shared by all heroes, so one may set off what another left. An enemy carries one touch, the newest. */
const marks = new WeakMap<Fighter, Mark>();

/** What an ability leaves on enemies, and what another ability sets off. It listens to the fight; all it strikes is an echo, which neither leaves nor sets off anything. */
export class Touches {
  /** Where the choices come from. */
  chosen: Chosen = trial(new URLSearchParams(location.search).get('build') ?? '', roleOf);
  private time = 0;
  private mine = new Set<Fighter>();
  private uses = new Map<string, Use>();
  private due: Due[] = [];
  private caught: Fighter[] = []; // struck at the guard; they are touched once their own turn is over
  private passed = new Set<Fighter>(); // by this dodge
  private latest: TouchId | undefined; private ends = false; // for the last blow of a chain: the touch it may leave, and whether this is it
  private fed = false; // this plain attack has already brought its extra energy

  constructor(private hero: Hero, private combat: Combat) {
    combat.on('act', ({ hero: by, move }) => {
      if (by !== hero) return;
      this.fed = false;
      this.passed.clear();
      this.uses.delete(PLAIN);
      if (roleOf(move)) this.uses.set(move, { paid: false, felt: new Set() });
    });
    combat.on('hit', (h) => {
      if (h.from !== hero || h.echo || h.target.side !== 'enemy') return;
      if (roleOf(h.kind)) { this.reach(h.target, h.kind); return; }
      if (marks.get(h.target)?.id === 'touch.marked' && !this.fed) { this.fed = true; hero.energy.gain(TOUCH.marked.energy); }
      if (hero.heart.brink || (closes(h.kind) && this.chosen.has('heart.finisher'))) { this.ends = closes(h.kind); this.reach(h.target, PLAIN); }
    });
    combat.on('evade', ({ target, blow }) => { if (target === hero && hero.doing === 'guard' && blow.from?.side === 'enemy' && !blow.echo) this.caught.push(blow.from); });
    combat.on('death', ({ target }) => {
      if (!this.mine.has(target)) return;
      const { id, move } = marks.get(target)!;
      this.lift(target);
      if (!this.chosen.has('heart.spreading')) return;
      const next = combat.within('enemy', target.pos, TOUCH.spreading.range).find((f) => f !== target && !marks.has(f) && !(f as Fighter & { asleep?: boolean }).asleep);
      if (next) this.leave(next, id, move);
    });
    combat.on('revive', () => this.clear());
  }

  private get art() { return this.combat.fx as Partial<TouchArt>; }

  /** What `f` carries now, as the part of the id after the dot. */
  on(f: Fighter) { return marks.get(f)?.id.slice(6); }

  /** An ability reached an enemy: it answers what is there, and then leaves its own. */
  private reach(f: Fighter, move: string) {
    if ((f as Fighter & { asleep?: boolean }).asleep) return; // those in disguise are not given away
    const { chosen } = this, was = marks.get(f), plain = move === PLAIN;
    const follow = plain ? (this.hero.heart.brink ? FOLLOWS.find((o) => ANSWERS[o.id] === was?.id)?.id : undefined) : chosen.follow(move);
    const leaves = plain ? (this.ends && chosen.has('heart.finisher') ? this.latest : undefined) : chosen.touch(move);
    if (leaves && !plain) this.latest = leaves;
    if (was && follow && ANSWERS[follow] === was.id && (was.by !== this.hero || was.move !== move || plain || chosen.has('heart.selfanswer'))) {
      const use = this.uses.get(move) ?? { paid: false, felt: new Set<Fighter>() };
      this.uses.set(move, use);
      this.lift(f);
      this.due.push({ id: follow, target: f, at: f.pos.clone(), use });
      if (!use.paid) {
        use.paid = true;
        this.hero.energy.gain(this.hero.energy.cost(move as Move) * TOUCH.refund);
        this.hero.heart.answered();
        if (follow === 'follow.quicken') this.hero.hasten(TOUCH.quicken.sooner, move as Move);
      }
    }
    if (leaves && !f.health.dead) this.leave(f, leaves, move);
  }

  private leave(f: Fighter, id: TouchId, move: string) {
    const was = marks.get(f), again = was?.id === id && was.by === this.hero;
    if (!again) this.lift(f);
    // a move of many blows renews its hold but does not start it anew, or nobody could ever step out of it
    marks.set(f, { id, by: this.hero, move, since: again ? was.since : this.time, until: this.time + TOUCH.seconds, next: again ? was.next : this.time + TOUCH.alight.every });
    this.mine.add(f);
    if (id === 'touch.held') hold(f, again ? this.time - was.since : 0);
    this.art.touch?.(f, id.slice(6), TOUCH.seconds);
  }

  private lift(f: Fighter) {
    const was = marks.get(f);
    if (!was) return;
    if (was.id === 'touch.held') letGo(f);
    marks.delete(f);
    was.by.touches.mine.delete(f);
    this.art.touch?.(f, null);
  }

  private strike(f: Fighter, kind: string, damage: number, power: number, push: number, origin: THREE.Vector3) {
    const { hero } = this;
    this.combat.strike(f, { from: hero, kind, echo: true, damage: hero.stats.now.damage * damage, power, push, origin });
  }

  private answer({ id, target, at, use }: Due) {
    const { hero, combat } = this, { burst, break: snap, quicken } = TOUCH, reach = hero.stats.now.reach;
    const near = (range: number) => combat.within('enemy', at, range).filter((f) => !use.felt.has(f) && !(f as Fighter & { asleep?: boolean }).asleep);
    const show = (range: number, dx?: number, dz?: number) => { if (this.art.followup) this.art.followup(ANSWERS[id].slice(6), at.x, at.z, range, dx, dz); else combat.fx.nova(at.clone(), range); };
    if (id === 'follow.burst') {
      show(burst.range * reach);
      for (const f of near(burst.range * reach)) { use.felt.add(f); this.strike(f, 'burst', burst.damage, 1.2, burst.push, at); }
      sounds.play('break.arcane', { at, pitch: -3, gain: -4 });
    } else if (id === 'follow.break') {
      const way = at.clone().sub(hero.pos).setY(0).normalize();
      show(target.radius + 0.6, way.x, way.z);
      const others = near(snap.range * reach).filter((f) => f !== target);
      if (!use.felt.has(target)) { use.felt.add(target); this.strike(target, 'break', snap.damage, 1.8, snap.push, hero.pos); }
      for (const f of others) { use.felt.add(f); this.strike(f, 'break', snap.near, 1.2, snap.aside, at); }
      sounds.play('hit.metal', { at, pitch: -6, gain: -3 });
    } else {
      show(target.radius + 0.6);
      for (const f of near(quicken.range).slice(0, quicken.most)) { use.felt.add(f); this.strike(f, 'quicken', quicken.damage, 0.9, 1, at); }
      sounds.play('puzzle.lantern', { at, pitch: 7, gain: -5 });
    }
  }

  update(dt: number) {
    const { hero, combat } = this, now = (this.time += dt);
    for (const f of this.caught.splice(0)) if (!f.health.dead) this.reach(f, 'guard');
    if (hero.doing === 'roll' && hero.moveAge < TOUCH.dodge.until && (this.chosen.touch('roll') || this.chosen.follow('roll'))) {
      for (const f of combat.within('enemy', hero.pos, TOUCH.dodge.reach)) if (!this.passed.has(f)) { this.passed.add(f); this.reach(f, 'roll'); }
    }
    for (const d of this.due.splice(0)) this.answer(d);
    for (const f of [...this.mine]) {
      const m = marks.get(f)!;
      if (now > m.until || f.health.dead || !combat.fighters.has(f)) { this.lift(f); continue; }
      if (m.id === 'touch.held') hold(f, now - m.since);
      if (m.id === 'touch.alight' && now >= m.next) {
        m.next += TOUCH.alight.every;
        combat.strike(f, { from: hero, kind: 'alight', echo: true, lingering: true, damage: hero.stats.now.damage * TOUCH.alight.damage, power: 0.35, dir: UP });
      }
    }
  }

  /** Takes everything back, for travel and after a fall. */
  clear() { for (const f of [...this.mine]) this.lift(f); this.due = []; this.caught = []; this.uses.clear(); this.passed.clear(); this.latest = undefined; }
}
const UP = new THREE.Vector3(0, 1, 0);
