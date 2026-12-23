import type { MapDef } from './map';
import { autumn } from './autumn';

export const MAPS: Record<string, MapDef> = Object.fromEntries([autumn].map((m) => [m.id, m]));
export const FIRST = autumn;
