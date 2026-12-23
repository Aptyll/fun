import type { MapDef } from './map';
import { autumn } from './autumn';
import { town } from './town';
import { bellfrost } from './bellfrost';
import { moonwater } from './moonwater';
import { reach } from './reach';
import { glasswood } from './glasswood';

/** Every map, in the order of the Lamp Road. A new one also needs an island on the travel map: see src/ui/atlas.ts. */
export const ROUTE: MapDef[] = [
  autumn,
  town,
  bellfrost,
  moonwater,
  reach,
  glasswood,
];

export const FIRST = ROUTE[0];
export const MAPS: Record<string, MapDef> = Object.fromEntries(ROUTE.map((m) => [m.id, m]));
export const after = (m: MapDef) => ROUTE[(ROUTE.indexOf(m) + 1) % ROUTE.length];
