# Combat effects

Fire, smoke and debris are painted, not blurred light. One atlas, `public/textures/fx.webp` (made by `tools/textures/make_fx.py`), holds two bursts,
a flame that loops and two scorch marks as heat, cover and light. `src/world/paint.ts` turns heat into colour with `burn(heat, tint)`.

## Rules
- **Warnings win.** Hot pink belongs to enemies only. `telegraph.ts` draws each warning under all effects and its outline once more above them (order 8). Nothing in a fight may use an order of 8 or more, except the white marks for players who can't rely on colour.
- **Keep colour.** The game's film curve bleaches light much above 2, and adding light to sunlit stone gives cream. Use `painted()` from `fx.ts` with an alpha, and `burn()` for colour, instead of adding bright orange.
- **Share the glare.** Blows of the same instant pass through `CombatFx.share()`, so a sweep through a crowd does not hide the hero.
- **Less shake and flashes** (`settings.calm`): no stars, a third of the light, no camera push. Any new flash must check it.
- **Suit the map.** Smoke, stones and leaves are lit by `uAirlit`. What a heavy blow throws up is in `LITTER` in `combatfx.ts`: a new map needs a line there.

## What to call (`CombatFx`)
| Call | For |
| --- | --- |
| `impact` | A blow that lands. `fight.strike` does it for you |
| `slam` | A heavy blow into the ground: cracks, fire, a ring of dust, leaves or snow |
| `shatter` | An enemy falling apart |
| `flame`, `scorch` | One standing tongue of fire; soot, with glowing cracks if `heat` is above 0 |
| `thrust` | A needle of light over a stab, from one point to another |
| `TRAILS`, `SwordTrail.restyle` | How each kind of blade cuts the air |

Look at every change with `tools/fx.mjs`, `tools/abilities.mjs`, `tools/legends.mjs` and `tools/brawl.mjs`. The last one prints how far the warnings stand out: compare with `main` before merging.
