// Counts what each view asks the graphics card to draw and compares it with the budget in docs/PERFORMANCE.md.
// Usage: node tools/budget.mjs [--url=http://localhost:5173/] [--map=autumn]   (needs playwright and a running `npm run dev`; the picture is tiny, so it is quick)
import { count, LIMIT } from './lib/cost.mjs';
import { flags, openBrowser, openGame } from './lib/game.mjs';

const browser = await openBrowser();
const page = await openGame(browser, `still${flags.map ? `&map=${flags.map}` : ''}`, { width: 64, height: 36 });
const rows = await page.evaluate(count);
await browser.close();
let over = 0;
const check = (v, max) => { const bad = v > max; over += bad; return bad ? ' OVER' : ''; };
for (const { x, z, calls, tris, first, moving } of rows.out)
  console.log(`${rows.id} (${x.toFixed(1)}, ${z.toFixed(1)})`.padEnd(24), `${(tris / 1e6).toFixed(2)} M triangles${check(tris, LIMIT.tris)}`.padEnd(26), `${calls} draws${check(calls, LIMIT.calls)}`.padEnd(16), `depth first ${(first.tris / 1e6).toFixed(2)} M in ${first.calls}${check(first.tris, LIMIT.first)}`.padEnd(26), `moving ${Math.round(moving / 1e3)}k${check(moving, LIMIT.moving)}`);
console.log(`lamps ${rows.lamps} of ${LIMIT.lamps}${check(rows.lamps, LIMIT.lamps)}`);
process.exit(over ? 1 : 0);
