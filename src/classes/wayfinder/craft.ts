import * as THREE from 'three';
import { sounds } from '../../audio/sounds';
import type { Combat, Fighter } from '../../game/combat';
import { Flight, type Shot, type ShotPlan } from '../../game/flight';
import { floorAt, glide } from '../../game/ground';
import { ATTACKS } from '../../hero/attacks';
import type { Hero } from '../../hero/hero';
import type { Move } from '../../hero/moves';
import type { Pipeline } from '../../render/pipeline';
import { edgeDist } from '../../world/layout';
import { type Ribbon, type RibbonLook, Ribbons } from '../../world/ribbons';
import type { Craft } from '../classes';
import { WAY } from './abilities';
import { Arrows, Bowstring, SHAFT } from './bow';
import { Leaves } from './leaves';
import { WAY_CLIPS } from './moves';
import { RainMark } from './rainmark';

// Everything the Wayfinder does that is not a pose: who is shot at, what flies, what stays standing in the ground.

const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b), { sin, cos, min, max, atan2, hypot, random } = Math;
const LIGHT: RibbonLook = { core: C(1, 0.44, 0.1), tail: C(0.85, 0.12, 0.012), width: 0.2, life: 0.17 };
const HEAVY: RibbonLook = { core: C(1, 0.5, 0.14), tail: C(0.95, 0.14, 0.012), width: 0.42, life: 0.26, head: 0.7 };
const GREAT: RibbonLook = { core: C(1, 0.56, 0.18), tail: C(1, 0.16, 0.015), width: 0.95, life: 0.42, head: 1.7 };
const wrap = (a: number) => atan2(sin(a), cos(a));
/** Clip seconds of the vault spent off the ground. */
const AIR: [number, number] = [0.09, 0.5];

interface Loose { move: Move; damage?: number; look?: RibbonLook; heading?: number; from?: THREE.Vector3; keen?: number }
/** An arrow standing in the ground: struck from above, or waiting for somebody to come near. */
interface Stood { at: THREE.Vector3; dir: THREE.Vector3; born: number; until: number; trap?: { move: Move; damage: number } }
interface Falling { at: THREE.Vector3; lands: number; ribbon: Ribbon; dir: THREE.Vector3 }
interface Rain { at: THREE.Vector3; radius: number; from: number; next: number; beat: number }

export class WayCraft implements Craft {
  readonly group = new THREE.Group();
  private lit = new THREE.Group();
  private flight: Flight; private ribbons: Ribbons; private arrows: Arrows; private string: Bowstring; private leaves = new Leaves(); private mark: RainMark;
  private trails = new Map<Shot, Ribbon>();
  private clock = 0; private t = 0;
  private aim = 0; private far = 8; private prey: Fighter | null = null;
  private stood: Stood[] = []; private falling: Falling[] = []; private rains: Rain[] = [];
  private jump: { x: number; z: number; done: number } | null = null; private last: Move | null = null;
  private veil = -99; private keen = -99; private shotAt: Fighter[] = []; private answered = -99; private again = -99; private second = false;
  private parting = Infinity;
  private a = new THREE.Vector3(); private b = new THREE.Vector3();

  constructor(pipe: Pipeline, private hero: Hero, private combat: Combat) {
    this.flight = new Flight(combat);
    this.ribbons = new Ribbons(pipe);
    this.arrows = new Arrows(pipe);
    this.string = new Bowstring(pipe, hero);
    this.mark = new RainMark(pipe);
    this.lit.add(this.arrows.mesh, this.leaves.mesh);
    hero.root.add(this.lit);
    this.group.add(this.mark.mesh, this.ribbons.group, this.string.mesh, this.arrows.glow);
    combat.on('evade', ({ target, blow }) => {
      if (target !== hero || this.clock > this.veil || (blow.power ?? 1) < 0.5) return;
      if (this.clock - this.answered < 0.2 || !blow.from || blow.from.health.dead) return;
      this.answered = this.clock;
      this.shotAt.push(blow.from); // answered on the next update: the attacker is still in its own turn
      combat.slip(hero);
    });
  }

  get safe() { return this.clock < this.veil || (this.hero.doing === 'vault' && this.hero.moveAge > AIR[0] && this.hero.moveAge < AIR[1]); }

  /** Another bow has other tips; they are read from its shape. */
  hold(geo: THREE.BufferGeometry) {
    const p = geo.getAttribute('position');
    let top = 0;
    for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(top)) top = i;
    this.string.tip = { up: p.getY(top) - 0.02, back: -p.getZ(top) };
  }

  /** The second of two vaults is part of the first. */
  free(move: Move) { return move === 'vault' && this.clock < this.again; }

  begin(move: Move, aim?: number, far?: number, prey?: Fighter | null) {
    const { hero } = this, { forms } = hero;
    this.aim = aim ?? hero.heading; this.far = far ?? 8; this.prey = prey ?? null; this.last = move;
    this.jump = null;
    if (move === 'vault') {
      // where the feet were going; standing still, away from whatever is aimed at
      const v = hypot(hero.vel.x, hero.vel.z), way = v > 1 ? atan2(hero.vel.x, hero.vel.z) : this.aim + Math.PI;
      this.jump = { x: sin(way), z: cos(way), done: 0 };
      if (forms.has('secondwind')) {
        this.second = this.clock < this.again;
        this.again = this.second ? -99 : this.clock + WAY.secondwind.within;
      }
      if (forms.has('caltrops')) this.plant(WAY.caltrops.arrows, WAY.caltrops.radius, WAY.caltrops.seconds, { move, damage: WAY.caltrops.damage });
    }
    if (move === 'thicket') {
      const run = forms.has('windrun'), seconds = run ? WAY.windrun.seconds : WAY.thicket.seconds;
      this.veil = this.clock + seconds;
      this.leaves.veil(run ? 70 : 62, seconds);
      this.leaves.burst(hero.pos, 26, { out: 3.4, up: 2.6 });
      hero.stats.set('leaf veil', { more: { moveSpeed: run ? WAY.windrun.pace : WAY.thicket.pace } });
      if (forms.has('ambush')) this.keen = this.clock + seconds + WAY.ambush.within;
      sounds.play('swing.spin', { pitch: 5, gain: -5 });
    }
    if (move === 'roll') {
      this.leaves.burst(hero.pos, 9, { out: 1.4, up: 1.6 });
      if (forms.has('parting')) this.parting = this.clock + 0.16;
    }
  }

  land(move: Move) {
    const { hero, combat } = this, { forms } = hero;
    if (!Object.hasOwn(WAY_CLIPS, move)) return false;
    const { string } = this;
    if (move === 'rainfall') {
      this.string.twang();
      this.rain();
      return this.tell(move, this.rains.at(-1)!.at);
    }
    if (move === 'fan') {
      const wide = forms.has('whirlwind'), n = wide ? WAY.whirlwind.arrows : WAY.fan.arrows;
      if (hero.moveAge < 0.3) { this.met = new Set(); this.quarter = 0; this.leaves.burst(hero.pos, 22, { out: 3, up: 2.4 }); if (forms.has('thornring')) this.plant(WAY.thornring.arrows, WAY.thornring.radius, WAY.thornring.seconds, { move, damage: WAY.thornring.damage }); }
      for (let i = 0; i < n; i++) this.send({ move, heading: hero.heading + (this.quarter + (i + 0.5) / n) * (Math.PI / 2), from: hero.pos.clone().setY(hero.pos.y + 1.15), damage: wide ? WAY.whirlwind.damage : 1, look: HEAVY },
        { range: (wide ? WAY.whirlwind.range : WAY.fan.range), pierce: wide ? Infinity : 1, met: this.met, homing: 0, to: null });
      this.quarter++; // one quarter for each arrow volley, as he turns: together an even ring
      this.release(0.8);
      return this.tell(move);
    }
    if (move === 'vault') {
      for (let i = 0; i < WAY.vault.arrows; i++) this.send({ move, heading: this.toward() + (i - 1) * WAY.vault.spread, look: HEAVY });
      this.release(1);
      return this.tell(move);
    }
    if (move === 'piercer') {
      this.pierce();
      this.release(2);
      combat.fx.billow(hero.pos, 1.5, 9);
      combat.fx.jolt(this.a.copy(string.way).multiplyScalar(-0.9));
      this.leaves.burst(hero.pos, 16, { out: 2, up: 2.4, way: this.b.copy(string.way).multiplyScalar(2.5) });
      return this.tell(move);
    }
    const strong = move === 'longshot' || move === 'heavyshot';
    this.send({ move, look: strong ? HEAVY : LIGHT }, strong ? { pierce: 1, speed: WAY.arrow.speed * 1.2 } : {});
    this.release(strong ? 1.2 : 0.5);
    if (strong) this.leaves.burst(hero.pos, 6, { out: 1.4, up: 1.4 });
    return this.tell(move);
  }

  private met = new Set<Fighter>(); private quarter = 0;

  private tell(move: Move, at?: THREE.Vector3) {
    this.combat.tell('swing', { hero: this.hero, move, at: at ?? this.hero.pos.clone(), heading: this.hero.heading });
    return true;
  }

  /** String, sparks and sound of an arrow leaving. */
  private release(power: number) {
    const { string, combat } = this;
    string.twang();
    combat.fx.embers(this.a.copy(string.grip).addScaledVector(string.way, 0.15), 2 + power * 5, { spread: 0.06, speed: 0.7 + power * 0.5, size: 0.7 });
    sounds.play(power > 1.5 ? 'swing.heavy' : 'swing.light', { pitch: power > 1.5 ? 3 : 7 + random() * 1.5, gain: -2 });
  }

  /** From the bow to whoever was picked, or to the place pointed at. The bow is a step to the side of the eye, so the line is not quite the hero's own. */
  private toward() {
    const { hero, prey } = this, from = this.string.grip, alive = prey && !prey.health.dead;
    const x = alive ? prey.pos.x : hero.pos.x + sin(this.aim) * max(3, this.far), z = alive ? prey.pos.z : hero.pos.z + cos(this.aim) * max(3, this.far);
    if (hypot(x - from.x, z - from.z) < 1.2) return this.aim;
    const h = atan2(x - from.x, z - from.z);
    return Math.abs(wrap(h - this.aim)) < 0.7 ? h : this.aim;
  }

  private send(l: Loose, plan: Partial<ShotPlan> = {}) {
    const { hero, combat, flight, ribbons, string } = this, A = ATTACKS[l.move]!, { reach } = hero.stats.now;
    const keen = this.clock < this.keen && l.keen !== 0 ? WAY.ambush.damage : 1;
    if (keen > 1 && l.move !== 'fan') this.keen = -99; // one arrow, or one ring of them
    const from = l.from ?? string.grip.clone().setY(max(hero.pos.y + 0.7, string.grip.y));
    const shot = flight.send({
      from, heading: l.heading ?? this.toward(), speed: WAY.arrow.speed, range: (A.range ?? 9) + 1.5, radius: A.reach * reach, pierce: 0, to: this.prey, homing: WAY.arrow.homing,
      hit: (f, s) => {
        hero.cut(l.move, f, { ...A, damage: A.damage * (l.damage ?? 1) * keen, power: A.power * (keen > 1 ? 1.5 : 1) }, this.a.set(f.pos.x - sin(s.heading), f.pos.y, f.pos.z - cos(s.heading)).clone());
      },
      end: (s, why) => {
        if (why === 'far' && this.stood.length < 40) this.stick(s.at, s.heading);
        if (why === 'wall') combat.fx.impact(s.at.clone(), { surface: 'wood', power: 0.55, dir: this.b.set(-sin(s.heading), 0.3, -cos(s.heading)), floor: floorAt(s.at.x, s.at.z) });
        if (s.plan.pierce === 0 || why !== 'hit') this.leaves.burst(s.at.clone(), 2, { out: 0.8, up: 0.8 });
      },
      ...plan,
    });
    this.trails.set(shot, ribbons.start(keen > 1 ? GREAT : l.look ?? LIGHT));
    return shot;
  }

  /** Spent arrows come down and stand a while. */
  private stick(at: THREE.Vector3, heading: number) {
    if (edgeDist(at.x, at.z) < 0.2) return;
    const dir = new THREE.Vector3(sin(heading), -0.75, cos(heading)).normalize(), foot = new THREE.Vector3(at.x + sin(heading) * 0.6, 0, at.z + cos(heading) * 0.6);
    if (edgeDist(foot.x, foot.z) < 0.2) return;
    this.stood.push({ at: foot.setY(floorAt(foot.x, foot.z)), dir, born: this.clock, until: this.clock + 1.6 });
  }

  /** Arrows set in the ground in a ring, waiting. */
  private plant(n: number, radius: number, seconds: number, trap: { move: Move; damage: number }) {
    const { pos } = this.hero, turn = random() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * 6.283, r = radius * (0.9 + random() * 0.2), x = pos.x + sin(a) * r, z = pos.z + cos(a) * r;
      if (edgeDist(x, z) < 0.3) continue;
      this.stood.push({ at: new THREE.Vector3(x, floorAt(x, z), z), dir: new THREE.Vector3(-sin(a) * 0.4, -1, -cos(a) * 0.4).normalize(), born: this.clock + i * 0.012, until: this.clock + seconds + random() * 0.3, trap });
    }
  }

  private pierce() {
    const { hero, combat } = this, { forms } = hero, A = ATTACKS.piercer!, far = WAY.piercer.range;
    let split = false;
    this.send({ move: 'piercer', look: GREAT }, {
      speed: WAY.piercer.speed, range: far, pierce: Infinity, homing: 0,
    });
    const shot = this.flight.live.at(-1)!, { hit, end } = shot.plan;
    shot.plan.hit = (f, s, nth) => {
      const r = hit(f, s, nth);
      if (forms.has('splinter') && !split && f.side === 'enemy') {
        split = true;
        for (let i = 0; i < WAY.splinter.arrows; i++) this.send({ move: 'piercer', damage: WAY.splinter.damage, look: HEAVY, keen: 0, from: s.at.clone(), heading: s.heading + (i - (WAY.splinter.arrows - 1) / 2) * WAY.splinter.spread },
          { range: WAY.splinter.range, radius: A.reach * 0.5, met: new Set([f]), to: null, homing: 0 });
      }
      return r;
    };
    shot.plan.end = (s, why) => {
      if (!forms.has('recall')) { end?.(s, why); return; }
      const h = atan2(hero.pos.x - s.at.x, hero.pos.z - s.at.z);
      combat.fx.embers(s.at.clone(), 14, { spread: 0.2, speed: 1.6 });
      this.send({ move: 'piercer', damage: WAY.recall.damage, look: GREAT, keen: 0, from: s.at.clone(), heading: h }, { range: hypot(hero.pos.x - s.at.x, hero.pos.z - s.at.z) + 1, pierce: Infinity, wall: false, to: hero, homing: 6, speed: WAY.piercer.speed * 0.8, radius: A.reach, end: () => {} });
    };
  }

  private rain() {
    const { hero, prey } = this, reach = ATTACKS.rainfall!.reach * hero.stats.now.reach;
    let d = min(WAY.rain.far, prey ? hypot(prey.pos.x - hero.pos.x, prey.pos.z - hero.pos.z) : this.far);
    const h = prey ? atan2(prey.pos.x - hero.pos.x, prey.pos.z - hero.pos.z) : this.aim;
    while (d > 0.5 && edgeDist(hero.pos.x + sin(h) * d, hero.pos.z + cos(h) * d) < 0.4) d -= 0.5;
    const at = new THREE.Vector3(hero.pos.x + sin(h) * d, 0, hero.pos.z + cos(h) * d);
    at.y = floorAt(at.x, at.z);
    const from = this.clock + WAY.rain.wait;
    this.rains.push({ at, radius: reach, from, next: from + 0.12, beat: 0 });
    this.mark.call(at, reach, this.t, this.t + WAY.rain.wait + WAY.rain.seconds);
    // the one that went up
    const up = this.ribbons.start(HEAVY), start = this.string.grip.clone(), way = this.string.way.clone();
    this.rising = { ribbon: up, at: start, v: way.multiplyScalar(34), until: this.clock + 0.4 };
    this.release(1.4);
  }
  private rising: { ribbon: Ribbon; at: THREE.Vector3; v: THREE.Vector3; until: number } | null = null;

  private pour(dt: number) {
    const { hero, combat } = this, { forms } = hero, A = ATTACKS.rainfall!, { beats, seconds } = WAY.rain;
    for (const r of this.rains) {
      if (this.clock < r.from - 0.3) continue;
      if (forms.has('gale')) {
        let best: Fighter | null = null, most = 7;
        for (const f of combat.within('enemy', r.at, 7)) { const d = hypot(f.pos.x - r.at.x, f.pos.z - r.at.z); if (d < most) { most = d; best = f; } }
        if (best && most > 0.2) { const k = min(1, (WAY.gale.pace * dt) / most); r.at.x += (best.pos.x - r.at.x) * k; r.at.z += (best.pos.z - r.at.z) * k; r.at.y = floorAt(r.at.x, r.at.z); this.mark.move(r.at); }
      }
      // what is seen: an arrow every few hundredths, landing just as the next beat strikes
      if (this.clock < r.from + seconds - 0.25) for (let n = Math.floor(dt * 75 + random()); n > 0; n--) {
        const a = random() * 6.283, d = Math.sqrt(random()) * r.radius * 0.95, x = r.at.x + sin(a) * d, z = r.at.z + cos(a) * d;
        if (edgeDist(x, z) < 0.15) continue;
        this.falling.push({ at: new THREE.Vector3(x, floorAt(x, z), z), lands: this.clock + 0.3 + random() * dt, ribbon: this.ribbons.start(LIGHT), dir: new THREE.Vector3(0.24 + random() * 0.12, -1, 0.14 + random() * 0.12).normalize() });
      }
      if (this.clock >= r.next && r.beat < beats) {
        r.beat++; r.next += seconds / beats;
        for (const side of ['enemy', 'prop'] as const) for (const f of combat.within(side, r.at, r.radius)) hero.cut('rainfall', f, forms.has('snare') ? { ...A, push: WAY.snare.push } : A, r.at);
        if (r.beat % 2) sounds.play('swing.light', { at: r.at, pitch: 9 + random() * 2, gain: -7 });
      }
    }
    this.rains = this.rains.filter((r) => this.clock < r.from + seconds);
    if (this.rising) {
      const { ribbon, at, v, until } = this.rising;
      ribbon.to(at.addScaledVector(v, dt), this.t);
      this.arrows.put(this.a.copy(at).addScaledVector(this.b.copy(v).normalize(), -SHAFT), v, 0.6);
      if (this.clock > until) { ribbon.end(); this.rising = null; }
    }
    for (const f of this.falling) {
      const left = f.lands - this.clock;
      if (left <= 0) {
        f.ribbon.to(f.at, this.t, 0.8); f.ribbon.end();
        this.stood.push({ at: f.at, dir: f.dir, born: this.clock - 1, until: this.clock + 0.55 + random() * 0.5 });
        combat.fx.embers(f.at, 1.6, { spread: 0.08, speed: 1.2, size: 0.8 });
        continue;
      }
      this.a.copy(f.at).addScaledVector(f.dir, -left * 44);
      f.ribbon.to(this.a, this.t, 0.8);
      this.arrows.put(this.b.copy(this.a).addScaledVector(f.dir, -SHAFT * 0.8), f.dir, 0.4);
    }
    this.falling = this.falling.filter((f) => f.lands > this.clock);
  }

  /** Those standing in the ground: seen, and sprung by whoever comes near. */
  private watch() {
    const { combat, hero } = this;
    for (const s of this.stood) {
      if (s.trap && this.clock > s.born + 0.15) for (const f of combat.within('enemy', s.at, 0.45)) {
        const A = ATTACKS[s.trap.move]!;
        hero.cut(s.trap.move, f, { ...A, damage: ATTACKS.loose!.damage * s.trap.damage, push: 2.5, power: 1 }, s.at.clone());
        combat.fx.embers(s.at.clone(), 9, { spread: 0.15, speed: 1.8 });
        s.until = this.clock - 1;
        break;
      }
      const rise = min(1, max(0, this.clock - s.born) / 0.08), left = s.until - this.clock, k = min(1, max(0, left) / 0.25);
      if (rise > 0) this.arrows.put(this.a.copy(s.at).addScaledVector(s.dir, -SHAFT * 0.8 * k - (1 - rise) * 1.2), s.dir, s.trap ? 0.26 * k : 0, k);
    }
    this.stood = this.stood.filter((s) => s.until > this.clock);
  }

  update(dt: number, t: number) {
    const { hero, combat, string, arrows } = this;
    this.clock += dt; this.t = t;
    if (hero.doing !== this.last) this.last = null;
    // the vault carries him where he was going, whichever way he faces
    if (this.jump && this.last === 'vault') {
      const k = min(1, max(0, (hero.moveAge - AIR[0]) / (AIR[1] - AIR[0]))), d = WAY.vault.metres * (1 - (1 - k) ** 1.5), step = d - this.jump.done;
      if (step > 0) { if (!this.jump.done) { this.leaves.burst(hero.pos, 18, { out: 2.4, up: 2.2 }); combat.fx.billow(hero.pos, 0.9, 6); } glide(hero.pos, this.jump.x * step, this.jump.z * step, hero.radius); this.jump.done = d; if (k === 1) combat.fx.billow(hero.pos, 0.8, 6); }
      if (k > 0.3 && !this.second && this.clock < this.again) hero.renew('vault');
    } else this.jump = null;
    if (this.veil > -99 && this.clock > this.veil) { this.veil = -99; hero.stats.set('leaf veil'); this.leaves.burst(hero.pos, 14, { out: 2.4, up: 1.6 }); }

    string.update(dt);
    arrows.start();
    for (const foe of this.shotAt.splice(0)) if (!foe.health.dead) { const { pos } = hero; this.prey = foe; this.send({ move: 'thicket', heading: atan2(foe.pos.x - pos.x, foe.pos.z - pos.z), look: HEAVY, keen: 0, from: pos.clone().setY(pos.y + 1.1) }); }
    if (this.clock > this.parting) {
      this.parting = Infinity;
      let near: Fighter | null = null, most = WAY.parting.range;
      for (const f of combat.within('enemy', hero.pos, most)) { const d = hypot(f.pos.x - hero.pos.x, f.pos.z - hero.pos.z); if (d < most) { most = d; near = f; } }
      if (near) { this.prey = near; this.send({ move: 'quickshot', heading: atan2(near.pos.x - hero.pos.x, near.pos.z - hero.pos.z), from: hero.pos.clone().setY(hero.pos.y + 0.9) }); }
    }
    // on the string
    if (string.held > 0.02) {
      const charge = this.last === 'piercer' ? min(1, hero.moveAge / 0.42) : this.clock < this.keen ? 0.7 : 0;
      this.b.subVectors(string.grip, string.nock);
      arrows.put(string.nock, this.b, 0.22 + 0.25 * string.drawn + charge * 0.9, min(1, string.held * 1.5));
      if (charge && random() < dt * 60) combat.fx.embers(this.a.copy(string.grip).addScaledVector(string.way, 0.25), 1.5, { spread: 0.16, speed: 0.6 });
      if (this.last === 'fan' || this.last === 'vault') for (const k of [-0.09, 0.09]) arrows.put(string.nock, this.a.copy(this.b).applyAxisAngle(THREE.Object3D.DEFAULT_UP, k), 0.3, string.held);
    }
    this.flight.update(dt);
    for (const [s, r] of this.trails) {
      r.to(s.at, t, s.plan.range > 0 ? min(1, s.age * 30 + 0.3) : 1);
      if (s.over) { r.end(); this.trails.delete(s); continue; }
      this.a.copy(s.vel.lengthSq() ? s.vel : string.way).normalize();
      arrows.put(this.b.copy(s.at).addScaledVector(this.a, -SHAFT), this.a, r.look === GREAT ? 0 : 0.35, r.look === GREAT ? 1.5 : r.look === HEAVY ? 1.15 : 1);
    }
    this.pour(dt);
    this.watch();
    arrows.done();
    this.leaves.update(dt, hero.pos);
    this.ribbons.update(t);
    this.mark.update(t);
  }

  clear() {
    this.flight.clear(); this.ribbons.clear(); this.leaves.clear(); this.mark.clear();
    this.trails.clear();
    this.stood = []; this.falling = []; this.rains = []; this.shotAt = [];
    this.jump = this.rising = this.prey = this.last = null;
    this.veil = this.keen = this.again = -99; this.parting = Infinity;
    this.hero.stats.set('leaf veil');
  }
}
