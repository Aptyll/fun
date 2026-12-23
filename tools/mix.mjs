// Records real stretches of play with everything that can be heard in them: the game runs its own logic, music, ambience and sound effects
// step by step into a recording, without drawing, so a minute takes some seconds and comes out the same each time.
// Usage: node tools/mix.mjs [--out=shots/mix] [--watch=warn.] [scene ...]     then: python3 tools/mix_report.py shots/mix
// `watch` names the sounds, by the start of their name, that get a track of their own so the report can tell how well they are heard.
// Each scene gives NAME.f32 (32 bit, 48 kHz, 12 channels: pairs of mix, music, ambience, effects, interface, and the watched sounds alone), NAME.json (what was played) and NAME.wav.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { flags, names, openBrowser, openGame } from './lib/game.mjs';
const only = names, out = flags.out ?? 'shots/mix';
mkdirSync(out, { recursive: true });

/** `from` is where in Amber Road the scene begins. `map` is where it plays, `hunt` goes from fight to fight there. `walk` is a list of places, `script` a list of [second, what, value]. */
const SCENES = {
  explore: { seconds: 50, from: 30, peaceful: true, start: [-3, 0.6], walk: [[-9, 3.2], [-11.6, 7.4], [-17, 5.2], [-20.2, 1.6], [-26, 5.4], [-24.6, 8.6], [-34, 2], [-26, 5.4], [-17, 5.2]], breaks: true },
  rain: { seconds: 60, from: 60, weather: 'rain,gust', start: [-24, 5], fight: true, walk: [[-34, 2]], unhurt: true },
  boss: { seconds: 90, from: 60, start: [-43, 7.6], fight: true, boss: true, unhurt: true, script: [[30, 'boss', 0.67], [55, 'boss', 0.34], [80, 'boss', 0.01]] },
  snuffer: { seconds: 90, from: 60, map: 'glasswood', start: [-43, -1], fight: true, boss: true, unhurt: true, script: [[30, 'boss', 0.67], [60, 'boss', 0.33], [84, 'boss', 0.01]] },
  heron: { seconds: 90, from: 60, map: 'moonwater', start: [-45.4, 15.6], fight: true, boss: true, unhurt: true, script: [[25, 'boss', 0.69], [55, 'boss', 0.35], [84, 'boss', 0.01]] },
  harbour: { seconds: 80, from: 60, map: 'reach', fight: true, boss: true, unhurt: true, script: [[28, 'boss', 0.67], [54, 'boss', 0.34], [74, 'boss', 0.01]] },
  travel: { seconds: 40, from: 90, peaceful: true, start: [-1, -0.4], walk: [[3, -2], [8.2, -3.9]], next: [[12, 1], [16, 3]] },
  menus: { seconds: 24, from: 40, peaceful: true, start: [-12, 4.2], script: [[5, 'play', 'ui.open'], [6, 'play', 'ui.move'], [6.4, 'play', 'ui.move'], [6.8, 'play', 'ui.move'], [7.6, 'play', 'ui.select'], [9, 'play', 'ui.equip'], [10, 'play', 'ui.upgrade'], [12.5, 'play', 'ui.deny'], [14, 'play', 'ui.back'], [15, 'play', 'ui.close']], still: [5, 15] },
  snow: { seconds: 60, from: 60, map: 'bellfrost', fight: true, hunt: true, unhurt: true },
  water: { seconds: 60, from: 60, map: 'moonwater', fight: true, hunt: true, unhurt: true },
  desert: { seconds: 60, from: 60, map: 'reach', fight: true, hunt: true, unhurt: true },
  crystal: { seconds: 60, from: 60, map: 'glasswood', fight: true, hunt: true, unhurt: true },
  elites: { seconds: 100, from: 60, start: [-12, 3.4], fight: true, unhurt: true, clear: true, script: ['ringing', 'brimming', 'tethered', 'drawing', 'smouldering'].map((p, i) => [1 + i * 20, 'elite', p]) },
  watchfire: { seconds: 36, from: 60, start: [-12, 3.4], fight: true, unhurt: true, clear: true, script: [[0.5, 'ability', 'watchfire'], [1, 'elite', undefined], [3, 'act', 'watchfire'], [20, 'act', 'watchfire']] },
  waking: { seconds: 27, from: 40, peaceful: true, wakes: { catch: 7, front: [[7, 0], [9, 1], [25, 1], [32, 1.3], [63, 1.34], [81, 2]], signs: [['loaf', 10], ['kettle', 11.3], ['foxes', 12.6], ['hare', 22]], doors: 33, end: 63 } }, // Hearthwick's lamp and its music, on a copy of the first map
  loot: { seconds: 26, from: 40, peaceful: true, start: [-12, 4.2], script: [[3, 'loot', 'common'], [6, 'loot', 'magic'], [9, 'loot', 'rare'], [13, 'loot', 'legendary'], [18, 'loot', 'common'], [18.1, 'loot', 'common'], [18.2, 'loot', 'magic'], [18.3, 'loot', 'rare']] },
};

const server = await createServer({ server: { port: 5198 }, logLevel: 'error' });
await server.listen();
const browser = await openBrowser();

const queue = Object.entries(SCENES).filter(([name]) => !only.length || only.includes(name)).sort((a, b) => b[1].seconds - a[1].seconds);
const record = async ([name, scene]) => {
  const page = await openGame(browser, 'still&soft', { width: 64, height: 40, url: server.resolvedUrls.local[0], onError: () => { process.exitCode = 1; } });
  const got = page.waitForEvent('download', { timeout: 900000 });
  const log = await page.evaluate(async ({ scene, name, watch }) => {
    const RATE = 48000, FPS = 60, { fun, places } = window, { hero, enemies, fight, warnings, combat, THREE } = fun;
    // the same dice every time, so two recordings differ only by what was changed in between
    let seed = 7;
    Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const ctx = new OfflineAudioContext(12, scene.seconds * RATE, RATE), log = [];
    Object.defineProperty(ctx, 'state', { get: () => 'running' }); // it pauses for every step of the game, which the game must not notice
    window.AudioContext = function () { return ctx; };
    const bus = new ChannelMergerNode(ctx, { numberOfInputs: 12 }), connect = AudioNode.prototype.connect;
    const tap = (node, pair) => { const s = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 }), two = new GainNode(ctx, { channelCount: 2, channelCountMode: 'explicit' }); connect.call(connect.call(node, two), s); connect.call(s, bus, 0, pair * 2); connect.call(s, bus, 1, pair * 2 + 1); };
    connect.call(bus, ctx.destination);
    let watched = false;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to === ctx.destination) { tap(this, 0); return to; }
      if (watched && this instanceof StereoPannerNode) tap(this, 5);
      return connect.call(this, to, ...rest);
    };
    const load = (p) => import(/* @vite-ignore */ `/src/audio/${p}.ts`);
    const [{ mixer }, { sounds }, { Music }, { Ambience }, { ActionSounds }, { scoreBoss }] = await Promise.all([load('mixer'), load('sounds'), load('music'), load('ambience/index'), load('action'), import('/src/boss/score.ts')]);
    const until = async (ok) => { for (let i = 0; i < 1200 && !ok(); i++) await new Promise((r) => setTimeout(r, 50)); if (!ok()) throw new Error(`gave up waiting for ${ok}`); };
    // Amber Road begins partway in
    const start = AudioBufferSourceNode.prototype.start;
    let skip = scene.from;
    AudioBufferSourceNode.prototype.start = function (at, offset = 0, ...rest) { if (skip && this.buffer?.duration > 100) { offset = skip; skip = 0; } start.call(this, at, offset, ...rest); };
    const play = sounds.play;
    sounds.play = function (what, o) {
      const before = this.voices.at(-1);
      watched = watch.some((w) => what.startsWith(w));
      const stop = play.call(this, what, o);
      watched = false;
      const v = this.voices.at(-1);
      log.push({ t: +(ctx.currentTime + (o?.delay ?? 0)).toFixed(3), name: what, watched: watch.some((w) => what.startsWith(w)), played: v !== before, db: v !== before ? +(20 * Math.log10(v.level)).toFixed(1) : null, busy: this.voices.length });
      return stop;
    };
    mixer.wake();
    for (let g = 0; g < 4; g++) tap(mixer.outs[['music', 'ambience', 'effects', 'interface'][g]].level, g + 1);
    const music = new Music(), action = new ActionSounds(hero, fight), ambience = new Ambience(ctx, mixer.out('ambience'));
    scoreBoss(music); music.follow(fight);
    await until(() => sounds.ready && music.walk?.voice);
    music.walk.from -= scene.from;
    await until(() => music.tapes.sparks_on_the_road);
    await music.tapes.sparks_on_the_road;
    fun.pipe.render = () => {};
    if (scene.peaceful) enemies.clear();
    if (scene.weather) fun.world.sky.hold('day', scene.weather);
    if (scene.map) { await fun.travel(scene.map); sounds.needAll(); await until(() => sounds.ready); }
    if (scene.clear) { enemies.clear(); sounds.needAll(); await until(() => sounds.ready); }
    if (scene.boss) { enemies.clear(); await fun.boss.load(); music.bossFight(fun.boss.now.kind, 'near'); await Promise.all(Object.values(music.tapes)); }
    if (scene.wakes) {
      const { MAPS } = places, homes = [['loaf', 0.5, -12], ['kettle', -11.5, -5], ['foxes', -9.3, 11.1], ['hare', 11, 6]].map(([id, x, z]) => ({ id, x: x - 34, z: z + 2, r: 3, mark: { shape: 'M0 0 H100 V100 H0 Z' } }));
      MAPS.trial = { ...MAPS.autumn, village: { lamp: [-34, 4.6, 2], near: 2.4, first: 'loaf', homes, people: [], cues: scene.wakes } };
      await fun.travel('trial'); enemies.clear(); hero.place(-33.6, 5.1, Math.PI);
      music.visit('trial', true); music.prepare('relight');
      sounds.needAll(); await until(() => sounds.ready);
      await music.scene('relight'); places.world.village.relight();
    }
    /** Stands the hero a few steps from the nearest enemy still asleep. */
    const next = () => { const foe = enemies.all.filter((e) => e.asleep).sort((a, b) => a.pos.distanceTo(hero.pos) - b.pos.distanceTo(hero.pos))[0]; if (foe) { hero.place(foe.pos.x + 3.5, foe.pos.z + 1, -1.6); foe.rouse(); } for (const e of enemies.all) if (e.asleep || e === foe) e.health.max = e.health.current = 400; }; // long lived, so that every attack is heard
    let calm = 9;
    if (scene.start) hero.place(...scene.start, -1.6);
    else if (scene.boss) hero.place(fun.boss.place.x + 3.5, fun.boss.place.z + 1, -1.6);
    if (scene.boss) hero.stats.set('mix', { add: { health: 1000 } }); // some blows fell a plain hero at once, and the rest would be silence

    const walk = [...(scene.walk ?? [])], script = [...(scene.script ?? [])], still = scene.still ?? [1e9, 0], V = THREE.Vector3;
    let t = 20, ready = 0, away = 0, charge = 0, turn = 0, stuck = 0, late = t + 6;
    /** Where a fair player would go, and what they would press: step out of warned ground, else close in and strike. */
    const decide = () => {
      const want = new V(), foe = scene.fight ? fight.within('enemy', hero.pos, scene.boss ? 40 : 9)[0] : scene.breaks ? fight.within('prop', hero.pos, 1.6)[0] : null;
      if (foe) {
        late = t + 6;
        const danger = warnings.live.find((w) => w.end > t && w.covers(hero.pos, 0.3) && (w.size.shape === 'wave' || w.end - t < 0.32));
        want.subVectors(foe.pos, hero.pos).setY(0);
        const d = want.length() - foe.radius;
        want.normalize();
        if (danger && t > ready && turn % 3) { want.set(want.z, 0, -want.x); hero.vel.copy(want).multiplyScalar(3); turn++; ready = t + 0.9; return [want, 'roll']; }
        if (danger && t > ready) turn++;
        if (d < 1.9) {
          const face = Math.atan2(want.x, want.z) - hero.heading, facing = Math.abs(Math.atan2(Math.sin(face), Math.cos(face))) < 0.7;
          if (facing && t > ready) { turn++; ready = t + 0.3; return [new V(), scene.fight && turn % 9 === 0 ? ['whirl', 'leap', 'wave'][(turn / 9) % 3] : 'attack']; }
          return [want.multiplyScalar(facing ? 0 : 0.3)];
        }
        return [want];
      }
      if (walk.length) {
        want.set(walk[0][0] - hero.pos.x, 0, walk[0][1] - hero.pos.z);
        stuck = hero.vel.length() < 0.5 ? stuck + 1 : 0;
        if (want.length() < 0.5 || stuck > 90 || t > late) { walk.shift(); stuck = 0; late = t + 6; }
        return [want.normalize()];
      }
      return [want];
    };
    const step = async () => {
      const now = ctx.currentTime;
      while (script.length && now >= script[0][0]) {
        const [, what, value] = script.shift();
        if (what === 'play') sounds.play(value);
        if (what === 'ability') { hero.forms.fill({ earned: 1e9 }); hero.forms.put(value); }
        if (what === 'act') hero.act(value);
        if (what === 'boss') { const b = fun.boss.now; b.health.current = Math.min(b.health.current, b.health.max * value); }
        if (what === 'elite') { enemies.clear(); for (const [dx, power] of [[-3, value], [3]]) { const e = enemies.spawn(power ? 'rustling' : 'scrapjaw', hero.pos.x + dx, hero.pos.z + 1, { level: 3, elite: !!power, power }, true); e.health.max = e.health.current = power === 'brimming' ? 500 : 900; e.rouse(0, true); } }
        if (what === 'loot') { const at = hero.pos.clone(); at.x -= 1.6; const l = combat.loot(hero.pos.clone().setY(1), at, value); drops.push([now + 1.6, l]); }
      }
      for (const [when, l] of drops) if (now >= when) l.take(hero.pos.clone().setY(1));
      while (drops.length && now >= drops[0][0]) drops.shift();
      ambience.update(t, fun.world.map.id, hero.pos, charge, away > 0, { ...fun.world.sky.weather, night: fun.world.sky.share('night') });
      if (away > 0) {
        if ((away -= 1 / FPS) <= 0) { await fun.travel('bellfrost'); enemies.clear(); charge = 0; walk.push(...scene.next.map(([x, z]) => [hero.pos.x - x, hero.pos.z + z])); }
        return;
      }
      if (now > still[0] && now < still[1]) return; // the world stands still behind a menu
      const dt = fight.pace(1 / FPS);
      t += dt;
      if (scene.next && fun.world.map.id === 'autumn') {
        const [x, z] = places.layout.TELEPORTER;
        charge = Math.min(1, Math.max(0, charge + (Math.hypot(hero.pos.x - x, hero.pos.z - z) < 1.7 ? dt / 1.5 : -dt * 2)));
        if (charge === 1) { away = 2.5; return; }
      }
      if (scene.unhurt && hero.health.ratio < 0.4) hero.health.heal(1e4);
      if (scene.hunt) { calm = enemies.all.some((e) => e.hunting && !e.gone) ? 0 : calm + dt; if (calm > 2) { calm = 0; next(); } }
      const [want, act] = decide();
      fun.fall.update(1 / FPS);
      fun.step(dt, t, [want.x, want.z], act);
      music.fight(enemies.heat); music.update(dt); action.update(dt, fun.world.map);
    };
    const drops = [];
    for (let i = 0; i < scene.seconds * FPS; i++) void ctx.suspend(i / FPS).then(async () => {
      try { await step(); if (i === 0 || (ambience.scene && !ambience.ready)) await until(() => ambience.ready); } catch (e) { console.error(e.stack); }
      await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); // lets promises and decoded files arrive
      void OfflineAudioContext.prototype.resume.call(ctx);
    });
    const sound = await ctx.startRendering(), n = sound.length, all = new Float32Array(n * 12);
    for (let c = 0; c < 12; c++) { const d = sound.getChannelData(c); for (let i = 0; i < n; i++) all[i * 12 + c] = d[i]; }
    Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([all])), download: `${name}.f32` }).click();
    return log;
  }, { scene, name, watch: (flags.watch ?? 'warn.').split(',') });
  await (await got).saveAs(`${out}/${name}.f32`);
  writeFileSync(`${out}/${name}.json`, JSON.stringify(log));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '12', '-i', `${out}/${name}.f32`, '-af', 'pan=stereo|c0=c0|c1=c1', `${out}/${name}.wav`]);
  console.log(`${name}: ${scene.seconds} s, ${log.filter((l) => l.played).length} sounds, ${log.filter((l) => l.watched).length} of them watched, at most ${Math.max(0, ...log.map((l) => l.busy))} at once`);
  await page.close();
};
await Promise.all([0, 1, 2].map(async () => { while (queue.length) await record(queue.shift()); }));
await browser.close();
await server.close();
