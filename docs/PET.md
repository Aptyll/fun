# Glim, the lantern owlet

A small owl with a warm light in its belly. It keeps the hero company, brings what was left lying, and changes with what it is fed.
It never fights and gives no strength, so nobody has to feed it. It is an animal, not a spirit, and it never speaks.

## Its story in the game
1. Nothing is seen of it before Hearthwick's lamp is lit: the first road is meant to be lonely. `journey.restored(log, 'autumn')` decides.
2. A quiet while later, on the way out, it follows as a stranger. It comes closer while the hero walks and lands when they stop.
3. After about eleven seconds of walking it is a friend. One line, once: "Something small has been following you." Two apples come with it.
4. From then on it is on every map, with every hero. All heroes share one owlet, and starting a new game keeps it.

## Food and shape
| Treat | Found in | Shape |
| --- | --- | --- |
| Cliff apple | Amber Cliffs | crest and tail of autumn leaves |
| Frostberry | Bellfrost | a thick snowy ruff |
| Lily seed | Moonwater Gardens | a long tail of petals |
| Sun date | Golden Reach | tall ears and wings like sails |
| Honey drop | Glasswood | feathers of clear crystal |

- Beaten foes leave a treat now and then (`LEFT` in `index.ts`), every chest holds one. The owlet picks them up.
- It grows after 20 treats and again after 150 (`STAGES`). What it ate most, lately, gives the shape; second place may give the colours (`lookOf`).
  Older meals fade (`FADE`), so any owlet can still become any other.
- P opens the feeding screen. So does "Feed Glim" in the gear screen, which is the way for controllers.

## Behaviour (`glim.ts`)
`shy`, `along`, `rest` (asleep after a while), `fetch`, `bring`, `table`. In a fight it stays low, dim and behind the hero, and fetches nothing.
It fetches only what lay for a moment within 13 m, and only while the bag has room.

## Rules
- Its light is a glow sprite and a glowing belly, never a real light source: those cost every material in the scene.
- It has to stay smaller than the hero and dimmer than the hero's eyes. Outline first, colour second.
- `new PetFigure(look)` makes a body for anybody else: set `pose`, call `update()`, and `dispose()` at the end.

## Pictures and checks
`node tools/pet.mjs` draws every shape and size, `--life` plays its day. `tools/checks/pet.mjs` tests the rules above.

## Ideas left for later
More shapes, petting it, toys, owlets of other adventurers, a nest in Hearthwick.
