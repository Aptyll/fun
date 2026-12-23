// The on-screen display, energy and levels. Each check runs inside the page: see combat.mjs for the rules it has to keep.
export default {
  'the line about a new ability is one line at the bottom, not a column over the hero': async () => {
    const note = document.querySelector('#newability'), was = [note.className, note.innerHTML];
    note.innerHTML = '<span>Choose how an ability grows</span> <span class="ui-key">K</span>';
    note.className = 'fresh on';
    document.body.append(Object.assign(document.createElement('div'), { className: 'news', id: 'a-mark' })); // what stands over people with something to say
    const { offsetWidth: w, offsetHeight: h, className } = note;
    document.querySelector('#a-mark').remove();
    [note.className, note.innerHTML] = was;
    if (w < 150 || h > 80) return `With the classes "${className}" it is ${w} by ${h}`;
  },
  'abilities cost energy, the dodge does not, and without energy nothing happens': () => {
    const { hero, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map;
    hero.place(spawn.x, spawn.z, 0);
    const run = (n, t) => { for (let i = 0; i < n; i++) hero.update(1 / 60, t + i / 60, still); }, cost = hero.energy.cost('whirl');
    if (!(cost > 0)) return 'The spin is free';
    hero.act('whirl'); run(2, 900);
    if (hero.doing !== 'whirl') return `With full energy the spin did not begin (${hero.doing})`;
    if (Math.abs(hero.energy.current - (hero.energy.max - cost)) > 1) return `The spin left ${hero.energy.current} energy`;
    run(300, 901);
    hero.energy.current = cost - 8; hero.renew('whirl');
    let short = 0; const old = hero.energy.short; hero.energy.short = () => { short++; };
    hero.act('whirl'); run(2, 910);
    hero.energy.short = old;
    if (hero.doing) return `Without energy the hero still began ${hero.doing}`;
    if (short !== 1) return 'Nothing said that the energy was short';
    hero.energy.current = 0;
    hero.act('roll'); run(2, 912);
    if (hero.doing !== 'roll') return 'A hero without energy could not dodge';
    run(120, 913);
    hero.place(spawn.x, spawn.z, 0);
    if (hero.energy.ratio < 1) return 'The hero came back without full energy';
  },
  'energy returns by itself, and once for each plain attack that lands': () => {
    const { hero, fight, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map;
    hero.place(spawn.x, spawn.z, 0);
    const dummy = (x) => ({ side: 'enemy', kind: 'dummy', pos: new THREE.Vector3(spawn.x + x, hero.pos.y, spawn.z + 1.4), radius: 0.4, height: 1.6, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: 1e5, current: 1e5 }), surface: 'metal', weight: Infinity });
    const swing = (n) => {
      const all = Array.from({ length: n }, (_, i) => dummy((i - (n - 1) / 2) * 0.7));
      hero.place(spawn.x, spawn.z, 0); hero.energy.current = 10;
      all.forEach((d) => fight.add(d)); hero.act('attack');
      for (let i = 0; i < 40; i++) hero.update(1 / 60, 930 + i / 60, still);
      all.forEach((d) => fight.remove(d));
      return hero.energy.current - 10;
    };
    const none = swing(0), one = swing(1), three = swing(3), other = ['cleaver', 'longblade'].map((kind) => { hero.wield(kind); const got = swing(1); hero.wield(); return [kind, got]; });
    hero.place(spawn.x, spawn.z, 0);
    if (none <= 0) return 'Energy did not return by itself';
    if (one < none + 3) return `A blow that landed brought ${(one - none).toFixed(1)}`;
    for (const [kind, got] of other) if (got < none + 3) return `A ${kind} brought ${(got - none).toFixed(1)}`;
    if (Math.abs(three - one) > 0.5) return `Hitting three at once brought ${three.toFixed(1)}, hitting one ${one.toFixed(1)}`;
  },
  'every level brings something, and the count matches what has opened': () => {
    const { Forms } = { Forms: fun.hero.forms.constructor }, f = new Forms(fun.hero.forms.all), sum = () => f.sparks, second = [10, 13, 16, 19, 22];
    let last = 1, had = sum(), knew = ['guard', 'star'].filter((m) => f.knows(m)).length;
    if (f.level !== 1) return `A new hero is level ${f.level}`;
    for (let i = 0; i < 9000 && f.experience; i++) {
      const at = f.levelOf('guard'), before = f.experience;
      if (before.have < 0 || before.have >= before.need) return `${before.have} of ${before.need} at level ${f.level}`;
      f.learn(20 + f.total * 0.002);
      const knows = ['guard', 'star'].filter((m) => f.knows(m)).length;
      if (f.level > last && sum() === had && knows === knew && !second.includes(f.level)) return `Level ${f.level} brought nothing`;
      if (f.level === last && (sum() !== had || knows !== knew)) return `Something came in the middle of level ${last}`;
      if (f.knows('guard') !== (f.level >= at)) return `The guard is announced for level ${at} but came at another`;
      last = f.level; had = sum(); knew = knows;
    }
    if (f.experience || f.level !== 30) return `It ended at level ${f.level}`;
  },
  'the display shows what is locked, cooling and too dear': () => {
    const { hero, hud, THREE } = fun, still = new THREE.Vector3(), { spawn } = places.world.map, keep = hero.forms.keep;
    const at = (m) => document.querySelector(`#hud [data-move=${m}]`), is = (m, c) => at(m).classList.contains(c);
    hero.forms.keep = () => {};
    hero.forms.fill({ earned: 0 });
    hero.place(spawn.x, spawn.z, 0);
    hud.update(1 / 60, 1);
    let bad = '';
    if (!is('guard', 'locked') || !at('guard').textContent.includes(`${hero.forms.levelOf('guard')}`)) bad = 'An ability that is not learned yet does not say when it comes';
    if (is('whirl', 'locked') || is('whirl', 'cooling') || is('whirl', 'dry')) bad ||= 'A ready spin does not look ready';
    hero.act('whirl'); for (let i = 0; i < 6; i++) hero.update(1 / 60, 950 + i / 60, still);
    hud.update(1 / 60, 2);
    if (!is('whirl', 'cooling') || at('whirl').querySelector('.left').textContent !== '4') bad ||= `After a spin it reads "${at('whirl').querySelector('.left').textContent}"`;
    hero.energy.current = 0; hero.health.current = hero.health.max / 2; hud.update(1 / 60, 3);
    if (!is('leap', 'dry')) bad ||= 'A leap that costs too much looks ready';
    if (document.querySelector('#hud [aria-label=Energy]').getAttribute('aria-valuenow') !== '0') bad ||= 'The energy glass does not say 0';
    if (document.querySelector('#hud [aria-label=Health]').getAttribute('aria-valuenow') !== `${Math.ceil(hero.health.current)}`) bad ||= 'The health glass says something else than the hero has';
    for (let i = 0; i < 300; i++) hero.update(1 / 60, 960 + i / 60, still);
    hero.health.heal(hero.health.max); hero.place(spawn.x, spawn.z, 0); hud.update(1 / 60, 4);
    hero.forms.keep = keep;
    return bad || undefined;
  },
};
