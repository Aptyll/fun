import type { QuestLog } from '../quests/log';
import { read, write } from './save';

const SECTION = 'places';
const saved = read(SECTION);
const reached = new Set<string>(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []);

/** Whether the hero has ever been to a map, by its id. */
export const been = (id: string) => reached.has(id);

/** The hero stands on a map. `keep` remembers it for later visits; leave it out when the address chose the map, not the player. */
export function arrive(id: string, keep = false) {
  reached.add(id);
  if (keep) write(SECTION, [...reached]);
}

/** The first place along the road the hero has not seen yet, if any is left. The travel map names it, but only the way on leads there. */
export const ahead = (route: { id: string }[]) => route.find((m) => !reached.has(m.id))?.id;

/** The main quest of a map is finished, so its lamp burns. */
export const restored = (log: QuestLog & { restored?(id: string): boolean }, id: string) => log.restored?.(id) ?? (id === 'autumn' && log.of('road').step >= 2);
