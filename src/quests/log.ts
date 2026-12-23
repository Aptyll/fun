import { own } from '../classes/who';
import { read, write } from '../game/save';

/** How far one quest has come. `step` counts up and what it means is up to the quest; `found` marks single things done, such as lamps lit. */
export interface Progress { step: number; found: number[] }

/** The main quest of each map, and the step at which it is finished. */
const MAIN: Record<string, [id: string, done: number]> = { autumn: ['road', 2], bellfrost: ['bell', 4], moonwater: ['water', 3], reach: ['ship', 4], glasswood: ['glass', 3] };

/** Quest progress, kept between visits. */
export class QuestLog {
  private all: Record<string, Progress> = {};

  constructor() {
    const saved = (read('quests', [(o) => o]) ?? this.early()) as { all?: Record<string, Partial<Progress>> } | null;
    for (const [id, p] of Object.entries(saved?.all ?? {})) if (Number.isInteger(p?.step) && Array.isArray(p.found)) this.all[id] = { ...p, step: p.step!, found: p.found };
  }

  of(id: string): Progress { return (this.all[id] ??= { step: 0, found: [] }); }

  /** The same to read only: asking about a quest never begins it. */
  peek(id: string): Readonly<Progress> { return this.all[id] ?? { step: 0, found: [] }; }

  reached(id: string, step: number): boolean { return this.peek(id).step >= step; }

  /** Whether the light is back in a land, whichever map is being played. Hearthwick's lamp also lights the road that leads to it, across the Amber Cliffs. */
  restored(map: string): boolean {
    const m = MAIN[map];
    return this.reached(`village:${map}`, 1) || (!!m && this.reached(...m)) || (map === 'autumn' && this.reached('village:hearthwick', 1));
  }

  save() { write('quests', { version: 1, all: this.all }); }

  /** The first days of the game kept quests in an entry of their own. */
  private early() { try { return { all: JSON.parse(localStorage.getItem(own('fun.quests')) ?? '{}') }; } catch { return null; } }
}
