import { open } from './screens';

/** Shown in a tab whose turn is over because the game was opened again: it stands still and stores nothing, so progress lives in one place. */
export function elsewhere() {
  const root = document.createElement('section');
  root.dataset.screen = 'elsewhere';
  root.className = 'ui-dim';
  root.setAttribute('aria-label', 'Playing in another tab');
  root.innerHTML = `<div class="ui-panel"><h2 class="ui-heading">Playing in another tab</h2><p class="ui-text">The game is open somewhere else in this browser. Your progress is safe there.</p><div class="ui-list"><button class="ui-item" autofocus>Play here instead</button></div></div>`;
  root.querySelector('button')!.onclick = () => location.reload();
  open(root, { back: null });
}
