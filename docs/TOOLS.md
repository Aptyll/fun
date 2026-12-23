# The scripts in `tools/`

Each script says at its top what it does and which options it takes. Pictures go to `shots/`, which Git ignores; `--out=folder` sends them elsewhere.

## What they need

- **To look at the game or test it:** Playwright, once: `npm install --no-save playwright && npx playwright install chromium`. No graphics card is needed.
  Most scripts open the game at http://localhost:5173, so keep `npm run dev` running in another window. Those marked *built* play `dist/` instead: run `npm run build` first.
- **To make models:** Python 3.13 and `pip install bpy==5.3.1 scikit-image`. Blender itself is not needed.
- **To make textures and sounds:** `pip install numpy scipy pillow`, and ffmpeg for sounds. Music needs more, see [SOUND.md](SOUND.md).

A new script that opens the game starts from `tools/lib/game.mjs`: it reads the options, opens the browser and waits until the game has loaded.
`tools/fx.mjs` is a short example.

## Testing

| Script | What it does |
| --- | --- |
| `check.mjs` | `npm run check`, *built*. Starts the game, walks, fights, crosses every map, and tests the rules in `tools/checks/` and the download size. One part again: `npm run check -- rules`, `live`, `maps` or `visits`. `visits.mjs` is its part about closing the page and coming back |
| `look.mjs` | Guards the look: compares fixed views of all maps with the accepted pictures in `docs/look/` and fails if one got darker, greyer, softer or lost a light. `--accept` keeps a new look that is better |
| `closed.mjs` | Finds models without paper-thin parts, whose far side need not be drawn, and checks the list in `src/world/closed.ts`. `--write` renews it. Run it after adding or changing a model |
| `browsers.mjs` | *Built*. Plays in Firefox, Edge, Safari or Chrome. GitHub runs it a few times a day |
| `soak.mjs` | *Built*. Plays for a long time in fast motion and fails when something keeps growing |
| `same.mjs` | *Built*, in two folders. Plays the same scripted fights in an old and a new build and says whether anything went differently, for changes nobody should feel |
| `budget.mjs` | Counts triangles, draws and lamps in each view and compares them with [PERFORMANCE.md](PERFORMANCE.md). `--all` gives one line for each map |
| `memory.mjs` | *Built*. Adds up what each map keeps on the graphics card. `--tour` travels through all maps in one visit, to see that memory comes back |
| `frame.mjs` | The processor's work per frame in a big fight, the same fight every time. `--profile=20` lists the dearest functions, see [PERFORMANCE.md](PERFORMANCE.md) |
| `governor.mjs` | Plays the automatic quality level against made-up machines. Needs nothing but Node |
| `gamepad.mjs` | Checks controller support with a simulated controller |
| `play.mjs` | Plays the first hour from the title to the lit lamp with real key presses, and stops at the first thing that goes wrong. Run it after changing quests, talks, portals, scenes or keys |
| `firsthour.mjs`, `quests.mjs` | Play the first quest, and those of the four later maps, from start to finish, and take pictures |
| `keep-old.mjs` | Runs on GitHub when publishing: keeps the code of versions replaced in the last 12 hours, so an update does not break a game in progress |
| `settle.mjs` | Settles clashes where both sides only added to the same list. The merge line uses it; by hand, in the middle of a merge: `node tools/settle.mjs` |
| `merge-line.mjs` | Merges pull requests labelled `merge`, several tested together. Runs on GitHub only, see `.github/workflows/merge.yml` |

## Measuring

| Script | What it does |
| --- | --- |
| `balance.mjs` | *Built*. Imagined players, from weak to strong, play a map many times, and it prints how hard each fight was. Targets are in [BALANCE.md](BALANCE.md) |
| `bossbot.mjs` | A test player fights a boss many times and prints how it went |
| `hill.mjs` | The same for the Wandering Hill, alone or with helpers |
| `living/judge.mjs`, `tales.mjs` | Run the living world thousands of times without the game, measure it, and print the stories that came out |
| `fight.mjs --stats` | How one fight went for a simple scripted hero |
| `motion.mjs --numbers` | How far planted feet slip, and how sharply the body jumps |
| `mix.mjs`, `mix_report.py` | Record stretches of play and measure how loud everything is, see [SOUND.md](SOUND.md) |
| `ambience.mjs` | *Starts its own server*. Renders each map's ambience to a WAV and measures its loudness |

## Looking

| Script | What it shows |
| --- | --- |
| `shots.mjs` | Fixed views of a map, for before and after. `--map=bellfrost` for another map |
| `between.mjs` | Films a change of place: start, portal, gate and fall, or the picture of each land (`views`) |
| `moves.mjs`, `motion.mjs`, `film.mjs` | The hero: every move frame by frame; starting, stopping, turning and chaining blows; a short film |
| `worn.mjs`, `arms.mjs` | Gear on the hero in every rarity; each item held, shouldered and lying under its beam |
| `land.mjs` | Six moments of one strong move, to see what grass, leaves, snow and water do. `--move=whirl`, `leap` or `roll`, `--at=x,z` |
| `treasure.mjs` | One find of each rank thrown, landing and lying, at game size and close. `--fight` puts them into a fight with live warnings |
| `gear.mjs` | The gear screen with a full bag, in several states and sizes |
| `hud.mjs` | The display along the bottom of the screen, in several states and window sizes |
| `practice.mjs` | The ability screen. `--shows` pictures every ability as the hero shows it there |
| `talk.mjs` | A conversation on screen. `talk.mjs faces` puts all portraits on one sheet |
| `chart.mjs` | The map of a land after a walk along its road |
| `party.mjs` | The party on screen, and someone who asks to come along |
| `mist.mjs` | Mist over a sleeping village, or with `--wild` in the cave and on a foggy night |
| `social.mjs` | Emotes, names, speech and the chat |
| `fx.mjs`, `abilities.mjs`, `legends.mjs` | Combat effects, ability forms (*built*) and the powers of gear (*built*), moment by moment |
| `brawl.mjs` | *Built*. One staged fight on every map, with a number for how clearly enemy warnings stand out |
| `kill.mjs` | How each enemy ends: later moments side by side, eight at once, or a film |
| `lives.mjs` | What enemies do before they notice anybody: moments of each round side by side, at game size, close up, in plain black, or as they look up and wake |
| `windups.mjs` | The pose before each blow: moments side by side, with the warnings, without them, or in plain black |
| `fight.mjs`, `elites.mjs`, `boss.mjs` | A fight, an elite with a chosen power, each move of a boss |
| `storm.mjs` | A storm of falling stars with a simple player in it, and how it went |
| `foes.mjs` | Any enemy standing in a map beside the hero |
| `villagers.mjs` | The people of the villages up close: standing, walking, their faces and gestures |
| `hearthwick.mjs` | The people of Hearthwick at their day, and who gets stuck on the way |
| `pet.mjs` | The lantern owlet in every shape and stage |
| `folk.mjs` | A friendly character talking, waving, celebrating and at rest |
| `adventurers.mjs` | The adventurers: side by side, walking, fighting, falling and sitting |
| `scene.mjs` | Pictures or a film of a story scene |

`serve.mjs` serves `dist/` on port 4180 under the same strict content policy as a hosted page.

## Making

Everything below writes straight into `public/` or `src/audio/`. Commit what it writes.

| Script | What it makes |
| --- | --- |
| `blender/build_all.sh [kit ...]` | Every model, worn gear and enemies included, or only the kits named. Kits are listed in `blender/kits.txt`; a new one gets a line there. Shared parts are in `kit.py`, `sculpt.py`, `jointed.py` and `folkparts.py`. Many scripts take `--draft` or `--preview=file` for a quick look |
| `blender/weapons.py --icons`, `wear.py --icons` | Item pictures, from the same models |
| `blender/finds.py [map ...]` | Items that belong to one map |
| `blender/worn.py [look ...]` | Gear on the hero's body. It fits the skeleton in `hero.py`, so build it again after changing that. Cloaks and mail of single maps are drawn in `worn_finds.py` |
| `blender/enemies.py --play`, `enemies_<map>.py` | Enemies. Without `--play`, `enemies.py` makes full-detail ones for concept pictures, in `art/`, which Git ignores |
| `blender/wayfinder.py`, `sage.py`, `bows.py` | The other heroes, and the Wayfinder's bows |
| `blender/classes.py`, `portraits.py` | Rough shapes of heroes still to come, and the pictures on the choice screen |
| `blender/concept.py`, `sheets.py`, with `pose.mjs` | Concept pictures of the enemies, beside the hero |
| `textures/` | Ground, noise, leaves, snow, ice, the painted fire and smoke, and the ability icons |
| `atlas/` | The travel map, painted from the running game: `node tools/atlas/render.mjs [place]`, then `python3 tools/atlas/paint.py`. Again when a place changes much |
| `memories.mjs` | The pictures in the ending's crystals. Again when a map's look changes |
| `music/`, `sounds/` | Music and sound effects, see [SOUND.md](SOUND.md) |

`pack.ts` and `lod.ts` are not run by hand: they are the part of `npm run build` that compresses models and works out lighter ones.
