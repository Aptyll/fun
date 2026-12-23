import { choices } from '../classes/classes';
import { become, own, playing } from '../classes/who';
import { wipe } from '../game/save';
import { link } from './choices';
import { panel } from './panel';

/** Asks before it erases anything. Settings, keys and what the player learned about the controls stay. */
export function newGame() {
  const all = choices(), who = all.length > 1 ? all.find((c) => c.id === playing)?.name : undefined;
  const p = panel('newgame', 'Start over?', `<p class="ui-text ui-soft" style="text-align:center">This erases ${who ? `the ${who}'s` : 'your'} gear, abilities and quests for good.</p>`);
  link(p.root, 'Erase and start over', () => {
    wipe();
    try { localStorage.removeItem(own('story-seen')); } catch { /* nothing stored */ } // the first lines of each place, shown again
    become(playing); // loads the page anew and goes straight in
  });
  p.show();
  p.root.querySelector<HTMLElement>('[data-back]')!.focus(); // the safe answer is the one already chosen
}
