"""The animal black market of Port Mango: raccoon (Trash Panda Syndicate), pigeon and seagull (the Pigeon Post),
stray dog and cat (the Stray Union), alligator (the Swamp Lords) and iguana (lookouts). Each is a tiny rig
(body / head / tail) so it can look around, wag and chomp in the game.
Try:  forge.py look examples/primate-suspect/animals.model.py --all-variants"""
import numpy as np
import forge3d as G
import forge_sculpt as S
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from rigkit import Rig, mottled

PARAMS = {"kind": "raccoon", "preview": 0}
VARIANTS = {k: {"kind": k} for k in ("pigeon", "seagull", "dog", "cat", "gator", "iguana")}


def raccoon(tintable=False):
    r = Rig("raccoon")
    grey, dark, light = ("#ffffff", "#2a2a30", "#e8e4dc") if tintable else ("#8a8a8e", "#2a2a30", "#e8e4dc")

    def body():
        b = S.ellipsoid(0.14, 0.13, 0.22).move(0, 0.2, 0)
        legs = S.blend(*[S.cone_round((sx * 0.08, 0.16, sz), (sx * 0.085, 0.03, sz + 0.02), 0.035, 0.028) for sx in (-1, 1) for sz in (-0.13, 0.12)], k=0.0)
        s = S.blend(b, legs, k=0.03).paint("coat", fn=mottled(grey, 1, 0.1, 0.05))
        return s.region(S.ellipsoid(0.1, 0.07, 0.17).move(0, 0.13, 0.02), "coat2", light, rough=0.8)
    r.bone("body", None, (0, 0.2, 0), body)

    def head():
        h = S.ellipsoid(0.085, 0.075, 0.09).move(0, 0.27, 0.22)
        snout = S.cone_round((0, 0.25, 0.26), (0, 0.235, 0.34), 0.045, 0.02)
        ears = S.cone_round((0.055, 0.3, 0.2), (0.075, 0.37, 0.19), 0.03, 0.012).mirror("x")
        s = S.blend(h, snout, ears, k=0.02).paint("coat", fn=mottled(grey, 2, 0.1, 0.05))
        s = s.region(S.ellipsoid(0.1, 0.03, 0.08).move(0, 0.275, 0.27), "mask", dark, rough=0.8)
        s = s.region(S.ellipsoid(0.028, 0.02, 0.04).move(0, 0.26, 0.3), "coat2", light, rough=0.8)
        s = s.region(S.sphere(0.017).move(0, 0.235, 0.34), "nose", "#15121a", rough=0.3)
        s = s.region(S.sphere(0.014).move(0.035, 0.28, 0.3).mirror("x"), "eye", "#f8f6f0", rough=0.15)
        s = s.region(S.sphere(0.008).move(0.037, 0.28, 0.312).mirror("x"), "nose", "#15121a", rough=0.2)
        return s
    r.bone("head", "body", (0, 0.24, 0.17), head)
    pts = [(0, 0.22, -0.2), (0, 0.26, -0.34), (0, 0.32, -0.46)]
    r.bone("tail", "body", pts[0], lambda: S.chain(pts, [0.04, 0.045, 0.02], k=0.02).paint("coat", fn=lambda P: np.where(
        (np.sin(P[:, 2] * 45) > 0)[:, None], np.array(G.F.rgba(dark)[:3]) / 255, np.array(G.F.rgba(grey)[:3]) / 255)))
    return r


def bird(kind="pigeon", tintable=False):
    r = Rig(kind)
    plum = "#ffffff" if tintable else ("#8a8f9a" if kind == "pigeon" else "#f0f0ec")
    acc = "#ffffff" if tintable else ("#4a7a4a" if kind == "pigeon" else "#9aa0a8")
    sc = 1.0 if kind == "pigeon" else 1.5

    def body():
        b = S.ellipsoid(0.06, 0.06, 0.1).move(0, 0.1, 0)
        wing = S.ellipsoid(0.03, 0.025, 0.08).rotate(y=10).move(0.05, 0.11, -0.01).mirror("x")
        tail = S.box(0.07, 0.008, 0.08, 0.004).rotate(x=15).move(0, 0.09, -0.12)
        legs = S.capsule((0.02, 0.07, 0.0), (0.02, 0.0, 0.01), 0.006).mirror("x").paint("beak", "#d85a3a", rough=0.6)
        s = S.blend(b, wing, tail, k=0.015).paint("plumage", fn=mottled(plum, 3, 0.08, 0.03))
        s = s.region(S.ellipsoid(0.04, 0.03, 0.06).move(0, 0.1, 0.04), "coat2", acc, rough=0.7)
        return s.add(legs).scale(sc)
    r.bone("body", None, (0, 0.1 * sc, 0), body)

    def head():
        h = S.sphere(0.035).move(0, 0.155, 0.075)
        neck = S.cone_round((0, 0.12, 0.05), (0, 0.15, 0.07), 0.035, 0.03)
        beak = S.cone_round((0, 0.15, 0.095), (0, 0.145, 0.13), 0.012, 0.004).paint("beak", "#e8a040", rough=0.5)
        s = S.blend(h, neck, k=0.01).paint("plumage", fn=mottled(plum, 4, 0.08, 0.03)).add(beak, k=0.004)
        s = s.region(S.sphere(0.007).move(0.025, 0.16, 0.09).mirror("x"), "eye", "#15121a", rough=0.2)
        return s.scale(sc)
    r.bone("head", "body", (0, 0.13 * sc, 0.05 * sc), head)
    return r


def dog(tintable=False):
    r = Rig("dog")
    coat = "#ffffff" if tintable else "#b8864e"

    def body():
        b = S.blend(S.ellipsoid(0.13, 0.14, 0.24).move(0, 0.36, 0.02), S.ellipsoid(0.11, 0.12, 0.12).move(0, 0.34, -0.16), k=0.06)
        legs = S.blend(*[S.chain([(sx * 0.07, 0.3, sz), (sx * 0.075, 0.15, sz + 0.01), (sx * 0.075, 0.03, sz + 0.03)], [0.04, 0.03, 0.028], k=0.01)
                         for sx in (-1, 1) for sz in (-0.16, 0.15)], k=0.0)
        s = S.blend(b, legs, k=0.03).paint("coat", fn=mottled(coat, 5, 0.1, 0.06))
        return s.region(S.ellipsoid(0.09, 0.08, 0.2).move(0, 0.26, 0.03), "coat2", "#e8dcc4", rough=0.85)
    r.bone("body", None, (0, 0.36, 0), body)

    def head():
        h = S.ellipsoid(0.085, 0.085, 0.09).move(0, 0.47, 0.26)
        snout = S.cone_round((0, 0.44, 0.3), (0, 0.42, 0.4), 0.05, 0.03)
        ear = S.ellipsoid(0.02, 0.07, 0.045).rotate(z=-25).move(0.08, 0.46, 0.22).mirror("x")
        s = S.blend(h, snout, ear, k=0.02).paint("coat", fn=mottled(coat, 6, 0.1, 0.06))
        s = s.region(S.sphere(0.025).move(0, 0.43, 0.405), "nose", "#15121a", rough=0.25)
        s = s.region(S.sphere(0.014).move(0.04, 0.49, 0.32).mirror("x"), "eye", "#15121a", rough=0.2)
        tongue = S.box(0.03, 0.01, 0.05, 0.005).rotate(x=20).move(0, 0.395, 0.38).paint("tongue", "#e8607a", rough=0.4)
        return s.add(tongue)
    r.bone("head", "body", (0, 0.44, 0.2), head)
    pts = [(0, 0.4, -0.26), (0, 0.5, -0.36), (0, 0.6, -0.4)]
    r.bone("tail", "body", pts[0], lambda: S.chain(pts, [0.03, 0.025, 0.012], k=0.02).paint("coat", fn=mottled(coat, 7, 0.1, 0.06)))
    return r


def cat(tintable=False):
    r = Rig("cat")
    coat = "#ffffff" if tintable else "#8a8a90"

    def body():
        b = S.blend(S.ellipsoid(0.08, 0.085, 0.18).move(0, 0.2, 0.0), S.ellipsoid(0.075, 0.075, 0.09).move(0, 0.19, -0.13), k=0.04)
        legs = S.blend(*[S.chain([(sx * 0.05, 0.16, sz), (sx * 0.05, 0.08, sz + 0.01), (sx * 0.05, 0.02, sz + 0.02)], [0.025, 0.02, 0.02], k=0.01)
                         for sx in (-1, 1) for sz in (-0.12, 0.11)], k=0.0)
        s = S.blend(b, legs, k=0.02).paint("coat", fn=mottled(coat, 8, 0.12, 0.04))
        return s.region(S.ellipsoid(0.055, 0.05, 0.15).move(0, 0.14, 0.0), "coat2", "#e8e4dc", rough=0.85)
    r.bone("body", None, (0, 0.2, 0), body)

    def head():
        h = S.sphere(0.065).move(0, 0.27, 0.17)
        ear = S.cone_round((0.04, 0.3, 0.15), (0.055, 0.37, 0.14), 0.025, 0.006).mirror("x")
        muzzle = S.ellipsoid(0.04, 0.03, 0.03).move(0, 0.25, 0.22)
        s = S.blend(h, ear, muzzle, k=0.015).paint("coat", fn=mottled(coat, 9, 0.12, 0.04))
        s = s.region(S.sphere(0.011).move(0, 0.255, 0.245), "nose", "#e8909a", rough=0.4)
        s = s.region(S.ellipsoid(0.014, 0.016, 0.01).move(0.03, 0.285, 0.22).mirror("x"), "eye", "#9ad040", rough=0.15)
        s = s.region(S.ellipsoid(0.004, 0.012, 0.01).move(0.03, 0.285, 0.228).mirror("x"), "pupil", "#15121a", rough=0.2)
        return s
    r.bone("head", "body", (0, 0.25, 0.13), head)
    pts = [(0, 0.22, -0.2), (0, 0.3, -0.3), (0, 0.42, -0.3)]
    r.bone("tail", "body", pts[0], lambda: S.chain(pts, [0.02, 0.018, 0.012], k=0.02).paint("coat", fn=mottled(coat, 10, 0.12, 0.04)))
    return r


def gator(tintable=False):
    r = Rig("gator")
    hide = "#ffffff" if tintable else "#4a6a3a"

    def body():
        b = S.ellipsoid(0.3, 0.2, 0.9).move(0, 0.26, 0)
        legs = S.blend(*[S.chain([(sx * 0.25, 0.22, sz), (sx * 0.36, 0.12, sz + 0.05), (sx * 0.4, 0.02, sz + 0.12)], [0.08, 0.06, 0.05], k=0.02)
                         for sx in (-1, 1) for sz in (-0.5, 0.45)], k=0.0)
        s = S.blend(b, legs, k=0.06).paint("coat", fn=mottled(hide, 11, 0.12, 0.1))
        s = s.region(S.ellipsoid(0.22, 0.12, 0.85).move(0, 0.14, 0), "coat2", "#c8c4a0", rough=0.85)
        ridges = S.blend(*[S.sphere(0.045).move(sx * 0.1, 0.44, z) for sx in (-1, 1) for z in np.arange(-0.7, 0.6, 0.14)], k=0.0)
        return s.add(ridges.paint("coat", fn=mottled(hide, 12, 0.12, 0.1)), k=0.03).detail("scales", amp=0.006, scale=0.06)
    r.bone("body", None, (0, 0.26, 0), body)

    def head():
        h = S.ellipsoid(0.24, 0.13, 0.4).move(0, 0.3, 1.2)
        jaw = S.ellipsoid(0.22, 0.06, 0.42).move(0, 0.22, 1.22).paint("coat2", "#c8c4a0", rough=0.85)
        brow = S.sphere(0.07).move(0.12, 0.4, 1.05).mirror("x")
        s = S.blend(h, brow, k=0.03).paint("coat", fn=mottled(hide, 13, 0.12, 0.1))
        s = s.region(S.sphere(0.065).move(0.13, 0.43, 1.08).mirror("x"), "eye", "#e8c040", rough=0.15)
        s = s.region(S.ellipsoid(0.012, 0.045, 0.03).move(0.13, 0.43, 1.13).mirror("x"), "pupil", "#15121a", rough=0.2)
        s = s.region(S.sphere(0.03).move(0.08, 0.36, 1.58).mirror("x"), "nose", "#2a3a22", rough=0.6)
        teeth = S.blend(*[S.cone_round((sx * 0.17, 0.27, z), (sx * 0.17, 0.22, z), 0.018, 0.004) for sx in (-1, 1) for z in np.arange(1.1, 1.58, 0.1)], k=0.0)
        return s.add(jaw, k=0.0).add(teeth.paint("teeth", "#f0ead8", rough=0.4), k=0.0)
    r.bone("head", "body", (0, 0.28, 0.85), head)
    pts = [(0, 0.26, -0.85), (0, 0.24, -1.25), (0, 0.2, -1.6), (0, 0.15, -1.9)]
    r.bone("tail", "body", pts[0], lambda: S.chain(pts, [0.2, 0.14, 0.08, 0.03], k=0.05).paint("coat", fn=mottled(hide, 14, 0.12, 0.1)).detail("scales", amp=0.006, scale=0.06))
    return r


def iguana(tintable=False):
    r = Rig("iguana")
    hide = "#ffffff" if tintable else "#6aa040"

    def body():
        b = S.ellipsoid(0.07, 0.06, 0.22).move(0, 0.08, 0)
        legs = S.blend(*[S.chain([(sx * 0.05, 0.07, sz), (sx * 0.1, 0.05, sz + 0.03), (sx * 0.12, 0.01, sz + 0.06)], [0.022, 0.018, 0.015], k=0.01)
                         for sx in (-1, 1) for sz in (-0.12, 0.1)], k=0.0)
        spines = S.blend(*[S.cone_round((0, 0.12, z), (0, 0.17, z), 0.012, 0.002) for z in np.arange(-0.18, 0.2, 0.04)], k=0.0)
        s = S.blend(b, legs, k=0.02).paint("coat", fn=mottled(hide, 15, 0.14, 0.05))
        return s.add(spines.paint("coat", fn=mottled(hide, 16, 0.14, 0.05)), k=0.01).region(S.ellipsoid(0.05, 0.03, 0.2).move(0, 0.04, 0), "coat2", "#c8d890", rough=0.8)
    r.bone("body", None, (0, 0.08, 0), body)

    def head():
        h = S.ellipsoid(0.05, 0.045, 0.09).move(0, 0.1, 0.28)
        dewlap = S.ellipsoid(0.02, 0.05, 0.06).move(0, 0.06, 0.24).paint("coat2", "#c8d890", rough=0.8)
        s = S.blend(h, k=0.0).paint("coat", fn=mottled(hide, 17, 0.14, 0.05)).add(dewlap, k=0.01)
        s = s.region(S.sphere(0.02).move(0.035, 0.12, 0.3).mirror("x"), "eye", "#f0c040", rough=0.2)
        return s
    r.bone("head", "body", (0, 0.1, 0.2), head)
    pts = [(0, 0.08, -0.2), (0, 0.07, -0.42), (0, 0.05, -0.62)]
    r.bone("tail", "body", pts[0], lambda: S.chain(pts, [0.045, 0.025, 0.006], k=0.02).paint("coat", fn=mottled(hide, 18, 0.14, 0.05)))
    return r


ANIMALS = {"raccoon": raccoon, "pigeon": lambda t=False: bird("pigeon", t), "seagull": lambda t=False: bird("seagull", t),
           "dog": dog, "cat": cat, "gator": gator, "iguana": iguana}


def make(p):
    return ANIMALS[p["kind"]]().whole(k=0.015)
