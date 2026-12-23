import type { Encounter, Kind, Spot } from '../../enemies/enemies';
import { at } from './plan';

/** An enemy at garden coordinates. Padcroaks belong in the water, where only their pad shows. */
const foe = (kind: Kind, u: number, v: number, elite = false): Spot => { const [x, z] = at(u, v); return { kind, x, z, elite }; };

/** Fights from the first pool to the fountain court: one grabber, two at the canal, one flower alone, then both kinds together. Side walks are harder. */
export const ENCOUNTERS: Encounter[] = [
  { at: at(-8.2, 1.2), wake: 2.6, waves: [[foe('padcroak', -8, -4.4)]] }, // between the arrival and Hester, who can both be left in peace
  { at: at(-21.6, 0), wake: 4.8, waves: [[foe('padcroak', -21.3, 3.6), foe('padcroak', -25.3, 0.6)]] },
  // the fountain court
  { at: at(-34, 0), wake: 6.8, level: 1, waves: [
    [foe('nightbloom', -33.2, -5)],
    [foe('padcroak', -39.4, 2.4), foe('padcroak', -34.6, 5.2), foe('padcroak', -30, -3.8)],
    [{ ...foe('nightbloom', -39.2, -1.8, true), power: 'tethered' }, foe('padcroak', -29.4, 3.2)],
  ] },
  // upper walk
  { at: at(-16, -13), wake: 5, level: 2, waves: [[foe('nightbloom', -14.4, -14), foe('padcroak', -10.4, -10.4)], [foe('padcroak', -6.4, -10.6)]] },
  // drowned lawn
  { at: at(-20, 13.6), wake: 5.8, level: 2, waves: [
    [foe('padcroak', -17, 11), foe('padcroak', -21.4, 11)],
    [foe('nightbloom', -25, 13.4), foe('padcroak', -18.6, 16)],
  ] },
  // west end
  { at: at(-47.6, 0), wake: 5.4, level: 2, waves: [[foe('padcroak', -46, -5.4), foe('nightbloom', -50.2, 0.8), foe('padcroak', -47.6, 4)]] },
];
