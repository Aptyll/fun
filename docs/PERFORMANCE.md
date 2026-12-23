# Keeping the game smooth

This is a desktop game: levels and limits are set for desktop and laptop computers, not phones. Friends play in their own browsers, on machines we have never seen. Frame rate on real graphics cards has **not been measured by us**: development
happens on machines without one. The counts below are exact. The limits are judgement, set a little above today's heaviest view, until people send speed test results.

## Budget

Checked by `node tools/budget.mjs --map=<id>` (needs `npm run dev`), standing still on the high setting.

| What | Limit | Amber Cliffs, heaviest view | Bellfrost, heaviest view |
| --- | --- | --- | --- |
| Triangles in a frame | 2.4 M | 2.2 M | 0.8 M |
| Draw calls in a frame | 300 | 212 | 152 |
| Real lamps (`PointLight`) on a map | 6 | 5 | 6 |
| Moving things that cast shadows, near one view | 300 k triangles | 290 k | 78 k |

The hero alone is about 67 k. Aim for 15 k triangles or fewer for an enemy that comes in groups, and 50 k for a boss.

## Rules that keep it cheap

- **Place still scenery with `instanced()`.** Only the copies in view are drawn, and one model is one draw call however often it appears (`src/world/herd.ts`). Its shadow is drawn once and kept. Anything else that casts a shadow is redrawn into the sun map every frame.
  Changing the count, visibility or matrices of still scenery is noticed, but costs one full redraw, so do not do it every frame.
- **Lighter models are made for you.** `tools/lod.ts` works out simpler versions of every scenery model, and medium and low draw them where the difference is under
  0.6 of a pixel. High never does, so it looks exactly as modelled. For shapes built in code, attach your own with `lighten()`, as `tuft()` does.
- **Lamps:** a lamp costs work only for pixels in its reach, so keep `distance` short. For more lights use `lanterns` in the map plan (baked, nearly free) or a glow sprite.
- **Changing the number of lights** rebuilds every shader and freezes the picture. Keep a light in the scene and set its intensity to 0 instead.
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
once into a picture of one pixel, so shaders, textures and shapes are on the card before anyone looks: arriving then builds at most 3 shaders instead of about 38. What
each land has its own copy of (ground, blockers, sounds, light values, grass) is declared with `perLand()` where the variable lives, see `src/world/land.ts`. If a builder writes to
anything else that outlives it, declare that too, or the land being played will change. `tools/checks/lands.mjs` compares both ways of building and watches the played land.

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

## Measuring on a real machine

Add `?bench` to the address, leave the tab in front, then press Copy result. The numbers are milliseconds a frame at up to four places: 16.7 is 60 frames a second.
"high, tiny" draws the same world in a very small picture. If it is nearly as slow as "high", shapes or the processor are the limit, otherwise pixels are.
F3 in the game shows frame rate, picture size, level and, in browsers that tell, the graphics card's own time.
