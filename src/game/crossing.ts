import * as THREE from 'three';
import { after, ROUTE } from '../maps';
import type { MapDef } from '../maps/map';
import { type Causeway, deckAt, MIST, onDeck } from '../world/causeway';

/** A way off this land on foot: the bridge, the land it leads to, and the bridge a walker comes out on there. */
export interface Crossing { from: Causeway; to: MapDef; onto?: Causeway }

/** The bridges a land has, and where they lead. The order of ROUTE decides, so a land put in between takes its place by itself. */
export function crossings(m: MapDef): Crossing[] {
  const i = ROUTE.indexOf(m), out: Crossing[] = [];
  if (m.roads?.back && i > 0) out.push({ from: m.roads.back, to: ROUTE[i - 1], onto: ROUTE[i - 1].roads?.on });
  if (m.roads?.on && i < ROUTE.length - 1) out.push({ from: m.roads.on, to: after(m), onto: after(m).roads?.back });
  return out;
}

/** Where someone who crosses on foot appears, already on their way in. */
export function landing({ to, onto }: Crossing) {
  if (!onto) return to.arrive;
  const [x, z] = onDeck(onto, MIST.from);
  return { x, z, heading: onto.heading + Math.PI };
}

/** The part of a crossing nobody has to steer: walking into the mist, and out of it again on the other side. */
export class Walker {
  /** Which way the hero walks by themselves, or null while the player decides. */
  steer: THREE.Vector3 | null = null;
  private leaving: Crossing | null = null;
  private entering: Causeway | null = null;
  private map: MapDef | null = null;
  private ways: Crossing[] = [];
  private fetched = new Set<string>();
  private time = 0;

  /** `near` is called once per land when the hero comes close to a bridge that leads there, `into` when the mist has closed round them. */
  constructor(private near: (to: MapDef) => void, private closing: (way: Crossing) => void, private into: (way: Crossing) => void) {}

  /** The hero stands on the far end of a bridge and walks ashore. */
  ashore(c: Causeway) { this.leaving = null; this.entering = c; this.head(c, -1); }
  /** Gives the player control back. */
  stop() { this.leaving = this.entering = this.steer = null; }

  private head(c: Causeway, way: 1 | -1) { this.steer = new THREE.Vector3(Math.sin(c.heading) * way, 0, Math.cos(c.heading) * way); this.time = 0; }

  update(dt: number, map: MapDef, hero: { pos: THREE.Vector3; down: boolean }) {
    if (map !== this.map) { this.map = map; this.ways = crossings(map); }
    if (hero.down) { this.stop(); return; }
    this.time += dt;
    if (this.entering && (deckAt(this.entering, hero.pos.x, hero.pos.z).along < MIST.free || this.time > 4)) this.stop();
    if (this.leaving) {
      // a bridge is straight, but whoever walks along its edge is led back to the middle
      const { from } = this.leaving, d = deckAt(from, hero.pos.x, hero.pos.z), [x, z] = onDeck(from, d.along + 4);
      this.steer!.set(x - hero.pos.x, 0, z - hero.pos.z).normalize();
      if (d.along > MIST.deep || this.time > 2.5) { const way = this.leaving; this.stop(); this.into(way); }
      return;
    }
    for (const w of this.ways) {
      const d = deckAt(w.from, hero.pos.x, hero.pos.z);
      if (Math.hypot(d.along, d.side) < 26 && !this.fetched.has(w.to.id)) { this.fetched.add(w.to.id); this.near(w.to); }
      if (this.entering || d.along < MIST.turn || d.along > 40 || Math.abs(d.side) > 3) continue;
      this.leaving = w;
      this.head(w.from, 1);
      this.closing(w);
    }
  }
}
