import './theme';
import css from './abilities.css?inline'; // as text, because a strict host allows no style files
import { sounds } from '../audio/sounds';
import { CAP, sparksBy } from '../game/levels';
import type { Ability, AbilityInfo, Forms, Role, SavedForms, Step } from '../hero/forms';
import type { Place } from '../hero/paths';
import { keyName, keys } from '../input/bindings';
import { buttonName, drawButton, nameOf, onButtons } from '../input/hints';
import type { Family } from '../input/pad';
import type { Demonstration } from '../practice';
import { mouse, type Slot, slots } from './hud';
import { busy, close, isOpen, open } from './screens';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const art = (name: string) => `${import.meta.env.BASE_URL}hud/${name}.webp`;
const PUT = 'put.'; // before the move of an ability that can go on the key, among the ids of choices
/** Choices without a picture in public/hud/choices/ yet: the masteries, and the Heart from its third step on. */
const UNPAINTED = /^mastery\.|^heart\.(need|payback|notyet|spreading|selfanswer|finisher|blaze|shared|brink)$/;

/**
 * Where the player shapes the abilities. The hero shows what is pointed at, the bar below him is the one from the fight, and on the right runs the
 * path of one key. The rules are in src/hero/forms.ts; how the screen works is in docs/ABILITY_SCREEN.md.
 */
export class AbilityScreen {
  private root = el('section');
  private note = el('div');
  private line = '';
  private at: Place;
  private tiles = new Map<Place, HTMLButtonElement>();
  private path: HTMLElement; private head: HTMLElement; private undo: HTMLButtonElement; private leave: HTMLButtonElement;
  private looked: string | undefined; // the choice being pointed at
  private own: string | undefined; // the choice he shows of his own accord, while nothing is pointed at
  private newest?: Ability; // a second ability first seen on this visit, which keeps its spark until the screen closes
  private ready: string[] = []; // the steps that could be chosen at the last drawing, to see which have just opened
  private undoing: { place: Place; was: SavedForms }[] = [];
  private family: Family | null = null;

  constructor(private forms: Forms, private stage: Demonstration) {
    const style = el('style');
    style.textContent = css;
    document.head.append(style);
    const { root, note } = this;
    this.at = forms.list[0].role;
    root.dataset.screen = 'abilities';
    root.setAttribute('aria-label', 'Abilities');
    root.innerHTML = `<div class="head"><h2>Abilities</h2><p role="status"></p></div><div class="bar" role="tablist"></div>
      <div class="path"><div class="steps"></div><div class="foot"><button class="ui-item ui-small" data-undo hidden>Undo</button><button class="ui-item ui-small" data-back>Back</button></div></div>`;
    this.head = root.querySelector('.head')!; this.path = root.querySelector('.steps')!; this.undo = root.querySelector('[data-undo]')!; this.leave = root.querySelector('[data-back]')!;
    this.leave.onclick = () => this.close();
    this.undo.onclick = () => this.takeBack();
    const bar = root.querySelector('.bar')!;
    for (const place of [...forms.list.map((a): Place => a.role), 'heart' as const]) {
      const t = el('button', `tile ${place}`, '<img alt=""><div class="when"></div><i class="spark"></i><div class="lit"></div><div class="key"></div>');
      t.querySelector<HTMLElement>('.key')!.hidden = place === 'heart'; // it is always at work
      t.setAttribute('role', 'tab');
      t.dataset.place = place;
      t.addEventListener('focus', () => this.look(place));
      t.onclick = (e) => { this.look(place); if (!e.detail) this.enter(); }; // pressed with a key or a controller, which go on to the choices
      this.tiles.set(place, t);
      bar.append(t);
    }
    root.addEventListener('keydown', (e) => this.key(e));
    root.addEventListener('padstep', (e) => { const [x, y] = (e as CustomEvent<[number, number]>).detail; if (this.step(x, y)) e.preventDefault(); });
    root.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!e.isTrusted) this.takeBack(); }); // what a controller's X does in a menu
    root.addEventListener('pointerleave', () => this.point());
    onButtons((f) => { this.family = f; this.label(); }); // also runs after a change of keys
    note.id = 'newability';
    document.body.append(note);
    stage.round = () => this.offer();
    forms.watch(() => { this.say(); if (isOpen(root)) this.draw(); });
    this.say();
  }

  toggle() { if (isOpen(this.root)) this.close(); else if (!busy()) this.open(); }

  open() {
    const { forms, root } = this;
    this.undoing = [];
    this.looked = this.newest = undefined;
    this.at = forms.offered?.role ?? this.places.find((p) => forms.waits(p)) ?? this.at; // straight to where there is something to do
    this.meet();
    this.stage.enter();
    this.ready = this.choosable();
    this.draw();
    this.label();
    open(root, { back: () => this.close() });
    this.tiles.get(this.at)!.focus({ preventScroll: true });
    this.play();
  }

  private close() { close(this.root); this.stage.leave(); }

  /** The keys, and the Heart once there is something in it. */
  private get places(): Place[] { return [...this.tiles.keys()].filter((p) => p !== 'heart' || this.forms.path(p).length); }
  private on(place: Place): AbilityInfo | undefined { return this.forms.list.find((a) => a.role === place); }
  private slot(a: AbilityInfo): Slot { return slots(this.forms.list)[this.forms.list.findIndex((o) => o.role === a.role)]; }
  private get buttons() { return [...this.path.querySelectorAll<HTMLButtonElement>('button')]; }

  // --- moving about

  /** Goes from the bar to the choices: to the first that can be made now, else to the furthest one made, else to the first there is. */
  private enter() { (this.path.querySelector<HTMLElement>('.step.open button') ?? [...this.path.querySelectorAll<HTMLElement>('[data-choice][aria-pressed=true]')].at(-1) ?? this.buttons[0])?.focus(); }

  /** The buttons beside the bar, line by line. */
  private get lines(): HTMLElement[][] {
    const lines: HTMLElement[][] = [];
    for (const box of this.path.querySelectorAll<HTMLElement>('.two, .step')) { const all = [...box.querySelectorAll('button')]; if (box.matches('.open, .next')) lines.push(...all.map((b) => [b])); else if (all.length) lines.push(all); }
    return [...lines, this.undo.hidden ? [this.leave] : [this.undo, this.leave]];
  }

  /** Arrows and stick: along the bar, up from it or on past its end to the choices, line by line among those, and left out of a line back to the bar. */
  private step(x: number, y: number) {
    const at = document.activeElement as HTMLElement, tiles = this.places.map((p) => this.tiles.get(p)!), i = tiles.indexOf(at as HTMLButtonElement), { lines } = this, row = lines.findIndex((l) => l.includes(at));
    if (i >= 0) {
      if (y < 0 || (x > 0 && i === tiles.length - 1)) this.enter(); else tiles[i + x]?.focus();
    } else if (row < 0) return false;
    else if (y) { const to = lines[row + y]; (to?.find((b) => b.getAttribute('aria-pressed') === 'true') ?? to?.[0])?.focus(); } else {
      const next = lines[row].indexOf(at) + x;
      if (next < 0) this.tiles.get(this.at)!.focus(); else lines[row][next]?.focus();
    }
    return true;
  }

  /** The same key that uses an ability in a fight finds it here. */
  private key(e: KeyboardEvent) {
    if (e.code === 'Backspace' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z')) { e.preventDefault(); this.takeBack(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.code];
    if (way) { if (this.step(...way)) e.preventDefault(); return; }
    if (e.repeat || /^(Enter|Space|Tab|Escape)/.test(e.code)) return;
    const a = this.forms.list.find((o) => keys.of(this.slot(o).use).includes(e.code));
    if (!a) return;
    e.preventDefault();
    this.tiles.get(a.role)!.focus();
  }

  private label() {
    const { family } = this;
    this.undo.innerHTML = `Undo${family ? ` ${drawButton(buttonName(2, family))}` : ''}`;
    for (const a of this.forms.list) {
      const key = this.tiles.get(a.role)!.querySelector<HTMLElement>('.key')!, { use } = this.slot(a), name = family && nameOf(use, family), code = keys.of(use)[0] ?? '';
      key.classList.toggle('pad', !!name);
      if (name) key.innerHTML = drawButton(name); else if (/^Mouse[02]$/.test(code)) key.innerHTML = mouse(code); else key.textContent = keyName(code);
      key.hidden = !name && !code;
    }
  }

  // --- looking

  private look(place: Place) {
    if (place === this.at) { this.point(); return; }
    this.at = place;
    this.looked = undefined;
    this.meet();
    this.ready = this.choosable();
    this.draw();
    this.play();
  }
  /** A second ability for this key counts as seen now, so the line during play stops asking. */
  private meet() {
    const { offered } = this.forms;
    if (offered?.role !== this.at) return;
    this.newest = offered.move;
    this.forms.tried(offered.move);
  }

  /** The hero tries on what is pointed at, and goes back to what is his when nothing is. */
  private point(id?: string) {
    if (id === this.looked) return;
    const was = this.looked;
    this.looked = id;
    this.mark();
    this.tell();
    if (this.own || ![id, was].every((o) => !o || this.mine(o))) this.play(); // from one that is his to another nothing changes
  }
  private mark() { const id = this.looked ?? this.own; for (const b of this.buttons) b.classList.toggle('shown', !!id && b.dataset.choice === id); }
  private mine(id: string) { return id.startsWith(PUT) ? this.on(this.at)?.move === id.slice(PUT.length) : this.forms.path(this.at).some((s) => s.taken === id); }

  /** While the player only watches, he goes through what could be chosen: the ability as it is, then each choice. */
  private offer() {
    if (this.looked) return;
    const ids = this.forms.path(this.at).find((s) => s.state === 'open')?.options.map((o) => o.id) ?? [], was = this.own, next = was ? ids[ids.indexOf(was) + 1] : ids[0];
    if (next === was) return;
    this.play(next);
  }

  private play(own?: string) {
    this.own = own;
    this.mark();
    const { at, forms } = this, looked = this.looked ?? own, put = looked?.startsWith(PUT) ? forms.all.find((a) => a.move === looked.slice(PUT.length)) : undefined;
    this.stage.show(at, put ?? this.on(at), forms.save(), put ? undefined : looked);
  }

  // --- choosing

  private take(id: string) {
    const { forms, at } = this;
    if (this.mine(id)) return; // it is his already; Undo and Take back are what let go
    if (!this.act(() => (id.startsWith(PUT) ? forms.put(id.slice(PUT.length) as Ability) : forms.take(at, id)))) { sounds.play('ui.deny'); return; }
    this.path.querySelector<HTMLElement>(`[data-choice="${id}"]`)?.classList.add('took');
    if (id.startsWith(PUT)) this.label();
  }

  private free() {
    if (!this.act(() => this.forms.back(this.at))) return;
    this.play();
    this.enter();
  }

  /** Does something that Undo can take back. */
  private act(f: () => boolean) {
    const was = this.forms.save(), done = f();
    if (done) { this.undoing.push({ place: this.at, was }); this.undo.hidden = false; }
    return done;
  }

  private takeBack() {
    const last = this.undoing.pop(), { forms } = this;
    if (!last) return;
    this.at = last.place;
    this.looked = undefined;
    forms.fill(last.was); // nothing is earned while the game waits, so only the choices differ
    forms.keep(forms.save());
    this.label();
    this.play();
    if (this.undo.hidden) this.tiles.get(this.at)!.focus();
  }

  // --- drawing

  /** Steps of this key where a choice can be made, or changed. */
  private choosable() { return this.forms.path(this.at).filter((s) => s.state === 'open' || s.state === 'taken').map((s) => s.id); }

  private draw() {
    const { forms, at, path } = this, held = (document.activeElement as HTMLElement | null)?.dataset.choice, { places } = this, waiting = places.filter((p) => forms.waits(p)), n = waiting.length;
    this.head.classList.toggle('waits', n > 0);
    this.head.querySelector('p')!.innerHTML = n ? `<i class="spark"></i> ${forms.sparks > 1 ? `${forms.sparks} sparks to place` : forms.sparks ? 'A spark to place' : 'A choice to make'}` : '';
    this.root.classList.toggle('few', n < 3);
    for (const [place, t] of this.tiles) {
      const a = this.on(place), known = !a || forms.knows(a.move), steps = forms.path(place), picture = art(a ? this.slot(a).icon : 'heart'), img = t.querySelector('img')!;
      t.hidden = !places.includes(place);
      if (t.hidden) continue;
      if (img.getAttribute('src') !== picture) img.src = picture;
      t.setAttribute('aria-label', a?.name ?? 'Heart');
      t.setAttribute('aria-selected', `${place === at}`);
      t.classList.toggle('later', !known);
      t.querySelector<HTMLElement>('.spark')!.hidden = !waiting.includes(place) && forms.offered?.role !== place;
      t.querySelector('.when')!.innerHTML = known ? '' : `Level<b>${forms.levelOf(a!.move)}</b>`;
      t.querySelector('.lit')!.innerHTML = known && steps.length > 1 ? steps.map((s) => `<i class="${s.state === 'taken' ? 'on' : ''}"></i>`).join('') : '';
    }
    const a = this.on(at), steps = forms.path(at), next = steps.find((s) => s.state !== 'taken'), last = steps.filter((s) => s.free).pop(), both = a ? forms.known(at as Role) : [], opened = this.choosable().filter((id) => !this.ready.includes(id));
    path.replaceChildren(el('h3'), el('p', 'does'), el('p', 'cost'));
    if (both.length > 1) path.append(this.box('two', '', both.map((o) => this.choice(PUT + o.move, o.name, o === a))));
    for (const s of steps) {
      if (s.state === 'taken') {
        const box = this.box('step taken', '', s.options.map((o) => this.choice(o.id, o.name, o.id === s.taken)));
        if (s === last) { const b = el('button', 'back', 'Take back'); b.onclick = (e) => { if (e.detail < 2) this.free(); }; box.querySelector('.ways')!.append(b); }
        box.append(el('p', 'says'));
        path.append(box);
      } else if (s === next) {
        const open = s.state === 'open';
        path.append(this.box(`step ${open ? 'open' : 'next'}${open && opened.includes(s.id) ? ' opens' : ''}`, open ? `${s.ask}<span>Choose one</span>` : this.when(s) || s.ask, s.options.map((o) => this.choice(o.id, o.name, false, o.does))));
      } else path.append(this.box('step later', `${this.when(s) && `<b>${this.when(s)}</b>`}${s.ask}`, []));
    }
    this.ready = this.choosable();
    this.tell();
    path.querySelector('.opens')?.scrollIntoView({ block: 'nearest' });
    this.mark();
    if (held) (path.querySelector<HTMLElement>(`[data-choice="${held}"]`) ?? this.tiles.get(at)!).focus({ preventScroll: true });
    this.undo.hidden = !this.undoing.length;
  }

  private box(cls: string, title: string, buttons: HTMLElement[]) {
    const box = el('div', cls, title && `<h4>${title}</h4>`), ways = el('div', 'ways');
    ways.append(...buttons);
    if (buttons.length) box.append(ways);
    return box;
  }

  private choice(id: string, name: string, on: boolean, does = '') {
    const b = el('button', does ? 'card' : 'chip', `<b>${name}</b>${does && `<span>${does}</span>`}`), second = id.startsWith(PUT) && this.forms.all.find((a) => a.move === id.slice(PUT.length)), picture = second ? this.icon(second) : UNPAINTED.test(id) ? '' : `choices/${id}`;
    if (picture) b.prepend(Object.assign(el('img'), { alt: '', src: art(picture) }));
    if (second && second.move === this.newest && !on) b.append(el('i', 'spark')); // here is what the line during play spoke of
    b.dataset.choice = id;
    b.setAttribute('aria-pressed', `${on}`);
    b.addEventListener('focus', () => this.point(id));
    b.addEventListener('pointerenter', () => this.point(id));
    b.addEventListener('pointerleave', () => { if (document.activeElement !== b) this.point(); });
    b.onclick = (e) => { if (e.detail < 2) this.take(id); }; // the next step can open right where the last one was, so a double click must not go on
    return b;
  }

  /** What a step that cannot be chosen yet is waiting for. */
  private when(s: Step) {
    const { forms } = this, a = this.on(this.at), from = Math.max(s.level, a ? forms.levelOf(a.move) : 1);
    if (forms.level < from) return `Level ${from}`;
    if (s.state !== 'spark') return ''; // only the step before it
    let next = forms.level + 1;
    while (next <= CAP && sparksBy(next) <= sparksBy(forms.level)) next++;
    return next > CAP ? 'Take a spark back to use it here' : `Next spark at level ${next}`;
  }

  /** The words that follow what is pointed at: the ability at the top, and the line below each step that is lit. */
  private tell() {
    const { forms, at, looked, path } = this, a = (looked?.startsWith(PUT) && forms.all.find((o) => o.move === looked.slice(PUT.length))) || this.on(at);
    path.querySelector('h3')!.textContent = a?.name ?? 'Heart';
    path.querySelector('.does')!.textContent = a ? slots([a])[0].does : 'Always at work, whatever you do.';
    if (a) { const { cost, wait } = this.stage.facts(a.move); path.querySelector('.cost')!.textContent = `${cost ? `${cost} energy` : 'No energy'}, ready after ${+wait.toFixed(1)} s`; }
    const taken = forms.path(at).filter((s) => s.state === 'taken');
    path.querySelectorAll('.step.taken .says').forEach((p, i) => { const s = taken[i]; if (s) p.textContent = (s.options.find((o) => o.id === looked) ?? s.options.find((o) => o.id === s.taken))!.does; });
  }

  /** The line during play that says something new has come: large for a moment, then a line that stays until it is dealt with. */
  private say() {
    const { forms, note } = this, { sparks } = forms, waits = this.places.some((p) => forms.waits(p));
    // One thing at a time: a new ability first, until a later level brings a spark. Someone who never uses it must still hear of those.
    const fresh = forms.list.find((o) => o.move === forms.fresh && !(waits && forms.level > forms.levelOf(o.move))), a = fresh ?? (waits && forms.fresh ? undefined : forms.offered), line = a ? a.move : waits ? `spark${sparks}` : '';
    if (line && line !== this.line) {
      note.innerHTML = `${a ? `<img alt="" src="${art(this.icon(a))}">` : '<i class="spark"></i>'}<span>${a ? `New ability: ${a.name}` : sparks > 1 ? `${sparks} sparks to place` : 'A spark to place'}</span> <span class="ui-key"><button-hint for="${fresh ? this.slot(fresh).use : 'forms'}"></button-hint></span>`;
      note.classList.remove('arrives');
      void note.offsetWidth; // so that it starts over
      note.classList.add('arrives');
    }
    this.line = line;
    note.classList.toggle('on', !!line);
  }
  private icon(a: AbilityInfo) { return slots([a])[0].icon; }
}
