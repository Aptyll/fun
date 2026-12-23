import { close, open } from './screens';

/** A named box over the darkened world with a way back. Rebuilt on every opening, so it always shows the current state. `gone` runs once it is closed. */
export function panel(name: string, heading: string, body: string, gone?: () => void) {
  const root = document.createElement('section');
  root.dataset.screen = name;
  root.className = 'ui-dim';
  root.setAttribute('aria-label', heading);
  root.innerHTML = `<div class="ui-panel"><h2 class="ui-heading">${heading}</h2>${body}<div class="ui-list"><button class="ui-item" data-back>Back</button></div></div>`;
  const leave = () => { close(root); root.remove(); gone?.(); };
  root.querySelector<HTMLElement>('[data-back]')!.onclick = leave;
  return { root, leave, show: () => open(root, { back: leave }) };
}
