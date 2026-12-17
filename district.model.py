"""A slice of Port Mango for review renders, built from the same layout the game uses (ps_world.generate) and the
same kit (ps_kit.GAME_MODELS). Pick a district and a radius; everything inside is composed into one scene.
Try:  forge.py view examples/primate-suspect/district.model.py --camera street --light sunset --size 1280x720
      forge.py view examples/primate-suspect/district.model.py --variant beach --camera drone --light day
      forge.py view examples/primate-suspect/district.model.py --variant docks --camera drone --light night
      forge.py budget examples/primate-suspect/district.model.py"""
import math
import sys
import pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import numpy as np
from forge3d import *
import ps_world as W
import ps_kit as K

PARAMS = {"cx": -30.0, "cz": -300.0, "radius": 70.0, "ground": 1}
VARIANTS = {"beach": {"cx": 330.0, "cz": -110.0, "radius": 80.0}, "docks": {"cx": 250.0, "cz": 380.0, "radius": 90.0},
            "park": {"cx": 30.0, "cz": 90.0, "radius": 80.0}, "estates": {"cx": -330.0, "cz": -40.0, "radius": 80.0},
            "swamp": {"cx": -300.0, "cz": 400.0, "radius": 80.0}}
CAMERAS = {"street": {"eye": (-60.0, 1.7, -262.0), "target": (-60.0, 5.0, -330.0), "fov": 62, "fog": 0.006},
           "drone": {"eye": (-30.0, 60.0, -235.0), "target": (-30.0, 0.0, -310.0), "fov": 55, "fog": 0.003},
           "rooftop": {"eye": (-60.0, 22.0, -236.0), "target": (-30.0, 6.0, -310.0), "fov": 55, "fog": 0.004}}
GALLERY_VARIANTS = []
_CACHE = {}


def asset(aid):
    if aid not in _CACHE:
        fn = K.GAME_MODELS[aid][0]
        m = fn()
        if not isinstance(m, Model):
            m = m.mesh(64)
        _CACHE[aid] = m
    return _CACHE[aid]


def make(p):
    cx, cz, R = float(p["cx"]), float(p["cz"]), float(p["radius"])
    world = W.generate()
    m = Model("district")
    if p["ground"]:
        m.mat("ground", "#8d8d8a", rough=0.95)
        m.mat("sand", "#e6d39a", rough=0.95)
        m.mat("grass", "#5f8f55", rough=0.95)
        d = W.district_at(cx, cz)
        g = box(R * 2.2, 0.05, R * 2.2).move(cx, -0.03 + W.height(cx, cz), cz)
        m.add(g, "sand" if d == "beach" else "grass" if d in ("estates", "park") else "ground", name="ground")
    groups = {}
    for rec in world["places"]:
        aid, x, y, z, yaw, sc = rec[:6]
        if math.hypot(x - cx, z - cz) > R or aid not in K.GAME_MODELS:
            continue
        groups.setdefault(aid, []).append(trs((x, y, z), (0, yaw, 0), sc))
    for aid, ts in groups.items():
        src = asset(aid)
        m.add_instances(src, ts, name=aid)
    # roads under the slice
    rd = asset("road_seg")
    for r in world["roads"]:
        if r[0] == "ns" and abs(r[1] - cx) < R:
            for z in np.arange(r[2], r[3], 52.0):
                if abs(z + 26 - cz) < R + 26:
                    m.add_instances(rd, [trs((r[1], 0.02, z + 26), (0, 0, 0), 1.0)], name="road")
        elif r[0] == "ew" and abs(r[1] - cz) < R:
            for x in np.arange(r[2], r[3], 52.0):
                if abs(x + 26 - cx) < R + 26:
                    m.add_instances(rd, [trs((x + 26, 0.02, r[1]), (0, 90, 0), 1.0)], name="road")
    return m
