import type { MapDef } from './map';
import { autumn } from './autumn';
import { moonwater } from './moonwater';

export const MAPS: Record<string, MapDef> = Object.fromEntries([autumn, moonwater].map((m) => [m.id, m]));
export const FIRST = autumn;
