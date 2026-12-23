import type { Stats } from '../game/stats';
import { settings } from '../game/settings';
import { keyName, keys, type KeyUse } from '../input/bindings';
import { buttonName, drawButton, familyInUse, nameOf as hintName, onButtons } from '../input/hints';
import { BTN } from '../input/pad';
import { RARITY } from '../world/combatfx';
import { compare, remade, strengthened, type Change } from '../loot/compare';
import { reworks } from '../loot/craft';
import { BAG, type Gear } from '../loot/gear';
import { aboutOf, lines, MAX_TEMPER, meltValue, nameOf, powerScale, SLOTS, slotOf, STATS, temperCost, written, type Item, type Slot } from '../loot/items';
import type { Look } from '../loot/look';
import { POWERS } from '../loot/powertable';
import { piecesOf, SETS, type SetId } from '../loot/sets';
import { ORDERS, precious, spare } from '../loot/tidy';
import { sounds } from '../audio/sounds';
import { Bench } from './bench';
import css from './gearscreen.css?inline';
import { busy, close, isOpen, open } from './screens';

// Opened with I. Everything about gear lives here, so the play view stays empty (docs/HUD.md).
// A slot is a plain button: a click acts, a second kind of click (contextmenu) melts, focus and hover both show the details and try the
// item on the hero. There are no buttons beside the details, because the way to them leads over other slots.

const SLOT_NAME: Record<Slot, string> = { blade: 'Blade', cloak: 'Cloak', mail: 'Mail', keepsake: 'Keepsake' };
const RARITY_NAME: Record<Item['rarity'], string> = { common: 'Common', magic: 'Magic', rare: 'Rare', legendary: 'Legendary' };
const WAYS: Partial<Record<KeyUse, [number, number]>> = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };
const ARROWS: Record<string, KeyUse> = { ArrowRight: 'right', ArrowLeft: 'left', ArrowDown: 'down', ArrowUp: 'up' }; // always, and the player's own walking keys too
const TRY_ON = 90;  // ms an item is looked at before the hero puts it on, so sweeping across the bag does not flicker
const SETTLE = 400; // ms before the button that melts several takes a press: it stands where "Clear out" was

type Place = Slot | number;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;

export class GearScreen {
  private root = el('section');
  private purse = el('span', 'purse'); private card = el('div', 'card'); private keys = el('p', 'keys');
  private held = el('span'); private left = el('button'); private right = el('button');
  private slots: { b: HTMLButtonElement; img: HTMLImageElement; plus: HTMLElement; gems: HTMLElement; place: Place }[] = [];
  private shown: Place = 'blade';     // whose details are on the card
  private sure = false;               // a good item needs a second press to melt
  private going: Set<Item> | null = null; private since = 0; // chosen for melting while clearing out, and when that began
  private bench: Bench; private making = false; // reworking a worn item: the bag makes room for what it could become
  private typed = false; private pad = false; // used last: the keyboard, a controller. Hints name what it has
  private trying = 0;
  /** Leads to the owlet's food, for whoever has no key for it. Shown once there is an owlet. */ readonly pet = el('button', 'pet', 'Feed Glim');
  onOpen?: () => void;

  constructor(private gear: Gear, private stats: Stats, private look: Look) {
    const style = el('style');
    style.textContent = css;
    document.head.append(style);
    const { root } = this, head = el('header'), shut = el('button', 'shut', '×'), worn = el('div', 'worn'), bag = el('div', 'bag'), tools = el('div', 'tools');
    root.id = 'gear'; root.dataset.screen = 'inventory'; root.hidden = true;
    root.setAttribute('aria-label', 'Gear');
    shut.dataset.back = ''; shut.setAttribute('aria-label', 'Close');
    shut.onclick = () => this.back();
    this.pet.type = 'button'; this.pet.hidden = true;
    head.append(el('h2', '', 'Gear'), this.purse, this.pet, shut);
    worn.append(...SLOTS.map((s) => this.slot(s)));
    bag.append(...Array.from({ length: BAG }, (_, i) => this.slot(i)));
    this.left.onclick = () => this.sort();
    this.right.onclick = () => this.clear();
    tools.append(this.held, this.left, this.right);
    this.card.setAttribute('aria-live', 'polite');
    this.bench = new Bench(() => this.detail(), (r) => { const i = this.at(this.shown); if (i) gear.rework(i, r); });
    root.append(head, worn, tools, bag, this.bench.root, this.card, this.keys);
    root.addEventListener('padstep', (e) => { e.preventDefault(); this.step((e as CustomEvent<[number, number]>).detail); });
    addEventListener('resize', () => { if (this.open) this.fit(); });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    root.addEventListener('pointermove', () => this.hint(false));
    root.addEventListener('keydown', (e) => {
      this.hint(true);
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const use = ARROWS[e.code] ?? keys.use(e.code), way = use && WAYS[use];
      if (way) { e.preventDefault(); this.step(way); } else if ((e.code === 'Delete' || e.code === 'KeyX') && !e.repeat) this.melt(this.shown);
    });
    gear.watch(() => { if (this.open) this.draw(); });
    onButtons((family) => { this.pad = !!family; if (this.open) this.legend(); });
  }

  get open() { return isOpen(this.root); }

  /** Share of the window it covers, or 0 where it covers everything. */
  get cover() { const w = this.root.getBoundingClientRect().width / innerWidth; return w < 0.75 ? w : 0; }

  /** Opens or closes the screen; every device comes through here. The world keeps moving behind it while main.ts holds the fight. */
  toggle(show = !this.open) {
    const { root, gear } = this;
    if (show === this.open || (show && busy())) return;
    if (!show) { this.going = null; this.making = false; gear.fresh.clear(); clearTimeout(this.trying); this.look.wear(gear.worn); close(root); return; }
    this.sure = false;
    gear.known = true;
    gear.sort(); // only here and on request, so nothing moves under the pointer; also stores
    const find = gear.bag.findIndex((i) => gear.fresh.has(i.id)); // the most useful of the new ones
    this.shown = find >= 0 ? find : SLOTS.find((s) => gear.worn[s]) ?? 'blade';
    this.draw();
    open(root, { pauses: false, back: () => this.back() });
    this.fit();
    this.focus();
    this.onOpen?.();
  }

  /** Escape and a controller's back button: out of clearing or reworking first, then out of the screen. */
  private back() { if (this.going) this.settle(); else if (this.making) this.leave(); else this.toggle(false); }

  private at(place: Place): Item | undefined { return typeof place === 'number' ? this.gear.bag[place] : this.gear.worn[place]; }
  private focus() { this.slots.find((s) => s.place === this.shown)?.b.focus({ preventScroll: true }); }

  private slot(place: Place) {
    const b = el('button', 'slot'), img = el('img'), plus = el('b'), gems = el('i');
    b.type = 'button'; img.alt = '';
    b.onfocus = () => this.show(place);
    b.onpointerenter = () => { if (this.at(place) && b.tabIndex === 0) b.focus({ preventScroll: true }); }; // one selection, whichever device moves it
    b.onclick = () => this.use(place);
    b.oncontextmenu = (e) => { e.preventDefault(); this.melt(place); };
    this.slots.push({ b, img, plus, gems, place });
    return b;
  }

  /** To the next filled slot or button that way. Up and down never skip a row, so the buttons above the bag are met from every column. */
  private step([dx, dy]: [number, number]) {
    const at = document.activeElement?.getBoundingClientRect();
    if (!at) return;
    const ahead = [...this.root.querySelectorAll<HTMLElement>('.slot.has:not([tabindex="-1"]), #gear .pet:not([hidden]), .tools button:not([hidden]), .bench button')].filter((b) => b.offsetParent).map((b) => {
      const r = b.getBoundingClientRect(), x = r.x + r.width / 2 - at.x - at.width / 2, y = r.y + r.height / 2 - at.y - at.height / 2;
      return { b, along: x * dx + y * dy, off: Math.abs(x * dy) + Math.abs(y * dx) };
    }).filter((o) => o.along > 8 && (dy || o.off < at.height / 2));
    const row = Math.min(...ahead.map((o) => o.along)) + (dy ? 12 : 0);
    ahead.filter((o) => o.along <= row).sort((a, b) => a.off - b.off)[0]?.b.focus();
  }

  private show(place: Place) {
    if (place === this.shown || !this.at(place) || this.making || (this.going && typeof place !== 'number')) return;
    this.shown = place;
    this.sure = false;
    this.mark();
    this.detail();
  }

  /** Wears an item from the bag, strengthens a worn one, or while clearing out chooses one. */
  private use(place: Place) {
    const i = this.at(place), { gear, going } = this;
    if (!i || this.making) return;
    if (going) { this.pick(place, i); return; }
    this.shown = place;
    this.sure = false;
    if (typeof place === 'number') gear.wear(i); else gear.temper(i); // the card stays with the same place, where the old item now lies
  }

  private melt(place: Place) {
    const i = this.at(place);
    if (!i || this.making) return;
    if (typeof place !== 'number') { if (!this.going) this.rework(place); return; }
    if (this.going) { this.pick(place, i); return; }
    const asked = this.sure && this.shown === place;
    this.shown = place;
    this.sure = precious(i) && !asked;
    if (this.sure) { this.mark(); this.detail(); return; }
    sounds.play('loot.gold');
    this.gear.melt(i);
    if (this.gear.bag.length || document.activeElement?.classList.contains('slot')) this.focus();
  }

  // --- reworking a worn item

  private rework(place: Slot) {
    const i = this.gear.worn[place];
    this.shown = place;
    if (!i || !reworks(i, this.gear.reach).length) { sounds.play('ui.deny'); return; }
    this.making = true;
    this.draw();
    this.bench.focus();
  }

  private leave() { this.making = false; this.draw(); this.focus(); }

  // --- several at once

  private pick(place: Place, i: Item) {
    if (typeof place !== 'number') return;
    const { going } = this;
    if (going!.has(i)) going!.delete(i); else going!.add(i);
    this.shown = place; this.sure = false;
    this.draw();
  }

  /** First press: chooses what nobody would miss, for the player to look over. Second press: melts it. */
  private clear() {
    const { gear, going } = this;
    if (!going) {
      if (!gear.bag.length) return;
      this.going = new Set(spare(gear, this.stats));
      this.since = performance.now();
      this.sure = false;
      if (typeof this.shown !== 'number') this.shown = 0;
      this.draw();
      return;
    }
    if (performance.now() - this.since < SETTLE) return;
    if (!going.size) { sounds.play('ui.deny'); return; }
    if (!this.sure && [...going].some(precious)) { this.sure = true; this.since = performance.now(); this.draw(); return; }
    this.going = null; this.sure = false;
    sounds.play('loot.gold');
    gear.melt(...going);
  }

  /** Leaves clearing out with everything kept. */
  private settle() { this.going = null; this.sure = false; this.draw(); }

  private sort() {
    if (this.going) { this.settle(); return; }
    if (this.making) { this.leave(); return; }
    const { gear } = this, i = this.at(this.shown);
    gear.sort(gear.order === 'best' ? 'place' : 'best');
    if (typeof this.shown === 'number' && i) { this.shown = gear.bag.indexOf(i); this.mark(); }
  }

  // --- drawing

  private mark() {
    const i = this.at(this.shown), rival = typeof this.shown === 'number' && i && !this.going ? slotOf(i) : null;
    for (const s of this.slots) { s.b.classList.toggle('shown', s.place === this.shown); s.b.classList.toggle('rival', s.place === rival); }
  }

  /** A low window, or large text, gets smaller slots so that the comparison stays in view. */
  private fit() {
    const { root } = this, high = innerHeight / (parseFloat(getComputedStyle(root).getPropertyValue('--text-size')) || 1);
    root.classList.toggle('low', high < 860);
    root.classList.toggle('tiny', high < 560);
  }

  private draw() {
    const { gear, stats, going } = this, done = this.making && !reworks(this.at(this.shown)!, gear.reach).length;
    if (done) this.making = false; // nothing left to change
    const making = this.making && this.at(this.shown);
    if (!this.at(this.shown)) this.shown = typeof this.shown === 'number' && gear.bag.length ? Math.min(this.shown, gear.bag.length - 1) : SLOTS.find((s) => gear.worn[s]) ?? 'blade';
    for (const { b, img, plus, gems, place } of this.slots) {
      const i = this.at(place), carried = typeof place === 'number', better = !!i && carried && !going && compare(i, gear.worn, stats).verdict === 'better';
      b.className = `slot${i ? ' has' : ''}${i && gear.fresh.has(i.id) ? ' fresh' : ''}${better ? ' better' : ''}${i && going?.has(i) ? ' going' : ''}`;
      b.tabIndex = i && !making && (carried || !going) ? 0 : -1;
      b.dataset.sound = going ? 'ui.select' : carried ? 'ui.equip' : i && gear.canTemper(i) ? 'ui.upgrade' : 'ui.deny';
      if (!i) { b.replaceChildren(carried ? '' : SLOT_NAME[place]); b.style.removeProperty('--c'); b.setAttribute('aria-label', carried ? 'Empty' : `${SLOT_NAME[place]}: empty`); continue; }
      const src = this.look.picture(i);
      if (img.getAttribute('src') !== src) img.src = src;
      plus.textContent = i.temper && !carried ? `+${i.temper}` : '';
      gems.textContent = (i.set ? '❖' : '') + (settings.marks ? '◆'.repeat(RARITY[i.rarity].tier) : ''); // part of a set, and rarity without its colour
      if (img.parentNode !== b) b.replaceChildren(img, plus, gems);
      b.style.setProperty('--c', RARITY[i.rarity].css);
      b.setAttribute('aria-label', `${nameOf(i)}, ${i.rarity}${i.set ? `, part of ${SETS[i.set].name}` : ''}${better ? ', better than worn' : ''}`);
      if (going && carried) b.setAttribute('aria-pressed', `${going.has(i)}`); else b.removeAttribute('aria-pressed');
    }
    this.purse.textContent = gear.embers ? count(gear.embers, 'ember') : '';
    const n = gear.bag.length, chosen = going ? [...going] : [];
    this.root.classList.toggle('making', !!making);
    if (making) this.bench.show(making, gear);
    this.held.textContent = making ? 'Change one thing at a time' : going ? 'Faded items go' : `Bag ${n} of ${BAG}`;
    this.held.className = n >= BAG && !going && !making ? 'full' : '';
    this.left.hidden = !going && !making && n < 2; this.right.hidden = !n || !!making;
    this.left.textContent = making ? 'Done' : going ? 'Keep all' : `Sort: ${ORDERS[gear.order]}`;
    const good = chosen.filter(precious).length, worth = chosen.reduce((sum, i) => sum + meltValue(i), 0);
    this.right.textContent = !going ? 'Clear out' : !chosen.length ? 'Nothing chosen' : this.sure ? `Yes, melt ${good} fine ${good === 1 ? 'item' : 'items'} too` : `Melt ${chosen.length} for ${count(worth, 'ember')}`;
    this.right.classList.toggle('burn', chosen.length > 0);
    if (done || (this.right.hidden && document.activeElement === document.body)) this.focus();
    this.mark();
    this.detail();
  }

  private detail() {
    const { card, gear, stats } = this, i = this.at(this.shown);
    this.tryOn(i);
    card.replaceChildren();
    if (!i) { card.append(el('p', 'kind', 'Beaten foes drop gear. Walk over it to pick it up.')); this.legend(); return; }
    card.style.setProperty('--c', RARITY[i.rarity].css);
    card.append(el('h3', '', nameOf(i)), el('p', 'kind', `${RARITY_NAME[i.rarity]}, level ${i.level}. ${aboutOf(i)}`));
    if (this.making) { this.offer(i); this.legend(); return; }
    const power = () => { if (i.power) card.append(el('p', 'power', POWERS[i.power].text(powerScale(i)))); };
    // the answer comes first, so that a long description never pushes it out of a low window
    if (typeof this.shown === 'number') {
      const c = compare(i, gear.worn, stats), old = gear.worn[slotOf(i)];
      card.append(el('p', `says ${c.verdict}`, c.says), this.table(c.changes));
      power();
      if (c.broken) card.append(el('p', 'down', `Gives up: ${SETS[c.broken].three}`));
      if (c.lost && old) card.append(el('p', 'down', `Gives up: ${POWERS[c.lost].text(powerScale(old))}`));
    } else {
      card.append(el('p', '', lines(i).map((l) => `${written(l.stat, l.value)} ${STATS[l.stat].name}`).join(', ')));
      power();
      const full = i.temper >= MAX_TEMPER;
      card.append(el('p', 'says', full ? 'As strong as it can be' : `Strengthen, ${i.temper} of ${MAX_TEMPER} done`), this.table(strengthened(i, stats)));
      if (i.temper || gear.canTemper(i)) card.append(el('p', 'kind', 'It stays here for whatever you wear next.'));
      if (!full && !gear.canTemper(i)) card.append(el('p', 'kind', `Needs ${count(temperCost(i), 'ember')}. Melt gear from your bag to get them.`));
    }
    if (i.set) this.kit(i.set);
    if (i.power && i.rarity === 'legendary') card.append(el('p', 'lore', POWERS[i.power].lore ?? ''));
    this.legend();
  }

  /** A set: which places it fills, and what it gives with two pieces and with all three. */
  private kit(id: SetId) {
    const S = SETS[id], { worn } = this.gear, n = piecesOf(id, worn), box = el('div', 'kit'), places = el('p');
    places.append(el('b', '', S.name), ...S.slots.map((s) => el('span', worn[s]?.set === id ? 'on' : '', SLOT_NAME[s])));
    box.append(places, el('p', n >= 2 ? 'on' : '', `Two worn: ${S.twoText}`), el('p', n >= 3 ? 'on' : '', `All three: ${S.three}`));
    if (n < 3) box.append(el('p', 'kind', `Found in ${S.where}.`));
    this.card.append(box);
  }

  /** While reworking: what the choice in view would do. */
  private offer(i: Item) {
    const { card, gear, bench } = this, r = bench.now;
    if (!r) { card.append(el('p', '', 'There is nothing more to change.')); return; }
    const next = r.at === undefined ? undefined : lines({ ...i, extra: [r.after.extra[r.at]] }).at(-1);
    card.append(el('p', 'says', next ? `Change to ${written(next.stat, next.value)} ${STATS[next.stat].name}` : `From level ${i.level} to level ${r.after.level}`), this.table(remade(r.after, this.stats)));
    if (gear.embers < r.cost) card.append(el('p', 'kind', `Needs ${count(r.cost, 'ember')}. Melt gear from your bag to get them.`));
  }

  private table(list: Change[]) {
    const t = el('table');
    for (const c of list) { const r = t.insertRow(); r.append(el('td', '', STATS[c.stat].name), el('td', '', c.from), el('td', '', '→'), el('td', c.good ? 'up' : 'down', settings.marks ? `${c.to} ${c.good ? '▲' : '▼'}` : c.to)); }
    return t;
  }

  /** The hero wears what is being looked at, until something else is or the screen closes. */
  private tryOn(i?: Item) {
    clearTimeout(this.trying);
    this.trying = window.setTimeout(() => {
      if (this.open) this.look.wear(i && !this.going ? { ...this.gear.worn, [slotOf(i)]: i } : this.gear.worn);
    }, TRY_ON);
  }

  private hint(typed: boolean) { if (typed !== this.typed) { this.typed = typed; this.legend(); } }

  /** What a press does to the item in view, named for the device in use. */
  private legend() {
    const { gear, going, typed, pad } = this, i = this.at(this.shown), carried = typeof this.shown === 'number', all: Node[] = [];
    const say = (button: string, mouse: string, key: string, text: string, cls = '') => {
      const s = el('span', cls), h = el('kbd', pad ? 'drawn' : '', pad ? '' : typed ? key : mouse);
      if (pad) h.innerHTML = drawButton(button);
      s.append(h, text);
      all.push(s);
    }, yes = hintName('yes', familyInUse());
    if (this.making) { const r = this.bench.now; if (r && gear.embers >= r.cost) say(yes, 'Click', 'Enter', `Change it for ${count(r.cost, 'ember')}`); }
    else if (i && going) say(yes, 'Click', 'Enter', going.has(i) ? 'Keep it' : 'Melt it too');
    else if (i && carried) {
      say(yes, 'Click', 'Enter', 'Wear');
      say(buttonName(BTN.left, familyInUse()), 'Right click', keyName('KeyX'), this.sure ? 'Press again to melt it' : `Melt for ${count(meltValue(i), 'ember')}`, this.sure ? 'ask' : '');
    } else if (i) {
      if (gear.canTemper(i)) say(yes, 'Click', 'Enter', `Strengthen for ${count(temperCost(i), 'ember')}`);
      if (reworks(i, gear.reach).length) say(buttonName(BTN.left, familyInUse()), 'Right click', keyName('KeyX'), 'Rework');
    }
    this.keys.replaceChildren(...all);
  }
}
