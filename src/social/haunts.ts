/** What a place to spend time at is for. */
export type HauntKind = 'bench' | 'fire' | 'stall' | 'smith' | 'well' | 'talk' | 'board' | 'oven' | 'post' | 'lamp' | 'meal';
/** A place in a map where somebody may stand or sit, looking along `heading`. A bench for two is two of them. */
export interface Haunt { x: number; z: number; heading: number; kind: HauntKind }

/** Places to be, one person each. Adventurers and villagers share them, so nobody sits on anybody's lap. */
export class Haunts {
  private held = new Map<Haunt, string>();
  constructor(readonly all: readonly Haunt[] = []) {}

  /** Claims the nearest free place of a kind (or any kind) for `who`, who lets go of their old one. Null when all are taken. */
  take(who: string, kind: HauntKind | null, near: { x: number; z: number }): Haunt | null {
    const d = (h: Haunt) => Math.hypot(h.x - near.x, h.z - near.z);
    const free = this.all.filter((h) => (!kind || h.kind === kind) && !this.held.has(h)).sort((a, b) => d(a) - d(b))[0];
    if (!free) return null;
    this.free(who);
    this.held.set(free, who);
    return free;
  }

  free(who: string) { for (const [h, w] of this.held) if (w === who) this.held.delete(h); }
  /** Who is there, by id. */
  at(h: Haunt) { return this.held.get(h) ?? null; }
}
