import * as THREE from 'three';
import type { Hit, Prey } from '../../game/combat';
import { DIFFICULTY } from '../../game/difficulty';
import { floorAt, glide } from '../../game/ground';
import { Health } from '../../game/health';
import { at as garden, POOLS, waterLevel } from '../../maps/moonwater/plan';
import { dryStone, flood, floodAt, reflectIn, STONES } from '../../maps/moonwater/flood';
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
import { Blossom } from './blossom';
import { BILL, HeronBody } from './body';
import { AT, blank, BLOW, type ClipName, CLIPS, FOUNT, GUARD, SLEEP } from './poses';
import { Spray } from './spray';
import { meeting, parting } from '../story/heron';
import { ARMOUR, DAMAGE, DRINK, HEALTH, LINES, MERCY, type MoveName, NAME, PARTS, PLACE, PLAN, REWARD, STUCK, SURGE, TIDE } from './tuning';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = Math.random, { clamp } = THREE.MathUtils;
const { arena, home, rested } = PLACE;
/** What its water shines like once it is clear again. */
const MOON = new THREE.Color(0.16, 0.62, 1.0);
/** Where its last stream lands: the middle of the pool at its feet. */
const BASIN = (() => { const [x, z] = garden(-46.6, -4.1); return V(x, waterLevel(POOLS[2]), z); })();
/** The jet: metres it reaches, the slices its path is painted with, and the whole angle it sweeps. */
const REACH = 12, LANES = 8, FAN = 1.75;
type State = 'asleep' | 'meet' | 'wake' | 'ready' | 'move' | 'shift' | 'leave' | 'calm';

/** Beaten once, it pours for good: saved with the other finds. */
const FREED = 'boss/heron';

/** Moonwater's boss: the heron that once watered the terraces, and now drinks and never pours. Tuning is in tuning.ts, poses in poses.ts, its body in body.ts. */
export class Heron extends Boss<ClipName> {
  readonly kind = 'heron'; readonly radius = 1.2; readonly height = 4.6; readonly surface = 'metal' as const;
  readonly pos = V(home.x, 0, home.z);
  readonly health = new Health(HEALTH);
  heading = home.heading;
  state: State = 'asleep';
  private marvelled = false; private told = false;
  /** Throws its rewards. The scene of its freeing keeps them back until it is over, so their light does not cover it. */
  give: (() => void) | null = null;
  readonly scenes = { meet: () => meeting(this), free: () => parting(this) };
  protected readonly clips = CLIPS; protected readonly ring = arena; protected readonly parts = PARTS; protected readonly travelAt = AT.travel;
  protected bar = new BossBar(NAME, this.health, PARTS, this.balance);
  protected pose: Pose = SLEEP.slice(); protected from: Pose = SLEEP.slice(); protected want: Pose = blank();
  /** Water is on its way to be struck, and the hero should be on a stone by `end`. Read by tools/bossbot.mjs. */
  surging: { start: number; end: number } | null = null;
  private glow: PropGlow; private spray: Spray; private blossom: Blossom;
  private heart: Light; private spill: Light; private shade: Light; private marks: Light[];
  /** Height the flood is going to, and how fast. */
  private tide = 0; private pace = 0.2;
  private wetFor = 0; private dryFor = 0; private sinceSurge = 0;
  private open_ = false; private aloft = false; private aiming: { yaw: number; pitch: number } | null = null;
  private rest = 0; private closing = 0; private hugged = 0; private away = 0; private lastMove = ''; private again = 0; private drunk = 0;
  private shake = 0; private wary = false; private gone = false; private walking = false; private pouring = 0; private done = false;
  private block = { x: 0, z: 0, r: 0.9 };

  private constructor(s: Stage, private body: HeronBody) {
    super(s);
    s.scene.add(body.mesh);
    reflectIn(body.mesh);
    this.glow = new PropGlow(s.pipe);
    this.spray = new Spray(s.pipe, PINK);
    this.blossom = new Blossom(this.glow);
    s.scene.add(this.blossom.group);
    s.glow.add(this.glow.mesh, this.spray.group);
    this.heart = this.glow.add(Shine.Halo, V(), body.glow.tint, 2.2);
    this.spill = this.glow.add(Shine.Pool, V(), body.glow.tint, 4.6);
    this.shade = this.glow.add(Shine.Pool, V(), PINK, 2.6);
    this.marks = STONES.map((o) => this.glow.add(Shine.Seal, V(o.x, o.h + 0.05, o.z), GOLD, o.r * 1.05));
    body.onStep = (at) => { this.wade(at, 0.35); this.tell('blow', 'step', at); };
    this.pos.y = floorAt(this.pos.x, this.pos.z);
    body.plant(this.pos, this.heading);
    body.solve(this.pose, this.pos, this.heading, 0, 0);
    if (found.has(FREED)) this.stand(); else s.fight.add(this);
  }

  /** Downloads the machine and puts it at its post. */
  static async arrive(stage: Stage) {
    const [k, j] = await Promise.all([
      kit('heron', { hero: true, rim: 0.45, color: 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.15)); diffuseColor.rgb *= 1.0 - 0.9*texture2D(emissiveMap, vEmissiveMapUv).r;' }), // the light's own colour only, no white paint under it
      fetch(url('models/heron.json')).then((r) => r.json() as Promise<Joints>),
    ]);
    return new Heron(stage, new HeronBody(k, j));
  }

  // ------------------------------------------------------------ as a fighter

  /** Bill stuck, drinking or choking: the moment to strike. */
  get open() { return this.open_; }
  get armour() { return this.open_ ? ARMOUR.open : ARMOUR.usual; }
  get safe() { return this.state === 'shift' || this.state === 'leave' || this.state === 'meet' || this.aloft; }
  /** For tools/checks/heron.mjs: the stones to stand on, the middle of the court, and how the water stands. */
  get stones() { return STONES; }
  get middle() { return arena; }
  get level() { return flood.level.value; }
  get flooded() { return this.tide > 0 && this.level > this.tide - 0.01; }
  /** Set free and pouring for good. */
  get fountain() { return this.pouring > 0; }
  get fighting() { return this.state !== 'asleep' && this.state !== 'meet' && this.state !== 'leave' && this.state !== 'calm'; }

  protected get helpless() { return this.act?.name === 'choke' || this.act?.name === 'stuck'; }

  hurt(hit: Hit) {
    this.body.glow.flash = this.open_ ? 1 : 0.6;
    this.shake = Math.max(this.shake, 0.5);
    if (rnd() < 0.5) for (let i = 0; i < 5; i++) this.spray.drop(hit.at, V((rnd() - 0.5) * 3, 1 + rnd() * 2.5, (rnd() - 0.5) * 3), 0.7, this.time); // it leaks a little
    if (hit.fatal) return this.soften();
    if (this.state === 'asleep') return this.greet();
    if (this.part < PARTS.length && this.health.ratio <= PARTS[this.part]) return this.shift();
    if (hit.broke) return this.topple();
    if (this.act?.name === 'drink') { this.drunk += hit.lost; if (this.drunk > this.health.max * DRINK.choke) this.choke(); }
  }

  private strike(kind: keyof typeof DAMAGE, push: number, power: number, who?: Prey) { return this.blow(kind, DAMAGE[kind], push, power, who); }

  /** Water where there is any, dust where there is none. */
  private wade(at: THREE.Vector3, size: number) {
    const top = this.water(at);
    if (top === null) { if (size > 0.6) this.s.fx.billow(at, size, Math.round(4 + size * 5)); return; }
    this.spray.splash(at.clone().setY(top), size, this.time);
  }
  /** Height of the water at a point, if it stands in any. */
  private water(at: { x: number; z: number }) {
    const ground = floorAt(at.x, at.z), pool = waterLevel(POOLS[2]), top = Math.max(floodAt(at.x, at.z), ground < pool ? pool : -9);
    return top > ground + 0.02 ? top : null;
  }
  /** The end of its bill. */
  private tip() { return this.body.point('head', 0, -0.05, BILL); }

  // ------------------------------------------------------------ moves

  /** Quick stabs along a narrow line. A step to the side is enough. */
  private stab(n = PLAN[this.part].stabs) {
    const { speed } = PLAN[this.part], w = this.warn({ shape: 'lane', length: 5.9, width: 1.15 }, this.at(0, 0.6), BLOW.stab / speed);
    this.play('stab', {
      speed, aim: 0.42, end: n > 1 ? 1.2 : 1.36, follow: () => { if (this.act!.t < BLOW.stab) { w.at.copy(this.at(0, 0.6)); w.heading = this.heading; } },
      cues: [[BLOW.stab, () => {
        const at = this.at(0, 4.4);
        this.wade(at, 0.7); this.s.fx.impact(at.clone().setY(at.y + 0.15), { surface: 'stone', dir: V(0, 1, 0), power: 0.8, floor: at.y }); this.s.fx.jolt(V(0, -0.8, 0.3)); this.tell('blow', 'stab', at);
        for (const p of this.under(w, 0.2)) this.strike('stab', 5, 1.3, p);
      }]],
      then: n > 1 ? () => { this.state = 'move'; this.tell('warn', 'stab'); this.stab(n - 1); } : undefined,
    }, 0.1);
  }

  /** Both wings at once: throws back whoever came too close, and carries it out of reach. */
  private beat() {
    const { speed } = PLAN[this.part], w = this.warn({ shape: 'fan', radius: 4.7, arc: 1.4 }, this.pos, BLOW.beat / speed);
    this.play('beat', {
      speed, aim: 0.7, follow: () => { if (this.act!.t < BLOW.beat) { w.at.copy(this.pos); w.heading = this.heading; } },
      cues: [[BLOW.beat, () => {
        const at = this.at(0, 2.4);
        this.wade(at, 1.7); this.wade(this.at(1.6, 1.8), 1.1); this.wade(this.at(-1.6, 1.8), 1.1); this.s.fx.billow(at, 2.6, 16); this.s.fx.jolt(V(0, 0, 1.6)); this.tell('blow', 'beat', at);
        for (const p of this.under(w, 0.2)) this.strike('beat', 14, 1.5, p);
      }]],
    });
  }

  /** A jet of water swept across the ground. The marks fill one after another, in the order it passes. Cross it, or stay ahead of it. */
  private jet(way: 1 | -1 = rnd() < 0.5 ? 1 : -1, left = PLAN[this.part].sweeps) {
    const { foe } = this, { speed } = PLAN[this.part], lead = BLOW.jet / speed, gap = 0.135 / speed, step = FAN / (LANES - 1), sweep = gap * (LANES - 1);
    const mid = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z), start = mid - (way * FAN) / 2, lanes: Telegraph[] = [], from = this.at(0, 0).clone();
    const hit = new Set<Prey>();
    for (let i = 0; i < LANES; i++) lanes.push(this.warn({ shape: 'fan', radius: REACH, arc: step / 2 }, from, lead + i * gap, start + way * step * i));
    lanes.forEach((l, i) => this.after(lead + i * gap, () => {
      if (this.act?.name !== 'jet') return;
      if (!i) this.tell('blow', 'jet', this.pos);
      for (const p of this.under(l, 0.2)) if (!hit.has(p) && !p.safe) { hit.add(p); this.strike('jet', 8, 1.4, p); }
      const far = this.near(from, foe) < 7 ? this.near(from, foe) : 5 + rnd() * 4, p = V(from.x + Math.sin(l.heading) * far, 0, from.z + Math.cos(l.heading) * far);
      this.wade(p.setY(floorAt(p.x, p.z)), 0.8);
    }));
    const t0 = this.time;
    this.play('jet', {
      speed, aim: 0, end: BLOW.jet + sweep * speed + 0.12,
      follow: () => {
        const on = this.time - t0 - lead, k = clamp(on / sweep, 0, 1), yaw = start + way * FAN * k, before = on < 0 ? clamp(1 + on * 2, 0, 1) : 1;
        this.heading += wrap(mid + (yaw - mid) * 0.45 * before - this.heading) * 0.2;
        this.aiming = { yaw: wrap(yaw - this.heading) * before, pitch: 0.42 };
        const live = on > -0.05 && on < sweep + 0.06;
        this.spray.jet = damp(this.spray.jet, +live, 26, 1 / 60);
        const out = Math.min(REACH - 1, 7.5), p = V(from.x + Math.sin(yaw) * out, 0, from.z + Math.cos(yaw) * out);
        this.spray.to.copy(p.setY(floorAt(p.x, p.z) + Math.max(0, flood.level.value - 0.1))); this.spray.arch = 0.25; this.spray.wide = 0.62;
        if (live) for (let i = 0; i < 2; i++) this.spray.drop(p, V((rnd() - 0.5) * 3 + Math.sin(yaw) * 3, 1.5 + rnd() * 3, (rnd() - 0.5) * 3 + Math.cos(yaw) * 3), 0.8, this.time);
      },
      // the way back comes after the dodge has recharged
      then: () => { this.state = 'move'; if (left > 1) { this.tell('warn', 'jet'); this.jet(-way as 1 | -1, left - 1); } else this.play('jetEnd', {}, 0.3); },
    }, 0.2);
  }

  /** Up out of reach, then down bill first where the hero stands. A millstone holds its bill fast; water only splashes. */
  private dive(left = PLAN[this.part].dives) {
    this.play('up', {
      cues: [[BLOW.up, () => { this.aloft = true; this.wade(this.pos, 1.4); this.s.fx.billow(this.pos, 2, 12); this.tell('blow', 'fly', this.pos); }]],
      then: () => { this.state = 'move'; this.stoop(left); },
    });
  }

  private stoop(left: number) {
    const { foe } = this, { speed } = PLAN[this.part], hover = 0.9 / speed, lead = 1.0 / Math.min(1.1, speed);
    this.act = null; this.hanging = true;
    // a shadow of light follows its target, then stops: from then on the place is fixed
    const t0 = this.time;
    this.chase = () => {
      const k = clamp((this.time - t0) / hover, 0, 1);
      this.shade.at.set(foe.pos.x, foe.pos.y + 0.12 + Math.max(0, flood.level.value - 0.1), foe.pos.z); this.shade.power = k * 1.1; this.shade.size = 3.4 - k * 1.2;
    };
    this.after(hover, () => {
      if (!this.hanging) return;
      this.chase = null;
      const to = V(foe.pos.x, 0, foe.pos.z), stone = STONES.find((s) => Math.hypot(s.x - to.x, s.z - to.z) < s.r + 0.1);
      if (stone) to.set(stone.x, 0, stone.z);
      const far = Math.hypot(to.x - arena.x, to.z - arena.z);
      if (far > arena.r - 0.6) to.set(arena.x + ((to.x - arena.x) / far) * (arena.r - 0.6), 0, arena.z + ((to.z - arena.z) / far) * (arena.r - 0.6));
      to.y = floorAt(to.x, to.z);
      const w = this.warn({ shape: 'circle', radius: 2.0 }, to, lead), away = Math.atan2(to.x - this.pos.x, to.z - this.pos.z);
      this.tell('warn', 'dive', to);
      this.after(lead - 0.3, () => {
        if (!this.hanging) return;
        this.hanging = false;
        // its bill lands in the middle of the mark, its feet behind it
        this.heading = away; this.pos.set(to.x - Math.sin(away) * 2.9, 0, to.z - Math.cos(away) * 2.9); this.pos.y = floorAt(this.pos.x, this.pos.z);
        this.shiftBy(0, 0); this.heading = Math.atan2(to.x - this.pos.x, to.z - this.pos.z);
        this.body.plant(this.pos, this.heading);
        this.play('down', {
          then: () => {
            this.aloft = false; this.shade.power = 0; this.state = 'move';
            this.thud(to, 2, 1.8); this.wade(to, 2.2); this.wade(this.pos, 1.2); this.tell('blow', stone ? 'stuck' : 'dive', to);
            for (const p of this.under(w, 0.2)) this.strike('dive', 9, 1.7, p);
            if (stone) { this.open_ = true; this.shake = 1; this.play('stuck', { end: STUCK + 1.0, cues: [[4.1, () => { this.open_ = false; this.tell('blow', 'free', to); }]] }, 0.05); if (!this.marvelled) { this.marvelled = true; this.speak(LINES.stuck); } }
            else {
              if (this.part) this.ripple(0.62, to, 7.5, 1.35);
              this.play('splash', left > 1 ? { end: 1.35, then: () => { this.state = 'move'; this.tell('warn', 'fly'); this.dive(left - 1); } } : {}, 0.05);
            }
          },
        }, 0.02);
      });
    });
  }
  private hanging = false; private chase: (() => void) | null = null;

  /** Pours out its belly until the court is under water. It harms nobody by itself. */
  private pour() {
    this.wetFor = 0; this.sinceSurge = TIDE.every - TIDE.first;
    this.play('pour', {
      cues: [[BLOW.pour, () => { this.tide = PLAN[this.part].flood; this.pace = 0.16; this.tell('blow', 'pour', this.pos); }]],
      follow: () => {
        const a = this.act!, on = a.t > 0.8 && a.t < 2.9;
        this.spray.jet = damp(this.spray.jet, +on, 9, 1 / 60); this.spray.to.copy(this.at(0, 4.6)); this.spray.arch = 0.1; this.spray.wide = 0.5;
        if (on) { for (let i = 0; i < 3; i++) this.spray.drop(this.spray.to, V((rnd() - 0.5) * 4, 1 + rnd() * 2.6, (rnd() - 0.5) * 4), 0.7, this.time); if (rnd() < 0.08) this.wade(this.spray.to, 1.1); }
      },
    });
  }

  /** Strikes the water with its foot, and everything standing in it feels it. The dry stones are safe. */
  private surge() {
    const wait = SURGE[this.part], t0 = this.time;
    this.sinceSurge = 0; this.surging = { start: t0, end: t0 + wait };
    flood.heart.value.copy(this.pos);
    this.play('surge', {
      speed: 2.18 / wait, aim: 1.6,
      follow: () => { if (this.surging) flood.charge.value = clamp((this.time - t0) / wait, 0.001, 1); },
      cues: [[2.18, () => {
        this.surging = null; flood.charge.value = 0; flood.struck.value = 1;
        this.wade(this.pos, 2.4); this.s.fx.jolt(V(0, -3, 0.6)); this.tell('blow', 'surge', this.pos);
        for (let i = 0; i < 6; i++) { const a = rnd() * 6.283, d = 2.5 + rnd() * 3.6, p = V(arena.x + Math.cos(a) * d, 0, arena.z + Math.sin(a) * d); this.after(0.03 + d * 0.02, () => this.wade(p.setY(floorAt(p.x, p.z)), 0.9)); }
        for (const p of this.prey) if (this.wet(p.pos)) this.strike('surge', 6, 1.8, p);
      }]],
    });
  }
  /** Whether the water would carry the blow to someone standing here. The rim of the flood is part of it. */
  wet(p: { x: number; z: number }) { return !dryStone(p.x, p.z, 0.12) && Math.hypot(p.x - arena.x, p.z - arena.z) < arena.r + 0.6; }

  /** Drinks the court dry and mends while it does. Hit hard enough, it chokes. */
  private drink() {
    this.drunk = 0;
    this.play('drink', {
      end: DRINK.lasts + 1.5, cues: [[BLOW.drink, () => { this.open_ = true; this.tide = 0; this.pace = PLAN[this.part].flood / (DRINK.lasts - 0.4); this.tell('blow', 'drink', this.tip()); }], [DRINK.lasts + 0.5, () => { this.open_ = false; }]],
      follow: () => {
        if (!this.open_) return;
        const m = this.tip();
        if (rnd() < 0.5) { const a = rnd() * 6.283, d = 0.8 + rnd() * 1.6; this.spray.drop(V(m.x + Math.cos(a) * d, m.y + 0.1, m.z + Math.sin(a) * d), V(-Math.cos(a) * d * 1.8, 1.6, -Math.sin(a) * d * 1.8), 0.5, this.time); }
      },
    });
  }

  /** Everything it was about to do goes down the wrong way. */
  protected topple() { this.drop(); this.state = 'move'; this.choke(this.balance.opens); }

  private choke(seconds: number = DRINK.choked) {
    this.open_ = true; this.shake = 1; this.pace = 0.3;
    this.wade(this.tip(), 1.6);
    this.tell('blow', 'choke', this.tip());
    this.s.fx.jolt(V(0, 1.4, 0));
    this.play('choke', {
      end: seconds, cues: [0.12, 1.05, 2.15].map((t): [number, () => void] => [t, () => { const m = this.tip(), to = V(Math.sin(this.heading), 0, Math.cos(this.heading)); for (let i = 0; i < 26; i++) this.spray.drop(m, to.clone().multiplyScalar(1 + rnd() * 3.4).add(V((rnd() - 0.5) * 2.2, 1 + rnd() * 3, (rnd() - 0.5) * 2.2)), 1.0, this.time); this.tell('blow', 'cough', m); }]),
    }, 0.06);
  }

  // ------------------------------------------------------------ the course of the fight

  /** The hero has come close: the first time they meet, later it only wakes. */
  private greet() { if (!this.s.perform?.('boss/heron/meet', this.scenes.meet())) this.wake(); }

  /** For the scene of the first meeting: it plays its part and nothing can hurt it. */
  meet() { this.state = 'meet'; this.play('meet'); }

  /** `met`: it is awake already and has said its piece. */
  wake(met = false) {
    const line = this.greeting(LINES);
    this.state = 'wake';
    this.tell('start');
    this.after(1.4, () => { this.bar.show(true); if (!met) this.bar.say(line, this.time); });
    this.play('wake', { cues: [[BLOW.land, () => { this.wade(this.at(0, 0.8), 1.8); this.s.fx.billow(this.at(0, 1), 2.4, 14); this.s.fx.jolt(V(0, -1.4, 0.8)); this.tell('blow', 'land', this.pos); }]], then: () => { this.state = 'ready'; this.rest = 0.4; } });
    if (met) { this.act!.t = 0.95; this.act!.end += 1.5; } // stands a moment longer, until the player has the hero back
  }

  /** Ends whatever it was doing, wherever it was. */
  private drop() {
    this.calmDown();
    this.open_ = this.aloft = this.hanging = false; this.chase = null; this.aiming = null; this.surging = null; this.shade.power = 0;
    flood.charge.value = 0;
    this.vel.set(0, 0, 0);
  }

  /** The next part begins: some of what it kept escapes to the hero, and it floods the court. */
  private shift() {
    this.drop();
    this.part++;
    this.state = 'shift';
    this.tell('phase');
    this.after(0.4, () => this.bar.say(this.part === 1 ? LINES.phase2 : LINES.phase3, this.time));
    this.play('burst', {
      cues: [[BLOW.burst, () => {
        const { hero, fx } = this.s;
        this.wade(this.at(0, 0.4), 2.6); fx.billow(this.pos, 3, 16); fx.jolt(V(0, -1.8, 0.6)); this.shake = 1; this.tell('blow', 'burst', this.pos);
        for (const p of this.prey) if (this.near(this.pos, p) < 5) this.blow('gust', 0, 11, 1, p);
        hero.health.heal(MERCY);
        fx.stream(this.body.point('body'), hero.pos.clone().setY(hero.pos.y + 1.1), MOON);
        fx.burst(hero.pos.clone().setY(hero.pos.y + 1), MOON, 0.7, hero.pos.y);
      }]],
      then: () => { this.begin('pour'); },
    });
  }

  /** Beaten. The Glare goes out of its water; it walks into the pool and remembers what it was made for. */
  private soften() {
    const { owe, fx } = this.s;
    this.drop();
    this.state = 'calm'; this.shake = 1; this.tide = 0; this.pace = 0.07;
    this.tell('calm');
    this.s.opened(this.kind);
    this.bar.show(false);
    fx.burst(this.body.point('body'), MOON, 1, this.pos.y);
    this.play('soften', { then: () => { this.walking = true; } }, 0.1);
    this.after(1.6, () => this.bar.say(LINES.calm, this.time, 3.6));
    const drops: Rarity[] = ['legendary', 'rare', 'rare', 'magic', 'magic', 'common'];
    const throws = owe(drops, REWARD); // stored together with the victory, so closing the game now costs neither and gives neither twice
    found.add(FREED);
    this.give = () => { this.give = null; drops.forEach((_, i) => this.after(i * 0.16, () => {
      const a = home.heading - 1.1 + i * 0.44, d = 2.6 + (i % 2) * 1.2, at = V(arena.x + Math.sin(a) * d, 0, arena.z + Math.cos(a) * d); // on open ground, away from the pool
      throws[i](this.body.point('body', 0, 0.4, 0.6), at.setY(floorAt(at.x, at.z) + 0.05));
    })); };
    if (!this.s.perform?.('boss/heron/free', this.scenes.free())) this.after(1.4, () => this.give?.());
  }

  /** At its place in the pool: bill up, then the water runs, and the court flowers. */
  private settle() {
    this.walking = false;
    this.pos.x = rested.x; this.pos.z = rested.z; this.heading = rested.heading; this.vel.set(0, 0, 0);
    this.body.plant(this.pos, this.heading);
    this.play('settle', {
      cues: [[2.0, () => { this.pouring = 1; this.blossom.open(this.time, BASIN); this.tell('blow', 'fount', BASIN); this.s.fx.burst(BASIN.clone(), MOON, 0.8, BASIN.y); }]],
      then: () => { this.finish(); this.bar.say(LINES.end, this.time, 4.4); this.tell('end'); if (!this.told) this.after(4.9, () => this.bar.say(LINES.wick, this.time, 5)); },
    }, 0.6);
  }

  /** The wick of the village lamp goes to the hero, as a small light. */
  handOver() {
    const { fx, hero } = this.s, to = hero.pos.clone().setY(hero.pos.y + 1.1);
    this.told = true;
    fx.stream(this.body.point('head', 0, 0, 1), to, GOLD);
    this.after(0.7, () => fx.burst(to, GOLD, 0.6, hero.pos.y));
  }

  private finish() {
    this.done = true;
    Object.assign(this.block, { x: this.pos.x, z: this.pos.z });
    BLOCKERS.push(this.block);
  }

  /** Puts it in its place at once, for coming back. */
  private stand() {
    this.state = 'calm'; this.pouring = 1; this.fade = 1;
    this.pos.set(rested.x, floorAt(rested.x, rested.z), rested.z); this.heading = rested.heading;
    this.pose.set(FOUNT);
    this.body.plant(this.pos, this.heading);
    this.body.glow.tint.copy(MOON); this.spray.glare.value = 0; this.body.fill = 0.55;
    this.blossom.open(-99, BASIN);
    this.finish();
    this.s.opened(this.kind);
  }

  /** The hero fell or walked off: it drinks up its flood and goes back to sleep, mended. */
  leave() {
    if (!this.fighting) return;
    this.drop();
    this.act = null; this.ease(0.4);
    this.state = 'leave'; this.tide = 0; this.pace = 0.2;
    this.bar.show(false);
    this.health.heal(this.health.max);
    this.part = 0;
    this.tell('reset');
  }

  // ------------------------------------------------------------ choosing what to do

  private think(dt: number) {
    const { hero } = this.s, foe = this.quarry(), d = this.near(this.pos, foe), close = this.near(this.pos), off = this.turn(dt, foe.pos, 2.4), P = PLAN[this.part], flooded = this.tide > 0;
    this.rest -= dt * DIFFICULTY.bossTempo;
    this.hugged = close < 2.3 ? this.hugged + dt : Math.max(0, this.hugged - dt);
    if (hero.down) { this.walk(dt, null, 0); return; }
    this.walk(dt, d > 4.4 ? foe.pos : null, 1.9 * P.speed);
    if (this.rest > 0) return;
    this.closing += dt;
    let pick: MoveName | null = null;
    if (P.flood && !flooded && this.dryFor > TIDE.dry) pick = 'pour';
    else if (flooded && this.wetFor > TIDE.stay) pick = 'drink';
    else if (flooded && this.sinceSurge > TIDE.every && this.wetFor < TIDE.stay - 2) pick = 'surge';
    else if (this.hugged > 3.4) { pick = this.part && this.lastMove !== 'dive' && rnd() < 0.5 ? 'dive' : 'beat'; this.hugged = 0; }
    else {
      const fits: Record<MoveName, boolean> = { stab: d < 6 && Math.abs(off) < 0.5, beat: d < 4.4 && Math.abs(off) < 1, jet: d > 2, dive: true, pour: false, surge: false, drink: false };
      const all = (Object.entries(P.moves) as [MoveName, number][]).filter(([m]) => fits[m] && !(m === this.lastMove && (this.again > 0 || m !== 'stab')));
      if (all.length && (d < 6 || this.closing > 0.8)) { let r = rnd() * all.reduce((n, [, w]) => n + w, 0); pick = all.find(([, w]) => (r -= w) <= 0)?.[0] ?? all[0][0]; }
    }
    if (pick) this.begin(pick);
  }

  /** Starts a move now. Also used by tools/boss.mjs to look at one move at a time. */
  begin(m: MoveName) {
    this.spent();
    this.again = m === this.lastMove ? this.again + 1 : 0;
    this.lastMove = m; this.closing = 0; this.vel.set(0, 0, 0);
    this.state = 'move';
    this.tell('warn', m === 'dive' ? 'fly' : m);
    this[m]();
  }

  update(dt: number, t: number) {
    if (this.gone) return;
    const { hero } = this.s, { body, spray } = this, far = this.near(this.pos), seen = far < 38;
    this.time = t;
    body.mesh.visible = this.glow.mesh.visible = spray.group.visible = seen;
    if (far > 44 && (this.state === 'asleep' || this.done)) return;
    this.aiming = null;
    this.runLater(t);

    if (this.state === 'asleep') {
      if (far > PLACE.wake + 2) this.wary = false;
      if (!this.wary && far < PLACE.wake && !hero.down) this.greet();
    } else if (this.state === 'ready') this.think(dt);
    else if (this.state === 'leave' || this.walking) {
      const to = this.walking ? rested : home;
      if (Math.hypot(this.pos.x - to.x, this.pos.z - to.z) > 0.25) { this.walk(dt, to, 2.2); this.turn(dt, to, 2.6); }
      else {
        this.vel.set(0, 0, 0);
        const d = wrap(to.heading - this.heading);
        this.heading += clamp(d, -1.8 * dt, 1.8 * dt);
        if (Math.abs(d) < 0.03) { if (this.walking) this.settle(); else { this.state = 'asleep'; this.wary = true; this.ease(1.4); } }
      }
    }
    if (this.fighting) {
      this.away = Math.hypot(hero.pos.x - arena.x, hero.pos.z - arena.z) > PLACE.leash || hero.health.dead ? this.away + dt : 0;
      this.remark(LINES.fell);
      if (this.away > 1.2) this.leave();
    }
    if (this.act?.name === 'drink' && this.open_) this.health.heal(Math.max(0, Math.min(this.health.max * DRINK.heal * dt, this.health.max * (PARTS[this.part - 1] ?? 1) - this.health.current))); // never back into the part before
    this.chase?.();
    this.spread(DAMAGE.wave);
    if (!this.aloft) this.part_(dt);

    // --- the tide
    const { level, struck } = flood, wet = this.tide > 0;
    level.value += clamp(this.tide - level.value, -this.pace * dt, this.pace * dt);
    struck.value = damp(struck.value, 0, 4.5, dt); if (struck.value < 0.004) struck.value = 0;
    this.wetFor = wet ? this.wetFor + dt : 0; this.dryFor = wet ? 0 : this.dryFor + dt; this.sinceSurge += dt;
    this.marks.forEach((m, i) => { const s = STONES[i]; m.power = damp(m.power, this.surging && s.h > level.value + 0.04 ? 2.4 + 0.8 * Math.sin(t * 7) : 0, 8, dt); });

    // --- pose
    const { want } = this;
    if (this.act) {
      const a = this.advance(dt, this.act);
      if (a) {
        if (this.state !== 'calm') { this.open_ = false; this.ease(0.35); this.state = 'ready'; this.rest = PLAN[this.part].rest * (0.8 + rnd() * 0.4); }
        a.then?.();
      }
    } else if (!this.hanging) want.set(this.state === 'asleep' ? SLEEP : this.state === 'calm' && this.done ? FOUNT : GUARD);
    if (this.act?.name !== 'jet' && this.act?.name !== 'pour' && !this.pouring) spray.jet = damp(spray.jet, 0, 14, dt);
    const breath = Math.sin(t * (this.fighting ? 2.2 : 1.1)), pace = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 2), aim = this.aiming as { yaw: number; pitch: number } | null;
    want[AT.head + 1] += breath * 0.03; want[AT.hip + 1] += breath * 0.012;
    if (!this.act && !this.hanging) { // a wading bird holds its head still, then moves it on
      want[AT.head + 2] += Math.sin(t * 4.4) * 0.16 * pace; want[AT.face + 1] += this.state === 'asleep' ? 0 : Math.sin(t * 0.8) * 0.12;
    }
    if (aim) { const c = Math.cos(aim.yaw), s = Math.sin(aim.yaw), z = want[AT.head + 2]; want[AT.head] = s * z; want[AT.head + 2] = c * z; want[AT.face + 1] = aim.yaw; }
    this.settlePose(dt);

    this.pos.y = damp(this.pos.y, floorAt(this.pos.x, this.pos.z), 10, dt);
    if (this.pose[AT.tuck] < 0.05) body.step(dt, this.pos, this.heading, this.vel, PLAN[this.part].speed); else body.plant(this.pos, this.heading);

    // --- light and water: pink while it hoards, clear as the moon once it pours
    this.shake = damp(this.shake, 0, 3.5, dt);
    const g = body.glow, calm = this.state === 'calm', asleep = this.state === 'asleep' || this.state === 'meet' && this.act!.t < 6.5;
    g.flash = damp(g.flash, 0, 14, dt);
    g.tint.lerp(calm ? MOON : PINK, 1 - Math.exp(-(calm ? 1.6 : 3) * dt));
    spray.glare.value = damp(spray.glare.value, calm ? 0 : 1, 2, dt);
    body.fill = damp(body.fill, calm ? (this.pouring ? 0.55 : 0.5) : 0.16 + 0.84 * this.health.ratio, 2.5, dt);
    g.power = damp(g.power, calm ? 1.5 : asleep ? 0.6 + 0.15 * breath : 1.5 + this.part * 0.25 + (this.open_ ? 1 : 0) + (this.surging ? 1.2 : 0), 7, dt);
    body.solve(this.pose, this.pos, this.heading, this.shake + this.part * 0.08 * +this.fighting, t);
    if (this.pouring) {
      spray.jet = damp(spray.jet, 0.8, 3, dt); spray.to.copy(BASIN); spray.arch = 0.35; spray.wide = 0.3;
      if (seen && rnd() < dt * 40) spray.drop(BASIN, V((rnd() - 0.5) * 2, 1 + rnd() * 1.6, (rnd() - 0.5) * 2), 0.6, t);
    }
    if (spray.jet > 0.01) spray.from.copy(body.point('head', 0, -0.06, 1.3));
    this.blossom.update(t);
    this.heart.at.copy(body.point('water', 0, 0.45, 0)); this.heart.power = this.aloft ? 0 : asleep ? 0.05 : calm ? 0.16 : 0.2 + this.part * 0.03;
    this.spill.at.set(this.pos.x, this.pos.y + 0.14 + level.value, this.pos.z); this.spill.power = this.aloft ? 0 : asleep ? 0.1 : calm ? 0.3 : 0.15;
    this.glow.update(); spray.update(t);
    if (!seen) this.glow.mesh.visible = false;
    this.poise(dt);
    this.voice();
    this.bar.update(dt, t);
  }

  /** Nobody can stand between its legs: it moves them aside gently. */
  private part_(dt: number) {
    const { hero } = this.s, x = hero.pos.x - this.pos.x, z = hero.pos.z - this.pos.z, d = Math.hypot(x, z);
    if (this.state !== 'asleep' && !this.done && d < 0.75 && d > 0.01) glide(hero.pos, (x / d) * 3 * dt, (z / d) * 3 * dt, hero.radius);
  }

  /** Takes it off the map. */
  dispose() {
    if (this.fighting) this.tell('reset');
    this.gone = true;
    this.drop();
    flood.level.value = flood.struck.value = 0;
    this.s.fight.remove(this);
    const i = BLOCKERS.indexOf(this.block);
    if (i >= 0) BLOCKERS.splice(i, 1);
    this.glow.dispose(); this.spray.dispose(); this.blossom.dispose();
    this.body.dispose();
    this.bar.dispose();
  }
}
