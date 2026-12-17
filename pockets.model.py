"""Pockets - the hero of Primate Suspect, sculpted as a real white-faced capuchin: a small round head with a short
muzzle, a flat nose with sideways nostrils, close-set dark eyes under a brow ridge, small human-like ears, a slender
body with long limbs, long-fingered dark hands, hand-like feet with an opposable big toe and a long tail curled at the
tip. Coat: dark brown body and limbs, a dark cap, cream fur framing the bare pinkish face, over the throat, chest and
shoulders.
This file is both the flagship sculpt (forge.py look / hero: one blended body, fur detail baked into the normal map)
and the game rig (rig(p) gives one sculpt per bone, pivots at the joints). In the game the body is one skinned mesh
and the fur is rendered strand by strand on top of it; `FUR_LEN` says how long the coat is on each painted region.
Try:  forge.py look examples/primate-suspect/pockets.model.py --all-variants
      forge.py hero examples/primate-suspect/pockets.model.py
      forge.py view examples/primate-suspect/pockets.model.py --light sunset --turntable 12"""
import math
import numpy as np
import forge3d as G
import forge_sculpt as S
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from rigkit import Rig, mottled

HERO = {"tris": 9000, "tex": 1024}
PARAMS = {"fur": "#3d2b1f", "belly": "#ebdfc6", "skin": "#cf9a84", "iris": "#432614", "outfit": "none", "seed": 5,
          "pose": "stand", "preview": 0}
VARIANTS = {
    "tufted": {"fur": "#5a3e28", "belly": "#b08a5a", "skin": "#c89478"},
    "golden": {"fur": "#9a6a34", "belly": "#e6cf9a", "skin": "#d8a88a"},
    "midnight": {"fur": "#1c1714", "belly": "#e8e2d6", "skin": "#c9927a"},
    "street": {"outfit": "street"},
    "boss": {"outfit": "boss"},
}
GALLERY_VARIANTS = ["default", "tufted", "golden", "street"]

# ------------------------------------------------------------------ joints (rest pose: standing upright, facing +Z)
J = {
    "pelvis": (0, 0.50, 0), "torso": (0, 0.54, 0), "head": (0, 0.81, 0.012), "jaw": (0, 0.875, 0.035),
    "eye_l": (0.026, 0.905, 0.0815), "eye_r": (-0.026, 0.905, 0.0815),
    "brow_l": (0.027, 0.927, 0.088), "brow_r": (-0.027, 0.927, 0.088),
    "uarm_l": (0.118, 0.77, -0.005), "farm_l": (0.148, 0.565, 0.012), "hand_l": (0.158, 0.37, 0.03),
    "uarm_r": (-0.118, 0.77, -0.005), "farm_r": (-0.148, 0.565, 0.012), "hand_r": (-0.158, 0.37, 0.03),
    "thigh_l": (0.066, 0.48, 0.0), "shin_l": (0.074, 0.285, 0.04), "foot_l": (0.077, 0.068, 0.0),
    "thigh_r": (-0.066, 0.48, 0.0), "shin_r": (-0.074, 0.285, 0.04), "foot_r": (-0.077, 0.068, 0.0),
    "tail1": (0, 0.47, -0.085), "tail2": (0, 0.43, -0.22), "tail3": (0, 0.46, -0.36), "tail4": (0, 0.6, -0.46),
}
PARENT = {"pelvis": None, "torso": "pelvis", "head": "torso", "jaw": "head", "eye_l": "head", "eye_r": "head",
          "brow_l": "head", "brow_r": "head",
          "uarm_l": "torso", "farm_l": "uarm_l", "hand_l": "farm_l", "uarm_r": "torso", "farm_r": "uarm_r", "hand_r": "farm_r",
          "thigh_l": "pelvis", "shin_l": "thigh_l", "foot_l": "shin_l", "thigh_r": "pelvis", "shin_r": "thigh_r", "foot_r": "shin_r",
          "tail1": "pelvis", "tail2": "tail1", "tail3": "tail2", "tail4": "tail3"}
# coat length per painted region (fraction of the game's max fur length, 4 cm); bare skin has none
FUR_LEN = {"fur": 0.85, "tail": 1.0, "limb": 0.62, "cap": 0.62, "mantle": 0.72, "hairy": 0.22}
MASK_A, MASK_B = 0.35, 0.55   # metal channel of the game skin: recolour by the instance fur (A) / mantle (B) colour
HEAD_DY = -0.03               # the head is modelled at y ~0.94 and sits 3 cm lower, right between the shoulders


def colours(p, tintable=False):
    """sRGB colours per region. tintable: the game recolours them, so they are painted as brightness only."""
    if tintable:
        return {"fur": "#f2eee8", "limb": "#c9c3bb", "cap": "#6e6a66", "tail": "#e6e1da", "mantle": "#ffffff",
                "hairy": "#bdb7b0", "skin": p["skin"], "iris": p["iris"]}
    f = np.array(G.F.rgba(p["fur"])[:3], float)
    sh = lambda k: "#%02x%02x%02x" % tuple(np.clip(f * k, 0, 255).astype(int))
    return {"fur": p["fur"], "limb": sh(0.8), "cap": sh(0.45), "tail": sh(0.92), "mantle": p["belly"], "hairy": sh(0.75),
            "skin": p["skin"], "iris": p["iris"]}


class _Ragged(S.SDF):
    """Mask SDF with a noisy boundary (always on: the hero bake reads masks with surface detail switched off)."""
    def __init__(self, c, amp, scale, seed):
        self.c, self.amp, self.scale, self.seed = c, float(amp), float(scale), int(seed)

    def _d(self, P):
        return self.c._d(P) - self.amp * G.noise3(P, self.scale, self.seed, 3)

    def bounds(self):
        lo, hi = self.c.bounds()
        return lo - self.amp, hi + self.amp


def ragged(mask, amp=0.012, scale=0.016, seed=3):
    """A colour-patch mask with a ragged, furry edge instead of a clean line."""
    return _Ragged(mask, amp, scale, seed)


def rig(p, tintable=False):
    c = colours(p, tintable)
    sd = int(p["seed"])
    mA, mB = (MASK_A, MASK_B) if tintable else (0.0, 0.0)
    coat = lambda mat, seed=0, amt=0.08: (lambda s: s.paint(mat, fn=mottled(c[mat], sd + seed, amt, 0.05), rough=0.88,
                                                           metal=mB if mat == "mantle" else mA))
    coat_region = lambda s, mask, mat, seed=0, amt=0.07: s.region(mask, mat, fn=mottled(c[mat], sd + seed, amt, 0.05), rough=0.88,
                                                                  metal=mB if mat == "mantle" else mA)
    skin = lambda seed=0, col=None, amt=0.05: mottled(col or c["skin"], sd + 40 + seed, amt, 0.02)
    dark_skin = "#3a2a24"
    r = Rig("pockets")
    P = lambda k: np.array(J[k], float)

    # ---- pelvis: narrow hips
    def b_pelvis():
        s = S.blend(S.ellipsoid(0.098, 0.082, 0.082).move(0, 0.5, -0.012), S.ellipsoid(0.07, 0.05, 0.06).move(0, 0.455, -0.045), k=0.03)
        return coat("fur", 1)(s)
    r.bone("pelvis", None, J["pelvis"], b_pelvis)

    # ---- torso: slender, deep narrow chest, a long back; cream throat, chest and shoulders
    def b_torso():
        belly_ = S.ellipsoid(0.092, 0.115, 0.085).move(0, 0.6, 0.005)
        chest = S.ellipsoid(0.105, 0.11, 0.09).move(0, 0.71, -0.005)
        sh = S.capsule((-0.1, 0.77, -0.012), (0.1, 0.77, -0.012), 0.042)
        back = S.ellipsoid(0.085, 0.16, 0.05).move(0, 0.66, -0.045)
        neck = S.capsule((0, 0.77, -0.005), (0, 0.835, 0.012), 0.046)
        s = coat("fur", 2)(S.blend(belly_, chest, sh, back, neck, k=0.05))
        mantle = S.blend(S.ellipsoid(0.13, 0.085, 0.12).move(0, 0.785, 0.0), S.ellipsoid(0.08, 0.085, 0.06).move(0, 0.715, 0.06), k=0.03)
        return coat_region(s, ragged(mantle), "mantle", 3)
    r.bone("torso", "pelvis", J["torso"], b_torso)

    # ---- head: round cranium, brow ridge, short muzzle, flat nose; bare pink face framed by cream fur, a dark cap
    def b_head():
        skull = S.ellipsoid(0.071, 0.068, 0.078).move(0, 0.94, 0.0)
        occ = S.ellipsoid(0.06, 0.055, 0.05).move(0, 0.928, -0.035)
        brow = S.ellipsoid(0.055, 0.016, 0.03).move(0, 0.957, 0.07)
        cheek = S.ellipsoid(0.026, 0.026, 0.028).move(0.034, 0.913, 0.058).mirror("x")
        muzzle = S.ellipsoid(0.034, 0.03, 0.026).move(0, 0.902, 0.074)
        lip = S.ellipsoid(0.029, 0.012, 0.013).move(0, 0.893, 0.089)
        s = S.blend(skull, occ, brow, cheek, muzzle, lip, k=0.018)
        s = s.cut(S.sphere(0.0152).move(0.026, 0.935, 0.0805).mirror("x"), k=0.006)         # eye sockets under the brow
        lids = S.sphere(0.0139).shell(0.0011).move(0.026, 0.935, 0.0815)
        lids = (lids & S.halfspace((0, -1, -0.25), (0, 0.9392, 0.0815))) | (lids & S.halfspace((0, 1, -0.15), (0, 0.9292, 0.0815)))
        s = s.add(lids.mirror("x"), k=0.004)                                              # upper and lower lids: the eye shows as an almond, not a ball
        nose = S.ellipsoid(0.0115, 0.005, 0.003).move(0, 0.9185, 0.0925)                    # broad, flat platyrrhine nose
        s = s.add(nose, k=0.009)
        s = s.cut(S.ellipsoid(0.003, 0.0014, 0.0026).rotate(y=55, z=-30).move(0.0072, 0.9175, 0.0955).mirror("x"), k=0.001)    # nostrils, wide apart, facing sideways
        philtrum = S.ellipsoid(0.0035, 0.009, 0.003).move(0, 0.903, 0.098)
        s = s.cut(philtrum, k=0.003)
        ear = S.ellipsoid(0.019, 0.022, 0.0085).rotate(y=-20).move(0.07, 0.93, -0.006).mirror("x")
        s = s.add(ear, k=0.01)
        s = s.cut(S.ellipsoid(0.01, 0.013, 0.004).rotate(y=-20).move(0.0755, 0.931, -0.001).mirror("x"), k=0.003)       # ear hollow
        s = coat("mantle", 4)(s)
        cap = ragged(S.halfspace((0, -1, 0.62), (0, 0.938, 0.0)) & S.sphere(0.2).move(0, 0.94, 0), 0.006, 0.01, 5)
        s = coat_region(s, cap, "cap", 5, 0.1)
        face = S.blend(S.ellipsoid(0.05, 0.026, 0.04).move(0, 0.937, 0.076), S.ellipsoid(0.036, 0.04, 0.04).move(0, 0.902, 0.08), k=0.012)
        s = s.region(face, "skin", fn=skin(1), rough=0.55)
        s = s.region(S.sphere(0.021).move(0.026, 0.935, 0.082).mirror("x"), "skin", fn=skin(2, "#b98470"), rough=0.5)     # a little darker round the eyes
        s = s.region(S.ellipsoid(0.013, 0.007, 0.007).move(0, 0.918, 0.096), "skin", fn=skin(3, "#b98270"), rough=0.45)    # nose
        s = s.region(S.capsule((-0.024, 0.8875, 0.09), (0.024, 0.8875, 0.09), 0.004), "mouth", "#3a201c", rough=0.4)
        s = s.region(S.ellipsoid(0.014, 0.017, 0.012).rotate(y=-20).move(0.074, 0.93, -0.002).mirror("x"), "skin", fn=skin(4, "#c88c78"), rough=0.6)
        return s.move(0, HEAD_DY, 0)
    r.bone("head", "torso", J["head"], b_head)

    # ---- jaw: a small receding chin and the lower lip
    def b_jaw():
        s = S.blend(S.ellipsoid(0.027, 0.016, 0.024).move(0, 0.878, 0.074), S.ellipsoid(0.022, 0.007, 0.011).move(0, 0.8835, 0.086), k=0.006)
        s = s.paint("skin", fn=skin(5), rough=0.55)
        return s.region(S.ellipsoid(0.022, 0.006, 0.011).move(0, 0.8845, 0.09), "mouth", "#4a2824", rough=0.35).move(0, HEAD_DY, 0)
    r.bone("jaw", "head", J["jaw"], b_jaw)

    # ---- eyes: dark brown, nearly no white showing (separate bones: look-at, blinks)
    for side, sx in (("l", 1), ("r", -1)):
        def b_eye(sx=sx):
            return S.eye(0.0124, look=(sx * -0.06, 0.0, 1), iris=c["iris"], pupil="#060404", sclera="#4a3024", iris_size=0.9,
                         pupil_size=0.36, glint=False).move(sx * 0.026, 0.935 + HEAD_DY, 0.0815)
        r.bone("eye_" + side, "head", J["eye_" + side], b_eye)

        def b_brow(sx=sx):
            return coat("mantle", 6)(S.ellipsoid(0.021, 0.0065, 0.011).rotate(z=sx * -8).move(sx * 0.027, 0.958 + HEAD_DY, 0.089))
        r.bone("brow_" + side, "head", J["brow_" + side], b_brow)

    # ---- arms: slender, as long as the legs; long-fingered dark hands with furred backs
    for side, sx in (("l", 1), ("r", -1)):
        ua, fa, ha = P("uarm_" + side), P("farm_" + side), P("hand_" + side)

        def b_uarm(ua=ua, fa=fa, sx=sx):
            arm = S.blend(S.cone_round(ua, fa, 0.038, 0.029), S.ellipsoid(0.034, 0.06, 0.034).move(*(ua + (fa - ua) * 0.4)),
                          S.sphere(0.046).move(*(ua + [sx * 0.004, 0.0, 0])), k=0.025)
            return coat_region(coat("fur", 8)(arm), ragged(S.sphere(0.072).move(*(ua + [sx * 0.008, 0.02, 0.0]))), "mantle", 9)
        r.bone("uarm_" + side, "torso", ua, b_uarm)

        def b_farm(fa=fa, ha=ha):
            return coat("limb", 10)(S.blend(S.cone_round(fa, ha, 0.03, 0.021), S.ellipsoid(0.03, 0.06, 0.029).move(*(fa + (ha - fa) * 0.3)), k=0.022))
        r.bone("farm_" + side, "uarm_" + side, fa, b_farm)

        def b_hand(ha=ha, sx=sx):
            palm = S.ellipsoid(0.02, 0.037, 0.028).move(*(ha + [0, -0.038, 0.006]))
            fingers = []
            for i, (dz, L) in enumerate(((-0.019, 0.05), (-0.006, 0.058), (0.007, 0.056), (0.019, 0.047))):
                b0 = ha + [0, -0.07, 0.006 + dz]
                tip = b0 + [sx * 0.009, -L, 0.014]
                mid = b0 + (tip - b0) * 0.5 + [sx * 0.002, 0, 0.007]
                fingers.append(S.chain([b0, mid, tip], [0.0082, 0.0072, 0.006], k=0.003))
            thumb = S.chain([ha + [0, -0.035, 0.03], ha + [sx * 0.004, -0.058, 0.05], ha + [sx * 0.006, -0.074, 0.058]], [0.0085, 0.007, 0.006])
            s = S.blend(palm, *fingers, thumb, k=0.007).paint("skin", fn=skin(10, dark_skin, 0.08), rough=0.6)
            back = S.ellipsoid(0.026, 0.05, 0.028).move(*(ha + [sx * 0.012, -0.03, -0.012]))
            return s.region(back, "hairy", fn=mottled(c["hairy"], sd + 11, 0.06, 0.05), rough=0.85, metal=mA)
        r.bone("hand_" + side, "farm_" + side, ha, b_hand)

    # ---- legs: muscular thighs, slender shins; feet are hands too (long toes, an opposable big toe)
    for side, sx in (("l", 1), ("r", -1)):
        th, sh, ft = P("thigh_" + side), P("shin_" + side), P("foot_" + side)

        def b_thigh(th=th, sh=sh):
            return coat("fur", 12)(S.blend(S.cone_round(th, sh, 0.05, 0.032), S.ellipsoid(0.048, 0.08, 0.05).move(*(th + (sh - th) * 0.35 + [0, 0, 0.005])), k=0.025))
        r.bone("thigh_" + side, "pelvis", th, b_thigh)

        def b_shin(sh=sh, ft=ft):
            return coat("limb", 13)(S.blend(S.cone_round(sh, ft, 0.032, 0.021), S.ellipsoid(0.028, 0.06, 0.032).move(*(sh + (ft - sh) * 0.3 + [0, 0, -0.008])), k=0.02))
        r.bone("shin_" + side, "thigh_" + side, sh, b_shin)

        def b_foot(ft=ft, sx=sx):
            sole = S.ellipsoid(0.03, 0.02, 0.07).move(*(ft + [0, -0.046, 0.04]))
            heel = S.sphere(0.027).move(*(ft + [0, -0.042, -0.012]))
            toes = [S.chain([ft + [sx * (-0.016 + 0.011 * i), -0.055, 0.1], ft + [sx * (-0.016 + 0.011 * i), -0.057, 0.13],
                             ft + [sx * (-0.016 + 0.011 * i), -0.062, 0.152]], [0.0075, 0.0068, 0.0058], k=0.002) for i in range(4)]
            bigtoe = S.chain([ft + [sx * 0.024, -0.05, 0.065], ft + [sx * 0.05, -0.056, 0.088], ft + [sx * 0.058, -0.06, 0.105]], [0.0095, 0.008, 0.007])
            s = S.blend(sole, heel, *toes, bigtoe, k=0.008).paint("skin", fn=skin(14, dark_skin, 0.08), rough=0.6)
            top = S.ellipsoid(0.03, 0.03, 0.06).move(*(ft + [0, -0.02, 0.02]))
            return s.region(top, "hairy", fn=mottled(c["hairy"], sd + 15, 0.06, 0.05), rough=0.85, metal=mA)
        r.bone("foot_" + side, "shin_" + side, ft, b_foot)

    # ---- tail: as long as head and body, thick at the root, the tip curled
    radii = [0.026, 0.022, 0.018, 0.015, 0.011]
    pts = [P("tail1"), P("tail2"), P("tail3"), P("tail4"), np.array([0, 0.76, -0.47])]
    for i in range(4):
        def b_tail(i=i):
            seg = S.cone_round(pts[i], pts[i + 1], radii[i], radii[i + 1])
            if i == 3:
                seg = S.blend(seg, S.chain([pts[4], [0, 0.81, -0.43], [0, 0.805, -0.39]], [0.011, 0.0095, 0.008], k=0.004), k=0.008)
            return coat("tail", 16 + i)(seg)
        r.bone(f"tail{i + 1}", "pelvis" if i == 0 else f"tail{i}", pts[i], b_tail)
    return r


# ------------------------------------------------------------------ outfits (extra bones, attached to the rig)
def outfit_bones(p, which, tintable=False):
    """Clothing and accessories as separate rigid sculpts: (name, parent, pivot, builder). The game toggles them;
    Pockets wears nothing by default."""
    red = "#ffffff" if tintable else "#d8322a"
    out = []
    hp, tp = np.array(J["head"], float), np.array(J["torso"], float)
    if which in ("street", "boss", "all"):
        # snapback cap, worn backwards over the fur
        def cap():
            crown = S.ellipsoid(0.098, 0.088, 0.1).move(0, 0.95, -0.006).shell(0.008).keep(S.halfspace((0, -1, 0.3), (0, 0.968, 0)))
            peak = S.box(0.1, 0.009, 0.075, 0.004).rotate(x=-12).move(0, 0.985, -0.125)
            btn = S.sphere(0.009).move(0, 1.038, -0.006)
            band = S.box(0.05, 0.02, 0.014, 0.003).move(0, 0.985, -0.093)
            return S.blend(crown, peak, btn, band, k=0.005).paint("cloth", red, rough=0.8).move(0, HEAD_DY, 0)
        out.append(("cap", "head", hp, cap))

        def bandana():
            s = S.torus(0.062, 0.018).move(0, 0.81, 0.012)
            knot = S.sphere(0.018).move(0, 0.792, 0.068)
            tails = S.blend(S.chain([(0.008, 0.792, 0.074), (0.028, 0.74, 0.088)], [0.011, 0.005]),
                            S.chain([(-0.008, 0.792, 0.074), (-0.02, 0.75, 0.09)], [0.011, 0.005]), k=0.007)
            return S.blend(s, knot, tails, k=0.007).paint("cloth", red, rough=0.85)
        out.append(("bandana", "torso", tp, bandana))
    if which in ("boss", "all"):
        def chain():
            s = S.torus(0.085, 0.008).rotate(x=35).move(0, 0.77, 0.035)
            medal = S.cylinder(0.022, 0.007, 0.003).rotate(x=80).move(0, 0.725, 0.095)
            return S.blend(s, medal, k=0.004).paint("gold", "#f2c23c", rough=0.25, metal=1.0)
        out.append(("chain", "torso", tp, chain))

        def shades():
            lens = S.ellipsoid(0.021, 0.014, 0.006).move(0.026, 0.937, 0.106).mirror("x")
            bridge = S.capsule((-0.006, 0.94, 0.108), (0.006, 0.94, 0.108), 0.0035)
            arm = S.capsule((0.046, 0.94, 0.098), (0.074, 0.94, 0.0), 0.003).mirror("x")
            return S.blend(lens, bridge, arm, k=0.003).paint("shade", "#15171c", rough=0.15, metal=0.3).move(0, HEAD_DY, 0)
        out.append(("shades", "head", hp, shades))

        def vest():
            body = (S.ellipsoid(0.13, 0.13, 0.118).move(0, 0.69, -0.008).shell(0.01)
                    & S.halfspace((0, 1, 0), (0, 0.79, 0)) & S.halfspace((0, -1, 0), (0, 0.57, 0)))
            body = body.cut(S.box(0.06, 0.3, 0.2).move(0, 0.68, 0.13))
            return body.paint("cloth2", "#ffffff" if tintable else "#f2e8d8", rough=0.9)
        out.append(("vest", "torso", tp, vest))
    return out


def make(p):
    r = rig(p)
    sc = r.sculpts()
    eyes = [sc.pop("eye_l"), sc.pop("eye_r")]
    head = S.blend(sc.pop("head"), sc.pop("jaw"), sc.pop("brow_l"), sc.pop("brow_r"), k=0.006)
    body = S.blend(*sc.values(), k=0.022)
    if not p.get("preview"):
        body = body.detail("fur", amp=0.0035, scale=0.016, axis=(0, 1, 0), seed=int(p["seed"]))
        head = head.detail("wrinkles", amp=0.0004, scale=0.005, axis=(1, 0, 0), seed=int(p["seed"]))
    body = S.blend(body, head, k=0.014).add(*eyes, k=0.0)
    extra = [b[3]() for b in outfit_bones(p, p["outfit"])]
    if extra:
        body = body.add(*extra, k=0.0)
    return body
