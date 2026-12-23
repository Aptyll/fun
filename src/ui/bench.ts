import { reworks, type Rework } from '../loot/craft';
import type { Gear } from '../loot/gear';
import { lines, STATS, written, type Item } from '../loot/items';

// The part of the gear screen where a worn item is reworked: a plain list of what it could become. The card below it shows what the choice in view would do.

const SETTLE = 400; // ms after a change in which presses do nothing: another choice now stands where the last one was
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => Object.assign(document.createElement(tag), { textContent: text });

export class Bench {
  readonly root = make('div');
  /** The choice in view. */
  now: Rework | null = null;
  private item: Item | null = null;
  private changedAt = 0;

  /** `looked` runs when another choice comes into view. `chosen` pays and changes the item. */
  constructor(private looked: () => void, private chosen: (r: Rework) => void) { this.root.className = 'bench'; }

  /** The choice in view, or the first. */
  focus() { (this.root.querySelector<HTMLElement>('.shown') ?? this.root.querySelector('button'))?.focus({ preventScroll: true }); }

  show(item: Item, gear: Gear) {
    const { root } = this, had = root.contains(document.activeElement), list = reworks(item, gear.reach), was = item === this.item ? this.now : null;
    // after a change its place in the list goes to what was swapped out, so a second press would undo it: stay with the group, on its first line
    this.item = item;
    this.now = list.find((r) => r.what === was?.what && r.at === was.at) ?? list[0] ?? null;
    root.replaceChildren();
    const group = (title: string, of: Rework[], text: (r: Rework) => string) => {
      if (!of.length) return;
      const box = make('div');
      box.append(...of.map((r) => this.button(r, text(r), gear.embers < r.cost)));
      root.append(make('p', title), box);
    };
    const cost = (n: number) => `${n} embers`;
    group('Bring it up to your newest finds', list.filter((r) => r.what === 'level'), (r) => `Level ${r.after.level}, ${cost(r.cost)}`);
    item.extra.forEach((e, at) => {
      const own = lines({ ...item, extra: [e] }).at(-1)!, of = list.filter((r) => r.at === at);
      if (of.length) group(`Instead of ${written(own.stat, own.value)} ${STATS[own.stat].name}, for ${cost(of[0].cost)}`, of, (r) => { const l = lines({ ...item, extra: [r.after.extra[at]] }).at(-1)!; return `${written(l.stat, l.value)} ${STATS[l.stat].name}`; });
    });
    if (had) this.focus();
  }

  private button(r: Rework, text: string, dear: boolean) {
    const b = make('button', text);
    b.type = 'button';
    b.className = `${dear ? 'dear' : ''}${r === this.now ? ' shown' : ''}`;
    b.dataset.sound = dear ? 'ui.deny' : 'ui.upgrade';
    b.onfocus = () => {
      if (this.now === r) return;
      this.now = r;
      this.root.querySelector('.shown')?.classList.remove('shown');
      b.classList.add('shown');
      this.looked();
    };
    b.onpointerenter = () => b.focus({ preventScroll: true });
    b.onclick = () => { if (performance.now() - this.changedAt < SETTLE) return; this.changedAt = performance.now(); this.chosen(r); };
    return b;
  }
}
