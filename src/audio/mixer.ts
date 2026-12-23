import { keys } from '../input/bindings';
import { FIGHT, LEVELLER, ROOM, SOFT } from './mix';

/**
 * Everything audible runs through here: one AudioContext, one volume per group, one mute.
 * Browsers keep sound off until the player does something, so the context starts on the first key, click or tap.
 * How loud things are against each other, and who gives way to whom, is decided in mix.ts.
 * N (or the player's own key) mutes everything. A hidden tab goes quiet too. Both fade and then freeze the context, so sounds carry on from the same place.
 */
export type Group = 'music' | 'ambience' | 'effects' | 'interface';
const GROUPS: Group[] = ['music', 'ambience', 'effects', 'interface'];
const KEY = 'fun.sound', FADE = 0.25; // seconds
const CEILING = -4, RATIO = 20; // dB where the safety limiter starts, and how hard it holds

interface Saved { muted: boolean; volume: Partial<Record<Group, number>> }
const recall = (): Saved => {
  const fresh: Saved = { muted: false, volume: {} };
  try { return { ...fresh, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return fresh; }
};
const gain = (db: number) => 10 ** (db / 20);
/** Browsers add make-up gain to a compressor. This takes it off again. */
const leveller = (ctx: AudioContext, from: number, ratio: number, attack: number, release: number): [AudioNode, AudioNode] => {
  const c = new DynamicsCompressorNode(ctx, { threshold: from, knee: 0, ratio, attack, release }), off = new GainNode(ctx, { gain: gain((from - from / ratio) * 0.6) });
  c.connect(off);
  return [c, off];
};

export class Mixer {
  /** Null until the player's first key, click or tap. */
  ctx: AudioContext | null = null;
  private saved = recall();
  private master!: GainNode;
  private outs = {} as Record<Group, { level: GainNode; dip: GainNode }>;
  /** Turned down for a while by `clear` and `fight`: a gain, or for music only its middle. */
  private room = {} as { effects: GainNode; ambience: GainNode; music: BiquadFilterNode };
  private front!: GainNode;
  private waiting: ((ctx: AudioContext) => void)[] = [];
  private freezing = 0;
  private listening = false;
  private note?: HTMLElement;
  private noteTimer = 0;

  /** Starts listening for the first key, click or tap. Until this is called the mixer stays silent. */
  listen() {
    if (this.listening) return;
    this.listening = true;
    // the mute key comes before waking, so that it as the very first key means "play", not "mute what has not started"
    addEventListener('keydown', (e) => { if (keys.use(e.code) === 'mute' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.toggle(); });
    for (const e of ['pointerup', 'keydown', 'touchend'] as const) addEventListener(e, () => this.wake());
    document.addEventListener('visibilitychange', () => (document.hidden ? this.freeze() : this.wake()));
  }

  /** Runs `use` once sound is possible: right away if it already is, else on the first key, click or tap. */
  onReady(use: (ctx: AudioContext) => void) { if (this.ctx) use(this.ctx); else this.waiting.push(use); }

  /** Call from a click or key press: starts sound now and resolves once it runs, unless muted. */
  async start() { this.wake(); if (!this.muted) await this.ctx?.resume(); }

  /** Where a group's sounds connect. Only exists once `onReady` has run. */
  out(group: Group): GainNode { return this.outs[group].dip; }
  /** Where an effect connects that nothing may push down. It still follows the effects volume. */
  get ahead(): GainNode { return this.front; }

  get muted() { return this.saved.muted; }
  mute(muted: boolean) {
    this.saved.muted = muted;
    this.save();
    if (muted) this.freeze(); else this.wake();
  }

  /** 0 to 1, remembered between visits. 1 is the level everything was mixed at. */
  volume(group: Group) { return this.saved.volume[group] ?? 1; }
  setVolume(group: Group, to: number) {
    this.saved.volume[group] = Math.min(1, Math.max(0, to));
    this.save();
    if (this.ctx) this.outs[group].level.gain.setTargetAtTime(this.volume(group) ** 2, this.ctx.currentTime, 0.03);
  }

  /** Lowers a group by `db` for a moment, so that something important is heard. `down` and `up` are how gently it goes and returns. */
  duck(group: Group, db: number, seconds: number, down = 0.03, up = 0.35) {
    if (!this.ctx) return;
    const g = this.outs[group].dip.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(gain(-Math.abs(db)), t, down);
    g.setTargetAtTime(1, t + seconds, up);
  }

  /** Everything else makes room for `seconds`, for a warning that has to be heard. */
  clear(seconds: number) {
    this.yield(this.room.effects.gain, gain(ROOM.effects), 1, 0.03, seconds, 0.2);
    this.yield(this.room.music.gain, ROOM.music, 0, 0.05, seconds, 0.3);
  }

  /** A blow fell: the air steps back until some seconds after the last one. `heat` is 0 to 1. */
  fight(heat: number) { this.yield(this.room.ambience.gain, gain(FIGHT.ambience * heat), 1, 0.8, FIGHT.calm, 2); }

  private yield(p: AudioParam, to: number, rest: number, down: number, seconds: number, up: number) {
    const t = this.ctx!.currentTime;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(to, t, down);
    p.setTargetAtTime(rest, t + seconds, up);
  }

  private toggle() {
    this.mute(!this.muted && this.ctx !== null);
    const n = (this.note ??= this.makeNote());
    n.textContent = this.muted ? 'Sound off' : 'Sound on';
    n.style.opacity = '0.8';
    clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => { n.style.opacity = '0'; }, 1300);
  }

  /** Call when the player did something. A controller press has no page event of its own, so it calls this directly. */
  wake() {
    if (this.muted || document.hidden) return;
    const ctx = this.ctx ?? this.build();
    clearTimeout(this.freezing);
    this.freezing = 0;
    const rise = () => { if (!this.muted && !document.hidden) this.fade(1); };
    // phones also interrupt sound for calls and alarms, so any state other than running needs a nudge
    if (ctx.state === 'running') rise(); else void ctx.resume().then(rise).catch(() => {});
    const waiting = this.waiting;
    this.waiting = [];
    for (const use of waiting) use(ctx);
  }

  private freeze() {
    if (!this.ctx || this.freezing) return;
    this.fade(0);
    this.freezing = window.setTimeout(() => { this.freezing = 0; void this.ctx!.suspend(); }, FADE * 1000);
  }

  private fade(to: number) {
    const g = this.master.gain, t = this.ctx!.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(to, t, FADE / 5);
  }

  private build() {
    // seconds of sound kept ready. 'interactive' and 'balanced' both keep 0.01 in Chrome, which can run dry and crackle when the game keeps the computer busy
    const ctx = (this.ctx = new AudioContext({ latencyHint: 0.025 }));
    this.master = new GainNode(ctx, { gain: 0 });
    // a safety limiter for crowded fights
    const [into, held] = leveller(ctx, CEILING, RATIO, 0.002, 0.12);
    this.master.connect(into);
    held.connect(ctx.destination);
    for (const g of GROUPS) {
      const level = new GainNode(ctx, { gain: this.volume(g) ** 2 }), dip = new GainNode(ctx);
      level.connect(this.master);
      this.outs[g] = { level, dip };
    }
    const { music, ambience, effects, interface: screens } = this.outs;
    this.room = { effects: new GainNode(ctx), ambience: new GainNode(ctx), music: new BiquadFilterNode(ctx, { type: 'peaking', frequency: ROOM.musicAt, Q: ROOM.musicWide, gain: 0 }) };
    this.front = new GainNode(ctx);
    const [crowd, together] = leveller(ctx, LEVELLER.from, LEVELLER.ratio, LEVELLER.attack, LEVELLER.release);
    music.dip.connect(this.room.music).connect(music.level);
    ambience.dip.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: SOFT.air, Q: 0 })).connect(new GainNode(ctx, { gain: gain(SOFT.airDown) })).connect(this.room.ambience).connect(ambience.level);
    effects.dip.connect(crowd);
    const soft = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: SOFT.sharp, gain: SOFT.sharpDown });
    soft.connect(effects.level);
    together.connect(this.room.effects).connect(soft);
    this.front.connect(soft);
    screens.dip.connect(screens.level);
    return ctx;
  }

  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.saved)); } catch { /* private window: lasts for this visit */ } }

  private makeNote() {
    const n = document.createElement('div');
    n.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);color:#f3dfc6;opacity:0;font:500 16px/1.4 Alegreya,Georgia,serif;text-shadow:0 1px 4px #000a;transition:opacity .4s;pointer-events:none';
    n.setAttribute('role', 'status');
    document.body.append(n);
    return n;
  }
}

export const mixer = new Mixer();
