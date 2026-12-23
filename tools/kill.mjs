// How each enemy ends, as pictures or a film: one real blow of the hero fells it, and every column is a later moment.
// Usage: node tools/kill.mjs [kind ...] [--map=autumn] [--at=x,z] [--way=1.2] [--see=0.03,0.3,1.1,2.4] [--zoom=0.55] [--size=640x400] [--act=attack] [--crowd] [--nohero] [--ahead=1.6] [--film] [--out=shots/kill]
// --way is where the hero looks, in radians, and --ahead how many metres in front of them the camera looks. --crowd fells eight at once. --nohero leaves the hero out, so only the enemy tells where the blow came from. --film writes an mp4.
// (needs playwright, for --film also ffmpeg, and a running `npm run dev`)
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';
const { width, height } = size('640x400'), out = flags.out ?? 'shots/kill', film = 'film' in flags, FPS = 30;
const kinds = names.length ? names : ['rustling', 'scrapjaw', 'lampwright', 'ruinbound'], rows = 'crowd' in flags ? ['crowd'] : kinds;
const [x, z] = (flags.at ?? '-17.4,5').split(',').map(Number), see = (flags.see ?? '0.03,0.3,1.1,2.4').split(',').map(Number), END = +(flags.end ?? 3.6);
const browser = await openBrowser(), queue = rows.map((row, i) => ({ row, i })), done = [];
if (film) rmSync(out, { recursive: true, force: true });
const worker = async () => {
  const page = await openGame(browser, `still&map=${flags.map ?? 'autumn'}`, { width, height });
  await page.evaluate(async ({ kinds, x, z, H, act, zoom, crowd, nohero, ahead }) => {
    const { hero, enemies, fight, combat, warnings, U, THREE } = fun, still = new THREE.Vector3(), view = document.querySelector('#view');
    await enemies.bring(kinds);
    let t = 40, foes = [], fell = null;
    fight.on('death', () => { if (fell !== null) return; fell = t; if (crowd) for (const e of foes) fight.strike(e, { from: hero, kind: 'slam', damage: 999, push: 6, power: 1.5 }); });
    const tick = (step) => { const d = fight.pace(step); t += d; U.uTime.value = t; warnings.update(t); combat.update(d, t); hero.update(d, t, still); enemies.update(d, t); };
    window.stage = (row) => {
      t += 30; enemies.clear(); combat.clear(); hero.forms.fill(null); hero.place(x, z, H); hero.root && (hero.root.visible = !nohero);
      const put = (k, a, d) => { const e = enemies.spawn(k, x + Math.sin(H + a) * d, z + Math.cos(H + a) * d, { level: 1, elite: false }, true); e.rouse(0); Object.assign(e, { arena: Object.create(e.arena, { turn: { value: () => false } }), heading: H + a + Math.PI }); e.think = () => { e.face = H + a + Math.PI; }; return e; };
      const far = { rustling: 1.5, scrapjaw: 1.9, lampwright: 1.6, ruinbound: 2.1 };
      foes = crowd ? [...Array(8)].map((_, i) => put(kinds[[0, 1, 0, 2, 0, 0, 3, 0][i] % kinds.length], ((i % 4) - 1.5) * (i < 4 ? 0.62 : 0.46), i < 4 ? 1.9 : 3.3)) : [put(row, 0, far[row] ?? 1.7)];
      for (let i = 0; i < 70; i++) tick(1 / 60);
      for (const e of foes) { e.health.current = 1; if (e.balance) e.balance.firm = false; }
      fell = null; if (crowd) hero.act('attack', H); else hero.act(act, H);
      if (crowd) warnings.start({ shape: 'circle', radius: 1.4 }, new THREE.Vector3(x + Math.sin(H + 0.5) * 3.4, hero.pos.y, z + Math.cos(H + 0.5) * 3.4), 0, 1.6); // must stay readable under it all
    };
    // seconds since the kill, or null before it. `real` steps are what the player's clock shows
    window.go = (step) => { tick(step); return fell === null ? null : t - fell; };
    window.untilKill = () => { for (let i = 0; i < 200 && fell === null; i++) tick(1 / 120); return fell !== null; };
    window.until = (s) => { while (t - fell < s) tick(1 / 120); };
    window.draw = () => { combat.kick.set(0, 0, 0); fun.frame(x + Math.sin(H) * ahead, z + Math.cos(H) * ahead, zoom, t); return view.toDataURL('image/jpeg', 0.92); };
  }, { kinds, x, z, H: +(flags.way ?? 1.2), act: flags.act ?? 'attack', zoom: +(flags.zoom ?? 0.55), crowd: 'crowd' in flags, nohero: 'nohero' in flags, ahead: +(flags.ahead ?? 1.6) });
  for (let job; (job = queue.shift());) {
    await page.evaluate((row) => window.stage(row), job.row);
    if (film) {
      let past = 0, last = false;
      for (let n = 0; n < 400 && !last; n++) {
        const [d, s] = await page.evaluate((h) => { let s; for (let i = 0; i < 2; i++) s = window.go(h / 2); return [window.draw(), s]; }, 1 / FPS);
        savePicture(`${out}/${job.i}-${String(n).padStart(4, '0')}.jpg`, d);
        past = s ?? 0; last = past > END; if (s === null && n > 90) throw new Error(`${job.row} was not felled`);
      }
    } else {
      if (!(await page.evaluate(() => window.untilKill()))) throw new Error(`${job.row} was not felled`);
      for (const [c, s] of see.entries()) savePicture(`${out}/${job.i}-${c}.jpg`, await page.evaluate((s) => { window.until(s); return window.draw(); }, s));
    }
    done.push(job.row);
  }
  await page.close();
};
await Promise.all(rows.length > 1 ? [worker(), worker()] : [worker()]);
await browser.close();
if (film) for (const i of rows.keys()) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${out}/${i}-%04d.jpg`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', `${out}-${rows[i]}.mp4`]);
else {
  const inputs = rows.flatMap((_, i) => see.flatMap((_, c) => ['-i', `${out}/${i}-${c}.jpg`])), n = rows.length * see.length;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${n > 1 ? `xstack=inputs=${n}:layout=${rows.flatMap((_, i) => see.map((_, c) => `${c * width}_${i * height}`)).join('|')}` : 'null'}`, '-q:v', '3', `${out}.jpg`]);
}
console.log(`${done.join(', ')} -> ${out}${film ? '-<kind>.mp4' : '.jpg'}`);
