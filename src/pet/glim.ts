import * as THREE from 'three';
import { sounds } from '../audio/sounds';
import { damp, wrap } from '../game/ease';
import { floorAt } from '../game/ground';
import { settings } from '../game/settings';
import type { Light } from '../props/glow';
import { Shine } from '../props/glow';
import { BLOCKERS, edgeDist, pathDist } from '../world/layout';
import { TINTS } from './body';
import { PetFigure } from './figure';
import type { PetLook, Treat } from './plan';
import { type Treats, WARM } from './treats';

/** Whom it keeps company: the player's hero, or later anybody else. */
export interface Friend { readonly pos: THREE.Vector3; readonly vel: THREE.Vector3; readonly heading: number; readonly down: boolean }
/** Something to bring. */
export interface Errand { at: THREE.Vector3; waits(): boolean; lift(by: THREE.Vector3): void; rarity?: string }
export interface Moment { /** No enemy is after the hero. */ calm: boolean; /** The feeding screen is open. */ table: boolean; /** Share of night, 0 to 1. */ night: number }

type Doing =
  | 'shy'    // still a stranger: a few steps behind, closer whenever the hero walks on
  | 'along'  // in the air beside the hero
  | 'rest'   // on the ground, looking about, and asleep after a while
  | 'fetch' | 'bring' | 'table';
const TOP = 15; // metres a second at most, so it always catches up
const FAR = 22; // further away than this it comes back at once
const SLEEPY = 16, SIT = 3.2; // seconds of standing still before it dozes, and before it lands
const SHY = { far: 6.2, near: 1.6, walk: 11 }; // metres it keeps at first and at last, and seconds of walking in between

const tmp = new THREE.Vector3();

/** The lantern owlet as a living thing: where it flies, what it looks at and how it feels. It never fights and gives no strength. */
export class Glim {
  readonly figure: PetFigure;
  readonly pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private heading = 0;
  private side = 1; // of the hero, on the screen
  private doing: Doing = 'along';
  private idle = 0; private rested = 0; private next = 2; private trick: 'none' | 'preen' | 'stretch' | 'cock' | 'hop' = 'none'; private trickT = 0;
  private joy = 0;      // seconds of a happy whirl left
  private hold = new THREE.Vector3(); // what it carries hangs here
  private errand: Errand | null = null; private wait = 1;
  private trust = 0;    // 0 to 1, how far a shy one has come
  private bank = 0; private air = 1; private meals: { mesh: THREE.Mesh; t: number }[] = [];
  private turning: { look: PetLook; t: number; shown: boolean } | null = null;
  private halo: Light; private sleep = 0; private blink = 3; private gulp = 0;
  /** Runs when a shy one has made friends. */ onFriend?: () => void;

  constructor(look: PetLook, private who: Friend, private treats: Treats, private burst: (at: THREE.Vector3, color: THREE.Color, power: number, floor: number) => void) {
    this.figure = new PetFigure(look);
    this.halo = treats.shine.add(Shine.Halo, this.pos, new THREE.Color(), 0.9);
  }

  get asleep() { return this.sleep > 0.8; }
  get mood() { return this.doing; }

  /** Appears beside the hero, or as a stranger behind them. */
  appear(shy = false) {
    const { who, pos } = this, back = who.heading + Math.PI + 0.5;
    this.doing = shy ? 'shy' : 'along';
    this.trust = 0; this.vel.set(0, 0, 0); this.errand = null; this.idle = 0; this.sleep = 0;
    const d = shy ? 11 : 1.3;
    pos.set(who.pos.x + Math.sin(back) * d, who.pos.y + (shy ? 3.4 : 1.6), who.pos.z + Math.cos(back) * d);
    this.heading = who.heading;
  }

  /** A treat flies to its beak, and `look` is what it becomes by it. */
  eat(t: Treat, look: PetLook) {
    const mesh = this.treats.model(t), old = this.turning?.look ?? this.figure.look;
    mesh.position.copy(this.who.pos).y += 1.15;
    this.treats.group.add(mesh);
    this.meals.push({ mesh, t: 0 });
    this.sleep = 0; this.idle = 0;
    if (look.stage !== old.stage || look.shape !== old.shape || look.tint !== old.tint) this.turning = { look: { ...look }, t: this.turning?.t ?? 0, shown: false };
  }

  /** Something good happened: it whirls around. */
  cheer(seconds = 1.1) { if (this.doing !== 'shy') { this.joy = Math.max(this.joy, seconds); this.sleep = 0; this.idle = 0; } }

  private say(name: 'pet.glim.coo' | 'pet.glim.eat' | 'pet.glim.grow' | 'pet.glim.joy') { sounds.play(name, { at: this.pos }); }

  /** Free ground to sit on: beside the road at most, because tall grass would swallow it. */
  private seat(x: number, z: number) { return pathDist(x, z) < 0.25 && edgeDist(x, z) > 0.7 && !BLOCKERS.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.25); }

  /** `find` looks for something to fetch; it is asked now and then, and only when there is time. */
  update(dt: number, t: number, now: Moment, find: () => Errand | null) {
    const { who, pos, vel, figure } = this, { pose: p } = figure, pace = Math.hypot(who.vel.x, who.vel.z), goal = tmp;
    if (!dt) { figure.update(); return; }
    if (pos.distanceTo(who.pos) > FAR && this.doing !== 'shy') this.appear();
    this.idle = pace > 0.4 || !now.calm ? 0 : this.idle + dt;
    this.joy = Math.max(0, this.joy - dt);
    const sx = Math.sin(who.heading);
    if (Math.abs(sx) > 0.35) this.side = sx > 0 ? -1 : 1; // it trails, so it never flies in front of a blow

    // --- what to do next
    if (now.table && this.doing !== 'shy') { this.doing = 'table'; this.errand = null; } else if (this.doing === 'table') this.doing = 'along';
    if (this.doing === 'along' || this.doing === 'rest') {
      if ((this.wait -= dt) <= 0) {
        this.wait = 0.5;
        const e = now.calm && !who.down ? find() : null;
        if (e) { this.errand = e; this.doing = 'fetch'; this.rested = 0; }
      }
      if (this.doing === 'along' && this.idle > SIT && !this.joy) { goal.copy(who.pos); goal.x += this.side * 0.95; goal.z += 0.35; if (this.seat(goal.x, goal.z)) { this.doing = 'rest'; this.rested = 0; this.next = 1.5; this.trick = 'none'; } }
      if (this.doing === 'rest' && this.idle === 0) this.doing = 'along';
    }
    const { errand } = this;
    if (errand && (!errand.waits() || who.down)) { this.errand = null; this.doing = 'along'; if (this.hold.lengthSq() && !who.down) this.cheer(0.6); }

    // --- where to
    let speed = TOP, pull = 5.5, landing = false, face: number | null = null;
    const high = figure.tall, floor = floorAt(pos.x, pos.z), bob = Math.sin(t * 2.4) * 0.07;
    switch (this.doing) {
      case 'shy': {
        if (pace > 1) this.trust = Math.min(1, this.trust + dt / SHY.walk);
        const d = SHY.far + (SHY.near - SHY.far) * this.trust, dx = pos.x - who.pos.x, dz = pos.z - who.pos.z, l = Math.hypot(dx, dz) || 1;
        landing = pace < 1 && l < d + 2.5 && this.seat(pos.x, pos.z);
        if (landing) goal.copy(pos); else goal.set(who.pos.x + (dx / l) * d, who.pos.y + 1.3 + bob, who.pos.z + (dz / l) * d);
        speed = 9; face = Math.atan2(-dx, -dz);
        if (this.trust === 1 && l < SHY.near + 1.2) { this.doing = 'along'; this.cheer(1.6); this.say('pet.glim.joy'); this.onFriend?.(); }
        break;
      }
      case 'fetch':
        goal.copy(errand!.at).y += 0.35 + bob;
        if (pos.distanceTo(goal) < 0.35) { errand!.lift(this.hold); this.doing = 'bring'; this.say('pet.glim.coo'); }
        break;
      case 'bring': goal.copy(who.pos).y += 1.0; pull = 7; break;
      case 'table': // beside the hero, turned to the player
        goal.set(who.pos.x - 0.95, 0, who.pos.z + 0.55);
        landing = this.seat(goal.x, goal.z) && Math.hypot(goal.x - pos.x, goal.z - pos.z) < 0.5; face = 0.15;
        goal.y = floorAt(goal.x, goal.z) + (landing ? 0 : this.seat(goal.x, goal.z) ? 0.5 : 0.85 + bob);
        break;
      case 'rest':
        landing = Math.hypot(who.pos.x + this.side * 0.95 - pos.x, who.pos.z + 0.35 - pos.z) < 0.5 || this.air < 0.3;
        if (this.air < 0.3) goal.copy(pos); else goal.set(who.pos.x + this.side * 0.95, floorAt(pos.x, pos.z) + (landing ? 0 : 0.6), who.pos.z + 0.35);
        this.rested += dt;
        break;
      default: {
        const hide = now.calm ? 0 : 1; // in a fight it keeps low and well behind
        goal.set(who.pos.x + this.side * (1.2 + hide * 0.4) + who.vel.x * 0.14, who.pos.y + 1.45 - hide * 0.35 + bob, who.pos.z - Math.cos(who.heading) * (0.35 + hide * 0.5) - 0.2 + who.vel.z * 0.14);
        if (this.joy > 0) { const a = t * 7.5; goal.set(who.pos.x + Math.sin(a) * 1.25, who.pos.y + 1.5 + Math.sin(t * 5) * 0.25, who.pos.z + Math.cos(a) * 1.25); pull = 8; }
      }
    }
    if (landing) goal.y = floorAt(goal.x, goal.z);

    // --- fly there
    goal.sub(pos).multiplyScalar(pull);
    if (!landing) goal.addScaledVector(who.vel, this.doing === 'fetch' ? 0 : 0.7);
    const want = goal.length();
    if (want > speed) goal.multiplyScalar(speed / want);
    vel.lerp(goal, 1 - Math.exp(-(landing ? 9 : 6.5) * dt));
    pos.addScaledVector(vel, dt);
    if (pos.y < floor) { pos.y = floor; vel.y = Math.max(0, vel.y); }
    const flat = Math.hypot(vel.x, vel.z), up = pos.y - floor, down = landing && up < 0.12;
    if (down && this.air > 0.5) this.gulp = -0.7; // knees bend as it touches down
    this.air = damp(this.air, down ? 0 : 1, 10, dt);

    // --- turn: where it goes when it moves, otherwise where the hero looks
    const aim = face ?? (flat > 1.2 ? Math.atan2(vel.x, vel.z) : this.doing === 'rest' ? this.side * -0.55 : who.heading), turn = wrap(aim - this.heading), step = turn * (1 - Math.exp(-(down ? 3.5 : 7) * dt));
    this.heading += step;
    this.bank = damp(this.bank, THREE.MathUtils.clamp((-step / dt) * 0.16, -0.6, 0.6) * this.air, 6, dt);

    // --- body
    const climb = THREE.MathUtils.clamp(vel.y * 0.12, -0.3, 0.45);
    p.open = damp(p.open, down ? 0 : 1, 12, dt);
    p.effort = damp(p.effort, down ? 0 : THREE.MathUtils.clamp(0.62 + climb + flat * 0.02 + (flat < 2 ? 0.15 : 0), 0.35, 1), 7, dt);
    p.beat += dt * (13 + p.effort * 9) * (1.15 - figure.look.stage * 0.12);
    p.stream = damp(p.stream, Math.min(1, flat / 7), 5, dt);
    p.lean = damp(p.lean, down ? 0 : -0.44 + Math.min(0.30, flat * 0.04), 6, dt); // leaning back, so that its light is seen from above
    p.sweep = damp(p.sweep, THREE.MathUtils.clamp((step / dt) * 0.13, -0.7, 0.7), 5, dt);
    this.act(dt, t, down);

    // --- light: soft, never a beam, and low while there is danger
    const { glass } = TINTS[figure.look.tint], lit = (now.calm ? 1 : 0.4) * (1 - this.sleep * 0.6), k = 1 - Math.exp(-4 * dt);
    p.glow += ((0.85 + now.night * 0.6) * lit + (this.turning ? 1.2 : 0) - p.glow) * k;
    this.halo.color.copy(WARM).lerp(glass, 0.35);
    this.halo.at.copy(pos).y += high * 0.36;
    this.halo.size = high * (1.35 + now.night * 0.7);
    this.halo.power = p.glow * (0.32 + now.night * 0.12);
    this.hold.set(pos.x, Math.max(floor, pos.y - 0.28), pos.z);

    const { root } = figure;
    root.position.copy(pos);
    root.position.y += down ? 0 : (Math.sin(p.beat) * -0.02 * p.effort);
    root.rotation.set(0, this.heading, this.bank, 'YXZ');
    figure.update();
  }

  /** Small things that make it alive: glances, blinks, dozing, swallowing, growing. */
  private act(dt: number, t: number, down: boolean) {
    const { figure, who, pos } = this, { pose: p } = figure, calm = settings.calm;
    let look = 0, nod = 0, cock = 0, shut = 0, stretch = Math.sin(t * 2.2) * 0.012, quick = 9;
    const toHero = wrap(Math.atan2(who.pos.x - pos.x, who.pos.z - pos.z) - this.heading);
    if (this.doing === 'rest' && down) {
      const tired = this.rested > SLEEPY && !this.meals.length;
      this.sleep = damp(this.sleep, tired ? 1 : 0, tired ? 0.8 : 6, dt);
      if (this.sleep > 0.05) { nod = 0.32 * this.sleep; shut = this.sleep; stretch = -0.07 * this.sleep + Math.sin(t * 1.5) * 0.028 * this.sleep; cock = 0.12 * this.sleep; quick = 3; }
      if (!tired) {
        this.trickT += dt;
        if ((this.next -= dt) <= 0) {
          const r = Math.random(); // which small thing comes next is up to it
          this.trick = r < 0.3 ? 'cock' : r < 0.5 ? 'preen' : r < 0.65 ? 'stretch' : r < 0.8 ? 'hop' : 'none';
          this.trickT = 0; this.next = 1.4 + Math.random() * 2;
          if (this.trick === 'none') this.glance = (Math.random() - 0.5) * 4.2; // an owl's head goes nearly all the way round
          if (this.trick === 'cock' && Math.random() < 0.35) this.say('pet.glim.coo');
        }
        const k = this.trickT;
        if (this.trick === 'cock') { look = THREE.MathUtils.clamp(toHero, -2, 2); cock = 0.42 * Math.sin(Math.min(1, k * 1.4) * Math.PI); nod = -0.25; }
        else if (this.trick === 'preen') { look = 1.9; nod = 0.42 + Math.sin(k * 19) * 0.12; }
        else if (this.trick === 'stretch') { const s = Math.sin(Math.min(1, k / 1.1) * Math.PI); p.open = Math.max(p.open, s * 0.85); stretch = s * 0.09; nod = -0.2 * s; }
        else if (this.trick === 'hop' && k < 0.34) { stretch = 0.10 * Math.sin((k / 0.34) * Math.PI * 2); figure.root.position.y += Math.sin((k / 0.34) * Math.PI) * 0.12; pos.y += Math.sin((k / 0.34) * Math.PI * 2) * dt * 1.0; }
        else look = this.glance;
      }
    } else {
      this.sleep = damp(this.sleep, 0, 7, dt);
      shut = this.sleep;
      if (this.errand && this.doing === 'fetch') { look = THREE.MathUtils.clamp(wrap(Math.atan2(this.errand.at.x - pos.x, this.errand.at.z - pos.z) - this.heading), -1.2, 1.2); nod = 0.3; }
      else if (this.doing === 'shy' && down) { look = THREE.MathUtils.clamp(toHero, -1.5, 1.5); cock = 0.3 * Math.sin(t * 1.3); nod = -0.2; }
      else if (this.doing === 'table') { look = Math.sin(t * 0.7) * 0.22; nod = -0.30; cock = Math.sin(t * 0.9) * 0.16; }
      else look = Math.sin(t * 0.9) * 0.35;
      nod += p.lean * -0.55; // the head stays level
    }
    if ((this.blink -= dt) < 0.13) { shut = Math.max(shut, 1); quick = 26; if (this.blink < 0) this.blink = 2 + Math.random() * 3.5; }

    // a meal: it comes flying, the beak goes up, and down it goes
    for (const m of [...this.meals]) {
      m.t += dt / 0.42;
      const beak = tmp.copy(pos); beak.y += figure.tall * 0.76; beak.x += Math.sin(this.heading) * figure.tall * 0.3; beak.z += Math.cos(this.heading) * figure.tall * 0.3;
      m.mesh.position.lerp(beak, Math.min(1, m.t * m.t)); m.mesh.position.y += Math.sin(Math.min(1, m.t) * Math.PI) * 0.03;
      m.mesh.scale.setScalar(0.62 * (1.2 - Math.min(1, m.t) * 0.55)); m.mesh.rotation.y += dt * 6;
      nod = -0.45;
      if (m.t >= 1) { m.mesh.removeFromParent(); this.meals.splice(this.meals.indexOf(m), 1); this.gulp = 1; this.say('pet.glim.eat'); }
    }
    if (this.gulp) { stretch += -0.16 * Math.abs(this.gulp) * Math.cos((1 - Math.abs(this.gulp)) * 9); nod += 0.2 * Math.max(0, this.gulp); this.gulp = Math.abs(this.gulp) < 0.03 ? 0 : this.gulp * Math.exp(-4.5 * dt); }

    // becoming another: it trembles and brightens, then stands there changed
    const c = this.turning;
    if (c && !this.meals.length) {
      const older = c.look.stage > figure.look.stage || c.shown;
      c.t += dt;
      if (!c.shown) { stretch += (calm ? 0 : Math.sin(c.t * 46) * 0.035) - 0.10 * Math.min(1, c.t * 1.6); nod = 0.25; shut = Math.max(shut, 0.9); }
      if (c.t > 0.75 && !c.shown) {
        c.shown = true;
        const grown = c.look.stage > figure.look.stage;
        figure.become(c.look);
        this.gulp = -1;
        this.burst(tmp.copy(pos).setY(pos.y + figure.tall * 0.4), WARM, grown ? 0.8 : 0.45, floorAt(pos.x, pos.z));
        this.say(grown ? 'pet.glim.grow' : 'pet.glim.joy');
      }
      if (c.shown) p.open = Math.max(p.open, Math.sin(Math.min(1, (c.t - 0.75) / 0.9) * Math.PI) * (older ? 1 : 0.7)); // and shows its wings
      if (c.t > 1.7) this.turning = null;
    }
    const k = 1 - Math.exp(-quick * dt);
    p.look += (look - p.look) * k; p.nod += (nod - p.nod) * k; p.cock += (cock - p.cock) * k; p.shut += (shut - p.shut) * (1 - Math.exp(-(quick > 20 ? 30 : 9) * dt)); p.stretch += (stretch - p.stretch) * (1 - Math.exp(-22 * dt));
  }
  private glance = 0;

  /** Lets go of what it was after, for example before the map changes. */
  rest() { this.errand = null; this.doing = this.doing === 'shy' ? 'shy' : 'along'; for (const m of this.meals) m.mesh.removeFromParent(); this.meals = []; }
  /** Out of sight: its light goes too. */
  hide() { this.halo.power = 0; }
}
