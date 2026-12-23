"""Sparks on the Road: the fight theme. D minor, a gallop in 6/8.

It is Amber Road's waltz at a run. The horns keep the walking theme at its own breadth, one bar for one bar, while the strings
beneath them hurry the same long-short rhythm. The game switches between two layers that line up note for note:
`under` is complete by itself for a small scuffle, and `over` adds brass, violins and drums when the fight is thick.

  intro 4 | loop: theme, horns 16 | second theme, violins 16 | bridge 12 | theme, all 16 | link 8 | ending 7
"""
from engine import Clock, Curve, Stage, bell, highpass, lowpass, shelf
from notation import chord, pad, tune

BAR = 6  # beats are eighth notes
V = {k: chord(v) for k, v in {
    'Dm': 'D2 A2 D3 F3 A3', 'Dm/C': 'C2 A2 D3 F3 A3', 'Dm/F': 'F2 A2 D3 F3 A3', 'Dm/A': 'A2 D3 F3 A3 D4', 'C': 'C2 G2 C3 E3 G3', 'C/E': 'E2 G2 C3 E3 G3',
    'Bb': 'Bb2 D3 F3 Bb3 D4', 'Gm': 'G2 D3 G3 Bb3 D4', 'Gm7': 'G2 D3 F3 Bb3 D4', 'A': 'A2 E3 A3 C#4 E4', 'A7': 'A2 E3 G3 C#4 E4', 'Asus': 'A2 E3 A3 D4 E4',
    'F': 'F2 C3 F3 A3 C4', 'F/A': 'A2 C3 F3 A3 C4', 'Am': 'A2 E3 A3 C4 E4', 'Eb': 'Eb2 Bb2 Eb3 G3 Bb3', 'D': 'D2 A2 D3 F#3 A3'}.items()}

THEME = 'Dm C Bb Gm Dm/F C/E Asus A Dm C F Bb Gm7 Asus Dm Dm/C'.split()
SECOND = 'Bb C Am Dm Gm Eb Dm/A A Bb C F/A Bb Gm C Asus A'.split()
BRIDGE = 'Bb Bb C C Gm Gm Am Am Bb C Asus A7'.split()
AGAIN = THEME[:14] + ['Dm', 'Dm']
LINK = 'Dm Dm/C Bb Gm Dm C Bb A'.split()
INTRO = 'Dm Dm Bb A'.split()
ENDING = 'Bb C D D D D D'.split()

at = {'intro': 0}
_b = 4 * BAR + 5 * BAR  # silent bars between the cues let each one ring out by itself
for name, n in (('a1', 16), ('b1', 16), ('bridge', 12), ('a2', 16), ('link', 8)):
    at[name] = _b
    _b += n * BAR
LOOP_END = _b
at['ending'] = _b + 5 * BAR
END = at['ending'] + 7 * BAR
CUES = {'intro': (at['intro'], 4 * BAR), 'loop': (at['a1'], LOOP_END), 'ending': (at['ending'], END)}
LOOPS = {'loop': 2 * BAR}  # how often a fight may leave the loop
LUFS = {'intro': -19.5, 'loop': -18.5, 'ending': -20}
CLASH = 2.5

M1 = '''A4:4 D5:2 | E5:4 F5:2 | F5:2 E5:2 D5:2 | Bb4:6 | A4:4 D5:2 | G5:4 F5:2 | E5:4 D5:2 | C#5:6
      | A4:4 D5:2 | E5:4 G5:2 | A5:4 F5:2 | D5:4 Bb4:2 | F5:2 E5:2 D5:2 | E5:4 A4:2 | D5:6 | ~:4 r:2'''
M2 = '''D5:3 E5:1 F5:2 | E5:4 C5:2 | C5:3 D5:1 E5:2 | D5:6 | Bb4:3 C5:1 D5:2 | D5:4 Bb4:2 | A4:4 F5:2 | E5:6
      | D5:3 E5:1 F5:2 | G5:4 E5:2 | F5:3 G5:1 A5:2 | Bb5:4 F5:2 | G5:3 F5:1 D5:2 | E5:4 G5:2 | A5:6 | ~:3 G5:1 E5:2'''
CALL = 'F4:4 Bb4:2 | C5:6 | G4:4 C5:2 | D5:6'
ANSWER = 'D5:4 F5:2 | A5:4 G5:2 | E5:4 C5:2 | E5:6 | F5:4 Bb5:2 | C6:4 G5:2 | A5:6 | G5:2 E5:2 C#5:2'
HORN2 = '''F3:6 | G3:6 | F3:6 | G3:4 Bb3:2 | A3:6 | C4:4 Bb3:2 | A3:6 | ~:3 G3:3
      | F3:6 | G3:6 | C4:6 | Bb3:6 | Bb3:6 | A3:3 G3:3 | F3:6 | ~:4 r:2'''


def bars(section, n):
    return at[section] + (n - 1) * BAR


def clock():
    e = at['ending']
    return Clock([(0, 372), (e, 372), (e + 9, 350), (e + 14, 270), (e + 20, 250), (e + 30, 215), (END, 180)], END, lead=.5)


def compose():
    s = Stage(clock(), END, tail=6, seed=23)
    song = [(at['intro'], INTRO)] + [(at[k], c) for k, c in (('a1', THEME), ('b1', SECOND), ('bridge', BRIDGE), ('a2', AGAIN), ('link', LINK))]

    # ---- the gallop: short bows. Low strings carry the chord, the next desk hurries the tune's long-short step above it
    low, high = [], []
    patterns = ([0, 2, 1, 3, 2, 1], [0, 1, 2, 3, 1, 2])
    accent = (1, .62, .72, .92, .62, .74)
    for start, names in song:
        for i, c in enumerate(names):
            v, b = V[c], start + i * BAR
            build = .55 + .12 * i if start == 0 else 1
            for k, j in enumerate(patterns[i % 2]):
                low.append((b + k, .9, v[j], .64 * accent[k] * build))
            if start == 0 and i < 2:
                continue
            up = [n + 12 for n in v[2:5]]
            cell = ((0, up[0], .9), (1, up[0], .5), (2, up[1], .7), (3, up[2], .9), (4, up[2], .5), (5, up[1], .7)) if i % 2 == 0 else \
                   ((0, up[2], .9), (1, up[1], .55), (2, up[2], .7), (3, up[1], .9), (4, up[0], .55), (5, up[1], .7))
            high += [(b + o, .9, n, .50 * x * build) for o, n, x in cell]
            if i % 4 == 3:  # a skip into the next phrase
                high += [(b + 5.5, .5, up[2], .34 * build)]
    s.pluck('spic low', 'short strings', low, release=.12, loose=.005)
    s.pluck('spic high', 'short strings', high, release=.12, loose=.006)
    # plucked basses mark the two big beats
    pz = [(st + i * BAR + o, 2.4, V[c][0] if o == 0 else V[c][1], v) for st, names in song for i, c in enumerate(names) for o, v in ((0, .8), (3, .55))]
    s.pluck('pizz', 'pizzicato', pz, release=.2)

    def roots(names, start, dyn):
        out = []
        for i, c in enumerate(names):
            r = V[c][0] - 12
            r += 12 if r < 28 else 0
            out += [(start + i * BAR, 2.6, r), (start + i * BAR + 3, 2.6, r)]
        s.line('bass', 'basses', out, dyn, early=.04, shape=.05)
    for start, names in song:
        roots(names, start, Curve([(0, .45), (24, .8), (at['a1'], .62), (at['b1'], .6), (at['bridge'], .55), (bars('bridge', 12), .8), (at['a2'], .85), (at['link'], .6)]))

    held = {'Dm/C': chord('C D F A'), 'Asus': chord('A D E'), 'A7': chord('A C# E G'), 'Gm7': chord('G Bb D F')}
    # ---- quiet pads so the gallop has air around it
    beds = Curve([(at['a1'], .30), (bars('a1', 11), .46), (at['b1'], .42), (bars('b1', 12), .58), (at['bridge'], .40), (bars('bridge', 12), .66), (at['a2'], .60), (bars('a2', 14), .62), (at['link'], .32), (LOOP_END, .30)])
    for start, names in song[1:]:
        for i, l in enumerate(pad([(held.get(n, V[n]), 1) for n in names], start, [(50, 58), (55, 65), (62, 70)], bar=BAR)):
            s.line(f'pad{i}', 'cellos' if i < 1 else 'violins', l, beds, early=.08, shape=.08)

    # ---- under: the tune carried lightly, so a small fight is still a piece of music
    s.line('solo horn', 'horn', tune(M1, at['a1'], -12, BAR), Curve([(at['a1'], .48), (bars('a1', 6), .6), (bars('a1', 8), .5), (bars('a1', 11), .68), (bars('a1', 16), .4)]), early=.03)
    s.line('solo horn', 'horn', tune(CALL, at['bridge'], 0, BAR), Curve([(at['bridge'], .56), (bars('bridge', 4), .64)]), early=.03)
    s.line('solo horn', 'horn', tune(M1, at['a2'], -12, BAR), Curve([(at['a2'], .6), (bars('a2', 11), .72), (bars('a2', 16), .4)]), early=.03)
    s.line('clarinet', 'clarinet', tune(M2, at['b1'], 0, BAR), Curve([(at['b1'], .5), (bars('b1', 6), .6), (bars('b1', 8), .5), (bars('b1', 12), .74), (bars('b1', 16), .6)]), early=.02)
    s.line('clarinet', 'clarinet', tune(ANSWER, bars('bridge', 5), 0, BAR), Curve([(bars('bridge', 5), .5), (bars('bridge', 10), .72), (bars('bridge', 12), .7)]), early=.02)
    s.line('cello', 'cellos quick', tune('''D3:6 | E3:4 C3:2 | E3:6 | F3:4 A3:2 | G3:6 | G3:4 Bb3:2 | A3:6 | ~:3 G3:1 E3:2 | F3:6 | G3:4 C4:2 | A3:6 | Bb3:4 D4:2 | Bb3:6 | G3:4 C4:2 | D4:6 | C#4:6''', at['b1'], 0, BAR),
           Curve([(at['b1'], .5), (bars('b1', 12), .66), (bars('b1', 16), .6)]), early=.05)
    # the first three notes passed between friends while the drums walk
    s.line('solo horn', 'horn', tune('A3:2 D4:1 E4:3 | r:6 | r:6 | r:6 | A3:2 D4:1 E4:3 | G4:6 | r:6 | r:6', at['link'], 0, BAR), Curve(.55), early=.03)
    s.line('clarinet', 'clarinet', tune('r:6 | r:6 | F4:2 Bb4:1 C5:3 | D5:6 | r:6 | r:6 | F5:2 E5:1 D5:3 | C#5:6', at['link'], 0, BAR), Curve(.55), early=.02)

    # ---- over: the same tune with its coat off
    strong = Curve([(0, .6), (at['a1'], .68), (bars('a1', 6), .8), (bars('a1', 8), .7), (bars('a1', 11), .9), (bars('a1', 16), .6), (at['bridge'], .74), (bars('bridge', 4), .84),
                    (at['a2'], .84), (bars('a2', 6), .92), (bars('a2', 8), .84), (bars('a2', 11), 1.0), (bars('a2', 14), .92), (bars('a2', 16), .6)])
    s.line('horns', 'horns', tune(M1, at['a1'], -12, BAR), strong, early=.03)
    s.line('horns', 'horns', tune(CALL, at['bridge'], 0, BAR), strong, early=.03)
    s.line('trumpets', 'trumpets', tune('r:6 | r:6 | ' + CALL.split('|')[2] + '|' + CALL.split('|')[3], at['bridge'], 0, BAR), Curve([(bars('bridge', 3), .6), (bars('bridge', 5), .75)]), early=.02)
    s.line('horns', 'horns', tune('D4:6 | F4:4 D4:2 | C4:6 | E4:6 | D4:4 F4:2 | G4:4 E4:2 | D4:6 | E4:4 r:2', bars('bridge', 5), 0, BAR), Curve([(bars('bridge', 5), .55), (bars('bridge', 11), .82), (bars('bridge', 13), .8)]), early=.03)
    s.line('horns', 'horns', tune(HORN2, at['a2'], 0, BAR), strong, early=.03)
    s.line('trumpets', 'trumpets', tune(M1, at['a2'], 0, BAR), Curve([(at['a2'], .66), (bars('a2', 8), .6), (bars('a2', 11), .82), (bars('a2', 16), .5)]), early=.02)
    # an answer from the violins wherever the horns hold a note
    replies = '''r:6 | r:6 | r:6 | r:3 D5:1 E5:1 F5:1 | A5:4 r:2 | r:6 | r:6 | r:3 A4:1 C#5:1 E5:1 | F5:4 r:2 | r:6 | r:6 | r:6 | r:6 | r:6 | A4:2 D5:1 E5:2 F5:1 | A5:3 F5:1 E5:1 C5:1'''
    lead = tune(replies, at['a1'], 0, BAR) + tune(M2, at['b1'], 0, BAR) + tune(ANSWER, bars('bridge', 5), 0, BAR)
    lead += tune(M1, at['a2'], 12, BAR)
    vl = Curve([(at['a1'], .62), (at['b1'], .68), (bars('b1', 6), .78), (bars('b1', 8), .68), (bars('b1', 12), .95), (bars('b1', 16), .8), (bars('bridge', 5), .62), (bars('bridge', 10), .92),
                (at['a2'], .84), (bars('a2', 11), 1.0), (bars('a2', 16), .5)])
    s.line('violins', 'violins quick', lead, vl, early=.05)
    s.line('violins edge', 'violins edge', lead, vl, early=.03)
    # trombones and tuba: chords in the gallop's rhythm
    tb = [[], [], []]
    for start, names, full in ((at['b1'], SECOND, False), (at['bridge'], BRIDGE, False), (at['a2'], AGAIN, True)):
        voices = pad([(held.get(n, V[n]), 1) for n in names], start, [(45, 53), (50, 58), (55, 62)], bar=BAR)
        for i, l in enumerate(voices):
            for b, d, n in l:
                for k in range(int(d // BAR)):
                    q = b + k * BAR
                    tb[i] += [(q, 2.5, n), (q + 3, 1.6, n), (q + 5, .9, n)] if full else [(q, 5, n)]
    for i in range(3):
        s.line('trombones', 'trombones', tb[i], Curve([(at['b1'], .42), (bars('b1', 12), .66), (at['bridge'], .5), (bars('bridge', 12), .84), (at['a2'], .82), (bars('a2', 11), .92), (bars('a2', 16), .6)]), early=.03, shape=.06)
    tu = [(at['a2'] + i * BAR + o, d, V[c][0] - (12 if V[c][0] > 40 else 0)) for i, c in enumerate(AGAIN) for o, d in ((0, 2.7), (3, 2.5))]
    s.line('tuba', 'tuba', tu, Curve([(at['a2'], .75), (bars('a2', 11), .85), (bars('a2', 16), .6)]), early=.03)

    # ---- drums
    skin, big, snare, gold = [], [], [], []
    for start, names in song:
        for i, c in enumerate(names):
            b, build = start + i * BAR, (.5 + .15 * i if start == 0 else 1)
            skin += [(b, 'thud', .62 * build), (b + 3, 'thud', .42 * build)] + ([(b + 5, 'thud', .30 * build)] if i % 2 else [])
            if start == 0:
                continue
            heavy = {at['a1']: .74, at['b1']: .66, at['bridge']: .7, at['a2']: 1.0, at['link']: .6}[start]
            big += [(b, 'boom', heavy)] + ([(b + 3, 'boom', .6 * heavy)] if i % 2 or heavy == 1 else [])
            if i % 4 == 3:
                big += [(b + 4, 'boom', .62 * heavy), (b + 5, 'boom', .74 * heavy)]
            r = {at['a1']: .30, at['b1']: .34, at['bridge']: .30 + .035 * i, at['a2']: .52, at['link']: .26}[start]
            snare += [(b + o, 'snare', r * v) for o, v in ((0, .7), (1, .4), (2, .62), (3, 1), (4, .42), (5, .66))]
            if i % 4 == 3:
                snare += [(b + 4.5, 'snare', r * .5), (b + 5.5, 'snare', r * .7)]
    for b, v in ((at['a1'], .55), (at['b1'], .55), (at['bridge'], .4), (at['a2'], .85), (bars('a2', 9), .7), (bars('bridge', 9), .5)):
        gold.append((b, 'crash', v))
    gold += [(b, 'swell', v) for b, v in ((at['b1'], .5), (at['a2'], .9), (bars('bridge', 9), .5))]
    s.drum('thuds', skin)
    s.drum('drums', big)
    s.drum('snare', snare + [(bars('bridge', 12) + 1, 'roll', .5)])
    s.drum('cymbals', gold)
    s.drum('intro cymbal', [(4 * BAR, 'swell', .7)])
    tp, tq = [], []
    for start, names in song:
        for i, c in enumerate(names):
            r = V[c][0] + (12 if V[c][0] < 41 else 0)
            tp += [(start + i * BAR, 2.5, r, .42 + (.06 * i if start == 0 else 0))]
            if start and i % 2:
                tq += [(start + i * BAR + 3, 1, r, .5), (start + i * BAR + 4, 1, r, .42), (start + i * BAR + 5, 1, r, .56)]
            elif start:
                tq += [(start + i * BAR, 2.5, r, .8 if start == at['a2'] else .6)]
    s.pluck('timpani', 'timpani', tp, release=.3)
    s.pluck('timpani more', 'timpani', tq, release=.3)

    # ---- intro: a low open fifth that fits whatever was playing, then the call
    s.line('low swell', 'cellos', [(0, 12, 38), (12, 6, 46), (18, 6, 45)], Curve([(0, .35), (12, .55), (23, .95)]), early=.02)
    s.line('low swell', 'cellos', [(0, 12, 45), (12, 6, 53), (18, 6, 52)], Curve([(0, .35), (12, .55), (23, .95)]), early=.02)
    s.pluck('intro roll', 'timpani roll', [(0, 11, 50, .32), (12, 6, 46, .4), (18, 5.5, 45, .62)], release=.3)
    s.line('call', 'horns', tune('r:6 | A3:2 D4:1 E4:3 | F4:4 D4:2 | C#4:2 E4:2 G4:2', 0, 0, BAR), Curve([(6, .55), (23, .95)]), early=.03)

    # ---- ending: B flat, C, and home to D major, where Amber Road is waiting
    e = at['ending']
    s.line('last violins', 'violins', tune('F5:4 Bb5:2 | C6:4 G5:2 | A4:2 D5:2 E5:2 | F#5:6 | ~:6 | ~:4 r:2 | r:6', e, 0, BAR), Curve([(e, .72), (e + 12, .7), (e + 18, .56), (e + 34, .12)]), early=.06)
    s.line('last horns', 'horns', tune('D4:4 F4:2 | E4:6 | F#4:6 | A4:6 | ~:6 | ~:3 r:3 | r:6', e, 0, BAR), Curve([(e, .66), (e + 12, .6), (e + 30, .12)]), early=.03)
    for i, l in enumerate(pad([(V[c], 1) for c in ENDING[:6]], e, [(46, 55), (54, 62), (60, 67)], bar=BAR)):
        s.line(f'last pad{i}', 'cellos' if i < 1 else 'violins', l, Curve([(e, .6), (e + 12, .5), (e + 35, .06)]), early=.06)
    s.line('last bass', 'basses', [(e, 6, 34), (e + 6, 6, 36), (e + 12, 21, 38)], Curve([(e, .7), (e + 12, .6), (e + 32, .08)]), early=.05)
    s.pluck('last timpani', 'timpani', [(e, 4, 46, .62), (e + 6, 4, 48, .55), (e + 12, 6, 50, .5)], release=.5)
    s.drum('last cymbal', [(e, 'boom', .6), (e + 12, 'swell', .5), (e + 12, 'boom', .4)])
    up = chord('D3 A3 D4 F#4 A4 D5 E5 F#5 A5 D6')
    s.pluck('last harp', 'harp', [(e + 12 + .55 * k, 9, n, .46 - .012 * k) for k, n in enumerate(up)], release=1.2)
    return s.perform()


OVER = ('horns', 'trumpets', 'violins', 'violins edge', 'trombones', 'tuba', 'drums', 'snare', 'cymbals', 'timpani more')
LAYERS = {'': lambda k: k not in OVER, '_over': lambda k: k in OVER}

soft_top = lambda x: lowpass(bell(highpass(x, 180), 2800, -1.5, .8), 10000, 2)
bows = lambda x: shelf(bell(highpass(x, 60), 320, -2, .9), 3500, 2, 'high')
DESK = {
    'spic low': dict(pan=.24, width=.8, send=-14, eq=bows),
    'spic high': dict(pan=-.26, width=.9, send=-13, eq=lambda x: highpass(bows(x), 150)),
    'pizz': dict(pan=.14, width=.6, send=-14, eq=lambda x: highpass(x, 50)),
    'bass': dict(pan=.10, width=.5, send=-16, eq=lambda x: lowpass(highpass(x, 35), 1800)),
    'pad0': dict(pan=.20, width=.9, send=-9, eq=lambda x: lowpass(highpass(x, 90), 5000, 2)),
    'pad1': dict(pan=-.10, width=1.1, send=-9, eq=soft_top), 'pad2': dict(pan=-.28, width=1.1, send=-9, eq=soft_top),
    'solo horn': dict(pan=-.30, width=.7, send=-8, eq=lambda x: lowpass(highpass(x, 100), 4500)),
    'horns': dict(pan=-.32, width=.9, send=-9, eq=lambda x: shelf(highpass(x, 95), 2200, 2, 'high')),
    'call': dict(pan=-.32, width=.9, send=-8, eq=lambda x: highpass(x, 95)),
    'clarinet': dict(pan=.14, send=-10, eq=lambda x: highpass(x, 160)),
    'cello': dict(pan=.26, width=.8, send=-11, eq=lambda x: bell(highpass(x, 70), 250, -1.5, .8)),
    'violins': dict(pan=-.18, width=.9, send=-10, eq=soft_top),
    'violins edge': dict(pan=-.10, width=1.2, send=-9, eq=lambda x: lowpass(highpass(x, 200), 11000)),
    'trumpets': dict(pan=.22, width=.8, send=-9, eq=lambda x: lowpass(bell(highpass(x, 180), 3000, -2, .8), 9000)),
    'trombones': dict(pan=.34, width=.7, send=-10, eq=lambda x: bell(highpass(x, 80), 300, -2, .8)),
    'tuba': dict(pan=.28, width=.5, send=-12, eq=lambda x: lowpass(highpass(x, 40), 2500)),
    'thuds': dict(pan=-.06, width=.7, send=-11, eq=lambda x: highpass(x, 40)),
    'drums': dict(pan=.04, width=.9, send=-9, eq=lambda x: bell(highpass(x, 36), 220, -3, .9)),
    'snare': dict(pan=-.12, width=.7, send=-10, eq=lambda x: lowpass(highpass(x, 160), 9000)),
    'cymbals': dict(width=1.1, send=-10, eq=lambda x: lowpass(highpass(x, 300), 11000)),
    'timpani': dict(pan=.18, width=.7, send=-10, eq=lambda x: highpass(x, 45)), 'timpani more': dict(pan=.18, width=.7, send=-10, eq=lambda x: highpass(x, 45)),
    'intro roll': dict(pan=.18, width=.7, send=-10, eq=lambda x: highpass(x, 45)), 'intro cymbal': dict(width=1.1, send=-10, eq=lambda x: lowpass(highpass(x, 300), 11000)),
    'low swell': dict(pan=.2, width=.9, send=-10, eq=lambda x: highpass(x, 45)),
    'last violins': dict(pan=-.18, width=.9, send=-8, eq=soft_top), 'last horns': dict(pan=-.32, width=.9, send=-7, eq=lambda x: highpass(x, 95)),
    'last pad0': dict(pan=.2, send=-8, eq=lambda x: highpass(x, 70)), 'last pad1': dict(pan=-.1, send=-8, eq=soft_top), 'last pad2': dict(pan=-.28, send=-8, eq=soft_top),
    'last bass': dict(pan=.1, width=.5, send=-14, eq=lambda x: lowpass(highpass(x, 35), 1400)), 'last timpani': dict(pan=.18, send=-9, eq=lambda x: highpass(x, 45)),
    'last cymbal': dict(send=-9, eq=lambda x: lowpass(highpass(x, 40), 10000)), 'last harp': dict(pan=.36, width=.6, send=-9, eq=lambda x: highpass(x, 80)),
}
BALANCE = {'spic low': -27, 'spic high': -29, 'pizz': -31, 'bass': -29, 'pad0': -35, 'pad1': -34, 'pad2': -34, 'solo horn': -24.5, 'clarinet': -25, 'cello': -30,
           'thuds': -31, 'timpani': -31, 'horns': -22, 'trumpets': -25.5, 'violins': -22.5, 'violins edge': -26, 'trombones': -28, 'tuba': -29,
           'drums': -26, 'snare': -32, 'cymbals': -33, 'timpani more': -29, 'intro roll': -29, 'intro cymbal': -31, 'low swell': -26, 'call': -23,
           'last violins': -23, 'last horns': -26, 'last pad0': -30, 'last pad1': -30, 'last pad2': -30, 'last bass': -29, 'last timpani': -29, 'last cymbal': -31, 'last harp': -28}
RIDE = [('intro', 0), ('a1', 0), ('b1', 0), ('bridge', 0), ('a2', .5), ('link', 2), ('ending', 0)]
