# Things to find and read

The world tells part of the story to players who look around: still scenes, a few things to read, and a book that keeps them (key B, or the
pause menu). Nobody needs any of it to follow the main story, and the main story never mentions it. What happened to everyone is in `STORY.md`.

## What the pieces add up to (spoiler)
Maren and Tallow are sister and brother. As a small boy he was lost on the cliffs one night. She put a candle in the window and would not let
it go out, every house copied her, and he walked home by the lights. That was the first village light, and the start of the Lamp Road. He takes
the light because he still remembers that dark. The flame Maren kept, and shared with the hero, was lit from that same candle.

**No page may say this outright**, nor may a quest or a scene. Each land holds one piece. A page may show a T, an M, a candle, a summer missing.

## Writing a page
- A few sentences that make somebody feel something or wonder. It is a letter, a drawing or a carving, never an explanation.
- It has to make sense to a player who found only that one.
- Leave traces of people the player can meet (`STORY.md`, `QUESTS.md`), so that finding it before or after meeting them means something.
- Clean and kind. The lost are lost, not dead. No graves, ghosts, curses or fortune-telling.

- Say little. A place without any words is often the better find: leave it unexplained, and leave quiet stretches between two of them.
- The people left nine days ago. Only the drawing, the first stone and the board by the shelter are older.

## Adding one
1. Give it an entry in `src/lore/pages.ts`. Its id is saved, so never rename it. `later` is added once the land's village is home again.
2. Lay it out in the map's own file and list it in the map's `traces` (`src/maps/autumn/traces.ts` is the example). `settle(home)` builds what differs
   between before and after. Models: `tools/blender/traces.py`.
3. For a map without any, add `leaveTraces` to its line in `ERRANDS` in `src/quests/quests.ts`.
4. Keep scenes off roads and out of fights, and 5 m from anyone who talks: reading and talking share a key.
5. `npm run check -- rules` walks to every find, reads it, and checks that it is saved. Look at it too: trees and roofs hide what stands behind them.

Reading something new opens the book at its page. The world stands still while the book is open, and nothing can be read while enemies are close.
