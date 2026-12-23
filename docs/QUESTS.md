# Characters and quests

A quest is a short errand someone asks for in person. It sends the hero to look around, fight or find something, and it changes
something in the world that stays changed.

- **No quest list.** The person asking waves and shows a small bubble. A single ember then leads the way, and hides during a fight.
- **Short.** One or two sentences a bubble, five bubbles at most. The hero never speaks. The story behind it is in `STORY.md`.
- **Never in the way.** Talking does not stop the game. Walk off and it ends; a quest only starts or finishes after the last line.
- **Forgiving.** Things done before being asked count. Progress is saved at each step.
- **Colours.** Friendly light is warm amber. Hot pink belongs to enemies, blue to the teleporter.

## Light the road (Amber Cliffs)

Barnaby, a pedlar tortoise, has just found his way out of the mist. The four road lamps have burned down to embers, so the people behind him cannot
follow. The hero stands beside each lamp for a second and it catches, unless an enemy is within 7 metres. Once all four burn, the smaller
lanterns off the road wake too. Back at Barnaby, his own
lantern takes the flame and the hero gains 20 health for good. Clear `fun.quests` in the browser's local storage to start again.

In a new game the teleporter here sleeps until the first lamp burns, so a new player meets the road before the way out. `woken()` in
`src/main.ts` decides it. Anyone who has already been to another map finds it awake.

## Adding a character

1. Model it like `tools/blender/barnaby.py`: parts named `body`, `head`, `lids`, `arm` and `lantern`, each around its own joint, facing -Y.
2. Describe it in `src/folk/<name>.ts` with its lines, naming the model file. It is fetched just after play starts on a map that needs it, so it adds nothing to the first wait.

## Adding a quest

Write a function `(here: Here) => Errand` like `lightTheRoad` in `src/quests/road.ts` and list it under its map in `src/quests/quests.ts`.
It runs again each time the hero arrives on the map, so set the world up from `log.of(id)` first. `talk.add` gives a character
something to say, `sparks.lead` shows the way, `world.lit` turns road lamps up and down, and `fight` tells who was beaten.
