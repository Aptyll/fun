/** Small things this browser has seen happen once, such as a line shown or a control learned. Not progress: a new game keeps them (see src/game/save.ts). */
export class Noted {
  private all = new Set<string>();

  /** `fresh` starts from nothing, whatever was stored. */
  constructor(private key: string, fresh = false) {
    if (fresh) return;
    try { for (const id of JSON.parse(localStorage.getItem(key) ?? '[]')) this.all.add(id); } catch { /* private window or damaged: start afresh */ }
  }

  has(id: string) { return this.all.has(id); }

  add(id: string) {
    if (this.all.has(id)) return;
    this.all.add(id);
    try { localStorage.setItem(this.key, JSON.stringify([...this.all])); } catch { /* private window: lasts for this visit */ }
  }
}
