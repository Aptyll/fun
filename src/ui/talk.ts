import * as THREE from 'three';
import './theme';
import type { Folk } from '../folk/folk';
import type { Hero } from '../hero/hero';
import type { Input } from '../input/input';
import '../input/hints'; // <button-hint> shows the controller's button by itself
import { Chat, type Conversation, Memory, type Quest } from '../talk/conversation';
import { NewsMarks } from './newsmarks';
import { type Partner, TalkWindow } from './talkwindow';

/** What a mark over someone's head means: they have something to say, or wait for the hero to come back with news. */
export type News = 'new' | 'done';

/** Someone who can be talked to. */
export interface Speaker {
  who: Friend;
  /** Set while they have something new to say; a mark over their head shows it from afar. */
  news(): boolean | News;
  /**
   * What they say now. Either a conversation with answers (docs/DIALOGUE.md), or plain lines; then `then` runs after the last one, but not when the hero leaves halfway.
   * One line with nothing to follow is a passing remark in a bubble. Everything else opens the window.
   */
  begin(memory: Memory): Conversation | { lines: string[]; then?: () => void };
  /** Called out in a bubble the first time the hero comes near, once per hero. `remember` keeps that it was said, such as 'nell.called'. */
  calls?: { line: string; remember: string; /** Metres; 9 if left out. */ reach?: number };
}

/** What talking needs from a character. */
export type Friend = Partner & Pick<Folk, 'here' | 'speaking' | 'hail'> & { def: { name: string; height: number; radius?: number } };

/** Something the hero can do by hand, such as turning a wheel. It shows its label up close and answers to the same key as talking. */
export interface Task {
  at: THREE.Vector3;
  /** Metres above `at` for the label. */
  height: number;
  /** Where the label hangs instead, if it would cover what it is about. */
  sign?: THREE.Vector3;
  reach?: number;
  /** What it does, as a short order: "Turn the wheel". Empty while there is nothing to do. */
  label(): string;
  run(): void;
}

/** Whoever a line can come from. */
export interface Voice { pos: THREE.Vector3; def: { name: string; height: number } }

const BUSY = ['Behind you! We’ll talk after.', 'Look out! Later, later!', 'Not now! They’re coming!'];
const REACH = 2.7, LEAVE = 4.6; // metres: close enough to talk, and far enough to have walked away

const CSS = `
#talk { position: fixed; left: 0; top: 0; max-width: min(calc(330px * var(--text-size, 1)), 78vw); width: max-content; padding: 11px 16px 12px; border-radius: 14px; background: #1b1320e8; color: var(--ink);
  font: 500 calc(19px * var(--text-size, 1))/1.35 var(--text); text-shadow: 0 1px 2px #0008; box-shadow: 0 3px 14px #0007; opacity: 0; transition: opacity .18s; pointer-events: none; user-select: none; -webkit-user-select: none; cursor: pointer; }
#talk.on { opacity: 1; pointer-events: auto; }
#talk::after { content: ''; position: absolute; left: calc(var(--tail, 50%) - 8px); bottom: -8px; border: 8px solid transparent; border-bottom: 0; border-top-color: #1b1320e8; }
#talk b { display: block; font: 400 1.05em/1.2 var(--display); color: var(--gold); }
#talk em { display: block; margin-top: 5px; font-style: normal; color: var(--gold); }
#talk kbd { float: right; margin: 5px -5px -3px 12px; padding: 0 6px; min-width: 10px; text-align: center; border-radius: 5px; font: 700 .7em/1.45 var(--text); color: var(--night); background: var(--gold); text-shadow: none; }
#talk em kbd { margin-top: 1px; }
#talk.brief { display: flex; align-items: center; gap: 10px; padding: 5px 9px 6px 13px; } #talk.brief kbd { float: none; margin: 0; }
#talk.call { pointer-events: none; }
`;

/** Everything people say outside story scenes: remarks in bubbles over their heads while the hero walks on, and conversations in a window. */
export class Talk {
  /** Who is speaking now. */
  with: Friend | null = null;
  /** Someone passing by who can be spoken to, when nobody with something to say stands near. */
  passer: (() => Task | undefined) | null = null;
  /** What talks have left behind, for good. */
  readonly memory = new Memory();
  /** Says whether somebody is after the hero, so that nobody starts a long story. */
  danger = () => false;
  private quests = new Map<string, Quest>();
  private chat: Chat | null = null;
  private window = new TalkWindow(() => this.settle());
  private marks: NewsMarks;
  /** Where the next step of the quest is, if it is on this map. */
  aim: () => { x: number; z: number } | null = () => null;
  private warned = 0;
  private people: Speaker[] = [];
  private tasks: Task[] = [];
  private shout: { who: Voice; line: string; left: number } | null = null;
  private box = document.createElement('div');
  private said: string[] = [];
  private then?: () => void;
  private note = '';
  private shown = '';
  private readonly key = '<kbd><button-hint for="interact">T</button-hint></kbd>';
  private at = new THREE.Vector3();
  private size = { w: 0, h: 0 };
  private page = { w: 1, h: 1 }; // the picture's size, kept because asking for it in the middle of a frame makes the browser lay out the page
  private wanted: Speaker | null = null; // clicked from afar: talk on arrival

  constructor(private input: Input, view: HTMLCanvasElement, private camera: THREE.Camera, private hero: Hero) {
    this.marks = new NewsMarks(view, camera);
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.box.id = 'talk';
    this.box.setAttribute('role', 'status');
    document.body.append(this.box);
    const measure = () => { this.page = { w: view.clientWidth, h: view.clientHeight }; };
    measure();
    new ResizeObserver(measure).observe(view);
    input.on('interact', () => this.press());
    this.box.addEventListener('pointerdown', (e) => { if (!input.paused) { e.stopPropagation(); this.press(true); } });
    input.people.push((e) => this.people.some((s) => s.who.here && this.over(s, e)));
    view.addEventListener('pointerdown', (e) => {
      if (input.paused || e.button) return;
      this.wanted = this.people.find((s) => s.who.here && this.over(s, e)) ?? null;
    });
  }

  /** Whether the talk button has something to do here. */
  get taken() { return !!(this.with || this.near() || this.chore()); }

  add(s: Speaker) { this.people.push(s); }

  /** Makes a task known, so that conversations on this map can offer it and give thanks for it. */
  task(q: Quest) { this.quests.set(q.id, q); }

  /** Who the hero is having a conversation with in the window, if anyone. */
  get close(): Friend | null { return this.window.on ? this.with : null; }
  /** What is still to be said, the line being said first. */
  get lines(): string[] { return this.chat?.rest ?? this.said; }

  /** Adds something to do by hand. */
  offer(t: Task) { this.tasks.push(t); }

  /** Whether such a line is to be read now. */
  get calling() { return !!this.shout; }

  /** One line called out from any distance. It needs no answer and goes by itself; a conversation comes first. */
  call(who: Voice, line: string, seconds = 1.6 + line.length * 0.055) {
    this.shout = { who, line, left: seconds };
    const guide = document.querySelector('#tracker.on')?.getBoundingClientRect();
    this.guide = guide ? { x: guide.left - 14, y: guide.bottom + 12 } : null;
  }
  private guide: { x: number; y: number } | null = null; // the corner a call from beyond the edge of the picture keeps clear of

  clear() { this.people = []; this.tasks = []; this.quests.clear(); this.marks.clear(); this.shout = null; this.wanted = null; this.stop(); this.show('', ''); }

  /** Makes someone speak right away. `note` is a last line in gold, for what the hero gained. */
  say(who: Friend, lines: string[], note = '', then?: () => void) {
    this.stop();
    this.with = who; this.said = [...lines]; this.note = note; this.then = then;
  }

  private stop() { this.chat = null; this.window.hide(); this.input.open = null; delete document.documentElement.dataset.talking; this.with = null; this.said = []; this.note = ''; this.then = undefined; }

  private far(f: Friend) { return Math.hypot(f.pos.x - this.hero.pos.x, f.pos.z - this.hero.pos.z); }

  private near() { return this.people.filter((s) => s.who.here && this.far(s.who) < REACH + (s.who.def.radius ?? 0.4)).sort((a, b) => this.far(a.who) - this.far(b.who))[0]; }

  private chore() {
    const p = this.hero.pos, d = (t: Task) => Math.hypot(t.at.x - p.x, t.at.z - p.z);
    return this.hero.down ? undefined : this.tasks.filter((t) => d(t) < (t.reach ?? 1.9) && t.label()).sort((a, b) => d(a) - d(b))[0] ?? (this.near() ? undefined : this.passer?.());
  }

  /** Next line, or the start of a talk. `box`: the bubble itself was pressed, which also works from afar. */
  private press(box = false) {
    if (this.chat) { this.window.press(); return; }
    if (this.with) {
      this.said.shift();
      if (this.said.length) return;
      const { then } = this;
      this.stop();
      then?.();
      return;
    }
    const s = this.near() ?? null, task = this.chore();
    if (task) task.run(); else if (s) this.start(s); else if (box) this.wanted = this.people.find((p) => p.who.here && p.news()) ?? null;
  }

  /** Lets whoever wants the hero's attention call out, once. Nobody does so into a fight. */
  private greet() {
    const s = this.people.find(({ who, calls }) => calls && who.here && !this.memory.has(calls.remember) && this.far(who) < (calls.reach ?? 9));
    if (!s?.calls || this.danger()) return;
    this.memory.add(s.calls.remember);
    this.call(s.who, s.calls.line);
  }

  private start(s: Speaker) {
    if (this.hero.down) return;
    this.wanted = null;
    if (s.calls) this.memory.add(s.calls.remember); // already talking: nobody calls out for it afterwards
    if (this.danger()) { this.call(s.who, BUSY[this.warned++ % BUSY.length]); return; }
    const it = s.begin(this.memory);
    if ('lines' in it && it.lines.length === 1 && !it.then) { this.say(s.who, it.lines); return; }
    this.converse(s.who, 'lines' in it ? { start: 'all', parts: { all: { say: it.lines, run: it.then } } } : it);
  }

  /** Opens the window. The world goes on, but the hero stands still and no enemy moves. */
  converse(who: Friend, story: Conversation) {
    this.stop();
    this.shout = null;
    this.chat = new Chat(story, this.memory, this.quests);
    this.with = who;
    this.window.show(who, this.chat);
    this.input.open = 'interact';
    document.documentElement.dataset.talking = '';
  }

  /** After an answer: puts the window away once all is said, and only then lets things happen. */
  private settle() {
    const { chat } = this;
    if (!chat?.over) return;
    this.stop();
    chat.after();
  }

  /** Paints the portrait. Call right before the game is drawn. */
  paint(r: THREE.WebGLRenderer, scene: THREE.Scene) { this.window.paint(r, scene); }

  /** Whether a click landed on someone, judged on screen. */
  private over({ who }: Speaker, e: PointerEvent) {
    const a = this.project(who.pos, 0), b = this.project(who.pos, who.def.height + 0.35), h = a.y - b.y;
    return e.clientY > b.y && e.clientY < a.y + h * 0.1 && Math.abs(e.clientX - (a.x + b.x) / 2) < h * 0.42;
  }

  private project(p: THREE.Vector3, up: number) {
    const v = this.at.copy(p).setY(p.y + up).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.page.w, y: ((1 - v.y) / 2) * this.page.h };
  }

  private show(html: string, kind: string) {
    if (html + kind === this.shown) return;
    this.shown = html + kind;
    if (html) { this.box.innerHTML = html; this.box.className = `on ${kind}`; this.size = { w: this.box.offsetWidth, h: this.box.offsetHeight }; } else this.box.classList.remove('on');
  }

  /** After the camera has moved. */
  update(dt = 0) {
    if (this.with && (this.far(this.with) > LEAVE || this.hero.down)) this.stop();
    if (!this.with && !this.shout && !this.input.paused && !this.hero.down) this.greet();
    const near = this.near(), task = this.with || this.shout ? undefined : this.chore(); // what is called out is there for a moment, a label can wait; its key works all the while
    this.marks.update(this.input.paused ? [] : this.people, (w) => w === this.with || w === this.shout?.who || (!task && !this.shout && w === near?.who), this.aim());
    if (this.shout && (this.shout.left -= dt) <= 0) this.shout = null;
    if (this.wanted && near === this.wanted && !this.with) { this.input.reset(); this.start(near); }
    if (this.wanted && this.input.move.lengthSq() === 0 && !near) this.wanted = null; // stopped short: they changed their mind
    const who: Voice | undefined = this.with ?? (task ? { pos: task.sign ?? task.at, def: { name: task.label(), height: task.height } } : undefined) ?? this.shout?.who ?? near?.who;
    if (!who || this.chat || this.input.paused) { this.show('', ''); return; }
    const { key } = this;
    if (this.with) this.show(`<b>${who.def.name}</b>${this.said[0]}${this.note && this.said.length === 1 ? `<em>${key}${this.note}</em>` : key}`, '');
    else if (this.shout) this.show(`<b>${who.def.name}</b>${this.shout.line}`, 'call');
    else this.show(`<b>${who.def.name}</b>${key}`, 'brief');
    // sits above the head, and stays on screen while someone is speaking
    const { w, h } = this.size, { w: W, h: H } = this.page, p = this.project(who.pos, who.def.height + 0.75);
    if (!this.with && !this.shout && (p.x < 0 || p.x > W || p.y < 0 || p.y > H)) { this.show('', ''); return; }
    const side = this.project(this.hero.pos, 1).x - p.x, lean = !this.with && !this.shout ? 0.5 : side > 0 ? 0.86 : 0.14; // speech leans away from the hero, so it does not cover them
    const x = THREE.MathUtils.clamp(p.x - w * lean, 10, W - w - 10), top = this.guide && this.shout && !this.with && x + w > this.guide.x ? this.guide.y : 10, y = THREE.MathUtils.clamp(p.y - h - 8, top, H - h - 80);
    this.box.style.setProperty('--tail', `${THREE.MathUtils.clamp(p.x - x, 22, w - 22).toFixed(1)}px`);
    this.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
}
