# Screens and menus

One look, one way to open and close, for everything that covers the world: title, pause, settings, inventory, conversations.
As in `HUD.md`, less is more: a screen holds only what the player can act on.

```ts
import { busy, close, isOpen, open } from './ui/screens';

const bag = document.createElement('section');
bag.dataset.screen = 'bag';                       // lets a controller find it
bag.className = 'ui-dim';                         // darkens the world; leave out for a small panel over a clear view
bag.innerHTML = `
  <div class="ui-panel">
    <h2 class="ui-heading">Belongings</h2>
    <div class="ui-list">
      <button class="ui-item" autofocus>Wear</button>
      <button class="ui-item" data-back>Back</button>
    </div>
  </div>`;
bag.querySelector<HTMLElement>('[data-back]')!.onclick = () => close(bag);
input.on('inventory', () => { if (isOpen(bag)) close(bag); else if (!busy()) open(bag); });
```

`open` pauses the world, moves the keyboard inside, and makes Escape close it. Arrow keys and Tab move between controls.
For a conversation, `open(talk, { pauses: false })` lets the world carry on while the hero stands still.
`input.paused` follows `busy()`, so game actions stop by themselves; a plain key listener must check `busy()`. `paused()` says whether the world stands still.

| Class | For |
| --- | --- |
| `ui-panel`, `ui-heading`, `ui-text`, `ui-soft` | The box, its name, body text, quiet text |
| `ui-list`, `ui-item`, `ui-small` | Buttons, one under the other. `aria-pressed="true"` marks the chosen one |
| `ui-row`, `ui-choices`, `ui-slider` | A setting: its name and its control |
| `ui-key` | A keyboard key in a sentence |
| `ui-frame` | The brass frame of a window that lies over the world (`import './frame'`). Full-screen views have none. Leave 26 px of room inside |
| `ui-paper` | Paper for things that are written: tasks, letters, lists of goods |

The frame is one picture cut into nine pieces, so it fits any size from 120 px up. It is modelled in `tools/blender/window.py`, like the portrait's ring.
Colours and fonts are variables in `src/ui/theme.css`: `--ink`, `--ink-soft`, `--gold`, `--ember`, `--night`, `--brass` (edges), `--plate` (behind the name of a key), `--text`, and `--display` for names of
screens, places and people. Item rarity keeps its own colours from `src/world/combatfx.ts`.

## Keys and buttons

`src/input/bindings.ts` holds every key, mouse button and controller button, and players can change them. A new action goes into `Action` in `src/input/input.ts` and into
both tables, and gets a line in `src/ui/controls.ts`. Never write a key's name in the page: use `<button-hint for="interact"></button-hint>`, which shows the player's own
key or controller button, or `keyName(keys.of('interact')[0])` in code.

## Comfort

Text size: the shared classes follow it already. Give text outside a `ui-panel` `zoom: var(--text-size, 1)`, and size canvases with `hudScale()` from `src/ui/scale.ts`.
Shaking, strobing or bright flashes must check `settings.calm`. What only a colour says also needs a shape when `settings.marks` is on.

Choices the player makes live in `src/game/settings.ts`. Add one there, follow it with `onSetting`, and give it a row on the settings screen.
