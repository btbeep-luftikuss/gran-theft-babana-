"""ps_kit - the Primate Suspect asset registry: every model and rig the game loads, by id.

GAME_MODELS[id] = (builder -> forge3d.Model, options)
    options: tris (simplify target), tex (texture size), cols (colliders, local space: [cx, cy, cz, hx, hy, hz, kind]),
             anchors (swing points [x, y, z]), wind (foliage sway), noshadow
GAME_RIGS[id]   = (builder -> packed rig, options)

Collider kinds: 'solid' (blocks + climbable), 'thin' (blocks, not climbable: poles), 'plat' (walkable slab), 'soft'
(no collision, just an interaction volume).
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent.parent))

import forge3d as G                       # noqa: E402
from forge3d import *                     # noqa: E402,F401,F403
import forge_props as PR                  # noqa: E402
import forge_veg as VG                    # noqa: E402

_MODS = {}


def load_model_py(name):
    """Import a .model.py from this folder as a module (so rigs and kits can share code)."""
    if name in _MODS:
        return _MODS[name]
    p = HERE / f"{name}.model.py"
    spec = importlib.util.spec_from_file_location("ps_" + name.replace("-", "_"), p)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    _MODS[name] = mod
    return mod


def props():
    return load_model_py("props")


def vehicles():
    return load_model_py("vehicles")


def city():
    return load_model_py("city")


# ------------------------------------------------------------------ rigs
def _pockets_rig():
    """Pockets: the whole body hero-baked into one skinned mesh (fur detail in the normal map, fur + belly colour masks
    in the ORM blue channel so the game can recolour him), outfits as rigid toggleable meshes."""
    from export_game import pack_skinned_rig, arms_out_bind, bind_sculpts
    import forge_sculpt as S
    mod = load_model_py("pockets")
    p = dict(mod.PARAMS)
    r = mod.rig(p, tintable=True)
    bind = arms_out_bind(r, abduct=42, flex=22)     # baked with the arms held out, so they never melt into the legs
    sc = bind_sculpts(r, bind)
    eyes = [sc.pop("eye_l"), sc.pop("eye_r")]
    head = S.blend(sc.pop("head"), sc.pop("jaw"), sc.pop("brow_l"), sc.pop("brow_r"), k=0.006)
    head = head.detail("wrinkles", amp=0.0004, scale=0.005, axis=(1, 0, 0), seed=int(p["seed"]))
    body = S.blend(*sc.values(), k=0.022).detail("fur", amp=0.0035, scale=0.016, axis=(0, 1, 0), seed=int(p["seed"]))
    body = S.blend(body, head, k=0.014).add(*eyes, k=0.0)
    extra = mod.outfit_bones(p, "all", tintable=True)
    return pack_skinned_rig(r, body, extra, tris=10000, tex=1024, fur_len=mod.FUR_LEN, flags=17 | 128, bind=bind)


def _human_rig():
    """Pedestrians + Animal Control: one skinned mesh (shirt / pants / skin colour masks), role outfits as rigid bones."""
    from export_game import pack_skinned_rig, arms_out_bind, bind_sculpts
    import forge_sculpt as S
    mod = load_model_py("human")
    p = dict(mod.PARAMS)
    r = mod.rig(p, tintable=True)
    bind = arms_out_bind(r, abduct=30, flex=8)      # same fix as Pockets: hands baked clear of the hips
    body = S.blend(*[s for s in bind_sculpts(r, bind).values() if s is not None], k=0.02)
    extra = mod.outfit_bones(p, "all", tintable=True)
    return pack_skinned_rig(r, body, extra, tris=4200, tex=512, exclusive=(), flags=16, extra_res=48, extra_tris=500, bind=bind)


def _animal_rig(kind):
    def fn():
        from export_game import pack_rig
        mod = load_model_py("animals")
        r = mod.ANIMALS[kind](True)
        return pack_rig(r, (), res=44 if kind != "gator" else 64, tris_per_bone=600)
    return fn


GAME_RIGS = {"pockets": (_pockets_rig, {}), "human": (_human_rig, {})}
for _k in ("raccoon", "pigeon", "seagull", "dog", "cat", "gator", "iguana"):
    GAME_RIGS[_k] = (_animal_rig(_k), {})


# ------------------------------------------------------------------ buildings (archetypes, instanced by the world)
def building_arch(style, floors, width):
    def fn():
        night = style in ("brick", "glass")
        m = PR.building(float(width), 14.0, int(floors), style, sign=None, night=True, seed=floors * 7 + width, roof_props=True)
        if style in ("concrete", "apartment"):
            # lit windows at night come from the facade's emissive map; the kit handles the night variants
            pass
        return m
    H = floors * 3.2
    return fn, {"tex": 512, "cols": [[0, (H + 0.5) / 2 + 0.1, 0, width / 2, (H + 0.5) / 2, 7.0, "solid"]],
                "anchors": [[-width / 2 + 1, H + 0.6, 7.2], [width / 2 - 1, H + 0.6, 7.2]], "bld": 1}


def road_seg():
    m = Model("road_seg")
    m.mat("asphalt", "#ffffff", tex="asphalt:road", rough=None)
    import ps_world
    L, w = 52.0, ps_world.ROAD
    rd = box(w, 0.04, L).move(0, -0.02, 0)
    for p in rd.parts:
        V = p.v[p.f]
        p.uv = np.stack([(V[..., 0] + w / 2) / w, V[..., 2] / w], -1)
    m.add(rd, "asphalt", name="road")
    return m


def junction():
    m = Model("junction")
    m.mat("asphalt", "#ffffff", tex="asphalt", scale=1 / 4.0, rough=None)
    import ps_world
    c = box(ps_world.ROAD, 0.04, ps_world.ROAD).move(0, -0.02, 0)
    c.uv("planar", axis="y")
    m.add(c, "asphalt", name="junction")
    return m


def sign_asset(text):
    return lambda: props().sign_shop(text, "#1c2430" if len(text) % 2 else "#2a1838", ["#ffd447", "#5ad8ff", "#ff5aa0", "#8aff5a"][len(text) % 4])


def car_body(kind):
    return lambda: vehicles().KIT_CARS[kind]()


def wheel_asset(r, w):
    return lambda: vehicles().wheel(r, w)


P = lambda name, **kw: (lambda: getattr(props(), name)(**kw))
V = lambda name, **kw: (lambda: getattr(vehicles(), name)(**kw))
PRP = lambda name, **kw: (lambda: getattr(PR, name)(**kw))

GAME_MODELS = {
    # streets
    "road_seg": (road_seg, {"noshadow": 1}),
    "junction": (junction, {"noshadow": 1}),
    "street_lamp": (PRP("street_lamp"), {"cols": [[0, 3, 0, 0.12, 3, 0.12, "thin"]], "anchors": [[1.25, 6.1, 0]]}),
    "traffic_light": (PRP("traffic_light"), {"cols": [[0, 2.1, 0, 0.1, 2.1, 0.1, "thin"]], "anchors": [[0, 4.2, 0.2]]}),
    "hydrant": (PRP("hydrant"), {"cols": [[0, 0.38, 0, 0.14, 0.38, 0.14, "thin"]], "pick": "hydrant"}),
    "trash_can": (PRP("trash_can"), {"cols": [[0, 0.48, 0, 0.3, 0.48, 0.3, "thin"]], "throw": 1}),
    "mailbox": (PRP("mailbox"), {"cols": [[0, 0.6, 0, 0.35, 0.6, 0.3, "thin"]]}),
    "traffic_cone": (PRP("traffic_cone"), {"throw": 1}),
    "jersey_barrier": (PRP("jersey_barrier"), {"cols": [[0, 0.4, 0, 0.3, 0.4, 1.5, "solid"]]}),
    "bollard": (P("bollard"), {"cols": [[0, 0.45, 0, 0.15, 0.45, 0.15, "thin"]]}),
    "parkbench": (PRP("bench"), {"cols": [[0, 0.25, 0, 0.9, 0.25, 0.3, "plat"]]}),
    "busstop": (P("busstop"), {"cols": [[0, 2.62, 0, 1.8, 0.06, 0.8, "plat"], [-1.6, 1.3, -0.6, 0.06, 1.3, 0.06, "thin"], [1.6, 1.3, -0.6, 0.06, 1.3, 0.06, "thin"]]}),
    "vending": (P("vending"), {"cols": [[0, 0.95, 0, 0.5, 0.95, 0.4, "solid"]], "pick": "vending"}),
    "atm": (P("atm"), {"cols": [[0, 0.95, 0, 0.45, 0.95, 0.35, "solid"]], "pick": "atm"}),
    "dumpster": (P("dumpster"), {"cols": [[0, 0.72, 0, 1.0, 0.72, 0.7, "solid"]]}),
    "ped_box": (P("ped_box"), {"cols": [[0, 0.25, 0, 0.3, 0.25, 0.25, "plat"]], "throw": 1}),
    "trashbag": (P("trashbag"), {"throw": 1, "tris": 300}),
    "neonbanana": (P("neonbanana"), {}),
    # vehicles (bodies; wheels separate)
    "car_sedan": (car_body("sedan"), {"veh": "sedan", "cols": [[0, 0.7, 0, 0.92, 0.7, 2.2, "plat"]]}),
    "car_taxi": (car_body("taxi"), {"veh": "taxi", "cols": [[0, 0.7, 0, 0.92, 0.7, 2.2, "plat"]]}),
    "car_suv": (car_body("suv"), {"veh": "suv", "cols": [[0, 0.85, 0, 0.97, 0.85, 2.35, "plat"]]}),
    "van": (lambda: vehicles().van(dict(vehicles().PARAMS)).mesh(110, crease=50), {"veh": "van", "tris": 6000, "cols": [[0, 1.2, 0, 1.02, 1.2, 2.7, "plat"]]}),
    "truck": (V("truck"), {"veh": "truck", "cols": [[0, 1.6, 0, 1.15, 1.6, 3.6, "plat"]], "pick": "truck"}),
    "cart": (V("cart"), {"veh": "cart", "cols": [[0, 0.9, 0, 0.6, 0.9, 1.1, "plat"]]}),
    "scooter": (V("scooter"), {"veh": "scooter", "cols": [[0, 0.5, 0, 0.3, 0.5, 0.9, "plat"]]}),
    "airboat": (V("airboat"), {"veh": "airboat", "cols": [[0, 0.5, 0, 1.0, 0.5, 2.2, "plat"]]}),
    "drone": (V("drone"), {"veh": "drone"}),
    "rotor": (V("rotor"), {}),
    "wheel_car": (wheel_asset(0.34, 0.24), {}), "wheel_suv": (wheel_asset(0.4, 0.26), {}), "wheel_van": (wheel_asset(0.4, 0.26), {}),
    "wheel_truck": (wheel_asset(0.45, 0.3), {}), "wheel_cart": (wheel_asset(0.24, 0.18), {}), "wheel_scooter": (wheel_asset(0.22, 0.1), {}),
    # nature
    "tree_banyan": (P("banyan"), {"tex": 256, "wind": 1, "cols": [[0, 4.0, 0, 0.9, 4.0, 0.9, "solid"], [0, 11.5, 0, 4.5, 2.0, 4.5, "plat"]],
                                       "anchors": [[3.5, 12.5, 0], [-3.5, 12.5, 0], [0, 12.5, 3.5], [0, 12.5, -3.5]], "tree": 1}),
    "palm": (P("palm"), {"tex": 256, "wind": 1, "cols": [[0, 4.5, 0, 0.3, 4.5, 0.3, "solid"], [0, 8.6, 0, 1.6, 0.4, 1.6, "plat"]], "anchors": [[0, 8.8, 0]], "tree": 1}),
    "mangrove": (P("mangrove"), {"tex": 256, "wind": 1, "cols": [[0, 3.0, 0, 0.5, 3.0, 0.5, "solid"], [0, 6.2, 0, 3.0, 1.2, 3.0, "plat"]], "anchors": [[2.5, 7.0, 0], [-2.5, 7.0, 0]], "tree": 1}),
    "bush": (P("bush"), {"tex": 256, "wind": 1, "cols": [[0, 0.5, 0, 0.8, 0.5, 0.8, "soft"]]}),
    "rock": (P("rock"), {"tex": 256, "cols": [[0, 0.35, 0, 0.6, 0.35, 0.5, "plat"]]}),
    # beach / docks / swamp / estates
    "boardwalk": (P("boardwalk"), {"cols": [[0, 0.9, 0, 1.2, 0.08, 6.0, "plat"]]}),
    "pier": (P("pier"), {"cols": [[0, 2.0, 0, 3.0, 0.13, 12.0, "plat"], [-2.9, 2.6, 0, 0.05, 0.5, 12.0, "thin"], [2.9, 2.6, 0, 0.05, 0.5, 12.0, "thin"]], "anchors": [[0, 3.2, 0]]}),
    "stall": (P("stall"), {"cols": [[0, 0.45, 0, 1.3, 0.45, 0.6, "plat"], [0, 2.45, 0, 1.5, 0.05, 0.8, "plat"]], "pick": "stall"}),
    "umbrella": (P("umbrella"), {"cols": [[0, 1.0, 0, 0.03, 1.0, 0.03, "thin"], [0, 2.2, 0, 1.3, 0.2, 1.3, "plat"]]}),
    "lifeguard": (P("lifeguard"), {"cols": [[0, 2.8, 0, 1.3, 0.1, 1.2, "plat"], [0, 4.9, 0, 1.5, 0.08, 1.4, "plat"], [-1.1, 1.4, -1.0, 0.1, 1.4, 0.1, "solid"], [1.1, 1.4, 1.0, 0.1, 1.4, 0.1, "solid"]]}),
    "container": (P("container"), {"cols": [[0, 1.3, 0, 1.22, 1.3, 3.03, "solid"]], "anchors": [[0, 2.7, 0]]}),
    "crane": (P("crane"), {"tex": 256, "cols": [[4, 7, 4, 0.4, 7, 0.4, "solid"], [-4, 7, 4, 0.4, 7, 0.4, "solid"], [4, 7, -4, 0.4, 7, 0.4, "solid"], [-4, 7, -4, 0.4, 7, 0.4, "solid"],
                                                [0, 15.5, 2, 0.7, 0.8, 15, "plat"], [0, 14.3, 4, 4.8, 0.6, 0.6, "plat"], [0, 14.3, -4, 4.8, 0.6, 0.6, "plat"], [0, 4.8, 8, 1.2, 0.25, 3.0, "plat"]],
                            "anchors": [[0, 14.6, 8], [0, 15.0, 14], [0, 15.0, -6], [0, 4.6, 8]]}),
    "warehouse": (P("warehouse"), {"tex": 256, "cols": [[0, 4.0, 0, 12.0, 4.0, 15.0, "solid"], [0, 9.25, 0, 10.0, 1.25, 15.3, "plat"]]}),
    "house": (lambda: props().house("#ffffff"), {"tex": 256, "cols": [[0, 1.7, 0, 5.0, 1.7, 4.5, "solid"], [0, 4.6, 0, 4.0, 1.2, 5.0, "plat"]], "anchors": [[0, 5.9, 0]]}),
    "mansion": (P("mansion"), {"tex": 256, "cols": [[0, 3.75, 0, 11.0, 3.75, 7.0, "solid"], [0, 4.9, 0, 4.4, 4.9, 6.3, "solid"], [0, 11.0, 0, 4.5, 1.3, 6.5, "plat"], [0, 3.25, 8.2, 9.0, 3.25, 1.4, "plat"]]}),
    "pool": (P("pool"), {"water": [[0, 0.1, 0, 4.2, 0.1, 2.7]]}),
    "fence": (P("fence"), {"cols": [[0, 0.65, 0, 4.0, 0.65, 0.06, "thin"]]}),
    # hideouts
    "treehouse": (P("treehouse"), {"cols": [[0, 13.6, 0, 2.5, 0.1, 2.5, "plat"], [0, 14.25, -2.4, 2.3, 0.55, 0.06, "thin"], [-2.4, 14.25, 0, 0.06, 0.55, 2.3, "thin"], [2.4, 14.25, 0, 0.06, 0.55, 2.3, "thin"], [0, 16.5, -0.3, 2.7, 0.05, 2.7, "plat"], [0, 7.0, 3.0, 0.4, 7.0, 0.3, "solid"]]}),
    "pipeden": (P("pipeden"), {"tex": 256, "cols": [[-3.0, 2.25, -0.6, 1.5, 2.25, 0.6, "solid"], [3.0, 2.25, -0.6, 1.5, 2.25, 0.6, "solid"], [0, 4.1, -0.6, 4.5, 0.4, 0.6, "solid"], [0, 4.75, -0.6, 4.7, 0.25, 0.8, "plat"],
                                             [-5.0, 1.5, 1.2, 0.6, 1.5, 2.0, "solid"], [5.0, 1.5, 1.2, 0.6, 1.5, 2.0, "solid"], [0, 0.25, 0.5, 1.5, 0.05, 1.75, "plat"]]}),
    "watertower": (P("watertower"), {"tex": 256, "cols": [[0, 4.2, 0, 1.7, 0.08, 1.7, "plat"], [0, 6.1, 0, 1.75, 1.8, 1.75, "solid"], [0, 8.2, 0, 1.0, 0.3, 1.0, "plat"],
                                                   [1.9, 2.1, 1.9, 0.08, 2.1, 0.08, "solid"], [-1.9, 2.1, -1.9, 0.08, 2.1, 0.08, "solid"], [1.9, 2.1, -1.9, 0.08, 2.1, 0.08, "solid"], [-1.9, 2.1, 1.9, 0.08, 2.1, 0.08, "solid"]],
                                     "anchors": [[0, 8.5, 0]]}),
    "billboard": (P("billboard"), {"tex": 512, "cols": [[0, 4.5, 0, 0.35, 4.5, 0.35, "solid"], [0, 8.85, 0, 6.2, 0.15, 0.3, "plat"], [0, 11.0, 0, 6.0, 2.0, 0.15, "solid"], [0, 13.1, 0, 6.2, 0.05, 0.15, "plat"], [-2.0, 9.3, -0.9, 1.2, 0.05, 0.5, "plat"]],
                                   "anchors": [[5.5, 9.3, 1.3], [-5.5, 9.3, 1.3], [0, 13.2, 0]]}),
    "hammock": (P("hammock"), {"cols": [[0, 0.7, 0, 1.1, 0.05, 0.5, "plat"]]}),
    "highway": (P("highway"), {"tex": 256, "cols": [[0, 7.4, 0, 7.5, 1.0, 15.0, "solid"], [-7.25, 8.45, 0, 0.25, 0.45, 15, "thin"], [7.25, 8.45, 0, 0.25, 0.45, 15, "thin"]], "noshadow": 0}),
    "pillar": (P("pillar"), {"tex": 256, "cols": [[0, 3.5, 0, 1.1, 3.5, 1.1, "solid"], [0, 7.2, 0, 6.0, 0.6, 1.2, "plat"]]}),
    "ramp": (P("ramp"), {}),
    # loot + tools
    "phone": (P("phone"), {"pick": "phone", "value": 180, "cat": "tech"}), "handbag": (lambda: props().handbag().mesh(64), {"pick": "handbag", "value": 650, "cat": "luxury", "tris": 600}),
    "watch": (P("watch"), {"pick": "watch", "value": 420, "cat": "jewelry"}), "laptop": (P("laptop"), {"pick": "laptop", "value": 520, "cat": "tech"}),
    "briefcase": (P("briefcase"), {"pick": "briefcase", "value": 700, "cat": "documents"}), "jewelbox": (P("jewelbox"), {"pick": "jewelbox", "value": 900, "cat": "jewelry"}),
    "trophy": (P("trophy"), {"pick": "trophy", "value": 800, "cat": "luxury"}), "cashbag": (lambda: props().cashbag().mesh(56), {"pick": "cashbag", "value": 300, "cat": "cash", "tris": 400}),
    "banana": (lambda: props().banana().mesh(48), {"pick": "banana", "value": 5, "cat": "food", "tris": 200}), "goldbanana": (lambda: props().banana(True).mesh(48), {"pick": "goldbanana", "value": 1000, "cat": "legend", "tris": 200}),
    "coconut": (lambda: props().coconut().mesh(40), {"pick": "coconut", "value": 8, "cat": "food", "throw": 1, "tris": 160}),
    "slingshot": (P("slingshot"), {}), "catchpole": (P("catchpole"), {}), "netlauncher": (P("netlauncher"), {}), "net": (P("net"), {}), "dart": (P("dart"), {}),
    "loot_crate": (PRP("loot_crate", rarity="legendary"), {"cols": [[0, 0.28, 0, 0.45, 0.28, 0.28, "plat"]]}),
    "donut": (PRP("donut"), {"pick": "donut", "value": 12, "cat": "food"}), "burger": (PRP("burger"), {"pick": "burger", "value": 15, "cat": "food"}),
    "pizza_slice": (PRP("pizza_slice"), {"pick": "pizza", "value": 10, "cat": "food"}),
    "frying_pan": (PRP("frying_pan"), {"pick": "pan", "value": 30, "cat": "tools", "throw": 1}),
    "bat": (lambda: load_model_py_examples("night-game-slugger/bat"), {"pick": "bat", "value": 60, "cat": "tools"}),
}
for _t in ["PAWN", "PIZZA", "ARCADE", "CAFE", "GYM", "NOODLES", "BOOKS", "DRIP", "BANANA BAR", "CLUB PRIMAL", "SURF SHACK", "TACOS",
           "VAPE", "LAUNDRY", "BAIL BONDS", "GATOR TOURS", "JEWELS", "TECH HUT", "DONUTS", "SUNSCREEN", "ANIMAL CONTROL"]:
    GAME_MODELS["sign_" + _t.lower().replace(" ", "_")] = (sign_asset(_t), {"tex": 256, "noshadow": 1})
for _style in ("brick", "apartment", "concrete", "glass"):
    for _fl in (3, 4, 6, 9, 13, 16):
        for _w in (12, 16, 20):
            _fn, _o = building_arch(_style, _fl, _w)
            GAME_MODELS[f"bld_{_style}_{_fl}_{_w}"] = (_fn, _o)


# ------------------------------------------------------------------ Port Mango architecture (city.model.py)
from ps_world import HOTEL_NAMES, DECO, TOWERS, APTS, SHOPS      # noqa: E402


def city_arch(gen, tex=256, **kw):
    """(builder, opts) for a city.model.py generator; the generator's colliders + anchors land in opts on build."""
    opts = {"tex": tex, "bld": 1}

    def fn():
        m, cols, anchors = getattr(city(), gen)(**kw)
        opts["cols"], opts["anchors"] = cols, anchors
        return m
    return fn, opts


for _i, (_fl, _w) in enumerate(DECO):
    GAME_MODELS[f"bld_deco_{_i}"] = city_arch("deco", w=float(_w), d=14.0, floors=_fl, seed=_i, name=HOTEL_NAMES[_i % len(HOTEL_NAMES)])
for _i, (_fl, _w) in enumerate(TOWERS):
    GAME_MODELS[f"bld_tower_{_i}"] = city_arch("tower", w=float(_w), d=14.0, floors=_fl, seed=_i, green=(_i % 3 == 2))
for _i, (_fl, _w) in enumerate(APTS):
    GAME_MODELS[f"bld_apt_{_i}"] = city_arch("apartment", w=float(_w), d=14.0, floors=_fl, seed=_i)
for _i, (_fl, _w) in enumerate(SHOPS):
    GAME_MODELS[f"bld_shops_{_i}"] = city_arch("shops", w=float(_w), d=14.0, floors=_fl, seed=_i, style="brick" if _i % 2 == 0 else "stucco")
for _w in (12, 16, 20):
    GAME_MODELS[f"bld_apt_nest_{_w}"] = city_arch("apartment", w=float(_w), d=14.0, floors=6, seed=_w, bare_roof=True)
BUILDINGS = {"deco": [(f"bld_deco_{i}", w) for i, (f, w) in enumerate(DECO)], "tower": [(f"bld_tower_{i}", w) for i, (f, w) in enumerate(TOWERS)],
             "apt": [(f"bld_apt_{i}", w) for i, (f, w) in enumerate(APTS)], "shops": [(f"bld_shops_{i}", w) for i, (f, w) in enumerate(SHOPS)]}
FLOORS = {f"bld_deco_{i}": f for i, (f, w) in enumerate(DECO)}
FLOORS.update({f"bld_tower_{i}": f for i, (f, w) in enumerate(TOWERS)})
FLOORS.update({f"bld_apt_{i}": f for i, (f, w) in enumerate(APTS)})
FLOORS.update({f"bld_shops_{i}": f for i, (f, w) in enumerate(SHOPS)})
def _puff():
    m = Model("puff")
    m.mat("puff", "#efe9df", rough=1.0)
    m.add(icosphere(0.11, 2).move(0, 0.0, 0), "puff", name="puff")
    m.add(icosphere(0.08, 2).move(0.07, 0.03, 0.02), "puff", name="puff")
    m.add(icosphere(0.07, 2).move(-0.06, 0.02, -0.03), "puff", name="puff")
    return m


GAME_MODELS["puff"] = (_puff, {"noshadow": 1})
GAME_MODELS["skyline"] = (lambda: city().skyline(), {"tex": 256, "noshadow": 1, "far": 1})
GAME_MODELS["ship"] = (lambda: city().ship(), {"noshadow": 1, "far": 1})
GAME_MODELS["grass_clump"] = (lambda: city().grass_cluster(), {"tex": 256, "wind": 1, "noshadow": 1, "grass": 1})
GAME_MODELS["street_palm"] = (lambda: city().street_palm(3, 10.5), {"tex": 256, "wind": 1, "cols": [[0, 4.5, 0, 0.3, 4.5, 0.3, "thin"]], "anchors": [[0, 9.6, 0]], "tree": 1})


def load_model_py_examples(rel):
    p = HERE.parent / (rel + ".model.py")
    src = G.Source(p)
    return src.build()
