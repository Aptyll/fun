import { walk } from '../game/walk';

/** Finds that stay found, as '<map>/<chest>'. On later walks along the road everything is there again, so those end in '@<walk>'. Kept for this visit; saved progress can fill it and listen through `keep`. */
const ids = new Set<string>(), on = (id: string, n: number) => (n > 1 ? `${id}@${n}` : id);

export const found = {
  /** On the walk the hero is on, or on another one. */
  has: (id: string, n = walk.now) => ids.has(on(id, n)),
  add(id: string) { ids.add(on(id, walk.now)); this.keep?.([...ids]); },
  fill(saved: Iterable<string>) { ids.clear(); for (const id of saved) ids.add(id); },
  /** Set by whoever saves the game. */
  keep: undefined as ((all: string[]) => void) | undefined,
};
