"""The powers of the elites (src/enemies/powers.ts) and of the legendary items (src/loot/legends.ts).

A power sits on top of an enemy, so it never shares a material with one (they are listed in foes.py and snuffer.py):

  Ringing   a cast bell, first heard backwards    Tethered  a line humming with current
  Brimming  a kettle about to blow                Drawing   air whirling inward, faster and faster
  Smouldering  small flames catching

A warning is as long as the one in POWER at the top of src/enemies/powers.ts: change both together.
Legendary powers belong to the hero: warm, tuned to D major, and never like a warning. Each owner has a small file of its own, loaded when it is first met.
"""
import numpy as np

from foes import glide, leaves, quicken, shiver, sound
from foes import swell as rise_to
from kit import SR, air, bell, bend, cut, fade, high, late, low, mix, room, skip, src, swell, thump
from recipes import A4, A5, D5, D6, D7, E6, FS5, FS6


def grow(x, seconds):
    """Grows right up to the end, where the blow lands. foes.grow lets go a little earlier."""
    n = int(seconds * SR)
    return rise_to(np.pad(x, (0, max(0, n - len(x))))[:n], .96)


def cast(note, seconds):
    """A heavy bell, by MIDI note."""
    return cut(mix(bend(src('note-tubular_bell'), note - 72), .35 * bell('hand_bell', note + 12, seconds)), seconds)


# ---------------------------------------------------------------- Ringing: glow 0.55, then the ring runs for 1.05
@sound('warn.ringing.ring', 1, -18, most=2)
def _(k):  # the stroke played backwards, so it leans into the moment the ring leaves
    back = cast(A5, 1.4)[::-1][-int(.55 * SR):].copy()
    back[-480:] *= fade(480)
    return mix(grow(back, .55), quicken(.5, 4, lambda i, f: .45 * bell('hand_bell', [D6, E6, FS6, A5 + 12][i], .16), .8))


@sound('enemy.ringing.ring', 1, -19, most=2, near=11)
def _(k): return mix(cast(D5, 1.5), .5 * thump(150, 70, .14), .3 * air(1.05, 300, 1000, 501))


# ---------------------------------------------------------------- Smouldering: a patch catches fire every 0.8 m
@sound('enemy.smouldering.trail', 3, -27, spread=.08, most=2, gap=.3)
def _(k): return mix(.9 * swell(cut(low(skip(src('fire-whoosh'), .1 * k), 1500), .5), .25), .3 * thump(130, 80, .08))


# ---------------------------------------------------------------- Brimming: 1.05, or 1.25 when it has fallen
def kettle(seconds, start, end, seed):
    """Steam finding its note: the whistle climbs and shakes while the lid rattles faster."""
    n = int(seconds * SR)
    t = np.linspace(0, 1, n)
    turn = np.cumsum(start * (end / start) ** (t ** 1.3) * (1 + .012 * np.sin(2 * np.pi * np.cumsum(7 + 13 * t) / SR))) / SR
    tone = np.sin(2 * np.pi * turn) + .45 * np.sin(4 * np.pi * turn) + .2 * np.sin(6 * np.pi * turn)
    lid = quicken(seconds, int(13 * seconds), lambda i, f: cut(bend(src('kettle-boil')[int(.05 * SR) * (i % 5):], 2 + 4 * f), .06), .6)
    return mix(.6 * grow(tone, seconds), .22 * grow(air(seconds * 1.4, 500, 1700, seed), seconds), .7 * lid)


@sound('warn.brimming.burst', 1, -19, most=2)
def _(k): return kettle(1.05, 420, 950, 520)


@sound('warn.brimming.last', 1, -18, most=2)
def _(k): return kettle(1.25, 420, 1180, 521)


@sound('enemy.brimming.burst', 2, -15, spread=.04, most=2, near=11)
def _(k): return room(mix(.6 * thump(180, 60, .22), 1.1 * bend(src('pop-mouth'), -9 - k), .3 * cut(low(high(src('impact-blast'), 160), 1500), .5), .35 * bell('handpan', A4 - 12 - k, .7)), .1)


# ---------------------------------------------------------------- Tethered: harmless for 0.8, then it burns
def current(seconds, note, seed, end=None):
    """A humming line: two buzzing tones a hair apart. With `end`, the pitch slides there."""
    n = int(seconds * SR)
    t = np.linspace(0, 1, n)
    f = 440 * 2 ** ((note + ((end or note) - note) * t ** 1.5 - 69) / 12)
    turn = np.cumsum(f) / SR
    y = sum(np.sin(2 * np.pi * h * turn * d) / h ** 1.3 for h in range(1, 8) for d in (1, 1.007))
    return high(low(np.tanh(.35 * y), 2400), 160)


@sound('warn.tethered.line', 1, -20, most=2)
def _(k):  # the hum climbs an octave as the line tightens, with sparks along it
    return mix(.7 * grow(shiver(current(.8, 45, 530, 57), 9, 30, .55), .8), .5 * quicken(.78, 7, lambda i, f: bell('kalimba', int(A4 + [0, 2, 5, 7, 9, 12, 14][i]), .16), .7))


@sound('enemy.tethered.lit', 1, -23, most=2)
def _(k): return mix(.7 * cut(shiver(current(.7, 57, 531), 30, 24, .5), .7), .5 * bell('kalimba', A5, .4))


@sound('enemy.tethered.snap', 1, -17, most=2, near=11)
def _(k):  # good news for the hero: the line cracks and its hum falls away
    return room(mix(.6 * low(src('whip-crack'), 2200), .5 * thump(180, 80, .1), late(.12, .6 * cut(current(.7, 57, 532, 38), .7)), late(.12, .4 * bell('hand_bell', D6, .9)), late(.2, .4 * bell('hand_bell', A5, .9))), .14)


# ---------------------------------------------------------------- Drawing: pulls for 1.55, then crushes
@sound('warn.drawing.pull', 1, -17, most=2)
def _(k):  # each turn of the whirl comes sooner than the last, so the crush can be counted down
    def turn(i, f):  # rushing air alone would drown among sword strokes, so a hollow note rides on it
        n = int((.30 - .17 * f) * SR)
        t = np.linspace(0, 1, n)
        at = 2 * np.pi * np.cumsum((330 + 420 * f) * (1 + .5 * t)) / SR
        return mix(.25 * air(n / SR, 260 + 300 * f, 520 + 600 * f, 540 + i), .8 * (np.sin(at) + .5 * np.sin(3 * at) + .22 * np.sin(5 * at)) * np.sin(np.pi * t) ** 1.5)

    turns = quicken(1.5, 9, turn, .62, .9)
    return mix(1.1 * turns, .4 * grow(glide(np.tile(low(high(src('reverse_swell-dark'), 120), 2500), 3), 1.55, -5, 7), 1.55))


@sound('enemy.drawing.crush', 2, -14, spread=.04, most=2, near=11)
def _(k):  # the whirl closes like a heavy lid: a drum and a hollow bowl, with only a little stone under them
    return room(mix(.8 * thump(130, 46, .3), late(.05, .5 * thump(190, 70, .16)), .55 * cut(bell('handpan', D5 - 24 - k, 1.0), .8), .3 * cut(low(high(bend(src('break-rock'), k), 200), 900), .4)), .1)


# ---------------------------------------------------------------- legendary items
def notes(inst, tones, apart, seconds, gain=.5): return mix(*[late(apart * i, gain * bell(inst, n, seconds)) for i, n in enumerate(tones)])


@sound('legend.suns.rise', 1, -23, most=2, gap=.2)
def _(k): return mix(.7 * swell(cut(low(src('fire-whoosh'), 3200), .9), .4), late(.12, notes('vibraphone', (D5, A5, D6), .07, 1.3)))


@sound('legend.bell.full', 1, -27, most=1)
def _(k): return mix(.5 * bell('hand_bell', D6, .9), .25 * bell('hand_bell', D5, .9))  # the blade has drunk enough quiet


@sound('legend.bell.toll', 1, -16, most=2)
def _(k): return room(mix(cut(bend(src('note-church_bell'), 2), 2.6), .5 * cast(D5, 2.0), .5 * thump(130, 60, .2), .3 * air(.8, 300, 1300, 560)), .2)


@sound('legend.swallows.loose', 2, -22, spread=.05, most=2)
def _(k): return mix(.8 * low(cut(bend(high(src('wings-flap'), 200), 3 + k), .6), 2600), .2 * air(.55, 600, 1500, 562 + k), quicken(.4, 5, lambda i, f: .35 * bell('celesta', [D6, E6, FS6, A5 + 12, D7][i], .3), .8))


@sound('legend.hush.slow', 1, -21, most=1)
def _(k):  # the world takes a long breath
    return mix(.6 * glide(bell('vibraphone', A5, 3.0), 1.5, 0, -7), .5 * glide(bell('vibraphone', D6, 3.0), 1.5, 0, -8), .2 * air(1.4, 1200, 260, 564))


@sound('legend.glass.whole', 1, -24, most=1)
def _(k): return mix(notes('celesta', (A5, D6), .09, 1.1, .5), .3 * low(cut(bend(src('note-glass_clink'), -7), .5), 3000))


@sound('legend.glass.burst', 1, -17, most=1)
def _(k): return room(mix(.8 * cut(low(high(bend(src('break-glass'), -5), 200), 2800), .8), .4 * thump(180, 80, .12), late(.03, notes('celesta', (D7, A5 + 12, FS6, D6), .06, .9, .3))), .15)


@sound('legend.road.lamp', 1, -24, most=2)
def _(k): return mix(.25 * cut(low(src('match-light'), 1800), .45), late(.1, notes('harp', (D5, FS5, A5), .05, 1.0, .5)))


@sound('legend.oak.grow', 1, -21, most=1)
def _(k):  # wood stretching upward, then a crown of leaves
    return room(mix(.6 * swell(glide(skip(src('swing-creak'), .1), .8, -6, 3), .6), quicken(.9, 11, lambda i, f: .3 * low(leaves(i, .12, 3 * f - 5), 2200), .7), late(.35, notes('harp', (D5 - 12, A4, D5, FS5, A5, D6), .08, 1.6, .5))), .15)


@sound('legend.leaves.whirl', 2, -27, spread=.05, most=1, gap=1.5)
def _(k): return mix(.28 * swell(low(shiver(leaves(k, .9, -5), 5, 8, .6), 1600), .5), quicken(.75, 7, lambda i, f: .3 * bell('kalimba', [D5, A5, FS5, D6, A5, E6, D6][(i + k) % 7], .35), .9))