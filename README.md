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
| Chat, emotes, your owlet Glim | Enter, G, P | |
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
| Breaking an enemy's balance | [docs/BALANCE-BREAK.md](docs/BALANCE-BREAK.md) |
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
| Glim, the lantern owlet | [docs/PET.md](docs/PET.md) |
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
