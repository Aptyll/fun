import * as THREE from 'three';
import type { Combat, Fighter } from '../game/combat';
import { floorAt } from '../game/ground';
import type { Hero } from '../hero/hero';
import type { World } from '../world/world';
import type { Rarity } from '../world/combatfx';
import { BLOCKERS, edgeDist, TELEPORTER } from '../world/layout';
import { ALL } from './all';
import type { Ctx, Goal, Outcome, WorldEvent } from './event';
import { Notice } from './notice';

/** What the shared part needs from the game around it. */
export interface Parts extends Pick<Ctx, 'pipe' | 'scene' | 'glow' | 'warnings' | 'enemies' | 'boss' | 'embers' | 'warm'> {
  hero: Hero; fight: Combat; camera: THREE.Camera;
  world(): World;
  /** Everyone who stands on the map. */ folk(): Iterable<{ pos: { x: number; z: number } }>;
  /** Drops a find that comes down from `from`. */ gift(at: THREE.Vector3, from: THREE.Vector3, best: Rarity): void;
  /** While true nothing begins by itself: the first hour (see quiet.ts). */ quiet?(): boolean;
  /** Id of an event to begin as soon as there is room, from `?event=`. */ asked?: string | null;
}

/** An event as others see it. */
export interface Happening { id: string; title: string; land: string; readonly at: THREE.Vector3; readonly radius: number; readonly progress: number; readonly state?: string; goals(): Goal[] }
export interface Helper { who: object; amount: number }
interface Told { announced: Happening; began: Happening; ended: Happening & { outcome: Outcome; helpers: Helper[] } }

const FIRST = [210, 330], AGAIN = [330, 540]; // seconds until the first event of a visit, and from one to the next
const SOON = 20, STAY = 60; // seconds until it looks again where there was no room, and the least time after a jump to another map
const PORTAL = 6.5, YARD = 15, TALK = 4; // metres kept free around a portal, a boss's post and a person

const STILL = { x: 0, z: 0, back: 0 };

/**
 * Things that happen in the world by themselves now and then. Anyone can join, nobody has to. This part decides when, tells everyone,
 * counts who helped and thanks them; what happens is up to each event (see event.ts, and all.ts for the list).
 */
export class WorldEvents {
  readonly ctx: Ctx;
  readonly all: WorldEvent[];
  private live: { event: WorldEvent; told: Happening; age: number; helpers: Map<object, number> } | null = null;
  private stays: { event: WorldEvent; left: number }[] = [];
  private coming = false; private turn = 0; // `turn` changes when the map does, so a slow download starts nothing on the wrong one
  private wait: number; private last = '';
  private heard: { [K in keyof Told]?: ((e: Told[K]) => void)[] } = {};
  private notice: Notice;
  /** How far the picture leans towards an event, and how much further away it is seen from. */
  readonly view = { x: 0, z: 0, back: 0 };

  constructor(private g: Parts) {
    const own = this;
    this.ctx = {
      pipe: g.pipe, scene: g.scene, glow: g.glow, hero: g.hero, fight: g.fight, warnings: g.warnings, enemies: g.enemies, boss: g.boss, embers: g.embers, warm: g.warm, rng: Math.random,
      get world() { return g.world(); }, get map() { return g.world().map; },
      helped: (who, amount) => own.helped(who, amount),
      allowed: (at, radius) => own.allowed(at, radius),
      clear: (at, radius) => own.allowed(at, radius) && BLOCKERS.every((b) => Math.hypot(b.x - at.x, b.z - at.z) > b.r + radius),
    };
    this.all = ALL.map((make) => make(this.ctx));
    this.notice = new Notice(g.camera);
    this.wait = g.asked ? 4 : this.between(FIRST);
    g.fight.on('hit', ({ from, target, lost }) => { if (from && this.live?.event.fighters && [...this.live.event.fighters()].includes(target as Fighter)) this.helped(from, lost); });
  }

  /** The event going on, or null. */
  get now(): Happening | null { return this.live?.told ?? null; }

  on<K extends keyof Told>(what: K, run: (e: Told[K]) => void) { ((this.heard[what] ??= []) as ((e: Told[K]) => void)[]).push(run); }
  private tell<K extends keyof Told>(what: K, e: Told[K]) { for (const run of this.heard[what] ?? []) (run as (e: Told[K]) => void)(e); }

  helped(who: object, amount: number) { const h = this.live?.helpers; if (h && amount > 0) h.set(who, (h.get(who) ?? 0) + amount); }

  private between([a, b]: number[]) { return a + Math.random() * (b - a); }

  private allowed({ x, z }: { x: number; z: number }, radius: number) {
    const { way, gate } = this.g.world().map, post = this.g.boss.home, off = (p: { x: number; z: number } | undefined, r: number) => !p || Math.hypot(p.x - x, p.z - z) > r + radius;
    if (edgeDist(x, z) < radius + 1 || !off({ x: TELEPORTER[0], z: TELEPORTER[1] }, PORTAL) || !off(way, PORTAL) || !off(gate, PORTAL) || !off(post, YARD)) return false;
    for (const f of this.g.folk()) if (!off(f.pos, TALK)) return false;
    return true;
  }

  /** Begins an event: the one named, or any that fits here and was not the last. False when none has room. */
  begin(id?: string): boolean {
    if (this.live || this.coming) return false;
    const land = this.g.world().map.id, fits = this.all.filter((e) => (id ? e.id === id : true) && (!e.maps || e.maps.includes(land)) && !this.stays.some((s) => s.event === e));
    const order = fits.map((e) => ({ e, k: this.ctx.rng() + (e.id === this.last ? 1 : 0) })).sort((a, b) => a.k - b.k);
    for (const { e } of order) {
      const at = e.place();
      if (!at) continue;
      if (!e.prepare) { this.start(e, at); return true; }
      const { turn } = this;
      this.coming = true;
      e.prepare().then(() => { if (turn === this.turn) this.start(e, e.place() ?? at); }).catch((why) => { console.warn(`The event ${e.id} could not load`, why); }).finally(() => { if (turn === this.turn) this.coming = false; });
      return true;
    }
    return false;
  }

  private start(event: WorldEvent, at: THREE.Vector3) {
    const told: Happening = {
      id: event.id, title: event.title, land: this.g.world().map.id, goals: () => event.goals(),
      get at() { return event.at; }, get radius() { return event.radius; }, get progress() { return event.progress; }, get state() { return event.state; },
    };
    this.last = event.id;
    event.begin(at);
    this.live = { event, told, age: 0, helpers: new Map() };
    this.notice.say(event.line);
    this.tell('announced', told);
    this.tell('began', told);
  }

  private close(outcome: Outcome) {
    const { live, g } = this;
    if (!live) return;
    const { event, told, helpers } = live, mine = helpers.get(g.hero) ?? 0;
    this.live = null;
    this.wait = this.between(AGAIN);
    if (event.ending[outcome]) this.notice.say(event.ending[outcome]);
    if (mine > 0 && !g.hero.down) {
      const best = event.worth ? event.worth(mine, outcome) : outcome === 'won' ? 'rare' : outcome === 'passed' ? 'magic' : null;
      if (best) this.thank(best);
    }
    this.tell('ended', { id: told.id, title: told.title, land: told.land, at: event.at.clone(), radius: event.radius, progress: event.progress, goals: () => [], outcome, helpers: [...helpers].map(([who, amount]) => ({ who, amount })) });
    if (event.linger) this.stays.push({ event, left: event.linger }); else event.end();
  }

  /** The player's reward comes down beside them, wherever they are. */
  private thank(best: Rarity) {
    const { hero, gift } = this.g, at = hero.pos.clone();
    for (let i = 0; i < 24; i++) {
      const a = hero.heading + i * 2.4, d = 1.8 + i * 0.06, x = hero.pos.x + Math.sin(a) * d, z = hero.pos.z + Math.cos(a) * d;
      if (edgeDist(x, z) > 1 && BLOCKERS.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + 0.4)) { at.set(x, floorAt(x, z), z); break; }
    }
    gift(at, at.clone().add(new THREE.Vector3(-2.4, 7, -1.4)), best);
  }

  /** Everything ends at once and without thanks: before the map changes, or for a scene. */
  leave() {
    this.turn++; this.coming = false;
    this.live?.event.end();
    for (const s of this.stays) s.event.end();
    this.live = null; this.stays = [];
    Object.assign(this.view, STILL);
    this.notice.clear();
    this.wait = Math.max(this.wait, STAY);
  }

  /** `dt` is game time. `free`: the player has control. */
  update(dt: number, free: boolean, scene = false) {
    const { live, g } = this, boss = !!g.boss.now?.fighting;
    if (scene) { if (live || this.stays.length || this.coming) this.leave(); return; }
    for (const s of this.stays) { s.left -= dt; s.event.update(dt); if (s.event.over) s.left = 0; if (s.left <= 0) s.event.end(); }
    if (this.stays.length) this.stays = this.stays.filter((s) => s.left > 0);
    if (live) {
      live.age += dt;
      live.event.update(dt);
      if (boss && !live.event.outcome) { if (live.event.fade) live.event.fade(); else this.close('passed'); }
      if (this.live) { const { outcome } = live.event; if (outcome || live.age > live.event.length) this.close(outcome ?? 'passed'); }
    } else if (free && !boss && (g.asked || !g.quiet?.()) && !this.coming && !g.hero.down && (this.wait -= dt) <= 0) {
      if (this.begin(g.asked ?? undefined)) g.asked = null; else this.wait = g.asked ? 2 : SOON;
    }
    const { now, view } = this, want = (this.live?.event ?? this.stays[this.stays.length - 1]?.event)?.view?.() ?? STILL, k = 1 - Math.exp(-1.6 * dt);
    for (const n of ['x', 'z', 'back'] as const) view[n] += (want[n] - view[n]) * k;
    this.notice.update(dt, now, now ? Math.max(0, Math.hypot(now.at.x - g.hero.pos.x, now.at.z - g.hero.pos.z) - now.radius) : 0);
  }
}
