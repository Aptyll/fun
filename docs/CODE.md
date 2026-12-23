# What each part of the code does

`src/main.ts` puts everything together: it loads a map, makes the hero and runs the frame. Each file says at its top what it is for; this list helps to find the right one.
Add a line for a new part under its heading. When this file merges, both sides' lines are kept, so check for doubles.

## Drawing

| Where | What |
| --- | --- |
| `src/render/pipeline.ts` | HDR frame: world, contact shading, layered mist, glow effects, bloom, colour grade |
| `src/render/mist.ts` | Mist over sleeping villages, in caves and on foggy nights, see [docs/MIST.md](MIST.md) |
| `src/render/quality.ts` | Quality levels, and `governor.ts`, which finds the best one a machine can hold. `docs/PERFORMANCE.md` has the budget every map must keep |
| `src/render/shadow.ts` | Sun shadows: still scenery is drawn once and kept, moving things every frame |
| `src/render/material.ts` | Shared material additions: wind, drifting shade, rim light, foliage that thins in front of the hero |

## Places

| Where | What |
| --- | --- |
| `src/maps/` | One folder per map. `map.ts` says what a map consists of; `autumn/plan.ts` holds the outline, paths, sun pools, lamps and crags |
| `src/maps/bellfrost/warmspring.ts` | The Warm Spring, Bellfrost's hidden cove: steaming mineral pools that heal (`balm` in a map's definition) and a chest frozen in ice |
| `src/maps/moonwater/shelf.ts`, `shelfplan.ts` | The Gate Behind the Water, Moonwater's hidden shelf: a moon gate and a chest behind a waterfall that parts round the hero (`parts` in world/brook.ts) |
| `src/world/pools.ts` | Mineral pools for any map: ground, rims, water and steam from a list of basins |
| `src/props/frozen.ts` | A chest in a block of ice that blows crack open; `kind: 'ice'` in a map's puzzles |
| `src/maps/autumn/ledge.ts` | Summer's Ledge, a hidden garden 6 m below the south rim: outline, stair, planting, spring, its fight and the chest that fight unseals. Pieces come from `tools/blender/refuge.py`. `hidden` in a map's definition gives such a place its line of story; `tools/checks/hidden.mjs` walks to it |
| `src/maps/autumn/hearthwick.ts` | Hearthwick far off in the mist, as seen from the cliffs: dark until its great lamp burns in the save. Keep what stands near it in the drop (`plan.ts`) low and plain, and look at it as a black shape after a change |
| `src/maps/bellfrost/` | Bellfrost. `plan.ts` holds the outline, lanterns, far crags and the lit road below; `sky.ts` its day, with northern lights in the ice at night. Its cliffs and the snow lying on every stone, roof and rail are models from `tools/blender/peaks.py`; run `peaks.py caps` again after changing the stone, frost or machines kit |
| `src/maps/moonwater/` | Moonwater Gardens. `plan.ts` holds terraces, pools and stairs on the garden's own axes; `water.ts` draws the mirror water and falls, and can be reused with other pools |
| `src/sky/` | Time of day and weather: blends a map's moods in place. A map lists its hours and weather in `sky`; `?time=night&weather=rain,fog` holds them. Read `world.sky.weather` and `world.sky.share('night')` to follow along |
| `src/world/world.ts` | Builds the current map and frees it on travel. The road runs in the order of `src/maps/index.ts` |
| `src/world/tracks.ts` | Footprints pressed into snow (or sand) |
| `src/world/closed.ts` | Which models are closed bodies, so that only their near side is drawn and their edges stay clean |
| `src/sky/limelight.ts` | The land steps back around a fight or boss, and on the walk to a boss that still sleeps |
| `src/world/layout.ts` | Ground questions for the current map: edge distance, path distance, height. A map's plan can hang `ledges` below its rim, each with its own outline and floor |
| `src/world/brook.ts` | A small stream for a map without a water level: spring, bed, falls and spray |
| `src/world/dress.ts` | Shared prop placing: cliff skirt, teleporter terrace, walls, machinery |
| `src/world/answers.ts`, `src/render/draft.ts`, `src/world/skirt.ts` | The land answers strong moves: who sends a short draft of air, and what grass, loose leaves (`loose` in `patch()`) and water do with it, all in their shaders; the skirt of snow or sand a blade tears up |
| `src/world/combatfx.ts` | Hits, sword trails and loot beams, with one colour table for item rarity. `src/dev/fxpreview.ts` shows how to call it |
| `src/world/quake.ts` | The paving stones that jump and stay crooked under a boss's blow. `combat.quake(at, reach)` starts it, with dust and loose stones |
| `src/world/telegraph.ts` | Pink warnings on the ground before an enemy's blow: circle, fan, lane and travelling ring |
| `src/props/` | Breakables, chests, and the bell and lantern puzzles. A map lists its own in `props` (see `plan.ts`; `src/maps/autumn/finds.ts` is an example). One draw call for all of them |
| `src/world/canyon.ts` | The drop: crags, sunken ruins and causeways, tiny trees, from the map's plan. Scenery only, no collision or shadows |
| `src/world/ribbons.ts` | Streaks of light behind things that fly, all in one draw call |
| `src/world/rock.ts` | Layered sandstone drawn over the baked cliffs. Used by the Amber Cliffs through `skin.dress`; another map can opt in with `bedded(1.4)` |
| `src/world/paving.ts` | Flagstones, joint grass and the soil that settles over them |
| `src/wildlife/` | Birds, animals, butterflies and fireflies. Each map lists its own; `docs/WILDLIFE.md` says how |
| `src/world/*` | Terrain, foliage and effects shared by all maps |
| `src/world/causeway.ts` | Bridges to walk from one land into the next: [CROSSINGS.md](CROSSINGS.md) |
| `src/world/way.ts` | The second portal, at the far end of a map |

## The hero and the controls

| Where | What |
| --- | --- |
| `src/classes/wayfinder/` | The archer: stances and moves (`moves.ts`), abilities and their numbers (`abilities.ts`), what flies and strikes (`craft.ts`), string and arrows (`bow.ts`), leaves. |
| `src/classes/` | The heroes a player can choose from. `who.ts` says which one is played and keeps their progress apart, `classes.ts` lists them. `docs/CLASSES.md` says how to build one; `?classes` shows the unfinished ones |
| `src/hero/hero.ts` | Movement, collision and which animation plays; `act()` starts a move, `attacks.ts` says what each attack does |
| `src/hero/moves.ts` | Every stance and move as keyframes of goals: hips, feet, head, sword |
| `src/hero/styles.ts` | How each kind of blade is fought with: its stance, its chain of blows and what they do |
| `src/hero/body.ts` | Weight and footing: leaning into every change of speed, feet that hold the ground, and smooth joins between moves |
| `src/hero/gait.ts` | Walk, run, sidestep and backpedal, driven by real speed so planted feet stay put |
| `src/hero/rig.ts` | Turns those goals into joints (reaching arms and legs), plus the swinging tail of the hood |
| `src/hero/emberguard.ts`, `fallingstar.ts`, `callings.ts` | The two abilities learned on the way (`LEARNED` in `src/game/levels.ts` says when): what they do and how they look, and their clips |
| `src/hero/forms.ts`, `paths.ts`, `formplay.ts`, `formfx.ts` | How abilities grow (`docs/ABILITIES.md`): the rules of sparks and steps; the steps all abilities share; what the shapes do, with every number in `FORM`; and how they look. `src/ui/abilities.ts` is the screen (K, or the right stick pressed in) |
| `src/practice/` | The yard where the hero shows an ability on straw targets while that screen is open |
| `src/hero/cloth.ts` | Cape, coat tails and tabard simulation. Pleats and ornaments finer than its grid come from the model and keep their own shading |
| `src/hero/effects.ts` | Eye glow, the embers the hero sheds in a fight, and the wave of fire |
| `src/hero/worn.ts` | Cloak, mail and belt charm on the hero's body: `hero.worn.wear('cloak', 'cloak-rare')`. Each look is its own small file, fetched when first worn |
| `src/input/` | Named actions fed by any device: `input.ts` is what the game reads, `desktop.ts` (keyboard and mouse) and `gamepad.ts` report to it. `bindings.ts` says which key does what, and remembers the player's changes |
| `src/hero/energy.ts` | What abilities cost, and how energy comes back |
| `src/hero/silhouette.ts` | Keeps the hero easy to find in a fight: the pale line around him while anybody hunts him, and his ember-edged shape where a big enemy or boss hides him |
| `src/input/gamepad.ts` | Controllers: sticks and buttons (`pad.ts`), moving through screens marked `data-screen` (`padmenu.ts`), vibration (`rumble.ts`), and `<button-hint for="attack">` labels plus the button layout (`hints.ts`) |

## Fights and bosses

| Where | What |
| --- | --- |
| `src/game/flight.ts` | Everything that flies and strikes: arrows, bolts of light. Swept collision, piercing, homing, scenery in the way. Knows nothing about looks |
| `src/game/combat.ts` | Who can be hurt (`Fighter`), landing blows (`strike`), and events for everyone who reacts: `before`, `hit`, `death`, `evade`, `act`, `swing`, `revive` |
| `src/game/stats.ts` | The hero's numbers: base values plus named bonuses from gear and upgrades |
| `src/game/ground.ts` | Walking: standing height, and moving around props, bodies and the cliff edge |
| `src/enemies/enemies.ts` | Places a map's fights, wakes enemies in waves and shares out turns to attack. `docs/ENEMIES.md` says how each one fights |
| `src/enemies/enemy.ts`, `body.ts` | What all enemies share: senses, walking, reactions; joints, planted feet |
| `src/enemies/remains.ts` | How a beaten enemy flies apart, lies still and sinks; the plan each kind can give for it |
| `src/enemies/lives.ts`, `lifethings.ts` | What a few enemies do before they notice anybody, and the cog, nest and snow they do it with |
| `src/enemies/hazards.ts` | Lobbed shells and lingering mist |
| `src/boss/` | The bosses: the Gatewarden, who was first, and one folder for each of the others. Each has a `tuning.ts` with its numbers, lines and place; `events.ts` is what others can listen to. `docs/BOSS.md` and the document named after each boss describe the fights |
| `src/ui/bossbar.ts` | The boss's name, health and spoken lines, on screen only during its fight |
| `src/game/health.ts` | Hit points, for the hero and enemies |
| `src/game/fall.ts` | Zero health: the fall, dusk closing round the last ember, and rising again at the way in |

## Gear

| Where | What |
| --- | --- |
| `src/loot/items.ts` | What an item is: kinds, rarities, property ranges, names, and rolling a random one. Balance lives in its tables |
| `src/loot/powertable.ts`, `powers.ts` | The powers that rare and legendary gear can carry: their words and numbers, and what they do in a fight |
| `src/loot/maketable.ts`, `makepowers.ts` | Gear made in one place: two items for each map, magic to legendary, found mostly there. Names, words and numbers, and what their twenty powers do. Pictures of the powers: `src/world/makefx.ts` |
| `src/loot/gear.ts` | What the hero wears and carries, melting, and strengthening the four places it is worn in, saved between visits |
| `src/loot/loot.ts` | Drops: chances by foe, luck that builds up, names on approach, pickup. Anything can call `loot.drop(at, { best: 'rare' })` |
| `src/loot/sets.ts`, `setplay.ts` | Item sets, one for each map: their pieces, words and numbers, and what a whole set does in a fight |
| `src/loot/craft.ts`, `src/ui/bench.ts` | Reworking worn gear with embers: swapping a bonus, raising the level |
| `src/loot/look.ts` | How gear looks on the ground, on the hero and as a picture |
| `src/loot/compare.ts`, `tidy.ts` | Whether an item is better for the hero, and the bag's order and what in it can go |
| `src/items/art.ts` | Item art by kind and rarity, such as `greatsword-rare`: icon address, blade for the hero's hand, model lying on the ground |

## People, quests and story

| Where | What |
| --- | --- |
| `src/folk/` | Friendly characters: `folk.ts` moves them, one file each for their looks and their lines |
| `src/quests/` | Quests by map. `hearthwick.ts` is the first one; `log.ts` remembers progress. How to add one: `docs/QUESTS.md` |
| `src/ui/talk.ts` | Speech bubbles, in the world and never in the way |
| `src/story/lines.ts` | The story lines players read; `docs/STORY.md` is the story guide. `src/ui/caption.ts` shows each once, `?story` replays them |
| `src/scenes/` | Story scenes in the game's own world: the opening and the ending. `docs/SCENES.md` shows how to make one |
| `src/village/` | A village that sleeps in blue dusk until its great lamp burns. `plan.ts` says what one is made of, `dawn.ts` how the light spreads, [VILLAGES.md](VILLAGES.md) the rest |
| `src/villagers/` | The people of the villages: how they look, move, feel and spend their day. [VILLAGERS.md](VILLAGERS.md) |
| `src/pet/` | Glim, the lantern owlet: body, behaviour, treats, growth. [PET.md](PET.md) |
| `src/lore/`, `src/ui/book.ts` | Things to find and read, what people left behind, and the book that keeps it (key B). [LORE.md](LORE.md) says how to add one |
| `src/talk/` | Conversations as they are written (`conversation.ts`) and the painted portraits beside them. [DIALOGUE.md](DIALOGUE.md) shows how to write one |

## A living world

| Where | What |
| --- | --- |
| `src/living/` | The living world: villages, traders, hunters and adventurers that look after themselves. Not connected to the game yet. `docs/LIVING_WORLD.md` has the rules and what thousands of worlds showed |
| `src/party/` | Adventurers who travel with the player: asking, inviting, the frames on the left. [PARTY.md](PARTY.md) |
| `src/adventurers/` | The game's own characters who travel the lands as players would. `cast.ts` says who they are, `rules.ts` how much they weigh in the game, [ADVENTURERS.md](ADVENTURERS.md) the rest |
| `src/events/` | World events: when one happens, who hears of it, who helped. [EVENTS.md](EVENTS.md) |
| `src/social/` | Names over heads, speech, the chat, emotes and the menu that opens on someone. [SOCIAL.md](SOCIAL.md) |

## Screens, saving and settings

| Where | What |
| --- | --- |
| `src/ui/chart.ts`, `src/game/explored.ts` | Map of the land from above, clear where the hero has been |
| `src/ui/heroes.ts` | The screen where a hero is chosen, from the title and the pause menu |
| `src/ui/gearscreen.ts` | The gear screen: compare, try on, wear, melt one or several, sort, strengthen |
| `src/game/save.ts` | Saved progress, one named section per part of the game |
| `src/ui/screens.ts`, `theme.css` | Opening, closing and pausing for anything that covers the world, and its look. `docs/MENUS.md` has the markup |
| `src/game/levels.ts`, `src/game/walk.ts`, `src/enemies/roam.ts` | Levels 1 to 30, walking the road again with tougher enemies, and the packs that roam then: `docs/LEVELS.md` |
| `src/ui/atlas.ts`, `src/game/journey.ts` | The travel map a teleporter opens, and which places have been reached |
| `src/ui/title.ts`, `pause.ts`, `options.ts`, `credits.ts` | The title over the living world, the pause menu, settings and credits. The name is in `src/game/name.ts`; `?play` skips the title |
| `src/game/settings.ts` | What the player chose, such as picture quality, remembered in the browser |
| `src/ui/loading.ts` | What covers the world at the start and on a journey by portal: progress by bytes, and what it says when something fails |
| `src/ui/between.ts`, `vista.ts` | What every change of place is made of: light that closes and opens round a point, the traveller with a fire that grows, and each land painted from afar in the browser (`VISTAS`) |
| `src/ui/hud.ts`, `orb.ts` | Health, energy, abilities and experience along the bottom; `docs/HUD.md` says what belongs on screen |

## Sound

| Where | What |
| --- | --- |
| `src/audio/mixer.ts` | The one way sound gets out: starts on the first key or click, a volume per group (music, ambience, effects, interface), N to mute |
| `src/audio/sounds.ts` | Plays short sounds: `sounds.play('hit.metal', { at })`, with panning, distance and a limit on how many at once |
| `src/audio/action.ts`, `menu.ts` | Which sound goes with which event: the hero, blows and footsteps, and every screen's buttons |
| `src/audio/ambience/` | Wind, water, machine hum and small far-off sounds, computed while playing, except air and water, which are recordings. `beds.ts` says what each map sounds like, `voices.ts` what each machine does; `sounds(kind, x, z)` puts a voice anywhere |
| `src/audio/music.ts` | Plays the score and rests between pieces |

## For making the game

| Where | What |
| --- | --- |
| `src/dev/` | Loaded only when asked for: the speed test (`?bench`), the effects preview (`?fx`), the page of sounds, and the still frames the picture scripts take |
