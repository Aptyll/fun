import * as THREE from 'three';
import { Gusts } from '../../enemies/gusts';
import type { Hit, Prey } from '../../game/combat';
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
import { CrabBody } from './body';
import { type Devil, Devils } from './devils';
import { AT, blank, BLOW, type ClipName, CLIPS, GUARD, MOORED, SLEEP } from './poses';
import { type Post, Posts } from './posts';
import { meeting, parting } from '../story/harbour';
import { ARMOUR, CAUGHT, DAMAGE, HEALTH, LINES, MERCY, type MoveName, NAME, PARTS, PLACE, PLAN, REWARD } from './tuning';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = Math.random, UP = V(0, 1, 0);
const { arena, home, rested } = PLACE, SAND = new THREE.Color(0.86, 0.62, 0.38);
type State = 'asleep' | 'meet' | 'wake' | 'ready' | 'move' | 'shift' | 'leave' | 'calm';

/** Freed once, it stays moored for good: saved with the other finds. */
const FREED = 'boss/harbour';
/** Metres from the anchor's ring to its foot. */
const SHANK = 1.4;
/** Height of a grown whirlwind's reach round its middle, in metres. */
const DEVIL = { r: 0.85, life: 6.6, again: 1 };

/** Boss of Golden Reach: the machine that moored the sky-ship. Tuning is in tuning.ts, poses in poses.ts, its body in body.ts, the mooring posts in posts.ts. */
export class Harbourmaster extends Boss<ClipName> {
  readonly kind = 'harbour'; readonly radius = 1.45; readonly height = 3.2; readonly surface = 'metal' as const;
  readonly pos = V(home.x, 0, home.z);
  readonly health = new Health(HEALTH);
  heading = home.heading;
  state: State = 'asleep';
  protected readonly clips = CLIPS; protected readonly ring = arena; protected readonly parts = PARTS; protected readonly travelAt = AT.travel;
  protected bar = new BossBar(NAME, this.health, PARTS, this.balance);
  protected pose: Pose = SLEEP.slice(); protected from: Pose = SLEEP.slice(); protected want: Pose = blank();
  readonly posts: Posts;
  /** Whirlwinds on the loose. */
  devils: Devil[] = [];
  private glow: PropGlow; private air: Devils; private gusts: Gusts; private drifts: Light[];
  private eyes: Light; private spill: Light;
  /** Moves the anchor while it is off the boom. Returns true when it is done. */
  private carry: (() => boolean) | null = null;
  private dash: { from: THREE.Vector3; to: THREE.Vector3; t: number; seconds: number; soft?: boolean } | null = null;
  private calling = false; private sinceGale = 0; private throws = 0;
  private rest = 0; private closing = 0; private hugged = 0; private away = 0; private lastMove = ''; private again = 0; private flank = 1; private sideFor = 0;
  private shake = 0; private wary = false; private gone = false; private walking = false; private settled = false; private marvelled = false; private told = false;
  /** Throws its rewards. The scene of its freeing keeps them back until it is over, so their light does not cover it. */
  give: (() => void) | null = null;
  readonly scenes = { meet: () => meeting(this), free: () => parting(this) };
  private bodyBlock = { x: 0, z: 0, r: 1.7 };

  private constructor(s: Stage, private body: CrabBody, posts: Awaited<ReturnType<typeof kit>>) {
    super(s);
    s.scene.add(body.mesh, body.chain);
    this.glow = new PropGlow(s.pipe);
    this.air = new Devils(s.pipe);
    this.gusts = new Gusts(s.pipe, this.air.mesh);
    s.glow.add(this.glow.mesh, this.air.mesh);
    this.posts = new Posts(posts, this.glow, s.scene);
    this.eyes = this.glow.add(Shine.Halo, V(), body.glow.tint, 1.5);
    this.spill = this.glow.add(Shine.Pool, V(), body.glow.tint, 4.6);
    this.drifts = Array.from({ length: 8 }, () => this.glow.add(Shine.Pool, V(), PINK, 1.35));
    body.onStep = (at) => { s.fx.billow(at, 0.5, 3); if (this.near(at) < 7) s.fx.jolt(V(0, -0.2, 0)); this.tell('blow', 'step', at); };
    this.pos.y = floorAt(this.pos.x, this.pos.z);
    body.plant(this.pos, this.heading);
    body.solve(this.pose, this.pos, this.heading, 0, 0);
    if (found.has(FREED)) this.stand(); else s.fight.add(this);
  }

  /** Downloads the machine and puts it at its post. */
  static async arrive(stage: Stage) {
    const look = { hero: true, rim: 0.4, color: 'diffuseColor.rgb *= 1.0 - 0.9*texture2D(emissiveMap, vEmissiveMapUv).r;' }; // the light's own colour only, no white paint under it
    const [k, still, j] = await Promise.all([kit('harbourmaster', look), kit('harbourmaster', look), fetch(url('models/harbourmaster.json')).then((r) => r.json() as Promise<Joints>)]);
    return new Harbourmaster(stage, new CrabBody(k, j, k.geo.link, still.mat), still);
  }

  // ------------------------------------------------------------ as a fighter

  /** Its chain is stuck on a post, or its legs gave way: the moment to strike. */
  get open() { return this.helpless && this.state === 'move'; }
  protected get helpless() { return this.act?.name === 'caught' || this.act?.name === 'toppled'; }
  get armour() { return this.open ? ARMOUR.caught : ARMOUR.usual; }
  get safe() { return this.state === 'shift' || this.state === 'leave' || this.state === 'meet'; }
  get fighting() { return this.state !== 'asleep' && this.state !== 'meet' && this.state !== 'leave' && this.state !== 'calm'; }

  hurt(hit: Hit) {
    this.body.glow.flash = this.open ? 1 : 0.6;
    this.shake = Math.max(this.shake, 0.5);
    if (hit.fatal) return this.soften();
    if (this.state === 'asleep') return this.greet();
    if (this.part < PARTS.length && this.health.ratio <= PARTS[this.part]) return this.shift();
    if (hit.broke) this.topple();
  }

  private strike(kind: keyof typeof DAMAGE, push: number, power: number, who?: Prey) { return this.blow(kind, DAMAGE[kind], push, power, who); }

  // ------------------------------------------------------------ the anchor

  /** Puts the anchor's foot at `foot`, with its ring towards `axis`. */
  private lay(foot: THREE.Vector3, axis: THREE.Vector3) {
    axis.normalize();
    this.body.adrift = true;
    this.body.anchor.copy(foot).addScaledVector(axis, SHANK);
    this.body.tilt.setFromUnitVectors(UP, axis);
  }

  /** Flies from the boom to a place on the ground and bites there. */
  private fling(to: THREE.Vector3, seconds: number, landed?: () => void) {
    const { body } = this, from = body.tip, start = this.time, back = from.clone().sub(to).setY(0).normalize(), foot = V();
    body.sag = 0.1;
    this.carry = () => {
      const k = Math.min(1, (this.time - start) / seconds);
      foot.lerpVectors(from, to, k); foot.y += Math.sin(Math.PI * k) * 0.4;
      this.lay(foot, back.clone().multiplyScalar(1 - 0.25 * k).setY(0.15 + 0.6 * k));
      if (k === 1) landed?.();
      return k === 1;
    };
  }

  /** Reels the anchor back to the boom. */
  private recall(seconds = 0.4) {
    const { body } = this;
    if (!body.adrift) { this.carry = null; return; }
    const from = body.anchor.clone(), tilt = body.tilt.clone(), start = this.time;
    this.carry = () => {
      const k = Math.min(1, (this.time - start) / seconds), e = k * k * (3 - 2 * k);
      body.anchor.lerpVectors(from, body.tip, e).y += Math.sin(Math.PI * k) * 0.5;
      body.tilt.slerpQuaternions(tilt, new THREE.Quaternion().setFromAxisAngle(UP, this.heading), e);
      if (k === 1) body.adrift = false;
      return k === 1;
    };
  }

  // ------------------------------------------------------------ moves

  /**
   * Throws the anchor, then pulls itself along the chain. Twice sideways, then strike while it digs the anchor out.
   * A mooring post in the way catches the chain instead, and that holds it for a while.
   */
  private cast(quick = false) {
    const speed = PLAN[this.part].speed * (quick ? 1.12 : 1), size = { shape: 'lane' as const, length: 6, width: 1.5 }, w = this.warn(size, this.pos, BLOW.cast / speed);
    const to = V(); let post: Post | null = null, pulled: Telegraph | null = null;
    const aim = () => {
      const s = Math.sin(this.heading), c = Math.cos(this.heading), ox = this.pos.x - arena.x, oz = this.pos.z - arena.z, b = s * ox + c * oz, most = -b + Math.sqrt(Math.max(0, b * b - ox * ox - oz * oz + (arena.r - 0.7) ** 2)); // as far as its own ground goes
      size.length = Math.max(2.5, Math.min(most, THREE.MathUtils.clamp(this.near(this.pos, this.foe) + 1.4, 4.4, 11)));
      to.set(this.pos.x + s * size.length, 0, this.pos.z + c * size.length);
      post = this.posts.between(this.pos, to);
      if (post) size.length = Math.hypot(post.at.x - this.pos.x, post.at.z - this.pos.z); // behind a post nothing arrives
      to.y = floorAt(to.x, to.z);
      w.at.copy(this.pos); w.heading = this.heading;
    };
    if (!quick) this.throws = 1;
    this.play('cast', {
      speed, aim: 0.84, end: this.part === 2 && !quick ? 3.0 : 4.0, follow: () => { if (this.act!.t < 0.86) aim(); },
      cues: [
        [BLOW.cast - 0.18, () => this.fling(post ? post.at.clone().setY(post.at.y + 1.0) : to, 0.18 / speed)],
        [BLOW.cast, () => {
          for (const p of this.under(w, 0.15)) this.strike('cast', 7, 1.6, p);
          if (post) return this.snag(post);
          this.thud(to, 1.4, 1.2); this.tell('blow', 'cast', to);
        }],
        [1.6, () => {
          const x = to.x - this.pos.x, z = to.z - this.pos.z;
          pulled = this.warn({ shape: 'lane', length: Math.hypot(x, z), width: 2.7 }, this.pos, (BLOW.haul - 1.6) / speed, Math.atan2(x, z));
          this.body.sag = 0.02;
          this.tell('warn', 'haul');
        }],
        [2.28, () => {
          const d = to.clone().sub(this.pos).setY(0), far = Math.max(0, d.length() - 1.9);
          this.heading = Math.atan2(d.x, d.z);
          this.dash = { from: this.pos.clone(), to: this.pos.clone().addScaledVector(d.normalize(), far), t: 0, seconds: (BLOW.haul - 2.28) / speed };
        }],
        [BLOW.haul, () => {
          for (const p of this.under(pulled!, 0.15)) this.strike('haul', 11, 1.8, p);
          this.thud(this.at(0, 1.2), 2.6, 1.7); this.tell('blow', 'haul', this.pos);
        }],
        [this.part === 2 && !quick ? 2.75 : 3.6, () => { this.s.fx.billow(to, 1, 8); this.recall(0.35 / speed); }],
      ],
      then: () => { if (this.throws < PLAN[this.part].casts && !this.s.hero.down && this.state === 'ready') { this.throws++; this.state = 'move'; this.tell('warn', 'cast'); this.cast(true); } },
    }, quick ? 0.25 : 0.16);
  }

  /** Scuttles away sideways to where it has room to throw, if the hero is too close for that. */
  private scuttle() {
    const { hero } = this.s;
    let best: THREE.Vector3 | null = null, most = 5;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283, far = 4.5 + (i % 3) * 1.1, p = V(this.pos.x + Math.sin(a) * far, 0, this.pos.z + Math.cos(a) * far), way = this.near(p, this.foe) + rnd();
      if (Math.hypot(p.x - arena.x, p.z - arena.z) > arena.r - 1.3 || way < most || this.posts.between(this.pos, p, 2.1) || this.posts.standing.some((q) => Math.hypot(q.at.x - p.x, q.at.z - p.z) < 2.1)) continue;
      const x = p.x - this.pos.x, z = p.z - this.pos.z, along = THREE.MathUtils.clamp(((hero.pos.x - this.pos.x) * x + (hero.pos.z - this.pos.z) * z) / (x * x + z * z), 0, 1);
      if (Math.hypot(this.pos.x + x * along - hero.pos.x, this.pos.z + z * along - hero.pos.z) < Math.min(1.9, this.near(this.pos) - 0.05)) continue; // never over the hero
      best = p; most = way;
    }
    if (!best) return 0;
    this.dash = { from: this.pos.clone(), to: best, t: 0, seconds: 0.62, soft: true };
    this.tell('blow', 'scuttle', this.pos);
    return 0.66;
  }

  /** The chain wraps round a post and will not let go. */
  private snag(post: Post) {
    const { fx } = this.s, { body } = this;
    this.calmDown();
    this.vel.set(0, 0, 0); this.shake = 1;
    this.tell('blow', 'snag', post.at);
    if (!this.marvelled) { this.marvelled = true; this.speak(LINES.caught); }
    fx.impact(post.at.clone().setY(post.at.y + 1.1), { surface: 'wood', dir: V(0, 1, 0), power: 1.6, floor: post.at.y });
    fx.jolt(V(0, 1.4, 0));
    body.sag = 0;
    const away = post.at.clone().sub(this.pos).setY(0).normalize(), start = this.time;
    this.carry = () => { this.lay(post.at.clone().addScaledVector(away, 0.42).setY(post.at.y + 0.25 + 0.03 * Math.sin((this.time - start) * 24)), V(-away.x * 0.35, 1, -away.z * 0.35)); return false; };
    this.play('caught', { end: CAUGHT + 0.6, cues: [[CAUGHT, () => {
      if (this.posts.uproot(post, away.clone().negate())) { this.thud(post.at, 1.6, 1.3); this.tell('blow', 'uproot', post.at); }
      this.recall(0.5);
    }]] }, 0.08);
  }

  /** Swings the anchor round and round: first close is safe, then far, then close again. */
  private whirl() {
    const { turns, speed: v } = PLAN[this.part], speed = Math.min(1.1, v), beats = Array.from({ length: turns }, (_, i) => BLOW.whirl + i * BLOW.turn), { body } = this;
    let angle = this.heading + 1, last = this.time; const from = body.tip;
    const beat = (i: number): [number, () => void] => {
      const near = i % 2 === 1, lead = (i ? BLOW.turn : BLOW.whirl) / speed, start = i ? beats[i] - BLOW.turn : 0;
      return [start, () => {
        const w = this.warn(near ? { shape: 'circle', radius: 3.2 } : { shape: 'fan', radius: 6.8, arc: Math.PI, from: 2.9 }, this.pos, lead, 0);
        if (i) this.tell('warn', near ? 'reel' : 'whirl');
        this.after(lead, () => {
          if (this.act?.name !== 'whirl') return;
          for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283, r = near ? 2.4 : 5.2, p = V(this.pos.x + Math.sin(a) * r, 0, this.pos.z + Math.cos(a) * r); this.s.fx.billow(p.setY(floorAt(p.x, p.z)), 1.1, 5); }
          this.s.fx.jolt(V(1.4 * (near ? -1 : 1), -0.8, 0)); this.tell('blow', near ? 'reel' : 'whirl', this.pos);
          for (const p of this.under(w, 0.1)) this.strike(near ? 'reel' : 'whirl', near ? 9 : 7, 1.6, p);
        });
      }];
    };
    this.play('whirl', {
      speed, end: beats[turns - 1] + 0.75, cues: [...beats.map((_, i) => beat(i)), [beats[turns - 1] + 0.3, () => this.recall(0.4)]],
      then: undefined,
    });
    this.carry = () => { // round over its head, dropping to the ground for each blow
      const a = this.act; if (a?.name !== 'whirl') { this.recall(); return false; }
      const dt = this.time - last; last = this.time;
      angle += dt * (5 + 7 * Math.min(1, a.t / 1.1));
      const i = beats.reduce((n, b, k) => (Math.abs(b - a.t) < Math.abs(beats[n] - a.t) ? k : n), 0), k = Math.exp(-(((a.t - beats[i]) / 0.20) ** 2)), r = (2 + 2.4 * Math.min(1, a.t)) * (1 - k) + (i % 2 ? 2.4 : 5.2) * k, grown = Math.min(1, a.t / 0.35);
      const out = V(Math.sin(angle), 0, Math.cos(angle)), p = V(this.pos.x, this.pos.y + 3.7 * (1 - k) + 0.7 * k, this.pos.z).addScaledVector(out, r);
      p.lerpVectors(from, p, grown);
      this.lay(p, out.negate().setY(0.25)); body.sag = 0.05;
      return false;
    };
  }

  /** The pincer: quick, for whoever stands in front of it. */
  private pinch() {
    const speed = PLAN[this.part].speed, w = this.warn({ shape: 'fan', radius: 4.3, arc: 0.72 }, this.pos, BLOW.pinch / speed);
    this.play('pinch', {
      speed, aim: 0.6, follow: () => { w.at.copy(this.pos); w.heading = this.heading; },
      cues: [[BLOW.pinch, () => {
        const at = this.at(0.2, 2.9);
        this.s.fx.billow(at, 1.3, 9); this.s.fx.jolt(V(-1.2, 0, 0.6)); this.tell('blow', 'pinch', at);
        for (const p of this.under(w, 0.15)) this.strike('pinch', 8, 1.5, p);
      }]],
    });
  }

  /** Six feet at once, for whoever stays under it too long. */
  private stamp() {
    const speed = PLAN[this.part].speed, w = this.warn({ shape: 'circle', radius: 3.5 }, this.pos, BLOW.stamp / speed);
    this.play('stamp', { speed, cues: [[BLOW.stamp, () => {
      this.thud(this.at(0, 0), 3.4, 1.7); this.tell('blow', 'stamp', this.pos);
      for (const p of this.under(w, 0.15)) this.strike('stamp', 13, 1.5, p);
    }]] });
  }

  /** Both fans at full power, everywhere at once. Only the ground behind a mooring post is safe, and it shines gold. */
  private gale() {
    const { fx } = this.s, all = this.posts.lees(this.pos), lees = all.filter((l) => !all.some((o) => o !== l && o.far < l.far && Math.abs(wrap(o.heading - l.heading)) < o.half + l.half)), lead = BLOW.gale, open: Telegraph[] = [];
    this.sinceGale = 0;
    lees.forEach((l, i) => {
      const next = lees[(i + 1) % lees.length], gap = (lees.length === 1 ? Math.PI * 2 : (next.heading - l.heading + Math.PI * 2) % (Math.PI * 2)) - l.half - next.half;
      if (gap > 0.01) open.push(this.warn({ shape: 'fan', radius: 17, arc: gap / 2 }, this.pos, lead, wrap(l.heading + l.half + gap / 2)));
      open.push(this.warn({ shape: 'fan', radius: l.far - 0.5, arc: l.half }, this.pos, lead, l.heading));
    });
    for (const p of this.posts.standing) if (!lees.some((l) => l.post === p)) p.safe.copy(p.at).setY(p.at.y - 3); // out of sight: another post stands in front of it
    this.calling = true;
    this.after(lead, () => { this.calling = false; });
    this.play('gale', { cues: [
      ...[0.8, 1.3, 1.8, 2.2, 2.6].map((t): [number, () => void] => [t, () => { for (let k = 0; k < 6; k++) { const a = rnd() * 6.283, r = 4 + rnd() * 5, p = V(this.pos.x + Math.sin(a) * r, 0, this.pos.z + Math.cos(a) * r); fx.puff(p.setY(floorAt(p.x, p.z) + 0.3), V(-Math.sin(a) * r * 0.9, 0.5, -Math.cos(a) * r * 0.9), 0.8, 0.9, SAND); } }]),
      [lead, () => {
        this.tell('blow', 'gale', this.pos); fx.jolt(V(0, 0, 3));
        for (const wait of [0, 0.14, 0.3]) this.after(wait, () => { this.gusts.blow(this.pos.clone().setY(this.pos.y + 0.2), this.heading + wait * 7, 13, Math.PI); });
        for (let k = 0; k < 26; k++) { const a = rnd() * 6.283, r = 1.5 + rnd() * 3, p = V(this.pos.x + Math.sin(a) * r, 0, this.pos.z + Math.cos(a) * r); fx.puff(p.setY(floorAt(p.x, p.z) + 0.4), V(Math.sin(a) * 15, 0.7, Math.cos(a) * 15), 0.8, 1.5, SAND); }
        for (const p of this.prey) if (open.some((w) => w.covers(p.pos))) this.strike('gale', 15, 1.8, p);
      }],
    ] });
  }

  /** Lets whirlwinds loose. They wander outward in a slow curl while the fight goes on. */
  private spin() {
    const { devils: n } = PLAN[this.part], turn = rnd() < 0.5 ? 1 : -1;
    this.play('devils', { aim: 0, cues: [[BLOW.devils, () => {
      const a0 = rnd() * 6.283;
      this.tell('blow', 'devils', this.pos); this.s.fx.billow(this.at(0, 0), 2, 12);
      for (let i = 0; i < n; i++) this.devils.push({ at: this.pos.clone(), from: this.pos.clone(), angle: a0 + (i / n) * 6.283, turn, age: -0.05 * i, life: DEVIL.life + rnd() * 0.6, hit: new Map(), k: 0 });
    }]] });
  }

  private drift(dt: number) {
    const { fx } = this.s;
    this.devils = this.devils.filter((d) => {
      d.age += dt;
      if (d.age > d.life) return false;
      const a = d.angle + d.turn * 0.42 * d.age, r = 1.7 + 1.15 * Math.max(0, d.age);
      d.at.set(d.from.x + Math.sin(a) * r, 0, d.from.z + Math.cos(a) * r);
      if (Math.hypot(d.at.x - arena.x, d.at.z - arena.z) > arena.r + 0.4) d.life = Math.min(d.life, d.age + 0.5); // it breaks up at the edge
      d.at.y = floorAt(d.at.x, d.at.z);
      d.k = Math.max(0, Math.min(1, d.age / 0.7, (d.life - d.age) / 0.5));
      if (rnd() < dt * 5) fx.puff(d.at.clone().setY(d.at.y + 0.15), V(rnd() - 0.5, 0.5, rnd() - 0.5), 0.8, 0.7, SAND);
      if (d.k > 0.85) for (const p of this.prey) if (!p.down && this.near(d.at, p) < DEVIL.r && (d.hit.get(p) ?? 0) <= d.age && this.strike('devil', 5, 1.1, p)) d.hit.set(p, d.age + DEVIL.again);
      return true;
    });
    this.drifts.forEach((l, i) => { const d = this.devils[i]; l.power = d ? d.k * 1.5 : 0; if (d) l.at.copy(d.at).setY(d.at.y + 0.12); });
    this.air.update(this.devils);
  }

  // ------------------------------------------------------------ the course of the fight

  /** The hero has come close: the first time they meet, later it only wakes. */
  private greet() { if (!this.s.perform?.('boss/harbour/meet', this.scenes.meet())) this.wake(); }

  /** For the scene of the first meeting: it plays its part and nothing can hurt it. */
  meet() { this.state = 'meet'; this.play('meet'); }

  /** `met`: it is on its feet already and has said its piece. */
  wake(met = false) {
    const line = this.greeting(LINES);
    this.state = 'wake'; this.sinceGale = 0;
    this.tell('start');
    this.after(1.2, () => { this.bar.show(true); if (!met) this.bar.say(line, this.time); });
    this.play('wake', { cues: [[BLOW.land, () => { this.thud(this.at(0, 0), 3, 1.6); this.tell('blow', 'land', this.pos); }]], then: () => { this.state = 'ready'; this.rest = 0.3; } });
    if (met) { this.act!.t = 0.95; this.act!.end += 1.5; } // stands a moment longer, until the player has the hero back
  }

  /** The next part begins: part 2 with a gale, part 3 with whirlwinds. */
  private shift() {
    this.calmDown();
    this.part++;
    this.state = 'shift';
    this.vel.set(0, 0, 0);
    this.tell('phase');
    this.recall();
    this.after(0.4, () => this.bar.say(this.part === 1 ? LINES.phase2 : LINES.phase3, this.time));
    this.play('burst', {
      cues: [[BLOW.burst, () => {
        const { hero, fx } = this.s;
        this.thud(this.at(0, 0), 3.6, 1.8); this.shake = 1;
        this.gusts.blow(this.pos.clone().setY(this.pos.y + 0.2), this.heading, 7, Math.PI);
        for (const p of this.prey) if (this.near(this.pos, p) < 5) this.blow('gust', 0, 11, 1, p);
        hero.health.heal(MERCY);
        fx.stream(this.pos.clone().setY(this.pos.y + 2), hero.pos.clone().setY(hero.pos.y + 1.1), GOLD);
      }]],
      then: () => { this.begin(this.part === 1 ? 'gale' : 'devils'); },
    });
  }

  /** Its legs give way and the anchor comes home. */
  protected topple() {
    this.calmDown();
    this.vel.set(0, 0, 0); this.shake = 1; this.state = 'move';
    this.recall(0.5);
    this.s.fx.billow(this.at(0, 0), 2.2, 14);
    this.play('toppled', { end: this.balance.opens }, 0.08);
  }

  protected override calmDown() {
    super.calmDown();
    this.dash = null; this.calling = false;
  }

  /** Beaten. Pink turns to gold, it goes back to its mooring and lays the anchor down for good. */
  private soften() {
    const { fx, owe } = this.s;
    this.calmDown();
    for (const d of this.devils) d.life = Math.min(d.life, d.age + 0.5);
    this.state = 'calm';
    this.vel.set(0, 0, 0); this.shake = 1;
    this.tell('calm');
    this.recall();
    this.s.opened(this.kind);
    this.bar.show(false);
    this.play('soften', { then: () => { this.walking = true; } }, 0.1);
    this.after(1.0, () => { this.bar.say(LINES.calm, this.time, 3.6); for (const p of this.posts.standing) fx.burst(p.at.clone().setY(p.at.y + 1.5), GOLD, 0.6, p.at.y); });
    const drops: Rarity[] = ['legendary', 'rare', 'rare', 'magic', 'magic', 'common'];
    const throws = owe(drops, REWARD); // stored together with the victory, so closing the game now costs neither and gives neither twice
    found.add(FREED);
    this.give = () => { this.give = null; drops.forEach((_, i) => this.after(i * 0.16, () => {
      const a = 0.2 + i * 0.36, d = 2.6 + (i % 2) * 1.1, at = V(arena.x + Math.cos(a) * d, 0, arena.z + Math.sin(a) * d);
      throws[i](this.pos.clone().setY(this.pos.y + 2.2), at.setY(floorAt(at.x, at.z) + 0.05));
    })); };
    if (!this.s.perform?.('boss/harbour/free', this.scenes.free())) this.after(1.5, () => this.give?.());
  }

  /** The wick of the village lamp goes to the hero, as a small warm light. */
  handOver() {
    const { fx, hero } = this.s, to = hero.pos.clone().setY(hero.pos.y + 1.1);
    this.told = true;
    fx.stream(this.body.point('head', 0, 0, 0.6), to, GOLD);
    this.after(0.7, () => fx.burst(to, GOLD, 0.6, hero.pos.y));
  }

  private moor() {
    this.walking = false;
    this.pos.x = rested.x; this.pos.z = rested.z; this.heading = rested.heading; this.vel.set(0, 0, 0);
    this.play('settle', {
      cues: [[1.4, () => this.setDown(0.3)], [1.75, () => { this.s.fx.billow(this.body.anchor.clone().setY(this.pos.y), 1.2, 9); this.s.fx.jolt(V(0, -1, 0)); this.tell('blow', 'set', this.body.anchor.clone()); }]],
      then: () => { this.settled = true; this.block(); this.bar.say(LINES.end, this.time, 4); this.tell('end'); if (!this.told) this.after(4.5, () => this.bar.say(LINES.wick, this.time, 5)); },
    }, 0.6);
  }

  /** Lays the anchor flat on the sand in front of it. */
  private setDown(seconds: number) {
    const { body } = this, foot = this.at(-1.5, 3.1), from = body.anchor.clone(), tilt = body.tilt.clone(), start = this.time;
    foot.y += 0.32;
    const axis = this.at(-1.2, 1.9).setY(0).sub(foot.clone().setY(0)).normalize().setY(0.08);
    this.lay(foot, axis);
    const to = body.anchor.clone(), flat = body.tilt.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, 0.5));
    body.sag = 0.35;
    const put = (k: number) => { body.anchor.lerpVectors(from, to, k * k); body.tilt.slerpQuaternions(tilt, flat, k); };
    put(seconds ? 0 : 1);
    this.carry = () => { const k = seconds ? Math.min(1, (this.time - start) / seconds) : 1; put(k); return k === 1; };
  }

  private block() {
    Object.assign(this.bodyBlock, { x: this.pos.x, z: this.pos.z });
    if (!BLOCKERS.includes(this.bodyBlock)) BLOCKERS.push(this.bodyBlock);
  }

  /** Already freed on an earlier visit. */
  private stand() {
    this.state = 'calm'; this.settled = true;
    this.pos.set(rested.x, floorAt(rested.x, rested.z), rested.z); this.heading = rested.heading;
    this.pose.set(MOORED);
    this.body.glow.tint.copy(GOLD);
    this.body.plant(this.pos, this.heading);
    this.body.solve(this.pose, this.pos, this.heading, 0, 0);
    this.setDown(0);
    this.block();
    this.s.opened(this.kind);
  }

  /** The hero fell or walked off: it goes back to its post, whole again, and the posts stand once more. */
  leave() {
    if (!this.fighting) return;
    this.calmDown();
    this.recall();
    for (const d of this.devils) d.life = Math.min(d.life, d.age + 0.5);
    this.act = null; this.ease(0.4);
    this.state = 'leave';
    this.bar.show(false);
    this.health.heal(this.health.max);
    this.part = 0;
    this.posts.restore();
    this.tell('reset');
  }

  // ------------------------------------------------------------ choosing what to do

  private think(dt: number) {
    const { hero } = this.s, foe = this.quarry(), d = this.near(this.pos, foe), close = this.near(this.pos), off = this.turn(dt, foe.pos, 2.2), P = PLAN[this.part];
    this.rest -= dt; this.sideFor -= dt;
    this.hugged = close < 2.7 ? this.hugged + dt : Math.max(0, this.hugged - dt);
    if (hero.down) { this.walk(dt, null, 0); return; }
    // it goes sideways, like any crab, and turns back at the edge of its ground
    if (this.sideFor <= 0) { this.flank = rnd() < 0.5 ? 1 : -1; this.sideFor = 1.6 + rnd() * 2; }
    const x = (foe.pos.x - this.pos.x) / d, z = (foe.pos.z - this.pos.z) / d, in_ = d > 5.4 ? 1 : d > 4.2 ? 0.25 : 0;
    const to = V(this.pos.x + x * in_ + z * this.flank, 0, this.pos.z + z * in_ - x * this.flank);
    if (Math.hypot(this.pos.x - arena.x, this.pos.z - arena.z) > arena.r - 1.4 && this.sideFor > 0.4) { const ox = arena.x - this.pos.x, oz = arena.z - this.pos.z; this.flank = ox * z - oz * x > 0 ? 1 : -1; }
    this.walk(dt, to, (d < 3.2 ? 0.9 : 2.3) * P.speed);
    if (this.rest > 0) return;
    this.closing += dt;
    let pick: MoveName | null = null;
    if (this.sinceGale > P.gale) pick = 'gale';
    else if (this.hugged > 2.8) { pick = 'stamp'; this.hugged = 0; }
    else {
      const fits: Record<MoveName, boolean> = { cast: Math.abs(off) < 0.5, whirl: d < 7, pinch: d < 4.6 && Math.abs(off) < 0.6, devils: this.devils.length === 0, stamp: false, gale: false };
      const all = (Object.entries(P.moves) as [MoveName, number][]).filter(([m]) => fits[m] && !(m === this.lastMove && (this.again > 0 || m !== 'cast')));
      if (all.length && (d < 6 || this.closing > 0.4)) { let r = rnd() * all.reduce((n, [, w]) => n + w, 0); pick = all.find(([, w]) => (r -= w) <= 0)?.[0] ?? all[0][0]; }
    }
    if (pick) this.begin(pick);
  }

  /** Starts a move now. Also used by tools/boss.mjs to look at one move at a time. */
  begin(m: MoveName) {
    this.spent();
    this.again = m === this.lastMove ? this.again + 1 : 0;
    this.lastMove = m; this.closing = 0; this.vel.set(0, 0, 0);
    this.state = 'move';
    const wait = m === 'cast' && this.near(this.pos, this.foe) < 4.6 ? this.scuttle() : 0;
    if (wait) { this.after(wait, () => { if (this.state === 'move' && !this.act) { this.tell('warn', m); this.cast(); } }); return; }
    this.tell('warn', m);
    if (m === 'devils') this.spin(); else this[m]();
  }

  /** Where to head for `to` without running into a post: straight there, or past the side of the post in the way. */
  private round(to: { x: number; z: number }) {
    const x = to.x - this.pos.x, z = to.z - this.pos.z, len = Math.hypot(x, z) || 1;
    for (const { at } of this.posts.standing) {
      const px = at.x - this.pos.x, pz = at.z - this.pos.z, along = (px * x + pz * z) / len, side = (px * z - pz * x) / len;
      if (along < 0 || along > Math.min(len, 4) || Math.abs(side) > 2.2) continue;
      const s = (side > 0 ? -1 : 1) * 2.6;
      return { x: at.x + (z / len) * s, z: at.z - (x / len) * s };
    }
    return to;
  }

  /** Keeps its legs clear of the posts. */
  protected override shiftBy(x: number, z: number) {
    super.shiftBy(x, z);
    if (this.dash) return;
    for (const p of this.posts?.standing ?? []) {
      const dx = this.pos.x - p.at.x, dz = this.pos.z - p.at.z, d = Math.hypot(dx, dz);
      if (d < 2.1 && d > 0.01) { this.pos.x += (dx / d) * Math.min(0.08, 2.1 - d); this.pos.z += (dz / d) * Math.min(0.08, 2.1 - d); }
    }
  }

  update(dt: number, t: number) {
    if (this.gone) return;
    const { hero, fx } = this.s, { body } = this, far = this.near(this.pos);
    this.time = t;
    body.mesh.visible = body.chain.visible = this.glow.mesh.visible = far < 38;
    if (far > 42 && this.state === 'asleep') return;
    this.runLater(t);

    if (this.state === 'asleep') {
      if (far > PLACE.wake + 2) this.wary = false;
      if (!this.wary && far < PLACE.wake && !hero.down) this.greet();
    } else if (this.state === 'ready') this.think(dt);
    else if (this.state === 'leave' || this.walking) {
      const to = this.walking ? rested : home;
      if (Math.hypot(this.pos.x - to.x, this.pos.z - to.z) > 0.25) { const by = this.round(to); this.walk(dt, by, 2.6); this.turn(dt, by, 2.4); }
      else {
        this.vel.set(0, 0, 0);
        const d = wrap(to.heading - this.heading);
        this.heading += THREE.MathUtils.clamp(d, -1.8 * dt, 1.8 * dt);
        if (Math.abs(d) < 0.03) { if (this.walking) this.moor(); else { this.state = 'asleep'; this.wary = true; this.ease(1.2); } }
      }
    }
    if (this.fighting) {
      this.away = Math.hypot(hero.pos.x - arena.x, hero.pos.z - arena.z) > PLACE.leash || hero.health.dead ? this.away + dt : 0;
      this.remark(LINES.fell);
      if (this.away > 1.2) this.leave();
    }
    this.sinceGale += dt;
    if (this.live.length) this.live = this.live.filter((w) => w.progress < 1);
    if (this.dash) { // along its own chain
      const D = this.dash; D.t += dt;
      const k = Math.min(1, D.t / D.seconds), e = D.soft ? k * k * (3 - 2 * k) : k * k;
      if (D.soft) this.turn(dt, this.foe.pos, 5);
      this.vel.subVectors(D.to, D.from).multiplyScalar(k < 1 ? 1 / D.seconds : 0);
      this.pos.x = D.from.x + (D.to.x - D.from.x) * e; this.pos.z = D.from.z + (D.to.z - D.from.z) * e;
      if (rnd() < dt * 40) fx.billow(this.at(rnd() - 0.5, -1), 0.9, 4);
      if (k === 1) { this.dash = null; this.vel.set(0, 0, 0); }
    }
    this.drift(dt);
    if (this.state === 'calm' && !this.settled) this.nudge(dt);

    // --- pose
    const { want } = this;
    if (this.act) {
      const a = this.advance(dt, this.act);
      if (a) {
        if (this.state !== 'calm') { this.ease(0.4); this.state = 'ready'; this.rest = PLAN[this.part].rest * (0.8 + rnd() * 0.4); }
        a.then?.();
      }
    } else want.set(this.state === 'asleep' ? SLEEP : this.state === 'calm' && this.settled ? MOORED : GUARD);
    const breath = Math.sin(t * (this.fighting ? 2.6 : 1.2));
    want[AT.hip + 1] += breath * 0.022;
    if (!this.act && this.state !== 'asleep') { want[AT.hand + 1] += Math.sin(t * 2.1) * 0.07; want[AT.grip] += 0.35 * Math.max(0, Math.sin(t * 5.3) * Math.sin(t * 1.7)); want[AT.head + 2] += Math.sin(t * 1.3) * 0.05; }
    if (this.fighting && this.state === 'ready') want[AT.head + 1] += THREE.MathUtils.clamp(wrap(Math.atan2(this.foe.pos.x - this.pos.x, this.foe.pos.z - this.pos.z) - this.heading), -0.6, 0.6);
    this.settlePose(dt);

    this.pos.y = damp(this.pos.y, floorAt(this.pos.x, this.pos.z), 10, dt);
    body.step(dt, this.pos, this.heading, this.vel, PLAN[this.part].speed);

    // --- wind and light: pink while it holds on, gold once it lets go
    this.shake = damp(this.shake, 0, 3.5, dt);
    const g = body.glow, asleep = this.state === 'asleep' || this.state === 'meet' && this.act!.t < 7, fan = this.act?.name;
    body.gust = damp(body.gust, fan === 'gale' ? 0.8 + 3.4 * Math.min(1, this.act!.t / BLOW.gale) : fan === 'devils' ? 3 : this.part > 0 && this.fighting ? 0.8 : 0.12, 3, dt);
    body.wind = -0.7 + (fan === 'gale' ? this.heading : 0);
    this.posts.call = damp(this.posts.call, +this.calling, 6, dt);
    g.flash = damp(g.flash, 0, 14, dt);
    g.tint.lerp(this.state === 'calm' ? GOLD : PINK, 1 - Math.exp(-(this.state === 'calm' ? 2 : 3) * dt));
    g.power = damp(g.power, asleep ? 0.5 + 0.2 * breath : this.state === 'calm' ? 2.2 : 2.3 + this.part * 0.4 + (this.open ? 1.2 * Math.sin(t * 21) : 0), 9, dt);
    this.eyes.power = damp(this.eyes.power, asleep ? 0.05 : 0.42 + this.part * 0.08, 6, dt); this.spill.power = damp(this.spill.power, asleep ? 0.06 : 0.26, 6, dt);
    body.solve(this.pose, this.pos, this.heading, this.shake + (this.open ? 0.5 : 0), t);
    if (this.carry?.()) this.carry = null;
    this.eyes.at.copy(body.point('head', 0, 0, 0.55)); this.spill.at.set(this.pos.x, this.pos.y + 0.14, this.pos.z).add(this.at(0, 1.4).sub(this.pos).setY(0));
    this.posts.update(dt, t);
    this.glow.update(); this.gusts.update(t);
    if (far >= 38) this.glow.mesh.visible = false;
    this.poise(dt);
    this.voice();
    this.bar.update(dt, t);
  }

  /** Walking to its mooring, it asks the hero to step aside rather than walking through them. */
  private nudge(dt: number) {
    const { hero } = this.s, x = hero.pos.x - this.pos.x, z = hero.pos.z - this.pos.z, d = Math.hypot(x, z);
    if (d < 2.6 && d > 0.01) glide(hero.pos, (x / d) * 3 * dt, (z / d) * 3 * dt, hero.radius);
  }

  /** Takes it off the map. */
  dispose() {
    if (this.fighting) this.tell('reset');
    this.gone = true;
    this.calmDown();
    this.s.fight.remove(this);
    const i = BLOCKERS.indexOf(this.bodyBlock); if (i >= 0) BLOCKERS.splice(i, 1);
    this.posts.dispose(); this.glow.dispose(); this.air.dispose();
    this.body.dispose();
    this.bar.dispose();
  }
}
