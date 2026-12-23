import * as THREE from 'three';
import type { Combat } from '../game/combat';
import { floorAt, glide } from '../game/ground';
import { settings } from '../game/settings';
import type { Hero } from '../hero/hero';
import { RARITY, type CombatFx, type LootDrop, type Rarity } from '../world/combatfx';
import { BAG, type Gear } from './gear';
import { makeItem, makePiece, meltValue, nameOf, RARITIES, SLOTS, slotOf, type Item, type Slot } from './items';
import type { Look } from './look';
import { isMake, MAKES, type Make } from './maketable';
import { nextPiece, setOf } from './sets';

const REACH = 1.0, NEAR = 3.4; // metres to pick up, metres to show the name

/** How likely a foe leaves something: the tougher it is, the likelier. A Rustling gives 15%, a Scrapjaw 35%. Packs are low, so one drop never hides another. */
const chanceOf = (health: number) => Math.min(0.5, 0.1 + health * 0.0021);
/** Of the better finds, how many are of the local make where the map has something for that place on the body, and how many come from another map. */
const LOCAL = 0.35, FOREIGN = 0.06;
const ELITE = { legendary: 0.12, second: 0.6 }; // an elite with a power: how often its rare find is a legendary one, and how often there is a second
const SHARE: Record<Rarity, number> = { common: 0.44, magic: 0.37, rare: 0.155, legendary: 0.035 };
/** Share of rare finds that belong to the map's set: while pieces are missing, and once it is complete. */
const PIECE = { missing: 0.45, more: 0.2 };

export interface DropOptions {
  level?: number;
  /** 0 to 1, default 1. */ chance?: number;
  /** At least this good. */ best?: Rarity;
  /** Exactly this. */ rarity?: Rarity;
  slot?: Slot;
  /** Made in this place if it makes something that fits, or null for ordinary gear only. Left out: mostly ordinary, often local. */ make?: Make | null;
  /** A piece of the set of this map. */ piece?: boolean;
  /** Land right on the spot instead of somewhere beside it. */ exact?: boolean;
  /** Where it flies out from, such as an open lid. Default: just above the landing spot. */ from?: THREE.Vector3;
  /** A finished item instead of a random one. */ item?: Item;
}
interface Lying { item: Item; beam: LootDrop; model: THREE.Object3D; label: HTMLElement; from: THREE.Vector3; born: number; turn: number; full: boolean; /** Where a helper holds it on the way to the hero. */ held?: THREE.Vector3 }

const CSS = `
.loot { position: fixed; left: 0; top: 0; pointer-events: none; white-space: nowrap; font: 500 calc(16px * var(--text-size, 1))/1.25 var(--text, Georgia, serif); letter-spacing: .02em; text-shadow: 0 1px 2px #000, 0 0 8px #000c;
  padding: 2px 9px 3px; background: #150d14b0; border-radius: 3px; opacity: 0; transition: opacity .18s; will-change: transform; }
.loot small { display: block; font-size: .75em; opacity: .8; color: #f3dfc6; text-align: center; }
.loot.took { background: none; transition: opacity .5s; }
@media (prefers-reduced-motion: no-preference) { .loot.took { transition: opacity .5s .7s, translate 1.2s ease-out; translate: 0 -46px; } }
`;

/** Items on the ground: who drops them, how they lie there, and picking them up by walking over them. */
export class Loot {
  readonly group = new THREE.Group();
  /** Id of the map the hero is on. It decides which set turns up, and whose own items. */
  here = '';
  private lying: Lying[] = [];
  private time = 0;
  private layer = document.createElement('div');

  constructor(fight: Combat, private fx: CombatFx, private hero: Hero, private gear: Gear, private look: Look, private say: (hint: string) => void) {
    const css = document.createElement('style');
    css.textContent = CSS;
    document.head.append(css);
    document.body.querySelector('#veil')?.before(this.layer);
    fight.on('death', ({ target }) => {
      const t = target as typeof target & { level?: number; elite?: boolean; power?: object | null; noLoot?: boolean };
      if (t.side !== 'enemy' || t.noLoot) return;
      const from = t.pos.clone().setY(t.pos.y + Math.min(1.2, t.height * 0.6)), level = t.level ?? 1;
      if (t.power) { // worth the trouble: a rare one for sure with a better chance of a legendary, and something beside it
        this.drop(t.pos, { level: level + 1, rarity: Math.random() < ELITE.legendary ? 'legendary' : 'rare', from });
        this.drop(t.pos, { level: level + 1, best: 'magic', chance: ELITE.second, from });
        return;
      }
      if (t.elite) { this.drop(t.pos, { level: level + 1, best: 'magic', from }); return; }
      // luck builds with every foe that leaves nothing, so a dry spell always ends
      const chance = this.empty ? 1 : chanceOf(t.health.worth) + gear.sinceDrop * 0.045; // and the very first foe always leaves something
      gear.sinceDrop++;
      this.drop(t.pos, { level, chance, from });
    });
  }

  /** Throws an item to the ground near `at`. Null when chance says no. */
  drop(at: { x: number; z: number }, o: DropOptions = {}): Item | null {
    const { gear } = this;
    if (Math.random() >= (o.chance ?? 1)) return null;
    const item = o.item ?? this.make(o);
    gear.sinceDrop = 0;
    gear.lay(item);
    // land beside the spot, never inside a wall or over the edge, and apart from what already lies there
    const spot = new THREE.Vector3();
    if (o.exact) spot.set(at.x, floorAt(at.x, at.z), at.z);
    else for (let n = 0; n < 8; n++) {
      const a = Math.random() * 6.283, d = 0.7 + Math.random() * 0.5 + n * 0.12, p = { x: at.x, z: at.z };
      for (let k = 0; k < 6; k++) glide(p, (Math.sin(a) * d) / 6, (Math.cos(a) * d) / 6);
      spot.set(p.x, floorAt(p.x, p.z), p.z);
      if (this.lying.every((l) => l.beam.at.distanceTo(spot) > 1.0)) break;
    }
    const from = o.from?.clone() ?? spot.clone().setY(spot.y + 1), beam = this.fx.loot(from, spot, item.rarity), model = this.look.lying(item), label = document.createElement('div');
    model.position.copy(from);
    this.group.add(model);
    label.className = 'loot';
    label.style.color = RARITY[item.rarity].css;
    label.textContent = nameOf(item);
    this.layer.append(label);
    this.lying.push({ item, beam, model, label, from, born: this.time, turn: (Math.random() - 0.5) * 1.8, full: false });
    if (this.lying.length > 40) this.leave(this.lying.find((l) => l.item.rarity === 'common') ?? this.lying[0], true);
    return item;
  }

  private make(o: DropOptions) {
    const { empty } = this, level = o.level ?? 1, rarity = o.rarity ?? this.luck(o.best), set = setOf(this.here); // luck() counts, so ask it once
    if (set && (o.piece || (o.make === undefined && rarity === 'rare' && !o.rarity && !o.slot && !empty))) {
      const { gear } = this, next = nextPiece(set, [...Object.values(gear.worn), ...gear.bag, ...gear.ground]);
      if (o.piece || Math.random() < (next.missing ? PIECE.missing : PIECE.more)) return makePiece(set, next.slot, level);
    }
    return makeItem(level, rarity, o.slot ?? this.wanted(), Math.random, o.make !== undefined ? o.make ?? undefined : this.maker(empty));
  }

  /** Which place a find was made in. The very first is an ordinary blade, so that everyone starts with the same lesson. */
  private maker(first: boolean): Make | undefined {
    const r = Math.random(), all = Object.keys(MAKES) as Make[];
    if (first) return;
    if (r < LOCAL) return isMake(this.here) ? this.here : undefined;
    return r < LOCAL + FOREIGN ? all[Math.floor(Math.random() * all.length)] : undefined;
  }

  /** For rewards given only once: makes and stores them all now, so closing the game before they have landed loses none. Returns one throw for each. */
  owe(list: DropOptions[]) {
    return list.map((o) => {
      const item = this.make(o);
      this.gear.lay(item);
      return (from: THREE.Vector3, at: THREE.Vector3) => { if (this.gear.ground.includes(item)) this.drop(at, { item, from, exact: true }); };
    });
  }

  /** Nothing found yet, in this game or on the ground. */
  private get empty() { return !Object.keys(this.gear.worn).length && !this.gear.bag.length && !this.gear.ground.length; }

  /** The first find is a blade with a power, so the best part of the game shows early. After that, places still empty come up more often. */
  private wanted(): Slot | undefined {
    if (this.empty) return 'blade';
    const open = SLOTS.filter((s) => !this.gear.worn[s] && !this.gear.ground.some((i) => slotOf(i) === s));
    return open.length && Math.random() < 0.6 ? open[Math.floor(Math.random() * open.length)] : undefined;
  }

  private luck(best: Rarity = 'common'): Rarity {
    const { gear } = this, first = this.empty, floor = first || gear.sinceRare >= 7 ? 'rare' : 'common';
    let at = Math.random(), r = RARITIES.find((k) => (at -= SHARE[k]) < 0) ?? 'common';
    if (first) r = 'rare';
    for (const least of [best, floor] as Rarity[]) if (RARITIES.indexOf(r) < RARITIES.indexOf(least)) r = least;
    gear.sinceRare = RARITIES.indexOf(r) >= 2 ? 0 : gear.sinceRare + 1;
    return r;
  }

  /** Nearest item that has been lying for `seconds`, for the self-playing preview. */
  nearest(seconds: number) {
    const far = (l: Lying) => l.beam.at.distanceTo(this.hero.pos);
    return { any: this.lying.length > 0, at: this.lying.filter((l) => this.time - l.born > seconds).sort((a, b) => far(a) - far(b))[0]?.beam.at };
  }

  /** Something left lying out of reach for `seconds`, for a helper to bring: the nearest to `who`, no further than `far` from the hero. Null while the bag has no room. */
  stray(who: THREE.Vector3, seconds: number, far: number) {
    const { hero, gear } = this;
    if (gear.bag.length >= BAG) return null;
    const near = (l: Lying) => l.beam.at.distanceToSquared(who);
    return this.lying.filter((l) => !l.held && !l.full && this.time - l.born > RARITY[l.item.rarity].flight + seconds && l.beam.at.distanceTo(hero.pos) < far).sort((a, b) => near(a) - near(b)).map((l) => ({
      at: l.beam.at.clone(), rarity: l.item.rarity,
      /** Still there to be brought. */ waits: () => this.lying.includes(l),
      /** Takes it up. It is then wherever `by` is, and the hero gets it as soon as that comes close. */ lift: (by: THREE.Vector3) => { l.held = by; l.beam.take(); },
    }))[0] ?? null;
  }

  private leave(l: Lying, now = false) {
    this.lying.splice(this.lying.indexOf(l), 1);
    this.gear.lift(l.item);
    this.group.remove(l.model);
    l.beam.take(now ? undefined : this.hero.pos.clone().setY(this.hero.pos.y + 1.1));
    if (now) l.label.remove(); else setTimeout(() => l.label.remove(), 1500);
  }

  private pick(l: Lying) {
    const { gear } = this;
    let got = gear.take(l.item), note = '';
    if (got === 'full') {
      if (l.item.rarity !== 'common') { if (!l.full) { l.full = true; l.label.append(small('Your bag is full')); } return; }
      gear.lift(l.item);
      gear.gain(meltValue(l.item)); // plain things are not worth a trip to the bag
      note = 'Melted into embers';
    } else if (got === 'worn') note = 'Now wearing';
    if (note) l.label.append(small(note));
    this.leave(l);
    l.label.classList.add('took');
    l.label.style.opacity = '1';
    requestAnimationFrame(() => requestAnimationFrame(() => { l.label.style.opacity = '0'; }));
    if (!gear.known) this.say('Press <button-hint for="inventory"></button-hint> to see your gear');
  }

  /** Before leaving a map: anything worth keeping comes along, as far as the bag has room. */
  pack() {
    this.gather();
    for (const l of [...this.lying]) this.leave(l, true);
    for (const i of [...this.gear.ground]) this.gear.lift(i);
  }

  /** What was left lying when the game was closed: packed as above, and what the bag cannot hold lands at the hero's feet. */
  resume() { for (const item of this.gather()) this.drop(this.hero.pos, { item }); }

  /** Takes in what lies around, except plain things there is no need for. Returns what did not fit. */
  private gather() {
    const { gear } = this;
    return [...gear.ground].filter((i) => {
      if (i.rarity !== 'common' || !gear.worn[slotOf(i)]) return gear.take(i) === 'full';
      gear.lift(i);
      return false;
    });
  }

  /** How a find tumbles, lands and stays, each rank in its own way. `k` is its way through the air, `age` seconds on the ground, `face` turns it to the camera. */
  private pose(l: Lying, k: number, age: number, t: number, face: number) {
    const { rotation: r, position: p } = l.model, { rarity } = l.item, air = 1 - k, on = age > 0 && !l.held;
    if (rarity === 'common' || rarity === 'magic') { // drops, hops once and lies as it fell
      const hop = on ? Math.max(0, 1 - age / 0.26) : 0;
      r.set(air * 7, face + l.turn + air * 3, on ? Math.sin(hop * 9) * hop * 0.22 : 0);
      p.y += Math.sin(hop * Math.PI) * 0.2;
    } else if (rarity === 'rare') r.set(air * 6.283, face + Math.sin(t * 0.55 + l.turn * 4) * 0.55 * Math.min(1, Math.max(0, age)) + air * 5, on ? 0.3 * Math.exp(-6 * age) * Math.sin(17 * age) : 0); // lands on its feet and turns this way and that
    else r.set(air * air * 12.566, face, on ? 0.09 * Math.exp(-5 * age) * Math.sin(42 * age) : 0); // strikes home and quivers
  }

  update(dt: number, t: number, camera: THREE.Camera) {
    this.time = t;
    const { hero } = this, p = new THREE.Vector3(), rows: { x: number; y: number }[] = [];
    for (const l of [...this.lying]) {
      const { flight, arc } = RARITY[l.item.rarity], k = Math.min(1, (t - l.born) / flight), { at } = l.beam;
      if (l.held) { at.copy(l.held); l.from.copy(at); }
      l.model.position.lerpVectors(l.from, at, k).y += 4 * arc * k * (1 - k);
      this.pose(l, k, t - l.born - flight, t, Math.atan2(camera.position.x - at.x, camera.position.z - at.z));
      const d = Math.hypot(at.x - hero.pos.x, at.z - hero.pos.z), near = d < NEAR && k === 1;
      l.beam.focus += ((near ? 1 : 0) - l.beam.focus) * (1 - Math.exp(-8 * dt));
      if (d < REACH && k === 1 && t - l.born > 0.75 && !hero.down) this.pick(l);
      if (l.full && d > NEAR) { l.full = false; l.label.querySelector('small')?.remove(); }
      if (l.label.classList.contains('took')) continue;
      l.label.style.opacity = near ? '1' : '0';
      if (!near) continue;
      p.copy(at).setY(at.y + 0.95).project(camera);
      const x = ((p.x + 1) / 2) * innerWidth;
      let y = ((1 - p.y) / 2) * innerHeight;
      while (rows.some((r) => Math.abs(r.x - x) < 190 * settings.textSize && Math.abs(r.y - y) < 27 * settings.textSize)) y -= 27 * settings.textSize; // names never sit on each other
      rows.push({ x, y });
      l.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
}

function small(text: string) { const s = document.createElement('small'); s.textContent = text; return s; }
