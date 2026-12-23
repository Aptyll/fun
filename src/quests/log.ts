/** How far one quest has come. `step` counts up and what it means is up to the quest; `found` marks single things done, such as lamps lit. */
export interface Progress { step: number; found: number[] }

const KEY = 'fun.quests';
/** The main quest of each map, and the step at which it is finished. */
const MAIN: Record<string, [id: string, done: number]> = { autumn: ['road', 2], bellfrost: ['bell', 4], moonwater: ['water', 3], reach: ['ship', 4], glasswood: ['glass', 3] };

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

  /** Whether the main quest of a map is finished, whichever map is being played. */
  restored(map: string): boolean { const m = MAIN[map]; return !!m && (this.all[m[0]]?.step ?? 0) >= m[1]; }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.all)); } catch { /* the quest still works, it just is not remembered */ } }
}
