# Fun

An isometric loot action RPG. Right now it is a visual foundation: two explorable places, an autumn cliff ruin and a snowbound pass, with a walking hero.
Beaten foes drop randomized gear that changes how the hero fights. I opens the gear screen, and progress is kept in the browser.

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check and build to dist/
npm run check    # play the built game in a browser and report what is broken (needs playwright)
```

Every merge to `main` is built and published to https://aptyll.github.io/fun/ by `.github/workflows/pages.yml`, once GitHub Pages is
switched on with "GitHub Actions" as its source. That page is public.

These are the keys at first; the Controls screen changes them, for controllers too, and Settings, Comfort has text size, less shaking and more.
WASD walks and the hero faces the mouse. Left click attacks toward it; hold it to keep attacking. T talks to someone nearby, and so does clicking them. Scroll zooms. N turns all sound off and on. F3 shows frame rate, resolution and quality level. Add `?bench` to the address for a speed test you can copy.
With a controller: left stick or d-pad walks, right stick aims, X or right trigger attacks, A dodges, Y, B, RB, LB and left trigger are abilities, the left stick pressed in talks, View is the inventory and Menu pauses (same places on PlayStation and Nintendo).
Right click spins, 1 leaps and slams, 2 sends a wave of embers, Space dodges. Two more are learned on the way: 3 guards and throws a blow back as fire, 4 calls down a star. F also attacks. Keys can be changed under Controls in the menu, and "Move with: Mouse" there makes left click walk, and attack what it points at, with Shift to stand still.
Health comes back a little with each enemy beaten, and slowly after six seconds without being hurt. At zero the hero falls, then rises where they entered the map.
To try the light and weather, add `?debug` to the address: U hurries on to the next time of day, Y changes the weather (rain, gusts, fog, then back to normal).

Stand on the glowing teleporter to open the travel map, where the next place is already picked: one press travels. You can also choose any place you have reached. There is a second portal at the far end of each map, and none is ever locked. Add `?map=bellfrost` or `?map=moonwater` to the address to start there.

Add `?fx` to the address for the combat effects preview: practice targets that break and drop loot. It plays itself until you take over
(5 drops one of each rarity). `node tools/fx.mjs` renders each effect moment by moment, and `node tools/brawl.mjs` one staged fight
on every map, with a number for how clearly enemy warnings stand out in it. How effects are painted: docs/EFFECTS.md.

## How it is put together

This list is moving. Please add new rows to [docs/CODE.md](docs/CODE.md), and new scripts to [docs/TOOLS.md](docs/TOOLS.md), not here.

| Where | What |
| --- | --- |
| `src/render/pipeline.ts` | HDR frame: world, contact shading, layered mist, glow effects, bloom, colour grade |
| `src/render/mist.ts` | Mist over sleeping villages, in caves and on foggy nights, see [docs/MIST.md](docs/MIST.md) |
| `src/ui/chart.ts`, `src/game/explored.ts` | Map of the land from above, clear where the hero has been |
| `src/render/quality.ts` | Quality levels, and `governor.ts`, which finds the best one a machine can hold. `docs/PERFORMANCE.md` has the budget every map must keep |
| `src/render/shadow.ts` | Sun shadows: still scenery is drawn once and kept, moving things every frame |
| `src/render/material.ts` | Shared material additions: wind, drifting shade, rim light, foliage that thins in front of the hero |
| `src/maps/` | One folder per map. `map.ts` says what a map consists of; `autumn/plan.ts` holds the outline, paths, sun pools, lamps and crags |
| `src/maps/bellfrost/warmspring.ts` | The Warm Spring, Bellfrost's hidden cove: steaming mineral pools that heal (`balm` in a map's definition) and a chest frozen in ice |
| `src/maps/moonwater/shelf.ts`, `shelfplan.ts` | The Gate Behind the Water, Moonwater's hidden shelf: a moon gate and a chest behind a waterfall that parts round the hero (`parts` in world/brook.ts) |
| `src/world/pools.ts` | Mineral pools for any map: ground, rims, water and steam from a list of basins |
| `src/props/frozen.ts` | A chest in a block of ice that blows crack open; `kind: 'ice'` in a map's puzzles |
| `src/maps/autumn/ledge.ts` | Summer's Ledge, a hidden garden 6 m below the south rim: outline, stair, planting, spring, its fight and the chest that fight unseals. Pieces come from `tools/blender/refuge.py`. `hidden` in a map's definition gives such a place its line of story; `tools/checks/hidden.mjs` walks to it |
| `src/maps/bellfrost/` | Bellfrost. `plan.ts` holds the outline, lanterns, far crags and the lit road below; `sky.ts` its day, with northern lights in the ice at night. Its cliffs and the snow lying on every stone, roof and rail are models from `tools/blender/peaks.py`; run `peaks.py caps` again after changing the stone, frost or machines kit |
| `src/maps/moonwater/` | Moonwater Gardens. `plan.ts` holds terraces, pools and stairs on the garden's own axes; `water.ts` draws the mirror water and falls, and can be reused with other pools |
| `src/sky/` | Time of day and weather: blends a map's moods in place. A map lists its hours and weather in `sky`; `?time=night&weather=rain,fog` holds them. Read `world.sky.weather` and `world.sky.share('night')` to follow along |
| `src/world/world.ts` | Builds the current map and frees it on travel. The road runs in the order of `src/maps/index.ts` |
| `src/world/tracks.ts` | Footprints pressed into snow (or sand) |
| `src/world/layout.ts` | Ground questions for the current map: edge distance, path distance, height. A map's plan can hang `ledges` below its rim, each with its own outline and floor |
| `src/world/brook.ts` | A small stream for a map without a water level: spring, bed, falls and spray |
| `src/world/dress.ts` | Shared prop placing: cliff skirt, teleporter terrace, walls, machinery |
| `src/world/combatfx.ts` | Hits, sword trails and loot beams, with one colour table for item rarity. `src/dev/fxpreview.ts` shows how to call it |
| `src/world/telegraph.ts` | Pink warnings on the ground before an enemy's blow: circle, fan, lane and travelling ring |
| `src/props/` | Breakables, chests, and the bell and lantern puzzles. A map lists its own in `props` (see `plan.ts`; `src/maps/autumn/finds.ts` is an example). One draw call for all of them |
| `src/world/canyon.ts` | The drop: crags, sunken ruins and causeways, tiny trees, from the map's plan. Scenery only, no collision or shadows |
| `src/world/causeway.ts` | Bridges to walk from one land into the next: [docs/CROSSINGS.md](docs/CROSSINGS.md) |
| `src/game/flight.ts` | Everything that flies and strikes: arrows, bolts of light. Swept collision, piercing, homing, scenery in the way. Knows nothing about looks |
| `src/classes/wayfinder/` | The archer: stances and moves (`moves.ts`), abilities and their numbers (`abilities.ts`), what flies and strikes (`craft.ts`), string and arrows (`bow.ts`), leaves. |
| `src/world/ribbons.ts` | Streaks of light behind things that fly, all in one draw call |
| `src/world/rock.ts` | Layered sandstone drawn over the baked cliffs. Used by the Amber Cliffs through `skin.dress`; another map can opt in with `bedded(1.4)` |
| `src/world/paving.ts` | Flagstones, joint grass and the soil that settles over them |
| `src/pet/` | Glim, the lantern owlet: body, behaviour, treats, growth. `docs/PET.md` |
| `src/wildlife/` | Birds, animals, butterflies and fireflies. Each map lists its own; `docs/WILDLIFE.md` says how |
| `src/world/*` | Terrain, foliage and effects shared by all maps |
| `src/classes/` | The heroes a player can choose from. `who.ts` says which one is played and keeps their progress apart, `classes.ts` lists them. `docs/CLASSES.md` says how to build one; `?classes` shows the unfinished ones |
| `src/ui/heroes.ts` | The screen where a hero is chosen, from the title and the pause menu |
| `src/hero/hero.ts` | Movement, collision and which animation plays; `act()` starts a move, `attacks.ts` says what each attack does |
| `src/hero/moves.ts` | Every stance and move as keyframes of goals: hips, feet, head, sword |
| `src/hero/styles.ts` | How each kind of blade is fought with: its stance, its chain of blows and what they do |
| `src/hero/body.ts` | Weight and footing: leaning into every change of speed, feet that hold the ground, and smooth joins between moves |
| `src/hero/gait.ts` | Walk, run, sidestep and backpedal, driven by real speed so planted feet stay put |
| `src/hero/rig.ts` | Turns those goals into joints (reaching arms and legs), plus the swinging tail of the hood |
| `src/hero/emberguard.ts`, `fallingstar.ts`, `callings.ts` | The two abilities learned on the way (`LEARNED` in `src/game/levels.ts` says when): what they do and how they look, and their clips |
| `src/hero/forms.ts`, `paths.ts`, `formplay.ts`, `formfx.ts` | How abilities grow (`docs/ABILITIES.md`): the rules of sparks and steps; the steps all abilities share; what the shapes do, with every number in `FORM`; and how they look. `src/ui/abilities.ts` is the screen (K, or the right stick pressed in) |
| `src/hero/emberguard.ts`, `fallingstar.ts`, `callings.ts` | The two abilities learned on the way (`GIFTS` in `src/game/levels.ts` says when): what they do and how they look, and their clips |
| `src/hero/forms.ts`, `formplay.ts`, `formfx.ts` | Ability forms: the two ways each ability can grow and when choices open; what they do, with every number in `FORM`; and how they look. `src/ui/abilities.ts` is the screen (K, or the right stick pressed in), see `docs/ABILITY_SCREEN.md` |
| `src/practice/` | The yard where the hero shows an ability on straw targets while that screen is open |
| `src/hero/cloth.ts` | Cape, coat tails and tabard simulation. Pleats and ornaments finer than its grid come from the model and keep their own shading |
| `src/hero/effects.ts` | Slam burst, eye glow and the embers the hero sheds in a fight |
| `src/hero/cloth.ts` | Cape, coat tails and tabard simulation |
| `src/hero/effects.ts` | Eye glow, the embers the hero sheds in a fight, and the wave of fire |
| `src/folk/` | Friendly characters: `folk.ts` moves them, one file each for their looks and their lines |
| `src/quests/` | Quests by map. `road.ts` is the first one; `log.ts` remembers progress. How to add one: `docs/QUESTS.md` |
| `src/ui/talk.ts` | Speech bubbles, in the world and never in the way |
| `src/game/combat.ts` | Who can be hurt (`Fighter`), landing blows (`strike`), and events for everyone who reacts: `before`, `hit`, `death`, `evade`, `act`, `swing`, `revive` |
| `src/loot/items.ts` | What an item is: kinds, rarities, property ranges, names, and rolling a random one. Balance lives in its tables |
| `src/loot/powertable.ts`, `powers.ts` | The ten powers that rare and legendary gear can carry: their words and numbers, and what they do in a fight |
| `src/loot/maketable.ts`, `makepowers.ts` | Gear made in one place: two items for each map, magic to legendary, found mostly there. Names, words and numbers, and what their twenty powers do. Pictures of the powers: `src/world/makefx.ts` |
| `src/loot/gear.ts` | What the hero wears and carries, melting and strengthening, saved between visits |
| `src/loot/gear.ts` | What the hero wears and carries, melting, and strengthening the four places it is worn in, saved between visits |
| `src/loot/loot.ts` | Drops: chances by foe, luck that builds up, names on approach, pickup. Anything can call `loot.drop(at, { best: 'rare' })` |
| `src/loot/sets.ts`, `setplay.ts` | Item sets, one for each map: their pieces, words and numbers, and what a whole set does in a fight |
| `src/loot/craft.ts`, `src/ui/bench.ts` | Reworking worn gear with embers: swapping a bonus, raising the level |
| `src/loot/look.ts` | How gear looks on the ground, on the hero and as a picture |
| `src/hero/worn.ts` | Cloak, mail and belt charm on the hero's body: `hero.worn.wear('cloak', 'cloak-rare')`. Each look is its own small file, fetched when first worn |
| `src/loot/compare.ts`, `tidy.ts` | Whether an item is better for the hero, and the bag's order and what in it can go |
| `src/ui/gearscreen.ts` | The gear screen: compare, try on, wear, melt one or several, sort, strengthen |
| `src/game/save.ts` | Saved progress, one named section per part of the game |
| `src/game/stats.ts` | The hero's numbers: base values plus named bonuses from gear and upgrades |
| `src/game/ground.ts` | Walking: standing height, and moving around props, bodies and the cliff edge |
| `src/input/` | One layer for keyboard, mouse and controller. `bindings.ts` says which key does what, and remembers the player's changes |
| `src/enemies/enemies.ts` | Places a map's fights, wakes enemies in waves and shares out turns to attack. `docs/ENEMIES.md` says how each one fights |
| `src/enemies/enemy.ts`, `body.ts` | What all enemies share: senses, walking, reactions; joints, planted feet and falling apart |
| `src/enemies/hazards.ts` | Lobbed shells and lingering mist |
| `src/boss/` | The Gatewarden, first boss, in `harbour/` the Harbourmaster of Golden Reach, and in `snuffer/` the last one. Each has a `tuning.ts` with its numbers, lines and place; `events.ts` is what others can listen to. `docs/BOSS.md`, `docs/HARBOURMASTER.md` and `docs/SNUFFER.md` describe the fights |
| `src/ui/bossbar.ts` | The boss's name, health and spoken lines, on screen only during its fight |
| `src/game/health.ts` | Hit points, for the hero and enemies |
| `src/game/fall.ts` | Zero health: the fall, and rising again at the way in |
| `src/items/art.ts` | Item art by kind and rarity, such as `greatsword-rare`: icon address, blade for the hero's hand, model lying on the ground |
| `src/ui/screens.ts`, `theme.css` | Opening, closing and pausing for anything that covers the world, and its look. `docs/MENUS.md` has the markup |
| `src/game/levels.ts`, `src/game/walk.ts`, `src/enemies/roam.ts` | Levels 1 to 30, walking the road again with tougher enemies, and the packs that roam then: `docs/LEVELS.md` |
| `src/ui/atlas.ts`, `src/game/journey.ts` | The travel map a teleporter opens, and which places have been reached |
| `src/world/way.ts` | The second portal, at the far end of a map |
| `src/ui/title.ts`, `pause.ts`, `options.ts`, `credits.ts` | The title over the living world, the pause menu, settings and credits. The name is in `src/game/name.ts`; `?play` skips the title |
| `src/game/settings.ts` | What the player chose, such as picture quality, remembered in the browser |
| `src/ui/loading.ts` | The loading screen: progress by bytes, and what it says when something fails |
| `src/ui/hud.ts`, `orb.ts` | Health, energy, abilities and experience along the bottom; `docs/HUD.md` says what belongs on screen |
| `src/hero/energy.ts` | What abilities cost, and how energy comes back |
| `src/lore/`, `src/ui/book.ts` | Things to find and read, what people left behind, and the book that keeps it (key B). `docs/LORE.md` says how to add one |
| `src/story/lines.ts` | The story lines players read; `docs/STORY.md` is the story guide. `src/ui/caption.ts` shows each once, `?story` replays them |
| `src/scenes/` | Story scenes in the game's own world: the opening and the ending. `docs/SCENES.md` shows how to make one |
| `src/living/` | The living world: villages, traders, hunters and adventurers that look after themselves. Not connected to the game yet. `docs/LIVING_WORLD.md` has the rules and what thousands of worlds showed |
| `src/input/gamepad.ts` | Controllers: sticks and buttons (`pad.ts`), moving through screens marked `data-screen` (`padmenu.ts`), vibration (`rumble.ts`), and `<button-hint for="attack">` labels plus the button layout (`hints.ts`) |
| `src/audio/mixer.ts` | The one way sound gets out: starts on the first key or click, a volume per group (music, ambience, effects, interface), M to mute |
| `src/audio/sounds.ts` | Plays short sounds: `sounds.play('hit.metal', { at })`, with panning, distance and a limit on how many at once |
| `src/audio/action.ts`, `menu.ts` | Which sound goes with which event: the hero, blows and footsteps, and every screen's buttons |
| `src/audio/ambience/` | Wind, water, machine hum and small far-off sounds, all computed while playing, so nothing to download. `beds.ts` says what each map sounds like, `voices.ts` what each machine does; `sounds(kind, x, z)` puts a voice anywhere |
| `src/input/` | Named actions fed by any device: `input.ts` is what the game reads, `desktop.ts` (keyboard and mouse) and `gamepad.ts` report to it |
| `src/audio/music.ts` | Plays the score and rests between pieces |
| `tools/music/` | The score itself, written as code, and the small orchestra that performs it into `public/music` |
| `tools/blender/` | Python scripts that model, paint and bake every model into `public/models` |
| `tools/textures/` | Scripts that paint the ground and noise textures, and the leaf sprays tree crowns are built from |
| `tools/ambience.mjs` | Renders each map's ambience to a WAV and measures its loudness |
| `tools/check.mjs` | The automatic check on every pull request: starts, walks, attacks, crosses every map, download size. Rules live in `tools/checks/` |
| `tools/keep-old.mjs` | Run when publishing: keeps the code of versions replaced in the last 12 hours, so an update does not break a game in progress |
| `tools/atlas/` | Paints the travel map from the running game: `node tools/atlas/render.mjs [place]` with the dev server up, then `python3 tools/atlas/paint.py`. Run it again when a place changes much |
| `tools/look.mjs` | Guards the look: compares fixed views of all maps with the accepted pictures in `docs/look/` and fails if one got darker, greyer, softer or lost a light. Run it before merging anything visible; `--accept` keeps a new look that is better |
| `tools/merge-line.mjs` | Merges pull requests labelled `merge`, several tested together. Runs on GitHub, see `.github/workflows/merge.yml` |
| `tools/settle.mjs` | Settles clashes where both sides only added imports or items to the same list. In the middle of a merge: `node tools/settle.mjs` |
| `tools/shots.mjs` | Renders fixed viewpoints for before and after comparison; `--map=bellfrost` for another map |
| `tools/moves.mjs` | Contact sheets of every animation; `--studio` hides the world, `--wear=cloak-rare,mail-rare` puts gear on |
| `tools/blender/classes.py`, `portraits.py` | Shapes of the other classes, and the pictures on the choice screen |
| `tools/worn.mjs` | Every rarity of worn gear from the game camera |
| `tools/abilities.mjs` | Contact sheets of every ability form among enemies |
| `tools/hud.mjs` | The on-screen display in several states and window sizes |
| `tools/quest.mjs` | Plays the first quest from start to finish, checks each step and takes pictures |
| `tools/quests.mjs` | Plays the quests of the four later maps on foot, checks every step and takes pictures |
| `tools/folk.mjs` | Photographs a friendly character on its map: talking, waving, celebrating, at rest |
| `tools/motion.mjs` | Films the hero starting, stopping, turning and chaining blows; `--numbers` measures slipping feet and jolts |
| `tools/fight.mjs` | Plays and photographs fights with a scripted hero, or prints how they went |
| `tools/balance.mjs` | Imagined players, from weak to careful to strong, play a map many times and it prints how hard each fight was. Targets are in `docs/BALANCE.md` |
| `tools/living/judge.mjs`, `tales.mjs` | Runs the living world thousands of times without the game, measures it, and prints the stories that came out |
| `tools/boss.mjs`, `bossbot.mjs` | Contact sheets of each boss move, and a test player that fights it many times and prints how it went |
| `tools/gamepad.mjs` | Checks controller support with a simulated controller |
| `tools/practice.mjs` | The ability screen, and every ability as the hero shows it there |
| `tools/gear.mjs` | The gear screen with a full bag, in several states and sizes |
| `tools/legends.mjs` | Every power of a legendary or regional item at work, in a row of pictures |
| `tools/arms.mjs` | Each item held, shouldered and lying under its loot beam |
| `tools/scene.mjs`, `memories.mjs` | Pictures or a film of a story scene, and the pictures in the ending's crystals |
| `tools/film.mjs` | Films a short scripted run, combo, spin and dodge to an mp4 |

Rebuild models with Python 3.13 and `pip install bpy==5.3.1 scikit-image`, then `tools/blender/build_all.sh [kit ...]`.
Item icons come from the same models: `python3 tools/blender/weapons.py --icons` for blades, `wear.py --icons` for everything else.
Each map's own items come from `tools/blender/finds.py [map ...]`, one kit for each map, fetched when one of its items is first seen. Gear on the hero's body comes from `tools/blender/worn.py [look ...]`. It is built around the skeleton in `hero.py`, so rebuild it after changing that. The cloak and mail that belong to one map are drawn in `worn_finds.py`.
`node tools/serve.mjs` serves `dist/` under a strict content policy, matching hosted pages.

## Download size

Commit plain `.glb` files from Blender. `npm run build` packs everything in `public/models` by itself (`tools/pack.ts`): shapes are compressed, and
each large texture is split into a small copy that loads first and the untouched original, which `src/world/refine.ts` swaps in during play, compressed on the
graphics card to save memory (see docs/PERFORMANCE.md).
The build prints the totals. `npm run dev` skips all of this and loads the plain files.

- Load models with `kit()` from `src/world/assets.ts`, or `openModel()` from `src/world/model.ts` for anything with its own structure. Published models are packed,
  so a separate `GLTFLoader` cannot read them; the build stops if it finds one.
- Load other files in `public/models` and `public/textures` through `url()` from `src/world/files.ts`, so a new release never mixes with old cached files.
- Models and textures only one map uses belong in that map's `skin`. They load with the map, or quietly beforehand while the hero is next door.
- Anything not needed for the first picture (weapons, bosses, music) should load after play starts.

## Adding a map

Copy the shape of `src/maps/bellfrost/` and add the map to the list in `src/maps/index.ts`. `src/maps/map.ts` explains every field. The useful ones:

- `layout`: cliff outline, paths, plazas, teleporter, and `relief` to reshape the ground (lakes, drifts, dunes).
- `mood`: sun, sky, mist, colour grade and lamp colours.
- `skin.groundFiles` swaps the ground textures (set `soilMean` to their average linear brightness), `skin.dress` adds options to the shared model kits
  (for example `snow`) and to the ground, `skin.own` loads kits only this map uses, `skin.textures` loads its data textures.
- `build`: scenery. `air`: glow drawn after the mist. `live`: runs every frame.
- `pools`: places without a sun pool are in deep shade. `fires`, `lanterns` and `glowPools` add warm or coloured light. Add viewpoints for the map in `tools/shots.mjs`.
- `way`: a second portal at the far end, always open, so nobody has to walk back. Keep it easy to see from the road and out of any boss's reach. Only the last map leaves it out.
- The travel map needs an island: add the place to `VIEWS` in `tools/atlas/render.mjs`, `ISLANDS` in `tools/atlas/paint.py` and `SPOTS` in `src/ui/atlas.ts`.

## Music

Twelve original pieces share one tune. *Amber Road* is the exploration theme, built on a rising call (A, D, E). *Above the Mist* is the quiet
one, built on the same call upside down. *Sparks on the Road* is the fight theme: Amber Road's waltz at a gallop, in two layers that the game
fades between as a fight grows. *The Gatewarden* is the boss: the upside-down call as something heavy and sad, in three parts, with an ending
where both forms of the tune meet. *The Great Snuffer* is the last boss, a heavy waltz for a lamp on three legs: the call A, D, E, F, put out
on its last note, with a second layer that fades as its lamps go out. Freed, it leaves that note unplayed for the next piece. *One Flame* is the ending, written second by second to its scene.
Each land has its own: *First Light* (Bellfrost, a slow carol), *The Moon in the Water* (Moonwater Gardens, a nocturne), *Sails over Sand* (Golden Reach,
a walking guitar) and *Honey and Glass* (Glasswood, in five). A village is silent until its lamp is lit; then Hearthwick has *A Light in the Window*.
*The Lamp Is Lit* belongs to the scene between the two, `music.scene('relight')`. When its film changes, change the seconds in `MOMENTS` at the top of
`tools/music/the_lamp_is_lit.py` and build that piece again. Maps are given their pieces in `WALKS` at the top of `src/audio/music.ts`, and a
map's theme downloads only on that map. Maps without one share Amber Road and Above the Mist.

`src/audio/music.ts` moves between them. Fights start on the next beat of the exploration piece and leave at the end of a bar. The game calls
`music.fight(heat)` every frame while the hero is hunted (blows count by themselves), `music.won()` when the last enemy falls, and
`music.bossFight(who, step)` for a boss; one without a piece in `BOSSES` borrows the Gatewarden's. Staged scenes call `music.scene(name)`, and `music.scene(null)` when cut short. `src/audio/score.json` holds the beat and cue times and is written by `build.py`.

To change a piece, edit its file in `tools/music/`, then:

```sh
sudo apt-get install fluidsynth musescore-general-soundfont-lossless ffmpeg
pip install numpy scipy soundfile mido
tools/music/fetch_samples.sh                                   # recorded instruments, kept outside the repository
python3 tools/music/build.py --wav /tmp/music --stems /tmp/stems
python3 tools/music/check.py /tmp/stems /tmp/music amber_road  # balance, clashing notes, tuning, clicks
node tools/music/rehearse.mjs fight                            # with `npm run dev` running: a whole scene through the game's own code, as WAV
```

Credits for the recorded instruments: piano from Salamander Grand Piano by Alexander Holm
([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), strings, brass, winds, harp and drums from VSCO 2 Community Edition by Versilian Studios
(CC0), guitar and celesta from the MuseScore_General soundfont by S. Christian Collins, Frank Wen and others (MIT).
Fonts: Alegreya and Fondamento, both SIL OFL (`public/fonts/OFL.txt`).
The loading screen and `public/credits.html` carry these credits for players: update them when the instruments change.

## Sound effects

`npm run dev`, then open `/sounds.html` to hear every sound, alone and in short scenes. The game plays them by name:

```ts
sounds.play('break.wood', { at: crate.pos });   // also gain (dB), pitch (semitones), delay (seconds)
```

Blows between fighters, swings, footsteps, loot and screens already have theirs. A map says what its ground sounds like with `footing`, such as
`{ open: 'snow', path: 'stone' }`. An enemy's
sounds follow its states: `src/audio/foes.ts` lists them, and each enemy's file loads only with a map that has it. To change or add a sound, edit `tools/sounds/recipes.py`, or
`tools/sounds/foes.py` for an enemy (`snuffer.py` for the last boss, `powers.py` for elites and legendary items, `village.py` for a waking village), then:

```sh
pip install numpy scipy                # and ffmpeg
tools/sounds/fetch_samples.sh          # recordings, kept outside the repository
python3 tools/sounds/build.py          # writes src/audio/bank; add `foes` or `effects` to do only half
```

Keep them warm: `build.py` rounds off any sound with more than 16% of what the ear hears above 3 kHz, and showers of tiny clicks or raw noise read as static.

They are layered from earshot by Leon Lin (MIT, partly from public domain recordings) and sounds by Kenney (CC0), plus synthesised weight and air.
The licence and full credits ship in `public/sounds/CREDITS.txt`: keep them.

### Balance

`src/audio/mix.ts` decides how loud each family of sounds is, how many may sound at once and who gives way, by the start of a sound's name.
For a new sound, a good name is enough:

- `warn.` says a blow is coming. It is never pushed down, and everything else makes room while it sounds. Use it for nothing else, or it stops meaning anything.
- `enemy.` is what enemies do besides: waking, attacking, being hit, falling apart. At most five at once. Their footsteps are `enemy.step.`: at most two, and the first to give way in a crowd.
- `boss.`, `hit.`, `break.`, `loot.`, `step.` and `ui.` are the families that exist today. Give a new sound the level its neighbours have in `recipes.py`.

To check a change, record real stretches of play and measure them. Nothing is drawn, so all six scenes take about a minute:

```sh
node tools/mix.mjs --out=/tmp/mix                # or one scene: explore, rain, boss, harbour, heron, snuffer, snow, water, desert, crystal, travel, menus, loot. --watch=warn.,hurt picks sounds to follow
python3 tools/mix_report.py /tmp/mix             # says TOO SHARP past the limits below. Needs numpy and scipy
python3 tools/mix_report.py public/music/*.mp3   # the same limits for finished recordings, and where each is sharpest
```

| What | Aim |
| --- | --- |
| Exploring, overall | -23 LUFS, give or take 1 |
| Fights, overall | at most 5 louder than exploring |
| Loudest moment against the 3 seconds before | at most +6 |
| Limiter holding back more than 1 dB | under 2% of the time |
| Each warning stands out, headphones and laptop | better than 25%, without getting brighter |

**Warm before clear.** The first version was heard as static and very sharp. Wind, rain and streams are recordings (`tools/sounds/air.py`), never computed
noise. At most 16% of an effect may lie above 3 kHz, and 4% of the air of a map, which `npm run check` tests. If a sound does not stand out,
give it a tone or a rhythm of its own or let others make room; never make it brighter. `SOFT` in `mix.ts` takes the edge off everything at the end.

New music: exploring at -20 LUFS and fights at about -18 in the file, as `build.py` masters them. New ambience: 11 to 15 under the music.
