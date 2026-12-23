import { mixer } from '../audio/mixer';
import { sounds } from '../audio/sounds';
import type { Cues } from './cues';
import type { Home } from './plan';

const LIFT = 4.7, HUSH = 1.4; // seconds before the lamp catches: a flame in the hand begins to be heard, and everything goes quiet
const SIGN = 1; // seconds after its cue until a sign can be read: the beam comes first (signs.ts)
const JUMP = 0.5; // a longer step than this is a skip, not time going by
const TUNE = [0, 7, 4, 9, 12, 5]; // semitones above D for one home after another, all within the key of the music

/**
 * What a waking village sounds like, all of it under the music: the lamp catches out of a second of silence, every home gets one warm note when the light
 * reaches it, and a sign on the mist sounds like its household (wake.village.<home>; a home without one stays silent). Recipes: tools/sounds/village.py.
 * It only follows time as it goes by, so nothing sounds after a skip or on a later visit.
 */
export class WakingSound {
  private last = -1;
  private woken = new Set<string>();

  constructor(private homes: readonly Home[], private first: string, private lamp: { x: number; z: number }, private cues: Cues) {}

  /** `light` is 0 to 1: how far a home has woken. `dark` are the homes that wait for somebody. */
  at(seconds: number, light: (x: number, z: number) => number, dark: (h: Home) => boolean) {
    const was = this.last, { cues, lamp, homes } = this, past = (s: number) => was < s && seconds >= s;
    this.last = seconds;
    if (seconds <= was || seconds - was > JUMP) { // sorts out what is already awake, without a sound
      this.woken = new Set(homes.filter((h) => this.on(h, seconds, light)).map((h) => h.id));
      return;
    }
    if (past(cues.catch - LIFT)) sounds.play('wake.village.lift', { at: lamp });
    if (past(cues.catch - HUSH)) mixer.duck('ambience', 24, HUSH + 0.6, 0.3, 1.2);
    if (past(cues.catch)) sounds.play('wake.village.catch', { at: lamp });
    for (const h of homes) {
      if (dark(h) || this.woken.has(h.id) || !this.on(h, seconds, light)) continue;
      sounds.play('wake.village.home', { at: h, pitch: TUNE[this.woken.size % TUNE.length] });
      this.woken.add(h.id);
    }
    for (const [id, second] of cues.signs ?? []) {
      const h = homes.find((o) => o.id === id), name = `wake.village.${id}`;
      if (h && past(second + SIGN) && !dark(h) && sounds.has(name)) sounds.play(name, { at: h });
    }
  }

  private on(h: Home, seconds: number, light: (x: number, z: number) => number) { return h.id === this.first ? seconds >= this.cues.front[1][0] : light(h.x, h.z) > 0.4; }
}
