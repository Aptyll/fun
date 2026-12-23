# Story scenes

Short scenes played in the game's own world, with its own hero and light. No video files.

| Scene | When | Length |
| --- | --- | --- |
| `opening.ts` | A new game, after Begin. The lamps go out one by one, the hero wakes under the last and embers lead the eye west, to the first fight | 25 s |
| `ending.ts` | After the Great Snuffer. The hero gives its flame to the great lamp and goes dark. The lamps it lit shine back and wake it | 62 s |

- The first key, click or button shows "Press again to skip", the second skips. The ending ignores both for its first 5 seconds, because
  the player has just been fighting.
- The controls are off and the health bar is hidden while a scene plays. Enemies stand still.
- Each plays once per browser. `?story` plays them again. `?map=glasswood&scene=ending` shows the ending without the fight.
- Leaving Glasswood before the ending keeps it waiting: it starts when the hero comes near the great lamp.
- After the ending the lamp stays lit, the four crystals stay and the glass stays warm, on later visits too.

## Making one
A scene is a function that gets the world, the hero and the picture (`Set` in `stage.ts`) and returns a `Scene`:

- `shots`: where the camera looks, how close, its tilt and turn. It glides between them; `cut: true` jumps.
- `lines`: what is written, from when, for how long, and `who` says it. `card` shows a name large, for somebody who matters. The words live in `src/story/lines.ts`.
- `frame(t)`: everything that moves. Set `hero.staged` for a pose (`poses.ts`), `hero.life` for the glow of eyes and embers, and `steer` to
  make the hero walk. `sky.touch` changes the light of the moment. `lights.ts` has a flame and streams of light.
- `away`: when the camera leaves the game's own view, if the scene begins in the middle of play.
- `home`: when the camera drifts back to the game's own view, so that play goes on without a cut.
- `end()`: puts everything back. It also runs when the player skips in the first second, so never count on `frame` having run.

Start it with `stage.play(scene)`, which resolves when the player is back in the game.

## Looking at one
`node tools/scene.mjs ending --at=12,18,45 --sheet=2` draws single moments, `--film=1` a film. Nothing has to be played for it.
The pictures in the crystals are taken in the game by `node tools/memories.mjs`; run it again when a map's look has changed.
`tools/checks/scenes.mjs` watches and skips both scenes and looks for anything left behind.

## Timing of the ending
It follows the music, *One Flame*: kneel 7, flame leaves 14, lamp lit 17, eyes dark 21, silence, far lights 28, 31.5, 33.5 and 35.5, all glass 37,
eyes open 44. Change one and the other has to follow. On a slow computer
the picture catches up with the music by itself (`Stage.catchUp`), never the other way round.
