// Settles the clashes that are none: two pull requests that each added an import, a name or an item to the same list. Used by the merge line, which
// type-checks and tests the result. By hand, in the middle of a merge (first once: git config merge.conflictStyle diff3): node tools/settle.mjs   settles what it can and names the files that need a person.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HUNK = /^<<<<<<<[^\n]*\n([^]*?)^\|\|\|\|\|\|\|[^\n]*\n([^]*?)^=======\n([^]*?)^>>>>>>>[^\n]*\n/gm;
const NAME = /^\s*(import .*|[\w$]+(: \{[\w$, ]+\})?,)\s*$/;
const lines = (text) => text.split('\n').slice(0, -1);

/** Both sides only added or removed whole imports or names, one to a line. */
function names(ours, base, theirs) {
  const [o, b, t] = [ours, base, theirs].map(lines);
  if (![...o, ...b, ...t].every((l) => NAME.test(l))) return null;
  const all = [...o.filter((l) => !b.includes(l) || t.includes(l)), ...t.filter((l) => !b.includes(l) && !o.includes(l))];
  const from = all.map((l) => l.match(/^import (?!type).* from (.*);/)?.[1]).filter(Boolean);
  if (new Set(from).size < from.length) return null; // the same import, changed on both sides: that is for items()
  if (!all.some((l) => l.includes('import'))) all.sort((x, y) => x.trim().toLowerCase().localeCompare(y.trim().toLowerCase()));
  return all.map((l) => `${l}\n`).join('');
}
/** Both sides imported the same name, each at another place of the list: once is enough. */
const once = (text) => text.replace(/^(import (?:type )?(?:\w+, )?\{ )([^{}\n]*)( \} from )/gm, (_, a, list, z) => a + [...new Set(list.split(', '))].join(', ') + z);
/** Both sides changed different items of the same list: the lines are cut at commas, bars and semicolons, and merged again piece by piece. */
function items(ours, base, theirs) { // \u0001: the end of a line. \u0002: a line between two pieces, so that changes to neighbours don't touch
  if (/`|\/\*|\/\//.test(ours + base + theirs)) return null; // shaders and sentences are not lists
  const cut = (text) => `${text.replaceAll('\n', '\u0001').split(/(?<=, |\| |; |\u0001)/).join('\n\u0002\n')}\n`, whole = (text) => lines(text).filter((l) => l !== '\u0002'), dir = mkdtempSync(join(tmpdir(), 'settle-'));
  try {
    const files = [ours, base, theirs].map((text, i) => { const f = join(dir, `${i}`); writeFileSync(f, cut(text)); return f; });
    let out;
    try { out = execFileSync('git', ['merge-file', '-p', '--diff3', ...files], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { out = `${e.stdout ?? ''}`; }
    let clash = !out;
    out = out.replace(HUNK, (_, o, b, t) => { // both added an item at the same place: ours first
      if (whole(b).length || [o, t].some((x) => whole(x).some((l) => !/(, |\| )$/.test(l)))) clash = true;
      return o + t;
    });
    return clash || /^[<=>|]{7}/m.test(out) ? null : once(whole(out).join('').replaceAll('\u0001', '\n'));
  } finally { rmSync(dir, { recursive: true }); }
}

/** The pictures tools/look.mjs compares with. Two changes to one view: the later one is closer to how it looks now, and the next comparison tells. */
const VIEW = /^docs\/look\/[\w-]+\.jpg$/;
/** Settles a file with marked clashes, in the diff3 style. False, and nothing written, if any of them needs a person. */
export function settle(file) {
  if (VIEW.test(file)) { execFileSync('git', ['checkout', '--theirs', '--', file], { stdio: 'ignore' }); return true; }
  if (!/\.(ts|mjs)$/.test(file)) return false;
  const text = readFileSync(file, 'utf8');
  let left = 0;
  const out = text.replace(HUNK, (all, o, b, t) => names(o, b, t) ?? items(o, b, t) ?? (left++, all));
  if (left || out === text || /^([<>|]{7}|=======$)/m.test(out)) return false;
  writeFileSync(file, out);
  return true;
}

if (process.argv[1]?.endsWith('settle.mjs')) {
  for (const f of execFileSync('git', ['diff', '--name-only', '--diff-filter=U'], { encoding: 'utf8' }).split('\n').filter(Boolean)) console.log(settle(f) ? 'settled ' : 'needs you', f);
}
