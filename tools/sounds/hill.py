"""The Wandering Hill, the giant of a world event: wind in a hollow stone, over a drum as deep as the ground.

The hollow stone is a round, breathy tone with hardly any overtones, like a clay flute; no enemy has it. Its blows are earth: low, soft thuds with a room around them,
and never the knock of stone on stone, which is the Geodling's. It is a tired old thing in pain, so nothing here growls or roars.
A warning grows until its blow lands: its length is that of WARN in src/events/hill/tuning.ts. src/events/hill/hill.ts plays them.
"""
import numpy as np

from foes import D4, FS4, G4, grow, shiver, slow, sound, tone
from kit import SR, air, late, low, mix, room, thump
from recipes import A4, BIG

A2, D2, D3, FS3, A3 = 45, 38, 50, 54, 57


def hollow(seconds, a, b, power=1.0, seed=1, breath=.10):
    """A tone blown across a hollow stone."""
    x = tone(seconds, a, b, power, (1, .10, .16, .02))
    puff = low(air(seconds, 500, 420, seed), 1100)
    n = min(len(x), len(puff))
    return x[:n] + breath * puff[:n]


def earth(size, k=0): return mix(thump(105 - 14 * size + 5 * k, 38, .26 + .12 * size), .35 * low(thump(210 - 20 * size, 90, .12), 700))
def crumble(seconds, n, seed):
    r = np.random.default_rng(seed)
    return slow(seconds, n, lambda i, k: .5 * low(thump(r.uniform(120, 230), 70, .07), 800), 1.2)


@sound('warn.hill.stomp', 2, -19, spread=.02, most=1, **BIG)
def _(k): return mix(grow(hollow(1.25, D3 + 2 * k, A3 + 2 * k, 1.5, k + 1), 1.25), .35 * grow(tone(1.25, D2, A2, 1, (1, .6, .35, .1)), 1.25))  # a limb goes up, and the note with it


@sound('warn.hill.sweep', 1, -19, most=1, **BIG)
def _(k): return mix(grow(hollow(1.35, A3, FS3, .8, 5), 1.35), .8 * late(.45, grow(hollow(.9, FS4, D4, .8, 6), .9)))  # two notes lean to one side together


@sound('warn.hill.shake', 1, -20, most=1, **BIG)
def _(k): return mix(.9 * grow(shiver(hollow(1.45, D3, D4, 1.3, 7), 5, 13, .75), 1.45), .3 * grow(shiver(tone(1.45, D2, D2 + 5, 1, (1, .6, .4)), 5, 13, .7), 1.45))  # trembling, faster and faster


@sound('boss.step.hill', 4, -23, spread=.05, most=2, gap=.25, near=26)
def _(k): return room(mix(earth(.6, k), .5 * late(.03, crumble(.35, 4, k))), .10)


@sound('boss.hill.stomp', 3, -13, spread=.03, most=1, **BIG)
def _(k): return room(mix(earth(1.6, k), .8 * late(.05, crumble(.8, 9, 20 + k)), .25 * late(.02, hollow(.5, D3, D2, .6, 9))), .20)


@sound('boss.hill.sweep', 2, -16, spread=.03, most=1, **BIG)
def _(k): return room(mix(.8 * low(air(.55, 260, 170, 30 + k), 700), .7 * late(.12, earth(.8, k)), .5 * late(.2, crumble(.5, 8, 33 + k))), .14)


@sound('boss.hill.boulder', 3, -18, spread=.05, most=3, gap=.05, **BIG)
def _(k): return room(mix(earth(.8, 2 * k), .7 * late(.06, crumble(.4, 5, 40 + k))), .14)


@sound('boss.hill.crystal', 2, -16, spread=.0, most=2, **BIG)
def _(k):  # the ache lets go: a bright note sinks into a warm chord
    return room(mix(.7 * hollow(.5, A4 + 5, A4, .5, 50), *[late(.10 * i + .08, .55 * hollow(1.3 - .1 * i, n, n, 1, 51 + i, .06) * np.linspace(1, 0, int((1.3 - .1 * i) * SR))) for i, n in enumerate((D4, FS4 + 3 * k, A4))]), .22)


@sound('boss.hill.kneel', 1, -15, most=1, **BIG)
def _(k): return room(mix(.8 * hollow(1.2, A3, D3, .7, 60), late(.35, earth(1.4)), late(.62, .8 * earth(1.1, 2)), .7 * late(.5, crumble(.8, 9, 61))), .18)


@sound('boss.hill.freed', 1, -16, most=1, **BIG)
def _(k):  # the same three notes as its warnings, at rest: it remembers its song
    song = ((0, D3, 1.6), (.55, A3, 1.6), (1.15, D4, 1.8), (1.9, FS4, 1.7), (2.6, G4, .9), (3.1, FS4, 1.0), (3.7, D4, 2.2))
    return room(mix(*[late(t, .7 * hollow(s, n, n, 1, 70 + i, .08) * np.sin(np.pi * np.linspace(0, 1, int(s * SR)) ** .45)) for i, (t, n, s) in enumerate(song)], .4 * late(3.7, tone(2.2, D2 + 12, D2 + 12, 1, (1, .4)) * np.linspace(1, 0, int(2.2 * SR)))), .26)


@sound('boss.hill.rise', 1, -21, most=1, **BIG)
def _(k): return room(mix(grow(hollow(1.6, D2 + 12, A3, 1.2, 80), 1.6), .6 * late(.9, earth(.7)), .4 * late(1.0, crumble(.6, 6, 81))), .2)  # it comes up over the edge
