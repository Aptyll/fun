import type { QuestLog } from './log';

// Who is home again. This is the only record of it, kept with the quests (docs/QUESTS.md). It answers for every land, whichever one is being played.

let log: QuestLog | null = null;
type Heard = (id: string) => void;
const lit = new Set<Heard>(), home = new Set<Heard>();

/** Names the save that villages are kept in. */
export const keepVillages = (l: QuestLog) => { log = l; };

const has = (id: string) => !!log?.reached(id, 1);
/** Writes it down, then tells everyone who listens. False when it was so already. */
function mark(id: string, name: string, heard: Set<Heard>) {
  if (!log || has(id)) return false;
  log.of(id).step = 1;
  log.save(); // before any scene, so closing the game halfway loses nothing
  for (const f of [...heard]) f(name);
  return true;
}
const listen = (to: Set<Heard>, f: Heard) => { to.add(f); return () => { to.delete(f); }; };

/** Whether the great lamp of a land's village burns, by the id of its map. */
export const villageLit = (map: string) => has(`village:${map}`);
/** Lights it for good. Only the main quest calls this. */
export const lightVillage = (map: string) => mark(`village:${map}`, map, lit);
/** Runs `f` with the map's id at the moment a great lamp catches. Returns a way to stop listening. */
export const onVillageLit = (f: Heard) => listen(lit, f);

/** Whether someone who was lost has been found, by name: 'oswin'. */
export const isHome = (person: string) => has(`home:${person}`);
export const bringHome = (person: string) => mark(`home:${person}`, person, home);
/** Runs `f` with the person's name when they are found. */
export const onHome = (f: Heard) => listen(home, f);
