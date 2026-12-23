import * as THREE from 'three';
import { sounds } from '../../audio/sounds';
import type { Blow, Combat, Fighter } from '../../game/combat';
import { clearFor, Flight, type Shot } from '../../game/flight';
import { floorAt, glide } from '../../game/ground';
import { settings } from '../../game/settings';
import { ATTACKS, type Attack } from '../../hero/attacks';
import type { Hero } from '../../hero/hero';
import type { Move } from '../../hero/moves';
import type { Pipeline } from '../../render/pipeline';
import type { Kit } from '../../world/assets';
import { edgeDist } from '../../world/layout';
import { type Ribbon, type RibbonLook, Ribbons } from '../../world/ribbons';
import type { Craft } from '../classes';
import { Lamp } from './lamp';
import { Lamplight } from './light';

/** Every number beyond a plain blow. Damage is a share of the hero's own; seconds are game time. */
export const LIGHT = {
  /** How much more a dazzled enemy takes from the Sage. Bosses cannot be slowed, but this counts for them too. */
  lit: 0.15,
  mote: { speed: 19, turn: 2.4 },
  gleam: { speed: 15, turn: 1.8, dazzle: 1 },
  toss: { speed: 15, turn: 1.8, dazzle: 0.7 },
  flare: { dazzle: 2.2 },
  farlight: { reach: 1.55, dazzle: 2 },
  afterglow: { seconds: 4, radius: 2.6, every: 0.5, damage: 0.22, dazzle: 0.7 },
  /** `from` and `to`: clip seconds spent as light. */
  step: { from: 0.12, to: 0.29, min: 2, max: 8, dazzle: 1.2, near: 2 },
  decoy: { seconds: 2.6, range: 9, radius: 2.8, damage: 1.3, dazzle: 1.6 },
  daybreak: { width: 1.2, radius: 2.7, dazzle: 2.4 },
  beam: { dazzle: 0.9, half: 0.1 /* its drawn width, against its reach in ATTACKS */ },
  sweeping: { arc: 0.6, reach: 0.82, damage: 0.85 },
  lens: { arc: 0.13, reach: 1.5, grows: 0.2 },
  haven: { from: 0.05, to: 0.82, reach: 3.4, damage: 1.3, later: 0.4, apart: 0.15, dazzle: 2.2 },
  mirror: { lights: 5, damage: 0.6, most: 3 },
  resting: { seconds: 5, radius: 2.7, every: 0.5, heal: 0.016, dazzle: 0.7 },
  beacon: { seconds: 4, height: 2.5, every: 0.5, dazzle: 0.8, tug: 2.6, burst: 2.2, far: 11, ahead: 5 },
  string: { lamps: 3, apart: 3.2, reach: 0.72, damage: 0.55 },
  longwatch: { seconds: 2, burst: 1.6 },
  lamptrail: { seconds: 2.6, radius: 1.3, apart: 0.8, dazzle: 1.1, damage: 0.12 },
};

const GOLD = new THREE.Color(1.0, 0.47, 0.13), AMBER = new THREE.Color(1.0, 0.24, 0.035), SPARK = new THREE.Color(1.0, 0.50, 0.15);
const MOTE: RibbonLook = { core: GOLD, tail: AMBER, width: 0.3, life: 0.24, head: 0.85 };
const GLEAM: RibbonLook = { core: GOLD, tail: AMBER, width: 0.58, life: 0.32, head: 1.6 };
const TOSS: RibbonLook = { core: GOLD, tail: AMBER, width: 0.5, life: 0.3, head: 1.4 };
const STEP: RibbonLook = { core: GOLD, tail: AMBER, width: 1.15, life: 0.42, head: 2.2 };
const T = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** 0 at `a`, 1 at `b`, whichever comes first. */
const rise = (a: number, b: number, v: number) => (a < b ? THREE.MathUtils.smoothstep(v, a, b) : 1 - THREE.MathUtils.smoothstep(v, b, a));

/** A light that stays somewhere for a while and acts on whoever is in it. */
interface Place { at: THREE.Vector3; radius: number; born: number; until: number; every: number; next: number; seed: number; follows?: boolean; strength: number; beat(p: Place): void }
/** A lamp hanging in the air on its own. */
interface Hung { mesh: THREE.Mesh; at: THREE.Vector3; height: number; size: number; born: number; until: number; next: number; radius: number; damage: number; burst: number; kind: 'beacon' | 'decoy'; pulse: number; seed: number }
/** A wave of light running outward. */
interface Wave { at: THREE.Vector3; radius: number; born: number; seconds: number; strength: number; seed: number }
interface Dazzled { until: number; seed: number }
/** Enemies can be dazzled and lured; bosses cannot. */
type Foe = Fighter & { dazzle?(seconds: number): void; lure?(at: THREE.Vector3, seconds: number): void; reel?(seconds: number): void };

class SageCraft implements Craft {
  readonly group = new THREE.Group();
  private light: Lamplight; private ribbons: Ribbons; private flight: Flight; private lamp: Lamp;
  private flying = new Map<Shot, Ribbon>();
  private clock = 0;
  private dazzled = new Map<Fighter, Dazzled>();
  private places: Place[] = []; private waves: Wave[] = []; private hung: Hung[] = [];
  private spare: THREE.Mesh[] = [];
  private aim: number | undefined; private far: number | undefined; private prey: Fighter | null = null;
  private stride: { left: number; ribbon: Ribbon; met: Set<Fighter>; from: THREE.Vector3; way: number } | null = null;
  private beats = 0; private shine = 0; // of the beam: beats landed, and how bright it is drawn
  private reach = 0; private seen = 0; // of the beam: how far it goes, and how far it is drawn
  private shelter = 0; private due: Blow | null = null; private caught = 0; private answered = -99;
  private trailed = new THREE.Vector3(); private trailing = false;
  private seeds = 0;

  constructor(pipe: Pipeline, private hero: Hero, private combat: Combat, model: Kit) {
    this.light = new Lamplight(pipe);
    this.ribbons = new Ribbons(pipe);
    this.flight = new Flight(combat);
    this.lamp = new Lamp(hero, model);
    this.group.add(this.light.group, this.ribbons.group);
    combat.on('before', ({ target, blow }) => { if (blow.from === hero && this.dazzled.has(target)) blow.damage *= 1 + LIGHT.lit; });
    combat.on('evade', ({ target, blow }) => { if (target === hero && this.sheltering && (blow.power ?? 1) >= 0.5) this.due ??= blow; });
  }

  private get forms() { return this.hero.forms; }
  private get sheltering() { return this.hero.doing === 'haven' && this.hero.moveAge >= LIGHT.haven.from && this.hero.moveAge < LIGHT.haven.to; }
  private seed() { return (this.seeds = (this.seeds + 0.618) % 1); }

  /** Blows pass through while he is light, and in the shelter. */
  get safe() { return !!this.stride || this.sheltering; }

  // --- what light does to enemies

  private dazzle(f: Fighter, seconds: number) {
    if (f.side !== 'enemy' || f.health.dead) return;
    const had = this.dazzled.get(f), until = this.clock + seconds;
    if (had) had.until = Math.max(had.until, until); else this.dazzled.set(f, { until, seed: this.seed() });
    (f as Foe).dazzle?.(seconds);
  }

  /** One flash: strikes everyone around a point, and dazzles them. */
  private flash(move: Move, at: THREE.Vector3, how: Attack, dazzle: number) {
    for (const side of ['enemy', 'prop'] as const) for (const f of this.combat.within(side, at, how.reach)) { this.dazzle(f, dazzle); if (how.damage > 0) { this.touch(f); this.hero.cut(move, f, { ...how, quiet: true }, at); } }
  }

  /** A few sparks where light meets a body. */
  private touch(f: Fighter, n = 6) { this.sparks(T.copy(f.pos).setY(f.pos.y + f.height * 0.6), n, f.radius * 0.6, 0, 2.2); }

  /** Light that lingers: it burns, but nobody loses their footing over it. */
  private burn(move: Move, f: Fighter, damage: number, at: THREE.Vector3, push = 0) {
    this.combat.strike(f, { from: this.hero, origin: at, kind: move, damage: this.hero.stats.now.damage * damage, push, power: 0.35, echo: true, lingering: true, quiet: true });
    this.touch(f, 2);
  }

  private ring(at: THREE.Vector3, radius: number, strength: number, seconds = 0.55) { this.waves.push({ at: at.clone(), radius, born: this.clock, seconds, strength: strength * (settings.calm ? 0.5 : 1), seed: this.seed() }); }
  private sparks(at: THREE.Vector3, n: number, spread: number, light: number, speed = 1.8) { this.combat.fx.embers(at, n, { spread, speed, size: 0.9, light, color: SPARK }); }

  /** Each staff has a lamp of its own. */
  hold(geo: THREE.BufferGeometry, mat: THREE.Material) { this.lamp.hang(geo, mat); }

  // --- moves

  begin(move: Move, aim?: number, far?: number, prey?: Fighter | null) {
    this.aim = aim; this.far = far; this.prey = prey ?? null;
    if (this.stride) this.appear();
    this.beats = 0;
    if (move === 'haven') { this.caught = 0; this.due = null; }
    if (move === 'roll') { this.trailing = this.forms.has('lamptrail'); this.trailed.set(1e6, 0, 0); }
  }

  land(move: Move, t: number) {
    const { hero, combat } = this, A = ATTACKS[move];
    if (!A) return false;
    const at = move === 'beacon' ? this.ground() : hero.pos.clone();
    combat.tell('swing', { hero, move, at, heading: hero.heading });
    switch (move) {
      case 'mote': case 'glint': this.send(move, A, MOTE, LIGHT.mote.speed, LIGHT.mote.turn); sounds.play('swing.light', { pitch: 5, gain: -5 }); return true;
      case 'gleam': this.send(move, A, GLEAM, LIGHT.gleam.speed, LIGHT.gleam.turn); sounds.play('swing.heavy', { pitch: 4, gain: -5 }); return true;
      case 'toss': this.send(move, A, TOSS, LIGHT.toss.speed, LIGHT.toss.turn); sounds.play('swing.heavy', { pitch: 2, gain: -5 }); return true;
      case 'flare': this.flare(A); return true;
      case 'lightstep': this.leave(t); return true;
      case 'beam': this.beam(A); return true;
      case 'beacon': this.call(at, A); return true;
    }
    return false;
  }

  /** A light flies from the lamp toward whom it is meant for. */
  private send(move: 'mote' | 'glint' | 'gleam' | 'toss', A: Attack, look: RibbonLook, speed: number, homing: number) {
    const { hero, prey } = this, live = prey && !prey.health.dead ? prey : null, { pos, heading } = hero, from = this.lamp.at.clone();
    const near = live ? flat(live.pos, pos) - live.radius : 99, ahead = (from.x - pos.x) * Math.sin(heading) + (from.z - pos.z) * Math.cos(heading);
    if (near < ahead + 0.5 || flat(from, pos) > 2.5) from.set(pos.x, pos.y + 1.3, pos.z); // too close to pass the lamp: it starts from himself
    const way = live ? Math.atan2(live.pos.x - from.x, live.pos.z - from.z) : this.aim ?? heading, burst = move === 'gleam' || move === 'toss';
    this.lamp.flash(burst ? 1.5 : 0.8);
    this.sparks(from, burst ? 10 : 4, 0.12, burst ? 1.6 : 0.8);
    this.shoot(from, way, { look, speed, homing, range: (A.range ?? 12) * Math.min(1.4, hero.stats.now.reach), to: live, hit: (f) => {
      if (burst) return;
      hero.cut(move, f, A);
    }, end: (s) => {
      if (!burst) { this.sparks(s.at, 3, 0.1, 0.5); return; }
      const reach = A.reach * hero.stats.now.reach, on = s.at.clone().setY(floorAt(s.at.x, s.at.z));
      this.ring(on, reach * 1.15, 1.1);
      this.sparks(s.at, 22, 0.4, 3, 2.6);
      this.flash(move, on, { ...A, reach }, LIGHT[move as 'gleam' | 'toss'].dazzle);
    } });
  }

  private shoot(from: THREE.Vector3, heading: number, o: { look: RibbonLook; speed: number; homing: number; range: number; to: Fighter | null; hit(f: Fighter): void; end?(s: Shot): void }) {
    const ribbon = this.ribbons.start(o.look);
    const shot = this.flight.send({ from, heading, speed: o.speed, range: o.range, radius: 0.34, homing: o.homing, to: o.to, hit: (f) => o.hit(f), end: (s) => { ribbon.end(); this.flying.delete(s); o.end?.(s); } });
    this.flying.set(shot, ribbon);
  }

  private flare(A: Attack) {
    const { hero, forms } = this, far = forms.has('farlight'), reach = A.reach * hero.stats.now.reach * (far ? LIGHT.farlight.reach : 1), at = hero.pos.clone();
    this.lamp.flash(2.6);
    this.ring(at, reach * 1.08, 1.15, far ? 0.7 : 0.55);
    this.sparks(at.clone().setY(at.y + 0.5), far ? 60 : 38, 0.8, 2.6, 3.4);
    this.combat.fx.billow(at, reach * 0.6, 8);
    this.combat.fx.jolt(new THREE.Vector3(0, -0.5, 0));
    sounds.play('puzzle.lantern', { at, pitch: 2, gain: 2 }); sounds.play('wave', { at, pitch: 3, gain: -4 });
    this.flash('flare', at, { ...A, reach }, LIGHT.flare.dazzle * (far ? LIGHT.farlight.dazzle : 1));
    if (forms.has('afterglow')) {
      const { seconds, radius, every, damage, dazzle } = LIGHT.afterglow;
      this.places.push({ at, radius: radius * hero.stats.now.reach, born: this.clock, until: this.clock + seconds, every, next: this.clock + every, seed: this.seed(), follows: true, strength: 1.15,
        beat: (p) => { for (const f of this.combat.within('enemy', p.at, p.radius)) { this.dazzle(f, dazzle); this.burn('flare', f, damage, p.at); } } });
    }
  }

  // --- light step

  private leave(t: number) {
    const { hero, forms } = this, { min, max } = LIGHT.step, way = this.aim ?? hero.heading, ribbon = this.ribbons.start(STEP), at = hero.pos.clone();
    const left = Math.min(max, Math.max(min, this.prey ? (this.far ?? 5) - 1.4 : this.far ?? 5));
    this.stride = { left, ribbon, met: new Set(), from: at, way };
    ribbon.to(T.copy(at).setY(at.y + 1.1), t);
    hero.root.visible = false;
    this.sparks(at.clone().setY(at.y + 1), 26, 0.35, 2.4, 1.6);
    this.ring(at, 1.5, 0.7, 0.4);
    sounds.play('dodge', { pitch: 5 }); sounds.play('puzzle.lantern', { at, pitch: 9, gain: -3 });
    if (forms.has('decoy')) {
      const D = LIGHT.decoy, reach = D.radius * hero.stats.now.reach;
      this.hang('decoy', at, 1.0, 1.5, D.seconds, reach, 0, D.damage);
      for (const f of this.combat.within('enemy', at, D.range)) (f as Foe).lure?.(at, D.seconds);
    }
  }

  private travel(dt: number, t: number) {
    const s = this.stride!, { hero } = this, { from, to } = LIGHT.step, left = Math.max(dt, to - hero.moveAge), go = hero.moveAge >= to ? s.left : Math.min(s.left, (s.left * dt) / left);
    const n = Math.max(1, Math.ceil(go / 0.3)), was = hero.pos.clone();
    for (let i = 0; i < n; i++) glide(hero.pos, (Math.sin(s.way) * go) / n, (Math.cos(s.way) * go) / n, hero.radius);
    hero.pos.y = floorAt(hero.pos.x, hero.pos.z);
    s.left -= go;
    s.ribbon.to(T.copy(hero.pos).setY(hero.pos.y + 1.1), t);
    this.combat.fx.embers(T.copy(was).setY(was.y + 0.9), dt * 260, { spread: 0.3, speed: 0.9, size: 0.9, color: SPARK, to: B.copy(hero.pos).setY(hero.pos.y + 1.1) });
    if (this.forms.has('daybreak')) for (const side of ['enemy', 'prop'] as const) for (const f of this.combat.within(side, hero.pos, LIGHT.daybreak.width)) if (!s.met.has(f)) {
      s.met.add(f); this.dazzle(f, LIGHT.daybreak.dazzle); hero.cut('lightstep', f, ATTACKS.lightstep!, was);
    }
    if (hero.moveAge >= to || hero.doing !== 'lightstep' || hero.moveAge < from - 0.05) this.arrive();
  }

  private appear() {
    if (!this.stride) return;
    this.stride.ribbon.end();
    this.stride = null;
    this.hero.root.visible = true;
    this.hero.anew();
    this.lamp.clear();
  }

  private arrive() {
    const { hero } = this, met = this.stride!.met, at = hero.pos.clone(), dawn = this.forms.has('daybreak'), { radius, dazzle } = LIGHT.daybreak, reach = (dawn ? radius : LIGHT.step.near) * hero.stats.now.reach;
    this.appear();
    this.lamp.flash(2);
    this.ring(at, reach * 1.1, dawn ? 1.5 : 0.8, 0.5);
    this.sparks(at.clone().setY(at.y + 0.8), dawn ? 40 : 20, 0.4, dawn ? 4 : 2, 2.6);
    sounds.play('land', { at, pitch: 3 });
    for (const f of this.combat.within('enemy', at, reach)) {
      this.dazzle(f, dawn ? dazzle : LIGHT.step.dazzle);
      if (dawn && !met.has(f)) hero.cut('lightstep', f, ATTACKS.lightstep!, at);
    }
  }

  // --- beam

  private shapeBeam(A: Attack) {
    const { forms } = this, wide = forms.has('sweeping'), long = forms.has('lens'), S = LIGHT.sweeping, L = LIGHT.lens;
    const arc = wide ? S.arc : long ? L.arc : A.arc, reach = A.reach * this.hero.stats.now.reach * (wide ? S.reach : 1) * (long ? L.reach : 1);
    return { arc, reach, damage: A.damage * (wide ? S.damage : 1) * (long ? 1 + L.grows * (this.beats - 1.4) : 1) };
  }

  private beam(A: Attack) {
    const { hero, combat } = this, { pos, heading } = hero, S = this.shapeBeam(A), open = clearFor(pos.x, pos.z, heading, S.reach);
    this.reach = S.arc > 0.4 ? S.reach : open; // a wide beam goes round what stands in its middle
    if (!this.beats++) { sounds.play('wave', { pitch: 6 }); this.seen = 0; }
    this.lamp.flash(1.6);
    for (const side of ['enemy', 'prop'] as const) for (const f of combat.within(side, pos, this.reach + 0.3, heading, S.arc)) {
      this.dazzle(f, LIGHT.beam.dazzle);
      this.touch(f, 5);
      hero.cut('beam', f, { ...A, damage: S.damage, quiet: this.beats > 1 || undefined });
    }
  }

  // --- shelter

  private answer(blow: Blow) {
    const { hero, combat, forms } = this, H = LIGHT.haven, { pos } = hero, first = !this.caught++, foe = blow.from as Foe | null, reach = H.reach * hero.stats.now.reach, at = pos.clone();
    this.answered = this.clock;
    this.lamp.flash(2.2);
    this.ring(at, reach, first ? 1.4 : 0.7);
    this.sparks(at.clone().setY(at.y + 1), first ? 34 : 12, 0.9, 2, 2.4);
    sounds.play('puzzle.lantern', { at, pitch: first ? 4 : 8 });
    if (first) combat.linger(0.3);
    this.flash('haven', at, { damage: H.damage * (first ? 1 : H.later), reach, ahead: 0, arc: Math.PI, push: 7, power: first ? 1.6 : 1.1 }, H.dazzle);
    if (first && foe && flat(foe.pos, pos) < 5) foe.reel?.(0.7);
    if (foe) this.dazzle(foe, H.dazzle);
    if (forms.has('mirror') && this.caught <= LIGHT.mirror.most) {
      const { lights, damage } = LIGHT.mirror, prey = combat.within('enemy', pos, 11);
      for (let i = 0; i < (first ? lights : 2); i++) {
        const to = prey.length ? prey[i % prey.length] : null, way = to ? Math.atan2(to.pos.x - pos.x, to.pos.z - pos.z) + (((i * 7) % 5) - 2) * 0.28 : (i / lights) * 6.283;
        this.shoot(at.clone().setY(at.y + 1.3), way, { look: MOTE, speed: 13, homing: 7, range: 12, to, hit: (f) => hero.cut('haven', f, { ...ATTACKS.mote!, damage }) });
      }
    }
  }

  private rest() {
    const { seconds, radius, every, heal, dazzle } = LIGHT.resting, { hero } = this;
    this.places.push({ at: hero.pos.clone(), radius: radius * hero.stats.now.reach, born: this.clock, until: this.clock + seconds, every, next: this.clock + every, seed: this.seed(), strength: 1.35, beat: (p) => {
      for (const f of this.combat.within('enemy', p.at, p.radius)) this.dazzle(f, dazzle);
      if (!hero.down && flat(hero.pos, p.at) < p.radius) hero.health.heal(hero.health.max * heal);
    } });
  }

  // --- beacon

  /** The nearest solid ground to where he pointed, along the line to him. */
  private ground() {
    const { hero, prey } = this, { pos } = hero, { far, ahead } = LIGHT.beacon, way = this.aim ?? hero.heading, s = Math.sin(way), c = Math.cos(way);
    return this.solid(pos.x + s * Math.min(far, this.far ?? ahead), pos.z + c * Math.min(far, this.far ?? ahead), prey);
  }
  private solid(x: number, z: number, prey?: Fighter | null) {
    const { pos } = this.hero;
    if (prey && !prey.health.dead) { x = prey.pos.x; z = prey.pos.z; }
    const dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz) || 1;
    let far = d;
    while (far > 0.5 && edgeDist(pos.x + (dx / d) * far, pos.z + (dz / d) * far) < 0.4) far -= 0.5;
    const at = new THREE.Vector3(pos.x + (dx / d) * far, 0, pos.z + (dz / d) * far);
    return at.setY(floorAt(at.x, at.z));
  }

  private call(at: THREE.Vector3, A: Attack) {
    const { hero, forms } = this, R = LIGHT.beacon, L = LIGHT.longwatch, S = LIGHT.string, long = forms.has('longwatch'), many = forms.has('string'), reach = A.reach * hero.stats.now.reach * (many ? S.reach : 1);
    const share = many ? S.damage : 1, seconds = R.seconds * (long ? L.seconds : 1), dx = at.x - hero.pos.x, dz = at.z - hero.pos.z, d = Math.hypot(dx, dz) || 1;
    this.lamp.flash(2);
    sounds.play('puzzle.lantern', { at, pitch: -4, gain: 2 }); sounds.play('wave', { at, pitch: -3, gain: -4 });
    for (let i = 0; i < (many ? S.lamps : 1); i++) { // a row across the way he looks, like lamps along a street
      const off = many ? (i - (S.lamps - 1) / 2) * S.apart * hero.stats.now.reach : 0, p = many ? this.solid(at.x + (dz / d) * off, at.z - (dx / d) * off) : at;
      this.combat.fx.stream(this.lamp.at, p.clone().setY(p.y + R.height), SPARK);
      this.hang('beacon', p, R.height, many ? 1.7 : 2.5, seconds, reach, A.damage * share, R.burst * share * (long ? L.burst : 1));
    }
  }

  private hang(kind: Hung['kind'], at: THREE.Vector3, height: number, size: number, seconds: number, radius: number, damage: number, burst: number) {
    const mesh = this.spare.pop() ?? new THREE.Mesh();
    mesh.geometry = this.lamp.mesh.geometry; mesh.material = this.lamp.mesh.material; // like the one he carries
    mesh.castShadow = true; mesh.visible = true;
    this.hero.root.parent?.add(mesh);
    this.hung.push({ kind, mesh, at: at.clone(), height, size, born: this.clock, until: this.clock + seconds, next: this.clock + 0.3, radius, damage, burst, pulse: 0, seed: this.seed() });
  }

  private tend(h: Hung, dt: number) {
    const { light, clock, combat } = this, age = clock - h.born, left = h.until - clock, up = rise(0, 0.35, age), swell = rise(0.5, 0, left), sway = Math.sin(clock * 1.7 + h.seed * 6);
    const y = h.at.y + h.height * (h.kind === 'beacon' ? 0.55 + 0.45 * up : 1) + 0.06 * Math.sin(clock * 2.1 + h.seed * 9), s = h.size * (0.3 + 0.7 * up) * (1 + 0.12 * swell);
    h.mesh.position.set(h.at.x, y + this.lamp.wick * s, h.at.z); h.mesh.scale.setScalar(s); h.mesh.rotation.set(sway * 0.07, h.seed * 6 + clock * 0.25, Math.cos(clock * 1.3 + h.seed * 5) * 0.07);
    h.pulse *= Math.exp(-4.5 * dt);
    const k = up * (0.62 + 0.4 * h.pulse + 0.8 * swell), wick = T.set(h.at.x, y, h.at.z);
    light.glow(wick, (1.3 + 0.35 * h.pulse) * h.size * 0.8, k * 0.75, h.seed);
    light.pool(h.at, h.radius * (0.4 + 0.6 * up), k * 1.1, { seed: h.seed, edge: true });
    if (h.kind === 'beacon') for (let i = 0; i < 5; i++) { // light falling through its panes
      const a = (i / 5) * 6.283 + clock * 0.25 + h.seed * 6, r = h.radius * 0.62;
      light.shaft(wick, B.set(h.at.x + Math.cos(a) * r, h.at.y + 0.05, h.at.z + Math.sin(a) * r), 0.12 * h.size, h.radius * 0.7, k * 0.26, { stream: 0.4, seed: i * 0.21 + h.seed, fade: 0.9 });
    }
    combat.fx.embers(C.set(h.at.x, y, h.at.z), dt * 14, { spread: 0.2 * h.size, speed: 0.5, size: 0.7, color: SPARK });
    if (h.damage && clock >= h.next && left > 0.2) {
      h.next += LIGHT.beacon.every; h.pulse = 1;
      for (const f of combat.within('enemy', h.at, h.radius)) {
        const d = flat(f.pos, h.at);
        this.dazzle(f, LIGHT.beacon.dazzle);
        this.burn('beacon', f, h.damage, h.at, d > 0.8 ? -Math.min(7, d * LIGHT.beacon.tug) : 0);
      }
    }
    if (left > 0) return true;
    const at = h.at.clone(), reach = h.radius * (h.kind === 'beacon' ? 1.1 : 1);
    this.ring(at, reach * 1.15, 1.9, 0.6);
    this.sparks(at.clone().setY(y), 46, 0.5, 3, 3.4);
    combat.fx.billow(at, reach * 0.8, 8);
    combat.fx.jolt(new THREE.Vector3(0, -0.6, 0));
    sounds.play('break.arcane', { at, pitch: 3, gain: -3 });
    this.flash(h.kind === 'beacon' ? 'beacon' : 'lightstep', at, { damage: h.burst, reach, ahead: 0, arc: Math.PI, push: 8, power: 1.6 }, h.kind === 'beacon' ? 1.5 : LIGHT.decoy.dazzle);
    this.store(h);
    return false;
  }
  private store(h: Hung) { h.mesh.removeFromParent(); h.mesh.visible = false; this.spare.push(h.mesh); }

  // --- every frame

  update(dt: number, t: number) {
    const { hero, light, combat, clock: was } = this;
    this.clock += dt;
    const { clock } = this;
    if (this.stride) this.travel(dt, t);
    this.flight.update(dt);
    for (const [s, r] of this.flying) r.to(s.at, t);

    // the shelter
    if (this.due && clock - this.answered >= LIGHT.haven.apart) { const blow = this.due; this.due = null; if (!hero.down) this.answer(blow); }
    if (this.sheltering && this.shelter === 0 && this.forms.has('resting')) this.rest();
    this.shelter = this.sheltering ? Math.min(1, this.shelter + dt * 9) : Math.max(0, this.shelter - dt * 4.5);
    if (this.shelter > 0) this.showShelter();

    // the beam
    const on = hero.doing === 'beam' && this.beats > 0 && hero.moveAge < 0.8;
    this.shine = on ? Math.min(1, this.shine + dt * 12) : Math.max(0, this.shine - dt * 6);
    if (this.shine > 0) this.showBeam(dt);

    // a trail of light behind a dodge
    if (this.trailing && hero.doing !== 'roll') this.trailing = false;
    if (this.trailing && flat(hero.pos, this.trailed) > LIGHT.lamptrail.apart) {
      const L = LIGHT.lamptrail;
      this.trailed.copy(hero.pos);
      this.places.push({ at: hero.pos.clone(), radius: L.radius, born: clock, until: clock + L.seconds, every: 0.4, next: clock + 0.2, seed: this.seed(), strength: 1.7,
        beat: (p) => { for (const f of combat.within('enemy', p.at, p.radius)) { this.dazzle(f, L.dazzle); this.burn('roll', f, L.damage, p.at); } } });
    }

    this.places = this.places.filter((p) => {
      if (p.follows) { p.at.copy(hero.pos); if (hero.down) return false; }
      const k = rise(p.born, p.born + 0.3, clock) * rise(p.until, p.until - 0.5, clock);
      light.pool(p.at, p.radius * 1.12, k * p.strength, { seed: p.seed, edge: true });
      this.combat.fx.embers(T.copy(p.at).setY(p.at.y + 0.15), dt * 7 * p.radius * k, { spread: p.radius * 0.7, speed: 0.55, size: 0.7, color: SPARK });
      if (clock >= p.next) { p.next += p.every; p.beat(p); }
      return clock < p.until;
    });
    this.waves = this.waves.filter((w) => {
      const k = (clock - w.born) / w.seconds;
      if (k >= 1) return false;
      light.pool(w.at, w.radius, w.strength * 0.9 * (1 - k), { front: 1 - (1 - k) ** 2.4, seed: w.seed });
      return true;
    });
    this.hung = this.hung.filter((h) => this.tend(h, dt));

    // sparks before the eyes of whoever is dazzled
    for (const [f, d] of this.dazzled) {
      if (clock > d.until || f.health.dead || !combat.fighters.has(f)) { this.dazzled.delete(f); continue; }
      const k = rise(d.until, d.until - 0.3, clock), r = Math.min(0.9, f.radius * 0.85 + 0.1), y = f.pos.y + Math.min(3.4, f.height + 0.12);
      for (let i = 0; i < 4; i++) {
        const a = clock * 4.6 + (i / 4) * 6.283 + d.seed * 6.283;
        light.glow(T.set(f.pos.x + Math.cos(a) * r, y + 0.07 * Math.sin(a * 2 + d.seed * 9), f.pos.z + Math.sin(a) * r), 0.42 + 0.1 * Math.sin(clock * 11 + i * 2), k * 1.5, d.seed, true);
      }
    }

    this.lamp.lit = this.hung.some((h) => h.kind === 'beacon') ? 0.45 : 1;
    this.lamp.update(clock - was, light, hero.doing && !hero.down ? 1 : 0.4);
    if (!hero.root.visible) light.glow(T.copy(hero.pos).setY(hero.pos.y + 1.1), 2.0, 0.8);
    this.ribbons.update(t);
    light.flush();
  }

  private showShelter() {
    const { light, hero, clock, shelter: k } = this, { pos } = hero;
    light.pool(pos, 2.3 * (0.6 + 0.4 * k), 0.8 * k, { seed: 0.7, edge: true });
    for (let i = 0; i < 12; i++) { // curtains of light standing around him
      const a = (i / 12) * 6.283 + clock * 0.35, r = 1.25 + 0.1 * Math.sin(i * 2.4 + clock * 2), x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r;
      light.shaft(T.set(x, pos.y, z), B.set(x + Math.cos(a) * 0.12, pos.y + (1.7 + 0.5 * Math.sin(i * 1.7 + clock * 1.3)) * (0.4 + 0.6 * k), z + Math.sin(a) * 0.12), 0.7, 0.5, 0.8 * k, { stream: 0.7, seed: i * 0.13, fade: 1 });
    }
  }

  private showBeam(dt: number) {
    const { light, hero, lamp, shine } = this, { heading, pos } = hero, S = this.shapeBeam(ATTACKS.beam!), s = Math.sin(heading), c = Math.cos(heading);
    this.seen += (this.reach - this.seen) * (1 - Math.exp(-16 * dt));
    const beat = 0.8 + 0.2 * Math.sin(this.clock * 26), hot = this.forms.has('lens') ? 0.8 + this.beats * 0.12 : 1, arc = Math.max(0.09, S.arc), wide = S.arc > 0.4, rays = wide ? 5 : 1;
    for (let i = 0; i < rays; i++) {
      const a = heading + (rays > 1 ? (i / (rays - 1) - 0.5) * 1.5 * arc : 0), l = this.seen, end = B.set(pos.x + Math.sin(a) * l, pos.y + 0.55, pos.z + Math.cos(a) * l);
      light.shaft(lamp.at, end, 0.24, 2 * l * Math.tan(rays > 1 ? arc / 3.4 : arc) + 0.5, shine * beat * hot * (rays > 1 ? 0.65 : 1.3), { stream: 9, seed: i * 0.31, fade: 0.75 });
    }
    light.pool(T.set(pos.x + s * 0.3, pos.y, pos.z + c * 0.3), this.seen * 1.05, shine * 1.7 * hot * beat, { heading, spread: arc * 1.25, seed: 0.45 });
    if (this.shine > 0.5) this.combat.fx.embers(T.copy(lamp.at), dt * 90, { spread: 0.3, speed: 1.2, size: 0.8, color: SPARK, to: C.set(pos.x + s * this.seen * 0.9, pos.y + 0.5, pos.z + c * this.seen * 0.9) });
  }

  clear() {
    if (this.stride) this.appear();
    this.hero.root.visible = true;
    this.flight.clear(); this.flying.clear(); this.ribbons.clear();
    for (const h of this.hung) this.store(h);
    this.places = []; this.waves = []; this.hung = []; this.dazzled.clear();
    this.due = null; this.shelter = this.shine = this.beats = 0; this.trailing = false; this.prey = null;
    this.lamp.clear();
    this.light.flush();
  }
}

export const sageCraft = (pipe: Pipeline, hero: Hero, combat: Combat, model: Kit): Craft => new SageCraft(pipe, hero, combat, model);
