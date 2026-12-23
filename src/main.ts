import * as THREE from 'three';
import { DIFFICULTY } from './game/difficulty';
import { Pipeline } from './render/pipeline';
import { U } from './render/material';
import { CHOICES } from './render/governor';
import { LightRig } from './render/lightrig';
import { Quality } from './render/quality';
import { SunShadow } from './render/shadow';
import { openHouse, send } from './render/usher';
import { after, FIRST, MAPS, ROUTE } from './maps';
import type { MapDef } from './maps/map';
import { loadAssets, prefetch, spare } from './world/assets';
import { Press } from './world/squeeze';
import { hurry, letGo, refine, survive } from './world/refine';
import * as layout from './world/layout';
import { TELEPORTER } from './world/layout';
import { WayOn } from './world/way';
import { World } from './world/world';
import { CombatFx } from './world/combatfx';
import { Enemies } from './enemies/enemies';
import { WorldEvents } from './events/events';
import { quiet } from './events/quiet';
import { Telegraphs } from './world/telegraph';
import { showBench } from './dev/bench';
import { FxPreview } from './dev/fxpreview';
import { Life } from './villagers/life';
import { PEOPLE } from './villagers/people';
import { GESTURES } from './villagers/poses';
import { Villager } from './villagers/villager';
import { stills } from './dev/stills';
import { ActionSounds, propSounds } from './audio/action';
import { menuSounds } from './audio/menu';
import { Ambience } from './audio/ambience';
import { mixer } from './audio/mixer';
import { sounds } from './audio/sounds';
import { Music } from './audio/music';
import { carries } from './classes/classes';
import { eager } from './classes/who';
import { Combat } from './game/combat';
import { setupLoot } from './loot';
import { BossFights, freedAt, freedOf } from './boss';
import { bossEvents, type BossEvent } from './boss/events';
import { scoreBoss } from './boss/score';
import { soundBoss } from './boss/sounds';
import { type Find, Props } from './props/props';
import { read, takeTurn, write } from './game/save';
import { pagesFound } from './lore/found';
import { found } from './props/found';
import { type Encounter } from './enemies/enemies';
import { roam } from './enemies/roam';
import { TOTAL, worth } from './game/levels';
import { levels, walk, WALKS } from './game/walk';
import { clock, reached, rememberClock } from './game/clock';
import { Eye } from './game/eye';
import { Explored } from './game/explored';
import { Fall } from './game/fall';
import * as journey from './game/journey';
import { atlas, loadAtlas, mapOpen } from './ui/atlas';
import { visited } from './ui/caption';
import { Chart } from './ui/chart';
import { onSetting, set, settings } from './game/settings';
import { Hero } from './hero/hero';
import { remember } from './hero/forms';
import type { Move } from './hero/moves';
import { buttons, keys } from './input/bindings';
import { Desktop } from './input/desktop';
import { GamepadSource } from './input/gamepad';
import { type Action, Input } from './input/input';
import { AbilityScreen } from './ui/abilities';
import { setupPet } from './pet';
import { PetFigure } from './pet/figure';
import { toggleBook } from './ui/book';
import { quest } from './quests/quest';
import { Practice } from './practice';
import { Look } from './loot/look';
import { setupParty } from './party';
import { Quests } from './quests/quests';
import * as villages from './quests/villages';
import { Caption } from './ui/caption';
import { HelpLine } from './ui/helpline';
import { Hud, slots } from './ui/hud';
import { Tracker } from './ui/tracker';
import * as loading from './ui/loading';
import { pauseMenu } from './ui/pause';
import { elsewhere } from './ui/elsewhere';
import { back, busy, onMenuKey, onScreens, paused } from './ui/screens';
import { type Script, Stage } from './scenes/stage';
import { afterwards, ending, type GreatLamp } from './scenes/ending';
import { FREED } from './boss/snuffer/tuning';
import { example } from './scenes/example';
import { opening } from './scenes/opening';
import { fetchHearth, forgetHearth } from './scenes/hearth';
import { seen } from './scenes/seen';
import { social } from './social/social';
import { Title } from './ui/title';
import { tameWindow } from './ui/window';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const query = new URLSearchParams(location.search);
const previewFx = query.has('fx') || import.meta.env.VITE_FX === '1'; // practice targets for combat effects
const still = query.has('still'); // frames are requested one at a time by tools/shots.mjs

const keep = !previewFx && !still; // practice never touches saved progress

const renderer = (() => {
  try {
    return new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  } catch (e) {
    loading.fail('This browser could not start 3D graphics (WebGL 2). Try an up to date Chrome, Edge, Firefox or Safari with hardware acceleration on.');
    throw e;
  }
})();
survive(renderer);
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade pass encodes to sRGB itself
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(27, 1, 4, 240);
const pipe = new Pipeline(renderer, 4);

const light = new LightRig(renderer, scene), { sun } = light;
const shadow = new SunShadow(renderer, sun, 4096), quality = new Quality(renderer, camera, pipe, shadow);
openHouse(renderer, scene, camera);
const eye = new Eye(camera, shadow);

async function start() {
  if (keep) takeTurn(elsewhere); // before anything reads its progress
  else pagesFound.forget();
  const fx = new THREE.Scene();
  let world = await World.load(MAPS[query.get('map') ?? ''] ?? FIRST, pipe);
  const enter = () => { light.reflect(world.map); scene.add(world.solid); fx.add(world.glow); };
  enter();
  canvas.addEventListener('webglcontextrestored', () => light.reflect(world.map)); // baked on the graphics card, so it goes when the card is taken away
  const beginning = still ? undefined : world.map.spawn; // pictures and tests want every enemy at once
  void Enemies.fetch(beginning ? Enemies.close(world.map.encounters, beginning) : world.map.encounters).catch(() => {}); // download alongside the rest; a failure shows up in enemies.enter
  if (still || query.has('debug')) Object.assign(window, { places: { MAPS, layout, sun, get world() { return world; } } }); // tools/check.mjs walks the maps through this
  const A = await loadAssets(world.map.skin), combat = new CombatFx(pipe, fx), warnings = new Telegraphs(pipe, fx), fight = new Combat(combat), hero = new Hero(A, pipe, fight), { spawn } = world.map;
  hero.place(spawn.x, spawn.z, spawn.heading);
  scene.add(hero.root);
  const hud = new Hud(hero, slots(hero.forms.list), document.querySelector('#hint')!), caption = new Caption();
  if (!still && !previewFx) { remember(hero.forms); rememberClock(); hero.forms.watch((up) => { if (up) reached(hero.forms.level); }); }
  const practice = new Practice({ A, pipe, scene, fx, camera, eye, hero, world: () => world, shine: () => light.shine(world.sky.live), company: (on) => { enemies.show(on); quests?.show(on); pet.show(on); },
    dress: (h) => { new Look(A, h.outfit).wear(loot.gear.worn); h.wield(loot.gear.worn.blade?.kind); } });
  const carry = () => carries(hero.forms.list);
  carry();
  hero.forms.watch(carry);
  const abilities = new AbilityScreen(hero.forms, practice);
  fight.on('death', ({ target }) => {
    const chief = target === boss.now;
    if (target.side === 'enemy' && (chief || !(target as { noLoot?: boolean }).noLoot)) hero.forms.learn(worth(target.health.worth, chief, walk.times(place()).health)); // helpers someone called bring nothing
  });
  let home = spawn; // where the hero comes back after falling
  const fall = new Fall(fight, hero, () => {
    hero.place(home.x, home.z, home.heading);
    hero.lie();
    input.reset(); armed = false;
    eye.jump(hero.pos.x, hero.pos.z);
  });
  fx.add(hero.effects);

  quality.hold(CHOICES.high); // the test viewpoints always show the best
  if (keep) walk.keep(); else walk.reset();
  const place = () => ROUTE.indexOf(world.map), tier = () => levels(walk.now, place()); // levels this map adds
  /** The fights of a map: those planned for it, and on later walks packs that are somewhere else each time. */
  const fights = (m: MapDef): Encounter[] => {
    const plans = m.encounters ?? [], at = freedAt(m.id);
    return [...plans, ...roam(plans, walk.now, m.arrive, [m.way, m.gate, at].filter((p) => !!p))];
  };
  const find = (f: Find) => { loot.loot.drop(f.to, { level: 1 + tier(), chance: f.chance, best: f.best, from: f.from, exact: true }); }; // what breakables and chests let go
  if (keep) { const ids = read('found'); if (Array.isArray(ids)) found.fill(ids.filter((id) => typeof id === 'string')); found.keep = (all) => write('found', all); }
  const furnish = async () => (world.map.props ? new Props(world.map.props, world.map.id, await loadAssets(world.map.skin), pipe, world.solid, world.glow, fight, combat, find, (best) => loot.loot.owe(best.map((b) => ({ best: b, level: 1 + tier() }))), (what, at, more) => { propSounds(what, at, more); if (what === 'open') pet.chest(`${world.map.id}/${at.x.toFixed()},${at.z.toFixed()}@${walk.now}`, at); }) : null);
  let props = await furnish();
  combat.visit(world.map.id);
  const enemies = new Enemies(pipe, scene, fx, hero, fight, combat, warnings, camera);
  if (still) enemies.luck = () => 1;
  enemies.onBeaten = ({ opens }) => { if (opens) props?.unseal(opens); };
  if (!previewFx) await enemies.enter(fights(world.map), tier(), beginning);
  const boss = new BossFights({
    A, pipe, scene, glow: fx, hero, fight, fx: combat, warnings,
    times: () => walk.times(place()),
    // the first rare one belongs to the map's set
    owe: (rarities, level) => loot.loot.owe(rarities.map((rarity, i) => ({ rarity, level: level + walk.times(place()).levels, piece: i === rarities.indexOf('rare') }))),
    opened: (id) => props?.unseal(id),
    perform: (id, script) => !still && stage.once(id, script),
  });
  // --- the ending: it follows the last fight, and waits by the great lamp for a player who left before it
  let lamp: GreatLamp | null = null, owed = false;
  const openLamp = async () => { lamp = await boss.finale(); };
  let ways: WayOn[] = [];
  const openGate = () => { const { gate: g } = world.map; if (g) ways.push(new WayOn(world, pipe, { x: g.x, z: g.z, gate: g.heading })); };
  const meet = () => {
    boss.enter(world.map.id);
    ways = world.map.way ? [new WayOn(world, pipe, world.map.way)] : [];
    if (found.has(freedOf(world.map.id))) openGate();
    const here = world, last = world.map.id === 'glasswood';
    owed = last && found.has(FREED) && !seen.has('ending');
    if (last && found.has(FREED) && seen.has('ending')) void openLamp().then(() => { if (here === world) afterwards({ A, world, pipe }, lamp); });
  };
  if (!previewFx) meet();

  // --- input: every device reports to `input`, and the game reads from it
  const input = new Input();
  const gamepad = new GamepadSource(input);
  gamepad.rumble.listen(fight);
  input.add(gamepad);
  input.add(new Desktop(input, canvas, camera, fight.fighters));
  const stage = new Stage(() => ({ world, hero, A, pipe, scene, fx, company: (e, f) => { enemies.show(e); quests?.show(f); pet.show(f); }, people: () => quests?.folk ?? [] }));
  stage.bystanders.push((on) => { enemies.blind = on; if (!on) pipe.lens.rest(); });
  onScreens(() => { input.paused = busy() || stage.on; });
  stage.changed = () => { input.paused = busy() || stage.on; };
  stage.jumped = () => { eye.intro = null; eye.focus.set(hero.pos.x, 0.8, hero.pos.z); };
  input.on('pause', back);
  tameWindow();
  input.on('forms', () => abilities.toggle());
  input.on('book', toggleBook);
  const help = new HelpLine(input);
  hero.meetings.first = ({ name, does }) => help.say(`<b>${name}</b> &nbsp;${does}`);
  if (!still && !previewFx) hero.meetings.remember();
  fight.on('act', ({ hero: h, move }) => { if (h === hero && move === 'roll') help.did('dodge'); });
  fight.on('swing', () => help.did('attack'));
  const loot = setupLoot({ A, pipe, scene, glow: fx, camera, fight, combat, hero, input, help, keep }), { screen } = loot;
  const preview = previewFx ? new FxPreview(A, scene, combat, fight, hero, loot.loot) : null;
  // attacks go where the device points; left alone, the hero picks what is in front. A dodge goes the way he is walking
  const strike = (m: Move | 'attack') => {
    const at = input.spot(m === 'attack' ? m : undefined), way = input.aim;
    if (at) hero.act(m, Math.atan2(at.x - hero.pos.x, at.z - hero.pos.z), Math.hypot(at.x - hero.pos.x, at.z - hero.pos.z));
    else hero.act(m, way ? Math.atan2(way.x, way.z) : undefined);
  };
  input.on('attack', () => strike('attack'));
  input.on('dodge', () => hero.act('roll'));
  fight.on('swing', ({ at }) => world.wildlife.startle(at.x, at.z, 7)); // no bird sits through a fight
  const SKILLS = hero.forms.list.flatMap((a, i) => (a.role === 'dodge' ? [] : [[`skill${i + 1}` as Action, () => hero.forms.list[i].move] as const])); // a key can change its ability
  for (const [slot, move] of SKILLS) input.on(slot, () => strike(move()));
  hud.follow(input);
  const quests = preview ? null : new Quests(pipe, fx, hero, fight, combat, input, canvas, camera);
  world.village?.recall();
  if (quests) quests.talk.danger = () => enemies.heat > 0 || !!boss.now?.fighting;
  quests?.enter(world);
  social.begin({ hero, camera, view: canvas, input, talk: quests?.talk, keep });
  const together = setupParty({ hero, input, enemies, boss: () => boss.now, taken: () => !!quests?.talk.taken, keep, before: document.querySelector('#hint')! }), { party } = together;
  const events = new WorldEvents({ pipe, scene, glow: fx, hero, fight, warnings, enemies, boss, camera, world: () => world, folk: () => quests?.folk ?? [], embers: (n) => loot.gear.gain(n), warm: () => pipe.warm(scene, fx, camera), gift: (at, from, best) => { loot.loot.drop(at, { from, best, level: 1 + tier(), exact: true }); }, quiet: () => !!quests && quiet(), asked: query.get('event') });
  // the map of this land: the land itself from above, under mist where the hero has not been
  const explored = new Explored(keep);
  explored.enter(world.map);
  const chart = new Chart({ pipe, scene, fx, hero, explored, world: () => world, hush: (on) => enemies.show(!on), people: () => (quests?.folk ?? []).filter((f) => f.root.visible).map((f) => ({ name: f.def.name, x: f.pos.x, z: f.pos.z })) });
  input.on('map', () => { if (!travelling && !stage.on) chart.toggle(); });
  const fps = document.querySelector<HTMLElement>('#fps')!;
  addEventListener('keydown', (e) => {
    if (busy() || e.ctrlKey || e.metaKey || e.altKey) return; // keys belong to the open screen, or to the browser
    if (e.repeat || keys.use(e.code)) return; // a key the player chose does only that
    if (e.code === 'F3') { e.preventDefault(); fps.hidden = !fps.hidden; }
    if (!query.has('debug')) return;
    if (e.code === 'KeyU') world.sky.nextHour(); // to try the light and weather
    if (e.code === 'KeyY') world.sky.nextWeather();
    if (e.code === 'KeyO') events.begin();
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); eye.scroll(e.deltaY); }, { passive: false });
  const pet = setupPet({ pipe, scene, glow: fx, hero, fight, combat, loot: loot.loot, keep, lit: () => !!quests && journey.restored(quests.log, 'autumn'), say: (line) => caption.say(line), hint: (html) => help.say(html) });
  pet.enter(world.map.id);
  input.on('pet', () => pet.screen.toggle());
  const known = () => { screen.pet.hidden = !pet.larder.met; };
  known(); pet.larder.watch(known);
  screen.pet.onclick = () => { screen.toggle(false); pet.screen.toggle(true); };
  /** A screen at the side is open: the fight and the day wait, and the hero comes close. */
  const beside = () => (pet.screen.open ? pet.screen : screen);
  const follow = (dt: number) => { eye.partner = quests?.talk.close?.pos ?? null; eye.follow(dt, hero, boss.lean(), beside(), events.view); };
  let ticked = 0, waited = 0; // seconds the fight stood still behind the gear screen, so that its own clock never jumps
  const tick = (t: number) => {
    const dt = THREE.MathUtils.clamp(t - ticked, 0, 0.05);
    ticked = t;
    preview?.update(dt, t);
    if (beside().open) waited += dt; else boss.update(dt, t - waited);
    props?.update(dt, t, hero);
    combat.update(dt, t);
    warnings.update(t - waited);
    eye.kick.copy(combat.kick);
    U.uTime.value = t;
    U.uHero.value.copy(hero.pos);
    quests?.update(dt, t);
    if (stage.on) { stage.update(dt, t); eye.intro = stage.view(); }
    world.update(dt, t, hero.pos);
    U.uEmber.value.multiplyScalar(hero.worn.light);
    explored.see(hero.pos.x, hero.pos.z, dt);
    pipe.mist.update(dt, hero.pos, enemies.all, !!boss.now?.fighting);
    light.shine(world.sky.live);
    eye.aim();
    pipe.lens.soft = eye.soft; pipe.lens.sharp = eye.sharp;
    quests?.talk.update(dt);
    social.update(dt, stage.on || paused() || !!eye.intro || 'talking' in document.documentElement.dataset);
    quality.clock.start();
    quests?.talk.paint(renderer, scene);
    pipe.render(scene, fx, camera, eye.look);
    quality.clock.stop();
  };

  // --- travel: stand on the teleporter until it fires, then step off it somewhere else
  const sign = document.querySelector<HTMLElement>('#sign')!;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let armed = true, travelling = false; // armed: the hero has been off the pad since the last jump
  const travel = async (next: MapDef) => {
    await Promise.all([loadAssets(next.skin), Enemies.fetch(next.encounters)]); // download before letting go of the old map, so a lost connection leaves it standing
    loot.leave();
    pet.leave();
    events.leave();
    props?.dispose();
    combat.clear();
    warnings.clear();
    quests?.leave();
    enemies.clear();
    world.dispose();
    world = await World.load(next, pipe);
    enter();
    combat.visit(next.id);
    loot.loot.here = next.id;
    pet.enter(next.id);
    props = await furnish();
    await enemies.enter(fights(next), tier());
    quests?.enter(world);
    meet();
    letGo([scene, fx], (kit) => ['weapons', 'wear'].includes(kit) || kit.startsWith('worn/')); // what the hero may put on at any moment stays
    spare(next.skin);
    if (!still) await hurry(Promise.race([refine(), wait(2500)])); // sharpen what this map brought while the veil is down
    await pipe.warm(scene, fx, camera);
    hero.place(next.arrive.x, next.arrive.z, next.arrive.heading);
    home = next.arrive;
    explored.enter(next);
    input.reset(); armed = false;
    eye.jump(hero.pos.x, hero.pos.z);
    if (!still) void prefetch(after(next).skin);
  };
  const tracker = new Tracker();
  journey.arrive(FIRST.id); // the road starts there, whatever map the address asked for
  loot.loot.here = world.map.id;
  journey.arrive(world.map.id);
  for (const m of ROUTE) if (visited(m.name)) journey.arrive(m.id); // places seen before the game kept this list
  const jump = async (next: MapDef) => {
    travelling = true;
    sign.style.opacity = '0';
    loading.lower(next.loading);
    try {
      await wait(450); // the veil closes first
      await travel(next);
      journey.arrive(next.id, true);
      sign.textContent = walk.now > 1 ? `${next.name}, walk ${walk.now}` : next.name;
      caption.arrive(next.name);
      sign.style.opacity = '1';
      setTimeout(() => { sign.style.opacity = '0'; }, 3200);
    } catch (e) {
      console.warn('Travel failed', e);
      sign.textContent = 'The way is closed. Check your connection, then step on again.';
      sign.style.opacity = '1';
      armed = false;
    }
    world.charge = 0;
    travelling = false;
    loading.lift();
    void send([scene, fx]); // what stands further on, before the hero gets there
  };
  /** The furthest walk open: one more than the last boss was freed on. */
  const furthest = () => { let n = 1; while (n < WALKS && found.has(FREED, n)) n++; return n; };
  /** Opens the travel map with the next place already picked. Every portal does the same, and none is ever locked. */
  const consult = () => {
    const last = after(world.map) === FIRST, open = furthest();
    atlas({
      route: ROUTE, here: world.map.id, been: journey.been, ahead: journey.ahead(ROUTE), next: last ? undefined : after(world.map).id,
      restored: (id) => !!quests && journey.restored(quests.log, id), go: (id, n) => { if (n) walk.start(n); void jump(MAPS[id]); },
      walks: open > 1 ? { now: walk.now, open, all: WALKS, level: (n) => 1 + levels(n, 0), offer: last && found.has(FREED) && walk.now < open ? walk.now + 1 : walk.now } : undefined,
    });
  };
  bossEvents.addEventListener('end', (e) => {
    if ((e as BossEvent).detail.boss === 'snuffer' && walk.now < WALKS) caption.say(walk.now === 1 ? 'The road can be walked again now. It will be harder, and it will give more. Any portal leads there.' : `Walk ${walk.now + 1} of ${WALKS} lies open. Any portal leads there.`);
  });
  bossEvents.addEventListener('end', (e) => { if (freedOf(world.map.id) === `boss/${(e as BossEvent).detail.boss}`) openGate(); });
  const portal = (dt: number) => {
    if (preview) return;
    for (const w of ways) if (w.update(dt, hero.pos, !hero.down, busy(), boss.now?.fighting)) consult();
    const d = Math.hypot(hero.pos.x - TELEPORTER[0], hero.pos.z - TELEPORTER[1]), on = armed && d < 1.7 && !hero.down;
    if (d > 3) { if (!armed) sign.style.opacity = '0'; armed = true; }
    if (on && world.charge === 0) loadAtlas();
    world.charge = THREE.MathUtils.clamp(world.charge + (on ? dt / 0.9 : -dt * 2), 0, 1);
    if (world.charge < 1 || busy()) return;
    armed = false; // whoever stays has to step off before the map opens again
    consult();
  };

  soundBoss(() => boss.place);
  if (still) {
    if (!query.has('soft')) await refine(); // ?soft shows the first seconds of a visit, before full textures arrive
    Object.assign(window, {
      fun: {
        // For the tools. One name to a line, in order: a shared line clashes in every merge
        abilities,
        clock,
        climb: { levels, TOTAL },
        fights: () => fights(world.map),
        boss,
        difficulty: DIFFICULTY,
        buttons,
        camera,
        chart,
        combat,
        enemies,
        events,
        explored,
        fall,
        fetchHearth,
        fight,
        found,
        help,
        hero,
        hud,
        input,
        keys,
        loot,
        Ambience,
        mixer,
        openLamp,
        pet,
        PetFigure,
        pagesFound,
        party,
        together,
        pipe,
        Press,
        preview,
        quality,
        quest,
        quests,
        renderer,
        scene,
        scenes: { opening, ending: ending(() => lamp), example } as Record<string, Script>,
        scoreBoss,
        set,
        settings,
        social,
        sounds,
        stage,
        sun,
        THREE,
        tick,
        tier,
        tracker,
        U,
        villagers: { Villager, PEOPLE, Life, GESTURES },
        villages,
        walk,
        warnings,
        practice,
        get props() { return props; },
        get ways() { return ways; },
        get world() { return world; },
        travel: (id: string) => travel(MAPS[id]).then(refine),
        atlas,
        ...stills({
          renderer, eye, hero, tick,
          advance(dt, t, want) {
            social.move(dt);
            hero.update(dt, t, stage.steer ?? preview?.steer(want) ?? want);
            enemies.update(dt, t);
            loot.update(dt, t);
            pet.update(dt, t, !(enemies.heat > 0 || boss.now?.fighting), world.sky.share('night'));
            together.update(dt);
            follow(dt);
            events.update(dt, false);
            world.sky.advance(dt);
          },
        }),
      },
    });
    loading.remove(); sign.remove(); document.querySelector('#hint')!.remove();
    document.documentElement.dataset.ready = '1';
    return;
  }

  mixer.listen();
  if (query.has('bench')) {
    await pipe.warm(scene, fx, camera);
    await refine();
    loading.lift();
    const { spawn: s, lamps } = world.map, spots = [s, ...[0, 1, 2].map((i) => lamps[Math.floor((i * lamps.length) / 3)]).filter(Boolean).map(([x, z]) => ({ x, z }))];
    await showBench({ renderer, quality, map: world.map.id, spots, draw(spot, n) { eye.focus.set(spot.x + Math.sin(n * 0.02) * 2, 0.8, spot.z); eye.zoom = 1.1; tick(5 + n / 60); } });
    eye.zoom = 1;
  }
  quality.follow();
  menuSounds();
  const action = new ActionSounds(hero, fight);
  const music = new Music();
  music.visit(world.map.id, world.village?.lit === false); // before the first sound, so another map's music isn't fetched for nothing
  scoreBoss(music);
  music.follow(fight);
  let ambience: Ambience | null = null;
  mixer.onReady((ctx) => { ambience = new Ambience(ctx, mixer.out('ambience')); });
  gamepad.onPress = () => { mixer.wake(); stage.nudge(); };
  if (query.has('debug')) Object.assign(window, { fun: { // one name to a line here too
    action,
    boss,
    bossEvents,
    clock,
    combat,
    enemies,
    events,
    fall,
    fight,
    fights: () => fights(world.map),
    hero,
    input,
    loot,
    mixer,
    music,
    pet,
    party,
    quests,
    social,
    sounds,
    stage,
    THREE,
    walk,
    warnings,
    get props() { return props; },
    get ways() { return ways; },
    get world() { return world; },
    get map() { return world.map.id; },
  } });
  eye.jump(hero.pos.x, hero.pos.z);
  hero.pos.y = Hero.floor(hero.pos.x, hero.pos.z);
  if (preview) help.say('Plays by itself. Take over any time: WASD to walk, click to attack, 5 drops one of each rarity.');
  // --- story scenes
  let title: Title | null = null;
  const playEnding = async (remember = true) => {
    owed = false;
    music.prepare('ending');
    await Promise.all([openLamp(), stage.close()]);
    await music.scene('ending'); // so the first step falls on the first beat
    await stage.play(ending(() => lamp));
    if (remember) seen.add('ending');
    void music.scene(null);
  };
  const playOpening = async () => {
    void stage.close();
    await Promise.race([fetchHearth().catch(() => {}), new Promise((r) => setTimeout(r, 6000))]); // on a very slow line the scene goes on without the village
    await stage.play(opening);
    forgetHearth();
  };
  const ofSnuffer = (e: Event) => (e as BossEvent).detail.boss === 'snuffer';
  bossEvents.addEventListener('calm', (e) => { if (ofSnuffer(e)) music.prepare('ending'); });
  bossEvents.addEventListener('end', (e) => { if (ofSnuffer(e) && !seen.has('ending')) void playEnding(); });
  let begun = false;
  /** Runs once the player has control. Anything that greets a new game belongs here, not at load time. */
  const begin = () => {
    loot.loot.resume();
    onMenuKey(() => { if (stage.on) stage.nudge(); else if (!travelling) pauseMenu(input, () => abilities.open(), () => chart.open()); });
    if (query.get('scene') === 'ending') void playEnding(false); // with ?map=glasswood, to see it without the fight
    else if (query.get('scene') === 'example') void quests?.everyone().then(() => stage.play(example));
    else if (title && !seen.has('opening')) { seen.add('opening'); void playOpening(); }
    begun = true;
  };
  // `?map=`, `?play` and the effects preview go straight in
  if (preview || query.has('map') || query.has('play')) begin();
  else {
    title = new Title(begin, input);
    if (!seen.has('opening')) void fetchHearth().catch(() => {}); // while the player reads the title
    if (eager()) setTimeout(() => title?.leave()); // the hero was just chosen, so nothing is left to ask
    hero.place(Title.hero.x, Title.hero.z, Title.hero.heading);
    eye.jump(hero.pos.x, hero.pos.z);
  }
  let last = performance.now(), t = 5, acc = 0, frames = 0, drawn = 0;
  // both empty the picture, so a paused game draws it again at once
  onSetting('quality', () => { drawn = 0; });
  addEventListener('resize', () => { drawn = 0; });
  const loop = (now: number) => {
    const raw = (now - last) / 1000;
    const dt = fight.pace(Math.min(0.05, raw)); // game time, which blows hold back for an instant
    last = now;
    requestAnimationFrame(loop);
    music.visit(world.map.id, world.village?.lit === false);
    ambience?.update(t, world.map.id, hero.pos, world.charge, travelling, { ...world.sky.weather, night: world.sky.share('night') });
    if (travelling) { quality.pause(); return; }
    if (practice.on) { quality.pause(); input.update(hero.pos); practice.frame(raw); return; }
    if (chart.on) { quality.pause(); input.update(hero.pos); chart.draw(now); return; }
    if (paused()) { quality.pause(); input.update(hero.pos); if (now - drawn > 250 && !mapOpen()) { drawn = now; tick(t); } return; } // the picture stands still, but still follows a resized window
    fall.update(Math.min(0.05, raw));
    t += dt;
    if (!title) clock.seconds += Math.min(0.25, raw); // time in the world, for the pace of levels
    const held = beside().open ? 0 : dt; // the fight and the day wait while a screen at the side is open
    portal(held);
    if (owed && !stage.on && !busy() && Math.hypot(hero.pos.x + 50, hero.pos.z + 3) < 7) void playEnding();
    input.update(hero.pos);
    if (input.isHeld('attack', 260)) strike('attack');
    for (const [slot, on] of SKILLS) { const move = on(); if (input.isHeld(slot, 260) && hero.ready(move) && hero.affords(move)) strike(move); }
    social.move(dt);
    hero.update(dt, t, stage.steer ?? preview?.steer(input.move) ?? input.move, input.aim ? Math.atan2(input.aim.x, input.aim.z) : undefined);
    const balm = world.map.balm?.(hero.pos.x, hero.pos.z);
    if (balm && !hero.down) hero.health.heal(hero.health.max * balm * held);
    stage.catchUp(music.sceneTime, t, (step) => hero.update(step, t, stage.steer ?? input.move));
    if (!busy()) enemies.update(held, t - waited); // nobody attacks a hero who cannot answer: not on the title screen, and in a scene they are blind
    music.fight(enemies.heat);
    music.update(dt);
    loot.update(held, t);
    pet.update(dt, t, !(enemies.heat > 0 || boss.now?.fighting), world.sky.share('night'));
    together.update(held);
    hud.update(dt, t);
    action.update(dt, world.map);
    tracker.update(begun && !busy() && !stage.on ? dt : 0, quests?.goal ?? null, enemies.heat > 0 || !!boss.now?.fighting);
    if (!stage.on) {
      caption.find(world.map.hidden, hero.pos.x, hero.pos.z);
      caption.update(dt);
    }
    if (begun && !busy() && !stage.on) help.update(dt, enemies.heat > 0, warnings.near(hero.pos, 8));
    follow(dt);
    if (title) {
      const view = title.update(Math.min(0.1, raw), t);
      eye.intro = title.share > 0 ? { view, share: title.share } : null;
      if (!eye.intro) title = null;
    }
    events.update(held, begun && !busy(), stage.on);
    world.sky.advance(held);
    quality.frame(raw * 1000); // before drawing: a new picture size empties the canvas
    tick(t);
    acc += raw; frames++;
    if (acc > 0.75) {
      const f = frames / acc;
      fps.textContent = `${f.toFixed(0)} fps\n${canvas.width}×${canvas.height}\n${quality.label}${quality.card ? `\ncard ${quality.card.toFixed(1)} ms` : ''}`;
      acc = frames = 0;
    }
  };
  await pipe.warm(scene, fx, camera);
  if (!preview) caption.arrive(world.map.name);
  requestAnimationFrame((n) => { last = n; loop(n); loading.lift(); quality.settling(true); void enemies.follow().then(async (more) => { if (more) await pipe.warm(scene, fx, camera); }); void refine().finally(() => quality.settling(false)).then(() => { void send([scene, fx]); void loadAtlas(); return prefetch(after(world.map).skin); }); });
}

start().catch((e) => {
  console.error(e);
  loading.fail('The world could not load. Check your connection, then reload the page.');
});
