"""rigkit - articulated characters for Primate Suspect, built from forge_sculpt parts.

A Rig is a list of Bones. Each bone has a name, a parent, a pivot (the joint position in the rest pose, in world
space) and a builder that returns a sculpt (SDF) placed in world rest space. The game gets one mesh per bone
(translated so the pivot is the origin) plus the parent-relative offset, and animates the hierarchy itself.

`whole(rig)` blends every bone's sculpt into one body for `forge.py look` / `hero` (review sheets, turntables),
so the same file is both the flagship sculpt and the game rig.
"""
import numpy as np
import forge3d as G
import forge_sculpt as S


class Bone:
    def __init__(self, name, parent, pivot, build, k=0.0, res=None, tris=None, mirror=None):
        self.name, self.parent, self.pivot = name, parent, np.asarray(pivot, float)
        self.build, self.k, self.res, self.tris = build, k, res, tris
        self.mirror = mirror          # ("x", "name_of_mirror_bone") -> export the mirrored copy under that name


class Rig:
    def __init__(self, name):
        self.name, self.bones = name, []

    def bone(self, name, parent, pivot, build, **kw):
        b = Bone(name, parent, pivot, build, **kw)
        self.bones.append(b)
        return b

    def __getitem__(self, name):
        for b in self.bones:
            if b.name == name:
                return b
        raise KeyError(name)

    def sculpts(self):
        """{bone name: sculpt in world rest space}"""
        return {b.name: b.build() for b in self.bones}

    def whole(self, k=0.03, extra=()):
        """Every bone blended into one sculpt (for look / hero)."""
        parts = [s for s in self.sculpts().values() if s is not None] + list(extra)
        return S.blend(*parts, k=k)

    def export(self, res=64, simplify_to=None, crease=70.0):
        """[{name, parent, offset, model}] - one forge3d Model per bone, pivot at the origin."""
        import forge_opt as O
        out = []
        pivots = {b.name: b.pivot for b in self.bones}
        for b in self.bones:
            s = b.build()
            if s is None:
                continue
            m = s.mesh(b.res or res, crease=crease, name=b.name)
            if b.tris or simplify_to:
                tgt = b.tris or simplify_to
                if m.tris > tgt:
                    O.simplify(m, target=tgt)
            m.move(*(-b.pivot))
            off = b.pivot - (pivots[b.parent] if b.parent else np.zeros(3))
            out.append({"name": b.name, "parent": b.parent, "offset": [float(x) for x in off], "model": m})
        return out


def mottled(base, seed=0, amount=0.08, scale=0.05, dark=None):
    """Colour with soft noise variation. dark: optional second colour mixed in by a larger noise (fur patches)."""
    b = np.array(G.F.rgba(base)[:3], float) / 255
    d = None if dark is None else np.array(G.F.rgba(dark)[:3], float) / 255

    def fn(P):
        n = G.noise3(P, scale, seed, 3)
        c = b * (1 + amount * n)[:, None]
        if d is not None:
            w = np.clip(G.noise3(P, scale * 4, seed + 11, 2) * 0.5 + 0.35, 0, 1)
            c = c * (1 - w)[:, None] + d * w[:, None]
        return np.clip(c, 0, 1)
    return fn


def limb(points, radii, k=0.02):
    return S.chain(points, radii, k=k)
