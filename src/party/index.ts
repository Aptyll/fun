import type { Input } from '../input/input';
import { bossEvents } from '../boss/events';
import { DIFFICULTY } from '../game/difficulty';
import type { Health } from '../game/health';
import { read, write } from '../game/save';
import { AskCard } from './ask';
import { Frames } from './frames';
import { type Leader, type Member, Party } from './party';

export { Party, type Member, type Answer, type Reason, type Voice, PLACES } from './party';

const STEPS = [(o: object) => ({ members: [], ...o, version: 1 })];

interface Parts {
  hero: Leader; input: Input;
  /** Told how many are with the player, so that enemies get up tougher. */ enemies: { company: number };
  /** The boss of this map. */ boss: () => { health: Health } | null | undefined;
  /** The talk button already has something to do here. */ taken: () => boolean;
  /** Progress is stored. */ keep: boolean;
  /** Goes above this element. */ before: Element;
}

/** The party with everything around it: frames, the card, what is stored, and enemies that get tougher with it. */
export function setupParty({ hero, input, enemies, boss, taken, keep, before }: Parts) {
  const party = new Party(hero), frames = new Frames(party, hero, before), card = new AskCard(party, input, taken, before);
  const saved = keep ? read('party', STEPS) as { members?: unknown } | null : null;
  let waiting = Array.isArray(saved?.members) ? saved.members.filter((id): id is string => typeof id === 'string') : [];
  party.watch((c) => {
    if (c !== 'members') return;
    enemies.company = party.members.length;
    // those who have not been found yet keep their places in the save
    if (keep) write('party', { version: STEPS.length, members: [...new Set([...party.members.map((m) => m.id), ...waiting])] });
  });
  bossEvents.addEventListener('start', () => boss()?.health.raise(1 + DIFFICULTY.party * party.members.length));
  return {
    party,
    /** Whether this one was with the player last time and has not come back yet. */
    expects: (id: string) => waiting.includes(id),
    /** Call once the adventurers are there: whoever was with the player last time takes their place again. */
    gather(find: (id: string) => Member | undefined) {
      const all = waiting.map(find).filter((m) => m !== undefined);
      waiting = [];
      party.gather(all);
    },
    update(dt: number) { party.update(dt); frames.update(dt); card.update(); },
  };
}
