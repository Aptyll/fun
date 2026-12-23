import * as THREE from 'three';
import { damp, wrap } from '../game/ease';
import { floorAt } from '../game/ground';
import type { CombatFx } from '../world/combatfx';
import type { Body } from './body';
import type { Encounter } from './enemies';
import { ease, type Enemy } from './enemy';
import { type LanternLight, type Thing, thing } from './lifethings';

// What a few enemies do while they have not noticed anybody: a short round of three or four clear poses, over and over, that says who they are.
// For every rule of the game they are asleep like the others: they wake at the same moment, at the same distance, and nothing about the fight knows of it.
// Just before that distance they stop and look up, so whoever sees it can still turn back and leave them in peace.

/** One enemy's business: what, and which way it faces meanwhile. */
export interface Plan {
  does: keyof typeof ACTS;
  /** Radians. Choose it so the camera, which looks north, sees the pose from the side. */ way: number;
  /** A place this one goes to, and which way it faces there. */ to?: [x: number, z: number, way: number];
  /** Of two who take turns: the one who begins half a round later. */ second?: boolean;
}

const HEED = 1.4; // metres before the distance that wakes them at which they look up
const CALM = 0.36; // brightness of eyes and lights that mean no harm; they burn gold, since pink is for danger

/** What an act can move. Places given to `reach` are in its own axes: x to its left, y up, z ahead, in metres of its model. */
interface Actor {
  body: Body; fx: CombatFx; me: Enemy; plan: Plan;
  /** How far the act shows, 0 to 1. */ k: number;
  /** Seconds since the last picture, for what comes and goes. */ dt: number;
  things: Partial<Record<Thing, THREE.Mesh>>;
  reach(limb: string, k: number, x: number, y: number, z: number): void;
  /** A point in the world from its own axes. */ world(x: number, y: number, z: number): THREE.Vector3;
  /** True once in every round, when the clock passes `at`. */ passes(at: number): boolean;
}
interface Act {
  /** Seconds one round takes. */ long: number;
  /** Things that lie there, with their places in its own axes at home. */ things?: Partial<Record<Thing, [number, number, number]>>;
  /** Turned from its `way` by this much at a moment of the round. */ turn?(t: number): number;
  /** Where it goes at a moment of the round: 0 at home, 1 at its other place. */ goes?(t: number): 0 | 1; pace?: number;
  pose(a: Actor, t: number): void;
  /** How far its head turns to whoever comes, in radians. */ heed?: number;
  /** How brightly its lantern shines on what is below, 0 to 1. */ shines?(t: number): number;
  /** Light on top of what it always has. */ glow?(t: number): number;
  /** One of the things, taken up in a claw: 0 it lies, 1 it is held. */ holds?: { thing: Thing; limb: string; when(t: number): number };
}

const hump = (a: number, b: number, c: number, d: number, t: number) => ease(a, b, t) * (1 - ease(c, d, t));

const ACTS = {
  /** A Rustling rakes leaves together, turns round in them like a dog, and lies down. */
  nest: {
    long: 14.5, things: { nest: [0, 0, 0] },
    turn: (t) => [0, 1.5, 3].reduce((n, at, i) => n + [0, 1.15, -2.0][i] * ease(at - 0.15, at + 0.3, t), 0) + 0.85 * ease(4.5, 4.8, t) + Math.PI * 2 * ease(4.7, 7.4, t),
    pose(a, t) {
      const { body, k } = a, s = t % 1.5, raking = t < 4.5 ? 1 : 0, out = raking * hump(0.12, 0.42, 0.62, 1.12, s), pull = raking * hump(0.55, 1.0, 1.12, 1.4, s), round = hump(4.6, 5, 7.1, 7.5, t), lie = hump(7.3, 7.9, 13.5, 14.3, t);
      const step = Math.sin(t * 13) * round;
      body.blend('body', k, -0.62 * out + 0.4 * pull + 0.12 * round, 0, step * 0.09, 0, 0.2 * out + 0.02 * pull - 0.05 * round - 0.16 * lie, 0.3 * out + 0.04 * pull);
      body.blend('head', k, -0.1 * out + 0.4 * pull + 0.5 * round + 0.75 * lie, 0.5 * round + 0.35 * lie, 0, 0, -0.06 * round - 0.16 * lie, -0.26 * lie, 1 - 0.18 * lie);
      body.blend('crown', k, 0.18 * pull - 0.12 * out, 0, 0, 0, 0.05 * lie, 0.14 * lie, 1 + 0.26 * lie);
      for (const [n, x] of [['back_l', 1], ['back_r', -1]] as const) body.blend(n, k, 0, 0.12 * x * pull, -0.12 * x * lie, 0, 0, 0.1 * lie, 1 + 0.24 * lie);
      body.blend('tail', k, 0.7 * out - 0.2 * lie + 0.25 * round, Math.sin(t * 9) * 0.35 * round, 0);
      for (const [n, x] of [['arm_l', 1], ['arm_r', -1]] as const) a.reach(n, Math.max(out, pull), x * (0.34 - 0.1 * pull), 0.2 + 0.6 * out * (1 - pull), 1.3 - 0.62 * pull);
      if (raking && s > 0.65 && s < 1.1) a.fx.leaf(a.world((Math.random() - 0.5) * 0.7, 0.12, 1.0 - (s - 0.65) * 1.2), a.me.pos.y);
      if (a.passes(7.7)) a.fx.stir(a.me.pos, 0.8, 4);
    },
  },
  /** A Scrapjaw digs in a heap of scrap, finds the one bright wheel, holds it up to the sky and turns it, and lays it back. */
  scrap: {
    long: 11, things: { heap: [0, 0, 1.75], cog: [0, 0, 1.75] },
    pose(a, t) {
      const { body, k } = a, dig = 1 - ease(3, 3.4, t) + ease(10.4, 11, t), up = hump(3.4, 4.5, 8.1, 9.2, t), down = hump(9, 9.6, 10, 10.6, t), hoe = Math.sin(t * 7.5) * dig, tip = Math.sin((t - 4.5) * 1.5) * up;
      body.blend('body', k, 0.3 * dig - 0.36 * up + 0.22 * down, hoe * 0.07, tip * 0.1, 0, 0.16 * up - 0.12 * dig - 0.1 * down, 0.12 * dig - 0.14 * up);
      body.blend('jaw', k, 0.12 + 0.14 * Math.max(0, hoe) + 0.3 * up, 0, 0);
      a.reach('leg_fl', dig, 0.34, 0.32 + 0.24 * Math.max(0, hoe), 1.55 + 0.12 * hoe);
      a.reach('leg_fr', Math.max(dig, up, down), -0.3 - 0.1 * up, 0.32 + 0.24 * Math.max(0, -hoe) + 2.1 * up, 1.5 - 0.12 * hoe - 0.35 * up);
    },
    holds: { thing: 'cog', limb: 'leg_fr', when: (t) => hump(3.3, 3.6, 9.5, 9.7, t) },
  },
  /** A Lampwright, still a keeper of light, comes by and holds its lamp over a Rustling's nest until it sleeps. Goes with `nest`: both rounds take equally long. */
  watch: {
    long: 14.5, pace: 1.3,
    goes: (t) => (t > 0.6 && t < 12.6 ? 1 : 0),
    pose(a, t) {
      const { body, k } = a, over = hump(6.9, 8.0, 11.5, 12.4, t), eyes = hump(2.6, 3.2, 6.9, 7.6, t), nod = Math.sin(t * 1.7) * over, on = Math.max(over, eyes);
      body.blend('body', k * on, 0.12 * over + 0.05 * eyes, -0.35 * over, 0, 0, -0.02 * over, 0.06 * over);
      body.blend('head', k * on, 0.4 * over + 0.3 * eyes + 0.05 * nod, 0.25 * over + Math.sin(t * 1.6) * 0.22 * eyes, 0);
      a.reach('arm_l', over, 0.3, 0.62 + 0.03 * nod, -0.62); // its staff leans out, with the lamp at the end over whoever lies there
    },
    shines: (t) => hump(7.2, 8.4, 11.3, 12.2, t),
    glow: (t) => 1.5 * hump(7.2, 8.4, 11.3, 12.2, t),
  },
  /** Two Padcroaks sing in turn: one blows up its throat, the other listens low in the water. */
  sing: {
    long: 6.4, heed: 0,
    pose(a, t) {
      const { body, k } = a, puff = Math.max(hump(0.25, 0.75, 1.5, 1.75, t), hump(1.95, 2.35, 2.95, 3.15, t)), low = hump(3.4, 4, 6, 6.4, t), throb = Math.sin(t * 34) * 0.03 * puff;
      body.blend('body', k, -0.5 * puff + 0.1 * low, 0, 0, 0, 0.24 * puff - 0.26 * low, -0.12 * puff);
      body.blend('head', k, -0.2 * puff, 0, 0);
      body.blend('jaw', k, 0.06 * puff, 0, 0);
      body.blend('pouch', k, 0, 0, 0, 0, -0.02 * puff, 0.26 * puff, 1 + 1.5 * puff + throb);
      if (a.passes(0.6) || a.passes(2.2)) a.fx.ripple(a.me.pos, 1.7, SILVER);
    },
  },
  /** A Drumlin digs in the snow with its rump in the air, then sits up and looks round, as if it had heard something. */
  dig: {
    long: 9.5, things: { mound: [0, 0, 0.9] }, heed: 1,
    pose(a, t) {
      const { body, k } = a, dig = 1 - ease(4.6, 4.9, t) + ease(8.9, 9.3, t), sit = hump(4.9, 5.4, 8.3, 8.8, t), paw = Math.sin(t * 15) * dig, peer = Math.sin((t - 5.4) * 1.9) * sit;
      body.blend('body', k, 0.62 * dig - 1.02 * sit, 0, 0.05 * paw, 0, 0.1 * dig + 0.16 * sit, 0.06 * dig - 0.14 * sit);
      body.blend('head', k, 0.35 * dig + 0.72 * sit, 0.75 * peer, 0.06 * paw, 0, 0, 0.04 * sit);
      for (const [n, x] of [['ear_l', 1], ['ear_r', -1]] as const) body.blend(n, k, 0.35 * dig - 0.25 * sit, 0, -0.3 * x * dig);
      body.blend('tail_1', k, 0.6 * dig - 0.2 * sit, Math.sin(t * 11) * 0.4 * dig); body.blend('tail_2', k, 0.3 * dig, Math.sin(t * 11 - 0.8) * 0.4 * dig);
      for (const [n, x] of [['leg_fl', 1], ['leg_fr', -1]] as const) { a.reach(n, dig, x * 0.2, 0.05 + 0.2 * Math.max(0, x * paw), 0.72 + 0.16 * x * paw); a.reach(n, sit, x * 0.19, 0.62, 0.42); }
      if (dig > 0.9 && k > 0.8 && a.passes(Math.ceil((t - a.dt) / 0.21) * 0.21)) a.fx.puff(a.world((Math.random() - 0.5) * 0.3, 0.25, 0.5), a.world(0, 2.6, -2.4).clone().sub(a.me.pos), 0.55, 0.42, SNOW);
    },
  },
  /** Another lies on its back and wriggles, for no reason at all. */
  bask: {
    long: 9.5, heed: 1,
    pose(a, t) {
      const { body, k } = a, over = hump(1.1, 1.7, 6.6, 7.2, t), shake = hump(7.4, 7.6, 8.3, 8.6, t) * Math.sin(t * 38), rub = Math.sin(t * 7) * over;
      body.blend('body', k, 0.16 * Math.sin(t * 7 + 1) * over, 0.3 * rub, Math.PI * over + 0.18 * rub + 0.2 * shake, 0, -0.06 * over + 0.3 * Math.sin(Math.PI * over));
      body.blend('head', k, -0.35 * over, 0.35 * rub, 0.35 * shake);
      body.blend('tail_1', k, 0.2, 0.5 * rub + 0.4 * shake);
      for (const [n, x, z] of [['leg_fl', 1, 1], ['leg_fr', -1, 1], ['leg_bl', 1, -1], ['leg_br', -1, -1]] as const) a.reach(n, over, -x * 0.34, 1.02 + 0.13 * Math.sin(t * 9 + z * 1.4 + x), z * (0.34 + 0.1 * Math.sin(t * 8 + x * 2)));
      if (a.passes(1.6) || a.passes(7.5)) a.fx.billow(a.me.pos, 0.7, 5);
    },
  },
  /** A Galewing sits and preens: the left wing, the right wing, and then a stretch of both. */
  preen: {
    long: 11,
    pose(a, t) {
      const { body, k } = a, one = hump(0.4, 1.1, 3.7, 4.2, t), two = hump(4.4, 5.1, 7.5, 8, t), wide = hump(8.2, 8.9, 10, 10.6, t), side = one - two, any = Math.max(one, two), peck = Math.max(0, Math.sin(t * 9)) * any, quiver = Math.sin(t * 40) * 0.05 * hump(9, 9.2, 9.7, 9.9, t);
      body.blend('body', k, 0.12 * any - 0.4 * wide, 0.25 * side, -0.16 * side, 0, -0.62 + 0.1 * wide, 0);
      body.blend('head', k, 0.3 * any + 0.16 * peck - 0.25 * wide, 1.95 * side, 0.3 * side, 0, 0, 0);
      body.blend('jaw', k, 0.25 * peck + 0.4 * wide);
      for (const [n, s, up] of [['l', 1, one], ['r', -1, two]] as const) {
        const open = Math.max(up, wide), shut = 1 - open;
        body.blend(`wing_${n}`, k, -0.25 * up, s * shut * (0.75 + 0.45 * any), s * (0.6 * up + 1.05 * wide + quiver - (0.25 + 0.3 * any) * shut));
        body.blend(`wingtip_${n}`, k, 0, s * shut * (0.7 + 0.5 * any), s * (0.3 * open - 0.3 * shut));
      }
      body.blend('tail_1', k, -0.35 * wide + 0.1 * any, 0, 0.1 * side);
    },
  },
  /** A Prismsnail grazes, then stretches up to the light until its crystal catches it. */
  graze: {
    long: 12, heed: 0.8,
    pose(a, t) {
      const { body, k } = a, up = hump(5.6, 7, 10, 11.4, t), eat = 1 - up, sweep = Math.sin(t * 1.35) * eat, chew = Math.max(0, Math.sin(t * 8)) * eat;
      body.blend('body', k, -0.16 * up, 0.12 * sweep, 0);
      body.blend('neck', k, 0.32 * eat - 0.85 * up, 0.45 * sweep, 0, 0, 0.12 * up, 0.12 * eat);
      body.blend('head', k, 0.3 * eat + 0.2 * up, 0.35 * sweep, 0.12 * Math.sin(t * 1.1) * up);
      body.blend('jaw', k, 0.3 * chew);
      for (const [n, s] of [['stalk_l', 1], ['stalk_r', -1]] as const) body.blend(n, k, 0.45 * eat - 0.3 * up, 0, s * (-0.1 * eat - 0.5 * up), 0, 0, 0, 1 + 0.35 * up);
      body.blend('shell', k, 0.05 * eat - 0.12 * up, 0, 0);
      body.blend('prism', k, 0, (t - 6) * 0.9 * up, 0, 0, 0.08 * up, 0, 1 + 0.16 * up);
    },
    glow: (t) => 0.9 * hump(6.4, 7.6, 9.8, 11, t),
  },
} satisfies Record<string, Act>;

const SILVER = new THREE.Color(0.34, 0.5, 0.56), SNOW = new THREE.Color(0.75, 0.82, 0.95);
const P = new THREE.Vector3(), Q = new THREE.Vector3(), R = new THREE.Vector3(), L = new THREE.Vector3();

export class Life {
  private act: Act;
  private t: number; private was = 0; // seconds into the round, now and one picture ago
  private k = 1; private look = 0; private heeds = false; private yaw = 0;
  private things: Partial<Record<Thing, THREE.Mesh>> = {};
  private away = new THREE.Vector3(); private readonly home: THREE.Vector3;
  private tips = new Map<string, THREE.Vector3>();
  private hold = new THREE.Vector3();

  constructor(readonly plan: Plan, readonly fight: Encounter, me: Enemy, private fx: CombatFx, scene: THREE.Object3D, private lamp: LanternLight) {
    this.act = ACTS[plan.does];
    this.home = me.home;
    this.t = plan.second ? this.act.long / 2 : 0;
    me.heading = plan.way;
    this.away.set(...(plan.to ? [plan.to[0], 0, plan.to[1]] : [me.home.x, 0, me.home.z]) as [number, number, number]);
    const c = Math.cos(plan.way), n = Math.sin(plan.way), s = me.body.root.scale.x;
    for (const [name, [x, y, z]] of Object.entries(this.act.things ?? {}) as [Thing, [number, number, number]][]) {
      const o = (this.things[name] = thing(name)), wx = me.home.x + (c * x + n * z) * s, wz = me.home.z + (-n * x + c * z) * s;
      o.position.set(wx, floorAt(wx, wz) + y, wz);
      o.userData.home = o.position.clone();
      o.rotation.y = plan.way;
      scene.add(o);
    }
  }

  /** What it does next. `hero` is whoever might disturb it. */
  next(dt: number, hero: THREE.Vector3) {
    const { act, fight: { at, wake } } = this, far = Math.hypot(hero.x - at[0], hero.z - at[1]);
    this.heeds = far < wake + HEED + (this.heeds ? 0.6 : 0);
    if (this.heeds) return { to: this.hold, pace: 0, face: null };
    this.was = this.t;
    this.t += dt;
    if (this.t >= act.long) { this.t -= act.long; this.was -= act.long; }
    const there = act.goes?.(this.t) === 1;
    return { to: there ? this.away : this.home, pace: act.pace ?? 1.2, face: there && this.plan.to ? this.plan.to[2] : this.plan.way + (act.turn?.(this.t) ?? 0) };
  }

  /** Lays the act over the pose the body has already. True while there is any of it to see. */
  pose(dt: number, me: Enemy, rolled = false) {
    const { body } = me, busy = me.asleep, { root } = body;
    this.k = damp(this.k, busy && !this.heeds ? 1 : 0, busy ? 6 : 11, dt);
    this.look = damp(this.look, busy && this.heeds ? 1 : 0, 9, dt);
    this.hold.copy(me.pos);
    if (busy) { body.glow = CALM + this.look * 0.35 + this.k * (this.act.glow?.(this.t) ?? 0); body.warmth.value = 1; } else body.warmth.value = damp(body.warmth.value, 0, 16, dt);
    if (rolled) this.k = this.look = 0;
    if (this.k < 0.01 && this.look < 0.01) { this.rest(); return false; }
    root.updateMatrixWorld(true);
    for (const [n, { lower: { joint } }] of Object.entries(body.limbs)) {
      let tip = this.tips.get(n);
      if (!tip) this.tips.set(n, (tip = new THREE.Vector3()));
      body.point(joint.name, tip, joint.low.x, joint.low.y, joint.low.z);
    }
    const s = root.scale.x, world = (x: number, y: number, z: number) => { const c = Math.cos(me.heading), n = Math.sin(me.heading); return R.set(me.pos.x + (c * x + n * z) * s, me.pos.y + y * s, me.pos.z + (-n * x + c * z) * s); };
    const { k, t, was } = this;
    this.act.pose({
      body, me, k, dt, fx: this.fx, plan: this.plan, things: this.things, world,
      reach: (limb, w, x, y, z) => { this.tips.get(limb)!.lerp(world(x, y, z), k * w); },
      passes: (at) => busy && k > 0.5 && was < at && t >= at,
    }, t);
    if (this.look > 0.01) { // stands still, and only its head turns to whoever comes
      const { heed: turn = 1.25 } = this.act, { pos } = me.arena.prey[0], to = THREE.MathUtils.clamp(wrap(Math.atan2(pos.x - me.pos.x, pos.z - me.pos.z) - me.heading), -turn, turn);
      this.yaw = damp(this.yaw, to, 14, dt);
      body.blend('head', this.look * 0.9, -0.12, this.yaw, 0, 0, 0.03, 0);
    } else this.yaw = 0;
    for (const [n, tip] of this.tips) body.reach(n, tip);
    this.carry(body, k);
    if (this.act.shines) this.lamp.set(k * this.act.shines(t) * (0.94 + 0.06 * Math.sin(t * 9)), body.point('lamp', L), body.point('lamp', P, 0, -0.9, 0), 1.75);
    return true;
  }

  /** What it held lies where it belongs. */
  private rest() { this.carry(null, 0); if (this.act.shines) this.lamp.set(0); }
  private carry(body: Body | null, k: number) {
    const { holds } = this.act, o = holds && this.things[holds.thing];
    if (!holds || !o) return;
    const h = k * holds.when(this.t), { home } = o.userData as { home: THREE.Vector3 };
    P.copy(home).y += 0.42;
    if (body) { const { joint } = body.limbs[holds.limb].lower; P.lerp(body.point(joint.name, Q, joint.low.x, joint.low.y, joint.low.z).add(R.set(0, 0.24, 0)), h); }
    o.position.copy(P);
    o.rotation.set(-0.9 + 0.35 * h, this.plan.way * (1 - h) + h * 0.85 * Math.sin(this.t * 1.5), 0.3 * (1 - h)); // held up, it turns to and fro before the player's eye
  }

  show(on: boolean) { for (const o of Object.values(this.things)) o.visible = on; }
  dispose() { for (const o of Object.values(this.things)) o.removeFromParent(); }
}
