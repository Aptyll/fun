# Story scenes

Short scenes played in the game's own world, with its own hero and light. No video files.

| Scene | When | Length |
| --- | --- | --- |
| `opening.ts` | A new game, after Begin. One night Hearthwick and its great lamp go dark; in the morning Maren shares her light with the hero, sets the hood straight, and the dark village is shown as the goal | 31 s |
| `homecoming.ts` | The hero lights Hearthwick's great lamp. Homes wake, lanterns come up the road, and Corin finds Posy | 63 s |
| `ending.ts` | After the Great Snuffer. The hero gives its flame to the great lamp and goes dark. The lamps it lit shine back and wake it | 62 s |

- The first key, click or button shows "Press again to skip", the second skips. The ending ignores both for its first 5 seconds, because
  the player has just been fighting.
- The controls are off and the display is hidden while a scene plays, and nothing can hurt the hero. What the others do: see Everyone else.
- Each plays once per browser. `?story` plays them again. `?map=glasswood&scene=ending` shows the ending without the fight.
- Leaving Glasswood before the ending keeps it waiting: it starts when the hero comes near the great lamp.
- After the ending the lamp stays lit, the four crystals stay and the glass stays warm, on later visits too.

The opening brings its own models (`src/scenes/hearth.ts`): the laid table (`tools/blender/hearth.py`) and Hearthwick with its real homes, made to be seen
from far away (`tools/blender/hamlet.py`; run it again when a home changes its shape). They are fetched while the title is on screen and freed afterwards. The night and the morning use the same picture of the
table, so keep the two shots alike. The night is a memory: the hero wakes in the light the player then plays in.

Three things keep the time of the homecoming: the seconds at the top of `homecoming.ts`, `CUES` in `src/maps/town/plan.ts` (what the village does) and
`MOMENTS` in `tools/music/the_lamp_is_lit.py` (the music). Change one, change all three. The seats at the table are the same as in the villagers' own evening.

## Making one
`src/scenes/example.ts` shows everything below in 27 seconds: the hero walks up to Barnaby and they talk. Copy it. Players never see it.

A scene is a function (`Script`) that gets the world and the actors and returns when everything happens:

```ts
export const thanks: Script = ({ me, cast }) => {
  const nell = cast('Nell')!, [first, second] = say([
    [1.5, nell, 'You came back.'],          // seconds of silence before it, who, what
    [1.0, nell, 'Then he may, too.'],
  ]);
  return {
    length: second.end + 2, away: [0, 1.6], home: [second.end, second.end + 1.9], lines: [first, second],
    shots: [
      { t: 0, on: [me, nell], size: 'full', from: 20, pitch: 10 },
      { t: first.t, cut: true, on: nell, over: me, size: 'bust' },
      { t: second.t, cut: true, on: nell, facing: me, size: 'face', from: 22, side: 0.16, key: 0.5, dim: 0.3 },
    ],
    cues: [[0, () => { me.lookAt(nell); nell.lookAt(me); }], [first.end, () => me.gesture('nod')]],
    marks: [[me, 4, 2, 0]],
  };
};
```

Start it with `stage.once('hearthwick/thanks', thanks)`: each saved game sees it once, and it returns false if it was seen or another one plays.
`stage.play(thanks)` always plays it and resolves when the player is back in the game.

### Shots
The camera glides from shot to shot; `cut: true` jumps. A shot names people, not places, so it holds for every class, all gear and any spot.

| | |
| --- | --- |
| `on` | Who is in the picture. Two for both of them. A boss or a place works too: anything with `pos` and `height` |
| `size` | `eyes`, `face`, `bust`, `waist`, `full`, `wide` |
| `from` | Degrees around them. One person: 0 is their face, 90 their left side, 180 their back. Two: 0 is straight from the side, the first on the left |
| `facing: other` | `from` is counted from where the other one stands, and the camera turns aside until the other one is out of the picture. For close shots in a talk |
| `over: other` | Past the shoulder of the other one. `from` above 0 is their right shoulder |
| `side`, `up`, `pitch` | Moves them left (-1) or right (1), lifts the picture in metres, looks down (above 0) or up at them |
| `still` | Stays put while they walk on. Otherwise the camera goes along |
| `soft`, `sharp` | How blurred the rest is, 0 to 1 (the size decides if left out), and whom to keep sharp instead |
| `dim`, `key` | Darkens the world around, and puts a warm lamp beside the camera. 0 to 1 |
| `v` | A fixed view instead: `{ x, y, z, zoom, pitch, yaw }` |

What works:
- Start wide, so the player knows where everybody stands. Go close for what matters, and come back out at the end.
- In a talk keep the camera on one side of the line between the two: `from` negative for one and positive for the other.
- Cut while somebody moves, or as a line begins. Glide slowly inside a shot, and only one way.
- Leave the listener on screen for part of a long line. A nod after the words says more than another line.
- Lines stand in the lower bar, up to about 90 characters on a wide screen. Longer ones, a second row and large text grow up into the picture.

### Actors
`me` is the hero and `cast(name)` finds somebody on the map, or null. All answer to the same calls (`Actor` in `actors.ts`):
`walkTo(x, z, { run, then })`, `face(heading)`, `lookAt(someone or point)`, `gesture(name, { hold })`, `mood(name)`, `place(x, z, heading)`.
`toward(a, b)` gives the heading from one to the other.

- Gestures: nod, shake, bow, wave, point, give, take, knock, raise, kneel, heart. They use the hero's left hand, so weapons never matter.
  `hold` keeps one at its height; the next gesture, or `gesture(null)`, ends it. `gesture` returns its length in seconds.
- Moods: calm, glad, worried, sad, surprised. On the hero they show in the shape and glow of the eyes and the way it stands.
- The hero's eyes blink by themselves and reach what it looks at before the head does. `me.glance(someone or point)` moves the eyes alone, and
  `me.shut = true` closes them. A glance away before an answer says a lot in a close shot.
- Whoever speaks a line moves as somebody talking.
- A hero who gets stuck walks through what is in the way after 0.7 s, so a scene never hangs. Plan a clear way all the same.
- Barnaby, Ansel, Hester, Tamsin and Umber turn, look, talk, nod, shake and wave, but cannot walk: `walkTo` throws.
- Anything else that moves goes into `frame(t)`: `hero.staged` for a pose of your own (`poses.ts`), `steer`, and `lights.ts` for flames and streams of light.
  Don't mix `hero.staged`, `hero.life` or `steer` with calls to `me` in one scene.
- In a scene that sets `hero.staged` itself, the eyes are yours too: `hero.lids` (0 shut to 1 open), `hero.gaze` (-1 to 1, `x` towards the hero's
  left, `y` up) and `hero.gentle` (0 to 1, level and round instead of slanted), apart from the glow in `hero.life`. The hero blinks only when the
  scene says so. Put them back in `end`.

### Beginning, ending, skipping
- `away` leaves the game's own view slowly, `home` returns to it, so play goes on without a cut. Without `away` the scene begins with a cut.
- `marks` says where everyone stands afterwards. It holds however the scene ends, so a skip never leaves anybody halfway.
- `cues` do not run when the scene is skipped. What must be true afterwards (a lit lamp, a quest) belongs in `end(skipped)`, which always runs,
  even at the first second.
- Actors, light, focus and the hero's pose go back by themselves.
- `card` shows a name large, for somebody who matters. `quiet` is how many seconds at the start ignore a key press.

### Everyone else
- Nothing can hurt the hero.
- Enemies cannot see the hero: whoever was fighting goes home and heals, and nobody new stirs. So don't start a scene in the middle of a fight.
  A boss goes on moving, for its own scenes, but its blows do nothing. `company(false, true)` hides the enemies for a scene.
- Pets, adventurers and party members add themselves to `stage.bystanders`, which are told `true` when a scene starts and `false` when it ends.
  The rule: step out of the picture and do nothing loud while it plays, then be back beside the hero. A scene that needs one casts it instead.

### Comfort and slow computers
With "Shake and flashes" on Less the held camera is perfectly still. Text follows the chosen size. Low quality leaves out the blur, so never tell
the story with focus alone. Lines stay as long as `reading()` in `say.ts` says; don't shorten them.

## Looking at one
`node tools/scene.mjs example --at=2,8,14 --sheet=2` draws single moments, `--film=1` a film, `--class=wayfinder` another hero. Add a new scene to
`fun.scenes` in `src/main.ts`. The tool says when a tree or a post stands before the camera. `?map=autumn&scene=example` plays it in the game.
The pictures in the crystals are taken in the game by `node tools/memories.mjs`; run it again when a map's look has changed.
`tools/checks/scenes.mjs` watches and skips the scenes and looks for anything left behind.

## Timing of the ending
It follows the music, *One Flame*: kneel 7, flame leaves 14, lamp lit 17, eyes dark 21, silence, far lights 28, 31.5, 33.5 and 35.5, all glass 37,
eyes open 44. Change one and the other has to follow. On a slow computer
the picture catches up with the music by itself (`Stage.catchUp`), never the other way round.
