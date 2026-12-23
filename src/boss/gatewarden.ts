import * as THREE from 'three';
import type { Combat, Fighter, Hit } from '../game/combat';
import { floorAt } from '../game/ground';
import { Health } from '../game/health';
import type { Hero } from '../hero/hero';
import { BossBar } from '../ui/bossbar';
import { type Assets, kit } from '../world/assets';
import type { CombatFx, Rarity } from '../world/combatfx';
import { url } from '../world/files';
import { BLOCKERS, edgeDist } from '../world/layout';
import type { Telegraph, Telegraphs, Warning } from '../world/telegraph';
import { Body, GOLD, type Joints, PINK, wrap } from './body';
import { found } from '../props/found';
import { tellBoss } from './events';
import { AT, blank, BLOW, CALM, type ClipName, CLIPS, GUARD, mix, type Pose, RAM, REST, sample, SLEEP } from './poses';
import { ARMOUR, DAMAGE, HEALTH, LINES, MERCY, type MoveName, NAME, PARTS, PLACE, PLAN, WORN } from './tuning';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = Math.random;
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const { arena, home, gate } = PLACE;
const STEAM = new THREE.Color(0.52, 0.45, 0.47);
const SHED = [[], ['stoneShoulderL', 'stoneShoulderR', 'stoneChestL', 'stoneChestR'], ['stoneThighL', 'stoneThighR', 'stoneBackL', 'stoneBackR']];
const PIER = ['stoneBack', 'stoneChest', 'stoneShoulder', 'stoneThigh']; // bottom to top

/** What the fight needs from the game around it. */
export interface Stage { A: Assets; scene: THREE.Scene; hero: Hero; fight: Combat; fx: CombatFx; warnings: Telegraphs;
  /** Throws one reward from the machine to the ground. */ reward: (from: THREE.Vector3, at: THREE.Vector3, rarity: Rarity) => unknown;
  /** The way is free: now, or already when the hero comes back. */ opened: () => void;
  /** Prepares shaders for whatever just joined the scene. */ warm: () => Promise<void> }

type State = 'asleep' | 'wake' | 'ready' | 'move' | 'run' | 'shift' | 'leave' | 'calm';
interface Act { name: ClipName; t: number; speed: number; end: number; cues: [number, () => void][];
  /** Keeps turning towards the hero until this moment of the clip. */ aim: number; follow?: () => void; then?: () => void }
interface Rock { mesh: THREE.Mesh; to: THREE.Vector3; from: THREE.Vector3; t: number; time: number; warn?: Telegraph; state: 'free' | 'held' | 'air' | 'down'; keep: boolean; block: { x: number; z: number; r: number } }

/** Seconds the ground glows before a ring leaves it. */
const GLOW = 0.5;

/** Beaten once, it keeps the gate open for good: saved with the other finds. */
const FREED = 'boss/gatewarden';

/** The first boss. Tuning is in tuning.ts, poses in poses.ts, the machine's body in body.ts. */
export class Gatewarden implements Fighter {
  readonly side = 'enemy'; readonly kind = 'gatewarden'; readonly weight = Infinity; readonly radius = 1.2; readonly height = 4.4;
  /** It hands out its own rewards, so nothing random drops as well. */ readonly noLoot = true;
  readonly pos = V(home.x, 0, home.z);
  readonly health = new Health(HEALTH);
  heading = home.heading;
  /** 0, 1 or 2: which of the three parts of the fight. */
  part = 0;
  state: State = 'asleep';
  private body: Body;
  private bar = new BossBar(NAME, this.health, PARTS);
  private pose: Pose = SLEEP.slice(); private from: Pose = SLEEP.slice(); private want: Pose = blank();
  private fade = 1; private fadeFor = 0.2;
  private act: Act | null = null;
  private travelled = 0;
  private vel = V();
  private rest = 0; private closing = 0; private hugged = 0; private away = 0; private lastMove = ''; private again = 0;
  private lane: Telegraph | null = null; private struck = false; private ran = 0;
  private live: Telegraph[] = [];
  private waves: { warn: Telegraph; done: boolean }[] = [];
  private later: { t: number; run: () => void }[] = [];
  private rocks: Rock[] = [];
  private stones = new Map<string, { x: number; z: number; r: number }>();
  private look: [number, number] = [0, 0];
  private time = 0; private shake = 0; private steam = 0; private wary = false;
  private worn = 0; // share of HEALTH it has lost for good
  private spot: { x: number; z: number; heading: number } | null = null;
  private gone = false;

  private constructor(private s: Stage, body: Body) {
    this.body = body;
    s.scene.add(body.mesh);
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(s.A.stone.geo[['block0', 'block3', 'rock2'][i % 3]], s.A.stone.mat);
      mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false;
      s.scene.add(mesh);
      this.rocks.push({ mesh, to: V(), from: V(), t: 0, time: 1, state: 'free', keep: false, block: { x: 0, z: 0, r: 0.6 } });
    }
    body.onStep = (at) => { s.fx.billow(at, 0.9, 6); if (this.state === 'run' || this.near(at) < 9) s.fx.jolt(V(0, -0.5, 0)); this.tell('blow', 'step', at); };
    this.pos.y = floorAt(this.pos.x, this.pos.z);
    body.plant(this.pos, this.heading);
    body.solve(this.pose, this.pos, this.heading, [0, 0], 0, 0);
    if (found.has(FREED)) this.stand(); else s.fight.add(this);
  }

  /** Downloads the machine and puts it at its post. */
  static async arrive(stage: Stage) {
    const [k, j] = await Promise.all([
      kit('gatewarden', { hero: true, rim: 0.4, color: 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.3)); diffuseColor.rgb *= 1.0 - 0.9*texture2D(emissiveMap, vEmissiveMapUv).r;' }), // the lamp's own colour only, no white paint under it
      fetch(url('models/gatewarden.json')).then((r) => r.json() as Promise<Joints>),
    ]);
    return new Gatewarden(stage, new Body(k, j));
  }

  // ------------------------------------------------------------ as a fighter

  get surface() { return this.part === 0 ? 'stone' as const : 'metal' as const; }
  /** Its furnace stands open: the moment to strike. */
  get open() { return this.pose[AT.doors] > 0.6 && (this.state === 'move'); }
  get armour() { return this.open ? ARMOUR.open : this.part === 0 ? ARMOUR.stone : ARMOUR.bare; }
  get safe() { return this.state === 'shift' || this.state === 'leave'; }
  get fighting() { return this.state !== 'asleep' && this.state !== 'leave' && this.state !== 'calm'; }

  hurt(hit: Hit) {
    this.body.glow.flash = this.open ? 1 : 0.6;
    this.shake = Math.max(this.shake, 0.5);
    if (hit.fatal) return this.soften();
    if (this.state === 'asleep') return this.wake();
    if (this.part < PARTS.length && this.health.ratio <= PARTS[this.part]) this.shift();
  }

  /** One blow never skips a part of the fight. */
  limit(damage: number) {
    const most = this.part < PARTS.length ? this.health.current - this.health.max * PARTS[this.part] + 1 : Infinity;
    return Math.min(damage, Math.max(1, most) * (100 + this.armour) / 100);
  }

  /** Metres from the hero to a point. */
  private near(p: { x: number; z: number }) { return Math.hypot(p.x - this.s.hero.pos.x, p.z - this.s.hero.pos.z); }
  private tell(what: 'start' | 'phase' | 'calm' | 'end' | 'reset' | 'warn' | 'blow', move?: string, at?: THREE.Vector3) { tellBoss(what, { boss: this.kind, phase: this.part + 1, move, at }); }

  // ------------------------------------------------------------ moves

  private ease(seconds: number) { this.from.set(this.pose); this.fade = 0; this.fadeFor = seconds; }

  private play(name: ClipName, o: Partial<Omit<Act, 'name' | 't'>> = {}, fade = 0.16) {
    this.ease(fade);
    this.travelled = 0;
    this.act = { name, t: 0, speed: 1, end: CLIPS[name].length, aim: 0, ...o, cues: [...(o.cues ?? [])].sort((a, b) => a[0] - b[0]) };
  }

  /** A point given in its own axes: `side` to its left, `ahead` in front. */
  private at(side: number, ahead: number) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading), p = V(this.pos.x + c * side + s * ahead, 0, this.pos.z - s * side + c * ahead);
    return p.setY(floorAt(p.x, p.z));
  }

  private warn(size: Warning, at: THREE.Vector3, seconds: number) {
    const w = this.s.warnings.start(size, at, this.heading, seconds);
    this.live.push(w);
    return w;
  }

  private strike(kind: keyof typeof DAMAGE, push: number, power: number) {
    return this.s.fight.strike(this.s.hero, { from: this, kind, damage: DAMAGE[kind], push, power });
  }

  /** The ground takes the blow whether or not the hero does. */
  private thud(at: THREE.Vector3, reach: number, power: number) {
    const { fx } = this.s;
    fx.billow(at, reach, Math.round(8 + reach * 5));
    fx.impact(at.clone().setY(at.y + 0.25), { dir: V(0, 1, 0), surface: 'stone', power, floor: at.y });
    fx.jolt(V(0, -2.4 * power, 0.8 * power));
  }

  private slam() {
    const speed = PLAN[this.part].speed, w = this.warn({ shape: 'circle', radius: 2.45 }, this.at(-0.25, 3.6), BLOW.slam / speed);
    this.play('slam', {
      speed, aim: 0.72, end: [2.75, 2.5, 1.95][this.part],
      follow: () => { w.at.copy(this.at(-0.25, 3.6 - this.travelled)); },
      cues: [[BLOW.slam, () => {
        this.thud(w.at, 2.4, 1.9); this.tell('blow', 'slam', w.at);
        if (w.covers(this.s.hero.pos, 0.2)) this.strike('slam', 9, 1.8);
        if (this.part === 2) this.ripple(0.6, w.at, 6.5, 1.15);
      }]],
    });
  }

  private sweep() {
    const speed = PLAN[this.part].speed, w = this.warn({ shape: 'fan', radius: 4.4, arc: 1.4 }, this.at(0, 0.5), BLOW.sweep / speed);
    this.play('sweep', {
      speed, aim: 0.6, end: 1.7, follow: () => { w.at.copy(this.at(0, 0.5 - this.travelled * 0.6)); w.heading = this.heading; },
      cues: [[BLOW.sweep, () => {
        this.s.fx.billow(this.at(0.6, 3), 1.8, 14); this.s.fx.jolt(V(1.6, 0, 0)); this.tell('blow', 'sweep', this.at(0, 3));
        if (w.covers(this.s.hero.pos, 0.2)) this.strike('sweep', 11, 1.5);
      }]],
    });
  }

  private toss() {
    const speed = PLAN[this.part].speed, count = 3 + this.part, { hero } = this.s, held = this.rocks.find((r) => r.state === 'free');
    this.play('toss', {
      speed, aim: 1.1, end: 1.7,
      cues: [
        [0.56, () => { if (held) { held.state = 'held'; held.mesh.visible = true; } this.s.fx.billow(this.at(1.1, 2.2), 0.9, 8); }],
        [0.75, () => {
          const lead = (BLOW.toss - 0.75) / speed;
          for (let i = 0; i < count; i++) {
            const flight = 0.8 + i * 0.2, to = V();
            if (i === 0) to.copy(hero.pos).addScaledVector(hero.vel, 0.45);
            else for (let k = 0; k < 12; k++) {
              const a = rnd() * 6.283, d = 2.2 + rnd() * 3.6;
              to.set(hero.pos.x + Math.cos(a) * d, 0, hero.pos.z + Math.sin(a) * d);
              if (Math.hypot(to.x - arena.x, to.z - arena.z) < arena.r && Math.hypot(to.x - this.pos.x, to.z - this.pos.z) > 2.6) break;
            }
            to.y = floorAt(to.x, to.z);
            const w = this.warn({ shape: 'circle', radius: 1.35 }, to, lead + flight);
            this.after(lead, () => this.hurl(i === 0 && held ? held : this.rocks.find((r) => r.state === 'free'), to, flight, w, i < 2));
          }
        }],
      ],
    });
  }

  private hurl(r: Rock | undefined, to: THREE.Vector3, time: number, warn: Telegraph, keep: boolean) {
    if (!r || !this.fighting) { warn.cancel(); if (r) this.clearRock(r); return; }
    Object.assign(r, { t: 0, time, warn, keep, state: 'air' });
    r.from.copy(this.body.point('claw', 0, -0.5, 0)); r.to.copy(to); r.mesh.visible = true;
  }

  private stomp(rings: boolean) {
    const speed = PLAN[this.part].speed, w = this.warn({ shape: 'circle', radius: rings ? 2.6 : 3.3 }, this.at(0, 0), BLOW.stomp / speed);
    this.play('stomp', {
      speed, aim: 0.3, end: rings ? 2.0 : 1.7,
      cues: [[BLOW.stomp, () => {
        this.thud(this.at(-1.2, 1.9), 2, 1.6); this.thud(this.at(1.2, 1.9), 2, 1.6); this.tell('blow', 'stomp', this.pos);
        if (w.covers(this.s.hero.pos, 0.2)) this.strike('stomp', 10, 1.6);
        if (rings) for (const wait of [0.65, 1.95, 3.25]) this.ripple(wait, this.pos, 11.5, 1.9);
      }]],
    });
  }

  /** A band of light that runs along the ground, `wait` seconds from now. Roll through it. The ground glows where it will start, or it would surprise a hero in sword range. */
  private ripple(wait: number, from: THREE.Vector3, radius: number, seconds: number) {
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

  private charge() {
    const speed = PLAN[this.part].speed, brace = CLIPS.brace.length;
    const reach = () => { // as far as the yard goes, and never over the edge
      let d = 3;
      for (; d < 15; d += 0.5) { const p = this.at(0, d); if (Math.hypot(p.x - arena.x, p.z - arena.z) > arena.r + 0.4 || edgeDist(p.x, p.z) < 2.6) break; }
      return d;
    };
    const w = this.warn({ shape: 'lane', length: 15, width: 2.9 }, this.at(0, 0), brace / speed), size = w as Telegraph & { size: { length: number } };
    this.lane = w;
    this.play('brace', {
      speed, aim: 0.8, end: brace, follow: () => { w.at.copy(this.at(0, 0)); w.heading = this.heading; size.size.length = reach() + 1.4; },
      then: () => { this.state = 'run'; this.struck = false; this.ran = reach(); this.ease(0.12); this.act = null; this.s.fx.billow(this.at(0, -0.6), 1.6, 14); this.tell('blow', 'charge', this.pos); },
    });
  }

  private run(dt: number) {
    const { hero, fx } = this.s, v = 13.5;
    this.vel.set(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(v);
    this.pos.addScaledVector(this.vel, dt);
    this.ran -= v * dt;
    if (rnd() < dt * 30) fx.billow(this.at((rnd() - 0.5) * 1.6, -0.5), 0.8, 3);
    if (!this.struck && this.near(this.pos) < 1.9 && this.lane!.covers(hero.pos, 0.35)) { this.struck = true; this.strike('charge', 13, 1.9); }
    const nose = this.at(0, 1.3), rock = this.rocks.find((r) => r.state === 'down' && Math.hypot(r.mesh.position.x - nose.x, r.mesh.position.z - nose.z) < 1.5);
    const own = [...this.stones].find(([, b]) => Math.hypot(b.x - nose.x, b.z - nose.z) < 1.3);
    if (rock || own) { // stopped cold by a stone: a long opening, earned by standing in the right place
      const at = rock ? rock.mesh.position.clone() : V(own![1].x, nose.y, own![1].z);
      if (rock) this.shatter(rock); else this.kick(own![0]);
      this.thud(at, 2.6, 2); this.shake = 1; this.tell('blow', 'crash', at);
      this.state = 'move'; this.vel.set(0, 0, 0);
      this.play('dazed', { end: 3.0 }, 0.06);
    } else if (this.ran <= 0) {
      this.state = 'move'; fx.billow(this.at(0, 0.8), 2, 16);
      this.play('skid', {}, 0.1);
    }
  }

  // ------------------------------------------------------------ stones

  private after(seconds: number, run: () => void) { this.later.push({ t: this.time + seconds, run }); }

  private clearRock(r: Rock) {
    r.state = 'free'; r.mesh.visible = false; r.warn = undefined;
    const i = BLOCKERS.indexOf(r.block);
    if (i >= 0) BLOCKERS.splice(i, 1);
  }

  private shatter(r: Rock) {
    const at = r.mesh.position.clone();
    this.clearRock(r);
    for (let i = 0; i < 3; i++) this.s.fx.impact(at.clone().add(V((rnd() - 0.5) * 0.6, 0.3 + i * 0.25, (rnd() - 0.5) * 0.6)), { surface: 'stone', dir: V(rnd() - 0.5, 0.8, rnd() - 0.5), power: 1.2, floor: at.y });
  }

  /** Knocks a piece of its own fallen armour aside. */
  private kick(n: string) {
    this.unblock(n);
    const s = rnd() < 0.5 ? 1 : -1, v = V(Math.sin(this.heading + s * 1.2) * 5, 4, Math.cos(this.heading + s * 1.2) * 5);
    this.body.drop(n, this.keepIn(n, v), () => this.lie(n));
  }

  private unblock(n: string) {
    const b = this.stones.get(n), i = b ? BLOCKERS.indexOf(b) : -1;
    if (i >= 0) BLOCKERS.splice(i, 1);
    this.stones.delete(n);
  }

  /** Turns a throw round when it would carry a stone out of the yard. */
  private keepIn(n: string, v: THREE.Vector3) {
    const p = this.body.point(n), x = p.x + v.x * 0.9 - arena.x, z = p.z + v.z * 0.9 - arena.z;
    if (Math.hypot(x, z) > arena.r - 0.6) { v.x = (arena.x - p.x) * 0.5; v.z = (arena.z - p.z) * 0.5; }
    return v;
  }

  private lie(n: string) {
    const at = this.body.point(n);
    this.s.fx.billow(at.setY(floorAt(at.x, at.z)), 1.1, 8);
    this.tell('blow', 'stone', at);
    this.after(0.5, () => { if (!this.body.loose.has(n) || this.state === 'calm') return; const p = this.body.point(n), b = { x: p.x, z: p.z, r: 0.42 }; this.unblock(n); this.stones.set(n, b); BLOCKERS.push(b); });
  }

  private fly(dt: number) {
    for (const r of this.rocks) {
      if (r.state === 'held') {
        r.mesh.position.copy(this.body.point('claw', 0, -0.85, 0)); r.mesh.quaternion.setFromRotationMatrix(this.body.M.claw);
      } else if (r.state === 'air') {
        r.t += dt;
        const k = Math.min(1, r.t / r.time);
        r.mesh.position.lerpVectors(r.from, r.to, k).y += 4 * k * (1 - k) * (1.6 + r.time * 1.2);
        r.mesh.rotation.set(r.t * 5 * (1 - k), r.t * 3, r.t * 4 * (1 - k));
        if (k < 1) continue;
        this.thud(r.to, 1.3, 1.2); this.tell('blow', 'stone', r.to);
        if (r.warn!.covers(this.s.hero.pos, 0.2)) { this.strike('stone', 6, 1.45); r.keep = false; }
        const down = this.rocks.filter((o) => o.state === 'down').length;
        if (!r.keep || down >= 3) { this.shatter(r); continue; }
        r.state = 'down'; r.mesh.rotation.set(0.08, r.mesh.rotation.y, 0.06); r.mesh.position.y -= 0.12;
        r.block.x = r.to.x; r.block.z = r.to.z;
        BLOCKERS.push(r.block);
      } else if (r.state === 'down' && this.fighting && this.state !== 'run' && Math.hypot(r.to.x - this.pos.x, r.to.z - this.pos.z) < 1.5) this.shatter(r); // it walks through them
    }
    if (this.fighting && this.state !== 'run') for (const [n, b] of [...this.stones]) if (Math.hypot(b.x - this.pos.x, b.z - this.pos.z) < 1.25) this.kick(n);
  }

  // ------------------------------------------------------------ the course of the fight

  private calmDown() {
    for (const w of this.live) w.cancel();
    this.live = []; this.waves = []; this.later = []; this.lane = null;
    for (const r of this.rocks) if (r.state === 'held') this.clearRock(r);
  }

  private wake() {
    this.state = 'wake';
    this.tell('start');
    this.after(1.0, () => { this.bar.show(true); this.bar.say(LINES.start, this.time); });
    this.play('wake', { cues: [[BLOW.pound, () => { this.thud(this.at(-1.85, 1.0), 2.2, 1.7); this.tell('blow', 'pound', this.at(-1.85, 1)); }]], then: () => { this.state = 'ready'; this.rest = 0.3; } });
  }

  /** The next part begins: armour bursts off, and some of the light it had locked away goes to the hero. */
  private shift() {
    this.calmDown();
    this.part++;
    this.state = 'shift';
    this.vel.set(0, 0, 0);
    this.tell('phase');
    if (this.part === 1) this.after(0.5, () => this.bar.say(LINES.phase2, this.time));
    this.play('burst', {
      cues: [[BLOW.burst, () => {
        const { hero, fight, fx } = this.s;
        for (const n of SHED[this.part]) {
          const p = this.body.point(n).sub(this.pos).setY(0).normalize();
          this.body.drop(n, this.keepIn(n, p.multiplyScalar(2.2 + rnd() * 2.2).setY(3.2 + rnd() * 2)), () => this.lie(n));
          fx.impact(this.body.point(n), { surface: 'stone', dir: p.clone().setY(0.4), power: 1.3, floor: this.pos.y });
        }
        this.thud(this.at(0, 0), 3.4, 1.8); this.shake = 1;
        if (this.near(this.pos) < 5) fight.strike(hero, { from: this, kind: 'gust', damage: 0, push: 11, power: 1 });
        hero.health.heal(MERCY);
        for (let i = 0; i < 3; i++) this.after(0.15 + i * 0.12, () => fx.impact(hero.pos.clone().setY(hero.pos.y + 0.6 + i * 0.5), { surface: 'ember', dir: V(0, 1, 0), power: 0.7, floor: hero.pos.y }));
      }]],
      then: () => { this.state = 'ready'; this.rest = 0.35; },
    });
  }

  /** Beaten. The pink goes out, a gold light comes on, and it sets its gate down over the road. */
  private soften() {
    const { fx, reward } = this.s;
    this.calmDown();
    this.state = 'calm';
    this.vel.set(0, 0, 0); this.shake = 1;
    this.tell('calm');
    this.s.opened();
    this.bar.show(false);
    for (const r of this.rocks) if (r.state !== 'free') this.shatter(r);
    for (const n of [...this.stones.keys()]) this.unblock(n);
    this.play('soften', {}, 0.1);
    this.after(1.4, () => this.bar.say(LINES.calm, this.time, 3));
    const drops: Rarity[] = ['legendary', 'rare', 'rare', 'magic', 'magic', 'common'];
    drops.forEach((rarity, i) => this.after(2.3 + i * 0.16, () => {
      const a = this.heading + (i - (drops.length - 1) / 2) * 0.34, d = 3.0 + (i % 2) * 1.1, at = V(this.pos.x + Math.sin(a) * d, 0, this.pos.z + Math.cos(a) * d);
      const off = Math.hypot(at.x - arena.x, at.z - arena.z);
      if (off > arena.r - 0.5) at.set(arena.x + ((at.x - arena.x) / off) * (arena.r - 0.5), 0, arena.z + ((at.z - arena.z) / off) * (arena.r - 0.5));
      if (i === 0) found.add(FREED); // not before the rewards are out
      reward(this.body.point('torso', 0, 0.6, 1.1), at.setY(floorAt(at.x, at.z) + 0.05), rarity);
    }));
    this.after(3.2, () => { this.spot = this.rested; });
    let t = 3.6;
    const set = (n: string, time: number, lift: number) => { const g = this.gatePlace(n); this.after(t, () => this.body.carry(n, g.p, g.q, 0, time, lift, () => { fx.billow(g.p, 0.9, 7); fx.jolt(V(0, n === 'arch3' ? -4 : -0.9, 0)); this.tell('blow', 'stone', g.p); })); };
    for (const n of PIER) for (const s of ['L', 'R']) { set(n + s, 1.0, 1.6); t += 0.2; }
    t += 0.7;
    for (const k of [0, 6, 1, 5, 2, 4]) { set(`arch${k}`, 1.1, 1.0); t += 0.2; }
    t += 0.5;
    set('arch3', 1.3, 1.4);
    this.after(t + 1.9, () => { this.bar.say(LINES.end, this.time, 4.6); this.gateBlocks(); this.tell('end'); });
  }

  /** Where a stone belongs in the finished gate. */
  private gatePlace(n: string) {
    const c = Math.cos(gate.heading), s = Math.sin(gate.heading), ground = floorAt(gate.x, gate.z) - 0.12;
    const tall = (k: string) => { const b = this.body.size(k); return (b.max.y - b.min.y) * 0.94; };
    let x: number, y: number, z = 0;
    const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), gate.heading);
    if (n.startsWith('stone')) {
      const side = n.endsWith('L') ? 1 : -1, b = this.body.size(n), kind = n.slice(0, -1), mid = b.getCenter(V());
      y = ground - b.min.y;
      for (const k of PIER) { if (k === kind) break; y += tall(k + n.slice(-1)); }
      x = side * 1.56 - mid.x; z = -mid.z;
    } else {
      const a = Math.PI * (1 - (+n.slice(4) + 0.5) / 7);
      x = 1.55 * Math.cos(a);
      y = ground + PIER.reduce((h, k) => h + tall(`${k}L`), 0) - 0.02 + 1.55 * Math.sin(a);
    }
    return { p: V(gate.x + c * x + s * z, y, gate.z - s * x + c * z), q: turn };
  }

  private gateBlocks() {
    for (const s of [-1, 1]) BLOCKERS.push({ x: gate.x + Math.cos(gate.heading) * 1.56 * s, z: gate.z - Math.sin(gate.heading) * 1.56 * s, r: 0.55 });
    BLOCKERS.push({ x: this.pos.x, z: this.pos.z, r: 1.25 });
  }

  /** As it stands once everything is over, for coming back to the map. */
  private stand() {
    this.state = 'calm';
    this.pos.set(this.rested.x, 0, this.rested.z); this.heading = this.rested.heading; this.pos.y = floorAt(this.pos.x, this.pos.z);
    this.pose.set(REST); this.body.glow.tint.copy(GOLD);
    this.body.plant(this.pos, this.heading);
    this.body.solve(this.pose, this.pos, this.heading, [0, 0], 0, 0);
    for (const n of Object.keys(this.body.M)) if (n.startsWith('stone') || n.startsWith('arch')) { const g = this.gatePlace(n); this.body.carry(n, g.p, g.q, 0, 0.01, 0); }
    this.gateBlocks();
    this.s.opened();
  }

  /** The hero fell or walked off: it goes back to its post and mends, though each fall it caused leaves it a little worn. */
  leave() {
    if (!this.fighting) return;
    this.calmDown();
    this.act = null; this.ease(0.4);
    this.state = 'leave';
    this.bar.show(false);
    if (this.s.hero.health.dead) this.worn = Math.min(WORN.most, this.worn + WORN.each);
    this.health.resize(HEALTH * (1 - this.worn)); // its maximum shrinks, so the parts still begin at their shares of it
    this.health.heal(this.health.max);
    this.part = 0;
    for (const r of this.rocks) if (r.state !== 'free') this.shatter(r);
    for (const n of [...this.stones.keys()]) this.unblock(n);
    this.tell('reset');
  }

  private settle() {
    this.state = 'asleep'; this.wary = true; this.ease(0.9); this.vel.set(0, 0, 0);
    for (const n of [...this.body.loose.keys()]) this.after(1, () => { // its armour climbs back on
      const l = this.body.loose.get(n);
      if (!l) return;
      this.body.loose.delete(n);
      this.body.solve(this.pose, this.pos, this.heading, this.look, 0, this.time);
      const p = V(), q = new THREE.Quaternion();
      this.body.M[n].decompose(p, q, V());
      this.body.loose.set(n, l); this.body.M[n].compose(l.p, l.q, V(1, 1, 1));
      this.body.carry(n, p, q, 0, 1.1, 1.5, () => this.body.loose.delete(n));
    });
  }

  // ------------------------------------------------------------ choosing what to do

  private turn(dt: number, to: { x: number; z: number }, rate: number) {
    const d = wrap(Math.atan2(to.x - this.pos.x, to.z - this.pos.z) - this.heading), most = rate * dt;
    this.heading += THREE.MathUtils.clamp(d * Math.min(1, dt * 7), -most, most);
    return d;
  }

  private walk(dt: number, to: { x: number; z: number } | null, speed: number) {
    const v = V();
    if (to) v.set(to.x - this.pos.x, 0, to.z - this.pos.z).normalize().multiplyScalar(speed);
    this.vel.x = damp(this.vel.x, v.x, 5, dt); this.vel.z = damp(this.vel.z, v.z, 5, dt);
    this.shiftBy(this.vel.x * dt, this.vel.z * dt);
  }

  private shiftBy(x: number, z: number) {
    this.pos.x += x; this.pos.z += z;
    const dx = this.pos.x - arena.x, dz = this.pos.z - arena.z, d = Math.hypot(dx, dz), most = arena.r - 0.6;
    if (d > most && this.state !== 'calm') { this.pos.x = arena.x + (dx / d) * most; this.pos.z = arena.z + (dz / d) * most; }
  }

  private think(dt: number) {
    const { hero } = this.s, d = this.near(this.pos), off = this.turn(dt, hero.pos, 2.1), P = PLAN[this.part];
    this.rest -= dt;
    this.hugged = d < 2.7 && Math.abs(off) > 1.3 ? this.hugged + dt : Math.max(0, this.hugged - dt);
    if (hero.down) { this.walk(dt, null, 0); return; }
    this.walk(dt, d > 3.4 ? hero.pos : null, 2.3 * P.speed);
    if (this.rest > 0) return;
    this.closing += dt;
    let pick: MoveName | null = null;
    if (this.hugged > 0.8) { pick = 'stomp'; this.hugged = 0; }
    else {
      const fits: Record<MoveName, boolean> = { slam: d < 4.9 && Math.abs(off) < 0.7, sweep: d < 4.3 && Math.abs(off) < 1.3, toss: d > 2.4, charge: d > 2 && Math.abs(off) < 0.6, stomp: false, waves: d < 7 };
      const all = (Object.entries(P.moves) as [MoveName, number][]).filter(([m]) => fits[m] && !(m === this.lastMove && (this.again > 0 || m === 'toss' || m === 'waves' || m === 'charge')));
      // from a distance it rather walks up first, so the ranged moves do not crowd out the rest
      if (all.length && (d < 4.9 || this.closing > 0.9)) { let r = rnd() * all.reduce((n, [, w]) => n + w, 0); pick = all.find(([, w]) => (r -= w) <= 0)?.[0] ?? all[0][0]; }
    }
    if (pick) this.begin(pick);
  }

  /** Starts a move now. Also used by tools/boss.mjs to look at one move at a time. */
  begin(m: MoveName) {
    this.again = m === this.lastMove ? this.again + 1 : 0;
    this.lastMove = m; this.closing = 0; this.vel.set(0, 0, 0);
    this.state = 'move';
    this.tell('warn', m);
    if (m === 'slam') this.slam(); else if (m === 'sweep') this.sweep(); else if (m === 'toss') this.toss(); else if (m === 'charge') this.charge(); else this.stomp(m === 'waves');
  }

  /** How far the camera should lean towards it, so both stay in the picture. */
  lean(out: THREE.Vector3) {
    out.set(0, 0, 0);
    if (this.fighting) out.subVectors(this.pos, this.s.hero.pos).setY(0).multiplyScalar(0.22).clampLength(0, 2.4);
    return out;
  }

  update(dt: number, t: number) {
    if (this.gone) return;
    const { hero, fx } = this.s, { body } = this, far = this.near(this.pos);
    this.time = t;
    body.mesh.visible = far < 34;
    if (far > 40 && this.state === 'asleep') return;
    for (const l of this.later.filter((l) => l.t <= t)) { this.later.splice(this.later.indexOf(l), 1); l.run(); }

    if (this.state === 'asleep') {
      if (far > PLACE.wake + 2) this.wary = false;
      if (!this.wary && far < PLACE.wake && !hero.down) this.wake();
    } else if (this.state === 'ready') this.think(dt);
    else if (this.state === 'run') this.run(dt);
    else if (this.state === 'leave') {
      if (Math.hypot(this.pos.x - home.x, this.pos.z - home.z) > 0.4) { this.walk(dt, home, 2.6); this.turn(dt, home, 2.4); }
      else {
        this.vel.set(0, 0, 0);
        const d = wrap(home.heading - this.heading);
        this.heading += THREE.MathUtils.clamp(d, -2 * dt, 2 * dt);
        if (Math.abs(d) < 0.05) this.settle();
      }
    } else if (this.state === 'calm' && this.spot) {
      const s = this.spot;
      if (Math.hypot(this.pos.x - s.x, this.pos.z - s.z) > 0.3) { this.act = null; this.walk(dt, s, 2.4); this.turn(dt, s, 2.4); }
      else {
        this.vel.set(0, 0, 0);
        this.heading += THREE.MathUtils.clamp(wrap(s.heading - this.heading), -1.6 * dt, 1.6 * dt);
        if (Math.abs(wrap(s.heading - this.heading)) < 0.03) { this.spot = null; this.ease(0.9); this.after(0.9, () => this.play('salute', {}, 0.1)); this.after(5.5, () => { this.act = null; this.ease(1); }); }
      }
    }
    if (this.fighting) {
      this.away = Math.hypot(hero.pos.x - arena.x, hero.pos.z - arena.z) > PLACE.leash || hero.health.dead ? this.away + dt : 0;
      if (this.away > 1.2) this.leave();
    }
    this.waves = this.waves.filter((w) => {
      if (!w.done && w.warn.covers(hero.pos, 0.15)) { w.done = true; this.strike('wave', 5, 1.45); }
      return w.warn.progress < 1;
    });
    if (this.live.length) this.live = this.live.filter((w) => w.progress < 1);

    // --- pose
    const { want } = this, was = this.act;
    if (this.act) {
      const a = this.act;
      if (a.t < a.aim) this.turn(dt, hero.pos, 2.6);
      a.t += dt * a.speed;
      sample(CLIPS[a.name], a.t, want);
      const step = want[AT.travel] - this.travelled;
      this.travelled = want[AT.travel];
      this.shiftBy(Math.sin(this.heading) * step, Math.cos(this.heading) * step);
      a.follow?.();
      while (a.cues.length && a.t >= a.cues[0][0]) a.cues.shift()![1]();
      if (a === this.act && a.t >= a.end) {
        this.act = null;
        if (this.state !== 'calm') { this.ease(0.35); this.state = 'ready'; this.rest = PLAN[this.part].rest * (0.8 + rnd() * 0.4); } else if (a.name !== 'salute') this.ease(0.6);
        a.then?.();
      }
    } else if (this.state === 'run') want.set(RAM);
    else if (this.state === 'asleep') want.set(SLEEP);
    else if (this.state === 'calm') { want.set(this.spot ? GUARD : this.time < this.saluted ? CALM : REST); if (this.spot) want[AT.brow] = -0.9; }
    else want.set(GUARD);
    if (was?.name === 'salute' && !this.act) this.saluted = t + 3.2;

    // breath, and a slow swing of the arms as it walks
    const breath = Math.sin(t * (this.fighting ? 2.6 : 1.3)), pace = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 2);
    want[AT.hip + 1] += breath * 0.018; want[AT.waist] += breath * 0.015;
    if (!this.act && this.state !== 'run') { const sw = Math.sin(t * 5.2) * pace; want[AT.waist + 1] += sw * 0.10; want[AT.handR + 2] += sw * 0.35; want[AT.handL + 2] -= sw * 0.35; }
    if (this.part === 2 && this.fighting) want[AT.doors] = Math.max(want[AT.doors], 0.4);
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fadeFor); const w = this.fade * this.fade * (3 - 2 * this.fade); mix(this.pose, this.from, want, w); } else this.pose.set(want);

    this.pos.y = damp(this.pos.y, floorAt(this.pos.x, this.pos.z), 10, dt);
    const eyes = this.state === 'asleep' || this.act?.name === 'dazed' ? 0 : 1, yaw = wrap(Math.atan2(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z) - this.heading);
    this.look[0] = damp(this.look[0], eyes * THREE.MathUtils.clamp(yaw, -0.9, 0.9) * (this.act ? 0.4 : 1), 5, dt);
    this.look[1] = damp(this.look[1], eyes * THREE.MathUtils.clamp(0.32 - far * 0.035, -0.1, 0.25), 5, dt);
    body.step(dt, this.pos, this.heading, this.vel, this.state === 'run' ? 1.4 : PLAN[this.part].speed);
    body.tumble(dt);
    body.solve(this.pose, this.pos, this.heading, this.look, this.shake + this.part * 0.12, t);
    this.fly(dt);

    // --- light and steam
    this.shake = damp(this.shake, 0, 3.5, dt);
    const g = body.glow, windup = this.act && this.act.t < 1.1 && this.state === 'move' ? this.act.t : 0;
    g.flash = damp(g.flash, 0, 14, dt);
    if (this.state === 'calm') {
      const flick = this.act?.name === 'soften' && this.act.t < 1.6 ? 0.25 + 0.75 * +(Math.sin(t * 34) + Math.sin(t * 21) > 0.4) : 1;
      if (this.act?.name !== 'soften' || this.act.t > 1.3) g.tint.lerp(GOLD, 1 - Math.exp(-1.6 * dt));
      g.power = damp(g.power, 2.4 * flick, 20, dt);
    } else {
      g.tint.lerp(PINK, 1 - Math.exp(-3 * dt));
      g.power = damp(g.power, this.state === 'asleep' ? 0.5 + 0.2 * breath : 2.4 + this.part * 0.7 + windup * 1.6 + (this.open ? 1.5 + Math.sin(t * 12) * 0.5 : 0), 9, dt);
    }
    this.steam += dt * (this.state === 'asleep' ? 0.8 : this.state === 'calm' ? 1.6 : 4 + this.part * 3 + (this.state === 'run' ? 14 : 0));
    for (; this.steam > 1; this.steam--) fx.puff(body.point('stack', -0.1, 1.2, -0.12), V((rnd() - 0.7) * 0.8, 1.3 + rnd(), (rnd() - 0.3) * 0.6), 1.1 + rnd() * 0.8, 0.9 + rnd() * 0.6, STEAM);
    this.bar.update(dt, t);
  }
  private saluted = 0;
  /** Where it settles beside the open gate. */
  private readonly rested = PLACE.rested;

  /** Takes it off the map. */
  dispose() {
    if (this.fighting) this.tell('reset');
    this.gone = true;
    this.calmDown();
    this.s.fight.remove(this);
    for (const r of this.rocks) { this.clearRock(r); r.mesh.removeFromParent(); }
    this.body.mesh.removeFromParent();
    this.body.mesh.geometry.dispose();
    (this.body.mesh.material as THREE.Material).dispose();
    this.body.mesh.skeleton.dispose();
    this.bar.dispose();
  }
}
