# Combat effects

Fire, smoke and debris are painted, not blurred light. One atlas, `public/textures/fx.webp` (made by `tools/textures/make_fx.py`), holds two bursts,
a flame that loops and two scorch marks as heat, cover and light. `src/world/paint.ts` turns heat into colour with `burn(heat, tint)`.

## Rules
- **Warnings win.** Hot pink belongs to enemies only. `telegraph.ts` draws each warning under all effects and its outline once more above them (order 8). Nothing in a fight may use an order of 8 or more, except the white marks for players who can't rely on colour.
- **Keep colour.** The game's film curve bleaches light much above 2, and adding light to sunlit stone gives cream. Use `painted()` from `fx.ts` with an alpha, and `burn()` for colour, instead of adding bright orange.
- **Share the glare.** Blows of the same instant pass through `CombatFx.share()`, so a sweep through a crowd does not hide the hero.
- **Less shake and flashes** (`settings.calm`): no stars, a third of the light, no camera push. Any new flash must check it.
- **Suit the map.** Smoke, stones and leaves are lit by `uAirlit`. What a heavy blow throws up is in `LITTER` in `combatfx.ts`: a new map needs a line there.

## Abilities (`src/hero/abilityfx.ts`)
- **One fire, two shapes.** An ability burns orange until it takes a shape. Of its two shapes one is `TONE.gold`, the other `TONE.coal` (`src/hero/tones.ts`). The outline must tell them apart in grey: open arms or a closed ring, one wave or a turning wheel. Colour only helps.
- **Growth is more of the same picture.** `forms.lit(role)` counts the steps taken, 0 to 4. From the second a layer joins in, and a mastered ability ends in `crown()`: tall flames at the reach it really has. Keep the middle open, so feet and warnings show.
- **Never lie about reach.** Pass the real number in, do not copy it. Landing marks stay gold whatever falls: a red one could be taken for a warning.
- A drawing belongs to one hero (the practice yard has a second one), stops in `clear()`, and is hidden while nothing burns.
- `FireRings.raise` stands flames in a circle, `Swirls.start` lays streaks on the ground, and `stir`, `spikes` and `strand` below do the rest.

- **Marks and their answers** (`src/world/touchfx.ts`): alight is flames on the shoulders, held is three ropes of light, marked is a star overhead with turning arcs below. Each answer breaks the mark's own picture. Forty enemies are one draw call; in a crowd the answers get simpler, not smaller.
- **Signs of the Heart** (`src/hero/heartfx.ts`): a small fire that lasts as long as what it announces, each in its own place: momentum on the blade, rhythm circling the waist, overflow above the shoulders, rooted at the feet, in the thick between him and his enemies. `Heart.signs` says which are on. A new one needs a place nothing else uses.
- **Pictures on the ability screen** (`public/hud/choices/<id>.webp`, `heart.webp`) come from `python3 tools/textures/make_choices.py`. A new choice needs one there. They must read at 48 pixels and in grey.

`node tools/abilities.mjs [--quiet] [--steps=4] [sweep ...]` draws them. `--quiet` keeps enemies asleep.

## What to call (`CombatFx`)
| Call | For |
| --- | --- |
| `impact` | A blow that lands. `fight.strike` does it for you |
| `slam` | A heavy blow into the ground: cracks, fire, a ring of dust, leaves or snow |
| `shatter` | An enemy falling apart |
| `flame`, `scorch` | One standing tongue of fire; soot, with glowing cracks if `heat` is above 0 |
| `stir` | Whatever lies on the ground swept up and thrown outward |
| `spikes`, `strand` | Spears of light over the ground, one stroke of light between two points |
| `thrust` | A needle of light over a stab, from one point to another |
| `TRAILS`, `SwordTrail.restyle` | How each kind of blade cuts the air |

Look at every change with `tools/fx.mjs`, `tools/abilities.mjs`, `tools/legends.mjs` and `tools/brawl.mjs`. The last one prints how far the warnings stand out: compare with `main` before merging.

## Finds on the ground

The find comes first, its light second. All light stands behind it as seen by the camera (`behind()` in `combatfx.ts`), nothing bright crosses it, and each rank behaves differently instead of only glowing more:

- Common drops, hops once and lies there without any glow.
- Magic lies too, with a thin steady blue line around it (`edged()` in `look.ts`) and a glint that runs along it every two seconds. No column.
- Rare lands on its feet, turns slowly, and has a thin violet column.
- Legendary flies highest and longest, the ground around it darkens, it strikes home, and after a breath (`BREATH`) light opens behind it and calms to a low gold column.

Flight time and height of each rank are in the `RARITY` table, which `loot.ts` reads too. Pictures: `node tools/treasure.mjs`.

## The land answers

A strong move (`power` 1.2 or more, all around) sends one short draft through what lies there: `draft(time, at, reach)` in `src/render/draft.ts`. Grass leans out and swings back twice, loose leaves hop outward, turn over and creep back within 12 seconds, still water gets one ring. In Bellfrost and Golden Reach a whirl also tears a low skirt off the snow or sand along its path (`src/world/skirt.ts`), leaves a faint ring in it that fills in like footprints (`brushed` in the map), and throws fine grains that fall back within half a second. Less comes off paving. Nothing glows, nothing rises above the knee. `quake` sends one too, so giants are felt the same way.

A new map gets the grass and the water for free. Soft ground needs a row in `POWDER` in skirt.ts. Its fallen leaves need `loose: true` in `patch()`. Look at it with `node tools/land.mjs <map>`.
