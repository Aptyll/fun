"""The lantern owlet: soft hoots like a breath over the neck of a bottle, and a small music box. Dark and round, like everything since Noah found the
first sounds sharp and like static. Made from nothing but tones, so it needs no samples."""
import numpy as np

from kit import SR, fade, late, low, mix
from recipes import sound


def hoot(hz, seconds, rise=.06, breath=.05, seed=1):
    """One hoo: a round tone that lifts a little and falls, with a trace of air."""
    n = int(seconds * SR)
    t = np.linspace(0, 1, n)
    f = hz * (1 + rise * np.sin(np.pi * t ** .7) - rise * .6 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    air = low(np.random.default_rng(seed).normal(size=n), 900)
    y = np.sin(ph) + .16 * np.sin(2 * ph) + .05 * np.sin(3 * ph) + breath * air / np.abs(air).max()
    return y * np.sin(np.pi * t ** .62) ** 1.4


def chime(hz, seconds=.9):
    """A soft tine."""
    t = np.arange(int(seconds * SR)) / SR
    y = (np.sin(2 * np.pi * hz * t) + .22 * np.sin(2 * np.pi * hz * 2.01 * t) * np.exp(-t * 7)) * np.exp(-t * 4.2)
    y[:260] *= np.sin(np.linspace(0, np.pi / 2, 260)) ** 2
    y[-960:] *= fade(960)
    return y


@sound('pet.glim.coo', takes=4, level=-25, spread=.03, most=1, gap=1.2)
def coo(k):
    a, b, long = [(520, 600, .20), (590, 540, .24), (560, 640, .17), (500, 500, .28)][k]
    return mix(hoot(a, .13, seed=k), late(.17, .9 * hoot(b, long, seed=k + 9)))


@sound('pet.glim.eat', takes=3, level=-23, spread=.05, most=2)
def eat(k):
    pop = lambda hz: hoot(hz, .055, rise=.5, breath=.12, seed=k)
    return mix(pop(300 + 30 * k), late(.09, .8 * pop(360 + 25 * k)), late(.21, .7 * hoot(620 + 30 * k, .16, seed=k + 3)))


@sound('pet.glim.joy', takes=3, level=-23, spread=.03, most=1, gap=.8)
def joy(k):
    base = [560, 590, 530][k]
    return mix(*[late(.115 * i, (.75 + .1 * i) * hoot(base * r, .12 + .05 * (i == 3), rise=.12, seed=k * 5 + i)) for i, r in enumerate((1, 1.125, 1.25, 1.5))])


@sound('pet.glim.grow', takes=1, level=-19, most=1)
def grow(_):
    notes = [293.7, 370, 440, 587.3, 740]
    return mix(*[late(.11 * i, (.6 + .08 * i) * chime(f, 1.6)) for i, f in enumerate(notes)], late(.75, .7 * hoot(587, .16)), late(.95, .8 * hoot(740, .34)))
