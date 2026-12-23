// The Warm Spring in Bellfrost: its water heals, dry ground does not, and only enough blows free the chest from the ice.
export default {
  'the warm spring heals, and blows free the frozen chest': async () => {
    const { hero, fight } = fun, home = places.world.map.id, wrong = [];
    await fun.travel('bellfrost');
    const { map } = places.world, [plan] = map.props.puzzles.filter((p) => p.kind === 'ice'), chest = fun.props.chests.find((c) => c.spot.id === plan.opens), ice = [...fight.fighters].find((f) => f.kind === 'ice');
    if (!(map.balm(0.6, 29.4) > 0)) wrong.push('Standing in the pool does not heal');
    if (map.balm(-5.4, 28.8) || map.balm(0.6, 12)) wrong.push('Dry ground heals too');
    if (!chest.sealed || !ice) wrong.push('The chest is not frozen in');
    else {
      hero.place(...plan.at[0], 3);
      const hit = (n) => { for (let i = 0; i < n; i++) { fight.strike(ice, { from: hero, damage: 10, kind: 'slash', power: 1 }); fun.props.update(1 / 60, i, hero); } };
      hit(plan.blows - 1);
      if (!chest.sealed) wrong.push('The ice broke too early');
      hit(1);
      if (chest.sealed) wrong.push('The ice does not free the chest');
      if (fight.fighters.has ? fight.fighters.has(ice) : [...fight.fighters].includes(ice)) wrong.push('Broken ice can still be struck');
    }
    await fun.travel(home);
    fun.enemies.clear();
    return wrong.join('; ');
  },
};
