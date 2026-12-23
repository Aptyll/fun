// Real visits one after another: closing the page in the middle of a fight, coming back, and a second tab. Part of tools/check.mjs.
// Nothing is drawn, so the game runs at full speed even without a graphics card.
/** Before the game loads: leaves out the drawing itself. What is counted and calculated stays the same. */
export const blind = () => { for (const P of [WebGL2RenderingContext.prototype]) for (const k of Object.keys(P)) if (/^(draw(Arrays|Elements|RangeElements)|multiDraw|clear$|blitFramebuffer)/.test(k)) P[k] = () => {}; };

export async function visits({ browser, serve, check, must }) {
  const server = await serve(0), context = await browser.newContext({ viewport: { width: 320, height: 180 } }), errors = [];
  await context.addInitScript(blind);
  const visit = async (more = '') => {
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/?play&debug${more}`);
    await page.waitForFunction(() => window.fun && document.querySelector('#veil')?.classList.contains('gone'), null, { timeout: 90000 });
    return page;
  };
  /** Everything the player owns, as ids and numbers. Plain finds left on the ground do not count: nobody misses them. */
  const owned = (page) => page.evaluate(() => { const { worn, bag, ground, embers } = fun.loot.gear; return { items: [...Object.values(worn), ...bag, ...ground.filter((i) => i.rarity !== 'common')].map((i) => i.id).sort(), embers }; });
  const stored = (page) => page.evaluate(() => localStorage.getItem('fun.save.gear'));
  // these three load the game many times, so they come first: a game left open in another tab would take half of the computer
  await check('New game on the title asks first, then erases and goes straight in', async () => {
    const own = await browser.newContext({ viewport: { width: 320, height: 180 } }), page = await own.newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', (e) => errors.push(e.message));
    await own.addInitScript(blind);
    const url = `http://127.0.0.1:${server.address().port}/?debug`, ready = () => page.waitForFunction(() => window.fun?.loot && document.querySelector('#veil')?.classList.contains('gone'), null, { timeout: 90000 });
    const words = () => page.evaluate(() => [...document.querySelectorAll('[data-screen="title"] button')].map((b) => b.textContent).join());
    await page.goto(url);
    await ready();
    must(/^Begin,/.test(await words()) && !/New game/.test(await words()), `A first visit offers ${await words()}`);
    await page.reload();
    await ready();
    must(/^Begin,/.test(await words()), `Only looking at the title makes the next visit offer ${await words()}`);
    await page.evaluate(() => { fun.loot.gear.gain(17); localStorage.setItem('fun.settings', '{"quality":"low"}'); });
    await page.reload();
    await ready();
    must(/^Continue,.*New game/.test(await words()), `A visit with progress offers ${await words()}`);
    await page.evaluate(() => { window.old = true; [...document.querySelectorAll('[data-screen="title"] button')].find((b) => b.textContent === 'New game').click(); });
    must(await page.evaluate(() => document.activeElement.hasAttribute('data-back') && fun.loot.gear.embers === 17), 'It did not ask first, with the safe answer chosen');
    await page.evaluate(() => { [...document.querySelectorAll('[data-screen="newgame"] button')].find((b) => /Erase/.test(b.textContent)).click(); });
    await page.waitForFunction(() => !window.old, null, { timeout: 90000 });
    await ready();
    await page.waitForFunction(() => !document.querySelector('[data-screen="title"]:not(.leaving)'), null, { timeout: 60000 });
    must(await page.evaluate(() => fun.loot.gear.embers === 0 && !localStorage.getItem('fun.save.gear')), 'Progress came back after starting over');
    must(await page.evaluate(() => /low/.test(localStorage.getItem('fun.settings'))), 'Starting over forgot the settings');
    await own.close();
  });
  await check('a controller alone chooses another hero on the title', async () => {
    const own = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await own.newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', (e) => errors.push(e.message));
    await own.addInitScript(blind);
    await own.addInitScript(() => {
      window.pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.pad] });
    });
    const [A, B, LEFT, RIGHT] = [0, 1, 14, 15], ready = () => page.waitForFunction(() => window.fun?.loot && document.querySelector('#veil')?.classList.contains('gone'), null, { timeout: 90000 });
    const frames = () => page.evaluate(() => new Promise((done) => { let n = 3; const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); }));
    const tap = async (b) => { for (const v of [1, 0]) { await page.evaluate(([i, value]) => { window.pad.buttons[i] = { pressed: !!value, value }; }, [b, v]); await frames(); } };
    const at = () => page.evaluate(() => document.activeElement?.dataset.hero ?? document.activeElement?.textContent.trim()), choosing = () => page.evaluate(() => !!document.querySelector('[data-screen="heroes"]'));
    const on = async (hero, after) => { const now = await at(); must(now === hero, `${after}, "${now}" was selected instead of ${hero}`); };
    await page.goto(`http://127.0.0.1:${server.address().port}/?debug&classes`);
    await ready();
    await frames();
    await tap(A);
    must(await choosing(), `A on "${await at()}" did not open the choice of heroes`);
    await on('emberblade', 'On opening');
    await tap(RIGHT); await on('wayfinder', 'After right');
    await tap(LEFT); await on('emberblade', 'After left');
    await tap(B);
    must(!await choosing(), 'B did not go back to the title');
    await tap(A); await tap(RIGHT);
    await page.evaluate(() => { window.old = true; });
    await tap(A).catch(() => { /* the page is already loading again */ });
    await page.waitForFunction(() => !window.old, null, { timeout: 90000 });
    await ready();
    await page.waitForFunction(() => !document.querySelector('[data-screen="title"]:not(.leaving)'), null, { timeout: 60000 });
    must(await page.evaluate(() => localStorage.getItem('fun.hero')) === 'wayfinder', 'The chosen hero was not the one played');
    await own.close();
  });
  await check('a hero from before Hearthwick keeps everything, wakes where they always did, and can light its lamp', async () => {
    const own = await browser.newContext({ viewport: { width: 320, height: 180 } });
    await own.addInitScript(blind);
    const open = async (query) => {
      const page = await own.newPage();
      page.setDefaultTimeout(90000);
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/?debug${query}`);
      await page.waitForFunction(() => window.fun?.loot && document.querySelector('#veil')?.classList.contains('gone'), null, { timeout: 90000 });
      return page;
    };
    const has = (page) => page.evaluate(() => { const { log } = fun.quests, { worn, bag, embers } = fun.loot.gear; return JSON.stringify({ embers, items: [...Object.values(worn), ...bag].map((i) => i.id).sort(), quests: ['road', 'bell'].map((q) => [log.of(q).step, log.of(q).found.length]), boss: fun.found.has('boss/gatewarden'), health: fun.hero.health.max, level: fun.hero.forms.level }); });
    const old = await open('&play');
    await old.evaluate(() => {
      const { log } = fun.quests;
      Object.assign(log.of('road'), { step: 2, found: [0, 1, 2, 3] }); log.of('bell').step = 4; log.save();
      fun.loot.gear.gain(23); fun.hero.forms.learn(400); fun.found.add('boss/gatewarden'); localStorage.setItem('fun.settings', '{"quality":"low"}');
    });
    await old.reload();
    await old.waitForFunction(() => window.fun?.loot && document.querySelector('#veil')?.classList.contains('gone'), null, { timeout: 90000 });
    const before = await has(old);
    await old.close({ runBeforeUnload: false });
    const now = await open('&hearthwick');
    must(await has(now) === before, `It was ${before}, and now it is ${await has(now)}`);
    await now.evaluate(() => { [...document.querySelectorAll('[data-screen="title"] button')].find((b) => /^Continue/.test(b.textContent)).click(); });
    await now.waitForFunction(() => !document.querySelector('[data-screen="title"]:not(.leaving)') && !fun.stage.on, null, { timeout: 60000 });
    const x = await now.evaluate(() => fun.hero.pos.x);
    must(x < 12, `They woke in the orchard, at ${x.toFixed(0)}`);
    await now.close({ runBeforeUnload: false });
    const there = await open('&hearthwick&map=hearthwick');
    const story = await there.evaluate(async () => {
      await fun.quests.everyone();
      const { lamp } = fun.world.village;
      if (fun.villages.villageLit('hearthwick')) return 'It burns although nobody lit it';
      fun.hero.place(lamp.x + 1, lamp.z + 1, 0);
      fun.quests.update(1 / 30, 1); fun.input.press('interact', 'desktop'); fun.input.release('interact');
      return fun.villages.villageLit('hearthwick') ? '' : 'The lamp did not take the flame';
    });
    must(!story, story);
    must(await has(there) === before, `Lighting it changed ${before} to ${await has(there)}`); // the health of the old road quest is the same gift
    await own.close();
  });
  let first, had;
  await check('closing in the middle of a fight loses nothing', async () => {
    first = await visit();
    await first.evaluate(() => {
      const { loot, fight, hero } = fun, far = (d) => hero.pos.clone().setX(hero.pos.x + d);
      for (const slot of ['blade', 'cloak', 'mail', 'keepsake', 'mail']) loot.gear.take(loot.loot.drop(far(6), { slot, rarity: 'rare' }));
      loot.gear.gain(11);
      loot.loot.owe([{ rarity: 'legendary' }, { rarity: 'rare' }]); // a chest is just opening
      const foe = [...fight.fighters].find((f) => f.side === 'enemy');
      if (foe) fight.strike(foe, { from: hero, damage: 1e6, kind: 'test' }); // drops the moment before the end
      fight.strike(hero, { from: null, damage: 60, kind: 'test' });
    });
    had = await owned(first);
    must(had.items.length >= 7, `The test set up only ${had.items.length} items`);
    await first.close({ runBeforeUnload: false });
    first = await visit();
    const now = await owned(first), lost = had.items.filter((i) => !now.items.includes(i)), extra = now.items.length - new Set(now.items).size;
    must(!lost.length && !extra && now.embers === had.embers, `${lost.length} of ${had.items.length} items lost, ${extra} doubled, embers ${had.embers} then ${now.embers}`);
    must(await first.evaluate(() => !fun.hero.health.dead && fun.hero.health.ratio === 1), 'The hero did not start healthy');
    return `${had.items.length} items`;
  });
  await check('a second tab takes over, and the first can no longer overwrite it', async () => {
    const second = await visit();
    await first.waitForSelector('[data-screen="elsewhere"]', { timeout: 20000 });
    await second.evaluate(() => fun.loot.gear.gain(100));
    const good = await stored(second);
    await first.evaluate(() => { fun.loot.gear.gain(1); fun.quests.log.save(); dispatchEvent(new Event('pagehide')); });
    must(await stored(second) === good, 'The older tab wrote over newer progress');
    await first.click('[data-screen="elsewhere"] button');
    await second.waitForSelector('[data-screen="elsewhere"]', { timeout: 60000 });
    await first.waitForFunction(() => window.fun?.loot && document.querySelector('#veil')?.classList.contains('gone'), null, { timeout: 90000 });
    must((await owned(first)).embers === had.embers + 100, 'Going back to the first tab lost what was earned in the second');
  });
  await check('another hero starts with nothing, and both keep their own progress', async () => {
    const mine = await owned(first), before = await stored(first);
    await first.close({ runBeforeUnload: false });
    const other = await visit('&class=wayfinder'), theirs = await owned(other);
    must(!theirs.items.length && !theirs.embers, `The other hero began with ${theirs.items.length} items and ${theirs.embers} embers`);
    await other.evaluate(() => { fun.loot.gear.gain(3); fun.hero.forms.learn(150); fun.quests.log.of('road').found.push(0); fun.quests.log.of('bell').step = 4; fun.quests.log.save(); });
    must(await stored(other) === before, 'Playing the other hero changed the first one\'s gear');
    await other.close({ runBeforeUnload: false });
    const again = await visit('&class=wayfinder');
    must((await owned(again)).embers === 3 && await again.evaluate(() => fun.hero.forms.sparks === 1 && fun.quests.log.of('road').found.length === 1), 'The other hero\'s progress was not kept');
    must(await again.evaluate(() => fun.hero.stats.sources.get('quest:bell')?.add?.armour === 10), 'What a quest gave in another land was missing after a reload');
    await again.close({ runBeforeUnload: false });
    const back = await visit(), now = await owned(back);
    must(JSON.stringify(now) === JSON.stringify(mine) && await back.evaluate(() => !fun.quests.log.of('road').found.length), 'The first hero did not come back as they were');
  });
  await check('the walk, the level and the time played are there on the next visit', async () => {
    const page = await visit();
    await page.evaluate(() => { fun.walk.start(3); fun.clock.seconds = 5000; fun.hero.forms.learn(1100); });
    await page.close({ runBeforeUnload: false });
    const again = await visit(), now = await again.evaluate(() => ({ walk: fun.walk.now, level: fun.hero.forms.level, seconds: fun.clock.seconds, five: fun.clock.levels[5], packs: fun.fights().length > places.world.map.encounters.length }));
    must(now.walk === 3 && now.level >= 5 && now.seconds >= 5000 && now.five >= 5000 && now.packs, `It came back as ${JSON.stringify(now)}`);
    await again.close({ runBeforeUnload: false });
  });
  await check('no errors over several visits', () => must(!errors.length, [...new Set(errors)].slice(0, 5).join('\n          ')));
  await context.close();
  server.close();
}
