import { box } from './panel';
import { open } from './screens';

/** Shown in a tab whose turn is over because the game was opened again: it stands still and stores nothing, so progress lives in one place. */
export function elsewhere() {
  const root = box('elsewhere', 'Playing in another tab', '<p class="ui-text">The game is open somewhere else in this browser. Your progress is safe there.</p>', '<button class="ui-item" autofocus>Play here instead</button>');
  root.querySelector('button')!.onclick = () => location.reload();
  open(root, { back: null });
}
