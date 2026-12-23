import * as THREE from 'three';
import { sounds } from '../../audio/sounds';
import type { Joints } from '../../boss/puppet';
import type { Blow, Fighter } from '../../game/combat';
import { DIFFICULTY } from '../../game/difficulty';
import { wrap } from '../../game/ease';
import { floorAt } from '../../game/ground';
import { Health } from '../../game/health';
import { ROUTE } from '../../maps';
import { twin } from '../../render/material';
import { kit, loadAssets } from '../../world/assets';
import type { Pad } from '../../world/foliage';
import { url } from '../../world/files';
import { BLOCKERS, edgeDist, pathDist } from '../../world/layout';
import type { Telegraph } from '../../world/telegraph';
import type { Ctx, Goal, Outcome, WorldEvent } from '../event';
import { footing, HillBody, type Limb, type LimbName, LIMBS } from './body';
import { ANGER, DAMAGE, HEALTH, LINES, MERCY, NAME, PAIN, REST, STAY, STUMBLE, type Stop, TURN, WALK, WARN, WAYS } from './tuning';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ease = (k: number) => k * k * (3 - 2 * k);
const PALE = new THREE.Color(1.0, 0.62, 0.30);
const SIGHT = 13; // metres at which it minds those who fight it
const BOULDERS = 6;
/** Its blows spare enemies and things, whoever else there may be. */
const friend = (f: Fighter) => f.side !== 'enemy' && f.side !== 'prop';

/** One cluster of crystal: what is really being fought. It can be struck from the ground below it. */
interface Crystal extends Fighter { part: string; limb: LimbName | null; health: Health }
/** A blow under way: `run` moves it on and says whether it is over. `drop` takes back what it announced. */
interface Move { name: string; run(t: number): boolean; drop?(): void; t: number }
interface Boulder { from: THREE.Vector3; to: THREE.Vector3; start: number; land: number; spin: THREE.Vector3; done: boolean }

/** A stone giant that crosses the land. It harms nobody until someone strikes the crystals that hurt it; freed of all five, it walks on in peace. See docs/EVENTS.md. */
class Hill implements WorldEvent {
  readonly id = 'hill'; readonly title = NAME; readonly line = LINES.begin;
  readonly ending = { won: LINES.won, passed: LINES.passed };
  readonly length = 540; readonly linger = 78; readonly maps = Object.keys(WAYS);
  readonly at = V(); readonly radius = 5;
  outcome: Outcome | null = null;
  body: HillBody | null = null;
  mood: 'walk' | 'stay' | 'fight' | 'stumble' | 'freed' = 'walk';
  crystals: Crystal[] = [];
  /** Where its limbs are being sent: the middle between them, on the ground. */
  private to = V(); private vel = V();
  private way: Stop[] = []; private next = 1; private stay = 0;
  private t = 0; private since = 0; private rest = 0; private anger = 0; private gone = false;
  private move: Move | null = null; private last = '';
  private feet = new Map<LimbName, { x: number; z: number; r: number; low: boolean }>();
  private stones: THREE.InstancedMesh | null = null; private flying: Boulder[] = [];
  private coming: Promise<void> | null = null;

  constructor(private ctx: Ctx) {}

  // ---------------------------------------------------------------- arriving and leaving

  /** The model comes with the first visit of the giant, not with the game. */
  prepare() {
    return (this.coming ??= (async () => {
      const { ctx } = this;
      const [stone, shape, A] = await Promise.all([kit('hill', { hero: true, tall: true, rim: 0.5 }, 1, true), fetch(url('models/hill.json')).then((r) => r.json()) as Promise<{ joints: Joints; pads: Pad[] }>, loadAssets(ctx.map.skin)]);
      const plain = twin(stone.mat);
      this.body = new HillBody(stone, shape.joints, shape.pads, A);
      this.body.onStep = (l) => this.tread(l);
      this.stones = new THREE.InstancedMesh(stone.geo.footL, plain, BOULDERS);
      this.stones.castShadow = this.stones.receiveShadow = true; this.stones.frustumCulled = false; this.stones.visible = false;
      this.body.bloom.value = 1; this.body.solve(0, 0);
      this.body.group.visible = false;
      ctx.scene.add(this.body.group, this.stones);
      sounds.need('hill');
      await ctx.warm();
    })().catch((e) => { this.coming = null; throw e; }));
  }

  place() {
    const way = WAYS[this.ctx.map.id], { pos } = this.ctx.hero;
    if (!way) return null;
    const rooms = way.filter((s) => s.room), far = (s: Stop) => Math.hypot(s.x - pos.x, s.z - pos.z);
    if (!rooms.every((s) => this.ctx.allowed(s, 1))) return null;
    this.way = way;
    const [first] = way;
    return far(first) > 8 && far(way[1]) > 5 ? /* never out of the ground beside the player */ V(first.x, footing(first.x, first.z), first.z) : null;
  }

  begin(at: THREE.Vector3) {
    const b = this.body!, level = Math.max(0, ROUTE.indexOf(this.ctx.map)) * DIFFICULTY.climb, more = 1 + DIFFICULTY.bulk * level;
    this.outcome = null; this.mood = 'walk'; this.next = 1; this.stay = 0; this.rest = 1.5; this.anger = 0; this.gone = false; this.move = null; this.flying = []; this.last = '';
    this.to.copy(at); this.vel.set(0, 0, 0);
    b.whole(); Object.assign(b.stance, { low: 0, bow: 0, twist: 0, shake: 0, look: null }); b.glow.power = PAIN; b.glow.flash = 0;
    b.stand(at.x, at.z, Math.atan2(this.way[1].x - at.x, this.way[1].z - at.z));
    b.solve(0, this.t);
    b.group.visible = true; this.stones!.visible = false;
    this.crystals = [['glareForeL', 'handL'], ['glareForeR', 'handR'], ['glareShinL', 'footL'], ['glareShinR', 'footR'], ['glareBack', null]].map(([part, limb]) => this.crystal(part!, limb as LimbName | null, more));
    for (const c of this.crystals) if (c.limb) this.ctx.fight.add(c);
    for (const n of LIMBS) { const f = { x: 0, z: 0, r: -9, low: true }; this.feet.set(n, f); b.own.add(f); BLOCKERS.push(f); }
    this.follow(0);
    this.say('boss.hill.rise', this.at);
  }

  end() {
    this.drop();
    this.clearCrystals();
    for (const f of this.feet.values()) { const i = BLOCKERS.indexOf(f); if (i >= 0) BLOCKERS.splice(i, 1); this.body?.own.delete(f); }
    this.feet.clear();
    if (this.body) this.body.group.visible = false;
    if (this.stones) this.stones.visible = false;
    this.flying = [];
  }

  private clearCrystals() { for (const c of this.crystals) this.ctx.fight.remove(c); }

  // ---------------------------------------------------------------- what others see

  get progress() {
    const all = this.crystals.reduce((n, c) => n + c.health.max, 0);
    return all ? 1 - this.crystals.reduce((n, c) => n + c.health.current, 0) / all : 0;
  }
  private get broken() { return this.crystals.filter((c) => c.health.dead).length; }
  get state() {
    if (this.mood === 'freed') return 'Free';
    if (this.mood === 'stumble') return 'On its knees';
    return this.broken || this.anger > 0 ? `${this.broken} of ${this.crystals.length} crystals broken` : 'Break its crystals';
  }
  fighters() { return this.crystals; }
  goals(): Goal[] {
    const on = this.outcome ? [] : this.crystals.filter((c) => this.ctx.fight.fighters.has(c) && !c.health.dead && !c.safe);
    return [...on.map((c): Goal => ({ at: c.pos, kind: 'fight', radius: c.radius })), ...this.avoid.map(({ w, radius }): Goal => ({ at: w.at, kind: 'avoid', radius }))];
  }
  private avoid: { w: Telegraph; radius: number }[] = [];
  /** Freeing it is worth a rare find, and now and then a legendary one. Having helped before it left still counts for something. */
  worth(amount: number, outcome: Outcome) {
    if (outcome === 'won') return this.ctx.rng() < 0.15 ? 'legendary' as const : 'rare' as const;
    return outcome === 'passed' && amount > 150 ? 'magic' as const : null;
  }
  /** Pulls the picture a little towards it and back from the ground, so that all of it fits. */
  view() {
    const { pos } = this.ctx.hero, x = this.at.x - pos.x, z = this.at.z - pos.z, d = Math.hypot(x, z), near = 1 - THREE.MathUtils.smoothstep(d, 9, 19);
    return { x: x * 0.3 * near, z: (z * 0.34 - 1.1) * near, back: 0.14 * near };
  }
  /** A boss fight has begun: it loses interest and walks on. */
  fade() { if (!this.outcome) this.pass(); }

  // ---------------------------------------------------------------- the crystals

  private crystal(part: string, limb: LimbName | null, more: number): Crystal {
    const own = this, health = new Health(Math.round((limb ? HEALTH.limb : HEALTH.back) * more));
    return {
      part, limb, health, side: 'enemy', kind: 'hill', surface: 'arcane', weight: Infinity, pos: V(0, -99, 0), radius: limb ? 0.95 : 1.35, height: 2.2,
      ...{ noLoot: true },
      get safe() { return this.pos.y < -0.8 || own.gone; },
      lets: () => (own.mood === 'stumble' ? STUMBLE.takes : 1),
      hurt(hit) {
        if (own.mood === 'freed') return;
        own.anger = ANGER; own.body!.glow.flash = Math.max(own.body!.glow.flash, 0.12);
        if (own.mood === 'walk' && own.settled || own.mood === 'stay') { own.turn('fight'); own.rest = 0.9; }
        if (hit.fatal) own.shed(this as Crystal);
      },
    };
  }

  /** One crystal has burst. The light in it goes home, and the giant loses its footing. */
  private shed(c: Crystal) {
    const b = this.body!, at = b.point(c.part), { fx } = this.ctx.fight;
    b.lose(c.part);
    fx.shatter(at, 'leaf', V(), 2.2, c.pos.y); fx.burst(at, PALE, 1.1, c.pos.y);
    fx.stream(at, b.point('head', 0, 0.2, 0.6), PALE);
    for (const f of this.near) f.health.heal(MERCY);
    this.say('boss.hill.crystal', at);
    if (this.crystals.every((o) => o.health.dead)) this.free(); else this.stumble();
  }

  /** Down on its knees for a moment. The one place that decides how it loses its balance. */
  private stumble() {
    this.drop();
    this.turn('stumble');
    this.body!.thud(3.2);
    this.say('boss.hill.kneel', this.at);
    const last = this.crystals.find((c) => !c.limb)!;
    if (this.crystals.every((c) => !c.limb || c.health.dead) && !this.ctx.fight.fighters.has(last)) this.ctx.fight.add(last); // with nothing left to stand firm on, its back comes within reach
  }

  private free() {
    this.drop(); this.clearCrystals();
    this.outcome = 'won'; this.anger = 0;
    this.turn('freed');
    this.say('boss.hill.freed', this.at);
    this.ctx.embers(12);
  }

  private pass() {
    this.drop();
    this.outcome = 'passed'; this.gone = true; this.clearCrystals();
    if (this.mood !== 'walk') this.turn('walk');
  }

  // ---------------------------------------------------------------- every frame

  private turn(mood: Hill['mood']) { this.mood = mood; this.since = 0; }
  /** It stands in a clearing, where a fight does not get in anybody's way. */
  private get settled() { return this.way.some((s) => s.room && Math.hypot(s.x - this.to.x, s.z - this.to.z) < 1.6); }
  /** Everyone who stands against it, the player and their companions, nearest first. */
  private get near() {
    const { at } = this, far = (f: Fighter) => Math.hypot(f.pos.x - at.x, f.pos.z - at.z);
    return [...this.ctx.fight.fighters].filter((f) => friend(f) && !f.health.dead && far(f) < SIGHT).sort((p, q) => far(p) - far(q));
  }
  private get target() {
    const near = this.near;
    return near.find((f) => f === (this.ctx.hero as unknown as Fighter)) && this.ctx.rng() < 0.65 ? (this.ctx.hero as unknown as Fighter) : near[Math.floor(this.ctx.rng() * near.length)] ?? null;
  }

  update(dt: number) {
    const b = this.body, S = b?.stance;
    if (!b || !S || !dt) return;
    this.t += dt; this.since += dt;
    this.anger = Math.max(0, this.anger - dt);
    const { hero } = this.ctx, close = Math.hypot(hero.pos.x - this.at.x, hero.pos.z - this.at.z) < SIGHT, tired = this.broken >= 4 && this.mood !== 'freed' ? 0.62 : 0;
    this.avoid = this.avoid.filter(({ w }) => w.progress < 1);
    S.look = close && !hero.down ? hero.pos : null;
    S.shake = 0;
    let pace = 0;
    if (this.move) { this.move.t += dt; if (this.move.run(this.move.t)) this.finish(); }
    if (this.mood === 'stumble') {
      S.low = 1; S.bow = 0.10; S.twist = 0; S.look = null;
      if (this.since > STUMBLE.time) { this.turn(this.settled ? 'fight' : 'walk'); this.rest = 1.1; }
    } else if (this.mood === 'freed') this.wake(S);
    else if (this.mood === 'fight') {
      S.low = tired;
      const foe = this.move ? null : this.near[0];
      if (foe) this.face(foe.pos, dt, 0.5);
      if (!this.move && (this.rest -= dt) <= 0) { if (foe) this.choose(); else this.rest = 0.5; }
      if (this.anger <= 0 && !this.move) { this.turn('stay'); this.stay = Math.min(this.stay || STAY, 10); }
    } else if (this.mood === 'stay') {
      S.low = tired; S.bow = 0; S.twist = 0;
      if ((this.stay -= dt) <= 0) { this.stay = 0; this.next++; this.turn('walk'); }
    } else { S.low = tired * 0.5; S.bow = 0; S.twist = 0; pace = this.walk(dt); }

    // limbs first, then the body over them
    const goal = this.way[Math.min(this.next, this.way.length - 1)];
    this.vel.set(Math.sin(b.heading), 0, Math.cos(b.heading)).multiplyScalar(pace);
    if (pace) { const d = Math.hypot(goal.x - this.to.x, goal.z - this.to.z) || 1; this.vel.set((goal.x - this.to.x) / d, 0, (goal.z - this.to.z) / d).multiplyScalar(pace); this.to.addScaledVector(this.vel, dt); }
    b.step(dt, this.to.x, this.to.z, this.vel, this.anger > 0 && this.mood === 'walk' ? 1.2 : 1);
    b.glow.flash *= Math.exp(-7 * dt);
    b.solve(dt, this.t);
    this.fly();
    this.follow(dt);
  }

  /** Keeps everything that hangs on the body where the body is. */
  private follow(dt: number) {
    const b = this.body!, p = V();
    this.at.set(b.root.x, Math.max(-20, b.root.y), b.root.z);
    for (const c of this.crystals) {
      p.copy(b.point(c.part));
      if (!c.limb) p.lerp(b.point('head'), 0.65).addScaledVector(V(Math.sin(b.heading), 0, Math.cos(b.heading)), 0.5); // it hangs over its shoulder: reached from in front
      const on = edgeDist(p.x, p.z) > 0;
      c.pos.set(p.x, on ? floorAt(p.x, p.z) : -9, p.z);
      if (b.root.y < -1.2) c.pos.y = -9;
    }
    for (const [n, f] of this.feet) { // solid while it stands; it grows from nothing, so whoever is under it is pushed aside and not thrown
      const l = b.limbs[n], down = l.k >= 1 && !l.held && l.at.y > -1;
      f.x = l.at.x; f.z = l.at.z; f.r = down ? Math.min(l.front ? 0.95 : 0.85, Math.max(0, f.r) + dt * 2.5) : -9;
    }
  }

  /** Turns towards a place, at most `share` of its usual speed. */
  private face(to: { x: number; z: number }, dt: number, share = 1) {
    const b = this.body!, off = wrap(Math.atan2(to.x - this.to.x, to.z - this.to.z) - b.heading);
    b.heading = wrap(b.heading + clamp(off, -TURN * share * dt, TURN * share * dt));
    return off;
  }

  /** On to the next stop. Returns how fast. */
  private walk(dt: number) {
    const { way } = this, goal = way[this.next];
    if (!goal) return 0;
    const off = Math.abs(this.face(goal, dt)), left = Math.hypot(goal.x - this.to.x, goal.z - this.to.z);
    if (left < 0.35) {
      if (goal.room && !this.gone && !this.outcome) { this.turn(this.anger > 0 ? 'fight' : 'stay'); this.stay = STAY; this.rest = 1; return 0; }
      this.next++;
      if (!way[this.next] || (!this.outcome && this.next === way.length - 1)) this.pass(); // over the edge and away
      return 0;
    }
    const slope = clamp(-edgeDist(this.to.x, this.to.z) + 1.5, 0, 1); // climbing is slower
    return WALK * (1 - 0.30 * slope) * (pathDist(this.to.x, this.to.z) < 2 ? 1.25 : 1) * (1 - THREE.MathUtils.smoothstep(off, 0.35, 0.9)) * (this.anger > 0 ? 1.15 : 1);
  }

  /** Free: it kneels in the quiet, its back comes into flower, and it goes on its way. */
  private wake(S: HillBody['stance']) {
    const b = this.body!, k = this.since;
    b.bloom.value = clamp((k - 1.1) / 3.2, 0, 1);
    b.glow.power = THREE.MathUtils.lerp(PAIN, 2.2, ease(clamp((k - 0.8) / 2, 0, 1)));
    S.low = k < 4.6 ? 1 : 0; S.bow = k < 1 ? 0.12 : k < 4.6 ? 0.04 : -0.06; S.twist = 0;
    if (k > 1.2 && k < 4.6 && Math.random() < 0.3) this.ctx.fight.fx.embers(b.point('chest', (Math.random() - 0.5) * 3, 2, (Math.random() - 0.5) * 2.6), 1, { color: PALE, spread: 0.8, speed: 0.9 });
    if (k > 6.6) {
      this.turn('walk'); S.bow = 0;
      // home, the way it came
      const i = this.way.findIndex((s) => s.room && Math.hypot(s.x - this.to.x, s.z - this.to.z) < 3);
      if (i >= 0) { this.way = this.way.slice(0, i + 1).reverse(); this.next = 1; }
    }
  }

  // ---------------------------------------------------------------- its blows

  private say(name: string, at: { x: number; z: number }) { const n = sounds.has(name) ? name : undefined; if (n) sounds.play(n, { at: { x: at.x, z: at.z } }); }

  private warn(...a: Parameters<Ctx['warnings']['start']>) { const w = this.ctx.warnings.start(...a); this.avoid.push({ w, radius: 'radius' in a[0] ? a[0].radius : 1 }); return w; }

  /** Strikes everyone inside `w`, once each. */
  private land(w: Telegraph, damage: number, blow: Partial<Blow>, struck = new Set<Fighter>()) {
    const { fight, map } = this.ctx, level = Math.max(0, ROUTE.indexOf(map)) * DIFFICULTY.climb;
    for (const f of [...fight.fighters]) if (friend(f) && !f.health.dead && !struck.has(f) && w.covers(f.pos, f.radius * 0.6)) {
      struck.add(f);
      fight.strike(f, { from: this.crystals[0], damage: damage * DIFFICULTY.bossHarm * (1 + DIFFICULTY.sting * 0.5 * level), kind: 'hill', origin: w.at, push: 5, ...blow });
    }
  }

  private finish() {
    const b = this.body!;
    this.move = null;
    for (const n of LIMBS) b.limbs[n].held = false;
    Object.assign(b.stance, { bow: 0, twist: 0 });
    const k = clamp(this.broken / 4, 0, 1);
    this.rest = THREE.MathUtils.lerp(REST.first, REST.last, k) * (0.85 + this.ctx.rng() * 0.3) / DIFFICULTY.bossTempo;
  }
  /** Breaks off whatever it was about to do. */
  private drop() {
    this.move?.drop?.();
    for (const n of LIMBS) { const l = this.body?.limbs[n]; if (l?.held) { l.held = false; l.from.copy(l.at); l.yaw0 = l.yaw; l.k = 0.55; l.time = 0.5; this.body!.home(n, this.to.x, this.to.z, l.to); } }
    for (const { w } of this.avoid) w.cancel();
    this.avoid = []; this.flying = []; if (this.stones) this.stones.visible = false;
    this.move = null;
  }

  private choose() {
    const foe = this.target, b = this.body!;
    if (!foe) { this.rest = 0.5; return; }
    const off = wrap(Math.atan2(foe.pos.x - this.at.x, foe.pos.z - this.at.z) - b.heading), d = Math.hypot(foe.pos.x - this.at.x, foe.pos.z - this.at.z), n = this.broken;
    const limb = LIMBS.map((k) => ({ k, d: Math.hypot(b.limbs[k].at.x - foe.pos.x, b.limbs[k].at.z - foe.pos.z) })).sort((p, q) => p.d - q.d)[0];
    const odds: [string, number][] = [['stomp', limb.d < 3.4 ? 3 : 0], ['sweep', n >= 1 && Math.abs(off) < 0.9 && d < 5.6 ? 3 : 0], ['shake', n >= 2 || d > 6 ? 2.4 : 0]];
    for (const o of odds) if (o[0] === this.last) o[1] *= 0.35;
    let pick = this.ctx.rng() * odds.reduce((s, o) => s + o[1], 0);
    const name = odds.find((o) => (pick -= o[1]) < 0)?.[0];
    if (!name) { this.rest = 0.4; return; }
    this.last = name;
    this.move = name === 'stomp' ? this.stomp(limb.k, foe.pos) : name === 'sweep' ? this.sweep(off) : this.shake(foe.pos);
  }

  /** Lifts one limb high, holds it, and brings it down. A ring leaves the place a moment later; right beside the limb is the safe side of it. */
  private stomp(n: LimbName, foe: THREE.Vector3): Move {
    const b = this.body!, l = b.limbs[n], home = b.home(n, this.to.x, this.to.z), spot = foe.clone().sub(home).setY(0).clampLength(0, l.front ? 1.7 : 1.1).add(home), { fight } = this.ctx, side = n.endsWith('L') ? 1 : -1;
    spot.y = footing(spot.x, spot.z);
    const from = l.at.clone(), high = spot.clone().lerp(from, 0.35).setY(spot.y + (l.front ? 2.5 : 1.3)), w = this.warn({ shape: 'circle', radius: 2.0 }, spot, 0, WARN.stomp), struck = new Set<Fighter>();
    let ring: Telegraph | null = null, landed = false;
    l.held = true; l.k = 1;
    this.say('warn.hill.stomp', spot);
    return { name: 'stomp', t: 0, drop: () => { w.cancel(); ring?.cancel(); }, run: (t) => {
      const T = WARN.stomp, up = ease(clamp(t / (T * 0.62), 0, 1)), down = clamp((t - (T - 0.17)) / 0.17, 0, 1);
      if (!landed) {
        l.at.lerpVectors(from, high, up); if (down) l.at.lerp(spot, down * down);
        l.tip = 0.45 * up * (1 - down); l.yaw += wrap(b.heading - l.yaw) * 0.1;
        b.stance.bow = l.front ? (down ? 0.30 : -0.24 * up) : 0.10 * up; b.stance.twist = l.front ? side * -0.16 * up * (1 - down) : 0;
      }
      if (!landed && t >= T) {
        landed = true; l.at.copy(spot); l.tip = 0; l.held = false;
        b.thud(2.6);
        this.land(w, DAMAGE.stomp, { power: 1.6, push: 7 });
        fight.fx.slam(spot, 1.5, undefined, true); fight.fx.billow(spot, 2.4, 14); fight.fx.jolt(V(0, -7, 0));
        this.leaves(5); this.say('boss.hill.stomp', spot);
        ring = this.warn({ shape: 'wave', radius: 7, width: 0.6, from: 2.5 }, spot, 0, 1.05);
      }
      if (ring) this.land(ring, DAMAGE.ring, { power: 0.8, push: 3 }, struck);
      return t > T + 1.05;
    } };
  }

  /** One hand draws back and sweeps the ground in front of it. */
  private sweep(off: number): Move {
    const b = this.body!, side = off >= 0 ? 1 : -1, n: LimbName = side > 0 ? 'handL' : 'handR', l = b.limbs[n], mid = b.heading + clamp(off, -0.35, 0.35), arc = 0.95, reach = 4.9, from = l.at.clone(), { fight } = this.ctx;
    const w = this.warn({ shape: 'fan', radius: reach + 0.6, arc, from: 1.3 }, this.at.clone().setY(floorAt(this.at.x, this.at.z)), mid, WARN.sweep), T = WARN.sweep, p = V();
    let landed = false;
    const place = (a: number, y: number, far: number) => { const h = mid + a * side; p.set(this.at.x + Math.sin(h) * far, 0, this.at.z + Math.cos(h) * far); return p.setY(footing(p.x, p.z) + y); };
    l.held = true; l.k = 1;
    this.say('warn.hill.sweep', this.at);
    return { name: 'sweep', t: 0, drop: () => w.cancel(), run: (t) => {
      const back = ease(clamp(t / (T * 0.6), 0, 1)), go = clamp((t - (T - 0.2)) / 0.42, 0, 1);
      if (go === 0) l.at.lerpVectors(from, place(arc + 0.35, 1.5, 4.1), back); else l.at.copy(place(THREE.MathUtils.lerp(arc + 0.35, -arc, ease(go)), 1.5 * (1 - go) ** 3 + 0.12, reach - 0.7));
      l.yaw = b.heading + side * (0.5 - go * 1.2) * back; l.tip = -0.25 * back;
      b.stance.twist = side * (go ? THREE.MathUtils.lerp(0.42, -0.34, ease(go)) : 0.42 * back); b.stance.bow = 0.16 + 0.12 * go;
      if (go > 0 && go < 1) fight.fx.dust(V(l.at.x, footing(l.at.x, l.at.z) + 0.15, l.at.z), 'stone', 1);
      if (!landed && t >= T) { landed = true; b.thud(0.8); this.land(w, DAMAGE.sweep, { power: 1.4, push: 9 }); fight.fx.jolt(V(-Math.cos(mid) * side * 5, 0, Math.sin(mid) * side * 5)); this.leaves(4); this.say('boss.hill.sweep', l.at); }
      if (go === 1 && l.held) { l.held = false; l.at.setY(footing(l.at.x, l.at.z)); l.tip = 0; }
      return t > T + 0.6;
    } };
  }

  /** Shivers like a wet dog, and boulders roll off its back. */
  private shake(foe: THREE.Vector3): Move {
    const b = this.body!, { rng, fight, hero } = this.ctx, count = Math.min(BOULDERS, 3 + this.broken), T = WARN.boulder, spots: { w: Telegraph; at: THREE.Vector3; land: number; done: boolean }[] = [];
    this.say('warn.hill.shake', this.at);
    this.flying = [];
    let i = 0;
    return { name: 'shake', t: 0, drop: () => spots.forEach((s) => s.w.cancel()), run: (t) => {
      b.stance.shake = t < 1.1 ? Math.sin(Math.min(1, t / 1.1) * Math.PI) ** 0.5 : 0; b.stance.bow = t < 0.9 ? -0.10 : 0.10;
      if (i < count && t >= i * 0.3) { // the first comes down where the target stands, the next where they are heading, the others around them
        const at = foe.clone();
        if (i) { const a = rng() * 6.28, r = i === 1 ? 0 : 1.9 + rng() * 2.4; at.set(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r); if (i === 1) at.addScaledVector(hero.vel, 0.6); }
        i++;
        if (edgeDist(at.x, at.z) > 0.8 && !spots.some((s) => s.at.distanceTo(at) < 1.6)) {
          at.y = floorAt(at.x, at.z);
          const start = this.t + Math.max(0, 0.5 - t);
          spots.push({ w: this.warn({ shape: 'circle', radius: 1.35 }, at, 0, T), at, land: t + T, done: false });
          this.flying.push({ from: b.point('chest', (rng() - 0.5) * 2.4, 2.2, (rng() - 0.5) * 1.6), to: at, start, land: this.t + T, spin: V(rng() * 5 - 2.5, rng() * 3, rng() * 5 - 2.5), done: false });
          if (i === 1 || i % 2) this.leaves(3);
        }
      }
      for (const s of spots) if (!s.done && t >= s.land) { s.done = true; this.land(s.w, DAMAGE.boulder, { power: 1.2, push: 5 }); fight.fx.slam(s.at, 0.75, undefined, true); fight.fx.jolt(V(0, -2.5, 0)); this.say('boss.hill.boulder', s.at); }
      return t > count * 0.3 && spots.every((s) => s.done);
    } };
  }

  /** Boulders in the air. */
  private fly() {
    const { stones } = this;
    if (!stones || !this.flying.length) { if (stones) stones.visible = false; return; }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V();
    this.flying.forEach((f, i) => {
      const k = (this.t - f.start) / (f.land - f.start), size = k <= 0 || k >= 1 ? 1e-4 : 0.62 * Math.min(1, k * 6);
      p.lerpVectors(f.from, f.to, clamp(k, 0, 1)).y += 4 * 2.6 * clamp(k, 0, 1) * (1 - clamp(k, 0, 1));
      stones.setMatrixAt(i, m.compose(p, q.setFromEuler(new THREE.Euler(f.spin.x * k, f.spin.y * k, f.spin.z * k)), V(size, size, size)));
    });
    stones.count = this.flying.length; stones.instanceMatrix.needsUpdate = true; stones.visible = true;
  }

  // ---------------------------------------------------------------- weight

  /** A step: dust around the limb, a few leaves from its tree, and a push that fades with distance. */
  private tread(l: Limb) {
    const { hero, fight } = this.ctx, d = Math.hypot(l.at.x - hero.pos.x, l.at.z - hero.pos.z);
    if (l.at.y < -4) return;
    fight.fx.billow(l.at, l.front ? 1.25 : 1.0, 8);
    if (l.front) this.leaves(2);
    const near = 1 - THREE.MathUtils.smoothstep(d, 3, 24);
    if (near > 0) fight.fx.jolt(V(0, -1.5 * near, 0));
    this.say('boss.step.hill', l.at);
  }
  private leaves(n: number) { const b = this.body!; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.ctx.fight.fx.leaf(b.point('tree', Math.cos(a) * 1.3, 1.5 + Math.random(), Math.sin(a) * 1.3), this.at.y); } }
}

export const hill = (ctx: Ctx): WorldEvent => new Hill(ctx);
