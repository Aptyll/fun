// Plays the fights of a map many times with imagined players, to see how hard they are and how long they last.
// Usage: npm run build, then node tools/balance.mjs [--map=autumn] [--runs=60] [--mode=fights|journey|road] [--skill=weak,average,careful,strong] [--only=0,4] [--set=harm:1.5,crowd:3] [--damage=0.2] [--health=0.2] [--pages=4] [--class=sage|wayfinder] [--try=file.mjs] [--json=out.json]
//   fights:  each fight alone, starting at full health, one try.
//   journey: all fights in order from the entrance, falling and walking back included. road: the same without the side paths of the first map.
//   On every map after the first the hero arrives with what the maps before it would have given (`pack` below). In fights mode only with --packed.
//   --walk=4: a later walk along the road (src/game/walk.ts), with its roaming packs, a hero of the level docs/LEVELS.md expects there, and gear from the maps before.
//   --set: other numbers for src/game/difficulty.ts.
//   --try: a module whose default export (plans, enemy?) changes the plans, and every enemy as it is placed, to test numbers before writing them into the game.
//   --party=2: that many adventurers come along (three at most). The player does not help them up, they rise when the fight is over.
//   --damage and --health are bonuses as gear would give them (0.2 is +20%).
// With gear in the game, drops and upgrades are the start of the next fight's strength: hits x and lasts x compare damage and staying power with a hero without gear.
// The players are guesses (PLAYERS below), not measurements of people. Compare runs with each other rather than trusting one number.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { builtGame, flags, openBrowser, openGame } from './lib/game.mjs';

/**
 * notice: share of warned blows they respond to. react: seconds until they do, and its spread. lead: how long before the blow they dodge, and its spread.
 * busy: share of the time in reach that they keep attacking. aim: error in radians. skills: chance per second to use an ability that is ready.
 * patient: attacks only when nothing is about to land nearby, and backs off between attacks. tempers: spends embers on gear.
 * rest: they wait before the next fight until health is above this share (only between fights).
 */
const PLAYERS = {
  weak: { notice: 0.35, react: [0.6, 0.15], lead: [0.5, 0.2], busy: 0.5, aim: 0.45, skills: 0.08, rest: 0.3 },
  average: { notice: 0.65, react: [0.42, 0.1], lead: [0.38, 0.12], busy: 0.75, aim: 0.22, skills: 0.3, rest: 0.5, tempers: true },
  /** Not quick, but watches everything and takes no risks: must be able to win every fight. */
  careful: { notice: 0.97, react: [0.38, 0.07], lead: [0.28, 0.06], busy: 0.6, aim: 0.15, skills: 0.5, rest: 0.95, patient: true, tempers: true },
  /** Holds the attack button and never dodges: shows whether warnings matter. */
  masher: { notice: 0, react: [0.42, 0.1], lead: [0.4, 0.1], busy: 1, aim: 0.15, skills: 0.3, rest: 0.3 },
  strong: { notice: 0.92, react: [0.3, 0.06], lead: [0.28, 0.06], busy: 0.95, aim: 0.08, skills: 0.9, rest: 0.6, tempers: true },
};

const mode = flags.mode ?? 'fights', runs = +(flags.runs ?? 60), skills = (flags.skill ?? 'weak,average,careful').split(','), map = flags.map ?? 'autumn', walk = +(flags.walk ?? 1);
const bonus = { damage: +(flags.damage ?? 0), health: +(flags.health ?? 0) };

const change = flags.try && (await import(pathToFileURL(flags.try))).default.toString();

const game = await builtGame();
const browser = await openBrowser();
const open = async () => {
  const page = await openGame(browser, `still&soft&map=${map}${flags.class ? `&class=${flags.class}` : ''}`, { width: 64, height: 36, url: game.url });
  if (change) await page.evaluate((c) => { window.change = (0, eval)(`(${c})`); window.change(places.world.map.encounters); }, change);
  await page.evaluate((set) => Object.assign(fun.difficulty, set), Object.fromEntries((flags.set ?? '').split(',').filter(Boolean).map((v) => v.split(':')).map(([k, v]) => [k, +v])));
  await page.evaluate((n) => { fun.walk.start(n); }, walk);
  await page.evaluate((n) => { window.COMPANY = n; }, +(flags.party ?? 0));
  await page.evaluate(install);
  return page;
};

/** In the page: everything that plays a run. */
function install() {
  const { fun, places } = window, { hero, fight, enemies, warnings, fall, U, THREE } = fun, { layout } = places, map = places.world.map, PLANS = [...fun.fights()], WALK = fun.walk.now;
  const normal = ([m, s]) => m + s * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.2832);
  hero.settle = () => { hero.weapon.matrix.makeRotationY(hero.heading).setPosition(hero.pos.x + Math.sin(hero.heading) * 0.4, hero.pos.y + 1.2, hero.pos.z + Math.cos(hero.heading) * 0.4); }; // skeleton, cloth and embers change nothing in a fight and take most of the time
  let t = 20, rec = null;
  fight.on('hit', (h) => { if (h.target === hero && rec) { rec.lost += h.lost; rec.by[h.kind] = (rec.by[h.kind] ?? 0) + h.lost; rec.low = Math.min(rec.low, hero.health.ratio); } });
  fight.on('evade', () => { if (rec) rec.dodged++; });
  fight.on('death', (h) => { if (rec) { if (h.target === hero) rec.falls++; else rec.beaten++; } });

  // --- finding the way
  const S = 0.5, openAt = (x, z) => layout.edgeDist(x, z) >= 1.0 && layout.BLOCKERS.every((b) => Math.hypot(x - b.x, z - b.z) >= b.r + 0.4);
  function route(to, near) {
    const key = (a, b) => a * 1000 + b, sx = hero.pos.x, sz = hero.pos.z, from = new Map([[key(0, 0), null]]), todo = [[0, 0]];
    for (let n = 0; n < todo.length; n++) {
      const [a, b] = todo[n];
      if (Math.hypot(sx + a * S - to[0], sz + b * S - to[1]) < (near ?? 1.2)) { const way = []; for (let k = [a, b]; k; k = from.get(key(...k))) way.push([sx + k[0] * S, sz + k[1] * S]); return way.reverse(); }
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const k = key(a + i, b + j);
        if (!from.has(k) && openAt(sx + (a + i) * S, sz + (b + j) * S)) { from.set(k, [a, b]); todo.push([a + i, b + j]); }
      }
    }
    return [to];
  }

  // what the class being played can do, and from how far away. One that fights from afar keeps its step for getting away, so nobody uses it here
  const AFAR = !!hero.craft, move = (role) => hero.forms.list.find((a) => a.role === role).move, GUARDS = move('guard');
  const ARCHER = move('arrive') === 'vault', turned = new THREE.Vector3(); // shoots while running, and from further away
  const SKILLS = [[move('around'), AFAR ? 3.4 : 2.4], ...(AFAR ? [] : [[move('arrive'), 6]]), [move('ahead'), ARCHER ? 11 : 7], [move('call'), 9]];

  // the boss stands apart from the ordinary fights; here it is simply the sixth
  const { boss } = fun, BOSS = PLANS.length, TIER = Object.values(places.MAPS).filter((m) => m.encounters?.length).indexOf(map), extra = fun.tier();
  const GUARD = { autumn: { at: [-50, 9], from: [-43, 8], wake: 0 }, glasswood: { at: [-47, -1], from: [-42, 3], wake: 0 },
    bellfrost: { at: [2.2, -2.8], from: [4.6, 3.4], wake: 0 },
    reach: { at: [-70.0, -1.0], from: [-63.0, -1.0], wake: 0 } }[map.id]; // in front of its post, close enough to wake it. The Heron is not here: this player doesn't know to climb out of its flood
  window.count = PLANS.length + (GUARD ? 1 : 0);
  // from one fight to the nearest that is left, and the boss last
  window.order = [];
  for (let at = [map.arrive.x, map.arrive.z], left = [...PLANS.keys()]; left.length;) {
    if (WALK < 2) { window.order = left; break; }
    const far = (i) => Math.hypot(PLANS[i].at[0] - at[0], PLANS[i].at[1] - at[1]), i = left.sort((a, b) => far(a) - far(b)).shift();
    window.order.push(i); at = PLANS[i].at;
  }
  if (GUARD) window.order.push(BOSS);
  /** Ground that hurts: mist, and the burning trail of some elites. */
  const bad = () => [...enemies.hazards.pools, ...enemies.light.scorches.map((s) => ({ at: { x: (s.a.x + s.b.x) / 2, z: (s.a.z + s.b.z) / 2 }, radius: s.wide / 2 + s.a.distanceTo(s.b) / 2 + 0.2 }))];
  const near = (e) => Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z);
  const guard = () => (boss.now && !boss.now.health.dead && !['asleep', 'leave'].includes(boss.now.state) ? boss.now : null);

  function player(P) {
    const seen = new WeakMap(), want = new THREE.Vector3(), aside = new THREE.Vector3();
    let busy = true, until = 0, mark = null, noticed = 0, wayOut = -1, way = null, goal = null, near = 0, stuck = 0, loose = 0, turn = 0;
    return {
      /** One frame of a fight: sets where to walk and presses buttons. */
      fight(foes, dt, home) {
        want.set(0, 0, 0);
        way = null;
        const pos = hero.pos;
        // warnings on the ground
        let threat = null;
        for (const w of warnings.live) {
          if (t >= w.end || w.gone < t || (w.size.shape === 'circle' && w.size.radius === 1.7)) continue; // that size is the glow before a ring, not a blow
          if (!seen.has(w)) seen.set(w, Math.random() < P.notice ? { from: w.start + Math.max(0.12, normal(P.react) * (w.size.shape === 'wave' ? 0 : 1)), // a glow at the boss's feet announces each ring
            roll: w.end - Math.max(0.08, normal(P.lead)) } : null);
          const plan = seen.get(w);
          if (w.size.shape === 'wave') { // a ring: jump through it towards its middle as it arrives
            const from = w.size.from ?? 0, away = Math.hypot(pos.x - w.at.x, pos.z - w.at.z) - from - (w.size.radius - from) * w.progress, left = away / ((w.size.radius - from) / (w.end - w.start));
            if (plan && t >= plan.from && left > -0.05 && left < 0.75 && (!threat || w.end < threat.w.end)) threat = { w, plan: { roll: left <= w.end - plan.roll ? t : Infinity }, ring: true };
            continue;
          }
          if (plan && t >= plan.from && w.covers(pos, 0.3) && (!threat || w.end < threat.w.end)) threat = { w, plan };
        }
        for (const b of enemies.beams.live) { // light that turns: roll through it as it arrives
          if (b.power < 0.3) { seen.delete(b); continue; }
          if (!seen.has(b)) seen.set(b, Math.random() < P.notice);
          const x = b.to.x - b.from.x, z = b.to.z - b.from.z, l = Math.hypot(x, z), side = ((pos.x - b.from.x) * z - (pos.z - b.from.z) * x) / l, ahead = ((pos.x - b.from.x) * x + (pos.z - b.from.z) * z) / l;
          const was = b.was ?? side; b.was = side;
          if (threat || !seen.get(b) || Math.abs(side) > 1.2 || ahead < 0 || ahead > l + 0.5) continue;
          const comes = (was - side) * Math.sign(side) > 0.002; // one that stays where it is, such as the tie between two elites, is only stepped out of
          want.set(-z, 0, x).multiplyScalar((comes ? 1 : -1) * Math.sign(side) / l);
          if (comes) hero.act('roll');
          return want;
        }
        if (threat) {
          aside.subVectors(pos, threat.w.at).setY(0);
          if (threat.w.size.shape === 'fan' && aside.length() < threat.w.size.radius * 0.6) aside.set(aside.z, 0, -aside.x); // close to a bite the short way out is sideways
          if (aside.lengthSq() < 0.01) aside.set(Math.sin(t * 9), 0, Math.cos(t * 9));
          if (threat.w.size.shape === 'lane') aside.set(Math.cos(threat.w.heading), 0, -Math.sin(threat.w.heading)).multiplyScalar(Math.sign(aside.x * Math.cos(threat.w.heading) - aside.z * Math.sin(threat.w.heading)) || 1);
          if (threat.ring) { if (t < threat.plan.roll) return want; aside.negate(); }
          want.copy(aside.normalize());
          if (t >= threat.plan.roll) hero.act(hero.ready(GUARDS) === 1 && Math.random() < P.skills ? GUARDS : 'roll');
          return want;
        }
        // mist or fire underfoot
        const pool = bad().find((p) => Math.hypot(p.at.x - pos.x, p.at.z - pos.z) < p.radius + 0.1);
        if (pool) { if (wayOut < 0) wayOut = t + Math.max(0.15, normal(P.react)); } else wayOut = -1;
        if (pool && t > wayOut) { want.subVectors(pos, pool.at).setY(0).normalize(); return want; }
        const dark = (guard()?.lamps ?? []).filter((l) => !l.lit).sort((a, b) => a.at.distanceTo(pos) - b.at.distanceTo(pos))[0]; // the last boss is shut until its lamps burn
        if (dark && t - (this.dim ??= t) > P.react[0] * 3) { want.subVectors(dark.at, pos).setY(0).normalize(); return want; }
        if (!dark) this.dim = undefined;
        if (!foes.length) return want; // it is under the sand
        // attack, with pauses
        const foe = foes[0], to = aside.subVectors(foe.pos, pos).setY(0), d = to.length() - foe.radius, angle = Math.atan2(to.x, to.z);
        to.normalize();
        if (t > until) { busy = Math.random() < P.busy; until = t + 0.4 + Math.random() * 0.8; }
        if (P.patient && (!busy || warnings.live.some((w) => seen.get(w) && t < w.end && Math.hypot(pos.x - w.at.x, pos.z - w.at.z) < 3))) {
          if (foe.kind === 'nightbloom') { if (d > 1.6) want.copy(to); } // its rings rise further out, so close to it is the safe place
          else if (d < 3.5) { // backs off, but neither out of the fight nor into mist
            want.copy(to).negate();
            const off = Math.hypot(pos.x + want.x * 2 - home[0], pos.z + want.z * 2 - home[1]) > 5 || bad().some((p) => Math.hypot(p.at.x - pos.x - want.x, p.at.z - pos.z - want.z) < p.radius + 0.5);
            if (off) want.set(to.z, 0, -to.x);
          }
          return want;
        }
        if (!busy) return want;
        if (foe !== mark) { mark = foe; noticed = t + Math.max(0.1, normal(P.react)) * (foes.length > 1 ? 0.7 : 1.3); } // it takes a moment to turn to someone new
        if (t < noticed) return want;
        const aim = angle + normal([0, P.aim]);
        for (const [m, close] of SKILLS) if (d < close && hero.ready(m) === 1 && Math.random() < P.skills * dt) { hero.act(m, aim, d); return want; }
        if (ARCHER) { // stays out of reach and shoots while walking; how well depends on how much they notice
          if (d < 4.2 && P.notice > 0.5) { want.copy(to).negate().addScaledVector(turned.set(to.z, 0, -to.x), 0.7).normalize(); if (d < 1.6 && Math.random() < P.notice * dt * 2) hero.act('vault', aim, d); } else if (d > 9) want.copy(to);
          if (d < 11 && !hero.queued) hero.act('attack', aim, d);
          return want;
        }
        const near = AFAR ? 8 : 2.0;
        if (P.patient && d > near) { // walks round mist
          const x = pos.x + to.x * 1.2, z = pos.z + to.z * 1.2, p = bad().find((p) => Math.hypot(p.at.x - x, p.at.z - z) < p.radius + 0.3);
          if (p) { want.set(to.z, 0, -to.x).multiplyScalar(Math.sign((x - p.at.x) * to.z - (z - p.at.z) * to.x) || 1); return want; }
        }
        if (AFAR && d < 3 && Math.random() < P.skills) want.copy(to).negate(); // gives ground while shooting
        if (d > near) want.copy(to); else if (!hero.queued) hero.act('attack', aim);
        return want;
      },
      /** One frame of walking to a place. */
      walk(to) {
        if (goal !== to || !way) { goal = to; way = [...route(to), to]; near = 0; stuck = t; }
        while (near < way.length - 1 && Math.hypot(way[near][0] - hero.pos.x, way[near][1] - hero.pos.z) < 0.6) { near++; stuck = t; }
        if (t - stuck > 2.5) { way = null; loose = t + 0.7; turn = Math.random() * 6.2832; }
        if (t < loose) return want.set(Math.sin(turn), 0, Math.cos(turn)); // caught on a corner: a few steps anywhere else, as a person would
        const p = way?.[near] ?? to;
        return want.set(p[0] - hero.pos.x, 0, p[1] - hero.pos.z).normalize();
      },
    };
  }

  // --- gear: they pick up everything and wear what makes them stronger; `tempers` spends the embers
  const { loot } = fun, sum = (n) => ({ hit: n.damage * n.attackSpeed * (1 + Math.min(1, n.critChance) * (n.critDamage - 1)), last: n.health * (1 + n.armour / 100) });
  const BASE = sum(hero.stats.base);
  let found = [], upgrades = 0;
  if (loot) {
    const drop = loot.loot.drop.bind(loot.loot);
    loot.loot.drop = (at, o) => { const item = drop(at, o); if (item) found.push(item.rarity); return item; };
  }
  const worth = (n, power) => { const s = sum(n); return s.hit * s.last * (1 + (n.moveSpeed - 1) * 0.5 + (n.haste - 1) * 0.3) * (power ? 1.15 : 1); };
  function dress(P) {
    for (const item of [...loot.gear.bag]) {
      const place = ({ greatsword: 'blade', cleaver: 'blade', longblade: 'blade', cloak: 'cloak', mail: 'mail' })[item.kind] ?? 'keepsake', old = loot.gear.worn[place];
      const before = worth(hero.stats.now, old?.power);
      loot.gear.wear(item);
      if (worth(hero.stats.now, item.power) > before * 1.03) upgrades++; else if (old) loot.gear.wear(old);
    }
    for (const item of [...loot.gear.bag]) loot.gear.melt(item);
    if (P.tempers) for (let more = true; more;) more = ['blade', 'mail', 'cloak', 'keepsake'].some((s) => loot.gear.worn[s] && loot.gear.temper(loot.gear.worn[s]));
  }

  /** Places every spark, wherever takes their fancy. */
  const grow = () => {
    const { forms } = hero, any = (list) => list[Math.floor(Math.random() * list.length)];
    for (let n = 0; n < 200; n++) {
      const open = [...forms.list.map((a) => a.role), 'heart'].flatMap((place) => forms.path(place).filter((s) => s.state === 'open').map((s) => [place, any(s.options).id]));
      if (!open.length) break;
      forms.take(...any(open));
    }
  };
  /** What the maps before this one gave: nine finds from each, a level higher for the later ones, and the first boss's rewards. */
  const AT = [1, 10, 11, 12, 14, 15, 17, 18, 20, 21, 22, 24, 25, 26, 28, 29, 30, 30, 30, 30, 30]; // the hero's level as each walk begins, from docs/LEVELS.md
  function pack(P) {
    if (WALK > 1) { // some of what the last eight maps gave, and a level that fits
      const gone = (WALK - 1) * 5 + TIER, back = (k) => fun.climb.levels(Math.floor(k / 5) + 1, k % 5);
      loot.gear.gain(1e5);
      for (let k = Math.max(0, gone - 8); k < gone; k++) for (let n = 0; n < 12; n++) { loot.gear.take(loot.loot.make({ level: 1 + back(k) + (n % 2), best: n > 9 ? 'rare' : undefined })); if (n % 6 === 5) dress(P); }
      hero.forms.fill({ earned: fun.climb.TOTAL[Math.floor(AT[WALK - 1] + (AT[WALK] - AT[WALK - 1]) * TIER / 5) - 2] });
      grow();
      return;
    }
    const give = (o) => { loot.gear.take(loot.loot.make(o)); dress(P); };
    for (let m = 0; m < TIER; m++) {
      for (let n = 0; n < 9; n++) give({ level: 1 + m * fun.difficulty.climb + (n > 4 ? 1 : 0), best: n === 8 ? 'magic' : undefined });
      if (m === 0) for (const rarity of ['legendary', 'rare', 'rare', 'magic', 'magic', 'common']) give({ level: 3, rarity });
    }
    hero.forms.fill({ earned: [0, 1300, 2800, 4400, 5900][TIER] });
    grow();
  }
  const still = new THREE.Vector3(), fresh = () => ({ seconds: 0, lost: 0, low: 1, falls: 0, dodged: 0, beaten: 0, by: {} });
  function step(want) {
    const dt = fight.pace(1 / 60);
    t += dt;
    U.uTime.value = t;
    fall.update(1 / 60);
    warnings.update(t);
    hero.update(dt, t, want);
    enemies.update(dt, t);
    boss.now?.update(dt, t);
    if (COMPANY) { fun.adventurers.update(dt, t); fun.together.update(dt); }
    loot?.update(dt, t);
    return dt;
  }
  const hunters = () => guard() ? [guard()] : fight.within('enemy', hero.pos, 26).filter((e) => e.hunting);

  window.run = async (P, bonus, order, single, packed) => {
    hero.stats.set('test', { more: bonus });
    if (hero.down) { hero.act('rise'); for (let i = 0; i < 90; i++) hero.update(1 / 60, (t += 1 / 60), still); }
    enemies.luck = Math.random; // elites that are not planned turn up as they do in the game
    await enemies.enter(single ? PLANS.slice(order[0], order[0] + 1) : PLANS, extra);
    if (window.change) for (const e of enemies.all) window.change(null, e);
    if (order.includes(BOSS)) { if (!boss.now || boss.now.health.dead || boss.now.state !== 'asleep' || boss.now.part || boss.now.wary) { boss.enter(map.id); await boss.load(); boss.now.soften = function () { this.calmDown(); this.state = 'calm'; this.shut = false; this.act = null; this.vel.set(0, 0, 0); for (const n of [...(this.stones?.keys() ?? [])]) this.unblock(n); }; } } // skip its farewell, after which it would stay friendly
    hero.forms?.fill(null);
    if (loot) { loot.leave(); loot.gear.reset(); if (packed) pack(P); }
    const began = hero.forms.total;
    fun.patience.fill(null); // help for someone who was stuck in the run before
    warnings.clear();
    fight.hold = fight.slow = 0;
    hero.place(map.spawn.x, map.spawn.z, map.spawn.heading);
    hero.health.heal(1e9);
    if (COMPANY) {
      const { party, adventurers } = fun;
      adventurers.p.lit = () => false; // nobody else comes by
      for (const m of [...party.members]) party.dismiss(m);
      party.gather(['wren', 'bram', 'pip'].slice(0, COMPANY).map((id) => { const a = adventurers.find(id); a.grow(hero.forms.level); return a.member; }));
      await adventurers.enter(map); // where they join the hero, on every map
      if (party.members.length !== COMPANY) throw new Error(`${party.members.length} came along`);
    }
    const you = player(P), done = [], all = { seconds: 0, waited: 0 };
    for (const index of order) {
      if (done.reduce((n, f) => n + f.falls, 0) > 14) break; // they gave up
      const last = index === BOSS, plan = last ? GUARD : PLANS[index], slot = single ? 0 : index, over = () => (last ? boss.now.health.dead : enemies.fights[slot].wave >= plan.waves.length);
      rec = fresh(); found = []; upgrades = 0;
      const filled = Object.keys(loot?.gear.worn ?? {}).length; // places filled for the first time count as upgrades too
      const s = sum(hero.stats.now);
      rec.hit = s.hit / BASE.hit; rec.last = s.last / BASE.last;
      if (single) { // begin where the road enters the fight
        you.walk(plan.at);
        const path = route(plan.at), at = last ? GUARD.from : path.findLast((p) => Math.hypot(p[0] - plan.at[0], p[1] - plan.at[1]) > plan.wake + 1) ?? path[0];
        hero.place(at[0], at[1], Math.atan2(plan.at[0] - at[0], plan.at[1] - at[1]));
      }
      rec.start = null;
      let part = 0, tries = 0, on = false, dt = 1 / 60;
      const health = () => (rec.start ??= hero.health.ratio);
      for (let n = 0; n < 60 * (last ? 1200 : 300) && !over(); n++) {
        const foes = hero.down ? [] : hunters(), met = foes.length > 0 || (!hero.down && enemies.all.some((e) => e.hunting && near(e) < 26));
        if (met && !on) { on = true; tries++; health(); }
        if (hero.down) on = false;
        if (last && boss.now.part > part) { part = boss.now.part; rec.parts = part; }
        all.seconds += 1 / 60;
        if (on) rec.seconds += 1 / 60;
        let want = still;
        if (hero.down || hero.doing === 'rise') { if ((single && rec.falls) || rec.falls > 14) break; }
        else if (met) want = you.fight(foes, dt, plan.at);
        else if (hero.health.ratio < P.rest) all.waited += 1 / 60;
        else want = you.walk(plan.at);
        dt = step(want);
      }
      // let shells in the air land, and mist thin out
      for (let i = 0; i < 60 && !hero.down; i++) { step(still); all.seconds += 1 / 60; }
      if (loot && !single && !hero.down) {
        if (index === (map.id === 'autumn' ? 3 : PLANS.length - 2)) for (let n = 0; n < 2; n++) loot.loot.drop(hero.pos, { level: 1 + extra }); // the chest behind this fight, as the game fills it
        for (let n = 0; n < 60 * 25 && loot.loot.lying.length; n++) { const l = loot.loot.lying.find((o) => !o.full); if (!l) break; step(hunters().length ? you.fight(hunters(), 1 / 60, plan.at) : you.walk([l.beam.at.x, l.beam.at.z])); all.seconds += 1 / 60; }
        dress(P);
        grow();
        upgrades += Object.keys(loot.gear.worn).length - filled;
      }
      done.push({ found, upgrades, index, ...rec, tries, won: over(), alive: last ? [`${Math.round(boss.now.health.ratio * 100)}%`] : enemies.fights[slot].waves.flat().filter((e) => !e.health.dead).map((e) => `${e.kind} ${e.state} ${e.pos.x.toFixed(1)},${e.pos.z.toFixed(1)}`), at: [hero.pos.x, hero.pos.z], left: hero.health.ratio, max: hero.health.max, waves: last ? part : enemies.fights[slot].wave });
      if (!over() && !single) break;
    }
    rec = null;
    return { fights: done, earned: hero.forms.total - began, level: hero.forms.level, ...all };
  };
}

// --- share the runs among pages
const pages = await Promise.all(Array.from({ length: +(flags.pages ?? 4) }, open)), jobs = [];
const ids = await (async () => { return flags.only ? flags.only.split(',').map(Number) : pages[0].evaluate(() => window.order); })();

for (const who of skills) for (let r = 0; r < runs; r++) {
  if (mode === 'fights') for (const i of ids) jobs.push({ who, order: [i], single: true, packed: 'packed' in flags });
  else jobs.push({ who, order: mode === 'road' && map === 'autumn' ? [0, 3, 5] : null /* all, in the page's own order. The other maps have no list of their own, so there the road is the whole map */, single: false, packed: true });
}
const results = [];
await Promise.all(pages.map(async (page) => {
  for (let j; (j = jobs.shift());) {
    const r = await page.evaluate(([P, b, o, s, k]) => window.run(P, b, o ?? window.order, s, k), [PLAYERS[j.who], bonus, j.order, j.single, j.packed]);
    results.push({ who: j.who, ...r });
  }
}));
await browser.close(); game.close();
if (flags.json) writeFileSync(flags.json, JSON.stringify(results));

const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), pct = (v) => `${Math.round(v * 100)}%`, col = (v, n = 9) => String(v).padStart(n);
const NAMES = { autumn: ['1 road pack', '2 south Scrapjaw', '3 north path', '4 plaza', '5 ledge below', '6 Gatewarden'], glasswood: ['1 Geodling', '2 Prismsnail', '3 south path', '4 last stand', '5 Great Snuffer'] }[map] ?? [];
for (const who of skills) {
  const mine = results.filter((r) => r.who === who);
  console.log(`\n${who}, ${mode}, ${runs} runs${bonus.damage || bonus.health ? `, +${pct(bonus.damage)} damage +${pct(bonus.health)} health` : ''}`);
  console.log(['fight           ', col('falls'), col('seconds'), col('lost'), col('lowest'), col('dodged'), ...(results[0].fights[0].found ? [col('drops'), col('upgrades'), col('hits x'), col('lasts x')] : []), '  where the damage comes from'].join(''));
  for (const i of [...new Set(mine.flatMap((r) => r.fights.map((f) => f.index)))].sort()) {
    const f = mine.flatMap((r) => r.fights.filter((x) => x.index === i)), won = f.filter((x) => x.won), by = {};
    for (const x of f) for (const [k, v] of Object.entries(x.by)) by[k] = (by[k] ?? 0) + v;
    const total = Object.values(by).reduce((a, b) => a + b, 0) || 1;
    console.log([(walk > 1 ? `fight ${i + 1}` : NAMES[i] ?? `fight ${i + 1}`).padEnd(16), col(mode === 'fights' ? pct(mean(f.map((x) => +(x.falls > 0)))) : mean(f.map((x) => x.falls)).toFixed(2)), col(mean((won.length ? won : f).map((x) => x.seconds)).toFixed(0)), col(mean(f.map((x) => x.lost / x.max)).toFixed(2)), col(pct(mean(f.map((x) => x.low)))), col(mean(f.map((x) => x.dodged)).toFixed(1)), ...(f[0].found ? [col(mean(f.map((x) => x.found.length)).toFixed(1)), col(mean(f.map((x) => x.upgrades)).toFixed(1)), col(mean(f.map((x) => x.hit)).toFixed(2)), col(mean(f.map((x) => x.last)).toFixed(2))] : []),
      `  ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v / total)}`).join(', ')}${f.some((x) => !x.won && !x.falls) ? `  UNFINISHED ${f.filter((x) => !x.won && !x.falls).length}, hero at ${f.find((x) => !x.won && !x.falls).at.map((n) => n.toFixed(0))}, left: ${f.find((x) => !x.won && !x.falls).alive}` : ''}`].join(''));
  }
  if (mode !== 'fights') console.log(`whole way: ${(mean(mine.map((r) => r.seconds)) / 60).toFixed(1)} min, ${mean(mine.map((r) => r.fights.reduce((n, f) => n + f.falls, 0))).toFixed(1)} falls (half of the runs at most ${mine.map((r) => r.fights.reduce((n, f) => n + f.falls, 0)).sort((a, b) => a - b)[Math.floor((mine.length - 1) / 2)]}, most ${Math.max(...mine.map((r) => r.fights.reduce((n, f) => n + f.falls, 0)))}), ${pct(mean(mine.map((r) => +r.fights.every((f) => !f.falls))))} never fall, ${mean(mine.map((r) => r.waited)).toFixed(0)} s waiting to mend, ${mean(mine.map((r) => r.earned)).toFixed(0)} experience, level ${mean(mine.map((r) => r.level)).toFixed(1)} at the end`);
}
