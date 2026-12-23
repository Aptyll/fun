# Keeping the game smooth

This is a desktop game: levels and limits are set for desktop and laptop computers, not phones. Friends play in their own browsers, on machines we have never seen. Frame rate on real graphics cards has **not been measured by us**: development
happens on machines without one. The counts below are exact. The limits are judgement, set a little above today's heaviest view, until people send speed test results.

## Budget

Checked by `node tools/budget.mjs --map=<id>` (needs `npm run dev`), standing still on the high setting.

| What | Limit | Amber Cliffs, heaviest view | Bellfrost, heaviest view |
| --- | --- | --- | --- |
| Triangles in a frame | 2.4 M | 2.36 M | 1.7 M |
| Draw calls in a frame | 300 | 244 | 245 |
| Depth laid down first (see below), not counted above | 0.6 M triangles | 0.4 M | 0.55 M |
| Real lamps (`PointLight`) on a map | 7 | 7 | 6 |
| Moving things that cast shadows, near one view | 300 k triangles | 186 k | 220 k |

GitHub counts it for all maps next to "Looks the same" (`--all`) and shows a warning on that run for a map that is over. It holds nothing up.

A pixel only pays for the lamps that reach it (`SKIP_DARK` in `src/render/material.ts`), so keep the circles of lit lamps apart. A dark lamp costs nothing we could measure: with and without
Barnaby's lantern, the quickest frames of the Amber Cliffs differ by less than 1% in software drawing.

The hero alone is about 67 k. Aim for 15 k triangles or fewer for an enemy that comes in groups, and 50 k for a boss.

## Rules that keep it cheap

- **Place still scenery with `instanced()`.** Only the copies in view are drawn, and one model is one draw call however often it appears (`src/world/herd.ts`). Its shadow is drawn once and kept. Anything else that casts a shadow is redrawn into the sun map every frame.
- **Let what moves cast its shadow with `casts()`** (`src/render/shade.ts`). The shadow is then drawn from fewer triangles, at most 1 cm off, which `tools/lod.ts` works out by itself for the models named there in `SHADED`. Add new enemies, bosses and people to that list if their name isn't covered. What the player looks at is always drawn whole.
- **Let things that stand still be skipped off screen.** `roaming()` in `src/world/cards.ts` is only for effects that follow the view. For one that stands in a place but is moved about by its shader, give its shape a `boundingSphere` that covers how far it gets (`src/world/fx.ts`).
  Changing the count, visibility or matrices of still scenery is noticed, but costs one full redraw, so do not do it every frame.
- **Hidden surfaces are not painted.** Big solid models and tree crowns are drawn twice: first only their depth, then the paint, and whatever turns out to be hidden is
  skipped (`src/render/first.ts`). Before this every pixel was painted 1.8 to 3.6 times, now 1.2 to 1.5. `Herd` picks what is worth it: models with at least 6 square metres
  of surface whose triangles are not tiny. A material that moves its vertices, or cuts holes with `discard`, is left out by itself if it says so in its `patch()` options.
  If you change vertices by wrapping `onBeforeCompile` instead, clear `userData.hides`, or the depth will not match. `sunk: true` opts out what mostly lies behind the ground.
- **Lighter models are made for you.** `tools/lod.ts` works out simpler versions of every scenery model, and medium and low draw them where the difference is under
  0.6 of a pixel. High never does, so it looks exactly as modelled. For shapes built in code, attach your own with `lighten()`, as `tuft()` does.
- **Lamps:** a lamp costs work only for pixels in its reach, so keep `distance` short. For more lights use `lanterns` in the map plan (baked, nearly free) or a glow sprite.
- **Changing the number of lights** rebuilds every shader and freezes the picture. Keep a light in the scene and set its intensity to 0 instead.
  A character's lamp stands in the world before the character does, for that reason. `tools/checks/smooth.mjs` guards it.
- **What arrives during play goes through `prepare()`** (`src/render/usher.ts`) before it joins the scene: characters, bosses, dropped items. It builds
  the shaders in the background and sends textures one at a time. Without it the first frame that shows the thing waits for all of it.
- **One material, one kind of mesh.** If a skinned and a plain mesh share a material, or a tinted and an untinted herd, three looks the shader up again at every switch, in every frame. Give each kind its own copy with `twin()`.
- **In code that runs every frame** make no new vectors, arrays or closures, and use `Math.sqrt` rather than `Math.hypot`, which is slow in Chrome. Short-lived memory is what the browser stops the game to clean up.
- **Every `SkinnedMesh` needs a `boundingSphere`,** or three measures all its points in the first frame.
- **Give `instanced()` an `order`** when the thing lies flat under others: 1 grass and litter, 2 paving, 3 ground, 4 far below. What is hidden then costs almost nothing.
- **Add effects to the scene when the map loads**, hidden, so their shaders are ready before the first hit.
- Large see-through sheets are the dearest effect there is. Prefer several small ones.
- **Reflections:** `src/maps/moonwater/mirror.ts` is a true mirror for still water. It draws copies of only what stands close enough to show, and only on water pixels. It costs Moonwater up to about 0.5 M triangles and 85 draws, and is switched off on the low level (`pipe.lean`).

## Memory on the graphics card

Weak machines share a little memory between the processor and the graphics card, so what a map keeps there matters as much as what it draws.
Measured on high at 1920 x 1080 with `npm run build && node tools/memory.mjs` (add `--tour` to travel through all maps in one visit):

| | Before | Now |
| --- | --- | --- |
| One map, opened afresh | 911 to 996 MB | about 460 MB in Amber Cliffs |
| After visiting all five | 1826 MB | 541 MB |

About 240 to 320 MB of that is the frame itself: the picture, its edge smoothing, and the sun shadow maps.

- **Model textures are compressed on the card** as they arrive (`src/world/squeeze.ts`), to a quarter of the size. The published files stay small .webp pictures, because
  the formats a card reads directly would be about three times the download. Nothing needs to be done for a new model. `src/world/refine.ts` decides when.
- Bumps keep x and y, and the shader works out z. **Shine keeps only green and blue** (roughness and metal). The `paving` kit is the exception: it keeps red (the height
  of the stone) and green. If another kit's shader starts to read red from `roughnessMap`, add the kit to `RELIEF` in `refine.ts`.
- Cards without these formats, and machines that draw with the processor, keep plain textures. `?squeeze` tries it anyway, which is how to check the look here.
- **When the hero leaves a map**, textures the next one does not use leave the card (`letGo()`), and come back by themselves when something drawn needs them.
  Textures made outside `openModel()` and `texture()` must be freed by whoever made them, in `dispose()`.

## Building a map

A map is built in about a thousand short pieces, most of them under 1 ms on our machine and the longest about 20 to 30 ms. The builders are generators: `yield` means "you may stop
here". Write new ones the same way, with a `yield` in every loop over ground and before every big model, or use `piece()` for a short one. Behind the loading screen
the pieces run 30 ms at a time, so the screen keeps moving.

`World.prepare(map, pipe)` builds a map while another is played, using only what is left of each frame. `arrive()` then makes it the land everything asks about, at once. `rehearse(renderer, scene)` in between draws all of it
once into a picture of one pixel, so shaders, textures and shapes are on the card before anyone looks: arriving then builds at most 4 shaders instead of about 38. What
each land has its own copy of (ground, blockers, sounds, light values, grass) is declared with `perLand()` where the variable lives, see `src/world/land.ts`. If a builder writes to
anything else that outlives it, declare that too, or the land being played will change. A listener that a land leaves behind goes through `inThisLand()`. `tools/checks/lands.mjs` compares both ways of building and watches the played land.

`src/game/ahead.ts` does this for bridges and gates, see [CROSSINGS.md](CROSSINGS.md). A piece that has to wait for the graphics card yields `REST`, as `src/village/lamplight.ts` does while it reads a picture back.

Ask `pathDist()` and `edgeDist()` as often as needed; they are cheap. For dropping things onto rock use `pebbles()` from `src/world/probe.ts`, not a `Raycaster` on the whole model.

## Quality levels

`src/render/governor.ts` holds the table. The player picks one in the settings, and `auto` is the default.

| | High | Medium | Low |
| --- | --- | --- | --- |
| Largest picture | 8.3 M pixels (4K) | 2.1 M (1080p) | 1.0 M |
| Edge smoothing | 4 samples | 4 | 2 |
| Sun shadow map | 4096 | 2048 | 2048 |
| Grass | all | 75%, simpler blades | 50%, simpler blades |
| Distant scenery models | whole | simpler | simpler |

Auto starts at high with at most 5.2 M pixels. After about two seconds below 50 frames a second it steps down, sharpness first, never below 0.85 M pixels:
Noah asked that the look never slips, and under that everything is a blur. Hitches while full textures arrive do not count. If no step helps, as when a
browser holds pages to 30 or the processor is the limit, it goes back and stays. After 20 smooth seconds it tries the next step up, and a step that failed is
tried again after two minutes, then four, and so on. The next visit starts one step better than the last one ended. `node tools/governor.mjs`
plays it against made-up machines.

## Measuring the processor's work

`node tools/frame.mjs --maps=autumn --slow=4` (needs `npm run dev`, or `--url=` for a built game) plays the same big fight every time with drawing switched off and a processor
four times slower. `--boss` fights the boss, `--profile=20` lists the dearest functions, `--spikes=6` explains the slowest frames and `--garbage=20` says who makes
short-lived memory. Compare two versions on the same machine only. The built game with the processor slowed four times, before and after the pass of 2026-12-23, 400 frames each:

| Fight | Mean ms a frame | Slowest frame, ms | Memory made a frame, kB |
| --- | --- | --- | --- |
| Amber Cliffs, 10 enemies | 49 to 35 | 1862 to 488 | 1184 to 483 |
| Golden Reach, 7 enemies | 48 to 32 | 3397 to 233 | 930 to 343 |
| Glasswood, 5 enemies | 44 to 34 | 2602 to 412 | 1294 to 374 |
| Amber Cliffs, boss | 42 to 28 | 2264 to 168 | 903 to 326 |
| Glasswood, boss | 32 to 27 | 2003 to 222 | 1303 to 343 |

Part of the mean is that one freeze, so the steady gain is smaller: the median fell by 4 to 25% over two rounds of measuring. What is left of the slowest frames is mostly pictures being unpacked.

## Measuring on a real machine

Add `?bench` to the address, leave the tab in front, then press Copy result. The numbers are milliseconds a frame at up to four places: 16.7 is 60 frames a second.
"high, tiny" draws the same world in a very small picture. If it is nearly as slow as "high", shapes or the processor are the limit, otherwise pixels are.
F3 in the game shows frame rate, picture size, level and, in browsers that tell, the graphics card's own time.

## Download size

Commit plain `.glb` files from Blender. `npm run build` packs everything in `public/models` by itself (`tools/pack.ts`): shapes are compressed, and
each large texture is split into a small AVIF copy that loads first and the untouched original, which `src/world/refine.ts` swaps in during play, compressed on the
graphics card to save memory (see above).
The build prints the totals. `npm run dev` skips all of this and loads the plain files.

- Load models with `kit()` from `src/world/assets.ts`, or `openModel()` from `src/world/model.ts` for anything with its own structure. Published models are packed,
  so a separate `GLTFLoader` cannot read them; the build stops if it finds one.
- Load other files in `public/models` and `public/textures` through `url()` from `src/world/files.ts`, so a new release never mixes with old cached files.
- Models and textures only one map uses belong in that map's `skin`. They load with the map, or quietly beforehand while the hero is next door.
- Anything not needed for the first picture (weapons, bosses, music) should load after play starts.
- Enemies within `CLOSE` metres of the start (`src/enemies/enemies.ts`) are downloaded before play, all others right after it begins. Nobody may be seen to appear:
  the view from the start ends about 12 m from the hero towards the camera, zoomed all the way out.
- AVIF is slow to make. `tools/pack.ts` uses effort 2: higher settings took minutes for a build and gained a few percent.
