import * as THREE from 'three';
import { sounds, type SoundName } from '../../audio/sounds';
import type { Joints } from '../../boss/puppet';
import type { Encounter } from '../../enemies/enemies';
import type { Enemy } from '../../enemies/enemy';
import type { Hit, Prey } from '../../game/combat';
import { fierceness } from '../../game/difficulty';
import { floorAt } from '../../game/ground';
import { Health } from '../../game/health';
import { levels, walk } from '../../game/walk';
import { ROUTE } from '../../maps';
import { twin } from '../../render/material';
import { kit } from '../../world/assets';
import { url } from '../../world/files';
import { BLOCKERS, edgeDist } from '../../world/layout';
import type { Ctx, Goal, Outcome, WorldEvent } from '../event';
import { CaravanBody, LAMPS } from './body';
import { CaravanLights } from './lights';
import { caravans, type Manifest } from './manifest';
import { Road } from './road';
import { type Ambush, BORED, GRUDGE, HEALTH, LIGHTS, LINES, LINGER, LURE, MARKET, MEND, NAME, NEAR, PACE, PATIENCE, RAISE, SAYS, SOUP, SPRUNG, WARMTH, type Way, WAYS } from './tuning';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, smoothstep } = THREE.MathUtils;
const LIGHT = new THREE.Color(1.0, 0.55, 0.18);
const UNSEEN = 17, AWAY = 23; // metres from the hero at which something small, and the whole caravan, may come or go
const OUT = 0.45; // of a lamp's quarter of health at which it flickers before it goes out
/** Solid circles along it: metres ahead of the wagon's middle, and radius. */
const SOLID = [[-0.75, 0.95], [0.65, 0.95], [2.1, 0.5], [3.1, 0.72]] as const;

/** One side of the wagon, as enemies see it. Both share its health. */
interface Flank extends Prey { readonly turn: 1 | -1 }
interface Trap { plan: Ambush; waves: Enemy[][]; wave: number; sprung: boolean; done: boolean }
interface Candle { at: THREE.Vector3; turn: number; size: number; seed: number; going: boolean }

/** A wagon full of light on its way through the land. See docs/EVENTS.md. */
class Caravan implements WorldEvent {
  readonly id = 'caravan'; readonly title = NAME; readonly line = LINES.begin;
  readonly ending = { won: LINES.won, passed: LINES.passed };
  readonly length = 900; readonly linger = LINGER; readonly maps = Object.keys(WAYS);
  readonly radius = 3.5;
  outcome: Outcome | null = null; over = false;
  body: CaravanBody | null = null;
  readonly health = new Health(HEALTH);
  /** What it is doing. `dark`: broken down, waiting for someone to light its lamps. */
  mood: 'road' | 'dark' | 'market' | 'packed' = 'road';
  /** Times it was stopped, and ambushes it came through with someone's help. */
  stops = 0; stood = 0;
  traps: Trap[] = [];
  /** What it carries this time, if anybody said. */
  load: Manifest | null = null; private told = true;
  private road: Road | null = null; private way: Way | null = null;
  private s = 0; private v = 0; private t = 0; private since = 0;
  private raising = 0; private waiting = 0; private bored = 0; private lampsWere = 4; private fed = false; private peace = false; private hoof = 0; private beats = 0;
  private flanks: Flank[] = []; private solid: { x: number; z: number; r: number }[] = [];
  private lights: CaravanLights | null = null; private candles: Candle[] = []; private glasses: THREE.InstancedMesh | null = null;
  private hushed = new Set<Encounter>();
  private growing: { e: Enemy; size: number; k: number }[] = [];
  private coming: Promise<void> | null = null;
  private none = V();

  constructor(private ctx: Ctx) {}

  // ---------------------------------------------------------------- coming and going

  prepare() {
    return (this.coming ??= (async () => {
      const { ctx } = this;
      const [wagon, joints] = await Promise.all([kit('caravan', { hero: true, rim: 0.4 }, 1.5, true), fetch(url('models/caravan.json')).then((r) => r.json()) as Promise<Joints>]);
      const plain = twin(wagon.mat);
      this.body = new CaravanBody(wagon, joints);
      this.body.glow.power = 1.5;
      this.body.mesh.visible = false;
      plain.emissive.set(1, 1, 1); plain.emissiveIntensity = 1.5;
      this.glasses = new THREE.InstancedMesh(wagon.geo.candle, plain, 16);
      this.glasses.castShadow = this.glasses.receiveShadow = true; this.glasses.frustumCulled = false; this.glasses.count = 0; this.glasses.visible = false;
      this.lights = new CaravanLights(ctx.pipe);
      sounds.need('caravan');
      ctx.scene.add(this.body.mesh, this.glasses); ctx.glow.add(this.lights.mesh);
      await ctx.enemies.bring(['rustling', 'scrapjaw']);
      await ctx.warm();
    })().catch((e) => { this.coming = null; throw e; }));
  }

  place() {
    const way = WAYS[this.ctx.map.id];
    if (!way) return null;
    const [x, z] = way.points[0], [ex, ez] = way.points[way.points.length - 1];
    if (this.away({ x, z }) < UNSEEN + 2 || !this.ctx.allowed({ x: ex, z: ez }, 3)) return null; // it never appears in front of anybody
    return V(x, floorAt(x, z), z);
  }

  begin() {
    const b = this.body!, { ctx } = this;
    this.load = caravans.next; caravans.next = null; this.told = false;
    this.way = WAYS[ctx.map.id]; this.road = new Road(this.way.points);
    Object.assign(this, { outcome: null, over: false, mood: 'road', stops: 0, stood: 0, s: 0, v: 0, since: 0, raising: 0, waiting: 0, bored: 0, lampsWere: 4, fed: false, peace: false, hoof: 0 });
    this.health.max = Math.round(HEALTH * fierceness(this.level)); this.health.current = this.health.max;
    b.stand(this.road, 0); b.lit.value.fill(1); b.solve(this.t);
    b.mesh.visible = true;
    this.candles = []; this.hushed.clear(); this.growing = [];
    this.traps = this.way.ambushes.map((plan) => ({ plan, waves: [], wave: 0, sprung: false, done: false }));
    this.flanks = ([1, -1] as const).map((turn) => this.flank(turn));
    for (const f of this.flanks) ctx.fight.add(f);
    this.solid = SOLID.map(() => ({ x: 0, z: 0, r: -9 }));
    BLOCKERS.push(...this.solid);
    ctx.enemies.kept = { pos: b.root, height: 2, health: { dead: false } };
    ctx.enemies.lull = (plan) => this.lull(plan);
    this.hold(0);
    this.say('event.caravan.come', b.root);
  }

  /** Once for every journey. */
  private tell() { if (!this.told) { this.told = true; caravans.report?.({ outcome: this.stood ? 'won' : 'passed', id: this.load?.id, stops: this.stops, helped: this.stood > 0 }); } }

  end() {
    const { ctx } = this;
    this.tell();
    for (const f of this.flanks) ctx.fight.remove(f);
    for (const c of this.solid) { const i = BLOCKERS.indexOf(c); if (i >= 0) BLOCKERS.splice(i, 1); }
    for (const e of this.fighters()) if (!e.health.dead) e.vanish();
    this.flanks = []; this.solid = []; this.traps = []; this.candles = []; this.growing = [];
    ctx.enemies.lull = null; ctx.enemies.kept = null;
    if (this.body) this.body.mesh.visible = false;
    if (this.glasses) { this.glasses.count = 0; this.glasses.visible = false; }
    if (this.lights) { this.lights.begin(); this.lights.end(); }
  }

  // ---------------------------------------------------------------- what others see

  get at() { return this.body?.root ?? this.none; }
  /** How far it has come, or while it is dark how near its lamps are to burning again. */
  get progress() { return this.mood === 'dark' ? this.raising : this.road ? clamp(this.s / this.road.length, 0, 1) : 0; }
  get state() { return this.mood === 'dark' ? SAYS.stopped : this.mood !== 'road' ? SAYS.market : this.trap ? SAYS.ambush(this.burning) : SAYS.road; }
  fighters() { return this.traps.flatMap((o) => o.waves.flat()); }
  goals(): Goal[] {
    const { at } = this;
    if (this.mood === 'market') return this.fed ? [] : [{ at, kind: 'gather', radius: 3 }];
    if (this.mood === 'packed') return [];
    const foes = (this.trap?.waves[this.trap.wave] ?? []).filter((e) => !e.health.dead);
    return [...foes.map((e): Goal => ({ at: e.pos, kind: 'fight', radius: e.radius })), this.mood === 'dark' ? { at, kind: 'help', radius: RAISE.reach } : { at, kind: 'guard', radius: NEAR }];
  }
  /** Bringing it home is worth a rare find, and now and then a legendary one if it never stood in the dark. If nobody was needed, the soup is thanks enough. */
  worth(_: number, outcome: Outcome) { return outcome !== 'won' ? null : !this.stops && this.ctx.rng() < 0.2 ? 'legendary' as const : 'rare' as const; }
  /** A boss fight has begun: whoever lies in wait loses interest, and it rolls on by itself. */
  fade() { if (!this.outcome) { this.outcome = 'passed'; this.calm(); } }

  /** Lamps still burning, by what is left of its health. */
  get burning() { return this.mood === 'dark' ? 0 : Math.min(4, Math.ceil((this.health.ratio - 1e-6) * 4)); }
  /** The ambush going on. */
  get trap() { return this.traps.find((o) => o.sprung && !o.done) ?? null; }
  private get level() { return 1 + levels(walk.now, Math.max(0, ROUTE.indexOf(this.ctx.map))); }

  // ---------------------------------------------------------------- everyone around it

  private away(p: { x: number; z: number }) { const { pos } = this.ctx.hero; return Math.hypot(p.x - pos.x, p.z - pos.z); }
  /** Whether the player or an adventurer is within `reach` and on their feet. */
  private beside(reach: number) {
    const { at } = this;
    for (const f of this.ctx.fight.fighters) if ((f.side === 'hero' || f.side === 'ally') && f.kind !== 'caravan' && !f.health.dead && Math.hypot(f.pos.x - at.x, f.pos.z - at.z) < reach) return f;
    return null;
  }

  private flank(turn: 1 | -1): Flank {
    const own = this;
    return {
      turn, side: 'ally', kind: 'caravan', surface: 'wood', weight: Infinity, pos: V(), vel: V(), radius: 0.8, height: 1.6, health: this.health,
      get down() { return own.mood !== 'road' || !own.trap; }, get safe() { return own.mood !== 'road' || !own.trap; },
      hurt(hit) { own.struck(hit, turn); },
    };
  }

  private struck(hit: Hit, turn: number) {
    const b = this.body!, left = this.burning;
    b.shake(0.5 * Math.min(1.5, hit.power), turn);
    b.glow.flash = 0.10;
    this.say('event.caravan.hit', hit.at);
    for (let i = left; i < this.lampsWere; i++) { const at = b.flame(LAMPS[3 - i]); this.say('puzzle.out', at); this.ctx.fight.fx.embers(at, 5, { color: LIGHT, spread: 0.15, speed: 0.5 }); }
    this.lampsWere = left;
    if (hit.fatal) this.stop();
  }

  /** Its lamps are out. It lies on its side until someone brings light. */
  private stop() {
    const b = this.body!;
    this.mood = 'dark'; this.stops++; this.raising = 0; this.waiting = 0; this.lampsWere = 0; this.v = 0;
    b.tilt = 1; b.shake(1.4);
    this.say('event.caravan.stop', b.root);
    this.ctx.fight.fx.billow(b.root.clone().setY(b.root.y + 0.1), 1.8, 10);
  }

  /** Lamp after lamp catches from the flame of whoever stands beside it. */
  private raise(dt: number) {
    const { fight, hero } = this.ctx, b = this.body!, { at } = this;
    const foe = this.fighters().some((e) => e.hunting && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < RAISE.foes), who = this.beside(RAISE.reach);
    const were = Math.floor(this.raising * 4);
    if (who && !foe) { this.raising += dt / RAISE.time; this.waiting = 0; } else { this.raising = Math.max(were / 4, this.raising - (dt / RAISE.time) * 0.5); if (!this.trap && !this.beside(SPRUNG)) this.waiting += dt; }
    const now = Math.min(4, Math.floor(this.raising * 4)), alone = this.waiting > PATIENCE;
    for (let i = were; i < now; i++) {
      const lamp = b.flame(LAMPS[3 - i]);
      if (who) fight.fx.stream(who.pos.clone().setY(who.pos.y + 1.0), lamp, LIGHT);
      this.say('event.caravan.lamp', lamp, 0, [0, 4, 7, 12][i]);
    }
    if (this.raising < 1 && !alone) return;
    this.mood = 'road'; this.raising = 0;
    this.health.current = this.health.max * RAISE.health; this.lampsWere = this.burning;
    b.tilt = 0; b.shake(-0.8);
    this.say('event.caravan.rise', b.root);
    if (!alone) { fight.fx.burst(b.flame('great'), LIGHT, 0.9, b.root.y); if (who) this.ctx.helped(who, 60); if (who === (hero as unknown)) this.stood++; }
  }

  // ---------------------------------------------------------------- those who lie in wait

  /** Its light lets the fights along the road sleep on while it passes, and until the player has gone from there. */
  private lull(plan: Encounter) {
    const [x, z] = plan.at, near = Math.hypot(x - this.at.x, z - this.at.z) < plan.wake + 5;
    if (near) this.hushed.add(plan); else if (this.away({ x, z }) > plan.wake + 4) this.hushed.delete(plan);
    return this.hushed.has(plan);
  }

  /** Puts an ambush where it will be sprung: bushes and scrap beside the road, like all the others. `now`: even before the player's eyes, out of the leaves. */
  private set(o: Trap, now = false) {
    const { ctx, road } = this, s = o.plan.at * road!.length, mid = road!.at(s, { x: 0, z: 0 }), a = road!.heading(s - 0.8, s + 0.8), sin = Math.sin(a), cos = Math.cos(a);
    o.waves = o.plan.waves.map((w) => w.map((p) => {
      let best = { x: mid.x, z: mid.z }, least = Infinity;
      for (let i = 0; i < 25; i++) { // the nearest free place to the one planned
        const r = Math.sqrt(i) * 0.55, q = i * 2.4, x = mid.x + sin * p.ahead + cos * p.aside + Math.sin(q) * r, z = mid.z + cos * p.ahead - sin * p.aside + Math.cos(q) * r;
        if (r < least && edgeDist(x, z) > 1.2 && BLOCKERS.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 0.65) && this.away({ x, z }) > 1.6) { best = { x, z }; least = r; }
      }
      const e = ctx.enemies.spawn(p.kind, best.x, best.z, { level: this.level + (p.elite ? 1 : 0), elite: !!p.elite });
      ctx.fight.fighters.delete(e); // a sleeper cannot be struck
      e.taste = { likes: (who) => (who.kind === 'caravan' ? LURE : 1), grudge: GRUDGE };
      if (now) { this.growing.push({ e, size: e.body.root.scale.x, k: 0 }); ctx.fight.fx.billow(e.pos, 0.9, 5); }
      return e;
    }));
  }

  private spring(o: Trap) {
    if (!o.waves.length) this.set(o, true);
    o.sprung = true; this.bored = 0;
    this.wake(o);
    this.body!.shake(0.7);
    this.say('chest.creak', this.at);
  }
  private wake(o: Trap) { o.waves[o.wave].forEach((e, i) => { this.ctx.fight.fighters.add(e); e.rouse(i * 0.16 + (i ? this.ctx.rng() * 0.15 : 0.05), i === 0); }); }

  /** One wave after another, the next before the last of a pack has fallen. */
  private direct(o: Trap, dt: number) {
    const now = o.waves[o.wave], left = now.filter((e) => !e.health.dead), last = o.wave === o.waves.length - 1;
    this.bored = this.beside(SPRUNG + 5) ? 0 : this.bored + dt;
    if (this.bored > BORED) { this.calm(); return; }
    if (left.length && (last || left.length > 1 || now.length < 3)) return;
    if (last) { o.done = true; if (this.beside(SPRUNG)) this.stood++; } else { o.wave++; this.wake(o); }
  }

  /** Whoever attacks gives up, and nobody else will try. */
  private calm() { this.peace = true; for (const o of this.traps) { o.done = true; for (const e of o.waves.flat()) if (!e.asleep) e.calm(); else this.ctx.fight.fighters.delete(e); } }

  /** Those whose moment has passed leave when nobody looks. */
  private tidy() {
    for (const o of this.traps) {
      if (!o.waves.length && !o.done && !this.peace) { const p = this.road!.at(o.plan.at * this.road!.length, { x: 0, z: 0 }); if (this.away(p) > UNSEEN) this.set(o); }
      if (o.done) for (const e of o.waves.flat()) if (!e.health.dead && !e.hunting && this.away(e.pos) > UNSEEN) e.vanish();
    }
  }

  // ---------------------------------------------------------------- every frame

  update(dt: number) {
    const b = this.body, { road, ctx } = this;
    if (!b || !road || !dt) return;
    this.t += dt; this.since += dt;
    const near = this.beside(NEAR), { trap } = this;
    for (const g of this.growing) { g.k = Math.min(1, g.k + dt / 0.32); if (!g.e.health.dead) g.e.body.root.scale.setScalar(g.size * (g.k * (2 - g.k))); }
    this.growing = this.growing.filter((g) => g.k < 1);
    this.tidy();
    if (trap) this.direct(trap, dt);
    else if (this.mood === 'road') {
      this.health.heal(this.health.max * MEND * dt); this.lampsWere = Math.max(this.lampsWere, this.burning);
      const next = this.traps.find((o) => !o.sprung && !o.done && this.s >= o.plan.at * road.length);
      if (next) { if (!this.peace && this.beside(SPRUNG)) this.spring(next); else next.done = true; }
    }
    if (this.mood === 'dark') this.raise(dt);
    if (near === (ctx.hero as unknown) && !this.trap && ctx.enemies.heat === 0 && this.mood !== 'packed') ctx.hero.health.heal(ctx.hero.health.max * WARMTH * dt);

    // along the road
    const rolls = this.mood === 'road' && !this.trap, want = rolls ? (near ? PACE.together : PACE.alone) * smoothstep(road.length - this.s, -0.12, 1.4) : 0;
    this.v += (want - this.v) * (1 - Math.exp(-(rolls ? 1.6 : 4.5) * dt));
    if (this.v < 0.004) this.v = 0;
    this.s += this.v * dt;
    if (this.mood === 'road' && road.length - this.s < 0.12) this.arrive();
    b.mood = this.mood === 'dark' || this.trap ? 'cower' : this.mood === 'market' ? (this.since < 3.6 ? 'cheer' : 'camp') : this.mood === 'packed' ? 'camp' : 'walk';
    if (this.mood === 'market' || (this.mood === 'road' && road.length - this.s < 5)) this.ctx.enemies.part(this.at, 3.9, dt); // bushes make room for the market
    if (this.mood === 'market') this.serve(dt);
    if (this.mood === 'packed') { b.stall = Math.max(0, b.stall - dt / 1.6); this.leave(); }
    b.glow.flash *= Math.exp(-8 * dt);
    b.step(dt, road, this.s); b.solve(this.t);
    this.tread(dt);
    this.hold(dt);
    this.shine(dt);
  }

  /** Hooves and wheels. */
  private tread(dt: number) {
    this.hoof += (this.v * dt) / 0.98 * 4;
    if (this.hoof < 1) return;
    this.hoof -= 1;
    this.say('event.caravan.hoof', this.body!.ox);
    if (++this.beats % 5 === 0) this.say('event.caravan.roll', this.at);
  }

  private arrive() {
    this.mood = 'market'; this.since = 0;
    this.calm();
    this.tell();
    this.outcome ??= this.stood ? 'won' : 'passed';
    this.say('event.caravan.rise', this.at);
    this.ctx.fight.fx.burst(this.body!.flame('great'), LIGHT, 1.2, this.at.y);
  }

  /** Where the soup stands. */
  get table() { return this.body!.point('wagon', 1.75, 0, -0.1).setY(this.at.y); }

  private serve(dt: number) {
    const b = this.body!, { hero, fight } = this.ctx, was = b.stall;
    if (this.since > 3) b.stall = Math.min(1, b.stall + dt / 1.8);
    if (was === 0 && b.stall > 0) this.say('event.caravan.market', b.root);
    if (b.stall === 1) {
      const pot = b.point('counter', 0.52, 1.05, 0.3);
      if (this.ctx.rng() < dt * 2.2) fight.fx.embers(pot, 1, { color: LIGHT, spread: 0.10, speed: 0.35, size: 0.5 });
      if (!this.fed && !hero.down && Math.hypot(hero.pos.x - this.table.x, hero.pos.z - this.table.z) < 1.7) {
        this.fed = true;
        hero.health.heal(hero.health.max * SOUP.health);
        this.ctx.embers(SOUP.embers + (this.stood ? SOUP.thanks : 0));
        fight.fx.stream(pot, hero.pos.clone().setY(hero.pos.y + 1), LIGHT); fight.fx.burst(hero.pos.clone().setY(hero.pos.y + 0.9), LIGHT, 0.7, hero.pos.y);
        this.say('heal', hero.pos); this.say('loot.gold', pot);
      }
    }
    if (this.since > MARKET) { this.mood = 'packed'; this.say('chest.shut', b.root, -4); }
  }

  /** Packed up. It is gone the next time somebody comes by, and its small lights go out behind the player. */
  private leave() {
    for (const c of this.candles) if (this.away(c.at) > UNSEEN - 3) c.going = true;
    if (this.away(this.at) > AWAY) { this.body!.mesh.visible = false; this.ctx.enemies.kept = null; for (const c of this.solid) c.r = -9; if (this.candles.every((c) => c.size <= 0)) this.over = true; }
  }

  /** Keeps what stands for it in the game where the picture is. */
  private hold(dt: number) {
    const b = this.body!, sin = Math.sin(b.heading), cos = Math.cos(b.heading);
    for (const f of this.flanks) { f.pos.set(b.root.x + cos * 1.05 * f.turn, b.root.y, b.root.z - sin * 1.05 * f.turn); f.vel.set(sin * this.v, 0, cos * this.v); }
    if (!b.mesh.visible) return;
    this.solid.forEach((c, i) => { // it grows from nothing, so whoever is in its way is pushed aside and not thrown
      const [ahead, r] = SOLID[i], k = clamp((ahead - 1.2) / 1.75, 0, 1);
      c.x = THREE.MathUtils.lerp(b.root.x + sin * ahead, b.ox.x, k); c.z = THREE.MathUtils.lerp(b.root.z + cos * ahead, b.ox.z, k);
      c.r = Math.min(r, Math.max(0, c.r) + dt * 1.5);
      if (this.v) this.ctx.enemies.part(c, r + 0.45, dt);
    });
    if (this.v) for (const w of b.walkers) { // bushes make way outward, a step before the walker is there; where one has no room to, the walker keeps close to the wagon
      const out = Math.sign(w.spots.walk[0]);
      const left = this.ctx.enemies.part({ x: w.at.x + sin * 0.5, z: w.at.z + cos * 0.5 }, 0.75, dt, { x: cos * out, z: -sin * out });
      w.tuck += (Math.min(left * 1.6, 0.75) - w.tuck) * (1 - Math.exp(-(left > w.tuck ? 6 : 1.5) * dt));
    }
  }

  private shine(dt: number) {
    const b = this.body!, L = this.lights!, { ctx } = this, on = b.mesh.visible, live = ctx.world.sky.live.lampPower / ctx.map.mood.lampPower, dark = clamp((live - 1) / 0.75, 0, 1), day = 0.62 + 0.38 * dark;
    const lit = b.lit.value, share = this.health.ratio * 4, back = this.raising * 4;
    LAMPS.forEach((_, i) => {
      const k = 3 - i, left = this.mood === 'dark' ? clamp((back - k) * 3 - 2, 0, 1) : clamp(share - k, 0, 1), want = left <= 0 ? 0.02 : left < OUT && this.trap ? 0.45 + 0.35 * Math.sin(this.t * 23 + i) * Math.sin(this.t * 7) : 1;
      lit[i] += (want - lit[i]) * (1 - Math.exp(-9 * dt));
    });
    lit[4] += ((this.mood === 'dark' ? 0.06 + 0.5 * this.raising : 0.75 + 0.25 * this.health.ratio) - lit[4]) * (1 - Math.exp(-5 * dt));
    L.begin();
    if (on) {
      const ground = (p: THREE.Vector3) => p.clone().setY(floorAt(p.x, p.z) + 0.10);
      LAMPS.forEach((n, i) => { const f = b.flame(n); L.halo(f, 0.85, lit[i] * (0.5 + 0.5 * dark), i); L.pool(ground(f), 2.3, lit[i] * 0.34 * day, i); });
      const g = b.flame('great'), o = b.flame('otterArm');
      L.halo(g, 0.8, lit[4] * 0.85, 6); L.halo(g, 2.1, lit[4] * (0.42 + 0.5 * dark), 7); L.pool(ground(g), 5.2, lit[4] * 0.42 * day, 7);
      L.halo(o, 0.9, 0.5 + 0.5 * dark, 9); L.pool(ground(o), 2.1, 0.30 * day, 9);
      if (this.mood === 'dark') L.circle(ground(b.root), RAISE.reach, Math.min(1, this.since), Math.min(1, this.raising));
    }
    this.trail(dt, day, dark);
    L.end();
  }

  /** Small lights along the road it has come. They mark where it was safe to walk. */
  private trail(dt: number, day: number, dark: number) {
    const { road, glasses } = this, L = this.lights!, n = this.candles.length;
    const s = (n + 0.7) * LIGHTS;
    if (glasses && this.s - 2.2 > s && n < glasses.instanceMatrix.count && this.mood === 'road') {
      const p = road!.at(s, { x: 0, z: 0 }), a = road!.heading(s - 0.4, s + 0.4), side = n % 2 ? 1.62 : -1.62, x = p.x + Math.cos(a) * side, z = p.z - Math.sin(a) * side;
      this.candles.push({ at: V(x, floorAt(x, z), z), turn: a + n * 1.3, size: 0, seed: n * 1.7, going: false });
    }
    if (!glasses) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), size = V();
    this.candles.forEach((c, i) => {
      c.size = clamp(c.size + (c.going ? -dt : dt) * 1.4, 0, 1);
      const k = Math.max(1e-3, c.size * (2 - c.size)) * 1.25;
      glasses.setMatrixAt(i, m.compose(c.at, q.setFromAxisAngle(up, c.turn), size.set(k, k, k)));
      const f = c.at.clone().setY(c.at.y + 0.17);
      L.halo(f, 0.62, c.size * (0.45 + 0.5 * dark), c.seed); L.pool(c.at.clone().setY(c.at.y + 0.08), 1.7, c.size * 0.36 * day, c.seed);
    });
    glasses.count = this.candles.length; glasses.visible = glasses.count > 0; glasses.instanceMatrix.needsUpdate = true;
  }

  private say(name: SoundName, at: { x: number; z: number }, gain = 0, pitch = 0) { sounds.play(name, { at: { x: at.x, z: at.z }, gain, pitch }); }
}

/** The lamp caravan, for the list in all.ts. */
export const caravan = (ctx: Ctx): WorldEvent => new Caravan(ctx);
