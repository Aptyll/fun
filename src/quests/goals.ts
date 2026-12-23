import { found } from '../props/found';
import { STEPS } from '../story/firsthour';
import { AT_GATE, hasHearthwick, hasWick, HEARD, HEARTHWICK, Tale } from './hearthwick';
import type { Progress, QuestLog } from './log';
import { villageLit } from './villages';

/** The next step of the main quest: what to do, and who it is for. */
export interface Goal { aim: string; why: string }

const goal = (aim: string, why: string): Goal => ({ aim, why });
const free = (boss: string) => found.has(`boss/${boss}`);

/** One for each land, from what is saved. Every step has a line, also the first, because a player may walk past the one who would explain it. */
const GOALS: Record<string, [id: string, next: (p: Progress) => Goal | null]> = {
  autumn: ['road', ({ step, found: lit }) => {
    if (step >= 2) return free('gatewarden') ? goal('Travel on to Bellfrost', 'The bell that called people home there has gone silent.') : goal('Free the Gatewarden, where the road ends', 'It still turns everyone back into the mist.');
    if (lit.length >= 4) return goal('Go back to Barnaby', 'The road is lit, but his own lantern is cold.');
    return step || lit.length ? goal(`Light the four lamps on the road (${lit.length} of 4)`, 'Barnaby’s neighbours are lost in the mist and need a light to walk to.') : goal('Talk to Barnaby, the old tortoise', 'He found his way out of the mist. His neighbours did not.');
  }],
  bellfrost: ['bell', ({ step, found: home }) => [
    goal('Talk to Ansel, the bear by the cabin', 'He used to ring the bell that called people home.'),
    goal('Strike the great bell, across the ice', 'Travellers are lost in the snow, and the bell is all they can follow.'),
    goal(`Keep the bell ringing (${home.length} of 4 are here)`, 'The lost only walk while they can hear it.'),
    goal('Go back to Ansel at the cabin', 'Everyone is in from the snow.'),
  ][step] ?? goal('Travel on to Moonwater Gardens', 'Water is shut in there while others go thirsty.')],
  moonwater: ['water', ({ step, found: open }) => [
    goal('Talk to Hester, the heron by the lily pool', 'Her garden is drowning, and nobody below it has water.'),
    goal(`Open the water gates (${open.length} of 3)`, 'The water kept here belongs to everyone down the valley.'),
    goal('Go back to Hester by the lily pool', 'The water is running again.'),
  ][step] ?? goal('Travel on to Golden Reach', 'A ship turned back there for a family, and never got home.')],
  reach: ['ship', ({ step, found: fitted }) => [
    goal('Talk to Tamsin at the stranded ship', 'Her crew turned back for the last family, and the wind put them down.'),
    goal(`Bring back the launch’s fan and sail (${fitted.length} of 2)`, 'It can fetch the people still lost in the sand.'),
    goal('Light the launch with your flame', 'It always comes home to whoever lit it.'),
    goal('Go back to Tamsin at the ship', 'The launch is bringing the lost family home.'),
  ][step] ?? goal('Travel on to Glasswood', 'All the light that was taken from the road is down there.')],
  glasswood: ['glass', ({ step }) => {
    if (free('snuffer')) return null;
    return [
      goal('Talk to Umber, the old mole by the spring', 'She taught Tallow, who took the light from the road.'),
      goal('Turn the three glasses to pass the daylight on', 'Umber wants to send Tallow a little light, in the dark down there.'),
      goal('Go back to Umber by the spring', 'The daylight has reached Tallow.'),
    ][step] ?? goal('Face the Great Snuffer, deep in the cave', 'Tallow sits inside it with all the light of the road.');
  }],
};

/** The road to Hearthwick and the village itself share one story, so either may be reached first. */
const HOMEWARD: Record<string, (p: Progress) => Goal> = {
  autumn({ step, found: seen }) {
    if (villageLit(HEARTHWICK)) return step >= Tale.Onward ? STEPS.oswin : goal('Go back to Hearthwick', 'Its people are home, but Nell is still looking at the road.');
    if (hasWick()) return goal('Go through the gate to Hearthwick', 'You carry the wick, the cord its great lamp burns on.');
    return seen.includes(AT_GATE) ? STEPS.gate : STEPS.west;
  },
  [HEARTHWICK]({ step, found: heard }) {
    if (villageLit(HEARTHWICK)) return step >= Tale.Onward ? STEPS.oswin : goal('Talk to Nell', 'She is still looking at the road.');
    if (hasWick()) return STEPS.light;
    return heard.includes(HEARD) ? STEPS.wick : goal('Go to the small fire', 'Someone is still here.');
  },
};

/** What the player should do next in a land, or null when nothing is left. */
export function goalOf(map: string, log: QuestLog): Goal | null {
  if (HOMEWARD[map] && (map === HEARTHWICK || hasHearthwick())) return HOMEWARD[map](log.peek(HEARTHWICK));
  const g = GOALS[map];
  return g ? g[1](log.peek(g[0])) : null;
}
