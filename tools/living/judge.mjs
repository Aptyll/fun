// Runs thousands of living worlds without the game, plays each for about 20 hours in several ways, and says how they went.
//   node tools/living/judge.mjs [--worlds=1000] [--out=file.json]
//   node tools/living/judge.mjs --check       only the promises that must always hold
// What the numbers mean and what they showed last time: docs/LIVING_WORLD.md
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { bundle, FILE } from './load.mjs';
import { fork, measure, PLAYERS } from './measure.mjs';

const option = (name, or) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? or;
if (process.argv.includes('--check')) {
  // the promises that must hold in every world, in a few seconds
  const L = await bundle(), { step, save, load } = L.world, bad = [];
  const { play } = await import('./players.mjs');
  for (let seed = 1; seed <= 40; seed++) for (const name of Object.keys(PLAYERS)) {
    let last = -999;
    const w = play(L, seed, name, 400, { each: (x) => {
      const won = x.villages.filter((v) => v.won).length, lit = x.villages.filter((v) => v.lit).length;
      if (won > 2 && lit < 2) bad.push(`${name} ${seed}: only ${lit} lamps burn on day ${x.day}`);
      if (x.villages.some((v) => v.stock.some((s) => !(s >= 0)) || !(v.heart >= 0 && v.heart <= 1))) bad.push(`${name} ${seed}: a number went wrong on day ${x.day}`);
      if (x.packs.some((p) => !(p.wild >= 0 && p.wild < 5) || !(p.size > 0))) bad.push(`${name} ${seed}: a pack is nowhere on day ${x.day}`);
      if (x.lastDeath !== last) { if (last > 0 && x.lastDeath - last < 60) bad.push(`${name} ${seed}: two deaths close together`); last = x.lastDeath; }
    } });
    for (const p of w.people) if (p.at === 'dead' && (p.dear || p.trade === 'child' || !p.met)) bad.push(`${name} ${seed}: ${p.name} must not die`);
    // nobody is on the road without a cart, and nobody leads two
    const out = w.carts.flatMap((c) => [c.lead, ...c.guards]);
    if (new Set(out).size !== out.length || w.people.filter((p) => p.at === 'road').length !== out.length) bad.push(`${name} ${seed}: ${out.length} people with carts, ${w.people.filter((p) => p.at === 'road').length} on the road`);
    const text = save(w), a = load(text), b = load(text);
    if (save(a) !== text) bad.push(`${name} ${seed}: a saved world came back different`);
    for (let i = 0; i < 30; i++) { step(a); step(b); } // the same start leads to the same future
    if (save(a) !== save(b)) bad.push(`${name} ${seed}: one world had two futures`);
  }
  console.log(bad.length ? bad.slice(0, 20).join('\n') : 'The living world keeps its promises.');
  process.exit(bad.length ? 1 : 0);
} else if (!isMainThread) {
  const L = await import(FILE), runs = [], forks = [];
  for (let s = workerData.first; s <= workerData.worlds; s += workerData.step) {
    for (const name of Object.keys(PLAYERS)) runs.push(measure(L, s, name));
    for (const name of ['ordinary', 'helper', 'favourite']) { const f = fork(L, s, name); if (f) forks.push(f); }
  }
  parentPort.postMessage({ runs, forks });
} else {
  await bundle();
  const worlds = Number(option('worlds', 1000)), n = availableParallelism(), t = Date.now();
  const parts = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { first: i + 1, step: n, worlds } }).on('message', ok).on('error', no))));
  const runs = parts.flatMap((p) => p.runs).sort((a, b) => a.seed - b.seed), forks = parts.flatMap((p) => p.forks);
  const mean = (a, f = (x) => x) => a.reduce((s, x) => s + f(x), 0) / (a.length || 1), top = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
  const F = (x, d = 1) => x.toFixed(d).padStart(8), P = (x) => `${(100 * x).toFixed(0)}%`.padStart(8);
  console.log(`${worlds} worlds, ${Object.keys(PLAYERS).length} ways of playing, ${runs.length} plays of 20 hours in ${((Date.now() - t) / 1000).toFixed(0)} s\n`);
  const rows = [
    ['time dark', (r) => P(mean(r, (x) => x.dark))], ['lamps that went out', (r) => F(mean(r, (x) => x.darks))], ['plays with one or more', (r) => P(mean(r, (x) => +(x.darks > 0)))],
    ['longest dark, hours (median)', (r) => F(top(r.map((x) => x.longest), 0.5) / 20)], ['all five dark at once', (r) => P(mean(r, (x) => +(x.all > 0)))], ['dark at the end', (r) => F(mean(r, (x) => x.endDark))], ['courage', (r) => F(mean(r, (x) => x.heart), 2)],
    ['notable things an hour', (r) => F(mean(r, (x) => x.notable / 20))], ['  of them setbacks', (r) => P(mean(r, (x) => x.bad / Math.max(1, x.notable)))], ['  in the last 5 hours, an hour', (r) => F(mean(r, (x) => x.late / 5))], ['  different kinds', (r) => F(mean(r, (x) => x.kinds))],
    ['longest quiet, minutes (median)', (r) => F(top(r.map((x) => x.quiet), 0.5) * 3, 0)], ['  worst in 20', (r) => F(top(r.map((x) => x.quiet), 0.95) * 3, 0)],
    ['from what the player did', (r) => P(mean(r, (x) => x.yours / Math.max(1, x.notable)))], ['from what they left', (r) => P(mean(r, (x) => x.left / Math.max(1, x.notable)))], ['seen, and not about them, an hour', (r) => F(mean(r, (x) => x.witness / 20))],
    ['time near hunters busy with their own', (r) => P(mean(r, (x) => x.alive))],
    ['deaths', (r) => F(mean(r, (x) => x.dead), 2)], ['  most', (r) => F(Math.max(...r.map((x) => x.dead)), 0)], ['  that must never happen', (r) => F(r.reduce((s, x) => s + x.wrong, 0), 0)],
    ['lost in the mist', (r) => F(mean(r, (x) => x.lost))], ['raids', (r) => F(mean(r, (x) => x.raids))], ['raids driven off', (r) => F(mean(r, (x) => x.repelled))], ['carts robbed', (r) => F(mean(r, (x) => x.robbed))], ['empty shelves', (r) => F(mean(r, (x) => x.bare))], ['gifts between villages', (r) => F(mean(r, (x) => x.gifts))], ['people who moved', (r) => F(mean(r, (x) => x.moves))], ['feasts', (r) => F(mean(r, (x) => x.feasts))],
    ['setbacks with a warning', (r) => P(r.reduce((s, x) => s + x.signed, 0) / Math.max(1, r.reduce((s, x) => s + x.need, 0)))], ['  early enough', (r) => P(r.reduce((s, x) => s + x.early, 0) / Math.max(1, r.reduce((s, x) => s + x.need, 0)))], ['setbacks with a known reason', (r) => P(r.reduce((s, x) => s + x.why, 0) / Math.max(1, r.reduce((s, x) => s + x.bad, 0)))],
    ['microseconds a step', (r) => F(mean(r, (x) => x.us), 0)], ['saved, KB (most)', (r) => F(Math.max(...r.map((x) => x.save)) / 1000)],
  ];
  const names = Object.keys(PLAYERS), of = Object.fromEntries(names.map((k) => [k, runs.filter((r) => r.name === k)]));
  console.log(' '.repeat(38) + names.map((k) => k.padStart(10)).join(''));
  for (const [title, f] of rows) console.log(title.padEnd(38) + names.map((k) => `  ${f(of[k])}`).join(''));

  // Does the way of playing matter more than luck? Distance between how worlds end: same world played differently, against different worlds played the same way.
  const kinds = [...new Set(runs.flatMap((r) => Object.keys(r.mark)))].sort(), vec = (r) => [...r.end, ...kinds.map((k) => Math.log1p(r.mark[k] ?? 0) * 0.3)], V = new Map(runs.map((r) => [`${r.seed}|${r.name}`, vec(r)]));
  const far = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0)), S = Math.min(worlds, 400);
  const play = [], luck = []; for (let s = 1; s < S; s++) for (let i = 0; i < 7; i++) { for (let j = i + 1; j < 7; j++) play.push(far(V.get(`${s}|${names[i]}`), V.get(`${s}|${names[j]}`))); luck.push(far(V.get(`${s}|${names[i]}`), V.get(`${s + 1}|${names[i]}`))); }
  console.log(`\nDistance between worlds: same world, other way of playing ${mean(play).toFixed(2)}; same way of playing, other world ${mean(luck).toFixed(2)}`);
  // Guess the way of playing from the world it left behind: the nearest average world, learned on half and tested on the other half.
  const real = names.slice(0, 7), centre = real.map((k) => { const t2 = of[k].filter((r) => r.seed % 2).map(vec); return t2[0].map((_, i) => mean(t2, (v) => v[i])); });
  const hits = real.map((k, i) => mean(of[k].filter((r) => r.seed % 2 === 0), (r) => { const d = centre.map((c) => far(c, vec(r))); return +(d.indexOf(Math.min(...d)) === i); }));
  console.log(`The way of playing guessed from the world it left (chance: 14%): ${real.map((k, i) => `${k} ${(100 * hits[i]).toFixed(0)}%`).join(', ')}`);
  // How alike are two worlds played the same way?
  const alike = (a, b) => { let x = 0, y = 0; for (const k of kinds) { x += Math.min(a.mark[k] ?? 0, b.mark[k] ?? 0); y += Math.max(a.mark[k] ?? 0, b.mark[k] ?? 0); } return x / (y || 1); };
  console.log(`What happened is the same in two worlds played alike: ${real.map((k) => `${k} ${(100 * mean(of[k].slice(0, -1), (r) => alike(r, of[k][of[k].indexOf(r) + 1]))).toFixed(0)}%`).join(', ')}`);

  console.log(`\nOne call, answered or not, and then three hours in which the player only rests (${forks.length} pairs)`);
  console.log('call      pairs   changed   setbacks everywhere   setbacks for those who asked   their courage, mean/lowest   pairs where they do better   said to be the player\'s doing');
  for (const k of ['raid', 'road', 'guard', 'seek', 'bring', 'light']) {
    const f = forks.filter((x) => x.kind === k); if (!f.length) continue;
    const share = f.reduce((s, x) => s + x.said + x.saidDid, 0) / Math.max(1, f.reduce((s, x) => s + x.did + x.left, 0));
    console.log(k.padEnd(8), String(f.length).padStart(6), F(mean(f, (x) => x.did + x.left)), `${mean(f, (x) => x.badDid).toFixed(1)} / ${mean(f, (x) => x.badLeft).toFixed(1)}`.padStart(20), `${mean(f, (x) => x.thereDid).toFixed(1)} / ${mean(f, (x) => x.thereLeft).toFixed(1)}`.padStart(28), `${mean(f, (x) => x.at) >= 0 ? '+' : ''}${mean(f, (x) => x.at).toFixed(3)} / ${mean(f, (x) => x.low).toFixed(3)}`.padStart(28), P(mean(f, (x) => +(x.at > 0.01))).padStart(26), P(share).padStart(28));
  }
  const tr = forks.reduce((s, x) => s + x.traced, 0), all = forks.reduce((s, x) => s + x.did + x.left, 0);
  console.log(`Followed back to that one choice: ${(tr / forks.length).toFixed(1)} things a pair; ${(100 * forks.reduce((s, x) => s + x.right, 0) / tr).toFixed(0)}% of them really did not happen in the other future. They are ${(100 * tr / all).toFixed(0)}% of all differences: the rest are ripples nobody could follow.`);
  if (option('out')) writeFileSync(option('out'), JSON.stringify({ runs: runs.map(({ mark, ...r }) => r), forks }));
}
