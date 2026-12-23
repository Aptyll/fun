import { StarStorm } from './stars/storm';
import { caravan } from './caravan/caravan';
import type { Ctx, WorldEvent } from './event';
import { hill } from './hill/hill';

/** Every kind of world event. A new one is a folder beside this file and a line here. */
export const ALL: ((ctx: Ctx) => WorldEvent)[] = [
  (ctx) => new StarStorm(ctx),
  hill,
  caravan,
];
