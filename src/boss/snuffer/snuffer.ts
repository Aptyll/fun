import * as THREE from 'three';
import { DIFFICULTY } from '../../game/difficulty';
import { FIGHT_LAMPS } from '../../maps/glasswood/plan';
import type { Fighter, Hit, Prey } from '../../game/combat';
import { floorAt, glide } from '../../game/ground';
import { Health } from '../../game/health';
import { found } from '../../props/found';
import { type Light, PropGlow, Shine } from '../../props/glow';
import { BossBar } from '../../ui/bossbar';
import { kit } from '../../world/assets';
import type { Rarity } from '../../world/combatfx';
import { url } from '../../world/files';
import { BLOCKERS } from '../../world/layout';
import type { Telegraph } from '../../world/telegraph';
import { Boss, damp, type Stage } from '../boss';
import type { Pose } from '../keys';
import { GOLD, type Joints, PINK, wrap } from '../puppet';
import { LampBody } from './body';
import { LampLight } from './light';
import { AT, blank, BLOW, type ClipName, CLIPS, GUARD, LAMP as OPEN_LAMP, SLEEP, WALKING } from './poses';
import { meeting } from '../story/snuffer';
import { FREED, ARMOUR, DAMAGE, HEALTH, LAMP, LINES, MERCY, type MoveName, NAME, PARTS, PLACE, PLAN, PULL, REWARD } from './tuning';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = Math.random;
const { arena, home, rested } = PLACE, FLAME = new THREE.Color(1.0, 0.50, 0.15);
/** Height of the wick's tip above the lamp's feet once it has knelt. */
const WICK = 3.44 - 0.55;

/** One of the three lamps round the ground. The hero lights it by coming close, or by striking it. */
interface Lamp { at: THREE.Vector3; lit: boolean; level: number; flame: THREE.Mesh; halo: Light; pool: Light; mark: Light; call: Light; target: Fighter }
type State = 'asleep' | 'meet' | 'wake' | 'ready' | 'move' | 'shift' | 'leave' | 'calm';
/** The ending's hold on the finished lamp. */
export interface OpenLamp { /** Tip of the wick. */ wick: THREE.Vector3; /** 0 cold and dark, 1 burning. Colours the lamp only. */ setLight: (k: number) => void; /** The three lamps round the ground, 1 as usual. */ setRound: (k: number) => void }

/** Beaten once, it stays a lamp for good: saved with the other finds. How bright is up to the ending. */
let light = 0, round = 1;

/** The last boss: Glasswood's great lamp, with Tallow at the levers. Tuning is in tuning.ts, poses in poses.ts, its body in body.ts. */
export class Snuffer extends Boss<ClipName> {
  readonly kind = 'snuffer'; readonly radius = 1.45; readonly height = 5.2; readonly surface = 'metal' as const;
  readonly pos = V(home.x, 0, home.z);
  readonly health = new Health(HEALTH);
  heading = home.heading;
  state: State = 'asleep';
  protected readonly clips = CLIPS; protected readonly ring = arena; protected readonly parts = PARTS; protected readonly travelAt = AT.travel;
  protected bar = new BossBar(NAME, this.health, PARTS, this.balance);
  protected pose: Pose = SLEEP.slice(); protected from: Pose = SLEEP.slice(); protected want: Pose = blank();
  private glow: PropGlow; private beams: LampLight;
  private heart: Light; private spill: Light;
  private lamps: Lamp[];
  /** True while the lamps are out and its shutters locked. */
  private shut = false; private dark = 0; private sinceHush = 0;
  private rest = 0; private closing = 0; private hugged = 0; private away = 0; private lastMove = ''; private again = 0;
  private shake = 0; private wary = false; private gone = false; private walking = false; private cold = 0; private marvelled = false;
  readonly scenes = { meet: () => meeting(this) };
  private bodyBlock = { x: 0, z: 0, r: 1.5 };

  private constructor(s: Stage, private body: LampBody) {
    super(s);
    s.scene.add(body.mesh);
    this.glow = new PropGlow(s.pipe);
    this.beams = new LampLight(s.pipe, body.glow.tint);
    s.glow.add(this.glow.mesh, this.beams.group);
    this.heart = this.glow.add(Shine.Halo, V(), body.glow.tint, 2.7);
    this.spill = this.glow.add(Shine.Pool, V(), body.glow.tint, 6.2);
    this.lamps = FIGHT_LAMPS.map(([x, z]) => this.lamp(x, z));
    body.onStep = (at) => { s.fx.billow(at, 0.8, 5); if (this.near(at) < 9) s.fx.jolt(V(0, -0.4, 0)); this.tell('blow', 'step', at); };
    this.pos.y = floorAt(this.pos.x, this.pos.z);
    body.plant(this.pos, this.heading);
    body.solve(this.pose, this.pos, this.heading, 0, 0);
    if (found.has(FREED)) this.stand(); else s.fight.add(this);
  }

  /** Downloads the machine and puts it at its post. */
  static async arrive(stage: Stage) {
    const [k, j] = await Promise.all([
      kit('snuffer', { hero: true, rim: 0.4, color: 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.2)); diffuseColor.rgb *= 1.0 - 0.9*texture2D(emissiveMap, vEmissiveMapUv).r;' }), // the light's own colour only, no white paint under it
      fetch(url('models/snuffer.json')).then((r) => r.json() as Promise<Joints>),
    ]);
    return new Snuffer(stage, new LampBody(k, j));
  }

  // ------------------------------------------------------------ as a fighter

  /** Its shutters are flung wide: the moment to strike. */
  get open() { return this.pose[AT.open] > 0.65 && this.state === 'move'; }
  get armour() { return this.open ? ARMOUR.open : this.shut ? ARMOUR.shut : ARMOUR.usual; }
  get safe() { return this.state === 'shift' || this.state === 'leave' || this.state === 'meet'; }
  get fighting() { return this.state !== 'asleep' && this.state !== 'meet' && this.state !== 'leave' && this.state !== 'calm'; }

  protected get helpless() { return this.act?.name === 'dazed'; }
  protected override get shell() { return this.shut; }

  hurt(hit: Hit) {
    this.body.glow.flash = this.open ? 1 : this.shut ? 0.2 : 0.6;
    this.shake = Math.max(this.shake, this.shut ? 0.2 : 0.5);
    if (hit.fatal) return this.soften();
    if (this.state === 'asleep') return this.greet();
    if (this.part < PARTS.length && this.health.ratio <= PARTS[this.part]) return this.shift();
    if (hit.broke) this.topple();
  }

  private strike(kind: keyof typeof DAMAGE, push: number, power: number, who?: Prey) { return this.blow(kind, DAMAGE[kind], push, power, who); }

  // ------------------------------------------------------------ the three lamps

  private lamp(x: number, z: number): Lamp {
    const at = V(x, floorAt(x, z) - 0.03, z), { A, scene } = this.s, S = 1.5, flame = new THREE.Mesh(A.props.geo.signal_flame, A.props.mat);
    flame.position.copy(at); flame.scale.setScalar(S);
    scene.add(flame);
    const l: Lamp = {
      at, lit: true, level: 1, flame,
      halo: this.glow.add(Shine.Halo, at.clone().setY(at.y + 1.12 * S), FLAME, 2.0), pool: this.glow.add(Shine.Pool, at.clone().setY(at.y + 0.14), FLAME, 4.4), mark: this.glow.add(Shine.Seal, at.clone().setY(at.y + 0.12), GOLD, LAMP.reach), call: this.glow.add(Shine.Shaft, at.clone().setY(at.y + 1.5), GOLD, 1.5),
      target: { side: 'prop', kind: 'lamp', pos: at, radius: 0.5, height: 2.2, health: new Health(1e9), surface: 'metal', weight: Infinity, hurt: () => this.kindle(l) },
    };
    this.s.fight.add(l.target);
    return l;
  }

  /** The hero's flame catches. A flame loses nothing by lighting another. */
  private kindle(l: Lamp) {
    if (l.lit || this.dark < 0.6 || this.s.hero.down) return;
    const { fx, hero } = this.s;
    l.lit = true;
    fx.stream(hero.pos.clone().setY(hero.pos.y + 1.2), l.halo.at, FLAME);
    fx.burst(l.halo.at.clone(), FLAME, 0.6, l.at.y);
    hero.health.heal(MERCY.lamp);
    this.tell('lamp', 'lit', l.at);
    if (this.shut && this.lamps.every((o) => o.lit)) this.dazzle();
  }

  /** All three burn: more light than it can hold. Its shutters fly open. */
  private dazzle() {
    this.shut = false; this.sinceHush = 0;
    if (!this.fighting || this.state === 'shift') return;
    this.calmDown();
    this.vel.set(0, 0, 0); this.shake = 1; this.state = 'move';
    const heart = this.body.point('turret', 0, 1.3, 0);
    for (const l of this.lamps) this.s.fx.stream(l.halo.at, heart, FLAME);
    this.tell('blow', 'dazzle', this.pos);
    this.s.fx.jolt(V(0, 1.6, 0));
    this.play('dazed', { end: LAMP.dazzle }, 0.08);
    if (!this.marvelled) { this.marvelled = true; this.speak(LINES.dazzled); }
  }

  /** Knocked off its feet: the shutters fall open. */
  protected topple() {
    this.calmDown();
    this.vel.set(0, 0, 0); this.shake = 1; this.state = 'move';
    this.play('dazed', { end: this.balance.opens }, 0.08);
  }

  private hush() {
    this.play('hush', { cues: [
      [0.5, () => { for (const l of this.lamps) if (l.lit) this.s.fx.stream(l.halo.at, this.mouth(), FLAME); }],
      [1.0, () => { for (const l of this.lamps) if (l.lit) this.s.fx.stream(l.halo.at, this.mouth(), FLAME); }],
      [BLOW.hush, () => {
        this.shut = true; this.dark = 0; this.sinceHush = 0;
        for (const l of this.lamps) { l.lit = false; this.s.fx.puff(l.halo.at, V(0, 0.8, 0), 1.6, 0.7, new THREE.Color(0.3, 0.32, 0.42)); this.tell('lamp', 'out', l.at); }
        this.tell('blow', 'hush', this.pos); this.s.fx.jolt(V(0, -2, 0));
      }],
    ] });
  }

  private tend(dt: number, t: number) {
    const { hero } = this.s;
    this.dark += dt;
    this.lamps.forEach((l, n) => {
      if (!l.lit && this.near(l.at) < LAMP.reach) this.kindle(l);
      l.level = damp(l.level, +l.lit, l.lit ? 7 : 10, dt);
      const f = l.level * round * (0.93 + 0.07 * Math.sin(t * 13 + n * 2) * Math.sin(t * 7.3 + n));
      l.flame.visible = f > 0.02;
      l.flame.scale.set(1.5 * (0.5 + 0.5 * f), 1.5 * f, 1.5 * (0.5 + 0.5 * f)); l.flame.position.y = l.at.y + 1.44 * (1 - f);
      l.halo.power = f * 0.85; l.pool.power = f * 0.55;
      // a ring of gold on the floor asks for a flame
      l.mark.power = damp(l.mark.power, !l.lit && !hero.down ? 2.8 + 0.8 * Math.sin(t * 5) : 0, 6, dt);
      l.call.power = l.mark.power * 0.3;
    });
  }

  // ------------------------------------------------------------ moves

  private mouth() { return this.body.point('horn', 0, 0.05, 0.7); }

  /** Brings the hood down on the hero. It steps back or closes in first, until they stand under it. */
  private snuff() {
    let last = this.time;
    const speed = PLAN[this.part].speed, w = this.warn({ shape: 'circle', radius: 2.0 }, this.at(-0.45, 4.3), BLOW.snuff / speed);
    this.play('snuff', {
      speed, aim: 0.8, end: [2.9, 2.7, 2.3][this.part], follow: () => {
        const dt = this.time - last, gap = this.near(this.pos, this.foe) - 4.3, most = 4 * dt, move = this.act!.t < 0.85 ? THREE.MathUtils.clamp(gap, -most, most) : 0;
        last = this.time;
        this.shiftBy(Math.sin(this.heading) * move, Math.cos(this.heading) * move);
        w.at.copy(this.at(-0.45, 4.3 - this.travelled));
      },
      cues: [[BLOW.snuff, () => {
        this.thud(w.at, 2.2, 1.9); this.tell('blow', 'snuff', w.at);
        for (const p of this.under(w, 0.2)) this.strike('snuff', 9, 1.8, p);
        if (this.part === 2) this.ripple(0.6, w.at, 7, 1.3);
      }]],
    });
  }

  private sweep() {
    const speed = PLAN[this.part].speed, w = this.warn({ shape: 'fan', radius: 5.2, arc: 1.5, from: 1.9 }, this.at(0, 0), BLOW.sweep / speed);
    this.play('sweep', {
      speed, aim: 0.65, end: 1.85, follow: () => { w.at.copy(this.pos); w.heading = this.heading; },
      cues: [[BLOW.sweep, () => {
        this.s.fx.billow(this.at(0.6, 3.6), 2, 14); this.s.fx.jolt(V(1.6, 0, 0)); this.tell('blow', 'sweep', this.at(0, 3.4));
        for (const p of this.under(w, 0.2)) this.strike('sweep', 11, 1.5, p);
      }]],
    });
  }

  /** The Glare: beams from the gaps in its shutters. Each volley leaves other ground free. */
  private glare() {
    const { speed, beams, volleys } = PLAN[this.part], { foe } = this, step = beams === 3 ? 0.62 : (Math.PI * 2) / beams;
    const volley = (n: number, lead: number) => {
      const to = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z) + (n % 2 ? step / 2 : 0), lanes: Telegraph[] = [];
      if (n) this.tell('warn', 'glare');
      for (let i = 0; i < beams; i++) lanes.push(this.warn({ shape: 'lane', length: 11.5, width: 1.5 }, this.pos, lead, to + (i - (beams - 1) / 2) * step));
      this.after(lead, () => {
        if (this.state !== 'move') return;
        for (const l of lanes) this.beams.shoot(this.pos, l.heading, this.time);
        this.body.glow.flash = 0.5; this.s.fx.jolt(V(0, 0, 1)); this.tell('blow', 'glare', this.pos);
        for (const p of this.prey) if (lanes.some((l) => l.covers(p.pos, 0.2))) this.strike('glare', 5, 1.45, p);
      });
    };
    for (let n = 0; n < volleys; n++) { const lead = BLOW.glare / speed, start = (n * BLOW.volley) / speed; if (n) this.after(start, () => { if (this.act?.name === 'glare') volley(n, lead); }); else volley(0, lead); }
    this.play('glare', { speed, aim: 0, end: BLOW.glare + (volleys - 1) * BLOW.volley + 0.55 });
  }

  /** Gathered sparks spill from the roof and come down where the hero is heading. Keep moving. */
  private sparks() {
    const { speed, sparks } = PLAN[this.part], { fx } = this.s, { foe } = this;
    this.play('sparks', { speed, cues: Array.from({ length: sparks }, (_, i): [number, () => void] => [0.55 + i * 0.2, () => {
      const to = foe.pos.clone().addScaledVector(foe.vel, i % 3 === 2 ? 0.75 : 0.3), off = Math.hypot(to.x - arena.x, to.z - arena.z);
      if (off > arena.r) to.set(arena.x + ((to.x - arena.x) / off) * arena.r, 0, arena.z + ((to.z - arena.z) / off) * arena.r);
      to.y = floorAt(to.x, to.z);
      const lead = 0.95, w = this.warn({ shape: 'circle', radius: 1.25 }, to, lead), top = this.body.point('turret', 0, 2.7, 0);
      this.tell('warn', 'spark', to);
      fx.stream(top, top.clone().lerp(to, 0.25).setY(top.y + 2.4), PINK);
      this.after(lead - 0.35, () => { if (this.fighting) fx.stream(to.clone().setY(to.y + 6), to, PINK); });
      this.after(lead, () => {
        if (!this.fighting) return;
        fx.impact(to.clone().setY(to.y + 0.2), { surface: 'arcane', dir: V(0, 1, 0), power: 1.2, floor: to.y }); this.tell('blow', 'spark', to);
        for (const p of this.under(w, 0.15)) this.strike('spark', 4, 1, p);
      });
    }]) });
  }

  /** Draws all light to itself, the hero too, then lets go. Its shutters stand open meanwhile, for whoever dares to stay. */
  private draw() {
    const speed = Math.min(1.08, PLAN[this.part].speed), w = this.warn({ shape: 'circle', radius: 4.2 }, this.pos, BLOW.draw / speed);
    this.play('draw', {
      speed, aim: 1.6, follow: () => { w.at.copy(this.pos); },
      cues: [[BLOW.draw, () => {
        this.thud(this.at(0, 0.6), 4, 1.7); this.tell('blow', 'draw', this.pos);
        for (const p of this.under(w, 0.2)) this.strike('draw', 13, 1.7, p);
        if (this.part === 2) for (const wait of [0.6, 1.9]) this.ripple(wait, this.pos, 11.5, 1.9);
      }]],
    });
  }

  private pull(dt: number) {
    const a = this.act, on = a?.name === 'draw' && a.t > 0.45 && a.t < BLOW.draw - 0.1, gathers = a?.name === 'hush' && a.t > 0.3 && a.t < BLOW.hush;
    this.beams.pull = damp(this.beams.pull, +(on || gathers), 6, dt);
    this.beams.mouth.copy(this.mouth());
    if (!on) return;
    const v = PULL[this.part] * Math.min(1, (a!.t - 0.45) * 2) * dt;
    for (const p of this.prey) {
      const d = this.near(this.pos, p);
      if (p.down || p.safe || d < 2.2 || p.weight === Infinity) continue;
      glide(p.pos, ((this.pos.x - p.pos.x) / d) * v, ((this.pos.z - p.pos.z) / d) * v, p.radius, [this.bodyBlock]);
    }
  }

  // ------------------------------------------------------------ the course of the fight

  /** The hero has come close: the first time they meet, later it only wakes. */
  private greet() { if (!this.s.perform?.('boss/snuffer/meet', this.scenes.meet())) this.wake(); }

  /** For the scene of the first meeting: it plays its part and nothing can hurt it. */
  meet() { this.state = 'meet'; this.play('meet'); }

  /** `met`: its hood is up already and Tallow has said his piece. */
  wake(met = false) {
    const line = this.greeting(LINES);
    this.state = 'wake';
    this.tell('start');
    this.after(1.5, () => { this.bar.show(true); if (!met) this.bar.say(line, this.time); });
    this.play('wake', { cues: [[BLOW.land, () => { this.thud(this.at(0, 0), 3, 1.6); this.tell('blow', 'land', this.pos); }]], then: () => { this.state = 'ready'; this.rest = 0.3; } });
    if (met) { this.act!.t = 1.25; this.act!.end += 1.5; } // stands a moment longer, until the player has the hero back
  }

  /** The next part begins. Light it had gathered escapes to the hero, and it puts the lamps out. */
  private shift() {
    this.calmDown();
    this.part++;
    this.state = 'shift'; this.shut = false;
    this.vel.set(0, 0, 0);
    this.tell('phase');
    this.after(0.4, () => this.bar.say(this.part === 1 ? LINES.phase2 : LINES.phase3, this.time));
    this.play('burst', {
      cues: [[BLOW.burst, () => {
        const { hero, fx } = this.s;
        this.thud(this.at(0, 0), 3.6, 1.8); this.shake = 1;
        for (const p of this.prey) if (this.near(this.pos, p) < 5) this.blow('gust', 0, 11, 1, p);
        hero.health.heal(MERCY.part);
        fx.stream(this.body.point('turret', 0, 1.3, 0), hero.pos.clone().setY(hero.pos.y + 1.1), FLAME);
        fx.burst(hero.pos.clone().setY(hero.pos.y + 1), FLAME, 0.7, hero.pos.y);
      }]],
      then: () => { this.begin('hush'); },
    });
  }

  /** Beaten. The Glare goes out and the machine walks to the middle of the grotto to be a lamp again. But there is no light left in it. */
  private soften() {
    const { fx, owe } = this.s;
    light = 0;
    this.calmDown();
    this.state = 'calm'; this.shut = false;
    this.vel.set(0, 0, 0); this.shake = 1;
    this.tell('calm');
    this.s.opened(this.kind);
    this.bar.show(false);
    for (const l of this.lamps) if (!l.lit) { l.lit = true; fx.burst(l.halo.at.clone(), FLAME, 0.6, l.at.y); }
    this.play('soften', { then: () => { this.walking = true; } }, 0.1);
    this.after(1.2, () => this.bar.say(LINES.calm, this.time, 3.4));
    const drops: Rarity[] = ['legendary', 'legendary', 'rare', 'rare', 'magic', 'magic', 'common'];
    const throws = owe(drops, REWARD); // stored together with the victory, so closing the game now costs neither and gives neither twice
    found.add(FREED);
    drops.forEach((_, i) => this.after(1.6 + i * 0.16, () => {
      const a = 0.05 + i * 0.16, d = 6.2 + (i % 2) * 1.4, at = V(arena.x + Math.cos(a) * d, 0, arena.z + Math.sin(a) * d); // on the way out, so the lamp has the middle to itself
      throws[i](this.body.point('turret', 0, 1.2, 0.8), at.setY(floorAt(at.x, at.z) + 0.05));
    }));
  }

  private kneel() {
    this.walking = false;
    this.pos.x = rested.x; this.pos.z = rested.z; this.heading = rested.heading; this.vel.set(0, 0, 0);
    this.play('settle', {
      cues: [[1.9, () => { const at = this.body.point('hood').setY(this.pos.y); this.s.fx.billow(at, 1.8, 14); this.s.fx.jolt(V(0, -1.2, 0)); this.tell('blow', 'set', at); }]],
      then: () => { this.after(0.6, () => { this.blockLamp(); this.tell('end'); }); },
    }, 0.6);
  }

  /** Someone standing where the lamp settles is moved aside by the usual collision with props. */
  private blockLamp() {
    Object.assign(this.bodyBlock, { x: this.pos.x, z: this.pos.z });
    BLOCKERS.push(this.bodyBlock);
    const hood = this.body.point('hood');
    BLOCKERS.push(this.hoodBlock = { x: hood.x, z: hood.z, r: 1.15 });
  }
  private hoodBlock: { x: number; z: number; r: number } | null = null;

  /** Puts the open lamp in its place at once, for coming back and for the ending. */
  stand(): OpenLamp {
    if (!this.hoodBlock) {
      this.calmDown();
      this.bar.show(false);
      this.s.fight.remove(this);
      this.state = 'calm'; this.act = null; this.walking = false; this.cold = 1; this.fade = 1;
      this.pos.set(rested.x, floorAt(rested.x, rested.z), rested.z); this.heading = rested.heading;
      this.pose.set(OPEN_LAMP); this.body.glow.tint.copy(GOLD);
      for (const l of this.lamps) { l.lit = true; l.level = 1; }
      this.body.flame = light;
      this.body.plant(this.pos, this.heading);
      this.body.solve(this.pose, this.pos, this.heading, 0, this.time);
      this.blockLamp();
      this.s.opened(this.kind);
    }
    return { wick: V(rested.x, floorAt(rested.x, rested.z) + WICK, rested.z), setLight: (k) => { light = THREE.MathUtils.clamp(k, 0, 1); }, setRound: (k) => { round = k; } };
  }

  /** The hero fell or walked off: it goes back to its post, whole again. */
  leave() {
    if (!this.fighting) return;
    this.calmDown();
    this.act = null; this.ease(0.4);
    this.state = 'leave'; this.shut = false;
    this.bar.show(false);
    this.health.heal(this.health.max);
    this.part = 0;
    for (const l of this.lamps) l.lit = true;
    this.tell('reset');
  }

  // ------------------------------------------------------------ choosing what to do

  private think(dt: number) {
    const { hero } = this.s, foe = this.quarry(), d = this.near(this.pos, foe), close = this.near(this.pos), off = this.turn(dt, foe.pos, 2.0), P = PLAN[this.part];
    this.rest -= dt * DIFFICULTY.bossTempo;
    this.hugged = close < 2.6 ? this.hugged + dt : Math.max(0, this.hugged - dt);
    if (hero.down) { this.walk(dt, null, 0); return; }
    this.walk(dt, d > 4.0 ? foe.pos : null, (this.shut ? 1.5 : 2.2) * P.speed);
    if (this.rest > 0) return;
    this.closing += dt;
    let pick: MoveName | null = null;
    if (!this.shut && this.sinceHush > P.hush) pick = 'hush';
    else if (this.hugged > 3.2) { pick = 'draw'; this.hugged = 0; }
    else {
      const fits: Record<MoveName, boolean> = { snuff: d < 6.5 && Math.abs(off) < 0.6, sweep: d > 1.7 && d < 5.4 && Math.abs(off) < 1.2, glare: true, sparks: true, draw: d < 8, hush: false };
      const all = (Object.entries(P.moves) as [MoveName, number][]).filter(([m]) => fits[m] && !(m === this.lastMove && (this.again > 0 || (m !== 'snuff' && m !== 'sweep'))));
      if (all.length && (d < 5.4 || this.closing > 0.8)) { let r = rnd() * all.reduce((n, [, w]) => n + w, 0); pick = all.find(([, w]) => (r -= w) <= 0)?.[0] ?? all[0][0]; }
    }
    if (pick) this.begin(pick);
  }

  /** Starts a move now. Also used by tools/boss.mjs to look at one move at a time. */
  begin(m: MoveName) {
    this.spent();
    this.again = m === this.lastMove ? this.again + 1 : 0;
    this.lastMove = m; this.closing = 0; this.vel.set(0, 0, 0);
    this.state = 'move';
    this.tell('warn', m);
    this[m]();
  }

  update(dt: number, t: number) {
    if (this.gone) return;
    const { hero, fx } = this.s, { body } = this, far = this.near(this.pos);
    this.time = t;
    body.mesh.visible = this.glow.mesh.visible = this.beams.group.visible = far < 36;
    if (far > 42 && this.state === 'asleep') return;
    this.runLater(t);

    if (this.state === 'asleep') {
      if (far > PLACE.wake + 2) this.wary = false;
      if (!this.wary && far < PLACE.wake && !hero.down) this.greet();
    } else if (this.state === 'ready') this.think(dt);
    else if (this.state === 'leave' || this.walking) {
      const to = this.walking ? rested : home;
      if (Math.hypot(this.pos.x - to.x, this.pos.z - to.z) > 0.25) { this.walk(dt, to, 2.2); this.turn(dt, to, 2.4); }
      else {
        this.vel.set(0, 0, 0);
        const d = wrap(to.heading - this.heading);
        this.heading += THREE.MathUtils.clamp(d, -1.8 * dt, 1.8 * dt);
        if (Math.abs(d) < 0.03) { if (this.walking) this.kneel(); else { this.state = 'asleep'; this.wary = true; this.ease(1.2); } }
      }
    }
    if (this.fighting) {
      this.away = Math.hypot(hero.pos.x - arena.x, hero.pos.z - arena.z) > PLACE.leash || hero.health.dead ? this.away + dt : 0;
      this.remark(LINES.fell);
      if (this.away > 1.2) this.leave();
    }
    if (this.fighting && !this.shut && this.state !== 'shift' && this.act?.name !== 'dazed') this.sinceHush += dt; // moves count too, or it would hardly ever come round
    this.tend(dt, t);
    this.spread(DAMAGE.wave);
    if (this.state === 'calm' && !this.hoodBlock) this.nudge(dt);

    // --- pose
    const { want } = this;
    if (this.act) {
      const a = this.advance(dt, this.act);
      if (a) {
        if (this.state !== 'calm') { this.ease(0.4); this.state = 'ready'; this.rest = PLAN[this.part].rest * (this.shut ? 1.35 : 1) * (0.8 + rnd() * 0.4); }
        a.then?.();
      }
    } else want.set(this.state === 'asleep' ? SLEEP : this.state === 'calm' ? (this.walking ? WALKING : OPEN_LAMP) : GUARD);
    const breath = Math.sin(t * (this.fighting ? 2.4 : 1.2)), pace = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 2), idle = this.state === 'calm' && !this.walking ? 0 : 1;
    want[AT.hip + 1] += breath * 0.022 * idle;
    if (!this.act && idle && this.state !== 'asleep') { want[AT.hood] += Math.sin(t * 3.1) * (0.06 + 0.12 * pace); want[AT.hood + 2] += Math.sin(t * 2.3) * (0.06 + 0.10 * pace); want[AT.hand + 1] += Math.sin(t * 6.2) * 0.08 * pace; }
    if (this.shut) want[AT.open] = 0;
    this.settlePose(dt);

    this.pos.y = damp(this.pos.y, floorAt(this.pos.x, this.pos.z), 10, dt);
    body.step(dt, this.pos, this.heading, this.vel, PLAN[this.part].speed);
    if (!this.hoodBlock) { this.bodyBlock.x = this.pos.x; this.bodyBlock.z = this.pos.z; }

    // --- light: pink while it hoards. Beaten, it turns gold for a breath, then the last of it goes out
    this.shake = damp(this.shake, 0, 3.5, dt);
    const g = body.glow, out = this.pose[AT.open];
    g.flash = damp(g.flash, 0, 14, dt);
    if (this.state === 'calm') {
      if (this.act?.name === 'settle' && this.act.t > 1.9 || this.hoodBlock) this.cold = Math.min(1, this.cold + dt / 1.6);
      g.tint.lerp(GOLD, 1 - Math.exp(-2 * dt));
      const own = this.cold < 1 ? (1 - this.cold) ** 2 * (0.55 + 0.25 * Math.sin(t * 23) * Math.sin(t * 9)) : 0, k = Math.max(own, light);
      body.flame = k; g.power = 0.12 + 3.2 * k; this.beams.hoard = k;
      this.heart.power = k * 1.1; this.spill.power = own * 0.6;
    } else {
      g.tint.lerp(PINK, 1 - Math.exp(-3 * dt));
      const asleep = this.state === 'asleep' || this.state === 'meet' && this.act!.t < 7.2, full = asleep ? 0.45 : 1 + this.part * 0.12;
      body.flame = damp(body.flame, full, 5, dt);
      g.power = damp(g.power, asleep ? 0.7 + 0.2 * breath : this.shut ? 1.5 : 2.3 + this.part * 0.4 + out * 1.2 + (this.act?.name === 'glare' ? 1.2 : 0), 9, dt);
      this.beams.hoard = asleep ? 0 : 0.25 + 0.75 * out;
      this.heart.power = damp(this.heart.power, asleep ? 0 : this.shut ? 0.12 : 0.3 + out * 0.55, 8, dt); this.spill.power = damp(this.spill.power, asleep ? 0.08 : this.shut ? 0.1 : 0.22 + out * 0.4, 8, dt);
    }
    body.solve(this.pose, this.pos, this.heading, this.shake + this.part * 0.1 * +this.fighting, t);
    this.pull(dt);
    this.heart.at.copy(body.point('turret', 0, 1.35, 0)); this.beams.heart.copy(this.heart.at); this.spill.at.set(this.pos.x, this.pos.y + 0.14, this.pos.z);
    if (this.fighting && rnd() < dt * (2 + this.part * 3)) fx.puff(body.point('cab', 0.59, 1.75, -0.22), V(rnd() * 0.4, 1 + rnd() * 0.5, -0.2), 1.2, 0.5, new THREE.Color(0.5, 0.48, 0.5));
    this.glow.update(); this.beams.update(t);
    if (far >= 36) this.glow.mesh.visible = false;
    this.poise(dt);
    this.voice();
    this.bar.update(dt, t);
  }

  /** Walking to its place, it asks the hero to step aside rather than walking through them. */
  private nudge(dt: number) {
    const { hero } = this.s, x = hero.pos.x - this.pos.x, z = hero.pos.z - this.pos.z, d = Math.hypot(x, z);
    if (d < 2.6 && d > 0.01) glide(hero.pos, (x / d) * 3 * dt, (z / d) * 3 * dt, hero.radius);
  }

  /** Takes it off the map. */
  dispose() {
    if (this.fighting) this.tell('reset');
    this.gone = true;
    this.calmDown();
    this.s.fight.remove(this);
    for (const l of this.lamps) { this.s.fight.remove(l.target); l.flame.removeFromParent(); }
    for (const b of [this.bodyBlock, this.hoodBlock]) { const i = b ? BLOCKERS.indexOf(b) : -1; if (i >= 0) BLOCKERS.splice(i, 1); }
    this.glow.dispose(); this.beams.dispose();
    this.body.dispose();
    this.bar.dispose();
  }
}
