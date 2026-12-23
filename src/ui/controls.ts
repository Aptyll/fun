import { set, settings } from '../game/settings';
import { ask, type Bindings, buttons, keyName, keys, type KeyUse, onNames, usableButton, usableKey } from '../input/bindings';
import { buttonName, drawButton, familyInUse, nameOf } from '../input/hints';
import type { Action, Input } from '../input/input';
import { BTN } from '../input/pad';
import { type Choice, choiceRow, wire } from './choices';
import { item } from './dom';
import { panel } from './panel';

/** One line of the screen: places that can be changed, or fixed text. */
interface Line<U> { name: string; places?: [U, number][]; text?: string; /** Left out while nothing in the game answers to it. */ needs?: Action }

const WHAT: Record<KeyUse, string> = {
  up: 'Walk up', left: 'Walk left', down: 'Walk down', right: 'Walk right', walkTo: 'Walk or attack', attack: 'Attack', dodge: 'Dodge',
  skill1: 'Ability 1', skill2: 'Ability 2', skill3: 'Ability 3', skill4: 'Ability 4', skill5: 'Ability 5', interact: 'Talk', welcome: 'Welcome to party', decline: 'Not now', inventory: 'Gear', map: 'Map', forms: 'Ability forms', book: 'Book', chat: 'Chat', emotes: 'Emotes', pet: 'Owlet', stand: 'Stand still', mute: 'Sound off', pause: 'Pause',
};
const keyLines = (mouse: boolean): Line<KeyUse>[] => [
  { name: 'Walk', places: [['up', 0], ['left', 0], ['down', 0], ['right', 0]] },
  ...(mouse ? [{ name: 'Walk or attack', places: [['walkTo', 0]] }, { name: 'Stand still', places: [['stand', 0]] }, { name: 'Attack', places: [['attack', 0]] }] : [{ name: 'Attack', places: [['walkTo', 0], ['attack', 0]] }]) as Line<KeyUse>[],
  { name: 'Dodge', places: [['dodge', 0]] }, { name: 'Abilities', places: [['skill1', 0], ['skill2', 0], ['skill3', 0], ['skill4', 0], ['skill5', 0]] },
  { name: 'Talk', places: [['interact', 0]], needs: 'interact' }, { name: 'Join requests', places: [['welcome', 0], ['decline', 0]], needs: 'welcome' }, { name: 'Gear', places: [['inventory', 0]], needs: 'inventory' }, { name: 'Map', places: [['map', 0]], needs: 'map' }, { name: 'Ability forms', places: [['forms', 0]], needs: 'forms' }, { name: 'Book', places: [['book', 0]], needs: 'book' }, { name: 'Chat', places: [['chat', 0]], needs: 'chat' }, { name: 'Emotes', places: [['emotes', 0]], needs: 'emotes' }, { name: 'Owlet', places: [['pet', 0]], needs: 'pet' }, { name: 'Sound off', places: [['mute', 0]] },
  { name: 'Zoom', text: 'Scroll' }, { name: 'Pause', text: 'Esc' },
];
const BUTTONS: Line<Action>[] = [
  { name: 'Attack', places: [['attack', 0], ['attack', 1]] }, { name: 'Dodge', places: [['dodge', 0]] }, { name: 'Abilities', places: [['skill1', 0], ['skill2', 0], ['skill3', 0], ['skill4', 0], ['skill5', 0]] },
  { name: 'Talk', places: [['interact', 0]], needs: 'interact' }, { name: 'Gear', places: [['inventory', 0]], needs: 'inventory' }, { name: 'Map', places: [['map', 0]], needs: 'map' }, { name: 'Ability forms', places: [['forms', 0]], needs: 'forms' }, { name: 'Book', places: [['book', 0]], needs: 'book' },
];

const WAYS = ['keyboard', 'mouse'] as const;
const byMouse = () => settings.moveWith === 'mouse';
const called = (use: KeyUse) => (use === 'walkTo' && !byMouse() ? WHAT.attack : WHAT[use]);

/** What every key or button does. Each is a button itself: press it, then press what should take its place. */
export function controlsScreen(input: Input) {
  let pad = input.device === 'gamepad', family = familyInUse();
  const p = panel('controls', 'Controls', '<div class="ui-rows ui-keys"></div><p class="ui-soft ui-note" role="status"></p>', () => { ask(null); for (const f of off) f(); });
  const rows = p.root.querySelector<HTMLElement>('.ui-keys')!, note = p.root.querySelector<HTMLElement>('.ui-note')!, back = p.root.querySelector<HTMLElement>('[data-back]')!;
  const move: Choice = { name: 'Move with', options: ['Keyboard', 'Mouse'], at: () => WAYS.indexOf(settings.moveWith), pick: (i) => {
    ask(null); set('moveWith', WAYS[i]); draw();
    note.textContent = i ? 'Left click walks, and attacks what it points at.' : 'The hero faces the mouse, and left click attacks.';
    rows.querySelectorAll<HTMLElement>('.ui-choices button')[i].focus();
  } };
  const calm = () => { note.textContent = pad ? 'Choose one to change it.' : 'Click one to change it.'; };
  const cap = (html: string, label: string, run: () => void) => { const b = document.createElement('button'); b.className = 'ui-key'; b.innerHTML = html; b.setAttribute('aria-label', label); b.onclick = run; return b; };
  const row = (name: string, ...what: (Node | string)[]) => { const r = document.createElement('div'), n = document.createElement('span'), box = document.createElement('div'); r.className = 'ui-row'; n.textContent = name; box.append(...what); r.append(n, box); rows.append(r); };

  /** Lines for one device. `show` draws a code and `say` names it. */
  function fill<U extends Action | KeyUse, C extends string | number>(lines: Line<U>[], table: Bindings<U, C>, show: (c: C) => string, say: (c: C) => string, wait: (done: (c: C | null) => void) => void) {
    for (const l of lines) {
      if (l.needs && !input.has(l.needs)) continue;
      row(l.name, ...(l.places ?? []).map(([use, i]) => {
        const code = table.at(use, i)!, b = cap(show(code), `${called(use)}: ${say(code)}. Change`, () => {
          stop();
          b.dataset.asking = '';
          b.textContent = '…';
          note.textContent = pad ? `Press a button for ${called(use).toLowerCase()}. ${buttonName(BTN.start, family)} keeps it as it is.` : `Press a key or mouse button for ${called(use).toLowerCase()}. Esc keeps it as it is.`;
          wait((c) => {
            stop();
            if (c === null) { calm(); return; }
            const swapped = table.give(use, i, c); // redraws the lines
            note.textContent = `${called(use)} is now ${say(c)}.${swapped && (byMouse() || swapped !== 'stand') ? ` ${called(swapped)} moved to ${say(code)}.` : ''}`;
          });
        });
        b.dataset.place = `${use}.${i}`;
        return b;
      }), l.text ?? '');
    }
  }

  function draw() {
    const at = (document.activeElement as HTMLElement | null)?.dataset.place;
    rows.replaceChildren();
    if (pad) {
      const stick = (what: 'move' | 'aim') => { const n = nameOf(what, family), b = cap(drawButton(n), `${what === 'move' ? 'Walk' : 'Aim'}: ${n}. Swap the sticks`, () => { set('swapSticks', !settings.swapSticks); note.textContent = `${nameOf('move', family)} walks, ${nameOf('aim', family).toLowerCase()} aims.`; }); b.dataset.place = what; return b; };
      row('Walk', stick('move')); row('Aim', stick('aim'));
      fill(BUTTONS, buttons, (b) => drawButton(buttonName(b, family)), (b) => buttonName(b, family), (done) => ask({ device: 'gamepad', hear: (b) => {
        if (b === BTN.start) done(null); else if (usableButton(b)) done(b); else note.textContent = 'The d-pad always walks. Try another button.';
      } }));
      const b = document.createElement('span'); b.innerHTML = drawButton(buttonName(BTN.start, family)); row('Pause', b);
    } else {
      rows.innerHTML = choiceRow(move); wire(rows, [move]);
      fill(keyLines(byMouse()), keys, (c) => { const s = document.createElement('i'); s.textContent = keyName(c); return s.innerHTML; }, keyName, (done) => ask({ device: 'desktop', hear: (c) => {
        if (c === 'Escape') done(null); else if (usableKey(c)) done(c); else note.textContent = 'The browser or system uses that key. Try another.';
      } }));
    }
    reset.hidden = !(pad ? buttons.changed || settings.swapSticks : keys.changed || byMouse());
    if (at) rows.querySelector<HTMLElement>(`[data-place="${at}"]`)?.focus({ preventScroll: true });
  }
  /** Stops waiting for a press. */
  function stop() {
    ask(null);
    const b = rows.querySelector<HTMLElement>('[data-asking]');
    if (b) draw();
  }

  const reset = item('Reset controls', () => { stop(); if (pad) { buttons.reset(); set('swapSticks', false); } else { keys.reset(); set('moveWith', 'keyboard'); } draw(); note.textContent = 'Everything is back to how it was at first.'; back.focus(); });
  back.before(reset);
  draw();
  calm();
  addEventListener('blur', stop);
  const off = [
    keys.watch(draw), buttons.watch(draw), onNames(() => { if (!rows.querySelector('[data-asking]')) draw(); }),
    input.onDevice(() => { ask(null); pad = input.device === 'gamepad'; family = familyInUse(); draw(); calm(); }), // whoever picks up a controller sees its buttons
    () => removeEventListener('blur', stop),
  ];
  p.show();
}
