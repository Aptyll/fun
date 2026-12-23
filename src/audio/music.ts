import type { Combat } from '../game/combat';
import { mixer } from './mixer';
import score from './score.json';

/**
 * The score. Exploration pieces take turns with a stretch of quiet between them, each map with its own. A fight interrupts on the next beat,
 * plays an opening and then a loop for as long as it lasts, and leaves at the end of a bar through an ending in the
 * exploration key, under which the interrupted piece returns from the start of the section it was in.
 * Volume, mute and pausing belong to the mixer. All music is written by tools/music, which also writes score.json.
 */
type Piece = 'amber_road' | 'above_the_mist' | 'first_light' | 'a_light_in_the_window' | 'moon_in_the_water' | 'sails_over_sand' | 'honey_and_glass';
/** What each map plays while the hero explores, by the map's id. The first is its theme and greets every arrival. Nothing downloads before its turn. */
const WALKS: Record<string, readonly Piece[]> = {
  hearthwick: ['a_light_in_the_window', 'amber_road'],
  bellfrost: ['first_light', 'above_the_mist'],
  moonwater: ['moon_in_the_water', 'above_the_mist'],
  reach: ['sails_over_sand', 'amber_road'],
  glasswood: ['honey_and_glass', 'above_the_mist'],
};
const ELSEWHERE: readonly Piece[] = ['amber_road', 'above_the_mist']; // the first map, and maps without a theme of their own
const ASLEEP: readonly Piece[] = []; // a village has no music until its lamp is lit
const ARRIVE = 1.5; // seconds between stepping out of a teleporter and the new map's theme
const VOLUME = 0.7; // the files are mastered quietly (-20 LUFS) to leave room for combat sounds
const REST: [number, number] = [14, 30]; // seconds of quiet between pieces
const RETRY = 20; // seconds before another go when a piece will not load
const LEAD = 0.15; // seconds kept before the first beat of every cue, for early bows and breaths (LEAD in tools/music/build.py)
const SOON = LEAD + 0.05; // the earliest a cue can still be started in time
const HOLD = 5; // seconds without a threat before a fight counts as over
const COOL = 0.18; // how much of the heat from blows fades each second

/** A stretch of a recording. `at` is where its first beat is, `at_over` the same in the file of the second layer. */
interface Cue { at: number; length: number; at_over?: number; exits?: number[] }
type Suite = 'sparks_on_the_road' | 'the_gatewarden' | 'the_great_snuffer' | 'one_flame' | 'the_lamp_is_lit';
/** Which boss has music of its own, by the name it gives in bossEvents. The others borrow the Gatewarden's. */
const BOSSES: Record<string, Suite> = { snuffer: 'the_great_snuffer' };
/** Music written to a staged scene, by the scene's name. */
const SCENES = { ending: 'one_flame', relight: 'the_lamp_is_lit' } as const;
interface Tapes { under: AudioBuffer; over: AudioBuffer | null }
interface Voice { src: AudioBufferSourceNode; gain: GainNode }

const cueOf = (suite: Suite, name: string) => (score[suite] as Record<string, Cue>)[name];

export class Music {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private pieces = ELSEWHERE;
  private leg = 0; // counts changes of map, so a slow download can tell it is no longer wanted
  private next = 0;
  private failures = 0;

  /** The exploration piece that is playing, waiting to start, or set aside during a fight. */
  private walk: { piece: Piece; tape: AudioBuffer; from: number; voice: Voice | null; first: number; left: number } | null = null; // from: context time of its first sample. first: where it was started. left: where it was interrupted

  private tapes: Partial<Record<Suite, Promise<Tapes | null>>> = {};
  private suite: Suite | null = null; // the fight that is playing, or loading to play
  private voices: Voice[] = []; // everything a fight has sounding or scheduled
  private loop: { suite: Suite; cue: Cue; from: number } | null = null;
  private over: GainNode | null = null;
  private thick = 0; // how much of the second layer is heard now
  private turn = 0; // counts changes of plan, so a slow download can tell it is no longer wanted

  private heat = 0; // what the game last reported
  private blows = 0; // what blows say by themselves
  private quiet = 0; // seconds since the last sign of a fight
  private beaten = 0; // seconds left in which a beaten enemy may turn out to have been the last
  private fallen = 0; // seconds for which the hero's fall keeps fight music away
  private boss = false;
  private light = 1; // how much of a boss's second layer the fight allows
  private sceneFrom: number | null = null; // context time of the first beat of a scene's music
  private staged = false; // a staged scene has the music to itself

  constructor() {
    mixer.onReady((ctx) => {
      this.ctx = ctx;
      this.out = new GainNode(ctx, { gain: VOLUME });
      this.out.connect(mixer.out('music'));
      void this.play();
    });
  }

  // ------------------------------------------------------------------ what the game calls

  /** The hero is on this map now. Changes the exploration music if the map has its own, and stops it in a village that is `asleep`. Call it every frame, and before the first sound. */
  visit(map: string, asleep = false) {
    const pieces = asleep ? ASLEEP : WALKS[map] ?? ELSEWHERE;
    if (pieces === this.pieces) return;
    this.pieces = pieces;
    this.next = this.failures = 0;
    this.leg++;
    if (!this.ctx) return; // nothing has sounded yet
    this.setAside(this.ctx.currentTime);
    void this.play(ARRIVE);
  }

  /** How dangerous it is right now, 0 to 1. Call every frame while an enemy hunts the hero: .3 for one that noticed, 1 for a pack. */
  fight(heat: number) { this.heat = Math.max(this.heat, Math.min(1, heat)); }

  /** The last enemy is down: ends the fight music at the next chance instead of waiting to be sure. */
  won() { this.quiet = HOLD; this.blows = 0; }

  /** A boss fight, step by step. 'near' only downloads the music. 'calm' is the moment it is beaten, 'reset' when the hero falls or leaves. */
  bossFight(who: string, step: 'near' | 'start' | 2 | 3 | 'calm' | 'reset') {
    if (!this.ctx || this.staged) return;
    const suite = BOSSES[who] ?? 'the_gatewarden';
    if (step === 'near') { void this.fetchSuite(suite); return; }
    if (step === 'start') { if (!this.boss) { this.boss = true; void this.begin(suite, 'arrive', 'one'); } return; }
    if ((step === 2 || step === 3) && !this.boss) { this.boss = true; this.suite = suite; } // sound was switched on halfway through
    if (!this.boss) return;
    if (step === 2) this.turnTo('turn two', 'two');
    else if (step === 3) this.turnTo('turn three', 'three');
    else { this.boss = false; this.won(); if (step === 'calm') this.finish('calm', 0.86); else this.slipAway(); }
  }

  /** How much light is left in a boss fight, 0 to 1: how much of the second layer is heard, in a piece that has one. */
  bossLight(share: number) {
    this.light = share;
    if (!this.ctx || !this.boss) return;
    if (this.over) this.over.gain.setTargetAtTime(share, this.ctx.currentTime, share > this.thick ? 0.5 : 0.25);
    this.thick = share;
  }

  /** Whether sound has started, so that music can be fetched ahead. */
  get ready() { return !!this.ctx; }

  /** Downloads a scene's music, so that it can start at once. Call it some 10 seconds ahead. */
  prepare(name: keyof typeof SCENES) { if (this.ctx) void this.fetchSuite(SCENES[name]); }

  /**
   * Plays the music written for a staged scene, once, over silence. Resolves when its first beat sounds, so the scene can start
   * with it, and also when there is no sound or the download takes over 4 seconds: a scene never waits for its music for long.
   * Always call `scene(null)` when the scene is over, or fights stay without music. If the scene was cut short, its music fades
   * in about a second. The exploration piece returns by itself afterwards.
   */
  async scene(name: keyof typeof SCENES | null): Promise<void> {
    if (name === null) {
      if (!this.staged) return;
      this.staged = false;
      this.sceneFrom = null;
      this.quiet = this.blows = 0;
      if (this.voices.length) this.slipAway(0.25);
      else if (this.ctx) this.pickUp(this.ctx.currentTime + ARRIVE, 1.6); // it ended by itself, on a map whose music was still to come
      return;
    }
    const turn = ++this.turn, suite = SCENES[name], { ctx } = this;
    this.boss = false;
    this.staged = true;
    this.sceneFrom = null;
    this.suite = null;
    if (!ctx || ctx.state !== 'running') return;
    const patience = new Promise<null>((give) => setTimeout(() => give(null), 4000));
    const tapes = await Promise.race([this.fetchSuite(suite), patience]);
    if (turn !== this.turn) return;
    const at = ctx.currentTime + SOON;
    this.hush(at, 0.3);
    this.setAside(at);
    if (!tapes) return;
    this.cue(suite, tapes, name, at);
    this.sceneFrom = at;
    this.pickUp(at + cueOf(suite, name).length + 5, 1.6);
    await new Promise((go) => setTimeout(go, SOON * 1000));
  }

  /**
   * Seconds since the first beat of the scene's music, or null when none plays. Game time runs slower than this on a computer that
   * draws under 20 frames a second or stalls for a moment, so a scene that must meet its music can catch up by it.
   */
  get sceneTime() { return this.sceneFrom === null ? null : Math.max(0, this.ctx!.currentTime - this.sceneFrom); }

  /** Lets blows start and feed the fight music, so any enemy on any map has it without asking. */
  follow(combat: Combat) {
    combat.on('hit', (h) => { if (h.target.side === 'enemy' || h.from?.side === 'enemy') this.blows = Math.min(1, this.blows + 0.22 * h.power); });
    combat.on('death', (h) => { if (h.target.side === 'hero') { this.fallen = 10; this.blows = 0; if (this.suite && !this.boss && !this.staged) this.slipAway(); } else this.beaten = 0.5; });
    combat.on('revive', () => { this.fallen = 0; });
  }

  /** Call once a frame while the game runs, after everything had its chance to call `fight`. */
  update(dt: number) {
    if (this.beaten > 0 && this.heat === 0) { this.beaten = this.blows = 0; this.quiet = Math.max(this.quiet, HOLD - 1.2); }
    this.beaten = Math.max(0, this.beaten - dt);
    const heat = this.fallen > 0 ? 0 : Math.max(this.heat, this.blows);
    this.heat = 0;
    this.fallen = Math.max(0, this.fallen - dt);
    this.blows = Math.max(0, this.blows - COOL * dt);
    if (!this.ctx || this.boss || this.staged) return;
    this.quiet = heat > 0.02 ? 0 : this.quiet + dt;
    if (heat > 0.02) {
      if (!this.suite) void this.begin('sparks_on_the_road', 'intro', 'loop');
    } else if (this.suite && this.quiet >= HOLD) this.finish('ending', 0.5);
    // the thick layer waits for a real fight, and does not flicker when heat hovers around a step
    const want = heat > (this.thick === 1 ? 0.6 : 0.7) ? 1 : heat > (this.thick ? 0.3 : 0.4) ? 0.6 : 0;
    if (this.over && want !== this.thick) {
      this.over.gain.setTargetAtTime(want, this.ctx.currentTime, want > this.thick ? 0.35 : 1.2);
      this.thick = want;
    }
  }

  // ------------------------------------------------------------------ fights

  private async begin(suite: Suite, opening: string, loop: string) {
    const turn = ++this.turn, fresh = this.suite === null;
    this.suite = suite;
    const tapes = await this.fetchSuite(suite);
    if (turn !== this.turn) return; // it was over before the music arrived, or something bigger began
    if (!tapes) { if (fresh) this.suite = null; return; }
    const at = this.loop ? this.exit() : this.beat();
    this.hush(at, this.loop ? 0.1 : 0.25);
    this.setAside(at);
    this.thick = this.boss ? this.light : 0;
    this.cue(suite, tapes, opening, at);
    this.repeat(suite, tapes, loop, at + cueOf(suite, opening).length);
  }

  /** Moves from one loop to another through a short bridge, at the end of a bar. */
  private turnTo(bridge: string, loop: string) {
    const suite = this.suite, turn = ++this.turn;
    if (!suite) return;
    void this.fetchSuite(suite).then((tapes) => {
      if (!tapes || turn !== this.turn) return;
      const at = this.loop ? this.exit() : this.beat();
      this.hush(at, 0.1);
      this.setAside(at);
      this.thick = this.light; // only bosses have bridges
      this.cue(suite, tapes, bridge, at);
      this.repeat(suite, tapes, loop, at + cueOf(suite, bridge).length);
    });
  }

  /** Leaves through an ending. The exploration piece comes back once `share` of it has played. */
  private finish(ending: string, share: number) {
    const suite = this.suite!, turn = ++this.turn, playing = this.loop !== null;
    this.suite = null;
    if (!playing) return; // it had not begun to sound
    const at = this.exit();
    void this.fetchSuite(suite).then((tapes) => {
      if (!tapes || turn !== this.turn) return;
      this.hush(at, 0.1);
      this.cue(suite, tapes, ending, at);
      this.pickUp(at + cueOf(suite, ending).length * share, 1.1);
    });
  }

  /** Leaves without an ending, for a fall or a retreat. */
  private slipAway(slope = 0.7) {
    const t = this.ctx!.currentTime;
    this.turn++;
    this.suite = null;
    this.hush(t, slope);
    this.setAside(t); // it may be waiting to return
    this.pickUp(t + 3.5, 1.6);
  }

  /** The next moment the loop can be left: the end of a bar or phrase. */
  private exit() {
    const { cue, from } = this.loop!, soon = this.ctx!.currentTime + SOON;
    const round = Math.max(0, Math.floor((soon - from) / cue.length));
    for (const r of [round, round + 1]) for (const e of cue.exits!) if (from + r * cue.length + e >= soon) return from + r * cue.length + e;
    return soon;
  }

  /** The next beat of the exploration piece, or as soon as possible when none is playing. */
  private beat() {
    const soon = this.ctx!.currentTime + SOON, w = this.walk;
    const b = w?.voice ? score[w.piece].beats.find((x) => w.from + x >= soon) : undefined;
    return b !== undefined && w!.from + b < soon + 1.5 ? w!.from + b : soon;
  }

  private cue(suite: Suite, tapes: Tapes, name: string, at: number) {
    const c = cueOf(suite, name), v = this.voice(tapes.under);
    v.src.start(at - LEAD, c.at - LEAD);
  }

  private repeat(suite: Suite, tapes: Tapes, name: string, at: number) {
    const c = cueOf(suite, name), ctx = this.ctx!;
    this.over?.disconnect();
    this.over = null;
    const start = (tape: AudioBuffer, first: number, into?: GainNode) => {
      const v = this.voice(tape, into), early = 0.06; // just the attack of the first notes, not the end of the last bar
      v.src.loop = true; v.src.loopStart = first; v.src.loopEnd = first + c.length;
      v.gain.gain.setValueAtTime(0, ctx.currentTime);
      v.gain.gain.setValueAtTime(0, at - early);
      v.gain.gain.linearRampToValueAtTime(1, at);
      v.src.start(at - early, first - early);
    };
    start(tapes.under, c.at);
    if (tapes.over && c.at_over !== undefined) {
      this.over = new GainNode(ctx, { gain: this.thick });
      this.over.connect(this.out);
      start(tapes.over, c.at_over, this.over);
    }
    this.loop = { suite, cue: c, from: at };
  }

  /** Fades whatever a fight has playing from `at` on. `slope` is the time to fall to about a third. */
  private hush(at: number, slope: number) {
    for (const { src, gain } of this.voices) {
      gain.gain.cancelScheduledValues(at);
      gain.gain.setTargetAtTime(0, at, slope);
      src.stop(at + slope * 8);
    }
    this.voices = [];
    this.loop = null;
  }

  private voice(tape: AudioBuffer, into: AudioNode = this.out, own = true): Voice {
    const ctx = this.ctx!, src = new AudioBufferSourceNode(ctx, { buffer: tape }), gain = new GainNode(ctx), v = { src, gain };
    src.connect(gain).connect(into);
    src.onended = () => { gain.disconnect(); this.voices = this.voices.filter((x) => x !== v); };
    if (own) this.voices.push(v);
    return v;
  }

  // ------------------------------------------------------------------ exploration

  /** Plays the next piece after `rest` seconds. One is decoded at a time: decoded audio is large. */
  private async play(rest = 0) {
    const ctx = this.ctx!, piece = this.pieces[this.next], leg = this.leg;
    this.walk = null;
    if (!piece) return;
    try {
      const tape = await this.fetchTape(piece);
      if (leg !== this.leg) return; // the hero has moved on
      this.failures = 0;
      this.next = (this.next + 1) % this.pieces.length;
      this.walk = { piece, tape, from: 0, voice: null, first: 0, left: 0 };
      if (this.loop || this.staged) return; // a fight or scene began meanwhile and will hand over to it
      this.sound(ctx.currentTime + Math.max(rest, SOON), 0);
      void this.fetchSuite('sparks_on_the_road'); // quietly, so the first fight does not wait for it
    } catch (e) {
      if (leg !== this.leg) return;
      console.warn('Music could not load', e); // the game is fine without it
      if (++this.failures < 3) setTimeout(() => { if (leg === this.leg) void this.play(); }, RETRY * 1000);
    }
  }

  /** Starts the current piece at context time `at`, from `offset` seconds into it, rising gently when it returns. */
  private sound(at: number, offset: number, rise = 0) {
    const w = this.walk!, v = this.voice(w.tape, this.out, false);
    if (rise) { v.gain.gain.setValueAtTime(0, this.ctx!.currentTime); v.gain.gain.setTargetAtTime(1, at, rise); }
    const forget = v.src.onended as () => void;
    v.src.onended = () => { forget(); if (w.voice === v) void this.play(REST[0] + Math.random() * (REST[1] - REST[0])); };
    v.src.start(at, offset);
    w.voice = v;
    w.from = at - offset;
    w.first = offset;
  }

  /** Sinks the exploration piece from `at` on and remembers where it was. */
  private setAside(at: number) {
    const w = this.walk;
    if (!w?.voice) return;
    const { src, gain } = w.voice;
    w.voice = null;
    w.left = Math.max(w.first, at - w.from);
    gain.gain.cancelScheduledValues(at);
    gain.gain.setTargetAtTime(0, at, 0.45);
    src.stop(at + 4);
  }

  /** Brings the exploration piece back, from the start of the section it was in. */
  private pickUp(at: number, rise: number) {
    const w = this.walk;
    if (!w || w.voice) return;
    const sections = score[w.piece].resume, from = sections.filter((s) => s <= w.left + 0.5).pop() ?? 0;
    this.sound(at, from, rise);
  }

  // ------------------------------------------------------------------ files

  private async fetchTape(name: string) {
    const reply = await fetch(`${import.meta.env.BASE_URL}music/${name}.mp3`);
    if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
    return this.ctx!.decodeAudioData(await reply.arrayBuffer());
  }

  private fetchSuite(suite: Suite) {
    return (this.tapes[suite] ??= (async () => {
      try {
        const layered = Object.values(score[suite] as Record<string, Cue>).some((c) => c.at_over !== undefined);
        const [under, over] = await Promise.all([this.fetchTape(suite), layered ? this.fetchTape(`${suite}_over`) : null]);
        if (suite !== 'sparks_on_the_road') this.makeRoom(suite);
        return { under, over };
      } catch (e) {
        console.warn('Fight music could not load', e);
        setTimeout(() => { delete this.tapes[suite]; }, RETRY * 1000); // then the next fight tries again
        return null;
      }
    })());
  }

  /** Lets go of boss and scene music some time after its last use: decoded audio is large. */
  private makeRoom(suite: Suite) {
    const check = setInterval(() => {
      if (this.boss || this.staged || this.suite === suite || this.voices.length) return;
      delete this.tapes[suite];
      clearInterval(check);
    }, 180_000);
  }
}
