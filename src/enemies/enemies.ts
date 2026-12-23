import * as THREE from 'three';
import { DIFFICULTY } from '../game/difficulty';
import type { Combat, Prey } from '../game/combat';
import { glide } from '../game/ground';
import type { Hero } from '../hero/hero';
import type { Pipeline } from '../render/pipeline';
import type { CombatFx } from '../world/combatfx';
import { rng } from '../world/layout';
import type { Telegraphs } from '../world/telegraph';
import { Bars } from './bars';
import { loadModel, type Model } from './body';
import type { Arena, Enemy, Rank } from './enemy';
import { Beams } from './beams';
import { Drumlin } from './drumlin';
import { Floeguard } from './floeguard';
import { EliteFx } from './elitefx';
import { Names } from './names';
import { grant, pickPower, type Power, type PowerName } from './powers';
import { Dunedelver } from './dunedelver';
import { Galewing } from './galewing';
import { Geodling } from './geodling';
import { Gusts } from './gusts';
import { Hazards } from './hazards';
import { LanternLight } from './lifethings';
import { Life, type Plan } from './lives';
import { Lampwright } from './lampwright';
import { Nightbloom } from './nightbloom';
import { Padcroak } from './padcroak';
import { Prismsnail } from './prismsnail';
import { gather } from './prey';
import { forget, reveal, type Seen } from './reveal';
import { Ruinbound } from './ruinbound';
import { Rustling } from './rustling';
import { Scrapjaw } from './scrapjaw';
import { Shelter } from './shelter';

/** Every enemy the game knows. Its model is public/models/enemies/<name>.glb. */
const KINDS = {
  rustling: Rustling, scrapjaw: Scrapjaw, ruinbound: Ruinbound, lampwright: Lampwright,
  drumlin: Drumlin, floeguard: Floeguard,
  padcroak: Padcroak, nightbloom: Nightbloom,
  prismsnail: Prismsnail, geodling: Geodling,
  dunedelver: Dunedelver, galewing: Galewing,
} satisfies Record<string, new (m: Model, a: Arena, x: number, z: number, heading: number, rank: Rank) => Enemy>;
export type Kind = keyof typeof KINDS;

/** One place where a fight happens. Everyone stands there from the start, disguised; each wave stirs when the one before is beaten. */
export interface Encounter {
  /** Middle of the fight, and how close the hero comes before the first wave stirs. */
  at: [number, number]; wake: number;
  /** Higher levels take and deal more, and drop better things. */
  level?: number;
  /** A sealed chest that opens once everyone here is beaten, by its id. */
  opens?: string;
  waves: Spot[][];
  /** Seconds of quiet before the last wave: it waits until everyone else is beaten, so the hero can breathe, wins back some health and knows that something is coming. */
  breath?: number;
}
export interface Spot { kind: Kind; x: number; z: number; /** Busy with something of its own until it is roused, instead of hiding. */ life?: Plan; /** Stronger, with a power: this one, or any that suits it. */ elite?: boolean; power?: PowerName; noLoot?: boolean }

const APART = 0.42; // seconds between two blows, long enough to dodge one and see the next
const ASIDE = 9; // metres from the hero at which someone else's fight does not concern them
const FORGET = 21; // metres from the fight at which enemies give up the chase
const CLOSE = 14; // metres from where the hero starts: these fights must stand before the game begins
const REST = 240; // seconds until a beaten fight fills again, once the hero is far away
const PACK = 4; // from so many enemies on, a fight may bring forth an elite that is not planned
const CHANCE = { first: 0.3, again: 0.65 }; // of that, on the first visit and when the place has filled again
const SCARS = [0.5, 0.25, 0]; // share of its wounds an enemy mends after the hero's first, second and any later fall in this fight, so every try counts and nobody is stuck for ever. It mends all of them when he runs
const MERCY = 0.25; // share of the hero's full health that a fight's quiet moment gives back
const LAST = 0.3; // seconds of slower time when the player fells the last of a group
const LITTER = 6; // so many beaten enemies lie about at most: before one more, the oldest sinks
const CLIMB = 2; // levels it can gain that way, so a long stay on one map does not run away

interface Fight { plan: Encounter; level: number; /** Its level on the first visit. */ first: number; wave: number; waves: Enemy[][]; on: boolean; since: number; done: number; /** When its quiet moment ends, 0 before it. */ quiet: number; /** How often the hero fell here. */ falls: number; /** `company` when it woke. */ company: number }

/** All enemies of the current map: places them, wakes them in waves and shares out turns to attack. */
export class Enemies {
  private fights: Fight[] = [];
  private readonly prey: Prey[] = []; // everyone who can be hurt now, the hero first
  /** Fights further off, whose models still have to come. See `follow`. */
  private waiting: { plan: Encounter; level: number }[] = [];
  private shown = true;
  private models: Partial<Record<Kind, Model>> = {};
  all: Enemy[] = [];
  private standing: Enemy[] = [];
  private lives: Life[] = [];
  private lamp: LanternLight;
  private hazards: Hazards; private beams: Beams; private gusts: Gusts; private shelter: Shelter; private bars: Bars;
  private light: EliteFx; private names: Names; private powers: Power[] = [];
  /** Decides about unplanned elites, 0 to 1. Tests and pictures set it to `() => 1`, so nothing comes by chance. */
  luck: () => number = Math.random;
  private arena: Arena;
  private lastTurn = 0;
  private due: { by: Enemy; on: Prey; at: number; flies: boolean }[] = []; // blows on their way
  private fell = false; // the hero is down, or being carried back
  /** 0 when nobody hunts the hero, towards 1 for a pack or a big enemy up close. */
  heat = 0;
  /** How many are with the player. A fight goes by this from the moment it wakes. */
  company = 0;
  /** Asked about a fight that would wake because the hero came close: true lets it sleep on. A world event sets it, and takes it back. */
  lull: ((plan: Encounter) => boolean) | null = null;
  /** Leaves stay out of its way as they do for enemies on the hunt. A world event sets it, and takes it back. */
  kept: Seen | null = null;
  /** Told when the last wave of a fight is beaten. */
  onBeaten: (plan: Encounter) => void = () => {};

  /** While a scene plays nobody notices the hero, and whoever was fighting goes home. */
  blind = false;

  constructor(pipe: Pipeline, private scene: THREE.Object3D, glow: THREE.Object3D, private hero: Hero, fight: Combat, fx: CombatFx, warnings: Telegraphs, camera: THREE.Camera) {
    const own = this;
    this.prey.push(hero);
    this.hazards = new Hazards(pipe, glow, fight, fx, warnings, this.prey);
    this.beams = new Beams(pipe, glow);
    this.gusts = new Gusts(pipe, glow);
    this.shelter = new Shelter(pipe, glow);
    this.lamp = new LanternLight(pipe, glow);
    this.bars = new Bars(glow);
    this.light = new EliteFx(pipe, glow, fight, this.prey);
    this.names = new Names(camera);
    this.arena = {
      hero, prey: this.prey, fight, fx, warnings, hazards: this.hazards, beams: this.beams, gusts: this.gusts, shelter: this.shelter, rnd: rng(4711), time: 0,
      get crowd() { return own.standing; },
      turn: (e, lands, flies) => this.turn(e, lands, flies),
      join: (e, beside) => { this.add(e); const f = this.fights.find((f) => f.waves.some((w) => w.includes(beside))); if (f) { e.brace(f.company); f.waves.find((w) => w.includes(beside))!.push(e); } },
    };
    fight.on('death', (h) => { if (h.target !== hero) return; this.fell = true; for (const f of this.fights) if (f.on) f.falls++; });
    fight.on('death', ({ target, from, lingering }) => { // the last of a group falls: the moment lasts a little longer
      const f = this.fights.find((f) => f.waves.some((w) => w.includes(target as Enemy))), all = f?.waves.flat();
      if (all && all.length > 2 && !lingering && from?.side !== 'ally' && all.every((e) => e.health.dead)) fight.linger(LAST);
    });
    fight.on('revive', () => {
      this.hazards.clear(); this.light.clear();
      for (const f of this.fights) { this.rest(f); f.done = this.arena.time; } // what was cleared stays clear on the way back
      this.fell = false;
    });
  }

  /** Downloads the models a map's fights need. */
  static async fetch(plans: Encounter[] = []): Promise<Partial<Record<Kind, Model>>> {
    const kinds = [...new Set(plans.flatMap((p) => p.waves.flat().map((s) => s.kind)))];
    return Object.fromEntries(await Promise.all(kinds.map(async (k) => [k, await loadModel(k)] as const)));
  }

  /** Something wide comes by: whoever sleeps within `radius` of there shuffles away, or along `aside` (one metre long) so as not to be driven ahead of it. Answers how far the worst of them is still in the way. */
  part(at: { x: number; z: number }, radius: number, dt: number, aside?: { x: number; z: number }) {
    let left = 0;
    for (const e of this.standing) {
      const x = e.pos.x - at.x, z = e.pos.z - at.z, d = Math.hypot(x, z) || 1, m = radius + e.radius, go = Math.min(m - d, dt * 1.6);
      if (!e.asleep || d >= m) continue;
      glide(e.pos, (aside?.x ?? x / d) * go, (aside?.z ?? z / d) * go, e.radius * 0.8);
      left = Math.max(left, m - Math.hypot(e.pos.x - at.x, e.pos.z - at.z));
    }
    return left;
  }

  /** Downloads enemies that something besides the map's own fights will bring. */
  async bring(kinds: Kind[]) { for (const k of kinds) this.models[k] ??= await loadModel(k); }

  /** The fights a hero who starts at `from` can reach at once. The kinds that only stand further off are downloaded during play, so the game begins sooner. */
  static close(plans: Encounter[] = [], from: { x: number; z: number }) { return plans.filter((p) => Math.hypot(p.at[0] - from.x, p.at[1] - from.z) < CLOSE); }

  /** Loads and places the enemies of a map. Call after the world is built, since props decide where they can walk. With `from`, call `follow` once the game runs. */
  async enter(plans: Encounter[] = [], extra = 0, from?: { x: number; z: number }) {
    this.clear();
    this.models = { ...this.models, ...(await Enemies.fetch(from ? Enemies.close(plans, from) : plans)) };
    for (const plan of plans) {
      const level = (plan.level ?? 1) + extra;
      if (plan.waves.flat().every((s) => this.models[s.kind])) this.fights.push(this.fill(plan, level)); else this.waiting.push({ plan, level });
    }
  }

  /** Brings the fights `enter` left out. True when there were any, and they are placed. */
  async follow() {
    const { waiting } = this;
    if (!waiting.length) return false;
    for (let pause = 4; ; pause = Math.min(60, pause * 2)) {
      const models = await Enemies.fetch(waiting.map((w) => w.plan)).catch(() => null); // a lost connection: try again later
      if (this.waiting !== waiting) return false; // the hero has gone to another map
      if (models) { this.models = { ...this.models, ...models }; break; }
      await new Promise((done) => setTimeout(done, pause * 1000));
    }
    this.waiting = [];
    for (const { plan, level } of waiting) this.fights.push(this.fill(plan, level));
    this.show(this.shown);
    return true;
  }

  /** Those who are up and after somebody. */
  get awake() { return this.standing.filter((e) => e.hunting); }

  /** Scenes hide everyone for a while. */
  show(on: boolean) { this.shown = on; for (const e of this.all) e.body.root.visible = on; for (const l of this.lives) l.show(on); if (!on) this.lamp.set(0); }

  clear() {
    for (const p of this.powers) p.dispose();
    for (const e of this.all) e.dispose();
    for (const l of this.lives) l.dispose();
    this.lives = []; this.lamp.set(0); this.powers = []; this.light.clear(); this.names.clear();
    this.due = []; this.all = []; this.standing = []; this.fights = []; this.waiting = [];
    this.hazards.clear();
    this.heat = 0; this.lastTurn = -1e9;
    forget();
  }

  private fill(plan: Encounter, level: number, first = level): Fight {
    const again = level > first, all = plan.waves.flat(), late = plan.waves.at(-1)!;
    // where many fight, one of the last wave may be more than it seems; easy places stay easy the first time
    const risen = !all.some((s) => s.elite) && all.length >= PACK && level > 1 && this.luck() < (again ? CHANCE.again : CHANCE.first) ? late[Math.floor(this.luck() * late.length)] : null;
    const rank = (s: Spot, w: Spot[]) => (s.elite || s === risen ? { level, elite: true, power: (!again && s.power) || pickPower(s.kind, w.length < 2, this.luck) } : { level, elite: false });
    const waves = plan.waves.map((w) => w.map((s) => this.spawn(s.kind, s.x, s.z, rank(s, w), s.noLoot)));
    for (const l of this.lives) if (l.fight === plan) l.dispose();
    this.lives = this.lives.filter((l) => l.fight !== plan);
    plan.waves.forEach((w, i) => w.forEach((s, j) => { if (s.life) this.lives.push((waves[i][j].life = new Life(s.life, plan, waves[i][j], this.arena.fx, this.scene, this.lamp))); }));
    return { plan, level, first, wave: 0, waves, on: false, since: 0, done: 0, quiet: 0, falls: 0, company: 0 };
  }

  /** Puts one enemy into the world, asleep. */
  spawn(kind: Kind, x: number, z: number, rank: Rank = { level: 1, elite: false }, noLoot = false): Enemy {
    const e = new KINDS[kind](this.models[kind]!, this.arena, x, z, this.arena.rnd() * Math.PI * 2, rank);
    e.noLoot = noLoot;
    if (rank.power) this.powers.push((e.power = grant(rank.power, e, e.arena, this.light)));
    this.add(e);
    return e;
  }

  /** Brings in an enemy that belongs to no fight, such as one a world event wakes. It rises at once and is as strong as those nearby. Null where the map has none. Send it away with `dismiss`. */
  visit(x: number, z: number, o: { elite?: boolean } = {}): Enemy | null {
    const far = (f: Fight) => Math.hypot(f.plan.at[0] - x, f.plan.at[1] - z), near = [...this.fights].sort((a, b) => far(a) - far(b))[0], many = new Map<Kind, number>();
    if (!near) return null;
    for (const s of near.plan.waves.flat()) many.set(s.kind, (many.get(s.kind) ?? 0) + 1);
    const kind = [...many].sort((a, b) => b[1] - a[1])[0][0]; // the common sort here, never the big one
    const e = this.spawn(kind, x, z, o.elite ? { level: near.level, elite: true, power: pickPower(kind, true, this.luck) } : { level: near.level, elite: false });
    e.rouse(0.35);
    return e;
  }

  /** Takes an enemy out of the world. Nobody counts it as beaten. */
  dismiss(e: Enemy) { if (!e.health.dead) e.leave(); }

  private add(e: Enemy) {
    this.all.push(e); this.standing.push(e);
    this.scene.add(e.body.root);
    this.arena.fight.add(e);
  }

  /** Busy with someone who is not with the hero, and away from both: that fight has no part in the hero's. */
  private aside(e: Enemy) { return e.target.side === 'ally' && !e.target.company && Math.hypot(e.pos.x - this.hero.pos.x, e.pos.z - this.hero.pos.z) > ASIDE; }

  /** At most a few attack at once, and their blows land apart, so every warning can be read and dodged. */
  private turn(e: Enemy, lands: readonly number[] = [0.8], flies = false) {
    if (this.aside(e)) return true;
    const { time } = this.arena;
    if (e.dazzled) return false;
    this.due = this.due.filter((b) => b.at > time && (b.flies || (b.by.attacking && !b.by.health.dead)));
    if (lands.some((s) => this.due.some((b) => Math.abs(b.at - time - s) < APART))) return false;
    // a party draws one more at once, but never more at the hero than there would be alone
    const others = this.standing.filter((o) => o !== e && o.attacking && !this.aside(o)), most = 1 + Math.floor(this.standing.filter((o) => o.hunting).length / DIFFICULTY.crowd);
    if (others.length >= most + (this.company > 1 ? 1 : 0) || (e.target === this.hero && others.filter((o) => o.target === e.target).length >= most) || time - this.lastTurn < 0.2) return false;
    this.lastTurn = time;
    for (const s of lands) this.due.push({ by: e, on: e.target, at: time + s, flies });
    return true;
  }

  private stir(f: Fight) {
    if (!f.on) { f.company = this.company; for (const e of f.waves.flat()) if (!e.health.dead) e.brace(f.company); }
    f.on = true;
    f.since = this.arena.time;
    f.waves.forEach((w, i) => { for (const e of w) this.stands(e, i <= f.wave); }); // a wide swing at this wave must not fell the next one in its sleep
    for (const e of f.waves.slice(0, f.wave).flat()) e.rouse(); // whoever is left of an earlier wave comes along
    f.waves[f.wave].forEach((e, i) => e.rouse(i * 0.16 + (i ? this.arena.rnd() * 0.12 : 0), i === 0));
  }

  /** The hero got away or fell: whoever still stands goes home. Beaten enemies stay beaten. */
  private rest(f: Fight) { f.on = false; f.quiet = 0; for (const e of f.waves.flat()) { this.stands(e, true); e.calm(this.fell ? SCARS[Math.min(Math.max(1, f.falls), SCARS.length) - 1] : 1); } }

  /** The quiet moment gives the hero some health, as a boss does between its parts. */
  private mend() {
    const { hero, arena } = this;
    if (hero.down || hero.health.ratio > 0.995) return;
    hero.health.heal(hero.health.max * MERCY);
    arena.fx.mend(hero.pos.clone().setY(hero.pos.y + 0.2), hero.pos.clone().setY(hero.pos.y + 1.1));
  }

  /** Whether a sleeper can be struck. Those awake decide for themselves. */
  private stands(e: Enemy, yes: boolean) { if (e.asleep && !e.health.dead) yes ? this.arena.fight.fighters.add(e) : this.arena.fight.fighters.delete(e); }

  private direct(f: Fight) {
    const { hero, arena } = this, { at, wake } = f.plan, d = Math.hypot(hero.pos.x - at[0], hero.pos.z - at[1]), left = (w: Enemy[]) => w.filter((e) => !e.health.dead);
    if (f.wave >= f.waves.length) {
      if (arena.time - f.done > REST && d > 30) { // the place fills again, a little tougher
        const next = this.fill(f.plan, Math.min(f.level + 1, f.first + CLIMB), f.first);
        this.fights[this.fights.indexOf(f)] = next;
      }
      return;
    }
    if (this.blind) { if (f.on || f.waves.flat().some((e) => e.hunting)) this.rest(f); return; }
    const now = f.waves[f.wave];
    if (!f.on) {
      if (!hero.down && ((d < wake && !this.lull?.(f.plan)) || now.some((e) => !e.asleep && e.hunting))) this.stir(f); // coming close, or striking one, wakes them all
      return;
    }
    if (d > FORGET) { this.rest(f); return; }
    const last = f.wave === f.waves.length - 1, { breath = 0 } = f.plan, pause = breath > 0 && f.wave === f.waves.length - 2, alive = left(last ? f.waves.flat() : pause ? f.waves.slice(0, f.wave + 1).flat() : now);
    if (!alive.length || (!last && !pause && alive.length === 1 && now.length > 2)) { // the next wave overlaps the last of this one
      if (pause && !f.quiet) { f.quiet = arena.time + breath; this.mend(); }
      if (pause && arena.time < f.quiet) return;
      f.wave++;
      if (last) { f.done = arena.time; f.on = false; this.onBeaten(f.plan); } else this.stir(f);
    } else for (const e of f.waves.slice(f.wave + 1).flat()) if (!e.asleep && e.hunting) { f.wave = f.waves.findIndex((w) => w.includes(e)); this.stir(f); break; }
  }

  update(dt: number, t: number) {
    this.arena.time = t;
    gather(this.hero, this.arena.fight, this.prey);
    for (const f of [...this.fights]) this.direct(f);
    const { pos } = this.hero;
    for (const e of this.all) { // far sleepers cost nothing
      const up = e.hunting || e.health.dead || Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 34;
      e.body.root.resting = !up;
      if (up) e.update(dt);
    }
    const fallen = this.all.filter((e) => e.health.dead && e.body.remains && !e.gone).sort((a, b) => b.body.remains!.age - a.body.remains!.age);
    for (const e of fallen.slice(0, Math.max(0, fallen.length - LITTER))) e.body.remains!.hasten();
    if (this.all.some((e) => e.gone)) {
      for (const e of this.all) if (e.gone) e.dispose();
      this.all = this.all.filter((e) => !e.gone);
    }
    if (this.standing.some((e) => e.health.dead)) this.standing = this.standing.filter((e) => !e.health.dead);
    for (const p of this.powers) p.update(dt);
    if (this.powers.some((p) => p.over)) this.powers = this.powers.filter((p) => { if (p.over) p.dispose(); return !p.over; });
    this.hazards.update(t);
    this.light.update(t);
    this.names.update(t, this.standing, pos);
    this.beams.update();
    this.gusts.update(t);
    this.shelter.update(dt, this.standing);
    this.bars.update(dt, this.standing);
    reveal(dt, this.standing, pos, this.kept);
    const near = this.standing.reduce((n, e) => n + (e.hunting ? e.nature.menace * (e.elite ? 2 : 1) : 0), 0);
    this.heat = this.hero.down ? 0 : Math.min(1, near);
  }
}
