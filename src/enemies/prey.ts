import type { Combat, Prey } from '../game/combat';
import type { Enemy } from './enemy';

// Whom enemies go for. The hero is always there; allies are adventurers, and whatever else fights or is guarded on the hero's side.

/** What one enemy prefers. */
export interface Taste {
  /** How gladly it goes for someone: 2 makes them seem half as far away. Left out: 1.7 for the hero, 1 for everyone else. */
  likes?(p: Prey): number;
  /** For so many seconds it goes for whoever struck it, whatever it prefers. */
  grudge?: number;
}

const HERO = 1.7;
const FAITH = 1.25; // whoever it is after already seems a little nearer, so it does not waver between two
const SIGHT = 24;   // metres from an enemy at which an ally is no longer part of its fight

/** The one that seems nearest. */
export function choose(e: Enemy, prey: readonly Prey[]): Prey {
  let best = prey[0], least = Infinity;
  for (const p of prey) {
    if (p.down) continue;
    const d = Math.max(0.5, Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) - p.radius) / ((e.taste.likes?.(p) ?? (p.side === 'hero' ? HERO : 1)) * (p === e.target ? FAITH : 1));
    if (p.side === 'ally' && d > SIGHT) continue;
    if (d < least) { least = d; best = p; }
  }
  return best;
}

/** Everyone who can be hurt now, the hero first. */
export function gather(hero: Prey, fight: Combat, out: Prey[]) {
  out.length = 0;
  out.push(hero);
  for (const f of fight.fighters) if (f.side === 'ally' && !(f as Prey).down) out.push(f as Prey);
  return out;
}
