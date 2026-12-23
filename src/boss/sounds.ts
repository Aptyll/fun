import { mixer } from '../audio/mixer';
import { sounds, type SoundName } from '../audio/sounds';
import { bossEvents, type BossDetail, type BossEvent, type BossMoment } from './events';
import { BLOW } from './poses';

type Mood = 'wake' | 'phase' | 'calm' | 'end' | 'rest';
interface Voice { moods: Partial<Record<Mood, SoundName>>; warnings: Record<string, SoundName>; blows: Record<string, SoundName> }

/** What each boss sounds like: iron and motors for the Gatewarden, brass and water for the Heron, copper, shutters and breath for the Snuffer, a concertina, ropes and timber for the Harbourmaster, wool, snow and a stopped bell for the Bellwether. */
const VOICES: Record<string, Voice> = {
  gatewarden: {
    moods: { wake: 'boss.wake', phase: 'boss.burst', calm: 'boss.calm', end: 'boss.gate', rest: 'boss.rest' },
    warnings: { slam: 'warn.slam', sweep: 'warn.sweep', toss: 'warn.toss', charge: 'warn.charge', stomp: 'warn.stomp', waves: 'warn.waves' },
    blows: {
      step: 'boss.step', slam: 'boss.slam', pound: 'boss.slam', sweep: 'boss.sweep', stomp: 'boss.stomp', wave: 'boss.wave', charge: 'boss.charge', crash: 'boss.crash', stone: 'boss.stone',
    },
  },
  heron: {
    moods: { wake: 'boss.heron.wake', phase: 'boss.heron.phase', calm: 'boss.heron.calm', rest: 'boss.heron.rest' },
    warnings: {
      stab: 'warn.heron.stab', beat: 'warn.heron.beat', jet: 'warn.heron.jet', fly: 'warn.heron.fly', dive: 'warn.heron.dive', pour: 'warn.heron.pour', surge: 'warn.heron.surge', drink: 'warn.heron.drink',
    },
    blows: {
      step: 'boss.step.heron', land: 'boss.heron.land', burst: 'boss.heron.land', stab: 'boss.heron.stab', beat: 'boss.heron.beat', jet: 'boss.heron.jet', fly: 'boss.heron.fly', dive: 'boss.heron.dive',
      stuck: 'boss.heron.stuck', free: 'boss.heron.free', pour: 'boss.heron.pour', surge: 'boss.heron.surge', drink: 'boss.heron.drink', choke: 'boss.heron.choke', cough: 'boss.heron.cough', wave: 'boss.heron.wave',
      fount: 'boss.heron.fount',
    },
  },
  snuffer: { // nothing at its end: the ending scene begins there
    moods: { wake: 'boss.snuffer.wake', phase: 'boss.snuffer.phase', calm: 'boss.snuffer.calm', rest: 'boss.snuffer.rest' },
    warnings: {
      snuff: 'warn.snuffer.snuff', sweep: 'warn.snuffer.sweep', glare: 'warn.snuffer.glare', sparks: 'warn.snuffer.sparks', spark: 'warn.snuffer.spark', draw: 'warn.snuffer.draw', hush: 'warn.snuffer.hush',
    },
    blows: {
      step: 'boss.step.snuffer', land: 'boss.snuffer.land', snuff: 'boss.snuffer.snuff', sweep: 'boss.snuffer.sweep', glare: 'boss.snuffer.glare', spark: 'boss.snuffer.spark', draw: 'boss.snuffer.draw',
      hush: 'boss.snuffer.hush', dazzle: 'boss.snuffer.dazzle', wave: 'boss.snuffer.wave', set: 'boss.snuffer.set',
    },
  },
  bellwether: {
    moods: { wake: 'boss.bellwether.wake', phase: 'boss.bellwether.phase', calm: 'boss.bellwether.calm', rest: 'boss.bellwether.rest' },
    warnings: {
      butt: 'warn.bellwether.butt', pounce: 'warn.bellwether.pounce', kick: 'warn.bellwether.kick', run: 'warn.bellwether.run', flock: 'warn.bellwether.flock', storm: 'warn.bellwether.storm', crack: 'warn.bellwether.crack',
    },
    blows: {
      step: 'boss.step.bellwether', butt: 'boss.bellwether.butt', leap: 'boss.bellwether.leap', land: 'boss.bellwether.land', kick: 'boss.bellwether.kick', run: 'boss.bellwether.run', stuck: 'boss.bellwether.stuck', skid: 'boss.bellwether.skid',
      shake: 'boss.bellwether.shake', roll: 'boss.bellwether.roll', puff: 'boss.bellwether.puff', stamp: 'boss.bellwether.stamp', crack: 'boss.bellwether.crack', chip: 'boss.bellwether.chip', ring: 'boss.bellwether.ring', chime: 'boss.bellwether.chime',
    },
  },
  harbour: {
    moods: { wake: 'boss.harbour.wake', phase: 'boss.harbour.phase', calm: 'boss.harbour.calm', rest: 'boss.harbour.rest' },
    warnings: {
      cast: 'warn.harbour.cast', haul: 'warn.harbour.haul', whirl: 'warn.harbour.whirl', reel: 'warn.harbour.reel', pinch: 'warn.harbour.pinch', stamp: 'warn.harbour.stamp', gale: 'warn.harbour.gale', devils: 'warn.harbour.devils',
    },
    blows: {
      step: 'boss.step.harbour', land: 'boss.harbour.land', cast: 'boss.harbour.cast', haul: 'boss.harbour.haul', snag: 'boss.harbour.snag', uproot: 'boss.harbour.uproot', whirl: 'boss.harbour.whirl',
      reel: 'boss.harbour.reel', pinch: 'boss.harbour.pinch', stamp: 'boss.harbour.stamp', gale: 'boss.harbour.gale', devils: 'boss.harbour.devils', scuttle: 'boss.harbour.scuttle', set: 'boss.harbour.set',
    },
  },
};

/** Gives each boss its footfalls, blows and moods, and every warning a sound of its own. Hits on it are in src/audio/action.ts. */
export function soundBoss(place: () => { x: number; z: number } | undefined) {
  const on = (m: BossMoment, run: (voice: Voice, d: BossDetail) => unknown) => bossEvents.addEventListener(m, (e) => { const d = (e as BossEvent).detail, v = VOICES[d.boss]; if (v) run(v, d); });
  const mood = (v: Voice, m: Mood, delay = 0) => { const name = v.moods[m]; if (name) sounds.play(name, { at: place(), delay }); };
  let fighting = false; // blocks thrown in the fight land harder than those it builds with afterwards
  let warning: (() => void) | undefined;
  for (const m of ['near', 'start'] as const) on(m, (_, d) => sounds.need(d.boss));
  for (const m of ['start', 'phase', 'calm', 'reset'] as const) on(m, () => { fighting = m === 'start' || m === 'phase'; warning?.(); warning = undefined; }); // the blow it warned of won't come
  on('start', (v) => mood(v, 'wake'));
  on('phase', (v) => mood(v, 'phase', BLOW.burst));
  on('calm', (v) => { mood(v, 'calm'); mixer.duck('music', 3, 2.5); });
  on('end', (v) => mood(v, 'end'));
  on('reset', (v) => mood(v, 'rest'));
  on('warn', (v, { move, phase, at }) => {
    const name = v.warnings[move ?? ''];
    if (!name) return;
    const stop = sounds.play(name, { at: at ?? place(), pitch: at ? 0 : (phase - 1) * 1.6 }); // its moves quicken with each part, and so do the warnings. What falls somewhere else keeps its pace
    if (!at) warning = stop;
  });
  on('blow', (v, { move, at }) => { const name = v.blows[move ?? '']; if (move === 'dazzle') warning?.(); if (name) sounds.play(name, { at, gain: move === 'stone' && fighting ? 5 : 0 }); });
  let lit = 0;
  on('lamp', (_, { move, at }) => { // each lamp lit is a step higher
    if (move === 'lit') sounds.play('boss.snuffer.lit', { at, take: lit++ % 3 });
    else { lit = 0; sounds.play('boss.snuffer.out', { at }); }
  });
}
