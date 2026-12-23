/** How far one quest has come. `step` counts up and what it means is up to the quest; `found` marks single things done, such as lamps lit. */
export interface Progress { step: number; found: number[] }

const KEY = 'fun.quests';

/** Quest progress, kept between visits. One plain object, so it can move into a shared save later. */
export class QuestLog {
  private all: Record<string, Progress> = {};

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Partial<Progress>>;
      for (const [id, p] of Object.entries(saved)) if (Number.isInteger(p?.step) && Array.isArray(p.found)) this.all[id] = { step: p.step!, found: p.found };
    } catch { /* private browsing or a damaged save: start fresh */ }
  }

  of(id: string): Progress { return (this.all[id] ??= { step: 0, found: [] }); }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.all)); } catch { /* the quest still works, it just is not remembered */ } }
}
