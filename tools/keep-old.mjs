// Run by pages.yml before publishing. A publish replaces the whole site, but someone may be playing the previous version, or have its page
// saved for ten minutes, and still ask for that version's code (a boss is only downloaded on approach). So code and sounds from versions
// replaced in the last 12 hours are carried along. The list is assets/releases.json. Trouble here never stops a publish.
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SITE = process.env.SITE ?? 'https://aptyll.github.io/fun/', HOURS = 12, LIST = 'releases.json';
const dir = fileURLToPath(new URL('../dist/assets/', import.meta.url)), now = Date.now();
const get = (file) => fetch(`${SITE}assets/${file}?${now}`, { signal: AbortSignal.timeout(30000) });

const current = readdirSync(dir), old = {}; // old: when each file stopped being part of the newest version
try {
  const reply = await get(LIST);
  if (!reply.ok) throw new Error(`the site answered ${reply.status}`);
  const last = await reply.json();
  const gone = { ...last.old, ...Object.fromEntries(last.current.map((f) => [f, now])) };
  for (const [file, since] of Object.entries(gone)) {
    if (!/^[\w-][\w.-]*$/.test(file) || existsSync(dir + file) || now - since > HOURS * 3600e3) continue;
    const kept = await get(file).catch(() => null);
    if (!kept?.ok) { console.log(`::warning::${file} could not be carried along`); continue; }
    writeFileSync(dir + file, Buffer.from(await kept.arrayBuffer()));
    old[file] = since;
  }
} catch (e) { console.log(`::warning::Nothing carried along from the published version: ${e.message}`); }
writeFileSync(dir + LIST, JSON.stringify({ current, old }));
console.log(`${current.length} files in this version, ${Object.keys(old).length} carried along from earlier ones`);
