import { read, write } from '../game/save';

// How to write a conversation, with examples and the rules for its words: docs/DIALOGUE.md

export type Mood = 'plain' | 'glad' | 'sad' | 'worried' | 'surprised';
/** What is said at one time. A plain string is said with a plain face. `pause`: that many seconds of saying nothing; then the talk moves on by itself. */
export type Page = string | { text: string; face?: Mood } | { pause: number; face?: Mood };

/** What the hero can answer. */
export interface Reply {
  text: string;
  /** The part that follows. Left out, the talk ends here. */
  to?: string;
  /** Kept for good, for anyone to come back to: `who.what`, such as 'nell.promise'. Never rename one. */
  remember?: string;
  /** Only offered while this holds. */
  when?(m: Memory): boolean;
  /** Something to do, such as opening a shop. */
  run?(): void;
}

export interface Part {
  say: Page[] | ((m: Memory) => Page[]);
  /** At most four. Without any, the talk goes on to `to` or ends after the last page. */
  replies?: Reply[];
  to?: string;
  /** Asks the hero to take on this task. Not asked again once it is under way or done. */
  quest?: string;
  /** The parts after "Accept" and after "Not now". */
  yes?: string; no?: string;
  /** Thanks the hero for this task and hands over the reward. */
  finish?: string;
  remember?: string;
  /** Once the last page has been heard. */
  run?(): void;
}

export interface Conversation {
  start: string | ((m: Memory) => string);
  parts: Record<string, Part>;
}

/** A task as the talk window sees it. Its steps and its progress belong to whoever made it. */
export interface Quest {
  id: string; title: string;
  /** One sentence each: why it matters, and what to do. */
  why: string; aim: string;
  reward: string;
  /** Under way, and finished. Done without being asked counts too, and then nobody asks any more. */
  readonly taken: boolean; readonly done: boolean;
  accept(): void;
  finish(): void;
}

/** What the hero has said and done in talks, kept for good. */
export class Memory {
  private all = new Set<string>();

  constructor() {
    const saved = read('told') as { all?: unknown } | null;
    if (Array.isArray(saved?.all)) for (const k of saved.all) if (typeof k === 'string') this.all.add(k);
  }

  has(what: string) { return this.all.has(what); }

  add(what: string) {
    if (this.all.has(what)) return;
    this.all.add(what);
    write('told', { version: 0, all: [...this.all] });
  }
}

/** What the player can press at one moment. */
export interface Choice { text: string; soft?: boolean; pick(): void }

/** One conversation being had: which page is showing, what can be answered, and what follows from it. Knows nothing of the screen. */
export class Chat {
  /** True once it has ended, whichever way. */
  over = false;
  private part!: Part;
  private pages: { text: string; face: Mood; pause: number }[] = [];
  private at = 0;
  private been = new Set<string>();
  private asked = new Set<Reply>();
  private later: (() => void)[] = [];

  constructor(private story: Conversation, private memory: Memory, private quests: ReadonlyMap<string, Quest>) {
    this.go(typeof story.start === 'string' ? story.start : story.start(memory));
  }

  get page() { return this.pages[this.at]; }
  /** Pages still to come, the one on screen first. */
  get rest() { return this.pages.slice(this.at).map((p) => p.text).filter(Boolean); }
  get last() { return this.at === this.pages.length - 1; }

  /** The task on the table, on the last page only. */
  get card(): { quest: Quest; done: boolean } | null {
    if (!this.last) return null;
    const { quest: asks, finish } = this.part, quest = this.quest(finish ?? asks);
    return quest && (finish || (!quest.taken && !quest.done)) ? { quest, done: !!finish } : null;
  }

  /** What can be answered now. A page that only needs reading has one choice: to go on. */
  get choices(): Choice[] {
    if (!this.last) return [{ text: 'Continue', soft: true, pick: () => { this.at++; } }];
    const { card, part } = this;
    if (card?.done) return [{ text: 'Thank you', pick: () => this.heard(part.to) }];
    if (card) return [{ text: 'Accept', pick: () => { const go = () => card.quest.accept(); if (part.yes) go(); else this.later.push(go); this.heard(part.yes); } }, { text: 'Not now', pick: () => this.heard(part.no) }];
    const replies = this.replies;
    if (!replies.length) { const to = part.quest && part.yes ? part.yes : part.to; return [{ text: to ? 'Continue' : 'Goodbye', soft: true, pick: () => this.heard(to) }]; }
    return replies.map((r) => ({
      text: r.text, soft: this.asked.has(r),
      pick: () => {
        this.asked.add(r);
        if (r.remember) this.memory.add(r.remember);
        if (r.run) { if (r.to) r.run(); else this.later.push(() => r.run!()); }
        this.heard(r.to);
      },
    }));
  }

  /** Ends it early. Nothing is accepted; what had been said to the end still counts. */
  leave() { if (!this.over) { if (this.last && (this.card?.done || (!this.card && !this.replies.length))) this.settle(); this.over = true; } }

  /** What was set off by the talk and waits for it to be over. Call once it is. */
  after() { const all = this.later; this.later = []; all.forEach((f) => f()); }

  private get replies() { return (this.part.replies ?? []).filter((r) => r.when?.(this.memory) ?? true); }

  private quest(id?: string) {
    if (!id) return undefined;
    const q = this.quests.get(id);
    if (!q) console.error(`A conversation speaks of the unknown quest "${id}"`);
    return q;
  }

  private heard(to?: string) { this.settle(); if (to) this.go(to); else this.over = true; }

  private settle() {
    const { part } = this, { finish, run } = part, done = this.quest(finish);
    if (part.remember) this.memory.add(part.remember);
    if (done) this.later.push(() => done.finish());
    if (run) this.later.push(() => run());
  }

  private go(to: string) {
    const part = this.story.parts[to];
    if (!part) throw new Error(`This conversation has no part "${to}"`);
    this.part = part;
    this.pages = (typeof part.say === 'function' ? part.say(this.memory) : part.say).map((p) => (typeof p === 'string' ? { text: p, face: 'plain', pause: 0 } : { text: 'text' in p ? p.text : '', face: p.face ?? 'plain', pause: 'pause' in p ? p.pause : 0 }));
    if (!this.pages.length) throw new Error(`The part "${to}" says nothing`);
    if (this.pages[this.pages.length - 1].pause) throw new Error(`The part "${to}" ends on a pause; end it on words`);
    this.at = this.been.has(to) ? this.pages.length - 1 : 0; // back at the same questions, nobody repeats the whole story
    this.been.add(to);
  }
}
