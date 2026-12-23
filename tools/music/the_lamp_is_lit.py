"""The Lamp Is Lit: Hearthwick's great lamp, written second by second to its scene. One beat is one second.

Hope, then doubt, then one small answer. The light goes round the homes and the music asks a question; nobody answers, and there is
nothing at all. Then one lantern. The tune is only heard whole in the last picture.

If the film moves, change the seconds in MOMENTS and run `python3 tools/music/build.py the_lamp_is_lit`: everything follows.
"""
from engine import Clock, Curve, Stage
from notation import chord
from parts import BALANCE as LEVELS, DESK as BASE

MOMENTS = dict(
    wick=0.8,       # the hero sets the wick
    catch=7,        # the flame catches
    home=9,         # the first window lights
    loaf=10, kettle=11.3, foxes=13.2,  # the pictures in the mist
    hush=15.5,        # from here nothing at all
    lantern=21,     # one light, far away
    more=24,        # others behind it
    posy=32,        # she stops in the square and looks
    sit=34,       # people sit down, each at their own place
    corin=37.2,     # her father comes in
    duck=41,      # she holds it out
    hug=47.9,       # she runs the last step into his arms
    line=51.4,      # Nell speaks: only air under her
    wide=55,        # the last picture, and the tune
    end=60)
T = MOMENTS
at = {'hope': 0, 'lantern': T['lantern'], 'square': T['posy'], 'wide': T['wide']}
END = T['end'] + 2
CUES = {'relight': (0, T['end'])}
LOOPS, LUFS, LAYERS = {}, {'relight': -21}, {'': lambda k: True}
HUSH = [(T['hush'], T['lantern'])]  # build.py makes these seconds truly silent
RIDE = [(k, 0) for k in at]
BAR, CLASH = 4, 1


def clock():
    return Clock([(0, 60), (END, 60)], END, lead=.5)


def compose():
    s = Stage(clock(), END, tail=5, seed=91)
    t = T
    air = lambda names, a, b, dyn, name='pad', lo=('cellos', 'violins', 'violins'): [
        s.line(f'{name}{i}', lo[min(i, 2)], [(a, b - a, n)], dyn, early=.12, shape=.08) for i, n in enumerate(chord(names))]

    # ---- the wick: two notes of the call, and a held breath
    s.pluck('piano', 'piano', [(t['wick'], 4, 57, .34), (t['wick'] + 2.6, 4, 62, .36)], release=1)
    s.line('cello', 'cellos', [(t['wick'] + .4, t['catch'] - t['wick'] - .4, 50)], Curve([(0, .16), (t['catch'] - 1.5, .40), (t['catch'], .5)]), early=.1)

    # ---- it catches: the third note, and warmth all round it
    c, h = t['catch'], t['home']
    s.pluck('piano', 'piano', [(c, h - c, 76, .5), (c + .02, h - c, 64, .4), (c + .02, h - c, 50, .36)], release=.8)
    s.pluck('harp', 'harp', [(c + .07 * k, 2.4, n, .42) for k, n in enumerate(chord('D3 A3 D4 E4 F#4 A4 D5'))], release=.8)
    gone = t['hush'] - .9  # the strings let go here, so the hall has gone quiet by itself when the silence comes
    swell = Curve([(c - .3, .2), (c + 1, .62), (h + .5, .66), (t['kettle'], .6), (t['foxes'], .54), (gone, .2)])
    for a, b, names in ((c, h, 'D3 A3 F#4'), (h, t['loaf'], 'D3 B3 G4'), (t['loaf'], t['kettle'], 'F#3 A3 D4'), (t['kettle'], t['foxes'], 'G3 B3 D4'), (t['foxes'], gone, 'A3 D4 E4')):
        air(names, a, b, swell)
    s.line('bass', 'basses', [(c, h - c, 38), (h, t['loaf'] - h, 38), (t['loaf'], t['kettle'] - t['loaf'], 42), (t['kettle'], t['foxes'] - t['kettle'], 43), (t['foxes'], gone - t['foxes'], 45)], swell, early=.08)
    # one voice for each home, climbing and stopping on a question
    s.line('clarinet', 'clarinet', [(h, t['loaf'] - h, 74), (t['loaf'], t['kettle'] - t['loaf'], 78), (t['kettle'], t['foxes'] - t['kettle'], 79), (t['foxes'], gone - t['foxes'], 76)], Curve([(h, .44), (t['kettle'], .66), (gone, .36)]), early=.03)
    for m, notes in ((h, 'D4 G4 B4'), (t['loaf'], 'D4 F#4 A4'), (t['kettle'], 'D4 G4 B4'), (t['foxes'], 'A3 D4 G4')):
        s.soundfont('guitar', 24, [(m + .09 * k, min(1.3, gone - m), n, .5) for k, n in enumerate(chord(notes))])

    # ---- one light: a single voice, the call again, slowly. Then others, one at a time
    a, m, p = t['lantern'], t['more'], t['posy']
    s.line('far', 'clarinet', [(a, 1.5, 69), (a + 1.5, m - a - 1.5, 74), (m, 2, 76), (m + 2, 1.2, 74)], Curve([(a, .36), (m, .5), (m + 3.2, .3)]), early=.03)
    step = (p - m) / 4  # four chords while the line of lanterns grows
    grow = Curve([(m, .14), (m + 2 * step, .36), (p - .8, .56), (p, .5), (p + 1.2, .16)])
    for k, (names, low) in enumerate((('D3 A3 D4', 38), ('B3 D4 F#4', 47), ('G3 B3 D4', 43), ('A3 D4 E4', 45))):
        air(names, m + k * step, m + (k + 1) * step + (1.2 if k == 3 else 0), grow)
        if k:
            s.line('bass', 'basses', [(m + k * step, step, low - (12 if low > 45 else 0))], grow, early=.08)
    walk = [(m + .5 * k, 1.4, chord(('D4 A4 D5 A4', 'B3 F#4 D5 F#4', 'B3 G4 D5 G4', 'A3 E4 D5 E4')[min(3, int(.5 * k // step))])[k % 4], .22 + .012 * k) for k in range(int((p - m) * 2))]
    s.pluck('harp', 'harp', walk, release=.6)
    s.line('violins', 'violins', [(m + step, step, 69), (m + 2 * step, step, 74), (m + 3 * step, step, 76)], Curve([(m + step, .24), (p - .6, .56), (p, .4)]), early=.1)

    # ---- the square: she looks, and he isn't there. Chairs, quietly
    q, f, d = t['sit'], t['corin'], t['duck']
    each = (f - q) / 4
    s.pluck('piano', 'piano', [(q + k * each, each + 1, n, .30 - .01 * k) for k, n in enumerate((66, 62, 67, 64))] + [(q + .03, 2 * each, 47, .26), (q + 2 * each + .03, 2 * each, 43, .26)], release=.8)
    air('B3 D4', q, q + 2 * each, Curve([(q, .12), (f, .26)]))
    air('G3 B3', q + 2 * each, f, Curve([(q, .12), (f, .26)]))
    # ---- her father: the call, low, in one cello
    n = (d - f) / 4
    s.line('cello', 'cellos', [(f, n, 57), (f + n, n, 62), (f + 2 * n, 2 * n, 64)], Curve([(f, .44), (d - n, .64), (d, .5)]), early=.09)
    air('A3 C#4', f + 2 * n, d, Curve([(f, .14), (d, .3)]), 'pad', ('violins', 'violins'))
    # ---- the duck: she answers
    w, e = t['line'], t['hug']
    s.line('cello', 'cellos', [(d, e - d, 54)], Curve([(d, .5), (e, .34)]), early=.09)
    s.line('clarinet', 'clarinet', [(d + .3, 1.2, 78), (d + 1.5, 2.6, 74)], Curve([(d, .36), (d + 1, .5), (d + 4.1, .2)]), early=.03)
    s.pluck('piano', 'piano', [(d, 3, 62, .32), (d + .06, 3, 69, .28), (d + .12, 3, 74, .26)], release=1)
    air('B3 D4', d + 1.5, e, Curve([(d + 1.5, .08), (e, .28)]), 'pad', ('violins', 'violins'))
    # ---- in his arms: the call once more, father and daughter together, and it is allowed to arrive
    y = (w - e) / 4
    hold = Curve([(e - .1, .3), (e + 2 * y, .6), (w - .4, .34), (w, .16)])
    s.line('cello', 'cellos', [(e, y, 57), (e + y, y, 62), (e + 2 * y, 2 * y - .2, 66)], hold, early=.09)
    s.line('clarinet', 'clarinet', [(e + y, y, 74), (e + 2 * y, 2 * y - .2, 78)], Curve([(e + y, .3), (e + 2.5 * y, .46), (w, .14)]), early=.03)
    air('D3 A3', e, e + 2 * y, hold, 'pad', ('cellos', 'violins'))
    air('B2 F#3 D4', e + 2 * y, w - .4, hold)
    s.pluck('harp', 'harp', [(e + .5 * k, 1.6, n, .26) for k, n in enumerate(chord('D3 A3 D4 F#4 B3 D4 F#4'))], release=1)
    z = t['wide']
    air('D3 A3', w - .4, z, Curve([(w - .4, .10), (w + .6, .24), (z - .6, .24), (z, .4)]), 'pad', ('cellos', 'cellos'))

    # ---- the last picture: the tune, whole
    u = (t['end'] - z) / 6
    song = [(z, u, 69), (z + u, u, 74), (z + 2 * u, 1.5 * u, 76), (z + 3.5 * u, .5 * u, 78), (z + 4 * u, 2 * u + 1.2, 81)]
    full = Curve([(z, .66), (z + 4 * u, .9), (t['end'], .6), (t['end'] + 1.2, .1)])
    s.line('violins', 'violins', song, full, early=.1)
    s.line('horn', 'horn', [(b, x, k - 12) for b, x, k in song], Curve([(z, .5), (z + 4 * u, .74), (t['end'] + 1.2, .1)]), early=.04)
    for names, i, j, low in (('D3 A3 F#4', 0, 2, 38), ('A3 C#4 E4', 2, 4, 37), ('D3 A3 F#4', 4, 7.6, 38)):
        air(names, z + i * u, z + j * u, full)
        s.line('bass', 'basses', [(z + i * u, (j - i) * u, low)], full, early=.08)
    s.pluck('harp', 'harp', [(z + .5 * u * k, 1.6, n, .36 + .01 * k) for k, n in enumerate(chord('D3 A3 D4 F#4 A3 C#4 E4 A4'))] + [(z + 4 * u + .08 * k, 3.4, n, .42) for k, n in enumerate(chord('D3 A3 D4 F#4 A4 D5 F#5'))], release=1.2)
    return s.perform()


DESK = {**BASE, 'far': dict(BASE['clarinet'], pan=-.3, send=-3)}
BALANCE = {**LEVELS, 'far': -29, 'piano': -26, 'cello': -27, 'guitar': -30, 'clarinet': -27, 'violins': -25, 'horn': -29, 'pad0': -31, 'pad1': -31, 'pad2': -31}
