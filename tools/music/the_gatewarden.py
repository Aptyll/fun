"""The Gatewarden: a huge, loyal machine that has kept a road shut for too long. Heavy, sad and stubborn, never wicked.

Its theme is Amber Road's rising call turned upside down, F sharp C sharp D, a fall and a small step back up. The traveller's own
call, A D E, answers it. When the machine is freed at last it plays its falling tune once more, in a major key, and the
rising call comes home on top of it: the two were always one tune.

  arrive 2 | part one, hammer blows 12 | turn 2 | part two, the charge 24 | turn 2 | part three, the furnace 28 | set down 12
"""
from engine import Clock, Curve, Stage, bell, highpass, lowpass, shelf
from notation import chord, pad, tune

BAR = 4  # the last cue is a waltz, three beats to the bar
V = {k: chord(v) for k, v in {
    'Bm': 'B2 D3 F#3 B3 D4', 'G': 'G2 D3 G3 B3 D4', 'D/F#': 'F#2 D3 A3 D4 F#4', 'D': 'D3 A3 D4 F#4 A4', 'Em': 'E2 B2 G3 B3 E4', 'A/C#': 'C#3 A3 C#4 E4 A4', 'A': 'A2 E3 A3 C#4 E4',
    'C': 'C3 G3 C4 E4 G4', 'F#': 'F#2 C#3 F#3 A#3 C#4', 'F#sus': 'F#2 C#3 F#3 B3 C#4', 'Asus': 'A2 E3 A3 D4 E4',
    'Dm': 'D3 F3 A3 D4 F4', 'Bb': 'Bb2 F3 Bb3 D4 F4', 'F/A': 'A2 F3 A3 C4 F4', 'Gm': 'G2 D3 G3 Bb3 D4', 'Am': 'A2 E3 A3 C4 E4', 'Eb': 'Eb3 G3 Bb3 Eb4 G4', 'Dm/F': 'F2 D3 A3 D4 F4', 'A7': 'A2 E3 G3 C#4 E4',
    'Gadd9': 'G2 D3 A3 B3 D4', 'Bm7': 'B2 F#3 A3 D4 F#4', 'Em7': 'E2 B2 G3 D4 E4', 'Bb9': 'Bb2 F3 Bb3 C4 D4', 'C69': 'C3 G3 A3 D4 E4', 'D9': 'D3 A3 D4 E4 F#4', 'Gm/D': 'D3 G3 Bb3 D4 E4'}.items()}

ONE = 'Bm Bm G D/F# Em G A/C# F# G A C F#'.split()
TWO = 'Bm Bm G G Em Em F#sus F# D A/C# Bm G D/F# Em Asus A Bm A G D/F# Em C F#sus F#'.split()
THREE = 'Dm Dm Bb F/A Gm Bb A7 A Bb C F/A Dm Gm Eb Asus A Dm Dm Bb F/A Gm Dm/F Eb A Bb C Asus A'.split()
CALM = 'D9 Gadd9 Bm7 D/F# Gadd9 Em7 Bb9 C69 D9 Gm/D D9 D9'.split()

SLOW, FAST, URGENT, HOME = 66, 132, 152, 76
at, _b, tempo, CUES = {}, 0, [], {}
for name, beats, bpm in (('arrive', 8, SLOW), ('one', 48, SLOW), ('turn two', 8, FAST), ('two', 96, FAST), ('turn three', 8, URGENT), ('three', 112, URGENT), ('calm', 36, HOME)):
    gap = 5.4 * bpm / 60  # room for each cue to ring out alone
    if _b:
        _b = int(_b + gap + 3) // 4 * 4
        tempo.append((_b - 2, bpm))
    at[name] = _b
    CUES[name] = (_b, _b + beats)
    tempo += [(_b, bpm), (_b + beats + 1, bpm)]
    _b += beats
END = _b
LOOPS = {'one': 2, 'two': 4, 'three': 4}
LUFS = {'arrive': -18.5, 'one': -18.8, 'turn two': -18.5, 'two': -18.2, 'turn three': -18, 'three': -17.8, 'calm': -20.5}
CLASH = 1

ONE_LOW = 'F#3:2 C#3:1 D3:1 | B2:4 | F#3:2 D3:1 E3:1 | A2:4 | G3:2 F#3:1 E3:1 | D3:3 B2:1 | C#3:2 E3:2 | C#3:4 | D3:4 | E3:3 C#3:1 | E3:2 G3:2 | F#3:2 A#3:2'
ONE_HIGH = 'r:4 | r:2 B4:1 D5:1 | F#5:4 | ~:2 r:2 | B4:2 A4:1 G4:1 | B4:3 D5:1 | C#5:2 E5:2 | C#5:4 | B4:2 D5:1 F#5:1 | E5:3 C#5:1 | G5:2 E5:1 C5:1 | C#5:2 A#4:2'
TWO_LOW = 'F#3:1.5 C#3:1.5 D3:1 | B2:4 | F#3:1.5 D3:1.5 E3:1 | D3:3 B2:1 | G3:1.5 F#3:1.5 E3:1 | B2:3 E3:1 | C#3:1.5 E3:1.5 C#3:1 | A#2:3 C#3:1'
TWO_HERO = 'A4:1.5 D5:2.5 | E5:2.5 F#5:1.5 | F#5:1.5 E5:1.5 D5:1 | B4:4 | A4:1.5 D5:2.5 | G5:2.5 F#5:1.5 | E5:2.5 D5:1.5 | C#5:3 E5:1'
TWO_BOTH = 'F#5:1.5 C#5:1.5 D5:1 | E5:3 C#5:1 | D5:1.5 B4:1.5 D5:1 | A5:3 F#5:1 | G5:1.5 F#5:1.5 E5:1 | G5:3 E5:1 | F#5:3 E5:1 | C#5:2 A#4:2'
THREE_LOW = 'A3:1.5 E3:1.5 F3:1 | D3:4 | A3:1.5 F3:1.5 G3:1 | C4:3 A3:1 | Bb3:1.5 A3:1.5 G3:1 | F3:3 D3:1 | E3:2 G3:2 | E3:3 C#3:1'
THREE_CALL = 'F4:1.5 Bb4:1.5 C5:1 | C5:3 G4:1 | A4:1.5 C5:1.5 D5:1 | D5:4 | Bb4:1.5 D5:1.5 E5:1 | G5:3 Eb5:1 | D5:2 E5:2 | C#5:4'
THREE_RISE = 'A4:1.5 D5:1.5 E5:1 | F5:4 | D5:1.5 F5:1.5 G5:1 | A5:4 | Bb5:1.5 A5:1.5 G5:1 | A5:3 F5:1 | G5:3 Bb5:1 | A5:4 | F5:1.5 Bb5:1.5 C6:1 | C6:3 G5:1 | D6:2 A5:2 | C#6:2 A5:2'
THREE_FALL = 'D3:4 | A3:1.5 E3:1.5 F3:1 | Bb3:4 | C4:1.5 G3:1.5 A3:1 | G3:4 | A3:1.5 E3:1.5 F3:1 | Bb3:1.5 F3:1.5 G3:1 | E3:2 C#3:2 | D3:4 | E3:4 | A3:1.5 E3:1.5 D3:1 | E3:2 C#3:2'
GROUPS = (0, 1.5, 3)  # three, three, two: the shape of the machine's step, and of the three-note tune


def bars(section, n):
    return at[section] + (n - 1) * BAR


def clock():
    c = at['calm']
    return Clock(sorted(tempo[:-1] + [(c + 11, 74), (c + 12, 72), (c + 14, 76), (c + 24, 74), (c + 30, 66), (END, 54)]), END, lead=.5)


def compose():
    s = Stage(clock(), END, tail=7, seed=41)
    fights = (('one', ONE), ('two', TWO), ('three', THREE))
    flat = lambda names, start: [(start + i * BAR, c) for i, c in enumerate(names)]
    low = lambda c: V[c][0] - (12 if V[c][0] > 41 else 0)

    # ---- short bows: chains in part one, running feet in part two, sparks in part three
    a, h = [], []
    for b, c in flat(ONE, at['one']):
        v = V[c]
        for half in (0, 2):
            for k, (o, j) in enumerate(((0, 0), (.75, 1), (1.5, 2))):
                a.append((b + half + o, .6, v[j] - (12 if j == 0 and v[j] > 47 else 0), (.74, .5, .58)[k]))
            h += [(b + half + o, .4, v[j] + 12, x) for o, j, x in ((.25, 2, .26), (.5, 3, .3), (1, 4, .34), (1.25, 3, .26), (1.75, 2, .3))]
    for b, c in flat(TWO, at['two']):
        v = V[c]
        for k, j in enumerate((0, 1, 2, 0, 1, 2, 0, 1)):
            a.append((b + k * .5, .45, v[j] - (12 if j == 0 and v[j] > 47 else 0), .74 if k * .5 in GROUPS else .46))
        for k, j in enumerate((4, 3, 2, 4, 3, 2, 4, 3)):
            h.append((b + k * .5, .45, v[j] + (12 if v[4] < 66 else 0), .56 if k * .5 in GROUPS else .34))
    for b, c in flat(THREE, at['three']):
        v = V[c]
        for k, j in enumerate((0, 1, 2, 0, 1, 2, 0, 1)):
            a.append((b + k * .5, .42, v[j] - (12 if j == 0 and v[j] > 47 else 0), .82 if k * .5 in GROUPS else .55))
        for k, j in enumerate((2, 3, 4, 3, 2, 3, 4, 3, 2, 3, 4, 3, 4, 3, 4, 3)):
            h.append((b + k * .25, .24, v[j] + 12, (.50 if k in (0, 6, 12) else .30) * (1 if k % 2 == 0 else .82)))
    for name, c in (('turn two', 'F#'), ('turn three', 'A')):
        t = sorted({x + o for x in V[c][1:] for o in (0, 12, 24)})
        t = [x for x in t if x < 80]
        h += [(at[name] + 4 + k * .25, .24, t[min(k, len(t) - 1) if k < len(t) else -1 - (k - len(t)) % 2], .34 + .02 * k) for k in range(16)]
        a += [(at[name] + 4 + k * .5, .45, low(c) + 12 * (k % 2), .5 + .04 * k) for k in range(8)]
    s.pluck('spic low', 'short strings', a, release=.12, loose=.005)
    s.pluck('spic high', 'short strings', h, release=.12, loose=.005)

    # ---- basses and tuba
    bs = [(b + o, d, low(c)) for b, c in flat(ONE, at['one']) for o, d in ((0, 1.8), (2, 1.8))]
    bs += [(b + o, d, low(c)) for st, n in fights[1:] for b, c in flat(n, at[st]) for o, d in ((0, 1.4), (1.5, 1.4), (3, .9))]
    bs += [(at['arrive'], 7.6, 35), (at['turn two'], 4, 31), (at['turn two'] + 4, 3.8, 30), (at['turn three'], 4, 34), (at['turn three'] + 4, 3.8, 33)]
    s.line('bass', 'basses', bs, Curve([(0, .75), (at['one'], .72), (at['two'], .7), (bars('two', 17), .85), (at['three'], .85), (bars('three', 9), .75), (bars('three', 17), .95)]), early=.04, shape=.05)
    tb = [(b, 3.4, low(c)) for b, c in flat(ONE, at['one'])] + [(b + o, d, low(c)) for b, c in flat(TWO[16:], bars('two', 17)) + flat(THREE[:8], at['three']) + flat(THREE[16:], bars('three', 17)) for o, d in ((0, 1.3), (1.5, 1.3), (3, .9))]
    s.line('tuba', 'tuba', tb + [(at['arrive'], 3.8, 35)], Curve([(0, .8), (at['one'], .7), (at['two'], .8), (at['three'], .85)]), early=.03)

    # ---- the Gatewarden: trombones with cellos beneath the sound
    old = tune('F#3:2 C#3:1 D3:1 | B2:4', at['arrive'], 0, 4) + tune(ONE_LOW, at['one'], 0, 4) + tune(TWO_LOW, at['two'], 0, 4)
    old += tune('D3:4 | C#3:4 | B2:4 | F#3:3 A3:1 | B3:1.5 A3:1.5 G3:1 | E3:4 | F#3:1.5 C#3:1.5 E3:1 | C#3:4', bars('two', 17), 0, 4)
    old += tune('B2:2 G3:2 | F#3:2 A#3:2', at['turn two'], 0, 4) + tune('Bb2:2 F3:2 | A3:2 C#4:2', at['turn three'], 0, 4)
    old += tune(THREE_LOW, at['three'], 0, 4) + tune(THREE_FALL, bars('three', 17), 0, 4)
    weight = Curve([(0, .82), (at['one'], .66), (bars('one', 5), .74), (bars('one', 8), .62), (bars('one', 12), .84), (at['turn two'], .9), (at['two'], .74), (bars('two', 8), .8), (bars('two', 17), .84),
                    (at['three'], .88), (bars('three', 8), .9), (bars('three', 17), .86), (bars('three', 28), 1.0)])
    s.line('warden', 'trombones', old, weight, early=.03, shape=.12)
    s.line('warden cellos', 'cellos quick', old, weight, early=.05, shape=.12)

    # ---- pads: the sadness in it
    held = {'F#sus': chord('F# B C#'), 'Asus': chord('A D E'), 'A7': chord('A C# E G')}
    # where the tune leans on a neighbour of the chord, the pad steps out of its way
    bare = {'Bm': chord('B F# B'), 'G': chord('D B D'), 'Em': chord('E B E'), 'Dm': chord('D A D'), 'Bb': chord('F D F'), 'Gm': chord('G D G'), 'Dm/F': chord('D A D')}
    lean = {'one': (1, 3, 5), 'two': (1, 3, 5, 17), 'three': (1, 3, 5, 18, 21, 22)}
    for st, names in fights:
        for i, l in enumerate(pad([(bare[n] if k + 1 in lean[st] else held.get(n, V[n]), 1) for k, n in enumerate(names)], at[st], [(50, 59), (55, 66), (62, 71)], bar=4)):
            s.line(f'pad{i}', 'cellos' if i < 1 else 'violins', l, Curve([(at['one'], .4), (bars('one', 12), .66), (at['two'], .4), (bars('two', 8), .5), (bars('two', 24), .74), (at['three'], .56), (bars('three', 9), .5), (bars('three', 28), .84)]), early=.08, shape=.1)

    # ---- violins: grief in part one, then the traveller
    v1 = tune(ONE_HIGH, at['one'], 0, 4)
    s.line('lament', 'violins', v1, Curve([(at['one'], .4), (bars('one', 3), .56), (bars('one', 5), .5), (bars('one', 8), .56), (bars('one', 11), .9), (bars('one', 13), .7)]), early=.09)
    v2 = tune(TWO_HERO, bars('two', 9), 0, 4) + tune(TWO_BOTH, bars('two', 17), 0, 4)
    v3 = tune(THREE_CALL, bars('three', 9), 0, 4) + tune(THREE_RISE, bars('three', 17), 0, 4)
    lead = Curve([(bars('two', 9), .68), (bars('two', 14), .82), (bars('two', 16), .74), (bars('two', 20), .94), (bars('two', 24), .84), (bars('three', 9), .66), (bars('three', 14), .84), (bars('three', 17), .84), (bars('three', 24), .96), (bars('three', 28), 1.0)])
    s.line('violins', 'violins quick', v2 + v3, lead, early=.05)
    s.line('violins edge', 'violins edge', v2 + v3, lead, early=.03)
    # small cries over the machine's own bars
    cry = tune('r:4 | r:1.5 F#5:1.5 E5:1 | D5:4 | r:4 | r:4 | r:1.5 G5:1.5 F#5:1 | E5:3 C#5:1 | C#5:4', at['two'], 0, 4) + tune('r:4 | r:1.5 A5:1.5 G5:1 | F5:4 | r:4 | r:4 | r:1.5 Bb5:1.5 A5:1 | G5:3 E5:1 | E5:4', at['three'], 0, 4)
    s.line('violins', 'violins quick', cry, Curve([(at['two'], .6), (bars('two', 8), .74), (at['three'], .8), (bars('three', 8), .9)]), early=.05)

    # ---- horns and trumpets
    s.line('horns', 'horns', tune('r:4 | r:4 | D4:4 | F#4:3 E4:1 | E4:4 | G4:4 | E4:2 A4:2 | A#4:4 | D4:4 | E4:4 | G4:4 | F#4:2 E4:2', at['one'], 0, 4), Curve([(at['one'], .4), (bars('one', 8), .56), (bars('one', 12), .74)]), early=.04)
    s.line('horns', 'horns', tune(TWO_HERO, bars('two', 9), -12, 4) + tune('F#4:4 | E4:4 | D4:4 | F#4:3 D4:1 | E4:4 | E4:3 G4:1 | F#4:4 | A#4:4', bars('two', 17), 0, 4), Curve([(bars('two', 9), .7), (bars('two', 16), .8), (bars('two', 17), .66), (bars('two', 24), .84)]), early=.03)
    s.line('horns', 'horns', tune(THREE_CALL, bars('three', 9), 0, 4) + tune(THREE_RISE.replace('F5:4', 'D5:4', 1), bars('three', 17), -12, 4), Curve([(bars('three', 9), .7), (bars('three', 16), .84), (bars('three', 28), .98)]), early=.03)
    s.line('trumpets', 'trumpets', tune('r:4 | r:4 | r:4 | r:4 | D5:4 | E5:4 | F#5:3 E5:1 | C#5:4', bars('two', 17), 0, 4) + tune(THREE_RISE, bars('three', 17), 0, 4), Curve([(bars('two', 21), .55), (bars('two', 24), .7), (bars('three', 17), .7), (bars('three', 25), .86), (bars('three', 28), .95)]), early=.02)
    s.line('horns', 'horns', [(at['arrive'], 7.5, 54), (at['turn two'], 4, 59), (at['turn two'] + 4, 3.8, 58), (at['turn three'], 4, 62), (at['turn three'] + 4, 3.8, 61)], Curve([(0, .8), (8, .35), (at['turn two'], .7), (at['turn two'] + 8, .9), (at['turn three'], .75), (at['turn three'] + 8, 1)]), early=.03)

    # ---- the hammer, the clockwork, the drums
    big, snare, clock_, gold, tp, pn = [], [], [], [], [], []
    for b, c in flat(ONE, at['one']):
        r = V[c][0] - (12 if V[c][0] > 53 else 0)
        big += [(b, 'boom', 1), (b + 2, 'boom', .55), (b + 3.5, 'thud', .5)]
        tp += [(b, 1.8, r, .86), (b + 2, 1.2, r, .5), (b + 3.5, .4, r, .4)]
        pn += [(b, 3.6, low(c), .62), (b + .01, 3.6, low(c) - 12 if low(c) > 33 else low(c), .5)]
        clock_ += [(b + k * .25, 'wood' if k % 8 in (0, 3, 6) else 'tick', .34 if k % 8 in (0, 3, 6) else .22) for k in range(16)]
    for i, (b, c) in enumerate(flat(TWO, at['two'])):
        r, hot = V[c][0] - (12 if V[c][0] > 53 else 0), .8 + .2 * (i >= 16)
        big += [(b, 'boom', .95 * hot), (b + 1.5, 'boom', .6 * hot), (b + 3, 'boom', .7 * hot)] + ([(b + 3.5, 'thud', .7)] if i % 2 else [])
        tp += [(b, 1.4, r, .7 * hot), (b + 1.5, 1.4, r, .5 * hot), (b + 3, .9, r, .58 * hot)]
        snare += [(b + k * .5, 'snare', (.46 if k in (2, 6) else .24) * hot) for k in range(8)] + ([(b + 3.25, 'snare', .2), (b + 3.75, 'snare', .28)] if i % 4 == 3 else [])
        clock_ += [(b + k * .5, 'wood', .34 if k * .5 in GROUPS else .18) for k in range(8)] if i < 8 else []
    for i, (b, c) in enumerate(flat(THREE, at['three'])):
        r, hot = V[c][0] - (12 if V[c][0] > 53 else 0), .84 if 8 <= i < 16 else 1
        big += [(b, 'boom', 1 * hot), (b + 1.5, 'boom', .75 * hot), (b + 3, 'boom', .85 * hot)] + [(b + 3.5, 'boom', .6 * hot)] * (i % 2)
        tp += [(b, 1.4, r, .82 * hot), (b + 1.5, 1.4, r, .62 * hot), (b + 3, .5, r, .7 * hot), (b + 3.5, .5, r, .6 * hot)]
        snare += [(b + k * .25, 'snare', (.52 if k in (4, 12) else .32 if k in (0, 6, 10) else .16) * hot) for k in range(16)]
    for name in ('turn two', 'turn three'):
        big += [(at[name], 'boom', 1)] + [(at[name] + 4 + .5 * k, 'boom', .4 + .07 * k) for k in range(8)]
        gold += [(at[name], 'crash', .9), (at[name] + 8, 'swell', .8)]
        snare += [(at[name] + 4 + .25 * k, 'snare', .16 + .02 * k) for k in range(16)]
        tp += [(at[name], 3, 47 if name == 'turn two' else 46, .9)]
    big += [(at['arrive'], 'boom', 1.05), (at['arrive'] + 2, 'boom', .5), (at['arrive'] + 4, 'boom', .9), (at['arrive'] + 6, 'boom', .5), (at['arrive'] + 7.5, 'thud', .6)]
    tp += [(at['arrive'], 4, 47, .95), (at['arrive'] + 4, 3, 47, .8), (at['arrive'] + 7.5, .5, 42, .5)]
    pn += [(at['arrive'], 7, 35, .75), (at['arrive'] + .01, 7, 23, .6)]
    gold += [(at['arrive'], 'crash', .8), (bars('one', 1), 'crash', .45), (bars('one', 9), 'swell', .6)]
    gold += [(bars('two', n), 'crash', x) for n, x in ((1, .7), (9, .8), (17, .7), (21, .5))] + [(bars('three', n), 'crash', x) for n, x in ((1, .9), (5, .5), (9, .7), (13, .5), (17, .95), (21, .7), (25, .9))]
    gold += [(bars('two', 9), 'swell', .7), (bars('three', 17), 'swell', .9), (bars('three', 9), 'swell', .5)]
    s.drum('drums', big); s.drum('snare', snare); s.drum('clockwork', clock_); s.drum('cymbals', gold)
    s.pluck('timpani', 'timpani', tp, release=.3)
    s.pluck('hammer', 'piano', pn, release=.5)

    # ---- set down: the light turns gold
    c, calm = at['calm'], [(at['calm'] + 3 * i, x) for i, x in enumerate(CALM)]
    s.line('gold horn', 'horn', tune('A4:1 E4:1 F#4:1 | D4:3 | r:3 | r:3 | B3:3 | D4:3 | D4:3 | E4:3 | F#4:3 | G4:3 | F#4:3 | ~:3', c, 0, 3), Curve([(c, .5), (c + 5, .36), (c + 12, .34), (c + 22, .5), (END, .06)]), early=.04)
    s.line('gold violins', 'violins', tune('r:3 | r:3 | A4:1 D5:1 E5:1 | F#5:3 | F#5:1 E5:1 D5:1 | B4:3 | F5:2 D5:1 | E5:2 G5:1 | F#5:3 | ~:3 | A5:3 | ~:3', c, 0, 3), Curve([(c + 6, .42), (c + 10, .6), (c + 17, .46), (c + 23, .7), (c + 30, .5), (END, .05)]), early=.1)
    for i, l in enumerate(pad([({'D9': chord('D F# A'), 'Gadd9': chord('G B D'), 'Bb9': chord('Bb D F'), 'C69': chord('C E G'), 'Em7': chord('E G B D'), 'Gm/D': chord('D Bb G')}.get(x, V[x]), 1) for _, x in calm], c, [(50, 58), (55, 66), (62, 70)], bar=3)):
        s.line(f'gold pad{i}', 'cellos' if i < 1 else 'violins', l, Curve([(c, .3), (c + 9, .4), (c + 22, .56), (c + 28, .4), (END, .03)]), early=.12, shape=.1)
    s.line('gold bass', 'basses', [(b, 3, V[x][0] - 12 + (12 if V[x][0] < 40 else 0)) for b, x in calm[:10]] + [(c + 30, 6, 38)], Curve([(c, .32), (c + 22, .46), (END, .05)]), early=.1, shape=.08)
    hp = [(b + .5 * k, 3 - .5 * k, V[x][j] + (12 if j else 0), .36 + .03 * (k == 0)) for b, x in calm[:10] for k, j in enumerate((0, 1, 2, 3, 4, 3))]
    hp += [(c + 30 + .22 * k, 8, n, .4 - .012 * k) for k, n in enumerate(chord('D3 A3 D4 F#4 A4 D5 E5 F#5 A5 D6'))]
    s.pluck('gold harp', 'harp', hp, release=.9)
    s.soundfont('gold celesta', 8, [(c + 3 * i + o, 2, n, .3) for i, o, n in ((1, 1, 86), (1, 2, 81), (3, 1, 81), (3, 2, 86), (5, 1, 83), (5, 2, 86), (9, 1, 82), (9, 2, 86), (11, 0, 90), (11, 1, 93))])
    s.pluck('gold timpani', 'timpani', [(c, 5, 50, .3)], release=.8)
    return s.perform()


LAYERS = {'': lambda k: True}

soft_top = lambda x: lowpass(bell(highpass(x, 180), 2800, -1.5, .8), 10000, 2)
bows = lambda x: shelf(bell(highpass(x, 60), 320, -2, .9), 3500, 2, 'high')
brass = lambda x: bell(highpass(x, 70), 300, -2, .8)
DESK = {
    'spic low': dict(pan=.24, width=.8, send=-14, eq=bows), 'spic high': dict(pan=-.26, width=.9, send=-13, eq=lambda x: highpass(bows(x), 150)),
    'bass': dict(pan=.10, width=.5, send=-16, eq=lambda x: lowpass(highpass(x, 35), 1800)), 'tuba': dict(pan=.28, width=.5, send=-12, eq=lambda x: lowpass(highpass(x, 40), 2500)),
    'warden': dict(pan=.30, width=.8, send=-9, eq=brass), 'warden cellos': dict(pan=.22, width=.9, send=-11, eq=lambda x: bell(highpass(x, 60), 250, -2, .8)),
    'pad0': dict(pan=.20, width=.9, send=-9, eq=lambda x: lowpass(highpass(x, 90), 5000, 2)), 'pad1': dict(pan=-.10, width=1.1, send=-9, eq=soft_top), 'pad2': dict(pan=-.28, width=1.1, send=-9, eq=soft_top),
    'lament': dict(pan=-.18, width=.9, send=-8, eq=soft_top), 'violins': dict(pan=-.18, width=.9, send=-10, eq=soft_top), 'violins edge': dict(pan=-.10, width=1.2, send=-9, eq=lambda x: lowpass(highpass(x, 200), 11000)),
    'horns': dict(pan=-.32, width=.9, send=-9, eq=lambda x: shelf(highpass(x, 95), 2200, 2, 'high')), 'trumpets': dict(pan=.22, width=.8, send=-9, eq=lambda x: lowpass(bell(highpass(x, 180), 3000, -2, .8), 9000)),
    'drums': dict(pan=.04, width=.9, send=-9, eq=lambda x: bell(highpass(x, 36), 220, -3, .9)), 'snare': dict(pan=-.12, width=.7, send=-10, eq=lambda x: lowpass(highpass(x, 160), 9000)),
    'clockwork': dict(pan=-.38, width=.8, send=-10, eq=lambda x: lowpass(highpass(x, 250), 7000)), 'cymbals': dict(width=1.1, send=-10, eq=lambda x: lowpass(highpass(x, 300), 11000)),
    'timpani': dict(pan=.18, width=.7, send=-10, eq=lambda x: highpass(x, 45)), 'hammer': dict(pan=0, width=.7, send=-10, eq=lambda x: lowpass(highpass(x, 34), 4000)),
    'gold horn': dict(pan=-.28, width=.7, send=-7, eq=lambda x: lowpass(highpass(x, 100), 3800)), 'gold violins': dict(pan=-.14, width=.9, send=-8, eq=soft_top),
    'gold pad0': dict(pan=.2, width=.9, send=-8, eq=lambda x: lowpass(highpass(x, 80), 5000, 2)), 'gold pad1': dict(pan=-.1, width=1.1, send=-8, eq=soft_top), 'gold pad2': dict(pan=-.28, width=1.1, send=-8, eq=soft_top),
    'gold bass': dict(pan=.1, width=.5, send=-15, eq=lambda x: lowpass(highpass(x, 35), 1400)), 'gold harp': dict(pan=.36, width=.6, send=-9, eq=lambda x: highpass(x, 80)),
    'gold celesta': dict(pan=-.42, width=.7, send=-8, eq=lambda x: highpass(x, 300)), 'gold timpani': dict(pan=.18, send=-8, eq=lambda x: highpass(x, 45)),
}
BALANCE = {'spic low': -27, 'spic high': -31, 'bass': -29, 'tuba': -28, 'warden': -22.5, 'warden cellos': -27, 'pad0': -34, 'pad1': -33, 'pad2': -33, 'lament': -25, 'violins': -22.5, 'violins edge': -26,
           'horns': -24, 'trumpets': -26, 'drums': -25, 'snare': -33, 'clockwork': -37, 'cymbals': -33, 'timpani': -28, 'hammer': -30,
           'gold horn': -25, 'gold violins': -24, 'gold pad0': -32, 'gold pad1': -32, 'gold pad2': -32, 'gold bass': -32, 'gold harp': -28, 'gold celesta': -36, 'gold timpani': -36}
RIDE = [(k, 0) for k in at]
