import './theme';
import css from './abilities.css?inline'; // as text, because a strict host allows no style files
import { sounds } from '../audio/sounds';
import type { Ability, AbilityInfo, FormId, Forms } from '../hero/forms';
import { keyName, keys } from '../input/bindings';
import { drawButton, nameOf, onButtons } from '../input/hints';
import type { Action } from '../input/input';
import type { Family } from '../input/pad';
import type { Demonstration } from '../practice';
import { sparksBy } from '../game/levels';
import { mouse, type Slot, slots } from './hud';
import { busy, close, isOpen, open } from './screens';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

type State = 'taken' | 'open' | 'later';
interface Step { state: State; says: string; options: { id: FormId; name: string; does: string }[] }

/**
 * Where the player shapes the abilities. The hero shows what is pointed at, the bar below him is the one from the fight, and on the right runs the
 * path of one ability. See docs/ABILITY_SCREEN.md.
 */
export class AbilityScreen {
  private root = el('section');
  private note = el('div');
  private line = '';
  private at: AbilityInfo;
  private tiles = new Map<Ability, HTMLButtonElement>();
  private path: HTMLElement; private head: HTMLElement; private undo: HTMLButtonElement;
  private looked: string | undefined; // the choice being pointed at
  private slots: Slot[];
  private undoing: Record<string, FormId | undefined>[] = [];

  constructor(private forms: Forms, private stage: Demonstration) {
    const style = el('style');
    style.textContent = css;
    document.head.append(style);
    const { root, note } = this;
    this.at = forms.list[0];
    this.slots = slots(forms.list);
    root.dataset.screen = 'abilities';
    root.setAttribute('aria-label', 'Abilities');
    root.innerHTML = `<div class="head"><h2>Abilities</h2><p role="status"></p></div><div class="bar" role="tablist"></div>
      <div class="path"><div class="steps"></div><div class="foot"><button class="ui-item ui-small" data-undo hidden>Undo</button><button class="ui-item ui-small" data-back>Back</button></div></div>`;
    this.head = root.querySelector('.head')!; this.path = root.querySelector('.steps')!; this.undo = root.querySelector('[data-undo]')!;
    root.querySelector<HTMLElement>('[data-back]')!.onclick = () => this.close();
    this.undo.onclick = () => this.takeBack();
    const bar = root.querySelector('.bar')!;
    forms.list.forEach((a) => {
      const t = el('button', `tile${a.role === 'dodge' ? ' last' : ''}`, `<img alt="" src="${import.meta.env.BASE_URL}hud/${this.slot(a).icon}.webp"><div class="when"></div><i class="spark"></i><div class="key"></div>`);
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-label', a.name);
      t.dataset.move = a.move;
      t.addEventListener('focus', () => this.look(a));
      t.onclick = (e) => { this.look(a); if (!e.detail) this.enter(); }; // pressed with a key or a controller, which go on to the choices
      this.tiles.set(a.move, t);
      bar.append(t);
    });
    root.addEventListener('keydown', (e) => this.key(e));
    root.addEventListener('padstep', (e) => { const [x, y] = (e as CustomEvent<[number, number]>).detail; if (this.step(x, y)) e.preventDefault(); });
    root.addEventListener('pointerleave', () => this.point());
    onButtons((f) => this.label(f)); // also runs after a change of keys
    note.id = 'newability';
    document.body.append(note);
    forms.watch(() => { this.say(); if (isOpen(root)) this.draw(); });
    this.say();
  }

  toggle() { if (isOpen(this.root)) this.close(); else if (!busy()) this.open(); }

  open() {
    const { forms, root } = this;
    this.undoing = [];
    this.looked = undefined;
    this.at = forms.list.find((a) => this.waits(a)) ?? this.at; // straight to where there is something to do
    this.stage.enter();
    this.draw();
    open(root, { back: () => this.close() });
    this.tiles.get(this.at.move)!.focus({ preventScroll: true });
    this.play();
  }

  private close() { close(this.root); this.stage.leave(); }

  private slot(a: AbilityInfo) { return this.slots[this.forms.list.indexOf(a)]; }
  private use(a: AbilityInfo): Action { return this.slot(a).use; }

  /** Goes from the bar to the choices: to the one that can be made now, else to what is his, else to the first. */
  private enter() { (this.path.querySelector<HTMLElement>('.step.open .card') ?? this.path.querySelector<HTMLElement>('.card[aria-pressed=true]') ?? this.path.querySelector<HTMLElement>('.card'))?.focus(); }

  /** Arrows and stick: along the bar, up or on past its end to the choices, up and down among those, and left back to the bar. False when it is none of these. */
  private step(x: number, y: number) {
    const at = document.activeElement as HTMLElement | null, tiles = [...this.tiles.values()], i = tiles.indexOf(at as HTMLButtonElement);
    if (i >= 0) {
      if (y < 0 || (x > 0 && i === tiles.length - 1)) this.enter(); else tiles[i + x]?.focus();
      return true;
    }
    if (x < 0 && at?.closest('.card, [data-undo]')) { this.tiles.get(this.at.move)!.focus(); return true; }
    if (x > 0 && at?.closest('.card')) return true;
    if (y > 0 && !this.undo.hidden && at && at === [...this.path.querySelectorAll('.card')].at(-1)) { this.undo.focus(); return true; } // Back is nearer for a controller, which goes by distance
    return false;
  }

  /** The same key that uses an ability in a fight finds it here. */
  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.code];
    if (way) { if (this.step(...way)) e.preventDefault(); return; }
    if (e.repeat || /^(Enter|Space|Tab|Escape)/.test(e.code)) return;
    const a = this.forms.list.find((o) => keys.of(this.use(o)).includes(e.code));
    if (!a) return;
    e.preventDefault();
    this.tiles.get(a.move)!.focus();
  }

  private label(family: Family | null) {
    for (const a of this.forms.list) {
      const key = this.tiles.get(a.move)!.querySelector<HTMLElement>('.key')!, use = this.use(a), name = family && nameOf(use, family), code = keys.of(use)[0] ?? '';
      key.classList.toggle('pad', !!name);
      if (name) key.innerHTML = drawButton(name); else if (/^Mouse[02]$/.test(code)) key.innerHTML = mouse(code); else key.textContent = keyName(code);
      key.hidden = !name && !code;
    }
  }

  // --- what an ability can become

  private steps(a: AbilityInfo): Step[] {
    const { forms } = this, [shape] = forms.path(a.role), state: State = shape.state === 'spark' ? 'later' : shape.state;
    let next = Math.max(forms.level, shape.level, forms.levelOf(a.move)); // when a spark for it can be had
    while (next < 99 && sparksBy(next) <= sparksBy(forms.level)) next++;
    return [{ state, says: state === 'taken' ? 'Yours. Swap any time' : state === 'open' ? 'Choose one' : `Level ${next}`, options: a.forms }];
  }
  private waits(a: AbilityInfo) { return this.steps(a).some((s) => s.state === 'open'); }
  private get picked() { return Object.fromEntries(this.forms.list.flatMap((a) => { const f = this.forms.of(a.move); return f ? [[a.move, f]] : []; })) as Partial<Record<Ability, FormId>>; }

  // --- looking

  private look(a: AbilityInfo) {
    if (a === this.at) { this.point(); return; }
    this.at = a;
    this.looked = undefined;
    this.draw();
    this.play();
  }

  /** The hero tries on what is pointed at, and goes back to what is his when nothing is. */
  private point(id?: FormId) {
    if (id === this.looked) return;
    const was = this.looked ?? this.forms.of(this.at.move);
    this.looked = id;
    for (const c of this.path.querySelectorAll<HTMLElement>('.card')) c.classList.toggle('shown', c.dataset.form === id);
    if ((id ?? this.forms.of(this.at.move)) !== was) this.play();
  }

  private play() {
    const { at, looked } = this;
    this.stage.show(at, { ...this.picked, ...(looked ? { [at.move]: looked } : {}) }, looked);
  }

  // --- choosing

  private take(id: FormId) {
    const { forms, at } = this, before = forms.of(at.move);
    if (before === id) return; // it is his already; Undo is what lets go
    if (!forms.pick(id)) { sounds.play('ui.deny'); return; }
    this.undoing.push({ [at.move]: before });
    this.draw();
    this.path.querySelector<HTMLElement>(`[data-form="${id}"]`)?.classList.add('took');
  }

  private takeBack() {
    const last = this.undoing.pop(), { forms } = this;
    if (!last) return;
    const [move, before] = Object.entries(last)[0] as [Ability, FormId | undefined], now = forms.of(move);
    if (before) forms.pick(before); else if (now) forms.pick(now);
    this.at = forms.list.find((a) => a.move === move)!;
    this.looked = undefined;
    this.draw();
    this.play();
    if (this.undo.hidden) this.tiles.get(move)!.focus();
  }

  // --- drawing

  private draw() {
    const { forms, at, path } = this, held = (document.activeElement as HTMLElement | null)?.dataset.form, n = forms.list.filter((a) => this.waits(a)).length ? forms.spare : 0;
    this.head.classList.toggle('waits', n > 0);
    this.head.querySelector('p')!.innerHTML = n ? `<i class="spark"></i> ${n > 1 ? `${n} choices to make` : 'A choice to make'}` : '';
    for (const [move, t] of this.tiles) {
      const a = forms.list.find((o) => o.move === move)!, known = forms.knows(move);
      t.classList.toggle('later', !known);
      t.setAttribute('aria-selected', `${a === at}`);
      t.querySelector<HTMLElement>('.spark')!.hidden = !this.waits(a);
      t.querySelector('.when')!.innerHTML = known ? '' : `Level<b>${forms.levelOf(move)}</b>`;
    }
    const { cost, wait } = this.stage.facts(at.move);
    path.replaceChildren(el('h3', '', at.name), el('p', 'does', this.slot(at).does), el('p', 'cost', `${cost ? `${cost} energy` : 'No energy'}, ready after ${+wait.toFixed(1)} s`), ...this.steps(at).map((s) => {
      const box = el('div', `step ${s.state}`, `<h4>${s.says}</h4>`);
      for (const o of s.options) {
        const c = el('button', `card${o.id === this.looked ? ' shown' : ''}`, `<b>${o.name}</b><span>${o.does}</span>`);
        c.dataset.form = o.id;
        c.setAttribute('aria-pressed', `${forms.has(o.id)}`);
        c.addEventListener('focus', () => this.point(o.id));
        c.addEventListener('pointerenter', () => this.point(o.id));
        c.addEventListener('pointerleave', () => { if (document.activeElement !== c) this.point(); });
        c.onclick = () => this.take(o.id);
        box.append(c);
      }
      return box;
    }));
    if (held) path.querySelector<HTMLElement>(`[data-form="${held}"]`)?.focus({ preventScroll: true });
    this.undo.hidden = !this.undoing.length;
  }

  /** The line during play that says something new has come: large for a moment, then a line that stays until it is dealt with. */
  private say() {
    const { forms, note } = this, { fresh, spare } = forms, a = forms.list.find((o) => o.move === fresh), line = a ? a.move : spare ? `grow${spare}` : ''; // one thing at a time, and the ability first
    if (line && line !== this.line) {
      note.innerHTML = `${a ? `<img alt="" src="${import.meta.env.BASE_URL}hud/${this.slot(a).icon}.webp">` : '<i class="spark"></i>'}<span>${a ? `New ability: ${a.name}` : 'Choose how an ability grows'}</span> <span class="ui-key"><button-hint for="${a ? this.use(a) : 'forms'}"></button-hint></span>`;
      note.classList.remove('news');
      void note.offsetWidth; // so that it starts over
      note.classList.add('news');
    }
    this.line = line;
    note.classList.toggle('on', !!line);
  }
}
