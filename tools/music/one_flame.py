"""One Flame: the ending. Written to picture, played once.

A tired walk in B minor. One flame climbs the tune's first four notes, A D E F sharp, and lights the lamp; then silence. Far
off, those same four notes come back one at a time, each from another lamp and another instrument. They gather, and Amber Road
comes home in D major.

Up to beat 46 one beat is one second, so beats can be read as moments in the scene:
  walk 0 | kneel 8 | flame 14 | dimming 18 | silence 23 | lights 28, 31.5, 33.5, 35.5 | gather 37 | eyes open 44 | theme 46
"""
from engine import Clock, Curve, Stage, bell, highpass, lowpass, shelf
from notation import chord, pad, tune

at = {'walk': 0, 'flame': 14, 'lights': 28, 'gather': 37, 'theme': 46}
END = 46 + 8 * 3
CUES = {'ending': (0, END)}
LOOPS = {}
LUFS = {'ending': -20}
RIDE = [('walk', 0), ('flame', 0), ('lights', 0), ('gather', 0), ('theme', 0)]
LAYERS = {'': lambda k: True}
BAR, CLASH = 3, 1

THEME = ['D3 A3 D4 F#4 A4', 'C#3 A3 C#4 E4 A4', 'B2 F#3 B3 D4 F#4', 'G2 D3 B3 D4 G4', 'F#2 D3 A3 D4 F#4', 'G2 D3 B3 D4 E4', 'A2 E3 A3 D4 E4', 'D3 A3 D4 F#4 A4']
T = at['theme']


def clock():
    return Clock([(0, 60), (45.5, 60), (46.5, 92), (T + 15, 92), (T + 19, 82), (T + 21, 72), (END, 60)], END, lead=.5)


def compose():
    s = Stage(clock(), END, tail=5.5, seed=77)
    # ---- the walk: slow steps, and a cello that has carried something a long way
    steps = [(b, 2.4, n, v) for b, n, v in ((0, 47, .34), (1.6, 54, .2), (3.2, 47, .3), (4.6, 43, .3), (6.2, 50, .18), (8, 40, .34), (8.05, 52, .24), (11, 42, .26), (11.05, 54, .2))]
    s.pluck('steps', 'piano', steps, ring=[3.2, 4.6, 8, 11, 14, 99])
    s.line('cello', 'cellos', [(.8, 2, 54), (2.8, 1, 49), (3.8, .8, 50), (4.6, 3, 47), (8, 1.6, 55), (9.6, 1.4, 52), (11, 1.4, 54), (12.4, 1.4, 49)],
           Curve([(0, .4), (3, .56), (7.5, .34), (9, .56), (12, .44), (14, .24)]), early=.08)
    for i, l in enumerate(pad([(chord('B F# B'), 1), (chord('G D B'), 1), (chord('E B G'), 1), (chord('F# C# F#'), 1)], 0, [(47, 55), (54, 62)], bar=3.6)):
        s.line(f'dusk{i}', 'cellos' if i < 1 else 'violins', [(b, d if b < 10 else 3, n) for b, d, n in l], Curve([(0, .16), (5, .34), (11, .3), (13.8, .08)]), early=.15, shape=.1)

    # ---- one flame: a single line, over the barest fifth
    s.line('flame', 'clarinet', [(14, 1, 69), (15, 1, 74), (16, 1, 76), (17, 3, 78), (20, 2, 74)], Curve([(14, .4), (17, .66), (18.5, .56), (20, .34), (22, .08)]), early=.03)
    s.line('flame fifth', 'cellos', [(14.6, 6.6, 50)], Curve([(14.6, .16), (17.5, .36), (21, .05)]), early=.1)
    s.line('flame fifth', 'violins', [(15.6, 5.4, 57)], Curve([(15.6, .12), (17.8, .34), (20.8, .05)]), early=.1)
    s.pluck('harp', 'harp', [(17 + .16 * k, 3, n, .3 - .015 * k) for k, n in enumerate(chord('D4 A4 D5 F#5'))], release=1)

    # ---- the lights: each strikes its note and keeps it burning
    s.pluck('harp', 'harp', [(28, 8, 69, .5), (28.02, 8, 57, .3)], release=1.5)
    s.pluck('bell', 'glock', [(28, 7, 81, .22), (35.5, 1.4, 90, .2)], release=.5)
    s.pluck('piano', 'piano', [(31.5, 5, 74, .42), (31.52, 5, 62, .28)], release=1)
    s.soundfont('celesta', 8, [(33.5, 3, 88, .5), (33.52, 3, 76, .4)])
    s.pluck('harp', 'harp', [(35.5, 1.4, 78, .42), (35.52, 1.4, 66, .28)], release=.4)
    s.line('light one', 'horn', [(28.4, 8.6, 57)], Curve([(28.4, .1), (31, .3), (37, .46)]), early=.05, shape=.05)
    s.line('light two', 'cellos', [(31.7, 5.3, 62)], Curve([(31.7, .14), (33.5, .4), (37, .5)]), early=.08, shape=.05)
    s.line('light three', 'clarinet', [(33.6, 3.4, 76)], Curve([(33.6, .14), (35, .36), (37, .46)]), early=.03, shape=.05)
    s.line('light four', 'flute', [(35.5, 1.5, 78)], Curve([(35.5, .3), (37, .6)]), early=.03, shape=.05)

    # ---- gathering: B flat, C, a long A, and the eyes open on D
    g = [(chord('Bb D F'), 37, 2), (chord('C E G'), 39, 2), (chord('A D E'), 41, 2), (chord('A C# E'), 43, 1), (chord('D F# A'), 44, 2)]
    rise = Curve([(37, .4), (41, .64), (43.9, .92), (44.2, 1), (46, .66)])
    prev = None
    lines = [[], [], []]
    for tones, b, d in g:
        got = pad([(tones, 1)], b, [(46, 57), (55, 65), (62, 71)], bar=d, start=prev)
        prev = [l[0][2] for l in got]
        for line, l in zip(lines, got):
            line += l
    for i, l in enumerate(lines):
        s.line(f'pad{i}', 'cellos' if i < 1 else 'violins', l, rise, early=.08, shape=.08)
    s.line('violins', 'violins', [(37, 1, 74), (38, 1, 77), (39, 1, 76), (40, 1, 79), (41, 1, 81), (42, 1, 86), (43, 1, 85), (44, 2, 86)], rise, early=.08)
    s.line('horns', 'horns', [(37, 1, 65), (38, 1, 70), (39, 1, 67), (40, 1, 72), (41, 1, 69), (42, 1, 74), (43, 1, 76), (44, 2, 78)], Curve([(37, .4), (41, .56), (44, .9), (46, .5)]), early=.04)
    s.line('bass', 'basses', [(37, 2, 34), (39, 2, 36), (41, 3, 33), (44, 2, 38)], rise, early=.06)
    s.pluck('timpani', 'timpani roll', [(41, 3, 45, .3), (42.4, 1.6, 45, .4)], release=.3)
    s.pluck('timpani', 'timpani', [(44, 2, 50, .7), (T, 3, 50, .4), (T + 21, 3, 50, .22)], release=.8)
    s.drum('cymbals', [(44, 'swell', .8), (44, 'crash', .35), (44, 'thud', .7)])
    run = [(37 + .25 * k, min(1.5, b + d - 37 - .25 * k), sorted({x + o for x in tones for o in (12, 24, 36)} & set(range(58, 92)))[k % 8 if k % 8 < 5 else 8 - k % 8], .3 + .012 * k)
           for tones, b, d in g[:4] for k in range(int((b - 37) * 4), int((b + d - 37) * 4))]
    s.pluck('harp', 'harp', run + [(44 + .04 * k, 3, n, .5) for k, n in enumerate(chord('D3 A3 D4 F#4 A4 D5 F#5'))], release=.3)

    # ---- Amber Road, home
    lead = Curve([(T, .84), (T + 6, .92), (T + 11, .74), (T + 15, .7), (T + 19, .5), (END, .08)])
    m = tune('A4:2 D5:1 | E5:2 F#5:1 | F#5:1.5 E5:.5 D5:1 | B4:3 | A4:2 D5:1 | F#5:1 E5:1 D5:1 | E5:2 A4:1 | D5:3', T)
    s.line('violins', 'violins', [(b, d, n + (12 if b < T + 12 else 0)) for b, d, n in m], lead, early=.09)
    s.line('low tune', 'cellos', [(b, d, n - 12) for b, d, n in m], Curve([(T, .6), (T + 12, .66), (END, .08)]), early=.09)
    s.line('horns', 'horns', tune('F#4:3 | E4:3 | D4:3 | D4:1 E4:1 G4:1 | F#4:3 | D4:3 | D4:3 | A3:3', T), Curve([(T, .5), (T + 10, .6), (T + 18, .4), (END, .05)]), early=.04)
    v = [chord(c) for c in THEME]
    names = [chord(c) for c in ('D F# A', 'C# E A', 'B D F#', 'G B D', 'F# A D', 'G B D', 'A D E', 'D F# A')]
    for i, l in enumerate(pad([(c, 1) for c in names], T, [(50, 58), (55, 66), (62, 70)])):
        s.line(f'pad{i}', 'cellos' if i < 1 else 'violins', l, Curve([(T, .58), (T + 11, .56), (T + 18, .34), (END, .04)]), early=.12, shape=.1)
    s.line('bass', 'basses', [(T + 3 * i, 3, c[0] - 12 if c[0] > 41 else c[0]) for i, c in enumerate(v)], Curve([(T, .62), (T + 11, .56), (T + 19, .3), (END, .05)]), early=.1)
    hp = [(T + 3 * i + .5 * k, 3 - .5 * k, c[j] + (12 if k else 0), .36 - .018 * i) for i, c in enumerate(v[:7]) for k, j in enumerate((0, 1, 2, 3, 4, 3))]
    hp += [(T + 21 + .2 * k, 7, n, .34 - .012 * k) for k, n in enumerate(chord('D3 A3 D4 F#4 A4 D5 F#5 A5'))]
    s.pluck('harp', 'harp', hp, release=.9)
    s.soundfont('celesta', 8, [(T + 22, 2, 90, .3), (T + 22.8, 3, 93, .26)])
    return s.perform()


soft_top = lambda x: lowpass(bell(highpass(x, 180), 2800, -1.5, .8), 10000, 2)
warm = lambda x: lowpass(bell(highpass(x, 70), 250, -1.5, .8), 6500, 2)
DESK = {
    'steps': dict(pan=.05, width=.8, send=-10, eq=lambda x: highpass(x, 40)), 'piano': dict(pan=.12, width=.8, send=-7, eq=lambda x: shelf(highpass(x, 60), 4000, 1.5, 'high')),
    'cello': dict(pan=.2, width=.8, send=-9, eq=warm), 'dusk0': dict(pan=.2, send=-8, eq=warm), 'dusk1': dict(pan=-.2, send=-8, eq=soft_top),
    'flame': dict(pan=0, send=-8, eq=lambda x: highpass(x, 160)), 'flame fifth': dict(pan=.05, send=-7, eq=warm),
    'harp': dict(pan=-.35, width=.6, send=-8, eq=lambda x: highpass(x, 80)), 'bell': dict(pan=-.35, send=-5, eq=lambda x: lowpass(highpass(x, 300), 2200, 2)), 'celesta': dict(pan=-.1, width=.7, send=-6, eq=lambda x: highpass(x, 300)),
    'light one': dict(pan=-.35, send=-6, eq=lambda x: lowpass(highpass(x, 100), 3500)), 'light two': dict(pan=.15, send=-8, eq=warm), 'light three': dict(pan=-.1, send=-7, eq=lambda x: highpass(x, 160)), 'light four': dict(pan=.38, send=-7, eq=lambda x: highpass(x, 200)),
    'violins': dict(pan=-.18, width=.9, send=-9, eq=soft_top), 'low tune': dict(pan=.24, width=.8, send=-10, eq=warm), 'horns': dict(pan=-.32, width=.9, send=-7, eq=lambda x: lowpass(highpass(x, 100), 6000)),
    'pad0': dict(pan=.2, send=-9, eq=warm), 'pad1': dict(pan=-.1, width=1.1, send=-9, eq=soft_top), 'pad2': dict(pan=-.28, width=1.1, send=-9, eq=soft_top),
    'bass': dict(pan=.12, width=.5, send=-15, eq=lambda x: lowpass(highpass(x, 35), 1400)), 'timpani': dict(pan=.18, send=-8, eq=lambda x: highpass(x, 45)), 'cymbals': dict(send=-9, eq=lambda x: lowpass(highpass(x, 40), 10000)),
}
BALANCE = {'steps': -29, 'piano': -28, 'cello': -26, 'dusk0': -34, 'dusk1': -34, 'flame': -26, 'flame fifth': -34, 'harp': -29, 'bell': -34, 'celesta': -33,
           'light one': -32, 'light two': -31, 'light three': -31, 'light four': -29, 'violins': -21.5, 'low tune': -27, 'horns': -26, 'pad0': -31, 'pad1': -31, 'pad2': -31, 'bass': -30, 'timpani': -29, 'cymbals': -31}
