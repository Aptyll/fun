import * as THREE from 'three';
import { CLASS, type Craft } from '../classes/classes';
import type { Assets } from '../world/assets';
import type { Pipeline } from '../render/pipeline';
import { casts, shadeOf } from '../render/shade';
import type { Combat, Fighter, Hit } from '../game/combat';
import { damp, wrap } from '../game/ease';
import { floorAt, glide } from '../game/ground';
import { Health } from '../game/health';
import { EACH } from '../game/levels';
import { settings } from '../game/settings';
import { HERO_BASE, Stats } from '../game/stats';
import { AIRBORNE, type Attack, ATTACKS, LEAP, TEMPO, WAIT } from './attacks';
import { Eyes, blink } from './eyes';
import { Feet, Join, Momentum } from './body';
import { Cloth, type Capsule } from './cloth';
import { EmberWave, SpiritFire, struckFlash } from './effects';
import { SwordTrail, TRAILS } from '../world/combatfx';
import { EmberGuard } from './emberguard';
import { Energy } from './energy';
import { FallingStar, STAR } from './fallingstar';
import { FormPlay } from './formplay';
import { Forms } from './forms';
import { ease, standing, stepLegs, strideLength, swingArms } from './gait';
import { Heart } from './heart';
import { HeartFx } from './heartfx';
import { Meetings } from './meetings';
import { MOVES, REST, type Move } from './moves';
import { LEFTY } from '../classes/who';
import { AT, mirror, mix, sample, SIZE, type Pose } from './pose';
import { Rig } from './rig';
import { CLIPS, styleFor } from './styles';
import { twin, U } from '../render/material';
import { Payback } from './payback';
import { Touches } from './touch';
import { Watchfire } from './watchfire';
import { Worn, type Sheet } from './worn';
import { Silhouette } from './silhouette';

const SAFE = 0.42; // clip seconds of a dodge in which blows pass through
const OUT = 0.44; // clip seconds of a dodge after which he may run or strike: just past the safe part
const GAIN = 24, BRAKE = 20; // how quickly he gets up to speed, and stops
const SPEED = 7, SCALE = 1.06, STEP = 1 / 120;
const buffer = (): Pose => new Float64Array(SIZE);

/** The player figure: movement, the animation state machine, and the parts that swing. */
export class Hero implements Fighter {
  readonly side = 'hero'; readonly kind = 'hero'; readonly surface = 'ember';
  readonly radius = 0.35; readonly height = 1.9; readonly weight = 1;
  readonly root = new THREE.Group();
  readonly effects = new THREE.Group();
  readonly silhouette: Silhouette;
  readonly pos = new THREE.Vector3(-1.2, 0, 1.0);
  readonly vel = new THREE.Vector3();
  readonly stats = new Stats({ ...HERO_BASE, ...CLASS.base });
  readonly health = new Health(this.stats.now.health);
  /** What abilities are paid with. */
  readonly energy = new Energy(CLASS.abilities);
  /** The forms the player gave the abilities. */
  readonly forms = new Forms(CLASS.abilities);
  heading = 2.2;
  /** For scenes: may change the pose the hero is about to take. */
  staged: ((pose: Pose) => void) | null = null;
  /** The hero's own fire: 1 as always, 0 dark. */
  life = 1;
  /** For scenes: how far the eyes are open, 0 shut to 1, and where they look, -1 to 1: `x` towards his left, `y` up.
   *  `gentle` turns slanted eyes level and round, 1 all the way. A scene puts all of them back when it ends. */
  lids = 1;
  gentle = 0;
  readonly gaze = new THREE.Vector2();
  /** Nothing can hurt the hero while a story scene plays. */
  spared = false;
  /** Walks through what stands in the way. A story scene sets it when the hero cannot get where the scene needs them. */
  ghost = false;
  private shove = new THREE.Vector3(); // sliding from a blow
  readonly rig: Rig;
  /** 0 to 1 while the edge is cutting; 0 through wind-up and recovery. */
  swing = 0;
  private sword: THREE.Mesh;
  /** What he holds, placed in the world, and the model he came with. For the class's own drawing. */
  get weapon() { return this.sword; }
  readonly model: Assets['hero'];
  /** How he stands right now. Read only. */
  get stance(): Readonly<Pose> { return this.out; }
  /** Gear he visibly has on: hero.worn.wear('cloak', 'cloak-rare'). */
  readonly worn: Worn;
  private solids: Record<string, Capsule & { from: [string, number, number, number]; to: [string, number, number, number] }> = {};
  private lap: Capsule | null = null; // the robe between the knees, for classes that wear one
  private trail: SwordTrail;
  private fire: SpiritFire;
  private eyes: Eyes;
  private face = false; // a human face instead of darkness

  private phase = 0;
  private turn = 0;
  private alert = 0; // 1 just after fighting, fading to a relaxed stance
  private alertFor = 0;
  private legs = 1; // how much a layered move owns the legs
  private move: Move | null = null;
  private moveT = 0;
  private traveled = 0;
  private queued: { move: Move | 'attack'; aim?: number; far?: number } | null = null;
  private aim: number | null = null; // where the current attack points
  private coast = new THREE.Vector3();
  private steer = new THREE.Vector3(); // direction asked for this frame, known even while an attack roots him
  private lunge = 0; // metres an attack still closes before it lands, or a leap still flies
  private again: Partial<Record<Move, number>> = {}; // moment on `clock` when each move is fully rested
  private onKeys = new Set<Move>(); // the abilities on the keys
  private clock = 0;
  private hurtAt = -99; private flinchAt = -99;
  private waves: EmberWave;
  private play: FormPlay;
  /** What abilities leave on enemies and set off. */
  readonly touches: Touches;
  /** The passives. */
  readonly heart: Heart;
  private signs: HeartFx;
  /** What happens when two abilities meet. */
  readonly meetings: Meetings;
  /** What the class being played adds, when it does more than swing a blade. */
  readonly craft: Craft | undefined;
  private guard: EmberGuard;
  private star: FallingStar; private starAt = { x: 0, z: 0 };
  private watch: Watchfire;
  private struck: { value: number }; // body flash after a blow
  private slipped = false; // a blow already passed through this dodge
  private style = styleFor(undefined, CLASS.style);
  private combo = 0;
  private comboUntil = 0;
  private out = REST.slice();
  private rate = buffer(); // how fast each part of the pose shown last was changing
  private join = new Join();
  private sway = new Momentum();
  private feet: Feet;
  private pivot = false; // turning back on his heel while running
  private spinning = 0; // how fast the heading turns
  private stepping = 1; // speed his steps are made for: from standing, short quick ones first
  private across = 0; private along = 1; // the way his steps go, in his own axes
  private onward = 1; // 1 travelling the way he faces, -1 backwards
  private free = 1; // share of his speed that nothing blocks
  private carry = 0; // how much the arms and blade are in their running pose; it follows the legs a little late
  private fresh = true;
  private steel: [THREE.Material, THREE.Material]; // the hero's own paint, and the copy for sword and cloth
  private a = buffer(); private b = buffer(); private last = buffer(); private lastAt = new THREE.Vector3(); private lastTurn = 0; private lastTrail = 0;

  constructor(A: Assets, pipe: Pipeline, private combat: Combat) {
    combat.add(this);
    combat.on('hit', (h) => { if (h.from === this && h.target.side === 'enemy' && !h.echo && !this.down) { this.health.heal(this.stats.now.healthOnHit); this.energy.landed(h.kind); } });
    combat.on('death', (h) => { if (h.target.side === 'enemy' && h.from?.side !== 'ally' && !this.down) this.health.heal(this.stats.now.healthOnKill); });
    combat.on('evade', ({ target }) => { if (target === this && this.move === 'roll' && !this.slipped) { this.slipped = true; combat.slip(this); } });
    this.model = A.hero;
    this.struck = struckFlash(A.hero.mat);
    this.stats.watch(() => this.health.resize(this.stats.now.health));
    this.rig = new Rig(A.rig, SCALE);
    this.face = !!A.rig.face;
    this.feet = new Feet([this.rig.joints.footL.rest, this.rig.joints.footR.rest], SCALE);
    const skinned = (src: THREE.BufferGeometry, mat: THREE.Material) => {
      const g = new THREE.BufferGeometry();
      g.setIndex(src.index);
      g.userData.shade = shadeOf(src);
      for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, src.getAttribute(k));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(src.getAttribute('_joints').array), 4));
      g.setAttribute('skinWeight', src.getAttribute('_weights'));
      const m = new THREE.SkinnedMesh(g, mat);
      m.bind(this.rig.skeleton, new THREE.Matrix4());
      casts(m).receiveShadow = true;
      m.frustumCulled = false;
      m.boundingSphere = new THREE.Sphere(); // only sorts it; left out, three measures every bent point in the first frame, which takes 20 ms
      return m;
    };
    const body = skinned(A.hero.geo.body, A.hero.mat), plates = skinned(A.hero.geo.plates, A.hero.mat);
    // sword and cloth are rigid to three and the body is not: with one material between them it would look up the shader twice in every frame
    const steel = twin(A.hero.mat);
    Object.defineProperty(steel, 'version', { get: () => A.hero.mat.version, set: () => {} }); // a call to renew the one renews both
    this.steel = [A.hero.mat, steel];
    this.sword = new THREE.Mesh(A.hero.geo.sword, steel);
    this.sword.matrixAutoUpdate = false;
    casts(this.sword).receiveShadow = true;
    this.sword.frustumCulled = false;
    this.root.add(body, plates, this.sword);

    const solid = (name: string, r: number, from: [string, number, number, number], to: [string, number, number, number]) => {
      this.solids[name] = { a: new THREE.Vector3(), b: new THREE.Vector3(), r, from, to };
    };
    solid('trunk', 0.165, ['hips', 0, 0.06, 0.01], ['chest', 0, 0.12, 0.0]);
    solid('coat', 0.215, ['hips', 0, -0.12, 0.02], ['hips', 0, -0.02, 0.02]);
    for (const n of ['L', 'R']) {
      solid('thigh' + n, 0.118, ['thigh' + n, 0, -0.02, 0], ['shin' + n, 0, 0.02, 0]);
      solid('shin' + n, 0.118, ['shin' + n, 0, 0, 0], ['foot' + n, 0, 0.06, 0]);
      solid('arm' + n, 0.1, ['arm' + n, 0, 0, 0], ['fore' + n, 0, 0, 0]);
    }
    const S = this.solids, legs = [S.thighL, S.thighR, S.shinL, S.shinR];
    if (A.rig.robe) { // a long robe reaches further out than the legs in it, and spans the gap between them
      for (const l of legs) l.r = A.rig.robe * 0.8;
      this.lap = { a: new THREE.Vector3(), b: new THREE.Vector3(), r: A.rig.robe };
      legs.push(this.lap as typeof S.thighL);
    }
    const tune = {
      cape: { hold: [9, 1.6], wind: 5, solids: [S.trunk, S.coat, ...legs, S.armL, S.armR] },
      tailL: { hold: [16, 5], wind: 1.5, solids: legs }, tailR: { hold: [16, 5], wind: 1.5, solids: legs }, tabard: { hold: [14, 3.5], wind: 1.5, solids: legs },
    } as const;
    const sheet = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, c: (typeof A.rig.cloth)[string]): Sheet => {
      const t = tune[name as keyof typeof tune];
      return { bone: c.bone, cloth: new Cloth(geo, mat, c.cols, c.rows, c.rest, this.rig.joints[c.bone].rest, SCALE, { hold: [...t.hold], wind: t.wind, solids: [...t.solids] }) };
    };
    const sheets = Object.fromEntries(Object.keys(tune).map((name) => [name, sheet(name, A.hero.geo[name], steel, A.rig.cloth[name])]));
    for (const { cloth } of Object.values(sheets)) this.root.add(cloth.mesh);
    this.worn = new Worn(pipe, this.root, this.rig, { plates, sheets }, { body: skinned, sheet, treat: (m) => { struckFlash(m, this.struck); } });
    this.silhouette = new Silhouette(this.root, [body, this.sword, sheets.cape.cloth.mesh]);
    this.root.add(this.silhouette.group);
    this.trail = new SwordTrail(pipe);
    this.fire = new SpiritFire(pipe);
    this.waves = new EmberWave(pipe, this.combat.fx);
    const own = (A.hero.geo.body.getAttribute('position') as THREE.BufferAttribute), corners = new Float32Array(own.count * 3), at = new THREE.Vector3();
    for (let i = 0; i < own.count; i++) at.fromBufferAttribute(own, i).toArray(corners, i * 3);
    body.geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3)); // the lids move some of them
    this.eyes = new Eyes(body.geometry, this.rig.joints.head.rest, A.rig.eyes.map((e) => new THREE.Vector3(...e)));
    this.effects.add(this.trail.mesh, this.fire.group, this.waves.mesh, this.worn.halo);
    this.play = new FormPlay(pipe, this, combat, this.forms, {
      cut: (move, target, how) => this.cut(move, target, how),
      hasten: (seconds) => this.hasten(seconds),
    });
    this.guard = new EmberGuard(pipe, this, combat, this.forms, this.play.show, (target, how) => this.cut('guard', target, how));
    this.star = new FallingStar(pipe, this, combat, this.forms, this.play.show, (target, damage, at) => this.cut('star', target, { ...ATTACKS.star!, damage }, at));
    this.effects.add(this.play.group, this.guard.group, this.star.fx.group);
    this.watch = new Watchfire(pipe, this, combat, this.forms, (target, how, from) => this.cut('watchfire', target, how, from));
    this.root.add(this.watch.solid); this.effects.add(this.watch.light);
    this.touches = new Touches(this, combat);
    new Payback(this, combat);
    if (!new URLSearchParams(location.search).has('build')) this.touches.chosen = { touch: (m) => this.forms.touch(m as Move), follow: (m) => this.forms.follow(m as Move), has: (id) => this.forms.has(id) };
    this.heart = new Heart(this, combat);
    this.signs = new HeartFx(pipe, this);
    this.effects.add(this.signs.mesh);
    this.meetings = new Meetings(this, combat);
    this.craft = CLASS.craft?.(pipe, this, combat, A.hero);
    if (this.craft) this.effects.add(this.craft.group);
    this.onKeys = new Set(this.forms.list.map((a) => a.move));
    this.forms.watch((opened) => {
      this.grow();
      for (const { move: m } of this.forms.list) if (!this.onKeys.has(m)) this.again[m] = Math.max(this.again[m] ?? 0, this.clock + this.wait(m) * this.forms.uses(m)); // new on its key: swapping in a fight gains nothing
      this.onKeys = new Set(this.forms.list.map((a) => a.move));
      if (opened && !this.down) { this.play.flare(); this.health.heal(this.health.max); } // a new level makes whole again
    });
  }

  /** The parts gear can change. src/loot/look.ts decides how. */
  get outfit() { return { worn: this.worn, blade: (geo: THREE.BufferGeometry, mat: THREE.Material) => { const [own, steel] = this.steel; this.sword.geometry = geo; this.sword.material = mat === own ? steel : mat; this.craft?.hold?.(geo, mat); } }; }

  /** The strength that comes with the level. */
  private grow() {
    const more = EACH * (this.forms.level - 1);
    if (more === this.grown) return;
    this.grown = more;
    this.stats.set('level', more ? { more: { health: more, damage: more } } : undefined);
  }
  private grown = 0;

  /** Fights in the way of this kind of blade from the next blow on. */
  wield(kind?: string) {
    const style = styleFor(kind, CLASS.style);
    if (style.chain !== this.style.chain) { this.style = style; this.combo = 0; this.trail.restyle(TRAILS[style.trail]); }
  }

  static floor(x: number, z: number) { return floorAt(x, z); }

  get armour() { return this.stats.now.armour; }
  /** Out of the fight until they get back up. */
  get down() { return this.health.dead || this.move === 'fall'; }
  /** The move being played, or null while standing and walking. */
  get doing() { return this.move; }
  /** How far into that move, in clip seconds. */
  get moveAge() { return this.moveT; }
  /** 0 to 1 over a left and a right step. The left foot lands at 0, the right at a half. */
  get stride() { return this.phase; }
  get safe() { return this.spared || (this.move === 'roll' && this.moveT < SAFE) || this.move === 'rise' || this.guard.up || !!this.craft?.safe; }

  /** 0 just after use, up to 1 when the move can be used again. Always 0 for an ability not learned yet. */
  ready(m: Move) {
    if (!this.forms.knows(m)) return 0;
    const wait = this.wait(m);
    return wait ? Math.min(1, Math.max(0, 1 - this.left(m) / wait)) : 1;
  }

  /** Seconds until a move can be used again. */
  waits(m: Move) { return Math.max(0, this.left(m)); }
  /** Seconds between two uses of a move. */
  lasts(m: Move) { return this.wait(m); }
  /** Whether there is energy for a move. */
  affords(m: Move) { return this.gratis(m) || this.energy.enough(m) || this.heart.affords(m); }
  /** The second of two leaps is part of the first, and so is calling the watchfire home. */
  private gratis(m: Move) { return (m === 'leap' && this.play.encore) || (m === 'watchfire' && this.watch.waiting) || !!this.craft?.free?.(m); }

  /** Brings every ability back this much sooner, or every other one. */
  hasten(seconds: number, but?: Move) { for (const { move: m } of this.forms.list) if (m !== 'roll' && m !== but && this.again[m]) this.again[m] -= seconds; }
  /** Puts out every watchfire he has set down. */
  douse() { this.watch.clear(); }
  /** Makes a move usable again at once. */
  renew(m: Move) { this.again[m] = Math.min(this.again[m] ?? 0, this.clock + this.wait(m) * (this.forms.uses(m) - 1)); }
  /** 0 to 1 on the way to one more use, or 1 when it has them all. */
  regrows(m: Move) { const wait = this.wait(m), left = (this.again[m] ?? 0) - this.clock; return wait && left > 0 ? 1 - ((left / wait) % 1 || 1) : 1; }
  /** How often a move can be used right now, one after the other. */
  stock(m: Move) { const n = this.forms.uses(m), wait = this.wait(m); return wait ? Math.max(0, Math.min(n, n + Math.floor((this.clock - (this.again[m] ?? 0)) / wait + 1e-6))) : n; }

  /** Seconds until a move may start again; zero or less when it may. */
  private left(m: Move) { return (m === 'leap' && this.play.encore) || (m === 'watchfire' && this.watch.waiting) ? 0 : (this.again[m] ?? 0) - this.clock - this.wait(m) * (this.forms.uses(m) - 1); }

  private wait(m: Move) { return m === 'roll' ? this.stats.now.dodgeWait : (WAIT[m] ?? 0) / Math.max(0.1, this.stats.now.haste); }

  /**
   * Ask for a move. It starts now, or as soon as the current one can be cut short.
   * `aim` is a heading, and `far` how many metres away the target point is; without them the hero picks what is in front.
   */
  act(m: Move | 'attack', aim?: number, far?: number) {
    if (this.down) { if (m === 'rise') this.begin('rise'); return; }
    if (m === 'rise') return;
    if (m === 'hit' || m === 'fall') { this.begin(m); return; } // being struck interrupts anything
    if (m !== 'attack' && !this.forms.knows(m)) return;
    if (m === 'watchfire' && this.watch.waiting) { this.watch.recall(); return; } // at once, whatever he is doing
    // a press a little too early is remembered; for the dodge that is any time after its safe part
    if (m !== 'attack' && this.left(m) > (m === 'roll' ? Math.max(0.25, this.wait('roll') - SAFE / TEMPO.roll!) : 0.25)) return;
    if (m !== 'attack' && !this.affords(m)) { this.energy.short(m); return; }
    if (m === 'attack' && this.queued && this.queued.move !== 'attack') return; // holding attack must not push out an ability
    this.queued = { move: m, aim, far };
  }

  /** The enemy an attack should go for: close, and near the way it points. A given aim is only nudged; otherwise anything in front counts. */
  private pick(aim: number | undefined, toward: number, range: number, aimed = false) {
    let best: Fighter | null = null, score = Infinity;
    for (const f of this.combat.within('enemy', this.pos, range)) {
      const x = f.pos.x - this.pos.x, z = f.pos.z - this.pos.z, d = Math.hypot(x, z), off = Math.abs(wrap(Math.atan2(x, z) - (aim ?? toward)));
      if (off > (aim === undefined ? (d < 2.6 ? Math.PI : 1.3) : aimed ? Math.min(0.4, 1.1 / d + 0.04) : 0.4)) continue;
      const s = aimed && aim !== undefined ? off * 14 + d * 0.25 : d + off * 1.6; // from afar the one pointed at counts, not the closest
      if (s < score) { score = s; best = f; }
    }
    return best;
  }

  /** Puts the hero somewhere new without cloth and hood tail streaking across the map. */
  place(x: number, z: number, heading: number) {
    this.pos.set(x, Hero.floor(x, z), z);
    this.heading = heading;
    this.vel.set(0, 0, 0);
    this.shove.set(0, 0, 0);
    this.move = this.queued = this.aim = null;
    this.lunge = 0;
    this.waves.clear();
    this.play.clear();
    this.guard.clear(); this.star.clear(); this.watch.clear(); this.craft?.clear(); this.touches.clear(); this.heart.clear(); this.signs.clear(); this.meetings.clear();
    this.again = {};
    this.energy.fill();
    this.struck.value = 0;
    this.hurtAt = this.flinchAt = -99;
    this.combo = this.phase = this.turn = this.alert = this.alertFor = 0;
    this.join.stop();
    this.sway.clear(this.vel);
    this.feet.mode = null; this.pivot = false;
    this.carry = this.spinning = 0;
    this.rate.fill(0);
    this.legs = 1;
    this.fresh = true;
    this.fire.clear();
  }

  /** Lies on the ground at once, waiting for `rise`. */
  lie() { this.move = 'fall'; this.moveT = MOVES.fall.length; this.alert = 0; }

  /** Lowers the blade, as if the last fight were long over. */
  atEase() { this.alertFor = 0; this.queued = null; }

  /** The next pose grows out of the one shown last. */
  private blend(seconds: number, legs = false) { if (!this.fresh) this.join.start(this.out, this.rate, seconds, legs); }

  /** Turns toward `d` radians from here: quick, but gathering and losing speed instead of snapping. */
  private turnBy(d: number, quick: number, dt: number) {
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), a = Math.exp(-quick * h), pull = -d, w = this.spinning + quick * pull; // exact step of a critically damped spring
      const next = (pull + w * h) * a;
      this.spinning = (this.spinning - quick * w * h) * a;
      this.heading += next - pull;
      d = -next;
    }
  }

  private begin(asked: Move | 'attack', aim?: number, far?: number) {
    const m = asked === 'attack' ? this.style.chain[this.combo++ % this.style.chain.length] : asked, chained = this.move !== null, v = Math.hypot(this.vel.x, this.vel.z);
    this.legs = CLIPS[m].layered && v > 0.7 ? this.move ? this.legs : 0 : 1;
    this.blend(m === 'hit' ? 0.06 : chained ? 0.09 : 0.12, this.legs > 0.5);
    this.pivot = false;
    const { steer } = this, going = steer.lengthSq() > 0.01 ? Math.atan2(steer.x, steer.z) : v > 0.5 ? Math.atan2(this.vel.x, this.vel.z) : this.heading;
    this.aim = null; this.lunge = 0;
    let prey: Fighter | null = null, dist: number | undefined; // whom it goes for, for the class's own moves
    if (m === 'roll') this.heading = aim ?? going;
    else if (ATTACKS[m]) {
      const A = ATTACKS[m], exact = A.placed && aim !== undefined && far !== undefined, target = A.turns === false || exact ? null : this.pick(aim, going, A.range ?? 4, A.aimed);
      const x = target ? target.pos.x - this.pos.x : 0, z = target ? target.pos.z - this.pos.z : 0, d = Math.hypot(x, z);
      if (target) { prey = target; dist = d; }
      if (A.turns !== false) this.aim = target ? Math.atan2(x, z) : aim ?? going;
      if (m === 'star') { const way = this.aim!, d = far ?? STAR.ahead; this.starAt = target ? { x: target.pos.x, z: target.pos.z } : { x: this.pos.x + Math.sin(way) * d, z: this.pos.z + Math.cos(way) * d }; }
      if (m === 'leap') this.lunge = Math.min(LEAP.max, Math.max(LEAP.min, target ? d - 0.6 : far ?? 4)) - LEAP.own;
      else if (target && A.step) this.lunge = Math.min(A.step, Math.max(0, d - target.radius - A.reach * 0.6));
    }
    this.slipped = false;
    this.move = m; this.moveT = 0; this.traveled = 0; this.queued = null;
    const second = this.gratis(m), rested = this.again[m] ?? 0; // such a use belongs to the one before, and was paid with it
    this.energy.spend(m, second || this.heart.begin(m));
    this.again[m] = second ? Math.max(rested, this.clock + this.wait(m)) : Math.max(rested, this.clock) + this.wait(m);
    this.play.begin(m);
    const tone = this.play.show.edge(m), look = TRAILS[this.style.trail];
    this.trail.restyle(tone ? { ...look, edge: tone } : look);
    this.craft?.begin?.(m, this.aim ?? aim, far ?? dist, prey);
    if (m === 'guard') this.guard.begin();
    this.forms.tried(m);
    this.alertFor = m === 'roll' ? this.alertFor : 4.5;
    this.combat.tell('act', { hero: this, move: m });
    if (m === 'rise' && this.health.dead) { this.health.heal(this.health.max); this.again = {}; this.combat.tell('revive', this); }
  }

  private slide(dx: number, dz: number) {
    if (this.ghost) { this.pos.x += dx; this.pos.z += dz; return; }
    const bodies = [];
    if (this.move !== 'roll' && !this.airborne) for (const f of this.combat.fighters) if (f.side === 'enemy' && !f.health.dead) bodies.push({ x: f.pos.x, z: f.pos.z, r: f.radius });
    glide(this.pos, dx, dz, this.radius, bodies);
  }

  private get airborne() { return this.move === 'leap' && this.moveT > AIRBORNE[0] && this.moveT < AIRBORNE[1]; }

  hurt(hit: Hit) {
    this.hurtAt = this.clock;
    this.struck.value = (hit.power > 1.4 ? 0.8 : 0.55) * (settings.calm ? 0.4 : 1); // seen on every blow, also when it does not break the swing
    if (hit.fatal) { this.shove.copy(hit.shove); this.begin('fall'); return; }
    if (this.heart.steady) return;
    if (this.airborne || (this.move && ATTACKS[this.move]?.firm && this.moveT < CLIPS[this.move].strikes![0])) return;
    // light blows do not break an attack, and a crowd cannot keep him reeling
    const heavy = hit.power > 1.4;
    if (this.clock - this.flinchAt < (heavy ? 0.6 : 1.2) || (!heavy && this.move)) return;
    this.flinchAt = this.clock;
    this.shove.copy(hit.shove);
    this.begin('hit');
  }

  /** Lands the blow of the current attack on everything it covers. */
  private land(move: Move, t: number) {
    const { now } = this.stats;
    if (!ATTACKS[move] || this.craft?.land?.(move, t)) return;
    if (move === 'star') { this.combat.tell('swing', { hero: this, move, at: this.star.call(this.starAt.x, this.starAt.z, t), heading: this.heading }); return; }
    if (move === 'watchfire') { this.combat.tell('swing', { hero: this, move, at: this.pos.clone(), heading: this.heading }); this.watch.plant(); return; }
    const A = this.play.shape(move);
    const at = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(A.ahead).add(this.pos);
    this.combat.tell('swing', { hero: this, move, at, heading: this.heading });
    if (move === 'pierce') { // a streak drawn over the blade, on past its point
      const { base, tip } = this.blade(new THREE.Vector3(), new THREE.Vector3()), along = tip.clone().sub(base).normalize();
      this.combat.fx.thrust(tip.clone().addScaledVector(along, -2.3), tip.clone().addScaledVector(along, 0.9), this.pos.y);
    }
    if (move === 'wave') { this.play.send(this.waves, now.reach); return; }
    this.play.struck(move, A.reach * now.reach);
    for (const side of ['enemy', 'prop'] as const) for (const target of this.combat.within(side, at, A.reach * now.reach, this.heading, A.arc)) this.cut(move, target, A);
  }

  /** One blow of a move on one target, with everything gear adds. */
  cut(move: Move, target: Fighter, A: Attack, origin?: THREE.Vector3) {
    const { now } = this.stats, crit = Math.random() < now.critChance, to = target.pos.clone().sub(origin ?? this.pos).setY(0).normalize();
    const dir = A.across ? new THREE.Vector3(to.z, 0, -to.x).multiplyScalar(A.across).addScaledVector(to, 0.55).setY(0.12) : to.setY(-0.5); // the way the edge travels
    this.combat.strike(target, { from: this, origin, kind: move, crit, dir, echo: move === 'roll', /* a dodge is not an attack, so gear does not answer to it */ damage: now.damage * A.damage * (0.9 + Math.random() * 0.2) * (crit ? now.critDamage : 1), push: A.push, power: A.power, quiet: A.quiet });
  }

  /** `want` is the desired direction of travel (length up to 1). `face` optionally points the hero elsewhere, for aiming while moving or standing. */
  update(dt: number, t: number, want: THREE.Vector3, face?: number) {
    // --- moves
    let M = this.move ? CLIPS[this.move] : null;
    this.clock += dt;
    this.struck.value = Math.max(0, this.struck.value - dt * 4.5);
    this.steer.copy(want);
    this.energy.update(dt, this.alertFor > 0 || this.clock - this.hurtAt < 5);
    if (this.clock - this.hurtAt > 6 && !this.down) this.health.heal(this.health.max * 0.04 * dt); // out of danger, he slowly mends
    let was = this.moveT; // strikes fall between this and the new time
    if (M) this.moveT += dt * (TEMPO[this.move!] ?? 1) * (ATTACKS[this.move!] ? this.stats.now.attackSpeed : 1);
    if (this.move === 'guard' && this.guard.holds(this.moveT, dt)) this.moveT = was;
    const back = this.play.rewind(this.move, this.moveT);
    if (back) { // round again: the pose is the same, one turn earlier
      this.moveT -= back;
      was = FormPlay.from - 1e-3;
      this.traveled = sample(M!, this.moveT, this.b)[AT.travel];
      this.last[AT.spin] -= Math.PI * 2;
    }
    if (this.queued && this.queued.move !== 'attack' && !this.affords(this.queued.move)) this.queued = null; // the energy went elsewhere since it was asked for
    const Q = this.queued, cut = Q?.move === 'roll' && M && !M.hold && !this.airborne && this.move !== 'roll' && this.move !== 'rise'; // a dodge breaks off anything but a leap
    const early = this.move === 'roll' ? OUT : M?.free ?? 0, open = !M || cut || this.moveT >= early;
    if (Q && open && (Q.move === 'attack' || this.left(Q.move) <= 0)) { this.begin(Q.move, Q.aim, Q.far); M = CLIPS[this.move!]; was = 0; }
    else if (M && !M.hold && (this.moveT >= M.length || (this.moveT > early && want.lengthSq() > 0.1))) { this.comboUntil = t + 0.45; if (this.move === 'roll') this.runOut(want); this.blend(want.lengthSq() > 0.1 ? 0.2 : 0.3); this.move = this.aim = M = null; this.feet.mode = null; }
    if (!M && !this.queued && t > this.comboUntil) this.combo = 0;

    // --- travel
    const kept = M ? ATTACKS[this.move!]?.pace : 1; // share of his speed a move leaves him
    const rooted = !M ? 1 : M.layered ? kept ?? 0.85 : this.moveT < (M.impact ?? M.strikes?.at(-1) ?? 0) ? kept ?? 0 : 0;
    const pace = SPEED * (this.move === 'whirl' ? this.play.pace : this.move === 'guard' && this.guard.up ? this.guard.pace : (this.move && this.craft?.pace?.(this.move)) ?? rooted) * this.stats.now.moveSpeed;
    const grip = M ? 11 : want.lengthSq() > 0.01 ? GAIN : BRAKE;
    this.vel.x = damp(this.vel.x, want.x * pace, grip, dt);
    this.vel.z = damp(this.vel.z, want.z * pace, grip, dt);
    const { x: x0, z: z0 } = this.pos;
    this.slide((this.vel.x + this.shove.x) * dt, (this.vel.z + this.shove.z) * dt);
    const pushing = Math.hypot(this.vel.x + this.shove.x, this.vel.z + this.shove.z), v = Math.hypot(this.vel.x, this.vel.z);
    if (dt > 0) this.free = damp(this.free, pushing > 0.3 ? Math.min(1, Math.hypot(this.pos.x - x0, this.pos.z - z0) / (pushing * dt)) : 1, 18, dt); // against a wall his legs slow down too
    this.shove.multiplyScalar(Math.exp(-9 * dt));
    if (this.aim !== null) { // an attack turns the hero at once
      const d = wrap(this.aim - this.heading);
      this.turnBy(d, 46, dt);
      this.turn = damp(this.turn, 0, 8, dt);
    } else if ((v > 0.4 || face !== undefined) && rooted) {
      const d = wrap((face ?? Math.atan2(this.vel.x, this.vel.z)) - this.heading);
      this.turnBy(d, v > 0.4 ? 28 : 20, dt);
      this.turn = damp(this.turn, v > 0.4 ? d : 0, 8, dt);
    } else { this.turn = damp(this.turn, 0, 8, dt); this.spinning = 0; }

    // --- base pose: stance blended with the gait
    const gait = v * this.free;
    this.stepping = this.feet.mode === 'stand' ? 1.2 : damp(this.stepping, gait, gait > this.stepping ? 9 : 16, dt);
    const base = this.a, dir = wrap(Math.atan2(this.vel.x, this.vel.z) - this.heading), sx = v > 0.05 ? Math.sin(dir) : 0, sz = v > 0.05 ? Math.cos(dir) : 1;
    const mx = this.across = damp(this.across, sx, this.feet.mode === 'walk' ? 22 : 99, dt), mz = this.along = damp(this.along, sz, this.feet.mode === 'walk' ? 22 : 99, dt); // steps swing round to a new direction
    this.phase = (this.phase + (gait * dt) / SCALE / strideLength(this.stepping, Math.abs(mx))) % 1;
    this.alertFor = Math.max(0, this.alertFor - dt);
    this.alert = damp(this.alert, this.alertFor > 0 ? 1 : 0, this.alertFor > 0 ? 14 : 4, dt);
    const asked = want.lengthSq() > 0.01, onward = asked ? (this.vel.x * want.x + this.vel.z * want.z) / want.length() : v, { feet } = this;
    if (!M && feet.mode !== 'stand' && (!asked || (v > 2.2 && onward < -0.3 * v))) { if (feet.mode) this.blend(0.3); feet.take(this.fresh ? mix(this.b, this.style.rest, this.style.guard, this.alert) : this.out, this.pos, this.heading); this.pivot = asked; }
    const off = !M && asked && feet.mode !== 'walk' && !(this.pivot && onward < 1.6);
    if (off) {
      if (feet.mode === 'stand') { this.phase = feet.behind(want.x, want.z) ? 0.12 : 0.62; this.blend(0.17); } // the foot behind swings first
      else { const o = this.out; this.phase = (o[AT.footL] - o[AT.footR]) * mx + (o[AT.footL + 2] - o[AT.footR + 2]) * mz > 0 ? 0.06 : 0.56; } // out of a move, on the foot in front
      this.pivot = false;
    }
    this.onward = damp(this.onward, mz, 14, dt);
    const planted = feet.mode === 'stand' && !off && !M, go = ease(0.15, 1.3, gait), jog = ease(1.2, 3.6, gait);
    this.carry = damp(this.carry, go * (planted && !this.pivot ? 0 : 1), v > 1 && !planted ? 13 : 6.5, dt);
    mix(base, this.style.rest, this.style.guard, this.alert);
    this.breathe(base, t, 1 - go);
    if (go > 0 || this.carry > 0.01) {
      const stance = base.slice(), { carry } = this;
      mix(base, base, this.style.run, planted ? carry : Math.min(carry, 0.2 + jog));
      for (let i = 0; i < AT.spine; i++) base[i] = stance[i];
      if (!planted) stepLegs(base, this.phase, this.stepping, mx, mz, go);
      swingArms(base, this.phase, planted ? 4 : gait, this.onward, carry);
      base[AT.hipR + 2] += this.turn * 0.24 * jog;
      base[AT.spine + 1] += this.turn * 0.3 * go;
      base[AT.head + 1] += this.turn * 0.5 * go;
    }
    this.sway.update(base, dt, this.vel, this.heading, M ? (M.layered ? 0.5 : 0) : 1);
    if (planted) feet.update(base, dt, this.pos, this.heading, this.coast.copy(this.vel).multiplyScalar(this.pivot ? 0 : 1 / BRAKE));
    else {
      if (off) feet.go(this.out, base, this.heading);
      if (feet.mode === 'walk') feet.walk(base, dt, this.phase, standing(this.stepping), this.pos, this.heading);
    }

    // --- layer the move over it
    const out = this.out;
    let trail = 0;
    if (M) {
      const p = sample(M, this.moveT, this.b);
      this.legs = damp(this.legs, M.layered && v > 0.7 ? 0 : 1, 14, dt);
      const step = (this.play.turning ? 0 : p[AT.travel] - this.traveled) * SCALE * (M.layered ? this.legs : 1);
      this.traveled = p[AT.travel];
      p[AT.footL + 2] -= this.traveled; p[AT.footR + 2] -= this.traveled;
      p[AT.travel] = 0;
      let extra = 0;
      if (this.lunge > 0) {
        const [a, b] = this.move === 'leap' ? AIRBORNE : [0, M.strikes?.[0] ?? 0.2], left = b - was;
        if (this.moveT > a && left > 0) { extra = Math.min(1, (this.moveT - Math.max(a, was)) / Math.max(1e-3, b - Math.max(a, was))) * this.lunge; this.lunge -= extra; }
      }
      const speed = this.move === 'roll' ? this.rollSpeed(want) * dt : step + extra;
      this.slide(Math.sin(this.heading) * speed, Math.cos(this.heading) * speed);
      // when the legs keep running, the hip turn of the swing moves into the waist
      p[AT.spine + 1] += (p[AT.hipR + 1] - base[AT.hipR + 1]) * (1 - this.legs) * 0.8;
      mix(out, base, p, 1, this.legs);
      trail = p[AT.trail];
      if (M.impact && this.moveT >= M.impact && was < M.impact) {
        const at = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(1.75).add(this.pos);
        at.y = Hero.floor(at.x, at.z);
        if (this.move === 'leap') { const { size, tone } = this.play.landed(at, t); this.combat.fx.slam(at, 1.15 * size, tone); }
        else this.combat.fx.slam(at, 0.85 * (ATTACKS[this.move!]?.crack ?? 1));
      }
    } else { this.legs = 1; out.set(base); }

    if (this.fresh) this.join.stop();
    this.join.apply(out, dt);
    if (dt > 0 && !this.fresh) for (let i = 0; i < SIZE; i++) this.rate[i] = (out[i] - this.last[i]) / dt;

    this.pos.y = damp(this.pos.y, Hero.floor(this.pos.x, this.pos.z), 16, dt);
    this.swing = Math.min(1, Math.max(0, trail));
    if (this.staged) { if (LEFTY) mirror(this.out); this.staged(this.out); if (LEFTY) mirror(this.out); } // scenes are written for the right hand
    this.settle(dt, t, trail);
    this.sweep(dt, t);
    this.play.update(dt, t);
    this.guard.update(dt);
    this.star.update(dt, t);
    this.watch.update(dt);
    this.touches.update(dt);
    this.heart.update(dt);
    this.signs.update(dt, this.down ? null : this.heart.signs);
    this.meetings.update(dt);
    this.craft?.update(dt, t);
    for (const s of M?.strikes ?? []) if (this.moveT >= s && was < s) {
      this.land(this.move!, t);
    }
  }

  /** A dodge is quick at first, then slows to a walk, or to a run when he is asked to go on the same way. */
  private rollSpeed(want: THREE.Vector3) {
    const on = Math.max(0, want.x * Math.sin(this.heading) + want.z * Math.cos(this.heading));
    return Math.max(9.6 * ease(0, 0.07, this.moveT) * (1 - 0.85 * ease(0.34, 0.6, this.moveT)), SPEED * this.stats.now.moveSpeed * on * ease(0.1, 0.3, this.moveT));
  }

  /** Comes out of a dodge already running instead of starting again from nothing. */
  private runOut(want: THREE.Vector3) {
    this.vel.set(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(Math.min(this.rollSpeed(want), SPEED * this.stats.now.moveSpeed));
    this.sway.follow(this.vel);
    this.stepping = this.vel.length();
  }

  private breathe(p: Pose, t: number, w: number) {
    const br = Math.sin(t * 1.9), sway = Math.sin(t * 0.55), glance = ease(0.55, 0.8, Math.sin(t * 0.43 + 0.6)) - ease(0.6, 0.85, Math.sin(t * 0.31 + 3.9));
    const heft = Math.pow(Math.max(0, Math.sin(t * 0.37 + 2)), 24) * (1 - this.alert); // now and then he settles the blade on his shoulder
    p[AT.hip + 1] += w * (-0.006 * br - 0.02 * heft); p[AT.hip] += w * 0.014 * sway; p[AT.hipR + 2] += w * 0.018 * sway;
    p[AT.spine] += w * (-0.022 * br); p[AT.spine + 2] -= w * 0.02 * sway;
    p[AT.head] += w * (0.012 * br + 0.05 * Math.abs(glance)); p[AT.head + 1] += w * glance * 0.6 * (1 - this.alert * 0.6);
    p[AT.grip + 1] += w * (0.010 * br + 0.075 * heft); p[AT.blade + 1] += w * 0.12 * heft;
    p[AT.free + 1] += w * 0.008 * br; p[AT.free] += w * 0.012 * br; p[AT.free + 2] += w * 0.03 * sway;
  }

  /** Moves the waves of embers and burns what they cross. */
  private sweep(dt: number, t: number) {
    const A = this.play.shape('wave');
    for (const w of this.waves.update(dt, this.pos)) {
      this.fire.shed(4, 260, dt, t, w.at, 0.7, w.drift);
      for (const side of ['enemy', 'prop'] as const) for (const f of this.combat.within(side, w.at, 1.15)) if (!w.met.has(f)) { w.met.add(f); this.cut('wave', f, A); }
    }
  }

  /** Solves the skeleton and lets cloth, hood tail and trail catch up. */
  private settle(dt: number, t: number, trail: number) {
    const { rig } = this, floor = this.pos.y;
    // a swing covers a wide arc in one frame, so the ribbon is traced through in-between poses
    if ((trail > 0.02 || this.lastTrail > 0.02) && !this.fresh && dt > 0) for (let k = 1; k < 4; k++) {
      const u = k / 4;
      rig.solve(mix(this.b, this.last, this.out, u), this.lastAt.lerp(this.pos, 1 / (5 - k)), this.lastTurn + wrap(this.heading - this.lastTurn) * u);
      this.trace(t - dt * (1 - u), this.lastTrail + (trail - this.lastTrail) * u);
    }
    rig.solve(this.out, this.pos, this.heading);
    this.trace(t, trail);
    this.last.set(this.out); this.lastAt.copy(this.pos); this.lastTurn = this.heading; this.lastTrail = trail;
    rig.finish(this.fresh ? 0 : dt, this.fresh, floor);
    for (const c of Object.values(this.solids)) { rig.point(c.from[0], c.a, c.from[1], c.from[2], c.from[3]); rig.point(c.to[0], c.b, c.to[1], c.to[2], c.to[3]); }
    if (this.lap) { const { shinL: l, shinR: r } = this.solids; this.lap.a.lerpVectors(l.a, r.a, 0.5); this.lap.b.lerpVectors(l.b, r.b, 0.5); }
    const n = Math.min(6, Math.max(1, Math.round(dt / STEP)));
    this.worn.update(dt, this.fresh, floor);
    for (const { cloth: c, bone: name } of this.worn.sheets) {
      const bone = rig.joints[name].bone.matrixWorld;
      if (this.fresh || c.new) { c.reset(); for (let k = 0; k < 60; k++) c.step(STEP, t, bone, floor); }
      else for (let k = 0; k < n; k++) c.step(dt / n, t - dt + ((k + 1) * dt) / n, bone, floor);
      c.skin();
    }
    this.trail.update(t);
    this.burn(dt, t);
    this.fresh = false;
  }

  /** World position of the blade just above the guard, and of its point, for the current pose. */
  blade(base: THREE.Vector3, tip: THREE.Vector3) {
    base.set(0, 0.33, 0).applyMatrix4(this.sword.matrix);
    tip.set(0, 1.66, 0).applyMatrix4(this.sword.matrix);
    return { base, tip };
  }

  /** World position of a point on what he holds, measured from the hand: y runs along it. */
  held(out: THREE.Vector3, x: number, y: number, z: number) { return out.set(x, y, z).applyMatrix4(this.sword.matrix); }

  /** He was carried somewhere at once: cloth, feet and pose start anew there instead of being dragged along. */
  anew() { this.fresh = true; this.feet.mode = null; this.trail.clear(); }

  private trace(t: number, strength: number) {
    const m = this.sword.matrix.compose(this.rig.swordPos, this.rig.swordQ, new THREE.Vector3(1, 1, 1)).premultiply(this.rig.world);
    this.sword.matrixWorldNeedsUpdate = true;
    this.trail.add(t, new THREE.Vector3(0, 0.33, 0).applyMatrix4(m), new THREE.Vector3(0, 1.66, 0).applyMatrix4(m), strength);
  }

  /** A few sparks while calm; in a fight the hood, shoulders and blade shed embers. */
  private burn(dt: number, t: number) {
    const heat = Math.min(1, this.alert * 0.65 + this.swing * 0.6), p = new THREE.Vector3(), drift = this.vel.clone().multiplyScalar(0.25), hot = this.alert;
    const { fire, rig } = this;
    const lids = this.lids * (this.staged ? 1 : Math.max(blink(t), hot)); // no blinking in a fight, and in a scene only when it says so
    if (!this.face) this.eyes.set(lids, this.gaze.x, this.gaze.y, this.gentle, this.gentle && Math.asin(THREE.MathUtils.clamp(-p.setFromMatrixColumn(rig.joints.head.bone.matrixWorld, 2).normalize().y, 0, 1)));
    for (const i of [0, 1]) { const e = this.eyes.at(i, p); fire.setEye(i, rig.point('head', p, e.x, e.y, e.z)); }
    fire.update(heat, this.life * (this.face ? 0.12 : 1), lids);
    U.uLife.value = this.life;
    fire.shed(0, (4 + 44 * hot) * this.life, dt, t, rig.point('head', p, 0, 0.2, 0.05), 0.17, drift);
    fire.shed(1, 24 * hot, dt, t, rig.point('padL', p, 0.05, 0.12, 0), 0.13, drift);
    fire.shed(2, 24 * hot, dt, t, rig.point('padR', p, -0.05, 0.12, 0), 0.13, drift);
    fire.shed(3, 110 * this.swing, dt, t, p.set(0, 0.9 + 0.6 * Math.sin(t * 37), 0).applyMatrix4(this.sword.matrix), 0.12, drift);
  }
}
