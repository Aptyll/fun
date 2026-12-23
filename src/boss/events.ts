/**
 * The boss fight as others hear it: music, sound, quests, chests. Listen from your own file:
 *   bossEvents.addEventListener('phase', (e) => (e as BossEvent).detail.phase)
 */
export type BossMoment =
  /** The hero is on the way, some seconds before it wakes: time to download. Once per visit. */ | 'near'
  /** It wakes and the fight begins. */ | 'start'
  /** Part 2 or 3 begins (`phase`). */ | 'phase'
  /** Beaten: pink turns to gold, it sets its gate down. */ | 'calm'
  /** The gate stands and it has said its last line. */ | 'end'
  /** The hero fell or left; it goes back to its post. */ | 'reset'
  /** A move begins its warning (`move`), or one more blow of it does. `at` when it will land away from the boss. */ | 'warn'
  /** One of the last fight's three lamps is 'lit' or goes 'out' (`move`, `at`). */ | 'lamp'
  /** A blow lands (`move`, `at`). Also 'step' for its footfalls and 'stone' for blocks landing. */ | 'blow';

export interface BossDetail { /** 'gatewarden', 'heron', 'snuffer', 'harbour' or 'bellwether'. */ boss: string; phase: number; move?: string; at?: { x: number; y: number; z: number } }
export type BossEvent = CustomEvent<BossDetail>;

export const bossEvents = new EventTarget();
export const tellBoss = (what: BossMoment, detail: BossDetail) => bossEvents.dispatchEvent(new CustomEvent(what, { detail }));
