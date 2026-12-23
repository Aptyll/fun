import { GOODS, LANDS } from './cast';
import type { Happening, Living } from './state';

// What happened and why. Every happening names the ones that led to it, so the game can always answer "why is the smith gone?".
// It also carries whether the player had a part in it, worked out once when it is written down, so old pages can be thrown away.

/** Days a page is kept: everyday matters briefly, what people hold against each other for long. Pages something still points at stay longer. */
const KEEP = 50, BRIEF = 12, LONG = 90;
const EVERYDAY = new Set(['thin', 'plenty', 'arrived', 'scattered', 'moved', 'driven', 'thinned', 'hurt', 'cured', 'bloom', 'pilfer', 'shy', 'fought', 'beatenback', 'cleared', 'turned']);
const HELD = new Set(['unanswered', 'grudge', 'refused', 'dead', 'dark']);
/** After so many steps from cause to effect nobody would call it the player's doing any more. */
const REACH = 4;

/** Lets a test keep every page. The game leaves it alone. */
export const archive: { write: ((h: Happening) => void) | null } = { write: null };

export interface Note { land: number; who?: number[]; bots?: number[]; what?: string; pack?: string; n?: number; by?: number[]; you?: 'did' | 'left'; seen?: boolean }

export function tell(w: Living, kind: string, o: Note): number {
  const by = [...new Set((o.by ?? []).filter((id) => id >= 0))];
  let you: Happening['you'] = o.you ?? '', far = 0;
  if (!you) {
    far = 99;
    for (const id of by) { const h = find(w, id); if (h?.you && h.far < REACH && h.far + 1 < far) { you = h.you; far = h.far + 1; } }
    if (!you) far = 0;
  }
  const h: Happening = { id: w.next++, day: w.day, kind, land: o.land, who: o.who ?? [], bots: o.bots ?? [], what: o.what ?? '', pack: o.pack ?? '', n: Math.round((o.n ?? 0) * 10) / 10, by, you, far, seen: o.seen ?? w.you.land === o.land };
  w.past.push(h);
  archive.write?.(h);
  return h.id;
}

export function find(w: Living, id: number): Happening | undefined {
  // Ids only grow, so the page is found by halving.
  let a = 0, b = w.past.length - 1;
  while (a <= b) { const m = (a + b) >> 1, d = w.past[m].id - id; if (!d) return w.past[m]; if (d < 0) a = m + 1; else b = m - 1; }
}

/** The day something happened, or long ago. */
export const when = (w: Living, id: number) => find(w, id)?.day ?? -999;
/** `id`, if it happened within `days`; otherwise -1, because people stop talking about it. */
export const fresh = (w: Living, id: number, days: number) => (id >= 0 && w.day - when(w, id) <= days ? id : -1);

/** Throws away old pages nothing points at. */
export function tidy(w: Living) {
  const held = new Set<number>(), hold = (id: number) => { if (id >= 0) held.add(id); };
  for (const p of w.people) if (p.at !== 'dead') hold(p.why);
  for (const b of w.bots) hold(b.why);
  for (const p of w.packs) { hold(p.why); hold(p.whyProwl); }
  for (const c of w.carts) hold(c.why);
  for (const c of w.calls) hold(c.why);
  for (const l of w.wilds) { hold(l.whyFear); hold(l.whySmall); }
  for (const v of w.villages) { [v.whyHeart, v.hoard, v.shut, v.whySick, v.whyBroken, v.whyGone, ...v.short, ...v.bare, ...v.whyTie].forEach(hold); }
  // what still matters keeps its own cause, so "why" can be asked twice
  for (const h of w.past) if (held.has(h.id)) h.by.forEach(hold);
  w.past = w.past.filter((h) => w.day - h.day < (EVERYDAY.has(h.kind) ? BRIEF : HELD.has(h.kind) ? LONG : KEEP) || held.has(h.id));
}

const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/** One plain sentence for a happening, as someone in the village would say it. */
export function say(w: Living, h: Happening): string { const s = line(w, h); return (s[0].toUpperCase() + s.slice(1)).replace(/\. [a-z]/g, (m) => m.toUpperCase()); }
function line(w: Living, h: Happening): string {
  const v = LANDS[h.land], who = h.who.map((i) => { const p = w.people[i]; return p.trade === 'keeper' || p.trade === 'hand' ? p.name : `${p.name} the ${p.trade === 'maker' ? ['baker', 'smith', 'herbalist', 'weaver', 'glassmaker'][p.makes] : p.trade}`; });
  const name = h.who.length ? w.people[h.who[0]].name : 'Someone', bots = h.bots.map((i) => w.bots[i].name), all = list([...who, ...bots]), A = who[0] ?? bots[0] ?? 'Someone', B = who[1] ?? '', what = h.what;
  const other = GOODS.includes(what as never) ? '' : what;
  switch (h.kind) {
    case 'lit': return `The traveller lit the great lamp of ${v.village}, and people came home.`;
    case 'relit': return `The traveller lit the lamp of ${v.village} again.`;
    case 'kindled': return `People from ${what} walked over with a lantern, and ${v.village} lit its own lamp again.`;
    case 'freed': return `The traveller freed ${v.guardian}, and carts can cross ${v.wild} again.`;
    case 'beaten': return `The traveller broke up ${what} in ${v.wild}.`;
    case 'thinned': return `The traveller cleared the small creatures out of ${v.wild}.`;
    case 'brought': return `The traveller carried ${other || what} to ${v.village}.`;
    case 'took': return `${v.village} gave the traveller ${what} for others.`;
    case 'found': return `The traveller found ${A} in the mist of ${v.wild}.`;
    case 'foundby': return `${list(bots.length ? bots : [who[1]])} found ${A} in the mist of ${v.wild}.`;
    case 'wandered': return `${A} saw the lamp and found the way home to ${v.village} alone.`;
    case 'unanswered': return `${v.village} asked the traveller for help (${what}), and nobody came.`;
    case 'answered': return `The traveller did not come, so ${A} went instead (${what}).`;
    case 'hungry': return `With so few small creatures left in ${v.wild}, ${what} began to starve.`;
    case 'moved': return `${what} came into ${v.wild}.`;
    case 'driven': return `${what} fled into ${v.wild} from the Wandering Hill.`;
    case 'scattered': return `What was left of ${what} fled into ${v.wild}.`;
    case 'shy': return `${what} moved to ${v.wild}, away from the traveller.`;
    case 'fought': return `Two packs fought over ${v.wild}. ${what} was driven out.`;
    case 'came': return `A new pack came out of the mist in ${v.wild}.`;
    case 'fledcold': return `A pack came down into ${v.wild} ahead of the long cold.`;
    case 'spoiled': return `${v.village} had bad luck: ${['rain spoiled the grain', 'water got into the iron pit', 'blight took the herbs', 'moths got into the wool', 'the big kiln cracked'][h.land]}.`;
    case 'still': return `Nothing small is left alive in ${v.wild}. The road is dark at night, and people are afraid to cross.`;
    case 'settled': return `${what} keeps to itself in ${v.wild} now, and carts go by in peace.`;
    case 'unsettled': return `Food ran out in ${v.wild}, and ${what} looks at carts again.`;
    case 'grudge': return `${v.village} had ${what} to spare and sent none to ${LANDS[h.n].village}. They remember being refused.`;
    case 'went': return `Nobody had found ${B}, so ${A} went to look.`;
    case 'wed': return `${A} and ${B} married in ${v.village}.`;
    case 'child': return `${name} was born in ${v.village}.`;
    case 'grown': return `${name} is not a child any more${what ? ` and ${what}` : ''}.`;
    case 'back': return `${A} moved home to ${v.village}.`;
    case 'left': return `${what} starved, and its last hunters wandered off into the mist.`;
    case 'grew': return `${what} has grown fat and bold in ${v.wild}.`;
    case 'hill': return `The Wandering Hill walked into ${v.wild}, and everything made way.`;
    case 'moss': return `Where the Wandering Hill had rested, glowmoss grew and small creatures came to ${v.wild}.`;
    case 'bloom': return `Small creatures are everywhere in ${v.wild}: nothing hunts them any more.`;
    case 'pilfer': return `Small creatures got into the stores of ${v.village} and took ${what}.`;
    case 'cold': return `The long cold began.`;
    case 'thaw': return `The long cold ended.`;
    case 'named': return `People began to call the leader of the pack in ${v.wild} ${what}.`;
    case 'robbed': return `${h.pack || 'A pack'} took a cart of ${what} from ${A} in ${v.wild}.`;
    case 'held': return `${all} brought a cart of ${what} safely past ${h.pack || 'a pack'} in ${v.wild}.`;
    case 'stayed': return `${A} would not set out with ${what}: ${v.wild} was too dangerous.`;
    case 'arrived': return `${A} brought ${what} to ${v.village}, just when it was needed.`;
    case 'gift': return `${A} came to ${v.village} with ${what} and asked nothing for it${h.by.some((id) => find(w, id)?.you === 'did') ? ', because someone had helped them too' : ''}.`;
    case 'repaid': return `${A} came to ${v.village} with ${what}, because ${v.village} once did the same.`;
    case 'refused': return `${v.village} was asked for ${what} and kept it back.`;
    case 'thin': return `The ${what} in ${v.village} is running low.`;
    case 'bare': return `There is no ${what} left in ${v.village}.`;
    case 'plenty': return `There is ${what} again in ${v.village}.`;
    case 'hoard': return `People in ${v.village} began to keep things for themselves.`;
    case 'open': return `People in ${v.village} opened their stores again.`;
    case 'prowl': return `Eyes were seen at night around ${v.village}: ${what} was hungry.`;
    case 'raid': return `${what} broke into ${v.village}.`;
    case 'repelled': return `${v.village} drove ${what} away${all ? ` with ${all}` : ''}.`;
    case 'turned': return `${what} found food elsewhere and left ${v.village} alone.`;
    case 'broken': return `The workshops of ${v.village} were wrecked.`;
    case 'hurt': return `${A} was hurt${what ? ` ${what}` : ''}.`;
    case 'lost': return `${A} was lost in the mist of ${v.wild}.`;
    case 'dead': return `${A} ${what}`;
    case 'mourned': return `${v.village} keeps one window lit in the house of ${A}.`;
    case 'took up': return `${name} took up the work ${h.who.length > 1 ? w.people[h.who[1]].name : 'someone'} had left.`;
    case 'guard': return `${name} joined the guard${what ? ` ${what}` : ''}.`;
    case 'packing': return `${A} began to pack.`;
    case 'stays': return `${A} unpacked again and stayed in ${v.village}.`;
    case 'gone': return `${A} moved away from ${what} to ${v.village}.`;
    case 'stranger': return `${A} came out of the mist and stayed in ${v.village}.`;
    case 'ill': return `A fever came to ${v.village}.`;
    case 'cured': return `The fever in ${v.village} is over.`;
    case 'shutters': return `People in ${v.village} shut their doors, and the lamp burned low.`;
    case 'courage': return `Doors in ${v.village} stood open again.`;
    case 'dark': return `Nobody tended the lamp of ${v.village}, and it went out.`;
    case 'feast': return `${v.village} held a feast${what ? ` for ${what}` : ''}.`;
    case 'fond': return `${A} was looked after in ${v.village} and thinks of it as home.`;
    case 'cleared': return `${list(bots)} drove off ${what} in ${v.wild}.`;
    case 'beatenback': return `${what} was too much for ${list(bots)} in ${v.wild}.`;
    default: return `${h.kind} ${all} ${what} ${v.village}`;
  }
}
