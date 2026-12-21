"""Outils de modélisation organique pour les créatures de l'essaim (B4).

Complète kit.py (formes dures de Kael) avec des formes vivantes :
loft (tube à rayon variable le long d'un chemin), blob (ellipsoïde bosselé),
coque (demi-ellipsoïde épaissie, pour les plaques de carapace), épine.
Tout est construit en bmesh, sans opérateur d'interface, donc rapide.
"""
import bpy, bmesh, math
from mathutils import Vector, Matrix, noise
import kit


def _obj(name, bm, mname, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.normal_update(); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    me.materials.append(kit.MATS[mname])
    return o


def subsurf(o, lvl=1):
    m = o.modifiers.new('sub', 'SUBSURF'); m.levels = lvl; m.render_levels = lvl
    kit.apply_mods(o)
    for p in o.data.polygons: p.use_smooth = True
    return o


def _frames(pts):
    """repères à transport parallèle le long d'une polyligne"""
    P = [Vector(p) for p in pts]
    T = []
    for i in range(len(P)):
        a = P[max(i - 1, 0)]; b = P[min(i + 1, len(P) - 1)]
        T.append((b - a).normalized())
    up = Vector((0, 0, 1))
    if abs(T[0].dot(up)) > .9: up = Vector((1, 0, 0))
    N = [T[0].cross(up).normalized()]
    for i in range(1, len(P)):
        n = N[-1] - T[i] * N[-1].dot(T[i])
        N.append(n.normalized() if n.length > 1e-6 else N[-1])
    B = [T[i].cross(N[i]).normalized() for i in range(len(P))]
    return P, T, N, B


def bezier(pts, n=16):
    """échantillonne une courbe de Bézier (points de contrôle) en n points"""
    P = [Vector(p) for p in pts]
    out = []
    for k in range(n):
        t = k / (n - 1); Q = P[:]
        while len(Q) > 1:
            Q = [Q[i] * (1 - t) + Q[i + 1] * t for i in range(len(Q) - 1)]
        out.append(Q[0])
    return out


def loft(name, pts, radii, mname, n=12, squash=(1.0, 1.0), cap0=True, cap1=True,
         bumps=0.0, bump_scale=3.0, seed=0.0, twist=0.0, lvl=0):
    """tube le long de pts ; radii = liste (même longueur) ou fonction t -> rayon.
    Un rayon nul en bout donne une pointe."""
    P, T, N, B = _frames(pts)
    L = len(P)
    if callable(radii): radii = [radii(i / (L - 1)) for i in range(L)]
    bm = bmesh.new(); rings = []
    for i in range(L):
        r = radii[i]
        if r <= 1e-5:
            rings.append([bm.verts.new(P[i])]); continue
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n + twist * i / L
            d = N[i] * math.cos(a) * squash[0] + B[i] * math.sin(a) * squash[1]
            q = P[i] + d * r
            if bumps:
                q += d * r * bumps * noise.noise(q * bump_scale + Vector((seed, seed * .7, 0)))
            ring.append(bm.verts.new(q))
        rings.append(ring)
    for i in range(L - 1):
        A, Bq = rings[i], rings[i + 1]
        if len(A) == 1 and len(Bq) == 1: continue
        if len(A) == 1:
            for k in range(n): bm.faces.new((A[0], Bq[k], Bq[(k + 1) % n]))
        elif len(Bq) == 1:
            for k in range(n): bm.faces.new((A[k], Bq[0], A[(k + 1) % n]))
        else:
            for k in range(n): bm.faces.new((A[k], Bq[k], Bq[(k + 1) % n], A[(k + 1) % n]))
    if cap0 and len(rings[0]) > 1: bm.faces.new(list(reversed(rings[0])))
    if cap1 and len(rings[-1]) > 1: bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = _obj(name, bm, mname)
    if lvl: subsurf(o, lvl)
    return o


def blob(name, center, radii, mname, segs=24, rings=16, amp=0.0, scale=2.5, seed=0.0,
         rot=(0, 0, 0), lvl=0, sharp=None):
    """ellipsoïde bosselé par du bruit. sharp=(axe, force) étire une extrémité en pointe"""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    off = Vector((seed * 1.3, seed * .7, seed * 2.1))
    for v in bm.verts:
        d = v.co.copy()
        if sharp:
            ax, k = sharp
            t = d[ax]
            if t > 0: d[ax] = t * (1 + k * t * t)
        q = Vector((d.x * radii[0], d.y * radii[1], d.z * radii[2]))
        if amp:
            q += v.co * amp * noise.noise(v.co * scale + off)
        v.co = q
    R = Matrix.Rotation(math.radians(rot[0]), 4, 'X') @ Matrix.Rotation(math.radians(rot[1]), 4, 'Y') @ Matrix.Rotation(math.radians(rot[2]), 4, 'Z')
    bmesh.ops.transform(bm, matrix=Matrix.Translation(center) @ R, verts=bm.verts[:])
    o = _obj(name, bm, mname)
    if lvl: subsurf(o, lvl)
    return o


def coque(name, center, radii, mname, normal=(0, 0, 1), cut=0.0, thick=.04, segs=28, rings=16,
          amp=0.0, scale=2.0, seed=0.0, rot=(0, 0, 0), lvl=0):
    """demi-ellipsoïde épaissi (plaque de carapace). cut : hauteur de coupe (-1..1) le long de normal"""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector(normal) * cut,
                           plane_no=Vector(normal), clear_inner=True)
    off = Vector((seed, seed * .3, seed * .6))
    for v in bm.verts:
        q = Vector((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2]))
        if amp: q += v.co * amp * noise.noise(v.co * scale + off)
        v.co = q
    R = Matrix.Rotation(math.radians(rot[0]), 4, 'X') @ Matrix.Rotation(math.radians(rot[1]), 4, 'Y') @ Matrix.Rotation(math.radians(rot[2]), 4, 'Z')
    bmesh.ops.transform(bm, matrix=Matrix.Translation(center) @ R, verts=bm.verts[:])
    o = _obj(name, bm, mname)
    kit._ctx_select([o])
    so = o.modifiers.new('so', 'SOLIDIFY'); so.thickness = thick; so.offset = -1
    kit.apply_mods(o)
    if lvl: subsurf(o, lvl)
    for p in o.data.polygons: p.use_smooth = True
    return o


def epine(name, base, tip, r, mname, n=8, bend=(0, 0, 0), seg=6):
    """épine courbée de base vers tip ; bend = décalage du milieu"""
    b = Vector(base); t = Vector(tip); m = (b + t) / 2 + Vector(bend)
    pts = bezier([b, m, t], seg)
    return loft(name, pts, lambda u: r * (1 - u) ** 1.2, mname, n=n, cap1=False)


def displace(o, amp, scale=3.0, seed=0.0):
    """bosselle un objet existant le long de ses normales"""
    me = o.data; me.calc_loop_triangles() if hasattr(me, 'calc_loop_triangles') else None
    off = Vector((seed, seed * 1.7, seed * .4))
    for v in me.vertices:
        v.co += v.normal * amp * noise.noise(v.co * scale + off)
    return o
