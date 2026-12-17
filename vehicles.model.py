"""Vehicles of Port Mango. The Animal Control van is the flagship hard-surface sculpt (hull and cab blended, caged
rear windows, roof light bar, teal stripe). The rest are kit-built: sedan / taxi / suv bodies from forge_props
(wheels split out so the game can spin and steer them), a scooter, a golf cart, a box delivery truck, an airboat
and the Animal Control dart drone. Every vehicle faces +Z, stands on y = 0, and the game adds the wheels at
WHEELS[kind] (x, y, z, radius).
Try:  forge.py hero examples/primate-suspect/vehicles.model.py      (the van)
      forge.py look examples/primate-suspect/vehicles.model.py --variant truck"""
import math
import numpy as np
import forge3d as G
from forge3d import *
import forge_sculpt as S
import forge_props as PR

HERO = {"tris": 9000, "tex": 1024, "crease": 50}
PARAMS = {"kind": "van", "paint": "#f2f2ee", "stripe": "#1f8f8c", "preview": 0}
VARIANTS = {"sedan": {"kind": "sedan"}, "taxi": {"kind": "taxi"}, "suv": {"kind": "suv"}, "scooter": {"kind": "scooter"},
            "cart": {"kind": "cart"}, "truck": {"kind": "truck"}, "airboat": {"kind": "airboat"}, "drone": {"kind": "drone"},
            "wheel": {"kind": "wheel"}}
GALLERY_VARIANTS = ["default", "truck", "scooter", "airboat", "drone"]

# wheel placements per kind: (x, y, z, radius, width)
WHEELS = {
    "van": [(sx * 0.9, 0.4, sz, 0.4, 0.26) for sx in (-1, 1) for sz in (1.55, -1.45)],
    "sedan": [(sx * 0.8, 0.34, sz * 4.4 * 0.32, 0.34, 0.24) for sx in (-1, 1) for sz in (-1, 1)],
    "taxi": [(sx * 0.8, 0.34, sz * 4.4 * 0.32, 0.34, 0.24) for sx in (-1, 1) for sz in (-1, 1)],
    "suv": [(sx * 0.85, 0.4, sz * 4.7 * 0.32, 0.4, 0.26) for sx in (-1, 1) for sz in (-1, 1)],
    "scooter": [(0, 0.22, 0.62, 0.22, 0.09), (0, 0.22, -0.55, 0.22, 0.11)],
    "cart": [(sx * 0.5, 0.24, sz, 0.24, 0.18) for sx in (-1, 1) for sz in (0.75, -0.75)],
    "truck": [(sx * 0.95, 0.45, sz, 0.45, 0.3) for sx in (-1, 1) for sz in (2.3, -1.6)],
    "airboat": [], "drone": [],
}


def wheel(r=0.36, w=0.24):
    m = Model("wheel")
    m.mat("tyre", "#1c1c1e", rough=0.9)
    m.mat("rim", "#b8bcc4", metal=1.0, rough=0.35)
    m.add(cylinder(r, w, 18).rotate(z=90), "tyre", name="tyre")
    m.add(cylinder(r * 0.6, w * 1.04, 12).rotate(z=90), "rim", name="rim")
    for i in range(5):
        m.add(box(w * 1.06, r * 0.1, r * 0.95).rotate(x=i * 36), "rim", name="spoke")
    return m


def strip_wheels(m):
    m.parts = [p for p in m.parts if p.mat not in ("tyre", "rim")]
    return m


def van(p):
    """Animal Control wrangler van: sculpted."""
    L, W = 5.4, 2.05
    hull = S.box(W, 1.0, L, 0.14).move(0, 1.05, 0)
    cab = S.box(W * 0.96, 0.9, 2.0, 0.18).move(0, 1.75, 1.2)
    cab = cab.cut(S.halfspace((0, -0.75, -1), (0, 1.9, 1.95)), k=0.1)            # windscreen rake
    rear = S.box(W * 0.98, 1.1, 3.4, 0.12).move(0, 1.75, -1.0)
    body = S.blend(hull, cab, rear, k=0.15)
    body = body.cut(S.halfspace((0, -0.4, -1), (0, 0.6, L / 2 - 0.1)), k=0.1)     # nose
    for x, y, z, r, w in WHEELS["van"]:
        body = body.cut(S.cylinder(r + 0.1, 0.5).rotate(z=90).move(x * 1.05, y, z), k=0.04)
    body = body.paint("paint", p["paint"], rough=0.3, metal=0.4)
    body = body.region(S.box(W * 1.2, 0.28, L * 1.1).move(0, 1.35, 0), "stripe", p["stripe"], rough=0.35, metal=0.3)
    body = body.region(S.box(W * 1.2, 0.5, 1.4, 0.05).move(0, 1.9, 1.25), "glass", "#16202c", rough=0.05, metal=0.4)
    for sx in (-1, 1):
        body = body.region(S.box(0.08, 0.55, 1.1, 0.04).move(sx * W / 2, 1.95, -0.9), "glass", "#16202c", rough=0.05, metal=0.4)
        body = body.region(S.ellipsoid(0.22, 0.12, 0.15).move(sx * 0.7, 1.1, L / 2 - 0.05), "lamp", "#fff4d8", rough=0.1, emissive=0.9)
        body = body.region(S.box(0.3, 0.14, 0.2).move(sx * 0.75, 1.25, -L / 2 + 0.05), "taillamp", "#ff2020", rough=0.1, emissive=0.9)
    body = body.region(S.box(1.2, 0.14, 0.4).move(0, 0.75, L / 2 - 0.05), "trim", "#2a2a2e", rough=0.6)
    body = body.region(S.box(0.9, 0.22, 0.3).move(0, 1.0, L / 2), "pawlogo", "#1f8f8c", rough=0.4)
    van = body
    # cage bars on the rear side windows, roof light bar, bull bar, step
    for sx in (-1, 1):
        for i in range(5):
            van = van.add(S.capsule((sx * (W / 2 + 0.02), 1.7, -1.4 + i * 0.25), (sx * (W / 2 + 0.02), 2.2, -1.4 + i * 0.25), 0.012)
                          .paint("bars", "#2a2a2e", metal=0.7, rough=0.5))
    lb = S.box(0.5, 0.14, 0.3, 0.05)
    van = van.add(S.box(1.4, 0.08, 0.36, 0.03).move(0, 2.34, 1.0).paint("bars", "#2a2a2e", metal=0.7, rough=0.5),
                  lb.move(-0.34, 2.44, 1.0).paint("lightbar", "#ff8c1a", rough=0.15, emissive=0.9),
                  lb.move(0.34, 2.44, 1.0).paint("lightbar2", "#2ad0ff", rough=0.15, emissive=0.9))
    van = van.add(S.capsule((-0.85, 0.75, L / 2 + 0.1), (0.85, 0.75, L / 2 + 0.1), 0.05).paint("bars", "#2a2a2e", metal=0.7, rough=0.5))
    van = van.add(S.box(0.3, 0.06, 0.4).move(0, 0.55, L / 2 + 0.2).paint("bars", "#2a2a2e", metal=0.7, rough=0.5))
    for sx in (-1, 1):
        van = van.add(S.ellipsoid(0.1, 0.09, 0.14).move(sx * 1.08, 1.75, 1.5).paint("paint", p["paint"], rough=0.3, metal=0.4), k=0.04)
    # rear doors seam + handle
    van = van.region(S.box(0.02, 1.0, 0.3).move(0, 1.6, -L / 2), "trim", "#2a2a2e", rough=0.6)
    van = van.region(S.box(0.3, 0.05, 0.2).move(0.3, 1.4, -L / 2), "bars", "#2a2a2e", rough=0.5)
    return van


def scooter():
    m = Model("scooter")
    m.mat("paint", "#e84a6a", rough=0.3, metal=0.3)
    m.mat("trim", "#2a2a2e", rough=0.6)
    m.mat("chrome", "#c8ccd4", metal=1.0, rough=0.25)
    m.mat("lamp", "#fff4d8", emissive=("#fff4d8", 0.8), rough=0.2)
    m.add(rounded_box(0.42, 0.3, 0.9, 0.08, 2).move(0, 0.45, -0.2), "paint", name="body")
    m.add(rounded_box(0.36, 0.08, 0.6, 0.03, 1).move(0, 0.66, -0.35), "trim", name="seat")
    m.add(box(0.36, 0.04, 0.5).move(0, 0.3, 0.1), "trim", name="floor")
    m.add(tube([(0, 0.35, 0.3), (0, 0.9, 0.5)], 0.04, 10), "paint", name="column")
    m.add(rounded_box(0.3, 0.5, 0.2, 0.06, 2).rotate(x=20).move(0, 0.72, 0.52), "paint", name="shield")
    m.add(tube([(-0.3, 1.0, 0.45), (0, 0.98, 0.5), (0.3, 1.0, 0.45)], 0.02, 8), "chrome", name="bars")
    m.add(tube([(0, 0.22, 0.62), (0, 0.6, 0.52)], 0.025, 8), "chrome", name="fork")
    m.add(tube([(0, 0.22, -0.55), (0, 0.45, -0.3)], 0.03, 8), "trim", name="swingarm")
    m.add(sphere(0.07, 12, 6).move(0, 0.85, 0.6), "lamp", name="lamp")
    m.add(cylinder(0.08, 0.06, 12).rotate(z=90).scale(1, 1, 0.5).move(0, 0.5, -0.2), "chrome", name="hub")
    return m


def cart():
    m = Model("cart")
    m.mat("paint", "#f0f0ec", rough=0.35, metal=0.2)
    m.mat("trim", "#2a2a2e", rough=0.7)
    m.mat("seat", "#c8402a", rough=0.8)
    m.mat("chrome", "#c8ccd4", metal=1.0, rough=0.3)
    m.add(rounded_box(1.2, 0.3, 2.2, 0.06, 2).move(0, 0.4, 0), "paint", name="chassis")
    m.add(rounded_box(1.1, 0.5, 0.6, 0.05, 1).move(0, 0.75, -0.45), "paint", name="seatbox")
    m.add(rounded_box(1.1, 0.14, 0.7, 0.04, 1).move(0, 0.95, -0.35), "seat", name="seat")
    m.add(rounded_box(1.1, 0.5, 0.12, 0.04, 1).rotate(x=-10).move(0, 1.25, -0.72), "seat", name="backrest")
    m.add(rounded_box(1.15, 0.4, 0.6, 0.08, 2).rotate(x=20).move(0, 0.7, 0.85), "paint", name="hood")
    for sx in (-1, 1):
        m.add(tube([(sx * 0.55, 0.5, 0.75), (sx * 0.55, 1.7, 0.55), (sx * 0.55, 1.75, -0.9), (sx * 0.55, 0.6, -1.0)], 0.03, 8), "chrome", name="frame")
    m.add(rounded_box(1.3, 0.05, 1.6, 0.02, 1).move(0, 1.78, -0.15), "paint", name="roof")
    m.add(tube([(0, 0.65, 0.25), (0, 1.05, 0.45)], 0.03, 8), "trim", name="column")
    m.add(torus(0.17, 0.02, 16, 6).rotate(x=-60).move(0, 1.08, 0.45), "trim", name="wheel")
    m.add(box(1.1, 0.25, 0.3).move(0, 0.65, -1.0), "trim", name="bagrack")
    return m


def truck():
    m = Model("truck")
    m.mat("paint", "#f0d040", rough=0.35, metal=0.3)
    m.mat("boxwhite", "#eeeeea", rough=0.5, metal=0.2)
    m.mat("trim", "#2a2a2e", rough=0.6)
    m.mat("glass", "#1c2834", metal=0.3, rough=0.05)
    m.mat("lamp", "#fff4d8", emissive=("#fff4d8", 0.8), rough=0.2)
    m.mat("tail", "#b01010", emissive=("#ff2020", 0.6), rough=0.2)
    import importlib.util, pathlib
    spec = importlib.util.spec_from_file_location("ps_props_mod", pathlib.Path(__file__).resolve().parent / "props.model.py")
    PM = importlib.util.module_from_spec(spec); spec.loader.exec_module(PM)
    tx, v0, v1 = PM.text_tex("PRIME-ATE DELIVERY", "#eeeeea", "#d83a2a", 0.0, aspect=4.0)
    m.mat("sign", "#ffffff", tex=tx, rough=None)
    L = 7.2
    m.add(rounded_box(2.1, 0.5, L, 0.08, 1).move(0, 0.75, 0), "trim", name="chassis")
    m.add(rounded_box(2.2, 1.5, 2.0, 0.15, 2).move(0, 1.55, L / 2 - 1.1), "paint", name="cab")
    m.add(rounded_box(2.1, 0.7, 0.3, 0.05, 1).move(0, 1.85, L / 2 - 0.15), "glass", name="windscreen")
    bx = rounded_box(2.3, 2.3, 4.6, 0.06, 1).move(0, 2.15, -L / 2 + 2.4)
    bx.uv("box")
    m.add(bx, "boxwhite", name="box")
    zc = -L / 2 + 2.4
    for sx in (-1, 1):
        m.add(PM.sign_quad(3.6, 0.9, v0, v1).rotate(y=sx * 90).move(sx * 1.17, 1.85, zc), "sign", name="sign")
    for sx in (-1, 1):
        m.add(box(0.4, 0.16, 0.05).move(sx * 0.7, 1.15, L / 2 + 0.01), "lamp", name="lamp")
        m.add(box(0.3, 0.12, 0.05).move(sx * 0.9, 1.1, -L / 2 - 0.01), "tail", name="tail")
        m.add(box(0.1, 0.25, 0.3).move(sx * 1.15, 1.9, L / 2 - 1.2), "trim", name="mirror")
    m.add(rounded_box(2.2, 0.2, 0.2, 0.05, 1).move(0, 0.6, L / 2 + 0.05), "trim", name="bumper")
    m.add(box(1.9, 2.0, 0.06).move(0, 2.05, -L / 2 + 0.1), "trim", name="rolldoor")
    return m


def airboat():
    m = Model("airboat")
    m.mat("hull", "#8ab8c8", rough=0.4, metal=0.3)
    m.mat("trim", "#2a2a2e", rough=0.6)
    m.mat("chrome", "#c8ccd4", metal=1.0, rough=0.3)
    m.mat("seat", "#c84a2a", rough=0.8)
    hull = rounded_box(2.0, 0.5, 4.4, 0.12, 2).move(0, 0.3, 0)
    hull.taper(0.75, axis="z")
    m.add(hull, "hull", name="hull")
    m.add(box(1.9, 0.04, 4.0).move(0, 0.56, -0.2), "trim", name="deck")
    m.add(rounded_box(0.8, 0.5, 0.7, 0.04, 1).move(0, 0.85, -0.6), "seat", name="seat")
    m.add(rounded_box(0.8, 0.4, 0.1, 0.03, 1).move(0, 1.2, -0.95), "seat", name="back")
    for sx in (-1, 1):
        m.add(tube([(sx * 0.3, 0.55, -1.6), (sx * 0.3, 1.5, -1.7)], 0.03, 8), "chrome", name="frame")
    m.add(torus(0.9, 0.05, 28, 8).rotate(x=90).move(0, 1.45, -1.75), "chrome", name="cage")
    for i in range(8):
        m.add(box(0.05, 1.7, 0.03).rotate(z=i * 22.5).move(0, 1.45, -1.75), "trim", name="mesh")
    m.add(cylinder(0.12, 0.3, 12).rotate(x=90).move(0, 1.45, -1.75), "trim", name="hub")
    for i in range(3):
        m.add(box(0.14, 0.8, 0.03).move(0, 1.85, -1.78).rotate(z=i * 120, about=(0, 1.45, -1.78)), "chrome", name="prop")
    m.add(rounded_box(0.6, 0.5, 0.5, 0.05, 1).move(0, 0.85, -1.4), "trim", name="engine")
    m.add(tube([(0, 0.6, 0.6), (0, 1.1, 0.5)], 0.025, 8), "chrome", name="stick")
    return m


def drone():
    m = Model("drone")
    m.mat("shell", "#f0f0ec", rough=0.35, metal=0.3)
    m.mat("trim", "#1f8f8c", rough=0.5)
    m.mat("dark", "#2a2a2e", rough=0.6)
    m.mat("lens", "#1a2a30", rough=0.1, metal=0.4)
    m.mat("led", "#ff3030", emissive=("#ff3030", 2.0), rough=0.3)
    m.mat("spot", "#fff4d8", emissive=("#fff4d8", 2.5), rough=0.2)
    m.add(rounded_box(0.5, 0.18, 0.5, 0.06, 2).move(0, 0.5, 0), "shell", name="body")
    m.add(box(0.52, 0.04, 0.52).move(0, 0.5, 0), "trim", name="band")
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(tube([(sx * 0.2, 0.5, sz * 0.2), (sx * 0.5, 0.52, sz * 0.5)], 0.02, 8), "dark", name="arm")
            m.add(cylinder(0.04, 0.05, 10).move(sx * 0.5, 0.55, sz * 0.5), "dark", name="motor")
            m.add(torus(0.22, 0.012, 20, 6).move(sx * 0.5, 0.6, sz * 0.5), "trim", name="guard")
    m.add(sphere(0.07, 14, 8).move(0, 0.38, 0.12), "lens", name="camera")
    m.add(sphere(0.045, 10, 6).move(0, 0.36, 0.0), "spot", name="spot")
    m.add(box(0.1, 0.03, 0.03).move(0, 0.6, 0.22), "led", name="led")
    m.add(cylinder(0.02, 0.4, 8).rotate(x=90).move(0, 0.42, -0.1), "dark", name="dart_tube")
    return m


def rotor():
    m = Model("rotor")
    m.mat("blade", "#444448", rough=0.5)
    for i in range(2):
        m.add(box(0.4, 0.008, 0.04).rotate(y=i * 90), "blade", name="blade")
    return m


KIT_CARS = {"sedan": lambda: strip_wheels(PR.car("red", "sedan")), "taxi": lambda: strip_wheels(PR.car("yellow", "taxi")),
            "suv": lambda: strip_wheels(PR.car("blue", "suv"))}


def make(p):
    k = p["kind"]
    if k == "van":
        return van(p)
    if k in KIT_CARS:
        m = KIT_CARS[k]()
        for x, y, z, r, w in WHEELS[k]:
            m.add(wheel(r, w).move(x, y, z))
        return m
    fn = {"scooter": scooter, "cart": cart, "truck": truck, "airboat": airboat, "drone": drone, "wheel": wheel}[k]
    m = fn()
    for x, y, z, r, w in WHEELS.get(k, []):
        m.add(wheel(r, w).move(x, y, z))
    if k == "drone":
        for sx in (-1, 1):
            for sz in (-1, 1):
                m.add(rotor().move(sx * 0.5, 0.6, sz * 0.5))
    return m
