// The mouse as a player uses it: real pointer events on the canvas, aimed at a point of the world through the game's own camera.
export default {
  'left click walks, hunts what it points at, and stands still with Shift': () => {
    const { hero, fight, input, camera, THREE } = fun, view = document.querySelector('#view'), { spawn } = places.world.map, wrong = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
    let t = 200, blows = [], acts = [], listening = true;
    fight.on('hit', (h) => { if (listening && h.from === hero) blows.push(h.target); });
    fight.on('act', (a) => { if (listening) acts.push(a.move); });
    const foe = (x, z, hp = 1000) => {
      const f = { side: 'enemy', kind: 'dummy', pos: V(spawn.x + x, hero.pos.y, spawn.z + z), radius: 0.4, height: 1.6, health: Object.assign(Object.create(Object.getPrototypeOf(hero.health)), { max: hp, current: hp }), surface: 'metal', weight: Infinity };
      fight.add(f);
      return f;
    };
    const look = () => { camera.position.set(hero.pos.x, 24, hero.pos.z + 22); camera.lookAt(hero.pos.x, 0.8, hero.pos.z); camera.updateMatrixWorld(); };
    const send = (type, at, button, buttons) => {
      look();
      const p = at.clone().project(camera);
      view.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', button, buttons, clientX: ((p.x + 1) / 2) * innerWidth, clientY: ((1 - p.y) / 2) * innerHeight }));
    };
    const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, shiftKey: type === 'keydown' && code === 'ShiftLeft' }));
    const run = (s) => { for (let i = 0; i < s * 60; i++) { t += 1 / 60; look(); input.update(hero.pos); if (input.isHeld('attack', i > 16 ? 0 : 1e9)) hero.act('attack', Math.atan2((input.spot('attack') ?? hero.pos).x - hero.pos.x, (input.spot('attack') ?? hero.pos).z - hero.pos.z)); hero.update(1 / 60, t, input.move); } };
    const begin = () => { input.reset(); input.use('desktop'); hero.place(spawn.x, spawn.z, 0); run(0.2); blows = []; acts = []; };
    const capture = view.setPointerCapture; view.setPointerCapture = () => {}; // a made-up pointer cannot be captured
    try {
      begin();
      const ground = V(spawn.x - 1.5, 0, spawn.z + 1);
      send('pointerdown', ground, 0, 1); send('pointerup', ground, 0, 0); run(1.2);
      if (Math.hypot(hero.pos.x - ground.x, hero.pos.z - ground.z) > 0.5) wrong.push(`a click on the ground ended ${Math.hypot(hero.pos.x - ground.x, hero.pos.z - ground.z).toFixed(1)} m from it`);
      if (acts.length) wrong.push('a click on the ground attacked');

      begin();
      const far = foe(-4, 1), body = far.pos.clone().setY(far.pos.y + 1);
      send('pointerdown', body, 0, 1); send('pointerup', body, 0, 0); run(2.5);
      if (blows.length !== 1 || blows[0] !== far) wrong.push(`one click on a distant enemy landed ${blows.length} blows`);

      begin();
      send('pointerdown', body, 0, 1); run(3);
      if (blows.length < 4) wrong.push(`holding on an enemy landed only ${blows.length} blows in 3 s`);
      far.health.current = 0; run(1); const after = acts.length; run(1);
      if (acts.length > after) wrong.push('the hero kept swinging at a beaten enemy');
      send('pointerup', body, 0, 0); fight.remove(far);

      begin();
      key('keydown', 'ShiftLeft'); send('pointerdown', ground, 0, 1); run(0.05); send('pointerup', ground, 0, 0); run(0.8); key('keyup', 'ShiftLeft');
      if (acts.join() !== 'slash') wrong.push(`Shift and a click gave "${acts.join()}"`);
      if (Math.hypot(hero.pos.x - spawn.x, hero.pos.z - spawn.z) > 0.8) wrong.push('Shift and a click walked');

      begin();
      const near = foe(-4, 1);
      fun.set('pressToAttack', true);
      send('pointerdown', body, 0, 1); send('pointerup', body, 0, 0); run(3);
      if (blows.length < 3) wrong.push(`with "press once to keep attacking", one click landed only ${blows.length} blows in 3 s`);
      send('pointerdown', ground, 0, 1); send('pointerup', ground, 0, 0); run(1); const then = acts.length; run(1);
      if (acts.length > then) wrong.push('a click on the ground did not end attacks that go on by themselves');
      fun.set('pressToAttack', false); fight.remove(near);

      begin();
      key('keydown', 'KeyD'); run(0.3); const from = hero.pos.x; run(0.3); send('pointerdown', V(hero.pos.x - 3, 0, hero.pos.z), 0, 1); run(0.05); send('pointerup', ground, 0, 0); run(0.3); key('keyup', 'KeyD');
      if (from - spawn.x < 0.3 || acts[0] !== 'slash') wrong.push(`walking with D and clicking walked ${(from - spawn.x).toFixed(1)} m and gave "${acts[0]}"`);

      begin();
      send('pointerdown', ground, 2, 2); run(0.2); send('pointerup', ground, 2, 0);
      if (acts[0] !== 'whirl') wrong.push(`the right button gave "${acts[0]}"`);
    } finally {
      listening = false; fun.set('pressToAttack', false); view.setPointerCapture = capture;
      input.reset(); run(1.5); hero.place(spawn.x, spawn.z, spawn.heading);
    }
    return wrong.join('; ');
  },
};
