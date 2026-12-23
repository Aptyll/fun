import { settings } from '../game/settings';
import { hudScale, onHudScale } from '../ui/scale';
import { MARK } from './plates';

const CSS = `
#chat { position: fixed; left: 18px; color: #f6e6d0; font: 500 calc(16px * var(--text-size, 1))/1.32 var(--text); text-shadow: 0 0 3px #000c, 0 1px 3px #000; pointer-events: none; }
#chat ol { display: flex; flex-direction: column; justify-content: flex-end; max-height: calc(150px * var(--text-size, 1)); margin: 0; padding: 0; overflow: hidden; list-style: none; }
#chat li { padding: 1px 0; overflow-wrap: anywhere; transition: opacity 1.2s; }
#chat li.old { opacity: 0; }
#chat li b { font-weight: 700; color: var(--gold); }
#chat li.you b { color: #ffb48a; }
#chat li.note { color: var(--ink-soft); font-style: italic; }
#chat form { visibility: hidden; margin-top: 5px; }
#chat input { box-sizing: border-box; width: 100%; padding: 6px 11px 7px; border: 0; border-radius: 9px; outline: 1px solid #f0c87866; background: #1b1320e8; color: var(--ink); font: inherit; }
#chat input::placeholder { color: var(--ink-soft); opacity: .8; }
#chat.open { pointer-events: auto; }
#chat.open form { visibility: visible; }
#chat.open ol { max-height: 38vh; padding: 8px 11px; overflow-y: auto; border-radius: 9px; background: #1b1320b8; display: block; }
#chat.open li { opacity: 1; transition: none; }
#chat.away { visibility: hidden; }
`;
const HUD = { half: 410, tall: 184 }; // the display at the bottom, before scaling: the chat stays clear of it
const KEEP = 60, SHOWN = 5, FADE = 9; // lines remembered, lines on screen while playing, and seconds until one fades

/** What is said nearby, at the lower left. Empty while nobody speaks. Opening it shows what was said before and a line to type in. */
export class Chat {
  open = false;
  private root = document.createElement('section');
  private list = document.createElement('ol');
  private input = document.createElement('input');
  private lines: { el: HTMLElement; age: number }[] = [];
  private away = false;

  /** `said`: the player finished a line. `turned`: the chat opened or closed. */
  constructor(private said: (text: string) => void, private turned: (open: boolean) => void) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.root.id = 'chat';
    this.root.setAttribute('aria-label', 'Chat');
    this.list.setAttribute('role', 'log');
    const form = document.createElement('form');
    Object.assign(this.input, { maxLength: 120, placeholder: 'Say something, or /wave', autocomplete: 'off', enterKeyHint: 'send' });
    this.input.setAttribute('aria-label', 'Say something');
    form.append(this.input);
    this.root.append(this.list, form);
    document.body.append(this.root);
    form.addEventListener('submit', (e) => e.preventDefault());
    // keys typed here are letters, not orders
    for (const type of ['keydown', 'keyup'] as const) this.input.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type !== 'keydown' || e.isComposing) return;
      if (e.code === 'Escape') { e.preventDefault(); this.close(); }
      if (e.key === 'Enter') { e.preventDefault(); const text = this.input.value.trim(); this.input.value = ''; this.close(); if (text) this.said(text); }
      if (e.code === 'Tab') e.preventDefault();
    });
    this.input.addEventListener('blur', () => this.close());
    onHudScale(() => this.fit());
    this.fit();
  }

  /** Beside the display at the bottom, or above it in a narrow window. */
  private fit() {
    const k = hudScale(), want = 330 * settings.textSize, beside = innerWidth / 2 - HUD.half * k - 34, fits = beside > want * 0.7;
    this.root.style.width = `${Math.min(want, fits ? beside : innerWidth - 36).toFixed(0)}px`;
    this.root.style.bottom = `${fits ? 22 : (HUD.tall * k + 12).toFixed(0)}px`;
  }

  start() {
    if (this.open || this.away) return;
    this.open = true;
    this.root.classList.add('open');
    this.list.scrollTop = this.list.scrollHeight;
    this.input.focus({ preventScroll: true });
    this.turned(true);
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('open');
    this.input.blur();
    this.trim();
    this.turned(false);
  }

  /** `who` null: a note from the game itself. Text is never read as markup. */
  add(who: { name: string; adventurer: boolean; you?: boolean } | null, text: string) {
    const el = document.createElement('li');
    if (who) {
      const b = document.createElement('b');
      el.className = who.you ? 'you' : '';
      if (who.adventurer) el.innerHTML = MARK;
      b.textContent = `${who.name}:`;
      el.append(b, ` ${text}`);
    } else { el.className = 'note'; el.textContent = text; }
    this.lines.push({ el, age: 0 });
    this.list.append(el);
    if (this.lines.length > KEEP) this.lines.shift()!.el.remove();
    this.trim();
    if (this.open) this.list.scrollTop = this.list.scrollHeight;
  }

  /** Only the last few are drawn while playing. */
  private trim() { this.lines.forEach((l, i) => { l.el.hidden = !this.open && i < this.lines.length - SHOWN; }); }

  update(dt: number, away: boolean) {
    if (away !== this.away) { this.away = away; this.root.classList.toggle('away', away); if (away) this.close(); }
    for (const l of this.lines) { const old = l.age > FADE; l.age += dt; if (!old && l.age > FADE) l.el.classList.add('old'); }
  }
}
