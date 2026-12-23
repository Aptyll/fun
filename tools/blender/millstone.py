"""An old millstone lying in Moonwater's mill court: grooved face, iron band, a round eye in the middle. The top is at height 0; it reaches down into the ground.

Usage: python millstone.py [--draft] [--preview=FILE.png]
"""
from garden import STONE
from kit import *
from machines import mats

R, EYE, DEEP = 1.3, 0.21, 0.62


def millstone():
    rnd = random.Random(8)
    p = [lathe([(EYE, -DEEP), (R - 0.05, -DEEP), (R, -0.30), (R - 0.01, -0.10), (R - 0.09, -0.03), (R - 0.16, -0.055), (EYE + 0.02, -0.055), (EYE, -0.30)], "moon", 44), cyl(EYE + 0.01, 0.02, "gloom", 20, 0, loc=(0, 0, -0.29))]
    # the face: eight fields of ridges, with furrows between them that carried the flour outward
    for k in range(8):
        a0 = 45 * k
        for i in range(4):
            t0, t1 = a0 + 1.6 + i * 11.0, a0 + 1.6 + i * 11.0 + 8.6
            r0 = (EYE + 0.05, 0.62, 0.40, 0.80)[i]
            if rnd.random() < 0.12:
                r0 += 0.25
            p.append(xf(arc(r0, R - 0.13, -0.09, 0.0 - rnd.random() * 0.012, t0, t1, "moon", 2, 0.012, 0.016), rot=(0, 0, 0)))
    p.append(arc(R - 0.12, R - 0.015, -0.10, -0.004, 0, 360, "moon", 44, 0.02, 0.02))
    p += [arc(R - 0.03, R + 0.028, -0.26, -0.15, 0, 360, "iron", 44, 0.004, 0.012), arc(EYE, EYE + 0.055, -0.16, 0.012, 0, 360, "iron", 20, 0.008, 0.01)]
    for k in range(4):
        a = math.radians(90 * k + 20)
        p.append(xf(box((0.10, 0.05, 0.13), "iron", 0.012), ((R + 0.02) * math.cos(a), (R + 0.02) * math.sin(a), -0.27), (0, 0, math.degrees(a) + 90)))
    return p


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    paint("moon", **STONE)
    paint("gloom", dark="#10151f", mid="#161d2a", light="#1c2433", cavity="#0a0e16", wear=0, bump=0.1)
    o = [group("millstone", millstone())]
    print(sum(len(p.vertices) - 2 for x in o for p in x.data.polygons), "tris")
    if prev:
        preview("millstone", o, prev, cam=(0, -5, 5.5), look=(0, 0, -0.1), fov=30, res=(800, 600), spp=8)
    else:
        bake("millstone", o, 1024, spp=12, draft=draft)
