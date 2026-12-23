import { sounds } from '../audio/sounds';
import { played } from '../game/clock';
import { CAP, GIFTS, RANK } from '../game/levels';
import type { Ability, Forms } from '../hero/forms';
import { busy, close, isOpen, open } from './screens';

const CSS = `
[data-screen='abilities'] .ui-panel { width: min(100%, 1260px); }
[data-screen='abilities'] .ways { display: grid; grid-template-columns: max-content 1fr; align-items: center; gap: 6px 16px; margin: 0 0 18px; }
[data-screen='abilities'] .ways h3 { margin: 0; font: 400 25px/1.1 var(--display); color: var(--ink-soft); }
[data-screen='abilities'] .ways.ranked { grid-template-columns: max-content max-content 1fr; }
[data-screen='abilities'] .ways:not(.ranked) .ranks { display: none; }
[data-screen='abilities'] .ranks { display: flex; align-items: center; }
[data-screen='abilities'] .ranks .ui-item { min-width: 34px; min-height: 40px; padding: 2px 8px; font-size: 24px; line-height: 1; }
[data-screen='abilities'] .ranks .pips { display: flex; gap: 3px; }
[data-screen='abilities'] .ranks .pips i { width: 11px; height: 20px; clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%); background: #6a5260; }
[data-screen='abilities'] .ranks .pips i.on { background: linear-gradient(#ffe2a0, #d98a3c); }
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

/** The screen where the player gives each ability one of its two forms, and the line that says a choice is waiting. */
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
      <div class="ways">${forms.list.map((a) => `<h3 data-row="${a.move}" data-move="${a.move}">${a.name}</h3>
        <div class="ranks" data-row="${a.move}" role="group" aria-label="${a.name}, rank"><button class="ui-item" data-less="${a.move}" aria-label="Take a rank from ${a.name}">−</button><span class="pips">${'<i></i>'.repeat(RANK.most)}</span><button class="ui-item" data-more="${a.move}" aria-label="Strengthen ${a.name}">+</button></div>
        <div class="ui-choices" data-row="${a.move}" role="group" aria-label="${a.name}">${a.forms.map((f) => `<button class="ui-item" data-form="${f.id}"><b>${f.name}</b><span>${f.does}</span></button>`).join('')}</div>`).join('')}</div>
      <div class="ui-list"><button class="ui-item" data-back>Back</button></div></div>`;
    root.querySelector<HTMLElement>('[data-back]')!.onclick = () => close(root);
    const press = (sel: string, run: () => boolean) => { root.querySelector<HTMLElement>(sel)!.onclick = () => { if (!run()) sounds.play('ui.deny'); }; };
    for (const a of forms.list) {
      for (const f of a.forms) press(`[data-form="${f.id}"]`, () => forms.pick(f.id));
      press(`[data-more="${a.move}"]`, () => forms.raise(a.move));
      press(`[data-less="${a.move}"]`, () => forms.raise(a.move, -1));
    }
    note.id = 'newability';
    document.body.append(note);
    forms.watch(() => this.show());
    this.show();
  }

  toggle() { if (isOpen(this.root)) close(this.root); else if (!busy()) this.open(); }

  open() { this.show(); open(this.root); }

  private show() {
    const { forms, root } = this, { spare, seconds, points, experience: xp, level } = forms, waits = spare + seconds + points > 0;
    root.querySelector('.ways')!.classList.toggle('ranked', level >= +Object.keys(GIFTS).find((n) => GIFTS[+n] === 'rank')!);
    for (const a of forms.list) {
      for (const o of root.querySelectorAll<HTMLElement>(`[data-row="${a.move}"]`)) o.hidden = !forms.knows(a.move);
      root.querySelector(`[data-move="${a.move}"]`)!.classList.toggle('set', !!forms.of(a.move));
      for (const f of a.forms) {
        const b = root.querySelector(`[data-form="${f.id}"]`)!;
        b.setAttribute('aria-pressed', `${forms.has(f.id)}`);
        b.setAttribute('aria-disabled', `${!forms.can(f.id)}`);
      }
      const rank = forms.rank(a.move as Ability);
      root.querySelectorAll(`[data-row="${a.move}"] .pips i`).forEach((p, i) => p.classList.toggle('on', i < rank));
      root.querySelector(`[data-more="${a.move}"]`)!.setAttribute('aria-disabled', `${!points || rank >= RANK.most}`);
      root.querySelector(`[data-less="${a.move}"]`)!.setAttribute('aria-disabled', `${!rank}`);
    }
    const words = root.querySelector('.words')!, way = root.querySelector<HTMLElement>('.way')!, time = played();
    words.textContent = spare > 1 ? `Choose a form for ${spare} abilities` : spare ? 'Choose a form for one ability'
      : seconds ? `Give ${seconds > 1 ? `${seconds} abilities` : 'one ability'} its second form too` : points ? `Strengthen ${points > 1 ? `abilities by ${points} ranks` : 'one ability by a rank'}`
      : xp ? `Level ${level}. Beat enemies to reach the next` : `Level ${CAP}, the highest there is`;
    words.parentElement!.classList.toggle('free', waits);
    way.hidden = waits || !xp;
    way.style.setProperty('--v', `${Math.round((xp ? xp.have / xp.need : 1) * 100)}%`);
    root.querySelector('.gives')!.textContent = [points || level >= 10 ? `Each rank adds ${RANK.damage * 100}% damage and shortens the wait.` : '', 'Change your choices whenever you like.', time ? `Played: ${time}.` : ''].filter(Boolean).join(' ');
    const { fresh } = forms, line = fresh ? `skill${forms.list.findIndex((a) => a.move === fresh) + 1}|New ability: ${forms.list.find((a) => a.move === fresh)!.name}` : spare || seconds ? 'forms|New ability form' : points ? 'forms|An ability can grow stronger' : '';
    if (line && line !== this.line) { // one thing at a time, and the ability first
      const [use, words] = line.split('|');
      this.note.innerHTML = `${words} &nbsp;<span class="ui-key"><button-hint for="${use}"></button-hint></span>`;
      this.line = line;
    }
    this.note.classList.toggle('on', !!line);
  }
}
