import { U } from '../render/material';
import type { Enemy } from './enemy';

/** Something leaves should not hide. */
export interface Seen { readonly pos: { x: number; y: number; z: number }; readonly height: number; readonly health: { readonly dead: boolean } }

const FAR = 16; // metres from the hero
const slots = U.uFoes.value.map((at) => ({ at, who: null as Seen | null }));

/** Leaves thin out in front of the nearest enemies that hunt the hero, as they do for the hero, so nothing strikes from behind a tree crown. `also`: something to keep in view besides, such as a wagon they attack. */
export function reveal(dt: number, enemies: readonly Enemy[], hero: { x: number; z: number }, also: Seen | null = null) {
  const far = (e: Seen) => Math.hypot(e.pos.x - hero.x, e.pos.z - hero.z);
  const near: Seen[] = enemies.filter((e) => e.hunting && far(e) < FAR).sort((a, b) => far(a) - far(b));
  if (also && far(also) < FAR) near.unshift(also);
  near.splice(slots.length);
  for (const s of slots) { // whoever leaves fades out before the slot is free again, so leaves never pop
    const stays = s.who !== null && near.includes(s.who);
    s.at.w = stays ? Math.min(1, s.at.w + dt * 3) : Math.max(0, s.at.w - dt * 3);
    if (!stays && s.at.w === 0) s.who = null;
    if (s.who && !s.who.health.dead) s.at.set(s.who.pos.x, s.who.pos.y + s.who.height * 0.5, s.who.pos.z, s.at.w);
  }
  for (const e of near) if (!slots.some((s) => s.who === e)) { const free = slots.find((s) => s.who === null); if (free) free.who = e; }
}

/** At once, for a change of map. */
export function forget() { for (const s of slots) { s.who = null; s.at.w = 0; } }
