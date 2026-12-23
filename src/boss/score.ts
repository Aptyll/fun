import type { Music } from '../audio/music';
import { bossEvents, type BossEvent } from './events';

/** Lets the music follow every boss fight. The last boss puts lamps out and the hero lights them again: the light in its music goes with them. */
export function scoreBoss(music: Music) {
  const dark = new Set<string>(); // the lamps that are out, by where they stand
  for (const m of ['near', 'start', 'calm', 'reset'] as const) bossEvents.addEventListener(m, (e) => {
    if (m !== 'near') { dark.clear(); music.bossLight(1); }
    music.bossFight((e as BossEvent).detail.boss, m);
  });
  bossEvents.addEventListener('phase', (e) => { const { boss, phase } = (e as BossEvent).detail; if (phase === 2 || phase === 3) music.bossFight(boss, phase); });
  bossEvents.addEventListener('lamp', (e) => {
    const { move, at } = (e as BossEvent).detail, which = `${at?.x} ${at?.z}`;
    if (move === 'out') dark.add(which); else dark.delete(which);
    music.bossLight(1 - dark.size / 3);
  });
}
