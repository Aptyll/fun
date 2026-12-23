// Plays the automatic quality choice against made-up machines and checks where it settles. Usage: node tools/governor.mjs   (Node 22.18 or newer)
import { Governor, LADDER, START } from '../src/render/governor.ts';

const MP = 1e6;
/** `pixel` is ms per million pixels, `shapes` ms for geometry at full detail, `cpu` ms outside the card, `cap` the shortest frame the screen allows. */
function play({ native, pixel, shapes, cpu, cap, timer = false, seconds = 90, wobble = 0.08, start = START, hitches = 0 }) {
  let seed = 7, moves = [];
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const g = new Governor(start, () => native, (r) => moves.push(r));
  for (let t = 0; t < seconds * 1000;) {
    const l = g.level, detail = { high: 1, medium: 0.65, low: 0.45 }[l.name];
    const card = (Math.min(l.pixels, native) / MP) * pixel * (l.samples === 2 ? 0.8 : 1) + shapes * detail;
    // with vsync a late frame waits for the next refresh
    const need = Math.max(card, cpu) * (1 + (rand() - 0.5) * wobble), ms = Math.ceil(need / cap - 0.02) * cap * (t < hitches * 1000 && rand() < 0.7 ? 2 : 1);
    g.settling = t < hitches * 1000;
    g.frame(ms, timer ? card : null);
    t += ms;
  }
  return { rung: g.rung, name: g.level.name, pixels: Math.min(g.level.pixels, native), moves };
}

const HD = 1920 * 1080, RETINA = 2880 * 1800, UHD = 3840 * 2160;
const CASES = [
  ['strong card, 4K, timed', { native: UHD, pixel: 0.8, shapes: 1, cpu: 3, cap: 16.7, timer: true }, (r) => r.pixels === UHD],
  ['strong card, 4K, 144 Hz screen', { native: UHD, pixel: 0.6, shapes: 1, cpu: 3, cap: 6.9 }, (r) => r.pixels === UHD],
  ['strong card, 4K, nothing to go by', { native: UHD, pixel: 0.8, shapes: 1, cpu: 3, cap: 16.7 }, (r) => r.pixels === UHD],
  ['hitches while textures arrive', { native: RETINA, pixel: 1.5, shapes: 2, cpu: 4, cap: 16.7, hitches: 15 }, (r) => r.pixels === RETINA],
  ['starts low after a bad visit', { native: RETINA, pixel: 1.5, shapes: 2, cpu: 4, cap: 16.7, start: 7, seconds: 240 }, (r) => r.pixels === RETINA],
  ['long play at the edge', { native: RETINA, pixel: 6, shapes: 4, cpu: 6, cap: 16.7, seconds: 1200 }, (r) => r.name === 'high' && r.moves.length <= 14],
  ['fine at 1080p', { native: HD, pixel: 5, shapes: 3, cpu: 5, cap: 16.7 }, (r) => r.name === 'high' && !r.moves.length],
  ['laptop short on pixels', { native: RETINA, pixel: 6, shapes: 4, cpu: 6, cap: 16.7 }, (r) => r.name === 'high' && r.pixels < 2.7e6 && r.moves.length <= 5],
  ['weak built-in graphics', { native: HD, pixel: 12, shapes: 9, cpu: 8, cap: 16.7 }, (r) => r.name === 'low' && r.moves.length <= 10],
  ['choked by shapes', { native: HD, pixel: 1, shapes: 24, cpu: 6, cap: 16.7 }, (r) => r.name !== 'high'],
  ['battery saver holds 30', { native: HD, pixel: 2, shapes: 2, cpu: 4, cap: 33.3 }, (r) => r.rung <= START && r.name === 'high' && r.moves.length <= 8],
  ['two frames a second', { native: HD, pixel: 150, shapes: 200, cpu: 9, cap: 16.7 }, (r) => r.name === 'low'],
  ['processor is the limit, timed', { native: HD, pixel: 2, shapes: 2, cpu: 30, cap: 16.7, timer: true }, (r) => !r.moves.length],
  ['processor is the limit', { native: HD, pixel: 2, shapes: 2, cpu: 30, cap: 16.7 }, (r) => r.name === 'high' && r.moves.length <= 8],
];
let bad = 0;
for (const [what, machine, good] of CASES) {
  const r = play(machine), ok = good(r);
  bad += !ok;
  console.log(ok ? 'ok  ' : 'FAIL', what.padEnd(34), r.name, `${(r.pixels / MP).toFixed(2)} MP`, 'moves', JSON.stringify(r.moves));
}
process.exit(bad ? 1 : 0);
