import type { MapDef } from './map';
import { autumn } from './autumn';
import { town } from './town';
import { bellfrost } from './bellfrost';
import { moonwater } from './moonwater';
import { reach } from './reach';
import { glasswood } from './glasswood';

/** Hearthwick is not finished. Until it is, only addresses with `?hearthwick` have it on the road; `?map=hearthwick` opens it anywhere. */
const soon = new URLSearchParams(location.search).has('hearthwick') ? [town] : [];

/** Every map, in the order of the Lamp Road. A new one also needs an island on the travel map: see src/ui/atlas.ts. */
export const ROUTE: MapDef[] = [
  autumn,
  ...soon,
  bellfrost,
  moonwater,
  reach,
  glasswood,
];

export const FIRST = ROUTE[0];
export const MAPS: Record<string, MapDef> = Object.fromEntries([autumn, town, ...ROUTE].map((m) => [m.id, m]));
export const after = (m: MapDef) => ROUTE[(ROUTE.indexOf(m) + 1) % ROUTE.length];
