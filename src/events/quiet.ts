import { MAPS } from '../maps';
import { found } from '../props/found';
import type { QuestLog } from '../quests/log';

/**
 * The first hour belongs to its story: until the great lamp of Hearthwick burns, nothing begins by itself in any land.
 * Where that village does not exist yet, freeing the Gatewarden, who bars the way to it, counts instead.
 */
export const quiet = (log: QuestLog) => (MAPS.hearthwick ? log.of('village:hearthwick').step < 1 : !found.has('boss/gatewarden', 1));
