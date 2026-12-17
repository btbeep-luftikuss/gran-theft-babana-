"""Port Mango architecture: Miami-style Art Deco hotels (pastel stucco, eyebrow ledges over window bands, a stepped
central fin, rounded corner towers, neon along the parapet), glass towers with setbacks, crowns and antennas,
stucco apartment blocks with balconies and rooftop water tanks, shop rows, plus the far skyline across the bay,
a container ship, lawn grass clusters and street palms. Window glass is one AssetForge facade material per style
whose albedo stays dark by day; the lit windows live only in its emissive map, so the game can light them at night.

Every generator returns (model, colliders, anchors): colliders are local [cx, cy, cz, hx, hy, hz, kind] boxes for
the game, anchors are swing points.
Try:  forge.py look examples/primate-suspect/city.model.py
      forge.py look examples/primate-suspect/city.model.py --variant tower
      forge.py view examples/primate-suspect/city.model.py --variant street --light sunset --size 1280x720"""
import math
import sys
import pathlib
import numpy as np
import forge3d as G
from forge3d import *
import forge_props as PR
import forge_veg as VG

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

PARAMS = {"kind": "deco", "floors": 4, "width": 16, "seed": 3, "night": 0}
VARIANTS = {"deco6": {"kind": "deco", "floors": 6, "width": 20}, "tower": {"kind": "tower", "floors": 16, "width": 20},
            "apartment": {"kind": "apartment", "floors": 5, "width": 16}, "shops": {"kind": "shops", "floors": 2, "width": 16},
            "skyline": {"kind": "skyline"}, "ship": {"kind": "ship"}, "grass": {"kind": "grass"}, "street": {"kind": "street"}}
GALLERY_VARIANTS = ["default", "tower", "apartment", "shops"]
CAMERAS = {"street": {"eye": (-2.0, 1.7, 26.0), "target": (6.0, 8.0, -10.0), "fov": 60, "fog": 0.004}}
FLOOR = 3.2
_MATS = {}
_EMIT = [True]          # previews in daylight: no window glow (the game lights windows itself at night)


# ------------------------------------------------------------------ materials
def windows_mat(style, cols=4, rows=4, seed=0, size=512):
    """Facade window material for day/night: albedo/normal/ORM from the unlit recipe, emissive from the lit one."""
    import forge_tex as TX
    key = (style, cols, rows, seed, size, _EMIT[0])
    if key in _MATS:
        return _MATS[key]
    base = {"cols": cols, "rows": rows, "seed": 60 + seed}
    if style == "deco":
        prm = dict(base, wall="glass", wallc="#e9e4da", frame="#f4f2ec", glass="#24384a", blinds=0.35, warm="#ffd59a")
    elif style == "tower":
        prm = dict(base, wall="glass", wallc="#1c2a38", frame="#8a96a2", glass="#1e3346", blinds=0.12, warm="#ffe6b8")
    elif style == "tower_green":
        prm = dict(base, wall="glass", wallc="#18302c", frame="#9ab0aa", glass="#1a3a38", blinds=0.12, warm="#e8fff0")
    elif style == "apartment":
        prm = dict(base, wall="stucco", wallc="#f0e8da", frame="#ffffff", glass="#2a3a48", blinds=0.65, warm="#ffcf8a")
    elif style == "brick":
        prm = dict(base, wall="brick", wallc="#9a4a32", frame="#efe8dc", glass="#24323e", blinds=0.5, warm="#ffd08a")
    else:
        prm = dict(base, wall="concrete", wallc="#b0aca4", frame="#4a4e56", glass="#24323e", blinds=0.4, warm="#ffd8a0")
    day = TX.recipe("facade", size, **dict(prm, lit=0.0))
    night = TX.recipe("facade", size, **dict(prm, lit=0.38))
    m = TX.Material(day.albedo, day.height, rough=day.rough, metal=day.metal, emissive=night.emissive * 0.75 if _EMIT[0] else None, normal_strength=2.0,
                    name=f"windows_{style}_{seed}")
    _MATS[key] = m
    return m


def _uv_band(along_axis, u_per_m, v0, v1, y0, y1):
    """UV function for a window band: u runs along the wall (meters * u_per_m), v maps y0..y1 to v0..v1."""
    def fn(part):
        for p in part.parts:
            V = p.v[p.f]
            t = (V[..., 1] - y0) / max(y1 - y0, 1e-6)
            p.uv = np.stack([V[..., along_axis] * u_per_m, v0 + (v1 - v0) * t], -1)
        return part
    return fn


def _uv_facade(y0, floor_h, col_w=3.0, cols=4, rows=4):
    """UV function for a whole facade box: every wall gets cols x rows windows per texture tile, one row per floor."""
    def fn(part):
        for p in part.parts:
            V = p.v[p.f]
            nrm = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0])
            sx = np.abs(nrm[:, 0]) > np.abs(nrm[:, 2])
            along = np.where(sx[:, None], -V[..., 2] * np.sign(nrm[:, 0])[:, None], V[..., 0] * np.sign(nrm[:, 2])[:, None])
            p.uv = np.stack([along / (cols * col_w), -(V[..., 1] - y0) / (rows * floor_h)], -1)
        return part
    return fn


def _box(m, mat, w, h, d, x, y, z, name=None, uv=None, uvfn=None):
    b = box(w, h, d).move(x, y, z)
    if uv:
        b.uv("box", scale=uv)
    if uvfn:
        uvfn(b)
    m.add(b, mat, name=name or mat)
    return b


def common_mats(m, wall="#f2eee6", glass_style="deco", seed=0, cols=4, rows=4):
    m.mat("stucco", "#ffffff", tex=stucco_mat(), scale=1 / 4.0, rough=None)
    m.mat("trimtint", "#ffffff", rough=0.55)
    m.mat("trim", "#f6f3ec", rough=0.5)
    m.mat("windows", "#ffffff", tex=windows_mat(glass_style, cols, rows, seed), rough=None, metal=None)
    m.mat("dark", "#2a2d33", rough=0.45, metal=0.4)
    m.mat("metal", "#c4c8ce", rough=0.32, metal=0.85)
    m.mat("roof", "#8f8c86", rough=0.92)
    m.mat("neon", "#ffffff", emissive=("#ffffff", 3.2), rough=0.3)
    m.mat("shop", "#25313c", metal=0.35, rough=0.06, emissive=("#ffcf8a", 0.35))


def stucco_mat(size=256):
    """Painted stucco: almost flat white (the game tints it per building), soft low-frequency mottling, fine trowel
    grain in the normal map only."""
    import forge_tex as TX
    key = ("stucco", size)
    if key not in _MATS:
        u, v = TX.grid(size)
        low = TX.fbm(TX.perlin, u, v, 3, 4, seed=5) * 0.5 + 0.5
        fine = TX.fbm(TX.perlin, u, v, 24, 3, seed=9) * 0.5 + 0.5
        streak = TX.fbm(TX.perlin, u * 0.5, v * 2.0, 6, 3, seed=13) * 0.5 + 0.5
        lum = 0.93 + 0.05 * (low - 0.5) + 0.015 * (fine - 0.5) - 0.04 * np.clip(streak - 0.62, 0, 1) * (v > 0.5)
        alb = np.clip(np.stack([lum, lum * 0.995, lum * 0.985], -1), 0, 1)
        h = 0.5 + 0.06 * (fine - 0.5) + 0.02 * (low - 0.5)
        _MATS[key] = TX.Material(alb, h, rough=0.85 + 0.1 * (fine - 0.5), normal_strength=0.6, name="stucco")
    return _MATS[key]


def panel_mat(size=256, base=(0.80, 0.77, 0.71)):
    """Honed limestone cladding: 2 x 2 panels per tile with thin dark joints, very soft mottling."""
    import forge_tex as TX
    key = ("panel", size, base)
    if key not in _MATS:
        u, v = TX.grid(size)
        low = TX.fbm(TX.perlin, u, v, 4, 4, seed=3) * 0.5 + 0.5
        fine = TX.fbm(TX.perlin, u, v, 32, 2, seed=7) * 0.5 + 0.5
        fu, fv = (u * 2) % 1, (v * 2) % 1
        joint = ((np.minimum(fu, 1 - fu) < 0.008) | (np.minimum(fv, 1 - fv) < 0.008)).astype(float)
        pid = TX.fbm(TX.perlin, np.floor(u * 2) / 2 + 0.13, np.floor(v * 2) / 2 + 0.29, 4, 1, seed=11) * 0.5 + 0.5
        lum = (0.94 + 0.05 * (low - 0.5) + 0.02 * (fine - 0.5) + 0.04 * (pid - 0.5)) * (1 - 0.45 * joint)
        alb = np.clip(np.array(base)[None, None, :] * lum[..., None] / 0.8, 0, 1)
        h = 0.5 + 0.03 * (fine - 0.5) - 0.3 * joint
        _MATS[key] = TX.Material(alb, h, rough=0.55 + 0.1 * (fine - 0.5), normal_strength=0.8, name="panels")
    return _MATS[key]


def _shade(h, k):
    c = np.clip(np.array(G.F.rgba(h)[:3], float) * k, 0, 255).astype(int)
    return "#%02x%02x%02x" % tuple(c)


def rooftop_clutter(m, w, d, y, rng, n=None):
    for k in range(n if n is not None else int(rng.integers(1, 4))):
        x, z = rng.uniform(-w / 2 + 1.6, w / 2 - 1.6), rng.uniform(-d / 2 + 1.6, d / 2 - 1.6)
        _box(m, "metal", 1.4, 0.9, 1.0, x, y + 0.45, z, "hvac")
        m.add(cylinder(0.33, 0.08, 10).move(x, y + 0.94, z), "dark", name="fan")


def water_tank(m, x, y, z, r=1.3, h=2.4):
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(cylinder(0.07, 1.6, 6).move(x + sx * r * 0.7, y + 0.8, z + sz * r * 0.7), "dark", name="tank_leg")
    _box(m, "dark", r * 2.1, 0.12, r * 2.1, x, y + 1.6, z, "tank_deck")
    t = cylinder(r, h, 16).move(x, y + 1.66 + h / 2, z)
    m.mat("tankwood", "#ffffff", tex="planks:dark", scale=1 / 1.5, rough=None, tex_size=256)
    t.uv("cylinder", scale=1 / 1.2)
    m.add(t, "tankwood", name="tank")
    m.add(cone(r * 1.08, 0.9, 16).move(x, y + 1.66 + h + 0.45, z), "dark", name="tank_roof")


NEON = ["#ff3a9a", "#2ae8d8", "#ffb02a", "#a46aff", "#ff5a3a", "#5aff8a"]


def neon_letters(text, color, w, h, n=512, vertical=False):
    """Glass-tube letters on a cutout quad (w x h, facing +Z, bottom at y=0): pale tube colour by day, the neon
    colour in the emissive map (the game multiplies it up at night). vertical: letters stacked top to bottom."""
    from PIL import Image, ImageDraw, ImageFilter
    import forge_tex as TX
    key = ("neon", text, color, n, vertical)
    if key not in _MATS:
        mask = Image.new("L", (n, n), 0)
        d = ImageDraw.Draw(mask)
        if vertical:
            letters = [ch for ch in text if ch != " "]
            cell = n // max(len(letters), 1)
            f = G.F.font(int(cell * 0.86), True)
            u0, u1 = 0.5 - cell / n / 2, 0.5 + cell / n / 2
            for i, ch in enumerate(letters):
                bb = d.textbbox((0, 0), ch, font=f)
                d.text(((n - (bb[2] - bb[0])) / 2 - bb[0], i * cell + (cell - (bb[3] - bb[1])) / 2 - bb[1]), ch, font=f, fill=255)
            uvr = (u0, u1, 0.0, len(letters) * cell / n)
        else:
            bh = int(n / 6.0)
            y0 = (n - bh) // 2
            f = G.F.font(int(bh * 0.78), True)
            bb = d.textbbox((0, 0), text, font=f)
            while bb[2] - bb[0] > n * 0.94 and f.size > 8:
                f = G.F.font(f.size - 2, True)
                bb = d.textbbox((0, 0), text, font=f)
            d.text(((n - (bb[2] - bb[0])) / 2 - bb[0], y0 + (bh - (bb[3] - bb[1])) / 2 - bb[1]), text, font=f, fill=255)
            uvr = (0.0, 1.0, y0 / n, (y0 + bh) / n)
        core = np.asarray(mask).astype(float) / 255
        halo = np.asarray(mask.filter(ImageFilter.MaxFilter(5))).astype(float) / 255
        c = np.array(G.F.rgba(color)[:3], float) / 255
        alb = np.clip(c * 0.35 + 0.62, 0, 1)[None, None, :] * np.ones((n, n, 1))
        emi = np.clip(c[None, None, :] * (0.6 + 0.4 * core[..., None]) + 0.25 * core[..., None], 0, 1) * halo[..., None]
        _MATS[key] = (TX.Material(alb, 0.5, rough=0.25, emissive=emi, alpha=halo, name="neon_" + text.lower()[:16], tileable=False), uvr)
    tm, (u0, u1, v0, v1) = _MATS[key]
    m = Model("neon_" + text)
    m.mat("neonsign", "#ffffff", tex=tm, cutout=0.5, rough=None, metal=None)
    q = box(w, h, 0.02).move(0, h / 2, 0)
    for p in q.parts:
        V = p.v[p.f]
        nrm = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0])
        sgn = np.where(nrm[:, 2] < 0, -1.0, 1.0)[:, None]
        p.uv = np.stack([u0 + (u1 - u0) * (sgn * V[..., 0] + w / 2) / w, v1 - (V[..., 1] / h) * (v1 - v0)], -1)
    m.add(q, "neonsign", name="neonsign")
    return m


# ------------------------------------------------------------------ Art Deco hotel
def deco(w=16.0, d=14.0, floors=4, seed=0, name=None, fin=None, corner=None):
    rng = np.random.default_rng(seed)
    m = Model(f"deco_{floors}_{int(w)}")
    common_mats(m, "#f4f0e8", "deco", seed % 3, cols=4, rows=4)
    HG = 4.2
    H = HG + (floors - 1) * FLOOR
    fin = (w >= 14) if fin is None else fin
    corner = (seed % 2 == 0) if corner is None else corner
    _box(m, "stucco", w, H, d, 0, H / 2, 0, "body", uv=1 / 3.0)
    # ground floor: storefront glass, entrance canopy, base band
    _box(m, "shop", w * 0.72, 2.7, 0.06, 0, 1.65, d / 2 + 0.03, "storefront")
    _box(m, "trimtint", w + 0.1, 0.45, d + 0.1, 0, 0.22, 0, "plinth")
    _box(m, "trimtint", w * 0.36, 0.18, 1.9, 0, 3.35, d / 2 + 0.95, "canopy")
    _box(m, "neon", w * 0.36, 0.06, 0.06, 0, 3.24, d / 2 + 1.88, "canopy_neon")
    _box(m, "trim", w + 0.1, 0.35, d + 0.1, 0, HG - 0.15, 0, "gf_band")
    # upper floors: glass bands front + sides, eyebrow ledges
    bw = w * 0.84
    for k in range(1, floors):
        y0 = HG + (k - 1) * FLOOR + 0.55
        y1 = y0 + 1.75
        row = (k + seed) % 4
        v0, v1 = (row + 0.84) / 4, (row + 0.1) / 4
        _box(m, "windows", bw, y1 - y0, 0.06, 0, (y0 + y1) / 2, d / 2 + 0.03, "band_f", uvfn=_uv_band(0, 1 / (4 * 2.6), v0, v1, y0, y1))
        _box(m, "windows", bw, y1 - y0, 0.06, 0, (y0 + y1) / 2, -d / 2 - 0.03, "band_b", uvfn=_uv_band(0, -1 / (4 * 2.6), v0, v1, y0, y1))
        for sx in (-1, 1):
            _box(m, "windows", 0.06, y1 - y0, d * 0.78, sx * (w / 2 + 0.03), (y0 + y1) / 2, 0, "band_s", uvfn=_uv_band(2, -sx / (4 * 2.6), v0, v1, y0, y1))
        _box(m, "trimtint", bw + 0.5, 0.14, 0.75, 0, y1 + 0.32, d / 2 + 0.36, "eyebrow")
        for sx in (-1, 1):
            _box(m, "trimtint", 0.4, 0.14, d * 0.8 + 0.4, sx * (w / 2 + 0.2), y1 + 0.32, 0, "eyebrow")
    # rounded corner tower (front left)
    if corner:
        r = 2.3
        cx, cz = -w / 2 + r - 0.25, d / 2 - r + 0.25
        c = cylinder(r, H + 1.2, 24).move(cx, (H + 1.2) / 2, cz)
        c.uv("cylinder", scale=1 / 3.0)
        m.add(c, "stucco", name="corner")
        for k in range(1, floors):
            y0 = HG + (k - 1) * FLOOR + 0.55
            ring = cylinder(r + 0.04, 1.75, 24).move(cx, y0 + 0.875, cz)
            for p in ring.parts:
                V = p.v[p.f]
                ang = np.arctan2(V[..., 2] - cz, V[..., 0] - cx)
                t = (V[..., 1] - y0) / 1.75
                row = (k + seed + 1) % 4
                p.uv = np.stack([ang * r / (4 * 2.6), (row + 0.84 - 0.74 * t) / 4], -1)
            m.add(ring, "windows", name="corner_band")
            m.add(cylinder(r + 0.6, 0.14, 24).move(cx, y0 + 2.07, cz), "trimtint", name="corner_eyebrow")
        m.add(cylinder(r + 0.25, 0.3, 24).move(cx, H + 1.35, cz), "trimtint", name="corner_cap")
        m.add(cylinder(r * 0.55, 1.2, 16).move(cx, H + 2.1, cz), "trimtint", name="corner_drum")
        m.add(cone(r * 0.6, 1.4, 16).move(cx, H + 3.4, cz), "trim", name="corner_spire")
        m.add(torus(r + 0.27, 0.05, 32, 6).move(cx, H + 1.48, cz), "neon", name="corner_neon")
    # central fin with a stepped crown and vertical neon
    if fin:
        fh = H + 4.5
        _box(m, "trimtint", 1.3, fh, 1.0, 0, fh / 2, d / 2 + 0.45, "fin")
        for i, (fw, hh) in enumerate(((2.0, 0.7), (1.5, 0.6), (1.0, 0.6), (0.5, 1.0))):
            _box(m, "trimtint" if i % 2 == 0 else "trim", fw, hh, 1.2 - i * 0.15, 0, fh + 0.35 + i * 0.65, d / 2 + 0.45, "fin_crown")
        for sx in (-1, 1):
            _box(m, "neon", 0.07, fh - 4.6, 0.07, sx * 0.62, 4.4 + (fh - 4.6) / 2, d / 2 + 0.98, "fin_neon")
    # parapet + stepped centre + neon along the top front
    _box(m, "stucco", w + 0.2, 1.3, 0.35, 0, H + 0.65, d / 2 - 0.17, "parapet", uv=1 / 3.0)
    _box(m, "stucco", w + 0.2, 0.8, 0.35, 0, H + 0.4, -d / 2 + 0.17, "parapet", uv=1 / 3.0)
    for sx in (-1, 1):
        _box(m, "stucco", 0.35, 0.8, d, sx * (w / 2 - 0.07), H + 0.4, 0, "parapet", uv=1 / 3.0)
    _box(m, "trimtint", w * 0.42, 0.9, 0.4, 0, H + 1.75, d / 2 - 0.15, "parapet_step")
    _box(m, "trimtint", w * 0.22, 0.7, 0.42, 0, H + 2.55, d / 2 - 0.15, "parapet_step2")
    _box(m, "neon", w + 0.2, 0.07, 0.07, 0, H + 1.33, d / 2 + 0.03, "top_neon")
    for sx in (-1, 1):
        _box(m, "neon", 0.07, 0.07, d * 0.95, sx * (w / 2 + 0.13), H + 0.83, 0, "side_neon")
    _box(m, "roof", w - 0.5, 0.1, d - 0.5, 0, H + 0.05, 0, "roof")
    rooftop_clutter(m, w * 0.8, d * 0.6, H + 0.1, rng)
    # hotel name in neon: stacked down the fin, or across the parapet step
    if name:
        col = NEON[seed % len(NEON)]
        if fin:
            nl = len(name.replace(" ", ""))
            lh = min(1.15, (H + 4.5 - 6.0) / nl)
            m.add(neon_letters(name, col, 1.1, lh * nl, vertical=True).move(0, H + 4.5 - 1.0 - lh * nl, d / 2 + 0.97), name="neonname")
        else:
            lw = min(w * 0.62, 0.95 * len(name) + 0.6)
            m.add(neon_letters(name, col, lw, lw / 6.0).move(0, H + 1.25, d / 2 + 0.06), name="neonname")
    # storefront mullions + door frame
    for i in range(int(w * 0.72 // 2.4) + 1):
        x = -w * 0.36 + i * (w * 0.72) / max(int(w * 0.72 // 2.4), 1)
        _box(m, "dark", 0.1, 2.7, 0.12, x, 1.65, d / 2 + 0.07, "mullion")
    _box(m, "dark", w * 0.72, 0.1, 0.12, 0, 3.0, d / 2 + 0.07, "transom")
    cols = [[0, H / 2, 0, w / 2, H / 2, d / 2, "solid"], [0, H + 0.65, d / 2 - 0.17, w / 2, 0.65, 0.18, "solid"]]
    if fin:
        cols.append([0, (H + 4.5) / 2, d / 2 + 0.45, 0.65, (H + 4.5) / 2, 0.5, "solid"])
    if corner:
        cols.append([-w / 2 + 2.05, (H + 1.2) / 2, d / 2 - 2.05, 2.3 * 0.85, (H + 1.2) / 2, 2.3 * 0.85, "solid"])
    for k in range(1, floors):
        y1 = HG + (k - 1) * FLOOR + 0.55 + 1.75
        cols.append([0, y1 + 0.32, d / 2 + 0.36, (bw + 0.5) / 2, 0.07, 0.38, "plat"])
    anchors = [[sx * (w / 2 - 0.3), H + 1.4, d / 2 + 0.2] for sx in (-1, 1)]
    if fin:
        anchors.append([0, H + 6.5, d / 2 + 0.9])
    return m, cols, anchors


# ------------------------------------------------------------------ glass tower
def tower(w=20.0, d=16.0, floors=14, seed=0, green=False):
    rng = np.random.default_rng(seed)
    m = Model(f"tower_{floors}_{int(w)}")
    common_mats(m, "#c9c6be", "tower_green" if green else "tower", seed % 3, cols=4, rows=4)
    FH = 3.4
    pod_h = 7.6
    tiers = [(w - 1.0, d - 1.0, max(3, int(floors * 0.55))), (w - 4.0, d - 4.0, max(2, int(floors * 0.3)))]
    tiers.append((w - 7.0, d - 7.0, max(1, floors - tiers[0][2] - tiers[1][2])))
    # podium: stone with lobby glass and a canopy
    m.mat("stone", "#ffffff", tex=panel_mat(), scale=1 / 3.0, rough=None)
    _box(m, "stone", w, pod_h, d, 0, pod_h / 2, 0, "podium", uv=1 / 3.0)
    _box(m, "shop", w * 0.8, 5.0, 0.06, 0, 2.7, d / 2 + 0.03, "lobby")
    for i in range(7):
        _box(m, "metal", 0.12, 5.0, 0.12, -w * 0.4 + i * w * 0.8 / 6, 2.7, d / 2 + 0.08, "lobby_mullion")
    _box(m, "metal", w * 0.5, 0.25, 2.2, 0, 5.6, d / 2 + 1.1, "canopy")
    _box(m, "neon", w * 0.5, 0.06, 0.06, 0, 5.45, d / 2 + 2.18, "canopy_neon")
    y = pod_h
    cols, anchors = [[0, pod_h / 2, 0, w / 2, pod_h / 2, d / 2, "solid"]], []
    for ti, (tw, td, nf) in enumerate(tiers):
        th = nf * FH
        body = box(tw, th, td).move(0, y + th / 2, 0)
        for p in body.parts:
            V = p.v[p.f]
            nrm = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0])
            sx = np.abs(nrm[:, 0]) > np.abs(nrm[:, 2])
            along = np.where(sx[:, None], -V[..., 2] * np.sign(nrm[:, 0])[:, None], V[..., 0] * np.sign(nrm[:, 2])[:, None])
            p.uv = np.stack([along / (4 * 3.0), -(V[..., 1] - y) / (4 * FH)], -1)
        m.add(body, "windows", name=f"curtain{ti}")
        for sx in (-1, 1):                      # corner mullion fins
            for sz in (-1, 1):
                _box(m, "metal", 0.35, th, 0.35, sx * tw / 2, y + th / 2, sz * td / 2, "corner_fin")
        for k in range(0, nf, 4):               # mechanical bands every 4 floors
            _box(m, "metal", tw + 0.12, 0.35, td + 0.12, 0, y + k * FH + 0.1, 0, "band")
        cap_y = y + th
        _box(m, "metal", tw + 0.5, 0.5, td + 0.5, 0, cap_y + 0.25, 0, "tier_cap")
        _box(m, "neon", tw + 0.55, 0.08, 0.08, 0, cap_y + 0.1, td / 2 + 0.27, "tier_led")
        _box(m, "neon", tw + 0.55, 0.08, 0.08, 0, cap_y + 0.1, -td / 2 - 0.27, "tier_led")
        cols.append([0, y + th / 2, 0, tw / 2, th / 2, td / 2, "solid"])
        anchors += [[sx * (tw / 2 + 0.2), cap_y + 0.6, sz * (td / 2 + 0.2)] for sx in (-1, 1) for sz in (-1, 1)]
        y = cap_y + 0.5
    # crown + antenna + aircraft light
    tw, td, _ = tiers[-1]
    _box(m, "windows", tw * 0.55, 4.0, td * 0.55, 0, y + 2.0, 0, "crown", uvfn=_uv_facade(y, 3.4))
    _box(m, "neon", tw * 0.57, 0.1, td * 0.57, 0, y + 4.05, 0, "crown_led")
    m.add(cylinder(0.18, 14.0, 8, r_top=0.06).move(0, y + 4 + 7.0, 0), "metal", name="antenna")
    m.mat("redlight", "#ff2a1a", emissive=("#ff2a1a", 4.0), rough=0.3)
    m.add(sphere(0.25, 8, 5).move(0, y + 18.1, 0), "redlight", name="beacon")
    rooftop_clutter(m, tw * 0.7, td * 0.7, y, rng, 2)
    cols.append([0, y + 2.0, 0, tw * 0.28, 2.0, td * 0.28, "solid"])
    return m, cols, anchors


# ------------------------------------------------------------------ apartment block
def apartment(w=16.0, d=14.0, floors=5, seed=0, bare_roof=False):
    rng = np.random.default_rng(seed)
    m = Model(f"apt_{floors}_{int(w)}")
    common_mats(m, "#efe6d6", "apartment", seed % 3, cols=4, rows=4)
    HG = 4.0
    H = HG + (floors - 1) * FLOOR
    # facade: window texture over the whole upper body (stucco with windows)
    body = box(w, H - HG, d).move(0, HG + (H - HG) / 2, 0)
    for p in body.parts:
        V = p.v[p.f]
        nrm = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0])
        sx = np.abs(nrm[:, 0]) > np.abs(nrm[:, 2])
        along = np.where(sx[:, None], -V[..., 2] * np.sign(nrm[:, 0])[:, None], V[..., 0] * np.sign(nrm[:, 2])[:, None])
        p.uv = np.stack([along / (4 * 3.0), -(V[..., 1] - HG) / (4 * FLOOR)], -1)
    m.mat("facade", "#ffffff", tex=windows_mat("apartment", 4, 4, seed % 3), rough=None, metal=None)
    m.add(body, "facade", name="facade")
    # ground floor shops
    _box(m, "stucco", w, HG, d, 0, HG / 2, 0, "ground", uv=1 / 3.0)
    _box(m, "shop", w * 0.75, 2.8, 0.06, 0, 1.6, d / 2 + 0.03, "storefront")
    m.mat("awningtint", "#ffffff", rough=0.85)
    aw = box(w * 0.82, 0.08, 1.6).rotate(x=-16).move(0, 3.45, d / 2 + 0.72)
    aw.paint(lambda P, N: np.where((np.floor(P[:, 0] / 0.55) % 2 == 0)[:, None], np.array([1.0, 1.0, 1.0]), np.array([0.62, 0.62, 0.62])))
    m.add(aw, "awningtint", name="awning")
    _box(m, "trimtint", w + 0.2, 0.3, d + 0.2, 0, HG, 0, "gf_band")
    # balconies (front): slab + rails, every other window column
    ncol = int(w // 3.0)
    for k in range(1, floors):
        yb = HG + (k - 1) * FLOOR
        for c in range(ncol):
            if (c + k) % 2:
                continue
            x = -w / 2 + 1.5 + c * 3.0
            if abs(x) > w / 2 - 1.0:
                continue
            _box(m, "trimtint", 2.4, 0.16, 1.15, x, yb + 0.08, d / 2 + 0.57, "balcony")
            _box(m, "metal", 2.4, 0.05, 0.05, x, yb + 1.05, d / 2 + 1.12, "rail")
            for sx in (-1, 1):
                _box(m, "metal", 0.05, 0.05, 1.1, x + sx * 1.18, yb + 1.05, d / 2 + 0.57, "rail")
            for i in range(9):
                _box(m, "metal", 0.03, 0.9, 0.03, x - 1.15 + i * 0.29, yb + 0.6, d / 2 + 1.12, "baluster")
    # AC units hanging under some side windows
    for k in range(1, floors):
        if rng.random() < 0.6:
            _box(m, "metal", 0.8, 0.5, 0.45, w / 2 + 0.22, HG + (k - 1) * FLOOR + 0.6, rng.uniform(-d / 3, d / 3), "ac_unit")
    # roof
    _box(m, "trimtint", w + 0.3, 0.6, d + 0.3, 0, H + 0.3, 0, "cornice")
    _box(m, "roof", w - 0.4, 0.1, d - 0.4, 0, H + 0.62, 0, "roof")
    if not bare_roof:
        if floors >= 4:
            water_tank(m, w * 0.22, H + 0.6, -d * 0.2)
        _box(m, "stucco", 3.0, 2.6, 3.0, -w * 0.25, H + 0.6 + 1.3, d * 0.15, "stairhouse", uv=1 / 3.0)
        rooftop_clutter(m, w * 0.6, d * 0.5, H + 0.6, rng, 1)
        m.mat("dish", "#e8e8e8", rough=0.4)
        dish = sphere(0.6, 12, 6).scale(1, 0.35, 1).rotate(x=-60).move(w * 0.3, H + 1.5, d * 0.3)
        m.add(dish, "dish", name="dish")
    cols = [[0, H / 2, 0, w / 2, H / 2, d / 2, "solid"], [0, H + 0.3, 0, (w + 0.3) / 2, 0.3, (d + 0.3) / 2, "solid"]]
    for k in range(1, floors):
        yb = HG + (k - 1) * FLOOR
        cols.append([0, yb + 0.08, d / 2 + 0.57, w / 2 - 0.5, 0.08, 0.58, "plat"])
    anchors = [[sx * (w / 2), H + 0.7, d / 2 + 0.1] for sx in (-1, 1)]
    return m, cols, anchors


# ------------------------------------------------------------------ shop row (2-3 storey brick or stucco)
def shops(w=16.0, d=14.0, floors=2, seed=0, style="brick"):
    aw = ["#c8402a", "#2a7ac8", "#1f9a72", "#e89a2a", "#8a3ac8", "#e8487a"][seed % 6]
    m = PR.building(float(w), float(d), int(floors), "brick" if style == "brick" else "concrete", sign=None, awning=aw, night=False,
                    seed=seed, roof_props=True)
    m.materials["facade"] = dict(m.materials["facade"], tex=windows_mat("brick" if style == "brick" else "concrete", 4, 4, seed % 3),
                                 emissive=None, rough=None, metal=None)
    m.materials["shopglass"] = dict(m.materials["shopglass"], emissive=("#ffcf8a", 0.55))
    H = floors * 3.2
    cols = [[0, H / 2, 0, w / 2, H / 2, d / 2, "solid"]]
    anchors = [[sx * (w / 2 - 0.2), H + 0.6, d / 2] for sx in (-1, 1)]
    return m, cols, anchors


# ------------------------------------------------------------------ the far skyline across the bay + a container ship
def skyline(seed=5, n=70, span=1800.0, depth=260.0):
    rng = np.random.default_rng(seed)
    m = Model("skyline")
    m.mat("windows", "#ffffff", tex=windows_mat("tower", 4, 4, 1, 256), rough=None, metal=None)
    m.mat("windows2", "#ffffff", tex=windows_mat("concrete", 4, 4, 2, 256), rough=None, metal=None)
    for i in range(n):
        x = rng.uniform(-span / 2, span / 2)
        z = rng.uniform(-depth / 2, depth / 2)
        centre = 1 - abs(x) / (span / 2)
        h = rng.uniform(25, 70) + 160 * centre ** 2 * rng.uniform(0.3, 1.0)
        w, d = rng.uniform(18, 40), rng.uniform(18, 40)
        b = box(w, h, d).move(x, h / 2, z)
        for p in b.parts:
            V = p.v[p.f]
            nrm = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0])
            sx = np.abs(nrm[:, 0]) > np.abs(nrm[:, 2])
            along = np.where(sx[:, None], V[..., 2], V[..., 0])
            p.uv = np.stack([along / 12.0, -V[..., 1] / 13.6], -1)
        m.add(b, "windows" if rng.random() < 0.6 else "windows2", name="b")
        if h > 120 and rng.random() < 0.5:
            m.add(cylinder(0.8, 25, 6).move(x, h + 12.5, z), "windows", name="spire")
    m.merge_parts()
    return m


def ship(L=180.0):
    m = Model("ship")
    m.mat("hull", "#2a3440", rough=0.6, metal=0.3)
    m.mat("hullred", "#8a2a22", rough=0.7)
    m.mat("deck", "#e8e4dc", rough=0.6)
    m.mat("lamp", "#fff0d0", emissive=("#fff0d0", 3.0))
    hull = rounded_box(28, 14, L, 3, 2).move(0, 1, 0)
    hull.taper(0.6, axis="z")
    m.add(hull, "hull", name="hull")
    m.add(box(27, 3, L * 0.95).move(0, -5, 0), "hullred", name="boot")
    m.add(box(22, 18, 14).move(0, 15, -L * 0.4), "deck", name="bridge")
    cols = ["#c8402a", "#2a5ac8", "#3a8a4a", "#e8a020", "#7a7a80", "#d85a8a", "#e8e4dc"]
    rng = np.random.default_rng(3)
    for zi in range(10):
        for xi in range(8):
            hgt = int(rng.integers(1, 5))
            for k in range(hgt):
                c = cols[int(rng.integers(0, len(cols)))]
                m.mat("c" + c, c, rough=0.7)
                m.add(box(2.4, 2.5, 12).move(-8.4 + xi * 2.45, 8.3 + k * 2.55, -L * 0.3 + zi * 12.4), "c" + c, name="container")
    for z in (-L * 0.45, L * 0.45):
        m.add(sphere(0.8, 6, 4).move(0, 26, z), "lamp", name="light")
    m.merge_parts()
    return m


def grass_cluster(seed=0, size=5.0):
    g = VG.grass_cards(size, density=5, height=(0.25, 0.45), seed=seed, variant="lush", planes=2, tex_size=256)
    return g


def street_palm(seed=0, h=None):
    rng = np.random.default_rng(seed)
    t = VG.tree("palm", height=h or float(rng.uniform(9.0, 12.5)), seed=seed, tex_size=256)
    m = Model("street_palm")
    m.mat("grate", "#3a3d42", rough=0.6, metal=0.6)
    m.add(box(1.4, 0.04, 1.4).move(0, 0.02, 0), "grate", name="grate")
    m.add(t)
    return m


def make(p):
    _EMIT[0] = bool(p.get("night", 0))
    k = p["kind"]
    s, fl, w = int(p["seed"]), int(p["floors"]), float(p["width"])
    if k == "deco":
        return deco(w, 14.0, fl, s, name="THE MANGO")[0]
    if k == "tower":
        return tower(w, 16.0, fl, s)[0]
    if k == "apartment":
        return apartment(w, 14.0, fl, s)[0]
    if k == "shops":
        return shops(w, 14.0, fl, s)[0]
    if k == "skyline":
        return skyline()
    if k == "ship":
        return ship()
    if k == "grass":
        return grass_cluster()
    m = Model("street")
    m.add(deco(16, 14, 4, 1, name="CASA MANGO")[0].move(-10, 0, -10))
    m.add(deco(20, 14, 6, 2, name="FLAMINGO")[0].move(10, 0, -10))
    m.add(tower(20, 16, 14, 3)[0].move(0, 0, -40))
    m.add(apartment(16, 14, 5, 4)[0].rotate(y=90).move(-24, 0, 4))
    m.add(street_palm(1).move(-3, 0, 2))
    m.add(street_palm(2).move(6, 0, 2))
    return m
