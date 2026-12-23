import type * as THREE from 'three';
import type { MapDef } from '../maps/map';
import type { Pipeline } from '../render/pipeline';
import { draw } from '../ui/mist';
import { behindVeil, build, inPassing, Land, type Pace } from '../world/land';
import { World } from '../world/world';
import { deckAt } from '../world/causeway';
import { beyond, type Crossing, crossings } from './crossing';

/** Metres to a bridge or gate: where building begins, and where the hero is so far off again that it was for nothing. */
const START = 34, DROP = 52;
/** How much closer than before the hero must have come. Someone who has just walked ashore stands near the way back, but isn't going there. */
const COMING = 6;
/** So close to a bridge the hero means to cross it, wherever the quest leads. */
const NEAR = 12;

interface Site {
  to: MapDef;
  /** Settles with the land once it stands, or with null if it was called off or its files didn't come. */
  land: Promise<World | null>;
  /** Settles when it has been drawn once out of sight, or that was cut short. */
  shown: Promise<void>;
  off: AbortController; enough: AbortController;
  /** The hero stands in the mist already, so there is no frame left to spare. */
  hurry: boolean;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Builds the land behind a bridge or an open gate while the hero is still on the way there, so that the mist has little left to hide. It holds one
 * land at a time, works only in what is left of each frame, and rests whenever the player needs all of them.
 */
export class Ahead {
  private site: Site | null = null;
  private map: MapDef | null = null;
  private ways: { way: Crossing; far: number }[] = [];

  /** `calm` tells whether nothing is going on that a dropped frame would spoil, `leads` names the land the quest leads to next, `lamps` how many people carry on a map. `begin` runs once for each land begun, `spoilt` after one was built in vain. */
  constructor(private p: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; pipe: Pipeline; calm: () => boolean; leads: () => string | null; lamps: (map: string) => number; begin: (to: MapDef) => void; spoilt: () => void }) {}

  /** The land that is being made ready, or is. */
  get next() { return this.site?.to ?? null; }

  /** Call every frame. `open` is whether this land's gate can be walked through. */
  update(map: MapDef, hero: { x: number; z: number }, open: boolean) {
    const gate = beyond(map), away = (c: { x: number; z: number }) => Math.hypot(hero.x - c.x, hero.z - c.z);
    if (map !== this.map) { this.map = map; this.ways = [...crossings(map), ...(gate ? [gate] : [])].map((way) => ({ way, far: 0 })); }
    const lead = this.p.leads();
    let best: MapDef | null = null, least = START, held = Infinity;
    for (const w of this.ways) {
      const { from, to } = w.way, d = away(from), led = to.id === lead;
      // out on the bridge the count starts over: whoever comes ashore over it walks past its end, and is not on the way back
      const far = (w.far = from !== map.gate && deckAt(from, hero.x, hero.z).along > 0 ? d : Math.max(w.far, d));
      if (to === this.next) held = d;
      if (from === map.gate && !open && !led) continue; // behind a shut gate only what the hero is about to open it for
      if (d >= START || d >= far - COMING) continue;
      const rank = led ? Math.min(d, NEAR) : d; // first the bridge at the hero's feet, then where the quest leads, then what is nearest
      if (rank < least) { least = rank; best = to; }
    }
    if (this.site && (held > DROP || (best && best !== this.next && (held > START || least <= NEAR)))) this.drop();
    if (best && !this.site && this.p.calm()) this.start(best);
  }

  private start(to: MapDef) {
    const { renderer, scene, pipe, calm, lamps, begin } = this.p, off = new AbortController(), enough = new AbortController();
    const site: Site = (this.site = { to, off, enough, hurry: false, land: Promise.resolve(null), shown: Promise.resolve() });
    const pace: Pace = async () => {
      while (!site.hurry && !off.signal.aborted && !calm()) await wait(100);
      return site.hurry ? behindVeil() : inPassing();
    };
    begin(to);
    site.land = build(new Land(), draw(), pace, off.signal).then(() => World.prepare(to, pipe, off.signal, pace)).catch((e) => {
      if (!off.signal.aborted) console.warn('Could not build ahead', to.id, e); // the crossing builds it the usual way, and says so if it can't
      return null;
    });
    site.shown = site.land.then((w) => w?.rehearse(renderer, scene, enough.signal, pace, lamps(to.id))).catch((e) => { if (!enough.signal.aborted) console.warn('Could not rehearse', to.id, e); });
  }

  /**
   * Hands over `to` if it was begun, finishing it first if need be. Null when it has to be built from the start. Whatever else was being built is dropped.
   * The hero waits behind the mist or the veil from here on, so what is only there to save work later is cut short.
   */
  async take(to: MapDef): Promise<World | null> {
    const { site } = this;
    if (site?.to !== to) { this.drop(); return null; }
    this.site = null;
    site.hurry = true;
    site.enough.abort();
    const land = await site.land;
    await site.shown;
    return land;
  }

  /** Nobody is going there after all. */
  drop() {
    const { site } = this;
    if (!site) return;
    this.site = null;
    site.off.abort(); site.enough.abort();
    void Promise.all([site.land, site.shown]).then(async ([w]) => { if (w) { await w.spoil(); this.p.spoilt(); } });
  }
}
