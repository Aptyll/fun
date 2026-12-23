// Plays a story scene step by step and saves pictures or a film of it, lines and frame included.
// Usage: node tools/scene.mjs opening|ending|example|autumn/meet|autumn/free [--at=2,8,14.5] [--film=1] [--fps=24] [--from=0] [--to=end] [--size=1280x720] [--out=shots/scene] [--sheet=1] [--class=wayfinder]   (needs playwright, ffmpeg and a running `npm run dev`)
// A boss's scenes are called by its map and their name in the boss's `scenes`.
import { createRequire } from 'node:module';
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), name = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'opening';
const [map, act] = name.includes('/') ? name.split('/') : [{ ending: 'glasswood', homecoming: 'hearthwick' }[name] ?? '', ''];
const [width, height] = (flags.size ?? '1280x720').split('x').map(Number), out = `${flags.out ?? 'shots/scene'}/${name}`, FPS = +(flags.fps ?? 24), STEP = 1 / 48;
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 1200)); });
await page.goto(`${flags.url ?? 'http://localhost:5173/'}?still${map && `&map=${map}`}${flags.time ? `&time=${flags.time}` : ''}${flags.class ? `&class=${flags.class}` : ''}${flags.query ? `&${flags.query}` : ''}`);
await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 120000 });
await page.addStyleTag({ content: '#stage *, #stage { transition: none !important; } #hud { visibility: hidden; }' });
const length = await page.evaluate(async ({ name, act, wait }) => {
  const { fun } = window;
  await fun.quests?.everyone();
  if (name === 'ending') await fun.openLamp();
  if (name === 'opening') await fun.fetchHearth();
  Object.assign(window, { clock: 5, film: 0 });
  if (act) { // the boss as it is just before the scene, and the hero where they would stand
    await fun.boss.load();
    const b = fun.boss.now, none = new fun.THREE.Vector3(), a = act === 'meet' ? 7.7 : 3.2;
    fun.hero.place(b.pos.x + Math.sin(b.heading) * a, b.pos.z + Math.cos(b.heading) * a, b.heading + Math.PI);
    window.move = (dt) => { fun.combat.update(dt, clock); fun.warnings.update(clock); b.update(dt, clock); for (const w of fun.ways) w.update(dt, fun.hero.pos, false, true); };
    if (act === 'free') { b.wake(true); for (let i = 0; i < 260; i++) { clock += 1 / 60; fun.hero.health.heal(1000); fun.hero.update(1 / 60, clock, none); move(1 / 60); } b.s.perform = () => true; b.health.current = 0; b.soften(); } // the rewards wait for the scene to end
  }
  const s = act ? fun.boss.now.scenes[act]() : fun.scenes[name];
  let length = 0;
  void fun.stage.play((set) => { const it = s(set); length = it.length; return it; });
  await new Promise((r) => setTimeout(r, wait)); // pictures shown inside a scene, and people who are still on their way
  return length;
}, { name, act, wait: +(flags.wait ?? 800) });
const times = flags.at ? flags.at.split(',').map(Number) : Array.from({ length: Math.ceil((+(flags.to ?? length) - +(flags.from ?? 0)) * (flags.film ? FPS : 0.5)) }, (_, i) => +(flags.from ?? 0) + i / (flags.film ? FPS : 0.5));
let n = 0;
for (const at of times) {
  const hidden = await page.evaluate(({ at, STEP }) => {
    const { fun } = window, none = new fun.THREE.Vector3();
    while (film < at - STEP * 1.5) { // unseen steps: everything moves, nothing is drawn
      film += STEP; clock += STEP; fun.U.uTime.value = clock;
      fun.hero.update(STEP, clock, fun.stage.steer ?? none);
      fun.world.sky.advance(STEP);
      fun.quests?.update(STEP, clock);
      window.move?.(STEP);
      if (fun.stage.on) fun.stage.update(STEP, clock);
    }
    const dt = Math.max(1e-3, at - film);
    film = at; clock += dt;
    fun.stage.t = at - Math.min(0.05, clock - (window.drawn ?? 0)); // the game never moves further than this in one picture
    window.drawn = clock;
    fun.hero.update(dt, clock, fun.stage.steer ?? none);
    fun.world.sky.advance(dt);
    fun.frame(fun.hero.pos.x, fun.hero.pos.z, 1, clock); // the game's own camera has long caught up with the hero
    return fun.stage.blocked;
  }, { at, STEP });
  if (hidden) console.log(`At ${at} s something at ${hidden.x.toFixed(1)}, ${hidden.z.toFixed(1)} stands before the camera`);
  await page.screenshot({ path: `${out}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
}
await browser.close();
if (flags.film) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${out}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}.mp4`]);
if (flags.sheet) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/%04d.jpg`, '-vf', `scale=640:-1,tile=${flags.sheet}x${Math.ceil(n / +flags.sheet)}`, '-frames:v', '1', '-q:v', '3', `${out}-sheet.jpg`]);
console.log(`${n} pictures of ${name} (${length} s) in ${out}`);
