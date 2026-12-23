import './theme';
import './frame';
import css from './talkwindow.css?inline'; // as text, because a strict host allows no style files
import { sounds } from '../audio/sounds';
import { keys } from '../input/bindings';
import '../input/hints';
import type { Chat, Mood } from '../talk/conversation';
import { Portrait, type Sitter } from '../talk/portrait';
import { close, open } from './screens';

/** Someone the window can show. */
export interface Partner extends Sitter { def: Sitter['def'] & { name: string; /** Where people know them from, such as "at the Loaf". Stands beside the name. */ from?: string }; mood?(m: Mood): void }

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
  private quiet = 0; // the timer of a pause
  private woke = false; // the page came by itself, so a key pressed right now was meant for the one before

  /** `moved`: something was answered, or the player wants to leave. */
  constructor(private moved: () => void) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    const { root } = this;
    root.id = 'converse';
    root.dataset.screen = 'talk';
    const box = el('div', 'box ui-frame', root);
    el('div', 'face', box).append(this.portrait.view);
    this.portrait.view.setAttribute('aria-hidden', 'true');
    this.name = el('h2', 'name', box);
    const leave = el('button', 'leave', box, '×');
    leave.tabIndex = -1; leave.dataset.back = ''; leave.setAttribute('aria-label', 'Leave');
    leave.onclick = () => this.leave();
    this.words = el('p', 'words', box);
    this.words.setAttribute('aria-live', 'polite');
    this.card = el('div', 'card ui-paper', box);
    this.replies = el('div', 'replies', box);
    // a click anywhere turns the page, as long as there is nothing to choose
    root.addEventListener('click', (e) => { if (!(e.target as Element).closest('button') && this.chat?.choices.length === 1) this.press(); });
    root.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (n && !e.repeat) { this.pick(+n[1] - 1); e.preventDefault(); this.keep(e); return; }
      const use = keys.use(e.code), step = use === 'down' ? 1 : use === 'up' ? -1 : 0;
      if (use === 'interact') { if (!e.repeat) this.press(); e.preventDefault(); this.keep(e); } // answers what is selected, as Enter does
      else if (step) { // the walking keys move through the answers, as the arrows do
        const all = [...this.replies.children] as HTMLElement[];
        all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]?.focus();
        e.preventDefault();
      }
    });
  }

  /** The key that ended the talk ends here. The game has control again by now, and would take it to start the next talk or an ability. */
  private keep(e: KeyboardEvent) { if (!this.on) e.stopPropagation(); }

  get on() { return this.chat !== null; }

  show(who: Partner, chat: Chat) {
    this.who = who; this.chat = chat;
    this.name.textContent = who.def.name;
    if (who.def.from) el('small', '', this.name, `, ${who.def.from}`);
    this.root.setAttribute('aria-label', who.def.name);
    this.portrait.sit(who);
    this.woke = false;
    this.fill();
    open(this.root, { pauses: false, back: () => this.leave() });
    this.select(); // open() would choose the first button it finds, which is the one that leaves
  }

  /** Answers what is selected, or the first choice. */
  press() {
    const all = [...this.replies.children], i = all.indexOf(document.activeElement as Element);
    if ((all.length > 1 || this.woke) && performance.now() - this.since < PATIENCE) return;
    this.pick(Math.max(0, i));
  }

  /** Gives the nth answer. */
  pick(i: number, byItself = false) {
    const { chat } = this, choice = chat?.choices[i];
    if (!chat || !choice) return;
    if (this.root.isConnected && !byItself) sounds.play(choice.soft ? 'ui.move' : 'ui.select');
    choice.pick();
    this.woke = byItself;
    if (!chat.over) this.fill();
    this.moved();
  }

  private leave() { this.chat?.leave(); this.moved(); }

  hide() {
    if (!this.chat) return;
    clearTimeout(this.quiet);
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
    clearTimeout(this.quiet);
    const { pause } = chat.page;
    if (pause) this.quiet = window.setTimeout(() => this.pick(0, true), pause * 1000);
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
    replies.className = `replies${all.length === 1 ? ' one' : task ? ' two' : ''}${pause ? ' quiet' : ''}`;
    replies.replaceChildren(...all.map((c, i) => {
      const b = document.createElement('button');
      b.className = `reply${task && !task.done && !i ? ' accept' : ''}${c.soft && all.length > 1 ? ' asked' : ''}`;
      b.dataset.sound = ''; // pick() plays its own
      if (all.length > 1) el('i', '', b, `${i + 1}`);
      el('span', '', b, c.text);
      if (all.length === 1) b.insertAdjacentHTML('beforeend', '<kbd><button-hint for="interact"></button-hint></kbd>');
      b.onclick = (e) => { if ((all.length > 1 || this.woke) && performance.now() - this.since < PATIENCE) return; e.stopPropagation(); this.pick(i); };
      return b;
    }));
    if (this.root.isConnected) this.select();
  }

  /** Chooses the first answer not given yet, so that tapping through a talk hears everything once and comes to its end. With all given it is the last, which leads on. */
  private select() { ((this.replies.querySelector('.reply:not(.asked)') ?? this.replies.lastElementChild) as HTMLElement).focus({ preventScroll: true }); }

  /** Right before the game is drawn. */
  paint(r: Parameters<Portrait['draw']>[0], scene: Parameters<Portrait['draw']>[1]) { if (this.chat) this.portrait.draw(r, scene, 236); }
}
