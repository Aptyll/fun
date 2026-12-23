import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import type { Combat, Fighter } from '../game/combat';
import { read, write } from '../game/save';
import { STAR } from './fallingstar';
import type { Hero } from './hero';

// What happens when two abilities of the Emberblade meet. Nothing announces these: a player finds one by playing, and is told its name that once.
// They need no choice and no level beyond the abilities themselves. The whole of it is this file, its few lines in hero.ts and one in main.ts.

export type MeetingId = 'comet' | 'openflame' | 'scattered';
/** Words for the moment it is found. Ids are stored in saves. */
export const MEETINGS: Record<MeetingId, { name: string; does: string }> = {
  comet: { name: 'Comet', does: 'Leap along your own ember wave and you land burning.' },
  openflame: { name: 'Open Flame', does: 'Spin out of your guard and its fire is thrown wide.' },
  scattered: { name: 'Scattered Star', does: 'Spin where a star has just fallen and its embers fly.' },
};
/** Damage is a share of the hero's plain blow, ranges are metres, times are seconds. */
export const MEET = {
  comet: { damage: 2, range: 3.8, push: 9, within: 1.2, wide: 1.4, far: 9 },
  openflame: { damage: 1.6, range: 4.6, push: 8, within: 1 },
  scattered: { damage: 1.5, range: 5.2, push: 4, within: 2.5, near: 3.2 },
};
const DUST = new THREE.Vector3();

export class Meetings {
  /** Runs the first time ever that one happens. */
  first: (m: { name: string; does: string }) => void = () => {};
  private found = new Set<string>();
  private saves = false;
  private time = 0;
  private trail: { from: THREE.Vector3; heading: number; far: number; until: number } | null = null; // the wave's burning path
  private leapt: THREE.Vector3 | null = null; private alight = false; // where the leap began, and whether it has caught fire
  private guarded = -99;
  private star: { at: THREE.Vector3; from: number; until: number } | null = null;

  constructor(private hero: Hero, private combat: Combat) {
    combat.on('act', ({ hero: by, move }) => { if (by === hero) { this.leapt = move === 'leap' ? hero.pos.clone() : null; this.alight = false; } });
    combat.on('swing', ({ hero: by, move, at, heading }) => {
      if (by !== hero) return;
      const { time } = this;
      if (move === 'wave') this.trail = { from: at.clone(), heading, far: MEET.comet.far * hero.stats.now.reach, until: time + MEET.comet.within };
      else if (move === 'star') this.star = { at: at.clone(), from: time + STAR.falls, until: time + STAR.falls + MEET.scattered.within };
      else if (move === 'leap' && this.alight) this.comet(at.clone());
      else if (move === 'whirl') {
        const { star } = this;
        if (time - this.guarded < MEET.openflame.within) { this.guarded = -99; this.burst('openflame', hero.pos.clone()); }
        else if (star && time > star.from && time < star.until && Math.hypot(star.at.x - hero.pos.x, star.at.z - hero.pos.z) < MEET.scattered.near) { this.star = null; this.burst('scattered', star.at); }
      }
    });
    combat.on('revive', () => this.clear());
  }

  /** The hero is in the fire the wave left. */
  private burning() {
    const { trail, hero } = this;
    if (!trail || this.time > trail.until) return false;
    const x = hero.pos.x - trail.from.x, z = hero.pos.z - trail.from.z, s = Math.sin(trail.heading), c = Math.cos(trail.heading), along = x * s + z * c;
    return along > 0.5 && along < trail.far && Math.abs(x * c - z * s) < MEET.comet.wide;
  }

  private comet(at: THREE.Vector3) {
    this.trail = this.leapt = null;
    this.alight = false;
    this.combat.fx.slam(at, 1.7);
    this.combat.fx.jolt(DUST.set(0, -1.1, 0));
    this.burst('comet', at);
  }

  private burst(id: MeetingId, at: THREE.Vector3) {
    const { hero, combat } = this, { fx } = combat, how = MEET[id], range = how.range * hero.stats.now.reach;
    fx.nova(at.clone(), range);
    fx.embers(at.clone().setY(at.y + 0.5), id === 'comet' ? 60 : 36, { spread: range * 0.35, speed: 3, size: 1.3, light: 2.6 });
    for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.3, d = range * (0.55 + 0.35 * ((i * 0.618) % 1)); fx.flame(new THREE.Vector3(at.x + Math.sin(a) * d, at.y + 0.04, at.z + Math.cos(a) * d), 1.1 + 0.5 * ((i * 0.37) % 1), 0.7 + 0.3 * ((i * 0.71) % 1)); }
    sounds.play('break.arcane', { at, pitch: id === 'comet' ? -6 : -2, gain: -2 });
    for (const f of combat.within('enemy', at, range)) if (!(f as Fighter & { asleep?: boolean }).asleep) combat.strike(f, { from: hero, kind: id, echo: true, damage: hero.stats.now.damage * how.damage, push: how.push, power: 1.7, origin: at });
    if (this.found.has(id)) return;
    this.found.add(id);
    if (this.saves) write('meetings', { version: 1, found: [...this.found] });
    this.first(MEETINGS[id]);
  }

  /** Those already found, for a screen that lists them. */
  has(id: MeetingId) { return this.found.has(id); }
  /** Takes up where the last visit ended, and saves from now on. */
  remember() { const f = (read('meetings') as { found?: unknown } | null)?.found; if (Array.isArray(f)) for (const id of f) if (typeof id === 'string') this.found.add(id); this.saves = true; }

  update(dt: number) {
    const { hero } = this, { fx } = this.combat;
    this.time += dt;
    if (hero.doing === 'guard' && hero.safe) this.guarded = this.time;
    if (hero.doing !== 'leap' || !this.leapt) return;
    const flown = Math.hypot(hero.pos.x - this.leapt.x, hero.pos.z - this.leapt.z);
    if (!this.alight && flown > 0.8 && this.burning()) this.alight = true;
    if (this.alight && dt > 0) { // he trails the fire he picked up
      const p = DUST.set(hero.pos.x, hero.pos.y + 0.9, hero.pos.z);
      fx.flame(p.clone(), 1.5, 0.35);
      fx.embers(p, 220 * dt, { spread: 0.35, speed: 1.2 });
    }
  }

  clear() { this.trail = this.star = this.leapt = null; this.alight = false; this.guarded = -99; }
}
