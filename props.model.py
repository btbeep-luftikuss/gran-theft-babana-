"""Port Mango prop kit: hideouts (treehouse, pipe den, rooftop water-tower nest, billboard camp), loot (luxury bag,
phone, jewel box, watch, briefcase, trophy, laptop, golden banana), tools (slingshot, catch pole, net launcher,
dart), and the city dressing (containers, crane, warehouse, pier, lifeguard tower, umbrellas, market stall,
house, mansion, pool, fence, dumpster, ATM, vending machine, neon banana sign, highway deck and pillars, bus stop,
boardwalk, mangrove). Everything stands on y = 0 and faces +Z.
Try:  forge.py look examples/primate-suspect/props.model.py --variant treehouse
      forge.py gallery examples/primate-suspect/ --light sunset"""
import math
import numpy as np
import forge3d as G
from forge3d import *
import forge_sculpt as S
import forge_props as PR
import forge_veg as VG

PARAMS = {"kind": "treehouse"}
KINDS = ["treehouse", "pipeden", "watertower", "billboard", "handbag", "phone", "jewelbox", "watch", "briefcase", "trophy",
         "laptop", "goldbanana", "banana", "coconut", "cashbag", "slingshot", "catchpole", "netlauncher", "net", "dart",
         "container", "crane", "warehouse", "pier", "lifeguard", "umbrella", "stall", "house", "mansion", "pool", "fence",
         "dumpster", "atm", "vending", "neonbanana", "highway", "pillar", "busstop", "boardwalk", "mangrove", "palm", "bush",
         "rock", "ped_box", "trashbag", "hammock", "sign_shop", "parkbench", "tree_banyan", "ramp", "bollard"]
VARIANTS = {k: {"kind": k} for k in KINDS[1:]}
GALLERY_VARIANTS = ["default", "pipeden", "watertower", "billboard", "handbag", "slingshot", "neonbanana", "crane", "mansion", "mangrove"]


def _shade(hexc, k):
    c = np.clip(np.array(G.F.rgba(hexc)[:3], float) * k, 0, 255).astype(int)
    return "#%02x%02x%02x" % tuple(c)


def text_tex(text, bg="#1c2430", fg="#ffd447", glow=0.9, aspect=4.0, n=512):
    """Square sign texture with `text` in a centred band (height = n / aspect). Returns (Material, v0, v1):
    map the sign quad to u 0..1 and v v0..v1. Square textures survive export and mipmapping unchanged."""
    from PIL import Image, ImageDraw
    import forge_tex as TX
    im = Image.new("RGB", (n, n), tuple(G.F.rgba(bg)[:3]))
    d = ImageDraw.Draw(im)
    bh = int(n / aspect)
    y0 = (n - bh) // 2
    f = G.F.font(int(bh * 0.55), True)
    bb = d.textbbox((0, 0), text, font=f)
    while bb[2] - bb[0] > n * 0.92 and f.size > 8:
        f = G.F.font(f.size - 2, True)
        bb = d.textbbox((0, 0), text, font=f)
    d.text(((n - (bb[2] - bb[0])) / 2 - bb[0], y0 + (bh - (bb[3] - bb[1])) / 2 - bb[1]), text, font=f, fill=tuple(G.F.rgba(fg)[:3]))
    d.rectangle([4, y0 + 4, n - 5, y0 + bh - 5], outline=tuple(G.F.rgba(fg)[:3]), width=3)
    a = np.asarray(im).astype(float) / 255
    em = np.clip((a - np.array(G.F.rgba(bg)[:3]) / 255) * 1.5, 0, 1) * glow
    return TX.Material(a, 0.5, rough=0.4, emissive=em if glow > 0 else None, name="sign_" + text.lower().replace(" ", "_")[:24], tileable=False), y0 / n, (y0 + bh) / n


def sign_quad(w, h, v0, v1):
    """A thin box w x h (facing +Z) with UVs mapping the text band of text_tex onto its front and back."""
    sg = box(w, h, 0.1).move(0, h / 2, 0)
    for p in sg.parts:
        V = p.v[p.f]
        nrm = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0])
        sgn = np.where(nrm[:, 2] < 0, -1.0, 1.0)[:, None]
        p.uv = np.stack([(sgn * V[..., 0] + w / 2) / w, v1 - (V[..., 1] / h) * (v1 - v0)], -1)
    return sg


def _wood(m, name="wood", base=None):
    """Plank material; base = paint colour (painted boards with a little wear)."""
    if base is None:
        m.mat(name, "#ffffff", tex="planks", scale=1 / 1.2, rough=None)
    else:
        m.mat(name, "#ffffff", tex="planks:painted", tex_params={"base": base, "dark": _shade(base, 0.6), "light": _shade(base, 1.25), "wear": 0.25},
              scale=1 / 1.2, rough=None)


def _painted(m, name, color, wear=0.12, scale=1 / 1.5):
    """Painted metal with a little wear at the edges (containers, cranes, dumpsters, vending machines)."""
    m.mat(name, "#ffffff", tex="metal:painted", tex_params={"paint": color, "wear": wear, "base": "#8a8e94"}, scale=scale, rough=None)


# ------------------------------------------------------------------ hideouts
def treehouse():
    """A platform with walls wrapped around a big trunk, a rope ladder and a tarp roof. The trunk is separate (tree_banyan)."""
    m = Model("treehouse")
    _wood(m)
    m.mat("rope", "#b89a6a", rough=0.95)
    m.mat("tarp", "#2a7fb8", rough=0.9)
    m.mat("crate", "#ffffff", tex="planks:pale", scale=1 / 0.6, rough=None)
    y = 13.6
    deck = box(5.0, 0.18, 5.0).move(0, y, 0)
    deck.uv("box", scale=1 / 1.2)
    m.add(deck, "wood", name="deck")
    for i, (x, z, yaw) in enumerate(((0, -2.4, 0), (-2.4, 0, 90), (2.4, 0, 90))):
        w = box(4.6 if yaw == 0 else 0.12, 1.1, 0.12 if yaw == 0 else 4.6).move(x, y + 0.65, z)
        w.uv("box", scale=1 / 1.2)
        m.add(w, "wood", name="rail")
        for k in np.arange(-2.0, 2.1, 0.5):
            m.add(box(0.08, 1.1, 0.08).move(x + (k if yaw == 0 else 0), y + 0.65, z + (0 if yaw == 0 else k)), "wood", name="post")
    for sx in (-1, 1):
        m.add(box(0.12, 2.6, 0.12).move(sx * 2.3, y + 1.4, -2.3), "wood", name="roofpost")
    roof = box(5.4, 0.08, 5.4).rotate(x=12).move(0, y + 2.9, -0.3)
    m.add(roof, "tarp", name="roof")
    for sx in (-1, 1):
        m.add(tube([(sx * 0.3, y - 0.1, 2.5), (sx * 0.3, 0.2, 3.6)], 0.025, 6), "rope", name="ladder_rope")
    for k in range(24):
        t = k / 23
        m.add(box(0.7, 0.05, 0.08).move(0, (y - 0.3) * (1 - t) + 0.4 * t, 2.5 + 1.1 * t), "wood", name="rung")
    m.add(rounded_box(0.9, 0.7, 0.7, 0.04, 1).move(-1.6, y + 0.44, 1.4).rotate(y=15, about=(-1.6, 0, 1.4)), "crate", name="crate")
    m.add(rounded_box(1.8, 0.3, 0.9, 0.06, 1).move(1.4, y + 0.24, -1.5), "tarp", name="mattress")
    return m


def pipeden():
    """A storm-drain outfall: concrete headwall with a big pipe, a grate and a trickle of planks inside."""
    m = Model("pipeden")
    m.mat("concrete", "#ffffff", tex="concrete:dark", scale=1 / 2.0, rough=None)
    m.mat("pipe", "#ffffff", tex="metal:rusty", scale=1 / 1.5, rough=None)
    m.mat("dark", "#0a0c0e", rough=1.0)
    _wood(m)
    wall = box(9.0, 4.5, 1.2).move(0, 2.25, -0.6)
    wall.uv("box", scale=0.5)
    m.add(wall, "concrete", name="headwall")
    m.add(box(9.4, 0.5, 1.6).move(0, 4.75, -0.6), "concrete", name="cap")
    m.add(lathe([(1.55, 0), (1.55, 3.6), (1.35, 3.6), (1.35, 0)], 24, caps=False).rotate(x=-90).move(0, 1.6, 0.2), "pipe", name="pipe")
    m.add(cylinder(1.3, 0.05, 24).rotate(x=90).move(0, 1.6, -3.0), "dark", name="void")
    for sx in (-1, 1):
        wing = box(1.2, 3.0, 4.0).rotate(y=sx * 25).move(sx * 5.0, 1.5, 1.2)
        wing.uv("box", scale=0.5)
        m.add(wing, "concrete", name="wing")
    fl = box(3.0, 0.1, 3.5).move(0, 0.25, 0.5)
    fl.uv("box", scale=1 / 1.2)
    m.add(fl, "wood", name="planks")
    for i in range(5):
        m.add(box(0.06, 2.8, 0.06).move(-1.1 + i * 0.55, 1.6, 1.85), "pipe", name="grate")
    return m


def watertower():
    """A rooftop water tower with a monkey nest on top: tank on stilts, a hatch, a tarp lean-to and a cooler."""
    m = Model("watertower")
    _wood(m, "wood", "#6a4a32")
    m.mat("steel", "#ffffff", tex="metal:dark", scale=1 / 1.5, rough=None)
    m.mat("tarp", "#d8a020", rough=0.9)
    m.mat("cooler", "#2a62c8", rough=0.5)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(tube([(sx * 1.9, 0, sz * 1.9), (sx * 1.5, 4.2, sz * 1.5)], 0.08, 8), "steel", name="leg")
    for sx in (-1, 1):
        m.add(tube([(sx * 1.9, 0.6, -1.9), (-sx * 1.9, 3.2, -1.9)], 0.03, 6), "steel", name="brace")
        m.add(tube([(sx * 1.9, 0.6, 1.9), (-sx * 1.9, 3.2, 1.9)], 0.03, 6), "steel", name="brace")
    m.add(box(3.4, 0.15, 3.4).move(0, 4.2, 0), "steel", name="platform")
    tank = lathe([(0, 0), (1.7, 0), (1.75, 3.6), (0, 3.6)], 24).move(0, 4.3, 0)
    tank.uv("cylinder", scale=1 / 1.2)
    m.add(tank, "wood", name="tank")
    for yy in (4.6, 6.0, 7.5):
        m.add(torus(1.78, 0.04, 28, 6).move(0, yy, 0), "steel", name="hoop")
    m.add(cone(1.9, 1.0, 24).move(0, 8.4, 0), "steel", name="roof")
    m.add(box(0.9, 0.08, 0.9).rotate(x=35).move(0, 8.0, 1.2), "wood", name="hatch")
    m.add(box(2.2, 0.05, 1.6).rotate(z=-20).move(2.4, 5.1, 0.4), "tarp", name="leanto")
    m.add(rounded_box(0.7, 0.5, 0.45, 0.05, 1).move(1.2, 4.55, 1.2), "cooler", name="cooler")
    m.add(tube([(0, 4.3, 0), (0, 0.2, 0)], 0.06, 8), "steel", name="pipe")
    return m


def billboard():
    """A highway billboard with a hammock slung behind the panel and a ladder up the mast."""
    m = Model("billboard")
    m.mat("steel", "#ffffff", tex="metal:dark", scale=1 / 1.5, rough=None)
    tx, v0, v1 = text_tex("PORT MANGO: NO MONKEY BUSINESS", "#1b2a44", "#ffd447", 0.6, aspect=3.0, n=1024)
    m.mat("panel", "#ffffff", tex=tx, rough=None)
    m.mat("hammock", "#c8402a", rough=0.9)
    m.mat("rope", "#b89a6a", rough=0.95)
    m.add(cylinder(0.35, 9.0, 14).move(0, 4.5, 0), "steel", name="mast")
    m.add(sign_quad(12.0, 4.0, v0, v1).move(0, 9.0, 0), "panel", name="panel")
    m.add(box(12.4, 0.3, 0.6).move(0, 8.85, 0), "steel", name="catwalk")
    m.add(box(12.4, 0.1, 0.3).move(0, 13.1, 0), "steel", name="top")
    for i in range(16):
        m.add(box(0.5, 0.04, 0.04).move(0.6, 0.6 + i * 0.5, 0.0), "steel", name="rung")
    for sx in (-1, 1):
        m.add(tube([(sx * 0.35, 0.3, 0), (sx * 0.35, 8.6, 0)], 0.025, 6), "steel", name="ladder_rail")
    m.add(box(2.4, 0.08, 1.0).rotate(z=0).move(-2.0, 9.4, -0.9), "hammock", name="hammock")
    m.add(tube([(-3.2, 9.5, -0.9), (-3.6, 10.6, -0.2)], 0.02, 6), "rope", name="rope")
    m.add(tube([(-0.8, 9.5, -0.9), (-0.4, 10.6, -0.2)], 0.02, 6), "rope", name="rope")
    for i, sx in enumerate((-1, 1)):
        m.add(tube([(sx * 5.0, 8.9, 0.5), (sx * 5.5, 9.3, 0.9), (sx * 5.5, 9.3, 1.2)], 0.04, 6), "steel", name="lamp_arm")
        m.mat("lamp", "#fff2d0", emissive=("#ffe2a8", 2.0))
        m.add(sphere(0.18, 10, 6).move(sx * 5.5, 9.3, 1.3), "lamp", name="lamp")
    return m


# ------------------------------------------------------------------ loot
def handbag():
    b = S.box(0.34, 0.24, 0.14, 0.04).move(0, 0.14, 0).paint("leather", "#c8305a", rough=0.35)
    b = b.region(S.box(0.4, 0.04, 0.2).move(0, 0.25, 0), "flap", "#2a1a1a", rough=0.4)
    handle = S.torus(0.11, 0.012).rotate(x=90).move(0, 0.3, 0).paint("gold", "#f2c23c", rough=0.2, metal=1.0)
    clasp = S.sphere(0.02).move(0, 0.14, 0.08).paint("gold", "#f2c23c", rough=0.2, metal=1.0)
    return S.blend(b, handle, clasp, k=0.0).on_floor()


def phone():
    m = Model("phone")
    m.mat("case", "#1a1a1e", rough=0.3, metal=0.5)
    m.mat("screen", "#2a90ff", emissive=("#2a90ff", 0.9), rough=0.1)
    m.add(rounded_box(0.08, 0.008, 0.16, 0.006, 1).move(0, 0.004, 0), "case", name="case")
    m.add(box(0.07, 0.002, 0.15).move(0, 0.009, 0), "screen", name="screen")
    return m


def jewelbox():
    m = Model("jewelbox")
    m.mat("velvet", "#5a1a3a", rough=0.95)
    m.mat("gold", "#f2c23c", metal=1.0, rough=0.2)
    m.mat("gem", "#60e0ff", emissive=("#60e0ff", 0.6), rough=0.05)
    m.add(rounded_box(0.2, 0.08, 0.14, 0.015, 1).move(0, 0.04, 0), "velvet", name="box")
    m.add(rounded_box(0.2, 0.06, 0.14, 0.015, 1).rotate(x=-60).move(0, 0.1, -0.06), "velvet", name="lid")
    m.add(torus(0.045, 0.008, 18, 6).move(0, 0.09, 0.0), "gold", name="necklace")
    m.add(G.icosphere(0.02, 1).move(0, 0.105, 0.04), "gem", name="gem")
    return m


def watch():
    m = Model("watch")
    m.mat("gold", "#f2c23c", metal=1.0, rough=0.2)
    m.mat("face", "#f8f6f0", rough=0.3)
    m.mat("strap", "#2a1a12", rough=0.8)
    m.add(torus(0.035, 0.012, 20, 8).move(0, 0.035, 0), "strap", name="strap")
    m.add(cylinder(0.024, 0.012, 16).rotate(x=90).move(0, 0.035, 0.03), "gold", name="case")
    m.add(cylinder(0.019, 0.004, 16).rotate(x=90).move(0, 0.035, 0.037), "face", name="face")
    return m


def briefcase():
    m = Model("briefcase")
    m.mat("leather", "#5a3a22", rough=0.6)
    m.mat("metal", "#c8ccd4", metal=1.0, rough=0.3)
    m.add(rounded_box(0.45, 0.33, 0.12, 0.02, 1).move(0, 0.165, 0), "leather", name="case")
    m.add(torus(0.07, 0.012, 16, 6).rotate(x=90).scale(1.3, 1, 1).move(0, 0.36, 0), "metal", name="handle")
    for sx in (-1, 1):
        m.add(box(0.05, 0.03, 0.01).move(sx * 0.14, 0.3, 0.065), "metal", name="latch")
    return m


def trophy():
    m = Model("trophy")
    m.mat("gold", "#f2c23c", metal=1.0, rough=0.2)
    m.mat("marble", "#ffffff", tex="marble:black", scale=1 / 0.4, rough=None)
    base = box(0.16, 0.06, 0.16).move(0, 0.03, 0)
    base.uv("box")
    m.add(base, "marble", name="base")
    m.add(lathe([(0, 0.06), (0.05, 0.06), (0.02, 0.12), (0.02, 0.2), (0.07, 0.24), (0.1, 0.36), (0.07, 0.38), (0, 0.38)], 18), "gold", name="cup")
    for sx in (-1, 1):
        m.add(torus(0.045, 0.01, 14, 6).rotate(y=90).move(sx * 0.11, 0.3, 0), "gold", name="handle")
    return m


def laptop():
    m = Model("laptop")
    m.mat("alu", "#c8ccd4", metal=0.8, rough=0.35)
    m.mat("screen", "#4060ff", emissive=("#4060ff", 0.8), rough=0.1)
    m.mat("keys", "#1a1a1e", rough=0.6)
    m.add(rounded_box(0.32, 0.015, 0.22, 0.006, 1).move(0, 0.0075, 0), "alu", name="base")
    m.add(box(0.28, 0.004, 0.12).move(0, 0.017, 0.01), "keys", name="keys")
    m.add(rounded_box(0.32, 0.2, 0.01, 0.006, 1).rotate(x=-15).move(0, 0.1, -0.12), "alu", name="lid")
    m.add(box(0.29, 0.17, 0.004).rotate(x=-15).move(0, 0.1, -0.114), "screen", name="screen")
    return m


def banana(gold=False):
    pts = [(0, 0.02, -0.11), (0, 0.06, -0.04), (0, 0.07, 0.04), (0, 0.04, 0.11), (0, 0.0, 0.14)]
    b = S.chain(pts, [0.012, 0.028, 0.03, 0.024, 0.008], k=0.02)
    if gold:
        return b.paint("gold", "#f2c23c", rough=0.2, metal=1.0, emissive=0.15).on_floor()
    b = b.paint("peel", "#f2d030", rough=0.5)
    return b.region(S.sphere(0.02).move(0, 0.0, 0.14), "tip", "#4a3a1a", rough=0.6).on_floor()


def coconut():
    return S.ellipsoid(0.1, 0.12, 0.1).paint("husk", "#6a4a2a", rough=0.95).detail("fur", amp=0.004, scale=0.02).on_floor()


def cashbag():
    s = S.ellipsoid(0.16, 0.2, 0.14).move(0, 0.2, 0).paint("sack", "#4a8a3a", rough=0.9)
    s = S.blend(s, S.cone_round((0, 0.36, 0), (0, 0.45, 0), 0.07, 0.05), k=0.03).paint("sack", "#4a8a3a", rough=0.9)
    s = s.region(S.torus(0.06, 0.012).move(0, 0.4, 0), "tie", "#e8c040", rough=0.6)
    s = s.region(S.cylinder(0.055, 0.1).rotate(x=90).move(0, 0.2, 0.14), "mark", "#f2e8a0", rough=0.8)
    return s.on_floor()


# ------------------------------------------------------------------ tools (held props: the game attaches them to a hand)
def slingshot():
    m = Model("slingshot")
    m.mat("wood", "#8a5a2a", rough=0.8)
    m.mat("band", "#c8402a", rough=0.7)
    m.mat("pouch", "#3a2a1a", rough=0.8)
    m.add(tube([(0, 0, 0), (0, 0.14, 0)], 0.016, 8), "wood", name="grip")
    for sx in (-1, 1):
        m.add(tube([(0, 0.13, 0), (sx * 0.07, 0.24, 0), (sx * 0.08, 0.27, 0)], 0.012, 8), "wood", name="fork")
        m.add(tube([(sx * 0.08, 0.27, 0), (sx * 0.02, 0.2, -0.12)], 0.005, 6), "band", name="band")
    m.add(box(0.05, 0.03, 0.01).move(0, 0.2, -0.12), "pouch", name="pouch")
    return m


def catchpole():
    m = Model("catchpole")
    m.mat("pole", "#c8ccd4", metal=0.8, rough=0.35)
    m.mat("grip", "#2a2a2e", rough=0.8)
    m.mat("loop", "#e8c040", rough=0.6)
    m.add(tube([(0, 0, 0), (0, 1.6, 0)], 0.018, 8), "pole", name="pole")
    m.add(tube([(0, 0, 0), (0, 0.3, 0)], 0.024, 8), "grip", name="grip")
    m.add(torus(0.18, 0.01, 20, 6).rotate(x=90).move(0, 1.78, 0), "loop", name="loop")
    return m


def netlauncher():
    """Pneumatic net launcher (a fat air cannister with a cone) - not a firearm, Animal Control insists."""
    m = Model("netlauncher")
    m.mat("body", "#1f8f8c", rough=0.4, metal=0.3)
    m.mat("dark", "#2a2a2e", rough=0.6)
    m.mat("tank", "#f0f0ec", rough=0.3, metal=0.5)
    m.add(cylinder(0.06, 0.4, 14).rotate(x=90).move(0, 0.1, 0.1), "body", name="barrel")
    m.add(cone(0.11, 0.16, 14).rotate(x=-90).move(0, 0.1, 0.38), "dark", name="cone")
    m.add(box(0.05, 0.14, 0.05).move(0, 0.0, -0.05), "dark", name="grip")
    m.add(cylinder(0.05, 0.25, 12).rotate(x=90).move(0, 0.0, 0.05), "tank", name="tank")
    return m


def net():
    m = Model("net")
    m.mat("net", "#e8c040", rough=0.8)
    R = 1.0
    for i in range(8):
        a = i * math.pi / 4
        m.add(tube([(-R * math.cos(a), 0.02, -R * math.sin(a)), (R * math.cos(a), 0.02, R * math.sin(a))], 0.008, 4), "net", name="strand")
    for r in (0.35, 0.7, 1.0):
        m.add(torus(r, 0.008, 24, 4).move(0, 0.02, 0), "net", name="ring")
    for i in range(6):
        a = i * math.pi / 3
        m.add(sphere(0.05, 8, 5).move(R * math.cos(a), 0.05, R * math.sin(a)), "net", name="weight")
    return m


def dart():
    m = Model("dart")
    m.mat("steel", "#c8ccd4", metal=1.0, rough=0.3)
    m.mat("fluff", "#ff4a7a", rough=0.9)
    m.add(cylinder(0.008, 0.12, 8).rotate(x=90).move(0, 0, 0.0), "steel", name="shaft")
    m.add(cone(0.01, 0.04, 8).rotate(x=-90).move(0, 0, 0.08), "steel", name="tip")
    m.add(sphere(0.02, 8, 5).move(0, 0, -0.07), "fluff", name="fluff")
    return m


# ------------------------------------------------------------------ city dressing
def container(color="#c8402a"):
    m = Model("container")
    _painted(m, "paint", color, 0.18, 1 / 1.2)
    m.mat("dark", "#2a2a2e", rough=0.6)
    c = box(2.44, 2.59, 6.06).move(0, 2.59 / 2, 0)
    c.uv("box")
    m.add(c, "paint", name="box")
    for z in np.arange(-2.8, 2.9, 0.3):
        m.add(box(2.48, 2.5, 0.04).move(0, 1.3, z), "paint", name="corrugation")
    for sx in (-1, 1):
        m.add(box(0.06, 2.4, 0.08).move(sx * 0.5, 1.3, 3.06), "dark", name="lockbar")
    return m


def crane():
    m = Model("crane")
    _painted(m, "steel", "#d84a2a", 0.2, 1 / 2.0)
    m.mat("dark", "#2a2a2e", rough=0.6)
    m.mat("cab", "#1c2834", metal=0.3, rough=0.1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(box(0.8, 14, 0.8).move(sx * 4.0, 7, sz * 4.0), "steel", name="leg")
    m.add(box(9.6, 1.2, 1.2).move(0, 14.3, -4.0), "steel", name="cross")
    m.add(box(9.6, 1.2, 1.2).move(0, 14.3, 4.0), "steel", name="cross")
    m.add(box(1.4, 1.6, 30.0).move(0, 15.5, 2.0), "steel", name="boom")
    m.add(box(2.4, 1.8, 2.2).move(0, 13.3, 12.0), "cab", name="cab")
    m.add(box(0.6, 0.6, 1.0).move(0, 14.6, 8.0), "dark", name="trolley")
    m.add(tube([(0, 14.3, 8.0), (0, 5.0, 8.0)], 0.04, 6), "dark", name="cable")
    m.add(box(2.4, 0.5, 6.0).move(0, 4.8, 8.0), "dark", name="spreader")
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(box(0.9, 0.9, 1.2).move(sx * 4.0, 0.45, sz * 4.0), "dark", name="bogie")
    return m


def warehouse(w=24.0, d=30.0, h=8.0):
    m = Model("warehouse")
    _painted(m, "wall", "#c8ccd0", 0.08, 1 / 3.0)
    m.mat("roof", "#8a8e94", rough=0.6, metal=0.4)
    m.mat("door", "#2a5aa8", rough=0.5, metal=0.3)
    m.mat("trim", "#3a3e44", rough=0.6)
    b = box(w, h, d).move(0, h / 2, 0)
    b.uv("box", scale=1 / 3.0)
    m.add(b, "wall", name="walls")
    roof = extrude([(-w / 2 - 0.3, h), (w / 2 + 0.3, h), (0, h + 2.5)], d + 0.6).rotate(y=0)
    m.add(roof.move(0, 0, 0), "roof", name="roof")
    for x in (-w * 0.28, w * 0.28):
        m.add(box(5.0, 4.5, 0.2).move(x, 2.25, d / 2 + 0.05), "door", name="rolldoor")
        m.add(box(5.4, 0.3, 0.4).move(x, 4.7, d / 2 + 0.1), "trim", name="lintel")
    m.add(box(w, 0.4, 0.3).move(0, h - 0.2, d / 2 + 0.1), "trim", name="band")
    return m


def pier(L=24.0, w=6.0):
    m = Model("pier")
    m.mat("plank", "#ffffff", tex="planks:dark", scale=1 / 1.5, rough=None)
    m.mat("post", "#5a4a3a", rough=0.9)
    deck = box(w, 0.25, L).move(0, 2.0, 0)
    deck.uv("box", scale=1 / 1.5)
    m.add(deck, "plank", name="deck")
    for z in np.arange(-L / 2 + 1, L / 2, 4.0):
        for sx in (-1, 1):
            m.add(cylinder(0.18, 3.0, 8).move(sx * (w / 2 - 0.3), 0.8, z), "post", name="post")
            m.add(box(0.1, 1.0, 0.1).move(sx * (w / 2 - 0.1), 2.6, z), "post", name="railpost")
    for sx in (-1, 1):
        m.add(box(0.08, 0.08, L).move(sx * (w / 2 - 0.1), 3.1, 0), "post", name="rail")
    return m


def lifeguard():
    m = Model("lifeguard")
    m.mat("wood", "#f0ece0", rough=0.85)
    m.mat("red", "#d83a2a", rough=0.7)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(box(0.15, 2.8, 0.15).rotate(z=sx * 6, x=-sz * 6).move(sx * 1.1, 1.4, sz * 1.0), "wood", name="leg")
    m.add(box(2.6, 0.12, 2.4).move(0, 2.8, 0), "wood", name="deck")
    m.add(box(2.6, 2.0, 0.12).move(0, 3.8, -1.2), "wood", name="back")
    for sx in (-1, 1):
        m.add(box(0.12, 2.0, 2.4).move(sx * 1.3, 3.8, 0), "wood", name="side")
    m.add(box(3.0, 0.1, 2.8).rotate(x=-8).move(0, 4.9, 0.2), "red", name="roof")
    for i in range(6):
        m.add(box(0.8, 0.05, 0.12).move(0, 0.5 + i * 0.45, 1.3), "wood", name="step")
    return m


def umbrella(color="#f0b030"):
    m = Model("umbrella")
    m.mat("pole", "#c8ccd4", metal=0.8, rough=0.4)
    m.mat("canvas", color, rough=0.9)
    m.mat("canvas2", "#f8f4ec", rough=0.9)
    m.add(cylinder(0.025, 2.3, 8).move(0, 1.15, 0), "pole", name="pole")
    top = lathe([(0, 1.9), (1.4, 1.9), (0, 2.4)], 16, caps=False)
    top.paint(lambda P, N: np.where((np.floor(np.arctan2(P[:, 2], P[:, 0]) / (2 * math.pi / 16)) % 2 == 0)[:, None],
                                    np.array(G.F.rgba(color)[:3]) / 255, np.array([0.97, 0.95, 0.92])))
    m.mat("white", "#ffffff", rough=0.9)
    m.add(top, "white", name="canopy")
    return m


def stall():
    m = Model("stall")
    _wood(m)
    m.mat("awning", "#ffffff", rough=0.9)
    m.mat("fruit", "#f0a030", rough=0.5)
    m.mat("fruit2", "#58c050", rough=0.5)
    m.add(box(2.6, 0.9, 1.2).move(0, 0.45, 0), "wood", name="counter")
    for sx in (-1, 1):
        m.add(box(0.08, 2.4, 0.08).move(sx * 1.25, 1.2, -0.55), "wood", name="post")
        m.add(box(0.08, 2.4, 0.08).move(sx * 1.25, 1.2, 0.55), "wood", name="post")
    aw = box(3.0, 0.06, 1.6).rotate(x=-10).move(0, 2.45, 0.1)
    aw.paint(lambda P, N: np.where((np.floor(P[:, 0] / 0.3) % 2 == 0)[:, None], np.array([0.85, 0.2, 0.15]), np.array([0.97, 0.95, 0.92])))
    m.add(aw, "awning", name="awning")
    for i in range(6):
        m.add(sphere(0.09, 10, 6).move(-0.9 + i * 0.36, 1.0, 0.2), "fruit" if i % 2 else "fruit2", name="fruit")
    return m


def house(color="#f4e6c8", roof="#9a4a3a", w=10.0, d=9.0):
    m = Model("house")
    m.mat("wall", color, rough=0.8)
    m.mat("roof", "#ffffff", tex="scales", tex_params={"base": roof}, scale=1 / 1.5, rough=None)
    m.mat("glass", "#2a3a4a", metal=0.4, rough=0.08, emissive=("#ffd89a", 0.3))
    m.mat("door", "#4a2a1a", rough=0.6)
    m.mat("trim", "#f8f4ec", rough=0.7)
    h = 3.4
    m.add(box(w, h, d).move(0, h / 2, 0), "wall", name="walls")
    rf = extrude([(-w / 2 - 0.5, h), (w / 2 + 0.5, h), (0, h + 2.4)], d + 1.0)
    rf.uv("box", scale=1 / 1.5)
    m.add(rf, "roof", name="roof")
    for x in (-w * 0.3, w * 0.3):
        m.add(box(1.6, 1.3, 0.06).move(x, 1.9, d / 2 + 0.01), "glass", name="window")
        m.add(box(1.8, 1.5, 0.04).move(x, 1.9, d / 2 + 0.0), "trim", name="frame")
    m.add(box(1.1, 2.2, 0.08).move(0, 1.1, d / 2 + 0.02), "door", name="door")
    m.add(box(2.2, 0.08, 1.6).move(0, 2.5, d / 2 + 0.7), "trim", name="porch")
    for sx in (-1, 1):
        m.add(box(0.12, 2.5, 0.12).move(sx * 1.0, 1.25, d / 2 + 1.4), "trim", name="porchpost")
    m.add(box(1.2, 0.9, 1.2).move(w * 0.3, h + 0.45, -d * 0.2), "wall", name="chimney")
    return m


def mansion():
    m = Model("mansion")
    m.mat("wall", "#f8f0e0", rough=0.75)
    m.mat("roof", "#ffffff", tex="tiles:terracotta", scale=1 / 1.5, rough=None)
    m.mat("glass", "#2a3a4a", metal=0.4, rough=0.08, emissive=("#ffd89a", 0.3))
    m.mat("column", "#ffffff", rough=0.6)
    m.mat("gold", "#f2c23c", metal=1.0, rough=0.25)
    w, d, h = 22.0, 14.0, 7.5
    m.add(box(w, h, d).move(0, h / 2, 0), "wall", name="walls")
    m.add(box(w * 0.4, h * 1.3, d * 0.9).move(0, h * 0.65, 0), "wall", name="tower")
    rf = box(w + 1.0, 0.6, d + 1.0).move(0, h + 0.3, 0)
    rf.uv("box", scale=1 / 1.5)
    m.add(rf, "roof", name="roof")
    rf2 = extrude([(-w * 0.2 - 0.5, h * 1.3), (w * 0.2 + 0.5, h * 1.3), (0, h * 1.3 + 2.5)], d * 0.9 + 1.0)
    rf2.uv("box", scale=1 / 1.5)
    m.add(rf2, "roof", name="roof2")
    for i in range(6):
        m.add(cylinder(0.35, 6.5, 12).move(-7.5 + i * 3.0, 3.25, d / 2 + 1.2), "column", name="column")
    m.add(box(18.0, 0.5, 2.8).move(0, 6.75, d / 2 + 1.2), "column", name="portico")
    for fl in (1.8, 5.0):
        for x in np.arange(-8.0, 8.1, 4.0):
            if abs(x) < 1 and fl < 3:
                continue
            m.add(box(1.8, 2.2, 0.06).move(x, fl, d / 2 + 0.02), "glass", name="window")
    m.add(box(2.4, 3.2, 0.1).move(0, 1.6, d / 2 + 0.04), "gold", name="door")
    m.add(box(1.0, 0.06, 1.0).move(0, h * 1.3 + 2.6, 0), "gold", name="finial")
    return m


def pool():
    m = Model("pool")
    m.mat("tile", "#ffffff", tex="tiles", tex_params={"base": "#78c8e8", "light": "#9ad8f0", "dark": "#58b0d8", "grout": "#e8f0f0"}, scale=1 / 0.5, rough=None)
    m.mat("deck", "#ffffff", tex="concrete", scale=1 / 2.0, rough=None)
    m.mat("water", "#3aa8d8", rough=0.05, metal=0.2, alpha=0.8)
    dk = box(12.0, 0.15, 8.0).move(0, 0.075, 0)
    dk.uv("planar", axis="y")
    m.add(dk, "deck", name="deck")
    for sx in (-1, 1):
        m.add(box(0.3, 0.1, 6.0).move(sx * 4.4, 0.2, 0), "tile", name="rim")
    for sz in (-1, 1):
        m.add(box(9.0, 0.1, 0.3).move(0, 0.2, sz * 2.9), "tile", name="rim")
    m.add(box(8.4, 0.02, 5.4).move(0, 0.12, 0), "water", name="water")
    return m


def fence(L=8.0):
    m = Model("fence")
    m.mat("white", "#f8f4ec", rough=0.8)
    m.add(box(L, 0.08, 0.06).move(0, 1.0, 0), "white", name="rail")
    m.add(box(L, 0.08, 0.06).move(0, 0.5, 0), "white", name="rail")
    for x in np.arange(-L / 2, L / 2 + 0.1, 0.4):
        m.add(box(0.08, 1.3, 0.04).move(x, 0.65, 0.04), "white", name="picket")
    return m


def dumpster():
    m = Model("dumpster")
    _painted(m, "paint", "#3a7a4a", 0.25, 1 / 1.2)
    m.mat("lid", "#1a1a1e", rough=0.6)
    b = box(2.0, 1.3, 1.4).move(0, 0.75, 0)
    b.uv("box")
    m.add(b, "paint", name="body")
    m.add(rounded_box(2.1, 0.1, 1.5, 0.03, 1).rotate(x=-20).move(0, 1.45, 0.0), "lid", name="lid")
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(cylinder(0.08, 0.1, 10).rotate(z=90).move(sx * 0.9, 0.08, sz * 0.6), "lid", name="wheel")
    return m


def atm():
    m = Model("atm")
    _painted(m, "shell", "#2a62c8", 0.05, 1 / 1.2)
    m.mat("screen", "#80ffd0", emissive=("#80ffd0", 1.2), rough=0.1)
    m.mat("dark", "#1a1a1e", rough=0.6)
    b = box(0.9, 1.9, 0.7).move(0, 0.95, 0)
    b.uv("box")
    m.add(b, "shell", name="body")
    m.add(box(0.5, 0.35, 0.04).move(0, 1.35, 0.36), "screen", name="screen")
    m.add(box(0.5, 0.05, 0.1).move(0, 0.9, 0.38), "dark", name="slot")
    m.add(box(0.4, 0.2, 0.04).move(0, 1.05, 0.36), "dark", name="keys")
    return m


def vending():
    m = Model("vending")
    _painted(m, "shell", "#d83a2a", 0.05, 1 / 1.2)
    m.mat("glass", "#2a3a4a", metal=0.4, rough=0.08, emissive=("#ffe8c0", 0.5))
    m.mat("dark", "#1a1a1e", rough=0.6)
    b = box(1.0, 1.9, 0.8).move(0, 0.95, 0)
    b.uv("box")
    m.add(b, "shell", name="body")
    m.add(box(0.6, 1.4, 0.04).move(-0.12, 1.1, 0.41), "glass", name="window")
    m.add(box(0.25, 1.0, 0.04).move(0.33, 1.2, 0.41), "dark", name="panel")
    m.add(box(0.5, 0.2, 0.06).move(-0.12, 0.3, 0.41), "dark", name="tray")
    return m


def neonbanana():
    """Rooftop neon: a banana in glowing tubes on a dark backing (the Club Primal sign)."""
    m = Model("neonbanana")
    m.mat("backing", "#15171c", rough=0.7)
    m.mat("neon", "#ffe040", emissive=("#ffe040", 3.0), rough=0.3)
    m.mat("neon2", "#ff40a0", emissive=("#ff40a0", 3.0), rough=0.3)
    m.mat("frame", "#3a3e44", rough=0.6, metal=0.5)
    m.add(box(5.0, 3.0, 0.2).move(0, 3.0, 0), "backing", name="backing")
    for sx in (-1, 1):
        m.add(box(0.15, 4.5, 0.15).move(sx * 2.3, 1.5, -0.3), "frame", name="post")
    arc = [(-1.6 + 3.2 * t, 2.2 + 1.5 * math.sin(t * math.pi) , 0.15) for t in np.linspace(0, 1, 12)]
    m.add(tube(arc, 0.07, 8), "neon", name="banana_outer")
    arc2 = [(-1.3 + 2.6 * t, 2.35 + 1.1 * math.sin(t * math.pi), 0.15) for t in np.linspace(0, 1, 12)]
    m.add(tube(arc2, 0.07, 8), "neon", name="banana_inner")
    m.add(tube([(-1.7, 2.2, 0.15), (-2.0, 2.0, 0.15)], 0.07, 8), "neon", name="stem")
    ring = [(2.0 * math.cos(a), 3.0 + 1.3 * math.sin(a), 0.15) for a in np.linspace(0, 2 * math.pi, 28)]
    m.add(tube(ring, 0.05, 8, closed=True), "neon2", name="ring")
    return m


def highway(L=30.0, w=14.0):
    m = Model("highway")
    m.mat("asphalt", "#ffffff", tex="asphalt:road", rough=None)
    m.mat("concrete", "#ffffff", tex="concrete", scale=1 / 2.0, rough=None)
    m.mat("rail", "#c8ccd4", metal=0.8, rough=0.4)
    y = 8.0
    rd = box(w, 0.4, L).move(0, y - 0.2, 0)
    for p in rd.parts:
        V = p.v[p.f]
        p.uv = np.stack([(V[..., 0] + w / 2) / w, V[..., 2] / w], -1)
    m.add(rd, "asphalt", name="deck")
    side = box(w + 1.0, 1.2, L).move(0, y - 0.9, 0)
    side.uv("box", scale=0.5)
    m.add(side, "concrete", name="girder")
    for sx in (-1, 1):
        m.add(box(0.5, 0.9, L).move(sx * (w / 2 + 0.25), y + 0.45, 0), "concrete", name="barrier")
        m.add(box(0.06, 0.1, L).move(sx * (w / 2 + 0.25), y + 1.1, 0), "rail", name="rail")
    return m


def pillar():
    m = Model("pillar")
    m.mat("concrete", "#ffffff", tex="concrete", scale=1 / 2.0, rough=None)
    p = cylinder(1.1, 7.0, 16).move(0, 3.5, 0)
    p.uv("cylinder", scale=0.4)
    m.add(p, "concrete", name="pillar")
    c = box(12.0, 1.2, 2.4).move(0, 7.2, 0)
    c.uv("box", scale=0.5)
    m.add(c, "concrete", name="cap")
    return m


def busstop():
    m = Model("busstop")
    m.mat("frame", "#3a3e44", rough=0.5, metal=0.6)
    m.mat("glass", "#8ab0c8", rough=0.1, metal=0.3, alpha=0.6)
    m.mat("bench", "#c8402a", rough=0.7)
    tx, v0, v1 = text_tex("VISIT THE MANGROVES", "#2a8f7c", "#ffffff", 0.5, aspect=1.6)
    m.mat("ad", "#ffffff", tex=tx, rough=None)
    for x in (-1.6, 1.6):
        m.add(box(0.1, 2.6, 0.1).move(x, 1.3, -0.6), "frame", name="post")
    m.add(box(3.6, 0.08, 1.6).move(0, 2.6, 0), "frame", name="roof")
    m.add(box(3.2, 2.2, 0.04).move(0, 1.4, -0.62), "glass", name="back")
    m.add(sign_quad(0.9, 1.6, v0, v1).move(1.4, 0.6, -0.58), "ad", name="ad")
    m.add(box(2.4, 0.08, 0.45).move(-0.4, 0.5, -0.2), "bench", name="seat")
    return m


def boardwalk(L=12.0):
    m = Model("boardwalk")
    m.mat("plank", "#ffffff", tex="planks:dark", scale=1 / 1.5, rough=None)
    m.mat("post", "#4a3a2a", rough=0.9)
    deck = box(2.4, 0.15, L).move(0, 0.9, 0)
    deck.uv("box", scale=1 / 1.5)
    m.add(deck, "plank", name="deck")
    for z in np.arange(-L / 2 + 1, L / 2, 3.0):
        for sx in (-1, 1):
            m.add(cylinder(0.1, 1.9, 8).move(sx * 1.0, 0.5, z), "post", name="post")
            m.add(box(0.08, 0.9, 0.08).move(sx * 1.15, 1.4, z), "post", name="railpost")
    for sx in (-1, 1):
        m.add(box(0.06, 0.06, L).move(sx * 1.15, 1.85, 0), "post", name="rail")
    return m


def mangrove(seed=0):
    """A mangrove: an oak-ish crown on a tangle of prop roots standing in the water."""
    rng = np.random.default_rng(seed)
    t = VG.tree("oak", height=7.0, seed=seed, leaves="cards", density=0.7, tex_size=256)
    t.mat("roots", "#ffffff", tex="bark:mossy", scale=1 / 0.6, tex_size=256, rough=None)
    for i in range(9):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(1.0, 2.2)
        t.add(tube([(0, 1.6, 0), (math.cos(a) * r * 0.5, 0.9, math.sin(a) * r * 0.5), (math.cos(a) * r, -0.5, math.sin(a) * r)], [0.12, 0.09, 0.06], 7), "roots", name="root")
    return t.move(0, 0.6, 0)


def banyan(seed=1):
    t = VG.tree("oak", height=15.0, seed=seed, leaves="cards", density=0.55, tex_size=256)
    t.add(cylinder(0.9, 8.0, 14, r_top=0.6).move(0, 4.0, 0), "bark", name="trunk_thick")
    return t


def palm(seed=0, height=9.0):
    return VG.tree("palm", height=height, seed=seed, tex_size=256)


def ramp():
    m = Model("ramp")
    _wood(m)
    r = extrude([(0, 0), (3.0, 0), (3.0, 1.2)], 2.4).rotate(y=90)
    r.uv("box", scale=1 / 1.2)
    m.add(r.move(0, 0, 0), "wood", name="ramp")
    return m


def hammock():
    m = Model("hammock")
    m.mat("cloth", "#c8402a", rough=0.9)
    m.mat("rope", "#b89a6a", rough=0.95)
    for sx in (-1, 1):
        m.add(cylinder(0.08, 1.6, 8).move(sx * 1.8, 0.8, 0), "rope", name="post")
        m.add(tube([(sx * 1.8, 1.5, 0), (sx * 1.0, 0.9, 0)], 0.02, 6), "rope", name="rope")
    sheet = box(2.2, 0.05, 1.0).move(0, 0.85, 0)
    sheet.subdivide(2)
    sheet.deform(lambda V: V + np.c_[np.zeros(len(V)), -0.25 * (1 - (V[:, 0] / 1.1) ** 2) * (1 - 0.6 * (V[:, 2] / 0.5) ** 2), np.zeros(len(V))])
    m.add(sheet, "cloth", name="sheet")
    return m


def bollard():
    m = Model("bollard")
    m.mat("paint", "#e8c040", rough=0.5)
    m.add(cylinder(0.15, 0.9, 10, r_top=0.12).move(0, 0.45, 0), "paint", name="post")
    return m


def trashbag():
    s = S.blend(S.ellipsoid(0.35, 0.3, 0.32).move(0, 0.3, 0), S.ellipsoid(0.25, 0.22, 0.25).move(0.2, 0.25, 0.15), k=0.08)
    return s.paint("plastic", "#1a1a22", rough=0.35).detail("wrinkles", amp=0.01, scale=0.08).on_floor()


def ped_box():
    m = Model("cardboard")
    m.mat("card", "#b8945a", rough=0.95)
    m.add(box(0.6, 0.5, 0.5).move(0, 0.25, 0), "card", name="box")
    m.add(box(0.5, 0.4, 0.4).rotate(y=20).move(0.3, 0.7, 0.1), "card", name="box2")
    return m


def sign_shop(text="PAWN", bg="#1c2430", fg="#ffd447"):
    m = Model("sign")
    tx, v0, v1 = text_tex(text, bg, fg, 1.0, aspect=4.0)
    m.mat("sign", "#ffffff", tex=tx, rough=None)
    m.add(sign_quad(3.0, 0.75, v0, v1), "sign", name="sign")
    return m


BUILDERS = {"treehouse": treehouse, "pipeden": pipeden, "watertower": watertower, "billboard": billboard, "handbag": handbag,
            "phone": phone, "jewelbox": jewelbox, "watch": watch, "briefcase": briefcase, "trophy": trophy, "laptop": laptop,
            "goldbanana": lambda: banana(True), "banana": banana, "coconut": coconut, "cashbag": cashbag, "slingshot": slingshot,
            "catchpole": catchpole, "netlauncher": netlauncher, "net": net, "dart": dart, "container": container, "crane": crane,
            "warehouse": warehouse, "pier": pier, "lifeguard": lifeguard, "umbrella": umbrella, "stall": stall, "house": house,
            "mansion": mansion, "pool": pool, "fence": fence, "dumpster": dumpster, "atm": atm, "vending": vending,
            "neonbanana": neonbanana, "highway": highway, "pillar": pillar, "busstop": busstop, "boardwalk": boardwalk,
            "mangrove": mangrove, "palm": palm, "bush": lambda: VG.bush(0.8, leaves="cards", tex_size=256), "rock": lambda: VG.rock(1.2, seed=2),
            "ped_box": ped_box, "trashbag": trashbag, "hammock": hammock, "sign_shop": sign_shop, "parkbench": PR.bench, "tree_banyan": banyan,
            "ramp": ramp, "bollard": bollard}


def make(p):
    m = BUILDERS[p["kind"]]()
    return m if isinstance(m, Model) else m.mesh(80)
