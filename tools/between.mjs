// Films a change of place frame by frame, with the page's own animations on the same clock: shots/between/<way>.mp4, and the picture in the middle as <way>.jpg.
// Usage: node tools/between.mjs [start|portal|gate|fall|views ...] [--from=autumn] [--to=bellfrost] [--size=960x540] [--fps=20] [--calm]   (needs ffmpeg for films and a running `npm run dev`)
// `views` draws only the pictures of all lands, --stills only a few moments of each film.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { flags, names, openBrowser, openGame, size } from './lib/game.mjs';

const { width, height } = size('960x540'), FPS = +(flags.fps ?? 20), from = flags.from ?? 'autumn', to = flags.to ?? 'bellfrost', out = flags.out ?? 'shots/between', only = 'stills' in flags;
mkdirSync(out, { recursive: true });
const browser = await openBrowser();

/** Loads the game and puts the loading screen back on the page, where this script can move it. */
async function game(map, more = '') {
  const page = await openGame(browser, `still&map=${map}${more}`, { width, height, before: async (p) => {
    if ('calm' in flags) await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.addInitScript(() => { const { remove } = Element.prototype; Element.prototype.remove = function () { if (this.id === 'veil') { window.veil = this; this.style.display = 'none'; } else remove.call(this); }; });
  } });
  await page.evaluate(async () => {
    const loading = await import('/src/ui/loading.ts'), mist = await import('/src/ui/mist.ts'), { fun, places } = window, seen = new Map(), later = [], wait = window.setTimeout.bind(window);
    let now = 0;
    window.setTimeout = (f, ms = 0, ...a) => (ms > 60 && /src\/ui\/(between|loading|mist)\.ts/.test(new Error().stack) ? (later.push([now + ms, () => f(...a)]), 0) : wait(f, ms, ...a)); // the page's own waits follow the film
    const spot = () => fun.camera && (() => { const v = fun.hero.pos.clone().setY(fun.hero.pos.y + 0.9).project(fun.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; })();
    /** Moves every animation of the page on to this moment. */
    const settle = async (ms) => {
      now = ms;
      for (let i = 0; i < 3; i++) {
        for (const l of later.filter(([at]) => at <= now)) { later.splice(later.indexOf(l), 1); l[1](); }
        for (const a of document.getAnimations()) {
          if (!seen.has(a)) { a.pause(); seen.set(a, now); }
          const t = now - seen.get(a);
          if (t >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = t;
        }
        await new Promise((r) => wait(r));
      }
    };
    Object.assign(window, { film: { loading, mist, spot, settle, MAPS: places.MAPS, show: () => { window.veil.style.display = ''; } } });
  });
  return page;
}

/** `at` holds what happens at which second; `draw` says whether the world moves then. */
async function shoot(way, page, end, middle, at, world = () => true) {
  const dir = `${out}/${way}`, todo = [...at];
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const last = Math.round(end * FPS), stills = only ? [0.12, 0.28, 0.42, 0.55, 0.7, 0.8, 0.88, 0.95].map((k) => Math.round(k * last)) : null;
  let n = 0;
  for (let i = 0; i <= last; i++) {
    const s = i / FPS;
    while (todo.length && s >= todo[0][0]) await page.evaluate(todo.shift()[1], { to, from });
    await page.evaluate(async ({ s, dt, world }) => { if (world) { window.film.beat?.(dt, s); window.fun.step(dt, 5 + s, [0, 0]); } await window.film.settle(s * 1000); }, { s, dt: 1 / FPS, world: world(s) });
    if (stills && !stills.includes(i)) continue;
    await page.screenshot({ path: `${dir}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 });
    if (i === Math.round(middle * FPS)) await page.screenshot({ path: `${out}/${way}.jpg`, type: 'jpeg', quality: 95 });
  }
  if (!only) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/${way}.mp4`]);
  console.log(way, n, 'pictures');
}

const WAYS = {
  async start() {
    const page = await game(from);
    await shoot('start', page, 5, 2.4, [
      [0, () => { const { film, veil, places } = window; film.show(); veil.className = ''; film.loading.begin(places.world.map); film.loading.track('a')(0); }],
      [0.5, () => window.film.loading.track('x')(1)],
      [2.2, () => { void window.film.loading.arrived(); }],
      [3, () => window.film.loading.lift()],
    ], (s) => s > 2.8);
  },
  async portal() {
    const page = await game(from);
    await page.evaluate(() => { const { fun, places, film } = window, [x, z] = places.layout.TELEPORTER; fun.shot({ x, z, h: 0.4, zoom: 1, t: 5 }); film.beat = (dt) => { places.world.charge = Math.min(1, places.world.charge + dt / 0.9); }; });
    await shoot('portal', page, 5.2, 2.3, [
      [1, ({ to }) => { const { film } = window; film.show(); void film.loading.lower(film.MAPS[to], film.spot()); }],
      [1.8, async ({ to }) => { window.film.beat = null; await window.fun.travel(to); const m = window.places.world.map; window.fun.shot({ ...m.arrive, h: m.arrive.heading, zoom: 1, t: 7 }); }],
      [2.3, () => { void window.film.loading.arrived(); }],
      [3.2, () => { const { film } = window; film.loading.lift(film.spot()); }],
    ], (s) => s < 1.6 || s > 3.1);
  },
  async gate() { // on foot into Hearthwick
    const page = await game('autumn', '&hearthwick');
    await page.evaluate(() => { const { fun, film } = window, g = film.MAPS.autumn.gate; fun.shot({ x: g.x + Math.sin(g.heading) * 2.4, z: g.z + Math.cos(g.heading) * 2.4, h: g.heading + Math.PI, zoom: 1, t: 5 }); });
    await shoot('gate', page, 5.5, 1.9, [
      [0.6, () => { void window.film.mist.close(window.places.world.map.mood); }],
      [1.35, () => window.film.mist.turn(window.film.MAPS.hearthwick.mood, 'Hearthwick')],
      [1.6, async () => { await window.fun.travel('hearthwick'); const m = window.places.world.map; window.fun.shot({ ...m.arrive, h: m.arrive.heading, zoom: 1, t: 7 }); }],
      [2.6, () => window.film.mist.open()],
    ], (s) => s < 1.4 || s > 2.5);
  },
  async fall() {
    const page = await game(from);
    await page.evaluate(() => { const { fun } = window; fun.shot({ x: -13, z: 4.4, h: 0.9, zoom: 1, t: 5 }); window.film.beat = (dt) => fun.fall.update(dt); });
    await shoot('fall', page, 5, 2.75, [[0.3, () => { const { fun } = window; fun.fight.strike(fun.hero, { from: null, damage: 1e6, kind: 'test', push: 0, power: 1, dir: new fun.THREE.Vector3(0, 0, 1) }); }]]);
  },
  async views() {
    const page = await game(from);
    for (const id of await page.evaluate(() => Object.keys(window.film.MAPS))) {
      await page.evaluate(async (id) => { const { film, veil } = window; film.show(); veil.className = ''; film.loading.begin(film.MAPS[id]); film.loading.track('x')(1); await film.settle((window.at = (window.at ?? 0) + 4000)); await film.settle((window.at += 4000)); }, id);
      await page.screenshot({ path: `${out}/view-${id}.jpg`, type: 'jpeg', quality: 95 });
    }
  },
};
for (const n of names.length ? names : ['start', 'portal', 'gate', 'fall']) await WAYS[n]();
await browser.close();
