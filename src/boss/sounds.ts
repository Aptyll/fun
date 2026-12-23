import { mixer } from '../audio/mixer';
import { sounds, type SoundName } from '../audio/sounds';
import { bossEvents, type BossDetail, type BossEvent, type BossMoment } from './events';
import { BLOW } from './poses';
import type { MoveName } from './tuning';

const WARNINGS: Record<MoveName, SoundName> = { slam: 'warn.slam', sweep: 'warn.sweep', toss: 'warn.toss', charge: 'warn.charge', stomp: 'warn.stomp', waves: 'warn.waves' };

const BLOWS: Record<string, SoundName> = {
  step: 'boss.step', slam: 'boss.slam', pound: 'boss.slam', sweep: 'boss.sweep', stomp: 'boss.stomp', wave: 'boss.wave', charge: 'boss.charge', crash: 'boss.crash', stone: 'boss.stone',
  snuff: 'boss.slam', draw: 'boss.stomp', set: 'boss.stone', // the last boss, until it has sounds of its own
};

/** Gives the Gatewarden its footfalls, blows and moods, and every warning a sound of its own. Hits on it are in src/audio/action.ts. */
export function soundBoss(place: () => { x: number; z: number } | undefined) {
  const on = (m: BossMoment, run: (d: BossDetail) => unknown) => bossEvents.addEventListener(m, (e) => run((e as BossEvent).detail));
  let fighting = false; // blocks thrown in the fight land harder than those it builds with afterwards
  for (const m of ['start', 'calm', 'reset'] as const) on(m, () => { fighting = m === 'start'; });
  on('start', () => sounds.play('boss.wake', { at: place() }));
  on('phase', ({ boss }) => boss === 'gatewarden' && sounds.play('boss.burst', { at: place(), delay: BLOW.burst }));
  on('calm', () => { sounds.play('boss.calm', { at: place() }); mixer.duck('music', 3, 2.5); });
  on('end', ({ boss }) => boss === 'gatewarden' && sounds.play('boss.gate', { at: place() }));
  on('reset', () => sounds.play('boss.rest', { at: place() }));
  on('warn', ({ move, phase }) => {
    const name = WARNINGS[move as MoveName];
    if (name) sounds.play(name, { at: place(), pitch: (phase - 1) * 1.6 }); // its moves quicken with each part, and so do the warnings
  });
  on('blow', ({ move, at }) => { if (move && BLOWS[move]) sounds.play(BLOWS[move], { at, gain: move === 'stone' && fighting ? 5 : 0 }); });
}
