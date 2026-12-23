import effects from './bank/effects.json';
import tape from './bank/effects.mp3?url';
import foes from './bank/foes.json';
import { FIGHT, type Place, placeOf } from './mix';
import { mixer, type Group } from './mixer';

// Plays short sounds. `sounds.play('hit.metal', { at: enemy.pos })` is all most callers need; it never throws and never waits.
// Before the player's first key or click, and while muted or still loading, it does nothing.
// How loud each family is, what gives way and how many may sound at once is in mix.ts. The sounds themselves are made by tools/sounds. The list is in effects.json, and sounds.html plays every one.
// Each enemy has a file of its own (foes.json), fetched by `need` when a map brings that enemy.

const bank = { ...effects, ...foes };
const TAPES = import.meta.glob<string>('./bank/foes/*.mp3', { query: '?url', import: 'default', eager: true });

export type SoundName = keyof typeof bank;
interface Entry {
  /** [start, length, dB that brings it to its level] for each recording. One is picked at random, never the same twice in a row. */
  takes: [number, number, number][];
  /** Random pitch either way, so repeats do not sound mechanical. */ spread?: number;
  /** How many may sound at once. The oldest gives way. */ most?: number;
  /** Seconds in which a second one is dropped, for blows that land together. */ gap?: number;
  /** Metres at which it is half as loud, for things so big that they carry. */ near?: number;
  group?: Group;
}
export interface PlayOptions {
  /** Where it happens, for panning and distance. Left out: at the hero. */
  at?: { x: number; z: number };
  /** Louder or softer, in dB. */ gain?: number;
  /** Higher or lower, in semitones. */ pitch?: number;
  /** Seconds from now. */ delay?: number;
  /** A certain recording instead of a random one. */ take?: number;
}
interface Tape { buffer: AudioBuffer; /** Silence some browsers leave in front of an mp3. */ lag: number }
interface Voice { name: SoundName; place: Place; src: AudioBufferSourceNode; amp: GainNode; level: number }

const VOICES = 28; // at once, over all sounds
const NEAR = 7, FAR = 32; // metres: half as loud at NEAR, silent from FAR
const WIDE = 15; // metres to the side for the widest pan
const MARK = 0.1; // seconds into the tape where its click sits
const names = Object.keys(bank) as SoundName[];
const COMMON = ''; // the file with everything that is not an enemy's
/** Which file a sound is in: its enemy's, as in warn.scrapjaw.bite or enemy.step.scrapjaw. */
const home = (name: SoundName) => (name in foes ? name.split('.').find((part) => `./bank/foes/${part}.mp3` in TAPES)! : COMMON);

export class Sounds {
  /** Where the player listens from: keep it on the hero. */
  readonly ear = { x: 0, z: 0 };
  private tapes = new Map<string, Tape>();
  private wanted = new Set([COMMON]);
  private voices: Voice[] = [];
  private last = new Map<SoundName, { time: number; take: number }>();
  private heat = { level: 0, at: 0 }; // how thick the fight is, from blows heard lately
  private loading = new Map<string, Promise<void>>();

  constructor() { mixer.onReady(() => void this.load()); }

  /** Every sound there is, with its number of recordings. */
  get list() { return names.map((name) => ({ name, takes: bank[name].takes.length })); }
  has(name: string | undefined): name is SoundName { return name !== undefined && Object.hasOwn(bank, name); }
  get ready() { return [...this.wanted].every((w) => this.tapes.has(w)); }
  /** How many are sounding now. */
  get busy() { return this.voices.length; }

  /** Fetches the sounds. Happens by itself on the first key or click, and cannot happen before. */
  async load() {
    if (!mixer.ctx) return;
    for (const w of this.wanted) if (!this.loading.has(w)) this.loading.set(w, this.fetch(w));
    await Promise.all([...this.wanted].map((w) => this.loading.get(w)));
  }
  /** Asks for an enemy's sounds. Safe to call often. */
  need(foe: string) { if (!this.held && !this.wanted.has(foe) && `./bank/foes/${foe}.mp3` in TAPES) { this.wanted.add(foe); void this.load(); } }
  /** Enemy and boss sounds from foes.json stay silent in the game until they are softened: Noah found the sound harsh (2026-12-23). The sound board plays them. */
  held = true;

  /** Asks for every enemy's sounds, for the sound board. */
  needAll() { for (const n of names) this.need(home(n)); }

  /** Returns a way to end it early, for a warning whose blow will not come. */
  play(name: SoundName, o: PlayOptions = {}): (() => void) | undefined {
    if (this.held && home(name) !== COMMON) return;
    const { ctx } = mixer, s = bank[name] as Entry, tape = this.tapes.get(home(name));
    if (!ctx || !tape || mixer.muted || ctx.state !== 'running') return;
    const when = ctx.currentTime + Math.max(0, o.delay ?? 0), before = this.last.get(name), place = placeOf(name);
    if (before && Math.abs(when - before.time) < Math.max(s.gap ?? 0.02, place.gap ?? 0)) return;

    const dx = o.at ? o.at.x - this.ear.x : 0, d = o.at ? Math.hypot(dx, o.at.z - this.ear.z) : 0;
    if (d >= FAR) return;
    const n = s.takes.length, take = o.take ?? (before && n > 1 ? (before.take + 1 + Math.floor(Math.random() * (n - 1))) % n : Math.floor(Math.random() * n));
    const [start, length, gain] = s.takes[take % n];
    const heat = this.heat.level * Math.exp(-Math.max(0, when - this.heat.at) / FIGHT.calm);
    const level = 10 ** ((gain + (o.gain ?? 0) + (place.trim ?? 0) - (place.shy ?? 0) * heat) / 20) * (1 - d / FAR) / (1 + (d / (s.near ?? NEAR)) ** 2);
    if (!this.room(name, place, s.most ?? 4, level)) return;
    this.last.set(name, { time: when, take });
    if (place.fight) { this.heat = { level: Math.min(1, heat + 1 / FIGHT.blows), at: when }; mixer.fight(this.heat.level); }

    const rate = 2 ** ((o.pitch ?? 0) / 12) * (1 + (s.spread ?? 0) * (Math.random() * 2 - 1));
    const src = new AudioBufferSourceNode(ctx, { buffer: tape.buffer, playbackRate: rate }), amp = new GainNode(ctx, { gain: level });
    const pan = new StereoPannerNode(ctx, { pan: Math.max(-0.7, Math.min(0.7, dx / WIDE)) });
    src.connect(amp).connect(pan).connect(place.front ? mixer.ahead : mixer.out(s.group ?? 'effects'));
    if (place.clears) mixer.clear(Math.max(0, when - ctx.currentTime) + length / rate * 0.8);
    const v: Voice = { name, place, src, amp, level };
    this.voices.push(v);
    src.onended = () => { pan.disconnect(); this.voices = this.voices.filter((o) => o !== v); };
    src.start(when, start + tape.lag, length);
    return () => {
      if (!this.voices.includes(v)) return;
      this.end(v, 0.04);
      if (place.clears && !this.voices.some((o) => o.place.clears)) mixer.clear(0);
    };
  }

  /** Makes space for one more, by ending the oldest of its kind, or the least important of all. False when that is the new one. */
  private room(name: SoundName, place: Place, most: number, level: number) {
    const same = this.voices.filter((v) => v.name === name);
    if (same.length >= most) this.end(same[0]);
    const family = this.voices.filter((v) => v.place === place);
    if (family.length >= (place.most ?? VOICES)) this.end(family[0]);
    if (this.voices.length < VOICES) return true;
    const least = this.voices.reduce((a, b) => (b.place.rank - a.place.rank || b.level - a.level) < 0 ? b : a);
    if ((least.place.rank - place.rank || least.level - level) > 0) return false;
    this.end(least);
    return true;
  }

  private end(v: Voice, fade = 0.008) {
    const t = mixer.ctx!.currentTime;
    v.amp.gain.setTargetAtTime(0, t, fade);
    v.src.stop(t + fade * 5);
    this.voices = this.voices.filter((o) => o !== v);
  }

  private async fetch(which: string) {
    try {
      const reply = await fetch(which === COMMON ? tape : TAPES[`./bank/foes/${which}.mp3`]);
      if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
      const buffer = await mixer.ctx!.decodeAudioData(await reply.arrayBuffer());
      const head = buffer.getChannelData(0).subarray(0, Math.floor(0.19 * buffer.sampleRate));
      let click = 0;
      head.forEach((v, i) => { if (Math.abs(v) > Math.abs(head[click])) click = i; });
      this.tapes.set(which, { buffer, lag: click / buffer.sampleRate - MARK });
    } catch (e) {
      console.warn('Sound effects could not load', e); // the game is fine without them
      setTimeout(() => { this.loading.delete(which); void this.load(); }, 20000);
    }
  }
}

export const sounds = new Sounds();
