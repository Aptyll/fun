import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import type { Pipeline } from '../render/pipeline';
import { Balance, BREAK } from '../game/balance';
import type { Combat, Fighter, Hit } from '../game/combat';
import type { Surface } from '../world/combatfx';
import { damp, wrap } from '../game/ease';
import { floorAt } from '../game/ground';
import type { Health } from '../game/health';
import type { Hero } from '../hero/hero';
import type { Script } from '../scenes/stage';
import type { BossBar } from '../ui/bossbar';
import type { Assets } from '../world/assets';
import type { CombatFx, Rarity } from '../world/combatfx';
import type { Telegraph, Telegraphs, Warning } from '../world/telegraph';
import { type BossMoment, tellBoss } from './events';
import { type Clip, mix, type Pose, sample } from './keys';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export { damp };

/** What a fight needs from the game around it. */
export interface Stage { A: Assets; pipe: Pipeline; scene: THREE.Object3D; /** Effects drawn after the mist. */ glow: THREE.Object3D; hero: Hero; fight: Combat; fx: CombatFx; warnings: Telegraphs;
  /** Makes and stores all rewards at once, and gives one throw to the ground for each. */ owe: (rarities: Rarity[], level: number) => ((from: THREE.Vector3, at: THREE.Vector3) => void)[];
  /** How much tougher everything is here than on the first walk along the road. */ times: () => { health: number; harm: number };
  /** The way is free: now, or already when the hero comes back. */ opened: (boss: string) => void;
  /** Plays a scene the first time it is asked for. False when it was seen before, or none can play now. */ perform?: (id: string, script: Script) => boolean }

/** The ground a boss keeps to. */
export interface Ring { x: number; z: number; r: number }

export interface Act<C extends string> { name: C; t: number; speed: number; end: number; cues: [number, () => void][];
  /** Keeps turning towards the hero until this moment of the clip. */ aim: number; follow?: () => void; then?: () => void }

const OPENED = new THREE.Color(1.6, 0.9, 0.2);
/** Seconds the ground glows before a ring leaves it. */
const GLOW = 0.5;

/**
 * What every boss shares: standing, turning and walking on its own ground, playing moves with timed cues, warning before a blow and dealing it,
 * and a fight in parts that no single blow can skip. What it does and when is up to each boss.
 */
export abstract class Boss<C extends string = string> implements Fighter {
  readonly side = 'enemy'; readonly weight = Infinity;
  /** It hands out its own rewards, so nothing random drops as well. */ readonly noLoot = true;
  slowed = 0;
  abstract readonly kind: string; abstract readonly radius: number; abstract readonly height: number;
  abstract readonly health: Health;
  abstract readonly pos: THREE.Vector3;
  abstract heading: number;
  abstract state: string;
  abstract get surface(): Surface;
  abstract get armour(): number;
  abstract get fighting(): boolean;
  /** Blows wear it down like any big enemy. When it breaks, `topple` runs. */
  readonly balance = new Balance(BREAK.boss, BREAK.bossPace);
  /** Helpless already, for whatever reason: blows don't wear its balance then, or one opening would lead straight to the next. */
  protected abstract get helpless(): boolean;
  /** Its shell is shut: blows slide off and move nothing. */
  protected get shell() { return false; }
  /** Falls out of whatever it was doing and stands open for `balance.opens` seconds. */
  protected abstract topple(): void;
  get winding() { return this.state === 'move' && !this.helpless; }
  /** 0, 1 or 2: which part of the fight. */
  part = 0;
  protected abstract readonly clips: Record<C, Clip>;
  protected abstract readonly ring: Ring;
  /** Shares of health at which the next part begins. */
  protected abstract readonly parts: number[];
  /** Where a pose keeps the metres it lunges. */
  protected abstract readonly travelAt: number;
  protected abstract readonly bar: BossBar;

  protected abstract pose: Pose; protected abstract from: Pose; protected abstract want: Pose;
  protected fade = 1; protected fadeFor = 0.2;
  /** Scenes around its fight, by name. tools/scene.mjs plays them too. */
  readonly scenes: Record<string, () => Script> = {};
  protected act: Act<C> | null = null;
  protected travelled = 0;
  protected vel = V();
  protected live: Telegraph[] = [];
  protected waves: { warn: Telegraph; done: boolean }[] = [];
  protected later: { t: number; run: () => void }[] = [];
  protected time = 0;

  constructor(protected s: Stage) {}

  abstract hurt(hit: Hit): void;
  abstract update(dt: number, t: number): void;
  abstract dispose(): void;

  /** On later walks along the road it has more health and hits harder. */
  toughen(health: number, harm: number) { this.health.resize(this.health.max * health); this.harm = harm; }
  private harm = 1;

  /** One blow never skips a part of the fight. */
  limit(damage: number) {
    const most = this.part < this.parts.length ? this.health.current - this.health.max * this.parts[this.part] + 1 : Infinity;
    return Math.min(damage, Math.max(1, most) * (100 + this.armour) / 100);
  }

  /** Every frame: when it can be broken, and finding its feet again. */
  protected poise(dt: number) {
    const { balance: b, state } = this;
    if (state === 'asleep' || state === 'leave' || state === 'calm') b.reset();
    else if (state === 'shift') b.stand();
    b.firm = state !== 'ready' && state !== 'move';
    b.takes = this.helpless || this.shell ? 0 : 1;
    b.update(dt);
    if (this.fighting && this.helpless && (this.motes += dt * 34) > 1) { // gold sparks rise from it as long as it is helpless: strike now
      this.motes %= 1;
      const a = Math.random() * 6.283, r = this.radius * (0.8 + Math.random() * 0.5);
      this.s.fx.mote(V(this.pos.x + Math.sin(a) * r, this.pos.y + 0.3 + Math.random() * this.height * 0.7, this.pos.z + Math.cos(a) * r), V(Math.sin(a) * 0.4, 1.6, Math.cos(a) * 0.4), OPENED);
    }
  }
  private motes = 0;

  /** Metres from the hero to a point. */
  protected near(p: { x: number; z: number }) { return Math.hypot(p.x - this.s.hero.pos.x, p.z - this.s.hero.pos.z); }
  protected tell(what: BossMoment, move?: string, at?: THREE.Vector3) { tellBoss(what, { boss: this.kind, phase: this.part + 1, move, at }); }

  protected ease(seconds: number) { this.from.set(this.pose); this.fade = 0; this.fadeFor = seconds; }

  protected play(name: C, o: Partial<Omit<Act<C>, 'name' | 't'>> = {}, fade = 0.16) {
    this.ease(fade);
    this.travelled = 0;
    this.act = { name, t: 0, speed: 1, end: this.clips[name].length, aim: 0, ...o, cues: [...(o.cues ?? [])].sort((a, b) => a[0] - b[0]) };
  }

  /** Moves the current act on by a frame and writes its pose into `want`. Returns the act if it just ended. */
  protected advance(dt: number, a: Act<C>) {
    const { want, travelAt } = this;
    if (a.t < a.aim) this.turn(dt, this.s.hero.pos, 2.6);
    a.t += dt * a.speed;
    sample(this.clips[a.name], a.t, want);
    const step = want[travelAt] - this.travelled;
    this.travelled = want[travelAt];
    this.shiftBy(Math.sin(this.heading) * step, Math.cos(this.heading) * step);
    a.follow?.();
    while (a.cues.length && a.t >= a.cues[0][0]) a.cues.shift()![1]();
    if (a !== this.act || a.t < a.end) return null;
    this.act = null;
    return a;
  }

  /** Eases the pose shown towards `want`. */
  protected settlePose(dt: number) {
    if (this.fade >= 1) { this.pose.set(this.want); return; }
    this.fade = Math.min(1, this.fade + dt / this.fadeFor);
    mix(this.pose, this.from, this.want, this.fade * this.fade * (3 - 2 * this.fade));
  }

  protected after(seconds: number, run: () => void) { this.later.push({ t: this.time + seconds, run }); }
  protected runLater(t: number) { for (const l of this.later.filter((l) => l.t <= t)) { const i = this.later.indexOf(l); if (i < 0) continue; this.later.splice(i, 1); l.run(); } }

  /** A point given in its own axes: `side` to its left, `ahead` in front. */
  protected at(side: number, ahead: number) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading), p = V(this.pos.x + c * side + s * ahead, 0, this.pos.z - s * side + c * ahead);
    return p.setY(floorAt(p.x, p.z));
  }

  protected warn(size: Warning, at: THREE.Vector3, seconds: number, heading = this.heading) {
    const w = this.s.warnings.start(size, at, heading, seconds);
    this.live.push(w);
    return w;
  }

  protected blow(kind: string, damage: number, push: number, power: number) {
    const { hero, fight } = this.s, most = (DIFFICULTY.most * hero.health.max * (100 + (hero.armour ?? 0))) / 100;
    return fight.strike(hero, { from: this, kind, damage: Math.min(most, damage * DIFFICULTY.bossHarm * this.harm), push, power });
  }

  /** Colour of what it kicks up, where that is not stone dust. */
  protected readonly dust?: THREE.Color;

  /** The ground takes the blow whether or not the hero does. */
  protected thud(at: THREE.Vector3, reach: number, power: number) {
    const { fx } = this.s;
    fx.billow(at, reach, Math.round(8 + reach * 5), this.dust);
    fx.impact(at.clone().setY(at.y + 0.25), { dir: V(0, 1, 0), surface: 'stone', power, floor: at.y });
    fx.jolt(V(0, -2.4 * power, 0.8 * power));
  }

  /** A band of light that runs along the ground, `wait` seconds from now. Roll through it. The ground glows where it will start, or it would surprise a hero in sword range. */
  protected ripple(wait: number, from: THREE.Vector3, radius: number, seconds: number) {
    this.after(wait - GLOW, () => {
      if (!this.fighting) return;
      const at = from.clone(); // the ring keeps to the place that glowed, even if the machine walks on
      this.warn({ shape: 'circle', radius: 1.7 }, at, GLOW);
      this.after(GLOW, () => {
        if (!this.fighting) return;
        this.waves.push({ warn: this.warn({ shape: 'wave', radius, width: 0.85 }, at, seconds), done: false });
        this.tell('blow', 'wave', at);
      });
    });
  }

  /** Lets running rings hit, and forgets warnings that are over. */
  protected spread(damage: number) {
    this.waves = this.waves.filter((w) => {
      if (!w.done && w.warn.covers(this.s.hero.pos, 0.15)) { w.done = true; this.blow('wave', damage, 5, 1.45); }
      return w.warn.progress < 1;
    });
    if (this.live.length) this.live = this.live.filter((w) => w.progress < 1);
  }

  private falls = 0; private wakes = 0; private counted = false;
  /** What it says when it wakes without a scene: `start` to a new hero, one of `again` to one who fell here before. */
  protected greeting(l: { start: string; again: string[] }) { this.counted = false; return this.falls ? l.again[this.wakes++ % l.again.length] : l.start; }
  /** Call every frame of a fight. When the hero falls it says the next of `lines`, and stays with the last. */
  protected remark(lines: string[]) {
    if (!this.s.hero.health.dead || this.counted) return;
    this.counted = true;
    this.bar.say(lines[Math.min(this.falls++, lines.length - 1)], this.time, 5);
  }

  private waiting: { text: string; until: number } | null = null;
  /** Says something in the fight, once no blow is being warned of. What had to wait too long is left unsaid. */
  protected speak(text: string) { this.waiting = { text, until: this.time + 7 }; }
  /** Call every frame. */
  protected voice() {
    const w = this.waiting;
    if (!w || (this.live.length && this.time < w.until)) return;
    this.waiting = null;
    if (this.time < w.until) this.bar.say(w.text, this.time);
  }

  /** Drops everything that was about to happen. */
  protected calmDown() {
    this.waiting = null;
    for (const w of this.live) w.cancel();
    this.live = []; this.waves = []; this.later = [];
  }

  protected turn(dt: number, to: { x: number; z: number }, rate: number) {
    const d = wrap(Math.atan2(to.x - this.pos.x, to.z - this.pos.z) - this.heading), most = rate * dt;
    this.heading += THREE.MathUtils.clamp(d * Math.min(1, dt * 7), -most, most);
    return d;
  }

  protected walk(dt: number, to: { x: number; z: number } | null, speed: number) {
    const v = V();
    if (to) v.set(to.x - this.pos.x, 0, to.z - this.pos.z).normalize().multiplyScalar(speed * (1 - this.slowed));
    this.vel.x = damp(this.vel.x, v.x, 5, dt); this.vel.z = damp(this.vel.z, v.z, 5, dt);
    this.shiftBy(this.vel.x * dt, this.vel.z * dt);
  }

  protected shiftBy(x: number, z: number) {
    this.pos.x += x; this.pos.z += z;
    const { ring } = this, dx = this.pos.x - ring.x, dz = this.pos.z - ring.z, d = Math.hypot(dx, dz), most = ring.r - 0.6;
    if (d > most && this.state !== 'calm') { this.pos.x = ring.x + (dx / d) * most; this.pos.z = ring.z + (dz / d) * most; }
  }

  /** How far the camera should lean towards it, so both stay in the picture. */
  lean(out: THREE.Vector3) {
    out.set(0, 0, 0);
    if (this.fighting) out.subVectors(this.pos, this.s.hero.pos).setY(0).multiplyScalar(0.22).clampLength(0, 2.4);
    return out;
  }
}
