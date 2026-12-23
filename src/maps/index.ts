import type { MapDef } from './map';
import { autumn } from './autumn';
import { glasswood } from './glasswood';

export const MAPS: Record<string, MapDef> = Object.fromEntries([autumn, glasswood].map((m) => [m.id, m]));
export const FIRST = autumn;
