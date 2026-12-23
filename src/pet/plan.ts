// What the lantern owlet can become. Pure facts: what it eats, how it grows and what each food makes of it. docs/PET.md explains the choices.

/** One treat for every land, in the order of the road. */
export const TREATS = ['apple', 'berry', 'lily', 'date', 'honey'] as const;
export type Treat = (typeof TREATS)[number];

export const TREAT: Record<Treat, { /** Map where it is found. */ map: string; name: string; many: string; land: string; /** What eating it most makes of the owlet. */ shape: string; /** What eating it second most does. */ colors: string }> = {
  apple: { map: 'autumn', name: 'Cliff apple', many: 'cliff apples', land: 'the Amber Cliffs', shape: 'a crest and tail of autumn leaves', colors: 'autumn red and orange' },
  berry: { map: 'bellfrost', name: 'Frostberry', many: 'frostberries', land: 'Bellfrost', shape: 'a thick snowy ruff', colors: 'snow white and ice' },
  lily: { map: 'moonwater', name: 'Lily seed', many: 'lily seeds', land: 'Moonwater Gardens', shape: 'a long tail of petals', colors: 'pearl and leaf green' },
  date: { map: 'reach', name: 'Sun date', many: 'sun dates', land: 'Golden Reach', shape: 'tall ears and wings like sails', colors: 'sand and gold' },
  honey: { map: 'glasswood', name: 'Honey drop', many: 'honey drops', land: 'Glasswood', shape: 'feathers of clear crystal', colors: 'honey and mint' },
};
export const treatOf = (map: string) => TREATS.find((t) => TREAT[t].map === map) ?? 'apple';

/** Treats eaten in all when each stage begins: about an hour of play, and about eight. */
export const STAGES = [0, 20, 150] as const;
export const STAGE_NAME = ['Hatchling', 'Fledgling', 'Grown'] as const;
export type Stage = 0 | 1 | 2;
export const stageOf = (fed: number) => (fed >= STAGES[2] ? 2 : fed >= STAGES[1] ? 1 : 0) as Stage;

/** What it looks like: how old it is, whose shape it has and whose colours. */
export interface PetLook { stage: Stage; shape: Treat; tint: Treat }

/** How much each meal fades with every later one, so its look can always be changed again. */
export const FADE = 0.94;
/** Share of the favourite the second food needs before it shows. */
const SHOWS = 0.22;

/** `taste`: how much of each food it still has in its feathers. */
export function lookOf(fed: number, taste: Record<Treat, number>): PetLook {
  const [first, second] = [...TREATS].sort((a, b) => taste[b] - taste[a]);
  return { stage: stageOf(fed), shape: first, tint: taste[second] > taste[first] * SHOWS ? second : first };
}
