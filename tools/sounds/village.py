"""A village wakes: its great lamp catches, the light goes from home to home, and each family's sign appears on the mist (src/village/sound.ts).

"The Lamp Is Lit" plays over all of this and carries the feeling, so these sounds are what the hands and the houses do: low, round, and quieter than the
music. The signs sit a little above the piano's low notes, because in the same place nobody hears them. Whatever rings is a D or an A, which every chord of that piece takes. The silence before the lamp catches is part of the sound: leave it empty.

A sign is its household heard from outside: wake.village.<home>. A home without one appears without a sound, and an unfinished house should.
"""
import numpy as np

from foes import soft
from kit import SR, air, bell, bend, cut, late, low, mix, room, skip, src, swell, thump
from recipes import D5
from recipes import sound as _sound

D3, A3, D4 = 50, 57, 62


def sound(name, takes=1, level=-20, **play):
    """Softer still than an enemy's: nothing here may have an edge."""
    return lambda fn: _sound(name, takes, level, **play)(lambda k: soft(fn(k), .06, .008, .012))


def bloom(x, seconds):
    """Takes the stroke off a note, so that it opens like light instead of being struck."""
    y = x.copy()
    n = min(len(y), int(seconds * SR))
    y[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    return y


def bowl(note, seconds): return low(bell('singing_bowl', note, seconds), 330)  # its second tone lies between two notes, so only the first is kept
def even(x, ms=60):
    """Holds a recording at one loudness: a fire pops, and pops under quiet music read as static."""
    n = int(ms / 1000 * SR)
    loud = np.sqrt(np.convolve(x ** 2, np.hanning(n) / np.hanning(n).sum(), 'same'))
    return x * np.median(loud) / np.maximum(loud, np.median(loud) * .5)


def flame(seconds, hz, peak=.5): return swell(even(low(np.tile(src('fire-large'), 3), hz))[:int(seconds * SR)], peak)


@sound('wake.village.lift', 1, -26, most=1)
def _(k):  # 3.2 s: a flame in cupped hands, which draws in and is gone before the lamp catches
    return mix(flame(3.2, 700, .55), .3 * bloom(bowl(A3, 3.0), 1.4))


@sound('wake.village.catch', 1, -21, most=1, near=30)
def _(k):  # one soft breath of fire in a big copper lamp, then the copper hums
    breath = swell(cut(low(skip(src('fire-whoosh'), .1), 900), 1.5), .22)
    hum = mix(bloom(bell('vibraphone', D3, 4.5), .5), .8 * late(.25, bloom(bowl(A3, 4.0), .8)), .4 * late(.6, bloom(bell('vibraphone', D4, 3.6), 1.0)))
    return room(mix(.75 * bloom(thump(92, 48, .5), .03), .8 * breath, .5 * hum, .18 * late(.5, flame(3.2, 600, .3))), .14)


@sound('wake.village.home', 3, -29, spread=0, most=3, near=20)
def _(k):  # a window fills with light: a wick takes, and one warm note opens
    return room(mix(.35 * swell(cut(low(skip(src('fire-whoosh'), .15 + .1 * k), 800), .6), .3), .6 * bloom(bell('vibraphone', D4, 1.8), .09), .2 * bloom(bell('felt_piano', D5, 1.4), .05)), .16)


def mist(seed): return .12 * swell(low(air(1.6, 260, 520, seed), 700), .35)


@sound('knock.village', 3, -22, spread=.02, most=3, gap=.05)
def _(k):  # knuckles on a post of ash wood, with an empty room behind it
    return room(low(cut(mix(.8 * bend(src('knock-wood'), [-5, -6, -5][k]), .3 * thump(180, 110, .05)), .2), 1900), .2)


@sound('dough.village', 4, -25, spread=.05, most=1, gap=.3, near=24)
def _(k):  # dough thrown on a board, heard through mist: before the baker is seen it could be anything
    slap = low(cut(bend(src('bag-drop'), [-3, -5, -4, -6][k]), .2), 520)
    return room(mix(.6 * thump([118, 108, 124, 112][k], 58, .1), .7 * slap, .12 * low(cut(bend(src('hit-slap'), -9 + k % 2), .12), 900)), .1)


@sound('wake.village.loaf', 1, -19, most=1, near=20)
def _(k):  # a baker knocks on the bottom of a loaf: hollow means done
    tap = low(cut(bend(src('knock-hollow'), 2), .22), 2000)
    return room(mix(.8 * tap, late(.24, .55 * tap), mist(601)), .14)


@sound('wake.village.kettle', 1, -20, most=1, near=20)
def _(k):  # a lid lifts, settles, and it bubbles underneath
    lid = low(cut(bend(src('pot_lid-set'), -2), .5), 2400)
    return room(mix(.5 * lid, late(.3, .3 * bend(lid, 2)), late(.12, .35 * low(cut(bend(src('bubble-rise'), -1), .9), 1500)), mist(602)), .14)


@sound('wake.village.foxes', 1, -23, most=1, near=20)
def _(k):  # two of them come home: four light paws, and four smaller ones to keep up
    def paws(gap, pitch, amp): return mix(*[late(gap * i + (.02 if i % 2 else 0), amp * (1 - .12 * i) * mix(.4 * low(cut(bend(src('land-soft'), pitch + i % 2), .13), 900), .5 * thump(230 + 14 * pitch, 150 + 9 * pitch, .045))) for i in range(4)])
    return room(mix(paws(.15, 1, .8), late(.5, paws(.11, 6, .5)), mist(603)), .12)
