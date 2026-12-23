import { read, write } from '../game/save';

/** How far one quest has come. `step` counts up and what it means is up to the quest; `found` marks single things done, such as lamps lit. */
export interface Progress { step: number; found: number[] }

/** Quest progress, kept between visits. */
export class QuestLog {
  private all: Record<string, Progress> = {};

  constructor() {
    const saved = (read('quests', [(o) => o]) ?? this.early()) as { all?: Record<string, Partial<Progress>> } | null;
    for (const [id, p] of Object.entries(saved?.all ?? {})) if (Number.isInteger(p?.step) && Array.isArray(p.found)) this.all[id] = { ...p, step: p.step!, found: p.found };
  }

  of(id: string): Progress { return (this.all[id] ??= { step: 0, found: [] }); }

  save() { write('quests', { version: 1, all: this.all }); }

  /** The first days of the game kept quests in an entry of their own. */
  private early() { try { return { all: JSON.parse(localStorage.getItem('fun.quests') ?? '{}') }; } catch { return null; } }
}
