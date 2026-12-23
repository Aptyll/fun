import * as THREE from 'three';
import { DIFFICULTY } from '../../game/difficulty';
import { lakeDist } from '../../maps/bellfrost/plan';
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
import { SheepBody } from './body';
import { AT, BELL_LOW, blank, BLOW, type ClipName, CLIPS, FREE, GUARD, REST, RUN, SLEEP } from './poses';
import { type Ball, type Hole, LakeIce, Whiteout } from './snow';
import { ARMOUR, BELL, DAMAGE, HEALTH, HOLE, KICK, LINES, MERCY, type MoveName, NAME, PACE, PARTS, PLACE, PLAN, REWARD, SNOWBALL, STORM } from './tuning';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = Math.random, clamp = THREE.MathUtils.clamp;
const { arena, home } = PLACE, ICE = new THREE.Color(0.45, 0.80, 1.0), SNOW = new THREE.Color(0.80, 0.86, 1.0), NOWHERE = 1e5;
/** Snow thrown up from the ice, in the shade of the pass. */
const DRIFT = new THREE.Color(0.40, 0.46, 0.60);
const FREED = 'boss/bellwether';

type State = 'asleep' | 'wake' | 'ready' | 'move' | 'run' | 'shift' | 'leave' | 'calm';
interface Snowball extends Ball { row: Row; vx: number; vz: number; fighter: Fighter; pool: Light; drop: number }
/** A line of snowballs that rolls over the lake together. It hits once. */
interface Row { wait: number; hit: Set<Prey>; told: boolean }
interface Break extends Hole { warn: Telegraph | null; block: { x: number; z: number; r: number } }

/**
 * Bellfrost's boss: the sheep that led travellers over the pass, lost since the great bell fell silent. It never stands still for long.
 * Its weak spot is the bell at its throat: whenever its head hangs low, blows on the bell knock off the ice, and once it rings the sheep stops to listen.
 * Tuning is in tuning.ts, poses in poses.ts, its body in body.ts, ice and snow in snow.ts.
 */
export class Bellwether extends Boss<ClipName> {
  readonly kind = 'bellwether'; readonly radius = 1.45; readonly height = 3.6; readonly surface = 'stone' as const; // chips of ice and puffs of snow, never a wound
  readonly pos = V(home.x, 0, home.z);
  readonly health = new Health(HEALTH);
  heading = home.heading;
  state: State = 'asleep';
  protected readonly dust = DRIFT; protected readonly clips = CLIPS; protected readonly ring = arena; protected readonly parts = PARTS; protected readonly travelAt = AT.travel;
  protected bar = new BossBar(NAME, this.health, PARTS, this.balance);
  protected pose: Pose = SLEEP.slice(); protected from: Pose = SLEEP.slice(); protected want: Pose = blank();
  private ice = new LakeIce(HOLE.most, (SNOWBALL.side * 2 + 1) * 3, HOLE.radius);
  private white: Whiteout; private glow: PropGlow;
  private lantern: Light; private warm: Light; private chime: Light; private mark: Light; private pools: Light[];
  private holes: Break[] = []; private balls: Snowball[] = [];
  private look: [number, number] = [0, 0];
  private rest = 0; private lastMove = ''; private again = 0; private behind = 0; private did: Partial<Record<MoveName, number>> = {}; private way = 1; private away = 0; private sinceStorm = 0;
  private storm = false; private hidden = false;
  private runs = 0; private ran = 0; private readonly struck = new Set<Prey>(); private lane: Telegraph | null = null;
  private crust = BELL.crust; private tapped = 0; private rang = -99; private listening = false;
  private shake = 0; private wary = false; private gone = false; private settling = false; private roam = 0; private lying = false; private lastT = 0;
  /** Its head and its hind quarters are solid too. */
  private solid = [{ x: NOWHERE, z: NOWHERE, r: 0.62 }, { x: NOWHERE, z: NOWHERE, r: 1.15 }];

  private constructor(s: Stage, private body: SheepBody) {
    super(s);
    s.scene.add(body.mesh, this.ice.group);
    this.white = new Whiteout(s.pipe, STORM.sight);
    this.glow = new PropGlow(s.pipe);
    s.glow.add(this.white.mesh, this.glow.mesh);
    this.lantern = this.glow.add(Shine.Halo, V(), body.glow.tint, 1.5); this.warm = this.glow.add(Shine.Pool, V(), body.glow.tint, 4.6);
    this.chime = this.glow.add(Shine.Halo, V(), GOLD, 1.3); this.mark = this.glow.add(Shine.Seal, V(), GOLD, 0.85);
    this.pools = Array.from({ length: (SNOWBALL.side * 2 + 1) * 3 }, () => this.glow.add(Shine.Pool, V(), PINK, 1.35));
    body.onStep = (at, fast) => { s.fx.billow(at, fast ? 0.9 : 0.5, fast ? 5 : 3, DRIFT); if (fast && this.near(at) < 9) s.fx.jolt(V(0, -0.5, 0)); this.tell('blow', 'step', at); };
    this.pos.y = floorAt(this.pos.x, this.pos.z);
    BLOCKERS.push(...this.solid);
    body.plant(this.pos, this.heading);
    body.solve(this.pose, this.pos, this.heading, this.look, 0, 0, 0);
    this.ice.ready();
    if (found.has(FREED)) this.stand(); else { s.fight.add(this); s.fight.add(this.target); }
  }

  /** Downloads it and puts it at its place. */
  static async arrive(stage: Stage) {
    const [k, j] = await Promise.all([
      kit('bellwether', { hero: true, rim: 0.5, color: 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.12))*0.94; diffuseColor.rgb *= 1.0 - 0.9*texture2D(emissiveMap, vEmissiveMapUv).r;' }), // the light's own colour only, no white paint under it
      fetch(url('models/bellwether.json')).then((r) => r.json() as Promise<Joints>),
    ]);
    return new Bellwether(stage, new SheepBody(k, j));
  }

  // ------------------------------------------------------------ as a fighter

  /** It stands and listens, or its balance broke: the moment to strike. */
  get open() { return this.helpless; }
  /** Its forelegs are through the ice, it listens, or it is on its knees. */
  protected get helpless() { return this.listening || this.balance.open || this.act?.name === 'stuck'; }
  get armour() { return this.open ? ARMOUR.open : ARMOUR.wool; }
  get safe() { return this.state === 'shift' || this.state === 'leave'; }
  get fighting() { return this.state !== 'asleep' && this.state !== 'leave' && this.state !== 'calm'; }
  /** The bell hangs low enough to strike. */
  /** Not while its balance is broken: one opening must not lead straight into the next. */
  get low() { if (this.balance.open) return false; const a = this.act, w = a && this.state === 'move' && BELL_LOW[a.name]; return !!w && this.crust > 0 && a.t > w[0] && a.t < w[1]; }
  /** Where to stand for it, on the ground. */
  get bell() { const p = this.body.point('bell', 0, -0.5, 0); return p.setY(floorAt(p.x, p.z)); }
  /** The bell can also be struck by itself. */
  private target: Fighter = { side: 'prop', kind: 'bell', pos: V(NOWHERE, 0, NOWHERE), radius: 0.6, height: 1, health: new Health(1e9), surface: 'metal', weight: Infinity, hurt: (hit) => { if (hit.from === this.s.hero && !hit.echo && !hit.lingering) this.tap(); } };

  hurt(hit: Hit) {
    this.body.glow.flash = this.open ? 0.8 : 0.4;
    this.shake = Math.max(this.shake, this.open ? 0.5 : 0.25);
    if (hit.fatal) return this.soften();
    if (this.state === 'asleep') return this.wake();
    if (this.part < PARTS.length && this.health.ratio <= PARTS[this.part]) return this.shift();
    if (hit.broke) return this.topple();
    if (hit.from === this.s.hero && !hit.echo && !hit.lingering) this.tap();
  }

  /** Sinks down on the ice with its head low, out of breath. */
  protected topple() {
    this.calmDown(); this.clear();
    this.vel.set(0, 0, 0); this.up = 0; this.shake = 1; this.state = 'move';
    this.play('pant', { end: this.balance.opens }, 0.08);
  }

  /** A blow from in front while its head hangs: ice comes off the bell. */
  private tap() {
    if (!this.low || this.time - this.tapped < 0.22 || this.near(this.bell) > BELL.reach) return;
    this.tapped = this.time;
    this.chip(--this.crust);
    if (this.crust > 0) return;
    // it rings, clear over the lake
    this.tell('blow', 'ring', this.pos);
    this.rang = this.time;
    this.calmDown(); this.clear();
    this.vel.set(0, 0, 0); this.state = 'move'; this.listening = true;
    this.s.hero.health.heal(MERCY.bell);
    this.play('listen', { end: BELL.listen, then: () => { this.listening = false; this.regrow(); } }, 0.12);
  }

  private chip(k: number) {
    const at = this.body.point(`rime${k}`, 0, -0.45, 0), { fx } = this.s;
    this.body.crust[k] = 0;
    this.body.bell.vx += 4 + (BELL.crust - k) * 2; this.body.bell.vz += (rnd() - 0.5) * 6;
    for (let i = 0; i < 2; i++) fx.impact(at.clone().add(V((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5)), { surface: 'arcane', tint: ICE, dir: V(rnd() - 0.5, 0.8, rnd() - 0.5), power: 1.1, floor: this.pos.y });
    fx.burst(at, GOLD, 0.35, this.pos.y);
    if (k > 0) this.tell('blow', 'chip', at);
  }

  private regrow() { this.crust = BELL.crust; }

  private strike(kind: keyof typeof DAMAGE, push: number, power: number, who?: Prey) { return this.blow(kind, DAMAGE[kind], push, power, who); }

  // ------------------------------------------------------------ the ice

  /** The ice creaks at a spot, then gives way. */
  private crack(x: number, z: number, wait = 0) {
    if (lakeDist(x, z) > -1.5 || Math.hypot(x - arena.x, z - arena.z) > arena.r || this.holes.some((h) => Math.hypot(h.at.x - x, h.at.z - z) < HOLE.radius * 2.1) || this.holes.length >= HOLE.most) return;
    const at = V(x, floorAt(x, z), z), h: Break = { at, stage: 0, seed: rnd(), warn: null, block: { x, z, r: HOLE.radius * 0.82 } };
    this.holes.push(h);
    this.after(wait, () => {
      if (!this.fighting) return;
      h.warn = this.warn({ shape: 'circle', radius: HOLE.radius }, at, HOLE.creak);
      this.tell('warn', 'crack', at);
    });
  }

  private melt(dt: number) {
    const { fx } = this.s;
    this.holes = this.holes.filter((h) => {
      if (h.stage < 1) {
        if (!h.warn) return this.fighting;
        if (!this.fighting) return false;
        h.stage = h.warn.progress * 0.99;
        if (h.warn.progress < 1) return true;
        h.stage = 1;
        fx.billow(h.at, HOLE.radius, 10, DRIFT);
        fx.impact(h.at.clone().setY(h.at.y + 0.2), { surface: 'arcane', tint: ICE, dir: V(0, 1, 0), power: 1.3, floor: h.at.y });
        fx.jolt(V(0, -1.2, 0)); this.tell('blow', 'crack', h.at);
        for (const p of this.under(h.warn, 0.15)) this.strike('crack', 7, 1.45, p);
        BLOCKERS.push(h.block);
        return true;
      }
      h.stage += dt / (this.fighting ? HOLE.open : 2);
      if (h.stage > 1.7) this.unblock(h);
      return h.stage < 2;
    });
  }

  private unblock(h: Break) { const i = BLOCKERS.indexOf(h.block); if (i >= 0) BLOCKERS.splice(i, 1); }
  private freeze(h: Break) { this.unblock(h); h.stage = Math.max(h.stage, 1.72); }

  // ------------------------------------------------------------ snowballs

  /** A row of snowballs, with one gap to slip through near the hero. Any blow bursts a ball. */
  private row(wait: number, last: { gap: number }) {
    const { fight } = this.s, { foe } = this, a = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z), dx = Math.sin(a), dz = Math.cos(a), { side, apart, radius, speed } = SNOWBALL;
    const row: Row = { wait, hit: new Set(), told: false };
    // the gap lies two or three steps aside, not where the hero stands already, and never where the last one was
    let gap = 0;
    for (let n = 0; n < 12; n++) { gap = (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 2)) + (rnd() < 0.5 ? 0 : -1); if (gap !== last.gap) break; }
    last.gap = gap;
    for (let i = -side; i <= side; i++) {
      if (i === gap || i === gap + 1) continue;
      const off = i * apart, x = this.pos.x - dx * 0.6 + dz * off, z = this.pos.z - dz * 0.6 - dx * off;
      const pool = this.pools.find((p) => !this.balls.some((b) => b.pool === p));
      if (!pool || lakeDist(x, z) > 1.2) continue;
      const at = V(x, 0, z), b: Snowball = {
        at, turn: new THREE.Quaternion(), size: 0.01, row, vx: dx * speed, vz: dz * speed, pool, drop: 2.2 + Math.abs(i) * 0.1,
        fighter: { side: 'prop', kind: 'snowball', pos: at, radius: radius * 0.8, height: 1.4, health: new Health(1), surface: 'arcane', weight: Infinity, hurt: () => this.burst(b) },
      };
      this.balls.push(b);
      fight.add(b.fighter);
    }
  }

  private burst(b: Snowball) {
    const i = this.balls.indexOf(b);
    if (i < 0) return;
    this.balls.splice(i, 1); b.pool.power = 0;
    this.s.fight.remove(b.fighter);
    this.s.fx.billow(b.at.clone().setY(b.at.y - 0.4), 1.0, 7, DRIFT);
    for (let k = 0; k < 3; k++) this.s.fx.puff(b.at.clone(), V((rnd() - 0.5) * 2.5, 1 + rnd(), (rnd() - 0.5) * 2.5), 0.7, 0.7, SNOW);
    this.tell('blow', 'puff', b.at);
  }

  private roll(dt: number) {
    const { radius } = SNOWBALL, axis = V();
    for (const b of [...this.balls]) {
      const ground = floorAt(b.at.x, b.at.z);
      b.size = Math.min(radius, b.size + dt * 2.4);
      b.drop = Math.max(0, b.drop - dt * 5);
      b.pool.at.set(b.at.x, ground + 0.12, b.at.z); b.pool.power = 0.9;
      const rolling = b.row.wait <= 0, tremble = rolling ? 0 : Math.sin(this.time * 40 + b.at.x * 5) * 0.03;
      b.at.y = ground + b.size * 0.9 + b.drop + tremble;
      if (!rolling) continue;
      b.at.x += b.vx * dt; b.at.z += b.vz * dt;
      b.turn.premultiply(new THREE.Quaternion().setFromAxisAngle(axis.set(b.vz, 0, -b.vx).normalize(), (Math.hypot(b.vx, b.vz) * dt) / radius));
      if (rnd() < dt * 3) this.s.fx.billow(b.at.clone().setY(ground), 0.4, 2, DRIFT);
      const met = this.prey.filter((p) => !b.row.hit.has(p) && !p.down && Math.hypot(b.at.x - p.pos.x, b.at.z - p.pos.z) < radius + 0.22);
      if (met.length) {
        for (const p of met) if (this.strike('snowball', 6, 1.2, p)) b.row.hit.add(p);
        if (met.some((p) => b.row.hit.has(p))) this.burst(b);
        continue;
      }
      if (lakeDist(b.at.x, b.at.z) > 1.4 || Math.hypot(b.at.x - arena.x, b.at.z - arena.z) > arena.r + 5) this.burst(b);
    }
    for (const r of new Set(this.balls.map((b) => b.row))) { r.wait -= dt; if (r.wait <= 0 && !r.told) { r.told = true; this.tell('blow', 'roll', this.pos); } }
  }

  /** Sweeps away what still rolls or falls, and clears the air. */
  private clear() {
    for (const b of [...this.balls]) this.burst(b);
    this.holes = this.holes.filter((h) => h.stage >= 1); // what only creaked holds after all
    this.storm = false; this.hidden = false; this.runs = 0; this.lane = null;
  }

  // ------------------------------------------------------------ moves

  private butt() {
    const { speed } = PLAN[this.part], w = this.warn({ shape: 'lane', length: 5.4, width: 2.7 }, this.pos, BLOW.butt / speed);
    this.play('butt', {
      speed, follow: () => { if (this.act!.t < 0.72) { this.face(5.2); w.at.copy(this.at(0, 0)); w.heading = this.heading; } },
      cues: [[BLOW.butt, () => {
        this.thud(this.at(0, 2.2), 1.4, 1.5); this.tell('blow', 'butt', this.at(0, 2.4));
        for (const p of this.under(w, 0.2)) this.strike('butt', 13, 1.8, p);
      }]],
    });
  }

  /** Leaps to where the hero stands. The ice there cannot take it. */
  private pounce() {
    const { speed, cracks } = PLAN[this.part], { foe } = this, w = this.warn({ shape: 'circle', radius: 2.5 }, foe.pos, BLOW.land / speed), start = V();
    const aim = () => {
      const to = foe.pos.clone(), off = Math.hypot(to.x - arena.x, to.z - arena.z), most = arena.r - 1;
      if (off > most) to.set(arena.x + ((to.x - arena.x) / off) * most, 0, arena.z + ((to.z - arena.z) / off) * most);
      w.at.copy(to.setY(floorAt(to.x, to.z)));
    };
    aim();
    this.play('pounce', {
      speed, follow: () => {
        const { t } = this.act!;
        if (t < 0.62) { this.face(4.5); aim(); }
        if (t > BLOW.leap && t < BLOW.land) {
          const k = (t - BLOW.leap) / (BLOW.land - BLOW.leap);
          this.pos.x = start.x + (w.at.x - start.x) * k; this.pos.z = start.z + (w.at.z - start.z) * k; this.up = Math.sin(Math.PI * k) * 2.1;
        } else this.up = 0;
      },
      cues: [[BLOW.leap, () => { start.copy(this.pos); this.s.fx.billow(this.pos, 1.8, 12, DRIFT); this.tell('blow', 'leap', this.pos); }], [BLOW.land, () => {
        this.up = 0;
        this.body.plant(this.pos, this.heading);
        this.thud(this.pos, 2.6, 2); this.tell('blow', 'land', this.pos);
        for (const h of this.holes) if (Math.hypot(h.at.x - this.pos.x, h.at.z - this.pos.z) < 2.4) this.freeze(h);
        for (const p of this.under(w, 0.2)) this.strike('pounce', 11, 1.8, p);
        // cracks run out from where it came down, one of them towards the hero
        const a = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z), far = clamp(this.near(this.pos, foe), 2.7, 4.6);
        for (let i = 0; i < cracks; i++) { const b = a + (i * 6.283) / cracks + (i ? (rnd() - 0.5) * 0.7 : 0), d = i ? 2.7 + rnd() * 2 : far; this.crack(this.pos.x + Math.sin(b) * d, this.pos.z + Math.cos(b) * d, 0.12 + i * 0.12); }
      }]],
    });
  }
  /** Metres off the ground in a leap. */
  private up = 0;

  /** Lashes out behind it at whoever thinks it is safe there. */
  private kick() {
    const speed = Math.min(1.1, PLAN[this.part].speed), w = this.warn({ shape: 'fan', radius: 4.3, arc: 0.95 }, this.pos, BLOW.kick / speed, this.heading + Math.PI);
    this.play('kick', { speed, cues: [[BLOW.kick, () => {
      this.s.fx.billow(this.at(0, -2.8), 1.6, 12, DRIFT); this.s.fx.jolt(V(0.8, -0.8, 0)); this.tell('blow', 'kick', this.at(0, -2.6));
      for (const p of this.under(w, 0.2)) this.strike('kick', 12, 1.6, p);
    }]] });
  }

  /** As far as the lake goes in the way it faces. */
  private reachOut() { let d = 3; for (; d < 17; d += 0.4) { const p = this.at(0, d); if (Math.hypot(p.x - arena.x, p.z - arena.z) > arena.r - 0.7) break; } return d; }

  private run() { this.runs = this.storm ? STORM.runs : PLAN[this.part].runs; this.brace(); }

  private brace() {
    const { speed } = PLAN[this.part], pace = Math.min(1.1, speed), w = this.warn({ shape: 'lane', length: 12, width: 2.9 }, this.pos, BLOW.brace / pace) as Telegraph & { size: { length: number } };
    this.lane = w; this.state = 'move';
    this.play('brace', {
      speed: pace, end: BLOW.brace, follow: () => { if (this.act!.t < 0.72) this.face(6.5); w.at.copy(this.pos); w.heading = this.heading; w.size.length = this.reachOut() + 1.2; },
      then: () => { this.state = 'run'; this.struck.clear(); this.ran = this.reachOut(); this.act = null; this.ease(0.1); this.s.fx.billow(this.at(0, -1), 2, 16, DRIFT); this.tell('blow', 'run', this.pos); },
    });
  }

  private race(dt: number) {
    const { fx } = this.s;
    this.vel.set(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(PACE.run);
    this.pos.addScaledVector(this.vel, dt);
    this.ran -= PACE.run * dt;
    if (rnd() < dt * 40) fx.billow(this.at((rnd() - 0.5) * 1.6, -1), 0.9, 3, DRIFT);
    const nose = this.at(0, 1.2);
    for (const p of this.under(this.lane!, 0.3)) if (!this.struck.has(p) && Math.min(this.near(this.pos, p), this.near(nose, p)) < 1.75) { this.struck.add(p); this.strike('run', 13, 1.9, p); }
    const hole = this.holes.find((h) => h.stage >= 1 && h.stage < 1.68 && Math.hypot(h.at.x - nose.x, h.at.z - nose.z) < HOLE.radius);
    if (hole) { // its forelegs go through: a long moment with the bell down by the ice
      this.storm = false; this.runs = 0; this.vel.set(0, 0, 0); this.state = 'move'; this.shake = 1;
      this.thud(hole.at, 2.4, 2); this.tell('blow', 'stuck', hole.at);
      hole.stage = Math.min(hole.stage, 1.2);
      this.play('stuck', { cues: [[3.7, () => { this.freeze(hole); this.s.fx.billow(hole.at, 1.6, 12, DRIFT); }]] }, 0.06);
    } else if (this.ran <= 0) {
      this.state = 'move'; fx.billow(this.at(0, 1), 2.2, 18, DRIFT); this.tell('blow', 'skid', this.pos);
      if (--this.runs > 0) {
        if (this.storm) this.vanish(); else this.play('skid', { cues: [[0.5, () => this.tell('warn', 'run')]], follow: () => this.face(6), then: () => this.brace() }, 0.08);
      } else { this.storm = false; this.play('pant', {}, 0.1); }
    }
  }

  private flock() {
    const { rows } = PLAN[this.part], last = { gap: 9 };
    this.play('flock', {
      aim: 0.4, end: 0.9 + SNOWBALL.wait + (rows - 1) * SNOWBALL.every,
      cues: Array.from({ length: rows }, (_, i): [number, () => void] => [BLOW.shake + i * SNOWBALL.every, () => { this.shake = 1.1; this.row(SNOWBALL.wait, last); this.tell('blow', 'shake', this.pos); this.s.fx.billow(this.pos, 2.4, 14, DRIFT); }]),
    });
  }

  /** Calls up the snow and is gone in it. Only its lantern shows, and only just before it comes. */
  private blizzard() {
    this.sinceStorm = 0;
    this.play('stamp', { cues: [[0.6, () => { this.storm = true; }], [BLOW.stamp, () => {
      this.thud(this.at(0, 1.4), 3, 1.7); this.tell('blow', 'stamp', this.pos);
      if (this.near(this.pos) < 5) this.blow('gust', 0, 12, 1);
    }]], then: () => { this.runs = STORM.runs; this.state = 'move'; this.vanish(); } });
  }

  private vanish() {
    this.s.fx.billow(this.pos, 2.6, 22, DRIFT);
    for (let i = 0; i < 6; i++) this.s.fx.puff(this.at((rnd() - 0.5) * 2, (rnd() - 0.5) * 3).setY(this.pos.y + 1 + rnd() * 2), V((rnd() - 0.5) * 2, 0.6, (rnd() - 0.5) * 2), 1, 1.6, SNOW);
    this.play('skid', { end: 0.95, cues: [[0.12, () => { this.hidden = true; }]], then: () => {
      // it comes from somewhere else each time, always from well out in the white
      const from = Math.atan2(this.pos.x - arena.x, this.pos.z - arena.z);
      let best = V(), most = -1;
      for (let i = 0; i < 8; i++) {
        const a = from + 1.2 + rnd() * 3.9, p = V(arena.x + Math.sin(a) * (arena.r - 0.8), 0, arena.z + Math.cos(a) * (arena.r - 0.8)), d = Math.min(this.near(p, this.foe), 9) + rnd();
        if (d > most && !this.holes.some((h) => Math.hypot(h.at.x - p.x, h.at.z - p.z) < 2.4)) { most = d; best = p; }
      }
      this.pos.set(best.x, floorAt(best.x, best.z), best.z);
      this.heading = Math.atan2(this.foe.pos.x - best.x, this.foe.pos.z - best.z);
      this.body.plant(this.pos, this.heading);
      this.hidden = false;
      this.tell('warn', 'run');
      this.brace();
    } }, 0.08);
  }

  /** Turns to the hero, faster than it does while walking. */
  private face(rate: number) { this.turn(this.step, this.foe.pos, rate); }
  private step = 0;

  // ------------------------------------------------------------ the course of the fight

  private wake() {
    this.state = 'wake';
    this.tell('start');
    this.after(1.4, () => { this.bar.show(true); this.bar.say(LINES.start, this.time, 4.4); });
    this.play('wake', { cues: [[1.5, () => { this.s.fx.billow(this.pos, 2.4, 20, DRIFT); this.shake = 0.8; }]], then: () => { this.state = 'ready'; this.rest = 0.3; } });
  }

  /** The next part begins: a cluster of ice breaks off its back, and light that was caught in it escapes to the hero. */
  private shift() {
    this.calmDown(); this.clear();
    const k = this.part++;
    this.state = 'shift'; this.listening = false; this.up = 0;
    this.vel.set(0, 0, 0); this.regrow();
    this.tell('phase');
    this.after(0.4, () => this.bar.say(k === 0 ? LINES.phase2 : LINES.phase3, this.time, 4));
    this.play('stamp', { cues: [[0.5, () => this.shed(k)], [BLOW.stamp, () => {
      const { hero, fx } = this.s;
      this.thud(this.at(0, 1.4), 3.6, 1.9); this.tell('blow', 'stamp', this.pos);
      for (const p of this.prey) if (this.near(this.pos, p) < 5) this.blow('gust', 0, 11, 1, p);
      hero.health.heal(MERCY.part);
      fx.stream(this.pos.clone().setY(this.pos.y + 2.6), hero.pos.clone().setY(hero.pos.y + 1.1), GOLD);
      fx.burst(hero.pos.clone().setY(hero.pos.y + 1), GOLD, 0.7, hero.pos.y);
    }]], then: () => { this.begin(k === 0 ? 'storm' : 'flock'); } });
  }

  private shed(k: number) {
    const at = this.body.point(`ice${k}`, 0, 0.4, 0), { fx } = this.s;
    this.body.shards[k] = 0; this.shake = 1;
    for (let i = 0; i < 5; i++) fx.impact(at.clone().add(V((rnd() - 0.5) * 0.9, rnd() * 0.5, (rnd() - 0.5) * 0.9)), { surface: 'arcane', tint: ICE, dir: V(rnd() - 0.5, 0.9, rnd() - 0.5), power: 1.3, floor: this.pos.y });
  }

  /** Freed: the last of the ice falls, its bell rings, and it lies down where it can see the road. */
  private soften() {
    const { fx, owe } = this.s;
    this.calmDown(); this.clear();
    this.state = 'calm'; this.listening = false; this.up = 0;
    this.vel.set(0, 0, 0); this.shake = 1;
    this.tell('calm');
    this.s.opened(this.kind);
    this.bar.show(false);
    this.play('soften', { cues: [[0.5, () => { for (let k = 0; k < 3; k++) if (this.body.shards[k]) this.shed(k); }], [1.1, () => { for (let k = 2; k >= 0; k--) if (this.body.crust[k] > 0) this.chip(k); this.crust = 0; }], [2.6, () => this.sound(1)]], then: () => { this.settling = true; this.roam = 0; } }, 0.1);
    this.after(2.8, () => this.bar.say(LINES.calm, this.time, 4));
    const drops: Rarity[] = ['legendary', 'rare', 'rare', 'magic', 'magic', 'common'];
    const throws = owe(drops, REWARD); // stored together with the victory, so closing the game now costs neither and gives neither twice
    found.add(FREED);
    drops.forEach((_, i) => this.after(2.2 + i * 0.16, () => {
      const a = this.heading + (i - 2.5) * 0.36, d = 3.4 + (i % 2) * 1.0, at = V(this.pos.x + Math.sin(a) * d, 0, this.pos.z + Math.cos(a) * d), off = Math.hypot(at.x - arena.x, at.z - arena.z);
      if (off > arena.r - 0.5) at.set(arena.x + ((at.x - arena.x) / off) * (arena.r - 0.5), 0, arena.z + ((at.z - arena.z) / off) * (arena.r - 0.5));
      throws[i](this.body.point('body', 1.4, 0, 0.3), at.setY(floorAt(at.x, at.z) + 0.05)); // out of its panniers
    }));
    fx.burst(this.body.point('body', 0, 1.2, 0), GOLD, 1.2, this.pos.y);
  }

  /** Its bell, clear and gentle. */
  private sound(power: number) { this.rang = this.time; this.body.bell.vx += 5 * power; this.tell('blow', this.state === 'calm' ? 'chime' : 'ring', this.pos); }

  /** As it lies once everything is over, also for coming back to the map. */
  private stand() {
    this.state = 'calm'; this.act = null; this.settling = false;
    this.pos.set(home.x, floorAt(home.x, home.z), home.z); this.heading = home.heading;
    this.pose.set(REST); this.fade = 1; this.body.glow.tint.copy(GOLD);
    this.body.crust.fill(0); this.body.shards.fill(0); this.crust = 0;
    this.body.plant(this.pos, this.heading);
    this.body.solve(this.pose, this.pos, this.heading, this.look, 0, this.time, 0);
    this.block();
    this.s.opened(this.kind);
  }

  private block() { this.lying = true; BLOCKERS.push(this.trunk = { x: this.pos.x, z: this.pos.z, r: 1.45 }); }
  private trunk: { x: number; z: number; r: number } | null = null;

  /** The hero fell or walked off: it goes back to its place and mends. */
  leave() {
    if (!this.fighting) return;
    this.calmDown(); this.clear();
    this.act = null; this.ease(0.4); this.up = 0;
    this.state = 'leave'; this.listening = false;
    this.bar.show(false);
    this.health.heal(this.health.max);
    this.part = 0; this.sinceStorm = 0; this.regrow();
    this.tell('reset');
  }

  // ------------------------------------------------------------ choosing what to do

  /** Between moves it trots round the hero, now one way, now the other. */
  private think(dt: number) {
    const { hero } = this.s, foe = this.quarry(), d = this.near(this.pos, foe), P = PLAN[this.part], to = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z), off = wrap(to - this.heading);
    this.rest -= dt * DIFFICULTY.bossTempo;
    this.behind = d < 3.4 && Math.abs(off) > 1.9 ? this.behind + dt : Math.max(0, this.behind - dt);
    if (hero.down) { this.walk(dt, null, 0); return; }
    // a point a little further round the circle; near the shore it turns back
    const a = Math.atan2(this.pos.x - foe.pos.x, this.pos.z - foe.pos.z) + this.way * 0.75, go = V(foe.pos.x + Math.sin(a) * 4.8, 0, foe.pos.z + Math.cos(a) * 4.8), out = Math.hypot(go.x - arena.x, go.z - arena.z);
    if (out > arena.r - 0.8) { go.set(arena.x + ((go.x - arena.x) / out) * (arena.r - 1), 0, arena.z + ((go.z - arena.z) / out) * (arena.r - 1)); if (rnd() < dt * 1.6) this.way *= -1; }
    for (const h of this.holes) { const x = go.x - h.at.x, z = go.z - h.at.z, n = Math.hypot(x, z), keep = HOLE.radius + 1.5; if (h.stage >= 0.2 && n < keep) go.add(V((x / (n || 1)) * (keep - n), 0, (z / (n || 1)) * (keep - n))); }
    const far = Math.hypot(go.x - this.pos.x, go.z - this.pos.z);
    this.turn(dt, far > 0.8 ? { x: go.x * 0.6 + foe.pos.x * 0.4, z: go.z * 0.6 + foe.pos.z * 0.4 } : foe.pos, 2.6);
    this.walk(dt, far > 0.5 ? go : null, PACE.trot * P.speed);
    for (const h of this.holes) if (h.stage >= 1 && h.stage < 1.7) { const x = this.pos.x - h.at.x, z = this.pos.z - h.at.z, n = Math.hypot(x, z) || 1, keep = HOLE.radius + 1.0; if (n < keep) this.shiftBy((x / n) * (keep - n) * Math.min(1, dt * 6), (z / n) * (keep - n) * Math.min(1, dt * 6)); }
    if (this.behind > 0.35 && this.rest < 0.5 && this.time - (this.did.kick ?? -9) > KICK) { this.behind = 0; return this.begin('kick'); }
    if (this.rest > 0) return;
    if (this.sinceStorm > P.storm) return this.begin('storm');
    const fits: Record<MoveName, boolean> = { butt: d < 5.6 && Math.abs(off) < 2.0, pounce: d < 9.5, run: true, flock: d > 2.2, kick: false, storm: false };
    const all = (Object.entries(P.moves) as [MoveName, number][]).filter(([m]) => fits[m] && !(m === this.lastMove && (this.again > 0 || m !== 'butt')));
    if (!all.length) return;
    // what it has not done for a while comes sooner
    const due = all.map(([m, w]) => [m, w * (1 + Math.min(4, (this.time - (this.did[m] ?? 0)) / 8))] as const);
    let r = rnd() * due.reduce((n, [, w]) => n + w, 0);
    this.begin(due.find(([, w]) => (r -= w) <= 0)?.[0] ?? due[0][0]);
  }

  /** Starts a move now. Also used by tools/boss.mjs to look at one move at a time. */
  begin(m: MoveName) {
    this.spent();
    this.again = m === this.lastMove ? this.again + 1 : 0;
    this.lastMove = m; this.did[m] = this.time; this.vel.set(0, 0, 0);
    if (rnd() < 0.5) this.way *= -1;
    this.state = 'move';
    this.tell('warn', m);
    if (m === 'storm') this.blizzard(); else this[m]();
  }

  update(dt: number, t: number) {
    if (this.gone) return;
    const { hero, fx } = this.s, { body } = this, far = this.near(this.pos), seen = far < 36;
    this.time = t; this.step = dt;
    body.mesh.visible = seen && !this.hidden; this.glow.mesh.visible = seen;
    if (far > 42 && (this.state === 'asleep' || this.lying)) { this.white.mesh.visible = false; return; }
    this.runLater(t);

    if (this.state === 'asleep') {
      if (far > PLACE.wake + 2) this.wary = false;
      if (!this.wary && far < PLACE.wake && !hero.down) this.wake();
    } else if (this.state === 'ready') this.think(dt);
    else if (this.state === 'run') this.race(dt);
    else if (this.state === 'leave' || this.settling) {
      this.roam += dt;
      if (this.settling && this.roam > 9) { this.pos.x = damp(this.pos.x, home.x, 3, dt); this.pos.z = damp(this.pos.z, home.z, 3, dt); } // whatever kept it, it gets there
      if (Math.hypot(this.pos.x - home.x, this.pos.z - home.z) > 0.25) { this.walk(dt, home, 2.8); this.turn(dt, home, 2.8); if (this.settling) this.nudge(dt); }
      else {
        this.vel.set(0, 0, 0);
        const d = wrap(home.heading - this.heading);
        this.heading += clamp(d, -1.8 * dt, 1.8 * dt);
        if (Math.abs(d) < 0.03) {
          if (this.settling) { this.settling = false; this.play('lie', { then: () => { this.block(); this.sound(0.5); this.tell('end'); } }, 0.4); }
          else { this.state = 'asleep'; this.wary = true; this.ease(1.4); body.shards.fill(1); }
        }
      }
    }
    if (this.fighting) {
      this.sinceStorm += dt; // its other moves count too, or a second storm never comes
      this.away = Math.hypot(hero.pos.x - arena.x, hero.pos.z - arena.z) > PLACE.leash || hero.health.dead ? this.away + dt : 0;
      if (this.away > 1.2) this.leave();
    }
    this.poise(dt);
    this.melt(dt); this.roll(dt); this.spread(0);
    // the crust grows back a piece at a time
    if (!(this.state === 'calm')) for (let k = 0; k < BELL.crust; k++) if (k < this.crust && body.crust[k] < 1) body.crust[k] = Math.min(1, body.crust[k] + dt * 0.9);

    // --- pose
    const { want } = this;
    if (this.act) {
      const a = this.advance(dt, this.act);
      if (a) {
        if (this.state === 'move' || this.state === 'wake') { this.ease(0.3); this.state = 'ready'; this.rest = PLAN[this.part].rest * (0.8 + rnd() * 0.4); }
        a.then?.();
      }
    }
    if (!this.act) want.set(this.state === 'run' ? RUN : this.state === 'asleep' ? SLEEP : this.state === 'calm' ? (this.settling ? FREE : REST) : GUARD);
    const lies = this.state === 'asleep' || this.lying, breath = Math.sin(t * (this.fighting ? 3.2 : 1.1)), pace = Math.hypot(this.vel.x, this.vel.z), stride = Math.min(1, pace / 3);
    want[AT.hip + 1] += breath * (lies ? 0.012 : 0.024); want[AT.neck] += breath * 0.02;
    if (!this.act && !lies) {
      const beat = body.phase * Math.PI * 2;
      if (pace > 6) { want[AT.rear] += Math.sin(beat + 0.6) * 0.15; want[AT.hip + 1] += Math.sin(beat - 0.9) * 0.16; want[AT.rump] += Math.sin(beat + 2.2) * 0.14; want[AT.neck] -= Math.sin(beat + 0.6) * 0.16; }
      else { want[AT.lean + 2] += Math.sin(beat) * 0.045 * stride; want[AT.hip + 1] += Math.sin(beat * 2) * 0.05 * stride; want[AT.rump + 1] += Math.sin(beat) * 0.05 * stride; want[AT.neck] += Math.sin(beat * 2 + 1) * 0.06 * stride; }
    }
    if (this.act?.name === 'flock' && this.act.t > 0.5) this.shake = Math.max(this.shake, 0.45);
    this.settlePose(dt);

    this.pos.y = damp(this.pos.y, floorAt(this.pos.x, this.pos.z), 10, dt);
    const eyes = this.state === 'asleep' || this.state === 'run' ? 0 : this.act ? 0.25 : 1, yaw = wrap(Math.atan2(this.foe.pos.x - this.pos.x, this.foe.pos.z - this.pos.z) - this.heading);
    this.look[0] = damp(this.look[0], far < 12 ? eyes * clamp(yaw, -1.0, 1.0) : 0, 5, dt);
    this.look[1] = damp(this.look[1], far < 12 ? eyes * clamp(0.5 - far * 0.05, -0.1, 0.4) : 0, 5, dt);
    body.step(dt, this.pos, this.heading, this.vel);
    this.shake = damp(this.shake, 0, 3.2, dt);
    body.solve(this.pose, this.up ? this.pos.clone().setY(this.pos.y + this.up) : this.pos, this.heading, this.look, this.shake, t, dt);

    // --- what is solid: not while it runs or leaps, or the hero would be dragged along
    const firm = this.state !== 'run' && !this.up && !this.hidden && this.state !== 'leave' && !this.settling, nose = body.point('head', 0, -0.2, 0.5), tail = this.at(0, -1.3);
    this.solid[0].x = firm ? nose.x : NOWHERE; this.solid[0].z = nose.z; this.solid[1].x = firm ? tail.x : NOWHERE; this.solid[1].z = tail.z;

    // --- light: pink while it is lost, gold when it hears
    const g = body.glow, calm = this.state === 'calm', since = t - this.rang;
    g.flash = damp(g.flash, 0, 14, dt);
    g.tint.lerp(calm || this.listening ? GOLD : PINK, 1 - Math.exp(-(calm ? 1.6 : 4) * dt));
    g.power = damp(g.power, this.state === 'asleep' ? 0.5 + 0.15 * breath : calm ? 1.9 : 2.5 + this.part * 0.4, 7, dt);
    const lamp = body.point('lantern', 0, -0.38, 0), shows = this.hidden ? 0 : 1;
    this.lantern.at.copy(lamp); this.warm.at.set(this.pos.x, this.pos.y + 0.14, this.pos.z);
    this.lantern.size = this.white.thick > 0.4 ? 2.0 : 1.5;
    this.lantern.power = shows * (this.state === 'asleep' ? 0.25 : calm ? 0.5 : 0.65 + this.white.thick * 0.7);
    this.warm.power = shows * (this.state === 'asleep' ? 0.08 : calm ? 0.25 : 0.22);
    // gold asks for a blow, as everywhere in the game
    const bell = body.point('bell', 0, -0.5, 0), low = this.low;
    this.chime.at.copy(bell); this.chime.power = damp(this.chime.power, low ? 1.1 + 0.4 * Math.sin(t * 12) : since < 3 ? 1.6 * Math.exp(-since) : 0, 10, dt);
    if (low) this.target.pos.copy(this.bell); else this.target.pos.set(NOWHERE, 0, NOWHERE);
    this.mark.at.copy(this.bell).setY(this.pos.y + 0.12); this.mark.power = damp(this.mark.power, low ? 2.4 + 0.6 * Math.sin(t * 9) : 0, 12, dt);
    if (this.listening && since < 4 && rnd() < dt * 7) fx.puff(bell, V((rnd() - 0.5) * 2, 0.6, (rnd() - 0.5) * 2), 0.8, 0.3, GOLD);
    if (this.fighting && rnd() < dt * (1.5 + this.part * 2)) fx.puff(body.point('head', 0, -0.55, 0.95), V(Math.sin(this.heading) * 1.4, 0.3, Math.cos(this.heading) * 1.4), 0.9, 0.45, SNOW); // its breath
    this.white.thick = damp(this.white.thick, +this.storm, this.storm ? 2.6 : 1.8, dt);
    this.white.update(hero.pos);
    if (!this.storm && !this.fighting && this.white.thick < 0.02) this.white.thick = 0;
    this.ice.update(this.holes, this.balls, t);
    this.glow.update();
    if (!seen) this.glow.mesh.visible = false;
    // now and then its bell is heard while it rests
    if (this.lying && far < 14 && t - this.lastT > 9) { this.lastT = t + rnd() * 5; this.sound(0.35); }
    this.bar.update(dt, t);
  }

  /** On its way to lie down it asks the hero to step aside rather than walking through them. */
  private nudge(dt: number) {
    const { hero } = this.s, x = hero.pos.x - this.pos.x, z = hero.pos.z - this.pos.z, d = Math.hypot(x, z);
    if (d < 2.6 && d > 0.01) glide(hero.pos, (x / d) * 3 * dt, (z / d) * 3 * dt, hero.radius);
  }

  /** Takes it off the map. */
  dispose() {
    if (this.fighting) this.tell('reset');
    this.gone = true;
    this.calmDown(); this.clear();
    this.s.fight.remove(this); this.s.fight.remove(this.target);
    for (const h of this.holes) this.unblock(h);
    for (const b of [...this.solid, this.trunk]) { const i = b ? BLOCKERS.indexOf(b) : -1; if (i >= 0) BLOCKERS.splice(i, 1); }
    this.ice.dispose(); this.white.dispose(); this.glow.dispose();
    this.body.dispose();
    this.bar.dispose();
  }
}
