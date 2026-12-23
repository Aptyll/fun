// The breath before each blow, as pictures: a row for every attack, a column for every moment since it began. The body alone should say who strikes, how and where to.
// Usage: node tools/windups.mjs [attack ...] [--as=color,bare,ink] [--see=-0.02,0.12,0.25,0.5,0.62,0.7] [--way=1.2] [--at=x,z] [--map=autumn] [--zoom=0.5] [--size=400x300] [--out=shots/windups]
// `bare` leaves out everything pink on the ground and in the air, `ink` draws the attacker in plain black. --way is where the hero looks, in radians; the attacker stands there and looks back.
// (needs playwright, ffmpeg and a running `npm run dev`)
import { execFileSync } from 'node:child_process';
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';
/** kind, metres from the hero, what keeps it from choosing another attack, and the state it strikes from if that is not its first. */
const ATTACKS = {
  leap: ['rustling', 3.2, {}],
  bite: ['scrapjaw', 2.8, { reload: 99, hunger: 0 }],
  mortar: ['scrapjaw', 6, { reload: 0, hunger: 99 }],
  toss: ['lampwright', 5, { reload: 0, scared: 99 }],
  flash: ['lampwright', 2.2, { reload: 99, scared: 0 }],
  slam: ['ruinbound', 2.8, {}],
  roll: ['drumlin', 6, {}],
  swing: ['floeguard', 2.4, {}],
  tongue: ['padcroak', 5, { flopWait: 99 }],
  flop: ['padcroak', 2.2, { flopWait: 0 }],
  bloom: ['nightbloom', 5, {}],
  shove: ['floeguard', 2.4, { bored: 9, dented: 5 }],
  snap: ['nightbloom', 5, {}, 'snap'],
  tremble: ['dunedelver', 1, {}],
  gust: ['galewing', 4, { spring: 1 }],
  swoop: ['galewing', 5, { spring: 0 }],
  beam: ['prismsnail', 6, { flashIn: 99 }],
  burst: ['prismsnail', 2.2, { flashIn: 0 }],
  stomp: ['geodling', 2, {}],
};
const { width, height } = size('400x300'), out = flags.out ?? 'shots/windups', as = (flags.as ?? 'color').split(','), rows = names.length ? names : Object.keys(ATTACKS).slice(0, 6);
const see = (flags.see ?? '-0.02,0.12,0.25,0.5,0.62,0.7').split(',').map(Number), [x, z] = (flags.at ?? '-17.4,5').split(',').map(Number);
const browser = await openBrowser(), queue = rows.map((row, i) => ({ row, i }));
const worker = async () => {
  const page = await openGame(browser, `still&map=${flags.map ?? 'autumn'}`, { width, height });
  await page.evaluate(({ x, z, H, zoom }) => {
    const { hero, enemies, fight, combat, warnings, U, THREE, renderer, camera } = fun, still = new THREE.Vector3(), view = document.querySelector('#view'), blank = new THREE.Scene(), black = new THREE.MeshBasicMaterial({ color: 0x14101a, side: THREE.DoubleSide });
    blank.background = new THREE.Color(0xe9e4da);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })); // hides whatever is under the ground
    floor.renderOrder = -1; blank.add(floor);
    let t = 60, far, e, began = null;
    const tick = () => { const d = fight.pace(1 / 120); t += d; U.uTime.value = t; warnings.update(t); combat.update(d, t); hero.update(d, t, still); enemies.update(d, t); };
    window.stage = async ([kind, away, set, state]) => {
      far = away;
      await enemies.bring([kind]);
      enemies.clear(); combat.clear(); t += 30; began = null;
      hero.place(x, z, H); hero.health.max = hero.health.current = 1e6;
      e = enemies.spawn(kind, x + Math.sin(H) * far, z + Math.cos(H) * far, { level: 1, elite: false }, true);
      e.heading = H + Math.PI; e.rouse(0);
      const home = e.pos.clone();
      for (let i = 0; i < 2400; i++) {
        if (began === null && !e.attacking) { Object.assign(e, i > 150 ? set : { reload: 9, hunger: 9, scared: 9, wait: 9, flopWait: 9, flashIn: 9 }); if (i === 151) e.wait = 0; e.pos.x = home.x; e.pos.z = home.z; e.vel.set(0, 0, 0); }
        tick();
        if (e.attacking && (!state || e.state === state)) { began = t; return true; }
      }
      return false;
    };
    window.until = (s) => { while (t - began < s) tick(); };
    window.draw = (as) => {
      const pink = [...warnings.mesh.children, ...enemies.hazards.meshes].map((o) => o.material);
      if (as !== 'color') for (const o of pink) o.visible = false;
      combat.kick.set(0, 0, 0);
      const c = e.pos.clone().lerp(hero.pos, Math.min(0.35, 0.8 / far));
      fun.frame(c.x, c.z, zoom, t);
      if (as === 'ink') {
        const { root, mesh, line } = e.body, sand = e.heap?.material, was = mesh.material, on = line.visible, from = root.parent;
        mesh.material = black; line.visible = false; blank.add(root); floor.position.copy(e.pos).y -= 0.04; if (e.heap) e.heap.material = black;
        renderer.setRenderTarget(null); renderer.render(blank, camera);
        mesh.material = was; if (e.heap) e.heap.material = sand; line.visible = on; from.add(root);
      }
      const url = view.toDataURL('image/jpeg', 0.93);
      for (const o of pink) o.visible = true;
      return url;
    };
  }, { x, z, H: +(flags.way ?? 1.2), zoom: +(flags.zoom ?? 0.5) });
  for (let job; (job = queue.shift());) {
    if (!(await page.evaluate((a) => window.stage(a), ATTACKS[job.row]))) throw new Error(`${job.row} never began`);
    for (const [c, s] of see.entries()) {
      if (s > 0) await page.evaluate((s) => window.until(s), s);
      for (const a of as) savePicture(`${out}/${a}-${job.i}-${c}.jpg`, await page.evaluate((a) => window.draw(a), a));
    }
  }
  await page.close();
};
await Promise.all(rows.length > 1 ? [worker(), worker()] : [worker()]);
await browser.close();
for (const a of as) {
  const files = rows.flatMap((_, i) => see.flatMap((_, c) => ['-i', `${out}/${a}-${i}-${c}.jpg`])), n = rows.length * see.length;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files, '-filter_complex', n > 1 ? `xstack=inputs=${n}:layout=${rows.flatMap((_, i) => see.map((_, c) => `${c * width}_${i * height}`)).join('|')}` : 'null', '-q:v', '3', `${out}-${a}.jpg`]);
  console.log(`${rows.join(', ')} -> ${out}-${a}.jpg`);
}
