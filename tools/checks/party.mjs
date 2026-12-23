// The party: who joins, who doesn't, and what it changes. Each check runs inside the page: see combat.mjs for the rules it has to keep.
const party = (run) => `(async () => {
  const { party, together, hero, THREE } = fun, said = [], log = [], voice = party.voice, { spawn } = places.world.map;
  const one = (id, more) => ({ id, name: id, level: 3, classId: 'emberblade', health: 80, maxHealth: 100, down: false, pos: hero.pos.clone(), consider: () => ({ yes: true, reason: 'mood' }),
    join() { log.push('join ' + id); }, leave(why) { log.push('leave ' + id + ' ' + why); }, lift() { log.push('lift ' + id); this.down = false; }, refused(how) { log.push('refused ' + id + ' ' + how); }, ...more });
  const wait = (s) => { for (let i = 0; i < s * 30; i++) together.update(1 / 30); };
  const press = (a) => { fun.input.press(a, 'desktop'); fun.input.release(a); };
  hero.place(spawn.x, spawn.z, 0);
  party.voice = { tell: (who, what, { reason }) => said.push([who.id, what, reason].filter(Boolean).join(' ')), note() {} };
  const clear = () => { if (party.asking) party.answer(false); for (const m of [...party.members]) party.dismiss(m); };
  try { return await (${run})({ party, together, one, wait, press, said, log, hero, THREE }); } finally { clear(); wait(61); party.voice = voice; }
})()`;

export default {
  'someone who asks joins on a yes, and goes on a no': party(({ party, one, wait, press, log }) => {
    const card = document.querySelector('#asks'), a = one('a'), b = one('b');
    if (!party.ask(a) || !card.classList.contains('on')) return 'No card came up';
    if (party.ask(b)) return 'A second one could ask at the same time';
    press('welcome');
    if (!party.has('a') || card.classList.contains('on')) return 'The key for yes did not let them join';
    party.ask(b); press('decline');
    if (party.has('b') || log.at(-1) !== 'refused b declined') return `The key for no did: ${log.at(-1)}`;
    party.ask(b); wait(21);
    if (party.asking || log.at(-1) !== 'refused b ignored') return `Without an answer: ${log.at(-1)}`;
    if (document.querySelectorAll('#party .member').length !== 1) return 'The number of frames is wrong';
  }),
  'someone invited decides for themselves, and a no stands for a minute': party(({ party, one, wait, said }) => {
    let mood = false, asked = 0;
    const c = one('c', { consider: () => { asked++; return { yes: mood, reason: 'busy' }; } });
    party.invite(c);
    if (said.length) return 'The answer came without a thought';
    wait(2);
    if (said.join() !== 'c no busy' || party.has('c')) return `They said: ${said}`;
    mood = true;
    for (let i = 0; i < 5; i++) { party.invite(c); wait(2); }
    if (party.has('c') || asked !== 1) return `Asking again and again changed the answer (asked ${asked} times)`;
    wait(61); party.invite(c); wait(2);
    if (!party.has('c') || said.at(-1) !== 'c yes busy') return `A minute later they said: ${said.at(-1)}`;
  }),
  'there is room for three': party(({ party, one, wait, said }) => {
    for (const id of ['d', 'e', 'f', 'g']) party.invite(one(id));
    wait(2);
    if (party.members.length !== 3 || said.at(-1) !== 'g no full') return `${party.members.length} joined, and the last one said: ${said.at(-1)}`;
    if (party.ask(one('h'))) return 'Someone could ask to join a full party';
    const low = Math.max(...[...document.querySelectorAll('#party .member')].map((m) => m.getBoundingClientRect().bottom));
    if (low > innerHeight * 0.56) return `The frames reach down to ${Math.round((low / innerHeight) * 100)}% of the height, where the chat is`;
  }),
  'standing by someone who fell helps them up': party(({ party, one, wait, log, hero, THREE }) => {
    const i = one('i', { down: true });
    party.gather([i]);
    i.pos.x += 6; wait(3);
    if (!i.down) return 'They were helped from six metres away';
    i.pos.copy(hero.pos).add(new THREE.Vector3(1, 0, 0)); wait(1);
    if (!i.down || !(party.helping?.done > 0.3)) return 'One second was enough, or nothing began';
    i.pos.x += 6; wait(0.1); i.pos.x -= 6; wait(1.5);
    if (!i.down) return 'Walking off did not give it up';
    wait(1);
    if (i.down || log.filter((l) => l === 'lift i').length !== 1) return `After two seconds: ${log}`;
  }),
  'the frames show health and falls, and their button removes a member': party(({ party, one, wait, log }) => {
    const j = one('j');
    party.gather([j]); wait(3);
    const f = document.querySelector('#party .member'), share = () => f.querySelectorAll('i')[1].getBoundingClientRect().width / f.querySelector('.bar').getBoundingClientRect().width;
    if (Math.abs(share() - 0.8) > 0.02) return `80% health shows as ${share()}`;
    j.health = 20; wait(2);
    if (Math.abs(share() - 0.2) > 0.02) return `20% health shows as ${share()}`;
    j.down = true; j.pos.x += 5; wait(0.1);
    if (!f.classList.contains('down') || !/Help/.test(f.textContent)) return 'A fallen member looks like any other';
    f.querySelector('.off').click();
    if (party.has('j') || f.isConnected || log.at(-1) !== 'leave j dismissed') return `The button did: ${log.at(-1)}`;
  }),
  'a fight is tougher with a party, brings no more, and does not change halfway': party(async ({ party, one, hero }) => {
    const { enemies } = fun, plan = places.world.map.encounters[0], fresh = () => enemies.enter([plan]);
    const health = () => enemies.standing.map((e) => e.health.max);
    await fresh(); const alone = health();
    party.gather([one('k'), one('l')]);
    hero.place(plan.at[0], plan.at[1], 0);
    enemies.update(1 / 60, 900);
    const both = health(), worth = enemies.standing.map((e) => e.health.worth);
    const wrong = both.findIndex((h, i) => Math.abs(h - alone[i] * (1 + 2 * fun.difficulty.party)) > 0.5);
    if (wrong >= 0) return `With two members ${alone[wrong]} health became ${both[wrong]}`;
    if (worth.some((h, i) => Math.abs(h - alone[i]) > 0.5)) return 'Tougher enemies also bring more';
    party.dismiss(party.members[0]);
    enemies.update(1 / 60, 900.02);
    if (health().some((h, i) => h !== both[i])) return 'Sending someone off in a fight made it easier';
    await enemies.enter(places.world.map.encounters);
    hero.place(places.world.map.spawn.x, places.world.map.spawn.z, 0);
  }),
};
