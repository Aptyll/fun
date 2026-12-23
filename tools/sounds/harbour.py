"""The Harbourmaster, boss of Golden Reach: a wheezing concertina, knocks on ship's timber, and ropes plucked like the strings of a guitar.

No motor (the Gatewarden's), no copper or horn (the Snuffer's), no music box (the Galewing's). What it does is heard in what its ropes do: they wind up, go tight, let go.
Kept dark and round like the enemies in foes.py, because Noah found the first sounds sharp and like static: wind is a breathing chord here, never a hiss.
A warning grows until its blow lands, so its length is that of the move's `BLOW` in src/boss/harbour/poses.ts. src/boss/sounds.ts plays them.
"""
import numpy as np

from foes import A3, D4, E4, FS4, G4, grow, hush, quicken, slow, sound, steps, swell, tone
from kit import SR, bell, bend, cut, late, low, mix, room, src, thump
from recipes import A4, BIG, D5

D3, A2, D2 = 50, 45, 38
REED = (1, .6, .5, .3, .2, .12)


def reeds(seconds, start, end=None, power=1.0):
    """A concertina's note: two reeds that are never quite in tune."""
    end = start if end is None else end
    return mix(.55 * tone(seconds, start, end, power, REED), .45 * tone(seconds, start + .13, end + .13, power, REED))


def chord(seconds, notes, rise=0): return mix(*[.5 * reeds(seconds, n, n + rise) for n in notes])
def rope(note, seconds=.5): return low(bell('nylon_guitar', note, seconds), 2600)  # a taut rope, plucked
def beam(k=0, seconds=.45): return low(cut(mix(bend(src('hit-wood'), -10 + k), .7 * bend(src('tock-wood'), -10 + k)), seconds), 2200)
def knock(k=0): return low(cut(bend(src('tock-wood'), -6 + k), .14), 2600)  # the winch's catch dropping into the next tooth


def cut_at(seconds, x):
    """Stops within a few hundredths of a second, so a warning that is still growing ends as the blow lands."""
    y = x[:int(seconds * SR)].copy()
    y[-1440:] *= np.linspace(1, 0, 1440)
    return y


# ---------------------------------------------------------------- warnings
@sound('warn.harbour.cast', 1, -20, most=1, **BIG)
def _(k):  # the winch is wound, tooth by tooth, up a chord
    return cut_at(1.2, mix(quicken(1.15, 7, lambda i, f: mix(.8 * rope((D3, 54, 57, D4, FS4, A4, D5)[i], .4), .6 * knock(4 * f)), .8), .4 * grow(reeds(1.2, A2, D3), 1.2)))


@sound('warn.harbour.haul', 1, -19, most=1, **BIG)
def _(k):  # the rope goes tight and its note climbs
    return mix(.9 * grow(reeds(.95, D3, D4 + 2, 1.5), .95), .5 * quicken(.9, 5, lambda i, f: rope(D3 + 3 * i, .25), .8))


@sound('warn.harbour.whirl', 1, -20, most=1, **BIG)
def _(k):  # round and round overhead: a deep breath with every pass
    return cut_at(1.35, mix(quicken(1.2, 4, lambda i, f: swell(chord(.34, (A2 + 2 * i, A2 + 7 + 2 * i)), .6), .8), .3 * grow(tone(1.35, A2, A3), 1.35)))


@sound('warn.harbour.reel', 1, -20, most=1, **BIG)
def _(k):  # wound in short: the same turning, small and high
    return cut_at(1.35, mix(quicken(1.25, 8, lambda i, f: mix(.7 * rope((A4, D5)[i % 2] + i // 2, .25), .4 * knock(5)), .85), .35 * grow(reeds(1.35, D4, A4), 1.35)))


@sound('warn.harbour.pinch', 1, -20, most=1, **BIG)
def _(k):  # the pincer opens: three hollow knocks and a note that leans back
    return mix(*[late(.24 * i, (.7 + .15 * i) * beam(2 + 3 * i, .3)) for i in range(3)], .5 * grow(reeds(.92, G4, D4), .92))


@sound('warn.harbour.stamp', 1, -20, most=1, **BIG)
def _(k):  # its six legs lift one by one, up a wooden stair
    return mix(*[late(.15 * i, (.6 + .08 * i) * mix(beam(-3 + 2 * i, .25), .4 * bell('nylon_guitar', D2 + (0, 4, 7, 12, 16, 19)[i], .3))) for i in range(6)], .35 * grow(reeds(1.05, D2 + 12, A2 + 7), 1.05))


@sound('warn.harbour.gale', 1, -18, most=1, **BIG)
def _(k):  # the whole concertina draws breath for three long seconds, a chord that climbs
    n = 3.0
    return mix(.8 * grow(chord(n, (D3, A3, D4), 5), n), .25 * grow(hush(n, 250, 800, 601), n), .5 * quicken(2.9, 9, lambda i, f: rope((D3, A3, D4, FS4, A3, D4, FS4, A4, D5)[i], .4), .8))


@sound('warn.harbour.devils', 1, -21, most=1, **BIG)
def _(k):  # little spirals, one above the other
    return cut_at(1.0, mix(steps(.98, (D4, FS4, E4, G4, FS4, A4, D5), 'nylon_guitar', .35, .8), .35 * grow(reeds(1.0, D4, D5), 1.0)))


# ---------------------------------------------------------------- blows
@sound('boss.harbour.cast', 2, -14, spread=.03, most=1, **BIG)
def _(k):  # the anchor bites, and the slack falls after it
    return room(mix(.7 * thump(125, 42, .28), .9 * beam(-3 + k), .5 * rope(D3 - 12, .9), late(.1, .4 * slow(.5, 4, lambda i, f: rope((D4, A3, FS4 - 12, D3)[i], .3)))), .18)


@sound('boss.harbour.haul', 2, -13, spread=.03, most=1, **BIG)
def _(k): return room(mix(.8 * thump(105, 36, .4), beam(-5 + k, .6), .5 * cut(chord(.6, (D2 + 12, A2)), .6)), .2)


@sound('boss.harbour.snag', 1, -13, most=1, **BIG)
def _(k):  # three turns round the post, a stop, and a surprised chord: the moment to strike
    return room(mix(*[late(.06 * i, .8 * mix(knock(2 + 2 * i), beam(3, .3))) for i in range(3)], .5 * thump(150, 60, .2), late(.2, .6 * rope(D3, 1.2)), late(.26, .6 * rope(A3, 1.2)), late(.32, .6 * rope(FS4, 1.2)), late(.3, .5 * cut(reeds(1.1, D4, D4 - 5, 2), 1.1))), .22)


@sound('boss.harbour.uproot', 1, -15, most=1, **BIG)
def _(k): return room(mix(.6 * thump(110, 45, .3), beam(-6, .6), late(.14, .8 * beam(-2, .4)), late(.3, .7 * beam(-4, .5)), .5 * cut(reeds(.6, A2, D3), .6)), .18)


@sound('boss.harbour.whirl', 2, -16, spread=.04, most=1, **BIG)
def _(k): return mix(.8 * cut(chord(.7, (D3 - k, A3 - k), -5), .7), .5 * swell(hush(.6, 700, 250, 611 + k), .3), .5 * thump(120, 55, .22))


@sound('boss.harbour.reel', 2, -16, spread=.04, most=1, **BIG)
def _(k): return mix(.7 * cut(chord(.45, (A3 + k, D4 + k), -4), .45), .5 * thump(170, 80, .16), .7 * beam(3 + k, .3))


@sound('boss.harbour.pinch', 2, -15, spread=.04, most=1, **BIG)
def _(k): return room(mix(beam(1 + k, .3), late(.05, .7 * beam(-3 + k, .3)), .45 * thump(170, 80, .12)), .14)


@sound('boss.harbour.stamp', 2, -14, spread=.03, most=1, **BIG)
def _(k): return room(mix(.8 * thump(110, 38, .34), *[late(.02 * i, .7 * beam(-5 + (i * 5) % 4 + k, .35)) for i in range(4)], .3 * rope(D2, .7)), .18)


@sound('boss.harbour.gale', 1, -12, most=1, **BIG)
def _(k):  # and lets it all go
    return room(mix(.9 * swell(chord(1.7, (D3, A3, D4, FS4), -7), .12), .45 * swell(hush(1.6, 900, 250, 612), .2), .6 * thump(105, 40, .4)), .16)


@sound('boss.harbour.devils', 1, -18, most=1, **BIG)
def _(k): return mix(*[late(.09 * i, .6 * rope(n, .7)) for i, n in enumerate((D5, A4, FS4, D4))], .4 * swell(hush(.8, 800, 350, 613), .3), .4 * thump(150, 70, .15))


@sound('boss.harbour.scuttle', 2, -21, spread=.05, most=1, **BIG)
def _(k): return mix(*[late(.1 * i, (.7 + .3 * (i % 2)) * beam(1 + (i * 7) % 5 + k, .15)) for i in range(6)])


@sound('boss.step.harbour', 4, -27, spread=.06, most=3, gap=.06, **BIG)
def _(k): return mix(beam((-2, 1, -1, 2)[k], .2), .25 * thump(130, 75, .08))


@sound('boss.harbour.land', 1, -15, most=1, **BIG)
def _(k): return room(mix(.8 * thump(110, 40, .35), beam(-5, .6), late(.09, .6 * beam(-2, .4)), .45 * cut(chord(.8, (D3, A3)), .8)), .2)


# ---------------------------------------------------------------- moods
@sound('boss.harbour.wake', 1, -18, most=1, **BIG)
def _(k):  # it draws breath, the winch takes up the slack, it stands
    return room(mix(.7 * swell(chord(1.6, (D3, A3)), .75), late(.55, .8 * quicken(.8, 6, lambda i, f: mix(knock(4 * f), .5 * rope(D3 + (0, 4, 7, 12, 16, 19)[i], .3))))), .16)


@sound('boss.harbour.phase', 1, -15, most=1, **BIG)
def _(k): return room(mix(.7 * thump(115, 40, .35), beam(-3, .6), .7 * cut(chord(1.0, (D3, 53, A3), 2), 1.0), late(.12, .6 * slow(.7, 6, lambda i, f: knock(5 - 7 * f)))), .22)


@sound('boss.harbour.calm', 1, -18, most=1, **BIG)
def _(k):  # the winch lets go, tooth by tooth, and the last breath is a warm chord
    return room(mix(.7 * slow(1.5, 9, lambda i, f: knock(3 - 7 * f)), late(.5, .7 * swell(chord(2.1, (D3, A3, D4, FS4)), .3)), *[late(.9 + .16 * i, .5 * rope(n, 1.8)) for i, n in enumerate((D3, A3, D4, FS4, A4))]), .26)


@sound('boss.harbour.set', 1, -17, most=1, **BIG)
def _(k):  # the anchor is laid down, gently
    return room(mix(.6 * thump(110, 55, .22), .7 * beam(-6, .5), late(.14, .5 * slow(.8, 4, lambda i, f: rope((FS4, D4, A3, D3)[i], .9)))), .22)


@sound('boss.harbour.rest', 1, -22, most=1, **BIG)
def _(k): return room(mix(.7 * swell(chord(1.4, (D3, A3), -5), .2), late(.6, .5 * slow(.7, 4, lambda i, f: knock(-1 - 4 * f))), late(1.1, .7 * beam(-5, .4))), .16)
