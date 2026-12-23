import type { Outcome } from '../event';

// What the living world may say about a caravan, and what it hears back. The event runs just as well when nobody says anything.

/** What it carries, and where to. */
export interface Manifest { id?: string; goods: string; to: string; /** Names of those who walk with it. */ walkers?: string[] }
/** How a journey ended. `passed`: it came through with nobody's help. */
export interface Report { outcome: Outcome; id?: string; /** Times it stood in the dark. */ stops: number; /** Whether the player came through an ambush with it, or lit its lamps. */ helped: boolean }

export const caravans = {
  /** The next one to come takes this along. */ next: null as Manifest | null,
  /** Told when one has arrived, or was cut short because the player left the land. */ report: null as ((r: Report) => void) | null,
};
