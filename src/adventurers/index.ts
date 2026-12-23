import * as THREE from 'three';
import type { Boss } from '../boss/boss';
import type { Enemies } from '../enemies/enemies';
import type { Combat, Fighter } from '../game/combat';
import { read, write } from '../game/save';
import type { Hero } from '../hero/hero';
import type { MapDef } from '../maps/map';
import type { Reason } from '../party/party';
import type { setupParty } from '../party';
import type { Pipeline } from '../render/pipeline';
import type { Social } from '../social/social';
import type { CombatFx } from '../world/combatfx';
import type { Telegraphs } from '../world/telegraph';
import { TELEPORTER } from '../world/layout';
import { Adventurer, type Scene } from './adventurer';
import { CAST } from './cast';
import { Figure } from './figure';
import { loadParts } from './model';
import { LANDS, type Land } from './places';
import { Roads, type Spot } from './roads';
import { RULES } from './rules';

// The adventurers the game plays: who is about, who comes and goes, and who gets a body. How it all fits: docs/ADVENTURERS.md

interface Parts {
  pipe: Pipeline; scene: THREE.Scene; glow: THREE.Object3D; hero: Hero; fight: Combat; fx: CombatFx; warnings: Telegraphs; enemies: Enemies; boss: () => Boss | null; social: Social; together: ReturnType<typeof setupParty>;
  /** Whether the great lamp of a land's village burns. */ lit: (map: string) => boolean;
  /** The low quality level is on. */ low: () => boolean;
  keep: boolean;
}

/** Those who come once the first great lamp burns, in this order, and the seconds of play after it. The time before belongs to the villagers. */
const COMING: [id: string, after: number][] = [['wren', 600], ['bram', 690], ['pip', 800]];
const BODIES = 4, FEW = 2; // figures at once, and on low
const SIGHT = 26, HIDE = 31; // metres from the hero at which someone gets a body, and gives it back
const CLOSE = 13; // metres within which feet are planted and every frame counts
const AWAY = 22; // nobody appears or leaves nearer to the hero than this
/** What the one who waits by the road says. Written by the story thread, word for word: docs/STORY.md. */
const TOBIN = {
  first: ['I came to light it, too. I got this far.', 'If you give your flame away, what\'s left? I keep working it out. It\'s always none.'],
  again: ['You can see the gate from here. It\'s a good place to see it from.'],
  after: ['You\'re still lit.'],
};
interface Kept { version: number; levels: Record<string, number>; since: number; told: number }
const STEPS = [(o: object) => ({ levels: {}, since: 0, told: 0, ...o, version: 1 })];

const hot = new THREE.Color(1.6, 0.75, 0.22), palm = new THREE.Vector3();
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export class Adventurers {
  readonly all: Adventurer[];
  /** Those on the map being played. */
  readonly here: Adventurer[] = [];
  private figures: Figure[] = [];
  private land: Land | null = null; private map = '';
  private scene: Scene;
  private kept: Kept;
  private clock = 0; private saved = 0; private flicker = 0; private grew = 0;
  private lines: { who: Adventurer; at: number; text: string }[] = [];
  private beside = new WeakMap<Fighter, Set<Adventurer>>(); // who has struck a foe together with the hero
  private bounds!: MapDef['bounds']; private drawn = 0;
  private quiet = 0; private looked = 0; // moment from which somebody may ask to come along, and when that was last thought about
  private away = new Map<string, number>(); // who has gone off, and when they may be back

  constructor(private p: Parts) {
    const old = p.keep ? read('adventurers', STEPS) as Partial<Kept> | null : null, num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
    this.kept = { version: STEPS.length, levels: {}, since: num(old?.since), told: num(old?.told) };
    const foes: Scene['foes'] = [], { hero, social, fight } = p;
    this.scene = {
      fight, roads: null as never, trails: null as never, redraw: () => { if (this.clock > this.drawn + 8) { this.drawn = this.clock; this.scene.trails = new Roads(this.bounds); } }, warnings: p.warnings, boss: null, foes, others: this.here, rnd: Math.random,
      hero: { pos: hero.pos, get down() { return hero.down; }, get level() { return hero.forms.level; } },
      tell: (who, topic) => { if (who.seen) social.tell(who, topic); }, emote: (who, e) => social.emote(who, e),
    };
    this.all = CAST.map((role, i) => {
      const a = new Adventurer(role, this.scene, i + 1);
      a.grow(Math.max(1, Math.round(num(old?.levels?.[role.id])) || hero.forms.level + role.apart));
      return a;
    });
    social.on('attend', ({ person, on }) => { const a = this.here.find((x) => x === person); if (!a) return; a.attend(on); if (on && a.bound) this.confide(a); });
    const { party } = p.together;
    party.voice = {
      tell: (who, what, { reason }: { reason?: Reason }) => { const a = this.find(who.id); if (a) social.tell(a, what, { reason }); },
      note: (text) => social.note(text),
    };
    const free = (id: string) => !!this.find(id) && !party.has(id) && !party.thinks(id);
    social.offer({ id: 'invite', label: 'Invite to party', when: (p) => free(p.id) && !p.nameless, run: (p) => party.invite(this.find(p.id)!.member) });
    social.offer({ id: 'remove', label: 'Remove from party', when: (p) => party.has(p.id), run: (p) => party.dismiss(this.find(p.id)!.member) });
    fight.on('hit', ({ target, from }) => {
      if (target.side !== 'enemy' || !(from instanceof Adventurer)) return;
      const who = this.beside.get(target) ?? new Set();
      this.beside.set(target, who.add(from));
    });
    fight.on('death', ({ target, from }) => { // the hero had a hand in it, or was at least close by
      if (target.side === 'enemy' && (from === hero || far(target.pos, hero.pos) < 9)) for (const a of this.beside.get(target) ?? []) a.shared++;
    });
  }

  find(id: string) { return this.all.find((a) => a.id === id); }

  /** The hero has come into a map. Call it while the map is still behind the veil: the bodies are made here. */
  async enter(map: MapDef, at: Spot = this.p.hero.pos) {
    this.leave();
    const friends = this.all.filter((a) => a.leader || this.p.together.expects(a.id)), land = (this.land = LANDS[map.id] ?? (friends.length ? { places: [], ways: [], shun: [], before: null } : null));
    this.map = map.id;
    if (!land) return;
    const parts = await loadParts();
    while (this.figures.length < BODIES) { const f = new Figure(parts, this.p.pipe); this.figures.push(f); this.p.scene.add(f.root); this.p.glow.add(f.trail.mesh); }
    this.scene.roads = new Roads(map.bounds, land.shun);
    this.bounds = map.bounds;
    this.scene.trails = land.shun.length ? new Roads(map.bounds) : this.scene.roads;
    friends.forEach((a, i) => this.come(a, { x: at.x + Math.cos(i * 2.1) * 2, z: at.z + Math.sin(i * 2.1) * 2 }, i));
    if (land.before && !this.moved) { const a = this.find(land.before.id)!, { place } = land.before; a.bound = place; a.nameless = !this.kept.told; this.come(a, place, place.heading); }
    if (!land.places.length || !this.p.lit(this.map)) return;
    // already about when the player gets here
    for (const [id, after] of COMING) if (this.kept.since > after) this.scatter(this.find(id)!, at);
    if (this.moved && land.before) this.scatter(this.find(land.before.id)!, at);
  }
  /** The one who waited has seen that a flame is not lost by lighting another. */
  private get moved() { return this.kept.told >= 3; }

  leave() {
    for (const a of [...this.here]) this.go(a);
    this.lines = []; this.away.clear(); this.land = null;
  }

  /** Someone who was with the player last time stands beside them again. */
  rejoin(id: string) {
    const a = this.find(id), { x, z } = this.p.hero.pos, i = this.here.length;
    if (!a || !this.land) return undefined;
    if (this.here.includes(a)) this.go(a);
    this.come(a, { x: x + Math.cos(i * 2.1) * 2, z: z + Math.sin(i * 2.1) * 2 }, i);
    return a.member;
  }

  private scatter(a: Adventurer, hero: Spot) {
    const free = this.land!.places.filter((q) => far(q, hero) > AWAY && !this.here.some((o) => far(o.pos, q) < 6)), q = free[Math.floor(Math.random() * free.length)];
    if (q) this.come(a, q, q.heading);
  }

  private come(a: Adventurer, at: Spot, heading: number) {
    if (this.here.includes(a)) return;
    a.places = this.land!.places; a.exits = [...this.land!.ways, { x: TELEPORTER[0], z: TELEPORTER[1] }];
    a.onGone = () => { if (far(a.pos, this.p.hero.pos) > AWAY) { this.away.set(a.id, this.clock + 60 + Math.random() * 90); this.go(a); } }; // on the player's screen they wait until nobody is looking
    this.here.push(a);
    a.appear(at.x, at.z, heading);
    this.p.social.meet(a);
  }
  private go(a: Adventurer) {
    this.undress(a);
    this.p.social.part(a);
    a.vanish(); a.bound = null;
    const i = this.here.indexOf(a);
    if (i >= 0) this.here.splice(i, 1);
  }

  /** Comes walking in from wherever the player is not. */
  private arrive(a: Adventurer) {
    const doors = [...this.land!.ways, { x: TELEPORTER[0], z: TELEPORTER[1] }].filter((d) => far(d, this.p.hero.pos) > AWAY && !this.here.some((o) => far(o.pos, d) < 4)); // one at a time through a door
    if (doors.length) { const d = doors[Math.floor(Math.random() * doors.length)]; this.come(a, d, Math.random() * 6.28); }
  }

  /** What the one who waits tells whoever comes up to them. */
  private confide(a: Adventurer) {
    const { kept } = this, after = this.p.lit(this.map), said = after ? TOBIN.after : kept.told ? TOBIN.again : TOBIN.first;
    if (this.lines.length) return;
    a.nameless = false;
    said.forEach((text, i) => this.lines.push({ who: a, at: this.clock + 0.3 + i * 4.2, text }));
    kept.told = after ? 3 : Math.max(1, kept.told);
    this.save();
  }

  // --- bodies

  private dress(a: Adventurer) {
    const f = this.figures.find((x) => !x.busy);
    if (!f) return;
    f.dress(a.role); f.busy = f.root.visible = true;
    a.walker.wear(f);
  }
  private undress(a: Adventurer) { const f = a.walker.figure; if (f) { f.busy = f.root.visible = false; f.flash.value = 0; f.trail.clear(); a.walker.wear(null); } }

  /** For scenes that want the stage to themselves. */
  show(on: boolean) { for (const a of this.here) if (a.walker.figure) a.walker.figure.root.visible = on; for (const a of this.here) a.gone = !on; }

  private save() { if (this.p.keep && (this.kept.told || this.kept.since)) write('adventurers', { ...this.kept, levels: Object.fromEntries(this.all.map((a) => [a.id, a.level])) }); }

  /** Once a frame, in game time, after the hero and before the enemies. */
  update(dt: number, t: number) {
    if (!this.land || dt <= 0) return;
    this.clock += dt;
    const { hero, enemies, lit, low } = this.p, burning = this.land.places.length > 0 && lit(this.map), boss = this.p.boss();
    this.scene.boss = boss?.fighting ? boss : null;
    (this.scene.foes as unknown[]).splice(0, Infinity, ...enemies.awake);
    if (burning) {
      this.kept.since += dt;
      for (const [id, after] of COMING) { const a = this.find(id)!; if (this.kept.since > after && !this.here.includes(a) && this.clock > (this.away.get(id) ?? 0)) this.arrive(a); }
      const b = this.land.before;
      if (b && this.moved) {
        const a = this.find(b.id)!;
        if (a.bound && !this.lines.length) { a.bound = null; a.stir(); }
        else if (!this.here.includes(a) && this.clock > (this.away.get(b.id) ?? 0)) this.arrive(a);
      } else if (b && !this.moved && !this.lines.length) { const a = this.find(b.id)!; if (a.bound && far(a.pos, hero.pos) < 5 && !hero.down) this.confide(a); }
    }
    while (this.lines[0]?.at <= this.clock) { const l = this.lines.shift()!; if (this.here.includes(l.who)) this.p.social.say(l.who, l.text, this.p.social.you); }

    // the nearest get bodies; someone the player has caught up with takes one from the furthest
    const near = [...this.here].sort((a, b) => far(a.pos, hero.pos) - far(b.pos, hero.pos)), most = low() ? FEW : BODIES;
    near.forEach((a, i) => { if (a.seen && (i >= most || far(a.pos, hero.pos) > HIDE)) this.undress(a); });
    near.forEach((a, i) => { if (!a.seen && i < most && far(a.pos, hero.pos) < SIGHT) this.dress(a); });
    for (const a of near) { a.walker.cups = a.holds && !!a.bound; a.update(dt, t, far(a.pos, hero.pos) < CLOSE); }

    this.offerCompany();

    if ((this.flicker -= dt) < 0) {
      this.flicker = 0.085;
      for (const a of this.here) if (a.holds && a.bound && a.walker.figure) this.p.fx.flame(a.walker.figure.palms(palm).setY(palm.y + 0.09), 0.3 + Math.random() * 0.07, 0.36, { color: hot });
    }
    if ((this.grew += dt) > 60) { this.grew = 0; this.practise(); }
    if ((this.saved += dt) > 20) { this.saved = 0; this.save(); }
  }

  /** Whoever has won a few fights beside the player may ask to come along, in a quiet moment. Seldom: a question nobody waits for is a nuisance. */
  private offerCompany() {
    const { hero, enemies, together: { party } } = this.p;
    for (const a of this.here) a.asking = party.asking?.who === a.member;
    if (this.clock < this.looked) return;
    this.looked = this.clock + 1.5;
    if (this.clock < this.quiet || party.full || party.asking || hero.down || this.scene.boss || enemies.awake.length) return;
    const a = this.here.find((x) => x.shared >= RULES.fights && x.seen && !x.nameless && !x.down && !x.fighting && far(x.pos, hero.pos) < RULES.asking && !party.thinks(x.id) && x.willing);
    if (a && party.ask(a.member)) { a.shared = 0; this.quiet = this.clock + RULES.between; }
  }

  /** They learn on the road as the player does, at their own pace, and are glad about it. */
  private practise() {
    for (const a of this.here) if (!a.bound && a.level < this.p.hero.forms.level + a.role.apart && Math.random() < 0.4) { a.grow(a.level + 1); if (a.seen && !a.fighting) { this.p.social.emote(a, 'cheer'); this.p.social.tell(a, 'level'); } return; }
  }
}
