import { onTakeoff } from '../../wildlife';
import { edgeDist, noise2, smooth, TELEPORTER } from '../../world/layout';
import { type Bed, bedFor, type Event, type Layer, RAIN } from './beds';
import type { Grain } from './grains';
import { type Source, SOURCES } from './sources';
import { grain, texture } from './synth';
import type { Texture } from './textures';
import { type Voice, VOICES } from './voices';

const gainOf = (db: number) => 10 ** (db / 20), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const between = ([a, b]: [number, number]) => mix(a, b, Math.random());
const LEVEL = gainOf(3.5); // the whole of it, against music at about -23 LUFS
const STEP = 0.08; // seconds between adjustments; the audio thread glides in between
const TAKES = 4; // versions of each single sound
const NEAREST = 3; // machines heard at once

/** Strength of the wind from 0 to 1: long lulls, then gusts that build and pass. */
export const gust = (t: number) => {
  const slow = noise2(t * 0.075, 3.5, 91), quick = noise2(t * 0.42, 8.5, 92);
  return smooth(0.22, 0.92, slow * 0.72 + quick * 0.28);
};

/** The weather and hour, each 0 to 1. World's Sky supplies them. */
export interface Air { rain: number; gust: number; night: number }
const FAIR: Air = { rain: 0, gust: 0, night: 0 };

export interface Listener { x: number; z: number }

/**
 * The air of each place: wind, water and far-off things under everything, with machines that speak up as the hero comes near.
 * All of it is computed while playing, so it costs no download and never repeats.
 */
export class Ambience {
  private out: GainNode;
  private scene: Scene | null = null;
  private due = 0;
  private hush = true;

  constructor(private ctx: BaseAudioContext, into: AudioNode) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(into);
    onTakeoff.add(({ at, n }) => { if (!this.hush && ctx.state === 'running') this.scene?.takeoff(at.x, at.z, n); });
  }

  get ready() { return this.scene?.ready ?? false; }

  /** Call every frame. `t` is the world's clock, `charge` the teleporter's; `away` hushes everything while travelling. */
  update(t: number, mapId: string, at: Listener, charge = 0, away = false, air = FAIR, awake = 1) {
    const now = this.ctx.currentTime;
    if (now < this.due) return;
    this.due = now + STEP;
    if (away !== this.hush) {
      this.hush = away;
      this.out.gain.cancelScheduledValues(now);
      this.out.gain.setTargetAtTime(away ? 0 : LEVEL, now, away ? 0.18 : 1.2);
    }
    if (away) return;
    if (this.scene?.id !== mapId) {
      this.scene?.stop(now);
      this.scene = new Scene(this.ctx, this.out, mapId);
    }
    this.scene.update(now, t, at, charge, air, awake);
  }
}

function loop(ctx: BaseAudioContext, buffer: AudioBuffer) {
  const s = ctx.createBufferSource();
  s.buffer = buffer;
  s.loop = true;
  s.start(0, Math.random() * buffer.duration);
  return s;
}

const panned = (ctx: BaseAudioContext, pan: number) => { const p = ctx.createStereoPanner(); p.pan.value = pan; return p; };

/** Everything sounding on one map. */
class Scene {
  private out: GainNode;
  private bed: Bed;
  private layers: Drift[] = [];
  private clocks: { e: Event; at: number }[];
  private takes = new Map<Grain, AudioBuffer[]>();
  private woven = new Map<Texture, AudioBuffer>();
  private near = new Map<Source, Machine>();
  private portal: Portal | null = null;
  private over = false;
  private at: Listener = { x: 0, z: 0 };
  private seed = Math.random() * 900; // so each visit has its own weather

  constructor(private ctx: BaseAudioContext, into: AudioNode, readonly id: string) {
    this.bed = bedFor(id);
    this.out = ctx.createGain();
    this.out.connect(into);
    this.clocks = this.bed.events.map((e) => ({ e, at: ctx.currentTime + between(e.every) * 0.6 }));
    void this.prepare().catch((e) => console.warn('Some ambient sounds could not be made', e));
  }

  /** One thing at a time: the air first, then single sounds, one take of each before the second of any. */
  private async prepare() {
    const { ctx, bed } = this, voices = [...new Set(SOURCES.map((s) => s.kind))].flatMap((k) => VOICES[k] ?? []);
    for (const l of [...bed.layers, ...(bed.space === 'cave' ? [] : RAIN)]) {
      const b = await texture(ctx, l.of);
      if (this.over) return;
      this.layers.push(new Drift(ctx, this.out, l, b));
    }
    const hiss = await texture(ctx, 'pink');
    if (this.over) return;
    this.portal = new Portal(ctx, this.out, hiss);
    for (const v of voices) if (v.air) this.woven.set(v.air.of, await texture(ctx, v.air.of));
    for (let i = 0; i < TAKES; i++) for (const n of new Set<Grain>(['wings', ...bed.events.map((e) => e.play), ...voices.flatMap((v) => v.now?.play ?? [])])) {
      if (this.over) return;
      const b = await grain(ctx, n, bed.space);
      this.takes.set(n, [...(this.takes.get(n) ?? []), b]);
    }
    this.ready = true;
  }

  /** True once every single sound has all its takes. */
  ready = false;

  /** A flock takes to the air: each bird a moment after the last. More than six blur together anyway. */
  takeoff(x: number, z: number, n: number) {
    const { near, pan } = hear(this.at, x, z, 16);
    if (near <= 0) return;
    for (let i = 0; i < Math.min(n, 6); i++) this.play('wings', this.out, between([-23, -18]) + 20 * Math.log10(near), Math.max(-1, Math.min(1, pan + between([-0.25, 0.25]))), between([0.85, 1.2]), i * between([0.03, 0.12]));
  }

  update(now: number, t: number, at: Listener, charge: number, air: Air, awake: number) {
    this.at = { x: at.x, z: at.z };
    const rim = smooth(7, 0.5, edgeDist(at.x, at.z)), w = (s: number) => Math.min(1, gust(s + this.seed) * (1 - air.gust * 0.6) + air.gust * 0.6);
    for (const l of this.layers) l.update(now, t + this.seed, rim, w, air);
    this.portal?.update(now, t, at, charge, awake);
    for (const c of this.clocks) {
      if (now < c.at || (c.e.windy && w(t) < 0.45)) continue;
      c.at = now + between(c.e.every);
      const { e } = c;
      this.play(e.play, this.out, between(e.db), Math.random() * 1.5 - 0.75, e.notes ? e.notes[Math.floor(Math.random() * e.notes.length)] : between(e.speed ?? [1, 1]));
    }
    this.machines(now, t, at);
  }

  private machines(now: number, t: number, at: Listener) {
    const far = (s: Source) => Math.hypot(s.x - at.x, s.z - at.z);
    const close = SOURCES.filter((s) => VOICES[s.kind] && (!VOICES[s.kind].air || this.woven.has(VOICES[s.kind].air!.of)) && far(s) < VOICES[s.kind].range).sort((a, b) => far(a) - far(b)).slice(0, NEAREST);
    for (const [s, m] of this.near) if (!close.includes(s)) { m.stop(now); this.near.delete(s); }
    for (const s of close) {
      let m = this.near.get(s);
      if (!m) this.near.set(s, (m = new Machine(this.ctx, this.out, VOICES[s.kind], s, this.woven)));
      m.update(now, t, at, (g, into, db) => this.play(g, into, db, 0, between([0.8, 1.2])));
    }
  }

  private play(name: Grain, into: AudioNode, db: number, pan: number, speed: number, wait = 0) {
    const list = this.takes.get(name);
    if (!list?.length) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = panned(this.ctx, pan);
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.playbackRate.value = speed;
    g.gain.value = gainOf(db) * 2; // takes peak at 0.5, so db is the peak heard
    s.connect(g).connect(p).connect(into);
    s.onended = () => p.disconnect();
    s.start(this.ctx.currentTime + wait);
  }

  stop(now: number) {
    this.over = true;
    this.out.gain.setTargetAtTime(0, now, 0.3);
    for (const l of this.layers) l.stop(now + 2);
    if (this.layers[0]) this.layers[0].whenDone(() => this.out.disconnect());
    else this.out.disconnect();
    for (const m of this.near.values()) m.stop(now);
    this.portal?.stop(now + 2);
  }
}

/** One texture on each side. A gust reaches the right first, then the left, so the wind crosses the screen. */
class Drift {
  private sides: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode; lag: number }[];
  private drift = Math.random() * 500;
  constructor(ctx: BaseAudioContext, into: AudioNode, private l: Layer, buffer: AudioBuffer) {
    this.sides = [0.75, -0.75].map((pan, i) => {
      const src = loop(ctx, buffer), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = l.pass; f.Q.value = l.q ?? 0.7; f.frequency.value = l.hz[0]; g.gain.value = 0;
      src.connect(f).connect(g).connect(panned(ctx, pan)).connect(into);
      return { src, f, g, lag: i * 0.8 };
    });
  }
  update(now: number, t: number, rim: number, wind: (t: number) => number, air: Air) {
    const { l } = this;
    for (const s of this.sides) {
      const k = l.by === 'rain' ? Math.sqrt(air.rain) : l.by === 'night' ? Math.sqrt(air.night * (1 - air.rain)) : l.swell ? smooth(0.15, 0.85, noise2((t - s.lag) / l.swell * 2, this.drift, 95)) : wind(t - s.lag);
      s.f.frequency.setTargetAtTime(mix(l.hz[0], l.hz[1], k), now, 0.25);
      s.g.gain.setTargetAtTime(gainOf(mix(l.db[0], l.db[1], k) + (l.rim ? mix(l.rim[0], l.rim[1], rim) : 0)), now, 0.25);
    }
  }
  whenDone(f: () => void) { this.sides[0].src.onended = f; }
  stop(at: number) { for (const s of this.sides) s.src.stop(at); }
}

/** Louder and clearer with nearness, and on the side of the screen where it stands. */
function hear(at: Listener, x: number, z: number, range: number) {
  const dx = x - at.x, d = Math.hypot(dx, z - at.z);
  return { near: Math.max(0, 1 - d / range) ** 1.6, pan: Math.max(-0.7, Math.min(0.7, dx / 9)) };
}

class Machine {
  private g: GainNode;
  private f: BiquadFilterNode;
  private p: StereoPannerNode;
  private parts: AudioScheduledSourceNode[] = [];
  private seed: number;
  private at: number;
  constructor(ctx: BaseAudioContext, into: AudioNode, private v: Voice, private s: Source, woven: Map<Texture, AudioBuffer>) {
    this.seed = Math.abs(Math.sin(s.x * 12.9 + s.z * 78.2));
    this.at = ctx.currentTime + (v.now ? between(v.now.every) * 0.5 : 0);
    this.g = ctx.createGain(); this.f = ctx.createBiquadFilter(); this.p = panned(ctx, 0);
    this.g.gain.value = 0; this.f.type = 'lowpass'; this.f.frequency.value = v.dull;
    this.f.connect(this.g).connect(this.p).connect(into);
    const part = (src: AudioScheduledSourceNode, level: number, through?: AudioNode) => {
      const g = ctx.createGain();
      g.gain.value = level;
      (through ? src.connect(through) : src).connect(g).connect(this.f);
      this.parts.push(src);
    };
    for (const [hz, level, type] of v.tones) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.start(); part(o, level); }
    if (v.air) {
      const b = ctx.createBiquadFilter();
      b.type = v.air.pass; b.frequency.value = v.air.hz; b.Q.value = v.air.q ?? 0.7;
      part(loop(ctx, woven.get(v.air.of)!), v.air.level, b);
    }
  }
  update(now: number, t: number, at: Listener, play: (g: Grain, into: AudioNode, db: number) => void) {
    const { v } = this, { near, pan } = hear(at, this.s.x, this.s.z, v.range);
    this.g.gain.setTargetAtTime(gainOf(v.db) * near * v.life(t, this.seed), now, 0.07);
    this.f.frequency.setTargetAtTime(v.dull * (0.5 + 0.5 * near), now, 0.2);
    this.p.pan.setTargetAtTime(pan, now, 0.1);
    if (v.now && now >= this.at) { this.at = now + between(v.now.every); play(v.now.play, this.p, between(v.now.db) + 20 * Math.log10(near + 0.02)); }
  }
  stop(now: number) {
    this.g.gain.setTargetAtTime(0, now, 0.2);
    for (const s of this.parts) s.stop(now + 1.5);
    if (this.parts[0]) this.parts[0].onended = () => this.p.disconnect();
  }
}

/** The teleporter: a warm open fifth that swells with each ring of light it sends out, and climbs as it gathers for a jump. */
class Portal {
  private g: GainNode;
  private f: BiquadFilterNode;
  private p: StereoPannerNode;
  private air: GainNode;
  private oscs: OscillatorNode[];
  private hiss: AudioBufferSourceNode;
  constructor(ctx: BaseAudioContext, into: AudioNode, hiss: AudioBuffer) {
    this.g = ctx.createGain(); this.f = ctx.createBiquadFilter(); this.p = panned(ctx, 0); this.air = ctx.createGain();
    this.g.gain.value = 0; this.air.gain.value = 0;
    this.f.type = 'lowpass'; this.f.frequency.value = 400; this.f.Q.value = 0.8;
    this.f.connect(this.g).connect(this.p).connect(into);
    this.oscs = ([[73.42, 0.45, 'triangle'], [110, 0.35, 'triangle'], [146.83, 0.35, 'sawtooth'], [147.2, 0.30, 'sawtooth'], [220.3, 0.20, 'triangle'], [293.9, 0.12, 'triangle'], [587.8, 0.05, 'sine']] as const).map(([hz, level, type]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = hz; g.gain.value = level;
      o.connect(g).connect(this.f);
      o.start();
      return o;
    });
    const b = ctx.createBiquadFilter();
    b.type = 'bandpass'; b.frequency.value = 2350; b.Q.value = 3;
    this.hiss = loop(ctx, hiss);
    this.hiss.connect(b).connect(this.air).connect(this.g);
  }
  update(now: number, t: number, at: Listener, charge: number, awake: number) {
    const { near, pan } = hear(at, TELEPORTER[0], TELEPORTER[1], 15), c = charge * charge;
    const ring = (t * 0.42 + charge * 2) % 1, pulse = Math.min(1, ring * 8) * (1 - ring) ** 1.4; // same beat as the rings drawn in fx.ts
    this.g.gain.setTargetAtTime(gainOf(-25 + c * 9) * near * (0.25 + 0.75 * awake) * (0.62 + 0.38 * pulse), now, 0.08);
    this.f.frequency.setTargetAtTime(260 + 420 * near + 260 * pulse * near + 2600 * c, now, 0.1);
    this.air.gain.setTargetAtTime(0.5 + 1.2 * pulse + 6 * c, now, 0.1);
    this.p.pan.setTargetAtTime(pan, now, 0.1);
    for (const o of this.oscs) o.detune.setTargetAtTime(c * 700, now, 0.1); // up a fifth
  }
  stop(at: number) { for (const o of this.oscs) o.stop(at); this.hiss.stop(at); }
}
