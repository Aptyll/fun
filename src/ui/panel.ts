import { el } from './dom';
import { close, open } from './screens';

/** A named box over the darkened world, not yet on screen: a heading, `body`, and `ways` in and out as a list of buttons. */
export function box(name: string, heading: string, body: string, ways = '<button class="ui-item" data-back>Back</button>') {
  const root = el('section', 'ui-dim');
  root.dataset.screen = name;
  root.setAttribute('aria-label', heading);
  root.innerHTML = `<div class="ui-panel"><h2 class="ui-heading">${heading}</h2>${body}<div class="ui-list">${ways}</div></div>`;
  return root;
}

/** A box with a way back. Rebuilt on every opening, so it always shows the current state. `gone` runs once it is closed. */
export function panel(name: string, heading: string, body: string, gone?: () => void) {
  const root = box(name, heading, body), leave = () => { close(root); root.remove(); gone?.(); };
  root.querySelector<HTMLElement>('[data-back]')!.onclick = leave;
  return { root, leave, show: () => open(root, { back: leave }) };
}
