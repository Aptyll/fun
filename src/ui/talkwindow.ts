import './theme';
import css from './talkwindow.css?inline'; // as text, because a strict host allows no style files
import { sounds } from '../audio/sounds';
import { keys } from '../input/bindings';
import '../input/hints';
import type { Chat, Mood } from '../talk/conversation';
import { Portrait, type Sitter } from '../talk/portrait';
import { close, open } from './screens';

/** Someone the window can show. */
export interface Partner extends Sitter { def: Sitter['def'] & { name: string }; mood?(m: Mood): void }

const PATIENCE = 280; // ms: whoever taps through the pages must not answer a question they have not seen

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };

/** A conversation up close: who speaks, what they say, and what the hero can answer. */
export class TalkWindow {
  readonly portrait = new Portrait();
  private root = document.createElement('section');
  private name: HTMLElement; private words: HTMLElement; private card: HTMLElement; private replies: HTMLElement;
  private who: Partner | null = null;
  private chat: Chat | null = null;
  private since = 0;

  /** `moved`: something was answered, or the player wants to leave. */
  constructor(private moved: () => void) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    const { root } = this;
    root.id = 'converse';
    root.dataset.screen = 'talk';
    const box = el('div', 'box', root);
    el('div', 'face', box).append(this.portrait.view);
    this.portrait.view.setAttribute('aria-hidden', 'true');
    this.name = el('h2', 'name', box);
    const leave = el('button', 'leave', box, '×');
    leave.tabIndex = -1; leave.dataset.back = ''; leave.setAttribute('aria-label', 'Leave');
    leave.onclick = () => this.leave();
    this.words = el('p', 'words', box);
    this.words.setAttribute('aria-live', 'polite');
    this.card = el('div', 'card', box);
    this.replies = el('div', 'replies', box);
    // a click anywhere turns the page, as long as there is nothing to choose
    root.addEventListener('click', (e) => { if (!(e.target as Element).closest('button') && this.chat?.choices.length === 1) this.press(); });
    root.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (n && !e.repeat) { this.pick(+n[1] - 1); e.preventDefault(); return; }
      const use = keys.use(e.code), step = use === 'down' ? 1 : use === 'up' ? -1 : 0;
      if (use === 'interact') { if (!e.repeat) this.press(); e.preventDefault(); } // answers what is selected, as Enter does
      else if (step) { // the walking keys move through the answers, as the arrows do
        const all = [...this.replies.children] as HTMLElement[];
        all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]?.focus();
        e.preventDefault();
      }
    });
  }

  get on() { return this.chat !== null; }

  show(who: Partner, chat: Chat) {
    this.who = who; this.chat = chat;
    this.name.textContent = who.def.name;
    this.root.setAttribute('aria-label', who.def.name);
    this.portrait.sit(who);
    this.fill();
    open(this.root, { pauses: false, back: () => this.leave() });
  }

  /** Answers what is selected, or the first choice. */
  press() {
    const all = [...this.replies.children], i = all.indexOf(document.activeElement as Element);
    if (all.length > 1 && performance.now() - this.since < PATIENCE) return;
    this.pick(Math.max(0, i));
  }

  /** Gives the nth answer. */
  pick(i: number) {
    const { chat } = this, choice = chat?.choices[i];
    if (!chat || !choice) return;
    if (this.root.isConnected) sounds.play(choice.soft ? 'ui.move' : 'ui.select');
    choice.pick();
    if (!chat.over) this.fill();
    this.moved();
  }

  private leave() { this.chat?.leave(); this.moved(); }

  hide() {
    if (!this.chat) return;
    this.who?.mood?.('plain');
    this.chat = null; this.who = null;
    this.portrait.sit(null);
    close(this.root);
  }

  /** Writes the page that is on now. */
  private fill() {
    const { chat, words, card, replies } = this;
    if (!chat) return;
    this.since = performance.now();
    this.who?.mood?.(chat.page.face);
    words.textContent = chat.page.text;
    words.classList.remove('new'); void words.offsetWidth; words.classList.add('new');
    const task = chat.card;
    card.hidden = !task;
    card.replaceChildren();
    if (task) {
      const { quest: q, done } = task;
      el('h3', 'title', card, q.title);
      if (!done) { el('p', 'why', card, q.why); el('p', 'aim', card, q.aim); }
      const r = el('p', 'reward', card);
      el('span', '', r, done ? 'You receive' : 'Reward'); r.append(` ${q.reward}`);
    }
    const all = chat.choices;
    replies.className = `replies${all.length === 1 ? ' one' : task ? ' two' : ''}`;
    replies.replaceChildren(...all.map((c, i) => {
      const b = document.createElement('button');
      b.className = `reply${c.soft && all.length > 1 ? ' asked' : ''}`;
      b.dataset.sound = ''; // pick() plays its own
      if (all.length > 1) el('i', '', b, `${i + 1}`);
      el('span', '', b, c.text);
      if (all.length === 1) b.insertAdjacentHTML('beforeend', '<kbd><button-hint for="interact"></button-hint></kbd>');
      b.onclick = (e) => { if (all.length > 1 && performance.now() - this.since < PATIENCE) return; e.stopPropagation(); this.pick(i); };
      return b;
    }));
    if (this.root.isConnected) (replies.firstElementChild as HTMLElement).focus({ preventScroll: true });
  }

  /** Right before the game is drawn. */
  paint(r: Parameters<Portrait['draw']>[0], scene: Parameters<Portrait['draw']>[1]) { if (this.chat) this.portrait.draw(r, scene, 190); }
}
