import type { Music } from '../audio/music';
import { bossEvents, type BossEvent } from './events';

/** Lets the Gatewarden's music follow its fight. */
export function scoreBoss(music: Music) {
  for (const m of ['near', 'start', 'calm', 'reset'] as const) bossEvents.addEventListener(m, () => music.gatewarden(m));
  bossEvents.addEventListener('phase', (e) => { const { phase } = (e as BossEvent).detail; if (phase === 2 || phase === 3) music.gatewarden(phase); });
}
