// What enemies do before they notice anybody, as pictures: a row for each one that is busy on a map, a column for every moment of its round. Game size, the hero as far off as the edge of the screen.
// Usage: node tools/lives.mjs [nest ...] [--map=autumn] [--see=0.5,2,...] [--as=color,ink] [--from=1.6] [--zoom=0.5] [--size=300x260] [--near] [--out=shots/lives]
// --see: seconds into the round (left out: six spread over it). --from: where the hero stands seen from the fight, in radians. --zoom=0.5 goes close to them instead. --near brings the hero so close that they look up, then wakes them: seconds count from there.
// `ink` draws them in plain black. (needs playwright, ffmpeg and a running `npm run dev`)
import { execFileSync } from 'node:child_process';
import { flags, names, openBrowser, openGame, savePicture, size } from './lib/game.mjs';
const { width, height } = size('300x260'), out = flags.out ?? 'shots/lives', as = (flags.as ?? 'color,ink').split(',');
const browser = await openBrowser(), page = await openGame(browser, `still&map=${flags.map ?? 'autumn'}`, { width: 1280, height: 720 });
const found = await page.evaluate(async ({ names }) => {
  await fun.enemies.follow();
  window.busy = fun.enemies.all.filter((e) => e.life);
  window.shown = busy.filter((e) => !names.length || names.includes(e.life.plan.does));
  return shown.map((e) => ({ does: e.life.plan.does, long: e.life.act.long }));
}, { names });
if (!found.length) throw new Error('Nobody on this map is busy with that');
await page.evaluate(({ from, zoom, width, height, near, close }) => {
  const { hero, enemies, combat, warnings, U, THREE, renderer, camera } = fun, still = new THREE.Vector3(), view = document.querySelector('#view'), blank = new THREE.Scene(), black = new THREE.MeshBasicMaterial({ color: 0x14101a, side: THREE.DoubleSide });
  blank.background = new THREE.Color(0xe9e4da);
  const cut = Object.assign(document.createElement('canvas'), { width, height }), pen = cut.getContext('2d');
  let t = 60, e;
  const tick = () => { t += 1 / 60; U.uTime.value = t; warnings.update(t); combat.update(1 / 60, t); hero.health.current = hero.health.max; hero.update(1 / 60, t, still); enemies.update(1 / 60, t); };
  const stand = (d) => { const { at } = e.life.fight; hero.place(at[0] + Math.sin(from) * d, at[1] + Math.cos(from) * d, from + Math.PI); };
  let seen = 0, base = 0, since = 0;
  enemies.lull = (plan) => plan !== e.life.fight; // nobody else joins in
  window.meet = (i) => { e = shown[i]; stand(e.life.fight.wake + 5); for (let n = 0; n < 9; n++) tick(); stand(e.life.fight.wake + 1.7); e.life.t = 0; seen = 0; for (let n = 0; n < 60; n++) tick(); for (let n = 0; n < 2000 && e.life.t < e.life.act.long - 0.05; n++) tick(); if (near) { for (let n = 0; n < 2000 && (e.life.t > 4.6 || e.life.t < 4.5); n++) tick(); stand(e.life.fight.wake + 1); base = t; } since = t; };
  window.until = (s) => { while (t - since < s) { if (near && t - base > 0.9) { stand(e.life.fight.wake - 0.3); base = 1e9; } tick(); } };
  window.draw = (as) => {
    combat.kick.set(0, 0, 0);
    const c = close ? e.home : hero.pos; // close up it is in the middle
    fun.frame(c.x, c.z, zoom, t);
    const v = e.home.clone().setY(e.home.y + e.height * 0.45).project(camera), k = view.width / 1280;
    if (as === 'ink') {
      const all = busy.filter((o) => o.life.fight === e.life.fight), meshes = all.flatMap((o) => [o.body.mesh, ...Object.values(o.life.things)]), tops = all.flatMap((o) => [o.body.root, ...Object.values(o.life.things)]);
      const from = tops.map((o) => o.parent), was = meshes.map((m) => m.material), on = all.map((o) => o.body.line.visible);
      for (const m of meshes) m.material = black;
      for (const o of all) o.body.line.visible = false;
      blank.add(...tops);
      renderer.setRenderTarget(null); renderer.render(blank, camera);
      meshes.forEach((m, i) => { m.material = was[i]; }); all.forEach((o, i) => { o.body.line.visible = on[i]; }); tops.forEach((o, i) => from[i].add(o));
    }
    pen.fillStyle = '#888'; pen.fillRect(0, 0, width, height);
    pen.drawImage(view, ((v.x + 1) / 2) * view.width - (width / 2) * k, ((1 - v.y) / 2) * view.height - (height * 0.55) * k, width * k, height * k, 0, 0, width, height);
    return cut.toDataURL('image/jpeg', 0.93);
  };
}, { from: +(flags.from ?? -1.2), zoom: +(flags.zoom ?? 1), width, height, near: 'near' in flags, close: 'zoom' in flags });
const files = as.map(() => []);
for (const [i, { long }] of found.entries()) {
  const see = flags.see ? flags.see.split(',').map(Number) : [0, 1, 2, 3, 4, 5].map((n) => ((n + 0.5) / 6) * long);
  await page.evaluate((i) => meet(i), i);
  for (const [c, s] of see.entries()) {
    await page.evaluate((s) => until(s), s);
    for (const [n, a] of as.entries()) { const f = `${out}/${a}-${i}-${c}.jpg`; savePicture(f, await page.evaluate((a) => draw(a), a)); (files[n][i] ??= []).push(f); }
  }
}
await browser.close();
for (const [n, a] of as.entries()) {
  const all = files[n].flat(), cols = files[n][0].length;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...all.flatMap((f) => ['-i', f]), '-filter_complex', all.length > 1 ? `xstack=inputs=${all.length}:layout=${all.map((_, i) => `${(i % cols) * width}_${Math.floor(i / cols) * height}`).join('|')}` : 'null', '-q:v', '3', `${out}-${a}.jpg`]);
}
console.log(`${found.map((f) => f.does).join(', ')} -> ${as.map((a) => `${out}-${a}.jpg`).join(', ')}`);
