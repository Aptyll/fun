/**
 * How the sounds of the game share the ear. Every sound finds its place by the start of its name, so a new one that is named
 * well needs nothing here: `warn.` for anything that says a blow is coming, `enemy.` for what enemies do besides, `boss.`, `hit.` and so on.
 * Measure a change with tools/mix.mjs and tools/mix_report.py; docs/SOUND.md has the targets.
 */
export interface Place {
  /** Who gives way when too much sounds at once: the lowest rank first, then the softest. */
  rank: number;
  /** Louder or softer than it was made, in dB. */ trim?: number;
  /** How many of this family may sound at once. The oldest gives way. */ most?: number;
  /** Seconds in which the same sound is not started again, where the sound itself asks for less. */ gap?: number;
  /** Past the leveller that holds crowds of effects together, so nothing pushes it down. */ front?: boolean;
  /** Everything else makes room while it sounds. */ clears?: boolean;
  /** Sign of a fight: ambience and small sounds step back for some seconds. */ fight?: boolean;
  /** dB softer in the thick of a fight. */ shy?: number;
}

const PLACES: Record<string, Place> = {
  'warn.': { rank: 5, trim: 5, most: 2, front: true, clears: true, fight: true },
  'warn.slam': { rank: 5, trim: 7, most: 2, front: true, clears: true, fight: true }, // a low growl, easily covered
  hurt: { rank: 4, trim: 3, front: true, fight: true },
  fall: { rank: 4, front: true },
  rise: { rank: 4, front: true },
  heal: { rank: 4 },
  'loot.land.legendary': { rank: 4, front: true },
  'loot.take.legendary': { rank: 4, front: true },
  'ui.': { rank: 4, trim: 3 },
  'ui.upgrade': { rank: 4 },
  'puzzle.': { rank: 3 },
  'wake.': { rank: 4 }, // a village and its great lamp
  'dough.': { rank: 3 }, 'knock.': { rank: 3 }, // in the dark, before it wakes
  'boss.': { rank: 3, most: 5, fight: true },
  'boss.step': { rank: 1, trim: -3, most: 2 },
  'hit.': { rank: 2, most: 5, fight: true },
  swing: { rank: 2, most: 4 },
  slam: { rank: 2 },
  wave: { rank: 2 },
  'legend.': { rank: 2, most: 3 },
  'guard.': { rank: 3 },
  'star.': { rank: 3, most: 5 },
  'watch.': { rank: 3 },
  'watch.flare': { rank: 1, most: 2, shy: 2 }, // it answers every blow, so it stays behind them
  'break.': { rank: 2, most: 4 },
  'loot.': { rank: 2, most: 5 },
  'chest.': { rank: 1, shy: 6 },
  'chest.shut': { rank: 1, shy: 6, gap: 1.2 }, // a sealed chest beside a fight is struck by every swing
  'pet.': { rank: 0, most: 2, shy: 6 }, // company, never in the way
  'enemy.': { rank: 1, most: 5 },
  'enemy.step.': { rank: 0, most: 2, shy: 4 },
  'enemy.prismsnail.beam': { rank: 3 }, // both last as long as the danger does
  'enemy.dunedelver.tunnel': { rank: 3 },
  'event.caravan.hoof': { rank: 0, most: 3, shy: 4 },
  'event.caravan.roll': { rank: 0, most: 1, shy: 4 },
  'step.': { rank: 0, trim: -4, most: 3, shy: 4 },
  'step.grass': { rank: 0, trim: -9, most: 3, shy: 4 },
  'hit.leaf': { rank: 2, trim: -5, most: 3, fight: true },
  'break.leaf': { rank: 2, trim: -9, most: 2 },
};
const OTHER: Place = { rank: 2 };
const starts = Object.keys(PLACES).sort((a, b) => b.length - a.length);

/** The longest start that fits the name decides. */
export const placeOf = (name: string): Place => PLACES[starts.find((s) => name.startsWith(s)) ?? ''] ?? OTHER;

/** What a warning asks of the others for as long as it sounds. Music only gives up the middle, where warnings speak, so it does not seem to pump. */
export const ROOM = { effects: -6, music: -3, musicAt: 650, musicWide: 0.5 };
/** The leveller on effects: above `from` dB, every `ratio` dB more comes out as one. */
export const LEVELLER = { from: -13, ratio: 2.5, attack: 0.004, release: 0.16 };
/** In a fight: ambience steps back this many dB, and returns after `calm` seconds without a blow. */
export const FIGHT = { ambience: -4, calm: 4, blows: 5 };
/** Warm before clear: Noah heard the first version as static and very sharp. Air loses all above `air` Hz, effects lose `sharpDown` dB above `sharp` Hz. */
export const SOFT = { air: 2200, airDown: 0, sharp: 3000, sharpDown: -7 };
