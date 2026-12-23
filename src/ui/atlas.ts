import css from './atlas.css?inline';
import { addStyle } from './dom';
import { close, open } from './screens';

addStyle(css);

export interface Place { id: string; name: string }
export interface Journey {
  /** Every place, in the order of the road. */
  route: Place[];
  /** Where the hero is now. */
  here: string;
  been(id: string): boolean;
  /** The first place along the road that has not been seen, which can be chosen too. */
  ahead?: string;
  /** The place after this one, seen or not. It is already picked, so one press travels. Left out on the last map. */
  next?: string;
  /** The hero has given this place its light back. */
  restored(id: string): boolean;
  /** Runs once the hero has walked along the road to the chosen place. The map fades by itself. */
  go(id: string, walk?: number): void;
  /** The walks along the road that are open, once there is more than one: the one the hero is on, the furthest, how many there are, the level of their first enemies, and the one to offer. */
  walks?: { now: number; open: number; all: number; level(n: number): number; offer: number };
  /** Runs when the player stays. */
  stay?(): void;
}

type P = [number, number];
/** The painting: 1600 by 900. Where the hero stands on each island, from its middle. tools/atlas makes the pictures. */
const FEET: Record<string, P> = { autumn: [-30, 25], hearthwick: [-52, 54], bellfrost: [-10, 28], moonwater: [36, 50], reach: [-38, 50], glasswood: [34, 50] };
const LOW = 590, HIGH = 262;
/** Where island number `i` of `n` stands: evenly along the picture, low and high in turn. Up to six fit side by side. */
const spot = (i: number, n: number): P => { const edge = n > 5 ? 215 : 262; return [n > 1 ? edge + (i * (1600 - 2 * edge)) / (n - 1) : 800, i % 2 ? HIGH : LOW]; };
/** The road from there to the next one. */
const road = (i: number, n: number) => {
  const [a, y] = spot(i, n), [b] = spot(i + 1, n);
  if (n > 5 && y === LOW) return `M${a + 140} 636 C${a + 236} 652 ${b + 22} 570 ${b + 12} 385`; // closer together: up through the gap
  return y === LOW ? `M${a + 158} 640 C${a + 298} 660 ${b + 118} 560 ${b + 38} 390` : `M${a + 178} 280 C${a + 308} 270 ${b - 100} 400 ${b - 20} 480`;
};
const LAMPS_AT = [0.3, 0.56, 0.8];

const file = (name: string) => `${import.meta.env.BASE_URL}atlas/${name}.webp`;
const LAMP = `<circle class="atlas-glow" cx="13" cy="-25" r="30" fill="url(#atlas-glow)"/>
  <path class="atlas-iron" d="M0 0V-34Q0 -43 8 -42Q13 -41 13 -34"/><path class="atlas-glass" d="M8 -31L10 -34H16L18 -31L16.5 -20H9.5Z"/>
  <path class="atlas-flame" d="M8 -31L10 -34H16L18 -31L16.5 -20H9.5Z" fill="#ffe2a0" stroke="#7a3f1c" stroke-width="1.6"/>`;
const GLOW = '<radialGradient id="atlas-glow"><stop offset="0" stop-color="#ffd58a" stop-opacity=".95"/><stop offset=".35" stop-color="#f0a040" stop-opacity=".42"/><stop offset="1" stop-color="#f0a040" stop-opacity="0"/></radialGradient>';

/** The same scatter on every opening. */
const chance = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

let pictures: Promise<unknown> | undefined;
/** Fetches the painting ahead of time, so the map opens at once. */
export const loadAtlas = () => (pictures ??= Promise.allSettled(['mist', 'hero', ...Object.keys(FEET)].map((n) => { const i = new Image(); i.src = file(n); return i.decode(); })));

let shown = false;
/** The map hides the world completely, so nothing behind it needs drawing. */
export const mapOpen = () => shown;

/** Opens the map of the Lamp Road. The player picks a place or stays. */
export function atlas(j: Journey) {
  void loadAtlas();
  const root = document.createElement('section'), route = j.route.filter((p) => FEET[p.id]), index = (id: string) => route.findIndex((p) => p.id === id);
  const foot = (id: string): P => { const i = index(id), [x, y] = spot(Math.max(i, 0), route.length), [a, b] = FEET[id] ?? [0, 40]; return i < 0 ? [800, 450] : [x + a, y + b]; };
  root.dataset.screen = 'atlas';
  root.setAttribute('aria-label', 'The Lamp Road');
  const can = (id: string) => j.been(id) || id === j.ahead || id === j.next;
  const when = (i: number) => `--when:${(0.25 + i * 0.22).toFixed(2)}s`; // the lamps catch one after another, along the road
  // where one Enter leads: on along the road, or else to somewhere seen before
  let walk = j.walks?.offer ?? 0;
  const first = walk !== (j.walks?.now ?? 0) ? route[0].id : j.next ?? j.ahead ?? route.slice(index(j.here) + 1).concat(route).find((p) => can(p.id) && p.id !== j.here)?.id ?? j.here;
  root.innerHTML = `<div class="atlas-mist" style="background-image:url('${file('mist')}')"></div>
    <div class="atlas-stage${route.length > 5 ? ' full' : ''}"><h2>The Lamp Road</h2>${j.walks ? `<div class="atlas-walks" role="group" aria-label="Which walk along the road"><button class="ui-item ui-small" data-walk="-1" aria-label="An earlier walk">‹</button><span role="status"></span><button class="ui-item ui-small" data-walk="1" aria-label="A later walk">›</button></div>` : ''}
      <svg class="atlas-road" viewBox="0 0 1600 900" aria-hidden="true"><defs>${GLOW}</defs>${route.slice(1).map((_, i) => { const d = road(i, route.length); return `
        <g class="${j.restored(route[i].id) ? 'lit' : ''} ${can(route[i + 1].id) ? '' : 'far'}" style="${when(i + 0.5)}"><path class="atlas-shine" d="${d}"/><path class="atlas-bed" d="${d}"/></g>`; }).join('')}</svg>
      ${route.map(({ id, name }, i) => {
        const [x, y] = spot(i, route.length), lit = j.restored(id), state = id === j.here ? 'You are here' : !can(id) ? 'Lost in the mist' : j.been(id) ? '' : 'Not seen yet';
        const label = [can(id) ? name : 'Unknown place', state, can(id) ? (lit ? 'Lamp lit' : 'Lamp dark') : ''].filter(Boolean).join('. ');
        return `<button class="atlas-place ${lit ? 'lit' : ''} ${j.been(id) ? '' : 'next'}" data-place="${id}" aria-label="${label}" style="left:${x / 16}%;top:${y / 9}%;${when(i)}" ${can(id) ? '' : 'disabled'} ${id === first ? 'autofocus' : ''}>
          <img src="${file(id)}" alt="" draggable="false">${can(id) ? `<span class="atlas-name"><svg viewBox="-4 -46 30 46">${LAMP}</svg>${name}</span>` : ''}</button>`;
      }).join('')}
      <img class="atlas-hero" src="${file('hero')}" alt="">
      <button class="ui-item ui-small" data-back>Stay here</button>
    </div>`;

  const roads = [...root.querySelectorAll<SVGPathElement>('.atlas-bed')], hero = root.querySelector<HTMLElement>('.atlas-hero')!, places = [...root.querySelectorAll<HTMLButtonElement>('.atlas-place')];
  // paving, with lamps beside it
  const svg = root.querySelector('svg.atlas-road')!;
  roads.forEach((road, i) => {
    const n = road.getTotalLength();
    let stones = '';
    for (let d = 4, k = 0; d < n; k++) {
      const long = 10 + chance(i, k) * 8, a = road.getPointAtLength(d), b = road.getPointAtLength(Math.min(n, d + long)), l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, split = (chance(i, k + 50) - 0.5) * 7, c = (v: number) => (chance(i, k * 7 + v) - 0.5) * 3.4;
      // two stones side by side, none of them square; the picture is seen at a slant, so the road is flatter where it runs across
      const w = 9.5 - Math.abs(ny) * 2.5, at = (p: DOMPoint, off: number, v: number) => `${(p.x + nx * off + c(v)).toFixed(1)} ${(p.y + ny * off + c(v + 1)).toFixed(1)}`;
      for (const [from, to, v] of [[-w, split - 0.9, 0], [split + 0.9, w, 3]]) stones += `<path class="atlas-stone" opacity="${(0.72 + chance(i, k * 3 + v) * 0.28).toFixed(2)}" d="M${at(a, from, v)}L${at(b, from, v + 1)}L${at(b, to, v + 2)}L${at(a, to, v + 3)}Z"/>`;
      d += long + 2.6;
    }
    road.insertAdjacentHTML('afterend', stones);
    for (const at of LAMPS_AT) {
      const { x, y } = road.getPointAtLength(n * at), g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('transform', `translate(${(x + 12).toFixed(1)} ${(y + 3).toFixed(1)}) scale(.8)`);
      g.setAttribute('class', road.parentElement!.getAttribute('class')!);
      g.setAttribute('style', when(i + at));
      g.innerHTML = LAMP;
      svg.append(g);
    }
  });
  const stand = ([x, y]: P, hop = 0) => `translate(calc(${x.toFixed(1)} * var(--u) - 50%), calc(${(y - hop).toFixed(1)} * var(--u) - 100%))`;
  hero.style.transform = stand(foot(j.here));

  /** Walks the hero along the road, which takes about a second however far it is. */
  const stroll = async (to: string) => {
    const a = index(j.here), b = index(to), way: P[] = [foot(j.here)], on = Math.sign(b - a);
    for (let i = a; i !== b; i += on) {
      const road = roads[on > 0 ? i : i - 1], n = road.getTotalLength();
      for (let k = 0; k <= 10; k++) { const { x, y } = road.getPointAtLength(n * (on > 0 ? k : 10 - k) / 10); way.push([x, y + 5]); }
      way.push(foot(route[i + on].id));
    }
    const far = way.map((p, i) => (i ? Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) : 0)), all = far.reduce((n, d) => n + d, 0);
    let gone = 0;
    const frames = way.map((p, i) => { gone += far[i]; return { transform: stand(p, i % 2 && i < way.length - 1 ? 7 : 0), offset: Math.min(1, gone / all) }; });
    const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 800 + 250 * Math.abs(b - a);
    const walked = hero.animate(frames, { duration: ms, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {});
    await Promise.race([walked, new Promise((done) => setTimeout(done, ms + 400))]); // a slow machine or a hidden tab can hold the walk back, but not the journey
  };

  let going = false;
  const gone = () => { shown = false; close(root); root.remove(); };
  const stay = () => { if (going) return; gone(); j.stay?.(); };
  const choose = async (id: string) => {
    if (going) return;
    const other = !!j.walks && walk !== j.walks.now;
    if (id === j.here && !other) return stay();
    going = true;
    await stroll(id);
    if (other) j.go(id, walk); else j.go(id);
    root.classList.add('leaving'); // the loading screen is closing underneath
    setTimeout(gone, 420);
  };
  for (const b of places) {
    b.onclick = () => void choose(b.dataset.place!);
    b.onpointermove = () => { if (!b.disabled && !going && document.activeElement !== b) b.focus({ preventScroll: true }); };
  }
  root.querySelector<HTMLElement>('[data-back]')!.onclick = stay;
  const count = root.querySelector('.atlas-walks span'), tell = () => {
    if (!j.walks || !count) return;
    count.textContent = `Walk ${walk} of ${j.walks.all}, enemies from level ${j.walks.level(walk)}`;
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-walk]')) b.disabled = walk + +b.dataset.walk! < 1 || walk + +b.dataset.walk! > j.walks.open;
  };
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-walk]')) b.onclick = () => { if (going) return; walk += +b.dataset.walk!; tell(); if (b.disabled) root.querySelector<HTMLElement>(`[data-place="${first}"]`)?.focus(); };
  tell();
  // left and right follow the road; up and down step to the neighbour that lies that way
  root.addEventListener('keydown', (e) => {
    const way = /^Arrow(Left|Right|Up|Down)$/.exec(e.code)?.[1];
    if (!way) return;
    e.preventDefault();
    const at = document.activeElement as HTMLElement, turns = [...root.querySelectorAll<HTMLButtonElement>('[data-walk]:not(:disabled)')];
    if (turns.includes(at as HTMLButtonElement) && way !== 'Down') { if (way !== 'Up') turns[way === 'Left' ? 0 : turns.length - 1].focus(); return; }
    const open = places.filter((b) => !b.disabled), i = open.indexOf(document.activeElement as HTMLButtonElement), out = root.querySelector<HTMLElement>('[data-back]')!;
    if (i < 0) { (way === 'Down' && at === out ? undefined : root.querySelector<HTMLElement>(`[data-place="${first}"]`))?.focus(); return; }
    if (way === 'Left' || way === 'Right') { open[i + (way === 'Right' ? 1 : -1)]?.focus(); return; }
    const y = (b?: HTMLElement) => (b ? spot(index(b.dataset.place!), route.length)[1] : NaN), up = way === 'Up' ? -1 : 1;
    const to = [open[i + 1], open[i - 1]].find((b) => (y(b) - y(open[i])) * up > 50);
    if (to) to.focus(); else if (way === 'Down') out.focus(); else turns.at(-1)?.focus();
  });
  shown = true;
  open(root, { back: stay });
}
