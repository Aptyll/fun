/** Finds that stay found, as '<map>/<chest>'. Kept for this visit; saved progress can fill it and listen through `keep`. */
const ids = new Set<string>();

export const found = {
  has: (id: string) => ids.has(id),
  add(id: string) { ids.add(id); this.keep?.([...ids]); },
  fill(saved: Iterable<string>) { ids.clear(); for (const id of saved) ids.add(id); },
  /** Set by whoever saves the game. */
  keep: undefined as ((all: string[]) => void) | undefined,
};
