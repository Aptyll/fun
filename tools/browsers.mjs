// Plays the built game in a real desktop browser, through the driver its maker ships (WebDriver), and fails when something a player would notice is broken.
// tools/check.mjs goes deeper but only knows Chrome. This one asks the questions whose answers differ between browsers.
// Usage: npm run build && node tools/browsers.mjs firefox        or chrome, edge, safari, webkit (WebKitGTK, the closest thing to Safari on Linux)
//        node tools/browsers.mjs firefox play                    one part again: play, sizes or maps
//        SCALE=1.5 node tools/browsers.mjs firefox sizes         as on a screen set to 150%
// Drivers are looked for on the PATH and where GitHub's machines keep them. FIREFOX_BINARY and the like pick another copy of the browser.
// NO_DRAW=1 leaves out the drawing in the play part, where software drawing takes seconds a frame. NO_SPEAKERS=1 is for Firefox on a machine
// without any sound device, where it never starts sound.
// Pictures land in shots/browsers/<name>/.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { serve } from './serve.mjs';

const env = process.env, [name = '', ...asked] = process.argv.slice(2);
const scale = env.SCALE; // pretends the screen is this sharp, such as 1.5 or 2, in Chrome, Edge and Firefox
// SOFTWARE_GL=1 is for machines without a graphics card where the browser would otherwise refuse 3D
const software = env.SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [];
const chromium = (key, binary) => ({ [key]: { args: [...software, ...(scale ? [`--force-device-scale-factor=${scale}`] : []), ...(env.HEADLESS ? ['--headless=new'] : []), ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])], ...(binary && { binary }) } });
const BROWSERS = {
  chrome: { driver: 'chromedriver', dir: env.CHROMEWEBDRIVER, port: (p) => [`--port=${p}`], caps: { browserName: 'chrome', ...chromium('goog:chromeOptions', env.CHROME_BINARY) } },
  edge: { driver: 'msedgedriver', dir: env.EDGEWEBDRIVER, port: (p) => [`--port=${p}`], caps: { browserName: 'MicrosoftEdge', ...chromium('ms:edgeOptions', env.EDGE_BINARY) } },
  firefox: { driver: 'geckodriver', dir: env.GECKOWEBDRIVER, port: (p) => ['--port', `${p}`], caps: { browserName: 'firefox', 'moz:firefoxOptions': { prefs: { ...(scale && { 'layout.css.devPixelsPerPx': scale }), ...(env.SOFTWARE_GL && { 'webgl.force-enabled': true, 'webgl.angle.force-warp': true }) }, args: env.HEADLESS ? ['-headless'] : [], ...(env.FIREFOX_BINARY && { binary: env.FIREFOX_BINARY }) } } },
  safari: { driver: 'safaridriver', port: (p) => ['-p', `${p}`], caps: { browserName: 'safari' } },
  webkit: { driver: 'WebKitWebDriver', port: (p) => [`--port=${p}`], caps: { 'webkitgtk:browserOptions': { binary: env.WEBKIT_BINARY ?? '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } },
};
const browser = BROWSERS[name];
if (!browser) { console.error(`Say which browser: ${Object.keys(BROWSERS).join(', ')}.`); process.exit(2); }
const OUT = `shots/browsers/${name}`;
mkdirSync(OUT, { recursive: true });

// ------------------------------------------------------------------ results

const started = Date.now(), results = [];
const report = (what, problem, note = '') => {
  results.push({ what, problem });
  console.log(`${((Date.now() - started) / 1000).toFixed(0).padStart(3)}s ${problem ? 'FAIL' : 'ok  '} ${what}${note && `  (${note})`}${problem ? `\n          ${problem}` : ''}`);
};
/** Runs one check. It fails by throwing, and may return a note to print. */
async function check(what, run) { try { report(what, '', (await run()) ?? ''); return true; } catch (e) { report(what, `${e.message ?? e}`.split('\n    at ')[0]); return false; } }
const must = (ok, why) => { if (!ok) throw new Error(why); };

// ------------------------------------------------------------------ the browser, over plain WebDriver

const freePort = () => new Promise((r) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });
const port = await freePort(), driver = spawn(browser.dir ? join(browser.dir, browser.driver) : browser.driver, browser.port(port), { stdio: ['ignore', 'ignore', env.VERBOSE ? 'inherit' : 'ignore'] });
driver.on('error', (e) => { console.error(`Could not start ${browser.driver}: ${e.message}`); process.exit(2); });

let session = '';
async function call(method, path, body) {
  const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(240000) });
  const { value } = await r.json();
  if (!r.ok) throw Object.assign(new Error(`${value.error}: ${value.message}`), { code: value.error });
  return value;
}
const get = (path) => call('GET', `/session/${session}${path}`), post = (path, body = {}) => call('POST', `/session/${session}${path}`, body);
/** Runs a function in the page and waits for what it returns. */
async function run(f, ...args) {
  const r = await post('/execute/async', { args, script: `const a=[...arguments],done=a.pop();Promise.resolve().then(()=>(${f})(...a)).then((v)=>done({v}),(e)=>done({e:String(e)+' '+(e&&e.stack||'')}));` });
  if (r.e) throw new Error(r.e);
  return r.v;
}
async function until(what, test, arg = null, seconds = 60) {
  for (const end = Date.now() + seconds * 1000; ;) {
    if (await run(test, arg)) return;
    if (Date.now() > end) throw new Error(`${what} (waited ${seconds} s)`);
    await wait(150);
  }
}
const act = (type, id, actions, more = {}) => post('/actions', { actions: [{ type, id, actions, ...more }] });
const KEY = { enter: '\uE007', escape: '\uE00C', space: '\uE00D', down: '\uE015' };
const key = { down: (k) => act('key', 'keys', [{ type: 'keyDown', value: KEY[k] ?? k }]), up: (k) => act('key', 'keys', [{ type: 'keyUp', value: KEY[k] ?? k }]) };
/** In one go, because Safari's driver seems to lose a release that comes in a call of its own. */
key.hold = (k, ms) => act('key', 'keys', [{ type: 'keyDown', value: KEY[k] ?? k }, { type: 'pause', duration: ms }, { type: 'keyUp', value: KEY[k] ?? k }]);
key.press = (k) => key.hold(k, 60);
const pointer = (...actions) => act('pointer', 'mouse', actions, { parameters: { pointerType: 'mouse' } });
/** WebKitGTK's driver lets go of the left button whichever was down, so there the X server moves the mouse (needs xdotool). */
const xmouse = async (...actions) => {
  await run(() => { window.__at = null; addEventListener('pointermove', (e) => { window.__at = [e.screenX - e.clientX, e.screenY - e.clientY]; }, { once: true, capture: true }); });
  await pointer(move(5, 5)); await pointer(move(9, 9));
  await until('The mouse could not be placed', () => window.__at);
  const [ox, oy] = await run(() => window.__at);
  execFileSync('xdotool', actions.flatMap((a) => (a.type === 'pointerMove' ? ['mousemove', `${a.x + ox}`, `${a.y + oy}`] : [a.type === 'pointerDown' ? 'mousedown' : 'mouseup', `${a.button + 1}`]).concat('sleep', '0.05')));
};
const mouse = name === 'webkit' ? xmouse : pointer;
const move = (x, y) => ({ type: 'pointerMove', duration: 0, x: Math.round(x), y: Math.round(y) }), press = (button) => ({ type: 'pointerDown', button }), lift = (button) => ({ type: 'pointerUp', button });
const click = async (selector, i = 0) => { const [x, y] = await run((s, i) => { const b = document.querySelectorAll(s)[i].getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, selector, i); await mouse(move(x, y), press(0), lift(0)); };
const picture = async (file) => { const data = await get('/screenshot'); writeFileSync(`${OUT}/${file}.png`, Buffer.from(data, 'base64')); };
/** Makes the page itself, not the window around it, this size. Returns the size it really got: small screens and some browsers refuse. */
async function resize(w, h) {
  const inner = () => run(() => [innerWidth, innerHeight]);
  for (let i = 0; i < 3; i++) {
    const [iw, ih] = await inner(), r = await get('/window/rect');
    if (iw === w && ih === h) break;
    await post('/window/rect', { width: r.width + w - iw, height: r.height + h - ih });
    await wait(400);
  }
  return inner();
}

/** Runs before the game does: notes everything that goes wrong, and any browser menu that opens over the game. */
const WATCH = `(()=>{const w=window.__wrong=[],say=(x)=>w.push((x&&x.stack?x.message+' '+x.stack:String(x&&x.message||x)).slice(0,600));window.__warned=[];
addEventListener('error',(e)=>say(e.error||e.message||'a file did not load: '+(e.target.src||e.target.href)),true);addEventListener('unhandledrejection',(e)=>say(e.reason));
for(const [k,to] of [['error',w],['warn',window.__warned]]){const real=console[k];console[k]=(...a)=>{to.push(a.map((x)=>x&&x.stack||String(x)).join(' ').slice(0,600));real.apply(console,a);};}
window.__keys=[];for(const k of ['keydown','keyup'])addEventListener(k,(e)=>window.__keys.push(k+' '+e.code+(e.repeat?' again':'')),true);
window.__menus=0;addEventListener('contextmenu',(e)=>{if(!e.defaultPrevented)window.__menus++;});})();`;
/** Everything but the drawing itself: shaders still compile and the game still runs. */
const BLIND = `for(const f of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements'])WebGL2RenderingContext.prototype[f]=()=>{};`;
const missing = [];
const server = await serve(0, (path, status) => { if (status === 404 && path !== '/favicon.ico') missing.push(path); }, WATCH + (env.NO_DRAW && asked.join() === 'play' ? BLIND : ''));
const visit = (query) => post('/url', { url: `http://127.0.0.1:${server.address().port}/?${query}` });
const clean = async () => { const wrong = [...missing.map((m) => `missing file ${m}`), ...await run(() => window.__wrong)]; missing.length = 0; must(!wrong.length, [...new Set(wrong)].slice(0, 5).join('\n          ')); const n = await run(() => window.__warned); return n.length ? `warnings: ${[...new Set(n)].slice(0, 3).join(' | ')}` : ''; };
const loaded = () => until('The loading screen never lifted', () => window.fun && document.querySelector('#veil')?.classList.contains('gone'), null, 150).catch(async (e) => { throw new Error(`${e.message}. ${(await run(() => window.__wrong)).join(' | ')}`); });
/** Without a graphics card a frame takes about a second at full quality. */
const light = () => run(() => { const { shadow } = places.sun; shadow.mapSize.set(256, 256); shadow.map?.dispose(); shadow.map = null; });

// ------------------------------------------------------------------ the checks

/** As a player gets it: title, keys, mouse, sound, saving, full screen, controller. */
async function play() {
  await visit('debug');
  await run(() => { localStorage.clear(); localStorage.setItem('fun.settings', '{"quality":"low","moveWith":"mouse"}'); }); // so that clicking the ground is tested too
  await resize(560, 320);
  await visit('debug');
  if (!await check('the game starts', loaded)) return;
  await light();
  await check('no sound before the player does something', async () => must(await run(() => fun.mixer.ctx === null), 'Sound was started on arrival, which browsers refuse'));
  await picture('title');
  await check('Enter leads from the title into the game', async () => {
    const open = () => document.querySelector('.ui-screen:not([hidden]):not([inert])')?.dataset.screen ?? null; // the title, then the choice of a hero
    let pages = 0;
    for (; pages < 8 && await run(open); pages++) { await key.press('enter'); await wait(1500); }
    const left = await run(open);
    must(!left, `The "${left}" screen was still open after pressing Enter ${pages} times`);
    return `${pages} presses`;
  });
  await check('two key presses skip the opening', async () => {
    await until('No opening scene began', () => fun.stage.on, null, 20);
    for (let i = 0; i < 12 && await run(() => fun.stage.on); i++) { await key.press('space'); await wait(1500); }
    await until('The opening went on after pressing Space again and again', () => !fun.stage.on && !fun.input.paused, null, 20);
  });
  if (env.NO_SPEAKERS) await check('sound left out, as this machine has no sound device', () => run(async () => `${(await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput').length} outputs, sound is ${fun.mixer.ctx?.state}`));
  else await check('sound starts with the first key', async () => {
    await until('The browser kept the sound switched off', () => fun.mixer.ctx?.state === 'running', null, 20);
    const t = await run(() => fun.mixer.ctx.currentTime);
    await until('The sound clock stands still', (t) => fun.mixer.ctx.currentTime > t + 0.3, t, 10);
    return run(() => `${fun.mixer.ctx.sampleRate} Hz`);
  });
  await check('every recording can be decoded', () => run(async () => {
    const list = ['music/amber_road.mp3', 'music/above_the_mist.mp3', 'music/sparks_on_the_road.mp3'], out = [];
    for (const f of list) { const r = await fetch(f), b = await fun.mixer.ctx.decodeAudioData(await r.arrayBuffer()); out.push(b.duration.toFixed(0)); }
    return `music of ${out.join(', ')} s`;
  }));
  if (!env.NO_SPEAKERS) await check('something is heard', () => run(async () => {
    const { ctx } = fun.mixer, ear = ctx.createAnalyser(), d = new Float32Array(ear.fftSize);
    fun.mixer.out('effects').connect(ear);
    // drawing without a graphics card leaves seconds between two looks at the sound, so it waits meanwhile
    const real = window.requestAnimationFrame; const held = []; let loud = 0;
    window.requestAnimationFrame = (f) => { held.push(f); return 0; };
    for (let i = 0, end = performance.now() + 25000; performance.now() < end && loud < 0.003; i++) {
      if (i % 20 === 0) { fun.sounds.play('ui.open'); fun.sounds.play('break.wood'); }
      await new Promise((r) => setTimeout(r, 50));
      ear.getFloatTimeDomainData(d);
      loud = Math.max(loud, ...d.map(Math.abs));
    }
    window.requestAnimationFrame = real;
    held.forEach((f) => real(f));
    if (loud < 0.003) throw new Error('A sound effect was played, but nothing came out');
    return `peak ${loud.toFixed(3)}`;
  }));

  const at = () => run(() => [fun.hero.pos.x, fun.hero.pos.z]), idle = () => until('The hero never stopped', () => !fun.hero.doing && fun.input.move.lengthSq() === 0, null, 40);
  await run(() => { document.querySelector('#sign').remove(); });
  const heard = async (e) => { throw new Error(`${e.message}. The page heard: ${await run(() => window.__keys.join(', '))}. Open: ${await run(() => [...document.querySelectorAll('.ui-screen:not([hidden])')].map((s) => s.dataset.screen).join() || 'nothing')}`); };
  await check('D walks right', async () => {
    const [x] = await at();
    if (name === 'safari') await key.hold('d', 1500); // real graphics there, so this is long enough
    else await key.down('d');
    await until('Holding D did not move the hero', (x) => fun.hero.pos.x > x + 0.3, x).catch(heard).finally(() => name !== 'safari' && key.up('d'));
    await until('The hero kept walking after D was let go', () => fun.input.move.lengthSq() === 0, null, 10).catch(heard);
  });
  const [w, h] = await run(() => [innerWidth, innerHeight]);
  await check('a click walks there', async () => {
    const [x] = await at();
    await mouse(move(w * 0.3, h * 0.5), press(0), lift(0));
    await until('Clicking the ground did not move the hero', (x) => fun.hero.pos.x < x - 0.3, x);
    await idle();
  });
  await run(() => { window.__acts = []; fun.fight.on('act', (a) => { if (a.hero === fun.hero) window.__acts.push(a.move); }); }); // a short move is easily over before a slow machine looks
  await check('the right button strikes and opens no browser menu', async () => {
    await mouse(move(w * 0.7, h * 0.5), press(2), lift(2));
    await until('Nothing began', () => window.__acts.includes('whirl'));
    must(await run(() => !['attack', 'skill1', 'skill2', 'skill3'].some((a) => fun.input.isHeld(a))), 'The game still thinks the button is down');
    must(await run(() => window.__menus === 0), "The browser's own menu opened over the game");
    await until('The attack never ended', () => !fun.hero.doing, null, 40);
  });
  /** Back to the start: a dodge or two leads onto the teleporter beside it, and its journey would swallow the next keys. */
  const home = () => run(() => { const { spawn } = places.world.map; fun.hero.place(spawn.x, spawn.z, spawn.heading); });
  await check('Space dodges, F attacks', async () => {
    await home();
    await key.press('space');
    await until('No dodge', () => window.__acts.includes('roll')).catch(heard);
    await until('The dodge never ended', () => !fun.hero.doing, null, 40);
    await key.press('f');
    await until('No attack', () => window.__acts.includes('slash')).catch(heard);
    await until('The swing never ended', () => !fun.hero.doing, null, 40);
  });
  if (name !== 'safari') await check('keys are let go when the window loses focus', async () => {
    await home();
    await key.down('d');
    await until('Holding D did nothing', () => fun.input.move.x > 0);
    await run(() => { dispatchEvent(new Event('blur')); });
    await until('The hero kept walking', () => fun.input.move.x === 0, null, 10).finally(() => key.up('d'));
  });
  await check('a (simulated) controller walks and attacks', async () => {
    await run(() => {
      const pad = window.__pad = { index: 0, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    });
    await wait(2500);
    await run(() => { __pad.axes = [-1, 0, 0, 0]; });
    await until('The stick did nothing', () => fun.input.device === 'gamepad' && fun.input.move.x < -0.9);
    await run(() => { __pad.axes = [0, 0, 0, 0]; __pad.buttons[2] = { pressed: true, value: 1 }; });
    await until('X did not attack', () => fun.hero.doing === 'slash');
    await run(() => { delete navigator.getGamepads; });
    await until('The attack never ended', () => !fun.hero.doing, null, 40);
    return run(() => (typeof navigator.getGamepads === 'function' ? 'this browser has controller support' : (() => { throw new Error('This browser has no controller support'); })()));
  });

  const settings = async () => {
    await click('[data-screen=pause] .ui-item', await run(() => [...document.querySelectorAll('[data-screen=pause] .ui-item')].findIndex((b) => b.textContent === 'Settings')));
    await until('No settings', () => document.querySelector('[data-screen=settings]:not([hidden])'), null, 20);
  };
  await check('Escape pauses, and the settings open with the mouse', async () => {
    await home();
    await key.press('escape');
    await until('No pause menu', () => document.querySelector('[data-screen=pause]:not([hidden])'), null, 20).catch(async (e) => { throw new Error(`${e.message}: ${await run(() => `map ${places.world.map.id}, hero at ${fun.hero.pos.x.toFixed(1)}, ${fun.hero.pos.z.toFixed(1)}, loading screen ${document.querySelector('#veil').className || 'up'}, open: ${[...document.querySelectorAll('.ui-screen:not([hidden])')].map((s) => s.dataset.screen)}`)}`); });
    await settings();
    await wait(500);
    await picture('settings');
  });
  await check('full screen', async () => {
    const row = await run(() => [...document.querySelectorAll('[data-screen=settings] .ui-choices')].findIndex((e) => e.getAttribute('aria-label') === 'Full screen'));
    must(row >= 0, 'The settings offer no full screen');
    const on = await run(() => { const all = [...document.querySelectorAll('[data-screen=settings] .ui-item')]; return all.indexOf(document.querySelector('[aria-label="Full screen"] .ui-item:last-child')); });
    await click('[data-screen=settings] .ui-item', on);
    await until('It did not go full screen', () => document.fullscreenElement, null, 20);
    await wait(1500);
    await until('The picture does not fill the screen', () => { const c = document.querySelector('#view').getBoundingClientRect(); return Math.abs(c.width - innerWidth) < 1 && Math.abs(c.height - innerHeight) < 1; }, null, 10);
    const size = await run(() => `${innerWidth}x${innerHeight}`);
    for (let i = 0; i < 3 && await run(() => !!document.fullscreenElement); i++) { await click('[data-screen=settings] .ui-item', on - 1); await wait(1500); } // a click can fall into the long first frame of a big picture drawn without a graphics card
    await until('It did not leave full screen', () => !document.fullscreenElement, null, 20);
    return size;
  });
  await check('leaving full screen in play pauses', async () => {
    await click('[data-screen=settings] [aria-label="Full screen"] .ui-item', 1);
    await until('It did not go full screen again', () => document.fullscreenElement, null, 20);
    for (let i = 0; i < 2; i++) { await key.press('escape'); await wait(400); } // out of the settings, out of the pause menu
    await until('The menus stayed open', () => !document.querySelector('.ui-screen:not([hidden]):not([inert])') || !document.fullscreenElement, null, 20);
    if (await run(() => !!document.fullscreenElement)) await run(() => document.exitFullscreen());
    await until('The game went on', () => document.querySelector('[data-screen=pause]:not([hidden])'), null, 20);
    await settings();
  });
  await check('settings are remembered after a reload', async () => {
    await resize(560, 320);
    await click('[data-screen=settings] [aria-label="Quality"] .ui-item', 2);
    await run(() => { const s = document.querySelector('.ui-slider'); s.value = '40'; s.dispatchEvent(new Event('input', { bubbles: true })); });
    const saved = await run(() => ({ ...localStorage }));
    await visit('debug&play');
    await loaded();
    must(await run(() => fun.mixer.volume('music') === 0.4 && JSON.parse(localStorage.getItem('fun.settings')).quality === 'medium'), `Saved ${JSON.stringify(saved)}, but the next visit did not have it`);
  });
  await check('no errors while playing', clean);
}

/** Window shapes people have, and what has to stay visible in them. */
async function sizes() {
  await visit('debug&play');
  await run(() => { localStorage.setItem('fun.settings', '{"quality":"low"}'); });
  await visit('debug&play');
  if (!await check('the game starts for the size checks', loaded)) return;
  await light();
  for (const [w, h] of [[1920, 1000], [1366, 650], [1280, 720], [1000, 900], [700, 420]]) {
    await check(`window ${w}x${h}`, async () => {
      const [iw, ih] = await resize(w, h);
      const bad = await run(async () => {
        // drawing without a graphics card leaves seconds between frames, and browsers report a new size with a frame
        const fits = () => { const { width, height } = document.querySelector('#view'); return Math.abs(width / height / (innerWidth / innerHeight) - 1) < 0.02; };
        for (let i = 0; i < 100 && !fits(); i++) await new Promise((r) => setTimeout(r, 200));
        const wrong = [], c = document.querySelector('#view'), r = c.getBoundingClientRect(), shape = c.width / c.height / (innerWidth / innerHeight);
        if (Math.abs(r.width - innerWidth) > 1 || Math.abs(r.height - innerHeight) > 1) wrong.push(`the picture is ${r.width}x${r.height} in a window of ${innerWidth}x${innerHeight}`);
        if (Math.abs(shape - 1) > 0.02) wrong.push(`the picture is stretched by ${((shape - 1) * 100).toFixed(0)}%`);
        const boxes = ['#hud', '#hud .xp', ...[...document.querySelectorAll('#hud .place')].map((p) => `#hud [data-move=${p.dataset.move}]`)].map((s) => [s, document.querySelector(s).getBoundingClientRect()]);
        for (const [s, b] of boxes) if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) wrong.push(`${s} is partly outside the window`);
        if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) wrong.push('the page scrolls');
        return wrong.join('; ');
      });
      await picture(`size-${w}x${h}`);
      must(!bad, bad);
      return `got ${iw}x${ih} at ${await run(() => `${devicePixelRatio}x, picture ${document.querySelector('#view').width}x${document.querySelector('#view').height}`)}`;
    });
  }
  await check('no errors while resizing', clean);
}

/** Every map at full quality: does this browser's graphics layer accept all the shaders, and is there a picture? */
async function maps() {
  await visit('still');
  await run(() => { localStorage.clear(); });
  await resize(640, 360);
  await visit('still');
  if (!await check('the maps page starts', () => until('It never became ready', () => document.documentElement.dataset.ready === '1', null, 200))) return;
  await check('graphics', () => run(() => {
    const gl = fun.renderer.getContext(), i = gl.getExtension('WEBGL_debug_renderer_info');
    return `${gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}; ${gl.getParameter(gl.MAX_SAMPLES)} samples; ${gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)} textures a shader`;
  }));
  for (const [id, first] of await run(() => Object.keys(places.MAPS).map((id) => [id, places.world.map.id === id]))) {
    await check(`map ${id}`, async () => {
      if (!first) await run((id) => fun.travel(id).then(() => {}), id);
      const { data, mean, spread, error } = await run(() => {
        const { spawn } = places.world.map, view = document.querySelector('#view'), gl = fun.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        while (gl.getError()); // earlier trouble is not this map's
        fun.shot({ x: spawn.x, z: spawn.z, h: spawn.heading });
        const error = gl.getError();
        const px = new Uint8Array(w * h * 4), l = []; // straight from the graphics card: Safari refuses to read a copy on a second canvas
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let i = 0; i < px.length; i += 4 * 97) l.push(px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11);
        const mean = l.reduce((a, b) => a + b) / l.length;
        return { data: view.toDataURL('image/jpeg', 0.9), mean, spread: Math.sqrt(l.reduce((a, b) => a + (b - mean) ** 2, 0) / l.length), error };
      });
      writeFileSync(`${OUT}/map-${id}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
      must(!error, `The graphics layer reported error 0x${error.toString(16)}`);
      must(mean > 6 && mean < 245 && spread > 5, `The picture is almost one flat colour (brightness ${mean.toFixed(0)}, spread ${spread.toFixed(1)} of 255)`);
      return `brightness ${mean.toFixed(0)}, spread ${spread.toFixed(0)}`;
    });
  }
  await check('no errors on the maps', clean);
}

// ------------------------------------------------------------------ run

const parts = { play, sizes, maps }, unknown = asked.filter((a) => !parts[a]);
if (unknown.length) { console.error(`No part called ${unknown.join(', ')}. Choose from ${Object.keys(parts).join(', ')}.`); driver.kill(); process.exit(2); }
try {
  for (let i = 0; ; i++) { try { await call('GET', '/status'); break; } catch (e) { if (i > 100) throw e; await wait(100); } }
  const { sessionId, capabilities: c } = await call('POST', '/session', { capabilities: { alwaysMatch: { ...browser.caps, timeouts: { script: 200000, pageLoad: 120000 } } } });
  session = sessionId;
  console.log(`${c.browserName} ${c.browserVersion} on ${c.platformName}`);
  for (const [n, part] of Object.entries(parts)) if (!asked.length || asked.includes(n)) await part().catch((e) => report(`${n} ran to the end`, `${e.message ?? e}`));
} catch (e) { report('the browser runs', `${e.message ?? e}`); }
if (session) await call('DELETE', `/session/${session}`).catch(() => {});
driver.kill();
server.close();
const failed = results.filter((r) => r.problem);
console.log(failed.length ? `\n${failed.length} of ${results.length} checks failed in ${name}: ${failed.map((r) => r.what).join('; ')}` : `\nAll ${results.length} checks passed in ${name}.`);
process.exit(failed.length ? 1 : 0);
