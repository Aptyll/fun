// Pictures of the powers of legendary gear, of gear made in one place and of whole item sets, one contact sheet each, against real enemies in the first map.
// For gear made in one place `wear` names the place and the kind; add `rare` for the lesser power.
// Usage: npm run build, then node tools/legends.mjs [suns bell swallows hush glass road oak leaves all mainspring ... round watch share crossing craft] [--cell=620] [--zoom=0.42] [--out=shots/legends]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), out = flags.out ?? 'shots/legends';
const A = 'attack';
/** `do`: [second, move], `go`: [until second, x, z] steering, `see`: moments to draw. `calm` keeps the enemies from attacking. `slip` lets a blow meet the hero in a dodge, `hurt` lands one. `set` wears the whole set of that map, `crit` makes every blow critical. */
const SCENES = {
  suns: { wear: ['greatsword'], do: [[0, A], [0.4, A], [0.8, A], [1.8, A], [2.2, A], [2.6, A], [3.4, 'whirl']], see: [1.35, 2.15, 3.75] },
  bell: { wear: ['cleaver'], do: [[1.5, A]], see: [1.4, 1.95, 2.05, 2.2], calm: 1 },
  swallows: { wear: ['longblade'], do: [[0, A], [0.35, A], [0.7, A], [1.4, 'whirl'], [2.6, 'roll']], see: [2.4, 2.85, 3.0, 3.2] },
  hush: { wear: ['cloak'], do: [[0.3, 'roll'], [1.0, A]], slip: 0.42, see: [0.45, 1.0, 1.25, 1.6] },
  glass: { wear: ['mail'], do: [0, 0.35, 0.7, 1.6, 1.95, 2.3, 3.2, 3.55, 3.9, 4.8, 5.15, 5.5, 6.4, 6.75, 7.1, 7.9, 8.3, 8.7, 9.6, 10, 10.4, 11.3, 11.7].map((s) => [s, A]), hurt: 13, calm: 1, see: [6, 12.9, 13.05] },
  road: { wear: ['lantern'], do: [[0, 'wave'], [1.6, 'whirl'], [3.6, 'leap']], go: [[0.7, 0, 0], [1.6, 1, -0.2], [2.4, 0, 0], [3.5, -0.4, 0.9]], see: [0.6, 2.4, 4.4, 5.2], zoom: 0.62, calm: 1 },
  oak: { wear: ['acorn'], do: [0, 0.35, 0.7, 1.6, 1.95, 2.3, 3.2, 3.55, 3.9, 4.8, 5.15, 5.5, 6.4, 6.75, 7.1, 7.9, 8.3, 8.7, 9.2].map((s) => [s, A]), see: [9.4, 10.6, 13], zoom: 0.8, calm: 1, grow: 9 },
  leaves: { wear: ['leaf'], do: [], go: [[1.6, 0.8, -0.6], [2.4, 0, 0]], see: [0.9, 1.4, 1.9], calm: 1 },
  mainspring: { wear: ['autumn:greatsword'], do: [[0, A], [0.4, A], [0.8, A], [1.8, A], [2.2, A], [2.6, A], [3.6, 'whirl']], see: [2.4, 3.95, 4.2] },
  fairwind: { wear: ['autumn:leaf'], do: [[0.3, 'roll']], go: [[0.6, 0.8, 0.5]], see: [0.4, 0.5, 0.6, 0.75], zoom: 0.55, calm: 1 },
  thaw: { wear: ['bellfrost:cleaver'], do: [[0, A], [0.8, A], [1.8, A], [2.8, A]], see: [1.5, 2.25, 2.4, 2.6], calm: 1 },
  firstsnow: { wear: ['bellfrost:cloak'], do: [[0.2, 'roll'], [1.4, A]], go: [[0.5, 0.6, -0.8]], see: [0.9, 2.4, 2.9, 3.0], zoom: 0.55 },
  moonrise: { wear: ['moonwater:longblade'], do: [[0, A], [0.35, A], [0.7, A]], see: [1.35, 1.55, 1.8, 2.1], zoom: 0.55, calm: 1 },
  tide: { wear: ['moonwater:acorn'], do: [[0.3, 'whirl']], see: [0.62, 0.75, 0.9], zoom: 0.55, calm: 1 },
  noon: { wear: ['reach:longblade'], do: Array.from({ length: 14 }, (_, i) => [i * 0.5, A]), see: [2.2, 5.2, 6.1, 6.6], calm: 1 },
  turned: { wear: ['reach:lantern'], do: [[3.6, A]], go: [[3.0, 0, 0], [3.5, 0.9, 0]], hurt: 4, blow: 1e5, calm: 1, see: [3.95, 4.15, 4.4], zoom: 0.6 },
  honeyglass: { wear: ['glasswood:greatsword'], do: [[0, A], [0.4, A], [0.8, A], [1.8, A], [2.8, 'whirl']], see: [2.4, 3.3, 3.45, 3.6], calm: 1 },
  geode: { wear: ['glasswood:mail'], do: [[1.4, 'whirl']], hurt: 0.4, times: 3, see: [1.35, 1.65, 1.8], zoom: 0.55, calm: 1 },
  drift: { wear: ['bellfrost:cloak'], rare: 1, do: [], see: [0.7, 1.6], calm: 1 },
  chill: { wear: ['bellfrost:cleaver'], rare: 1, do: [[0, A]], see: [1.0, 1.6], calm: 1 },
  round: { wear: [], set: 'autumn', do: [[0, 'whirl'], [1.3, 'leap'], [3, 'wave']], see: [1.2, 2.8, 3.35], calm: 1 },
  watch: { wear: [], set: 'bellfrost', do: [[0.4, A], [0.8, A]], see: [0.3, 1.0], calm: 1 },
  share: { wear: [], set: 'moonwater', do: [], fill: 1, hurt: 0.6, see: [0.5, 1.0], calm: 1 },
  crossing: { wear: [], set: 'reach', do: [[0, 'roll'], [0.7, 'roll'], [1.4, A]], see: [0.5, 1.2, 1.6], calm: 1 },
  craft: { wear: [], set: 'glasswood', crit: 1, do: [[0, A], [0.4, A], [1.6, 'whirl']], see: [1.4, 2.15, 2.25], calm: 1 },
  all: { wear: ['greatsword', 'cloak', 'mail', 'leaf'], do: [[0, A], [0.4, A], [0.8, A], [1.8, A], [2.2, A], [2.6, A], [3.3, 'whirl'], [4.5, 'leap']], go: [[4.4, 0, 0], [6.5, 0.7, 0.4]], see: [2.2, 3.7, 5.6] },
};
const names = args.filter((a) => !a.startsWith('--'));
mkdirSync(out, { recursive: true });
const server = await serve(0), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const cell = +(flags.cell ?? 620), page = await browser.newPage({ viewport: { width: cell, height: Math.round(cell * 0.72) } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
await page.goto(`http://127.0.0.1:${server.address().port}/?still`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 });
for (const name of names.length ? names : Object.keys(SCENES)) {
  const { data, notes } = await page.evaluate(async ({ S, zoom, x, z }) => {
    const { fun } = window, { hero, fight, loot, enemies, THREE } = fun, still = new THREE.Vector3(), view = document.querySelector('#view'), dt = 1 / 60, notes = [];
    loot.gear.reset();
    enemies.clear();
    const slots = { greatsword: 'blade', cleaver: 'blade', longblade: 'blade', cloak: 'cloak', mail: 'mail' };
    for (const name of S.wear) { const [kind, make = null] = name.split(':').reverse(); let i; do { i = loot.loot.drop(hero.pos, { rarity: S.rare ? 'rare' : 'legendary', slot: slots[kind] ?? 'keepsake', make }); } while (i.kind !== kind); loot.gear.take(i); }
    if (S.set) { const home = loot.loot.here; loot.loot.here = S.set; for (let n = 0; n < 3; n++) loot.gear.take(loot.loot.drop(hero.pos, { piece: true })); loot.loot.here = home; }
    loot.loot.lying.splice(0).forEach((l) => { loot.loot.group.remove(l.model); l.beam.take(); l.label.remove(); });
    hero.stats.set('test', { add: { damage: -6, critChance: S.crit ?? 0 } }); // so the crowd lasts for the picture
    let t = (window.__t = (window.__t ?? 40) + 60), at = 0;
    hero.place(x, z, 0.95);
    for (let n = 0; n <= (S.fill ?? 0); n++) hero.health.heal(1e9);
    const crowd = [[1.5, 0.9], [2.6, -0.3], [1.0, 2.6], [-1.8, 1.6]].map(([a, b], i) => enemies.spawn(i === 1 ? 'scrapjaw' : 'rustling', x + a, z + b, { level: 9, elite: false }, true));
    crowd.forEach((e) => { e.rouse(0); if (S.calm) Object.assign(e, { arena: { ...e.arena, turn: () => false } }); });
    const todo = [...S.do], strip = document.createElement('canvas'), g = strip.getContext('2d');
    strip.width = view.width * S.see.length; strip.height = view.height;
    await new Promise((r) => setTimeout(r, 1500)); // the blade's model arrives
    let hit = 0, n = 0;
    for (const end of S.see) {
      for (; at < end; at += dt) {
        while (todo.length && at >= todo[0][0]) hero.act(todo.shift()[1]);
        if (S.grow && at >= S.grow) { S.grow = 0; loot.legends.grow(99); } // should the blows have missed
        const leg = (S.go ?? []).find((l) => at < l[0]), w = leg ? new THREE.Vector3(leg[1], 0, leg[2]) : still, held = fight.pace(dt);
        t += held;
        hero.update(held, t, w);
        enemies.update(held, t);
        if (hit < (S.times ?? 1) && at >= (S.slip ?? S.hurt ?? 1e9) + hit * 0.35) { hit++; notes.push(`blow at ${at.toFixed(2)}: ${hero.doing}, lost ${(fight.strike(hero, { from: crowd[0], damage: S.blow ?? 20, kind: 'test', push: 4 })?.lost ?? 'nothing, slipped')}`); }
        loot.update(held, t);
        fun.combat.update(held, t); fun.warnings.update(t);
        if (hero.health.ratio < 0.5) hero.health.heal(50);
      }
      fun.combat.kick.set(0, 0, 0);
      fun.frame(hero.pos.x + 0.6, hero.pos.z + 0.2, S.zoom ?? zoom, t);
      g.drawImage(view, n++ * view.width, 0);
      notes.push(`${end}s ${loot.legends.art.n + loot.makes.art.n} cards`);
    }
    hero.stats.set('test');
    enemies.clear(); loot.gear.reset();
    return { data: strip.toDataURL('image/jpeg', 0.9), notes };
  }, { S: SCENES[name], zoom: +(flags.zoom ?? 0.42), x: +(flags.x ?? -9), z: +(flags.z ?? 3) });
  writeFileSync(`${out}/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(name, notes.join(' | '));
}
await browser.close(); server.close();
