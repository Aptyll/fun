import { choices, type HeroClass } from '../classes/classes';
import { become, playing } from '../classes/who';
import { any } from '../game/save';
import { url } from '../world/files';
import { close, open } from './screens';

const CSS = `
[data-screen='heroes'] .ui-panel { width: min(100%, calc(56px + var(--n) * 250px)); }
[data-screen='heroes'] .ui-choices { gap: 10px; align-items: stretch; margin-bottom: 14px; }
[data-screen='heroes'] .ui-choices .ui-item { flex: 1 1 0; display: grid; grid-template-rows: auto auto 1fr auto; align-content: start; padding: 14px 12px 12px; }
[data-screen='heroes'] .ui-choices .ui-item::before { inset: 0; clip-path: none; background: linear-gradient(#f0c87830, #b8713a90); box-shadow: inset 0 0 0 2px var(--gold); }
[data-screen='heroes'] img { display: block; width: 100%; height: auto; max-height: 46vh; aspect-ratio: 21 / 20; object-fit: contain; }
[data-screen='heroes'] b { font: 400 29px/1.1 var(--display); }
[data-screen='heroes'] .about { margin: 6px 0 10px; color: var(--ink-soft); font-size: 17px; line-height: 1.25; text-wrap: balance; }
[data-screen='heroes'] .state { color: var(--gold); font-size: 17px; }
[data-screen='heroes'] .ui-choices .ui-item:focus-visible, [data-screen='heroes'] .ui-item:focus-visible .about { color: var(--ink); }`;

/** More than one hero to choose from. */
export const several = () => choices().length > 1;

const card = (c: HeroClass) => `<button class="ui-item" data-hero="${c.id}" aria-pressed="${c.id === playing}"${c.id === playing ? ' autofocus' : ''}>
  <img src="${url(`classes/${c.id}.webp`)}" alt="" width="420" height="400"><b>${c.name}</b><span class="about">${c.about}</span><span class="state">${any(c.id) ? 'Continue' : 'New game'}</span></button>`;

/** The screen where a player chooses whom to play. Each hero keeps their own gear and progress. `stay` runs when it is the one already here. */
export function heroes(stay: () => void) {
  const root = document.createElement('section'), all = choices();
  root.dataset.screen = 'heroes';
  root.className = 'ui-dim';
  root.setAttribute('aria-label', 'Choose a hero');
  root.style.setProperty('--n', `${all.length}`);
  root.innerHTML = `<style>${CSS}</style><div class="ui-panel"><h2 class="ui-heading">Choose a hero</h2>
    <div class="ui-choices" role="group" aria-label="Heroes">${all.map(card).join('')}</div>
    <div class="ui-list"><button class="ui-item" data-back>Back</button></div></div>`;
  const leave = () => { close(root); root.remove(); };
  root.querySelector<HTMLElement>('[data-back]')!.onclick = leave;
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-hero]')) b.onclick = () => {
    const c = all.find(({ id }) => id === b.dataset.hero)!;
    if (c.id === playing) { leave(); stay(); } else become(c.id);
  };
  open(root, { back: leave });
}
