"""The Great Snuffer: the last boss, a lamp that walks on three legs and puts out every other lamp to keep the light safe.

Three legs, so three beats in a bar. Its tune is the flame of Amber Road and One Flame, A D E and then F, and each time the last
note has barely sounded the hood comes down on it. Two layers line up: `under` is the lamp in the dark, `over` is the light it is
hiding, and the game lets as much of it through as there are lamps burning. Freed, it tries the tune once more, A D E, and leaves the
last note unplayed. One Flame, the ending that follows, is what finishes it.

  arrive 5 | part one, it walks 24 | turn 2 | part two, in the dark 24 | turn 2 | part three, blazing 32 | its light goes out 5
"""
from engine import Clock, Curve, Stage, bell, highpass, lowpass, shelf
from notation import chord, pad, tune

BAR = 3
V = {k: chord(v) for k, v in {
    'Dm': 'D3 F3 A3 D4 F4', 'Dm/F': 'F2 D3 A3 D4 F4', 'Bb': 'Bb2 F3 Bb3 D4 F4', 'Gm': 'G2 D3 G3 Bb3 D4', 'A': 'A2 E3 A3 C#4 E4', 'Eb': 'Eb3 G3 Bb3 Eb4 G4',
    'F': 'F2 C3 F3 A3 C4', 'F/A': 'A2 F3 A3 C4 F4', 'C': 'C3 G3 C4 E4 G4', 'Gm6': 'G2 D3 Bb3 D4 E4', 'D5': 'D3 A3 D4 A4 D5'}.items()}
ONE = 'Dm Dm Bb Gm Dm/F Gm6 A A Dm Dm/F Gm Bb Eb Gm A A Dm A Dm F Bb F/A Gm A'.split()
TWO = 'Dm Dm Eb Eb Gm Gm A A Bb Bb Eb Eb Gm Gm6 A A Dm C Bb A Gm Eb A A'.split()
THREE = 'Dm Bb C Dm Gm Dm/F A A Dm Bb C Eb Gm Eb A A Bb C Dm F Gm A Bb A Dm Bb C Dm Gm Eb A A'.split()

at, _b, tempo, CUES = {}, 0, [], {}
for name, bars_, bpm in (('arrive', 5, 108), ('one', 24, 108), ('turn two', 2, 116), ('two', 24, 116), ('turn three', 2, 156), ('three', 32, 156), ('calm', 5, 72)):
    if _b:
        _b = int(_b + 5.4 * bpm / 60 + 2) // 3 * 3  # room for each cue to ring out alone
        tempo.append((_b - 2, bpm))
    at[name] = _b
    CUES[name] = (_b, _b + 3 * bars_)
    tempo += [(_b, bpm), (_b + 3 * bars_ + 1, bpm)]
    _b += 3 * bars_
END = _b
LOOPS = {'one': 3, 'two': 3, 'three': 6}
LUFS = {'arrive': -18.8, 'one': -18.8, 'turn two': -18.8, 'two': -19, 'turn three': -18.2, 'three': -17.9, 'calm': -23}
CLASH = 1

SNUFFED = {'one': (2, 4, 10, 12)}  # bars in which the hood comes down
ONE_LOW = 'A3:1 D4:1 E4:1 | F4:.8 r:2.2 | Bb3:1 D4:1 F4:1 | G4:.8 r:2.2 | A4:1 G4:1 F4:1 | E4:2 D4:1 | C#4:1 E4:1 C#4:1 | A3:3 | D4:1 F4:1 G4:1 | A4:.8 r:2.2 | Bb4:1 A4:1 G4:1 | F4:.8 r:2.2 | Eb4:1 G4:1 F4:1 | D4:2 Bb3:1 | A3:1 C#4:1 E4:1 | A3:3'
ONE_ODD = 'D4:1.5 E4:.5 F4:1 | E4:2 C#4:1 | D4:1 A3:1 D4:1 | F4:2 C4:1 | D4:1.5 C4:.5 Bb3:1 | C4:2 A3:1 | Bb3:1 A3:1 G3:1 | A3:2 C#4:1'
ONE_LIGHT = 'D5:3 | A5:2 F5:1 | F5:3 | D5:2 Bb4:1 | A5:3 | G5:2 E5:1 | E5:3 | C#5:3 | D5:3 | F5:2 A5:1 | G5:3 | F5:2 D5:1 | G5:2 Bb5:1 | D5:3 | E5:3 | C#5:2 E5:1 | F5:2 A5:1 | G5:1 E5:1 C#5:1 | D5:3 | A5:2 C6:1 | Bb5:2 F5:1 | A5:2 F5:1 | D5:2 G5:1 | E5:2 C#5:1'
TWO_LOW = 'A3:1 D4:.7 r:1.3 | r:3 | G3:1 Bb3:.7 r:1.3 | r:3 | Bb3:1 D4:.7 r:1.3 | r:2 D4:1 | C#4:1 E4:.7 r:1.3 | r:3 | D4:1 F4:.7 r:1.3 | r:3 | Eb4:1 G4:.7 r:1.3 | r:3 | D4:1 G4:.7 r:1.3 | r:2 E4:1 | E4:1 C#4:.7 r:1.3 | r:3 | F4:2 D4:1 | E4:2 C4:1 | D4:2 Bb3:1 | C#4:3 | Bb3:2 G3:1 | G3:2 Bb3:1 | A3:2 G3:1 | A3:3'
TWO_LIGHT = 'A4:1 D5:1 E5:1 | F5:3 | G4:1 Bb4:1 Eb5:1 | G5:3 | D5:1 G5:1 A5:1 | Bb5:2 G5:1 | A5:2 E5:1 | C#5:3 | F5:2 D5:1 | Bb5:3 | G5:2 Eb5:1 | Bb5:2 G5:1 | D5:1 G5:1 Bb5:1 | D6:2 Bb5:1 | A5:2 E5:1 | C#5:3 | A5:2 F5:1 | G5:2 E5:1 | F5:2 D5:1 | E5:3 | D5:2 Bb4:1 | G5:2 Eb5:1 | E5:3 | C#5:3'
THREE_LOW = 'A3:3 | D4:3 | E4:3 | F4:3 | G4:3 | F4:3 | E4:3 | C#4:3 | A3:3 | D4:3 | E4:3 | G4:3 | Bb4:3 | G4:3 | A4:3 | C#4:3 | D4:3 | E4:3 | F4:3 | A4:3 | Bb4:3 | A4:3 | F4:3 | E4:3 | A3:3 | D4:3 | E4:3 | F4:3 | G4:3 | G4:3 | E4:3 | C#4:3'
THREE_LIGHT = 'A4:1 D5:1 A5:1 | F5:2 D5:1 | E5:1 G5:1 C6:1 | A5:3 | Bb5:2 G5:1 | A5:2 F5:1 | E5:1 A5:1 G5:1 | E5:3 | A4:1 D5:1 A5:1 | Bb5:2 F5:1 | G5:1 C6:1 G5:1 | Bb5:3 | D6:2 Bb5:1 | G5:2 Bb5:1 | A5:3 | C#6:2 A5:1 | F5:2 Bb5:1 | G5:2 C6:1 | A5:2 D6:1 | C6:3 | D6:2 Bb5:1 | C#6:2 A5:1 | D6:2 Bb5:1 | A5:3 | A5:3 | D6:3 | E6:3 | F6:3 | D6:2 Bb5:1 | Bb5:2 G5:1 | A5:2 E5:1 | C#6:3'


def bars(section, n):
    return at[section] + (n - 1) * BAR


def clock():
    c = at['calm']
    return Clock(sorted(tempo[:-1] + [(c + 6, 68), (c + 9, 60), (END, 52)]), END, lead=.5)


def compose():
    s = Stage(clock(), END, tail=6, seed=53)
    parts = (('one', ONE), ('two', TWO), ('three', THREE))
    flat = lambda names, start: [(start + i * BAR, c) for i, c in enumerate(names)]
    low = lambda c: V[c][0] - (12 if V[c][0] > 41 else 0)

    # ---- three legs: root, fifth and third, one heavy foot after another
    a, h, pz = [], [], []
    for i, (b, c) in enumerate(flat(ONE, at['one'])):
        v = V[c]
        a += [(b, .7, low(c) + 12 * (low(c) < 36), .8), (b + 1, .6, v[1], .56), (b + 2, .6, v[2], .6), (b + 2.5, .4, v[1], .36)]
        pz += [(b, 1.6, low(c) + 12 * (low(c) < 36), .7)] + ([(b + o, .9, n, .5) for o in (1, 2) for n in v[2:4]] if i >= 16 else [])
        h += [(b + o, .45, v[j] + 12, x) for o, j, x in ((.5, 2, .3), (1, 3, .38), (1.5, 2, .28), (2, 4, .4), (2.5, 3, .3))]
    for i, (b, c) in enumerate(flat(TWO, at['two'])):
        v = V[c]
        pz += [(b, 1.6, low(c) + 12 * (low(c) < 36), .62), (b + 1, .8, v[1], .42), (b + 2, .8, v[2], .46)] + ([(b + 2.5, .5, v[1], .3)] if i % 2 else [])
        if i >= 16:
            a += [(b + .5 * k, .45, v[(0, 1, 2, 1, 2, 1)[k]], (.6, .38, .44, .4, .5, .42)[k] * (.7 + .04 * (i - 16))) for k in range(6)]
        h += [(b + .5 * k, .45, v[(2, 3, 4, 3, 4, 3)[k]] + 12, .26 + .05 * (k == 0)) for k in range(6)]
    for i, (b, c) in enumerate(flat(THREE, at['three'])):
        v = V[c]
        a += [(b + .5 * k, .42, (low(c) + 12 * (low(c) < 36)) if k == 0 else v[(0, 1, 2, 1, 2, 1)[k]], (.84, .5, .6, .54, .7, .54)[k]) for k in range(6)]
        h += [(b + .5 * k, .42, v[(2, 3, 4, 2, 3, 4)[k] if i % 2 == 0 else (4, 3, 2, 4, 3, 2)[k]] + 12, (.52, .34, .42, .5, .34, .42)[k]) for k in range(6)]
    for name, c in (('turn two', 'A'), ('turn three', 'A')):
        t = sorted({x + o for x in V[c][1:] for o in (0, 12)})
        up = t if name == 'turn three' else t[::-1]  # the lamps go out, falling; the fire rises
        a += [(at[name] + 3 + .5 * k, .45, up[k], .5 + .05 * k) for k in range(6)]
    s.pluck('short low', 'short strings', a, release=.12, loose=.005)
    s.pluck('short high', 'short strings', h, release=.12, loose=.006)
    s.pluck('pizz', 'pizzicato', pz, release=.2)

    bs = [(b, 2.4 if n == 'one' else 2.8, low(c)) for n, names in parts for b, c in flat(names, at[n])]
    bs += [(at['arrive'], 5.6, 38), (at['arrive'] + 6, 5.6, 34), (at['arrive'] + 12, 2.8, 33), (at['turn two'], 5.8, 33), (at['turn three'], 5.8, 33)]
    s.line('bass', 'basses', bs, Curve([(0, .6), (at['one'], .72), (at['two'], .46), (bars('two', 17), .56), (bars('two', 25), .74), (at['three'], .86), (bars('three', 33), .92)]), early=.05, shape=.06)

    # ---- the lamp's own voice
    voice = tune('A3:1 D4:1 E4:1 | F4:3 | A3:1 D4:1 E4:1 | F4:.8 r:2.2 | r:1 C#4:1 A3:1', at['arrive']) + tune(ONE_LOW, at['one']) + tune(TWO_LOW, at['two']) + tune(THREE_LOW, at['three'])
    voice += tune('C#4:1 A3:1 G3:1 | E3:3', at['turn two']) + tune('A3:1 C#4:1 E4:1 | G4:3', at['turn three'])
    s.line('lamp', 'trombones', [(b, d, n) for b, d, n in voice if not at['two'] <= b < bars('two', 17)],
           Curve([(0, .5), (12, .74), (at['one'], .7), (bars('one', 8), .74), (bars('one', 16), .7), (bars('two', 17), .56), (bars('two', 24), .74), (at['three'], .82), (bars('three', 16), .86), (bars('three', 17), .78), (bars('three', 32), .98)]), early=.03, shape=.12)
    s.line('lamp cellos', 'cellos quick', voice, Curve([(0, .55), (at['one'], .7), (at['two'], .5), (bars('two', 24), .72), (at['three'], .85), (bars('three', 32), .95)]), early=.05, shape=.12)
    # in the dark only a bassoon and a muted-sounding horn dare to speak, two notes at a time
    s.line('bassoon', 'bassoon', tune(ONE_ODD, bars('one', 17)) + [n for n in tune(TWO_LOW, at['two']) if n[0] < bars('two', 17)], Curve([(bars('one', 17), .72), (at['two'], .6), (bars('two', 17), .66)]), early=.03)
    s.line('low horn', 'horn', [(bars('two', n), 2.8, p) for n, p in ((2, 57), (4, 58), (6, 58), (8, 57), (10, 58), (12, 58), (14, 58), (16, 57))], Curve([(at['two'], .3), (bars('two', 16), .46)]), early=.04)

    # ---- what is held underneath. Where the tune leans on a neighbour, the chord leaves it room
    bare = {'Dm': chord('D A D'), 'Dm/F': chord('D A D'), 'Gm6': chord('G Bb D'), 'Eb': chord('Bb Eb G'), 'Gm': chord('G D')}
    for n, names in parts:
        for i, l in enumerate(pad([(bare.get(c, V[c]), 1) for c in names], at[n], [(50, 58), (55, 65), (62, 70)], bar=3)):
            s.line(f'held{i}', 'cellos' if i < 1 else 'violins', l, Curve([(at['one'], .4), (bars('one', 24), .5), (at['two'], .26), (bars('two', 16), .4), (bars('two', 24), .6), (at['three'], .56), (bars('three', 17), .5), (bars('three', 32), .82)]), early=.09, shape=.1)

    # ---- over: the light. It comes and goes with the lamps, so nothing below depends on it
    light = tune(ONE_LIGHT, at['one']) + tune(TWO_LIGHT, at['two']) + tune(THREE_LIGHT, at['three'])
    glow = Curve([(at['one'], .56), (bars('one', 13), .7), (bars('one', 24), .62), (at['two'], .62), (bars('two', 6), .8), (bars('two', 14), .92), (bars('two', 24), .74), (at['three'], .78), (bars('three', 12), .88), (bars('three', 28), 1), (bars('three', 32), .92)])
    s.line('light', 'violins quick', light, glow, early=.05)
    s.line('light flute', 'flute', [n for n in light if at['two'] <= n[0] < at['turn three']], glow, early=.02)
    s.line('light horns', 'horns', [(b, d, n - 12) for b, d, n in tune(TWO_LIGHT, at['two']) + tune(THREE_LIGHT, at['three'])], Curve([(at['two'], .5), (bars('two', 14), .74), (at['three'], .7), (bars('three', 28), .92)]), early=.03)
    s.line('light trumpets', 'trumpets', [(bars('three', 25) + 3 * k, 2.8, n) for k, n in enumerate((69, 74, 76, 77, 79, 79, 76, 73))], Curve([(bars('three', 25), .7), (bars('three', 29), .92), (bars('three', 33), .8)]), early=.02)
    hp = [(b + .5 * k, 1.4, V[c][j] + 12, .4 if k == 0 else .3) for n, names in parts[:2] for b, c in flat(names, at[n]) for k, j in enumerate((1, 2, 3, 4, 3, 2))]
    s.pluck('light harp', 'harp', hp, release=.5)
    s.soundfont('light celesta', 8, [(b + o, 1.2, V[c][j] + 24, .34) for n, names in parts[:2] for i, (b, c) in enumerate(flat(names, at[n])) if i % 2 for o, j in ((1, 2), (2, 3))])

    # ---- feet, hood and drums
    big, soft, snare, gold, tp, pn = [], [], [], [], [], []
    kettle = lambda c: V[c][0] - (12 if V[c][0] > 53 else 0) + (12 if V[c][0] < 41 else 0)
    for i, (b, c) in enumerate(flat(ONE, at['one'])):
        big += [(b, 'boom', .9)]
        soft += [(b + 1, 'thud', .55), (b + 2, 'thud', .62)]
        tp += [(b, 1.2, kettle(c), .66)] + ([(b + 2, .9, kettle(c), .4)] if i % 2 else [])
        if i + 1 in SNUFFED['one']:  # the hood
            big += [(b + 1, 'boom', 1.05)]
            pn += [(b + 1, 2, low(c), .66), (b + 1.01, 2, max(24, low(c) - 12), .54)]
            tp += [(b + 1, 1.8, kettle(c), .9)]
        if i >= 16:
            snare += [(b + o, 'snare', x) for o, x in ((1, .2), (2, .24), (2.5, .16))]
    for i, (b, c) in enumerate(flat(TWO, at['two'])):
        soft += [(b, 'thud', .66), (b + 2, 'thud', .36)]
        snare += [(b + o, 'wood', x) for o, x in ((0, .3), (1, .2), (2, .24))] if i < 16 else [(b + .5 * k, 'snare', (.2 if k in (2, 4) else .12) + .012 * (i - 16)) for k in range(6)]
        tp += [(b, 2, kettle(c), .34 + (.03 * (i - 15) if i >= 16 else 0))]
        big += [(b, 'boom', .4 + .06 * (i - 16))] if i >= 16 else []
    for i, (b, c) in enumerate(flat(THREE, at['three'])):
        big += [(b, 'boom', 1)] + ([(b + 1.5, 'boom', .66)] if i % 2 else [(b + 2, 'boom', .6)])
        tp += [(b, 1.2, kettle(c), .8), (b + (1.5 if i % 2 else 2), .8, kettle(c), .58)]
        snare += [(b + .5 * k, 'snare', (.44 if k in (2, 4) else .24)) for k in range(6)]
    for name in ('turn two', 'turn three'):
        big += [(at[name], 'boom', 1.05), (at[name] + 3, 'boom', .7), (at[name] + 4, 'boom', .6), (at[name] + 5, 'boom', .74)]
        tp += [(at[name], 2.8, 45, .85)] + [(at[name] + 3 + k, .9, 45, .5 + .1 * k) for k in range(3)]
    pn += [(at['turn two'], 4, 33, .66), (at['turn two'] + .01, 4, 28, .5)]
    gold += [(at['turn three'], 'crash', .6), (at['turn three'] + 6, 'swell', .7), (at['three'], 'crash', .7), (bars('three', 17), 'crash', .5), (bars('three', 25), 'swell', .6), (bars('three', 25), 'crash', .7), (at['one'], 'crash', .4), (at['one'], 'swell', .5)]
    big += [(at['arrive'] + o, 'boom', v) for o, v in ((0, .7), (3, .6), (6, .75), (9, .95), (10, 1.05), (12, .6), (13, .66), (14, .74))]
    tp += [(at['arrive'], 3, 50, .5), (at['arrive'] + 10, 2, 50, .9), (at['arrive'] + 12, .9, 45, .5), (at['arrive'] + 13, .9, 45, .56), (at['arrive'] + 14, .9, 45, .64)]
    pn += [(at['arrive'] + 10, 2, 38, .66), (at['arrive'] + 10.01, 2, 26, .54)]
    s.drum('drums', big); s.drum('feet', soft); s.drum('snare', snare); s.drum('cymbals', gold)
    s.pluck('timpani', 'timpani', tp, release=.3)
    s.pluck('hood', 'piano', pn, release=.5)

    # ---- its light goes out: the tune once more, without its last note
    # (it kneels and the ending begins some 8 to 13 seconds after the last blow, so the three notes come early)
    c = at['calm']
    for i, l in enumerate(pad([(chord(x), 1) for x in ('Bb D F', 'G Bb D')], c, [(50, 58), (55, 65), (62, 69)], bar=3)):
        s.line(f'last{i}', 'cellos' if i < 1 else 'violins', l, Curve([(c, .42), (c + 3, .4), (c + 6, .14)]), early=.12, shape=.1)
    s.line('last fifth', 'cellos', [(c + 6, 7, 50)], Curve([(c + 6, .22), (c + 9, .3), (c + 13, .03)]), early=.12)
    s.line('last fifth', 'violins', [(c + 6, 7, 57)], Curve([(c + 6, .2), (c + 9, .28), (c + 13, .03)]), early=.12)
    s.line('last tune', 'violins', tune('F5:1 D5:1 C5:1 | Bb4:2 A4:1', c), Curve([(c, .5), (c + 3, .5), (c + 6, .22)]), early=.1)
    s.line('last flame', 'clarinet', tune('A4:1 D5:1 E5:3.6', c + 6, bar=5.6), Curve([(c + 6, .42), (c + 8, .52), (c + 11.6, .04)]), early=.03)
    s.line('last bass', 'basses', [(c, 3, 34), (c + 3, 3, 31), (c + 6, 6, 38)], Curve([(c, .4), (c + 4, .34), (c + 12, .04)]), early=.1)
    s.pluck('last harp', 'harp', [(c + .16 * k, 3, n, .34 - .01 * k) for k, n in enumerate(chord('Bb2 F3 Bb3 D4 F4'))] + [(c + 8, 5, 76, .26)], release=1)
    return s.perform()


LAYERS = {'': lambda k: not k.startswith('light'), '_over': lambda k: k.startswith('light')}

soft_top = lambda x: lowpass(bell(highpass(x, 180), 2800, -2, .8), 9000, 2)
bows = lambda x: lowpass(bell(highpass(x, 60), 320, -2, .9), 9000)
warm = lambda x: lowpass(bell(highpass(x, 70), 250, -1.5, .8), 6000, 2)
DESK = {
    'short low': dict(pan=.24, width=.8, send=-14, eq=bows), 'short high': dict(pan=-.26, width=.9, send=-13, eq=lambda x: highpass(bows(x), 150)), 'pizz': dict(pan=.14, width=.6, send=-12, eq=lambda x: highpass(x, 50)),
    'bass': dict(pan=.1, width=.5, send=-15, eq=lambda x: lowpass(highpass(x, 35), 1800)), 'lamp': dict(pan=.28, width=.8, send=-9, eq=lambda x: lowpass(bell(highpass(x, 70), 300, -2, .8), 7000)), 'lamp cellos': dict(pan=.2, width=.9, send=-11, eq=warm),
    'bassoon': dict(pan=.12, send=-9, eq=lambda x: lowpass(highpass(x, 90), 6000)), 'low horn': dict(pan=-.3, send=-7, eq=lambda x: lowpass(highpass(x, 90), 2500)),
    'held0': dict(pan=.2, send=-9, eq=warm), 'held1': dict(pan=-.1, width=1.1, send=-9, eq=soft_top), 'held2': dict(pan=-.28, width=1.1, send=-9, eq=soft_top),
    'light': dict(pan=-.18, width=.9, send=-8, eq=soft_top), 'light flute': dict(pan=.16, send=-8, eq=lambda x: lowpass(highpass(x, 200), 8000)), 'light horns': dict(pan=-.32, width=.9, send=-8, eq=lambda x: lowpass(highpass(x, 95), 6000)),
    'light trumpets': dict(pan=.22, width=.8, send=-8, eq=lambda x: lowpass(bell(highpass(x, 180), 3000, -3, .8), 7000)), 'light harp': dict(pan=.36, width=.6, send=-9, eq=lambda x: highpass(x, 100)), 'light celesta': dict(pan=-.42, width=.7, send=-7, eq=lambda x: highpass(x, 300)),
    'drums': dict(pan=.04, width=.9, send=-9, eq=lambda x: bell(highpass(x, 36), 220, -3, .9)), 'feet': dict(pan=-.1, width=.7, send=-10, eq=lambda x: highpass(x, 40)), 'snare': dict(pan=-.12, width=.7, send=-9, eq=lambda x: lowpass(highpass(x, 160), 6000)),
    'cymbals': dict(width=1.1, send=-9, eq=lambda x: lowpass(highpass(x, 300), 8000)), 'timpani': dict(pan=.18, width=.7, send=-9, eq=lambda x: highpass(x, 45)), 'hood': dict(width=.7, send=-8, eq=lambda x: lowpass(highpass(x, 34), 4000)),
    'last0': dict(pan=.2, send=-8, eq=warm), 'last1': dict(pan=-.1, width=1.1, send=-8, eq=soft_top), 'last2': dict(pan=-.28, width=1.1, send=-8, eq=soft_top), 'last fifth': dict(pan=.05, send=-7, eq=warm),
    'last tune': dict(pan=-.14, width=.9, send=-7, eq=soft_top), 'last flame': dict(send=-7, eq=lambda x: highpass(x, 160)), 'last bass': dict(pan=.1, width=.5, send=-14, eq=lambda x: lowpass(highpass(x, 35), 1400)), 'last harp': dict(pan=.34, width=.6, send=-8, eq=lambda x: highpass(x, 80)),
}
BALANCE = {'short low': -28, 'short high': -33, 'pizz': -30, 'bass': -29, 'lamp': -22.5, 'lamp cellos': -26, 'bassoon': -26, 'low horn': -33, 'held0': -34, 'held1': -34, 'held2': -34,
           'light': -22.5, 'light flute': -29, 'light horns': -26, 'light trumpets': -26, 'light harp': -31, 'light celesta': -35, 'drums': -25.5, 'feet': -31, 'snare': -35, 'cymbals': -35, 'timpani': -28, 'hood': -28,
           'last0': -30, 'last1': -30, 'last2': -30, 'last fifth': -31, 'last tune': -24, 'last flame': -25, 'last bass': -31, 'last harp': -29}
RIDE = [(k, 1.5 if k == 'two' else 0) for k in at]
