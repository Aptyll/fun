// Checks controller support with a simulated controller: reading, menus, hints and vibration, without the 3D world.
// Usage: node tools/gamepad.mjs [--shot=file.png]   (needs playwright and a running `npm run dev`)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 760, height: 520 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => { console.log('[pageerror]', e.message); process.exitCode = 1; });
await page.goto(`${flags.url ?? 'http://localhost:5173/'}credits.html`);
const results = await page.evaluate(async () => {
  const out = [], ok = (name, pass, got) => out.push([!!pass, name, pass ? '' : JSON.stringify(got)]);
  const shakes = [], make = (index, id, mapping = 'standard') => ({ index, id, mapping, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: (_, o) => { shakes.push(o); return Promise.resolve('complete'); } } });
  const X = make(0, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)'), P = make(1, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), N = make(2, '057e-2009-Pro Controller');
  let pads = [];
  navigator.getGamepads = () => pads;
  const set = (p, b, v = 1) => { p.buttons[b] = { pressed: v > 0.1, value: v }; };
  const { Pad, familyOf } = await import('/src/input/pad.ts');
  const { GamepadSource } = await import('/src/input/gamepad.ts');
  const { nameOf } = await import('/src/input/hints.ts');

  // --- reading
  const pad = new Pad();
  pad.poll(); ok('nothing connected reads as nothing', !pad.active && !pad.current, pad);
  set(X, 0); pads = [null, X]; pad.poll(); ok('a button held while plugging in is ignored', !pad.pressed(0) && !pad.held(0));
  set(X, 0, 0); pad.poll(); set(X, 0); pad.poll(); ok('a new press counts once', pad.pressed(0)); pad.poll(); ok('and is then only held', !pad.pressed(0) && pad.held(0)); set(X, 0, 0); pad.poll();
  { const q = new Pad(), Y = make(5, 'Xbox'); pads = [Y]; q.poll(); Y.axes = [1, 0, 0, 0]; q.poll(); ok('a stick alone is enough to pick a controller', q.active && q.move.x === 1, q.move); const s = make(6, 'Stuck'); s.axes = [-1, -1, -1, -1]; pads = [s]; const r = new Pad(); r.poll(); r.poll(); ok('a stick stuck at the rim from the start is ignored', !r.active); pads = [null, X]; }
  X.axes = [0.13, -0.12, 0.1, 0]; pad.poll(); ok('drift at rest does not walk', pad.move.push === 0 && !pad.active, pad.move);
  X.axes = [0.707, -0.707, 0, 0]; pad.poll(); ok('a full diagonal is full speed, not faster', Math.abs(Math.hypot(pad.move.x, pad.move.y) - 1) < 1e-6, pad.move);
  X.axes = [0.5, 0, 0, 0]; pad.poll(); ok('half a push walks slowly', pad.move.x > 0.3 && pad.move.x < 0.55, pad.move); X.axes = [0, 0, 0, 0];
  set(X, 7, 0.3); pad.poll(); const a = pad.held(7); set(X, 7, 0.6); pad.poll(); const b = pad.pressed(7); set(X, 7, 0.42); pad.poll(); ok('the trigger needs half a pull and does not flutter', !a && b && pad.held(7), [a, b]); set(X, 7, 0); pad.poll();
  const odd = make(3, 'Generic USB', ''); odd.axes = [0, 0, -1, -1]; pads = [odd]; pad.poll(); ok('an unknown layout does not aim by itself', pad.aim.push === 0); pads = [X, P];
  pad.poll(); pad.poll(); set(P, 2); pad.poll(); ok('a second controller takes over when pressed', pad.current === P && pad.family === 'playstation', pad.family); set(P, 2, 0);
  ok('names are recognised', ['Xbox Wireless Controller', 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', '057e-2009-Pro Controller', 'Mystery'].map(familyOf).join() === 'xbox,playstation,nintendo,xbox');
  ok('labels match the maker', [nameOf('dodge', 'xbox'), nameOf('dodge', 'playstation'), nameOf('dodge', 'nintendo'), nameOf('yes', 'nintendo')].join() === 'A,Cross,B,A');

  // --- the whole source, with the shared input
  const log = [], { Input } = await import('/src/input/input.ts'), input = new Input(), { press, release } = input;
  input.press = function (a, d) { log.push('+' + a); press.call(this, a, d); }; input.release = function (a) { log.push('-' + a); release.call(this, a); };
  document.body.innerHTML = `<style>body{background:#2b2433;color:#f3dfc6;font:18px Georgia;display:grid;gap:22px;justify-items:center;padding-top:26px}button{font:inherit;padding:8px 18px}[data-screen]{display:grid;grid-template-columns:repeat(3,120px);gap:8px}#one,#vol,#pick,#shut{grid-column:1/-1}</style>
    <p id="hint"><button-hint for="move">WASD</button-hint> to walk, <button-hint for="attack"></button-hint> to attack, <button-hint for="dodge"></button-hint> to dodge</p>
    <div data-screen="test" hidden style="display:none"><button id="one">Wide</button><button id="a">a</button><button id="b" autofocus>b</button><button id="c">c</button><button id="d">d</button><button disabled>no</button><button id="f">f</button>
    <input id="vol" type="range" value="50"><select id="pick"><option>low</option><option disabled>mid</option><option>high</option></select><button id="shut" data-back>Close</button></div>`;
  let now = 1000, paused = 0, bag = 0;
  const src = new GamepadSource(input), $ = (q) => document.querySelector(q), screen = $('[data-screen]');
  performance.now = () => now; input.on('pause', () => paused++); input.on('inventory', () => bag++); input.add(src);
  const hero0 = { x: 0, y: 0, z: 0 }, step = (ms = 16) => { now += ms; input.update(hero0); }, tap = (b, p = X) => { set(p, b); step(); set(p, b, 0); step(); };
  X.buttons.forEach((_, i) => set(X, i, 0)); pads = [X]; step(); step();
  ok('mouse and keyboard keep their hints', $('#hint').textContent.includes('WASD to walk, F to attack, Space to dodge'), $('#hint').textContent);
  set(X, 2); step(); step(); ok('attack is pressed once and stays held', log.join() === '+attack', log); set(X, 2, 0); step(); ok('and is let go', log.join() === '+attack,-attack', log);
  ok('hints switch to the controller', $('#hint svg[aria-label=X]') && !$('#hint').textContent.includes('WASD'));
  tap(9); tap(8); ok('Start pauses and View opens the inventory', paused === 1 && bag === 1);
  const V = { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); return this; }, normalize() { const l = Math.hypot(this.x, this.z); this.x /= l; this.z /= l; return this; } };
  X.axes = [0, -1, 1, 0]; step(); const go = src.steer(V), north = V.z; ok('pushing up walks up the screen while aiming right', go && north === -1 && src.aim(V) && V.x === 1, V); X.axes = [0, 0, 0, 0]; step(); ok('letting go stops both', !src.steer(V) && !src.aim(V));

  // --- the player's own buttons
  const { buttons } = await import('/src/input/bindings.ts'), { set: pick } = await import('/src/game/settings.ts');
  buttons.give('attack', 0, 0); log.length = 0; tap(0); tap(2); ok('changed buttons swap', log.join() === '+attack,-attack,+dodge,-dodge', log); ok('and the hints follow', $('#hint svg[aria-label=A]'));
  buttons.reset(); pick('swapSticks', true); X.axes = [0, -1, 1, 0]; step(); ok('sticks can swap', src.steer(V) && V.x === 1 && src.aim(V) && V.z === -1, V); pick('swapSticks', false); X.axes = [0, 0, 0, 0]; step();

  // --- menus
  log.length = 0;
  set(X, 7); step(); screen.style.display = ''; screen.hidden = false; step(); ok('opening a screen lets go of a held attack', log.join() === '+attack,-attack', log); set(X, 7, 0); step();
  const at = () => document.activeElement.id, clicks = []; screen.addEventListener('click', (e) => clicks.push(e.target.id)); screen.addEventListener('contextmenu', (e) => clicks.push('alt ' + e.target.id));
  ok('starts on the autofocus control', at() === 'b', at());
  const path = [[14, 'a'], [13, 'd'], [15, 'f'], [12, 'c'], [12, 'one'], [13, 'b']], went = path.map(([k]) => { tap(k); return at(); });
  ok('moves to the neighbour in each direction, past a disabled one', went[0] === 'a' && went[1] === 'd' && went[2] === 'f' && went[3] === 'c' && went[4] === 'one' && ['a', 'b', 'c'].includes(went[5]), went);
  tap(0); tap(2); ok('A clicks, X is the second action', clicks.length === 2 && clicks[1].startsWith('alt '), clicks);
  $('#c').focus(); step(); tap(13); tap(13); ok('reaches the slider', at() === 'vol', at()); tap(15); ok('right turns it up', $('#vol').value === '55', $('#vol').value);
  tap(13); tap(15); ok('lists skip disabled entries', $('#pick').value === 'high', $('#pick').value);
  $('#a').focus(); step(); X.axes = [0, 1, 0, 0]; step(); const first = at(); for (let i = 0; i < 12; i++) step(); const early = at(); for (let i = 0; i < 14; i++) step(); const later = at(); ok('a held stick waits, then repeats', first === 'd' && early === 'd' && later === 'vol', [first, early, later]); X.axes = [0, 0, 0, 0]; step();
  $('#a').focus(); step(); set(X, 13); step(400); step(400); const slow = at(); set(X, 13, 0); step(); ok('one press on a slow frame is one step', slow === 'd', slow);
  $('#f').focus(); step(); $('#f').remove(); step(); ok('when an item disappears the nearest is selected', ['c', 'vol', 'd', 'b'].includes(at()), at());
  log.length = 0; $('#shut').onclick = () => { screen.style.display = 'none'; }; set(X, 1); step(); step(); step(); ok('B closes, and that press starts no ability', screen.style.display === 'none' && log.length === 0, log); set(X, 1, 0); step();
  screen.style.display = ''; pads = [N]; step(); step(); clicks.length = 0; $('#a').focus(); step(); tap(1, N); ok('Nintendo A (right) confirms', clicks.join() === 'a', clicks);

  input.use('desktop'); $('#a').focus(); set(N, 13); step(); ok('the first press on a controller already moves', at() === 'd', at()); set(N, 13, 0); step();

  // --- vibration
  const hear = {}; const { set: choose } = await import('/src/game/settings.ts'); shakes.length = 0; src.rumble.until = 0; src.rumble.listen({ on: (k, f) => { hear[k] = f; } });
  const hero = { side: 'hero' }, foe = { side: 'enemy' };
  hear.hit({ target: hero, from: foe, power: 1 }); hear.hit({ target: foe, from: hero, power: 1 }); ok('being hurt is felt, a light hit does not cut it short', shakes.length === 1 && shakes[0].strongMagnitude === 0.4, shakes);
  choose('vibration', false); src.rumble.until = 0; hear.hit({ target: hero, power: 2 }); ok('vibration can be turned off', shakes.length === 1); choose('vibration', true);
  input.use('desktop'); src.rumble.until = 0; shakes.length = 0; hear.hit({ target: hero, power: 2 }); ok('and stays quiet while the keyboard is in use', shakes.length === 0);
  ok('hints switch back', $('#hint').textContent.includes('WASD'));

  // leave a sheet of every label for a look
  document.body.innerHTML = '<style>body{background:#2b2433;color:#f3dfc6;font:20px Georgia;padding:20px}p{margin:14px 0}</style>'; const { showButtons } = await import('/src/input/hints.ts');
  for (const f of ['xbox', 'playstation', 'nintendo']) { showButtons(f); const p = document.createElement('p'); p.innerHTML = f + ': ' + ['move', 'aim', 'attack', 'dodge', 'skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'inventory', 'pause'].map((k) => `<button-hint for="${k}">?</button-hint> ${k}`).join(' &nbsp; '); document.body.append(p); const c = document.createElement('p'); c.innerHTML = p.innerHTML.replace(/<\/?button-hint[^>]*>/g, ''); p.replaceWith(c); }
  return out;
});
for (const [pass, name, got] of results) console.log(pass ? 'ok  ' : 'FAIL', name, got);
if (flags.shot) await page.screenshot({ path: flags.shot });
const failed = results.filter((r) => !r[0]).length;
console.log(`${results.length - failed} of ${results.length} passed`);
if (failed) process.exitCode = 1;
await browser.close();
