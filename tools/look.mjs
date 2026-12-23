// Guards the look: renders fixed views of every map and compares them with the accepted pictures in docs/look/.
// Usage: node tools/look.mjs [map ...] [--accept] [--url=http://127.0.0.1:4180/]   (needs playwright and a running `npm run dev`; restart it if it does not watch files)
// Nobody walks through these views: they would stand elsewhere each time. How creatures look is for pictures of their own.
// Writes shots/look/<map>.jpg with accepted on the left and new on the right, and fails if a view got darker, greyer, softer or lost a light.
// Changed the look on purpose and it is better, next to the accepted picture and the reference? Run again with --accept and commit docs/look/.
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
const require = createRequire(import.meta.url), { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();

const VIEWS = {
  autumn: ['key', 'road', 'plaza', 'east', 'ledge', 'bridge'],
  bellfrost: ['arrive', 'cabin', 'lake', 'spring', 'bridge'],
  moonwater: ['key', 'bridge', 'plaza', 'west', 'falls'],
  reach: ['arch', 'ship', 'oasis', 'basin', 'pier'],
  glasswood: ['key', 'elder', 'grotto'],
  hearthwick: ['square', 'south'],
  'hearthwick-lit': ['square', 'loaf', 'all'],
  orchard: ['orchard'],
};
/** Maps seen in more than one state: what to pass to tools/shots.mjs for each. */
const STATES = {
  'hearthwick-lit': ['--map=hearthwick', '--time=dusk', '--lit=1'], // the hour in which a village wakes: signs, beams and lit windows show
  orchard: ['--map=autumn', '--hearthwick=1'],
};
// How far a view may drift before someone has to look at it. Fractions, except `spot`: brightness out of 255 in one of 16 x 9 squares.
const LIMIT = { light: 0.06, colour: 0.08, detail: 0.08, spot: 14 };
const OUT = 'shots/look', KEPT = 'docs/look';
const url = process.argv.filter((a) => a.startsWith('--url=')); // a built game, served by tools/serve.mjs
const accept = process.argv.includes('--accept');
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--')), maps = asked.length ? asked : Object.keys(VIEWS);
const unknown = maps.filter((m) => !VIEWS[m]);
if (unknown.length) throw new Error(`no views for ${unknown.join(', ')}: add them to VIEWS here and to tools/shots.mjs`);
mkdirSync(KEPT, { recursive: true });

const run = promisify(execFile), queue = [...maps];
const worker = async () => {
  for (let m; (m = queue.shift());) {
    const { stdout } = await run('node', ['tools/shots.mjs', ...(STATES[m] ?? [`--map=${m}`]), '--size=960x540', '--alone=1', `--out=${OUT}/${m}`, ...url, ...VIEWS[m]]);
    const bad = stdout.split('\n').filter((l) => /^\[(error|pageerror)\]/.test(l));
    if (bad.length) throw new Error(`${m}: ${bad[0]}`);
  }
};
await Promise.all([worker(), worker()]); // two at a time: each one already keeps two cores busy

if (accept) {
  for (const m of maps) for (const v of VIEWS[m]) copyFileSync(`${OUT}/${m}/${v}.jpg`, `${KEPT}/${m}-${v}.jpg`);
  console.log(`accepted ${maps.join(', ')}`);
  process.exit(0);
}

const browser = await chromium.launch({ channel: process.env.CHECK_BROWSER }), page = await browser.newPage();
const inline = (f) => `data:image/jpeg;base64,${readFileSync(f).toString('base64')}`;
let failed = 0;
for (const m of maps) {
  const pairs = VIEWS[m].filter((v) => existsSync(`${KEPT}/${m}-${v}.jpg`)).map((v) => [v, inline(`${KEPT}/${m}-${v}.jpg`), inline(`${OUT}/${m}/${v}.jpg`)]);
  for (const v of VIEWS[m]) if (!pairs.some((p) => p[0] === v)) { failed++; console.log(`FAIL ${m} ${v}: no accepted picture yet, run with --accept`); }
  if (!pairs.length) continue;
  const { sheet, seen } = await page.evaluate(async (pairs) => {
    const W = 960, H = 540, all = Object.assign(document.createElement('canvas'), { width: W * 2, height: H * pairs.length }), g = all.getContext('2d', { willReadFrequently: true }), seen = [];
    const measure = (x, y) => {
      const d = g.getImageData(x, y, W, H).data, L = new Float32Array(W * H), spots = new Float32Array(144);
      let light = 0, colour = 0, detail = 0;
      for (let i = 0; i < L.length; i++) {
        const r = d[i * 4], gr = d[i * 4 + 1], b = d[i * 4 + 2], px = i % W, py = (i / W) | 0;
        L[i] = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
        light += L[i]; colour += Math.max(r, gr, b) - Math.min(r, gr, b);
        if (px && py) detail += Math.abs(L[i] - L[i - 1]) + Math.abs(L[i] - L[i - W]);
        spots[((py / 60) | 0) * 16 + ((px / 60) | 0)] += L[i] / 3600;
      }
      return { light: light / L.length, colour: colour / L.length, detail: detail / L.length, spots };
    };
    for (const [i, [, before, after]] of pairs.entries()) {
      for (const [k, src] of [before, after].entries()) { const im = new Image(); im.src = src; await im.decode(); g.drawImage(im, k * W, i * H, W, H); }
      const a = measure(0, i * H), b = measure(W, i * H);
      let at = 0;
      a.spots.forEach((v, s) => { if (Math.abs(b.spots[s] - v) > Math.abs(b.spots[at] - a.spots[at])) at = s; });
      seen.push({ light: b.light / a.light - 1, colour: b.colour / a.colour - 1, detail: b.detail / a.detail - 1, spot: b.spots[at] - a.spots[at], at: [at % 16, (at / 16) | 0] });
    }
    return { sheet: all.toDataURL('image/jpeg', 0.9), seen };
  }, pairs);
  writeFileSync(`${OUT}/${m}.jpg`, Buffer.from(sheet.split(',')[1], 'base64'));
  seen.forEach((s, i) => {
    const over = Object.keys(LIMIT).filter((k) => Math.abs(s[k]) > LIMIT[k]), pc = (v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;
    if (over.length) failed++;
    console.log(`${over.length ? 'FAIL' : 'ok  '} ${m} ${pairs[i][0]}: light ${pc(s.light)}, colour ${pc(s.colour)}, detail ${pc(s.detail)}, biggest spot ${s.spot.toFixed(1)} at column ${s.at[0] + 1}, row ${s.at[1] + 1}${over.length ? `  <- ${over.join(', ')}` : ''}`);
  });
}
await browser.close();
if (failed) console.log(`${failed} view(s) changed. Look at ${OUT}/<map>.jpg: accepted on the left, new on the right.`);
process.exit(failed ? 1 : 0);
