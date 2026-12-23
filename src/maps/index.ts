import type { MapDef } from './map';
import { autumn } from './autumn';
import { bellfrost } from './bellfrost';
import { glasswood } from './glasswood';

/** Every map, in travel order: each teleporter leads to the next, and the last leads back to the first. */
const ROUTE: MapDef[] = [
  autumn,
  bellfrost,
  glasswood,
];

export const FIRST = ROUTE[0];
export const MAPS: Record<string, MapDef> = Object.fromEntries(ROUTE.map((m) => [m.id, m]));
export const after = (m: MapDef) => ROUTE[(ROUTE.indexOf(m) + 1) % ROUTE.length];
