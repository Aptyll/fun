import * as THREE from 'three';
import { DIFFICULTY } from './game/difficulty';
import { Pipeline } from './render/pipeline';
import { U } from './render/material';
import { CHOICES } from './render/governor';
import { LightRig } from './render/lightrig';
import { Limelight, type Drama } from './sky/limelight';
import { Quality } from './render/quality';
import { SunShadow } from './render/shadow';
import { openHouse, send } from './render/usher';
import { leadsTo } from './quests/goals';
import { after, depth, FIRST, MAPS, ROUTE } from './maps';
import type { MapDef } from './maps/map';
import { answers } from './world/answers';
import { loadAssets, prefetch, spare } from './world/assets';
import { Press } from './world/squeeze';
import { hurry, letGo, refine, survive } from './world/refine';
import * as layout from './world/layout';
import { World } from './world/world';
import { CombatFx } from './world/combatfx';
import { Enemies } from './enemies/enemies';
import { WorldEvents } from './events/events';
import { quiet } from './events/quiet';
import { Telegraphs } from './world/telegraph';
import { showBench } from './dev/bench';
import { FxPreview } from './dev/fxpreview';
import { folkOf, HearthwickFolk } from './villagers/hearthwick';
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
import { CLASSES, carries } from './classes/classes';
import { eager } from './classes/who';
import { Combat } from './game/combat';
import { setupLoot } from './loot';
import { BossFights, freedAt } from './boss';
import { bossEvents } from './boss/events';
import { scoreBoss } from './boss/score';
import { soundBoss } from './boss/sounds';
import { type Find, Props } from './props/props';
import { read, takeTurn, write } from './game/save';
import { pagesFound } from './lore/found';
import { found } from './props/found';
import { Ahead } from './game/ahead';
import { patience } from './boss/patience';
import { Walker } from './game/crossing';
import { type Encounter } from './enemies/enemies';
import { roam } from './enemies/roam';
import { TOTAL, worth } from './game/levels';
import { levels, walk } from './game/walk';
import { clock, reached, rememberClock } from './game/clock';
import { Eye } from './game/eye';
import { Explored } from './game/explored';
import { Fall } from './game/fall';
import { Portals } from './game/portals';
import { atlas, loadAtlas, mapOpen } from './ui/atlas';
import * as between from './ui/between';
import { VISTAS } from './ui/vista';
import { Chart } from './ui/chart';
import { onSetting, set, settings } from './game/settings';
import { Hero } from './hero/hero';
import { remember } from './hero/forms';
import type { Move } from './hero/moves';
import { buttons, keys } from './input/bindings';
import { Desktop } from './input/desktop';
import { GamepadSource } from './input/gamepad';
import { type Action, Input } from './input/input';
import { Adventurers } from './adventurers';
import { AbilityScreen } from './ui/abilities';
import { setupPet } from './pet';
import { PetFigure } from './pet/figure';
import { toggleBook } from './ui/book';
import { quest } from './quests/quest';
import { Practice } from './practice';
import { Look } from './loot/look';
import { setupParty } from './party';
import { lampsCarried, Quests } from './quests/quests';
import * as villages from './quests/villages';
import { Caption } from './ui/caption';
import { HelpLine } from './ui/helpline';
import { Hud, slots } from './ui/hud';
import { Tracker } from './ui/tracker';
import * as loading from './ui/loading';
import * as mist from './ui/mist';
import { pauseMenu } from './ui/pause';
import { elsewhere } from './ui/elsewhere';
import { back, busy, onMenuKey, onScreens, paused } from './ui/screens';
import { type Script, Stage } from './scenes/stage';
import { ending } from './scenes/ending';
import { example } from './scenes/example';
import { opening } from './scenes/opening';
import { fetchHearth } from './scenes/hearth';
import { homecoming } from './scenes/homecoming';
import { Storyline } from './scenes/storyline';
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
  const first = MAPS[query.get('map') ?? ''] ?? FIRST;
  if (!still) loading.begin(first);
  let world = await World.load(first, pipe);
  const enter = () => { light.reflect(world.map); scene.add(world.solid); fx.add(world.glow); };
  enter();
  canvas.addEventListener('webglcontextrestored', () => light.reflect(world.map)); // baked on the graphics card, so it goes when the card is taken away
  const beginning = still ? undefined : world.map.spawn; // pictures and tests want every enemy at once
  void Enemies.fetch(beginning ? Enemies.close(world.map.encounters, beginning) : world.map.encounters).catch(() => {}); // download alongside the rest; a failure shows up in enemies.enter
  if (still || query.has('debug')) Object.assign(window, { places: { MAPS, ROUTE, depth, layout, sun, get world() { return world; } } }); // tools/check.mjs walks the maps through this
  const A = await loadAssets(world.map.skin), combat = new CombatFx(pipe, fx), warnings = new Telegraphs(pipe, fx), fight = new Combat(combat), hero = new Hero(A, pipe, fight), { spawn } = world.map;
  hero.place(spawn.x, spawn.z, spawn.heading);
  scene.add(hero.root);
  const hud = new Hud(hero, slots(hero.forms.list), document.querySelector('#hint')!), caption = new Caption();
  if (!still && !previewFx) { remember(hero.forms); rememberClock(); hero.forms.watch((up) => { if (up) reached(hero.forms.level); }); }
  const practice = new Practice({ A, pipe, scene, fx, camera, eye, hero, world: () => world, shine: () => light.shine(world.sky.live), company: (on) => { enemies.show(on); quests?.show(on); adventurers.show(on); pet.show(on); },
    dress: (h) => { new Look(A, h.outfit).wear(loot.gear.worn); h.wield(loot.gear.worn.blade?.kind); } });
  const carry = () => carries(hero.forms.list);
  carry();
  hero.forms.watch(carry);
  const abilities = new AbilityScreen(hero.forms, practice);
  fight.on('death', ({ target }) => {
    const chief = target === boss.now;
    if (target.side === 'enemy' && (chief || !(target as { noLoot?: boolean }).noLoot)) hero.forms.learn(worth(target.health.worth, chief, walk.times(place()).health)); // helpers someone called bring nothing
  });
  const fall = new Fall(fight, hero, eye, () => portals.carry());
  fx.add(hero.effects);

  quality.hold(CHOICES.high); // the test viewpoints always show the best
  if (keep) walk.keep(); else walk.reset();
  const place = () => depth(world.map), tier = () => levels(walk.now, place()); // levels this map adds
  /** The fights of a map: those planned for it, and on later walks packs that are somewhere else each time. */
  const fights = (m: MapDef): Encounter[] => {
    const plans = m.encounters ?? [], at = freedAt(m.id);
    return [...plans, ...roam(plans, walk.now, m.arrive, [m.way, m.gate, at].filter((p) => !!p))];
  };
  const find = (f: Find) => { loot.loot.drop(f.to, { level: 1 + tier(), chance: f.chance, best: f.best, from: f.from, exact: true }); }; // what breakables and chests let go
  if (keep) { const ids = read('found'); if (Array.isArray(ids)) found.fill(ids.filter((id) => typeof id === 'string')); found.keep = (all) => write('found', all); }
  if (keep) { patience.fill(read('patience')); patience.keep = (all) => write('patience', all); }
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
  const music = new Music(), story = new Storyline({
    A, pipe, hero, boss, music,
    get world() { return world; },
    get stage() { return stage; },
  });
  const portals = new Portals({
    pipe, hero, eye, boss, caption,
    get world() { return world; },
    get quests() { return quests; },
    get input() { return input; },
    travel: (next, spot) => travel(next, spot),
    leaving: () => events.leave(),
    ashore: (from) => walker.ashore(from),
    lifted: () => void send([scene, fx]), // what stands further on, before the hero gets there
  });
  const meet = () => {
    boss.enter(world.map.id);
    portals.raise();
    story.arrive();
  };
  if (!previewFx) meet();

  // --- input: every device reports to `input`, and the game reads from it
  const input = new Input();
  const gamepad = new GamepadSource(input);
  gamepad.rumble.listen(fight);
  input.add(gamepad);
  input.add(new Desktop(input, canvas, camera, fight.fighters));
  const stage = new Stage(() => ({ world, hero, A, pipe, scene, fx, company: (e, f) => { enemies.show(e); quests?.show(f); adventurers.show(f); pet.show(f); }, people: () => quests?.folk ?? [] }));
  stage.bystanders.push((on) => { enemies.blind = on; quests?.guide(!on); if (!on) pipe.lens.rest(); });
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
  answers(fight, pipe, fx, () => world.map);
  const SKILLS = hero.forms.list.flatMap((a, i) => (a.role === 'dodge' ? [] : [[`skill${i + 1}` as Action, () => hero.forms.list[i].move] as const])); // a key can change its ability
  for (const [slot, move] of SKILLS) input.on(slot, () => strike(move()));
  hud.follow(input);
  const quests = preview ? null : new Quests(pipe, fx, hero, fight, combat, input, canvas, camera, { forge: () => screen.toggle(true), market: (name) => loot.counter.market(name), store: () => loot.counter.store(), gain: (n) => loot.gear.gain(n) });
  if (quests) quests.wake = () => { void story.light(); };
  world.village?.recall();
  if (quests) quests.talk.danger = () => enemies.heat > 0 || !!boss.now?.fighting;
  quests?.enter(world);
  social.begin({ hero, camera, view: canvas, input, talk: quests?.talk, keep });
  const together = setupParty({ hero, input, enemies, boss: () => boss.now, taken: () => !!quests?.talk.taken, keep, before: document.querySelector('#hint')! }), { party } = together;
  const adventurers = new Adventurers({ pipe, scene, glow: fx, hero, fight, fx: combat, warnings, enemies, boss: () => boss.now, social, together, lit: () => query.has('folk') || villages.villageLit('hearthwick'), low: () => quality.level.name === 'low', keep });
  if (!preview) await adventurers.enter(world.map);
  together.gather((id) => adventurers.rejoin(id));
  const events = new WorldEvents({ pipe, scene, glow: fx, hero, fight, warnings, enemies, boss, camera, world: () => world, folk: () => quests?.folk ?? [], embers: (n) => loot.gear.gain(n), warm: () => pipe.warm(scene, fx, camera), gift: (at, from, best) => { loot.loot.drop(at, { from, best, level: 1 + tier(), exact: true }); }, quiet: () => !!quests && quiet(), asked: query.get('event') });
  // the map of this land: the land itself from above, under mist where the hero has not been
  const explored = new Explored(keep);
  explored.enter(world.map);
  const chart = new Chart({ pipe, scene, fx, hero, explored, world: () => world, hush: (on) => enemies.show(!on), people: () => (quests?.folk ?? []).filter((f) => f.root.visible).map((f) => ({ name: f.def.name, x: f.pos.x, z: f.pos.z })), goal: () => ({ aim: quests?.goal?.aim ?? '', at: quests?.mark ?? null }) });
  input.on('map', () => { if (!portals.travelling && !stage.on) chart.toggle(); });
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
  const pet = setupPet({ pipe, scene, glow: fx, hero, fight, combat, loot: loot.loot, keep, lit: () => !!quests && quests.log.restored('autumn'), say: (line) => caption.say(line), hint: (html) => help.say(html) });
  pet.enter(world.map.id);
  input.on('pet', () => pet.screen.toggle());
  const known = () => { screen.pet.hidden = !pet.larder.met; };
  known(); pet.larder.watch(known);
  screen.pet.onclick = () => { screen.toggle(false); pet.screen.toggle(true); };
  /** A screen at the side is open: the fight and the day wait, and the hero comes close. */
  const beside = () => (pet.screen.open ? pet.screen : screen);
  const follow = (dt: number) => { eye.partner = quests?.talk.close?.pos ?? null; eye.follow(dt, hero, boss.lean(), beside(), events.view); };
  const limelight = new Limelight(pipe), drama = (): Drama => ({ hero: hero.pos, boss: boss.now?.fighting ? boss.now.pos : null, asleep: boss.place, dread: boss.dread, hunted: enemies.heat > 0, off: stage.on || hero.down });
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
    limelight.update(dt, drama());
    hero.silhouette.update(dt, hero, camera.position, stage.on ? [] : enemies.all, stage.on ? null : boss.now, !stage.on && (enemies.heat > 0 || !!boss.now?.fighting));
    eye.aim();
    pipe.lens.soft = eye.soft; pipe.lens.sharp = eye.sharp;
    quests?.talk.update(dt);
    social.update(dt, stage.on || paused() || !!eye.intro || 'talking' in document.documentElement.dataset);
    quality.clock.start();
    quests?.talk.paint(renderer, scene);
    pipe.render(scene, fx, camera, eye.look);
    quality.clock.stop();
  };

  // --- travel: one map goes and the next one comes. The portals decide when and where to
  /** Takes off the graphics card what this map does not use. */
  const clear = () => {
    letGo([scene, fx], (kit) => ['weapons', 'wear'].includes(kit) || kit.startsWith('worn/')); // what the hero may put on at any moment stays
    spare(world.map.skin);
  };
  const ahead = new Ahead({
    renderer, scene, pipe,
    calm: () => !enemies.heat && !boss.now?.fighting && !boss.dread && !stage.on,
    leads: () => leadsTo(world.map.id),
    lamps: lampsCarried,
    begin: (to) => void Enemies.fetch(to.encounters).catch(() => {}),
    spoilt: () => clear(),
  });
  const travel = async (next: MapDef, spot = next.arrive) => {
    const early = await ahead.take(next);
    // download before letting go of the old map, so a lost connection leaves it standing
    try { await Promise.all([early ?? loadAssets(next.skin), Enemies.fetch(next.encounters)]); } catch (e) { void early?.spoil(); throw e; }
    loot.leave();
    pet.leave();
    events.leave();
    adventurers.leave();
    props?.dispose();
    combat.clear();
    warnings.clear();
    quests?.leave();
    enemies.clear();
    world.dispose();
    world = early ?? await World.load(next, pipe);
    if (early) { early.arrive(); early.village?.recall(); } // it may have missed something meanwhile
    enter();
    combat.visit(next.id);
    loot.loot.here = next.id;
    pet.enter(next.id);
    props = await furnish();
    await enemies.enter(fights(next), tier());
    quests?.enter(world);
    await adventurers.enter(next, next.arrive);
    meet();
    clear();
    if (!still) await hurry(Promise.race([refine(), new Promise((r) => setTimeout(r, 2500))])); // sharpen what this map brought while the veil is down
    await pipe.warm(scene, fx, camera);
    portals.land(spot, next.arrive);
    explored.enter(next);
    if (!still) void prefetch(after(next).skin);
  };
  const tracker = new Tracker();
  loot.loot.here = world.map.id;
  const walker = new Walker(
    () => { events.leave(); void mist.close(world.map.mood); },
    (way) => void portals.cross(way),
  );
  portals.begin();

  soundBoss(() => boss.place);
  if (still) {
    if (!query.has('soft')) await refine(); // ?soft shows the first seconds of a visit, before full textures arrive
    Object.assign(window, {
      fun: {
        // For the tools. One name to a line, in order: a shared line clashes in every merge
        abilities,
        adventurers,
        ahead,
        classes: CLASSES,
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
        patience,
        help,
        hero,
        hud,
        input,
        keys,
        lampsCarried,
        limelight,
        loot,
        Ambience,
        mixer,
        openLamp: story.openLamp,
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
        scenes: { opening, homecoming, ending: ending(() => story.lamp), example } as Record<string, Script>,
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
        villagers: { Villager, PEOPLE, Life, GESTURES, HearthwickFolk, folkOf },
        villages,
        walk,
        warnings,
        practice,
        get props() { return props; },
        portals,
        get ways() { return portals.ways; },
        get world() { return world; },
        travel: (id: string) => travel(MAPS[id]).then(refine),
        walker,
        atlas,
        between: { ...between, VISTAS },
        ...stills({
          renderer, eye, hero, tick,
          advance(dt, t, want) {
            social.move(dt);
            hero.update(dt, t, stage.steer ?? preview?.steer(want) ?? want);
            adventurers.update(dt, t);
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
    loading.remove(); portals.hide(); document.querySelector('#hint')!.remove();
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
  music.visit(world.map.id, world.village?.lit === false); // before the first sound, so another map's music isn't fetched for nothing
  scoreBoss(music);
  music.follow(fight);
  let ambience: Ambience | null = null;
  mixer.onReady((ctx) => { ambience = new Ambience(ctx, mixer.out('ambience')); });
  gamepad.onPress = () => { mixer.wake(); stage.nudge(); };
  if (query.has('debug')) Object.assign(window, { fun: { // one name to a line here too
    action,
    adventurers,
    ahead,
    boss,
    bossEvents,
    clock,
    combat,
    enemies,
    events,
    fall,
    fight,
    fights: () => fights(world.map),
    found,
    patience,
    hero,
    input,
    loot,
    mixer,
    music,
    pet,
    party,
    quests,
    villages,
    social,
    sounds,
    stage,
    THREE,
    walk,
    warnings,
    get props() { return props; },
    get ways() { return portals.ways; },
    get world() { return world; },
    get map() { return world.map.id; },
  } });
  eye.jump(hero.pos.x, hero.pos.z);
  hero.pos.y = Hero.floor(hero.pos.x, hero.pos.z);
  if (preview) help.say('Plays by itself. Take over any time: WASD to walk, click to attack, 5 drops one of each rarity.');
  // --- story scenes
  let title: Title | null = null;
  story.begin();
  let begun = false;
  /** Runs once the player has control. Anything that greets a new game belongs here, not at load time. */
  const begin = () => {
    loot.loot.resume();
    onMenuKey(() => { if (stage.on) stage.nudge(); else if (!portals.travelling) pauseMenu(input, () => abilities.open(), () => chart.open()); });
    if (query.get('scene') === 'ending') void story.playEnding(false); // with ?map=glasswood, to see it without the fight
    else if (query.get('scene') === 'example') void quests?.everyone().then(() => stage.play(example));
    else if (title) void story.open();
    begun = true;
  };
  // `?map=`, `?play` and the effects preview go straight in
  if (preview || query.has('map') || query.has('play')) begin();
  else {
    title = new Title(begin, input);
    story.prepare();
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
    ambience?.update(t, world.map.id, hero.pos, world.charge, portals.travelling, { ...world.sky.weather, night: world.sky.share('night'), still: boss.dread });
    if (portals.travelling) { quality.pause(); return; }
    if (practice.on) { quality.pause(); input.update(hero.pos); practice.frame(raw); return; }
    if (chart.on) { quality.pause(); input.update(hero.pos); chart.draw(now); return; }
    if (paused()) { quality.pause(); input.update(hero.pos); if (now - drawn > 250 && !mapOpen()) { drawn = now; tick(t); } return; } // the picture stands still, but still follows a resized window
    fall.update(Math.min(0.05, raw));
    t += dt;
    if (!title) clock.seconds += Math.min(0.25, raw); // time in the world, for the pace of levels
    const held = beside().open ? 0 : dt; // the fight and the day wait while a screen at the side is open
    if (!stage.on && !preview) walker.update(dt, world.map, hero);
    if (!preview) { portals.update(held); if (!portals.travelling) ahead.update(world.map, hero.pos, portals.open); }
    if (!stage.on && !busy()) story.update();
    input.update(hero.pos);
    if (input.isHeld('attack', 260)) strike('attack');
    for (const [slot, on] of SKILLS) { const move = on(); if (input.isHeld(slot, 260) && hero.ready(move) && hero.affords(move)) strike(move); }
    social.move(dt);
    hero.update(dt, t, stage.steer ?? walker.steer ?? preview?.steer(input.move) ?? input.move, input.aim && !walker.steer ? Math.atan2(input.aim.x, input.aim.z) : undefined);
    const balm = world.map.balm?.(hero.pos.x, hero.pos.z);
    if (balm && !hero.down) hero.health.heal(hero.health.max * balm * held);
    stage.catchUp(music.sceneTime, t, (step) => hero.update(step, t, stage.steer ?? input.move));
    if (!stage.on) adventurers.update(held, t);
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
