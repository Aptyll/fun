import { villageLit } from '../quests/villages';

/** The first hour belongs to its story: until the great lamp of Hearthwick burns, nothing begins by itself in any land. */
export const quiet = () => !villageLit('hearthwick');
