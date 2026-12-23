// The story scenes: whatever the player does, the game must go on from a clean state. tools/scene.mjs draws them.
/** In the page. Plays a scene without drawing it, skipping `at` seconds in (or never), and says what it left behind. */
const play = async (name, at) => {
  const { fun } = window, { stage, hero, U, pipe, world, THREE } = fun, none = new THREE.Vector3(), key = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })), root = document.documentElement;
  const all = (o) => (o.name === 'villagers' ? 0 : o.children.reduce((n, c) => n + all(c), 1)); // villagers take up and put down things all day
  const count = () => all(fun.scene) + all(world.glow), before = count(), lamp = pipe.glows[0], glow = U.uFlameCol.value.r;
  if (name === 'opening') await fun.fetchHearth();
  const real = (window.realNow ??= performance.now.bind(performance)); window.late ??= 0;
  performance.now = () => real() + window.late;
  const over = stage.play(fun.scenes[name]);
  let t = 0, asked = false, ended = false, x = hero.pos.x, z = hero.pos.z, jump = 0;
  void over.then(() => { ended = true; });
  if (!fun.input.paused) return 'The controls still work during the scene';
  if (!hero.safe) return 'The hero can be hurt during the scene';
  const note = document.querySelector('#newability'), had = note.classList.contains('on'); note.classList.add('on'); // a new ability just came
  const shown = [...document.body.children].filter((e) => !e.matches('canvas, audio, script, style, #stage, #veil, #fallen, #mist, #fps, [data-screen]')).filter((e) => { e.style.setProperty('transition', 'none', 'important'); const seen = getComputedStyle(e).opacity !== '0'; e.style.removeProperty('transition'); return seen; });
  note.classList.toggle('on', had);
  if (shown.length) return `Still on screen during the scene: ${shown.map((e) => e.id || e.className || e.tagName).join(', ')}`;
  while (stage.on && t < 90) {
    hero.update(1 / 30, 50 + t, stage.steer ?? none);
    world.sky.advance(1 / 30);
    stage.update(1 / 30, 50 + t);
    t += 1 / 30;
    if (t > 0.2) jump = Math.max(jump, Math.hypot(hero.pos.x - x, hero.pos.z - z));
    x = hero.pos.x; z = hero.pos.z;
    const v = stage.view();
    if (v && !Object.values(v.view).every(Number.isFinite)) return `The camera is lost at ${t.toFixed(1)} s`;
    if (at !== undefined && t > at && !asked) {
      asked = true;
      window.late += 5000;
      key();
      if (!stage.on) return 'One key press was enough to skip';
      window.late += 1000; // the second press comes a moment later
      key();
      for (let i = 0; i < 40 && stage.on; i++) await new Promise((r) => setTimeout(r, 50));
      if (stage.on) return `Two key presses at ${at} s did not skip the scene`;
    }
  }
  await new Promise((r) => setTimeout(r));
  if (!ended) return 'The scene never ended';
  if (at === undefined && jump > 0.3) return `The hero jumped ${jump.toFixed(1)} m in view`;
  { const note = document.querySelector('#newability'), had = note.classList.contains('on'); note.classList.add('on'); const seen = getComputedStyle(note).opacity !== '0'; note.classList.toggle('on', had); if (seen) return 'A new ability covers the first look after the scene'; }
  if (fun.input.paused) return 'The controls stayed off';
  if (root.dataset.scene !== undefined) return 'The health bar stayed hidden';
  if (hero.staged || hero.life !== 1) return 'The hero kept a pose or the glow of the scene';
  if (hero.lids !== 1 || hero.gentle || hero.gaze.length()) return 'The eyes kept the look of the scene';
  if (hero.spared || pipe.lens.soft) return 'The hero stayed out of reach, or the picture blurred';
  if (fun.quests?.folk.some((f) => f.led)) return 'A villager still waits for the scene to tell them what to do';
  if (U.uHush.value !== 1 || U.uThin.value !== 1 || (name === 'ending' ? !U.uFlameCol.value.r : Math.abs(U.uFlameCol.value.r - glow) > 0.01) || hero.gentle !== 0 || U.uShade.value !== 0 || !hero.weapon.visible || world.sky.touch || pipe.glows[0] !== lamp) return 'The light of the scene stayed on';
  const left = count() - before; // the ending leaves its lamp and crystals standing, once
  if (left && !(name === 'ending' && at === undefined)) return `${left} things of the scene stayed in the world`;
  if (places.layout.edgeDist(hero.pos.x, hero.pos.z) < 1 || places.layout.BLOCKERS.some((b) => Math.hypot(hero.pos.x - b.x, hero.pos.z - b.z) < b.r + hero.radius)) return 'The hero ends inside something';
  x = hero.pos.x; z = hero.pos.z;
  for (let i = 0; i < 30; i++) hero.update(1 / 60, 150 + i / 60, new THREE.Vector3(1, 0, 0));
  if (Math.hypot(hero.pos.x - x, hero.pos.z - z) < 0.5) return 'The hero cannot walk afterwards';
  return '';
};
const both = (name) => `(async () => { const play = ${play}; for (const at of [undefined, 1, 13, 24]) { const why = await play('${name}', '${name}' === 'ending' && at === 1 ? 6 : at); if (why) return (at === undefined ? 'Played through' : 'Skipped after ' + at + ' s') + ': ' + why; } return ''; })()`;
const inHearthwick = (run) => `(async () => { const from = fun.world.map.id; await fun.travel('hearthwick'); const why = await ${run} || (fun.world.village.awake ? '' : 'The village did not wake'); await fun.travel(from); return why; })()`;
/** The example is made of actors and framed shots only, so it stands for every scene made that way. */
const acted = `(async () => {
  await fun.quests.everyone(); fun.quests.update(0.03, 5);
  const { stage, hero } = fun, barnaby = fun.quests.folk.find((f) => f.def.name === 'Barnaby'), stands = barnaby.pos.clone(), from = hero.pos.clone(), told = [];
  stage.bystanders.push((on) => told.push(on));
  const near = () => { hero.place(stands.x + Math.sin(barnaby.facing) * 4, stands.z + Math.cos(barnaby.facing) * 4, 0); };
  const play = ${play};
  for (const at of [undefined, 1.9, 9, 20]) {
    near();
    const why = await play('example', at) || (barnaby.pos.distanceTo(stands) > 0.01 ? 'Barnaby moved' : told.join() !== 'true,false' ? 'The others were told ' + told.join() : '');
    told.length = 0;
    if (why) return (at === undefined ? 'Played through' : 'Skipped after ' + at + ' s') + ': ' + why;
  }
  // the way there is blocked: the scene must go on all the same
  near();
  void stage.play(({ me }) => ({ length: 9, home: [8, 9], lines: [], shots: [{ t: 0, on: me, size: 'full' }], cues: [[0, () => me.walkTo(stands.x - Math.sin(barnaby.facing) * 2, stands.z - Math.cos(barnaby.facing) * 2, { run: true })]] }));
  for (let t = 0; t < 7; t += 1 / 30) { hero.update(1 / 30, 50 + t, stage.steer); stage.update(1 / 30, 50 + t); }
  const off = Math.hypot(hero.pos.x - stands.x + Math.sin(barnaby.facing) * 2, hero.pos.z - stands.z + Math.cos(barnaby.facing) * 2);
  stage.finish(true);
  stage.bystanders.pop();
  hero.place(from.x, from.z, 0);
  return off > 0.4 ? 'A hero with something in the way stopped ' + off.toFixed(1) + ' m short' : '';
})()`;
const inGlasswood = (run) => `(async () => { const from = fun.world.map.id; await fun.travel('glasswood'); await fun.openLamp(); const why = await ${run}; await fun.travel(from); return why; })()`;

export default {
  'the opening can be watched or skipped': both('opening'),
  'the lighting of Hearthwick\'s lamp can be watched or skipped': inHearthwick(both('homecoming')),
  'a scene made of actors can be watched or skipped': acted,
  'the ending can be watched or skipped': inGlasswood(both('ending')),
  'a late ending catches up with its music, and the hero still walks to the lamp': inGlasswood(`(async () => {
    const { stage, hero } = fun, walk = (dt) => hero.update(dt, 50, stage.steer);
    fun.stage.play(fun.scenes.ending);
    stage.catchUp(null, 50, walk);
    if (stage.t) return 'Without music the scene moved by itself';
    for (let s = 1; s <= 10; s++) { stage.catchUp(s, 50, walk); if (Math.abs(stage.t - s) > 0.11) return 'At ' + s + ' s of music the scene was at ' + stage.t.toFixed(2); }
    const late = stage.t; stage.catchUp(5, 50, walk);
    if (stage.t !== late) return 'The scene moved although it was ahead';
    const off = Math.hypot(hero.pos.x + 45.8, hero.pos.z - 0.4);
    stage.finish(true);
    return off > 0.2 ? 'The hero stopped ' + off.toFixed(1) + ' m short' : '';
  })()`),
  'the ending leaves the glass warm': inGlasswood(`(async () => fun.U.uKindle.value.w > 0 && [[-41.4, -8], [-46.4, -9.8], [-51.6, -10], [-56, -8]].every(([x, z]) => places.layout.BLOCKERS.filter((b) => b.x === x && b.z === z).length === 1) ? '' : 'The glass went cold or the four crystals are gone')()`).replace("const why = await (async", "fun.stage.play(fun.scenes.ending); fun.stage.finish(true); const why = await (async"),
};
