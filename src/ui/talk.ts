import * as THREE from 'three';
import './theme';
import type { Folk } from '../folk/folk';
import type { Hero } from '../hero/hero';
import type { Input } from '../input/input';
import '../input/hints'; // <button-hint> shows the controller's button by itself

/** Someone who can be talked to. */
export interface Speaker {
  who: Folk;
  /** True while they have something new to say; shows from afar. */
  news(): boolean;
  /** What they say now. `then` runs after the last line, but not when the hero walks off halfway. */
  begin(): { lines: string[]; then?: () => void };
}

/** Something the hero can do by hand, such as turning a wheel. It shows its label up close and answers to the same key as talking. */
export interface Task {
  at: THREE.Vector3;
  /** Metres above `at` for the label. */
  height: number;
  reach?: number;
  /** What it does, as a short order: "Turn the wheel". Empty while there is nothing to do. */
  label(): string;
  run(): void;
}

/** Whoever a line can come from. */
export interface Voice { pos: THREE.Vector3; def: { name: string; height: number } }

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
#talk.far { padding: 0 11px 7px; font-size: calc(24px * var(--text-size, 1)); line-height: 20px; letter-spacing: 2px; color: var(--gold); }
`;

/** Speech bubbles over the people of the world. Nothing stops while someone talks, and walking away ends it. */
export class Talk {
  /** Who is speaking now. */
  with: Folk | null = null;
  /** Someone passing by who can be spoken to, when nobody with something to say stands near. */
  passer: (() => Task | undefined) | null = null;
  private people: Speaker[] = [];
  private tasks: Task[] = [];
  private shout: { who: Voice; line: string; left: number } | null = null;
  private box = document.createElement('div');
  private lines: string[] = [];
  private then?: () => void;
  private note = '';
  private shown = '';
  private readonly key = '<kbd><button-hint for="interact">T</button-hint></kbd>';
  private at = new THREE.Vector3();
  private size = { w: 0, h: 0 };
  private wanted: Speaker | null = null; // clicked from afar: talk on arrival

  constructor(private input: Input, private view: HTMLCanvasElement, private camera: THREE.Camera, private hero: Hero) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.box.id = 'talk';
    this.box.setAttribute('role', 'status');
    document.body.append(this.box);
    input.on('interact', () => this.press());
    this.box.addEventListener('pointerdown', (e) => { if (!input.paused) { e.stopPropagation(); this.press(true); } });
    input.people.push((e) => this.people.some((s) => s.who.here && this.over(s, e)));
    view.addEventListener('pointerdown', (e) => {
      if (input.paused || e.button) return;
      this.wanted = this.people.find((s) => s.who.here && this.over(s, e)) ?? null;
    });
  }

  /** Whether the talk button has something to do here. */
  get taken() { return !!(this.with || this.near() || this.task()); }

  add(s: Speaker) { this.people.push(s); }

  /** Adds something to do by hand. */
  offer(t: Task) { this.tasks.push(t); }

  /** One line called out from any distance. It needs no answer and goes by itself; a conversation comes first. */
  call(who: Voice, line: string, seconds = 1.6 + line.length * 0.055) { this.shout = { who, line, left: seconds }; }

  clear() { this.people = []; this.tasks = []; this.shout = null; this.wanted = null; this.stop(); this.show('', ''); }

  /** Makes someone speak right away. `note` is a last line in gold, for what the hero gained. */
  say(who: Folk, lines: string[], note = '', then?: () => void) {
    this.with = who; this.lines = [...lines]; this.note = note; this.then = then;
  }

  private stop() { this.with = null; this.lines = []; this.note = ''; this.then = undefined; }

  private far(f: Folk) { return Math.hypot(f.pos.x - this.hero.pos.x, f.pos.z - this.hero.pos.z); }

  private near() { return this.people.filter((s) => s.who.here && this.far(s.who) < REACH + s.who.def.radius).sort((a, b) => this.far(a.who) - this.far(b.who))[0]; }

  private task() {
    const p = this.hero.pos, d = (t: Task) => Math.hypot(t.at.x - p.x, t.at.z - p.z);
    return this.hero.down ? undefined : this.tasks.filter((t) => d(t) < (t.reach ?? 1.9) && t.label()).sort((a, b) => d(a) - d(b))[0] ?? (this.near() ? undefined : this.passer?.());
  }

  /** Next line, or the start of a talk. `box`: the bubble itself was pressed, which also works from afar. */
  private press(box = false) {
    if (this.with) {
      this.lines.shift();
      if (this.lines.length) return;
      const { then } = this;
      this.stop();
      then?.();
      return;
    }
    const s = this.near() ?? null, task = this.task();
    if (task) task.run(); else if (s) this.start(s); else if (box) this.wanted = this.people.find((p) => p.who.here && p.news()) ?? null;
  }

  private start(s: Speaker) {
    if (this.hero.down) return;
    this.wanted = null;
    const { lines, then } = s.begin();
    this.say(s.who, lines, '', then);
  }

  /** Whether a click landed on someone, judged on screen. */
  private over({ who }: Speaker, e: PointerEvent) {
    const a = this.project(who.pos, 0), b = this.project(who.pos, who.def.height + 0.35), h = a.y - b.y;
    return e.clientY > b.y && e.clientY < a.y + h * 0.1 && Math.abs(e.clientX - (a.x + b.x) / 2) < h * 0.42;
  }

  private project(p: THREE.Vector3, up: number) {
    const v = this.at.copy(p).setY(p.y + up).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.view.clientWidth, y: ((1 - v.y) / 2) * this.view.clientHeight };
  }

  private show(html: string, kind: string) {
    if (html + kind === this.shown) return;
    this.shown = html + kind;
    if (html) { this.box.innerHTML = html; this.box.className = `on ${kind}`; this.size = { w: this.box.offsetWidth, h: this.box.offsetHeight }; } else this.box.classList.remove('on');
  }

  /** After the camera has moved. */
  update(dt = 0) {
    if (this.with && (this.far(this.with) > LEAVE || this.hero.down)) this.stop();
    const near = this.near(), task = this.with ? undefined : this.task();
    if (this.shout && (this.shout.left -= dt) <= 0) this.shout = null;
    if (this.wanted && near === this.wanted && !this.with) { this.input.reset(); this.start(near); }
    if (this.wanted && this.input.move.lengthSq() === 0 && !near) this.wanted = null; // stopped short: they changed their mind
    const who: Voice | undefined = this.with ?? (task ? { pos: task.at, def: { name: task.label(), height: task.height } } : undefined) ?? this.shout?.who ?? near?.who ?? this.people.find((s) => s.who.here && s.news())?.who;
    if (!who || this.input.paused) { this.show('', ''); return; }
    const { key } = this;
    if (this.with) this.show(`<b>${who.def.name}</b>${this.lines[0]}${this.note && this.lines.length === 1 ? `<em>${key}${this.note}</em>` : key}`, '');
    else if (!task && this.shout) this.show(`<b>${who.def.name}</b>${this.shout.line}`, 'call');
    else if (near || task) this.show(`<b>${who.def.name}</b>${key}`, 'brief');
    else this.show('…', 'far');
    // sits above the head, and stays on screen while someone is speaking
    const { w, h } = this.size, p = this.project(who.pos, who.def.height + (this.with || this.shout || near || task ? 0.75 : 0.95)), W = this.view.clientWidth, H = this.view.clientHeight;
    if (!this.with && !this.shout && (p.x < 0 || p.x > W || p.y < 0 || p.y > H)) { this.show('', ''); return; }
    const side = this.project(this.hero.pos, 1).x - p.x, lean = !this.with && (task || !this.shout) ? 0.5 : side > 0 ? 0.86 : 0.14; // speech leans away from the hero, so it does not cover them
    const x = THREE.MathUtils.clamp(p.x - w * lean, 10, W - w - 10), y = THREE.MathUtils.clamp(p.y - h - 8, 10, H - h - 80);
    this.box.style.setProperty('--tail', `${THREE.MathUtils.clamp(p.x - x, 22, w - 22).toFixed(1)}px`);
    this.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
}
