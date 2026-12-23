// The help line teaches one control at a time and stops once it was used.
export default {
  'help shows what is needed, once': () => {
    const { help, input } = fun, kept = localStorage.getItem('fun.learned'), wrong = [];
    const own = Object.getPrototypeOf(help).constructor, old = document.querySelector('#hint'), view = Object.assign(document.createElement('div'), { id: 'hint' });
    localStorage.removeItem('fun.learned'); if (old) old.remove(); document.body.append(view);
    const h = new own(input), run = (s, hunted, danger) => { for (let i = 0; i < s * 30; i++) h.update(1 / 30, hunted, danger); return view.style.opacity === '1' ? view.textContent : ''; };
    const see = (what, got, want) => { if (want ? !got.includes(want) : got) wrong.push(`${what}: "${got}"`); };
    try {
      input.use('desktop'); input.reset();
      see('at first', run(1, false, false), '');
      see('standing still', run(3, false, false), 'walk');
      input.move.set(1, 0, 0); see('after walking', run(1, false, false), ''); input.move.set(0, 0, 0);
      see('hunted', run(1, true, false), 'attack');
      see('at a warning before the first attack', run(2, true, true), 'attack');
      see('at a warning, attack line read', run(3, true, true), 'dodge');
      const quick = new own(input); quick.update(1 / 30, true, true); quick.did('attack'); quick.update(1 / 30, true, true); quick.update(1 / 30, true, true);
      see('at a warning after an attack', view.style.opacity === '1' ? view.textContent : '', 'dodge');
      h.did('dodge'); h.did('attack'); see('after both', run(1, true, true), '');
      h.say('news'); see('news', run(1, false, false), 'news'); see('later', run(9, false, false), '');
      view.style.opacity = '0'; const again = new own(input); for (let i = 0; i < 200; i++) again.update(1 / 30, true, true);
      see('next visit', view.style.opacity === '1' ? view.textContent : '', '');
    } finally { view.remove(); if (old) document.body.append(old); if (kept === null) localStorage.removeItem('fun.learned'); else localStorage.setItem('fun.learned', kept); input.reset(); }
    return wrong.join('; ');
  },
};
