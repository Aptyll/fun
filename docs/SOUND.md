# Music and sound

## Music

Twelve original pieces share one tune. *Amber Road* is the exploration theme, built on a rising call (A, D, E). *Above the Mist* is the quiet
one, built on the same call upside down. *Sparks on the Road* is the fight theme: Amber Road's waltz at a gallop, in two layers that the game
fades between as a fight grows. *The Gatewarden* is the boss: the upside-down call as something heavy and sad, in three parts, with an ending
where both forms of the tune meet. *The Great Snuffer* is the last boss, a heavy waltz for a lamp on three legs: the call A, D, E, F, put out
on its last note, with a second layer that fades as its lamps go out. Freed, it leaves that note unplayed for the next piece. *One Flame* is the ending, written second by second to its scene.
Each land has its own: *First Light* (Bellfrost, a slow carol), *The Moon in the Water* (Moonwater Gardens, a nocturne), *Sails over Sand* (Golden Reach,
a walking guitar) and *Honey and Glass* (Glasswood, in five). A village is silent until its lamp is lit; then Hearthwick has *A Light in the Window*.
*The Lamp Is Lit* belongs to the scene between the two, `music.scene('relight')`. When its film changes, change the seconds in `MOMENTS` at the top of
`tools/music/the_lamp_is_lit.py` and build that piece again. Maps are given their pieces in `WALKS` at the top of `src/audio/music.ts`, and a
map's theme downloads only on that map. Maps without one share Amber Road and Above the Mist.

`src/audio/music.ts` moves between them. Fights start on the next beat of the exploration piece and leave at the end of a bar. The game calls
`music.fight(heat)` every frame while the hero is hunted (blows count by themselves), `music.won()` when the last enemy falls, and
`music.bossFight(who, step)` for a boss; one without a piece in `BOSSES` borrows the Gatewarden's. Staged scenes call `music.scene(name)`, and `music.scene(null)` when cut short. `src/audio/score.json` holds the beat and cue times and is written by `build.py`.

To change a piece, edit its file in `tools/music/`, then:

```sh
sudo apt-get install fluidsynth musescore-general-soundfont-lossless ffmpeg
pip install numpy scipy soundfile mido
tools/music/fetch_samples.sh                                   # recorded instruments, kept outside the repository
python3 tools/music/build.py --wav /tmp/music --stems /tmp/stems
python3 tools/music/check.py /tmp/stems /tmp/music amber_road  # balance, clashing notes, tuning, clicks
node tools/music/rehearse.mjs fight                            # with `npm run dev` running: a whole scene through the game's own code, as WAV
```

Credits for the recorded instruments: piano from Salamander Grand Piano by Alexander Holm
([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), strings, brass, winds, harp and drums from VSCO 2 Community Edition by Versilian Studios
(CC0), guitar and celesta from the MuseScore_General soundfont by S. Christian Collins, Frank Wen and others (MIT).
Fonts: Alegreya and Fondamento, both SIL OFL (`public/fonts/OFL.txt`).
The loading screen and `public/credits.html` carry these credits for players: update them when the instruments change.

## Sound effects

`npm run dev`, then open `/sounds.html` to hear every sound, alone and in short scenes. The game plays them by name:

```ts
sounds.play('break.wood', { at: crate.pos });   // also gain (dB), pitch (semitones), delay (seconds)
```

Blows between fighters, swings, footsteps, loot and screens already have theirs. A map says what its ground sounds like with `footing`, such as
`{ open: 'snow', path: 'stone' }`. An enemy's
sounds follow its states: `src/audio/foes.ts` lists them, and each enemy's file loads only with a map that has it. To change or add a sound, edit `tools/sounds/recipes.py`, or
`tools/sounds/foes.py` for an enemy (`snuffer.py` for the last boss, `powers.py` for elites and legendary items, `village.py` for a waking village), then:

```sh
pip install numpy scipy                # and ffmpeg
tools/sounds/fetch_samples.sh          # recordings, kept outside the repository
python3 tools/sounds/build.py          # writes src/audio/bank; add `foes` or `effects` to do only half
```

Keep them warm: `build.py` rounds off any sound with more than 16% of what the ear hears above 3 kHz, and showers of tiny clicks or raw noise read as static.

They are layered from earshot by Leon Lin (MIT, partly from public domain recordings) and sounds by Kenney (CC0), plus synthesised weight and air.
The licence and full credits ship in `public/sounds/CREDITS.txt`: keep them.

## Balance

`src/audio/mix.ts` decides how loud each family of sounds is, how many may sound at once and who gives way, by the start of a sound's name.
For a new sound, a good name is enough:

- `warn.` says a blow is coming. It is never pushed down, and everything else makes room while it sounds. Use it for nothing else, or it stops meaning anything.
- `enemy.` is what enemies do besides: waking, attacking, being hit, falling apart. At most five at once. Their footsteps are `enemy.step.`: at most two, and the first to give way in a crowd.
- `boss.`, `hit.`, `break.`, `loot.`, `step.` and `ui.` are the families that exist today. Give a new sound the level its neighbours have in `recipes.py`.

To check a change, record real stretches of play and measure them. Nothing is drawn, so all six scenes take about a minute:

```sh
node tools/mix.mjs --out=/tmp/mix                # or one scene: explore, rain, boss, harbour, heron, snuffer, snow, water, desert, crystal, travel, menus, loot. --watch=warn.,hurt picks sounds to follow
python3 tools/mix_report.py /tmp/mix             # says TOO SHARP past the limits below. Needs numpy and scipy
python3 tools/mix_report.py public/music/*.mp3   # the same limits for finished recordings, and where each is sharpest
```

| What | Aim |
| --- | --- |
| Exploring, overall | -23 LUFS, give or take 1 |
| Fights, overall | at most 5 louder than exploring |
| Loudest moment against the 3 seconds before | at most +6 |
| Limiter holding back more than 1 dB | under 2% of the time |
| Each warning stands out, headphones and laptop | better than 25%, without getting brighter |

**Warm before clear.** The first version was heard as static and very sharp. Wind, rain and streams are recordings (`tools/sounds/air.py`), never computed
noise. At most 16% of an effect may lie above 3 kHz, and 4% of the air of a map, which `npm run check` tests. If a sound does not stand out,
give it a tone or a rhythm of its own or let others make room; never make it brighter. `SOFT` in `mix.ts` takes the edge off everything at the end.

New music: exploring at -20 LUFS and fights at about -18 in the file, as `build.py` masters them. New ambience: 11 to 15 under the music.
