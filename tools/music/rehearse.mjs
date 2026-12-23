// Plays a scripted scene through the game's own music code, faster than real time, and writes what comes out as a WAV file.
// Usage: node tools/music/rehearse.mjs [scene] [out.wav]   (needs playwright and a running `npm run dev`; --url= for another address)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));

// [second, what]: a number is the heat from then on, a word is a call. The start of the exploration piece can be skipped with `from`.
const SCENES = {
  fight: { from: 27, seconds: 78, script: [[16, 0.35], [24, 1], [44, 0], [44.1, 'won']] },
  brief: { from: 48, seconds: 46, script: [[10, 0.35], [13, 0]] }, // over before it is thick, and not declared won
  again: { from: 48, seconds: 60, script: [[8, 1], [16, 0], [16.1, 'won'], [22, 1], [30, 0]] }, // new enemies during the ending
  fall: { from: 27, seconds: 40, script: [[8, 1], [16, 'fall']] },
  boss: { from: 118, seconds: 124, script: [[1, 'near'], [8, 'start'], [38, 2], [64, 3], [90, 'calm']] },
  // each piece from end to end, for listening
  sparks: { from: 27, seconds: 90, script: [[3, 1], [70, 0], [70.1, 'won']] },
  gatewarden: { from: 27, seconds: 184, script: [[0.5, 'near'], [3, 'start'], [53, 2], [100, 3], [147, 'calm']] },
  snuffer: { boss: 'snuffer', from: 27, seconds: 208, script: [[0.5, 'near'], [3, 'start'], [56, 2], [57, 'light 0'], [66, 'light 0.33'], [74, 'light 0.67'], [82, 'light 1'], [104, 3], [105, 'light 0'], [112, 'light 0.33'], [118, 'light 1'], [147, 'calm'], [147.1, 'prepare'], [158, 'ending']] }, // and into the ending
  ending: { from: 27, seconds: 80, script: [[1, 'prepare'], [5, 'ending']] },
  skipped: { from: 27, seconds: 50, script: [[1, 'prepare'], [5, 'ending'], [21, null]] },
  bellfrost: { from: 27, seconds: 60, script: [[8, 'to bellfrost'], [34, 0.5], [40, 0], [40.1, 'won']] }, // the map's own theme takes over, a fight interrupts it, and it returns
  // a sleeping village: nothing, the scene, and then its own tune, which had been waiting
  hearthwick: { from: 27, seconds: 112, script: [[4, 'to hearthwick asleep'], [14, 'prepare relight'], [16, 'relight'], [23, 'to hearthwick'], [70, null]] },
  relightcut: { from: 27, seconds: 60, script: [[4, 'to hearthwick asleep'], [6, 'prepare relight'], [8, 'relight'], [16, 'to hearthwick'], [32, null]] },
  tour: { from: 27, seconds: 75, script: [[4, 'to moonwater'], [28, 'to reach'], [52, 'to glasswood']] },
  bossfall: { from: 27, seconds: 50, script: [[0.5, 'near'], [4, 0.5], [12, 'start'], [31, 0], [32, 'reset']] },
};
const name = args[0] ?? 'fight', scene = SCENES[name], out = args[1] ?? `shots/${name}.wav`;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() !== 'debug') console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => { console.log('[pageerror]', e.message); process.exitCode = 1; });
await page.goto(`${flags.url ?? 'http://localhost:5173/'}credits.html`);
const [log, data] = await page.evaluate(async ({ from, seconds, script, boss = 'gatewarden' }) => {
  const RATE = 48000, STEP = 0.1;
  const ctx = new OfflineAudioContext(2, seconds * RATE, RATE), log = [];
  Object.defineProperty(ctx, 'state', { value: 'running' }); // it pauses for every step of the script, which the game must not notice
  window.AudioContext = function () { return ctx; };
  // the exploration piece starts partway in, so scenes stay short
  const start = AudioBufferSourceNode.prototype.start;
  let skipped = false;
  const { mixer } = await import('/src/audio/mixer.ts');
  const { Music } = await import('/src/audio/music.ts');
  const music = new Music();
  const heard = {};
  music.follow({ on: (what, run) => { heard[what] = run; } });
  mixer.wake();
  mixer.master.gain.value = 1;
  const until = async (ok) => { for (let i = 0; i < 600 && !ok(); i++) await new Promise((r) => setTimeout(r, 50)); };
  AudioBufferSourceNode.prototype.start = function (at, offset = 0, ...rest) {
    if (!skipped) { skipped = true; start.call(this, at, from, ...rest); return; }
    log.push(`${ctx.currentTime.toFixed(2)}: ${this.loop ? 'loop' : 'plays'} at ${at.toFixed(3)} from ${offset.toFixed(2)} of a ${this.buffer.duration.toFixed(0)} s recording`);
    start.call(this, at, offset, ...rest);
  };
  await until(() => music.walk?.voice);
  music.walk.from -= from;
  await until(() => music.tapes.sparks_on_the_road);
  await music.tapes.sparks_on_the_road;
  let heat = 0;
  const todo = [...script];
  for (let i = 1; i < seconds / STEP; i++) void ctx.suspend(i * STEP).then(async () => {
    while (todo.length && ctx.currentTime >= todo[0][0] - 1e-6) {
      const what = todo.shift()[1];
      log.push(`${ctx.currentTime.toFixed(2)}: -- ${what}`);
      if (String(what).startsWith('prepare')) { music.prepare(what.split(' ')[1] ?? 'ending'); await Promise.all(Object.values(music.tapes)); }
      else if (what === 'ending' || what === 'relight' || what === null) { void music.scene(what); await new Promise((r) => setTimeout(r, 20)); }
      else if (String(what).startsWith('to ')) { const [map, asleep] = what.slice(3).split(' '); music.visit(map, !!asleep); if (!asleep) await until(() => music.walk && (music.staged || music.walk.voice)); }
      else if (what === 'won') music.won();
      else if (what === 'fall') { heat = 0; heard.death({ target: { side: 'hero' } }); }
      else if (typeof what === 'number' && what <= 1) heat = what;
      else String(what).startsWith('light ') ? music.bossLight(+what.slice(6)) : music.bossFight(boss, what);
      if (what === 'near') await (boss === 'snuffer' ? music.tapes.the_great_snuffer : music.tapes.the_gatewarden);
      await new Promise((r) => setTimeout(r, 0));
    }
    if (heat) music.fight(heat);
    music.update(STEP);
    await new Promise((r) => setTimeout(r, 0));
    void ctx.resume();
  });
  const sound = await ctx.startRendering();
  const [l, r] = [sound.getChannelData(0), sound.getChannelData(1)], pcm = new Int16Array(l.length * 2);
  for (let i = 0; i < l.length; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; }
  const url = await new Promise((done) => { const f = new FileReader(); f.onload = () => done(f.result); f.readAsDataURL(new Blob([pcm])); });
  return [log, url.slice(url.indexOf(',') + 1)];
}, scene);
await browser.close();
const pcm = Buffer.from(data, 'base64'), head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(48000, 24); head.writeUInt32LE(192000, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
writeFileSync(out, Buffer.concat([head, pcm]));
console.log(log.join('\n'));
