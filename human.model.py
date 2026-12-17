"""Humans of Port Mango: one rig for pedestrians and Animal Control wranglers (tinted shirt / pants / skin in the
game, outfit bones toggled per role: wrangler cap + utility vest, containment helmet, tourist hat, cop-style
shades). Stylised proportions: big head, long legs, simple mitten hands.
Try:  forge.py look examples/primate-suspect/human.model.py --all-variants"""
import numpy as np
import forge3d as G
import forge_sculpt as S
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from rigkit import Rig, mottled

HERO = {"tris": 6000, "tex": 512}
PARAMS = {"skin": "#d9a98a", "shirt": "#3a7fc8", "pants": "#2c3440", "hair": "#3a2a1e", "role": "ped", "preview": 0}
VARIANTS = {
    "wrangler": {"role": "wrangler", "shirt": "#2a8f8c", "pants": "#2b2f36", "hair": "#2a1d14"},
    "containment": {"role": "containment", "shirt": "#1f3b48", "pants": "#1f3b48"},
    "tourist": {"role": "tourist", "shirt": "#f0b030", "pants": "#e8e0c8", "skin": "#e8b8a0"},
}
GALLERY_VARIANTS = ["default", "wrangler", "containment"]

J = {"pelvis": (0, 0.95, 0), "torso": (0, 1.0, 0), "head": (0, 1.48, 0.0),
     "uarm_l": (0.2, 1.42, 0), "farm_l": (0.23, 1.14, 0.01), "hand_l": (0.25, 0.88, 0.03),
     "uarm_r": (-0.2, 1.42, 0), "farm_r": (-0.23, 1.14, 0.01), "hand_r": (-0.25, 0.88, 0.03),
     "thigh_l": (0.1, 0.92, 0), "shin_l": (0.11, 0.5, 0.0), "foot_l": (0.11, 0.08, 0.0),
     "thigh_r": (-0.1, 0.92, 0), "shin_r": (-0.11, 0.5, 0.0), "foot_r": (-0.11, 0.08, 0.0)}
TINTABLE = {"shirt": "#ffffff", "pants": "#ffffff", "skin": "#ffffff"}


def colours(p, tintable=False):
    c = {"skin": p["skin"], "shirt": p["shirt"], "pants": p["pants"], "hair": p["hair"]}
    if tintable:
        c.update(TINTABLE)
    return c


def rig(p, tintable=False):
    c = colours(p, tintable)
    # colour masks for the game's skinned mesh (baked into the metal channel): shirt -> tint A, pants -> tint B, skin -> tint C
    MS, MP, MK = (0.35, 0.55, 0.9) if tintable else (0.0, 0.0, 0.0)
    skin_fn = lambda s=0: mottled(c["skin"], 70 + s, 0.03, 0.05)

    class _Sk:       # paint helper keeping the old call style: skin(n) -> fn
        pass
    skin = skin_fn
    r = Rig("human")
    P = lambda k: np.array(J[k], float)
    pants = lambda sd: sd.paint("pants", c["pants"], rough=0.9, metal=MP)
    shirt = lambda sd: sd.paint("shirt", c["shirt"], rough=0.9, metal=MS)
    skinp = lambda sd, n=0: sd.paint("skin", fn=skin(n), rough=0.6, metal=MK)

    r.bone("pelvis", None, J["pelvis"], lambda: pants(S.ellipsoid(0.17, 0.12, 0.13).move(0, 0.95, 0)))

    def b_torso():
        belly = S.ellipsoid(0.17, 0.2, 0.13).move(0, 1.12, 0)
        chest = S.ellipsoid(0.21, 0.17, 0.14).move(0, 1.3, 0)
        sh = S.capsule((-0.19, 1.41, 0), (0.19, 1.41, 0), 0.07)
        s = shirt(S.blend(belly, chest, sh, k=0.06))
        s = s.region(S.box(0.07, 0.07, 0.12).rotate(z=45).move(0, 1.455, 0.08), "skin", fn=skin(1), rough=0.6, metal=MK)     # V-neck
        neck = skinp(S.capsule((0, 1.4, 0), (0, 1.5, 0), 0.055), 1)
        return s.add(neck, k=0.02)
    r.bone("torso", "pelvis", J["torso"], b_torso)

    def b_head():
        sk = S.ellipsoid(0.12, 0.14, 0.125).move(0, 1.62, 0.0)
        jaw = S.ellipsoid(0.1, 0.09, 0.1).move(0, 1.56, 0.02)
        nose = S.ellipsoid(0.02, 0.025, 0.025).move(0, 1.6, 0.125)
        ear = S.ellipsoid(0.018, 0.035, 0.025).move(0.12, 1.61, 0).mirror("x")
        s = skinp(S.blend(sk, jaw, nose, ear, k=0.03), 2)
        hair = (S.ellipsoid(0.128, 0.13, 0.13).move(0, 1.655, -0.012) & S.halfspace((0, -1, 0.25), (0, 1.655, 0))) | \
               (S.ellipsoid(0.13, 0.12, 0.08).move(0, 1.62, -0.07))
        s = s.add(hair.paint("hair", c["hair"], rough=0.8), k=0.0)
        # eyes: white, iris, a dark pupil dot; brows; lips
        s = s.region(S.ellipsoid(0.024, 0.016, 0.02).move(0.045, 1.628, 0.112).mirror("x"), "eye", "#f4f2ec", rough=0.2)
        s = s.region(S.sphere(0.0105).move(0.045, 1.628, 0.124).mirror("x"), "iris", "#3a2a1c", rough=0.15)
        s = s.region(S.capsule((0.028, 1.656, 0.115), (0.064, 1.652, 0.105), 0.006).mirror("x"), "hair", c["hair"], rough=0.8)
        s = s.region(S.capsule((-0.03, 1.556, 0.112), (0.03, 1.556, 0.112), 0.007), "lips", "#9a4a46", rough=0.45)
        return s
    r.bone("head", "torso", J["head"], b_head)

    for side, sx in (("l", 1), ("r", -1)):
        ua, fa, ha = P("uarm_" + side), P("farm_" + side), P("hand_" + side)
        r.bone("uarm_" + side, "torso", ua, lambda ua=ua, fa=fa: shirt(S.blend(S.cone_round(ua, fa, 0.06, 0.048), S.sphere(0.068).move(*ua), k=0.03)))
        r.bone("farm_" + side, "uarm_" + side, fa, lambda fa=fa, ha=ha: skinp(S.cone_round(fa, ha, 0.047, 0.038), 3))
        r.bone("hand_" + side, "farm_" + side, ha, lambda ha=ha, sx=sx: S.blend(S.ellipsoid(0.035, 0.07, 0.045).move(*(ha + [0, -0.06, 0.01])),
                                                                              S.capsule(ha + [0, -0.04, 0.04], ha + [0, -0.075, 0.065], 0.013), k=0.012).paint("skin", fn=skin(4), rough=0.6, metal=MK))
        th, sh, ft = P("thigh_" + side), P("shin_" + side), P("foot_" + side)
        r.bone("thigh_" + side, "pelvis", th, lambda th=th, sh=sh: pants(S.cone_round(th, sh, 0.085, 0.06)))
        r.bone("shin_" + side, "thigh_" + side, sh, lambda sh=sh, ft=ft: pants(S.cone_round(sh, ft, 0.058, 0.045)))
        r.bone("foot_" + side, "shin_" + side, ft, lambda ft=ft: S.blend(S.ellipsoid(0.05, 0.04, 0.13).move(*(ft + [0, -0.04, 0.06])), S.sphere(0.045).move(*(ft + [0, -0.035, -0.02])), k=0.02)
                                                                     .paint("shoe", "#2a2622", rough=0.6))
    return r


def outfit_bones(p, which, tintable=False):
    c = colours(p, tintable)
    hp, tp = np.array(J["head"], float), np.array(J["torso"], float)
    out = []
    if which in ("wrangler", "all"):
        def cap():
            crown = S.sphere(0.133).move(0, 1.62, 0.0).shell(0.012).keep(S.halfspace((0, -1, 0), (0, 1.67, 0)))
            peak = S.box(0.14, 0.012, 0.11, 0.005).rotate(x=8).move(0, 1.68, 0.16)
            return S.blend(crown, peak, k=0.006).paint("uniform", "#1f6f6c", rough=0.85)
        out.append(("cap", "head", hp, cap))

        def vest():
            v = (S.ellipsoid(0.225, 0.2, 0.155).move(0, 1.28, 0).shell(0.012) & S.halfspace((0, 1, 0), (0, 1.4, 0)) & S.halfspace((0, -1, 0), (0, 1.1, 0)))
            v = v.cut(S.box(0.1, 0.4, 0.2).move(0, 1.28, 0.17))
            v = v.paint("uniform", "#f2a21a", rough=0.9)
            v = v.region(S.box(0.5, 0.025, 0.4).move(0, 1.22, 0), "reflect", "#e8e8e0", rough=0.3)
            v = v.region(S.box(0.5, 0.025, 0.4).move(0, 1.33, 0), "reflect", "#e8e8e0", rough=0.3)
            belt = S.torus(0.185, 0.025).move(0, 0.99, 0).paint("belt", "#2a2622", rough=0.7)
            pouch = S.box(0.08, 0.09, 0.05, 0.015).move(0.14, 0.96, 0.1).mirror("x").paint("belt", "#2a2622", rough=0.7)
            return S.blend(v, belt, pouch, k=0.0)
        out.append(("vest", "torso", tp, vest))
    if which in ("containment", "all"):
        def helmet():
            h = S.sphere(0.15).move(0, 1.63, 0.0).shell(0.014).keep(S.halfspace((0, -1, 0), (0, 1.57, 0)))
            visor = S.ellipsoid(0.125, 0.06, 0.07).move(0, 1.62, 0.1).paint("visor", "#1a2a30", rough=0.1, metal=0.4)
            lamp = S.box(0.05, 0.03, 0.03, 0.01).move(0, 1.72, 0.12).paint("lamp", "#ffd080", rough=0.3, emissive=1.5)
            return S.blend(h.paint("armor", "#2b3f4a", rough=0.5, metal=0.3), visor, lamp, k=0.0)
        out.append(("helmet", "head", hp, helmet))

        def armor():
            a = (S.ellipsoid(0.235, 0.21, 0.165).move(0, 1.28, 0).shell(0.015) & S.halfspace((0, 1, 0), (0, 1.42, 0)) & S.halfspace((0, -1, 0), (0, 1.08, 0)))
            a = a.paint("armor", "#2b3f4a", rough=0.5, metal=0.3)
            a = a.region(S.box(0.12, 0.08, 0.3).move(0, 1.3, 0.1), "lamp", "#49d6cf", rough=0.3, emissive=0.8)
            pads = S.sphere(0.09).move(0.2, 1.42, 0).mirror("x").paint("armor", "#2b3f4a", rough=0.5, metal=0.3)
            return S.blend(a, pads, k=0.0)
        out.append(("armor", "torso", tp, armor))
    if which in ("tourist", "all"):
        def hat():
            brim = S.cylinder(0.2, 0.012, 0.004).move(0, 1.7, 0)
            top = S.cylinder(0.12, 0.09, 0.02).move(0, 1.74, 0)
            return S.blend(brim, top, k=0.0).paint("straw", "#e2c98a", rough=0.95)
        out.append(("hat", "head", hp, hat))
    if which in ("shades", "all"):
        def shades():
            lens = S.ellipsoid(0.04, 0.025, 0.012).move(0.045, 1.63, 0.125).mirror("x")
            arm = S.capsule((0.08, 1.63, 0.11), (0.12, 1.63, 0.0), 0.005).mirror("x")
            return S.blend(lens, arm, S.capsule((-0.012, 1.632, 0.128), (0.012, 1.632, 0.128), 0.005), k=0.003).paint("shade", "#15171c", rough=0.15, metal=0.3)
        out.append(("shades", "head", hp, shades))
    return out


def make(p):
    r = rig(p)
    body = r.whole(k=0.02)
    extra = [b[3]() for b in outfit_bones(p, p["role"])]
    return body.add(*extra, k=0.0) if extra else body
