"""ps_world - the layout of Port Mango, generated once and shared by the game (world.json inside assets.js) and
the district review scenes (district.model.py). Coordinates: x east, z south, y up, metres; the city is 1000 x 1000
centred on the origin.

Districts: Neon Mile (downtown towers, north), Midtown + Banyan Park (centre), Sunburn Beach + Ocean Drive's Art Deco
hotels (east), the Docks (south-east), Cul-de-Sac Estates (west, the mansion hill), the Mangroves (south-west swamp),
and the elevated highway (z = 180 east-west, x = 240 north-south) whose causeways run out over the water. Port Mango
is an island: the land sinks into the sea past ~540 m, the mainland skyline stands across the bay to the north.

generate() -> {"places": [[asset, x, y, z, yaw_deg, scale, tintA, tintB], ...], "roads": [...], "water": [...],
               "points": [{"type", "x", "z", ...}], "districts": [...], "bounds": [...]}
"""
import math
import numpy as np

SEED = 7
SIZE = 1000.0
PITCH = 60.0          # street grid pitch
ROAD = 10.0           # asphalt width
SW = 2.0              # sidewalk width
HWY_Y = 8.0
HWY_NS_X = 240.0
HWY_EW_Z = 180.0
HWY_EXT = 1300.0      # causeways run out to +-1300 m
SEA_Y = -1.9

# Art Deco hotels, glass towers, apartment blocks and shop rows (built by city.model.py, registered by ps_kit)
HOTEL_NAMES = ["THE MANGO", "FLAMINGO", "CASA COCO", "PELICAN", "SANDPIPER", "CORAL", "MARLIN", "TIDES", "NAUTILUS", "BREEZE",
               "SEAHORSE", "PALMETTO", "LAGUNA", "COLONY"]
DECO = [(3, 16), (4, 20), (5, 16), (6, 20), (3, 12), (4, 16), (5, 20), (3, 20), (6, 16), (4, 12), (5, 16), (3, 16), (4, 20), (6, 20)]
TOWERS = [(10, 20), (14, 20), (18, 20), (22, 20), (12, 16), (16, 16), (20, 20), (26, 20)]
APTS = [(4, 12), (5, 16), (6, 20), (7, 16), (4, 20), (5, 12), (6, 16), (8, 20), (5, 20)]
SHOPS = [(2, 12), (2, 16), (3, 20), (3, 16), (2, 20), (3, 12)]
ARCH = {"deco": [(f"bld_deco_{i}", w, f) for i, (f, w) in enumerate(DECO)],
        "tower": [(f"bld_tower_{i}", w, f) for i, (f, w) in enumerate(TOWERS)],
        "apt": [(f"bld_apt_{i}", w, f) for i, (f, w) in enumerate(APTS)],
        "shops": [(f"bld_shops_{i}", w, f) for i, (f, w) in enumerate(SHOPS)]}
PASTELS = ["#ffd3df", "#c6efe2", "#fff0b4", "#d2e4ff", "#ffe0c4", "#e4d8ff", "#f6f4ee", "#d6f2cc", "#ffcfb8", "#c8ecf4"]
TRIMS = ["#2fb3a6", "#ff6f9f", "#f2a03a", "#4f86d8", "#5ec46a", "#fbfaf6", "#b86fd6", "#2f9fd0", "#e8584a"]
NEONS = ["#ff2f95", "#22e6d6", "#ffaa22", "#9d5cff", "#ff5530", "#4dff7c", "#2f7dff", "#ff3ad8"]


def roof_height(kind, floors):
    """Height of the walkable roof of a city archetype (mirrors city.model.py)."""
    if kind == "deco":
        return 4.2 + (floors - 1) * 3.2 + 0.1
    if kind == "apt":
        return 4.0 + (floors - 1) * 3.2 + 0.67
    if kind == "shops":
        return floors * 3.2 + 0.05
    nf0 = max(3, int(floors * 0.55))
    nf1 = max(2, int(floors * 0.3))
    nf2 = max(1, floors - nf0 - nf1)
    return 7.6 + sum(n * 3.4 + 0.5 for n in (nf0, nf1, nf2))

SIGNS = ["PAWN", "PIZZA", "ARCADE", "CAFE", "GYM", "NOODLES", "BOOKS", "DRIP", "BANANA BAR", "CLUB PRIMAL", "SURF SHACK", "TACOS",
         "VAPE", "LAUNDRY", "BAIL BONDS", "GATOR TOURS", "JEWELS", "TECH HUT", "DONUTS", "SUNSCREEN"]
CAR_COLORS = ["#c8302a", "#2a5ac8", "#e8e8e4", "#1e2024", "#f0c020", "#3a7a4a", "#b05ad0", "#e07a2a", "#8ab0c8"]
HOUSE_COLORS = ["#f4e6c8", "#e8f0e0", "#f8dcd0", "#dce8f4", "#fff2d8", "#e6dcf0"]


def _sstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def height(x, z):
    """Terrain height (mirrored by terrainH in game/src/world.js): a flat city, a hill under the mansions (west), the
    beach sloping into the sea (east), a quay wall at the docks (south-east), the swamp basin (south-west) and the
    island's edge sinking into the sea all round."""
    h = 0.0
    d = math.hypot((x + 430) / 110.0, (z + 60) / 150.0)
    h += 7.0 * max(0.0, 1 - d * d) ** 1.5
    bz = _sstep(240.0, 205.0, z)                    # 1 along the beach, 0 at the docks
    if x > 300:
        t = min(1.0, (x - 300) / 105.0)
        h -= 1.8 * t * t * bz
    if x > 405:
        h -= (x - 405) * 0.08 * bz
    if x > 60:
        if z > 482:
            h -= min(6.0, (z - 482) * 3.0)
        if x > 482 and z > 230:
            h -= min(6.0, (x - 482) * 3.0) * (1 - bz)
    if z > 250 and x < -100:
        t = min(1.0, (z - 250) / 40.0) * min(1.0, (-100 - x) / 25.0) * min(1.0, max(0.0, (530 - z) / 25.0)) * min(1.0, max(0.0, (x + 530) / 25.0))
        h -= 1.2 * t
        h += 0.5 * math.sin(x * 0.05) * math.cos(z * 0.07) * t
    e = max(abs(x) - 540.0, -z - 540.0, z - 540.0)
    if e > 0:
        h -= e * 0.12
    return h


def district_at(x, z):
    if x > 300 and -450 < z < 200:
        return "beach"
    if x > 100 and z > 220:
        return "docks"
    if x < -100 and z > 250:
        return "mangroves"
    if x < -220 and -300 < z < 220:
        return "estates"
    if z < -120 and -220 < x < 220:
        return "neon"
    if -220 < x < 220 and -120 < z < 220:
        return "midtown"
    return "outskirts"


class World:
    def __init__(self):
        self.rng = np.random.default_rng(SEED)
        self.places, self.points, self.roads, self.water = [], [], [], []
        self.lots, self.buildings = [], []

    def put(self, asset, x, z, yaw=0.0, scale=1.0, tintA=None, tintB=None, y=None, meta=None):
        y = height(x, z) if y is None else y
        rec = [asset, round(float(x), 2), round(float(y), 2), round(float(z), 2), round(float(yaw), 1), round(float(scale), 3)]
        if tintA or tintB or meta:
            rec.append(tintA)
            rec.append(tintB)
        if meta:
            rec.append(meta)
        self.places.append(rec)
        return rec

    def point(self, kind, x, z, **kw):
        p = {"type": kind, "x": round(float(x), 2), "z": round(float(z), 2)}
        p.update(kw)
        self.points.append(p)
        return p


def streets(w):
    """The street grid of the city core (neon + midtown): streets every PITCH m. Returns the list of block cells."""
    xs = np.arange(-240, 241, PITCH)
    zs = np.arange(-480, 241, PITCH)
    for x in xs:
        w.roads.append(["ns", float(x), -480.0, 260.0])
    for z in zs:
        w.roads.append(["ew", float(z), -240.0, 290.0])
    # beach avenue (x = 290), docks road (z = 300 from x 100..480), estates loop, swamp road
    w.roads.append(["ns", 290.0, -480.0, 300.0])
    w.roads.append(["ew", 300.0, 100.0, 480.0])
    w.roads.append(["ns", 460.0, 230.0, 480.0])
    for x in (-300.0, -360.0, -420.0):
        w.roads.append(["ns", x, -240.0, 220.0])
    for z in (-240.0, -120.0, 0.0, 120.0, 220.0):
        w.roads.append(["ew", z, -480.0, -240.0])
    w.roads.append(["ew", 260.0, -480.0, 100.0])
    cells = []
    for i in range(len(xs) - 1):
        for j in range(len(zs) - 1):
            cells.append((float(xs[i]) + ROAD / 2 + SW, float(zs[j]) + ROAD / 2 + SW, PITCH - ROAD - 2 * SW, PITCH - ROAD - 2 * SW))
    return cells


def building_tints(rng, kind):
    """(tintA, tintB) for a city archetype: pastel walls, a contrasting trim, a neon colour packed after the colon."""
    neon = NEONS[int(rng.integers(0, len(NEONS)))]
    if kind == "tower":
        return None, "#ffffff:" + neon
    if kind == "shops":
        return (PASTELS[int(rng.integers(0, len(PASTELS)))] if rng.random() < 0.5 else None), TRIMS[int(rng.integers(0, len(TRIMS)))] + ":" + neon
    return PASTELS[int(rng.integers(0, len(PASTELS)))], TRIMS[int(rng.integers(0, len(TRIMS)))] + ":" + neon


def in_highway(x0, z0, x1, z1):
    """Does the rectangle touch the elevated highway corridor (deck + pillars)?"""
    if z0 < HWY_EW_Z + 9 and z1 > HWY_EW_Z - 9:
        return True
    return x0 < HWY_NS_X + 9 and x1 > HWY_NS_X - 9 and z0 < HWY_EW_Z


def fill_block(w, cx, cz, size, district, k):
    """Buildings along the four edges of a block, fronts to the streets: full rows north and south, shorter rows east
    and west between them; a courtyard with dumpsters in the middle. Neon Mile is glass towers with a few hotels and
    apartment blocks; Midtown is apartments, shop rows and Art Deco."""
    rng = w.rng
    half = size / 2
    depth = 14.0
    mix = [("tower", 0.55), ("apt", 0.3), ("deco", 0.15)] if district == "neon" else [("apt", 0.42), ("shops", 0.3), ("deco", 0.28)]
    n = 0
    for side in range(4):
        lo, hi = (0.0, size) if side in (0, 2) else (depth + 0.5, size - depth - 0.5)
        along = lo + 0.5
        while along + 12 <= hi:
            r, kind = rng.random(), mix[-1][0]
            for kk, pk in mix:
                if r < pk:
                    kind = kk
                    break
                r -= pk
            fits = [a for a in ARCH[kind] if along + a[1] <= hi]
            if not fits:
                fits = [a for kk in ("apt", "deco", "shops") for a in ARCH[kk] if along + a[1] <= hi]
                if not fits:
                    break
            aid, wid, floors = fits[int(rng.integers(0, len(fits)))]
            kind = aid.split("_")[1]
            yaw = {0: 180, 1: 90, 2: 0, 3: -90}[side]          # model fronts face +Z: turn them to the street
            ax = along + wid / 2
            if side == 0:
                x, z = cx - half + ax, cz - half + depth / 2
            elif side == 2:
                x, z = cx - half + ax, cz + half - depth / 2
            elif side == 1:
                x, z = cx + half - depth / 2, cz - half + ax
            else:
                x, z = cx - half + depth / 2, cz - half + ax
            hw, hd = (wid / 2, depth / 2) if side in (0, 2) else (depth / 2, wid / 2)
            if in_highway(x - hw, z - hd, x + hw, z + hd):
                along += wid + 1.0
                continue
            tA, tB = building_tints(rng, kind)
            rec = w.put(aid, x, z, yaw, 1.0, tintA=tA, tintB=tB, meta={"bld": 1})
            roof = height(x, z) + roof_height(kind, floors)
            w.buildings.append({"rec": rec, "x": x, "z": z, "hw": hw, "hd": hd, "kind": kind, "floors": floors, "wid": wid, "roof": roof, "yaw": yaw})
            # shop sign + door point on the street side
            fx, fz = {0: (0, -1), 1: (1, 0), 2: (0, 1), 3: (-1, 0)}[side]
            sx_, sz_ = x + fx * (depth / 2 + 0.15), z + fz * (depth / 2 + 0.15)
            sign = SIGNS[(k * 3 + n) % len(SIGNS)]
            if kind in ("shops", "apt") and rng.random() < 0.8:
                w.put("sign_" + sign.lower().replace(" ", "_"), sx_ + fx * 0.25, sz_ + fz * 0.25, yaw, 1.0, y=height(x, z) + 3.75)
                w.point("shop", sx_, sz_, name=sign, yaw=yaw, value=int(rng.integers(120, 480)), district=district)
            elif kind in ("deco", "tower") and rng.random() < 0.5:
                w.point("shop", sx_, sz_, name=sign, yaw=yaw, value=int(rng.integers(160, 520)), district=district)
            if kind in ("apt", "shops") and rng.random() < (0.16 if district == "neon" else 0.05):
                w.put("neonbanana", x, z, yaw, 0.8, y=roof + 0.5)
            along += wid + 1.0
            n += 1
    # courtyard: dumpsters, boxes, a tree
    for i in range(int(rng.integers(1, 3))):
        w.put("dumpster", cx + rng.uniform(-6, 6), cz + rng.uniform(-6, 6), rng.uniform(0, 360))
    w.put("ped_box", cx + rng.uniform(-5, 5), cz + rng.uniform(-5, 5), rng.uniform(0, 360))
    if rng.random() < 0.5:
        w.put("trashbag", cx + rng.uniform(-6, 6), cz + rng.uniform(-6, 6), rng.uniform(0, 360))
    if rng.random() < 0.6:
        w.put("street_palm", cx + rng.uniform(-3, 3), cz + rng.uniform(-3, 3), rng.uniform(0, 360), rng.uniform(0.85, 1.05), meta={"tree": 1})
    w.point("courtyard", cx, cz, district=district)


def dress_streets(w, cells):
    """Lamps, traffic lights, hydrants, benches, parked cars, bus stops, vending machines along the core grid."""
    rng = w.rng
    xs = np.arange(-240, 241, PITCH)
    zs = np.arange(-480, 241, PITCH)
    for x in xs:
        for z in zs:
            # traffic lights at every junction corner (2 of 4), lamps mid-block
            for sx, sz in ((-1, -1), (1, 1)):
                w.put("traffic_light", x + sx * (ROAD / 2 + 0.6), z + sz * (ROAD / 2 + 0.6), 180 if sz > 0 else 0)
            for sx in (-1, 1):
                if z < 240:
                    w.put("street_lamp", x + sx * (ROAD / 2 + 0.6), z + PITCH / 2, 90 if sx > 0 else -90)
                if x < 240:
                    w.put("street_lamp", x + PITCH / 2, z + sx * (ROAD / 2 + 0.6), 180 if sx > 0 else 0)
    k = 0
    for cx, cz, sz, _ in cells:
        d = district_at(cx + sz / 2, cz + sz / 2)
        street_z = cz - SW - ROAD / 2             # the street north of this cell
        street_x = cx - SW - ROAD / 2             # the street west of this cell
        for i, along in enumerate(np.arange(cx + 4, cx + sz - 4, 9.0)):
            r = rng.random()
            if r < 0.35:                          # parked at the kerb (alternating sides of the street)
                side = 1 if i % 2 else -1
                kind = ["sedan", "taxi", "suv"][int(rng.integers(0, 3))]
                w.put("car_" + kind, along, street_z + side * (ROAD / 2 - 1.05), 90 + rng.normal(0, 2), 1.0,
                      tintA=None if kind == "taxi" else CAR_COLORS[int(rng.integers(0, len(CAR_COLORS)))], meta={"car": 1})
            elif r < 0.5:
                w.put(["hydrant", "trash_can", "mailbox", "vending", "atm", "parkbench"][int(rng.integers(0, 6))], along, cz - SW / 2 - 0.3 - 0.2, rng.uniform(0, 360))
        for i, along in enumerate(np.arange(cz + 4, cz + sz - 4, 9.0)):
            r = rng.random()
            if r < 0.35:
                side = 1 if i % 2 else -1
                kind = ["sedan", "taxi", "suv"][int(rng.integers(0, 3))]
                w.put("car_" + kind, street_x + side * (ROAD / 2 - 1.05), along, rng.normal(0, 2), 1.0,
                      tintA=None if kind == "taxi" else CAR_COLORS[int(rng.integers(0, len(CAR_COLORS)))], meta={"car": 1})
            elif r < 0.45:
                w.put(["hydrant", "trash_can", "mailbox", "traffic_cone", "bollard"][int(rng.integers(0, 5))], cx - SW / 2 - 0.5, along, rng.uniform(0, 360))
        if k % 5 == 2:
            w.put("busstop", cx + sz / 2, cz - SW / 2 - 0.4, 180)
        k += 1
    # palm-lined boulevards: royal palms in tree grates on both sidewalks, clear of junctions and lamps
    off = ROAD / 2 + SW * 0.55
    for z in (-420.0, -300.0, -180.0, -60.0, 120.0):
        for x0 in xs[:-1]:
            for a in (15.0, 45.0):
                for sd in (-1, 1):
                    x, zz = x0 + a + rng.uniform(-1.5, 1.5), z + sd * off
                    if in_highway(x - 1, zz - 1, x + 1, zz + 1) or (-60 < x < 120 and 0 < zz < 180):
                        continue
                    w.put("street_palm", x, zz, rng.uniform(0, 360), rng.uniform(0.9, 1.1), meta={"tree": 1})
    for x in (-120.0, 0.0, 120.0):
        for z0 in zs[:-1]:
            for a in (15.0, 45.0):
                for sd in (-1, 1):
                    xx, z = x + sd * off, z0 + a + rng.uniform(-1.5, 1.5)
                    if in_highway(xx - 1, z - 1, xx + 1, z + 1) or (-60 < xx < 120 and 0 < z < 180):
                        continue
                    w.put("street_palm", xx, z, rng.uniform(0, 360), rng.uniform(0.9, 1.1), meta={"tree": 1})


AC_HQ = (150.0, -90.0)


def neon_and_midtown(w, cells):
    k = 0
    for cx, cz, sz, _ in cells:
        d = district_at(cx + sz / 2, cz + sz / 2)
        if d not in ("neon", "midtown"):
            continue
        centre = (cx + sz / 2, cz + sz / 2)
        # Banyan Park takes the 2x2 blocks around (0, 60); Animal Control HQ has a block of its own
        if -60 <= cx <= 70 and 0 <= cz <= 130:
            continue
        if cx <= AC_HQ[0] <= cx + sz and cz <= AC_HQ[1] <= cz + sz:
            continue
        fill_block(w, centre[0], centre[1], sz, d, k)
        k += 1


def park(w):
    """Banyan Park: four blocks (x -60..120, z 0..180 minus streets) of lawn, big trees (the treehouse), paths, the
    storm-drain pipe den on its south edge under the highway."""
    rng = w.rng
    w.lots.append(["park", -56, 4, 116, 176])
    big = [(-20, 40), (50, 60), (10, 120), (80, 140), (-30, 150)]
    for i, (x, z) in enumerate(big):
        w.put("tree_banyan", x, z, rng.uniform(0, 360), rng.uniform(0.9, 1.15), meta={"tree": 1, "canopy": 1})
    w.put("treehouse", -20, 40, 0, 1.0, meta={"base": "treehouse"})
    w.point("base", -20, 40, base="treehouse", name="Banyan Treehouse", y=13.8)
    for i in range(26):
        x, z = rng.uniform(-50, 110), rng.uniform(8, 170)
        if any(math.hypot(x - bx, z - bz) < 12 for bx, bz in big):
            continue
        w.put(["palm", "bush", "rock", "bush"][int(rng.integers(0, 4))], x, z, rng.uniform(0, 360), rng.uniform(0.8, 1.2))
    for i in range(170):
        x, z = rng.uniform(-52, 114), rng.uniform(6, 172)
        if abs(z - 90) < 3 or any(math.hypot(x - bx, z - bz) < 3 for bx, bz in big):
            continue
        w.put("grass_clump", x, z, rng.uniform(0, 360), rng.uniform(0.8, 1.3), meta={"grass": 1})
    for i in range(6):
        w.put("parkbench", -40 + i * 28, 90, 0)
    w.put("stall", 30, 20, 180)
    w.point("stall", 30, 21.5, name="FRUIT", value=60)
    w.put("stall", 90, 100, 90)
    w.point("stall", 91.5, 100, name="HOT DOGS", value=80)
    w.put("hammock", 60, 160, 20)
    w.put("pipeden", 30, 176, 0, 1.0, meta={"base": "pipeden"})
    w.point("base", 30, 178, base="pipeden", name="Storm Drain Den", y=0.4)
    # raccoon market under the highway by the drain
    w.point("market", 46, 172, faction="raccoon", name="Bandit Dupree", title="Trash Panda Syndicate")


def beach(w):
    rng = w.rng
    w.lots.append(["sand", 300, -450, 420, 200])
    for z in np.arange(-440, 200, 12.0):
        w.put("boardwalk", 299.5, z, 0, 1.0, y=0.0)
    # Ocean Drive: Art Deco hotels shoulder to shoulder along the beach avenue (x = 290), facing the sand
    front = 290 - ROAD / 2 - SW
    shops = ["SURF SHACK", "SUNSCREEN", "TACOS", "DONUTS", "JEWELS", "ARCADE", "CAFE", "BANANA BAR"]
    zs = np.arange(-480, 241, PITCH)
    i = 0
    for z0, z1 in zip(zs[:-1], zs[1:]):
        lo, hi = z0 + ROAD / 2 + SW + 0.6, z1 - ROAD / 2 - SW - 0.6
        along = lo
        while along + 12 <= hi:
            fits = [a for a in ARCH["deco"] if along + a[1] <= hi and a[1] >= 16] or [a for a in ARCH["deco"] if along + a[1] <= hi]
            if not fits:
                break
            aid, wid, floors = fits[int(rng.integers(0, len(fits)))]
            x, z = front - 7.0, along + wid / 2
            if in_highway(x - 7, z - wid / 2, x + 7, z + wid / 2):
                along += wid + 1.5
                continue
            tA, tB = PASTELS[i % len(PASTELS)], TRIMS[(i * 3 + 1) % len(TRIMS)] + ":" + NEONS[i % len(NEONS)]
            w.put(aid, x, z, 90, 1.0, tintA=tA, tintB=tB, meta={"bld": 1})
            w.buildings.append({"x": x, "z": z, "hw": 7.0, "hd": wid / 2, "kind": "deco", "floors": floors, "wid": wid,
                                "roof": height(x, z) + roof_height("deco", floors), "yaw": 90})
            sign = shops[i % len(shops)]
            w.point("shop", front + 0.2, z, name=sign, yaw=90, value=int(rng.integers(150, 500)), district="beach")
            along += wid + 1.5
            i += 1
    for z in np.arange(-420, 180, 24.0):
        w.put("palm", 305 + rng.uniform(-2, 2), z + rng.uniform(-4, 4), rng.uniform(0, 360), rng.uniform(0.9, 1.2), meta={"tree": 1})
    for i in range(110):
        x, z = rng.uniform(318, 388), rng.uniform(-430, 190)
        w.put("umbrella", x, z, rng.uniform(0, 360), 1.0, tintA=["#f0b030", "#e85a3a", "#2a8fd8", "#58c050", "#f05aa0"][i % 5])
    for z in (-300, -100, 100):
        w.put("lifeguard", 370, z, -90)
        w.point("perch", 370, z, y=height(370, z) + 3.0)
    w.put("pier", 440, -100, 90, 1.0, y=0.0, meta={"pier": 1})
    w.put("pier", 464, -100, 90, 1.0, y=0.0, meta={"pier": 1})
    w.put("stall", 420, -96, 90, 1.0, y=2.1)
    w.point("stall", 421.5, -96, name="BAIT & ICE CREAM", value=70, y=2.1)
    for i in range(14):
        w.put("coconut", 305 + rng.uniform(-3, 3), rng.uniform(-420, 180), rng.uniform(0, 360), 1.0, meta={"pick": "coconut"})
    for i in range(6):
        w.put("car_" + ["sedan", "suv", "taxi"][i % 3], 290 + ROAD / 2 - 1.05, -380 + i * 70, 0, 1.0, tintA=None if i % 3 == 2 else CAR_COLORS[i % len(CAR_COLORS)], meta={"car": 1})
    # pigeon post: on the pier end
    w.point("market", 470, -92, faction="pigeon", name="Lady Coo", title="The Pigeon Post", y=2.3)
    w.point("perch", 468, -104, y=3.2)


def docks(w):
    rng = w.rng
    w.lots.append(["concrete", 100, 230, 480, 480])
    colors = ["#c8402a", "#2a5ac8", "#3a8a4a", "#e8a020", "#7a7a80", "#d85a8a"]
    # container yard: stacks in rows
    for row, z in enumerate(np.arange(330, 470, 14.0)):
        for i, x in enumerate(np.arange(120, 300, 7.0)):
            if rng.random() < 0.25:
                continue
            h = int(rng.integers(1, 4))
            for lvl in range(h):
                w.put("container", x, z, 90 + rng.normal(0, 1.5), 1.0, tintA=colors[int(rng.integers(0, len(colors)))], y=height(x, z) + lvl * 2.59,
                      meta={"climb": 1, "box": 1})
    w.put("crane", 380, 420, 0, 1.0, meta={"crane": 1})
    w.put("crane", 420, 340, 180, 1.0, meta={"crane": 1})
    w.put("warehouse", 180, 265, 180, 1.0, meta={"bld": 1, "warehouse": 1})
    w.put("warehouse", 330, 265, 180, 1.0, meta={"bld": 1, "warehouse": 1})
    w.point("warehouse", 180, 282, name="Dockside Storage", value=900)
    w.point("warehouse", 330, 282, name="Import Export Ltd", value=1200)
    for i in range(5):
        w.put("truck", 150 + i * 28, 300 + 7.0, 180, 1.0, meta={"car": 1, "truck": 1})
        w.point("truck", 150 + i * 28, 300 + 7.0 + 3.5, value=int(rng.integers(300, 700)))
    for i in range(10):
        w.put(["ped_box", "trashbag", "traffic_cone", "jersey_barrier"][int(rng.integers(0, 4))], rng.uniform(110, 300), rng.uniform(300, 330), rng.uniform(0, 360))
    for x in np.arange(120, 460, 40.0):
        w.put("street_lamp", x, 318, 0)
    w.put("airboat", 440, 500, 20, 1.0, y=-1.5, meta={"car": 1, "boat": 1})
    # the Swamp Lords' envoy at the docks? no - seagulls here
    w.point("market", 440, 460, faction="seagull", name="Captain Squawk", title="The Pigeon Post (dock branch)")


def estates(w):
    rng = w.rng
    w.lots.append(["grass", -500, -300, -220, 220])
    hc = HOUSE_COLORS
    i = 0
    for z in np.arange(-210, 200, 30.0):
        for x in (-270, -330, -390):
            if rng.random() < 0.12:
                continue
            yaw = 0 if int(z) % 60 == 30 - 60 or (int(z / 30) % 2 == 0) else 180
            yaw = 180 if (int((z + 210) / 30) % 2 == 0) else 0
            w.put("house", x, z, yaw, 1.0, tintA=hc[i % len(hc)], meta={"bld": 1, "house": 1})
            w.point("house", x, z + (6.2 if yaw == 0 else -6.2), value=int(rng.integers(100, 350)))
            if rng.random() < 0.5:
                w.put("pool", x, z + (-12 if yaw == 0 else 12), 0)
            w.put("fence", x, z + (-16 if yaw == 0 else 16), 0)
            if rng.random() < 0.6:
                w.put("car_" + ["sedan", "suv"][int(rng.integers(0, 2))], x + 7, z + (7 if yaw == 0 else -7), yaw, 1.0, tintA=CAR_COLORS[int(rng.integers(0, len(CAR_COLORS)))], meta={"car": 1})
            if rng.random() < 0.7:
                w.put("palm", x + rng.uniform(-9, 9), z + rng.uniform(-9, 9), rng.uniform(0, 360), rng.uniform(0.8, 1.1), meta={"tree": 1})
            for g in range(3):
                gx, gz = x + rng.uniform(-11, 11), z + rng.choice([-1, 1]) * rng.uniform(7, 13)
                w.put("grass_clump", gx, gz, rng.uniform(0, 360), rng.uniform(0.8, 1.2), meta={"grass": 1})
            i += 1
    # mansion row on the hill
    for j, z in enumerate((-140, -60, 20, 100)):
        w.put("mansion", -455, z, 90, 1.0, meta={"bld": 1, "mansion": 1})
        w.point("mansion", -447, z, value=int(rng.integers(900, 2500)), name=["Flamingo Villa", "Casa Yacht Bro", "Chateau Fetch", "Villa Influenza"][j])
        w.put("pool", -420, z + 18, 0)
        w.put("car_suv", -430, z - 14, 90, 1.0, tintA="#1e2024", meta={"car": 1})
        for k in range(3):
            w.put("palm", -440 + rng.uniform(-10, 10), z + rng.uniform(-20, 20), rng.uniform(0, 360), rng.uniform(1.0, 1.3), meta={"tree": 1})
    w.put("cart", -300, -195, 45, 1.0, meta={"car": 1, "cart": 1})
    w.put("cart", -360, 190, -45, 1.0, meta={"car": 1, "cart": 1})
    # the Stray Union behind the dog park
    w.point("market", -250, 60, faction="dog", name="Big Mutt", title="The Stray Union")
    w.point("market", -254, 66, faction="cat", name="Duchess", title="The Stray Union")
    w.put("parkbench", -248, 56, 0)
    w.put("fence", -240, 50, 90)


def mangroves(w):
    rng = w.rng
    w.lots.append(["mud", -500, 250, -100, 500])
    w.water.append(["swamp", -516, 262, -108, 516, -0.6])
    for i in range(70):
        x, z = rng.uniform(-490, -110), rng.uniform(290, 500)
        w.put("mangrove", x, z, rng.uniform(0, 360), rng.uniform(0.8, 1.3), y=-0.6, meta={"tree": 1, "canopy": 1})
    # boardwalk from the road (z = 250) south into the swamp, with a shack platform
    for z in np.arange(262, 420, 12.0):
        w.put("boardwalk", -300, z, 0, 1.0, y=-0.2)
    for x in np.arange(-312, -200, 12.0):
        w.put("boardwalk", x, 420, 90, 1.0, y=-0.2)
    w.put("stall", -204, 424, 90, 1.0, y=0.75)
    w.point("stall", -202, 424, name="GATOR JERKY", value=50, y=0.75)
    w.put("airboat", -340, 440, 70, 1.0, y=-0.6, meta={"car": 1, "boat": 1})
    w.put("airboat", -300, 262, 0, 1.0, y=-0.6, meta={"car": 1, "boat": 1})
    w.point("market", -220, 440, faction="gator", name="Grandpa Gums", title="The Swamp Lords", y=-0.2)
    for i in range(8):
        w.put("rock", rng.uniform(-480, -120), rng.uniform(300, 490), rng.uniform(0, 360), rng.uniform(1.0, 2.0), y=-0.9)
    for i in range(6):
        w.point("iguana", rng.uniform(-470, -130), rng.uniform(300, 480), y=-0.5)


def highway(w):
    """Elevated highway: east-west at z = 180 and north-south at x = 240, on causeways out over the sea (+-1300 m)."""
    rng = w.rng
    for x in np.arange(-HWY_EXT, HWY_EXT + 1, 30.0):
        w.put("highway", x, HWY_EW_Z, 90, 1.0, y=0.0, meta={"hwy": 1})
        _pillar(w, x, HWY_EW_Z, 90)
    for z in np.arange(-HWY_EXT, HWY_EW_Z - 10, 30.0):
        w.put("highway", HWY_NS_X, z, 0, 1.0, y=0.0, meta={"hwy": 1})
        _pillar(w, HWY_NS_X, z, 0)
    # billboards along it
    for x, z, yaw in ((-200, HWY_EW_Z + 12, 180), (120, HWY_EW_Z - 12, 0), (HWY_NS_X + 12, -300, 90), (HWY_NS_X - 12, -80, -90)):
        w.put("billboard", x, z, yaw, 1.0, y=HWY_Y, meta={"base": "billboard" if x == 120 else None})
    w.point("base", 120, HWY_EW_Z - 12, base="billboard", name="Highway Billboard Camp", y=HWY_Y + 9.4)
    # traffic on the highway (cars drive along it)
    for i in range(14):
        w.put("car_" + ["sedan", "suv", "taxi"][i % 3], -1250 + i * 180, HWY_EW_Z + (-3.5 if i % 2 else 3.5), 90 if i % 2 else -90, 1.0,
              tintA=None if i % 3 == 2 else CAR_COLORS[i % len(CAR_COLORS)], y=HWY_Y, meta={"car": 1, "hwy": 1})


def _pillar(w, x, z, yaw):
    """A highway pillar; out at sea a second one underneath reaches down to the seabed."""
    g = height(x, z)
    w.put("pillar", x, z, yaw, 1.0, y=min(0.0, max(g, -6.5)), meta={"climb": 1})
    if g < -0.5:
        w.put("pillar", x, z, yaw, 1.0, y=min(0.0, max(g, -6.5)) - 6.9, meta={"under": 1})


def far(w):
    """What you see across the water: the mainland skyline to the north, a container ship at anchor to the east."""
    w.put("skyline", 0, -1200, 0, 1.0, y=SEA_Y - 4.0, meta={"far": 1})
    w.put("skyline", -1350, -520, 70, 0.8, y=SEA_Y - 4.0, meta={"far": 1})
    w.put("ship", 820, -260, 12, 1.0, y=SEA_Y, meta={"far": 1})
    w.put("ship", 700, 760, -30, 1.0, y=SEA_Y, meta={"far": 1})


def rooftop_nest(w):
    """The water-tower nest sits on the flat roof of the apartment block nearest (-150, -70)."""
    best = min((b for b in w.buildings if b["kind"] in ("apt", "shops")), key=lambda b: math.hypot(b["x"] + 150, b["z"] + 70))
    if best["kind"] != "apt" or "rec" in best:
        # make it a plain 6-storey apartment block with a bare roof of the same width
        aid = "bld_apt_nest_%d" % int(best["wid"])
        best["rec"][0] = aid
        best["kind"], best["floors"] = "apt", 6
        best["roof"] = height(best["x"], best["z"]) + roof_height("apt", 6)
    w.put("watertower", best["x"], best["z"], 0, 1.0, y=best["roof"], meta={"base": "watertower"})
    w.point("base", best["x"], best["z"], base="watertower", name="Water Tower Nest", y=best["roof"] + 4.4)
    w.nest = best


def ac_hq(w):
    """Port Mango Animal Control HQ: a concrete block building with its vans lined up out front (north midtown)."""
    x, z = AC_HQ
    w.put("warehouse", x, z, 180, 1.0, meta={"bld": 1, "ac": 1})
    w.put("sign_animal_control", x, z - 15.4, 180, 1.0, y=height(x, z) + 7.0)
    for i in range(4):
        w.put("van", x - 13 + i * 6.5, z - 19.5, 90, 1.0, meta={"car": 1, "van": 1})
    w.point("achq", x, z - 18)


def loot(w):
    """Loose loot: phones on benches, bags by the beach, briefcases downtown, golden bananas hidden up high."""
    rng = w.rng
    kinds = ["phone", "handbag", "watch", "laptop", "briefcase", "jewelbox", "trophy", "cashbag"]
    for i in range(60):
        d = ["neon", "midtown", "beach", "estates", "docks"][i % 5]
        for _ in range(20):
            x, z = rng.uniform(-480, 480), rng.uniform(-480, 480)
            if district_at(x, z) == d:
                break
        k = kinds[int(rng.integers(0, len(kinds)))]
        w.put(k, x, z, rng.uniform(0, 360), 1.0, meta={"pick": k})
    for i in range(30):
        x, z = rng.uniform(-480, 480), rng.uniform(-480, 480)
        w.put("banana", x, z, rng.uniform(0, 360), 1.0, meta={"pick": "banana"})
    # golden bananas: on specific high places (rooftops, crane, billboard, pier end, mansion roof)
    n = w.nest
    tall = max((b for b in w.buildings if b["kind"] == "tower"), key=lambda b: b["roof"])
    hotel = max((b for b in w.buildings if b["kind"] == "deco"), key=lambda b: b["roof"])
    for x, y, z in ((380, 16.2, 420), (120, HWY_Y + 13.2, HWY_EW_Z - 12), (476, 2.4, -100), (-455, 11.0, -60), (tall["x"], tall["roof"] + 0.6, tall["z"]),
                    (-20, 16.0, 40), (HWY_NS_X, HWY_Y + 0.5, -400), (300, 2.59 * 3 + 0.2, 400), (n["x"], n["roof"] + 9.5, n["z"]), (-300, 0.9, 262),
                    (hotel["x"], hotel["roof"] + 0.6, hotel["z"])):
        w.put("goldbanana", x, z, 0, 1.4, y=y, meta={"pick": "goldbanana"})


def generate():
    w = World()
    cells = streets(w)
    neon_and_midtown(w, cells)
    dress_streets(w, cells)
    park(w)
    beach(w)
    docks(w)
    estates(w)
    mangroves(w)
    highway(w)
    far(w)
    rooftop_nest(w)
    ac_hq(w)
    loot(w)
    w.water.insert(0, ["sea", -2600, -2600, 2600, 2600, SEA_Y])
    # ransom drop points (one per district), fast-travel anchors, player spawn
    for name, x, z in (("Neon Mile fountain", 0, -300), ("Pier end", 470, -100), ("Container row 7", 220, 400), ("Dog park", -250, 70),
                       ("Swamp dock", -300, 410), ("Banyan Park gazebo", 30, 100)):
        w.point("drop", x, z, name=name)
    w.point("spawn", -10, 70, yaw=0)
    return {"places": w.places, "points": w.points, "roads": w.roads, "water": w.water, "lots": w.lots,
            "size": SIZE, "pitch": PITCH, "road": ROAD, "sw": SW, "hwy_y": HWY_Y, "hwy_ns_x": HWY_NS_X, "hwy_ew_z": HWY_EW_Z,
            "hwy_ext": HWY_EXT, "sea_y": SEA_Y}


if __name__ == "__main__":
    import json
    d = generate()
    from collections import Counter
    c = Counter(p[0] for p in d["places"])
    print(len(d["places"]), "placements,", len(d["points"]), "points")
    for k, v in sorted(c.items(), key=lambda kv: -kv[1])[:40]:
        print(f"  {k:28s} {v}")
