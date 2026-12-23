// Looks through many worlds for chains of cause and effect worth telling, and prints them in plain sentences, day by day.
//   node tools/living/tales.mjs [--worlds=300] [--style=helper] [--top=20] [--with=dead]
// A tale scores for people who come back in it, for turns from bad to good and back, for the player's share in it, and for being rare.
import { bundle } from './load.mjs';
import { NOTABLE, PLAYERS, record, SETBACK } from './measure.mjs';

const option = (name, or) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? or;
const L = await bundle(), worlds = Number(option('worlds', 300)), styles = option('style') ? [option('style')] : Object.keys(PLAYERS).slice(0, 7), want = option('with'), all = [], often = {};
const GOOD = new Set(['found', 'foundby', 'wandered', 'gift', 'repaid', 'repelled', 'feast', 'took up', 'guard', 'answered', 'held', 'kindled', 'relit', 'open', 'courage', 'cleared', 'fond', 'turned', 'stays', 'brought', 'settled', 'wed', 'child', 'grown', 'back', 'stranger']);
for (let seed = 1; seed <= worlds; seed++) for (const style of styles) {
  const { w, pages } = record(L, seed, style), by = new Map(pages.map((p) => [p.id, p]));
  for (const end of pages) {
    if (!NOTABLE.has(end.kind) || !end.by.length) continue;
    // the path back with the most different things on it
    let path = [end];
    for (let h = end; path.length < 9;) { const next = h.by.map((id) => by.get(id)).filter((p) => p && !path.includes(p)).sort((a, b) => score1(b, path) - score1(a, path))[0]; if (!next) break; path.push(next); h = next; }
    path.reverse(); path = path.filter((h) => h.kind !== 'thin');
    if (path.length < 5 || (want && !path.some((h) => h.kind === want))) continue;
    const kinds = path.map((h) => h.kind), sign = [...new Set(kinds)].join('>');
    all.push({ seed, style, w, path, sign, kinds });
    often[sign] = (often[sign] ?? 0) + 1;
  }
}
function score1(h, path) { return (path.some((p) => p.kind === h.kind) ? 0 : 2) + (h.who.some((i) => path.some((p) => p.who.includes(i))) ? 3 : 0) + (h.who.length ? 0.5 : 0) + (h.you ? 0.5 : 0) + (h.kind === 'thin' ? -1 : 0); }
const people = (path) => { const n = {}; for (const h of path) for (const k of h.who.map((i) => `p${i}`)) n[k] = (n[k] ?? 0) + 1; return Object.values(n).filter((x) => x > 1).reduce((s, x) => s + x - 1, 0); };
for (const t of all) {
  let turns = 0, last = 0; for (const h of t.path) { const s = SETBACK.has(h.kind) ? -1 : GOOD.has(h.kind) ? 1 : 0; if (s && last && s !== last) turns++; if (s) last = s; }
  t.score = new Set(t.kinds).size * 1.2 - (t.kinds.length - new Set(t.kinds).size) * 2.5 + people(t.path) * 2 + turns * 1.5 + (t.path.some((h) => h.you && !h.far) ? 2 : 0) + 3 / Math.sqrt(often[t.sign]);
}
all.sort((a, b) => b.score - a.score);
const told = new Set(), top = Number(option('top', 20)); let n = 0;
for (const t of all) {
  const key = `${t.seed}|${t.style}`; if (told.has(key) || [...told].some((k) => k === t.sign)) continue; told.add(key); told.add(t.sign);
  console.log(`\n--- world ${t.seed}, ${t.style}, score ${t.score.toFixed(1)}`);
  for (const h of t.path) console.log(`  day ${String(h.day).padStart(3)} ${h.you && !h.far ? (h.you === 'did' ? '*' : '!') : ' '} ${L.chronicle.say(t.w, h)}`);
  if (++n >= top) break;
}
