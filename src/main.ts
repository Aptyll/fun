import * as THREE from 'three';
import { DIFFICULTY } from './game/difficulty';
import { Pipeline } from './render/pipeline';
import { U } from './render/material';
import { CHOICES } from './render/governor';
import { Quality } from './render/quality';
import { SunShadow } from './render/shadow';
import { after, FIRST, MAPS, ROUTE } from './maps';
import type { MapDef } from './maps/map';
import { loadAssets, prefetch } from './world/assets';
import { refine, survive } from './world/refine';
import * as layout from './world/layout';
import { TELEPORTER } from './world/layout';
import { WayOn } from './world/way';
import { World } from './world/world';
import type { FullMood } from './sky/blend';
import { CombatFx } from './world/combatfx';
import { Enemies } from './enemies/enemies';
import { Telegraphs } from './world/telegraph';
import { showBench } from './dev/bench';
import { FxPreview } from './dev/fxpreview';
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
import { found } from './props/found';
import { type Encounter } from './enemies/enemies';
import { roam } from './enemies/roam';
import { TOTAL, worth } from './game/levels';
import { levels, walk, WALKS } from './game/walk';
import { clock, reached, rememberClock } from './game/clock';
import { Fall } from './game/fall';
import * as journey from './game/journey';
import { atlas, loadAtlas, mapOpen } from './ui/atlas';
import { visited } from './ui/caption';
import { onSetting, set, settings } from './game/settings';
import { Hero } from './hero/hero';
import { remember } from './hero/forms';
import type { Move } from './hero/moves';
import { buttons, keys } from './input/bindings';
import { Desktop } from './input/desktop';
import { GamepadSource } from './input/gamepad';
import { type Action, Input } from './input/input';
import { AbilityScreen } from './ui/abilities';
import { Quests } from './quests/quests';
import { Caption } from './ui/caption';
import { HelpLine } from './ui/helpline';
import { Hud, slots } from './ui/hud';
import * as loading from './ui/loading';
import { pauseMenu } from './ui/pause';
import { elsewhere } from './ui/elsewhere';
import { back, busy, onMenuKey, onScreens, paused } from './ui/screens';
import { type Script, Stage, type View } from './scenes/stage';
import { afterwards, ending, type GreatLamp } from './scenes/ending';
import { FREED } from './boss/snuffer/tuning';
import { opening } from './scenes/opening';
import { seen } from './scenes/seen';
import { Title } from './ui/title';
import { tameWindow } from './ui/window';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const query = new URLSearchParams(location.search);
const previewFx = query.has('fx') || import.meta.env.VITE_FX === '1'; // practice targets for combat effects
const still = query.has('still'); // frames are requested one at a time by tools/shots.mjs

const keep = !previewFx && !still; // practice never touches saved progress

const renderer = (() => {
  try {
    return new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  } catch (e) {
    loading.fail('This browser could not start 3D graphics (WebGL 2). Try an up to date Chrome, Edge, Firefox or Safari with hardware acceleration on.');
    throw e;
  }
})();
survive(canvas);
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade pass encodes to sRGB itself
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(27, 1, 4, 240);
const pipe = new Pipeline(renderer, 4);

// --- light rig, coloured by the map's mood
const sun = new THREE.DirectionalLight(), sunDir = U.uSunDir.value, sky = new THREE.HemisphereLight();
sun.castShadow = true;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
const shadow = new SunShadow(renderer, sun, 4096), quality = new Quality(renderer, camera, pipe, shadow);
scene.add(sun, sun.target, sky);

let envTarget: THREE.WebGLRenderTarget | undefined;
/** Sun and sky for this moment. */
function shine(mood: FullMood) {
  sun.color.copy(mood.sun); sun.intensity = mood.sunPower;
  sky.color.copy(mood.sky); sky.groundColor.copy(mood.bounce); sky.intensity = mood.skyPower;
  scene.environmentIntensity = mood.envPower;
  scene.background = mood.backdrop; // mist tone, so edges against the open drop blend without a dark outline
}
/** Bakes what metal reflects on a map. */
function reflect({ mood }: MapDef) {
  // soft gradient studio so metal has something to reflect
  const s = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uLow: { value: mood.envLow }, uHigh: { value: mood.envHigh }, uSunCol: { value: mood.envSun }, uDir: { value: new THREE.Vector3(...mood.sunDir).normalize() } },
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 uLow, uHigh, uSunCol, uDir; void main(){ vec3 d=normalize(p); vec3 c=mix(uLow,uHigh,smoothstep(-.25,.35,d.y));
      c+=uSunCol*pow(max(0.,dot(d,uDir)),24.); c+=vec3(.7,.6,.9)*smoothstep(.55,.95,d.y); gl_FragColor=vec4(c,1.); }`,
  }));
  s.add(ball);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02);
  g.dispose(); ball.geometry.dispose(); ball.material.dispose();
  envTarget?.dispose();
  envTarget = t;
  scene.environment = t.texture;
}

const focus = new THREE.Vector3(), look = new THREE.Vector3(), kick = new THREE.Vector3(); // kick: small camera push from hits
let zoom = 1;
/** Where the camera looks when the hero stands at height `y`: level with the main ground of a map, and following him well above or below it. */
const eyeline = (y: number) => 0.8 + y * THREE.MathUtils.smoothstep(Math.abs(y), 1.5, 3);
const PITCH = THREE.MathUtils.degToRad(47), DIST = 33;
const CLOSE = THREE.MathUtils.degToRad(36); // lower while the gear screen is open, to see the hero and not the hood
let pitch = PITCH;
let intro: { view: View; share: number } | null = null; // the title's camera, and how much of it is mixed in
function aim() {
  let d = DIST * zoom, tilt = pitch, turn = 0;
  look.copy(focus);
  if (intro) {
    const { view, share: k } = intro;
    look.lerp(new THREE.Vector3(view.x, view.y, view.z), k);
    d += (DIST * view.zoom - d) * k;
    tilt += (view.pitch - tilt) * k;
    turn = (view.yaw ?? 0) * k;
  }
  camera.position.set(look.x + Math.sin(turn) * Math.cos(tilt) * d, look.y + Math.sin(tilt) * d, look.z + Math.cos(turn) * Math.cos(tilt) * d);
  camera.lookAt(look);
  camera.position.add(kick);
  camera.updateMatrixWorld();
  shadow.aim(look, sunDir);
}

async function start() {
  if (keep) takeTurn(elsewhere); // before anything reads its progress
  const fx = new THREE.Scene();
  let world = await World.load(MAPS[query.get('map') ?? ''] ?? FIRST, pipe);
  const enter = () => { reflect(world.map); scene.add(world.solid); fx.add(world.glow); };
  enter();
  canvas.addEventListener('webglcontextrestored', () => reflect(world.map)); // baked on the graphics card, so it goes when the card is taken away
  void Enemies.fetch(world.map.encounters).catch(() => {}); // download alongside the rest; a failure shows up in enemies.enter
  if (still || query.has('debug')) Object.assign(window, { places: { MAPS, layout, sun, get world() { return world; } } }); // tools/check.mjs walks the maps through this
  const A = await loadAssets(world.map.skin), combat = new CombatFx(pipe, fx), warnings = new Telegraphs(pipe, fx), fight = new Combat(combat), hero = new Hero(A, pipe, fight), { spawn } = world.map;
  hero.place(spawn.x, spawn.z, spawn.heading);
  scene.add(hero.root);
  const hud = new Hud(hero, slots(hero.forms.list), document.querySelector('#hint')!), caption = new Caption();
  if (!still && !previewFx) { remember(hero.forms); rememberClock(); hero.forms.watch((up) => { if (up) reached(hero.forms.level); }); }
  const carry = () => carries(hero.forms.list);
  carry();
  hero.forms.watch(carry);
  const abilities = new AbilityScreen(hero.forms);
  fight.on('death', ({ target }) => {
    const chief = target === boss.now;
    if (target.side === 'enemy' && (chief || !(target as { noLoot?: boolean }).noLoot)) hero.forms.learn(worth(target.health.max, chief, walk.times(place()).health)); // helpers someone called bring nothing
  });
  let home = spawn; // where the hero comes back after falling
  const fall = new Fall(fight, hero, () => {
    hero.place(home.x, home.z, home.heading);
    hero.lie();
    input.reset(); armed = false;
    focus.set(hero.pos.x, eyeline(layout.heightAt(hero.pos.x, hero.pos.z)), hero.pos.z);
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
  const furnish = async () => (world.map.props ? new Props(world.map.props, world.map.id, await loadAssets(world.map.skin), pipe, world.solid, world.glow, fight, combat, find, (best) => loot.loot.owe(best.map((b) => ({ best: b, level: 1 + tier() }))), propSounds) : null);
  let props = await furnish();
  combat.visit(world.map.id);
  const enemies = new Enemies(pipe, scene, fx, hero, fight, combat, warnings, camera);
  if (still) enemies.luck = () => 1;
  enemies.onBeaten = ({ opens }) => { if (opens) props?.unseal(opens); };
  if (!previewFx) await enemies.enter(fights(world.map), tier());
  const boss = new BossFights({ A, pipe, scene, glow: fx, hero, fight, fx: combat, warnings, times: () => walk.times(place()), owe: (rarities, level) => loot.loot.owe(rarities.map((rarity, i) => ({ rarity, level: level + walk.times(place()).levels, piece: i === rarities.indexOf('rare') /* the first rare one belongs to the map's set */ }))), opened: (id) => props?.unseal(id), warm: () => pipe.warm(scene, fx, camera) });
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
  const stage = new Stage(() => ({ world, hero, A, pipe, scene, fx, company: (e, f) => { enemies.show(e); quests?.show(f); } }));
  onScreens(() => { input.paused = busy() || stage.on; });
  stage.changed = () => { input.paused = busy() || stage.on; };
  stage.jumped = () => { intro = null; focus.set(hero.pos.x, 0.8, hero.pos.z); };
  input.on('pause', back);
  tameWindow();
  input.on('forms', () => abilities.toggle());
  const help = new HelpLine(input);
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
  quests?.enter(world);
  const fps = document.querySelector<HTMLElement>('#fps')!;
  addEventListener('keydown', (e) => {
    if (busy() || e.ctrlKey || e.metaKey || e.altKey) return; // keys belong to the open screen, or to the browser
    if (e.repeat || keys.use(e.code)) return; // a key the player chose does only that
    if (e.code === 'F3') { e.preventDefault(); fps.hidden = !fps.hidden; }
    if (!query.has('debug')) return;
    if (e.code === 'KeyU') world.sky.nextHour(); // to try the light and weather
    if (e.code === 'KeyY') world.sky.nextWeather();
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomTo = THREE.MathUtils.clamp(zoomTo * Math.exp(e.deltaY * 0.001), 0.5, 1.35); }, { passive: false });
  let zoomTo = 1;

  const follow = (dt: number) => {
    const k = 1 - Math.exp(-7 * dt), lean = boss.lean();
    // with the gear screen open the hero stands close, in the part of the picture it leaves free, facing the player
    const near = screen.open ? 0.34 : zoomTo, aside = screen.open ? screen.cover * DIST * near * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect : 0;
    if (screen.open && !hero.doing) hero.heading += Math.atan2(Math.sin(0.3 - hero.heading), Math.cos(0.3 - hero.heading)) * k;
    focus.x += (hero.pos.x + hero.vel.x / 7 + (screen.open ? aside : lean.x) - focus.x) * k;
    focus.z += (hero.pos.z + hero.vel.z / 7 + (screen.open ? 0 : lean.z) - focus.z) * k;
    focus.y += (eyeline(hero.pos.y) - focus.y) * k;
    zoom += (near - zoom) * k;
    pitch += ((screen.open ? CLOSE : PITCH) - pitch) * k;
  };
  let ticked = 0, waited = 0; // seconds the fight stood still behind the gear screen, so that its own clock never jumps
  const tick = (t: number) => {
    const dt = THREE.MathUtils.clamp(t - ticked, 0, 0.05);
    ticked = t;
    preview?.update(dt, t);
    if (screen.open) waited += dt; else boss.update(dt, t - waited);
    props?.update(dt, t, hero);
    combat.update(dt, t);
    warnings.update(t - waited);
    kick.copy(combat.kick);
    U.uTime.value = t;
    U.uHero.value.copy(hero.pos);
    quests?.update(dt, t);
    if (stage.on) { stage.update(dt, t); intro = stage.view(); }
    world.update(dt, t, hero.pos);
    U.uEmber.value.multiplyScalar(hero.worn.light);
    shine(world.sky.live);
    aim();
    quests?.talk.update(dt);
    quality.clock.start();
    pipe.render(scene, fx, camera, look);
    quality.clock.stop();
  };

  // --- travel: stand on the teleporter until it fires, then step off it somewhere else
  const sign = document.querySelector<HTMLElement>('#sign')!;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let armed = true, travelling = false; // armed: the hero has been off the pad since the last jump
  const travel = async (next: MapDef) => {
    await Promise.all([loadAssets(next.skin), Enemies.fetch(next.encounters)]); // download before letting go of the old map, so a lost connection leaves it standing
    loot.leave();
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
    props = await furnish();
    await enemies.enter(fights(next), tier());
    quests?.enter(world);
    meet();
    await pipe.warm(scene, fx, camera);
    hero.place(next.arrive.x, next.arrive.z, next.arrive.heading);
    home = next.arrive;
    input.reset(); armed = false;
    focus.set(hero.pos.x, eyeline(layout.heightAt(hero.pos.x, hero.pos.z)), hero.pos.z);
    if (!still) void prefetch(after(next).skin);
  };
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
    for (const w of ways) if (w.update(dt, hero.pos, !hero.down, busy())) consult();
    const d = Math.hypot(hero.pos.x - TELEPORTER[0], hero.pos.z - TELEPORTER[1]), on = armed && d < 1.7 && !hero.down;
    if (d > 3) { if (!armed) sign.style.opacity = '0'; armed = true; }
    if (on && world.charge === 0) loadAtlas();
    world.charge = THREE.MathUtils.clamp(world.charge + (on ? dt / 0.9 : -dt * 2), 0, 1);
    if (world.charge < 1 || busy()) return;
    armed = false; // whoever stays has to step off before the map opens again
    consult();
  };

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
        combat,
        enemies,
        fall,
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
        pipe,
        preview,
        quality,
        quests,
        renderer,
        scene,
        scenes: { opening, ending: ending(() => lamp) } as Record<string, Script>,
        set,
        settings,
        sounds,
        stage,
        sun,
        THREE,
        tick,
        tier,
        U,
        walk,
        warnings,
        get props() { return props; },
        get ways() { return ways; },
        get world() { return world; },
        travel: (id: string) => travel(MAPS[id]).then(refine),
        /** Draws one frame looking at (x,z), leaving hero and effects as they are. Used by tools/fx.mjs. */
        frame(x: number, z: number, z1: number, t: number) { zoom = z1; focus.set(x, eyeline(layout.heightAt(x, z)), z); tick(t); },
        /** Advances the live game by one frame, for filming: tools/film.mjs drives this instead of the clock. */
        step(dt: number, t: number, want: [number, number], act?: Move | 'attack', z?: number) {
          if (act) hero.act(act);
          if (z) zoomTo = z;
          const dir = new THREE.Vector3(want[0], 0, want[1]);
          hero.update(dt, t, stage.steer ?? preview?.steer(dir) ?? dir);
          enemies.update(dt, t);
          loot.update(dt, t);
          follow(dt);
          world.sky.advance(dt);
          tick(t);
        },
        atlas,
        /** Renders one deterministic frame: hero at (x,z) facing `h`, after running for `run` seconds and then playing `acts` ([time, move] pairs) for `after` seconds. */
        shot(o: { x: number; z: number; h?: number; run?: number; go?: number; dir?: number; acts?: [number, Move | 'attack'][]; after?: number; t?: number; zoom?: number; fx?: number; fz?: number; low?: number }) {
          const t = o.t ?? 12, d = o.dir ?? o.h ?? 2.2, run = o.run ?? 0, total = run + (o.after ?? 0), dir = new THREE.Vector3(Math.sin(d), 0, Math.cos(d)).multiplyScalar(o.go ?? 1), still = new THREE.Vector3();
          hero.place(o.x, o.z, o.h ?? 2.2);
          const n = Math.max(1, Math.round(total * 60)), acts = [...(o.acts ?? [])];
          for (let i = 0; i < n; i++) {
            while (acts.length && i / 60 >= acts[0][0]) hero.act(acts.shift()![1]);
            hero.update(1 / 60, t - (n - 1 - i) / 60, i / 60 < run ? dir : still, o.dir === undefined ? undefined : o.h);
          }
          zoom = o.zoom ?? 1;
          pitch = o.low ? THREE.MathUtils.degToRad(o.low) : PITCH;
          focus.set(o.fx ?? hero.pos.x, eyeline(layout.heightAt(hero.pos.x, hero.pos.z)), o.fz ?? hero.pos.z);
          const t0 = performance.now();
          renderer.info.autoReset = false; renderer.info.reset();
          tick(t);
          renderer.getContext().finish();
          return { ms: Math.round(performance.now() - t0), calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
        },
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
    await showBench({ renderer, quality, map: world.map.id, spots, draw(spot, n) { focus.set(spot.x + Math.sin(n * 0.02) * 2, 0.8, spot.z); zoom = 1.1; tick(5 + n / 60); } });
    zoom = 1;
  }
  quality.follow();
  menuSounds();
  const action = new ActionSounds(hero, fight);
  const music = new Music();
  music.visit(world.map.id); // before the first sound, so another map's music isn't fetched for nothing
  scoreBoss(music);
  soundBoss(() => boss.place);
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
    fall,
    fight,
    fights: () => fights(world.map),
    hero,
    input,
    loot,
    mixer,
    music,
    quests,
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
  focus.set(hero.pos.x, eyeline(layout.heightAt(hero.pos.x, hero.pos.z)), hero.pos.z);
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
  const ofSnuffer = (e: Event) => (e as BossEvent).detail.boss === 'snuffer';
  bossEvents.addEventListener('calm', (e) => { if (ofSnuffer(e)) music.prepare('ending'); });
  bossEvents.addEventListener('end', (e) => { if (ofSnuffer(e) && !seen.has('ending')) void playEnding(); });
  let begun = false;
  /** Runs once the player has control. Anything that greets a new game belongs here, not at load time. */
  const begin = () => {
    loot.loot.resume();
    onMenuKey(() => { if (stage.on) stage.nudge(); else if (!travelling) pauseMenu(input, () => abilities.open()); });
    if (query.get('scene') === 'ending') void playEnding(false); // with ?map=glasswood, to see it without the fight
    else if (title && !seen.has('opening')) { seen.add('opening'); void stage.play(opening); }
    begun = true;
  };
  // `?map=`, `?play` and the effects preview go straight in
  if (preview || query.has('map') || query.has('play')) begin();
  else {
    title = new Title(begin, input);
    if (eager()) setTimeout(() => title?.leave()); // the hero was just chosen, so nothing is left to ask
    hero.place(Title.hero.x, Title.hero.z, Title.hero.heading);
    focus.set(hero.pos.x, eyeline(layout.heightAt(hero.pos.x, hero.pos.z)), hero.pos.z);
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
    music.visit(world.map.id);
    ambience?.update(t, world.map.id, hero.pos, world.charge, travelling, { ...world.sky.weather, night: world.sky.share('night') });
    if (travelling) { quality.pause(); return; }
    if (paused()) { quality.pause(); input.update(hero.pos); if (now - drawn > 250 && !mapOpen()) { drawn = now; tick(t); } return; } // the picture stands still, but still follows a resized window
    fall.update(Math.min(0.05, raw));
    t += dt;
    if (!title) clock.seconds += Math.min(0.25, raw); // time in the world, for the pace of levels
    const held = screen.open ? 0 : dt; // the fight and the day wait while the gear screen is open
    portal(held);
    if (owed && !stage.on && !busy() && Math.hypot(hero.pos.x + 50, hero.pos.z + 3) < 7) void playEnding();
    input.update(hero.pos);
    if (input.isHeld('attack', 260)) strike('attack');
    for (const [slot, on] of SKILLS) { const move = on(); if (input.isHeld(slot, 260) && hero.ready(move) && hero.affords(move)) strike(move); }
    hero.update(dt, t, stage.steer ?? preview?.steer(input.move) ?? input.move, input.aim ? Math.atan2(input.aim.x, input.aim.z) : undefined);
    stage.catchUp(music.sceneTime, t, (step) => hero.update(step, t, stage.steer ?? input.move));
    if (!busy() && !stage.on) enemies.update(held, t - waited); // nobody attacks a hero who cannot answer, as on the title screen
    music.fight(enemies.heat);
    music.update(dt);
    loot.update(held, t);
    hud.update(dt, t);
    action.update(dt, world.map);
    if (!stage.on) {
      caption.find(world.map.hidden, hero.pos.x, hero.pos.z);
      caption.update(dt);
    }
    if (begun && !busy() && !stage.on) help.update(dt, enemies.heat > 0, warnings.near(hero.pos, 8));
    follow(dt);
    if (title) {
      const view = title.update(Math.min(0.1, raw), t);
      intro = title.share > 0 ? { view, share: title.share } : null;
      if (!intro) title = null;
    }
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
  requestAnimationFrame((n) => { last = n; loop(n); loading.lift(); quality.settling(true); void refine().finally(() => quality.settling(false)).then(() => { void loadAtlas(); return prefetch(after(world.map).skin); }); });
}

start().catch((e) => {
  console.error(e);
  loading.fail('The world could not load. Check your connection, then reload the page.');
});
