# Fun

An isometric action RPG in the browser: beat enemies, pick up randomized gear, grow stronger, and light the Lamp Road again across five places,
from the Amber Cliffs to Glasswood. It is original work throughout, drawn with [three.js](https://threejs.org), and made for desktop computers.

**Play it: https://aptyll.github.io/fun/**

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev      # play at http://localhost:5173, changes show at once
npm run build    # type-check, and build the published game into dist/
npm run check    # play the built game by itself and report what is broken (needs Playwright, see docs/TOOLS.md)
```

## Controls

| | Keyboard and mouse | Controller |
| --- | --- | --- |
| Walk, face | WASD, the mouse | Left stick or d-pad, right stick |
| Attack | Left click, or hold it | X or right trigger |
| Dodge | Space | A |
| Abilities | Right click, 1 and 2. 3 and 4 are learned on the way | Y, B, RB, LB, left trigger |
| Talk | T, or click the person | Left stick pressed in |
| Chat, emotes | Enter, G | |
| Someone asks to join you | Y for yes, X for no | Left stick pressed in for yes |
| Gear, abilities, map, book | I, K, Tab, B | View for gear, right stick pressed in for abilities |
| Pause | Escape | Menu |
| Zoom, all sound off | Scroll, N | |

Every key and button can be changed on the Controls screen. Settings, Comfort has text size, less shaking and more.
Stand on a glowing teleporter to travel. None is ever locked.
Health comes back a little with each enemy beaten, and slowly after a few seconds without being hurt.

## Where things are

| Folder | What is in it |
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
| `src/` | The game. `src/main.ts` puts the parts together; [docs/CODE.md](docs/CODE.md) says what each part does |
| `src/maps/` | One folder for each place. [docs/MAPS.md](docs/MAPS.md) shows how to add one |
| `public/` | Models, textures, icons and music, copied into the build as they are. Nearly all are made by scripts in `tools/`, so change the script and not the file |
| `tools/` | Scripts that make models, textures, sounds and music, take pictures, and test: [docs/TOOLS.md](docs/TOOLS.md) |
| `tools/checks/` | The rules `npm run check` tests, one file for each part of the game |
| `docs/` | How each part works and why |
| `docs/look/` | The accepted picture of each view. `tools/look.mjs` compares new ones with them |
| `sounds.html` | Every sound effect on one page: http://localhost:5173/sounds.html |

## Read before you change

| Changing | Read |
| --- | --- |
| Abilities and how they grow | [docs/ABILITIES.md](docs/ABILITIES.md) |
| The ability screen | [docs/ABILITY_SCREEN.md](docs/ABILITY_SCREEN.md) |
| Adventurers who play by themselves | [docs/ADVENTURERS.md](docs/ADVENTURERS.md) |
| How hard fights are, enemy and boss strength | [docs/BALANCE.md](docs/BALANCE.md) |
| The Bellwether | [docs/BELLWETHER.md](docs/BELLWETHER.md) |
| The Gatewarden | [docs/BOSS.md](docs/BOSS.md) |
| The heroes a player can choose from | [docs/CLASSES.md](docs/CLASSES.md) |
| Walking from one land into the next | [docs/CROSSINGS.md](docs/CROSSINGS.md) |
| Conversations | [docs/DIALOGUE.md](docs/DIALOGUE.md) |
| Hits, fire, smoke and warnings | [docs/EFFECTS.md](docs/EFFECTS.md) |
| Enemies, elites and fights | [docs/ENEMIES.md](docs/ENEMIES.md) |
| World events | [docs/EVENTS.md](docs/EVENTS.md) |
| The Harbourmaster | [docs/HARBOURMASTER.md](docs/HARBOURMASTER.md) |
| The Thirsty Heron | [docs/HERON.md](docs/HERON.md) |
| Hearthwick, the first village | [docs/HEARTHWICK.md](docs/HEARTHWICK.md) |
| Anything on screen during play | [docs/HUD.md](docs/HUD.md) |
| Levels and growth | [docs/LEVELS.md](docs/LEVELS.md) |
| The world that runs by itself | [docs/LIVING_WORLD.md](docs/LIVING_WORLD.md) |
| Places, or adding one | [docs/MAPS.md](docs/MAPS.md) |
| Screens, menus, keys, settings | [docs/MENUS.md](docs/MENUS.md) |
| Mist and fog | [docs/MIST.md](docs/MIST.md) |
| Parties | [docs/PARTY.md](docs/PARTY.md) |
| Scenery, lights, shadows, loading and download size | [docs/PERFORMANCE.md](docs/PERFORMANCE.md) |
| Characters and quests | [docs/QUESTS.md](docs/QUESTS.md) |
| Anything that is remembered between visits | [docs/SAVING.md](docs/SAVING.md) |
| The opening, the ending, a new scene | [docs/SCENES.md](docs/SCENES.md) |
| The Great Snuffer, or adding a boss | [docs/SNUFFER.md](docs/SNUFFER.md) |
| Names, chat and emotes | [docs/SOCIAL.md](docs/SOCIAL.md) |
| Music, sound effects, loudness | [docs/SOUND.md](docs/SOUND.md) |
| Things to find and read | [docs/LORE.md](docs/LORE.md) |
| Names, lines and tone | [docs/STORY.md](docs/STORY.md) |
| The people of the villages | [docs/VILLAGERS.md](docs/VILLAGERS.md) |
| Villages and their great lamp | [docs/VILLAGES.md](docs/VILLAGES.md) |
| Animals | [docs/WILDLIFE.md](docs/WILDLIFE.md) |

Two rules hold everywhere. **The look must not slip:** warm rust foliage against cold violet mist, chunky chiselled stone,
worn red machinery, and one blue light that pulls the eye. Run `node tools/look.mjs` before merging anything visible, and look at its pictures.
**The game must stay playable:** every merge to `main` is published for everyone within minutes.

## Try things quickly

Add these to the address, for example `http://localhost:5173/?play&map=reach&time=night`.

| Address | What it does |
| --- | --- |
| `?play` | Skips the title |
| `?map=bellfrost` | Starts in a place: `autumn`, `bellfrost`, `moonwater`, `reach` or `glasswood` |
| `?time=night`, `?weather=rain,fog` | Holds the time of day or the weather |
| `?debug` | U hurries on to the next time of day, Y changes the weather, and `window.fun` is there for the console |
| `?bench` | A speed test whose result can be copied. F3 shows the frame rate in any game |
| `?fx` | Practice targets that break and drop loot. 5 drops one of each rarity |
| `?story` | Shows story lines and scenes again. `?map=glasswood&scene=ending` goes straight to the ending |
| `?classes` | Adds the unfinished heroes to the choice of heroes |
| `?still` | For scripts: starts in the world and stops the clock |

## Merging and publishing

Work on a branch and open a pull request to `main`. Label it `merge` to put it in the merge line, which tests waiting pull requests together and merges
them: see the top of `.github/workflows/merge.yml`. Each merge to `main` is built, checked and published by `.github/workflows/pages.yml`.

## Credits

The music is original. Its piano is the Salamander Grand Piano by Alexander Holm ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)).
Everyone else whose instruments, sounds and fonts are in the game is named in `public/credits.html`, `public/music/CREDITS.txt`,
`public/sounds/CREDITS.txt` and `public/fonts/OFL.txt`. Their licences ask for this: keep the files, and update them when something changes.
