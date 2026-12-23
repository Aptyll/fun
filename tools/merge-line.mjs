// The merge line: puts waiting pull requests into main, tested together, so nobody has to start over because main moved.
// Runs on GitHub in .github/workflows/merge.yml. How to join is in that file. Not meant to be run by hand.
//   plan: merges everything that waits into one candidate on top of main, for the check jobs to test
//   blame: after a failure, repeats what failed, once for the group and then for each pull request alone
//   land: makes a good candidate the new main, sends back the pull request at fault, or halves the group until it is found
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { settle } from './settle.mjs';

const LABEL = 'merge', SUSPECT = 'merge suspect', FIRST = 'merge first', MOST = 8, REPO = process.env.GITHUB_REPOSITORY, { ATTEMPT = '1', SHA, PRS, RESULT, RUN, BLAME } = process.env;
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).trim();
const git = (...a) => run('git', a), works = (...a) => { try { git(...a); return true; } catch { return false; } };
const api = (path, ...a) => { const out = run('gh', ['api', `repos/${REPO}/${path}`, ...a]); return out ? JSON.parse(out) : null; };
const say = (text) => console.log(text);

/** Everything that asks to be merged: what is labelled `merge first`, then the longest wait. */
function waiting() {
  const prs = api('pulls?state=open&base=main&per_page=100').filter((p) => !p.draft && p.head.repo?.full_name === REPO && p.labels.some((l) => l.name === LABEL));
  const since = (n) => api(`issues/${n}/events?per_page=100`).filter((e) => e.event === 'labeled' && e.label.name === LABEL).at(-1)?.created_at ?? '';
  return prs.map((p) => ({ n: p.number, sha: p.head.sha, branch: p.head.ref, title: p.title, since: since(p.number), suspect: p.labels.some((l) => l.name === SUSPECT), first: p.labels.some((l) => l.name === FIRST) })).sort((a, b) => b.first - a.first || a.since.localeCompare(b.since));
}
/** Takes a label off. Its owner may have done the same a moment ago, and that must not stop the line. */
const drop = (n, label) => { try { api(`issues/${n}/labels/${encodeURIComponent(label)}`, '-X', 'DELETE'); } catch (e) { if (!/HTTP 404/.test(`${e.stderr}`)) throw e; } };
/** Remembers who was in a group that failed. A label and not an input of the next round, because anyone who joins replaces a waiting round. */
function suspect(n, on) {
  if (on) api(`issues/${n}/labels`, '-f', `labels[]=${SUSPECT}`);
  else if (api(`issues/${n}/labels`).some((l) => l.name === SUSPECT)) drop(n, SUSPECT);
}
/** Takes a pull request out of the line and says why on its page. */
function sendBack({ n }, why) {
  say(`#${n} leaves the line: ${why}`);
  drop(n, LABEL);
  suspect(n, false);
  api(`issues/${n}/comments`, '-f', `body=Not merged. ${why}\n\nWhen it is ready, join the line again as described in \`.github/workflows/merge.yml\`.`);
}
const again = (inputs) => { say(`next round: ${JSON.stringify(inputs)}`); run('gh', ['api', `repos/${REPO}/actions/workflows/merge.yml/dispatches`, '-f', 'ref=main', ...Object.entries(inputs).flatMap(([k, v]) => ['-f', `inputs[${k}]=${v}`])]); };

/** Type errors of what is checked out, or '' for none. Takes a second, where finding them by halving a group takes rounds. */
function typeErrors() {
  if (!works('diff', '--quiet', 'origin/main', 'HEAD', '--', 'package-lock.json')) return ''; // other packages than the ones installed here: leave it to the check
  try { run('node_modules/.bin/tsc', ['--noEmit']); return ''; } catch (e) { return `${e.stdout ?? ''}`.trim() || String(e); }
}
function plan() {
  const all = waiting(), urgent = all.filter((p) => p.first && !p.suspect), suspects = all.filter((p) => p.suspect), search = suspects.length > 0 && !urgent.length, taken = [], typed = !typeErrors();
  const most = search ? Math.ceil(suspects.length / 2) : MOST; // after a failure: half of that group, unless something urgent waits: then everyone but that group
  for (const p of search ? suspects : all.filter((p) => !p.suspect)) {
    if (taken.length === most) break;
    git('fetch', '-q', 'origin', p.sha);
    if (works('merge-base', '--is-ancestor', p.sha, 'origin/main')) continue;
    // GitHub does not let a workflow push changes to workflows
    if (git('diff', '--name-only', `origin/main...${p.sha}`, '--', '.github/workflows')) { sendBack(p, 'It changes `.github/workflows`, which the merge line is not allowed to do. Merge this one directly.'); continue; }
    const message = ['-m', `Merge pull request #${p.n} from ${REPO.split('/')[0]}/${p.branch}`, '-m', p.title], open = () => git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean);
    const join = () => {
      if (works('-c', 'merge.conflictStyle=diff3', 'merge', '--no-ff', '-q', ...message, p.sha)) return true;
      const files = open();
      if (!files.length || !files.every(settle)) return false; // each side added to the same list: nothing a person has to decide
      git('add', ...files); git('commit', '-q', ...message);
      say(`#${p.n}: settled ${files.join(', ')}`);
      return true;
    };
    const before = git('rev-parse', 'HEAD');
    if (join()) {
      const wrong = typed && typeErrors();
      if (!wrong) { taken.push(p); continue; }
      git('checkout', '-q', '--detach', 'origin/main');
      const alone = join() ? typeErrors() : ''; // is it main it does not fit, or one ahead of it?
      git('checkout', '-q', '--force', '--detach', before);
      if (alone) sendBack(p, `Together with the newest \`main\` it does not build:\n\n\`\`\`\n${alone.slice(0, 3000)}\n\`\`\``);
      else say(`#${p.n} waits a round: it does not build with one ahead of it\n${wrong}`);
      continue;
    }
    const files = open();
    git('merge', '--abort');
    if (taken.length && works('merge-tree', '--write-tree', 'origin/main', p.sha)) say(`#${p.n} waits a round: it clashes with one ahead of it in ${files.join(', ')}`);
    else sendBack(p, `It clashes with \`main\` in ${files.map((f) => `\`${f}\``).join(', ')}. Merge \`main\` into the branch and settle that.`);
  }
  say(taken.length ? `testing together: ${taken.map((p) => `#${p.n}`).join(', ')}` : 'nobody is waiting');
  if (!taken.length) return;
  git('push', '-q', '--force', 'origin', 'HEAD:refs/heads/merge-line');
  appendFileSync(process.env.GITHUB_OUTPUT, `sha=${git('rev-parse', 'HEAD')}\nprs=${JSON.stringify(taken.map(({ n, sha, branch }) => ({ n, sha, branch })))}\n`);
}

/** What failed in this round: each part of the check that did, with what its log says about it. */
/** Every part of the check that did not pass. One that was called off or ran out of time counts too: nobody knows how it would have ended. */
const failures = () => api(`actions/runs/${RUN}/jobs?per_page=50`).jobs.filter((j) => !['success', 'skipped', null].includes(j.conclusion)).map((j) => {
  // curl, because gh refuses text with colours in it
  const log = run('curl', ['-sSfL', '-H', `Authorization: Bearer ${process.env.GH_TOKEN}`, `https://api.github.com/repos/${REPO}/actions/jobs/${j.id}/logs`]).split('\n').map((l) => l.replace(/^\S+Z /, ''));
  return { part: j.name.match(/^check \((.*)\)$/)?.[1], lines: log.flatMap((l, i) => (/ FAIL /.test(l) ? [l, log[i + 1]] : /error TS\d+/.test(l) ? [l] : [])) };
});

/**
 * Repeats only what did not pass. Passes this time, on another machine: it was luck, and the group may go in. Fails again: every pull request
 * gets the same check alone on top of main, and the ones that fail it are at fault. Runs their code, so it may only read.
 */
function blame() {
  const prs = JSON.parse(PRS), base = git('merge-base', SHA, 'origin/main'), end = Date.now() + 9 * 60000, tell = (o) => { say(JSON.stringify(o)); appendFileSync(process.env.GITHUB_OUTPUT, `blame=${JSON.stringify(o)}\n`); };
  const files = new Set(), parts = [];
  for (const { part, lines } of failures()) {
    const areas = lines.map((l) => l?.match(/ FAIL (\S+): /)?.[1]);
    if (part?.startsWith('rules') && areas.some(Boolean) && !lines.some((l) => / FAIL rules /.test(l))) areas.filter(Boolean).forEach((a) => files.add(a));
    else if (part) parts.push(...part.split(' '));
  }
  if (files.size) parts.push(`rules:${[...files].join(',')}`);
  if (!parts.length) return tell({});
  say(`repeating: ${parts.join(' ')}`);
  /** What fails with this version, or '' when all is well. */
  const fails = (sha, pr) => {
    git('checkout', '-q', '--force', '--detach', sha);
    if (pr && !works('-c', 'user.name=Merge line', '-c', 'user.email=merge-line@localhost', 'merge', '--no-ff', '-q', '-m', 'try', pr)) { works('merge', '--abort'); return ''; }
    try {
      if (!works('diff', '--quiet', SHA, 'HEAD', '--', 'package-lock.json')) return ''; // needs other packages than the ones installed here
      run('npm', ['run', 'build']);
      for (const part of parts) run('npm', ['run', 'check', '--', part]); // one share of the rules at a time
      return '';
    } catch (e) { const out = `${e.stdout ?? ''}`.split('\n'); return out.flatMap((l, i) => (/ FAIL /.test(l) ? [l, out[i + 1]] : [])).join('\n') || out.slice(-15).join('\n') || String(e); }
  };
  if (!fails(SHA)) return tell({ luck: parts.join(' ') });
  if (prs.length < 2 || fails(base)) return tell({});
  const guilty = [];
  for (const p of prs) {
    if (Date.now() > end) break;
    const why = fails(base, p.sha);
    say(`#${p.n} alone: ${why || 'passes'}`);
    if (why) guilty.push({ n: p.n, why: why.slice(0, 1500) });
  }
  tell({ guilty });
}

function land() {
  const prs = JSON.parse(PRS), { luck, guilty = [] } = JSON.parse(BLAME || '{}'), names = prs.map((p) => `#${p.n}`).join(', ');
  if (luck) say(`This failed once and then passed on another machine, so it depends on luck or speed: ${luck}`);
  if (RESULT === 'success' || luck) {
    let checked = true;
    git('fetch', '-q', 'origin', 'main', SHA);
    if (!works('push', '-q', 'origin', `${SHA}:refs/heads/main`)) { // someone merged past the line meanwhile
      const past = git('diff', '--name-only', `${SHA}...origin/main`).split('\n').filter((f) => !/^(\.github|docs)\/|\.md$|^tools\/(merge-line|settle)\.mjs$/.test(f));
      if (past.length && +ATTEMPT < 2) return again({ attempt: 2 });
      // nothing the game or its check is made of, so what was tested still holds; or it happened twice, and waiting could go on for ever: then the check before publishing judges
      git('checkout', '-q', '--detach', 'origin/main');
      if (!works('merge', '--no-ff', '-q', '-m', `Merge ${names} from the merge line`, SHA) || !works('push', '-q', 'origin', 'HEAD:refs/heads/main')) return again({});
      checked = !past.length;
    }
    say(`merged ${names}`);
    for (const { n, sha, branch } of prs) { // pushed while the round ran: GitHub shows the pull request as merged, but these commits are not in it
      const now = git('ls-remote', 'origin', `refs/heads/${branch}`).split('\t')[0];
      if (now && now !== sha) api(`issues/${n}/comments`, '-f', `body=Merged as it was at ${sha.slice(0, 7)}. Commits pushed after that are **not** in \`main\`: open a new pull request for them.`);
    }
    api('actions/workflows/pages.yml/dispatches', '-f', 'ref=main', '-f', `inputs[checked]=${checked}`); // a push by a workflow starts nothing by itself
  } else if (RESULT === 'cancelled') return again({});
  else if (guilty.length) for (const p of guilty) sendBack(p, `Alone with the newest \`main\` it fails the check:\n\n\`\`\`\n${p.why}\n\`\`\`\nhttps://github.com/${REPO}/actions/runs/${RUN}`);
  else if (prs.length > 1) { // the fault is in this group, so the others are cleared
    const here = new Set(prs.map((p) => p.n));
    for (const p of waiting()) if (p.suspect !== here.has(p.n)) suspect(p.n, here.has(p.n));
    return again({});
  }
  else {
    const failed = failures().flatMap((f) => f.lines);
    sendBack(prs[0], `Together with the newest \`main\` it fails the check:\n\n\`\`\`\n${failed.slice(0, 20).join('\n').slice(0, 3000) || 'see the run'}\n\`\`\`\nhttps://github.com/${REPO}/actions/runs/${RUN}`);
  }
  if (guilty.length || waiting().some((p) => !prs.some((q) => q.n === p.n))) again({});
}

({ plan, blame, land })[process.argv[2]]();
