import { sounds } from '../audio/sounds';
import { played } from '../game/clock';
import { CAP } from '../game/levels';
import type { Forms } from '../hero/forms';
import type { Place } from '../hero/paths';
import { busy, close, isOpen, open } from './screens';

const CSS = `
[data-screen='abilities'] .ui-panel { width: min(100%, 1260px); }
[data-screen='abilities'] .ways { display: grid; grid-template-columns: max-content 1fr; align-items: center; gap: 6px 16px; margin: 0 0 18px; }
[data-screen='abilities'] .ways h3 { margin: 0; font: 400 25px/1.1 var(--display); color: var(--ink-soft); }
[data-screen='abilities'] .gives { margin: -12px 0 14px; text-align: center; font-size: 16px; color: var(--ink-soft); }
[data-screen='abilities'] .gives:empty { display: none; }
[data-screen='abilities'] .ways h3.set { color: var(--gold); }
[data-screen='abilities'] .ui-choices { gap: 8px; align-items: stretch; }
[data-screen='abilities'] .ui-choices .ui-item { flex: 1 1 0; padding: 6px 20px 8px; }
[data-screen='abilities'] .ui-choices .ui-item b { display: block; font-weight: 500; }
[data-screen='abilities'] .ui-choices .ui-item span { display: block; color: var(--ink-soft); font-size: 16px; line-height: 1.25; text-wrap: balance; }
[data-screen='abilities'] .ui-choices .ui-item:focus-visible span { color: #4a2a22; }
[data-screen='abilities'] .ui-item[aria-disabled='true'] { opacity: .5; }
[data-screen='abilities'] .ways [hidden] { display: none; }
[data-screen='abilities'] .state { margin: -8px 0 20px; text-align: center; color: var(--ink-soft); }
[data-screen='abilities'] .state.free { color: var(--gold); }
[data-screen='abilities'] .way { width: 220px; height: 6px; margin: 8px auto 0; clip-path: var(--point); background: linear-gradient(90deg, #b8713a, #f0c878 var(--v), #4d3a44 var(--v)); }
#newability { position: fixed; left: 50%; bottom: 62px; transform: translateX(-50%); color: var(--gold); font: 500 18px/1.2 var(--text); text-shadow: 0 1px 5px #1b1320, 0 0 2px #1b1320; pointer-events: none; opacity: 0; transition: opacity .5s; }
#newability.on { opacity: 1; }
body:has(#newability.on) #hint { opacity: 0 !important; } /* both use the same line */
[data-title] #newability { opacity: 0; }`;

/** The screen where the player places sparks and makes the choices they open, and the line that says one is waiting. A plain list until the practice yard takes its place. */
export class AbilityScreen {
  private root = document.createElement('section');
  private note = document.createElement('div');
  private line = '';

  constructor(private forms: Forms) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    const { root, note } = this;
    root.dataset.screen = 'abilities';
    root.className = 'ui-dim';
    root.setAttribute('aria-label', 'Abilities');
    root.innerHTML = `<div class="ui-panel"><h2 class="ui-heading">Abilities</h2><div class="state"><div class="words" role="status"></div><div class="way"></div></div><div class="gives"></div>
      <div class="ways"></div>
      <div class="ui-list"><button class="ui-item" data-back>Back</button></div></div>`;
    root.querySelector<HTMLElement>('[data-back]')!.onclick = () => close(root);
    root.querySelector<HTMLElement>('.ways')!.onclick = (e) => {
      const { place, choice, back } = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset ?? {};
      if (place && !(back ? forms.back(place as Place) : choice!.startsWith('put.') ? forms.put(choice!.slice(4) as never) : forms.take(place as Place, choice!))) sounds.play('ui.deny');
    };
    note.id = 'newability';
    document.body.append(note);
    forms.watch(() => this.show());
    this.show();
  }

  toggle() { if (isOpen(this.root)) close(this.root); else if (!busy()) this.open(); }

  open() { this.show(); open(this.root); }

  private show() {
    const { forms, root } = this, { sparks, experience: xp, level } = forms, places: [Place, string][] = [...forms.list.map((a): [Place, string] => [a.role, a.name]), ['heart', 'Heart']];
    const waits = places.some(([p]) => forms.waits(p)), held = document.activeElement as HTMLElement | null, { place: was, choice: at } = held?.dataset ?? {};
    root.querySelector('.ways')!.innerHTML = places.map(([place, name]) => {
      const steps = forms.path(place).filter((s) => s.state !== 'later'), two = place === 'heart' ? [] : forms.known(place), button = (id: string, on: boolean, off: boolean, name: string, does = '') => `<button class="ui-item" data-place="${place}" data-choice="${id}" aria-pressed="${on}" aria-disabled="${off}"><b>${name}</b><span>${does}</span></button>`;
      const rows = [...(two.length > 1 ? [two.map((a) => button(`put.${a.move}`, forms.list.includes(a), false, a.name, a.does)).join('')] : []), ...steps.map((s) => s.options.map((o) => button(o.id, s.taken === o.id, s.state === 'spark', o.name, o.does)).join(''))];
      return rows.map((r, i) => `<h3 class="${steps[0]?.taken ? 'set' : ''}">${i ? '' : name}</h3><div class="ui-choices" role="group" aria-label="${name}">${r}</div>`).join('') + (forms.lit(place) ? `<h3></h3><button class="ui-item ui-small" data-place="${place}" data-back="1">Take the last spark back</button>` : '');
    }).join('');
    if (was) root.querySelector<HTMLElement>(`[data-place="${was}"][data-choice="${at}"]`)?.focus();
    const words = root.querySelector('.words')!, way = root.querySelector<HTMLElement>('.way')!, time = played();
    words.textContent = waits ? (sparks > 1 ? `${sparks} sparks to place` : sparks ? 'One spark to place' : 'A choice to make') : xp ? `Level ${level}. Beat enemies to reach the next` : `Level ${CAP}, the highest there is`;
    words.parentElement!.classList.toggle('free', waits);
    way.hidden = waits || !xp;
    way.style.setProperty('--v', `${Math.round((xp ? xp.have / xp.need : 1) * 100)}%`);
    root.querySelector('.gives')!.textContent = ['Change your choices whenever you like.', time ? `Played: ${time}.` : ''].filter(Boolean).join(' ');
    const { fresh, offered } = forms, line = fresh ? `skill${forms.list.findIndex((a) => a.move === fresh) + 1}|New ability: ${forms.list.find((a) => a.move === fresh)!.name}` : offered ? `forms|New ability: ${offered.name}` : waits ? 'forms|A spark to place' : '';
    if (offered && isOpen(root)) forms.tried(offered.move);
    if (line && line !== this.line) { // one thing at a time, and the ability first
      const [use, words] = line.split('|');
      this.note.innerHTML = `${words} &nbsp;<span class="ui-key"><button-hint for="${use}"></button-hint></span>`;
      this.line = line;
    }
    this.note.classList.toggle('on', !!line);
  }
}
