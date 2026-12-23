import { ROUTE } from '../maps';
import { found } from '../props/found';
import { villageLit } from '../quests/villages';

/**
 * The first hour belongs to its story: until the great lamp of Hearthwick burns, nothing begins by itself in any land.
 * While that village is not on the road yet (see maps/index.ts), freeing the Gatewarden, who bars the way to it, counts instead.
 */
export const quiet = () => (ROUTE.some((m) => m.id === 'hearthwick') ? !villageLit('hearthwick') : !found.has('boss/gatewarden', 1));
