# Fun

An isometric loot action RPG. Right now it is a visual foundation: one explorable autumn cliff ruin with a walking hero.
Combat, loot and upgrades come next.

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check and build to dist/
```

Every merge to `main` is built and published to https://aptyll.github.io/fun/ by `.github/workflows/pages.yml`, once GitHub Pages is
switched on with "GitHub Actions" as its source. That page is public.

Click or hold to walk, or use WASD. Scroll zooms. M turns all sound off and on. F shows frame rate and resolution.
Temporary keys, until enemies, potions and combat controls exist: 1 attack (press again to chain three hits), 2 spin, Space dodge roll, 3 get hit, 4 fall and get up, H lose health, J heal.

Add `?fx` to the address for the combat effects preview: practice targets that break and drop loot. It plays itself until you take over
(1 attack, 2 spin, 5 drops one of each rarity). `node tools/fx.mjs` renders each effect moment by moment.

## How it is put together

| Where | What |
| --- | --- |
| `src/render/pipeline.ts` | HDR frame: world, contact shading, layered mist, glow effects, bloom, colour grade |
| `src/render/material.ts` | Shared material additions: wind, drifting shade, rim light, foliage that thins in front of the hero |
| `src/maps/` | One folder per map. `map.ts` says what a map consists of; `autumn/plan.ts` holds the outline, paths, sun pools, lamps and crags |
| `src/sky/` | Time of day: blends a map's moods in place. A map lists its hours in `sky`; `?time=<name>` holds one of them |
| `src/world/world.ts` | Builds the current map and frees it on travel. Standing on the teleporter goes to the map's `leadsTo` |
| `src/world/layout.ts` | Ground questions for the current map: edge distance, path distance, height |
| `src/world/dress.ts` | Shared prop placing: cliff skirt, teleporter terrace, walls, machinery |
| `src/world/combatfx.ts` | Hits, sword trails and loot beams, with one colour table for item rarity. `src/dev/fxpreview.ts` shows how to call it |
| `src/world/telegraph.ts` | Pink warnings on the ground before an enemy's blow: circle, fan, lane and travelling ring |
| `src/world/canyon.ts` | The drop: crags, sunken ruins and causeways, tiny trees, from the map's plan. Scenery only, no collision or shadows |
| `src/world/paving.ts` | Flagstones, joint grass and the soil that settles over them |
| `src/world/*` | Terrain, foliage and effects shared by all maps |
| `src/hero/hero.ts` | Movement, collision and which animation plays; `act()` starts a move, `attacks.ts` says what each attack does |
| `src/hero/moves.ts` | Every stance and move as keyframes of goals: hips, feet, head, sword |
| `src/hero/gait.ts` | Walk, run, sidestep and backpedal, driven by real speed so planted feet stay put |
| `src/hero/rig.ts` | Turns those goals into joints (reaching arms and legs), plus the swinging tail of the hood |
| `src/hero/cloth.ts` | Cape, coat tails and tabard simulation |
| `src/hero/effects.ts` | Slam burst, eye glow and the embers the hero sheds in a fight |
| `src/game/combat.ts` | Who can be hurt (`Fighter`), landing blows (`strike`), and events for everyone who reacts: `before`, `hit`, `death`, `evade`, `act`, `swing`, `revive` |
| `src/game/stats.ts` | The hero's numbers: base values plus named bonuses from gear and upgrades |
| `src/game/ground.ts` | Walking: standing height, and moving around props, bodies and the cliff edge |
| `src/game/health.ts` | Hit points, for the hero and enemies |
| `src/items/art.ts` | Item art by kind and rarity, such as `greatsword-rare`: icon address, blade for the hero's hand, model lying on the ground |
| `src/ui/screens.ts`, `theme.css` | Opening, closing and pausing for anything that covers the world, and its look. `docs/MENUS.md` has the markup |
| `src/game/settings.ts` | What the player chose, such as picture quality, remembered in the browser |
| `src/ui/loading.ts` | The loading screen: progress by bytes, and what it says when something fails |
| `src/ui/healthbar.ts` | The hero's health bar; `docs/HUD.md` says what belongs on screen |
| `src/audio/mixer.ts` | The one way sound gets out: starts on the first key or click, a volume per group (music, ambience, effects, interface), M to mute |
| `src/audio/sounds.ts` | Plays short sounds: `sounds.play('hit.metal', { at })`, with panning, distance and a limit on how many at once |
| `src/audio/action.ts`, `menu.ts` | Which sound goes with which event: the hero, blows and footsteps, and every screen's buttons |
| `src/audio/music.ts` | Plays the score and rests between pieces |
| `tools/music/` | The score itself, written as code, and the small orchestra that performs it into `public/music` |
| `tools/blender/` | Python scripts that model, paint and bake every model into `public/models` |
| `tools/textures/` | Scripts that paint the ground and noise textures, and the leaf sprays tree crowns are built from |
| `tools/shots.mjs` | Renders fixed viewpoints for before and after comparison |
| `tools/moves.mjs` | Contact sheets of every animation; `--studio` hides the world |
| `tools/arms.mjs` | Each item held, shouldered and lying under its loot beam |
| `tools/film.mjs` | Films a short scripted run, combo, spin and dodge to an mp4 |

Rebuild models with Python 3.13 and `pip install bpy==5.3.1 scikit-image`, then `tools/blender/build_all.sh [kit ...]`.
Item icons come from the same models: `python3 tools/blender/weapons.py --icons`.
`node tools/serve.mjs` serves `dist/` under a strict content policy, matching hosted pages.

## Music

Two original pieces share one tune. *Amber Road* is the exploration theme, built on a rising call (A, D, E). *Above the Mist* is the quiet
one, built on the same call upside down. To change them, edit `tools/music/amber_road.py` or `above_the_mist.py`, then:

```sh
sudo apt-get install fluidsynth musescore-general-soundfont-lossless ffmpeg
pip install numpy scipy soundfile mido
tools/music/fetch_samples.sh                                   # recorded instruments, kept outside the repository
python3 tools/music/build.py --wav /tmp/music --stems /tmp/stems
python3 tools/music/check.py /tmp/stems /tmp/music amber_road  # balance, clashing notes, tuning, clicks
```

Credits for the recorded instruments: piano from Salamander Grand Piano by Alexander Holm
([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), strings, horn, winds and harp from VSCO 2 Community Edition by Versilian Studios
(CC0), guitar and celesta from the MuseScore_General soundfont by S. Christian Collins, Frank Wen and others (MIT).
Fonts: Alegreya and Fondamento, both SIL OFL (`public/fonts/OFL.txt`).
The loading screen and `public/credits.html` carry these credits for players: update them when the instruments change.

## Sound effects

`npm run dev`, then open `/sounds.html` to hear every sound, alone and in short scenes. The game plays them by name:

```ts
sounds.play('break.wood', { at: crate.pos });   // also gain (dB), pitch (semitones), delay (seconds)
```

Blows between fighters, swings, footsteps, loot and screens already have theirs. A map says what its ground sounds like with `footing`, such as
`{ open: 'snow', path: 'stone' }`. To change or add a sound, edit `tools/sounds/recipes.py`, then:

```sh
pip install numpy scipy                # and ffmpeg
tools/sounds/fetch_samples.sh          # recordings, kept outside the repository
python3 tools/sounds/build.py          # writes src/audio/bank/effects.mp3 and effects.json
```

They are layered from earshot by Leon Lin (MIT, partly from public domain recordings) and sounds by Kenney (CC0), plus synthesised weight and air.
The licence and full credits ship in `public/sounds/CREDITS.txt`: keep them.
