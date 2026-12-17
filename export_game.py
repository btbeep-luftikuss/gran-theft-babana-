"""export_game - bake every Primate Suspect asset into game/assets.js for the WebGL2 game.

Mesh transport is the gallery's: float16 positions/normals/colours + float32 UVs, uint16/32 indices, one draw
group per material with the material's name (so the game can tint fur / paint / cloth per instance), PBR
factors, emissive colour and shared data-URI textures.

    python3 examples/primate-suspect/export_game.py            # everything -> examples/primate-suspect/game/assets.js
    python3 examples/primate-suspect/export_game.py pockets    # only the assets whose id contains 'pockets'
"""
import json
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(HERE))

import forge as F              # noqa: E402
import forge3d as G            # noqa: E402
import forge_opt as O          # noqa: E402

POOL, POOL_IX, ROLES = [], {}, []


def tex_ref(uri, role="srgb"):
    """Shared texture pool. role: srgb (albedo / emissive), normal, linear (ORM, masks)."""
    if uri not in POOL_IX:
        POOL_IX[uri] = len(POOL)
        POOL.append(uri)
        ROLES.append(role)
    return POOL_IX[uri]


def material_images(spec, size=512, params=None):
    """A recipe ('concrete:slabs') or forge_tex.Material -> (albedo, normal, orm) PIL images."""
    tm = G.resolve_tex(spec, size, params) if isinstance(spec, str) else spec
    ims = G._tex_images(tm, size)
    return ims["albedo"], ims["normal"], ims["orm"]


def named_material(spec, size=512, params=None, q=84):
    a, n, o = material_images(spec, size, params)
    return {"tex": tex_ref(F._datauri_jpg(a, q), "srgb"), "ntex": tex_ref(F._datauri_jpg(n, 88), "normal"),
            "otex": tex_ref(F._datauri_jpg(o, 85), "linear")}


def sidewalk_material(size=512):
    """Smooth poured-concrete sidewalk: 2 x 2 slabs per tile (1 tile = 4 m) with saw-cut joints, a fine broom grain and soft
    stains (the stock concrete recipe is too speckled for a sunny Miami street)."""
    import forge_tex as TX
    u, v = TX.grid(size)
    low = TX.fbm(TX.perlin, u, v, 4, 4, seed=21) * 0.5 + 0.5
    fine = TX.fbm(TX.perlin, u, v, 64, 2, seed=23) * 0.5 + 0.5
    broom = TX.fbm(TX.perlin, u * 0.25, v * 8.0, 16, 2, seed=25) * 0.5 + 0.5
    fu, fv = (u * 2) % 1, (v * 2) % 1
    joint = np.clip(1 - np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv)) / 0.006, 0, 1)
    pid = TX.fbm(TX.perlin, np.floor(u * 2) / 2 + 0.11, np.floor(v * 2) / 2 + 0.37, 4, 1, seed=27) * 0.5 + 0.5
    stain = np.clip((TX.fbm(TX.perlin, u, v, 6, 4, seed=29) * 0.5 + 0.5 - 0.62) * 3, 0, 1)
    lum = (0.80 + 0.05 * (low - 0.5) + 0.025 * (fine - 0.5) + 0.02 * (broom - 0.5) + 0.04 * (pid - 0.5) - 0.08 * stain) * (1 - 0.35 * joint)
    alb = np.clip(np.stack([lum * 1.0, lum * 0.985, lum * 0.95], -1), 0, 1)
    h = 0.5 + 0.04 * (fine - 0.5) + 0.03 * (broom - 0.5) - 0.35 * joint
    return TX.Material(alb, h, rough=0.85 + 0.08 * (fine - 0.5), normal_strength=0.9, name="sidewalk")


def terrain_layers(size=512):
    """Grass, sand, pavement, mud: albedo + normal data URIs for the game's terrain texture arrays."""
    specs = [("grass", {"base": "#5b8a3e", "dark": "#3e6a2c", "light": "#84a957", "clover": 0.15}),
             ("sand", {"base": "#e2cc98", "dark": "#c4a874", "light": "#f4e6c2", "ripples": 0.45}),
             ("concrete:slabs", {"base": "#a9a69e", "dark": "#878479", "light": "#c4c1b9"}),
             ("dirt:mud", None)]
    alb, nrm = [], []
    for spec, prm in specs:
        a, n, o = material_images(spec, size, prm)
        alb.append(F._datauri_jpg(a, 86))
        nrm.append(F._datauri_jpg(n, 88))
    return {"layers": alb, "normals": nrm, "size": size}


def pack_model(model, tex_size=256, simplify_to=None):
    """forge3d.Model -> compact mesh dict for the game."""
    if not isinstance(model, G.Model):
        model = model.mesh(64)
    model = model.copy()
    if model.instances:                      # bake instanced copies in: the game does its own instancing
        own = G.Model(model.name)
        own.parts, own.materials = model.expanded_parts(), model.materials
        model = own
    O.cleanup(model)
    if simplify_to and model.tris > simplify_to:
        O.simplify(model, target=simplify_to)
    fl = G.Flat(model)
    vbs, ibs, base, groups, istart = [], [], 0, [], 0
    for nm, k, P, N, I, C, UV in G.export_groups(model, fl):
        lin = np.broadcast_to(fl.albedo[k], (len(P), 3)) * (C if C is not None else 1.0)
        col = G.l2s(lin)
        tm = fl.tex[k]
        ec, es = G._emissive(fl.mats[k])
        uvs = UV if UV is not None else np.zeros((len(P), 2))
        vbs.append(np.hstack([P, N, col, np.zeros((len(P), 1)), uvs]).astype("<f4"))
        ibs.append((I + base).astype("<u4"))
        g = {"s": istart, "n": int(I.size), "mat": str(nm), "rough": float(fl.rough[k]), "metal": float(fl.metal[k])}
        if es > 0 or (tm is not None and tm.emissive is not None):
            g["em"] = [float(x) for x in ec] + [float(es if es > 0 else 1.0)]
        cut = float(fl.cutout[k]) if np.isfinite(fl.cutout[k]) else 0.0
        if cut:
            g["cut"] = cut
        if fl.unlit[k]:
            g["unlit"] = 1
        if fl.custom_n[fl.mi == k].all():
            g["keepn"] = 1
        if tm is not None and UV is not None:
            ims = _pad_atlas(G._tex_images(tm, min(tex_size, tm.size[0])), UV, I)
            g["tex"] = tex_ref(F._datauri(ims["albedo"]) if cut else F._datauri_jpg(ims["albedo"], 82), "srgb")
            g["ntex"] = tex_ref(F._datauri_jpg(ims["normal"], 88), "normal")
            g["otex"] = tex_ref(F._datauri_jpg(ims["orm"], 85), "linear")
            if "emissive" in ims:
                g["etex"] = tex_ref(F._datauri_jpg(ims["emissive"], 80), "srgb")
        if cut or fl.custom_n[fl.mi == k].all():
            g["double"] = 1
        groups.append(g)
        istart += int(I.size)
        base += len(P)
    if not vbs:
        return None
    vb, ib = np.vstack(vbs), np.concatenate(ibs).ravel()
    lo, hi = model.bounds()
    out = F._pack_mesh(vb, ib)
    out.update(groups=groups, tris=int(len(ib) // 3), bb=[[float(x) for x in lo], [float(x) for x in hi]])
    return out


def pack_rig(rig, extra_bones=(), res=56, tris_per_bone=None, crease=70.0):
    """Rig (+ outfit bones) -> {"bones": [{name, parent, off, mesh}]}."""
    bones = rig.export(res=res, crease=crease)
    out = []
    for b in bones:
        m = pack_model(b["model"], simplify_to=tris_per_bone)
        if m:
            out.append({"name": b["name"], "parent": b["parent"], "off": b["offset"], "mesh": m})
    pivots = {b.name: b.pivot for b in rig.bones}
    for name, parent, pivot, build in extra_bones:
        s = build()
        m = s.mesh(res, crease=crease, name=name)
        m.move(*(-np.asarray(pivot, float)))
        pm = pack_model(m, simplify_to=tris_per_bone)
        if pm:
            off = np.asarray(pivot, float) - pivots[parent]
            out.append({"name": name, "parent": parent, "off": [float(x) for x in off], "mesh": pm, "extra": 1})
    return {"bones": out}


def _pad_atlas(ims, UV, I):
    """Fill the empty texels around every UV island with the island's own edge colour. Without this, filtering and
    mip-mapping pull the black background into the edges of each island and the seams show as dark outlines."""
    from PIL import Image, ImageDraw
    from scipy import ndimage as ndi
    if UV is None or not len(I):
        return ims
    size = ims["albedo"].size[0]
    alb = np.asarray(ims["albedo"].convert("RGB"))
    tri = UV[np.asarray(I).reshape(-1, 3)]
    best = None
    painted = alb.max(-1) > 10
    for flip in (True, False):          # which way the atlas rows run: keep the one whose triangles land on painted texels
        m = Image.new("L", (size, size), 0); d = ImageDraw.Draw(m)
        for t in tri:
            pts = [(u * size, ((1 - v) if flip else v) * size) for u, v in t]
            d.polygon(pts, fill=255)
        mk = np.asarray(m) > 0
        score = (mk & painted).sum() / max(1, mk.sum())          # share of the islands that land on painted texels
        if best is None or score > best[0]:
            best = (score, mk, flip)
    if best[0] < 0.85:                                        # neither orientation fits: leave the maps alone
        return ims
    cov = best[1] & painted
    _, (iy, ix) = ndi.distance_transform_edt(~cov, return_indices=True)
    out = {}
    for k, im in ims.items():
        a = np.asarray(im)
        out[k] = Image.fromarray(np.ascontiguousarray(a[iy, ix]), im.mode)
    return out


def _jpg444(img, q=90):
    """JPEG without chroma subsampling (keeps mask channels crisp)."""
    import base64
    import io
    b = io.BytesIO()
    img.convert("RGB").save(b, "JPEG", quality=q, subsampling=0)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()


def arms_out_bind(rig, abduct=40.0, flex=20.0, chains=(("uarm_l", "farm_l", "hand_l"), ("uarm_r", "farm_r", "hand_r"))):
    """Bind pose for baking: each arm swung out from the body (and a little forward) about its shoulder, so hands and
    forearms are nowhere near the thighs when the bones are blended into one body. -> {bone: 4x4 rest->bind}."""
    piv = {b.name: np.asarray(b.pivot, float) for b in rig.bones}
    out = {}
    for chain in chains:
        if chain[0] not in piv:
            continue
        side = 1.0 if piv[chain[0]][0] >= 0 else -1.0
        a, f = np.radians(abduct) * side, -np.radians(flex)
        Rz = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
        Rx = np.array([[1, 0, 0], [0, np.cos(f), -np.sin(f)], [0, np.sin(f), np.cos(f)]])
        R, p = Rz @ Rx, piv[chain[0]]
        A = np.eye(4)
        A[:3, :3], A[:3, 3] = R, p - R @ p
        for n in chain:
            if n in piv:
                out[n] = A
    return out


def bind_sculpts(rig, bind):
    """{bone: sculpt} with each bound bone's sculpt moved into the bind pose."""
    import forge_sculpt as S
    out = {}
    for b in rig.bones:
        sc = b.build()
        if sc is not None and b.name in bind:
            A = bind[b.name]
            sc = S.Xform(sc, A[:3, :3], A[:3, 3], 1.0)
        out[b.name] = sc
    return out


def pack_skinned_rig(rig, body_sculpt, extra_bones=(), tris=9000, tex=1024, sigma=0.011, exclusive=("eye_l", "eye_r"),
                     extra_res=56, extra_tris=700, flags=17, fur_len=None, fur_max=0.04, strands_per_m=330.0, fur_edge=(0.004, 0.035),
                     bind=None):
    """One hero-baked skinned mesh for the whole body (atlas albedo / normal / ORM with the fur detail, bone weights from
    each bone's sculpt) + rigid meshes for the toggleable outfit bones. -> {"bones": [...], "skin": {...}}"""
    import base64
    import forge_sculpt as S
    bones = rig.bones
    names = [b.name for b in bones]
    bind = bind or {}
    bs = bind_sculpts(rig, bind)              # body_sculpt must be built in the same bind pose (see arms_out_bind)
    sculpts = [bs[n] for n in names]
    hero = S.hero(body_sculpt, tris=tris, tex=tex, name=rig.name)
    model = hero.copy()
    O.cleanup(model)
    fl = G.Flat(model)
    vbs, ibs, bis, bws, groups, base, istart = [], [], [], [], [], 0, 0
    for nm, k, P, N, I, C, UV in G.export_groups(model, fl):
        # bone weights: soft distance to every bone's sculpt, top 4; eyes are exclusive
        with S.no_detail():
            D = np.stack([sc.d(P) if sc is not None else np.full(len(P), 9.0) for sc in sculpts], 1)
        W = np.exp(-np.maximum(D, 0.0) / sigma) * (1.0 + 0.5 * np.clip(-D / sigma, 0, 4))
        for ex in exclusive:
            j = names.index(ex)
            own = D[:, j] < 0.004
            W[own] = 0.0
            W[own, j] = 1.0
            W[~own, j] = 0.0
        order = np.argsort(-W, 1)[:, :4]
        top = np.take_along_axis(W, order, 1)
        top = top / np.maximum(top.sum(1, keepdims=True), 1e-9)
        q = np.round(top * 255).astype(int)
        q[:, 0] += 255 - q.sum(1)
        tm = fl.tex[k]
        uvs = UV if UV is not None else np.zeros((len(P), 2))
        col = np.ones((len(P), 3))
        fur = np.zeros((len(P), 1))
        if fur_len:          # coat length per vertex from the sculpt's paint (bare face, palms, ears: none)
            with S.no_detail():
                _, own = body_sculpt.ev(P)
            fur[:, 0] = [fur_len.get(S.Paint._all[i].mat, 0.0) for i in own]
            bare = fur[:, 0] < 0.05
            if bare.any() and (~bare).any():   # the coat thins out toward bare skin (face, palms, ears), so it never hangs over them
                from scipy.spatial import cKDTree
                d, _ = cKDTree(P[bare]).query(P[~bare])
                t = np.clip((d - fur_edge[0]) / (fur_edge[1] - fur_edge[0]), 0, 1)
                fur[~bare, 0] *= 0.15 + 0.85 * t * t * (3 - 2 * t)
        vbs.append(np.hstack([P, N, col, fur, uvs]).astype("<f4"))
        ibs.append((I + base).astype("<u4"))
        bis.append(order.astype(np.uint8))
        bws.append(np.clip(q, 0, 255).astype(np.uint8))
        g = {"s": istart, "n": int(I.size), "mat": rig.name + "_skin", "rough": 1.0, "metal": 1.0, "flags": flags, "noflag": 1}
        if tm is not None:
            ims = _pad_atlas(G._tex_images(tm, min(tex, tm.size[0])), UV, I)
            g["tex"] = tex_ref(F._datauri_jpg(ims["albedo"], 88), "srgb")
            g["ntex"] = tex_ref(F._datauri_jpg(ims["normal"], 90), "normal")
            g["otex"] = tex_ref(_jpg444(ims["orm"], 92), "linear")
            if "emissive" in ims:
                g["etex"] = tex_ref(F._datauri_jpg(ims["emissive"], 80), "srgb")
                g["em"] = [1.0, 1.0, 1.0, 1.0]
        if fur_len and UV is not None:
            # strand cells per atlas unit: the atlas's texels-per-metre, so strands are the same size everywhere
            tri = I.reshape(-1, 3)
            wa = np.linalg.norm(np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]), axis=1)
            u0, u1, u2 = UV[tri[:, 0]], UV[tri[:, 1]], UV[tri[:, 2]]
            ua = np.abs((u1[:, 0] - u0[:, 0]) * (u2[:, 1] - u0[:, 1]) - (u2[:, 0] - u0[:, 0]) * (u1[:, 1] - u0[:, 1]))
            ok = wa > 1e-10
            uv_per_m = float(np.sqrt(np.median(ua[ok] / wa[ok])))
            g["fur"] = [float(fur_max), float(strands_per_m / max(uv_per_m, 1e-6))]
            print(f"   fur: {uv_per_m:.2f} atlas units per metre -> {g['fur'][1]:.0f} strand cells per atlas unit; "
                  f"spread p10/p90 {np.sqrt(np.percentile(ua[ok] / wa[ok], 10)):.2f}/{np.sqrt(np.percentile(ua[ok] / wa[ok], 90)):.2f}")
        groups.append(g)
        istart += int(I.size)
        base += len(P)
    vb, ib = np.vstack(vbs), np.concatenate(ibs).ravel()
    skin = F._pack_mesh(vb, ib)
    skin.update(groups=groups, tris=int(len(ib) // 3),
                bi=base64.b64encode(np.vstack(bis).tobytes()).decode(), bw=base64.b64encode(np.vstack(bws).tobytes()).decode(),
                pivots=[[float(x) for x in b.pivot] for b in bones])
    if bind:   # bind -> rest per bone (column-major); the game folds the arms back down: skin_i = world_i * T(-pivot_i) * unbind_i
        skin["unbind"] = [[float(x) for x in np.linalg.inv(bind[n]).T.ravel()] if n in bind else None for n in names]
    pivots = {b.name: b.pivot for b in bones}
    out = []
    for b in bones:
        off = b.pivot - (pivots[b.parent] if b.parent else np.zeros(3))
        out.append({"name": b.name, "parent": b.parent, "off": [float(x) for x in off]})
    for name, parent, pivot, build in extra_bones:
        sc = build()
        m = sc.mesh(extra_res, crease=70.0, name=name)
        m.move(*(-np.asarray(pivot, float)))
        pm = pack_model(m, simplify_to=extra_tris)
        if pm:
            off = np.asarray(pivot, float) - pivots[parent]
            out.append({"name": name, "parent": parent, "off": [float(x) for x in off], "mesh": pm, "extra": 1})
    return {"bones": out, "skin": skin}


def write_assets(assets, rigs, path, world=None, extra=None):
    data = {"tex": POOL, "roles": ROLES, "models": assets, "rigs": rigs}
    if extra:
        data.update(extra)
    if world is not None:
        data["world"] = world
    js = "window.PS_ASSETS=" + json.dumps(data, separators=(",", ":")) + ";"
    Path(path).write_text(js)
    print(f"wrote {path}  ({len(js) // 1024} KB, {len(assets)} models, {len(rigs)} rigs, {len(POOL)} textures)")


if __name__ == "__main__":
    sys.modules.setdefault("export_game", sys.modules[__name__])     # ps_kit's `from export_game import ...` shares this POOL
    import ps_kit as K
    only = sys.argv[1] if len(sys.argv) > 1 else None
    t0 = time.time()
    assets, rigs = {}, {}
    world = None
    used = None
    if not only:
        import ps_world as W
        world = W.generate()
        used = {p[0] for p in world["places"]} | {k for k, (fn, o) in K.GAME_MODELS.items() if not k.startswith("bld_")}
        print(f"  world: {len(world['places'])} placements, {len(used)} asset types")
    for aid, (fn, opts) in K.GAME_MODELS.items():
        if only and only not in aid:
            continue
        if used is not None and aid not in used:
            continue
        t = time.time()
        m = fn()
        assets[aid] = pack_model(m, tex_size=opts.get("tex", 256), simplify_to=opts.get("tris"))
        for k in ("anchors", "cols", "wind", "noshadow", "pick", "value", "cat", "throw", "veh", "water", "tree", "bld", "far", "grass"):
            if k in opts:
                assets[aid][k] = opts[k]
        print(f"  model {aid:24s} {assets[aid]['tris']:7,} tris  {time.time() - t:5.1f}s")
    for rid, (fn, opts) in K.GAME_RIGS.items():
        if only and only not in rid:
            continue
        t = time.time()
        rigs[rid] = fn()
        n = sum(b["mesh"]["tris"] for b in rigs[rid]["bones"] if "mesh" in b) + (rigs[rid]["skin"]["tris"] if "skin" in rigs[rid] else 0)
        print(f"  rig   {rid:24s} {n:7,} tris  {len(rigs[rid]['bones'])} bones  {time.time() - t:5.1f}s")
    extra = None
    if not only:
        t = time.time()
        extra = {"terrain": terrain_layers(512),
                 "named": {"sidewalk": named_material(sidewalk_material(512), 512),
                           "curb": named_material("concrete", 256, {"base": "#b8b4aa"}),
                           "plaza": named_material("tiles", 512, {"base": "#d9cbb4", "dark": "#bfae92", "light": "#ece0cc", "grout": "#8f8576", "n": 3}),
                           "paint": named_material("concrete", 128, {"base": "#f2f0e8", "dark": "#dcdad2", "light": "#ffffff", "stains": 0.0})}}
        print(f"  terrain + named materials {time.time() - t:5.1f}s")
    out = HERE / "game" / ("assets.js" if not only else f"assets_{only}.js")
    out.parent.mkdir(exist_ok=True)
    write_assets(assets, rigs, out, world, extra)
    print(f"done in {time.time() - t0:.0f}s")
