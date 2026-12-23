import type { Enemy } from '../enemies/enemy';
import type { Hit } from '../game/combat';
import { sounds, type SoundName } from './sounds';

/** What a state of an enemy sounds like. */
interface Cue {
  play: SoundName;
  /** Ends with the state, whatever comes next. Warnings only end early when their blow will not come. */ held?: boolean;
  /** Starts again this often for as long as the state lasts, wherever the enemy is by then. */ every?: number;
  /** Seconds after the state begins. */ delay?: number;
}
interface Lines { /** By the name of the state, as passed to `go`. */ [state: string]: SoundName | Cue | undefined }
interface Foe { says: Lines; hit: SoundName; /** When its shield or shell turned the blow aside. */ turned?: SoundName; step?: SoundName }

/** Every enemy by its kind. A new one needs a line here and recipes in tools/sounds/foes.py. */
const FOES: Record<string, Foe> = {
  rustling: {
    says: { wake: 'enemy.rustling.wake', coil: 'warn.rustling.leap', leap: 'enemy.rustling.leap', rest: 'enemy.rustling.land', beaten: 'enemy.rustling.end' },
    hit: 'enemy.rustling.hit', step: 'enemy.step.rustling',
  },
  scrapjaw: {
    says: { wake: 'enemy.scrapjaw.wake', bite: 'warn.scrapjaw.bite', chewed: 'enemy.scrapjaw.bite', load: 'warn.scrapjaw.mortar', recoil: 'enemy.scrapjaw.fire', beaten: 'enemy.scrapjaw.end' },
    hit: 'enemy.scrapjaw.hit', step: 'enemy.step.scrapjaw',
  },
  ruinbound: {
    says: {
      wake: 'enemy.ruinbound.wake', slam: 'warn.ruinbound.slam', sweep: 'warn.ruinbound.sweep', drag: 'warn.ruinbound.ridge', swung: 'enemy.ruinbound.sweep',
      open: 'enemy.ruinbound.slam', stagger: 'enemy.ruinbound.open', beaten: 'enemy.ruinbound.end',
    },
    hit: 'enemy.ruinbound.hit', step: 'enemy.step.ruinbound',
  },
  lampwright: { // it says for itself when each spark leaves
    says: { wake: 'enemy.lampwright.wake', toss: 'warn.lampwright.toss', flash: 'warn.lampwright.flash', spent: 'enemy.lampwright.flash', stagger: 'enemy.lampwright.dark', beaten: 'enemy.lampwright.end' },
    hit: 'enemy.lampwright.hit', step: 'enemy.step.lampwright',
  },
  drumlin: { // it says for itself when it runs into something
    says: { wake: 'enemy.drumlin.wake', curl: 'warn.drumlin.roll', roll: { play: 'enemy.drumlin.roll', held: true }, beaten: 'enemy.drumlin.end' },
    hit: 'enemy.drumlin.hit', step: 'enemy.step.drumlin',
  },
  floeguard: {
    says: { wake: 'enemy.floeguard.wake', swing: 'warn.floeguard.smash', stuck: 'enemy.floeguard.smash', shove: 'warn.floeguard.shove', stagger: 'enemy.floeguard.open', beaten: 'enemy.floeguard.end' },
    hit: 'enemy.floeguard.hit', turned: 'enemy.floeguard.block', step: 'enemy.step.floeguard',
  },
  padcroak: { // it says for itself when its tongue flies and when a hop lands
    says: {
      wake: 'enemy.padcroak.wake', swell: 'warn.padcroak.tongue', reel: { play: 'enemy.padcroak.catch', delay: 0.08 }, stuck: { play: 'enemy.padcroak.stuck', delay: 0.15 },
      squat: 'warn.padcroak.flop', splat: 'enemy.padcroak.flop', beaten: 'enemy.padcroak.end',
    },
    hit: 'enemy.padcroak.hit',
  },
  nightbloom: { // rings gather and leave while it stays in one state, so it says those itself
    says: { wake: 'enemy.nightbloom.wake', open: 'warn.nightbloom.open', snap: 'warn.nightbloom.snap', beaten: 'enemy.nightbloom.end' },
    hit: 'enemy.nightbloom.hit', turned: 'enemy.nightbloom.shut',
  },
  dunedelver: {
    says: {
      wake: 'enemy.dunedelver.wake', dive: 'enemy.dunedelver.dive', tunnel: { play: 'enemy.dunedelver.tunnel', every: 0.32 }, tremble: 'warn.dunedelver.burst',
      burst: 'enemy.dunedelver.burst', shake: 'enemy.dunedelver.shake', beaten: 'enemy.dunedelver.end',
    },
    hit: 'enemy.dunedelver.hit',
  },
  galewing: {
    says: {
      wake: 'enemy.galewing.wake', stalk: { play: 'enemy.step.galewing', every: 0.62 }, lift: 'warn.galewing.gust', blown: 'enemy.galewing.gust', tuck: 'warn.galewing.swoop',
      swoop: 'enemy.galewing.swoop', rundown: 'enemy.galewing.down', rewind: 'enemy.galewing.wake', beaten: 'enemy.galewing.end',
    },
    hit: 'enemy.galewing.hit',
  },
  prismsnail: {
    says: {
      wake: 'enemy.prismsnail.wake', charge: 'warn.prismsnail.beam', sweep: { play: 'enemy.prismsnail.beam', held: true }, gather: 'warn.prismsnail.flash',
      tired: { play: 'enemy.prismsnail.tired', delay: 0.25 }, beaten: 'enemy.prismsnail.end',
    },
    hit: 'enemy.prismsnail.hit',
  },
  geodling: { // it says for itself whether it splits or ends
    says: { wake: 'enemy.geodling.wake', rear: 'warn.geodling.stomp', set: 'enemy.geodling.stomp', close: 'enemy.geodling.close' },
    hit: 'enemy.geodling.hit', step: 'enemy.step.geodling',
  },
  'geodling-half': {
    says: { crouch: 'warn.geodling.lunge', dash: 'enemy.geodling.lunge', seek: 'enemy.geodling.seek', beaten: 'enemy.geodling.end' },
    hit: 'enemy.geodling.hit', step: 'enemy.step.geodling',
  },
};
const BROKEN = new Set(['stagger', 'beaten', 'return', 'asleep']); // after these, no blow comes

/** The sounds of one enemy. It follows what the enemy does, so the enemy itself needs to say nothing. */
export class FoeVoice {
  private foe?: Foe;
  private stop?: () => void;
  private held = false;
  private cue?: Cue; private next = 0;

  constructor(private who: Enemy) {
    this.foe = FOES[who.kind];
    if (this.foe) sounds.need(this.foe.hit.split('.')[1]);
    who.body.onStep = () => { if (this.foe?.step && who.hunting) sounds.play(this.foe.step, { at: who.pos, pitch: this.size }); };
  }

  /** Bigger ones sound deeper. Warnings keep their pitch, because pitch would change how long they last. */
  private get size() { return this.who.elite ? -2.5 : 0; }

  /** One of its sounds, for a moment that is not a state. */
  say(name: SoundName) { sounds.play(name, { at: this.who.pos, pitch: name.startsWith('warn.') ? 0 : this.size }); }

  /** It begins to do something else. */
  turn(state: string) {
    if (this.held || BROKEN.has(state)) this.stop?.();
    const line = this.foe?.says[state], cue = typeof line === 'string' ? { play: line } : line;
    this.stop = undefined; this.held = !!cue?.held; this.cue = cue?.every ? cue : undefined; this.next = cue?.every ?? 0;
    if (cue) this.stop = sounds.play(cue.play, { at: this.who.pos, delay: cue.delay, pitch: cue.play.startsWith('warn.') || cue.held ? 0 : this.size });
  }

  hurt(hit: Hit) { if (this.foe && !hit.fatal && !hit.lingering) sounds.play((hit.turned && this.foe.turned) || this.foe.hit, { at: hit.at, pitch: this.size, gain: hit.echo ? -6 : 0 }); }

  /** It leaves without falling, for example to another map. */
  hush() { this.stop?.(); this.stop = this.cue = undefined; }

  update(dt: number) {
    if (this.cue?.every && (this.next -= dt) <= 0) { this.next += this.cue.every; this.say(this.cue.play); }
  }
}
