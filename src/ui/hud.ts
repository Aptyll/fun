import './theme';
import css from './hud.css?inline'; // as text, because a strict host allows no style files
import { onSetting, settings } from '../game/settings';
import { played } from '../game/clock';
import type { AbilityInfo, Role } from '../hero/forms';
import type { Hero } from '../hero/hero';
import type { Move } from '../hero/moves';
import { keyName, keys } from '../input/bindings';
import { drawButton, nameOf, onButtons } from '../input/hints';
import type { Action, Input } from '../input/input';
import type { Family } from '../input/pad';
import { Orb } from './orb';
import { hudScale, onHudScale } from './scale';

// What belongs here and what doesn't is in docs/HUD.md.

/** One ability on the display. */
export interface Slot {
  move: Move;
  /** What the player presses for it. */
  use: Action;
  /** Picture in public/hud/, painted by tools/textures/make_abilities.py, make_wayfinder_abilities.py and make_sage_abilities.py. */
  icon: string;
  name: string;
  does: string;
}
/** What each role does, for the words under the mouse. */
const DOES: Record<Role, string> = {
  around: 'Strikes everything around you.',
  arrive: 'Jump to where you aim and strike as you land.',
  ahead: 'Sends fire straight ahead, through every enemy in its way.',
  guard: 'Catches blows for a moment and answers with fire.',
  call: 'Calls down a star where you aim. It lands after a moment.',
  dodge: 'Out of the way. Blows pass through you at first.',
};
/** The abilities on the keys, in their order, the dodge last. Pictures and words go by role unless an ability brings its own. */
export const slots = (list: readonly AbilityInfo[]): Slot[] => list.map(({ move, name, role, icon, does }, i) => ({ move, name, icon: icon ?? role, does: does ?? DOES[role], use: role === 'dodge' ? 'dodge' : `skill${i + 1}` as Action }));

/** Places in the frame, in pixels from its top left. The same numbers are in tools/blender/hud.py. */
const L = { w: 820, h: 184, orb: [132, 104, 52], slots: [218, 57, 54, 9, 14], rail: 46 } as const;
const LOW = 0.3; // below this share of health the screen edges warn
const art = (name: string) => `${import.meta.env.BASE_URL}hud/${name}.webp`;

/** A mouse with one button filled in. */
export const mouse = (b: string) => `<svg width="13" height="16" viewBox="0 0 13 16" fill="none" stroke="currentColor" stroke-width="1.4"><path fill="${b === 'Mouse0' ? 'currentColor' : 'none'}" d="M6.5 1C3 1 1.2 3 1.2 6.4h5.3z"/><path fill="${b === 'Mouse2' ? 'currentColor' : 'none'}" d="M6.5 1C10 1 11.8 3 11.8 6.4H6.5z"/><path d="M1.2 6.4v3.4a5.3 5.3 0 0 0 10.6 0V6.4"/>${b === 'Mouse1' ? '<path stroke-width="2.6" d="M6.5 3v2.5"/>' : ''}</svg>`;
/** Names that fit the plate: "Caps Lock" becomes "CL". */
const short = (name: string) => (name.length <= 5 ? name : name.includes(' ') ? name.split(' ').map((w) => w[0]).join('') : name.slice(0, 4));

interface Place { slot: Slot; root: HTMLElement; icon: HTMLImageElement; stock: HTMLElement; shade: HTMLElement; left: HTMLElement; key: HTMLElement; glint: HTMLElement; ready: number; swept: string; said: string; pressed: number }

const div = (cls: string, parent: HTMLElement) => { const d = document.createElement('div'); d.className = cls; parent.append(d); return d; };

/** Health, energy, abilities and experience along the bottom edge, and red screen edges when health runs low. */
export class Hud {
  private root = document.createElement('div');
  private danger = document.createElement('div');
  private risen = document.createElement('div');
  private tip = document.createElement('div');
  private health: Orb; private energy: Orb;
  private places: Place[];
  private bars: HTMLElement[];
  private level: HTMLElement;
  private grown = NaN; private ahead = NaN; // level and experience on screen as one number, such as 2.4; `ahead` gets there first
  private drawn = ''; private told = '';
  private size = 1;
  private at = { x: -1, y: -1, since: 0 }; private over = -1; // what the mouse rests on

  constructor(private hero: Hero, slots: Slot[], before: Element) {
    const { root, danger, risen, tip } = this;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    root.id = 'hud'; danger.id = 'danger'; risen.id = 'risen'; tip.id = 'hudtip';
    risen.setAttribute('role', 'status');
    tip.setAttribute('aria-hidden', 'true');
    const [x, y, r] = L.orb, orb = (o: Orb, cx: number) => { Object.assign(o.view.style, { left: `${cx - r}px`, top: `${y - r}px`, width: `${r * 2}px`, height: `${r * 2}px` }); root.append(o.view); return o; };
    this.health = orb(new Orb(r, { deep: '#4a0713', mid: '#b8142a', top: '#ee3f3a', line: '#ffb09a', drift: '#ff5a3c' }, 'Health'), x);
    this.energy = orb(new Orb(r, { deep: '#0a1c4e', mid: '#1b56b4', top: '#3f9ce6', line: '#c4f0ff', drift: '#3fb4ff' }, 'Energy'), L.w - x);
    const frame = new Image();
    frame.className = 'frame'; frame.alt = ''; frame.src = art('frame');
    root.append(frame);

    const [sx, sy, s, gap, wide] = L.slots;
    this.places = slots.map((slot, i) => {
      const p = div('place', root), icon = new Image();
      p.dataset.move = slot.move;
      p.style.left = `${sx + i * (s + gap) + (i === slots.length - 1 ? wide + (6 - slots.length) * (s + gap) : 0)}px`; // the dodge keeps its own place at the end
      p.style.top = `${sy}px`;
      icon.alt = ''; icon.src = art(slot.icon);
      p.append(icon);
      return { slot, root: p, icon, stock: div('stock', p), shade: div('shade', p), glint: div('glint', p), left: div('left', p), key: div('key', p), ready: NaN, swept: '', said: '', pressed: 0 };
    });
    const xp = div('xp', root);
    xp.innerHTML = '<i></i><i></i>';
    xp.setAttribute('role', 'progressbar');
    xp.setAttribute('aria-label', 'Experience');
    this.bars = [...xp.querySelectorAll('i')];
    div('burst', root);
    this.level = div('level', root);
    before.before(danger, root, risen, tip);

    hero.energy.short = () => this.energy.blink();
    hero.forms.watch((opened) => { if (opened) this.rise(); this.swap(); });
    onHudScale(() => this.resize());
    onSetting('calm', (on) => document.documentElement.toggleAttribute('data-calm', on));
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.at = { x: e.clientX, y: e.clientY, since: performance.now() }; }, { passive: true });
  }

  /** Shows the abilities that are on the keys now. */
  private swap() {
    slots(this.hero.forms.list).forEach((slot, i) => {
      const p = this.places[i];
      if (p.slot.move === slot.move) return;
      p.slot = slot; p.ready = NaN; p.swept = ''; p.said = '?';
      p.root.dataset.move = slot.move;
      p.icon.src = art(slot.icon);
    });
  }

  /** Matches the device in use: a keyboard shows its keys and a controller its buttons. */
  follow(input: Input) {
    let family: Family | null = null;
    const fit = () => {
      for (const { slot, key } of this.places) {
        const name = family && nameOf(slot.use, family), code = keys.of(slot.use)[0] ?? '';
        key.classList.toggle('pad', !!name);
        if (name) key.innerHTML = drawButton(name);
        else if (/^Mouse[012]$/.test(code)) key.innerHTML = mouse(code);
        else key.textContent = short(keyName(code));
        key.hidden = !name && !code;
      }
    };
    onButtons((f) => { family = f; fit(); }); // also runs after a change of keys
    input.onDevice(fit);
  }

  private resize() {
    this.size = Math.min(hudScale(), (innerWidth - 12) / L.w);
    this.root.style.transform = `scale(${this.size})`;
    document.documentElement.style.setProperty('--hud', `${Math.round((L.h - L.rail) * this.size)}px`); // height of the rail, for whatever stands above it
    const k = this.size * Math.min(3, devicePixelRatio);
    this.health.resize(k); this.energy.resize(k);
  }

  /** A new level: the number lights up, and a word says so. What it brought is said by the ability screen's own line. */
  private rise() {
    const { root, risen } = this;
    risen.textContent = `Level ${this.hero.forms.level}`;
    for (const [e, c] of [[root, 'risen'], [risen, 'on']] as const) { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }
  }

  update(dt: number, t: number) {
    const { hero } = this, { health, energy, forms } = hero, low = Math.max(0, 1 - health.ratio / LOW);
    const breath = settings.calm || health.dead ? 1 : 0.8 + 0.2 * Math.sin(t * 5);
    this.danger.style.opacity = (Math.sqrt(low) * breath).toFixed(3);
    this.health.update(dt, t, health.current, health.max, low * breath);
    this.energy.update(dt, t, energy.current, energy.max);
    for (const p of this.places) this.show(p);

    const xp = forms.experience, now = forms.level + (xp ? xp.have / xp.need : 1);
    if (Number.isNaN(this.grown)) this.grown = this.ahead = now;
    this.ahead = now < this.ahead ? now : this.ahead + (now - this.ahead) * (1 - Math.exp(-9 * dt));
    this.grown = now < this.grown ? now : Math.min(this.ahead, this.grown + Math.max(0.12, (now - this.grown) * 1.6) * dt);
    if (now - this.grown < 0.001) this.grown = this.ahead = now;
    this.grow(xp === null, forms.level);
    this.point();
  }

  private show(p: Place) {
    const { hero } = this, { move } = p.slot, known = hero.forms.knows(move), twice = known && hero.forms.uses(move) > 1, left = hero.waits(move), more = twice && left === 0; // one use is there while the other comes back
    const r = !known ? 0 : more ? hero.regrows(move) : hero.ready(move);
    // a dodge comes back so soon that a number would only flicker
    const said = known ? (r < 1 && !more && move !== 'roll' ? `${Math.ceil(left)}` : '') : `locked${hero.forms.levelOf(move)}`;
    if (said !== p.said) {
      p.said = said;
      if (known) p.left.textContent = said; else p.left.innerHTML = `Level<b>${hero.forms.levelOf(move)}</b>`;
    }
    p.root.classList.toggle('locked', !known);
    p.root.classList.toggle('cooling', known && !more && r < 1);
    p.root.classList.toggle('partly', more && r < 1);
    p.root.classList.toggle('dry', known && !hero.affords(move));
    p.root.classList.toggle('fresh', hero.forms.fresh === move);
    const stock = twice && hero.stock(move) ? `${hero.stock(move)}` : ''; // at none the countdown says it
    if (p.stock.textContent !== stock) p.stock.textContent = stock;
    if (r !== p.ready) {
      const swept = (Math.round(r * 400) / 400).toFixed(4); // steps of about half a pixel along the edge of an icon
      if (known && swept !== p.swept) p.shade.style.setProperty('--r', p.swept = swept);
      if (r === 1 && p.ready < 1 && known && !settings.calm && move !== 'roll') p.glint.style.animation = 'none', void p.glint.offsetWidth, p.glint.style.animation = 'hud-glint .5s ease-out';
      if (known && r < p.ready - 0.2) p.root.style.animation = 'none', void p.root.offsetWidth, p.root.style.animation = 'hud-press .18s ease-out';
      else if (r === 1) p.root.style.animation = '';
      p.ready = r;
    }
  }

  private grow(full: boolean, level: number) {
    const part = (v: number) => (full && v >= level ? 1 : v % 1), base = Math.floor(this.grown), ahead = Math.floor(this.ahead) > base ? 1 : part(this.ahead);
    const key = `${part(this.grown).toFixed(4)} ${ahead.toFixed(4)} ${level}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.bars[0].style.transform = `scaleX(${ahead.toFixed(4)})`;
    this.bars[1].style.transform = `scaleX(${part(this.grown).toFixed(4)})`;
    this.level.textContent = `${level}`;
    this.root.classList.toggle('crowned', full);
    this.bars[0].parentElement!.setAttribute('aria-valuenow', `${Math.round(part(this.ahead) * 100)}`);
  }

  // --- what the mouse rests on. The display lets every click through to the world, so it has to look for itself

  private point() {
    const { at, size } = this, x = (at.x - innerWidth / 2) / size + L.w / 2, y = L.h - (innerHeight - at.y) / size;
    const [ox, oy, r] = L.orb, inside = (cx: number) => Math.hypot(x - cx, y - oy) < r;
    let over = -1;
    if (performance.now() - at.since > 350 && at.x >= 0) {
      over = this.places.findIndex(({ root }) => { const l = parseFloat(root.style.left), u = parseFloat(root.style.top), s = L.slots[2]; return x >= l && x <= l + s && y >= u && y <= u + s; });
      if (over < 0) over = inside(ox) ? 100 : inside(L.w - ox) ? 101 : y > 122 && y < 168 && x > 212 && x < 608 ? 102 : -1;
    } else if (this.over >= 0) over = this.over === -1 ? -1 : -2; // moving on: hide until it rests again
    if (over < 0) { if (this.over >= 0) this.tip.classList.remove('on'); this.over = -1; return; }
    const html = this.words(over);
    if (over !== this.over || this.told !== html) {
      this.tip.innerHTML = this.told = html;
      const z = settings.textSize, w = this.tip.offsetWidth * z, mid = innerWidth / 2 + ((over < 100 ? parseFloat(this.places[over].root.style.left) + 27 : over === 100 ? ox : over === 101 ? L.w - ox : L.w / 2) - L.w / 2) * size;
      this.tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, mid - w / 2)) / z}px`;
    }
    this.over = over;
    this.tip.classList.add('on');
  }

  private words(i: number) {
    const { hero } = this, { health, energy, forms } = hero;
    if (i === 100) return `<b>Health</b><span>${Math.ceil(health.current)} of ${Math.round(health.max)}</span>`;
    if (i === 101) return `<b>Energy</b>Pays for abilities. Landing attacks brings it back faster.<br><span>${Math.floor(energy.current)} of ${energy.max}</span>`;
    if (i === 102) {
      const x = forms.experience, time = played();
      return `<b>Level ${forms.level}</b>${x ? `Each level adds health and damage, and brings a spark or a new ability.<br><span>${x.have} of ${x.need} experience</span>` : 'The highest there is.'}${time ? `<br><span>Played ${time}</span>` : ''}`;
    }
    const { slot } = this.places[i], taken = forms.list.find((a) => a.move === slot.move)?.forms.filter((f) => forms.has(f.id)) ?? [], cost = energy.cost(slot.move), wait = hero.lasts(slot.move);
    return `<b>${taken.length === 1 ? taken[0].name : slot.name}</b>${[slot.does, ...taken.map((f) => f.does)].join(' ')}<br><span>${forms.knows(slot.move) ? `${cost ? `${cost} energy` : 'No energy'}, ready after ${wait.toFixed(wait < 10 ? 1 : 0).replace('.0', '')} s` : `Comes at level ${forms.levelOf(slot.move)}`}</span>`;
  }
}
