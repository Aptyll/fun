// Plays the built game in a browser and fails when something a player would notice is broken.
// Usage: npm run build && npm run check        Pictures of every map land in shots/check/.
//        npm run check -- rules   runs only some parts: live, maps, rules, visits.
//        npm run check -- rules:2/3   the second third of the files in tools/checks/, for machines that share the work. rules:sage,gear: only those files.
//        On GitHub it runs on every pull request, and once more in the merge line (tools/merge-line.mjs) with everyone who waits.
// To cover a new feature, add a file to tools/checks/ (combat.mjs is an example). It needs no change here.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { count, over } from './lib/cost.mjs';
import { serve } from './serve.mjs';
import { visits } from './visits.mjs';

const MB = 1e6;
/** Megabytes. Raising one is a decision about every player's wait, so say why in the pull request. */
const LIMITS = { firstVisit: 15, wholeGame: 270 };
const OUT = 'shots/check';

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const started = Date.now(), results = [];
const seconds = () => ((Date.now() - started) / 1000).toFixed(0).padStart(3);
const report = (name, problem, note = '') => {
  results.push({ name, problem });
  console.log(`${seconds()}s ${problem ? 'FAIL' : 'ok  '} ${name}${note && `  (${note})`}${problem ? `\n          ${problem}` : ''}`);
};
/** Runs one check. It fails by throwing, and may return a note to print. */
async function check(name, run) {
  try { report(name, '', (await run()) ?? ''); return true; } catch (e) { report(name, `${e.message ?? e}`.split('\n    at ')[0]); return false; }
}
const must = (ok, why) => { if (!ok) throw new Error(why); };

const root = fileURLToPath(new URL('..', import.meta.url)), built = `${root}/dist/index.html`;
const files = (dir) => readdirSync(`${root}/${dir}`, { recursive: true }).map((f) => `${root}/${dir}/${f}`);
// a failed build leaves the previous game in dist/, and checking that would prove nothing
const newest = Math.max(...[`${root}/index.html`, ...files('src'), ...files('public')].map((f) => statSync(f).mtimeMs));
if (!existsSync(built) || statSync(built).mtimeMs < newest) { console.error('dist/ is missing or older than the source. Run npm run build first and read its errors.'); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const launch = () => chromium.launch({ channel: process.env.CHECK_BROWSER, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const browser = await launch();

/** A page on its own copy of the server, with everything that went wrong in it collected in `errors`. */
async function open(query, size, from = browser) {
  const errors = [], sent = [];
  const server = await serve(0, (path, status, bytes) => { sent.push({ path, bytes, at: Date.now() }); if (status === 404 && path !== '/favicon.ico') errors.push(`missing file ${path}`); });
  const page = await (await from.newContext({ viewport: size })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text().slice(0, 800)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?${query}`, { timeout: 90000 }); // two at once are slow to start on a busy machine
  return { page, errors, sent, close: async () => { await page.context().close(); server.close(); } };
}
const clean = (errors) => () => must(!errors.length, [...new Set(errors)].slice(0, 5).join('\n          '));

/** The game exactly as a player gets it: real loop, real keys. Software drawing manages about one frame a second, so waits are long and distances short. */
async function playLive() {
  const { page, errors, sent, close } = await open('debug', { width: 320, height: 180 });
  const until = (what, test, arg, timeout = 60000) => page.waitForFunction(test, arg, { timeout, polling: 100 }).catch(() => { throw new Error(`${what} (waited ${timeout / 1000} s)${errors.length ? `. First error: ${errors[0]}` : ''}`); });
  const up = await check('the game starts', async () => {
    await until('The loading screen never lifted', () => window.fun && document.querySelector('#veil')?.classList.contains('gone'), null, 90000);
  });
  if (up) {
    // small shadows double the frame rate of software drawing; the maps part still draws them at full size
    await page.evaluate(() => { const { shadow } = places.sun; shadow.mapSize.set(256, 256); shadow.map?.dispose(); shadow.map = null; });
    await check('download before play', async () => {
      const lifted = await page.evaluate(() => performance.timeOrigin + performance.getEntriesByName('play')[0].startTime), before = sent.filter((s) => s.at <= lifted); // from then on it downloads during play
      const total = before.reduce((n, s) => n + s.bytes, 0) / MB, largest = [...before].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((s) => `${s.path.split('/').pop()} ${(s.bytes / MB).toFixed(1)}`).join(', ');
      must(total <= LIMITS.firstVisit, `${total.toFixed(1)} MB, over the ${LIMITS.firstVisit} MB limit. Largest: ${largest}`);
      return `${total.toFixed(1)} of ${LIMITS.firstVisit} MB; largest: ${largest}`;
    });
    await check('Enter leads from the title into the game', async () => {
      let pages = 0;
      for (; pages < 8 && await page.evaluate(() => !!document.querySelector('.ui-screen:not([hidden]):not([inert])')); pages++) { await page.keyboard.press('Enter'); await page.waitForTimeout(1500); }
      const left = await page.evaluate(() => document.querySelector('.ui-screen:not([hidden]):not([inert])')?.dataset.screen);
      must(!left, `The "${left}" screen was still open after pressing Enter ${pages} times`);
      return `${pages} presses`;
    });
    await check('two key presses skip the opening', async () => {
      await until('No opening scene began', () => fun.stage.on && fun.input.paused, null, 20000);
      await page.waitForTimeout(1000); // nothing skips in the first moment
      for (let i = 0; i < 12 && await page.evaluate(() => fun.stage.on); i++) { await page.keyboard.press('Space'); await page.waitForTimeout(1500); }
      await until('The opening went on after pressing Space again and again', () => !fun.stage.on && !fun.input.paused, null, 20000);
    });
    await check('fights further off arrive during play', async () => {
      await until('Some fights are still missing', () => !fun.enemies.waiting.length && fun.enemies.fights.length === places.world.map.encounters.length);
      return page.evaluate(() => `${fun.enemies.fights.length} fights, ${fun.enemies.all.length} enemies`);
    });
    await check('D walks the hero to the right', async () => {
      const x = await page.evaluate(() => fun.hero.pos.x);
      await page.keyboard.down('KeyD');
      await until('Holding D did not move the hero', (x) => fun.hero.pos.x > x + 0.3, x).finally(() => page.keyboard.up('KeyD'));
    });
    await check('F swings the sword', async () => {
      await page.keyboard.press('KeyF');
      await until('No attack began', () => fun.hero.doing === 'slash');
    });
    const maps = await page.evaluate(() => Object.keys(places.MAPS).length);
    const early = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.includes('music/first_light')).length);
    const atlas = () => document.querySelector('[data-screen="atlas"]')?.contains(document.activeElement);
    if (maps > 1) await check('a new game can leave by the first teleporter', async () => {
      await page.evaluate(() => { const [x, z] = places.layout.TELEPORTER; fun.hero.place(x, z, 0); places.world.charge = 0.9; });
      await until('The travel map did not open', atlas);
      const at = await page.evaluate(() => document.activeElement.dataset.place);
      await page.keyboard.press('Escape');
      await until('Escape did not close the map', () => !document.querySelector('[data-screen="atlas"]'));
      must(at === 'bellfrost', `The place already picked is "${at}"`);
    });
    if (maps > 1) await check('the portal at the far end works in a new game, and Enter travels', async () => {
      const from = await page.evaluate(() => { const { x, z } = places.world.map.way; fun.hero.place(x, z, 0); fun.ways[0].charge = 0.9; return places.world.map.id; }); // most of the second it takes is given, because a slow machine draws one frame of it at a time
      await until('The travel map did not open', atlas);
      await page.keyboard.press('Enter'); // the place it suggests
      await until('The hero stayed on the same map', (id) => places.world.map.id !== id && document.querySelector('#veil').classList.contains('gone'), from, 90000);
      return `${from} to ${await page.evaluate(() => places.world.map.id)}`;
    });
    await check('music: each map greets the hero with its own theme, and only then downloads it', async () => {
      const tapes = () => page.evaluate(() => performance.getEntriesByType('resource').map((r) => [/music\/(\w+)\.mp3/.exec(r.name)?.[1], r.startTime]).filter(([n]) => n === 'first_light'));
      must(await page.evaluate(() => places.world.map.id) === 'bellfrost', 'This check expects the first jump to lead to Bellfrost');
      await page.mouse.click(5, 5); // sound needs a click or key first
      await until('Bellfrost did not play First Light', () => fun.music.walk?.piece === 'first_light' && fun.music.walk.voice, null, 40000);
      must(early === 0, "Bellfrost's theme was downloaded before the hero went there");
      must((await tapes()).length === 1, 'The theme was downloaded more than once');
    });
  }
  await check('no errors while playing', clean(errors));
  await close();
}

/** Every map: can it be crossed, does it draw, and does leaving it free its memory. Frames are drawn one at a time here. */
async function visitMaps() {
  const { page, errors, close } = await open('still', { width: 480, height: 270 });
  if (await check('the maps page starts', () => ready(page, errors))) {
    const maps = await page.evaluate(() => Object.values(places.MAPS).map((m, i, all) => ({ id: m.id, way: !!m.way, leadsTo: m.leadsTo ?? all[(i + 1) % all.length].id })));
    const first = await page.evaluate(() => places.world.map.id), ids = maps.map((m) => m.id);
    await check('every map but the last has a portal at its far end', () => {
      const lost = maps.slice(0, -1).filter((m) => !m.way).map((m) => m.id);
      must(!lost.length, `Players have to walk back in ${lost.join(', ')}. Add "way" in the map's index.ts, at its far end`);
    });
    await check('teleporters link every map', () => {
      const seen = new Set();
      for (let id = first; id && !seen.has(id); id = maps.find((m) => m.id === id)?.leadsTo) { must(ids.includes(id), `A teleporter leads to "${id}", which is not in src/maps/index.ts`); seen.add(id); }
      must(seen.size === ids.length, `No way to reach ${ids.filter((i) => !seen.has(i)).join(', ')} from ${first}`);
      return [...seen].join(' > ');
    });
    for (const id of ids) {
      await check(`map ${id}`, async () => {
        if (id !== first) await page.evaluate((id) => fun.travel(id), id);
        const walk = await page.evaluate(crossMap);
        must(!walk, walk);
        const packs = await page.evaluate(() => { const plain = fun.fights().length, count = []; if (!plain) return null; fun.walk.start(8); for (let i = 0; i < 5; i++) count.push(fun.fights().length - plain); fun.walk.reset(); return Math.min(...count); });
        must(packs === null || packs >= 4, `Only ${packs} packs find room here on later walks`);
        const { data, mean, spread, calls } = await page.evaluate(drawMap);
        writeFileSync(`${OUT}/${id}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
        must(mean > 6 && mean < 245 && spread > 5, `The picture is almost one flat colour (brightness ${mean.toFixed(0)}, spread ${spread.toFixed(1)} of 255). See ${OUT}/${id}.jpg`);
        return `${calls} draw calls`;
      });
      await weighMap(page, id);
    }
    await check('travel frees the old map', async () => {
      const lap = async () => { // through a neighbour and back to the first map
        for (const id of ids.length > 1 ? [ids.find((i) => i !== first), first] : [first]) await page.evaluate(async (id) => { await fun.travel(id); fun.tick(12); }, id);
        return page.evaluate(() => ({ ...fun.renderer.info.memory }));
      };
      if (ids.length > 1) await page.evaluate(async (id) => { await fun.travel(id); fun.tick(12); }, first);
      await lap(); // shared models that only this way round brings into view are on the card now, so what still grows is a leak
      const a = await page.evaluate(() => ({ ...fun.renderer.info.memory })), b = await lap();
      for (const k of ['geometries', 'textures']) must(b[k] <= a[k], `Each round trip leaves ${b[k] - a[k]} ${k} on the graphics card. Dispose them when the world is disposed`);
      return `${b.geometries} geometries, ${b.textures} textures`;
    });
  }
  await check('no errors on the maps', clean(errors));
  await close();
}

/** Says whether the map being played asks more of a weak graphics card than docs/PERFORMANCE.md allows. It only warns, because two pull requests can cross a limit together. */
async function weighMap(page, id) {
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: 64, height: 36 });
  const what = await page.evaluate(count).then(over, (e) => [`The count stopped: ${e.message.split('\n')[0]}`]);
  await page.setViewportSize({ width, height });
  if (!what.length) return;
  console.log(`${seconds()}s warn map ${id} is over its budget\n          ${what.join('\n          ')}`);
  if (process.env.GITHUB_ACTIONS) console.log(`::warning title=Map ${id} is over its budget::${what.join('; ')}. See docs/PERFORMANCE.md`);
}

/** In the page. Looks for a walk from where the hero appears to the teleporter and to the way on, then runs around at random. Returns what is wrong, if anything. */
function crossMap() {
  const { hero, THREE } = fun, { world, layout } = places, { map } = world, [tx, tz] = layout.TELEPORTER, S = 0.5, R = hero.radius;
  const open = (x, z) => layout.edgeDist(x, z) >= R + 0.6 && layout.BLOCKERS.every((b) => Math.hypot(x - b.x, z - b.z) >= b.r + R);
  const goals = [['the teleporter', tx, tz], ...(map.way ? [['the way on', map.way.x, map.way.z]] : [])];
  for (const [name, from] of [['spawn', map.spawn], ['arrive', map.arrive]]) {
    if (layout.edgeDist(from.x, from.z) < R + 0.6) return `"${name}" is over the cliff edge`;
    const wall = layout.BLOCKERS.find((b) => Math.hypot(from.x - b.x, from.z - b.z) < b.r + R);
    if (wall) return `"${name}" is inside something solid at ${wall.x.toFixed(1)}, ${wall.z.toFixed(1)}. Move it, for example in the map's index.ts`;
    const seen = new Set(['0,0']), todo = [[0, 0]];
    const left = new Set(goals);
    while (todo.length && left.size) {
      const [i, k] = todo.pop();
      for (const [a, b] of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) {
        const x = from.x + a * S, z = from.z + b * S;
        if (seen.has(`${a},${b}`) || !open(x, z)) continue;
        seen.add(`${a},${b}`);
        todo.push([a, b]);
        for (const g of left) if (Math.hypot(x - g[1], z - g[2]) < 1.2) left.delete(g);
      }
    }
    if (left.size) return `The hero cannot walk from "${name}" to ${[...left].map((g) => g[0]).join(' or ')}`;
  }
  hero.place(map.spawn.x, map.spawn.z, map.spawn.heading);
  const want = new THREE.Vector3();
  for (let i = 0; i < 900; i++) {
    if (i % 90 === 0) want.set(Math.sin(i * 1.7), 0, Math.cos(i * 1.7)).normalize();
    hero.update(1 / 60, 5 + i / 60, want);
    if (![hero.pos.x, hero.pos.y, hero.pos.z].every(Number.isFinite)) return 'The hero position stopped being a number while walking';
    if (layout.edgeDist(hero.pos.x, hero.pos.z) < 0) return `The hero walked off the cliff at ${hero.pos.x.toFixed(1)}, ${hero.pos.z.toFixed(1)}`;
  }
  return '';
}

/** In the page. Draws the view a player has on arrival and measures how much is in it. */
function drawMap() {
  const { spawn } = places.world.map, { calls } = fun.shot({ x: spawn.x, z: spawn.z, h: spawn.heading }), view = document.querySelector('#view');
  const small = Object.assign(document.createElement('canvas'), { width: 64, height: 36 }), g = small.getContext('2d');
  g.drawImage(view, 0, 0, 64, 36);
  const px = g.getImageData(0, 0, 64, 36).data, light = [];
  for (let i = 0; i < px.length; i += 4) light.push(px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11);
  const mean = light.reduce((a, b) => a + b) / light.length, spread = Math.sqrt(light.reduce((a, b) => a + (b - mean) ** 2, 0) / light.length);
  return { data: view.toDataURL('image/jpeg', 0.85), mean, spread, calls };
}

const ready = (page, errors) => page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 90000 }).then(() => {}, () => { throw new Error(`It never became ready. ${errors[0] ?? 'No error was printed.'}`); });

/**
 * The rules of the game, one file per area in tools/checks/. Nothing is drawn, so these are quick.
 * Every file gets a browser and a game of its own: games in one browser share its processes, so a busy one could hold up another until waits ran out. And what one leaves behind (gear, beaten enemies, finished quests) can't reach another. Two run side by side.
 * A file that needs the game started differently, for example as another class, exports `query`: it goes into the address.
 */
async function rules(share = '1/1') {
  const [mine, of] = share.split('/').map(Number), all = readdirSync(new URL('./checks/', import.meta.url)).filter((f) => f.endsWith('.mjs')).sort();
  const files = all.filter((f, i) => (of ? i % of === mine - 1 : share.split(',').includes(f.slice(0, -4))));
  must(files.length, `No rules in share ${share}`);
  const setups = (await Promise.all(all.map((f) => import(`./checks/${f}`)))).flatMap((m) => m.setup ?? []); // helpers that several files use
  const next = async () => {
    for (let f; (f = files.shift());) {
      const area = f.slice(0, -4), { default: checks, query } = await import(`./checks/${f}`), own = await launch(), { page, errors, close } = await open(query ? `still&${query}` : 'still', { width: 64, height: 36 }, own);
      if (await check(`${area}: the game starts`, () => ready(page, errors))) {
        for (const setup of setups) await page.evaluate(setup);
        for (const [name, run] of Object.entries(checks)) await check(`${area}: ${name}`, async () => { const why = await page.evaluate(run); must(!why, why); });
      }
      await check(`${area}: no errors`, clean(errors));
      await close();
      await own.close();
    }
  };
  await Promise.all([next(), next()]);
}

await check('size of the whole game', () => {
  const dist = fileURLToPath(new URL('../dist', import.meta.url)), total = readdirSync(dist, { recursive: true }).reduce((n, f) => { const s = statSync(`${dist}/${f}`); return n + (s.isFile() ? s.size : 0); }, 0) / MB;
  must(total <= LIMITS.wholeGame, `${total.toFixed(0)} MB, over the ${LIMITS.wholeGame} MB limit`);
  return `${total.toFixed(1)} of ${LIMITS.wholeGame} MB`;
});
const parts = { live: playLive, maps: visitMaps, rules, visits: () => visits({ browser, serve, check, must }) }, asked = process.argv.slice(2).filter((a) => !a.startsWith('rules:')), share = process.argv.find((a) => a.startsWith('rules:'))?.slice(6), unknown = asked.filter((a) => !parts[a]);
if (unknown.length) { console.error(`No part called ${unknown.join(', ')}. Choose from ${Object.keys(parts).join(', ')}.`); process.exit(2); }
// A crash in one part is a failure of its own and does not hide what the others found.
// Two lanes: the rules only calculate, the others draw. Two parts drawing at once starve each other on a small machine until waits run out.
if (share) asked.push('rules');
const lanes = [['rules'], ['live', 'visits', 'maps']];
await Promise.all(lanes.map(async (lane) => {
  for (const n of lane) if (!asked.length || asked.includes(n)) await parts[n](n === 'rules' ? share : undefined).catch((e) => report(`${n} ran to the end`, `${e.message ?? e}`));
}));
await browser.close();
const failed = results.filter((r) => r.problem);
console.log(failed.length ? `\n${failed.length} of ${results.length} checks failed: ${failed.map((r) => r.name).join('; ')}` : `\nAll ${results.length} checks passed.`);
process.exit(failed.length ? 1 : 0);
