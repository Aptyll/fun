# Wildlife

Peaceful animals make the world feel lived in. They cannot be hit, never block the hero, and never glow hot pink: that colour belongs to enemies.

Each map lists its own in a `WildlifePlan` (`src/wildlife/plan.ts`), passed as `wildlife` in its `MapDef`. `src/maps/autumn/wildlife.ts` is the worked example.

| List | What it does | Kinds |
| --- | --- | --- |
| `flocks` | Feed on the ground, burst into the air when the hero comes near, circle, then land at another of their spots | dove, bluebird, robin, snowfinch, lark, kingfisher, glasswing |
| `beasts` | Wander between haunts, stop and watch the hero, run to a far haunt when pressed. A walking hero gets closer than a running one | fox, rabbit, deer, snowfox, snowhare, sandfox, moonhare |
| `flutter` | Drift around flowers and settle now and then | butterfly, moth, dragonfly |
| `fireflies` | Slow sparks of light for deep shade | |

The Amber Cliffs and Bellfrost have theirs. Suggested casts for places to come: Moonwater Gardens: moonhare, kingfisher, dragonfly, moth, many fireflies. Golden Reach: sandfox, lark.
Glasswood: glasswing, moth, fireflies with a cool `tone`.

Choosing places:
- Put spots where the camera can see them. The camera looks from the south, so ground just north of a tree is hidden by its crown.
- Stay beside paving or on short grass. Tall grass swallows a rabbit whole.
- Give each flock two or more spots at least 14 m apart, so it has somewhere to go.

For other systems:
- `onTakeoff` in `src/wildlife/index.ts` reports every flock that takes off: kind, place and number of birds. Meant for sound.
- `world.wildlife.startle(x, z, r)` frightens everything within `r` metres. Every swing of the hero already does this within 7 m.
- Evening is read from the map's mood (`ember`): fireflies brighten and butterflies settle for the night. Nothing to call.

Cost: shapes are built in code when the map loads, so there is nothing to download. Each kind is one draw call plus one for its shadow, and only animals within 34 m of the
hero are moved or drawn. Butterflies and fireflies move entirely on the graphics card.

To add a kind, describe it in `src/wildlife/bodies.ts`. A new coat for an existing animal is one line.
